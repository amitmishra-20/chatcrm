import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { apiRequest, apiUrl } from "@/lib/api";
import {
  formatCurrency,
  notifyError,
  notifyInfo,
  notifySuccess,
  notifyWarning,
  parseError,
} from "@/lib/helpers";
import type { Invoice, MainTab, Order, Quotation } from "@/types";

export interface UseSalesOptions {
  token: string;
  authedLoad: () => Promise<void>;
  orders: Order[];
  setOrders: Dispatch<SetStateAction<Order[]>>;
  invoices: Invoice[];
  quotations: Quotation[];
  orderStatuses: string[];
  selectedConversation: number | null;
  selectedConversationMeta: { peer_id: number | null } | null;
  payingInvoice: Invoice | null;
  setPayingInvoice: Dispatch<SetStateAction<Invoice | null>>;
  closeOverlay: (
    stateKey: string,
    setter: Dispatch<SetStateAction<Invoice | null>>,
    closeValue?: unknown,
  ) => void;
  handleSendMessage: (content: string) => void;
  setActiveTab: Dispatch<SetStateAction<MainTab>>;
}

export function useSales(options: UseSalesOptions) {
  const {
    token,
    authedLoad,
    orders,
    setOrders,
    invoices,
    quotations,
    orderStatuses,
    selectedConversation,
    selectedConversationMeta,
    payingInvoice,
    setPayingInvoice,
    closeOverlay,
    handleSendMessage,
    setActiveTab,
  } = options;

  const [cancellationConfirm, setCancellationConfirm] = useState<{
    orderId: number;
    status: string;
  } | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>("UPI");
  const [payAmount, setPayAmount] = useState<string>("");
  const [orderView, setOrderView] = useState<"list" | "board">("board");
  const [orderFilter, setOrderFilter] = useState("all");
  const [quotationFilter, setQuotationFilter] = useState("all");
  const [invoiceOrderId, setInvoiceOrderId] = useState("");
  const [sharingInvoiceId, setSharingInvoiceId] = useState<string | null>(null);

  const filteredQuotations = useMemo(
    () =>
      quotations.filter(
        (q) => quotationFilter === "all" || q.status === quotationFilter,
      ),
    [quotations, quotationFilter],
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return orders;
    const statusMap: Record<string, string[]> = {
      pending: ["pending", "in_process", "quotation_generated", "under_negotiation"],
      confirmed: ["confirmed", "packed"],
      shipped: ["shipped"],
      delivered: ["delivered", "completed"],
      cancelled: ["cancelled", "returned", "refunded"],
    };
    const allowed = statusMap[orderFilter] || [orderFilter];
    return orders.filter((o) => allowed.includes((o.status || "").toLowerCase()));
  }, [orders, orderFilter]);

  const eligibleOrdersForInvoice = useMemo(() => {
    const invoicedOrderIds = new Set(
      invoices.map((invoice) => invoice.order_id),
    );
    return orders.filter((order) => !invoicedOrderIds.has(order.id));
  }, [orders, invoices]);

  const boardOrders = useMemo(() => {
    const map: Record<string, Order[]> = {};
    const standards = ["pending", "confirmed", "packed", "shipped", "delivered", "completed", "cancelled", "returned", "refunded"];
    for (const std of standards) {
      map[std] = [];
    }
    for (const status of orderStatuses) {
      map[status.toLowerCase()] = [];
    }
    for (const order of filteredOrders) {
      let s = (order.status || "").toLowerCase();
      if (s === "in_process") {
        s = "confirmed";
      }
      if (!map[s]) {
        map[s] = [];
      }
      map[s].push(order);
    }
    return map;
  }, [filteredOrders, orderStatuses]);

  const handleCreateDirectOrder = async (payload: {
    delivery_address: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    discount: number;
    shipping_charges: number;
  }) => {
    if (!selectedConversation) return;
    const peerId = selectedConversationMeta?.peer_id;
    if (!peerId) {
      notifyWarning("Select a chat participant first");
      return;
    }

    const res = await apiRequest<Order>(
      "/orders/create",
      "POST",
      {
        customer_id: peerId,
        delivery_address: payload.delivery_address,
        items: payload.items,
        discount: payload.discount,
        shipping_charges: payload.shipping_charges,
      },
      token,
    );

    notifySuccess(`Direct Order #${res.order_code || res.order_id} created successfully!`);
    await authedLoad();
  };

  const handleConfirmCancellation = async () => {
    if (!cancellationConfirm) return;
    const { orderId, status } = cancellationConfirm;
    setCancellationConfirm(null);
    try {
      await apiRequest(
        `/orders/${orderId}/status`,
        "PATCH",
        { status },
        token,
      );
      notifySuccess(`Order status updated to ${status}`);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
      setOrders((prev) => [...prev]);
    }
  };

  const updateOrderStatus = async (orderId: number, status: string) => {
    if (status.toLowerCase() === "cancelled") {
      setCancellationConfirm({ orderId, status });
      return;
    }

    try {
      await apiRequest(
        `/orders/${orderId}/status`,
        "PATCH",
        { status },
        token,
      );
      notifySuccess(`Order status updated to ${status}`);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
      setOrders((prev) => [...prev]);
    }
  };

  const generateInvoice = async () => {
    if (!invoiceOrderId) return;
    await apiRequest(
      `/invoices/generate/${invoiceOrderId}`,
      "POST",
      undefined,
      token,
    );
    notifySuccess("Invoice generated");
    setInvoiceOrderId("");
    await authedLoad();
  };

  const invoiceDownloadUrl = (invoiceNumber: string) => {
    return apiUrl(`/invoices/public/${invoiceNumber}/pdf`);
  };

  const quotationDownloadUrl = (qId: number) => {
    return apiUrl(`/quotations/public/${qId}/pdf`);
  };

  const shareQuotationViaEmail = async (qId: number, email: string) => {
    try {
      await apiRequest<{ message: string }>(`/quotations/${qId}/share-email`, "POST", { email }, token);
      notifySuccess("Quotation shared via email successfully!");
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const shareInvoiceViaEmail = async (invoiceNumber: string, email: string) => {
    try {
      await apiRequest<{ message: string }>(`/invoices/${invoiceNumber}/share-email`, "POST", { email }, token);
      notifySuccess("Invoice shared via email successfully!");
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const handleRedirectToRecord = (type: "quotation" | "order" | "invoice") => {
    setActiveTab(type === "quotation" ? "quotations" : type === "order" ? "orders" : "invoices");
  };

  const shareInvoice = async (invoiceNumber: string) => {
    const url = invoiceDownloadUrl(invoiceNumber);
    setSharingInvoiceId(invoiceNumber);
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `Invoice ${invoiceNumber}`,
          text: `Invoice ${invoiceNumber}`,
          url,
        });
      } else if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        notifyInfo("Invoice link copied to clipboard");
      }
    } finally {
      setSharingInvoiceId(null);
    }
  };

  const shareInvoiceToCustomer = async (invoiceNumber: string) => {
    await apiRequest(
      `/invoices/${invoiceNumber}/share`,
      "POST",
      undefined,
      token,
    );
    notifySuccess(`Invoice ${invoiceNumber} shared to customer`);
    if (selectedConversation) {
      handleSendMessage(JSON.stringify({
        type: "invoice",
        invoice_number: invoiceNumber,
        text: `Here is Invoice #${invoiceNumber}`
      }));
    }
    await authedLoad();
  };

  const submitPayment = async () => {
    if (!payingInvoice) return;
    const amt = Number(payAmount);
    if (isNaN(amt) || amt <= 0 || amt > payingInvoice.balance_due) {
      notifyWarning("Please enter a valid payment amount");
      return;
    }
    try {
      await apiRequest(
        `/invoices/${payingInvoice.id}/pay`,
        "POST",
        { payment_method: paymentMethod, amount: amt },
        token,
      );
      notifySuccess(`Payment of ${formatCurrency(amt)} via ${paymentMethod} successful!`);
      closeOverlay("payingInvoice", setPayingInvoice, null);
      await authedLoad();
    } catch (e) {
      notifyError(parseError(e));
    }
  };

  return {
    cancellationConfirm,
    setCancellationConfirm,
    paymentMethod,
    setPaymentMethod,
    payAmount,
    setPayAmount,
    orderView,
    setOrderView,
    orderFilter,
    setOrderFilter,
    quotationFilter,
    setQuotationFilter,
    invoiceOrderId,
    setInvoiceOrderId,
    sharingInvoiceId,
    setSharingInvoiceId,
    filteredQuotations,
    filteredOrders,
    eligibleOrdersForInvoice,
    boardOrders,
    invoiceDownloadUrl,
    quotationDownloadUrl,
    handleCreateDirectOrder,
    updateOrderStatus,
    handleConfirmCancellation,
    generateInvoice,
    shareQuotationViaEmail,
    shareInvoiceViaEmail,
    handleRedirectToRecord,
    shareInvoice,
    shareInvoiceToCustomer,
    submitPayment,
  };
}
