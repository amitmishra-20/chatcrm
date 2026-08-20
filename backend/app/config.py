import os
import logging
from pathlib import Path
from dotenv import load_dotenv

# Base Directory of the app
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env
load_dotenv(dotenv_path=BASE_DIR / ".env")

logger = logging.getLogger("chatcrm.config")

class Settings:
    SECRET_KEY: str = os.getenv("CHATCRM_SECRET_KEY", "change-this-in-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours to prevent concurrent rotation conflicts
    REFRESH_TOKEN_EXPIRE_DAYS: int = 1  # 24 hours default
    REFRESH_TOKEN_EXPIRE_DAYS_REMEMBER_ME: int = 30  # 30 days remember me
    
    ALLOWED_ORIGIN: str = os.getenv("CHATCRM_ALLOWED_ORIGIN", "http://localhost:3000")
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./chatcrm.db")
    PORT: int = int(os.getenv("PORT", os.getenv("CHATCRM_PORT", "8000")))
    
    @property
    def allowed_origins(self) -> list[str]:
        if not self.ALLOWED_ORIGIN:
            return ["*"]
        origins = [orig.strip() for orig in self.ALLOWED_ORIGIN.split(",") if orig.strip()]
        return origins if origins else ["*"]
    
    INITIAL_ADMIN_PASSWORD: str = os.getenv("CHATCRM_ADMIN_PASSWORD", "admin123")
    
    # Brute-force settings
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 15
    
    # OTP settings
    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 5
    OTP_RESEND_COOLDOWN_SECONDS: int = 30
    OTP_MAX_RESENDS_PER_HOUR: int = 5
    
    # Hostinger SMTP settings
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "465"))
    SMTP_USERNAME: str = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM_NAME: str = os.getenv("SMTP_FROM_NAME", "ChatCRM")
    SMTP_FROM_EMAIL: str = os.getenv("SMTP_FROM_EMAIL", "")

    # Upload limits
    MAX_UPLOAD_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB

    # VAPID Web Push settings
    VAPID_PUBLIC_KEY: str = os.getenv("VAPID_PUBLIC_KEY", "")
    VAPID_PRIVATE_KEY: str = os.getenv("VAPID_PRIVATE_KEY", "")
    VAPID_CLAIMS_SUB: str = os.getenv("VAPID_CLAIMS_SUB", "mailto:admin@chatcrm.hokoriam.com")

def _init_vapid_keys():
    pub = os.getenv("VAPID_PUBLIC_KEY")
    priv = os.getenv("VAPID_PRIVATE_KEY")
    vapid_file = BASE_DIR / "storage" / "vapid_keys.json"
    if not pub or not priv:
        if vapid_file.exists():
            try:
                import json
                data = json.loads(vapid_file.read_text())
                pub = data.get("public_key")
                priv = data.get("private_key")
            except Exception:
                pass
    if not pub or not priv:
        try:
            from cryptography.hazmat.primitives.asymmetric import ec
            from cryptography.hazmat.primitives import serialization
            import base64
            import json

            private_ec = ec.generate_private_key(ec.SECP256R1())
            priv_num = private_ec.private_numbers().private_value
            priv_bytes = priv_num.to_bytes(32, 'big')
            priv = base64.urlsafe_b64encode(priv_bytes).decode('ascii').rstrip('=')

            pub_bytes = private_ec.public_key().public_bytes(
                encoding=serialization.Encoding.X962,
                format=serialization.PublicFormat.UncompressedPoint
            )
            pub = base64.urlsafe_b64encode(pub_bytes).decode('ascii').rstrip('=')

            vapid_file.parent.mkdir(parents=True, exist_ok=True)
            vapid_file.write_text(json.dumps({"public_key": pub, "private_key": priv}))
        except Exception as e:
            logger.warning(f"Failed to auto-generate VAPID keys: {e}")
    return pub or "", priv or ""

settings = Settings()
if not settings.VAPID_PUBLIC_KEY or not settings.VAPID_PRIVATE_KEY:
    _pub, _priv = _init_vapid_keys()
    settings.VAPID_PUBLIC_KEY = _pub
    settings.VAPID_PRIVATE_KEY = _priv

if settings.SECRET_KEY == "change-this-in-production":
    logger.warning("WARNING: CHATCRM_SECRET_KEY is using the default insecure value. Update in production!")
