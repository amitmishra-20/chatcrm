<<<<<<< HEAD
# ChatCRM

ChatCRM is a conversational CRM and order management platform where customers and businesses can chat in real time and complete product inquiry, quotation, negotiation, ordering, tracking, and invoice workflows inside one interface.

## Stack

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS
- Backend: FastAPI, SQLAlchemy, JWT, WebSockets
- Database: SQLite
- PDF: ReportLab
- Storage: Local filesystem (`backend/storage`)

## MVP Features Implemented

- Role-based registration/login for customer, business, and admin usage
- Real-time chat with conversation creation and WebSocket messaging
- Product catalog CRUD for business users
- Quotation creation with automatic totals and tax computation
- Quotation response workflow: negotiate, confirm, reject
- Order auto-creation on quotation confirmation with tracking number
- Order lifecycle updates and tracking endpoint
- Invoice generation with downloadable PDF
- Customer/business dashboards with key counters
- Notifications feed and read status updates
- Global search (users/products/orders/invoices)
- Admin overview and user suspend/activate actions

## Project Structure

- `frontend`: Next.js web app
- `backend`: FastAPI API server
- `.github/copilot-instructions.md`: project setup checklist record

## Run Complete Project (Local Development)

### Prerequisites

- Python 3.10+ installed and available in PATH (`python --version`)
- Node.js 20+ and npm installed (`node -v`, `npm -v`)
- PowerShell terminal (commands below use PowerShell)

### 1. Clone and open project root

```powershell
cd c:/GitHub/ChatCRM/ChatCRM
```

### 2. Configure and run backend (FastAPI)

```powershell
cd backend

# Create virtual environment (first time only)
python -m venv .venv

# Activate virtual environment
.\.venv\Scripts\Activate.ps1

# Install dependencies
python -m pip install -r requirements.txt

# Create backend environment file (first time only)
copy .env.example .env

# Start backend server
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend API will be available at `http://127.0.0.1:8000`.

### 3. Configure and run frontend (Next.js)

Open a second terminal:

```powershell
cd c:/GitHub/ChatCRM/ChatCRM/frontend

# Create frontend environment file (first time only)
copy .env.example .env.local

# Install dependencies
npm install

# Start frontend dev server
npm run dev
```

Frontend will be available at `http://localhost:3000`.

### 4. Verify app is running

- Open `http://localhost:3000` for the UI.
- Open `http://127.0.0.1:8000/docs` for FastAPI Swagger docs.

### 5. VS Code task option (already configured)

Instead of manual startup, you can run these VS Code tasks:

- `ChatCRM Backend Dev`
- `ChatCRM Frontend Dev`

### Troubleshooting

- If PowerShell blocks activation scripts, run this once in PowerShell:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

- If frontend cannot connect to backend, confirm `frontend/.env.local` contains:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

## Default Admin (Auto-seeded)

- User ID: `admin`
- Password: `admin123`

Use only for local development and change credentials for production.

## Key Endpoints

- Auth: `/auth/register`, `/auth/login`, `/auth/me`
- Chat: `/chat/conversations`, `/chat/ws/chat/{conversation_id}`
- Products: `/products`
- Quotations: `/quotations`
- Orders: `/orders`
- Invoices: `/invoices`
- Notifications: `/notifications`
- Dashboard: `/dashboard/business`, `/dashboard/customer`
- Search: `/search`
- Admin: `/admin/overview`, `/admin/users/{id}/suspend`, `/admin/users/{id}/activate`

## Notes

- OTP forgot/reset endpoints are demo-style and currently return OTP in response for local testing.
- Product and admin references in forms use numeric internal user/product IDs to keep the MVP flow simple.
- SQLite DB file is created as `backend/chatcrm.db` at runtime.
=======
# ChatCRM
>>>>>>> 1a461aa3701e82db1e11e4519d36db29ab0c10f4
