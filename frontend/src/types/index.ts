/**
 * Shared ChatCRM domain + API types.
 * These mirror the FastAPI backend contracts (see backend/app/schemas.py and routers).
 */

export type Role = "customer" | "business" | "admin" | "super_admin";

export type MainTab =
  | "overview"
  | "chat"
  | "profile"
  | "quotations"
  | "orders"
  | "invoices"
  | "notifications"
  | "search"
  | "products"
  | "customers"
  | "admin";

// ---------------------------------------------------------------------------
// Auth / Users
// ---------------------------------------------------------------------------

export interface User {
  id: number;
  user_id: string;
  first_name: string;
  last_name: string;
  mobile_number: string;
  email: string;
  role: string;
  address?: string;
  default_address?: string | null;
  password_hash?: string;
  permissions?: string;
  business_name?: string | null;
  gst_number?: string | null;
  profile_photo_url?: string | null;
  company_logo_url?: string | null;
  owner_name?: string | null;
  business_address?: string | null;
  contact_details?: string | null;
  bank_details?: string | null;
  whatsapp_number?: string | null;
  social_platform_info?: string | null;
  invoice_footer?: string | null;
  is_active?: boolean;
  is_email_verified?: boolean;
  created_at?: string;
  currency?: string;
}

export interface AuthToken {
  access_token: string;
  token_type?: string;
  role: string;
  refresh_token?: string | null;
}

