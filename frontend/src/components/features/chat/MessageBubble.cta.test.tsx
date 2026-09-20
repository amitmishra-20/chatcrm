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
        { product_id: "PA", id: 101, business_id: 1, name: "Alpha", unit_price: 10, sku_code: "SKU-A", image_url: "" },
        { product_id: "PB", id: 202, business_id: 1, name: "Beta", unit_price: 20, sku_code: "SKU-B", image_url: "" },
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
  it("Create Quotation calls onCreateQuotation with the card items when user is sender", () => {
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

  it("Create Order calls onCreateOrder with the card items when user is sender", () => {
    const onCreateOrder = vi.fn();
    const { getAllByText } = render(<MessageBubble {...baseProps} onCreateOrder={onCreateOrder} />);
    fireEvent.click(getAllByText("Create Order")[0]);
    expect(onCreateOrder).toHaveBeenCalledTimes(1);
    const [items] = onCreateOrder.mock.calls[0];
    expect(items).toHaveLength(2);
    expect(items.map((i: { id: number }) => i.id)).toEqual([101, 202]);
  });

  it("recipient business user gets Request Quote, not Create buttons when receiving products from another business", () => {
    const onCreateQuotation = vi.fn();
    const onCreateOrder = vi.fn();
    const onRequestQuotation = vi.fn();
    // Current user is recipient (id: 2), sender is id: 1. Both are business users.
    const { getByText, queryByText } = render(
      <MessageBubble
        {...baseProps}
        currentUser={{ id: 2 } as never}
        role="business"
        onCreateQuotation={onCreateQuotation}
        onCreateOrder={onCreateOrder}
        onRequestQuotation={onRequestQuotation}
      />
    );
    expect(getByText("Request Quote")).toBeTruthy();
    expect(queryByText("Create Quotation")).toBeNull();
    expect(queryByText("Create Order")).toBeNull();

    fireEvent.click(getByText("Request Quote"));
    expect(onRequestQuotation).toHaveBeenCalledTimes(1);
  });

  it("forwarded product card hides Create buttons from a non-owner sharer", () => {
    const onCreateQuotation = vi.fn();
    const onCreateOrder = vi.fn();
    // Current user (2) re-shared a card that belongs to business 1 -> isMe is true but not the product owner
    const { getByText, queryByText } = render(
      <MessageBubble
        {...baseProps}
        messages={[{ ...msg(7), sender_id: 2 }]}
        currentUser={{ id: 2 } as never}
        role="business"
        onCreateQuotation={onCreateQuotation}
        onCreateOrder={onCreateOrder}
      />
    );
    expect(queryByText("Create Quotation")).toBeNull();
    expect(queryByText("Create Order")).toBeNull();
    expect(getByText("Request Quote")).toBeTruthy();
  });

  it("recipient business user sees Accept and Reject on received quotation in B2B", () => {
    const onRespondQuotation = vi.fn();
    const quotationMsg: MessageView = {
      id: 99,
      conversation_id: 7,
      sender_id: 1,
      recipient_id: 2,
      content: JSON.stringify({
        type: "quotation",
        quotation_id: 10,
        quotation_number: "QTN-010",
        status: "sent",
        total_value: 500,
        validity_date: "2026-12-31",
      }),
      message_type: "quotation",
      created_at: "",
      is_read: false,
      parsed: {
        type: "quotation",
        text: "",
        reactions: {},
        quotation_id: 10,
        quotation_number: "QTN-010",
        status: "sent",
        total_value: 500,
        validity_date: "2026-12-31",
        invoice_number: "",
      },
    } as unknown as MessageView;

    const b2bQuotation = {
      id: 10,
      quotation_number: "QTN-010",
      customer_id: 2,
      business_id: 1,
      status: "sent",
      total_value: 500,
      has_negotiation: false,
    };

    // Render as recipient Biz 2 (customer_id: 2, role: "business")
    const { getByText } = render(
      <MessageBubble
        {...baseProps}
        messages={[quotationMsg]}
        currentUser={{ id: 2 } as never}
        role="business"
        quotations={[b2bQuotation as never]}
        onRespondQuotation={onRespondQuotation}
      />
    );

    expect(getByText("Accept")).toBeTruthy();
    expect(getByText("Reject")).toBeTruthy();

    fireEvent.click(getByText("Accept"));
    expect(onRespondQuotation).toHaveBeenCalledWith(10, "accept");
  });

  it("sender business user does NOT see Accept or Reject on their own newly sent quotation", () => {
    const quotationMsg: MessageView = {
      id: 99,
      conversation_id: 7,
      sender_id: 1,
      recipient_id: 2,
      content: JSON.stringify({
        type: "quotation",
        quotation_id: 10,
        quotation_number: "QTN-010",
        status: "sent",
        total_value: 500,
        validity_date: "2026-12-31",
      }),
      message_type: "quotation",
      created_at: "",
      is_read: false,
      parsed: {
        type: "quotation",
        text: "",
        reactions: {},
        quotation_id: 10,
        quotation_number: "QTN-010",
        status: "sent",
        total_value: 500,
        validity_date: "2026-12-31",
        invoice_number: "",
      },
    } as unknown as MessageView;

    const b2bQuotation = {
      id: 10,
      quotation_number: "QTN-010",
      customer_id: 2,
      business_id: 1,
      status: "sent",
      total_value: 500,
      has_negotiation: false,
    };

    // Render as sender Biz 1 (business_id: 1, role: "business")
    const { queryByText } = render(
      <MessageBubble
        {...baseProps}
        messages={[quotationMsg]}
        currentUser={{ id: 1 } as never}
        role="business"
        quotations={[b2bQuotation as never]}
      />
    );

    expect(queryByText("Accept")).toBeNull();
    expect(queryByText("Reject")).toBeNull();
  });

  it("single product card (payload nested under products[0]) renders name, sku and price", () => {
    const singleMsg = msg(8);
    singleMsg.content = JSON.stringify({ type: "product", content: "single", products: [{ product_id: "PS", id: 303, business_id: 1, name: "Solo", unit_price: 50, sku_code: "SKU-S", image_url: "", currency: "INR" }] });
    singleMsg.parsed = { ...singleMsg.parsed, id: undefined, products: [{ product_id: "PS", id: 303, business_id: 1, name: "Solo", unit_price: 50, sku_code: "SKU-S", image_url: "", currency: "INR" }] };
    const { getByText } = render(
      <MessageBubble {...baseProps} messages={[singleMsg as unknown as MessageView]} role="business" />
    );
    expect(getByText("Solo")).toBeTruthy();
    expect(getByText(/SKU-S/)).toBeTruthy();
    expect(getByText("Rs50")).toBeTruthy();
    expect(getByText("Create Quotation")).toBeTruthy();
  });

  it("single product card Create Quotation passes the real product id (no phantom 0)", () => {
    const singleMsg = msg(8);
    singleMsg.content = JSON.stringify({ type: "product", content: "single", products: [{ product_id: "PS", id: 303, business_id: 1, name: "Solo", unit_price: 50, sku_code: "SKU-S", image_url: "", currency: "INR" }] });
    singleMsg.parsed = { ...singleMsg.parsed, id: undefined, products: [{ product_id: "PS", id: 303, business_id: 1, name: "Solo", unit_price: 50, sku_code: "SKU-S", image_url: "", currency: "INR" }] };
    const onCreateQuotation = vi.fn();
    const { getByText } = render(
      <MessageBubble {...baseProps} messages={[singleMsg as unknown as MessageView]} role="business" onCreateQuotation={onCreateQuotation} />
    );
    fireEvent.click(getByText("Create Quotation"));
    expect(onCreateQuotation).toHaveBeenCalledTimes(1);
    const [items] = onCreateQuotation.mock.calls[0];
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe(303);
    expect(items[0].product_id).toBe("PS");
    expect(items[0].sku).toBe("SKU-S");
  });

  it("resolves missing currency of legacy product cards from the catalog", () => {
    const formatCurrency = vi.fn((v: number, c?: string) => `Rs${v}`);
    const legacy = msg(9);
    legacy.parsed = {
      ...legacy.parsed,
      products: legacy.parsed.products!.map(({ currency: _c, ...rest }) => ({ ...rest })),
    };
    render(
      <MessageBubble
        {...baseProps}
        messages={[legacy as unknown as MessageView]}
        formatCurrency={formatCurrency}
        resolveCardCurrency={(p) => (p.product_id === "PA" ? "INR" : undefined)}
      />
    );
    expect(formatCurrency).toHaveBeenCalledWith(10, "INR");
    expect(formatCurrency).toHaveBeenCalledWith(20, undefined);
  });
});