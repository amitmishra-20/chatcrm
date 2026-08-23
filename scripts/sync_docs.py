#!/usr/bin/env python3
"""
ChatCRM Automated Documentation Synchronizer
--------------------------------------------
Automatically parses the backend models, routers, frontend structure,
and project directories to keep all markdown files in the `docs/` folder
updated and synchronized with the latest codebase.

Usage:
    python scripts/sync_docs.py
"""

import os
import re
import ast
import json
from datetime import datetime
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
DOCS_DIR = ROOT_DIR / "docs"
BACKEND_DIR = ROOT_DIR / "backend" / "app"
FRONTEND_DIR = ROOT_DIR / "frontend" / "src"
ROUTERS_DIR = BACKEND_DIR / "routers"

DOCS_DIR.mkdir(parents=True, exist_ok=True)


def get_current_timestamp():
    return datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")


def parse_database_models():
    """Extracts SQLAlchemy models, table names, columns, and docstrings from models.py"""
    models_file = BACKEND_DIR / "models.py"
    if not models_file.exists():
        return []

    with open(models_file, "r", encoding="utf-8") as f:
        tree = ast.parse(f.read(), filename="models.py")

    models = []
    enums = []

    for node in tree.body:
        if isinstance(node, ast.ClassDef):
            # Check for Enum
            is_enum = any(
                (isinstance(b, ast.Name) and b.id == "Enum") or
                (isinstance(b, ast.Attribute) and b.attr == "Enum")
                for b in node.bases
            )
            if is_enum:
                enum_values = []
                for item in node.body:
                    if isinstance(item, ast.Assign):
                        for target in item.targets:
                            if isinstance(target, ast.Name):
                                val = ast.unparse(item.value) if hasattr(ast, "unparse") else ""
                                enum_values.append((target.id, val.strip("'\"")))
                enums.append({"name": node.name, "values": enum_values})
                continue

            # Check for SQLAlchemy Model
            is_model = any(
                (isinstance(b, ast.Name) and b.id in ["Base", "Model"]) or
                (isinstance(b, ast.Attribute) and b.attr in ["Base", "Model"])
                for b in node.bases
            )
            if is_model:
                table_name = ""
                columns = []
                relationships = []

                for item in node.body:
                    if isinstance(item, ast.Assign):
                        for target in item.targets:
                            if isinstance(target, ast.Name) and target.id == "__tablename__":
                                if isinstance(item.value, ast.Constant):
                                    table_name = item.value.value
                    elif isinstance(item, ast.AnnAssign):
                        col_name = item.target.id if isinstance(item.target, ast.Name) else ""
                        col_type = ast.unparse(item.annotation) if hasattr(ast, "unparse") else "Any"
                        details = ast.unparse(item.value) if (item.value and hasattr(ast, "unparse")) else ""
                        
                        if "relationship" in details:
                            relationships.append((col_name, details))
                        else:
                            columns.append((col_name, col_type, details))

                models.append({
                    "class_name": node.name,
                    "table_name": table_name or node.name.lower() + "s",
                    "columns": columns,
                    "relationships": relationships
                })

    return {"models": models, "enums": enums}


def parse_backend_routers():
    """Extracts all FastAPI endpoints, methods, paths, and docstrings from routers/*.py"""
    if not ROUTERS_DIR.exists():
        return []

    routers_info = []

    for router_file in sorted(ROUTERS_DIR.glob("*.py")):
        if router_file.name.startswith("__"):
            continue

        with open(router_file, "r", encoding="utf-8") as f:
            try:
                tree = ast.parse(f.read(), filename=router_file.name)
            except Exception:
                continue

        endpoints = []
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                for decorator in node.decorator_list:
                    dec_str = ast.unparse(decorator) if hasattr(ast, "unparse") else ""
                    if "router." in dec_str or "app." in dec_str:
                        # Extract HTTP method and route
                        match = re.search(r'router\.(get|post|put|patch|delete|websocket)\s*\(\s*["\']([^"\']+)["\']', dec_str)
                        if match:
                            method = match.group(1).upper()
                            path = match.group(2)
                            doc = ast.get_docstring(node) or ""
                            endpoints.append({
                                "method": method,
                                "path": path,
                                "func_name": node.name,
                                "summary": doc.strip().split("\n")[0] if doc else "No description"
                            })

        routers_info.append({
            "router_name": router_file.stem,
            "filename": router_file.name,
            "endpoints": endpoints
        })

    return routers_info


