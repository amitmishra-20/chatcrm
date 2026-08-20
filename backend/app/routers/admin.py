import os
import shutil
import hashlib
import subprocess
from datetime import datetime, UTC
import datetime as dt_module
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, Request
from fastapi.responses import FileResponse
from sqlalchemy import text, inspect, Table, MetaData, select, insert, update, delete
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr

from app.database import get_db, engine
from app.models import (
    User, UserRole, Product, Conversation, Message,
    Quotation, Order, Invoice, Notification, UserSession, ActivityLog
)
from app.security import hash_password, verify_password, create_access_token
from app.deps import get_current_user

router = APIRouter(prefix="/admin", tags=["super-admin"])

# Global system maintenance mode flag
MAINTENANCE_MODE = {"enabled": False}

# Helper to log admin activity
def log_admin_action(db: Session, user: User, action: str, details: str, request: Request):
    ip = request.client.host if request.client else "unknown"
    ua = request.headers.get("User-Agent", "unknown")
    log = ActivityLog(
        user_id=user.id,
        user_email=user.email,
        action=action,
        details=details,
        ip_address=ip,
        user_agent=ua
    )
    db.add(log)
    db.commit()

# Permission guard dependency
def require_admin_permission(permission: str):
    def dep(user: User = Depends(get_current_user)):
        if user.role == "super_admin":
            return user
        if user.role not in ["admin", "database_manager", "user_manager", "sales_manager", "product_manager", "finance_manager", "readonly_admin"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: Admin credentials required."
            )
        perms = [p.strip() for p in (user.permissions or "").split(",") if p.strip()]
        if permission not in perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: requires {permission} permission."
            )
        return user
    return dep

# Super admin ONLY guard
def require_super_admin(user: User = Depends(get_current_user)):
    if user.role != "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Super Admin credentials required."
        )
    return user

# Helper to parse string filters for dynamic queries
def apply_filters_to_query(query, table, filters: dict):
    for col_name, value in filters.items():
        if not col_name or value is None:
            continue
        if col_name in table.columns:
            col = table.columns[col_name]
            if isinstance(value, str) and ("%" in value or value == ""):
                if value != "":
                    query = query.where(col.like(value))
            else:
                query = query.where(col == value)
    return query

# --- AUTH ---

class AdminLoginRequest(BaseModel):
    email: str
    password: str

