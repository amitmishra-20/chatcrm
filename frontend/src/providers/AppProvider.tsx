"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { apiRequest, apiUrl } from "@/lib/api";
import { AuthContext, type AuthContextValue } from "@/contexts/AuthContext";
import { ChatContext, type ChatContextValue } from "@/contexts/ChatContext";
import { DataContext, type DataContextValue } from "@/contexts/DataContext";
import { ProductsContext, type ProductsContextValue } from "@/contexts/ProductsContext";
import { QuotationsContext, type QuotationsContextValue } from "@/contexts/QuotationsContext";
import { OrdersInvoicesContext, type OrdersInvoicesContextValue } from "@/contexts/OrdersInvoicesContext";
import { ProfileContext, type ProfileContextValue } from "@/contexts/ProfileContext";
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
  pathToTab,
  configureCurrency,
} from "@/lib/helpers";
import { useUIStore } from "@/stores/uiStore";
import { useNotificationStore } from "@/stores/notificationStore";
import type { MainTab, Product, Quotation, QuoteLine, Offer, Invoice, ChatCardProduct, DueReminderItem, Message } from "@/types";
import { useAuth } from "@/hooks/useAuth";
import { useNotificationToasts } from "@/hooks/useNotificationToasts";
import { useChat } from "@/hooks/useChat";
import { useQuotations } from "@/hooks/useQuotations";
import { useProfile } from "@/hooks/useProfile";
import { useSearch } from "@/hooks/useSearch";
import { useAppData, qk, POLL_MS } from "@/hooks/useAppData";
import { useProducts } from "@/hooks/useProducts";
import { useSales } from "@/hooks/useSales";

