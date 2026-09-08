"use client";

import { useState } from "react";
import { Warning } from "@/components/hero-icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { forgotPasswordSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import type { ApiRequestFn } from "./types";

interface ForgotPasswordProps {
  apiRequest: ApiRequestFn;
  onOtpSent: (userIdOrEmail: string, devOtp?: string) => void;
  onNavigate: (mode: "login") => void;
  onError: (msg: string) => void;
  error: string;
  loading: boolean;
  setLoading: (v: boolean) => void;
}

export function ForgotPassword({
  apiRequest,
  onOtpSent,
  onNavigate,
  onError,
  error,
  loading,
  setLoading,
}: ForgotPasswordProps) {
  const [input, setInput] = useState("");
  const { errors, validate, validateField } = useFormValidation(forgotPasswordSchema);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    if (!validate({ user_id_or_email: input })) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        status: string;
        message: string;
        dev_otp?: string;
      }>("/auth/forgot-password", "POST", {
        user_id_or_email: input.trim(),
      });

      if (res?.dev_otp) {
        toast.info("Reset OTP", { description: `Code: ${res.dev_otp}` });
      } else {
        toast.success("OTP Sent", { description: "Check your email." });
      }
      onOtpSent(input.trim(), res?.dev_otp);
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
    <form onSubmit={handleSubmit} className="animate-enter">
      <Label htmlFor="forgot-input">User ID or Email</Label>
      <Input
        id="forgot-input"
        name="username"
        autoComplete="username"
        required
        placeholder="admin@example.com or username"
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          validateField("user_id_or_email", e.target.value);
        }}
        onBlur={() => validateField("user_id_or_email", input)}
      />
      <FieldError error={errors.user_id_or_email} />

      <Button
        type="submit"
        size="full"
        disabled={loading}
        className="mt-6"
      >
        {loading ? (
          <span className="h-4 w-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
        ) : null}
        Generate Reset Code
      </Button>

      <p className="text-center text-muted text-[12.5px] mt-[26px]">
        <button
          type="button"
          onClick={() => onNavigate("login")}
          className="text-primary font-bold hover:underline cursor-pointer"
        >
          Back to Sign In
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
