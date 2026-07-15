import uuid
import logging
from random import randint
from datetime import datetime, UTC, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response, Form, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models import User, UserRole, UserSession, UserOTP
from app.schemas import BusinessRegister, CustomerRegister, ForgotPasswordInput, ResetPasswordInput, Token, UserOut
from app.security import (
    create_access_token,
    hash_password,
    verify_password,
    generate_refresh_token,
    hash_refresh_token
)
from app.middleware import rate_limiter
from app.utils import sanitize_input

logger = logging.getLogger("chatcrm.auth")
router = APIRouter(prefix="/auth", tags=["auth"])


def _set_refresh_cookie(response: Response, refresh_token: str, remember_me: bool):
    days = settings.REFRESH_TOKEN_EXPIRE_DAYS_REMEMBER_ME if remember_me else settings.REFRESH_TOKEN_EXPIRE_DAYS
    max_age = days * 24 * 60 * 60
    response.set_cookie(
        key="chatcrm_refresh_token",
        value=refresh_token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=max_age,
        path="/auth"
    )


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/register", response_model=Token, dependencies=[Depends(rate_limiter(limit=3, window_seconds=60, key_prefix="register"))])
def register(
    payload: CustomerRegister | BusinessRegister,
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    normalized_user_id = sanitize_input(payload.user_id)
    normalized_email = sanitize_input(payload.email).lower()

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
        first_name=sanitize_input(payload.first_name),
        last_name=sanitize_input(payload.last_name),
        mobile_number=sanitize_input(payload.mobile_number),
        email=normalized_email,
        address="",
        password_hash=hash_password(payload.password),
        role=payload.role,
        business_name=sanitize_input(getattr(payload, "business_name", None)) or None,
        gst_number=sanitize_input(getattr(payload, "gst_number", None)) or None,
        is_email_verified=False  # initially false, verify via OTP
    )
    db.add(user)
    db.flush()  # get user.id

    # Create session
    sid = str(uuid.uuid4())
    ref_token = generate_refresh_token()
    ref_hash = hash_refresh_token(ref_token)
    
    expires_at = datetime.now(UTC) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    user_agent = request.headers.get("User-Agent", "unknown")[:500]
    client_ip = request.client.host if request.client else "unknown"

    session = UserSession(
        id=sid,
        user_id=user.id,
        refresh_token_hash=ref_hash,
        user_agent=user_agent,
        ip_address=client_ip,
        is_active=True,
        expires_at=expires_at
    )
    db.add(session)
    db.commit()

    token = create_access_token(user.user_id, user.role, sid=sid)
    _set_refresh_cookie(response, ref_token, remember_me=False)

    return Token(access_token=token, role=user.role, refresh_token=ref_token)


@router.post("/login", response_model=Token, dependencies=[Depends(rate_limiter(limit=5, window_seconds=60, key_prefix="login"))])
def login(
    response: Response,
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    remember_me: bool = Form(False),
    db: Session = Depends(get_db)
):
    normalized_username = form_data.username.strip()
    user = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.user_id) == normalized_username.lower(),
                func.lower(User.email) == normalized_username.lower(),
            )
        )
        .first()
    )

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    # Check lockout status
    if user.lockout_until and user.lockout_until.replace(tzinfo=UTC) > datetime.now(UTC):
        remaining = int((user.lockout_until.replace(tzinfo=UTC) - datetime.now(UTC)).total_seconds() / 60)
        logger.warning(f"Failed login attempt on locked account user_id: {user.user_id}")
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Account is locked. Try again in {remaining} minutes."
        )

    # Verify password
    if not verify_password(form_data.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            user.lockout_until = datetime.now(UTC) + timedelta(minutes=settings.LOCKOUT_DURATION_MINUTES)
            db.commit()
            logger.warning(f"User locked out due to repeated login failures: {user.user_id}")
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail=f"Account locked out for {settings.LOCKOUT_DURATION_MINUTES} minutes due to repeated failures."
            )
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    # Success - Reset lockout counters
    user.failed_login_attempts = 0
    user.lockout_until = None

    # Check if active
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is deactivated")

    # Create new session
    sid = str(uuid.uuid4())
    ref_token = generate_refresh_token()
    ref_hash = hash_refresh_token(ref_token)
    
    days = settings.REFRESH_TOKEN_EXPIRE_DAYS_REMEMBER_ME if remember_me else settings.REFRESH_TOKEN_EXPIRE_DAYS
    expires_at = datetime.now(UTC) + timedelta(days=days)
    user_agent = request.headers.get("User-Agent", "unknown")[:500]
    client_ip = request.client.host if request.client else "unknown"

    session = UserSession(
        id=sid,
        user_id=user.id,
        refresh_token_hash=ref_hash,
        user_agent=user_agent,
        ip_address=client_ip,
        is_active=True,
        expires_at=expires_at
    )
    db.add(session)
    db.commit()

    token = create_access_token(user.user_id, user.role, sid=sid)
    _set_refresh_cookie(response, ref_token, remember_me=remember_me)

    logger.info(f"User {user.user_id} logged in successfully. Session created: {sid}")
    return Token(access_token=token, role=user.role, refresh_token=ref_token)


