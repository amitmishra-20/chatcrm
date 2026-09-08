import { describe, it, expect } from "vitest";
import {
  loginSchema,
  registerSchema,
  otpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  adminLoginSchema,
  createAdminSchema,
  broadcastSchema,
  forceResetPasswordSchema,
  productSchema,
  stockAdjustSchema,
  quotationSchema,
  profileSchema,
} from "./validation";

const firstIssue = (result: { error?: { issues: { message: string; path: PropertyKey[] }[] } | undefined }) =>
  result.error?.issues[0];

const validRegister = {
  accountType: "business" as const,
  user_id: "shop.owner",
  first_name: "Amit",
  last_name: "Shah",
  mobile_number: "+91 98765 43210",
  email: "amit@example.com",
  password: "Passw0rd",
  business_name: "Acme Traders",
};

describe("V1 loginSchema", () => {
  it("accepts credentials and trims username", () => {
    const r = loginSchema.safeParse({ username: "  a@b.com  ", password: "x" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.username).toBe("a@b.com");
  });
  it("rejects blank username/password", () => {
    expect(loginSchema.safeParse({ username: "", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ username: "a@b.com", password: "" }).success).toBe(false);
  });
});

describe("V2 registerSchema", () => {
  it("accepts a complete business account", () => {
    expect(registerSchema.safeParse(validRegister).success).toBe(true);
  });
  it("customer account may omit business_name", () => {
    const r = registerSchema.safeParse({ ...validRegister, accountType: "customer", business_name: undefined });
    expect(r.success).toBe(true);
  });
  it("business account requires business_name", () => {
    const r = registerSchema.safeParse({ ...validRegister, business_name: undefined });
    expect(r.success).toBe(false);
    expect(firstIssue(r)?.path).toContain("business_name");
  });
  it("enforces user_id length and charset", () => {
    expect(registerSchema.safeParse({ ...validRegister, user_id: "ab" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegister, user_id: "has space!" }).success).toBe(false);
    expect(firstIssue(registerSchema.safeParse({ ...validRegister, user_id: "bad id" }))?.message).toMatch(
      /letters, numbers, dots/
    );
  });
  it("rejects mobile numbers that are too short or malformed", () => {
    expect(registerSchema.safeParse({ ...validRegister, mobile_number: "12345" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validRegister, mobile_number: "abc-def-ghij" }).success).toBe(false);
  });
});

describe("V3 registerSchema password strength", () => {
  it.each([
    ["Sh0rt", false],
    ["alllower1", false],
    ["ALLUPPER1", false],
    ["NoDigitsHere", false],
    ["GoodPass1", true],
  ])("%j -> %j", (pw, ok) => {
    expect(registerSchema.safeParse({ ...validRegister, password: pw }).success).toBe(ok);
  });
});

describe("V4 otpSchema", () => {
  it("accepts exactly six digits", () => {
    expect(otpSchema.safeParse({ otp: "123456" }).success).toBe(true);
  });
  it("rejects short or non-numeric otps", () => {
    const r = otpSchema.safeParse({ otp: "12345" });
    expect(r.success).toBe(false);
    expect(otpSchema.safeParse({ otp: "abcdef" }).success).toBe(false);
    expect(otpSchema.safeParse({ otp: "12 456" }).success).toBe(false);
  });
});

describe("V5 forgotPasswordSchema", () => {
  it("requires a non-empty identifier", () => {
    expect(forgotPasswordSchema.safeParse({ user_id_or_email: "" }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ user_id_or_email: " someone@x.com " }).success).toBe(true);
  });
});

