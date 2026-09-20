"use client";

import React, { useState } from "react";
import {
  Trash,
  ShareFat,
  ArrowBendUpLeft,
  Check,
  CheckCircle,
  X,
  SpeakerSimpleHigh,
  FileText,
  Download,
  ShoppingBag,
  TrendUp,
  Smiley,
  EnvelopeSimple,
  Link,
  Clock,
  Package,
  ChatsTeardrop,
} from "@/components/hero-icons";
import { Badge } from "@/components/ui/badge";
import { convertToDisplay } from "@/lib/helpers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { apiRequest, apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatToLocaleDateString, formatToLocaleTimeString } from "@/utils/timezone";
import type {
  Conversation,
  Message,
  Quotation,
  Offer,
  User,
  ChatCardProduct,
} from "@/types";

export type ParsedMessage = {
  text: string;
  type: string;
  reactions: Record<string, string>;
  quotation_id: number;
  quotation_number: string;
  status?: string;
  total_value?: number;
  validity_date?: string;
  note?: string;
  invoice_number: string;
  product_id?: string;
  name?: string;
  sku?: string;
  unit_price?: number;
  image_url?: string;
  id?: number;
  business_id?: number | null;
  products?: Array<{ product_id?: string; id?: number; business_id?: number | null; name?: string; sku_code?: string; sku?: string; unit_price?: number; image_url?: string; currency?: string }>;
  file_url?: string;
  file_name?: string;
  currency?: string;
  reply_to?: { sender?: string; text?: string };
  pinned?: boolean;
};

export type MessageView = Message & { parsed: ParsedMessage };

export type ProductCardItem = {
  id?: number;
  product_id?: string;
  business_id?: number;
  name?: string;
  sku?: string;
  unit_price?: number;
  image_url?: string;
  quantity?: number;
  currency?: string;
};

const emojiList = ["😀", "😂", "😍", "👍", "🔥", "🎉", "❤️", "😮", "🙏", "❌"];

export type MessageBubbleProps = {
  messages: MessageView[];
  visibleLimit: number;
  onLoadMore: () => void;
  filteredCount: number;
  highlightId?: number | string | null;
  currentUser: User;
  chatLoading: boolean;

  quotations: Quotation[];
  offersByQuotation: Record<number, Offer[]>;
  formatCurrency: (val: number, fromCurrency?: string) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  quotationDownloadUrl?: (qId: number) => string;
  invoiceDownloadUrl?: (invoiceNumber: string) => string;
  onRedirectToRecord?: (type: "quotation" | "order" | "invoice") => void;
  onZoomDp?: (url: string, name: string) => void;
  onRequestQuotation: (product: ChatCardProduct | ChatCardProduct[]) => Promise<void>;
  onCreateQuotation?: (items: ProductCardItem[]) => void;
  onCreateOrder?: (items: ProductCardItem[]) => void;
  role: string;
  resolveCardCurrency?: (p: { product_id?: string; id?: number }) => string | undefined;

  onReplyMessage: (msg: MessageView) => void;
  onForwardMessage: (msg: MessageView) => void;
  onOpenForwardModal: () => void;
  onDeleteMessage: (msgId: number | string) => void;
  activeMessageMenu: number | string | null;
  onSetActiveMessageMenu: (id: number | string | null) => void;
  onReactToMessage: (msgId: number | string, emoji: string) => void;

  counterAmount: Record<number | string, string>;
  onSetCounterAmount: (id: number | string, val: string) => void;
  counterComment: Record<number | string, string>;
  onSetCounterComment: (id: number | string, val: string) => void;
  showCounterBox: Record<number | string, boolean>;
  onToggleCounterBox: (id: number | string) => void;
  onSubmitCounterOffer: (qId: number) => void;

  deliveryAddr: Record<number | string, string>;
  onSetDeliveryAddr: (id: number | string, val: string) => void;
  showAddrBox: Record<number | string, boolean>;
  onToggleAddrBox: (id: number | string) => void;
  onSubmitConfirmOrder: (qId: number, address?: string) => void;

  onRespondQuotation: (id: number, action: "accept" | "reject" | "negotiate", amount?: number, comment?: string) => Promise<void>;
  onFinalizeOffer: (quotationId: number, offerId: number) => Promise<void>;

  token: string;
  selectedConversation: number;
  conversations: Conversation[];
};

