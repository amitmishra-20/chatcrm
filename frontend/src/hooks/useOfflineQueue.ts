import { useEffect, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { apiRequest } from "@/lib/api";
import * as db from "@/utils/db";
import type { Message } from "@/types";

export interface UseOfflineQueueOptions {
  token: string;
  messages: Message[];
  setMessages: Dispatch<SetStateAction<Message[]>>;
}

const MAX_OUTBOX_ATTEMPTS = 5;

export function useOfflineQueue(options: UseOfflineQueueOptions) {
  const { token, messages, setMessages } = options;
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof window !== "undefined" ? window.navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const syncOutboxMessages = async () => {
    if (!token) return;
    try {
      const outbox = await db.getOutbox();
      if (outbox.length === 0) return;

      setIsSyncing(true);
      for (const item of outbox) {
        try {
          const response = await apiRequest<Message>(
            `/chat/messages/${item.conversation_id}`,
            "POST",
            { content: item.content },
            token
          );

          await db.removeFromOutbox(item.temp_id);

          setMessages((prev) => {
            const index = prev.findIndex((m) => m.id === item.temp_id);
            if (index !== -1) {
              const next = [...prev];
              next[index] = response;
              db.saveOfflineMessages(next, item.conversation_id, token).catch(() => {});
              return next;
            }
            return prev;
          });
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          if (errMsg.includes("Conversation not found") || errMsg.includes("404") || errMsg.includes("not found")) {
            console.warn(`Outbox message ${item.temp_id} references a deleted conversation. Cleaning up outbox item.`);
            await db.removeFromOutbox(item.temp_id).catch(() => {});
            continue;
          }

          // Count the failed attempt so permanently broken items eventually get dropped
          const attempts = (item.attempts ?? 0) + 1;
          await db.addToOutbox({ ...item, attempts }).catch(() => {});

          // Auth/session is dead: stop hammering, remaining items will fail identically.
          if (/invalid token|not authenticated|session|unauthorized|401/i.test(errMsg)) {
            console.warn(`Outbox sync paused (${item.temp_id}: ${errMsg}). Will retry after re-auth.`);
            break;
          }

          if (attempts >= MAX_OUTBOX_ATTEMPTS) {
            console.warn(`Outbox message ${item.temp_id} dropped after ${attempts} failed attempts: ${errMsg}`);
            await db.removeFromOutbox(item.temp_id).catch(() => {});
            continue;
          }

          console.error(`Failed to sync outbox message ${item.temp_id}:`, err);
        }
      }
    } catch (err) {
      console.error("Outbox sync loop failed:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setIsOnline(true);
      syncOutboxMessages();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (window.navigator.onLine) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot drain of offline queue on mount
      syncOutboxMessages();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [token]);

  return { isOnline, isSyncing, syncOutboxMessages };
}
