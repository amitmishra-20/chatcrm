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
  MagnifyingGlass,
  ArrowLeft,
  Phone,
  EnvelopeSimple,
  ChatCircle,
  Check,
  PencilSimple,
  TrendDown,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  if (n >= 1000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${n.toFixed(0)}`;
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

  if (selectedCustomer) {
    const conv = customerConversations[0];
    const latestMsg = conv?.last_message_content || "";
    const latestTime = conv ? timeAgo(conv.last_message_time) : "";

    return (
      <div id="cust-detail">
        <Button
          variant="ghost"
          size="sm"
          className="mb-3.5"
          onClick={() => setSelectedId(null)}
        >
          <ArrowLeft weight="regular" />
          All customers
        </Button>

        <div className="bg-surface border border-border rounded-[16px] shadow-sm flex items-start gap-5 p-6">
          <span
            className={cn(
              "inline-flex items-center justify-center rounded-full text-white text-[13px] font-bold shrink-0 w-9 h-9 !w-[64px] !h-[64px] !text-[20px]",
              selectedCustomer.online && "relative after:content-[''] after:absolute after:bottom-0 after:right-0 after:w-2.5 after:h-2.5 after:rounded-full after:bg-[#1FAA59] after:border-2 after:border-surface"
            )}
            style={{ background: selectedCustomer.avatarColor }}
          >
            {selectedCustomer.initials}
          </span>
          <div className="flex-1 min-w-0 border-l border-border pl-5">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-[family-name:var(--font-head)] text-[22px] tracking-tight">
                {selectedCustomer.name}
              </h2>
              {tierChip(selectedCustomer.tier, selectedCustomer.orders > 5 ? "Repeat buyer" : selectedCustomer.orders > 0 ? "Active buyer" : "New lead")}
            </div>
            <div className="flex items-center gap-[18px] text-muted text-[12.5px] mt-2 flex-wrap">
              {selectedCustomer.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone weight="regular" />
                  <span className="font-[family-name:var(--font-mono)]">{selectedCustomer.phone}</span>
                </span>
              )}
              {selectedCustomer.email && (
                <span className="flex items-center gap-1.5">
                  <EnvelopeSimple weight="regular" />
                  {selectedCustomer.email}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <ChatCircle weight="regular" style={{ color: "#1FAA59" }} />
                WhatsApp customer
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5 ml-auto shrink-0 mt-1">
            {conv && (
              <Button
                variant="default"
                size="sm"
                onClick={() => {
                  setSelectedConversation(conv.conversation_id);
                  router.push("/chat");
                }}
              >
                <ChatCircle weight="regular" />
                Message
              </Button>
            )}
            <Button variant="outline" size="sm">
              <PencilSimple weight="regular" />
              Edit
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-5 max-xl:grid-cols-[1fr_1fr] max-lg:grid-cols-1 mt-5">
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Total orders</div>
            <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{selectedCustomer.orders}</div>
            <p className="text-muted text-xs mt-1.5">{selectedCustomer.orders ? "across the account" : "no orders yet"}</p>
          </div>
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Lifetime value</div>
            <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{formatCurrency(selectedCustomer.spent)}</div>
            <p className="text-muted text-xs mt-1.5">total from all orders</p>
          </div>
          <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Last order</div>
            <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{selectedCustomer.lastOrderLabel}</div>
            <p className="text-muted text-xs mt-1.5">
              {selectedCustomer.orders > 0 ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-success"><TrendUp weight="regular" />Active buyer</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-danger"><TrendDown weight="regular" />No purchases yet</span>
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
                  <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] bg-success-soft text-success">
                    <Check weight="regular" />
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
                      {latestMsg || "No messages yet"}
                    </div>
                  </div>
                  <span className="text-faint text-[11px]">{latestTime}</span>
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
      <div className="grid grid-cols-[1.35fr_1fr_1fr] gap-5 max-xl:grid-cols-[1fr_1fr] max-lg:grid-cols-1">
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
          <div className="flex justify-between items-center">
              <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] bg-primary-soft text-primary">
              <UserCircle weight="regular" />
            </span>
            <span className="text-[11px] font-bold text-success"><TrendUp weight="regular" />+{counts.all > 0 ? Math.round((newThisMonth / counts.all) * 100) : 0}%</span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px]">Total customers</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{counts.all.toLocaleString()}</div>
          <p className="text-muted text-[12.5px] mt-1.5">across your workspace</p>
        </div>
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] bg-success-soft text-success">
              <UserPlus weight="regular" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px]">New this month</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{newThisMonth}</div>
          <p className="text-muted text-[12.5px] mt-1.5">vs {Math.max(0, newThisMonth - 8)} last month</p>
        </div>
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] bg-accent-soft text-accent">
              <ShoppingBag weight="regular" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px]">Repeat buyers</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{repeatBuyers}</div>
          <p className="text-muted text-[12.5px] mt-1.5">{counts.all > 0 ? Math.round((repeatBuyers / counts.all) * 100) : 0}% of total</p>
        </div>
        <div className="bg-surface border border-border rounded-[16px] shadow-sm p-6 relative overflow-hidden">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] bg-warning-soft text-warning">
              <Receipt weight="regular" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px]">Lifetime value</div>
          <div className="font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums text-[26px] mt-1.5">{formatCurrency(totalSpent)}</div>
          <p className="text-muted text-[12.5px] mt-1.5">avg {formatCurrency(avgPerCustomer)} per customer</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 mt-5 mb-5 max-sm:flex-col max-sm:items-stretch">
        <div className="inline-flex bg-surface-2 rounded-full p-[3px] gap-0.5 max-w-full overflow-x-auto [scrollbar-width:none] shrink-0">
          <button className={cn("px-[14px] py-[6px] text-xs font-bold rounded-full transition-colors whitespace-nowrap", filter === "All" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")} onClick={() => setFilter("All")}>All <b>{counts.all}</b></button>
          <button className={cn("px-[14px] py-[6px] text-xs font-bold rounded-full transition-colors whitespace-nowrap", filter === "VIP" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")} onClick={() => setFilter("VIP")}>VIP <b>{counts.vip}</b></button>
          <button className={cn("px-[14px] py-[6px] text-xs font-bold rounded-full transition-colors whitespace-nowrap", filter === "Repeat" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")} onClick={() => setFilter("Repeat")}>Repeat <b>{counts.repeat}</b></button>
          <button className={cn("px-[14px] py-[6px] text-xs font-bold rounded-full transition-colors whitespace-nowrap", filter === "New" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")} onClick={() => setFilter("New")}>New <b>{counts.new}</b></button>
        </div>
        <div className="relative flex items-center flex-1 min-w-0">
          <MagnifyingGlass weight="regular" className="absolute left-3 text-muted pointer-events-none" />
          <Input
            className="w-full border border-border-strong bg-surface rounded-[10px] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint h-10 pl-[38px]"
            placeholder="Search customers\u2026"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-[16px] shadow-sm">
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
    </div>
  );
}
