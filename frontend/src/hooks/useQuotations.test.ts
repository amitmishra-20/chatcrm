import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useQuotations } from "./useQuotations";
import { apiRequest, apiUrl } from "@/lib/api";
import { parseError } from "@/lib/helpers";
import type { Product, ProfileDraft, ChatSearchUser } from "@/types";
import { server } from "@/test/mocks/server";

const product = (id: number, price: number, tax = 10): Product => ({
  id,
  product_id: `P${id}`,
  name: `Product ${id}`,
  category: "cat",
  unit_price: price,
  tax_percentage: tax,
  available_quantity: 100,
  status: "active",
});

const profileForm = { default_address: "1 Main St" } as unknown as ProfileDraft;

const notifySuccess = vi.fn();
const notifyWarning = vi.fn();
const notifyError = vi.fn();

function makeOpts(over: Partial<Parameters<typeof useQuotations>[0]> = {}) {
  return {
    token: "tok",
    currentUser: { id: 1 } as never,
    selectedConversation: 7 as number | null,
    products: [product(5, 100)],
    activeProducts: [product(5, 100)],
    profileForm,
    searchUsers: vi.fn().mockResolvedValue([]),
    authedLoad: vi.fn().mockResolvedValue(undefined),
    notifySuccess,
    notifyWarning,
    notifyError,
    parseError,
    apiRequest,
    apiUrl,
    ...over,
  } as Parameters<typeof useQuotations>[0];
}

async function renderQ(over?: Partial<Parameters<typeof useQuotations>[0]>) {
  const opts = makeOpts(over);
  const utils = renderHook(() => useQuotations(opts));
  await act(async () => {});
  return { ...utils, opts };
}

let quotePosts = 0;
beforeEach(() => {
  quotePosts = 0;
  localStorage.removeItem("chatcrm_quote_draft");
  server.use(
    http.post("*/quotations", async ({ request }) => {
      quotePosts++;
      await request.json();
      return HttpResponse.json({ quotation_id: 9, quotation_number: "Q-9", total: 240 });
    }),
    http.post("*/chat/conversations/:id/quotations", () => HttpResponse.json({ ok: true })),
    http.post("*/quotations/:id/respond", () => HttpResponse.json({ ok: true })),
    http.post("*/quotations/:id/negotiate", () => HttpResponse.json({ ok: true })),
    http.post("*/quotations/:id/finalize", () => HttpResponse.json({ ok: true })),
    http.post("*/quotations/:id/confirm-order", () => HttpResponse.json({ ok: true })),
    http.patch("*/invoices/:id/payment-status", () => HttpResponse.json({ ok: true })),
    http.get("*/quotations/:id/negotiations", () => HttpResponse.json([{ id: 77 }]))
  );
});

describe("Q1 draft persistence", () => {
  it("persists lines to localStorage and restores on remount", async () => {
    const first = await renderQ();
    act(() => first.result.current.setQuoteLines([{ productId: "5", quantity: 3 }]));
    expect(JSON.parse(localStorage.getItem("chatcrm_quote_draft")!)).toEqual([{ productId: "5", quantity: 3 }]);

    const second = await renderQ();
    expect(second.result.current.quoteLines).toEqual([{ productId: "5", quantity: 3 }]);
  });

  it("normalizes legacy numeric product ids from the draft to strings", async () => {
    localStorage.setItem("chatcrm_quote_draft", JSON.stringify([{ productId: 5, quantity: 2 }]));
    const { result } = await renderQ();
    expect(result.current.quoteLines).toEqual([{ productId: "5", quantity: 2 }]);
  });

  it("falls back to a blank line on a malformed draft", async () => {
    localStorage.setItem("chatcrm_quote_draft", "{not json");
    const { result } = await renderQ();
    expect(result.current.quoteLines).toEqual([{ productId: "", quantity: 1 }]);
  });
});

