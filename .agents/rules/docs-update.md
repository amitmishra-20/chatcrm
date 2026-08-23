# 🤖 AI Agent Rule: Documentation Maintenance & Single-Folder Context Hub

## 🎯 Purpose & Core Instruction
All primary architecture, database models, API routes, frontend components, and deployment documentation for ChatCRM are centralized in a single folder: **`docs/`**.

Whenever you (the AI) are interacting with or modifying this repository:

1. **Instant Context Discovery (Do Not Crawl All Directories)**:
   - Always read [`docs/README.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/README.md) first for an immediate overview of the system without needing to search recursively through dozens of directories.
   - For database schema, check [`docs/DATABASE_SCHEMA.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/DATABASE_SCHEMA.md).
   - For backend endpoints, check [`docs/API_REFERENCE.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/API_REFERENCE.md).
   - For architecture and workflows, check [`docs/ARCHITECTURE.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/ARCHITECTURE.md).
   - For frontend structure and hooks, check [`docs/FRONTEND_GUIDE.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/FRONTEND_GUIDE.md).

2. **Automatic Documentation Updates on Code Changes (MANDATORY)**:
   - Whenever you add, modify, or remove:
     - SQLAlchemy models in `backend/app/models.py`
     - FastAPI routers or endpoints in `backend/app/routers/`
     - Frontend pages in `frontend/src/app/`
     - Custom hooks in `frontend/src/hooks/`
     - Architecture, deployment, or environment configs
   - You **MUST** run the synchronization script:
     ```powershell
     python scripts/sync_docs.py
     ```
     (or run `npm run docs:sync`)
   - If you introduced major architectural concepts, also update the corresponding sections in [`docs/ARCHITECTURE.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/ARCHITECTURE.md) or [`docs/FRONTEND_GUIDE.md`](file:///c:/GitHub/ChatCRM/ChatCRM/docs/FRONTEND_GUIDE.md).
