# ⚛️ ChatCRM Frontend Architecture & UI Guide

> **Document Scope**: Next.js 16 App Router architecture, UI design system, state management, and custom React hooks.

---

## 1. Frontend Technology Stack

- **Framework**: Next.js 16 (App Router) with React 19 and TypeScript.
- **Styling**: Tailwind CSS with custom glassmorphism design tokens, CSS variables, and dark/light theme switching.
- **Icons**: Lucide React.
- **Audio/Alerts**: HTML5 Audio API for notification chimes and haptic feedback.
- **Network**: Axios instance with automatic JWT Authorization headers and response interceptors.

---

## 2. Directory Structure (`frontend/src/`)

```text
frontend/src/
├── app/                      # Next.js App Router Page Routes
│   ├── (dashboard)/          # Authenticated App Layout & Main Shell
│   │   ├── chat/             # WhatsApp-style chat interface
│   │   ├── customers/        # Customer directory & CRM CRM contacts
│   │   ├── dashboard/        # Business intelligence & KPI analytics
│   │   ├── invoices/         # Invoices list, PDF preview & payment status
│   │   ├── notifications/    # In-app notifications & push status
│   │   ├── orders/           # Order tracking, statuses, & fulfillments
│   │   ├── products/         # Catalog, inventory & stock management
│   │   ├── profile/          # Business settings, GST, logo, banking
│   │   ├── quotations/       # Quotation creator, negotiation & history
│   │   └── search/           # Global universal search interface
│   ├── admin/                # SuperAdmin & Admin Cockpit (DB Explorer, Logs)
│   ├── layout.tsx            # Global root layout & context providers
│   ├── page.tsx              # Landing page / Auth redirect
│   └── globals.css           # Global theme variables, animations & scrollbars
├── components/
│   ├── features/             # Feature-specific domain components
│   │   ├── admin/            # DB table browser, system metrics, log stream
│   │   ├── auth/             # Login, Register, Forgot Password, OTP modals
│   │   ├── chat/             # Message bubble, chat list, media upload, ticks
│   │   ├── dashboard/        # Stat cards, revenue charts, order summary
│   │   ├── invoices/         # Invoice table, payment modal, PDF preview
│   │   ├── orders/           # Order card, status dropdown, timeline
│   │   ├── products/         # Product grid, product modal, stock editor
│   │   ├── quotations/       # Quotation builder, price negotiator modal
│   │   └── shell/            # Sidebar navigation, top navigation bar, quick search
│   ├── ui/                   # Reusable atomic UI components (Button, Modal, Input, Badge, Toast)
│   ├── icons.tsx             # Custom SVG icons & Lucide mappings
│   └── ErrorBoundary.tsx     # Global React error boundary
├── contexts/                 # Global React Contexts (AuthContext, ThemeContext)
├── hooks/                    # Reusable Custom React Hooks
├── lib/                      # API client, token helpers, date formatters
├── providers/                # Top-level Context Providers
└── types/                    # TypeScript interfaces & DTO schemas
```

---

## 3. Custom Hooks Catalog (`frontend/src/hooks/`)

ChatCRM encapsulates all complex client-side state and async network calls inside custom hooks:

| Hook | File | Responsibility |
| :--- | :--- | :--- |
| **`useAuth`** | `useAuth.ts` | Handles user login, registration, logout, session restoration, role checks, and token expiry. |
| **`useChat`** | `useChat.ts` | Manages conversation list, active chat, message streams, sending text/media, and typing triggers. |
| **`useWebSocket`** | `useWebSocket.ts` | Manages persistent WS connection, auto-reconnect, ping/pong heartbeats, and real-time event dispatching. |
| **`useQuotations`** | `useQuotations.ts` | Handles quotation creation, fetching, price negotiations, counter-offers, and order conversion. |
| **`useProducts`** | `useProducts.ts` | Product catalog CRUD, stock adjustment logs, low-stock alerts, and category filtering. |
| **`useSales`** | `useSales.ts` | Orders and invoices management, order status transitions, and PDF downloads. |
| **`useAppData`** | `useAppData.ts` | Unified master state aggregating chats, products, orders, and stats across the app. |
| **`useDataPoller`** | `useDataPoller.ts` | Periodic background polling fallback for stale state refresh when WebSocket is inactive. |
| **`useOfflineQueue`** | `useOfflineQueue.ts` | Caches pending outgoing messages when internet is lost and retries upon reconnection. |
| **`useNotificationToasts`** | `useNotificationToasts.ts` | In-app floating toast banners for new orders, quotation updates, and chat messages. |
| **`useSearch`** | `useSearch.ts` | Debounced client-side search across conversations, products, and orders. |
| **`useChatSearch`** | `useChatSearch.ts` | In-conversation message text searching and jump-to-message scrolling. |
| **`useProfile`** | `useProfile.ts` | Business profile settings, logo/avatar upload, banking details, and invoice footer config. |
| **`useFormValidation`** | `useFormValidation.ts` | Form input validators for phone numbers, GST, emails, and currency fields. |

---

## 4. UI Design System & Styling Rules

- **Palette**: Dark slate backgrounds (`#0B0F19`, `#111827`, `#1F2937`) with Emerald Green accents (`#10B981`, `#059669`) mirroring WhatsApp aesthetic.
- **Glassmorphism**: Translucent cards with `backdrop-blur-md bg-white/5 border border-white/10`.
- **Message Status Ticks**:
  - `Single Gray Tick`: Sent to server.
  - `Double Gray Tick`: Delivered to recipient's device.
  - `Double Blue Tick`: Read by recipient.
- **Micro-Animations**: Smooth transitions on hover, modal fades, sliding drawers, and skeleton loaders.
