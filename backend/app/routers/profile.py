from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import User, UserRole
from app.schemas import ProfileUpdateInput

router = APIRouter(prefix="/profile", tags=["profile"])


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
        } and isinstance(value, str):
            cleaned = value.strip()
            setattr(user, key, cleaned or None)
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
        },
    }
