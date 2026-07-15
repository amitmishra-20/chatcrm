import sqlite3
import os
from datetime import datetime

def backup_db():
    db_file = "chatcrm.db"
    backup_dir = "storage/backups"
    
    if not os.path.exists(db_file):
        print(f"Error: Database file '{db_file}' not found.")
        return
        
    os.makedirs(backup_dir, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_file = os.path.join(backup_dir, f"chatcrm_backup_{timestamp}.db")
    
    try:
        conn = sqlite3.connect(db_file)
        backup_conn = sqlite3.connect(backup_file)
        
        with backup_conn:
            conn.backup(backup_conn)
            
        backup_conn.close()
        conn.close()
        print(f"Database backed up successfully to: {backup_file}")
    except Exception as e:
        print(f"Error during database backup: {e}")

if __name__ == "__main__":
    backup_db()