describe("Q2 line helpers", () => {
  it("updateLine patches one line; addLine appends; removeLine drops by index", async () => {
    const { result } = await renderQ();
    const setLines = result.current.setQuoteLines;

    act(() => result.current.updateLine(0, { productId: "5", quantity: 2 }, setLines));
    expect(result.current.quoteLines).toEqual([{ productId: "5", quantity: 2 }]);

    act(() => result.current.addLine(setLines));
    expect(result.current.quoteLines).toHaveLength(2);

    act(() => result.current.removeLine(0, setLines));
    expect(result.current.quoteLines).toEqual([{ productId: "", quantity: 1 }]);
  });
});

describe("Q3 quotePreview math", () => {
  it("computes gross/tax/total with shipping and discount", async () => {
    const { result } = await renderQ();
    act(() => {
      result.current.setQuoteLines([{ productId: "5", quantity: 2 }]);
      result.current.setQuoteShipping(30);
      result.current.setQuoteDiscount(10);
    });
    // gross=200, tax=20, total=200+20+30-10
    expect(result.current.quotePreview).toEqual({ gross: 200, tax: 20, shipping: 30, total: 240 });
  });

  it("overrides product tax rate when quoteTax is set", async () => {
    const { result } = await renderQ();
    act(() => {
      result.current.setQuoteLines([{ productId: "5", quantity: 2 }]);
      result.current.setQuoteTax(18);
      result.current.setQuoteShipping(30);
      result.current.setQuoteDiscount(10);
    });
    // gross=200, tax=36, total=200+36+30-10 = 256
    expect(result.current.quotePreview).toEqual({ gross: 200, tax: 36, shipping: 30, total: 256 });
  });

  it("ignores invalid or unknown-product lines", async () => {
    const { result } = await renderQ();
    act(() => {
      result.current.setQuoteLines([
        { productId: "", quantity: 5 },
        { productId: "999", quantity: 2 },
        { productId: "5", quantity: 0 },
      ]);
    });
    expect(result.current.quotePreview.gross).toBe(0);
  });
});

describe("Q4 saveQuotation guard rails", () => {
  it("warns instead of POSTing without a customer in registered mode", async () => {
    const { result } = await renderQ();
    await act(async () => {
      result.current.setQuoteLines([{ productId: "5", quantity: 1 }]);
    });
    await act(async () => {
      result.current.saveQuotation({ preventDefault: vi.fn() } as never);
    });
    expect(notifyWarning).toHaveBeenCalledWith("Select a customer first");
    expect(quotePosts).toBe(0);
  });

  it("warns when there are no valid product lines", async () => {
    const { result } = await renderQ();
    act(() => result.current.setSelectedQuoteCustomer({ id: 3 } as ChatSearchUser));
    await act(async () => {
      result.current.saveQuotation({ preventDefault: vi.fn() } as never);
    });
    expect(notifyWarning).toHaveBeenCalledWith("Add at least one valid product line");
    expect(quotePosts).toBe(0);
  });

  it("external mode requires name and mobile", async () => {
    const { result } = await renderQ();
    act(() => {
      result.current.setQuoteCreationMode("external");
      result.current.setQuoteLines([{ productId: "5", quantity: 1 }]);
    });
    await act(async () => {
      result.current.saveQuotation({ preventDefault: vi.fn() } as never);
    });
    expect(notifyWarning).toHaveBeenCalledWith("Enter external customer name");

    await act(async () => {
      result.current.setQuoteExtName("Ravi");
    });
    await act(async () => {
      result.current.saveQuotation({ preventDefault: vi.fn() } as never);
    });
    expect(notifyWarning).toHaveBeenCalledWith("Enter external customer WhatsApp number");
    expect(quotePosts).toBe(0);
  });
});

