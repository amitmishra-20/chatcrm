"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { MagnifyingGlass, Package, Plus } from "@/components/hero-icons";
import { Check } from "@/components/hero-icons";
import { cn } from "@/lib/utils";
import { apiUrl } from "@/lib/api";
import type { Product } from "@/types";

export type ChatProductPickerProps = {
  open: boolean;
  onClose: () => void;
  products: Product[];
  peerProducts: Product[];
  showToggle?: boolean;
  defaultView?: "mine" | "peer";
  peerName: string;
  formatCurrency: (value: number, fromCurrency?: string) => string;
  onSend: (selected: Product[]) => void;
  onRequestQuote: (product: Product) => void;
};

const getImgUrl = (url: string | null | undefined) => {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return apiUrl(url.startsWith("/") ? url : `/${url}`);
};

export function ChatProductPicker({
  open,
  onClose,
  products,
  peerProducts,
  showToggle = false,
  defaultView = "mine",
  peerName,
  formatCurrency,
  onSend,
  onRequestQuote,
}: ChatProductPickerProps) {
  const router = useRouter();
  const [view, setView] = useState<"mine" | "peer">(
    products.length === 0 ? "peer" : defaultView,
  );
  const [searchText, setSearchText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const activeProducts = view === "peer" ? peerProducts : products;
  const isBrowse = view === "peer";

  const categories = useMemo(
    () => Array.from(new Set(activeProducts.map((p) => p.category).filter(Boolean))),
    [activeProducts],
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchesCategory =
        categoryFilter === "all" || p.category === categoryFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.product_id.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.sku_code || "").toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [activeProducts, searchText, categoryFilter]);

  const selectView = (v: "mine" | "peer") => {
    setView(v);
    setSelectedIds(new Set());
    setCategoryFilter("all");
    setSearchText("");
  };

  const toggle = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filtered.forEach((p) => next.delete(p.id));
      else filtered.forEach((p) => next.add(p.id));
      return next;
    });
  };

  const selected = products.filter((p) => selectedIds.has(p.id));

  const handleSend = () => {
    if (selected.length === 0) return;
    onSend(selected);
    onClose();
  };

  const heading = isBrowse
    ? {
        title: "Products",
        description: `${peerName}'s catalog — request a quotation`,
      }
    : {
        title: "Send Products",
        description: `Share items from your catalog with ${peerName}`,
      };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={heading.title}
      description={heading.description}
      className="max-w-[480px]"
      footer={
        isBrowse ? undefined : (
          <div className="w-full flex items-center justify-between gap-3">
            <span className="text-[12px] text-muted font-semibold">
              {selected.length > 0
                ? `${selected.length} selected`
                : "No products selected"}
            </span>
            <Button
              type="button"
              size="sm"
              disabled={selected.length === 0}
              onClick={handleSend}
            >
              <Package size={14} weight="fill" />
              Send {selected.length > 0 ? selected.length : ""} Product
              {selected.length === 1 ? "" : "s"}
            </Button>
          </div>
        )
      }
    >
      {/* My/Peer toggle (B2B only) */}
      {showToggle && (
        <div className="flex items-center gap-[6px] bg-surface-2 border border-border rounded-[11px] p-[3px] mb-[12px]">
          {(["mine", "peer"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => selectView(v)}
              className={cn(
                "flex-1 h-[32px] rounded-[8px] text-[12px] font-bold transition-colors cursor-pointer",
                view === v
                  ? "bg-surface text-text shadow-sm"
                  : "text-muted hover:text-text"
              )}
            >
              {v === "mine" ? "My Products" : `${peerName}'s Products`}
            </button>
          ))}
        </div>
      )}

