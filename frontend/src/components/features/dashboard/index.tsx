"use client";

import { useRouter } from "next/navigation";
import BusinessDashboard from "./BusinessDashboard";
import CustomerDashboard from "./CustomerDashboard";
import { useAuthContext } from "@/contexts/AuthContext";
import { useChatContext } from "@/contexts/ChatContext";
import { useDataContext } from "@/contexts/DataContext";
import { useNotificationStore } from "@/stores/notificationStore";
import { useChatStore } from "@/stores/chatStore";
import { useProductsContext } from "@/contexts/ProductsContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { useSearchContext } from "@/contexts/SearchContext";
import { formatCurrency, formatStatusLabel, statusTone } from "@/lib/helpers";

export default function DashboardContainer() {
  const router = useRouter();

  const { role, currentUser } = useAuthContext();
  const setSelectedConversation = useChatContext().setSelectedConversation;
  const conversations = useChatStore((s) => s.conversations);
  const { dueReminders, dashboard, handleOpenChatReminder } = useDataContext();
  const notifications = useNotificationStore((s) => s.notifications);
  const { products } = useProductsContext();
  const { quotations } = useQuotationsContext();
  const { orders, invoices, invoiceDownloadUrl, shareInvoice } = useOrdersInvoicesContext();
  const { setSearchText, runSearch } = useSearchContext();

  const setActiveTab = (tab: string) => {
    if (tab === "admin") {
      window.location.href = "/admin";
      return;
    }
    const path = tab === "overview" ? "/dashboard" : `/${tab}`;
    router.push(path);
  };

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
          setSelectedTab={(tab) => setActiveTab(tab)}
          onSearch={(text) => {
            setSearchText(text);
            runSearch();
          }}
          onOpenChatReminder={handleOpenChatReminder}
        />
      ) : (
        <BusinessDashboard />
      )}
    </div>
  );
}
