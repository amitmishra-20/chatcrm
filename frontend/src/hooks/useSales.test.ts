import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { useSales } from "./useSales";
import type { Invoice, Order, Quotation } from "@/types";
import { server } from "@/test/mocks/server";
import { toast } from "sonner";

const order = (id: number, status: string, code = `ORD-${id}`): Order =>
  ({ id, status, order_code: code }) as Order;
const invoice = (id: number, orderId: number, balance = 500): Invoice =>
  ({ id, order_id: orderId, balance_due: balance, invoice_number: `INV-${id}` }) as Invoice;
const quote = (id: number, status: string): Quotation => ({ id, status }) as Quotation;

function makeOpts(over: Partial<Parameters<typeof useSales>[0]> = {}) {
  return {
    token: "tok",
    authedLoad: vi.fn().mockResolvedValue(undefined),
    orders: [] as Order[],
    setOrders: vi.fn(),
    invoices: [] as Invoice[],
    quotations: [] as Quotation[],
    orderStatuses: ["pending", "shipped"] as string[],
    selectedConversation: null as number | null,
    selectedConversationMeta: null,
    payingInvoice: null,
    setPayingInvoice: vi.fn(),
    handleSendMessage: vi.fn(),
    ...over,
  } as Parameters<typeof useSales>[0];
}

async function renderS(over?: Partial<Parameters<typeof useSales>[0]>) {
  const opts = makeOpts(over);
  const utils = renderHook(() => useSales(opts));
  await act(async () => {});
  return { ...utils, opts };
}

beforeEach(() => {
  server.use(
    http.patch("*/orders/:id/status", () => HttpResponse.json({ ok: true })),
    http.post("*/orders/create", ({ request }) =>
      request.json().then(() => HttpResponse.json({ order_id: 55, order_code: "ORD-55" }))
    ),
    http.post("*/invoices/generate/:orderId", () => HttpResponse.json({ ok: true })),
    http.post("*/invoices/:id/pay", () => HttpResponse.json({ ok: true })),
    http.post("*/invoices/:inv/share", () => HttpResponse.json({ ok: true })),
    http.post("*/quotations/:id/share-email", () => HttpResponse.json({ ok: true })),
    http.post("*/invoices/:inv/share-email", () => HttpResponse.json({ ok: true }))
  );
});

describe("S1 filteredQuotations", () => {
  it("passes everything through on 'all' and filters by status otherwise", async () => {
    const quotations = [quote(1, "sent"), quote(2, "accepted"), quote(3, "sent")];
    const { result } = await renderS({ quotations });
    expect(result.current.filteredQuotations).toHaveLength(3);

    act(() => result.current.setQuotationFilter("sent"));
    expect(result.current.filteredQuotations.map((q) => q.id)).toEqual([1, 3]);
  });
});

describe("S2 filteredOrders status groups", () => {
  it("maps filter buckets onto raw statuses", async () => {
    const orders = [
      order(1, "pending"),
      order(2, "in_process"),
      order(3, "quotation_generated"),
      order(4, "confirmed"),
      order(5, "packed"),
      order(6, "shipped"),
      order(7, "delivered"),
      order(8, "completed"),
      order(9, "cancelled"),
      order(10, "returned"),
      order(11, "refunded"),
    ];
    const { result } = await renderS({ orders });

    act(() => result.current.setOrderFilter("pending"));
    expect(result.current.filteredOrders.map((o) => o.id)).toEqual([1, 2, 3]);
    act(() => result.current.setOrderFilter("confirmed"));
    expect(result.current.filteredOrders.map((o) => o.id)).toEqual([4, 5]);
    act(() => result.current.setOrderFilter("delivered"));
    expect(result.current.filteredOrders.map((o) => o.id)).toEqual([7, 8]);
    act(() => result.current.setOrderFilter("cancelled"));
    expect(result.current.filteredOrders.map((o) => o.id)).toEqual([9, 10, 11]);
    act(() => result.current.setOrderFilter("shipped"));
    expect(result.current.filteredOrders.map((o) => o.id)).toEqual([6]);
  });
});

