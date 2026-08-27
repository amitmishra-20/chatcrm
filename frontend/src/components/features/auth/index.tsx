"use client";

import { useState } from "react";
import { AuthBrandPanel } from "./AuthBrandPanel";
import { LoginForm } from "./LoginForm";
import { RegisterForm } from "./RegisterForm";
import { OtpVerification } from "./OtpVerification";
import { ForgotPassword } from "./ForgotPassword";
import { ResetPassword } from "./ResetPassword";
import type { ApiRequestFn } from "./types";

type Role = "customer" | "business" | "admin";
type AuthMode = "login" | "register" | "verify_email" | "forgot" | "reset";

interface AuthFormProps {
  onLoginSuccess: (token: string, role: Role, rememberMe: boolean, refreshToken?: string) => void;
  onRegisterSuccess: (token: string, role: Role, refreshToken?: string) => void;
  apiRequest: ApiRequestFn;
}

const MODE_TITLES: Record<AuthMode, string> = {
  login: "Sign in to your workspace",
  register: "Create your workspace",
  verify_email: "Email Verification",
  forgot: "Reset Password",
  reset: "Configure New Password",
};

const MODE_SUBTITLES: Record<AuthMode, string> = {
  login: "Good to see you again. Enter your details to continue.",
  register: "Set up your customer & business operations portal.",
  verify_email: "Enter the 6-digit code sent to your email.",
  forgot: "Enter your email or User ID to receive an OTP.",
  reset: "Verify OTP and set a new password.",
};

export default function AuthForm({ onLoginSuccess, onRegisterSuccess, apiRequest }: AuthFormProps) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const [otpEmail, setOtpEmail] = useState("");
  const [otpDevOtp, setOtpDevOtp] = useState<string | undefined>();
  const [registerData, setRegisterData] = useState<Record<string, string>>({});
  const [accountType, setAccountType] = useState<"customer" | "business">("customer");

  const [resetUserIdOrEmail, setResetUserIdOrEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");

  const navigate = (target: AuthMode) => {
    setError("");
    setInfo("");
    setMode(target);
  };

  const handleRegisterComplete = (
    email: string,
    data: Record<string, string>,
    type: "customer" | "business",
    devOtp?: string
  ) => {
    setOtpEmail(email);
    setRegisterData(data);
    setAccountType(type);
    setOtpDevOtp(devOtp);
    setMode("verify_email");
  };

  const handleOtpVerified = (token: string, role: Role, refreshToken?: string) => {
    onRegisterSuccess(token, role, refreshToken);
  };

  const handleForgotOtpSent = (userIdOrEmail: string, devOtp?: string) => {
    setResetUserIdOrEmail(userIdOrEmail);
    setResetOtp("");
    setMode("reset");
  };

  const handleResetSuccess = () => {
    setInfo("Password reset successful. Please login.");
    setMode("login");
  };

  return (
    <div className="flex h-dvh overflow-hidden max-[820px]:h-auto max-[820px]:min-h-dvh max-[820px]:overflow-visible">
      <AuthBrandPanel />

      <div className="flex-1 bg-surface flex items-center justify-center p-12 max-[820px]:py-7 max-[820px]:px-[18px]">
        <div className="w-full max-w-[384px]">
          <h1 className="font-[family-name:var(--font-head)] text-[26px] tracking-[-0.02em] font-bold">{MODE_TITLES[mode]}</h1>
          <p className="text-muted text-[13.5px] mt-2 mb-7">{MODE_SUBTITLES[mode]}</p>

          {mode === "login" && (
            <LoginForm
              apiRequest={apiRequest}
              onLoginSuccess={onLoginSuccess}
              onNavigate={navigate}
              onError={setError}
              onInfo={setInfo}
              error={error}
              info={info}
              loading={loading}
              setLoading={setLoading}
            />
          )}

          {mode === "register" && (
            <RegisterForm
              apiRequest={apiRequest}
              onRegisterComplete={handleRegisterComplete}
              onNavigate={() => navigate("login")}
              onError={setError}
              error={error}
              loading={loading}
              setLoading={setLoading}
            />
          )}

          {mode === "verify_email" && (
            <OtpVerification
              apiRequest={apiRequest}
              email={otpEmail}
              registerData={registerData}
              accountType={accountType}
              devOtp={otpDevOtp}
              onVerified={handleOtpVerified}
              onBack={() => navigate("register")}
              onError={setError}
              error={error}
              loading={loading}
              setLoading={setLoading}
            />
          )}

          {mode === "forgot" && (
            <ForgotPassword
              apiRequest={apiRequest}
              onOtpSent={handleForgotOtpSent}
              onNavigate={() => navigate("login")}
              onError={setError}
              error={error}
              loading={loading}
              setLoading={setLoading}
            />
          )}

          {mode === "reset" && (
            <ResetPassword
              apiRequest={apiRequest}
              userIdOrEmail={resetUserIdOrEmail}
              prefilledOtp={resetOtp}
              onSuccess={handleResetSuccess}
              onError={setError}
              error={error}
              loading={loading}
              setLoading={setLoading}
            />
          )}

          {info && mode !== "login" && (
            <div className="mt-4 flex items-center gap-2 rounded-[14px] border border-[var(--success)]/20 bg-[var(--success-soft)] p-3.5 text-xs text-[var(--success)] animate-fade">
              <span className="font-medium">{info}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
