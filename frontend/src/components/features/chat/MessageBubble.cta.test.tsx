import { describe, it, expect, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { MessageBubble, type MessageView } from "./MessageBubble";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/chat",
}));

vi.mock("@/lib/utils", async (orig) => {
  const mod = await orig<typeof import("@/lib/utils")>();
  return { ...mod, cn: (...a: unknown[]) => a.filter(Boolean).join(" ") };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

function msg(id: number): MessageView {
  return {
    id,
    conversation_id: 7,
    sender_id: 1,
    recipient_id: 2,
    content: JSON.stringify({
      type: "product",
      content: "A, B shared",
      products: [
        { product_id: "PA", id: 101, business_id: 1, name: "Alpha", unit_price: 10, sku_code: "SKU-A", image_url: "" },
        { product_id: "PB", id: 202, business_id: 1, name: "Beta", unit_price: 20, sku_code: "SKU-B", image_url: "" },
      ],
    }),
    message_type: "text",
    created_at: "",
    is_read: false,
    parsed: {
      type: "product",
      content: "A, B shared",
      text: "",
      reactions: {},
      quotation_id: 0,
      quotation_number: "",
      invoice_number: "",
      id: 101,
      products: [
        { product_id: "PA", id: 101, name: "Alpha", unit_price: 10, sku_code: "SKU-A", image_url: "" },
        { product_id: "PB", id: 202, name: "Beta", unit_price: 20, sku_code: "SKU-B", image_url: "" },
      ],
    },
  } as unknown as MessageView;
}

const baseProps = {
  messages: [msg(5)],
  visibleLimit: 50,
  onLoadMore: vi.fn(),
  filteredCount: 1,
  currentUser: { id: 1 } as never,
  chatLoading: false,
  quotations: [],
  offersByQuotation: {},
  formatCurrency: (v: number) => `Rs${v}`,
  statusTone: () => "secondary" as const,
  onRequestQuotation: vi.fn(),
  role: "business",
  onReplyMessage: vi.fn(),
  onForwardMessage: vi.fn(),
  onOpenForwardModal: vi.fn(),
  onDeleteMessage: vi.fn(),
  activeMessageMenu: null,
  onSetActiveMessageMenu: vi.fn(),
  onReactToMessage: vi.fn(),
  counterAmount: {},
  onSetCounterAmount: vi.fn(),
  counterComment: {},
  onSetCounterComment: vi.fn(),
  showCounterBox: {},
  onToggleCounterBox: vi.fn(),
  onSubmitCounterOffer: vi.fn(),
  deliveryAddr: {},
  onSetDeliveryAddr: vi.fn(),
  showAddrBox: {},
  onToggleAddrBox: vi.fn(),
  onSubmitConfirmOrder: vi.fn(),
  onRespondQuotation: vi.fn(),
  onFinalizeOffer: vi.fn(),
  token: "t",
  selectedConversation: 7,
  conversations: [],
  onCreateQuotation: vi.fn(),
  onCreateOrder: vi.fn(),
};

describe("product card CTAs", () => {
  it("Create Quotation calls onCreateQuotation with the card items", () => {
    const onCreateQuotation = vi.fn();
    const { getAllByText } = render(<MessageBubble {...baseProps} role="business" onCreateQuotation={onCreateQuotation} />);
    fireEvent.click(getAllByText("Create Quotation")[0]);
    expect(onCreateQuotation).toHaveBeenCalledTimes(1);
    const [items] = onCreateQuotation.mock.calls[0];
    expect(items).toHaveLength(2);
    expect(items.map((i: { id: number }) => i.id)).toEqual([101, 202]);
  });

  it("customer role gets Request Quote, not Create buttons", () => {
    const onCreateQuotation = vi.fn();
    const { getByText, queryByText } = render(<MessageBubble {...baseProps} role="customer" onCreateQuotation={onCreateQuotation} />);
    expect(getByText("Request Quote")).toBeTruthy();
    expect(queryByText("Create Quotation")).toBeNull();
  });

  it("Create Order calls onCreateOrder with the card items", () => {
    const onCreateOrder = vi.fn();
    const { getAllByText } = render(<MessageBubble {...baseProps} onCreateOrder={onCreateOrder} />);
    fireEvent.click(getAllByText("Create Order")[0]);
    expect(onCreateOrder).toHaveBeenCalledTimes(1);
    const [items] = onCreateOrder.mock.calls[0];
    expect(items.map((i: { id: number }) => i.id)).toEqual([101, 202]);
  });
});