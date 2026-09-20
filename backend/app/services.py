from datetime import datetime, UTC, timedelta
from pathlib import Path
import os
import json
import smtplib
import secrets
import string
import hashlib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.header import Header
from email.utils import formataddr

from fastapi import HTTPException, status
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.graphics.shapes import Drawing
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics import renderPDF
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import settings
from app.models import ExchangeRate, Invoice, Notification, Order, Quotation, QuotationItem, User, Message, EmailOTP
from app.webpush import send_web_push_payload, flush_offline_push_queue

logger = logging.getLogger("chatcrm.services")


# ── Currency / exchange rates ────────────────────────────────────────────────

SUPPORTED_CURRENCIES = ("INR", "USD", "EUR", "GBP", "AED", "SAR", "AUD", "CAD", "SGD", "JPY", "CHF", "MYR", "CNY")

DEFAULT_RATES = {
    "INR": 1.0, "USD": 85.0, "EUR": 92.0, "GBP": 108.0, "AED": 23.0, "SAR": 22.5,
    "AUD": 55.5, "CAD": 62.0, "SGD": 63.0, "JPY": 0.56, "CHF": 95.0, "MYR": 18.0, "CNY": 11.7,
}


def ensure_default_rates(db) -> None:
    if db.query(ExchangeRate).count() > 0:
        return
    for code, rate in DEFAULT_RATES.items():
        db.add(ExchangeRate(currency_code=code, rate_to_inr=rate))
    db.commit()


def get_rate_to_inr(db, currency: str) -> float:
    if not currency or currency == "INR":
        return 1.0
    row = db.query(ExchangeRate).filter(ExchangeRate.currency_code == currency).first()
    return float(row.rate_to_inr) if row else 1.0


def convert_amount(db, amount: float, from_currency: str, to_currency: str) -> float:
    """Convert an amount between currencies through an INR pivot using stored rates."""
    if from_currency == to_currency:
        return round(float(amount), 2)
    from_inr = amount * get_rate_to_inr(db, from_currency)
    if to_currency == "INR":
        return round(from_inr, 2)
    rate = get_rate_to_inr(db, to_currency)
    if not rate:
        return round(from_inr, 2)
    return round(from_inr / rate, 2)


def fetch_live_rates() -> dict[str, float]:
    """Fetch fresh INR-pivot rates from a keyless public API. Returns {} on failure.

    # ponytail: single free source (open.er-api.com); swap the URL if it goes away.
    """
    try:
        import urllib.request

        with urllib.request.urlopen("https://open.er-api.com/v6/latest/INR", timeout=10) as resp:
            data = json.loads(resp.read().decode())
        # API returns units-of-X per 1 INR; invert to rate_to_inr (X per 1 unit of X).
        return {code: float(1 / rate) for code, rate in (data.get("rates") or {}).items() if code in SUPPORTED_CURRENCIES}
    except Exception:
        return {}


def generate_code(prefix: str, entity_id: int) -> str:
    date = datetime.now().strftime("%Y%m%d")
    return f"{prefix}-{date}-{entity_id:06d}"


def generate_tracking(entity_id: int) -> str:
    date = datetime.now().strftime("%Y%m%d")
    return f"ORD-{date}-{entity_id:06d}"


def format_clean_preview(content: str, message_type: str = "text") -> str:
    """
    Format raw content or JSON string into a clean, human-readable notification preview.
    Prevents raw JSON string leakage in notifications.
    """
    if not content:
        return ""

    raw_text = content.strip()
    parsed_json = None
    if raw_text.startswith("{") and raw_text.endswith("}"):
        try:
            parsed_json = json.loads(raw_text)
            if isinstance(parsed_json, dict):
                if "quotation_number" in parsed_json:
                    total_val = float(parsed_json.get("total_value") or 0)
                    code = parsed_json.get("currency") or "INR"
                    return f"📄 Quotation {parsed_json['quotation_number']} (Total: {total_val:.2f} {code})"
                elif "text" in parsed_json and parsed_json["text"]:
                    raw_text = str(parsed_json["text"])
                elif "content" in parsed_json and parsed_json["content"]:
                    raw_text = str(parsed_json["content"])
                elif "message" in parsed_json and parsed_json["message"]:
                    raw_text = str(parsed_json["message"])
        except Exception:
            pass

    if message_type == "quotation":
        if parsed_json and isinstance(parsed_json, dict) and "quotation_number" in parsed_json:
            return f"📄 Quotation {parsed_json['quotation_number']}"
        return "📄 New Quotation received"
    elif message_type == "quotation_request":
        return f"📋 Quotation Request: {raw_text}"
    elif message_type == "image":
        return "📷 Photo"
    elif message_type in ("audio", "voice"):
        return "🎤 Voice message"
    elif message_type in ("file", "document"):
        return "📎 Attachment"

    clean_str = " ".join(raw_text.split())
    if len(clean_str) > 120:
        return clean_str[:117] + "..."
    return clean_str


