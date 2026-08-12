"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Database,
  Users,
  Settings as SettingsIcon,
  Search,
  Plus,
  Trash2,
  RefreshCw,
  LogOut,
  Bell,
  MessageSquare,
  Shield,
  Folder,
  Paperclip,
  CheckCircle,
  UserCheck,
  Power,
  Play,
  Key,
  HardDrive
} from "@/components/icons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { formatToLocaleString, formatToLocaleTimeString } from "@/utils/timezone";
import { Badge } from "@/components/ui/badge";
import { LegalFooter } from "@/components/features/shell/LegalFooter";
import { toast, Toaster } from "sonner";

// Configurable Admin Permission tokens
const ALL_PERMISSIONS = [
  { value: "manage_users", label: "Manage Users" },
  { value: "manage_database", label: "Manage Database" },
  { value: "manage_products", label: "Manage Products" },
  { value: "manage_orders", label: "Manage Orders" },
  { value: "manage_quotations", label: "Manage Quotations" },
  { value: "manage_invoices", label: "Manage Invoices" },
  { value: "view_analytics", label: "View Analytics" },
  { value: "backup_database", label: "Backup Database" },
  { value: "restore_database", label: "Restore Database" },
  { value: "system_settings", label: "System Settings" }
];

const ADMIN_ROLES = [
  { value: "super_admin", label: "Super Admin" },
  { value: "admin", label: "Standard Admin" },
  { value: "database_manager", label: "Database Manager" },
  { value: "user_manager", label: "User Manager" },
  { value: "sales_manager", label: "Sales Manager" },
  { value: "product_manager", label: "Product Manager" },
  { value: "finance_manager", label: "Finance Manager" },
  { value: "readonly_admin", label: "Read-Only Admin" }
];

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

type AdminRequest = <T = unknown>(path: string, method?: string, body?: unknown, customToken?: string) => Promise<T>;

interface AdminUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

interface AdminStats {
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

interface ChartPoint {
  date?: string;
  count?: number;
}

interface ChartsData {
  user_growth?: ChartPoint[];
  messages_per_day?: ChartPoint[];
}

interface SchemaColumn {
  name: string;
}

interface Schema {
  columns: SchemaColumn[];
}

interface TableInfo {
  name: string;
  row_count: number;
  storage_kb: number;
}

interface BackupFile {
  filename: string;
  size_bytes: number;
}

interface TablesResponse {
  tables: TableInfo[];
  database_size_bytes?: number;
  db_path?: string;
}

interface AdminUserRecord {
  id: number;
  user_id: number | string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
  permissions?: string;
}

interface ConversationRecord {
  id: number;
  participant_1: string;
  participant_2: string;
  message_count: number;
}

interface MessageRecord {
  id: number;
  sender_id: number | string;
  created_at: string;
  content: string;
  file_url?: string;
  is_deleted: boolean;
  deleted_content?: string;
}

interface FileRecord {
  filename: string;
  relative_path: string;
  size_bytes: number;
}

interface DuplicateGroup {
  hash: string;
  files: FileRecord[];
}

interface HealthData {
  cpu_percentage?: number;
  memory?: {
    used_bytes: number;
    total_bytes: number;
  };
}

interface LogRecord {
  id: number | string;
  action?: string;
  details: string;
  user_email: string;
  created_at: string;
  ip_address: string;
}

export default function AdminPortal() {
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("chatcrm_admin_token");
  });
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  // Login Form States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // API Request helper
  const adminRequest = useCallback<AdminRequest>(async (path, method = "GET", body?: unknown, customToken?: string) => {
    const activeToken = customToken || token;
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({ detail: "Unknown error" }));
      throw new Error(err.detail || "Request failed");
    }
    return response.json();
  }, [token]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("chatcrm_admin_token");
    setToken(null);
    setAdminUser(null);
    toast.success("Logged out successfully");
  }, []);

  const fetchMe = useCallback(async (authToken: string) => {
    try {
      const res = await adminRequest<AdminUser>("/admin/me", "GET", undefined, authToken);
      setAdminUser(res);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
      handleLogout();
    }
  }, [adminRequest, handleLogout]);

  useEffect(() => {
    if (!token) return;
    const initialize = async () => {
      await fetchMe(token);
    };
    void initialize();
  }, [token, fetchMe]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await adminRequest<{ access_token: string } & AdminUser>("/admin/login", "POST", { email, password });
      localStorage.setItem("chatcrm_admin_token", res.access_token);
      setToken(res.access_token);
      setAdminUser(res);
      toast.success("Successfully logged into Super Admin Portal");
    } catch (e: unknown) {
      toast.error((e instanceof Error ? e.message : String(e)) || "Invalid credentials");
    } finally {
      setLoginLoading(false);
    }
  };

  // Render Login Form
  if (!token) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-muted/50 p-4 font-sans">
        <Toaster position="top-right" />
        <Card className="w-full max-w-md border-border/80 shadow-[var(--shadow-soft)] bg-white rounded-[14px] overflow-hidden animate-enter">
          <CardHeader className="pt-8 pb-3 text-center">
            <div className="mx-auto h-12 w-12 rounded-[14px] bg-primary flex items-center justify-center text-white mb-4 shadow-md shadow-primary/20">
              <Shield className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-extrabold tracking-tight text-foreground">Super Admin Portal</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">ChatCRM Administration Area</p>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-muted-foreground">Email Address</label>
                <Input
                  type="email"
                  placeholder="admin@chatcrm.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="rounded-xl border-border focus-visible:ring-primary/20 text-sm h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-muted-foreground">Password</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="rounded-xl border-border focus-visible:ring-primary/20 text-sm h-10"
                />
              </div>
              <Button
                type="submit"
                disabled={loginLoading}
                className="w-full rounded-xl bg-primary text-white font-semibold h-11 hover:opacity-90 shadow-sm cursor-pointer border-none mt-2"
              >
                {loginLoading ? "Authenticating..." : "Sign In to Admin Sphere"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    );
  }

  // Loaded Dashboard UI
  return (
    <main id="main-content" className="min-h-screen bg-background flex flex-col font-sans">
      <Toaster position="top-right" />
      <div className="flex flex-1 min-h-0">
        
        {/* Admin Left Sidebar */}
        <aside className="w-14 md:w-[240px] bg-white border-r border-border flex flex-col p-3 md:p-4 shrink-0 shadow-xs">
          <div className="flex items-center justify-center md:justify-start gap-3 px-0 md:px-3 py-4 border-b border-border mb-6">
            <div className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center text-white shrink-0">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div className="hidden md:block">
              <h1 className="font-bold text-sm text-foreground tracking-tight leading-none">AdminSphere</h1>
              <span className="text-xs text-muted-foreground font-semibold uppercase mt-1 block">ChatCRM Backend</span>
            </div>
          </div>

          <div className="space-y-1 flex-1">
            <SidebarBtn id="dashboard" icon={<LayoutDashboard className="h-4 w-4" />} label="Dashboard" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="db" icon={<Database className="h-4 w-4" />} label="Database Explorer" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="users" icon={<Users className="h-4 w-4" />} label="User Controls" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="admins" icon={<Shield className="h-4 w-4" />} label="Admins & Roles" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="conversations" icon={<MessageSquare className="h-4 w-4" />} label="Conversations" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="files" icon={<Folder className="h-4 w-4" />} label="File Manager" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="settings" icon={<SettingsIcon className="h-4 w-4" />} label="System Settings" active={activeTab} setActive={setActiveTab} />
          </div>

          <div className="border-t border-border pt-4 mt-auto">
            <div className="hidden md:flex px-3 py-2 bg-muted rounded-xl mb-3 items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-primary/[0.12] flex items-center justify-center text-primary font-bold text-xs shrink-0">
                {adminUser?.first_name?.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground truncate">{adminUser?.first_name} {adminUser?.last_name}</p>
                <p className="text-xs text-muted-foreground truncate capitalize font-medium">{adminUser?.role?.replace("_", " ")}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex w-full items-center justify-center md:justify-start gap-2.5 px-0 md:px-3 py-2.5 rounded-xl text-xs font-semibold text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] transition-colors text-left cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Content Panel Area */}
        <section className="flex-1 p-6 md:p-8 overflow-y-auto min-w-0">
          {activeTab === "dashboard" && <OverviewTab adminRequest={adminRequest} />}
          {activeTab === "db" && <DatabaseExplorer adminRequest={adminRequest} />}
          {activeTab === "users" && <UsersTab adminRequest={adminRequest} currentAdmin={adminUser} />}
          {activeTab === "admins" && <AdminsTab adminRequest={adminRequest} currentAdmin={adminUser} />}
          {activeTab === "conversations" && <ConversationsTab adminRequest={adminRequest} />}
          {activeTab === "files" && <FileManagerTab adminRequest={adminRequest} />}
          {activeTab === "settings" && <SettingsTab adminRequest={adminRequest} />}
        </section>

      </div>
      <LegalFooter />
    </main>
  );
}

