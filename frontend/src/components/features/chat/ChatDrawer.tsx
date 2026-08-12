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
  Minus,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Quotation, Order, Invoice, Product, ChatCardProduct } from "@/types";

type QuoteLine = {
  productId: string;
  quantity: number;
};

type DrawerSection =
  | "products"
  | "peer_products"
  | "create_quote"
  | "create_direct_order"
  | "quotations"
  | "orders"
  | "invoices"
  | null;

type ChatDrawerProps = {
  peerUser: { id?: number | null } | null;
  role: string;
  quotations: Quotation[];
  orders: Order[];
  invoices: Invoice[];

  // Products & Quote Creator props
  products: Product[];
  peerProducts?: Product[];
  chatQuoteValidity: string;
  setChatQuoteValidity: (val: string) => void;
  chatQuoteDiscount: number;
  setChatQuoteDiscount: (val: number) => void;
  chatQuoteShipping: number;
  setChatQuoteShipping: (val: number) => void;
  chatQuoteLines: QuoteLine[];
  setChatQuoteLines: React.Dispatch<React.SetStateAction<QuoteLine[]>>;
  
  // Action callbacks
  onSendProductCard: (product: Product) => void;
  onSendChatQuotation: () => Promise<void>;
  onRequestQuotation: (product: Product | ChatCardProduct) => Promise<void>;
  onSendDirectOrder?: (payload: {
    delivery_address: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    discount: number;
    shipping_charges: number;
  }) => Promise<void>;
  onViewQuotation: (q: Quotation) => void;
  onViewOrder: (o: Order) => void;
  onViewInvoice: (i: Invoice) => void;
  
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
  peerProducts = [],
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
  onSendDirectOrder,
  onViewQuotation,
  onViewOrder,
  onViewInvoice,
  formatCurrency,
  statusTone,
}: ChatDrawerProps) {
  const [openSection, setOpenSection] = useState<DrawerSection>("products");

  const toggleSection = (section: DrawerSection) => {
    if (openSection === section) setOpenSection(null);
    else setOpenSection(section);
  };

  // Direct Order State
  const [directOrderLines, setDirectOrderLines] = useState<{ productId: string; quantity: number; unitPrice: number }[]>([
    { productId: "", quantity: 1, unitPrice: 0 }
  ]);
  const [directOrderDiscount, setDirectOrderDiscount] = useState<number>(0);
  const [directOrderShipping, setDirectOrderShipping] = useState<number>(0);
  const [directOrderAddress, setDirectOrderAddress] = useState<string>("");
  const [isSubmittingDirectOrder, setIsSubmittingDirectOrder] = useState<boolean>(false);

  const addDirectOrderLine = () => {
    setDirectOrderLines((prev) => [...prev, { productId: "", quantity: 1, unitPrice: 0 }]);
  };

  const removeDirectOrderLine = (index: number) => {
    setDirectOrderLines((prev) => prev.filter((_, i) => i !== index));
  };

  const updateDirectOrderLine = (index: number, patch: Partial<{ productId: string; quantity: number; unitPrice: number }>) => {
    setDirectOrderLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line))
    );
  };

  const directOrderCalculations = (() => {
    let subtotal = 0;
    let tax = 0;
    directOrderLines.forEach((line) => {
      if (!line.productId) return;
      const prod = products.find((p) => String(p.id) === line.productId);
      const price = line.unitPrice !== undefined ? line.unitPrice : (prod ? prod.unit_price : 0);
      const itemSub = price * line.quantity;
      subtotal += itemSub;
      if (prod && prod.tax_percentage) {
        tax += itemSub * (prod.tax_percentage / 100);
      }
    });
    const grandTotal = Math.max(0, subtotal + tax + directOrderShipping - directOrderDiscount);
    return { subtotal, tax, grandTotal };
  })();

  const handleDirectOrderSubmit = async () => {
    if (!onSendDirectOrder) return;
    const validItems = directOrderLines
      .filter((l) => l.productId && Number(l.productId) > 0 && l.quantity > 0)
      .map((l) => ({
        product_id: Number(l.productId),
        quantity: l.quantity,
        unit_price: l.unitPrice,
      }));

    if (!validItems.length) {
      alert("Select at least one product item");
      return;
    }

    if (!directOrderAddress.trim()) {
      alert("Enter a delivery address");
      return;
    }

    try {
      setIsSubmittingDirectOrder(true);
      await onSendDirectOrder({
        delivery_address: directOrderAddress.trim(),
        items: validItems,
        discount: directOrderDiscount,
        shipping_charges: directOrderShipping,
      });
      setDirectOrderLines([{ productId: "", quantity: 1, unitPrice: 0 }]);
      setDirectOrderDiscount(0);
      setDirectOrderShipping(0);
      setDirectOrderAddress("");
      setOpenSection("orders");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create order");
    } finally {
      setIsSubmittingDirectOrder(false);
    }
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

  const addProductToDraft = (prod: Product) => {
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
    <div className="w-full lg:w-80 bg-muted border-l border-border p-4 flex flex-col gap-5 overflow-y-auto h-full shadow-inner shrink-0">
      <div className="border-b pb-3 shrink-0">
        <p className="font-bold text-xs uppercase tracking-wider text-muted-foreground">Workspace Records</p>
        <p className="text-xs text-muted-foreground mt-0.5">Linked transaction details for this partner.</p>
      </div>

      {/* 1. My Products Catalog Accordion (For sending cards or creating quotations) */}
      {products && products.length > 0 && (
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("products")}
            className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
          >
            <div className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-muted-foreground" />
              <span>My Products ({products.length})</span>
            </div>
            {openSection === "products" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {openSection === "products" && (
            <div className="pl-2 pr-1 py-1 space-y-1.5 max-h-52 overflow-y-auto animate-slide-down">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 bg-white border border-border/70 rounded-[14px] text-xs space-y-2 hover:shadow-xs transition"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-bold text-foreground truncate max-w-[140px]">{p.name}</p>
                      <p className="text-xs text-muted-foreground font-mono tabular-nums">SKU: {p.sku_code || p.product_id}</p>
                    </div>
                    <span className="font-bold text-primary shrink-0">{formatCurrency(p.unit_price)}</span>
                  </div>

                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs flex-1 px-1 text-foreground font-semibold"
                      onClick={() => onSendProductCard(p)}
                    >
                      Send Card
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs flex-1 px-1 border-primary/[0.25] text-primary bg-primary/[0.09] font-semibold"
                      onClick={() => addProductToDraft(p)}
                    >
                      + Add to Quote
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 1.1 Partner's Products Catalog Accordion (For requesting quotations) */}
      {peerProducts && peerProducts.length > 0 && (
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("peer_products")}
            className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
          >
            <div className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-primary" />
              <span>Partner's Products ({peerProducts.length})</span>
            </div>
            {openSection === "peer_products" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {openSection === "peer_products" && (
            <div className="pl-2 pr-1 py-1 space-y-1.5 max-h-52 overflow-y-auto animate-slide-down">
              {peerProducts.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 bg-white border border-primary/[0.15] rounded-[14px] text-xs space-y-2 hover:shadow-xs transition"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-bold text-foreground truncate max-w-[140px]">{p.name}</p>
                      <p className="text-xs text-muted-foreground font-mono tabular-nums">SKU: {p.sku_code || p.product_id}</p>
                    </div>
                    <span className="font-bold text-primary shrink-0">{formatCurrency(p.unit_price)}</span>
                  </div>

                  <Button
                    size="sm"
                    className="h-8 text-xs w-full font-semibold bg-primary/[0.09] hover:bg-primary/[0.12] text-primary border border-primary/[0.25] shadow-none"
                    onClick={() => onRequestQuotation(p)}
                  >
                    Request Quotation
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Create Quotation Accordion */}
      {role === "business" && (
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("create_quote")}
            className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
          >
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span>Create Quotation</span>
            </div>
            {openSection === "create_quote" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {openSection === "create_quote" && (
            <div className="pl-2 pr-1 py-2 bg-white border border-border rounded-[14px] p-3 space-y-3.5 max-h-[340px] overflow-y-auto animate-slide-down">
              <div className="space-y-3.5">
                <div className="space-y-1">
                  <label className="font-semibold text-muted-foreground text-xs">Validity Date</label>
                  <Input
                    type="date"
                    value={chatQuoteValidity}
                    onChange={(e) => setChatQuoteValidity(e.target.value)}
                    className="h-8 text-xs w-full"
                  />
                </div>
                <div className="space-y-1.5 border-t pt-2.5">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Adjustments & Charges</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="space-y-1">
                      <label className="font-semibold text-muted-foreground">Discount (INR)</label>
                      <Input
                        type="number"
                        value={chatQuoteDiscount}
                        onChange={(e) => setChatQuoteDiscount(Number(e.target.value))}
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-semibold text-muted-foreground">Shipping (INR)</label>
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
                  <p className="text-xs font-bold text-foreground">Line Items</p>
                  <button onClick={addLine} className="text-xs text-primary font-semibold flex items-center gap-0.5 hover:underline">
                    <Plus className="h-3 w-3" /> Add Item
                  </button>
                </div>
                {chatQuoteLines.map((line, idx) => (
                  <div key={idx} className="flex gap-1.5 items-center">
                    <select
                      className="soft-input-sm flex-1 text-xs"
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
                    <div className="flex items-center border border-border rounded-[10px] h-7 bg-white shrink-0 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateLine(idx, { quantity: Math.max(1, (line.quantity || 1) - 1) })}
                        className="px-2 h-full hover:bg-muted text-muted-foreground font-bold border-r border-border text-xs transition"
                      >
                        <Minus className="h-2.5 w-2.5" />
                      </button>
                      <input
                        type="number"
                        className="w-8 text-center text-xs h-full focus:outline-hidden font-semibold border-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none bg-transparent"
                        value={line.quantity || 1}
                        onChange={(e) => updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                      />
                      <button
                        type="button"
                        onClick={() => updateLine(idx, { quantity: (line.quantity || 1) + 1 })}
                        className="px-2 h-full hover:bg-muted text-muted-foreground font-bold border-l border-border text-xs transition"
                      >
                        <Plus className="h-2.5 w-2.5" />
                      </button>
                    </div>
                    <button onClick={() => removeLine(idx)} className="text-[hsl(var(--destructive))] hover:text-[hsl(var(--destructive)/0.8)] shrink-0">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {chatQuoteLines.length > 0 && (
                  <Button size="sm" className="w-full text-xs h-9 mt-2" onClick={onSendChatQuotation}>
                    <Send className="h-3 w-3 mr-1" /> Send Quotation in Chat
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2.1 Create Direct Order Accordion */}
      {role === "business" && (
        <div className="space-y-1">
          <button
            onClick={() => toggleSection("create_direct_order")}
            className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
          >
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-[hsl(var(--success))]" />
              <span>Create Direct Order</span>
            </div>
            {openSection === "create_direct_order" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {openSection === "create_direct_order" && (
            <div className="pl-2 pr-1 py-2 bg-white border border-[hsl(var(--success)/0.25)] rounded-[14px] p-3 space-y-3 max-h-[360px] overflow-y-auto animate-slide-down">
              <div className="space-y-2">
                <div className="space-y-1">
                  <label className="font-semibold text-muted-foreground text-xs">Delivery Address *</label>
                  <Input
                    placeholder="Enter delivery address"
                    value={directOrderAddress}
                    onChange={(e) => setDirectOrderAddress(e.target.value)}
                    className="h-8 text-xs w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Discount (INR)</label>
                    <Input
                      type="number"
                      value={directOrderDiscount}
                      onChange={(e) => setDirectOrderDiscount(Number(e.target.value))}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-semibold text-muted-foreground">Shipping (INR)</label>
                    <Input
                      type="number"
                      value={directOrderShipping}
                      onChange={(e) => setDirectOrderShipping(Number(e.target.value))}
                      className="h-7 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Direct Order Line Items with editable sales price */}
              <div className="space-y-2 pt-2 border-t">
                <div className="flex justify-between items-center">
                  <p className="text-xs font-bold text-foreground">Line Items & Sales Prices</p>
                  <button onClick={addDirectOrderLine} className="text-xs text-[hsl(var(--success))] font-semibold flex items-center gap-0.5 hover:underline">
                    <Plus className="h-3 w-3" /> Add Item
                  </button>
                </div>
                {directOrderLines.map((line, idx) => {
                  return (
                    <div key={idx} className="p-2 border border-border/70 rounded-lg bg-muted/50 space-y-1.5">
                      <div className="flex gap-1.5 items-center">
                        <select
                          className="soft-input-sm flex-1 text-xs bg-white"
                          value={line.productId}
                          onChange={(e) => {
                            const pId = e.target.value;
                            const prod = products.find((p) => String(p.id) === pId);
                            updateDirectOrderLine(idx, { productId: pId, unitPrice: prod ? prod.unit_price : 0 });
                          }}
                        >
                          <option value="">Select Product...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (List: ₹{p.unit_price})
                            </option>
                          ))}
                        </select>
                        <button onClick={() => removeDirectOrderLine(idx)} className="text-[hsl(var(--destructive))] hover:text-[hsl(var(--destructive)/0.8)] shrink-0">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-xs">
                        <div>
                          <label className="text-muted-foreground font-medium">Qty</label>
                          <Input
                            type="number"
                            min="1"
                            value={line.quantity}
                            onChange={(e) => updateDirectOrderLine(idx, { quantity: Math.max(1, Number(e.target.value)) })}
                            className="h-6 text-xs bg-white"
                          />
                        </div>
                        <div>
                          <label className="text-muted-foreground font-medium">Sales Price (INR)</label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(e) => updateDirectOrderLine(idx, { unitPrice: Number(e.target.value) })}
                            className="h-6 text-xs bg-white font-bold text-[hsl(var(--success))]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order total calculation live summary */}
              <div className="bg-success/[0.06] border border-success/15 p-2.5 rounded-[10px] space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal:</span>
                  <span className="font-semibold">{formatCurrency(directOrderCalculations.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax Amount:</span>
                  <span className="font-semibold">{formatCurrency(directOrderCalculations.tax)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Discount:</span>
                  <span className="text-[hsl(var(--destructive))] font-semibold">-{formatCurrency(directOrderDiscount)}</span>
                </div>
                <div className="flex justify-between border-t pt-1 font-bold text-foreground text-xs">
                  <span>Grand Total:</span>
                  <span className="text-[hsl(var(--success))]">{formatCurrency(directOrderCalculations.grandTotal)}</span>
                </div>
              </div>

              <Button
                size="sm"
                className="w-full bg-primary hover:bg-primary/[0.9] text-white font-bold text-xs h-9"
                onClick={handleDirectOrderSubmit}
                disabled={isSubmittingDirectOrder}
              >
                {isSubmittingDirectOrder ? "Creating..." : "Create & Confirm Order"}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 3. Quotations Accordion */}
      <div className="space-y-1">
        <button
          onClick={() => toggleSection("quotations")}
          className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
        >
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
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
                className="p-2.5 bg-white border border-border/70 hover:border-primary/30 hover:shadow-xs rounded-[14px] cursor-pointer transition text-xs flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-foreground truncate max-w-[100px]">
                    {q.quotation_number}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{q.validity_date}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-foreground">{formatCurrency(q.total_value)}</p>
                  <Badge className="text-xs px-1.5 mt-0.5" variant={statusTone(q.status)}>
                    {q.status}
                  </Badge>
                </div>
              </div>
            ))}
            {!filteredQuotations.length && (
              <p className="text-xs text-muted-foreground text-center py-4">No linked quotations.</p>
            )}
          </div>
        )}
      </div>

      {/* 4. Orders Accordion */}
      <div className="space-y-1">
        <button
          onClick={() => toggleSection("orders")}
          className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
        >
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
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
                className="p-2.5 bg-white border border-border/70 hover:border-primary/30 hover:shadow-xs rounded-[14px] cursor-pointer transition text-xs flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-foreground truncate max-w-[100px]">
                    {o.order_id}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5 font-mono tabular-nums">{o.tracking_number}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-foreground">{formatCurrency(o.total_amount)}</p>
                  <Badge className="text-xs px-1.5 mt-0.5" variant={statusTone(o.status)}>
                    {o.status}
                  </Badge>
                </div>
              </div>
            ))}
            {!filteredOrders.length && (
              <p className="text-xs text-muted-foreground text-center py-4">No linked orders.</p>
            )}
          </div>
        )}
      </div>

      {/* 5. Invoices Accordion */}
      <div className="space-y-1">
        <button
          onClick={() => toggleSection("invoices")}
          className="w-full flex items-center justify-between p-2.5 rounded-[10px] hover:bg-muted/50 text-xs font-bold text-foreground transition"
        >
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-muted-foreground" />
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
                className="p-2.5 bg-white border border-border/70 hover:border-primary/30 hover:shadow-xs rounded-[14px] cursor-pointer transition text-xs flex justify-between items-center"
              >
                <div>
                  <p className="font-semibold text-foreground truncate max-w-[100px]">
                    {i.invoice_number}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">Status: {i.payment_status}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-foreground">{formatCurrency(i.grand_total)}</p>
                  {i.balance_due > 0 && (
                    <p className="text-xs text-[hsl(var(--destructive))] font-semibold mt-0.5">Due: {formatCurrency(i.balance_due)}</p>
                  )}
                </div>
              </div>
            ))}
            {!filteredInvoices.length && (
              <p className="text-xs text-muted-foreground text-center py-4">No linked invoices.</p>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