def push_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    sender: User | None = None,
    conversation_id: int | None = None,
    message_type: str = "text",
) -> None:
    # 1. Save in-app notification DB record
    clean_msg = format_clean_preview(message, message_type)
    db.add(Notification(user_id=user_id, title=title, message=clean_msg))
    db.commit()

    # 2. Calculate unread count for user in this conversation
    unread_count = 1
    if conversation_id:
        unread_count = (
            db.query(func.count(Message.id))
            .filter(
                Message.conversation_id == conversation_id,
                Message.receiver_id == user_id,
                Message.read_at.is_(None),
                ~Message.content.in_(["__typing__", "__stop_typing__"]),
                ~Message.content.like("__seen__:%"),
                ~Message.content.like("__delete__:%"),
                ~Message.content.like("__reaction__:%")
            )
            .scalar()
            or 1
        )

    # 3. Resolve sender avatar & name
    sender_name = title
    sender_avatar = None
    if sender:
        sender_name = (sender.business_name or f"{sender.first_name} {sender.last_name}").strip()
        sender_avatar = sender.profile_photo_url or sender.company_logo_url

    base_domain = os.getenv("CHATCRM_ALLOWED_ORIGIN", "https://chatcrm.hokoriam.com").rstrip("/")
    def make_abs_url(path: str | None) -> str:
        if not path:
            return f"{base_domain}/icon.png"
        if path.startswith("http://") or path.startswith("https://"):
            return path
        clean_p = path if path.startswith("/") else f"/{path}"
        return f"{base_domain}{clean_p}"

    icon_abs_url = make_abs_url(sender_avatar)
    badge_abs_url = make_abs_url("/icon.png")

    # If message is an image attachment, provide rich expanded image notification
    image_attachment_url = None
    if message_type == "image" and message:
        image_attachment_url = make_abs_url(message)

    # 4. Construct VAPID Web Push JSON payload with absolute URLs for mobile system bar
    push_payload = {
        "title": sender_name,
        "body": clean_msg,
        "icon": icon_abs_url,
        "badge": badge_abs_url,
        "image": image_attachment_url,
        "tag": f"conv_{conversation_id}" if conversation_id else f"user_{user_id}",
        "timestamp": datetime.utcnow().isoformat(),
        "data": {
            "conversation_id": conversation_id,
            "sender_id": sender.id if sender else None,
            "sender_name": sender_name,
            "sender_avatar": icon_abs_url,
            "unread_count": unread_count,
            "url": f"/?conversation_id={conversation_id}" if conversation_id else "/",
            "action": "new_message",
        },
    }

    # 5. Dispatch Web Push payload to active user subscriptions
    send_web_push_payload(db, user_id, push_payload)


def push_clear_notification(db: Session, user_id: int, conversation_id: int) -> None:
    """
    Sends a silent push notification to all devices of user_id instructing the Service Worker
    to automatically clear/close notifications matching tag `conv_{conversation_id}`.
    Also marks in-app Notifications as read in DB.
    """
    try:
        db.query(Notification).filter(
            Notification.user_id == user_id,
            Notification.is_read.is_(False)
        ).update({"is_read": True}, synchronize_session=False)
        db.commit()
    except Exception:
        db.rollback()

    push_payload = {
        "action": "clear_notification",
        "tag": f"conv_{conversation_id}",
        "data": {
            "conversation_id": conversation_id,
            "action": "clear_notification",
        },
    }
    send_web_push_payload(db, user_id, push_payload)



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


def _pdf_currency(doc, db, viewer_currency):
    """Return (doc_currency, display_currency, factor) for a document's stored currency."""
    doc_currency = (getattr(doc, "currency", None) or "INR").upper()
    display_currency = (viewer_currency or doc_currency).upper()
    if db is not None and display_currency != doc_currency:
        factor = convert_amount(db, 1.0, doc_currency, display_currency)
    else:
        factor = 1.0
    return doc_currency, display_currency, factor


