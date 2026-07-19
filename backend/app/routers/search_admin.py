from fastapi import APIRouter, Depends
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Invoice, Order, Product, Quotation, User, UserRole

router = APIRouter(tags=["search", "admin"])


@router.get("/search")
def global_search(q: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    like = f"%{q}%"
    
    filters = [
        User.is_active.is_(True),
        User.id != user.id,
        or_(
            User.user_id.ilike(like),
            User.first_name.ilike(like),
            User.last_name.ilike(like),
            User.email.ilike(like),
            User.business_name.ilike(like),
        ),
    ]

    if user.role == UserRole.BUSINESS.value:
        filters.append(User.role == UserRole.CUSTOMER.value)
    elif user.role == UserRole.CUSTOMER.value:
        filters.append(User.role == UserRole.BUSINESS.value)

    users_raw = (
        db.query(User)
        .filter(*filters)
        .limit(10)
        .all()
    )
    users = [
        {
            "id": item.id,
            "user_id": item.user_id,
            "first_name": item.first_name,
            "last_name": item.last_name,
            "email": item.email,
            "role": item.role,
            "business_name": item.business_name,
        }
        for item in users_raw
    ]
    products_query = db.query(Product).filter(Product.name.ilike(like))
    orders_query = db.query(Order).filter(or_(Order.order_id.ilike(like), Order.tracking_number.ilike(like)))
    invoices_query = db.query(Invoice)

    if user.role == UserRole.BUSINESS.value:
        products_query = products_query.filter(Product.business_id == user.id)
        orders_query = orders_query.filter(Order.business_id == user.id)
        invoices_query = invoices_query.join(Order, Invoice.order_id == Order.id).filter(Order.business_id == user.id)
    elif user.role == UserRole.CUSTOMER.value:
        orders_query = orders_query.filter(Order.customer_id == user.id)
        invoices_query = invoices_query.join(Order, Invoice.order_id == Order.id).filter(Order.customer_id == user.id)
        products_query = products_query.filter(Product.id == -1)

    products = products_query.limit(10).all()
    orders = orders_query.limit(10).all()
    invoices = invoices_query.filter(Invoice.invoice_number.ilike(like)).limit(10).all()

    return {
        "users": users,
        "products": products,
        "orders": orders,
        "invoices": invoices,
    }


@router.get("/admin/overview")
def admin_overview(db: Session = Depends(get_db), _: User = Depends(require_roles(UserRole.ADMIN.value))):
    return {
        "customers": db.query(User).filter(User.role == UserRole.CUSTOMER.value).count(),
        "businesses": db.query(User).filter(User.role == UserRole.BUSINESS.value).count(),
        "products": db.query(Product).count(),
        "orders": db.query(Order).count(),
        "quotations": db.query(Quotation).count(),
        "invoices": db.query(Invoice).count(),
    }


@router.patch("/admin/users/{user_id}/suspend")
def suspend_user(user_id: int, db: Session = Depends(get_db), _: User = Depends(require_roles(UserRole.ADMIN.value))):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return {"message": "User not found"}

    user.is_active = False
    db.commit()
    return {"message": "User suspended"}


@router.patch("/admin/users/{user_id}/activate")
def activate_user(user_id: int, db: Session = Depends(get_db), _: User = Depends(require_roles(UserRole.ADMIN.value))):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return {"message": "User not found"}

    user.is_active = True
    db.commit()
    return {"message": "User activated"}