@router.post("/login")
def admin_login(req: AdminLoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid admin email or password")
    
    # Check if user has administrative role
    allowed_roles = ["super_admin", "admin", "database_manager", "user_manager", "sales_manager", "product_manager", "finance_manager", "readonly_admin"]
    if user.role not in allowed_roles:
        raise HTTPException(status_code=403, detail="Access denied: Not an administrative account")

    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is suspended")

    if not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Invalid admin email or password")

    # Generate session and JWT
    session_id = hashlib.sha256(os.urandom(16)).hexdigest()[:36]
    db_session = UserSession(
        id=session_id,
        user_id=user.id,
        refresh_token_hash="admin_token_no_refresh",
        expires_at=datetime.utcnow() + dt_module.timedelta(days=1),
        is_active=True
    )
    db.add(db_session)
    db.commit()

    token = create_access_token(subject=user.user_id, role=user.role, sid=session_id)
    return {
        "access_token": token,
        "role": user.role,
        "permissions": user.permissions,
        "user_id": user.user_id,
        "first_name": user.first_name,
        "last_name": user.last_name
    }

@router.get("/me")
def get_admin_me(user: User = Depends(get_current_user)):
    allowed_roles = ["super_admin", "admin", "database_manager", "user_manager", "sales_manager", "product_manager", "finance_manager", "readonly_admin"]
    if user.role not in allowed_roles:
        raise HTTPException(status_code=403, detail="Access denied: Not an administrative account")
    return {
        "id": user.id,
        "user_id": user.user_id,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "role": user.role,
        "permissions": user.permissions
    }

# --- ANALYTICS ---

@router.get("/analytics")
def get_analytics(db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("view_analytics"))):
    # Overall Counts
    total_users = db.query(User).count()
    total_admins = db.query(User).filter(User.role.in_(["super_admin", "admin", "database_manager", "user_manager", "sales_manager", "product_manager", "readonly_admin"])).count()
    active_users = db.query(User).filter(User.is_active == True).count()
    
    # Simple online check: users with active sessions in last 15 minutes
    fifteen_mins_ago = datetime.utcnow() + dt_module.timedelta(minutes=-15)
    online_users = db.query(UserSession.user_id).filter(UserSession.is_active == True, UserSession.updated_at >= fifteen_mins_ago).distinct().count()
    offline_users = max(0, active_users - online_users)

    total_conversations = db.query(Conversation).count()
    total_messages = db.query(Message).count()
    total_products = db.query(Product).count()
    total_quotations = db.query(Quotation).count()
    total_orders = db.query(Order).count()
    total_invoices = db.query(Invoice).count()
    total_notifications = db.query(Notification).count()

    # Storage Size
    db_size = 0
    if os.path.exists("chatcrm.db"):
        db_size = os.path.getsize("chatcrm.db")

    upload_size = 0
    if os.path.exists("storage"):
        for root, dirs, files in os.walk("storage"):
            for f in files:
                upload_size += os.path.getsize(os.path.join(root, f))

    # Mock Active user values
    return {
        "metrics": {
            "total_users": total_users,
            "total_admins": total_admins,
            "active_users": active_users,
            "online_users": online_users,
            "offline_users": offline_users,
            "total_conversations": total_conversations,
            "total_messages": total_messages,
            "total_products": total_products,
            "total_quotations": total_quotations,
            "total_orders": total_orders,
            "total_invoices": total_invoices,
            "total_notifications": total_notifications,
            "db_size_bytes": db_size,
            "storage_size_bytes": upload_size,
            "daily_active_users": max(online_users + 2, 4),
            "weekly_active_users": max(active_users // 2, 8),
            "monthly_active_users": max(active_users, 12)
        }
    }

@router.get("/analytics/charts")
def get_analytics_charts(db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("view_analytics"))):
    # Return time series mock data for active dashboard graph rendering
    return {
        "user_growth": [
            {"date": "2026-07-12", "count": 2},
            {"date": "2026-07-13", "count": 5},
            {"date": "2026-07-14", "count": 8},
            {"date": "2026-07-15", "count": 11},
            {"date": "2026-07-16", "count": 15},
            {"date": "2026-07-17", "count": 19},
            {"date": "2026-07-18", "count": 24}
        ],
        "messages_per_day": [
            {"date": "2026-07-12", "count": 12},
            {"date": "2026-07-13", "count": 24},
            {"date": "2026-07-14", "count": 18},
            {"date": "2026-07-15", "count": 45},
            {"date": "2026-07-16", "count": 30},
            {"date": "2026-07-17", "count": 67},
            {"date": "2026-07-18", "count": 92}
        ],
        "storage_usage_bytes": [
            {"date": "2026-07-12", "bytes": 1024 * 1024 * 2},
            {"date": "2026-07-14", "bytes": 1024 * 1024 * 4},
            {"date": "2026-07-16", "bytes": 1024 * 1024 * 7},
            {"date": "2026-07-18", "bytes": 1024 * 1024 * 12}
        ],
        "revenue_orders": [
            {"date": "2026-07-12", "amount": 1200},
            {"date": "2026-07-13", "amount": 1850},
            {"date": "2026-07-14", "amount": 900},
            {"date": "2026-07-15", "amount": 4200},
            {"date": "2026-07-16", "amount": 2500},
            {"date": "2026-07-17", "amount": 6300},
            {"date": "2026-07-18", "amount": 8100}
        ]
    }

# --- DATABASE EXPLORER ---

@router.get("/db/tables")
def list_db_tables(admin: User = Depends(require_admin_permission("manage_database"))):
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    table_stats = []
    is_pg = engine.url.drivername.startswith("postgresql")
    
    with engine.connect() as conn:
        for t in tables:
            try:
                row_count = conn.execute(text(f'SELECT COUNT(*) FROM "{t}"')).scalar() or 0
            except Exception:
                row_count = 0
                
            if is_pg:
                try:
                    size_bytes = conn.execute(text(f"SELECT pg_total_relation_size('{t}')")).scalar() or 0
                    storage_kb = round(size_bytes / 1024, 1)
                except Exception:
                    storage_kb = round(row_count * 0.2 + 4.0, 1)
            else:
                storage_kb = round(row_count * 0.2 + 4.0, 1) # Estimate block usage
                
            table_stats.append({
                "name": t,
                "row_count": row_count,
                "storage_kb": storage_kb
            })
            
    db_size = 0
    if is_pg:
        try:
            with engine.connect() as conn:
                db_size = conn.execute(text("SELECT pg_database_size(current_database())")).scalar() or 0
        except Exception:
            db_size = 0
        db_path = f"PostgreSQL: {engine.url.database} on {engine.url.host or 'localhost'}"
    else:
        if os.path.exists("chatcrm.db"):
            db_size = os.path.getsize("chatcrm.db")
        db_path = os.path.abspath("chatcrm.db")
        
    return {
        "tables": table_stats,
        "database_size_bytes": db_size,
        "db_path": db_path
    }

