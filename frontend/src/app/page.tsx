"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  Bell,
  Boxes,
  CircleAlert,
  CircleDollarSign,
  CreditCard,
  Ellipsis,
  Eye,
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
  UserCircle,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge as UiBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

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
  };
  business_details?: {
    name?: string;
    owner_name?: string;
    gst_number?: string;
  };
  items?: Array<{
    id: number;
    product_name: string;
    product_code: string;
    product_image?: string;
    quantity: number;
    unit_price: number;
    gst: number;
    subtotal: number;
  }>;
};

type Conversation = {
  conversation_id: number;
  peer_id: number;
  peer_name: string;
  peer_role: string;
  peer_user_id?: string;
};

type ChatSearchUser = {
  id: number;
  user_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: Role;
  business_name?: string;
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

type QuoteLine = {
  productId: string;
  quantity: number;
};

const tabsByRole: Record<Role, MainTab[]> = {
  customer: [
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
    // No-op.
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

function decodeMessageContent(content: string): any {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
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
          : "success";
  return <UiBadge variant={variant}>{text}</UiBadge>;
}

function Kpi({ title, value }: { title: string; value: number | string }) {
  return (
    <Card className="border-[hsl(var(--border))] bg-white/85 shadow-sm">
      <CardHeader className="pb-2">
        <p className="text-xs uppercase tracking-wide text-[hsl(var(--muted-foreground))]">
          {title}
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold text-[hsl(var(--foreground))]">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function MiniRevenueChart({
  data,
}: {
  data: Array<{ label: string; value: number }>;
}) {
  if (!data.length) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-[hsl(var(--muted-foreground))]">
        No revenue data available
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const max = Math.max(...data.map((d) => d.value), 1);
  const min = Math.min(...data.map((d) => d.value), 0);
  const range = max - min || 1;
  const stepX = width / Math.max(data.length - 1, 1);
  const points = data
    .map((d, i) => {
      const x = i * stepX;
      const y = height - ((d.value - min) / range) * height;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="space-y-4">
      <svg
        viewBox={`0 0 ${width} ${height + 28}`}
        className="h-52 w-full"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5B5AF0" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#5B5AF0" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((line) => (
          <line
            key={line}
            x1={0}
            y1={(height / 3) * line}
            x2={width}
            y2={(height / 3) * line}
            stroke="rgba(93, 104, 128, 0.2)"
            strokeDasharray="4 6"
          />
        ))}
        <polyline
          points={`${points} ${width},${height} 0,${height}`}
          fill="url(#revenue-fill)"
          stroke="none"
        />
        <polyline
          points={points}
          fill="none"
          stroke="#5B5AF0"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="grid grid-cols-6 gap-2 text-xs text-[hsl(var(--muted-foreground))]">
        {data.slice(-6).map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [authHydrated, setAuthHydrated] = useState(false);
  const [token, setToken] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [activeTab, setActiveTab] = useState<MainTab>("overview");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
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

  const [accountType, setAccountType] = useState<Role>("customer");
  const [registerData, setRegisterData] = useState({
    user_id: "",
    first_name: "",
    last_name: "",
    mobile_number: "",
    email: "",
    password: "",
    business_name: "",
    gst_number: "",
  });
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
  const [loginData, setLoginData] = useState({ username: "", password: "" });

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

  const [chatQuery, setChatQuery] = useState("");
  const [chatResults, setChatResults] = useState<ChatSearchUser[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<
    number | null
  >(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatMessageQuery, setChatMessageQuery] = useState("");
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
  const [invoiceAmountPaid, setInvoiceAmountPaid] = useState(0);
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

  const chatQuotePreview = useMemo(() => {
    const items = chatQuoteLines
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
      shipping: chatQuoteShipping,
      total: gross + tax + chatQuoteShipping - chatQuoteDiscount,
    };
  }, [chatQuoteLines, activeProducts, chatQuoteDiscount, chatQuoteShipping]);

  const filteredMessages = useMemo(() => {
    const query = chatMessageQuery.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter((message) => {
      const text = String(message.content || "").toLowerCase();
      const parsed = decodeMessageContent(String(message.content || ""));
      if (text.includes(query)) return true;
      if (!parsed) return false;
      return (
        String(parsed.quotation_number || "")
          .toLowerCase()
          .includes(query) ||
        String(parsed.order_id || "")
          .toLowerCase()
          .includes(query) ||
        String(parsed.status || "")
          .toLowerCase()
          .includes(query) ||
        String(parsed.note || "")
          .toLowerCase()
          .includes(query)
      );
    });
  }, [messages, chatMessageQuery]);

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

  const totalProducts = products.length;
  const activeProductCount = products.filter(
    (product) => product.status === "active",
  ).length;
  const outOfStockCount = products.filter(
    (product) => product.available_quantity <= 0,
  ).length;
  const categoryCount = productCategories.length;

  useEffect(() => {
    const storedToken = localStorage.getItem("chatcrm_token");
    const storedRole = localStorage.getItem("chatcrm_role") as Role | null;
    if (storedToken && storedRole) {
      setToken(storedToken);
      setRole(storedRole);
    }

    const savedQuoteDraft = localStorage.getItem("chatcrm_quote_draft");
    const savedChatQuoteDraft = localStorage.getItem(
      "chatcrm_chat_quote_draft",
    );
    if (savedQuoteDraft) setQuoteLines(JSON.parse(savedQuoteDraft));
    if (savedChatQuoteDraft) setChatQuoteLines(JSON.parse(savedChatQuoteDraft));
    setAuthHydrated(true);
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
    localStorage.setItem(
      "chatcrm_chat_quote_draft",
      JSON.stringify(chatQuoteLines),
    );
  }, [chatQuoteLines]);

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
    authedLoad();
  }, [token]);

  useEffect(() => {
    if (role === "customer" && activeTab === "overview") {
      setActiveTab("chat");
    }
  }, [role, activeTab]);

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
    ws.onmessage = (event) =>
      setMessages((prev) => [...prev, JSON.parse(event.data)]);
    ws.onerror = () => setError("Chat socket connection failed");
    setSocket(ws);

    return () => {
      ws.close();
      setSocket(null);
    };
  }, [selectedConversation, token]);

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

        if (selectedConversation) {
          const latestMessages = await apiRequest<any[]>(
            `/chat/messages/${selectedConversation}`,
            "GET",
            undefined,
            token,
          );
          setMessages(latestMessages);
        }
      } catch {
        // Silent polling errors; manual actions still surface API errors.
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [
    token,
    selectedConversation,
    openedOfferPanel,
    role,
    selectedBusinessCatalogId,
  ]);

  const signOut = () => {
    setToken("");
    setCurrentUser(null);
    setSelectedConversation(null);
    setMessages([]);
    localStorage.removeItem("chatcrm_token");
    localStorage.removeItem("chatcrm_role");
  };

  const doLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const form = new URLSearchParams();
      form.append("username", loginData.username.trim());
      form.append("password", loginData.password);
      const res = await apiRequest<{ access_token: string; role: Role }>(
        "/auth/login",
        "POST",
        form,
        undefined,
        { "Content-Type": "application/x-www-form-urlencoded" },
      );
      setToken(res.access_token);
      setRole(res.role);
      localStorage.setItem("chatcrm_token", res.access_token);
      localStorage.setItem("chatcrm_role", res.role);
      notifySuccess("Login successful");
    } catch (err) {
      const message = parseError(err);
      setError(message);
      notifyError(message);
    }
  };

  const doRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const payload: any = {
        ...registerData,
        user_id: registerData.user_id.trim(),
        first_name: registerData.first_name.trim(),
        last_name: registerData.last_name.trim(),
        mobile_number: registerData.mobile_number.trim(),
        email: registerData.email.trim().toLowerCase(),
        business_name: registerData.business_name.trim(),
        gst_number: registerData.gst_number.trim(),
        role: accountType,
      };
      if (accountType === "customer") {
        delete payload.business_name;
        delete payload.gst_number;
      }
      const res = await apiRequest<{ access_token: string; role: Role }>(
        "/auth/register",
        "POST",
        payload,
      );
      setToken(res.access_token);
      setRole(res.role);
      localStorage.setItem("chatcrm_token", res.access_token);
      localStorage.setItem("chatcrm_role", res.role);
      notifySuccess("Registration successful");
    } catch (err) {
      const message = parseError(err);
      setError(message);
      notifyError(message);
    }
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

  const sendChat = () => {
    if (!socket || !chatInput.trim()) return;
    socket.send(chatInput.trim());
    setChatInput("");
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
      const result = await apiRequest<{ image_url: string }>(
        "/products/upload-image",
        "POST",
        form,
        token,
      );
      return result.image_url;
    } finally {
      setUploadingProductImage(false);
    }
  };

  const invoiceDownloadUrl = (invoiceNumber: string) => {
    const encodedToken = encodeURIComponent(token);
    return apiUrl(`/invoices/${invoiceNumber}/download?token=${encodedToken}`);
  };

  const addProduct = async (e: FormEvent) => {
    e.preventDefault();
    const loadingId = notifyLoading("Saving product...");
    const uploadedImageUrl = await uploadProductImage();
    const payload = {
      ...productForm,
      image_url: uploadedImageUrl || productForm.image_url || undefined,
    };
    await apiRequest("/products", "POST", payload, token);
    toast.dismiss(loadingId);
    setProductImageFile(null);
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
    notifySuccess("Product added");
    await authedLoad();
  };

  const createQuotation = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedQuoteCustomer) return notifyWarning("Select a customer first");
    const items = toItems(quoteLines);
    if (!items.length) return notifyWarning("Add at least one product line");

    await apiRequest(
      "/quotations",
      "POST",
      {
        customer_id: selectedQuoteCustomer.id,
        validity_date: quoteValidity,
        discount: quoteDiscount,
        shipping_charges: quoteShipping,
        items,
      },
      token,
    );
    notifySuccess("Quotation generated");
    await authedLoad();
  };

  const sendQuotationInChat = async () => {
    if (!selectedConversation) return;
    const items = toItems(chatQuoteLines);
    if (!items.length)
      return notifyWarning("Add product lines for chat quotation");

    const res = await apiRequest<any>(
      `/chat/conversations/${selectedConversation}/quotations`,
      "POST",
      {
        validity_date: chatQuoteValidity,
        discount: chatQuoteDiscount,
        shipping_charges: chatQuoteShipping,
        items,
      },
      token,
    );
    if (res.chat_message) setMessages((prev) => [...prev, res.chat_message]);
    notifySuccess(`Quotation ${res.quotation_number} sent`);
    await loadConversationQuotations(selectedConversation);
    await authedLoad();
  };

  const sendOffer = async (quotationId: number) => {
    const quotation = quotations.find((q) => q.id === quotationId);
    if (
      quotation &&
      [
        "accepted",
        "rejected",
        "expired",
        "converted_to_order",
        "closed",
      ].includes(quotation.status)
    ) {
      notifyWarning("Quotation already finalized. Counter offer is disabled.");
      return;
    }
    if (!offerAmount[quotationId] || Number(offerAmount[quotationId]) <= 0) {
      notifyWarning("Enter a valid offer amount");
      return;
    }

    await apiRequest(
      `/quotations/${quotationId}/negotiate`,
      "POST",
      {
        proposed_amount: offerAmount[quotationId],
        comment: offerComment[quotationId] || "",
      },
      token,
    );
    await loadOffers(quotationId);
    await authedLoad();
    notifySuccess("Counter offer sent");
  };

  const finalizeOffer = async (quotationId: number, negotiationId: number) => {
    await apiRequest(
      `/quotations/${quotationId}/finalize`,
      "POST",
      { negotiation_id: negotiationId },
      token,
    );
    await loadOffers(quotationId);
    await authedLoad();
    notifySuccess("Offer accepted");
  };

  const respondQuotation = async (
    quotationId: number,
    action: "accept" | "reject",
  ) => {
    await apiRequest(
      `/quotations/${quotationId}/respond`,
      "POST",
      { action },
      token,
    );
    await authedLoad();
    notifySuccess(`Quotation ${action}`);
  };

  const updateOrderStatus = async (orderId: number) => {
    const statusValue = orderStatusMap[orderId];
    if (!statusValue) return;
    await apiRequest(
      `/orders/${orderId}/status`,
      "PATCH",
      { status: statusValue },
      token,
    );
    await authedLoad();
  };

  const generateInvoice = async () => {
    if (!invoiceOrderId.trim()) return;
    const result = await apiRequest<{ invoice_number: string }>(
      `/invoices/generate/${Number(invoiceOrderId)}`,
      "POST",
      { amount_paid: Number(invoiceAmountPaid || 0) },
      token,
    );
    notifySuccess(`Invoice ${result.invoice_number} generated`);
    setInvoiceAmountPaid(0);
    await authedLoad();
  };

  const runSearch = async () => {
    if (!searchText.trim()) return setSearchResult(null);
    const result = await apiRequest(
      `/search?q=${encodeURIComponent(searchText)}`,
      "GET",
      undefined,
      token,
    );
    setSearchResult(result);
  };

  const markRead = async (id: number) => {
    await apiRequest(`/notifications/${id}/read`, "PATCH", undefined, token);
    await authedLoad();
  };

  const markAllNotificationsRead = async () => {
    await apiRequest("/notifications/read-all", "PATCH", undefined, token);
    await authedLoad();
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
    if (role !== "customer" || !selectedBusinessCatalogId) {
      notifyWarning("Select a business first");
      return;
    }

    let conversationId = businessConversations.find(
      (conversation) => conversation.peer_id === selectedBusinessCatalogId,
    )?.conversation_id;

    if (!conversationId) {
      const created = await apiRequest<{ conversation_id: number }>(
        "/chat/conversations/create",
        "POST",
        { peer_id: selectedBusinessCatalogId },
        token,
      );
      conversationId = created.conversation_id;
    }

    const text = `Quotation request for ${product.name} (${product.product_id}) | Qty: 1 | Please share best offer.`;
    await apiRequest(
      `/chat/messages/${conversationId}`,
      "POST",
      { content: text, message_type: "text" },
      token,
    );

    setSelectedConversation(conversationId);
    setActiveTab("chat");
    notifySuccess("Quotation request sent to business");
    await authedLoad();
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

  if (!token) {
    return (
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 md:px-8">
        <section className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Card className="overflow-hidden border-none bg-linear-to-br from-[#2A2455] via-[#3446B5] to-[#5A52F4] text-white shadow-2xl">
            <CardContent className="space-y-5 p-8 md:p-10">
              <UiBadge variant="secondary" className="bg-white/20 text-white">
                CHATCRM 2.0
              </UiBadge>
              <h1 className="text-4xl font-semibold leading-tight md:text-5xl">
                Conversational CRM for Quotations, Orders, and Revenue Ops
              </h1>
              <p className="max-w-lg text-white/80">
                Run your entire sales workflow from chat to invoice with live
                negotiations, smart order tracking, and KPI-driven dashboards.
              </p>
            </CardContent>
          </Card>
          <div className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Login</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={doLogin} className="space-y-3">
                  <Input
                    placeholder="User ID or Email"
                    value={loginData.username}
                    onChange={(e) =>
                      setLoginData({ ...loginData, username: e.target.value })
                    }
                  />
                  <Input
                    type="password"
                    placeholder="Password"
                    value={loginData.password}
                    onChange={(e) =>
                      setLoginData({ ...loginData, password: e.target.value })
                    }
                  />
                  <Button
                    className="h-11 w-full bg-linear-to-r from-[#5A52F4] to-[#4A8DFF] text-white shadow-md hover:brightness-110"
                    type="submit"
                  >
                    Login
                  </Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Create Account</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={doRegister} className="space-y-3">
                  <select
                    className="soft-input"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as Role)}
                  >
                    <option value="customer">Customer</option>
                    <option value="business">Business</option>
                  </select>
                  <Input
                    placeholder="User ID"
                    value={registerData.user_id}
                    onChange={(e) =>
                      setRegisterData({
                        ...registerData,
                        user_id: e.target.value,
                      })
                    }
                  />
                  <div className="grid gap-3 md:grid-cols-2">
                    <Input
                      placeholder="First Name"
                      value={registerData.first_name}
                      onChange={(e) =>
                        setRegisterData({
                          ...registerData,
                          first_name: e.target.value,
                        })
                      }
                    />
                    <Input
                      placeholder="Last Name"
                      value={registerData.last_name}
                      onChange={(e) =>
                        setRegisterData({
                          ...registerData,
                          last_name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <Input
                    placeholder="Mobile"
                    value={registerData.mobile_number}
                    onChange={(e) =>
                      setRegisterData({
                        ...registerData,
                        mobile_number: e.target.value,
                      })
                    }
                  />
                  <Input
                    placeholder="Email"
                    value={registerData.email}
                    onChange={(e) =>
                      setRegisterData({
                        ...registerData,
                        email: e.target.value,
                      })
                    }
                  />
                  {accountType === "business" && (
                    <div className="grid gap-3 md:grid-cols-2">
                      <Input
                        placeholder="Business Name"
                        value={registerData.business_name}
                        onChange={(e) =>
                          setRegisterData({
                            ...registerData,
                            business_name: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="GST Number"
                        value={registerData.gst_number}
                        onChange={(e) =>
                          setRegisterData({
                            ...registerData,
                            gst_number: e.target.value,
                          })
                        }
                      />
                    </div>
                  )}
                  <Input
                    type="password"
                    placeholder="Password"
                    value={registerData.password}
                    onChange={(e) =>
                      setRegisterData({
                        ...registerData,
                        password: e.target.value,
                      })
                    }
                  />
                  <Button
                    className="h-11 w-full bg-linear-to-r from-[#5A52F4] to-[#4A8DFF] text-white shadow-md hover:brightness-110"
                    type="submit"
                  >
                    Create Account
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </section>
        {error && <p className="feedback-error">{error}</p>}
      </main>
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
    <main className="mx-auto flex min-h-screen w-full max-w-screen-2xl flex-col gap-4 px-3 py-3 md:px-6 md:py-5">
      <section className="grid min-h-[calc(100vh-2rem)] grid-cols-1 gap-4 lg:grid-cols-[250px_1fr]">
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
              <div className="hidden h-10 items-center rounded-xl border border-[#E7EAF8] bg-white px-3 py-2 lg:flex">
                <p className="text-[11px] uppercase tracking-wide text-[#7A83A3]">
                  Revenue Overview
                </p>
                <p className="ml-2 text-sm font-semibold text-[#1D2033]">
                  {formatCurrency(totalRevenue)}
                </p>
              </div>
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

          {activeTab === "overview" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Card className="border-[#ECEEFA]">
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <p className="text-sm text-[#70779A]">Total Revenue</p>
                      <p className="mt-2 text-3xl font-semibold text-[#191B2C]">
                        {formatCurrency(totalRevenue)}
                      </p>
                      <p className="mt-1 text-xs text-emerald-600">
                        Live aggregate
                      </p>
                    </div>
                    <span className="rounded-xl bg-[#EFEAFF] p-2 text-[#5A52F4]">
                      <CircleDollarSign className="h-5 w-5" />
                    </span>
                  </CardContent>
                </Card>
                <Card className="border-[#ECEEFA]">
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <p className="text-sm text-[#70779A]">New Quotations</p>
                      <p className="mt-2 text-3xl font-semibold text-[#191B2C]">
                        {newQuotations}
                      </p>
                      <p className="mt-1 text-xs text-emerald-600">
                        Current month
                      </p>
                    </div>
                    <span className="rounded-xl bg-[#E9F2FF] p-2 text-[#3C7BFF]">
                      <FileText className="h-5 w-5" />
                    </span>
                  </CardContent>
                </Card>
                <Card className="border-[#ECEEFA]">
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <p className="text-sm text-[#70779A]">Orders Completed</p>
                      <p className="mt-2 text-3xl font-semibold text-[#191B2C]">
                        {completedOrders}
                      </p>
                      <p className="mt-1 text-xs text-emerald-600">
                        Delivered and confirmed
                      </p>
                    </div>
                    <span className="rounded-xl bg-[#E8F8ED] p-2 text-[#2EA85E]">
                      <ShoppingCart className="h-5 w-5" />
                    </span>
                  </CardContent>
                </Card>
                <Card className="border-[#ECEEFA]">
                  <CardContent className="flex items-start justify-between p-5">
                    <div>
                      <p className="text-sm text-[#70779A]">Unpaid Invoices</p>
                      <p className="mt-2 text-3xl font-semibold text-[#191B2C]">
                        {unpaidInvoices.length}
                      </p>
                      <p className="mt-1 text-xs text-rose-600">
                        {formatCurrency(unpaidAmount)}
                      </p>
                    </div>
                    <span className="rounded-xl bg-[#FFEAF0] p-2 text-[#E04476]">
                      <CreditCard className="h-5 w-5" />
                    </span>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.3fr_1fr]">
                <Card className="border-[#ECEEFA]">
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <CardTitle>Revenue Overview</CardTitle>
                    <UiBadge variant="outline">This Month</UiBadge>
                  </CardHeader>
                  <CardContent>
                    <MiniRevenueChart data={revenueSeries} />
                  </CardContent>
                </Card>

                <Card className="border-[#ECEEFA]">
                  <CardHeader>
                    <CardTitle>Sales Funnel</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {funnelStats.map((item, index) => {
                      const max = Math.max(
                        ...funnelStats.map((f) => f.value),
                        1,
                      );
                      const width = Math.max(
                        18,
                        Math.round((item.value / max) * (100 - index * 7)),
                      );
                      return (
                        <div
                          key={item.label}
                          className="grid grid-cols-[110px_1fr_48px] items-center gap-3"
                        >
                          <p className="text-sm text-[#646C89]">{item.label}</p>
                          <div className="h-8 rounded-lg bg-[#F0F2FA] p-1">
                            <div
                              className={cn("h-full rounded-md", item.color)}
                              style={{ width: `${width}%` }}
                            />
                          </div>
                          <p className="text-right text-sm font-semibold text-[#1D2033]">
                            {item.value}
                          </p>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <Card className="border-[#ECEEFA]">
                  <CardHeader className="pb-2">
                    <CardTitle>Recent Activity</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {notifications.slice(0, 8).map((n) => (
                      <div
                        key={n.id}
                        className="grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-lg border border-[#ECEEFA] bg-white px-3 py-2"
                      >
                        <Badge
                          text={n.is_read ? "read" : "new"}
                          tone={n.is_read ? "gray" : "teal"}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold">{n.title}</p>
                          <p className="truncate text-xs text-[#70779A]">
                            {n.message}
                          </p>
                        </div>
                        <p className="text-xs text-[#9AA0B6]">#{n.id}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border-[#ECEEFA]">
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle>Top Products</CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveTab("products")}
                    >
                      View All
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {topProductRows.length > 0 ? (
                      topProductRows.map((product: any) => (
                        <div
                          key={product.name}
                          className="flex items-center justify-between rounded-lg border border-[#ECEEFA] bg-white px-3 py-2"
                        >
                          <div>
                            <p className="font-medium text-[#1D2033]">
                              {product.name}
                            </p>
                            <p className="text-xs text-[#70779A]">
                              {product.count} tracked items
                            </p>
                          </div>
                          <UiBadge variant="outline">{product.count}</UiBadge>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-lg border border-dashed border-[#DADDF0] bg-white p-6 text-center text-sm text-[#7E84A0]">
                        No top product data yet. Add products and orders to
                        populate this panel.
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("chat")}
                      >
                        Open Chat
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("quotations")}
                      >
                        Create Quotation
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("orders")}
                      >
                        Manage Orders
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("notifications")}
                      >
                        Notifications
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {activeTab === "chat" && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[340px_1fr]">
              <Card className="border-[#E8EAF5] bg-white">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle>Chats</CardTitle>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={searchChatUsers}
                    >
                      <SearchCheck className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    {[
                      { key: "all", label: "All" },
                      { key: "unread", label: "Unread" },
                      { key: "starred", label: "Starred" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-medium",
                          chatPanelTab === tab.key
                            ? "bg-[#EEE8FF] text-[#5A52F4]"
                            : "bg-[#F6F7FB] text-[#67708F]",
                        )}
                        onClick={() =>
                          setChatPanelTab(
                            tab.key as "all" | "unread" | "starred",
                          )
                        }
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Input
                      placeholder="Search conversations..."
                      value={chatListQuery}
                      onChange={(e) => setChatListQuery(e.target.value)}
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={searchChatUsers}
                    >
                      <ArrowUpDown className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <Input
                      placeholder="Find users to chat"
                      value={chatQuery}
                      onChange={(e) => setChatQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && searchChatUsers()}
                    />
                    <Button onClick={searchChatUsers}>Find</Button>
                  </div>
                </CardHeader>
                <CardContent className="max-h-[560px] space-y-2 overflow-auto">
                  {chatResults.slice(0, 4).map((user) => (
                    <button
                      key={`search-${user.id}`}
                      className="flex w-full items-center justify-between rounded-xl border border-[#E8EAF5] bg-[#FBFBFF] p-3 text-left"
                      onClick={() => connectUser(user)}
                    >
                      <div>
                        <p className="font-medium text-[#22263D]">
                          {user.full_name}
                        </p>
                        <p className="text-xs text-[#7680A0]">{user.user_id}</p>
                      </div>
                      <UiBadge variant="outline">Connect</UiBadge>
                    </button>
                  ))}

                  {visibleConversations.map((conversation) => (
                    <button
                      key={conversation.conversation_id}
                      className={cn(
                        "flex w-full items-start justify-between rounded-xl border p-3 text-left transition-colors",
                        selectedConversation === conversation.conversation_id
                          ? "border-[#CFC6FF] bg-[#F4F1FF]"
                          : "border-[#E8EAF5] bg-white hover:bg-[#F8F9FF]",
                      )}
                      onClick={() =>
                        setSelectedConversation(conversation.conversation_id)
                      }
                    >
                      <div>
                        <p className="font-semibold text-[#1F2338]">
                          {conversation.peer_name}
                        </p>
                        <p className="text-xs text-[#7A83A1]">
                          {conversation.peer_user_id || conversation.peer_role}
                        </p>
                      </div>
                      {selectedConversation ===
                        conversation.conversation_id && (
                        <UiBadge
                          variant="secondary"
                          className="bg-[#DCD5FF] text-[#4C45D8]"
                        >
                          Active
                        </UiBadge>
                      )}
                    </button>
                  ))}
                </CardContent>
              </Card>

              <Card className="border-[#E8EAF5] bg-white">
                <CardHeader className="border-b border-[#EEF0FA] pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>
                        {selectedConversationMeta?.peer_name ||
                          "Select a conversation"}
                      </CardTitle>
                      <p className="text-sm text-[#6E7797]">
                        {selectedConversationMeta
                          ? selectedConversationMeta.peer_role
                          : "No active chat"}
                      </p>
                    </div>
                    <Input
                      className="w-full max-w-xs"
                      placeholder="Search in this chat..."
                      value={chatMessageQuery}
                      onChange={(e) => setChatMessageQuery(e.target.value)}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 p-4">
                  <div className="h-[430px] space-y-3 overflow-auto rounded-xl bg-[#FCFCFF] p-3">
                    {filteredMessages.map((message) => {
                      const parsed =
                        message.message_type === "quotation" ||
                        message.message_type === "quotation_update"
                          ? decodeMessageContent(message.content)
                          : null;
                      const own = message.sender_id === currentUser?.id;
                      return (
                        <div
                          key={`${message.id}-${message.created_at}`}
                          className={cn(
                            "flex",
                            own ? "justify-end" : "justify-start",
                          )}
                        >
                          <div
                            className={cn(
                              "max-w-[78%] rounded-2xl px-4 py-3 text-sm shadow-sm",
                              own
                                ? "bg-[#ECE8FF] text-[#2B2F47]"
                                : "bg-white text-[#252A43]",
                            )}
                          >
                            {parsed ? (
                              <div className="space-y-1">
                                <p className="font-semibold">
                                  {parsed.event === "order_confirmed"
                                    ? `Order ${parsed.order_id || ""}`
                                    : `Quotation ${parsed.quotation_number || ""}`}
                                </p>
                                <p>
                                  Total:{" "}
                                  {formatCurrency(
                                    Number(parsed.total_value || 0),
                                  )}
                                </p>
                                <p className="text-xs text-[#737B99]">
                                  Status: {parsed.status}
                                </p>
                                {parsed.note && (
                                  <p className="text-xs text-[#737B99]">
                                    {parsed.note}
                                  </p>
                                )}
                                {parsed.delivery_address && (
                                  <p className="text-xs text-[#737B99]">
                                    Delivery: {parsed.delivery_address}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p>{message.content}</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-[#E6E8F4] bg-white p-2">
                    <Button variant="ghost" size="icon">
                      <Paperclip className="h-4 w-4" />
                    </Button>
                    <Input
                      className="border-0 shadow-none focus-visible:ring-0"
                      placeholder="Type a message..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendChat()}
                      disabled={!selectedConversation}
                    />
                    <Button onClick={sendChat} disabled={!selectedConversation}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>

                  {role === "business" &&
                    selectedConversationMeta?.peer_role === "customer" && (
                      <div className="rounded-2xl border border-[#E3E7FA] bg-linear-to-br from-white to-[#F6F8FF] p-4 shadow-sm">
                        <h3 className="mb-2 text-sm font-semibold text-[#2B2F47]">
                          Quick Quotation
                        </h3>
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                          <Input
                            placeholder="Validity YYYY-MM-DD"
                            value={chatQuoteValidity}
                            onChange={(e) =>
                              setChatQuoteValidity(e.target.value)
                            }
                          />
                          <Input
                            type="number"
                            placeholder="Discount"
                            value={chatQuoteDiscount}
                            onChange={(e) =>
                              setChatQuoteDiscount(Number(e.target.value))
                            }
                          />
                          <Input
                            type="number"
                            placeholder="Shipping"
                            value={chatQuoteShipping}
                            onChange={(e) =>
                              setChatQuoteShipping(Number(e.target.value))
                            }
                          />
                        </div>
                        <div className="mt-2 space-y-2">
                          {chatQuoteLines.map((line, index) => (
                            <div
                              key={`chat-line-${index}`}
                              className="grid grid-cols-[1fr_110px_50px] gap-2"
                            >
                              <select
                                className="soft-input"
                                value={line.productId}
                                onChange={(e) =>
                                  updateLine(
                                    index,
                                    { productId: e.target.value },
                                    setChatQuoteLines,
                                  )
                                }
                              >
                                <option value="">Select product</option>
                                {activeProducts.map((product) => (
                                  <option key={product.id} value={product.id}>
                                    {product.name} ({product.product_id})
                                  </option>
                                ))}
                              </select>
                              <Input
                                type="number"
                                min={1}
                                value={line.quantity}
                                onChange={(e) =>
                                  updateLine(
                                    index,
                                    { quantity: Number(e.target.value) },
                                    setChatQuoteLines,
                                  )
                                }
                              />
                              <Button
                                variant="outline"
                                onClick={() =>
                                  removeLine(index, setChatQuoteLines)
                                }
                              >
                                X
                              </Button>
                            </div>
                          ))}
                        </div>
                        <div className="mt-2 flex gap-2">
                          <Button
                            variant="outline"
                            onClick={() => addLine(setChatQuoteLines)}
                          >
                            Add
                          </Button>
                          <Button onClick={sendQuotationInChat}>
                            Send Quotation
                          </Button>
                        </div>
                        <div className="mt-2 rounded-lg border border-[#E8EAF5] bg-white p-2 text-xs text-[#56618A]">
                          <p>
                            Subtotal: {formatCurrency(chatQuotePreview.gross)}
                          </p>
                          <p>GST: {formatCurrency(chatQuotePreview.tax)}</p>
                          <p>
                            Shipping:{" "}
                            {formatCurrency(chatQuotePreview.shipping)}
                          </p>
                          <p className="font-semibold">
                            Total: {formatCurrency(chatQuotePreview.total)}
                          </p>
                        </div>
                      </div>
                    )}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "profile" && (
            <div className="space-y-4">
              <Card className="border-[#E8EAF5] bg-white">
                <CardHeader>
                  <CardTitle>
                    {role === "business"
                      ? "Business Profile"
                      : "Customer Profile"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {role === "customer" && (
                    <>
                      <Input
                        placeholder="Profile Photo URL"
                        value={profileForm.profile_photo_url || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            profile_photo_url: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="Name"
                        value={`${profileForm.first_name || ""} ${profileForm.last_name || ""}`.trim()}
                        onChange={(e) => {
                          const [firstName, ...rest] =
                            e.target.value.split(" ");
                          setProfileForm({
                            ...profileForm,
                            first_name: firstName || "",
                            last_name: rest.join(" ") || "",
                          });
                        }}
                      />
                      <Input value={profileForm.email || ""} disabled />
                      <Input
                        placeholder="Mobile Number"
                        value={profileForm.mobile_number || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            mobile_number: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="Default Address"
                        value={profileForm.default_address || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            default_address: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="GST (Optional)"
                        value={profileForm.gst_number || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            gst_number: e.target.value,
                          })
                        }
                      />
                    </>
                  )}

                  {role === "business" && (
                    <>
                      <Input
                        placeholder="Company Logo URL"
                        value={profileForm.company_logo_url || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            company_logo_url: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="Company Name"
                        value={profileForm.business_name || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            business_name: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="Owner Name"
                        value={profileForm.owner_name || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            owner_name: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="Business Address"
                        value={profileForm.business_address || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            business_address: e.target.value,
                            default_address: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="GST Number"
                        value={profileForm.gst_number || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            gst_number: e.target.value,
                          })
                        }
                      />
                      <Input
                        placeholder="Contact Details"
                        value={profileForm.contact_details || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            contact_details: e.target.value,
                          })
                        }
                      />
                      <Input
                        className="md:col-span-2"
                        placeholder="Bank Details (Optional)"
                        value={profileForm.bank_details || ""}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            bank_details: e.target.value,
                          })
                        }
                      />
                    </>
                  )}

                  <div className="md:col-span-2">
                    <Button onClick={saveProfile} className="w-full md:w-auto">
                      Save Profile
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "quotations" && (
            <div className="space-y-4">
              {role === "business" && (
                <div className="neo-subpanel p-3">
                  <h3 className="text-lg">Create Quotation</h3>
                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-[1fr_auto]">
                    <input
                      className="soft-input"
                      placeholder="Search customer"
                      value={quoteCustomerQuery}
                      onChange={(e) => setQuoteCustomerQuery(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" && searchQuotationCustomers()
                      }
                    />
                    <button
                      className="soft-button"
                      onClick={searchQuotationCustomers}
                    >
                      Find Customer
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {quoteCustomerResults.map((u) => (
                      <button
                        key={u.id}
                        className={`neo-item text-left ${selectedQuoteCustomer?.id === u.id ? "ring-2 ring-[#7ad0c4]" : ""}`}
                        onClick={() => setSelectedQuoteCustomer(u)}
                      >
                        <p className="font-semibold">{u.full_name}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {u.user_id}
                        </p>
                      </button>
                    ))}
                  </div>

                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
                    <input
                      className="soft-input"
                      placeholder="Validity YYYY-MM-DD"
                      value={quoteValidity}
                      onChange={(e) => setQuoteValidity(e.target.value)}
                    />
                    <input
                      className="soft-input"
                      type="number"
                      placeholder="Discount"
                      value={quoteDiscount}
                      onChange={(e) => setQuoteDiscount(Number(e.target.value))}
                    />
                    <input
                      className="soft-input"
                      type="number"
                      placeholder="Shipping Charges"
                      value={quoteShipping}
                      onChange={(e) => setQuoteShipping(Number(e.target.value))}
                    />
                  </div>

                  <div className="mt-2 space-y-2">
                    {quoteLines.map((line, i) => (
                      <div
                        key={`quote-line-${i}`}
                        className="grid grid-cols-[1fr_110px_56px] gap-2"
                      >
                        <select
                          className="soft-input"
                          value={line.productId}
                          onChange={(e) =>
                            updateLine(
                              i,
                              { productId: e.target.value },
                              setQuoteLines,
                            )
                          }
                        >
                          <option value="">Select product</option>
                          {activeProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.product_id})
                            </option>
                          ))}
                        </select>
                        <input
                          className="soft-input"
                          type="number"
                          min={1}
                          value={line.quantity}
                          onChange={(e) =>
                            updateLine(
                              i,
                              { quantity: Number(e.target.value) },
                              setQuoteLines,
                            )
                          }
                        />
                        <button
                          className="soft-button"
                          onClick={() => removeLine(i, setQuoteLines)}
                        >
                          X
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      className="soft-button"
                      onClick={() => addLine(setQuoteLines)}
                    >
                      Add Line
                    </button>
                    <button className="soft-button" onClick={createQuotation}>
                      Generate Quotation
                    </button>
                  </div>

                  <div className="mt-2 rounded-xl border border-[#d8e4e1] bg-[#f8fcfb] p-2 text-sm">
                    <p>Subtotal: {quotePreview.gross.toFixed(2)}</p>
                    <p>Tax: {quotePreview.tax.toFixed(2)}</p>
                    <p>Shipping: {quotePreview.shipping.toFixed(2)}</p>
                    <p className="font-semibold">
                      Total: {quotePreview.total.toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <select
                  className="soft-input max-w-xs"
                  value={quotationFilter}
                  onChange={(e) => setQuotationFilter(e.target.value)}
                >
                  <option value="all">All Quotations</option>
                  {[...new Set(quotations.map((q) => q.status))].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                {filteredQuotations.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-[#DDE3F7] bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-lg font-semibold text-[#1F2642]">
                          {q.quotation_number}
                        </p>
                        <p className="text-xs text-[#6F7898]">
                          Created{" "}
                          {q.created_at
                            ? new Date(q.created_at).toLocaleDateString()
                            : "-"}{" "}
                          | Expires {q.validity_date}
                        </p>
                      </div>
                      <UiBadge variant={statusTone(q.status)}>
                        {q.status}
                      </UiBadge>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-xl border border-[#E8EAF5] bg-[#FAFBFF] p-3">
                        <p className="text-xs uppercase text-[#8690B0]">
                          Customer Details
                        </p>
                        <p className="font-medium">
                          {q.customer_details?.name || "-"}
                        </p>
                        <p className="text-xs text-[#6F7898]">
                          {q.customer_details?.email || "-"}
                        </p>
                        <p className="text-xs text-[#6F7898]">
                          {q.customer_details?.mobile_number || "-"}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#E8EAF5] bg-[#FAFBFF] p-3">
                        <p className="text-xs uppercase text-[#8690B0]">
                          Business Details
                        </p>
                        <p className="font-medium">
                          {q.business_details?.name || "-"}
                        </p>
                        <p className="text-xs text-[#6F7898]">
                          Owner: {q.business_details?.owner_name || "-"}
                        </p>
                        <p className="text-xs text-[#6F7898]">
                          GST: {q.business_details?.gst_number || "-"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 overflow-x-auto rounded-xl border border-[#E8EAF5]">
                      <table className="min-w-full text-sm">
                        <thead className="bg-[#F7F8FD] text-left text-xs uppercase text-[#7C85A6]">
                          <tr>
                            <th className="px-3 py-2">Product</th>
                            <th className="px-3 py-2">Qty</th>
                            <th className="px-3 py-2">Unit</th>
                            <th className="px-3 py-2">GST</th>
                            <th className="px-3 py-2">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(q.items || []).map((item: any) => (
                            <tr
                              key={item.id}
                              className="border-t border-[#EEF0FA] bg-white"
                            >
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-2">
                                  <div className="h-8 w-8 overflow-hidden rounded border border-[#E8EAF5] bg-[#F3F5FB]">
                                    {item.product_image ? (
                                      <img
                                        src={
                                          String(item.product_image).startsWith(
                                            "http",
                                          )
                                            ? item.product_image
                                            : apiUrl(item.product_image)
                                        }
                                        alt={item.product_name}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : null}
                                  </div>
                                  <div>
                                    <p className="font-medium">
                                      {item.product_name}
                                    </p>
                                    <p className="text-xs text-[#74809F]">
                                      {item.product_code}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2">{item.quantity}</td>
                              <td className="px-3 py-2">
                                {formatCurrency(Number(item.unit_price || 0))}
                              </td>
                              <td className="px-3 py-2">{item.gst}%</td>
                              <td className="px-3 py-2 font-medium">
                                {formatCurrency(Number(item.subtotal || 0))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                      <div className="rounded-lg border border-[#E8EAF5] p-2">
                        Discount: {formatCurrency(Number(q.discount || 0))}
                      </div>
                      <div className="rounded-lg border border-[#E8EAF5] p-2">
                        GST: {formatCurrency(Number(q.gst || 0))}
                      </div>
                      <div className="rounded-lg border border-[#E8EAF5] p-2">
                        Shipping:{" "}
                        {formatCurrency(Number(q.shipping_charges || 0))}
                      </div>
                      <div className="rounded-lg border border-[#E8EAF5] p-2 font-semibold">
                        Total:{" "}
                        {formatCurrency(
                          Number(q.grand_total || q.total_value || 0),
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        className="soft-button"
                        onClick={async () => {
                          setOpenedOfferPanel(
                            openedOfferPanel === q.id ? null : q.id,
                          );
                          if (openedOfferPanel !== q.id) await loadOffers(q.id);
                        }}
                      >
                        {openedOfferPanel === q.id
                          ? "Hide Negotiation"
                          : "Open Negotiation"}
                      </button>

                      {role === "customer" &&
                        [
                          "sent",
                          "viewed",
                          "negotiating",
                          "counter_offer",
                        ].includes(q.status) && (
                          <>
                            <button
                              className="soft-button"
                              onClick={() => respondQuotation(q.id, "accept")}
                            >
                              Accept Offer
                            </button>
                            <button
                              className="soft-button"
                              onClick={() => respondQuotation(q.id, "reject")}
                            >
                              Reject
                            </button>
                          </>
                        )}

                      {role === "customer" && q.status === "accepted" && (
                        <>
                          <Button variant="outline" disabled>
                            Accepted
                          </Button>
                          <Input
                            className="max-w-md"
                            placeholder="Delivery Address"
                            value={
                              deliveryAddressByQuotation[q.id] ||
                              profileForm.default_address ||
                              ""
                            }
                            onChange={(e) =>
                              setDeliveryAddressByQuotation((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            className="soft-button"
                            onClick={() =>
                              confirmOrderFromQuotation(
                                q.id,
                                deliveryAddressByQuotation[q.id],
                              )
                            }
                          >
                            Confirm Order
                          </button>
                        </>
                      )}

                      {role === "customer" &&
                        ["converted_to_order", "closed"].includes(q.status) && (
                          <Button variant="outline" disabled>
                            Accepted
                          </Button>
                        )}
                    </div>

                    {openedOfferPanel === q.id && (
                      <div className="mt-3 rounded-xl border border-[#d9e5e2] bg-[#f8fcfb] p-3">
                        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                          <input
                            className="soft-input"
                            type="number"
                            placeholder="Propose amount"
                            value={offerAmount[q.id] || ""}
                            onChange={(e) =>
                              setOfferAmount((prev) => ({
                                ...prev,
                                [q.id]: Number(e.target.value),
                              }))
                            }
                          />
                          <input
                            className="soft-input"
                            placeholder="Comment"
                            value={offerComment[q.id] || ""}
                            onChange={(e) =>
                              setOfferComment((prev) => ({
                                ...prev,
                                [q.id]: e.target.value,
                              }))
                            }
                          />
                        </div>
                        <button
                          className="soft-button mt-2"
                          onClick={() => sendOffer(q.id)}
                          disabled={[
                            "accepted",
                            "rejected",
                            "expired",
                            "converted_to_order",
                            "closed",
                          ].includes(q.status)}
                        >
                          {[
                            "accepted",
                            "converted_to_order",
                            "closed",
                          ].includes(q.status)
                            ? "Accepted"
                            : "Send Offer"}
                        </button>

                        <div className="mt-3 space-y-2">
                          {(offersByQuotation[q.id] || []).map((offer) => (
                            <div key={offer.id} className="neo-item">
                              <p className="font-semibold">
                                {offer.sender_name} ({offer.sender_role}) {"->"}{" "}
                                {offer.proposed_amount.toFixed(2)}
                              </p>
                              <p className="text-xs text-[var(--muted)]">
                                {offer.comment || "No comment"}
                              </p>
                              {offer.sender_id !== currentUser?.id &&
                                ![
                                  "rejected",
                                  "expired",
                                  "converted_to_order",
                                  "closed",
                                ].includes(q.status) && (
                                  <button
                                    className="soft-button mt-2"
                                    onClick={() =>
                                      finalizeOffer(q.id, offer.id)
                                    }
                                  >
                                    Finalize Offer
                                  </button>
                                )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "orders" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <select
                  className="soft-input max-w-xs"
                  value={orderFilter}
                  onChange={(e) => setOrderFilter(e.target.value)}
                >
                  <option value="all">All Orders</option>
                  {orderStatuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <div className="segmented">
                  <button
                    className={orderView === "board" ? "seg-active" : "seg"}
                    onClick={() => setOrderView("board")}
                  >
                    Board
                  </button>
                  <button
                    className={orderView === "list" ? "seg-active" : "seg"}
                    onClick={() => setOrderView("list")}
                  >
                    List
                  </button>
                </div>
              </div>

              {orderView === "list" && (
                <div className="space-y-2">
                  {filteredOrders.map((o) => (
                    <div key={o.id} className="neo-item">
                      <p className="font-semibold">{o.order_id}</p>
                      <p className="text-xs text-[var(--muted)]">
                        {o.tracking_number} | {o.total_amount}
                      </p>
                      {(role === "business" || role === "admin") && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <select
                            className="soft-input max-w-xs"
                            value={orderStatusMap[o.id] || o.status}
                            onChange={(e) =>
                              setOrderStatusMap((prev) => ({
                                ...prev,
                                [o.id]: e.target.value,
                              }))
                            }
                          >
                            {orderStatuses.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <button
                            className="soft-button"
                            onClick={() => updateOrderStatus(o.id)}
                          >
                            Update
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {orderView === "board" && (
                <div className="order-board">
                  {orderStatuses.map((s) => (
                    <div key={s} className="order-col">
                      <div className="order-col-head">
                        <Badge text={s} tone="gray" />
                        <span className="text-xs text-[var(--muted)]">
                          {boardOrders[s]?.length || 0}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {(boardOrders[s] || []).map((o) => (
                          <div key={o.id} className="neo-item">
                            <p className="font-semibold">{o.order_id}</p>
                            <p className="text-xs text-[var(--muted)]">
                              {o.tracking_number}
                            </p>
                            <p className="text-xs">{o.total_amount}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "products" && role === "business" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-3xl font-semibold text-[#1D2033]">
                    Products
                  </h2>
                  <p className="text-sm text-[#6F7898]">
                    Manage your product catalog and inventory.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline">
                    <FileText className="mr-2 h-4 w-4" />
                    Import Products
                  </Button>
                  <Button
                    onClick={() => setShowAddProductForm((value) => !value)}
                  >
                    <PackagePlus className="mr-2 h-4 w-4" />
                    {showAddProductForm ? "Hide Form" : "Add Product"}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Card className="border-[#ECEEFA]">
                  <CardContent className="p-5">
                    <p className="text-sm text-[#70779A]">Total Products</p>
                    <p className="mt-1 text-3xl font-semibold text-[#1D2033]">
                      {totalProducts}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-[#ECEEFA]">
                  <CardContent className="p-5">
                    <p className="text-sm text-[#70779A]">Active Products</p>
                    <p className="mt-1 text-3xl font-semibold text-[#1D2033]">
                      {activeProductCount}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-[#ECEEFA]">
                  <CardContent className="p-5">
                    <p className="text-sm text-[#70779A]">Out of Stock</p>
                    <p className="mt-1 text-3xl font-semibold text-[#1D2033]">
                      {outOfStockCount}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-[#ECEEFA]">
                  <CardContent className="p-5">
                    <p className="text-sm text-[#70779A]">Categories</p>
                    <p className="mt-1 text-3xl font-semibold text-[#1D2033]">
                      {categoryCount}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {showAddProductForm && (
                <Card className="border-[#E7EAF8]">
                  <CardHeader>
                    <CardTitle>Add Product</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form
                      onSubmit={addProduct}
                      className="grid grid-cols-1 gap-2 md:grid-cols-2"
                    >
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Product ID
                        <Input
                          required
                          placeholder="WH-001"
                          value={productForm.product_id}
                          onChange={(e) =>
                            setProductForm({
                              ...productForm,
                              product_id: e.target.value,
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1 text-sm font-medium text-[#4B5475]">
                        Product Name
                        <Input
                          required
                          placeholder="Wireless Headphones"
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
                        SKU Code
                        <Input
                          required
                          placeholder="SKU-001"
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
                          className="w-full"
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
                                <Button variant="ghost" size="icon">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon">
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon">
                                  <Ellipsis className="h-4 w-4" />
                                </Button>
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
                    className="rounded-xl border border-[#E8EAF5] bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#20253C]">
                          {i.invoice_number}
                        </p>
                        <p className="text-xs text-[#74809F]">
                          {i.payment_status} |{" "}
                          {formatCurrency(Number(i.grand_total || 0))}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {(role === "business" || role === "admin") && (
                          <select
                            className="soft-input max-w-[150px]"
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
                          className="inline-flex items-center rounded-md border border-[#D8DCF0] px-3 py-1.5 text-sm text-[#364067]"
                          href={invoiceDownloadUrl(i.invoice_number)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Download PDF
                        </a>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => shareInvoice(i.invoice_number)}
                          disabled={sharingInvoiceId === i.invoice_number}
                        >
                          <Share2 className="mr-1 h-4 w-4" />
                          {sharingInvoiceId === i.invoice_number
                            ? "Sharing..."
                            : "Share"}
                        </Button>
                        {(role === "business" || role === "admin") && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              shareInvoiceToCustomer(i.invoice_number)
                            }
                          >
                            Share to Customer
                          </Button>
                        )}
                      </div>
                    </div>
                    {String(i.payment_status || "").toLowerCase() !==
                      "paid" && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        Unpaid: {formatCurrency(Number(i.grand_total || 0))}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "notifications" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl">Notifications</h2>
                <div className="flex items-center gap-2">
                  <UiBadge variant="secondary">
                    {unreadNotificationCount} unread
                  </UiBadge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={markAllNotificationsRead}
                    disabled={!unreadNotificationCount}
                  >
                    Mark all read
                  </Button>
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
                  {!n.is_read && (
                    <Button
                      className="mt-2"
                      size="sm"
                      onClick={() => markRead(n.id)}
                    >
                      Mark Read
                    </Button>
                  )}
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
                <pre className="rounded-xl bg-[#11242d] p-3 text-xs text-[#e8f3f8]">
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

      {error && <p className="feedback-error">{error}</p>}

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