// Left Sidebar Button Component
function SidebarBtn({ id, icon, label, active, setActive }: { id: string, icon: React.ReactNode, label: string, active: string, setActive: (val: string) => void }) {
  const isSelected = active === id;
  return (
    <button
      onClick={() => setActive(id)}
      className={`relative flex w-full items-center justify-center md:justify-start gap-3 px-0 md:px-3 h-10 rounded-[10px] text-sm font-semibold transition-all cursor-pointer ${
        isSelected
          ? "bg-primary/[0.09] text-primary"
          : "text-muted-foreground hover:bg-muted"
      }`}
    >
      {isSelected && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary hidden md:block" aria-hidden="true" />}
      <span className="shrink-0">{icon}</span>
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}

// --- OVERVIEW SUB-TAB COMPONENT ---
function OverviewTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [charts, setCharts] = useState<ChartsData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const resStats = await adminRequest<Record<string, unknown>>("/admin/analytics");
      const resCharts = await adminRequest<ChartsData>("/admin/analytics/charts");
      setStats(resStats.metrics as AdminStats);
      setCharts(resCharts);
    } catch (e: unknown) {
      toast.error("Failed to load analytics data: " + (e instanceof Error ? e.message : String(e)));
    } finally {
      setLoading(false);
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadData();
    };
    void initialize();
  }, [loadData]);

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (loading) {
    return <div className="text-muted-foreground text-sm">Crunching system logs...</div>;
  }

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex items-center justify-between mb-2">
        <div>
          <span className="eyebrow">Control room</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Command Dashboard</h2>
          <p className="text-xs text-muted-foreground mt-1">Real-time system health and analytics overview</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-xl gap-2 cursor-pointer bg-white" onClick={loadData}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Stats
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Platform Users" value={stats?.total_users} subtitle={`${stats?.active_users} active / ${stats?.total_admins} admins`} border="border-l-4 border-l-primary" />
        <KpiCard title="Live Web Sessions" value={stats?.online_users} subtitle={`${stats?.offline_users} offline registered`} border="border-l-4 border-l-success" />
        <KpiCard title="Quotations & Orders" value={stats?.total_quotations} subtitle={`${stats?.total_orders} orders placed / ${stats?.total_invoices} invoices`} border="border-l-4 border-l-[hsl(var(--warning))]" />
        <KpiCard title="Database File Size" value={formatSize(stats?.db_size_bytes as number)} subtitle={`Storage uploads: ${formatSize(stats?.storage_size_bytes as number)}`} border="border-l-4 border-l-[hsl(var(--primary))]" />
      </div>

      {/* SVG Custom Premium Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* User Growth Line Chart */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-white">
          <CardTitle className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            User Registration Growth (Daily)
          </CardTitle>
          <div className="h-64 w-full relative">
            {charts?.user_growth ? (
              <CustomLineChart data={charts.user_growth} dataKey="count" strokeColor="hsl(var(--primary))" fillGrad="url(#primaryGrad)" />
            ) : (
              <div className="text-center text-muted-foreground py-24 text-xs">No user registration data</div>
            )}
          </div>
        </Card>

        {/* Messaging Traffic Line Chart */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-white">
          <CardTitle className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-success" />
            Message Volumes per Day
          </CardTitle>
          <div className="h-64 w-full relative">
            {charts?.messages_per_day ? (
              <CustomLineChart data={charts.messages_per_day} dataKey="count" strokeColor="hsl(var(--success))" fillGrad="url(#successGrad)" />
            ) : (
              <div className="text-center text-muted-foreground py-24 text-xs">No message logs</div>
            )}
          </div>
        </Card>

      </div>
    </div>
  );
}

