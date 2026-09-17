from datetime import date, datetime
import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Conversation, Message, Order, Product, Quotation, QuotationItem, QuotationNegotiation, QuotationStatus, User, UserRole
from app.schemas import OrderConfirmInput, QuotationCreate, QuotationFinalizeInput, QuotationNegotiateInput, QuotationRespond
from app.services import generate_code, generate_tracking, push_notification, render_quotation_pdf
from app.routers.products import log_stock_adjustment

router = APIRouter(prefix="/quotations", tags=["quotations"])


def _quotation_for_user_or_404(db: Session, quotation_id: int, user: User) -> Quotation:
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation or user.id not in [quotation.customer_id, quotation.business_id]:
        raise HTTPException(status_code=404, detail="Quotation not found")
    return quotation


def _is_terminal_status(status: str) -> bool:
    return status in {
        QuotationStatus.REJECTED.value,
        QuotationStatus.EXPIRED.value,
        QuotationStatus.CONVERTED_TO_ORDER.value,
        QuotationStatus.CLOSED.value,
    }


def _refresh_expiry(quotation: Quotation) -> bool:
    if _is_terminal_status(quotation.status):
        return False

    try:
        expiry = datetime.strptime(quotation.validity_date, "%Y-%m-%d").date()
    except ValueError:
        return False

    if expiry < date.today() and quotation.status not in {
        QuotationStatus.ACCEPTED.value,
        QuotationStatus.CONVERTED_TO_ORDER.value,
    }:
        quotation.status = QuotationStatus.EXPIRED.value
        return True

    return False


def _serialize_quotation(db: Session, quotation: Quotation):
    items = (
        db.query(QuotationItem, Product)
        .join(Product, Product.id == QuotationItem.product_id)
        .filter(QuotationItem.quotation_id == quotation.id)
        .all()
    )
    customer = db.query(User).filter(User.id == quotation.customer_id).first()
    business = db.query(User).filter(User.id == quotation.business_id).first()

    subtotal = sum(item.subtotal for item, _ in items)
    shipping = float(quotation.shipping_charges or 0)

    negotiations_count = db.query(QuotationNegotiation).filter(QuotationNegotiation.quotation_id == quotation.id).count()

    return {
        "id": quotation.id,
        "has_negotiation": negotiations_count > 0,
        "quotation_number": quotation.quotation_number,
        "customer_id": quotation.customer_id,
        "business_id": quotation.business_id,
        "status": quotation.status,
        "currency": quotation.currency or "INR",
        "discount": quotation.discount,
        "gst": quotation.tax_amount,
        "shipping_charges": shipping,
        "subtotal": subtotal,
        "grand_total": quotation.total_value,
        "total_value": quotation.total_value,
        "validity_date": quotation.validity_date,
        "created_at": quotation.created_at,
        "negotiation_comment": quotation.negotiation_comment,
        "customer_details": {
            "name": f"{customer.first_name} {customer.last_name}".strip() if customer else "",
            "email": customer.email if customer else "",
            "mobile_number": customer.mobile_number if customer else "",
            "gst_number": customer.gst_number if customer else None,
            "default_address": customer.default_address if customer else None,
            "address": customer.address if customer else None,
        },
        "business_details": {
            "name": business.business_name or f"{business.first_name} {business.last_name}" if business else "",
            "owner_name": business.owner_name if business else None,
            "email": business.email if business else "",
            "mobile_number": business.mobile_number if business else "",
            "address": business.business_address if business else None,
            "gst_number": business.gst_number if business else None,
        },
        "items": [
            {
                "id": q_item.id,
                "product_id": product.id,
                "product_name": product.name,
                "product_code": product.product_id,
                "product_image": product.image_url,
                "quantity": q_item.quantity,
                "unit_price": q_item.unit_price,
                "discount": 0,
                "gst": q_item.tax_percentage,
                "subtotal": q_item.subtotal,
            }
            for q_item, product in items
        ],
    }


