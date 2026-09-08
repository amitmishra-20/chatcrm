"use client";

import { createContext, useContext, type Dispatch, type SetStateAction } from "react";
import type { ChatSearchUser, Offer, Quotation, QuoteLine } from "@/types";

export interface QuotationsContextValue {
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
  quoteTax: number;
  setQuoteTax: Dispatch<SetStateAction<number>>;
  quoteLines: QuoteLine[];
  setQuoteLines: Dispatch<SetStateAction<QuoteLine[]>>;
  chatQuoteValidity: string;
  setChatQuoteValidity: Dispatch<SetStateAction<string>>;
  chatQuoteDiscount: number;
  setChatQuoteDiscount: Dispatch<SetStateAction<number>>;
  chatQuoteShipping: number;
  setChatQuoteShipping: Dispatch<SetStateAction<number>>;
  chatQuoteTax: number;
  setChatQuoteTax: Dispatch<SetStateAction<number>>;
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
  quoteCreateOpen: boolean;
  setQuoteCreateOpen: Dispatch<SetStateAction<boolean>>;
  offerAmount: Record<number, number>;
  setOfferAmount: Dispatch<SetStateAction<Record<number, number>>>;
  offerComment: Record<number, string>;
  setOfferComment: Dispatch<SetStateAction<Record<number, string>>>;
  searchQuotationCustomers: () => void;
  updateLine: (index: number, patch: Partial<QuoteLine>, setter: Dispatch<SetStateAction<QuoteLine[]>>) => void;
  addLine: (setter: Dispatch<SetStateAction<QuoteLine[]>>) => void;
  removeLine: (index: number, setter: Dispatch<SetStateAction<QuoteLine[]>>) => void;
  saveQuotation: (e: React.FormEvent) => void;
  saveChatQuotation: (lines?: QuoteLine[], options?: { validityDate?: string; discount?: number; shipping?: number; tax?: number }) => Promise<void>;
  createDirectOrder: (deliveryAddress: string) => Promise<boolean>;
  respondQuotation: (id: number, action: "accept" | "reject" | "negotiate") => Promise<void>;
  placeCounterOffer: (id: number, amount?: number, comment?: string) => Promise<void>;
  finalizeOffer: (quotationId: number, offerId: number) => Promise<void>;
  confirmOrderFromQuotation: (quotationId: number, deliveryAddressInput?: string) => Promise<boolean>;
  loadOffers: (id: number) => Promise<void>;
  quotationDownloadUrl: (qId: number) => string;
  shareQuotationViaEmail: (qId: number, email: string) => Promise<void>;
}

export const QuotationsContext = createContext<QuotationsContextValue | null>(null);

export function useQuotationsContext(): QuotationsContextValue {
  const ctx = useContext(QuotationsContext);
  if (!ctx) throw new Error("useQuotationsContext must be used within QuotationsProvider");
  return ctx;
}
