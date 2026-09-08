"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Chats, Database, Folder, Gear, Shield, SignOut, SquaresFour, Users, WarningCircle } from "@/components/hero-icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LegalFooter } from "@/components/features/shell/LegalFooter";
import { toast, Toaster } from "sonner";
import { API_URL } from "@/app/admin/lib/admin-types";
import type { AdminRequest, AdminUser } from "@/app/admin/lib/admin-types";
import { adminLoginSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { FieldError } from "@/components/ui/field-error";
import { OverviewTab } from "./components/overview-tab";
import { DatabaseExplorer } from "./components/database-explorer";
import { UsersTab } from "./components/users-tab";
import { AdminsTab } from "./components/admins-tab";
import { ConversationsTab } from "./components/conversations-tab";
import { FileManagerTab } from "./components/file-manager-tab";
import { SettingsTab } from "./components/settings-tab";

export default function AdminPortal() {
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("chatcrm_admin_token");
  });
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [logoutOpen, setLogoutOpen] = useState(false);

  // Login Form States
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const { errors, validate, validateField } = useFormValidation(adminLoginSchema);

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
    if (!validate({ email, password })) return;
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
        <Card className="w-full max-w-md border-border/80 shadow-[var(--shadow-soft)] bg-surface rounded-[14px] overflow-hidden animate-enter">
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
                  onChange={(e) => { setEmail(e.target.value); validateField("email", e.target.value); }}
                  required
                  className="rounded-[10px] border-border focus-visible:ring-primary/20 text-sm h-10"
                />
                <FieldError error={errors.email} />
              </div>
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-muted-foreground">Password</label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); validateField("password", e.target.value); }}
                  required
                  className="rounded-[10px] border-border focus-visible:ring-primary/20 text-sm h-10"
                />
                <FieldError error={errors.password} />
              </div>
              <Button
                type="submit"
                disabled={loginLoading}
                className="w-full rounded-[10px] bg-primary text-white font-semibold h-11 hover:opacity-90 shadow-sm cursor-pointer border-none mt-2"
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
        <aside className="w-14 min-[822px]:w-[240px] bg-surface border-r border-border flex flex-col p-3 min-[822px]:p-4 shrink-0 shadow-xs">
          <div className="flex items-center justify-center md:justify-start gap-3 px-0 md:px-3 py-4 border-b border-border mb-6">
            <div className="h-8 w-8 rounded-[10px] bg-primary flex items-center justify-center text-white shrink-0">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div className="hidden min-[822px]:block">
              <h1 className="font-bold text-sm text-foreground tracking-tight leading-none">AdminSphere</h1>
              <span className="text-xs text-muted-foreground font-semibold uppercase mt-1 block">ChatCRM Backend</span>
            </div>
          </div>

          <div className="space-y-1 flex-1">
            <SidebarBtn id="dashboard" icon={<SquaresFour className="h-4 w-4" />} label="Dashboard" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="db" icon={<Database className="h-4 w-4" />} label="Database Explorer" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="users" icon={<Users className="h-4 w-4" />} label="User Controls" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="admins" icon={<Shield className="h-4 w-4" />} label="Admins & Roles" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="conversations" icon={<Chats className="h-4 w-4" />} label="Conversations" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="files" icon={<Folder className="h-4 w-4" />} label="File Manager" active={activeTab} setActive={setActiveTab} />
            <SidebarBtn id="settings" icon={<Gear className="h-4 w-4" />} label="System Settings" active={activeTab} setActive={setActiveTab} />
          </div>

          <div className="border-t border-border pt-4 mt-auto">
            <div className="hidden min-[822px]:flex px-3 py-2 bg-surface-2 rounded-[10px] mb-3 items-center gap-2 min-w-0">
              <div className="h-7 w-7 rounded-full bg-primary/[0.12] flex items-center justify-center text-primary font-bold text-xs shrink-0">
                {adminUser?.first_name?.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground truncate">{adminUser?.first_name} {adminUser?.last_name}</p>
                <p className="text-xs text-muted-foreground truncate capitalize font-medium">{adminUser?.role?.replace("_", " ")}</p>
              </div>
            </div>
            <button
              onClick={() => setLogoutOpen(true)}
              className="flex w-full items-center justify-center md:justify-start gap-2.5 px-0 md:px-3 py-2.5 rounded-[10px] text-xs font-semibold text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] transition-colors text-left cursor-pointer"
            >
              <SignOut className="h-4 w-4 shrink-0" />
              <span className="hidden min-[822px]:inline">Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Content Panel Area */}
        <section className="flex-1 p-4 min-[822px]:p-6 overflow-y-auto min-w-0">
          {activeTab === "dashboard" && <OverviewTab adminRequest={adminRequest} />}
          {activeTab === "db" && <DatabaseExplorer adminRequest={adminRequest} />}
          {activeTab === "users" && <UsersTab adminRequest={adminRequest} currentAdmin={adminUser} />}
          {activeTab === "admins" && <AdminsTab adminRequest={adminRequest} currentAdmin={adminUser} />}
          {activeTab === "conversations" && <ConversationsTab adminRequest={adminRequest} />}
          {activeTab === "files" && <FileManagerTab adminRequest={adminRequest} />}
          {activeTab === "settings" && <SettingsTab adminRequest={adminRequest} />}
        </section>

      </div>
      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <DialogContent
          showCloseButton={false}
          className="sm:max-w-[400px] gap-0 rounded-xl p-6 ring-border shadow-none"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-danger/10">
              <WarningCircle weight="duotone" className="h-5 w-5 text-danger" />
            </div>
            <DialogHeader className="gap-1.5 pt-0.5">
              <DialogTitle className="font-[family-name:var(--font-head)] text-[15px] font-extrabold tracking-[-0.01em] text-text">
                Sign out?
              </DialogTitle>
              <DialogDescription className="text-[13px] leading-relaxed text-muted">
                You&rsquo;ll be returned to the admin login screen.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setLogoutOpen(false)}>
              Stay logged in
            </Button>
            <Button variant="destructive" onClick={() => { setLogoutOpen(false); handleLogout(); }}>
              <SignOut weight="bold" size={18} />
              Sign out
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
      {isSelected && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-primary hidden min-[822px]:block" aria-hidden="true" />}
      <span className="shrink-0">{icon}</span>
      <span className="hidden min-[822px]:inline">{label}</span>
    </button>
  );
}
