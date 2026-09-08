import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { __resetNotificationStoreForTest } from "@/stores/notificationStore";
import { useUIStore } from "@/stores/uiStore";
import { __resetChatStoreForTest } from "@/stores/chatStore";
import { afterEach, beforeAll, afterAll, vi } from "vitest";
import { server } from "./src/test/mocks/server";
import { setupFakeIndexedDB } from "./src/test/fakeIndexedDB";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}

if (typeof globalThis.localStorage === "undefined") {
  Object.defineProperty(globalThis, "localStorage", { value: new MemoryStorage(), configurable: true });
}
if (typeof globalThis.sessionStorage === "undefined") {
  Object.defineProperty(globalThis, "sessionStorage", { value: new MemoryStorage(), configurable: true });
}

setupFakeIndexedDB();


beforeAll(() => server.listen({ onUnhandledRequest: "warn" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.clearAllMocks();
  __resetNotificationStoreForTest();
  __resetChatStoreForTest();
  useUIStore.setState({
    mobileMenuOpen: false,
    showProfilePanel: false,
    profileDropdownOpen: false,
    mobileProfileDropdownOpen: false,
    zoomedDp: null,
    commandOpen: false,
    commandQuery: "",
    manageUserId: "",
    conversationsSidebarOpen: false,
  });
  localStorage.clear();
  sessionStorage.clear();
  window.dispatchEvent(new Event("timezonechange"));
});
afterAll(() => server.close());

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}) as Record<string, string>,
}));
