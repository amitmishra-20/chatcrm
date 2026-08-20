# ChatCRM — Modern WhatsApp-Style B2B & B2C CRM System

ChatCRM is a high-performance, real-time Customer Relationship Management (CRM) platform built around an intuitive WhatsApp-style interface. It unifies conversational commerce, dynamic quotation negotiations, order processing, PDF invoice generation, and super-admin database operations into a single seamless cockpit.

---

## 🌟 Key Features

* **💬 WhatsApp-Style Real-Time Chat**: Live 1-on-1 messaging powered by WebSockets with real-time delivery status ticks (sent, delivered, read), typing indicators, and media attachments.
* **📄 Interactive Quotation Engine**: Create, send, counter-offer, and accept quotations directly inside the chat stream with instant gross/tax/discount calculations.
* **📦 Order Pipeline & Tracking**: Seamless conversion of accepted quotations into active orders with status timelines and delivery notes.
* **🧾 Automated Invoice & PDF Generator**: Generate branded tax invoices with download support and one-click WhatsApp sharing.
* **🔔 Web Push & Real-Time Alerts**: Multi-device web push notifications for new messages, orders, quotation status changes, and payment alerts.
* **📊 Business & Executive Dashboards**: Visual analytics on total sales, orders, quotations, customer engagement, and outstanding balances.
* **🛡️ SuperAdmin Cockpit & Database Explorer**: Live PostgreSQL database inspector, table row counts, size meters, schema viewer, database backup/restore, and activity logs.

---

## 🏗️ Architecture & Tech Stack

```mermaid
graph TD
    Client[Next.js 16 Client App] -->|HTTPS REST API| FastAPI[FastAPI Backend Server]
    Client -->|WSS WebSockets| FastAPI
    FastAPI --> PG[(PostgreSQL 16 Database)]
    FastAPI --> SMTP[SMTP Mailer / Hostinger]
    FastAPI --> Push[WebPush VAPID Service]
```

* **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Modern Glassmorphism Design System.
* **Backend**: FastAPI (Python 3.12+), SQLAlchemy 2.0 ORM, Uvicorn ASGI Server, Pydantic v2, Jose JWT authentication.
* **Database**: PostgreSQL 16 (Production/Staging) / SQLite (Zero-setup local testing fallback).
* **Process & Proxy**: PM2 (Frontend Node.js cluster), Systemd (FastAPI services), Nginx Reverse Proxy, Let's Encrypt SSL.

---

## 📁 Project Directory Structure

```text
ChatCRM/
├── backend/                  # FastAPI Python backend application
│   ├── alembic/              # Database migrations
│   ├── app/
│   │   ├── config.py         # App configuration & environment loader
│   │   ├── database.py       # SQLAlchemy engine & PostgreSQL pool setup
│   │   ├── deps.py           # Dependency injection & role validators
│   │   ├── main.py           # FastAPI entrypoint & router mounts
│   │   ├── middleware.py     # CORS, Rate Limiting, Security headers
│   │   ├── models.py         # SQLAlchemy DB models (18 tables)
│   │   ├── schemas.py        # Pydantic validation schemas
│   │   ├── security.py       # Bcrypt hashing & JWT access tokens
│   │   ├── services.py       # Email OTP, PDF generation, WebPush
│   │   └── routers/          # API route controllers (auth, chat, admin, etc.)
│   ├── storage/              # Local uploads, generated PDFs, logs (ignored by Git)
│   └── requirements.txt      # Python dependencies (psycopg2, fastapi, etc.)
├── frontend/                 # Next.js frontend application
│   ├── src/
│   │   ├── app/              # App router pages (chat, dashboard, admin, etc.)
│   │   ├── components/       # Reusable UI components & dialogs
│   │   ├── hooks/            # Custom hooks (useChat, useWebSocket, etc.)
│   │   ├── lib/              # API client, utility functions, auth state
│   │   └── providers/        # Context providers (AppProvider, ThemeProvider)
│   └── package.json          # Frontend npm dependencies
├── deployment/               # VPS automation & server configurations
│   ├── setup-vps.sh          # Master installer script for new VPS
│   ├── deploy-dev.sh         # Development redeployment script
│   ├── promote-prod.sh       # Staging-to-production promotion script
│   ├── nginx-dev.conf        # Nginx config for chatcrmtest.hokoriam.com
│   ├── nginx-prod.conf       # Nginx config for chatcrm.hokoriam.com
│   ├── chatcrm-backend-dev.service  # Systemd service for Dev backend
│   └── chatcrm-backend-prod.service # Systemd service for Prod backend
├── scripts/                  # Unified developer scripts
│   └── run-dev.js            # Cross-platform concurrent runner
├── package.json              # Root project scripts
├── DEPLOYMENT.md             # Complete VPS deployment & operations guide
└── README.md                 # Project documentation
```

---

## 💻 Local Development Setup

### Prerequisites
* **Node.js**: v20.x or v22.x (`node -v`, `npm -v`)
* **Python**: v3.10+ (`python --version`)
* **Git**: Installed and configured

---

### Option 1: Frontend Development with Dev VPS Backend (Recommended)
This is the fastest way to develop frontend features locally without needing a local database or local Python environment.

1. **Install frontend dependencies**:
   ```powershell
   cd frontend
   npm install
   ```

2. **Verify `frontend/.env.local` points to Dev VPS**:
   ```env
   NEXT_PUBLIC_API_URL=https://chatcrmtest.hokoriam.com/api
   ```

3. **Start Next.js dev server**:
   ```powershell
   npm run dev
   ```

* **Frontend UI**: `http://localhost:3000`
* **Connected Backend**: `https://chatcrmtest.hokoriam.com/api` (Live Dev VPS PostgreSQL database)

---

### Option 2: Full Local Stack (Local Python Backend + Local Next.js)

1. **Configure Backend**:
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   copy .env.example .env
   ```

2. **Configure Frontend**:
   In `frontend/.env.local`, set:
   ```env
   NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
   ```

3. **Run Both Servers Together (Single Command)**:
   From the project root:
   ```powershell
   npm run dev:full
   ```
   *(Or in VS Code, press `Ctrl+Shift+B` to run the `ChatCRM: Start Full Stack` build task).*

* **Frontend UI**: `http://localhost:3000`
* **Backend API Docs (Swagger)**: `http://127.0.0.1:8000/docs`
* **ReDoc**: `http://127.0.0.1:8000/redoc`

---

## 🔑 Default Seeded Accounts

Upon database initialization, the following default accounts are seeded:

| Role | Username / ID | Password | Email | Access Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin** | `ThePandeyG` | `Pandey@786` | `gauravvspandey@gmail.com` | Full Administrative & Database Explorer Access |
| **System Admin** | `admin` | `admin123` | `admin@chatcrm.local` | Standard Administrator Access |

---

## 🚀 Deployment

For full instructions on setting up and managing the **Development** (`chatcrmtest.hokoriam.com`) and **Production** (`chatcrm.hokoriam.com`) environments on a Linux VPS, refer to [DEPLOYMENT.md](DEPLOYMENT.md).
