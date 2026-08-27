"use client";

import React, { useState, useMemo } from "react";
import {
  SealCheck,
  Clock,
  Warning,
  FileText,
  Download,
  Link,
  ShareFat,
  EnvelopeSimple,
  CheckCircle,
  ChatCircle,
  Plus,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatToLocaleDateString } from "@/utils/timezone";
import { toast } from "sonner";
import type { Invoice } from "@/types";
import { useAppContext } from "@/contexts/AppContext";
import { formatCurrency, statusTone } from "@/lib/helpers";

type InvStatus = "paid" | "outstanding" | "overdue" | "draft" | "payment_submitted";

function resolveInvoiceStatus(inv: Invoice): InvStatus {
  const s = inv.payment_status?.toLowerCase() || "";
  if (s === "paid") return "paid";
  if (s === "overdue") return "overdue";
  if (s === "payment_submitted") return "payment_submitted";
  if (s === "draft") return "draft";
  return "outstanding";
}

function statusIcon(status: InvStatus) {
  switch (status) {
    case "paid":
      return <SealCheck weight="regular" style={{ width: 16, height: 16 }} />;
    case "overdue":
      return <Warning weight="regular" style={{ width: 16, height: 16 }} />;
    case "draft":
      return <FileText weight="regular" style={{ width: 16, height: 16 }} />;
    default:
      return <Clock weight="regular" style={{ width: 16, height: 16 }} />;
  }
}

function statusChipVariant(status: InvStatus): "success" | "warning" | "danger" | "secondary" {
  switch (status) {
    case "paid": return "success";
    case "overdue": return "danger";
    case "draft": return "secondary";
    default: return "warning";
  }
}

function statusIconBg(status: InvStatus) {
  switch (status) {
    case "paid": return "w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success";
    case "overdue": return "w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-danger-soft text-danger";
    case "draft": return "w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-accent-soft text-accent";
    default: return "w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning";
  }
}

function statusLabel(status: InvStatus) {
  switch (status) {
    case "paid": return "Paid";
    case "overdue": return "Overdue";
    case "draft": return "Draft";
    case "payment_submitted": return "Submitted";
    default: return "Outstanding";
  }
}

