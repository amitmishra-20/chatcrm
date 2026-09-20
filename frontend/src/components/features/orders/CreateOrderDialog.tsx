"use client";

import React from "react";
import {
  CheckCircle,
  Plus,
  ShoppingBag,
  Trash,
  X,
} from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAuthContext } from "@/contexts/AuthContext";
import { useProductsContext } from "@/contexts/ProductsContext";
import { useQuotationsContext } from "@/contexts/QuotationsContext";
import { formatCurrency, convertToDisplay, getCurrencySymbol } from "@/lib/helpers";
import { getAvatarBg, getInitials } from "@/lib/avatar";

function OrderSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-border/70 pb-[22px] mb-[22px] last:border-b-0 last:pb-0 last:mb-0">
      <div className="flex items-baseline justify-between gap-3 mb-[14px]">
        <h3 className="text-[13.5px] font-bold font-[family-name:var(--font-head)] text-text">{title}</h3>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

export default function CreateOrderDialog() {
  const { role } = useAuthContext();
  const { activeProducts } = useProductsContext();
  const {
    quoteCreateOpen,
    setQuoteCreateOpen,
    quoteLines,
    setQuoteLines,
    updateLine,
    addLine,
    removeLine,
    quoteDiscount,
    setQuoteDiscount,
    quoteShipping,
    setQuoteShipping,
    quoteCreationMode,
    setQuoteCreationMode,
    selectedQuoteCustomer,
    setSelectedQuoteCustomer,
    quoteCustomerQuery,
    setQuoteCustomerQuery,
    quoteCustomerResults,
    setQuoteCustomerResults,
    searchQuotationCustomers,
    quoteExtName,
    setQuoteExtName,
    quoteExtMobile,
    setQuoteExtMobile,
    createDirectOrder,
  } = useQuotationsContext();

  const [orderAddress, setOrderAddress] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const currencySymbol = getCurrencySymbol();

  const quoteSubtotal = quoteLines.reduce((sum, l) => {
    const p = activeProducts.find((pp) => String(pp.id) === String(l.productId));
    return sum + (p ? convertToDisplay(p.unit_price, p.currency) * (l.quantity || 1) : 0);
  }, 0);
  const quoteTotal = quoteSubtotal - (quoteDiscount || 0) + (quoteShipping || 0);

  const close = () => {
    setQuoteCreateOpen(false);
    setOrderAddress("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const ok = await createDirectOrder(orderAddress);
    setSubmitting(false);
    if (ok) close();
  };

  if (role !== "business" || !quoteCreateOpen) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent showCloseButton={false} className="sm:max-w-[860px] max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden">
        <div className="flex items-center justify-between gap-4 py-[18px] px-[24px] border-b border-border">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-[15px] font-bold font-[family-name:var(--font-head)] tracking-[-0.01em]">
                Create order
              </DialogTitle>
              <div className="flex items-center gap-[6px] bg-surface-2 border border-border rounded-[11px] p-[3px] flex-1">
                <button type="button" className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", quoteCreationMode === "registered" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setQuoteCreationMode?.("registered")}>Registered</button>
                <button type="button" className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", quoteCreationMode === "external" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setQuoteCreationMode?.("external")}>WhatsApp</button>
              </div>
            </div>
            <p className="text-xs text-muted mt-[5px]">
              Pick a customer, then add items from your catalog to place the order.
            </p>
          </div>
          <button type="button" className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={close} title="Close">
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain flex-1 min-h-0">
          <form onSubmit={handleSubmit} className="flex flex-col">
            <div className="p-[24px] grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-x-[28px] gap-y-[28px] items-start">
              {/* ── LEFT — customer & line items ── */}
              <div className="min-w-0">
                <OrderSection title="Customer" hint={quoteCreationMode === "registered" ? "Registered account" : "Off-platform"}>
                  {quoteCreationMode === "registered" ? (
                    <>
                      <div>
                        <Label>Search customer</Label>
                        <div className="flex gap-1.5">
                          <Input placeholder="Username or email" value={quoteCustomerQuery} onChange={(e) => setQuoteCustomerQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); searchQuotationCustomers(); } }} />
                          <Button type="button" variant="outline" className="shrink-0" onClick={searchQuotationCustomers}>Search</Button>
                        </div>
                      </div>

                      {selectedQuoteCustomer ? (
                        <div className="flex items-center gap-2.5 mt-[12px] py-[10px] px-[12px] border border-primary-border rounded-[12px] bg-primary-soft">
                          <div className="w-[30px] h-[30px] rounded-[8px] bg-primary flex items-center justify-center text-on-primary font-extrabold text-[11px] font-[family-name:var(--font-head)]">{getInitials(selectedQuoteCustomer.full_name)}</div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold">{selectedQuoteCustomer.full_name}</div>
                            <div className="text-[11px] text-muted">{selectedQuoteCustomer.email}</div>
                          </div>
                          <CheckCircle size={16} weight="fill" className="text-primary shrink-0" />
                          <Button type="button" variant="ghost" size="icon-xs" className="text-muted" onClick={() => setSelectedQuoteCustomer(null)}><X size={12} weight="bold" /></Button>
                        </div>
                      ) : null}

                      {quoteCustomerResults.length > 0 && (
                        <div className="mt-[12px] border border-border rounded-[10px] overflow-hidden">
                          {quoteCustomerResults.map((u) => (
                            <button key={u.id} type="button" onClick={() => { setSelectedQuoteCustomer(u); setQuoteCustomerResults([]); }} className={cn("flex items-center gap-2 w-full text-left py-[9px] px-[11px] text-xs cursor-pointer bg-transparent border-none text-text border-b border-border last:border-b-0 hover:bg-surface-2 transition-colors")}>
                              <div className="w-[24px] h-[24px] rounded-[6px] flex items-center justify-center text-white font-extrabold text-[9px] shrink-0" style={{ background: getAvatarBg(u.full_name) }}>{getInitials(u.full_name)}</div>
                              <span className="font-semibold">{u.full_name}</span>
                              <span className="text-muted ml-auto">{u.email}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                      <div>
                        <Label>Customer Name *</Label>
                        <Input placeholder="John Doe" value={quoteExtName || ""} onChange={(e) => setQuoteExtName?.(e.target.value)} />
                      </div>
                      <div>
                        <Label>WhatsApp Number *</Label>
                        <Input placeholder="+919876543210" value={quoteExtMobile || ""} onChange={(e) => setQuoteExtMobile?.(e.target.value)} />
                      </div>
                    </div>
                  )}
                </OrderSection>

                <OrderSection title="Line items">
                  <div className="flex items-center justify-between gap-3 mb-[10px]">
                    <span className="text-[11px] text-faint">
                      {quoteLines.length > 0 ? `${quoteLines.length} item${quoteLines.length !== 1 ? "s" : ""} added` : "Nothing added yet"}
                    </span>
                    <Button type="button" variant="outline" size="sm" className="h-8 px-3 rounded-[8px]" onClick={() => addLine(setQuoteLines)}><Plus size={12} weight="bold" /> Add item</Button>
                  </div>

                  <div className="flex flex-col gap-[8px]">
                    {quoteLines.map((line, idx) => {
                      const lineProduct = activeProducts.find((pp) => String(pp.id) === String(line.productId));
                      return (
                        <div key={idx} className="flex items-center gap-2 rounded-[10px] border border-border bg-surface-2/40 p-[6px] pr-[4px]">
                          <div className="flex-1 min-w-0">
                          <Select
                            value={String(line.productId || "")}
                            onValueChange={(v: string | null) => updateLine(idx, { productId: v ?? "" }, setQuoteLines)}
                          >
                            <SelectTrigger className="w-full h-9 rounded-[8px] px-3 text-xs">
                              <SelectValue placeholder="Select product…" />
                            </SelectTrigger>
                            <SelectContent>
                              {activeProducts.map((p) => (
                                <SelectItem key={p.id} value={String(p.id)}>{p.name} — {formatCurrency(p.unit_price, p.currency)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                          <div className="flex items-center border border-border-strong rounded-[8px] h-9 overflow-hidden shrink-0 bg-surface">
                            <button type="button" onClick={() => updateLine(idx, { quantity: Math.max(1, (line.quantity || 1) - 1) }, setQuoteLines)} className="w-[26px] h-full flex items-center justify-center border-0 border-r border-border bg-transparent text-muted cursor-pointer text-xs font-bold">−</button>
                            <input type="text" inputMode="numeric" className="w-9 h-full text-center text-xs border-none outline-none font-bold bg-transparent" value={line.quantity || ""} onChange={(e) => { if (/^\d*$/.test(e.target.value) || e.target.value === "") updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) }, setQuoteLines); }} />
                            <button type="button" onClick={() => updateLine(idx, { quantity: (line.quantity || 1) + 1 }, setQuoteLines)} className="w-[26px] h-full flex items-center justify-center border-0 border-l border-border bg-transparent text-muted cursor-pointer text-xs font-bold">+</button>
                          </div>
                          <div className="w-[72px] text-right shrink-0">
                            <div className="text-[12px] font-bold font-[family-name:var(--font-mono)] tabular-nums truncate">{lineProduct ? formatCurrency(lineProduct.unit_price * (line.quantity || 1), lineProduct.currency) : "—"}</div>
                          </div>
                          <button type="button" className="w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-[8px] text-faint bg-transparent border-none cursor-pointer transition-colors hover:bg-danger-soft hover:text-danger" onClick={() => removeLine(idx, setQuoteLines)} title="Remove item">
                            <Trash size={13} weight="bold" />
                          </button>
                        </div>
                      );
                    })}
                    {quoteLines.length === 0 && (
                      <div className="rounded-[10px] border border-dashed border-border-strong bg-surface px-4 py-6 text-center">
                        <div className="w-[36px] h-[36px] mx-auto rounded-[10px] bg-surface-2 flex items-center justify-center text-faint mb-2"><Plus size={15} weight="bold" /></div>
                        <p className="text-xs font-bold text-text-2">No items yet</p>
                        <p className="text-[11px] text-faint mt-0.5">Add products from your catalog to build the order.</p>
                      </div>
                    )}
                  </div>
                </OrderSection>
              </div>

              {/* ── RIGHT — summary & CTA (sticky) ── */}
              <div className="min-w-0 md:sticky md:top-[24px]">
                <div className="rounded-[var(--radius-card)] border border-border bg-surface-2/60 shadow-sm p-5">
                  <div className="flex items-baseline justify-between gap-3 mb-[18px]">
                    <h3 className="text-[13.5px] font-bold font-[family-name:var(--font-head)] text-text">Order summary</h3>
                    <span className="text-[11px] text-faint tabular-nums">{quoteLines.length} item{quoteLines.length !== 1 ? "s" : ""}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                    <div>
                      <Label>Discount ({getCurrencySymbol()})</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">{currencySymbol}</span>
                        <Input type="text" inputMode="decimal" className="pl-[30px] h-10" value={quoteDiscount || ""} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") setQuoteDiscount(Number(e.target.value) || 0); }} />
                      </div>
                    </div>
                    <div>
                      <Label>Shipping ({getCurrencySymbol()})</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">{currencySymbol}</span>
                        <Input type="text" inputMode="decimal" className="pl-[30px] h-10" value={quoteShipping || ""} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") setQuoteShipping(Number(e.target.value) || 0); }} />
                      </div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Label>Delivery address *</Label>
                    <textarea
                      rows={3}
                      value={orderAddress}
                      onChange={(e) => setOrderAddress(e.target.value)}
                      placeholder="Full delivery address"
                      className="w-full rounded-[10px] border border-border-strong bg-surface px-3 py-2.5 text-xs outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                    />
                  </div>

                  <div className="mt-5 pt-[14px] border-t border-border flex flex-col gap-[10px]">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[12.5px] text-muted">Subtotal</span>
                      <span className="text-[13px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">{formatCurrency(quoteSubtotal)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-[14px] border-t border-border">
                      <span className="text-[13px] font-bold text-text-2">Total</span>
                      <span className="text-[26px] font-extrabold font-[family-name:var(--font-head)] tracking-[-0.03em] tabular-nums text-text">{formatCurrency(Math.max(0, quoteTotal))}</span>
                    </div>
                  </div>

                  <Button type="submit" disabled={submitting} className="w-full h-11 mt-[18px]">
                    <ShoppingBag size={15} weight="bold" /> {submitting ? "Creating…" : "Create order"}
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}