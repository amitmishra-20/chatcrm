"use client";

import React from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { formatToLocaleDateString } from "@/utils/timezone";

interface InvoicesTabProps {
  role: string;
  invoices: any[];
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
}

export default function InvoicesTab({
  role,
  invoices,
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
}: InvoicesTabProps) {
  const [draftPaid, setDraftPaid] = React.useState<Record<number, string>>({});
  return (
    <div className="space-y-4">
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
              <a
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 h-9 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-2xs transition-all"
                href={invoiceDownloadUrl(i.invoice_number)}
                target="_blank"
                rel="noreferrer"
              >
                Download PDF
              </a>
              <Button
                variant="outline"
                size="sm"
                className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3.5 shadow-2xs gap-1.5 text-xs"
                onClick={() => shareInvoice(i.invoice_number)}
                disabled={sharingInvoiceId === i.invoice_number}
              >
                <Share2 className="h-4 w-4" />
                {sharingInvoiceId === i.invoice_number
                  ? "Sharing..."
                  : "Share"}
              </Button>
              {(role === "business" || role === "admin") && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-bold rounded-lg px-3.5 shadow-2xs text-xs"
                  onClick={() =>
                    shareInvoiceToCustomer(i.invoice_number)
                  }
                >
                  Share to Customer
                </Button>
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