{/* Search */}
      {!isBrowse && (
        <div className="relative mb-[12px]">
          <MagnifyingGlass
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
          />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search products…"
            aria-label="Search products"
            className="w-full h-[42px] pl-[38px] pr-4 rounded-[var(--radius-ctrl)] border border-border-strong bg-surface text-[13px] text-text placeholder:text-faint placeholder:opacity-60 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
        </div>
      )}

      {/* Category chips (only when categories exist) */}
      {categories.length > 0 && (
        <div className="flex items-center gap-[6px] overflow-x-auto pb-[12px] -mx-[2px] px-[2px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {["all", ...categories].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "shrink-0 h-[30px] px-[12px] rounded-full text-[11.5px] font-bold transition-colors cursor-pointer border",
                categoryFilter === cat
                  ? "bg-primary text-white border-primary"
                  : "bg-surface text-muted border-border hover:bg-surface-2 hover:text-text"
              )}
            >
              {cat === "all" ? "All" : cat}
            </button>
          ))}
        </div>
      )}

      {/* Product list */}
      {!isBrowse && activeProducts.length > 0 && filtered.length > 0 && (
        <div className="flex items-center justify-between pb-[10px] -mt-[2px]">
          <span className="text-[11px] font-bold text-muted">
            {filtered.length} product{filtered.length === 1 ? "" : "s"}
          </span>
          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex items-center gap-[6px] h-[28px] px-[10px] rounded-[8px] text-[11.5px] font-bold text-primary bg-primary-soft cursor-pointer transition-colors hover:bg-primary/16"
          >
            <Check size={12} weight="bold" />
            {allFilteredSelected ? "Clear all" : "Select all"}
          </button>
        </div>
      )}
      <div className={cn("flex flex-col gap-[8px] overflow-y-auto pr-[2px]", isBrowse ? "max-h-[440px]" : "max-h-[380px]")}>
        {activeProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-[54px]">
            <div className="w-[52px] h-[52px] rounded-[16px] bg-surface-2 flex items-center justify-center mb-3">
              <Package size={24} weight="duotone" className="text-faint" />
            </div>
            <p className="text-[13px] font-bold text-text">
              {isBrowse ? "No products available" : "No products yet"}
            </p>
            <p className="text-[11.5px] text-muted mt-1 mb-4 max-w-[240px] leading-relaxed">
              {isBrowse
                ? "This business hasn't added any products to their catalog yet."
                : "Add products to your catalog before sharing them in chat."}
            </p>
            {!isBrowse && (
              <Button variant="outline" size="sm" onClick={() => router.push("/products")}>
                <Plus size={13} weight="bold" /> Add Products
              </Button>
            )}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-[42px] text-[12px] text-muted">
            No products match &ldquo;{searchText}&rdquo;
          </div>
        ) : isBrowse ? (
          <div className="grid grid-cols-2 gap-[10px]">
            {filtered.map((p) => {
              const stock = (p.available_quantity ?? 0) > 0;
              return (
                <div
                  key={p.id}
                  className="flex flex-col rounded-[14px] border border-border bg-surface overflow-hidden animate-fade"
                >
                  <div className="h-[120px] bg-surface-2 border-b border-border flex items-center justify-center overflow-hidden">
                    {p.image_url ? (
                      <img
                        src={getImgUrl(p.image_url)}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Package size={32} weight="duotone" className="text-faint" />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col p-[12px]">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[13px] font-bold text-text leading-snug line-clamp-1">
                        {p.name}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-[9.5px] font-bold uppercase tracking-wide rounded-full px-[7px] py-[2px]",
                          p.status === "active"
                            ? "bg-success-soft text-success"
                            : "bg-surface-3 text-muted"
                        )}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-[5px] min-w-0">
                      {p.category && (
                        <span className="text-[10px] font-semibold text-primary bg-primary-soft rounded-full px-[7px] py-[1px] max-w-[120px] truncate">
                          {p.category}
                        </span>
                      )}
                      <span className="text-[10px] text-faint font-[family-name:var(--font-mono)] truncate">
                        {p.sku_code || p.product_id}
                      </span>
                    </div>
                    <div className="mt-auto pt-[10px] flex items-end justify-between gap-2">
                      <div>
                        <span className="block text-[15px] font-bold text-text font-[family-name:var(--font-mono)]">
                          {formatCurrency(p.unit_price, p.currency)}
                        </span>
                        <span
                          className={cn(
                            "block text-[10px] font-semibold mt-[2px]",
                            stock ? "text-success" : "text-danger"
                          )}
                        >
                          {stock
                            ? `In stock · ${p.available_quantity}`
                            : "Out of stock"}
                        </span>
                      </div>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => onRequestQuote(p)}
                      >
                        Get Quote
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          filtered.map((p) => {
            const isSelected = selectedIds.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggle(p.id)}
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
                      src={getImgUrl(p.image_url)}
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package size={18} weight="duotone" className="text-faint" />
                  )}
                </span>

                <span className="flex-1 min-w-0">
                  <span className="block text-[13px] font-bold text-text truncate">
                    {p.name}
                  </span>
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
                    isSelected
                      ? "bg-primary border-primary text-white"
                      : "border-border-strong text-transparent"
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