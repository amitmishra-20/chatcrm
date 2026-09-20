import { describe, it, expect, vi, afterEach } from "vitest";
import { toast } from "sonner";
import {
  tabsByRole,
  shellTitle,
  shellSubtitle,
  shellTitleFromPath,
  isChatHeartbeatContent,
  formatLastMessagePreview,
  parseError,
  notifySuccess,
  notifyError,
  notifyWarning,
  notifyInfo,
  notifyLoading,
  formatCurrency,
  configureCurrency,
  convertToDisplay,
  getCurrencySymbol,
  formatStatusLabel,
  statusTone,
  convertToINR,
  convertFromINR,
} from "./helpers";

describe("H1 tabsByRole", () => {
  it("customer cannot see products/customers/admin", () => {
    expect(tabsByRole.customer).not.toContain("products");
    expect(tabsByRole.customer).not.toContain("customers");
    expect(tabsByRole.customer).not.toContain("admin");
    expect(tabsByRole.customer).toContain("chat");
  });
  it("business sees products and customers but not admin", () => {
    expect(tabsByRole.business).toContain("products");
    expect(tabsByRole.business).toContain("customers");
    expect(tabsByRole.business).not.toContain("admin");
  });
  it("admin and super_admin share the same restricted set", () => {
    expect(tabsByRole.admin).toEqual(tabsByRole.super_admin);
    expect(tabsByRole.admin).toContain("admin");
    expect(tabsByRole.admin).not.toContain("chat");
  });
});

describe("H2 shellTitle / shellSubtitle / shellTitleFromPath", () => {
  it("maps known tabs to titles", () => {
    expect(shellTitle("overview")).toBe("Overview");
    expect(shellTitle("profile")).toBe("Profile & Settings");
  });
  it("falls back to Overview for unknown tab", () => {
    // @ts-expect-error unknown tab
    expect(shellTitle("nope")).toBe("Overview");
  });
  it("returns subtitle for known tabs and empty string otherwise", () => {
    expect(shellSubtitle("quotations")).toBe("Draft, send and track quotes");
    expect(shellSubtitle("chat")).toBe("");
  });
  it("derives title from last path segment", () => {
    expect(shellTitleFromPath("/business/chat")).toBe("Chat");
    expect(shellTitleFromPath("/orders")).toBe("Orders");
  });
  it("falls back to Overview for root or unknown path", () => {
    expect(shellTitleFromPath("/")).toBe("Overview");
    expect(shellTitleFromPath("/business/unknown-xyz")).toBe("Overview");
  });
});

describe("H3 isChatHeartbeatContent", () => {
  it.each([
    ['{"type":"ping"}', true],
    ['{"type":"pong"}', true],
    ['  {"type":"ping"}  ', true],
    ['{"type":"message"}', false],
    ["not json", false],
    ["{broken", false],
    ["{broken}", false],
    [null, false],
    [undefined, false],
    ["", false],
  ])("%j -> %j", (input, expected) => {
    expect(isChatHeartbeatContent(input)).toBe(expected);
  });
});

describe("H4 formatLastMessagePreview", () => {
  it("returns fallback for missing content", () => {
    expect(formatLastMessagePreview(undefined)).toBe("No messages yet");
    expect(formatLastMessagePreview("")).toBe("No messages yet");
  });
  it("hides protocol markers entirely", () => {
    expect(formatLastMessagePreview("__typing__")).toBe("");
    expect(formatLastMessagePreview("__stop_typing__")).toBe("");
    expect(formatLastMessagePreview("__seen__:42")).toBe("");
    expect(formatLastMessagePreview("__delete__:9")).toBe("");
    expect(formatLastMessagePreview("__reaction__:1:👍")).toBe("");
  });
  it("summarizes structured payloads", () => {
    expect(formatLastMessagePreview('{"quotation_number":"Q-1"}')).toBe("📋 Quotation: Q-1");
    expect(formatLastMessagePreview('{"type":"invoice"}')).toBe("🧾 Invoice");
    expect(formatLastMessagePreview('{"invoice_number":"INV-2"}')).toBe("🧾 Invoice: INV-2");
    expect(formatLastMessagePreview('{"order_id":5,"order_number":"O-5"}')).toBe("🛒 Order: O-5");
    expect(formatLastMessagePreview('{"product_id":3,"name":"Widget"}')).toBe("🛍️ Product: Widget");
    expect(formatLastMessagePreview('{"type":"image"}')).toBe("📷 Photo");
    expect(formatLastMessagePreview('{"type":"video"}')).toBe("🎥 Video");
    expect(formatLastMessagePreview('{"type":"audio"}')).toBe("🎤 Voice message");
    expect(formatLastMessagePreview('{"type":"pdf"}')).toBe("📄 Document");
    expect(formatLastMessagePreview('{"type":"sticker"}')).toBe("😊 Sticker");
  });
  it("unwraps text payloads and falls back to Shared attachment", () => {
    expect(formatLastMessagePreview('{"type":"text","content":"hi there"}')).toBe("hi there");
    expect(formatLastMessagePreview('{"foo":1}')).toBe("Shared attachment");
    expect(formatLastMessagePreview("{broken json")).toBe("{broken json");
    expect(formatLastMessagePreview("{broken}")).toBe("Shared attachment");
  });
  it("truncates results longer than 50 chars", () => {
    const long = "a".repeat(80);
    expect(formatLastMessagePreview(long)).toBe("a".repeat(47) + "...");
    expect(formatLastMessagePreview("short")).toBe("short");
  });
});

