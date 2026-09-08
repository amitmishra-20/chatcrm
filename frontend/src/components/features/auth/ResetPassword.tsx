"use client";

import { useState } from "react";
import { Warning } from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { resetPasswordSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import type { ApiRequestFn } from "./types";

interface ResetPasswordProps {
  apiRequest: ApiRequestFn;
  userIdOrEmail: string;
  prefilledOtp: string;
  onSuccess: () => void;
  onError: (msg: string) => void;
  error: string;
  loading: boolean;
  setLoading: (v: boolean) => void;
}

export function ResetPassword({
  apiRequest,
  userIdOrEmail,
  prefilledOtp,
  onSuccess,
  onError,
  error,
  loading,
  setLoading,
}: ResetPasswordProps) {
  const [form, setForm] = useState({
    user_id_or_email: userIdOrEmail,
    otp: prefilledOtp,
    new_password: "",
    confirm_password: "",
  });
  const { errors, validate, validateField } = useFormValidation(resetPasswordSchema);

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    if (!validate(form)) return;
    setLoading(true);
    try {
      await apiRequest("/auth/reset-password", "POST", {
        user_id_or_email: form.user_id_or_email.trim(),
        otp: form.otp.trim(),
        new_password: form.new_password,
      });
      onSuccess();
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
    <form onSubmit={handleSubmit} className="space-y-4 animate-enter">
      <div className="space-y-2">
        <Label htmlFor="reset-user-id">User ID or Email</Label>
        <Input
          id="reset-user-id"
          name="username"
          autoComplete="username"
          required
          value={form.user_id_or_email}
          onChange={(e) => {
            update("user_id_or_email", e.target.value);
            validateField("user_id_or_email", e.target.value);
          }}
          onBlur={() => validateField("user_id_or_email", form.user_id_or_email)}
        />
        <FieldError error={errors.user_id_or_email} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="reset-otp">OTP Verification Code</Label>
        <Input
          id="reset-otp"
          name="one-time-code"
          autoComplete="one-time-code"
          required
          placeholder="123456"
          value={form.otp}
          onChange={(e) => {
            update("otp", e.target.value);
            validateField("otp", e.target.value);
          }}
          onBlur={() => validateField("otp", form.otp)}
        />
        <FieldError error={errors.otp} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="reset-new-password">New Password</Label>
        <PasswordInput
          id="reset-new-password"
          name="new-password"
          autoComplete="new-password"
          required
          placeholder="••••••••"
          value={form.new_password}
          onChange={(e) => {
            update("new_password", e.target.value);
            validateField("new_password", e.target.value);
          }}
          onBlur={() => validateField("new_password", form.new_password)}
          className="pl-10"
        />
        <FieldError error={errors.new_password} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="reset-confirm-password">Confirm Password</Label>
        <PasswordInput
          id="reset-confirm-password"
          name="confirm-password"
          autoComplete="new-password"
          required
          placeholder="••••••••"
          value={form.confirm_password}
          onChange={(e) => {
            update("confirm_password", e.target.value);
            validateField("confirm_password", e.target.value);
          }}
          onBlur={() => validateField("confirm_password", form.confirm_password)}
          className="pl-10"
        />
        <FieldError error={errors.confirm_password} />
      </div>

      <Button
        type="submit"
        size="full"
        disabled={loading}
        className="mt-1"
      >
        {loading ? (
          <span className="h-4 w-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
        ) : null}
        Verify & Reset Password
      </Button>

      {error && (
        <div className="flex items-center gap-2 rounded-[14px] border border-[var(--danger)]/20 bg-[var(--danger-soft)] p-3.5 text-xs text-[var(--danger)] animate-fade">
          <Warning className="w-4 h-4 shrink-0" weight="fill" />
          <span className="font-semibold">{error}</span>
        </div>
      )}
    </form>
  );
}
