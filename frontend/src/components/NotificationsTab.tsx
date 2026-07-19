import { Badge as UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Badge from "./Badge";
import { formatToLocaleString } from "@/utils/timezone";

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
  return (
    <div className="space-y-3 animate-in fade-in duration-150 w-full h-full">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <h2 className="text-2xl font-semibold text-[#1A1C29]">Notifications</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Stay updated on sales activities and transactions.</p>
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
