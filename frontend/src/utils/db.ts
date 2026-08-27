/**
 * ChatCRM Offline-First IndexedDB Caching and Encryption Module.
 * Stores conversations, messages, metadata, and outbox queue with AES-GCM encryption.
 */

const DB_NAME = "chatcrm_offline_db";
const DB_VERSION = 1;

import type { Conversation, Message } from "@/types";

// Encryption key cache to avoid re-deriving on every operation
let derivedKeyCache: CryptoKey | null = null;
let lastUsedToken: string | null = null;

/**
 * Derives a unique 256-bit AES-GCM key from the user's JWT token.
 */
export async function getEncryptionKey(token: string): Promise<CryptoKey> {
  if (derivedKeyCache && lastUsedToken === token) {
    return derivedKeyCache;
  }

  const encoder = new TextEncoder();
  const tokenData = encoder.encode(token);
  
  // Use SHA-256 to hash the token into a 32-byte key buffer
  const hash = await crypto.subtle.digest("SHA-256", tokenData);
  
  const key = await crypto.subtle.importKey(
    "raw",
    hash,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );

  derivedKeyCache = key;
  lastUsedToken = token;
  return key;
}

/**
 * Encrypts an object into a ciphertext buffer and IV.
 */
async function encryptObject(data: unknown, key: CryptoKey): Promise<{ ciphertext: ArrayBuffer; iv: Uint8Array<ArrayBuffer> }> {
  const jsonString = JSON.stringify(data);
  const encoder = new TextEncoder();
  const encoded = encoder.encode(jsonString);
  
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );

  return { ciphertext, iv };
}

/**
 * Decrypts a ciphertext buffer and IV back into the original object.
 */
async function decryptObject<T>(ciphertext: ArrayBuffer, iv: Uint8Array<ArrayBuffer>, key: CryptoKey): Promise<T | null> {
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );
    
    const decoder = new TextDecoder();
    const jsonString = decoder.decode(decrypted);
    return JSON.parse(jsonString) as T;
  } catch (err) {
    // If decryption fails, it indicates that the key/token changed or data is corrupted.
    // Log as a warning rather than console.error to prevent false positive error logs.
    console.warn("Failed to decrypt offline object (likely key/token changed):", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Initializes the IndexedDB database.
 */
export function initDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB is not supported on this platform"));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = () => {
      const db = request.result;

      // 1. Conversations store (unencrypted key: conversation_id)
      if (!db.objectStoreNames.contains("conversations")) {
        db.createObjectStore("conversations", { keyPath: "conversation_id" });
      }

      // 2. Messages store (unencrypted key: id, indexed by conversation_id)
      if (!db.objectStoreNames.contains("messages")) {
        const messageStore = db.createObjectStore("messages", { keyPath: "id" });
        messageStore.createIndex("conversation_id", "conversation_id", { unique: false });
        messageStore.createIndex("timestamp", "timestamp", { unique: false });
      }

      // 3. Metadata store (for app settings, drafts, scroll position)
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }

      // 4. Outbox store for offline messages queued to send
      if (!db.objectStoreNames.contains("outbox")) {
        db.createObjectStore("outbox", { keyPath: "temp_id" });
      }
    };
  });
}

// ==========================================
// CONVERSATIONS OPERATIONS
// ==========================================

export async function saveOfflineConversations(conversations: Conversation[], token: string): Promise<void> {
  const db = await initDb();
  const key = await getEncryptionKey(token);

  // Encrypt everything BEFORE opening the write transaction — awaiting inside
  // an active IDB transaction lets it auto-commit and aborts the remaining puts.
  const records = await Promise.all(
    conversations.map(async (conv) => {
      const { ciphertext, iv } = await encryptObject(conv, key);
      return { conversation_id: conv.conversation_id, ciphertext, iv };
    })
  );

  return new Promise((resolve, reject) => {
    const tx = db.transaction("conversations", "readwrite");
    const store = tx.objectStore("conversations");

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);

    // Clear old conversations first to keep DB in sync
    store.clear();
    records.forEach((record) => store.put(record));
  });
}

