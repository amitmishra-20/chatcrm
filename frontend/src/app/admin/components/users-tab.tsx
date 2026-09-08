"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle, Key, MagnifyingGlass, Power, Shield, SignOut, Trash, UserCheck } from "@/components/hero-icons";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ADMIN_ROLES, ALL_PERMISSIONS } from "@/app/admin/lib/admin-types";
import type { AdminRequest, AdminUser, AdminUserRecord } from "@/app/admin/lib/admin-types";
import { forceResetPasswordSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { FieldError } from "@/components/ui/field-error";

export function UsersTab({ adminRequest, currentAdmin }: { adminRequest: AdminRequest, currentAdmin: AdminUser | null }) {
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

  const { errors, validate, validateField, clearErrors } = useFormValidation(forceResetPasswordSchema);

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
    if (!validate({ password: newPassword })) return;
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
    const run = async () => {
      try {
        await adminRequest(`/admin/users/${uId}?delete_data=${deleteData}`, "DELETE");
        toast.success("User removed from platform");
        loadUsers();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Delete user profile?", {
      description: deleteData
        ? "CRITICAL: All database records belonging to this user will also be deleted."
        : "The user will be removed from the platform.",
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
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
    <div className="space-y-5 animate-enter">
      <div>
        <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Account ops</span>
        <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">User & Account Controls</h2>
        <p className="text-xs text-muted-foreground mt-1">Impersonate users, revoke tokens, reset passwords, and audit login access</p>
      </div>

      {/* Filter and MagnifyingGlass */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative max-w-sm w-full">
          <MagnifyingGlass className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search full name, email, user ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsers()}
            className="pl-9 rounded-[10px] border-border focus-visible:ring-primary/20 text-xs h-9 bg-surface"
          />
        </div>
        <Select
          value={role}
          onValueChange={(v: string | null) => setRole(v ?? "")}
        >
          <SelectTrigger className="w-[150px] rounded-[10px] border-border text-xs h-9 px-3">
            <SelectValue placeholder="All Roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Roles</SelectItem>
            <SelectItem value="customer">Customer</SelectItem>
            <SelectItem value="business">Business Partner</SelectItem>
            <SelectItem value="admin">Standard Admin</SelectItem>
            <SelectItem value="super_admin">Super Admin</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" className="rounded-[10px] bg-primary text-white font-semibold cursor-pointer border-none h-9 px-4" onClick={loadUsers}>
          MagnifyingGlass
        </Button>
      </div>

      {/* Grid of Users */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {users.map(u => (
          <Card key={u.id} className="rounded-[14px] border-border shadow-sm p-6 bg-surface space-y-4 flex flex-col justify-between">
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
                  <Button size="sm" variant="outline" className="text-xs rounded-[10px] cursor-pointer bg-surface" onClick={() => impersonate(u.id)} title="Login As User">
                <UserCheck className="h-3 w-3 mr-1 text-success" />
                Login
              </Button>
                <Button size="sm" variant="outline" className="text-xs rounded-[10px] cursor-pointer bg-surface" onClick={() => { setResetPwdUserId(u.id); setNewPassword(""); }} title="Reset Password">
                <Key className="h-3 w-3 mr-1 text-[hsl(var(--warning))]" />
                Reset
              </Button>
              {currentAdmin?.role === "super_admin" && (
                <Button size="sm" variant="outline" className="text-xs rounded-[10px] cursor-pointer bg-surface" onClick={() => { setEditRoleUser(u); setAssignedRole(u.role); setAssignedPermissions(u.permissions ? u.permissions.split(",") : []); }}>
                  <Shield className="h-3 w-3 mr-1 text-primary" />
                  RBAC
                </Button>
              )}
              {u.is_active ? (
                <Button size="sm" variant="outline" className="text-xs rounded-[10px] text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] cursor-pointer bg-[hsl(var(--card))] border-[hsl(var(--border))]" onClick={() => toggleUserActivation(u.id, false)}>
                  <Power className="h-3 w-3 mr-1 text-[hsl(var(--destructive))]" />
                  Suspend
                </Button>
              ) : (
                <Button size="sm" variant="outline" className="text-xs rounded-[10px] text-success hover:bg-success/[0.1] cursor-pointer bg-surface border-border" onClick={() => toggleUserActivation(u.id, true)}>
                  <CheckCircle className="h-3 w-3 mr-1 text-success" />
                  Activate
                </Button>
              )}
                <Button size="sm" variant="outline" className="text-xs rounded-[10px] cursor-pointer bg-surface" onClick={() => forceLogout(u.id)} title="Force Log Out Devices">
                <SignOut className="h-3 w-3 mr-1 text-muted-foreground" />
                Revoke
              </Button>
              <Button size="sm" variant="outline" className="text-xs rounded-[10px] text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] cursor-pointer bg-[hsl(var(--card))] border-[hsl(var(--border))]" onClick={() => deleteUser(u.id, true)} title="Delete Data & Profile">
                <Trash className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Force Reset Password Dialog */}
      {resetPwdUserId !== null && (
        <Dialog open onOpenChange={(open) => { if (!open) { setResetPwdUserId(null); clearErrors(); } }}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Force Reset Password</DialogTitle>
            </DialogHeader>
            <form onSubmit={submitResetPassword} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">New Password</label>
                  <Input
                    type="password"
                    placeholder="At least 6 characters"
                    required
                    value={newPassword}
                    onChange={(e) => { setNewPassword(e.target.value); validateField("password", e.target.value); }}
                    className="rounded-[10px] border-border focus-visible:ring-primary/20 text-xs h-9 bg-surface"
                  />
                  <FieldError error={errors.password} />
                </div>
                <Button type="submit" className="w-full rounded-[10px] bg-primary text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
                  Save Password Change
                </Button>
              </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Edit Role & Permissions Dialog */}
      {editRoleUser !== null && (
        <Dialog open onOpenChange={(open) => { if (!open) setEditRoleUser(null); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Configure Admin RBAC</DialogTitle>
            </DialogHeader>
            <p className="-mt-2 text-xs text-muted-foreground">{editRoleUser.email}</p>

            <form onSubmit={saveAdminRole} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Select Role</label>
                <Select
                  value={assignedRole}
                  onValueChange={(v: string | null) => setAssignedRole(v ?? "")}
                >
                  <SelectTrigger className="w-full rounded-[10px] border-border text-xs h-9 px-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADMIN_ROLES.map(r => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                    <SelectItem value="customer">Customer</SelectItem>
                    <SelectItem value="business">Business</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {assignedRole !== "customer" && assignedRole !== "business" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block mb-1">Assigned Permissions</label>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border border-border p-2.5 rounded-[14px] bg-muted/30">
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

              <Button type="submit" className="w-full rounded-[10px] bg-primary text-white font-semibold cursor-pointer border-none h-9 mt-2 text-xs">
                Save RBAC Configuration
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}

    </div>
  );
}
