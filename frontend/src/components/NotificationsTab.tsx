import { useEffect, useState } from "react";
import { Bell, BellOff, CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Badge from "./Badge";
import { formatToLocaleString } from "@/utils/timezone";
import {
  checkPushSubscriptionState,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  triggerTestSystemNotification,
} from "@/lib/push";

type NotificationsTabProps = {
  notifications: any[];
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
    <div className="space-y-4 animate-in fade-in duration-150 w-full h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h2 className="text-2xl font-semibold text-[#1A1C29]">Notifications</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Stay updated on sales activities, messages, and order updates.</p>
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
            <Button variant="destructive" size="sm" className="h-8 text-xs bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-none cursor-pointer" onClick={clearAllNotifications}>
              Clear all
            </Button>
          )}
        </div>
      </div>

      {/* Push Notification Device Status Card */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/30 rounded-2xl p-4 text-white shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600/30 border border-indigo-400/30 text-indigo-300 shrink-0">
            {pushState.subscribed ? <Bell className="h-6 w-6 text-emerald-400" /> : <BellOff className="h-6 w-6 text-slate-400" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">Mobile & Browser Push Notifications</h3>
              {pushState.subscribed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="h-3 w-3" /> Active
                </span>
              ) : pushState.permission === "denied" ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full">
                  <ShieldAlert className="h-3 w-3" /> Blocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-slate-700 text-slate-300 px-2 py-0.5 rounded-full">
                  Disabled
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed max-w-xl">
              Receive real-time push alerts for new chat messages even when the app is in the background, locked, or closed.
            </p>
          </div>
        </div>

        <div className="self-end sm:self-center shrink-0 flex flex-wrap items-center gap-2">
          {pushState.permission === "denied" ? (
            <p className="text-[11px] text-rose-300 bg-rose-950/60 border border-rose-500/30 p-2 rounded-lg">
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
                  className="bg-indigo-950/80 hover:bg-indigo-900/80 text-indigo-200 border border-indigo-500/40 text-xs h-9 px-3 rounded-xl cursor-pointer"
                >
                  Test System Bar
                </Button>
              )}
              <Button
                disabled={loading}
                onClick={handleTogglePush}
                size="sm"
                className={pushState.subscribed
                  ? "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs h-9 px-4 rounded-xl cursor-pointer"
                  : "bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs h-9 px-4 rounded-xl shadow-md cursor-pointer"
                }
              >
                {loading ? "Updating..." : pushState.subscribed ? "Disable Push" : "Enable Push Notifications"}
              </Button>
            </>
          )}
        </div>
      </div>

      {notifications.map((n) => (
        <div
          key={n.id}
          className="rounded-xl border border-[#E8EAF5] bg-white p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-slate-800 text-sm">{n.title}</p>
            <Badge
              text={n.is_read ? "read" : "new"}
              tone={n.is_read ? "gray" : "teal"}
            />
          </div>
          <p className="text-xs text-[#74809F] mt-1">{n.message}</p>
          <p className="mt-1.5 text-[11px] text-[#98A0BC]">
            {formatToLocaleString(n.created_at)}
          </p>
        </div>
      ))}
    </div>
  );
}

