"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  PackagePlus,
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
  X,
  Package
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";

interface ProductsTabProps {
  role: string;
  products: any[];
  filteredProducts: any[];
  pagedProducts: any[];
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
  editingProduct: any;
  productForm: any;
  setProductForm: (val: any) => void;
  productImageFile: File | null;
  setProductImageFile: (val: File | null) => void;
  uploadingProductImage: boolean;
  saveProduct: (e: React.FormEvent) => void;
  startEditProduct: (p: any) => void;
  updateProductStatus: (id: number, active: boolean) => void;
  deleteProduct: (id: number) => void;
  requestQuotationForProduct: (p: any) => void;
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
  const [adjustingProduct, setAdjustingProduct] = useState<any | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustType, setAdjustType] = useState<string>("restock");
  const [adjustReason, setAdjustReason] = useState<string>("");
  const [submittingAdjustment, setSubmittingAdjustment] = useState(false);

  // Stock Log History Drawer State
  const [historyProduct, setHistoryProduct] = useState<any | null>(null);
  const [stockLogs, setStockLogs] = useState<any[]>([]);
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

  const handleCsvUpload = async (e: React.FormEvent) => {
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
    } catch (err: any) {
      notifyError(err.message || "CSV upload failed");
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
    } catch (err: any) {
      notifyError(err.message || "Failed to adjust stock");
    } finally {
      setSubmittingAdjustment(false);
    }
  };

  const loadStockLogs = async (product: any) => {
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
          <h2 className="text-2xl font-bold text-slate-800">Inventory Management</h2>
          <p className="text-xs text-muted-foreground">Manage products, monitor low stock items, and track audit adjustment logs.</p>
        </div>
        <div className="flex items-center gap-2">
          {role === "business" && (
            <Button onClick={toggleAddProductForm} className="shadow-sm">
              <PackagePlus className="mr-1.5 h-4 w-4" /> Add Product
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      {role === "business" && kpis && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-[#E5E8F5] shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Products</p>
                <p className="text-2xl font-bold text-slate-800">{kpis.total_products}</p>
              </div>
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                <Package className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#E5E8F5] shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Valuation</p>
                <p className="text-2xl font-bold text-slate-800">{formatCurrency(kpis.total_valuation)}</p>
              </div>
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                <TrendingUp className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#E5E8F5] shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Low Stock Warning</p>
                <p className={`text-2xl font-bold ${kpis.low_stock_count > 0 ? "text-amber-600" : "text-slate-800"}`}>
                  {kpis.low_stock_count}
                </p>
              </div>
              <div className={`p-3 rounded-xl ${kpis.low_stock_count > 0 ? "bg-amber-50 text-amber-600" : "bg-slate-50 text-slate-500"}`}>
                <AlertTriangle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#E5E8F5] shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Out Of Stock</p>
                <p className={`text-2xl font-bold ${kpis.out_of_stock_count > 0 ? "text-rose-600" : "text-slate-800"}`}>
                  {kpis.out_of_stock_count}
                </p>
              </div>
              <div className={`p-3 rounded-xl ${kpis.out_of_stock_count > 0 ? "bg-rose-50 text-rose-600" : "bg-slate-50 text-slate-500"}`}>
                <AlertCircle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* CSV Import */}
      {role === "business" && !showAddProductForm && (
        <Card className="border-[#E5E8F5] bg-slate-50/50 shadow-xs">
          <CardContent className="p-4">
            <form onSubmit={handleCsvUpload} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-slate-700">CSV Bulk Import</p>
                <p className="text-muted-foreground max-w-2xl">Upload product table containing columns: name, category, subcategory, unit_price, available_quantity, etc.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  className="block text-xs file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 max-w-full"
                />
                <Button size="sm" type="submit" disabled={!csvFile || uploadingCsv} className="w-full sm:w-auto">
                  <Upload className="h-3.5 w-3.5 mr-1" />
                  {uploadingCsv ? "Uploading..." : "Bulk Import"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Add / Edit Form */}
      {showAddProductForm && role === "business" && (
        <Card className="border-[#E5E8F5] shadow-xs animate-in slide-in-from-top-4 duration-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-slate-800">
              {editingProduct ? "Edit Product" : "Add New Product"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProduct} className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
                Product Image Upload
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setProductImageFile(e.target.files?.[0] || null)
                    }
                  />
                  <span className="text-xs text-[#7B83A3]">
                    or paste external URL below
                  </span>
                </div>
                {productImageFile && (
                  <div className="mt-2 flex items-center gap-3 rounded-lg bg-[#F6F7FD] p-2 text-xs text-[#55608A]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475] md:col-span-2">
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
      <Card className="border-[#E8EAF5] shadow-xs">
        <CardContent className="space-y-3 p-4">
          {/* Filters */}
          <div className="grid grid-cols-1 gap-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
            <Input
              placeholder="Search products..."
              value={productSearchText}
              onChange={(e) => setProductSearchText(e.target.value)}
            />
            <select
              className="soft-input"
              value={productCategoryFilter}
              onChange={(e) => setProductCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {productCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <select
              className="soft-input"
              value={productStatusFilter}
              onChange={(e) => setProductStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <select
              className="soft-input"
              value={productStockFilter}
              onChange={(e) => setProductStockFilter(e.target.value)}
            >
              <option value="all">Stock Status</option>
              <option value="in-stock">In Stock</option>
              <option value="low-stock">Low Stock Alerts</option>
              <option value="out-of-stock">Out Of Stock</option>
            </select>
            <Button variant="outline" className="text-xs">Reset Filters</Button>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E8EAF5]">
            <table className="min-w-full text-sm">
              <thead className="bg-[#F7F8FD] text-left text-xs uppercase text-[#7C85A6]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock Quantity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedProducts.map((product) => {
                  const isLowStock = product.available_quantity > 0 && product.available_quantity <= (product.low_stock_threshold || 5);
                  return (
                    <tr
                      key={product.id}
                      className="border-t border-[#EEF0FA] bg-white hover:bg-slate-50/50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-10 w-10 overflow-hidden rounded-md border border-[#E8EAF5] bg-[#F3F5FB]">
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
                            ) : null}
                          </div>
                          <div>
                            <p className="font-medium text-[#22263D]">
                              {product.name}
                            </p>
                            <p className="text-xs text-[#74809F]">
                              SKU: {product.sku_code || product.product_id}
                              {product.barcode && ` | Barcode: ${product.barcode}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-0.5">
                          <UiBadge variant="outline">
                            {product.category || "General"}
                          </UiBadge>
                          {product.subcategory && (
                            <p className="text-[10px] text-muted-foreground italic pl-1">{product.subcategory}</p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#2A304A]">
                        {formatCurrency(Number(product.unit_price || 0))}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`font-semibold text-sm ${
                              product.available_quantity > 0
                                ? isLowStock
                                  ? "text-amber-600"
                                  : "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {product.available_quantity}
                          </span>
                          {isLowStock && (
                            <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700 border border-amber-200 uppercase tracking-wider">
                              Low
                            </span>
                          )}
                          {role === "business" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="px-1.5 h-6 text-xs text-primary bg-primary/5 hover:bg-primary/10 rounded-sm"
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
                        <p className="text-[10px] text-muted-foreground">
                          {product.available_quantity > 0 ? "In Stock" : "Out Of Stock"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <UiBadge variant={statusTone(product.status)}>
                          {product.status}
                        </UiBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {role === "business" ? (
                            <>
                              <Button variant="ghost" size="icon" onClick={() => startEditProduct(product)} title="Edit Product">
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => updateProductStatus(product.id, product.status !== "active")} title={product.status === "active" ? "Deactivate" : "Activate"}>
                                {product.status === "active" ? (
                                  <Eye className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <EyeOff className="h-4 w-4 text-slate-400" />
                                )}
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => loadStockLogs(product)} title="Stock Logs Audit Trail">
                                <History className="h-4 w-4 text-slate-500" />
                              </Button>
                              <Button variant="ghost" size="icon" className="text-red-500" onClick={() => deleteProduct(product.id)} title="Delete Product">
                                <Trash2 className="h-4 w-4" />
                              </Button>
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
                    <td
                      className="px-4 py-8 text-center text-sm text-[#7A83A1]"
                      colSpan={6}
                    >
                      No products match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-[#6F7898]">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <Card className="w-full max-w-md border-[#E8EAF5] shadow-lg animate-in zoom-in-95 duration-200 bg-white">
            <CardHeader className="pb-2 border-b border-[#EEF0FA] flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-800">Quick Adjust Stock</CardTitle>
                <p className="text-[10px] text-slate-500 font-medium">Product: {adjustingProduct.name}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setAdjustingProduct(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <form onSubmit={handleQuickAdjust}>
              <CardContent className="p-4 space-y-4">
                <div className="flex gap-2">
                  <div className="w-1/2 space-y-1">
                    <label className="text-xs font-semibold text-slate-600">Adjustment Type</label>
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
                    <label className="text-xs font-semibold text-slate-600">Quantity (Units)</label>
                    <div className="flex items-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 rounded-r-none border-r-0"
                        onClick={() => setAdjustQty((q) => Math.max(1, q - 1))}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <Input
                        type="number"
                        min={1}
                        required
                        className="h-9 rounded-none text-center"
                        value={adjustQty}
                        onChange={(e) => setAdjustQty(Math.max(1, Number(e.target.value)))}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 rounded-l-none border-l-0"
                        onClick={() => setAdjustQty((q) => q + 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-600">Reason / Comment</label>
                  <Input
                    placeholder="e.g. Received shipment from warehouse"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                  />
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg flex justify-between text-xs">
                  <span className="text-slate-500">Current Stock:</span>
                  <span className="font-bold text-slate-700">{adjustingProduct.available_quantity}</span>
                  <span className="text-slate-400">&rarr;</span>
                  <span className="text-slate-500">Expected Stock:</span>
                  <span className="font-bold text-primary">
                    {adjustType === "damaged" || adjustType === "sold"
                      ? Math.max(0, adjustingProduct.available_quantity - adjustQty)
                      : adjustingProduct.available_quantity + adjustQty}
                  </span>
                </div>
              </CardContent>
              <div className="flex items-center justify-end gap-2 p-4 border-t border-[#EEF0FA] bg-slate-50/50">
                <Button type="button" variant="outline" size="sm" onClick={() => setAdjustingProduct(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submittingAdjustment}>
                  {submittingAdjustment ? "Saving..." : "Save Adjustment"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Stock History Audit Log Drawer Overlay */}
      {historyProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
          <Card className="w-full max-w-xl h-full sm:h-[90vh] border-[#E8EAF5] shadow-lg animate-in slide-in-from-right duration-200 bg-white flex flex-col">
            <CardHeader className="pb-3 border-b border-[#EEF0FA] flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-slate-800">Stock Transaction History</CardTitle>
                <p className="text-[10px] text-slate-500 font-medium">Audit logs for product: {historyProduct.name}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setHistoryProduct(null)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="p-4 flex-1 overflow-y-auto space-y-3">
              {loadingLogs ? (
                <div className="py-8 text-center text-xs text-slate-400">Loading audit trail...</div>
              ) : stockLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">No stock adjustment entries found for this product.</div>
              ) : (
                <div className="space-y-3">
                  {stockLogs.map((log) => {
                    const isPositive = log.quantity_changed > 0;
                    return (
                      <div key={log.id} className="p-3 border border-[#EEF0FA] bg-slate-50/40 rounded-lg flex flex-col justify-between sm:flex-row gap-2 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`inline-flex rounded-md px-1.5 py-0.5 text-[9px] font-bold border uppercase tracking-wider ${
                              log.adjustment_type === "restock" || log.adjustment_type === "returned"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : log.adjustment_type === "sold"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}>
                              {log.adjustment_type.replace("_", " ")}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(log.created_at).toLocaleString()}
                            </span>
                          </div>
                          {log.reason && (
                            <p className="text-slate-600 font-medium">{log.reason}</p>
                          )}
                          <p className="text-[10px] text-slate-400">
                            Quantity flow: {log.previous_quantity} &rarr; {log.new_quantity}
                          </p>
                        </div>
                        <div className="flex items-center font-bold text-sm">
                          <span className={isPositive ? "text-emerald-600" : "text-rose-600"}>
                            {isPositive ? "+" : ""}{log.quantity_changed} units
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
            <div className="p-4 border-t border-[#EEF0FA] bg-slate-50/50 flex justify-end">
              <Button size="sm" onClick={() => setHistoryProduct(null)}>
                Close Panel
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
