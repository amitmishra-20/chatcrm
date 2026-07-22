"use client";

import { useState, useRef, useEffect } from "react";
import { ArrowLeft, CheckCircle2, CircleAlert, Eye, EyeOff, Loader2, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Role = "customer" | "business" | "admin";

type AuthFormProps = {
  onLoginSuccess: (token: string, role: Role, rememberMe: boolean, refreshToken?: string) => void;
  onRegisterSuccess: (token: string, role: Role, refreshToken?: string) => void;
  apiRequest: <T = any>(...args: any[]) => Promise<T>;
};

export default function AuthForm({ onLoginSuccess, onRegisterSuccess, apiRequest }: AuthFormProps) {
  const [mode, setMode] = useState<"login" | "register" | "verify_email" | "forgot" | "reset">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [accountType, setAccountType] = useState<"customer" | "business">("customer");
  const [rememberMe, setRememberMe] = useState(false);

  // Form Fields
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [registerData, setRegisterData] = useState({
    user_id: "",
    first_name: "",
    last_name: "",
    mobile_number: "",
    email: "",
    password: "",
    business_name: "",
    gst_number: "",
  });

  const [forgotInput, setForgotInput] = useState("");

  const [resetData, setResetData] = useState({
    user_id_or_email: "",
    otp: "",
    new_password: "",
  });

  // 6-Digit Email OTP Verification State
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [timerSeconds, setTimerSeconds] = useState(300); // 5 minutes expiry
  const [resendCooldown, setResendCooldown] = useState(30); // 30 seconds cooldown
  const [verifyingSuccess, setVerifyingSuccess] = useState(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Timer Effect for 5-minute countdown and 30s resend cooldown
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (mode === "verify_email") {
      interval = setInterval(() => {
        setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [mode]);

  const handleError = (err: any) => {
    console.error(err);
    let msg = "Something went wrong.";
    if (err instanceof Error) {
      try {
        const parsed = JSON.parse(err.message);
        msg = typeof parsed.detail === "string" ? parsed.detail : err.message;
      } catch {
        msg = err.message;
      }
    } else if (typeof err === "string") {
      msg = err;
    }

    if (msg.toLowerCase().includes("invalid credentials")) {
      msg = "Invalid credentials. Account does not exist or password is incorrect.";
    }

    setError(msg);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const form = new URLSearchParams();
      form.append("username", loginUsername.trim());
      form.append("password", loginPassword);
      form.append("remember_me", rememberMe.toString());

      const res = await apiRequest<{ access_token: string; role: Role; refresh_token: string }>(
        "/auth/login",
        "POST",
        form,
        undefined,
        { "Content-Type": "application/x-www-form-urlencoded" }
      );
      onLoginSuccess(res.access_token, res.role, rememberMe, res.refresh_token);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const payload: any = {
        user_id: registerData.user_id.trim(),
        first_name: registerData.first_name.trim(),
        last_name: registerData.last_name.trim(),
        mobile_number: registerData.mobile_number.trim(),
        email: registerData.email.trim().toLowerCase(),
        password: registerData.password,
        role: accountType,
      };

      if (accountType === "business") {
        payload.business_name = registerData.business_name.trim();
        payload.gst_number = registerData.gst_number.trim() || null;
      }

      const res = await apiRequest<{ status: string; email: string; message: string }>(
        "/auth/register",
        "POST",
        payload
      );

      toast.success("OTP Sent", { description: "Verification code sent to your email." });
      setUnverifiedEmail(payload.email);
      setOtpDigits(["", "", "", "", "", ""]);
      setTimerSeconds(300);
      setResendCooldown(30);
      setMode("verify_email");

      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailSubmit = async (e?: React.FormEvent, customOtp?: string) => {
    if (e) e.preventDefault();
    const fullOtp = customOtp || otpDigits.join("");
    if (fullOtp.length < 6) {
      toast.error("Invalid OTP", { description: "Please enter all 6 digits of your verification code." });
      setError("Please enter all 6 digits of your verification code.");
      return;
    }
    if (timerSeconds <= 0) {
      toast.error("OTP Expired", { description: "Verification code has expired. Please click Resend Code." });
      setError("Verification code has expired. Please click Resend Code.");
      return;
    }

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const payload: any = {
        email: unverifiedEmail || registerData.email.trim().toLowerCase(),
        otp: fullOtp,
        user_id: registerData.user_id.trim(),
        first_name: registerData.first_name.trim(),
        last_name: registerData.last_name.trim(),
        mobile_number: registerData.mobile_number.trim(),
        password: registerData.password,
        role: accountType,
      };

      if (accountType === "business") {
        payload.business_name = registerData.business_name.trim();
        payload.gst_number = registerData.gst_number.trim() || null;
      }

      const res = await apiRequest<{ access_token: string; role: Role; refresh_token: string }>(
        "/auth/verify-email",
        "POST",
        payload
      );

      setVerifyingSuccess(true);
      toast.success("Verification Successful", { description: "Your account is verified and ready!" });
      setTimeout(() => {
        onRegisterSuccess(res.access_token, res.role, res.refresh_token);
      }, 600);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setError("");
    setLoading(true);
    try {
      const targetEmail = unverifiedEmail || registerData.email.trim().toLowerCase() || loginUsername.trim();
      await apiRequest("/auth/resend-verification", "POST", { email: targetEmail });
      toast.success("OTP Sent", { description: "A new 6-digit code has been sent to your email." });
      setInfo("A new verification code has been sent to your email.");
      setOtpDigits(["", "", "", "", "", ""]);
      setTimerSeconds(300);
      setResendCooldown(30);
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  // OTP Input Keyboard & Paste Handlers
  const handleOtpChange = (idx: number, val: string) => {
    const digit = val.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[idx] = digit;
    setOtpDigits(updated);

    if (digit && idx < 5) {
      otpInputRefs.current[idx + 1]?.focus();
    }

    const combined = updated.join("");
    if (combined.length === 6 && updated.every((d) => d !== "")) {
      handleVerifyEmailSubmit(undefined, combined);
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[idx] && idx > 0) {
      otpInputRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const newDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      newDigits[i] = pasted[i];
    }
    setOtpDigits(newDigits);

    const focusIdx = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIdx]?.focus();

    if (pasted.length === 6) {
      handleVerifyEmailSubmit(undefined, pasted);
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      await apiRequest("/auth/forgot-password", "POST", {
        user_id_or_email: forgotInput.trim(),
      });
      setInfo("OTP sent successfully. Check your email.");
      setResetData((prev) => ({ ...prev, user_id_or_email: forgotInput.trim() }));
      setMode("reset");
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      await apiRequest("/auth/reset-password", "POST", {
        user_id_or_email: resetData.user_id_or_email.trim(),
        otp: resetData.otp.trim(),
        new_password: resetData.new_password,
      });
      setInfo("Password reset successful. Please login.");
      setMode("login");
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 bg-slate-50/50 dark:bg-slate-950 font-sans">
      <Card className="w-full max-w-md border-border/40 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md shadow-2xl rise-in rounded-3xl overflow-hidden">
        <CardHeader className="text-center pb-4 pt-8">
          <CardTitle className="text-3xl font-extrabold tracking-tight text-primary">ChatCRM</CardTitle>
          <CardDescription className="text-sm text-muted-foreground mt-1">
            {mode === "login" && "Welcome back! Access your CRM control center."}
            {mode === "register" && "Get started. Open your premium workspace today."}
            {mode === "verify_email" && "Verify your email address to complete setup."}
            {mode === "forgot" && "Reset your portal access key via email."}
            {mode === "reset" && "Verify OTP and configure your new secure key."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6 pb-8">
          {error && (
            <div className="flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 dark:bg-rose-950/40 p-3.5 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <CircleAlert className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="font-semibold">{error}</span>
              </div>
              {(error.includes("Invalid credentials") || error.includes("does not exist")) && (
                <div className="pt-2 border-t border-rose-200/70 dark:border-rose-900/50 flex items-center justify-between">
                  <span className="text-rose-700/80 dark:text-rose-400">Don't have an account yet?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setMode("register");
                    }}
                    className="font-semibold text-primary underline hover:text-primary/80 transition-colors cursor-pointer"
                  >
                    Create Account
                  </button>
                </div>
              )}
              {error.includes("verify your email") && (
                <div className="pt-2 border-t border-rose-200/70 dark:border-rose-900/50 flex items-center justify-between">
                  <span className="text-rose-700/80 dark:text-rose-400">Need a new verification code?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      if (loginUsername) setUnverifiedEmail(loginUsername.trim());
                      setMode("verify_email");
                      handleResendVerification();
                    }}
                    className="font-semibold text-primary underline hover:text-primary/80 transition-colors cursor-pointer"
                  >
                    Resend Verification Code
                  </button>
                </div>
              )}
            </div>
          )}
          {info && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/40 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CircleAlert className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="font-medium">{info}</span>
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">User ID or Email</label>
                <Input
                  required
                  type="text"
                  placeholder="admin"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="bg-slate-50/50 dark:bg-slate-800/50 rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-muted-foreground">Password</label>
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    required
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="pr-10 bg-slate-50/50 dark:bg-slate-800/50 rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between py-1">
                <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                  />
                  Remember Me
                </label>
              </div>

              <Button type="submit" className="w-full font-bold py-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md transition-all" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Login to CRM
              </Button>
              
              <div className="text-center text-xs text-muted-foreground mt-4">
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-semibold text-primary hover:underline cursor-pointer"
                >
                  Create Workspace
                </button>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="flex justify-center mb-2">
                <div className="segmented">
                  <button
                    type="button"
                    className={accountType === "customer" ? "seg-active cursor-pointer" : "seg cursor-pointer"}
                    onClick={() => setAccountType("customer")}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    className={accountType === "business" ? "seg-active cursor-pointer" : "seg cursor-pointer"}
                    onClick={() => setAccountType("business")}
                  >
                    Business
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">User ID (URL slug friendly)</label>
                  <Input
                    required
                    placeholder="mybrand"
                    value={registerData.user_id}
                    onChange={(e) => setRegisterData({ ...registerData, user_id: e.target.value })}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">First Name</label>
                  <Input
                    required
                    placeholder="John"
                    value={registerData.first_name}
                    onChange={(e) => setRegisterData({ ...registerData, first_name: e.target.value })}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Last Name</label>
                  <Input
                    required
                    placeholder="Doe"
                    value={registerData.last_name}
                    onChange={(e) => setRegisterData({ ...registerData, last_name: e.target.value })}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Mobile Number</label>
                  <Input
                    required
                    placeholder="9999988888"
                    value={registerData.mobile_number}
                    onChange={(e) => setRegisterData({ ...registerData, mobile_number: e.target.value })}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Email Address</label>
                  <Input
                    required
                    type="email"
                    placeholder="john@example.com"
                    value={registerData.email}
                    onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Password</label>
                  <Input
                    required
                    type="password"
                    placeholder="••••••••"
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    className="rounded-xl"
                  />
                </div>

                {accountType === "business" && (
                  <>
                    <div className="space-y-1 col-span-2">
                      <label className="text-xs font-semibold text-muted-foreground">Business Name</label>
                      <Input
                        required={accountType === "business"}
                        placeholder="My Corp"
                        value={registerData.business_name}
                        onChange={(e) => setRegisterData({ ...registerData, business_name: e.target.value })}
                        className="rounded-xl"
                      />
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-xs font-semibold text-muted-foreground">GSTIN (Optional)</label>
                      <Input
                        placeholder="22AAAAA1111A1Z1"
                        value={registerData.gst_number}
                        onChange={(e) => setRegisterData({ ...registerData, gst_number: e.target.value })}
                        className="rounded-xl"
                      />
                    </div>
                  </>
                )}
              </div>

              <Button type="submit" className="w-full font-bold py-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md transition-all mt-2" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Create Account
              </Button>
              
              <div className="text-center text-xs text-muted-foreground mt-4">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-semibold text-primary hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {mode === "verify_email" && (
            <form onSubmit={handleVerifyEmailSubmit} className="space-y-5 animate-in fade-in zoom-in-95 duration-200">
              <div className="bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 rounded-2xl p-4 text-center">
                <div className="h-12 w-12 rounded-full bg-indigo-100 dark:bg-indigo-900/80 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mx-auto mb-2">
                  <Mail className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Verify Your Email</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  We have sent a 6-digit verification code to
                </p>
                <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 truncate px-2">
                  {unverifiedEmail || registerData.email}
                </p>
              </div>

              {/* 6 OTP Input Boxes */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block text-center">
                  Enter 6-Digit Code
                </label>
                <div className="flex justify-between items-center gap-1.5 py-2">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className={cn(
                        "w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-bold rounded-xl border bg-slate-50/70 dark:bg-slate-800/70 transition-all outline-none shadow-xs",
                        digit
                          ? "border-indigo-600 bg-indigo-50/30 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-extrabold ring-2 ring-indigo-500/20"
                          : "border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Expiry Timer & Resend Button */}
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                <span className="font-medium">
                  Expires in:{" "}
                  <span className={cn("font-bold font-mono", timerSeconds < 60 ? "text-rose-600" : "text-indigo-600 dark:text-indigo-400")}>
                    {formatTimer(timerSeconds)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendCooldown > 0 || loading}
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors flex items-center gap-1"
                >
                  <RefreshCw className={cn("h-3 w-3", loading ? "animate-spin" : "")} />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <Button
                  type="submit"
                  className="w-full font-bold py-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md transition-all"
                  disabled={loading || verifyingSuccess}
                >
                  {loading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin mr-2" />
                  ) : verifyingSuccess ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-300 mr-2 animate-bounce" />
                  ) : null}
                  {verifyingSuccess ? "Verified! Signing in..." : "Verify & Create Account"}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setMode("register");
                  }}
                  className="flex items-center justify-center gap-1.5 w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Registration
                </button>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">User ID or Email</label>
                <Input
                  required
                  placeholder="admin"
                  value={forgotInput}
                  onChange={(e) => setForgotInput(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <Button type="submit" className="w-full font-bold py-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md transition-all" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Generate Password Reset OTP
              </Button>
              <div className="text-center text-xs">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-semibold text-primary hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {mode === "reset" && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">User ID or Email</label>
                <Input
                  required
                  value={resetData.user_id_or_email}
                  onChange={(e) => setResetData({ ...resetData, user_id_or_email: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">OTP</label>
                <Input
                  required
                  placeholder="123456"
                  value={resetData.otp}
                  onChange={(e) => setResetData({ ...resetData, otp: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">New Password</label>
                <Input
                  required
                  type="password"
                  placeholder="••••••••"
                  value={resetData.new_password}
                  onChange={(e) => setResetData({ ...resetData, new_password: e.target.value })}
                  className="rounded-xl"
                />
              </div>
              <Button type="submit" className="w-full font-bold py-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md transition-all" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Verify & Reset Password
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