def parse_frontend_structure():
    """Extracts app router pages, components, and custom hooks"""
    app_dir = FRONTEND_DIR / "app"
    components_dir = FRONTEND_DIR / "components"
    hooks_dir = FRONTEND_DIR / "hooks"

    pages = []
    if app_dir.exists():
        for path in sorted(app_dir.rglob("page.tsx")):
            rel_path = path.relative_to(app_dir).as_posix()
            route = "/" + rel_path.replace("/page.tsx", "").replace("page.tsx", "").replace("(dashboard)/", "").replace("(dashboard)", "")
            if route == "/":
                route = "/"
            pages.append({"route": route, "file": f"frontend/src/app/{rel_path}"})

    hooks = []
    if hooks_dir.exists():
        for hook_file in sorted(hooks_dir.glob("*.ts*")):
            hooks.append(hook_file.stem)

    components = []
    if components_dir.exists():
        for comp_file in sorted(components_dir.rglob("*.tsx")):
            rel = comp_file.relative_to(components_dir).as_posix()
            components.append(rel)

    return {
        "pages": pages,
        "hooks": hooks,
        "components_count": len(components),
        "components": components
    }


def generate_database_schema_md(schema_data):
    """Generates docs/DATABASE_SCHEMA.md"""
    timestamp = get_current_timestamp()
    lines = [
        "# 🗄️ ChatCRM Database Schema Reference",
        "",
        f"> **Auto-generated and Synchronized**: `{timestamp}`  ",
        "> This document reflects the exact SQLAlchemy models defined in `backend/app/models.py`.",
        "",
        "---",
        "",
        "## 📋 Enumerations (Enums)",
        ""
    ]

    for enum in schema_data.get("enums", []):
        lines.append(f"### `{enum['name']}`")
        lines.append("| Name | Value |")
        lines.append("| :--- | :--- |")
        for val_name, val_val in enum["values"]:
            lines.append(f"| `{val_name}` | `\"{val_val}\"` |")
        lines.append("")

    lines.extend([
        "---",
        "",
        "## 📊 Tables & Entity Relationships",
        ""
    ])

    for model in schema_data.get("models", []):
        lines.append(f"### 🏷️ Table: `{model['table_name']}` (Model: `{model['class_name']}`)")
        lines.append("")
        lines.append("| Column Name | Type / Annotation | Details & Constraints |")
        lines.append("| :--- | :--- | :--- |")
        for col_name, col_type, col_details in model["columns"]:
            # Clean up details
            clean_details = col_details.replace("mapped_column(", "").rstrip(")")
            lines.append(f"| **`{col_name}`** | `{col_type}` | `{clean_details}` |")
        
        if model["relationships"]:
            lines.append("")
            lines.append("**Relationships:**")
            for rel_name, rel_detail in model["relationships"]:
                lines.append(f"- `{rel_name}`: `{rel_detail}`")

        lines.append("")
        lines.append("---")
        lines.append("")

    file_path = DOCS_DIR / "DATABASE_SCHEMA.md"
    with open(file_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"✅ Generated {file_path}")


def generate_api_reference_md(routers_data):
    """Generates docs/API_REFERENCE.md"""
    timestamp = get_current_timestamp()
    total_endpoints = sum(len(r["endpoints"]) for r in routers_data)

    lines = [
        "# 🔌 ChatCRM REST API & WebSocket Reference",
        "",
        f"> **Auto-generated and Synchronized**: `{timestamp}`  ",
        f"> **Total Registered Endpoints**: `{total_endpoints}` across `{len(routers_data)}` routers  ",
        "> This document is automatically parsed from `backend/app/routers/*.py`.",
        "",
        "---",
        "",
        "## 📑 API Router Quick Navigation",
        ""
    ]

    for r in routers_data:
        lines.append(f"- [**{r['router_name'].title()} API** (`{r['filename']}`)](#{r['router_name']}-api-router)")

    lines.extend(["", "---", ""])

    for r in routers_data:
        lines.append(f"## <a id=\"{r['router_name']}-api-router\"></a>📡 `{r['router_name'].title()}` API Router")
        lines.append(f"**Source File**: `backend/app/routers/{r['filename']}`  ")
        lines.append("")
        
        if not r["endpoints"]:
            lines.append("_No public endpoints registered or router handles custom sub-mounts._")
            lines.append("")
            continue

        lines.append("| Method | Path | Handler Function | Summary |")
        lines.append("| :--- | :--- | :--- | :--- |")
        for ep in r["endpoints"]:
            method_badge = f"`{ep['method']}`"
            if ep['method'] == "GET":
                method_badge = f"🟢 `{ep['method']}`"
            elif ep['method'] == "POST":
                method_badge = f"🔵 `{ep['method']}`"
            elif ep['method'] in ["PUT", "PATCH"]:
                method_badge = f"🟡 `{ep['method']}`"
            elif ep['method'] == "DELETE":
                method_badge = f"🔴 `{ep['method']}`"
            elif ep['method'] == "WEBSOCKET":
                method_badge = f"🟣 `{ep['method']}`"

            lines.append(f"| {method_badge} | `{ep['path']}` | `{ep['func_name']}()` | {ep['summary']} |")

        lines.append("")
        lines.append("---")
        lines.append("")

    file_path = DOCS_DIR / "API_REFERENCE.md"
    with open(file_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"✅ Generated {file_path}")


