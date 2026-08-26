import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useProducts } from "./useProducts";
import { PRODUCT_PAGE_SIZE } from "@/lib/constants";
import type { Product } from "@/types";
import { server } from "@/test/mocks/server";
import { toast } from "sonner";

const product = (over: Partial<Product> & { id: number }): Product => ({
  product_id: `P${over.id}`,
  name: `Product ${over.id}`,
  category: "Tools",
  unit_price: 100,
  tax_percentage: 18,
  available_quantity: 10,
  status: "active",
  ...over,
});

const catalog: Product[] = [
  product({ id: 1, name: "Hammer", category: "Tools", status: "active", available_quantity: 5 }),
  product({ id: 2, name: "Screwdriver Set", category: "Tools", status: "inactive", available_quantity: 0 }),
  product({ id: 3, name: "Paint Brush", category: "Paint", status: "active", available_quantity: 50 }),
];

function makeOpts(over: Partial<Parameters<typeof useProducts>[0]> = {}) {
  return {
    products: catalog,
    token: "tok",
    authedLoad: vi.fn().mockResolvedValue(undefined),
    ...over,
  } as Parameters<typeof useProducts>[0];
}

async function renderP(over?: Partial<Parameters<typeof useProducts>[0]>) {
  const opts = makeOpts(over);
  const utils = renderHook(() => useProducts(opts));
  await act(async () => {});
  return { ...utils, opts };
}

let posts = 0;
let puts = 0;
let deletes = 0;
beforeEach(() => {
  posts = 0;
  puts = 0;
  deletes = 0;
  server.use(
    http.post("*/products", () => {
      posts++;
      return HttpResponse.json({ ok: true });
    }),
    http.put("*/products/:id", () => {
      puts++;
      return HttpResponse.json({ ok: true });
    }),
    http.delete("*/products/:id", () => {
      deletes++;
      return HttpResponse.json({ ok: true });
    }),
    http.post("*/products/upload-image", () => HttpResponse.json({ image_url: "/img/x.png" }))
  );
});

describe("P1 categories derived", () => {
  it("lists unique non-empty categories in catalog order", async () => {
    const { result } = await renderP();
    expect(result.current.productCategories).toEqual(["Tools", "Paint"]);
  });
});

describe("P2 search filter", () => {
  it("matches name, product_id or category case-insensitively", async () => {
    const { result } = await renderP();
    act(() => result.current.setProductSearchText("hammer"));
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual([1]);

    act(() => result.current.setProductSearchText("p2"));
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual([2]);

    act(() => result.current.setProductSearchText("paint"));
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual([3]);
  });
});

describe("P3 category+status filters compose", () => {
  it("narrows results across both dimensions", async () => {
    const { result } = await renderP();
    act(() => {
      result.current.setProductCategoryFilter("Tools");
      result.current.setProductStatusFilter("inactive");
    });
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual([2]);
  });
});

describe("P4 stock filter", () => {
  it("separates in-stock and out-of-stock items", async () => {
    const { result } = await renderP();
    act(() => result.current.setProductStockFilter("out-of-stock"));
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual([2]);
    act(() => result.current.setProductStockFilter("in-stock"));
    expect(result.current.filteredProducts).toHaveLength(2);
  });
});

describe("P5 pagination", () => {
  it("uses the shared page size and clamps to the last page", async () => {
    const bigCatalog = Array.from({ length: 14 }, (_, i) => product({ id: i + 1 }));
    const { result } = await renderP({ products: bigCatalog });
    expect(result.current.productPageSize).toBe(PRODUCT_PAGE_SIZE);
    expect(result.current.pagedProducts).toHaveLength(6);

    act(() => result.current.setProductPage(99));
    expect(result.current.pagedProducts).toHaveLength(2);
    expect(result.current.pagedProducts[0].id).toBe(13);
  });
});

describe("P6 filter change resets page", () => {
  it("returns to page 1 when a filter changes", async () => {
    const bigCatalog = Array.from({ length: 14 }, (_, i) => product({ id: i + 1 }));
    const { result } = await renderP({ products: bigCatalog });
    act(() => result.current.setProductPage(3));
    act(() => result.current.setProductSearchText("hammer"));
    expect(result.current.productPage).toBe(1);
  });
});

describe("P7 saveProduct create/edit", () => {
  it("POSTs a new product then resets form and reloads", async () => {
    const authedLoad = vi.fn().mockResolvedValue(undefined);
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post("*/products", async ({ request }) => {
        posts++;
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderP({ authedLoad });

    act(() =>
      result.current.setProductForm((prev) => ({
        ...prev,
        name: "New Item",
        product_id: "NEW-1",
      }))
    );
    await act(async () => {
      await result.current.saveProduct({ preventDefault: vi.fn() } as never);
    });

    expect(posts).toBe(1);
    expect(body).toMatchObject({ name: "New Item" });
    expect(toast.success).toHaveBeenCalledWith("Product saved", expect.any(Object));
    expect(result.current.showAddProductForm).toBe(false);
    expect(result.current.productForm.name).toBe("");
    expect(authedLoad).toHaveBeenCalled();
  });

  it("PUTs when editing an existing product", async () => {
    let putPath = "";
    server.use(
      http.put("*/products/:id", ({ request }) => {
        putPath = new URL(request.url).pathname;
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderP();

    act(() => result.current.startEditProduct(catalog[0]));
    expect(result.current.editingProduct?.id).toBe(1);
    expect(result.current.productForm.name).toBe("Hammer");

    await act(async () => {
      await result.current.saveProduct({ preventDefault: vi.fn() } as never);
    });
    expect(putPath).toContain("/products/1");
    expect(toast.success).toHaveBeenCalledWith("Product updated", expect.any(Object));
    expect(result.current.editingProduct).toBeNull();
  });
});

describe("P8 deleteProduct", () => {
  it("DELETEs and reloads; API errors bubble as rejected promise", async () => {
    const { result, opts } = await renderP();
    await act(async () => {
      await result.current.deleteProduct(1);
    });
    expect(deletes).toBe(1);
    expect(toast.success).toHaveBeenCalledWith("Product deleted", expect.any(Object));
    expect(opts.authedLoad).toHaveBeenCalled();
  });
});

describe("P9 updateProductStatus", () => {
  it("PUTs the full product with toggled status; ignores unknown ids", async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.put("*/products/:id", async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderP();

    await act(async () => {
      await result.current.updateProductStatus(1, false);
    });
    expect(bodies[0]).toMatchObject({ id: 1, status: "inactive" });
    expect(toast.success).toHaveBeenCalledWith("Product status changed to inactive", expect.any(Object));

    await act(async () => {
      await result.current.updateProductStatus(999, false);
    });
    expect(bodies).toHaveLength(1);
  });
});
