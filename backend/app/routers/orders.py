from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Invoice, Order, OrderStatus, Product, User, UserRole, Quotation, QuotationItem
from app.schemas import DirectOrderCreateInput, OrderStatusUpdate
from app.services import generate_code, generate_tracking, push_notification
from app.routers.products import log_stock_adjustment

router = APIRouter(prefix="/orders", tags=["orders"])


def _customer_details(db: Session, user_id: int | None) -> dict | None:
    if not user_id:
        return None
    customer = db.query(User).filter(User.id == user_id).first()
    if not customer:
        return None
    return {
        "name": f"{customer.first_name} {customer.last_name}".strip(),
        "email": customer.email,
        "mobile_number": customer.mobile_number,
        "gst_number": customer.gst_number,
        "default_address": customer.default_address,
        "business_name": customer.business_name,
    }


def _serialize_order(db: Session, order: Order) -> dict:
    data = {column.name: getattr(order, column.name) for column in Order.__table__.columns}
    data["created_at"] = order.order_date
    data["customer_details"] = _customer_details(db, order.customer_id)
    return data


@router.post("/create")
def create_direct_order(
    payload: DirectOrderCreateInput,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role not in {UserRole.BUSINESS.value, UserRole.ADMIN.value, UserRole.SUPER_ADMIN.value}:
        raise HTTPException(status_code=403, detail="Only business accounts can create orders")

    if not payload.items:
        raise HTTPException(status_code=400, detail="At least one product item is required")

    # Determine customer user
    if payload.customer_id:
        customer = db.query(User).filter(User.id == payload.customer_id, User.is_active.is_(True)).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
    elif payload.external_customer_name and payload.external_customer_mobile:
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
                address=payload.delivery_address,
            )
            db.add(customer)
            db.flush()
    else:
        raise HTTPException(status_code=400, detail="Customer ID or external customer details required")

    delivery_address = payload.delivery_address.strip()
    if not delivery_address:
        raise HTTPException(status_code=400, detail="Delivery address is required")

    # Calculate item totals using custom unit_price if provided
    gross_total = 0.0
    tax_amount = 0.0
    validated_products = []
    
    for item in payload.items:
        product = db.query(Product).filter(Product.id == item.product_id, Product.status == "active").first()
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")

        if product.available_quantity < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for product {product.name} (Available: {product.available_quantity}, Requested: {item.quantity})"
            )

        if user.role not in {UserRole.ADMIN.value, UserRole.SUPER_ADMIN.value} and product.business_id != user.id:
            raise HTTPException(status_code=403, detail=f"Product {product.name} is not yours to sell")

        # Custom sales price per unit or default list unit price
        sales_price = item.unit_price if item.unit_price is not None else product.unit_price
        if sales_price < 0:
            raise HTTPException(status_code=400, detail=f"Sales price cannot be negative for product {product.name}")

        subtotal = sales_price * item.quantity
        gross_total += subtotal
        tax_amount += subtotal * (product.tax_percentage / 100.0)
        
        validated_products.append((product, item.quantity))

    total_amount = max(0.0, gross_total + tax_amount + payload.shipping_charges - payload.discount)

    from uuid import uuid4
    from datetime import date, timedelta
    
    # Create a dummy quotation to record order items
    dummy_quote = Quotation(
        quotation_number=f"QTN-DIR-{uuid4().hex[:8].upper()}",
        customer_id=customer.id,
        business_id=user.id,
        status="converted_to_order",
        total_value=total_amount,
        validity_date=date.today() + timedelta(days=30),
        discount=payload.discount,
        shipping_charges=payload.shipping_charges,
        currency=user.currency,
    )
    db.add(dummy_quote)
    db.flush()

    for prod, qty in validated_products:
        item_payload = next(item for item in payload.items if item.product_id == prod.id)
        sales_price = item_payload.unit_price if item_payload.unit_price is not None else prod.unit_price
        q_item = QuotationItem(
            quotation_id=dummy_quote.id,
            product_id=prod.id,
            quantity=qty,
            unit_price=sales_price,
            subtotal=sales_price * qty,
        )
        db.add(q_item)
    db.flush()

    order = Order(
        order_id="TEMP",
        tracking_number="TEMP",
        quotation_id=dummy_quote.id,
        customer_id=customer.id,
        business_id=user.id,
        total_amount=total_amount,
        delivery_address=delivery_address,
        status="confirmed",
        currency=user.currency,
    )
    db.add(order)
    db.flush()

    # Decrement stock and log adjustments
    for prod, qty in validated_products:
        previous_quantity = prod.available_quantity
        prod.available_quantity = previous_quantity - qty
        log_stock_adjustment(
            db=db,
            product_id=prod.id,
            user_id=user.id,
            adjustment_type="sold",
            quantity_changed=-qty,
            previous_quantity=previous_quantity,
            new_quantity=prod.available_quantity,
            reason=f"Direct Order {generate_code('ORD', order.id)} created"
        )

    order.order_id = generate_code("ORD", order.id)
    order.tracking_number = generate_tracking(order.id)

    # Auto-generate linked invoice
    invoice = Invoice(
        invoice_number=generate_code("INV", order.id),
        order_id=order.id,
        grand_total=total_amount,
        amount_paid=0.0,
        balance_due=total_amount,
        payment_status="pending",
        currency=user.currency,
    )
    db.add(invoice)
    db.flush()

    push_notification(
        db,
        customer.id,
        "New Direct Order Created",
        f"Order {order.order_id} created directly for {total_amount:.2f} {user.currency or 'INR'}.",
    )
    db.commit()

    return {
        "message": "Order created successfully",
        "order_id": order.id,
        "order_code": order.order_id,
        "tracking_number": order.tracking_number,
        "total_amount": order.total_amount,
        "invoice_number": invoice.invoice_number,
        "customer_id": customer.id,
        "status": order.status,
    }


