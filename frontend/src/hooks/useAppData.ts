import { useEffect, useState, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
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
  preloadMessages: (conversations: Conversation[]) => void;
  messageCache: MutableRefObject<Record<number, Message[]>>;
  scrollPositionCache: MutableRefObject<Record<number, number>>;
  draftsCache: MutableRefObject<Record<number, string>>;
  setError: Dispatch<SetStateAction<string>>;
  businessConversations: Conversation[];
  selectedConversationMeta: Conversation | null;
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
    preloadMessages,
    messageCache,
    scrollPositionCache,
    draftsCache,
    setError,
    businessConversations,
    selectedConversationMeta,
  } = options;

  const [products, setProducts] = useState<Product[]>([]);
  const [peerProducts, setPeerProducts] = useState<Product[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [dashboard, setDashboard] = useState<BusinessDashboardData | null>(null);
  const [dueReminders, setDueReminders] = useState<DueReminderItem[]>([]);
  const [adminOverview, setAdminOverview] = useState<AdminOverview | null>(null);
  const [orderStatuses, setOrderStatuses] = useState<string[]>([]);
  const [selectedBusinessCatalogId, setSelectedBusinessCatalogId] = useState<
    number | null
  >(null);

  const authedLoad = async () => {
    if (!token) return;

    // 1. Instantly render cache-first objects
    try {
      const cachedCurrentUser = await db.getOfflineMeta<User>("currentUser");
      const cachedProfile = await db.getOfflineMeta<ProfileDraft>("profileForm");
      const cachedConvs = await db.getOfflineConversations(token);

      if (cachedCurrentUser) {
        setCurrentUser(cachedCurrentUser);
      }
      if (cachedProfile) {
        setProfileForm((prev) => ({ ...prev, ...cachedProfile }));
      }
      if (cachedConvs && cachedConvs.length > 0) {
        setConversations(cachedConvs);
        // Load messages, scroll positions, and drafts into memory cache in parallel
        await Promise.all(
          cachedConvs.map(async (conv) => {
            const [cachedMsgs, cachedScroll, cachedDraft] = await Promise.all([
              db.getOfflineMessages(conv.conversation_id, token),
              db.getOfflineMeta<number>(`scroll_${conv.conversation_id}`),
              db.getOfflineMeta<string>(`draft_${conv.conversation_id}`),
            ]);
            if (cachedMsgs && cachedMsgs.length > 0) {
              messageCache.current[conv.conversation_id] = cachedMsgs;
            }
            if (cachedScroll !== null) {
              scrollPositionCache.current[conv.conversation_id] = cachedScroll;
            }
            if (cachedDraft) {
              draftsCache.current[conv.conversation_id] = cachedDraft;
            }
          }),
        );
      }
    } catch (e) {
      console.warn("Failed loading IndexedDB cache:", e);
    }

    try {
      setError("");
      const [me, profileData] = await Promise.all([
        apiRequest<User>("/auth/me", "GET", undefined, token),
        apiRequest<ProfileDraft>("/profile/me", "GET", undefined, token),
      ]);
      setCurrentUser(me);
      setProfileForm((prev) => ({ ...prev, ...profileData }));

      const [q, o, inv, notif, conv, prod, dashOrAdmin, statusResp, dueRemindersData] =
        await Promise.all([
          apiRequest<Quotation[]>("/quotations/", "GET", undefined, token),
          apiRequest<Order[]>("/orders/", "GET", undefined, token),
          apiRequest<Invoice[]>("/invoices/", "GET", undefined, token),
          apiRequest<NotificationItem[]>("/notifications/", "GET", undefined, token),
          apiRequest<Conversation[]>("/chat/conversations", "GET", undefined, token),
          me.role === "business"
            ? apiRequest<Product[]>("/products/", "GET", undefined, token)
            : me.role === "customer" && selectedBusinessCatalogId
              ? apiRequest<Product[]>(
                  `/products/?business_id=${selectedBusinessCatalogId}`,
                  "GET",
                  undefined,
                  token,
                )
              : Promise.resolve([]),
          me.role === "business"
            ? apiRequest<BusinessDashboardData>("/dashboard/business", "GET", undefined, token)
            : me.role === "customer"
              ? apiRequest<CustomerDashboardData>("/dashboard/customer", "GET", undefined, token)
              : apiRequest<AdminOverview>("/admin/overview", "GET", undefined, token),
          apiRequest<{ statuses: string[] }>(
            "/orders/status-options",
            "GET",
            undefined,
            token,
          ),
          apiRequest<DueReminderItem[]>("/dashboard/due-reminders", "GET", undefined, token).catch(() => []),
        ]);

      setQuotations(q);
      setOrders(o);
      setInvoices(inv);
      updateNotifications(notif);
      setConversations(conv);
      preloadMessages(conv);
      setProducts(prod);
      setOrderStatuses(statusResp.statuses || []);
      setDueReminders(dueRemindersData || []);

      if (me.role === "admin") setAdminOverview(dashOrAdmin as AdminOverview);
      else setDashboard(dashOrAdmin as BusinessDashboardData);

      // Background cache sync
      db.saveOfflineMeta("currentUser", me).catch(() => {});
      db.saveOfflineMeta("profileForm", profileData).catch(() => {});
      db.saveOfflineConversations(conv, token).catch(() => {});
    } catch (err) {
      const message = parseError(err);
      setError(message);
      notifyError(message);
    }
  };

  useEffect(() => {
    authedLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (role !== "customer") return;
    if (!selectedBusinessCatalogId && businessConversations.length > 0) {
      setSelectedBusinessCatalogId(businessConversations[0].peer_id);
    }
  }, [role, businessConversations, selectedBusinessCatalogId]);

  useEffect(() => {
    if (role === "customer") {
      if (selectedConversationMeta) {
        setSelectedBusinessCatalogId(selectedConversationMeta.peer_id);
      } else if (businessConversations.length > 0) {
        setSelectedBusinessCatalogId(businessConversations[0].peer_id);
      } else {
        setSelectedBusinessCatalogId(null);
      }
    }
  }, [role, selectedConversationMeta, businessConversations]);

  useEffect(() => {
    if (!token || !selectedBusinessCatalogId) return;
    apiRequest<Product[]>(
      `/products?business_id=${selectedBusinessCatalogId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => setProducts(data))
      .catch(() => setProducts([]));
  }, [token, selectedBusinessCatalogId]);

  useEffect(() => {
    if (!token || !selectedConversationMeta?.peer_id) {
      setPeerProducts([]);
      return;
    }
    const peerId = selectedConversationMeta.peer_id;
    if (currentUser && peerId === currentUser.id) {
      setPeerProducts([]);
      return;
    }
    apiRequest<Product[]>(
      `/products?business_id=${peerId}`,
      "GET",
      undefined,
      token,
    )
      .then((data) => setPeerProducts(data || []))
      .catch(() => setPeerProducts([]));
  }, [token, selectedConversationMeta?.peer_id, currentUser?.id]);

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
    setDueReminders,
    adminOverview,
    setAdminOverview,
    orderStatuses,
    setOrderStatuses,
    selectedBusinessCatalogId,
    setSelectedBusinessCatalogId,
    authedLoad,
  };
}
