"use client";

import { useState } from "react";
import {
  FileText,
  ShoppingCart,
  Receipt,
  ChevronDown,
  ChevronUp,
  Boxes,
  PlusCircle,
  Trash2,
  Send,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type QuoteLine = {
  productId: string;
  quantity: number;
};

type ChatDrawerProps = {
  peerUser: any;
  role: string;
  quotations: any[];
  orders: any[];
  invoices: any[];
  
  // Products & Quote Creator props
  products: any[];
  chatQuoteValidity: string;
  setChatQuoteValidity: (val: string) => void;
  chatQuoteDiscount: number;
  setChatQuoteDiscount: (val: number) => void;
  chatQuoteShipping: number;
  setChatQuoteShipping: (val: number) => void;
  chatQuoteLines: QuoteLine[];
  setChatQuoteLines: React.Dispatch<React.SetStateAction<QuoteLine[]>>;
  
  // Action callbacks
  onSendProductCard: (product: any) => void;
  onSendChatQuotation: () => Promise<void>;
  onRequestQuotation: (product: any) => Promise<void>;
  onViewQuotation: (q: any) => void;
  onViewOrder: (o: any) => void;
  onViewInvoice: (i: any) => void;
  
  formatCurrency: (value: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
};

export default function ChatDrawer({
  peerUser,
  role,
  quotations,
  orders,
  invoices,
  products,
  chatQuoteValidity,
  setChatQuoteValidity,
  chatQuoteDiscount,
  setChatQuoteDiscount,
  chatQuoteShipping,
  setChatQuoteShipping,
  chatQuoteLines,
  setChatQuoteLines,
  onSendProductCard,
  onSendChatQuotation,
  onRequestQuotation,
  onViewQuotation,
  onViewOrder,
  onViewInvoice,
  formatCurrency,
  statusTone,
}: ChatDrawerProps) {
  const [openSection, setOpenSection] = useState<"products" | "create_quote" | "quotations" | "orders" | "invoices" | null>("products");

  const toggleSection = (section: any) => {
    if (openSection === section) setOpenSection(null);
    else setOpenSection(section);
  };

  // Filter linked quotations/orders/invoices for the current peer participant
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

  // Quotation line additions helper
  const addLine = () => {
    setChatQuoteLines((prev) => [...prev, { productId: "", quantity: 1 }]);
  };

  const removeLine = (index: number) => {
    setChatQuoteLines((prev) => prev.filter((_, i) => i !== index));
  };

  const updateLine = (index: number, patch: Partial<QuoteLine>) => {
    setChatQuoteLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line))
    );
  };

  const addProductToDraft = (prod: any) => {
    // Add to quotation lines, or update quantity if already exists
    setChatQuoteLines((prev) => {
      const idx = prev.findIndex((line) => line.productId === String(prod.id));
      if (idx >= 0) {
        return prev.map((line, i) => (i === idx ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [...prev.filter(l => l.productId), { productId: String(prod.id), quantity: 1 }];
    });
    setOpenSection("create_quote");
  };

  return (
    <div className="w-full lg:w-80 bg-slate-50 border-l border-slate-200 p-4 flex flex-col gap-4 overflow-y-auto h-full shadow-inner shrink-0">
      <div className="border-b pb-3 shrink-0">
        <p className="font-bold text-xs uppercase tracking-wider text-slate-500">Workspace Records</p>
        <p className="text-xs text-muted-foreground mt-0.5">Linked transaction details for this partner.</p>
      </div>

      {/* 1. Products Catalog Accordion */}
      {products && products.length > 0 && (
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("products")}
            className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-200/50 text-xs font-bold text-slate-700 transition"
          >
            <div className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-slate-500" />
              <span>Product Catalog ({products.length})</span>
            </div>
            {openSection === "products" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {openSection === "products" && (
            <div className="pl-2 pr-1 py-1 space-y-1.5 max-h-52 overflow-y-auto animate-slide-down">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 bg-white border border-slate-100 rounded-lg text-[11px] space-y-2 hover:shadow-xs transition"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-bold text-slate-800 truncate max-w-[140px]">{p.name}</p>
                      <p className="text-[9px] text-muted-foreground font-mono">SKU: {p.sku_code || p.product_id}</p>
                    </div>
                    <span className="font-bold text-primary shrink-0">{formatCurrency(p.unit_price)}</span>
                  </div>

                  <div className="flex gap-1.5">
                    {role === "business" ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-[9px] flex-1 px-1 text-slate-700 font-semibold"
                          onClick={() => onSendProductCard({
                            product_id: p.id,
                            name: p.name,
                            unit_price: p.unit_price,
                            sku: p.sku_code || p.product_id,
                            image_url: p.image_url
                          })}
                        >
                          Send Card
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-6 text-[9px] flex-1 px-1 border-indigo-200 text-indigo-700 bg-indigo-50/50 font-semibold"
                          onClick={() => addProductToDraft(p)}
                        >
                          + Add to Quote
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        className="h-6 text-[9px] w-full font-semibold"
                        onClick={() => onRequestQuotation(p)}
                      >
                        Request Quotation
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Create Quotation Accordion (Business only) */}
      {role === "business" && (
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("create_quote")}
            className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-200/50 text-xs font-bold text-slate-700 transition"
          >
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-500" />
              <span>Create Quotation</span>
            </div>
            {openSection === "create_quote" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {openSection === "create_quote" && (
            <div className="pl-2 pr-1 py-2 bg-white border border-slate-200 rounded-lg p-3 space-y-3.5 max-h-[340px] overflow-y-auto animate-slide-down">
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-600 text-[10px]">Validity Date</label>
                  <Input
                    type="date"
                    value={chatQuoteValidity}
                    onChange={(e) => setChatQuoteValidity(e.target.value)}
                    className="h-8 text-xs w-full"
                  />
                </div>
                <div className="space-y-1.5 border-t pt-2.5">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Adjustments & Charges</p>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="space-y-1">
                      <label className="font-semibold text-slate-600">Discount (INR)</label>
                      <Input
                        type="number"
                        value={chatQuoteDiscount}
                        onChange={(e) => setChatQuoteDiscount(Number(e.target.value))}
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-slate-600">Shipping (INR)</label>
                      <Input
                        type="number"
                        value={chatQuoteShipping}
                        onChange={(e) => setChatQuoteShipping(Number(e.target.value))}
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Quotation lines */}
              <div className="space-y-2 pt-1 border-t">
                <div className="flex justify-between items-center">
                  <p className="text-[10px] font-bold text-slate-700">Line Items</p>
                  <button onClick={addLine} className="text-[10px] text-primary font-semibold flex items-center gap-0.5 hover:underline">
                    <Plus className="h-3 w-3" /> Add Item
                  </button>
                </div>
                {chatQuoteLines.map((line, idx) => (
                  <div key={idx} className="flex gap-1.5 items-center">
                    <select
                      className="soft-input-sm flex-1 text-[10px]"
                      value={line.productId}
                      onChange={(e) => updateLine(idx, { productId: e.target.value })}
                    >
                      <option value="">Select product</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatCurrency(p.unit_price)})
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      className="w-12 h-7 text-[10px]"
                      value={line.quantity}
                      onChange={(e) => updateLine(idx, { quantity: Number(e.target.value) })}
                    />
                    <button onClick={() => removeLine(idx)} className="text-red-500 hover:text-red-700 shrink-0">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {chatQuoteLines.length > 0 && (
                  <Button size="sm" className="w-full text-[10px] h-7.5 mt-2" onClick={onSendChatQuotation}>
                    <Send className="h-3 w-3 mr-1" /> Send Quotation in Chat
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Quotations Accordion */}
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

      {/* 4. Orders Accordion */}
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

      {/* 5. Invoices Accordion */}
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
