"use client";

import { useState } from "react";
import { FileText, ShoppingCart, Receipt, ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type ChatDrawerProps = {
  peerUser: any;
  quotations: any[];
  orders: any[];
  invoices: any[];
  onViewQuotation: (q: any) => void;
  onViewOrder: (o: any) => void;
  onViewInvoice: (i: any) => void;
  formatCurrency: (value: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
};

export default function ChatDrawer({
  peerUser,
  quotations,
  orders,
  invoices,
  onViewQuotation,
  onViewOrder,
  onViewInvoice,
  formatCurrency,
  statusTone,
}: ChatDrawerProps) {
  const [openSection, setOpenSection] = useState<"quotations" | "orders" | "invoices" | null>("quotations");

  const toggleSection = (section: "quotations" | "orders" | "invoices") => {
    if (openSection === section) setOpenSection(null);
    else setOpenSection(section);
  };

  // Filter lists specifically for the current chat participant/peer
  // The peerUser could be business_id or customer_id
  const filteredQuotations = quotations.filter(
    (q) => q.customer_id === peerUser?.id || q.business_id === peerUser?.id
  );
  
  const filteredOrders = orders.filter(
    (o) => o.customer_id === peerUser?.id || o.business_id === peerUser?.id
  );

  const filteredInvoices = invoices.filter((inv) => {
    const matchingOrder = orders.find((o) => o.id === inv.order_id);
    return matchingOrder && (matchingOrder.customer_id === peerUser?.id || matchingOrder.business_id === peerUser?.id);
  });

  return (
    <div className="w-full lg:w-80 bg-slate-50 border-l border-slate-200 p-4 flex flex-col gap-4 overflow-y-auto h-full shadow-inner">
      <div className="border-b pb-3">
        <p className="font-bold text-xs uppercase tracking-wider text-slate-500">Workspace Records</p>
        <p className="text-xs text-muted-foreground mt-0.5">Linked transaction details for this partner.</p>
      </div>

      {/* 1. Quotations Accordion */}
      <div className="space-y-1">
        <button
          onClick={() => toggleSection("quotations")}
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-200/50 text-xs font-bold text-slate-700 transition"
        >
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-slate-500" />
            <span>Quotations ({filteredQuotations.length})</span>
          </div>
          {openSection === "quotations" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {openSection === "quotations" && (
          <div className="pl-2 pr-1 py-1 space-y-1.5 max-h-40 overflow-y-auto animate-slide-down">
            {filteredQuotations.map((q) => (
              <div
                key={q.id}
                onClick={() => onViewQuotation(q)}
                className="p-2.5 bg-white border border-slate-100 hover:border-primary/30 hover:shadow-xs rounded-lg cursor-pointer transition text-[11px] flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-foreground truncate max-w-[100px]">
                    {q.quotation_number}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{q.validity_date}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-700">{formatCurrency(q.total_value)}</p>
                  <Badge className="text-[8px] px-1 mt-0.5" variant={statusTone(q.status)}>
                    {q.status}
                  </Badge>
                </div>
              </div>
            ))}
            {!filteredQuotations.length && (
              <p className="text-[10px] text-muted-foreground text-center py-4">No linked quotations.</p>
            )}
          </div>
        )}
      </div>

      {/* 2. Orders Accordion */}
      <div className="space-y-1">
        <button
          onClick={() => toggleSection("orders")}
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-200/50 text-xs font-bold text-slate-700 transition"
        >
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-slate-500" />
            <span>Orders ({filteredOrders.length})</span>
          </div>
          {openSection === "orders" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {openSection === "orders" && (
          <div className="pl-2 pr-1 py-1 space-y-1.5 max-h-40 overflow-y-auto animate-slide-down">
            {filteredOrders.map((o) => (
              <div
                key={o.id}
                onClick={() => onViewOrder(o)}
                className="p-2.5 bg-white border border-slate-100 hover:border-primary/30 hover:shadow-xs rounded-lg cursor-pointer transition text-[11px] flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-foreground truncate max-w-[100px]">
                    {o.order_id}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 font-mono">{o.tracking_number}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-700">{formatCurrency(o.total_amount)}</p>
                  <Badge className="text-[8px] px-1 mt-0.5" variant={statusTone(o.status)}>
                    {o.status}
                  </Badge>
                </div>
              </div>
            ))}
            {!filteredOrders.length && (
              <p className="text-[10px] text-muted-foreground text-center py-4">No linked orders.</p>
            )}
          </div>
        )}
      </div>

      {/* 3. Invoices Accordion */}
      <div className="space-y-1">
        <button
          onClick={() => toggleSection("invoices")}
          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-200/50 text-xs font-bold text-slate-700 transition"
        >
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-slate-500" />
            <span>Invoices ({filteredInvoices.length})</span>
          </div>
          {openSection === "invoices" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {openSection === "invoices" && (
          <div className="pl-2 pr-1 py-1 space-y-1.5 max-h-40 overflow-y-auto animate-slide-down">
            {filteredInvoices.map((i) => (
              <div
                key={i.id}
                onClick={() => onViewInvoice(i)}
                className="p-2.5 bg-white border border-slate-100 hover:border-primary/30 hover:shadow-xs rounded-lg cursor-pointer transition text-[11px] flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-foreground truncate max-w-[100px]">
                    {i.invoice_number}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Status: {i.payment_status}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-700">{formatCurrency(i.grand_total)}</p>
                  {i.balance_due > 0 && (
                    <p className="text-[9px] text-red-500 font-semibold mt-0.5">Due: {formatCurrency(i.balance_due)}</p>
                  )}
                </div>
              </div>
            ))}
            {!filteredInvoices.length && (
              <p className="text-[10px] text-muted-foreground text-center py-4">No linked invoices.</p>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
