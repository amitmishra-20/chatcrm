import { describe, it, expect } from "vitest";
import { useUIStore, ACCENTS } from "./uiStore";

describe("useUIStore setters", () => {
  it("ACCENTS exposes five id/label/swatch entries", () => {
    expect(ACCENTS).toHaveLength(5);
    expect(ACCENTS[0]).toMatchObject({ id: "", label: "Ember" });
  });

  it("applies value and updater-fn forms", () => {
    const s = useUIStore.getState();
    s.setCommandOpen(true);
    expect(useUIStore.getState().commandOpen).toBe(true);
    s.setCommandOpen((prev) => !prev);
    expect(useUIStore.getState().commandOpen).toBe(false);

    s.setCommandQuery("ord");
    expect(useUIStore.getState().commandQuery).toBe("ord");
    s.setCommandQuery((prev) => `${prev}ers`);
    expect(useUIStore.getState().commandQuery).toBe("orders");

    s.setManageUserId("42");
    expect(useUIStore.getState().manageUserId).toBe("42");
  });

  it("toggles boolean UI flags", () => {
    const s = useUIStore.getState();
    s.setSignOutOpen(true);
    s.setMobileMenuOpen(true);
    s.setConversationsSidebarOpen(true);
    s.setProfileDropdownOpen(true);
    s.setMobileProfileDropdownOpen(true);
    s.setShowProfilePanel(true);
    const st = useUIStore.getState();
    expect(st.signOutOpen).toBe(true);
    expect(st.mobileMenuOpen).toBe(true);
    expect(st.conversationsSidebarOpen).toBe(true);
    expect(st.profileDropdownOpen).toBe(true);
    expect(st.mobileProfileDropdownOpen).toBe(true);
    expect(st.showProfilePanel).toBe(true);
  });

  it("stores zoomed dp and clears it back to null", () => {
    const s = useUIStore.getState();
    s.setZoomedDp({ url: "u.png", name: "Sam" });
    expect(useUIStore.getState().zoomedDp).toEqual({ url: "u.png", name: "Sam" });
    s.setZoomedDp(null);
    expect(useUIStore.getState().zoomedDp).toBeNull();
  });

  it("sets theme mode and accent", () => {
    const s = useUIStore.getState();
    s.setThemeMode("dark");
    expect(useUIStore.getState().themeMode).toBe("dark");
    s.setThemeMode((prev) => (prev === "dark" ? "light" : "dark"));
    expect(useUIStore.getState().themeMode).toBe("light");

    s.setAccent("blue");
    expect(useUIStore.getState().accent).toBe("blue");
  });

  it("activeTimezone defaults to a non-empty string", () => {
    expect(useUIStore.getState().activeTimezone.length).toBeGreaterThan(0);
  });
});