describe("Q5 saveQuotation success (registered)", () => {
  it("POSTs the payload, resets inputs and reloads data", async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.post("*/quotations", async ({ request }) => {
        quotePosts++;
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ quotation_id: 9, quotation_number: "Q-9", total: 240 });
      })
    );
    const authedLoad = vi.fn().mockResolvedValue(undefined);
    const { result } = await renderQ({ authedLoad });

    act(() => {
      result.current.setSelectedQuoteCustomer({ id: 3 } as ChatSearchUser);
      result.current.setQuoteLines([{ productId: "5", quantity: 2 }]);
      result.current.setQuoteDiscount(10);
      result.current.setQuoteShipping(30);
    });
    await act(async () => {
      result.current.saveQuotation({ preventDefault: vi.fn() } as never);
    });

    expect(capturedBody).toMatchObject({
      items: [{ product_id: 5, quantity: 2 }],
      discount: 10,
      shipping_charges: 30,
      customer_id: 3,
    });
    expect(notifySuccess).toHaveBeenCalledWith("Quotation generated successfully");
    expect(result.current.quoteLines).toEqual([{ productId: "", quantity: 1 }]);
    expect(result.current.selectedQuoteCustomer).toBeNull();
    expect(authedLoad).toHaveBeenCalled();
  });
});

describe("Q6 external mode WhatsApp handoff", () => {
  it("opens a wa.me link with the number and PDF url after success", async () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const { result } = await renderQ();

    act(() => {
      result.current.setQuoteCreationMode("external");
      result.current.setQuoteExtName("Ravi");
      result.current.setQuoteExtMobile("9876543210");
      result.current.setQuoteLines([{ productId: "5", quantity: 2 }]);
    });
    await act(async () => {
      result.current.saveQuotation({ preventDefault: vi.fn() } as never);
    });

    expect(openSpy).toHaveBeenCalledTimes(1);
    const url = openSpy.mock.calls[0][0] as string;
    expect(url).toContain("https://api.whatsapp.com/send?phone=");
    expect(decodeURIComponent(url)).toContain("Q-9");
    expect(decodeURIComponent(url)).toContain("/quotations/public/9/pdf");
    openSpy.mockRestore();
  });
});

describe("Q7 saveChatQuotation", () => {
  it("requires items, then posts into the conversation and resets chat draft", async () => {
    const { result } = await renderQ();
    await act(async () => {
      result.current.saveChatQuotation();
    });
    expect(notifyWarning).toHaveBeenCalledWith("Add at least one product item");

    let postedPath = "";
    server.use(
      http.post("*/chat/conversations/:id/quotations", ({ request }) => {
        postedPath = new URL(request.url).pathname;
        return HttpResponse.json({ ok: true });
      })
    );
    await act(async () => {
      result.current.setChatQuoteLines([{ productId: "5", quantity: 4 }]);
    });
    await act(async () => {
      await result.current.saveChatQuotation();
    });
    expect(postedPath).toContain("/chat/conversations/7/quotations");
    expect(notifySuccess).toHaveBeenCalledWith("Quotation shared in chat");
    expect(result.current.chatQuoteLines).toEqual([{ productId: "", quantity: 1 }]);
  });

  it("calls onQuotationCreated when chat_message is returned from quotation save", async () => {
    const onQuotationCreated = vi.fn();
    server.use(
      http.post("*/chat/conversations/:id/quotations", () =>
        HttpResponse.json({ ok: true, chat_message: { id: 88, message_type: "quotation" } })
      )
    );
    const { result } = await renderQ({ onQuotationCreated });
    await act(async () => {
      result.current.setChatQuoteLines([{ productId: "5", quantity: 1 }]);
    });
    await act(async () => {
      await result.current.saveChatQuotation();
    });
    expect(onQuotationCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: 88, message_type: "quotation" }),
      7
    );
  });

  it("no-ops without an open conversation", async () => {
    const { result } = await renderQ({ selectedConversation: null });
    await act(async () => {
      result.current.setChatQuoteLines([{ productId: "5", quantity: 4 }]);
    });
    await act(async () => {
      await result.current.saveChatQuotation();
    });
    expect(notifySuccess).not.toHaveBeenCalledWith("Quotation shared in chat");
  });
});

