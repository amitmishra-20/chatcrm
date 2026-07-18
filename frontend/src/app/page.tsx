"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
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
  ShoppingCart,
  Trash2,
  UserCircle,
  Users,
  X,
  Menu,
  ChevronLeft,
  ChevronRight,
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
import * as db from "@/utils/db";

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

const tabsByRole: Record<Role, MainTab[]> = {
  customer: [
    "overview", // Added Overview to Customer tabs
    "chat",
    "products",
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
};

function parseError(err: unknown): string {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (!(err instanceof Error)) return "Request failed";
  try {
    const parsed = JSON.parse(err.message);
    if (parsed?.detail)
      return typeof parsed.detail === "string"
        ? parsed.detail
        : JSON.stringify(parsed.detail);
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
  return "Admin Sphere";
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

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, []);

  const [products, setProducts] = useState<Product[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const updateNotifications = (latest: any[]) => {
    if (notifiedIdsRef.current.size > 0) {
      latest.forEach((n) => {
        if (!notifiedIdsRef.current.has(n.id)) {
          notifyBrowser(n.title, n.message);
        }
      });
    }
    const newSet = new Set<number>();
    latest.forEach((n) => newSet.add(n.id));
    notifiedIdsRef.current = newSet;
    setNotifications(latest);
  };
  const [dashboard, setDashboard] = useState<any>({});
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

  // Dynamic height recalculation helper to completely anchor inputs and clear system offsets
  useEffect(() => {
    if (typeof window === "undefined") return;

    const recalculateHeight = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty("--vh", `${vh}px`);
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
        } catch (err) {
          console.error(`Failed to sync outbox message ${item.temp_id}:`, err);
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
  const tabs = useMemo(() => tabsByRole[role], [role]);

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
        // Load messages, scroll positions, and drafts into memory cache
        for (const conv of cachedConvs) {
          const cachedMsgs = await db.getOfflineMessages(conv.conversation_id, token);
          if (cachedMsgs && cachedMsgs.length > 0) {
            messageCache.current[conv.conversation_id] = cachedMsgs;
          }
          const cachedScroll = await db.getOfflineMeta<number>(`scroll_${conv.conversation_id}`);
          if (cachedScroll !== null) {
            scrollPositionCache.current[conv.conversation_id] = cachedScroll;
          }
          const cachedDraft = await db.getOfflineMeta<string>(`draft_${conv.conversation_id}`);
          if (cachedDraft) {
            draftsCache.current[conv.conversation_id] = cachedDraft;
          }
        }
      }
      
      const lastConvId = await db.getOfflineMeta<number>("lastSelectedConversation");
      if (lastConvId) {
        setSelectedConversation(lastConvId);
        if (messageCache.current[lastConvId]) {
          setMessages(messageCache.current[lastConvId]);
          setChatLoading(false);
        }
      }
    } catch (e) {
      console.warn("Failed loading IndexedDB cache:", e);
    }

    try {
      setError("");
      const me = await apiRequest<User>("/auth/me", "GET", undefined, token);
      setCurrentUser(me);

      const profileData = await apiRequest<any>(
        "/profile/me",
        "GET",
        undefined,
        token,
      );
      setProfileForm((prev: any) => ({ ...prev, ...profileData }));

      const [q, o, inv, notif, conv, prod, dashOrAdmin, statusResp] =
        await Promise.all([
          apiRequest<Quotation[]>("/quotations", "GET", undefined, token),
          apiRequest<any[]>("/orders", "GET", undefined, token),
          apiRequest<any[]>("/invoices", "GET", undefined, token),
          apiRequest<any[]>("/notifications", "GET", undefined, token),
          apiRequest<Conversation[]>(
            "/chat/conversations",
            "GET",
            undefined,
            token,
          ),
          me.role === "business"
            ? apiRequest<Product[]>("/products", "GET", undefined, token)
            : me.role === "customer" && selectedBusinessCatalogId
              ? apiRequest<Product[]>(
                `/products?business_id=${selectedBusinessCatalogId}`,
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
        ]);

      setQuotations(q);
      setOrders(o);
      setInvoices(inv);
      updateNotifications(notif);
      setConversations(conv);
      preloadMessages(conv);
      setProducts(prod);
      setOrderStatuses(statusResp.statuses || []);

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
    if (!token || role !== "customer" || !selectedBusinessCatalogId) return;
    apiRequest<Product[]>(
      `/products?business_id=${selectedBusinessCatalogId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => setProducts(data))
      .catch(() => setProducts([]));
  }, [token, role, selectedBusinessCatalogId]);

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
      })
      .catch((e) => {
        if (activeRequestConvId.current !== currentConvId) return;
        setError(parseError(e));
        setChatLoading(false);
      });

    loadConversationQuotations(currentConvId);

    const wsUrl = apiUrl(`/chat/ws/chat/${currentConvId}?token=${token}`)
      .replace("http://", "ws://")
      .replace("https://", "wss://");
    const ws = new WebSocket(wsUrl);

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
          const senderName = conv ? (conv.peer_business_name || conv.peer_name || conv.peer_email) : "Partner";
          const alertText = `New message from ${senderName}: ${textToShow}`;

          notifyBrowser("New Chat Message", alertText);
          notifyInfo(alertText);
        }
      }
    };
    ws.onerror = () => setError("Chat socket connection failed");
    setSocket(ws);

    return () => {
      ws.close();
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
          apiRequest<any[]>("/notifications", "GET", undefined, token),
          apiRequest<Quotation[]>("/quotations", "GET", undefined, token),
          apiRequest<any[]>("/orders", "GET", undefined, token),
          apiRequest<any[]>("/invoices", "GET", undefined, token),
          role === "business"
            ? apiRequest<Product[]>("/products", "GET", undefined, token)
            : role === "customer" && selectedBusinessCatalogId
              ? apiRequest<Product[]>(
                `/products?business_id=${selectedBusinessCatalogId}`,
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
    if (q.trim().length < 2) return [] as ChatSearchUser[];
    return apiRequest<ChatSearchUser[]>(
      `/chat/users/search?q=${encodeURIComponent(q.trim())}`,
      "GET",
      undefined,
      token,
    );
  };

  const searchChatUsers = async () => {
    const result = await searchUsers(chatQuery);
    setChatResults(result);
    if (result.length) notifyInfo(`Found ${result.length} user(s)`);
    else notifyWarning("No users found");
  };

  const searchQuotationCustomers = async () => {
    const result = await searchUsers(quoteCustomerQuery);
    setQuoteCustomerResults(result.filter((u) => u.role === "customer"));
  };

  const connectUser = async (peer: ChatSearchUser) => {
    const res = await apiRequest<{ conversation_id: number }>(
      "/chat/conversations/create",
      "POST",
      { peer_id: peer.id },
      token,
    );
    await authedLoad();
    setSelectedConversation(res.conversation_id);
    setConversationsSidebarOpen(false);
  };

  const handleSendMessage = async (content: string) => {
    if (!selectedConversation) return;

    // Clear draft from database on send
    db.saveOfflineMeta(`draft_${selectedConversation}`, "").catch(() => {});

    const isSocketOpen = socket && socket.readyState === WebSocket.OPEN;
    if (!isOnline || !isSocketOpen) {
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

      setMessages((prev) => {
        const next = [...prev, pendingMsg];
        db.saveOfflineMessages(next, selectedConversation, token).catch(() => {});
        return next;
      });

      db.addToOutbox({
        temp_id: tempId,
        conversation_id: selectedConversation,
        content: content,
        timestamp: pendingMsg.created_at
      }).catch(() => {});

      notifyInfo("Message queued offline");
      return;
    }

    try {
      socket.send(content);
    } catch (err) {
      console.error("Failed to send message via socket, queuing...", err);
      // Fallback: queue if socket write fails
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

      setMessages((prev) => {
        const next = [...prev, pendingMsg];
        db.saveOfflineMessages(next, selectedConversation, token).catch(() => {});
        return next;
      });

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
        const messageText = `Hi ${quoteExtName},\n\nWe have generated Quotation #${qNum} for your request.\n\nDownload/View PDF: http://127.0.0.1:8000/quotations/${res.quotation_id}/pdf?token=${token}\n\nGenerated via ChatCRM - Grow and manage your business conversations seamlessly. Join free today!`;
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

  const updateOrderStatus = async (orderId: number, status: string) => {
    await apiRequest(
      `/orders/${orderId}/status`,
      "PATCH",
      { status },
      token,
    );
    notifySuccess(`Order status updated to ${status}`);
    await authedLoad();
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
    return apiUrl(`/invoices/${invoiceNumber}/download?token=${token}`);
  };

  const quotationDownloadUrl = (qId: number) => {
    return apiUrl(`/quotations/${qId}/pdf?token=${token}`);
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
      setProfileForm((prev: any) => ({ ...prev, company_logo_url: data.logo_url }));
      setCompanyLogoFile(null);
      await authedLoad();
    } catch (err: any) {
      notifyError(err.message || "Failed to upload company logo");
    } finally {
      setUploadingLogo(false);
    }
  };

  const saveProfile = async () => {
    await apiRequest("/profile/me", "PATCH", profileForm, token);
    notifySuccess("Profile updated");
    await authedLoad();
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
      setPayingInvoice(null);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const confirmOrderFromQuotation = async (
    quotationId: number,
    deliveryAddressInput?: string,
  ) => {
    const deliveryAddress =
      (deliveryAddressInput || "").trim() ||
      (profileForm.default_address || "").trim();
    if (!deliveryAddress) {
      notifyWarning("Delivery address is required to confirm order");
      return;
    }

    await apiRequest(
      `/quotations/${quotationId}/confirm-order`,
      "POST",
      { delivery_address: deliveryAddress },
      token,
    );
    notifySuccess("Order confirmed from quotation");
    await authedLoad();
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

    if (role !== "customer" || !businessId) {
      notifyWarning("Select a business first");
      return;
    }

    let conversationId = businessConversations.find(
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

    const text = `Quotation request for ${product.name} (${product.product_id}) | Qty: 1 | Please share best offer.`;
    await apiRequest(
      `/chat/messages/${conversationId}`,
      "POST",
      { content: text, message_type: "quotation_request" },
      token,
    );

    setSelectedConversation(conversationId);
    setActiveTab("chat");
    notifySuccess("Quotation request sent to business");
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
      <main className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center px-4 py-8 md:px-8">
        <Card className="w-full max-w-md border-[#E5E8F5]">
          <CardContent className="p-6 text-center">
            <p className="text-sm text-[#6F7898]">Loading workspace...</p>
          </CardContent>
        </Card>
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

  const navConfig: Array<{ section: string; items: MainTab[] }> = [
    { section: "Core", items: ["overview"] },
    { section: "Communication", items: ["chat"] },
    { section: "Identity", items: ["profile"] },
    {
      section: "Sales",
      items: ["products", "quotations", "orders", "invoices"],
    },
    { section: "Workspace", items: ["search", "admin"] },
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
        "mx-auto flex w-full max-w-full flex-col",
        activeTab === "chat"
          ? "fixed top-0 left-0 right-0 overflow-hidden gap-0 p-0 bg-white"
          : "min-h-screen gap-3.5 p-3 lg:p-4 overflow-x-hidden"
      )}
      style={activeTab === "chat" ? { height: "calc(var(--vh, 1vh) * 100)" } : undefined}
    >
      {/* Mobile Top Header Bar */}
      <header className={cn(
        "lg:hidden flex items-center justify-between bg-white border-[#E7E8EE] p-3 shadow-xs",
        activeTab === "chat"
          ? "rounded-none border-b border-x-0 border-t-0 shadow-none"
          : "rounded-2xl border"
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
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-linear-to-br from-[#6456F1] to-[#4A8DFF] text-white">
            <MessageSquare className="h-4.5 w-4.5" />
          </div>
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
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-linear-to-br from-[#6456F1] to-[#4A8DFF] text-white">
                    <MessageSquare className="h-4.5 w-4.5" />
                  </div>
                  <span className="font-bold text-[#191B2C]">ChatCRM</span>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-600" onClick={() => setMobileMenuOpen(false)}>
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
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <div className={cn(
        "flex flex-col lg:flex-row w-full",
        activeTab === "chat"
          ? "flex-1 min-h-0 overflow-hidden gap-0"
          : "min-h-[calc(100vh-2rem)] gap-4"
      )}>
        {/* Navigation Sidebar */}
        <aside className={cn(
          "hidden lg:flex flex-col bg-white transition-[width] duration-300 ease-in-out shrink-0 relative",
          activeTab === "chat"
            ? "rounded-none border-r border-slate-100 shadow-none"
            : "rounded-2xl border border-[#E7E8EE] shadow-[0_20px_40px_rgba(23,28,38,0.06)]",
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
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-[#6456F1] to-[#4A8DFF] text-white">
                <MessageSquare className="h-5 w-5" />
              </div>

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

            {/* Profile Section */}
            <div className="relative mt-4 pt-4 border-t border-slate-100 w-full shrink-0">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className={cn(
                  "flex items-center gap-3 w-full rounded-xl hover:bg-slate-50 transition-all cursor-pointer",
                  sidebarCollapsed ? "justify-center p-1" : "p-2"
                )}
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

                {!sidebarCollapsed && (
                  <div className="min-w-0 flex-1 text-left animate-in fade-in duration-200">
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {currentUser?.first_name} {currentUser?.last_name}
                    </p>
                    <p className="text-[9px] text-slate-400 truncate mt-0.5">
                      {currentUser?.email}
                    </p>
                  </div>
                )}
              </button>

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
                        className="flex w-full items-center rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        Settings
                      </button>
                      <button
                        onClick={() => {
                          signOut();
                          setProfileDropdownOpen(false);
                        }}
                        className="flex w-full items-center rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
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
            ? "flex flex-col flex-1 min-h-0 w-full p-0 border-none rounded-none bg-white shadow-none"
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
                />
              ) : (
                <BusinessDashboard
                  dashboard={dashboard}
                  orders={orders}
                  conversations={conversations}
                  products={products}
                  notifications={notifications}
                  quotations={quotations}
                  formatCurrency={formatCurrency}
                  formatStatusLabel={formatStatusLabel}
                  statusTone={statusTone}
                  setSelectedTab={setActiveTab}
                  onSelectConversation={setSelectedConversation}
                />
              )}
            </div>
          )}

          {activeTab === "chat" && (
            <div className={cn(
              "flex flex-col lg:flex-row w-full flex-1 min-h-0 overflow-hidden relative animate-in fade-in duration-150 bg-white",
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
                      <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" onClick={searchChatUsers}>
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
                        placeholder="Search context.."
                        value={chatListQuery}
                        onChange={(e) => {
                          setChatListQuery(e.target.value);
                          setChatQuery(e.target.value);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && chatListQuery.trim()) {
                            searchChatUsers();
                          }
                        }}
                        className="text-xs h-9 pl-9 bg-white border-slate-200 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 w-full"
                      />
                    </div>
                    {chatListQuery.trim() && (
                      <Button
                        size="sm"
                        className="h-9 px-3 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white font-semibold cursor-pointer shadow-xs hover:shadow-md transition-all border-none shrink-0"
                        onClick={searchChatUsers}
                      >
                        Add
                      </Button>
                    )}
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
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className={cn("text-xs truncate max-w-[140px]", isSelected ? "text-indigo-900 font-bold" : "text-slate-800 font-semibold")}>
                              {peerName}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 truncate mt-0.5">{c.peer_email}</p>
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
                      onBackToList={() => {
                        setSelectedConversation(null);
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
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-500 cursor-pointer" onClick={() => setShowMobileRecords(false)}>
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
                    <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-40" onClick={() => setShowMobileRecords(false)} />
                  )}
                </div>
              ) : (
                <div className="hidden lg:flex flex-1 rounded-none border-0 flex flex-col items-center justify-center p-8 text-center bg-white shadow-none">
                  <div className="h-20 w-20 rounded-full bg-slate-50 flex items-center justify-center mb-5 border border-slate-100 shadow-xs">
                    <MessageSquare className="h-8 w-8 text-indigo-500/80" />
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
            <Card className="border-[#E8EAF5] bg-white animate-in fade-in duration-150">
              <CardHeader>
                <CardTitle>Profile Vault</CardTitle>
                <CardDescription>
                  Modify personal information and corporate details.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Photo & Logo Upload Headers */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700">Profile Photo</p>
                    {profileForm.profile_photo_url && (
                      <img
                        src={profileForm.profile_photo_url.startsWith("http") ? profileForm.profile_photo_url : apiUrl(profileForm.profile_photo_url)}
                        alt="Avatar"
                        className="h-16 w-16 rounded-full object-cover border border-indigo-100"
                      />
                    )}
                    <div className="flex gap-2">
                      <Input
                        type="file"
                        accept="image/*"
                        className="text-xs max-w-[200px]"
                        onChange={(e) => setProfilePhotoFile(e.target.files?.[0] || null)}
                      />
                      <Button
                        size="sm"
                        type="button"
                        disabled={!profilePhotoFile || uploadingPhoto}
                        onClick={uploadProfilePhoto}
                      >
                        {uploadingPhoto ? "..." : "Upload"}
                      </Button>
                    </div>
                  </div>

                  {role === "business" && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700">Company Logo</p>
                      {profileForm.company_logo_url && (
                        <img
                          src={profileForm.company_logo_url.startsWith("http") ? profileForm.company_logo_url : apiUrl(profileForm.company_logo_url)}
                          alt="Logo"
                          className="h-16 w-24 object-contain border border-indigo-100 p-1 bg-white"
                        />
                      )}
                      <div className="flex gap-2">
                        <Input
                          type="file"
                          accept="image/*"
                          className="text-xs max-w-[200px]"
                          onChange={(e) => setCompanyLogoFile(e.target.files?.[0] || null)}
                        />
                        <Button
                          size="sm"
                          type="button"
                          disabled={!companyLogoFile || uploadingLogo}
                          onClick={uploadCompanyLogo}
                        >
                          {uploadingLogo ? "..." : "Upload"}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                    First Name
                    <Input
                      value={profileForm.first_name || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          first_name: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                    Last Name
                    <Input
                      value={profileForm.last_name || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          last_name: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                    Mobile Contact
                    <Input
                      value={profileForm.mobile_number || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          mobile_number: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                    Shipping/Default Address
                    <Input
                      value={profileForm.default_address || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          default_address: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                    WhatsApp Number
                    <Input
                      placeholder="e.g. +919876543210"
                      value={profileForm.whatsapp_number || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          whatsapp_number: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                    Social Platform Info
                    <Input
                      placeholder="e.g. Instagram: @mybiz, Telegram: @biz_support"
                      value={profileForm.social_platform_info || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          social_platform_info: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
                    Saved Addresses List (one per line)
                    <textarea
                      className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 text-slate-800"
                      placeholder="Add one address per line to save them for future checkouts"
                      value={profileForm.address || ""}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          address: e.target.value,
                        })
                      }
                    />
                  </label>

                  {role === "business" && (
                    <>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Business Legal Name
                        <Input
                          value={profileForm.business_name || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              business_name: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        GSTIN
                        <Input
                          value={profileForm.gst_number || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              gst_number: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Owner/Representative Name
                        <Input
                          value={profileForm.owner_name || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              owner_name: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Business Address
                        <Input
                          value={profileForm.business_address || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              business_address: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Contact Options
                        <Input
                          value={profileForm.contact_details || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              contact_details: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Bank Account Information
                        <Input
                          value={profileForm.bank_details || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              bank_details: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
                        Invoice/Quotation Footer Terms & Notes
                        <textarea
                          className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-xs shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 text-slate-800"
                          placeholder="E.g. 1. Terms of payment. 2. Warranty details. 3. Bank routing info."
                          value={profileForm.invoice_footer || ""}
                          onChange={(e) =>
                            setProfileForm({
                              ...profileForm,
                              invoice_footer: e.target.value,
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
                <Button className="w-full font-semibold py-4" onClick={saveProfile}>
                  Save Profile Settings
                </Button>
              </CardContent>
            </Card>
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
              />
            </div>
          )}

          {activeTab === "orders" && (
            <div className="animate-in fade-in duration-150 w-full h-full">
              <OrdersTab
                role={role}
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
                setPayingInvoice={setPayingInvoice}
                payAmount={payAmount}
                setPayAmount={setPayAmount}
                paymentMethod={paymentMethod}
                setPaymentMethod={setPaymentMethod}
                payInvoiceLocal={submitPayment}
                statusTone={statusTone}
              />
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-3 animate-in fade-in duration-150 w-full h-full">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div>
                  <h2 className="text-2xl font-semibold text-[#1A1C29]">Notifications</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Stay updated on sales activities and transactions.</p>
                </div>
                <div className="flex items-center gap-2">
                  <UiBadge variant="secondary">
                    {unreadNotificationCount} unread
                  </UiBadge>
                  {unreadNotificationCount > 0 && (
                    <Button variant="outline" size="sm" className="h-8 text-xs" onClick={markAllNotificationsAsRead}>
                      Mark all read
                    </Button>
                  )}
                  {notifications.length > 0 && (
                    <Button variant="destructive" size="sm" className="h-8 text-xs bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 border-none" onClick={clearAllNotifications}>
                      Clear all
                    </Button>
                  )}
                </div>
              </div>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-[#E8EAF5] bg-white p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{n.title}</p>
                    <Badge
                      text={n.is_read ? "read" : "new"}
                      tone={n.is_read ? "gray" : "teal"}
                    />
                  </div>
                  <p className="text-xs text-[#74809F]">{n.message}</p>
                  <p className="mt-1 text-[11px] text-[#98A0BC]">
                    {n.created_at
                      ? new Date(n.created_at).toLocaleString()
                      : ""}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === "search" && (
            <div className="space-y-6 animate-in fade-in duration-150 w-full h-full">
              <div>
                <h2 className="text-2xl font-semibold text-[#1A1C29]">Global Search</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Lookup client partners, active inventory products, order items, and billing invoices.</p>
              </div>

              {/* Search Bar Wrapper */}
              <div className="flex gap-2 bg-white p-2 rounded-2xl border border-[#E8EAF5] shadow-xs">
                <Input
                  className="flex-1 bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm h-10 px-2"
                  placeholder="Type to search users, products, orders, invoices..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runSearch()}
                />
                <Button className="h-10 px-6 font-bold shadow-xs bg-primary hover:bg-primary/95 text-white" onClick={runSearch}>
                  Search
                </Button>
              </div>

              {searchResult && (() => {
                const users = searchResult.users || [];
                const products = searchResult.products || [];
                const orders = searchResult.orders || [];
                const invoices = searchResult.invoices || [];

                const totalCount = users.length + products.length + orders.length + invoices.length;
                const hasResults = totalCount > 0;

                if (!hasResults) {
                  return (
                    <Card className="border-[#E8EAF5] bg-white rounded-2xl p-8 text-center max-w-md mx-auto shadow-xs">
                      <Search className="h-10 w-10 text-slate-300 animate-pulse mx-auto mb-2" />
                      <p className="font-bold text-slate-800 text-sm">No Matching Records</p>
                      <p className="text-xs text-muted-foreground mt-1">We couldn't find any results matching your search terms. Double check spelling or try a different term.</p>
                    </Card>
                  );
                }

                return (
                  <div className="space-y-4">
                    {/* Category Filter Tabs */}
                    <div className="flex flex-wrap gap-1.5 border-b pb-3">
                      {[
                        { id: "all", label: "All Results", count: totalCount },
                        { id: "users", label: "Partners", count: users.length },
                        { id: "products", label: "Catalog", count: products.length },
                        { id: "orders", label: "Orders", count: orders.length },
                        { id: "invoices", label: "Invoices", count: invoices.length }
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all",
                            searchCategory === cat.id
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                              : "bg-white border-slate-100 hover:bg-slate-50 text-slate-600"
                          )}
                          onClick={() => setSearchCategory(cat.id as any)}
                        >
                          {cat.label}
                          <span className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                            searchCategory === cat.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                          )}>
                            {cat.count}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Results Container panels */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* 1. Users segment */}
                      {(searchCategory === "all" || searchCategory === "users") && users.length > 0 && (
                        <div className="space-y-3 md:col-span-2">
                          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Partners / Users</h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {users.map((u: any) => (
                              <Card key={u.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs uppercase border border-indigo-100">
                                    {(u.first_name || "?").charAt(0)}{(u.last_name || "").charAt(0)}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-xs text-slate-800 truncate">{u.first_name} {u.last_name}</p>
                                    <p className="text-[10px] text-muted-foreground truncate">{u.user_id} • {u.email}</p>
                                    {u.business_name && (
                                      <p className="text-[10px] text-indigo-600 font-extrabold uppercase tracking-wide mt-0.5">{u.business_name}</p>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <UiBadge variant={u.role === "business" ? "success" : "warning"} className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full">
                                    {u.role}
                                  </UiBadge>
                                  {role !== "admin" && (
                                    <Button
                                      size="sm"
                                      className="h-8 text-[11px] font-bold px-3 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border-none shadow-none"
                                      onClick={() => connectUser(u)}
                                    >
                                      Chat
                                    </Button>
                                  )}
                                </div>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 2. Products segment */}
                      {(searchCategory === "all" || searchCategory === "products") && products.length > 0 && (
                        <div className="space-y-3 md:col-span-2">
                          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Inventory Products</h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {products.map((p: any) => (
                              <Card key={p.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                                    <Boxes className="h-5 w-5 text-indigo-500" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-xs text-slate-800 truncate">{p.name}</p>
                                    <p className="text-[10px] text-muted-foreground truncate">SKU: {p.sku_code || p.product_id || "N/A"} • {p.category}</p>
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="font-bold text-xs text-indigo-600">{formatCurrency(p.unit_price)}</p>
                                  <p className="text-[9px] mt-0.5 text-muted-foreground">Qty: {p.available_quantity}</p>
                                </div>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 3. Orders segment */}
                      {(searchCategory === "all" || searchCategory === "orders") && orders.length > 0 && (
                        <div className="space-y-3 md:col-span-2">
                          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Customer Orders</h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {orders.map((o: any) => (
                              <Card key={o.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                                    <ShoppingCart className="h-5 w-5 text-indigo-500" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-xs text-slate-800 truncate">Order {o.order_id}</p>
                                    <p className="text-[10px] text-muted-foreground truncate">Ship: {o.delivery_address || "-"}</p>
                                  </div>
                                </div>
                                <div className="text-right flex flex-col items-end gap-0.5 shrink-0">
                                  <UiBadge variant={statusTone(o.status) as any} className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
                                    {o.status}
                                  </UiBadge>
                                  <p className="font-extrabold text-xs text-slate-700 mt-0.5">{formatCurrency(o.total_amount)}</p>
                                </div>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* 4. Invoices segment */}
                      {(searchCategory === "all" || searchCategory === "invoices") && invoices.length > 0 && (
                        <div className="space-y-3 md:col-span-2">
                          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Billing Invoices</h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {invoices.map((i: any) => (
                              <Card key={i.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                                    <FileText className="h-5 w-5 text-indigo-500" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-xs text-slate-800 truncate">Invoice {i.invoice_number}</p>
                                    <p className="text-[10px] text-muted-foreground truncate">Order: {i.order_id}</p>
                                  </div>
                                </div>
                                <div className="text-right flex flex-col items-end gap-1 shrink-0">
                                  <UiBadge variant={statusTone(i.payment_status) as any} className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
                                    {i.payment_status}
                                  </UiBadge>
                                  <a
                                    href={invoiceDownloadUrl(i.invoice_number)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[10px] font-bold text-indigo-600 hover:underline flex items-center gap-0.5 mt-0.5"
                                  >
                                    Download PDF
                                  </a>
                                </div>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {activeTab === "admin" && role === "admin" && (
            <div className="space-y-4 animate-in fade-in duration-150 w-full h-full">
              <h2 className="text-2xl">Admin Sphere</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Kpi title="Customers" value={adminOverview?.customers ?? 0} />
                <Kpi
                  title="Businesses"
                  value={adminOverview?.businesses ?? 0}
                />
                <Kpi title="Orders" value={adminOverview?.orders ?? 0} />
                <Kpi title="Invoices" value={adminOverview?.invoices ?? 0} />
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  className="soft-input max-w-60"
                  placeholder="User numeric ID"
                  value={manageUserId}
                  onChange={(e) => setManageUserId(e.target.value)}
                />
                <button
                  className="soft-button"
                  onClick={() => manageUser("suspend")}
                >
                  Suspend
                </button>
                <button
                  className="soft-button"
                  onClick={() => manageUser("activate")}
                >
                  Activate
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Premium DP Lightbox/Zoom Modal */}
      {zoomedDp && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-md p-4 animate-in fade-in duration-200"
          onClick={() => setZoomedDp(null)}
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
              onClick={() => setZoomedDp(null)}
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
        <div className="command-overlay" onClick={() => setCommandOpen(false)}>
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
    </main>
  );
}

function Kpi({ title, value }: { title: string; value: number | string }) {
  return (
    <Card className="border-[#ECEEFA]">
      <CardHeader className="pb-2">
        <p className="text-xs uppercase tracking-wide text-[#7C819B]">
          {title}
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold text-[#191B2C]">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function Badge({
  text,
  tone = "teal",
}: {
  text: string;
  tone?: "teal" | "orange" | "gray" | "red";
}) {
  const variant =
    tone === "orange"
      ? "warning"
      : tone === "gray"
        ? "secondary"
        : tone === "red"
          ? "danger"
          : "default";
  return <UiBadge variant={variant as any}>{text}</UiBadge>;
}
