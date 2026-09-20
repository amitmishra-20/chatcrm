"use client";

import React from "react";
import {
  PaperPlaneTilt,
  CheckCircle,
  Plus,
  Trash,
  X,
  ShoppingBag,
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
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";
import { formatCurrency, convertToDisplay, getCurrencySymbol } from "@/lib/helpers";
import type { QuoteLine } from "@/types";
import { quotationSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { FieldError } from "@/components/ui/field-error";

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const AVATAR_COLORS = [
  "#E2A23B", "#7BA7FF", "#B488D9", "#D9806E", "#8AC6A8",
  "#9CC46A", "#D9A066", "#E7B84B", "#7FBFD9", "#C9B17F",
];

export function getAvatarBg(name: string): string {
  return AVATAR_COLORS[hashStr(name) % AVATAR_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function QuoteSection({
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

export type CreateQuotationDialogProps = {
  mode: "page" | "chat";
  initialAction?: "quotation" | "order";
};

export default function CreateQuotationDialog({
  mode,
  initialAction = "quotation",
}: CreateQuotationDialogProps) {
  const { role } = useAuthContext();
  const { activeProducts } = useProductsContext();
  const { handleCreateDirectOrder } = useOrdersInvoicesContext();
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
    quoteTax,
    setQuoteTax,
    quoteValidity,
    setQuoteValidity,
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
    saveQuotation,
    saveChatQuotation,
  } = useQuotationsContext();
  const { errors: quoteErrors, validate: quoteValidate, validateField: quoteValidateField, clearErrors: clearQuoteErrors } = useFormValidation(quotationSchema);

  const [action, setAction] = React.useState<"quotation" | "order">(initialAction);
  React.useEffect(() => {
    if (quoteCreateOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the chat action tab each time the dialog opens
      setAction(initialAction);
    }
  }, [quoteCreateOpen, initialAction]);

  const [orderAddress, setOrderAddress] = React.useState("");

  const currencySymbol = getCurrencySymbol();

  const quoteSubtotal = quoteLines.reduce((sum, l) => {
    const p = activeProducts.find((pp) => String(pp.id) === String(l.productId));
    return sum + (p ? convertToDisplay(p.unit_price, p.currency) * (l.quantity || 1) : 0);
  }, 0);
  const quoteDiscountAmount = Number(quoteDiscount) || 0;
  const quoteShippingAmount = Number(quoteShipping) || 0;
  const quoteTaxRate = Number(quoteTax) || 0;
  const quoteTaxableAmount = Math.max(0, quoteSubtotal - quoteDiscountAmount);
  const quoteTaxAmount = (quoteTaxableAmount * quoteTaxRate) / 100;
  const quoteTotal = quoteTaxableAmount + quoteShippingAmount + quoteTaxAmount;

  const toItems = (lines: QuoteLine[]) =>
    lines
      .filter((l) => l.productId && l.quantity > 0)
      .map((l) => ({
        product_id: Number(l.productId),
        quantity: Number(l.quantity),
        unit_price:
          activeProducts.find((p) => String(p.id) === String(l.productId))?.unit_price ?? 0,
      }));

  const close = () => {
    setQuoteCreateOpen(false);
    clearQuoteErrors();
    setOrderAddress("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "page") {
      const ok = quoteValidate({
        creationMode: quoteCreationMode || "registered",
        selectedCustomer: selectedQuoteCustomer,
        extName: quoteExtName || "",
        extMobile: quoteExtMobile || "",
        lines: quoteLines.map((l) => ({ productId: l.productId || null, quantity: l.quantity || 1 })),
        discount: quoteDiscount || 0,
        shipping: quoteShipping || 0,
        tax: quoteTax || 0,
        validity: quoteValidity || "",
      });
      if (!ok) return;
      saveQuotation(e);
      setQuoteCreateOpen(false);
      return;
    }
    // chat mode
    if (action === "order") {
      const items = toItems(quoteLines);
      if (!items.length) return;
      if (!orderAddress.trim()) return;
      handleCreateDirectOrder({
        delivery_address: orderAddress.trim(),
        items,
        discount: quoteDiscount || 0,
        shipping_charges: quoteShipping || 0,
      });
      close();
      return;
    }
    saveChatQuotation(quoteLines, {
      validityDate: quoteValidity || undefined,
      discount: quoteDiscount || 0,
      shipping: quoteShipping || 0,
      tax: quoteTax || 0,
    });
    close();
  };

  if (role !== "business" || !quoteCreateOpen) return null;

  const isOrderMode = mode === "chat" && action === "order";

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent showCloseButton={false} className="sm:max-w-[860px] max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden">
        <div className="flex items-center justify-between gap-4 py-[18px] px-[24px] border-b border-border">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-[15px] font-bold font-[family-name:var(--font-head)] tracking-[-0.01em]">
                {isOrderMode ? "Create order" : "Create quotation"}
              </DialogTitle>
              {mode === "page" ? (
                <div className="flex items-center gap-[6px] bg-surface-2 border border-border rounded-[11px] p-[3px] flex-1">
                  <button type="button" className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", quoteCreationMode === "registered" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setQuoteCreationMode?.("registered")}>Registered</button>
                  <button type="button" className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", quoteCreationMode === "external" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setQuoteCreationMode?.("external")}>WhatsApp</button>
                </div>
              ) : (
                <div className="flex items-center gap-[6px] bg-surface-2 border border-border rounded-[11px] p-[3px] flex-1">
                  <button type="button" className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", action === "quotation" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setAction("quotation")}>Quotation</button>
                  <button type="button" className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", action === "order" ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setAction("order")}>Order</button>
                </div>
              )}
            </div>
            <p className="text-xs text-muted mt-[5px]">
              {mode === "page"
                ? "Pick a customer, then add items from your catalog to build the quote."
                : "Adjust items from the shared card, then share the quote or place the order."}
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
                {mode === "page" && (
                  <QuoteSection title="Customer" hint={quoteCreationMode === "registered" ? "Registered account" : "Off-platform"}>
                    {quoteCreationMode === "registered" ? (
                      <>
                        <div>
                          <Label>Search customer</Label>
                          <div className="flex gap-1.5">
                            <Input placeholder="Username or email" value={quoteCustomerQuery} onChange={(e) => setQuoteCustomerQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); searchQuotationCustomers(); } }} />
                            <Button type="button" variant="outline" className="shrink-0" onClick={searchQuotationCustomers}>Search</Button>
                          </div>
                          <FieldError error={quoteErrors.selectedCustomer} />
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
                          <Input placeholder="John Doe" value={quoteExtName || ""} onChange={(e) => { setQuoteExtName?.(e.target.value); quoteValidateField("extName", e.target.value); }} />
                          <FieldError error={quoteErrors.extName} />
                        </div>
                        <div>
                          <Label>WhatsApp Number *</Label>
                          <Input placeholder="+919876543210" value={quoteExtMobile || ""} onChange={(e) => { setQuoteExtMobile?.(e.target.value); quoteValidateField("extMobile", e.target.value); }} />
                          <FieldError error={quoteErrors.extMobile} />
                        </div>
                      </div>
                    )}
                  </QuoteSection>
                )}

                <QuoteSection title="Line items">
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
                        <p className="text-[11px] text-faint mt-0.5">Add products from your catalog to build the quote.</p>
                      </div>
                    )}
                    <FieldError error={quoteErrors.lines} />
                  </div>
                </QuoteSection>
              </div>

              {/* ── RIGHT — summary & CTA (sticky) ── */}
              <div className="min-w-0 md:sticky md:top-[24px]">
                <div className="rounded-[var(--radius-card)] border border-border bg-surface-2/60 shadow-sm p-5">
                  <div className="flex items-baseline justify-between gap-3 mb-[18px]">
                    <h3 className="text-[13.5px] font-bold font-[family-name:var(--font-head)] text-text">{isOrderMode ? "Order summary" : "Quote summary"}</h3>
                    <span className="text-[11px] text-faint tabular-nums">{quoteLines.length} item{quoteLines.length !== 1 ? "s" : ""}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-4">
                    <div>
                      <Label>Discount ({getCurrencySymbol()})</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">{currencySymbol}</span>
                        <Input type="text" inputMode="decimal" className="pl-[30px] h-10" value={quoteDiscount || ""} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") { setQuoteDiscount(Number(e.target.value) || 0); quoteValidateField("discount", Number(e.target.value) || 0); } }} />
                      </div>
                      <FieldError error={quoteErrors.discount} />
                    </div>
                    <div>
                      <Label>Shipping ({getCurrencySymbol()})</Label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">{currencySymbol}</span>
                        <Input type="text" inputMode="decimal" className="pl-[30px] h-10" value={quoteShipping || ""} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") { setQuoteShipping(Number(e.target.value) || 0); quoteValidateField("shipping", Number(e.target.value) || 0); } }} />
                      </div>
                      <FieldError error={quoteErrors.shipping} />
                    </div>
                  </div>

                  {!isOrderMode && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-1.5">
                        <Label className="mb-0">Tax / GST (%)</Label>
                        <div className="flex items-center gap-1">
                          {[0, 5, 12, 18, 28].map((rate) => (
                            <button
                              key={rate}
                              type="button"
                              onClick={() => {
                                setQuoteTax(rate);
                                quoteValidateField("tax", rate);
                              }}
                              className={cn(
                                "px-1.5 py-0.5 text-[10px] font-bold rounded border transition-colors cursor-pointer",
                                quoteTax === rate
                                  ? "bg-primary text-on-primary border-primary"
                                  : "bg-surface border-border text-muted hover:border-primary/40"
                              )}
                            >
                              {rate}%
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="relative">
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder="e.g. 18"
                          className="pr-[30px] h-10"
                          value={quoteTax || ""}
                          onChange={(e) => {
                            if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") {
                              const val = Number(e.target.value) || 0;
                              setQuoteTax(val);
                              quoteValidateField("tax", val);
                            }
                          }}
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">%</span>
                      </div>
                      <FieldError error={quoteErrors.tax} />
                    </div>
                  )}

                  {mode === "page" || action === "quotation" ? (
                    <div className="mt-4">
                      <Label>Valid until</Label>
                      <Input type="date" value={quoteValidity} onChange={(e) => { setQuoteValidity(e.target.value); quoteValidateField("validity", e.target.value); }} />
                      <FieldError error={quoteErrors.validity} />
                    </div>
                  ) : (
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
                  )}

                  <div className="mt-5 pt-[14px] border-t border-border flex flex-col gap-[10px]">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[12.5px] text-muted">Subtotal</span>
                      <span className="text-[13px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">{formatCurrency(quoteSubtotal)}</span>
                    </div>
                    {quoteDiscountAmount > 0 && (
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[12.5px] text-success">Discount</span>
                        <span className="text-[13px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-success">- {formatCurrency(quoteDiscountAmount)}</span>
                      </div>
                    )}
                    {quoteShippingAmount > 0 && (
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[12.5px] text-muted">Shipping</span>
                        <span className="text-[13px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">+ {formatCurrency(quoteShippingAmount)}</span>
                      </div>
                    )}
                    {!isOrderMode && quoteTaxRate > 0 && (
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-[12.5px] text-muted">Tax / GST ({quoteTaxRate}%)</span>
                        <span className="text-[13px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">+ {formatCurrency(quoteTaxAmount)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3 pt-[14px] border-t border-border">
                      <span className="text-[13px] font-bold text-text-2">{isOrderMode ? "Total" : "Total"}</span>
                      <span className="text-[26px] font-extrabold font-[family-name:var(--font-head)] tracking-[-0.03em] tabular-nums text-text">{formatCurrency(Math.max(0, quoteTotal))}</span>
                    </div>
                  </div>

                  <Button type="submit" className="w-full h-11 mt-[18px]">
                    {isOrderMode ? (
                      <><ShoppingBag size={15} weight="bold" /> Create order</>
                    ) : (
                      <><PaperPlaneTilt size={15} weight="bold" /> Generate quotation</>
                    )}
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