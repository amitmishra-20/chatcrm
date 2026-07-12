from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Order, OrderStatus, User, UserRole
from app.schemas import OrderStatusUpdate
from app.services import push_notification

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("/status-options")
def status_options(_: User = Depends(get_current_user)):
    return {"statuses": [status.value for status in OrderStatus]}


@router.get("/")
def list_orders(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    query = db.query(Order)
    if user.role != UserRole.ADMIN.value:
        query = query.filter(or_(Order.customer_id == user.id, Order.business_id == user.id))

    return query.order_by(Order.id.desc()).all()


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

    allowed = [status.value for status in OrderStatus]
    if payload.status not in allowed:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {', '.join(allowed)}")

    order.status = payload.status
    push_notification(db, order.customer_id, "Order Status Changed", f"Order {order.order_id} is now {payload.status}")
    db.commit()
    return {"message": "Order status updated", "status": order.status}
