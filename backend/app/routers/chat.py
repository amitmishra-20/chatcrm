import json
import os
import logging
import threading
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect, File, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import or_, func
from sqlalchemy.orm import Session

from app.database import get_db, SessionLocal
from app.deps import get_current_user
from app.models import Conversation, Message, Product, Quotation, QuotationItem, QuotationStatus, User, UserRole, Notification
from app.security import decode_token
from app.utils import optimize_image_if_needed
from app.services import generate_code, push_notification, push_clear_notification

logger = logging.getLogger("chatcrm.chat")

def run_push_in_background(user_id: int, title: str, message: str, sender_id: int | None, conversation_id: int | None, message_type: str):
    def worker():
        try:
            with SessionLocal() as db:
                sender = db.query(User).filter(User.id == sender_id).first() if sender_id else None
                push_notification(
                    db=db,
                    user_id=user_id,
                    title=title,
                    message=message,
                    sender=sender,
                    conversation_id=conversation_id,
                    message_type=message_type
                )
        except Exception as e:
            logger.error(f"Error in background push notification worker: {e}")

    threading.Thread(target=worker, daemon=True).start()

router = APIRouter(prefix="/chat", tags=["chat"])

CHAT_UPLOAD_DIR = Path("storage/chat_uploads")
CHAT_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


class ConnectionManager:
    def __init__(self):
        self.connections: dict[int, list[WebSocket]] = defaultdict(list)
        self.online_users: dict[int, set[int]] = defaultdict(set)
        self.user_sockets: dict[int, set[WebSocket]] = defaultdict(set)

    def is_user_online(self, user_id: int) -> bool:
        return len(self.user_sockets.get(user_id, set())) > 0

    def is_user_in_chat(self, conversation_id: int, user_id: int) -> bool:
        return user_id in self.online_users.get(conversation_id, set())

    async def connect(self, conversation_id: int, user_id: int, websocket: WebSocket):
        await websocket.accept()
        self.connections[conversation_id].append(websocket)
        self.online_users[conversation_id].add(user_id)
        self.user_sockets[user_id].add(websocket)
        await self.broadcast(conversation_id, {
            "type": "status",
            "user_id": user_id,
            "status": "online"
        })

    async def disconnect(self, conversation_id: int, user_id: int, websocket: WebSocket):
        conns = self.connections.get(conversation_id, [])
        if websocket in conns:
            conns.remove(websocket)
        if user_id in self.online_users.get(conversation_id, set()):
            self.online_users[conversation_id].remove(user_id)
        if websocket in self.user_sockets.get(user_id, set()):
            self.user_sockets[user_id].remove(websocket)
            if not self.user_sockets[user_id]:
                del self.user_sockets[user_id]
        await self.broadcast(conversation_id, {
            "type": "status",
            "user_id": user_id,
            "status": "offline"
        })

    async def broadcast(self, conversation_id: int, payload: dict):
        for websocket in self.connections.get(conversation_id, []):
            try:
                await websocket.send_json(payload)
            except Exception:
                pass


manager = ConnectionManager()


def determine_message_status(db: Session, conversation_id: int, receiver_id: int) -> tuple[str, datetime | None, datetime | None]:
    """
    Calculates WhatsApp-style message delivery status:
    - "read": Recipient is actively inside this specific chat room (Blue Double Tick)
    - "delivered": Recipient is logged in / online in app / active user session (Grey Double Tick)
    - "sent": Recipient is offline / network off / not logged in (Single Grey Tick)
    """
    now = datetime.utcnow()
    # 1. Receiver is active inside this conversation room -> "read" (Blue Double Tick)
    if manager.is_user_in_chat(conversation_id, receiver_id):
        return ("read", now, now)

    # 2. Receiver has active WebSocket connection -> "delivered" (Grey Double Tick)
    if manager.is_user_online(receiver_id):
        return ("delivered", now, None)

    # 3. Receiver has an active UserSession in DB -> "delivered" (Grey Double Tick)
    from app.models import UserSession
    from datetime import UTC
    active_session = db.query(UserSession).filter(
        UserSession.user_id == receiver_id,
        UserSession.is_active.is_(True),
        UserSession.expires_at > datetime.now(UTC)
    ).first()
    if active_session:
        return ("delivered", now, None)

    # 4. Receiver is offline / net not on / not logged in -> "sent" (Single Grey Tick)
    return ("sent", None, None)


