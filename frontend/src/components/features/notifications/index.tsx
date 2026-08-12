import { useEffect, useState } from "react";
import { Bell, BellOff, CheckCircle2, ShieldAlert } from "@/components/icons";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatToLocaleString } from "@/utils/timezone";
import {
  checkPushSubscriptionState,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  triggerTestSystemNotification,
} from "@/lib/push";
import type { NotificationItem } from "@/types";

type NotificationsTabProps = {
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  markAllNotificationsAsRead: () => void;
  clearAllNotifications: () => void;
};

export default function NotificationsTab({
  notifications,
  unreadNotificationCount,
  markAllNotificationsAsRead,
  clearAllNotifications,
}: NotificationsTabProps) {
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

  return (
    <div className="space-y-6 animate-enter w-full h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <span className="eyebrow">Alerts & updates</span>
          <h2 className="text-[28px] font-extrabold tracking-tight text-foreground">Notifications</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Stay updated on sales activities, messages, and order updates.</p>
        </div>
        <div className="flex items-center gap-2">
          <UiBadge variant="secondary">
            {unreadNotificationCount} unread
          </UiBadge>
          {unreadNotificationCount > 0 && (
            <Button variant="outline" size="sm" className="h-8 text-xs cursor-pointer" onClick={markAllNotificationsAsRead}>
              Mark all read
            </Button>
          )}
          {notifications.length > 0 && (
            <Button variant="destructive" size="sm" className="h-8 text-xs bg-destructive/[0.12] text-destructive hover:bg-destructive/20 hover:text-destructive border-none cursor-pointer" onClick={clearAllNotifications}>
              Clear all
            </Button>
          )}
        </div>
      </div>

      {/* Push Notification Device Status Card */}
      <div className="bg-primary border border-[hsl(var(--primary)/0.22)] rounded-[14px] p-4 text-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-white/10 border border-white/20 text-white shrink-0">
            {pushState.subscribed ? <Bell className="h-6 w-6 text-success" /> : <BellOff className="h-6 w-6 text-white/60" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Mobile & Browser Push Notifications</h3>
              {pushState.subscribed ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-success/[0.12] text-success border border-success/30 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              ) : pushState.permission === "denied" ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-destructive/[0.12] text-destructive border border-destructive/30 px-2 py-0.5 rounded-full">
                  <ShieldAlert className="h-3 w-3" /> Blocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium bg-white/10 text-white/70 px-2 py-0.5 rounded-full">
                  Disabled
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="self-end sm:self-center shrink-0 flex flex-wrap items-center gap-2">
          {pushState.permission === "denied" ? (
            <p className="text-xs text-destructive bg-destructive/[0.12] border border-destructive/30 p-2 rounded-lg">
              Notifications blocked in browser settings. Enable permissions to receive push alerts.
            </p>
          ) : (
            <>
              {pushState.subscribed && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await triggerTestSystemNotification();
                  }}
                  className="bg-white/10 hover:bg-white/20 text-white border border-white/30 text-xs h-9 px-3 rounded-xl cursor-pointer"
                >
                  Test System Bar
                </Button>
              )}
              <Button
                disabled={loading}
                onClick={handleTogglePush}
                size="sm"
                className={pushState.subscribed
                  ? "bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs h-9 px-4 rounded-xl cursor-pointer"
                  : "bg-white hover:bg-white/90 text-primary font-medium text-xs h-9 px-4 rounded-xl shadow-sm cursor-pointer"
                }
              >
                {loading ? "Updating..." : pushState.subscribed ? "Disable Push" : "Enable Push Notifications"}
              </Button>
            </>
          )}
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Bell className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-foreground">You&apos;re all caught up</p>
          <p className="text-xs text-muted-foreground">New notifications will show up here.</p>
        </div>
      ) : (
        notifications.map((n) => (
          <div
            key={n.id}
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-foreground text-sm">{n.title}</p>
              <UiBadge variant={n.is_read ? "secondary" : "default"}>
                {n.is_read ? "read" : "new"}
              </UiBadge>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{n.message}</p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {formatToLocaleString(n.created_at)}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