describe("V6 resetPasswordSchema", () => {
  const base = {
    user_id_or_email: "amit@example.com",
    otp: "123456",
    new_password: "NewPass1",
    confirm_password: "NewPass1",
  };
  it("accepts a matching reset payload", () => {
    expect(resetPasswordSchema.safeParse(base).success).toBe(true);
  });
  it("flags mismatched confirmation on confirm_password path", () => {
    const r = resetPasswordSchema.safeParse({ ...base, confirm_password: "Different1" });
    expect(r.success).toBe(false);
    const issue = r.error?.issues.find((i) => i.path.includes("confirm_password"));
    expect(issue?.message).toBe("Passwords do not match");
  });
  it("rejects malformed otp", () => {
    expect(resetPasswordSchema.safeParse({ ...base, otp: "12" }).success).toBe(false);
  });
  it("applies password-strength rules to new_password", () => {
    expect(resetPasswordSchema.safeParse({ ...base, new_password: "weakpass", confirm_password: "weakpass" }).success).toBe(false);
  });
});

describe("V7 adminLoginSchema", () => {
  it("requires a valid email", () => {
    expect(adminLoginSchema.safeParse({ email: "admin@crm.io", password: "x" }).success).toBe(true);
    const r = adminLoginSchema.safeParse({ email: "not-an-email", password: "x" });
    expect(r.success).toBe(false);
  });
});

describe("V8 createAdminSchema", () => {
  const base = {
    user_id: "admin.one",
    email: "admin@crm.io",
    password: "whatever8",
    role: "admin",
  };
  it("accepts a minimal admin creation payload", () => {
    expect(createAdminSchema.safeParse(base).success).toBe(true);
  });
  it("requires role", () => {
    const r = createAdminSchema.safeParse({ ...base, role: "" });
    expect(r.success).toBe(false);
    expect(firstIssue(r)?.message).toBe("Role is required");
  });
  it("password needs only min length here", () => {
    expect(createAdminSchema.safeParse({ ...base, password: "short" }).success).toBe(false);
    expect(createAdminSchema.safeParse({ ...base, password: "12345678" }).success).toBe(true);
  });
  it("user_id charset matches registration rules", () => {
    expect(createAdminSchema.safeParse({ ...base, user_id: "no spaces allowed" }).success).toBe(false);
  });
});

describe("V9 broadcastSchema", () => {
  it("enforces title/message length caps", () => {
    expect(broadcastSchema.safeParse({ title: "Hi", message: "Body" }).success).toBe(true);
    expect(broadcastSchema.safeParse({ title: "x".repeat(101), message: "b" }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "t", message: "x".repeat(1001) }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "   ", message: "b" }).success).toBe(false);
  });
});

describe("V10 forceResetPasswordSchema", () => {
  it("applies full strength rules", () => {
    expect(forceResetPasswordSchema.safeParse({ password: "Str0ngPass" }).success).toBe(true);
    expect(forceResetPasswordSchema.safeParse({ password: "weakpass" }).success).toBe(false);
  });
});

describe("V11 productSchema", () => {
  const base = {
    name: "Widget",
    product_id: "WID-1",
    category: "Tools",
    description: "A widget",
    sku_code: "SKU-1",
    unit_price: 99.5,
    tax_percentage: 18,
    available_quantity: 10,
  };
  it("accepts a complete product with optional fields", () => {
    expect(productSchema.safeParse(base).success).toBe(true);
  });
  it("rejects negative price/tax/quantity", () => {
    expect(productSchema.safeParse({ ...base, unit_price: -1 }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, tax_percentage: -5 }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, available_quantity: -1 }).success).toBe(false);
  });
  it("caps tax at 100%", () => {
    const r = productSchema.safeParse({ ...base, tax_percentage: 101 });
    expect(r.success).toBe(false);
    expect(firstIssue(r)?.message).toBe("Tax cannot exceed 100%");
  });
  it("requires description and sku_code", () => {
    expect(productSchema.safeParse({ ...base, description: "" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, sku_code: "" }).success).toBe(false);
  });
});