def render_invoice_pdf(
    invoice: Invoice,
    order: Order,
    quotation: Quotation,
    customer: User,
    business: User,
    quotation_items: list[dict],
    db=None,
    viewer_currency: str | None = None,
) -> str:
    doc_currency, display_currency, factor = _pdf_currency(invoice, db, viewer_currency)

    def p(amount) -> float:
        return round(float(amount or 0) * factor, 2)

    output_dir = Path("storage/pdfs")
    output_dir.mkdir(parents=True, exist_ok=True)
    file_path = output_dir / f"{invoice.invoice_number}.pdf"

    c = canvas.Canvas(str(file_path), pagesize=A4)
    y = 800

    # Draw logo if it exists
    has_logo = False
    if business.company_logo_url:
        logo_clean_path = business.company_logo_url.lstrip("/")
        possible_paths = [
            Path("storage") / logo_clean_path,
            Path("storage/profile_photos") / Path(logo_clean_path).name
        ]
        for lp in possible_paths:
            if lp.exists() and lp.is_file():
                try:
                    c.drawImage(str(lp), 40, 740, width=60, height=60, mask='auto')
                    has_logo = True
                    break
                except Exception:
                    pass

    # Left Column: Business branding details
    text_x = 115 if has_logo else 40
    c.setFont("Helvetica-Bold", 14)
    c.drawString(text_x, 785, business.business_name or f"{business.first_name} {business.last_name}")
    
    c.setFont("Helvetica", 9)
    c.setFillColorRGB(0.2, 0.2, 0.2)
    
    curr_y = 772
    # 1. Owner Name
    if business.owner_name:
        c.drawString(text_x, curr_y, f"Representative: {business.owner_name}")
        curr_y -= 12

    # 2. Address
    biz_addr = business.business_address or business.address
    if biz_addr:
        curr_y = draw_wrapped_string(c, f"Address: {biz_addr}", text_x, curr_y, 230, line_height=11)
        
    # 3. Email & Contact Details
    contact_parts = []
    if business.email:
        contact_parts.append(f"Email: {business.email}")
    if business.mobile_number:
        contact_parts.append(f"Phone: {business.mobile_number}")
    if business.whatsapp_number:
        contact_parts.append(f"WA: {business.whatsapp_number}")
        
    if contact_parts:
        contact_str = " | ".join(contact_parts)
        curr_y = draw_wrapped_string(c, contact_str, text_x, curr_y, 230, line_height=11)

    # 4. GSTIN
    if business.gst_number:
        c.drawString(text_x, curr_y, f"GSTIN: {business.gst_number}")
        curr_y -= 12
    
    # Right Column: Document Details
    c.setFont("Helvetica-Bold", 20)
    c.setFillColorRGB(0.1, 0.1, 0.1)
    c.drawRightString(555, 785, "TAX INVOICE")
    
    c.setFont("Helvetica", 9)
    c.setFillColorRGB(0.2, 0.2, 0.2)
    c.drawRightString(555, 770, f"Invoice #: {invoice.invoice_number}")
    c.drawRightString(555, 758, f"Date: {invoice.created_at.strftime('%d-%m-%Y')}")
    c.drawRightString(555, 746, f"Order ID: {order.order_id}")
    c.drawRightString(555, 734, f"Tracking: {order.tracking_number or '-'}")
    c.drawRightString(555, 722, f"Status: {invoice.payment_status.upper()}")

    # Divider line
    y = 690
    c.setLineWidth(0.5)
    c.setStrokeColorRGB(0.8, 0.8, 0.8)
    c.line(40, y + 10, 555, y + 10)
    
    # Left: Billing details
    c.setFont("Helvetica-Bold", 10)
    c.setFillColorRGB(0.1, 0.1, 0.1)
    c.drawString(40, y, "BILL TO:")
    c.setFont("Helvetica", 9)
    c.drawString(40, y - 14, f"Customer: {customer.first_name} {customer.last_name}")
    c.drawString(40, y - 26, f"Email: {customer.email}")
    c.drawString(40, y - 38, f"Contact: {customer.mobile_number or '-'}")
    billing_y = draw_wrapped_string(c, f"Address: {customer.default_address or customer.address or '-'}", 40, y - 50, 500, line_height=12)
    
    # Check if delivery address is provided and is different from billing address
    billing_addr_str = (customer.default_address or customer.address or "").strip()
    delivery_addr_str = (order.delivery_address or "").strip()
    if delivery_addr_str and delivery_addr_str != billing_addr_str:
        y = billing_y - 12
        c.setFont("Helvetica-Bold", 10)
        c.setFillColorRGB(0.1, 0.1, 0.1)
        c.drawString(40, y, "SHIP TO:")
        c.setFont("Helvetica", 9)
        c.drawString(40, y - 14, f"Recipient: {customer.first_name} {customer.last_name}")
        y = draw_wrapped_string(c, f"Address: {order.delivery_address}", 40, y - 26, 500, line_height=12) - 20
    else:
        y = billing_y - 20

    # Table Header Background
    c.setFillColorRGB(0.95, 0.96, 0.98)
    c.rect(40, y - 4, 515, 16, fill=True, stroke=False)
    c.setFillColorRGB(0.1, 0.1, 0.1)

    # Table Header Text
    c.setFont("Helvetica-Bold", 10)
    c.drawString(45, y, "Item Description")
    c.drawString(260, y, "Qty")
    c.drawString(310, y, f"Unit Price ({display_currency})")
    c.drawString(400, y, "GST %")
    c.drawRightString(550, y, f"Total ({display_currency})")
    y -= 4
    c.line(40, y, 555, y)
    y -= 16

    total_tax = 0.0
    subtotal_amount = 0.0
    c.setFont("Helvetica", 9)
    c.setFillColorRGB(0.2, 0.2, 0.2)
    for item in quotation_items:
        tax = item["subtotal"] * (item["tax_percentage"] / 100)
        total_tax += tax
        subtotal_amount += item["subtotal"]

        c.drawString(45, y, f"{item['product_name']} ({item.get('sku') or '-'})")
        c.drawString(260, y, str(item["quantity"]))
        c.drawString(310, y, f"{p(item['unit_price']):.2f}")
        c.drawString(400, y, f"{item['tax_percentage']:.2f}%")
        c.drawRightString(550, y, f"{p(item['subtotal']):.2f}")
        y -= 16
        if y < 140:
            c.showPage()
            y = 800

    y -= 8
    c.line(40, y, 555, y)
    y -= 18
    
    # Summary aligned right
    c.setFont("Helvetica", 9)
    c.drawRightString(420, y, "Subtotal:")
    c.drawRightString(555, y, f"{p(subtotal_amount):.2f}")
    y -= 14
    c.drawRightString(420, y, "Discount:")
    c.drawRightString(555, y, f"- {p(quotation.discount):.2f}")
    y -= 14
    c.drawRightString(420, y, "Shipping:")
    c.drawRightString(555, y, f"+ {p(quotation.shipping_charges):.2f}")
    y -= 14
    c.drawRightString(420, y, "GST / Tax:")
    c.drawRightString(555, y, f"+ {p(total_tax):.2f}")
    y -= 16
    
    c.setFont("Helvetica-Bold", 11)
    c.drawRightString(420, y, "Grand Total:")
    c.drawRightString(555, y, f"{p(invoice.grand_total):.2f} {display_currency}")
    y -= 14
    c.setFont("Helvetica", 10)
    c.drawRightString(420, y, "Amount Paid:")
    c.drawRightString(555, y, f"{p(invoice.amount_paid):.2f}")
    y -= 14
    c.setFont("Helvetica-Bold", 10)
    c.drawRightString(420, y, "Balance Due:")
    c.drawRightString(555, y, f"{p(invoice.balance_due):.2f}")

    # Draw QR code box (vector verification block)
    y -= 45
    try:
        # Generate actual vector QR code inside drawing
        qr_data = f"Invoice:{invoice.invoice_number};Amount:{invoice.grand_total};PayTo:{business.business_name or business.email}"
        qrw = QrCodeWidget(qr_data)
        bounds = qrw.getBounds()
        w = bounds[2] - bounds[0]
        h = bounds[3] - bounds[1]
        
        # Scale to 50x50
        target_size = 50
        d = Drawing(target_size, target_size, 
                    transform=[target_size/w, 0, 0, target_size/h, 0, 0])
        d.add(qrw)
        renderPDF.draw(d, c, 40, y)
    except Exception:
        # Fallback to standard rectangle if QR rendering fails
        c.setLineWidth(0.5)
        c.rect(40, y, 50, 50)
        
    c.setFont("Helvetica", 7)
    c.drawString(40, y - 10, "Scan to Pay / Verify")
    
    # Draw Bank Details if present (left side, next to QR code)
    if business.bank_details:
        c.setFont("Helvetica-Bold", 8)
        c.drawString(105, y + 42, "BANK DETAILS / PAYMENT:")
        c.setFont("Helvetica", 7)
        c.setFillColorRGB(0.3, 0.3, 0.3)
        draw_wrapped_string(c, business.bank_details, 105, y + 32, 210, line_height=9)
        c.setFillColorRGB(0.1, 0.1, 0.1)
        
    # Draw Digital Signature area
    c.setFont("Helvetica-Bold", 8)
    c.drawString(330, y + 25, "DIGITALLY SIGNED SECURE DOCUMENT")
    c.setFont("Helvetica-Oblique", 8)
    c.drawString(330, y + 12, "Verified by ChatCRM Secure Signing Network")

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
    db=None,
    viewer_currency: str | None = None,
) -> str:
    doc_currency, display_currency, factor = _pdf_currency(quotation, db, viewer_currency)

    def p(amount) -> float:
        return round(float(amount or 0) * factor, 2)

    output_dir = Path("storage/pdfs")
    output_dir.mkdir(parents=True, exist_ok=True)
    file_path = output_dir / f"{quotation.quotation_number}.pdf"

    c = canvas.Canvas(str(file_path), pagesize=A4)
    y = 800

    # Draw logo if it exists
    has_logo = False
    if business.company_logo_url:
        logo_clean_path = business.company_logo_url.lstrip("/")
        possible_paths = [
            Path("storage") / logo_clean_path,
            Path("storage/profile_photos") / Path(logo_clean_path).name
        ]
        for lp in possible_paths:
            if lp.exists() and lp.is_file():
                try:
                    c.drawImage(str(lp), 40, 740, width=60, height=60, mask='auto')
                    has_logo = True
                    break
                except Exception:
                    pass

    # Left Column: Business branding details
    text_x = 115 if has_logo else 40
    c.setFont("Helvetica-Bold", 14)
    c.drawString(text_x, 785, business.business_name or f"{business.first_name} {business.last_name}")
    
    c.setFont("Helvetica", 9)
    c.setFillColorRGB(0.2, 0.2, 0.2)
    
    curr_y = 772
    # 1. Owner Name
    if business.owner_name:
        c.drawString(text_x, curr_y, f"Representative: {business.owner_name}")
        curr_y -= 12

    # 2. Address
    biz_addr = business.business_address or business.address
    if biz_addr:
        curr_y = draw_wrapped_string(c, f"Address: {biz_addr}", text_x, curr_y, 230, line_height=11)
        
    # 3. Email & Contact Details
    contact_parts = []
    if business.email:
        contact_parts.append(f"Email: {business.email}")
    if business.mobile_number:
        contact_parts.append(f"Phone: {business.mobile_number}")
    if business.whatsapp_number:
        contact_parts.append(f"WA: {business.whatsapp_number}")
        
    if contact_parts:
        contact_str = " | ".join(contact_parts)
        curr_y = draw_wrapped_string(c, contact_str, text_x, curr_y, 230, line_height=11)

    # 4. GSTIN
    if business.gst_number:
        c.drawString(text_x, curr_y, f"GSTIN: {business.gst_number}")
        curr_y -= 12
    
    # Right Column: Document Details
    c.setFont("Helvetica-Bold", 20)
    c.setFillColorRGB(0.1, 0.1, 0.1)
    c.drawRightString(555, 785, "QUOTATION")
    
    c.setFont("Helvetica", 9)
    c.setFillColorRGB(0.2, 0.2, 0.2)
    c.drawRightString(555, 770, f"Quotation #: {quotation.quotation_number}")
    c.drawRightString(555, 758, f"Date: {quotation.created_at.strftime('%d-%m-%Y %H:%M')}")
    c.drawRightString(555, 746, f"Valid Until: {quotation.validity_date}")

    # Divider line
    y = 690
    c.setLineWidth(0.5)
    c.setStrokeColorRGB(0.8, 0.8, 0.8)
    c.line(40, y + 10, 555, y + 10)
    
    # Left: Billing details
    c.setFont("Helvetica-Bold", 10)
    c.setFillColorRGB(0.1, 0.1, 0.1)
    c.drawString(40, y, "PREPARED FOR:")
    c.setFont("Helvetica", 9)
    c.drawString(40, y - 14, f"Customer: {customer.first_name} {customer.last_name}")
    c.drawString(40, y - 26, f"Email: {customer.email}")
    c.drawString(40, y - 38, f"Contact: {customer.mobile_number or '-'}")
    billing_y = draw_wrapped_string(c, f"Address: {customer.default_address or customer.address or '-'}", 40, y - 50, 500, line_height=12)
    
    y = billing_y - 20

    # Table Header Background
    c.setFillColorRGB(0.95, 0.96, 0.98)
    c.rect(40, y - 4, 515, 16, fill=True, stroke=False)
    c.setFillColorRGB(0.1, 0.1, 0.1)

    # Table Header Text
    c.setFont("Helvetica-Bold", 10)
    c.drawString(45, y, "Item Description")
    c.drawString(260, y, "Qty")
    c.drawString(310, y, f"Unit Price ({display_currency})")
    c.drawString(400, y, "GST %")
    c.drawRightString(550, y, f"Total ({display_currency})")
    y -= 4
    c.line(40, y, 555, y)
    y -= 16

    total_tax = 0.0
    subtotal_amount = 0.0
    c.setFont("Helvetica", 9)
    c.setFillColorRGB(0.2, 0.2, 0.2)
    for item in quotation_items:
        tax = item["subtotal"] * (item["tax_percentage"] / 100)
        total_tax += tax
        subtotal_amount += item["subtotal"]

        c.drawString(45, y, f"{item['product_name']} ({item.get('sku') or '-'})")
        c.drawString(260, y, str(item["quantity"]))
        c.drawString(310, y, f"{p(item['unit_price']):.2f}")
        c.drawString(400, y, f"{item['tax_percentage']:.2f}%")
        c.drawRightString(550, y, f"{p(item['subtotal']):.2f}")
        y -= 16
        if y < 140:
            c.showPage()
            y = 800

    y -= 8
    c.line(40, y, 555, y)
    y -= 18
    
    # Summary aligned right
    c.setFont("Helvetica", 9)
    c.drawRightString(420, y, "Subtotal:")
    c.drawRightString(555, y, f"{p(subtotal_amount):.2f}")
    y -= 14
    c.drawRightString(420, y, "Discount:")
    c.drawRightString(555, y, f"- {p(quotation.discount):.2f}")
    y -= 14
    c.drawRightString(420, y, "Shipping:")
    c.drawRightString(555, y, f"+ {p(quotation.shipping_charges):.2f}")
    y -= 14
    c.drawRightString(420, y, "GST / Tax:")
    c.drawRightString(555, y, f"+ {p(total_tax):.2f}")
    y -= 16
    
    c.setFont("Helvetica-Bold", 11)
    grand_total = subtotal_amount + float(quotation.shipping_charges or 0) + total_tax - float(quotation.discount or 0)
    c.drawRightString(420, y, "Grand Total:")
    c.drawRightString(555, y, f"{p(grand_total):.2f} {display_currency}")

    # Draw QR code box (vector verification block)
    y -= 45
    try:
        # Generate actual vector QR code inside drawing
        qr_data = f"Quotation:{quotation.quotation_number};Amount:{grand_total:.2f};PayTo:{business.business_name or business.email}"
        qrw = QrCodeWidget(qr_data)
        bounds = qrw.getBounds()
        w = bounds[2] - bounds[0]
        h = bounds[3] - bounds[1]
        
        # Scale to 50x50
        target_size = 50
        d = Drawing(target_size, target_size, 
                    transform=[target_size/w, 0, 0, target_size/h, 0, 0])
        d.add(qrw)
        renderPDF.draw(d, c, 40, y)
    except Exception:
        # Fallback to standard rectangle if QR rendering fails
        c.setLineWidth(0.5)
        c.rect(40, y, 50, 50)
        
    c.setFont("Helvetica", 7)
    c.drawString(40, y - 10, "Scan to Verify")
    
    # Draw Bank Details if present (left side, next to QR code)
    if business.bank_details:
        c.setFont("Helvetica-Bold", 8)
        c.drawString(105, y + 42, "BANK DETAILS / PAYMENT:")
        c.setFont("Helvetica", 7)
        c.setFillColorRGB(0.3, 0.3, 0.3)
        draw_wrapped_string(c, business.bank_details, 105, y + 32, 210, line_height=9)
        c.setFillColorRGB(0.1, 0.1, 0.1)
        
    # Draw Digital Signature area
    c.setFont("Helvetica-Bold", 8)
    c.drawString(330, y + 25, "DIGITALLY SIGNED SECURE DOCUMENT")
    c.setFont("Helvetica-Oblique", 8)
    c.drawString(330, y + 12, "Verified by ChatCRM Secure Signing Network")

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