describe("Q8 respondQuotation", () => {
  it("blocks negotiate without amount; posts accept/negotiate payloads", async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post("*/quotations/:id/respond", async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderQ();

    await act(async () => {
      await result.current.respondQuotation(42, "negotiate");
    });
    expect(notifyWarning).toHaveBeenCalledWith("Enter a valid proposed amount to negotiate");
    expect(bodies).toHaveLength(0);

    await act(async () => {
      await result.current.respondQuotation(42, "accept");
    });
    expect(bodies.at(-1)).toMatchObject({ action: "accept" });
    expect(notifySuccess).toHaveBeenCalledWith("Quotation accepted");

    await act(async () => {
      result.current.setOfferAmount((prev) => ({ ...prev, 42: 150 }));
    });
    await act(async () => {
      await result.current.respondQuotation(42, "negotiate");
    });
    expect(bodies.at(-1)).toMatchObject({ action: "negotiate", proposed_amount: 150 });
  });
});

describe("Q9 counter offers + finalize", () => {
  it("placeCounterOffer validates amount and posts; finalizeOffer posts negotiation id", async () => {
    const negotiateBodies: unknown[] = [];
    const finalizeBodies: unknown[] = [];
    server.use(
      http.post("*/quotations/:id/negotiate", async ({ request }) => {
        negotiateBodies.push(await request.json());
        return HttpResponse.json({ ok: true });
      }),
      http.post("*/quotations/:id/finalize", async ({ request }) => {
        finalizeBodies.push(await request.json());
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderQ();

    await act(async () => {
      await result.current.placeCounterOffer(42);
    });
    expect(notifyWarning).toHaveBeenCalledWith("Enter a proposed amount");

    await act(async () => {
      await result.current.placeCounterOffer(42, 200, "please?");
    });
    expect(negotiateBodies.at(-1)).toEqual({ proposed_amount: 200, comment: "please?" });
    expect(notifySuccess).toHaveBeenCalledWith("Negotiation offer sent");

    await act(async () => {
      await result.current.finalizeOffer(42, 77);
    });
    expect(finalizeBodies.at(-1)).toEqual({ negotiation_id: 77 });
    expect(notifySuccess).toHaveBeenCalledWith("Negotiation offer finalized");
  });
});

describe("Q10 confirmOrderFromQuotation", () => {
  it("refuses without any address, uses profile address otherwise, reports failures", async () => {
    let confirmBody: Record<string, unknown> | null = null;
    server.use(
      http.post("*/quotations/:id/confirm-order", async ({ request }) => {
        confirmBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderQ({ profileForm: {} as ProfileDraft });

    await act(async () => {
      const ok = await result.current.confirmOrderFromQuotation(42);
      expect(ok).toBe(false);
    });
    expect(notifyWarning).toHaveBeenCalledWith("Delivery address is required to confirm order");

    await act(async () => {
      const ok = await result.current.confirmOrderFromQuotation(42, "2 Side Lane");
      expect(ok).toBe(true);
    });
    expect(confirmBody).toEqual({ delivery_address: "2 Side Lane" });

    server.use(
      http.post("*/quotations/:id/confirm-order", () => HttpResponse.json({ detail: "stock gone" }, { status: 400 }))
    );
    await act(async () => {
      const ok = await result.current.confirmOrderFromQuotation(42, "2 Side Lane");
      expect(ok).toBe(false);
    });
    expect(notifyError).toHaveBeenCalled();
  });
});

describe("Q11 invoice payment + offer loading", () => {
  it("PATCHes payment status and merges loaded offers", async () => {
    const patchBody: Record<string, unknown>[] = [];
    server.use(
      http.patch("*/invoices/:id/payment-status", async ({ request }) => {
        patchBody.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderQ();

    await act(async () => {
      await result.current.updateInvoicePaymentStatus(88, "partial", 40);
    });
    expect(patchBody[0]).toEqual({ payment_status: "partial", amount_paid: 40 });
    expect(notifySuccess).toHaveBeenCalledWith("Invoice marked as partial");

    await act(async () => {
      await result.current.loadOffers(42);
    });
    expect(result.current.offersByQuotation[42]).toEqual([{ id: 77 }]);
  });
});