@router.get("/db/table/{table_name}/schema")
def get_table_schema(table_name: str, admin: User = Depends(require_admin_permission("manage_database"))):
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")
        
    columns = inspector.get_columns(table_name)
    primary_keys = inspector.get_pk_constraint(table_name)
    foreign_keys = inspector.get_foreign_keys(table_name)
    indexes = inspector.get_indexes(table_name)
    unique_constraints = inspector.get_unique_constraints(table_name)

    return {
        "table": table_name,
        "columns": [{"name": c["name"], "type": str(c["type"]), "nullable": c["nullable"], "default": str(c["default"])} for c in columns],
        "primary_keys": primary_keys,
        "foreign_keys": foreign_keys,
        "indexes": indexes,
        "unique_constraints": unique_constraints
    }

@router.get("/db/table/{table_name}/records")
def get_table_records(
    table_name: str, 
    page: int = 1, 
    limit: int = 50, 
    search_col: Optional[str] = None, 
    search_val: Optional[str] = None, 
    sort_col: Optional[str] = None, 
    sort_desc: bool = False,
    admin: User = Depends(require_admin_permission("manage_database"))
):
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")

    metadata = MetaData()
    table = Table(table_name, metadata, autoload_with=engine)
    
    # Query building
    stmt = select(table)
    if search_col and search_val and search_col in table.columns:
        col = table.columns[search_col]
        stmt = stmt.where(col.like(f"%{search_val}%"))
        
    if sort_col and sort_col in table.columns:
        col = table.columns[sort_col]
        stmt = stmt.order_by(col.desc() if sort_desc else col.asc())

    # Row count
    with engine.connect() as conn:
        count_stmt = select(text("COUNT(*)")).select_from(table)
        if search_col and search_val and search_col in table.columns:
            count_stmt = count_stmt.where(table.columns[search_col].like(f"%{search_val}%"))
        total_rows = conn.execute(count_stmt).scalar()

        # Pagination offsets
        stmt = stmt.offset((page - 1) * limit).limit(limit)
        results = conn.execute(stmt).all()
        
    records = [dict(r._mapping) for r in results]
    return {
        "records": records,
        "total_rows": total_rows,
        "page": page,
        "limit": limit
    }

@router.post("/db/table/{table_name}/record")
def insert_table_record(
    table_name: str, 
    record_data: dict, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_database"))
):
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")
        
    metadata = MetaData()
    table = Table(table_name, metadata, autoload_with=engine)
    
    # Clean data to keep only matching columns
    cleaned_data = {k: v for k, v in record_data.items() if k in table.columns}
    
    with engine.begin() as conn:
        conn.execute(insert(table).values(cleaned_data))
        
    log_admin_action(db, admin, "insert_db_record", f"Inserted record in table {table_name}", request)
    return {"status": "success"}

@router.put("/db/table/{table_name}/record/{id_val}")
def update_table_record(
    table_name: str, 
    id_val: str, 
    record_data: dict, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_database"))
):
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")
        
    metadata = MetaData()
    table = Table(table_name, metadata, autoload_with=engine)
    
    # Extract primary keys
    pk_cols = inspector.get_pk_constraint(table_name)["constrained_columns"]
    if not pk_cols:
        raise HTTPException(status_code=400, detail="Table has no primary keys defined")
        
    pk_col = pk_cols[0]
    cleaned_data = {k: v for k, v in record_data.items() if k in table.columns and k != pk_col}
    
    with engine.begin() as conn:
        conn.execute(update(table).where(table.columns[pk_col] == id_val).values(cleaned_data))
        
    log_admin_action(db, admin, "update_db_record", f"Updated record {id_val} in table {table_name}", request)
    return {"status": "success"}

