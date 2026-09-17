"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  FileText,
  MagnifyingGlass,
  Package,
  ShoppingCart,
} from "@/components/hero-icons";
import { cn } from "@/lib/utils";
import { useSearchContext } from "@/contexts/SearchContext";
import { usePresence } from "@/hooks/usePresence";
import { formatCurrency, statusTone } from "@/lib/helpers";
import type { SearchCategory } from "@/hooks/useSearch";
import type { ChatSearchUser, Product, Order, Invoice } from "@/types";
import { Badge as UiBadge } from "@/components/ui/badge";

const CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "users", label: "Partners" },
  { id: "products", label: "Catalog" },
  { id: "orders", label: "Orders" },
  { id: "invoices", label: "Invoices" },
];

const ROW_LIMIT = 4;

export function SearchModal({
  open,
  onClose,
  onOpenFull,
}: {
  open: boolean;
  onClose: () => void;
  onOpenFull: () => void;
}) {
  const {
    searchText,
    setSearchText,
    searchCategory,
    setSearchCategory,
    searchResult,
    runSearch,
  } = useSearchContext();
  const inputRef = useRef<HTMLInputElement>(null);
  const runSearchRef = useRef(runSearch);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    runSearchRef.current = runSearch;
  }, [runSearch]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  useEffect(() => {
    if (!open || !searchText.trim()) return;
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        await runSearchRef.current();
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => clearTimeout(t);
  }, [open, searchText]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const users = searchResult?.users || [];
  const products = searchResult?.products || [];
  const orders = searchResult?.orders || [];
  const invoices = searchResult?.invoices || [];
  const total = users.length + products.length + orders.length + invoices.length;
  const hasQuery = searchText.trim().length > 0;
  const showAll = searchCategory === "all";
  const show = (id: SearchCategory) => showAll || searchCategory === id;

  const { mounted, closing } = usePresence(open);

  if (!mounted) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 h-dvh bg-[rgba(23,26,32,0.5)] backdrop-blur-[8px] max-sm:backdrop-blur-none flex items-start justify-center pt-[13vh] pb-5 px-5 overflow-y-auto z-[500]",
        closing ? "animate-fade-out" : "animate-fade"
      )}
      onClick={onClose}
    >
      <div
        className={cn(
          "w-full max-w-[620px] bg-surface border border-border rounded-[18px] shadow-lg overflow-hidden",
          closing ? "animate-slide-down-out" : "animate-slide-down"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-[18px] py-4 border-b border-border">
          <MagnifyingGlass size={18} weight="regular" className="text-muted shrink-0" />
          <input
            ref={inputRef}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="flex-1 border-none text-[14.5px] bg-transparent outline-none text-text placeholder:text-faint"
            placeholder="Search partners, products, orders, invoices…"
            aria-label="Search workspace"
          />
          {searching && (
            <span className="text-[11px] font-bold text-muted shrink-0">Searching…</span>
          )}
          <span className="font-[family-name:var(--font-mono)] text-[10.5px] border border-border-strong border-b-2 border-b-border-strong rounded-[6px] py-0.5 px-1.5 text-muted bg-surface leading-none">
            esc
          </span>
        </div>

        <div className="flex items-center gap-1 px-[18px] pt-3 overflow-x-auto [scrollbar-width:none] shrink-0">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              className={cn(
                "text-[11.5px] font-bold px-3 py-1.5 rounded-full border-none cursor-pointer transition-colors text-muted hover:text-text",
                searchCategory === c.id && "bg-surface-2 text-text"
              )}
              onClick={() => setSearchCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {!hasQuery ? (
          <div className="py-8 px-[18px] text-center">
            <p className="text-[13px] font-bold text-text">Search your workspace</p>
            <p className="text-muted text-[12px] mt-1">
              Type an order number, product name or partner email and results appear instantly.
            </p>
          </div>
        ) : total === 0 && !searching ? (
          <div className="py-8 px-[18px] text-center">
            <p className="text-[13px] font-bold text-text">No matching records</p>
            <p className="text-muted text-[12px] mt-1">
              Double-check the spelling or try a different term.
            </p>
          </div>
        ) : (
          <div className="max-h-[52vh] overflow-y-auto px-2 py-2">
            {show("users") && users.length > 0 && (
              <div className="py-1.5">
                <p className="px-3 py-1 text-[10.5px] font-extrabold tracking-[0.13em] uppercase text-faint">
                  Partners
                </p>
                {users.slice(0, ROW_LIMIT).map((u: ChatSearchUser) => (
                  <div key={u.id} className="flex items-center gap-3 py-2 px-3 rounded-[11px]">
                    <span className="w-[32px] h-[32px] rounded-full bg-primary/10 text-primary flex items-center justify-center font-extrabold text-[11px] uppercase shrink-0">
                      {(u.first_name || "?")[0]}
                      {(u.last_name || "")[0]}
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[12.5px] truncate">
                        {u.first_name} {u.last_name}
                        {u.business_name && (
                          <span className="text-primary font-extrabold text-[11px] ml-1.5">
                            {u.business_name}
                          </span>
                        )}
                      </b>
                      <small className="text-muted text-[11px] truncate block">{u.email}</small>
                    </div>
                    <UiBadge
                      variant={u.role === "business" ? "success" : "warning"}
                      className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full shrink-0"
                    >
                      {u.role}
                    </UiBadge>
                  </div>
                ))}
                {users.length > ROW_LIMIT && (
                  <p className="px-3 py-1 text-[11px] text-faint">+{users.length - ROW_LIMIT} more</p>
                )}
              </div>
            )}

            {show("products") && products.length > 0 && (
              <div className="py-1.5">
                <p className="px-3 py-1 text-[10.5px] font-extrabold tracking-[0.13em] uppercase text-faint">
                  Inventory Products
                </p>
                {products.slice(0, ROW_LIMIT).map((p: Product) => (
                  <div key={p.id} className="flex items-center gap-3 py-2 px-3 rounded-[11px]">
                    <span className="w-[32px] h-[32px] rounded-[9px] bg-surface-2 flex items-center justify-center text-primary shrink-0">
                      <Package weight="regular" size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[12.5px] truncate">{p.name}</b>
                      <small className="text-muted text-[11px] truncate block">
                        SKU: {p.sku_code || p.product_id || "N/A"} • {p.category}
                      </small>
                    </div>
                    <span className="text-[11.5px] font-bold text-primary tabular-nums shrink-0">
                      {formatCurrency(p.unit_price, p.currency)}
                    </span>
                  </div>
                ))}
                {products.length > ROW_LIMIT && (
                  <p className="px-3 py-1 text-[11px] text-faint">+{products.length - ROW_LIMIT} more</p>
                )}
              </div>
            )}

            {show("orders") && orders.length > 0 && (
              <div className="py-1.5">
                <p className="px-3 py-1 text-[10.5px] font-extrabold tracking-[0.13em] uppercase text-faint">
                  Customer Orders
                </p>
                {orders.slice(0, ROW_LIMIT).map((o: Order) => (
                  <div key={o.id} className="flex items-center gap-3 py-2 px-3 rounded-[11px]">
                    <span className="w-[32px] h-[32px] rounded-[9px] bg-surface-2 flex items-center justify-center text-primary shrink-0">
                      <ShoppingCart weight="regular" size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[12.5px] truncate">Order {o.order_id}</b>
                      <small className="text-muted text-[11px] truncate block">
                        {o.delivery_address || "-"}
                      </small>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <UiBadge
                        variant={statusTone(o.status)}
                        className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full"
                      >
                        {o.status}
                      </UiBadge>
                      <span className="text-[11px] font-extrabold tabular-nums">
                        {formatCurrency(o.total_amount, o.currency)}
                      </span>
                    </div>
                  </div>
                ))}
                {orders.length > ROW_LIMIT && (
                  <p className="px-3 py-1 text-[11px] text-faint">+{orders.length - ROW_LIMIT} more</p>
                )}
              </div>
            )}

            {show("invoices") && invoices.length > 0 && (
              <div className="py-1.5">
                <p className="px-3 py-1 text-[10.5px] font-extrabold tracking-[0.13em] uppercase text-faint">
                  Billing Invoices
                </p>
                {invoices.slice(0, ROW_LIMIT).map((i: Invoice) => (
                  <div key={i.id} className="flex items-center gap-3 py-2 px-3 rounded-[11px]">
                    <span className="w-[32px] h-[32px] rounded-[9px] bg-surface-2 flex items-center justify-center text-primary shrink-0">
                      <FileText weight="regular" size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block text-[12.5px] truncate">Invoice {i.invoice_number}</b>
                      <small className="text-muted text-[11px] truncate block">
                        Order: {i.order_id}
                      </small>
                    </div>
                    <UiBadge
                      variant={statusTone(i.payment_status)}
                      className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full shrink-0"
                    >
                      {i.payment_status}
                    </UiBadge>
                  </div>
                ))}
                {invoices.length > ROW_LIMIT && (
                  <p className="px-3 py-1 text-[11px] text-faint">+{invoices.length - ROW_LIMIT} more</p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-4 py-[11px] px-[18px] border-t border-border text-faint text-[11px]">
          {hasQuery ? (
            <button
              onClick={onOpenFull}
              className="flex items-center gap-1.5 text-primary font-bold hover:underline cursor-pointer border-none bg-transparent p-0"
            >
              Open full results ({total}) <ArrowRight weight="regular" size={13} />
            </button>
          ) : (
            <span>Searching across your workspace</span>
          )}
          <span className="ml-auto">esc to close</span>
        </div>
      </div>
    </div>
  );
}