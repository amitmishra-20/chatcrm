import { useEffect, useMemo, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { PRODUCT_PAGE_SIZE } from "@/lib/constants";
import { notifyError, notifySuccess, parseError, convertToDisplay, convertToINR } from "@/lib/helpers";
import type { Product, ProductForm } from "@/types";

export interface UseProductsOptions {
  products: Product[];
  token: string;
  authedLoad: () => Promise<void>;
}

export function useProducts(options: UseProductsOptions) {
  const { products, token, authedLoad } = options;

  const [productForm, setProductForm] = useState<ProductForm>({
    product_id: "",
    name: "",
    category: "",
    description: "",
    image_url: "",
    sku_code: "",
    unit_price: 0,
    tax_percentage: 0,
    available_quantity: 0,
    status: "active",
  });
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddProductForm, setShowAddProductForm] = useState(false);
  const [productSearchText, setProductSearchText] = useState("");
  const [productCategoryFilter, setProductCategoryFilter] = useState("all");
  const [productStatusFilter, setProductStatusFilter] = useState("all");
  const [productStockFilter, setProductStockFilter] = useState("all");
  const [productPage, setProductPage] = useState(1);

  const productCategories = useMemo(
    () =>
      Array.from(
        new Set(products.map((product) => product.category).filter(Boolean)),
      ),
    [products],
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const search = productSearchText.trim().toLowerCase();
      const matchesSearch =
        !search ||
        product.name.toLowerCase().includes(search) ||
        product.product_id.toLowerCase().includes(search) ||
        (product.category || "").toLowerCase().includes(search);
      const matchesCategory =
        productCategoryFilter === "all" ||
        product.category === productCategoryFilter;
      const matchesStatus =
        productStatusFilter === "all" || product.status === productStatusFilter;
      const stockState =
        product.available_quantity > 0 ? "in-stock" : "out-of-stock";
      const matchesStock =
        productStockFilter === "all" || stockState === productStockFilter;
      return matchesSearch && matchesCategory && matchesStatus && matchesStock;
    });
  }, [
    products,
    productSearchText,
    productCategoryFilter,
    productStatusFilter,
    productStockFilter,
  ]);

  const productPageSize = PRODUCT_PAGE_SIZE;
  const productPageCount = Math.max(
    1,
    Math.ceil(filteredProducts.length / productPageSize),
  );
  const pagedProducts = useMemo(() => {
    const safePage = Math.min(productPage, productPageCount);
    const start = (safePage - 1) * productPageSize;
    return filteredProducts.slice(start, start + productPageSize);
  }, [filteredProducts, productPage, productPageCount]);

  useEffect(() => {
    setProductPage(1);
  }, [
    productSearchText,
    productCategoryFilter,
    productStatusFilter,
    productStockFilter,
  ]);

  const resetProductForm = () => {
    setProductForm({
      product_id: "",
      name: "",
      category: "",
      description: "",
      image_url: "",
      sku_code: "",
      unit_price: 0,
      tax_percentage: 0,
      available_quantity: 0,
      status: "active",
    });
  };

  const uploadProductImage = async (): Promise<string | null> => {
    if (!productImageFile) return null;
    setUploadingProductImage(true);
    try {
      const form = new FormData();
      form.append("file", productImageFile);
      const res = await apiRequest<{ image_url: string }>(
        "/products/upload-image",
        "POST",
        form,
        token,
      );
      return res.image_url;
    } catch (e) {
      notifyError(parseError(e));
      return null;
    } finally {
      setUploadingProductImage(false);
    }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    try {
      let image_url = productForm.image_url;
      if (productImageFile) {
        const uploaded = await uploadProductImage();
        if (!uploaded) return;
        image_url = uploaded;
      }

      if (editingProduct) {
        await apiRequest(`/products/${editingProduct.id}`, "PUT", { ...productForm, image_url, unit_price: convertToINR(Number(productForm.unit_price) || 0) }, token);
        notifySuccess("Product updated");
      } else {
        await apiRequest("/products", "POST", { ...productForm, image_url, unit_price: convertToINR(Number(productForm.unit_price) || 0) }, token);
        notifySuccess("Product saved");
      }

      resetProductForm();
      setProductImageFile(null);
      setEditingProduct(null);
      setShowAddProductForm(false);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  const startEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductForm({
      product_id: product.product_id || "",
      name: product.name || "",
      category: product.category || "",
      description: product.description || "",
      image_url: product.image_url || "",
      sku_code: product.sku_code || "",
      unit_price: convertToDisplay(product.unit_price || 0, product.currency),
      tax_percentage: product.tax_percentage || 0,
      available_quantity: product.available_quantity || 0,
      status: product.status || "active",
    });
    setShowAddProductForm(true);
  };

  const toggleAddProductForm = () => {
    if (showAddProductForm) {
      setEditingProduct(null);
      resetProductForm();
      setProductImageFile(null);
    }
    setShowAddProductForm(!showAddProductForm);
  };

  const deleteProduct = async (id: number) => {
    await apiRequest(`/products/${id}`, "DELETE", undefined, token);
    notifySuccess("Product deleted");
    await authedLoad();
  };

  const updateProductStatus = async (id: number, active: boolean) => {
    const product = products.find((p) => p.id === id);
    if (!product) return;
    await apiRequest(
      `/products/${id}`,
      "PUT",
      {
        ...product,
        status: active ? "active" : "inactive",
      },
      token,
    );
    notifySuccess(`Product status changed to ${active ? "active" : "inactive"}`);
    await authedLoad();
  };

  return {
    productForm,
    setProductForm,
    productImageFile,
    setProductImageFile,
    uploadingProductImage,
    editingProduct,
    setEditingProduct,
    showAddProductForm,
    setShowAddProductForm,
    productSearchText,
    setProductSearchText,
    productCategoryFilter,
    setProductCategoryFilter,
    productStatusFilter,
    setProductStatusFilter,
    productStockFilter,
    setProductStockFilter,
    productPage,
    setProductPage,
    productCategories,
    filteredProducts,
    productPageCount,
    productPageSize,
    pagedProducts,
    uploadProductImage,
    saveProduct,
    startEditProduct,
    toggleAddProductForm,
    deleteProduct,
    updateProductStatus,
  };
}
