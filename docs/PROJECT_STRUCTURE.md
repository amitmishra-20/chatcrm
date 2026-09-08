# 📁 ChatCRM Full Codebase Directory Structure & Responsibilities

> **Auto-generated and Synchronized**: `2026-09-08 19:22:54 UTC`

This document provides the full structural map of the ChatCRM repository, describing the purpose of every folder and core file.

---

## 🏗️ High-Level Root Directory Layout

```text
ChatCRM/
├── docs/                     # 📚 Centralized Single-Folder Knowledge Base for AI & Developers
│   ├── README.md             # Master entrypoint and instant codebase snapshot
│   ├── ARCHITECTURE.md       # High-level architecture, lifecycle, security, WS
│   ├── PROJECT_STRUCTURE.md  # Detailed folder and component responsibilities
│   ├── API_REFERENCE.md      # Auto-synced REST & WebSocket endpoints catalog
│   ├── DATABASE_SCHEMA.md    # Auto-synced SQLAlchemy models & table schema
│   ├── FRONTEND_GUIDE.md     # Next.js 16 components, hooks, state, styling
│   └── DEPLOYMENT_DEVOPS.md  # VPS setup, Nginx, PM2, Systemd, CI/CD scripts
├── backend/                  # 🐍 FastAPI Backend Application
│   ├── alembic/              # Database migration tracking
│   ├── app/                  # Application core
│   │   ├── config.py         # Pydantic BaseSettings & environment variables
│   │   ├── database.py       # SQLAlchemy engine & session factory
│   │   ├── deps.py           # Dependency injection & RBAC role guards
│   │   ├── main.py           # FastAPI ASGI entrypoint, middleware, routers
│   │   ├── middleware.py     # CORS, Rate limiting, Security headers
│   │   ├── models.py         # 18+ SQLAlchemy ORM database models
│   │   ├── schemas.py        # Pydantic v2 validation models
│   │   ├── security.py       # Password hashing (bcrypt) & JWT tokens
│   │   ├── services.py       # PDF generation, OTP emails, WebPush dispatch
│   │   ├── utils.py          # Utility helpers & formatters
│   │   ├── webpush.py        # VAPID Web Push client implementation
│   │   └── routers/          # 11 Modular API route controllers
│   ├── storage/              # Runtime local media, invoices, logs
│   ├── requirements.txt      # Python dependencies
│   └── Dockerfile            # Container configuration
├── frontend/                 # ⚛️ Next.js 16 (React 19) App Router Application
│   ├── public/               # Static assets, icons, manifest
│   ├── src/
│   │   ├── app/              # App Router routes (Chat, Orders, Invoices, Admin)
│   │   ├── components/       # UI design system & feature components
│   │   ├── contexts/         # React contexts & global state
│   │   ├── hooks/            # Custom reusable hooks (useChat, useWebSocket, etc.)
│   │   ├── lib/              # Axios API client, auth manager, formatters
│   │   ├── providers/        # Context providers (Auth, Theme, AppProvider)
│   │   ├── types/            # TypeScript type definitions
│   │   └── utils/            # Client utility functions
│   ├── package.json          # Frontend npm packages
│   ├── tailwind.config.js    # Tailwind styling tokens & theme colors
│   └── tsconfig.json         # TypeScript configuration
├── deployment/               # 🚀 Production & Dev Server Deployment Automation
│   ├── setup-vps.sh          # One-click Ubuntu VPS provisioning script
│   ├── deploy-dev.sh         # Development server redeploy script
│   ├── promote-prod.sh       # Staging to production promotion script
│   ├── nginx-dev.conf        # Nginx reverse proxy config for dev
│   ├── nginx-prod.conf       # Nginx reverse proxy config for prod
│   ├── chatcrm-backend-dev.service  # Systemd service for Dev backend
│   ├── chatcrm-backend-prod.service # Systemd service for Prod backend
│   └── ecosystem.config.js   # PM2 configuration for Next.js frontend
├── scripts/                  # 🛠️ Maintenance & Automation Scripts
│   ├── sync_docs.py          # Automatic documentation generator & synchronizer
│   └── install_git_hooks.py  # Git pre-commit hook installer for doc sync
├── deploy-dev.py             # SSH deployment script for Dev environment
├── deploy-prod.py            # SSH deployment script for Prod environment
├── package.json              # Root script runner
└── README.md                 # Root repository overview
```

---

## 🧭 Frontend Application Routes

