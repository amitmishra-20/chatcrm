"use client";

import { useState } from "react";
import {
  FileText,
  ShoppingCart,
  Receipt,
  CaretDown,
  Package,
  PaperPlaneTilt,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
      toast.error("Select at least one product item");
      return;
    }

    if (!directOrderAddress.trim()) {
      toast.error("Enter a delivery address");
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
      toast.error(err instanceof Error ? err.message : "Failed to create order");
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
    <>
      {/* 1. My Products */}
      {products && products.length > 0 && (
        <div className={cn("border-b border-border", openSection === "products" && "open")}>
          <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("products")}>
            <span className={cn("w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0", "bg-primary-soft text-primary")}><Package size={16} weight="fill" /></span>
            My Products
            <span className="bg-surface-2 text-[10.5px] font-extrabold py-0.5 px-[7px] rounded-full ml-auto text-muted">{products.length}</span>
            <CaretDown className="ml-auto transition-transform text-faint" size={14} />
          </button>
          <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "products" && "block")}>
            {products.map((p) => (
              <div key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[11px] p-[9px] border border-border rounded-xl mb-2 bg-surface">
                <span className="w-[38px] h-[38px] rounded-[9px] flex items-center justify-center text-white font-extrabold text-[12.5px] shrink-0" style={{ background: `linear-gradient(135deg, var(--primary), var(--primary-hover))` }}>
                  {(p.name || "?")[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <b className="text-[12.5px]">{p.name}</b>
                  <small className="text-[10.5px] text-muted">{p.sku_code || p.product_id}</small>
                </div>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-xs ml-auto">{formatCurrency(p.unit_price)}</span>
                <div className="col-span-full flex min-w-0 gap-1.5 pt-1.5">
                  <button className="min-w-0 flex-1 inline-flex items-center justify-center gap-1 rounded-[10px] border border-border bg-transparent text-primary px-2 py-2 text-xs font-semibold" onClick={() => onSendProductCard(p)}>
                    <PaperPlaneTilt size={13} weight="fill" /> Send Card
                  </button>
                  <button className="min-w-0 flex-1 inline-flex items-center justify-center gap-1 rounded-[10px] border border-primary-border bg-primary-soft text-primary px-2 py-2 text-xs font-semibold" onClick={() => addProductToDraft(p)}>
                    + Add to Quote
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 1.1 Peer Products */}
      {peerProducts && peerProducts.length > 0 && (
        <div className={cn("border-b border-border", openSection === "peer_products" && "open")}>
          <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("peer_products")}>
            <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0"><Package size={16} weight="fill" /></span>
            Peer Products
            <span className="bg-surface-2 text-[10.5px] font-extrabold py-0.5 px-[7px] rounded-full ml-auto text-muted">{peerProducts.length}</span>
            <CaretDown className="ml-auto transition-transform text-faint" size={14} />
          </button>
          <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "peer_products" && "block")}>
            <p className="text-muted text-[11.5px] leading-[1.6] py-2.5 px-3 bg-surface-2 border border-border rounded-[10px]">Browse this contact&apos;s catalog and request a quotation for any listing.</p>
            <div className="mt-2.5">
              <button className="inline-flex items-center justify-center rounded-[10px] border border-border bg-transparent text-primary px-4 py-2 text-xs font-semibold" onClick={() => {
                if (peerProducts.length > 0) onRequestQuotation(peerProducts[0]);
              }}>
                <FileText size={13} weight="fill" /> Send product card
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Create Quotation */}
      {role === "business" && (
        <div className={cn("border-b border-border", openSection === "create_quote" && "open")}>
          <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("create_quote")}>
            <span className={cn("w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0", "bg-primary-soft text-primary")}><FileText size={16} weight="fill" /></span>
            Create Quote
            <CaretDown className="ml-auto transition-transform text-faint" size={14} />
          </button>
          <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "create_quote" && "block")}>
            <p className="text-muted text-[11.5px] leading-[1.6] py-2.5 px-3 bg-surface-2 border border-border rounded-[10px]">Draft a quotation and send it directly into this chat with one tap.</p>
            <div className="mt-2.5">
              <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary px-4 py-2 text-xs font-semibold" onClick={onSendChatQuotation}>
                <FileText size={13} weight="fill" /> Send quotation in chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2.1 Create Direct Order */}
      {role === "business" && (
        <div className={cn("border-b border-border", openSection === "create_direct_order" && "open")}>
          <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("create_direct_order")}>
            <span className={cn("w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0", "bg-primary-soft text-primary")}><ShoppingCart size={16} weight="fill" /></span>
            Create Direct Order
            <CaretDown className="ml-auto transition-transform text-faint" size={14} />
          </button>
          <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "create_direct_order" && "block")}>
            <p className="text-muted text-[11.5px] leading-[1.6] py-2.5 px-3 bg-surface-2 border border-border rounded-[10px]">Place an order for this customer without a quotation — line items, discount, shipping &amp; tax.</p>
            <div className="mt-2.5">
              <button className="inline-flex items-center justify-center rounded-[10px] bg-primary text-on-primary px-4 py-2 text-xs font-semibold" onClick={handleDirectOrderSubmit} disabled={isSubmittingDirectOrder}>
                {isSubmittingDirectOrder ? "Creating..." : "Create order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Quotations */}
      <div className={cn("border-b border-border", openSection === "quotations" && "open")}>
        <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("quotations")}>
          <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0"><FileText size={16} weight="fill" /></span>
          Quotations
          <span className="bg-surface-2 text-[10.5px] font-extrabold py-0.5 px-[7px] rounded-full ml-auto text-muted">{filteredQuotations.length}</span>
          <CaretDown className="ml-auto transition-transform text-faint" size={14} />
        </button>
        <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "quotations" && "block")}>
          {filteredQuotations.map((q) => (
            <div key={q.id} className="flex items-center gap-[11px] p-[9px] border border-border rounded-xl mb-2 bg-surface" onClick={() => onViewQuotation(q)} style={{ cursor: "pointer" }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <b className="font-[family-name:var(--font-mono)] text-[12.5px]">{q.quotation_number}</b>
                <small className="text-[10.5px] text-muted">{q.status} · {formatCurrency(q.total_value)}</small>
              </div>
              <button className="inline-flex items-center justify-center rounded-[10px] bg-transparent text-primary px-4 py-2 text-xs font-semibold" style={{ height: 28 }}>View</button>
            </div>
          ))}
          {!filteredQuotations.length && (
            <p className="text-muted text-[11.5px] leading-[1.6] py-2.5 px-3 bg-surface-2 border border-border rounded-[10px]">No linked quotations.</p>
          )}
        </div>
      </div>

      {/* 4. Orders */}
      <div className={cn("border-b border-border", openSection === "orders" && "open")}>
        <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("orders")}>
          <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0"><ShoppingCart size={16} weight="fill" /></span>
          Orders
          <span className="bg-surface-2 text-[10.5px] font-extrabold py-0.5 px-[7px] rounded-full ml-auto text-muted">{filteredOrders.length}</span>
          <CaretDown className="ml-auto transition-transform text-faint" size={14} />
        </button>
        <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "orders" && "block")}>
          {filteredOrders.map((o) => (
            <div key={o.id} className="flex items-center gap-[11px] p-[9px] border border-border rounded-xl mb-2 bg-surface" onClick={() => onViewOrder(o)} style={{ cursor: "pointer" }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <b className="font-[family-name:var(--font-mono)] text-[12.5px]">{o.order_id}</b>
                <small className="text-[10.5px] text-muted">{o.status}</small>
              </div>
              <button className="inline-flex items-center justify-center rounded-[10px] bg-transparent text-primary px-4 py-2 text-xs font-semibold" style={{ height: 28 }}>View</button>
            </div>
          ))}
          {!filteredOrders.length && (
            <p className="text-muted text-[11.5px] leading-[1.6] py-2.5 px-3 bg-surface-2 border border-border rounded-[10px]">No linked orders.</p>
          )}
        </div>
      </div>

      {/* 5. Invoices */}
      <div className={cn("border-b border-border", openSection === "invoices" && "open")}>
        <button className="flex items-center gap-2.5 w-full py-3 px-[18px] text-[12.5px] font-bold text-text-2 text-left cursor-pointer transition-colors hover:bg-surface-2" onClick={() => toggleSection("invoices")}>
          <span className="w-8 h-8 rounded-[9px] bg-surface-2 flex items-center justify-center shrink-0"><Receipt size={16} weight="fill" /></span>
          Invoices
          <span className="bg-surface-2 text-[10.5px] font-extrabold py-0.5 px-[7px] rounded-full ml-auto text-muted">{filteredInvoices.length}</span>
          <CaretDown className="ml-auto transition-transform text-faint" size={14} />
        </button>
        <div className={cn("px-[18px] pb-3.5 pt-0.5 hidden", openSection === "invoices" && "block")}>
          {filteredInvoices.map((inv) => (
            <div key={inv.id} className="flex items-center gap-[11px] p-[9px] border border-border rounded-xl mb-2 bg-surface" onClick={() => onViewInvoice(inv)} style={{ cursor: "pointer" }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <b className="font-[family-name:var(--font-mono)] text-[12.5px]">{inv.invoice_number}</b>
                <small className="text-[10.5px] text-muted">{inv.payment_status} · {formatCurrency(inv.grand_total)}</small>
              </div>
              <button className="inline-flex items-center justify-center rounded-[10px] bg-transparent text-primary px-4 py-2 text-xs font-semibold" style={{ height: 28 }}>View</button>
            </div>
          ))}
          {!filteredInvoices.length && (
            <p className="text-muted text-[11.5px] leading-[1.6] py-2.5 px-3 bg-surface-2 border border-border rounded-[10px]">No linked invoices.</p>
          )}
        </div>
      </div>
    </>
  );
}