export interface RegisterInitiateResponse {
  status: string;
  email: string;
  message: string;
  dev_otp?: string | null;
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export interface Product {
  id: number;
  business_id?: number;
  product_id: string;
  name: string;
  category: string;
  subcategory?: string | null;
  description?: string;
  image_url?: string | null;
  image_gallery?: string | null;
  sku_code?: string;
  barcode?: string | null;
  unit_price: number;
  tax_percentage: number;
  available_quantity: number;
  low_stock_threshold?: number;
  variants?: string | null;
  status: string;
  currency?: string;
}

/** Product payload embedded in chat message cards (parsed from JSON `content`). */
export interface ChatCardProduct {
  id?: number | string;
  product_id?: string;
  name?: string;
  sku?: string;
  unit_price?: number;
  image_url?: string;
  business_id?: number;
  currency?: string;
}

/** Add/edit product form state used by ProductsTab. */
export interface ProductForm {
  product_id: string;
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  image_url: string;
  image_gallery?: string;
  barcode?: string;
  sku_code: string;
  unit_price: number;
  tax_percentage: number;
  available_quantity: number;
  low_stock_threshold?: number;
  variants?: string;
  status: string;
}

export interface StockAdjustmentLog {  id: number;
  product_id: number;
  user_id: number;
  adjustment_type: string;
  quantity_changed: number;
  previous_quantity: number;
  new_quantity: number;
  reason?: string | null;
  created_at: string;
}

export interface ProductKpis {
  total_products: number;
  active_count: number;
  low_stock_count: number;
  out_of_stock_count: number;
  total_stock_value?: number;
  avg_price?: number;
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export interface ChatSearchUser {
  id: number;
  user_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: string;
  business_name?: string;
  profile_photo_url?: string | null;
}

export interface Conversation {
  conversation_id: number;
  peer_id: number;
  peer_name: string;
  peer_role: string;
  peer_user_id?: string;
  peer_email?: string;
  peer_business_name?: string;
  peer_profile_photo_url?: string | null;
  peer_mobile_number?: string;
  last_message_time?: string;
  last_message_content?: string;
  last_message_sender_id?: number | null;
  unread_count?: number;
  created_at?: string;
}

export interface Message {
  id: number | string;
  conversation_id: number;
  sender_id?: number;
  receiver_id?: number | null;
  message_type: string;
  content: string;
  file_url?: string | null;
  status?: string;
  delivered_at?: string | null;
  read_at?: string | null;
  is_deleted?: boolean;
  deleted_content?: string | null;
  created_at: string;
  /** Client-side only: used for optimistic/queued messages. */
  temp_id?: string;
  pending?: boolean;
  isSending?: boolean;
}

export interface ConversationCreateResponse {
  conversation_id: number;
}

// ---------------------------------------------------------------------------
// Quotations
// ---------------------------------------------------------------------------

export interface QuoteLine {
  productId: string;
  quantity: number;
}

export interface QuotationItem {
  id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  product_image?: string | null;
  quantity: number;
  unit_price: number;
  discount?: number;
  gst?: number;
  subtotal: number;
}

export interface QuotationPartyDetails {
  name?: string;
  email?: string;
  mobile_number?: string;
  gst_number?: string;
  default_address?: string;
  address?: string;
  owner_name?: string;
}

export interface Quotation {
  id: number;
  has_negotiation?: boolean;
  quotation_number: string;
  customer_id: number;
  business_id: number;
  status: string;
  discount?: number;
  gst?: number;
  shipping_charges?: number;
  subtotal?: number;
  total_value: number;
  grand_total?: number;
  validity_date: string;
  created_at?: string;
  negotiation_comment?: string | null;
  currency?: string;
  customer_details?: QuotationPartyDetails;
  business_details?: QuotationPartyDetails;
  items: QuotationItem[];
}

export interface QuotationNegotiation {
  id: number;
  quotation_id: number;
  sender_id: number;
  sender_role: string;
  sender_name: string;
  proposed_amount: number;
  comment?: string;
  created_at: string;
}

/** Alias kept for backward compatibility with existing UI code. */
export type Offer = QuotationNegotiation;

export interface QuotationCreateResult {
  quotation_id: number;
  quotation_number: string;
  customer_id: number;
  business_id: number;
  total: number;
  status: string;
}

// ---------------------------------------------------------------------------
// Orders / Invoices
// ---------------------------------------------------------------------------

export interface Order {
  id: number;
  order_id: string;
  order_code?: string;
  tracking_number: string;
  quotation_id?: number | null;
  customer_id: number;
  business_id: number;
  total_amount: number;
  delivery_address?: string;
  status: string;
  invoice_number?: string | null;
  order_date?: string;
  created_at?: string;
  customer_details?: QuotationPartyDetails;
  currency?: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  order_id: number;
  payment_status: string;
  grand_total: number;
  amount_paid: number;
  balance_due: number;
  pdf_path?: string | null;
  customer_details?: QuotationPartyDetails | null;
  created_at?: string;
  currency?: string;
}

export interface DueReminderItem {
  customer_id: number;
  peer_id: number;
  customer_name: string;
  mobile_number: string;
  due_amount: number;
  total_amount: number;
  oldest_due_date: string;
  invoice_count: number;
  conversation_id?: number | null;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export interface NotificationItem {
  id: number;
  user_id?: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  conversation_id?: number | null;
}

export interface ToastNotificationItem {
  id: string;
  conversation_id: number;
  sender_name: string;
  sender_avatar?: string | null;
  message_preview: string;
  timestamp: string;
  unread_count?: number;
}

export interface PushKeysSchema {
  p256dh: string;
  auth: string;
}

export interface PushSubscribeSchema {
  endpoint: string;
  keys: PushKeysSchema;
}

// ---------------------------------------------------------------------------
// Dashboards
// ---------------------------------------------------------------------------

export interface ChartPoint {
  month: string;
  value: number;
}

export interface RecentOrderRow {
  id: number;
  order_id: string;
  tracking_number: string;
  status: string;
  total_amount: number;
}

export interface RecentQuotationRow {
  id: number;
  quotation_number: string;
  status: string;
  total_value: number;
}

export interface BusinessDashboardData {
  total_customers: number;
  total_orders: number;
  total_sales: number;
  total_revenue: number;
  total_products: number;
  total_quotations: number;
  total_invoices: number;
  unpaid_invoices: number;
  unpaid_amount: number;
  active_negotiations: number;
  unread_notifications: number;
  delivered_orders?: number;
  status_summary: Record<string, number>;
  charts: {
    monthly_sales: ChartPoint[];
    revenue_trends: ChartPoint[];
    top_customers: { name?: string; count?: number }[];
    top_products: { name?: string; count?: number }[];
  };
  recent_orders: RecentOrderRow[];
  recent_quotations: RecentQuotationRow[];
}

export interface CustomerDashboardData {
  active_orders: number;
  pending_quotations: number;
  negotiations: number;
  order_history: number;
  total_invoices: number;
  unpaid_invoices: number;
  unread_notifications: number;
  recent_orders: RecentOrderRow[];
  recent_quotations: RecentQuotationRow[];
}

export interface AdminOverview {
  customers: number;
  businesses: number;
  products: number;
  orders: number;
  quotations: number;
  invoices: number;
}

export interface SearchResult {
  users: ChatSearchUser[];
  products: Product[];
  orders: Order[];
  invoices: Invoice[];
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export interface ProfileDraft {
  first_name: string;
  last_name: string;
  mobile_number: string;
  email: string;
  business_name: string;
  gst_number: string;
  default_address: string;
  address: string;
  owner_name: string;
  business_address: string;
  contact_details: string;
  bank_details: string;
  whatsapp_number: string;
  social_platform_info: string;
  invoice_footer: string;
  currency?: string;
  profile_photo_url?: string;
  company_logo_url?: string;
}

// ---------------------------------------------------------------------------
// WebSocket wire payloads (chat room events)
// ---------------------------------------------------------------------------

export type ChatSocketEvent =
  | {
      type?: string;
      id?: number | string;
      conversation_id: number;
      sender_id?: number;
      receiver_id?: number;
      content?: string;
      message_type?: string;
      status?: string;
      delivered_at?: string | null;
      read_at?: string | null;
      created_at?: string;
    }
  | {
      type: "status" | "status_initial";
      user_id?: number;
      status?: "online" | "offline";
      online_users?: number[];
    }
  | {
      type: "read_ack";
      user_id: number;
      read_at?: string;
    }
  | {
      type: "delete";
      message_id: number;
    }
  | {
      type: "reaction";
      message_id: number;
      reactions: Record<string, string>;
    };