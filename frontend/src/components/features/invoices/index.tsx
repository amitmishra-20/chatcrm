"use client";

import React from "react";
import { Share2, Mail, Link, FileText, CircleDollarSign, CheckCircle2, AlertCircle, TrendingUp, CreditCard, Layers } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatToLocaleDateString } from "@/utils/timezone";
import { toast } from "sonner";
import type { Invoice, Order } from "@/types";

interface InvoicesTabProps {
  role: string;
  invoices: Invoice[];
  orders?: Order[];
  invoiceOrderId: string;
  setInvoiceOrderId: (val: string) => void;
  eligibleOrdersForInvoice: Order[];
  formatCurrency: (value: number) => string;
  generateInvoice: () => void;
  invoiceDownloadUrl: (num: string) => string;
  shareInvoice: (num: string) => void;
  sharingInvoiceId: string | null;
  shareInvoiceToCustomer: (num: string) => void;
  updateInvoicePaymentStatus: (id: number, status: string, amountPaid?: number) => void;
  payingInvoice: Invoice | null;
  setPayingInvoice: (val: Invoice | null) => void;
  payAmount: string;
  setPayAmount: (val: string) => void;
  paymentMethod: string;
  setPaymentMethod: (val: string) => void;
  payInvoiceLocal: () => void;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  shareInvoiceViaEmail?: (invoiceNumber: string, email: string) => Promise<void>;
}

