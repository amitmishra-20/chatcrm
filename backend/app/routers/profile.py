from fastapi import APIRouter, Depends, File, UploadFile, HTTPException
from sqlalchemy.orm import Session
from pathlib import Path
import uuid
import shutil
from fastapi.responses import FileResponse

from app.database import get_db
from app.deps import get_current_user
from app.models import User, UserRole
from app.schemas import ProfileUpdateInput
from app.utils import validate_file_security, optimize_image_if_needed

router = APIRouter(prefix="/profile", tags=["profile"])

PROFILE_UPLOAD_DIR = Path("storage/profile_photos")
PROFILE_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


@router.get("/me")
def get_my_profile(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "user_id": user.user_id,
        "role": user.role,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "mobile_number": user.mobile_number,
        "default_address": user.default_address,
        "gst_number": user.gst_number,
        "profile_photo_url": user.profile_photo_url,
        "company_logo_url": user.company_logo_url,
        "business_name": user.business_name,
        "owner_name": user.owner_name,
        "business_address": user.business_address,
        "contact_details": user.contact_details,
        "bank_details": user.bank_details,
        "address": user.address,
        "whatsapp_number": user.whatsapp_number,
        "social_platform_info": user.social_platform_info,
        "invoice_footer": user.invoice_footer,
        "currency": user.currency,
    }


@router.patch("/me")
def update_my_profile(
    payload: ProfileUpdateInput,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    updates = payload.model_dump(exclude_unset=True)

    for key, value in updates.items():
        if key in {"first_name", "last_name", "mobile_number", "business_name", "owner_name"} and isinstance(value, str):
            setattr(user, key, value.strip())
            continue

        if key in {
            "default_address",
            "gst_number",
            "profile_photo_url",
            "company_logo_url",
            "business_address",
            "contact_details",
            "bank_details",
            "address",
            "whatsapp_number",
            "social_platform_info",
            "invoice_footer",
        } and isinstance(value, str):
            cleaned = value.strip()
            setattr(user, key, cleaned or "")
            continue

        setattr(user, key, value)

    if user.role == UserRole.BUSINESS.value and user.default_address is None:
        user.default_address = user.business_address

    db.commit()
    db.refresh(user)
    return {
        "message": "Profile updated",
        "profile": {
            "id": user.id,
            "user_id": user.user_id,
            "role": user.role,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "mobile_number": user.mobile_number,
            "default_address": user.default_address,
            "gst_number": user.gst_number,
            "profile_photo_url": user.profile_photo_url,
            "company_logo_url": user.company_logo_url,
            "business_name": user.business_name,
            "owner_name": user.owner_name,
            "business_address": user.business_address,
            "contact_details": user.contact_details,
            "bank_details": user.bank_details,
            "address": user.address,
            "whatsapp_number": user.whatsapp_number,
            "social_platform_info": user.social_platform_info,
            "invoice_footer": user.invoice_footer,
            "currency": user.currency,
        },
    }


@router.post("/upload-photo")
async def upload_profile_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    content = await file.read()
    validate_file_security(file.filename, content, allowed_extensions={".jpg", ".jpeg", ".png", ".webp"})

    # Optimize image if needed
    content = optimize_image_if_needed(content, file.filename)

    ext = Path(file.filename).suffix.lower()
    file_name = f"profile_{uuid.uuid4()}{ext}"
    output_path = PROFILE_UPLOAD_DIR / file_name

    output_path.write_bytes(content)

    user.profile_photo_url = f"/profile/photos/{file_name}"
    db.commit()

    return {"message": "Profile photo uploaded", "profile_photo_url": user.profile_photo_url}


@router.post("/upload-logo")
async def upload_company_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    content = await file.read()
    validate_file_security(file.filename, content, allowed_extensions={".jpg", ".jpeg", ".png", ".webp"})

    # Optimize image if needed
    content = optimize_image_if_needed(content, file.filename)

    ext = Path(file.filename).suffix.lower()
    file_name = f"logo_{uuid.uuid4()}{ext}"
    output_path = PROFILE_UPLOAD_DIR / file_name

    output_path.write_bytes(content)

    user.company_logo_url = f"/profile/photos/{file_name}"
    db.commit()

    return {"message": "Company logo uploaded", "company_logo_url": user.company_logo_url}


@router.get("/photos/{file_name}")
def download_profile_photo(file_name: str):
    clean_filename = Path(file_name).name
    file_path = (PROFILE_UPLOAD_DIR / clean_filename).resolve()
    if file_path.parent != PROFILE_UPLOAD_DIR.resolve():
        raise HTTPException(status_code=400, detail="Access denied")
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Photo not found")
    return FileResponse(path=str(file_path))
