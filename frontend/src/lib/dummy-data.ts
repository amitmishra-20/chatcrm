/**
 * ============================================================================
 * DUMMY DATA FILE — DELETE THIS FILE + REVERT EDITS TO REVERT AUTH BYPASS
 * ============================================================================
 *
 * HOW TO REMOVE:
 *   1. Delete this file: src/lib/dummy-data.ts
 *   2. Revert src/hooks/useAuth.ts   (remove import + dummy-token logic in useEffect)
 *   3. Revert src/lib/api.ts         (remove import + MOCK_API_RESPONSES + intercept block)
 *
 * HOW TO ADD/EDIT DATA:
 *   All mock data lives here. Edit the objects below to change what the UI shows.
 *   Types are imported from @/types so your editor gives autocompletion.
 * ============================================================================
 */

import type {
  User,
  ProfileDraft,
  Conversation,
  Message,
  Product,
  Quotation,
  Order,
  Invoice,
  NotificationItem,
  BusinessDashboardData,
  AdminOverview,
  ChatSearchUser,
} from "@/types";

// ---------------------------------------------------------------------------
// 1. AUTH
// ---------------------------------------------------------------------------

/** Fake JWT token — stored in localStorage to bypass login screen. */
export const DUMMY_TOKEN = "dummy-dev-token-please-delete-me";

/** The "logged in" user. Change role to "customer" | "admin" to test other views. */
export const DUMMY_USER: User = {
  id: 1,
  user_id: "USR00001",
  first_name: "Rajesh",
  last_name: "Kumar",
  mobile_number: "+919876543210",
  email: "rajesh@demobusiness.in",
  role: "business",
  is_active: true,
  is_email_verified: true,
  created_at: "2025-01-15T10:00:00Z",
  business_name: "Kumar Traders Pvt Ltd",
  gst_number: "27AABCU9603R1ZM",
  owner_name: "Rajesh Kumar",
  business_address: "123 Market Road, Mumbai, Maharashtra 400001",
  contact_details: "+919876543210",
  whatsapp_number: "+919876543210",
  bank_details: "HDFC Bank · A/C 50100012345678 · IFSC HDFC0001234",
  invoice_footer: "Thank you for your business! Payment due within 30 days.",
  profile_photo_url: null,
  company_logo_url: null,
};

/** Profile form data (matches ProfileDraft type). */
export const DUMMY_PROFILE: ProfileDraft = {
  first_name: "Rajesh",
  last_name: "Kumar",
  mobile_number: "+919876543210",
  email: "rajesh@demobusiness.in",
  business_name: "Kumar Traders Pvt Ltd",
  gst_number: "27AABCU9603R1ZM",
  default_address: "123 Market Road, Mumbai, Maharashtra 400001",
  address: "123 Market Road, Mumbai, Maharashtra 400001",
  owner_name: "Rajesh Kumar",
  business_address: "123 Market Road, Mumbai, Maharashtra 400001",
  contact_details: "+919876543210",
  bank_details: "HDFC Bank · A/C 50100012345678 · IFSC HDFC0001234",
  whatsapp_number: "+919876543210",
  social_platform_info: "",
  invoice_footer: "Thank you for your business! Payment due within 30 days.",
  profile_photo_url: undefined,
  company_logo_url: undefined,
};

// ---------------------------------------------------------------------------
// 2. CONVERSATIONS
// ---------------------------------------------------------------------------

export const DUMMY_CONVERSATIONS: Conversation[] = [
  {
    conversation_id: 1,
    peer_id: 101,
    peer_name: "Priya Patel",
    peer_role: "customer",
    peer_user_id: "USR00101",
    peer_email: "priya@example.com",
    peer_mobile_number: "+919812345678",
    peer_profile_photo_url: null,
    last_message_time: new Date(Date.now() - 300_000).toISOString(),
    last_message_content: "Hi, can you share the latest price list?",
    last_message_sender_id: 101,
    unread_count: 2,
  },
  {
    conversation_id: 2,
    peer_id: 102,
    peer_name: "Amit Sharma",
    peer_role: "customer",
    peer_user_id: "USR00102",
    peer_email: "amit.sharma@example.com",
    peer_mobile_number: "+919823456789",
    peer_profile_photo_url: null,
    last_message_time: new Date(Date.now() - 3_600_000).toISOString(),
    last_message_content: "Order #ORD-003 confirmed. Please dispatch.",
    last_message_sender_id: 102,
    unread_count: 0,
  },
  {
    conversation_id: 3,
    peer_id: 103,
    peer_name: "Sunita Enterprises",
    peer_role: "business",
    peer_user_id: "USR00103",
    peer_email: "sunita@enterprises.in",
    peer_business_name: "Sunita Enterprises",
    peer_mobile_number: "+919834567890",
    peer_profile_photo_url: null,
    last_message_time: new Date(Date.now() - 7_200_000).toISOString(),
    last_message_content: "Quotation QT-0015 has been updated.",
    last_message_sender_id: 1,
    unread_count: 0,
  },
  {
    conversation_id: 4,
    peer_id: 104,
    peer_name: "Deepak Mehta",
    peer_role: "customer",
    peer_user_id: "USR00104",
    peer_email: "deepak@example.com",
    peer_mobile_number: "+919845678901",
    peer_profile_photo_url: null,
    last_message_time: new Date(Date.now() - 86_400_000).toISOString(),
    last_message_content: "Thanks for the invoice!",
    last_message_sender_id: 104,
    unread_count: 0,
  },
];

