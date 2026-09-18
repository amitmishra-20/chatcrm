# Graph Report - ChatCRM  (2026-09-18)

## Corpus Check
- 249 files · ~184,714 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 15 file(s) not represented in the graph (top: (none) 3, .ico 3, .example 2)

## Summary
- 1723 nodes · 6058 edges · 73 communities (60 shown, 13 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 527 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- models py
- DashboardShell tsx
- hero icons tsx
- index ts
- admin py
- page tsx
- AppProvider tsx
- auth py
- utils ts
- cn
- Quotation
- User
- test currency py
- Notification
- Product
- react
- Order
- services py
- optimize image if needed
- AppContext tsx
- index tsx
- index tsx
- package json
- CommandPalette tsx
- notificationStore ts
- useChat ts
- InvoicesTab
- index tsx
- layout tsx
- components json
- validation ts
- hash password
- sync docs py
- db ts
- devDependencies
- vitest
- uiStore ts
- server ts
- compilerOptions
- index tsx
- ChatCRM Deployment Operations Manual
- useChat test ts
- scripts
- ChatCRM Frontend Architecture UI Guide
- dependencies
- page tsx
- timezone ts
- ShellSkeleton tsx
- ChatCRM REST API WebSocket Reference
- vitest setup ts
- docs README knowledge base entry
- backend requirements txt dependency manifest
- manifest json
- ConnectionManager
- scripts
- call
- useSales test ts
- useOfflineQueue test ts
- useWebSocket test ts
- eslint config mjs
- ErrorBoundary
- useAppData test ts
- WebSocket Connection Manager real time chat
- vitest config ts
- deploy dev sh
- promote prod sh
- setup vps sh
- postcss config mjs
- ChatCRM Brand Icon public
- verify handoff mjs

## God Nodes (most connected - your core abstractions)
1. `User` - 184 edges
2. `cn()` - 132 edges
3. `react` - 93 edges
4. `Product` - 57 edges
5. `UserRole` - 55 edges
6. `Order` - 52 edges
7. `Quotation` - 49 edges
8. `apiRequest()` - 49 edges
9. `hash_password()` - 44 edges
10. `Invoice` - 39 edges

## Surprising Connections (you probably didn't know these)
- `Glassmorphism design system tokens (v1)` --semantically_similar_to--> `Terracotta + Slate design system`  [INFERRED] [semantically similar]
  docs/FRONTEND_GUIDE.md → frontend/design.md
- `Single-folder docs knowledge base` --semantically_similar_to--> `docs/ Single-Folder Context Hub`  [INFERRED] [semantically similar]
  docs/README.md → .agents/rules/docs-update.md
- `Deploy to Development (chatcrmtest.hokoriam.com)` --semantically_similar_to--> `deploy-dev.py SSH deploy script`  [INFERRED] [semantically similar]
  .github/workflows/deploy.yml → DEPLOYMENT.md
- `Deploy to Production (chatcrm.hokoriam.com)` --semantically_similar_to--> `deploy-prod.py SSH deploy script`  [INFERRED] [semantically similar]
  .github/workflows/deploy.yml → DEPLOYMENT.md
- `ChatCRM REST API & WebSocket Reference` --conceptually_related_to--> `sync_docs.py documentation synchronizer`  [INFERRED]
  docs/API_REFERENCE.md → .agents/rules/docs-update.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **ChatCRM automated deployment pipeline (CI/CD workflow + SSH deploy scripts + server ops)** — _github_workflows_deploy_doc, _github_workflows_deploy_deploy_dev, _github_workflows_deploy_deploy_prod, deployment_doc, deployment_deploy_dev_py, deployment_deploy_prod_py, docs_deployment_devops_env_dev, docs_deployment_devops_env_prod [INFERRED 0.85]
- **Quotation-to-order-to-invoice lifecycle (state machine, enums, API routers)** — docs_architecture_quote_order_invoice_lifecycle, docs_database_schema_quotationstatus_enum, docs_database_schema_orderstatus_enum, docs_api_reference_quotations_api, docs_api_reference_orders_api, docs_api_reference_invoices_api [INFERRED 0.85]
- **ChatCRM UI design system artefacts (spec, previews, mobile mock, v1 tokens)** — frontend_design_doc, frontend_design_design_system, frontend_design_preview_doc, frontend_design_preview_v2_doc, frontend_product_mobile_preview_doc, docs_frontend_guide_design_tokens [INFERRED 0.85]
- **ChatCRM Brand Icon System** — frontend_public_icon_brand_icon, frontend_src_app_icon_brand_icon [INFERRED 0.85]

## Communities (73 total, 13 thin omitted)

### Community 0 - "models py"
Cohesion: 0.06
Nodes (50): ASGIApp, asyncio, Run migrations in 'offline' mode. This configures the context with just a URL…, Run migrations in 'online' mode. In this scenario we need to create an Engine…, run_migrations_offline(), run_migrations_online(), ensure_sqlite_schema(), get_db() (+42 more)

### Community 1 - "DashboardShell tsx"
Cohesion: 0.07
Nodes (49): Home(), ChatContactPanel(), ChatProductPicker(), ChatProductPickerProps, getImgUrl(), ChatFeature(), filterTabs, FilterType (+41 more)

### Community 2 - "hero icons tsx"
Cohesion: 0.04
Nodes (64): AuthBrandPanel(), ChatComposer(), ChatComposerProps, emojiList, ChatHeader(), ChatHeaderProps, ChatHub(), ChatHubProps (+56 more)

### Community 3 - "index ts"
Cohesion: 0.07
Nodes (56): AdminTabProps, inviteValue(), invoice, order, renderTab(), AuthContext, AuthContextValue, ChatContextValue (+48 more)

### Community 4 - "admin py"
Cohesion: 0.09
Nodes (59): alembic, Settings, ActivityLog, admin_login(), AdminLoginRequest, broadcast_notification(), bulk_delete_table_records(), create_admin() (+51 more)

### Community 5 - "page tsx"
Cohesion: 0.08
Nodes (49): ConversationsTab(), DatabaseExplorer(), FileManagerTab(), OverviewTab(), SettingsTab(), ADMIN_ROLES, AdminRequest, AdminStats (+41 more)

### Community 6 - "AppProvider tsx"
Cohesion: 0.12
Nodes (41): AuthForm(), Info, useAuth(), useChatSearch(), useCurrencySetting(), useProducts(), useProfile(), UseProfileOptions (+33 more)

### Community 7 - "auth py"
Cohesion: 0.11
Nodes (49): UserOTP, UserSession, create_admin_user(), forgot_password(), get_sessions(), login(), logout(), logout_all() (+41 more)

### Community 8 - "utils ts"
Cohesion: 0.10
Nodes (36): AdminsTab(), UsersTab(), AdminPortal(), ForgotPassword(), ForgotPasswordProps, AuthFormProps, AuthMode, MODE_SUBTITLES (+28 more)

### Community 9 - "cn"
Cohesion: 0.06
Nodes (35): Kpi(), KpiProps, DialogOverlay(), DropdownMenuCheckboxItem(), DropdownMenuContent(), DropdownMenuItem(), DropdownMenuLabel(), DropdownMenuRadioItem() (+27 more)

### Community 10 - "Quotation"
Cohesion: 0.15
Nodes (43): Quotation, QuotationItem, QuotationNegotiation, QuotationStatus, StockAdjustmentLog, worker(), confirm_order_from_quotation(), create_quotation() (+35 more)

### Community 11 - "User"
Cohesion: 0.12
Nodes (40): Conversation, Message, User, get_analytics(), create_conversation(), create_quotation_in_chat(), determine_message_status(), download_chat_file() (+32 more)

### Community 12 - "test currency py"
Cohesion: 0.13
Nodes (39): ExchangeRate, list_exchange_rates(), get, post, put, Session, _rate_dict(), refresh_exchange_rates() (+31 more)

### Community 13 - "Notification"
Cohesion: 0.11
Nodes (36): Notification, PendingPushNotification, PushSubscription, clear_all_notifications(), get_vapid_public_key(), list_notifications(), mark_all_read(), mark_read() (+28 more)

### Community 14 - "Product"
Cohesion: 0.12
Nodes (38): Product, UserRole, patch, update_status(), add_product(), adjust_product_stock(), bulk_upload_products(), delete_product() (+30 more)

### Community 15 - "react"
Cohesion: 0.12
Nodes (26): ErrorBoundaryProps, ErrorBoundaryState, AVATAR_COLORS, DuePaymentRemindersMatrix(), DuePaymentRemindersMatrixProps, DueReminderItem, getAvatarColor(), getChipVariant() (+18 more)

### Community 16 - "Order"
Cohesion: 0.13
Nodes (36): Invoice, Order, business_dashboard(), customer_dashboard(), get_due_reminders(), get, Session, _customer_details() (+28 more)

### Community 17 - "services py"
Cohesion: 0.08
Nodes (35): EmailOTP, create_and_send_email_otp(), draw_wrapped_string(), generate_secure_6digit_otp(), hash_otp(), Session, Sends an email using Hostinger SMTP settings configured in Settings. Supports…, Sends the 6-digit OTP verification email for ChatCRM registration. (+27 more)

### Community 18 - "optimize image if needed"
Cohesion: 0.08
Nodes (22): post, Session, UploadFile, upload_company_logo(), upload_profile_photo(), check_gst_format(), check_mobile_format(), check_password_strength() (+14 more)

### Community 19 - "AppContext tsx"
Cohesion: 0.14
Nodes (22): AppContext, AppContextValue, useAppContext(), ChatContext, DataContext, useNotificationContext(), ProductsContext, ProductsContextValue (+14 more)

### Community 20 - "index tsx"
Cohesion: 0.10
Nodes (24): FormSection(), getGradient(), GRADIENTS, hashName(), ClockCounterClockwise, Eye, EyeSlash, FileCsv (+16 more)

### Community 21 - "index tsx"
Cohesion: 0.19
Nodes (20): InvFilter, InvStatus, STATUS_OPTIONS, CurrencyField(), NAV_ITEMS, SettingsTab, CaretRight, Clock (+12 more)

### Community 22 - "package json"
Cohesion: 0.08
Nodes (25): name, private, version, @base-ui/react, clsx, eslint, eslint-config-next, fake-indexeddb (+17 more)

### Community 23 - "CommandPalette tsx"
Cohesion: 0.11
Nodes (21): ContactPanelProps, CommandPalette(), groupItems(), orderedItems(), tabDescription, tabIcon, tabLabel, tabSections (+13 more)

### Community 24 - "notificationStore ts"
Cohesion: 0.19
Nodes (18): InAppNotificationToast(), playNotificationChime(), ToastNotificationItem, NotificationContext, NotificationContextValue, mountWired(), useNotificationToasts(), UseNotificationToastsOptions (+10 more)

### Community 25 - "useChat ts"
Cohesion: 0.17
Nodes (16): UseChatDeps, UseOfflineQueueOptions, UseWebSocketOptions, apply(), ChatPanelTab, ChatStoreState, draftsCache, messageCache (+8 more)

### Community 26 - "InvoicesTab"
Cohesion: 0.13
Nodes (17): customerName(), daysAgo(), formatShortDate(), InvoicePaper(), InvoicesTab(), plus7(), resolveInvoiceStatus(), statusTile() (+9 more)

### Community 27 - "index tsx"
Cohesion: 0.15
Nodes (19): classifyNotification(), dayLabel(), formatTime(), groupByDay(), ICON_MAP, NotificationsTab(), NotifType, Bell (+11 more)

### Community 28 - "layout tsx"
Cohesion: 0.10
Nodes (20): frontend_src_app_globals, figtree, geist, jetbrainsMono, lexend, metadata, RootLayout(), viewport (+12 more)

### Community 29 - "components json"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 30 - "validation ts"
Cohesion: 0.16
Nodes (17): FieldErrors, getFirstError(), adminLoginSchema, broadcastSchema, createAdminSchema, forceResetPasswordSchema, forgotPasswordSchema, loginSchema (+9 more)

### Community 31 - "hash password"
Cohesion: 0.20
Nodes (19): create_direct_order(), post, DirectOrderCreateInput, DirectOrderItemIn, hash_password(), _cleanup(), db_session(), _direct_payload() (+11 more)

### Community 32 - "sync docs py"
Cohesion: 0.16
Nodes (19): ast, re, generate_api_reference_md(), generate_codebase_structure_md(), generate_database_schema_md(), generate_index_readme_md(), get_current_timestamp(), main() (+11 more)

### Community 33 - "db ts"
Cohesion: 0.25
Nodes (18): cacheSetter(), useAppData(), useChat(), useOfflineQueue(), addToOutbox(), clearAllOfflineCache(), encryptObject(), getEncryptionKey() (+10 more)

### Community 34 - "devDependencies"
Cohesion: 0.11
Nodes (19): devDependencies, eslint, eslint-config-next, fake-indexeddb, happy-dom, @heroicons/react, msw, @playwright/test (+11 more)

### Community 35 - "vitest"
Cohesion: 0.13
Nodes (10): peerProducts, products, baseProps, MessageView, catalog, makeOpts(), renderP(), PRODUCT_PAGE_SIZE (+2 more)

### Community 36 - "uiStore ts"
Cohesion: 0.17
Nodes (12): AppearanceControls(), mocks, ZoomedDpModal(), Moon, Sun, ACCENTS, apply(), ThemeMode (+4 more)

### Community 37 - "server ts"
Cohesion: 0.16
Nodes (11): renderAuth(), me, renderSearch(), users, mountN(), notifOpts(), handlers, me (+3 more)

### Community 38 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 39 - "index tsx"
Cohesion: 0.17
Nodes (15): COLORS, CustomerList(), CustomerRow, formatCurrency(), formatDate(), getInitials(), getTier(), Tier (+7 more)

### Community 40 - "ChatCRM Deployment Operations Manual"
Cohesion: 0.19
Nodes (17): Deploy to Development (chatcrmtest.hokoriam.com), Deploy to Production (chatcrm.hokoriam.com), CI/CD Deployment Pipeline (GitHub Actions), deploy-dev.py SSH deploy script, deploy-prod.py SSH deploy script, ChatCRM Deployment & Operations Manual, PM2 process manager (frontend), Systemd FastAPI backend services (+9 more)

### Community 41 - "useChat test ts"
Cohesion: 0.16
Nodes (6): conv7, makeDeps(), renderChat(), setNavigatorOnline(), user, FakeWebSocket

### Community 42 - "scripts"
Cohesion: 0.12
Nodes (15): author, description, keywords, license, name, scripts, build:frontend, deploy:all (+7 more)

### Community 43 - "ChatCRM Frontend Architecture UI Guide"
Cohesion: 0.20
Nodes (15): 121 endpoints across 11 routers, Custom React hooks (useChat, useWebSocket, ...), Glassmorphism design system tokens (v1), ChatCRM Frontend Architecture & UI Guide, Banned anti-patterns list, Terracotta + Slate design system, ChatCRM Design System spec (design.md), 4+1 mobile tab bar navigation (+7 more)

### Community 44 - "dependencies"
Cohesion: 0.13
Nodes (15): dependencies, @base-ui/react, class-variance-authority, clsx, next, @radix-ui/react-slot, react, react-dom (+7 more)

### Community 45 - "page tsx"
Cohesion: 0.15
Nodes (8): nextConfig, metadata, sections, metadata, sections, LegalFooter(), next, ref_next_link

### Community 46 - "timezone ts"
Cohesion: 0.37
Nodes (9): ProfileTab(), formatToLocaleDateString(), formatToLocaleString(), formatToLocaleTimeString(), getActiveTimezone(), getAllTimezones(), getSystemTimezone(), parseDateSafe() (+1 more)

### Community 47 - "ShellSkeleton tsx"
Cohesion: 0.15
Nodes (3): CONTENT_BY_TAB, SIDEBAR_GROUPS, pathToTab

### Community 48 - "ChatCRM REST API WebSocket Reference"
Cohesion: 0.24
Nodes (12): python-jose JWT library, Admin API Router (DB explorer), Auth API Router (auth.py), ChatCRM REST API & WebSocket Reference, Invoices API Router, Orders API Router, Quotations API Router, JWT authentication & token lifecycle (+4 more)

### Community 49 - "vitest setup ts"
Cohesion: 0.20
Nodes (4): setupFakeIndexedDB(), MemoryStorage, ref_fake_indexeddb_auto, ref_testing_library_jest_dom_vitest

### Community 50 - "docs README knowledge base entry"
Cohesion: 0.27
Nodes (11): docs-update.md AI Agent Rule, docs/ Single-Folder Context Hub, sync_docs.py documentation synchronizer, ChatCRM System Architecture & Technical Design, RBAC 4-tier role hierarchy, UserRole enum (CUSTOMER/BUSINESS/ADMIN/SUPER_ADMIN), Repo directory & responsibilities map, ChatCRM Full Codebase Directory Structure (+3 more)

### Community 51 - "backend requirements txt dependency manifest"
Cohesion: 0.20
Nodes (10): Alembic database migrations, backend/requirements.txt dependency manifest, FastAPI 0.116.1, pywebpush (WebPush VAPID), ReportLab PDF generation, SQLAlchemy 2.0 ORM, PDF Invoice Generation Engine, WebPush VAPID notification service (+2 more)

### Community 52 - "manifest json"
Cohesion: 0.20
Nodes (9): background_color, description, display, icons, name, orientation, short_name, start_url (+1 more)

### Community 54 - "scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, lint, start, test, test:coverage, test:watch

### Community 55 - "call"
Cohesion: 0.43
Nodes (4): send_wrapper(), Receive, Scope, Send

### Community 57 - "useOfflineQueue test ts"
Cohesion: 0.47
Nodes (4): makeSetMessages(), renderQueue(), SetMessagesFn, setNavigatorOnline()

### Community 58 - "useWebSocket test ts"
Cohesion: 0.53
Nodes (4): buildOptions(), makeSetter(), renderWs(), useWebSocket()

### Community 59 - "eslint config mjs"
Cohesion: 0.40
Nodes (4): eslintConfig, ref_eslint_config, ref_eslint_config_next_core_web_vitals, ref_eslint_config_next_typescript

### Community 61 - "useAppData test ts"
Cohesion: 0.70
Nodes (3): baseOpts(), renderD(), makeQueryWrapper()

### Community 62 - "WebSocket Connection Manager real time chat"
Cohesion: 0.67
Nodes (3): Chat API Router + WebSocket /ws/chat, WebSocket Connection Manager (real-time chat), Message status ticks (sent/delivered/read)

## Knowledge Gaps
- **282 isolated node(s):** `deploy-dev.sh script`, `promote-prod.sh script`, `setup-vps.sh script`, `$schema`, `style` (+277 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 509 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `DashboardShell tsx`, `hero icons tsx`, `index ts`, `page tsx`, `AppProvider tsx`, `utils ts`, `cn`, `AppContext tsx`, `index tsx`, `index tsx`, `package json`, `CommandPalette tsx`, `notificationStore ts`, `useChat ts`, `index tsx`, `layout tsx`, `validation ts`, `uiStore ts`, `index tsx`, `ShellSkeleton tsx`, `useAppData test ts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Why does `User` connect `User` to `models py`, `admin py`, `auth py`, `Quotation`, `test currency py`, `Notification`, `Product`, `Order`, `services py`, `optimize image if needed`, `hash password`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Why does `cn()` connect `cn` to `DashboardShell tsx`, `hero icons tsx`, `uiStore ts`, `page tsx`, `index tsx`, `utils ts`, `timezone ts`, `react`, `index tsx`, `index tsx`, `CommandPalette tsx`, `InvoicesTab`, `index tsx`, `layout tsx`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Are the 137 inferred relationships involving `User` (e.g. with `get_current_user()` and `require_roles()`) actually correct?**
  _`User` has 137 INFERRED edges - model-reasoned connections that need verification._
- **Are the 27 inferred relationships involving `Product` (e.g. with `delete_user()` and `get_analytics()`) actually correct?**
  _`Product` has 27 INFERRED edges - model-reasoned connections that need verification._
- **Are the 39 inferred relationships involving `UserRole` (e.g. with `seed_admin_user()` and `create_admin_user()`) actually correct?**
  _`UserRole` has 39 INFERRED edges - model-reasoned connections that need verification._
- **What connects `deploy-dev.sh script`, `promote-prod.sh script`, `setup-vps.sh script` to the rest of the system?**
  _282 weakly-connected nodes found - possible documentation gaps or missing edges._