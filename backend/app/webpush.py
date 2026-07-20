import json
import logging
from datetime import datetime
from sqlalchemy.orm import Session
try:
    from pywebpush import webpush, WebPushException
    HAS_PYWEBPUSH = True
except ImportError:
    HAS_PYWEBPUSH = False
    class WebPushException(Exception):
        pass
    def webpush(*args, **kwargs):
        raise WebPushException("pywebpush package is not installed in the active Python environment.")

from app.config import settings
from app.models import PushSubscription, PendingPushNotification

logger = logging.getLogger("chatcrm.webpush")
if not HAS_PYWEBPUSH:
    logger.warning("pywebpush package is missing in this Python environment. Install with: pip install pywebpush")



def send_web_push_payload(db: Session, user_id: int, payload: dict) -> int:
    """
    Sends a Web Push payload to all active push subscriptions for a user.
    If delivery fails due to temporary network issues or if no subscription is reachable,
    the payload is stored in PendingPushNotification for automatic offline retry.
    Returns the number of successfully delivered push messages.
    """
    if not HAS_PYWEBPUSH:
        logger.warning("pywebpush package is not installed. Skipping push payload delivery.")
        return 0

    subscriptions = db.query(PushSubscription).filter(PushSubscription.user_id == user_id).all()
    payload_str = json.dumps(payload)

    is_clear_action = payload.get("action") == "clear_notification" or (isinstance(payload.get("data"), dict) and payload.get("data", {}).get("action") == "clear_notification")

    if not subscriptions:
        logger.info(f"No push subscriptions found for user {user_id}.")
        if not is_clear_action:
            pending = PendingPushNotification(
                user_id=user_id,
                payload_json=payload_str,
                status="pending",
                attempts=0
            )
            db.add(pending)
            db.commit()
        return 0

    success_count = 0
    failed_subs = []

    for sub in subscriptions:
        subscription_info = {
            "endpoint": sub.endpoint,
            "keys": {
                "p256dh": sub.p256dh,
                "auth": sub.auth
            }
        }

        try:
            webpush(
                subscription_info=subscription_info,
                data=payload_str,
                vapid_private_key=settings.VAPID_PRIVATE_KEY,
                vapid_claims={"sub": settings.VAPID_CLAIMS_SUB},
                ttl=86400  # 24 hours Web Push Service TTL
            )
            success_count += 1
            logger.info(f"Successfully sent Web Push notification to user {user_id} (sub_id={sub.id})")
        except WebPushException as ex:
            response_code = ex.response.status_code if ex.response else None
            logger.warning(f"Web Push delivery error for sub {sub.id} (status={response_code}): {ex}")

            if response_code in (404, 410):
                failed_subs.append(sub)
            elif not is_clear_action:
                pending = PendingPushNotification(
                    user_id=user_id,
                    subscription_id=sub.id,
                    payload_json=payload_str,
                    status="pending",
                    attempts=1,
                    last_error=str(ex)
                )
                db.add(pending)

        except Exception as ex:
            logger.error(f"Unexpected Web Push error for sub {sub.id}: {ex}")
            if not is_clear_action:
                pending = PendingPushNotification(
                    user_id=user_id,
                    subscription_id=sub.id,
                    payload_json=payload_str,
                    status="pending",
                    attempts=1,
                    last_error=str(ex)
                )
                db.add(pending)

    # Clean up expired subscriptions
    for sub in failed_subs:
        db.delete(sub)

    db.commit()
    return success_count


def flush_offline_push_queue(db: Session, user_id: int) -> int:
    """
    Delivers queued offline push notifications for a user upon reconnect or periodic sync.
    Returns count of successfully flushed pending notifications.
    """
    pendings = (
        db.query(PendingPushNotification)
        .filter(PendingPushNotification.user_id == user_id, PendingPushNotification.status == "pending")
        .order_by(PendingPushNotification.created_at.asc())
        .limit(50)
        .all()
    )

    if not pendings:
        return 0

    subscriptions = db.query(PushSubscription).filter(PushSubscription.user_id == user_id).all()
    if not subscriptions:
        return 0

    flushed_count = 0
    for pending in pendings:
        try:
            payload = json.loads(pending.payload_json)
        except Exception:
            pending.status = "failed"
            pending.last_error = "Invalid JSON payload"
            continue

        delivered = False
        for sub in subscriptions:
            subscription_info = {
                "endpoint": sub.endpoint,
                "keys": {
                    "p256dh": sub.p256dh,
                    "auth": sub.auth
                }
            }

            try:
                webpush(
                    subscription_info=subscription_info,
                    data=json.dumps(payload),
                    vapid_private_key=settings.VAPID_PRIVATE_KEY,
                    vapid_claims={"sub": settings.VAPID_CLAIMS_SUB},
                    ttl=86400
                )
                delivered = True
                flushed_count += 1
            except WebPushException as ex:
                response_code = ex.response.status_code if ex.response else None
                if response_code in (404, 410):
                    db.delete(sub)
            except Exception:
                pass

        if delivered:
            pending.status = "delivered"
            pending.updated_at = datetime.utcnow()
        else:
            pending.attempts += 1
            if pending.attempts >= 5:
                pending.status = "failed"
            pending.updated_at = datetime.utcnow()

    db.commit()
    return flushed_count
