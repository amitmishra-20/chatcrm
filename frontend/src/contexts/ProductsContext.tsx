"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { Product, ProductForm } from "@/types";

export interface ProductsContextValue {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  peerProducts: Product[];
  activeProducts: Product[];
  productForm: ProductForm;
  setProductForm: Dispatch<SetStateAction<ProductForm>>;
  productImageFile: File | null;
  setProductImageFile: Dispatch<SetStateAction<File | null>>;
  uploadingProductImage: boolean;
  editingProduct: Product | null;
  setEditingProduct: Dispatch<SetStateAction<Product | null>>;
  showAddProductForm: boolean;
  setShowAddProductForm: Dispatch<SetStateAction<boolean>>;
  toggleAddProductForm: () => void;
  productSearchText: string;
  setProductSearchText: Dispatch<SetStateAction<string>>;
  productCategoryFilter: string;
  setProductCategoryFilter: Dispatch<SetStateAction<string>>;
  productStatusFilter: string;
  setProductStatusFilter: Dispatch<SetStateAction<string>>;
  productStockFilter: string;
  setProductStockFilter: Dispatch<SetStateAction<string>>;
  productPage: number;
  setProductPage: Dispatch<SetStateAction<number>>;
  productCategories: string[];
  filteredProducts: Product[];
  productPageCount: number;
  productPageSize: number;
  pagedProducts: Product[];
  uploadProductImage: () => Promise<string | null>;
  saveProduct: (e: React.FormEvent) => void;
  startEditProduct: (p: Product) => void;
  deleteProduct: (id: number) => void;
  updateProductStatus: (id: number, active: boolean) => void;
  requestQuotationForProduct: (product: Product | { product_id?: string; name?: string; id?: number | string; business_id?: number } | Array<{ product_id?: string; name?: string; id?: number | string; business_id?: number }>) => Promise<void>;
}

export const ProductsContext = createContext<ProductsContextValue | null>(null);

export function useProductsContext(): ProductsContextValue {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProductsContext must be used within ProductsProvider");
  return ctx;
}
