"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Pencil,
  Eye,
  EyeOff,
  Trash2,
  ImagePlus,
  Upload,
  AlertTriangle,
  AlertCircle,
  History,
  TrendingUp,
  Plus,
  Minus,
  Package,
  Search,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import type { Product, StockAdjustmentLog, ProductForm, ChatCardProduct } from "@/types";

interface ProductsTabProps {
  role: string;
  products: Product[];
  filteredProducts: Product[];
  pagedProducts: Product[];
  productSearchText: string;
  setProductSearchText: (val: string) => void;
  productCategoryFilter: string;
  setProductCategoryFilter: (val: string) => void;
  productCategories: string[];
  productStatusFilter: string;
  setProductStatusFilter: (val: string) => void;
  productStockFilter: string;
  setProductStockFilter: (val: string) => void;
  productPage: number;
  setProductPage: React.Dispatch<React.SetStateAction<number>>;
  productPageCount: number;
  productPageSize: number;
  showAddProductForm: boolean;
  toggleAddProductForm: () => void;
  editingProduct: Product | null;
  productForm: ProductForm;
  setProductForm: React.Dispatch<React.SetStateAction<ProductForm>>;
  productImageFile: File | null;
  setProductImageFile: (val: File | null) => void;
  uploadingProductImage: boolean;
  saveProduct: (e: React.FormEvent) => void;
  startEditProduct: (p: Product) => void;
  updateProductStatus: (id: number, active: boolean) => void;
  deleteProduct: (id: number) => void;
  requestQuotationForProduct: (p: Product | ChatCardProduct) => Promise<void>;
  formatCurrency: (value: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  apiUrl: (path: string) => string;
  onBulkUploadSuccess: () => void;
  token: string;
  notifySuccess: (msg: string) => void;
  notifyError: (msg: string) => void;
}

export default function ProductsTab({
  role,
  products,
  filteredProducts,
  pagedProducts,
  productSearchText,
  setProductSearchText,
  productCategoryFilter,
  setProductCategoryFilter,
  productCategories,
  productStatusFilter,
  setProductStatusFilter,
  productStockFilter,
  setProductStockFilter,
  productPage,
  setProductPage,
  productPageCount,
  productPageSize,
  showAddProductForm,
  toggleAddProductForm,
  editingProduct,
  productForm,
  setProductForm,
  productImageFile,
  setProductImageFile,
  uploadingProductImage,
  saveProduct,
  startEditProduct,
  updateProductStatus,
  deleteProduct,
  requestQuotationForProduct,
  formatCurrency,
  statusTone,
  apiUrl,
  onBulkUploadSuccess,
  token,
  notifySuccess,
  notifyError,
}: ProductsTabProps) {
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);

  // Inventory KPI State
  const [kpis, setKpis] = useState<{
    total_products: number;
    total_valuation: number;
    low_stock_count: number;
    out_of_stock_count: number;
  } | null>(null);

