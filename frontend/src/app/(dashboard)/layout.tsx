"use client";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import DashboardShell from "@/components/features/shell/DashboardShell";
import CommandPalette from "@/components/features/shell/CommandPalette";
import ZoomedDpModal from "@/components/features/shell/ZoomedDpModal";
import OrderCancelModal from "@/components/features/shell/OrderCancelModal";
import { InAppNotificationToast } from "@/components/features/shell/InAppNotificationToast";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <DashboardShell>
        <ErrorBoundary>
          {children}
        </ErrorBoundary>
      </DashboardShell>

      <ZoomedDpModal />
      <CommandPalette />
      <OrderCancelModal />
      <InAppNotificationToast />
    </ErrorBoundary>
  );
}
