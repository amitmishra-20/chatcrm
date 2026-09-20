import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine, ensure_sqlite_schema
from app.models import User, UserRole
from app.routers import auth, chat, dashboard, exchange_rates, invoices, notifications, orders, products, profile, quotations, search_admin, admin
from app.security import hash_password
from app.middleware import SecurityHeadersMiddleware, RequestLoggingMiddleware

# Configure logging
import os
os.makedirs("storage", exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("storage/app.log", encoding="utf-8")
    ]
)

Base.metadata.create_all(bind=engine)

APP_VERSION = "1.0.1"
app = FastAPI(title="ChatCRM API", version=APP_VERSION)


@app.get("/health")
def health():
    return {"status": "ok", "version": APP_VERSION}

# Register custom middlewares
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(chat.router)
app.include_router(quotations.router)
app.include_router(orders.router)
app.include_router(invoices.router)
app.include_router(notifications.router)
app.include_router(dashboard.router)
app.include_router(search_admin.router)
app.include_router(profile.router)
app.include_router(admin.router)
app.include_router(exchange_rates.router)


@app.get("/")
def root():
    return {"message": "ChatCRM API is running"}


@app.on_event("startup")
def seed_admin_user():
    ensure_sqlite_schema()
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.role == UserRole.ADMIN.value).first()
        if not admin:
            db.add(
                User(
                    user_id="admin",
                    first_name="System",
                    last_name="Admin",
                    mobile_number="0000000000",
                    email="admin@chatcrm.local",
                    address="",
                    password_hash=hash_password(settings.INITIAL_ADMIN_PASSWORD),
                    role=UserRole.ADMIN.value,
                    business_name="ChatCRM",
                    is_email_verified=True,
                )
            )
            db.commit()

        # Seed Default Super Admin
        super_admin = db.query(User).filter(User.email == "gauravvspandey@gmail.com").first()
        if not super_admin:
            db.add(
                User(
                    user_id="ThePandeyG",
                    first_name="Gaurav",
                    last_name="Pandey",
                    mobile_number="0000000000",
                    email="gauravvspandey@gmail.com",
                    address="",
                    password_hash=hash_password("Pandey@786"),
                    role="super_admin",
                    permissions="manage_users,manage_database,manage_products,manage_orders,manage_quotations,manage_invoices,view_analytics,backup_database,restore_database,system_settings",
                    business_name="ChatCRM Admin",
                    is_email_verified=True,
                )
            )
            db.commit()
    finally:
        db.close()
