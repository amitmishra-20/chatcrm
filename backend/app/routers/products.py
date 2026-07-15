from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import and_, or_
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import Conversation, Order, Product, Quotation, User, UserRole
from app.schemas import ProductIn, ProductOut
from app.utils import validate_image_file, scan_file_for_virus

router = APIRouter(prefix="/products", tags=["products"])

UPLOAD_DIR = Path("storage/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@router.post("/", response_model=ProductOut)
def add_product(
    payload: ProductIn,
    user: User = Depends(require_roles(UserRole.BUSINESS.value)),
    db: Session = Depends(get_db),
):
    existing = db.query(Product).filter(Product.product_id == payload.product_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Product ID already exists")

    product = Product(**payload.model_dump(), business_id=user.id)
    db.add(product)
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


@router.get("/", response_model=list[ProductOut])
def list_products(
    search: str | None = None,
    business_id: int | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = db.query(Product)

    if user.role == UserRole.BUSINESS.value:
        query = query.filter(Product.business_id == user.id)
    elif user.role == UserRole.CUSTOMER.value:
        if not business_id:
            return []

        has_relationship = (
            db.query(Quotation.id)
            .filter(Quotation.customer_id == user.id, Quotation.business_id == business_id)
            .first()
            or db.query(Order.id).filter(Order.customer_id == user.id, Order.business_id == business_id).first()
            or db.query(Conversation.id)
            .filter(
                or_(
                    and_(Conversation.participant_1_id == user.id, Conversation.participant_2_id == business_id),
                    and_(Conversation.participant_1_id == business_id, Conversation.participant_2_id == user.id),
                )
            )
            .first()
        )
        if not has_relationship:
            raise HTTPException(status_code=403, detail="Access denied to this business catalog")

        query = query.filter(Product.business_id == business_id)

    if search:
        search_term = f"%{search.lower()}%"
        query = query.filter(Product.name.ilike(search_term))
    return query.order_by(Product.id.desc()).all()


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

    for key, value in payload.model_dump().items():
        setattr(product, key, value)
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