@router.get("/status-options")
def status_options(_: User = Depends(get_current_user)):
    return {
        "statuses": [
            "pending", "confirmed", "packed", "shipped", "delivered", "completed",
            "cancelled", "returned", "refunded", "quotation_generated", "under_negotiation", "in_process"
        ]
    }


@router.get("")
@router.get("/", include_in_schema=False)
def list_orders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    query = db.query(Order)
    if user.role != UserRole.ADMIN.value:
        query = query.filter(or_(Order.customer_id == user.id, Order.business_id == user.id))

    orders = query.order_by(Order.id.desc()).all()
    return [_serialize_order(db, order) for order in orders]


@router.get("/track/{tracking_number}")
def track_order(tracking_number: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    order = db.query(Order).filter(Order.tracking_number == tracking_number).first()
    if not order or user.id not in [order.customer_id, order.business_id] and user.role != UserRole.ADMIN.value:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.patch("/{order_id}/status")
def update_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.BUSINESS.value, UserRole.ADMIN.value)),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if user.role == UserRole.BUSINESS.value and order.business_id != user.id:
        raise HTTPException(status_code=403, detail="Not your order")

    allowed = {
        "pending", "confirmed", "packed", "shipped", "delivered", "completed",
        "cancelled", "returned", "refunded", "quotation_generated", "under_negotiation", "in_process"
    }
    if payload.status.lower() not in allowed:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {', '.join(sorted(allowed))}")

    current = (order.status or "pending").lower()
    target = payload.status.lower()

    # Workflow transition matrix
    TRANSITIONS = {
        "quotation_generated": {"pending", "confirmed", "packed", "shipped", "cancelled"},
        "under_negotiation": {"pending", "confirmed", "packed", "shipped", "cancelled"},
        "pending": {"confirmed", "cancelled"},
        "in_process": {"confirmed", "packed", "cancelled"},  # support legacy database status
        "confirmed": {"packed", "cancelled"},
        "packed": {"shipped", "cancelled"},
        "shipped": {"delivered"},
        "delivered": {"completed", "returned"},
        "completed": {"returned"},
        "returned": {"refunded"},
        "cancelled": set(),
        "refunded": set(),
    }

    if current != target:
        valid_targets = TRANSITIONS.get(current, set())
        if target not in valid_targets:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid transition: Cannot change status from '{current}' to '{target}'."
            )

    # If transitioning to cancelled or returned, restore stock
    if target in {"cancelled", "returned"} and current not in {"cancelled", "returned"}:
        if order.quotation_id:
            items = db.query(QuotationItem).filter(QuotationItem.quotation_id == order.quotation_id).all()
            for item in items:
                prod = db.query(Product).filter(Product.id == item.product_id).first()
                if prod:
                    previous_quantity = prod.available_quantity
                    prod.available_quantity = previous_quantity + item.quantity
                    log_stock_adjustment(
                        db=db,
                        product_id=prod.id,
                        user_id=order.business_id,
                        adjustment_type="returned",
                        quantity_changed=item.quantity,
                        previous_quantity=previous_quantity,
                        new_quantity=prod.available_quantity,
                        reason=f"Restored stock from {target.capitalize()} Order {order.order_id}"
                    )

    order.status = payload.status
    push_notification(db, order.customer_id, "Order Status Changed", f"Order {order.order_id} is now {payload.status}")
    db.commit()
    return {"message": "Order status updated", "status": order.status}
