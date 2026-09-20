"use client";

import React, { useMemo, useState } from "react";
import { CaretDown, Check, MagnifyingGlass, Minus, Package, Plus, Trash, Tag } from "@/components/hero-icons";
import { FieldError } from "@/components/ui/field-error";
import { Modal } from "@/components/ui/modal";
import { apiUrl } from "@/lib/api";
import { formatCurrency } from "@/lib/helpers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Product, QuoteLine } from "@/types";

const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";

function lineImgUrl(url?: string | null): string {
  if (!url) return "";
  if (/^https?:\/\//.test(url)) return url;
  return apiUrl(url.startsWith("/") ? url : `/${url}`);
}

function Thumb({
  product,
  size = "md",
}: {
  product?: Product;
  size?: "sm" | "md";
}) {
  const box = size === "sm" ? "w-[28px] h-[28px] rounded-[9px]" : "w-10 h-10 rounded-[11px] border";
  const icon = size === "sm" ? 14 : 16;
  return product?.image_url ? (
    <img
      src={lineImgUrl(product.image_url)}
      alt=""
      className={cn(box, "object-cover shrink-0 bg-surface-2 border-[0.5px] border-border/60")}
    />
  ) : (
    <div
      className={cn(
        box,
        "flex items-center justify-center shrink-0 border text-faint",
        product ? "bg-surface-2 border-border/70" : "bg-surface-2/50 border-dashed border-border-strong"
      )}
    >
      <Tag size={icon} weight="duotone" />
    </div>
  );
}

// Searchable single-select product picker — used on mobile (< md) where an
// anchored dropdown under the row is bad UX and dies past a handful of items.
// Mirrors the chat product picker's Modal + row style so it stays on-system.
function ProductPickerModal({
  open,
  onClose,
  products,
  selectedProduct,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  products: Product[];
  selectedProduct?: Product;
  onSelect: (id: string | number) => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products],
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = cat === "all" || p.category === cat;
      const matchQ =
        !query ||
        p.name.toLowerCase().includes(query) ||
        (p.sku_code || "").toLowerCase().includes(query) ||
        (p.product_id || "").toLowerCase().includes(query) ||
        (p.category || "").toLowerCase().includes(query);
      return matchCat && matchQ;
    });
  }, [products, q, cat]);

  const pick = (id: string | number) => {
    onSelect(id);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Select product"
      description={`${products.length} in catalog`}
      className="max-w-[480px]"
    >
      <div className="relative mb-[12px]">
        <MagnifyingGlass
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search products…"
          aria-label="Search products"
          className="w-full h-[42px] pl-[38px] pr-4 rounded-[var(--radius-ctrl)] border border-border-strong bg-surface text-[13px] text-text placeholder:text-faint placeholder:opacity-60 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {categories.length > 0 && (
        <div className="flex items-center gap-[6px] overflow-x-auto pb-[12px] -mx-[2px] px-[2px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {["all", ...categories].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={cn(
                "shrink-0 h-[30px] px-[12px] rounded-full text-[11.5px] font-bold transition-colors cursor-pointer border",
                cat === c
                  ? "bg-primary text-white border-primary"
                  : "bg-surface text-muted border-border hover:bg-surface-2 hover:text-text"
              )}
            >
              {c === "all" ? "All" : c}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-[8px] overflow-y-auto pr-[2px] max-h-[380px]">
        {products.length === 0 ? (
          <div className="text-center py-[48px] text-[12.5px] text-muted">
            No products in your catalog yet.
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-[42px] text-[12px] text-muted">
            No products match &ldquo;{q}&rdquo;
          </div>
        ) : (
          filtered.map((p) => {
            const isSelected = selectedProduct?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => pick(p.id)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-[12px] border px-[10px] py-[9px] text-left cursor-pointer transition-colors animate-fade",
                  isSelected
                    ? "border-primary-border bg-primary-soft"
                    : "border-border bg-surface hover:bg-surface-2"
                )}
              >
                <span className="w-[40px] h-[40px] rounded-[10px] bg-surface-2 border border-border overflow-hidden flex items-center justify-center shrink-0">
                  {p.image_url ? (
                    <img
                      src={lineImgUrl(p.image_url)}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package size={18} weight="duotone" className="text-faint" />
                  )}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-bold text-text truncate">{p.name}</span>
                  <span className="flex items-center gap-1.5 mt-[3px] min-w-0">
                    {p.category && (
                      <span className="text-[10px] font-semibold text-primary bg-primary-soft rounded-full px-[7px] py-[1px] max-w-[110px] truncate">
                        {p.category}
                      </span>
                    )}
                    <span className="text-[10.5px] text-faint font-[family-name:var(--font-mono)] truncate">
                      {p.sku_code || p.product_id}
                    </span>
                  </span>
                </span>
                <span className="font-[family-name:var(--font-mono)] text-[12.5px] font-bold text-text shrink-0">
                  {formatCurrency(p.unit_price, p.currency)}
                </span>
                <span
                  className={cn(
                    "w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                    isSelected ? "bg-primary border-primary text-white" : "border-border-strong text-transparent"
                  )}
                >
                  <Check size={12} weight="bold" />
                </span>
              </button>
            );
          })
        )}
      </div>
    </Modal>
  );
}

