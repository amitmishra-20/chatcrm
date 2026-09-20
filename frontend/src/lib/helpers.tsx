import { Bell, CircleNotch, Info, WarningCircle } from "@/components/hero-icons";
import { toast } from "sonner";
import type { MainTab } from "@/types";

export const SUPPORTED_CURRENCIES = [
  "INR", "USD", "EUR", "GBP", "AED", "SAR", "AUD", "CAD", "SGD", "JPY", "CHF", "MYR", "CNY",
];

export const pathToTab: Record<string, MainTab> = {
  "/dashboard": "overview",
  "/chat": "chat",
  "/profile": "profile",
  "/products": "products",
  "/quotations": "quotations",
  "/orders": "orders",
  "/invoices": "invoices",
  "/notifications": "notifications",
  "/search": "search",
  "/customers": "customers",
};

export const tabsByRole: Record<string, MainTab[]> = {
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
    "customers",
    "search",
  ],
  admin: ["overview", "orders", "invoices", "search", "admin"],
  super_admin: ["overview", "orders", "invoices", "search", "admin"],
};

const titleMap: Record<string, string> = {
  overview: "Overview",
  chat: "Chat",
  profile: "Profile & Settings",
  quotations: "Quotations",
  orders: "Orders",
  invoices: "Invoices",
  notifications: "Notifications",
  search: "Search",
  products: "Products",
  customers: "Customers",
  admin: "Admin",
};

const subtitleMap: Record<string, string> = {
  overview: "Your shop at a glance · last 30 days",
  products: "Your WhatsApp catalog",
  quotations: "Draft, send and track quotes",
  orders: "Track every sale from chat to delivery",
  invoices: "Money you're owed, at a glance",
  customers: "Everyone who buys from you",
  profile: "Your account and business preferences",
  notifications: "Payments, orders and low-stock alerts",
};

export function shellTitle(tab: MainTab): string {
  return titleMap[tab] || "Overview";
}

export function shellSubtitle(tab: MainTab): string {
  return subtitleMap[tab] || "";
}

export function shellTitleFromPath(pathname: string): string {
  const segment = pathname.split("/").filter(Boolean).pop() || "";
  return titleMap[segment] || "Overview";
}

export function isChatHeartbeatContent(content?: string | null): boolean {
  if (!content) return false;
  const trimmed = content.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return false;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed?.type === "ping" || parsed?.type === "pong";
  } catch {
    return false;
  }
}

export const formatLastMessagePreview = (content?: string): string => {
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

export function parseError(err: unknown): string {
  if (!err) return "Unknown error";
  if (typeof err === "string") return err;
  if (!(err instanceof Error)) return "Request failed";
  try {
    const parsed = JSON.parse(err.message);
    if (parsed?.detail) {
      if (typeof parsed.detail === "string") return parsed.detail;
      if (Array.isArray(parsed.detail)) {
        return parsed.detail.map((d: { msg?: string; message?: string }) => d.msg || d.message || JSON.stringify(d)).join(", ");
      }
      return JSON.stringify(parsed.detail);
    }
  } catch {
    // No-op
  }
  return err.message || "Request failed";
}

export function notifySuccess(message: string) {
  toast.success(message, { icon: <Bell className="h-4 w-4" /> });
}

export function notifyError(message: string) {
  toast.error(message, { icon: <WarningCircle className="h-4 w-4" /> });
}

export function notifyWarning(message: string) {
  toast.warning(message, { icon: <WarningCircle className="h-4 w-4" /> });
}

export function notifyInfo(message: string) {
  toast.info(message, { icon: <Info className="h-4 w-4" /> });
}

export function notifyLoading(message: string) {
  return toast.loading(message, {
    icon: <CircleNotch className="h-4 w-4 animate-spin" />,
  });
}

let _displayCurrency = "INR";
let _rates: Record<string, number> = { INR: 1 };

export function configureCurrency(display?: string, rates?: Record<string, number>) {
  if (display) _displayCurrency = display.toUpperCase();
  if (rates) _rates = { INR: 1, ...rates };
}

export function getDisplayCurrency(): string {
  return _displayCurrency;
}

/** Convert between any two currencies through the INR pivot. */
function toAmount(value: number, fromCurrency?: string, toCurrency?: string): number {
  const to = (toCurrency || _displayCurrency).toUpperCase();
  const from = (fromCurrency || _displayCurrency).toUpperCase();
  if (from === to) return value;
  const fromRate = _rates[from] ?? 1;
  const toRate = _rates[to] ?? 1;
  return (value * fromRate) / toRate;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Convert a user-typed amount (in display currency) into stored INR. */
export function convertToINR(value: number, fromCurrency?: string): number {
  return roundMoney(toAmount(value || 0, fromCurrency, "INR"));
}

/** Convert a stored INR amount into the display currency (for editing prefills). */
export function convertFromINR(value: number): number {
  return roundMoney(toAmount(value || 0, "INR", _displayCurrency));
}

function toDisplayAmount(value: number, fromCurrency?: string): number {
  return toAmount(value || 0, fromCurrency);
}

/** Convert an amount from a document's currency into the display currency. */
export function convertToDisplay(value: number, fromCurrency?: string): number {
  return toDisplayAmount(value || 0, fromCurrency);
}

export function formatCurrency(value: number, fromCurrency?: string): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: _displayCurrency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(toDisplayAmount(value || 0, fromCurrency));
}

export function getCurrencySymbol(code: string = _displayCurrency): string {
  try {
    const parts = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? code;
  } catch {
    return code;
  }
}

export function formatStatusLabel(value: string): string {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export type StatusTone = "success" | "warning" | "danger" | "secondary";

export function statusTone(status: string): StatusTone {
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
