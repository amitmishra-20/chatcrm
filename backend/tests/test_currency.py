import uuid
from datetime import datetime, timedelta
from unittest.mock import patch

import pytest

from app.database import Base, engine, SessionLocal, ensure_sqlite_schema
from app.models import ExchangeRate, Invoice, Order, Product, Quotation, QuotationItem, User
from app.security import hash_password


@pytest.fixture(scope="module")
def db_session():
    ensure_sqlite_schema()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _user(db, role="customer", currency="INR", first="F", last="L"):
    uid = uuid.uuid4().hex[:6]
    u = User(
        user_id=f"cur_{role[:2]}_{uid}", first_name=first, last_name=last,
        email=f"cur_{role[:2]}_{uid}@t.com", mobile_number=f"787{uid[:5]}1",
        password_hash=hash_password("Pass123!"), role=role, currency=currency,
        is_active=True, business_name="Seller Co" if role == "business" else None,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


def _cleanup(db, *rows):
    from app.models import Notification, StockAdjustmentLog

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


def _clear_rates(db):
    db.query(ExchangeRate).delete()
    db.commit()


def test_profile_currency_roundtrip(db_session):
    from app.routers.profile import get_my_profile, update_my_profile
    from app.schemas import ProfileUpdateInput, UserOut

    u = _user(db_session, role="customer")
    update_my_profile(payload=ProfileUpdateInput(currency="USD"), db=db_session, user=u)
    assert u.currency == "USD"
    assert get_my_profile(user=u)["currency"] == "USD"
    # /auth/me exposes it through UserOut
    assert UserOut.model_validate(u).currency == "USD"

    _cleanup(db_session, u)


def test_profile_currency_rejects_unsupported_code(db_session):
    from app.routers.profile import update_my_profile
    from app.schemas import ProfileUpdateInput

    u = _user(db_session, role="customer")
    with pytest.raises(Exception):
        update_my_profile(payload=ProfileUpdateInput(currency="BTC"), db=db_session, user=u)
    assert u.currency != "BTC"

    _cleanup(db_session, u)


def test_exchange_rates_seeded_and_updatable(db_session):
    from app.routers.exchange_rates import list_exchange_rates, update_exchange_rate
    from app.schemas import RateUpdateIn

    _clear_rates(db_session)
    admin = _user(db_session, role="admin")

    rates = list_exchange_rates(db=db_session, user=admin)
    by_code = {r["currency_code"]: r["rate_to_inr"] for r in rates}
    assert by_code["INR"] == 1.0
    assert "USD" in by_code
    assert "EUR" in by_code

    update_exchange_rate(currency_code="USD", payload=RateUpdateIn(rate_to_inr=88.5), db=db_session, user=admin)
    rates = list_exchange_rates(db=db_session, user=admin)
    assert next(r for r in rates if r["currency_code"] == "USD")["rate_to_inr"] == 88.5

    _cleanup(db_session, admin)


def test_exchange_rate_update_requires_admin(db_session):
    from app.routers.exchange_rates import update_exchange_rate
    from app.schemas import RateUpdateIn
    from fastapi import HTTPException

    _clear_rates(db_session)
    biz = _user(db_session, role="business")
    with pytest.raises(HTTPException) as exc_info:
        update_exchange_rate(currency_code="USD", payload=RateUpdateIn(rate_to_inr=85.0), db=db_session, user=biz)
    assert exc_info.value.status_code == 403

    _cleanup(db_session, biz)


def test_convert_inr_pivot_math(db_session):
    from app.routers.exchange_rates import list_exchange_rates
    from app.services import convert_amount, get_rate_to_inr

    _clear_rates(db_session)
    admin = _user(db_session, role="admin")
    list_exchange_rates(db=db_session, user=admin)  # seeds defaults

    assert get_rate_to_inr(db_session, "INR") == 1.0
    usd_rate = get_rate_to_inr(db_session, "USD")
    assert usd_rate > 0

    # INR -> USD
    assert convert_amount(db_session, 100, "INR", "USD") == round(100 / usd_rate, 2)
    # USD -> INR
    assert convert_amount(db_session, 1, "USD", "INR") == round(usd_rate, 2)
    # cross-currency through INR pivot
    eur_rate = get_rate_to_inr(db_session, "EUR")
    assert convert_amount(db_session, 1, "USD", "EUR") == round(usd_rate / eur_rate, 2)
    # unknown currency falls back to 1:1
    assert convert_amount(db_session, 100, "INR", "XYZ") == 100

    _cleanup(db_session, admin)


def test_refresh_rates_throttled_once_per_day(db_session):
    from app.routers.exchange_rates import list_exchange_rates, refresh_exchange_rates

    _clear_rates(db_session)
    admin = _user(db_session, role="admin")
    list_exchange_rates(db=db_session, user=admin)

    # Freshly seeded -> refresh is throttled and must not hit the live API
    with patch("app.routers.exchange_rates.fetch_live_rates", return_value={"USD": 90.0}) as mock:
        res = refresh_exchange_rates(db=db_session, user=admin)
        assert res["refreshed"] is False
        mock.assert_not_called()

    # Stale rates (> 24h old) -> refresh runs and stores the snapshot
    stale = datetime.utcnow() - timedelta(days=2)
    db_session.query(ExchangeRate).update({ExchangeRate.updated_at: stale})
    db_session.commit()
    with patch("app.routers.exchange_rates.fetch_live_rates", return_value={"USD": 90.0}) as mock:
        res = refresh_exchange_rates(db=db_session, user=admin)
        assert res["refreshed"] is True
        mock.assert_called_once()
    rates = list_exchange_rates(db=db_session, user=admin)
    assert next(r for r in rates if r["currency_code"] == "USD")["rate_to_inr"] == 90.0

    _cleanup(db_session, admin)


def test_direct_order_documents_stored_in_inr(db_session):
    from app.routers.orders import create_direct_order, list_orders
    from app.schemas import DirectOrderCreateInput, DirectOrderItemIn

    seller = _user(db_session, role="business", currency="USD")
    buyer = _user(db_session, role="customer")
    uid = uuid.uuid4().hex[:6]

    product = Product(
        product_id=f"CUR-O-{uid}", sku_code=f"SKU-CO-{uid}", business_id=seller.id,
        name="USD Order Widget", category="General", unit_price=100.0, tax_percentage=10.0,
        available_quantity=10, status="active", description="Test product", currency="INR",
    )
    db_session.add(product)
    db_session.commit()
    db_session.refresh(product)

    res = create_direct_order(
        payload=DirectOrderCreateInput(
            customer_id=buyer.id, delivery_address="1 USD St",
            items=[DirectOrderItemIn(product_id=product.id, quantity=1, unit_price=None)],
        ),
        db=db_session,
        user=seller,
    )
    order = db_session.query(Order).get(res["order_id"])
    assert order.currency == "INR"
    invoice = db_session.query(Invoice).filter(Invoice.order_id == order.id).first()
    assert invoice.currency == "INR"
    assert order.quotation_id and db_session.query(Quotation).get(order.quotation_id).currency == "INR"

    listed = list_orders(db=db_session, user=seller)
    ser = next(o for o in listed if o["id"] == order.id)
    assert ser["currency"] == "INR"

    _cleanup(db_session, order, product, buyer, seller)


def test_order_from_quotation_stored_in_inr(db_session):
    from app.routers.quotations import confirm_order_from_quotation
    from app.schemas import OrderConfirmInput

    seller = _user(db_session, role="business", currency="INR")
    buyer = _user(db_session, role="business", currency="EUR")
    uid = uuid.uuid4().hex[:6]

    product = Product(
        product_id=f"CUR-Q-{uid}", sku_code=f"SKU-CQ-{uid}", business_id=seller.id,
        name="Euro Quote Widget", category="General", unit_price=10.0, tax_percentage=10.0,
        available_quantity=10, status="active", description="Test product", currency="INR",
    )
    quota = Quotation(
        quotation_number=f"QTN-CUR-{uid}", customer_id=buyer.id, business_id=seller.id,
        discount=0.0, shipping_charges=0.0, tax_amount=1.0, total_value=11.0,
        validity_date="2026-12-31", status="sent", currency="EUR",
    )
    db_session.add_all([product, quota])
    db_session.commit()
    db_session.refresh(product)
    db_session.refresh(quota)
    qi = QuotationItem(
        quotation_id=quota.id, product_id=product.id, quantity=1, unit_price=10.0,
        tax_percentage=10.0, subtotal=10.0,
    )
    db_session.add(qi)
    db_session.commit()

    confirm_order_from_quotation(
        quotation_id=quota.id,
        payload=OrderConfirmInput(delivery_address="1 EUR Str"),
        user=buyer,
        db=db_session,
    )
    order = db_session.query(Order).filter(Order.quotation_id == quota.id).first()
    assert order.currency == "INR"

    _cleanup(db_session, order, quota, product, buyer, seller)


def test_product_always_stored_in_inr(db_session):
    from app.routers.products import add_product
    from app.schemas import ProductIn

    biz = _user(db_session, role="business", currency="USD")
    product = add_product(
        payload=ProductIn(
            product_id=f"P-INR-{uuid.uuid4().hex[:6].upper()}",
            name="Widget",
            category="General",
            description="",
            sku_code=f"SKU-INR-{uuid.uuid4().hex[:4].upper()}",
            unit_price=10.0,  # typed as $10
        ),
        user=biz,
        db=db_session,
    )
    assert product.unit_price == 10.0
    assert product.currency == "INR"

    _cleanup(db_session, product, biz)


def test_pdf_currency_factor_converts_only_on_mismatch(db_session):
    from app.services import _pdf_currency, ensure_default_rates

    ensure_default_rates(db_session)
    usd = db_session.query(ExchangeRate).filter(ExchangeRate.currency_code == "USD").first()
    assert usd is not None

    doc = Invoice(
        invoice_number="INV-PDF-CUR", order_id=0, grand_total=100.0,
        amount_paid=0.0, balance_due=100.0, payment_status="pending", currency="INR",
    )

    _, same_code, same_factor = _pdf_currency(doc, db_session, "INR")
    assert same_code == "INR" and same_factor == 1.0

    _, code, factor = _pdf_currency(doc, db_session, "USD")
    assert code == "USD"
    assert factor == round(1.0 / usd.rate_to_inr, 2)

    # no db / no viewer -> document currency, no conversion
    _, code, factor = _pdf_currency(doc, None, None)
    assert code == "INR" and factor == 1.0