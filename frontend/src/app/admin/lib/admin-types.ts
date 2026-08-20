// Configurable Admin Permission tokens
export const ALL_PERMISSIONS = [
  { value: "manage_users", label: "Manage Users" },
  { value: "manage_database", label: "Manage Database" },
  { value: "manage_products", label: "Manage Products" },
  { value: "manage_orders", label: "Manage Orders" },
  { value: "manage_quotations", label: "Manage Quotations" },
  { value: "manage_invoices", label: "Manage Invoices" },
  { value: "view_analytics", label: "View Analytics" },
  { value: "backup_database", label: "Backup Database" },
  { value: "restore_database", label: "Restore Database" },
  { value: "system_settings", label: "System Settings" },
];

export const ADMIN_ROLES = [
  { value: "super_admin", label: "Super Admin" },
  { value: "admin", label: "Standard Admin" },
  { value: "database_manager", label: "Database Manager" },
  { value: "user_manager", label: "User Manager" },
  { value: "sales_manager", label: "Sales Manager" },
  { value: "product_manager", label: "Product Manager" },
  { value: "finance_manager", label: "Finance Manager" },
  { value: "readonly_admin", label: "Read-Only Admin" },
];

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type AdminRequest = <T = unknown>(path: string, method?: string, body?: unknown, customToken?: string) => Promise<T>;

export interface AdminUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

export interface AdminStats {
  total_users: number;
  active_users: number;
  total_admins: number;
  online_users: number;
  offline_users: number;
  total_quotations: number;
  total_orders: number;
  total_invoices: number;
  db_size_bytes: number;
  storage_size_bytes: number;
}

export interface ChartPoint {
  date?: string;
  count?: number;
}

export interface ChartsData {
  user_growth?: ChartPoint[];
  messages_per_day?: ChartPoint[];
}

export interface SchemaColumn {
  name: string;
}

export interface Schema {
  columns: SchemaColumn[];
}

export interface TableInfo {
  name: string;
  row_count: number;
  storage_kb: number;
}

export interface BackupFile {
  filename: string;
  size_bytes: number;
}

export interface TablesResponse {
  tables: TableInfo[];
  database_size_bytes?: number;
  db_path?: string;
}

export interface AdminUserRecord {
  id: number;
  user_id: number | string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
  permissions?: string;
}

export interface ConversationRecord {
  id: number;
  participant_1: string;
  participant_2: string;
  message_count: number;
}

export interface MessageRecord {
  id: number;
  sender_id: number | string;
  created_at: string;
  content: string;
  file_url?: string;
  is_deleted: boolean;
  deleted_content?: string;
}

export interface FileRecord {
  filename: string;
  relative_path: string;
  size_bytes: number;
}

export interface DuplicateGroup {
  hash: string;
  files: FileRecord[];
}

export interface HealthData {
  cpu_percentage?: number;
  memory?: {
    used_bytes: number;
    total_bytes: number;
  };
}

export interface LogRecord {
  id: number | string;
  action?: string;
  details: string;
  user_email: string;
  created_at: string;
  ip_address: string;
}
