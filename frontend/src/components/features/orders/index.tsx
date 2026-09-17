"use client";

import React from "react";
import {
  ShoppingBag,
  Clock,
  CheckCircle,
  TrendUp,
  CaretRight,
} from "@/components/hero-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { ListToolbar } from "@/components/ui/list-toolbar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthContext } from "@/contexts/AuthContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import CreateOrderDialog from "@/components/features/orders/CreateOrderDialog";
import { formatCurrency, convertToDisplay, statusTone } from "@/lib/helpers";
import { getAvatarBg, getInitials } from "@/lib/avatar";
import type { Order } from "@/types";

const statusBadgeVariant = (tone: "success" | "warning" | "danger" | "secondary") =>
  tone === "success" ? "success" : tone === "warning" ? "warning" : tone === "danger" ? "danger" : ("secondary" as const);

const customerName = (o: Order) => o.customer_details?.name || `Customer #${o.customer_id}`;

export default function OrdersTab() {
  const { role, currentUser } = useAuthContext();
  const {
    orderFilter,
    setOrderFilter,
    filteredOrders,
    updateOrderStatus,
    orderStatuses,
  } = useOrdersInvoicesContext();

  const [customerQuery, setCustomerQuery] = React.useState("");
  const [detailOrder, setDetailOrder] = React.useState<Order | null>(null);
  const isAdmin = role === "admin";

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
      totalValue += convertToDisplay(o.total_amount || 0, o.currency);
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

  const searchedOrders = React.useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return filteredOrders;
    return filteredOrders.filter((o) => customerName(o).toLowerCase().includes(q));
  }, [filteredOrders, customerQuery]);

  return (
    <div className="flex flex-col gap-5">
      {/* ── KPI Grid ── */}
      <div className="grid grid-cols-3 gap-5 max-xl:grid-cols-2 max-lg:grid-cols-3 max-md:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        <Card className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary">
              <ShoppingBag size={16} weight="fill" />
            </span>
            {metrics.totalCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-success max-sm:hidden"><TrendUp size={12} weight="bold" /></span>
            )}
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Total orders</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.totalCount}</div>
          </div><p className="text-[12.5px] text-[var(--muted)] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">across all statuses</p>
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

      {/* ── Filter Segmented Control ── */}
      <ListToolbar
        query={customerQuery}
        onQueryChange={setCustomerQuery}
        placeholder="Search by customer name"
        value={orderFilter}
        onValueChange={setOrderFilter}
        filters={[
          { key: "all", label: "All", count: statusCounts.all },
          { key: "pending", label: "Pending", count: statusCounts.pending },
          { key: "confirmed", label: "Confirmed", count: statusCounts.confirmed },
          { key: "shipped", label: "Shipped", count: statusCounts.shipped },
          { key: "delivered", label: "Delivered", count: statusCounts.delivered },
          { key: "cancelled", label: "Cancelled", count: statusCounts.cancelled },
        ]}
      />

      {/* ── Table View ── */}
      {searchedOrders.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 border border-dashed rounded-[14px] px-5 py-14 text-center">
          <div className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-surface-2 text-muted">
            <ShoppingBag size={20} weight="regular" />
          </div>
          <p className="text-[14px] font-semibold text-text">
            {filteredOrders.length === 0 ? "No orders yet" : "No orders match your search"}
          </p>
          <p className="text-[12px] text-muted">
            {filteredOrders.length === 0 ? "Orders placed from quotations will appear here." : "Try a different search or filter."}
          </p>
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
                {searchedOrders.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-surface-2">
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <span className="font-[family-name:var(--font-mono)] font-bold text-[12.5px]">{o.order_id}</span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0"
                          style={{ background: getAvatarBg(customerName(o)) }}
                        >
                          {getInitials(customerName(o))}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-[13px] truncate max-w-[180px]">{customerName(o)}</div>
                          {o.customer_details?.mobile_number && (
                            <div className="text-muted text-[11px] mt-[2px]">{o.customer_details.mobile_number}</div>
                          )}
                          {!isAdmin && (
                            <Badge variant="secondary" className="mt-1">
                              {o.business_id === currentUser?.id ? "Sent" : "Received"}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-[12.5px] text-muted">
                      {o.tracking_number || "—"}
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border font-[family-name:var(--font-mono)] font-bold">
                      {formatCurrency(o.total_amount, o.currency)}
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <Badge variant={statusBadgeVariant(statusTone(o.status))}>
                        {o.status}
                      </Badge>
                    </td>
                    {(role === "admin" || (role === "business" && o.business_id === currentUser?.id)) && (
                      <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                        <Select
                                value={o.status}
onValueChange={(st: string | null) => updateOrderStatus(o.id, st ?? "")}
                              >
                                <SelectTrigger className="w-full h-[30px] max-w-[150px] px-2 text-[11.5px] rounded-md">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {getAllowedTransitions(o.status).map((st) => (
                                    <SelectItem key={st} value={st}>{st}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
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
        {searchedOrders.map((o) => (
          <div key={o.id} onClick={() => setDetailOrder(o)} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm active:scale-[0.99] transition-transform">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0"
                  style={{ background: getAvatarBg(customerName(o)) }}
                >
                  {getInitials(customerName(o))}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold truncate">{customerName(o)}</div>
                  <div className="text-muted text-[11.5px]">{o.order_id}</div>
                  {!isAdmin && (
                    <Badge variant="secondary" className="mt-1">
                      {o.business_id === currentUser?.id ? "Sent" : "Received"}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="font-[family-name:var(--font-mono)] font-bold text-right tabular-nums shrink-0">
                {formatCurrency(o.total_amount, o.currency)}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70">
              <span className="flex items-center gap-1.5 min-w-0">
                <Badge variant={statusBadgeVariant(statusTone(o.status))}>
                  {o.status}
                </Badge>
                <span className="text-[11.5px] text-muted truncate">{o.tracking_number || "No tracking"}</span>
              </span>
              <CaretRight size={16} weight="bold" className="text-faint shrink-0" />
            </div>
          </div>
        ))}
      </div>

      {/* ── Mobile Detail Sheet ── */}
      <div className="md:hidden">
        <DetailSheet
          open={!!detailOrder}
          onOpenChange={(open) => { if (!open) setDetailOrder(null); }}
          title={detailOrder ? customerName(detailOrder) : ""}
          subtitle={detailOrder ? `${detailOrder.order_id} · ${detailOrder.tracking_number || "No tracking"}` : ""}
          media={
            detailOrder && (
              <span className="h-full w-full flex items-center justify-center" style={{ background: getAvatarBg(customerName(detailOrder)) }}>
                {getInitials(customerName(detailOrder))}
              </span>
            )
          }
          priceBanner={
            detailOrder ? (
              <>
                <span className="text-[24px] font-bold font-[family-name:var(--font-mono)] tabular-nums tracking-[-0.02em]">{formatCurrency(detailOrder.total_amount, detailOrder.currency)}</span>
                <span className="text-muted text-[12px] font-semibold">Order total</span>
              </>
            ) : null
          }
          rows={
            detailOrder
              ? [
                  { k: "Status", v: <Badge variant={statusBadgeVariant(statusTone(detailOrder.status))}>{detailOrder.status}</Badge> },
                  { k: "Order ID", v: detailOrder.order_id },
                  { k: "Tracking number", v: detailOrder.tracking_number || "—" },
                  { k: "Customer", v: customerName(detailOrder) },
                  { k: "Total", v: <span className="font-mono tabular-nums">{formatCurrency(detailOrder.total_amount, detailOrder.currency)}</span> },
                  { k: "Order date", v: detailOrder.created_at ? new Date(detailOrder.created_at).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) : detailOrder.order_date || "—" },
                  { k: "Quotation ref", v: detailOrder.quotation_id ? `#${detailOrder.quotation_id}` : "—" },
                  { k: "Delivery address", v: detailOrder.delivery_address || "No delivery address", full: true },
                ]
              : []
          }
          actions={
            detailOrder && (() => {
              const canManage = role === "admin" || (role === "business" && detailOrder.business_id === currentUser?.id);
              const next = getAllowedTransitions(detailOrder.status).filter((s) => s !== detailOrder.status && s !== "cancelled" && s !== "refunded" && s !== "returned");
              if (!canManage) {
                return (
                  <p className="text-[11.5px] text-muted text-center">Status is managed by the seller.</p>
                );
              }
              return (
                <>
                  {next[0] && (
                    <Button size="full" onClick={() => { const o = detailOrder; setDetailOrder(null); updateOrderStatus(o.id, next[0]); }}>
                      Mark as {next[0].replaceAll("_", " ")}
                    </Button>
                  )}
                  <Select
                    value={detailOrder.status}
                    onValueChange={(st: string | null) => { const o = detailOrder; setDetailOrder(null); updateOrderStatus(o.id, st ?? ""); }}
                  >
                    <SelectTrigger className="w-full h-11 text-[13px] justify-between rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {getAllowedTransitions(detailOrder.status).map((st) => (
                        <SelectItem key={st} value={st}>{st.replaceAll("_", " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              );
            })()
          }
        />
      </div>

      {/* ── Create Order Modal ── */}
      <CreateOrderDialog />
    </div>
  );
}