def _get_conversation_or_404(db: Session, conversation_id: int, user: User) -> Conversation:
    conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if not conversation or user.id not in [conversation.participant_1_id, conversation.participant_2_id]:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation


@router.post("/conversations/create")
def create_conversation(payload: dict, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    peer_id = payload.get("peer_id")
    if not peer_id:
        raise HTTPException(status_code=400, detail="peer_id is required")

    if peer_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot create conversation with yourself")

    peer = db.query(User).filter(User.id == peer_id, User.is_active.is_(True)).first()
    if not peer:
        raise HTTPException(status_code=404, detail="Peer user not found")

    conversation = (
        db.query(Conversation)
        .filter(
            or_(
                (Conversation.participant_1_id == user.id) & (Conversation.participant_2_id == peer_id),
                (Conversation.participant_1_id == peer_id) & (Conversation.participant_2_id == user.id),
            )
        )
        .first()
    )
    if conversation:
        return {"conversation_id": conversation.id}

    conversation = Conversation(participant_1_id=user.id, participant_2_id=peer_id)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return {"conversation_id": conversation.id}


@router.get("/conversations")
def list_conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    data = (
        db.query(Conversation)
        .filter(or_(Conversation.participant_1_id == user.id, Conversation.participant_2_id == user.id))
        .all()
    )

    if not data:
        return []

    # 1. Fetch all peer users in batch
    peer_ids = {c.participant_2_id if c.participant_1_id == user.id else c.participant_1_id for c in data}
    peers = db.query(User).filter(User.id.in_(peer_ids)).all()
    peers_map = {p.id: p for p in peers}

    # 2. Fetch last messages in batch using a subquery for max ID per conversation
    conv_ids = [c.id for c in data]
    last_msg_subquery = (
        db.query(
            Message.conversation_id,
            func.max(Message.id).label("max_id")
        )
        .filter(
            Message.conversation_id.in_(conv_ids),
            ~Message.content.in_(["__typing__", "__stop_typing__"]),
            ~Message.content.like("__seen__:%"),
            ~Message.content.like("__delete__:%"),
            ~Message.content.like("__reaction__:%")
        )
        .group_by(Message.conversation_id)
        .subquery()
    )
    last_messages = (
        db.query(Message)
        .join(last_msg_subquery, Message.id == last_msg_subquery.c.max_id)
        .all()
    )
    last_msg_map = {msg.conversation_id: msg for msg in last_messages}

    # 3. Fetch unread counts in batch
    unread_counts = (
        db.query(Message.conversation_id, func.count(Message.id))
        .filter(
            Message.conversation_id.in_(conv_ids),
            Message.receiver_id == user.id,
            Message.read_at.is_(None),
            ~Message.content.in_(["__typing__", "__stop_typing__"]),
            ~Message.content.like("__seen__:%"),
            ~Message.content.like("__delete__:%"),
            ~Message.content.like("__reaction__:%")
        )
        .group_by(Message.conversation_id)
        .all()
    )
    unread_map = {conv_id: count for conv_id, count in unread_counts}

    output = []
    for c in data:
        peer_id = c.participant_2_id if c.participant_1_id == user.id else c.participant_1_id
        peer = peers_map.get(peer_id)
        
        last_msg = last_msg_map.get(c.id)
        last_message_time = last_msg.created_at.isoformat() if last_msg else c.created_at.isoformat()
        last_message_content = last_msg.content if last_msg else ""
        last_message_sender_id = last_msg.sender_id if last_msg else None

        unread_count = unread_map.get(c.id, 0)

        output.append(
            {
                "conversation_id": c.id,
                "peer_id": peer_id,
                "peer_name": f"{peer.first_name} {peer.last_name}" if peer else "Unknown",
                "peer_role": peer.role if peer else "unknown",
                "peer_user_id": peer.user_id if peer else None,
                "peer_email": peer.email if peer else None,
                "peer_business_name": peer.business_name if peer else None,
                "peer_profile_photo_url": peer.profile_photo_url if peer else None,
                "peer_mobile_number": (peer.whatsapp_number or peer.mobile_number) if peer else None,
                "last_message_time": last_message_time,
                "last_message_content": last_message_content,
                "last_message_sender_id": last_message_sender_id,
                "unread_count": unread_count,
            }
        )
    
    # Sort output by last_message_time in descending order (newest message first)
    output.sort(key=lambda x: x["last_message_time"], reverse=True)
    return output


@router.post("/conversations/{conversation_id}/read")
async def mark_conversation_as_read(conversation_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    conversation = _get_conversation_or_404(db, conversation_id, user)
    now = datetime.utcnow()
    
    # Mark messages as read
    db.query(Message).filter(
        Message.conversation_id == conversation_id,
        Message.receiver_id == user.id,
        Message.read_at.is_(None)
    ).update({
        Message.read_at: now,
        Message.status: "read",
        Message.delivered_at: Message.delivered_at or now
    }, synchronize_session=False)

    # Broadcast read_ack to connected clients so sender gets Blue Double Ticks in real time
    await manager.broadcast(conversation_id, {
        "type": "read_ack",
        "conversation_id": conversation_id,
        "user_id": user.id,
        "read_at": now.isoformat()
    })
    
    # Mark related notifications from this peer as read
    peer_id = conversation.participant_2_id if conversation.participant_1_id == user.id else conversation.participant_1_id
    peer = db.query(User).filter(User.id == peer_id).first()
    if peer:
        like_clauses = [
            Notification.message.ilike(f"%{peer.first_name}%"),
            Notification.message.ilike(f"%{peer.last_name}%"),
        ]
        if peer.business_name:
            like_clauses.append(Notification.message.ilike(f"%{peer.business_name}%"))
        if peer.user_id:
            like_clauses.append(Notification.message.ilike(f"%{peer.user_id}%"))
            
        db.query(Notification).filter(
            Notification.user_id == user.id,
            Notification.is_read.is_(False),
            or_(*like_clauses)
        ).update({Notification.is_read: True}, synchronize_session=False)

    db.commit()

    # Clear active push notifications for this conversation across user's devices
    try:
        push_clear_notification(db, user.id, conversation_id)
    except Exception:
        pass

    return {"message": "Conversation marked as read"}


@router.get("/users/search")
def search_chat_users(q: str = "", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    query_text = (q or "").strip()

    filters = [
        User.is_active.is_(True),
        User.id != user.id,
    ]

    if query_text:
        like = f"%{query_text}%"
        filters.append(
            or_(
                User.user_id.ilike(like),
                User.first_name.ilike(like),
                User.last_name.ilike(like),
                User.email.ilike(like),
                User.business_name.ilike(like),
                User.mobile_number.ilike(like),
            )
        )

    users = (
        db.query(User)
        .filter(*filters)
        .order_by(User.first_name.asc(), User.last_name.asc())
        .limit(30)
        .all()
    )

    return [
        {
            "id": item.id,
            "user_id": item.user_id,
            "first_name": item.first_name,
            "last_name": item.last_name,
            "full_name": f"{item.first_name} {item.last_name}".strip(),
            "email": item.email,
            "role": item.role,
            "business_name": item.business_name,
            "profile_photo_url": item.profile_photo_url,
        }
        for item in users
    ]


@router.get("/messages/{conversation_id}")
def get_messages(conversation_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    conversation = _get_conversation_or_404(db, conversation_id, user)

    # Automatically mark unread messages for this user in this conversation as read
    db.query(Message).filter(
        Message.conversation_id == conversation_id,
        Message.receiver_id == user.id,
        Message.read_at.is_(None)
    ).update({Message.read_at: datetime.utcnow()}, synchronize_session=False)

    # Mark related notifications from this peer as read
    peer_id = conversation.participant_2_id if conversation.participant_1_id == user.id else conversation.participant_1_id
    peer = db.query(User).filter(User.id == peer_id).first()
    if peer:
        like_clauses = [
            Notification.message.ilike(f"%{peer.first_name}%"),
            Notification.message.ilike(f"%{peer.last_name}%"),
        ]
        if peer.business_name:
            like_clauses.append(Notification.message.ilike(f"%{peer.business_name}%"))
        if peer.user_id:
            like_clauses.append(Notification.message.ilike(f"%{peer.user_id}%"))
            
        db.query(Notification).filter(
            Notification.user_id == user.id,
            Notification.is_read.is_(False),
            or_(*like_clauses)
        ).update({Notification.is_read: True}, synchronize_session=False)

    db.commit()

    # Clear active push notifications for this conversation across user's devices
    try:
        push_clear_notification(db, user.id, conversation_id)
    except Exception:
        pass

    messages = (
        db.query(Message)
        .filter(
            Message.conversation_id == conversation_id,
            ~Message.content.in_(["__typing__", "__stop_typing__"]),
            ~Message.content.like("__seen__:%"),
            ~Message.content.like("__delete__:%"),
            ~Message.content.like("__reaction__:%")
        )
        .order_by(Message.created_at.asc())
        .all()
    )
    return messages


@router.post("/messages/{conversation_id}")
async def send_message(
    conversation_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    conversation = _get_conversation_or_404(db, conversation_id, user)
    content = str(payload.get("content") or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Message content is required")

    msg_type = str(payload.get("message_type") or "text")
    if msg_type == "quotation_request" and user.role != UserRole.CUSTOMER.value:
        raise HTTPException(status_code=400, detail="Only customers can request quotations")

    receiver_id = conversation.participant_2_id if conversation.participant_1_id == user.id else conversation.participant_1_id
    status_val, delivered_at, read_at = determine_message_status(db, conversation_id, receiver_id)

    msg = Message(
        conversation_id=conversation_id,
        sender_id=user.id,
        receiver_id=receiver_id,
        content=content,
        message_type=msg_type,
        status=status_val,
        delivered_at=delivered_at,
        read_at=read_at,
        created_at=datetime.utcnow(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)

    # Broadcast to active WebSockets in the conversation room
    await manager.broadcast(
        conversation_id,
        {
            "id": msg.id,
            "conversation_id": conversation_id,
            "sender_id": user.id,
            "receiver_id": receiver_id,
            "content": content,
            "message_type": msg.message_type,
            "status": msg.status,
            "delivered_at": msg.delivered_at.isoformat() if msg.delivered_at else None,
            "read_at": msg.read_at.isoformat() if msg.read_at else None,
            "created_at": msg.created_at.isoformat(),
        },
    )

    # Trigger Web Push notification in the background if receiver is NOT active in this chat room
    if status_val != "read":
        run_push_in_background(
            user_id=receiver_id,
            title=f"{user.first_name} {user.last_name}".strip(),
            message=content,
            sender_id=user.id,
            conversation_id=conversation_id,
            message_type=msg.message_type,
        )

    return msg


@router.get("/conversations/{conversation_id}/quotations")
def list_conversation_quotations(conversation_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    conversation = _get_conversation_or_404(db, conversation_id, user)
    p1_id = conversation.participant_1_id
    p2_id = conversation.participant_2_id

    data = (
        db.query(Quotation)
        .filter(
            or_(
                (Quotation.business_id == p1_id) & (Quotation.customer_id == p2_id),
                (Quotation.business_id == p2_id) & (Quotation.customer_id == p1_id),
            )
        )
        .order_by(Quotation.id.desc())
        .all()
    )
    return data


@router.post("/conversations/{conversation_id}/quotations")
async def create_quotation_in_chat(
    conversation_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role not in {UserRole.BUSINESS.value, UserRole.ADMIN.value, UserRole.SUPER_ADMIN.value}:
        raise HTTPException(status_code=403, detail="Only business accounts can create quotations")

    conversation = _get_conversation_or_404(db, conversation_id, user)
    peer_id = conversation.participant_2_id if conversation.participant_1_id == user.id else conversation.participant_1_id
    customer = db.query(User).filter(User.id == peer_id, User.is_active.is_(True)).first()
    if not customer:
        raise HTTPException(status_code=400, detail="Chat peer not found or inactive")

    items = payload.get("items") or []
    if not items:
        raise HTTPException(status_code=400, detail="At least one product item is required")

    validity_date = payload.get("validity_date")
    if not validity_date:
        raise HTTPException(status_code=400, detail="validity_date is required")

    discount = float(payload.get("discount") or 0)
    shipping_charges = float(payload.get("shipping_charges") or 0)

    quotation = Quotation(
        quotation_number="TEMP",
        customer_id=customer.id,
        business_id=user.id,
        discount=discount,
        shipping_charges=shipping_charges,
        validity_date=validity_date,
        status=QuotationStatus.SENT.value,
    )
    db.add(quotation)
    db.flush()

    tax_percentage_override = payload.get("tax_percentage")
    if tax_percentage_override is not None:
        try:
            tax_percentage_override = float(tax_percentage_override)
        except (ValueError, TypeError):
            tax_percentage_override = None

    tax_amount = 0.0
    gross_total = 0.0
    for item in items:
        product_id = int(item.get("product_id", 0))
        quantity = int(item.get("quantity", 0))
        if quantity <= 0:
            continue

        product = (
            db.query(Product)
            .filter(Product.id == product_id, Product.business_id == user.id, Product.status == "active")
            .first()
        )
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {product_id} not found for this business")

        item_tax_override = item.get("tax_percentage")
        if item_tax_override is not None:
            try:
                item_tax_rate = float(item_tax_override)
            except (ValueError, TypeError):
                item_tax_rate = product.tax_percentage
        elif tax_percentage_override is not None:
            item_tax_rate = tax_percentage_override
        else:
            item_tax_rate = product.tax_percentage

        subtotal = product.unit_price * quantity
        gross_total += subtotal
        tax_amount += subtotal * (item_tax_rate / 100.0)

        db.add(
            QuotationItem(
                quotation_id=quotation.id,
                product_id=product.id,
                quantity=quantity,
                unit_price=product.unit_price,
                tax_percentage=item_tax_rate,
                subtotal=subtotal,
            )
        )

    quotation.quotation_number = generate_code("QTN", quotation.id)
    quotation.tax_amount = tax_amount
    quotation.total_value = gross_total + tax_amount + shipping_charges - discount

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
        sender_id=user.id,
        receiver_id=customer.id,
        message_type="quotation",
        content=json.dumps(chat_payload),
        created_at=datetime.utcnow(),
    )
    db.add(message)

    # Trigger Web Push notification in the background if receiver is NOT active in this chat room
    if not manager.is_user_in_chat(conversation.id, customer.id):
        run_push_in_background(
            user_id=customer.id,
            title="New Quotation",
            message=message.content,
            sender_id=user.id,
            conversation_id=conversation.id,
            message_type="quotation",
        )

    db.commit()
    db.refresh(message)

    awaitable_payload = {
        "id": message.id,
        "conversation_id": message.conversation_id,
        "sender_id": message.sender_id,
        "receiver_id": message.receiver_id,
        "message_type": message.message_type,
        "content": message.content,
        "created_at": message.created_at.isoformat(),
    }

    # Push quotation chat payload to all connected clients in this conversation immediately.
    await manager.broadcast(conversation.id, awaitable_payload)

    return {
        "quotation_id": quotation.id,
        "quotation_number": quotation.quotation_number,
        "total": quotation.total_value,
        "status": quotation.status,
        "chat_message": awaitable_payload,
    }


@router.websocket("/ws/chat/{conversation_id}")
async def websocket_chat(websocket: WebSocket, conversation_id: int):
    token = websocket.query_params.get("token")
    payload = decode_token(token or "")
    if not payload:
        await websocket.close(code=1008)
        return

    try:
        with SessionLocal() as db:
            user = db.query(User).filter(User.user_id == payload["sub"], User.is_active.is_(True)).first()
            conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()

            if not user or not conversation or user.id not in [conversation.participant_1_id, conversation.participant_2_id]:
                await websocket.close(code=1008)
                return

            my_user_id = user.id
            my_user_uuid = user.user_id
            my_user_first_name = user.first_name
            my_user_last_name = user.last_name
            my_user_role = user.role
            p1_id = conversation.participant_1_id
            p2_id = conversation.participant_2_id

            await manager.connect(conversation_id, my_user_id, websocket)

            # Update any unread messages received by user in this conversation to "read"
            now = datetime.utcnow()
            db.query(Message).filter(
                Message.conversation_id == conversation_id,
                Message.receiver_id == my_user_id,
                Message.read_at.is_(None)
            ).update({
                Message.read_at: now,
                Message.status: "read",
                Message.delivered_at: Message.delivered_at or now
            }, synchronize_session=False)

            # Update any "sent" messages received by user across conversations to "delivered"
            db.query(Message).filter(
                Message.receiver_id == my_user_id,
                Message.status == "sent"
            ).update({
                Message.status: "delivered",
                Message.delivered_at: now
            }, synchronize_session=False)
            db.commit()

        # Broadcast initial online status checklist and read_ack to room
        await websocket.send_json({
            "type": "status_initial",
            "online_users": list(manager.online_users[conversation_id])
        })
        await manager.broadcast(conversation_id, {
            "type": "read_ack",
            "conversation_id": conversation_id,
            "user_id": my_user_id,
            "read_at": now.isoformat()
        })

        while True:
            content = await websocket.receive_text()
            receiver_id = (
                p2_id if p1_id == my_user_id else p1_id
            )

            # Intercept system typing and seen control events to avoid saving them in database
            if content == "__typing__" or content == "__stop_typing__" or content.startswith("__seen__:"):
                if content.startswith("__seen__:"):
                    try:
                        seen_now = datetime.utcnow()
                        with SessionLocal() as db:
                            # Mark all unread messages received by user in this conversation up to this point as read
                            db.query(Message).filter(
                                Message.conversation_id == conversation_id,
                                Message.receiver_id == my_user_id,
                                Message.read_at.is_(None)
                            ).update({
                                Message.read_at: seen_now,
                                Message.status: "read",
                                Message.delivered_at: Message.delivered_at or seen_now
                            }, synchronize_session=False)
                            db.commit()

                        await manager.broadcast(conversation_id, {
                            "type": "read_ack",
                            "conversation_id": conversation_id,
                            "user_id": my_user_id,
                            "read_at": seen_now.isoformat()
                        })
                        
                        with SessionLocal() as db:
                            try:
                                push_clear_notification(db, my_user_id, conversation_id)
                            except Exception:
                                pass
                    except Exception:
                        pass
                
                await manager.broadcast(
                    conversation_id,
                    {
                        "id": f"sys_{uuid4()}",
                        "conversation_id": conversation_id,
                        "sender_id": my_user_id,
                        "receiver_id": receiver_id,
                        "content": content,
                        "message_type": "system",
                        "created_at": datetime.utcnow().isoformat(),
                    }
                )
                continue

            # Intercept system delete message events
            if content.startswith("__delete__:"):
                try:
                    target_msg_id = int(content.split(":", 1)[1])
                    with SessionLocal() as db:
                        target_msg = db.query(Message).filter(Message.id == target_msg_id).first()
                        if target_msg and (target_msg.sender_id == my_user_id or my_user_role == "admin"):
                            db.delete(target_msg)
                            db.commit()
                            await manager.broadcast(
                                conversation_id,
                                {
                                    "type": "delete",
                                    "message_id": target_msg_id,
                                }
                            )
                except Exception:
                    pass
                continue

            # Intercept system reaction events
            if content.startswith("__reaction__:"):
                try:
                    parts = content.split(":", 2)
                    target_msg_id = int(parts[1])
                    emoji = parts[2]
                    
                    with SessionLocal() as db:
                        target_msg = db.query(Message).filter(Message.id == target_msg_id).first()
                        if target_msg:
                            msg_payload = {}
                            trimmed_content = target_msg.content.strip() if target_msg.content else ""
                            if trimmed_content.startswith("{") and trimmed_content.endswith("}"):
                                try:
                                    msg_payload = json.loads(trimmed_content)
                                except Exception:
                                    msg_payload = {"text": target_msg.content, "type": "text"}
                            else:
                                msg_payload = {"text": target_msg.content, "type": "text"}
                            
                            reactions = msg_payload.get("reactions", {})
                            if not emoji:
                                reactions.pop(str(my_user_uuid), None)
                            else:
                                reactions[str(my_user_uuid)] = emoji
                            
                            msg_payload["reactions"] = reactions
                            target_msg.content = json.dumps(msg_payload)
                            db.commit()
                            
                            await manager.broadcast(
                                conversation_id,
                                {
                                    "type": "reaction",
                                    "message_id": target_msg_id,
                                    "reactions": reactions,
                                }
                            )
                except Exception:
                    pass
                continue

            with SessionLocal() as db:
                status_val, delivered_at, read_at = determine_message_status(db, conversation_id, receiver_id)

                msg = Message(
                    conversation_id=conversation_id,
                    sender_id=my_user_id,
                    receiver_id=receiver_id,
                    content=content,
                    message_type="text",
                    status=status_val,
                    delivered_at=delivered_at,
                    read_at=read_at,
                    created_at=datetime.utcnow(),
                )
                db.add(msg)
                db.commit()
                db.refresh(msg)

                # Trigger Web Push notification in the background if receiver is NOT active in this chat room
                if status_val != "read":
                    run_push_in_background(
                        user_id=receiver_id,
                        title=f"{my_user_first_name} {my_user_last_name}".strip(),
                        message=content,
                        sender_id=my_user_id,
                        conversation_id=conversation_id,
                        message_type="text",
                    )

            await manager.broadcast(
                conversation_id,
                {
                    "id": msg.id,
                    "conversation_id": conversation_id,
                    "sender_id": my_user_id,
                    "receiver_id": receiver_id,
                    "content": content,
                    "message_type": "text",
                    "status": msg.status,
                    "delivered_at": msg.delivered_at.isoformat() if msg.delivered_at else None,
                    "read_at": msg.read_at.isoformat() if msg.read_at else None,
                    "created_at": msg.created_at.isoformat(),
                },
            )
    except WebSocketDisconnect:
        await manager.disconnect(conversation_id, my_user_id, websocket)


@router.post("/upload-file")
async def upload_chat_file(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    filename = file.filename or "file"
    suffix = Path(filename).suffix.lower()
    
    # Restrict extensions for security
    allowed_suffixes = {
        ".png", ".jpg", ".jpeg", ".gif", ".webp",  # Images
        ".pdf",                                   # PDFs
        ".doc", ".docx", ".xls", ".xlsx",         # Documents
        ".ppt", ".pptx", ".txt", ".csv",
        ".mp3", ".wav", ".m4a", ".ogg", ".webm"   # Voice/Audio Messages
    }
    if suffix not in allowed_suffixes:
        raise HTTPException(status_code=400, detail="File extension is not allowed.")

    # Restrict file size (10 MB)
    max_size = 10 * 1024 * 1024
    content = await file.read()
    if len(content) > max_size:
        raise HTTPException(status_code=400, detail="File size exceeds the 10MB limit.")

    # Optimize image if needed
    if suffix in {".jpg", ".jpeg", ".png", ".webp"}:
        content = optimize_image_if_needed(content, filename)

    file_name = f"{uuid4().hex}{suffix}"
    output_path = CHAT_UPLOAD_DIR / file_name
    output_path.write_bytes(content)

    return {
        "file_name": file_name,
        "file_url": f"/chat/files/{file_name}",
        "content_type": file.content_type
    }


@router.get("/files/{file_name}")
def download_chat_file(file_name: str):
    clean_filename = Path(file_name).name
    file_path = (CHAT_UPLOAD_DIR / clean_filename).resolve()
    
    if file_path.parent != CHAT_UPLOAD_DIR.resolve():
        raise HTTPException(status_code=400, detail="Access denied")
        
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
        
    return FileResponse(path=str(file_path))
