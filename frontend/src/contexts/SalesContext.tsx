"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type {
  ChatSearchUser, Invoice, Offer, Order, Product, ProductForm,
  ProfileDraft, Quotation, QuoteLine, DueReminderItem,
} from "@/types";

export interface SalesContextValue {
  products: Product[];
  setProducts: Dispatch<SetStateAction<Product[]>>;
  peerProducts: Product[];
  activeProducts: Product[];
  productForm: ProductForm;
  setProductForm: Dispatch<SetStateAction<ProductForm>>;
  productImageFile: File | null;
  setProductImageFile: Dispatch<SetStateAction<File | null>>;
  uploadingProductImage: boolean;
  editingProduct: Product | null;
  setEditingProduct: Dispatch<SetStateAction<Product | null>>;
  showAddProductForm: boolean;
  toggleAddProductForm: () => void;
  productSearchText: string;
  setProductSearchText: Dispatch<SetStateAction<string>>;
  productCategoryFilter: string;
  setProductCategoryFilter: Dispatch<SetStateAction<string>>;
  productStatusFilter: string;
  setProductStatusFilter: Dispatch<SetStateAction<string>>;
  productStockFilter: string;
  setProductStockFilter: Dispatch<SetStateAction<string>>;
  productPage: number;
  setProductPage: Dispatch<SetStateAction<number>>;
  productCategories: string[];
  filteredProducts: Product[];
  productPageCount: number;
  productPageSize: number;
  pagedProducts: Product[];
  saveProduct: (e: React.FormEvent) => void;
  startEditProduct: (p: Product) => void;
  deleteProduct: (id: number) => void;
  updateProductStatus: (id: number, active: boolean) => void;
  requestQuotationForProduct: (product: Product | { product_id?: string; name?: string; id?: number | string; business_id?: number } | Array<{ product_id?: string; name?: string; id?: number | string; business_id?: number }>) => Promise<void>;

  quotations: Quotation[];
  setQuotations: Dispatch<SetStateAction<Quotation[]>>;
  filteredQuotations: Quotation[];
  quotationFilter: string;
  setQuotationFilter: Dispatch<SetStateAction<string>>;
  quoteCustomerQuery: string;
  setQuoteCustomerQuery: Dispatch<SetStateAction<string>>;
  quoteCustomerResults: ChatSearchUser[];
  setQuoteCustomerResults: Dispatch<SetStateAction<ChatSearchUser[]>>;
  selectedQuoteCustomer: ChatSearchUser | null;
  setSelectedQuoteCustomer: Dispatch<SetStateAction<ChatSearchUser | null>>;
  quoteValidity: string;
  setQuoteValidity: Dispatch<SetStateAction<string>>;
  quoteDiscount: number;
  setQuoteDiscount: Dispatch<SetStateAction<number>>;
  quoteShipping: number;
  setQuoteShipping: Dispatch<SetStateAction<number>>;
  quoteLines: QuoteLine[];
  setQuoteLines: Dispatch<SetStateAction<QuoteLine[]>>;
  chatQuoteValidity: string;
  setChatQuoteValidity: Dispatch<SetStateAction<string>>;
  chatQuoteDiscount: number;
  setChatQuoteDiscount: Dispatch<SetStateAction<number>>;
  chatQuoteShipping: number;
  setChatQuoteShipping: Dispatch<SetStateAction<number>>;
  chatQuoteLines: QuoteLine[];
  setChatQuoteLines: Dispatch<SetStateAction<QuoteLine[]>>;
  quoteCreationMode: "registered" | "external";
  setQuoteCreationMode: Dispatch<SetStateAction<"registered" | "external">>;
  quoteExtName: string;
  setQuoteExtName: Dispatch<SetStateAction<string>>;
  quoteExtMobile: string;
  setQuoteExtMobile: Dispatch<SetStateAction<string>>;
  deliveryAddressByQuotation: Record<number, string>;
  setDeliveryAddressByQuotation: Dispatch<SetStateAction<Record<number, string>>>;
  offersByQuotation: Record<number, Offer[]>;
  setOffersByQuotation: Dispatch<SetStateAction<Record<number, Offer[]>>>;
  openedOfferPanel: number | null;
  setOpenedOfferPanel: Dispatch<SetStateAction<number | null>>;
  offerAmount: Record<number, number>;
  setOfferAmount: Dispatch<SetStateAction<Record<number, number>>>;
  offerComment: Record<number, string>;
  setOfferComment: Dispatch<SetStateAction<Record<number, string>>>;
  searchQuotationCustomers: () => void;
  updateLine: (index: number, patch: Partial<QuoteLine>, setter: Dispatch<SetStateAction<QuoteLine[]>>) => void;
  addLine: (setter: Dispatch<SetStateAction<QuoteLine[]>>) => void;
  removeLine: (index: number, setter: Dispatch<SetStateAction<QuoteLine[]>>) => void;
  saveQuotation: (e: React.FormEvent) => void;
  saveChatQuotation: (lines?: QuoteLine[], options?: { validityDate?: string; discount?: number; shipping?: number }) => Promise<void>;
  createDirectOrder: (deliveryAddress: string) => Promise<boolean>;
  respondQuotation: (id: number, action: "accept" | "reject" | "negotiate") => Promise<void>;
  placeCounterOffer: (id: number, amount?: number, comment?: string) => Promise<void>;
  finalizeOffer: (quotationId: number, offerId: number) => Promise<void>;
  confirmOrderFromQuotation: (quotationId: number, deliveryAddressInput?: string) => Promise<boolean>;
  loadOffers: (id: number) => void;
  quotationDownloadUrl: (qId: number) => string;
  shareQuotationViaEmail: (qId: number, email: string) => Promise<void>;

