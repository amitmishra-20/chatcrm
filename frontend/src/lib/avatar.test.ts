import { describe, it, expect } from "vitest";
import { hashStr, getAvatarBg, getInitials, AVATAR_COLORS } from "./avatar";

describe("hashStr", () => {
  it("is deterministic and non-negative", () => {
    expect(hashStr("alice")).toBe(hashStr("alice"));
    expect(hashStr("alpha")).not.toBe(hashStr("beta"));
    expect(hashStr("")).toBe(0);
    expect(hashStr("anything")).toBeGreaterThanOrEqual(0);
  });
});

describe("getAvatarBg", () => {
  it("always returns one of the avatar colors", () => {
    for (const name of ["alice", "bob", "x", "", "12345"]) {
      expect(AVATAR_COLORS).toContain(getAvatarBg(name));
    }
  });
});

describe("getInitials", () => {
  it("returns fallback for empty names", () => {
    expect(getInitials("")).toBe("?");
    expect(getInitials("   ")).toBe("?");
  });

  it("uses the first two letters for a single name", () => {
    expect(getInitials("alice")).toBe("AL");
  });

  it("combines first and last name initials", () => {
    expect(getInitials("John Q Public")).toBe("JP");
    expect(getInitials("  Ada   Lovelace  ")).toBe("AL");
  });
});