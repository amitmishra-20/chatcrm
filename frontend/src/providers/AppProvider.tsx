"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, apiUrl } from "@/lib/api";
import { AppContext, type AppContextValue } from "@/contexts/AppContext";
import { AuthContext, type AuthContextValue } from "@/contexts/AuthContext";
import { ChatContext, type ChatContextValue } from "@/contexts/ChatContext";
import { SalesContext, type SalesContextValue } from "@/contexts/SalesContext";
import { ProfileContext, type ProfileContextValue } from "@/contexts/ProfileContext";
import { NotificationContext, type NotificationContextValue } from "@/contexts/NotificationContext";
import { SearchContext, type SearchContextValue } from "@/contexts/SearchContext";
import { UIContext, type UIContextValue } from "@/contexts/UIContext";
import ShellSkeleton from "@/components/features/shell/ShellSkeleton";
import AuthForm from "@/components/features/auth";
import { getActiveTimezone } from "@/utils/timezone";
import { subscribeToPushNotifications, initOfflineQueueSyncListener } from "@/lib/push";
import * as db from "@/utils/db";
import {
  parseError,
  notifySuccess,
  notifyError,
  notifyWarning,
  tabsByRole,
} from "@/lib/helpers";
import type { MainTab, Product, Quotation, QuoteLine, Offer, Invoice, ChatCardProduct, DueReminderItem } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useNotificationToasts } from "@/hooks/useNotificationToasts";
import { useChat } from "@/hooks/useChat";
import { useQuotations } from "@/hooks/useQuotations";
import { useProfile } from "@/hooks/useProfile";
import { useSearch } from "@/hooks/useSearch";
import { useAppData } from "@/hooks/useAppData";
import { useDataPoller } from "@/hooks/useDataPoller";
import { useProducts } from "@/hooks/useProducts";
import { useSales } from "@/hooks/useSales";

