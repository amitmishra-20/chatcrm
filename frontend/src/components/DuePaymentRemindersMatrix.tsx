"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  ArrowUpDown,
  Send,
  MessageSquare,
  Phone,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Wallet,
  Users,
  X
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatToLocaleDateString } from "@/utils/timezone";

export interface DueReminderItem {
  customer_id: number;
  peer_id: number;
  customer_name: string;
  mobile_number: string;
  due_amount: number;
  total_amount: number;
  oldest_due_date: string;
  invoice_count: number;
  conversation_id?: number | null;
}

interface DuePaymentRemindersMatrixProps {
  dueReminders: DueReminderItem[];
  formatCurrency: (val: number) => string;
  onOpenChatReminder: (customer: DueReminderItem, reminderMessage: string) => void;
}

export default function DuePaymentRemindersMatrix({
  dueReminders,
  formatCurrency,
  onOpenChatReminder,
}: DuePaymentRemindersMatrixProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"due_high" | "due_old" | "name">("due_high");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Active Selected Customer for Reminder Modal
  const [selectedCustomer, setSelectedCustomer] = useState<DueReminderItem | null>(null);
  const [customMessage, setCustomMessage] = useState("");
  const [copiedMobile, setCopiedMobile] = useState(false);

  // Helper to build default professional reminder message
  const getReminderMessage = (item: DueReminderItem) => {
    const formattedDue = formatCurrency(item.due_amount);
    const formattedTotal = formatCurrency(item.total_amount);
    return `Hello ${item.customer_name}, this is a friendly reminder that your outstanding balance is ${formattedDue} out of a total invoice amount of ${formattedTotal}. Kindly make the payment at your earliest convenience. Thank you!`;
  };

  const handleOpenReminderModal = (item: DueReminderItem) => {
    setSelectedCustomer(item);
    setCustomMessage(getReminderMessage(item));
    setCopiedMobile(false);
  };

  // Helper for Risk Badge
  const getRiskIndicator = (dueAmount: number) => {
    if (dueAmount <= 5000) {
      return {
        label: "Low Due",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dotClass: "bg-emerald-500",
      };
    } else if (dueAmount <= 20000) {
      return {
        label: "Medium Due",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        dotClass: "bg-amber-500",
      };
    } else {
      return {
        label: "High Due",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        dotClass: "bg-rose-500",
      };
    }
  };

  // Filter & Sort
  const filteredAndSortedItems = useMemo(() => {
    let items = dueReminders.filter((item) => item.due_amount > 0);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      items = items.filter(
        (item) =>
          item.customer_name.toLowerCase().includes(q) ||
          item.mobile_number.toLowerCase().includes(q)
      );
    }

    items.sort((a, b) => {
      if (sortBy === "due_high") {
        return b.due_amount - a.due_amount;
      } else if (sortBy === "due_old") {
        const dateA = a.oldest_due_date ? new Date(a.oldest_due_date).getTime() : 0;
        const dateB = b.oldest_due_date ? new Date(b.oldest_due_date).getTime() : 0;
        return dateA - dateB;
      } else {
        return a.customer_name.localeCompare(b.customer_name);
      }
    });

    return items;
  }, [dueReminders, searchQuery, sortBy]);

  // Aggregate Stats
  const totalCustomersCount = filteredAndSortedItems.length;
  const totalOutstandingSum = useMemo(() => {
    return filteredAndSortedItems.reduce((acc, curr) => acc + curr.due_amount, 0);
  }, [filteredAndSortedItems]);

  // Pagination
  const totalPages = Math.ceil(filteredAndSortedItems.length / pageSize) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedItems.slice(start, start + pageSize);
  }, [filteredAndSortedItems, currentPage, pageSize]);

  // Handlers for Modal Actions
  const handleWhatsAppAction = () => {
    if (!selectedCustomer) return;
    const cleanMobile = selectedCustomer.mobile_number.replace(/\D/g, "");
    const msg = customMessage || getReminderMessage(selectedCustomer);
    const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(cleanMobile || selectedCustomer.mobile_number)}&text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
    setSelectedCustomer(null);
  };

  const handleChatAction = () => {
    if (!selectedCustomer) return;
    const msg = customMessage || getReminderMessage(selectedCustomer);
    onOpenChatReminder(selectedCustomer, msg);
    setSelectedCustomer(null);
  };

  const handleCallAction = () => {
    if (!selectedCustomer) return;
    const isMobile =
      typeof window !== "undefined" &&
      (/Mobi|Android|iPhone/i.test(navigator.userAgent) || window.innerWidth <= 768);

    if (isMobile) {
      window.location.href = `tel:${selectedCustomer.mobile_number}`;
    } else {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        navigator.clipboard.writeText(selectedCustomer.mobile_number);
        setCopiedMobile(true);
        setTimeout(() => setCopiedMobile(false), 2500);
      }
    }
  };

  return (
    <Card className="border-border/50 bg-white/90 backdrop-blur-md shadow-sm rounded-2xl overflow-hidden">
      <CardHeader className="pb-4 border-b border-slate-100/80">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 font-bold shrink-0">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg md:text-xl font-bold text-slate-800">
                  Due Payment Reminders
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Track outstanding balances and send instant payment reminders.
                </CardDescription>
              </div>
            </div>
          </div>

          {/* Aggregate Badges */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 rounded-xl">
              <Users className="h-3.5 w-3.5 text-slate-500" />
              Pending Dues: <span className="font-bold text-slate-900">{totalCustomersCount} Customers</span>
            </Badge>
            <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 rounded-xl">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              Total Outstanding: <span className="font-bold text-amber-900">{formatCurrency(totalOutstandingSum)}</span>
            </Badge>
          </div>
        </div>

        {/* Controls Bar: Search & Sort */}
        <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by customer name or mobile..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs bg-slate-50/70 border-slate-200 rounded-xl focus:bg-white transition-all w-full"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs font-medium text-slate-500 flex items-center gap-1 shrink-0">
              <ArrowUpDown className="h-3.5 w-3.5" /> Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="h-9 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="due_high">Highest Due Amount</option>
              <option value="due_old">Oldest Due Date</option>
              <option value="name">Customer Name</option>
            </select>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {paginatedItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <div className="h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <Check className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-800">No Pending Dues Found</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              {searchQuery
                ? "No customer matches your search criteria."
                : "All customer accounts are clear with zero outstanding balances."}
            </p>
          </div>
        ) : (
          <>
            {/* 1. Mobile Card List View (Visible on small screens) */}
            <div className="block md:hidden divide-y divide-slate-100">
              {paginatedItems.map((item) => {
                const risk = getRiskIndicator(item.due_amount);

                return (
                  <div key={item.customer_id} className="p-4 space-y-3 hover:bg-slate-50/50 transition-colors">
                    {/* Header: Avatar, Name, Risk */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs uppercase shrink-0">
                          {item.customer_name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-sm">
                              {item.customer_name}
                            </span>
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${risk.badgeClass}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${risk.dotClass}`} />
                              {risk.label}
                            </span>
                          </div>
                          {item.oldest_due_date && (
                            <p className="text-[10px] text-slate-400 font-normal mt-0.5">
                              Oldest due: {formatToLocaleDateString(item.oldest_due_date)} ({item.invoice_count} invoice{item.invoice_count > 1 ? "s" : ""})
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Details Box */}
                    <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50/80 rounded-xl border border-slate-100 text-xs">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Mobile Contact</span>
                        <span className="font-mono font-semibold text-slate-700">
                          {item.mobile_number || "N/A"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Due Balance</span>
                        <span className="font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/50 inline-block">
                          {formatCurrency(item.due_amount)}
                        </span>
                      </div>
                    </div>

                    {/* Send Reminder Action Button */}
                    <Button
                      size="sm"
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold h-9 rounded-xl gap-2 shadow-xs text-xs cursor-pointer"
                      onClick={() => handleOpenReminderModal(item)}
                    >
                      <Send className="h-4 w-4" />
                      Send Reminder
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* 2. Desktop Data Table View (Visible on tablet & desktop) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Customer Name</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Due Amount</th>
                    <th className="py-3 px-4">Total Amount</th>
                    <th className="py-3 px-4 text-right">Reminder Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedItems.map((item) => {
                    const risk = getRiskIndicator(item.due_amount);

                    return (
                      <tr key={item.customer_id} className="hover:bg-slate-50/60 transition-colors group">
                        {/* Customer Name + Risk Badge */}
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-700 font-bold text-xs uppercase shrink-0">
                              {item.customer_name.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900 group-hover:text-primary transition-colors">
                                  {item.customer_name}
                                </span>
                                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${risk.badgeClass}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${risk.dotClass}`} />
                                  {risk.label}
                                </span>
                              </div>
                              {item.oldest_due_date && (
                                <span className="text-[10px] text-slate-400 font-normal">
                                  Oldest due: {formatToLocaleDateString(item.oldest_due_date)} ({item.invoice_count} invoice{item.invoice_count > 1 ? "s" : ""})
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Mobile Number */}
                        <td className="py-3.5 px-4 font-medium text-slate-600">
                          {item.mobile_number ? (
                            <span className="font-mono">{item.mobile_number}</span>
                          ) : (
                            <span className="text-slate-400 italic">Not provided</span>
                          )}
                        </td>

                        {/* Due Amount */}
                        <td className="py-3.5 px-4 font-bold text-amber-700">
                          <span className="bg-amber-50 px-2 py-1 rounded-lg border border-amber-200/60">
                            {formatCurrency(item.due_amount)}
                          </span>
                        </td>

                        {/* Total Amount */}
                        <td className="py-3.5 px-4 font-medium text-slate-600">
                          {formatCurrency(item.total_amount)}
                        </td>

                        {/* Reminder Action */}
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold h-8 px-3 rounded-xl gap-1.5 shadow-xs text-xs cursor-pointer"
                            onClick={() => handleOpenReminderModal(item)}
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send Reminder
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination Bar */}
        {filteredAndSortedItems.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-slate-50/60 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold focus:outline-none cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
              </select>
              <span className="ml-2 font-medium">
                Showing {Math.min((currentPage - 1) * pageSize + 1, filteredAndSortedItems.length)} -{" "}
                {Math.min(currentPage * pageSize, filteredAndSortedItems.length)} of{" "}
                {filteredAndSortedItems.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 rounded-xl bg-white cursor-pointer"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((prev) => prev - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="px-2 font-bold text-slate-700">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 rounded-xl bg-white cursor-pointer"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((prev) => prev + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>

      {/* Send Payment Reminder Interactive Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-5 md:p-6 shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 font-bold shrink-0">
                  <Send className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base md:text-lg">Send Payment Reminder</h3>
                  <p className="text-xs text-muted-foreground">{selectedCustomer.customer_name}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer shrink-0"
                onClick={() => setSelectedCustomer(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto py-3 space-y-3.5 pr-1">
              {/* Badges Summary */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200/80">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Due Balance</span>
                  <p className="text-sm md:text-base font-extrabold text-amber-700">
                    {formatCurrency(selectedCustomer.due_amount)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Invoice</span>
                  <p className="text-sm md:text-base font-bold text-slate-700">
                    {formatCurrency(selectedCustomer.total_amount)}
                  </p>
                </div>
              </div>

              {/* Action Buttons Section - PROMINENT & VISIBLE IMMEDIATELY */}
              <div className="space-y-2 p-3 rounded-2xl bg-indigo-50/60 border border-indigo-100">
                <p className="text-[10px] uppercase font-bold text-indigo-900 tracking-wider">
                  Select Delivery Method
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* WhatsApp */}
                  <Button
                    type="button"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    onClick={handleWhatsAppAction}
                  >
                    <Send className="h-4 w-4" />
                    WhatsApp
                  </Button>

                  {/* ChatCRM Internal Chat */}
                  <Button
                    type="button"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    onClick={handleChatAction}
                  >
                    <MessageSquare className="h-4 w-4" />
                    Internal Chat
                  </Button>

                  {/* Call Customer */}
                  <Button
                    type="button"
                    variant="outline"
                    className="border-slate-300 bg-white text-slate-800 hover:bg-slate-50 font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    onClick={handleCallAction}
                  >
                    {copiedMobile ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-600" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Phone className="h-4 w-4 text-slate-600" />
                        Call / Copy
                      </>
                    )}
                  </Button>
                </div>
                {copiedMobile && (
                  <p className="text-[11px] text-emerald-700 text-center font-medium animate-fade-in pt-1">
                    Phone number copied! (You can also dial <a href={`tel:${selectedCustomer.mobile_number}`} className="underline font-bold">tel:{selectedCustomer.mobile_number}</a>)
                  </p>
                )}
              </div>

              {/* Reminder Message Editor */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Reminder Message (Editable)</span>
                  <span className="text-[10px] text-muted-foreground font-normal">Pre-filled template</span>
                </label>
                <textarea
                  rows={3}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 p-2.5 text-slate-800 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              {/* Mobile number snippet */}
              <div className="flex items-center justify-between px-1 text-xs text-slate-600 pt-1">
                <span className="font-medium">Registered Contact:</span>
                <span className="font-mono font-bold text-slate-800">
                  {selectedCustomer.mobile_number || "Not provided"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
