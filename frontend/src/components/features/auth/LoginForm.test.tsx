import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LoginForm } from "./LoginForm";
import type { ApiRequestFn } from "./types";

function setup(props: Partial<Parameters<typeof LoginForm>[0]> = {}) {
  const mockRequest = vi.fn(async () => ({
  access_token: "tok-123",
  role: "business",
  refresh_token: "refresh-1",
}));
const apiRequest: ApiRequestFn = mockRequest as unknown as ApiRequestFn;
  const onLoginSuccess = vi.fn();
  const onNavigate = vi.fn();
  const onError = vi.fn();
  const onInfo = vi.fn();
  const setLoading = vi.fn();
  const { container } = render(
    <LoginForm
      apiRequest={apiRequest}
      onLoginSuccess={onLoginSuccess}
      onNavigate={onNavigate}
      onError={onError}
      onInfo={onInfo}
      error=""
      info=""
      loading={false}
      setLoading={setLoading}
      {...props}
    />,
  );
  return { container, mockRequest, apiRequest, onLoginSuccess, onNavigate, onError, onInfo, setLoading };
}

async function fillAndSubmit(mockRequest: ReturnType<typeof vi.fn>) {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "owner@shop.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "secret" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  const form = mockRequest.mock.calls[0][2] as URLSearchParams;
  return form;
}

describe("LoginForm", () => {
  it("renders the auth form fields and navigation affordances", () => {
    setup();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByText("Forgot password?")).toBeInTheDocument();
    expect(screen.getByText("Create a workspace")).toBeInTheDocument();
  });

  it("submits urlencoded credentials and reports success", async () => {
    const { mockRequest, onLoginSuccess, setLoading } = setup();
    const form = await fillAndSubmit(mockRequest);

    expect(mockRequest).toHaveBeenCalledWith(
      "/auth/login",
      "POST",
      expect.any(URLSearchParams),
      undefined,
      { "Content-Type": "application/x-www-form-urlencoded" },
    );
    expect(form.get("username")).toBe("owner@shop.com");
    expect(form.get("password")).toBe("secret");
    expect(form.get("remember_me")).toBe("false");

    expect(onLoginSuccess).toHaveBeenCalledWith("tok-123", "business", false, "refresh-1");
    expect(setLoading).toHaveBeenCalledWith(true);
    expect(setLoading).toHaveBeenLastCalledWith(false);
  });

  it("blocks empty submissions with validation errors", () => {
    const { container, apiRequest, onError, setLoading } = setup();
    fireEvent.submit(container.querySelector("form")!);

    expect(screen.getByText("Email or User ID is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(apiRequest).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith("");
    expect(setLoading).not.toHaveBeenCalled();
  });

  it("shows the backend detail message on failure", async () => {
    const { mockRequest, onError } = setup();
    mockRequest.mockRejectedValue(new Error(JSON.stringify({ detail: "User not found" })));
    await fillAndSubmit(mockRequest);
    expect(onError).toHaveBeenCalledWith("User not found");
  });

  it("humanizes invalid-credentials errors", async () => {
    const { mockRequest, onError } = setup();
    mockRequest.mockRejectedValue(new Error(JSON.stringify({ detail: "Invalid credentials" })));
    await fillAndSubmit(mockRequest);
    expect(onError).toHaveBeenCalledWith(
      "Invalid credentials. Account does not exist or password is incorrect.",
    );
  });

  it("renders plain error messages when the failure is not JSON", async () => {
    const { mockRequest, onError } = setup();
    mockRequest.mockRejectedValue(new Error("Network down"));
    await fillAndSubmit(mockRequest);
    expect(onError).toHaveBeenCalledWith("Network down");
  });

  it("shows a spinner and disables the button while loading", () => {
    setup({ loading: true });
    const submit = screen.getByRole("button", { name: "" });
    expect(submit).toBeDisabled();
    expect(screen.queryByText("Sign in")).not.toBeInTheDocument();
  });

  it("renders the error banner when an error message is provided", () => {
    setup({ error: "Something went wrong." });
    expect(screen.getByText("Something went wrong.")).toBeInTheDocument();
  });

  describe("remember me", () => {
    it("renders a Remember me checkbox, unchecked by default", () => {
      setup();
      const checkbox = screen.getByRole("checkbox", { name: "Remember me" });
      expect(checkbox).toBeInTheDocument();
      expect(checkbox).not.toBeChecked();
    });

    it("unchecked sends remember_me=false and keeps the session private", async () => {
      const { mockRequest, onLoginSuccess } = setup();
      const form = await fillAndSubmit(mockRequest);
      expect(form.get("remember_me")).toBe("false");
      expect(onLoginSuccess).toHaveBeenCalledWith("tok-123", "business", false, "refresh-1");
    });

    it("checked sends remember_me=true and persists the session", async () => {
      const { mockRequest, onLoginSuccess } = setup();
      fireEvent.click(screen.getByText("Remember me"));
      const form = await fillAndSubmit(mockRequest);
      expect(form.get("remember_me")).toBe("true");
      expect(onLoginSuccess).toHaveBeenCalledWith("tok-123", "business", true, "refresh-1");
    });
  });

  it("forwards navigation clicks", () => {
    const { onNavigate } = setup();
    fireEvent.click(screen.getByText("Forgot password?"));
    expect(onNavigate).toHaveBeenCalledWith("forgot");
    fireEvent.click(screen.getByText("Create a workspace"));
    expect(onNavigate).toHaveBeenCalledWith("register");
  });
});