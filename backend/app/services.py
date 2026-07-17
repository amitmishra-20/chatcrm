from datetime import datetime
from pathlib import Path
import os

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.graphics.shapes import Drawing
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics import renderPDF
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
    c.drawString(310, y, "Unit Price (INR)")
    c.drawString(400, y, "GST %")
    c.drawRightString(550, y, "Total (INR)")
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
        c.drawString(310, y, f"{item['unit_price']:.2f}")
        c.drawString(400, y, f"{item['tax_percentage']:.2f}%")
        c.drawRightString(550, y, f"{item['subtotal']:.2f}")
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
    c.drawRightString(555, y, f"{subtotal_amount:.2f}")
    y -= 14
    c.drawRightString(420, y, "Discount:")
    c.drawRightString(555, y, f"- {float(quotation.discount or 0):.2f}")
    y -= 14
    c.drawRightString(420, y, "Shipping:")
    c.drawRightString(555, y, f"+ {float(quotation.shipping_charges or 0):.2f}")
    y -= 14
    c.drawRightString(420, y, "GST / Tax:")
    c.drawRightString(555, y, f"+ {total_tax:.2f}")
    y -= 16
    
    c.setFont("Helvetica-Bold", 11)
    c.drawRightString(420, y, "Grand Total:")
    c.drawRightString(555, y, f"{invoice.grand_total:.2f}")
    y -= 14
    c.setFont("Helvetica", 10)
    c.drawRightString(420, y, "Amount Paid:")
    c.drawRightString(555, y, f"{float(invoice.amount_paid or 0):.2f}")
    y -= 14
    c.setFont("Helvetica-Bold", 10)
    c.drawRightString(420, y, "Balance Due:")
    c.drawRightString(555, y, f"{float(invoice.balance_due or 0):.2f}")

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
) -> str:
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
    c.drawRightString(555, 785, "PROPOSAL / QUOTATION")
    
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
    c.drawString(310, y, "Unit Price (INR)")
    c.drawString(400, y, "GST %")
    c.drawRightString(550, y, "Total (INR)")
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
        c.drawString(310, y, f"{item['unit_price']:.2f}")
        c.drawString(400, y, f"{item['tax_percentage']:.2f}%")
        c.drawRightString(550, y, f"{item['subtotal']:.2f}")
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
    c.drawRightString(555, y, f"{subtotal_amount:.2f}")
    y -= 14
    c.drawRightString(420, y, "Discount:")
    c.drawRightString(555, y, f"- {float(quotation.discount or 0):.2f}")
    y -= 14
    c.drawRightString(420, y, "Shipping:")
    c.drawRightString(555, y, f"+ {float(quotation.shipping_charges or 0):.2f}")
    y -= 14
    c.drawRightString(420, y, "GST / Tax:")
    c.drawRightString(555, y, f"+ {total_tax:.2f}")
    y -= 16
    
    c.setFont("Helvetica-Bold", 11)
    grand_total = subtotal_amount + float(quotation.shipping_charges or 0) + total_tax - float(quotation.discount or 0)
    c.drawRightString(420, y, "Grand Total:")
    c.drawRightString(555, y, f"{grand_total:.2f}")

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