  // Quick Adjustment Modal State
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustType, setAdjustType] = useState<string>("restock");
  const [adjustReason, setAdjustReason] = useState<string>("");
  const [submittingAdjustment, setSubmittingAdjustment] = useState(false);

  // Stock Log History Drawer State
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);
  const [stockLogs, setStockLogs] = useState<StockAdjustmentLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadKpis = useCallback(async () => {
    if (!token || role !== "business") return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/inventory/kpis`, {
        headers: {
          "Authorization": `Bearer ${token}`,
        },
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

  const handleCsvUpload = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (!csvFile) return;

    setUploadingCsv(true);
    const formData = new FormData();
    formData.append("file", csvFile);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/bulk-upload`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Upload failed");
      }

      notifySuccess("Products imported successfully!");
      setCsvFile(null);
      onBulkUploadSuccess();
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

    setSubmittingAdjustment(true);
    try {
      const isNegative = adjustType === "damaged" || adjustType === "sold" || adjustType === "audit_correction" && adjustQty < 0;
      const finalQty = isNegative ? -Math.abs(adjustQty) : Math.abs(adjustQty);

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/products/${adjustingProduct.id}/stock-adjust`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          quantity_changed: finalQty,
          adjustment_type: adjustType,
          reason: adjustReason.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || "Stock adjustment failed");
      }

      notifySuccess("Stock updated successfully!");
      setAdjustingProduct(null);
      setAdjustQty(1);
      setAdjustReason("");
      
      onBulkUploadSuccess();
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
        headers: {
          "Authorization": `Bearer ${token}`,
        },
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="eyebrow">Catalogue & stock</span>
          <h2 className="text-[28px] font-extrabold tracking-tight text-foreground">Inventory Management</h2>
          <p className="text-xs text-muted-foreground">Manage products, monitor low stock items, and track audit adjustment logs.</p>
        </div>
      </div>

      {/* KPI Cards */}
      {role === "business" && kpis && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border/70 shadow-sm">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Products</p>
                <p className="text-[26px] font-extrabold tabular-nums tracking-tight text-foreground">{kpis.total_products}</p>
              </div>
              <div className="p-3 bg-primary/[0.09] text-primary rounded-xl">
                <Package className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Valuation</p>
                <p className="text-[26px] font-extrabold tabular-nums tracking-tight text-foreground">{formatCurrency(kpis.total_valuation)}</p>
              </div>
              <div className="p-3 bg-success/[0.12] text-success rounded-xl">
                <TrendingUp className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Low Stock Warning</p>
                <p className={`text-[26px] font-extrabold tabular-nums tracking-tight ${kpis.low_stock_count > 0 ? "text-warning" : "text-foreground"}`}>
                  {kpis.low_stock_count}
                </p>
              </div>
              <div className={`p-3 rounded-xl ${kpis.low_stock_count > 0 ? "bg-warning/[0.12] text-warning" : "bg-muted text-muted-foreground"}`}>
                <AlertTriangle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardContent className="p-6 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Out Of Stock</p>
                <p className={`text-[26px] font-extrabold tabular-nums tracking-tight ${kpis.out_of_stock_count > 0 ? "text-destructive" : "text-foreground"}`}>
                  {kpis.out_of_stock_count}
                </p>
              </div>
              <div className={`p-3 rounded-xl ${kpis.out_of_stock_count > 0 ? "bg-destructive/[0.12] text-destructive" : "bg-muted text-muted-foreground"}`}>
                <AlertCircle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* CSV Import */}
      {role === "business" && !showAddProductForm && (
        <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-foreground">CSV Bulk Import</p>
            <p className="text-xs text-muted-foreground max-w-2xl">Upload product table containing columns: name, category, subcategory, unit_price, available_quantity, etc.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
              className="block text-xs file:mr-2 file:rounded-lg file:border file:border-border file:bg-muted file:py-1.5 file:px-3 file:text-xs file:font-semibold file:text-foreground hover:file:bg-secondary/60 max-w-full"
            />
            <Button
              size="sm"
              onClick={(e) => handleCsvUpload(e)}
              disabled={!csvFile || uploadingCsv}
              className="w-full sm:w-auto"
            >
              <Upload className="h-3.5 w-3.5 mr-1" />
              {uploadingCsv ? "Uploading..." : "Bulk Import"}
            </Button>
          </div>
        </div>
      )}

      {/* Add / Edit Form */}
      {showAddProductForm && role === "business" && (
        <Card className="border-border shadow-xs animate-slide-down">
          <CardHeader className="pb-3">
            <CardTitle className="text-[19px] font-bold tracking-tight text-foreground">
              {editingProduct ? "Edit Product" : "Add New Product"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProduct} className="grid grid-cols-1 gap-x-3 gap-y-4 md:grid-cols-2">
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Unique Code ID *
                <Input
                  required
                  placeholder="iphone15"
                  value={productForm.product_id || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      product_id: e.target.value.trim(),
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Product Name *
                <Input
                  required
                  placeholder="iPhone 15 Pro Max"
                  value={productForm.name || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      name: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Category *
                <Input
                  required
                  placeholder="Electronics"
                  value={productForm.category || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      category: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Subcategory
                <Input
                  placeholder="Smartphones"
                  value={productForm.subcategory || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      subcategory: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                SKU Reference *
                <Input
                  required
                  placeholder="SKU-MOB-01"
                  value={productForm.sku_code || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      sku_code: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Barcode / EAN
                <Input
                  placeholder="8901234567890"
                  value={productForm.barcode || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      barcode: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground md:col-span-2">
                Description *
                <Input
                  required
                  placeholder="Write a short product description"
                  value={productForm.description || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      description: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground md:col-span-2">
                Product Image Upload
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setProductImageFile(e.target.files?.[0] || null)
                    }
                  />
                  <span className="text-xs text-muted-foreground">
                    or paste external URL below
                  </span>
                </div>
                {productImageFile && (
                  <div className="mt-2 flex items-center gap-3 rounded-lg bg-muted p-2 text-xs text-muted-foreground">
                    <ImagePlus className="h-4 w-4" />
                    <span>{productImageFile.name}</span>
                  </div>
                )}
                <Input
                  placeholder="https://example.com/product-image.png"
                  value={productForm.image_url || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      image_url: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground md:col-span-2">
                Image Gallery Links (JSON or comma separated URLs)
                <Input
                  placeholder='["https://example.com/image2.png", "https://example.com/image3.png"]'
                  value={productForm.image_gallery || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      image_gallery: e.target.value,
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Unit Price *
                <Input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="2499"
                  value={productForm.unit_price || 0}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      unit_price: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Tax % *
                <Input
                  required
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="18"
                  value={productForm.tax_percentage || 0}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      tax_percentage: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Available Quantity *
                <Input
                  required
                  type="number"
                  min={0}
                  placeholder="45"
                  value={productForm.available_quantity || 0}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      available_quantity: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground">
                Low Stock Warning Threshold
                <Input
                  required
                  type="number"
                  min={0}
                  placeholder="5"
                  value={productForm.low_stock_threshold || 5}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      low_stock_threshold: Number(e.target.value),
                    })
                  }
                />
              </label>
              <label className="space-y-1.5 text-[13px] font-semibold text-muted-foreground md:col-span-2">
                Product Variants (JSON e.g. {"{\"Size\": [\"S\", \"M\"], \"Color\": [\"Blue\"]}"})
                <Input
                  placeholder='{"Storage": ["128GB", "256GB"], "Color": ["Titanium", "Gold"]}'
                  value={productForm.variants || ""}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      variants: e.target.value,
                    })
                  }
                />
              </label>
              <div className="md:col-span-2 flex items-center gap-2">
                <Button
                  className="w-full font-semibold py-4"
                  type="submit"
                  disabled={uploadingProductImage}
                >
                  {uploadingProductImage
                    ? "Uploading image and saving..."
                    : "Save Product"}
                </Button>
                <Button type="button" variant="outline" onClick={toggleAddProductForm}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Main Table Card */}
      <Card className="border-border/70 shadow-sm">
        <CardContent className="space-y-3 p-6">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search products…"
                className="h-9 rounded-[10px] border-[hsl(var(--input))] bg-secondary/60 pl-9 text-xs"
                value={productSearchText}
                onChange={(e) => setProductSearchText(e.target.value)}
              />
            </div>
            <select
              className="h-9 cursor-pointer rounded-[10px] border border-[hsl(var(--input))] bg-white px-3 text-xs font-semibold text-[hsl(var(--foreground)/0.75)] focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              {productCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <select
              className="h-9 cursor-pointer rounded-[10px] border border-[hsl(var(--input))] bg-white px-3 text-xs font-semibold text-[hsl(var(--foreground)/0.75)] focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={productStatusFilter}
              onChange={(e) => setProductStatusFilter(e.target.value)}
            >
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <select
              className="h-9 cursor-pointer rounded-[10px] border border-[hsl(var(--input))] bg-white px-3 text-xs font-semibold text-[hsl(var(--foreground)/0.75)] focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={productStockFilter}
              onChange={(e) => setProductStockFilter(e.target.value)}
            >
              <option value="all">Stock status</option>
              <option value="in-stock">In Stock</option>
              <option value="low-stock">Low Stock Alerts</option>
              <option value="out-of-stock">Out Of Stock</option>
            </select>
            <Button
              variant="ghost"
              size="sm"
              className="h-9 text-xs"
              onClick={() => {
                setProductSearchText("");
                setProductCategoryFilter("all");
                setProductStatusFilter("all");
                setProductStockFilter("all");
                setProductPage(1);
              }}
            >
              Reset
            </Button>
            {role === "business" && (
              <Button size="sm" className="group h-9 gap-2.5 rounded-full pl-4 pr-1.5" onClick={toggleAddProductForm}>
                Add product
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </Button>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 z-10 bg-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Category</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Price</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Stock</th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Status</th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedProducts.map((product) => {
                  const isLowStock = product.available_quantity > 0 && product.available_quantity <= (product.low_stock_threshold || 5);
                  const stockTone = product.available_quantity <= 0
                    ? "text-destructive"
                    : isLowStock
                      ? "text-warning"
                      : "text-success";
                  return (
                    <tr
                      key={product.id}
                      className="border-t border-border transition-colors hover:bg-muted"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center overflow-hidden rounded-[9px] border border-border bg-muted text-primary">
                            {product.image_url ? (
                              <img
                                src={
                                  String(product.image_url).startsWith("http")
                                    ? product.image_url
                                    : apiUrl(product.image_url)
                                }
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Package className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <p className="text-[13px] font-semibold text-foreground">
                              {product.name}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {product.sku_code || product.product_id}
                              {product.barcode && ` · ${product.barcode}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-0.5">
                          <p className="text-[13px] font-medium text-[hsl(var(--foreground)/0.85)]">
                            {product.category || "General"}
                          </p>
                          {product.subcategory && (
                            <p className="text-xs text-muted-foreground italic">{product.subcategory}</p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[13px] font-semibold tabular-nums text-foreground">
                        {formatCurrency(Number(product.unit_price || 0))}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <div className="flex items-center gap-2 justify-end flex-wrap">
                            <span className={`font-mono text-[13px] font-bold tabular-nums ${stockTone}`}>
                              {product.available_quantity}
                            </span>
                            {isLowStock && (
                              <span className="inline-flex rounded-full bg-warning/[0.12] px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-warning border border-warning/[0.3]">
                                Low
                              </span>
                            )}
                          </div>
                          {role === "business" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 rounded-[10px] px-1.5 text-xs text-primary bg-primary/[0.09] hover:bg-primary/[0.12]"
                              onClick={() => {
                                setAdjustingProduct(product);
                                setAdjustQty(1);
                                setAdjustType("restock");
                                setAdjustReason("");
                              }}
                            >
                              Quick Adjust
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <UiBadge variant={statusTone(product.status)}>
                          {product.status}
                        </UiBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 justify-end">
                          {role === "business" ? (
                            <>
                              <button
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                onClick={() => startEditProduct(product)}
                                title="Edit Product"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                onClick={() => updateProductStatus(product.id, product.status !== "active")}
                                title={product.status === "active" ? "Deactivate" : "Activate"}
                              >
                                {product.status === "active" ? (
                                  <Eye className="h-4 w-4 text-success" />
                                ) : (
                                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                                )}
                              </button>
                              <button
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                onClick={() => loadStockLogs(product)}
                                title="Stock Logs Audit Trail"
                              >
                                <History className="h-4 w-4" />
                              </button>
                              <button
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/[0.1] hover:text-destructive"
                                onClick={() => deleteProduct(product.id)}
                                title="Delete Product"
                              >
                                <Trash2 className="h-4 w-4" />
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
                    <td className="px-4 py-10 text-center" colSpan={6}>
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <Package className="h-5 w-5" />
                        </div>
                        {filteredProducts.length ? (
                          <>
                            <p className="text-sm font-semibold text-foreground">No matching products</p>
                            <p className="text-xs text-muted-foreground">Try adjusting your search or filters.</p>
                            <Button
                              variant="outline"
                              size="sm"
                              className="mt-2 h-8 rounded-[10px]"
                              onClick={() => {
                                setProductSearchText("");
                                setProductCategoryFilter("all");
                                setProductStatusFilter("all");
                                setProductStockFilter("all");
                                setProductPage(1);
                              }}
                            >
                              Clear filters
                            </Button>
                          </>
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-foreground">No products yet</p>
                            <p className="text-xs text-muted-foreground">Add your first product to start quoting.</p>
                            {role === "business" && (
                              <Button size="sm" className="group mt-2 h-9 gap-2.5 rounded-full pl-4 pr-1.5" onClick={toggleAddProductForm}>
                                Add product
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105">
                                  <Plus className="h-3.5 w-3.5" />
                                </span>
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

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <p>
              Showing{" "}
              {(productPage - 1) * productPageSize + (pagedProducts.length ? 1 : 0)}{" "}
              to{" "}
              {(productPage - 1) * productPageSize + pagedProducts.length}{" "}
              of {filteredProducts.length} products
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                disabled={productPage === 1}
              >
                Prev
              </Button>
              <span className="px-2">
                {productPage} / {productPageCount}
              </span>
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
        </CardContent>
      </Card>

      {/* Stock Quick-Adjust Modal Overlay */}
      {adjustingProduct && (
        <Modal open onClose={() => setAdjustingProduct(null)} title="Quick Adjust Stock" className="max-w-md">
          <p className="-mt-3 mb-3 text-xs text-muted-foreground font-medium">Product: {adjustingProduct.name}</p>
          <form onSubmit={handleQuickAdjust} className="space-y-4">
            <div className="flex gap-2">
              <div className="w-1/2 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">Adjustment Type</label>
                <select
                  className="soft-input text-xs h-9"
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value)}
                >
                  <option value="restock">Restock / Add Stock</option>
                  <option value="damaged">Damaged / Stock Loss (-)</option>
                  <option value="sold">Manual Sale Out (-)</option>
                  <option value="returned">Customer Return (+)</option>
                  <option value="audit_correction">Audit Adjustment (+/-)</option>
                </select>
              </div>
              <div className="w-1/2 space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">Quantity (Units)</label>
                <div className="flex items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 rounded-r-none border-r-0"
                    aria-label="Decrease quantity" onClick={() => setAdjustQty((q) => Math.max(1, q - 1))}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <Input
                    type="number"
                    min={1}
                    max={1000000}
                    required
                    className="h-9 rounded-none text-center"
                    value={adjustQty}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isNaN(n)) return;
                      setAdjustQty(Math.min(1000000, Math.max(1, Math.floor(n))));
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 rounded-l-none border-l-0"
                    aria-label="Increase quantity" onClick={() => setAdjustQty((q) => Math.min(1000000, q + 1))}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-muted-foreground">Reason / Comment</label>
              <Input
                placeholder="e.g. Received shipment from warehouse"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
              />
            </div>

            <div className="p-3 bg-muted border border-border rounded-lg flex justify-between text-xs">
              <span className="text-muted-foreground">Current Stock:</span>
              <span className="font-bold text-foreground">{adjustingProduct.available_quantity}</span>
              <span className="text-muted-foreground">&rarr;</span>
              <span className="text-muted-foreground">Expected Stock:</span>
              <span className="font-bold text-primary">
                {adjustType === "damaged" || adjustType === "sold"
                  ? Math.max(0, adjustingProduct.available_quantity - adjustQty)
                  : adjustingProduct.available_quantity + adjustQty}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button type="button" variant="outline" size="sm" onClick={() => setAdjustingProduct(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submittingAdjustment}>
                {submittingAdjustment ? "Saving..." : "Save Adjustment"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Stock History Audit Log Drawer Overlay */}
      {historyProduct && (
        <Modal open position="right" onClose={() => setHistoryProduct(null)} title="Stock Transaction History" className="max-w-xl">
          <p className="-mt-3 mb-3 text-xs text-muted-foreground font-medium">Audit logs for product: {historyProduct.name}</p>
          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {loadingLogs ? (
              <div className="py-8 text-center text-xs text-muted-foreground">Loading audit trail...</div>
            ) : stockLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">No stock adjustment entries found for this product.</div>
            ) : (
              <div className="space-y-3">
                {stockLogs.map((log) => {
                  const isPositive = log.quantity_changed > 0;
                  return (
                    <div key={log.id} className="p-3 border border-border/40 bg-muted rounded-lg flex flex-col justify-between sm:flex-row gap-2 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`inline-flex rounded-md px-1.5 py-0.5 text-xs font-bold border uppercase tracking-wider ${
                            log.adjustment_type === "restock" || log.adjustment_type === "returned"
                              ? "bg-success/[0.12] text-success border-success/[0.3]"
                              : log.adjustment_type === "sold"
                              ? "bg-primary/[0.09] text-primary border-border"
                              : "bg-warning/[0.12] text-warning border-warning/[0.3]"
                          }`}>
                            {log.adjustment_type.replace("_", " ")}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(log.created_at).toLocaleString()}
                          </span>
                        </div>
                        {log.reason && (
                          <p className="text-muted-foreground font-medium">{log.reason}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          Quantity flow: {log.previous_quantity} &rarr; {log.new_quantity}
                        </p>
                      </div>
                      <div className="flex items-center font-bold text-sm">
                        <span className={isPositive ? "text-success" : "text-destructive"}>
                          {isPositive ? "+" : ""}{log.quantity_changed} units
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div className="pt-4 border-t border-border mt-4 flex justify-end">
            <Button size="sm" onClick={() => setHistoryProduct(null)}>
              Close Panel
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
