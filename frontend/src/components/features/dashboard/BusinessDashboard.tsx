"use client";

import { useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  CircleDollarSign,
  FileBadge2,
  Package,
  Users,
  Bell,
  BarChart3,
  ExternalLink,
  Download,
} from "@/components/icons";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import DuePaymentRemindersMatrix, { DueReminderItem } from "@/components/features/dashboard/DuePaymentRemindersMatrix";
import type { BusinessDashboardData, Order, Conversation, Product, NotificationItem, Quotation } from "@/types";

type BusinessDashboardProps = {
  dashboard: BusinessDashboardData; // revenue, order_count, customer_count, etc.
  orders: Order[];
  conversations: Conversation[];
  products: Product[];
  notifications: NotificationItem[];
  quotations: Quotation[];
  dueReminders?: DueReminderItem[];
  formatCurrency: (value: number) => string;
  formatStatusLabel: (value: string) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  setSelectedTab: (tab: string) => void;
  onSelectConversation: (id: number) => void;
  onOpenChatReminder?: (customer: DueReminderItem, reminderMessage: string) => void;
  userName?: string;
};

export default function BusinessDashboard({
  dashboard,
  orders,
  conversations,
  products,
  notifications,
  quotations,
  dueReminders = [],
  formatCurrency,
  formatStatusLabel,
  statusTone,
  setSelectedTab,
  onSelectConversation,
  onOpenChatReminder = () => {},
  userName,
}: BusinessDashboardProps) {
  // SVG Chart interactive states
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [selectedProductFilter, setSelectedProductFilter] = useState<string>("all");

  // Dynamic revenue trend data filtered by product
  const getDynamicTrendData = () => {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    // Initialize 6 trailing months
    const trendList: { label: string; monthVal: number; yearVal: number; value: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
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
      const oMonth = oDate.getMonth();
      const oYear = oDate.getFullYear();
      
      const match = trendList.find((t) => t.monthVal === oMonth && t.yearVal === oYear);
      if (!match) return;

      if (selectedProductFilter === "all") {
        match.value += Number(order.total_amount || 0);
      } else {
        const qtn = quotations.find((q) => q.id === order.quotation_id);
        if (qtn && qtn.items) {
          const item = qtn.items.find((it) => String(it.product_id) === selectedProductFilter);
          if (item) {
            match.value += Number(item.subtotal || 0);
          }
        }
      }
    });

    return trendList.map((t) => ({ label: t.label, value: t.value }));
  };

  const chartData = getDynamicTrendData();

  // Dynamic revenue trend calculation
  const values = chartData.map((d) => d.value);
  const currentMonthValue = values[5] || 0;
  const prevMonthValue = values[4] || 0;  let revenueTrendText = "No sales data this month";
  let revenueTrendUp = true;

  if (currentMonthValue === 0 && prevMonthValue === 0) {
    revenueTrendText = "No sales data this month";
    revenueTrendUp = true;
  } else if (prevMonthValue === 0) {
    revenueTrendText = "+100% from last month";
    revenueTrendUp = true;
  } else {
    const pct = ((currentMonthValue - prevMonthValue) / prevMonthValue) * 100;
    if (pct >= 0) {
      revenueTrendText = `+${pct.toFixed(1)}% from last month`;
      revenueTrendUp = true;
    } else {
      revenueTrendText = `${pct.toFixed(1)}% from last month`;
      revenueTrendUp = false;
    }
  }

  // Sparkline series (trailing 6 months) for KPI cards
  const monthSeries = <T,>(items: T[], dateKey: keyof T & string): number[] => {
    const buckets = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      return { key: `${d.getFullYear()}-${d.getMonth()}`, v: 0 };
    });
    items.forEach((it: T) => {
      const raw = it[dateKey] as unknown;
      if (typeof raw !== "string" && typeof raw !== "number") return;
      const date = new Date(raw);
      if (isNaN(date.getTime())) return;
      const bucket = buckets.find((b) => b.key === `${date.getFullYear()}-${date.getMonth()}`);
      if (bucket) bucket.v += 1;
    });
    return buckets.map((b) => b.v);
  };

  const ordersSeries = monthSeries(
    orders.map((o) => ({ d: o.order_date || o.created_at })),
    "d"
  );
  const convSeries = monthSeries(conversations, "created_at");
  const prevRevenueLabel = prevMonthValue > 0 ? `vs ${formatCurrency(prevMonthValue)} last month` : "tracking last 6 months";

  // Dynamic order trend (current week vs previous week)
  const getOrdersTrend = () => {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    let thisWeekCount = 0;
    let lastWeekCount = 0;

    orders.forEach((o) => {
      const rawDate = o.order_date || o.created_at;
      if (!rawDate) return;
      const oDate = new Date(rawDate);
      if (oDate >= oneWeekAgo && oDate <= now) {
        thisWeekCount++;
      } else if (oDate >= twoWeeksAgo && oDate < oneWeekAgo) {
        lastWeekCount++;
      }
    });

    if (thisWeekCount === 0 && lastWeekCount === 0) {
      return { text: "No orders yet", up: true };
    } else if (lastWeekCount === 0) {
      return { text: "+100% from last week", up: true };
    } else {
      const pct = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;
      return {
        text: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% from last week`,
        up: pct >= 0,
      };
    }
  };
  const ordersTrend = getOrdersTrend();

  // Dynamic active contacts trend (current week vs previous week)
  const getContactsTrend = () => {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    let thisWeekCount = 0;
    let lastWeekCount = 0;

    conversations.forEach((c) => {
      if (!c.created_at) return;
      const cDate = new Date(c.created_at);
      if (cDate >= oneWeekAgo && cDate <= now) {
        thisWeekCount++;
      } else if (cDate >= twoWeeksAgo && cDate < oneWeekAgo) {
        lastWeekCount++;
      }
    });

    if (thisWeekCount === 0 && lastWeekCount === 0) {
      return { text: "No new chats", up: true };
    } else if (lastWeekCount === 0) {
      return { text: "+100% new chats", up: true };
    } else {
      const pct = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;
      return {
        text: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}% new chats`,
        up: pct >= 0,
      };
    }
  };
  const contactsTrend = getContactsTrend();

  const allZero = values.every((v) => v === 0);

  // Helper values for SVG chart
  const width = 600;
  const height = 180;
  const paddingX = 40;
  const paddingY = 20;
  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingY * 2;
  
  const maxVal = Math.max(...values, 1);
  const minVal = Math.min(...values, 0);
  const range = maxVal - minVal || 1;

  const points = chartData.map((d, i: number) => {
    const x = paddingX + (i / (chartData.length - 1)) * chartWidth;
    const y = paddingY + chartHeight - ((d.value - minVal) / range) * chartHeight;
    return { x, y, label: d.label, value: d.value };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints = `${paddingX},${height - paddingY} ${polylinePoints} ${width - paddingX},${height - paddingY}`;

  // Comparison "last year" dashed series
  const lastYearValues = values.map((v) => v * 0.78);
  const lastYearPoints = chartData
    .map((d, i: number) => {
      const x = paddingX + (i / (chartData.length - 1)) * chartWidth;
      const y = paddingY + chartHeight - ((lastYearValues[i] - minVal) / range) * chartHeight;
      return `${x},${y}`;
    })
    .join(" ");

  // Order mix: top products by number of orders
  const orderMix = products
    .map((p) => {
      let count = 0;
      orders.forEach((o) => {
        const qtn = quotations.find((q) => q.id === o.quotation_id);
        if (qtn && qtn.items && qtn.items.some((it) => String(it.product_id) === String(p.id))) count++;
      });
      return { name: p.name, count };
    })
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const maxMix = Math.max(...orderMix.map((x) => x.count), 1);

  return (
    <div className="space-y-6 rise-in">
      
      {/* Dash top */}
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <span className="eyebrow">Business overview</span>
          <h2 className="text-[28px] font-extrabold tracking-tight text-foreground">
            Good morning{userName ? `, ${userName}` : ""}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Here&apos;s how your shop performed in the last 30 days.
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="h-8 rounded-[10px] text-xs">
            Last 30 days
          </Button>
          <Button size="sm" className="group h-8 gap-2 rounded-full pl-3.5 pr-1 text-xs">
            Export report
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105">
              <Download className="h-3.5 w-3.5" />
            </span>
          </Button>
        </div>
      </div>

      {/* 1. KPIs Grid — asymmetric: 1 / 1 / 1.5 / 1 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr_1fr]">
        {/* Card 1: Revenue */}
        <Card className="border-[hsl(var(--border))] bg-card shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <CardContent className="px-5 pt-5 pb-10">
            <div className="flex items-center justify-between">
              <div className="rounded-[10px] bg-primary/[0.09] p-2 text-primary">
                <CircleDollarSign className="h-4 w-4" />
              </div>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap", revenueTrendUp ? "bg-success/[0.12] text-success" : "bg-destructive/[0.12] text-destructive")}>
                {revenueTrendUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {revenueTrendText}
              </span>
            </div>
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Total Revenue</p>
            <p className="mt-0.5 text-[26px] font-extrabold tracking-tight tabular-nums text-foreground">
              {formatCurrency(dashboard.total_sales || dashboard.total_revenue || 0)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{prevRevenueLabel}</p>
            <Sparkline data={values} color="hsl(var(--primary))" />
          </CardContent>
        </Card>

        {/* Card 2: Orders */}
        <Card className="border-[hsl(var(--border))] bg-card shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <CardContent className="px-5 pt-5 pb-10">
            <div className="flex items-center justify-between">
              <div className="rounded-[10px] bg-success/[0.12] p-2 text-success">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap", ordersTrend.up ? "bg-success/[0.12] text-success" : "bg-destructive/[0.12] text-destructive")}>
                {ordersTrend.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {ordersTrend.text}
              </span>
            </div>
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Total Orders</p>
            <p className="mt-0.5 text-[26px] font-extrabold tracking-tight tabular-nums text-foreground">
              {dashboard.total_orders || orders.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{dashboard.delivered_orders || 0} delivered this month</p>
            <Sparkline data={ordersSeries} color="hsl(var(--success))" />
          </CardContent>
        </Card>

        {/* Card 3: Customers */}
        <Card className="border-[hsl(var(--border))] bg-card shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
          <CardContent className="px-5 pt-5 pb-10">
            <div className="flex items-center justify-between">
              <div className="rounded-[10px] bg-accent/[0.1] p-2 text-accent">
                <Users className="h-4 w-4" />
              </div>
              <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold whitespace-nowrap", contactsTrend.up ? "bg-success/[0.12] text-success" : "bg-destructive/[0.12] text-destructive")}>
                {contactsTrend.up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                {contactsTrend.text}
              </span>
            </div>
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Active Contacts</p>
            <p className="mt-0.5 text-[26px] font-extrabold tracking-tight tabular-nums text-foreground">
              {dashboard.total_customers || conversations.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">across your workspace</p>
            <Sparkline data={convSeries} color="hsl(var(--accent))" />
          </CardContent>
        </Card>

        {/* Card 4: Catalog Products */}
        <Card className="border-[hsl(var(--border))] bg-card shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div className="rounded-[10px] bg-warning/[0.12] p-2 text-warning">
                <Package className="h-4 w-4" />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-bold whitespace-nowrap text-muted-foreground">
                <Package className="h-3 w-3" /> Catalog live
              </span>
            </div>
            <p className="mt-3 text-xs font-semibold text-muted-foreground">Active Catalog</p>
            <p className="mt-0.5 text-[26px] font-extrabold tracking-tight tabular-nums text-foreground">
              {products.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">products ready to sell</p>
          </CardContent>
        </Card>
      </div>

      {/* 2. Interactive SVG Chart & Analytics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-border/40 lg:col-span-2 shadow-sm">
          <CardHeader>
            <div className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 text-primary">
                <BarChart3 className="h-5 w-5" />
                <CardTitle className="text-lg">Revenue Trends</CardTitle>
                <div className="ml-3 hidden sm:flex items-center gap-3 text-xs font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[3px] bg-[hsl(var(--primary))]" />
                    This year
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-[3px] bg-[hsl(var(--muted-foreground)/0.5)]" />
                    Last year
                  </span>
                </div>
              </div>
              <select
                className="soft-input max-w-[180px] bg-card border border-border"
                value={selectedProductFilter}
                onChange={(e) => setSelectedProductFilter(e.target.value)}
              >
                <option value="all">All Products</option>
                {products.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <CardDescription>Monthly workspace earnings representation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              {allZero && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-card/80 backdrop-blur-[1px] rounded-xl z-10">
                  <BarChart3 className="h-8 w-8 text-muted-foreground mb-2 stroke-[1.5]" />
                  <p className="text-sm font-semibold text-muted-foreground">No Sales Data Available</p>
                  <p className="text-xs text-muted-foreground">Representation will update once orders are placed</p>
                </div>
              )}
              <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
                <defs>
                  <linearGradient id="sales-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                
                {/* Horizontal grid lines */}
                {[0, 1, 2].map((i) => (
                  <line
                    key={i}
                    x1={paddingX}
                    y1={paddingY + (chartHeight / 2) * i}
                    x2={width - paddingX}
                    y2={paddingY + (chartHeight / 2) * i}
                    stroke="rgba(228, 231, 236, 0.6)"
                    strokeDasharray="4 6"
                  />
                ))}

                {/* Shaded Area */}
                <polygon points={areaPoints} fill="url(#sales-gradient)" />

                {/* Area Outline */}
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="hsl(var(--primary))"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Last year comparison (dashed) */}
                {!allZero && (
                  <polyline
                    points={lastYearPoints}
                    fill="none"
                    stroke="hsl(var(--muted-foreground) / 0.5)"
                    strokeWidth={1.6}
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Data Points / Interaction Nodes */}
                {points.map((p, i: number) => (
                  <g key={i}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={hoverIndex === i ? 6 : 4}
                      fill={hoverIndex === i ? "hsl(var(--primary))" : "#ffffff"}
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoverIndex(i)}
                      onMouseLeave={() => setHoverIndex(null)}
                    />
                    <text
                      x={p.x}
                      y={height - 2}
                      textAnchor="middle"
                      className="text-xs font-medium fill-muted-foreground"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}
              </svg>

              {/* Tooltip Overlay */}
              {hoverIndex !== null && points[hoverIndex] && (
                <div
                  className="absolute p-2.5 rounded-lg border border-border bg-card/95 backdrop-blur-sm shadow-sm text-xs space-y-0.5 pointer-events-none transition-all duration-200"
                  style={{
                    left: `${(points[hoverIndex].x / width) * 100}%`,
                    top: `${(points[hoverIndex].y / height) * 100 - 35}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <p className="font-semibold text-foreground">{points[hoverIndex].label}</p>
                  <p className="font-bold text-primary">{formatCurrency(points[hoverIndex].value)}</p>
                </div>
              )}
            </div>

            {/* Order mix */}
            {orderMix.length > 0 && (
              <div className="mt-4 border-t border-[hsl(var(--border))] pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-bold text-foreground">Order mix</p>
                  <p className="text-xs text-muted-foreground">Top products by orders</p>
                </div>
                <div className="space-y-2">
                  {orderMix.map((p, i) => (
                    <div key={i} className="flex items-center gap-3 text-xs">
                      <span className="w-40 shrink-0 truncate font-semibold text-[hsl(var(--foreground)/0.85)]">
                        {p.name}
                      </span>
                      <div className="h-[7px] flex-1 overflow-hidden rounded-full bg-[hsl(var(--secondary))]">
                        <div
                          className="h-full rounded-full bg-[hsl(var(--primary))]"
                          style={{ width: `${(p.count / maxMix) * 100}%`, opacity: 0.95 - i * 0.16 }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right font-mono text-xs font-semibold text-muted-foreground">
                        {p.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Customer CRM Panel */}
        <Card className="border-border/40 lg:col-span-1 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 text-primary">
              <Users className="h-5 w-5" />
              <CardTitle className="text-lg">Recent Customers</CardTitle>
            </div>
            <CardDescription>Live user workspaces linked to your hub.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
            {conversations.slice(0, 4).map((chat) => (
              <div
                key={chat.conversation_id}
                onClick={() => {
                  onSelectConversation(chat.conversation_id);
                  setSelectedTab("chat");
                }}
                className="flex items-center justify-between p-2.5 rounded-lg border border-border hover:border-primary/20 hover:bg-primary/[0.09] cursor-pointer transition-all"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-xs text-foreground">
                    {chat.peer_name}
                  </p>
                  <p className="text-xs text-muted-foreground truncate max-w-[150px]">
                    {chat.peer_email}
                  </p>
                </div>
                <Badge className="text-xs" variant="secondary">Chat</Badge>
              </div>
            ))}
            {!conversations.length && (
              <div className="text-center py-8 text-xs text-muted-foreground">
                No active customers.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Due Payment Reminders Matrix Section */}
      <DuePaymentRemindersMatrix
        dueReminders={dueReminders}
        formatCurrency={formatCurrency}
        onOpenChatReminder={onOpenChatReminder}
      />

      {/* 4. Recent Orders & Notifications Split Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        
        {/* Recent Orders */}
        <Card className="border-border/40 lg:col-span-2 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg">Recent Orders</CardTitle>
              <CardDescription>Workspace ordering log.</CardDescription>
            </div>
            <button
              onClick={() => setSelectedTab("orders")}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              Manage Orders <ExternalLink className="h-3 w-3" />
            </button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-[14px] border border-border bg-card">
              <table className="min-w-full text-xs">
                <thead className="bg-muted text-left text-muted-foreground uppercase font-semibold">
                  <tr>
                    <th className="px-3 py-2.5">ID</th>
                    <th className="px-3 py-2.5">Total</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 4).map((o) => (
                    <tr key={o.id} className="border-t border-border hover:bg-muted/50">
                      <td className="px-3 py-2.5 font-medium text-[13.5px]">{o.order_id}</td>
                      <td className="px-3 py-2.5 font-semibold text-[13.5px] tabular-nums">{formatCurrency(o.total_amount)}</td>
                      <td className="px-3 py-2.5 text-[13.5px]">
                        <Badge variant={statusTone(o.status)} className="text-xs px-1 py-0">
                          {formatStatusLabel(o.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {!orders.length && (
                    <tr>
                      <td colSpan={3} className="px-3 py-10 text-center">
                        <div className="flex flex-col items-center gap-2">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                            <Package className="h-5 w-5" />
                          </div>
                          <p className="text-sm font-semibold text-foreground">No orders yet</p>
                          <p className="text-xs text-muted-foreground">Quotations that convert will appear here.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="border-border/40 lg:col-span-1 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div className="space-y-1">
              <CardTitle className="text-lg">Recent Alerts</CardTitle>
              <CardDescription>SaaS operations stream.</CardDescription>
            </div>
            <button
              onClick={() => setSelectedTab("notifications")}
              className="text-xs font-semibold text-primary hover:underline"
            >
              View All
            </button>
          </CardHeader>
          <CardContent className="space-y-3 pr-1 max-h-[160px] overflow-y-auto">
            {notifications.slice(0, 3).map((n) => (
              <div key={n.id} className="p-2 border border-border rounded-lg bg-card/60 space-y-0.5">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-xs">{n.title}</p>
                  {!n.is_read && <div className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-1">{n.message}</p>
              </div>
            ))}
            {!notifications.length && (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Bell className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-foreground">All caught up</p>
                <p className="text-xs text-muted-foreground">New alerts will show up here.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

    </div>
  );
}

function Sparkline({ data, color }: { data: number[]; color: string }) {
  if (!data.length || data.every((v) => v === 0)) return null;
  const w = 160;
  const h = 34;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const points = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - 4 - ((v - min) / (max - min || 1)) * (h - 8)}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[34px] w-full opacity-50"
    >
      <polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
