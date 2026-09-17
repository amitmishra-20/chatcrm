from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import ExchangeRate, User
from app.schemas import RateUpdateIn
from app.services import SUPPORTED_CURRENCIES, ensure_default_rates, fetch_live_rates

router = APIRouter(prefix="/exchange-rates", tags=["exchange-rates"])

ADMIN_ROLES = {"admin", "super_admin", "database_manager", "user_manager", "sales_manager", "product_manager", "finance_manager", "readonly_admin"}


def _require_admin(user: User) -> None:
    if user.role not in ADMIN_ROLES:
        raise HTTPException(status_code=403, detail="Access denied")


def _rate_dict(row: ExchangeRate) -> dict:
    return {
        "currency_code": row.currency_code,
        "rate_to_inr": row.rate_to_inr,
        "updated_at": row.updated_at,
    }


@router.get("")
@router.get("/", include_in_schema=False)
def list_exchange_rates(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ensure_default_rates(db)
    rows = db.query(ExchangeRate).filter(ExchangeRate.currency_code.in_(SUPPORTED_CURRENCIES)).order_by(ExchangeRate.currency_code).all()
    return [_rate_dict(row) for row in rows]


@router.put("/{currency_code}")
def update_exchange_rate(
    currency_code: str,
    payload: RateUpdateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_admin(user)
    code = currency_code.strip().upper()
    if code not in SUPPORTED_CURRENCIES:
        raise HTTPException(status_code=400, detail=f"Unsupported currency: {code}")
    ensure_default_rates(db)
    row = db.query(ExchangeRate).filter(ExchangeRate.currency_code == code).first()
    if not row:
        row = ExchangeRate(currency_code=code, rate_to_inr=payload.rate_to_inr)
        db.add(row)
    else:
        row.rate_to_inr = payload.rate_to_inr
    row.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(row)
    return _rate_dict(row)


@router.post("/refresh")
def refresh_exchange_rates(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_admin(user)
    ensure_default_rates(db)
    newest = db.query(ExchangeRate).order_by(ExchangeRate.updated_at.desc()).first()
    if newest and newest.updated_at and (datetime.utcnow() - newest.updated_at.replace(tzinfo=None)) < timedelta(hours=24):
        return {"refreshed": False, "message": "Rates refreshed within the last 24 hours; skipping."}

    live = fetch_live_rates()
    if not live:
        raise HTTPException(status_code=502, detail="Live rate source unavailable; stored rates unchanged")

    for code, rate in live.items():
        row = db.query(ExchangeRate).filter(ExchangeRate.currency_code == code).first()
        now = datetime.utcnow()
        if row:
            row.rate_to_inr = rate
            row.updated_at = now
        else:
            db.add(ExchangeRate(currency_code=code, rate_to_inr=rate, updated_at=now))
    db.commit()
    return {"refreshed": True, "message": "Rates refreshed and snapshot stored."}