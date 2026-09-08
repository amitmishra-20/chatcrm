import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import ChatFeature from "./index";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat",
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuthContext: () => ({
    token: "t",
    role: "customer",
    currentUser: null,
    connectUser: vi.fn(),
    signOut: vi.fn(),
  }),
}));

vi.mock("@/contexts/ChatContext", () => ({
  useChatContext: () => ({
    selectedConversation: null,
    setSelectedConversation: vi.fn(),
    onlineUsers: [],
    isOnline: () => false,
    isSyncing: false,
    chatLoading: false,
    conversationsSidebarOpen: false,
    setConversationsSidebarOpen: vi.fn(),
    chatResults: [],
    setChatResults: vi.fn(),
    searchDebounceRef: { current: null },
    searchChatUsers: async () => [],
    connectUser: vi.fn(),
    handleSendMessage: vi.fn(),
    handleDeleteMessageLocal: vi.fn(),
    handleSendProductCard: vi.fn(),
    draftsCache: {},
    scrollPositionCache: {},
    setDraft: vi.fn(),
    setScrollPosition: vi.fn(),
  }),
}));

vi.mock("@/contexts/ProductsContext", () => ({
  useProductsContext: () => ({ products: [], activeProducts: [], peerProducts: [], requestQuotationForProduct: vi.fn() }),
}));

vi.mock("@/contexts/QuotationsContext", () => ({
  useQuotationsContext: () => ({
    quotations: [],
    offersByQuotation: {},
    saveChatQuotation: vi.fn(),
    quoteLines: [],
    quoteCreateOpen: false,
    respondQuotation: vi.fn(),
    placeCounterOffer: vi.fn(),
    finalizeOffer: vi.fn(),
    confirmOrderFromQuotation: vi.fn(),
    quotationDownloadUrl: "",
    chatQuoteValidity: 0,
    setChatQuoteValidity: vi.fn(),
    chatQuoteDiscount: 0,
    setChatQuoteDiscount: vi.fn(),
    chatQuoteShipping: 0,
    setChatQuoteShipping: vi.fn(),
    chatQuoteLines: [],
    setChatQuoteLines: vi.fn(),
  }),
}));

vi.mock("@/contexts/OrdersInvoicesContext", () => ({
  useOrdersInvoicesContext: () => ({
    handleCreateDirectOrder: vi.fn(),
    invoiceDownloadUrl: "",
    handleRedirectToRecord: vi.fn(),
    orders: [],
    invoices: [],
  }),
}));

function findPanel() {
  const panel = [...document.querySelectorAll("div")].find((el) =>
    el.classList.contains("max-[821px]:z-2"),
  );
  expect(panel).toBeTruthy();
  return panel!;
}

describe("chat layout responsiveness on small desktops / tablets", () => {
  it("conversation panel is a full-width overlay below 822px", () => {
    render(<ChatFeature />);
    const panel = findPanel();
    expect(panel.className).toContain("max-[821px]:absolute");
    expect(panel.className).toContain("max-[821px]:w-full");
  });

  it("conversation panel shrinks responsively on small-desktop/tablet widths (≥822px)", () => {
    render(<ChatFeature />);
    const panel = findPanel();
    const fixed = panel.className.match(/w-\[(\d+)px\]/);
    expect(fixed).toBeTruthy();
    const mid = panel.className.match(/min-\[822px\]:w-\[(\d+)px\]/);
    expect(mid).toBeTruthy();
    expect(Number(mid![1])).toBeLessThan(Number(fixed![1]));
  });

  it("thread area resists overflow at mid sizes", () => {
    render(<ChatFeature />);
    const thread = [...document.querySelectorAll("div")].find((el) =>
      el.classList.contains("max-[821px]:z-1"),
    );
    expect(thread).toBeTruthy();
    expect(thread!.className).toContain("min-w-0");
  });
});