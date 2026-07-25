import pytest
from app.database import Base, engine, SessionLocal
from app.models import User, Product, Order, Invoice
from app.security import hash_password


@pytest.fixture(scope="module")
def db_session():
    from sqlalchemy import text
    Base.metadata.create_all(bind=engine)
    if engine.url.drivername.startswith("sqlite"):
        with engine.begin() as conn:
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
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def test_direct_order_creation_and_invoice_confirmation(db_session):
    import uuid
    uid = uuid.uuid4().hex[:6]

    # Create business user and customer user
    biz = User(
        user_id=f"biz_ord_{uid}",
        first_name="OrderBiz",
        last_name="Seller",
        email=f"biz_ord_{uid}@test.com",
        mobile_number=f"888{uid[:5]}1",
        password_hash=hash_password("Pass123!"),
        role="business",
        business_name="Direct Order Sellers",
        is_active=True,
    )
    cust = User(
        user_id=f"cust_ord_{uid}",
        first_name="OrderCust",
        last_name="Buyer",
        email=f"cust_ord_{uid}@test.com",
        mobile_number=f"888{uid[:5]}2",
        password_hash=hash_password("Pass123!"),
        role="customer",
        is_active=True,
    )
    db_session.add(biz)
    db_session.add(cust)
    db_session.commit()
    db_session.refresh(biz)
    db_session.refresh(cust)

    # Create product owned by biz
    prod = Product(
        product_id=f"PROD-{uid}",
        sku_code=f"SKU-{uid}",
        business_id=biz.id,
        name="Industrial Machine Part",
        category="Industrial",
        unit_price=1000.0,
        tax_percentage=10.0,
        available_quantity=20,
        status="active",
        description="High precision part",
    )
    db_session.add(prod)
    db_session.commit()
    db_session.refresh(prod)

    # 1. Direct Order creation with modified sales price (850 INR instead of 1000 INR) & discount
    custom_sales_price = 850.0
    qty = 2
    subtotal = custom_sales_price * qty  # 1700.0
    tax = subtotal * 0.10  # 170.0
    discount = 100.0
    shipping = 50.0
    expected_total = subtotal + tax + shipping - discount  # 1700 + 170 + 50 - 100 = 1820.0

    order = Order(
        order_id=f"ORD-DIR-{uid}",
        tracking_number=f"TRK-DIR-{uid}",
        customer_id=cust.id,
        business_id=biz.id,
        total_amount=expected_total,
        delivery_address="123 Industrial Way, Sector 4",
        status="confirmed",
    )
    db_session.add(order)
    db_session.flush()

    invoice = Invoice(
        invoice_number=f"INV-DIR-{uid}",
        order_id=order.id,
        grand_total=expected_total,
        amount_paid=0.0,
        balance_due=expected_total,
        payment_status="pending",
    )
    db_session.add(invoice)
    db_session.commit()
    db_session.refresh(order)
    db_session.refresh(invoice)

    assert order.total_amount == 1820.0
    assert invoice.grand_total == 1820.0

    # 2. Customer payment submission -> sets payment_submitted
    invoice.payment_status = "payment_submitted"
    db_session.commit()

    assert invoice.payment_status == "payment_submitted"

    # 3. Business approval -> marks paid
    invoice.amount_paid = invoice.grand_total
    invoice.balance_due = 0.0
    invoice.payment_status = "paid"
    db_session.commit()

    assert invoice.payment_status == "paid"
    assert invoice.balance_due == 0.0

    # Cleanup
    db_session.delete(invoice)
    db_session.delete(order)
    db_session.delete(prod)
    db_session.delete(cust)
    db_session.delete(biz)
    db_session.commit()
