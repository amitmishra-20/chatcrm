"use client";

import React from "react";
import {
  ShoppingBag,
  Clock,
  CheckCircle,
  TrendUp,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useAuthContext } from "@/contexts/AuthContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { formatCurrency, statusTone } from "@/lib/helpers";

const AVATAR_COLORS = [
  "#3BC690",
  "#7BA7FF",
  "#E2A23B",
  "#D9806E",
  "#B488D9",
  "#8AC6A8",
];

function avatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}

function initials(id: number) {
  return `C${id}`;
}

const statusBadgeVariant = (tone: "success" | "warning" | "danger" | "secondary") =>
  tone === "success" ? "success" : tone === "warning" ? "warning" : tone === "danger" ? "danger" : ("secondary" as const);

export default function OrdersTab() {
  const { role, currentUser } = useAuthContext();
  const {
    orderFilter,
    setOrderFilter,
    filteredOrders,
    updateOrderStatus,
    orderStatuses,
  } = useOrdersInvoicesContext();

  const getAllowedTransitions = (currentStatus: string): string[] => {
    const cur = (currentStatus || "").toLowerCase();
    const base = [currentStatus];
    const matrix: Record<string, string[]> = {
      quotation_generated: ["pending", "confirmed", "packed", "shipped", "cancelled"],
      under_negotiation: ["pending", "confirmed", "packed", "shipped", "cancelled"],
      pending: ["confirmed", "cancelled"],
      in_process: ["confirmed", "packed", "cancelled"],
      confirmed: ["packed", "cancelled"],
      packed: ["shipped", "cancelled"],
      shipped: ["delivered"],
      delivered: ["completed", "returned"],
      completed: ["returned"],
      returned: ["refunded"],
      cancelled: [],
      refunded: [],
    };
    const allowed = matrix[cur] || [];
    const result = [...base];
    for (const item of allowed) {
      const matched = orderStatuses.find((o) => o.toLowerCase() === item.toLowerCase()) || item;
      if (!result.includes(matched)) result.push(matched);
    }
    return result;
  };

  const metrics = React.useMemo(() => {
    const totalCount = filteredOrders.length;
    let totalValue = 0;
    let inProcessCount = 0;
    let completedCount = 0;
    filteredOrders.forEach((o) => {
      totalValue += o.total_amount || 0;
      const status = (o.status || "").toLowerCase();
      if (["pending", "in_process", "confirmed", "packed", "shipped"].includes(status)) inProcessCount += 1;
      else if (["delivered", "completed"].includes(status)) completedCount += 1;
    });
    return { totalCount, totalValue, inProcessCount, completedCount };
  }, [filteredOrders]);

  const statusCounts = React.useMemo(() => {
    const counts: Record<string, number> = { all: 0, pending: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 };
    const map: Record<string, string> = {
      pending: "pending",
      in_process: "pending",
      quotation_generated: "pending",
      under_negotiation: "pending",
      confirmed: "confirmed",
      packed: "confirmed",
      shipped: "shipped",
      delivered: "delivered",
      completed: "delivered",
      returned: "cancelled",
      refunded: "cancelled",
      cancelled: "cancelled",
    };
    const allOrders = filteredOrders;
    allOrders.forEach((o) => {
      const key = map[(o.status || "").toLowerCase()] || "pending";
      counts.all++;
      if (counts[key] !== undefined) counts[key]++;
    });
    return counts;
  }, [filteredOrders]);

  return (
    <div className="flex flex-col gap-5">
      {/* ── Filter Segmented Control ── */}
      <div className="max-w-full overflow-x-auto [scrollbar-width:none] shrink-0">
        <div className="inline-flex min-w-max items-center gap-0.5 bg-surface-2 border border-border rounded-full p-[3px]">
          <button className={cn("py-[6px] px-[14px] rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", orderFilter === "all" && "bg-surface text-text shadow-sm")} onClick={() => setOrderFilter("all")}>
            All <b>{statusCounts.all}</b>
          </button>
          <button className={cn("py-[6px] px-[14px] rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", orderFilter === "pending" && "bg-surface text-text shadow-sm")} onClick={() => setOrderFilter("pending")}>
            Pending <b>{statusCounts.pending}</b>
          </button>
          <button className={cn("py-[6px] px-[14px] rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", orderFilter === "confirmed" && "bg-surface text-text shadow-sm")} onClick={() => setOrderFilter("confirmed")}>
            Confirmed <b>{statusCounts.confirmed}</b>
          </button>
          <button className={cn("py-[6px] px-[14px] rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", orderFilter === "shipped" && "bg-surface text-text shadow-sm")} onClick={() => setOrderFilter("shipped")}>
            Shipped <b>{statusCounts.shipped}</b>
          </button>
          <button className={cn("py-[6px] px-[14px] rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", orderFilter === "delivered" && "bg-surface text-text shadow-sm")} onClick={() => setOrderFilter("delivered")}>
            Delivered <b>{statusCounts.delivered}</b>
          </button>
          <button className={cn("py-[6px] px-[14px] rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", orderFilter === "cancelled" && "bg-surface text-text shadow-sm")} onClick={() => setOrderFilter("cancelled")}>
            Cancelled <b>{statusCounts.cancelled}</b>
          </button>
        </div>
      </div>

      {/* ── KPI Grid ── */}
      <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-5 max-xl:grid-cols-[1fr_1fr] max-lg:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        <Card className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden max-lg:col-span-2"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary">
              <ShoppingBag size={16} weight="fill" />
            </span>
            {metrics.totalCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-success max-sm:hidden"><TrendUp size={12} weight="bold" /></span>
            )}
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Total orders</div>
          <div className="text-[32px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[24px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.totalCount}</div>
          </div><p className="text-[12.5px] text-[var(--muted)] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">all time</p>
        </Card>

        <Card className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning">
              <Clock size={16} weight="fill" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">In process</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] text-[var(--warning)] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.inProcessCount}</div>
          </div><p className="text-[12.5px] text-[var(--muted)] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">{formatCurrency(metrics.totalValue)} in value</p>
        </Card>

        <Card className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success">
              <CheckCircle size={16} weight="fill" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Delivered</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] text-[var(--success)] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.completedCount}</div>
          </div><p className="text-[12.5px] text-[var(--muted)] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">{metrics.totalCount > 0 ? Math.round((metrics.completedCount / metrics.totalCount) * 100) : 0}% completion rate</p>
        </Card>
      </div>

      {/* ── Table View ── */}
      {filteredOrders.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 border border-dashed rounded-[14px] px-5 py-14 text-center">
          <div className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-surface-2 text-muted">
            <ShoppingBag size={20} weight="regular" />
          </div>
          <p className="text-[14px] font-semibold text-text">No orders here yet</p>
          <p className="text-[12px] text-muted">Orders placed from quotations will appear here.</p>
        </Card>
      ) : (
        <Card className="hidden md:block overflow-hidden">
          <div className="overflow-x-auto [-webkit-overflow-scrolling:touch]">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Order</th>
                  <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Customer</th>
                  <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Tracking</th>
                  <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Total</th>
                  <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Status</th>
                  {(role === "admin" || role === "business") && <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <span className="font-[family-name:var(--font-mono)] font-bold text-[12.5px]">{o.order_id}</span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0"
                          style={{ background: avatarColor(o.customer_id) }}
                        >
                          {initials(o.customer_id)}
                        </span>
                        <span className="font-semibold text-[13px]">Customer #{o.customer_id}</span>
                      </div>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-[12.5px] text-muted">
                      {o.tracking_number || "—"}
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border font-[family-name:var(--font-mono)] font-bold">
                      {formatCurrency(o.total_amount)}
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <Badge variant={statusBadgeVariant(statusTone(o.status))}>
                        {o.status}
                      </Badge>
                    </td>
                    {(role === "admin" || (role === "business" && o.business_id === currentUser?.id)) && (
                      <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                        <select
                          className="inline-block h-[30px] max-w-[150px] px-2 text-[11.5px] border border-border rounded bg-surface"
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                        >
                          {getAllowedTransitions(o.status).map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ── Mobile Card List ── */}
      <div className="md:hidden flex flex-col gap-3">
        {filteredOrders.map((o) => (
          <div key={o.id} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0"
                  style={{ background: avatarColor(o.customer_id) }}
                >
                  {initials(o.customer_id)}
                </span>
                <div className="min-w-0">
                  <div className="font-[family-name:var(--font-mono)] font-bold text-[12.5px]">{o.order_id}</div>
                  <div className="text-muted text-[11.5px]">Customer #{o.customer_id}</div>
                </div>
              </div>
              <div className="font-[family-name:var(--font-mono)] font-bold text-right tabular-nums shrink-0">
                {formatCurrency(o.total_amount)}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70 flex-wrap">
              <span className="flex items-center gap-1.5 min-w-0">
                <Badge variant={statusBadgeVariant(statusTone(o.status))}>
                  {o.status}
                </Badge>
                <span className="text-[11.5px] text-muted truncate">{o.tracking_number || "No tracking"}</span>
              </span>
              {(role === "admin" || (role === "business" && o.business_id === currentUser?.id)) && (
                <select
                  className="inline-block h-[30px] max-w-[150px] px-2 text-[11.5px] border border-border rounded bg-surface"
                  value={o.status}
                  onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                >
                  {getAllowedTransitions(o.status).map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