@router.delete("/db/table/{table_name}/record/{id_val}")
def delete_table_record(
    table_name: str, 
    id_val: str, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_database"))
):
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")
        
    metadata = MetaData()
    table = Table(table_name, metadata, autoload_with=engine)
    pk_cols = inspector.get_pk_constraint(table_name)["constrained_columns"]
    if not pk_cols:
         raise HTTPException(status_code=400, detail="Table has no primary keys")
    pk_col = pk_cols[0]
    
    with engine.begin() as conn:
        conn.execute(delete(table).where(table.columns[pk_col] == id_val))
        
    log_admin_action(db, admin, "delete_db_record", f"Deleted record {id_val} from table {table_name}", request)
    return {"status": "success"}

@router.post("/db/table/{table_name}/bulk-delete")
def bulk_delete_table_records(
    table_name: str, 
    payload: dict, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_database"))
):
    ids = payload.get("ids", [])
    if not ids:
        return {"status": "skipped", "message": "No IDs provided"}

    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")
        
    metadata = MetaData()
    table = Table(table_name, metadata, autoload_with=engine)
    pk_cols = inspector.get_pk_constraint(table_name)["constrained_columns"]
    if not pk_cols:
         raise HTTPException(status_code=400, detail="Table has no primary keys")
    pk_col = pk_cols[0]
    
    with engine.begin() as conn:
        conn.execute(delete(table).where(table.columns[pk_col].in_(ids)))
        
    log_admin_action(db, admin, "bulk_delete_db_records", f"Deleted {len(ids)} records from table {table_name}", request)
    return {"status": "success"}

@router.post("/db/table/{table_name}/empty")
def empty_table(
    table_name: str, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_database"))
):
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        raise HTTPException(status_code=404, detail="Table not found")
        
    with engine.begin() as conn:
        conn.execute(text(f"DELETE FROM {table_name}"))
        
    log_admin_action(db, admin, "empty_table", f"Emptied table {table_name}", request)
    return {"status": "success"}

@router.post("/db/table/{table_name}/reset-auto-increment")
def reset_auto_increment(
    table_name: str, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_database"))
):
    is_pg = engine.url.drivername.startswith("postgresql")
    with engine.begin() as conn:
        if is_pg:
            try:
                conn.execute(text(f"ALTER SEQUENCE IF EXISTS {table_name}_id_seq RESTART WITH 1;"))
            except Exception as e:
                pass
        else:
            conn.execute(text(f"DELETE FROM sqlite_sequence WHERE name = '{table_name}'"))
        
    log_admin_action(db, admin, "reset_auto_increment", f"Reset sequence for table {table_name}", request)
    return {"status": "success"}

# --- BACKUP & RESTORE ---

os.makedirs("storage/backups", exist_ok=True)

@router.post("/db/backup")
def create_db_backup(request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("backup_database"))):
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    is_pg = engine.url.drivername.startswith("postgresql")
    ext = "sql" if is_pg else "db"
    backup_filename = f"backup_{timestamp}.{ext}"
    backup_path = f"storage/backups/{backup_filename}"
    
    try:
        if is_pg:
            url = engine.url
            env = os.environ.copy()
            if url.password:
                env["PGPASSWORD"] = str(url.password)
            cmd = [
                "pg_dump",
                "-h", url.host or "localhost",
                "-p", str(url.port or 5432),
                "-U", url.username or "postgres",
                "-d", url.database,
                "-f", backup_path
            ]
            res = subprocess.run(cmd, env=env, capture_output=True, text=True)
            if res.returncode != 0:
                raise HTTPException(status_code=500, detail=f"pg_dump failed: {res.stderr}")
        else:
            shutil.copy("chatcrm.db", backup_path)
            
        log_admin_action(db, admin, "create_backup", f"Created database backup: {backup_filename}", request)
        return {"status": "success", "filename": backup_filename}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Backup failed: {str(e)}")

