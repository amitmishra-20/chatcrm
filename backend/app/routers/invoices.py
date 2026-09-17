from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Invoice, Order, Product, Quotation, QuotationItem, User, UserRole
from app.security import decode_token
from app.services import generate_code, push_notification, render_invoice_pdf

router = APIRouter(prefix="/invoices", tags=["invoices"])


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


def _serialize_invoice(db: Session, invoice: Invoice) -> dict:
    data = {column.name: getattr(invoice, column.name) for column in Invoice.__table__.columns}
    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    data["customer_details"] = _customer_details(db, order.customer_id if order else None)
    return data


@router.patch("/{invoice_id}/payment-status")
def update_payment_status(
    invoice_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.BUSINESS.value, UserRole.ADMIN.value)),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if user.role == UserRole.BUSINESS.value and order.business_id != user.id:
        raise HTTPException(status_code=403, detail="Not your invoice")

    amount_paid = payload.get("amount_paid", None)
    if amount_paid is not None:
        try:
            paid = max(0.0, float(amount_paid))
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="Invalid amount_paid")
        invoice.amount_paid = min(paid, float(invoice.grand_total or 0))

    payment_status = str(payload.get("payment_status", "")).strip().lower()
    if payment_status and payment_status not in {"pending", "paid", "partial", "overdue", "payment_submitted"}:
        raise HTTPException(status_code=400, detail="Invalid payment_status")

    if invoice.amount_paid >= float(invoice.grand_total or 0):
        invoice.payment_status = payment_status or "paid"
    elif invoice.amount_paid > 0:
        invoice.payment_status = payment_status or "partial"
    else:
        invoice.payment_status = payment_status or "pending"

    invoice.balance_due = max(0.0, float(invoice.grand_total or 0) - float(invoice.amount_paid or 0))
    db.commit()

    push_notification(
        db,
        order.customer_id,
        "Invoice Payment Update",
        f"Invoice {invoice.invoice_number} status updated to {invoice.payment_status}",
    )

    return {
        "message": "Payment status updated",
        "invoice_id": invoice.id,
        "invoice_number": invoice.invoice_number,
        "payment_status": invoice.payment_status,
        "amount_paid": invoice.amount_paid,
        "balance_due": invoice.balance_due,
    }


@router.post("/{invoice_id}/pay")
def pay_invoice_customer(
    invoice_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if user.role not in {UserRole.ADMIN.value, UserRole.SUPER_ADMIN.value} and user.id != order.customer_id:
        raise HTTPException(status_code=403, detail="Only the customer can submit a payment")

    payment_method = str(payload.get("payment_method") or "UPI").strip().upper()
    amount = float(payload.get("amount") or invoice.balance_due)
    if amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid payment amount")

    # Set status to payment_submitted pending business verification
    invoice.payment_status = "payment_submitted"

    push_notification(
        db,
        order.business_id,
        "Invoice Payment Submitted",
        f"Customer submitted payment of {amount:.2f} {invoice.currency or 'INR'} via {payment_method} for Invoice {invoice.invoice_number}. Business confirmation required.",
    )
    db.commit()

    return {
        "message": f"Payment submission of {amount} INR received via {payment_method}. Awaiting business confirmation.",
        "invoice_number": invoice.invoice_number,
        "payment_status": invoice.payment_status,
        "amount_paid": invoice.amount_paid,
        "balance_due": invoice.balance_due,
    }


@router.post("/generate/{order_id}")
def generate_invoice(
    order_id: int,
    payload: dict | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.BUSINESS.value, UserRole.ADMIN.value)),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if user.role == UserRole.BUSINESS.value and order.business_id != user.id:
        raise HTTPException(status_code=403, detail="Not your order")

    existing = db.query(Invoice).filter(Invoice.order_id == order.id).first()
    if existing:
        return {
            "invoice_number": existing.invoice_number,
            "pdf_path": existing.pdf_path,
            "payment_status": existing.payment_status,
            "amount_paid": existing.amount_paid,
            "balance_due": existing.balance_due,
        }

    invoice = Invoice(invoice_number="TEMP", order_id=order.id, grand_total=order.total_amount)
    db.add(invoice)
    db.flush()

    invoice.invoice_number = generate_code("INV", invoice.id)
    order.invoice_number = invoice.invoice_number

    quotation = db.query(Quotation).filter(Quotation.id == order.quotation_id).first()
    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    products = {
        product.id: product
        for product in db.query(Product).filter(Product.id.in_([item.product_id for item in items])).all()
    }
    customer = db.query(User).filter(User.id == order.customer_id).first()
    business = db.query(User).filter(User.id == order.business_id).first()

    amount_paid = 0.0
    if payload and payload.get("amount_paid") is not None:
        try:
            amount_paid = max(0.0, float(payload.get("amount_paid")))
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="Invalid amount_paid")
    invoice.amount_paid = min(amount_paid, float(invoice.grand_total or 0))
    invoice.balance_due = max(0.0, float(invoice.grand_total or 0) - invoice.amount_paid)
    if invoice.amount_paid >= float(invoice.grand_total or 0):
        invoice.payment_status = "paid"
    elif invoice.amount_paid > 0:
        invoice.payment_status = "partial"
    else:
        invoice.payment_status = "pending"

    enriched_items = []
    for item in items:
        product = products.get(item.product_id)
        enriched_items.append(
            {
                "product_name": product.name if product else f"Product #{item.product_id}",
                "sku": product.sku_code if product else "",
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "tax_percentage": item.tax_percentage,
                "subtotal": item.subtotal,
            }
        )

    invoice.pdf_path = render_invoice_pdf(invoice, order, quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)
    push_notification(db, order.customer_id, "Invoice Generated", f"Invoice {invoice.invoice_number} is available")
    db.commit()
    return {
        "invoice_number": invoice.invoice_number,
        "pdf_path": invoice.pdf_path,
        "payment_status": invoice.payment_status,
        "amount_paid": invoice.amount_paid,
        "balance_due": invoice.balance_due,
    }


