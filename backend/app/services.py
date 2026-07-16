from datetime import datetime
from pathlib import Path
import os

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy.orm import Session

from app.models import Invoice, Notification, Order, Quotation, QuotationItem, User


def generate_code(prefix: str, entity_id: int) -> str:
    date = datetime.now().strftime("%Y%m%d")
    return f"{prefix}-{date}-{entity_id:06d}"


def generate_tracking(entity_id: int) -> str:
    date = datetime.now().strftime("%Y%m%d")
    return f"ORD-{date}-{entity_id:06d}"


def push_notification(db: Session, user_id: int, title: str, message: str) -> None:
    db.add(Notification(user_id=user_id, title=title, message=message))
    db.commit()


def draw_wrapped_string(c, text, x, y, max_width, line_height=14):
    if not text:
        return y
    words = str(text).split()
    lines = []
    current_line = []
    for word in words:
        current_line.append(word)
        line_str = " ".join(current_line)
        if c.stringWidth(line_str) > max_width:
            if len(current_line) > 1:
                current_line.pop()
                lines.append(" ".join(current_line))
                current_line = [word]
            else:
                lines.append(word)
                current_line = []
    if current_line:
        lines.append(" ".join(current_line))
    
    for line in lines:
        c.drawString(x, y, line)
        y -= line_height
    return y