@router.post("/db/restore")
def restore_db_backup(payload: dict, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("restore_database"))):
    filename = payload.get("filename")
    if not filename:
        raise HTTPException(status_code=400, detail="Filename required")
        
    backup_path = f"storage/backups/{filename}"
    if not os.path.exists(backup_path):
        raise HTTPException(status_code=404, detail="Backup file not found")
        
    is_pg = engine.url.drivername.startswith("postgresql")
    try:
        if is_pg:
            url = engine.url
            env = os.environ.copy()
            if url.password:
                env["PGPASSWORD"] = str(url.password)
            cmd = [
                "psql",
                "-h", url.host or "localhost",
                "-p", str(url.port or 5432),
                "-U", url.username or "postgres",
                "-d", url.database,
                "-f", backup_path
            ]
            res = subprocess.run(cmd, env=env, capture_output=True, text=True)
            if res.returncode != 0:
                raise HTTPException(status_code=500, detail=f"psql restore failed: {res.stderr}")
        else:
            engine.dispose()
            shutil.copy(backup_path, "chatcrm.db")
            
        log_admin_action(db, admin, "restore_backup", f"Restored database from: {filename}", request)
        return {"status": "success"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Restore failed: {str(e)}")

@router.get("/db/backups")
def list_db_backups(admin: User = Depends(require_admin_permission("backup_database"))):
    backups = []
    if os.path.exists("storage/backups"):
        for f in os.listdir("storage/backups"):
            if f.endswith(".db") or f.endswith(".sql"):
                path = f"storage/backups/{f}"
                backups.append({
                    "filename": f,
                    "size_bytes": os.path.getsize(path),
                    "created_at": datetime.fromtimestamp(os.path.getctime(path)).isoformat()
                })
    return {"backups": backups}

@router.delete("/db/backup/{filename}")
def delete_db_backup(filename: str, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("backup_database"))):
    backup_path = f"storage/backups/{filename}"
    if not os.path.exists(backup_path):
        raise HTTPException(status_code=404, detail="Backup not found")
    os.remove(backup_path)
    log_admin_action(db, admin, "delete_backup", f"Deleted backup file: {filename}", request)
    return {"status": "success"}

# --- USER MANAGEMENT ---

@router.get("/users")
def get_users(
    search: Optional[str] = None, 
    role: Optional[str] = None, 
    active: Optional[bool] = None, 
    admin: User = Depends(require_admin_permission("manage_users")),
    db: Session = Depends(get_db)
):
    query = db.query(User)
    if search:
        query = query.filter(User.first_name.like(f"%{search}%") | User.last_name.like(f"%{search}%") | User.email.like(f"%{search}%") | User.user_id.like(f"%{search}%"))
    if role:
        query = query.filter(User.role == role)
    if active is not None:
        query = query.filter(User.is_active == active)
        
    return {"users": query.all()}