@router.post("/refresh", response_model=Token)
def refresh(
    request: Request,
    response: Response,
    payload: dict | None = None,
    db: Session = Depends(get_db)
):
    # Try retrieving refresh token from JSON payload, else cookie
    ref_token = None
    if payload:
        ref_token = payload.get("refresh_token")
    if not ref_token:
        ref_token = request.cookies.get("chatcrm_refresh_token")

    if not ref_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing")

    ref_hash = hash_refresh_token(ref_token)
    session = db.query(UserSession).filter(
        UserSession.refresh_token_hash == ref_hash,
        UserSession.is_active.is_(True)
    ).first()

    if not session or session.expires_at.replace(tzinfo=UTC) < datetime.now(UTC):
        if session:
            session.is_active = False
            db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")

    user = db.query(User).filter(User.id == session.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User unavailable or suspended")

    # Rotate refresh token
    new_ref_token = generate_refresh_token()
    new_ref_hash = hash_refresh_token(new_ref_token)

    session.refresh_token_hash = new_ref_hash
    session.updated_at = datetime.now(UTC)
    db.commit()

    token = create_access_token(user.user_id, user.role, sid=session.id)
    _set_refresh_cookie(response, new_ref_token, remember_me=True)

    return Token(access_token=token, role=user.role, refresh_token=new_ref_token)


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Decode authorization token to invalidate current session
    auth_header = request.headers.get("Authorization", "")
    sid = None
    if auth_header.lower().startswith("bearer "):
        from app.security import decode_token
        payload = decode_token(auth_header.split(" ", 1)[1].strip())
        if payload:
            sid = payload.get("sid")

    if sid:
        session = db.query(UserSession).filter(UserSession.id == sid, UserSession.user_id == user.id).first()
        if session:
            session.is_active = False
            db.commit()
            logger.info(f"User {user.user_id} logged out. Session revoked: {sid}")

    response.delete_cookie(key="chatcrm_refresh_token", path="/auth")
    return {"message": "Logged out successfully"}


@router.post("/logout-all")
def logout_all(
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    db.query(UserSession).filter(
        UserSession.user_id == user.id,
        UserSession.is_active.is_(True)
    ).update({"is_active": False})
    db.commit()

    response.delete_cookie(key="chatcrm_refresh_token", path="/auth")
    logger.info(f"User {user.user_id} logged out from all devices.")
    return {"message": "Logged out from all devices"}


@router.get("/sessions")
def get_sessions(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    sessions = db.query(UserSession).filter(
        UserSession.user_id == user.id,
        UserSession.is_active.is_(True),
        UserSession.expires_at > datetime.now(UTC)
    ).all()
    return [
        {
            "id": s.id,
            "user_agent": s.user_agent,
            "ip_address": s.ip_address,
            "created_at": s.created_at,
            "expires_at": s.expires_at
        }
        for s in sessions
    ]


@router.delete("/sessions/{session_id}")
def revoke_session(
    session_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    session = db.query(UserSession).filter(
        UserSession.id == session_id,
        UserSession.user_id == user.id
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    session.is_active = False
    db.commit()
    logger.info(f"User {user.user_id} revoked session: {session_id}")
    return {"message": "Session revoked"}


@router.post("/forgot-password", dependencies=[Depends(rate_limiter(limit=3, window_seconds=60, key_prefix="forgot_password"))])
def forgot_password(
    payload: ForgotPasswordInput,
    db: Session = Depends(get_db)
):
    user = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.user_id) == payload.user_id_or_email.lower(),
                func.lower(User.email) == payload.user_id_or_email.lower()
            )
        )
        .first()
    )
    if not user:
        # Prevent username enumeration by returning generic success message
        return {"message": "If the account exists, an OTP has been generated."}

    # Generate OTP
    otp = str(randint(100000, 999999))
    otp_hash = hash_refresh_token(otp) # reusable fast secure hash
    
    expires_at = datetime.now(UTC) + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

    # Invalidate previous unused OTPs for this user
    db.query(UserOTP).filter(
        UserOTP.user_id == user.id,
        UserOTP.purpose == "reset_password",
        UserOTP.is_used.is_(False)
    ).update({"is_used": True})

    db_otp = UserOTP(
        user_id=user.id,
        otp_hash=otp_hash,
        purpose="reset_password",
        attempts=0,
        expires_at=expires_at
    )
    db.add(db_otp)
    db.commit()

    # Log/print OTP in console instead of returning it in response payload
    print("\n" + "="*50)
    print(f"SMTP SIMULATOR: Sending OTP Email to {user.email}")
    print(f"OTP Code: {otp}")
    print(f"Expires at: {expires_at.strftime('%Y-%m-%d %H:%M:%S')} UTC")
    print("="*50 + "\n")

    logger.info(f"Password reset OTP generated and logged for user: {user.user_id}")
    return {"message": "If the account exists, an OTP has been generated."}


@router.post("/reset-password", dependencies=[Depends(rate_limiter(limit=5, window_seconds=60, key_prefix="reset_password"))])
def reset_password(
    payload: ResetPasswordInput,
    db: Session = Depends(get_db)
):
    user = (
        db.query(User)
        .filter(
            or_(
                func.lower(User.user_id) == payload.user_id_or_email.lower(),
                func.lower(User.email) == payload.user_id_or_email.lower()
            )
        )
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    db_otp = db.query(UserOTP).filter(
        UserOTP.user_id == user.id,
        UserOTP.purpose == "reset_password",
        UserOTP.is_used.is_(False)
    ).order_by(UserOTP.id.desc()).first()

    if not db_otp or db_otp.expires_at.replace(tzinfo=UTC) < datetime.now(UTC):
        raise HTTPException(status_code=400, detail="No active password reset request found.")

    # Increment retry limit
    db_otp.attempts += 1
    if db_otp.attempts > settings.OTP_MAX_ATTEMPTS:
        db_otp.is_used = True
        db.commit()
        logger.warning(f"OTP validation failed: max attempts exceeded for user {user.user_id}")
        raise HTTPException(status_code=400, detail="OTP invalid or expired. Max verification attempts exceeded.")

    input_hash = hash_refresh_token(payload.otp)
    if db_otp.otp_hash != input_hash:
        db.commit()
        raise HTTPException(status_code=400, detail="Invalid OTP")

    # OTP is verified
    db_otp.is_used = True
    user.password_hash = hash_password(payload.new_password)
    
    # Invalidate all active sessions for security!
    db.query(UserSession).filter(
        UserSession.user_id == user.id,
        UserSession.is_active.is_(True)
    ).update({"is_active": False})
    
    db.commit()

    logger.info(f"Password reset successful for user: {user.user_id}. All active sessions invalidated.")
    return {"message": "Password reset successful"}


@router.post("/create-admin", response_model=UserOut)
def create_admin_user(
    payload: CustomerRegister, # re-use simple register fields
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(UserRole.ADMIN.value))
):
    normalized_user_id = sanitize_input(payload.user_id)
    normalized_email = sanitize_input(payload.email).lower()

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

    admin = User(
        user_id=normalized_user_id,
        first_name=sanitize_input(payload.first_name),
        last_name=sanitize_input(payload.last_name),
        mobile_number=sanitize_input(payload.mobile_number),
        email=normalized_email,
        address="",
        password_hash=hash_password(payload.password),
        role=UserRole.ADMIN.value,
        is_email_verified=True
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)

    logger.info(f"Admin user {admin.user_id} created by existing admin.")
    return admin
