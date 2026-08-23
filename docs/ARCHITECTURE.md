# 🏗️ ChatCRM System Architecture & Technical Design

> **Document Scope**: Complete high-level and component-level architecture, data flows, state machines, and security models of ChatCRM.

---

## 1. Executive System Overview

ChatCRM unifies conversational commerce, dynamic quotations, order management, PDF invoice generation, real-time WebSockets, and database operations into a single full-stack platform.

```mermaid
graph TD
    User([End User / Customer / Business / SuperAdmin])
    
    subgraph Frontend ["Frontend Layer (Next.js 16 / React 19 / TypeScript)"]
        UI[Glassmorphic UI Components]
        Providers[Context Providers: Auth, Theme, Socket]
        Hooks[Custom Hooks: useChat, useQuotations, useWebSocket]
        ApiClient[Axios Client with JWT Interceptors]
    end

    subgraph Backend ["Backend Layer (FastAPI / Python 3.12+)"]
        MW[Middleware: CORS, Rate Limiting, Security Headers]
        Routers[11 API Routers: auth, chat, quotations, orders, etc.]
        WSServer[WebSocket Connection Manager]
        Services[Services: PDF Gen, Email OTP, WebPush VAPID]
        ORM[SQLAlchemy 2.0 ORM]
    end

    subgraph StorageAndDB ["Data & External Services"]
        PG[(PostgreSQL 16 Database)]
        SQLite[(SQLite Local Fallback)]
        FS[Local Storage / Invoices & Uploads]
        SMTP[Hostinger / SMTP Mailer]
        VAPID[Browser Web Push Notification Service]
    end

    User <-->|HTTPS REST| UI
    User <-->|WSS Real-time| UI
    UI --> Hooks --> ApiClient --> MW --> Routers --> ORM --> PG
    Hooks --> WSServer --> ORM
    Routers --> Services
    Services --> FS
    Services --> SMTP
    Services --> VAPID
```

---

## 2. Authentication & Authorization (RBAC)

### 2.1 Role Hierarchy
ChatCRM enforces Role-Based Access Control (RBAC) across 4 distinct user tiers:

1. **`super_admin`**: Full system permissions, PostgreSQL Database Explorer, System Logs, user management, and configuration.
2. **`admin`**: System administrator, viewing reports, moderating users, handling escalated orders.
3. **`business`**: Vendors/businesses who list products, initiate/negotiate quotations, fulfill orders, and issue invoices.
4. **`customer`**: End clients who browse products, chat with businesses, receive quotations, place orders, and pay invoices.

### 2.2 JWT Authentication Flow & Token Lifecycle
- **Access Tokens**: Short-lived (60 minutes) HS256 JWT containing `sub` (user email), `user_id`, `role`, and `permissions`.
- **Refresh Tokens**: Long-lived (7 days) cryptographically random hashes stored in the `user_sessions` database table.
- **Account Protection**:
  - Max 5 failed login attempts before a 15-minute temporary lockout (`lockout_until`).
  - Bcrypt password hashing with high work factor.
  - Optional Email OTP verification for password resets.

---

## 3. Real-Time Chat & WebSocket Architecture

The real-time chat replicates the modern WhatsApp experience using persistent WebSocket connections (`/ws/chat/{user_id}`).

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Customer (User A)
    participant WS as FastAPI WebSocket Manager
    participant DB as PostgreSQL Database
    actor Business as Business (User B)

    Customer->>WS: Connect WSS /ws/chat/{user_a} (Auth JWT)
    Business->>WS: Connect WSS /ws/chat/{user_b} (Auth JWT)
    
    Customer->>WS: Send message {to: user_b, content: "Hello", type: "text"}
    WS->>DB: Persist Message (status: "sent")
    WS-->>Customer: ACK message_saved {id, status: "sent", timestamp}
    
    alt User B is Online
        WS->>Business: Push incoming message
        Business->>WS: Acknowledge delivery {message_id, status: "delivered"}
        WS->>DB: Update Message status = "delivered"
        WS-->>Customer: Push status_update (double gray tick)
    else User B is Offline
        WS->>DB: Queue Pending Web Push Notification
        WS->>Business: Send WebPush Background Notification
    end

    Business->>WS: Open chat window {message_id, status: "read"}
    WS->>DB: Update Message status = "read"
    WS-->>Customer: Push status_update (blue double tick)
```

---

## 4. Quotation → Order → Invoice Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Draft: Business creates quotation
    Draft --> Sent: Quotation sent to customer
    Sent --> Viewed: Customer opens quotation
    Viewed --> CounterOffer: Customer proposes lower price
    CounterOffer --> Negotiating: Business/Customer negotiate
    Negotiating --> Accepted: Agreed price confirmed
    Negotiating --> Rejected: Offer rejected
    Sent --> Rejected: Customer rejects
    
    Accepted --> ConvertedToOrder: Order automatically generated
    ConvertedToOrder --> Confirmed: Order confirmed
    Confirmed --> InProcess: Business processing items
    InProcess --> Shipped: Shipped with Tracking Number
    Shipped --> Delivered: Customer receives delivery
    
    ConvertedToOrder --> InvoiceGenerated: PDF Tax Invoice created
    InvoiceGenerated --> PaymentPending: Invoice awaiting payment
    PaymentPending --> Paid: Full payment recorded
```

---

## 5. Web Push Notification Subscriptions

ChatCRM uses the **WebPush VAPID** standard:
- Frontend registers service worker (`/sw.js`) and retrieves push credentials from browser.
- Sends subscription payload (`endpoint`, `p256dh`, `auth`) to backend `POST /api/notifications/push-subscribe`.
- Backend stores subscription in `push_subscriptions` table.
- When an event occurs (new message, new quotation, payment), backend queues and sends push notifications using `pywebpush`.

---

## 6. PDF Invoice Generation Engine

- Built with ReportLab / custom PDF formatting in `backend/app/services.py`.
- Generates branded tax invoices containing:
  - Business details, GST number, company logo, address.
  - Customer contact details and delivery address.
  - Itemized breakdown (SKU, Unit Price, Tax %, Subtotal).
  - Discount, shipping charges, gross total, and balance due.
  - Banking details, UPI payment QR, and custom footer.
- Invoices are saved in `backend/storage/invoices/` and served via static/authorized endpoints.