// ---------------------------------------------------------------------------
// 3. MESSAGES (for conversation_id 1 — Priya Patel)
// ---------------------------------------------------------------------------

export const DUMMY_MESSAGES: Message[] = [
  {
    id: 1,
    conversation_id: 1,
    sender_id: 101,
    receiver_id: 1,
    message_type: "text",
    content: "Hi, I'm interested in your product catalog.",
    status: "read",
    read_at: new Date(Date.now() - 600_000).toISOString(),
    created_at: new Date(Date.now() - 900_000).toISOString(),
  },
  {
    id: 2,
    conversation_id: 1,
    sender_id: 1,
    receiver_id: 101,
    message_type: "text",
    content: "Hello Priya! Here is our latest price list. Let me know if you need anything specific.",
    status: "delivered",
    delivered_at: new Date(Date.now() - 600_000).toISOString(),
    created_at: new Date(Date.now() - 600_000).toISOString(),
  },
  {
    id: 3,
    conversation_id: 1,
    sender_id: 101,
    receiver_id: 1,
    message_type: "text",
    content: "Hi, can you share the latest price list?",
    status: "delivered",
    created_at: new Date(Date.now() - 300_000).toISOString(),
  },
];

// ---------------------------------------------------------------------------
// 4. PRODUCTS
// ---------------------------------------------------------------------------

export const DUMMY_PRODUCTS: Product[] = [
  {
    id: 1,
    business_id: 1,
    product_id: "PRD-001",
    name: "Premium Basmati Rice (5kg)",
    category: "Groceries",
    subcategory: "Rice & Grains",
    description: "Long grain premium basmati rice, aged 2 years.",
    image_url: null,
    sku_code: "GRC-BMR-5KG",
    unit_price: 850,
    tax_percentage: 5,
    available_quantity: 200,
    low_stock_threshold: 20,
    status: "active",
  },
  {
    id: 2,
    business_id: 1,
    product_id: "PRD-002",
    name: "Refined Sunflower Oil (1L)",
    category: "Groceries",
    subcategory: "Cooking Oil",
    description: "Double refined sunflower oil, light and healthy.",
    image_url: null,
    sku_code: "GRC-SFO-1L",
    unit_price: 180,
    tax_percentage: 5,
    available_quantity: 500,
    low_stock_threshold: 50,
    status: "active",
  },
  {
    id: 3,
    business_id: 1,
    product_id: "PRD-003",
    name: "Whole Wheat Atta (10kg)",
    category: "Groceries",
    subcategory: "Flour",
    description: "Chakki fresh whole wheat flour.",
    image_url: null,
    sku_code: "GRC-WWA-10KG",
    unit_price: 420,
    tax_percentage: 5,
    available_quantity: 150,
    low_stock_threshold: 15,
    status: "active",
  },
  {
    id: 4,
    business_id: 1,
    product_id: "PRD-004",
    name: "Toor Dal (1kg)",
    category: "Groceries",
    subcategory: "Pulses",
    description: "Premium quality toor dal, washed and sorted.",
    image_url: null,
    sku_code: "GRC-TDL-1KG",
    unit_price: 165,
    tax_percentage: 5,
    available_quantity: 8,
    low_stock_threshold: 10,
    status: "active",
  },
  {
    id: 5,
    business_id: 1,
    product_id: "PRD-005",
    name: "Tata Salt (1kg)",
    category: "Groceries",
    subcategory: "Seasoning",
    description: "Iodised salt for everyday use.",
    image_url: null,
    sku_code: "GRC-TSL-1KG",
    unit_price: 28,
    tax_percentage: 5,
    available_quantity: 0,
    low_stock_threshold: 50,
    status: "inactive",
  },
];

// ---------------------------------------------------------------------------
// 5. QUOTATIONS
// ---------------------------------------------------------------------------