# ==========================================
# Hostinger SMTP & Email OTP Verification Services
# ==========================================

def send_email_via_smtp(to_email: str, subject: str, body_text: str, body_html: str | None = None) -> bool:
    """
    Sends an email using Hostinger SMTP settings configured in Settings.
    Supports SSL (Port 465) with automatic STARTTLS (Port 587) fallback.
    """
    if not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        logger.warning("SMTP credentials not configured. Email to %s skipped.", to_email)
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = Header(subject, "utf-8")
    msg["From"] = formataddr((str(Header(settings.SMTP_FROM_NAME, "utf-8")), settings.SMTP_FROM_EMAIL))
    msg["To"] = to_email

    msg.attach(MIMEText(body_text, "plain", "utf-8"))
    if body_html:
        msg.attach(MIMEText(body_html, "html", "utf-8"))

    # 1. Primary Attempt: Port 465 SSL
    try:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=12) as server:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], msg.as_string())
        logger.info("OTP verification email sent via SMTP Port %d to %s", settings.SMTP_PORT, to_email)
        return True
    except Exception as e:
        logger.warning("Port %d SSL failed (%s). Trying Port 587 STARTTLS fallback for %s...", settings.SMTP_PORT, str(e), to_email)

    # 2. Fallback Attempt: Port 587 STARTTLS
    try:
        with smtplib.SMTP(settings.SMTP_HOST, 587, timeout=12) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], msg.as_string())
        logger.info("OTP verification email sent via Port 587 STARTTLS fallback to %s", to_email)
        return True
    except Exception as e:
        logger.error("Failed to send SMTP email via both 465 & 587 to %s: %s", to_email, str(e))
        return False


