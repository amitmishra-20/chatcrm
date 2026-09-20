import re
from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

# Reusable validators
def check_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long")
    if len(password) > 64:
        raise ValueError("Password must be at most 64 characters long")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Password must contain at least one uppercase letter")
    if not re.search(r"[a-z]", password):
        raise ValueError("Password must contain at least one lowercase letter")
    if not re.search(r"\d", password):
        raise ValueError("Password must contain at least one digit")
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>_+\-\[\]]", password):
        raise ValueError("Password must contain at least one special character")
    return password

def check_gst_format(gst: str | None) -> str | None:
    if not gst:
        return None
    cleaned = gst.strip().upper()
    if not cleaned:
        return None
    # Indian GST: 2 digits state code, 10 digit PAN, 1 entity code, 1 check digit Z, 1 check sum
    pattern = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$"
    if not re.match(pattern, cleaned):
        raise ValueError("Invalid GST number format")
    return cleaned

def check_mobile_format(mobile: str) -> str:
    cleaned = mobile.strip()
    if not re.match(r"^\+?[0-9\s\-()]{8,30}$", cleaned):
        raise ValueError("Invalid mobile number format. Must be between 8 and 30 characters.")
    return cleaned

class UserRegister(BaseModel):
    user_id: str = Field(..., min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9_\-\.]+$")
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    mobile_number: str = Field(..., min_length=8, max_length=30)
    email: EmailStr = Field(..., max_length=255)
    password: str = Field(..., min_length=8, max_length=64)
    role: str = Field(..., pattern="^(customer|business)$")
    business_name: str | None = Field(None, max_length=255)
    gst_number: str | None = Field(None, max_length=64)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return check_password_strength(v)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        return check_mobile_format(v)

    @field_validator("user_id")
    @classmethod
    def validate_user_id(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("user_id cannot be blank")
        return cleaned

    @field_validator("gst_number")
    @classmethod
    def validate_gst(cls, v: str | None) -> str | None:
        return check_gst_format(v)

    @model_validator(mode="after")
    def validate_business_fields(self) -> 'UserRegister':
        if self.role == "business" and not self.business_name:
            raise ValueError("business_name is required for business role")
        return self


class RegisterInitiateResponse(BaseModel):
    status: str = "otp_sent"
    email: str
    message: str
    dev_otp: str | None = None


class VerifyEmailInput(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)
    user_id: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    mobile_number: str | None = None
    password: str | None = None
    role: str | None = None
    business_name: str | None = None
    gst_number: str | None = None


class ResendVerificationInput(BaseModel):
    email: EmailStr


class LoginInput(BaseModel):
    username: str = Field(..., max_length=255)
    password: str = Field(..., max_length=128)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    refresh_token: str | None = None

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: str
    first_name: str
    last_name: str
    mobile_number: str
    email: str
    role: str
    business_name: str | None = None
    gst_number: str | None = None
    default_address: str | None = None
    profile_photo_url: str | None = None
    company_logo_url: str | None = None
    owner_name: str | None = None
    business_address: str | None = None
    contact_details: str | None = None
    bank_details: str | None = None
    whatsapp_number: str | None = None
    social_platform_info: str | None = None
    invoice_footer: str | None = None
    currency: str = "INR"

class ProductIn(BaseModel):
    product_id: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=255)
    category: str = Field(..., min_length=1, max_length=100)
    subcategory: str | None = Field(None, max_length=100)
    description: str = Field(..., max_length=2000)
    image_url: str | None = Field(None, max_length=300)
    image_gallery: str | None = Field(None)
    sku_code: str = Field(..., min_length=1, max_length=80)
    barcode: str | None = Field(None, max_length=80)
    unit_price: float = Field(..., ge=0.0)
    tax_percentage: float = Field(0.0, ge=0.0, le=100.0)
    available_quantity: int = Field(0, ge=0)
    low_stock_threshold: int = Field(5, ge=0)
    variants: str | None = Field(None)
    status: str = Field("active", max_length=16)

