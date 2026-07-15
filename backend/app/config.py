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
    
    INITIAL_ADMIN_PASSWORD: str = os.getenv("CHATCRM_ADMIN_PASSWORD", "admin123")
    
    # Brute-force settings
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 15
    
    # OTP settings
    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 3
    
    # Upload limits
    MAX_UPLOAD_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB

settings = Settings()

if settings.SECRET_KEY == "change-this-in-production":
    logger.warning("WARNING: CHATCRM_SECRET_KEY is using the default insecure value. Update in production!")