describe("S3 eligibleOrdersForInvoice", () => {
  it("excludes orders that already have an invoice", async () => {
    const orders = [order(1, "pending"), order(2, "pending"), order(3, "pending")];
    const invoices = [invoice(10, 2)];
    const { result } = await renderS({ orders, invoices });
    expect(result.current.eligibleOrdersForInvoice.map((o) => o.id)).toEqual([1, 3]);
  });
});

describe("S4 boardOrders buckets", () => {
  it("buckets standard statuses, folds in_process into confirmed and creates unknown columns", async () => {
    const orders = [order(1, "in_process"), order(2, "pending"), order(3, "weird_state")];
    const { result } = await renderS({ orders, orderStatuses: ["custom_flow"] });
    const board = result.current.boardOrders;
    expect(board.confirmed.map((o) => o.id)).toEqual([1]);
    expect(board.pending.map((o) => o.id)).toEqual([2]);
    expect(board.weird_state?.map((o) => o.id)).toEqual([3]);
    expect(board.custom_flow).toEqual([]);
  });
});

describe("S5 cancellation flow", () => {
  it("routes 'cancelled' through confirmation instead of an immediate PATCH", async () => {
    let patches = 0;
    server.use(
      http.patch("*/orders/:id/status", () => {
        patches++;
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderS();
    await act(async () => {
      await result.current.updateOrderStatus(9, "cancelled");
    });
    expect(patches).toBe(0);
    expect(result.current.cancellationConfirm).toEqual({ orderId: 9, status: "cancelled" });

    await act(async () => {
      await result.current.handleConfirmCancellation();
    });
    expect(patches).toBe(1);
    expect(toast.success).toHaveBeenCalledWith("Order status updated to cancelled", expect.any(Object));
    expect(result.current.cancellationConfirm).toBeNull();
  });

  it("non-cancelled statuses PATCH immediately; failures surface a toast and refresh state", async () => {
    const { result, opts } = await renderS();
    await act(async () => {
      await result.current.updateOrderStatus(5, "shipped");
    });
    expect(toast.success).toHaveBeenCalledWith("Order status updated to shipped", expect.any(Object));
    expect(opts.authedLoad).toHaveBeenCalled();

    server.use(http.patch("*/orders/:id/status", () => HttpResponse.json({ detail: "bad" }, { status: 400 })));
    await act(async () => {
      await result.current.updateOrderStatus(6, "shipped");
    });
    expect(toast.error).toHaveBeenCalled();
    expect(opts.setOrders).toHaveBeenCalled();
  });
});

describe("S6 direct order creation", () => {
  it("requires conversation + peer, then POSTs with customer_id=peer_id", async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post("*/orders/create", async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ order_id: 55, order_code: "ORD-55" });
      })
    );
    const { result, opts } = await renderS({
      selectedConversation: 7,
      selectedConversationMeta: { peer_id: 99 },
    });

    const payload = {
      delivery_address: "1 Main St",
      items: [{ product_id: 5, quantity: 2, unit_price: 100 }],
      discount: 0,
      shipping_charges: 20,
    };
    await act(async () => {
      await result.current.handleCreateDirectOrder(payload);
    });
    expect(body).toMatchObject({ customer_id: 99, delivery_address: "1 Main St" });
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("ORD-55"), expect.any(Object));

    // Missing peer -> warning, no POST
    const bare = await renderS({ selectedConversation: 7, selectedConversationMeta: null });
    body = null;
    await act(async () => {
      await bare.result.current.handleCreateDirectOrder(payload);
    });
    expect(toast.warning).toHaveBeenCalledWith("Select a chat participant first", expect.any(Object));
    expect(body).toBeNull();
  });
});