function ProductControl({
  product,
  products,
  onSelect,
}: {
  product?: Product;
  products: Product[];
  onSelect: (id: string | number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Mobile: full picker sheet (search + categories) instead of an anchored dropdown */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            "w-full h-9 flex items-center justify-between gap-2 rounded-[10px] border px-3 text-[12.5px] font-semibold outline-none transition-colors cursor-pointer",
            "border-border-strong bg-surface text-text",
            !product && "text-faint font-medium",
            "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          )}
        >
          <span className="truncate">{product ? product.name : "Select a product…"}</span>
          <CaretDown size={14} className="shrink-0 text-muted" />
        </button>
        <ProductPickerModal
          open={open}
          onClose={() => setOpen(false)}
          products={products}
          selectedProduct={product}
          onSelect={onSelect}
        />
      </div>

      {/* Desktop: anchored dropdown, thumbnail + mono price per item */}
      <div className="hidden md:block">
        <Select
          value={product ? String(product.id) : ""}
          onValueChange={(v: string | null) => onSelect(v ?? "")}
        >
          <SelectTrigger className="w-full h-9 rounded-[10px] px-3 text-[12.5px] font-semibold">
            <SelectValue placeholder="Select a product…" />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger align="start">
            {products.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                <span className="w-[22px] h-[22px] rounded-[7px] overflow-hidden flex items-center justify-center bg-surface-2 shrink-0">
                  {p.image_url ? (
                    <img src={lineImgUrl(p.image_url)} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Package size={12} weight="duotone" className="text-faint" />
                  )}
                </span>
                <span className="truncate">{p.name}</span>
                {/* separator keeps the trigger label readable via textOfChildren */}
                <span aria-hidden> — </span>
                <span className="font-[family-name:var(--font-mono)] text-[11.5px] font-bold tabular-nums shrink-0">
                  {formatCurrency(p.unit_price, p.currency)}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}

// Flat invoice list: rows separated by hairlines, no card shells. The only
// boxes are the two interactive controls (product select, qty stepper), so a
// single line item reads as one calm line rather than a nested-box sandwich.
export default function LineItemsField({
  lines,
  activeProducts,
  onAdd,
  onUpdate,
  onRemove,
  error,
  emptyHint = "Add products from your catalog to build the quote.",
}: {
  lines: QuoteLine[];
  activeProducts: Product[];
  onAdd: () => void;
  onUpdate: (idx: number, patch: Partial<QuoteLine>) => void;
  onRemove: (idx: number) => void;
  error?: string;
  emptyHint?: string;
}) {
  return (
    <div className="flex flex-col">
      {lines.map((line, idx) => {
        const product = activeProducts.find((p) => String(p.id) === String(line.productId));
        const qty = line.quantity || 1;
        const amount = product ? formatCurrency(product.unit_price * qty, product.currency) : "—";
        return (
          <div key={idx} className="line-in group py-[13px] first:pt-0 last:pb-1 border-b border-border/70 last:border-b-0">
            {/* identity: thumb + product control (+ trash on mobile) */}
            <div className="flex items-center gap-2.5 min-w-0">
              <Thumb product={product} />
              <div className="min-w-0 flex-1">
                <ProductControl
                  product={product}
                  products={activeProducts}
                  onSelect={(id) => onUpdate(idx, { productId: String(id) })}
                />
              </div>
              <button
                type="button"
                className="md:hidden w-8 h-8 shrink-0 inline-flex items-center justify-center rounded-[9px] text-faint cursor-pointer transition-colors duration-300 active:scale-[0.94] hover:bg-danger-soft hover:text-danger"
                onClick={() => onRemove(idx)}
                aria-label="Remove item"
              >
                <Trash size={14} weight="bold" />
              </button>
            </div>

            {/* detail line: meta + stepper + amount (all aligned under the info column) */}
            <div className="mt-[7px] flex items-center gap-3 pl-[50px]">
              <div className="min-w-0 flex-1 md:flex-none md:min-w-0 text-[10.5px] text-faint font-[family-name:var(--font-mono)] tabular-nums truncate">
                {product ? (
                  <>
                    {product.sku_code || product.product_id}
                    <span aria-hidden className="mx-1.5 text-border-strong">•</span>
                    {formatCurrency(product.unit_price, product.currency)}/ea
                  </>
                ) : (
                  "No product selected"
                )}
              </div>
              <div className="inline-flex items-center rounded-[10px] border border-border-strong bg-surface h-[30px] shrink-0 overflow-hidden">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => onUpdate(idx, { quantity: Math.max(1, qty - 1) })}
                  className="w-[28px] h-full flex items-center justify-center border-0 bg-transparent text-muted cursor-pointer transition-colors duration-300 active:scale-95 hover:bg-surface-2 hover:text-text"
                >
                  <Minus size={11} weight="bold" />
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Quantity"
                  className="w-10 h-full text-center text-[12.5px] border-none outline-none font-bold font-[family-name:var(--font-mono)] bg-transparent tabular-nums"
                  value={line.quantity || ""}
                  onChange={(e) => {
                    if (/^\d*$/.test(e.target.value) || e.target.value === "")
                      onUpdate(idx, { quantity: Math.max(1, Number(e.target.value) || 1) });
                  }}
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => onUpdate(idx, { quantity: qty + 1 })}
                  className="w-[28px] h-full flex items-center justify-center border-0 bg-transparent text-muted cursor-pointer transition-colors duration-300 active:scale-95 hover:bg-surface-2 hover:text-text"
                >
                  <Plus size={11} weight="bold" />
                </button>
              </div>
              <div
                className={cn(
                  "font-[family-name:var(--font-mono)] text-[13.5px] font-bold tabular-nums text-right min-w-[64px] text-text",
                  !product && "text-faint"
                )}
              >
                {amount}
              </div>
              <button
                type="button"
                className="hidden md:inline-flex w-7 h-7 shrink-0 items-center justify-center rounded-[8px] text-faint cursor-pointer opacity-0 group-hover:opacity-100 transition-all duration-300 active:scale-[0.94] hover:bg-danger-soft hover:text-danger focus-visible:opacity-100"
                onClick={() => onRemove(idx)}
                aria-label="Remove item"
              >
                <Trash size={13} weight="bold" />
              </button>
            </div>
          </div>
        );
      })}

      {lines.length > 0 && (
        <button
          type="button"
          onClick={onAdd}
          className={cn(
            "line-in mt-2 w-full h-11 inline-flex items-center justify-center gap-2 rounded-[10px] border border-dashed border-border-strong bg-surface/40 text-[12.5px] font-semibold text-muted cursor-pointer transition-colors duration-300 active:scale-[0.99] hover:text-text hover:bg-surface",
            EASE
          )}
        >
          <Plus size={13} weight="bold" /> Add another item
        </button>
      )}

      {lines.length === 0 && (
        <div className="flex flex-col items-center text-center px-6 py-9 rounded-[16px] border border-dashed border-border-strong bg-surface/40">
          <div className="w-12 h-12 rounded-[14px] bg-surface-2 flex items-center justify-center text-faint mb-3">
            <Tag size={20} weight="duotone" />
          </div>
          <p className="text-[13px] font-bold text-text">Start with your first product</p>
          <p className="text-[11.5px] text-faint mt-1 max-w-[240px] leading-relaxed">{emptyHint}</p>
          <button
            type="button"
            onClick={onAdd}
            className="mt-5 inline-flex items-center gap-1.5 h-[38px] px-[18px] rounded-[10px] bg-surface border border-border-strong text-[12px] font-bold text-text cursor-pointer transition-colors duration-300 active:scale-[0.98] hover:bg-surface-2"
          >
            <Plus size={13} weight="bold" /> Add a product
          </button>
        </div>
      )}

      {error ? (
        <FieldError error={error} />
      ) : null}
    </div>
  );
}