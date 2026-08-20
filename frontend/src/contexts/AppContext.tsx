"use client";

import { createContext, useContext, useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type {
  AdminOverview,
  BusinessDashboardData,
  ChatCardProduct,
  ChatSearchUser,
  Conversation,
  DueReminderItem,
  Invoice,
  MainTab,
  Message,
  NotificationItem,
  Offer,
  Order,
  Product,
  ProductForm,
  ProfileDraft,
  Quotation,
  QuoteLine,
  Role,
  SearchResult,
  User,
} from "@/types";
import type { SearchCategory } from "@/hooks/useSearch";
import type { ToastNotificationItem } from "@/components/features/shell/InAppNotificationToast";

import { useAuthContext, type AuthContextValue } from "./AuthContext";
import { useChatContext, type ChatContextValue } from "./ChatContext";
import { useSalesContext, type SalesContextValue } from "./SalesContext";
import { useProfileContext, type ProfileContextValue } from "./ProfileContext";
import { useNotificationContext, type NotificationContextValue } from "./NotificationContext";
import { useSearchContext, type SearchContextValue } from "./SearchContext";
import { useUIContext, type UIContextValue } from "./UIContext";

export type AppContextValue = AuthContextValue &
  ChatContextValue &
  SalesContextValue &
  ProfileContextValue &
  NotificationContextValue &
  SearchContextValue &
  UIContextValue & {
    error: string;
    orderView: "list" | "board";
    setOrderView: Dispatch<SetStateAction<"list" | "board">>;
    dashboard: BusinessDashboardData | null;
    setDashboard: Dispatch<SetStateAction<BusinessDashboardData | null>>;
    adminOverview: AdminOverview | null;
    setAdminOverview: Dispatch<SetStateAction<AdminOverview | null>>;
    selectedBusinessCatalogId: number | null;
    authedLoad: () => Promise<void>;
    handleRedirectToRecord: (type: "quotation" | "order" | "invoice") => void;
    searchUsers: (q: string) => Promise<ChatSearchUser[]>;
  };

export const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used within an AppProvider");
  }
  return ctx;
}
