"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  Package,
  Receipt,
  Warning,
  MinusCircle,
  TrendUp,
  MagnifyingGlass,
  PencilSimple,
  Trash,
  Upload,
  Plus,
  Eye,
  EyeSlash,
  ClockCounterClockwise,
  Minus,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuthContext } from "@/contexts/AuthContext";
import { useDataContext } from "@/contexts/DataContext";
import { useProductsContext } from "@/contexts/ProductsContext";
import { formatCurrency, statusTone, notifySuccess, notifyError } from "@/lib/helpers";
import { apiUrl } from "@/lib/api";
import type { Product, StockAdjustmentLog, ProductForm, ChatCardProduct } from "@/types";
import { productSchema, stockAdjustSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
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

export default function ProductsTab() {
  const { role, token } = useAuthContext();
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
  const productValidation = useFormValidation(productSchema);
  const stockValidation = useFormValidation(stockAdjustSchema);
  const { clearErrors: clearProductErrors } = productValidation;
  const { clearErrors: clearStockErrors } = stockValidation;

  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);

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
            <div className="text-[26px] font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1.5 tabular-nums max-sm:text-[20px] max-sm:col-start-1 max-sm:col-span-2 max-sm:mt-0">{formatCurrency(kpis.total_valuation)}</div>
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
      {showAddProductForm && role === "business" && createPortal(
        <div className="fixed inset-0 z-[500] flex p-5 items-center justify-center bg-[rgba(20,22,27,0.5)]" onClick={(e) => { if (e.target === e.currentTarget) { setShowAddForm(false); toggleAddProductForm(); clearProductErrors(); } }}>
          <div className="h-[75vh] max-h-[700px] flex flex-col w-full min-w-0 max-w-[700px] bg-surface border border-border rounded-[18px] shadow-lg overflow-hidden">
            <div className="flex items-center justify-between py-[18px] px-[22px] border-b border-border">
              <div className="flex items-center gap-3.5">
                <b className="text-[14.5px] font-bold font-[family-name:var(--font-head)]">{editingProduct ? "Edit product" : "Add products"}</b>
                {!editingProduct && (
                  <div className="inline-flex items-center gap-0.5 bg-surface-2 border border-border rounded-full p-[3px]">
                    <button className={cn("py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", showAddForm && "bg-surface text-text shadow-sm")} onClick={() => setShowAddForm(true)}>Add manually</button>
                    <button className={cn("py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", !showAddForm && "bg-surface text-text shadow-sm")} onClick={() => setShowAddForm(false)}>Import CSV</button>
                  </div>
                )}
              </div>
              <button className="w-9 h-9 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => { setShowAddForm(false); toggleAddProductForm(); clearProductErrors(); }}>
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain flex-1 min-h-0">
              {showAddForm ? (
                <form onSubmit={(e) => { e.preventDefault(); const ok = productValidation.validate({ name: productForm.name, product_id: productForm.product_id, category: productForm.category, subcategory: productForm.subcategory || "", variants: productForm.variants || "", description: productForm.description, sku_code: productForm.sku_code, barcode: productForm.barcode || "", unit_price: Number(productForm.unit_price) || 0, tax_percentage: Number(productForm.tax_percentage) || 0, available_quantity: Number(productForm.available_quantity) || 0, low_stock_threshold: productForm.low_stock_threshold ? Number(productForm.low_stock_threshold) : undefined }); if (!ok) return; saveProduct(e); }} className="flex flex-col gap-0">
                  {/* ── Product Identity ── */}
                  <div className="bg-surface border border-border rounded-[var(--radius-card)] p-[22px]">
                    <div className="flex items-center gap-2.5 mb-5">
                      <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-primary-soft text-primary"><Package size={16} weight="fill" /></span>
                      <div>
                        <div className="text-sm font-extrabold text-text font-[family-name:var(--font-head)]">Product Identity</div>
                        <div className="text-xs text-muted mt-0.5">Basic details about the product</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <div className="mb-[18px] last:mb-0">
                        <Label>Product Name *</Label>
                        <Input required placeholder="iPhone 15 Pro Max" value={productForm.name || ""} onChange={(e) => { setProductForm({ ...productForm, name: e.target.value }); productValidation.validateField("name", e.target.value); }} />
                        <FieldError error={productValidation.errors.name} />
                      </div>
                      <div className="mb-[18px] last:mb-0">
                        <Label>Unique Code ID *</Label>
                        <Input required placeholder="iphone15" value={productForm.product_id || ""} onChange={(e) => { setProductForm({ ...productForm, product_id: e.target.value.trim() }); productValidation.validateField("product_id", e.target.value.trim()); }} />
                        <FieldError error={productValidation.errors.product_id} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <div className="mb-[18px] last:mb-0">
                        <Label>Category *</Label>
                        <Input required placeholder="Electronics" value={productForm.category || ""} onChange={(e) => { setProductForm({ ...productForm, category: e.target.value }); productValidation.validateField("category", e.target.value); }} />
                        <FieldError error={productValidation.errors.category} />
                      </div>
                      <div className="mb-[18px] last:mb-0">
                        <Label>Subcategory</Label>
                        <Input placeholder="Smartphones" value={productForm.subcategory || ""} onChange={(e) => { setProductForm({ ...productForm, subcategory: e.target.value }); productValidation.validateField("subcategory", e.target.value); }} />
                        <FieldError error={productValidation.errors.subcategory} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <div className="mb-[18px] last:mb-0">
                        <Label>Variant / Size / Color</Label>
                        <Input placeholder="e.g. 256GB / Midnight Black" value={productForm.variants || ""} onChange={(e) => { setProductForm({ ...productForm, variants: e.target.value }); productValidation.validateField("variants", e.target.value); }} />
                        <FieldError error={productValidation.errors.variants} />
                      </div>
                      <div className="mb-[18px] last:mb-0">
                        <Label>Description *</Label>
                        <Textarea
                          className="min-h-[90px]"
                          required
                          placeholder="Write a short product description"
                          rows={3}
                          value={productForm.description || ""}
                          onChange={(e) => { setProductForm({ ...productForm, description: e.target.value }); productValidation.validateField("description", e.target.value); }}
                        />
                        <FieldError error={productValidation.errors.description} />
                      </div>
                    </div>
                    {/* Compact image upload */}
                    <div className="mb-[18px] last:mb-0">
                      <Label>Product Image</Label>
                      {productImageFile ? (
                        <div className="flex items-center gap-3 p-2.5 px-3.5 border border-border rounded-[var(--radius-ctrl)] bg-surface-2">
                          <div className="h-11 w-11 rounded-[10px] overflow-hidden shrink-0 border border-border">
                            <img src={URL.createObjectURL(productImageFile)} alt="Preview" className="h-full w-full object-cover" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-text overflow-hidden text-ellipsis whitespace-nowrap">{productImageFile.name}</div>
                            <div className="text-[11px] text-muted">{(productImageFile.size / 1024).toFixed(1)} KB</div>
                          </div>
                          <button type="button" className="w-9 h-9 inline-flex items-center justify-center rounded-[9px] text-danger transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => setProductImageFile(null)}>
                            <X size={14} weight="bold" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex items-center gap-3 p-2.5 px-3.5 border border-dashed border-border-strong rounded-[var(--radius-ctrl)] bg-surface-2 cursor-pointer transition-[border-color] duration-150">
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => setProductImageFile(e.target.files?.[0] || null)} />
                          <div className="h-9 w-9 rounded-[9px] bg-primary-soft flex items-center justify-center text-primary shrink-0">
                            <Upload size={16} weight="bold" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-text">Click to upload</div>
                            <div className="text-[11px] text-muted">PNG, JPG, or WebP · Max 5 MB</div>
                          </div>
                        </label>
                      )}
                    </div>
                  </div>

                  {/* ── Identifiers ── */}
                  <div className="bg-surface border border-border rounded-[var(--radius-card)] p-[22px] mt-4">
                    <div className="flex items-center gap-2.5 mb-5">
                      <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-warning-soft text-warning"><Receipt size={16} weight="fill" /></span>
                      <div>
                        <div className="text-sm font-extrabold text-text font-[family-name:var(--font-head)]">Identifiers</div>
                        <div className="text-xs text-muted mt-0.5">SKU, barcode, and tracking codes</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <div className="mb-[18px] last:mb-0">
                        <Label>SKU Reference *</Label>
                        <Input required placeholder="SKU-MOB-01" value={productForm.sku_code || ""} onChange={(e) => { setProductForm({ ...productForm, sku_code: e.target.value }); productValidation.validateField("sku_code", e.target.value); }} />
                        <FieldError error={productValidation.errors.sku_code} />
                      </div>
                      <div className="mb-[18px] last:mb-0">
                        <Label>Barcode / EAN</Label>
                        <Input placeholder="8901234567890" value={productForm.barcode || ""} onChange={(e) => { setProductForm({ ...productForm, barcode: e.target.value }); productValidation.validateField("barcode", e.target.value); }} />
                        <FieldError error={productValidation.errors.barcode} />
                      </div>
                    </div>
                  </div>

                  {/* ── Pricing & Inventory ── */}
                  <div className="bg-surface border border-border rounded-[var(--radius-card)] p-[22px] mt-4">
                    <div className="flex items-center gap-2.5 mb-5">
                      <span className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] max-sm:w-[32px] max-sm:h-[32px] max-sm:rounded-[9px] max-sm:text-[14px] bg-success-soft text-success"><TrendUp size={16} weight="fill" /></span>
                      <div>
                        <div className="text-sm font-extrabold text-text font-[family-name:var(--font-head)]">Pricing &amp; Inventory</div>
                        <div className="text-xs text-muted mt-0.5">Set price, tax, and stock levels</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <div className="mb-[18px] last:mb-0">
                        <Label>Unit Price *</Label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">₹</span>
                          <Input required type="number" min={0} step="0.01" placeholder="0.00" className="pl-[30px]" value={productForm.unit_price || 0} onChange={(e) => { setProductForm({ ...productForm, unit_price: Number(e.target.value) }); productValidation.validateField("unit_price", Number(e.target.value)); }} />
                        </div>
                        <FieldError error={productValidation.errors.unit_price} />
                      </div>
                      <div className="mb-[18px] last:mb-0">
                        <Label>Tax % *</Label>
                        <div className="relative">
                          <Input required type="number" min={0} step="0.01" placeholder="0" className="pr-[30px]" value={productForm.tax_percentage || 0} onChange={(e) => { setProductForm({ ...productForm, tax_percentage: Number(e.target.value) }); productValidation.validateField("tax_percentage", Number(e.target.value)); }} />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] font-bold text-faint pointer-events-none">%</span>
                        </div>
                        <FieldError error={productValidation.errors.tax_percentage} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4">
                      <div className="mb-[18px] last:mb-0">
                        <Label>Available Quantity *</Label>
                        <Input required type="number" min={0} placeholder="0" value={productForm.available_quantity || 0} onChange={(e) => { setProductForm({ ...productForm, available_quantity: Number(e.target.value) }); productValidation.validateField("available_quantity", Number(e.target.value)); }} />
                        <FieldError error={productValidation.errors.available_quantity} />
                      </div>
                      <div className="mb-[18px] last:mb-0">
                        <Label>Low Stock Threshold</Label>
                        <Input type="number" min={0} placeholder="5" value={productForm.low_stock_threshold || 5} onChange={(e) => { setProductForm({ ...productForm, low_stock_threshold: Number(e.target.value) }); productValidation.validateField("low_stock_threshold", Number(e.target.value)); }} />
                        <FieldError error={productValidation.errors.low_stock_threshold} />
                      </div>
                    </div>
                  </div>

                  {/* ── Actions ── */}
                  <div className="flex gap-2.5 mt-5 pt-[18px] border-t border-border">
                    <Button variant="outline" type="button" className="flex-1 h-11" onClick={() => { setShowAddForm(false); toggleAddProductForm(); clearProductErrors(); }}>Cancel</Button>
                    <Button variant="default" type="submit" className="flex-1 h-11" disabled={uploadingProductImage}>
                      {uploadingProductImage ? "Saving…" : editingProduct ? "Update Product" : "Save Product"}
                    </Button>
                  </div>
                </form>
              ) : (
                <div>
                  <p className="text-muted text-[13px] mb-3.5">
                    Upload a CSV with columns: name, category, unit_price, available_quantity, etc.
                  </p>
                  <label className="flex flex-col items-center justify-center p-7 px-5 border-2 border-dashed border-border rounded-xl cursor-pointer transition-[border-color] duration-150 bg-surface-2 hover:border-primary hover:bg-primary-soft">
                    <Upload size={26} weight="bold" className="text-faint mb-2" />
                    <span className="font-bold text-[13px] text-text">
                      {csvFile ? csvFile.name : "Click to select CSV file"}
                    </span>
                    <span className="text-muted text-xs mt-1">
                      {csvFile ? `${(csvFile.size / 1024).toFixed(1)} KB ready to upload` : "Supports .csv files only"}
                    </span>
                    <input type="file" accept=".csv" className="hidden" onChange={(e) => setCsvFile(e.target.files?.[0] || null)} />
                  </label>
                  {csvFile && (
                    <div className="flex gap-2.5 mt-3.5">
                      <Button variant="default" className="flex-1 h-11" onClick={handleCsvUpload} disabled={uploadingCsv}>
                        {uploadingCsv ? "Uploading…" : "Upload CSV"}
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
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="max-w-full overflow-x-auto [scrollbar-width:none] shrink-0">
          <div className="inline-flex min-w-max items-center gap-0.5 bg-surface-2 border border-border rounded-full p-[3px]">
          <button className={cn("py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", productStockFilter === "all" && "bg-surface text-text shadow-sm")} onClick={() => { setProductStockFilter("all"); setProductPage(1); }}>
            All <b>{stockCounts.total}</b>
          </button>
          <button className={cn("py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", productStockFilter === "in-stock" && "bg-surface text-text shadow-sm")} onClick={() => { setProductStockFilter("in-stock"); setProductPage(1); }}>
            In stock <b>{stockCounts.inStock}</b>
          </button>
          <button className={cn("py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", productStockFilter === "low-stock" && "bg-surface text-text shadow-sm")} onClick={() => { setProductStockFilter("low-stock"); setProductPage(1); }}>
            Low stock <b>{stockCounts.lowStock}</b>
          </button>
          <button className={cn("py-[6px] px-3.5 rounded-full text-xs font-bold text-muted border-none bg-transparent cursor-pointer transition-[background,color] hover:text-text", productStockFilter === "out-of-stock" && "bg-surface text-text shadow-sm")} onClick={() => { setProductStockFilter("out-of-stock"); setProductPage(1); }}>
            Out of stock <b>{stockCounts.outOfStock}</b>
          </button>
          </div>
        </div>
        <div className="relative w-full sm:w-[280px] sm:flex-1">
          <MagnifyingGlass className="absolute left-[13px] top-1/2 -translate-y-1/2 text-[18px] text-faint leading-none" size={18} weight="bold" />
          <Input
            className="h-10 pl-[38px] text-[13px]"
            placeholder="Search products…"
            value={productSearchText}
            onChange={(e) => setProductSearchText(e.target.value)}
          />
        </div>
      </div>

      {/* ── Table Card ── */}
      <div className="hidden md:block mt-5 overflow-hidden bg-surface border border-border rounded-[var(--radius-card)] shadow-sm">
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
                        {formatCurrency(Number(product.unit_price || 0))}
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
      <div className="md:hidden mt-4 flex flex-col gap-3">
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
            <div key={product.id} className="bg-surface border border-border rounded-[var(--radius-card)] p-[14px] shadow-sm">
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
                      <div className="font-[family-name:var(--font-mono)] tabular-nums font-bold text-[13.5px] text-right">{formatCurrency(Number(product.unit_price || 0))}</div>
                      <div className="text-[11px] text-muted mt-px">{product.category || "General"}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border/70 flex-wrap">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <span className="w-[7px] h-[7px] rounded-full shrink-0" style={{ background: stockColor }} />
                  <span className="text-[11.5px] text-muted font-[family-name:var(--font-mono)]">{product.available_quantity} units</span>
                  <Badge variant={chipVariant}>{chipLabel}</Badge>
                </span>
                <div className="flex gap-1 shrink-0">
                  {role === "business" ? (
                    <>
                      <button className="w-[32px] h-[32px] inline-flex items-center justify-center rounded-[9px] text-faint transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => startEditProduct(product)} title="Edit">
                        <PencilSimple size={14} weight="bold" />
                      </button>
                      <button className="w-[32px] h-[32px] inline-flex items-center justify-center rounded-[9px] text-faint transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => updateProductStatus(product.id, product.status !== "active")} title={product.status === "active" ? "Deactivate" : "Activate"}>
                        {product.status === "active" ? (
                          <Eye size={14} weight="bold" className="text-success" />
                        ) : (
                          <EyeSlash size={14} weight="bold" />
                        )}
                      </button>
                      <button className="w-[32px] h-[32px] inline-flex items-center justify-center rounded-[9px] text-faint transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => loadStockLogs(product)} title="Stock History">
                        <ClockCounterClockwise size={14} weight="bold" />
                      </button>
                      <button className="w-[32px] h-[32px] inline-flex items-center justify-center rounded-[9px] text-danger transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text" onClick={() => deleteProduct(product.id)} title="Delete">
                        <Trash size={14} weight="bold" />
                      </button>
                    </>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => requestQuotationForProduct(product)}>
                      Request Quote
                    </Button>
                  )}
                </div>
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
                <select
                  className="h-10 px-[18px] text-[13px] font-bold rounded-[var(--radius-ctrl)] inline-flex items-center justify-center gap-2 whitespace-nowrap border border-border-strong bg-surface text-text-2 transition-[background,box-shadow,transform,border-color] outline-none"
                  value={adjustType}
                  onChange={(e) => { setAdjustType(e.target.value); stockValidation.validateField("adjustment_type", e.target.value); }}
                >
                  <option value="restock">Restock / Add Stock</option>
                  <option value="damaged">Damaged / Loss (−)</option>
                  <option value="sold">Manual Sale (−)</option>
                  <option value="returned">Customer Return (+)</option>
                  <option value="audit_correction">Audit (+/−)</option>
                </select>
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
                    type="number"
                    min={1}
                    max={1000000}
                    required
                    className="h-[46px] rounded-none text-center w-full text-[13px]"
                    value={adjustQty}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isNaN(n)) return;
                      const val = Math.min(1000000, Math.max(1, Math.floor(n)));
                      setAdjustQty(val);
                      stockValidation.validateField("quantity", val);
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