class ProductOut(ProductIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int
    currency: str = "INR"

class StockAdjustInput(BaseModel):
    quantity_changed: int
    adjustment_type: str  # "restock", "sold", "returned", "damaged", "audit_correction", "manual_update"
    reason: str | None = None

class ConversationCreate(BaseModel):
    peer_id: int = Field(..., gt=0)

class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    conversation_id: int
    sender_id: int
    receiver_id: int
    content: str
    message_type: str
    status: str = "sent"
    delivered_at: datetime | None = None
    read_at: datetime | None = None
    created_at: datetime

class QuotationItemIn(BaseModel):
    product_id: int = Field(..., gt=0)
    quantity: int = Field(..., ge=1)
    tax_percentage: float | None = Field(None, ge=0.0, le=100.0)

class QuotationCreate(BaseModel):
    customer_id: int | None = Field(None, gt=0)
    external_customer_name: str | None = Field(None, max_length=100)
    external_customer_mobile: str | None = Field(None, max_length=30)
    items: list[QuotationItemIn]
    discount: float = Field(0.0, ge=0.0)
    shipping_charges: float = Field(0.0, ge=0.0)
    tax_percentage: float | None = Field(None, ge=0.0, le=100.0)
    validity_date: str = Field(..., max_length=20)

class QuotationRespond(BaseModel):
    action: Literal["counter_offer", "accept", "reject", "close", "negotiate", "confirm"]
    negotiation_comment: str | None = Field(None, max_length=1000)
    proposed_amount: float | None = Field(None, ge=0.0)

class QuotationNegotiateInput(BaseModel):
    proposed_amount: float = Field(..., ge=0.0)
    comment: str | None = Field(None, max_length=1000)

class QuotationFinalizeInput(BaseModel):
    negotiation_id: int = Field(..., gt=0)

class OrderConfirmInput(BaseModel):
    delivery_address: str | None = Field(None, max_length=1000)


class RateUpdateIn(BaseModel):
    rate_to_inr: float = Field(..., gt=0)

class ProfileUpdateInput(BaseModel):
    first_name: str | None = Field(None, min_length=1, max_length=100)
    last_name: str | None = Field(None, min_length=1, max_length=100)
    mobile_number: str | None = Field(None, min_length=8, max_length=30)
    default_address: str | None = Field(None, max_length=1000)
    gst_number: str | None = Field(None, max_length=64)
    profile_photo_url: str | None = Field(None, max_length=300)
    company_logo_url: str | None = Field(None, max_length=300)
    business_name: str | None = Field(None, min_length=1, max_length=255)
    owner_name: str | None = Field(None, max_length=255)
    business_address: str | None = Field(None, max_length=1000)
    contact_details: str | None = Field(None, max_length=1000)
    bank_details: str | None = Field(None, max_length=1000)
    address: str | None = Field(None, max_length=5000)
    whatsapp_number: str | None = Field(None, max_length=50)
    social_platform_info: str | None = Field(None, max_length=1000)
    invoice_footer: str | None = Field(None, max_length=2000)
    currency: str | None = Field(None, max_length=8)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str | None) -> str | None:
        if not v:
            return None
        v = v.strip().upper()
        if v not in {"INR", "USD", "EUR", "GBP", "AED", "SAR", "AUD", "CAD", "SGD", "JPY", "CHF", "MYR", "CNY"}:
            raise ValueError(f"Unsupported currency: {v}")
        return v

    @field_validator("gst_number")
    @classmethod
    def validate_gst(cls, v: str | None) -> str | None:
        return check_gst_format(v)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return check_mobile_format(v)

class OrderStatusUpdate(BaseModel):
    status: str = Field(..., max_length=30)

class DirectOrderItemIn(BaseModel):
    product_id: int = Field(..., gt=0)
    quantity: int = Field(..., ge=1)
    unit_price: float | None = Field(None, ge=0.0)

class DirectOrderCreateInput(BaseModel):
    customer_id: int | None = Field(None, gt=0)
    external_customer_name: str | None = Field(None, max_length=100)
    external_customer_mobile: str | None = Field(None, max_length=30)
    delivery_address: str = Field(..., min_length=1, max_length=1000)
    items: list[DirectOrderItemIn]
    discount: float = Field(0.0, ge=0.0)
    shipping_charges: float = Field(0.0, ge=0.0)

class ForgotPasswordInput(BaseModel):
    user_id_or_email: str = Field(..., max_length=255)

class ResetPasswordInput(BaseModel):
    user_id_or_email: str = Field(..., max_length=255)
    otp: str = Field(..., min_length=4, max_length=10)
    new_password: str = Field(..., min_length=8, max_length=64)

    @field_validator("new_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return check_password_strength(v)
