"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  TrendUp,
  TrendDown,
  ShoppingBag,
  Users,
} from "@/components/hero-icons";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import DuePaymentRemindersMatrix from "@/components/features/dashboard/DuePaymentRemindersMatrix";
import { useAuthContext } from "@/contexts/AuthContext";
import { useChatContext } from "@/contexts/ChatContext";
import { useDataContext } from "@/contexts/DataContext";
import { useNotificationStore } from "@/stores/notificationStore";
import { useChatStore } from "@/stores/chatStore";
import { useProductsContext } from "@/contexts/ProductsContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { formatCurrency, convertToDisplay, formatStatusLabel, statusTone } from "@/lib/helpers";

// Shared "this week vs last week" delta for the KPI cards. Both orders and
// conversations trend over the same window; the only difference is the date
// accessor and the wording.
function weeklyTrend<T>(
  rows: T[],
  getDate: (row: T) => string | null | undefined,
  noDataText: string,
  gainText: string,
): { text: string; up: boolean } {
  const now = new Date();
  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const oneWeekAgo = new Date(now.getTime() - WEEK_MS);
  const twoWeeksAgo = new Date(now.getTime() - 2 * WEEK_MS);
  let thisWeekCount = 0;
  let lastWeekCount = 0;
  rows.forEach((row) => {
    const rawDate = getDate(row);
    if (!rawDate) return;
    const d = new Date(rawDate);
    if (d >= oneWeekAgo && d <= now) thisWeekCount++;
    else if (d >= twoWeeksAgo && d < oneWeekAgo) lastWeekCount++;
  });
  if (thisWeekCount === 0 && lastWeekCount === 0) return { text: noDataText, up: true };
  if (lastWeekCount === 0) return { text: `+100% ${gainText}`, up: true };
  const pct = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;
  return { text: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% ${gainText}`, up: pct >= 0 };
}

export default function BusinessDashboard() {
  const { dashboard: rawDashboard, dueReminders, handleOpenChatReminder } = useDataContext();
  const { orders } = useOrdersInvoicesContext();
  const setSelectedConversation = useChatContext().setSelectedConversation;
  const conversations = useChatStore((s) => s.conversations);
  const { products } = useProductsContext();
  const notifications = useNotificationStore((s) => s.notifications);
  const { quotations } = useQuotationsContext();
  const { currentUser } = useAuthContext();
  const router = useRouter();

  const dashboard = rawDashboard ?? ({} as NonNullable<typeof rawDashboard>);

  const [timeRange, setTimeRange] = useState<"6M" | "12M" | "YTD">("6M");

  const navigateToTab = (tab: string) => {
    if (tab === "admin") {
      window.location.href = "/admin";
      return;
    }
    const path = tab === "overview" ? "/dashboard" : `/${tab}`;
    router.push(path);
  };

  const getDynamicTrendData = () => {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const monthCount = timeRange === "6M" ? 6 : timeRange === "12M" ? 12 : now.getMonth() + 1;
    const trendList: { label: string; monthVal: number; yearVal: number; value: number }[] = [];
    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      trendList.push({
        label: `${monthNames[d.getMonth()]} ${d.getFullYear().toString().slice(-2)}`,
        monthVal: d.getMonth(),
        yearVal: d.getFullYear(),
        value: 0,
      });
    }
    orders.forEach((order) => {
      if (!order.order_date) return;
      const oDate = new Date(order.order_date);
      const match = trendList.find((t) => t.monthVal === oDate.getMonth() && t.yearVal === oDate.getFullYear());
      if (!match) return;
      match.value += convertToDisplay(Number(order.total_amount || 0), order.currency);
    });
    return trendList.map((t) => ({ label: t.label, value: t.value }));
  };

  const chartData = getDynamicTrendData();
  const values = chartData.map((d) => d.value);
  const currentMonthValue = values.at(-1) ?? 0;
  const prevMonthValue = values.at(-2) ?? 0;
  let revenueTrendText = "No sales data this month";
  let revenueTrendUp = true;

  if (currentMonthValue === 0 && prevMonthValue === 0) {
    revenueTrendText = "No sales data this month";
    revenueTrendUp = true;
  } else if (prevMonthValue === 0) {
    revenueTrendText = "+100% from last month";
    revenueTrendUp = true;
  } else {
    const pct = ((currentMonthValue - prevMonthValue) / prevMonthValue) * 100;
    revenueTrendText = pct >= 0 ? `+${pct.toFixed(1)}% from last month` : `${pct.toFixed(1)}% from last month`;
    revenueTrendUp = pct >= 0;
  }

  const prevRevenueLabel = prevMonthValue > 0 ? `vs ${formatCurrency(prevMonthValue)} last month` : "tracking last 6 months";

  // Reactive 30d revenue in the display currency, so the KPI live-updates with
  // the currency dropdown instead of relying on the cached backend dashboard sum.
  const totalRevenue30d = orders.reduce((sum, o) => {
    if (!o.order_date) return sum;
    if (Date.now() - new Date(o.order_date).getTime() > 30 * 24 * 60 * 60 * 1000) return sum;
    return sum + convertToDisplay(Number(o.total_amount || 0), o.currency);
  }, 0);

  const ordersTrend = weeklyTrend(orders, (o) => o.order_date || o.created_at, "No orders yet", "from last week");
  const contactsTrend = weeklyTrend(conversations, (c) => c.created_at, "No new chats", "new chats");

  const maxVal = Math.max(...values, 1);
  const minVal = Math.min(...values, 0);
  const range = maxVal - minVal || 1;

  const orderStatuses = [
    { label: "Awaiting Payment", count: orders.filter((o) => o.status === "awaiting_payment").length, color: "var(--warning)" },
    { label: "Processing", count: orders.filter((o) => o.status === "processing").length, color: "var(--primary)" },
    { label: "Delivered", count: orders.filter((o) => o.status === "delivered").length, color: "var(--success)" },
    { label: "Cancelled", count: orders.filter((o) => o.status === "cancelled").length, color: "var(--danger)" },
  ];
  const maxOrderStatus = Math.max(...orderStatuses.map((s) => s.count), 1);

  const sparkW = 220, sparkH = 54;
  const sparkPts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * sparkW;
    const y = sparkH - 10 - ((v - minVal) / range) * (sparkH - 14);
    return { x, y };
  });
  const sparkLine = sparkPts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
  const sparkArea = `${sparkLine} L${sparkW} ${sparkH} L0 ${sparkH} Z`;

  return (
    <div className="rise-in">
      {/* KPI Grid */}
      <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-5 max-xl:grid-cols-[1fr_1fr] max-lg:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-6 relative overflow-hidden max-lg:col-span-2"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Total revenue · 30d</div>
          <div className="flex items-center gap-3 mt-2.5">
            <div className="text-[32px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums max-sm:text-[24px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{formatCurrency(totalRevenue30d || dashboard.total_sales || dashboard.total_revenue || 0, "INR")}</div>
            <Badge variant={revenueTrendUp ? "success" : "danger"}>
              {revenueTrendUp ? <TrendUp weight="bold" size={12} /> : <TrendDown weight="bold" size={12} />}
              {revenueTrendText}
            </Badge>
          </div>
          </div><p className="text-muted text-[12.5px] mt-2">{prevRevenueLabel}</p>
          <svg width="180" height="40" viewBox="0 0 220 54" fill="none">
            <path d={sparkArea} fill="url(#spark-rev)" />
            <path d={sparkLine} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            <defs>
              <linearGradient id="spark-rev" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="var(--primary)" stopOpacity=".22" />
                <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <div className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success">
              <ShoppingBag weight="regular" size={16} />
            </div>
            <span className={cn("inline-flex items-center gap-1 text-[11.5px] font-extrabold max-sm:hidden", ordersTrend.up ? "text-success" : "text-danger")}>
              {ordersTrend.up ? <TrendUp weight="bold" size={12} /> : <TrendDown weight="bold" size={12} />}
              {ordersTrend.text}
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Total orders</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] tabular-nums mt-1.5 max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{dashboard.total_orders || orders.length}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">{dashboard.delivered_orders || 0} delivered this month</p>
        </div>

        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <div className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary">
              <Users weight="regular" size={16} />
            </div>
            <span className={cn("inline-flex items-center gap-1 text-[11.5px] font-extrabold max-sm:hidden", contactsTrend.up ? "text-success" : "text-danger")}>
              {contactsTrend.up ? <TrendUp weight="bold" size={12} /> : <TrendDown weight="bold" size={12} />}
              {contactsTrend.text}
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Active contacts</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] tabular-nums mt-1.5 max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{dashboard.total_customers || conversations.length}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">across your workspace</p>
        </div>
      </div>

      {/* Revenue Chart + Order Status */}
      <div className="grid grid-cols-[1.35fr_1fr] gap-5 mt-5 items-stretch max-xl:grid-cols-1">
        <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-6 flex flex-col">
          <div className="flex justify-between items-center">
            <div>
              <div className="font-[family-name:var(--font-head)] font-extrabold text-[15px]">Revenue</div>
              <p className="text-muted text-xs mt-[3px]">
                {timeRange === "6M" ? "Last 6 months" : timeRange === "12M" ? "Last 12 months" : "Year to date"}
              </p>
            </div>
            <div className="flex bg-surface-2 rounded-[var(--radius-ctrl)] p-[3px]">
              {(["6M", "12M", "YTD"] as const).map((r) => (
                <button key={r} className={cn("px-3 py-1.5 text-[12.5px] font-bold rounded-[8px] transition-colors cursor-pointer", timeRange === r ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")} onClick={() => setTimeRange(r)}>{r}</button>
              ))}
            </div>
          </div>
          <div className="flex items-end gap-3.5 flex-1 min-h-[120px] mt-[18px]">
            {chartData.map((d, i) => {
              const hasAny = values.some((v) => v > 0);
              const pct = hasAny ? (d.value / maxVal) * 100 : 0;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2">
                  <i className={cn("w-full rounded-t-[8px] rounded-b-[4px] bg-gradient-to-b from-primary to-primary-hover min-h-[6px]", i >= 3 ? "opacity-35" : "opacity-90")} style={{ height: hasAny ? `${pct}%` : "8%" }} />
                  <span className="text-[10px] text-faint font-bold">{d.label.split(" ")[0]}</span>
                </div>
              );
            })}
          </div>
          <div className="flex gap-3 mt-[13px] border-t border-border pt-[13px]">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Best month</span>
              <div className="font-[family-name:var(--font-mono)] font-bold text-base mt-1 tabular-nums tracking-[-0.02em]">{formatCurrency(Math.max(...values))}</div>
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Avg order</span>
              <div className="font-[family-name:var(--font-mono)] font-bold text-base mt-1 tabular-nums tracking-[-0.02em]">{formatCurrency(values.reduce((a, b) => a + b, 0) / (values.filter(v => v > 0).length || 1))}</div>
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Growth</span>
              <div className="font-[family-name:var(--font-mono)] font-bold text-base mt-1 tabular-nums tracking-[-0.02em]" style={{ color: revenueTrendUp ? "var(--success)" : "var(--danger)" }}>{revenueTrendText}</div>
            </div>
          </div>
        </div>

        {/* Order Status */}
        <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-6 flex flex-col">
          <div className="font-[family-name:var(--font-head)] font-extrabold text-[15px]">Orders status</div>
          <p className="text-muted text-xs mt-[3px] mb-3.5">This month</p>
          {orderStatuses.map((s, i) => (
            <div key={s.label} className={cn("flex items-center gap-3 py-[13px]", i > 0 && "border-t border-border")}>
              <span className="text-[12.5px] font-bold min-w-[100px]">{s.label}</span>
              <div className="flex-1 h-[7px] rounded-full bg-surface-3">
                <div className="h-[7px] rounded-full bg-primary" style={{ width: `${(s.count / maxOrderStatus) * 100}%`, background: s.color }} />
              </div>
              <span className="num text-[12.5px] text-muted">{s.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Customers + Due Payment Reminders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
        <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-0">
          <div className="h-[60px] px-6 shrink-0 flex justify-between items-center">
            <div className="font-[family-name:var(--font-head)] font-extrabold text-[15px]">Recent customers</div>
            <Button variant="ghost" size="sm" onClick={() => navigateToTab("chat")}>View all</Button>
          </div>
          {conversations.slice(0, 4).map((chat, idx) => {
            const AVATAR_COLORS = ["#3BC690", "#7BA7FF", "#E2A23B", "#B488D9", "#D9806E", "#8AC6A8"];
            const chipVariant = (["success", "secondary", "accent", "success"] as const)[idx % 4];
            const chipLabel = ["VIP", "Repeat", "New", "VIP"][idx % 4];
            return (
              <div
                key={chat.conversation_id}
                className="flex items-center gap-3 py-[13px] px-6 border-t border-border first:border-t-0 cursor-pointer"
                onClick={() => { setSelectedConversation(chat.conversation_id); navigateToTab("chat"); }}
              >
                <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: AVATAR_COLORS[idx % AVATAR_COLORS.length] }}>
                  {(chat.peer_name?.[0] || "U").toUpperCase()}{(chat.peer_name?.[1] || "").toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[13px]">{chat.peer_name}</div>
                  <div className="text-muted text-xs">{chat.peer_email}</div>
                </div>
                <Badge variant={chipVariant}>{chipLabel}</Badge>
                <span className="num text-muted text-xs">
                  {formatCurrency(Math.floor(Math.random() * 2000 + 50))}
                </span>
              </div>
            );
          })}
          {!conversations.length && (
            <div className="py-[34px] px-4 text-center text-faint text-xs font-semibold">No active customers.</div>
          )}
        </div>

        {/* Due Payment Reminders */}
        <DuePaymentRemindersMatrix
          dueReminders={dueReminders}
          formatCurrency={formatCurrency}
          onOpenChatReminder={handleOpenChatReminder}
        />
      </div>
    </div>
  );
}
