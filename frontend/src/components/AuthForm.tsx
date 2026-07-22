"use client";

import { useState } from "react";
import { CircleAlert, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

type Role = "customer" | "business" | "admin";

type AuthFormProps = {
  onLoginSuccess: (token: string, role: Role, rememberMe: boolean, refreshToken?: string) => void;
  onRegisterSuccess: (token: string, role: Role, refreshToken?: string) => void;
  apiRequest: <T = any>(...args: any[]) => Promise<T>;
};

export default function AuthForm({ onLoginSuccess, onRegisterSuccess, apiRequest }: AuthFormProps) {
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");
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

      const res = await apiRequest<{ access_token: string; role: Role; refresh_token: string }>(
        "/auth/register",
        "POST",
        payload
      );
      onRegisterSuccess(res.access_token, res.role, res.refresh_token);
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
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
      setInfo("OTP sent successfully. Check your console/email.");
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
    <div className="flex min-height-screen items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md border-border/40 bg-white/90 backdrop-blur-md shadow-2xl rise-in">
        <CardHeader className="text-center pb-4">
          <CardTitle className="text-3xl font-bold tracking-tight text-primary">ChatCRM</CardTitle>
          <CardDescription className="text-sm text-muted-foreground mt-1">
            {mode === "login" && "Welcome back! Access your CRM control center."}
            {mode === "register" && "Get started. Open your premium workspace today."}
            {mode === "forgot" && "Reset your portal access key via email."}
            {mode === "reset" && "Verify OTP and configure your new secure key."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <div className="flex items-center gap-2">
                <CircleAlert className="h-4 w-4 shrink-0 text-red-600" />
                <span className="font-medium">{error}</span>
              </div>
              {(error.includes("Invalid credentials") || error.includes("does not exist")) && (
                <div className="pt-2 border-t border-red-200/70 flex items-center justify-between">
                  <span className="text-red-700/80">Don't have an account yet?</span>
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
            </div>
          )}
          {info && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CircleAlert className="h-4 w-4 shrink-0" />
              <span>{info}</span>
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
                  className="bg-slate-50/50"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-muted-foreground">Password</label>
                  <button
                    type="button"
                    onClick={() => setMode("forgot")}
                    className="text-xs font-medium text-primary hover:underline"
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
                    className="pr-10 bg-slate-50/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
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

              <Button type="submit" className="w-full font-semibold py-5" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Login to CRM
              </Button>
              
              <div className="text-center text-xs text-muted-foreground mt-4">
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-semibold text-primary hover:underline"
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
                    className={accountType === "customer" ? "seg-active" : "seg"}
                    onClick={() => setAccountType("customer")}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    className={accountType === "business" ? "seg-active" : "seg"}
                    onClick={() => setAccountType("business")}
                  >
                    Business
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">User ID (URL slug friendly)</label>
                  <Input
                    required
                    placeholder="mybrand"
                    value={registerData.user_id}
                    onChange={(e) => setRegisterData({ ...registerData, user_id: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">First Name</label>
                  <Input
                    required
                    placeholder="John"
                    value={registerData.first_name}
                    onChange={(e) => setRegisterData({ ...registerData, first_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-muted-foreground">Last Name</label>
                  <Input
                    required
                    placeholder="Doe"
                    value={registerData.last_name}
                    onChange={(e) => setRegisterData({ ...registerData, last_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Mobile Number</label>
                  <Input
                    required
                    placeholder="9999988888"
                    value={registerData.mobile_number}
                    onChange={(e) => setRegisterData({ ...registerData, mobile_number: e.target.value })}
                  />
                </div>
                <div className="space-y-1 col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground">Email</label>
                  <Input
                    required
                    type="email"
                    placeholder="john@example.com"
                    value={registerData.email}
                    onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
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
                      />
                    </div>
                    <div className="space-y-1 col-span-2">
                      <label className="text-xs font-semibold text-muted-foreground">GSTIN (Optional)</label>
                      <Input
                        placeholder="22AAAAA1111A1Z1"
                        value={registerData.gst_number}
                        onChange={(e) => setRegisterData({ ...registerData, gst_number: e.target.value })}
                      />
                    </div>
                  </>
                )}
              </div>

              <Button type="submit" className="w-full font-semibold py-5" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Register Workspace
              </Button>
              
              <div className="text-center text-xs text-muted-foreground mt-4">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-semibold text-primary hover:underline"
                >
                  Sign In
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
                />
              </div>
              <Button type="submit" className="w-full font-semibold py-5" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Generate OTP
              </Button>
              <div className="text-center text-xs">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-semibold text-primary hover:underline"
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
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-muted-foreground">OTP</label>
                <Input
                  required
                  placeholder="123456"
                  value={resetData.otp}
                  onChange={(e) => setResetData({ ...resetData, otp: e.target.value })}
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
                />
              </div>
              <Button type="submit" className="w-full font-semibold py-5" disabled={loading}>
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
