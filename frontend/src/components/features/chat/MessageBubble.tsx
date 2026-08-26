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
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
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
  file_url?: string;
  file_name?: string;
  reply_to?: { sender?: string; text?: string };
  pinned?: boolean;
};

export type MessageView = Message & { parsed: ParsedMessage };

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
  formatCurrency: (val: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  quotationDownloadUrl?: (qId: number) => string;
  invoiceDownloadUrl?: (invoiceNumber: string) => string;
  onRedirectToRecord?: (type: "quotation" | "order" | "invoice") => void;
  onZoomDp?: (url: string, name: string) => void;
  onRequestQuotation: (product: ChatCardProduct) => Promise<void>;
  role: string;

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
  role,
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
        const isQuotation = msg.parsed.type === "quotation";
        const isProduct = msg.parsed.type === "product";
        const isInvoice = msg.parsed.type === "invoice";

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

                {/* Custom Product Card */}
                {isProduct && (
                  <div className="bg-surface border border-border rounded-[14px] overflow-hidden mt-[9px] max-w-[300px] shadow-sm">
                    <div className="h-[144px] bg-surface-2 flex items-center justify-center border-b border-border overflow-hidden">
                      {msg.parsed.image_url ? (
                        <img src={getImgUrl(msg.parsed.image_url)} alt={msg.parsed.name} className="w-full h-full object-cover" />
                      ) : (
                        <ShoppingBag size={36} weight="duotone" className="text-muted" />
                      )}
                    </div>
                    <div className="p-3.5">
                      <div className="mb-3">
                        <h4 className="text-[13.5px] font-bold text-text overflow-hidden text-ellipsis whitespace-nowrap m-0">{msg.parsed.name}</h4>
                        <span className="inline-block text-[11px] text-muted bg-surface-2 py-0.5 px-2 rounded-[10px] font-medium font-[family-name:var(--font-mono)] mt-[5px]">SKU: {msg.parsed.sku || "N/A"}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border pt-2.5">
                        <span className="font-[family-name:var(--font-mono)] font-bold text-[13.5px] text-primary">{formatCurrency(msg.parsed.unit_price || 0)}</span>
                        {(msg.sender_id !== currentUser?.id) && (
                          <button
                            className="inline-flex items-center gap-[5px] h-[30px] px-3 rounded-[10px] text-[11.5px] font-semibold bg-primary-soft text-primary border-none cursor-pointer transition-colors hover:bg-primary/16"
                            onClick={() => onRequestQuotation({
                              id: msg.parsed.product_id,
                              name: msg.parsed.name,
                              product_id: msg.parsed.sku
                            })}
                          >
                            <ShoppingBag size={12} weight="bold" /> Request Quote
                          </button>
                        )}
                      </div>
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
                                <input placeholder="Recipient email" type="email" className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint flex-1 h-8 text-xs" value={shareEmail[msg.id] || ""} onChange={(e) => setShareEmail({ ...shareEmail, [msg.id]: e.target.value })} />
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
                  const hasNegotiated = qObj ? qObj.has_negotiation : (offersByQuotation[msg.parsed.quotation_id]?.length > 0);

                  return (
                    <div className="bg-surface border border-primary-border rounded-[14px] mt-[9px] w-[302px] max-w-full shadow-sm border-t-[3px] border-t-primary overflow-hidden">
                      <div className="flex items-center gap-2.5 py-3 px-3.5 pb-[10px] border-b border-border">
                        <div className="text-[11.5px] font-extrabold flex items-center gap-1.5">
                          <FileText size={14} weight="fill" className="w-[14px] text-primary" />
                          {msg.parsed.quotation_number}
                        </div>
                        <Badge variant={statusTone(currentStatus)} className="text-[10px] font-extrabold tracking-[0.04em] uppercase rounded-full py-[3px] px-[9px] whitespace-nowrap ml-auto">
                          {currentStatus}
                        </Badge>
                      </div>

                      <div className="flex items-end justify-between py-3 px-3.5 pb-[10px]">
                        <div>
                          <div className="text-[11px] text-muted font-semibold">Total Value</div>
                          <div className="font-[family-name:var(--font-head)] text-[20px] font-bold text-primary tracking-[-0.02em] mt-[2px]">{formatCurrency(currentValue)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[11px] text-muted font-semibold">Expires</div>
                          <div className="text-xs font-semibold">{msg.parsed.validity_date}</div>
                        </div>
                      </div>

                      {msg.parsed.note && <div className="mx-3.5 mb-2.5 bg-surface-2 border border-border rounded-[10px] py-2 px-2.5 text-[11px] text-muted leading-[1.5]">{msg.parsed.note}</div>}

                      {offersByQuotation[msg.parsed.quotation_id]?.length > 0 && (
                        <div className="mx-3.5 mb-3 bg-surface-2 border border-border rounded-[10px] py-[9px] px-3">
                          <div className="text-[9.5px] font-extrabold tracking-[0.12em] uppercase text-faint mb-1.5">Negotiation History</div>
                          {offersByQuotation[msg.parsed.quotation_id].map((off: Offer) => (
                            <div key={off.id} className="flex justify-between text-[11px] py-1 border-b border-dashed border-border last:border-b-0">
                              <span className="text-muted text-[10px]">{off.sender_name} ({off.sender_role})</span>
                              <span className="font-[family-name:var(--font-mono)] font-semibold">{formatCurrency(off.proposed_amount)}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-1.5 px-3.5 pb-2.5">
                        {quotationDownloadUrl && (
                          <a
                            href={quotationDownloadUrl(msg.parsed.quotation_id)}
                            target="_blank"
                            rel="noreferrer"
                            className="flex-1 h-8 rounded-[9px] text-[11.5px] font-bold inline-flex items-center justify-center gap-[5px] cursor-pointer no-underline bg-primary-soft border border-primary-border text-primary hover:bg-primary/14"
                          >
                            <FileText size={13} weight="bold" className="w-[13px]" /> PDF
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
                            onClick={() => onRedirectToRecord(currentStatus === "converted_to_order" ? "order" : "quotation")}
                          >
                            {currentStatus === "converted_to_order" ? "Order" : "View"}
                          </button>
                        )}
                      </div>

                      {/* Quotation Share Options Box */}
                      {shareOptionsOpen[msg.id] && (
                        <div className="animate-slide-down pt-2">
                          <div className="flex gap-1.5">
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
                                <input placeholder="Recipient email" type="email" className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint flex-1 h-8 text-xs" value={shareEmail[msg.id] || ""} onChange={(e) => setShareEmail({ ...shareEmail, [msg.id]: e.target.value })} />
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
                        <div className="flex gap-1.5 px-3.5 pb-3">
                          {currentStatus === "counter_offer" && (
                            <p className="text-xs text-[var(--warning)] font-semibold flex items-center gap-1.5 bg-[rgba(180,83,9,.08)] p-2.5 rounded-[14px] border border-[rgba(180,83,9,.25)] mb-2">
                              <TrendUp size={14} /> Counter-offer / Negotiation in progress.
                            </p>
                          )}
                          <div className="flex flex-col gap-2">
                            {currentStatus !== "accepted" ? (
                              <>
                                <div className="flex flex-wrap gap-2">
                                  {(() => {
                                    const list = offersByQuotation[msg.parsed.quotation_id] || [];
                                    const latest = list[list.length - 1];
                                    if (latest && latest.sender_id !== currentUser?.id) {
                                      return (
                                        <button
                                          className="h-9 rounded-[9px] text-[11.5px] font-extrabold flex items-center justify-center gap-[5px] flex-[1.1] bg-primary text-white hover:bg-primary-hover"
                                          onClick={() => onFinalizeOffer(msg.parsed.quotation_id, latest.id)}
                                        >
                                          Finalize Offer ({formatCurrency(latest.proposed_amount)})
                                        </button>
                                      );
                                    }
                                    return null;
                                  })()}

                                  <button
                                    className="h-9 rounded-[9px] text-[11.5px] font-extrabold flex items-center justify-center gap-[5px] flex-1 border border-border-strong bg-surface text-text-2 font-bold hover:bg-surface-2"
                                    onClick={() => onToggleCounterBox(msg.parsed.quotation_id)}
                                  >
                                    {showCounterBox[msg.parsed.quotation_id] ? "Hide Counter Form" : "Propose Counter Offer"}
                                  </button>

                                  <button
                                    className="h-9 rounded-[9px] text-[11.5px] font-extrabold flex items-center justify-center gap-[5px] flex-1 border border-danger/30 text-danger font-bold hover:bg-danger-soft"
                                    onClick={() => onRespondQuotation(msg.parsed.quotation_id, "reject")}
                                  >
                                    Reject
                                  </button>
                                </div>
                                {currentUser?.role === "customer" && (
                                  <button
                                    className="block w-[calc(100%-28px)] mx-3.5 mb-3 h-9 rounded-[9px] bg-primary text-white text-[11.5px] font-extrabold hover:bg-primary-hover"
                                    onClick={() => onToggleAddrBox(msg.parsed.quotation_id)}
                                  >
                                    {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                {currentUser?.role === "customer" ? (
                                  <button
                                    className="block w-[calc(100%-28px)] mx-3.5 mb-3 h-9 rounded-[9px] bg-primary text-white text-[11.5px] font-extrabold hover:bg-primary-hover"
                                    onClick={() => onToggleAddrBox(msg.parsed.quotation_id)}
                                  >
                                    {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                  </button>
                                ) : (
                                  !hasNegotiated ? (
                                    <button
                                      className="block w-[calc(100%-28px)] mx-3.5 mb-3 h-9 rounded-[9px] bg-primary text-white text-[11.5px] font-extrabold hover:bg-primary-hover"
                                      onClick={() => onToggleAddrBox(msg.parsed.quotation_id)}
                                    >
                                      {showAddrBox[msg.parsed.quotation_id] ? "Hide Order Form" : "Confirm & Convert to Order"}
                                    </button>
                                  ) : (
                                    <p className="text-center text-xs text-[var(--primary)] font-semibold bg-[var(--primary-soft)] p-2 rounded-[14px] border border-[var(--primary-border)]">
                                      Awaiting customer order confirmation (negotiation occurred).
                                    </p>
                                  )
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Inline Input Boxes for Counter Offers */}
                      {showCounterBox[msg.parsed.quotation_id] && (
                        <div className="flex flex-col gap-1.5 p-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[10px] mt-2 animate-slide-down">
                           <input
                             className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint h-10 text-xs"
                             placeholder="Proposed amount (INR)"
                             type="number"
                             value={counterAmount[msg.parsed.quotation_id] || ""}
                             onChange={(e) => onSetCounterAmount(msg.parsed.quotation_id, e.target.value)}
                           />
                           <input
                             className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint h-10 text-xs"
                             placeholder="Brief comment (optional)"
                             value={counterComment[msg.parsed.quotation_id] || ""}
                             onChange={(e) => onSetCounterComment(msg.parsed.quotation_id, e.target.value)}
                           />
                           <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary h-10 w-full text-xs font-semibold" onClick={() => onSubmitCounterOffer(msg.parsed.quotation_id)}>
                            Submit Offer
                          </button>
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
                          <div className="flex flex-col gap-1.5 p-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-[10px] mt-2 animate-slide-down">
                             {savedAddresses.length > 0 && (
                               <div className="flex flex-col gap-1">
                                 <label className="text-xs font-bold text-[var(--muted)] uppercase tracking-wider">Select Saved Address</label>
                                 <select
                                   className="w-full border border-border bg-surface rounded-[var(--radius-ctrl)] py-[0.35rem] px-[0.6rem] text-text text-[0.75rem] leading-4 focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] w-full text-xs h-10"
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val !== "new") {
                                      onSetDeliveryAddr(msg.parsed.quotation_id, val);
                                    } else {
                                      onSetDeliveryAddr(msg.parsed.quotation_id, "");
                                    }
                                  }}
                                  value={deliveryAddr[msg.parsed.quotation_id] || ""}
                                >
                                  <option value="">-- Select Saved Address --</option>
                                  {savedAddresses.map((addr: string, idx: number) => (
                                    <option key={idx} value={addr}>{addr}</option>
                                  ))}
                                  <option value="new">+ Enter New Address</option>
                                </select>
                              </div>
                            )}

                            {(!savedAddresses.length || !savedAddresses.includes(deliveryAddr[msg.parsed.quotation_id])) && (
                              <input
                                className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-[0.6rem] px-[0.8rem] text-text text-[13.5px] focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint h-10 text-xs"
                                placeholder="Enter delivery shipping address"
                                value={deliveryAddr[msg.parsed.quotation_id] || ""}
                                onChange={(e) => onSetDeliveryAddr(msg.parsed.quotation_id, e.target.value)}
                              />
                            )}

                            <button
                              className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary h-10 w-full text-xs font-semibold"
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
