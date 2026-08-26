"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { Invoice, Order } from "@/types";

export interface OrdersInvoicesContextValue {
  orders: Order[];
  setOrders: Dispatch<SetStateAction<Order[]>>;
  filteredOrders: Order[];
  boardOrders: Record<string, Order[]>;
  orderFilter: string;
  setOrderFilter: Dispatch<SetStateAction<string>>;
  orderView: "list" | "board";
  setOrderView: Dispatch<SetStateAction<"list" | "board">>;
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
  handleRedirectToRecord: (type: "quotation" | "order" | "invoice") => void;

  invoices: Invoice[];
  setInvoices: Dispatch<SetStateAction<Invoice[]>>;
  invoiceOrderId: string;
  setInvoiceOrderId: Dispatch<SetStateAction<string>>;
  eligibleOrdersForInvoice: Order[];
  generateInvoice: () => void;
  invoiceDownloadUrl: (invoiceNumber: string) => string;
  shareInvoice: (invoiceNumber: string) => Promise<void>;
  sharingInvoiceId: string | null;
  setSharingInvoiceId: Dispatch<SetStateAction<string | null>>;
  shareInvoiceToCustomer: (invoiceNumber: string) => Promise<void>;
  shareInvoiceViaEmail: (invoiceNumber: string, email: string) => Promise<void>;
  payingInvoice: Invoice | null;
  setPayingInvoice: Dispatch<SetStateAction<Invoice | null>>;
  payAmount: string;
  setPayAmount: Dispatch<SetStateAction<string>>;
  paymentMethod: string;
  setPaymentMethod: Dispatch<SetStateAction<string>>;
  submitPayment: () => void;
  updateInvoicePaymentStatus: (id: number, status: string, amountPaid?: number) => Promise<void>;
}

export const OrdersInvoicesContext = createContext<OrdersInvoicesContextValue | null>(null);

export function useOrdersInvoicesContext(): OrdersInvoicesContextValue {
  const ctx = useContext(OrdersInvoicesContext);
  if (!ctx) throw new Error("useOrdersInvoicesContext must be used within OrdersInvoicesProvider");
  return ctx;
}
