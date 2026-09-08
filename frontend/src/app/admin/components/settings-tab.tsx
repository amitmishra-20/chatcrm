"use client";

import React, { useState, useCallback, useEffect } from "react";
import { ArrowClockwise, Bell, HardDrive, Shield } from "@/components/hero-icons";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { formatToLocaleString } from "@/utils/timezone";
import type { AdminRequest, HealthData, LogRecord } from "@/app/admin/lib/admin-types";
import { broadcastSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { FieldError } from "@/components/ui/field-error";

export function SettingsTab({ adminRequest }: { adminRequest: AdminRequest }) {
  const [broadcastTitle, setBroadcastTitle] = useState("System Announcement");
  const [broadcastMsg, setBroadcastMsg] = useState("");

  const { errors, validate, validateField } = useFormValidation(broadcastSchema);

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
    if (!validate({ title: broadcastTitle, message: broadcastMsg })) return;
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
    <div className="space-y-5 animate-enter">
      <div>
        <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">System config</span>
        <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Developer & Settings Control</h2>
        <p className="text-xs text-muted-foreground mt-1">SMTP settings, environment credentials, cache size, broadcast notifications, and logs</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* Broadcast System Message */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-surface space-y-4">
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
                onChange={(e) => { setBroadcastTitle(e.target.value); validateField("title", e.target.value); }}
                className="rounded-[10px] border-border text-xs h-9 bg-surface"
              />
              <FieldError error={errors.title} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Broadcast Message</label>
              <textarea
                placeholder="Write message details..."
                required
                value={broadcastMsg}
                onChange={(e) => { setBroadcastMsg(e.target.value); validateField("message", e.target.value); }}
                rows={3}
                className="w-full text-xs p-3 rounded-[10px] border border-border bg-surface focus:outline-none focus:ring-1 focus:ring-primary/20 text-muted-foreground"
              />
              <FieldError error={errors.message} />
            </div>
            <Button type="submit" className="w-full rounded-[10px] bg-primary text-white font-semibold cursor-pointer border-none h-10 mt-2 text-xs">
              Broadcast System Announcement
            </Button>
          </form>
        </Card>

        {/* System Health, Cache & Server Info */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-surface space-y-4">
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
              <Button size="sm" variant="outline" className="rounded-[10px] bg-surface cursor-pointer" onClick={clearSystemCache}>
                Clear System Cache
              </Button>
              <Button size="sm" variant="outline" className="rounded-[10px] bg-surface cursor-pointer" onClick={loadHealth}>
                Refresh Health Metrics
              </Button>
            </div>
          </div>
        </Card>

      </div>

      {/* Activity Logs Console */}
      <Card className="rounded-[14px] border-border shadow-sm p-5 bg-surface space-y-4">
        <div className="flex justify-between items-center border-b border-border pb-3">
          <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
            <Shield className="h-4 w-4 text-primary" />
            Activity Log Console
          </CardTitle>
          <Button variant="ghost" size="icon" aria-label="Refresh logs" className="h-9 w-9 text-muted-foreground rounded-[10px] cursor-pointer" onClick={loadLogs}>
            <ArrowClockwise className="h-4 w-4" />
          </Button>
        </div>

        <div className="max-h-80 overflow-y-auto space-y-2 border border-border p-2.5 rounded-[14px] bg-muted/20">
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-10 font-semibold italic">No actions recorded in logs console</p>
          ) : (
            logs.map(log => (
              <div key={log.id} className="p-2 border border-border rounded-[10px] bg-surface flex flex-col sm:flex-row justify-between text-xs gap-2 font-medium">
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