export const DUMMY_QUOTATIONS: Quotation[] = [
  {
    id: 1,
    quotation_number: "QT-0001",
    customer_id: 101,
    business_id: 1,
    status: "pending",
    total_value: 4250,
    validity_date: "2026-09-15",
    created_at: new Date(Date.now() - 172_800_000).toISOString(),
    customer_details: { name: "Priya Patel", email: "priya@example.com", mobile_number: "+919812345678" },
    business_details: { name: "Kumar Traders Pvt Ltd", email: "rajesh@demobusiness.in" },
    items: [
      { id: 1, product_id: 1, product_name: "Premium Basmati Rice (5kg)", product_code: "PRD-001", quantity: 5, unit_price: 850, subtotal: 4250 },
    ],
  },
  {
    id: 2,
    quotation_number: "QT-0002",
    customer_id: 102,
    business_id: 1,
    status: "accepted",
    total_value: 9000,
    discount: 500,
    grand_total: 8500,
    validity_date: "2026-09-20",
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
    customer_details: { name: "Amit Sharma", email: "amit.sharma@example.com", mobile_number: "+919823456789" },
    business_details: { name: "Kumar Traders Pvt Ltd", email: "rajesh@demobusiness.in" },
    items: [
      { id: 2, product_id: 2, product_name: "Refined Sunflower Oil (1L)", product_code: "PRD-002", quantity: 50, unit_price: 180, subtotal: 9000 },
    ],
  },
];

// ---------------------------------------------------------------------------
// 6. ORDERS
// ---------------------------------------------------------------------------

export const DUMMY_ORDERS: Order[] = [
  {
    id: 1,
    order_id: "ORD-001",
    order_code: "ORD-001",
    tracking_number: "TRK-001",
    quotation_id: 2,
    customer_id: 102,
    business_id: 1,
    total_amount: 8500,
    delivery_address: "456 Nehru Nagar, Delhi 110001",
    status: "processing",
    invoice_number: "INV-001",
    order_date: new Date(Date.now() - 86_400_000).toISOString(),
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
  },
  {
    id: 2,
    order_id: "ORD-002",
    order_code: "ORD-002",
    tracking_number: "TRK-002",
    customer_id: 101,
    business_id: 1,
    total_amount: 4250,
    delivery_address: "789 Gandhi Road, Pune 411001",
    status: "delivered",
    order_date: new Date(Date.now() - 604_800_000).toISOString(),
    created_at: new Date(Date.now() - 604_800_000).toISOString(),
  },
];

// ---------------------------------------------------------------------------
// 7. INVOICES
// ---------------------------------------------------------------------------

export const DUMMY_INVOICES: Invoice[] = [
  {
    id: 1,
    invoice_number: "INV-001",
    order_id: 1,
    payment_status: "unpaid",
    grand_total: 8500,
    amount_paid: 0,
    balance_due: 8500,
    pdf_path: null,
    customer_details: { email: "amit.sharma@example.com" },
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
  },
  {
    id: 2,
    invoice_number: "INV-002",
    order_id: 2,
    payment_status: "paid",
    grand_total: 4250,
    amount_paid: 4250,
    balance_due: 0,
    pdf_path: null,
    customer_details: { email: "priya@example.com" },
    created_at: new Date(Date.now() - 604_800_000).toISOString(),
  },
];

// ---------------------------------------------------------------------------
// 8. NOTIFICATIONS
// ---------------------------------------------------------------------------

export const DUMMY_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 1,
    user_id: 1,
    title: "New Quotation Request",
    message: "Priya Patel requested a quotation for Premium Basmati Rice.",
    is_read: false,
    created_at: new Date(Date.now() - 3_600_000).toISOString(),
    conversation_id: 1,
  },
  {
    id: 2,
    user_id: 1,
    title: "Payment Received",
    message: "Amit Sharma paid ₹4,250 for order ORD-002.",
    is_read: true,
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
  },
];

// ---------------------------------------------------------------------------
// 9. DASHBOARD DATA (Business role)
// ---------------------------------------------------------------------------

export const DUMMY_DASHBOARD: BusinessDashboardData = {
  total_customers: 24,
  total_orders: 67,
  total_sales: 182500,
  total_revenue: 156300,
  total_products: 5,
  total_quotations: 12,
  total_invoices: 58,
  unpaid_invoices: 8,
  unpaid_amount: 34200,
  active_negotiations: 3,
  unread_notifications: 1,
  delivered_orders: 52,
  status_summary: {
    pending: 5,
    processing: 8,
    shipped: 2,
    delivered: 52,
  },
  charts: {
    monthly_sales: [
      { month: "Mar", value: 18 },
      { month: "Apr", value: 24 },
      { month: "May", value: 20 },
      { month: "Jun", value: 30 },
      { month: "Jul", value: 28 },
      { month: "Aug", value: 35 },
    ],
    revenue_trends: [
      { month: "Mar", value: 45000 },
      { month: "Apr", value: 62000 },
      { month: "May", value: 51000 },
      { month: "Jun", value: 78000 },
      { month: "Jul", value: 70000 },
      { month: "Aug", value: 89000 },
    ],
    top_customers: [
      { name: "Priya Patel", count: 12 },
      { name: "Amit Sharma", count: 9 },
      { name: "Deepak Mehta", count: 7 },
    ],
    top_products: [
      { name: "Premium Basmati Rice (5kg)", count: 45 },
      { name: "Refined Sunflower Oil (1L)", count: 38 },
      { name: "Whole Wheat Atta (10kg)", count: 22 },
    ],
  },
  recent_orders: [
    { id: 1, order_id: "ORD-001", tracking_number: "TRK-001", status: "processing", total_amount: 8500 },
    { id: 2, order_id: "ORD-002", tracking_number: "TRK-002", status: "delivered", total_amount: 4250 },
  ],
  recent_quotations: [
    { id: 1, quotation_number: "QT-0001", status: "pending", total_value: 4250 },
    { id: 2, quotation_number: "QT-0002", status: "accepted", total_value: 8500 },
  ],
};

