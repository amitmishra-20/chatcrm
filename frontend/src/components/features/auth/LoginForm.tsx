"use client";

import { useState } from "react";
import { ArrowRight, Sparkle, Warning } from "@/components/hero-icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { loginSchema } from "@/lib/validation";
import { useFormValidation } from "@/hooks/useFormValidation";
import type { ApiRequestFn } from "./types";

type Role = "customer" | "business" | "admin";

interface LoginFormProps {
  apiRequest: ApiRequestFn;
  onLoginSuccess: (token: string, role: Role, rememberMe: boolean, refreshToken?: string) => void;
  onNavigate: (mode: "register" | "forgot") => void;
  onError: (msg: string) => void;
  onInfo: (msg: string) => void;
  error: string;
  info: string;
  loading: boolean;
  setLoading: (v: boolean) => void;
}

export function LoginForm({
  apiRequest,
  onLoginSuccess,
  onNavigate,
  onError,
  onInfo,
  error,
  info,
  loading,
  setLoading,
}: LoginFormProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const { errors, validate, validateField } = useFormValidation(loginSchema);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError("");
    onInfo("");
    if (!validate({ username, password })) return;
    setLoading(true);
    try {
      const form = new URLSearchParams();
      form.append("username", username.trim());
      form.append("password", password);
      form.append("remember_me", rememberMe.toString());

      const res = await apiRequest<{
        access_token: string;
        role: Role;
        refresh_token: string;
      }>("/auth/login", "POST", form, undefined, {
        "Content-Type": "application/x-www-form-urlencoded",
      });
      onLoginSuccess(res.access_token, res.role, rememberMe, res.refresh_token);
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
      if (msg.toLowerCase().includes("invalid credentials")) {
        msg = "Invalid credentials. Account does not exist or password is incorrect.";
      }
      onError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="inline-flex items-center gap-[7px] text-[10.5px] font-extrabold tracking-[0.15em] uppercase text-primary border border-primary-border bg-primary-soft rounded-full py-[5px] px-3">
        <Sparkle className="w-3.5 h-3.5" weight="fill" />
        Welcome
      </div>

      <Label htmlFor="login-email">Email address</Label>
      <Input
        id="login-email"
        name="username"
        type="text"
        autoComplete="username"
        required
        placeholder="you@yourshop.com"
        value={username}
        onChange={(e) => {
          setUsername(e.target.value);
          validateField("username", e.target.value);
        }}
        onBlur={() => validateField("username", username)}
      />
      <FieldError error={errors.username} />

      <div className="flex justify-between items-center mt-[18px]">
        <Label htmlFor="login-password" className="mb-0">Password</Label>
        <button
          type="button"
          onClick={() => onNavigate("forgot")}
          className="text-xs font-bold text-primary hover:underline cursor-pointer"
        >
          Forgot password?
        </button>
      </div>
      <PasswordInput
        id="login-password"
        name="password"
        autoComplete="current-password"
        required
        placeholder="••••••••••"
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          validateField("password", e.target.value);
        }}
        onBlur={() => validateField("password", password)}
      />
      <FieldError error={errors.password} />

      <label className="flex items-center gap-2 mt-[18px] cursor-pointer select-none">
        <Checkbox
          checked={rememberMe}
          onCheckedChange={(checked) => setRememberMe(checked === true)}
        />
        <span className="text-[12.5px] font-semibold text-text-2">Remember me</span>
      </label>

      <Button
        type="submit"
        size="full"
        disabled={loading}
        className="mt-6"
      >
        {loading ? (
          <span className="h-4 w-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
        ) : (
          "Sign in"
        )}
        {!loading && <ArrowRight className="w-4 h-4" weight="bold" />}
      </Button>

      <div className="flex items-center gap-3.5 text-faint text-[11px] font-bold my-[22px] uppercase tracking-[0.1em] before:content-[''] before:flex-1 before:h-px before:bg-border after:content-[''] after:flex-1 after:h-px after:bg-border">or</div>

      <Button type="button" variant="outline" size="full">
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
        Continue with WhatsApp
      </Button>

      <p className="text-center text-muted text-[12.5px] mt-[26px]">
        New to ChatCRM?{" "}
        <button
          type="button"
          onClick={() => onNavigate("register")}
          className="text-primary font-bold hover:underline cursor-pointer"
        >
          Create a workspace
        </button>
      </p>

      {error && (
        <div className="flex items-center gap-2 rounded-[14px] border border-[var(--danger)]/20 bg-[var(--danger-soft)] p-3.5 text-xs text-[var(--danger)] animate-fade mt-4">
          <Warning className="w-4 h-4 shrink-0" weight="fill" />
          <span className="font-semibold">{error}</span>
        </div>
      )}

      {info && (
        <div className="flex items-center gap-2 rounded-[14px] border border-[var(--success)]/20 bg-[var(--success-soft)] p-3.5 text-xs text-[var(--success)] animate-fade mt-4">
          <span className="font-medium">{info}</span>
        </div>
      )}
    </form>
  );
}
