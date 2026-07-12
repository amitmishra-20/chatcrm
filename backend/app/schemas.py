from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr


class RegisterBase(BaseModel):
    user_id: str
    first_name: str
    last_name: str
    mobile_number: str
    email: EmailStr
    password: str


class CustomerRegister(RegisterBase):
    role: Literal["customer"] = "customer"


class BusinessRegister(RegisterBase):
    role: Literal["business"] = "business"
    business_name: str
    gst_number: str | None = None


class LoginInput(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str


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


class ProductIn(BaseModel):
    product_id: str
    name: str
    category: str
    description: str
    image_url: str | None = None
    sku_code: str
    unit_price: float
    tax_percentage: float = 0
    available_quantity: int = 0
    status: str = "active"


class ProductOut(ProductIn):
    model_config = ConfigDict(from_attributes=True)

    id: int
    business_id: int


class ConversationCreate(BaseModel):
    peer_id: int


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    conversation_id: int
    sender_id: int
    receiver_id: int
    content: str
    message_type: str
    created_at: datetime


class QuotationItemIn(BaseModel):
    product_id: int
    quantity: int


class QuotationCreate(BaseModel):
    customer_id: int
    items: list[QuotationItemIn]
    discount: float = 0
    shipping_charges: float = 0
    validity_date: str


class QuotationRespond(BaseModel):
    action: Literal["counter_offer", "accept", "reject", "close", "negotiate", "confirm"]
    negotiation_comment: str | None = None
    proposed_amount: float | None = None


class QuotationNegotiateInput(BaseModel):
    proposed_amount: float
    comment: str | None = None


class QuotationFinalizeInput(BaseModel):
    negotiation_id: int


class OrderConfirmInput(BaseModel):
    delivery_address: str | None = None


class ProfileUpdateInput(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    mobile_number: str | None = None
    default_address: str | None = None
    gst_number: str | None = None
    profile_photo_url: str | None = None
    company_logo_url: str | None = None
    business_name: str | None = None
    owner_name: str | None = None
    business_address: str | None = None
    contact_details: str | None = None
    bank_details: str | None = None


class OrderStatusUpdate(BaseModel):
    status: str


class ForgotPasswordInput(BaseModel):
    user_id_or_email: str


class ResetPasswordInput(BaseModel):
    user_id_or_email: str
    otp: str
    new_password: str
