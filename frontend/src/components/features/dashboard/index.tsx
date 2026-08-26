"use client";

import { useRouter } from "next/navigation";
import BusinessDashboard from "./BusinessDashboard";
import CustomerDashboard from "./CustomerDashboard";
import { useAppContext } from "@/contexts/AppContext";
import { formatCurrency, formatStatusLabel, statusTone } from "@/lib/helpers";

export default function DashboardContainer() {
  const ctx = useAppContext();
  const router = useRouter();

  const {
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
    invoiceDownloadUrl,
    shareInvoice,
    setSearchText,
    runSearch,
    setSelectedConversation,
    handleOpenChatReminder,
  } = ctx;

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
