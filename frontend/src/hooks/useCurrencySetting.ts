"use client";

import { useState } from "react";
import { useAuthContext } from "@/contexts/AuthContext";
import { apiRequest } from "@/lib/api";
import { parseError, notifySuccess, notifyError } from "@/lib/helpers";

export function useCurrencySetting() {
  const { token, currentUser, role, setCurrentUser } = useAuthContext();
  const [saving, setSaving] = useState(false);
  const value = currentUser?.currency || "INR";

  const handleChange = async (next: string) => {
    setSaving(true);
    try {
      await apiRequest("/profile/me", "PATCH", { currency: next }, token);
      setCurrentUser?.((prev) => (prev ? { ...prev, currency: next } : prev));
      notifySuccess(`Currency set to ${next}`);
    } catch (e) {
      notifyError(parseError(e));
    } finally {
      setSaving(false);
    }
  };

  return {
    value,
    saving,
    handleChange,
    label: role === "business" ? "Base currency" : "Preferred currency",
  };
}