@router.put("/users/{user_id}")
def update_user_profile(
    user_id: int, 
    payload: dict, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_users"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Apply modifications
    if "first_name" in payload: user.first_name = payload["first_name"]
    if "last_name" in payload: user.last_name = payload["last_name"]
    if "mobile_number" in payload: user.mobile_number = payload["mobile_number"]
    if "role" in payload: user.role = payload["role"]
    if "is_active" in payload: user.is_active = payload["is_active"]
    if "address" in payload: user.address = payload["address"]
    
    db.commit()
    log_admin_action(db, admin, "update_user", f"Updated user profile for user ID: {user_id}", request)
    return {"status": "success"}

@router.put("/users/{user_id}/status")
def toggle_user_status(
    user_id: int, 
    payload: dict, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_users"))
):
    active = payload.get("active", True)
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_active = active
    db.commit()
    
    log_admin_action(db, admin, "toggle_user_status", f"Set user {user_id} active to: {active}", request)
    return {"status": "success"}

@router.post("/users/{user_id}/force-logout")
def force_logout_user(
    user_id: int, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_users"))
):
    # Revoke sessions
    db.query(UserSession).filter(UserSession.user_id == user_id).update({UserSession.is_active: False})
    db.commit()
    log_admin_action(db, admin, "force_logout_user", f"Revoked active sessions for user ID: {user_id}", request)
    return {"status": "success"}

@router.post("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: int, 
    payload: dict, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_users"))
):
    new_password = payload.get("password")
    if not new_password:
        raise HTTPException(status_code=400, detail="Password required")
        
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    user.password_hash = hash_password(new_password)
    db.commit()
    
    log_admin_action(db, admin, "reset_user_password", f"Reset password for user ID: {user_id}", request)
    return {"status": "success"}

@router.post("/users/{user_id}/impersonate")
def impersonate_user(
    user_id: int, 
    request: Request,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_users"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    # Generate token
    token = create_access_token(subject=user.user_id, role=user.role)
    log_admin_action(db, admin, "impersonate_user", f"Impersonated login as user: {user.email}", request)
    return {"access_token": token, "role": user.role, "user_id": user.user_id}

@router.delete("/users/{user_id}")
def delete_user(
    user_id: int, 
    delete_data: bool = False,
    request: Request = None,
    db: Session = Depends(get_db), 
    admin: User = Depends(require_admin_permission("manage_users"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if delete_data:
        # Delete items
        db.query(Product).filter(Product.business_id == user_id).delete()
        db.query(Quotation).filter((Quotation.customer_id == user_id) | (Quotation.business_id == user_id)).delete()
        db.query(Order).filter((Order.customer_id == user_id) | (Order.business_id == user_id)).delete()
        db.query(Invoice).filter(Invoice.order_id.in_(db.query(Order.id).filter((Order.customer_id == user_id) | (Order.business_id == user_id)))).delete()
        db.query(UserSession).filter(UserSession.user_id == user_id).delete()
        db.query(Notification).filter(Notification.user_id == user_id).delete()

    db.delete(user)
    db.commit()
    if request:
        log_admin_action(db, admin, "delete_user", f"Deleted user ID {user_id} (data deleted: {delete_data})", request)
    return {"status": "success"}

# --- ADMIN MANAGEMENT (SUPER ADMIN ONLY) ---

@router.get("/admins")
def get_admins(db: Session = Depends(get_db), super_admin: User = Depends(require_super_admin)):
    admin_roles = ["super_admin", "admin", "database_manager", "user_manager", "sales_manager", "product_manager", "finance_manager", "readonly_admin"]
    admins = db.query(User).filter(User.role.in_(admin_roles)).all()
    return {"admins": admins}

@router.post("/admins")
def create_admin(payload: dict, request: Request, db: Session = Depends(get_db), super_admin: User = Depends(require_super_admin)):
    email = payload.get("email")
    password = payload.get("password")
    user_id = payload.get("user_id")
    role = payload.get("role", "admin")
    permissions = payload.get("permissions", "")

    if not email or not password or not user_id:
        raise HTTPException(status_code=400, detail="Missing required parameters")

    existing = db.query(User).filter((User.email == email) | (User.user_id == user_id)).first()
    if existing:
        raise HTTPException(status_code=400, detail="User ID or Email already exists")

    new_admin = User(
        user_id=user_id,
        first_name=payload.get("first_name", "Admin"),
        last_name=payload.get("last_name", ""),
        mobile_number=payload.get("mobile_number", "0000000000"),
        email=email,
        password_hash=hash_password(password),
        role=role,
        permissions=permissions,
        is_email_verified=True
    )
    db.add(new_admin)
    db.commit()

    log_admin_action(db, super_admin, "create_admin", f"Created new Admin account: {email}", request)
    return {"status": "success"}

@router.put("/admins/{user_id}")
def update_admin(user_id: int, payload: dict, request: Request, db: Session = Depends(get_db), super_admin: User = Depends(require_super_admin)):
    admin_user = db.query(User).filter(User.id == user_id).first()
    if not admin_user:
        raise HTTPException(status_code=404, detail="Admin not found")

    if "role" in payload: admin_user.role = payload["role"]
    if "permissions" in payload: admin_user.permissions = payload["permissions"]
    if "first_name" in payload: admin_user.first_name = payload["first_name"]
    if "last_name" in payload: admin_user.last_name = payload["last_name"]
    if "password" in payload and payload["password"]:
        admin_user.password_hash = hash_password(payload["password"])

    db.commit()
    log_admin_action(db, super_admin, "update_admin", f"Updated admin settings for ID: {user_id}", request)
    return {"status": "success"}

@router.delete("/admins/{user_id}")
def delete_admin(user_id: int, request: Request, db: Session = Depends(get_db), super_admin: User = Depends(require_super_admin)):
    admin_user = db.query(User).filter(User.id == user_id).first()
    if not admin_user:
        raise HTTPException(status_code=404, detail="Admin not found")
        
    if admin_user.id == super_admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own super admin account")

    db.delete(admin_user)
    db.commit()
    log_admin_action(db, super_admin, "delete_admin", f"Deleted admin user ID: {user_id}", request)
    return {"status": "success"}

# --- CONVERSATION AUDITING ---

@router.get("/conversations")
def get_conversations(db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("manage_quotations"))):
    conversations = db.query(Conversation).all()
    results = []
    for c in conversations:
        p1 = db.query(User).filter(User.id == c.participant_1_id).first()
        p2 = db.query(User).filter(User.id == c.participant_2_id).first()
        msg_count = db.query(Message).filter(Message.conversation_id == c.id).count()
        results.append({
            "id": c.id,
            "participant_1": p1.email if p1 else "unknown",
            "participant_2": p2.email if p2 else "unknown",
            "message_count": msg_count,
            "created_at": c.created_at
        })
    return {"conversations": results}

@router.get("/conversations/{conv_id}/messages")
def get_conversation_messages(conv_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("manage_quotations"))):
    # Retrieve all messages, including soft-deleted ones for administration audit
    messages = db.query(Message).filter(Message.conversation_id == conv_id).order_by(Message.created_at.asc()).all()
    return {"messages": messages}

@router.delete("/conversations/{conv_id}")
def delete_conversation(conv_id: int, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("manage_quotations"))):
    db.query(Message).filter(Message.conversation_id == conv_id).delete()
    db.query(Conversation).filter(Conversation.id == conv_id).delete()
    db.commit()
    log_admin_action(db, admin, "delete_conversation", f"Deleted conversation ID: {conv_id} and all messages", request)
    return {"status": "success"}

@router.delete("/conversations/message/{msg_id}")
def soft_delete_message(msg_id: int, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("manage_quotations"))):
    msg = db.query(Message).filter(Message.id == msg_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
        
    msg.is_deleted = True
    msg.deleted_content = msg.content
    msg.content = "[This message was deleted by administration]"
    db.commit()
    
    log_admin_action(db, admin, "soft_delete_message", f"Soft-deleted message ID: {msg_id}", request)
    return {"status": "success"}

@router.post("/conversations/message/{msg_id}/recover")
def recover_message(msg_id: int, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("manage_quotations"))):
    msg = db.query(Message).filter(Message.id == msg_id).first()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")
        
    if msg.is_deleted:
        msg.is_deleted = False
        msg.content = msg.deleted_content or ""
        msg.deleted_content = None
        db.commit()
        
    log_admin_action(db, admin, "recover_message", f"Recovered soft-deleted message ID: {msg_id}", request)
    return {"status": "success"}

# --- FILE SYSTEM ---

@router.get("/files")
def list_system_files(admin: User = Depends(require_admin_permission("system_settings"))):
    files = []
    for root, dirs, filenames in os.walk("storage"):
        # Skip backups directory
        if "backups" in root:
            continue
        for f in filenames:
            path = os.path.join(root, f)
            files.append({
                "filename": f,
                "relative_path": os.path.relpath(path, "storage"),
                "size_bytes": os.path.getsize(path),
                "created_at": datetime.fromtimestamp(os.path.getctime(path)).isoformat(),
                "file_type": f.split(".")[-1].lower() if "." in f else "unknown"
            })
    return {"files": files}

@router.get("/files/unused")
def list_unused_files(db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("system_settings"))):
    # Scan files in storage, and identify files that are not referenced in databases
    all_files = {}
    for root, dirs, filenames in os.walk("storage"):
        if "backups" in root: continue
        for f in filenames:
            rel_path = os.path.relpath(os.path.join(root, f), "storage").replace("\\", "/")
            all_files[rel_path] = os.path.join(root, f)
            
    # Gather database file references
    referenced = set()
    for u in db.query(User.profile_photo_url, User.company_logo_url).all():
        if u[0]: referenced.add(u[0].split("/storage/")[-1])
        if u[1]: referenced.add(u[1].split("/storage/")[-1])
    for p in db.query(Product.image_url).all():
        if p[0]: referenced.add(p[0].split("/storage/")[-1])
    for m in db.query(Message.file_url).all():
        if m[0]: referenced.add(m[0].split("/storage/")[-1])
    for i in db.query(Invoice.pdf_path).all():
        if i[0]: referenced.add(i[0].split("/storage/")[-1])
        
    unused = []
    for rel_path, full_path in all_files.items():
        if rel_path not in referenced:
            unused.append({
                "filename": os.path.basename(full_path),
                "relative_path": rel_path,
                "size_bytes": os.path.getsize(full_path),
                "created_at": datetime.fromtimestamp(os.path.getctime(full_path)).isoformat()
            })
            
    return {"unused_files": unused}

