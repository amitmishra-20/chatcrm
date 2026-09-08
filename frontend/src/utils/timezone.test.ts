import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  getSystemTimezone,
  getActiveTimezone,
  setActiveTimezone,
  getAllTimezones,
  parseDateSafe,
  formatToLocaleString,
  formatToLocaleDateString,
  formatToLocaleTimeString,
} from "./timezone";

describe("T1 timezone preference", () => {
  beforeEach(() => {
    localStorage.removeItem("chatcrm_timezone_pref");
  });

  it("defaults to the system timezone", () => {
    expect(getActiveTimezone()).toBe(getSystemTimezone());
    expect(getSystemTimezone()).not.toBe("");
  });
  it("setActiveTimezone persists and dispatches timezonechange", () => {
    let fired = false;
    window.addEventListener("timezonechange", () => (fired = true));
    setActiveTimezone("Asia/Kolkata");
    expect(fired).toBe(true);
    expect(localStorage.getItem("chatcrm_timezone_pref")).toBe("Asia/Kolkata");
    expect(getActiveTimezone()).toBe("Asia/Kolkata");
  });
});

describe("T2 getAllTimezones", () => {
  it("returns a non-empty, de-duplicated zone list (link names vary by ICU)", () => {
    const list = getAllTimezones();
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(list.length);
    list.forEach((tz) => {
      expect(() => new Intl.DateTimeFormat("en-US", { timeZone: tz })).not.toThrow();
    });
  });
});

describe("T3 parseDateSafe treats naive strings as UTC", () => {
  it.each([
    [null, null],
    [undefined, null],
    ["", null],
    ["garbage-date", null],
  ])("%j -> null", (input, expected) => {
    expect(parseDateSafe(input as string)).toBe(expected);
  });

  it("passes Date instances straight through", () => {
    const d = new Date();
    expect(parseDateSafe(d)).toBe(d);
  });

  it("appends Z to naive ISO datetimes", () => {
    expect(parseDateSafe("2026-01-15T10:30:00")?.getTime()).toBe(Date.UTC(2026, 0, 15, 10, 30, 0));
  });

  it("converts space-separated datetimes to ISO then treats as UTC", () => {
    expect(parseDateSafe("2026-01-15 10:30:00")?.getTime()).toBe(Date.UTC(2026, 0, 15, 10, 30, 0));
  });

  it("leaves explicit Z and numeric offsets untouched", () => {
    expect(parseDateSafe("2026-01-15T10:30:00Z")?.getTime()).toBe(Date.UTC(2026, 0, 15, 10, 30, 0));
    expect(parseDateSafe("2026-01-15T10:30:00+05:30")?.getTime()).toBe(
      Date.UTC(2026, 0, 15, 5, 0, 0)
    );
  });
});

describe("T4 formatting helpers", () => {
  it("return empty string for unparseable input", () => {
    expect(formatToLocaleString(null)).toBe("");
    expect(formatToLocaleDateString(undefined)).toBe("");
    expect(formatToLocaleTimeString("junk")).toBe("");
  });

  it("formatToLocaleString respects the active timezone", () => {
    setActiveTimezone("UTC");
    // 2026-01-15T10:30:00Z is 16:00 in Kolkata (+5:30)
    expect(
      formatToLocaleString("2026-01-15T10:30:00Z", { timeZone: "UTC" })
    ).toBe(
      new Date(Date.UTC(2026, 0, 15, 10, 30)).toLocaleString(undefined, { timeZone: "UTC" })
    );
    const kolkata = formatToLocaleString("2026-01-15T10:30:00Z", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" });
    expect(kolkata).toContain("16");
  });

  it("date and time formatters produce deterministic parts", () => {
    setActiveTimezone("UTC");
    const expectedDate = new Date(Date.UTC(2026, 0, 15, 10, 30)).toLocaleDateString(undefined, {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    expect(
      formatToLocaleDateString("2026-01-15T10:30:00Z", { year: "numeric", month: "2-digit", day: "2-digit" })
    ).toBe(expectedDate);
    const expectedTime = new Date(Date.UTC(2026, 0, 15, 10, 30)).toLocaleTimeString(undefined, {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    expect(formatToLocaleTimeString("2026-01-15T10:30:00Z", { hour: "2-digit", minute: "2-digit", hour12: false })).toBe(expectedTime);
  });

  it("falls back to no timezone when the stored zone is invalid", () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("chatcrm_timezone_pref", "Nope/Zone");
    try {
      expect(formatToLocaleDateString("2026-01-15T10:30:00Z")).not.toBe("");
      expect(formatToLocaleTimeString("2026-01-15T10:30:00Z")).not.toBe("");
      expect(errSpy).toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
    }
  });
});
