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
  const [activeTab, setActiveTab] = useState<MainTab>("overview");
  const activeTabRef = useRef<MainTab>("overview");
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);
  const [error, setError] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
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

  const [chatQuery, setChatQuery] = useState("");
  const [chatResults, setChatResults] = useState<ChatSearchUser[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<
    number | null
  >(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [socket, setSocket] = useState<WebSocket | null>(null);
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
  const [selectedQuoteCustomer, setSelectedQuoteCustomer] =
    useState<ChatSearchUser | null>(null);
  const [quoteValidity, setQuoteValidity] = useState("");
  const [quoteDiscount, setQuoteDiscount] = useState(0);
  const [quoteShipping, setQuoteShipping] = useState(0);
  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>([
    { productId: "", quantity: 1 },
  ]);

  const [chatQuoteValidity, setChatQuoteValidity] = useState("");
  const [chatQuoteDiscount, setChatQuoteDiscount] = useState(0);
  const [chatQuoteShipping, setChatQuoteShipping] = useState(0);
  const [chatQuoteLines, setChatQuoteLines] = useState<QuoteLine[]>([
    { productId: "", quantity: 1 },
  ]);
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
  const [manageUserId, setManageUserId] = useState("");
  const [selectedBusinessCatalogId, setSelectedBusinessCatalogId] = useState<
    number | null
  >(null);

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
    for (const status of orderStatuses) map[status] = [];
    for (const order of filteredOrders) {
      if (!map[order.status]) map[order.status] = [];
      map[order.status].push(order);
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
    const storedToken = localStorage.getItem("chatcrm_token");
    const storedRole = localStorage.getItem("chatcrm_role") as Role | null;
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
      setNotifications(notif);
      setConversations(conv);
      setProducts(prod);
      setOrderStatuses(statusResp.statuses || []);

      if (me.role === "admin") setAdminOverview(dashOrAdmin);
      else setDashboard(dashOrAdmin);

      if (!selectedConversation && conv.length)
        setSelectedConversation(conv[0].conversation_id);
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
    authedLoad();
  }, [token]);

  useEffect(() => {
    if (role !== "customer") return;
    if (!selectedBusinessCatalogId && businessConversations.length > 0) {
      setSelectedBusinessCatalogId(businessConversations[0].peer_id);
    }
  }, [role, businessConversations, selectedBusinessCatalogId]);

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

  // WebSocket creation and seen indicator hook
  useEffect(() => {
    if (!token || !selectedConversation) return;
    apiRequest<any[]>(
      `/chat/messages/${selectedConversation}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => setMessages(data))
      .catch((e) => setError(parseError(e)));
    loadConversationQuotations(selectedConversation);

    const wsUrl = apiUrl(`/chat/ws/chat/${selectedConversation}?token=${token}`)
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
        return;
      }
      if (msg.type === "reaction") {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id === msg.message_id) {
              let parsedPayload = { text: m.content, type: "text", reactions: {} };
              const trimmedContent = m.content ? m.content.trim() : "";
              try {
                if (trimmedContent.startsWith("{") && trimmedContent.endsWith("}")) {
                  parsedPayload = JSON.parse(trimmedContent);
                }
              } catch {}
              parsedPayload.reactions = msg.reactions;
              return {
                ...m,
                content: JSON.stringify(parsedPayload),
              };
            }
            return m;
          })
        );
        return;
      }

      setMessages((prev) => [...prev, msg]);
      
      const isSystemMsg = msg.content === "__typing__" || msg.content === "__stop_typing__" || msg.content?.startsWith("__seen__:") || msg.content?.startsWith("__delete__:");
      if (!isSystemMsg && msg.sender_id !== currentUser?.id) {
        let textToShow = msg.content;
        const trimmedContent = msg.content ? msg.content.trim() : "";
        try {
          if (trimmedContent.startsWith("{") && trimmedContent.endsWith("}")) {
            const parsed = JSON.parse(trimmedContent);
            textToShow = parsed.content || parsed.text || "Shared product/quotation";
          }
        } catch {}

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
        setNotifications(latestNotifications);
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
      apiRequest("/auth/logout", "POST", undefined, token).catch(() => {});
    }
    setToken("");
    setCurrentUser(null);
    setSelectedConversation(null);
    setMessages([]);
    localStorage.removeItem("chatcrm_token");
    localStorage.removeItem("chatcrm_refresh_token");
    localStorage.removeItem("chatcrm_role");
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
      if (refreshToken) {
        localStorage.setItem("chatcrm_refresh_token", refreshToken);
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
  };

  const handleSendMessage = (content: string) => {
    if (!socket) return;
    socket.send(content);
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
    if (!selectedQuoteCustomer) {
      notifyWarning("Select a customer first");
      return;
    }
    const items = toItems(quoteLines);
    if (!items.length) {
      notifyWarning("Add at least one valid product line");
      return;
    }
    await apiRequest(
      "/quotations",
      "POST",
      {
        customer_id: selectedQuoteCustomer.id,
        items,
        discount: quoteDiscount,
        shipping_charges: quoteShipping,
        validity_date: quoteValidity,
      },
      token,
    );
    notifySuccess("Quotation generated");
    setQuoteLines([{ productId: "", quantity: 1 }]);
    setQuoteDiscount(0);
    setQuoteShipping(0);
    setSelectedQuoteCustomer(null);
    setQuoteCustomerQuery("");
    await authedLoad();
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
    await authedLoad();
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
    <main className="mx-auto flex min-h-screen w-full max-w-full flex-col gap-4 px-4 py-3 md:px-8 md:py-5">
      <section className="grid min-h-[calc(100vh-2rem)] grid-cols-1 gap-4 lg:grid-cols-[250px_1fr]">
        
        {/* Navigation Sidebar */}
        <aside className="rounded-2xl border border-[#E7E8EE] bg-white p-4 shadow-[0_20px_40px_rgba(23,28,38,0.06)]">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-[#6456F1] to-[#4A8DFF] text-white">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-[#191B2C]">ChatCRM</p>
              <p className="text-xs text-[#7C819B]">Operations</p>
              <UiBadge
                variant={
                  role === "business"
                    ? "success"
                    : role === "customer"
                      ? "warning"
                      : "secondary"
                }
                className="mt-1"
              >
                {role === "business"
                  ? "Business Account"
                  : role === "customer"
                    ? "Customer Account"
                    : "Admin Account"}
              </UiBadge>
            </div>
          </div>
          <div className="space-y-4">
            {navConfig.map((group) => {
              const visible = group.items.filter((item) => tabs.includes(item));
              if (!visible.length) return null;
              return (
                <div key={group.section}>
                  <p className="mb-2 px-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[#8F94A9]">
                    {group.section}
                  </p>
                  <div className="space-y-1">
                    {visible.map((tab) => (
                      <button
                        key={tab}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium capitalize transition-colors",
                          activeTab === tab
                            ? "bg-linear-to-r from-[#5A52F4] to-[#6D7BFF] text-white shadow-lg"
                            : "text-[#2F344D] hover:bg-[#F3F5FF]",
                        )}
                        onClick={() => setActiveTab(tab)}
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
        </aside>

        {/* Action Panel Content Section */}
        <section className="rounded-2xl border border-[#E7E8EE] bg-[#F8F9FD] p-4 shadow-[0_20px_44px_rgba(23,28,38,0.07)] md:p-6">
          <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#646C89]">
                {shellTitle(activeTab)}
              </p>
              <h1 className="text-3xl font-semibold text-[#1D2033]">
                Welcome back, {currentUser?.first_name}
              </h1>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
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
              
              {/* Only show Revenue Overview to non-customers */}
              {role !== "customer" && (
                <div className="hidden h-10 items-center rounded-xl border border-[#E7EAF8] bg-white px-3 py-2 lg:flex">
                  <p className="text-[11px] uppercase tracking-wide text-[#7A83A3]">
                    Revenue Overview
                  </p>
                  <p className="ml-2 text-sm font-semibold text-[#1D2033]">
                    {formatCurrency(totalRevenue)}
                  </p>
                </div>
              )}
              
              <Button
                variant="outline"
                className="h-10 bg-white"
                onClick={() => setCommandOpen(true)}
              >
                Command (Ctrl+K)
              </Button>
              <Button variant="default" className="h-10" onClick={signOut}>
                Sign Out
              </Button>
            </div>
          </header>

          {/* Render layout view targeting active tab */}
          {activeTab === "overview" && (
            role === "customer" ? (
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
            )
          )}

          {activeTab === "chat" && (
            <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-14rem)] min-h-[600px] w-full">
              
              {/* Left sidebar: active conversations selector */}
              <Card className="w-full lg:w-72 border-[#E8EAF5] bg-white flex flex-col h-full shadow-sm">
                <CardHeader className="pb-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-md">Conversations</CardTitle>
                    <Button variant="outline" size="icon" className="h-7 w-7" onClick={searchChatUsers}>
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                  <Input
                    placeholder="Search chats..."
                    value={chatListQuery}
                    onChange={(e) => setChatListQuery(e.target.value)}
                    className="text-xs h-8"
                  />
                  <div className="flex items-center gap-1.5 text-xs">
                    <Input
                      placeholder="Add partner username"
                      value={chatQuery}
                      onChange={(e) => setChatQuery(e.target.value)}
                      className="h-8"
                    />
                    <Button size="sm" className="h-8" onClick={searchChatUsers}>Add</Button>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto space-y-2 pb-4">
                  {chatResults.map((user) => (
                    <button
                      key={`search-${user.id}`}
                      className="flex w-full items-center justify-between rounded-lg border border-[#E8EAF5] bg-[#FBFBFF] p-2 text-left text-xs"
                      onClick={() => {
                        connectUser(user);
                        setChatResults([]);
                        setChatQuery("");
                      }}
                    >
                      <div>
                        <p className="font-semibold">{user.full_name}</p>
                        <p className="text-[10px] text-muted-foreground">{user.user_id}</p>
                      </div>
                      <UiBadge variant="outline">Connect</UiBadge>
                    </button>
                  ))}

                  {visibleConversations.map((c) => (
                    <button
                      key={c.conversation_id}
                      onClick={() => setSelectedConversation(c.conversation_id)}
                      className={cn(
                        "flex w-full flex-col p-3 rounded-xl border text-left transition-all",
                        selectedConversation === c.conversation_id
                          ? "border-primary bg-primary/5 shadow-xs font-semibold"
                          : "border-slate-100 bg-white hover:bg-slate-50"
                      )}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs truncate max-w-[140px] text-foreground font-bold">
                          {c.peer_business_name || c.peer_name}
                        </span>
                        {selectedConversation === c.conversation_id && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground mt-0.5">{c.peer_email}</span>
                    </button>
                  ))}
                </CardContent>
              </Card>

              {/* Middle & Right: Chat Area + Chat Drawer records side-by-side */}
              {selectedConversation ? (
                <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden border border-slate-100 rounded-2xl shadow-sm">
                  <div className="flex-1 min-w-0">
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
                    />
                  </div>
                  {/* Chat Records sidebar panel */}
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
              ) : (
                <div className="flex-1 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center p-6 text-center bg-white/50">
                  <MessageSquare className="h-12 w-12 text-slate-300 animate-pulse mb-3" />
                  <p className="font-bold text-foreground">Open a conversation to begin</p>
                  <p className="text-xs text-muted-foreground max-w-xs mt-1">Select from recent chats on the left or add a username to start negotiating.</p>
                </div>
              )}

            </div>
          )}

          {activeTab === "profile" && (
            <Card className="border-[#E8EAF5] bg-white">
              <CardHeader>
                <CardTitle>Profile Vault</CardTitle>
                <CardDescription>
                  Modify personal information and corporate details.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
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
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl">Products</h2>
                {role === "business" && (
                  <Button
                    onClick={toggleAddProductForm}
                  >
                    <PackagePlus className="mr-1 h-4 w-4" /> Add Product
                  </Button>
                )}
              </div>

              {showAddProductForm && role === "business" && (
                <Card className="mb-6 border-[#E5E8F5]">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800">
                      {editingProduct ? "Edit Product" : "Add New Product"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={saveProduct} className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Unique Code ID
                        <Input
                          required
                          placeholder="iphone15"
                          value={productForm.product_id}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              product_id: e.target.value.trim(),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Product Name
                        <Input
                          required
                          placeholder="iPhone 15 Pro Max"
                          value={productForm.name}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              name: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Category
                        <Input
                          required
                          placeholder="Electronics"
                          value={productForm.category}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              category: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        SKU Reference
                        <Input
                          required
                          placeholder="SKU-MOB-01"
                          value={productForm.sku_code}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              sku_code: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
                        Description
                        <Input
                          required
                          placeholder="Write a short product description"
                          value={productForm.description}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              description: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
                        Product Image Upload
                        <div className="flex flex-wrap items-center gap-3">
                          <Input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              setProductImageFile(e.target.files?.[0] || null)
                            }
                          />
                          <span className="text-xs text-[#7B83A3]">
                            or paste external URL below
                          </span>
                        </div>
                        {productImageFile && (
                          <div className="mt-2 flex items-center gap-3 rounded-lg bg-[#F6F7FD] p-2 text-xs text-[#55608A]">
                            <ImagePlus className="h-4 w-4" />
                            <span>{productImageFile.name}</span>
                          </div>
                        )}
                        <Input
                          placeholder="https://example.com/product-image.png"
                          value={productForm.image_url}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              image_url: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Unit Price
                        <Input
                          required
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="2499"
                          value={productForm.unit_price}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              unit_price: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Tax %
                        <Input
                          required
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="18"
                          value={productForm.tax_percentage}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              tax_percentage: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Available Quantity
                        <Input
                          required
                          type="number"
                          min={0}
                          placeholder="45"
                          value={productForm.available_quantity}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              available_quantity: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <div className="md:col-span-2">
                        <Button
                          className="w-full font-semibold py-4"
                          type="submit"
                          disabled={uploadingProductImage}
                        >
                          {uploadingProductImage
                            ? "Uploading image and saving..."
                            : "Save Product"}
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              <Card className="border-[#E8EAF5]">
                <CardContent className="space-y-3 p-4">
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
                    <Input
                      placeholder="Search products..."
                      value={productSearchText}
                      onChange={(e) => setProductSearchText(e.target.value)}
                    />
                    <select
                      className="soft-input"
                      value={productCategoryFilter}
                      onChange={(e) => setProductCategoryFilter(e.target.value)}
                    >
                      <option value="all">All Categories</option>
                      {productCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                    <select
                      className="soft-input"
                      value={productStatusFilter}
                      onChange={(e) => setProductStatusFilter(e.target.value)}
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <select
                      className="soft-input"
                      value={productStockFilter}
                      onChange={(e) => setProductStockFilter(e.target.value)}
                    >
                      <option value="all">Stock Status</option>
                      <option value="in-stock">In Stock</option>
                      <option value="out-of-stock">Out Of Stock</option>
                    </select>
                    <Button variant="outline">Filters</Button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#E8EAF5]">
                    <table className="min-w-full text-sm">
                      <thead className="bg-[#F7F8FD] text-left text-xs uppercase text-[#7C85A6]">
                        <tr>
                          <th className="px-4 py-3">Product</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Price</th>
                          <th className="px-4 py-3">Stock</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedProducts.map((product) => (
                          <tr
                            key={product.id}
                            className="border-t border-[#EEF0FA] bg-white"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-10 w-10 overflow-hidden rounded-md border border-[#E8EAF5] bg-[#F3F5FB]">
                                  {product.image_url ? (
                                    <img
                                      src={
                                        String(product.image_url).startsWith(
                                          "http",
                                        )
                                          ? product.image_url
                                          : apiUrl(product.image_url)
                                      }
                                      alt={product.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : null}
                                </div>
                                <div>
                                  <p className="font-medium text-[#22263D]">
                                    {product.name}
                                  </p>
                                  <p className="text-xs text-[#74809F]">
                                    SKU:{" "}
                                    {product.sku_code || product.product_id}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <UiBadge variant="outline">
                                {product.category || "General"}
                              </UiBadge>
                            </td>
                            <td className="px-4 py-3 font-medium text-[#2A304A]">
                              {formatCurrency(Number(product.unit_price || 0))}
                            </td>
                            <td className="px-4 py-3">
                              <p
                                className={cn(
                                  "font-semibold",
                                  product.available_quantity > 0
                                    ? "text-emerald-600"
                                    : "text-rose-600",
                                )}
                              >
                                {product.available_quantity}
                              </p>
                              <p
                                className={cn(
                                  "text-xs",
                                  product.available_quantity > 0
                                    ? "text-emerald-600"
                                    : "text-rose-600",
                                )}
                              >
                                {product.available_quantity > 0
                                  ? "In Stock"
                                  : "Out Of Stock"}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <UiBadge variant={statusTone(product.status)}>
                                {product.status}
                              </UiBadge>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-1">
                                {role === "business" ? (
                                    <>
                                      <Button variant="ghost" size="icon" onClick={() => startEditProduct(product)} title="Edit Product">
                                        <Pencil className="h-4 w-4" />
                                      </Button>
                                      <Button variant="ghost" size="icon" onClick={() => updateProductStatus(product.id, product.status !== "active")} title={product.status === "active" ? "Deactivate" : "Activate"}>
                                        {product.status === "active" ? (
                                          <Eye className="h-4 w-4 text-emerald-500" />
                                        ) : (
                                          <EyeOff className="h-4 w-4 text-slate-400" />
                                        )}
                                      </Button>
                                      <Button variant="ghost" size="icon" className="text-red-500" onClick={() => deleteProduct(product.id)} title="Delete Product">
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </>
                                ) : (
                                  <Button variant="outline" size="sm" onClick={() => requestQuotationForProduct(product)}>
                                    Request Quote
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {!pagedProducts.length && (
                          <tr>
                            <td
                              className="px-4 py-8 text-center text-sm text-[#7A83A1]"
                              colSpan={6}
                            >
                              No products match the selected filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between text-sm text-[#6F7898]">
                    <p>
                      Showing{" "}
                      {(productPage - 1) * productPageSize +
                        (pagedProducts.length ? 1 : 0)}{" "}
                      to{" "}
                      {(productPage - 1) * productPageSize +
                        pagedProducts.length}{" "}
                      of {filteredProducts.length} products
                    </p>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setProductPage((p) => Math.max(1, p - 1))
                        }
                      >
                        Prev
                      </Button>
                      <span className="px-2">
                        {productPage} / {productPageCount}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setProductPage((p) =>
                            Math.min(productPageCount, p + 1),
                          )
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "quotations" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl">Quotations</h2>
                <select
                  className="soft-input max-w-[150px]"
                  value={quotationFilter}
                  onChange={(e) => setQuotationFilter(e.target.value)}
                >
                  <option value="all">All</option>
                  <option value="sent">Sent</option>
                  <option value="viewed">Viewed</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected</option>
                  <option value="counter_offer">Counter Offer</option>
                </select>
              </div>

              {role === "business" && (
                <Card className="border-[#E8EAF5] bg-white">
                  <CardHeader>
                    <CardTitle>Create Quotation</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={saveQuotation} className="space-y-3">
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        <label className="space-y-1 text-sm font-medium text-[#4C5678]">
                          Customer Username / Email Lookup
                          <Input
                            placeholder="Type user ID to search"
                            value={quoteCustomerQuery}
                            onChange={(e) => setQuoteCustomerQuery(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && searchQuotationCustomers()}
                          />
                        </label>
                        <div className="flex items-end gap-1">
                          <Button type="button" onClick={searchQuotationCustomers}>Lookup</Button>
                          {selectedQuoteCustomer && (
                            <UiBadge variant="success" className="h-9 flex items-center">
                              Selected: {selectedQuoteCustomer.full_name}
                            </UiBadge>
                          )}
                        </div>
                      </div>

                      {quoteCustomerResults.length > 0 && (
                        <div className="p-2 border border-slate-100 rounded-lg max-h-24 overflow-y-auto space-y-1">
                          {quoteCustomerResults.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                setSelectedQuoteCustomer(u);
                                setQuoteCustomerResults([]);
                              }}
                              className="w-full text-left p-1.5 hover:bg-slate-50 text-xs rounded"
                            >
                              {u.full_name} ({u.email})
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2">
                        <label className="text-xs font-semibold">Discount (INR)</label>
                        <label className="text-xs font-semibold">Shipping (INR)</label>
                        <label className="text-xs font-semibold">Validity Date</label>
                        <Input type="number" value={quoteDiscount} onChange={(e) => setQuoteDiscount(Number(e.target.value))} />
                        <Input type="number" value={quoteShipping} onChange={(e) => setQuoteShipping(Number(e.target.value))} />
                        <Input type="date" value={quoteValidity} onChange={(e) => setQuoteValidity(e.target.value)} />
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold">Lines</p>
                        {quoteLines.map((line, idx) => (
                          <div key={idx} className="flex gap-2 items-center">
                            <select
                              className="soft-input flex-1"
                              value={line.productId}
                              onChange={(e) => updateLine(idx, { productId: e.target.value }, setQuoteLines)}
                            >
                              <option value="">Select product</option>
                              {activeProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} | {formatCurrency(p.unit_price)}
                                </option>
                              ))}
                            </select>
                            <Input
                              type="number"
                              className="w-20"
                              value={line.quantity}
                              onChange={(e) => updateLine(idx, { quantity: Number(e.target.value) }, setQuoteLines)}
                            />
                            <Button type="button" variant="destructive" size="icon" onClick={() => removeLine(idx, setQuoteLines)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                        <div className="flex gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={() => addLine(setQuoteLines)}>Add Line</Button>
                          <Button type="submit" size="sm">Generate</Button>
                        </div>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              <div className="space-y-3">
                {filteredQuotations.map((q) => (
                  <Card key={q.id} className="border-border/40 shadow-xs">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between border-b pb-2">
                        <div>
                          <p className="font-bold text-sm text-foreground">{q.quotation_number}</p>
                          <p className="text-xs text-muted-foreground">Expires: {q.validity_date}</p>
                        </div>
                        <UiBadge variant={statusTone(q.status)}>{q.status}</UiBadge>
                      </div>

                      <div className="text-xs space-y-1">
                        <p><strong>Customer:</strong> {q.customer_details?.name || `ID ${q.customer_id}`}</p>
                        <p><strong>Business:</strong> {q.business_details?.name || `ID ${q.business_id}`}</p>
                        <p><strong>Total Value:</strong> <span className="font-semibold text-primary">{formatCurrency(q.total_value)}</span></p>
                      </div>

                      {/* Negotiations lists */}
                      <div className="space-y-1.5 pt-1 border-t">
                        <button
                          onClick={() => {
                            setOpenedOfferPanel(openedOfferPanel === q.id ? null : q.id);
                            if (openedOfferPanel !== q.id) loadOffers(q.id);
                          }}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          {openedOfferPanel === q.id ? "Hide negotiation panel" : "View counter offers"}
                        </button>

                        {openedOfferPanel === q.id && (
                          <div className="space-y-2 mt-2 bg-slate-50 p-3 rounded-lg border">
                            {offersByQuotation[q.id]?.map((off) => (
                              <div key={off.id} className="flex justify-between items-center text-xs p-1.5 border-b border-slate-200">
                                <div>
                                  <p><strong>{off.sender_name}</strong> ({off.sender_role})</p>
                                  <p className="text-slate-500">{off.comment}</p>
                                </div>
                                <div className="flex gap-2 items-center">
                                  <span className="font-semibold">{formatCurrency(off.proposed_amount)}</span>
                                  {off.sender_id !== currentUser?.id && q.status !== "accepted" && q.status !== "converted_to_order" && (
                                    <Button size="sm" onClick={() => finalizeOffer(q.id, off.id)}>Finalize</Button>
                                  )}
                                </div>
                              </div>
                            ))}
                            {!(offersByQuotation[q.id]?.length) && (
                              <p className="text-[11px] text-muted-foreground">No counter offers placed yet.</p>
                            )}

                            {q.status !== "accepted" && q.status !== "converted_to_order" && (
                              <div className="flex flex-wrap gap-2 pt-2 border-t">
                                <Input
                                  type="number"
                                  placeholder="Counter value"
                                  className="max-w-xs text-xs"
                                  value={offerAmount[q.id] || ""}
                                  onChange={(e) => setOfferAmount({ ...offerAmount, [q.id]: Number(e.target.value) })}
                                />
                                <Input
                                  placeholder="Comment"
                                  className="max-w-xs text-xs"
                                  value={offerComment[q.id] || ""}
                                  onChange={(e) => setOfferComment({ ...offerComment, [q.id]: e.target.value })}
                                />
                                <Button size="sm" onClick={() => placeCounterOffer(q.id)}>Send Offer</Button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {role === "customer" && q.status === "accepted" && (
                        <div className="pt-2">
                          <Input
                            placeholder="Optional shipping details"
                            className="max-w-sm text-xs mb-2"
                            id={`addr-${q.id}`}
                            value={deliveryAddressByQuotation[q.id] || ""}
                            onChange={(e) => setDeliveryAddressByQuotation({
                              ...deliveryAddressByQuotation,
                              [q.id]: e.target.value
                            })}
                          />
                          <Button size="sm" onClick={() => confirmOrderFromQuotation(q.id, deliveryAddressByQuotation[q.id])}>
                            Confirm Order
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {activeTab === "orders" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl">Orders</h2>
                <div className="flex gap-2">
                  <select
                    className="soft-input max-w-[150px]"
                    value={orderFilter}
                    onChange={(e) => setOrderFilter(e.target.value)}
                  >
                    <option value="all">All</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="in_process">In Process</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <Button variant="outline" onClick={() => setOrderView(orderView === "board" ? "list" : "board")}>
                    {orderView === "board" ? "List View" : "Board View"}
                  </Button>
                </div>
              </div>

              {orderView === "list" ? (
                <div className="space-y-2">
                  {filteredOrders.map((o) => (
                    <Card key={o.id} className="border-border/40">
                      <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-sm">{o.order_id}</p>
                          <p className="text-muted-foreground">Tracking: {o.tracking_number}</p>
                          <p className="mt-1">Address: {o.delivery_address}</p>
                        </div>
                        <div className="flex gap-3 items-center">
                          <span className="font-bold">{formatCurrency(o.total_amount)}</span>
                          <UiBadge variant={statusTone(o.status)}>{o.status}</UiBadge>
                          {(role === "business" || role === "admin") && (
                            <select
                              className="soft-input-sm max-w-[120px]"
                              value={o.status}
                              onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                            >
                              {orderStatuses.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="order-board">
                  {Object.entries(boardOrders).map(([column, items]) => (
                    <div key={column} className="order-col">
                      <div className="order-col-head pb-2 border-b">
                        <span className="font-bold uppercase tracking-wider text-[#4E5675]">{column}</span>
                        <UiBadge variant="secondary">{items.length}</UiBadge>
                      </div>
                      <div className="space-y-2 pt-2">
                        {items.map((o) => (
                          <div key={o.id} className="p-2.5 bg-white border border-slate-100 rounded-lg shadow-xs text-xs space-y-1.5">
                            <p className="font-bold text-slate-800">{o.order_id}</p>
                            <p className="text-slate-500 font-mono text-[10px]">{o.tracking_number}</p>
                            <p className="font-semibold text-primary">{formatCurrency(o.total_amount)}</p>
                            
                            {(role === "business" || role === "admin") && (
                              <select
                                className="soft-input-sm w-full"
                                value={o.status}
                                onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                              >
                                {orderStatuses.map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "invoices" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl">Invoices</h2>
                <UiBadge variant="secondary">{invoices.length} total</UiBadge>
              </div>
              {(role === "business" || role === "admin") && (
                <div className="rounded-xl border border-[#E8EAF5] bg-white p-3">
                  <p className="mb-2 text-sm font-medium text-[#4C5678]">
                    Generate new invoice
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      className="soft-input max-w-[320px]"
                      value={invoiceOrderId}
                      onChange={(e) => setInvoiceOrderId(e.target.value)}
                    >
                      <option value="">Select order</option>
                      {eligibleOrdersForInvoice.map((order) => (
                        <option key={order.id} value={order.id}>
                          {order.order_id} | {order.status} |{" "}
                          {formatCurrency(Number(order.total_amount || 0))}
                        </option>
                      ))}
                    </select>
                    <Button
                      onClick={generateInvoice}
                      disabled={!invoiceOrderId}
                    >
                      Generate PDF
                    </Button>
                  </div>
                </div>
              )}
              <div className="space-y-2">
                {invoices.map((i) => (
                  <div
                    key={i.id}
                    className="rounded-xl border border-[#E8EAF5] bg-white p-4 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#20253C] text-sm">
                          {i.invoice_number}
                        </p>
                        <p className="text-xs text-[#74809F] mt-1 space-x-2 flex items-center flex-wrap gap-1">
                          <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                            i.payment_status === "paid"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : i.payment_status === "partial"
                              ? "bg-sky-50 text-sky-700 border border-sky-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}>
                            {i.payment_status}
                          </span>
                          <span>•</span>
                          <span>Total: {formatCurrency(Number(i.grand_total || 0))}</span>
                          {Number(i.amount_paid) > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-emerald-600 font-medium">Paid: {formatCurrency(Number(i.amount_paid))}</span>
                            </>
                          )}
                          {Number(i.balance_due) > 0 && (
                            <>
                              <span>•</span>
                              <span className="text-rose-600 font-medium">Due: {formatCurrency(Number(i.balance_due))}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 md:gap-3">
                        {role === "customer" && i.payment_status !== "paid" && (
                          <Button
                            size="sm"
                            className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-3.5 shadow-2xs"
                            onClick={() => {
                              setPayingInvoice(i);
                              setPayAmount(String(i.balance_due));
                              setPaymentMethod("UPI");
                            }}
                          >
                            Pay Invoice
                          </Button>
                        )}
                        {(role === "business" || role === "admin") && (
                          <select
                            className="bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all h-9 cursor-pointer w-28 text-slate-800"
                            value={i.payment_status || "pending"}
                            onChange={(e) =>
                              updateInvoicePaymentStatus(i.id, e.target.value)
                            }
                          >
                            <option value="pending">pending</option>
                            <option value="partial">partial</option>
                            <option value="paid">paid</option>
                            <option value="overdue">overdue</option>
                          </select>
                        )}
                        <a
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 h-9 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-2xs transition-all"
                          href={invoiceDownloadUrl(i.invoice_number)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Download PDF
                        </a>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3.5 shadow-2xs gap-1.5 text-xs"
                          onClick={() => shareInvoice(i.invoice_number)}
                          disabled={sharingInvoiceId === i.invoice_number}
                        >
                          <Share2 className="h-4 w-4" />
                          {sharingInvoiceId === i.invoice_number
                            ? "Sharing..."
                            : "Share"}
                        </Button>
                        {(role === "business" || role === "admin") && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3.5 shadow-2xs text-xs"
                            onClick={() =>
                              shareInvoiceToCustomer(i.invoice_number)
                            }
                          >
                            Share to Customer
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {payingInvoice && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
              <div className="bg-white rounded-2xl border border-slate-100 max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                <div className="flex justify-between items-center pb-2 border-b">
                  <h3 className="text-lg font-bold text-slate-900">Make Payment</h3>
                  <button onClick={() => setPayingInvoice(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Invoice Number</p>
                    <p className="text-sm font-semibold text-slate-800">{payingInvoice.invoice_number}</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <p className="text-[10px] text-muted-foreground">Grand Total</p>
                      <p className="text-sm font-bold text-slate-800">{formatCurrency(payingInvoice.grand_total)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground">Balance Due</p>
                      <p className="text-sm font-bold text-rose-600">{formatCurrency(payingInvoice.balance_due)}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700">Select Payment Method</label>
                    <div className="grid grid-cols-3 gap-2">
                      {["UPI", "CARD", "NETBANKING"].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMethod(m)}
                          className={`py-2 px-3 text-xs font-bold rounded-lg border transition-all ${
                            paymentMethod === m
                              ? "bg-primary border-primary text-white shadow-sm"
                              : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {m === "UPI" ? "UPI / QR" : m === "CARD" ? "Card" : "NetBanking"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMethod === "UPI" && (
                    <div className="flex flex-col items-center justify-center p-4 bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl space-y-2">
                      <div className="h-28 w-28 bg-white border border-slate-200 rounded-lg flex items-center justify-center shadow-inner relative overflow-hidden">
                        <div className="absolute inset-2 flex flex-col justify-between items-center opacity-70">
                          <div className="flex justify-between w-full">
                            <div className="h-3 w-3 bg-slate-900" />
                            <div className="h-3 w-3 bg-slate-900" />
                          </div>
                          <div className="text-[7px] text-slate-400 font-mono tracking-tighter">SCAN TO PAY</div>
                          <div className="flex justify-between w-full">
                            <div className="h-3 w-3 bg-slate-900" />
                            <div className="h-3 w-3 bg-slate-900" />
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-500 font-medium">Scan QR using GPay, PhonePe, or PayTM</p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Payment Amount (INR)</label>
                    <div className="relative">
                      <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        className="soft-input pl-7"
                        placeholder={`Max ${payingInvoice.balance_due}`}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        max={payingInvoice.balance_due}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={() => setPayingInvoice(null)}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={submitPayment}>
                    Process Payment
                  </Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-3">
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
            <div className="space-y-4">
              <h2 className="text-2xl">Global Search</h2>
              <div className="flex gap-2">
                <input
                  className="soft-input"
                  placeholder="Search users, products, orders, invoices"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runSearch()}
                />
                <button className="soft-button" onClick={runSearch}>
                  Search
                </button>
              </div>
              {searchResult && (
                <pre className="rounded-xl bg-[#11242d] p-3 text-xs text-[#e8f3f8] overflow-auto max-h-80">
                  {JSON.stringify(searchResult, null, 2)}
                </pre>
              )}
            </div>
          )}

          {activeTab === "admin" && role === "admin" && (
            <div className="space-y-4">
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
      </section>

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