// Reusable KPI Component
function KpiCard({ title, value, subtitle, border }: { title: string, value: string | number | undefined, subtitle: string, border?: string }) {
  return (
    <Card className={`rounded-[14px] border-border shadow-sm bg-white overflow-hidden ${border}`}>
      <CardContent className="p-5">
        <p className="text-xs font-semibold text-muted-foreground leading-none">{title}</p>
        <h3 className="text-2xl font-extrabold text-foreground tracking-tight mt-2.5">{value}</h3>
        <p className="text-xs text-muted-foreground font-medium mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

// Lightweight Dynamic SVG Line Chart Component
function CustomLineChart({ data, dataKey, strokeColor, fillGrad }: { data: ChartPoint[], dataKey: string, strokeColor: string, fillGrad: string }) {
  const points = useMemo(() => {
    const values = data.map(d => Number(d[dataKey as keyof ChartPoint])).filter(v => Number.isFinite(v));
    if (!values.length) return "";
    const maxVal = Math.max(...values);
    const minVal = Math.min(...values, 0);
    const range = maxVal - minVal || 1;
    
    const chartHeight = 200;
    const chartWidth = 500;
    const stepX = chartWidth / (data.length - 1);
    
    return data.map((d, index) => {
      const val = Number(d[dataKey as keyof ChartPoint]);
      if (!Number.isFinite(val)) return "";
      const x = index * stepX;
      const y = chartHeight - ((val - minVal) / range) * chartHeight + 20;
      return `${x},${y}`;
    }).filter(Boolean).join(" ");
  }, [data, dataKey]);

  return (
    <div className="w-full h-full">
      <svg viewBox="0 0 500 240" className="w-full h-full" role="img" aria-label={`Line chart of ${dataKey}`}>
        <defs>
          <linearGradient id="primaryGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.25"/>
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.0"/>
          </linearGradient>
          <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity="0.25"/>
            <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity="0.0"/>
          </linearGradient>
        </defs>
        
        {/* Chart Area Background Grids */}
        <line x1="0" y1="20" x2="500" y2="20" stroke="hsl(var(--muted))" strokeWidth="1" />
        <line x1="0" y1="70" x2="500" y2="70" stroke="hsl(var(--muted))" strokeWidth="1" />
        <line x1="0" y1="120" x2="500" y2="120" stroke="hsl(var(--muted))" strokeWidth="1" />
        <line x1="0" y1="170" x2="500" y2="170" stroke="hsl(var(--muted))" strokeWidth="1" />
        <line x1="0" y1="220" x2="500" y2="220" stroke="hsl(var(--border))" strokeWidth="1.5" />

        {/* Gradient fill pathway */}
        {points && (
          <polygon
            points={`0,220 ${points} 500,220`}
            fill={fillGrad}
          />
        )}

        {/* Main Line */}
        {points && (
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="3.5"
            points={points}
            strokeLinecap="round"
          />
        )}
      </svg>
      {/* Dates row */}
      <div className="flex justify-between text-xs text-muted-foreground px-1 font-semibold mt-1">
        <span>{(data[0]?.date as string) || ""}</span>
        <span>{(data[Math.floor(data.length / 2)]?.date as string) || ""}</span>
        <span>{(data[data.length - 1]?.date as string) || ""}</span>
      </div>
    </div>
  );
}

// --- DATABASE EXPLORER SUB-TAB ---
function DatabaseExplorer({ adminRequest }: { adminRequest: AdminRequest }) {
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [schema, setSchema] = useState<Schema | null>(null);
  const [records, setRecords] = useState<Array<Record<string, unknown>>>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [page, setPage] = useState(1);
  
  // Database metadata
  const [dbSize, setDbSize] = useState<number>(0);
  const [dbPath, setDbPath] = useState<string>("");
  const [tableSearch, setTableSearch] = useState("");

  const filteredTablesList = useMemo(() => {
    return tables.filter(t => t.name.toLowerCase().includes(tableSearch.toLowerCase()));
  }, [tables, tableSearch]);

  // Backups states
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [backupLoading, setBackupLoading] = useState(false);

  const loadTables = useCallback(async () => {
    try {
      const res = await adminRequest<TablesResponse>("/admin/db/tables");
      setTables(res.tables);
      if (res.database_size_bytes !== undefined) setDbSize(res.database_size_bytes);
      if (res.db_path) setDbPath(res.db_path);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  const loadBackups = useCallback(async () => {
    try {
      const res = await adminRequest<{ backups: BackupFile[] }>("/admin/db/backups");
      setBackups(res.backups);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadTables();
      await loadBackups();
    };
    void initialize();
  }, [loadTables, loadBackups]);

  const selectExplorerTable = async (tName: string) => {
    setSelectedTable(tName);
    setPage(1);
    try {
      const resSchema = await adminRequest<Schema>(`/admin/db/table/${tName}/schema`);
      setSchema(resSchema);
      fetchTableRecords(tName, 1);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const fetchTableRecords = async (tName: string, activePage: number) => {
    try {
      const resRecords = await adminRequest<{ records: Array<Record<string, unknown>>, total_rows: number }>(`/admin/db/table/${tName}/records?page=${activePage}&limit=15`);
      setRecords(resRecords.records);
      setTotalRows(resRecords.total_rows);
      setPage(activePage);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteRow = async (id: string | number) => {
    if (!window.confirm("Are you sure you want to delete this database record?")) return;
    try {
      await adminRequest(`/admin/db/table/${selectedTable}/record/${id}`, "DELETE");
      toast.success("Record deleted successfully");
      fetchTableRecords(selectedTable!, page);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const truncateTable = async () => {
    if (!window.confirm(`CRITICAL WARNING: Are you sure you want to delete ALL records inside ${selectedTable}? This action is irreversible!`)) return;
    try {
      await adminRequest(`/admin/db/table/${selectedTable}/empty`, "POST");
      toast.success("Table truncated successfully");
      fetchTableRecords(selectedTable!, 1);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const createBackup = async () => {
    setBackupLoading(true);
    try {
      await adminRequest("/admin/db/backup", "POST");
      toast.success("Database backup file successfully created");
      loadBackups();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBackupLoading(false);
    }
  };

  const restoreBackup = async (filename: string) => {
    if (!window.confirm(`CRITICAL WARNING: Restore database state from ${filename}? All current records will be overwritten!`)) return;
    try {
      await adminRequest("/admin/db/restore", "POST", { filename });
      toast.success("Database state successfully restored. Please refresh page.");
      loadTables();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteBackup = async (filename: string) => {
    if (!window.confirm(`Delete backup file ${filename}? This cannot be undone.`)) return;
    try {
      await adminRequest(`/admin/db/backup/${filename}`, "DELETE");
      toast.success("Backup file deleted");
      loadBackups();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex justify-between items-center">
        <div>
          <span className="eyebrow">Data layer</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Database Introspector</h2>
          <p className="text-xs text-muted-foreground mt-1">Direct read/write access to SQLite workspace tables & backup utilities</p>
        </div>
      </div>

      {/* DB Stats banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-border p-4 rounded-[14px] shadow-xs text-xs font-semibold text-muted-foreground">
        <div>
          <span className="text-muted-foreground font-bold block uppercase text-xs mb-1">Database File Size</span>
          <span className="text-foreground text-sm font-bold">{(dbSize / 1024).toFixed(1)} KB</span>
        </div>
        <div>
          <span className="text-muted-foreground font-bold block uppercase text-xs mb-1">Total Tables</span>
          <span className="text-foreground text-sm font-bold">{tables.length}</span>
        </div>
        <div className="sm:col-span-1 min-w-0">
          <span className="text-muted-foreground font-bold block uppercase text-xs mb-1">Disk File Path</span>
          <span className="text-foreground font-bold truncate block" title={dbPath}>{dbPath || "Loading path..."}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        
        {/* Left Side: Tables List & Backups */}
        <div className="space-y-6 xl:col-span-1">
          <Card className="rounded-[14px] border-border shadow-sm p-6 bg-white space-y-3">
            <div className="flex justify-between items-center px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tables</h3>
            </div>
            
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Filter tables..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="pl-8 rounded-xl border-border text-xs h-8 bg-white"
              />
            </div>
            
            <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
              {filteredTablesList.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No matching tables</p>
              ) : (
                filteredTablesList.map(t => (
                  <button
                    key={t.name}
                    onClick={() => selectExplorerTable(t.name)}
                    className={`w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex justify-between items-center gap-2 ${
                      selectedTable === t.name ? "bg-primary/[0.09] text-primary font-bold" : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="truncate block font-bold">{t.name}</span>
                      <span className="text-xs text-muted-foreground block font-semibold mt-0.5">{t.storage_kb} KB est.</span>
                    </div>
                    <Badge variant="secondary" className="text-xs scale-90 bg-muted font-bold shrink-0">{t.row_count}</Badge>
                  </button>
                ))
              )}
            </div>
          </Card>

          {/* Database Backup Tool */}
          <Card className="rounded-[14px] border-border shadow-sm p-6 bg-white">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">Backups</h3>
              <Button size="icon" variant="outline" aria-label="Create database backup" className="h-9 w-9 rounded-lg cursor-pointer bg-white" onClick={createBackup} disabled={backupLoading}>
                <Plus className="h-4 w-4 text-primary" />
              </Button>
            </div>
            
            <div className="space-y-2">
              {backups.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No backups archived yet</p>
              ) : (
                backups.map(b => (
                  <div key={b.filename} className="p-2.5 rounded-xl border border-border bg-card flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate text-xs" title={b.filename}>{b.filename}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{(b.size_bytes / 1024).toFixed(1)} KB</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-primary rounded-lg cursor-pointer" onClick={() => restoreBackup(b.filename)} title="Restore">
                        <Play className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-lg cursor-pointer" onClick={() => deleteBackup(b.filename)} title="Delete">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Side: Data Browser Grid */}
        <div className="xl:col-span-3">
          {selectedTable ? (
            <Card className="rounded-[14px] border-border shadow-sm p-6 bg-white space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3 border-b border-border pb-4">
                <div>
                  <h3 className="text-lg font-bold text-foreground leading-none capitalize">{selectedTable} Record Viewer</h3>
                  <p className="text-xs text-muted-foreground mt-1">Total items in table: <span className="font-bold text-muted-foreground">{totalRows}</span></p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="rounded-xl bg-white cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page)}>
                    <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                  <Button variant="destructive" size="sm" className="rounded-xl cursor-pointer border-none" onClick={truncateTable}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Truncate Table
                  </Button>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto border border-border rounded-xl bg-muted/20">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted border-b border-border text-muted-foreground font-semibold uppercase tracking-wider text-xs">
                    <tr>
                      {schema?.columns.map((c: SchemaColumn) => (
                        <th key={c.name} className="px-4 py-3">{c.name}</th>
                      ))}
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[hsl(var(--border))] text-muted-foreground bg-white">
                    {records.length === 0 ? (
                      <tr>
                        <td colSpan={(schema?.columns.length || 0) + 1} className="px-4 py-8 text-center text-muted-foreground">
                          Empty database table
                        </td>
                      </tr>
                    ) : (
                      records.map((row, index) => {
                        const rowId = (row.id as string | number) || (row.product_id as string | number) || (row.user_id as string | number) || index;
                        return (
                          <tr key={index} className="hover:bg-muted/50">
                            {schema?.columns.map((c: SchemaColumn) => (
                              <td key={c.name} className="px-4 py-3 max-w-[200px] truncate" title={String(row[c.name] ?? "")}>
                                {String(row[c.name] ?? "")}
                              </td>
                            ))}
                            <td className="px-4 py-3 text-right shrink-0">
                              <Button variant="ghost" size="icon" className="h-9 w-9 text-[hsl(var(--destructive))] rounded-lg cursor-pointer" onClick={() => deleteRow(rowId)}>
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalRows > 15 && (
                <div className="flex justify-between items-center pt-2">
                  <span className="text-xs text-muted-foreground font-medium">Page {page} of {Math.ceil(totalRows / 15)}</span>
                  <div className="flex gap-1.5">
                    <Button variant="outline" size="sm" className="rounded-lg bg-white cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page - 1)} disabled={page <= 1}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" className="rounded-lg bg-white cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page + 1)} disabled={page >= Math.ceil(totalRows / 15)}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ) : (
            <Card className="rounded-[14px] border-border shadow-sm p-8 bg-white text-center text-muted-foreground py-32">
              <Database className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="font-bold text-foreground text-sm">Select a table</h3>
              <p className="text-xs text-muted-foreground mt-1">Pick a database entity to view schema and browse rows</p>
            </Card>
          )}
        </div>

      </div>
    </div>
  );
}

// --- USER CONTROLS SUB-TAB ---
function UsersTab({ adminRequest, currentAdmin }: { adminRequest: AdminRequest, currentAdmin: AdminUser | null }) {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  
  // Password Reset Drawer
  const [resetPwdUserId, setResetPwdUserId] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState("");
  
  // Edit Role Drawer
  const [editRoleUser, setEditRoleUser] = useState<AdminUserRecord | null>(null);
  const [assignedRole, setAssignedRole] = useState("admin");
  const [assignedPermissions, setAssignedPermissions] = useState<string[]>([]);

  const loadUsers = useCallback(async () => {
    try {
      const res = await adminRequest<{ users: AdminUserRecord[] }>(`/admin/users?search=${search}&role=${role}`);
      setUsers(res.users);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest, role, search]);

  useEffect(() => {
    const initialize = async () => {
      await loadUsers();
    };
    void initialize();
  }, [loadUsers]);

  const toggleUserActivation = async (uId: number, active: boolean) => {
    try {
      await adminRequest(`/admin/users/${uId}/status`, "PUT", { active });
      toast.success(active ? "Account activated" : "Account suspended");
      loadUsers();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const forceLogout = async (uId: number) => {
    try {
      await adminRequest(`/admin/users/${uId}/force-logout`, "POST");
      toast.success("User forced to log out of all active devices");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const submitResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword) return;
    try {
      await adminRequest(`/admin/users/${resetPwdUserId}/reset-password`, "POST", { password: newPassword });
      toast.success("User password has been force reset");
      setResetPwdUserId(null);
      setNewPassword("");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const impersonate = async (uId: number) => {
    try {
      const res = await adminRequest<{ access_token: string, role: string }>(`/admin/users/${uId}/impersonate`, "POST");
      // Set normal auth token in local storage and redirect inside new tab
      localStorage.setItem("chatcrm_token", res.access_token);
      localStorage.setItem("chatcrm_role", res.role);
      window.open("/", "_blank");
      toast.success(`Logged in as user. Main application opened in new tab.`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteUser = async (uId: number, deleteData: boolean = false) => {
    if (!window.confirm(`CRITICAL WARNING: Delete user profile? (Clean databases records: ${deleteData})`)) return;
    try {
      await adminRequest(`/admin/users/${uId}?delete_data=${deleteData}`, "DELETE");
      toast.success("User removed from platform");
      loadUsers();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const handleRoleToggle = (perm: string) => {
    setAssignedPermissions(prev =>
      prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
    );
  };

  const saveAdminRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Modify admin settings
      await adminRequest(`/admin/admins/${editRoleUser!.id}`, "PUT", {
        role: assignedRole,
        permissions: assignedPermissions.join(",")
      });
      toast.success("Role and permissions configured successfully");
      setEditRoleUser(null);
      loadUsers();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div>
        <span className="eyebrow">Account ops</span>
        <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">User & Account Controls</h2>
        <p className="text-xs text-muted-foreground mt-1">Impersonate users, revoke tokens, reset passwords, and audit login access</p>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search full name, email, user ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsers()}
            className="pl-9 rounded-xl border-border focus-visible:ring-primary/20 text-xs h-9 bg-white"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl border border-border bg-white text-xs h-9 px-3 focus:outline-none focus:ring-1 focus:ring-primary/20 text-muted-foreground font-semibold"
        >
          <option value="">All Roles</option>
          <option value="customer">Customer</option>
          <option value="business">Business Partner</option>
          <option value="admin">Standard Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
        <Button size="sm" className="rounded-xl bg-primary text-white font-semibold cursor-pointer border-none h-9 px-4" onClick={loadUsers}>
          Search
        </Button>
      </div>

      {/* Grid of Users */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {users.map(u => (
          <Card key={u.id} className="rounded-[14px] border-border shadow-sm p-6 bg-white space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center font-bold text-xs text-primary shrink-0">
                    {(u.first_name || "U").charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs text-foreground truncate">{u.first_name} {u.last_name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{u.email}</p>
                  </div>
                </div>
                <Badge variant={u.is_active ? "success" : "danger"} className="text-xs font-bold tracking-wide">
                  {u.is_active ? "active" : "suspended"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground border-y border-border py-2 font-medium">
                <div>User ID: <span className="font-bold text-foreground">{u.user_id}</span></div>
                <div>Role: <span className="font-bold text-foreground capitalize">{u.role.replace("_", " ")}</span></div>
              </div>
            </div>

            {/* Quick Administration Actions */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              <Button size="sm" variant="outline" className="text-xs rounded-lg cursor-pointer bg-white" onClick={() => impersonate(u.id)} title="Login As User">
                <UserCheck className="h-3 w-3 mr-1 text-success" />
                Login
              </Button>
              <Button size="sm" variant="outline" className="text-xs rounded-lg cursor-pointer bg-white" onClick={() => { setResetPwdUserId(u.id); setNewPassword(""); }} title="Reset Password">
                <Key className="h-3 w-3 mr-1 text-[hsl(var(--warning))]" />
                Reset
              </Button>
              {currentAdmin?.role === "super_admin" && (
                <Button size="sm" variant="outline" className="text-xs rounded-lg cursor-pointer bg-white" onClick={() => { setEditRoleUser(u); setAssignedRole(u.role); setAssignedPermissions(u.permissions ? u.permissions.split(",") : []); }}>
                  <Shield className="h-3 w-3 mr-1 text-primary" />
                  RBAC
                </Button>
              )}
              {u.is_active ? (
                <Button size="sm" variant="outline" className="text-xs rounded-lg text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] cursor-pointer bg-[hsl(var(--card))] border-[hsl(var(--border))]" onClick={() => toggleUserActivation(u.id, false)}>
                  <Power className="h-3 w-3 mr-1 text-[hsl(var(--destructive))]" />
                  Suspend
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="text-xs rounded-lg text-success hover:bg-success/[0.1] cursor-pointer bg-white border-border" onClick={() => toggleUserActivation(u.id, true)}>
                  <CheckCircle className="h-3 w-3 mr-1 text-success" />
                  Activate
                </Button>
              )}
              <Button size="sm" variant="outline" className="text-xs rounded-lg cursor-pointer bg-white" onClick={() => forceLogout(u.id)} title="Force Log Out Devices">
                <LogOut className="h-3 w-3 mr-1 text-muted-foreground" />
                Revoke
              </Button>
              <Button size="sm" variant="outline" className="text-xs rounded-lg text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] cursor-pointer bg-[hsl(var(--card))] border-[hsl(var(--border))]" onClick={() => deleteUser(u.id, true)} title="Delete Data & Profile">
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Force Reset Password Dialog */}
      {resetPwdUserId !== null && (
        <Modal open onClose={() => setResetPwdUserId(null)} title="Force Reset Password" className="max-w-sm">
          <form onSubmit={submitResetPassword} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-muted-foreground">New Password</label>
                <Input
                  type="password"
                  placeholder="At least 6 characters"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="rounded-xl border-border focus-visible:ring-primary/20 text-xs h-9 bg-white"
                />
              </div>
              <Button type="submit" className="w-full rounded-xl bg-primary text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
                Save Password Change
              </Button>
            </form>
        </Modal>
      )}

      {/* Edit Role & Permissions Dialog */}
      {editRoleUser !== null && (
        <Modal open onClose={() => setEditRoleUser(null)} title="Configure Admin RBAC" className="max-w-md">
          <p className="-mt-3 mb-3 text-xs text-muted-foreground">{editRoleUser.email}</p>

          <form onSubmit={saveAdminRole} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Select Role</label>
                <select
                  value={assignedRole}
                  onChange={(e) => setAssignedRole(e.target.value)}
                  className="w-full rounded-xl border border-border bg-white text-xs h-9 px-3 focus:outline-none focus:ring-1 focus:ring-primary/20 text-muted-foreground font-semibold"
                >
                  {ADMIN_ROLES.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                  <option value="customer">Customer</option>
                  <option value="business">Business</option>
                </select>
              </div>

              {assignedRole !== "customer" && assignedRole !== "business" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">Assigned Permissions</label>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border border-border p-2.5 rounded-xl bg-muted/30">
                    {ALL_PERMISSIONS.map(p => (
                      <label key={p.value} className="flex items-center gap-2 text-xs font-semibold text-muted-foreground cursor-pointer">
                        <input
                          type="checkbox"
                          checked={assignedPermissions.includes(p.value)}
                          onChange={() => handleRoleToggle(p.value)}
                          className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                        />
                        {p.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full rounded-xl bg-primary text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
                Save RBAC Configuration
              </Button>
            </form>
        </Modal>
      )}

    </div>
  );
}

// --- ADMINS & ROLES MANAGEMENT SUB-TAB ---
function AdminsTab({ adminRequest, currentAdmin }: { adminRequest: AdminRequest, currentAdmin: AdminUser | null }) {
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  
  // Add Admin states
  const [newAdminUserId, setNewAdminUserId] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [newAdminFirstName, setNewAdminFirstName] = useState("");
  const [newAdminLastName, setNewAdminLastName] = useState("");
  const [newAdminRole, setNewAdminRole] = useState("admin");
  const [newAdminPermissions, setNewAdminPermissions] = useState<string[]>([]);

  const loadAdmins = useCallback(async () => {
    try {
      const res = await adminRequest<{ admins: AdminUserRecord[] }>("/admin/admins");
      setAdmins(res.admins);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadAdmins();
    };
    void initialize();
  }, [loadAdmins]);

  const handlePermToggle = (perm: string) => {
    setNewAdminPermissions(prev =>
      prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
    );
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminRequest("/admin/admins", "POST", {
        user_id: newAdminUserId,
        email: newAdminEmail,
        password: newAdminPassword,
        first_name: newAdminFirstName,
        last_name: newAdminLastName,
        role: newAdminRole,
        permissions: newAdminPermissions.join(",")
      });
      toast.success("Admin account successfully created");
      setShowAddAdmin(false);
      loadAdmins();
      // Clean
      setNewAdminUserId("");
      setNewAdminEmail("");
      setNewAdminPassword("");
      setNewAdminFirstName("");
      setNewAdminLastName("");
      setNewAdminRole("admin");
      setNewAdminPermissions([]);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteAdmin = async (uId: number) => {
    if (!window.confirm("Are you sure you want to delete this administrative account?")) return;
    try {
      await adminRequest(`/admin/admins/${uId}`, "DELETE");
      toast.success("Admin account successfully removed");
      loadAdmins();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex justify-between items-center">
        <div>
          <span className="eyebrow">Permissions</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Admins & RBAC</h2>
          <p className="text-xs text-muted-foreground mt-1">Super Admin controls to delegate custom roles and restrict API scopes</p>
        </div>
        {currentAdmin?.role === "super_admin" && (
          <Button size="sm" className="group h-9 gap-2.5 rounded-[10px] bg-primary text-white font-semibold cursor-pointer border-none pl-4 pr-1.5" onClick={() => setShowAddAdmin(true)}>
            Create Admin
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105">
              <Plus className="h-3.5 w-3.5" />
            </span>
          </Button>
        )}
      </div>

      {/* Grid of Admins */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {admins.map(a => (
          <Card key={a.id} className="rounded-[14px] border-border shadow-sm p-6 bg-white flex flex-col justify-between space-y-3.5">
            <div className="space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-primary/[0.12] flex items-center justify-center font-bold text-xs text-primary shrink-0">
                    {(a.first_name || "A").charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs text-foreground truncate">{a.first_name} {a.last_name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{a.email}</p>
                  </div>
                </div>
                <Badge className="text-xs font-bold capitalize bg-primary/[0.09] text-primary border-none shadow-none">
                  {a.role.replace("_", " ")}
                </Badge>
              </div>

              <div className="border-t border-border pt-2.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">Scopes</label>
                <div className="flex flex-wrap gap-1">
                  {a.permissions ? (
                    a.permissions.split(",").map((p: string) => (
                      <span key={p} className="text-xs font-semibold bg-muted text-muted-foreground px-2 py-0.5 rounded-lg capitalize">
                        {p.replace("_", " ")}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs font-medium text-muted-foreground italic">No permissions set</span>
                  )}
                </div>
              </div>
            </div>

            {currentAdmin?.role === "super_admin" && a.id !== currentAdmin.id && (
              <div className="flex justify-end pt-2 border-t border-border">
                <Button size="sm" variant="outline" className="text-xs rounded-lg text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] cursor-pointer bg-[hsl(var(--card))] border-[hsl(var(--border))]" onClick={() => deleteAdmin(a.id)}>
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Remove Admin
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Create Admin Dialog Form */}
      {showAddAdmin && (
        <Modal open onClose={() => setShowAddAdmin(false)} title="Register Administrative Account" className="max-w-lg max-h-[85vh] overflow-y-auto">
          <form onSubmit={handleCreateAdmin} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">User ID *</label>
                  <Input required placeholder="john_admin" value={newAdminUserId} onChange={e => setNewAdminUserId(e.target.value.trim())} className="rounded-xl border-border text-xs h-9 bg-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email *</label>
                  <Input required type="email" placeholder="john@chatcrm.com" value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value.trim())} className="rounded-xl border-border text-xs h-9 bg-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">First Name</label>
                  <Input placeholder="John" value={newAdminFirstName} onChange={e => setNewAdminFirstName(e.target.value)} className="rounded-xl border-border text-xs h-9 bg-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Last Name</label>
                  <Input placeholder="Doe" value={newAdminLastName} onChange={e => setNewAdminLastName(e.target.value)} className="rounded-xl border-border text-xs h-9 bg-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">Password *</label>
                  <Input required type="password" placeholder="At least 6 chars" value={newAdminPassword} onChange={e => setNewAdminPassword(e.target.value)} className="rounded-xl border-border text-xs h-9 bg-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Admin Role</label>
                  <select
                    value={newAdminRole}
                    onChange={(e) => setNewAdminRole(e.target.value)}
                    className="w-full rounded-xl border border-border bg-white text-xs h-9 px-3 focus:outline-none focus:ring-1 focus:ring-primary/20 text-muted-foreground font-semibold"
                  >
                    {ADMIN_ROLES.map(r => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-muted-foreground block mb-1">Set Permissions Scope</label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto border border-border p-2.5 rounded-xl bg-muted/30">
                  {ALL_PERMISSIONS.map(p => (
                    <label key={p.value} className="flex items-center gap-2 text-xs font-semibold text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAdminPermissions.includes(p.value)}
                        onChange={() => handlePermToggle(p.value)}
                        className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5"
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" className="w-full rounded-xl bg-primary text-white font-semibold cursor-pointer border-none h-10 mt-2 text-xs">
                Save & Create Account
              </Button>
            </form>
        </Modal>
      )}

    </div>
  );
}

// --- CONVERSATIONS TAB ---
function ConversationsTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);

  const loadConversations = useCallback(async () => {
    try {
      const res = await adminRequest<{ conversations: ConversationRecord[] }>("/admin/conversations");
      setConversations(res.conversations);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadConversations();
    };
    void initialize();
  }, [loadConversations]);

  const selectConversation = async (cId: number) => {
    setActiveChatId(cId);
    try {
      const res = await adminRequest<{ messages: MessageRecord[] }>(`/admin/conversations/${cId}/messages`);
      setMessages(res.messages);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteMessage = async (msgId: number) => {
    if (!window.confirm("Are you sure you want to flag and delete this message?")) return;
    try {
      await adminRequest(`/admin/conversations/message/${msgId}`, "DELETE");
      toast.success("Message deleted successfully");
      selectConversation(activeChatId!);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const recoverMessage = async (msgId: number) => {
    try {
      await adminRequest(`/admin/conversations/message/${msgId}/recover`, "POST");
      toast.success("Message recovered successfully");
      selectConversation(activeChatId!);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteConversation = async (cId: number) => {
    if (!window.confirm("CRITICAL WARNING: Are you sure you want to delete this entire conversation and all messages?")) return;
    try {
      await adminRequest(`/admin/conversations/${cId}`, "DELETE");
      toast.success("Conversation deleted successfully");
      if (activeChatId === cId) {
        setActiveChatId(null);
        setMessages([]);
      }
      loadConversations();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div>
        <span className="eyebrow">Audit log</span>
        <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Conversation & Message Auditer</h2>
        <p className="text-xs text-muted-foreground mt-1">Audit chat history, flag illegal content, and recover deleted messages</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Conversations */}
        <Card className="lg:col-span-1 rounded-[14px] border-border shadow-sm p-4 bg-white h-[65vh] flex flex-col min-h-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 px-1">Chats</h3>
          <div className="space-y-2 flex-1 overflow-y-auto pr-1">
            {conversations.map(c => (
              <div
                key={c.id}
                onClick={() => selectConversation(c.id)}
                className={`p-3 rounded-xl border text-xs font-medium cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                  activeChatId === c.id
                    ? "bg-primary/[0.09] border-primary/[0.25] text-primary font-bold"
                    : "border-border hover:bg-muted text-foreground"
                }`}
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate block font-semibold">{c.participant_1}</span>
                  <span className="text-xs text-muted-foreground shrink-0">vs</span>
                </div>
                <div className="truncate font-semibold">{c.participant_2}</div>
                <div className="flex justify-between items-center pt-1.5 border-t border-border mt-1">
                  <Badge variant="secondary" className="text-xs bg-muted font-bold tracking-wide">{c.message_count} messages</Badge>
                  <Button variant="ghost" size="icon" className="h-5 w-5 text-[hsl(var(--destructive))] rounded-md cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }} title="Delete Conversation">
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Right Side: Message Logs */}
        <Card className="lg:col-span-2 rounded-[14px] border-border shadow-sm p-5 bg-white h-[65vh] flex flex-col min-h-0">
          {activeChatId ? (
            <>
              <div className="flex justify-between items-center border-b border-border pb-3 mb-4">
                <h3 className="text-sm font-bold text-foreground">Message Logs Auditer</h3>
                <Button variant="outline" size="sm" className="rounded-xl bg-white cursor-pointer" onClick={() => selectConversation(activeChatId)}>
                  <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-xl border text-xs leading-relaxed max-w-[85%] ${
                      msg.is_deleted
                        ? "border-[hsl(var(--destructive)/0.2)] bg-[hsl(var(--destructive)/0.06)] text-[hsl(var(--destructive)/0.85)] italic"
                        : "border-border bg-muted/30 text-foreground"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-4 text-xs text-muted-foreground font-bold mb-1 uppercase tracking-wide">
                      <span>Sender ID: {msg.sender_id}</span>
                      <span>{formatToLocaleTimeString(msg.created_at)}</span>
                    </div>
                    <p className="text-xs whitespace-pre-wrap">{msg.content}</p>
                    
                    {msg.file_url && (
                      <div className="mt-2 p-1.5 rounded-lg bg-white border border-border flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <a href={`${API_URL}${msg.file_url}`} target="_blank" className="text-xs text-primary font-bold hover:underline truncate">{msg.file_url.split("/").pop()}</a>
                      </div>
                    )}

                    {msg.is_deleted ? (
                      <div className="mt-2.5 pt-2 border-t border-[hsl(var(--destructive)/0.15)] flex justify-between items-center gap-2">
                        <span className="text-xs text-[hsl(var(--destructive))] font-semibold truncate max-w-[200px]" title={msg.deleted_content}>Original: {msg.deleted_content}</span>
                        <Button size="sm" variant="outline" className="text-xs rounded-lg text-success border-success/[0.3] hover:bg-success/[0.1] h-8 px-2.5 bg-white cursor-pointer" onClick={() => recoverMessage(msg.id)}>
                          Recover
                        </Button>
                      </div>
                    ) : (
                      <div className="mt-2 pt-2 border-t border-border/50 flex justify-end">
                        <Button size="sm" variant="outline" className="text-xs rounded-lg text-[hsl(var(--destructive))] border-[hsl(var(--destructive)/0.25)] hover:bg-[hsl(var(--destructive)/0.08)] h-8 px-2.5 bg-white cursor-pointer" onClick={() => deleteMessage(msg.id)}>
                          Flag & Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center text-muted-foreground py-36 my-auto text-xs">
              <MessageSquare className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              Select a conversation to load the message audit logs
            </div>
          )}
        </Card>

      </div>
    </div>
  );
}

// --- FILE SYSTEM MANAGER TAB ---
function FileManagerTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [unusedFiles, setUnusedFiles] = useState<FileRecord[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [fileTab, setFileTab] = useState<"all" | "unused" | "duplicates">("all");

  const loadFiles = useCallback(async () => {
    try {
      const resAll = await adminRequest<{ files: FileRecord[] }>("/admin/files");
      const resUnused = await adminRequest<{ unused_files: FileRecord[] }>("/admin/files/unused");
      const resDup = await adminRequest<{ duplicates: DuplicateGroup[] }>("/admin/files/duplicates");
      setFiles(resAll.files);
      setUnusedFiles(resUnused.unused_files);
      setDuplicates(resDup.duplicates);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadFiles();
    };
    void initialize();
  }, [loadFiles]);

  const deleteFile = async (path: string) => {
    if (!window.confirm("Are you sure you want to permanently delete this system file?")) return;
    try {
      await adminRequest(`/admin/files/${path}`, "DELETE");
      toast.success("File deleted successfully");
      loadFiles();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const deleteUnusedBulk = async () => {
    if (!window.confirm(`Are you sure you want to clean and delete all ${unusedFiles.length} unused files?`)) return;
    try {
      for (const f of unusedFiles) {
        await adminRequest(`/admin/files/${f.relative_path}`, "DELETE");
      }
      toast.success("Unused files cleaned successfully");
      loadFiles();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="flex justify-between items-center">
        <div>
          <span className="eyebrow">Storage</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">File & Storage Audit</h2>
          <p className="text-xs text-muted-foreground mt-1">Audit uploaded images, contract PDFs, clear duplicates, and remove orphan files</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-xl gap-2 cursor-pointer bg-white" onClick={loadFiles}>
          <RefreshCw className="h-3.5 w-3.5" />
          Scan Files
        </Button>
      </div>

      {/* Internal Subtabs */}
      <div className="flex gap-2">
        <button onClick={() => setFileTab("all")} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${fileTab === "all" ? "bg-primary/[0.09] text-primary font-bold" : "text-muted-foreground hover:bg-muted"}`}>
          All Files ({files.length})
        </button>
        <button onClick={() => setFileTab("unused")} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${fileTab === "unused" ? "bg-[hsl(var(--destructive)/0.08)] text-[hsl(var(--destructive))] font-bold" : "text-muted-foreground hover:bg-muted"}`}>
          Unused Orphans ({unusedFiles.length})
        </button>
        <button onClick={() => setFileTab("duplicates")} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${fileTab === "duplicates" ? "bg-[hsl(var(--warning)/0.1)] text-[hsl(var(--warning))] font-bold" : "text-muted-foreground hover:bg-muted"}`}>
          Duplicates ({duplicates.length})
        </button>
      </div>

      {/* Lists */}
      <Card className="rounded-[14px] border-border shadow-sm p-5 bg-white">
        {fileTab === "all" && (
          <div className="space-y-3">
            {files.length === 0 ? (
              <p className="text-muted-foreground text-xs text-center py-10">No files registered on disk</p>
            ) : (
              files.map(f => (
                <div key={f.relative_path} className="p-3 border border-border rounded-xl bg-muted/20 flex items-center justify-between text-xs gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground truncate">{f.filename}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-[hsl(var(--destructive))] rounded-lg cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" onClick={() => deleteFile(f.relative_path)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {fileTab === "unused" && (
          <div className="space-y-4">
            {unusedFiles.length > 0 && (
              <div className="flex justify-between items-center bg-[hsl(var(--destructive)/0.05)] border border-[hsl(var(--destructive)/0.15)] p-3 rounded-xl">
                <span className="text-xs font-semibold text-[hsl(var(--destructive))]">Clean up space by removing {unusedFiles.length} database-orphan files</span>
                <Button size="sm" variant="destructive" className="rounded-xl border-none cursor-pointer" onClick={deleteUnusedBulk}>
                  Delete All Orphans
                </Button>
              </div>
            )}
            
            <div className="space-y-3">
              {unusedFiles.length === 0 ? (
                <p className="text-muted-foreground text-xs text-center py-10">No orphan files detected</p>
              ) : (
                unusedFiles.map(f => (
                  <div key={f.relative_path} className="p-3 border border-[hsl(var(--border))] rounded-xl bg-[hsl(var(--destructive)/0.04)] flex items-center justify-between text-xs gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[hsl(var(--destructive))] truncate">{f.filename}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-[hsl(var(--destructive))] rounded-lg cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" onClick={() => deleteFile(f.relative_path)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {fileTab === "duplicates" && (
          <div className="space-y-4">
            {duplicates.length === 0 ? (
              <p className="text-muted-foreground text-xs text-center py-10">No duplicate file checksums identified</p>
            ) : (
              duplicates.map((group, index) => (
                <div key={index} className="p-3 border border-[hsl(var(--warning)/0.25)] bg-[hsl(var(--warning)/0.1)] rounded-xl space-y-2">
                  <h4 className="text-xs font-bold text-[hsl(var(--warning))] uppercase tracking-wide">Checksum hash: {group.hash}</h4>
                  <div className="space-y-2">
                    {group.files.map((f: FileRecord) => (
                      <div key={f.relative_path} className="flex justify-between items-center text-xs pl-3 border-l-2 border-border">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{f.filename}</p>
                          <p className="text-xs text-muted-foreground truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                        </div>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-[hsl(var(--destructive))] rounded-lg cursor-pointer hover:bg-[hsl(var(--destructive)/0.08)]" onClick={() => deleteFile(f.relative_path)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

// --- SYSTEM SETTINGS TAB ---
function SettingsTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [broadcastTitle, setBroadcastTitle] = useState("System Announcement");
  const [broadcastMsg, setBroadcastMsg] = useState("");
  
  // Cache stats
  const [cacheMemory, setCacheMemory] = useState("1.2 MB");
  const [health, setHealth] = useState<HealthData | null>(null);
  
  // Logs
  const [logs, setLogs] = useState<LogRecord[]>([]);

  const loadHealth = useCallback(async () => {
    try {
      const res = await adminRequest<HealthData>("/system/health");
      setHealth(res);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  const loadLogs = useCallback(async () => {
    try {
      const res = await adminRequest<{ logs: LogRecord[] }>("/admin/activity-logs");
      setLogs(res.logs);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }, [adminRequest]);

  useEffect(() => {
    const initialize = async () => {
      await loadHealth();
      await loadLogs();
    };
    void initialize();
  }, [loadHealth, loadLogs]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMsg) return;
    try {
      const res = await adminRequest<{ recipients: number }>("/admin/notifications/broadcast", "POST", {
        title: broadcastTitle,
        message: broadcastMsg
      });
      toast.success(`Announcement broadcasted to all ${res.recipients} active platform users`);
      setBroadcastMsg("");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  const clearSystemCache = async () => {
    try {
      await adminRequest("/admin/system/cache/clear", "POST");
      setCacheMemory("0 Bytes");
      toast.success("Cache cleared and memory indexes rebuilt successfully");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div>
        <span className="eyebrow">System config</span>
        <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Developer & Settings Control</h2>
        <p className="text-xs text-muted-foreground mt-1">SMTP settings, environment credentials, cache size, broadcast notifications, and logs</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Broadcast System Message */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-white space-y-4">
          <CardTitle className="text-sm font-bold text-foreground border-b border-border pb-3 flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            Notification Broadcast Center
          </CardTitle>
          <form onSubmit={handleBroadcast} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-[13px] font-semibold text-muted-foreground">Broadcast Title</label>
              <Input
                placeholder="System Alert / Announcement"
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                className="rounded-xl border-border text-xs h-9 bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Broadcast Message</label>
              <textarea
                placeholder="Write message details..."
                required
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                rows={3}
                className="w-full text-xs p-3 rounded-xl border border-border bg-white focus:outline-none focus:ring-1 focus:ring-primary/20 text-muted-foreground"
              />
            </div>
            <Button type="submit" className="w-full rounded-xl bg-primary text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
              Broadcast System Announcement
            </Button>
          </form>
        </Card>

        {/* System Health, Cache & Server Info */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-white space-y-4">
          <CardTitle className="text-sm font-bold text-foreground border-b border-border pb-3 flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-success" />
            System Resource Guard
          </CardTitle>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1.5 border-b border-border font-medium">
              <span className="text-muted-foreground">Live CPU Usage</span>
              <span className="font-bold text-foreground">{health?.cpu_percentage ?? 2.4}%</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-border font-medium">
              <span className="text-muted-foreground">RAM Allocation</span>
              <span className="font-bold text-foreground">{health?.memory ? `${(health.memory.used_bytes / 1024 / 1024 / 1024).toFixed(1)} GB / ${(health.memory.total_bytes / 1024 / 1024 / 1024).toFixed(1)} GB` : "loading..."}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-border font-medium">
              <span className="text-muted-foreground">System Cache Memory</span>
              <span className="font-bold text-foreground">{cacheMemory}</span>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="rounded-xl bg-white cursor-pointer" onClick={clearSystemCache}>
                Clear System Cache
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl bg-white cursor-pointer" onClick={loadHealth}>
                Refresh Health Metrics
              </Button>
            </div>
          </div>
        </Card>

      </div>

      {/* Activity Logs Console */}
      <Card className="rounded-[14px] border-border shadow-sm p-5 bg-white space-y-4">
        <div className="flex justify-between items-center border-b border-border pb-3">
          <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Activity Log Console
          </CardTitle>
          <Button variant="ghost" size="icon" aria-label="Refresh logs" className="h-9 w-9 text-muted-foreground rounded-lg cursor-pointer" onClick={loadLogs}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2 border border-border p-2.5 rounded-xl bg-muted/20">
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-10 font-semibold italic">No actions recorded in logs console</p>
          ) : (
            logs.map(log => (
              <div key={log.id} className="p-2 border border-border rounded-lg bg-white flex flex-col sm:flex-row justify-between text-xs gap-2 font-medium">
                <div className="min-w-0">
                  <p className="font-bold text-foreground truncate capitalize">{log.action?.replace("_", " ")}</p>
                  <p className="text-muted-foreground mt-0.5 truncate">{log.details}</p>
                </div>
                <div className="flex flex-col items-start sm:items-end shrink-0 text-muted-foreground text-xs font-semibold">
                  <span>User: {log.user_email}</span>
                  <span>{formatToLocaleString(log.created_at)} • IP: {log.ip_address}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