// Composition root: owns all hook wiring (chat <-> quotations <-> sales are
// mutually dependent, hence the refs). Each domain is exposed through its own
// narrow context; consumers subscribe only to what they use.
//
// ponytail: context values are intentionally not useMemo'd — the handler
// functions returned by the hooks are recreated every render, so memoizing
// here would be a no-op. To get true re-render isolation: wrap handlers in
// useCallback inside each hook first, then memoize these values.
export default function AppProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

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
  // Keep the ref in sync with the real route so toast suppression and
  // auto-read-receipt guards reflect the tab the user is actually viewing.
  useEffect(() => {
    activeTabRef.current = pathToTab[pathname] || (pathname === "/admin" ? "admin" : "chat");
  }, [pathname]);
  const selectedConversationRef = useRef<number | null>(null);
  const authedLoadRef = useRef<() => Promise<void>>(async () => {});

  // Display currency + rates: amounts stored in a document's own currency are
  // converted to the signed-in user's currency only when they differ.
  const ratesQuery = useQuery({
    queryKey: ["exchange-rates"],
    enabled: !!token,
    staleTime: 6 * 60 * 60 * 1000,
    queryFn: () =>
      apiRequest<{ currency_code: string; rate_to_inr: number }[]>(
        "/exchange-rates",
        "GET",
        undefined,
        token,
      ),
  });
  useEffect(() => {
    const rates: Record<string, number> = {};
    for (const rate of ratesQuery.data ?? []) {
      rates[rate.currency_code] = rate.rate_to_inr;
    }
    configureCurrency(currentUser?.currency || "INR", rates);
  }, [ratesQuery.data, currentUser?.currency]);


  const conversationsSidebarOpen = useUIStore((st) => st.conversationsSidebarOpen);
  const setConversationsSidebarOpen = useUIStore((st) => st.setConversationsSidebarOpen);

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
    setMessages,
    socket,
    onlineUsers,
    isOnline,
    isSyncing,
    chatResults,
    setChatResults,
    scrollPositionCache,
    draftsCache,
    messageCache,
    setDraft,
    setScrollPosition,
    searchDebounceRef,
    searchUsers,
    searchChatUsers,
    connectUser,
    handleSendMessage,
    handleSendProductCard,
    handleSendProductCards,
    handleDeleteMessageLocal,
  } = useChat({
    token,
    role,
    currentUser,
    activeTabRef,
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

  useEffect(() => {
    selectedConversationRef.current = selectedConversation;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (selectedConversation) {
        url.searchParams.set("conversation_id", String(selectedConversation));
        const prev = useNotificationStore.getState().activeToast;
        if (prev && (prev.conversation_id === selectedConversation || !prev.conversation_id)) {
          useNotificationStore.getState().setActiveToast(null);
        }
      } else {
        url.searchParams.delete("conversation_id");
      }
      window.history.replaceState(null, "", url.toString());
    }
  }, [selectedConversation]);

  // UI slice lives in uiStore; only the timezone listener stays here.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleTzChange = () => {
      useUIStore.getState().setActiveTimezone(getActiveTimezone());
    };
    window.addEventListener("timezonechange", handleTzChange);
    return () => {
      window.removeEventListener("timezonechange", handleTzChange);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const recalculateHeight = () => {
      const vv = window.visualViewport;
      const height = vv ? vv.height : window.innerHeight;
      const offset = vv ? vv.offsetTop : 0;
      document.documentElement.style.setProperty("--visual-height", `${height}px`);
      document.documentElement.style.setProperty("--visual-offset", `${offset}px`);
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
    messageCache,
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
    setShowAddProductForm,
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
    uploadProductImage,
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
    handleSendMessage,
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
    quoteTax,
    setQuoteTax,
    quoteLines,
    setQuoteLines,
    chatQuoteValidity,
    setChatQuoteValidity,
    chatQuoteDiscount,
    setChatQuoteDiscount,
    chatQuoteShipping,
    setChatQuoteShipping,
    chatQuoteTax,
    setChatQuoteTax,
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
    createDirectOrder,
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    updateInvoicePaymentStatus,
    loadOffers,
    quoteCreateOpen,
    setQuoteCreateOpen,
  } = useQuotations({
    token,
    currentUser,
    selectedConversation,
    products,
    activeProducts,
    profileForm,
    searchUsers,
    authedLoad: () => authedLoadRef.current(),
    notifySuccess,
    notifyWarning,
    notifyError,
    parseError,
    apiRequest,
    apiUrl,
    onQuotationCreated: (chatMessage: any, convId?: number) => {
      const targetConvId = convId ?? selectedConversationRef.current;
      if (targetConvId && selectedConversationRef.current === targetConvId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === chatMessage.id)) return prev;
          return [...prev, chatMessage];
        });
      }
      queryClient.invalidateQueries({ queryKey: qk.conversations });
      if (targetConvId) {
        queryClient.invalidateQueries({ queryKey: qk.messages(targetConvId) });
      }
    },
  });

  // Poller leftovers as queries: open offer-panel negotiations and message
  // refresh only when no live socket exists.
  const offersQuery = useQuery({
    queryKey: [...qk.quotations, openedOfferPanel, "negotiations"],
    enabled: !!token && !!openedOfferPanel,
    refetchInterval: POLL_MS,
    queryFn: () =>
      apiRequest<Offer[]>(`/quotations/${openedOfferPanel}/negotiations`, "GET", undefined, token),
  });
  useEffect(() => {
    if (offersQuery.data && openedOfferPanel) {
      setOffersByQuotation((prev) => ({ ...prev, [openedOfferPanel]: offersQuery.data }));
    }
  }, [offersQuery.data, openedOfferPanel, setOffersByQuotation]);

  const polledMessagesQuery = useQuery({
    queryKey: qk.messages(selectedConversation ?? 0),
    enabled: !!token && !!selectedConversation && !socket,
    refetchInterval: POLL_MS,
    queryFn: () =>
      apiRequest<Message[]>(`/chat/messages/${selectedConversation}`, "GET", undefined, token),
  });
  useEffect(() => {
    if (!socket && selectedConversation && polledMessagesQuery.data) {
      setMessages(polledMessagesQuery.data);
    }
  }, [polledMessagesQuery.data, socket, selectedConversation, setMessages]);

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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        useUIStore.getState().setCommandOpen((prev) => !prev);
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

  const requestQuotationForProduct = async (product: Product | ChatCardProduct | ChatCardProduct[]) => {
    const list = Array.isArray(product) ? product : [product];
    const first = list[0];
    let businessId = selectedBusinessCatalogId;
    if (!businessId && selectedConversation) {
      businessId = selectedConversationMeta?.peer_id || null;
    }
    if (!businessId && first?.business_id) {
      businessId = first.business_id;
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
    const names = list.map((p) => p.name).filter(Boolean).join(", ");
    const text = list.length > 1
      ? `Quotation request for ${list.length} products: ${names} | Qty: 1 each | Please share best offer.`
      : `Quotation request for ${list[0]?.name} (${list[0]?.product_id || list[0]?.id}) | Qty: 1 | Please share best offer.`;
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
      `/admin/users/${Number(useUIStore.getState().manageUserId)}/${action}`,
      "PATCH",
      undefined,
      token,
    );
    await authedLoad();
  };

  const handleRedirectToRecord = (type: "quotation" | "order" | "invoice") => {
    router.push(type === "quotation" ? "/quotations" : type === "order" ? "/orders" : "/invoices");
  };

  if (!authHydrated) {
    return <ShellSkeleton tab={pathToTab[pathname] ?? (pathname === "/admin" ? "admin" : "chat")} />;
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

  const dataValue: DataContextValue = {
    dashboard,
    setDashboard,
    adminOverview,
    setAdminOverview,
    dueReminders,
    handleOpenChatReminder,
    selectedBusinessCatalogId,
    authedLoad,
  };

  const chatValue: ChatContextValue = {
    conversations,
    setConversations,
    selectedConversation,
    setSelectedConversation,
    selectedConversationMeta,
    conversationsSidebarOpen,
    setConversationsSidebarOpen,
    setMessages,
    socket,
    onlineUsers,
    isOnline,
    isSyncing,
    chatLoading,
    chatResults,
    setChatResults,
    searchDebounceRef,
    searchUsers,
    searchChatUsers,
    connectUser,
    handleSendMessage,
    handleSendProductCard,
    handleSendProductCards,
    handleDeleteMessageLocal,
    draftsCache,
    scrollPositionCache,
    setDraft,
    setScrollPosition,
  };

  const productsValue: ProductsContextValue = {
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
    setShowAddProductForm,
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
    uploadProductImage,
    saveProduct,
    startEditProduct,
    deleteProduct,
    updateProductStatus,
    requestQuotationForProduct,
  };

  const quotationsValue: QuotationsContextValue = {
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
    quoteTax,
    setQuoteTax,
    quoteLines,
    setQuoteLines,
    chatQuoteValidity,
    setChatQuoteValidity,
    chatQuoteDiscount,
    setChatQuoteDiscount,
    chatQuoteShipping,
    setChatQuoteShipping,
    chatQuoteTax,
    setChatQuoteTax,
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
    createDirectOrder,
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    loadOffers,
    quotationDownloadUrl,
    shareQuotationViaEmail,
    quoteCreateOpen,
    setQuoteCreateOpen,
  };

  const ordersInvoicesValue: OrdersInvoicesContextValue = {
    orders,
    setOrders,
    filteredOrders,
    boardOrders,
    orderFilter,
    setOrderFilter,
    orderView,
    setOrderView,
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

  const searchValue: SearchContextValue = {
    searchText,
    setSearchText,
    searchCategory,
    setSearchCategory,
    searchResult,
    runSearch,
  };

  const uiValue: UIContextValue = {
    tabs,
    manageUser,
  };

  // ponytail: values intentionally unmemoized — see note at component head.
  return (
    <AuthContext.Provider value={authValue}>
      <DataContext.Provider value={dataValue}>
        <ChatContext.Provider value={chatValue}>
          <ProductsContext.Provider value={productsValue}>
            <QuotationsContext.Provider value={quotationsValue}>
              <OrdersInvoicesContext.Provider value={ordersInvoicesValue}>
                <ProfileContext.Provider value={profileValue}>
                  <SearchContext.Provider value={searchValue}>
                    <UIContext.Provider value={uiValue}>
                      {children}
                    </UIContext.Provider>
                  </SearchContext.Provider>
                </ProfileContext.Provider>
              </OrdersInvoicesContext.Provider>
            </QuotationsContext.Provider>
          </ProductsContext.Provider>
        </ChatContext.Provider>
      </DataContext.Provider>
    </AuthContext.Provider>
  );
}
