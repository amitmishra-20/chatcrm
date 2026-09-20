"use client";

import { useState, useMemo } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import { useChatContext } from "@/contexts/ChatContext";
import { useChatStore } from "@/stores/chatStore";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { useRouter } from "next/navigation";
import {
  UserCircle,
  TrendUp,
  UserPlus,
  ShoppingBag,
  Receipt,
  ArrowLeft,
  Phone,
  EnvelopeSimple,
  ChatCircle,
  Check,
  TrendDown,
  CaretRight,
} from "@/components/hero-icons";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { formatLastMessagePreview, getDisplayCurrency, convertFromINR } from "@/lib/helpers";

type Tier = "VIP" | "Repeat" | "New";

interface CustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  initials: string;
  avatarColor: string;
  orders: number;
  spent: number;
  tier: Tier;
  lastOrderRaw: string;
  lastOrderLabel: string;
  online: boolean;
}

const COLORS = ["#3BC690", "#7BA7FF", "#B488D9", "#E2A23B", "#8AC6A8", "#D9806E", "#6B8AE6", "#C97B84"];

function getInitials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

function getTier(orderCount: number): Tier {
  if (orderCount > 10) return "VIP";
  if (orderCount > 1) return "Repeat";
  return "New";
}

const CHIP_BASE = "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-none tracking-wide";

function tierChip(tier: Tier, extra?: string) {
  const cls = tier === "VIP" ? "bg-success-soft text-success" : tier === "Repeat" ? "bg-surface-2 text-muted" : "bg-accent-soft text-accent";
  return (
    <>
      <span className={cn(CHIP_BASE, cls)}>{tier}</span>
      {extra && <span className={cn(CHIP_BASE, "bg-surface-2 text-muted")}>{extra}</span>}
    </>
  );
}

function formatCurrency(n: number) {
  n = convertFromINR(n);
  if (n >= 1000) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: getDisplayCurrency(),
      notation: "compact",
      maximumFractionDigits: 2,
    }).format(n);
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: getDisplayCurrency(),
    maximumFractionDigits: 2,
  }).format(n || 0);
}

function timeAgo(dateStr?: string) {
  if (!dateStr) return "\u2014";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "\u2014";
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diff < 0) return "\u2014";
  if (diff === 0) return "Today";
  if (diff === 1) return "1d ago";
  if (diff < 7) return `${diff}d ago`;
  if (diff < 30) return `${Math.floor(diff / 7)}w ago`;
  return `${Math.floor(diff / 30)}mo ago`;
}

