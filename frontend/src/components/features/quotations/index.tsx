"use client";

import React from "react";
import {
  FileText,
  PaperPlaneTilt,
  CheckCircle,
  TrendUp,
  DotsThreeVertical,
  CaretRight,
} from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { toast } from "sonner";
import { useAuthContext } from "@/contexts/AuthContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { formatCurrency, convertToDisplay, statusTone } from "@/lib/helpers";
import type { Quotation } from "@/types";
import CreateQuotationDialog, { getAvatarBg, getInitials } from "./CreateQuotationDialog";

export default function QuotationsTab() {
  const { currentUser, role } = useAuthContext();
  const isAdmin = role === "admin";
  const {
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
    setDeliveryAddressByQuotation,
    setOfferAmount,
    setOfferComment,
    setOpenedOfferPanel,
    setQuotationFilter,
    shareQuotationViaEmail,
  } = useQuotationsContext();

  const [emailInputOpen, setEmailInputOpen] = React.useState<Record<number, boolean>>({});
  const [shareEmail, setShareEmail] = React.useState<Record<number, string>>({});
  const [emailSending, setEmailSending] = React.useState<Record<number, boolean>>({});
  const [quotationSearch, setQuotationSearch] = React.useState("");
  const [detailQuotation, setDetailQuotation] = React.useState<Quotation | null>(null);
  const [sheetHandoff, setSheetHandoff] = React.useState(false);
  const pendingDetailRef = React.useRef<number | null>(null);

  // While handing off, the summary sheet cross-fades out in place (see
  // `.sheet-handoff` in globals.css) instead of sliding away under the detail.
  React.useEffect(() => {
    document.body.classList.toggle("sheet-handoff", sheetHandoff);
    return () => document.body.classList.remove("sheet-handoff");
  }, [sheetHandoff]);

  const openDetailFromSheet = (quotationId: number) => {
    // Detail already visible: nothing to hand off to, so just drop the sheet.
    if (openedOfferPanel === quotationId) {
      setDetailQuotation(null);
      return;
    }
    // Slide the detail up over the summary sheet; the sheet fades out in place
    // and is removed once the detail has finished opening (handleDetailComplete).
    pendingDetailRef.current = quotationId;
    setSheetHandoff(true);
    setOpenedOfferPanel(quotationId);
    loadOffers(quotationId);
  };

  const handleDetailComplete = (open: boolean) => {
    if (!open) return;
    const pendingId = pendingDetailRef.current;
    if (pendingId == null) return;
    pendingDetailRef.current = null;
    setDetailQuotation(null);
    setSheetHandoff(false);
  };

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
    const totalCount = filteredQuotations.length;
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
      totalValue += convertToDisplay(q.total_value || 0, q.currency);
      const status = (q.status || "").toLowerCase();

      if (status === "sent") sent += 1;
      else if (status === "viewed") viewed += 1;
      else if (status === "accepted") accepted += 1;
      else if (status === "rejected") rejected += 1;
      else if (status === "counter_offer" || status === "negotiating") counterOffer += 1;

      if (q.status === "accepted") {
        acceptedCount += 1;
        acceptedValue += convertToDisplay(q.total_value || 0, q.currency);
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
    const base = quotationFilter === "all" ? filteredQuotations : filteredQuotations.filter((q) => segToStatuses(quotationFilter).includes(q.status));
    const q = quotationSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((quote) => (quote.customer_details?.name || `Customer #${quote.customer_id}`).toLowerCase().includes(q));
  }, [filteredQuotations, quotationFilter, quotationSearch]);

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
      <ListToolbar
        query={quotationSearch}
        onQueryChange={setQuotationSearch}
        placeholder="Search by customer name"
        value={quotationFilter}
        onValueChange={setQuotationFilter}
        filters={(["all", "draft", "sent", "accepted", "expired"] as const).map((key) => ({
          key,
          label: key.charAt(0).toUpperCase() + key.slice(1),
          count: key === "all" ? filteredQuotations.length : segCounts[key as keyof typeof segCounts],
        }))}
      />

      {/* ── Empty State ── */}
      {displayQuotations.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 border border-dashed rounded-[14px] px-5 py-14 text-center">
          <div className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-surface-2 text-muted">
            <FileText size={20} weight="regular" />
          </div>
          <p className="text-[14px] font-semibold text-text">
            {filteredQuotations.length === 0 ? "No quotations yet" : "No quotations match your search"}
          </p>
          <p className="text-[12px] text-muted">
            {filteredQuotations.length === 0 ? "Quotes created from conversations will appear here." : "Try a different search or filter."}
          </p>
        </Card>
      ) : (
      <>
      {/* ── Table Card ── */}
      <div className="hidden md:block bg-surface border border-border rounded-[var(--radius-card)] shadow-sm">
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
                        <div>
                          <div className="font-bold">{customerName}</div>
                          {!isAdmin && (
                            <Badge variant="secondary" className="mt-1">
                              {q.business_id === currentUser?.id ? "Sent" : "Received"}
                            </Badge>
                          )}
                        </div>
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
                        {formatCurrency(q.total_value, q.currency)}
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
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Mobile Card List ── */}
      <div className="md:hidden flex flex-col gap-3">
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
            <div key={q.id} onClick={() => setDetailQuotation(q)} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm active:scale-[0.99] transition-transform">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: getAvatarBg(customerName) }}>
                    {getInitials(customerName)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-[13.5px] truncate">{customerName}</div>
                    <div className="font-mono text-muted text-[11.5px]">{q.quotation_number}</div>
                    {!isAdmin && (
                      <Badge variant="secondary" className="mt-1">
                        {q.business_id === currentUser?.id ? "Sent" : "Received"}
                      </Badge>
                    )}
                  </div>
                </div>
                <Badge variant={chipVariant}>{chipLabel}</Badge>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70">
                <span className="text-[11.5px] text-muted min-w-0 truncate">{detailsText}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="tabular-nums font-bold text-[13px]">{formatCurrency(q.total_value, q.currency)}</span>
                  <CaretRight size={16} weight="bold" className="text-faint" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Mobile summary sheet ── */}
      <div className="md:hidden">
        <DetailSheet
          open={!!detailQuotation}
          onOpenChange={(open) => { if (!open) setDetailQuotation(null); }}
          title={detailQuotation ? (detailQuotation.customer_details?.name || `Customer #${detailQuotation.customer_id}`) : ""}
          subtitle={detailQuotation ? `${detailQuotation.quotation_number} · ${detailQuotation.items?.length || 0} item${(detailQuotation.items?.length || 0) === 1 ? "" : "s"}` : ""}
          media={
            detailQuotation && (
              <span className="h-full w-full flex items-center justify-center" style={{ background: getAvatarBg(detailQuotation.customer_details?.name || `Customer #${detailQuotation.customer_id}`) }}>
                {getInitials(detailQuotation.customer_details?.name || `Customer #${detailQuotation.customer_id}`)}
              </span>
            )
          }
          priceBanner={
            detailQuotation ? (
              <>
                <span className="text-[24px] font-bold font-[family-name:var(--font-mono)] tabular-nums tracking-[-0.02em]">{formatCurrency(detailQuotation.grand_total || detailQuotation.total_value, detailQuotation.currency)}</span>
                <span className="text-muted text-[12px] font-semibold">Grand total</span>
              </>
            ) : null
          }
          rows={
            detailQuotation
              ? (() => {
                  const s = (detailQuotation.status || "").toLowerCase();
                  const chipVariant = s === "accepted" ? ("accent" as const) : s === "sent" || s === "viewed" || s === "counter_offer" || s === "negotiating" ? ("warning" as const) : s === "expired" || s === "rejected" ? ("secondary" as const) : s === "draft" ? ("outline" as const) : ("secondary" as const);
                  const chipLabel = s === "counter_offer" || s === "negotiating" ? "Counter Offer" : detailQuotation.status.charAt(0).toUpperCase() + detailQuotation.status.slice(1).toLowerCase();
                  return [
                    { k: "Status", v: <Badge variant={chipVariant}>{chipLabel}</Badge> },
                    { k: "Quotation number", v: detailQuotation.quotation_number },
                    { k: "Customer", v: detailQuotation.customer_details?.name || `Customer #${detailQuotation.customer_id}` },
                    { k: "Items count", v: `${detailQuotation.items?.length || 0}` },
                    { k: "Subtotal", v: <span className="font-mono tabular-nums">{formatCurrency(detailQuotation.subtotal || detailQuotation.total_value, detailQuotation.currency)}</span> },
                    { k: "Discount", v: <span className="font-mono tabular-nums">{formatCurrency(detailQuotation.discount || 0, detailQuotation.currency)}</span> },
                    { k: "GST", v: <span className="font-mono tabular-nums">{formatCurrency(detailQuotation.gst || 0, detailQuotation.currency)}</span> },
                    { k: "Shipping", v: <span className="font-mono tabular-nums">{formatCurrency(detailQuotation.shipping_charges || 0, detailQuotation.currency)}</span> },
                    { k: "Grand total", v: <span className="font-mono tabular-nums">{formatCurrency(detailQuotation.grand_total || detailQuotation.total_value, detailQuotation.currency)}</span> },
                    { k: "Validity date", v: detailQuotation.validity_date || "—" },
                    { k: "Negotiation comment", v: detailQuotation.negotiation_comment || "No negotiation comment", full: true },
                  ];
                })()
              : []
          }
          actions={
            detailQuotation ? (
              <>
                <Button size="full" onClick={() => openDetailFromSheet(detailQuotation.id)}>
                  View quotation
                </Button>
                <Button variant="outline" className="h-11" onClick={() => { const q = detailQuotation; setDetailQuotation(null); copyShareableLink(q.id); }}>
                  Copy share link
                </Button>
                {quotationDownloadUrl && (
                  <Button variant="outline" className="h-11" asChild>
                    <a href={quotationDownloadUrl(detailQuotation.id)} target="_blank" rel="noreferrer">Download PDF</a>
                  </Button>
                )}
              </>
            ) : null
          }
        />
      </div>
      </>
      )}

      {/* ── Detail panel: centered popup on desktop, bottom sheet on small screens ── */}
      {displayQuotations.map((q) => {
        if (openedOfferPanel !== q.id) return null;
        return (
          <Dialog key={`detail-${q.id}`} open onOpenChange={(open) => { if (!open) setOpenedOfferPanel(null); }} onOpenChangeComplete={handleDetailComplete}>
            <DialogContent className="p-0 pb-0 sm:max-w-[720px] sm:p-0 sm:pb-0">
              <DialogTitle className="sr-only">
                {q.customer_details?.name || `Customer #${q.customer_id}`} · {q.quotation_number}
              </DialogTitle>
              <div className="max-h-[86svh] overflow-y-auto overscroll-contain rounded-[inherit] p-5">
            <div className="flex items-center justify-between mb-4 pr-9">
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
                  {!isAdmin && (
                    <Badge variant="secondary" className="mt-1">
                      {q.business_id === currentUser?.id ? "Sent" : "Received"}
                    </Badge>
                  )}
                </div>
              </div>
              <Badge variant={statusTone(q.status) === "success" ? "success" : statusTone(q.status) === "warning" ? "warning" : statusTone(q.status) === "danger" ? "danger" : "secondary"}>
                {q.status}
              </Badge>
            </div>

            <div className="grid grid-cols-3 gap-3.5 mb-4">
              <div className="py-3 px-3.5 bg-surface-2 rounded-[10px]">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Subtotal</div>
                <div className="tabular-nums font-bold mt-1">{formatCurrency(q.subtotal || q.total_value, q.currency)}</div>
              </div>
              <div className="py-3 px-3.5 bg-surface-2 rounded-[10px]">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Discount</div>
                <div className="tabular-nums font-bold mt-1">{formatCurrency(q.discount || 0, q.currency)}</div>
              </div>
              <div className="py-3 px-3.5 bg-surface-2 rounded-[10px]">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">Shipping</div>
                <div className="tabular-nums font-bold mt-1">{formatCurrency(q.shipping_charges || 0, q.currency)}</div>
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
                    <span className="tabular-nums font-semibold text-[13px]">{formatCurrency(item.subtotal, q.currency)}</span>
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
                      <span className="tabular-nums font-semibold">{formatCurrency(off.proposed_amount, q.currency)}</span>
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
                    type="text"
                    inputMode="decimal"
                    placeholder="Counter value"
                    className="w-[160px] h-9 text-xs"
                    value={offerAmount[q.id] || ""}
                    onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") setOfferAmount({ ...offerAmount, [q.id]: Number(e.target.value) }); }}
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
            {(() => {
              const isCustomer = q.customer_id === currentUser?.id;
              const isActive = ["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(q.status);
              // Only the buyer (customer side, even when their account is a business) may turn a quotation into an order.
              const canConfirm = isActive && isCustomer;
              const awaitingCustomer = isActive && !isCustomer;

              if (canConfirm) {
                return (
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
                );
              }

              if (awaitingCustomer) {
                return (
                  <div className="mt-4 p-3 bg-primary-soft border border-[var(--primary-border)] rounded-[10px] text-center">
                    <p className="text-xs font-semibold text-primary">
                      Awaiting customer order confirmation.
                    </p>
                  </div>
                );
              }

              return null;
            })()}
              </div>
            </DialogContent>
          </Dialog>
        );
      })}

      {/* ── Create Quotation Modal ── */}
      <CreateQuotationDialog mode="page" />
    </div>
  );
}
