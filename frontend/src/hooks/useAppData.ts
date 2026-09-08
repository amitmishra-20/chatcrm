import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { parseError, notifyError } from "@/lib/helpers";
import * as db from "@/utils/db";
import type {
  AdminOverview,
  BusinessDashboardData,
  Conversation,
  CustomerDashboardData,
  DueReminderItem,
  Invoice,
  Message,
  NotificationItem,
  Order,
  Product,
  ProfileDraft,
  Quotation,
  Role,
  User,
} from "@/types";

export interface UseAppDataOptions {
  token: string;
  role: Role;
  currentUser: User | null;
  setCurrentUser: Dispatch<SetStateAction<User | null>>;
  setProfileForm: Dispatch<SetStateAction<ProfileDraft>>;
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  updateNotifications: (notifications: NotificationItem[]) => void;
  messageCache: MutableRefObject<Record<number, Message[]>>;
  scrollPositionCache: MutableRefObject<Record<number, number>>;
  draftsCache: MutableRefObject<Record<number, string>>;
  setError: Dispatch<SetStateAction<string>>;
  businessConversations: Conversation[];
  selectedConversationMeta: Conversation | null;
}

export const qk = {
  me: ["me"] as const,
  profile: ["profile"] as const,
  quotations: ["quotations"] as const,
  orders: ["orders"] as const,
  invoices: ["invoices"] as const,
  notifications: ["notifications"] as const,
  conversations: ["chat", "conversations"] as const,
  products: (branch: string, id?: number) => ["products", branch, id] as const,
  dashboard: (role: Role) => ["dashboard", role] as const,
  statusOptions: ["orders", "status-options"] as const,
  dueReminders: ["due-reminders"] as const,
  messages: (id: number) => ["chat", "messages", id] as const,
};

export const POLL_MS = 4000;

// Renamed intent: live data flows through the WebSocket + mutation-driven
// invalidations. This slow cadence is only a reconciliation net for
// cross-user (peer-account) changes, not the primary transport anymore.
export const SLOW_POLL_MS = 30_000;

// Cache-backed setState: accepts values and updater fns exactly like the old
// useState setters, so every optimistic mutation in consumer hooks keeps
// working unchanged. Updaters always see a non-undefined prev, seeded with
// the same defaults the old useState initializers had.
function cacheSetter<T>(client: QueryClient, key: readonly unknown[], initial: T): Dispatch<SetStateAction<T>> {
  return (action) => {
    client.setQueryData<T>(key, (prev) =>
      typeof action === "function" ? (action as (p: T) => T)(prev ?? initial) : action
    );
  };
}