export default function InvoicesTab({
  role,
  invoices,
  orders = [],
  invoiceOrderId,
  setInvoiceOrderId,
  eligibleOrdersForInvoice,
  formatCurrency,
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
  payInvoiceLocal,
  statusTone,
  shareInvoiceViaEmail,
}: InvoicesTabProps) {
  const [draftPaid, setDraftPaid] = React.useState<Record<number, string>>({});
  const [emailInputOpen, setEmailInputOpen] = React.useState<Record<string, boolean>>({});
  const [shareEmail, setShareEmail] = React.useState<Record<string, string>>({});
  const [emailSending, setEmailSending] = React.useState<Record<string, boolean>>({});

  const copyShareableLink = (invoiceNumber: string) => {
    if (invoiceDownloadUrl) {
      navigator.clipboard.writeText(invoiceDownloadUrl(invoiceNumber));
      toast.success("Public shareable link copied to clipboard!");
    }
  };

  const handleShareEmailSubmit = async (invoiceNumber: string) => {
    const email = shareEmail[invoiceNumber]?.trim() || "";
    if (!email) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setEmailSending((prev) => ({ ...prev, [invoiceNumber]: true }));
    try {
      if (shareInvoiceViaEmail) {
        await shareInvoiceViaEmail(invoiceNumber, email);
      }
      setEmailInputOpen((prev) => ({ ...prev, [invoiceNumber]: false }));
    } catch (e) {
      // errors handled by parent
    } finally {
      setEmailSending((prev) => ({ ...prev, [invoiceNumber]: false }));
    }
  };

  // Dashboard Calculations for Invoices
  const metrics = React.useMemo(() => {
    let totalCount = invoices.length;
    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let unpaidCount = 0;

    invoices.forEach((i) => {
      const grandTotal = Number(i.grand_total) || 0;
      const amountPaid = Number(i.amount_paid) || 0;
      const balanceDue = Number(i.balance_due) || 0;

      totalInvoiced += grandTotal;
      totalPaid += amountPaid;
      totalPending += balanceDue;

      if (i.payment_status !== "paid") {
        unpaidCount += 1;
      }
    });

    return {
      totalCount,
      totalInvoiced,
      totalPaid,
      totalPending,
      unpaidCount,
    };
  }, [invoices]);

  return (
    <div className="space-y-6">
      {/* Invoices Metrics Dashboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card className="border-border/40 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Invoiced</p>
              <h3 className="text-base md:text-xl font-extrabold text-foreground leading-none tabular-nums">{formatCurrency(metrics.totalInvoiced)}</h3>
            </div>
            <div className="p-2 bg-primary/[0.09] rounded-xl text-primary group-hover:scale-110 transition-transform">
              <Layers className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-primary" />
        </Card>

        <Card className="border-border/40 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Paid Revenue</p>
              <h3 className="text-base md:text-xl font-extrabold text-success leading-none tabular-nums">{formatCurrency(metrics.totalPaid)}</h3>
            </div>
            <div className="p-2 bg-success/[0.12] rounded-xl text-success group-hover:scale-110 transition-transform">
              <CircleDollarSign className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-success" />
        </Card>

        <Card className="border-border/40 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Pending Balance</p>
              <h3 className="text-base md:text-xl font-extrabold text-destructive leading-none tabular-nums">{formatCurrency(metrics.totalPending)}</h3>
            </div>
            <div className="p-2 bg-destructive/[0.12] rounded-xl text-destructive group-hover:scale-110 transition-transform">
              <CreditCard className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-destructive" />
        </Card>

        <Card className="border-border/40 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300">
          <CardContent className="p-6 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Unpaid / Due</p>
              <h3 className="text-base md:text-xl font-extrabold text-warning leading-none tabular-nums">{metrics.unpaidCount}</h3>
            </div>
            <div className="p-2 bg-warning/[0.12] rounded-xl text-warning group-hover:scale-110 transition-transform">
              <AlertCircle className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-warning" />
        </Card>
      </div>

      {/* Invoices Charts */}
      <div className={`grid grid-cols-1 ${invoices.length > 0 ? "lg:grid-cols-2" : ""} gap-4 mt-4`}>
        {/* Invoices Cash Flow Donut Chart */}
        {invoices.length > 0 && (
          <Card className="border-border/40 shadow-sm overflow-hidden">
            <CardHeader className="py-3 px-4 border-b">
              <CardTitle className="text-xs md:text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-primary" /> Revenue Collection Rate
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 md:p-6 flex flex-col md:flex-row items-center gap-6">
              <div className="w-full max-w-[240px] flex justify-center">
                {(() => {
                  const total = metrics.totalInvoiced || 1;
                  const paid = metrics.totalPaid;
                  const rate = Math.round((paid / total) * 100);
                  const r = 50;
                  const circ = 2 * Math.PI * r;
                  const strokeOffset = circ - (paid / total) * circ;

                  return (
                    <div className="relative h-32 w-32 md:h-36 md:w-36 flex items-center justify-center">
                      <svg className="absolute inset-0 w-full h-full transform -rotate-90" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
                        <circle cx="60" cy="60" r={r} fill="transparent" stroke="var(--color-border)" strokeWidth="12" />
                        <circle
                          cx="60"
                          cy="60"
                          r={r}
                          fill="transparent"
                          stroke="var(--color-success)"
                          strokeWidth="12"
                          strokeDasharray={circ}
                          strokeDashoffset={strokeOffset}
                          strokeLinecap="round"
                          className="transition-all duration-1000 ease-out"
                        />
                      </svg>
                      <div className="text-center z-10 space-y-0.5">
                        <span className="text-xl md:text-2xl font-extrabold text-foreground leading-none">{rate}%</span>
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Collected</p>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Side breakdown metrics */}
              <div className="flex-1 w-full space-y-3.5">
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Cash Flow Summary</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-success/[0.12] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-success" />
                    <span className="text-muted-foreground font-medium">Collected (Paid)</span>
                  </div>
                  <span className="font-extrabold text-success">{formatCurrency(metrics.totalPaid)}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-destructive/[0.12] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-destructive" />
                    <span className="text-muted-foreground font-medium">Pending (Due)</span>
                  </div>
                  <span className="font-extrabold text-destructive">{formatCurrency(metrics.totalPending)}</span>
                </div>
                <div className="border-t pt-2 flex justify-between text-xs font-bold text-foreground">
                  <span>Total Invoiced</span>
                  <span>{formatCurrency(metrics.totalInvoiced)}</span>
                </div>
              </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Order vs Invoice Fulfillment Chart */}
        <Card className="border-border/40 shadow-sm overflow-hidden">
          <CardHeader className="py-3 px-4 border-b">
            <CardTitle className="text-xs md:text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-primary" /> Order vs Invoice Fulfillment
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 md:p-6 flex flex-col md:flex-row items-center gap-6">
            <div className="w-full max-w-[240px] flex justify-center">
              {(() => {
                const total = orders.length || 1;
                const pending = eligibleOrdersForInvoice.length;
                const invoiced = orders.length - pending;
                const rate = Math.round((invoiced / total) * 100);
                const r = 50;
                const circ = 2 * Math.PI * r;
                const strokeOffset = circ - (invoiced / total) * circ;

                return (
                  <div className="relative h-32 w-32 md:h-36 md:w-36 flex items-center justify-center">
                    <svg className="absolute inset-0 w-full h-full transform -rotate-90" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="60" cy="60" r={r} fill="transparent" stroke="var(--color-border)" strokeWidth="12" />
                      <circle
                        cx="60"
                        cy="60"
                        r={r}
                        fill="transparent"
                        stroke="var(--color-primary)"
                        strokeWidth="12"
                        strokeDasharray={circ}
                        strokeDashoffset={strokeOffset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="text-center z-10 space-y-0.5">
                      <span className="text-xl md:text-2xl font-extrabold text-foreground leading-none">{rate}%</span>
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Invoiced</p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Side breakdown metrics */}
            <div className="flex-1 w-full space-y-3.5">
              <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Fulfillment Summary</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-primary/[0.09] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                    <span className="text-muted-foreground font-medium">Invoiced (Created)</span>
                  </div>
                  <span className="font-extrabold text-primary">
                    {orders.length - eligibleOrdersForInvoice.length}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-warning/[0.12] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-warning" />
                    <span className="text-muted-foreground font-medium">Not Invoiced (Pending)</span>
                  </div>
                  <span className="font-extrabold text-warning">
                    {eligibleOrdersForInvoice.length}
                  </span>
                </div>
                <div className="border-t pt-2 flex justify-between text-xs font-bold text-foreground">
                  <span>Total Orders</span>
                  <span>{orders.length}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <span className="eyebrow">Billing & payments</span>
          <h2 className="text-[28px] font-extrabold tracking-tight text-foreground">Invoices</h2>
        </div>
        <UiBadge variant="secondary">{invoices.length} total</UiBadge>
      </div>

      {(role === "business" || role === "admin") && (
        <div className="rounded-xl border border-border bg-card p-3">
          <p className="mb-2 text-sm font-medium text-muted-foreground">
            Generate new invoice
          </p>
          <div className="flex flex-wrap gap-2">
            <select
              className="soft-input max-w-[320px]"
              value={invoiceOrderId}
              onChange={(e) => setInvoiceOrderId(e.target.value)}
            >
              <option value="">Select order</option>
              {eligibleOrdersForInvoice.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.order_id} | {order.status} |{" "}
                  {formatCurrency(Number(order.total_amount || 0))}
                </option>
              ))}
            </select>
            <Button
              onClick={generateInvoice}
              disabled={!invoiceOrderId}
            >
              Generate PDF
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {invoices.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <FileText className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">No invoices yet</p>
            <p className="text-xs text-muted-foreground">Generate invoices from delivered orders to see them here.</p>
          </div>
        )}
        {invoices.map((i) => (
          <div
            key={i.id}
            className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-foreground">
                  {i.invoice_number}
                </p>
                <p className="text-xs text-muted-foreground">
                   Date: {formatToLocaleDateString(i.created_at)}
                </p>
              </div>
              <UiBadge variant={statusTone(i.payment_status)}>
                {i.payment_status}
              </UiBadge>
            </div>

            <div className="text-xs space-y-1">
              <p>
                <strong>Order ID:</strong> {i.order_id}
              </p>
              <p>
                <strong>Grand Total:</strong>{" "}
                <span className="font-semibold text-primary tabular-nums">
                  {formatCurrency(Number(i.grand_total))}
                </span>
              </p>
              <p className="flex items-center gap-4">
                <span className="tabular-nums">
                  <strong>Paid:</strong> {formatCurrency(Number(i.amount_paid))}
                </span>
                {Number(i.balance_due) > 0 && (
                  <span className="text-destructive font-medium tabular-nums">
                    Due: {formatCurrency(Number(i.balance_due))}
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              {role === "customer" && i.payment_status === "payment_submitted" && (
                <span className="text-xs font-semibold text-warning bg-warning/[0.12] px-3 py-1.5 rounded-lg border border-warning/30">
                  Payment Submitted (Pending Business Confirmation)
                </span>
              )}
              {role === "customer" && i.payment_status !== "paid" && i.payment_status !== "payment_submitted" && (
                <Button
                  size="sm"
                  className="h-9 text-xs bg-success hover:bg-success/90 text-white font-bold rounded-[10px] px-3.5 shadow-sm"
                  onClick={() => {
                    setPayingInvoice(i);
                    setPayAmount(String(i.balance_due));
                    setPaymentMethod("UPI");
                  }}
                >
                  Pay Invoice
                </Button>
              )}
              {(role === "business" || role === "admin") && (
                <div className="flex flex-wrap items-center gap-2">
                  {i.payment_status === "payment_submitted" && (
                    <Button
                      size="sm"
                      className="h-9 text-xs bg-success hover:bg-success/90 text-white font-bold rounded-[10px] px-3.5 shadow-xs"
                      onClick={() => updateInvoicePaymentStatus(i.id, "paid", Number(i.grand_total))}
                    >
                      Approve & Confirm Payment
                    </Button>
                  )}
                  <select
                    className="bg-muted border border-border rounded-[10px] text-xs font-semibold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all h-9 cursor-pointer w-32 text-foreground"
                    value={i.payment_status || "pending"}
                    onChange={(e) => {
                      const newStatus = e.target.value;
                      const newAmt = newStatus === "paid" ? String(i.grand_total) : (newStatus === "pending" ? "0" : String(i.amount_paid));
                      setDraftPaid({ ...draftPaid, [i.id]: newAmt });
                      updateInvoicePaymentStatus(i.id, newStatus, Number(newAmt));
                    }}
                  >
                    <option value="pending">pending</option>
                    <option value="payment_submitted">payment_submitted</option>
                    <option value="partial">partial</option>
                    <option value="paid">paid</option>
                    <option value="overdue">overdue</option>
                  </select>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-muted-foreground">Paid:</span>
                    <Input
                      type="number"
                      className="w-20 h-9 text-xs"
                      placeholder="Paid amount"
                      value={draftPaid[i.id] !== undefined ? draftPaid[i.id] : String(i.amount_paid || 0)}
                      onChange={(e) => setDraftPaid({ ...draftPaid, [i.id]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      className="h-9 px-2.5 text-xs font-bold bg-primary hover:bg-primary/95 text-white"
                      onClick={() => {
                        const amt = Number(draftPaid[i.id] ?? i.amount_paid);
                        updateInvoicePaymentStatus(i.id, i.payment_status, amt);
                      }}
                    >
                      Update
                    </Button>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                <a
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-card px-3 h-9 text-xs font-bold text-foreground hover:bg-muted hover:text-foreground shadow-sm transition-all cursor-pointer"
                  href={invoiceDownloadUrl(i.invoice_number)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileText className="h-4 w-4" /> Download PDF
                </a>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-border text-foreground hover:bg-muted hover:text-foreground font-bold rounded-[10px] px-3 shadow-sm text-xs gap-1.5"
                  onClick={() => copyShareableLink(i.invoice_number)}
                  title="Copy Shareable Link"
                  aria-label={`Copy shareable link for invoice ${i.invoice_number}`}
                >
                  <Link className="h-4 w-4" /> Link
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-border text-foreground hover:bg-muted hover:text-foreground font-bold rounded-[10px] px-3 shadow-sm gap-1.5 text-xs"
                  onClick={() => shareInvoice(i.invoice_number)}
                  disabled={sharingInvoiceId === i.invoice_number}
                  title="Share on WhatsApp"
                  aria-label={`Share invoice ${i.invoice_number} on WhatsApp`}
                >
                  <Share2 className="h-4 w-4" />
                  {sharingInvoiceId === i.invoice_number ? "Sharing..." : "WhatsApp"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-border text-foreground hover:bg-muted hover:text-foreground font-bold rounded-[10px] px-3 shadow-sm text-xs gap-1.5"
                  onClick={() => {
                    setEmailInputOpen((prev) => ({ ...prev, [i.invoice_number]: !prev[i.invoice_number] }));
                    const email = i.customer_details?.email;
                    if (!shareEmail[i.invoice_number] && email) {
                      setShareEmail((prev) => ({ ...prev, [i.invoice_number]: email }));
                    }
                  }}
                  title="Share via Email"
                  aria-label={`Share invoice ${i.invoice_number} via email`}
                >
                  <Mail className="h-4 w-4" /> Email
                </Button>
                {(role === "business" || role === "admin") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 border-border text-foreground hover:bg-muted hover:text-foreground font-bold rounded-[10px] px-3 shadow-sm text-xs"
                    onClick={() =>
                      shareInvoiceToCustomer(i.invoice_number)
                    }
                  >
                    Notify Customer (In-App)
                  </Button>
                )}
              </div>

              {/* Email Share Box */}
              {emailInputOpen[i.invoice_number] && (
                <div className="pt-2 border-t mt-2 space-y-2 bg-muted p-2.5 rounded-[10px] border border-border animate-slide-down">
                  <p className="text-xs font-bold text-muted-foreground">Share Invoice PDF via Email</p>
                  <div className="flex gap-2 items-center">
                    <Input
                      placeholder="Enter recipient email"
                      type="email"
                      className="text-xs flex-1 bg-background"
                      value={shareEmail[i.invoice_number] || ""}
                      onChange={(e) => setShareEmail({ ...shareEmail, [i.invoice_number]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      onClick={() => handleShareEmailSubmit(i.invoice_number)}
                      disabled={emailSending[i.invoice_number]}
                    >
                      {emailSending[i.invoice_number] ? "Sending..." : "Send"}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {payingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-card rounded-[14px] border border-border max-w-md w-full p-6 space-y-4 shadow-sm animate-fade">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="text-lg font-bold text-foreground">Make Payment</h3>
              <Button variant="ghost" size="icon" aria-label="Close payment dialog" onClick={() => setPayingInvoice(null)}>&times;</Button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[13px] font-semibold text-muted-foreground block mb-1">Payment Method</label>
                <select
                  className="soft-input w-full"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="UPI">UPI</option>
                  <option value="NetBanking">Net Banking</option>
                  <option value="CreditCard">Credit/Debit Card</option>
                </select>
              </div>
              <div>
                <label className="text-[13px] font-semibold text-muted-foreground block mb-1">Amount (INR)</label>
                <Input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <Button onClick={payInvoiceLocal} className="w-full bg-success hover:bg-success/90 text-white font-bold">
                Confirm Transaction
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
