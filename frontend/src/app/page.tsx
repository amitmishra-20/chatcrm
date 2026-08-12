"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  ShieldAlert,
} from "@/components/icons";

import { Button } from "@/components/ui/button";
import { apiRequest, apiUrl } from "@/lib/api";

// Import modular subcomponents
import AuthForm from "@/components/features/auth";
import Dashboard from "@/components/features/dashboard";
import { ShellSkeleton } from "@/components/features/shell/ShellSkeleton";
import DashboardShell from "@/components/features/shell/DashboardShell";
import CommandPalette from "@/components/features/shell/CommandPalette";
import ZoomedDpModal from "@/components/features/shell/ZoomedDpModal";
import OrderCancelModal from "@/components/features/shell/OrderCancelModal";
import Chat from "@/components/features/chat";
import QuotationsTab from "@/components/features/quotations";
import OrdersTab from "@/components/features/orders";
import InvoicesTab from "@/components/features/invoices";
import ProductsTab from "@/components/features/products";
import ProfileTab from "@/components/features/profile";
import SearchTab from "@/components/features/search";
import NotificationsTab from "@/components/features/notifications";
import AdminTab from "@/components/features/admin";
import { DueReminderItem } from "@/components/features/dashboard/DuePaymentRemindersMatrix";
import * as db from "@/utils/db";
import { getActiveTimezone } from "@/utils/timezone";
import { subscribeToPushNotifications, initOfflineQueueSyncListener } from "@/lib/push";
import { InAppNotificationToast } from "@/components/features/shell/InAppNotificationToast";

import {
  MainTab,
  Product,
  Quotation,
  QuoteLine,
  Offer,
  Invoice,
  BusinessDashboardData,
  ChartPoint,
  ChatCardProduct,
} from "@/types";
import {
  formatLastMessagePreview,
  parseError,
  notifySuccess,
  notifyError,
  notifyWarning,
  formatCurrency,
  formatStatusLabel,
  statusTone,
  tabsByRole,
} from "@/lib/helpers";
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