  orders: Order[];
  setOrders: Dispatch<SetStateAction<Order[]>>;
  filteredOrders: Order[];
  boardOrders: Record<string, Order[]>;
  orderFilter: string;
  setOrderFilter: Dispatch<SetStateAction<string>>;
  orderStatuses: string[];
  cancellationConfirm: { orderId: number; status: string } | null;
  setCancellationConfirm: Dispatch<SetStateAction<{ orderId: number; status: string } | null>>;
  handleCreateDirectOrder: (payload: {
    delivery_address: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    discount: number;
    shipping_charges: number;
  }) => Promise<void>;
  updateOrderStatus: (id: number, status: string) => void;
  handleConfirmCancellation: () => void;

  invoices: Invoice[];
  setInvoices: Dispatch<SetStateAction<Invoice[]>>;
  invoiceOrderId: string;
  setInvoiceOrderId: Dispatch<SetStateAction<string>>;
  eligibleOrdersForInvoice: Order[];
  generateInvoice: () => void;
  invoiceDownloadUrl: (invoiceNumber: string) => string;
  shareInvoice: (invoiceNumber: string) => void;
  sharingInvoiceId: string | null;
  setSharingInvoiceId: Dispatch<SetStateAction<string | null>>;
  shareInvoiceToCustomer: (invoiceNumber: string) => void;
  shareInvoiceViaEmail: (invoiceNumber: string, email: string) => Promise<void>;
  payingInvoice: Invoice | null;
  setPayingInvoice: Dispatch<SetStateAction<Invoice | null>>;
  payAmount: string;
  setPayAmount: Dispatch<SetStateAction<string>>;
  paymentMethod: string;
  setPaymentMethod: Dispatch<SetStateAction<string>>;
  submitPayment: () => void;
  updateInvoicePaymentStatus: (id: number, status: string, amountPaid?: number) => Promise<void>;

  handleRedirectToRecord: (type: "quotation" | "order" | "invoice") => void;

  dueReminders: DueReminderItem[];
  handleOpenChatReminder: (customer: DueReminderItem, reminderMessage: string) => Promise<void>;
}

export const SalesContext = createContext<SalesContextValue | null>(null);

export function useSalesContext(): SalesContextValue {
  const ctx = useContext(SalesContext);
  if (!ctx) throw new Error("useSalesContext must be used within SalesProvider");
  return ctx;
}