def generate_codebase_structure_md(fe_data, schema_data, routers_data):
    """Generates docs/PROJECT_STRUCTURE.md"""
    timestamp = get_current_timestamp()

    lines = [
        "# 📁 ChatCRM Full Codebase Directory Structure & Responsibilities",
        "",
        f"> **Auto-generated and Synchronized**: `{timestamp}`",
        "",
        "This document provides the full structural map of the ChatCRM repository, describing the purpose of every folder and core file.",
        "",
        "---",
        "",
        "## 🏗️ High-Level Root Directory Layout",
        "",
        "```text",
        "ChatCRM/",
        "├── docs/                     # 📚 Centralized Single-Folder Knowledge Base for AI & Developers",
        "│   ├── README.md             # Master entrypoint and instant codebase snapshot",
        "│   ├── ARCHITECTURE.md       # High-level architecture, lifecycle, security, WS",
        "│   ├── PROJECT_STRUCTURE.md  # Detailed folder and component responsibilities",
        "│   ├── API_REFERENCE.md      # Auto-synced REST & WebSocket endpoints catalog",
        "│   ├── DATABASE_SCHEMA.md    # Auto-synced SQLAlchemy models & table schema",
        "│   ├── FRONTEND_GUIDE.md     # Next.js 16 components, hooks, state, styling",
        "│   └── DEPLOYMENT_DEVOPS.md  # VPS setup, Nginx, PM2, Systemd, CI/CD scripts",
        "├── backend/                  # 🐍 FastAPI Backend Application",
        "│   ├── alembic/              # Database migration tracking",
        "│   ├── app/                  # Application core",
        "│   │   ├── config.py         # Pydantic BaseSettings & environment variables",
        "│   │   ├── database.py       # SQLAlchemy engine & session factory",
        "│   │   ├── deps.py           # Dependency injection & RBAC role guards",
        "│   │   ├── main.py           # FastAPI ASGI entrypoint, middleware, routers",
        "│   │   ├── middleware.py     # CORS, Rate limiting, Security headers",
        "│   │   ├── models.py         # 18+ SQLAlchemy ORM database models",
        "│   │   ├── schemas.py        # Pydantic v2 validation models",
        "│   │   ├── security.py       # Password hashing (bcrypt) & JWT tokens",
        "│   │   ├── services.py       # PDF generation, OTP emails, WebPush dispatch",
        "│   │   ├── utils.py          # Utility helpers & formatters",
        "│   │   ├── webpush.py        # VAPID Web Push client implementation",
        "│   │   └── routers/          # 11 Modular API route controllers",
        "│   ├── storage/              # Runtime local media, invoices, logs",
        "│   ├── requirements.txt      # Python dependencies",
        "│   └── Dockerfile            # Container configuration",
        "├── frontend/                 # ⚛️ Next.js 16 (React 19) App Router Application",
        "│   ├── public/               # Static assets, icons, manifest",
        "│   ├── src/",
        "│   │   ├── app/              # App Router routes (Chat, Orders, Invoices, Admin)",
        "│   │   ├── components/       # UI design system & feature components",
        "│   │   ├── contexts/         # React contexts & global state",
        "│   │   ├── hooks/            # Custom reusable hooks (useChat, useWebSocket, etc.)",
        "│   │   ├── lib/              # Axios API client, auth manager, formatters",
        "│   │   ├── providers/        # Context providers (Auth, Theme, AppProvider)",
        "│   │   ├── types/            # TypeScript type definitions",
        "│   │   └── utils/            # Client utility functions",
        "│   ├── package.json          # Frontend npm packages",
        "│   ├── tailwind.config.js    # Tailwind styling tokens & theme colors",
        "│   └── tsconfig.json         # TypeScript configuration",
        "├── deployment/               # 🚀 Production & Dev Server Deployment Automation",
        "│   ├── setup-vps.sh          # One-click Ubuntu VPS provisioning script",
        "│   ├── deploy-dev.sh         # Development server redeploy script",
        "│   ├── promote-prod.sh       # Staging to production promotion script",
        "│   ├── nginx-dev.conf        # Nginx reverse proxy config for dev",
        "│   ├── nginx-prod.conf       # Nginx reverse proxy config for prod",
        "│   ├── chatcrm-backend-dev.service  # Systemd service for Dev backend",
        "│   ├── chatcrm-backend-prod.service # Systemd service for Prod backend",
        "│   └── ecosystem.config.js   # PM2 configuration for Next.js frontend",
        "├── scripts/                  # 🛠️ Maintenance & Automation Scripts",
        "│   ├── sync_docs.py          # Automatic documentation generator & synchronizer",
        "│   └── install_git_hooks.py  # Git pre-commit hook installer for doc sync",
        "├── deploy-dev.py             # SSH deployment script for Dev environment",
        "├── deploy-prod.py            # SSH deployment script for Prod environment",
        "├── package.json              # Root script runner",
        "└── README.md                 # Root repository overview",
        "```",
        "",
        "---",
        "",
        "## 🧭 Frontend Application Routes",
        ""
    ]

    for p in fe_data.get("pages", []):
        lines.append(f"- **Route `{p['route']}`** -> [`{p['file']}`]({p['file']})")

    lines.extend([
        "",
        "---",
        "",
        "## 🪝 Frontend Custom Hooks",
        ""
    ])

    for hook in fe_data.get("hooks", []):
        lines.append(f"- **`{hook}`** (`frontend/src/hooks/{hook}.ts`)")

    lines.append("")

    file_path = DOCS_DIR / "PROJECT_STRUCTURE.md"
    with open(file_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"✅ Generated {file_path}")


