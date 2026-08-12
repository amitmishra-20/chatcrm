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
    const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    if (intlAny.supportedValuesOf) {
      return intlAny.supportedValuesOf("timeZone");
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
 * Parse a date string safely, ensuring naive ISO strings are treated as UTC.
 */
export function parseDateSafe(dateInput: string | Date | undefined | null): Date | null {
  if (!dateInput) return null;
  if (dateInput instanceof Date) return dateInput;

  let str = String(dateInput).trim();
  if (!str) return null;

  // Replace space with 'T' if it's like 'YYYY-MM-DD HH:mm:ss'
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(str)) {
    str = str.replace(/\s+/, "T");
  }

  // If ISO-like date string without timezone indicator, treat as UTC by appending 'Z'
  if (str.includes("T") && !str.endsWith("Z") && !/[+-]\d{2}:?\d{2}$/.test(str)) {
    str += "Z";
  }

  const date = new Date(str);
  return isNaN(date.getTime()) ? null : date;
}

/**
 * Format a date string using the active timezone
 */
export function formatToLocaleString(
  dateInput: string | Date | undefined | null,
  options?: Intl.DateTimeFormatOptions
): string {
  const date = parseDateSafe(dateInput);
  if (!date) return "";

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
  const date = parseDateSafe(dateInput);
  if (!date) return "";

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
  const date = parseDateSafe(dateInput);
  if (!date) return "";

  try {
    const timeZone = getActiveTimezone();
    return date.toLocaleTimeString(undefined, { timeZone, ...options });
  } catch (err) {
    console.error("Failed to format date to locale time string with timezone:", err);
    return date.toLocaleTimeString(undefined, options);
  }
}