export function MessageBubble({
  messages,
  visibleLimit,
  onLoadMore,
  filteredCount,
  highlightId,
  currentUser,
  chatLoading,
  quotations,
  offersByQuotation,
  formatCurrency,
  statusTone,
  quotationDownloadUrl,
  invoiceDownloadUrl,
  onRedirectToRecord,
  onZoomDp,
  onRequestQuotation,
  onCreateQuotation,
  onCreateOrder,
  role,
  resolveCardCurrency,
  onReplyMessage,
  onForwardMessage,
  onOpenForwardModal,
  onDeleteMessage,
  activeMessageMenu,
  onSetActiveMessageMenu,
  onReactToMessage,
  counterAmount,
  onSetCounterAmount,
  counterComment,
  onSetCounterComment,
  showCounterBox,
  onToggleCounterBox,
  onSubmitCounterOffer,
  deliveryAddr,
  onSetDeliveryAddr,
  showAddrBox,
  onToggleAddrBox,
  onSubmitConfirmOrder,
  onRespondQuotation,
  onFinalizeOffer,
  token,
  selectedConversation,
  conversations,
}: MessageBubbleProps) {
  const [emailInputOpen, setEmailInputOpen] = useState<Record<number | string, boolean>>({});
  const [shareEmail, setShareEmail] = useState<Record<number | string, string>>({});
  const [emailSending, setEmailSending] = useState<Record<number | string, boolean>>({});
  const [shareOptionsOpen, setShareOptionsOpen] = useState<Record<number | string, boolean>>({});

  const getImgUrl = (url: string | null | undefined) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    const cleanPath = url.startsWith("/") ? url : `/${url}`;
    return apiUrl(cleanPath);
  };

  const copyShareableLink = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success("Public shareable link copied to clipboard!");
  };

  const handleShareEmailSubmit = async (msgId: number | string, type: "quotation" | "invoice", documentId: string | number) => {
    const email = shareEmail[msgId]?.trim() || "";
    if (!email) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setEmailSending((prev) => ({ ...prev, [msgId]: true }));
    try {
      if (type === "quotation") {
        await apiRequest(`/quotations/${documentId}/share-email`, "POST", { email }, token);
      } else {
        await apiRequest(`/invoices/${documentId}/share-email`, "POST", { email }, token);
      }
      toast.success("Document shared via email successfully!");
      setEmailInputOpen((prev) => ({ ...prev, [msgId]: false }));
      setShareOptionsOpen((prev) => ({ ...prev, [msgId]: false }));
    } catch (err) {
      console.error(err);
      const errObj = err as { detail?: string; message?: string };
      toast.error(errObj.detail || errObj.message || "Failed to share document.");
    } finally {
      setEmailSending((prev) => ({ ...prev, [msgId]: false }));
    }
  };

  const handleWhatsAppShare = (type: "quotation" | "invoice", docNumberOrId: string | number, url: string) => {
    const text = type === "quotation"
      ? `Hi,\n\nWe have generated Quotation #${docNumberOrId} for you.\n\nDownload/View PDF: ${url}`
      : `Hi,\n\nPlease find your Invoice #${docNumberOrId} here:\n${url}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank");
  };

  if (chatLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-start max-w-[60%] gap-1">
          <div className="skeleton h-3 w-20 rounded" />
          <div className="skeleton h-10 w-44 rounded-[14px_14px_14px_4px]" />
        </div>
        <div className="flex flex-col items-end max-w-[60%] ml-auto gap-1">
          <div className="skeleton h-3 w-16 rounded" />
          <div className="skeleton h-10 w-32 rounded-[14px_14px_4px_14px]" />
        </div>
        <div className="flex flex-col items-start max-w-[60%] gap-1">
          <div className="skeleton h-3 w-24 rounded" />
          <div className="skeleton h-10 w-60 rounded-[14px_14px_14px_4px]" />
        </div>
        <div className="flex flex-col items-end max-w-[60%] ml-auto gap-1">
          <div className="skeleton h-3 w-20 rounded" />
          <div className="skeleton h-10 w-48 rounded-[14px_14px_4px_14px]" />
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`@media(hover:none){.msg>.mwrap>.qa{display:flex!important}}@keyframes flashBg{0%,100%{background-color:transparent}30%,65%{background-color:var(--primary-soft)}}`}</style>

      {filteredCount > visibleLimit && (
        <div className="text-center py-2">
          <button
            className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold"
            onClick={onLoadMore}
          >
            Load Older Messages
          </button>
        </div>
      )}

      {messages.map((msg, idx) => {
        const isMe = msg.sender_id === currentUser?.id;
        const isQuotation = msg.parsed.type === "quotation" || msg.message_type === "quotation" || msg.message_type === "quotation_update" || !!msg.parsed.quotation_id || !!msg.parsed.quotation_number;
        const isProduct = msg.parsed.type === "product";
        const isInvoice = msg.parsed.type === "invoice";
        const multiProduct = isProduct && msg.parsed.products && msg.parsed.products.length > 1;
        // Single product shares also nest under `products[0]`; normalize here so
        // the single card, order and quotation CTAs all read the same item.
        const productItems = isProduct && msg.parsed.products && msg.parsed.products.length
          ? (msg.parsed.products || []).map((p) => ({ id: p.id, product_id: p.product_id, business_id: p.business_id ?? undefined, name: p.name, sku: p.sku_code ?? p.sku, unit_price: p.unit_price, image_url: p.image_url, currency: p.currency ?? resolveCardCurrency?.(p) }))
          : [{ id: msg.parsed.id, product_id: msg.parsed.product_id, business_id: msg.parsed.business_id ?? undefined, name: msg.parsed.name, sku: msg.parsed.sku, unit_price: msg.parsed.unit_price, image_url: msg.parsed.image_url, currency: msg.parsed.currency ?? resolveCardCurrency?.({ product_id: msg.parsed.product_id, id: msg.parsed.id }) }];
        const singleItem = productItems[0];
        const productTotal = productItems.reduce((sum, p) => sum + convertToDisplay(p.unit_price || 0, p.currency), 0);
        // Only the product owner (sharer) may create an order/quotation; legacy cards without business_id are allowed.
        const ownsProducts = productItems.every((p) => p.business_id == null || p.business_id === currentUser?.id);

        const prevMsg = idx > 0 ? messages[idx - 1] : null;
        const showDayDivider = !prevMsg || formatToLocaleDateString(prevMsg.created_at) !== formatToLocaleDateString(msg.created_at);

        return (
          <React.Fragment key={msg.id}>
            {showDayDivider && (
              <div className="flex items-center justify-center my-5 select-none">
                <span className="px-3 py-1 rounded-full bg-surface-2 text-[11px] font-medium text-muted">
                  {formatToLocaleDateString(msg.created_at, { weekday: "short", month: "short", day: "numeric" })}
                </span>
              </div>
            )}

            <div id={`msg-${msg.id}`} className={cn("flex mb-4 group rounded-[14px] scroll-mt-28", isMe ? "justify-end" : "justify-start", highlightId === msg.id && "animate-[flashBg_2s_ease_both]")}>
              <div className="max-w-[78%] relative">
                {/* Reply Indicator Preview */}
                {msg.parsed.reply_to && (
                  <div className={cn("border-l-2 border-primary bg-primary-soft rounded-r-[8px] rounded-l-none py-[3px] px-[9px] text-[11px] mb-[7px] text-text-2", isMe && "bg-black/16 border-l-white/85")}>
                    <b className={cn("text-primary", isMe && "text-white")}>{msg.parsed.reply_to.sender}:</b>
                    <span className={cn("block text-muted mt-px", isMe && "text-white/82")}>{msg.parsed.reply_to.text}</span>
                  </div>
                )}

                {/* Standard Text or Custom structural types */}
                {!isQuotation && !isProduct && !isInvoice && (
                  <div className={cn("max-w-[470px] py-[11px] px-[15px] text-[13.5px] leading-[1.55]", isMe ? "bg-primary text-white rounded-[16px_16px_4px_16px] shadow-[0_2px_8px_rgba(194,65,12,.3)]" : "bg-surface border border-border rounded-[16px_16px_16px_4px] shadow-sm")}>
                    {/* Image Attachment Preview */}
                    {msg.parsed.type === "image" && msg.parsed.file_url && (
                      <div
                        className="mb-2 max-w-[220px] rounded-[10px] overflow-hidden border border-white/20 cursor-pointer"
                        onClick={() => {
                          if (onZoomDp) {
                            onZoomDp(getImgUrl(msg.parsed.file_url), "Image Attachment");
                          }
                        }}
                      >
                        <img src={getImgUrl(msg.parsed.file_url)} alt="Attachment" className="w-full h-auto object-cover animate-fade" />
                      </div>
                    )}

                    {/* PDF Attachment Preview */}
                    {msg.parsed.type === "pdf" && msg.parsed.file_url && (
                      <div className="mb-2 flex items-center gap-2 bg-black/10 p-2.5 rounded-[10px] text-xs">
                        <FileText size={20} className="shrink-0" />
                        <span className="overflow-hidden text-ellipsis whitespace-nowrap max-w-[120px] font-semibold">{msg.parsed.file_name || "Document.pdf"}</span>
                        <a href={getImgUrl(msg.parsed.file_url)} target="_blank" rel="noreferrer" className="text-inherit ml-auto">
                          <Download size={16} />
                        </a>
                      </div>
                    )}

                    {/* Voice audio note message */}
                    {msg.parsed.type === "voice" && msg.parsed.file_url && (
                      <div className="mb-2 flex items-center gap-2 p-2 rounded-[10px] bg-black/10">
                        <SpeakerSimpleHigh size={16} className="shrink-0" />
                        <audio src={getImgUrl(msg.parsed.file_url)} controls className="h-6 w-40" style={{ color: isMe ? "#fff" : "#000" }} />
                      </div>
                    )}

                    <p className="m-0">{msg.parsed.text}</p>
                  </div>
                )}

                {/* Custom Product Cards — multi: one combined card */}
                {multiProduct && (
                  <div className="bg-surface border border-border rounded-[14px] overflow-hidden mt-[9px] max-w-[330px] shadow-sm">
                    <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-border bg-surface-2">
                      <div className="flex items-center justify-center w-9 h-9 rounded-[10px] bg-primary-soft shrink-0">
                        <ShoppingBag size={18} weight="duotone" className="text-primary" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[13px] font-bold text-text m-0 leading-tight">Products Shared</h4>
                        <span className="text-[11px] text-muted font-medium font-[family-name:var(--font-mono)]">{productItems.length} items</span>
                      </div>
                    </div>

                    <div className="p-3.5 flex flex-col gap-2">
                      {productItems.map((p, i) => (
                        <div key={i} className="flex items-center gap-2.5">
                          <div className="w-[38px] h-[38px] rounded-[9px] bg-surface-2 border border-border overflow-hidden shrink-0">
                            {p.image_url ? (
                              <img src={getImgUrl(p.image_url)} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Package size={14} weight="duotone" className="text-muted" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-text overflow-hidden text-ellipsis whitespace-nowrap m-0">{p.name}</p>
                            <span className="text-[10.5px] text-muted font-medium font-[family-name:var(--font-mono)]">SKU: {p.sku || "N/A"}</span>
                          </div>
                          <span className="font-[family-name:var(--font-mono)] font-bold text-[12.5px] text-text shrink-0">
                            {(p.unit_price || 0) ? formatCurrency(p.unit_price || 0, p.currency) : "—"}
                          </span>
                        </div>
                      ))}
                    </div>

                    {isMe && role === "business" && ownsProducts && (onCreateQuotation || onCreateOrder) ? (
                      <div className="border-t border-border px-3.5 py-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] text-muted font-medium">Total</span>
                          <span className="font-[family-name:var(--font-mono)] font-bold text-[15px] text-text">{formatCurrency(productTotal)}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            className="inline-flex items-center justify-center gap-[6px] h-[32px] rounded-[9px] px-3 text-[12px] font-semibold bg-primary-soft text-primary border-none cursor-pointer transition-colors hover:bg-primary/16"
                            onClick={() => onCreateQuotation?.(productItems)}
                          >
                            <FileText size={12} weight="bold" /> Create Quotation
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center justify-center gap-[6px] h-[32px] rounded-[9px] px-3 text-[12px] font-semibold bg-primary text-white border-none cursor-pointer transition-colors hover:bg-primary-shade"
                            onClick={() => onCreateOrder?.(productItems)}
                          >
                            <ShoppingBag size={12} weight="bold" /> Create Order
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="border-t border-border px-3.5 py-3">
                        <button
                          className="w-full inline-flex items-center justify-center gap-[6px] h-[32px] rounded-[9px] text-[12px] font-semibold bg-primary-soft text-primary border-none cursor-pointer transition-colors hover:bg-primary/16"
                          onClick={() => onRequestQuotation(productItems)}
                        >
                          <ShoppingBag size={13} weight="bold" /> Request Quote
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Custom Product Card — single */}
                {isProduct && !multiProduct && (
                  <div className="bg-surface border border-border rounded-[14px] overflow-hidden mt-[9px] max-w-[300px] shadow-sm">
                    <div className="h-[132px] bg-surface-2 flex items-center justify-center border-b border-border overflow-hidden">
                      {singleItem?.image_url ? (
                        <img src={getImgUrl(singleItem.image_url)} alt={singleItem.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-primary/8 to-transparent">
                          <ShoppingBag size={32} weight="duotone" className="text-primary/60" />
                          <span className="text-[10.5px] font-semibold text-muted uppercase tracking-wider">Product</span>
                        </div>
                      )}
                    </div>
                    <div className="p-3.5">
                      <div className="mb-2.5">
                        <h4 className="text-[13.5px] font-bold text-text overflow-hidden text-ellipsis whitespace-nowrap m-0">{singleItem?.name}</h4>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted bg-surface-2 py-0.5 px-2 rounded-[10px] font-medium font-[family-name:var(--font-mono)] mt-[6px]">
                          <Package size={10} weight="bold" className="text-muted" />
                          SKU: {singleItem?.sku || "N/A"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-[family-name:var(--font-mono)] font-bold text-[14px] text-primary">{formatCurrency(singleItem?.unit_price || 0, singleItem?.currency)}</span>
                        {!isMe && (
                          <button
                            className="inline-flex items-center gap-[6px] h-[32px] px-3 rounded-[9px] text-[12px] font-semibold bg-primary-soft text-primary border-none cursor-pointer transition-colors hover:bg-primary/16"
                            onClick={() => singleItem && onRequestQuotation(singleItem)}
                          >
                            <ShoppingBag size={12} weight="bold" /> Request Quote
                          </button>
                        )}
                      </div>

                      {isMe && role === "business" && ownsProducts && (onCreateQuotation || onCreateOrder) && (
                        <div className="mt-2.5 border-t border-border pt-2.5">
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              className="inline-flex items-center justify-center gap-[6px] h-[32px] rounded-[9px] px-3 text-[12px] font-semibold bg-primary-soft text-primary border-none cursor-pointer transition-colors hover:bg-primary/16"
                              onClick={() => onCreateQuotation?.(productItems)}
                            >
                              <FileText size={12} weight="bold" /> Create Quotation
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center justify-center gap-[6px] h-[32px] rounded-[9px] px-3 text-[12px] font-semibold bg-primary text-white border-none cursor-pointer transition-colors hover:bg-primary-shade"
                              onClick={() => onCreateOrder?.(productItems)}
                            >
                              <ShoppingBag size={12} weight="bold" /> Create Order
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Custom Invoice Card */}
                {isInvoice && (
                  <div className="bg-surface border border-primary-border rounded-[14px] mt-[9px] w-[302px] max-w-full shadow-sm border-t-[3px] overflow-hidden border-t-[var(--success)]">
                    <div className="flex items-center gap-2.5 py-3 px-3.5 border-b-0 pb-0">
                      <div className="text-[11.5px] font-extrabold flex items-center gap-1.5 text-[var(--success)]">
                        <FileText size={14} weight="fill" className="w-[14px] text-[var(--success)]" />
                        Invoice {msg.parsed.invoice_number}
                      </div>
                      <Badge variant="success" className="text-[10px] font-extrabold tracking-[0.04em] uppercase rounded-full py-[3px] px-[9px] whitespace-nowrap ml-auto bg-primary-soft text-primary">Shared</Badge>
                    </div>

                    <div className="flex gap-1.5 px-3.5 pb-2.5 border-t-0 pt-0 mt-0">
                      {invoiceDownloadUrl && (
                        <a
                          href={invoiceDownloadUrl(msg.parsed.invoice_number)}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 h-8 rounded-[9px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer no-underline bg-[rgba(5,150,105,.1)] text-[var(--success)] border border-[rgba(5,150,155,.25)]"
                        >
                          <Download size={13} weight="bold" className="w-[13px]" /> PDF
                        </a>
                      )}
                      <button
                        className="flex-1 h-8 rounded-[9px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer no-underline border border-border-strong text-text-2 hover:bg-surface-2"
                        onClick={() => setShareOptionsOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))}
                      >
                        <ShareFat size={13} weight="bold" className="w-[13px]" /> Share
                      </button>
                      {onRedirectToRecord && (
                        <button
                          className="flex-1 h-8 rounded-[9px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer no-underline border border-border-strong text-text-2 hover:bg-surface-2"
                          onClick={() => onRedirectToRecord("invoice")}
                        >
                          View
                        </button>
                      )}
                    </div>

                      {/* Invoice Share Options Box */}
                      {shareOptionsOpen[msg.id] && (
                        <div className="animate-slide-down pt-2">
                          <div className="flex gap-1.5">
                            <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold flex-1" onClick={() => handleWhatsAppShare("invoice", msg.parsed.invoice_number, invoiceDownloadUrl ? invoiceDownloadUrl(msg.parsed.invoice_number) : "")}>
                              <ShareFat size={12} className="text-[var(--success)]" /> WhatsApp
                            </button>
                            <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold flex-1" onClick={() => { setEmailInputOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] })); if (!shareEmail[msg.id]) { const convItem = conversations.find((c) => c.conversation_id === selectedConversation); if (convItem && convItem.peer_email) setShareEmail((prev) => ({ ...prev, [msg.id]: convItem.peer_email || "" })); } }}>
                              <EnvelopeSimple size={12} className="text-[var(--primary)]" /> Email
                            </button>
                            <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary p-1 w-9" title="Copy Link" onClick={() => copyShareableLink(invoiceDownloadUrl ? invoiceDownloadUrl(msg.parsed.invoice_number) : "")}>
                              <Link size={14} />
                            </button>
                          </div>
                          {emailInputOpen[msg.id] && (
                            <div className="bg-surface-2 border border-border rounded-[10px] p-2.5 animate-slide-down mt-2">
                               <p className="text-xs font-bold text-muted mb-1.5">Email Invoice PDF</p>
                              <div className="flex gap-1.5 items-center">
                                <input placeholder="Recipient email" aria-label="Recipient email" type="email" className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint flex-1 h-8 text-xs" value={shareEmail[msg.id] || ""} onChange={(e) => setShareEmail({ ...shareEmail, [msg.id]: e.target.value })} />
                                <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary h-8 text-xs px-3" onClick={() => handleShareEmailSubmit(msg.id, "invoice", msg.parsed.invoice_number)} disabled={emailSending[msg.id]}>
                                  {emailSending[msg.id] ? "..." : "Send"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                {/* Premium Interactive Quotation Card */}
                {isQuotation && (() => {
                  const qObj = quotations?.find((q) => q.id === msg.parsed.quotation_id);
                  const currentStatus = (qObj ? qObj.status : msg.parsed.status) || "";
                  const currentValue = qObj ? qObj.total_value : (msg.parsed.total_value || 0);
                  const cardCurrency = qObj?.currency || msg.parsed.currency;
                  const hasNegotiated = qObj ? qObj.has_negotiation : (offersByQuotation[msg.parsed.quotation_id]?.length > 0);
                  const isCustomer = qObj ? qObj.customer_id === currentUser?.id : (!isMe);

                  return (
                    <div className="bg-surface border border-border rounded-[16px] mt-[9px] w-[302px] max-w-full shadow-sm overflow-hidden">
                      <div className="flex items-center gap-2.5 pt-3.5 px-4">
                        <div className="text-[12px] font-bold flex items-center gap-1.5 text-text">
                          <FileText size={15} weight="fill" className="w-[15px] text-primary" />
                          {msg.parsed.quotation_number}
                        </div>
                        <Badge variant={statusTone(currentStatus)} className="text-[10px] font-bold tracking-[0.05em] uppercase rounded-full py-[3px] px-[9px] whitespace-nowrap ml-auto">
                          {currentStatus}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-[1fr_auto] items-end gap-4 py-3.5 px-4 pb-4">
                        <div>
                          <div className="text-[10.5px] text-muted font-semibold uppercase tracking-wide">Total Value</div>
                          <div className="font-[family-name:var(--font-head)] text-[22px] font-bold text-primary tracking-[-0.02em] leading-tight">{formatCurrency(currentValue, cardCurrency)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10.5px] text-muted font-semibold uppercase tracking-wide">Expires</div>
                          <div className="text-xs font-semibold text-text-2">{msg.parsed.validity_date}</div>
                        </div>
                      </div>

                      <div className="mx-4 mb-3.5 rounded-[12px] bg-surface-2 border border-border overflow-hidden">
                        <div className="flex items-center justify-between px-3 py-2 border-b border-border">
                          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint flex items-center gap-1.5">
                            <ChatsTeardrop size={13} weight="bold" /> Negotiation
                          </div>
                          {["sent", "viewed"].includes(currentStatus) ? (
                            <span className="flex items-center gap-1 text-[10px] font-semibold text-muted">
                              <Clock size={11} /> Awaiting response
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-muted">{offersByQuotation[msg.parsed.quotation_id]?.length || 0} offer{(offersByQuotation[msg.parsed.quotation_id]?.length || 0) === 1 ? "" : "s"}</span>
                          )}
                        </div>
                        {offersByQuotation[msg.parsed.quotation_id]?.length > 0 ? (
                          <div className="px-3 py-1">
                            {offersByQuotation[msg.parsed.quotation_id].map((off: Offer, oi: number) => (
                              <div key={off.id} className="py-1.5 border-b border-dashed border-border last:border-b-0">
                                <div className="flex items-center justify-between text-[11.5px]">
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${oi === (offersByQuotation[msg.parsed.quotation_id].length - 1) ? "bg-primary" : "bg-muted/50"}`} />
                                    <span className="text-muted truncate">{off.sender_name}</span>
                                  </span>
                                  <span className="font-[family-name:var(--font-mono)] font-semibold text-text-2 shrink-0">{formatCurrency(off.proposed_amount, cardCurrency)}</span>
                                </div>
                                {off.comment ? (
                                  <p className="text-[11px] text-text-2 leading-[1.4] mt-1 px-3">{off.comment}</p>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="px-3 py-2.5 text-[11px] text-muted">No offers yet — waiting on the other party.</div>
                        )}
                        {currentStatus === "counter_offer" && (
                          <div className="flex items-center gap-1.5 px-3 py-2 border-t border-border bg-primary-soft/50 text-[10.5px] font-semibold text-primary">
                            <TrendUp size={12} weight="bold" /> Negotiation in progress
                          </div>
                        )}
                      </div>

                      <div className="flex gap-1.5 px-4 pb-2.5">
                        {quotationDownloadUrl && (
                          <a
                            href={quotationDownloadUrl(msg.parsed.quotation_id)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 h-8 rounded-[10px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer no-underline border border-border-strong bg-surface text-text-2 hover:bg-surface-2"
                          >
                            <FileText size={13} weight="bold" className="w-[13px]" /> PDF
                          </a>
                        )}
                        <button
                          className="flex-1 h-8 rounded-[10px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer border border-border-strong bg-surface text-text-2 hover:bg-surface-2"
                          onClick={() => setShareOptionsOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))}
                        >
                          <ShareFat size={13} weight="bold" className="w-[13px]" /> Share
                        </button>
                        {onRedirectToRecord && (
                          <button
                            className="flex-1 h-8 rounded-[10px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer border border-border-strong bg-surface text-text-2 hover:bg-surface-2"
                            onClick={() => onRedirectToRecord(currentStatus === "converted_to_order" ? "order" : "quotation")}
                          >
                            {currentStatus === "converted_to_order" ? "Order" : "View"}
                          </button>
                        )}
                      </div>

                      {/* Quotation Share Options Box */}
                      {shareOptionsOpen[msg.id] && (
                        <div className="animate-slide-down pt-1">
                          <div className="flex gap-1.5 px-4">
                            <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold flex-1" onClick={() => handleWhatsAppShare("quotation", msg.parsed.quotation_number, quotationDownloadUrl ? quotationDownloadUrl(msg.parsed.quotation_id) : "")}>
                              <ShareFat size={12} className="text-[var(--success)]" /> WhatsApp
                            </button>
                            <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold flex-1" onClick={() => { setEmailInputOpen((prev) => ({ ...prev, [msg.id]: !prev[msg.id] })); if (!shareEmail[msg.id]) { const convItem = conversations.find((c) => c.conversation_id === selectedConversation); if (convItem && convItem.peer_email) setShareEmail((prev) => ({ ...prev, [msg.id]: convItem.peer_email || "" })); } }}>
                              <EnvelopeSimple size={12} className="text-[var(--primary)]" /> Email
                            </button>
                            <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary p-1 w-9" title="Copy Link" onClick={() => copyShareableLink(quotationDownloadUrl ? quotationDownloadUrl(msg.parsed.quotation_id) : "")}>
                              <Link size={14} />
                            </button>
                          </div>
                          {emailInputOpen[msg.id] && (
                            <div className="bg-surface-2 border border-border rounded-[10px] p-2.5 animate-slide-down mt-2">
                              <p className="text-xs font-bold text-muted mb-1.5">Email Quotation PDF</p>
                              <div className="flex gap-1.5 items-center">
                                <input placeholder="Recipient email" aria-label="Recipient email" type="email" className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint flex-1 h-8 text-xs" value={shareEmail[msg.id] || ""} onChange={(e) => setShareEmail({ ...shareEmail, [msg.id]: e.target.value })} />
                                <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary h-8 text-xs px-3" onClick={() => handleShareEmailSubmit(msg.id, "quotation", msg.parsed.quotation_id)} disabled={emailSending[msg.id]}>
                                  {emailSending[msg.id] ? "..." : "Send"}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Interactive workflow buttons */}
                      {["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(currentStatus) && (
                        <div className="flex flex-col gap-1.5 px-4 pb-3.5">
                          {currentStatus !== "accepted" ? (
                            <>
                              {(() => {
                                const list = offersByQuotation[msg.parsed.quotation_id] || [];
                                const latest = list[list.length - 1];
                                const isMyTurn = latest && latest.sender_id !== currentUser?.id;
                                if (isMyTurn) {
                                  return (
                                    <button
                                      className="w-full h-9 rounded-[10px] bg-primary text-white text-[11.5px] font-bold hover:bg-primary-hover active:scale-[0.99]"
                                      onClick={() => onFinalizeOffer(msg.parsed.quotation_id, latest.id)}
                                    >
                                      Finalize Offer ({formatCurrency(latest.proposed_amount, cardCurrency)})
                                    </button>
                                  );
                                }
                                if (list.length === 0 && !isCustomer) {
                                  return null;
                                }
                                const showCounterForm = showCounterBox[msg.parsed.quotation_id];
                                return (
                                  <button
                                    className="w-full h-9 rounded-[10px] bg-primary text-white text-[11.5px] font-bold hover:bg-primary-hover active:scale-[0.99]"
                                    onClick={() => onToggleCounterBox(msg.parsed.quotation_id)}
                                  >
                                    {showCounterForm ? "Hide Counter Offer" : "Propose Counter Offer"}
                                  </button>
                                );
                              })()}
                              <div className="flex gap-1.5">
                                {isCustomer && (
                                  <button
                                    className="flex-1 h-8 rounded-[10px] text-[11.5px] font-bold bg-success/15 border border-success/40 text-[var(--success)] hover:bg-success/20"
                                    onClick={() => onRespondQuotation(msg.parsed.quotation_id, "accept")}
                                  >
                                    Accept
                                  </button>
                                )}
                                {(() => {
                                  const list = offersByQuotation[msg.parsed.quotation_id] || [];
                                  const latest = list[list.length - 1];
                                  const isMyTurn = latest && latest.sender_id !== currentUser?.id;
                                  if (isMyTurn) {
                                    return (
                                      <button
                                        className="flex-1 h-8 rounded-[10px] text-[11.5px] font-bold border border-border-strong bg-surface text-text-2 hover:bg-surface-2"
                                        onClick={() => onToggleCounterBox(msg.parsed.quotation_id)}
                                      >
                                        {showCounterBox[msg.parsed.quotation_id] ? "Hide Counter Offer" : "Counter"}
                                      </button>
                                    );
                                  }
                                  return null;
                                })()}
                                {isCustomer && (
                                  <button
                                    className="flex-1 h-8 rounded-[10px] text-[11.5px] font-bold border border-danger/30 bg-surface text-danger hover:bg-danger-soft"
                                    onClick={() => onRespondQuotation(msg.parsed.quotation_id, "reject")}
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            </>
                          ) : (
                            <>
                              {isCustomer || (!isCustomer && !hasNegotiated) ? (
                                <button
                                  className="block w-full h-9 rounded-[10px] bg-primary text-white text-[11.5px] font-bold hover:bg-primary-hover active:scale-[0.99]"
                                  onClick={() => onToggleAddrBox(msg.parsed.quotation_id)}
                                >
                                  {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                </button>
                              ) : (
                                <p className="text-center text-[11.5px] text-primary font-semibold bg-primary-soft py-2.5 rounded-[10px] border border-primary-border">
                                  Awaiting customer order confirmation (negotiation occurred).
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      )}

                      {/* Inline Input Boxes for Counter Offers */}
                      {showCounterBox[msg.parsed.quotation_id] && (
                        <div className="flex flex-col gap-2 px-4 pb-3 animate-slide-down">
                          <div className="rounded-[12px] bg-surface-2 border border-border p-2.5 flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint px-1">Propose a counter offer</label>
                            <input
                              className="w-full border border-border-strong bg-surface rounded-[10px] py-2.5 px-3 text-[12.5px] text-text focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint"
                              placeholder="Proposed amount (INR)"
                              type="text"
                              inputMode="decimal"
                              value={counterAmount[msg.parsed.quotation_id] || ""}
                              onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") onSetCounterAmount(msg.parsed.quotation_id, e.target.value); }}
                            />
                            <input
                              className="w-full border border-border-strong bg-surface rounded-[10px] py-2.5 px-3 text-[12.5px] text-text focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint"
                              placeholder="Brief comment (optional)"
                              value={counterComment[msg.parsed.quotation_id] || ""}
                              onChange={(e) => onSetCounterComment(msg.parsed.quotation_id, e.target.value)}
                            />
                            <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary h-9 w-full text-xs font-bold hover:bg-primary-hover" onClick={() => onSubmitCounterOffer(msg.parsed.quotation_id)}>
                              Submit Offer
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Inline Input Boxes for Shipping Address */}
                      {showAddrBox[msg.parsed.quotation_id] && (() => {
                        const customerAddressString = role === "customer"
                          ? (currentUser?.address || "")
                          : (qObj?.customer_details?.address || "");
                        const savedAddresses = customerAddressString
                          .split("\n")
                          .map((a) => a.trim())
                          .filter((a) => a.length > 0);

                        return (
                          <div className="flex flex-col gap-2 px-4 pb-3 animate-slide-down">
                            <div className="rounded-[12px] bg-surface-2 border border-border p-2.5 flex flex-col gap-1.5">
                             {savedAddresses.length > 0 && (
                               <div className="flex flex-col gap-1">
                                 <label className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint">Select Saved Address</label>
                                 <Select
                                    value={deliveryAddr[msg.parsed.quotation_id] || ""}
                                    onValueChange={(val: string | null) => {
                                      const v = val ?? "";
                                      if (v !== "new") {
                                        onSetDeliveryAddr(msg.parsed.quotation_id, v);
                                      } else {
                                        onSetDeliveryAddr(msg.parsed.quotation_id, "");
                                      }
                                    }}
                                  >
                                    <SelectTrigger className="w-full border-border-strong bg-surface rounded-[10px] py-2 px-2.5 text-xs">
                                      <SelectValue placeholder="-- Select Saved Address --" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {savedAddresses.map((addr: string, idx: number) => (
                                        <SelectItem key={idx} value={addr}>{addr}</SelectItem>
                                      ))}
                                      <SelectItem value="new">+ Enter New Address</SelectItem>
                                    </SelectContent>
                                  </Select>
                              </div>
                            )}

                            {(!savedAddresses.length || !savedAddresses.includes(deliveryAddr[msg.parsed.quotation_id])) && (
                              <input
                                className="w-full border border-border-strong bg-surface rounded-[10px] py-2.5 px-3 text-[12.5px] text-text focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint"
                                placeholder="Enter delivery shipping address"
                                value={deliveryAddr[msg.parsed.quotation_id] || ""}
                                onChange={(e) => onSetDeliveryAddr(msg.parsed.quotation_id, e.target.value)}
                              />
                            )}

                            <button
                              className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary h-9 w-full text-xs font-bold hover:bg-primary-hover"
                              onClick={() => {
                                const finalAddr = (deliveryAddr[msg.parsed.quotation_id] || "").trim();
                                if (!finalAddr) {
                                  toast.error("Delivery address is required");
                                  return;
                                }
                                onSubmitConfirmOrder(msg.parsed.quotation_id, finalAddr);
                              }}
                            >
                              Confirm & Convert to Order
                            </button>
                          </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}

                {/* Message Reactions */}
                {msg.parsed.reactions && Object.keys(msg.parsed.reactions).length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {Object.entries(msg.parsed.reactions).map(([user, emoji]) => (
                      <span key={user} title={user} className="inline-flex items-center gap-1.5 mt-1.5 border border-border bg-surface rounded-xl py-[3px] px-[9px] shadow-sm text-xs">
                        {emoji}
                      </span>
                    ))}
                  </div>
                )}

                {/* Message Meta Info */}
                <div className="flex items-center gap-1.5 mt-1 text-[10px] text-[var(--muted)] px-1 opacity-70">
                  <span>{formatToLocaleTimeString(msg.created_at, { hour: '2-digit', minute: '2-digit' })}</span>
                  {isMe && (
                    msg.isSending ? (
                      <span className="text-[var(--muted)] animate-[pulse_1s_infinite]" title="Sending...">
                        <Clock size={14} className="inline-block" />
                      </span>
                    ) : (msg.status === "read" || msg.read_at) ? (
                      <span className="text-[var(--primary)]" title="Read (Blue double tick)">
                        <CheckCircle size={14} weight="fill" />
                      </span>
                    ) : msg.status === "delivered" ? (
                      <span className="text-[var(--muted)]" title="Delivered (Double tick)">
                        <CheckCircle size={14} />
                      </span>
                    ) : (
                      <span className="text-[var(--muted)]" title="Sent (Single tick)">
                        <Check size={14} />
                      </span>
                    )
                  )}
                </div>

                {/* Message Quick Menu */}
                <div className={cn("absolute top-1/2 -translate-y-1/2 hidden items-center gap-[2px] bg-surface border border-border rounded-[10px] p-[3px] shadow-md z-10 group-hover:flex", isMe ? "right-[calc(100%+8px)]" : "left-[calc(100%+8px)]")}>
                  <button
                    className="w-7 h-7 rounded-[8px] flex items-center justify-center text-muted transition-colors hover:bg-surface-2 hover:text-text"
                    aria-label="Reply to message"
                    onClick={() => onReplyMessage(msg)}
                  >
                    <ArrowBendUpLeft size={14} />
                  </button>
                  <button
                    className="w-7 h-7 rounded-[8px] flex items-center justify-center text-muted transition-colors hover:bg-surface-2 hover:text-text"
                    aria-label="Forward message"
                    onClick={() => {
                      onForwardMessage(msg);
                      onOpenForwardModal();
                    }}
                  >
                    <ShareFat size={14} />
                  </button>
                  {isMe && (
                    <button
                      className="w-7 h-7 rounded-[8px] flex items-center justify-center text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                      aria-label="Delete message"
                      onClick={() => onDeleteMessage(msg.id)}
                    >
                      <Trash size={14} />
                    </button>
                  )}
                  <button
                    className="w-7 h-7 rounded-[8px] flex items-center justify-center text-muted transition-colors hover:bg-warning-soft hover:text-warning"
                    aria-label="React to message"
                    onClick={() => onSetActiveMessageMenu(msg.id)}
                  >
                    <Smiley size={14} />
                  </button>
                </div>

                {/* Hover reactions panel */}
                {activeMessageMenu === msg.id && (
                  <div className="absolute top-[calc(100%+4px)] left-0 bg-surface border border-border rounded-[14px] shadow-md p-2 flex gap-1 flex-wrap w-[196px] z-30">
                    {emojiList.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className="w-[30px] h-[30px] rounded-[8px] flex items-center justify-center text-[15px] transition-colors hover:bg-surface-2"
                        onClick={() => onReactToMessage(msg.id, emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                    <button className="w-[30px] h-[30px] rounded-[8px] flex items-center justify-center text-[15px] transition-colors hover:bg-surface-2" onClick={() => onSetActiveMessageMenu(null)}>
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </>
  );
}
