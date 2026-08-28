# 🗄️ ChatCRM Database Schema Reference

> **Auto-generated and Synchronized**: `2026-08-28 18:53:35 UTC`  
> This document reflects the exact SQLAlchemy models defined in `backend/app/models.py`.

---

## 📋 Enumerations (Enums)

### `UserRole`
| Name | Value |
| :--- | :--- |
| `CUSTOMER` | `"customer"` |
| `BUSINESS` | `"business"` |
| `ADMIN` | `"admin"` |
| `SUPER_ADMIN` | `"super_admin"` |

### `QuotationStatus`
| Name | Value |
| :--- | :--- |
| `DRAFT` | `"draft"` |
| `SENT` | `"sent"` |
| `VIEWED` | `"viewed"` |
| `NEGOTIATING` | `"negotiating"` |
| `COUNTER_OFFER` | `"counter_offer"` |
| `ACCEPTED` | `"accepted"` |
| `REJECTED` | `"rejected"` |
| `EXPIRED` | `"expired"` |
| `CONVERTED_TO_ORDER` | `"converted_to_order"` |
| `CLOSED` | `"closed"` |

### `OrderStatus`
| Name | Value |
| :--- | :--- |
| `QUOTATION_GENERATED` | `"quotation_generated"` |
| `UNDER_NEGOTIATION` | `"under_negotiation"` |
| `CONFIRMED` | `"confirmed"` |
| `IN_PROCESS` | `"in_process"` |
| `SHIPPED` | `"shipped"` |
| `DELIVERED` | `"delivered"` |
| `CANCELLED` | `"cancelled"` |

---

## 📊 Tables & Entity Relationships