def generate_index_readme_md(schema_data, routers_data, fe_data):
    """Generates docs/README.md (The master index file)"""
    timestamp = get_current_timestamp()
    total_models = len(schema_data.get("models", []))
    total_endpoints = sum(len(r["endpoints"]) for r in routers_data)
    total_routers = len(routers_data)
    total_pages = len(fe_data.get("pages", []))
    total_hooks = len(fe_data.get("hooks", []))
    total_components = fe_data.get("components_count", 0)

    content = f"""# 🧠 ChatCRM Complete System & Architecture Knowledge Base

> **Single-Folder Context Hub for AI Agents & Developers**  
> **Last Synchronized**: `{timestamp}`  
> **System Status**: Production-Ready Full Stack Application

---

## ⚡ Quick AI Context & Executive Summary

ChatCRM is a full-stack, enterprise-grade, WhatsApp-style B2B & B2C CRM platform.
Instead of scanning recursive directory trees, **any AI agent or developer can reference this single `docs/` folder** to understand every layer of the system.

### 📊 System Vital Statistics
- **Backend Architecture**: FastAPI (Python 3.12+), SQLAlchemy 2.0 ORM, Uvicorn, Jose JWT, Bcrypt.
- **Frontend Architecture**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS.
- **Database**: PostgreSQL 16 (Production/Staging) & SQLite (Local testing fallback).
- **Total Database Tables**: **{total_models} tables** (Users, Products, Conversations, Messages, Quotations, Orders, Invoices, etc.)
- **Total API Endpoints**: **{total_endpoints} REST & WebSocket routes** across **{total_routers} routers**.
- **Frontend Footprint**: **{total_pages} routes**, **{total_components} UI components**, **{total_hooks} custom hooks**.

---

## 📚 Centralized Documentation Directory

All documentation is maintained in this single `docs/` folder:

| Documentation File | Description | Primary Target |
| :--- | :--- | :--- |
| 📖 [**`ARCHITECTURE.md`**](ARCHITECTURE.md) | High-level system architecture, auth, realtime WebSocket flow, quotation-order-invoice pipeline, web push, and security. | System design, data flows, core mechanics |
| 📁 [**`PROJECT_STRUCTURE.md`**](PROJECT_STRUCTURE.md) | Comprehensive folder structure, file responsibilities, design system, and route mapping. | Navigation, file placement, responsibilities |
| 🔌 [**`API_REFERENCE.md`**](API_REFERENCE.md) | Auto-synced complete catalog of all {total_endpoints} API endpoints, HTTP methods, handlers, and WebSockets. | Backend integration, API contracts |
| 🗄️ [**`DATABASE_SCHEMA.md`**](DATABASE_SCHEMA.md) | Auto-synced complete SQLAlchemy schema of all {total_models} database tables, relationships, and enums. | DB queries, data models, migrations |
| ⚛️ [**`FRONTEND_GUIDE.md`**](FRONTEND_GUIDE.md) | Next.js App Router architecture, UI design system, state providers, and all {total_hooks} custom hooks. | Frontend feature development |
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
"""

    file_path = DOCS_DIR / "README.md"
    with open(file_path, "w", encoding="utf-8") as f:
        f.write(content.strip() + "\n")
    print(f"✅ Generated {file_path}")


def main():
    print("🚀 Starting ChatCRM Documentation Auto-Sync...")
    schema_data = parse_database_models()
    routers_data = parse_backend_routers()
    fe_data = parse_frontend_structure()

    generate_database_schema_md(schema_data)
    generate_api_reference_md(routers_data)
    generate_codebase_structure_md(fe_data, schema_data, routers_data)
    generate_index_readme_md(schema_data, routers_data, fe_data)
    print("✨ Documentation synchronization complete in `docs/` folder!")


if __name__ == "__main__":
    main()