def _share_quotation_event(
    db: Session,
    quotation: Quotation,
    sender_id: int,
    event_type: str,
    note: str,
    extra: dict | None = None,
) -> None:
    conversation = (
        db.query(Conversation)
        .filter(
            or_(
                (Conversation.participant_1_id == quotation.business_id)
                & (Conversation.participant_2_id == quotation.customer_id),
                (Conversation.participant_1_id == quotation.customer_id)
                & (Conversation.participant_2_id == quotation.business_id),
            )
        )
        .first()
    )
    if not conversation:
        return

    receiver_id = quotation.customer_id if sender_id == quotation.business_id else quotation.business_id
    payload = {
        "type": "quotation",
        "event": event_type,
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "status": quotation.status,
        "total_value": quotation.total_value,
        "validity_date": quotation.validity_date,
        "note": note,
    }
    if extra:
        payload.update(extra)

    # Search for any existing message for this quotation in the conversation
    existing_messages = (
        db.query(Message)
        .filter(
            Message.conversation_id == conversation.id,
            Message.message_type.in_(["quotation", "quotation_update"]),
        )
        .order_by(Message.id.asc())
        .all()
    )
    target_msg = None
    for m in existing_messages:
        try:
            m_data = json.loads(m.content)
            if m_data.get("quotation_id") == quotation.id:
                if target_msg is None:
                    target_msg = m
                else:
                    # Clean up past duplicate rows in DB so only 1 exists
                    db.delete(m)
        except Exception:
            pass

    if target_msg:
        try:
            existing_data = json.loads(target_msg.content)
        except Exception:
            existing_data = {}
        existing_data.update(payload)
        target_msg.content = json.dumps(existing_data)
        target_msg.message_type = "quotation"
        msg = target_msg
    else:
        msg = Message(
            conversation_id=conversation.id,
            sender_id=sender_id,
            receiver_id=receiver_id,
            message_type="quotation",
            content=json.dumps(payload),
            created_at=datetime.utcnow(),
        )
        db.add(msg)
    db.flush()

    import asyncio
    from app.routers.chat import manager
    payload_ws = {
        "id": msg.id,
        "conversation_id": conversation.id,
        "sender_id": msg.sender_id,
        "receiver_id": msg.receiver_id,
        "content": msg.content,
        "message_type": "quotation",
        "status": msg.status or "sent",
        "delivered_at": msg.delivered_at.isoformat() if msg.delivered_at else None,
        "read_at": msg.read_at.isoformat() if msg.read_at else None,
        "created_at": msg.created_at.isoformat(),
    }
    try:
        loop = asyncio.get_running_loop()
        if loop.is_running():
            loop.create_task(manager.broadcast(conversation.id, payload_ws))
        else:
            asyncio.run(manager.broadcast(conversation.id, payload_ws))
    except RuntimeError:
        try:
            asyncio.run(manager.broadcast(conversation.id, payload_ws))
        except Exception:
            pass
    except Exception:
        pass


