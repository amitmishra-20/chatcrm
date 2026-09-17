import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { useUIStore } from "@/stores/uiStore";
import DashboardShell from "./DashboardShell";

const mocks = vi.hoisted(() => ({
  signOut: vi.fn(),
  setSignOutOpen: vi.fn(),
  role: "business",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuthContext: () => ({
    currentUser: { id: 1, username: "owner", display_name: "Alex Owner", profile_pic_url: "" },
    role: mocks.role,
    signOut: mocks.signOut,
  }),
}));

vi.mock("@/contexts/UIContext", () => ({
  useUIContext: () => ({
    tabs: ["overview", "chat", "products", "quotations", "orders", "invoices", "customers", "profile", "notifications", "search"],
  }),
}));

vi.mock("@/contexts/ProductsContext", () => ({
  useProductsContext: () => ({ toggleAddProductForm: vi.fn() }),
}));

vi.mock("@/contexts/QuotationsContext", () => ({
  useQuotationsContext: () => ({ quotations: [], setQuoteCreateOpen: vi.fn() }),
}));

vi.mock("@/contexts/OrdersInvoicesContext", () => ({
  useOrdersInvoicesContext: () => ({ orders: [] }),
}));

vi.mock("@/components/features/shell/SearchModal", () => ({
  SearchModal: () => null,
}));

beforeEach(() => {
  mocks.signOut.mockReset();
  mocks.setSignOutOpen.mockReset();
  useUIStore.getState().setSignOutOpen(false);
});

function renderShell() {
  return render(
    <DashboardShell>
      <div>page content</div>
    </DashboardShell>,
  );
}

describe("DashboardShell role-gated navigation", () => {
  it("customer sees no Products or Customers tabs", () => {
    mocks.role = "customer";
    const { container } = renderShell();
    const sidebar = container.querySelector("aside")!;
    expect(within(sidebar).queryByText("Products")).toBeNull();
    expect(within(sidebar).queryByText("Customers")).toBeNull();
    expect(within(sidebar).getByText("Quotations")).toBeInTheDocument();
    expect(within(sidebar).getByText("Orders")).toBeInTheDocument();
    expect(within(sidebar).getByText("Invoices")).toBeInTheDocument();
  });

  it("business sees Products and Customers tabs", () => {
    mocks.role = "business";
    const { container } = renderShell();
    const sidebar = container.querySelector("aside")!;
    expect(within(sidebar).getAllByText("Products").length).toBeGreaterThan(0);
    expect(within(sidebar).getAllByText("Customers").length).toBeGreaterThan(0);
  });
});

describe("DashboardShell desktop sidebar account menu", () => {
  it("renders a profile menu trigger at the end of the desktop sidebar", () => {
    const { container } = renderShell();
    const sidebar = container.querySelector("aside");
    expect(sidebar).toBeTruthy();
    expect(sidebar!.className).toContain("max-[821px]:hidden");
    expect(within(sidebar!).getByRole("button", { name: "Open account menu" })).toBeInTheDocument();
  });

  it("opens the account menu popup with theme/colour controls and sign out", () => {
    const { container } = renderShell();
    const sidebar = container.querySelector("aside")!;

    expect(within(sidebar).queryByText("Colour")).not.toBeInTheDocument();
    fireEvent.click(within(sidebar).getByRole("button", { name: "Open account menu" }));

    expect(within(sidebar).getByText("Theme")).toBeInTheDocument();
    expect(within(sidebar).getByText("Colour")).toBeInTheDocument();
    expect(within(sidebar).getByText("Sign out")).toBeInTheDocument();
  });

  it("signing out from the profile popup asks for confirmation first", () => {
    const { container } = renderShell();
    const sidebar = container.querySelector("aside")!;

    fireEvent.click(within(sidebar).getByRole("button", { name: "Open account menu" }));
    fireEvent.click(within(sidebar).getByText("Sign out"));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Sign out?")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Sign out" }));
    expect(mocks.signOut).toHaveBeenCalled();
  });
});