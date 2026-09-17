"use client";

import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePresence } from "@/hooks/usePresence";
import { apiUrl } from "@/lib/api";
import {
  X,
  Phone,
  EnvelopeSimple,
  Copy,
  Image as ImageIcon,
  Tag,
  FileText,
  ShoppingCart,
  Receipt,
  CaretRight,
} from "@/components/hero-icons";
import type { Message, Quotation, Order, Invoice } from "@/types";

type ContactPanelProps = {
  peerUser: { id?: number | null } | null;
  peerName: string;
  peerPhoto?: string | null;
  peerRole?: string;
  peerBusinessName?: string;
  peerEmail?: string;
  peerMobile?: string;
  peerUserId?: string;
  isPeerOnline: boolean;
  messages: Message[];
  onClose: () => void;
  onZoomDp: (url: string, name: string) => void;

  quotations: Quotation[];
  orders: Order[];
  invoices: Invoice[];
  onViewQuotation: (q: Quotation) => void;
  onViewOrder: (o: Order) => void;
  onViewInvoice: (i: Invoice) => void;
  formatCurrency: (value: number, fromCurrency?: string) => string;
};

export default function ChatContactPanel({
  peerUser,
  peerName,
  peerPhoto,
  peerRole,
  peerBusinessName,
  peerEmail,
  peerMobile,
  peerUserId,
  isPeerOnline,
  messages,
  onClose,
  onZoomDp,
  quotations,
  orders,
  invoices,
  onViewQuotation,
  onViewOrder,
  onViewInvoice,
  formatCurrency,
}: ContactPanelProps) {
  const [zoomPhoto, setZoomPhoto] = useState(false);
  const { mounted: zoomMounted, closing: zoomClosing } = usePresence(zoomPhoto);
  const [activeTab, setActiveTab] = useState<"quotations" | "orders" | "invoices">("quotations");

  const getImgUrl = (url?: string | null) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return apiUrl(cleanPath);
  };

  /** Shared image attachments sent in this thread. */
  const sharedImages = messages
    .filter((m) => {
      const content = (m.content || "").trim();
      if (!content.startsWith("{") || !content.endsWith("}")) return false;
      try {
        const parsed = JSON.parse(content);
        return parsed.type === "image" && !!parsed.file_url;
      } catch {
        return false;
      }
    })
    .map((m) => {
      const parsed = JSON.parse(m.content);
      return { url: getImgUrl(parsed.file_url), fileName: parsed.file_name || "Image" };
    });

  const visibleImages = sharedImages.slice(0, 9);
  const overflow = sharedImages.length - visibleImages.length;

  const copyToClipboard = (value: string, label: string) => {
    navigator.clipboard?.writeText(value).then(
      () => toast.success(`${label} copied`),
      () => toast.error(`Failed to copy ${label.toLowerCase()}`),
    );
  };

  const profilePhotoUrl = getImgUrl(peerPhoto);
  const displayName = peerBusinessName || peerName;
  const initials = (displayName || "U").charAt(0).toUpperCase();
  const roleLabel =
    peerRole === "business" ? "Business" : peerRole === "customer" ? "Customer" : undefined;

  const filteredQuotations = quotations.filter(
    (q) => q.customer_id === peerUser?.id || q.business_id === peerUser?.id
  );
  const filteredOrders = orders.filter(
    (o) => o.customer_id === peerUser?.id || o.business_id === peerUser?.id
  );
  const filteredInvoices = invoices.filter((inv) => {
    const matchingOrder = orders.find((o) => o.id === inv.order_id);
    return (
      matchingOrder &&
      (matchingOrder.customer_id === peerUser?.id || matchingOrder.business_id === peerUser?.id)
    );
  });

  const detailRows: { icon: React.ReactNode; label: string; value: string; copyValue?: string }[] = [];
  if (peerMobile) detailRows.push({ icon: <Phone size={17} />, label: "Mobile", value: peerMobile, copyValue: "Mobile number" });
  if (peerEmail) detailRows.push({ icon: <EnvelopeSimple size={17} />, label: "Email", value: peerEmail, copyValue: "Email" });
  if (peerUserId) detailRows.push({ icon: <Tag size={17} />, label: "User ID", value: peerUserId, copyValue: "User ID" });

  return (
    <div className="flex flex-col h-full min-h-0 bg-surface">
      {/* ===== Header ===== */}
      <div className="flex items-center justify-between gap-[10px] px-[14px] h-[52px] border-b border-border shrink-0">
        <span className="text-[13.5px] font-[family-name:var(--font-head)] font-bold text-text">
          Contact
        </span>
        <button
          className="w-8 h-8 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text"
          aria-label="Close contact profile"
          title="Close"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* ===== Profile ===== */}
        <div className="flex flex-col items-center px-[18px] pt-[26px] pb-[22px] text-center">
          <div className="relative">
            {zoomMounted ? (
              <div
                className={cn(
                  "fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-6",
                  zoomClosing ? "animate-fade-out" : "animate-fade"
                )}
                onClick={() => setZoomPhoto(false)}
              >
                <img
                  src={profilePhotoUrl}
                  alt={displayName}
                  className="max-w-[85%] max-h-[85%] rounded-[14px] object-contain animate-scale-up"
                />
              </div>
            ) : profilePhotoUrl ? (
              <button
                type="button"
                className="w-[84px] h-[84px] rounded-full overflow-hidden border-[3px] border-surface shadow-[var(--shadow-md)] cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                aria-label={`View ${displayName}'s profile picture`}
                title="View profile picture"
                onClick={() => setZoomPhoto(true)}
              >
                <img src={profilePhotoUrl} alt={displayName} className="w-full h-full object-cover" />
              </button>
            ) : (
              <div
                className="w-[84px] h-[84px] rounded-full flex items-center justify-center font-extrabold text-[30px] text-white"
                style={{ background: "var(--primary)", color: "#fff" }}
              >
                {initials}
              </div>
            )}
            <span
              className={cn(
                "absolute bottom-[6px] right-[6px] w-[17px] h-[17px] rounded-full border-[3px] border-surface",
                isPeerOnline ? "bg-success" : "bg-muted"
              )}
            />
          </div>

          <b className="mt-[14px] text-[17px] font-bold leading-tight">{displayName}</b>
          {peerBusinessName && peerBusinessName !== peerName && (
            <span className="text-[12.5px] text-muted mt-0.5">{peerName}</span>
          )}
          <span className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-muted">
            <span className={cn("w-1.5 h-1.5 rounded-full", isPeerOnline ? "bg-success" : "bg-muted")} />
            {isPeerOnline ? "Online" : "Offline"}
            {roleLabel ? ` · ${roleLabel}` : ""}
          </span>
        </div>

        {/* ===== Contact Details (flat rows, Telegram-style) ===== */}
        {detailRows.length > 0 && (
          <div className="mx-[14px] mb-4 flex flex-col divide-y divide-border rounded-[12px] bg-surface-2/50 overflow-hidden border border-border">
            {detailRows.map((row) => (
              <div key={row.label} className="flex items-center gap-[12px] px-[14px] min-h-[46px]">
                <span className="text-[var(--primary)] shrink-0">{row.icon}</span>
                <div className="min-w-0 flex-1 text-left flex items-baseline gap-2">
                  <span className="text-[11px] font-bold text-muted w-[60px] shrink-0">{row.label}</span>
                  <span className="text-[13px] font-semibold text-text truncate">{row.value}</span>
                </div>
                {row.copyValue && (
                  <button
                    className="w-[32px] h-[32px] rounded-[8px] flex items-center justify-center text-faint shrink-0 cursor-pointer transition-colors hover:bg-surface-2 hover:text-text"
                    aria-label={`Copy ${row.label.toLowerCase()}`}
                    onClick={() => copyToClipboard(row.value, row.copyValue!)}
                  >
                    <Copy size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ===== Shared Media ===== */}
        {sharedImages.length > 0 && (
          <div className="mx-[14px] mb-4">
            <div className="flex items-center gap-2 px-[2px] mb-[10px]">
              <ImageIcon size={15} className="text-muted" />
              <span className="text-[12.5px] font-bold text-text">Media</span>
              <span className="text-[11.5px] font-bold text-faint ml-auto">{sharedImages.length}</span>
            </div>
            <div className="grid grid-cols-3 gap-[6px]">
              {visibleImages.map((img, i) => (
                <button
                  key={`${img.fileName}-${i}`}
                  type="button"
                  className="relative aspect-square rounded-[10px] overflow-hidden cursor-zoom-in border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  aria-label={`View shared image ${i + 1}`}
                  onClick={() => onZoomDp(img.url, img.fileName)}
                >
                  <img src={img.url} alt={img.fileName} className="w-full h-full object-cover" />
                  {overflow > 0 && i === visibleImages.length - 1 && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-white text-[13px] font-extrabold animate-fade">
                      +{overflow}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ===== Business Records (tabs) ===== */}
        <div className="mx-[14px] mb-6">
          <div className="flex items-center gap-1 rounded-[12px] bg-surface-2 border border-border p-1 mb-[10px]">
            {(
              [
                { id: "quotations", label: "Quotations", count: filteredQuotations.length, icon: <FileText size={14} /> },
                { id: "orders", label: "Orders", count: filteredOrders.length, icon: <ShoppingCart size={14} /> },
                { id: "invoices", label: "Invoices", count: filteredInvoices.length, icon: <Receipt size={14} /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={cn(
                  "flex-1 inline-flex items-center justify-center gap-1.5 min-h-[34px] rounded-[9px] text-[12px] font-bold text-muted cursor-pointer transition-colors",
                  activeTab === tab.id && "bg-surface text-text shadow-[var(--shadow-sm)]"
                )}
                aria-pressed={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.icon}
                {tab.label}
                <span className={cn(
                  "text-[10px] font-extrabold py-[1px] px-[6px] rounded-full",
                  activeTab === tab.id ? "bg-primary-soft text-primary" : "bg-surface-3 text-faint"
                )}>
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col divide-y divide-border rounded-[12px] bg-surface-2/50 overflow-hidden border border-border">
            {activeTab === "quotations" && filteredQuotations.map((q) => (
              <button
                key={`q-${q.id}`}
                type="button"
                className="flex items-center gap-[12px] px-[14px] min-h-[46px] w-full text-left cursor-pointer transition-colors hover:bg-surface-2"
                onClick={() => onViewQuotation(q)}
              >
                <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center text-faint shrink-0">
                  <FileText size={15} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-[family-name:var(--font-mono)] text-[12px] font-semibold text-text truncate">
                    {q.quotation_number}
                  </span>
                  <span className="block text-[11.5px] text-muted truncate">
                    {q.status} · {formatCurrency(q.total_value, q.currency)}
                  </span>
                </span>
                <CaretRight size={13} className="text-faint shrink-0" />
              </button>
            ))}
            {activeTab === "quotations" && filteredQuotations.length === 0 && (
              <div className="px-[14px] py-[18px] text-center text-[11.5px] text-muted">No linked quotations</div>
            )}

            {activeTab === "orders" && filteredOrders.map((o) => (
              <button
                key={`o-${o.id}`}
                type="button"
                className="flex items-center gap-[12px] px-[14px] min-h-[46px] w-full text-left cursor-pointer transition-colors hover:bg-surface-2"
                onClick={() => onViewOrder(o)}
              >
                <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center text-faint shrink-0">
                  <ShoppingCart size={15} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-[family-name:var(--font-mono)] text-[12px] font-semibold text-text truncate">
                    {o.order_id}
                  </span>
                  <span className="block text-[11.5px] text-muted truncate">{o.status}</span>
                </span>
                <CaretRight size={13} className="text-faint shrink-0" />
              </button>
            ))}
            {activeTab === "orders" && filteredOrders.length === 0 && (
              <div className="px-[14px] py-[18px] text-center text-[11.5px] text-muted">No linked orders</div>
            )}

            {activeTab === "invoices" && filteredInvoices.map((inv) => (
              <button
                key={`i-${inv.id}`}
                type="button"
                className="flex items-center gap-[12px] px-[14px] min-h-[46px] w-full text-left cursor-pointer transition-colors hover:bg-surface-2"
                onClick={() => onViewInvoice(inv)}
              >
                <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center text-faint shrink-0">
                  <Receipt size={15} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-[family-name:var(--font-mono)] text-[12px] font-semibold text-text truncate">
                    {inv.invoice_number}
                  </span>
                  <span className="block text-[11.5px] text-muted truncate">
                    {inv.payment_status} · {formatCurrency(inv.grand_total, inv.currency)}
                  </span>
                </span>
                <CaretRight size={13} className="text-faint shrink-0" />
              </button>
            ))}
            {activeTab === "invoices" && filteredInvoices.length === 0 && (
              <div className="px-[14px] py-[18px] text-center text-[11.5px] text-muted">No linked invoices</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}