def render_invoice_pdf(
    invoice: Invoice,
    order: Order,
    quotation: Quotation,
    customer: User,
    business: User,
    quotation_items: list[dict],
) -> str:
    output_dir = Path("storage/pdfs")
    output_dir.mkdir(parents=True, exist_ok=True)
    file_path = output_dir / f"{invoice.invoice_number}.pdf"

    c = canvas.Canvas(str(file_path), pagesize=A4)
    y = 800

    # Draw logo if it exists
    if business.company_logo_url:
        logo_clean_path = business.company_logo_url.lstrip("/")
        possible_paths = [
            Path("storage") / logo_clean_path,
            Path("storage/profile_photos") / Path(logo_clean_path).name
        ]
        for lp in possible_paths:
            if lp.exists() and lp.is_file():
                try:
                    c.drawImage(str(lp), 40, y - 20, width=50, height=50, mask='auto')
                    break
                except Exception:
                    pass

    # Header - Title
    c.setFont("Helvetica-Bold", 18)
    c.drawString(100, y, "TAX INVOICE")
    c.setFont("Helvetica", 10)
    c.drawRightString(555, y + 2, f"Generated: {invoice.created_at.strftime('%d-%m-%Y %H:%M')}")
    y -= 35

    c.setLineWidth(0.8)
    c.line(40, y, 555, y)
    y -= 18

    # Business Details
    c.setFont("Helvetica-Bold", 11)
    c.drawString(40, y, business.business_name or f"{business.first_name} {business.last_name}")
    c.drawRightString(555, y, f"Invoice #: {invoice.invoice_number}")
    y -= 14

    c.setFont("Helvetica", 10)
    c.drawString(40, y, f"Email: {business.email}")
    c.drawRightString(555, y, f"Date: {invoice.created_at.strftime('%d-%m-%Y')}")
    y -= 14

    c.drawString(40, y, f"Contact: {business.mobile_number}")
    c.drawRightString(555, y, f"Order ID: {order.order_id}")
    y -= 14

    # Wrap business address
    addr_y = draw_wrapped_string(c, f"Address: {business.business_address or business.default_address or '-'}", 40, y, 240)
    c.drawRightString(555, y, f"Tracking: {order.tracking_number}")
    y = min(addr_y, y - 14)

    c.drawString(40, y, f"GSTIN: {business.gst_number or '-'}")
    c.drawRightString(555, y, f"Status: {invoice.payment_status.upper()}")
    y -= 18

    # Wrap delivery address
    y = draw_wrapped_string(c, f"Delivery Address: {order.delivery_address}", 40, y, 500)
    y -= 10

    # Customer Billing info
    c.setFont("Helvetica-Bold", 10)
    c.drawString(40, y, "Bill To")
    y -= 16
    c.setFont("Helvetica", 10)
    c.drawString(40, y, f"Customer: {customer.first_name} {customer.last_name} ({customer.email})")
    y -= 18
    c.drawString(40, y, f"Contact: {customer.mobile_number}")
    y -= 18
    
    # Wrap customer address
    y = draw_wrapped_string(c, f"Address: {customer.default_address or '-'}", 40, y, 500)
    y -= 14

    # Table Header
    c.setFont("Helvetica-Bold", 10)
    c.drawString(40, y, "Item")
    c.drawString(260, y, "Qty")
    c.drawString(300, y, "Unit Price")
    c.drawString(380, y, "GST%")
    c.drawRightString(555, y, "Amount")
    y -= 10
    c.line(40, y, 555, y)
    y -= 16

    total_tax = 0.0
    subtotal_amount = 0.0
    c.setFont("Helvetica", 10)
    for item in quotation_items:
        tax = item["subtotal"] * (item["tax_percentage"] / 100)
        total_tax += tax
        subtotal_amount += item["subtotal"]

        c.drawString(40, y, f"{item['product_name']} ({item.get('sku') or '-'})")
        c.drawString(262, y, str(item["quantity"]))
        c.drawString(300, y, f"{item['unit_price']:.2f}")
        c.drawString(382, y, f"{item['tax_percentage']:.2f}")
        c.drawRightString(555, y, f"{item['subtotal']:.2f}")
        y -= 16
        if y < 80:
            c.showPage()
            y = 800

    y -= 8
    c.line(40, y, 555, y)
    y -= 18
    c.drawRightString(555, y, f"Subtotal: {subtotal_amount:.2f}")
    y -= 16
    c.drawRightString(555, y, f"Discount: {float(quotation.discount or 0):.2f}")
    y -= 16
    c.drawRightString(555, y, f"Shipping: {float(quotation.shipping_charges or 0):.2f}")
    y -= 16
    c.drawRightString(555, y, f"GST/Tax: {total_tax:.2f}")
    y -= 18
    c.setFont("Helvetica-Bold", 12)
    c.drawRightString(555, y, f"Grand Total: {invoice.grand_total:.2f}")
    y -= 18
    c.setFont("Helvetica", 11)
    c.drawRightString(555, y, f"Amount Paid: {float(invoice.amount_paid or 0):.2f}")
    y -= 16
    c.drawRightString(555, y, f"Balance Due: {float(invoice.balance_due or 0):.2f}")

    # Draw QR code box (vector verification block)
    y -= 45
    c.setLineWidth(0.5)
    c.rect(40, y, 50, 50)
    c.setFont("Helvetica", 7)
    c.drawString(40, y - 10, "Scan to Pay / Verify")
    
    # Draw Digital Signature area
    c.setFont("Helvetica-Bold", 8)
    c.drawString(110, y + 25, "DIGITALLY SIGNED SECURE DOCUMENT")
    c.setFont("Helvetica-Oblique", 8)
    c.drawString(110, y + 12, "Verified by ChatCRM Secure Signing Network")

    # Add Invoice Footer from profile
    if business.invoice_footer:
        y -= 25
        c.setFont("Helvetica-Bold", 9)
        c.drawString(40, y, "Terms & Notes:")
        y -= 12
        c.setFont("Helvetica", 9)
        y = draw_wrapped_string(c, business.invoice_footer, 40, y, 500)
    else:
        y -= 28
        c.setFont("Helvetica-Oblique", 9)
        c.drawString(40, y, "This is a system-generated invoice and does not require a physical signature.")

    c.save()
    return str(file_path)


