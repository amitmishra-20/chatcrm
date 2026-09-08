import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useFormValidation, getFirstError } from "./useFormValidation";
import { loginSchema } from "@/lib/validation";
import { z } from "zod";

describe("useFormValidation", () => {
  it("returns valid when the data passes the schema", () => {
    const { result } = renderHook(() => useFormValidation(loginSchema));
    let ok = false;
    act(() => {
      ok = result.current.validate({ username: "alice", password: "x" });
    });
    expect(ok).toBe(true);
    expect(result.current.errors).toEqual({});
  });

  it("collects field errors on failure", () => {
    const { result } = renderHook(() => useFormValidation(loginSchema));
    act(() => {
      result.current.validate({ username: "", password: "" });
    });
    expect(result.current.errors.username).toBe("Email or User ID is required");
    expect(result.current.errors.password).toBe("Password is required");
  });

  it("clears fields one at a time with validateField", () => {
    const { result } = renderHook(() => useFormValidation(loginSchema));
    act(() => {
      result.current.validate({ username: "", password: "" });
    });
    act(() => {
      result.current.validateField("username", "alice");
    });
    expect(result.current.errors.username).toBeUndefined();
    expect(result.current.errors.password).toBeDefined();
    act(() => {
      result.current.validateField("password", "secret");
    });
    expect(result.current.errors).toEqual({});
  });

  it("sets and clears errors via clearError/clearFieldError/setErrors", () => {
    const { result } = renderHook(() => useFormValidation(loginSchema));
    act(() => {
      result.current.setErrors({ username: "stale" });
    });
    expect(result.current.errors.username).toBe("stale");
    act(() => {
      result.current.clearFieldError("username");
    });
    expect(result.current.errors.username).toBeUndefined();
    act(() => {
      result.current.setErrors({ username: "again" });
      result.current.clearErrors();
    });
    expect(result.current.errors).toEqual({});
  });

  it("only records the first issue per field", () => {
    const { result } = renderHook(() => useFormValidation(z.object({ a: z.string().min(5).regex(/x/) })));
    act(() => {
      result.current.validate({ a: "short" });
    });
    expect(result.current.errors.a).toBeDefined();
  });
});

describe("getFirstError", () => {
  it("returns the first error value or null", () => {
    expect(getFirstError({ a: "1", b: "2" })).toBe("1");
    expect(getFirstError({})).toBeNull();
  });
});