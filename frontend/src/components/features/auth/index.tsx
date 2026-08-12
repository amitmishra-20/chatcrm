"use client";

import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
  MessageSquare,
  FileSpreadsheet
} from "@/components/icons";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/api";

type Role = "customer" | "business" | "admin";

type AuthFormProps = {
  onLoginSuccess: (token: string, role: Role, rememberMe: boolean, refreshToken?: string) => void;
  onRegisterSuccess: (token: string, role: Role, refreshToken?: string) => void;
  apiRequest: typeof apiRequest;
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

  const handleError = (err: unknown) => {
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
      const payload: {
        user_id: string;
        first_name: string;
        last_name: string;
        mobile_number: string;
        email: string;
        password: string;
        role: "customer" | "business";
        business_name?: string;
        gst_number?: string | null;
      } = {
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

      const res = await apiRequest<{ status: string; email: string; message: string; dev_otp?: string }>(
        "/auth/register",
        "POST",
        payload
      );

      if (res?.dev_otp) {
        toast.info("Verification Code", { description: `Your 6-digit OTP: ${res.dev_otp}` });
        setInfo(`Verification OTP: ${res.dev_otp}`);
        const digits = res.dev_otp.split("");
        if (digits.length === 6) setOtpDigits(digits);
      } else {
        toast.success("OTP Sent", { description: "Verification code sent to your email." });
        setInfo("Verification code sent to your email.");
      }
      setUnverifiedEmail(payload.email);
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
      const payload: {
        email: string;
        otp: string;
        user_id?: string;
        first_name?: string;
        last_name?: string;
        mobile_number?: string;
        password?: string;
        role?: "customer" | "business";
        business_name?: string;
        gst_number?: string | null;
      } = {
        email: unverifiedEmail || registerData.email.trim().toLowerCase(),
        otp: fullOtp,
      };

      if (registerData.user_id && registerData.user_id.trim()) {
        payload.user_id = registerData.user_id.trim();
        payload.first_name = registerData.first_name.trim();
        payload.last_name = registerData.last_name.trim();
        payload.mobile_number = registerData.mobile_number.trim();
        payload.password = registerData.password;
        payload.role = accountType;
        if (accountType === "business") {
          payload.business_name = registerData.business_name.trim();
          payload.gst_number = registerData.gst_number.trim() || null;
        }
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
      const res = await apiRequest<{ status: string; message: string; dev_otp?: string }>("/auth/resend-verification", "POST", { email: targetEmail });
      if (res?.dev_otp) {
        toast.info("New Verification Code", { description: `Your 6-digit OTP: ${res.dev_otp}` });
        setInfo(`New Verification OTP: ${res.dev_otp}`);
        const digits = res.dev_otp.split("");
        if (digits.length === 6) setOtpDigits(digits);
      } else {
        toast.success("OTP Sent", { description: "A new 6-digit code has been sent to your email." });
        setInfo("A new verification code has been sent to your email.");
        setOtpDigits(["", "", "", "", "", ""]);
      }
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
      const res = await apiRequest<{ status: string; message: string; dev_otp?: string }>("/auth/forgot-password", "POST", {
        user_id_or_email: forgotInput.trim(),
      });
      if (res?.dev_otp) {
        toast.info("Password Reset OTP", { description: `Your reset code: ${res.dev_otp}` });
        setInfo(`Password reset OTP: ${res.dev_otp}`);
        setResetData((prev) => ({ ...prev, user_id_or_email: forgotInput.trim(), otp: res.dev_otp || "" }));
      } else {
        toast.success("OTP Sent", { description: "Reset code sent to your registered email." });
        setInfo("OTP sent successfully. Check your email.");
        setResetData((prev) => ({ ...prev, user_id_or_email: forgotInput.trim() }));
      }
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
    <div className="min-h-dvh w-full bg-background grid grid-cols-1 xl:grid-cols-12 font-sans relative overflow-hidden">
      {/* Background Ambient Glow Accents */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Full-page split grid (no card chrome) */}
      <div className="col-span-1 xl:col-span-12 grid grid-cols-1 xl:grid-cols-12 w-full h-full rise-in z-10">
        
        {/* Left Panel: High-Impact Brand Showcase (Wide screens only) */}
        <div className="xl:col-span-6 bg-[linear-gradient(160deg,#9F3408,#C2410C_46%,#E2703A)] p-8 lg:p-10 text-white flex-col justify-between relative overflow-hidden hidden xl:flex select-none">
          {/* Decorative circles */}
          <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -bottom-32 right-8 w-64 h-64 rounded-full bg-black/10 pointer-events-none" />

          {/* Top Logo & Tag */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center p-2.5 shadow-inner">
              <img src="/icon.png" alt="ChatCRM Logo" className="h-full w-full object-contain" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-white block">ChatCRM</span>
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-white/70">Workspace</span>
            </div>
          </div>

          {/* Center Feature Highlights */}
          <div className="relative z-10 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-bold tracking-wide text-white/90 border border-white/20 shadow-xs">
              <Sparkles className="h-3 w-3 text-white/90" /> WhatsApp-linked CRM
            </div>

            <h2 className="text-[28px] font-extrabold tracking-tight leading-[1.15] max-w-[16ch]">
              Your shop, every conversation, one inbox.
            </h2>

            <p className="text-sm text-white/85 leading-relaxed max-w-[36ch] font-medium">
              Quotations, orders and payments handled where your customers already are — on WhatsApp.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white/90">
                <MessageSquare className="h-3 w-3" /> Live chat & file vault
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white/90">
                <FileSpreadsheet className="h-3 w-3" /> Quotes to orders in 2 taps
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white/90">
                <ShieldCheck className="h-3 w-3" /> 2-factor OTP security
              </span>
            </div>
          </div>

          {/* Bottom Footer Badge */}
          <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/75 font-semibold">
            <span className="flex items-center gap-1.5">
              <Zap className="h-3 w-3 text-white/90" /> 99.9% Uptime
            </span>
            <span>256-Bit SSL Encrypted</span>
          </div>
        </div>

        {/* Right Panel: Interactive Form Shell */}
        <div className="xl:col-span-6 bg-card flex flex-col overflow-y-auto">
          <div className="my-auto w-full p-6 sm:p-10 lg:p-12 xl:p-16">
          
          {/* Mobile Top Brand Header */}
          <div className="xl:hidden flex items-center justify-between pb-2 mb-2 border-b border-border">
            <div className="flex items-center gap-2">
              <img src="/icon.png" alt="ChatCRM Logo" className="h-6 w-6 object-contain rounded-xl" />
              <span className="font-extrabold text-sm text-foreground tracking-tight">ChatCRM</span>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-bold text-primary bg-primary/[0.09] px-2 py-0.5 rounded-full border border-primary/20">
              <Sparkles className="h-2.5 w-2.5 text-warning" /> Enterprise Workspace
            </div>
          </div>

          {/* Header Title & Subtitle */}
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
              {mode === "login" && "Welcome back!"}
              {mode === "register" && "Create your workspace"}
              {mode === "verify_email" && "Email Verification"}
              {mode === "forgot" && "Reset Password"}
              {mode === "reset" && "Configure New Password"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1 font-medium">
              {mode === "login" && "Sign in to access your CRM command center."}
              {mode === "register" && "Set up your customer & business operations portal."}
              {mode === "verify_email" && "Enter the 6-digit code sent to your email."}
              {mode === "forgot" && "Enter your email or User ID to receive an OTP."}
              {mode === "reset" && "Verify OTP and set a new password."}
            </p>
          </div>

          {/* Error & Info Alerts */}
          {error && (
            <div className="mb-5 flex flex-col gap-2 rounded-[14px] border border-destructive/20 bg-destructive/[0.12] p-3.5 text-xs text-destructive animate-fade">
              <div className="flex items-center gap-2">
                <CircleAlert className="h-4 w-4 shrink-0 text-destructive" />
                <span className="font-semibold">{error}</span>
              </div>
              {(error.includes("Invalid credentials") || error.includes("does not exist")) && (
                <div className="pt-2 border-t border-destructive/20 flex items-center justify-between">
                  <span className="text-destructive/80">Don&apos;t have an account yet?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setMode("register");
                    }}
                    className="font-bold text-primary underline hover:text-primary/80 transition-colors cursor-pointer"
                  >
                    Create Account
                  </button>
                </div>
              )}
              {error.includes("verify your email") && (
                <div className="pt-2 border-t border-destructive/20 flex items-center justify-between">
                  <span className="text-destructive/80">Need a new verification code?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      if (loginUsername) setUnverifiedEmail(loginUsername.trim());
                      setMode("verify_email");
                      handleResendVerification();
                    }}
                    className="font-bold text-primary underline hover:text-primary/80 transition-colors cursor-pointer"
                  >
                    Resend Code
                  </button>
                </div>
              )}
            </div>
          )}

          {info && (
            <div className="mb-5 flex items-center gap-2 rounded-[14px] border border-success/20 bg-success/[0.12] p-3.5 text-xs text-success animate-fade">
              <CircleAlert className="h-4 w-4 shrink-0 text-success" />
              <span className="font-medium">{info}</span>
            </div>
          )}

          {/* MODE: LOGIN */}
          {mode === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-muted-foreground">User ID or Email</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    required
                    type="text"
                    placeholder="admin@example.com or username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    className="pl-10 h-10 bg-card border-input text-foreground rounded-[10px] text-xs font-medium"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[13px] font-semibold text-muted-foreground">Password</label>
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    required
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="pl-10 pr-10 h-10 bg-card border-input text-foreground rounded-[10px] text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between py-1">
                <label className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                  />
                  Remember Me for 30 Days
                </label>
              </div>

              <Button
                type="submit"
                className="w-full font-bold h-11 rounded-[10px] bg-primary hover:bg-primary/90 text-white cursor-pointer shadow-sm transition-all duration-200 border-none shrink-0"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>
              
              <div className="flex items-center gap-3 text-muted-foreground text-xs font-semibold pt-2">
                <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full font-semibold h-11 rounded-[10px] cursor-pointer"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Continue with Google
              </Button>
              
              <div className="text-center text-xs text-muted-foreground pt-3">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-bold text-primary hover:underline cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </form>
          )}

          {/* MODE: REGISTER */}
          {mode === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3 animate-enter">
              {/* Account Role Selector */}
              <div className="flex justify-center">
                <div className="bg-muted p-1 rounded-xl flex border border-border w-full max-w-xs shadow-inner">
                  <button
                    type="button"
                    className={cn(
                      "flex-1 py-2 text-xs font-bold rounded-[10px] transition-all cursor-pointer text-center",
                      accountType === "customer"
                        ? "bg-primary text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => setAccountType("customer")}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "flex-1 py-2 text-xs font-bold rounded-[10px] transition-all cursor-pointer text-center",
                      accountType === "business"
                        ? "bg-primary text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => setAccountType("business")}
                  >
                    Business
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                <div className="space-y-2 col-span-2">
                  <label className="text-[13px] font-semibold text-muted-foreground">User ID</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                    <Input
                      required
                      placeholder="mybrand"
                      value={registerData.user_id}
                      onChange={(e) => setRegisterData({ ...registerData, user_id: e.target.value })}
                      className="pl-10 h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[13px] font-semibold text-muted-foreground">First Name</label>
                  <Input
                    required
                    placeholder="John"
                    value={registerData.first_name}
                    onChange={(e) => setRegisterData({ ...registerData, first_name: e.target.value })}
                    className="h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[13px] font-semibold text-muted-foreground">Last Name</label>
                  <Input
                    required
                    placeholder="Doe"
                    value={registerData.last_name}
                    onChange={(e) => setRegisterData({ ...registerData, last_name: e.target.value })}
                    className="h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                  />
                </div>

                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">Mobile Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                    <Input
                      required
                      placeholder="9999988888"
                      value={registerData.mobile_number}
                      onChange={(e) => setRegisterData({ ...registerData, mobile_number: e.target.value })}
                      className="pl-10 h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2 col-span-2 sm:col-span-1">
                  <label className="text-[13px] font-semibold text-muted-foreground">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                    <Input
                      required
                      type="password"
                      placeholder="••••••••"
                      value={registerData.password}
                      onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                      className="pl-10 h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2 col-span-2">
                  <label className="text-[13px] font-semibold text-muted-foreground">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                    <Input
                      required
                      type="email"
                      placeholder="john@example.com"
                      value={registerData.email}
                      onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                      className="pl-10 h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                    />
                  </div>
                </div>

                {accountType === "business" && (
                  <>
                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <label className="text-[13px] font-semibold text-muted-foreground">Business Name</label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input
                          required={accountType === "business"}
                          placeholder="My Corp Pvt Ltd"
                          value={registerData.business_name}
                          onChange={(e) => setRegisterData({ ...registerData, business_name: e.target.value })}
                          className="pl-10 h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 col-span-2 sm:col-span-1">
                      <label className="text-[13px] font-semibold text-muted-foreground">GSTIN (Optional)</label>
                      <div className="relative">
                        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input
                          placeholder="22AAAAA1111A1Z1"
                          value={registerData.gst_number}
                          onChange={(e) => setRegisterData({ ...registerData, gst_number: e.target.value })}
                          className="pl-10 h-10 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <Button
                type="submit"
                className="w-full font-bold h-11 rounded-xl bg-primary hover:bg-primary/90 text-white cursor-pointer shadow-sm transition-all duration-200 border-none shrink-0 text-xs"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : null}
                Create Account & Send Verification Code
              </Button>
              
              <div className="text-center text-xs text-muted-foreground pt-1">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-primary hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {/* MODE: VERIFY EMAIL OTP */}
          {mode === "verify_email" && (
            <form onSubmit={handleVerifyEmailSubmit} className="space-y-5 animate-enter">
              <div className="bg-primary/[0.09] border border-primary/20 rounded-[14px] p-4 text-center shadow-xs">
                <div className="h-12 w-12 rounded-[14px] bg-primary text-white flex items-center justify-center mx-auto mb-2 shadow-sm">
                  <Mail className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-foreground">Verify Your Email</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  We have sent a 6-digit verification code to
                </p>
                <p className="text-xs font-extrabold text-primary mt-0.5 truncate px-2">
                  {unverifiedEmail || registerData.email}
                </p>
              </div>

              {/* 6 OTP Input Boxes */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block text-center">
                  Enter 6-Digit Verification Code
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
                        "w-11 h-10 sm:w-12 text-center text-xl font-bold rounded-[10px] border bg-background transition-all outline-none shadow-xs",
                        digit
                          ? "border-primary bg-primary/[0.09] text-primary font-extrabold ring-2 ring-primary/20"
                          : "border-border text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Expiry Timer & Resend Button */}
              <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                <span className="font-medium">
                  Expires in:{" "}
                  <span className={cn("font-bold font-mono tabular-nums", timerSeconds < 60 ? "text-destructive" : "text-primary")}>
                    {formatTimer(timerSeconds)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendCooldown > 0 || loading}
                  className="font-bold text-primary hover:text-primary/80 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors flex items-center gap-1"
                >
                  <RefreshCw className={cn("h-3 w-3", loading ? "animate-spin" : "")} />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <Button
                  type="submit"
                  className="w-full font-bold h-12 rounded-xl bg-primary hover:bg-primary/90 text-white cursor-pointer shadow-sm transition-all border-none"
                  disabled={loading || verifyingSuccess}
                >
                  {loading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin mr-2" />
                  ) : verifyingSuccess ? (
                    <CheckCircle2 className="h-5 w-5 text-success mr-2 animate-bounce" />
                  ) : null}
                  {verifyingSuccess ? "Verified! Signing in..." : "Verify Code & Access CRM"}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setMode("register");
                  }}
                  className="flex items-center justify-center gap-1.5 w-full py-2 text-[13px] font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Registration
                </button>
              </div>
            </form>
          )}

          {/* MODE: FORGOT PASSWORD */}
          {mode === "forgot" && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-muted-foreground">User ID or Email</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    required
                    placeholder="admin@example.com or username"
                    value={forgotInput}
                    onChange={(e) => setForgotInput(e.target.value)}
                    className="pl-10 h-11 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full font-bold h-12 rounded-xl bg-primary hover:bg-primary/90 text-white cursor-pointer shadow-sm transition-all border-none shrink-0"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Generate Reset Code
              </Button>
              <div className="text-center text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-primary hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* MODE: RESET PASSWORD */}
          {mode === "reset" && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-muted-foreground">User ID or Email</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    required
                    value={resetData.user_id_or_email}
                    onChange={(e) => setResetData({ ...resetData, user_id_or_email: e.target.value })}
                    className="pl-10 h-11 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-muted-foreground">OTP Verification Code</label>
                <Input
                  required
                  placeholder="123456"
                  value={resetData.otp}
                  onChange={(e) => setResetData({ ...resetData, otp: e.target.value })}
                  className="h-11 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[13px] font-semibold text-muted-foreground">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  <Input
                    required
                    type="password"
                    placeholder="••••••••"
                    value={resetData.new_password}
                    onChange={(e) => setResetData({ ...resetData, new_password: e.target.value })}
                    className="pl-10 h-11 bg-background border-border text-foreground rounded-xl focus-visible:ring-1 focus-visible:ring-primary/30 text-xs font-medium"
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full font-bold h-12 rounded-xl bg-primary hover:bg-primary/90 text-white cursor-pointer shadow-sm transition-all border-none shrink-0"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Verify & Reset Password
              </Button>
            </form>
          )}

          </div>
        </div>
      </div>
    </div>
  );
}
