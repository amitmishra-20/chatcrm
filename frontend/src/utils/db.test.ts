import { describe, it, expect, beforeEach } from "vitest";
import * as db from "./db";
import type { Conversation, Message } from "@/types";

const conv = (id: number, lastTime?: string): Conversation => ({
  conversation_id: id,
  peer_id: id,
  peer_name: `peer-${id}`,
  peer_role: "customer",
  ...(lastTime ? { last_message_time: lastTime } : {}),
});

const msg = (id: number, conversationId: number, createdAt: string): Message => ({
  id,
  conversation_id: conversationId,
  sender_id: 1,
  message_type: "text",
  content: `m${id}`,
  created_at: createdAt,
});

beforeEach(async () => {
  await db.clearAllOfflineCache();
});

describe("DB1 conversations roundtrip + sort", () => {
  it("saves and reads back conversations sorted newest-first", async () => {
    await db.saveOfflineConversations([conv(1, "2026-01-01T00:00:00Z"), conv(2, "2026-02-01T00:00:00Z")], "tok");
    const out = await db.getOfflineConversations("tok");
    expect(out.map((c) => c.conversation_id)).toEqual([2, 1]);
  });

  it("replaces previous cache instead of appending", async () => {
    await db.saveOfflineConversations([conv(1)], "tok");
    await db.saveOfflineConversations([conv(2)], "tok");
    const out = await db.getOfflineConversations("tok");
    expect(out).toHaveLength(1);
    expect(out[0].conversation_id).toBe(2);
  });
});

describe("DB2 messages roundtrip + filter + sort", () => {
  it("reads back per-conversation messages sorted chronologically", async () => {
    await db.saveOfflineMessages(
      [msg(3, 5, "2026-01-03T00:00:00Z"), msg(1, 5, "2026-01-01T00:00:00Z"), msg(9, 6, "2026-01-02T00:00:00Z")],
      5,
      "tok"
    );
    await db.saveOfflineMessages([msg(9, 6, "2026-01-02T00:00:00Z")], 6, "tok");
    const conv5 = await db.getOfflineMessages(5, "tok");
    expect(conv5.map((m) => m.id)).toEqual([1, 3]);
  });
});

describe("DB3 meta storage", () => {
  it("stores and retrieves unencrypted metadata", async () => {
    await db.saveOfflineMeta("lastSelectedConversation", 42);
    expect(await db.getOfflineMeta<number>("lastSelectedConversation")).toBe(42);
    expect(await db.getOfflineMeta("missing-key")).toBeNull();
  });
});

describe("DB4 outbox queue", () => {
  it("adds, lists and removes queued items", async () => {
    await db.addToOutbox({ temp_id: "t1", conversation_id: 1, content: "a", timestamp: "now" });
    await db.addToOutbox({ temp_id: "t2", conversation_id: 1, content: "b", timestamp: "now", attempts: 2 });
    let outbox = await db.getOutbox();
    expect(outbox).toHaveLength(2);
    expect(outbox.find((o) => o.temp_id === "t2")?.attempts).toBe(2);

    await db.removeFromOutbox("t1");
    outbox = await db.getOutbox();
    expect(outbox.map((o) => o.temp_id)).toEqual(["t2"]);
  });
});

describe("DB5 token-bound encryption", () => {
  it("data written with one token is unreadable with another and cache self-clears", async () => {
    await db.saveOfflineConversations([conv(1)], "token-A");
    // Reading with a different key fails decryption -> cache wipe
    const wrong = await db.getOfflineConversations("token-B");
    expect(wrong).toEqual([]);
    // And the store really got wiped
    expect(await db.getOfflineConversations("token-A")).toEqual([]);
  });
});

describe("DB6 clearAllOfflineCache", () => {
  it("wipes every store including the outbox", async () => {
    await db.saveOfflineConversations([conv(1)], "tok");
    await db.saveOfflineMessages([msg(1, 1, "2026-01-01T00:00:00Z")], 1, "tok");
    await db.saveOfflineMeta("k", "v");
    await db.addToOutbox({ temp_id: "t", conversation_id: 1, content: "c", timestamp: "n" });

    await db.clearAllOfflineCache();

    expect(await db.getOfflineConversations("tok")).toEqual([]);
    expect(await db.getOfflineMessages(1, "tok")).toEqual([]);
    expect(await db.getOfflineMeta("k")).toBeNull();
    expect(await db.getOutbox()).toEqual([]);
  });
});