describe("V12 stockAdjustSchema", () => {
  it("requires positive quantity within cap and an adjustment type", () => {
    expect(stockAdjustSchema.safeParse({ quantity: 5, adjustment_type: "add" }).success).toBe(true);
    expect(stockAdjustSchema.safeParse({ quantity: 0, adjustment_type: "add" }).success).toBe(false);
    expect(stockAdjustSchema.safeParse({ quantity: 1000001, adjustment_type: "add" }).success).toBe(false);
    expect(stockAdjustSchema.safeParse({ quantity: 5, adjustment_type: "" }).success).toBe(false);
  });
  it("reason stays optional", () => {
    expect(stockAdjustSchema.safeParse({ quantity: 2, adjustment_type: "remove", reason: "damaged" }).success).toBe(true);
  });
});

describe("V13 quotationSchema conditional rules", () => {
  const registeredBase = {
    creationMode: "registered" as const,
    selectedCustomer: { id: 1 },
    extName: "",
    extMobile: "",
    lines: [{ productId: 10, quantity: 2 }],
  };
  it("registered mode requires a selected customer", () => {
    const r = quotationSchema.safeParse({ ...registeredBase, selectedCustomer: null });
    expect(r.success).toBe(false);
    expect(firstIssue(r)?.message).toBe("Please select a customer");
  });
  it("external mode requires name and WhatsApp number", () => {
    const external = { ...registeredBase, creationMode: "external" as const, selectedCustomer: null };
    let r = quotationSchema.safeParse(external);
    expect(firstIssue(r)?.path).toContain("extName");
    r = quotationSchema.safeParse({ ...external, extName: "Ravi" });
    expect(firstIssue(r)?.path).toContain("extMobile");
  });
  it("external mode validates the cleaned mobile number", () => {
    const external = { ...registeredBase, creationMode: "external" as const, selectedCustomer: null, extName: "Ravi" };
    expect(quotationSchema.safeParse({ ...external, extMobile: "+91 98765 43210" }).success).toBe(true);
    const r = quotationSchema.safeParse({ ...external, extMobile: "abc" });
    expect(firstIssue(r)?.message).toMatch(/WhatsApp number/);
  });
  it("every line needs a product and quantity >= 1", () => {
    const r = quotationSchema.safeParse({
      ...registeredBase,
      lines: [{ productId: 1, quantity: 0 }, { productId: null, quantity: 3 }],
    });
    expect(r.success).toBe(false);
    expect(firstIssue(r)?.path).toContain("lines");
    expect(quotationSchema.safeParse({ ...registeredBase, lines: [] }).success).toBe(false);
  });
  it("discount and shipping cannot be negative", () => {
    expect(quotationSchema.safeParse({ ...registeredBase, discount: -1 }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...registeredBase, shipping: -5 }).success).toBe(false);
  });
  it("tax cannot be negative and cannot exceed 100%", () => {
    expect(quotationSchema.safeParse({ ...registeredBase, tax: -1 }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...registeredBase, tax: 101 }).success).toBe(false);
    expect(quotationSchema.safeParse({ ...registeredBase, tax: 18 }).success).toBe(true);
  });
  it("accepts a fully valid registered quotation", () => {
    expect(
      quotationSchema.safeParse({ ...registeredBase, discount: 10, shipping: 50, tax: 18, validity: "2026-09-01" }).success
    ).toBe(true);
  });
});

describe("profileSchema", () => {
  it("empty object passes since all fields optional", () => {
    expect(profileSchema.safeParse({}).success).toBe(true);
  });
  it("validates email format when provided", () => {
    expect(profileSchema.safeParse({ email: "nope" }).success).toBe(false);
    expect(profileSchema.safeParse({ email: "ok@ok.com" }).success).toBe(true);
  });
  it("validates mobile format when provided but allows empty", () => {
    expect(profileSchema.safeParse({ mobile_number: "123" }).success).toBe(false);
    expect(profileSchema.safeParse({ mobile_number: "" }).success).toBe(true);
    expect(profileSchema.safeParse({ mobile_number: "+91 98765 43210" }).success).toBe(true);
  });
  it("caps address length", () => {
    expect(profileSchema.safeParse({ address: "x".repeat(501) }).success).toBe(false);
  });
});
