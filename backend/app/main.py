import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import User, UserRole
from app.routers import auth, chat, dashboard, invoices, notifications, orders, products, profile, quotations, search_admin, admin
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

app = FastAPI(title="ChatCRM API", version="1.0.0")

# Register custom middlewares
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.ALLOWED_ORIGIN] if settings.ALLOWED_ORIGIN != "*" else ["*"],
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


@app.get("/")
def root():
    return {"message": "ChatCRM API is running"}


@app.on_event("startup")
def seed_admin_user():
    # Lightweight SQLite migration for newly introduced optional fields.
    if engine.url.drivername.startswith("sqlite"):
        with engine.connect() as conn:
            existing_user_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
            user_alters = {
                "default_address": "ALTER TABLE users ADD COLUMN default_address TEXT",
                "profile_photo_url": "ALTER TABLE users ADD COLUMN profile_photo_url VARCHAR(300)",
                "company_logo_url": "ALTER TABLE users ADD COLUMN company_logo_url VARCHAR(300)",
                "owner_name": "ALTER TABLE users ADD COLUMN owner_name VARCHAR(255)",
                "business_address": "ALTER TABLE users ADD COLUMN business_address TEXT",
                "contact_details": "ALTER TABLE users ADD COLUMN contact_details TEXT",
                "bank_details": "ALTER TABLE users ADD COLUMN bank_details TEXT",
                "whatsapp_number": "ALTER TABLE users ADD COLUMN whatsapp_number VARCHAR(50)",
                "social_platform_info": "ALTER TABLE users ADD COLUMN social_platform_info TEXT",
                "invoice_footer": "ALTER TABLE users ADD COLUMN invoice_footer TEXT",
                "failed_login_attempts": "ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER DEFAULT 0",
                "lockout_until": "ALTER TABLE users ADD COLUMN lockout_until TIMESTAMP",
                "is_email_verified": "ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN DEFAULT 0",
                "permissions": "ALTER TABLE users ADD COLUMN permissions TEXT DEFAULT ''",
            }
            for col, stmt in user_alters.items():
                if col not in existing_user_cols:
                    conn.execute(text(stmt))

            existing_quotation_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(quotations)"))}
            if "shipping_charges" not in existing_quotation_cols:
                conn.execute(text("ALTER TABLE quotations ADD COLUMN shipping_charges FLOAT DEFAULT 0"))

            existing_invoice_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(invoices)"))}
            if "amount_paid" not in existing_invoice_cols:
                conn.execute(text("ALTER TABLE invoices ADD COLUMN amount_paid FLOAT DEFAULT 0"))
            if "balance_due" not in existing_invoice_cols:
                conn.execute(text("ALTER TABLE invoices ADD COLUMN balance_due FLOAT DEFAULT 0"))

            existing_message_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(messages)"))}
            if "is_deleted" not in existing_message_cols:
                conn.execute(text("ALTER TABLE messages ADD COLUMN is_deleted BOOLEAN DEFAULT 0"))
            if "deleted_content" not in existing_message_cols:
                conn.execute(text("ALTER TABLE messages ADD COLUMN deleted_content TEXT"))
            if "status" not in existing_message_cols:
                conn.execute(text("ALTER TABLE messages ADD COLUMN status VARCHAR(20) DEFAULT 'sent'"))
            if "delivered_at" not in existing_message_cols:
                conn.execute(text("ALTER TABLE messages ADD COLUMN delivered_at TIMESTAMP"))

            # Migration: ensure orders.quotation_id is nullable for direct orders
            order_info = conn.execute(text("PRAGMA table_info(orders)")).fetchall()
            for col in order_info:
                if col[1] == "quotation_id" and col[3] == 1:
                    conn.execute(text("PRAGMA foreign_keys=OFF;"))
                    conn.execute(text("CREATE TABLE orders_tmp AS SELECT * FROM orders;"))
                    conn.execute(text("DROP TABLE orders;"))
                    Base.metadata.tables["orders"].create(conn)
                    conn.execute(text("INSERT INTO orders SELECT * FROM orders_tmp;"))
                    conn.execute(text("DROP TABLE orders_tmp;"))
                    conn.execute(text("PRAGMA foreign_keys=ON;"))
                    break

            conn.commit()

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
