"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowClockwise, Chats, Users } from "@/components/hero-icons";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { AdminRequest, AdminStats, ChartsData, ChartPoint } from "@/app/admin/lib/admin-types";

export function OverviewTab({ adminRequest }: { adminRequest: AdminRequest }) {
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
    return (
      <div className="space-y-5" role="status" aria-live="polite">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="rounded-[14px] border border-border shadow-sm bg-surface overflow-hidden">
              <CardContent className="p-5 flex flex-col gap-3">
                <div className="skeleton h-3 w-24 rounded" />
                <div className="skeleton h-7 w-16 rounded-[10px]" />
                <div className="skeleton h-2.5 w-32 rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[0, 1].map((i) => (
            <Card key={i} className="rounded-[14px] border border-border shadow-sm bg-surface p-5">
              <div className="skeleton h-3.5 w-44 rounded mb-4" />
              <div className="skeleton h-64 w-full rounded-[12px]" />
            </Card>
          ))}
        </div>
        <span className="sr-only">Loading admin analytics</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-enter">
      <div className="flex items-center justify-between mb-2">
        <div>
          <span className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">Control room</span>
          <h2 className="text-[28px] font-extrabold text-foreground tracking-tight">Command Dashboard</h2>
          <p className="text-xs text-muted-foreground mt-1">Real-time system health and analytics overview</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-[10px] gap-2 cursor-pointer bg-surface" onClick={loadData}>
          <ArrowClockwise className="h-3.5 w-3.5" />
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        
        {/* User Growth Line Chart */}
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-surface">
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
        <Card className="rounded-[14px] border-border shadow-sm p-5 bg-surface">
          <CardTitle className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
            <Chats className="h-4 w-4 text-success" />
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
    <Card className={`rounded-[14px] border-border shadow-sm bg-surface overflow-hidden ${border}`}>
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
