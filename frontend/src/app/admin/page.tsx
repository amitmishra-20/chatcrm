"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  LayoutDashboard,
  Database,
  Users,
  Settings as SettingsIcon,
  Search,
  Plus,
  Trash2,
  Edit2,
  RefreshCw,
  LogOut,
  Bell,
  MessageSquare,
  Shield,
  FileText,
  Paperclip,
  CheckCircle,
  XCircle,
  Eye,
  AlertTriangle,
  Folder,
  Download,
  Upload,
  UserCheck,
  Power,
  Play,
  Key,
  HardDrive
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatToLocaleString, formatToLocaleTimeString, getActiveTimezone } from "@/utils/timezone";
import { Badge } from "@/components/ui/badge";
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

export default function AdminPortal() {
  const [token, setToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");

  const [activeTimezone, setActiveTimezoneState] = useState<string>("UTC");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setActiveTimezoneState(getActiveTimezone());
      const handleTzChange = () => {
        setActiveTimezoneState(getActiveTimezone());
      };
      window.addEventListener("timezonechange", handleTzChange);
      return () => {
        window.removeEventListener("timezonechange", handleTzChange);
      };
    }
  }, []);

  // Login Form States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Load token on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedToken = localStorage.getItem("chatcrm_admin_token");
      if (savedToken) {
        setToken(savedToken);
        fetchMe(savedToken);
      }
    }
  }, []);

  // API Request helper
  const adminRequest = async (path: string, method: string = "GET", body?: any, customToken?: string) => {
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
  };

  const fetchMe = async (authToken: string) => {
    try {
      const res = await adminRequest("/admin/me", "GET", undefined, authToken);
      setAdminUser(res);
    } catch (e: any) {
      toast.error(e.message);
      handleLogout();
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await adminRequest("/admin/login", "POST", { email, password });
      localStorage.setItem("chatcrm_admin_token", res.access_token);
      setToken(res.access_token);
      setAdminUser(res);
      toast.success("Successfully logged into Super Admin Portal");
    } catch (e: any) {
      toast.error(e.message || "Invalid credentials");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("chatcrm_admin_token");
    setToken(null);
    setAdminUser(null);
    toast.success("Logged out successfully");
  };

  // Render Login Form
  if (!token) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50/50 p-4 font-sans">
        <Toaster position="top-right" />
        <Card className="w-full max-w-md border-slate-200/80 shadow-[0_20px_48px_rgba(15,23,42,0.08)] bg-white rounded-3xl overflow-hidden animate-in fade-in duration-300">
          <CardHeader className="pt-8 pb-3 text-center">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-linear-to-br from-[#6456F1] to-[#4A8DFF] flex items-center justify-center text-white mb-4 shadow-md shadow-indigo-200">
              <Shield className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight text-slate-800 font-serif">Super Admin Portal</CardTitle>
            <p className="text-xs text-slate-400 mt-1">ChatCRM Administration Area</p>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">Email Address</label>
                <Input
                  type="email"
                  placeholder="admin@chatcrm.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="rounded-xl border-slate-200 focus-visible:ring-indigo-500/20 text-sm h-10"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">Password</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="rounded-xl border-slate-200 focus-visible:ring-indigo-500/20 text-sm h-10"
                />
              </div>
              <Button
                type="submit"
                disabled={loginLoading}
                className="w-full rounded-xl bg-linear-to-r from-[#6456F1] to-[#4A8DFF] text-white font-semibold h-11 hover:opacity-90 shadow-sm cursor-pointer border-none mt-2"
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
    <main className="min-h-screen bg-[#F8F9FD] flex flex-col font-sans">
      <Toaster position="top-right" />
      <div className="flex flex-1 min-h-0">
        
        {/* Admin Left Sidebar */}
        <aside className="w-64 bg-white border-r border-[#E7E8EE] flex flex-col p-4 shrink-0 shadow-xs">
          <div className="flex items-center gap-3 px-3 py-4 border-b border-slate-100 mb-6">
            <div className="h-8 w-8 rounded-xl bg-linear-to-br from-[#6456F1] to-[#4A8DFF] flex items-center justify-center text-white">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div>
              <h1 className="font-bold text-sm text-slate-800 tracking-tight leading-none font-serif">AdminSphere</h1>
              <span className="text-[10px] text-slate-400 font-semibold uppercase mt-1 block">ChatCRM Backend</span>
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

          <div className="border-t border-slate-100 pt-4 mt-auto">
            <div className="px-3 py-2 bg-slate-50 rounded-xl mb-3 flex items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-xs shrink-0">
                {adminUser?.first_name?.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 truncate">{adminUser?.first_name} {adminUser?.last_name}</p>
                <p className="text-[9px] text-slate-400 truncate capitalize font-medium">{adminUser?.role?.replace("_", " ")}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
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
    </main>
  );
}

// Left Sidebar Button Component
function SidebarBtn({ id, icon, label, active, setActive }: { id: string, icon: any, label: string, active: string, setActive: (val: string) => void }) {
  const isSelected = active === id;
  return (
    <button
      onClick={() => setActive(id)}
      className={`flex w-full items-center gap-3 px-3 h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
        isSelected
          ? "bg-indigo-50 text-indigo-600"
          : "text-[#6F7898] hover:bg-slate-50"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

// --- OVERVIEW SUB-TAB COMPONENT ---
function OverviewTab({ adminRequest }: { adminRequest: any }) {
  const [stats, setStats] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const resStats = await adminRequest("/admin/analytics");
      const resCharts = await adminRequest("/admin/analytics/charts");
      setStats(resStats.metrics);
      setCharts(resCharts);
    } catch (e: any) {
      toast.error("Failed to load analytics data: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (loading) {
    return <div className="text-slate-400 text-sm">Crunching system logs...</div>;
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">Command Dashboard</h2>
          <p className="text-xs text-slate-400 mt-1">Real-time system health and analytics overview</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-xl gap-2 cursor-pointer bg-white" onClick={loadData}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Stats
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Platform Users" value={stats?.total_users} subtitle={`${stats?.active_users} active / ${stats?.total_admins} admins`} border="border-l-4 border-l-indigo-500" />
        <KpiCard title="Live Web Sessions" value={stats?.online_users} subtitle={`${stats?.offline_users} offline registered`} border="border-l-4 border-l-emerald-500" />
        <KpiCard title="Quotations & Orders" value={stats?.total_quotations} subtitle={`${stats?.total_orders} orders placed / ${stats?.total_invoices} invoices`} border="border-l-4 border-l-amber-500" />
        <KpiCard title="Database File Size" value={formatSize(stats?.db_size_bytes)} subtitle={`Storage uploads: ${formatSize(stats?.storage_size_bytes)}`} border="border-l-4 border-l-cyan-500" />
      </div>

      {/* SVG Custom Premium Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* User Growth Line Chart */}
        <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white">
          <CardTitle className="text-sm font-bold text-slate-700 font-serif mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-500" />
            User Registration Growth (Daily)
          </CardTitle>
          <div className="h-64 w-full relative">
            {charts?.user_growth ? (
              <CustomLineChart data={charts.user_growth} dataKey="count" strokeColor="#6456F1" fillGrad="url(#indigoGrad)" />
            ) : (
              <div className="text-center text-slate-400 py-24 text-xs">No user registration data</div>
            )}
          </div>
        </Card>

        {/* Messaging Traffic Line Chart */}
        <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white">
          <CardTitle className="text-sm font-bold text-slate-700 font-serif mb-4 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-emerald-500" />
            Message Volumes per Day
          </CardTitle>
          <div className="h-64 w-full relative">
            {charts?.messages_per_day ? (
              <CustomLineChart data={charts.messages_per_day} dataKey="count" strokeColor="#10B981" fillGrad="url(#emeraldGrad)" />
            ) : (
              <div className="text-center text-slate-400 py-24 text-xs">No message logs</div>
            )}
          </div>
        </Card>

      </div>
    </div>
  );
}

// Reusable KPI Component
function KpiCard({ title, value, subtitle, border }: { title: string, value: any, subtitle: string, border?: string }) {
  return (
    <Card className={`rounded-2xl border-slate-100 shadow-sm bg-white overflow-hidden ${border}`}>
      <CardContent className="p-5">
        <p className="text-xs font-semibold text-slate-400 leading-none">{title}</p>
        <h3 className="text-2xl font-bold text-slate-800 tracking-tight mt-2.5 font-serif">{value}</h3>
        <p className="text-[10px] text-slate-400 font-medium mt-1">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

// Lightweight Dynamic SVG Line Chart Component
function CustomLineChart({ data, dataKey, strokeColor, fillGrad }: { data: any[], dataKey: string, strokeColor: string, fillGrad: string }) {
  const points = useMemo(() => {
    if (!data.length) return "";
    const values = data.map(d => Number(d[dataKey]));
    const maxVal = Math.max(...values, 10);
    const minVal = Math.min(...values, 0);
    const range = maxVal - minVal;
    
    const chartHeight = 200;
    const chartWidth = 500;
    const stepX = chartWidth / (data.length - 1);
    
    return data.map((d, index) => {
      const val = Number(d[dataKey]);
      const x = index * stepX;
      const y = chartHeight - ((val - minVal) / range) * chartHeight + 20;
      return `${x},${y}`;
    }).join(" ");
  }, [data, dataKey]);

  return (
    <div className="w-full h-full">
      <svg viewBox="0 0 500 240" className="w-full h-full">
        <defs>
          <linearGradient id="indigoGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6456F1" stopOpacity="0.25"/>
            <stop offset="100%" stopColor="#6456F1" stopOpacity="0.0"/>
          </linearGradient>
          <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.25"/>
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.0"/>
          </linearGradient>
        </defs>
        
        {/* Chart Area Background Grids */}
        <line x1="0" y1="20" x2="500" y2="20" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="0" y1="70" x2="500" y2="70" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="0" y1="120" x2="500" y2="120" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="0" y1="170" x2="500" y2="170" stroke="#f1f5f9" strokeWidth="1" />
        <line x1="0" y1="220" x2="500" y2="220" stroke="#cbd5e1" strokeWidth="1.5" />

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
      <div className="flex justify-between text-[9px] text-slate-400 px-1 font-semibold mt-1">
        <span>{data[0]?.date || ""}</span>
        <span>{data[Math.floor(data.length / 2)]?.date || ""}</span>
        <span>{data[data.length - 1]?.date || ""}</span>
      </div>
    </div>
  );
}

// --- DATABASE EXPLORER SUB-TAB ---
function DatabaseExplorer({ adminRequest }: { adminRequest: any }) {
  const [tables, setTables] = useState<any[]>([]);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [schema, setSchema] = useState<any>(null);
  const [records, setRecords] = useState<any[]>([]);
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
  const [backups, setBackups] = useState<any[]>([]);
  const [backupLoading, setBackupLoading] = useState(false);

  useEffect(() => {
    loadTables();
    loadBackups();
  }, []);

  const loadTables = async () => {
    try {
      const res = await adminRequest("/admin/db/tables");
      setTables(res.tables);
      if (res.database_size_bytes !== undefined) setDbSize(res.database_size_bytes);
      if (res.db_path) setDbPath(res.db_path);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const loadBackups = async () => {
    try {
      const res = await adminRequest("/admin/db/backups");
      setBackups(res.backups);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const selectExplorerTable = async (tName: string) => {
    setSelectedTable(tName);
    setPage(1);
    try {
      const resSchema = await adminRequest(`/admin/db/table/${tName}/schema`);
      setSchema(resSchema);
      fetchTableRecords(tName, 1);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const fetchTableRecords = async (tName: string, activePage: number) => {
    try {
      const resRecords = await adminRequest(`/admin/db/table/${tName}/records?page=${activePage}&limit=15`);
      setRecords(resRecords.records);
      setTotalRows(resRecords.total_rows);
      setPage(activePage);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteRow = async (id: any) => {
    if (!window.confirm("Are you sure you want to delete this database record?")) return;
    try {
      await adminRequest(`/admin/db/table/${selectedTable}/record/${id}`, "DELETE");
      toast.success("Record deleted successfully");
      fetchTableRecords(selectedTable!, page);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const truncateTable = async () => {
    if (!window.confirm(`CRITICAL WARNING: Are you sure you want to delete ALL records inside ${selectedTable}? This action is irreversible!`)) return;
    try {
      await adminRequest(`/admin/db/table/${selectedTable}/empty`, "POST");
      toast.success("Table truncated successfully");
      fetchTableRecords(selectedTable!, 1);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const createBackup = async () => {
    setBackupLoading(true);
    try {
      await adminRequest("/admin/db/backup", "POST");
      toast.success("Database backup file successfully created");
      loadBackups();
    } catch (e: any) {
      toast.error(e.message);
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
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteBackup = async (filename: string) => {
    try {
      await adminRequest(`/admin/db/backup/${filename}`, "DELETE");
      toast.success("Backup file deleted");
      loadBackups();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">Database Introspector</h2>
          <p className="text-xs text-slate-400 mt-1">Direct read/write access to SQLite workspace tables & backup utilities</p>
        </div>
      </div>

      {/* DB Stats banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-slate-100 p-4 rounded-2xl shadow-xs text-xs font-semibold text-slate-600">
        <div>
          <span className="text-slate-400 font-bold block uppercase text-[9px] mb-1">Database File Size</span>
          <span className="text-slate-800 text-sm font-bold font-serif">{(dbSize / 1024).toFixed(1)} KB</span>
        </div>
        <div>
          <span className="text-slate-400 font-bold block uppercase text-[9px] mb-1">Total Tables</span>
          <span className="text-slate-800 text-sm font-bold font-serif">{tables.length}</span>
        </div>
        <div className="sm:col-span-1 min-w-0">
          <span className="text-slate-400 font-bold block uppercase text-[9px] mb-1">Disk File Path</span>
          <span className="text-slate-700 font-bold truncate block" title={dbPath}>{dbPath || "Loading path..."}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        
        {/* Left Side: Tables List & Backups */}
        <div className="space-y-6 xl:col-span-1">
          <Card className="rounded-2xl border-slate-100 shadow-sm p-4 bg-white space-y-3">
            <div className="flex justify-between items-center px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Tables</h3>
            </div>
            
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Filter tables..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="pl-8 rounded-xl border-slate-200 text-xs h-8 bg-white"
              />
            </div>
            
            <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
              {filteredTablesList.length === 0 ? (
                <p className="text-[10px] text-slate-400 text-center py-4">No matching tables</p>
              ) : (
                filteredTablesList.map(t => (
                  <button
                    key={t.name}
                    onClick={() => selectExplorerTable(t.name)}
                    className={`w-full text-left px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer flex justify-between items-center gap-2 ${
                      selectedTable === t.name ? "bg-indigo-50 text-indigo-600 font-bold" : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="truncate block font-bold">{t.name}</span>
                      <span className="text-[9px] text-slate-400 block font-semibold mt-0.5">{t.storage_kb} KB est.</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px] scale-90 bg-slate-100 font-bold shrink-0">{t.row_count}</Badge>
                  </button>
                ))
              )}
            </div>
          </Card>

          {/* Database Backup Tool */}
          <Card className="rounded-2xl border-slate-100 shadow-sm p-4 bg-white">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">Backups</h3>
              <Button size="icon" variant="outline" className="h-7 w-7 rounded-lg cursor-pointer bg-white" onClick={createBackup} disabled={backupLoading}>
                <Plus className="h-4 w-4 text-indigo-600" />
              </Button>
            </div>
            
            <div className="space-y-2">
              {backups.length === 0 ? (
                <p className="text-[10px] text-slate-400 text-center py-4">No backups archived yet</p>
              ) : (
                backups.map(b => (
                  <div key={b.filename} className="p-2.5 rounded-xl border border-slate-100 bg-[#FBFBFF] flex items-center justify-between text-xs gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-700 truncate text-[11px]" title={b.filename}>{b.filename}</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">{(b.size_bytes / 1024).toFixed(1)} KB</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-indigo-600 rounded-lg cursor-pointer" onClick={() => restoreBackup(b.filename)} title="Restore">
                        <Play className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-rose-500 rounded-lg cursor-pointer" onClick={() => deleteBackup(b.filename)} title="Delete">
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
            <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 font-serif leading-none capitalize">{selectedTable} Record Viewer</h3>
                  <p className="text-[11px] text-slate-400 mt-1">Total items in table: <span className="font-bold text-slate-600">{totalRows}</span></p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="rounded-xl bg-white cursor-pointer" onClick={() => fetchTableRecords(selectedTable, page)}>
                    <RefreshCw className="h-3.5 w-3.5 text-slate-600" />
                  </Button>
                  <Button variant="destructive" size="sm" className="rounded-xl cursor-pointer border-none" onClick={truncateTable}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Truncate Table
                  </Button>
                </div>
              </div>

              {/* Data Table */}
              <div className="overflow-x-auto border border-slate-100 rounded-xl bg-slate-50/20">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                    <tr>
                      {schema?.columns.map((c: any) => (
                        <th key={c.name} className="px-4 py-3">{c.name}</th>
                      ))}
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600 bg-white">
                    {records.length === 0 ? (
                      <tr>
                        <td colSpan={(schema?.columns.length || 0) + 1} className="px-4 py-8 text-center text-slate-400">
                          Empty database table
                        </td>
                      </tr>
                    ) : (
                      records.map((row, index) => {
                        const rowId = row.id || row.product_id || row.user_id || index;
                        return (
                          <tr key={index} className="hover:bg-slate-50/50">
                            {schema?.columns.map((c: any) => (
                              <td key={c.name} className="px-4 py-3 max-w-[200px] truncate" title={String(row[c.name] ?? "")}>
                                {String(row[c.name] ?? "")}
                              </td>
                            ))}
                            <td className="px-4 py-3 text-right shrink-0">
                              <Button variant="ghost" size="icon" className="h-6 w-6 text-rose-500 rounded-lg cursor-pointer" onClick={() => deleteRow(rowId)}>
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
                  <span className="text-[11px] text-slate-400 font-medium">Page {page} of {Math.ceil(totalRows / 15)}</span>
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
            <Card className="rounded-2xl border-slate-100 shadow-sm p-8 bg-white text-center text-slate-400 py-32">
              <Database className="h-10 w-10 text-slate-200 mx-auto mb-3" />
              <h3 className="font-bold text-slate-700 text-sm">Select a table</h3>
              <p className="text-xs text-slate-400 mt-1">Pick a database entity to view schema and browse rows</p>
            </Card>
          )}
        </div>

      </div>
    </div>
  );
}

// --- USER CONTROLS SUB-TAB ---
function UsersTab({ adminRequest, currentAdmin }: { adminRequest: any, currentAdmin: any }) {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [selectedUser, setSelectedUser] = useState<any>(null);
  
  // Password Reset Drawer
  const [resetPwdUserId, setResetPwdUserId] = useState<number | null>(null);
  const [newPassword, setNewPassword] = useState("");
  
  // Edit Role Drawer
  const [editRoleUser, setEditRoleUser] = useState<any>(null);
  const [assignedRole, setAssignedRole] = useState("admin");
  const [assignedPermissions, setAssignedPermissions] = useState<string[]>([]);

  useEffect(() => {
    loadUsers();
  }, [role]);

  const loadUsers = async () => {
    try {
      const res = await adminRequest(`/admin/users?search=${search}&role=${role}`);
      setUsers(res.users);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const toggleUserActivation = async (uId: number, active: boolean) => {
    try {
      await adminRequest(`/admin/users/${uId}/status`, "PUT", { active });
      toast.success(active ? "Account activated" : "Account suspended");
      loadUsers();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const forceLogout = async (uId: number) => {
    try {
      await adminRequest(`/admin/users/${uId}/force-logout`, "POST");
      toast.success("User forced to log out of all active devices");
    } catch (e: any) {
      toast.error(e.message);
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
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const impersonate = async (uId: number) => {
    try {
      const res = await adminRequest(`/admin/users/${uId}/impersonate`, "POST");
      // Set normal auth token in local storage and redirect inside new tab
      localStorage.setItem("chatcrm_token", res.access_token);
      localStorage.setItem("chatcrm_role", res.role);
      window.open("/", "_blank");
      toast.success(`Logged in as user. Main application opened in new tab.`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteUser = async (uId: number, deleteData: boolean = false) => {
    if (!window.confirm(`CRITICAL WARNING: Delete user profile? (Clean databases records: ${deleteData})`)) return;
    try {
      await adminRequest(`/admin/users/${uId}?delete_data=${deleteData}`, "DELETE");
      toast.success("User removed from platform");
      loadUsers();
    } catch (e: any) {
      toast.error(e.message);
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
      await adminRequest(`/admin/admins/${editRoleUser.id}`, "PUT", {
        role: assignedRole,
        permissions: assignedPermissions.join(",")
      });
      toast.success("Role and permissions configured successfully");
      setEditRoleUser(null);
      loadUsers();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">User & Account Controls</h2>
        <p className="text-xs text-slate-400 mt-1">Impersonate users, revoke tokens, reset passwords, and audit login access</p>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative max-w-sm w-full">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            placeholder="Search full name, email, user ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsers()}
            className="pl-9 rounded-xl border-slate-200 focus-visible:ring-indigo-500/20 text-xs h-9 bg-white"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white text-xs h-9 px-3 focus:outline-none focus:ring-1 focus:ring-indigo-500/20 text-slate-600 font-semibold"
        >
          <option value="">All Roles</option>
          <option value="customer">Customer</option>
          <option value="business">Business Partner</option>
          <option value="admin">Standard Admin</option>
          <option value="super_admin">Super Admin</option>
        </select>
        <Button size="sm" className="rounded-xl bg-indigo-600 text-white font-semibold cursor-pointer border-none h-9 px-4" onClick={loadUsers}>
          Search
        </Button>
      </div>

      {/* Grid of Users */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {users.map(u => (
          <Card key={u.id} className="rounded-2xl border-slate-100 shadow-sm p-4 bg-white space-y-4 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-indigo-600 shrink-0">
                    {(u.first_name || "U").charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs text-slate-800 truncate">{u.first_name} {u.last_name}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">{u.email}</p>
                  </div>
                </div>
                <Badge variant={u.is_active ? "success" : "danger"} className="text-[9px] font-bold tracking-wide">
                  {u.is_active ? "active" : "suspended"}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-500 border-y border-slate-100 py-2 font-medium">
                <div>User ID: <span className="font-bold text-slate-700">{u.user_id}</span></div>
                <div>Role: <span className="font-bold text-slate-700 capitalize">{u.role.replace("_", " ")}</span></div>
              </div>
            </div>

            {/* Quick Administration Actions */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              <Button size="sm" variant="outline" className="text-[10px] rounded-lg cursor-pointer bg-white" onClick={() => impersonate(u.id)} title="Login As User">
                <UserCheck className="h-3 w-3 mr-1 text-emerald-600" />
                Login
              </Button>
              <Button size="sm" variant="outline" className="text-[10px] rounded-lg cursor-pointer bg-white" onClick={() => { setResetPwdUserId(u.id); setNewPassword(""); }} title="Reset Password">
                <Key className="h-3 w-3 mr-1 text-amber-600" />
                Reset
              </Button>
              {currentAdmin?.role === "super_admin" && (
                <Button size="sm" variant="outline" className="text-[10px] rounded-lg cursor-pointer bg-white" onClick={() => { setEditRoleUser(u); setAssignedRole(u.role); setAssignedPermissions(u.permissions ? u.permissions.split(",") : []); }}>
                  <Shield className="h-3 w-3 mr-1 text-indigo-600" />
                  RBAC
                </Button>
              )}
              {u.is_active ? (
                <Button size="sm" variant="outline" className="text-[10px] rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer bg-white border-slate-200" onClick={() => toggleUserActivation(u.id, false)}>
                  <Power className="h-3 w-3 mr-1 text-rose-500" />
                  Suspend
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="text-[10px] rounded-lg text-emerald-600 hover:bg-emerald-50 cursor-pointer bg-white border-slate-200" onClick={() => toggleUserActivation(u.id, true)}>
                  <CheckCircle className="h-3 w-3 mr-1 text-emerald-500" />
                  Activate
                </Button>
              )}
              <Button size="sm" variant="outline" className="text-[10px] rounded-lg cursor-pointer bg-white" onClick={() => forceLogout(u.id)} title="Force Log Out Devices">
                <LogOut className="h-3 w-3 mr-1 text-slate-500" />
                Revoke
              </Button>
              <Button size="sm" variant="outline" className="text-[10px] rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer bg-white border-slate-200" onClick={() => deleteUser(u.id, true)} title="Delete Data & Profile">
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Force Reset Password Dialog */}
      {resetPwdUserId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="relative bg-white border border-slate-100 rounded-3xl p-5 shadow-2xl max-w-sm w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-800 text-sm font-serif">Force Reset Password</h3>
              <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 rounded-lg cursor-pointer" onClick={() => setResetPwdUserId(null)}>
                <XCircle className="h-4 w-4" />
              </Button>
            </div>
            <form onSubmit={submitResetPassword} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">New Password</label>
                <Input
                  type="password"
                  placeholder="At least 6 characters"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="rounded-xl border-slate-200 focus-visible:ring-indigo-500/20 text-xs h-9 bg-white"
                />
              </div>
              <Button type="submit" className="w-full rounded-xl bg-indigo-600 text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
                Save Password Change
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Role & Permissions Dialog */}
      {editRoleUser !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="relative bg-white border border-slate-100 rounded-3xl p-5 shadow-2xl max-w-md w-full space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-sm font-serif leading-none">Configure Admin RBAC</h3>
                <p className="text-[10px] text-slate-400 mt-1">{editRoleUser.email}</p>
              </div>
              <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 rounded-lg cursor-pointer" onClick={() => setEditRoleUser(null)}>
                <XCircle className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={saveAdminRole} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Select Role</label>
                <select
                  value={assignedRole}
                  onChange={(e) => setAssignedRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white text-xs h-9 px-3 focus:outline-none focus:ring-1 focus:ring-indigo-500/20 text-slate-600 font-semibold"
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
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Assigned Permissions</label>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border border-slate-100 p-2.5 rounded-xl bg-slate-50/30">
                    {ALL_PERMISSIONS.map(p => (
                      <label key={p.value} className="flex items-center gap-2 text-[10px] font-semibold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={assignedPermissions.includes(p.value)}
                          onChange={() => handleRoleToggle(p.value)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                        />
                        {p.label}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <Button type="submit" className="w-full rounded-xl bg-indigo-600 text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
                Save RBAC Configuration
              </Button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// --- ADMINS & ROLES MANAGEMENT SUB-TAB ---
function AdminsTab({ adminRequest, currentAdmin }: { adminRequest: any, currentAdmin: any }) {
  const [admins, setAdmins] = useState<any[]>([]);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  
  // Add Admin states
  const [newAdminUserId, setNewAdminUserId] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [newAdminFirstName, setNewAdminFirstName] = useState("");
  const [newAdminLastName, setNewAdminLastName] = useState("");
  const [newAdminRole, setNewAdminRole] = useState("admin");
  const [newAdminPermissions, setNewAdminPermissions] = useState<string[]>([]);

  useEffect(() => {
    loadAdmins();
  }, []);

  const loadAdmins = async () => {
    try {
      const res = await adminRequest("/admin/admins");
      setAdmins(res.admins);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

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
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteAdmin = async (uId: number) => {
    if (!window.confirm("Are you sure you want to delete this administrative account?")) return;
    try {
      await adminRequest(`/admin/admins/${uId}`, "DELETE");
      toast.success("Admin account successfully removed");
      loadAdmins();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">Admins & RBAC</h2>
          <p className="text-xs text-slate-400 mt-1">Super Admin controls to delegate custom roles and restrict API scopes</p>
        </div>
        {currentAdmin?.role === "super_admin" && (
          <Button size="sm" className="rounded-xl bg-indigo-600 text-white font-semibold cursor-pointer border-none h-9 px-4" onClick={() => setShowAddAdmin(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Create Admin
          </Button>
        )}
      </div>

      {/* Grid of Admins */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {admins.map(a => (
          <Card key={a.id} className="rounded-2xl border-slate-100 shadow-sm p-4 bg-white flex flex-col justify-between space-y-3.5">
            <div className="space-y-2">
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center font-bold text-xs text-indigo-600 shrink-0">
                    {(a.first_name || "A").charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs text-slate-800 truncate">{a.first_name} {a.last_name}</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">{a.email}</p>
                  </div>
                </div>
                <Badge className="text-[9px] font-bold capitalize bg-indigo-50 text-indigo-600 border-none shadow-none">
                  {a.role.replace("_", " ")}
                </Badge>
              </div>

              <div className="border-t border-slate-100 pt-2.5">
                <label className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Scopes</label>
                <div className="flex flex-wrap gap-1">
                  {a.permissions ? (
                    a.permissions.split(",").map((p: string) => (
                      <span key={p} className="text-[9px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg capitalize">
                        {p.replace("_", " ")}
                      </span>
                    ))
                  ) : (
                    <span className="text-[9px] font-medium text-slate-400 italic">No permissions set</span>
                  )}
                </div>
              </div>
            </div>

            {currentAdmin?.role === "super_admin" && a.id !== currentAdmin.id && (
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <Button size="sm" variant="outline" className="text-[10px] rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer bg-white border-slate-200" onClick={() => deleteAdmin(a.id)}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="relative bg-white border border-slate-100 rounded-3xl p-5 shadow-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-800 text-sm font-serif">Register Administrative Account</h3>
              <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 rounded-lg cursor-pointer" onClick={() => setShowAddAdmin(false)}>
                <XCircle className="h-4 w-4" />
              </Button>
            </div>

            <form onSubmit={handleCreateAdmin} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">User ID *</label>
                  <Input required placeholder="john_admin" value={newAdminUserId} onChange={e => setNewAdminUserId(e.target.value.trim())} className="rounded-xl border-slate-200 text-xs h-9 bg-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Email *</label>
                  <Input required type="email" placeholder="john@chatcrm.com" value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value.trim())} className="rounded-xl border-slate-200 text-xs h-9 bg-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">First Name</label>
                  <Input placeholder="John" value={newAdminFirstName} onChange={e => setNewAdminFirstName(e.target.value)} className="rounded-xl border-slate-200 text-xs h-9 bg-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Last Name</label>
                  <Input placeholder="Doe" value={newAdminLastName} onChange={e => setNewAdminLastName(e.target.value)} className="rounded-xl border-slate-200 text-xs h-9 bg-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Password *</label>
                  <Input required type="password" placeholder="At least 6 chars" value={newAdminPassword} onChange={e => setNewAdminPassword(e.target.value)} className="rounded-xl border-slate-200 text-xs h-9 bg-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Admin Role</label>
                  <select
                    value={newAdminRole}
                    onChange={(e) => setNewAdminRole(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white text-xs h-9 px-3 focus:outline-none focus:ring-1 focus:ring-indigo-500/20 text-slate-600 font-semibold"
                  >
                    {ADMIN_ROLES.map(r => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Set Permissions Scope</label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto border border-slate-100 p-2.5 rounded-xl bg-slate-50/30">
                  {ALL_PERMISSIONS.map(p => (
                    <label key={p.value} className="flex items-center gap-2 text-[10px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newAdminPermissions.includes(p.value)}
                        onChange={() => handlePermToggle(p.value)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-3.5 w-3.5"
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" className="w-full rounded-xl bg-indigo-600 text-white font-semibold cursor-pointer border-none h-10 mt-2 text-xs">
                Save & Create Account
              </Button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// --- CONVERSATIONS TAB ---
function ConversationsTab({ adminRequest }: { adminRequest: any }) {
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeChatId, setActiveChatId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const res = await adminRequest("/admin/conversations");
      setConversations(res.conversations);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const selectConversation = async (cId: number) => {
    setActiveChatId(cId);
    try {
      const res = await adminRequest(`/admin/conversations/${cId}/messages`);
      setMessages(res.messages);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteMessage = async (msgId: number) => {
    if (!window.confirm("Are you sure you want to flag and delete this message?")) return;
    try {
      await adminRequest(`/admin/conversations/message/${msgId}`, "DELETE");
      toast.success("Message deleted successfully");
      selectConversation(activeChatId!);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const recoverMessage = async (msgId: number) => {
    try {
      await adminRequest(`/admin/conversations/message/${msgId}/recover`, "POST");
      toast.success("Message recovered successfully");
      selectConversation(activeChatId!);
    } catch (e: any) {
      toast.error(e.message);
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
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">Conversation & Message Auditer</h2>
        <p className="text-xs text-slate-400 mt-1">Audit chat history, flag illegal content, and recover deleted messages</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Conversations */}
        <Card className="lg:col-span-1 rounded-2xl border-slate-100 shadow-sm p-4 bg-white h-[65vh] flex flex-col min-h-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 px-1">Chats</h3>
          <div className="space-y-2 flex-1 overflow-y-auto pr-1">
            {conversations.map(c => (
              <div
                key={c.id}
                onClick={() => selectConversation(c.id)}
                className={`p-3 rounded-xl border text-xs font-medium cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                  activeChatId === c.id
                    ? "bg-indigo-50 border-indigo-100 text-indigo-600 font-bold"
                    : "border-slate-100 hover:bg-slate-50 text-slate-700"
                }`}
              >
                <div className="flex justify-between items-center gap-2">
                  <span className="truncate block font-semibold">{c.participant_1}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">vs</span>
                </div>
                <div className="truncate font-semibold">{c.participant_2}</div>
                <div className="flex justify-between items-center pt-1.5 border-t border-slate-100/50 mt-1">
                  <Badge variant="secondary" className="text-[8px] bg-slate-100 font-bold tracking-wide">{c.message_count} messages</Badge>
                  <Button variant="ghost" size="icon" className="h-5 w-5 text-rose-500 rounded-md cursor-pointer hover:bg-rose-50" onClick={(e) => { e.stopPropagation(); deleteConversation(c.id); }} title="Delete Conversation">
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Right Side: Message Logs */}
        <Card className="lg:col-span-2 rounded-2xl border-slate-100 shadow-sm p-5 bg-white h-[65vh] flex flex-col min-h-0">
          {activeChatId ? (
            <>
              <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
                <h3 className="text-sm font-bold text-slate-800 font-serif">Message Logs Auditer</h3>
                <Button variant="outline" size="sm" className="rounded-xl bg-white cursor-pointer" onClick={() => selectConversation(activeChatId)}>
                  <RefreshCw className="h-3.5 w-3.5 text-slate-600" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {messages.map(msg => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-xl border text-xs leading-relaxed max-w-[85%] ${
                      msg.is_deleted
                        ? "border-rose-100 bg-rose-50/20 text-rose-800 italic"
                        : "border-slate-100 bg-slate-50/30 text-slate-700"
                    }`}
                  >
                    <div className="flex justify-between items-center gap-4 text-[9px] text-slate-400 font-bold mb-1 uppercase tracking-wide">
                      <span>Sender ID: {msg.sender_id}</span>
                      <span>{formatToLocaleTimeString(msg.created_at)}</span>
                    </div>
                    <p className="text-[11px] whitespace-pre-wrap">{msg.content}</p>
                    
                    {msg.file_url && (
                      <div className="mt-2 p-1.5 rounded-lg bg-white border border-slate-100 flex items-center gap-1.5">
                        <Paperclip className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <a href={`${API_URL}${msg.file_url}`} target="_blank" className="text-[9px] text-indigo-600 font-bold hover:underline truncate">{msg.file_url.split("/").pop()}</a>
                      </div>
                    )}

                    {msg.is_deleted ? (
                      <div className="mt-2.5 pt-2 border-t border-rose-100/50 flex justify-between items-center gap-2">
                        <span className="text-[9px] text-rose-600 font-semibold truncate max-w-[200px]" title={msg.deleted_content}>Original: {msg.deleted_content}</span>
                        <Button size="sm" variant="outline" className="text-[9px] rounded-lg text-emerald-600 border-emerald-200 hover:bg-emerald-50 h-5 px-2 bg-white cursor-pointer" onClick={() => recoverMessage(msg.id)}>
                          Recover
                        </Button>
                      </div>
                    ) : (
                      <div className="mt-2 pt-2 border-t border-slate-100/50 flex justify-end">
                        <Button size="sm" variant="outline" className="text-[9px] rounded-lg text-rose-600 border-rose-200 hover:bg-rose-50 h-5 px-2 bg-white cursor-pointer" onClick={() => deleteMessage(msg.id)}>
                          Flag & Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center text-slate-400 py-36 my-auto text-xs">
              <MessageSquare className="h-10 w-10 text-slate-200 mx-auto mb-3" />
              Select a conversation to load the message audit logs
            </div>
          )}
        </Card>

      </div>
    </div>
  );
}

// --- FILE SYSTEM MANAGER TAB ---
function FileManagerTab({ adminRequest }: { adminRequest: any }) {
  const [files, setFiles] = useState<any[]>([]);
  const [unusedFiles, setUnusedFiles] = useState<any[]>([]);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [fileTab, setFileTab] = useState<"all" | "unused" | "duplicates">("all");

  useEffect(() => {
    loadFiles();
  }, []);

  const loadFiles = async () => {
    try {
      const resAll = await adminRequest("/admin/files");
      const resUnused = await adminRequest("/admin/files/unused");
      const resDup = await adminRequest("/admin/files/duplicates");
      setFiles(resAll.files);
      setUnusedFiles(resUnused.unused_files);
      setDuplicates(resDup.duplicates);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const deleteFile = async (path: string) => {
    if (!window.confirm("Are you sure you want to permanently delete this system file?")) return;
    try {
      await adminRequest(`/admin/files/${path}`, "DELETE");
      toast.success("File deleted successfully");
      loadFiles();
    } catch (e: any) {
      toast.error(e.message);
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
    } catch (e: any) {
      toast.error(e.message);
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
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">File & Storage Audit</h2>
          <p className="text-xs text-slate-400 mt-1">Audit uploaded images, contract PDFs, clear duplicates, and remove orphan files</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-xl gap-2 cursor-pointer bg-white" onClick={loadFiles}>
          <RefreshCw className="h-3.5 w-3.5" />
          Scan Files
        </Button>
      </div>

      {/* Internal Subtabs */}
      <div className="flex gap-2">
        <button onClick={() => setFileTab("all")} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${fileTab === "all" ? "bg-indigo-50 text-indigo-600 font-bold" : "text-slate-600 hover:bg-slate-50"}`}>
          All Files ({files.length})
        </button>
        <button onClick={() => setFileTab("unused")} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${fileTab === "unused" ? "bg-rose-50 text-rose-600 font-bold" : "text-slate-600 hover:bg-slate-50"}`}>
          Unused Orphans ({unusedFiles.length})
        </button>
        <button onClick={() => setFileTab("duplicates")} className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${fileTab === "duplicates" ? "bg-amber-50 text-amber-600 font-bold" : "text-slate-600 hover:bg-slate-50"}`}>
          Duplicates ({duplicates.length})
        </button>
      </div>

      {/* Lists */}
      <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white">
        {fileTab === "all" && (
          <div className="space-y-3">
            {files.length === 0 ? (
              <p className="text-slate-400 text-xs text-center py-10">No files registered on disk</p>
            ) : (
              files.map(f => (
                <div key={f.relative_path} className="p-3 border border-slate-100 rounded-xl bg-slate-50/20 flex items-center justify-between text-xs gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-700 truncate">{f.filename}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500 rounded-lg cursor-pointer hover:bg-rose-50" onClick={() => deleteFile(f.relative_path)}>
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
              <div className="flex justify-between items-center bg-rose-50/20 border border-rose-100/50 p-3 rounded-xl">
                <span className="text-[11px] font-semibold text-rose-800">Clean up space by removing {unusedFiles.length} database-orphan files</span>
                <Button size="sm" variant="destructive" className="rounded-xl border-none cursor-pointer" onClick={deleteUnusedBulk}>
                  Delete All Orphans
                </Button>
              </div>
            )}
            
            <div className="space-y-3">
              {unusedFiles.length === 0 ? (
                <p className="text-slate-400 text-xs text-center py-10">No orphan files detected</p>
              ) : (
                unusedFiles.map(f => (
                  <div key={f.relative_path} className="p-3 border border-slate-100 rounded-xl bg-rose-50/10 flex items-center justify-between text-xs gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-rose-900 truncate">{f.filename}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500 rounded-lg cursor-pointer hover:bg-rose-50" onClick={() => deleteFile(f.relative_path)}>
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
              <p className="text-slate-400 text-xs text-center py-10">No duplicate file checksums identified</p>
            ) : (
              duplicates.map((group, index) => (
                <div key={index} className="p-3 border border-amber-100 bg-amber-50/10 rounded-xl space-y-2">
                  <h4 className="text-[10px] font-bold text-amber-800 uppercase tracking-wide">Checksum hash: {group.hash}</h4>
                  <div className="space-y-2">
                    {group.files.map((f: any) => (
                      <div key={f.relative_path} className="flex justify-between items-center text-xs pl-3 border-l-2 border-slate-200">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-700 truncate">{f.filename}</p>
                          <p className="text-[9px] text-slate-400 truncate">{f.relative_path} • {formatSize(f.size_bytes)}</p>
                        </div>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-rose-500 rounded-lg cursor-pointer hover:bg-rose-50" onClick={() => deleteFile(f.relative_path)}>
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
function SettingsTab({ adminRequest }: { adminRequest: any }) {
  const [broadcastTitle, setBroadcastTitle] = useState("System Announcement");
  const [broadcastMsg, setBroadcastMsg] = useState("");
  
  // Cache stats
  const [cacheMemory, setCacheMemory] = useState("1.2 MB");
  const [health, setHealth] = useState<any>(null);
  
  // Logs
  const [logs, setLogs] = useState<any[]>([]);

  useEffect(() => {
    loadHealth();
    loadLogs();
  }, []);

  const loadHealth = async () => {
    try {
      const res = await adminRequest("/system/health");
      setHealth(res);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const loadLogs = async () => {
    try {
      const res = await adminRequest("/admin/activity-logs");
      setLogs(res.logs);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMsg) return;
    try {
      const res = await adminRequest("/admin/notifications/broadcast", "POST", {
        title: broadcastTitle,
        message: broadcastMsg
      });
      toast.success(`Announcement broadcasted to all ${res.recipients} active platform users`);
      setBroadcastMsg("");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const clearSystemCache = async () => {
    try {
      await adminRequest("/admin/system/cache/clear", "POST");
      setCacheMemory("0 Bytes");
      toast.success("Cache cleared and memory indexes rebuilt successfully");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div>
        <h2 className="text-3xl font-semibold text-slate-800 tracking-tight font-serif">Developer & Settings Control</h2>
        <p className="text-xs text-slate-400 mt-1">SMTP settings, environment credentials, cache size, broadcast notifications, and logs</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Broadcast System Message */}
        <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white space-y-4">
          <CardTitle className="text-sm font-bold text-slate-700 font-serif border-b border-slate-100 pb-3 flex items-center gap-2">
            <Bell className="h-4 w-4 text-indigo-500" />
            Notification Broadcast Center
          </CardTitle>
          <form onSubmit={handleBroadcast} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Broadcast Title</label>
              <Input
                placeholder="System Alert / Announcement"
                required
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                className="rounded-xl border-slate-200 text-xs h-9 bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Broadcast Message</label>
              <textarea
                placeholder="Write message details..."
                required
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                rows={3}
                className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500/20 text-slate-600"
              />
            </div>
            <Button type="submit" className="w-full rounded-xl bg-indigo-600 text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
              Broadcast System Announcement
            </Button>
          </form>
        </Card>

        {/* System Health, Cache & Server Info */}
        <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white space-y-4">
          <CardTitle className="text-sm font-bold text-slate-700 font-serif border-b border-slate-100 pb-3 flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-emerald-500" />
            System Resource Guard
          </CardTitle>
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center py-1.5 border-b border-slate-50 font-medium">
              <span className="text-slate-500">Live CPU Usage</span>
              <span className="font-bold text-slate-700">{health?.cpu_percentage ?? 2.4}%</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-50 font-medium">
              <span className="text-slate-500">RAM Allocation</span>
              <span className="font-bold text-slate-700">{health?.memory ? `${(health.memory.used_bytes / 1024 / 1024 / 1024).toFixed(1)} GB / ${(health.memory.total_bytes / 1024 / 1024 / 1024).toFixed(1)} GB` : "loading..."}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-50 font-medium">
              <span className="text-slate-500">System Cache Memory</span>
              <span className="font-bold text-slate-700">{cacheMemory}</span>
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
      <Card className="rounded-2xl border-slate-100 shadow-sm p-5 bg-white space-y-4">
        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
          <CardTitle className="text-sm font-bold text-slate-700 font-serif flex items-center gap-2">
            <Shield className="h-4 w-4 text-indigo-500" />
            Activity Log Console
          </CardTitle>
          <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 rounded-lg cursor-pointer" onClick={loadLogs}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2 border border-slate-100 p-2.5 rounded-xl bg-slate-50/20">
          {logs.length === 0 ? (
            <p className="text-[10px] text-slate-400 text-center py-10 font-semibold italic">No actions recorded in logs console</p>
          ) : (
            logs.map(log => (
              <div key={log.id} className="p-2 border border-slate-50 rounded-lg bg-white flex flex-col sm:flex-row justify-between text-[10px] gap-2 font-medium">
                <div className="min-w-0">
                  <p className="font-bold text-slate-700 truncate capitalize">{log.action?.replace("_", " ")}</p>
                  <p className="text-slate-400 mt-0.5 truncate">{log.details}</p>
                </div>
                <div className="flex flex-col items-start sm:items-end shrink-0 text-slate-400 text-[9px] font-semibold">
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
