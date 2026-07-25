"use client";

import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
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
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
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
      const payload: any = {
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
      const res = await apiRequest<any>("/auth/resend-verification", "POST", { email: targetEmail });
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
      const res = await apiRequest<any>("/auth/forgot-password", "POST", {
        user_id_or_email: forgotInput.trim(),
      });
      if (res?.dev_otp) {
        toast.info("Password Reset OTP", { description: `Your reset code: ${res.dev_otp}` });
        setInfo(`Password reset OTP: ${res.dev_otp}`);
        setResetData((prev) => ({ ...prev, user_id_or_email: forgotInput.trim(), otp: res.dev_otp }));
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
    <div className="min-h-screen sm:h-screen bg-[#F8F9FD] flex items-center justify-center p-2 sm:p-4 lg:p-6 font-sans relative overflow-hidden">
      {/* Background Ambient Glow Accents */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container Card */}
      <Card className="max-w-5xl w-full max-h-[98vh] sm:max-h-[94vh] bg-white rounded-3xl border border-slate-200/80 shadow-[0_24px_70px_rgba(15,23,42,0.09)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 rise-in z-10 my-auto">
        
        {/* Left Panel: High-Impact Brand Showcase (Desktop only) */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#4F46E5] via-[#5A52F4] to-[#3B82F6] p-6 lg:p-8 text-white flex-col justify-between relative overflow-hidden hidden lg:flex select-none">
          {/* Subtle background overlay shapes */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-black/10 rounded-full blur-2xl pointer-events-none" />

          {/* Top Logo & Tag */}
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center p-2 shadow-inner">
                <img src="/icon.png" alt="ChatCRM Logo" className="h-full w-full object-contain" />
              </div>
              <div>
                <span className="font-extrabold text-lg tracking-tight text-white block">ChatCRM</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200">Customer Platform</span>
              </div>
            </div>
          </div>

          {/* Center Feature Highlights */}
          <div className="relative z-10 space-y-4 my-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold tracking-wide text-indigo-100 border border-white/20 shadow-xs">
              <Sparkles className="h-3 w-3 text-amber-300" /> Enterprise-Grade CRM
            </div>

            <h2 className="text-2xl font-extrabold tracking-tight leading-snug">
              Empower Your Sales & Customer Operations
            </h2>

            <p className="text-xs text-indigo-100/90 leading-relaxed font-medium">
              Experience seamless customer communication, instant quotation management, and secure multi-tenant CRM workflows.
            </p>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm p-2.5 rounded-2xl border border-white/15">
                <div className="h-7 w-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <MessageSquare className="h-3.5 w-3.5 text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Live Customer Messaging</p>
                  <p className="text-[10px] text-indigo-100/80">Real-time chat & file vault</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm p-2.5 rounded-2xl border border-white/15">
                <div className="h-7 w-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-white" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Automated Quotations</p>
                  <p className="text-[10px] text-indigo-100/80">Instant PDF proposals & deal tracking</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm p-2.5 rounded-2xl border border-white/15">
                <div className="h-7 w-7 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Bank-Grade Account Security</p>
                  <p className="text-[10px] text-indigo-100/80">Encrypted 2-factor OTP verification</p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Footer Badge */}
          <div className="relative z-10 pt-3 border-t border-white/15 flex items-center justify-between text-[10px] text-indigo-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <Zap className="h-3 w-3 text-amber-300" /> 99.9% Operational Uptime
            </span>
            <span>256-Bit SSL Encrypted</span>
          </div>
        </div>

        {/* Right Panel: Interactive Form Shell */}
        <div className="lg:col-span-7 p-4 sm:p-5 lg:p-6 flex flex-col justify-center bg-white">
          
          {/* Mobile Top Brand Header */}
          <div className="lg:hidden flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <img src="/icon.png" alt="ChatCRM Logo" className="h-6 w-6 object-contain rounded-xl" />
              <span className="font-extrabold text-sm text-slate-800 tracking-tight">ChatCRM</span>
            </div>
            <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5A52F4] bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
              <Sparkles className="h-2.5 w-2.5 text-amber-500" /> Enterprise Workspace
            </div>
          </div>

          {/* Header Title & Subtitle */}
          <div className="mb-2.5 sm:mb-3.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {mode === "login" && "Welcome back!"}
              {mode === "register" && "Create your workspace"}
              {mode === "verify_email" && "Email Verification"}
              {mode === "forgot" && "Reset Password"}
              {mode === "reset" && "Configure New Password"}
            </h1>
            <p className="text-[11px] text-slate-500 mt-0.5 font-medium">
              {mode === "login" && "Sign in to access your CRM command center."}
              {mode === "register" && "Set up your customer & business operations portal."}
              {mode === "verify_email" && "Enter the 6-digit code sent to your email."}
              {mode === "forgot" && "Enter your email or User ID to receive an OTP."}
              {mode === "reset" && "Verify OTP and set a new password."}
            </p>
          </div>

          {/* Error & Info Alerts */}
          {error && (
            <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-700 animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <CircleAlert className="h-4 w-4 shrink-0 text-rose-600" />
                <span className="font-semibold">{error}</span>
              </div>
              {(error.includes("Invalid credentials") || error.includes("does not exist")) && (
                <div className="pt-2 border-t border-rose-200/70 flex items-center justify-between">
                  <span className="text-rose-700/80">Don't have an account yet?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setMode("register");
                    }}
                    className="font-bold text-[#5A52F4] underline hover:text-indigo-800 transition-colors cursor-pointer"
                  >
                    Create Account
                  </button>
                </div>
              )}
              {error.includes("verify your email") && (
                <div className="pt-2 border-t border-rose-200/70 flex items-center justify-between">
                  <span className="text-rose-700/80">Need a new verification code?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      if (loginUsername) setUnverifiedEmail(loginUsername.trim());
                      setMode("verify_email");
                      handleResendVerification();
                    }}
                    className="font-bold text-[#5A52F4] underline hover:text-indigo-800 transition-colors cursor-pointer"
                  >
                    Resend Code
                  </button>
                </div>
              )}
            </div>
          )}

          {info && (
            <div className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs text-emerald-700 animate-in fade-in duration-200">
              <CircleAlert className="h-4 w-4 shrink-0 text-emerald-600" />
              <span className="font-medium">{info}</span>
            </div>
          )}

          {/* MODE: LOGIN */}
          {mode === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">User ID or Email</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <Input
                    required
                    type="text"
                    placeholder="admin@example.com or username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    className="pl-10 h-11 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600">Password</label>
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-semibold text-[#5A52F4] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <Input
                    required
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="pl-10 pr-10 h-11 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between py-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#5A52F4] focus:ring-[#5A52F4] h-4 w-4 cursor-pointer"
                  />
                  Remember Me for 30 Days
                </label>
              </div>

              <Button
                type="submit"
                className="w-full font-bold h-12 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white cursor-pointer shadow-md hover:shadow-lg transition-all duration-200 border-none shrink-0"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Login to Workspace
              </Button>
              
              <div className="text-center text-xs text-slate-500 pt-3">
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-bold text-[#5A52F4] hover:underline cursor-pointer"
                >
                  Create Account
                </button>
              </div>
            </form>
          )}

          {/* MODE: REGISTER */}
          {mode === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-2 animate-in fade-in duration-200">
              {/* Account Role Selector */}
              <div className="flex justify-center">
                <div className="bg-slate-100 p-0.5 rounded-xl flex border border-slate-200/60 w-full max-w-xs shadow-inner">
                  <button
                    type="button"
                    className={cn(
                      "flex-1 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer text-center",
                      accountType === "customer"
                        ? "bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                    onClick={() => setAccountType("customer")}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    className={cn(
                      "flex-1 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer text-center",
                      accountType === "business"
                        ? "bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                    onClick={() => setAccountType("business")}
                  >
                    Business
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5">
                <div className="space-y-0.5 col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">User ID</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <Input
                      required
                      placeholder="mybrand"
                      value={registerData.user_id}
                      onChange={(e) => setRegisterData({ ...registerData, user_id: e.target.value })}
                      className="pl-9 h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-0.5">
                  <label className="text-[11px] font-semibold text-slate-600">First Name</label>
                  <Input
                    required
                    placeholder="John"
                    value={registerData.first_name}
                    onChange={(e) => setRegisterData({ ...registerData, first_name: e.target.value })}
                    className="h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                </div>

                <div className="space-y-0.5">
                  <label className="text-[11px] font-semibold text-slate-600">Last Name</label>
                  <Input
                    required
                    placeholder="Doe"
                    value={registerData.last_name}
                    onChange={(e) => setRegisterData({ ...registerData, last_name: e.target.value })}
                    className="h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                </div>

                <div className="space-y-0.5 col-span-2 sm:col-span-1">
                  <label className="text-[11px] font-semibold text-slate-600">Mobile Number</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <Input
                      required
                      placeholder="9999988888"
                      value={registerData.mobile_number}
                      onChange={(e) => setRegisterData({ ...registerData, mobile_number: e.target.value })}
                      className="pl-9 h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-0.5 col-span-2 sm:col-span-1">
                  <label className="text-[11px] font-semibold text-slate-600">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <Input
                      required
                      type="password"
                      placeholder="••••••••"
                      value={registerData.password}
                      onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                      className="pl-9 h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-0.5 col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <Input
                      required
                      type="email"
                      placeholder="john@example.com"
                      value={registerData.email}
                      onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                      className="pl-9 h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                    />
                  </div>
                </div>

                {accountType === "business" && (
                  <>
                    <div className="space-y-0.5 col-span-2 sm:col-span-1">
                      <label className="text-[11px] font-semibold text-slate-600">Business Name</label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                        <Input
                          required={accountType === "business"}
                          placeholder="My Corp Pvt Ltd"
                          value={registerData.business_name}
                          onChange={(e) => setRegisterData({ ...registerData, business_name: e.target.value })}
                          className="pl-9 h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                        />
                      </div>
                    </div>

                    <div className="space-y-0.5 col-span-2 sm:col-span-1">
                      <label className="text-[11px] font-semibold text-slate-600">GSTIN (Optional)</label>
                      <div className="relative">
                        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                        <Input
                          placeholder="22AAAAA1111A1Z1"
                          value={registerData.gst_number}
                          onChange={(e) => setRegisterData({ ...registerData, gst_number: e.target.value })}
                          className="pl-9 h-9 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <Button
                type="submit"
                className="w-full font-bold h-9.5 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white cursor-pointer shadow-md hover:shadow-lg transition-all duration-200 border-none shrink-0 mt-1 text-xs"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : null}
                Create Account & Send Verification Code
              </Button>
              
              <div className="text-center text-xs text-slate-500 pt-1">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-[#5A52F4] hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {/* MODE: VERIFY EMAIL OTP */}
          {mode === "verify_email" && (
            <form onSubmit={handleVerifyEmailSubmit} className="space-y-5 animate-in fade-in zoom-in-95 duration-200">
              <div className="bg-gradient-to-br from-indigo-50/80 to-blue-50/50 border border-indigo-100 rounded-2xl p-4 text-center shadow-xs">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white flex items-center justify-center mx-auto mb-2 shadow-md">
                  <Mail className="h-6 w-6" />
                </div>
                <h3 className="text-base font-bold text-slate-800">Verify Your Email</h3>
                <p className="text-xs text-slate-500 mt-1">
                  We have sent a 6-digit verification code to
                </p>
                <p className="text-xs font-extrabold text-[#5A52F4] mt-0.5 truncate px-2">
                  {unverifiedEmail || registerData.email}
                </p>
              </div>

              {/* 6 OTP Input Boxes */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block text-center">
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
                        "w-11 h-13 sm:w-12 sm:h-14 text-center text-xl font-bold rounded-xl border bg-white transition-all outline-none shadow-xs",
                        digit
                          ? "border-indigo-600 bg-indigo-50/40 text-[#5A52F4] font-extrabold ring-2 ring-indigo-500/20"
                          : "border-slate-200 text-slate-800 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Expiry Timer & Resend Button */}
              <div className="flex items-center justify-between text-xs text-slate-500 px-1">
                <span className="font-medium">
                  Expires in:{" "}
                  <span className={cn("font-bold font-mono", timerSeconds < 60 ? "text-rose-600" : "text-[#5A52F4]")}>
                    {formatTimer(timerSeconds)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resendCooldown > 0 || loading}
                  className="font-bold text-[#5A52F4] hover:text-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors flex items-center gap-1"
                >
                  <RefreshCw className={cn("h-3 w-3", loading ? "animate-spin" : "")} />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-1">
                <Button
                  type="submit"
                  className="w-full font-bold h-12 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white cursor-pointer shadow-md hover:shadow-lg transition-all border-none"
                  disabled={loading || verifyingSuccess}
                >
                  {loading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin mr-2" />
                  ) : verifyingSuccess ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-300 mr-2 animate-bounce" />
                  ) : null}
                  {verifyingSuccess ? "Verified! Signing in..." : "Verify Code & Access CRM"}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setMode("register");
                  }}
                  className="flex items-center justify-center gap-1.5 w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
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
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">User ID or Email</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <Input
                    required
                    placeholder="admin@example.com or username"
                    value={forgotInput}
                    onChange={(e) => setForgotInput(e.target.value)}
                    className="pl-10 h-11 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full font-bold h-12 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white cursor-pointer shadow-md hover:shadow-lg transition-all border-none shrink-0"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Generate Reset Code
              </Button>
              <div className="text-center text-xs pt-2">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold text-[#5A52F4] hover:underline cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* MODE: RESET PASSWORD */}
          {mode === "reset" && (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">User ID or Email</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <Input
                    required
                    value={resetData.user_id_or_email}
                    onChange={(e) => setResetData({ ...resetData, user_id_or_email: e.target.value })}
                    className="pl-10 h-11 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">OTP Verification Code</label>
                <Input
                  required
                  placeholder="123456"
                  value={resetData.otp}
                  onChange={(e) => setResetData({ ...resetData, otp: e.target.value })}
                  className="h-11 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600">New Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <Input
                    required
                    type="password"
                    placeholder="••••••••"
                    value={resetData.new_password}
                    onChange={(e) => setResetData({ ...resetData, new_password: e.target.value })}
                    className="pl-10 h-11 bg-white border-slate-200 text-slate-800 rounded-xl focus-visible:ring-1 focus-visible:ring-indigo-500/30 text-xs font-medium"
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full font-bold h-12 rounded-xl bg-gradient-to-br from-[#6456F1] to-[#4A8DFF] text-white cursor-pointer shadow-md hover:shadow-lg transition-all border-none shrink-0"
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Verify & Reset Password
              </Button>
            </form>
          )}

        </div>
      </Card>
    </div>
  );
}
