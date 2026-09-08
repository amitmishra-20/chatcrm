import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { toast } from "sonner";
import { useChatSearch } from "./useChatSearch";
import type { ChatSearchUser, User } from "@/types";
import { server } from "@/test/mocks/server";

const me: User = { id: 1, user_id: "me", first_name: "Me", role: "business" } as User;

const users: ChatSearchUser[] = [
  { id: 2, user_id: "peer_1", first_name: "Alice", last_name: "A", full_name: "Alice A", email: "a@x.com", role: "customer", profile_photo_url: null },
  { id: 3, user_id: "peer_2", first_name: "Bob", last_name: "B", full_name: "Bob B", email: "b@x.com", role: "customer", profile_photo_url: null },
];

function renderSearch(over: { chatListQuery?: string; chatQuery?: string; currentUser?: User | null } = {}) {
  return renderHook(() =>
    useChatSearch({
      token: "tok",
      currentUser: over.currentUser === undefined ? me : over.currentUser,
      chatListQuery: over.chatListQuery ?? "",
      chatQuery: over.chatQuery ?? "",
    }),
  );
}

describe("searchChatUsers", () => {
  it("returns results and excludes the current user", async () => {
    server.use(http.get("*/chat/users/search", () => HttpResponse.json([...users, { ...me, email: "me@x.com" }])));
    const { result } = renderSearch();
    await act(async () => {
      await result.current.searchChatUsers("alice");
    });
    expect(result.current.chatResults.map((u) => u.id)).toEqual([2, 3]);
  });

  it("clears results for an empty query", async () => {
    const { result } = renderSearch();
    await act(async () => {
      await result.current.searchChatUsers("   ");
    });
    expect(result.current.chatResults).toEqual([]);
  });

  it("falls back to chatListQuery when no custom query is given", async () => {
    server.use(http.get("*/chat/users/search", () => HttpResponse.json([users[0]])));
    const { result } = renderSearch({ chatListQuery: "bob" });
    await act(async () => {
      await result.current.searchChatUsers();
    });
    expect(result.current.chatResults).toEqual([users[0]]);
  });

  it("toasts the count when showToast is set", async () => {
    server.use(http.get("*/chat/users/search", () => HttpResponse.json(users)));
    const { result } = renderSearch();
    await act(async () => {
      await result.current.searchChatUsers("alice", true);
    });
    expect(toast.info).toHaveBeenCalledWith("Found 2 user(s)", expect.anything());
  });

  it("warns when the search finds nobody", async () => {
    server.use(http.get("*/chat/users/search", () => HttpResponse.json([])));
    const { result } = renderSearch();
    await act(async () => {
      await result.current.searchChatUsers("nobody", true);
    });
    expect(toast.warning).toHaveBeenCalledWith("No users found", expect.anything());
  });

  it("clears results and warns on failure", async () => {
    server.use(http.get("*/chat/users/search", () => HttpResponse.error()));
    const { result } = renderSearch();
    // pre-seed some stale results
    await act(async () => {
      result.current.setChatResults(users);
    });
    await act(async () => {
      await result.current.searchChatUsers("alice", true);
    });
    expect(result.current.chatResults).toEqual([]);
    expect(toast.warning).toHaveBeenCalledWith("Failed to search users", expect.anything());
  });
});

describe("connectUser", () => {
  it("creates a conversation, reloads and selects it", async () => {
    server.use(
      http.post("*/chat/conversations/create", () => HttpResponse.json({ conversation_id: 42 })),
    );
    const { result } = renderSearch();
    const authedLoad = vi.fn().mockResolvedValue(undefined);
    const setSelectedConversation = vi.fn();
    const setConversationsSidebarOpen = vi.fn();
    await act(async () => {
      await result.current.connectUser(users[0], setSelectedConversation, setConversationsSidebarOpen, { current: authedLoad });
    });
    expect(authedLoad).toHaveBeenCalledOnce();
    expect(setSelectedConversation).toHaveBeenCalledWith(42);
    expect(setConversationsSidebarOpen).toHaveBeenCalledWith(false);
  });

  it("raises an error toast when conversation creation fails", async () => {
    server.use(http.post("*/chat/conversations/create", () => HttpResponse.error()));
    const { result } = renderSearch();
    await act(async () => {
      await result.current.connectUser(users[0], vi.fn(), vi.fn(), { current: vi.fn().mockResolvedValue(undefined) });
    });
    expect(toast.error).toHaveBeenCalled();
  });
});