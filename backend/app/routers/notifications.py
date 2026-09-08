from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_current_user
from app.models import Notification, PushSubscription, User
from app.webpush import flush_offline_push_queue

router = APIRouter(prefix="/notifications", tags=["notifications"])


class PushKeysSchema(BaseModel):
    p256dh: str
    auth: str


class PushSubscribeSchema(BaseModel):
    endpoint: str
    keys: PushKeysSchema


class PushUnsubscribeSchema(BaseModel):
    endpoint: str


@router.get("")
@router.get("/", include_in_schema=False)
def list_notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.id.desc())
        .all()
    )


@router.patch("/{notification_id}/read")
def mark_read(notification_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    item = db.query(Notification).filter(Notification.id == notification_id, Notification.user_id == user.id).first()
    if not item:
        return {"message": "Notification not found"}

    item.is_read = True
    db.commit()
    return {"message": "Notification updated"}


@router.patch("/read-all")
def mark_all_read(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read.is_(False)).update(
        {Notification.is_read: True}, synchronize_session=False
    )
    db.commit()
    return {"message": "All notifications marked as read"}


@router.get("/unread-count")
def unread_count(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    count = (
        db.query(func.count(Notification.id))
        .filter(Notification.user_id == user.id, Notification.is_read.is_(False))
        .scalar()
        or 0
    )
    return {"unread_count": count}


@router.delete("/clear-all")
def clear_all_notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.query(Notification).filter(Notification.user_id == user.id).delete(synchronize_session=False)
    db.commit()
    return {"message": "All notifications cleared"}


@router.get("/vapid-public-key")
def get_vapid_public_key():
    return {"public_key": settings.VAPID_PUBLIC_KEY}


@router.post("/subscribe")
def subscribe_push(
    payload: PushSubscribeSchema,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    user_agent = request.headers.get("user-agent", "")[:500]
    existing = db.query(PushSubscription).filter(PushSubscription.endpoint == payload.endpoint).first()

    if existing:
        existing.user_id = user.id
        existing.p256dh = payload.keys.p256dh
        existing.auth = payload.keys.auth
        existing.user_agent = user_agent
        existing.updated_at = datetime.utcnow()
    else:
        sub = PushSubscription(
            user_id=user.id,
            endpoint=payload.endpoint,
            p256dh=payload.keys.p256dh,
            auth=payload.keys.auth,
            user_agent=user_agent,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db.add(sub)

    db.commit()

    # Automatically flush any pending offline push notifications queued for this user
    flush_offline_push_queue(db, user.id)

    return {"message": "Push subscription saved successfully"}


@router.post("/unsubscribe")
def unsubscribe_push(
    payload: PushUnsubscribeSchema,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    db.query(PushSubscription).filter(
        PushSubscription.endpoint == payload.endpoint,
        PushSubscription.user_id == user.id
    ).delete(synchronize_session=False)
    db.commit()
    return {"message": "Push subscription removed"}


@router.post("/push/sync")
def sync_push_queue(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    flushed = flush_offline_push_queue(db, user.id)
    return {"flushed_count": flushed, "message": "Offline push queue synced"}


