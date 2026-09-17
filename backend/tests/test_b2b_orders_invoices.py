import uuid

import pytest
from fastapi import HTTPException

from app.database import Base, engine, SessionLocal
from app.models import (
    Order,
    Product,
    Quotation,
    QuotationItem,
    QuotationStatus,
    User,
)
from app.security import hash_password


@pytest.fixture(scope="module")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _cleanup(db, *rows):
    from app.models import Invoice, Notification, StockAdjustmentLog

    for row in rows:
        if isinstance(row, Order):
            inv = db.query(Invoice).filter(Invoice.order_id == row.id).first()
            if inv:
                db.delete(inv)
        if isinstance(row, Quotation):
            db.query(QuotationItem).filter(QuotationItem.quotation_id == row.id).delete()
        db.delete(row)
    db.query(Notification).delete()
    db.query(StockAdjustmentLog).delete()
    db.commit()


def test_seller_cannot_confirm_order_from_own_quotation(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.routers.quotations import confirm_order_from_quotation
    from app.schemas import OrderConfirmInput

    seller = User(
        user_id=f"boq_{uid}", first_name="S", last_name="E", email=f"boq_{uid}@t.com",
        mobile_number=f"777{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Seller LLP", is_active=True,
    )
    buyer = User(
        user_id=f"boq2_{uid}", first_name="B", last_name="Y", email=f"boq2_{uid}@t.com",
        mobile_number=f"777{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="business", business_name="Buyer LLC", is_active=True,
    )
    db_session.add_all([seller, buyer])
    db_session.commit()
    db_session.refresh(seller)
    db_session.refresh(buyer)

    prod = Product(
        product_id=f"Q-{uid}", sku_code=f"SKU-{uid}", business_id=seller.id, name="Quote Widget",
        category="General", unit_price=100.0, tax_percentage=10.0, available_quantity=10,
        status="active", description="Test product",
    )
    quota = Quotation(
        quotation_number=f"QTN-SELL-{uid}", customer_id=buyer.id, business_id=seller.id,
        discount=0.0, shipping_charges=0.0, tax_amount=10.0, total_value=110.0,
        validity_date="2026-12-31", status=QuotationStatus.SENT.value,
    )
    db_session.add_all([prod, quota])
    db_session.commit()
    db_session.refresh(prod)
    db_session.refresh(quota)

    qi = QuotationItem(
        quotation_id=quota.id, product_id=prod.id, quantity=1, unit_price=100.0,
        tax_percentage=10.0, subtotal=100.0,
    )
    db_session.add(qi)
    db_session.commit()

    # Seller must NEVER confirm their own quotation into an order, even without negotiation
    with pytest.raises(HTTPException) as exc_info:
        confirm_order_from_quotation(
            quotation_id=quota.id,
            payload=OrderConfirmInput(delivery_address="1 Seller St"),
            user=seller,
            db=db_session,
        )
    assert exc_info.value.status_code == 403

    _cleanup(db_session, quota, prod, buyer, seller)


def test_buyer_business_can_confirm_order_from_quotation(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.routers.quotations import confirm_order_from_quotation
    from app.schemas import OrderConfirmInput

    seller = User(
        user_id=f"con_s_{uid}", first_name="S", last_name="E", email=f"con_s_{uid}@t.com",
        mobile_number=f"778{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Seller Co", is_active=True,
    )
    buyer = User(
        user_id=f"con_b_{uid}", first_name="B", last_name="Y", email=f"con_b_{uid}@t.com",
        mobile_number=f"778{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="business", business_name="Buyer Inc", is_active=True,
    )
    db_session.add_all([seller, buyer])
    db_session.commit()
    db_session.refresh(seller)
    db_session.refresh(buyer)

    prod = Product(
        product_id=f"CQ-{uid}", sku_code=f"SKU-{uid}", business_id=seller.id, name="Confirm Widget",
        category="General", unit_price=100.0, tax_percentage=10.0, available_quantity=10,
        status="active", description="Test product",
    )
    quota = Quotation(
        quotation_number=f"QTN-BUY-{uid}", customer_id=buyer.id, business_id=seller.id,
        discount=0.0, shipping_charges=0.0, tax_amount=10.0, total_value=110.0,
        validity_date="2026-12-31", status=QuotationStatus.SENT.value,
    )
    db_session.add_all([prod, quota])
    db_session.commit()
    db_session.refresh(prod)
    db_session.refresh(quota)

    qi = QuotationItem(
        quotation_id=quota.id, product_id=prod.id, quantity=1, unit_price=100.0,
        tax_percentage=10.0, subtotal=100.0,
    )
    db_session.add(qi)
    db_session.commit()

    # Buyer side, even when role="business", confirms the order
    res = confirm_order_from_quotation(
        quotation_id=quota.id,
        payload=OrderConfirmInput(delivery_address="2 Buyer Blvd"),
        user=buyer,
        db=db_session,
    )
    assert res["message"] == "Order confirmed"
    assert res["quotation_status"] == QuotationStatus.CONVERTED_TO_ORDER.value

    order = db_session.query(Order).filter(Order.quotation_id == quota.id).first()
    assert order.business_id == seller.id
    assert order.customer_id == buyer.id

    # Buyer cannot re-respond to a converted (terminal) quotation
    from app.routers.quotations import respond_to_quotation
    from app.schemas import QuotationRespond
    with pytest.raises(HTTPException) as exc_info:
        respond_to_quotation(
            quotation_id=quota.id,
            payload=QuotationRespond(action="accept"),
            user=buyer,
            db=db_session,
        )
    assert exc_info.value.status_code == 400

    _cleanup(db_session, order, quota, prod, buyer, seller)


def test_pay_invoice_customer_only(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.routers.invoices import pay_invoice_customer
    from app.models import Invoice

    seller = User(
        user_id=f"pay_s_{uid}", first_name="S", last_name="E", email=f"pay_s_{uid}@t.com",
        mobile_number=f"779{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Seller Co", is_active=True,
    )
    buyer = User(
        user_id=f"pay_b_{uid}", first_name="B", last_name="Y", email=f"pay_b_{uid}@t.com",
        mobile_number=f"779{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="business", business_name="Buyer Inc", is_active=True,
    )
    db_session.add_all([seller, buyer])
    db_session.commit()
    db_session.refresh(seller)
    db_session.refresh(buyer)

    order = Order(
        order_id=f"ORD-PAY-{uid}", tracking_number=f"TRK-PAY-{uid}", customer_id=buyer.id,
        business_id=seller.id, total_amount=500.0, delivery_address="3 Pay Lane", status="confirmed",
    )
    db_session.add(order)
    db_session.flush()

    invoice = Invoice(
        invoice_number=f"INV-PAY-{uid}", order_id=order.id, grand_total=500.0,
        amount_paid=0.0, balance_due=500.0, payment_status="pending",
    )
    db_session.add(invoice)
    db_session.commit()
    db_session.refresh(order)
    db_session.refresh(invoice)

    # Seller (creditor) cannot submit payment on own invoice
    with pytest.raises(HTTPException) as exc_info:
        pay_invoice_customer(
            invoice_id=invoice.id,
            payload={"payment_method": "UPI", "amount": 500.0},
            db=db_session,
            user=seller,
        )
    assert exc_info.value.status_code == 403

    # Buyer (business account) submits payment
    res = pay_invoice_customer(
        invoice_id=invoice.id,
        payload={"payment_method": "UPI", "amount": 500.0},
        db=db_session,
        user=buyer,
    )
    assert res["payment_status"] == "payment_submitted"

    _cleanup(db_session, order, buyer, seller)


def test_order_and_invoice_lists_include_customer_name(db_session):
    uid = uuid.uuid4().hex[:6]
    from app.routers.invoices import list_invoices
    from app.routers.orders import list_orders
    from app.models import Invoice

    seller = User(
        user_id=f"nm_s_{uid}", first_name="Acme", last_name="Co", email=f"nm_s_{uid}@t.com",
        mobile_number=f"780{uid[:5]}1", password_hash=hash_password("Pass123!"),
        role="business", business_name="Acme Co", is_active=True,
    )
    buyer = User(
        user_id=f"nm_b_{uid}", first_name="Carol", last_name="Cust", email=f"nm_b_{uid}@t.com",
        mobile_number=f"780{uid[:5]}2", password_hash=hash_password("Pass123!"),
        role="customer", is_active=True,
    )
    db_session.add_all([seller, buyer])
    db_session.commit()
    db_session.refresh(seller)
    db_session.refresh(buyer)

    order = Order(
        order_id=f"ORD-NM-{uid}", tracking_number=f"TRK-NM-{uid}", customer_id=buyer.id,
        business_id=seller.id, total_amount=100.0, delivery_address="4 Name St", status="confirmed",
    )
    db_session.add(order)
    db_session.flush()

    invoice = Invoice(
        invoice_number=f"INV-NM-{uid}", order_id=order.id, grand_total=100.0,
        amount_paid=0.0, balance_due=100.0, payment_status="pending",
    )
    db_session.add(invoice)
    db_session.commit()
    db_session.refresh(order)
    db_session.refresh(invoice)

    orders = list_orders(db=db_session, user=seller)
    match = next(o for o in orders if o["id"] == order.id)
    assert match["customer_details"]["name"] == "Carol Cust"

    invoices = list_invoices(db=db_session, user=seller)
    inv = next(i for i in invoices if i["id"] == invoice.id)
    assert inv["customer_details"]["name"] == "Carol Cust"

    _cleanup(db_session, order, buyer, seller)