// ---------------------------------------------------------------------------
// 10. DASHBOARD DATA (Customer role — swap DUMMY_USER.role to "customer" to test)
// ---------------------------------------------------------------------------

export const DUMMY_CUSTOMER_DASHBOARD = {
  active_orders: 1,
  pending_quotations: 1,
  negotiations: 0,
  order_history: 5,
  total_invoices: 4,
  unpaid_invoices: 1,
  unread_notifications: 0,
  recent_orders: DUMMY_DASHBOARD.recent_orders,
  recent_quotations: DUMMY_DASHBOARD.recent_quotations,
};

// ---------------------------------------------------------------------------
// 11. ADMIN OVERVIEW (only if role = "admin")
// ---------------------------------------------------------------------------

export const DUMMY_ADMIN_OVERVIEW: AdminOverview = {
  customers: 24,
  businesses: 8,
  products: 45,
  orders: 67,
  quotations: 12,
  invoices: 58,
};

// ---------------------------------------------------------------------------
// 12. SEARCH RESULTS (for ChatSearchUser objects)
// ---------------------------------------------------------------------------

export const DUMMY_SEARCH_USERS: ChatSearchUser[] = [
  { id: 101, user_id: "USR00101", first_name: "Priya", last_name: "Patel", full_name: "Priya Patel", email: "priya@example.com", role: "customer", profile_photo_url: null },
  { id: 102, user_id: "USR00102", first_name: "Amit", last_name: "Sharma", full_name: "Amit Sharma", email: "amit.sharma@example.com", role: "customer", profile_photo_url: null },
  { id: 103, user_id: "USR00103", first_name: "Sunita", last_name: "Verma", full_name: "Sunita Verma", email: "sunita@enterprises.in", role: "business", business_name: "Sunita Enterprises", profile_photo_url: null },
  { id: 104, user_id: "USR00104", first_name: "Deepak", last_name: "Mehta", full_name: "Deepak Mehta", email: "deepak@example.com", role: "customer", profile_photo_url: null },
];

// ---------------------------------------------------------------------------
// 13. ORDER STATUS OPTIONS
// ---------------------------------------------------------------------------

export const DUMMY_ORDER_STATUSES: string[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

// ---------------------------------------------------------------------------
// 14. API PATH → DUMMY RESPONSE MAPPING
// ---------------------------------------------------------------------------
// Keys are API path prefixes. When apiRequest() sees a matching path,
// it returns the mapped value instead of hitting the backend.
//
// To add a new endpoint: add an entry below.
// To remove interception for a path: delete its entry.

export const MOCK_API_RESPONSES: Record<string, unknown> = {
  "/auth/me": DUMMY_USER,
  "/auth/login": { access_token: DUMMY_TOKEN, token_type: "bearer", role: DUMMY_USER.role, refresh_token: DUMMY_TOKEN + "_refresh" },
  "/auth/logout": { status: "ok" },
  "/auth/refresh": { access_token: DUMMY_TOKEN, refresh_token: DUMMY_TOKEN + "_refresh" },
  "/profile/me": DUMMY_PROFILE,
  "/quotations/": DUMMY_QUOTATIONS,
  "/orders/": DUMMY_ORDERS,
  "/orders/status-options": { statuses: DUMMY_ORDER_STATUSES },
  "/invoices/": DUMMY_INVOICES,
  "/notifications/": DUMMY_NOTIFICATIONS,
  "/chat/conversations": DUMMY_CONVERSATIONS,
  "/products/": DUMMY_PRODUCTS,
  "/dashboard/business": DUMMY_DASHBOARD,
  "/dashboard/customer": DUMMY_CUSTOMER_DASHBOARD,
  "/dashboard/due-reminders": [],
  "/admin/overview": DUMMY_ADMIN_OVERVIEW,
};