export default function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const {
    authHydrated,
    token,
    role,
    currentUser,
    setCurrentUser,
    signOut: clearSession,
    handleLoginSuccess,
    handleRegisterSuccess,
  } = useAuth();

  const [error, setError] = useState("");
  const activeTabRef = useRef<MainTab>("chat");
  const selectedConversationRef = useRef<number | null>(null);
  const authedLoadRef = useRef<() => Promise<void>>(async () => {});

  const [conversationsSidebarOpen, setConversationsSidebarOpen] = useState(false);

  const {
    notifications,
    activeToast,
    setActiveToast,
    handleCloseToast,
    triggerNotificationToast,
    updateNotifications,
    unreadNotificationCount,
    markAllNotificationsAsRead,
    clearAllNotifications,
  } = useNotificationToasts({
    token,
    activeTabRef,
    selectedConversationRef,
    reload: () => authedLoadRef.current(),
  });

  const notifyBrowserRef = useRef<(title: string, body: string) => void>(() => {});
  const setQuotationsRef = useRef<Dispatch<SetStateAction<Quotation[]>>>(() => {});
  const setOffersByQuotationRef = useRef<Dispatch<SetStateAction<Record<number, Offer[]>>>>(() => {});
  const setChatQuoteLinesRef = useRef<Dispatch<SetStateAction<QuoteLine[]>>>(() => {});
  const setChatQuoteValidityRef = useRef<Dispatch<SetStateAction<string>>>(() => {});
  const setChatQuoteDiscountRef = useRef<Dispatch<SetStateAction<number>>>(() => {});
  const setChatQuoteShippingRef = useRef<Dispatch<SetStateAction<number>>>(() => {});

  const {
    chatLoading,
    conversations,
    setConversations,
    selectedConversation,
    setSelectedConversation,
    messages,
    setMessages,
    socket,
    onlineUsers,
    isOnline,
    isSyncing,
    chatListQuery,
    setChatListQuery,
    chatPanelTab,
    chatQuery,
    setChatQuery,
    chatResults,
    setChatResults,
    scrollPositionCache,
    draftsCache,
    setDraft,
    setScrollPosition,
    searchDebounceRef,
    preloadMessages,
    searchUsers,
    searchChatUsers,
    connectUser,
    handleSendMessage,
    handleSendProductCard,
    handleDeleteMessageLocal,
  } = useChat({
    token,
    role,
    currentUser,
    activeTabRef,
    setActiveTab: (() => {}) as Dispatch<SetStateAction<MainTab>>,
    setError,
    setConversationsSidebarOpen,
    authedLoadRef,
    triggerNotificationToast,
    updateNotifications,
    notifyBrowserRef,
    setQuotationsRef,
    setOffersByQuotationRef,
    setChatQuoteLinesRef,
    setChatQuoteValidityRef,
    setChatQuoteDiscountRef,
    setChatQuoteShippingRef,
  });

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, []);

  useEffect(() => {
    if (token) {
      initOfflineQueueSyncListener();
      subscribeToPushNotifications().catch(() => {});

      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        const handleSwMessage = (event: MessageEvent) => {
          if (event.data?.type === "PUSH_NOTIFICATION_RECEIVED") {
            const payload = event.data.payload;
            if (payload && payload.data) {
              const convId = Number(payload.data.conversation_id || 0);
              const notifId = String(payload.data.message_id || payload.data.notification_id || `sw_${convId}_${payload.body}`);
              triggerNotificationToast({
                id: notifId,
                conversation_id: convId,
                sender_name: payload.title || payload.data.sender_name || "New Message",
                sender_avatar: payload.icon || payload.data.sender_avatar,
                message_preview: payload.body || "New message received",
                timestamp: payload.timestamp || new Date().toISOString(),
                unread_count: payload.data.unread_count,
              });
            }
          } else if (event.data?.type === "NAVIGATE_CONVERSATION") {
            const convId = Number(event.data.conversation_id);
            if (convId) {
              setSelectedConversation(convId);
              router.push("/chat");
            }
          }
        };
        navigator.serviceWorker.addEventListener("message", handleSwMessage);
        return () => {
          navigator.serviceWorker.removeEventListener("message", handleSwMessage);
        };
      }
    }
  }, [token, triggerNotificationToast, router, setSelectedConversation]);

  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [mobileProfileDropdownOpen, setMobileProfileDropdownOpen] = useState(false);

  useEffect(() => {
    selectedConversationRef.current = selectedConversation;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (selectedConversation) {
        url.searchParams.set("conversation_id", String(selectedConversation));
        setActiveToast((prev) => {
          if (prev && (prev.conversation_id === selectedConversation || !prev.conversation_id)) {
            return null;
          }
          return prev;
        });
      } else {
        url.searchParams.delete("conversation_id");
      }
      window.history.replaceState(null, "", url.toString());
    }
  }, [selectedConversation, setActiveToast]);

  const [zoomedDp, setZoomedDp] = useState<{ url: string; name: string } | null>(null);

  const [activeTimezone, setActiveTimezoneState] = useState<string>(() =>
    typeof window !== "undefined" ? getActiveTimezone() : "UTC",
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleTzChange = () => {
      setActiveTimezoneState(getActiveTimezone());
    };
    window.addEventListener("timezonechange", handleTzChange);
    return () => {
      window.removeEventListener("timezonechange", handleTzChange);
    };
  }, []);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showMobileRecords, setShowMobileRecords] = useState(false);
  const [manageUserId, setManageUserId] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const recalculateHeight = () => {
      const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      document.documentElement.style.setProperty("--visual-height", `${height}px`);
    };
    recalculateHeight();
    window.addEventListener("resize", recalculateHeight);
    window.addEventListener("orientationchange", recalculateHeight);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", recalculateHeight);
      window.visualViewport.addEventListener("scroll", recalculateHeight);
    }
    const timer = setTimeout(recalculateHeight, 150);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", recalculateHeight);
      window.removeEventListener("orientationchange", recalculateHeight);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", recalculateHeight);
        window.visualViewport.removeEventListener("scroll", recalculateHeight);
      }
    };
  }, []);

  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");

  const notifyBrowser = (title: string, body: string) => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      }
    }
  };

  const {
    profileForm,
    setProfileForm,
    profilePhotoFile,
    setProfilePhotoFile,
    companyLogoFile,
    setCompanyLogoFile,
    uploadingPhoto,
    uploadingLogo,
    uploadProfilePhoto,
    uploadCompanyLogo,
    saveProfile,
  } = useProfile({
    token,
    authedLoad: () => authedLoadRef.current(),
    notifySuccess,
    notifyError,
    parseError,
    apiRequest,
  });

  const selectedConversationMeta = useMemo(
    () =>
      conversations.find((c) => c.conversation_id === selectedConversation) ||
      null,
    [conversations, selectedConversation],
  );

  const businessConversations = useMemo(
    () =>
      conversations.filter(
        (conversation) => conversation.peer_role === "business",
      ),
    [conversations],
  );

  const {
    products,
    setProducts,
    peerProducts,
    quotations,
    setQuotations,
    orders,
    setOrders,
    invoices,
    setInvoices,
    dashboard,
    setDashboard,
    dueReminders,
    adminOverview,
    setAdminOverview,
    orderStatuses,
    selectedBusinessCatalogId,
    authedLoad,
  } = useAppData({
    token,
    role,
    currentUser,
    setCurrentUser,
    setProfileForm,
    setConversations,
    updateNotifications,
    preloadMessages,
    messageCache: { current: {} },
    scrollPositionCache,
    draftsCache,
    setError,
    businessConversations,
    selectedConversationMeta,
  });

  const {
    productForm,
    setProductForm,
    productImageFile,
    setProductImageFile,
    uploadingProductImage,
    editingProduct,
    setEditingProduct,
    showAddProductForm,
    productSearchText,
    setProductSearchText,
    productCategoryFilter,
    setProductCategoryFilter,
    productStatusFilter,
    setProductStatusFilter,
    productStockFilter,
    setProductStockFilter,
    productPage,
    setProductPage,
    productCategories,
    filteredProducts,
    productPageCount,
    productPageSize,
    pagedProducts,
    saveProduct,
    startEditProduct,
    toggleAddProductForm,
    deleteProduct,
    updateProductStatus,
  } = useProducts({
    products,
    token,
    authedLoad,
  });

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );

  const handleClosePayingInvoice = (
    _stateKey: string,
    setter: Dispatch<SetStateAction<Invoice | null>>,
    closeValue?: unknown,
  ) => {
    setter((typeof closeValue === "undefined" ? false : closeValue) as Invoice | null);
  };

  const {
    cancellationConfirm,
    setCancellationConfirm,
    paymentMethod,
    setPaymentMethod,
    payAmount,
    setPayAmount,
    orderView,
    setOrderView,
    orderFilter,
    setOrderFilter,
    quotationFilter,
    setQuotationFilter,
    invoiceOrderId,
    setInvoiceOrderId,
    sharingInvoiceId,
    setSharingInvoiceId,
    filteredQuotations,
    filteredOrders,
    eligibleOrdersForInvoice,
    boardOrders,
    invoiceDownloadUrl,
    quotationDownloadUrl,
    handleCreateDirectOrder,
    updateOrderStatus,
    handleConfirmCancellation,
    generateInvoice,
    shareQuotationViaEmail,
    shareInvoiceViaEmail,
    handleRedirectToRecord,
    shareInvoice,
    shareInvoiceToCustomer,
    submitPayment,
  } = useSales({
    token,
    authedLoad,
    orders,
    setOrders,
    invoices,
    quotations,
    orderStatuses,
    selectedConversation,
    selectedConversationMeta,
    payingInvoice,
    setPayingInvoice,
    closeOverlay: handleClosePayingInvoice,
    handleSendMessage,
    setActiveTab: (() => {}) as Dispatch<SetStateAction<MainTab>>,
  });

  const {
    quoteCustomerQuery,
    setQuoteCustomerQuery,
    quoteCustomerResults,
    setQuoteCustomerResults,
    selectedQuoteCustomer,
    setSelectedQuoteCustomer,
    quoteValidity,
    setQuoteValidity,
    quoteDiscount,
    setQuoteDiscount,
    quoteShipping,
    setQuoteShipping,
    quoteLines,
    setQuoteLines,
    chatQuoteValidity,
    setChatQuoteValidity,
    chatQuoteDiscount,
    setChatQuoteDiscount,
    chatQuoteShipping,
    setChatQuoteShipping,
    chatQuoteLines,
    setChatQuoteLines,
    quoteCreationMode,
    setQuoteCreationMode,
    quoteExtName,
    setQuoteExtName,
    quoteExtMobile,
    setQuoteExtMobile,
    deliveryAddressByQuotation,
    setDeliveryAddressByQuotation,
    offersByQuotation,
    setOffersByQuotation,
    openedOfferPanel,
    setOpenedOfferPanel,
    offerAmount,
    setOfferAmount,
    offerComment,
    setOfferComment,
    searchQuotationCustomers,
    updateLine,
    addLine,
    removeLine,
    saveQuotation,
    saveChatQuotation,
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    updateInvoicePaymentStatus,
    loadOffers,
  } = useQuotations({
    token,
    currentUser,
    selectedConversation,
    products,
    activeProducts,
    profileForm,
    invoicePaidDraft: {},
    searchUsers,
    authedLoad: () => authedLoadRef.current(),
    notifySuccess,
    notifyWarning,
    notifyError,
    parseError,
    apiRequest,
    apiUrl,
  });

  useEffect(() => {
    notifyBrowserRef.current = notifyBrowser;
    authedLoadRef.current = authedLoad;
    setQuotationsRef.current = setQuotations;
    setOffersByQuotationRef.current = setOffersByQuotation;
    setChatQuoteLinesRef.current = setChatQuoteLines;
    setChatQuoteValidityRef.current = setChatQuoteValidity;
    setChatQuoteDiscountRef.current = setChatQuoteDiscount;
    setChatQuoteShippingRef.current = setChatQuoteShipping;
  });

  const {
    searchText,
    setSearchText,
    searchCategory,
    setSearchCategory,
    searchResult,
    runSearch,
  } = useSearch({ token, apiRequest });

  const tabs = useMemo(() => tabsByRole[role] || [], [role]);

  const visibleConversations = useMemo(() => {
    const base = conversations.filter((conversation) => {
      const query = chatListQuery.trim().toLowerCase();
      if (!query) return true;
      return (
        conversation.peer_name.toLowerCase().includes(query) ||
        (conversation.peer_user_id || "").toLowerCase().includes(query)
      );
    });
    base.sort((a, b) => {
      const timeA = a.last_message_time ? new Date(a.last_message_time).getTime() : 0;
      const timeB = b.last_message_time ? new Date(b.last_message_time).getTime() : 0;
      return timeB - timeA;
    });
    if (chatPanelTab === "unread")
      return base.slice(0, Math.max(1, Math.ceil(base.length / 3)));
    if (chatPanelTab === "starred")
      return base.slice(0, Math.max(1, Math.ceil(base.length / 4)));
    return base;
  }, [conversations, chatListQuery, chatPanelTab]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const signOut = () => {
    clearSession();
    setSelectedConversation(null);
    setMessages([]);
  };

  useEffect(() => {
    const handleExpired = () => {
      signOut();
      notifyError("Session expired. Please log in again.");
    };
    window.addEventListener("session-expired", handleExpired);
    return () => {
      window.removeEventListener("session-expired", handleExpired);
    };
  }, []);

  useDataPoller({
    token,
    role,
    selectedBusinessCatalogId,
    selectedConversation,
    socket,
    openedOfferPanel,
    setConversations,
    updateNotifications,
    setQuotations,
    setOrders,
    setInvoices,
    setProducts,
    setAdminOverview,
    setDashboard,
    setOffersByQuotation,
    setMessages,
  });

  const requestQuotationForProduct = async (product: Product | ChatCardProduct) => {
    let businessId = selectedBusinessCatalogId;
    if (!businessId && selectedConversation) {
      businessId = selectedConversationMeta?.peer_id || null;
    }
    if (!businessId && product.business_id) {
      businessId = product.business_id;
    }
    if (!businessId) {
      notifyWarning("Select a business partner first");
      return;
    }
    let conversationId = conversations.find(
      (conversation) => conversation.peer_id === businessId,
    )?.conversation_id;
    if (!conversationId) {
      const created = await apiRequest<{ conversation_id: number }>(
        "/chat/conversations/create",
        "POST",
        { peer_id: businessId },
        token,
      );
      conversationId = created.conversation_id;
    }
    const text = `Quotation request for ${product.name} (${product.product_id || product.id}) | Qty: 1 | Please share best offer.`;
    await apiRequest(
      `/chat/messages/${conversationId}`,
      "POST",
      { content: text, message_type: "quotation_request" },
      token,
    );
    setSelectedConversation(conversationId);
    router.push("/chat");
    notifySuccess("Quotation request sent to business partner");
    await authedLoad();
  };

  const handleOpenChatReminder = async (customer: DueReminderItem, reminderMessage: string) => {
    let convId = customer.conversation_id;
    if (!convId) {
      try {
        const created = await apiRequest<{ conversation_id: number }>(
          "/chat/conversations/create",
          "POST",
          { peer_id: customer.peer_id },
          token,
        );
        convId = created.conversation_id;
      } catch {
        notifyError("Could not start chat with customer");
        return;
      }
    }
    if (convId) {
      setDraft(convId, reminderMessage);
      db.saveOfflineMeta(`draft_${convId}`, reminderMessage).catch(() => {});
      setSelectedConversation(convId);
      router.push("/chat");
      notifySuccess(`Opened chat with ${customer.customer_name}. Reminder message ready in input!`);
    }
  };

  const manageUser = async (action: "suspend" | "activate") => {
    await apiRequest(
      `/admin/users/${Number(manageUserId)}/${action}`,
      "PATCH",
      undefined,
      token,
    );
    await authedLoad();
  };

  if (!authHydrated) {
    return <ShellSkeleton />;
  }

  if (!token) {
    return (
      <AuthForm
        onLoginSuccess={handleLoginSuccess}
        onRegisterSuccess={handleRegisterSuccess}
        apiRequest={apiRequest}
      />
    );
  }

  const authValue: AuthContextValue = {
    token,
    role,
    currentUser,
    setCurrentUser,
    signOut,
    authHydrated,
  };

  const chatValue: ChatContextValue = {
    conversations,
    setConversations,
    selectedConversation,
    setSelectedConversation,
    selectedConversationMeta,
    visibleConversations,
    conversationsSidebarOpen,
    setConversationsSidebarOpen,
    messages,
    setMessages,
    socket,
    onlineUsers,
    isOnline,
    isSyncing,
    chatLoading,
    chatListQuery,
    setChatListQuery,
    chatQuery,
    setChatQuery,
    chatResults,
    setChatResults,
    searchDebounceRef,
    searchChatUsers,
    connectUser,
    preloadMessages,
    handleSendMessage,
    handleSendProductCard,
    handleDeleteMessageLocal,
    draftsCache,
    scrollPositionCache,
    setDraft,
    setScrollPosition,
  };

  const salesValue: SalesContextValue = {
    products,
    setProducts,
    peerProducts,
    activeProducts,
    productForm,
    setProductForm,
    productImageFile,
    setProductImageFile,
    uploadingProductImage,
    editingProduct,
    setEditingProduct,
    showAddProductForm,
    toggleAddProductForm,
    productSearchText,
    setProductSearchText,
    productCategoryFilter,
    setProductCategoryFilter,
    productStatusFilter,
    setProductStatusFilter,
    productStockFilter,
    setProductStockFilter,
    productPage,
    setProductPage,
    productCategories,
    filteredProducts,
    productPageCount,
    productPageSize,
    pagedProducts,
    saveProduct,
    startEditProduct,
    deleteProduct,
    updateProductStatus,
    requestQuotationForProduct,
    quotations,
    setQuotations,
    filteredQuotations,
    quotationFilter,
    setQuotationFilter,
    quoteCustomerQuery,
    setQuoteCustomerQuery,
    quoteCustomerResults,
    setQuoteCustomerResults,
    selectedQuoteCustomer,
    setSelectedQuoteCustomer,
    quoteValidity,
    setQuoteValidity,
    quoteDiscount,
    setQuoteDiscount,
    quoteShipping,
    setQuoteShipping,
    quoteLines,
    setQuoteLines,
    chatQuoteValidity,
    setChatQuoteValidity,
    chatQuoteDiscount,
    setChatQuoteDiscount,
    chatQuoteShipping,
    setChatQuoteShipping,
    chatQuoteLines,
    setChatQuoteLines,
    quoteCreationMode,
    setQuoteCreationMode,
    quoteExtName,
    setQuoteExtName,
    quoteExtMobile,
    setQuoteExtMobile,
    deliveryAddressByQuotation,
    setDeliveryAddressByQuotation,
    offersByQuotation,
    setOffersByQuotation,
    openedOfferPanel,
    setOpenedOfferPanel,
    offerAmount,
    setOfferAmount,
    offerComment,
    setOfferComment,
    searchQuotationCustomers,
    updateLine,
    addLine,
    removeLine,
    saveQuotation,
    saveChatQuotation,
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    loadOffers,
    quotationDownloadUrl,
    shareQuotationViaEmail,
    orders,
    setOrders,
    filteredOrders,
    boardOrders,
    orderFilter,
    setOrderFilter,
    orderStatuses,
    cancellationConfirm,
    setCancellationConfirm,
    handleCreateDirectOrder,
    updateOrderStatus,
    handleConfirmCancellation,
    handleRedirectToRecord,
    invoices,
    setInvoices,
    invoiceOrderId,
    setInvoiceOrderId,
    eligibleOrdersForInvoice,
    generateInvoice,
    invoiceDownloadUrl,
    shareInvoice,
    sharingInvoiceId,
    setSharingInvoiceId,
    shareInvoiceToCustomer,
    shareInvoiceViaEmail,
    payingInvoice,
    setPayingInvoice,
    payAmount,
    setPayAmount,
    paymentMethod,
    setPaymentMethod,
    submitPayment,
    updateInvoicePaymentStatus,
    dueReminders,
    handleOpenChatReminder,
  };

  const profileValue: ProfileContextValue = {
    profileForm,
    setProfileForm,
    profilePhotoFile,
    setProfilePhotoFile,
    companyLogoFile,
    setCompanyLogoFile,
    uploadingPhoto,
    uploadingLogo,
    uploadProfilePhoto,
    uploadCompanyLogo,
    saveProfile,
  };

  const notificationValue: NotificationContextValue = {
    notifications,
    unreadNotificationCount,
    markAllNotificationsAsRead,
    clearAllNotifications,
    activeToast,
    setActiveToast,
    handleCloseToast,
    triggerNotificationToast,
    updateNotifications,
  };

  const searchValue: SearchContextValue = {
    searchText,
    setSearchText,
    searchCategory,
    setSearchCategory,
    searchResult,
    runSearch,
  };

  const uiValue: UIContextValue = {
    mobileMenuOpen,
    setMobileMenuOpen,
    showMobileRecords,
    setShowMobileRecords,
    mobileProfileDropdownOpen,
    setMobileProfileDropdownOpen,
    profileDropdownOpen,
    setProfileDropdownOpen,
    zoomedDp,
    setZoomedDp,
    commandOpen,
    setCommandOpen,
    commandQuery,
    setCommandQuery,
    tabs,
    activeTimezone,
    manageUserId,
    setManageUserId,
    manageUser,
  };

  const ctxValue: AppContextValue = {
    ...authValue,
    ...chatValue,
    ...salesValue,
    ...profileValue,
    ...notificationValue,
    ...searchValue,
    ...uiValue,
    error,
    orderView,
    setOrderView,
    dashboard,
    setDashboard,
    adminOverview,
    setAdminOverview,
    selectedBusinessCatalogId,
    authedLoad,
    searchUsers,
  };

  return (
    <AuthContext.Provider value={authValue}>
      <ChatContext.Provider value={chatValue}>
        <SalesContext.Provider value={salesValue}>
          <ProfileContext.Provider value={profileValue}>
            <NotificationContext.Provider value={notificationValue}>
              <SearchContext.Provider value={searchValue}>
                <UIContext.Provider value={uiValue}>
                  <AppContext.Provider value={ctxValue}>
                    {children}
                  </AppContext.Provider>
                </UIContext.Provider>
              </SearchContext.Provider>
            </NotificationContext.Provider>
          </ProfileContext.Provider>
        </SalesContext.Provider>
      </ChatContext.Provider>
    </AuthContext.Provider>
  );
}
