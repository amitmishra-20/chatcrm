"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  Package,
  Receipt,
  Warning,
  MinusCircle,
  PencilSimple,
  Trash,
  Upload,
  Plus,
  Eye,
  EyeSlash,
  ClockCounterClockwise,
  Minus,
  ImageSquare,
  X,
  FileCsv,
  CheckCircle,
  CaretRight,
} from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { ListToolbar } from "@/components/ui/list-toolbar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthContext } from "@/contexts/AuthContext";
import { useDataContext } from "@/contexts/DataContext";
import { useProductsContext } from "@/contexts/ProductsContext";
import { formatCurrency, convertToDisplay, getCurrencySymbol, statusTone, notifySuccess, notifyError } from "@/lib/helpers";
import { apiUrl } from "@/lib/api";
import type { Product, StockAdjustmentLog, ProductForm, ChatCardProduct } from "@/types";
import { productSchema, stockAdjustSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { usePresence } from "@/hooks/usePresence";
import { FieldError } from "@/components/ui/field-error";

const GRADIENTS = [
  ["#9CC46A", "#6D9C3B"],
  ["#D9A066", "#B97A3F"],
  ["#E7B84B", "#C99A2E"],
  ["#7FBFD9", "#4E93B9"],
  ["#C9B17F", "#A58A52"],
  ["#B8A66F", "#95804A"],
  ["#D9806E", "#B95A48"],
  ["#8AC6A8", "#5FA882"],
  ["#B488D9", "#9060C0"],
  ["#7BA7FF", "#4A7AD9"],
];

function hashName(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = ((h << 5) - h + name.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function getGradient(name: string): string {
  const g = GRADIENTS[hashName(name) % GRADIENTS.length];
  return `linear-gradient(135deg, ${g[0]}, ${g[1]})`;
}

function productStockInfo(p?: Product | null): { variant: "success" | "warning" | "danger"; label: string } {
  if (!p) return { variant: "success", label: "In stock" };
  if (p.available_quantity <= 0) return { variant: "danger", label: "Out of stock" };
  if (p.available_quantity <= (p.low_stock_threshold || 5)) return { variant: "warning", label: "Low stock" };
  return { variant: "success", label: "In stock" };
}

function FormSection({
  step,
  title,
  hint,
  children,
}: {
  step: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn(step !== "01" && "border-t border-border/70 mt-[26px] pt-[22px]")}>
      <div className="flex items-baseline justify-between gap-3 mb-[14px]">
        <h3 className="flex items-center gap-2.5 text-[13.5px] font-bold font-[family-name:var(--font-head)] text-text">
          <span className="font-[family-name:var(--font-mono)] text-[10px] font-bold tracking-[0.08em] text-faint">{step}</span>
          {title}
        </h3>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

export default function ProductsTab() {
  const { role, token, currentUser } = useAuthContext();
  const { authedLoad } = useDataContext();
  const {
    deleteProduct,
    editingProduct,
    filteredProducts,
    pagedProducts,
    productCategories,
    productCategoryFilter,
    productForm,
    productImageFile,
    productPage,
    productPageCount,
    productPageSize,
    productSearchText,
    productStatusFilter,
    productStockFilter,
    products,
    requestQuotationForProduct,
    saveProduct,
    setProductCategoryFilter,
    setProductForm,
    setProductImageFile,
    setProductPage,
    setProductSearchText,
    setProductStatusFilter,
    setProductStockFilter,
    showAddProductForm,
    startEditProduct,
    toggleAddProductForm,
    updateProductStatus,
    uploadingProductImage,
  } = useProductsContext();
  const { mounted: productFormMounted, closing: productFormClosing } = usePresence(showAddProductForm);
  const productValidation = useFormValidation(productSchema);
  const stockValidation = useFormValidation(stockAdjustSchema);
  const { clearErrors: clearProductErrors } = productValidation;
  const { clearErrors: clearStockErrors } = stockValidation;

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [showAddForm, setShowAddForm] = useState(true);

  const [kpis, setKpis] = useState<{
    total_products: number;
    total_valuation: number;
    low_stock_count: number;
    out_of_stock_count: number;
  } | null>(null);

  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustType, setAdjustType] = useState<string>("restock");
  const [adjustReason, setAdjustReason] = useState<string>("");
  const [submittingAdjustment, setSubmittingAdjustment] = useState(false);

  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [stockLogs, setStockLogs] = useState<StockAdjustmentLog[]>([]);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadKpis = useCallback(async () => {
    if (!token || role !== "business") return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/inventory/kpis`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setKpis(data);
      }
    } catch (e) {
      console.error("Failed to load inventory KPIs", e);
    }
  }, [token, role]);

  useEffect(() => {
    loadKpis();
  }, [loadKpis, products]);

  const stockCounts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    for (const p of products) {
      const threshold = p.low_stock_threshold || 5;
      if (p.available_quantity <= 0) outOfStock++;
      else if (p.available_quantity <= threshold) lowStock++;
      else inStock++;
    }
    return { total: products.length, inStock, lowStock, outOfStock };
  }, [products]);

  const handleCsvUpload = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!csvFile) return;
    setUploadingCsv(true);
    const formData = new FormData();
    formData.append("file", csvFile);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/bulk-upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Upload failed");
      }
      notifySuccess("Products imported successfully!");
      setCsvFile(null);
      authedLoad();
      loadKpis();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "CSV upload failed");
    } finally {
      setUploadingCsv(false);
    }
  };

  const handleQuickAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct || !token) return;
    const ok = stockValidation.validate({ quantity: Number(adjustQty) || 0, adjustment_type: adjustType, reason: adjustReason || "" });
    if (!ok) return;
    setSubmittingAdjustment(true);
    try {
      const isNegative = adjustType === "damaged" || adjustType === "sold" || (adjustType === "audit_correction" && adjustQty < 0);
      const finalQty = isNegative ? -Math.abs(adjustQty) : Math.abs(adjustQty);
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/${adjustingProduct.id}/stock-adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ quantity_changed: finalQty, adjustment_type: adjustType, reason: adjustReason.trim() || undefined }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || "Stock adjustment failed");
      }
      notifySuccess("Stock updated successfully!");
      setAdjustingProduct(null);
      setAdjustQty(1);
      setAdjustReason("");
      authedLoad();
      loadKpis();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Failed to adjust stock");
    } finally {
      setSubmittingAdjustment(false);
    }
  };

  const loadStockLogs = async (product: Product) => {
    setHistoryProduct(product);
    setLoadingLogs(true);
    setStockLogs([]);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/${product.id}/stock-logs`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setStockLogs(data);
      }
    } catch (e) {
      console.error("Failed to load stock logs", e);
    } finally {
      setLoadingLogs(false);
    }
  };

  const resetFilters = () => {
    setProductSearchText("");
    setProductCategoryFilter("all");
    setProductStatusFilter("all");
    setProductStockFilter("all");
    setProductPage(1);
  };

  const unitPrice = Number(productForm.unit_price) || 0;
  const taxPct = Number(productForm.tax_percentage) || 0;
  const onHand = Number(productForm.available_quantity) || 0;
  const priceInclTax = unitPrice * (1 + taxPct / 100);
  const estStockValue = onHand * priceInclTax;

  // Products are entered/stored in the business's own currency (set at creation),
  // not the display currency — so convert per product before showing totals.
  const productCurrency = editingProduct?.currency || currentUser?.currency || "INR";
  const productCurrencySymbol = getCurrencySymbol(productCurrency);

  // Reactive catalog valuation in the display currency: recomputes on render,
  // so it live-updates when the currency dropdown changes (backend kpis are cached).
  const catalogValue = products
    .filter((p) => p.status === "active")
    .reduce((sum, p) => sum + convertToDisplay(Number(p.available_quantity || 0) * Number(p.unit_price || 0), p.currency), 0);

  return (
    <div className="flex flex-col gap-5">
      {/* ── KPI Grid ── */}
      {role === "business" && kpis && (
        <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-lg:grid-cols-2 [&>div]:max-sm:p-4 max-sm:gap-3">
          <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden max-md:text-[26px]"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
            <div className="flex items-center justify-between">
              <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success">
                <Package size={18} weight="fill" />
              </span>
            </div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Total products</div>
            <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{kpis.total_products}</div>
            </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">across {productCategories.length} categories</p>
          </div>

          <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden max-md:text-[26px]"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
            <div className="flex items-center justify-between">
              <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary">
                <Receipt size={18} weight="fill" />
              </span>
            </div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Catalog value</div>
            <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{formatCurrency(catalogValue)}</div>
            </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">at retail price</p>
          </div>

          <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden max-md:text-[26px]"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
            <div className="flex items-center justify-between">
              <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning">
                <Warning size={18} weight="fill" />
              </span>
            </div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Low stock</div>
            <div className={cn("text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0", kpis.low_stock_count > 0 && "text-warning")}>
              {kpis.low_stock_count}
            </div>
            </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">reorder soon</p>
          </div>

          <div className="p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden max-md:text-[26px]"><div className="max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:items-center max-sm:gap-x-3 max-sm:gap-y-1">
            <div className="flex items-center justify-between">
              <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-danger-soft text-danger">
                <MinusCircle size={18} weight="fill" />
              </span>
            </div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted mt-[18px] max-sm:mt-0 max-sm:text-right">Out of stock</div>
            <div className={cn("text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0", kpis.out_of_stock_count > 0 && "text-danger")}>
              {kpis.out_of_stock_count}
            </div>
            </div><p className="text-muted text-[12.5px] mt-1.5 max-sm:text-[11.5px] max-sm:mt-1">needs restock</p>
          </div>
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      {productFormMounted && role === "business" && createPortal(
        <div className={cn("fixed inset-0 z-[500] flex p-5 items-center justify-center bg-[rgba(20,22,27,0.5)] max-sm:items-end max-sm:p-0", productFormClosing ? "animate-fade-out" : "animate-fade")} onClick={(e) => { if (e.target === e.currentTarget) { setShowAddForm(true); toggleAddProductForm(); clearProductErrors(); } }}>
          <div className={cn("h-[82vh] max-h-[760px] flex flex-col w-full min-w-0 max-w-[920px] bg-surface border border-border rounded-[18px] shadow-lg overflow-hidden max-sm:h-[92svh] max-sm:max-h-none max-sm:rounded-b-none max-sm:rounded-t-[22px]", productFormClosing ? "animate-slide-up-out" : "animate-slide-up")}>
            <div className="flex items-center justify-between gap-4 py-[18px] px-[24px] border-b border-border">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <b className="text-[15px] font-bold font-[family-name:var(--font-head)] tracking-[-0.01em]">{editingProduct ? "Edit product" : "Add a new product"}</b>
                  {!editingProduct && (
                    <div className="flex items-center gap-[6px] bg-surface-2 border border-border rounded-[11px] p-[3px] flex-1">
                      <button className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", showAddForm ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setShowAddForm(true)}>Add manually</button>
                      <button className={cn("flex-1 h-[32px] px-4 rounded-[8px] text-[12px] font-bold border-none bg-transparent cursor-pointer transition-colors", !showAddForm ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text")} onClick={() => setShowAddForm(false)}>Import CSV</button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted mt-[5px]">{editingProduct ? "Update the details below, then save your changes." : "Enter the essentials below — you can add a photo and more detail any time."}</p>
              </div>
              <button className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => { setShowAddForm(true); toggleAddProductForm(); clearProductErrors(); }}>
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain flex-1 min-h-0">
              {showAddForm ? (
                <form onSubmit={(e) => { e.preventDefault(); const ok = productValidation.validate({ name: productForm.name, product_id: productForm.product_id, category: productForm.category, subcategory: productForm.subcategory || "", variants: productForm.variants || "", description: productForm.description, sku_code: productForm.sku_code, barcode: productForm.barcode || "", unit_price: Number(productForm.unit_price) || 0, tax_percentage: Number(productForm.tax_percentage) || 0, available_quantity: Number(productForm.available_quantity) || 0, low_stock_threshold: productForm.low_stock_threshold ? Number(productForm.low_stock_threshold) : undefined }); if (!ok) return; saveProduct(e); }} className="flex flex-col">
                  <div className="p-[24px]">
                    <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px] gap-x-[28px] gap-y-[28px]">
                      <aside className="flex flex-col gap-[18px] md:order-2">
                        <div>
                          <Label className="mb-[9px]">Product image</Label>
                          {productImageFile ? (
                            <div className="relative aspect-[4/3] rounded-[14px] overflow-hidden border border-border group">
                              <img src={URL.createObjectURL(productImageFile)} alt="Preview" className="h-full w-full object-cover" />
                              <button type="button" className="absolute top-2.5 right-2.5 w-8 h-8 inline-flex items-center justify-center rounded-full bg-[rgba(20,22,27,0.7)] text-white border-none cursor-pointer transition-transform hover:scale-105" onClick={() => setProductImageFile(null)} title="Remove image">
                                <X size={14} weight="bold" />
                              </button>
                              <div className="absolute bottom-0 inset-x-0 flex items-center justify-between gap-2 px-3.5 py-2.5 bg-gradient-to-t from-[rgba(20,22,27,0.78)] to-transparent">
                                <span className="text-[11px] font-bold text-white overflow-hidden text-ellipsis whitespace-nowrap min-w-0">{productImageFile.name}</span>
                                <span className="text-[10.5px] text-white/80 shrink-0">{(productImageFile.size / 1024).toFixed(1)} KB</span>
                              </div>
                            </div>
                          ) : (
                            <label className="flex flex-col items-center justify-center gap-2 aspect-[4/3] rounded-[14px] border-2 border-dashed border-border-strong bg-surface-2/60 cursor-pointer transition-colors duration-150 hover:border-primary hover:bg-primary-soft/50 text-center px-5">
                              <input type="file" accept="image/*" className="hidden" onChange={(e) => setProductImageFile(e.target.files?.[0] || null)} />
                              <span className="w-10 h-10 rounded-[12px] bg-surface border border-border flex items-center justify-center text-primary shadow-sm">
                                <ImageSquare size={18} weight="bold" />
                              </span>
                              <span className="text-xs font-bold text-text-2">Click to upload</span>
                              <span className="text-[11px] text-muted leading-tight">PNG, JPG or WebP · Max 5 MB</span>
                            </label>
                          )}
                        </div>

                        <div className="rounded-[14px] border border-border bg-surface-2/60 p-[16px]">
                          <div className="text-xs font-bold text-text-2 mb-[12px]">Listing summary</div>
                          <dl className="flex flex-col gap-[9px]">
                            <div className="flex items-baseline justify-between gap-3">
                              <dt className="text-[11.5px] text-muted">Price incl. tax</dt>
                              <dd className="text-[12.5px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">{formatCurrency(priceInclTax, productCurrency)}</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3">
                              <dt className="text-[11.5px] text-muted">On-hand stock</dt>
                              <dd className="text-[12.5px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">{onHand} units</dd>
                            </div>
                            <div className="flex items-baseline justify-between gap-3">
                              <dt className="text-[11.5px] text-muted">Est. stock value</dt>
                              <dd className="text-[12.5px] font-[family-name:var(--font-mono)] font-bold tabular-nums text-text">{formatCurrency(estStockValue, productCurrency)}</dd>
                            </div>
                          </dl>
                          {taxPct > 0 && (
                            <p className="text-[10.5px] text-faint mt-[10px] leading-snug">Includes {formatCurrency(priceInclTax - unitPrice, productCurrency)} tax per unit. Updated as you type.</p>
                          )}
                        </div>
                      </aside>

                      <div className="min-w-0 md:order-1">
                        <FormSection step="01" title="Product details" hint="Required*">
                          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                            <div>
                              <Label>Product Name *</Label>
                              <Input required placeholder="iPhone 15 Pro Max" value={productForm.name || ""} onChange={(e) => { setProductForm({ ...productForm, name: e.target.value }); productValidation.validateField("name", e.target.value); }} />
                              <FieldError error={productValidation.errors.name} />
                            </div>
                            <div>
                              <Label>Unique Code ID *</Label>
                              <Input required placeholder="iphone15" value={productForm.product_id || ""} onChange={(e) => { setProductForm({ ...productForm, product_id: e.target.value.trim() }); productValidation.validateField("product_id", e.target.value.trim()); }} />
                              <FieldError error={productValidation.errors.product_id} />
                            </div>
                            <div>
                              <Label>Category *</Label>
                              <Input required placeholder="Electronics" value={productForm.category || ""} onChange={(e) => { setProductForm({ ...productForm, category: e.target.value }); productValidation.validateField("category", e.target.value); }} />
                              <FieldError error={productValidation.errors.category} />
                            </div>
                            <div>
                              <Label>Subcategory</Label>
                              <Input placeholder="Smartphones" value={productForm.subcategory || ""} onChange={(e) => { setProductForm({ ...productForm, subcategory: e.target.value }); productValidation.validateField("subcategory", e.target.value); }} />
                              <FieldError error={productValidation.errors.subcategory} />
                            </div>
                            <div className="col-span-2">
                              <Label>Variant / Size / Color</Label>
                              <Input placeholder="e.g. 256GB / Midnight Black" value={productForm.variants || ""} onChange={(e) => { setProductForm({ ...productForm, variants: e.target.value }); productValidation.validateField("variants", e.target.value); }} />
                              <FieldError error={productValidation.errors.variants} />
                            </div>
                            <div className="col-span-2">
                              <Label>Description *</Label>
                              <Textarea
                                className="min-h-[92px]"
                                required
                                placeholder="Write a short product description"
                                rows={3}
                                value={productForm.description || ""}
                                onChange={(e) => { setProductForm({ ...productForm, description: e.target.value }); productValidation.validateField("description", e.target.value); }}
                              />
                              <FieldError error={productValidation.errors.description} />
                            </div>
                          </div>
                        </FormSection>

                        <FormSection step="02" title="Pricing & stock">
                          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                            <div>
                              <Label>Unit Price *</Label>
                              <div className="relative">
                                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">{productCurrencySymbol}</span>
                                <Input required type="text" inputMode="decimal" placeholder="0.00" className="pl-[30px]" value={productForm.unit_price || ""} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") { setProductForm({ ...productForm, unit_price: Number(e.target.value) || 0 }); productValidation.validateField("unit_price", Number(e.target.value) || 0); } }} />
                              </div>
                              <FieldError error={productValidation.errors.unit_price} />
                            </div>
                            <div>
                              <Label>Tax % *</Label>
                              <div className="relative">
                                <Input required type="text" inputMode="decimal" placeholder="0" className="pr-[30px]" value={productForm.tax_percentage || ""} onChange={(e) => { if (/^\d*\.?\d*$/.test(e.target.value) || e.target.value === "") { setProductForm({ ...productForm, tax_percentage: Number(e.target.value) || 0 }); productValidation.validateField("tax_percentage", Number(e.target.value) || 0); } }} />
                                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">%</span>
                              </div>
                              <FieldError error={productValidation.errors.tax_percentage} />
                            </div>
                            <div>
                              <Label>Available Quantity *</Label>
                              <Input required type="text" inputMode="numeric" placeholder="0" value={productForm.available_quantity || ""} onChange={(e) => { if (/^\d*$/.test(e.target.value) || e.target.value === "") { setProductForm({ ...productForm, available_quantity: Number(e.target.value) || 0 }); productValidation.validateField("available_quantity", Number(e.target.value) || 0); } }} />
                              <FieldError error={productValidation.errors.available_quantity} />
                            </div>
                            <div>
                              <Label>Low Stock Threshold</Label>
                              <Input type="text" inputMode="numeric" placeholder="5" value={productForm.low_stock_threshold || ""} onChange={(e) => { if (/^\d*$/.test(e.target.value) || e.target.value === "") { setProductForm({ ...productForm, low_stock_threshold: e.target.value === "" ? undefined : Number(e.target.value) }); productValidation.validateField("low_stock_threshold", e.target.value === "" ? undefined : Number(e.target.value)); } }} />
                              <FieldError error={productValidation.errors.low_stock_threshold} />
                            </div>
                          </div>
                        </FormSection>

                        <FormSection step="03" title="Identifiers" hint="Optional">
                          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                            <div>
                              <Label>SKU Reference *</Label>
                              <Input required placeholder="SKU-MOB-01" value={productForm.sku_code || ""} onChange={(e) => { setProductForm({ ...productForm, sku_code: e.target.value }); productValidation.validateField("sku_code", e.target.value); }} />
                              <FieldError error={productValidation.errors.sku_code} />
                            </div>
                            <div>
                              <Label>Barcode / EAN</Label>
                              <Input placeholder="8901234567890" value={productForm.barcode || ""} onChange={(e) => { setProductForm({ ...productForm, barcode: e.target.value }); productValidation.validateField("barcode", e.target.value); }} />
                              <FieldError error={productValidation.errors.barcode} />
                            </div>
                          </div>
                        </FormSection>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 px-[24px] pt-[18px] pb-[22px] border-t border-border">
                    <Button variant="outline" type="button" className="h-11 px-6" onClick={() => { setShowAddForm(true); toggleAddProductForm(); clearProductErrors(); }}>Cancel</Button>
                    <Button variant="default" type="submit" className="h-11 px-6" disabled={uploadingProductImage}>
                      {uploadingProductImage ? "Saving…" : editingProduct ? "Update Product" : "Save Product"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="p-[24px] space-y-[18px]">
                  <div className="flex items-start gap-3 rounded-[14px] border border-primary-border bg-primary-soft/60 p-[16px]">
                    <span className="w-9 h-9 shrink-0 rounded-[10px] bg-primary text-white flex items-center justify-center">
                      <FileCsv size={17} weight="bold" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-bold text-text">Bulk import products</div>
                      <p className="text-[12px] text-muted leading-snug mt-[3px]">
                        Upload a <b className="text-text-2">.csv</b> file and we&apos;ll create products for you in one go.
                      </p>
                    </div>
                    <Badge variant="success" className="ml-auto shrink-0">Recommended for 10+</Badge>
                  </div>

                  <div>
                    <Label className="mb-[9px]">Required columns</Label>
                    <div className="flex flex-wrap gap-[6px]">
                      {["name", "unit_price", "available_quantity"].map((col) => (
                        <span key={col} className="inline-flex items-center gap-1.5 h-[26px] px-[10px] rounded-[8px] bg-surface-2 border border-border font-[family-name:var(--font-mono)] text-[11px] font-bold text-text">
                          <CheckCircle size={12} weight="fill" className="text-success" />
                          {col}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label className="mb-[9px]">Optional columns</Label>
                    <div className="flex flex-wrap gap-[6px]">
                      {["category", "subcategory", "sku_code", "barcode", "tax_percentage", "low_stock_threshold", "description", "status", "variants"].map((col) => (
                        <span key={col} className="inline-flex items-center h-[26px] px-[10px] rounded-[8px] bg-surface-2 border border-border font-[family-name:var(--font-mono)] text-[11px] font-semibold text-muted">
                          {col}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="relative">
                    <label className="group flex flex-col items-center justify-center gap-2.5 py-[30px] px-5 border-2 border-dashed border-border-strong rounded-[14px] cursor-pointer transition-colors duration-150 bg-surface-2/50 hover:border-primary hover:bg-primary-soft/40">
                      <span className="w-11 h-11 rounded-[12px] bg-surface border border-border flex items-center justify-center text-primary shadow-sm transition-transform group-hover:scale-105">
                        <Upload size={19} weight="bold" />
                      </span>
                      {csvFile ? (
                        <>
                          <span className="text-[13px] font-bold text-text flex items-center gap-1.5">
                            <FileCsv size={15} weight="bold" className="text-primary" />
                            {csvFile.name}
                          </span>
                          <span className="flex items-center gap-2 text-muted text-[11.5px]">
                            <span>{(csvFile.size / 1024).toFixed(1)} KB</span>
                            <span className="w-[3px] h-[3px] rounded-full bg-border-strong" />
                            <span>ready to upload</span>
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[13px] font-bold text-text">Click to select a CSV file</span>
                          <span className="text-[11.5px] text-muted">Drag & drop or browse · .csv only</span>
                        </>
                      )}
                      <input type="file" accept=".csv" className="hidden" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} />
                    </label>
                  </div>

                  {csvFile && (
                    <div className="flex gap-2.5">
                      <Button variant="default" className="flex-1 h-11" onClick={handleCsvUpload} disabled={uploadingCsv}>
                        {uploadingCsv ? (
                          <>
                            <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                            Uploading…
                          </>
                        ) : (
                          <>
                            <Upload size={14} weight="bold" /> Upload {csvFile.name}
                          </>
                        )}
                      </Button>
                      <Button variant="outline" className="h-11" onClick={() => setCsvFile(null)}>Remove</Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Toolbar ── */}
      <ListToolbar
        query={productSearchText}
        onQueryChange={setProductSearchText}
        placeholder="Search products…"
        value={productStockFilter}
        onValueChange={(key) => {
          setProductStockFilter(key);
          setProductPage(1);
        }}
        filters={[
          { key: "all", label: "All", count: stockCounts.total },
          { key: "in-stock", label: "In stock", count: stockCounts.inStock },
          { key: "low-stock", label: "Low stock", count: stockCounts.lowStock },
          { key: "out-of-stock", label: "Out of stock", count: stockCounts.outOfStock },
        ]}
      />

      {/* ── Table Card ── */}
      <div className="hidden md:block overflow-hidden bg-surface border border-border rounded-[var(--radius-card)] shadow-sm">
        <div className="overflow-x-auto [-webkit-overflow-scrolling:touch]">
          <table className="w-full border-collapse min-w-max">
            <thead>
              <tr>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Product</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">SKU</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 text-left whitespace-nowrap">Category</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 whitespace-nowrap text-right">Price</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 whitespace-nowrap text-right">Stock</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 whitespace-nowrap text-right">Status</th>
                <th className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-faint pt-4 pb-2.5 px-4 whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="transition-colors [&>tr]:hover:bg-surface-2">
              {pagedProducts.map((product) => {
                const threshold = product.low_stock_threshold || 5;
                const isLowStock = product.available_quantity > 0 && product.available_quantity <= threshold;
                const isOutOfStock = product.available_quantity <= 0;
                const stockColor = isOutOfStock
                  ? "var(--danger)"
                  : isLowStock
                    ? "var(--warning)"
                    : "var(--muted)";
                const chipVariant = isOutOfStock
                  ? "danger"
                  : isLowStock
                    ? "warning"
                    : "success";
                const chipLabel = isOutOfStock
                  ? "Out of stock"
                  : isLowStock
                    ? "Low stock"
                    : "In stock";

                return (
                  <tr key={product.id}>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <div className="flex items-center gap-3">
                        <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center text-white font-extrabold text-xs shrink-0" style={{ background: getGradient(product.name) }}>
                          {product.image_url ? (
                            <img
                              src={String(product.image_url).startsWith("http") ? product.image_url : apiUrl(product.image_url)}
                              alt={product.name}
                              className="h-full w-full object-cover rounded-[11px]"
                            />
                          ) : (
                            getInitials(product.name)
                          )}
                        </span>
                        <div>
                          <div className="font-bold">{product.name}</div>
                          <div className="text-faint text-[11.5px] mt-px">
                            {product.category || "General"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border">
                      <span className="font-[family-name:var(--font-mono)] text-muted">
                        {product.sku_code || product.product_id}
                      </span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-muted">
                      {product.category || "General"}
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                      <span className="font-[family-name:var(--font-mono)] tabular-nums text-right font-bold">
                        {formatCurrency(Number(product.unit_price || 0), product.currency)}
                      </span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                      <span className={cn("font-[family-name:var(--font-mono)] tabular-nums text-right", (isLowStock || isOutOfStock) && "font-bold")} style={{ color: stockColor }}>
                        {product.available_quantity}
                      </span>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                      <Badge variant={chipVariant as "success" | "warning" | "danger"}>
                        {chipLabel}
                      </Badge>
                    </td>
                    <td className="py-[15px] px-4 text-[13px] align-middle border-t border-border text-right">
                      <div className="flex gap-1 justify-end">
                        {role === "business" ? (
                          <>
                            <button className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[9px] text-faint transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => startEditProduct(product)} title="Edit">
                              <PencilSimple size={14} weight="bold" />
                            </button>
                            <button
                              className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[9px] text-faint transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text"
                              onClick={() => updateProductStatus(product.id, product.status !== "active")}
                              title={product.status === "active" ? "Deactivate" : "Activate"}
                            >
                              {product.status === "active" ? (
                                <Eye size={14} weight="bold" className="text-success" />
                              ) : (
                                <EyeSlash size={14} weight="bold" />
                              )}
                            </button>
                            <button className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[9px] text-faint transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => loadStockLogs(product)} title="Stock History">
                              <ClockCounterClockwise size={14} weight="bold" />
                            </button>
                            <button className="w-[30px] h-[30px] inline-flex items-center justify-center rounded-[9px] text-danger transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => deleteProduct(product.id)} title="Delete">
                              <Trash size={14} weight="bold" />
                            </button>
                          </>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => requestQuotationForProduct(product)}>
                            Request Quote
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!pagedProducts.length && (
                <tr>
                  <td className="text-[13px] align-middle border-t border-border text-center py-10 px-4" colSpan={7}>
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="h-11 w-11 rounded-full bg-surface-2 flex items-center justify-center text-faint">
                        <Package size={22} weight="bold" />
                      </div>
                      {filteredProducts.length ? (
                        <>
                          <p className="font-bold text-[13px]">No matching products</p>
                          <p className="text-muted text-xs">Try adjusting your search or filters.</p>
                          <Button variant="outline" size="sm" onClick={resetFilters}>Clear filters</Button>
                        </>
                      ) : (
                        <>
                          <p className="font-bold text-[13px]">No products yet</p>
                          <p className="text-muted text-xs">Add your first product to start quoting.</p>
                          {role === "business" && (
                            <Button variant="default" size="sm" onClick={toggleAddProductForm}>
                              <Plus size={14} weight="bold" /> Add product
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Mobile Card List ── */}
      <div className="md:hidden flex flex-col gap-3">
        {pagedProducts.map((product) => {
          const threshold = product.low_stock_threshold || 5;
          const isLowStock = product.available_quantity > 0 && product.available_quantity <= threshold;
          const isOutOfStock = product.available_quantity <= 0;
          const stockColor = isOutOfStock
            ? "var(--danger)"
            : isLowStock
              ? "var(--warning)"
              : "var(--muted)";
          const chipVariant = isOutOfStock
            ? "danger"
            : isLowStock
              ? "warning"
              : "success";
          const chipLabel = isOutOfStock
            ? "Out of stock"
            : isLowStock
              ? "Low stock"
              : "In stock";
          return (
            <div key={product.id} onClick={() => setDetailProduct(product)} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm active:scale-[0.99] transition-transform">
              <div className="flex items-start gap-3">
                <span className="w-[46px] h-[46px] rounded-[12px] flex items-center justify-center text-white font-extrabold text-xs shrink-0" style={{ background: getGradient(product.name) }}>
                  {product.image_url ? (
                    <img src={String(product.image_url).startsWith("http") ? product.image_url : apiUrl(product.image_url)} alt={product.name} className="h-full w-full object-cover rounded-[12px]" />
                  ) : (
                    getInitials(product.name)
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[13.5px] truncate">{product.name}</div>
                      <div className="text-faint text-[11px] mt-px font-[family-name:var(--font-mono)]">{product.sku_code || product.product_id}</div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="font-[family-name:var(--font-mono)] tabular-nums font-bold text-[13.5px] text-right">{formatCurrency(Number(product.unit_price || 0), product.currency)}</div>
                      <div className="text-[11px] text-muted mt-px">{product.category || "General"}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: stockColor }} />
                  <span className="text-[11.5px] text-muted font-[family-name:var(--font-mono)]">{product.available_quantity} units</span>
                  <Badge variant={chipVariant}>{chipLabel}</Badge>
                </span>
                <CaretRight size={16} weight="bold" className="text-faint shrink-0" />
              </div>
            </div>
          );
        })}
        {!pagedProducts.length && (
          <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm px-5 py-10 text-center">
            <div className="flex flex-col items-center gap-2.5">
              <div className="h-11 w-11 rounded-full bg-surface-2 flex items-center justify-center text-faint">
                <Package size={22} weight="bold" />
              </div>
              {filteredProducts.length ? (
                <>
                  <p className="font-bold text-[13px]">No matching products</p>
                  <p className="text-muted text-xs">Try adjusting your search or filters.</p>
                  <Button variant="outline" size="sm" onClick={resetFilters}>Clear filters</Button>
                </>
              ) : (
                <>
                  <p className="font-bold text-[13px]">No products yet</p>
                  <p className="text-muted text-xs">Add your first product to start quoting.</p>
                  {role === "business" && (
                    <Button variant="default" size="sm" onClick={toggleAddProductForm}>
                      <Plus size={14} weight="bold" /> Add product
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Mobile Detail Sheet ── */}
      <div className="md:hidden">
        <DetailSheet
          open={!!detailProduct}
          onOpenChange={(open) => { if (!open) setDetailProduct(null); }}
          title={detailProduct?.name}
          subtitle={detailProduct ? `${detailProduct.category || "General"} · ${detailProduct.sku_code || detailProduct.product_id}` : ""}
          media={
            detailProduct && (
              <span className="h-full w-full flex items-center justify-center" style={{ background: getGradient(detailProduct.name) }}>
                {detailProduct.image_url ? (
                  <img src={String(detailProduct.image_url).startsWith("http") ? detailProduct.image_url : apiUrl(detailProduct.image_url)} alt={detailProduct.name} className="h-full w-full object-cover" />
                ) : (
                  getInitials(detailProduct.name)
                )}
              </span>
            )
          }
          priceBanner={
            detailProduct ? (
              <>
                <span className="text-[24px] font-bold font-[family-name:var(--font-mono)] tabular-nums tracking-[-0.02em]">{formatCurrency(Number(detailProduct.unit_price || 0), detailProduct.currency)}</span>
                <span className="text-muted text-[12px] font-semibold">{detailProduct.tax_percentage || 0}% GST incl.</span>
              </>
            ) : null
          }
          rows={
            detailProduct
              ? (() => {
                  const stock = productStockInfo(detailProduct);
                  return [
                    { k: "Status", v: <Badge variant={stock.variant}>{stock.label}</Badge> },
                    { k: "On hand", v: <span className="text-[12.5px] font-mono tabular-nums">{detailProduct.available_quantity} units</span> },
                    { k: "Product code", v: detailProduct.product_id },
                    { k: "SKU", v: detailProduct.sku_code || "—" },
                    { k: "Category", v: detailProduct.category || "General" },
                    { k: "Subcategory", v: detailProduct.subcategory || "—" },
                    { k: "Barcode / EAN", v: detailProduct.barcode || "—" },
                    { k: "Variant", v: detailProduct.variants || "—" },
                    { k: "Low-stock alert", v: `${detailProduct.low_stock_threshold ?? 5} units` },
                    { k: "Description", v: detailProduct.description || "No description", full: true },
                  ];
                })()
              : []
          }
          actions={
            detailProduct && (role === "business" ? (
              <>
                <Button size="full" onClick={() => { const p = detailProduct; setDetailProduct(null); startEditProduct(p); }}>
                  Edit product
                </Button>
                <Button variant="outline" className="h-11" onClick={() => { const p = detailProduct; setDetailProduct(null); loadStockLogs(p); }}>
                  Stock history
                </Button>
                <Button variant="outline" className="h-11" onClick={() => { const p = detailProduct; setDetailProduct(null); updateProductStatus(p.id, p.status !== "active"); }}>
                  {detailProduct.status === "active" ? "Deactivate" : "Activate"}
                </Button>
                <Button variant="outline" className="h-11 text-danger border-danger-soft hover:text-danger" onClick={() => { const p = detailProduct; setDetailProduct(null); deleteProduct(p.id); }}>
                  Delete product
                </Button>
              </>
            ) : (
              <Button size="full" onClick={() => { const p = detailProduct; setDetailProduct(null); requestQuotationForProduct(p); }}>
                Request quotation
              </Button>
            ))
          }
        />
      </div>

      {/* ── Pagination ── */}
      <div className="flex items-center justify-between text-[13px] text-muted">
        <span>
          Showing {(productPage - 1) * productPageSize + (pagedProducts.length ? 1 : 0)} to{" "}
          {(productPage - 1) * productPageSize + pagedProducts.length} of {filteredProducts.length} products
        </span>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setProductPage((p) => Math.max(1, p - 1))} disabled={productPage === 1}>
            Prev
          </Button>
          <span className="px-2">{productPage} / {productPageCount}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setProductPage((p) => Math.min(productPageCount, p + 1))}
            disabled={productPage === productPageCount || productPageCount === 0}
          >
            Next
          </Button>
        </div>
      </div>

      {/* ── Stock Quick-Adjust Modal ── */}
      {adjustingProduct && (
        <Dialog open onOpenChange={(open) => { if (!open) { setAdjustingProduct(null); clearStockErrors(); } }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Quick Adjust Stock</DialogTitle>
            </DialogHeader>
          <p className="-mt-2 text-xs text-muted font-semibold">
            Product: {adjustingProduct.name}
          </p>
          <form onSubmit={handleQuickAdjust} className="flex flex-col gap-4">
            <div className="flex gap-2.5">
              <div className="flex-1">
                <Label>Type</Label>
                <Select
                  value={adjustType}
                  onValueChange={(v: string | null) => { const val = v ?? "restock"; setAdjustType(val); stockValidation.validateField("adjustment_type", val); }}
                >
                  <SelectTrigger className="w-full h-10 text-[13px] font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="restock">Restock / Add Stock</SelectItem>
                    <SelectItem value="damaged">Damaged / Loss (−)</SelectItem>
                    <SelectItem value="sold">Manual Sale (−)</SelectItem>
                    <SelectItem value="returned">Customer Return (+)</SelectItem>
                    <SelectItem value="audit_correction">Audit (+/−)</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError error={stockValidation.errors.adjustment_type} />
              </div>
              <div className="flex-1">
                <Label>Quantity</Label>
                <div className="flex">
                  <button
                    type="button"
                    className="h-[34px] px-[13px] text-[12.5px] font-bold rounded-[9px] inline-flex items-center justify-center gap-2 whitespace-nowrap border border-border-strong bg-surface text-text-2 transition-[background,box-shadow,transform,border-color] cursor-pointer rounded-r-none border-r-none w-10 p-0"
                    onClick={() => setAdjustQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={12} weight="bold" />
                  </button>
                  <Input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="0"
                    className="h-[46px] rounded-none text-center w-full text-[13px]"
                    value={adjustQty || ""}
                    onChange={(e) => {
                      if (!/^\d*$/.test(e.target.value) && e.target.value !== "") return;
                      const n = e.target.value === "" ? 0 : Number(e.target.value);
                      if (n > 1000000) return;
                      setAdjustQty(n);
                      stockValidation.validateField("quantity", n);
                    }}
                  />
                  <button
                    type="button"
                    className="h-[34px] px-[13px] text-[12.5px] font-bold rounded-none rounded-r-[var(--radius-ctrl)] inline-flex items-center justify-center gap-2 whitespace-nowrap border border-border-strong bg-surface text-text-2 transition-[background,box-shadow,transform,border-color] cursor-pointer border-l-none w-10 p-0"
                    onClick={() => setAdjustQty((q) => Math.min(1000000, q + 1))}
                  >
                    <Plus size={12} weight="bold" />
                  </button>
                </div>
                <FieldError error={stockValidation.errors.quantity} />
              </div>
            </div>

            <div>
              <Label>Reason / Comment</Label>
              <Input
                placeholder="e.g. Received shipment from warehouse"
                value={adjustReason}
                onChange={(e) => { setAdjustReason(e.target.value); stockValidation.validateField("reason", e.target.value); }}
              />
              <FieldError error={stockValidation.errors.reason} />
            </div>

            <div className="p-3 bg-surface-2 border border-border rounded-[var(--radius-ctrl)] flex justify-between text-xs">
              <span className="text-muted">Current:</span>
              <span className="font-bold">{adjustingProduct.available_quantity}</span>
              <span className="text-faint">→</span>
              <span className="text-muted">Expected:</span>
              <span className="font-bold text-primary">
                {adjustType === "damaged" || adjustType === "sold"
                  ? Math.max(0, adjustingProduct.available_quantity - adjustQty)
                  : adjustingProduct.available_quantity + adjustQty}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => { setAdjustingProduct(null); clearStockErrors(); }}>
                Cancel
              </Button>
              <Button type="submit" variant="default" size="sm" disabled={submittingAdjustment}>
                {submittingAdjustment ? "Saving…" : "Save Adjustment"}
              </Button>
            </div>
          </form>
          </DialogContent>
        </Dialog>
      )}

      {/* ── Stock History Drawer ── */}
      {historyProduct && (
        <Sheet open onOpenChange={(open) => { if (!open) setHistoryProduct(null); }}>
          <SheetContent side="right" className="sm:max-w-xl gap-0">
            <SheetHeader className="border-b border-border">
              <SheetTitle>Stock Transaction History</SheetTitle>
            </SheetHeader>
          <p className="-mt-2 mb-3 px-4 text-xs text-muted font-semibold">
            Audit logs for: {historyProduct.name}
          </p>
          <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-1">
            {loadingLogs ? (
              <div className="py-8 text-center text-xs text-muted">Loading audit trail…</div>
            ) : stockLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted">No stock adjustment entries found.</div>
            ) : (
              stockLogs.map((log) => {
                const isPositive = log.quantity_changed > 0;
                const chipVariant =
                  log.adjustment_type === "restock" || log.adjustment_type === "returned"
                    ? "success"
                    : log.adjustment_type === "sold"
                      ? "outline"
                      : "warning";
                return (
                  <div
                    key={log.id}
                    className="p-3 border border-border rounded-[var(--radius-ctrl)] bg-surface-2 flex flex-col gap-1.5 text-xs"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge variant={chipVariant as "success" | "outline" | "warning"}>{log.adjustment_type.replace("_", " ")}</Badge>
                      <span className="text-muted">{new Date(log.created_at).toLocaleString()}</span>
                    </div>
                    {log.reason && <p className="text-muted font-semibold">{log.reason}</p>}
                    <p className="text-faint">Flow: {log.previous_quantity} → {log.new_quantity}</p>
                    <div className={cn("font-bold text-[13px]", isPositive ? "text-success" : "text-danger")}>
                      {isPositive ? "+" : ""}{log.quantity_changed} units
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="pt-4 border-t border-border mt-4 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setHistoryProduct(null)}>Close Panel</Button>
          </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
