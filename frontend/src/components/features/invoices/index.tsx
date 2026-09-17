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
  ChatCircle,
  BellSimple,
  CaretRight,
} from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { formatToLocaleDateString } from "@/utils/timezone";
import { toast } from "sonner";
import type { Invoice, Order } from "@/types";
import { useAuthContext } from "@/contexts/AuthContext";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { formatCurrency, convertToDisplay } from "@/lib/helpers";
import { getAvatarBg, getInitials } from "@/lib/avatar";

type InvStatus = "paid" | "outstanding" | "overdue" | "draft" | "payment_submitted";
type InvFilter = "all" | InvStatus;

function resolveInvoiceStatus(inv: Invoice): InvStatus {
  const s = inv.payment_status?.toLowerCase() || "";
  if (s === "paid") return "paid";
  if (s === "overdue") return "overdue";
  if (s === "payment_submitted") return "payment_submitted";
  if (s === "draft") return "draft";
  return "outstanding";
}

function statusTile(status: InvStatus) {
  switch (status) {
    case "paid": return { bg: "bg-success-soft text-success", icon: <SealCheck size={16} weight="fill" />, chip: "success" as const, label: "Paid" };
    case "overdue": return { bg: "bg-danger-soft text-danger", icon: <Warning size={16} weight="fill" />, chip: "danger" as const, label: "Overdue" };
    case "draft": return { bg: "bg-accent-soft text-accent", icon: <FileText size={16} weight="fill" />, chip: "secondary" as const, label: "Draft" };
    case "payment_submitted": return { bg: "bg-warning-soft text-warning", icon: <Clock size={16} weight="fill" />, chip: "warning" as const, label: "Submitted" };
    default: return { bg: "bg-warning-soft text-warning", icon: <Clock size={16} weight="fill" />, chip: "warning" as const, label: "Outstanding" };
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

const formatShortDate = (dateStr?: string) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
};

const plus7 = (dateStr?: string) =>
  dateStr ? new Date(new Date(dateStr).getTime() + 7 * 86400000).toISOString() : "";

const customerName = (inv: Invoice) => inv.customer_details?.name || `Customer #${inv.order_id}`;

const STATUS_OPTIONS = ["pending", "payment_submitted", "partial", "paid", "overdue"];

function InvoicePaper({ invoice }: { invoice: Invoice }) {
  const st = resolveInvoiceStatus(invoice);
  const t = statusTile(st);
  return (
    <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm overflow-hidden flex flex-col">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border">
        <span className={cn("w-[34px] h-[34px] rounded-[9px] flex items-center justify-center shrink-0 text-[14px]", t.bg)}>{t.icon}</span>
        <div className="font-[family-name:var(--font-mono)] text-[13px] font-bold">{invoice.invoice_number}</div>
        <div className="flex-1" />
        <Badge variant={t.chip}>{t.label}</Badge>
      </div>

      <div className="flex-1 py-[30px] px-[32px]">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-[38px] h-[38px] rounded-[11px] bg-primary-soft text-primary">
              <ChatCircle size={20} weight="fill" />
            </span>
            <b className="font-[family-name:var(--font-head)] text-[15px]">ChatCRM</b>
          </div>
          <div className="text-right">
            <div className="font-[family-name:var(--font-head)] text-[18px] font-bold tracking-[.02em]">INVOICE</div>
            <div className="font-[family-name:var(--font-mono)] text-muted text-[11px] mt-[3px]">
              {invoice.invoice_number || "—"}
            </div>
          </div>
        </div>

        <div className="flex justify-between mt-[24px]">
          <div>
            <div className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Billed to</div>
            <div className="font-bold text-[13px] mt-[6px]">
              {invoice.customer_details?.email?.split("@")[0] || `Customer #${invoice.order_id}`}
            </div>
            <div className="text-muted text-xs mt-[2px]">
              {invoice.customer_details?.email || "—"}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted">Issued</div>
            <div className="text-[12.5px] mt-[6px]">{formatShortDate(invoice.created_at)}</div>
            <div className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-muted mt-[14px]">Due</div>
            <div className="text-[12.5px] mt-[6px]">
              {invoice.created_at ? formatShortDate(plus7(invoice.created_at)) : "—"}
            </div>
          </div>
        </div>

        <table className="w-full border-collapse mt-6">
          <thead>
            <tr>
              <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Item</th>
              <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-right whitespace-nowrap">Qty</th>
              <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-right whitespace-nowrap">Amount</th>
            </tr>
          </thead>
          <tbody className="text-[12.5px]">
            <tr>
              <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                Order #{invoice.order_id || "—"}
              </td>
              <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border font-[family-name:var(--font-mono)] text-right">
                1
              </td>
              <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border font-[family-name:var(--font-mono)] text-right">
                {formatCurrency(Number(invoice.grand_total) || 0, invoice.currency)}
              </td>
            </tr>
          </tbody>
        </table>

        <div className="ml-auto w-[220px] mt-[18px]">
          <div className="flex justify-between text-xs text-muted py-[3px]">
            <span>Subtotal</span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">{formatCurrency(Number(invoice.grand_total) || 0, invoice.currency)}</span>
          </div>
          <div className="flex justify-between text-xs text-muted py-[3px]">
            <span>Paid</span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">{formatCurrency(Number(invoice.amount_paid) || 0, invoice.currency)}</span>
          </div>
          <div className="flex justify-between font-extrabold text-sm border-t border-border mt-2 pt-[10px]">
            <span>Balance Due</span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">{formatCurrency(Number(invoice.balance_due) || 0, invoice.currency)}</span>
          </div>
        </div>
      </div>

      <div className="border-t border-border py-3.5 px-[32px] flex items-center justify-between bg-surface-2 text-[11.5px] text-muted">
        <span className="flex items-center gap-1.5">
          <SealCheck size={14} weight="fill" className="text-success" />
          {st === "paid"
            ? `Paid · ${formatShortDate(invoice.created_at)}`
            : `Due · ${invoice.created_at ? formatShortDate(plus7(invoice.created_at)) : "—"}`
          }
        </span>
        <b className="font-[family-name:var(--font-mono)] text-text tabular-nums">{formatCurrency(Number(invoice.grand_total) || 0, invoice.currency)}</b>
      </div>
    </div>
  );
}

export default function InvoicesTab() {
  const { role, currentUser } = useAuthContext();
  const {
    orders,
    invoices,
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
  } = useOrdersInvoicesContext();

  const [selectedInvId, setSelectedInvId] = useState<number | null>(null);
  const [invFilter, setInvFilter] = useState<InvFilter>("all");
  const [payingAction, setPayingAction] = useState<"submit" | "record">("submit");
  const [customerQuery, setCustomerQuery] = useState("");
  const [detailInvoice, setDetailInvoice] = useState<Invoice | null>(null);

  const copyShareableLink = (invoiceNumber: string) => {
    if (invoiceDownloadUrl) {
      navigator.clipboard.writeText(invoiceDownloadUrl(invoiceNumber));
      toast.success("Link copied to clipboard!");
    }
  };

  const handleEmailAction = (inv: Invoice) => {
    const email = inv.customer_details?.email;
    if (shareInvoiceViaEmail && email) {
      shareInvoiceViaEmail(inv.invoice_number, email);
    } else if (email) {
      toast.success(`Sharing link with ${email}`);
    } else {
      toast.error("No email on file for this customer");
    }
  };

  const metrics = useMemo(() => {
    let collected = 0;
    let awaiting = 0;
    let overdue = 0;
    let paidCount = 0;
    let awaitingCount = 0;
    let overdueCount = 0;

    invoices.forEach((i) => {
      collected += convertToDisplay(Number(i.amount_paid) || 0, i.currency);
      const s = resolveInvoiceStatus(i);
      if (s === "paid") paidCount++;
      else if (s === "overdue") { overdueCount++; overdue += convertToDisplay(Number(i.balance_due) || 0, i.currency); }
      else if (s === "draft") { /* uncounted */ }
      else { awaitingCount++; awaiting += convertToDisplay(Number(i.balance_due) || 0, i.currency); }
    });

    return { collected, awaiting, overdue, paidCount, awaitingCount, overdueCount };
  }, [invoices]);

  const statusCounts = useMemo(() => {
    const counts: Record<InvFilter, number> = { all: invoices.length, paid: 0, outstanding: 0, overdue: 0, draft: 0, payment_submitted: 0 };
    invoices.forEach((i) => { counts[resolveInvoiceStatus(i)]++; });
    return counts;
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const base = invFilter === "all" ? invoices : invoices.filter((i) => resolveInvoiceStatus(i) === invFilter);
    const q = customerQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((i) => customerName(i).toLowerCase().includes(q));
  }, [invoices, invFilter, customerQuery]);

  const selectedInvoice = useMemo(() => {
    if (selectedInvId !== null) return filteredInvoices.find((i) => i.id === selectedInvId) || null;
    return filteredInvoices.length > 0 ? filteredInvoices[0] : null;
  }, [selectedInvId, filteredInvoices]);

  const filterPills: { key: InvFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "outstanding", label: "Outstanding" },
    { key: "overdue", label: "Overdue" },
    { key: "paid", label: "Paid" },
    { key: "draft", label: "Draft" },
  ];

  const strip = [
    { label: "Collected", value: formatCurrency(metrics.collected), sub: `${metrics.paidCount} paid`, tile: "bg-success-soft text-success", icon: <SealCheck size={16} weight="fill" /> },
    { label: "Awaiting", value: formatCurrency(metrics.awaiting), sub: `${metrics.awaitingCount} outstanding`, tile: "bg-warning-soft text-warning", icon: <Clock size={16} weight="fill" /> },
    { label: "Overdue", value: formatCurrency(metrics.overdue), sub: `${metrics.overdueCount} past due`, tile: "bg-danger-soft text-danger", icon: <Warning size={16} weight="fill" /> },
  ];

  const isAdmin = role === "admin";
  const ordersById = useMemo(() => {
    const map = new Map<number, Order>();
    orders.forEach((o) => map.set(o.id, o));
    return map;
  }, [orders]);
  // Seller side (or admin) can manage; buyer side can pay — regardless of the buyer's account role.
  const canOperate = (order?: Order) => isAdmin || order?.business_id === currentUser?.id;
  const canPay = (order?: Order) => order?.customer_id === currentUser?.id;

  return (
    <div className="flex flex-col gap-5">
      {/* ── Money Position Strip ── */}
      <div className="grid grid-cols-3 gap-5 max-xl:grid-cols-2 max-lg:grid-cols-3 max-md:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
        {strip.map((k) => (
          <Card key={k.label} className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
            <div className="flex items-center justify-between">
              <span className={cn("w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px]", k.tile)}>
                {k.icon}
              </span>
            </div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">{k.label}</div>
            <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{k.value}</div>
            </div><p className="text-[12.5px] text-[var(--muted)] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">{k.sub}</p>
          </Card>
        ))}
      </div>

      {/* ── Filter Segmented Control ── */}
      <ListToolbar
        query={customerQuery}
        onQueryChange={setCustomerQuery}
        placeholder="Search by customer name"
        value={invFilter}
        onValueChange={setInvFilter}
        filters={filterPills.map((f) => ({
          key: f.key,
          label: f.label,
          count: statusCounts[f.key],
        }))}
      />

      {/* ── Empty State ── */}
      {filteredInvoices.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 border border-dashed rounded-[14px] px-5 py-14 text-center">
          <div className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-surface-2 text-muted">
            <FileText size={20} weight="regular" />
          </div>
          <p className="text-[14px] font-semibold text-text">
            {invoices.length === 0 ? "No invoices yet" : "No invoices in this filter"}
          </p>
          <p className="text-[12px] text-muted">
            {invoices.length === 0 ? "Invoices are created automatically when an order is confirmed." : "Try a different status filter."}
          </p>
        </Card>
      ) : (
        <>
          {/* ── Master/Detail: Table + Preview (desktop only) ── */}
          <div className="hidden md:grid grid-cols-[1.35fr_1fr] gap-5 items-stretch max-xl:grid-cols-1">
            {/* Table */}
            <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm overflow-hidden min-w-0">
              <div className="overflow-x-auto [-webkit-overflow-scrolling:touch]">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Invoice</th>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Customer</th>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Status</th>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-right whitespace-nowrap">Amount</th>
                      <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((inv) => {
                      const ist = resolveInvoiceStatus(inv);
                      const t = statusTile(ist);
                      const isSelected = selectedInvoice?.id === inv.id;
                      const ord = ordersById.get(inv.order_id);
                      return (
                        <tr
                          key={inv.id}
                          className={cn("group transition-colors cursor-pointer", isSelected ? "bg-surface-2" : "hover:bg-surface-2")}
                          onClick={() => setSelectedInvId(inv.id)}
                        >
                          <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                            <span className="font-[family-name:var(--font-mono)] font-bold text-[12.5px]">{inv.invoice_number}</span>
                            <div className="text-muted text-[11px] mt-[2px]">{daysAgo(inv.created_at)}</div>
                          </td>
                          <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0"
                                style={{ background: getAvatarBg(customerName(inv)) }}
                              >
                                {getInitials(customerName(inv))}
                              </span>
                              <div className="min-w-0">
                                <div className="font-bold text-[12.5px] truncate max-w-[150px]">{customerName(inv)}</div>
                                <div className="text-muted text-[11px] mt-[2px]">{inv.customer_details?.email || "—"}</div>
                                {!isAdmin && ord && (
                                  <Badge variant="secondary" className="mt-1">
                                    {ord.business_id === currentUser?.id ? "Sent" : "Received"}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border" onClick={(e) => e.stopPropagation()}>
                            {canOperate(ord) ? (
                              <Select
                                value={inv.payment_status || "pending"}
                                onValueChange={(raw: string | null) => {
                                  const ns = raw ?? "pending";
                                  if (ns === "partial") {
                                    setPayingAction("record");
                                    setPayingInvoice(inv);
                                    setPayAmount(String(inv.balance_due));
                                    setPaymentMethod("UPI");
                                    return;
                                  }
                                  const na = ns === "paid" ? Number(inv.grand_total) : ns === "pending" ? 0 : Number(inv.amount_paid);
                                  updateInvoicePaymentStatus(inv.id, ns, na);
                                }}
                              >
                                <SelectTrigger className="w-full h-[30px] max-w-[130px] px-2 text-[11.5px] rounded-md">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map((opt) => (
                                    <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Badge variant={t.chip}>{t.label}</Badge>
                            )}
                          </td>
                          <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right font-[family-name:var(--font-mono)] font-bold tabular-nums">
                            {formatCurrency(Number(inv.grand_total), inv.currency)}
                          </td>
                          <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              {canPay(ord) && ist !== "paid" && ist !== "payment_submitted" && (
                                <button
                                  className="inline-flex h-[30px] items-center gap-1 rounded-[8px] bg-primary text-on-primary px-2.5 text-[11.5px] font-bold transition-colors hover:bg-primary-hover"
                                  onClick={() => { setPayingAction("submit"); setPayingInvoice(inv); setPayAmount(String(inv.balance_due)); setPaymentMethod("UPI"); }}
                                >
                                  Pay
                                </button>
                              )}
                              <a
                                className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text"
                                href={invoiceDownloadUrl(inv.invoice_number)}
                                target="_blank"
                                rel="noreferrer"
                                title="Download PDF"
                              >
                                <Download size={16} weight="regular" />
                              </a>
                              <button className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Copy link" onClick={() => copyShareableLink(inv.invoice_number)}>
                                <Link size={16} weight="regular" />
                              </button>
                              <button className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Share via WhatsApp" disabled={sharingInvoiceId === inv.invoice_number} onClick={() => shareInvoice(inv.invoice_number)}>
                                <ShareFat size={16} weight="regular" />
                              </button>
                              <button className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Share via email" onClick={() => handleEmailAction(inv)}>
                                <EnvelopeSimple size={16} weight="regular" />
                              </button>
                              {canOperate(ord) && (
                                <button className="inline-flex items-center justify-center w-[34px] h-[34px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Notify customer" onClick={() => shareInvoiceToCustomer(inv.invoice_number)}>
                                  <BellSimple size={16} weight="regular" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Preview */}
            {selectedInvoice && (
              <InvoicePaper invoice={selectedInvoice} />
            )}
          </div>

          {/* ── Mobile Card List ── */}
          <div className="md:hidden mt-4 flex flex-col gap-3">
            {filteredInvoices.map((inv) => {
              const ist = resolveInvoiceStatus(inv);
              const t = statusTile(ist);
              return (
                <div key={inv.id} onClick={() => setDetailInvoice(inv)} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm active:scale-[0.99] transition-transform">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: getAvatarBg(customerName(inv)) }}>
                      {getInitials(customerName(inv))}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-[13.5px] truncate">{customerName(inv)}</div>
                      <div className="text-muted text-[11.5px] font-[family-name:var(--font-mono)]">{inv.invoice_number}</div>
                    </div>
                    <div className="ml-auto text-right shrink-0">
                      <div className="font-[family-name:var(--font-mono)] tabular-nums font-bold text-[13.5px]">{formatCurrency(Number(inv.grand_total) || 0, inv.currency)}</div>
                      <Badge variant={t.chip} className="mt-1">{t.label}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70">
                    <span className="text-[11.5px] text-muted min-w-0 truncate">{daysAgo(inv.created_at)}{inv.created_at ? ` · due ${formatShortDate(plus7(inv.created_at))}` : ""}</span>
                    <CaretRight size={16} weight="bold" className="text-faint shrink-0" />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ── Mobile Detail Sheet ── */}
      <div className="md:hidden">
        <DetailSheet
          open={!!detailInvoice}
          onOpenChange={(open) => { if (!open) setDetailInvoice(null); }}
          title={detailInvoice ? customerName(detailInvoice) : ""}
          subtitle={detailInvoice ? `${detailInvoice.invoice_number} · ${daysAgo(detailInvoice.created_at)}` : ""}
          media={
            detailInvoice && (
              <span className="h-full w-full flex items-center justify-center" style={{ background: getAvatarBg(customerName(detailInvoice)) }}>
                {getInitials(customerName(detailInvoice))}
              </span>
            )
          }
        >
          {detailInvoice && (() => {
            const t = statusTile(resolveInvoiceStatus(detailInvoice));
            const ist = resolveInvoiceStatus(detailInvoice);
            const ord = ordersById.get(detailInvoice.order_id);
            const canPayInvoice = canPay(ord) && ist !== "paid" && ist !== "payment_submitted";
            return (
              <>
                <div className="sticky top-0 -mx-4 px-4 py-2.5 bg-surface border-b border-border z-10 flex items-center gap-1.5">
                  {canOperate(ord) ? (
                    <Select
                      value={detailInvoice.payment_status || "pending"}
                      onValueChange={(raw: string | null) => {
                        const ns = raw ?? "pending";
                        if (ns === "partial") {
                          setPayingAction("record");
                          setPayingInvoice(detailInvoice);
                          setPayAmount(String(detailInvoice.balance_due));
                          setPaymentMethod("UPI");
                          setDetailInvoice(null);
                          return;
                        }
                        const na = ns === "paid" ? Number(detailInvoice.grand_total) : ns === "pending" ? 0 : Number(detailInvoice.amount_paid);
                        updateInvoicePaymentStatus(detailInvoice.id, ns, na);
                      }}
                    >
                      <SelectTrigger className="h-[32px] w-[132px] px-2 text-[11.5px] rounded-md">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((opt) => (
                          <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant={t.chip}>{t.label}</Badge>
                  )}
                  <div className="flex-1" />
                  {canPayInvoice && (
                    <button
                      className="inline-flex h-[32px] items-center gap-1 rounded-[8px] bg-primary text-on-primary px-2.5 text-[11.5px] font-bold transition-colors hover:bg-primary-hover"
                      onClick={() => { setPayingAction("submit"); setPayingInvoice(detailInvoice); setPayAmount(String(detailInvoice.balance_due)); setPaymentMethod("UPI"); setDetailInvoice(null); }}
                    >
                      Pay
                    </button>
                  )}
                  <a
                    className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text"
                    href={invoiceDownloadUrl(detailInvoice.invoice_number)}
                    target="_blank"
                    rel="noreferrer"
                    title="Download PDF"
                  >
                    <Download size={15} weight="regular" />
                  </a>
                  <button className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Copy link" onClick={() => copyShareableLink(detailInvoice.invoice_number)}>
                    <Link size={15} weight="regular" />
                  </button>
                  <button className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Share via WhatsApp" disabled={sharingInvoiceId === detailInvoice.invoice_number} onClick={() => shareInvoice(detailInvoice.invoice_number)}>
                    <ShareFat size={15} weight="regular" />
                  </button>
                  <button className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Share via email" onClick={() => handleEmailAction(detailInvoice)}>
                    <EnvelopeSimple size={15} weight="regular" />
                  </button>
                  {canOperate(ord) && (
                    <button className="inline-flex items-center justify-center w-[32px] h-[32px] rounded-[9px] text-muted transition-[background,color] hover:bg-surface-2 hover:text-text" title="Notify customer" onClick={() => shareInvoiceToCustomer(detailInvoice.invoice_number)}>
                      <BellSimple size={15} weight="regular" />
                    </button>
                  )}
                </div>
                <div className="-mx-4 px-4 pt-3.5">
                  <InvoicePaper invoice={detailInvoice} />
                </div>
              </>
            );
          })()}
        </DetailSheet>
      </div>

      {/* ── Payment Modal ── */}
      {payingInvoice && (
        <Dialog open onOpenChange={(open) => { if (!open) setPayingInvoice(null); }}>
          <DialogContent className="sm:max-w-[430px]">
            <DialogHeader>
              <DialogTitle className="text-[14.5px] font-bold">{payingAction === "record" ? "Record Payment" : "Make Payment"}</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-4">
              <div>
                <Label>Payment Method</Label>
                <Select value={paymentMethod} onValueChange={(v: string | null) => setPaymentMethod(v ?? "UPI")}>
                  <SelectTrigger className="w-full h-10 text-[13.5px] mt-2">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UPI">UPI</SelectItem>
                    <SelectItem value="NetBanking">Net Banking</SelectItem>
                    <SelectItem value="CreditCard">Credit/Debit Card</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Amount (INR)</Label>
                <Input type="text" inputMode="decimal" className="mt-2" value={payAmount} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") setPayAmount(e.target.value); }} />
              </div>
              <Button
                className="w-full h-[44px]"
                onClick={() => {
                  const amt = Number(payAmount);
                  if (isNaN(amt) || amt <= 0 || amt > Number(payingInvoice?.balance_due ?? 0)) {
                    toast.error("Please enter a valid amount within the balance due");
                    return;
                  }
                  if (payingAction === "record") {
                    updateInvoicePaymentStatus(payingInvoice!.id, "partial", amt);
                  } else {
                    submitPayment();
                  }
                  setPayingInvoice(null);
                }}
              >
                {payingAction === "record" ? "Confirm Partial Payment" : "Confirm Transaction"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}