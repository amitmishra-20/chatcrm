"use client";

import React, { useState } from "react";
import { PackagePlus, Pencil, Eye, EyeOff, Trash2, ImagePlus, Upload } from "lucide-react";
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
    } catch (err: any) {
      notifyError(err.message || "CSV upload failed");
    } finally {
      setUploadingCsv(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Products</h2>
        <div className="flex items-center gap-2">
          {role === "business" && (
            <>
              <Button onClick={toggleAddProductForm}>
                <PackagePlus className="mr-1 h-4 w-4" /> Add Product
              </Button>
            </>
          )}
        </div>
      </div>

      {role === "business" && !showAddProductForm && (
        <Card className="border-[#E5E8F5] bg-slate-50/50">
          <CardContent className="p-4">
            <form onSubmit={handleCsvUpload} className="flex items-center justify-between flex-wrap gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-700">CSV Bulk Import</p>
                <p className="text-muted-foreground">Upload product table containing columns: name, category, subcategory, unit_price, available_quantity, etc.</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                  className="block text-xs file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
                />
                <Button size="sm" type="submit" disabled={!csvFile || uploadingCsv}>
                  <Upload className="h-3 w-3 mr-1" />
                  {uploadingCsv ? "Uploading..." : "Bulk Import"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {showAddProductForm && role === "business" && (
        <Card className="mb-6 border-[#E5E8F5]">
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
              <label className="space-y-1 text-sm font-medium text-[#4B5475]">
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
              <div className="md:col-span-2">
                <Button
                  className="w-full font-semibold py-4"
                  type="submit"
                  disabled={uploadingProductImage}
                >
                  {uploadingProductImage
                    ? "Uploading image and saving..."
                    : "Save Product"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-[#E8EAF5]">
        <CardContent className="space-y-3 p-4">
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
            <Button variant="outline">Filters</Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E8EAF5]">
            <table className="min-w-full text-sm">
              <thead className="bg-[#F7F8FD] text-left text-xs uppercase text-[#7C85A6]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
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
                        <div className="flex items-center gap-1.5">
                          <p
                            className={
                              product.available_quantity > 0
                                ? isLowStock
                                  ? "font-semibold text-amber-600"
                                  : "font-semibold text-emerald-600"
                                : "font-semibold text-rose-600"
                            }
                          >
                            {product.available_quantity}
                          </p>
                          {isLowStock && (
                            <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200 uppercase tracking-wide">
                              Low Stock
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {product.available_quantity > 0
                            ? "In Stock"
                            : "Out Of Stock"}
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
    </div>
  );
}
