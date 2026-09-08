"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash } from "@/components/hero-icons";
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
import { createAdminSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { FieldError } from "@/components/ui/field-error";

export function AdminsTab({ adminRequest, currentAdmin }: { adminRequest: AdminRequest, currentAdmin: AdminUser | null }) {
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

  const { errors, validate, validateField, clearErrors } = useFormValidation(createAdminSchema);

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
    if (!validate({
      user_id: newAdminUserId,
      email: newAdminEmail,
      password: newAdminPassword,
      first_name: newAdminFirstName,
      last_name: newAdminLastName,
      role: newAdminRole,
      permissions: newAdminPermissions,
    })) return;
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
    const run = async () => {
      try {
        await adminRequest(`/admin/admins/${uId}`, "DELETE");
        toast.success("Admin account successfully removed");
        loadAdmins();
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : String(e));
      }
    };
    toast.warning("Delete admin account?", {
      description: "This administrative account will be permanently removed.",
      action: { label: "Delete", onClick: run },
      cancel: "Cancel",
    });
  };

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex justify-between items-center">
        <div>
          <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Permissions</span>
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
          <Card key={a.id} className="rounded-[14px] border-border shadow-sm p-6 bg-surface flex flex-col justify-between space-y-3.5">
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
                      <span key={p} className="text-xs font-semibold bg-muted text-muted-foreground px-2 py-0.5 rounded-[10px] capitalize">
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
                <Button size="sm" variant="outline" className="text-xs rounded-[10px] text-[hsl(var(--destructive))] hover:bg-[hsl(var(--destructive)/0.08)] cursor-pointer bg-[hsl(var(--card))] border-[hsl(var(--border))]" onClick={() => deleteAdmin(a.id)}>
                  <Trash className="h-3.5 w-3.5 mr-1" />
                  Remove Admin
                </Button>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Create Admin Dialog Form */}
      {showAddAdmin && (
        <Dialog open onOpenChange={(open) => { if (!open) { setShowAddAdmin(false); clearErrors(); } }}>
          <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Register Administrative Account</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateAdmin} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">User ID *</label>
                  <Input required placeholder="john_admin" value={newAdminUserId} onChange={e => { setNewAdminUserId(e.target.value.trim()); validateField("user_id", e.target.value.trim()); }} className="rounded-[10px] border-border text-xs h-9 bg-surface" />
                  <FieldError error={errors.user_id} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email *</label>
                  <Input required type="email" placeholder="john@chatcrm.com" value={newAdminEmail} onChange={e => { setNewAdminEmail(e.target.value.trim()); validateField("email", e.target.value.trim()); }} className="rounded-[10px] border-border text-xs h-9 bg-surface" />
                  <FieldError error={errors.email} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">First Name</label>
                  <Input placeholder="John" value={newAdminFirstName} onChange={e => { setNewAdminFirstName(e.target.value); validateField("first_name", e.target.value); }} className="rounded-[10px] border-border text-xs h-9 bg-surface" />
                  <FieldError error={errors.first_name} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Last Name</label>
                  <Input placeholder="Doe" value={newAdminLastName} onChange={e => { setNewAdminLastName(e.target.value); validateField("last_name", e.target.value); }} className="rounded-[10px] border-border text-xs h-9 bg-surface" />
                  <FieldError error={errors.last_name} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">Password *</label>
                  <Input required type="password" placeholder="At least 6 chars" value={newAdminPassword} onChange={e => { setNewAdminPassword(e.target.value); validateField("password", e.target.value); }} className="rounded-[10px] border-border text-xs h-9 bg-surface" />
                  <FieldError error={errors.password} />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Admin Role</label>
                  <Select
                    value={newAdminRole}
                    onValueChange={(v: string | null) => { setNewAdminRole(v ?? ""); validateField("role", v ?? ""); }}
                  >
                    <SelectTrigger className="w-full rounded-[10px] border-border text-xs h-9 px-3">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ADMIN_ROLES.map(r => (
                        <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError error={errors.role} />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-muted-foreground block mb-1">Set Permissions Scope</label>
                <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto border border-border p-2.5 rounded-[14px] bg-muted/30">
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

              <Button type="submit" className="w-full rounded-[10px] bg-primary text-white font-semibold cursor-pointer border-none h-10 mt-2 text-xs">
                Save & Create Account
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}

    </div>
  );
}