describe("S7 generateInvoice", () => {
  it("no-ops without selection and posts+clears with one", async () => {
    let generates = 0;
    server.use(
      http.post("*/invoices/generate/:orderId", () => {
        generates++;
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderS();

    await act(async () => {
      await result.current.generateInvoice();
    });
    expect(generates).toBe(0);

    act(() => result.current.setInvoiceOrderId("12"));
    await act(async () => {
      await result.current.generateInvoice();
    });
    expect(generates).toBe(1);
    expect(toast.success).toHaveBeenCalledWith("Invoice generated", expect.any(Object));
    expect(result.current.invoiceOrderId).toBe("");
  });
});

describe("S8 submitPayment validation", () => {
  const paying = invoice(88, 4, 500);

  function paySetup() {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post("*/invoices/:id/pay", async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ ok: true });
      })
    );
    return bodies;
  }

  it.each([
    ["abc", "invalid amount"],
    ["0", "zero"],
    ["501", "over balance"],
  ])("rejects amount %s", async (amount) => {
    paySetup();
    const { result } = await renderS({
      payingInvoice: paying,
      setPayingInvoice: vi.fn(),
    });
    act(() => result.current.setPayAmount(amount));
    await act(async () => {
      await result.current.submitPayment();
    });
    expect(toast.warning).toHaveBeenCalledWith("Please enter a valid payment amount", expect.any(Object));
  });

  it("accepts a valid partial payment and closes the modal state", async () => {
    const bodies = paySetup();
    const setPayingInvoice = vi.fn();
    const { result } = await renderS({ payingInvoice: paying, setPayingInvoice });

    act(() => result.current.setPayAmount("250"));
    await act(async () => {
      await result.current.submitPayment();
    });
    expect(bodies[0]).toMatchObject({ payment_method: "UPI", amount: 250 });
    expect(setPayingInvoice).toHaveBeenCalledWith(null);
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("₹250"), expect.any(Object));
  });
});

describe("S9 shareInvoiceToCustomer", () => {
  it("posts the share and drops an invoice card into the active chat", async () => {
    const handleSendMessage = vi.fn();
    const { result } = await renderS({ selectedConversation: 7, handleSendMessage });
    await act(async () => {
      await result.current.shareInvoiceToCustomer("INV-88");
    });
    expect(handleSendMessage).toHaveBeenCalledTimes(1);
    const cardPayload = JSON.parse(handleSendMessage.mock.calls[0][0] as string);
    expect(cardPayload).toMatchObject({ type: "invoice", invoice_number: "INV-88" });
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("INV-88"), expect.any(Object));
  });
});

describe("S10 URLs + clipboard sharing", () => {
  it("builds public pdf urls", async () => {
    const { result } = await renderS();
    expect(result.current.invoiceDownloadUrl("INV-1")).toContain("/invoices/public/INV-1/pdf");
    expect(result.current.quotationDownloadUrl(9)).toContain("/quotations/public/9/pdf");
  });

  it("falls back to clipboard when navigator.share is unavailable", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    const { result } = await renderS();
    await act(async () => {
      await result.current.shareInvoice("INV-1");
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("/invoices/public/INV-1/pdf"));
    expect(toast.info).toHaveBeenCalledWith("Invoice link copied to clipboard", expect.any(Object));
    expect(result.current.sharingInvoiceId).toBeNull();
  });

  it("email shares hit their endpoints", async () => {
    const emails: string[] = [];
    server.use(
      http.post("*/quotations/:id/share-email", async ({ request }) => {
        emails.push(((await request.json()) as { email: string }).email);
        return HttpResponse.json({ ok: true });
      }),
      http.post("*/invoices/:inv/share-email", async ({ request }) => {
        emails.push(((await request.json()) as { email: string }).email);
        return HttpResponse.json({ ok: true });
      })
    );
    const { result } = await renderS();
    await act(async () => {
      await result.current.shareQuotationViaEmail(9, "a@b.com");
    });
    await act(async () => {
      await result.current.shareInvoiceViaEmail("INV-1", "c@d.com");
    });
    expect(emails).toEqual(["a@b.com", "c@d.com"]);
  });
});
