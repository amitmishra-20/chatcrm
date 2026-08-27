import { useEffect, type Dispatch, type SetStateAction } from "react";
import { apiRequest } from "@/lib/api";
import type {
  AdminOverview,
  BusinessDashboardData,
  Conversation,
  CustomerDashboardData,
  Invoice,
  Message,
  NotificationItem,
  Offer,
  Order,
  Product,
  Quotation,
  Role,
} from "@/types";

export interface UseDataPollerOptions {
  token: string;
  role: Role;
  selectedBusinessCatalogId: number | null;
  selectedConversation: number | null;
  socket: WebSocket | null;
  openedOfferPanel: number | null;
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  updateNotifications: (notifications: NotificationItem[]) => void;
  setQuotations: Dispatch<SetStateAction<Quotation[]>>;
  setOrders: Dispatch<SetStateAction<Order[]>>;
  setInvoices: Dispatch<SetStateAction<Invoice[]>>;
  setProducts: Dispatch<SetStateAction<Product[]>>;
  setAdminOverview: Dispatch<SetStateAction<AdminOverview | null>>;
  setDashboard: Dispatch<SetStateAction<BusinessDashboardData | null>>;
  setOffersByQuotation: Dispatch<SetStateAction<Record<number, Offer[]>>>;
  setMessages: Dispatch<SetStateAction<Message[]>>;
}

export function useDataPoller(options: UseDataPollerOptions) {
  const {
    token,
    role,
    selectedBusinessCatalogId,
    selectedConversation,
    socket,
    openedOfferPanel,
    setConversations,
    updateNotifications,
    setQuotations,
    setOrders,
    setInvoices,
    setProducts,
    setAdminOverview,
    setDashboard,
    setOffersByQuotation,
    setMessages,
  } = options;

  useEffect(() => {
    if (!token) return;
    const interval = setInterval(async () => {
      try {
        const [
          latestConversations,
          latestNotifications,
          latestQuotations,
          latestOrders,
          latestInvoices,
          latestProducts,
          latestDashboard,
        ] = await Promise.all([
          apiRequest<Conversation[]>("/chat/conversations", "GET", undefined, token),
          apiRequest<NotificationItem[]>("/notifications/", "GET", undefined, token),
          apiRequest<Quotation[]>("/quotations/", "GET", undefined, token),
          apiRequest<Order[]>("/orders/", "GET", undefined, token),
          apiRequest<Invoice[]>("/invoices/", "GET", undefined, token),
          role === "business"
            ? apiRequest<Product[]>("/products/", "GET", undefined, token)
            : role === "customer" && selectedBusinessCatalogId
              ? apiRequest<Product[]>(
                  `/products/?business_id=${selectedBusinessCatalogId}`,
                  "GET",
                  undefined,
                  token,
                )
              : Promise.resolve([]),
          role === "business"
            ? apiRequest<BusinessDashboardData>("/dashboard/business", "GET", undefined, token)
            : role === "customer"
              ? apiRequest<CustomerDashboardData>("/dashboard/customer", "GET", undefined, token)
              : apiRequest<AdminOverview>("/admin/overview", "GET", undefined, token),
        ]);
        setConversations(latestConversations);
        updateNotifications(latestNotifications);
        setQuotations(latestQuotations);
        setOrders(latestOrders);
        setInvoices(latestInvoices);
        setProducts(latestProducts);
        if (role === "admin") setAdminOverview(latestDashboard as AdminOverview);
        else setDashboard(latestDashboard as BusinessDashboardData);

        if (openedOfferPanel) {
          const latestOffers = await apiRequest<Offer[]>(
            `/quotations/${openedOfferPanel}/negotiations`,
            "GET",
            undefined,
            token,
          );
          setOffersByQuotation((prev) => ({
            ...prev,
            [openedOfferPanel]: latestOffers,
          }));
        }

        if (selectedConversation && !socket) {
          const latestMessages = await apiRequest<Message[]>(
            `/chat/messages/${selectedConversation}`,
            "GET",
            undefined,
            token,
          );
          setMessages(latestMessages);
        }
      } catch {
        // Silent polling
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [
    token,
    selectedConversation,
    openedOfferPanel,
    role,
    selectedBusinessCatalogId,
    socket,
  ]);
}