@router.post("")
@router.post("/", include_in_schema=False)
def create_quotation(
    payload: QuotationCreate,
    business: User = Depends(require_roles(UserRole.BUSINESS.value)),
    db: Session = Depends(get_db),
):
    if not payload.customer_id:
        if not payload.external_customer_name or not payload.external_customer_mobile:
            raise HTTPException(status_code=400, detail="customer_id or external customer details required")
        mobile = payload.external_customer_mobile.strip()
        customer = db.query(User).filter(User.mobile_number == mobile).first()
        if not customer:
            from app.security import hash_password
            import random
            username = f"ext_{mobile}_{random.randint(1000, 9999)}"
            customer = User(
                user_id=username,
                first_name=payload.external_customer_name.strip(),
                last_name="(External)",
                mobile_number=mobile,
                email=f"{username}@chatcrm.local",
                password_hash=hash_password("DummyExtPassword123!"),
                role="customer",
                address=""
            )
            db.add(customer)
            db.flush()
    else:
        customer = db.query(User).filter(User.id == payload.customer_id, User.role == UserRole.CUSTOMER.value).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")

    quotation = Quotation(
        quotation_number="TEMP",
        customer_id=customer.id,
        business_id=business.id,
        discount=payload.discount,
        shipping_charges=payload.shipping_charges,
        validity_date=payload.validity_date,
        status=QuotationStatus.SENT.value,
        currency=business.currency or "INR",
    )
    db.add(quotation)
    db.flush()

    tax_amount = 0.0
    gross_total = 0.0
    for item in payload.items:
        product = (
            db.query(Product)
            .filter(Product.id == item.product_id, Product.business_id == business.id, Product.status == "active")
            .first()
        )
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found for this business")

        item_tax_rate = (
            item.tax_percentage
            if item.tax_percentage is not None
            else (payload.tax_percentage if payload.tax_percentage is not None else product.tax_percentage)
        )
        subtotal = product.unit_price * item.quantity
        gross_total += subtotal
        tax_amount += subtotal * (item_tax_rate / 100.0)

        q_item = QuotationItem(
            quotation_id=quotation.id,
            product_id=product.id,
            quantity=item.quantity,
            unit_price=product.unit_price,
            tax_percentage=item_tax_rate,
            subtotal=subtotal,
        )
        db.add(q_item)

    quotation.quotation_number = generate_code("QTN", quotation.id)
    quotation.tax_amount = tax_amount
    quotation.total_value = gross_total + tax_amount + payload.shipping_charges - payload.discount

    # Ensure conversation exists with customer
    conversation = (
        db.query(Conversation)
        .filter(
            or_(
                (Conversation.participant_1_id == business.id) & (Conversation.participant_2_id == customer.id),
                (Conversation.participant_1_id == customer.id) & (Conversation.participant_2_id == business.id),
            )
        )
        .first()
    )
    if not conversation:
        conversation = Conversation(
            participant_1_id=business.id,
            participant_2_id=customer.id,
        )
        db.add(conversation)
        db.flush()

    chat_payload = {
        "type": "quotation",
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "status": quotation.status,
        "total_value": quotation.total_value,
        "validity_date": quotation.validity_date,
    }
    message = Message(
        conversation_id=conversation.id,
        sender_id=business.id,
        receiver_id=customer.id,
        message_type="quotation",
        content=json.dumps(chat_payload),
        created_at=datetime.utcnow(),
    )
    db.add(message)
    db.flush()

    awaitable_payload = {
        "id": message.id,
        "conversation_id": message.conversation_id,
        "sender_id": message.sender_id,
        "receiver_id": message.receiver_id,
        "message_type": message.message_type,
        "content": message.content,
        "status": "sent",
        "delivered_at": None,
        "read_at": None,
        "created_at": message.created_at.isoformat(),
    }

    import asyncio
    from app.routers.chat import manager, run_push_in_background
    try:
        loop = asyncio.get_running_loop()
        if loop.is_running():
            loop.create_task(manager.broadcast(conversation.id, awaitable_payload))
        else:
            asyncio.run(manager.broadcast(conversation.id, awaitable_payload))
    except RuntimeError:
        try:
            asyncio.run(manager.broadcast(conversation.id, awaitable_payload))
        except Exception:
            pass
    except Exception:
        pass

    if not manager.is_user_in_chat(conversation.id, customer.id):
        run_push_in_background(
            user_id=customer.id,
            title="New Quotation",
            message=message.content,
            sender_id=business.id,
            conversation_id=conversation.id,
            message_type="quotation",
        )

    db.commit()
    return {
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "customer_id": quotation.customer_id,
        "business_id": quotation.business_id,
        "total": quotation.total_value,
        "status": quotation.status,
        "conversation_id": conversation.id,
        "chat_message": awaitable_payload,
    }


@router.get("")
@router.get("/", include_in_schema=False)
def list_quotations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    data = (
        db.query(Quotation)
        .filter(or_(Quotation.customer_id == user.id, Quotation.business_id == user.id))
        .order_by(Quotation.id.desc())
        .all()
    )

    changed = False
    for quotation in data:
        changed = _refresh_expiry(quotation) or changed
    if changed:
        db.commit()

    return [_serialize_quotation(db, quotation) for quotation in data]