export async function getOfflineConversations(token: string): Promise<Conversation[]> {
  const db = await initDb();
  const key = await getEncryptionKey(token);

  return new Promise((resolve, reject) => {
    const tx = db.transaction("conversations", "readonly");
    const store = tx.objectStore("conversations");
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = async () => {
      const records = request.result;
      const decryptedList: Conversation[] = [];
      let decryptionFailed = false;

      for (const record of records) {
        const decrypted = await decryptObject<Conversation>(record.ciphertext, record.iv, key);
        if (decrypted) {
          decryptedList.push(decrypted);
        } else {
          decryptionFailed = true;
        }
      }

      if (decryptionFailed && records.length > 0) {
        clearAllOfflineCache().catch(err => {
          console.warn("Failed to clear offline cache after conversation decryption failure:", err);
        });
      }

      // Sort conversations by last message timestamp (or descending id)
      decryptedList.sort((a, b) => {
        const dateA = a.last_message_time ? new Date(a.last_message_time).getTime() : 0;
        const dateB = b.last_message_time ? new Date(b.last_message_time).getTime() : 0;
        return dateB - dateA;
      });

      resolve(decryptedList);
    };
  });
}

// ==========================================
// MESSAGES OPERATIONS
// ==========================================

export async function saveOfflineMessages(messages: Message[], conversationId: number, token: string): Promise<void> {
  const db = await initDb();
  const key = await getEncryptionKey(token);

  // Same rule as conversations: encrypt first, then a single synchronous transaction.
  const records = await Promise.all(
    messages.map(async (msg) => {
      const { ciphertext, iv } = await encryptObject(msg, key);
      return {
        id: msg.id,
        conversation_id: conversationId,
        timestamp: msg.created_at || new Date().toISOString(),
        ciphertext,
        iv
      };
    })
  );

  return new Promise((resolve, reject) => {
    const tx = db.transaction("messages", "readwrite");
    const store = tx.objectStore("messages");

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);

    records.forEach((record) => store.put(record));
  });
}

export async function getOfflineMessages(conversationId: number, token: string): Promise<Message[]> {
  const db = await initDb();
  const key = await getEncryptionKey(token);

  return new Promise((resolve, reject) => {
    const tx = db.transaction("messages", "readonly");
    const store = tx.objectStore("messages");
    const index = store.index("conversation_id");
    const request = index.getAll(conversationId);

    request.onerror = () => reject(request.error);
    request.onsuccess = async () => {
      const records = request.result;
      const decryptedList: Message[] = [];
      let decryptionFailed = false;

      for (const record of records) {
        const decrypted = await decryptObject<Message>(record.ciphertext, record.iv, key);
        if (decrypted) {
          decryptedList.push(decrypted);
        } else {
          decryptionFailed = true;
        }
      }

      if (decryptionFailed && records.length > 0) {
        clearAllOfflineCache().catch(err => {
          console.warn("Failed to clear offline cache after message decryption failure:", err);
        });
      }

      // Sort messages chronologically by creation timestamp
      decryptedList.sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return dateA - dateB;
      });

      resolve(decryptedList);
    };
  });
}

// ==========================================
// METADATA OPERATIONS (Unencrypted or Encrypted contextually)
// ==========================================

export async function saveOfflineMeta(metaKey: string, value: unknown): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("meta", "readwrite");
    const store = tx.objectStore("meta");
    const request = store.put({ key: metaKey, value });

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function getOfflineMeta<T>(metaKey: string): Promise<T | null> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("meta", "readonly");
    const store = tx.objectStore("meta");
    const request = store.get(metaKey);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      resolve(request.result ? (request.result.value as T) : null);
    };
  });
}

// ==========================================
// OUTBOX OPERATIONS (Offline Message Queue)
// ==========================================

export interface OutboxItem {
  temp_id: string;
  conversation_id: number;
  content: string;
  timestamp: string;
  attempts?: number;
}

export async function addToOutbox(item: OutboxItem): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("outbox", "readwrite");
    const store = tx.objectStore("outbox");
    const request = store.put(item);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function getOutbox(): Promise<OutboxItem[]> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("outbox", "readonly");
    const store = tx.objectStore("outbox");
    const request = store.getAll();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result || []);
  });
}

export async function removeFromOutbox(tempId: string): Promise<void> {
  const db = await initDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("outbox", "readwrite");
    const store = tx.objectStore("outbox");
    const request = store.delete(tempId);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

// ==========================================
// GENERAL UTILITIES
// ==========================================

export async function clearAllOfflineCache(): Promise<void> {
  const db = await initDb();
  derivedKeyCache = null;
  lastUsedToken = null;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(["conversations", "messages", "meta", "outbox"], "readwrite");
    tx.objectStore("conversations").clear();
    tx.objectStore("messages").clear();
    tx.objectStore("meta").clear();
    tx.objectStore("outbox").clear();

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
