import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { apiRequest } from "@/lib/api";
import { notifyInfo, notifyWarning } from "@/lib/helpers";
import type { ChatSearchUser, User } from "@/types";

export interface UseChatSearchOptions {
  token: string;
  currentUser: User | null;
  chatListQuery: string;
  chatQuery: string;
}

export function useChatSearch(options: UseChatSearchOptions) {
  const { token, currentUser, chatListQuery, chatQuery } = options;

  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const [chatResults, setChatResults] = useState<ChatSearchUser[]>([]);

  const searchUsers = async (q: string) => {
    return apiRequest<ChatSearchUser[]>(
      `/chat/users/search?q=${encodeURIComponent((q || "").trim())}`,
      "GET",
      undefined,
      token,
    );
  };

  const searchChatUsers = async (customQuery?: string, showToast: boolean = false) => {
    const q = customQuery !== undefined ? customQuery : (chatListQuery || chatQuery);
    if (!q || !q.trim()) {
      setChatResults([]);
      return;
    }
    try {
      const result = await searchUsers(q);
      const filtered = result.filter((u) => u.id !== currentUser?.id);
      setChatResults(filtered);
      if (showToast) {
        if (filtered.length) notifyInfo(`Found ${filtered.length} user(s)`);
        else notifyWarning("No users found");
      }
    } catch {
      setChatResults([]);
      if (showToast) notifyWarning("Failed to search users");
    }
  };

  const connectUser = async (peer: ChatSearchUser, setSelectedConversation: Dispatch<SetStateAction<number | null>>, setConversationsSidebarOpen: Dispatch<SetStateAction<boolean>>, authedLoadRef: React.MutableRefObject<() => Promise<void>>) => {
    try {
      const res = await apiRequest<{ conversation_id: number }>(
        "/chat/conversations/create",
        "POST",
        { peer_id: peer.id },
        token,
      );
      await authedLoadRef.current();
      setSelectedConversation(res.conversation_id);
      setConversationsSidebarOpen(false);
    } catch (e) {
      const { parseError } = await import("@/lib/helpers");
      const { notifyError } = await import("@/lib/helpers");
      notifyError(parseError(e));
    }
  };

  return {
    chatResults,
    setChatResults,
    searchDebounceRef,
    searchUsers,
    searchChatUsers,
    connectUser,
  };
}
