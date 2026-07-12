from random import randint

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import User, UserRole
from app.schemas import BusinessRegister, CustomerRegister, ForgotPasswordInput, ResetPasswordInput, Token
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])
otp_store: dict[str, str] = {}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "user_id": user.user_id,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "mobile_number": user.mobile_number,
        "email": user.email,
        "role": user.role,
        "business_name": user.business_name,
        "gst_number": user.gst_number,
        "default_address": user.default_address,
        "profile_photo_url": user.profile_photo_url,
        "company_logo_url": user.company_logo_url,
        "owner_name": user.owner_name,
        "business_address": user.business_address,
        "contact_details": user.contact_details,
        "bank_details": user.bank_details,
    }


@router.post("/register", response_model=Token)
def register(payload: CustomerRegister | BusinessRegister, db: Session = Depends(get_db)):
    normalized_user_id = payload.user_id.strip()
    normalized_email = payload.email.strip().lower()

    existing = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.user_id) == normalized_user_id.lower(),
                func.lower(User.email) == normalized_email,
            )
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="User ID or email already exists")

    user = User(
        user_id=normalized_user_id,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        mobile_number=payload.mobile_number.strip(),
        email=normalized_email,
        address="",
        password_hash=hash_password(payload.password),
        role=payload.role,
        business_name=(getattr(payload, "business_name", None) or "").strip() or None,
        gst_number=(getattr(payload, "gst_number", None) or "").strip() or None,
    )
    db.add(user)
    db.commit()
    token = create_access_token(user.user_id, user.role)
    return Token(access_token=token, role=user.role)


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    normalized_username = form_data.username.strip()
    user = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.user_id) == normalized_username.lower(),
                func.lower(User.email) == normalized_username.lower(),
            ),
            User.is_active.is_(True),
        )
        .first()
    )
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    token = create_access_token(user.user_id, user.role)
    return Token(access_token=token, role=user.role)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordInput, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .filter(or_(User.user_id == payload.user_id_or_email, User.email == payload.user_id_or_email))
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    otp = str(randint(100000, 999999))
    otp_store[payload.user_id_or_email] = otp
    # Demo response includes OTP. In production, send via SMS/email and never return it.
    return {"message": "OTP generated", "otp": otp}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordInput, db: Session = Depends(get_db)):
    expected = otp_store.get(payload.user_id_or_email)
    if not expected or expected != payload.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP")

    user = (
        db.query(User)
        .filter(or_(User.user_id == payload.user_id_or_email, User.email == payload.user_id_or_email))
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.password_hash = hash_password(payload.new_password)
    db.commit()
    otp_store.pop(payload.user_id_or_email, None)
    return {"message": "Password reset successful"}


@router.post("/seed-admin")
def seed_admin(db: Session = Depends(get_db)):
    existing_admin = db.query(User).filter(User.role == UserRole.ADMIN.value).first()
    if existing_admin:
        return {"message": "Admin already exists", "admin": existing_admin.user_id}

    admin = User(
        user_id="admin",
        first_name="System",
        last_name="Admin",
        mobile_number="0000000000",
        email="admin@chatcrm.local",
        address="",
        password_hash=hash_password("admin123"),
        role=UserRole.ADMIN.value,
        business_name="ChatCRM",
    )
    db.add(admin)
    db.commit()
    return {"message": "Admin created", "user_id": "admin", "password": "admin123"}
