"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  Bell,
  Boxes,
  CircleAlert,
  CircleDollarSign,
  CreditCard,
  Ellipsis,
  Eye,
  EyeOff,
  FileText,
  Info,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  MessageSquare,
  PackagePlus,
  Paperclip,
  Pencil,
  SearchCheck,
  Search,
  Share2,
  Send,
  ShieldAlert,
  ShoppingCart,
  Trash2,
  UserCircle,
  Users,
  X,
  Menu,
  ChevronLeft,
  ChevronRight,
  LogOut,
  User,
  Settings,
} from "lucide-react";
import { toast } from "sonner";

import { Badge as UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

// Import modular subcomponents
import AuthForm from "@/components/AuthForm";
import CustomerDashboard from "@/components/CustomerDashboard";
import BusinessDashboard from "@/components/BusinessDashboard";
import ChatHub from "@/components/ChatHub";
import ChatDrawer from "@/components/ChatDrawer";
import QuotationsTab from "@/components/QuotationsTab";
import OrdersTab from "@/components/OrdersTab";
import InvoicesTab from "@/components/InvoicesTab";
import ProductsTab from "@/components/ProductsTab";
import ProfileTab from "@/components/ProfileTab";
import SearchTab from "@/components/SearchTab";
import NotificationsTab from "@/components/NotificationsTab";
import AdminTab from "@/components/AdminTab";
import DuePaymentRemindersMatrix, { DueReminderItem } from "@/components/DuePaymentRemindersMatrix";
import * as db from "@/utils/db";
import { getActiveTimezone, formatToLocaleTimeString } from "@/utils/timezone";
import {
  subscribeToPushNotifications,
  initOfflineQueueSyncListener,
  checkPushSubscriptionState,
} from "@/lib/push";
import {
  InAppNotificationToast,
  ToastNotificationItem,
} from "@/components/InAppNotificationToast";

type Role = "customer" | "business" | "admin";
type MainTab =
  | "overview"
  | "chat"
  | "profile"
  | "quotations"
  | "orders"
  | "invoices"
  | "notifications"
  | "search"
  | "products"
  | "admin";

type User = {
  id: number;
  user_id: string;
  first_name: string;
  last_name: string;
  mobile_number?: string;
  email: string;
  role: Role;
  business_name?: string;
  gst_number?: string;
  default_address?: string;
  profile_photo_url?: string;
  company_logo_url?: string;
  owner_name?: string;
  business_address?: string;
  contact_details?: string;
  bank_details?: string;
};

type Product = {
  id: number;
  product_id: string;
  name: string;
  category: string;
  sku_code?: string;
  image_url?: string;
  unit_price: number;
  tax_percentage: number;
  available_quantity: number;
  status: string;
};

type Quotation = {
  id: number;
  quotation_number: string;
  customer_id: number;
  business_id: number;
  status: string;
  total_value: number;
  validity_date: string;
  created_at?: string;
  discount?: number;
  gst?: number;
  shipping_charges?: number;
  grand_total?: number;
  customer_details?: {
    name?: string;
    email?: string;
    mobile_number?: string;
    gst_number?: string;
    default_address?: string;
  };
  business_details?: {
    name?: string;
    owner_name?: string;
    email?: string;
    mobile_number?: string;
    address?: string;
    gst_number?: string;
  };
  items: Array<{
    id: number;
    product_id: number;
    product_name: string;
    product_code: string;
    product_image?: string;
    quantity: number;
    unit_price: number;
    discount?: number;
    gst?: number;
    subtotal: number;
  }>;
};

type QuoteLine = {
  productId: string;
  quantity: number;
};

type Offer = {
  id: number;
  quotation_id: number;
  sender_id: number;
  sender_role: string;
  sender_name: string;
  proposed_amount: number;
  comment?: string;
  created_at: string;
};

type Conversation = {
  conversation_id: number;
  peer_id: number;
  peer_name: string;
  peer_role: string;
  peer_user_id?: string;
  peer_email?: string;
  peer_business_name?: string;
  peer_profile_photo_url?: string | null;
  last_message_time?: string;
  last_message_content?: string;
  last_message_sender_id?: number | null;
  unread_count?: number;
};

type ChatSearchUser = {
  id: number;
  user_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: string;
  business_name?: string;
  profile_photo_url?: string | null;
};

const formatLastMessagePreview = (content?: string): string => {
  if (!content) return "No messages yet";
  const trimmed = content.trim();
  if (trimmed === "__typing__" || trimmed === "__stop_typing__" || trimmed.startsWith("__seen__:") || trimmed.startsWith("__delete__:") || trimmed.startsWith("__reaction__:")) {
    return "";
  }
  const result = (() => {
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        const type = parsed.type || "";

        // 1. Quotation
        if (parsed.quotation_number || type === "quotation" || type === "quotation_update") {
          return `📋 Quotation: ${parsed.quotation_number || "Draft"}`;
        }
        // 2. Invoice
        if (parsed.invoice_number || type === "invoice") {
          return `🧾 Invoice${parsed.invoice_number ? `: ${parsed.invoice_number}` : ""}`;
        }
        // 3. Order
        if (parsed.order_id || type === "order") {
          return `🛒 Order: ${parsed.order_number || parsed.order_id || ""}`;
        }
        // 4. Product Card
        if (parsed.product_id || parsed.name || type === "product") {
          return `🛍️ Product: ${parsed.name || "Shared Item"}`;
        }
        // 5. Image
        if (type === "image") {
          return "📷 Photo";
        }
        // 6. Video
        if (type === "video") {
          return "🎥 Video";
        }
        // 7. Audio / Voice Note
        if (type === "voice" || type === "audio") {
          return "🎤 Voice message";
        }
        // 8. Document / PDF
        if (type === "pdf" || type === "document" || type === "file") {
          return "📄 Document";
        }
        // 9. Sticker / Emoji
        if (type === "sticker") {
          return `${parsed.sticker || parsed.content || "😊"} Sticker`;
        }
        // 10. Text / Content Fallback
        if (type === "text") {
          return parsed.content || parsed.text || "";
        }

        // Check key properties as fallbacks
        if (parsed.content) return parsed.content;
        if (parsed.text) return parsed.text;
        
        return "Shared attachment";
      } catch {
        return "Shared attachment";
      }
    }
    return content;
  })();

  return result.length > 50 ? result.substring(0, 47) + "..." : result;
};


const tabsByRole: Record<string, MainTab[]> = {
  customer: [
    "overview", // Added Overview to Customer tabs
    "chat",
    "profile",
    "quotations",
    "orders",
    "invoices",
    "search",
  ],
  business: [
    "overview",
    "chat",
    "profile",
    "products",
    "quotations",
    "orders",
    "invoices",
    "search",
  ],
  admin: ["overview", "orders", "invoices", "search", "admin"],
  super_admin: ["overview", "orders", "invoices", "search", "admin"],
};

function parseError(err: unknown): string {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (!(err instanceof Error)) return "Request failed";
  try {
    const parsed = JSON.parse(err.message);
    if (parsed?.detail) {
      if (typeof parsed.detail === "string") return parsed.detail;
      if (Array.isArray(parsed.detail)) {
        return parsed.detail.map((d: any) => d.msg || d.message || JSON.stringify(d)).join(", ");
      }
      return JSON.stringify(parsed.detail);
    }
  } catch {
    // No-op
  }
  return err.message || "Request failed";
}

function notifySuccess(message: string) {
  toast.success(message, { icon: <Bell className="h-4 w-4" /> });
}

function notifyError(message: string) {
  toast.error(message, { icon: <CircleAlert className="h-4 w-4" /> });
}

function notifyWarning(message: string) {
  toast.warning(message, { icon: <CircleAlert className="h-4 w-4" /> });
}

function notifyInfo(message: string) {
  toast.info(message, { icon: <Info className="h-4 w-4" /> });
}

function notifyLoading(message: string) {
  return toast.loading(message, {
    icon: <Loader2 className="h-4 w-4 animate-spin" />,
  });
}