export function useAppData(options: UseAppDataOptions) {
  const {
    token,
    role,
    currentUser,
    setCurrentUser,
    setProfileForm,
    setConversations,
    updateNotifications,
    messageCache,
    scrollPositionCache,
    draftsCache,
    setError,
    businessConversations,
    selectedConversationMeta,
  } = options;

  const queryClient = useQueryClient();
  const [selectedBusinessCatalogId, setSelectedBusinessCatalogId] = useState<number | null>(null);
  const authErrorNotified = useRef(false);
  const lastConversationsJson = useRef<string>("");

  // ---- Server state as queries (replaces authedLoad batch + 4s poller) ----
  // Live changes arrive via WebSocket + mutation invalidations; the slow poll
  // below is only a reconciliation net for peer-account activity.

  const meQuery = useQuery({
    queryKey: qk.me,
    enabled: !!token,
    queryFn: () => apiRequest<User>("/auth/me", "GET", undefined, token),
  });
  const profileQuery = useQuery({
    queryKey: qk.profile,
    enabled: !!token,
    queryFn: () => apiRequest<ProfileDraft>("/profile/me", "GET", undefined, token),
  });

  const me = meQuery.data;

  const quotationsQuery = useQuery({
    queryKey: qk.quotations,
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () => apiRequest<Quotation[]>("/quotations/", "GET", undefined, token!),
  });
  const ordersQuery = useQuery({
    queryKey: qk.orders,
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () => apiRequest<Order[]>("/orders/", "GET", undefined, token!),
  });
  const invoicesQuery = useQuery({
    queryKey: qk.invoices,
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () => apiRequest<Invoice[]>("/invoices/", "GET", undefined, token!),
  });
  const notificationsQuery = useQuery({
    queryKey: qk.notifications,
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () => apiRequest<NotificationItem[]>("/notifications/", "GET", undefined, token!),
  });
  const conversationsQuery = useQuery({
    queryKey: qk.conversations,
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () => apiRequest<Conversation[]>("/chat/conversations", "GET", undefined, token!),
  });

  const productsBranch = me?.role === "business" ? "business" : selectedBusinessCatalogId ? ("catalog" as const) : null;
  const productsKey =
    productsBranch === "business"
      ? qk.products("business")
      : productsBranch === "catalog"
        ? qk.products("catalog", selectedBusinessCatalogId!)
        : null;
  const productsQuery = useQuery({
    queryKey: productsKey ?? ["products", "idle"],
    enabled: !!token && !!productsKey,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () =>
      productsBranch === "business"
        ? apiRequest<Product[]>("/products/", "GET", undefined, token)
        : apiRequest<Product[]>(`/products/?business_id=${selectedBusinessCatalogId}`, "GET", undefined, token),
  });

  const dashRole: "business" | "customer" | "admin" =
    me?.role === "business" ? "business" : me?.role === "customer" ? "customer" : "admin";
  const dashboardQuery = useQuery<AdminOverview | CustomerDashboardData | BusinessDashboardData>({
    queryKey: qk.dashboard(dashRole),
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    queryFn: async () => {
      if (dashRole === "admin") {
        return apiRequest<AdminOverview>("/admin/overview", "GET", undefined, token!);
      }
      if (dashRole === "customer") {
        return apiRequest<CustomerDashboardData>("/dashboard/customer", "GET", undefined, token!);
      }
      return apiRequest<BusinessDashboardData>("/dashboard/business", "GET", undefined, token!);
    },
  });

  const statusQuery = useQuery({
    queryKey: qk.statusOptions,
    enabled: !!me,
    queryFn: () => apiRequest<{ statuses: string[] }>("/orders/status-options", "GET", undefined, token!),
  });
  const dueQuery = useQuery({
    queryKey: qk.dueReminders,
    enabled: !!me,
    refetchInterval: SLOW_POLL_MS,
    retry: false,
    queryFn: () => apiRequest<DueReminderItem[]>("/dashboard/due-reminders", "GET", undefined, token!),
  });

  const peerId = selectedConversationMeta?.peer_id ?? null;
  const peerActive = !!me && peerId !== null && peerId !== currentUser?.id;
  const peerQuery = useQuery({
    queryKey: qk.products("peer", peerId ?? 0),
    enabled: peerActive,
    refetchInterval: SLOW_POLL_MS,
    queryFn: () => apiRequest<Product[]>(`/products/?business_id=${peerId}`, "GET", undefined, token),
  });

  // ---- Derived values (identical shapes to the old useState defaults) ----

  const quotations = quotationsQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const invoices = invoicesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const peerProducts = peerActive ? peerQuery.data ?? [] : [];
  const dashboard = dashRole === "admin" ? null : (dashboardQuery.data as BusinessDashboardData | undefined) ?? null;
  const adminOverview = dashRole === "admin" ? (dashboardQuery.data as AdminOverview | undefined) ?? null : null;
  const dueReminders = dueQuery.data ?? [];
  const orderStatuses = statusQuery.data?.statuses ?? [];

  // ---- Cache-backed setters (consumer mutations write straight through) ----

  const setQuotations = cacheSetter<Quotation[]>(queryClient, qk.quotations, []);
  const setOrders = cacheSetter<Order[]>(queryClient, qk.orders, []);
  const setInvoices = cacheSetter<Invoice[]>(queryClient, qk.invoices, []);
  const setProducts = cacheSetter<Product[]>(
    queryClient,
    productsKey ?? ["products", "idle"],
    []
  );
  const setDashboard = cacheSetter<BusinessDashboardData | null>(
    queryClient,
    qk.dashboard(dashRole),
    null
  );
  const setAdminOverview = setDashboard as unknown as Dispatch<SetStateAction<AdminOverview | null>>;
  const setPeerProducts = cacheSetter<Product[]>(queryClient, qk.products("peer", peerId ?? 0), []);

  // Cache-first rendering: IndexedDB snapshots paint instantly, then the
  // network queries above reconcile. ponytail: full offline mode would need
  // persistence plugins per query — revisit only if offline UX demands it.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const cachedUser = await db.getOfflineMeta<User>("currentUser");
        const cachedProfile = await db.getOfflineMeta<ProfileDraft>("profileForm");
        const cachedConvs = await db.getOfflineConversations(token);
        if (cancelled) return;
        if (cachedUser) {
          setCurrentUser(cachedUser);
        }
        if (cachedProfile) {
          setProfileForm((prev) => ({ ...prev, ...cachedProfile }));
        }
        if (cachedConvs && cachedConvs.length > 0) {
          setConversations(cachedConvs);
          await Promise.all(
            cachedConvs.map(async (conv) => {
              const [cachedMsgs, cachedScroll, cachedDraft] = await Promise.all([
                db.getOfflineMessages(conv.conversation_id, token),
                db.getOfflineMeta<number>(`scroll_${conv.conversation_id}`),
                db.getOfflineMeta<string>(`draft_${conv.conversation_id}`),
              ]);
              if (cachedMsgs && cachedMsgs.length > 0) messageCache.current[conv.conversation_id] = cachedMsgs;
              if (cachedScroll !== null) scrollPositionCache.current[conv.conversation_id] = cachedScroll;
              if (cachedDraft) draftsCache.current[conv.conversation_id] = cachedDraft;
            })
          );
        }
      } catch (e) {
        console.warn("Failed loading IndexedDB cache:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const reload = useCallback(async () => {
    await queryClient.invalidateQueries();
  }, [queryClient]);

  // ---- Effects preserving the old side-effects ----

  // Catalog selection: open conversation wins, else first business peer.
  useEffect(() => {
    if (role !== "customer") return;
    if (selectedConversationMeta) {
      setSelectedBusinessCatalogId(selectedConversationMeta.peer_id);
    } else if (businessConversations.length > 0) {
      setSelectedBusinessCatalogId(businessConversations[0].peer_id);
    } else {
      setSelectedBusinessCatalogId(null);
    }
  }, [role, selectedConversationMeta, businessConversations]);

  // Auth failure surfaces once, like the old batched try/catch did.
  const authError = meQuery.error || profileQuery.error;
  useEffect(() => {
    if (!token) return;
    if (authError) {
      if (!authErrorNotified.current) {
        authErrorNotified.current = true;
        const message = parseError(authError);
        setError(message);
        notifyError(message);
      }
    } else if (me) {
      authErrorNotified.current = false;
      setError("");
    }
  }, [token, authError, me, setError]);

  // Server identity -> auth state.
  useEffect(() => {
    if (me) setCurrentUser(me);
    else if (!token && !meQuery.isFetching) setCurrentUser(null);
  }, [me, token, meQuery.isFetching, setCurrentUser]);

  useEffect(() => {
    if (profileQuery.data) setProfileForm((prev) => ({ ...prev, ...profileQuery.data }));
  }, [profileQuery.data, setProfileForm]);

  useEffect(() => {
    if (!conversationsQuery.data) return;
    // Skip the store write when the server payload matches what the socket
    // has already reconciled into the store — avoids a full chat-list
    // re-render on every reconciliation poll.
    const json = JSON.stringify(conversationsQuery.data);
    if (json !== lastConversationsJson.current) {
      lastConversationsJson.current = json;
      setConversations(conversationsQuery.data);
    }
  }, [conversationsQuery.data, setConversations]);

  useEffect(() => {
    if (notificationsQuery.data) updateNotifications(notificationsQuery.data);
  }, [notificationsQuery.data, updateNotifications]);

  // Background offline cache sync.
  useEffect(() => {
    if (!me) return;
    db.saveOfflineMeta("currentUser", me).catch(() => {});
  }, [me]);
  useEffect(() => {
    if (profileQuery.data) db.saveOfflineMeta("profileForm", profileQuery.data).catch(() => {});
  }, [profileQuery.data]);
  useEffect(() => {
    if (conversationsQuery.data?.length) db.saveOfflineConversations(conversationsQuery.data, token).catch(() => {});
  }, [conversationsQuery.data, token]);

  return {
    products,
    setProducts,
    peerProducts,
    setPeerProducts,
    quotations,
    setQuotations,
    orders,
    setOrders,
    invoices,
    setInvoices,
    dashboard,
    setDashboard,
    dueReminders,
    adminOverview,
    setAdminOverview,
    orderStatuses,
    selectedBusinessCatalogId,
    setSelectedBusinessCatalogId,
    authedLoad: reload,
  };
}