@router.get("/{quotation_id}")
def quotation_details(quotation_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    quotation = _quotation_for_user_or_404(db, quotation_id, user)

    changed = _refresh_expiry(quotation)
    if user.id == quotation.customer_id and quotation.status == QuotationStatus.SENT.value:
        quotation.status = QuotationStatus.VIEWED.value
        changed = True
    if changed:
        db.commit()

    return _serialize_quotation(db, quotation)


@router.get("/{quotation_id}/negotiations")
def list_negotiations(quotation_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    quotation = _quotation_for_user_or_404(db, quotation_id, user)
    entries = (
        db.query(QuotationNegotiation)
        .filter(QuotationNegotiation.quotation_id == quotation.id)
        .order_by(QuotationNegotiation.id.desc())
        .all()
    )

    sender_ids = {entry.sender_id for entry in entries}
    senders = {u.id: u for u in db.query(User).filter(User.id.in_(sender_ids)).all()} if sender_ids else {}

    return [
        {
            "id": entry.id,
            "quotation_id": entry.quotation_id,
            "sender_id": entry.sender_id,
            "sender_role": entry.sender_role,
            "sender_name": (
                f"{senders[entry.sender_id].first_name} {senders[entry.sender_id].last_name}" if entry.sender_id in senders else "Unknown"
            ),
            "proposed_amount": entry.proposed_amount,
            "comment": entry.comment,
            "created_at": entry.created_at,
        }
        for entry in entries
    ]


@router.post("/{quotation_id}/negotiate")
def negotiate_quotation(
    quotation_id: int,
    payload: QuotationNegotiateInput,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    quotation = _quotation_for_user_or_404(db, quotation_id, user)

    if quotation.status in {
        QuotationStatus.ACCEPTED.value,
        QuotationStatus.REJECTED.value,
        QuotationStatus.EXPIRED.value,
        QuotationStatus.CONVERTED_TO_ORDER.value,
        QuotationStatus.CLOSED.value,
    }:
        raise HTTPException(status_code=400, detail="Quotation already finalized")

    if payload.proposed_amount <= 0:
        raise HTTPException(status_code=400, detail="Proposed amount must be greater than zero")

    quotation.status = QuotationStatus.COUNTER_OFFER.value
    quotation.negotiation_comment = payload.comment or quotation.negotiation_comment

    entry = QuotationNegotiation(
        quotation_id=quotation.id,
        sender_id=user.id,
        sender_role=user.role,
        proposed_amount=payload.proposed_amount,
        comment=payload.comment,
    )
    db.add(entry)

    receiver_id = quotation.business_id if user.id == quotation.customer_id else quotation.customer_id
    push_notification(
        db,
        receiver_id,
        "Negotiation Offer",
        f"New offer {payload.proposed_amount:.2f} on quotation {quotation.quotation_number}",
    )
    _share_quotation_event(
        db,
        quotation,
        user.id,
        "counter_offer",
        f"Counter offer of {payload.proposed_amount:.2f} shared",
        {"proposed_amount": payload.proposed_amount, "comment": payload.comment or ""},
    )
    db.commit()
    db.refresh(entry)

    return {
        "message": "Negotiation offer sent",
        "quotation_status": quotation.status,
        "negotiation_id": entry.id,
        "proposed_amount": entry.proposed_amount,
    }


@router.post("/{quotation_id}/finalize")
def finalize_negotiation_offer(
    quotation_id: int,
    payload: QuotationFinalizeInput,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    quotation = _quotation_for_user_or_404(db, quotation_id, user)
    offer = (
        db.query(QuotationNegotiation)
        .filter(QuotationNegotiation.id == payload.negotiation_id, QuotationNegotiation.quotation_id == quotation.id)
        .first()
    )
    if not offer:
        raise HTTPException(status_code=404, detail="Negotiation offer not found")

    if offer.sender_id == user.id:
        raise HTTPException(status_code=400, detail="You cannot finalize your own offer")

    if quotation.status in {QuotationStatus.REJECTED.value, QuotationStatus.EXPIRED.value}:
        raise HTTPException(status_code=400, detail="Quotation cancelled")

    quotation.total_value = offer.proposed_amount
    quotation.status = QuotationStatus.ACCEPTED.value
    quotation.negotiation_comment = f"Finalized offer #{offer.id} at {offer.proposed_amount:.2f}"

    receiver_id = quotation.business_id if user.id == quotation.customer_id else quotation.customer_id
    push_notification(
        db,
        receiver_id,
        "Offer Finalized",
        f"Offer {offer.proposed_amount:.2f} finalized for quotation {quotation.quotation_number}",
    )
    _share_quotation_event(
        db,
        quotation,
        user.id,
        "offer_accepted",
        f"Offer {offer.proposed_amount:.2f} accepted",
        {"negotiation_id": offer.id, "proposed_amount": offer.proposed_amount},
    )
    db.commit()

    return {
        "message": "Offer accepted",
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "total_value": quotation.total_value,
        "status": quotation.status,
    }


@router.post("/{quotation_id}/respond")
def respond_to_quotation(
    quotation_id: int,
    payload: QuotationRespond,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id, Quotation.customer_id == user.id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    if _is_terminal_status(quotation.status):
        raise HTTPException(status_code=400, detail="Quotation already finalized")

    action = payload.action
    if action == "confirm":
        action = "accept"
    if action == "negotiate":
        action = "counter_offer"

    if action == "counter_offer":
        if payload.proposed_amount is None or payload.proposed_amount <= 0:
            raise HTTPException(status_code=400, detail="Provide a valid proposed_amount to negotiate")

        quotation.status = QuotationStatus.COUNTER_OFFER.value
        quotation.negotiation_comment = payload.negotiation_comment or ""

        entry = QuotationNegotiation(
            quotation_id=quotation.id,
            sender_id=user.id,
            sender_role=user.role,
            proposed_amount=payload.proposed_amount,
            comment=payload.negotiation_comment,
        )
        db.add(entry)
        push_notification(
            db,
            quotation.business_id,
            "Negotiation Request",
            f"New offer {payload.proposed_amount:.2f} for quotation {quotation.quotation_number}",
        )
        _share_quotation_event(
            db,
            quotation,
            user.id,
            "counter_offer",
            f"Counter offer of {payload.proposed_amount:.2f} shared",
            {"proposed_amount": payload.proposed_amount, "comment": payload.negotiation_comment or ""},
        )
        db.commit()
        return {
            "message": "Negotiation requested",
            "status": quotation.status,
            "negotiation_offer": payload.proposed_amount,
        }

    if action == "reject":
        quotation.status = QuotationStatus.REJECTED.value
        push_notification(db, quotation.business_id, "Quotation Rejected", f"Quotation {quotation.quotation_number} was rejected")
        _share_quotation_event(
            db,
            quotation,
            user.id,
            "quotation_rejected",
            "Quotation rejected by customer",
        )
        db.commit()
        return {"message": "Quotation rejected", "status": quotation.status}

    if action == "close":
        quotation.status = QuotationStatus.CLOSED.value
        db.commit()
        return {"message": "Quotation closed", "status": quotation.status}

    quotation.status = QuotationStatus.ACCEPTED.value
    push_notification(
        db,
        quotation.business_id,
        "Quotation Accepted",
        f"Quotation {quotation.quotation_number} accepted. Awaiting order confirmation.",
    )
    _share_quotation_event(
        db,
        quotation,
        user.id,
        "quotation_accepted",
        "Quotation accepted. Order confirmation pending.",
    )
    db.commit()

    return {
        "message": "Quotation accepted",
        "quotation_status": quotation.status,
    }


@router.post("/{quotation_id}/confirm-order")
def confirm_order_from_quotation(
    quotation_id: int,
    payload: OrderConfirmInput,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quotation = _quotation_for_user_or_404(db, quotation_id, user)
    customer = db.query(User).filter(User.id == quotation.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    # Only the customer (buyer side) can confirm the quotation into an order
    if user.id != quotation.customer_id:
        raise HTTPException(status_code=403, detail="Only the customer can confirm the order")

    if quotation.status not in {QuotationStatus.ACCEPTED.value, QuotationStatus.SENT.value, QuotationStatus.COUNTER_OFFER.value}:
        raise HTTPException(status_code=400, detail="Quotation must be accepted or active before order confirmation")

    if quotation.status != QuotationStatus.ACCEPTED.value:
        quotation.status = QuotationStatus.ACCEPTED.value

    existing_order = db.query(Order).filter(Order.quotation_id == quotation.id).first()
    if existing_order:
        return {
            "message": "Order already exists",
            "order_id": existing_order.order_id,
            "tracking_number": existing_order.tracking_number,
            "delivery_address": existing_order.delivery_address,
        }

    # Validate stock availability for quotation items before creating order
    quotation_items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    validated_products = []
    for qi in quotation_items:
        prod = db.query(Product).filter(Product.id == qi.product_id).first()
        if prod:
            if prod.available_quantity < qi.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for product {prod.name} (Available: {prod.available_quantity}, Requested: {qi.quantity})"
                )
            validated_products.append((prod, qi.quantity))

    delivery_address = (payload.delivery_address or "").strip() or (customer.default_address or "").strip()
    if not delivery_address:
        raise HTTPException(status_code=400, detail="Delivery address required")

    # Sync and save new delivery address in the customer's profile address list
    normalized_addr = delivery_address.strip()
    saved_addresses = [addr.strip() for addr in (customer.address or "").split("\n") if addr.strip()]
    if normalized_addr not in saved_addresses:
        saved_addresses.append(normalized_addr)
        customer.address = "\n".join(saved_addresses)

    if not (customer.default_address or "").strip():
        customer.default_address = normalized_addr

    order = Order(
        order_id="TEMP",
        tracking_number="TEMP",
        quotation_id=quotation.id,
        customer_id=quotation.customer_id,
        business_id=quotation.business_id,
        total_amount=quotation.total_value,
        delivery_address=delivery_address,
        status="confirmed",
        currency=quotation.currency or "INR",
    )
    db.add(order)
    db.flush()

    order.order_id = generate_code("ORDER", order.id)
    order.tracking_number = generate_tracking(order.id)

    # Decrement stock and log adjustments
    for prod, qty in validated_products:
        previous_quantity = prod.available_quantity
        prod.available_quantity = previous_quantity - qty
        log_stock_adjustment(
            db=db,
            product_id=prod.id,
            user_id=quotation.business_id,
            adjustment_type="sold",
            quantity_changed=-qty,
            previous_quantity=previous_quantity,
            new_quantity=prod.available_quantity,
            reason=f"Order {order.order_id} confirmed from Quotation {quotation.quotation_number}"
        )

    quotation.status = QuotationStatus.CONVERTED_TO_ORDER.value

    push_notification(
        db,
        quotation.business_id,
        "Order Confirmed",
        f"Order {order.order_id} confirmed from quotation {quotation.quotation_number}",
    )
    _share_quotation_event(
        db,
        quotation,
        user.id,
        "order_confirmed",
        f"Order {order.order_id} confirmed",
        {
            "order_id": order.order_id,
            "tracking_number": order.tracking_number,
            "delivery_address": delivery_address,
        },
    )
    db.commit()

    return {
        "message": "Order confirmed",
        "quotation_status": quotation.status,
        "order_id": order.order_id,
        "tracking_number": order.tracking_number,
        "delivery_address": delivery_address,
    }


@router.get("/{quotation_id}/pdf")
def download_quotation_pdf(
    quotation_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    from fastapi.responses import FileResponse
    quotation = _quotation_for_user_or_404(db, quotation_id, user)
    customer = db.query(User).filter(User.id == quotation.customer_id).first()
    business = db.query(User).filter(User.id == quotation.business_id).first()
    if not customer or not business:
        raise HTTPException(status_code=404, detail="Quotation customer/business not found")

    items = (
        db.query(QuotationItem, Product)
        .join(Product, Product.id == QuotationItem.product_id)
        .filter(QuotationItem.quotation_id == quotation.id)
        .all()
    )
    enriched_items = []
    for item, prod in items:
        enriched_items.append({
            "product_name": prod.name,
            "sku": prod.sku_code,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "tax_percentage": item.tax_percentage,
            "subtotal": item.subtotal
        })

    pdf_path = render_quotation_pdf(quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)
    return FileResponse(path=pdf_path, media_type="application/pdf", filename=f"{quotation.quotation_number}.pdf")


@router.get("/public/{quotation_id}/pdf")
def download_public_quotation_pdf(
    quotation_id: int,
    db: Session = Depends(get_db),
):
    from fastapi.responses import FileResponse
    quotation = db.query(Quotation).filter(Quotation.id == quotation_id).first()
    if not quotation:
        raise HTTPException(status_code=404, detail="Quotation not found")

    customer = db.query(User).filter(User.id == quotation.customer_id).first()
    business = db.query(User).filter(User.id == quotation.business_id).first()
    if not customer or not business:
        raise HTTPException(status_code=404, detail="Quotation customer/business not found")

    items = (
        db.query(QuotationItem, Product)
        .join(Product, Product.id == QuotationItem.product_id)
        .filter(QuotationItem.quotation_id == quotation.id)
        .all()
    )
    enriched_items = []
    for item, prod in items:
        enriched_items.append({
            "product_name": prod.name,
            "sku": prod.sku_code,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "tax_percentage": item.tax_percentage,
            "subtotal": item.subtotal
        })

    pdf_path = render_quotation_pdf(quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)
    return FileResponse(path=pdf_path, media_type="application/pdf", filename=f"{quotation.quotation_number}.pdf")


@router.post("/{quotation_id}/share-email")
def share_quotation_via_email(
    quotation_id: int,
    payload: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    from app.services import send_document_via_email
    quotation = _quotation_for_user_or_404(db, quotation_id, user)
    target_email = payload.get("email")

    if not target_email:
        customer = db.query(User).filter(User.id == quotation.customer_id).first()
        if customer and customer.email:
            target_email = customer.email

    if not target_email:
        raise HTTPException(status_code=400, detail="Recipient email address is required")

    customer = db.query(User).filter(User.id == quotation.customer_id).first()
    business = db.query(User).filter(User.id == quotation.business_id).first()
    if not customer or not business:
        raise HTTPException(status_code=404, detail="Quotation customer/business not found")

    items = (
        db.query(QuotationItem, Product)
        .join(Product, Product.id == QuotationItem.product_id)
        .filter(QuotationItem.quotation_id == quotation.id)
        .all()
    )
    enriched_items = []
    for item, prod in items:
        enriched_items.append({
            "product_name": prod.name,
            "sku": prod.sku_code,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "tax_percentage": item.tax_percentage,
            "subtotal": item.subtotal
        })

    pdf_path = render_quotation_pdf(quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)

    subject = f"Quotation {quotation.quotation_number} from {business.business_name or 'ChatCRM Business'}"
    body_text = (
        f"Hello,\n\n"
        f"Please find attached the quotation {quotation.quotation_number} generated on ChatCRM.\n\n"
        f"Best regards,\n"
        f"{business.business_name or 'ChatCRM Business'}"
    )

    success = send_document_via_email(
        to_email=target_email,
        subject=subject,
        body_text=body_text,
        file_path=pdf_path,
        filename=f"{quotation.quotation_number}.pdf"
    )

    if not success:
        raise HTTPException(status_code=500, detail="Failed to send email. Please check SMTP settings.")

    return {"message": f"Quotation sent to {target_email} successfully!"}