function shellTitle(tab: MainTab): string {
  if (tab === "overview") return "Command Center";
  if (tab === "chat") return "Live Chat Hub";
  if (tab === "profile") return "Profile Vault";
  if (tab === "quotations") return "Quotation Studio";
  if (tab === "orders") return "Orders Control";
  if (tab === "invoices") return "Invoice Room";
  if (tab === "notifications") return "Notification Stream";
  if (tab === "search") return "Global Search";
  if (tab === "products") return "Catalog Lab";
  if (tab === "admin") return "Admin Sphere";
  return "Command Center";
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatStatusLabel(value: string): string {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusTone(
  status: string,
): "success" | "warning" | "danger" | "secondary" {
  const lowered = status.toLowerCase();
  if (
    lowered.includes("cancel") ||
    lowered.includes("reject") ||
    lowered.includes("fail")
  )
    return "danger";
  if (
    lowered.includes("negoti") ||
    lowered.includes("pending") ||
    lowered.includes("process")
  )
    return "warning";
  if (
    lowered.includes("confirm") ||
    lowered.includes("accept") ||
    lowered.includes("deliver") ||
    lowered.includes("paid") ||
    lowered.includes("active")
  )
    return "success";
  return "secondary";
}

export default function Home() {
  const [authHydrated, setAuthHydrated] = useState(false);
  const [token, setToken] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>("chat");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const activeTabRef = useRef<MainTab>("chat");

  const messageCache = useRef<Record<number, any[]>>({});
  const scrollPositionCache = useRef<Record<number, number>>({});
  const draftsCache = useRef<Record<number, string>>({});
  const activeRequestConvId = useRef<number | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [conversationsSidebarOpen, setConversationsSidebarOpen] = useState(false);

  const preloadMessages = (convList: Conversation[]) => {
    if (!token) return;
    convList.forEach((c) => {
      if (messageCache.current[c.conversation_id]) return;
      apiRequest<any[]>(
        `/chat/messages/${c.conversation_id}`,
        "GET",
        undefined,
        token,
      )
        .then((data) => {
          messageCache.current[c.conversation_id] = data;
          db.saveOfflineMessages(data, c.conversation_id, token).catch(() => {});
        })
        .catch(() => { });
    });
  };
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const [error, setError] = useState("");

  const notifiedIdsRef = useRef<Set<number>>(new Set());
  const dismissedToastIdsRef = useRef<Set<string>>(new Set());
  const shownToastKeysRef = useRef<Set<string>>(new Set());
  const selectedConversationRef = useRef<number | null>(null);

  const [activeToast, setActiveToast] = useState<ToastNotificationItem | null>(null);

  const handleCloseToast = useCallback(() => {
    setActiveToast((prev) => {
      if (prev) {
        dismissedToastIdsRef.current.add(String(prev.id));
        const key = `${prev.conversation_id}_${prev.id}_${prev.message_preview}`;
        shownToastKeysRef.current.add(key);
      }
      return null;
    });
  }, []);

  const triggerNotificationToast = useCallback((item: ToastNotificationItem) => {
    const toastId = String(item.id);
    const toastKey = `${item.conversation_id}_${item.id}_${item.message_preview}`;
    const currentConvId = selectedConversationRef.current;

    if (
      currentConvId &&
      Number(item.conversation_id) === Number(currentConvId) &&
      activeTabRef.current === "chat" &&
      !document.hidden
    ) {
      return;
    }

    if (
      dismissedToastIdsRef.current.has(toastId) ||
      shownToastKeysRef.current.has(toastKey)
    ) {
      return;
    }

    shownToastKeysRef.current.add(toastKey);
    setActiveToast(item);
  }, []);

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
          setActiveTab("chat");
        }
      }
    }
  }, []);

  const [products, setProducts] = useState<Product[]>([]);
  const [peerProducts, setPeerProducts] = useState<Product[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);

  const [cancellationConfirm, setCancellationConfirm] = useState<{
    orderId: number;
    status: string;
  } | null>(null);
  const updateNotifications = (latest: any[]) => {
    if (notifiedIdsRef.current.size > 0) {
      latest.forEach((n) => {
        if (!notifiedIdsRef.current.has(n.id)) {
          const isCurrentRoom = selectedConversation && n.conversation_id && Number(n.conversation_id) === Number(selectedConversation);
          if (!n.is_read && !isCurrentRoom) {
            triggerNotificationToast({
              id: String(n.id),
              conversation_id: n.conversation_id || 0,
              sender_name: n.title || "New Notification",
              message_preview: n.message || "You have a new update.",
              timestamp: n.created_at || new Date().toISOString(),
            });
          }
        }
      });
    }
    const newSet = new Set<number>();
    latest.forEach((n) => newSet.add(n.id));
    notifiedIdsRef.current = newSet;
    setNotifications(latest);
  };
  const [dashboard, setDashboard] = useState<any>({});
  const [dueReminders, setDueReminders] = useState<DueReminderItem[]>([]);
  const [searchResult, setSearchResult] = useState<any>(null);
  const [adminOverview, setAdminOverview] = useState<any>(null);
  const [orderStatuses, setOrderStatuses] = useState<string[]>([]);

  const [profileForm, setProfileForm] = useState<any>({
    first_name: "",
    last_name: "",
    mobile_number: "",
    default_address: "",
    gst_number: "",
    profile_photo_url: "",
    company_logo_url: "",
    business_name: "",
    owner_name: "",
    business_address: "",
    contact_details: "",
    bank_details: "",
    whatsapp_number: "",
    social_platform_info: "",
    invoice_footer: "",
  });

  const [productForm, setProductForm] = useState({
    product_id: "",
    name: "",
    category: "",
    description: "",
    image_url: "",
    sku_code: "",
    unit_price: 0,
    tax_percentage: 0,
    available_quantity: 0,
    status: "active",
  });
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>("UPI");
  const [payAmount, setPayAmount] = useState<string>("");
  const [onlineUsers, setOnlineUsers] = useState<number[]>([]);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [mobileProfileDropdownOpen, setMobileProfileDropdownOpen] = useState(false);

  const [chatQuery, setChatQuery] = useState("");
  const [chatResults, setChatResults] = useState<ChatSearchUser[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<
    number | null
  >(null);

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

  // Protection: automatically redirect non-admin users away from admin tab
  useEffect(() => {
    const isAdmin = role === "admin" || currentUser?.role === "admin";
    if (activeTab === "admin" && !isAdmin) {
      setActiveTab("overview");
    }
  }, [activeTab, role, currentUser]);
  const [zoomedDp, setZoomedDp] = useState<{ url: string; name: string } | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof window !== "undefined" ? window.navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [conversationQuotations, setConversationQuotations] = useState<
    Quotation[]
  >([]);
  const [chatListQuery, setChatListQuery] = useState("");
  const [chatPanelTab, setChatPanelTab] = useState<
    "all" | "unread" | "starred"
  >("all");

  const [activeTimezone, setActiveTimezoneState] = useState<string>("UTC");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setActiveTimezoneState(getActiveTimezone());
      const handleTzChange = () => {
        setActiveTimezoneState(getActiveTimezone());
      };
      window.addEventListener("timezonechange", handleTzChange);
      return () => {
        window.removeEventListener("timezonechange", handleTzChange);
      };
    }
  }, []);

  const [quoteCustomerQuery, setQuoteCustomerQuery] = useState("");
  const [quoteCustomerResults, setQuoteCustomerResults] = useState<
    ChatSearchUser[]
  >([]);
  const getSevenDaysLaterDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  };

  const [selectedQuoteCustomer, setSelectedQuoteCustomer] =
    useState<ChatSearchUser | null>(null);
  const [quoteValidity, setQuoteValidity] = useState(getSevenDaysLaterDate());
  const [quoteDiscount, setQuoteDiscount] = useState(0);
  const [quoteShipping, setQuoteShipping] = useState(0);
  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>([
    { productId: "", quantity: 1 },
  ]);

  const [chatQuoteValidity, setChatQuoteValidity] = useState(getSevenDaysLaterDate());
  const [chatQuoteDiscount, setChatQuoteDiscount] = useState(0);
  const [chatQuoteShipping, setChatQuoteShipping] = useState(0);
  const [chatQuoteLines, setChatQuoteLines] = useState<QuoteLine[]>([
    { productId: "", quantity: 1 },
  ]);
  const [quoteCreationMode, setQuoteCreationMode] = useState<"registered" | "external">("registered");
  const [quoteExtName, setQuoteExtName] = useState("");
  const [quoteExtMobile, setQuoteExtMobile] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showMobileRecords, setShowMobileRecords] = useState(false);
  const [deliveryAddressByQuotation, setDeliveryAddressByQuotation] = useState<
    Record<number, string>
  >({});

  const [offersByQuotation, setOffersByQuotation] = useState<
    Record<number, Offer[]>
  >({});
  const [openedOfferPanel, setOpenedOfferPanel] = useState<number | null>(null);
  const [offerAmount, setOfferAmount] = useState<Record<number, number>>({});
  const [offerComment, setOfferComment] = useState<Record<number, string>>({});

  const [orderStatusMap, setOrderStatusMap] = useState<Record<number, string>>(
    {},
  );
  const [orderView, setOrderView] = useState<"list" | "board">("board");
  const [orderFilter, setOrderFilter] = useState("all");
  const [quotationFilter, setQuotationFilter] = useState("all");

  const [invoiceOrderId, setInvoiceOrderId] = useState("");
  const [invoicePaidDraft, setInvoicePaidDraft] = useState<
    Record<number, number>
  >({});
  const [searchText, setSearchText] = useState("");
  const [searchCategory, setSearchCategory] = useState<"all" | "users" | "products" | "orders" | "invoices">("all");
  const [manageUserId, setManageUserId] = useState("");
  const [selectedBusinessCatalogId, setSelectedBusinessCatalogId] = useState<
    number | null
  >(null);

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

  const syncOutboxMessages = async () => {
    if (!token) return;
    try {
      const outbox = await db.getOutbox();
      if (outbox.length === 0) return;

      setIsSyncing(true);
      for (const item of outbox) {
        try {
          const response = await apiRequest<any>(
            `/chat/messages/${item.conversation_id}`,
            "POST",
            { content: item.content },
            token
          );

          await db.removeFromOutbox(item.temp_id);

          setMessages((prev) => {
            const index = prev.findIndex((m) => m.id === item.temp_id);
            if (index !== -1) {
              const next = [...prev];
              next[index] = response;
              db.saveOfflineMessages(next, item.conversation_id, token).catch(() => {});
              return next;
            }
            return prev;
          });
        } catch (err: any) {
          const errMsg = String(err?.message || "");
          if (errMsg.includes("Conversation not found") || errMsg.includes("404") || errMsg.includes("not found")) {
            console.warn(`Outbox message ${item.temp_id} references a deleted conversation. Cleaning up outbox item.`);
            await db.removeFromOutbox(item.temp_id).catch(() => {});
          } else {
            console.error(`Failed to sync outbox message ${item.temp_id}:`, err);
          }
        }
      }
    } catch (err) {
      console.error("Outbox sync loop failed:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setIsOnline(true);
      syncOutboxMessages();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    setIsOnline(window.navigator.onLine);
    if (window.navigator.onLine) {
      syncOutboxMessages();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [token]);

  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [sharingInvoiceId, setSharingInvoiceId] = useState<string | null>(null);
  const [showAddProductForm, setShowAddProductForm] = useState(false);
  const [productSearchText, setProductSearchText] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("all");
  const [productStatusFilter, setProductStatusFilter] = useState("all");
  const [productStockFilter, setProductStockFilter] = useState("all");
  const [productPage, setProductPage] = useState(1);

  interface AppHistoryState {
    tab: string;
    selectedConversation: number | null;
    mobileMenuOpen: boolean;
    showMobileRecords: boolean;
    zoomedDp: { url: string; name: string } | null;
    commandOpen: boolean;
    payingInvoice: any | null;
    showAddProductForm: boolean;
    editingProduct: any | null;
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

  const closeOverlay = (stateKey: keyof AppHistoryState, setter: (val: any) => void, closeValue: any = false) => {
    setter(closeValue);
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

      setActiveTab(state.tab as any);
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

  // Native Browser Notification helper
  const notifyBrowser = (title: string, body: string) => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      }
    }
  };

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "active"),
    [products],
  );
  const tabs = useMemo(() => tabsByRole[role] || [], [role]);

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

  const filteredQuotations = useMemo(
    () =>
      quotations.filter(
        (q) => quotationFilter === "all" || q.status === quotationFilter,
      ),
    [quotations, quotationFilter],
  );

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) => orderFilter === "all" || o.status === orderFilter),
    [orders, orderFilter],
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const eligibleOrdersForInvoice = useMemo(() => {
    const invoicedOrderIds = new Set(
      invoices.map((invoice) => invoice.order_id),
    );
    return orders.filter((order) => !invoicedOrderIds.has(order.id));
  }, [orders, invoices]);

  const boardOrders = useMemo(() => {
    const map: Record<string, any[]> = {};
    const standards = ["pending", "confirmed", "packed", "shipped", "delivered", "completed", "cancelled", "returned", "refunded"];
    for (const std of standards) {
      map[std] = [];
    }
    for (const status of orderStatuses) {
      map[status.toLowerCase()] = [];
    }
    for (const order of filteredOrders) {
      let s = (order.status || "").toLowerCase();
      if (s === "in_process") {
        s = "confirmed";
      }
      if (!map[s]) {
        map[s] = [];
      }
      map[s].push(order);
    }
    return map;
  }, [filteredOrders, orderStatuses]);

  const quotePreview = useMemo(() => {
    const items = quoteLines
      .filter((line) => line.productId && line.quantity > 0)
      .map((line) => ({
        product_id: Number(line.productId),
        quantity: Number(line.quantity),
      }));
    let gross = 0;
    let tax = 0;
    for (const item of items) {
      const product = activeProducts.find((p) => p.id === item.product_id);
      if (!product) continue;
      const subtotal = product.unit_price * item.quantity;
      gross += subtotal;
      tax += subtotal * (product.tax_percentage / 100);
    }
    return {
      gross,
      tax,
      shipping: quoteShipping,
      total: gross + tax + quoteShipping - quoteDiscount,
    };
  }, [quoteLines, activeProducts, quoteDiscount, quoteShipping]);

  const commandItems = useMemo(
    () => tabs.filter((t) => t.includes(commandQuery.toLowerCase() as any)),
    [tabs, commandQuery],
  );

  const productCategories = useMemo(
    () =>
      Array.from(
        new Set(products.map((product) => product.category).filter(Boolean)),
      ),
    [products],
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const search = productSearchText.trim().toLowerCase();
      const matchesSearch =
        !search ||
        product.name.toLowerCase().includes(search) ||
        product.product_id.toLowerCase().includes(search) ||
        (product.category || "").toLowerCase().includes(search);
      const matchesCategory =
        productCategoryFilter === "all" ||
        product.category === productCategoryFilter;
      const matchesStatus =
        productStatusFilter === "all" || product.status === productStatusFilter;
      const stockState =
        product.available_quantity > 0 ? "in-stock" : "out-of-stock";
      const matchesStock =
        productStockFilter === "all" || stockState === productStockFilter;
      return matchesSearch && matchesCategory && matchesStatus && matchesStock;
    });
  }, [
    products,
    productSearchText,
    productCategoryFilter,
    productStatusFilter,
    productStockFilter,
  ]);

  const productPageSize = 6;
  const productPageCount = Math.max(
    1,
    Math.ceil(filteredProducts.length / productPageSize),
  );
  const pagedProducts = useMemo(() => {
    const safePage = Math.min(productPage, productPageCount);
    const start = (safePage - 1) * productPageSize;
    return filteredProducts.slice(start, start + productPageSize);
  }, [filteredProducts, productPage, productPageCount]);

  useEffect(() => {
    const storedToken = localStorage.getItem("chatcrm_token") || (typeof window !== "undefined" ? sessionStorage.getItem("chatcrm_token") : null);
    const storedRole = (localStorage.getItem("chatcrm_role") || (typeof window !== "undefined" ? sessionStorage.getItem("chatcrm_role") : null)) as Role | null;
    if (storedToken && storedRole) {
      setToken(storedToken);
      setRole(storedRole);
    }

    const savedQuoteDraft = localStorage.getItem("chatcrm_quote_draft");
    if (savedQuoteDraft) setQuoteLines(JSON.parse(savedQuoteDraft));
    setAuthHydrated(true);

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

  useEffect(() => {
    localStorage.setItem("chatcrm_quote_draft", JSON.stringify(quoteLines));
  }, [quoteLines]);

  useEffect(() => {
    setProductPage(1);
  }, [
    productSearchText,
    productCategoryFilter,
    productStatusFilter,
    productStockFilter,
  ]);

  const authedLoad = async () => {
    if (!token) return;

    // 1. Instantly render cache-first objects
    try {
      const cachedCurrentUser = await db.getOfflineMeta<User>("currentUser");
      const cachedProfile = await db.getOfflineMeta<any>("profileForm");
      const cachedConvs = await db.getOfflineConversations(token);
      
      if (cachedCurrentUser) {
        setCurrentUser(cachedCurrentUser);
      }
      if (cachedProfile) {
        setProfileForm((prev: any) => ({ ...prev, ...cachedProfile }));
      }
      if (cachedConvs && cachedConvs.length > 0) {
        setConversations(cachedConvs);
        // Load messages, scroll positions, and drafts into memory cache in parallel
        await Promise.all(
          cachedConvs.map(async (conv) => {
            const [cachedMsgs, cachedScroll, cachedDraft] = await Promise.all([
              db.getOfflineMessages(conv.conversation_id, token),
              db.getOfflineMeta<number>(`scroll_${conv.conversation_id}`),
              db.getOfflineMeta<string>(`draft_${conv.conversation_id}`)
            ]);
            if (cachedMsgs && cachedMsgs.length > 0) {
              messageCache.current[conv.conversation_id] = cachedMsgs;
            }
            if (cachedScroll !== null) {
              scrollPositionCache.current[conv.conversation_id] = cachedScroll;
            }
            if (cachedDraft) {
              draftsCache.current[conv.conversation_id] = cachedDraft;
            }
          })
        );
      }
      
      // Disable auto-opening the last selected conversation on startup/refresh/login
      // const lastConvId = await db.getOfflineMeta<number>("lastSelectedConversation");
      // if (lastConvId) {
      //   setSelectedConversation(lastConvId);
      //   if (messageCache.current[lastConvId]) {
      //     setMessages(messageCache.current[lastConvId]);
      //     setChatLoading(false);
      //   }
      // }
    } catch (e) {
      console.warn("Failed loading IndexedDB cache:", e);
    }

    try {
      setError("");
      const [me, profileData] = await Promise.all([
        apiRequest<User>("/auth/me", "GET", undefined, token),
        apiRequest<any>("/profile/me", "GET", undefined, token)
      ]);
      setCurrentUser(me);
      setProfileForm((prev: any) => ({ ...prev, ...profileData }));

      const [q, o, inv, notif, conv, prod, dashOrAdmin, statusResp, dueRemindersData] =
        await Promise.all([
          apiRequest<Quotation[]>("/quotations/", "GET", undefined, token),
          apiRequest<any[]>("/orders/", "GET", undefined, token),
          apiRequest<any[]>("/invoices/", "GET", undefined, token),
          apiRequest<any[]>("/notifications/", "GET", undefined, token),
          apiRequest<Conversation[]>(
            "/chat/conversations",
            "GET",
            undefined,
            token,
          ),
          me.role === "business"
            ? apiRequest<Product[]>("/products/", "GET", undefined, token)
            : me.role === "customer" && selectedBusinessCatalogId
              ? apiRequest<Product[]>(
                `/products/?business_id=${selectedBusinessCatalogId}`,
                "GET",
                undefined,
                token,
              )
              : Promise.resolve([]),
          me.role === "business"
            ? apiRequest("/dashboard/business", "GET", undefined, token)
            : me.role === "customer"
              ? apiRequest("/dashboard/customer", "GET", undefined, token)
              : apiRequest("/admin/overview", "GET", undefined, token),
          apiRequest<{ statuses: string[] }>(
            "/orders/status-options",
            "GET",
            undefined,
            token,
          ),
          apiRequest<DueReminderItem[]>("/dashboard/due-reminders", "GET", undefined, token).catch(() => []),
        ]);

      setQuotations(q);
      setOrders(o);
      setInvoices(inv);
      updateNotifications(notif);
      setConversations(conv);
      preloadMessages(conv);
      setProducts(prod);
      setOrderStatuses(statusResp.statuses || []);
      setDueReminders(dueRemindersData || []);

      if (me.role === "admin") setAdminOverview(dashOrAdmin);
      else setDashboard(dashOrAdmin);

      // Background cache sync
      db.saveOfflineMeta("currentUser", me).catch(() => {});
      db.saveOfflineMeta("profileForm", profileData).catch(() => {});
      db.saveOfflineConversations(conv, token).catch(() => {});


    } catch (err) {
      const message = parseError(err);
      setError(message);
      notifyError(message);
    }
  };

  const loadConversationQuotations = async (conversationId: number) => {
    try {
      const data = await apiRequest<Quotation[]>(
        `/chat/conversations/${conversationId}/quotations`,
        "GET",
        undefined,
        token,
      );
      setConversationQuotations(data);
    } catch {
      setConversationQuotations([]);
    }
  };

  const loadOffers = async (quotationId: number) => {
    const offers = await apiRequest<Offer[]>(
      `/quotations/${quotationId}/negotiations`,
      "GET",
      undefined,
      token,
    );
    setOffersByQuotation((prev) => ({ ...prev, [quotationId]: offers }));
  };

  useEffect(() => {
    const handleRefresh = (e: Event) => {
      const newToken = (e as CustomEvent).detail;
      setToken(newToken);
    };
    const handleExpired = () => {
      signOut();
      notifyError("Session expired. Please log in again.");
    };

    window.addEventListener("token-refreshed", handleRefresh);
    window.addEventListener("session-expired", handleExpired);
    return () => {
      window.removeEventListener("token-refreshed", handleRefresh);
      window.removeEventListener("session-expired", handleExpired);
    };
  }, []);

  useEffect(() => {
    if (!token || !messages.length) return;
    const quoteIds = new Set<number>();
    for (const msg of messages) {
      if (msg.message_type === "quotation" || msg.message_type === "quotation_update") {
        try {
          const content = typeof msg.content === "string" ? JSON.parse(msg.content) : msg.content;
          if (content && content.quotation_id) {
            quoteIds.add(Number(content.quotation_id));
          }
        } catch { }
      }
    }
    quoteIds.forEach((qId) => {
      apiRequest<any[]>(
        `/quotations/${qId}/negotiations`,
        "GET",
        undefined,
        token
      ).then((offers) => {
        setOffersByQuotation((prev) => {
          const existing = prev[qId] || [];
          if (JSON.stringify(existing) === JSON.stringify(offers)) {
            return prev;
          }
          return { ...prev, [qId]: offers };
        });
      }).catch(() => { });

      apiRequest<any>(
        `/quotations/${qId}`,
        "GET",
        undefined,
        token
      ).then((qData) => {
        setQuotations((prev) => {
          const idx = prev.findIndex((x) => x.id === qId);
          if (idx !== -1) {
            if (prev[idx].status === qData.status && prev[idx].total_value === qData.total_value) {
              return prev;
            }
            return prev.map((x) => x.id === qId ? qData : x);
          }
          return [qData, ...prev];
        });
      }).catch(() => { });
    });
  }, [messages, token]);

  useEffect(() => {
    authedLoad();
  }, [token]);

  useEffect(() => {
    if (role !== "customer") return;
    if (!selectedBusinessCatalogId && businessConversations.length > 0) {
      setSelectedBusinessCatalogId(businessConversations[0].peer_id);
    }
  }, [role, businessConversations, selectedBusinessCatalogId]);

  useEffect(() => {
    if (role === "customer") {
      if (selectedConversationMeta) {
        setSelectedBusinessCatalogId(selectedConversationMeta.peer_id);
      } else if (businessConversations.length > 0) {
        setSelectedBusinessCatalogId(businessConversations[0].peer_id);
      } else {
        setSelectedBusinessCatalogId(null);
      }
    }
  }, [role, selectedConversationMeta, businessConversations]);

  useEffect(() => {
    if (!token || !selectedBusinessCatalogId) return;
    apiRequest<Product[]>(
      `/products?business_id=${selectedBusinessCatalogId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => setProducts(data))
      .catch(() => setProducts([]));
  }, [token, selectedBusinessCatalogId]);

  useEffect(() => {
    if (!token || !selectedConversationMeta?.peer_id) {
      setPeerProducts([]);
      return;
    }
    const peerId = selectedConversationMeta.peer_id;
    if (currentUser && peerId === currentUser.id) {
      setPeerProducts([]);
      return;
    }
    apiRequest<Product[]>(
      `/products?business_id=${peerId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => setPeerProducts(data || []))
      .catch(() => setPeerProducts([]));
  }, [token, selectedConversationMeta?.peer_id, currentUser?.id]);

  useEffect(() => {
    // Reset quotation drafts when switching conversation
    setChatQuoteLines([]);
    setChatQuoteValidity("");
    setChatQuoteDiscount(0);
    setChatQuoteShipping(0);
  }, [selectedConversation]);

  // WebSocket creation and seen indicator hook
  useEffect(() => {
    if (!token || !selectedConversation) {
      setMessages([]);
      return;
    }

    const currentConvId = selectedConversation;
    activeRequestConvId.current = currentConvId;

    // Save last selected conversation key
    db.saveOfflineMeta("lastSelectedConversation", currentConvId).catch(() => {});

    // Clear unread count locally immediately
    setConversations((prev) =>
      prev.map((c) =>
        c.conversation_id === currentConvId ? { ...c, unread_count: 0 } : c
      )
    );

    // Call API to mark as read on the server and reload notifications
    apiRequest(
      `/chat/conversations/${currentConvId}/read`,
      "POST",
      undefined,
      token
    )
      .then(() => {
        apiRequest<any[]>("/notifications", "GET", undefined, token)
          .then((notifs) => updateNotifications(notifs))
          .catch(() => {});
      })
      .catch(() => {});

    // 1. Immediately apply cached messages if present, otherwise clear state and show loading
    if (messageCache.current[currentConvId]) {
      setMessages(messageCache.current[currentConvId]);
      setChatLoading(false);
    } else {
      setMessages([]);
      setChatLoading(true);
    }

    // 2. Load latest messages from server
    apiRequest<any[]>(
      `/chat/messages/${currentConvId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => {
        // Prevent race condition: check if user already switched
        if (activeRequestConvId.current !== currentConvId) return;

        // Cache and update state
        messageCache.current[currentConvId] = data;
        setMessages(data);
        setChatLoading(false);
        db.saveOfflineMessages(data, currentConvId, token).catch(() => {});

        // Reload notifications to clear alerts immediately
        apiRequest<any[]>("/notifications", "GET", undefined, token)
          .then((notifs) => updateNotifications(notifs))
          .catch(() => {});
      })
      .catch((e) => {
        if (activeRequestConvId.current !== currentConvId) return;
        setError(parseError(e));
        setChatLoading(false);
      });

    loadConversationQuotations(currentConvId);

    let ws: WebSocket | null = null;
    let reconnectTimeout: NodeJS.Timeout | null = null;

    const connect = () => {
      if (activeRequestConvId.current !== currentConvId) return;

      const wsUrl = apiUrl(`/chat/ws/chat/${currentConvId}?token=${token}`)
        .replace("http://", "ws://")
        .replace("https://", "wss://");
      
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        setSocket(ws);
        setError("");
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === "status_initial") {
          setOnlineUsers(msg.online_users || []);
          return;
        }
        if (msg.type === "status") {
          if (msg.status === "online") {
            setOnlineUsers((prev) => Array.from(new Set([...prev, msg.user_id])));
          } else {
            setOnlineUsers((prev) => prev.filter((id) => id !== msg.user_id));
          }
          return;
        }
        if (msg.type === "read_ack") {
          setMessages((prev) =>
            prev.map((m) =>
              m.sender_id === currentUser?.id ? { ...m, status: "read", read_at: msg.read_at || new Date().toISOString() } : m
            )
          );
          return;
        }
        if (msg.type === "delivered_ack") {
          setMessages((prev) =>
            prev.map((m) =>
              m.sender_id === currentUser?.id && m.status === "sent" ? { ...m, status: "delivered" } : m
            )
          );
          return;
        }
        if (msg.type === "delete") {
          setMessages((prev) => prev.filter((m) => m.id !== msg.message_id));
          db.initDb().then((idb) => {
            const tx = idb.transaction("messages", "readwrite");
            tx.objectStore("messages").delete(msg.message_id);
          }).catch(() => {});
          return;
        }
        if (msg.type === "reaction") {
          setMessages((prev) => {
            const next = prev.map((m) => {
              if (m.id === msg.message_id) {
                let parsedPayload = { text: m.content, type: "text", reactions: {} };
                const trimmedContent = m.content ? m.content.trim() : "";
                try {
                  if (trimmedContent.startsWith("{") && trimmedContent.endsWith("}")) {
                    parsedPayload = JSON.parse(trimmedContent);
                  }
                } catch { }
                parsedPayload.reactions = msg.reactions;
                return {
                  ...m,
                  content: JSON.stringify(parsedPayload),
                };
              }
              return m;
            });
            const updatedMsg = next.find((m) => m.id === msg.message_id);
            if (updatedMsg) {
              db.saveOfflineMessages([updatedMsg], currentConvId, token).catch(() => {});
            }
            return next;
          });
          return;
        }

        const isSystemMsg = msg.content === "__typing__" || msg.content === "__stop_typing__" || msg.content?.startsWith("__seen__:") || msg.content?.startsWith("__delete__:");

        setMessages((prev) => {
          const isSelfMsg = msg.sender_id === currentUser?.id;
          let matched = false;
          
          let next = prev.map((m) => {
            if (isSelfMsg && m.isSending && m.content === msg.content && !matched) {
              matched = true;
              return msg;
            }
            return m;
          });

          if (!matched && !isSystemMsg) {
            next = [...next, msg];
          }

          db.saveOfflineMessages(next, currentConvId, token).catch(() => {});
          return next;
        });

        if (msg.message_type === "quotation_update") {
          authedLoad();
        }

        if (!isSystemMsg) {
          setConversations((prev) =>
            prev.map((c) => {
              if (c.conversation_id === msg.conversation_id) {
                const isCurrentChatActive = selectedConversation === msg.conversation_id && !document.hidden && activeTabRef.current === "chat";
                return {
                  ...c,
                  last_message_time: msg.created_at || new Date().toISOString(),
                  last_message_content: msg.content || "",
                  last_message_sender_id: msg.sender_id,
                  unread_count: isCurrentChatActive ? 0 : (c.unread_count || 0) + (msg.sender_id !== currentUser?.id ? 1 : 0),
                };
              }
              return c;
            })
          );

          // If the message is received in the active open chat, mark it as read on the backend
          const isCurrentChatActive = selectedConversation === msg.conversation_id && !document.hidden && activeTabRef.current === "chat";
          if (isCurrentChatActive && msg.sender_id !== currentUser?.id) {
            apiRequest(
              `/chat/conversations/${msg.conversation_id}/read`,
              "POST",
              undefined,
              token
            )
              .then(() => {
                apiRequest<any[]>("/notifications", "GET", undefined, token)
                  .then((notifs) => updateNotifications(notifs))
                  .catch(() => {});
              })
              .catch(() => {});
          }

          // Trigger real-time data sync for other tabs/state
          authedLoad().catch(() => {});
        }

        if (!isSystemMsg && msg.sender_id !== currentUser?.id) {
          let textToShow = msg.content;
          const trimmedContent = msg.content ? msg.content.trim() : "";
          try {
            if (trimmedContent.startsWith("{") && trimmedContent.endsWith("}")) {
              const parsed = JSON.parse(trimmedContent);
              textToShow = parsed.content || parsed.text || "Shared product/quotation";
            }
          } catch { }

          if (document.hidden || activeTabRef.current !== "chat" || selectedConversation !== msg.conversation_id) {
            const conv = conversations.find((c) => c.conversation_id === msg.conversation_id);
            const senderName = conv ? (conv.peer_business_name || conv.peer_name || conv.peer_email || "Partner") : "Partner";

            notifyBrowser("New Chat Message", `New message from ${senderName}: ${textToShow}`);

            triggerNotificationToast({
              id: String(msg.id),
              conversation_id: msg.conversation_id,
              sender_name: senderName,
              sender_avatar: conv?.peer_profile_photo_url,
              message_preview: textToShow,
              timestamp: msg.created_at || new Date().toISOString(),
            });
          }
        }
      };

      ws.onerror = () => {
        setError("Chat socket connection failed");
        if (ws) ws.close();
      };

      ws.onclose = () => {
        setSocket(null);
        reconnectTimeout = setTimeout(() => {
          connect();
        }, 3000);
      };
    };

    connect();

    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      setSocket(null);
    };
  }, [selectedConversation, token, currentUser?.id]);

  useEffect(() => {
    if (selectedConversation && messages.length > 0) {
      messageCache.current[selectedConversation] = messages;
    }
  }, [messages, selectedConversation]);

  useEffect(() => {
    if (!token) return;
    const interval = setInterval(async () => {
      try {
        const [
          latestConversations,
          latestNotifications,
          latestQuotations,
          latestOrders,
          latestInvoices,
          latestProducts,
          latestDashboard,
        ] = await Promise.all([
          apiRequest<Conversation[]>(
            "/chat/conversations",
            "GET",
            undefined,
            token,
          ),
          apiRequest<any[]>("/notifications/", "GET", undefined, token),
          apiRequest<Quotation[]>("/quotations/", "GET", undefined, token),
          apiRequest<any[]>("/orders/", "GET", undefined, token),
          apiRequest<any[]>("/invoices/", "GET", undefined, token),
          role === "business"
            ? apiRequest<Product[]>("/products/", "GET", undefined, token)
            : role === "customer" && selectedBusinessCatalogId
              ? apiRequest<Product[]>(
                `/products/?business_id=${selectedBusinessCatalogId}`,
                "GET",
                undefined,
                token,
              )
              : Promise.resolve([]),
          role === "business"
            ? apiRequest("/dashboard/business", "GET", undefined, token)
            : role === "customer"
              ? apiRequest("/dashboard/customer", "GET", undefined, token)
              : apiRequest("/admin/overview", "GET", undefined, token),
        ]);
        setConversations(latestConversations);
        updateNotifications(latestNotifications);
        setQuotations(latestQuotations);
        setOrders(latestOrders);
        setInvoices(latestInvoices);
        setProducts(latestProducts);
        if (role === "admin") setAdminOverview(latestDashboard);
        else setDashboard(latestDashboard);

        if (openedOfferPanel) {
          const latestOffers = await apiRequest<Offer[]>(
            `/quotations/${openedOfferPanel}/negotiations`,
            "GET",
            undefined,
            token,
          );
          setOffersByQuotation((prev) => ({
            ...prev,
            [openedOfferPanel]: latestOffers,
          }));
        }

        if (selectedConversation && !socket) {
          const latestMessages = await apiRequest<any[]>(
            `/chat/messages/${selectedConversation}`,
            "GET",
            undefined,
            token,
          );
          setMessages(latestMessages);
        }
      } catch {
        // Silent polling
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [
    token,
    selectedConversation,
    openedOfferPanel,
    role,
    selectedBusinessCatalogId,
    socket,
  ]);

  const signOut = () => {
    if (token) {
      apiRequest("/auth/logout", "POST", undefined, token).catch(() => { });
    }
    setToken("");
    setCurrentUser(null);
    setSelectedConversation(null);
    setMessages([]);
    db.clearAllOfflineCache().catch(() => {});
    localStorage.removeItem("chatcrm_token");
    localStorage.removeItem("chatcrm_refresh_token");
    localStorage.removeItem("chatcrm_role");
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("chatcrm_token");
      sessionStorage.removeItem("chatcrm_refresh_token");
      sessionStorage.removeItem("chatcrm_role");
    }
  };

  const handleLoginSuccess = (
    loginToken: string,
    userRole: Role,
    rememberMe: boolean,
    refreshToken?: string,
  ) => {
    setToken(loginToken);
    setRole(userRole);
    if (rememberMe) {
      localStorage.setItem("chatcrm_token", loginToken);
      localStorage.setItem("chatcrm_role", userRole);
      if (refreshToken) {
        localStorage.setItem("chatcrm_refresh_token", refreshToken);
      }
    } else {
      sessionStorage.setItem("chatcrm_token", loginToken);
      sessionStorage.setItem("chatcrm_role", userRole);
      if (refreshToken) {
        sessionStorage.setItem("chatcrm_refresh_token", refreshToken);
      }
    }
    notifySuccess("Login successful");
  };

  const handleRegisterSuccess = (
    registerToken: string,
    userRole: Role,
    refreshToken?: string,
  ) => {
    setToken(registerToken);
    setRole(userRole);
    localStorage.setItem("chatcrm_token", registerToken);
    localStorage.setItem("chatcrm_role", userRole);
    if (refreshToken) {
      localStorage.setItem("chatcrm_refresh_token", refreshToken);
    }
    notifySuccess("Registration successful");
  };

  const searchUsers = async (q: string) => {
    return apiRequest<ChatSearchUser[]>(
      `/chat/users/search?q=${encodeURIComponent((q || "").trim())}`,
      "GET",
      undefined,
      token,
    );
  };

  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  const searchChatUsers = async (customQuery?: string, showToast: boolean = false) => {
    const q = customQuery !== undefined ? customQuery : (chatListQuery || chatQuery);
    if (!q || !q.trim()) {
      setChatResults([]);
      return;
    }
    try {
      const result = await searchUsers(q);
      const filtered = result.filter((u) => u.id !== currentUser?.id);
      setChatResults(filtered);
      if (showToast) {
        if (filtered.length) notifyInfo(`Found ${filtered.length} user(s)`);
        else notifyWarning("No users found");
      }
    } catch {
      setChatResults([]);
      if (showToast) notifyWarning("Failed to search users");
    }
  };

  const searchQuotationCustomers = async () => {
    const result = await searchUsers(quoteCustomerQuery);
    setQuoteCustomerResults(result.filter((u) => u.role === "customer" && u.id !== currentUser?.id));
  };

  const connectUser = async (peer: ChatSearchUser) => {
    try {
      const res = await apiRequest<{ conversation_id: number }>(
        "/chat/conversations/create",
        "POST",
        { peer_id: peer.id },
        token,
      );
      await authedLoad();
      setSelectedConversation(res.conversation_id);
      setConversationsSidebarOpen(false);
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const handleSendMessage = async (content: string) => {
    if (!selectedConversation) return;

    // Clear draft from database on send
    db.saveOfflineMeta(`draft_${selectedConversation}`, "").catch(() => {});

    // Create optimistic message
    const tempId = `temp_${Date.now()}`;
    const pendingMsg = {
      id: tempId,
      conversation_id: selectedConversation,
      sender_id: currentUser?.id,
      receiver_id: null,
      content: content,
      message_type: "text",
      created_at: new Date().toISOString(),
      isSending: true
    };

    const isSocketOpen = socket && socket.readyState === WebSocket.OPEN;
    if (!isOnline || !isSocketOpen) {
      setMessages((prev) => {
        const next = [...prev, pendingMsg];
        db.saveOfflineMessages(next, selectedConversation, token).catch(() => {});
        return next;
      });

      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === selectedConversation
            ? {
                ...c,
                last_message_time: pendingMsg.created_at,
                last_message_content: pendingMsg.content,
                last_message_sender_id: pendingMsg.sender_id,
              }
            : c
        )
      );

      db.addToOutbox({
        temp_id: tempId,
        conversation_id: selectedConversation,
        content: content,
        timestamp: pendingMsg.created_at
      }).catch(() => {});

      notifyInfo("Message queued offline");
      return;
    }

    // Optimistic update for online sending
    setMessages((prev) => [...prev, pendingMsg]);

    try {
      socket.send(content);
    } catch (err) {
      console.error("Failed to send message via socket, queuing...", err);
      // Fallback: queue if socket write fails
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, isSending: true } : m))
      );
      
      db.saveOfflineMessages([...messages, pendingMsg], selectedConversation, token).catch(() => {});

      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === selectedConversation
            ? {
                ...c,
                last_message_time: pendingMsg.created_at,
                last_message_content: pendingMsg.content,
                last_message_sender_id: pendingMsg.sender_id,
              }
            : c
        )
      );

      db.addToOutbox({
        temp_id: tempId,
        conversation_id: selectedConversation,
        content: content,
        timestamp: pendingMsg.created_at
      }).catch(() => {});
    }
  };

  const handleSendProductCard = (product: any) => {
    const payload = {
      type: "product",
      content: `Product Shared: ${product.name}`,
      product_id: product.product_id,
      name: product.name,
      unit_price: product.unit_price,
      sku: product.sku,
      image_url: product.image_url,
    };
    handleSendMessage(JSON.stringify(payload));
  };

  const handleDeleteMessageLocal = (msgId: number) => {
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
  };

  const updateLine = (
    index: number,
    patch: Partial<QuoteLine>,
    setter: React.Dispatch<React.SetStateAction<QuoteLine[]>>,
  ) => {
    setter((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  };

  const addLine = (
    setter: React.Dispatch<React.SetStateAction<QuoteLine[]>>,
  ) => {
    setter((prev) => [...prev, { productId: "", quantity: 1 }]);
  };

  const removeLine = (
    index: number,
    setter: React.Dispatch<React.SetStateAction<QuoteLine[]>>,
  ) => {
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  const toItems = (lines: QuoteLine[]) =>
    lines
      .filter((x) => x.productId && x.quantity > 0)
      .map((x) => ({
        product_id: Number(x.productId),
        quantity: Number(x.quantity),
      }));

  const uploadProductImage = async (): Promise<string | null> => {
    if (!productImageFile) return null;
    setUploadingProductImage(true);
    try {
      const form = new FormData();
      form.append("file", productImageFile);
      const res = await apiRequest<{ image_url: string }>(
        "/products/upload-image",
        "POST",
        form,
        token,
      );
      return res.image_url;
    } catch (e) {
      notifyError(parseError(e));
      return null;
    } finally {
      setUploadingProductImage(false);
    }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    try {
      let image_url = productForm.image_url;
      if (productImageFile) {
        const uploaded = await uploadProductImage();
        if (!uploaded) return;
        image_url = uploaded;
      }

      if (editingProduct) {
        await apiRequest(`/products/${editingProduct.id}`, "PUT", { ...productForm, image_url }, token);
        notifySuccess("Product updated");
      } else {
        await apiRequest("/products", "POST", { ...productForm, image_url }, token);
        notifySuccess("Product saved");
      }

      setProductForm({
        product_id: "",
        name: "",
        category: "",
        description: "",
        image_url: "",
        sku_code: "",
        unit_price: 0,
        tax_percentage: 0,
        available_quantity: 0,
        status: "active",
      });
      setProductImageFile(null);
      setEditingProduct(null);
      setShowAddProductForm(false);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const startEditProduct = (product: any) => {
    setEditingProduct(product);
    setProductForm({
      product_id: product.product_id || "",
      name: product.name || "",
      category: product.category || "",
      description: product.description || "",
      image_url: product.image_url || "",
      sku_code: product.sku_code || "",
      unit_price: product.unit_price || 0,
      tax_percentage: product.tax_percentage || 0,
      available_quantity: product.available_quantity || 0,
      status: product.status || "active",
    });
    setShowAddProductForm(true);
  };

  const toggleAddProductForm = () => {
    if (showAddProductForm) {
      setEditingProduct(null);
      setProductForm({
        product_id: "",
        name: "",
        category: "",
        description: "",
        image_url: "",
        sku_code: "",
        unit_price: 0,
        tax_percentage: 0,
        available_quantity: 0,
        status: "active",
      });
      setProductImageFile(null);
    }
    setShowAddProductForm(!showAddProductForm);
  };

  const deleteProduct = async (id: number) => {
    await apiRequest(`/products/${id}`, "DELETE", undefined, token);
    notifySuccess("Product deleted");
    await authedLoad();
  };

  const updateProductStatus = async (id: number, active: boolean) => {
    const product = products.find((p) => p.id === id);
    if (!product) return;
    await apiRequest(
      `/products/${id}`,
      "PUT",
      {
        ...product,
        status: active ? "active" : "inactive",
      },
      token,
    );
    notifySuccess(`Product status changed to ${active ? "active" : "inactive"}`);
    await authedLoad();
  };

  const saveQuotation = async (e: FormEvent) => {
    e.preventDefault();
    if (quoteCreationMode === "registered" && !selectedQuoteCustomer) {
      notifyWarning("Select a customer first");
      return;
    }
    if (quoteCreationMode === "external") {
      if (!quoteExtName.trim()) {
        notifyWarning("Enter external customer name");
        return;
      }
      if (!quoteExtMobile.trim()) {
        notifyWarning("Enter external customer WhatsApp number");
        return;
      }
    }
    const items = toItems(quoteLines);
    if (!items.length) {
      notifyWarning("Add at least one valid product line");
      return;
    }

    const payload: any = {
      items,
      discount: quoteDiscount,
      shipping_charges: quoteShipping,
      validity_date: quoteValidity,
    };

    if (quoteCreationMode === "registered") {
      payload.customer_id = selectedQuoteCustomer?.id;
    } else {
      payload.external_customer_name = quoteExtName;
      payload.external_customer_mobile = quoteExtMobile;
    }

    try {
      const res = await apiRequest<any>(
        "/quotations",
        "POST",
        payload,
        token,
      );
      notifySuccess("Quotation generated successfully");

      // Reset inputs
      setQuoteLines([{ productId: "", quantity: 1 }]);
      setQuoteDiscount(0);
      setQuoteShipping(0);
      setSelectedQuoteCustomer(null);
      setQuoteCustomerQuery("");
      setQuoteExtName("");
      setQuoteExtMobile("");
      await authedLoad();

      if (quoteCreationMode === "external") {
        const qNum = res.quotation_number || "Proposal";
        const val = res.total || items.reduce((acc, it) => {
          const prod = products.find((p) => p.id === it.product_id);
          return acc + (prod ? prod.unit_price * it.quantity : 0);
        }, 0);
        const messageText = `Hi ${quoteExtName},\n\nWe have generated Quotation #${qNum} for your request.\n\nDownload/View PDF: ${apiUrl(`/quotations/public/${res.quotation_id}/pdf`)}\n\nGenerated via ChatCRM - Grow and manage your business conversations seamlessly. Join free today!`;
        const waUrl = `https://api.whatsapp.com/send?phone=${encodeURIComponent(quoteExtMobile)}&text=${encodeURIComponent(messageText)}`;
        window.open(waUrl, "_blank");
      }
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const saveChatQuotation = async () => {
    if (!selectedConversation) return;
    const items = toItems(chatQuoteLines);
    if (!items.length) {
      notifyWarning("Add at least one product item");
      return;
    }
    await apiRequest(
      `/chat/conversations/${selectedConversation}/quotations`,
      "POST",
      {
        items,
        discount: chatQuoteDiscount,
        shipping_charges: chatQuoteShipping,
        validity_date: chatQuoteValidity,
      },
      token,
    );
    notifySuccess("Quotation shared in chat");
    setChatQuoteLines([{ productId: "", quantity: 1 }]);
    setChatQuoteDiscount(0);
    setChatQuoteShipping(0);
    await authedLoad();
  };

  const handleCreateDirectOrder = async (payload: {
    delivery_address: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    discount: number;
    shipping_charges: number;
  }) => {
    if (!selectedConversation) return;
    const peerId = selectedConversationMeta?.peer_id;
    if (!peerId) {
      notifyWarning("Select a chat participant first");
      return;
    }

    const res = await apiRequest<any>(
      "/orders/create",
      "POST",
      {
        customer_id: peerId,
        delivery_address: payload.delivery_address,
        items: payload.items,
        discount: payload.discount,
        shipping_charges: payload.shipping_charges,
      },
      token,
    );

    notifySuccess(`Direct Order #${res.order_code || res.order_id} created successfully!`);
    await authedLoad();
  };

  const respondQuotation = async (
    id: number,
    action: "accept" | "reject" | "negotiate",
  ) => {
    const amount = offerAmount[id] ?? undefined;
    const comment = offerComment[id] ?? undefined;
    if (action === "negotiate" && (!amount || amount <= 0)) {
      notifyWarning("Enter a valid proposed amount to negotiate");
      return;
    }
    await apiRequest(
      `/quotations/${id}/respond`,
      "POST",
      { action, proposed_amount: amount, negotiation_comment: comment },
      token,
    );
    notifySuccess(`Quotation ${action}ed`);
    await authedLoad();
  };

  const placeCounterOffer = async (
    id: number,
    amount?: number,
    comment?: string,
  ) => {
    const finalAmount = amount !== undefined ? amount : offerAmount[id];
    const finalComment = comment !== undefined ? comment : offerComment[id];
    if (!finalAmount || finalAmount <= 0) {
      notifyWarning("Enter a proposed amount");
      return;
    }
    await apiRequest(
      `/quotations/${id}/negotiate`,
      "POST",
      { proposed_amount: finalAmount, comment: finalComment },
      token,
    );
    notifySuccess("Negotiation offer sent");
    await authedLoad();
  };

  const finalizeOffer = async (quotationId: number, offerId: number) => {
    await apiRequest(
      `/quotations/${quotationId}/finalize`,
      "POST",
      { negotiation_id: offerId },
      token,
    );
    notifySuccess("Negotiation offer finalized");
    await authedLoad();
  };

  const handleConfirmCancellation = async () => {
    if (!cancellationConfirm) return;
    const { orderId, status } = cancellationConfirm;
    setCancellationConfirm(null);
    try {
      await apiRequest(
        `/orders/${orderId}/status`,
        "PATCH",
        { status },
        token,
      );
      notifySuccess(`Order status updated to ${status}`);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
      setOrders((prev) => [...prev]);
    }
  };

  const updateOrderStatus = async (orderId: number, status: string) => {
    if (status.toLowerCase() === "cancelled") {
      setCancellationConfirm({ orderId, status });
      return;
    }

    try {
      await apiRequest(
        `/orders/${orderId}/status`,
        "PATCH",
        { status },
        token,
      );
      notifySuccess(`Order status updated to ${status}`);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
      setOrders((prev) => [...prev]);
    }
  };

  const updateOrderAddress = async (orderId: number, address: string) => {
    await apiRequest(
      `/orders/${orderId}/delivery-address`,
      "PATCH",
      { delivery_address: address },
      token,
    );
    notifySuccess("Delivery address updated");
    await authedLoad();
  };

  const generateInvoice = async () => {
    if (!invoiceOrderId) return;
    await apiRequest(
      `/invoices/generate/${invoiceOrderId}`,
      "POST",
      undefined,
      token,
    );
    notifySuccess("Invoice generated");
    setInvoiceOrderId("");
    await authedLoad();
  };

  const invoiceDownloadUrl = (invoiceNumber: string) => {
    return apiUrl(`/invoices/public/${invoiceNumber}/pdf`);
  };

  const quotationDownloadUrl = (qId: number) => {
    return apiUrl(`/quotations/public/${qId}/pdf`);
  };

  const shareQuotationViaEmail = async (qId: number, email: string) => {
    try {
      await apiRequest<{ message: string }>(`/quotations/${qId}/share-email`, "POST", { email }, token);
      notifySuccess("Quotation shared via email successfully!");
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const shareInvoiceViaEmail = async (invoiceNumber: string, email: string) => {
    try {
      await apiRequest<{ message: string }>(`/invoices/${invoiceNumber}/share-email`, "POST", { email }, token);
      notifySuccess("Invoice shared via email successfully!");
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const handleRedirectToRecord = (type: "quotation" | "order" | "invoice") => {
    setActiveTab(type === "quotation" ? "quotations" : type === "order" ? "orders" : "invoices");
  };

  const shareInvoice = async (invoiceNumber: string) => {
    const url = invoiceDownloadUrl(invoiceNumber);
    setSharingInvoiceId(invoiceNumber);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `Invoice ${invoiceNumber}`,
          text: `Invoice ${invoiceNumber}`,
          url,
        });
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        notifyInfo("Invoice link copied to clipboard");
      }
    } finally {
      setSharingInvoiceId(null);
    }
  };

  const shareInvoiceToCustomer = async (invoiceNumber: string) => {
    await apiRequest(
      `/invoices/${invoiceNumber}/share`,
      "POST",
      undefined,
      token,
    );
    notifySuccess(`Invoice ${invoiceNumber} shared to customer`);
    if (selectedConversation) {
      handleSendMessage(JSON.stringify({
        type: "invoice",
        invoice_number: invoiceNumber,
        text: `Here is Invoice #${invoiceNumber}`
      }));
    }
    await authedLoad();
  };

  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [companyLogoFile, setCompanyLogoFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const uploadProfilePhoto = async () => {
    if (!profilePhotoFile) return;
    setUploadingPhoto(true);
    const formData = new FormData();
    formData.append("file", profilePhotoFile);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/profile/upload-photo`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
        body: formData,
      });
      if (!res.ok) throw new Error(await res.text() || "Upload failed");
      const data = await res.json();
      notifySuccess("Profile photo uploaded!");
      setProfileForm((prev: any) => ({ ...prev, profile_photo_url: data.photo_url }));
      setProfilePhotoFile(null);
      await authedLoad();
    } catch (err: any) {
      notifyError(err.message || "Failed to upload profile photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const uploadCompanyLogo = async () => {
    if (!companyLogoFile) return;
    setUploadingLogo(true);
    const formData = new FormData();
    formData.append("file", companyLogoFile);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/profile/upload-logo`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
        body: formData,
      });
      if (!res.ok) throw new Error(await res.text() || "Upload failed");
      const data = await res.json();
      notifySuccess("Company logo uploaded!");
      setProfileForm((prev: any) => ({ ...prev, company_logo_url: data.company_logo_url }));
      setCompanyLogoFile(null);
      await authedLoad();
    } catch (err: any) {
      notifyError(err.message || "Failed to upload company logo");
    } finally {
      setUploadingLogo(false);
    }
  };

  const saveProfile = async () => {
    try {
      await apiRequest("/profile/me", "PATCH", profileForm, token);
      notifySuccess("Profile updated");
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const markAllNotificationsAsRead = async () => {
    try {
      await apiRequest("/notifications/read-all", "PATCH", undefined, token);
      notifySuccess("All notifications marked as read");
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const clearAllNotifications = async () => {
    try {
      await apiRequest("/notifications/clear-all", "DELETE", undefined, token);
      notifySuccess("All notifications cleared");
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const submitPayment = async () => {
    if (!payingInvoice) return;
    const amt = Number(payAmount);
    if (isNaN(amt) || amt <= 0 || amt > payingInvoice.balance_due) {
      notifyWarning("Please enter a valid payment amount");
      return;
    }
    try {
      await apiRequest(
        `/invoices/${payingInvoice.id}/pay`,
        "POST",
        { payment_method: paymentMethod, amount: amt },
        token,
      );
      notifySuccess(`Payment of ${formatCurrency(amt)} via ${paymentMethod} successful!`);
      closeOverlay("payingInvoice", setPayingInvoice, null);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const confirmOrderFromQuotation = async (
    quotationId: number,
    deliveryAddressInput?: string,
  ): Promise<boolean> => {
    const deliveryAddress =
      (deliveryAddressInput || "").trim() ||
      (profileForm.default_address || "").trim();
    if (!deliveryAddress) {
      notifyWarning("Delivery address is required to confirm order");
      return false;
    }

    try {
      await apiRequest(
        `/quotations/${quotationId}/confirm-order`,
        "POST",
        { delivery_address: deliveryAddress },
        token,
      );
      notifySuccess("Order confirmed from quotation");
      await authedLoad();
      return true;
    } catch (e) {
      notifyError(parseError(e));
      return false;
    }
  };

  const updateInvoicePaymentStatus = async (
    invoiceId: number,
    paymentStatus: string,
    amountPaid?: number,
  ) => {
    await apiRequest(
      `/invoices/${invoiceId}/payment-status`,
      "PATCH",
      {
        payment_status: paymentStatus,
        amount_paid:
          amountPaid !== undefined
            ? amountPaid
            : (invoicePaidDraft[invoiceId] ?? undefined),
      },
      token,
    );
    notifySuccess(`Invoice marked as ${paymentStatus}`);
    await authedLoad();
  };

  const requestQuotationForProduct = async (product: Product) => {
    let businessId = selectedBusinessCatalogId;
    if (!businessId && selectedConversation) {
      businessId = selectedConversationMeta?.peer_id || null;
    }
    if (!businessId && (product as any).business_id) {
      businessId = (product as any).business_id;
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

  const runSearch = async () => {
    if (!searchText.trim()) return;
    try {
      const data = await apiRequest<any>(
        `/search?q=${encodeURIComponent(searchText.trim())}`,
        "GET",
        undefined,
        token,
      );
      setSearchResult(data);
    } catch {
      setSearchResult(null);
    }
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
      draftsCache.current[convId] = reminderMessage;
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
    return (
      <main className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F8F9FD] relative overflow-hidden p-4">
        {/* Dynamic premium ambient blobs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl animate-pulse duration-4000" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse duration-4000 delay-1000" />

        {/* Glassmorphic Container Card */}
        <div className="relative z-10 flex flex-col items-center p-8 bg-white/75 backdrop-blur-md border border-slate-100/90 shadow-[0_20px_50px_rgba(99,102,241,0.05)] rounded-3xl w-full max-w-sm text-center animate-in fade-in zoom-in duration-500">
          
          {/* Floating App Icon with Spinning Progress Indicator */}
          <div className="relative mb-6">
            <div className="absolute inset-0 rounded-full border-2 border-slate-150 animate-ping opacity-25" />
            <div className="h-20 w-20 rounded-full border-t-2 border-l-2 border-indigo-600 animate-spin" />
            <div className="absolute inset-1.5 rounded-full overflow-hidden bg-white flex items-center justify-center p-1.5 shadow-inner">
              <img
                src="/icon.png"
                alt="ChatCRM Logo"
                className="h-full w-full object-contain animate-pulse"
              />
            </div>
          </div>

          {/* Typography & Messages */}
          <h1 className="text-xl font-bold text-slate-800 tracking-tight font-serif mb-1">
            ChatCRM
          </h1>

          {/* Micro-animated loading bar */}
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mb-3">
            <div className="bg-gradient-to-r from-indigo-500 to-blue-500 h-full rounded-full animate-loading-bar" />
          </div>
          
          <span className="text-[11px] font-semibold text-slate-500 animate-pulse">
            Initialising workspace...
          </span>
        </div>
      </main>
    );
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

  const newQuotations = quotations.filter((quotation: any) => {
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
    (entry: any) => ({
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
      { label: "Quotations", value: quotations.length, color: "bg-[#CFC8FF]" },
      { label: "Negotiation", value: negotiation, color: "bg-[#CDE0FF]" },
      { label: "Orders", value: orderCount, color: "bg-[#FFEBC9]" },
      { label: "Invoices", value: invoiceCount, color: "bg-[#D7F3DF]" },
      { label: "Paid", value: paidCount, color: "bg-[#CBEDE8]" },
    ];
  })();

  const topProductRows = (dashboard?.charts?.top_products || []).slice(0, 5);

  const isAdminUser = role === "admin" || currentUser?.role === "admin";

  const navConfig: Array<{ section: string; items: MainTab[] }> = [
    { section: "Core", items: ["overview"] },
    { section: "Communication", items: ["chat"] },
    { section: "Identity", items: ["profile"] },
    {
      section: "Sales",
      items: ["products", "quotations", "orders", "invoices"],
    },
    {
      section: "Workspace",
      items: isAdminUser ? ["search", "admin"] : ["search"],
    },
  ];

  const tabIcon: Record<MainTab, React.ReactNode> = {
    overview: <LayoutDashboard className="h-4 w-4" />,
    chat: <MessageSquare className="h-4 w-4" />,
    profile: <UserCircle className="h-4 w-4" />,
    quotations: <FileText className="h-4 w-4" />,
    orders: <ShoppingCart className="h-4 w-4" />,
    invoices: <CreditCard className="h-4 w-4" />,
    notifications: <Bell className="h-4 w-4" />,
    search: <Search className="h-4 w-4" />,
    products: <Boxes className="h-4 w-4" />,
    admin: <Users className="h-4 w-4" />,
  };

  return (
    <main
      className={cn(
        "mx-auto flex w-full max-w-full flex-col bg-[#F8F9FD]",
        activeTab === "chat"
          ? "h-screen max-h-screen overflow-hidden gap-0 p-0 lg:gap-3.5 lg:p-4"
          : "min-h-screen gap-3.5 p-3 lg:p-4 overflow-x-hidden"
      )}
      style={activeTab === "chat" ? { height: "var(--visual-height, 100dvh)" } : undefined}
    >
      {/* Mobile Top Header Bar */}
      <header className={cn(
        "lg:hidden flex items-center justify-between bg-white border-[#E7E8EE] p-3 shadow-xs border",
        activeTab === "chat" ? "rounded-none border-t-0 border-x-0" : "rounded-2xl"
      )}>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-slate-800"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <img src="/icon.png" alt="ChatCRM Logo" className="h-8 w-8 object-contain rounded-lg shrink-0" />
          <span className="font-bold text-sm text-[#191B2C]">ChatCRM</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="relative h-9 w-9 bg-white"
            onClick={() => setActiveTab("notifications")}
          >
            <Bell className="h-4 w-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex min-h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                {unreadNotificationCount}
              </span>
            )}
          </Button>
          <div className="relative">
            <button
              onClick={() => setMobileProfileDropdownOpen(!mobileProfileDropdownOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-full overflow-hidden border border-slate-200 focus:outline-none hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer"
            >
              {currentUser?.profile_photo_url ? (
                <img
                  src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-indigo-500 to-indigo-600 text-white font-bold text-xs">
                  {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                </div>
              )}
            </button>

            {mobileProfileDropdownOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMobileProfileDropdownOpen(false)} />
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-100 bg-white p-2.5 shadow-lg z-40 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="mb-2 px-2 py-1.5 border-b border-slate-50">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {currentUser?.first_name} {currentUser?.last_name}
                    </p>
                    <p className="text-[9px] text-slate-400 truncate mt-0.5">
                      {currentUser?.user_id || currentUser?.email}
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <button
                      onClick={() => {
                        setActiveTab("profile");
                        setMobileProfileDropdownOpen(false);
                      }}
                      className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      Settings
                    </button>
                    <button
                      onClick={() => {
                        signOut();
                        setMobileProfileDropdownOpen(false);
                      }}
                      className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Overlay Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/60 backdrop-blur-xs">
          <div className="relative w-64 max-w-[80vw] h-full bg-white p-4 flex flex-col justify-between shadow-2xl animate-in slide-in-from-left duration-200">
            <div>
              <div className="flex items-center justify-between mb-5 pb-2 border-b">
                <div className="flex items-center gap-2">
                  <img src="/icon.png" alt="ChatCRM Logo" className="h-8 w-8 object-contain rounded-lg shrink-0" />
                  <span className="font-bold text-[#191B2C]">ChatCRM</span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-600" onClick={() => closeOverlay("mobileMenuOpen", setMobileMenuOpen)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* User badge */}
              <div className="mb-5 bg-[#F6F7FD] p-2.5 rounded-xl border border-slate-100 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs uppercase">
                  {currentUser?.first_name?.charAt(0)}{currentUser?.last_name?.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {currentUser?.first_name} {currentUser?.last_name}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {currentUser?.user_id || currentUser?.email}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {navConfig.map((group) => {
                  const visible = group.items.filter((item) => tabs.includes(item));
                  if (!visible.length) return null;
                  return (
                    <div key={group.section}>
                      <p className="mb-1.5 px-2 text-[10px] font-medium uppercase tracking-[0.08em] text-[#8F94A9]">
                        {group.section}
                      </p>
                      <div className="space-y-0.5">
                        {visible.map((tab) => (
                          <button
                            key={tab}
                            className={cn(
                              "flex w-full items-center justify-between rounded-xl px-3 h-10 text-left text-xs font-medium capitalize transition-colors",
                              activeTab === tab
                                ? "bg-[#5A52F4] text-white"
                                : "text-[#2F344D] hover:bg-[#F3F5FF]",
                            )}
                            onClick={() => {
                              setActiveTab(tab);
                              setMobileMenuOpen(false);
                            }}
                          >
                            <span className="flex items-center gap-2">
                              {tabIcon[tab]}
                              {tab}
                            </span>
                            {tab === "notifications" &&
                              notifications.some((n) => !n.is_read) && (
                                <UiBadge
                                  variant="secondary"
                                  className="bg-white/30 text-current"
                                >
                                  {notifications.filter((n) => !n.is_read).length}
                                </UiBadge>
                              )}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          {/* Click outside backdrop to close */}
          <div className="flex-1" onClick={() => closeOverlay("mobileMenuOpen", setMobileMenuOpen)} />
        </div>
      )}

      <div className={cn(
        "flex flex-col lg:flex-row w-full flex-1 min-h-0",
        activeTab === "chat"
          ? "overflow-hidden gap-4"
          : "min-h-[calc(100vh-2rem)] gap-4"
      )}>
        {/* Navigation Sidebar */}
        <aside className={cn(
          "hidden lg:flex flex-col bg-white transition-[width] duration-300 ease-in-out shrink-0 relative rounded-2xl border border-[#E7E8EE] shadow-[0_20px_40px_rgba(23,28,38,0.06)]",
          sidebarCollapsed ? "w-[72px]" : "w-[250px]"
        )}>
          {/* Floating toggle button */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute top-8 -right-3 h-6 w-6 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center cursor-pointer hover:bg-[#F3F5FF] hover:border-indigo-300 hover:text-indigo-600 transition-all text-slate-500 focus:outline-none z-30"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3 w-3" />
            ) : (
              <ChevronLeft className="h-3 w-3" />
            )}
          </button>

          {/* Inner content wrapper with padding and overflow protection */}
          <div className="w-full h-full p-4 flex flex-col overflow-hidden">
            {/* Sidebar Header */}
            <div className={cn("mb-6 flex items-center gap-2.5 w-full", sidebarCollapsed ? "justify-center" : "")}>
              {/* Logo */}
              <img src="/icon.png" alt="ChatCRM Logo" className="h-9 w-9 object-contain rounded-xl shrink-0" />

              {/* Title & subtitle (expanded only) */}
              {!sidebarCollapsed && (
                <div className="flex-1 min-w-0 animate-in fade-in duration-200">
                  <p className="font-bold text-sm text-[#191B2C] truncate">ChatCRM</p>
                  <p className="text-[10px] text-[#7C819B] truncate">Operations</p>
                </div>
              )}
            </div>

            {/* Account badge (expanded only) */}
            {!sidebarCollapsed && (
              <div className="w-full mb-6 animate-in fade-in duration-200">
                <UiBadge
                  variant={
                    role === "business"
                      ? "success"
                      : role === "customer"
                        ? "warning"
                        : "secondary"
                  }
                  className="text-[10px] font-semibold w-full block text-center"
                >
                  {role === "business"
                    ? "Business Account"
                    : role === "customer"
                      ? "Customer Account"
                      : "Admin Account"}
                </UiBadge>
              </div>
            )}

            {/* Navigation links */}
            <div className="space-y-4 w-full">
              {navConfig.map((group) => {
                const visible = group.items.filter((item) => tabs.includes(item));
                if (!visible.length) return null;
                return (
                  <div key={group.section} className="space-y-1.5 w-full">
                    {!sidebarCollapsed && (
                      <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8F94A9] truncate animate-in fade-in duration-200">
                        {group.section}
                      </p>
                    )}
                    <div className="space-y-1 w-full">
                      {visible.map((tab) => {
                        const isActive = activeTab === tab;
                        const icon = tabIcon[tab];
                        const unreadNotifications = tab === "notifications" && notifications.some((n) => !n.is_read);
                        const unreadCount = unreadNotifications ? notifications.filter((n) => !n.is_read).length : 0;

                        return (
                          <button
                            key={tab}
                            className={cn(
                              "flex w-full items-center rounded-xl transition-colors cursor-pointer relative",
                              sidebarCollapsed
                                ? "justify-center h-10 w-10 p-0"
                                : "justify-between px-3 h-10 text-sm font-medium",
                              isActive
                                ? "bg-[#5A52F4] text-white"
                                : "text-[#2F344D] hover:bg-[#F3F5FF]"
                            )}
                            onClick={() => setActiveTab(tab)}
                            title={sidebarCollapsed ? tab.charAt(0).toUpperCase() + tab.slice(1) : undefined}
                          >
                            <span className="flex items-center gap-2">
                              {icon}
                              {!sidebarCollapsed && (
                                <span className="capitalize animate-in fade-in duration-200">{tab}</span>
                              )}
                            </span>

                            {/* Badge */}
                            {unreadCount > 0 && (
                              sidebarCollapsed ? (
                                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[8px] font-bold text-white ring-2 ring-white">
                                  {unreadCount}
                                </span>
                              ) : (
                                <UiBadge
                                  variant="secondary"
                                  className="bg-white/30 text-current"
                                >
                                  {unreadCount}
                                </UiBadge>
                              )
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Spacer to push profile to bottom */}
            <div className="flex-1" />

            {/* Profile & Action Section */}
            <div className="relative mt-4 pt-3 border-t border-slate-100 w-full shrink-0">
              {sidebarCollapsed ? (
                /* Collapsed Sidebar Bottom Section: Stacked Profile, Logout & Avatar Buttons */
                <div className="flex flex-col items-center gap-1.5 w-full">
                  {/* Profile Settings Quick Button */}
                  <button
                    onClick={() => {
                      setActiveTab("profile");
                      setProfileDropdownOpen(false);
                    }}
                    title="Profile Settings"
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-xl transition-all cursor-pointer",
                      activeTab === "profile"
                        ? "bg-[#5A52F4] text-white shadow-sm"
                        : "text-[#2F344D] hover:bg-[#F3F5FF] hover:text-[#5A52F4]"
                    )}
                  >
                    <User className="h-4.5 w-4.5" />
                  </button>

                  {/* Sign Out Quick Button */}
                  <button
                    onClick={() => {
                      signOut();
                      setProfileDropdownOpen(false);
                    }}
                    title="Sign Out"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-50 hover:text-rose-600 transition-all cursor-pointer"
                  >
                    <LogOut className="h-4.5 w-4.5" />
                  </button>

                  {/* Avatar Circle Button */}
                  <button
                    onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                    title={`${currentUser?.first_name || ""} ${currentUser?.last_name || ""}`}
                    className="relative shrink-0 p-0.5 rounded-full hover:ring-2 hover:ring-indigo-400 transition-all cursor-pointer mt-0.5"
                  >
                    <div className="h-9 w-9 rounded-full overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center">
                      {currentUser?.profile_photo_url ? (
                        <img
                          src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-500 to-indigo-600 text-white font-bold text-xs">
                          {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                        </div>
                      )}
                    </div>
                  </button>
                </div>
              ) : (
                /* Expanded Sidebar Profile Row */
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center gap-3 w-full rounded-xl hover:bg-slate-50 transition-all cursor-pointer p-2"
                >
                  <div className="relative shrink-0">
                    <div className="h-9 w-9 rounded-full overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center">
                      {currentUser?.profile_photo_url ? (
                        <img
                          src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                          alt="Profile"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-500 to-indigo-600 text-white font-bold text-xs">
                          {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 text-left animate-in fade-in duration-200">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {currentUser?.first_name} {currentUser?.last_name}
                    </p>
                    <p className="text-[9px] text-slate-400 truncate mt-0.5">
                      {currentUser?.email}
                    </p>
                  </div>
                </button>
              )}

              {/* Sidebar Profile Dropdown Menu */}
              {profileDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setProfileDropdownOpen(false)} />
                  <div className={cn(
                    "absolute bg-white border border-slate-100 rounded-2xl p-2.5 shadow-xl z-40 animate-in slide-in-from-bottom-2 duration-150 w-52",
                    sidebarCollapsed ? "left-14 bottom-0" : "left-0 bottom-12"
                  )}>
                    <div className="mb-2 px-2 py-1.5 border-b border-slate-50">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {currentUser?.first_name} {currentUser?.last_name}
                      </p>
                      <p className="text-[9px] text-slate-400 truncate">
                        {currentUser?.email}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <button
                        onClick={() => {
                          setActiveTab("profile");
                          setProfileDropdownOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <User className="h-4 w-4 text-slate-500" />
                        Settings & Profile
                      </button>
                      <button
                        onClick={() => {
                          signOut();
                          setProfileDropdownOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <LogOut className="h-4 w-4 text-rose-500" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </aside>

        {/* Action Panel Content Section */}
        <section className={cn(
          "min-w-0 flex-1 overflow-hidden",
          activeTab === "chat"
            ? "flex flex-col flex-1 min-h-0 w-full p-0 border-none rounded-none bg-transparent shadow-none"
            : "rounded-2xl border border-[#E7E8EE] bg-[#F8F9FD] p-4 shadow-[0_20px_44px_rgba(23,28,38,0.07)] md:p-6"
        )}>
          <header className={cn(
            "mb-5 flex flex-wrap items-center justify-between gap-3",
            activeTab === "chat" ? "hidden" : "flex"
          )}>
            <div>
              <p className="text-sm font-medium text-[#646C89]">
                {shellTitle(activeTab)}
              </p>
              <h1 className="text-3xl font-semibold text-[#1D2033]">
                Welcome back, {currentUser?.first_name}
              </h1>
            </div>

            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                className="relative h-10 bg-white"
                onClick={() => setActiveTab("notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                )}
              </Button>


              <div className="relative">
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex h-10 w-10 items-center justify-center rounded-full overflow-hidden border border-slate-200 focus:outline-none hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer bg-white"
                >
                  {currentUser?.profile_photo_url ? (
                    <img
                      src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                      alt="Profile"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-indigo-500 to-indigo-600 text-white font-bold text-sm">
                      {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                    </div>
                  )}
                </button>

                {profileDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setProfileDropdownOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-100 bg-white p-3 shadow-xl z-40 animate-in fade-in slide-in-from-top-2 duration-150">
                      <div className="mb-2 px-2 py-1.5 border-b border-slate-50">
                        <p className="text-xs font-bold text-slate-800 truncate">
                          {currentUser?.first_name} {currentUser?.last_name}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {currentUser?.email}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <button
                          onClick={() => {
                            setActiveTab("profile");
                            setProfileDropdownOpen(false);
                          }}
                          className="flex w-full items-center rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          Settings
                        </button>
                        <button
                          onClick={() => {
                            signOut();
                            setProfileDropdownOpen(false);
                          }}
                          className="flex w-full items-center rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          Sign Out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </header>

          {/* Render layout view targeting active tab */}
          {activeTab === "overview" && (
            <div className="animate-in fade-in duration-150 w-full h-full">
              {role === "customer" ? (
                <CustomerDashboard
                  conversations={conversations}
                  onSelectConversation={setSelectedConversation}
                  quotations={quotations}
                  orders={orders}
                  invoices={invoices}
                  dueReminders={dueReminders}
                  formatCurrency={formatCurrency}
                  formatStatusLabel={formatStatusLabel}
                  statusTone={statusTone}
                  invoiceDownloadUrl={invoiceDownloadUrl}
                  shareInvoice={shareInvoice}
                  setSelectedTab={setActiveTab}
                  onSearch={(text) => {
                    setSearchText(text);
                    runSearch();
                  }}
                  onOpenChatReminder={handleOpenChatReminder}
                />
              ) : (
                <BusinessDashboard
                  dashboard={dashboard}
                  orders={orders}
                  conversations={conversations}
                  products={products}
                  notifications={notifications}
                  quotations={quotations}
                  dueReminders={dueReminders}
                  formatCurrency={formatCurrency}
                  formatStatusLabel={formatStatusLabel}
                  statusTone={statusTone}
                  setSelectedTab={setActiveTab}
                  onSelectConversation={setSelectedConversation}
                  onOpenChatReminder={handleOpenChatReminder}
                />
              )}
            </div>
          )}

          {activeTab === "chat" && (
            <div className={cn(
              "flex flex-col lg:flex-row w-full flex-1 min-h-0 overflow-hidden relative animate-in fade-in duration-150 bg-transparent",
              selectedConversation
                ? "gap-0 lg:gap-4"
                : "gap-4"
            )}>

              {/* Left sidebar: active conversations selector */}
              {/* Left sidebar: active conversations selector */}
              <div className={cn(
                "bg-white flex flex-col h-full shrink-0 transition-all duration-300 ease-in-out",
                // If no conversation is selected, show it as the main panel
                !selectedConversation
                  ? "w-full lg:w-80 rounded-none border-x-0 border-y-0 shadow-none border-r border-slate-100 flex"
                  : cn(
                    // If conversation is selected, render as a slide-over panel on desktop when open
                    conversationsSidebarOpen
                      ? "absolute inset-y-0 left-0 z-30 w-80 border-r border-slate-100 shadow-xl flex animate-in slide-in-from-left duration-200 rounded-none"
                      : "hidden"
                  )
              )}>
                <div className="p-3 lg:py-4 lg:pr-4 lg:pl-7 space-y-0 lg:space-y-3.5 shrink-0 border-b border-slate-100 bg-slate-50/30">
                  <div className="hidden lg:flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="lg:hidden h-8 w-8 text-slate-800"
                        onClick={() => setMobileMenuOpen(true)}
                      >
                        <Menu className="h-4.5 w-4.5" />
                      </Button>
                      <h2 className="text-md font-bold text-slate-800 tracking-tight">Conversations</h2>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" onClick={() => searchChatUsers()}>
                        <Search className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="lg:hidden relative h-8 w-8 text-slate-500"
                        onClick={() => setActiveTab("notifications")}
                      >
                        <Bell className="h-4 w-4" />
                        {unreadNotificationCount > 0 && (
                          <span className="absolute -right-0.5 -top-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-rose-500 text-[8px] font-bold text-white">
                            {unreadNotificationCount}
                          </span>
                        )}
                      </Button>
                      <div className="lg:hidden relative">
                        <button
                          onClick={() => setMobileProfileDropdownOpen(!mobileProfileDropdownOpen)}
                          className="flex h-8 w-8 items-center justify-center rounded-full overflow-hidden border border-slate-200 focus:outline-none hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer"
                        >
                          {currentUser?.profile_photo_url ? (
                            <img
                              src={currentUser.profile_photo_url.startsWith("http") ? currentUser.profile_photo_url : apiUrl(currentUser.profile_photo_url)}
                              alt="Profile"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-indigo-500 to-indigo-600 text-white font-bold text-xs">
                              {((currentUser?.first_name?.charAt(0) || "") + (currentUser?.last_name?.charAt(0) || "")).toUpperCase() || "U"}
                            </div>
                          )}
                        </button>
                        {mobileProfileDropdownOpen && (
                          <>
                            <div className="fixed inset-0 z-30" onClick={() => setMobileProfileDropdownOpen(false)} />
                            <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-100 bg-white p-2.5 shadow-lg z-40 animate-in fade-in slide-in-from-top-2 duration-150">
                              <div className="mb-2 px-2 py-1.5 border-b border-slate-50">
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {currentUser?.first_name} {currentUser?.last_name}
                                </p>
                                <p className="text-[9px] text-slate-400 truncate mt-0.5">
                                  {currentUser?.user_id || currentUser?.email}
                                </p>
                              </div>
                              <div className="space-y-0.5">
                                <button
                                  onClick={() => {
                                    setActiveTab("profile");
                                    setMobileProfileDropdownOpen(false);
                                  }}
                                  className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                                >
                                  Settings
                                </button>
                                <button
                                  onClick={() => {
                                    signOut();
                                    setMobileProfileDropdownOpen(false);
                                  }}
                                  className="flex w-full items-center rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                                >
                                  Sign Out
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Search & Add partner integrated input */}
                  <div className="relative flex items-center gap-1.5 w-full">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <Input
                        placeholder="Search & add new users..."
                        value={chatListQuery}
                        onChange={(e) => {
                          const val = e.target.value;
                          setChatListQuery(val);
                          setChatQuery(val);
                          if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                          if (val.trim()) {
                            searchDebounceRef.current = setTimeout(() => {
                              searchChatUsers(val, false);
                            }, 300);
                          } else {
                            setChatResults([]);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                            searchChatUsers(chatListQuery, true);
                          }
                        }}
                        className="text-xs h-9 pl-9 bg-[#FBFBFF] border-slate-200/80 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 w-full"
                      />
                    </div>
                    <Button
                      size="sm"
                      className="h-9 px-3 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white font-semibold cursor-pointer shadow-xs hover:shadow-md transition-all border-none shrink-0"
                      onClick={() => {
                        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                        searchChatUsers(chatListQuery, true);
                      }}
                    >
                      Find Users
                    </Button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 lg:py-3 lg:pr-3 lg:pl-6 space-y-2.5 bg-slate-50/10">
                  {chatResults.map((user) => {
                    const isAlreadyContacted = conversations.some((c) => c.peer_id === user.id);
                    return (
                      <button
                        key={`search-${user.id}`}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-150 bg-[#FBFBFF] p-3 text-left text-xs hover:bg-slate-50/80 transition-all cursor-pointer gap-3"
                        onClick={() => {
                          connectUser(user);
                          setChatResults([]);
                          setChatQuery("");
                          setChatListQuery("");
                          setConversationsSidebarOpen(false);
                        }}
                      >
                        {/* Search result avatar */}
                        <div className="relative shrink-0">
                          <div className="h-8 w-8 rounded-full overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center font-bold text-xs text-indigo-600">
                            {user.profile_photo_url ? (
                              <img
                                src={user.profile_photo_url.startsWith("http") ? user.profile_photo_url : apiUrl(user.profile_photo_url)}
                                alt={user.full_name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>{(user.full_name || "U").charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-800">{user.full_name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{user.user_id}</p>
                        </div>
                        {!isAlreadyContacted && (
                          <UiBadge variant="success" className="text-[9px] shrink-0 font-bold">New</UiBadge>
                        )}
                      </button>
                    );
                  })}

                  {visibleConversations.map((c) => {
                    const isSelected = selectedConversation === c.conversation_id;
                    const peerName = c.peer_business_name || c.peer_name || "User";
                    const isOnline = onlineUsers.includes(c.peer_id);

                    return (
                      <button
                        key={c.conversation_id}
                        onClick={() => {
                          setSelectedConversation(c.conversation_id);
                          setShowMobileRecords(false);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer relative",
                          isSelected
                            ? "border-indigo-100 bg-indigo-50/30 font-semibold border-l-3 border-l-indigo-600"
                            : "border-transparent bg-transparent hover:bg-slate-50/60"
                        )}
                      >
                        {/* Initial Avatar / Profile Photo */}
                        <div className="relative shrink-0">
                          <div
                            className={cn(
                              "h-9 w-9 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shadow-xs transition-all",
                              c.peer_profile_photo_url ? "cursor-pointer hover:ring-2 hover:ring-indigo-500/20 animate-in duration-200" : "",
                              isSelected
                                ? "bg-indigo-600 text-white"
                                : "bg-gradient-to-br from-indigo-500/10 to-blue-500/10 border border-indigo-100 text-indigo-600"
                            )}
                            onClick={(e) => {
                              if (c.peer_profile_photo_url) {
                                e.stopPropagation();
                                const url = c.peer_profile_photo_url.startsWith("http")
                                  ? c.peer_profile_photo_url
                                  : apiUrl(c.peer_profile_photo_url);
                                setZoomedDp({ url, name: peerName });
                              }
                            }}
                          >
                            {c.peer_profile_photo_url ? (
                              <img
                                src={c.peer_profile_photo_url.startsWith("http") ? c.peer_profile_photo_url : apiUrl(c.peer_profile_photo_url)}
                                alt={peerName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>{peerName.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          {isOnline && (
                            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                          )}
                        </div>

                        {/* Content info */}
                        <div className="min-w-0 flex-1 flex flex-col justify-center">
                          <div className="flex items-center justify-between">
                            <span className={cn(
                              "text-xs truncate max-w-[130px]",
                              c.unread_count && c.unread_count > 0
                                ? "text-slate-900 font-extrabold"
                                : isSelected
                                  ? "text-indigo-900 font-bold"
                                  : "text-slate-800 font-semibold"
                            )}>
                              {peerName}
                            </span>
                            {c.last_message_time && (
                              <span className={cn(
                                "text-[9px] shrink-0 font-medium",
                                c.unread_count && c.unread_count > 0 ? "text-emerald-500 font-bold" : "text-slate-400"
                              )}>
                                {formatToLocaleTimeString(c.last_message_time, { hour: "2-digit", minute: "2-digit" })}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <p className={cn(
                              "text-[10px] truncate pr-2 flex-1",
                              c.unread_count && c.unread_count > 0
                                ? "text-slate-950 font-bold"
                                : "text-slate-400 font-normal"
                            )}>
                              {c.last_message_content ? (
                                <>
                                  {c.last_message_sender_id === currentUser?.id ? (
                                    <span className="text-slate-400 font-medium mr-0.5">You: </span>
                                  ) : null}
                                  {formatLastMessagePreview(c.last_message_content)}
                                </>
                              ) : (
                                <span className="italic text-slate-300">No messages yet</span>
                              )}
                            </p>
                            {c.unread_count && c.unread_count > 0 ? (
                              <span className="flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full bg-emerald-500 text-[8px] font-bold text-white shrink-0 animate-pulse">
                                {c.unread_count}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desktop slide-over backdrop overlay */}
              {selectedConversation && conversationsSidebarOpen && (
                <div
                  className="hidden lg:block absolute inset-0 bg-slate-950/20 backdrop-blur-xs z-20 cursor-pointer lg:rounded-2xl animate-fade-in"
                  onClick={() => setConversationsSidebarOpen(false)}
                />
              )}

              {/* Middle & Right: Chat Area + Chat Drawer records side-by-side */}
              {selectedConversation ? (
                <div className={cn(
                  "flex-1 flex flex-col min-h-0 overflow-hidden bg-white rounded-none border-0 shadow-none"
                )}>
                  <div className="flex-1 min-w-0 flex flex-col min-h-0">
                    <ChatHub
                      token={token}
                      currentUser={currentUser}
                      selectedConversation={selectedConversation}
                      conversations={conversations}
                      messages={messages}
                      socket={socket}
                      apiRequest={apiRequest}
                      onSendMessage={handleSendMessage}
                      onDeleteMessageLocal={handleDeleteMessageLocal}
                      onlineUsers={onlineUsers}
                      role={role}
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
                      timezone={activeTimezone}
                      onBackToList={() => {
                        closeOverlay("selectedConversation", setSelectedConversation, null);
                        setShowMobileRecords(false);
                      }}
                      onToggleRecords={() => setShowMobileRecords(!showMobileRecords)}
                      onToggleConversationsSidebar={() => setConversationsSidebarOpen(!conversationsSidebarOpen)}
                      onZoomDp={(url, name) => setZoomedDp({ url, name })}
                      chatLoading={chatLoading}
                      isOnline={isOnline}
                      isSyncing={isSyncing}
                      initialDraft={draftsCache.current[selectedConversation] || ""}
                      onDraftChange={(convId, text) => {
                        draftsCache.current[convId] = text;
                        db.saveOfflineMeta(`draft_${convId}`, text).catch(() => {});
                      }}
                      initialScrollPosition={scrollPositionCache.current[selectedConversation] || 0}
                      onScrollPositionChange={(convId, scrollTop) => {
                        scrollPositionCache.current[convId] = scrollTop;
                        db.saveOfflineMeta(`scroll_${convId}`, scrollTop).catch(() => {});
                      }}
                    />
                  </div>

                  {/* Responsive Chat Records sidebar panel wrapper */}
                  <div className={cn("fixed inset-y-0 right-0 z-50 w-80 bg-white flex flex-col h-full shadow-2xl border-l border-slate-100 transition-transform duration-300 ease-in-out transform", showMobileRecords ? "translate-x-0" : "translate-x-full")}>
                    <div className="flex items-center justify-between p-3.5 border-b bg-slate-50 shrink-0">
                      <span className="text-xs font-bold text-slate-800">Record Vault Drawer</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 cursor-pointer" onClick={() => closeOverlay("showMobileRecords", setShowMobileRecords)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex-1 overflow-y-auto">
                      <ChatDrawer
                        peerUser={{ id: selectedConversationMeta?.peer_id }}
                        role={role}
                        quotations={quotations}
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
                        onSendProductCard={handleSendProductCard}
                        onSendChatQuotation={saveChatQuotation}
                        onRequestQuotation={requestQuotationForProduct}
                        onSendDirectOrder={handleCreateDirectOrder}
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
                        formatCurrency={formatCurrency}
                        statusTone={statusTone}
                      />
                    </div>
                  </div>

                  {/* Backdrop for records drawer */}
                  {showMobileRecords && (
                    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-40" onClick={() => closeOverlay("showMobileRecords", setShowMobileRecords)} />
                  )}
                </div>
              ) : (
                <div className="hidden lg:flex flex-1 rounded-none border-0 flex flex-col items-center justify-center p-8 text-center bg-white shadow-none">
                  <div className="h-20 w-20 rounded-2xl bg-slate-50 flex items-center justify-center mb-5 border border-slate-100 shadow-xs p-3">
                    <img src="/icon.png" alt="ChatCRM Logo" className="h-full w-full object-contain" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 tracking-tight">Open a conversation to begin</h3>
                  <p className="text-xs text-slate-400 max-w-sm mt-2 leading-relaxed">
                    Select from recent chats on the left or add a partner username to start chatting.
                  </p>
                </div>
              )}
            </div>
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
            <div className="animate-in fade-in duration-150 w-full h-full">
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
            <div className="animate-in fade-in duration-150 w-full h-full">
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
            <div className="animate-in fade-in duration-150 w-full h-full">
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
            <div className="animate-in fade-in duration-150 w-full h-full">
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
              <div className="flex flex-col items-center justify-center p-8 text-center bg-white rounded-2xl border border-slate-200 m-4">
                <ShieldAlert className="h-10 w-10 text-rose-500 mb-2" />
                <h3 className="text-base font-bold text-slate-800">Access Restricted</h3>
                <p className="text-xs text-slate-500 mt-1">Admin privileges required to view this section.</p>
                <Button className="mt-3 bg-indigo-600 text-white font-bold text-xs rounded-xl cursor-pointer" onClick={() => setActiveTab("overview")}>
                  Return to Dashboard
                </Button>
              </div>
            )
          )}
        </section>
      </div>

      {/* Premium DP Lightbox/Zoom Modal */}
      {zoomedDp && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4 animate-in fade-in duration-200"
          onClick={() => closeOverlay("zoomedDp", setZoomedDp, null)}
        >
          <div
            className="relative bg-white/5 border border-white/10 rounded-3xl p-3 shadow-2xl max-w-sm md:max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-4 right-4 h-8 w-8 text-white/70 hover:text-white bg-black/20 hover:bg-black/40 rounded-full cursor-pointer p-0"
              onClick={() => closeOverlay("zoomedDp", setZoomedDp, null)}
            >
              <X className="h-4 w-4" />
            </Button>

            {/* Zoomed Image */}
            <div className="w-full aspect-square rounded-2xl overflow-hidden bg-black/40 border border-white/5 shadow-inner">
              <img
                src={zoomedDp.url}
                alt={zoomedDp.name}
                className="w-full h-full object-cover select-none animate-in zoom-in-95 duration-300"
              />
            </div>

            {/* User Title */}
            <div className="mt-3 text-center w-full px-2">
              <p className="font-bold text-sm text-white truncate">{zoomedDp.name}</p>
              <p className="text-[10px] text-white/50 mt-0.5">Profile Photo</p>
            </div>
          </div>
        </div>
      )}

      {/* Command Palette navigation modal */}
      {commandOpen && (
        <div className="command-overlay" onClick={() => closeOverlay("commandOpen", setCommandOpen)}>
          <div className="command-box" onClick={(e) => e.stopPropagation()}>
            <input
              className="soft-input"
              autoFocus
              placeholder="Jump to module..."
              value={commandQuery}
              onChange={(e) => setCommandQuery(e.target.value)}
            />
            <div className="mt-2 space-y-1">
              {commandItems.map((item) => (
                <button
                  key={item}
                  className="command-item"
                  onClick={() => {
                    setActiveTab(item);
                    setCommandOpen(false);
                    setCommandQuery("");
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* UI Confirmation Modal for Order Cancellation */}
      {cancellationConfirm && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          onClick={() => {
            setCancellationConfirm(null);
            setOrders((prev) => [...prev]);
          }}
        >
          <div
            className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xl max-w-sm w-full animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
                <CircleAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Confirm Status Change</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Order Cancellation Check</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mt-4 leading-relaxed font-medium">
              Would you like to move this status to Cancelled.
            </p>

            <div className="flex items-center justify-end gap-2.5 mt-6">
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer"
                onClick={() => {
                  setCancellationConfirm(null);
                  setOrders((prev) => [...prev]);
                }}
              >
                No, Keep
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="h-9 px-4 text-xs font-semibold text-white bg-rose-600 rounded-xl hover:bg-rose-700 transition-all shadow-xs cursor-pointer border-none"
                onClick={handleConfirmCancellation}
              >
                Yes, Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
      <InAppNotificationToast
        notification={activeToast}
        onOpenConversation={(convId) => {
          setSelectedConversation(convId);
          setActiveTab("chat");
        }}
        onClose={handleCloseToast}
      />
    </main>
  );
}