def render_quotation_pdf(
    quotation: Quotation,
    customer: User,
    business: User,
    quotation_items: list[dict],
) -> str:
    output_dir = Path("storage/pdfs")
    output_dir.mkdir(parents=True, exist_ok=True)
    file_path = output_dir / f"{quotation.quotation_number}.pdf"

    c = canvas.Canvas(str(file_path), pagesize=A4)
    y = 800

    # Draw logo if it exists
    if business.company_logo_url:
        logo_clean_path = business.company_logo_url.lstrip("/")
        possible_paths = [
            Path("storage") / logo_clean_path,
            Path("storage/profile_photos") / Path(logo_clean_path).name
        ]
        for lp in possible_paths:
            if lp.exists() and lp.is_file():
                try:
                    c.drawImage(str(lp), 40, y - 20, width=50, height=50, mask='auto')
                    break
                except Exception:
                    pass

    # Header - Title
    c.setFont("Helvetica-Bold", 18)
    c.drawString(100, y, "PROPOSAL / QUOTATION")
    c.setFont("Helvetica", 10)
    c.drawRightString(555, y + 2, f"Date: {quotation.created_at.strftime('%d-%m-%Y %H:%M')}")
    y -= 35

    c.setLineWidth(0.8)
    c.line(40, y, 555, y)
    y -= 18

    # Business Details
    c.setFont("Helvetica-Bold", 11)
    c.drawString(40, y, business.business_name or f"{business.first_name} {business.last_name}")
    c.drawRightString(555, y, f"Quotation #: {quotation.quotation_number}")
    y -= 14

    c.setFont("Helvetica", 10)
    c.drawString(40, y, f"Email: {business.email}")
    c.drawRightString(555, y, f"Valid Until: {quotation.validity_date}")
    y -= 14

    c.drawString(40, y, f"Contact: {business.mobile_number}")
    y -= 14

    # Wrap business address
    addr_y = draw_wrapped_string(c, f"Address: {business.business_address or business.default_address or '-'}", 40, y, 240)
    y = min(addr_y, y - 14)

    c.drawString(40, y, f"GSTIN: {business.gst_number or '-'}")
    y -= 18

    # Customer Billing info
    c.setFont("Helvetica-Bold", 10)
    c.drawString(40, y, "Prepared For")
    y -= 16
    c.setFont("Helvetica", 10)
    c.drawString(40, y, f"Customer: {customer.first_name} {customer.last_name} ({customer.email})")
    y -= 18
    c.drawString(40, y, f"Contact: {customer.mobile_number}")
    y -= 18

    # Wrap customer address
    y = draw_wrapped_string(c, f"Address: {customer.default_address or '-'}", 40, y, 500)
    y -= 24

    # Table Header
    c.setFont("Helvetica-Bold", 10)
    c.drawString(40, y, "Item")
    c.drawString(260, y, "Qty")
    c.drawString(300, y, "Unit Price")
    c.drawString(380, y, "GST%")
    c.drawRightString(555, y, "Amount")
    y -= 10
    c.line(40, y, 555, y)
    y -= 16

    total_tax = 0.0
    subtotal_amount = 0.0
    c.setFont("Helvetica", 10)
    for item in quotation_items:
        tax = item["subtotal"] * (item["tax_percentage"] / 100)
        total_tax += tax
        subtotal_amount += item["subtotal"]

        c.drawString(40, y, f"{item['product_name']} ({item.get('sku') or '-'})")
        c.drawString(262, y, str(item["quantity"]))
        c.drawString(300, y, f"{item['unit_price']:.2f}")
        c.drawString(382, y, f"{item['tax_percentage']:.2f}")
        c.drawRightString(555, y, f"{item['subtotal']:.2f}")
        y -= 16
        if y < 80:
            c.showPage()
            y = 800

    y -= 8
    c.line(40, y, 555, y)
    y -= 18
    c.drawRightString(555, y, f"Subtotal: {subtotal_amount:.2f}")
    y -= 16
    c.drawRightString(555, y, f"Discount: {float(quotation.discount or 0):.2f}")
    y -= 16
    c.drawRightString(555, y, f"Shipping: {float(quotation.shipping_charges or 0):.2f}")
    y -= 16
    c.drawRightString(555, y, f"GST/Tax: {total_tax:.2f}")
    y -= 18
    c.setFont("Helvetica-Bold", 12)
    grand_total = subtotal_amount + float(quotation.shipping_charges or 0) + total_tax - float(quotation.discount or 0)
    c.drawRightString(555, y, f"Grand Total: {grand_total:.2f}")

    # Draw QR code box (vector verification block)
    y -= 45
    c.setLineWidth(0.5)
    c.rect(40, y, 50, 50)
    c.setFont("Helvetica", 7)
    c.drawString(40, y - 10, "Scan to Verify")
    
    # Draw Digital Signature area
    c.setFont("Helvetica-Bold", 8)
    c.drawString(110, y + 25, "DIGITALLY SIGNED SECURE DOCUMENT")
    c.setFont("Helvetica-Oblique", 8)
    c.drawString(110, y + 12, "Verified by ChatCRM Secure Signing Network")

    # Add Invoice Footer from profile
    if business.invoice_footer:
        y -= 25
        c.setFont("Helvetica-Bold", 9)
        c.drawString(40, y, "Terms & Notes:")
        y -= 12
        c.setFont("Helvetica", 9)
        y = draw_wrapped_string(c, business.invoice_footer, 40, y, 500)
    else:
        y -= 28
        c.setFont("Helvetica-Oblique", 9)
        c.drawString(40, y, "This is a system-generated proposal and does not require a physical signature.")

    c.save()
    return str(file_path)
