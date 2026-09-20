from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Conversation, Invoice, Notification, Order, Product, Quotation, User, UserRole
from sqlalchemy import or_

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

    if db.bind.dialect.name == "postgresql":
        month_expr = func.to_char(Order.order_date, "YYYY-MM")
    else:
        month_expr = func.strftime("%Y-%m", Order.order_date)

    monthly_sales_raw = (
        db.query(month_expr.label("month"), func.coalesce(func.sum(Order.total_amount), 0))
        .filter(Order.business_id == user.id)
        .group_by(month_expr)
        .order_by(month_expr)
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
        "currency": "INR",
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


@router.get("/due-reminders")
def get_due_reminders(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    query = db.query(Invoice, Order).join(Order, Invoice.order_id == Order.id).filter(Invoice.balance_due > 0)

    if user.role == UserRole.BUSINESS.value:
        query = query.filter(Order.business_id == user.id)
    elif user.role == UserRole.CUSTOMER.value:
        query = query.filter(Order.customer_id == user.id)

    invoices_and_orders = query.all()

    customer_dues = {}

    for invoice, order in invoices_and_orders:
        target_user_id = order.customer_id if user.role != UserRole.CUSTOMER.value else order.business_id

        if target_user_id not in customer_dues:
            target_user = db.query(User).filter(User.id == target_user_id).first()
            if not target_user:
                continue

            customer_name = (
                f"{target_user.first_name} {target_user.last_name}".strip()
                or target_user.business_name
                or target_user.user_id
            )

            conv = (
                db.query(Conversation)
                .filter(
                    or_(
                        (Conversation.participant_1_id == user.id) & (Conversation.participant_2_id == target_user.id),
                        (Conversation.participant_1_id == target_user.id) & (Conversation.participant_2_id == user.id),
                    )
                )
                .first()
            )

            customer_dues[target_user_id] = {
                "customer_id": target_user.id,
                "peer_id": target_user.id,
                "customer_name": customer_name,
                "mobile_number": target_user.mobile_number or "",
                "due_amount": 0.0,
                "total_amount": 0.0,
                "currency": "INR",
                "oldest_due_date": invoice.created_at.isoformat() if invoice.created_at else "",
                "invoice_count": 0,
                "conversation_id": conv.id if conv else None,
            }

        item = customer_dues[target_user_id]
        item["due_amount"] += float(invoice.balance_due or 0.0)
        item["total_amount"] += float(invoice.grand_total or 0.0)
        item["invoice_count"] += 1
        if invoice.created_at and invoice.created_at.isoformat() < item["oldest_due_date"]:
            item["oldest_due_date"] = invoice.created_at.isoformat()

    results = list(customer_dues.values())
    results.sort(key=lambda x: x["due_amount"], reverse=True)
    return results

