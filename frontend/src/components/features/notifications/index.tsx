"use client";
import { useEffect, useMemo, useState } from "react";
import {
  SealCheck,
  ChatCircle,
  Package,
  ShoppingBag,
  FileText,
  Bell,
  BellSimple,
  CheckFat,
  ShieldWarning,
} from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { formatToLocaleString } from "@/utils/timezone";
import {
  checkPushSubscriptionState,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  triggerTestSystemNotification,
} from "@/lib/push";
import { cn } from "@/lib/utils";
import { useNotificationStore } from "@/stores/notificationStore";
import type { NotificationItem } from "@/types";

type NotifType = "payment" | "message" | "stock" | "order" | "quotation" | "info";

export function classifyNotification(n: NotificationItem): NotifType {
  const lower = (n.title + " " + n.message).toLowerCase();
  if (lower.includes("paid") || lower.includes("payment") || lower.includes("received"))
    return "payment";
  if (lower.includes("message") || lower.includes("sent you"))
    return "message";
  if (lower.includes("stock") || lower.includes("low"))
    return "stock";
  if (lower.includes("order") || lower.includes("delivered"))
    return "order";
  if (lower.includes("quotation") || lower.includes("accepted"))
    return "quotation";
  return "info";
}

export const ICON_MAP: Record<NotifType, { icon: React.ElementType; bg: string; color: string }> = {
  payment: { icon: SealCheck, bg: "var(--success-soft)", color: "var(--success)" },
  message: { icon: ChatCircle, bg: "var(--primary-soft)", color: "var(--primary)" },
  stock: { icon: Package, bg: "var(--warning-soft)", color: "var(--warning)" },
  order: { icon: ShoppingBag, bg: "var(--success-soft)", color: "var(--success)" },
  quotation: { icon: FileText, bg: "var(--accent-soft)", color: "var(--accent)" },
  info: { icon: Bell, bg: "var(--primary-soft)", color: "var(--primary)" },
};

function dayLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  if (d >= startOfToday) return "Today";
  if (d >= startOfYesterday) return "Yesterday";
  return "Earlier";
}

function groupByDay(items: NotificationItem[]): { label: string; items: NotificationItem[] }[] {
  const groups = new Map<string, NotificationItem[]>();
  for (const n of items) {
    const key = dayLabel(n.created_at);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(n);
  }
  const order = ["Today", "Yesterday", "Earlier"];
  return [...groups.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([label, items]) => ({ label, items }));
}

export function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const time = `${hh}:${mm}`;
  if (dayLabel(dateStr) === "Today") return `Today · ${time}`;
  if (dayLabel(dateStr) === "Yesterday") return `Yesterday · ${time}`;
  return formatToLocaleString(dateStr, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationsTab() {
  const notifications = useNotificationStore((s) => s.notifications);
  const [pushState, setPushState] = useState<{
    supported: boolean;
    permission: NotificationPermission | "unsupported";
    subscribed: boolean;
  }>({ supported: false, permission: "unsupported", subscribed: false });
  const [loading, setLoading] = useState(false);

  const refreshPushState = () => {
    checkPushSubscriptionState().then(setPushState);
  };

  useEffect(() => {
    refreshPushState();
  }, []);

  const handleTogglePush = async () => {
    setLoading(true);
    const isCurrentlySubscribed = pushState.subscribed;
    setPushState((prev) => ({
      ...prev,
      permission: "granted",
      subscribed: !isCurrentlySubscribed,
    }));

    try {
      if (isCurrentlySubscribed) {
        await unsubscribeFromPushNotifications();
      } else {
        const ok = await subscribeToPushNotifications();
        if (!ok) {
          setPushState((prev) => ({ ...prev, subscribed: false }));
        }
      }
    } catch (err) {
      console.error("Failed to toggle push:", err);
    } finally {
      const latest = await checkPushSubscriptionState();
      setPushState(latest);
      setLoading(false);
    }
  };

  const grouped = useMemo(() => {
    const sorted = [...notifications].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    return groupByDay(sorted);
  }, [notifications]);

  return (
    <div className="flex flex-col gap-5">
      {notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 py-14 px-4 border border-dashed border-border rounded-[14px] bg-surface">
          <div className="w-11 h-11 rounded-full bg-surface-2 flex items-center justify-center text-faint">
            <Bell weight="regular" size={20} />
          </div>
          <p className="font-bold text-[13px]">You&apos;re all caught up</p>
          <p className="text-muted text-xs">New notifications will show up here.</p>
        </div>
      ) : (
        <div>
          {grouped.map((group) => (
            <div key={group.label}>
              <div className="text-xs font-extrabold text-muted pt-[22px] px-1.5 pb-2.5 tracking-[0.02em]">{group.label}</div>
              <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-2">
                <div className="flex flex-col">
                {group.items.map((n) => {
                  const type = classifyNotification(n);
                  const { icon: Icon, bg, color } = ICON_MAP[type];
                  return (
                    <div key={n.id} className={cn("flex gap-3.5 items-start py-[15px] px-4 rounded-[14px] transition-colors hover:bg-surface-2")}>
                      {!n.is_read && <span className="w-[7px] h-[7px] rounded-full bg-primary mt-[7px] shrink-0" />}
                      <span
                        className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px]"
                        style={{ background: bg, color }}
                      >
                        <Icon weight="regular" size={16} />
                      </span>
                      <div className="min-w-0 flex-1 text-[13px] leading-[1.5]">
                        {n.title && <b className="font-bold">{n.title}</b>} {n.message}
                        <div className="text-faint text-[11px] mt-[3px]">{formatTime(n.created_at)}</div>
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