@router.get("")
@router.get("/", include_in_schema=False)
def list_invoices(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if user.role == UserRole.ADMIN.value:
        return [_serialize_invoice(db, inv) for inv in db.query(Invoice).order_by(Invoice.id.desc()).all()]

    invoices = (
        db.query(Invoice)
        .join(Order, Invoice.order_id == Order.id)
        .filter(or_(Order.customer_id == user.id, Order.business_id == user.id))
        .order_by(Invoice.id.desc())
        .all()
    )
    return [_serialize_invoice(db, inv) for inv in invoices]


@router.get("/{invoice_number}/download")
def download_invoice(invoice_number: str, request: Request, token: str | None = None, db: Session = Depends(get_db)):
    bearer = request.headers.get("Authorization", "")
    raw_token = token
    if bearer.lower().startswith("bearer "):
        raw_token = bearer.split(" ", 1)[1].strip()

    payload = decode_token(raw_token or "")
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = db.query(User).filter(User.user_id == payload.get("sub"), User.is_active.is_(True)).first()
    if not user:
        raise HTTPException(status_code=401, detail="Inactive or missing user")

    invoice = db.query(Invoice).filter(Invoice.invoice_number == invoice_number).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    if user.role != UserRole.ADMIN.value and user.id not in [order.customer_id, order.business_id]:
        raise HTTPException(status_code=403, detail="Access denied")

    # Regenerate the PDF on download to ensure updates (logo, company name, address, layout) are applied.
    quotation = db.query(Quotation).filter(Quotation.id == order.quotation_id).first()
    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    products = {
        product.id: product
        for product in db.query(Product).filter(Product.id.in_([item.product_id for item in items])).all()
    }
    customer = db.query(User).filter(User.id == order.customer_id).first()
    business = db.query(User).filter(User.id == order.business_id).first()

    enriched_items = []
    for item in items:
        product = products.get(item.product_id)
        enriched_items.append(
            {
                "product_name": product.name if product else f"Product #{item.product_id}",
                "sku": product.sku_code if product else "",
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "tax_percentage": item.tax_percentage,
                "subtotal": item.subtotal,
            }
        )

    pdf_path = render_invoice_pdf(invoice, order, quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)
    invoice.pdf_path = pdf_path
    db.commit()

    return FileResponse(path=pdf_path, media_type="application/pdf", filename=f"{invoice.invoice_number}.pdf")

@router.post("/{invoice_number}/share")
def share_invoice_to_customer(
    invoice_number: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    invoice = db.query(Invoice).filter(Invoice.invoice_number == invoice_number).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if user.role == UserRole.BUSINESS.value and order.business_id != user.id:
        raise HTTPException(status_code=403, detail="Not your invoice")

    if user.role not in [UserRole.BUSINESS.value, UserRole.ADMIN.value]:
        raise HTTPException(status_code=403, detail="Only business or admin can share invoice")

    invoice_url = f"/invoices/{invoice.invoice_number}/download"
    push_notification(
        db,
        order.customer_id,
        "Invoice Shared",
        f"Invoice {invoice.invoice_number} has been shared with you. Open: {invoice_url}",
    )

    return {
        "message": "Invoice shared with customer",
        "invoice_number": invoice.invoice_number,
        "customer_id": order.customer_id,
        "invoice_url": invoice_url,
    }


@router.get("/public/{invoice_number}/pdf")
def download_public_invoice_pdf(
    invoice_number: str,
    db: Session = Depends(get_db),
):
    from fastapi.responses import FileResponse
    invoice = db.query(Invoice).filter(Invoice.invoice_number == invoice_number).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    quotation = db.query(Quotation).filter(Quotation.id == order.quotation_id).first()
    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    products = {
        product.id: product
        for product in db.query(Product).filter(Product.id.in_([item.product_id for item in items])).all()
    }
    customer = db.query(User).filter(User.id == order.customer_id).first()
    business = db.query(User).filter(User.id == order.business_id).first()

    enriched_items = []
    for item in items:
        product = products.get(item.product_id)
        enriched_items.append(
            {
                "product_name": product.name if product else f"Product #{item.product_id}",
                "sku": product.sku_code if product else "",
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "tax_percentage": item.tax_percentage,
                "subtotal": item.subtotal,
            }
        )

    pdf_path = render_invoice_pdf(invoice, order, quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)
    invoice.pdf_path = pdf_path
    db.commit()

    return FileResponse(path=pdf_path, media_type="application/pdf", filename=f"{invoice.invoice_number}.pdf")


@router.post("/{invoice_number}/share-email")
def share_invoice_via_email(
    invoice_number: str,
    payload: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from app.services import send_document_via_email
    invoice = db.query(Invoice).filter(Invoice.invoice_number == invoice_number).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")

    order = db.query(Order).filter(Order.id == invoice.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if user.role != UserRole.ADMIN.value and user.id not in [order.customer_id, order.business_id]:
        raise HTTPException(status_code=403, detail="Access denied")

    target_email = payload.get("email")
    if not target_email:
        customer = db.query(User).filter(User.id == order.customer_id).first()
        if customer and customer.email:
            target_email = customer.email

    if not target_email:
        raise HTTPException(status_code=400, detail="Recipient email address is required")

    quotation = db.query(Quotation).filter(Quotation.id == order.quotation_id).first()
    items = db.query(QuotationItem).filter(QuotationItem.quotation_id == quotation.id).all()
    products = {
        product.id: product
        for product in db.query(Product).filter(Product.id.in_([item.product_id for item in items])).all()
    }
    customer = db.query(User).filter(User.id == order.customer_id).first()
    business = db.query(User).filter(User.id == order.business_id).first()

    enriched_items = []
    for item in items:
        product = products.get(item.product_id)
        enriched_items.append(
            {
                "product_name": product.name if product else f"Product #{item.product_id}",
                "sku": product.sku_code if product else "",
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "tax_percentage": item.tax_percentage,
                "subtotal": item.subtotal,
            }
        )

    pdf_path = render_invoice_pdf(invoice, order, quotation, customer, business, enriched_items, db=db, viewer_currency=customer.currency)
    invoice.pdf_path = pdf_path
    db.commit()

    subject = f"Invoice {invoice.invoice_number} from {business.business_name or 'ChatCRM Business'}"
    body_text = (
        f"Hello,\n\n"
        f"Please find attached the invoice {invoice.invoice_number} generated on ChatCRM.\n\n"
        f"Best regards,\n"
        f"{business.business_name or 'ChatCRM Business'}"
    )

    success = send_document_via_email(
        to_email=target_email,
        subject=subject,
        body_text=body_text,
        file_path=pdf_path,
        filename=f"{invoice.invoice_number}.pdf"
    )

    if not success:
        raise HTTPException(status_code=500, detail="Failed to send email. Please check SMTP settings.")

    return {"message": f"Invoice sent to {target_email} successfully!"}

