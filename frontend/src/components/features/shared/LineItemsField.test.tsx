import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LineItemsField from "./LineItemsField";
import type { Product, QuoteLine } from "@/types";

const product: Product = {
  id: 1,
  product_id: "P-1",
  name: "Banana",
  sku_code: "SKU-B",
  unit_price: 50,
  currency: "INR",
  tax_percentage: 18,
  available_quantity: 10,
  status: "active",
} as Product;

function setup(lines: QuoteLine[]) {
  const onUpdate = vi.fn();
  const onAdd = vi.fn();
  const onRemove = vi.fn();
  render(
    <LineItemsField
      lines={lines}
      activeProducts={[product]}
      onAdd={onAdd}
      onUpdate={onUpdate}
      onRemove={onRemove}
    />
  );
  return { onUpdate, onAdd, onRemove };
}

describe("LineItemsField", () => {
  it("shows empty state with a working Add a product button when there are no lines", () => {
    const { onAdd } = setup([]);
    expect(screen.getByText("Start with your first product")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /add a product/i }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it("clamps quantity to min 1 and ignores non-numeric input", () => {
    const { onUpdate } = setup([{ productId: "1", quantity: 2 }]);
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(onUpdate).toHaveBeenLastCalledWith(0, { quantity: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
    expect(onUpdate).toHaveBeenLastCalledWith(0, { quantity: 1 });

    fireEvent.change(screen.getByLabelText("Quantity"), {
      target: { value: "abc" },
    });
    expect(onUpdate).not.toHaveBeenCalledWith(expect.anything(), { quantity: NaN });
  });

  it("renders the line amount from the selected product price × qty", () => {
    setup([{ productId: "1", quantity: 3 }]);
    expect(screen.getAllByText("₹150").length).toBeGreaterThan(0);
    expect(screen.getByText(/SKU-B/)).toBeTruthy();
  });
});