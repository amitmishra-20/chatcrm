import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import Settings

settings = Settings()
DATABASE_URL = settings.DATABASE_URL

# Only SQLite requires the check_same_thread argument
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args=connect_args)
else:
    engine = create_engine(
        DATABASE_URL,
        connect_args=connect_args,
        pool_size=15,
        max_overflow=25,
        pool_pre_ping=True,
        pool_recycle=1800
    )
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_sqlite_schema():
    """Lightweight SQLite migration for columns added after a table was created.

    `create_all` only makes new tables; a live file DB needs ALTERs. Shared by
    the app startup and tests so the codebase has one migration path.
    """
    if not DATABASE_URL.startswith("sqlite"):
        return
    from sqlalchemy import text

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
            "currency": "ALTER TABLE users ADD COLUMN currency VARCHAR(8) DEFAULT 'INR'",
        }
        for col, stmt in user_alters.items():
            if col not in existing_user_cols:
                conn.execute(text(stmt))

        existing_quotation_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(quotations)"))}
        if "shipping_charges" not in existing_quotation_cols:
            conn.execute(text("ALTER TABLE quotations ADD COLUMN shipping_charges FLOAT DEFAULT 0"))
        if "currency" not in existing_quotation_cols:
            conn.execute(text("ALTER TABLE quotations ADD COLUMN currency VARCHAR(8) DEFAULT 'INR'"))

        existing_invoice_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(invoices)"))}
        if "amount_paid" not in existing_invoice_cols:
            conn.execute(text("ALTER TABLE invoices ADD COLUMN amount_paid FLOAT DEFAULT 0"))
        if "balance_due" not in existing_invoice_cols:
            conn.execute(text("ALTER TABLE invoices ADD COLUMN balance_due FLOAT DEFAULT 0"))
        if "currency" not in existing_invoice_cols:
            conn.execute(text("ALTER TABLE invoices ADD COLUMN currency VARCHAR(8) DEFAULT 'INR'"))

        existing_product_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(products)"))}
        if "currency" not in existing_product_cols:
            conn.execute(text("ALTER TABLE products ADD COLUMN currency VARCHAR(8) DEFAULT 'INR'"))

        existing_order_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(orders)"))}
        if "currency" not in existing_order_cols:
            conn.execute(text("ALTER TABLE orders ADD COLUMN currency VARCHAR(8) DEFAULT 'INR'"))

        existing_message_cols = {row[1] for row in conn.execute(text("PRAGMA table_info(messages)"))}
        if "is_deleted" not in existing_message_cols:
            conn.execute(text("ALTER TABLE messages ADD COLUMN is_deleted BOOLEAN DEFAULT 0"))
        if "deleted_content" not in existing_message_cols:
            conn.execute(text("ALTER TABLE messages ADD COLUMN deleted_content TEXT"))
        if "status" not in existing_message_cols:
            conn.execute(text("ALTER TABLE messages ADD COLUMN status VARCHAR(20) DEFAULT 'sent'"))
        if "delivered_at" not in existing_message_cols:
            conn.execute(text("ALTER TABLE messages ADD COLUMN delivered_at TIMESTAMP"))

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