### 🏷️ Table: `users` (Model: `User`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`user_id`** | `Mapped[str]` | `String(64), unique=True, index=True` |
| **`first_name`** | `Mapped[str]` | `String(100` |
| **`last_name`** | `Mapped[str]` | `String(100` |
| **`mobile_number`** | `Mapped[str]` | `String(30` |
| **`email`** | `Mapped[str]` | `String(255), unique=True, index=True` |
| **`address`** | `Mapped[str]` | `Text, default=''` |
| **`default_address`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`password_hash`** | `Mapped[str]` | `String(255` |
| **`role`** | `Mapped[str]` | `String(20), default=UserRole.CUSTOMER.value` |
| **`permissions`** | `Mapped[str | None]` | `Text, nullable=True, default=''` |
| **`business_name`** | `Mapped[str | None]` | `String(255), nullable=True` |
| **`gst_number`** | `Mapped[str | None]` | `String(64), nullable=True` |
| **`profile_photo_url`** | `Mapped[str | None]` | `String(300), nullable=True` |
| **`company_logo_url`** | `Mapped[str | None]` | `String(300), nullable=True` |
| **`owner_name`** | `Mapped[str | None]` | `String(255), nullable=True` |
| **`business_address`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`contact_details`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`bank_details`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`whatsapp_number`** | `Mapped[str | None]` | `String(50), nullable=True` |
| **`social_platform_info`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`invoice_footer`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`is_active`** | `Mapped[bool]` | `Boolean, default=True` |
| **`failed_login_attempts`** | `Mapped[int]` | `Integer, default=0, nullable=False` |
| **`lockout_until`** | `Mapped[datetime | None]` | `DateTime, nullable=True` |
| **`is_email_verified`** | `Mapped[bool]` | `Boolean, default=False, nullable=False` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `products` (Model: `Product`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`product_id`** | `Mapped[str]` | `String(64), unique=True, index=True` |
| **`business_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`name`** | `Mapped[str]` | `String(255` |
| **`category`** | `Mapped[str]` | `String(100` |
| **`subcategory`** | `Mapped[str | None]` | `String(100), nullable=True` |
| **`description`** | `Mapped[str]` | `Text` |
| **`image_url`** | `Mapped[str | None]` | `String(300), nullable=True` |
| **`image_gallery`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`sku_code`** | `Mapped[str]` | `String(80` |
| **`barcode`** | `Mapped[str | None]` | `String(80), nullable=True` |
| **`unit_price`** | `Mapped[float]` | `Float` |
| **`tax_percentage`** | `Mapped[float]` | `Float, default=0` |
| **`available_quantity`** | `Mapped[int]` | `Integer, default=0` |
| **`low_stock_threshold`** | `Mapped[int]` | `Integer, default=5` |
| **`variants`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`status`** | `Mapped[str]` | `String(16), default='active'` |

**Relationships:**
- `business`: `relationship('User')`

---

### 🏷️ Table: `conversations` (Model: `Conversation`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`participant_1_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`participant_2_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `messages` (Model: `Message`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`conversation_id`** | `Mapped[int]` | `ForeignKey('conversations.id'), index=True` |
| **`sender_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`receiver_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`message_type`** | `Mapped[str]` | `String(40), default='text'` |
| **`content`** | `Mapped[str]` | `Text` |
| **`file_url`** | `Mapped[str | None]` | `String(300), nullable=True` |
| **`status`** | `Mapped[str]` | `String(20), default='sent'` |
| **`delivered_at`** | `Mapped[datetime | None]` | `DateTime, nullable=True` |
| **`read_at`** | `Mapped[datetime | None]` | `DateTime, nullable=True` |
| **`is_deleted`** | `Mapped[bool]` | `Boolean, default=False, nullable=False` |
| **`deleted_content`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `quotations` (Model: `Quotation`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`quotation_number`** | `Mapped[str]` | `String(64), unique=True, index=True` |
| **`customer_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`business_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`status`** | `Mapped[str]` | `String(30), default=QuotationStatus.DRAFT.value` |
| **`discount`** | `Mapped[float]` | `Float, default=0` |
| **`tax_amount`** | `Mapped[float]` | `Float, default=0` |
| **`shipping_charges`** | `Mapped[float]` | `Float, default=0` |
| **`total_value`** | `Mapped[float]` | `Float, default=0` |
| **`validity_date`** | `Mapped[str]` | `String(20` |
| **`negotiation_comment`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `quotation_items` (Model: `QuotationItem`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`quotation_id`** | `Mapped[int]` | `ForeignKey('quotations.id'), index=True` |
| **`product_id`** | `Mapped[int]` | `ForeignKey('products.id'), index=True` |
| **`quantity`** | `Mapped[int]` | `Integer` |
| **`unit_price`** | `Mapped[float]` | `Float` |
| **`tax_percentage`** | `Mapped[float]` | `Float, default=0` |
| **`subtotal`** | `Mapped[float]` | `Float` |

---

### 🏷️ Table: `quotation_negotiations` (Model: `QuotationNegotiation`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`quotation_id`** | `Mapped[int]` | `ForeignKey('quotations.id'), index=True` |
| **`sender_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`sender_role`** | `Mapped[str]` | `String(20` |
| **`proposed_amount`** | `Mapped[float]` | `Float` |
| **`comment`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `orders` (Model: `Order`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`order_id`** | `Mapped[str]` | `String(64), unique=True, index=True` |
| **`tracking_number`** | `Mapped[str]` | `String(64), unique=True, index=True` |
| **`quotation_id`** | `Mapped[int | None]` | `ForeignKey('quotations.id'), nullable=True, unique=True` |
| **`customer_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`business_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`total_amount`** | `Mapped[float]` | `Float` |
| **`delivery_address`** | `Mapped[str]` | `Text` |
| **`status`** | `Mapped[str]` | `String(30), default=OrderStatus.CONFIRMED.value` |
| **`invoice_number`** | `Mapped[str | None]` | `String(64), nullable=True` |
| **`order_date`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `invoices` (Model: `Invoice`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`invoice_number`** | `Mapped[str]` | `String(64), unique=True, index=True` |
| **`order_id`** | `Mapped[int]` | `ForeignKey('orders.id'), unique=True, index=True` |
| **`payment_status`** | `Mapped[str]` | `String(30), default='pending'` |
| **`grand_total`** | `Mapped[float]` | `Float` |
| **`amount_paid`** | `Mapped[float]` | `Float, default=0` |
| **`balance_due`** | `Mapped[float]` | `Float, default=0` |
| **`pdf_path`** | `Mapped[str | None]` | `String(400), nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `notifications` (Model: `Notification`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`user_id`** | `Mapped[int]` | `ForeignKey('users.id'), index=True` |
| **`title`** | `Mapped[str]` | `String(200` |
| **`message`** | `Mapped[str]` | `Text` |
| **`is_read`** | `Mapped[bool]` | `Boolean, default=False` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `user_sessions` (Model: `UserSession`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[str]` | `String(36), primary_key=True, index=True` |
| **`user_id`** | `Mapped[int]` | `ForeignKey('users.id', ondelete='CASCADE'), index=True` |
| **`refresh_token_hash`** | `Mapped[str]` | `String(255), index=True` |
| **`user_agent`** | `Mapped[str | None]` | `String(500), nullable=True` |
| **`ip_address`** | `Mapped[str | None]` | `String(100), nullable=True` |
| **`is_active`** | `Mapped[bool]` | `Boolean, default=True, nullable=False` |
| **`expires_at`** | `Mapped[datetime]` | `DateTime, nullable=False` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |
| **`updated_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `user_otps` (Model: `UserOTP`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`user_id`** | `Mapped[int]` | `ForeignKey('users.id', ondelete='CASCADE'), index=True` |
| **`otp_hash`** | `Mapped[str]` | `String(255), nullable=False` |
| **`purpose`** | `Mapped[str]` | `String(50), nullable=False` |
| **`attempts`** | `Mapped[int]` | `Integer, default=0, nullable=False` |
| **`is_used`** | `Mapped[bool]` | `Boolean, default=False, nullable=False` |
| **`expires_at`** | `Mapped[datetime]` | `DateTime, nullable=False` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `email_otps` (Model: `EmailOTP`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`email`** | `Mapped[str]` | `String(255), index=True, nullable=False` |
| **`otp_hash`** | `Mapped[str]` | `String(255), nullable=False` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow, nullable=False` |
| **`expires_at`** | `Mapped[datetime]` | `DateTime, nullable=False` |
| **`attempts`** | `Mapped[int]` | `Integer, default=0, nullable=False` |
| **`verified`** | `Mapped[bool]` | `Boolean, default=False, nullable=False` |

---

### 🏷️ Table: `rate_limit_hits` (Model: `RateLimitHit`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`key`** | `Mapped[str]` | `String(255), index=True` |
| **`timestamp`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow, index=True` |

---

### 🏷️ Table: `activity_logs` (Model: `ActivityLog`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`user_id`** | `Mapped[int | None]` | `ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True` |
| **`user_email`** | `Mapped[str | None]` | `String(255), nullable=True` |
| **`action`** | `Mapped[str]` | `String(255` |
| **`details`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`ip_address`** | `Mapped[str | None]` | `String(100), nullable=True` |
| **`user_agent`** | `Mapped[str | None]` | `String(500), nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

---

### 🏷️ Table: `push_subscriptions` (Model: `PushSubscription`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`user_id`** | `Mapped[int]` | `ForeignKey('users.id', ondelete='CASCADE'), index=True` |
| **`endpoint`** | `Mapped[str]` | `Text, unique=True, index=True` |
| **`p256dh`** | `Mapped[str]` | `Text` |
| **`auth`** | `Mapped[str]` | `Text` |
| **`user_agent`** | `Mapped[str | None]` | `String(500), nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |
| **`updated_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow, onupdate=datetime.utcnow` |

**Relationships:**
- `user`: `relationship('User')`

---

### 🏷️ Table: `pending_push_notifications` (Model: `PendingPushNotification`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`user_id`** | `Mapped[int]` | `ForeignKey('users.id', ondelete='CASCADE'), index=True` |
| **`subscription_id`** | `Mapped[int | None]` | `ForeignKey('push_subscriptions.id', ondelete='CASCADE'), nullable=True, index=True` |
| **`payload_json`** | `Mapped[str]` | `Text` |
| **`status`** | `Mapped[str]` | `String(20), default='pending', index=True` |
| **`attempts`** | `Mapped[int]` | `Integer, default=0` |
| **`last_error`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |
| **`updated_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow, onupdate=datetime.utcnow` |

---

### 🏷️ Table: `stock_adjustment_logs` (Model: `StockAdjustmentLog`)

| Column Name | Type / Annotation | Details & Constraints |
| :--- | :--- | :--- |
| **`id`** | `Mapped[int]` | `Integer, primary_key=True, index=True` |
| **`product_id`** | `Mapped[int]` | `ForeignKey('products.id', ondelete='CASCADE'), index=True` |
| **`user_id`** | `Mapped[int]` | `ForeignKey('users.id', ondelete='CASCADE'), index=True` |
| **`adjustment_type`** | `Mapped[str]` | `String(50` |
| **`quantity_changed`** | `Mapped[int]` | `Integer` |
| **`previous_quantity`** | `Mapped[int]` | `Integer` |
| **`new_quantity`** | `Mapped[int]` | `Integer` |
| **`reason`** | `Mapped[str | None]` | `Text, nullable=True` |
| **`created_at`** | `Mapped[datetime]` | `DateTime, default=datetime.utcnow` |

**Relationships:**
- `product`: `relationship('Product')`

---
