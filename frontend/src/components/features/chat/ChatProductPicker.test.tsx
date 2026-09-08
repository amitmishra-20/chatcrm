import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ChatProductPicker } from "./ChatProductPicker";
import type { Product } from "@/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

const products: Product[] = [
  {
    id: 1,
    product_id: "SKU-1",
    name: "Widget Green",
    category: "Widgets",
    unit_price: 250,
    tax_percentage: 0,
    available_quantity: 10,
    status: "active",
  },
  {
    id: 2,
    product_id: "SKU-2",
    name: "Gadget Blue",
    category: "Gadgets",
    unit_price: 900,
    tax_percentage: 0,
    available_quantity: 5,
    status: "active",
  },
  {
    id: 3,
    product_id: "SKU-3",
    name: "Widget Red",
    category: "Widgets",
    unit_price: 300,
    tax_percentage: 0,
    available_quantity: 0,
    status: "inactive",
  },
];

const peerProducts: Product[] = [
  {
    id: 11,
    product_id: "PEER-1",
    name: "Peer Widget",
    category: "Widgets",
    unit_price: 150,
    tax_percentage: 0,
    available_quantity: 20,
    status: "active",
  },
];

const renderPicker = (props: Partial<Parameters<typeof ChatProductPicker>[0]> = {}) => {
  const onSend = vi.fn();
  const onRequestQuote = vi.fn();
  render(
    <ChatProductPicker
      open
      onClose={vi.fn()}
      products={products}
      peerProducts={peerProducts}
      peerName="Acme Corp"
      formatCurrency={(v) => `Rs. ${v}`}
      onSend={onSend}
      onRequestQuote={onRequestQuote}
      {...props}
    />,
  );
  return { onSend, onRequestQuote };
};

describe("ChatProductPicker", () => {
  it("shows all products and sends only selected ones", () => {
    const { onSend } = renderPicker();

    fireEvent.click(screen.getByRole("button", { name: /widget green/i }));
    fireEvent.click(screen.getByRole("button", { name: /gadget blue/i }));
    fireEvent.click(screen.getByText("Send 2 Products"));

    expect(onSend).toHaveBeenCalledWith([products[0], products[1]]);
  });

  it("filters by search text", () => {
    renderPicker();
    fireEvent.change(screen.getByPlaceholderText("Search products…"), {
      target: { value: "green" },
    });
    expect(screen.getByText("Widget Green")).toBeTruthy();
    expect(screen.queryByText("Gadget Blue")).toBeNull();
  });

  it("filters by category chip", () => {
    renderPicker();
    fireEvent.click(screen.getAllByRole("button", { name: "Widgets" })[0]);
    expect(screen.getByText("Widget Green")).toBeTruthy();
    expect(screen.queryByText("Gadget Blue")).toBeNull();
  });

  it("selects and clears all filtered products", () => {
    const { onSend } = renderPicker();

    fireEvent.click(screen.getByText("Select all"));
    fireEvent.click(screen.getByText("Send 3 Products"));
    expect(onSend).toHaveBeenCalledWith(products);

    renderPicker();
    fireEvent.click(screen.getByText("Select all"));
    expect(screen.getAllByRole("button", { name: "Clear all" }).length > 0).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear all" })[0]);
    expect(screen.getAllByText("No products selected").length > 0).toBeTruthy();
  });

  it("shows empty state when neither catalog has products", () => {
    renderPicker({ products: [], peerProducts: [] });
    expect(screen.getByText("No products available")).toBeTruthy();
  });

  it("shows empty state for the send view when my catalog is empty", () => {
    renderPicker({ products: [], showToggle: true });
    fireEvent.click(screen.getByText("My Products"));
    expect(screen.getByText("No products yet")).toBeTruthy();
  });

  it("shows peer products as cards with categories for the customer view", () => {
    const { onRequestQuote } = renderPicker({ products: [] });

    expect(screen.getByText("Peer Widget")).toBeTruthy();
    expect(screen.queryByText("Widget Green")).toBeNull();
    expect(screen.queryByPlaceholderText("Search products…")).toBeNull();
    expect(screen.getByText("In stock · 20")).toBeTruthy();
    fireEvent.click(screen.getByText("Get Quote"));
    expect(onRequestQuote).toHaveBeenCalledWith(peerProducts[0]);
  });

  it("shows a toggle when both parties are businesses and switches views", () => {
    renderPicker({ showToggle: true });

    expect(screen.getByText("My Products")).toBeTruthy();
    expect(screen.getByText("Acme Corp's Products")).toBeTruthy();
    expect(screen.getByText("Widget Green")).toBeTruthy();

    fireEvent.click(screen.getByText("Acme Corp's Products"));
    expect(screen.getByText("Peer Widget")).toBeTruthy();
    expect(screen.queryByText("Widget Green")).toBeNull();
  });
});