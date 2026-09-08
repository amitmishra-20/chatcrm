import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Email or User ID is required"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    accountType: z.enum(["customer", "business"]),
    user_id: z
      .string()
      .trim()
      .min(3, "User ID must be at least 3 characters")
      .max(30, "User ID must be at most 30 characters")
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        "User ID can only contain letters, numbers, dots, hyphens, and underscores"
      ),
    first_name: z
      .string()
      .trim()
      .min(1, "First name is required")
      .max(50, "First name must be at most 50 characters"),
    last_name: z
      .string()
      .trim()
      .min(1, "Last name is required")
      .max(50, "Last name must be at most 50 characters"),
    mobile_number: z
      .string()
      .trim()
      .min(1, "Mobile number is required")
      .regex(
        /^[+]?[0-9\s\-()]{7,15}$/,
        "Please enter a valid mobile number (7-15 digits)"
      ),
    email: z
      .string()
      .trim()
      .min(1, "Email address is required")
      .email("Please enter a valid email address"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    business_name: z.string().trim().optional(),
    gst_number: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.accountType === "business" && !data.business_name) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Business name is required for business accounts",
        path: ["business_name"],
      });
    }
  });

export const otpSchema = z.object({
  otp: z
    .string()
    .length(6, "Please enter all 6 digits")
    .regex(/^[0-9]{6}$/, "OTP must contain only numbers"),
});

export const forgotPasswordSchema = z.object({
  user_id_or_email: z.string().trim().min(1, "Email or User ID is required"),
});

export const resetPasswordSchema = z
  .object({
    user_id_or_email: z
      .string()
      .trim()
      .min(1, "Email or User ID is required"),
    otp: z
      .string()
      .trim()
      .min(1, "OTP code is required")
      .length(6, "OTP must be exactly 6 digits")
      .regex(/^[0-9]{6}$/, "OTP must contain only numbers"),
    new_password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirm_password: z.string().min(1, "Please confirm your password"),
  })
  .superRefine((data, ctx) => {
    if (data.new_password !== data.confirm_password) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Passwords do not match",
        path: ["confirm_password"],
      });
    }
  });

export const adminLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const createAdminSchema = z.object({
  user_id: z
    .string()
    .trim()
    .min(3, "User ID must be at least 3 characters")
    .max(30, "User ID must be at most 30 characters")
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "User ID can only contain letters, numbers, dots, hyphens, and underscores"
    ),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters"),
  first_name: z.string().trim().optional(),
  last_name: z.string().trim().optional(),
  role: z.string().min(1, "Role is required"),
  permissions: z.array(z.string()).optional(),
});

export const broadcastSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(100, "Title must be at most 100 characters"),
  message: z
    .string()
    .trim()
    .min(1, "Message is required")
    .max(1000, "Message must be at most 1000 characters"),
});

export const forceResetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

export const productSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(200, "Product name must be at most 200 characters"),
  product_id: z
    .string()
    .trim()
    .min(1, "Product ID is required")
    .max(50, "Product ID must be at most 50 characters"),
  category: z.string().trim().min(1, "Category is required"),
  subcategory: z.string().trim().optional(),
  variants: z.string().trim().optional(),
  description: z
    .string()
    .trim()
    .min(1, "Description is required")
    .max(2000, "Description must be at most 2000 characters"),
  sku_code: z
    .string()
    .trim()
    .min(1, "SKU code is required")
    .max(50, "SKU code must be at most 50 characters"),
  barcode: z.string().trim().optional(),
  unit_price: z
    .number()
    .min(0, "Price cannot be negative"),
  tax_percentage: z
    .number()
    .min(0, "Tax cannot be negative")
    .max(100, "Tax cannot exceed 100%"),
  available_quantity: z
    .number()
    .min(0, "Quantity cannot be negative"),
  low_stock_threshold: z
    .number()
    .min(0, "Threshold cannot be negative")
    .optional(),
});

export const stockAdjustSchema = z.object({
  quantity: z
    .number()
    .min(1, "Quantity must be at least 1")
    .max(1000000, "Quantity cannot exceed 1,000,000"),
  adjustment_type: z.string().min(1, "Adjustment type is required"),
  reason: z.string().trim().optional(),
});

export const quotationSchema = z
  .object({
    creationMode: z.enum(["registered", "external"]),
    selectedCustomer: z.any().nullable(),
    extName: z.string().trim(),
    extMobile: z.string().trim(),
    lines: z
      .array(
        z.object({
          productId: z.union([z.number(), z.string(), z.null()]),
          quantity: z.number(),
        })
      )
      .min(1, "Add at least one product line"),
    discount: z.number().min(0, "Discount cannot be negative").optional(),
    shipping: z.number().min(0, "Shipping cannot be negative").optional(),
    tax: z.number().min(0, "Tax cannot be negative").max(100, "Tax cannot exceed 100%").optional(),
    validity: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.creationMode === "registered" && !data.selectedCustomer) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please select a customer",
        path: ["selectedCustomer"],
      });
    }
    if (data.creationMode === "external" && !data.extName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Customer name is required",
        path: ["extName"],
      });
    }
    if (data.creationMode === "external" && !data.extMobile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Customer WhatsApp number is required",
        path: ["extMobile"],
      });
    }
    if (data.creationMode === "external" && data.extMobile) {
      const clean = data.extMobile.replace(/[\s\-()]/g, "");
      if (!/^[+]?[0-9]{7,15}$/.test(clean)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please enter a valid WhatsApp number (7-15 digits)",
          path: ["extMobile"],
        });
      }
    }
    const hasInvalidLine = data.lines.some(
      (l) => !l.productId || l.quantity < 1
    );
    if (hasInvalidLine) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Each line must have a product selected and quantity of at least 1",
        path: ["lines"],
      });
    }
  });

export const profileSchema = z.object({
  first_name: z.string().trim().optional(),
  last_name: z.string().trim().optional(),
  email: z.string().trim().email("Please enter a valid email address").optional(),
  mobile_number: z
    .string()
    .trim()
    .regex(
      /^[+]?[0-9\s\-()]{7,15}$|^$/,
      "Please enter a valid mobile number (7-15 digits)"
    )
    .optional(),
  default_address: z.string().trim().optional(),
  address: z.string().trim().max(500, "Address must be at most 500 characters").optional(),
});
