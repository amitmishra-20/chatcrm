"use client";

import React from "react";
import { Share2, Mail, Link, FileText, CircleDollarSign, CheckCircle2, AlertCircle, TrendingUp, CreditCard, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatToLocaleDateString } from "@/utils/timezone";
import { toast } from "sonner";

interface InvoicesTabProps {
  role: string;
  invoices: any[];
  orders?: any[];
  invoiceOrderId: string;
  setInvoiceOrderId: (val: string) => void;
  eligibleOrdersForInvoice: any[];
  formatCurrency: (value: number) => string;
  generateInvoice: () => void;
  invoiceDownloadUrl: (num: string) => string;
  shareInvoice: (num: string) => void;
  sharingInvoiceId: string | null;
  shareInvoiceToCustomer: (num: string) => void;
  updateInvoicePaymentStatus: (id: number, status: string, amountPaid?: number) => void;
  payingInvoice: any;
  setPayingInvoice: (val: any) => void;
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
    <div className="space-y-4">
      {/* Invoices Metrics Dashboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Invoiced</p>
              <h3 className="text-base md:text-xl font-extrabold text-slate-900 leading-none">{formatCurrency(metrics.totalInvoiced)}</h3>
            </div>
            <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600 group-hover:scale-110 transition-transform">
              <Layers className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-indigo-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Paid Revenue</p>
              <h3 className="text-base md:text-xl font-extrabold text-emerald-600 leading-none">{formatCurrency(metrics.totalPaid)}</h3>
            </div>
            <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600 group-hover:scale-110 transition-transform">
              <CircleDollarSign className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-emerald-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Balance</p>
              <h3 className="text-base md:text-xl font-extrabold text-rose-600 leading-none">{formatCurrency(metrics.totalPending)}</h3>
            </div>
            <div className="p-2 bg-rose-50 rounded-xl text-rose-600 group-hover:scale-110 transition-transform">
              <CreditCard className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-rose-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Unpaid / Due</p>
              <h3 className="text-base md:text-xl font-extrabold text-amber-600 leading-none">{metrics.unpaidCount}</h3>
            </div>
            <div className="p-2 bg-amber-50 rounded-xl text-amber-600 group-hover:scale-110 transition-transform">
              <AlertCircle className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-amber-500" />
        </Card>
      </div>

      {/* Invoices Charts */}
      <div className={`grid grid-cols-1 ${invoices.length > 0 ? "lg:grid-cols-2" : ""} gap-4 mt-4`}>
        {/* Invoices Cash Flow Donut Chart */}
        {invoices.length > 0 && (
          <Card className="border-border/40 bg-white/50 backdrop-blur-md shadow-2xs overflow-hidden">
            <CardHeader className="py-3 px-4 border-b">
              <CardTitle className="text-xs md:text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-indigo-500" /> Revenue Collection Rate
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
                        <circle cx="60" cy="60" r={r} fill="transparent" stroke="#E2E8F0" strokeWidth="12" />
                        <circle
                          cx="60"
                          cy="60"
                          r={r}
                          fill="transparent"
                          stroke="#10B981"
                          strokeWidth="12"
                          strokeDasharray={circ}
                          strokeDashoffset={strokeOffset}
                          strokeLinecap="round"
                          className="transition-all duration-1000 ease-out"
                        />
                      </svg>
                      <div className="text-center z-10 space-y-0.5">
                        <span className="text-xl md:text-2xl font-extrabold text-slate-900 leading-none">{rate}%</span>
                        <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider">Collected</p>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Side breakdown metrics */}
              <div className="flex-1 w-full space-y-3.5">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Cash Flow Summary</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-emerald-50/20 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      <span className="text-slate-600 font-medium">Collected (Paid)</span>
                    </div>
                    <span className="font-extrabold text-emerald-600">{formatCurrency(metrics.totalPaid)}</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-rose-50/20 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                      <span className="text-slate-600 font-medium">Pending (Due)</span>
                    </div>
                    <span className="font-extrabold text-rose-600">{formatCurrency(metrics.totalPending)}</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between text-xs font-bold text-slate-700">
                    <span>Total Invoiced</span>
                    <span>{formatCurrency(metrics.totalInvoiced)}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Order vs Invoice Fulfillment Chart */}
        <Card className="border-border/40 bg-white/50 backdrop-blur-md shadow-2xs overflow-hidden">
          <CardHeader className="py-3 px-4 border-b">
            <CardTitle className="text-xs md:text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-indigo-500" /> Order vs Invoice Fulfillment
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
                      <circle cx="60" cy="60" r={r} fill="transparent" stroke="#E2E8F0" strokeWidth="12" />
                      <circle
                        cx="60"
                        cy="60"
                        r={r}
                        fill="transparent"
                        stroke="#6366F1"
                        strokeWidth="12"
                        strokeDasharray={circ}
                        strokeDashoffset={strokeOffset}
                        strokeLinecap="round"
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="text-center z-10 space-y-0.5">
                      <span className="text-xl md:text-2xl font-extrabold text-slate-900 leading-none">{rate}%</span>
                      <p className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-wider">Invoiced</p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Side breakdown metrics */}
            <div className="flex-1 w-full space-y-3.5">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Fulfillment Summary</h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-[#E0E7FF] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                    <span className="text-slate-600 font-medium">Invoiced (Created)</span>
                  </div>
                  <span className="font-extrabold text-indigo-600">
                    {orders.length - eligibleOrdersForInvoice.length}
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-[#FEF3C7] text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    <span className="text-slate-600 font-medium">Not Invoiced (Pending)</span>
                  </div>
                  <span className="font-extrabold text-amber-600">
                    {eligibleOrdersForInvoice.length}
                  </span>
                </div>
                <div className="border-t pt-2 flex justify-between text-xs font-bold text-slate-700">
                  <span>Total Orders</span>
                  <span>{orders.length}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">Invoices</h2>
        <UiBadge variant="secondary">{invoices.length} total</UiBadge>
      </div>

      {(role === "business" || role === "admin") && (
        <div className="rounded-xl border border-[#E8EAF5] bg-white p-3">
          <p className="mb-2 text-sm font-medium text-[#4C5678]">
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
        {invoices.map((i) => (
          <div
            key={i.id}
            className="rounded-xl border border-[#E8EAF5] bg-white p-4 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-sm text-slate-800">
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
                <span className="font-semibold text-primary">
                  {formatCurrency(Number(i.grand_total))}
                </span>
              </p>
              <p className="flex items-center gap-4">
                <span>
                  <strong>Paid:</strong> {formatCurrency(Number(i.amount_paid))}
                </span>
                {Number(i.balance_due) > 0 && (
                  <span className="text-rose-600 font-medium">
                    Due: {formatCurrency(Number(i.balance_due))}
                  </span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:gap-3">
              {role === "customer" && i.payment_status === "payment_submitted" && (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                  Payment Submitted (Pending Business Confirmation)
                </span>
              )}
              {role === "customer" && i.payment_status !== "paid" && i.payment_status !== "payment_submitted" && (
                <Button
                  size="sm"
                  className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-3.5 shadow-2xs"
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
                      className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg px-3.5 shadow-xs"
                      onClick={() => updateInvoicePaymentStatus(i.id, "paid", Number(i.grand_total))}
                    >
                      Approve & Confirm Payment
                    </Button>
                  )}
                  <select
                    className="bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/30 transition-all h-9 cursor-pointer w-32 text-slate-800"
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
                    <span className="text-[10px] font-bold text-slate-500">Paid:</span>
                    <Input
                      type="number"
                      className="w-20 h-9 text-xs"
                      placeholder="Paid amount"
                      value={draftPaid[i.id] !== undefined ? draftPaid[i.id] : String(i.amount_paid || 0)}
                      onChange={(e) => setDraftPaid({ ...draftPaid, [i.id]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      className="h-9 px-2.5 text-[10px] font-bold bg-primary hover:bg-primary/95 text-white"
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 h-9 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-2xs transition-all cursor-pointer"
                  href={invoiceDownloadUrl(i.invoice_number)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileText className="h-4 w-4" /> Download PDF
                </a>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3 shadow-2xs text-xs gap-1.5"
                  onClick={() => copyShareableLink(i.invoice_number)}
                  title="Copy Shareable Link"
                >
                  <Link className="h-4 w-4" /> Link
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3 shadow-2xs gap-1.5 text-xs"
                  onClick={() => shareInvoice(i.invoice_number)}
                  disabled={sharingInvoiceId === i.invoice_number}
                  title="Share on WhatsApp"
                >
                  <Share2 className="h-4 w-4" />
                  {sharingInvoiceId === i.invoice_number ? "Sharing..." : "WhatsApp"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3 shadow-2xs text-xs gap-1.5"
                  onClick={() => {
                    setEmailInputOpen((prev) => ({ ...prev, [i.invoice_number]: !prev[i.invoice_number] }));
                    if (!shareEmail[i.invoice_number] && i.customer_details?.email) {
                      setShareEmail((prev) => ({ ...prev, [i.invoice_number]: i.customer_details.email }));
                    }
                  }}
                  title="Share via Email"
                >
                  <Mail className="h-4 w-4" /> Email
                </Button>
                {(role === "business" || role === "admin") && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3 shadow-2xs text-xs"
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
                <div className="pt-2 border-t mt-2 space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60 animate-slide-down">
                  <p className="text-[10px] font-bold text-slate-600">Share Invoice PDF via Email</p>
                  <div className="flex gap-2 items-center">
                    <Input
                      placeholder="Enter recipient email"
                      type="email"
                      className="text-xs flex-1 bg-white"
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
          <div className="bg-white rounded-2xl border border-slate-100 max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center pb-2 border-b">
              <h3 className="text-lg font-bold text-slate-900">Make Payment</h3>
              <Button variant="ghost" size="icon" onClick={() => setPayingInvoice(null)}>&times;</Button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Payment Method</label>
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
                <label className="text-xs font-semibold text-slate-600 block mb-1">Amount (INR)</label>
                <Input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <Button onClick={payInvoiceLocal} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                Confirm Transaction
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
