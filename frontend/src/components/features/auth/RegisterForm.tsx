"use client";

import { useState } from "react";
import {
  Buildings,
  EnvelopeSimple,
  FileText,
  Phone,
  User,
  Warning,
} from "@/components/hero-icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { registerSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { cn } from "@/lib/utils";
import type { ApiRequestFn } from "./types";

type Role = "customer" | "business" | "admin";

interface RegisterFormProps {
  apiRequest: ApiRequestFn;
  onRegisterComplete: (
    email: string,
    registerData: Record<string, string>,
    accountType: "customer" | "business",
    devOtp?: string
  ) => void;
  onNavigate: (mode: "login") => void;
  onError: (msg: string) => void;
  error: string;
  loading: boolean;
  setLoading: (v: boolean) => void;
}

export function RegisterForm({
  apiRequest,
  onRegisterComplete,
  onNavigate,
  onError,
  error,
  loading,
  setLoading,
}: RegisterFormProps) {
  const [accountType, setAccountType] = useState<"customer" | "business">("customer");
  const [formData, setFormData] = useState({
    user_id: "",
    first_name: "",
    last_name: "",
    mobile_number: "",
    email: "",
    password: "",
    business_name: "",
    gst_number: "",
  });
  const { errors, validate, validateField } = useFormValidation(registerSchema);

  const update = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    if (!validate({ ...formData, accountType })) return;
    setLoading(true);
    try {
      const payload: Record<string, string | null> = {
        user_id: formData.user_id.trim(),
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        mobile_number: formData.mobile_number.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        role: accountType,
      };

      if (accountType === "business") {
        payload.business_name = formData.business_name.trim();
        payload.gst_number = formData.gst_number.trim() || null;
      }

      const res = await apiRequest<{
        status: string;
        email: string;
        message: string;
        dev_otp?: string;
      }>("/auth/register", "POST", payload);

      if (res?.dev_otp) {
        toast.info("Verification Code", {
          description: `Your 6-digit OTP: ${res.dev_otp}`,
        });
      } else {
        toast.success("OTP Sent", {
          description: "Verification code sent to your email.",
        });
      }
      const cleanRegisterData: Record<string, string> = {
        user_id: payload.user_id as string,
        first_name: payload.first_name as string,
        last_name: payload.last_name as string,
        mobile_number: payload.mobile_number as string,
        password: payload.password as string,
      };
      if (payload.business_name) cleanRegisterData.business_name = payload.business_name;
      if (payload.gst_number) cleanRegisterData.gst_number = payload.gst_number;

      onRegisterComplete(payload.email as string, cleanRegisterData, accountType, res?.dev_otp);
    } catch (err) {
      let msg = "Something went wrong.";
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          msg = typeof parsed.detail === "string" ? parsed.detail : err.message;
        } catch {
          msg = err.message;
        }
      }
      onError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 animate-enter">
      <div className="flex justify-center">
        <div
          className="p-1 rounded-full flex border border-border w-full max-w-xs bg-surface-2"
        >
          {(["customer", "business"] as const).map((type) => (
            <button
              key={type}
              type="button"
              className={cn(
                "flex-1 py-2 text-xs font-bold rounded-full transition-all cursor-pointer text-center capitalize",
                accountType === type
                  ? "bg-primary text-on-primary shadow-sm"
                  : "text-muted hover:text-text",
              )}
              onClick={() => setAccountType(type)}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-3">
        <div className="col-span-2">
          <Label htmlFor="register-user-id">User ID</Label>
          <div className="relative">
            <User
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-faint pointer-events-none"
              weight="regular"
            />
            <Input
              id="register-user-id"
              name="username"
              autoComplete="username"
              required
              placeholder="mybrand"
              value={formData.user_id}
              onChange={(e) => {
                update("user_id", e.target.value);
                validateField("user_id", e.target.value);
              }}
              onBlur={() => validateField("user_id", formData.user_id)}
              className="pl-10"
            />
          </div>
          <FieldError error={errors.user_id} />
        </div>

        <div>
          <Label htmlFor="register-first-name">First Name</Label>
          <Input
            id="register-first-name"
            name="first_name"
            autoComplete="given-name"
            required
            placeholder="John"
            value={formData.first_name}
            onChange={(e) => {
              update("first_name", e.target.value);
              validateField("first_name", e.target.value);
            }}
            onBlur={() => validateField("first_name", formData.first_name)}
          />
          <FieldError error={errors.first_name} />
        </div>

        <div>
          <Label htmlFor="register-last-name">Last Name</Label>
          <Input
            id="register-last-name"
            name="last_name"
            autoComplete="family-name"
            required
            placeholder="Doe"
            value={formData.last_name}
            onChange={(e) => {
              update("last_name", e.target.value);
              validateField("last_name", e.target.value);
            }}
            onBlur={() => validateField("last_name", formData.last_name)}
          />
          <FieldError error={errors.last_name} />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor="register-mobile">Mobile Number</Label>
          <div className="relative">
            <Phone
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-faint pointer-events-none"
              weight="regular"
            />
            <Input
              id="register-mobile"
              name="tel"
              type="tel"
              autoComplete="tel"
              required
              placeholder="9999988888"
              value={formData.mobile_number}
              onChange={(e) => {
                update("mobile_number", e.target.value);
                validateField("mobile_number", e.target.value);
              }}
              onBlur={() => validateField("mobile_number", formData.mobile_number)}
              className="pl-10"
            />
          </div>
          <FieldError error={errors.mobile_number} />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor="register-password">Password</Label>
          <PasswordInput
            id="register-password"
            name="new-password"
            autoComplete="new-password"
            required
            placeholder="••••••••"
            value={formData.password}
            onChange={(e) => {
              update("password", e.target.value);
              validateField("password", e.target.value);
            }}
            onBlur={() => validateField("password", formData.password)}
            className="pl-10"
          />
          <FieldError error={errors.password} />
        </div>

        <div className="col-span-2">
          <Label htmlFor="register-email">Email Address</Label>
          <div className="relative">
            <EnvelopeSimple
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-faint pointer-events-none"
              weight="regular"
            />
            <Input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="john@example.com"
              value={formData.email}
              onChange={(e) => {
                update("email", e.target.value);
                validateField("email", e.target.value);
              }}
              onBlur={() => validateField("email", formData.email)}
              className="pl-10"
            />
          </div>
          <FieldError error={errors.email} />
        </div>

        {accountType === "business" && (
          <>
            <div className="col-span-2 sm:col-span-1">
              <Label>Business Name</Label>
              <div className="relative">
                <Buildings
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-faint pointer-events-none"
                  weight="regular"
                />
                <Input
                  required
                  placeholder="My Corp Pvt Ltd"
                  value={formData.business_name}
                  onChange={(e) => {
                    update("business_name", e.target.value);
                    validateField("business_name", e.target.value);
                  }}
                  onBlur={() => validateField("business_name", formData.business_name)}
                  className="pl-10"
                />
              </div>
              <FieldError error={errors.business_name} />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <Label>GSTIN (Optional)</Label>
              <div className="relative">
                <FileText
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-faint pointer-events-none"
                  weight="regular"
                />
                <Input
                  placeholder="22AAAAA1111A1Z1"
                  value={formData.gst_number}
                  onChange={(e) => update("gst_number", e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </>
        )}
      </div>

      <Button
        type="submit"
        size="full"
        disabled={loading}
        className="mt-1"
      >
        {loading ? (
          <span className="h-3.5 w-3.5 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
        ) : null}
        Create Account & Send Verification Code
      </Button>

      <p className="text-center text-muted text-[12.5px] mt-[26px]">
        Already have an account?{" "}
        <button
          type="button"
          onClick={() => onNavigate("login")}
          className="text-primary font-bold hover:underline cursor-pointer"
        >
          Sign In
        </button>
      </p>

      {error && (
        <div className="flex items-center gap-2 rounded-[14px] border border-[var(--danger)]/20 bg-[var(--danger-soft)] p-3.5 text-xs text-[var(--danger)] animate-fade">
          <Warning className="w-4 h-4 shrink-0" weight="fill" />
          <span className="font-semibold">{error}</span>
        </div>
      )}
    </form>
  );
}