function formatDate(dateStr?: string) {
  if (!dateStr) return "\u2014";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "\u2014";
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

export default function CustomerList() {
  const setSelectedConversation = useChatContext().setSelectedConversation;
  const conversations = useChatStore((s) => s.conversations);
  const { orders } = useOrdersInvoicesContext();
  const { currentUser } = useAuthContext();
  const router = useRouter();
  const [filter, setFilter] = useState<"All" | Tier>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailCustomer, setDetailCustomer] = useState<CustomerRow | null>(null);

  const customers = useMemo<CustomerRow[]>(() => {
    if (!currentUser) return [];
    const map = new Map<number, CustomerRow>();

    for (const conv of conversations) {
      if (conv.peer_role === "business") continue;
      const id = conv.peer_id;
      if (!map.has(id)) {
        map.set(id, {
          id,
          name: conv.peer_name || "Unknown",
          email: conv.peer_email || "",
          phone: conv.peer_mobile_number || "",
          initials: getInitials(conv.peer_name || "U"),
          avatarColor: COLORS[id % COLORS.length],
          orders: 0,
          spent: 0,
          tier: "New",
          lastOrderRaw: conv.last_message_time || "",
          lastOrderLabel: "",
          online: false,
        });
      }
    }

    for (const order of orders) {
      const cid = order.customer_id;
      const existing = map.get(cid);
      if (existing) {
        existing.orders += 1;
        existing.spent += order.total_amount || 0;
        if (order.created_at && order.created_at > (existing.lastOrderRaw || "")) {
          existing.lastOrderRaw = order.created_at;
        }
      } else {
        map.set(cid, {
          id: cid,
          name: `Customer #${cid}`,
          email: "",
          phone: "",
          initials: `${cid}`,
          avatarColor: COLORS[cid % COLORS.length],
          orders: 1,
          spent: order.total_amount || 0,
          tier: "New",
          lastOrderRaw: order.created_at || "",
          lastOrderLabel: "",
          online: false,
        });
      }
    }

    const rows = Array.from(map.values());
    for (const row of rows) {
      row.tier = getTier(row.orders);
      row.lastOrderLabel = timeAgo(row.lastOrderRaw);
    }

    return rows.sort((a, b) => b.spent - a.spent);
  }, [conversations, orders, currentUser]);

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (filter !== "All" && c.tier !== filter) return false;
      if (query) {
        const q = query.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [customers, filter, query]);

  const counts = useMemo(() => {
    const all = customers.length;
    const vip = customers.filter((c) => c.tier === "VIP").length;
    const repeat = customers.filter((c) => c.tier === "Repeat").length;
    const newCount = customers.filter((c) => c.tier === "New").length;
    return { all, vip, repeat, new: newCount };
  }, [customers]);

  const totalSpent = customers.reduce((s, c) => s + c.spent, 0);
  const newThisMonth = customers.filter((c) => {
    if (!c.lastOrderRaw) return false;
    const d = new Date(c.lastOrderRaw);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const repeatBuyers = customers.filter((c) => c.tier === "Repeat" || c.tier === "VIP").length;
  const avgPerCustomer = customers.length > 0 ? totalSpent / customers.length : 0;

  const selectedCustomer = selectedId !== null ? customers.find((c) => c.id === selectedId) || null : null;

  const customerOrders = useMemo(() => {
    if (!selectedCustomer) return [];
    return orders.filter((o) => o.customer_id === selectedCustomer.id);
  }, [orders, selectedCustomer]);

  const customerConversations = useMemo(() => {
    if (!selectedCustomer) return [];
    return conversations.filter((c) => c.peer_id === selectedCustomer.id);
  }, [conversations, selectedCustomer]);

  const detailOrders = useMemo(
    () => (detailCustomer ? orders.filter((o) => o.customer_id === detailCustomer.id) : []),
    [orders, detailCustomer]
  );

  const detailConvos = useMemo(
    () => (detailCustomer ? conversations.filter((c) => c.peer_id === detailCustomer.id) : []),
    [conversations, detailCustomer]
  );

  if (selectedCustomer) {
    const conv = customerConversations[0];

    return (
      <div id="cust-detail">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3.5"
          onClick={() => setSelectedId(null)}
        >
          <ArrowLeft weight="regular" size={16} />
          All customers
        </Button>

        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 flex items-start gap-5 max-lg:flex-col">
          <span
            className={cn(
              "inline-flex items-center justify-center rounded-full text-white text-[20px] font-bold shrink-0 w-[64px] h-[64px]",
              selectedCustomer.online && "relative after:content-[''] after:absolute after:bottom-0 after:right-0 after:w-3 after:h-3 after:rounded-full after:bg-[#1FAA59] after:border-2 after:border-surface"
            )}
            style={{ background: selectedCustomer.avatarColor }}
          >
            {selectedCustomer.initials}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-[family-name:var(--font-head)] text-[22px] tracking-tight min-w-0 truncate">
                {selectedCustomer.name}
              </h2>
              {tierChip(selectedCustomer.tier, selectedCustomer.orders > 5 ? "Repeat buyer" : selectedCustomer.orders > 0 ? "Active buyer" : "New lead")}
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-muted text-[12.5px]">
              {selectedCustomer.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone weight="regular" size={14} className="shrink-0" />
                  <span className="font-[family-name:var(--font-mono)]">{selectedCustomer.phone}</span>
                </span>
              )}
              {selectedCustomer.email && (
                <span className="flex min-w-0 items-center gap-1.5">
                  <EnvelopeSimple weight="regular" size={14} className="shrink-0" />
                  <span className="truncate">{selectedCustomer.email}</span>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <ChatCircle weight="regular" size={14} className="shrink-0" style={{ color: "#1FAA59" }} />
                WhatsApp customer
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 max-lg:w-full">
            {conv && (
              <Button
                variant="default"
                size="sm"
                className="flex-1 lg:flex-none"
                onClick={() => {
                  setSelectedConversation(conv.conversation_id);
                  router.push("/chat");
                }}
              >
                <ChatCircle weight="regular" size={16} />
                Message
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-5 mt-5">
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Total orders</div>
            <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums text-[26px]">{selectedCustomer.orders}</div>
            <p className="text-muted text-xs mt-1.5">{selectedCustomer.orders ? "across the account" : "no orders yet"}</p>
          </div>
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Lifetime value</div>
            <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums text-[26px]">{formatCurrency(selectedCustomer.spent)}</div>
            <p className="text-muted text-xs mt-1.5">total from all orders</p>
          </div>
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Last order</div>
            <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums text-[26px]">{selectedCustomer.lastOrderLabel}</div>
            <p className="text-muted text-xs mt-1.5">
              {selectedCustomer.orders > 0 ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success"><TrendUp weight="regular" size={14} />Active buyer</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger"><TrendDown weight="regular" size={14} />No purchases yet</span>
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-[1.4fr_1fr] gap-5 max-xl:grid-cols-1 mt-5">
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6">
            <div className="flex justify-between items-center">
              <div className="font-extrabold text-[15px] font-[family-name:var(--font-head)]">Order history</div>
              <Button variant="ghost" size="sm">View all</Button>
            </div>
            <div className="mt-2.5">
              {customerOrders.length === 0 ? (
                <div className="flex items-center gap-3 py-[13px] border-t border-border/50 last:border-0 text-faint text-xs">No orders yet</div>
              ) : customerOrders.slice(0, 5).map((o) => (
                <div className="flex items-center gap-3 py-[13px] border-t border-border/50 last:border-0" key={o.id}>
                  <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success">
                    <Check weight="regular" size={18} />
                  </span>
                  <div className="flex-1">
                    <b className="font-[family-name:var(--font-mono)] text-[12.5px]">{o.order_id || o.order_code || `ORD-${o.id}`}</b>
                    <div className="text-muted text-xs mt-0.5">
                      {formatDate(o.created_at || o.order_date)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="tabular-nums font-[family-name:var(--font-mono)] font-bold">{formatCurrency(o.total_amount)}</span>
                    <div>
                      <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-none tracking-wide mt-[5px]", o.status === "delivered" || o.status === "completed" ? "bg-success-soft text-success" : o.status === "cancelled" ? "bg-danger-soft text-danger" : "bg-surface-2 text-muted")}>
                        {o.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6">
            <div className="font-extrabold text-[15px] font-[family-name:var(--font-head)]">Conversations</div>
            <div className="mt-2">
              {customerConversations.length === 0 ? (
                <div className="flex items-center gap-3 py-[13px] border-t border-border/50 last:border-0 text-faint text-xs">No conversations yet</div>
              ) : customerConversations.map((c) => (
                <div
                  className="flex items-center gap-3 py-[13px] border-t border-border/50 last:border-0 cursor-pointer"
                  key={c.conversation_id}
                  onClick={() => {
                    setSelectedConversation(c.conversation_id);
                    router.push("/chat");
                  }}
                >
                  <span className="inline-flex items-center justify-center rounded-full text-white text-[13px] font-bold shrink-0 w-9 h-9 !w-7 !h-7 !text-[11px]" style={{ background: selectedCustomer.avatarColor }}>
                    {selectedCustomer.initials}
                  </span>
                  <div className="flex-1 min-w-0">
                    <b className="text-[12.5px]">{c.peer_business_name || c.peer_name}</b>
<div className="text-muted text-xs mt-0.5 whitespace-nowrap overflow-hidden text-ellipsis">
                    {formatLastMessagePreview(c.last_message_content)}
                  </div>
                </div>
                <span className="text-faint text-[11px]">{c.last_message_time ? timeAgo(c.last_message_time) : ""}</span>
                </div>
              ))}
            </div>
            {conv && (
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-3.5"
                onClick={() => {
                  setSelectedConversation(conv.conversation_id);
                  router.push("/chat");
                }}
              >
                Open full conversation
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="cust-list">
      <div className="grid grid-cols-4 gap-5 max-lg:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
              <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary">
              <UserCircle weight="regular" />
            </span>
            <span className="text-[11px] font-bold text-success"><TrendUp weight="regular" size={14} />+{counts.all > 0 ? Math.round((newThisMonth / counts.all) * 100) : 0}%</span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Total customers</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5 max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{counts.all.toLocaleString()}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">across your workspace</p>
        </div>
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success">
              <UserPlus weight="regular" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">New this month</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5 max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{newThisMonth}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">vs {Math.max(0, newThisMonth - 8)} last month</p>
        </div>
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-accent-soft text-accent">
              <ShoppingBag weight="regular" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Repeat buyers</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5 max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{repeatBuyers}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">{counts.all > 0 ? Math.round((repeatBuyers / counts.all) * 100) : 0}% of total</p>
        </div>
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning">
              <Receipt weight="regular" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Lifetime value</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5 max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{formatCurrency(totalSpent)}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">avg {formatCurrency(avgPerCustomer)} per customer</p>
        </div>
      </div>

      <ListToolbar
        className="mt-5 mb-5"
        query={query}
        onQueryChange={setQuery}
        placeholder="Search customers…"
        value={filter}
        onValueChange={setFilter}
        filters={[
          { key: "All", label: "All", count: counts.all },
          { key: "VIP", label: "VIP", count: counts.vip },
          { key: "Repeat", label: "Repeat", count: counts.repeat },
          { key: "New", label: "New", count: counts.new },
        ]}
      />

      <div className="hidden md:block bg-surface border border-border rounded-[16px] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted px-4 py-3 border-b border-border">Customer</th>
                <th className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted px-4 py-3 border-b border-border text-right">Orders</th>
                <th className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted px-4 py-3 border-b border-border text-right">Spent</th>
                <th className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted px-4 py-3 border-b border-border text-right">Status</th>
                <th className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted px-4 py-3 border-b border-border text-right">Last order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {filtered.length === 0 ? (
                <tr><td className="px-4 py-3.5 text-[13px] text-faint text-center" colSpan={5}>No customers match</td></tr>
              ) : filtered.map((c) => (
                <tr
                  key={c.id}
                  className="hover:bg-surface-2/60 cursor-pointer transition-colors"
                  onClick={() => setSelectedId(c.id)}
                >
                  <td className="px-4 py-3.5 text-[13px]">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center justify-center rounded-full text-white text-[13px] font-bold shrink-0 w-9 h-9" style={{ background: c.avatarColor }}>{c.initials}</span>
                      <div>
                        <div className="font-bold">{c.name}</div>
                        {c.email && <div className="text-faint text-[11.5px] mt-px">{c.email}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-[13px]"><span className="tabular-nums font-[family-name:var(--font-mono)] text-muted">{c.orders}</span></td>
                  <td className="px-4 py-3.5 text-[13px]"><span className="tabular-nums font-[family-name:var(--font-mono)] font-bold">{formatCurrency(c.spent)}</span></td>
                  <td className="px-4 py-3.5 text-[13px]">{tierChip(c.tier)}</td>
                  <td className="px-4 py-3.5 text-[13px]"><span className="tabular-nums font-[family-name:var(--font-mono)] text-muted">{c.lastOrderLabel}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Mobile Card List ── */}
      <div className="md:hidden flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div className="bg-surface border border-border rounded-[16px] px-5 py-8 text-center text-[13px] text-faint">No customers match</div>
        ) : (
          filtered.map((c) => (
            <div
              key={c.id}
              className="bg-surface border border-border rounded-[16px] p-[14px] shadow-sm active:scale-[0.99] transition-transform"
              onClick={() => setDetailCustomer(c)}
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center rounded-full text-white text-[13px] font-bold shrink-0 w-10 h-10" style={{ background: c.avatarColor }}>{c.initials}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[13.5px] truncate">{c.name}</div>
                  {c.email && <div className="text-faint text-[11.5px] mt-px truncate">{c.email}</div>}
                </div>
                <span className="ml-auto flex items-center gap-1 shrink-0">
                  {tierChip(c.tier)}
                  <CaretRight size={16} weight="bold" className="text-faint" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70 text-[12px]">
                <span className="text-muted">
                  <span className="tabular-nums font-[family-name:var(--font-mono)] font-bold text-text">{c.orders}</span> orders
                </span>
                <span className="tabular-nums font-[family-name:var(--font-mono)] font-bold">{formatCurrency(c.spent)}</span>
                <span className="tabular-nums font-[family-name:var(--font-mono)] text-muted">{c.lastOrderLabel}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ── Mobile Detail Sheet ── */}
      <div className="md:hidden">
        <DetailSheet
          open={!!detailCustomer}
          onOpenChange={(open) => { if (!open) setDetailCustomer(null); }}
          title={detailCustomer?.name}
          subtitle={detailCustomer ? `${detailCustomer.tier}${detailCustomer.email ? ` · ${detailCustomer.email}` : ""}` : ""}
          media={
            detailCustomer && (
              <span className="h-full w-full flex items-center justify-center" style={{ background: detailCustomer.avatarColor }}>
                {detailCustomer.initials}
              </span>
            )
          }
          priceBanner={
            detailCustomer ? (
              <>
                <span className="text-[24px] font-bold font-[family-name:var(--font-mono)] tabular-nums tracking-[-0.02em]">{formatCurrency(detailCustomer.spent)}</span>
                <span className="text-muted text-[12px] font-semibold">total spent</span>
              </>
            ) : null
          }
          rows={
            detailCustomer
              ? [
                  { k: "Tier", v: tierChip(detailCustomer.tier) },
                  { k: "Orders count", v: `${detailCustomer.orders}` },
                  { k: "Total spent", v: <span className="font-[family-name:var(--font-mono)] tabular-nums">{formatCurrency(detailCustomer.spent)}</span> },
                  { k: "Last order", v: detailCustomer.lastOrderLabel },
                  { k: "Email", v: detailCustomer.email || "—" },
                  { k: "Mobile", v: detailCustomer.phone || "—" },
                ]
              : []
          }
          children={
            detailCustomer ? (
              <div className="mt-4 flex flex-col gap-4">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted mb-2">Order history</div>
                  <div className="rounded-[14px] border border-border bg-surface overflow-hidden">
                    {detailOrders.length === 0 ? (
                      <div className="px-4 py-3 text-[12px] text-faint">No orders yet</div>
                    ) : detailOrders.slice(0, 5).map((o) => (
                      <div key={o.id} className="flex items-center gap-3 px-3.5 py-3 border-t border-border/60 first:border-t-0">
                        <span className="w-[34px] h-[34px] rounded-[10px] bg-success-soft text-success flex items-center justify-center shrink-0">
                          <Check size={15} weight="regular" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="font-[family-name:var(--font-mono)] text-[12px]">{o.order_id || o.order_code || `ORD-${o.id}`}</b>
                          <div className="text-muted text-[11px] mt-0.5">{formatDate(o.created_at || o.order_date)}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="tabular-nums font-[family-name:var(--font-mono)] font-bold text-[12.5px]">{formatCurrency(o.total_amount)}</div>
                          <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold leading-none tracking-wide mt-1", o.status === "delivered" || o.status === "completed" ? "bg-success-soft text-success" : o.status === "cancelled" ? "bg-danger-soft text-danger" : "bg-surface-2 text-muted")}>
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted mb-2">Conversations</div>
                  <div className="rounded-[14px] border border-border bg-surface overflow-hidden">
                    {detailConvos.length === 0 ? (
                      <div className="px-4 py-3 text-[12px] text-faint">No conversations yet</div>
                    ) : detailConvos.map((c) => (
                      <button
                        key={c.conversation_id}
                        className="w-full flex items-center gap-3 px-3.5 py-3 border-t border-border/60 first:border-t-0 text-left bg-transparent cursor-pointer"
                        onClick={() => { setDetailCustomer(null); setSelectedConversation(c.conversation_id); router.push("/chat"); }}
                      >
                        <span className="inline-flex items-center justify-center rounded-full text-white text-[11px] font-bold shrink-0 w-7 h-7" style={{ background: detailCustomer.avatarColor }}>
                          {detailCustomer.initials}
                        </span>
                        <div className="flex-1 min-w-0">
                          <b className="text-[12px] block truncate">{c.peer_business_name || c.peer_name}</b>
                          <div className="text-muted text-[11px] mt-0.5 truncate">{formatLastMessagePreview(c.last_message_content)}</div>
                        </div>
                        <span className="text-faint text-[10.5px] shrink-0">{c.last_message_time ? timeAgo(c.last_message_time) : ""}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null
          }
          actions={
            detailCustomer ? (
              (() => {
                const conv = conversations.find((cv) => cv.peer_id === detailCustomer.id);
                return conv ? (
                  <Button size="full" onClick={() => { setDetailCustomer(null); setSelectedConversation(conv.conversation_id); router.push("/chat"); }}>
                    <ChatCircle weight="regular" size={16} />
                    Message customer
                  </Button>
                ) : null;
              })()
            ) : null
          }
        />
      </div>
    </div>
  );
}
