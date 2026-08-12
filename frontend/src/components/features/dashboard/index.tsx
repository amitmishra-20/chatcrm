"use client";

import BusinessDashboard from "./BusinessDashboard";
import CustomerDashboard from "./CustomerDashboard";
import type { DueReminderItem } from "./DuePaymentRemindersMatrix";
import type {
  BusinessDashboardData,
  Conversation,
  Invoice,
  MainTab,
  NotificationItem,
  Order,
  Product,
  Quotation,
  Role,
  User,
} from "@/types";

export interface DashboardContainerProps {
  role: Role;
  currentUser: User | null;
  conversations: Conversation[];
  quotations: Quotation[];
  orders: Order[];
  invoices: Invoice[];
  products: Product[];
  notifications: NotificationItem[];
  dueReminders: DueReminderItem[];
  dashboard: BusinessDashboardData | null;
  formatCurrency: (value: number) => string;
  formatStatusLabel: (value: string) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  invoiceDownloadUrl: (invoiceNumber: string) => string;
  shareInvoice: (invoiceNumber: string) => void;
  setActiveTab: (tab: MainTab) => void;
  setSearchText: (text: string) => void;
  runSearch: () => void;
  setSelectedConversation: (id: number | null) => void;
  handleOpenChatReminder: (customer: DueReminderItem, reminderMessage: string) => void;
}

export default function DashboardContainer({
  role,
  currentUser,
  conversations,
  quotations,
  orders,
  invoices,
  products,
  notifications,
  dueReminders,
  dashboard,
  formatCurrency,
  formatStatusLabel,
  statusTone,
  invoiceDownloadUrl,
  shareInvoice,
  setActiveTab,
  setSearchText,
  runSearch,
  setSelectedConversation,
  handleOpenChatReminder,
}: DashboardContainerProps) {
  return (
    <div className="animate-enter w-full h-full">
      {role === "customer" ? (
        <CustomerDashboard
          conversations={conversations}
          onSelectConversation={(id) => setSelectedConversation(id)}
          quotations={quotations}
          orders={orders}
          invoices={invoices}
          dueReminders={dueReminders}
          formatCurrency={formatCurrency}
          formatStatusLabel={formatStatusLabel}
          statusTone={statusTone}
          invoiceDownloadUrl={invoiceDownloadUrl}
          shareInvoice={shareInvoice}
          setSelectedTab={(tab) => setActiveTab(tab as MainTab)}
          onSearch={(text) => {
            setSearchText(text);
            runSearch();
          }}
          onOpenChatReminder={handleOpenChatReminder}
        />
      ) : (
        <BusinessDashboard
          dashboard={dashboard ?? ({} as BusinessDashboardData)}
          orders={orders}
          conversations={conversations}
          products={products}
          notifications={notifications}
          quotations={quotations}
          dueReminders={dueReminders}
          formatCurrency={formatCurrency}
          formatStatusLabel={formatStatusLabel}
          statusTone={statusTone}
          setSelectedTab={(tab) => setActiveTab(tab as MainTab)}
          onSelectConversation={(id) => setSelectedConversation(id)}
          onOpenChatReminder={handleOpenChatReminder}
          userName={currentUser?.first_name}
        />
      )}
    </div>
  );
}