function daysAgo(dateStr?: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff}d ago`;
  return formatToLocaleDateString(dateStr);
}

export default function InvoicesTab() {
  const ctx = useAppContext();
  const {
    role,
    invoices,
    invoiceOrderId,
    setInvoiceOrderId,
    eligibleOrdersForInvoice,
    generateInvoice,
    invoiceDownloadUrl,
    shareInvoice,
    sharingInvoiceId,
    shareInvoiceToCustomer,
    updateInvoicePaymentStatus,
    payingInvoice,
    setPayingInvoice,
    payAmount,
    setPayAmount,
    paymentMethod,
    setPaymentMethod,
    submitPayment,
    shareInvoiceViaEmail,
  } = ctx;

  const [selectedInvId, setSelectedInvId] = useState<number | null>(null);
  const [draftPaid, setDraftPaid] = useState<Record<number, string>>({});
  const [emailInputOpen, setEmailInputOpen] = useState<Record<string, boolean>>({});
  const [shareEmail, setShareEmail] = useState<Record<string, string>>({});
  const [emailSending, setEmailSending] = useState<Record<string, boolean>>({});

  const copyShareableLink = (invoiceNumber: string) => {
    if (invoiceDownloadUrl) {
      navigator.clipboard.writeText(invoiceDownloadUrl(invoiceNumber));
      toast.success("Link copied to clipboard!");
    }
  };

  const handleShareEmailSubmit = async (invoiceNumber: string) => {
    const email = shareEmail[invoiceNumber]?.trim() || "";
    if (!email) { toast.error("Enter a valid email."); return; }
    setEmailSending((prev) => ({ ...prev, [invoiceNumber]: true }));
    try {
      if (shareInvoiceViaEmail) await shareInvoiceViaEmail(invoiceNumber, email);
      setEmailInputOpen((prev) => ({ ...prev, [invoiceNumber]: false }));
    } catch { /* handled by parent */ }
    finally { setEmailSending((prev) => ({ ...prev, [invoiceNumber]: false })); }
  };

  const metrics = useMemo(() => {
    let totalPaid = 0;
    let totalPending = 0;
    let paidCount = 0;
    let outstandingCount = 0;
    let overdueCount = 0;
    let draftCount = 0;

    invoices.forEach((i) => {
      totalPaid += Number(i.amount_paid) || 0;
      totalPending += Number(i.balance_due) || 0;
      const s = resolveInvoiceStatus(i);
      if (s === "paid") paidCount++;
      else if (s === "overdue") overdueCount++;
      else if (s === "draft") draftCount++;
      else outstandingCount++;
    });

    return { totalPaid, totalPending, paidCount, outstandingCount, overdueCount, draftCount };
  }, [invoices]);

  const selectedInvoice = useMemo(() => {
    if (selectedInvId !== null) return invoices.find((i) => i.id === selectedInvId) || null;
    return invoices.length > 0 ? invoices[0] : null;
  }, [selectedInvId, invoices]);

  const formatShortDate = (dateStr?: string) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
  };

  const st = selectedInvoice ? resolveInvoiceStatus(selectedInvoice) : null;

  return (
    <div className="space-y-5">
      {/* ── KPI Grid ── */}
      <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-lg:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success"><SealCheck weight="regular" style={{ width: 16, height: 16 }} /></span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Paid</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums mt-[6px] max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.paidCount}</div>
          </div><p className="text-muted text-[12.5px] mt-[6px] max-sm:text-[11.5px] max-sm:mt-1">{formatCurrency(metrics.totalPaid)} collected</p>
        </div>
        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning"><Clock weight="regular" style={{ width: 16, height: 16 }} /></span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Outstanding</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums mt-[6px] max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.outstandingCount}</div>
          </div><p className="text-muted text-[12.5px] mt-[6px] max-sm:text-[11.5px] max-sm:mt-1">{formatCurrency(metrics.totalPending)} awaiting</p>
        </div>
        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-danger-soft text-danger"><Warning weight="regular" style={{ width: 16, height: 16 }} /></span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Overdue</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums mt-[6px] max-sm:text-[20px] text-danger max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.overdueCount}</div>
          </div><p className="text-muted text-[12.5px] mt-[6px] max-sm:text-[11.5px] max-sm:mt-1">{formatCurrency(metrics.totalPending)} past due</p>
        </div>
        <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
          <div className="flex items-center justify-between">
            <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-accent-soft text-accent"><FileText weight="regular" style={{ width: 16, height: 16 }} /></span>
          </div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Draft</div>
          <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums mt-[6px] max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{metrics.draftCount}</div>
          </div><p className="text-muted text-[12.5px] mt-[6px] max-sm:text-[11.5px] max-sm:mt-1">not yet sent</p>
        </div>
      </div>

      {/* ── Generate Invoice (Business/Admin) ── */}
      {(role === "business" || role === "admin") && eligibleOrdersForInvoice.length > 0 && (
        <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-4 flex items-center gap-3 flex-wrap">
          <select
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 max-w-[320px] text-[12.5px]"
            value={invoiceOrderId}
            onChange={(e) => setInvoiceOrderId(e.target.value)}
          >
            <option value="">Select order to invoice</option>
            {eligibleOrdersForInvoice.map((order) => (
              <option key={order.id} value={order.id}>
                {order.order_id} — {formatCurrency(Number(order.total_amount || 0))}
              </option>
            ))}
          </select>
          <Button size="sm" onClick={generateInvoice} disabled={!invoiceOrderId}>
            <Plus weight="regular" style={{ width: 14, height: 14, marginRight: 4 }} />
            Generate PDF
          </Button>
        </div>
      )}

      {/* ── Empty State ── */}
      {invoices.length === 0 && (
        <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm flex flex-col items-center gap-12 p-[56px] text-center">
          <div className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-surface-2 text-muted">
            <FileText weight="regular" style={{ width: 20, height: 20 }} />
          </div>
          <div>
            <p className="font-bold text-[13.5px] text-text">No invoices yet</p>
            <p className="text-[12px] text-muted mt-1">Generate invoices from delivered orders to see them here.</p>
          </div>
        </div>
      )}

      {/* ── Invoice Grid + Toolbar ── */}
      {invoices.length > 0 && selectedInvoice && (
        <>
          {/* ── Action Toolbar ── */}
          <div className="flex items-center gap-[14px] flex-wrap">
            {/* Left: role-based actions */}
            {role === "customer" && st !== "paid" && st !== "payment_submitted" && (
              <Button size="sm" onClick={() => { setPayingInvoice(selectedInvoice); setPayAmount(String(selectedInvoice.balance_due)); setPaymentMethod("UPI"); }}>
                Pay Invoice
              </Button>
            )}
            {role === "customer" && st === "payment_submitted" && (
              <Badge variant="warning">Payment Submitted</Badge>
            )}
            {(role === "business" || role === "admin") && st === "payment_submitted" && (
              <Button variant="success" size="sm" onClick={() => updateInvoicePaymentStatus(selectedInvoice.id, "paid", Number(selectedInvoice.grand_total))}>
                <CheckCircle weight="regular" style={{ width: 14, height: 14, marginRight: 4 }} /> Confirm
              </Button>
            )}
            {(role === "business" || role === "admin") && st !== "payment_submitted" && (
              <div className="flex items-center gap-1.5">
                <select className="flex h-8 rounded-md border border-input bg-transparent px-2 py-1 text-[12px] font-semibold shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 w-[110px]" value={selectedInvoice.payment_status || "pending"} onChange={(e) => { const ns = e.target.value; const na = ns === "paid" ? String(selectedInvoice.grand_total) : ns === "pending" ? "0" : String(selectedInvoice.amount_paid); setDraftPaid({ ...draftPaid, [selectedInvoice.id]: na }); updateInvoicePaymentStatus(selectedInvoice.id, ns, Number(na)); }}>
                  <option value="pending">pending</option>
                  <option value="payment_submitted">submitted</option>
                  <option value="partial">partial</option>
                  <option value="paid">paid</option>
                  <option value="overdue">overdue</option>
                </select>
                <Input type="number" className="w-16 h-8 text-[12px]" value={draftPaid[selectedInvoice.id] !== undefined ? draftPaid[selectedInvoice.id] : String(selectedInvoice.amount_paid || 0)} onChange={(e) => setDraftPaid({ ...draftPaid, [selectedInvoice.id]: e.target.value })} />
                <Button size="sm" onClick={() => { const amt = Number(draftPaid[selectedInvoice.id] ?? selectedInvoice.amount_paid); updateInvoicePaymentStatus(selectedInvoice.id, selectedInvoice.payment_status, amt); }}>Update</Button>
              </div>
            )}

            <div className="flex-1" />

            {/* Right: icon-only share actions */}
            <a className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-[11px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" href={invoiceDownloadUrl(selectedInvoice.invoice_number)} target="_blank" rel="noreferrer" title="Download PDF">
              <Download weight="regular" style={{ width: 16, height: 16 }} />
            </a>
            <button className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-[11px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" title="Copy link" onClick={() => copyShareableLink(selectedInvoice.invoice_number)}>
              <Link weight="regular" style={{ width: 16, height: 16 }} />
            </button>
            <button className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-[11px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" title="Share via WhatsApp" disabled={sharingInvoiceId === selectedInvoice.invoice_number} onClick={() => shareInvoice(selectedInvoice.invoice_number)}>
              <ShareFat weight="regular" style={{ width: 16, height: 16 }} />
            </button>
            <button className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-[11px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" title="Share via email" onClick={() => { setEmailInputOpen((prev) => ({ ...prev, [selectedInvoice.invoice_number]: !prev[selectedInvoice.invoice_number] })); const email = selectedInvoice.customer_details?.email; if (!shareEmail[selectedInvoice.invoice_number] && email) setShareEmail((prev) => ({ ...prev, [selectedInvoice.invoice_number]: email })); }}>
              <EnvelopeSimple weight="regular" style={{ width: 16, height: 16 }} />
            </button>
            {(role === "business" || role === "admin") && (
              <button className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-[11px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" title="Notify customer" onClick={() => shareInvoiceToCustomer(selectedInvoice.invoice_number)}>
                <CheckCircle weight="regular" style={{ width: 16, height: 16 }} />
              </button>
            )}
          </div>

          {/* Email Share Box (below toolbar, only when open) */}
          {emailInputOpen[selectedInvoice.invoice_number] && (
            <div className="pb-1 flex gap-2 items-center">
              <Input placeholder="Recipient email" type="email" className="flex-1 h-[34px] text-[12px]" value={shareEmail[selectedInvoice.invoice_number] || ""} onChange={(e) => setShareEmail({ ...shareEmail, [selectedInvoice.invoice_number]: e.target.value })} />
              <Button size="sm" onClick={() => handleShareEmailSubmit(selectedInvoice.invoice_number)} disabled={emailSending[selectedInvoice.invoice_number]}>
                {emailSending[selectedInvoice.invoice_number] ? "Sending..." : "Send"}
              </Button>
            </div>
          )}

          {/* ── Split Layout: List + Paper ── */}
          <div className="grid grid-cols-[1.35fr_1fr] gap-5 items-stretch max-xl:grid-cols-1">
            {/* Invoice List */}
            <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm overflow-hidden">
              {invoices.map((inv) => {
                const ist = resolveInvoiceStatus(inv);
                const isSelected = selectedInvoice.id === inv.id;
                return (
                  <div
                    key={inv.id}
                    className={cn("flex items-center gap-[14px] py-[15px] px-5 border-t border-border transition-colors cursor-pointer first:border-t-0 hover:bg-surface-2", isSelected && "bg-surface-2")}
                    onClick={() => setSelectedInvId(inv.id)}
                  >
                    <span className={statusIconBg(ist)}>{statusIcon(ist)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <b className="mono text-[13px]">{inv.invoice_number}</b>
                        <Badge variant={statusChipVariant(ist)}>{statusLabel(ist)}</Badge>
                      </div>
                      <div className="text-muted text-xs mt-[3px]">
                        {inv.customer_details?.email || `Order #${inv.order_id}`} · {daysAgo(inv.created_at)}
                      </div>
                    </div>
                    <span className="num font-bold shrink-0">
                      {formatCurrency(Number(inv.grand_total))}
                    </span>
                    <a
                      className="w-[38px] h-[38px] inline-flex items-center justify-center rounded-[11px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text"
                      href={invoiceDownloadUrl(inv.invoice_number)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title="Download PDF"
                    >
                      <Download weight="regular" style={{ width: 16, height: 16 }} />
                    </a>
                  </div>
                );
              })}
            </div>

            {/* Invoice Paper */}
            <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-0 overflow-hidden flex flex-col">
              <div className="flex-1 py-[34px] px-[36px]">
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center justify-center w-[38px] h-[38px] rounded-[11px] bg-primary-soft text-primary">
                      <ChatCircle weight="regular" style={{ width: 34, height: 34 }} />
                    </span>
                    <b className="font-[family-name:var(--font-head)] text-[15px]">ChatCRM</b>
                  </div>
                  <div className="text-right">
                    <div className="font-[family-name:var(--font-head)] text-[18px] font-bold tracking-[.02em]">INVOICE</div>
                    <div className="mono text-muted text-[11px] mt-[3px]">
                      {selectedInvoice.invoice_number || "—"}
                    </div>
                  </div>
                </div>

                {/* Billed To / Issued / Due */}
                <div className="flex justify-between mt-[26px]">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted text-[9.5px]">BILLED TO</div>
                    <div className="font-bold text-[13px] mt-[6px]">
                      {selectedInvoice.customer_details?.email?.split("@")[0] || `Customer #${selectedInvoice.order_id}`}
                    </div>
                    <div className="text-muted text-xs mt-[2px]">
                      {selectedInvoice.customer_details?.email || "—"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted text-[9.5px]">ISSUED</div>
                    <div className="text-[12.5px] mt-[6px]">{formatShortDate(selectedInvoice.created_at)}</div>
                    <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted text-[9.5px] mt-[14px]">DUE</div>
                    <div className="text-[12.5px] mt-[6px]">
                      {selectedInvoice.created_at
                        ? formatShortDate(new Date(new Date(selectedInvoice.created_at).getTime() + 7 * 86400000).toISOString())
                        : "—"}
                    </div>
                  </div>
                </div>

                {/* Line Items */}
                <table className="w-full border-collapse mt-6">
                  <thead>
                    <tr>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Item</th>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Qty</th>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="text-[12.5px]">
                    <tr>
                      <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                        Order #{selectedInvoice.order_id || "—"}
                      </td>
                      <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border num text-right">
                        1
                      </td>
                      <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border num text-right">
                        {formatCurrency(Number(selectedInvoice.grand_total) || 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Totals */}
                <div className="ml-auto w-[220px] mt-[18px]">
                  <div className="flex justify-between text-xs text-muted py-[3px]">
                    <span>Subtotal</span>
                    <span className="num">{formatCurrency(Number(selectedInvoice.grand_total) || 0)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-muted py-[3px]">
                    <span>Paid</span>
                    <span className="num">{formatCurrency(Number(selectedInvoice.amount_paid) || 0)}</span>
                  </div>
                  <div className="flex justify-between font-extrabold text-sm border-t border-border mt-2 pt-[10px]">
                    <span>Balance Due</span>
                    <span className="num">{formatCurrency(Number(selectedInvoice.balance_due) || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Foot */}
              <div className="border-t border-border py-3.5 px-[36px] flex items-center justify-between bg-surface-2 text-[11.5px] text-muted">
                <span>
                  <CheckCircle weight="regular" style={{ fontSize: 14, color: "var(--success)", verticalAlign: "middle", marginRight: 4 }} />
                  {st === "paid"
                    ? `Paid · ${formatShortDate(selectedInvoice.created_at)}`
                    : `Due · ${selectedInvoice.created_at ? formatShortDate(new Date(new Date(selectedInvoice.created_at).getTime() + 7 * 86400000).toISOString()) : "—"}`
                  }
                </span>
                <b className="num text-text">{formatCurrency(Number(selectedInvoice.grand_total) || 0)}</b>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Payment Modal ── */}
      {payingInvoice && (
        <div className="fixed inset-0 z-[500] flex p-5 items-center justify-center bg-[rgba(20,22,27,0.5)]" onClick={(e) => { if (e.target === e.currentTarget) setPayingInvoice(null); }}>
          <div className="bg-surface border border-border rounded-[18px] w-full min-w-0 max-w-[430px] shadow-lg overflow-hidden animate-[riseIn_0.18s_ease_both]">
            <div className="flex items-center justify-between py-[18px] px-[22px] border-b border-border">
              <b className="text-[14.5px] font-bold font-[family-name:var(--font-head)]">Make Payment</b>
              <button className="w-9 h-9 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text text-muted" onClick={() => setPayingInvoice(null)}>×</button>
            </div>
            <div className="px-[22px] py-3.5 pb-5">
              <div className="flex flex-col gap-4">
                <div className="mb-[18px] last:mb-0">
                  <Label>Payment Method</Label>
                  <select className="flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 mt-2" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    <option value="UPI">UPI</option>
                    <option value="NetBanking">Net Banking</option>
                    <option value="CreditCard">Credit/Debit Card</option>
                  </select>
                </div>
                <div className="mb-[18px] last:mb-0">
                  <Label>Amount (INR)</Label>
                  <Input type="number" className="mt-2" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                </div>
                <Button className="w-full h-[44px]" onClick={submitPayment}>
                  Confirm Transaction
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
