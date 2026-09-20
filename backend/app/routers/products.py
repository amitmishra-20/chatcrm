from pathlib import Path
from uuid import uuid4

from pydantic import BaseModel
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import and_, or_
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Conversation, Order, Product, Quotation, User, UserRole, StockAdjustmentLog
from app.schemas import ProductIn, ProductOut, StockAdjustInput
from app.utils import validate_image_file, scan_file_for_virus, optimize_image_if_needed

router = APIRouter(prefix="/products", tags=["products"])

UPLOAD_DIR = Path("storage/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def log_stock_adjustment(
    db: Session,
    product_id: int,
    user_id: int,
    adjustment_type: str,
    quantity_changed: int,
    previous_quantity: int,
    new_quantity: int,
    reason: str | None = None
) -> StockAdjustmentLog:
    log = StockAdjustmentLog(
        product_id=product_id,
        user_id=user_id,
        adjustment_type=adjustment_type,
        quantity_changed=quantity_changed,
        previous_quantity=previous_quantity,
        new_quantity=new_quantity,
        reason=reason
    )
    db.add(log)
    db.flush()
    return log


@router.post("", response_model=ProductOut)
@router.post("/", response_model=ProductOut, include_in_schema=False)
def add_product(
    payload: ProductIn,
    user: User = Depends(require_roles(UserRole.BUSINESS.value)),
    db: Session = Depends(get_db),
):
    existing = db.query(Product).filter(Product.product_id == payload.product_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Product ID already exists")

    # Currency model: every amount is stored in INR; the frontend converts
    # user-typed prices (in the user's display currency) to INR before POSTing.
    product = Product(**payload.model_dump(), business_id=user.id, currency="INR")
    db.add(product)
    db.flush()
    
    log_stock_adjustment(
        db=db,
        product_id=product.id,
        user_id=user.id,
        adjustment_type="restock" if product.available_quantity > 0 else "manual_update",
        quantity_changed=product.available_quantity,
        previous_quantity=0,
        new_quantity=product.available_quantity,
        reason="Initial stock count logged on product creation"
    )
    
    db.commit()
    db.refresh(product)
    return product


@router.post("/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    _: User = Depends(require_roles(UserRole.BUSINESS.value, UserRole.ADMIN.value)),
):
    # 1. Read content
    content = await file.read()
    
    # 2. Validate content type, magic bytes, Pillow structure, and file size
    filename = file.filename or ""
    validate_image_file(content, filename)
    
    # 3. Perform dummy virus scan hook
    scan_file_for_virus(content, filename)

    # 4. Optimize image if needed
    content = optimize_image_if_needed(content, filename)

    suffix = Path(filename).suffix.lower() or ".png"
    # Whitelist suffixes
    if suffix not in {".png", ".jpg", ".jpeg", ".gif", ".webp"}:
        raise HTTPException(status_code=400, detail="Unsupported file extension")

    file_name = f"{uuid4().hex}{suffix}"
    output_path = UPLOAD_DIR / file_name

    output_path.write_bytes(content)

    return {
        "file_name": file_name,
        "image_url": f"/products/images/{file_name}",
    }


@router.get("/images/{file_name}")
def product_image(file_name: str):
    # Sanitize file name to prevent path traversal
    clean_filename = Path(file_name).name
    file_path = (UPLOAD_DIR / clean_filename).resolve()
    if file_path.parent != UPLOAD_DIR.resolve():
        raise HTTPException(status_code=400, detail="Access denied")
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Image not found")
    return FileResponse(path=str(file_path))


@router.get("", response_model=list[ProductOut])
@router.get("/", response_model=list[ProductOut], include_in_schema=False)
def list_products(
    search: str | None = None,
    category: str | None = None,
    subcategory: str | None = None,
    status: str | None = None,
    low_stock: bool | None = None,
    limit: int = 100,
    offset: int = 0,
    business_id: int | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(Product)
    target_business_id = business_id
    if user.role == UserRole.CUSTOMER.value:
        if not target_business_id:
            return []
        has_conv = (
            db.query(Conversation.id)
            .filter(
                or_(
                    and_(Conversation.participant_1_id == user.id, Conversation.participant_2_id == target_business_id),
                    and_(Conversation.participant_1_id == target_business_id, Conversation.participant_2_id == user.id),
                )
            )
            .first()
        )
        if not has_conv:
            raise HTTPException(status_code=403, detail="Access denied to this business catalog: you must start a chat first")
        query = query.filter(Product.business_id == target_business_id, Product.status == "active")
    elif user.role == UserRole.BUSINESS.value:
        if target_business_id and target_business_id != user.id:
            has_relationship = (
                db.query(Quotation.id)
                .filter(
                    or_(
                        (Quotation.customer_id == user.id) & (Quotation.business_id == target_business_id),
                        (Quotation.customer_id == target_business_id) & (Quotation.business_id == user.id),
                    )
                )
                .first()
                or db.query(Order.id)
                .filter(
                    or_(
                        (Order.customer_id == user.id) & (Order.business_id == target_business_id),
                        (Order.customer_id == target_business_id) & (Order.business_id == user.id),
                    )
                )
                .first()
                or db.query(Conversation.id)
                .filter(
                    or_(
                        and_(Conversation.participant_1_id == user.id, Conversation.participant_2_id == target_business_id),
                        and_(Conversation.participant_1_id == target_business_id, Conversation.participant_2_id == user.id),
                    )
                )
                .first()
            )
            if not has_relationship:
                raise HTTPException(status_code=403, detail="Access denied to this business catalog")
            query = query.filter(Product.business_id == target_business_id, Product.status == "active")
        else:
            query = query.filter(Product.business_id == user.id)
    elif user.role in {UserRole.ADMIN.value, "super_admin"}:
        if target_business_id:
            query = query.filter(Product.business_id == target_business_id)
    else:
        return []


    if search:
        search_term = f"%{search.lower()}%"
        query = query.filter(
            or_(
                Product.name.ilike(search_term),
                Product.sku_code.ilike(search_term),
                Product.barcode.ilike(search_term),
            )
        )

    if category:
        query = query.filter(Product.category == category)
    if subcategory:
        query = query.filter(Product.subcategory == subcategory)
    if status:
        query = query.filter(Product.status == status)
    if low_stock is not None:
        if low_stock:
            query = query.filter(Product.available_quantity <= Product.low_stock_threshold)
        else:
            query = query.filter(Product.available_quantity > Product.low_stock_threshold)

    return query.order_by(Product.id.desc()).offset(offset).limit(limit).all()


@router.post("/bulk-upload")
def bulk_upload_products(
    file: UploadFile = File(...),
    user: User = Depends(require_roles(UserRole.BUSINESS.value)),
    db: Session = Depends(get_db),
):
    content = file.file.read()
    try:
        text_data = content.decode("utf-8")
    except UnicodeDecodeError:
        try:
            text_data = content.decode("latin1")
        except Exception:
            raise HTTPException(status_code=400, detail="Unable to decode file content")

    import csv
    import io
    f = io.StringIO(text_data)
    reader = csv.DictReader(f)

    products_added = []
    for row in reader:
        name = (row.get("name") or "").strip()
        if not name:
            continue

        p_id = (row.get("product_id") or "").strip() or f"PROD-{uuid4().hex[:8].upper()}"
        sku = (row.get("sku_code") or "").strip() or f"SKU-{uuid4().hex[:8].upper()}"
        barcode = (row.get("barcode") or "").strip() or f"BAR-{uuid4().hex[:8].upper()}"

        existing = db.query(Product).filter(Product.product_id == p_id).first()
        if existing:
            continue

        try:
            price = float(row.get("unit_price") or 0.0)
            tax = float(row.get("tax_percentage") or 0.0)
            qty = int(row.get("available_quantity") or 0)
            thresh = int(row.get("low_stock_threshold") or 5)
        except ValueError:
            continue

        product = Product(
            product_id=p_id,
            name=name,
            category=(row.get("category") or "General").strip(),
            subcategory=(row.get("subcategory") or "").strip() or None,
            description=(row.get("description") or "").strip(),
            image_url=(row.get("image_url") or "").strip() or None,
            image_gallery=(row.get("image_gallery") or "").strip() or None,
            sku_code=sku,
            barcode=barcode,
            unit_price=price,
            tax_percentage=tax,
            available_quantity=qty,
            low_stock_threshold=thresh,
            variants=(row.get("variants") or "").strip() or None,
            status=(row.get("status") or "active").strip().lower() or "active",
            business_id=user.id,
            currency="INR",
        )
        db.add(product)
        db.flush()

        log_stock_adjustment(
            db=db,
            product_id=product.id,
            user_id=user.id,
            adjustment_type="restock",
            quantity_changed=product.available_quantity,
            previous_quantity=0,
            new_quantity=product.available_quantity,
            reason="Imported via CSV bulk upload"
        )
        products_added.append(product)

    db.commit()
    return {"message": f"Successfully imported {len(products_added)} products"}


@router.put("/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductIn,
    user: User = Depends(require_roles(UserRole.BUSINESS.value)),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id, Product.business_id == user.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    previous_quantity = product.available_quantity

    for key, value in payload.model_dump().items():
        setattr(product, key, value)

    # Check if available quantity changed
    if product.available_quantity != previous_quantity:
        diff = product.available_quantity - previous_quantity
        log_stock_adjustment(
            db=db,
            product_id=product.id,
            user_id=user.id,
            adjustment_type="audit_correction" if diff != 0 else "manual_update",
            quantity_changed=diff,
            previous_quantity=previous_quantity,
            new_quantity=product.available_quantity,
            reason="Stock count updated during manual product edit"
        )

    db.commit()
    db.refresh(product)
    return product


@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    user: User = Depends(require_roles(UserRole.BUSINESS.value)),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id, Product.business_id == user.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    db.delete(product)
    db.commit()
    return {"message": "Product deleted"}


@router.get("/inventory/kpis")
def get_inventory_kpis(
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.BUSINESS.value))
):
    products = db.query(Product).filter(Product.business_id == user.id, Product.status == "active").all()
    
    total_products = len(products)
    total_valuation = sum(p.available_quantity * p.unit_price for p in products)
    low_stock_count = sum(1 for p in products if p.available_quantity > 0 and p.available_quantity <= p.low_stock_threshold)
    out_of_stock_count = sum(1 for p in products if p.available_quantity == 0)

    return {
        "total_products": total_products,
        "total_valuation": total_valuation,
        "low_stock_count": low_stock_count,
        "out_of_stock_count": out_of_stock_count
    }


@router.get("/{product_id}/stock-logs")
def get_product_stock_logs(
    product_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.BUSINESS.value))
):
    product = db.query(Product).filter(Product.id == product_id, Product.business_id == user.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    logs = (
        db.query(StockAdjustmentLog)
        .filter(StockAdjustmentLog.product_id == product_id)
        .order_by(StockAdjustmentLog.created_at.desc())
        .all()
    )

    return [
        {
            "id": log.id,
            "adjustment_type": log.adjustment_type,
            "quantity_changed": log.quantity_changed,
            "previous_quantity": log.previous_quantity,
            "new_quantity": log.new_quantity,
            "reason": log.reason,
            "created_at": log.created_at.isoformat()
        }
        for log in logs
    ]


class StockAdjustInput(BaseModel):
    quantity_changed: int
    adjustment_type: str  # "restock", "sold", "returned", "damaged", "audit_correction", "manual_update"
    reason: str | None = None


@router.post("/{product_id}/stock-adjust")
def adjust_product_stock(
    product_id: int,
    payload: StockAdjustInput,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(UserRole.BUSINESS.value))
):
    product = db.query(Product).filter(Product.id == product_id, Product.business_id == user.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    if payload.quantity_changed == 0:
        raise HTTPException(status_code=400, detail="Quantity changed cannot be zero")

    previous_quantity = product.available_quantity
    new_quantity = previous_quantity + payload.quantity_changed

    if new_quantity < 0:
        raise HTTPException(status_code=400, detail="Adjusted stock quantity cannot fall below zero")

    product.available_quantity = new_quantity
    
    log = log_stock_adjustment(
        db=db,
        product_id=product.id,
        user_id=user.id,
        adjustment_type=payload.adjustment_type,
        quantity_changed=payload.quantity_changed,
        previous_quantity=previous_quantity,
        new_quantity=new_quantity,
        reason=payload.reason
    )
    db.commit()

    return {
        "message": "Stock adjusted successfully",
        "new_quantity": product.available_quantity,
        "log_id": log.id
    }