- **Route `/chat`** -> [`frontend/src/app/(dashboard)/chat/page.tsx`](frontend/src/app/(dashboard)/chat/page.tsx)
- **Route `/customers`** -> [`frontend/src/app/(dashboard)/customers/page.tsx`](frontend/src/app/(dashboard)/customers/page.tsx)
- **Route `/dashboard`** -> [`frontend/src/app/(dashboard)/dashboard/page.tsx`](frontend/src/app/(dashboard)/dashboard/page.tsx)
- **Route `/invoices`** -> [`frontend/src/app/(dashboard)/invoices/page.tsx`](frontend/src/app/(dashboard)/invoices/page.tsx)
- **Route `/notifications`** -> [`frontend/src/app/(dashboard)/notifications/page.tsx`](frontend/src/app/(dashboard)/notifications/page.tsx)
- **Route `/orders`** -> [`frontend/src/app/(dashboard)/orders/page.tsx`](frontend/src/app/(dashboard)/orders/page.tsx)
- **Route `/products`** -> [`frontend/src/app/(dashboard)/products/page.tsx`](frontend/src/app/(dashboard)/products/page.tsx)
- **Route `/profile`** -> [`frontend/src/app/(dashboard)/profile/page.tsx`](frontend/src/app/(dashboard)/profile/page.tsx)
- **Route `/quotations`** -> [`frontend/src/app/(dashboard)/quotations/page.tsx`](frontend/src/app/(dashboard)/quotations/page.tsx)
- **Route `/search`** -> [`frontend/src/app/(dashboard)/search/page.tsx`](frontend/src/app/(dashboard)/search/page.tsx)
- **Route `/admin`** -> [`frontend/src/app/admin/page.tsx`](frontend/src/app/admin/page.tsx)
- **Route `/`** -> [`frontend/src/app/page.tsx`](frontend/src/app/page.tsx)
- **Route `/privacy`** -> [`frontend/src/app/privacy/page.tsx`](frontend/src/app/privacy/page.tsx)
- **Route `/terms`** -> [`frontend/src/app/terms/page.tsx`](frontend/src/app/terms/page.tsx)

---

## 🪝 Frontend Custom Hooks

- **`integration.test`** (`frontend/src/hooks/integration.test.ts`)
- **`useAppData.test`** (`frontend/src/hooks/useAppData.test.ts`)
- **`useAppData`** (`frontend/src/hooks/useAppData.ts`)
- **`useAuth.test`** (`frontend/src/hooks/useAuth.test.ts`)
- **`useAuth`** (`frontend/src/hooks/useAuth.ts`)
- **`useChat.test`** (`frontend/src/hooks/useChat.test.ts`)
- **`useChat`** (`frontend/src/hooks/useChat.ts`)
- **`useChatSearch.test`** (`frontend/src/hooks/useChatSearch.test.ts`)
- **`useChatSearch`** (`frontend/src/hooks/useChatSearch.ts`)
- **`useDataPoller`** (`frontend/src/hooks/useDataPoller.ts`)
- **`useFormValidation.test`** (`frontend/src/hooks/useFormValidation.test.ts`)
- **`useFormValidation`** (`frontend/src/hooks/useFormValidation.ts`)
- **`useNotificationToasts.test`** (`frontend/src/hooks/useNotificationToasts.test.ts`)
- **`useNotificationToasts`** (`frontend/src/hooks/useNotificationToasts.ts`)
- **`useOfflineQueue.test`** (`frontend/src/hooks/useOfflineQueue.test.ts`)
- **`useOfflineQueue`** (`frontend/src/hooks/useOfflineQueue.ts`)
- **`useProducts.test`** (`frontend/src/hooks/useProducts.test.ts`)
- **`useProducts`** (`frontend/src/hooks/useProducts.ts`)
- **`useProfile`** (`frontend/src/hooks/useProfile.ts`)
- **`useQuotations.test`** (`frontend/src/hooks/useQuotations.test.ts`)
- **`useQuotations`** (`frontend/src/hooks/useQuotations.ts`)
- **`useSales.test`** (`frontend/src/hooks/useSales.test.ts`)
- **`useSales`** (`frontend/src/hooks/useSales.ts`)
- **`useSearch`** (`frontend/src/hooks/useSearch.ts`)
- **`useWebSocket.test`** (`frontend/src/hooks/useWebSocket.test.ts`)
- **`useWebSocket`** (`frontend/src/hooks/useWebSocket.ts`)
