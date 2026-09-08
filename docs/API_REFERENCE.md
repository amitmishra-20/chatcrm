# 🔌 ChatCRM REST API & WebSocket Reference

> **Auto-generated and Synchronized**: `2026-09-08 19:22:54 UTC`  
> **Total Registered Endpoints**: `121` across `11` routers  
> This document is automatically parsed from `backend/app/routers/*.py`.

---

## 📑 API Router Quick Navigation

- [**Admin API** (`admin.py`)](#admin-api-router)
- [**Auth API** (`auth.py`)](#auth-api-router)
- [**Chat API** (`chat.py`)](#chat-api-router)
- [**Dashboard API** (`dashboard.py`)](#dashboard-api-router)
- [**Invoices API** (`invoices.py`)](#invoices-api-router)
- [**Notifications API** (`notifications.py`)](#notifications-api-router)
- [**Orders API** (`orders.py`)](#orders-api-router)
- [**Products API** (`products.py`)](#products-api-router)
- [**Profile API** (`profile.py`)](#profile-api-router)
- [**Quotations API** (`quotations.py`)](#quotations-api-router)
- [**Search_Admin API** (`search_admin.py`)](#search_admin-api-router)

---

## <a id="admin-api-router"></a>📡 `Admin` API Router
**Source File**: `backend/app/routers/admin.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🔵 `POST` | `/login` | `admin_login()` | No description |
| 🟢 `GET` | `/me` | `get_admin_me()` | No description |
| 🟢 `GET` | `/analytics` | `get_analytics()` | No description |
| 🟢 `GET` | `/analytics/charts` | `get_analytics_charts()` | No description |
| 🟢 `GET` | `/db/tables` | `list_db_tables()` | No description |
| 🟢 `GET` | `/db/table/{table_name}/schema` | `get_table_schema()` | No description |
| 🟢 `GET` | `/db/table/{table_name}/records` | `get_table_records()` | No description |
| 🔵 `POST` | `/db/table/{table_name}/record` | `insert_table_record()` | No description |
| 🟡 `PUT` | `/db/table/{table_name}/record/{id_val}` | `update_table_record()` | No description |
| 🔴 `DELETE` | `/db/table/{table_name}/record/{id_val}` | `delete_table_record()` | No description |
| 🔵 `POST` | `/db/table/{table_name}/bulk-delete` | `bulk_delete_table_records()` | No description |
| 🔵 `POST` | `/db/table/{table_name}/empty` | `empty_table()` | No description |
| 🔵 `POST` | `/db/table/{table_name}/reset-auto-increment` | `reset_auto_increment()` | No description |
| 🔵 `POST` | `/db/backup` | `create_db_backup()` | No description |
| 🔵 `POST` | `/db/restore` | `restore_db_backup()` | No description |
| 🟢 `GET` | `/db/backups` | `list_db_backups()` | No description |
| 🔴 `DELETE` | `/db/backup/{filename}` | `delete_db_backup()` | No description |
| 🟢 `GET` | `/users` | `get_users()` | No description |
| 🟡 `PUT` | `/users/{user_id}` | `update_user_profile()` | No description |
| 🟡 `PUT` | `/users/{user_id}/status` | `toggle_user_status()` | No description |
| 🔵 `POST` | `/users/{user_id}/force-logout` | `force_logout_user()` | No description |
| 🔵 `POST` | `/users/{user_id}/reset-password` | `reset_user_password()` | No description |
| 🔵 `POST` | `/users/{user_id}/impersonate` | `impersonate_user()` | No description |
| 🔴 `DELETE` | `/users/{user_id}` | `delete_user()` | No description |
| 🟢 `GET` | `/admins` | `get_admins()` | No description |
| 🔵 `POST` | `/admins` | `create_admin()` | No description |
| 🟡 `PUT` | `/admins/{user_id}` | `update_admin()` | No description |
| 🔴 `DELETE` | `/admins/{user_id}` | `delete_admin()` | No description |
| 🟢 `GET` | `/conversations` | `get_conversations()` | No description |
| 🟢 `GET` | `/conversations/{conv_id}/messages` | `get_conversation_messages()` | No description |
| 🔴 `DELETE` | `/conversations/{conv_id}` | `delete_conversation()` | No description |
| 🔴 `DELETE` | `/conversations/message/{msg_id}` | `soft_delete_message()` | No description |
| 🔵 `POST` | `/conversations/message/{msg_id}/recover` | `recover_message()` | No description |
| 🟢 `GET` | `/files` | `list_system_files()` | No description |
| 🟢 `GET` | `/files/unused` | `list_unused_files()` | No description |
| 🟢 `GET` | `/files/duplicates` | `list_duplicate_files()` | No description |
| 🔴 `DELETE` | `/files/{path:path}` | `delete_system_file()` | No description |
| 🔵 `POST` | `/notifications/broadcast` | `broadcast_notification()` | No description |
| 🔵 `POST` | `/maintenance` | `toggle_maintenance()` | No description |
| 🟢 `GET` | `/system/health` | `get_system_health()` | No description |
| 🟢 `GET` | `/system/env` | `get_system_environment()` | No description |
| 🟢 `GET` | `/activity-logs` | `get_activity_logs()` | No description |

---

## <a id="auth-api-router"></a>📡 `Auth` API Router
**Source File**: `backend/app/routers/auth.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🟢 `GET` | `/me` | `me()` | No description |
| 🔵 `POST` | `/register` | `register()` | No description |
| 🔵 `POST` | `/verify-email` | `verify_email()` | No description |
| 🔵 `POST` | `/resend-verification` | `resend_verification()` | No description |
| 🔵 `POST` | `/login` | `login()` | No description |
| 🔵 `POST` | `/refresh` | `refresh()` | No description |
| 🔵 `POST` | `/logout` | `logout()` | No description |
| 🔵 `POST` | `/logout-all` | `logout_all()` | No description |
| 🟢 `GET` | `/sessions` | `get_sessions()` | No description |
| 🔴 `DELETE` | `/sessions/{session_id}` | `revoke_session()` | No description |
| 🔵 `POST` | `/forgot-password` | `forgot_password()` | No description |
| 🔵 `POST` | `/reset-password` | `reset_password()` | No description |
| 🔵 `POST` | `/create-admin` | `create_admin_user()` | No description |

---

## <a id="chat-api-router"></a>📡 `Chat` API Router
**Source File**: `backend/app/routers/chat.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🔵 `POST` | `/conversations/create` | `create_conversation()` | No description |
| 🟢 `GET` | `/conversations` | `list_conversations()` | No description |
| 🔵 `POST` | `/conversations/{conversation_id}/read` | `mark_conversation_as_read()` | No description |
| 🟢 `GET` | `/users/search` | `search_chat_users()` | No description |
| 🟢 `GET` | `/messages/{conversation_id}` | `get_messages()` | No description |
| 🔵 `POST` | `/messages/{conversation_id}` | `send_message()` | No description |
| 🟢 `GET` | `/conversations/{conversation_id}/quotations` | `list_conversation_quotations()` | No description |
| 🔵 `POST` | `/conversations/{conversation_id}/quotations` | `create_quotation_in_chat()` | No description |
| 🟣 `WEBSOCKET` | `/ws/chat/{conversation_id}` | `websocket_chat()` | No description |
| 🔵 `POST` | `/upload-file` | `upload_chat_file()` | No description |
| 🟢 `GET` | `/files/{file_name}` | `download_chat_file()` | No description |

---

## <a id="dashboard-api-router"></a>📡 `Dashboard` API Router
**Source File**: `backend/app/routers/dashboard.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🟢 `GET` | `/business` | `business_dashboard()` | No description |
| 🟢 `GET` | `/customer` | `customer_dashboard()` | No description |
| 🟢 `GET` | `/due-reminders` | `get_due_reminders()` | No description |

---

## <a id="invoices-api-router"></a>📡 `Invoices` API Router
**Source File**: `backend/app/routers/invoices.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🟡 `PATCH` | `/{invoice_id}/payment-status` | `update_payment_status()` | No description |
| 🔵 `POST` | `/{invoice_id}/pay` | `pay_invoice_customer()` | No description |
| 🔵 `POST` | `/generate/{order_id}` | `generate_invoice()` | No description |
| 🟢 `GET` | `/` | `list_invoices()` | No description |
| 🟢 `GET` | `/{invoice_number}/download` | `download_invoice()` | No description |
| 🔵 `POST` | `/{invoice_number}/share` | `share_invoice_to_customer()` | No description |
| 🟢 `GET` | `/public/{invoice_number}/pdf` | `download_public_invoice_pdf()` | No description |
| 🔵 `POST` | `/{invoice_number}/share-email` | `share_invoice_via_email()` | No description |

---

## <a id="notifications-api-router"></a>📡 `Notifications` API Router
**Source File**: `backend/app/routers/notifications.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🟢 `GET` | `/` | `list_notifications()` | No description |
| 🟡 `PATCH` | `/{notification_id}/read` | `mark_read()` | No description |
| 🟡 `PATCH` | `/read-all` | `mark_all_read()` | No description |
| 🟢 `GET` | `/unread-count` | `unread_count()` | No description |
| 🔴 `DELETE` | `/clear-all` | `clear_all_notifications()` | No description |
| 🟢 `GET` | `/vapid-public-key` | `get_vapid_public_key()` | No description |
| 🔵 `POST` | `/subscribe` | `subscribe_push()` | No description |
| 🔵 `POST` | `/unsubscribe` | `unsubscribe_push()` | No description |
| 🔵 `POST` | `/push/sync` | `sync_push_queue()` | No description |

---

## <a id="orders-api-router"></a>📡 `Orders` API Router
**Source File**: `backend/app/routers/orders.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🔵 `POST` | `/create` | `create_direct_order()` | No description |
| 🟢 `GET` | `/status-options` | `status_options()` | No description |
| 🟢 `GET` | `/` | `list_orders()` | No description |
| 🟢 `GET` | `/track/{tracking_number}` | `track_order()` | No description |
| 🟡 `PATCH` | `/{order_id}/status` | `update_status()` | No description |

---

## <a id="products-api-router"></a>📡 `Products` API Router
**Source File**: `backend/app/routers/products.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🔵 `POST` | `/` | `add_product()` | No description |
| 🔵 `POST` | `/upload-image` | `upload_product_image()` | No description |
| 🟢 `GET` | `/images/{file_name}` | `product_image()` | No description |
| 🟢 `GET` | `/` | `list_products()` | No description |
| 🔵 `POST` | `/bulk-upload` | `bulk_upload_products()` | No description |
| 🟡 `PUT` | `/{product_id}` | `update_product()` | No description |
| 🔴 `DELETE` | `/{product_id}` | `delete_product()` | No description |
| 🟢 `GET` | `/inventory/kpis` | `get_inventory_kpis()` | No description |
| 🟢 `GET` | `/{product_id}/stock-logs` | `get_product_stock_logs()` | No description |
| 🔵 `POST` | `/{product_id}/stock-adjust` | `adjust_product_stock()` | No description |

---

## <a id="profile-api-router"></a>📡 `Profile` API Router
**Source File**: `backend/app/routers/profile.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🟢 `GET` | `/me` | `get_my_profile()` | No description |
| 🟡 `PATCH` | `/me` | `update_my_profile()` | No description |
| 🔵 `POST` | `/upload-photo` | `upload_profile_photo()` | No description |
| 🔵 `POST` | `/upload-logo` | `upload_company_logo()` | No description |
| 🟢 `GET` | `/photos/{file_name}` | `download_profile_photo()` | No description |

---

## <a id="quotations-api-router"></a>📡 `Quotations` API Router
**Source File**: `backend/app/routers/quotations.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🔵 `POST` | `/` | `create_quotation()` | No description |
| 🟢 `GET` | `/` | `list_quotations()` | No description |
| 🟢 `GET` | `/{quotation_id}` | `quotation_details()` | No description |
| 🟢 `GET` | `/{quotation_id}/negotiations` | `list_negotiations()` | No description |
| 🔵 `POST` | `/{quotation_id}/negotiate` | `negotiate_quotation()` | No description |
| 🔵 `POST` | `/{quotation_id}/finalize` | `finalize_negotiation_offer()` | No description |
| 🔵 `POST` | `/{quotation_id}/respond` | `respond_to_quotation()` | No description |
| 🔵 `POST` | `/{quotation_id}/confirm-order` | `confirm_order_from_quotation()` | No description |
| 🟢 `GET` | `/{quotation_id}/pdf` | `download_quotation_pdf()` | No description |
| 🟢 `GET` | `/public/{quotation_id}/pdf` | `download_public_quotation_pdf()` | No description |
| 🔵 `POST` | `/{quotation_id}/share-email` | `share_quotation_via_email()` | No description |

---

## <a id="search_admin-api-router"></a>📡 `Search_Admin` API Router
**Source File**: `backend/app/routers/search_admin.py`  

| Method | Path | Handler Function | Summary |
| :--- | :--- | :--- | :--- |
| 🟢 `GET` | `/search` | `global_search()` | No description |
| 🟢 `GET` | `/admin/overview` | `admin_overview()` | No description |
| 🟡 `PATCH` | `/admin/users/{user_id}/suspend` | `suspend_user()` | No description |
| 🟡 `PATCH` | `/admin/users/{user_id}/activate` | `activate_user()` | No description |

---
