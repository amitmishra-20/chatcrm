"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { AdminOverview, BusinessDashboardData, DueReminderItem } from "@/types";

export interface DataContextValue {
  dashboard: BusinessDashboardData | null;
  setDashboard: Dispatch<SetStateAction<BusinessDashboardData | null>>;
  adminOverview: AdminOverview | null;
  setAdminOverview: Dispatch<SetStateAction<AdminOverview | null>>;
  dueReminders: DueReminderItem[];
  handleOpenChatReminder: (customer: DueReminderItem, reminderMessage: string) => Promise<void>;
  selectedBusinessCatalogId: number | null;
  authedLoad: () => Promise<void>;
}

export const DataContext = createContext<DataContextValue | null>(null);

export function useDataContext(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useDataContext must be used within DataProvider");
  return ctx;
}
