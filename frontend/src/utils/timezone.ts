/**
 * Timezone utilities for ChatCRM.
 * Handles getting, setting, and formatting dates based on the active timezone.
 */

const TIMEZONE_KEY = "chatcrm_timezone_pref";

export function getSystemTimezone(): string {
  if (typeof Intl !== "undefined" && Intl.DateTimeFormat) {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  return "UTC";
}

export function getActiveTimezone(): string {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem(TIMEZONE_KEY);
    if (saved) return saved;
  }
  return getSystemTimezone();
}

export function setActiveTimezone(timezone: string): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(TIMEZONE_KEY, timezone);
    // Dispatch a custom event so other components can listen to timezone updates
    window.dispatchEvent(new Event("timezonechange"));
  }
}

export function getAllTimezones(): string[] {
  try {
    if (typeof Intl !== "undefined" && (Intl as any).supportedValuesOf) {
      return (Intl as any).supportedValuesOf("timeZone");
    }
  } catch (e) {
    console.warn("Intl.supportedValuesOf not supported, using fallback timezones:", e);
  }

  // Fallback to common timezones if supportedValuesOf is not available
  return [
    "UTC",
    "Asia/Kolkata",
    "Asia/Singapore",
    "Asia/Tokyo",
    "Asia/Dubai",
    "Europe/London",
    "Europe/Paris",
    "America/New_York",
    "America/Chicago",
    "America/Denver",
    "America/Los_Angeles",
    "Australia/Sydney",
  ];
}

/**
 * Format a date string using the active timezone
 */
export function formatToLocaleString(
  dateInput: string | Date | undefined | null,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!dateInput) return "";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "";

  try {
    const timeZone = getActiveTimezone();
    return date.toLocaleString(undefined, { timeZone, ...options });
  } catch (err) {
    console.error("Failed to format date to locale string with timezone:", err);
    return date.toLocaleString(undefined, options);
  }
}

export function formatToLocaleDateString(
  dateInput: string | Date | undefined | null,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!dateInput) return "";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "";

  try {
    const timeZone = getActiveTimezone();
    return date.toLocaleDateString(undefined, { timeZone, ...options });
  } catch (err) {
    console.error("Failed to format date to locale date string with timezone:", err);
    return date.toLocaleDateString(undefined, options);
  }
}

export function formatToLocaleTimeString(
  dateInput: string | Date | undefined | null,
  options?: Intl.DateTimeFormatOptions
): string {
  if (!dateInput) return "";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return "";

  try {
    const timeZone = getActiveTimezone();
    return date.toLocaleTimeString(undefined, { timeZone, ...options });
  } catch (err) {
    console.error("Failed to format date to locale time string with timezone:", err);
    return date.toLocaleTimeString(undefined, options);
  }
}
