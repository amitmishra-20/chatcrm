from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_roles
from app.models import Invoice, Notification, Order, Product, Quotation, User, UserRole

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/business")
def business_dashboard(db: Session = Depends(get_db), user: User = Depends(require_roles(UserRole.BUSINESS.value))):
    total_customers = (
        db.query(func.count(func.distinct(Order.customer_id))).filter(Order.business_id == user.id).scalar() or 0
    )
    total_orders = db.query(func.count(Order.id)).filter(Order.business_id == user.id).scalar() or 0
    total_sales = db.query(func.coalesce(func.sum(Order.total_amount), 0)).filter(Order.business_id == user.id).scalar() or 0
    total_quotations = db.query(func.count(Quotation.id)).filter(Quotation.business_id == user.id).scalar() or 0
    active_negotiations = (
        db.query(func.count(Quotation.id))
        .filter(Quotation.business_id == user.id, Quotation.status.in_(["negotiating", "counter_offer"]))
        .scalar()
        or 0
    )
    total_products = db.query(func.count(Product.id)).filter(Product.business_id == user.id).scalar() or 0
    total_invoices = (
        db.query(func.count(Invoice.id))
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.business_id == user.id)
        .scalar()
        or 0
    )
    unpaid_invoices = (
        db.query(func.count(Invoice.id))
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.business_id == user.id, Invoice.payment_status != "paid")
        .scalar()
        or 0
    )
    unpaid_amount = (
        db.query(func.coalesce(func.sum(Invoice.grand_total), 0))
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.business_id == user.id, Invoice.payment_status != "paid")
        .scalar()
        or 0
    )
    unread_notifications = (
        db.query(func.count(Notification.id))
        .filter(Notification.user_id == user.id, Notification.is_read.is_(False))
        .scalar()
        or 0
    )

    status_summary = {
        s: db.query(func.count(Order.id)).filter(Order.business_id == user.id, Order.status == s).scalar() or 0
        for s in [
            "quotation_generated",
            "under_negotiation",
            "confirmed",
            "in_process",
            "shipped",
            "delivered",
            "cancelled",
        ]
    }

    top_products = (
        db.query(Product.name, func.count(Product.id).label("count"))
        .filter(Product.business_id == user.id)
        .group_by(Product.name)
        .order_by(func.count(Product.id).desc())
        .limit(5)
        .all()
    )

    monthly_sales_raw = (
        db.query(func.strftime("%Y-%m", Order.order_date).label("month"), func.coalesce(func.sum(Order.total_amount), 0))
        .filter(Order.business_id == user.id)
        .group_by("month")
        .order_by("month")
        .all()
    )

    recent_orders_raw = (
        db.query(Order.id, Order.order_id, Order.tracking_number, Order.status, Order.total_amount)
        .filter(Order.business_id == user.id)
        .order_by(Order.order_date.desc())
        .limit(8)
        .all()
    )

    recent_quotations_raw = (
        db.query(Quotation.id, Quotation.quotation_number, Quotation.status, Quotation.total_value)
        .filter(Quotation.business_id == user.id)
        .order_by(Quotation.created_at.desc())
        .limit(8)
        .all()
    )

    return {
        "total_customers": total_customers,
        "total_orders": total_orders,
        "total_sales": total_sales,
        "total_revenue": total_sales,
        "total_products": total_products,
        "total_quotations": total_quotations,
        "total_invoices": total_invoices,
        "unpaid_invoices": unpaid_invoices,
        "unpaid_amount": unpaid_amount,
        "active_negotiations": active_negotiations,
        "unread_notifications": unread_notifications,
        "status_summary": status_summary,
        "charts": {
            "monthly_sales": [{"month": m, "value": v} for m, v in monthly_sales_raw],
            "revenue_trends": [{"month": m, "value": v} for m, v in monthly_sales_raw],
            "top_customers": [],
            "top_products": [{"name": n, "count": c} for n, c in top_products],
        },
        "recent_orders": [
            {
                "id": item.id,
                "order_id": item.order_id,
                "tracking_number": item.tracking_number,
                "status": item.status,
                "total_amount": item.total_amount,
            }
            for item in recent_orders_raw
        ],
        "recent_quotations": [
            {
                "id": item.id,
                "quotation_number": item.quotation_number,
                "status": item.status,
                "total_value": item.total_value,
            }
            for item in recent_quotations_raw
        ],
    }


@router.get("/customer")
def customer_dashboard(db: Session = Depends(get_db), user: User = Depends(require_roles(UserRole.CUSTOMER.value))):
    active_orders = db.query(func.count(Order.id)).filter(Order.customer_id == user.id, Order.status != "delivered").scalar() or 0
    pending_quotations = (
        db.query(func.count(Quotation.id))
        .filter(Quotation.customer_id == user.id, Quotation.status.in_(["sent", "viewed"]))
        .scalar()
        or 0
    )
    negotiations = (
        db.query(func.count(Quotation.id))
        .filter(Quotation.customer_id == user.id, Quotation.status.in_(["negotiating", "counter_offer"]))
        .scalar()
        or 0
    )
    total_invoices = (
        db.query(func.count(Invoice.id))
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.customer_id == user.id)
        .scalar()
        or 0
    )
    unpaid_invoices = (
        db.query(func.count(Invoice.id))
        .join(Order, Invoice.order_id == Order.id)
        .filter(Order.customer_id == user.id, Invoice.payment_status != "paid")
        .scalar()
        or 0
    )
    unread_notifications = (
        db.query(func.count(Notification.id))
        .filter(Notification.user_id == user.id, Notification.is_read.is_(False))
        .scalar()
        or 0
    )
    order_history = db.query(func.count(Order.id)).filter(Order.customer_id == user.id).scalar() or 0

    recent_orders_raw = (
        db.query(Order.id, Order.order_id, Order.tracking_number, Order.status, Order.total_amount)
        .filter(Order.customer_id == user.id)
        .order_by(Order.order_date.desc())
        .limit(8)
        .all()
    )

    recent_quotations_raw = (
        db.query(Quotation.id, Quotation.quotation_number, Quotation.status, Quotation.total_value)
        .filter(Quotation.customer_id == user.id)
        .order_by(Quotation.created_at.desc())
        .limit(8)
        .all()
    )

    return {
        "active_orders": active_orders,
        "pending_quotations": pending_quotations,
        "negotiations": negotiations,
        "order_history": order_history,
        "total_invoices": total_invoices,
        "unpaid_invoices": unpaid_invoices,
        "unread_notifications": unread_notifications,
        "recent_orders": [
            {
                "id": item.id,
                "order_id": item.order_id,
                "tracking_number": item.tracking_number,
                "status": item.status,
                "total_amount": item.total_amount,
            }
            for item in recent_orders_raw
        ],
        "recent_quotations": [
            {
                "id": item.id,
                "quotation_number": item.quotation_number,
                "status": item.status,
                "total_value": item.total_value,
            }
            for item in recent_quotations_raw
        ],
    }
