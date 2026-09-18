import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { AuthContext } from "@/contexts/AuthContext";
import { OrdersInvoicesContext, type OrdersInvoicesContextValue } from "@/contexts/OrdersInvoicesContext";
import type { Invoice, Order, Role, User } from "@/types";
import InvoicesTab from "./index";

const order: Order = {
  id: 1,
  order_id: "ORD-1",
  tracking_number: "TRK-1",
  customer_id: 2,
  business_id: 1,
  total_amount: 500,
  status: "confirmed",
};

const invoice: Invoice = {
  id: 1,
  invoice_number: "INV-1",
  order_id: 1,
  payment_status: "pending",
  grand_total: 500,
  amount_paid: 0,
  balance_due: 500,
  customer_details: { name: "Buyer Co", email: "buyer@co.com" },
};

function inviteValue(me: number, role: string, invoiceState: Invoice[] = [invoice], orderState: Order[] = [order]) {
  return {
    orders: orderState,
    setOrders: vi.fn(),
    filteredOrders: orderState,
    boardOrders: {},
    orderFilter: "all",
    setOrderFilter: vi.fn(),
    orderView: "list",
    setOrderView: vi.fn(),
    orderStatuses: [],
    cancellationConfirm: null,
    setCancellationConfirm: vi.fn(),
    handleCreateDirectOrder: vi.fn(),
    updateOrderStatus: vi.fn(),
    handleConfirmCancellation: vi.fn(),
    handleRedirectToRecord: vi.fn(),
    invoices: invoiceState,
    setInvoices: vi.fn(),
    invoiceOrderId: "",
    setInvoiceOrderId: vi.fn(),
    eligibleOrdersForInvoice: [],
    generateInvoice: vi.fn(),
    invoiceDownloadUrl: () => "/invoices/public/INV-1/pdf",
    shareInvoice: vi.fn(),
    sharingInvoiceId: null,
    setSharingInvoiceId: vi.fn(),
    shareInvoiceToCustomer: vi.fn(),
    shareInvoiceViaEmail: vi.fn(),
    payingInvoice: null,
    setPayingInvoice: vi.fn(),
    payAmount: "",
    setPayAmount: vi.fn(),
    paymentMethod: "UPI",
    setPaymentMethod: vi.fn(),
    submitPayment: vi.fn(),
    updateInvoicePaymentStatus: vi.fn(),
  } as unknown as OrdersInvoicesContextValue;
}

function renderTab(user: User) {
  return render(
    <AuthContext.Provider
      value={{
        token: "t",
        role: user.role as Role,
        currentUser: user,
        setCurrentUser: vi.fn(),
        signOut: vi.fn(),
        authHydrated: true,
      }}
    >
      <OrdersInvoicesContext.Provider value={inviteValue(user.id, user.role)}>
        <InvoicesTab />
      </OrdersInvoicesContext.Provider>
    </AuthContext.Provider>
  );
}

describe("invoices tab role gating", () => {
  // Scope to table rows: the filter toolbar's Select lives outside any <tr>,
  // so matching inside a row isolates the per-invoice status Select.
  const hasStatusSelect = (container: HTMLElement) =>
    Array.from(container.querySelectorAll("tr")).some((row) => row.querySelector('[data-slot="select-trigger"]'));

  it("seller business sees status Select and Pay-hide for own sent invoice", () => {
    const { getByText, container, queryByText } = renderTab({ id: 1, role: "business" } as User);
    expect(getByText("Sent")).toBeTruthy();
    expect(hasStatusSelect(container)).toBe(true);
    expect(queryByText("Pay")).toBeNull();
  });

  it("buyer business (customer side) sees Pay button, no status Select, Received badge", () => {
    const { getByText, container, queryByText } = renderTab({ id: 2, role: "business" } as User);
    expect(getByText("Received")).toBeTruthy();
    expect(getByText("Pay")).toBeTruthy();
    expect(hasStatusSelect(container)).toBe(false);
    expect(queryByText("Sent")).toBeNull();
  });

  it("customer buyer sees Pay button and no status Select", () => {
    const { getByText, container } = renderTab({ id: 2, role: "customer" } as User);
    expect(getByText("Pay")).toBeTruthy();
    expect(hasStatusSelect(container)).toBe(false);
  });

  it("admin sees status Select and no direction badge", () => {
    const { container, queryByText } = renderTab({ id: 9, role: "admin" } as User);
    expect(hasStatusSelect(container)).toBe(true);
    expect(queryByText("Received")).toBeNull();
    expect(queryByText("Sent")).toBeNull();
  });
});