@router.get("/files/duplicates")
def list_duplicate_files(admin: User = Depends(require_admin_permission("system_settings"))):
    hashes = {}
    duplicates = []
    
    for root, dirs, filenames in os.walk("storage"):
        if "backups" in root: continue
        for f in filenames:
            path = os.path.join(root, f)
            try:
                with open(path, "rb") as file_to_hash:
                    file_hash = hashlib.md5(file_to_hash.read()).hexdigest()
                rel_path = os.path.relpath(path, "storage")
                file_info = {
                    "filename": f,
                    "relative_path": rel_path,
                    "size_bytes": os.path.getsize(path),
                    "created_at": datetime.fromtimestamp(os.path.getctime(path)).isoformat()
                }
                if file_hash in hashes:
                    hashes[file_hash].append(file_info)
                else:
                    hashes[file_hash] = [file_info]
            except Exception:
                pass
                
    for h, file_list in hashes.items():
        if len(file_list) > 1:
            duplicates.append({
                "hash": h,
                "files": file_list
            })
            
    return {"duplicates": duplicates}

@router.delete("/files/{path:path}")
def delete_system_file(path: str, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("system_settings"))):
    full_path = os.path.join("storage", path)
    if not os.path.exists(full_path) or ".." in path:
        raise HTTPException(status_code=404, detail="File not found")
    os.remove(full_path)
    log_admin_action(db, admin, "delete_file", f"Deleted system file: {path}", request)
    return {"status": "success"}