describe("H5 parseError", () => {
  it("handles falsy and plain strings", () => {
    expect(parseError(null)).toBe("Unknown error");
    expect(parseError(undefined)).toBe("Unknown error");
    expect(parseError("boom")).toBe("boom");
  });
  it("handles non-Error objects", () => {
    expect(parseError({ weird: true })).toBe("Request failed");
    expect(parseError(42)).toBe("Request failed");
  });
  it("extracts detail string from JSON error messages", () => {
    expect(parseError(new Error(JSON.stringify({ detail: "Email exists" })))).toBe("Email exists");
  });
  it("joins detail arrays using msg or message", () => {
    const detail = [{ msg: "too short" }, { message: "missing digit" }, { other: "x" }];
    expect(parseError(new Error(JSON.stringify({ detail })))).toBe(
      "too short, missing digit, {\"other\":\"x\"}"
    );
  });
  it("stringifies non-string, non-array detail values", () => {
    expect(parseError(new Error(JSON.stringify({ detail: { msg: "x" } })))).toBe(
      "{\"msg\":\"x\"}"
    );
  });
  it("falls back to raw message when not JSON", () => {
    expect(parseError(new Error("Network failure"))).toBe("Network failure");
    expect(parseError(new Error())).toBe("Request failed");
  });
});

describe("H6 toast wrappers call sonner with the message", () => {
  it.each([
    ["success", notifySuccess],
    ["error", notifyError],
    ["warning", notifyWarning],
    ["info", notifyInfo],
  ] as const)("%s", (method, fn) => {
    fn("hello");
    expect(toast[method]).toHaveBeenCalledWith("hello", expect.any(Object));
  });
  it("notifyLoading delegates to toast.loading", () => {
    notifyLoading("sending");
    expect(toast.loading).toHaveBeenCalledWith("sending", expect.any(Object));
  });
});

describe("H7 formatCurrency formats INR without decimals", () => {
  it("formats lakh grouping correctly", () => {
    expect(formatCurrency(1234567)).toMatch(/12,34,567/);
    expect(formatCurrency(1234)).toMatch(/1,234/);
  });
  it("treats falsy values as zero", () => {
    const out = formatCurrency(0);
    expect(out).toContain("0");
  });
});

describe("H7b formatCurrency converts only on currency mismatch", () => {
  afterEach(() => configureCurrency("INR"));

  it("ignores fromCurrency when it matches the display currency", () => {
    configureCurrency("INR", { INR: 1, USD: 85 });
    expect(convertToDisplay(850, "INR")).toBe(850);
  });
  it("converts through the INR pivot", () => {
    configureCurrency("USD", { INR: 1, USD: 85 });
    // 8500 INR -> 100 USD
    expect(convertToDisplay(8500, "INR")).toBe(100);
  });
  it("formatCurrency output uses the display currency code", () => {
    configureCurrency("USD", { INR: 1, USD: 85 });
    expect(formatCurrency(8500, "INR")).toContain("100");
  });
  it("keeps floating-point precision after conversion", () => {
    configureCurrency("USD", { INR: 1, USD: 85 });
    expect(formatCurrency(100, "INR")).toContain("1.18");
  });
});

describe("H7c getCurrencySymbol", () => {
  afterEach(() => configureCurrency("INR"));

  it("returns a symbol for the display currency", () => {
    configureCurrency("INR", { INR: 1 });
    expect(["₹", "INR"]).toContain(getCurrencySymbol());
  });
  it("falls back to the code for unknown currencies", () => {
    expect(getCurrencySymbol("ZZZ")).toBe("ZZZ");
  });
});

describe("H8 statusTone buckets statuses", () => {
  it.each([
    ["cancelled", "danger"],
    ["rejected", "danger"],
    ["failed", "danger"],
    ["pending", "warning"],
    ["negotiating", "warning"],
    ["processing", "warning"],
    ["confirmed", "success"],
    ["delivered", "success"],
    ["paid", "success"],
    ["active", "success"],
    ["something_else", "secondary"],
    ["DRAFT_PENDING", "warning"],
  ] as const)("%s -> %s", (status, tone) => {
    expect(statusTone(status)).toBe(tone);
  });
});

describe("H9 formatStatusLabel humanizes snake_case", () => {
  it("converts underscores to spaces and title-cases words", () => {
    expect(formatStatusLabel("pending_payment")).toBe("Pending Payment");
    expect(formatStatusLabel("paid")).toBe("Paid");
    expect(formatStatusLabel("partially_paid")).toBe("Partially Paid");
  });
  it("handles empty input", () => {
    expect(formatStatusLabel("")).toBe("");
  });
});

describe("inr storage conversions", () => {
  afterEach(() => configureCurrency("INR", { INR: 1 }));
  it("convertToINR multiplies by rate and convertFromINR divides back", () => {
    configureCurrency("USD", { USD: 85 });
    expect(convertToINR(100)).toBe(8500);
    expect(convertFromINR(8500)).toBe(100);
  });
  it("convertToINR accepts an explicit from-currency", () => {
    configureCurrency("INR", { USD: 85 });
    expect(convertToINR(100, "USD")).toBe(8500);
  });
});
