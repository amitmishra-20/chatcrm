"use client";

import {
  FormEvent,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import { apiRequest, apiUrl } from "@/lib/api";
import { convertToINR } from "@/lib/helpers";
import type {
  ChatSearchUser,
  Offer,
  Product,
  ProfileDraft,
  QuoteLine,
  QuotationCreateResult,
  User,
} from "@/types";

export interface UseQuotationsOptions {
  token: string;
  currentUser: User | null;
  selectedConversation: number | null;
  products: Product[];
  activeProducts: Product[];
  profileForm: ProfileDraft;
  searchUsers: (q: string) => Promise<ChatSearchUser[]>;
  authedLoad: () => Promise<void>;
  notifySuccess: (message: string) => void;
  notifyWarning: (message: string) => void;
  notifyError: (message: string) => void;
  parseError: (err: unknown) => string;
  apiRequest: typeof apiRequest;
  apiUrl: typeof apiUrl;
  onQuotationCreated?: (chatMessage: any, conversationId?: number) => void;
}

export function useQuotations(options: UseQuotationsOptions) {
  const {
    token,
    currentUser,
    selectedConversation,
    products,
    activeProducts,
    profileForm,
    searchUsers,
    authedLoad,
    notifySuccess,
    notifyWarning,
    notifyError,
    parseError,
    apiRequest,
    apiUrl,
    onQuotationCreated,
  } = options;

  const getSevenDaysLaterDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split("T")[0];
  };

  const [quoteCustomerQuery, setQuoteCustomerQuery] = useState("");
  const [quoteCustomerResults, setQuoteCustomerResults] = useState<
    ChatSearchUser[]
  >([]);
  const [selectedQuoteCustomer, setSelectedQuoteCustomer] =
    useState<ChatSearchUser | null>(null);
  const [quoteValidity, setQuoteValidity] = useState(getSevenDaysLaterDate());
  const [quoteDiscount, setQuoteDiscount] = useState(0);
  const [quoteShipping, setQuoteShipping] = useState(0);
  const [quoteTax, setQuoteTax] = useState(0);
  const [quoteLines, setQuoteLines] = useState<QuoteLine[]>(() => {
    if (typeof window === "undefined") return [{ productId: "", quantity: 1 }];
    try {
      const saved = localStorage.getItem("chatcrm_quote_draft");
      if (!saved) return [{ productId: "", quantity: 1 }];
      const draft = JSON.parse(saved);
      return Array.isArray(draft)
        ? draft.map((l: Partial<QuoteLine>) => ({
            productId: l?.productId != null ? String(l.productId) : "",
            quantity: Number(l?.quantity) || 1,
          }))
        : [{ productId: "", quantity: 1 }];
    } catch {
      return [{ productId: "", quantity: 1 }];
    }
  });

  const [chatQuoteValidity, setChatQuoteValidity] = useState(getSevenDaysLaterDate());
  const [chatQuoteDiscount, setChatQuoteDiscount] = useState(0);
  const [chatQuoteShipping, setChatQuoteShipping] = useState(0);
  const [chatQuoteTax, setChatQuoteTax] = useState(0);
  const [chatQuoteLines, setChatQuoteLines] = useState<QuoteLine[]>([
    { productId: "", quantity: 1 },
  ]);
  const [quoteCreationMode, setQuoteCreationMode] = useState<"registered" | "external">("registered");
  const [quoteExtName, setQuoteExtName] = useState("");
  const [quoteExtMobile, setQuoteExtMobile] = useState("");
  const [deliveryAddressByQuotation, setDeliveryAddressByQuotation] = useState<
    Record<number, string>
  >({});

  const [offersByQuotation, setOffersByQuotation] = useState<
    Record<number, Offer[]>
  >({});
  const [openedOfferPanel, setOpenedOfferPanel] = useState<number | null>(null);
  const [offerAmount, setOfferAmount] = useState<Record<number, number>>({});
  const [offerComment, setOfferComment] = useState<Record<number, string>>({});
  const [quoteCreateOpen, setQuoteCreateOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem("chatcrm_quote_draft", JSON.stringify(quoteLines));
  }, [quoteLines]);

  const searchQuotationCustomers = async () => {
    const result = await searchUsers(quoteCustomerQuery);
    setQuoteCustomerResults(result.filter((u) => u.role === "customer" && u.id !== currentUser?.id));
  };

  const updateLine = (
    index: number,
    patch: Partial<QuoteLine>,
    setter: Dispatch<SetStateAction<QuoteLine[]>>,
  ) => {
    setter((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  };

  const addLine = (setter: Dispatch<SetStateAction<QuoteLine[]>>) => {
    setter((prev) => [...prev, { productId: "", quantity: 1 }]);
  };

  const removeLine = (
    index: number,
    setter: Dispatch<SetStateAction<QuoteLine[]>>,
  ) => {
    setter((prev) => prev.filter((_, i) => i !== index));
  };

  const toItems = (lines: QuoteLine[]) =>
    lines
      .filter((x) => x.productId && x.quantity > 0)
      .map((x) => ({
        product_id: Number(x.productId),
        quantity: Number(x.quantity),
      }));

  const quotePreview = useMemo(() => {
    const items = quoteLines
      .filter((line) => line.productId && line.quantity > 0)
      .map((line) => ({
        product_id: Number(line.productId),
        quantity: Number(line.quantity),
      }));
    let gross = 0;
    let tax = 0;
    for (const item of items) {
      const product = activeProducts.find((p) => p.id === item.product_id);
      if (!product) continue;
      const subtotal = product.unit_price * item.quantity;
      gross += subtotal;
      const rate = quoteTax > 0 ? quoteTax : product.tax_percentage;
      tax += subtotal * (rate / 100);
    }
    return {
      gross,
      tax,
      shipping: quoteShipping,
      total: gross + tax + quoteShipping - quoteDiscount,
    };
  }, [quoteLines, activeProducts, quoteDiscount, quoteShipping, quoteTax]);

  const saveQuotation = async (e: FormEvent) => {
    e.preventDefault();
    if (quoteCreationMode === "registered" && !selectedQuoteCustomer) {
      notifyWarning("Select a customer first");
      return;
    }
    if (quoteCreationMode === "external") {
      if (!quoteExtName.trim()) {
        notifyWarning("Enter external customer name");
        return;
      }
      if (!quoteExtMobile.trim()) {
        notifyWarning("Enter external customer WhatsApp number");
        return;
      }
    }
    const items = toItems(quoteLines);
    if (!items.length) {
      notifyWarning("Add at least one valid product line");
      return;
    }

    const payload: {
      items: { product_id: number; quantity: number }[];
      discount: number;
      shipping_charges: number;
      tax_percentage?: number;
      validity_date?: string;
      customer_id?: number;
      external_customer_name?: string;
      external_customer_mobile?: string;
    } = {
      items,
      discount: convertToINR(Number(quoteDiscount) || 0),
      shipping_charges: convertToINR(Number(quoteShipping) || 0),
      tax_percentage: convertToINR(Number(quoteTax) || 0),
      validity_date: quoteValidity,
    };

    if (quoteCreationMode === "registered") {
      payload.customer_id = selectedQuoteCustomer?.id;
    } else {
      payload.external_customer_name = quoteExtName;
      payload.external_customer_mobile = quoteExtMobile;
    }

    try {
      const res = await apiRequest<QuotationCreateResult & { conversation_id?: number; chat_message?: any }>(
        "/quotations",
        "POST",
        payload,
        token,
      );
      notifySuccess("Quotation generated successfully");

      if (res.chat_message && onQuotationCreated) {
        onQuotationCreated(res.chat_message, res.conversation_id);
      }

      // Reset inputs
      setQuoteLines([{ productId: "", quantity: 1 }]);
      setQuoteDiscount(0);
      setQuoteShipping(0);
      setQuoteTax(0);
      setSelectedQuoteCustomer(null);
      setQuoteCustomerQuery("");
      setQuoteExtName("");
      setQuoteExtMobile("");
      await authedLoad();

      if (quoteCreationMode === "external") {
        const qNum = res.quotation_number || "Proposal";
        const val = res.total || items.reduce((acc, it) => {
          const prod = products.find((p) => p.id === it.product_id);
          return acc + (prod ? prod.unit_price * it.quantity : 0);
        }, 0);
        const messageText = `Hi ${quoteExtName},\n\nWe have generated Quotation #${qNum} for your request.\n\nDownload/View PDF: ${apiUrl(`/quotations/public/${res.quotation_id}/pdf`)}\n\nGenerated via ChatCRM - Grow and manage your business conversations seamlessly. Join free today!`;
        const waUrl = `https://api.whatsapp.com/send?phone=${encodeURIComponent(quoteExtMobile)}&text=${encodeURIComponent(messageText)}`;
        window.open(waUrl, "_blank");
      }
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const saveChatQuotation = async (
    linesOverrides?: QuoteLine[],
    options?: { validityDate?: string; discount?: number; shipping?: number; tax?: number },
  ) => {
    if (!selectedConversation) return;
    const items = toItems(linesOverrides ?? chatQuoteLines);
    if (!items.length) {
      notifyWarning("Add at least one product item");
      return;
    }
    try {
      const res = await apiRequest<{ chat_message?: any; quotation_id?: number }>(
        `/chat/conversations/${selectedConversation}/quotations`,
        "POST",
        {
          items,
          discount: convertToINR(Number(options?.discount ?? chatQuoteDiscount) || 0),
          shipping_charges: convertToINR(Number(options?.shipping ?? chatQuoteShipping) || 0),
          tax_percentage: convertToINR(Number(options?.tax ?? chatQuoteTax) || 0),
          validity_date: options?.validityDate || chatQuoteValidity || getSevenDaysLaterDate(),
        },
        token,
      );
      notifySuccess("Quotation shared in chat");
      if (res?.chat_message && onQuotationCreated) {
        onQuotationCreated(res.chat_message, selectedConversation);
      }
      setChatQuoteLines([{ productId: "", quantity: 1 }]);
      setChatQuoteDiscount(0);
      setChatQuoteShipping(0);
      setChatQuoteTax(0);
      await authedLoad();
    } catch (err) {
      notifyError(parseError(err));
    }
  };

  const createDirectOrder = async (deliveryAddress: string): Promise<boolean> => {
    if (quoteCreationMode === "registered" && !selectedQuoteCustomer) {
      notifyWarning("Select a customer first");
      return false;
    }
    if (quoteCreationMode === "external") {
      if (!quoteExtName.trim()) {
        notifyWarning("Enter external customer name");
        return false;
      }
      if (!quoteExtMobile.trim()) {
        notifyWarning("Enter external customer WhatsApp number");
        return false;
      }
    }
    const items = toItems(quoteLines);
    if (!items.length) {
      notifyWarning("Add at least one valid product line");
      return false;
    }
    if (!deliveryAddress.trim()) {
      notifyWarning("Enter a delivery address");
      return false;
    }

    const payload: {
      items: { product_id: number; quantity: number }[];
      discount: number;
      shipping_charges: number;
      delivery_address: string;
      customer_id?: number;
      external_customer_name?: string;
      external_customer_mobile?: string;
    } = {
      items,
      discount: convertToINR(Number(quoteDiscount) || 0),
      shipping_charges: convertToINR(Number(quoteShipping) || 0),
      delivery_address: deliveryAddress.trim(),
    };

    if (quoteCreationMode === "registered") {
      payload.customer_id = selectedQuoteCustomer?.id;
    } else {
      payload.external_customer_name = quoteExtName;
      payload.external_customer_mobile = quoteExtMobile;
    }

    try {
      await apiRequest("/orders/create", "POST", payload, token);
      notifySuccess("Order created successfully");

      // Reset inputs
      setQuoteLines([{ productId: "", quantity: 1 }]);
      setQuoteDiscount(0);
      setQuoteShipping(0);
      setSelectedQuoteCustomer(null);
      setQuoteCustomerQuery("");
      setQuoteExtName("");
      setQuoteExtMobile("");
      await authedLoad();
      return true;
    } catch (err) {
      notifyError(parseError(err));
      return false;
    }
  };

  const respondQuotation = async (
    id: number,
    action: "accept" | "reject" | "negotiate",
  ) => {
    const amount = offerAmount[id] ?? undefined;
    const comment = offerComment[id] ?? undefined;
    if (action === "negotiate" && (!amount || amount <= 0)) {
      notifyWarning("Enter a valid proposed amount to negotiate");
      return;
    }
    await apiRequest(
      `/quotations/${id}/respond`,
      "POST",
      { action, proposed_amount: convertToINR(Number(amount) || 0), negotiation_comment: comment },
      token,
    );
    notifySuccess(`Quotation ${action}ed`);
    await authedLoad();
  };

  const placeCounterOffer = async (
    id: number,
    amount?: number,
    comment?: string,
  ) => {
    const finalAmount = amount !== undefined ? amount : offerAmount[id];
    const finalComment = comment !== undefined ? comment : offerComment[id];
    if (!finalAmount || finalAmount <= 0) {
      notifyWarning("Enter a proposed amount");
      return;
    }
    await apiRequest(
      `/quotations/${id}/negotiate`,
      "POST",
      { proposed_amount: convertToINR(Number(finalAmount) || 0), comment: finalComment },
      token,
    );
    notifySuccess("Negotiation offer sent");
    await authedLoad();
  };

  const finalizeOffer = async (quotationId: number, offerId: number) => {
    await apiRequest(
      `/quotations/${quotationId}/finalize`,
      "POST",
      { negotiation_id: offerId },
      token,
    );
    notifySuccess("Negotiation offer finalized");
    await authedLoad();
  };

  const confirmOrderFromQuotation = async (
    quotationId: number,
    deliveryAddressInput?: string,
  ): Promise<boolean> => {
    const deliveryAddress =
      (deliveryAddressInput || "").trim() ||
      (profileForm.default_address || "").trim();
    if (!deliveryAddress) {
      notifyWarning("Delivery address is required to confirm order");
      return false;
    }

    try {
      await apiRequest(
        `/quotations/${quotationId}/confirm-order`,
        "POST",
        { delivery_address: deliveryAddress },
        token,
      );
      notifySuccess("Order confirmed from quotation");
      await authedLoad();
      return true;
    } catch (e) {
      notifyError(parseError(e));
      return false;
    }
  };

  const updateInvoicePaymentStatus = async (
    invoiceId: number,
    paymentStatus: string,
    amountPaid?: number,
  ) => {
    await apiRequest(
      `/invoices/${invoiceId}/payment-status`,
      "PATCH",
      {
        payment_status: paymentStatus,
        amount_paid: amountPaid !== undefined ? convertToINR(Number(amountPaid) || 0) : undefined,
      },
      token,
    );
    notifySuccess(`Invoice marked as ${paymentStatus}`);
    await authedLoad();
  };

  const loadOffers = async (quotationId: number) => {
    const offers = await apiRequest<Offer[]>(
      `/quotations/${quotationId}/negotiations`,
      "GET",
      undefined,
      token,
    );
    setOffersByQuotation((prev) => ({ ...prev, [quotationId]: offers }));
  };

  return {
    quoteCustomerQuery,
    setQuoteCustomerQuery,
    quoteCustomerResults,
    setQuoteCustomerResults,
    selectedQuoteCustomer,
    setSelectedQuoteCustomer,
    quoteValidity,
    setQuoteValidity,
    quoteDiscount,
    setQuoteDiscount,
    quoteShipping,
    setQuoteShipping,
    quoteTax,
    setQuoteTax,
    quoteLines,
    setQuoteLines,
    chatQuoteValidity,
    setChatQuoteValidity,
    chatQuoteDiscount,
    setChatQuoteDiscount,
    chatQuoteShipping,
    setChatQuoteShipping,
    chatQuoteTax,
    setChatQuoteTax,
    chatQuoteLines,
    setChatQuoteLines,
    quoteCreationMode,
    setQuoteCreationMode,
    quoteExtName,
    setQuoteExtName,
    quoteExtMobile,
    setQuoteExtMobile,
    deliveryAddressByQuotation,
    setDeliveryAddressByQuotation,
    offersByQuotation,
    setOffersByQuotation,
    openedOfferPanel,
    setOpenedOfferPanel,
    quoteCreateOpen,
    setQuoteCreateOpen,
    offerAmount,
    setOfferAmount,
    offerComment,
    setOfferComment,
    searchQuotationCustomers,
    updateLine,
    addLine,
    removeLine,
    saveQuotation,
    saveChatQuotation,
    createDirectOrder,
    respondQuotation,
    placeCounterOffer,
    finalizeOffer,
    confirmOrderFromQuotation,
    updateInvoicePaymentStatus,
    loadOffers,
    quotePreview,
  };
}