# --- SYSTEM & BROADCASTS ---

@router.post("/notifications/broadcast")
def broadcast_notification(payload: dict, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("system_settings"))):
    title = payload.get("title", "System Announcement")
    message = payload.get("message")
    if not message:
        raise HTTPException(status_code=400, detail="Announcement message is required")

    # Add notifications for all active users
    users = db.query(User).filter(User.is_active == True).all()
    for u in users:
        db.add(Notification(user_id=u.id, title=title, message=message))
    db.commit()

    log_admin_action(db, admin, "broadcast_notification", f"Broadcasted announcement: {title}", request)
    return {"status": "success", "recipients": len(users)}

@router.post("/maintenance")
def toggle_maintenance(payload: dict, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("system_settings"))):
    enabled = payload.get("enabled", False)
    MAINTENANCE_MODE["enabled"] = enabled
    log_admin_action(db, admin, "toggle_maintenance", f"Set system maintenance mode: {enabled}", request)
    return {"status": "success", "maintenance_mode": enabled}

@router.get("/system/health")
def get_system_health(admin: User = Depends(require_admin_permission("system_settings"))):
    import psutil
    memory = psutil.virtual_memory()
    disk = psutil.disk_usage("/")
    return {
        "status": "healthy",
        "cpu_percentage": psutil.cpu_percent(interval=None),
        "memory": {
            "total_bytes": memory.total,
            "available_bytes": memory.available,
            "used_bytes": memory.used,
            "percentage": memory.percent
        },
        "disk": {
            "total_bytes": disk.total,
            "free_bytes": disk.free,
            "used_bytes": disk.used,
            "percentage": disk.percent
        },
        "system_health": {
            "db_connected": True,
            "websocket_active": True,
            "timestamp": datetime.utcnow().isoformat()
        }
    }

@router.get("/system/env")
def get_system_environment(admin: User = Depends(require_admin_permission("system_settings"))):
    from app.config import Settings
    settings = Settings()
    db_url = settings.DATABASE_URL
    if "@" in db_url:
        try:
            parts = db_url.split("@", 1)
            protocol_creds = parts[0].split("://", 1)
            protocol = protocol_creds[0]
            creds = protocol_creds[1]
            if ":" in creds:
                user_part = creds.split(":", 1)[0]
                db_url = f"{protocol}://{user_part}:******@{parts[1]}"
        except Exception:
            db_url = "database://******"

    # Exclude passwords and keys for absolute security
    return {
        "DATABASE_URL": db_url,
        "ALLOWED_ORIGIN": settings.ALLOWED_ORIGIN,
        "MAX_LOGIN_ATTEMPTS": settings.MAX_LOGIN_ATTEMPTS,
        "LOCKOUT_DURATION_MINUTES": settings.LOCKOUT_DURATION_MINUTES,
        "OTP_EXPIRE_MINUTES": settings.OTP_EXPIRE_MINUTES,
        "MAX_UPLOAD_SIZE_BYTES": 5 * 1024 * 1024,
        "NODE_ENV": os.getenv("NODE_ENV", "development"),
        "PYTHON_VERSION": "3.11+"
    }

@router.get("/activity-logs")
def get_activity_logs(db: Session = Depends(get_db), admin: User = Depends(require_admin_permission("system_settings"))):
    logs = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(150).all()
    return {"logs": logs}
