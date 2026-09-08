# 🧠 ChatCRM Complete System & Architecture Knowledge Base

> **Single-Folder Context Hub for AI Agents & Developers**  
> **Last Synchronized**: `2026-08-28 18:59:02 UTC`  
> **System Status**: Production-Ready Full Stack Application

---

## ⚡ Quick AI Context & Executive Summary

ChatCRM is a full-stack, enterprise-grade, WhatsApp-style B2B & B2C CRM platform.
Instead of scanning recursive directory trees, **any AI agent or developer can reference this single `docs/` folder** to understand every layer of the system.

### 📊 System Vital Statistics
- **Backend Architecture**: FastAPI (Python 3.12+), SQLAlchemy 2.0 ORM, Uvicorn, Jose JWT, Bcrypt.
- **Frontend Architecture**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS.
- **Database**: PostgreSQL 16 (Production/Staging) & SQLite (Local testing fallback).
- **Total Database Tables**: **18 tables** (Users, Products, Conversations, Messages, Quotations, Orders, Invoices, etc.)
- **Total API Endpoints**: **121 REST & WebSocket routes** across **11 routers**.
- **Frontend Footprint**: **14 routes**, **56 UI components**, **24 custom hooks**.

---

## 📚 Centralized Documentation Directory

All documentation is maintained in this single `docs/` folder:

| Documentation File | Description | Primary Target |
| :--- | :--- | :--- |
| 📖 [**`ARCHITECTURE.md`**](ARCHITECTURE.md) | High-level system architecture, auth, realtime WebSocket flow, quotation-order-invoice pipeline, web push, and security. | System design, data flows, core mechanics |
| 📁 [**`PROJECT_STRUCTURE.md`**](PROJECT_STRUCTURE.md) | Comprehensive folder structure, file responsibilities, design system, and route mapping. | Navigation, file placement, responsibilities |
| 🔌 [**`API_REFERENCE.md`**](API_REFERENCE.md) | Auto-synced complete catalog of all 121 API endpoints, HTTP methods, handlers, and WebSockets. | Backend integration, API contracts |
| 🗄️ [**`DATABASE_SCHEMA.md`**](DATABASE_SCHEMA.md) | Auto-synced complete SQLAlchemy schema of all 18 database tables, relationships, and enums. | DB queries, data models, migrations |
| ⚛️ [**`FRONTEND_GUIDE.md`**](FRONTEND_GUIDE.md) | Next.js App Router architecture, UI design system, state providers, and all 24 custom hooks. | Frontend feature development |
| 🚀 [**`DEPLOYMENT_DEVOPS.md`**](DEPLOYMENT_DEVOPS.md) | VPS provisioning, Nginx reverse proxy configs, PM2, Systemd service files, and deployment automation. | DevOps, releases, environments |

---

## 🔄 Automatic Documentation Synchronization

To ensure documentation never becomes stale when the code is updated:
1. **Automated Sync Script**: Run `python scripts/sync_docs.py` or `npm run docs:sync` anytime models, routes, or files change.
2. **Git Pre-commit Hook**: Automatically regenerates and stages `docs/*.md` before every git commit via `scripts/install_git_hooks.py`.
3. **AI Agent Instruction Rule**: Enforced by `.agents/rules/docs-update.md` so that AI assistants automatically update docs upon modifying code.

---

## 🔑 Default Credentials & Environment Setup

| Environment | URL | Backend API | Database |
| :--- | :--- | :--- | :--- |
| **Local Dev** | `http://localhost:3000` | `http://127.0.0.1:8000` | Local SQLite / Postgres |
| **Dev VPS** | `https://chatcrmtest.hokoriam.com` | `https://chatcrmtest.hokoriam.com/api` | PostgreSQL 16 (`chatcrm_dev`) |
| **Prod VPS** | `https://chatcrm.hokoriam.com` | `https://chatcrm.hokoriam.com/api` | PostgreSQL 16 (`chatcrm_prod`) |

### Seeded Super Admin Account
- **Username / ID**: `ThePandeyG`
- **Email**: `gauravvspandey@gmail.com`
- **Role**: `super_admin` (Full access including Database Explorer & Server Logs)