export default function Home() {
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
  const [activeTab, setActiveTab] = useState<MainTab>("chat");
  const activeTabRef = useRef<MainTab>("chat");

  const [conversationsSidebarOpen, setConversationsSidebarOpen] = useState(false);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const [error, setError] = useState("");

  const selectedConversationRef = useRef<number | null>(null);
  const authedLoadRef = useRef<() => Promise<void>>(async () => {});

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
    messageCache,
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
    setActiveTab,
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
              setActiveTab("chat");
            }
          }
        };

        navigator.serviceWorker.addEventListener("message", handleSwMessage);
        return () => {
          navigator.serviceWorker.removeEventListener("message", handleSwMessage);
        };
      }
    }
  }, [token, triggerNotificationToast]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const convParam = urlParams.get("conversation_id");
      if (convParam) {
        const convId = parseInt(convParam, 10);
        if (!isNaN(convId) && convId > 0) {
          setSelectedConversation(convId);
        }
      }
    }
  }, []);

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
  }, [selectedConversation]);

  // Protection: redirect non-admin users away from admin tab (adjust during render)
  const [prevAuthTabKey, setPrevAuthTabKey] = useState("");
  const authTabKey = `${role}:${currentUser?.id ?? "none"}:${activeTab}`;
  const isAdmin = role === "admin" || currentUser?.role === "admin";
  if (authTabKey !== prevAuthTabKey) {
    setPrevAuthTabKey(authTabKey);
    if (activeTab === "admin" && !isAdmin) {
      setActiveTab("overview");
    }
  }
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

  const [orderStatusMap, setOrderStatusMap] = useState<Record<number, string>>(
    {},
  );

  const [invoicePaidDraft] = useState<Record<number, number>>({});
  const [manageUserId, setManageUserId] = useState("");

  // Mobile Back Gesture & Browser History Navigation Handler
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePopState = (e: PopStateEvent) => {
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
        return;
      }
      if (selectedConversation) {
        setSelectedConversation(null);
        return;
      }
      if (activeTab === "chat") {
        setActiveTab("overview");
        return;
      }
      if (e.state?.tab) {
        const targetTab = e.state.tab;
        const isAdmin = role === "admin" || currentUser?.role === "admin";
        if (targetTab === "admin" && !isAdmin) {
          setActiveTab("overview");
        } else {
          setActiveTab(targetTab);
        }
      } else {
        setActiveTab("overview");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [mobileMenuOpen, selectedConversation, activeTab, role, currentUser]);

  // Dynamic height recalculation helper to completely anchor inputs and clear system offsets
  useEffect(() => {
    if (typeof window === "undefined") return;

    const recalculateHeight = () => {
      const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      document.documentElement.style.setProperty("--visual-height", `${height}px`);
      
      const mainEl = document.querySelector("main");
      if (mainEl && window.visualViewport && activeTab === "chat") {
        mainEl.style.height = `${window.visualViewport.height}px`;
        const offset = window.visualViewport.offsetTop;
        mainEl.style.transform = `translateY(${offset}px)`;
      }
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
  }, [activeTab, selectedConversation]);

  // Toggle .chat-active-mode classes on html/body when activeTab is chat
  useEffect(() => {
    if (typeof window === "undefined") return;
    
    if (activeTab === "chat") {
      document.documentElement.classList.add("chat-active-mode");
      document.body.classList.add("chat-active-mode");
      
      // Force trigger recalculateHeight once layout is ready
      const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      document.documentElement.style.setProperty("--visual-height", `${height}px`);
      const mainEl = document.querySelector("main");
      if (mainEl && window.visualViewport) {
        mainEl.style.height = `${window.visualViewport.height}px`;
        mainEl.style.transform = `translateY(${window.visualViewport.offsetTop}px)`;
      }
    } else {
      document.documentElement.classList.remove("chat-active-mode");
      document.body.classList.remove("chat-active-mode");
      
      const mainEl = document.querySelector("main");
      if (mainEl) {
        mainEl.style.height = "";
        mainEl.style.transform = "";
      }
    }
    
    return () => {
      document.documentElement.classList.remove("chat-active-mode");
      document.body.classList.remove("chat-active-mode");
    };
  }, [activeTab]);

  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");

  // Native Browser Notification helper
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

  interface AppHistoryState {
    tab: string;
    selectedConversation: number | null;
    mobileMenuOpen: boolean;
    showMobileRecords: boolean;
    zoomedDp: { url: string; name: string } | null;
    commandOpen: boolean;
    payingInvoice: Invoice | null;
    showAddProductForm: boolean;
    editingProduct: Product | null;
  }

  const isHandlingPopState = useRef(false);

  const getCurrentState = (): AppHistoryState => ({
    tab: activeTab,
    selectedConversation,
    mobileMenuOpen,
    showMobileRecords,
    zoomedDp,
    commandOpen,
    payingInvoice,
    showAddProductForm,
    editingProduct,
  });

  const closeOverlay = <T,>(
    _stateKey: keyof AppHistoryState,
    setter: Dispatch<SetStateAction<T>>,
    closeValue?: unknown,
  ) => {
    setter((typeof closeValue === "undefined" ? false : closeValue) as T);
  };

  // On mount: replace state with initial
  useEffect(() => {
    if (typeof window === "undefined") return;
    const initialState = getCurrentState();
    window.history.replaceState(initialState, "");
  }, []);

  // Listen to popstate
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as AppHistoryState | null;
      if (!state) return;

      isHandlingPopState.current = true;

      setActiveTab(state.tab as MainTab);
      setSelectedConversation(state.selectedConversation);
      setMobileMenuOpen(state.mobileMenuOpen);
      setShowMobileRecords(state.showMobileRecords);
      setZoomedDp(state.zoomedDp);
      setCommandOpen(state.commandOpen);
      setPayingInvoice(state.payingInvoice);
      setShowAddProductForm(state.showAddProductForm);
      setEditingProduct(state.editingProduct);

      setTimeout(() => {
        isHandlingPopState.current = false;
      }, 50);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Push state on state changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isHandlingPopState.current) return;

    const newState = getCurrentState();
    const currentState = window.history.state as AppHistoryState | null;

    const isIdentical = currentState &&
      currentState.tab === newState.tab &&
      currentState.selectedConversation === newState.selectedConversation &&
      currentState.mobileMenuOpen === newState.mobileMenuOpen &&
      currentState.showMobileRecords === newState.showMobileRecords &&
      JSON.stringify(currentState.zoomedDp) === JSON.stringify(newState.zoomedDp) &&
      currentState.commandOpen === newState.commandOpen &&
      JSON.stringify(currentState.payingInvoice) === JSON.stringify(newState.payingInvoice) &&
      currentState.showAddProductForm === newState.showAddProductForm &&
      JSON.stringify(currentState.editingProduct) === JSON.stringify(newState.editingProduct);

    if (!isIdentical) {
      window.history.pushState(newState, "");
    }
  }, [
    activeTab,
    selectedConversation,
    mobileMenuOpen,
    showMobileRecords,
    zoomedDp,
    commandOpen,
    payingInvoice,
    showAddProductForm,
    editingProduct,
  ]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );

  const handleClosePayingInvoice = (
    stateKey: string,
    setter: Dispatch<SetStateAction<Invoice | null>>,
    closeValue?: unknown,
  ) => closeOverlay(stateKey as keyof AppHistoryState, setter, closeValue);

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
    setActiveTab,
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
    invoicePaidDraft,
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

    // Sort by last_message_time descending (newest message first)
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

  const commandItems = useMemo(
    () => tabs.filter((t) => t.includes(commandQuery.toLowerCase())),
    [tabs, commandQuery],
  );

  useEffect(() => {
    // Prompt browser notification permission
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, []);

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
    setActiveTab("chat");
    notifySuccess("Quotation request sent to business partner");
    await authedLoad();
  };

  const handleOpenChatReminder = async (
    customer: DueReminderItem,
    reminderMessage: string
  ) => {
    let convId = customer.conversation_id;

    if (!convId) {
      try {
        const created = await apiRequest<{ conversation_id: number }>(
          "/chat/conversations/create",
          "POST",
          { peer_id: customer.peer_id },
          token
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
      setActiveTab("chat");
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

  // Auth Screen Form
  if (!token) {
    return (
      <AuthForm
        onLoginSuccess={handleLoginSuccess}
        onRegisterSuccess={handleRegisterSuccess}
        apiRequest={apiRequest}
      />
    );
  }

  const totalRevenue =
    role === "business"
      ? Number(dashboard?.total_sales || 0)
      : orders.reduce((sum, item) => sum + Number(item.total_amount || 0), 0);

  const newQuotations = quotations.filter((quotation) => {
    if (!quotation.created_at) return false;
    const created = new Date(quotation.created_at);
    const now = new Date();
    return (
      created.getMonth() === now.getMonth() &&
      created.getFullYear() === now.getFullYear()
    );
  }).length;

  const completedOrders = orders.filter((order) => {
    const s = String(order.status || "").toLowerCase();
    return s.includes("deliver") || s.includes("complete");
  }).length;

  const unpaidInvoices = invoices.filter(
    (invoice) => String(invoice.payment_status || "").toLowerCase() !== "paid",
  );

  const unpaidAmount = unpaidInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.grand_total || 0),
    0,
  );

  const revenueSeries = (dashboard?.charts?.monthly_sales || []).map(
    (entry: ChartPoint) => ({
      label: String(entry.month || "").slice(-2),
      value: Number(entry.value || 0),
    }),
  );

  const funnelStats = (() => {
    const negotiation = quotations.filter((q) =>
      q.status.includes("negoti"),
    ).length;
    const orderCount = orders.length;
    const invoiceCount = invoices.length;
    const paidCount = invoices.filter(
      (invoice) =>
        String(invoice.payment_status || "").toLowerCase() === "paid",
    ).length;
    return [
      { label: "Quotations", value: quotations.length, color: "bg-[hsl(var(--primary)/0.15)]" },
      { label: "Negotiation", value: negotiation, color: "bg-[hsl(var(--warning)/0.2)]" },
      { label: "Orders", value: orderCount, color: "bg-[hsl(var(--success)/0.2)]" },
      { label: "Invoices", value: invoiceCount, color: "bg-[hsl(var(--primary)/0.25)]" },
      { label: "Paid", value: paidCount, color: "bg-[hsl(var(--success)/0.35)]" },
    ];
  })();

  const topProductRows = (dashboard?.charts?.top_products || []).slice(0, 5);

  const isAdminUser = role === "admin" || currentUser?.role === "admin";

  return (
    <>
      <DashboardShell
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        tabs={tabs}
        currentUser={currentUser}
        role={role}
        unreadNotificationCount={unreadNotificationCount}
        unreadNotifications={notifications.filter((n) => !n.is_read).length}
        conversationsCount={conversations.length}
        quotationsCount={quotations.length}
        ordersCount={orders.length}
        mobileMenuOpen={mobileMenuOpen}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onCloseMobileMenu={() => closeOverlay("mobileMenuOpen", setMobileMenuOpen)}
        mobileProfileDropdownOpen={mobileProfileDropdownOpen}
        setMobileProfileDropdownOpen={setMobileProfileDropdownOpen}
        profileDropdownOpen={profileDropdownOpen}
        setProfileDropdownOpen={setProfileDropdownOpen}
        signOut={signOut}
      >
          {/* Render layout view targeting active tab */}
          {activeTab === "overview" && (
            <Dashboard
              role={role}
              currentUser={currentUser}
              conversations={conversations}
              quotations={quotations}
              orders={orders}
              invoices={invoices}
              products={products}
              notifications={notifications}
              dueReminders={dueReminders}
              dashboard={dashboard}
              formatCurrency={formatCurrency}
              formatStatusLabel={formatStatusLabel}
              statusTone={statusTone}
              invoiceDownloadUrl={invoiceDownloadUrl}
              shareInvoice={shareInvoice}
              setActiveTab={setActiveTab}
              setSearchText={setSearchText}
              runSearch={runSearch}
              setSelectedConversation={setSelectedConversation}
              handleOpenChatReminder={handleOpenChatReminder}
            />
          )}

          {activeTab === "chat" && (
            <Chat
              token={token}
              role={role}
              currentUser={currentUser}
              selectedConversation={selectedConversation}
              conversations={conversations}
              messages={messages}
              socket={socket}
              apiRequest={apiRequest}
              onSendMessage={handleSendMessage}
              onDeleteMessageLocal={handleDeleteMessageLocal}
              onlineUsers={onlineUsers}
              quotations={quotations}
              offersByQuotation={offersByQuotation}
              onRespondQuotation={respondQuotation}
              onPlaceCounterOffer={placeCounterOffer}
              onFinalizeOffer={finalizeOffer}
              onConfirmOrder={confirmOrderFromQuotation}
              onRequestQuotation={requestQuotationForProduct}
              formatCurrency={formatCurrency}
              statusTone={statusTone}
              quotationDownloadUrl={quotationDownloadUrl}
              invoiceDownloadUrl={invoiceDownloadUrl}
              onRedirectToRecord={handleRedirectToRecord}
              activeTimezone={activeTimezone}
              chatLoading={chatLoading}
              isOnline={isOnline}
              isSyncing={isSyncing}
              draftsCache={draftsCache}
              scrollPositionCache={scrollPositionCache}
              onDraftChange={(convId, text) => {
                setDraft(convId, text);
                db.saveOfflineMeta(`draft_${convId}`, text).catch(() => {});
              }}
              onScrollPositionChange={(convId, scrollTop) => {
                setScrollPosition(convId, scrollTop);
                db.saveOfflineMeta(`scroll_${convId}`, scrollTop).catch(() => {});
              }}
              selectedConversationMeta={selectedConversationMeta}
              conversationsSidebarOpen={conversationsSidebarOpen}
              setConversationsSidebarOpen={setConversationsSidebarOpen}
              showMobileRecords={showMobileRecords}
              setShowMobileRecords={setShowMobileRecords}
              mobileProfileDropdownOpen={mobileProfileDropdownOpen}
              setMobileProfileDropdownOpen={setMobileProfileDropdownOpen}
              unreadNotificationCount={unreadNotificationCount}
              setMobileMenuOpen={setMobileMenuOpen}
              setActiveTab={setActiveTab}
              setSelectedConversation={setSelectedConversation}
              setZoomedDp={setZoomedDp}
              signOut={signOut}
              onCloseConversation={() => {
                closeOverlay("selectedConversation", setSelectedConversation, null);
                setShowMobileRecords(false);
              }}
              onCloseRecordsDrawer={() => closeOverlay("showMobileRecords", setShowMobileRecords)}
              chatListQuery={chatListQuery}
              setChatListQuery={setChatListQuery}
              chatQuery={chatQuery}
              setChatQuery={setChatQuery}
              chatResults={chatResults}
              setChatResults={setChatResults}
              searchDebounceRef={searchDebounceRef}
              searchChatUsers={searchChatUsers}
              connectUser={connectUser}
              visibleConversations={visibleConversations}
              formatLastMessagePreview={formatLastMessagePreview}
              handleSendProductCard={handleSendProductCard}
              saveChatQuotation={saveChatQuotation}
              handleCreateDirectOrder={handleCreateDirectOrder}
              orders={orders}
              invoices={invoices}
              products={products}
              peerProducts={peerProducts}
              chatQuoteValidity={chatQuoteValidity}
              setChatQuoteValidity={setChatQuoteValidity}
              chatQuoteDiscount={chatQuoteDiscount}
              setChatQuoteDiscount={setChatQuoteDiscount}
              chatQuoteShipping={chatQuoteShipping}
              setChatQuoteShipping={setChatQuoteShipping}
              chatQuoteLines={chatQuoteLines}
              setChatQuoteLines={setChatQuoteLines}
              onViewQuotation={(q) => {
                setSelectedConversation(null); // Deselect chat to view details
                setActiveTab("quotations");
              }}
              onViewOrder={(o) => {
                setSelectedConversation(null);
                setActiveTab("orders");
              }}
              onViewInvoice={(i) => {
                setSelectedConversation(null);
                setActiveTab("invoices");
              }}
            />
          )}

          {activeTab === "profile" && (
            <ProfileTab
              profileForm={profileForm}
              setProfileForm={setProfileForm}
              role={role}
              uploadProfilePhoto={uploadProfilePhoto}
              uploadCompanyLogo={uploadCompanyLogo}
              uploadingPhoto={uploadingPhoto}
              uploadingLogo={uploadingLogo}
              profilePhotoFile={profilePhotoFile}
              setProfilePhotoFile={setProfilePhotoFile}
              companyLogoFile={companyLogoFile}
              setCompanyLogoFile={setCompanyLogoFile}
              saveProfile={saveProfile}
              apiUrl={apiUrl}
            />
          )}

          {activeTab === "products" && (
            <div className="animate-enter w-full h-full">
              <ProductsTab
                role={role}
                products={products}
                filteredProducts={filteredProducts}
                pagedProducts={pagedProducts}
                productSearchText={productSearchText}
                setProductSearchText={setProductSearchText}
                productCategoryFilter={productCategoryFilter}
                setProductCategoryFilter={setProductCategoryFilter}
                productCategories={productCategories}
                productStatusFilter={productStatusFilter}
                setProductStatusFilter={setProductStatusFilter}
                productStockFilter={productStockFilter}
                setProductStockFilter={setProductStockFilter}
                productPage={productPage}
                setProductPage={setProductPage}
                productPageCount={productPageCount}
                productPageSize={productPageSize}
                showAddProductForm={showAddProductForm}
                toggleAddProductForm={toggleAddProductForm}
                editingProduct={editingProduct}
                productForm={productForm}
                setProductForm={setProductForm}
                productImageFile={productImageFile}
                setProductImageFile={setProductImageFile}
                uploadingProductImage={uploadingProductImage}
                saveProduct={saveProduct}
                startEditProduct={startEditProduct}
                updateProductStatus={updateProductStatus}
                deleteProduct={deleteProduct}
                requestQuotationForProduct={requestQuotationForProduct}
                formatCurrency={formatCurrency}
                statusTone={statusTone}
                apiUrl={apiUrl}
                onBulkUploadSuccess={authedLoad}
                token={token}
                notifySuccess={notifySuccess}
                notifyError={notifyError}
              />
            </div>
          )}

          {activeTab === "quotations" && (
            <div className="animate-enter w-full h-full">
              <QuotationsTab
                role={role}
                quotationFilter={quotationFilter}
                setQuotationFilter={setQuotationFilter}
                quoteCustomerQuery={quoteCustomerQuery}
                setQuoteCustomerQuery={setQuoteCustomerQuery}
                searchQuotationCustomers={searchQuotationCustomers}
                selectedQuoteCustomer={selectedQuoteCustomer}
                setSelectedQuoteCustomer={setSelectedQuoteCustomer}
                quoteCustomerResults={quoteCustomerResults}
                setQuoteCustomerResults={setQuoteCustomerResults}
                quoteDiscount={quoteDiscount}
                setQuoteDiscount={setQuoteDiscount}
                quoteShipping={quoteShipping}
                setQuoteShipping={setQuoteShipping}
                quoteValidity={quoteValidity}
                setQuoteValidity={setQuoteValidity}
                quoteLines={quoteLines}
                setQuoteLines={setQuoteLines}
                activeProducts={products.filter((p) => p.status === "active")}
                formatCurrency={formatCurrency}
                updateLine={updateLine}
                removeLine={removeLine}
                addLine={addLine}
                saveQuotation={saveQuotation}
                filteredQuotations={filteredQuotations}
                statusTone={statusTone}
                openedOfferPanel={openedOfferPanel}
                setOpenedOfferPanel={setOpenedOfferPanel}
                loadOffers={loadOffers}
                offersByQuotation={offersByQuotation}
                currentUser={currentUser}
                finalizeOffer={finalizeOffer}
                offerAmount={offerAmount}
                setOfferAmount={setOfferAmount}
                offerComment={offerComment}
                setOfferComment={setOfferComment}
                placeCounterOffer={placeCounterOffer}
                deliveryAddressByQuotation={deliveryAddressByQuotation}
                setDeliveryAddressByQuotation={setDeliveryAddressByQuotation}
                confirmOrderFromQuotation={confirmOrderFromQuotation}
                quoteCreationMode={quoteCreationMode}
                setQuoteCreationMode={setQuoteCreationMode}
                quoteExtName={quoteExtName}
                setQuoteExtName={setQuoteExtName}
                quoteExtMobile={quoteExtMobile}
                setQuoteExtMobile={setQuoteExtMobile}
                quotationDownloadUrl={quotationDownloadUrl}
                shareQuotationViaEmail={shareQuotationViaEmail}
              />
            </div>
          )}

          {activeTab === "orders" && (
            <div className="animate-enter w-full h-full">
              <OrdersTab
                role={role}
                currentUser={currentUser}
                orderFilter={orderFilter}
                setOrderFilter={setOrderFilter}
                orderView={orderView}
                setOrderView={setOrderView}
                filteredOrders={filteredOrders}
                formatCurrency={formatCurrency}
                statusTone={statusTone}
                updateOrderStatus={updateOrderStatus}
                orderStatuses={orderStatuses}
                boardOrders={boardOrders}
              />
            </div>
          )}

          {activeTab === "invoices" && (
            <div className="animate-enter w-full h-full">
              <InvoicesTab
                role={role}
                invoices={invoices}
                orders={orders}
                invoiceOrderId={invoiceOrderId}
                setInvoiceOrderId={setInvoiceOrderId}
                eligibleOrdersForInvoice={eligibleOrdersForInvoice}
                formatCurrency={formatCurrency}
                generateInvoice={generateInvoice}
                invoiceDownloadUrl={invoiceDownloadUrl}
                shareInvoice={shareInvoice}
                sharingInvoiceId={sharingInvoiceId}
                shareInvoiceToCustomer={shareInvoiceToCustomer}
                updateInvoicePaymentStatus={updateInvoicePaymentStatus}
                payingInvoice={payingInvoice}
                setPayingInvoice={(val) => {
                  if (val === null) {
                    closeOverlay("payingInvoice", setPayingInvoice, null);
                  } else {
                    setPayingInvoice(val);
                  }
                }}
                payAmount={payAmount}
                setPayAmount={setPayAmount}
                paymentMethod={paymentMethod}
                setPaymentMethod={setPaymentMethod}
                payInvoiceLocal={submitPayment}
                statusTone={statusTone}
                shareInvoiceViaEmail={shareInvoiceViaEmail}
              />
            </div>
          )}

          {activeTab === "notifications" && (
            <NotificationsTab
              notifications={notifications}
              unreadNotificationCount={unreadNotificationCount}
              markAllNotificationsAsRead={markAllNotificationsAsRead}
              clearAllNotifications={clearAllNotifications}
            />
          )}

          {activeTab === "search" && (
            <SearchTab
              searchText={searchText}
              setSearchText={setSearchText}
              runSearch={runSearch}
              searchResult={searchResult}
              searchCategory={searchCategory}
              setSearchCategory={setSearchCategory}
              connectUser={connectUser}
              role={role}
              formatCurrency={formatCurrency}
              statusTone={statusTone}
              invoiceDownloadUrl={invoiceDownloadUrl}
            />
          )}

          {activeTab === "admin" && (
            isAdminUser ? (
              <AdminTab
                adminOverview={adminOverview}
                manageUserId={manageUserId}
                setManageUserId={setManageUserId}
                manageUser={manageUser}
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center bg-white rounded-[14px] border border-border m-4">
                <ShieldAlert className="h-10 w-10 text-[hsl(var(--destructive))] mb-2" />
                <h3 className="text-base font-bold text-foreground">Access Restricted</h3>
                <p className="text-xs text-muted-foreground mt-1">Admin privileges required to view this section.</p>
                <Button className="mt-3 bg-primary text-white font-bold text-xs rounded-xl cursor-pointer" onClick={() => setActiveTab("overview")}>
                  Return to Dashboard
                </Button>
              </div>
            )
          )}
    </DashboardShell>

      {/* Premium DP Lightbox/Zoom Modal */}
      <ZoomedDpModal
        dp={zoomedDp}
        onClose={() => closeOverlay("zoomedDp", setZoomedDp, null)}
      />

      {/* Command Palette navigation modal */}
      <CommandPalette
        open={commandOpen}
        query={commandQuery}
        onQueryChange={setCommandQuery}
        items={commandItems}
        onSelect={(item) => {
          setActiveTab(item);
          setCommandOpen(false);
          setCommandQuery("");
        }}
        onClose={() => closeOverlay("commandOpen", setCommandOpen)}
      />

      {/* UI Confirmation Modal for Order Cancellation */}
      <OrderCancelModal
        open={!!cancellationConfirm}
        onClose={() => {
          setCancellationConfirm(null);
          setOrders((prev) => [...prev]);
        }}
        onConfirm={handleConfirmCancellation}
      />
      <InAppNotificationToast
        notification={activeToast}
        onOpenConversation={(convId) => {
          setSelectedConversation(convId);
          setActiveTab("chat");
        }}
        onClose={handleCloseToast}
      />
    </>
  );
}
