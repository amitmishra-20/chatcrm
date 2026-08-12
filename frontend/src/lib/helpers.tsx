import { Bell, CircleAlert, Info, Loader2 } from "@/components/icons";
import { toast } from "sonner";
import type { MainTab } from "@/types";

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
    "search",
  ],
  admin: ["overview", "orders", "invoices", "search", "admin"],
  super_admin: ["overview", "orders", "invoices", "search", "admin"],
};

export function shellTitle(tab: MainTab): string {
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
  toast.error(message, { icon: <CircleAlert className="h-4 w-4" /> });
}

export function notifyWarning(message: string) {
  toast.warning(message, { icon: <CircleAlert className="h-4 w-4" /> });
}

export function notifyInfo(message: string) {
  toast.info(message, { icon: <Info className="h-4 w-4" /> });
}

export function notifyLoading(message: string) {
  return toast.loading(message, {
    icon: <Loader2 className="h-4 w-4 animate-spin" />,
  });
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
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
