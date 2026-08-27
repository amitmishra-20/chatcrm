"use client";

import React from "react";
import {
  FileText,
  PaperPlaneTilt,
  CheckCircle,
  TrendUp,
  Plus,
  DotsThreeVertical,
  Trash,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuthContext } from "@/contexts/AuthContext";
import { useProductsContext } from "@/contexts/ProductsContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { formatCurrency, statusTone } from "@/lib/helpers";
import type { ChatSearchUser, Offer, Product, Quotation, QuoteLine, User } from "@/types";
import { quotationSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { FieldError } from "@/components/ui/field-error";

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const AVATAR_COLORS = [
  "#E2A23B", "#7BA7FF", "#B488D9", "#D9806E", "#8AC6A8",
  "#9CC46A", "#D9A066", "#E7B84B", "#7FBFD9", "#C9B17F",
];

function getAvatarBg(name: string): string {
  return AVATAR_COLORS[hashStr(name) % AVATAR_COLORS.length];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export default function QuotationsTab() {
  const { currentUser, role } = useAuthContext();
  const { activeProducts } = useProductsContext();
  const {
    addLine,
    confirmOrderFromQuotation,
    deliveryAddressByQuotation,
    filteredQuotations,
    finalizeOffer,
    loadOffers,
    offerAmount,
    offerComment,
    offersByQuotation,
    openedOfferPanel,
    placeCounterOffer,
    quotationDownloadUrl,
    quotationFilter,
    quoteCreationMode,
    quoteCustomerQuery,
    quoteCustomerResults,
    quoteDiscount,
    quoteExtMobile,
    quoteExtName,
    quoteLines,
    quoteShipping,
    quoteValidity,
    removeLine,
    saveQuotation,
    searchQuotationCustomers,
    selectedQuoteCustomer,
    setDeliveryAddressByQuotation,
    setOfferAmount,
    setOfferComment,
    setOpenedOfferPanel,
    setQuotationFilter,
    setQuoteCreationMode,
    setQuoteCustomerQuery,
    setQuoteCustomerResults,
    setQuoteDiscount,
    setQuoteExtMobile,
    setQuoteExtName,
    setQuoteLines,
    setQuoteShipping,
    setQuoteValidity,
    setSelectedQuoteCustomer,
    shareQuotationViaEmail,
    updateLine,
  } = useQuotationsContext();
  const { errors: quoteErrors, validate: quoteValidate, validateField: quoteValidateField, clearErrors: clearQuoteErrors } = useFormValidation(quotationSchema);

  const [quoteModalOpen, setQuoteModalOpen] = React.useState(false);
  const [emailInputOpen, setEmailInputOpen] = React.useState<Record<number, boolean>>({});
  const [shareEmail, setShareEmail] = React.useState<Record<number, string>>({});
  const [emailSending, setEmailSending] = React.useState<Record<number, boolean>>({});

  const copyShareableLink = (qId: number) => {
    if (quotationDownloadUrl) {
      navigator.clipboard.writeText(quotationDownloadUrl(qId));
      toast.success("Public shareable link copied to clipboard!");
    }
  };

  const handleShareEmailSubmit = async (qId: number) => {
    const email = shareEmail[qId]?.trim() || "";
    if (!email) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setEmailSending((prev) => ({ ...prev, [qId]: true }));
    try {
      if (shareQuotationViaEmail) {
        await shareQuotationViaEmail(qId, email);
      }
      setEmailInputOpen((prev) => ({ ...prev, [qId]: false }));
    } catch {
      // errors handled by parent
    } finally {
      setEmailSending((prev) => ({ ...prev, [qId]: false }));
    }
  };

  /* ── Metrics ── */
  const metrics = React.useMemo(() => {
    let totalCount = filteredQuotations.length;
    let totalValue = 0;
    let acceptedCount = 0;
    let acceptedValue = 0;
    let pendingCount = 0;

    let sent = 0;
    let viewed = 0;
    let accepted = 0;
    let rejected = 0;
    let counterOffer = 0;

    filteredQuotations.forEach((q) => {
      totalValue += q.total_value || 0;
      const status = (q.status || "").toLowerCase();

      if (status === "sent") sent += 1;
      else if (status === "viewed") viewed += 1;
      else if (status === "accepted") accepted += 1;
      else if (status === "rejected") rejected += 1;
      else if (status === "counter_offer" || status === "negotiating") counterOffer += 1;

      if (q.status === "accepted") {
        acceptedCount += 1;
        acceptedValue += q.total_value || 0;
      } else if (["sent", "viewed", "counter_offer", "negotiating"].includes(q.status)) {
        pendingCount += 1;
      }
    });

    const conversionRate = totalCount > 0 ? Math.round((acceptedCount / totalCount) * 100) : 0;

    return {
      totalCount,
      totalValue,
      acceptedCount,
      acceptedValue,
      pendingCount,
      conversionRate,
      statusCounts: { sent, viewed, accepted, rejected, counterOffer },
    };
  }, [filteredQuotations]);

  /* ── Segmented-control tab counts ── */
  const segCounts = React.useMemo(() => {
    let draft = 0;
    let sentActive = 0;
    let acceptedActive = 0;
    let expired = 0;

    filteredQuotations.forEach((q) => {
      const s = (q.status || "").toLowerCase();
      if (s === "draft") draft += 1;
      else if (s === "sent" || s === "viewed" || s === "counter_offer" || s === "negotiating") sentActive += 1;
      else if (s === "accepted") acceptedActive += 1;
      else if (s === "expired" || s === "rejected") expired += 1;
    });

    return { draft, sent: sentActive, accepted: acceptedActive, expired };
  }, [filteredQuotations]);

  /* ── Map filter → actual statuses for filtering ── */
  const segToStatuses = (seg: string): string[] => {
    switch (seg) {
      case "draft": return ["draft"];
      case "sent": return ["sent", "viewed", "counter_offer", "negotiating"];
      case "accepted": return ["accepted"];
      case "expired": return ["expired", "rejected"];
      default: return [];
    }
  };

  const displayQuotations = React.useMemo(() => {
    if (quotationFilter === "all") return filteredQuotations;
    const statuses = segToStatuses(quotationFilter);
    return filteredQuotations.filter((q) => statuses.includes(q.status));
  }, [filteredQuotations, quotationFilter]);

  return (
    <div className="flex flex-col gap-5">
      {/* ── KPI Grid ── */}
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-lg:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary">
              <FileText size={18} weight="fill" />
            </span>
            {metrics.pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-success max-sm:hidden"><TrendUp size={12} weight="fill" /> +{metrics.pendingCount}</span>
            )}
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Total quotes</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.totalCount}</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">
            {formatCurrency(metrics.totalValue)} total value
          </p>
        </div>

        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning">
              <PaperPlaneTilt size={18} weight="fill" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Sent</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">
            {metrics.statusCounts.sent + metrics.statusCounts.viewed + metrics.statusCounts.counterOffer}
          </div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">awaiting reply</p>
        </div>

        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success">
              <CheckCircle size={18} weight="fill" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Accepted</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] text-success max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">
            {metrics.acceptedCount}
          </div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">
            {formatCurrency(metrics.acceptedValue)} won
          </p>
        </div>

        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex justify-between items-center">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-accent-soft text-accent">
              <TrendUp size={18} weight="fill" />
            </span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Conversion</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.conversionRate}%</div>
          </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">
            {metrics.acceptedCount} of {metrics.totalCount} accepted
          </p>
        </div>
      </div>

      {/* ── Segmented Control ── */}
      <div className="max-w-full overflow-x-auto [scrollbar-width:none] shrink-0">
        <div className="inline-flex min-w-max items-center gap-0.5 bg-surface-2 border border-border rounded-full p-[3px]">
        {(["all", "draft", "sent", "accepted", "expired"] as const).map((key) => (
          <button
            key={key}
            className={cn(
              "py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text",
              quotationFilter === key && "bg-surface text-text shadow-sm"
            )}
            onClick={() => setQuotationFilter(key)}
          >
            {key.charAt(0).toUpperCase() + key.slice(1)} <b>{key === "all" ? filteredQuotations.length : segCounts[key as keyof typeof segCounts]}</b>
          </button>
        ))}
        </div>
      </div>

      {/* ── Table Card ── */}
      <div className="hidden md:block bg-surface border border-border rounded-[var(--radius-card)] shadow-sm mt-5">
        <div className="overflow-x-auto [-webkit-overflow-scrolling:touch]">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Customer</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Quote</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Details</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Total</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Status</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {displayQuotations.map((q) => {
                const customerName = q.customer_details?.name || `Customer #${q.customer_id}`;
                const itemCount = q.items?.length || 0;
                const detailsText = q.validity_date
                  ? `${itemCount} item${itemCount !== 1 ? "s" : ""} · valid until ${q.validity_date}`
                  : `${itemCount} item${itemCount !== 1 ? "s" : ""}`;

                const chipVariant = (() => {
                  const s = (q.status || "").toLowerCase();
                  if (s === "accepted") return "accent" as const;
                  if (s === "sent" || s === "viewed" || s === "counter_offer" || s === "negotiating") return "warning" as const;
                  if (s === "expired" || s === "rejected") return "secondary" as const;
                  if (s === "draft") return "outline" as const;
                  return "secondary" as const;
                })();

                const chipLabel = (() => {
                  const s = (q.status || "").toLowerCase();
                  if (s === "counter_offer" || s === "negotiating") return "Counter Offer";
                  return q.status.charAt(0).toUpperCase() + q.status.slice(1).toLowerCase();
                })();

                return (
                  <tr key={q.id} className="transition-colors hover:bg-surface-2">
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <div className="flex items-center gap-3">
                        <span className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: getAvatarBg(customerName) }}>
                          {getInitials(customerName)}
                        </span>
                        <div className="font-bold">{customerName}</div>
                      </div>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <span className="font-mono text-muted">
                        {q.quotation_number}
                      </span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-muted">
                      {detailsText}
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                      <span className="tabular-nums font-bold">
                        {formatCurrency(q.total_value)}
                      </span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                      <Badge variant={chipVariant}>{chipLabel}</Badge>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <div className="flex gap-1 justify-end">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="View quotation"
                          onClick={() => {
                            setOpenedOfferPanel(openedOfferPanel === q.id ? null : q.id);
                            if (openedOfferPanel !== q.id) loadOffers(q.id);
                          }}
                        >
                          <FileText size={14} weight="bold" />
                        </Button>
                        {quotationDownloadUrl && (
                          <a
                            href={quotationDownloadUrl(q.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center h-[30px] w-[30px] rounded-[9px] text-text-2 hover:bg-surface-2 hover:text-text transition-all"
                            title="Download PDF"
                          >
                            <PaperPlaneTilt size={14} weight="bold" />
                          </a>
                        )}
                        <Button variant="ghost" size="icon-sm" title="More options">
                          <DotsThreeVertical size={14} weight="bold" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {displayQuotations.length === 0 && (
                <tr>
                  <td className="py-10 px-4 text-[13px] align-middle border-t border-border text-center" colSpan={6}>
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="w-[44px] h-[44px] rounded-full bg-surface-2 flex items-center justify-center text-faint">
                        <FileText size={22} weight="bold" />
                      </div>
                      <p className="font-bold text-[13px]">No quotations yet</p>
                      <p className="text-muted text-xs">
                        Quotes created from conversations will appear here.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Mobile Card List ── */}
      <div className="md:hidden flex flex-col gap-3 mt-5">
        {displayQuotations.map((q) => {
          const customerName = q.customer_details?.name || `Customer #${q.customer_id}`;
          const itemCount = q.items?.length || 0;
          const detailsText = q.validity_date
            ? `${itemCount} item${itemCount !== 1 ? "s" : ""} · valid until ${q.validity_date}`
            : `${itemCount} item${itemCount !== 1 ? "s" : ""}`;

          const chipVariant = (() => {
            const s = (q.status || "").toLowerCase();
            if (s === "accepted") return "accent" as const;
            if (s === "sent" || s === "viewed" || s === "counter_offer" || s === "negotiating") return "warning" as const;
            if (s === "expired" || s === "rejected") return "secondary" as const;
            if (s === "draft") return "outline" as const;
            return "secondary" as const;
          })();

          const chipLabel = (() => {
            const s = (q.status || "").toLowerCase();
            if (s === "counter_offer" || s === "negotiating") return "Counter Offer";
            return q.status.charAt(0).toUpperCase() + q.status.slice(1).toLowerCase();
          })();

          return (
            <div key={q.id} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: getAvatarBg(customerName) }}>
                    {getInitials(customerName)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[13.5px] truncate">{customerName}</div>
                    <div className="font-mono text-muted text-[11.5px]">{q.quotation_number}</div>
                  </div>
                </div>
                <Badge variant={chipVariant}>{chipLabel}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70 flex-wrap">
                <span className="text-[11.5px] text-muted min-w-0">{detailsText}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="tabular-nums font-bold">{formatCurrency(q.total_value)}</span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="View quotation"
                      onClick={() => {
                        setOpenedOfferPanel(openedOfferPanel === q.id ? null : q.id);
                        if (openedOfferPanel !== q.id) loadOffers(q.id);
                      }}
                    >
                      <FileText size={14} weight="bold" />
                    </Button>
                    {quotationDownloadUrl && (
                      <a
                        href={quotationDownloadUrl(q.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center h-[30px] w-[30px] rounded-[9px] text-text-2 hover:bg-surface-2 hover:text-text transition-all"
                        title="Download PDF"
                      >
                        <PaperPlaneTilt size={14} weight="bold" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {displayQuotations.length === 0 && (
          <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm px-5 py-10 text-center">
            <div className="flex flex-col items-center gap-2.5">
              <div className="w-[44px] h-[44px] rounded-full bg-surface-2 flex items-center justify-center text-faint">
                <FileText size={22} weight="bold" />
              </div>
              <p className="font-bold text-[13px]">No quotations yet</p>
              <p className="text-muted text-xs">
                Quotes created from conversations will appear here.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ── Expanded Detail Panel (card below table for expanded quotation view) ── */}
      {displayQuotations.map((q) => {
        if (openedOfferPanel !== q.id) return null;
        return (
          <div key={`detail-${q.id}`} className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm animate-slide-down p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: getAvatarBg(q.customer_details?.name || `Customer #${q.customer_id}`) }}>
                  {getInitials(q.customer_details?.name || `Customer #${q.customer_id}`)}
                </span>
                <div>
                  <div className="font-bold text-sm">
                    {q.customer_details?.name || `Customer #${q.customer_id}`}
                  </div>
                  <div className="font-mono text-muted text-[12.5px]">
                    {q.quotation_number}
                  </div>
                </div>
              </div>
              <Badge variant={statusTone(q.status) === "success" ? "success" : statusTone(q.status) === "warning" ? "warning" : statusTone(q.status) === "danger" ? "danger" : "secondary"}>
                {q.status}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-3.5 mb-4">
              <div className="py-3 px-3.5 bg-surface-2 rounded-[10px]">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Subtotal</div>
                <div className="tabular-nums font-bold mt-1">{formatCurrency(q.subtotal || q.total_value)}</div>
              </div>
              <div className="py-3 px-3.5 bg-surface-2 rounded-[10px]">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Discount</div>
                <div className="tabular-nums font-bold mt-1">{formatCurrency(q.discount || 0)}</div>
              </div>
              <div className="py-3 px-3.5 bg-surface-2 rounded-[10px]">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Shipping</div>
                <div className="tabular-nums font-bold mt-1">{formatCurrency(q.shipping_charges || 0)}</div>
              </div>
            </div>

            {q.items?.length > 0 && (
              <div className="mb-4">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mb-2">Line Items</div>
                {q.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 border-t border-border">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-[13px]">{item.product_name}</span>
                      <span className="text-muted text-xs">×{item.quantity}</span>
                    </div>
                    <span className="tabular-nums font-semibold text-[13px]">{formatCurrency(item.subtotal)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-border">
              <div className="flex items-center gap-2.5">
                {quotationDownloadUrl && (
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={quotationDownloadUrl(q.id)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <FileText size={14} weight="bold" /> Download PDF
                    </a>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    copyShareableLink(q.id);
                  }}
                >
                  Copy Link
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setEmailInputOpen((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                    const customerEmail = q.customer_details?.email;
                    if (!shareEmail[q.id] && customerEmail) {
                      setShareEmail((prev) => ({ ...prev, [q.id]: customerEmail }));
                    }
                  }}
                >
                  Share via Email
                </Button>
              </div>
            </div>

            {/* Email Share Box */}
            {emailInputOpen[q.id] && (
              <div className="flex gap-2.5 items-center mt-3 p-3 bg-surface-2 rounded-[10px] border border-border">
                <Input
                  className="flex-1 h-9 text-xs"
                  placeholder="Enter recipient email"
                  type="email"
                  value={shareEmail[q.id] || ""}
                  onChange={(e) => setShareEmail({ ...shareEmail, [q.id]: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => handleShareEmailSubmit(q.id)}
                  disabled={emailSending[q.id]}
                >
                  {emailSending[q.id] ? "Sending…" : "Send"}
                </Button>
              </div>
            )}

            {/* Offers / Negotiation Panel */}
            <div className="mt-4 p-3.5 bg-surface-2 rounded-[10px] border border-border">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mb-2.5">Negotiation</div>
              {offersByQuotation[q.id]?.length ? (
                offersByQuotation[q.id].map((off) => (
                  <div key={off.id} className="flex justify-between items-center text-[13px] py-2.5 border-b border-border">
                    <div>
                      <span className="font-bold">{off.sender_name}</span>
                      <span className="text-muted ml-1">({off.sender_role})</span>
                      {off.comment && <div className="text-muted text-xs mt-0.5">{off.comment}</div>}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="tabular-nums font-semibold">{formatCurrency(off.proposed_amount)}</span>
                      {off.sender_id !== currentUser?.id && q.status !== "accepted" && q.status !== "converted_to_order" && (
                        <Button size="sm" onClick={() => finalizeOffer(q.id, off.id)}>
                          Finalize
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted">No counter offers placed yet.</p>
              )}

              {q.status !== "accepted" && q.status !== "converted_to_order" && (
                <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-border">
                  <Input
                    type="number"
                    placeholder="Counter value"
                    className="w-[160px] h-9 text-xs"
                    value={offerAmount[q.id] || ""}
                    onChange={(e) => setOfferAmount({ ...offerAmount, [q.id]: Number(e.target.value) })}
                  />
                  <Input
                    placeholder="Comment"
                    className="w-[200px] h-9 text-xs"
                    value={offerComment[q.id] || ""}
                    onChange={(e) => setOfferComment({ ...offerComment, [q.id]: e.target.value })}
                  />
                  <Button size="sm" onClick={() => placeCounterOffer(q.id)}>Send Offer</Button>
                </div>
              )}
            </div>

            {/* Convert to Order */}
            {["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(q.status) && (role === "customer" || (role === "business" && !q.has_negotiation)) && (
              <div className="mt-4 pt-3.5 border-t border-border">
                <div className="text-xs font-bold mb-2">Convert Quotation to Order</div>
                <div className="flex gap-2 items-center">
                  <Input
                    placeholder="Enter Delivery Address"
                    className="flex-1 h-9 text-xs"
                    value={deliveryAddressByQuotation[q.id] || ""}
                    onChange={(e) => setDeliveryAddressByQuotation({
                      ...deliveryAddressByQuotation,
                      [q.id]: e.target.value,
                    })}
                  />
                  <Button
                    size="sm"
                    onClick={() => confirmOrderFromQuotation(q.id, deliveryAddressByQuotation[q.id])}
                  >
                    Confirm Order
                  </Button>
                </div>
              </div>
            )}

            {["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(q.status) && role === "business" && q.has_negotiation && (
              <div className="mt-4 p-3 bg-primary-soft border border-[var(--primary-border)] rounded-[10px] text-center">
                <p className="text-xs font-semibold text-primary">
                  Awaiting customer order confirmation (negotiation occurred).
                </p>
              </div>
            )}
          </div>
        );
      })}

      {/* ── Create Quotation Modal ── */}
      {role === "business" && quoteModalOpen && (
        <Dialog open onOpenChange={(open) => { if (!open) { setQuoteModalOpen(false); clearQuoteErrors(); } }}>
          <DialogContent className="sm:max-w-[430px] max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden">
            <DialogHeader className="px-5 py-4 border-b border-border">
              <DialogTitle className="font-bold">Create Quotation</DialogTitle>
            </DialogHeader>

            <div className="p-5 overflow-y-auto flex-1">
              <form onSubmit={(e) => { e.preventDefault(); const ok = quoteValidate({ creationMode: quoteCreationMode || "registered", selectedCustomer: selectedQuoteCustomer, extName: quoteExtName || "", extMobile: quoteExtMobile || "", lines: quoteLines.map(l => ({ productId: l.productId || null, quantity: l.quantity || 1 })), discount: quoteDiscount || 0, shipping: quoteShipping || 0, validity: quoteValidity || "" }); if (!ok) return; saveQuotation(e); setQuoteModalOpen(false); }} className="flex flex-col gap-3">

                {/* Customer mode toggle */}
                <div className="flex gap-1">
                  <Button type="button" variant={quoteCreationMode === "registered" ? "default" : "outline"} size="sm" className="h-6 px-2 text-[11px] rounded-md" onClick={() => setQuoteCreationMode?.("registered")}>Registered</Button>
                  <Button type="button" variant={quoteCreationMode === "external" ? "default" : "outline"} size="sm" className="h-6 px-2 text-[11px] rounded-md" onClick={() => setQuoteCreationMode?.("external")}>WhatsApp</Button>
                </div>

                {quoteCreationMode === "registered" ? (
                  <>
                    <div>
                      <Label>Customer</Label>
                      <div className="flex gap-1.5">
                        <Input placeholder="Username or email" value={quoteCustomerQuery} onChange={(e) => setQuoteCustomerQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); searchQuotationCustomers(); } }} />
                        <Button type="button" onClick={searchQuotationCustomers}>Search</Button>
                      </div>
                      <FieldError error={quoteErrors.selectedCustomer} />
                    </div>

                    {selectedQuoteCustomer && (
                      <div className="flex items-center gap-2 py-[7px] px-[10px] border border-border rounded-lg bg-surface-2">
                        <div className="w-[26px] h-[26px] rounded-[6px] bg-primary-soft flex items-center justify-center text-primary font-extrabold text-[10px] font-[family-name:var(--font-head)]">{getInitials(selectedQuoteCustomer.full_name)}</div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold">{selectedQuoteCustomer.full_name}</div>
                          <div className="text-[11px] text-muted">{selectedQuoteCustomer.email}</div>
                        </div>
                        <Button type="button" variant="ghost" size="icon-xs" className="text-muted" onClick={() => setSelectedQuoteCustomer(null)}><X size={12} weight="bold" /></Button>
                      </div>
                    )}

                    {quoteCustomerResults.length > 0 && (
                      <div className="border border-border rounded-lg max-h-[90px] overflow-y-auto">
                        {quoteCustomerResults.map((u) => (
                          <button key={u.id} type="button" onClick={() => { setSelectedQuoteCustomer(u); setQuoteCustomerResults([]); }} className={cn("flex items-center gap-2 w-full text-left py-1.5 px-[10px] text-xs cursor-pointer bg-transparent border-none text-text border-b border-border hover:bg-surface-2 transition-colors")}>
                            <div className="w-[22px] h-[22px] rounded-[5px] flex items-center justify-center text-white font-extrabold text-[8px] shrink-0" style={{ background: AVATAR_COLORS[hashStr(u.full_name) % AVATAR_COLORS.length] }}>{getInitials(u.full_name)}</div>
                            <span className="font-semibold">{u.full_name}</span>
                            <span className="text-muted ml-auto">{u.email}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <Label>Customer Name *</Label>
                      <Input placeholder="John Doe" value={quoteExtName || ""} onChange={(e) => { setQuoteExtName?.(e.target.value); quoteValidateField("extName", e.target.value); }} />
                      <FieldError error={quoteErrors.extName} />
                    </div>
                    <div>
                      <Label>WhatsApp Number *</Label>
                      <Input placeholder="+919876543210" value={quoteExtMobile || ""} onChange={(e) => { setQuoteExtMobile?.(e.target.value); quoteValidateField("extMobile", e.target.value); }} />
                      <FieldError error={quoteErrors.extMobile} />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <Label>Discount (INR)</Label>
                    <Input type="number" value={quoteDiscount} onChange={(e) => { setQuoteDiscount(Number(e.target.value)); quoteValidateField("discount", Number(e.target.value)); }} />
                    <FieldError error={quoteErrors.discount} />
                  </div>
                  <div>
                    <Label>Shipping (INR)</Label>
                    <Input type="number" value={quoteShipping} onChange={(e) => { setQuoteShipping(Number(e.target.value)); quoteValidateField("shipping", Number(e.target.value)); }} />
                    <FieldError error={quoteErrors.shipping} />
                  </div>
                </div>

                <div>
                  <Label>Valid Until</Label>
                  <Input type="date" value={quoteValidity} onChange={(e) => { setQuoteValidity(e.target.value); quoteValidateField("validity", e.target.value); }} />
                  <FieldError error={quoteErrors.validity} />
                </div>

                <div className="border-t border-border pt-2.5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-muted">Items</span>
                    <Button type="button" variant="outline" size="sm" className="h-6 px-2 text-[11px] rounded-md" onClick={() => addLine(setQuoteLines)}><Plus size={12} weight="bold" /> Add</Button>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {quoteLines.map((line, idx) => (
                      <div key={idx} className="flex gap-1.5 items-center">
                        <select
                          className="flex-1 h-8 rounded-md border border-border bg-surface px-3 py-1.5 text-[11px] outline-none focus:ring-2 focus:ring-ring"
                          value={line.productId}
                          onChange={(e) => updateLine(idx, { productId: e.target.value }, setQuoteLines)}
                        >
                          <option value="">Select product</option>
                          {activeProducts.map((p) => (
                            <option key={p.id} value={p.id}>{p.name} — {formatCurrency(p.unit_price)}</option>
                          ))}
                        </select>
                        <div className="flex items-center border border-border rounded-[6px] h-8 overflow-hidden shrink-0">
                          <button type="button" onClick={() => updateLine(idx, { quantity: Math.max(1, (line.quantity || 1) - 1) }, setQuoteLines)} className="w-6 h-full flex items-center justify-center border-0 border-r border-border bg-transparent text-muted cursor-pointer text-xs font-bold">−</button>
                          <input type="number" className="w-8 h-full text-center text-[11px] border-none outline-none font-bold bg-transparent" value={line.quantity || 1} onChange={(e) => updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) }, setQuoteLines)} />
                          <button type="button" onClick={() => updateLine(idx, { quantity: (line.quantity || 1) + 1 }, setQuoteLines)} className="w-6 h-full flex items-center justify-center border-0 border-l border-border bg-transparent text-muted cursor-pointer text-xs font-bold">+</button>
                        </div>
                        <Button type="button" variant="ghost" size="icon-xs" className="text-danger shrink-0" onClick={() => removeLine(idx, setQuoteLines)}><Trash size={12} weight="bold" /></Button>
                      </div>
                    ))}
                  </div>
                  <FieldError error={quoteErrors.lines} />
                </div>
                <div className="flex justify-between items-center border-t border-border pt-2.5">
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-muted">Total</div>
                    <div className="text-lg font-extrabold font-[family-name:var(--font-head)]">
                      {formatCurrency(
                        quoteLines.reduce((sum, l) => {
                          const p = activeProducts.find((pp) => String(pp.id) === String(l.productId));
                          return sum + (p ? p.unit_price * (l.quantity || 1) : 0);
                        }, 0) - quoteDiscount + quoteShipping
                      )}
                    </div>
                  </div>
                  <Button type="submit" size="sm"><PaperPlaneTilt size={13} weight="bold" /> Generate</Button>
                </div>
              </form>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
