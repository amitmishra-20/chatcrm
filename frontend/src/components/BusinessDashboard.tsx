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
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import DuePaymentRemindersMatrix, { DueReminderItem } from "@/components/DuePaymentRemindersMatrix";

type BusinessDashboardProps = {
  dashboard: any; // revenue, order_count, customer_count, etc.
  orders: any[];
  conversations: any[];
  products: any[];
  notifications: any[];
  quotations: any[];
  dueReminders?: DueReminderItem[];
  formatCurrency: (value: number) => string;
  formatStatusLabel: (value: string) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  setSelectedTab: (tab: any) => void;
  onSelectConversation: (id: number) => void;
  onOpenChatReminder?: (customer: DueReminderItem, reminderMessage: string) => void;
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
          const item = qtn.items.find((it: any) => String(it.product_id) === selectedProductFilter);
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
  const values = chartData.map((d: any) => d.value);
  const currentMonthValue = values[5] || 0;
  const prevMonthValue = values[4] || 0;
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
    if (pct >= 0) {
      revenueTrendText = `+${pct.toFixed(1)}% from last month`;
      revenueTrendUp = true;
    } else {
      revenueTrendText = `${pct.toFixed(1)}% from last month`;
      revenueTrendUp = false;
    }
  }

  // Dynamic order trend (current week vs previous week)
  const getOrdersTrend = () => {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    let thisWeekCount = 0;
    let lastWeekCount = 0;

    orders.forEach((o) => {
      if (!o.order_date && !o.created_at) return;
      const oDate = new Date(o.order_date || o.created_at);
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

  const points = chartData.map((d: any, i: number) => {
    const x = paddingX + (i / (chartData.length - 1)) * chartWidth;
    const y = paddingY + chartHeight - ((d.value - minVal) / range) * chartHeight;
    return { x, y, label: d.label, value: d.value };
  });

  const polylinePoints = points.map((p: any) => `${p.x},${p.y}`).join(" ");
  const areaPoints = `${paddingX},${height - paddingY} ${polylinePoints} ${width - paddingX},${height - paddingY}`;

  return (
    <div className="space-y-6 rise-in">
      
      {/* 1. KPIs Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Revenue */}
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Total Revenue
            </CardTitle>
            <div className="rounded-lg bg-indigo-50 p-2 text-primary">
              <CircleDollarSign className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {formatCurrency(dashboard.total_sales || dashboard.total_revenue || 0)}
            </div>
            <div className={`mt-1 flex items-center gap-1 text-xs font-semibold ${revenueTrendUp ? 'text-emerald-600' : 'text-rose-600'}`}>
              {revenueTrendUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              <span>{revenueTrendText}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Orders */}
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Total Orders
            </CardTitle>
            <div className="rounded-lg bg-indigo-50 p-2 text-primary">
              <ShoppingBag className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {dashboard.total_orders || orders.length}
            </div>
            <div className={`mt-1 flex items-center gap-1 text-xs font-semibold ${ordersTrend.up ? 'text-emerald-600' : 'text-rose-600'}`}>
              {ordersTrend.up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              <span>{ordersTrend.text}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Customers */}
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Active Contacts
            </CardTitle>
            <div className="rounded-lg bg-indigo-50 p-2 text-primary">
              <Users className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {dashboard.total_customers || conversations.length}
            </div>
            <div className={`mt-1 flex items-center gap-1 text-xs font-semibold ${contactsTrend.up ? 'text-emerald-600' : 'text-rose-600'}`}>
              {contactsTrend.up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              <span>{contactsTrend.text}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Catalog Products */}
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Active Catalog
            </CardTitle>
            <div className="rounded-lg bg-indigo-50 p-2 text-primary">
              <Package className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">
              {products.length} Products
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <span>Status: catalog fully active</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 2. Interactive SVG Chart & Analytics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm lg:col-span-2 shadow-sm">
          <CardHeader>
            <div className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 text-primary">
                <BarChart3 className="h-5 w-5" />
                <CardTitle className="text-lg">Revenue Trends</CardTitle>
              </div>
              <select
                className="soft-input-sm max-w-[180px] bg-white border border-slate-200"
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
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 backdrop-blur-[1px] rounded-xl z-10">
                  <BarChart3 className="h-8 w-8 text-slate-400 mb-2 stroke-[1.5]" />
                  <p className="text-sm font-semibold text-slate-500">No Sales Data Available</p>
                  <p className="text-xs text-slate-400">Representation will update once orders are placed</p>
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
                    stroke="rgba(148, 163, 184, 0.15)"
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

                {/* Data Points / Interaction Nodes */}
                {points.map((p: any, i: number) => (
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
                      className="text-[10px] font-medium fill-muted-foreground"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}
              </svg>

              {/* Tooltip Overlay */}
              {hoverIndex !== null && points[hoverIndex] && (
                <div
                  className="absolute p-2.5 rounded-lg border border-slate-100 bg-white/95 backdrop-blur-sm shadow-xl text-xs space-y-0.5 pointer-events-none transition-all duration-200"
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
          </CardContent>
        </Card>

        {/* 3. Customer CRM Panel */}
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm lg:col-span-1 shadow-sm">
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
                className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 hover:border-primary/20 hover:bg-primary/5 cursor-pointer transition-all"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-xs text-foreground">
                    {chat.peer_name}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate max-w-[150px]">
                    {chat.peer_email}
                  </p>
                </div>
                <Badge className="text-[9px]" variant="secondary">Chat</Badge>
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
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm lg:col-span-2 shadow-sm">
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
            <div className="overflow-x-auto rounded-lg border border-slate-100 bg-white">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left text-muted-foreground uppercase font-semibold">
                  <tr>
                    <th className="px-3 py-2.5">ID</th>
                    <th className="px-3 py-2.5">Total</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 4).map((o) => (
                    <tr key={o.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                      <td className="px-3 py-2.5 font-medium">{o.order_id}</td>
                      <td className="px-3 py-2.5 font-semibold">{formatCurrency(o.total_amount)}</td>
                      <td className="px-3 py-2.5">
                        <Badge variant={statusTone(o.status)} className="text-[10px] px-1 py-0">
                          {formatStatusLabel(o.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                  {!orders.length && (
                    <tr>
                      <td colSpan={3} className="px-3 py-6 text-center text-muted-foreground">
                        No orders recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card className="border-border/40 bg-white/80 backdrop-blur-sm lg:col-span-1 shadow-sm">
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
              <div key={n.id} className="p-2 border border-slate-100 rounded-lg bg-white/60 space-y-0.5">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-xs">{n.title}</p>
                  {!n.is_read && <div className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-ping" />}
                </div>
                <p className="text-[10px] text-muted-foreground line-clamp-1">{n.message}</p>
              </div>
            ))}
            {!notifications.length && (
              <div className="text-center py-6 text-xs text-muted-foreground">
                No alerts.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