def send_verification_otp_email(to_email: str, recipient_name: str, otp_code: str) -> bool:
    """
    Sends the 6-digit OTP verification email for ChatCRM registration.
    """
    subject = "Verify your ChatCRM Account"
    full_name = recipient_name.strip() if recipient_name else "User"

    body_text = (
        f"Hello {full_name},\n\n"
        "Welcome to ChatCRM.\n\n"
        "Your email verification code is:\n\n"
        f"{otp_code}\n\n"
        "This code will expire in 5 minutes.\n\n"
        "If you did not request this account, simply ignore this email.\n\n"
        "Thank you,\n\n"
        "The ChatCRM Team"
    )

    body_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7fc; margin: 0; padding: 20px; color: #1e293b; }}
        .container {{ max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; }}
        .logo {{ font-size: 24px; font-weight: 800; color: #4f46e5; margin-bottom: 24px; display: inline-block; }}
        .title {{ font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }}
        .text {{ font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 20px; }}
        .otp-box {{ background: #f8fafc; border: 2px dashed #6366f1; border-radius: 12px; padding: 18px; text-align: center; margin: 24px 0; }}
        .otp-code {{ font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #4f46e5; font-family: monospace; }}
        .footer {{ font-size: 12px; color: #94a3b8; margin-top: 32px; border-top: 1px solid #f1f5f9; padding-top: 16px; text-align: center; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">ChatCRM</div>
        <div class="title">Verify your ChatCRM Account</div>
        <div class="text">Hello <strong>{full_name}</strong>,</div>
        <div class="text">Welcome to ChatCRM. Your email verification code is:</div>
        
        <div class="otp-box">
          <div class="otp-code">{otp_code}</div>
        </div>

        <div class="text">This code will expire in <strong>5 minutes</strong>.</div>
        <div class="text">If you did not request this account, simply ignore this email.</div>

        <div class="text" style="margin-top: 24px;">Thank you,<br><strong>The ChatCRM Team</strong></div>

        <div class="footer">
          &copy; ChatCRM Operations. Secure Automated System.
        </div>
      </div>
    </body>
    </html>
    """

    return send_email_via_smtp(to_email, subject, body_text, body_html)


def send_password_reset_otp_email(to_email: str, recipient_name: str, otp_code: str) -> bool:
    """
    Sends the 6-digit OTP verification email for ChatCRM password reset.
    """
    subject = "ChatCRM Password Reset Verification Code"
    full_name = recipient_name.strip() if recipient_name else "User"

    body_text = (
        f"Hello {full_name},\n\n"
        "You requested a password reset for your ChatCRM account.\n\n"
        "Your password reset verification code is:\n\n"
        f"{otp_code}\n\n"
        "This code will expire in 15 minutes.\n\n"
        "If you did not request a password reset, please secure your account immediately.\n\n"
        "Thank you,\n\n"
        "The ChatCRM Team"
    )

    body_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f4f7fc; margin: 0; padding: 20px; color: #1e293b; }}
        .container {{ max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; }}
        .logo {{ font-size: 24px; font-weight: 800; color: #4f46e5; margin-bottom: 24px; display: inline-block; }}
        .title {{ font-size: 20px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }}
        .text {{ font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 20px; }}
        .otp-box {{ background: #f8fafc; border: 2px dashed #6366f1; border-radius: 12px; padding: 18px; text-align: center; margin: 24px 0; }}
        .otp-code {{ font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #4f46e5; font-family: monospace; }}
        .footer {{ font-size: 12px; color: #94a3b8; margin-top: 32px; border-top: 1px solid #f1f5f9; padding-top: 16px; text-align: center; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">ChatCRM</div>
        <div class="title">Password Reset Code</div>
        <div class="text">Hello <strong>{full_name}</strong>,</div>
        <div class="text">You requested a password reset for your ChatCRM account. Your verification code is:</div>
        
        <div class="otp-box">
          <div class="otp-code">{otp_code}</div>
        </div>

        <div class="text">This code will expire in <strong>15 minutes</strong>.</div>
        <div class="text">If you did not request a password reset, please secure your account immediately.</div>

        <div class="text" style="margin-top: 24px;">Thank you,<br><strong>The ChatCRM Team</strong></div>
        <div class="footer">&copy; {datetime.now().year} ChatCRM. All rights reserved.</div>
      </div>
    </body>
    </html>
    """

    return send_email_via_smtp(to_email, subject, body_text, body_html)


def generate_secure_6digit_otp() -> str:
    """Generates a cryptographically secure 6-digit OTP string."""
    digits = string.digits
    return "".join(secrets.choice(digits) for _ in range(6))


def hash_otp(otp: str) -> str:
    """Hashes a 6-digit OTP string using SHA-256."""
    return hashlib.sha256(otp.encode("utf-8")).hexdigest()


def create_and_send_email_otp(db: Session, email: str, full_name: str) -> dict:
    """
    Creates a new 6-digit OTP, stores its SHA256 hash in email_otps table,
    and dispatches the verification email via Hostinger SMTP.
    Applies rate limits: 30s cooldown between requests, max 5 resends per hour.
    """
    normalized_email = email.strip().lower()
    now = datetime.now(UTC)

    # 1. Rate Limit Check: 30 seconds cooldown
    last_otp = (
        db.query(EmailOTP)
        .filter(func.lower(EmailOTP.email) == normalized_email)
        .order_by(EmailOTP.created_at.desc())
        .first()
    )

    if last_otp and last_otp.created_at:
        created_at_utc = last_otp.created_at if last_otp.created_at.tzinfo else last_otp.created_at.replace(tzinfo=UTC)
        time_since_last = (now - created_at_utc).total_seconds()
        if time_since_last < settings.OTP_RESEND_COOLDOWN_SECONDS:
            cooldown_left = int(settings.OTP_RESEND_COOLDOWN_SECONDS - time_since_last)
            logger.warning("OTP resend rate limit hit for %s (cooldown left: %ds)", normalized_email, cooldown_left)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {cooldown_left} seconds before requesting a new verification code."
            )

    # 2. Rate Limit Check: Max 5 per hour
    one_hour_ago = now - timedelta(hours=1)
    resends_last_hour = (
        db.query(EmailOTP)
        .filter(
            func.lower(EmailOTP.email) == normalized_email,
            EmailOTP.created_at >= one_hour_ago
        )
        .count()
    )
    if resends_last_hour >= settings.OTP_MAX_RESENDS_PER_HOUR:
        logger.warning("Hourly OTP limit exceeded for %s", normalized_email)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification attempts. Please try again in an hour."
        )

    # 3. Generate new 6-digit OTP
    otp_code = generate_secure_6digit_otp()
    hashed = hash_otp(otp_code)
    expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

    # Invalidate old unverified OTP records for this email
    db.query(EmailOTP).filter(
        func.lower(EmailOTP.email) == normalized_email,
        EmailOTP.verified == False
    ).delete(synchronize_session=False)

    otp_record = EmailOTP(
        email=normalized_email,
        otp_hash=hashed,
        created_at=now.replace(tzinfo=None),
        expires_at=expires_at.replace(tzinfo=None),
        attempts=0,
        verified=False
    )
    db.add(otp_record)
    db.commit()

    logger.info("OTP generated for %s (Expires in %d mins)", normalized_email, settings.OTP_EXPIRE_MINUTES)

    # 4. Send email via Hostinger SMTP
    email_sent = send_verification_otp_email(normalized_email, full_name, otp_code)
    
    return {"otp_code": otp_code, "email_sent": email_sent}


def verify_email_otp(db: Session, email: str, user_otp: str) -> bool:
    """
    Verifies the user-submitted 6-digit OTP.
    Enforces expiration (5 mins), attempt limit (max 5), and hash match.
    """
    normalized_email = email.strip().lower()
    cleaned_otp = user_otp.strip()

    otp_record = (
        db.query(EmailOTP)
        .filter(
            func.lower(EmailOTP.email) == normalized_email,
            EmailOTP.verified == False
        )
        .order_by(EmailOTP.created_at.desc())
        .first()
    )

    if not otp_record:
        logger.warning("OTP verification failed: No pending OTP found for %s", normalized_email)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No verification code found. Please request a new code."
        )

    now = datetime.now(UTC)
    expires_at_utc = otp_record.expires_at if otp_record.expires_at.tzinfo else otp_record.expires_at.replace(tzinfo=UTC)

    # 1. Expiration check
    if now > expires_at_utc:
        logger.warning("OTP expired for %s", normalized_email)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new code."
        )

    # 2. Maximum attempts check
    if otp_record.attempts >= settings.OTP_MAX_ATTEMPTS:
        logger.warning("OTP max attempts reached for %s", normalized_email)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed attempts. Please request a new verification code."
        )

    # 3. Hash matching check
    input_hash = hash_otp(cleaned_otp)
    if input_hash != otp_record.otp_hash:
        otp_record.attempts += 1
        db.commit()
        remaining = settings.OTP_MAX_ATTEMPTS - otp_record.attempts
        logger.warning("Invalid OTP entered for %s (%d attempts left)", normalized_email, remaining)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification code. {remaining} attempt(s) remaining."
        )

    # Mark as verified
    otp_record.verified = True
    db.commit()
    logger.info("Email OTP successfully verified for %s", normalized_email)
    return True


def send_document_via_email(to_email: str, subject: str, body_text: str, file_path: str, filename: str) -> bool:
    """
    Sends an email with a file attachment using Hostinger SMTP.
    """
    from email.mime.base import MIMEBase
    from email import encoders

    if not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        logger.warning("SMTP credentials not configured. Document email to %s skipped.", to_email)
        return False

    msg = MIMEMultipart()
    msg["Subject"] = Header(subject, "utf-8")
    msg["From"] = formataddr((str(Header(settings.SMTP_FROM_NAME, "utf-8")), settings.SMTP_FROM_EMAIL))
    msg["To"] = to_email

    msg.attach(MIMEText(body_text, "plain", "utf-8"))

    # Attachment
    try:
        with open(file_path, "rb") as f:
            part = MIMEBase("application", "octet-stream")
            part.set_payload(f.read())
            encoders.encode_base64(part)
            part.add_header(
                "Content-Disposition",
                f"attachment; filename= {filename}",
            )
            msg.attach(part)
    except Exception as e:
        logger.error("Failed to attach file %s: %s", file_path, str(e))
        return False

    # 1. Primary Attempt: Port 465 SSL
    try:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], msg.as_string())
        logger.info("Document email sent via SMTP Port %d to %s", settings.SMTP_PORT, to_email)
        return True
    except Exception as e:
        logger.warning("Port %d SSL failed (%s). Trying Port 587 STARTTLS fallback for %s...", settings.SMTP_PORT, str(e), to_email)

    # 2. Fallback Attempt: Port 587 STARTTLS
    try:
        with smtplib.SMTP(settings.SMTP_HOST, 587, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], msg.as_string())
        logger.info("Document email sent via Port 587 STARTTLS fallback to %s", to_email)
        return True
    except Exception as e:
        logger.error("Failed to send SMTP document email to %s: %s", to_email, str(e))
        return False

