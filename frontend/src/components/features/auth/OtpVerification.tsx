"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Envelope, Warning } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { otpSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import { cn } from "@/lib/utils";
import type { ApiRequestFn } from "./types";

type Role = "customer" | "business" | "admin";

interface OtpVerificationProps {
  apiRequest: ApiRequestFn;
  email: string;
  registerData?: Record<string, string>;
  accountType?: "customer" | "business";
  devOtp?: string;
  onVerified: (token: string, role: Role, refreshToken?: string) => void;
  onBack: () => void;
  onError: (msg: string) => void;
  error: string;
  loading: boolean;
  setLoading: (v: boolean) => void;
}

export function OtpVerification({
  apiRequest,
  email,
  registerData,
  accountType,
  devOtp,
  onVerified,
  onBack,
  onError,
  error,
  loading,
  setLoading,
}: OtpVerificationProps) {
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [resendCooldown, setResendCooldown] = useState(30);
  const [verifyingSuccess, setVerifyingSuccess] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { errors, validate, validateField } = useFormValidation(otpSchema);

  useEffect(() => {
    if (devOtp) {
      const digits = devOtp.split("");
      if (digits.length === 6) setOtpDigits(digits);
    }
  }, [devOtp]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    interval = setInterval(() => {
      setTimerSeconds((p) => (p > 0 ? p - 1 : 0));
      setResendCooldown((p) => (p > 0 ? p - 1 : 0));
    }, 1000);
    return () => {
      if (interval) clearInterval(interval);
    };
  }, []);

  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const submitOtp = async (fullOtp: string) => {
    if (fullOtp.length < 6) {
      toast.error("Invalid OTP", { description: "Enter all 6 digits." });
      onError("Please enter all 6 digits of your verification code.");
      return;
    }
    if (timerSeconds <= 0) {
      toast.error("OTP Expired", { description: "Click Resend Code." });
      onError("Verification code has expired. Please click Resend Code.");
      return;
    }

    onError("");
    setLoading(true);
    try {
      const payload: Record<string, string> = {
        email,
        otp: fullOtp,
      };

      if (registerData?.user_id) {
        Object.assign(payload, registerData, { role: accountType || "customer" });
      }

      const res = await apiRequest<{
        access_token: string;
        role: Role;
        refresh_token: string;
      }>("/auth/verify-email", "POST", payload);

      setVerifyingSuccess(true);
      toast.success("Verified", { description: "Your account is ready." });
      setTimeout(() => {
        onVerified(res.access_token, res.role, res.refresh_token);
      }, 600);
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

  const handleChange = (idx: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[idx] = digit;
    setOtpDigits(updated);
    validateField("otp", updated.join(""));
    if (digit && idx < 5) inputRefs.current[idx + 1]?.focus();
    const combined = updated.join("");
    if (combined.length === 6 && updated.every((d) => d !== "")) {
      submitOtp(combined);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otpDigits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const newDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) newDigits[i] = pasted[i];
    setOtpDigits(newDigits);
    validateField("otp", newDigits.join(""));
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
    if (pasted.length === 6) submitOtp(pasted);
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    try {
      const res = await apiRequest<{
        status: string;
        message: string;
        dev_otp?: string;
      }>("/auth/resend-verification", "POST", { email });

      if (res?.dev_otp) {
        toast.info("New Code", { description: `OTP: ${res.dev_otp}` });
        const digits = res.dev_otp.split("");
        if (digits.length === 6) setOtpDigits(digits);
      } else {
        toast.success("Sent", { description: "New code sent to your email." });
        setOtpDigits(["", "", "", "", "", ""]);
      }
      setTimerSeconds(300);
      setResendCooldown(30);
      setTimeout(() => inputRefs.current[0]?.focus(), 150);
    } catch {
      onError("Failed to resend code. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const combined = otpDigits.join("");
      if (!validate({ otp: combined })) return;
      submitOtp(combined);
    }} className="space-y-5 animate-enter">
      <div className="bg-primary-soft border border-primary-border rounded-[14px] p-4 text-center shadow-xs">
        <div className="h-12 w-12 rounded-[14px] bg-primary text-on-primary flex items-center justify-center mx-auto mb-2 shadow-sm">
          <Envelope className="w-6 h-6" weight="regular" />
        </div>
        <h3 className="text-base font-bold text-text">Verify Your Email</h3>
        <p className="text-xs text-muted mt-1">
          We sent a 6-digit code to
        </p>
        <p className="text-xs font-extrabold text-primary mt-0.5 truncate px-2">
          {email}
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-muted block text-center">
          Enter 6-Digit Code
        </label>
        <div className="flex justify-between items-center gap-1.5 py-2">
          {otpDigits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => { inputRefs.current[idx] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onBlur={() => validateField("otp", otpDigits.join(""))}
              onPaste={handlePaste}
              className={cn(
                "w-11 h-10 sm:w-12 text-center text-xl font-bold rounded-[10px] border bg-surface transition-all outline-none shadow-xs",
                digit
                  ? "border-primary bg-primary-soft text-primary font-extrabold ring-2 ring-primary/20"
                  : "border-border text-text focus:border-primary focus:ring-2 focus:ring-primary/20",
              )}
            />
          ))}
        </div>
        <FieldError error={errors.otp} />
      </div>

      <div className="flex items-center justify-between text-xs text-muted px-1">
        <span className="font-medium">
          Expires in:{" "}
          <span
            className={cn(
              "font-bold font-mono tabular-nums",
              timerSeconds < 60 ? "text-danger" : "text-primary",
            )}
          >
            {formatTimer(timerSeconds)}
          </span>
        </span>
        <button
          type="button"
          onClick={handleResend}
          disabled={resendCooldown > 0 || loading}
          className="font-bold text-primary hover:text-primary-hover disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
        >
          {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
        </button>
      </div>

      <div className="space-y-2 pt-1">
        <Button
          type="submit"
          size="full"
          disabled={loading || verifyingSuccess}
          className="mt-1"
        >
          {loading ? (
            <span className="h-4 w-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
          ) : verifyingSuccess ? (
            <span className="text-success">✓</span>
          ) : null}
          {verifyingSuccess ? "Verified! Signing in..." : "Verify Code & Access CRM"}
        </Button>

        <button
          type="button"
          onClick={onBack}
          className="flex items-center justify-center gap-1.5 w-full py-2 text-[13px] font-semibold text-muted hover:text-text transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" weight="bold" />
          Back to Registration
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-[14px] border border-[var(--danger)]/20 bg-[var(--danger-soft)] p-3.5 text-xs text-[var(--danger)] animate-fade">
          <Warning className="w-4 h-4 shrink-0" weight="fill" />
          <span className="font-semibold">{error}</span>
        </div>
      )}
    </form>
  );
}
