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
} from "@/components/icons";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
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
        badgeClass: "bg-success/[0.12] text-success border-[hsl(var(--success)/0.25)]",
        dotClass: "bg-success",
      };
    } else if (dueAmount <= 20000) {
      return {
        label: "Medium Due",
        badgeClass: "bg-warning/[0.12] text-warning border-[hsl(var(--warning)/0.3)]",
        dotClass: "bg-warning",
      };
    } else {
      return {
        label: "High Due",
        badgeClass: "bg-destructive/[0.12] text-destructive border-[hsl(var(--destructive)/0.3)]",
        dotClass: "bg-destructive",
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
    <Card className="border-border/50 shadow-sm rounded-[14px] overflow-hidden">
      <CardHeader className="pb-4 border-b border-border">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning/[0.12] text-warning font-bold shrink-0">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-lg md:text-xl font-bold text-foreground">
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
            <Badge variant="outline" className="bg-muted text-foreground border-border px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 rounded-xl">
              <Users className="h-3.5 w-3.5 text-muted-foreground" />
              Pending Dues: <span className="font-bold text-foreground">{totalCustomersCount} Customers</span>
            </Badge>
            <Badge variant="outline" className="bg-warning/[0.12] text-warning border-[hsl(var(--warning)/0.3)] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 rounded-xl">
              <ShieldAlert className="h-3.5 w-3.5 text-warning" />
              Total Outstanding: <span className="font-bold text-warning">{formatCurrency(totalOutstandingSum)}</span>
            </Badge>
          </div>
        </div>

        {/* Controls Bar: Search & Sort */}
        <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by customer name or mobile..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-9 text-xs bg-muted/70 border-border rounded-xl focus:bg-card transition-all w-full"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 shrink-0">
              <ArrowUpDown className="h-3.5 w-3.5" /> Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as "due_high" | "due_old" | "name");
                setCurrentPage(1);
              }}
              className="h-9 rounded-xl border border-border bg-muted/70 px-3 text-xs font-semibold text-foreground focus:bg-card focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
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
            <div className="h-12 w-12 rounded-full bg-success/[0.12] text-success flex items-center justify-center mb-3">
              <Check className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-foreground">No Pending Dues Found</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              {searchQuery
                ? "No customer matches your search criteria."
                : "All customer accounts are clear with zero outstanding balances."}
            </p>
          </div>
        ) : (
          <>
            {/* 1. Mobile Card List View (Visible on small screens) */}
            <div className="block md:hidden divide-y divide-border">
              {paginatedItems.map((item) => {
                const risk = getRiskIndicator(item.due_amount);

                return (
                  <div key={item.customer_id} className="p-4 space-y-3 hover:bg-muted/50 transition-colors">
                    {/* Header: Avatar, Name, Risk */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/[0.09] text-primary font-bold text-xs uppercase shrink-0">
                          {item.customer_name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-foreground text-sm">
                              {item.customer_name}
                            </span>
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${risk.badgeClass}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${risk.dotClass}`} />
                              {risk.label}
                            </span>
                          </div>
                          {item.oldest_due_date && (
                            <p className="text-xs text-muted-foreground font-normal mt-0.5">
                              Oldest due: {formatToLocaleDateString(item.oldest_due_date)} ({item.invoice_count} invoice{item.invoice_count > 1 ? "s" : ""})
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Details Box */}
                    <div className="grid grid-cols-2 gap-2 p-2.5 bg-muted/80 rounded-xl border border-border text-xs">
                      <div>
                        <span className="text-xs uppercase font-bold text-muted-foreground block">Mobile Contact</span>
                        <span className="font-mono font-semibold text-foreground">
                          {item.mobile_number || "N/A"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs uppercase font-bold text-muted-foreground block">Due Balance</span>
                        <span className="font-bold text-warning bg-warning/[0.12] px-1.5 py-0.5 rounded border border-[hsl(var(--warning)/0.25)] inline-block">
                          {formatCurrency(item.due_amount)}
                        </span>
                      </div>
                    </div>

                    {/* Send Reminder Action Button */}
                    <Button
                      size="sm"
                      className="w-full bg-primary hover:bg-primary/[0.9] text-white font-bold h-9 rounded-xl gap-2 shadow-xs text-xs cursor-pointer"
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
                <thead className="bg-muted/80 border-b border-border text-muted-foreground uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Customer Name</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Due Amount</th>
                    <th className="py-3 px-4">Total Amount</th>
                    <th className="py-3 px-4 text-right">Reminder Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedItems.map((item) => {
                    const risk = getRiskIndicator(item.due_amount);

                    return (
                      <tr key={item.customer_id} className="hover:bg-muted/60 transition-colors group">
                        {/* Customer Name + Risk Badge */}
                        <td className="py-3.5 px-4 font-semibold text-foreground text-[13.5px]">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/[0.09] text-primary font-bold text-xs uppercase shrink-0">
                              {item.customer_name.charAt(0)}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-foreground group-hover:text-primary transition-colors">
                                  {item.customer_name}
                                </span>
                                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${risk.badgeClass}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${risk.dotClass}`} />
                                  {risk.label}
                                </span>
                              </div>
                              {item.oldest_due_date && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  Oldest due: {formatToLocaleDateString(item.oldest_due_date)} ({item.invoice_count} invoice{item.invoice_count > 1 ? "s" : ""})
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Mobile Number */}
                        <td className="py-3.5 px-4 font-medium text-muted-foreground text-[13.5px]">
                          {item.mobile_number ? (
                            <span className="font-mono">{item.mobile_number}</span>
                          ) : (
                            <span className="text-muted-foreground italic">Not provided</span>
                          )}
                        </td>

                        {/* Due Amount */}
                        <td className="py-3.5 px-4 font-bold text-warning text-[13.5px] tabular-nums">
                          <span className="bg-warning/[0.12] px-2 py-1 rounded-lg border border-[hsl(var(--warning)/0.25)]">
                            {formatCurrency(item.due_amount)}
                          </span>
                        </td>

                        {/* Total Amount */}
                        <td className="py-3.5 px-4 font-medium text-muted-foreground text-[13.5px] tabular-nums">
                          {formatCurrency(item.total_amount)}
                        </td>

                        {/* Reminder Action */}
                        <td className="py-3.5 px-4 text-right text-[13.5px]">
                          <Button
                            size="sm"
                            className="bg-primary hover:bg-primary/[0.9] text-white font-semibold h-9 px-3 rounded-xl gap-1.5 shadow-xs text-xs cursor-pointer"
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 bg-muted/60 border-t border-border text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 rounded-lg border border-border bg-card px-2 text-xs font-semibold focus:outline-none cursor-pointer"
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
                className="h-9 px-2.5 rounded-xl bg-card cursor-pointer"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((prev) => prev - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="px-2 font-bold text-foreground">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-9 px-2.5 rounded-xl bg-card cursor-pointer"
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
        <Modal
          open
          onClose={() => setSelectedCustomer(null)}
          title="Send Payment Reminder"
          className="max-w-lg flex flex-col max-h-[90vh]"
        >
          <p className="-mt-3 mb-3 text-xs text-muted-foreground">{selectedCustomer.customer_name}</p>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
              {/* Badges Summary */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-muted rounded-[14px] border border-border">
                <div>
                  <span className="text-xs uppercase font-bold text-muted-foreground">Due Balance</span>
                  <p className="text-sm md:text-base font-extrabold text-warning">
                    {formatCurrency(selectedCustomer.due_amount)}
                  </p>
                </div>
                <div>
                  <span className="text-xs uppercase font-bold text-muted-foreground">Total Invoice</span>
                  <p className="text-sm md:text-base font-bold text-foreground">
                    {formatCurrency(selectedCustomer.total_amount)}
                  </p>
                </div>
              </div>

              {/* Action Buttons Section - PROMINENT & VISIBLE IMMEDIATELY */}
              <div className="space-y-2 p-3 rounded-[14px] bg-primary/[0.09] border border-primary/20">
                <p className="text-xs uppercase font-bold text-primary tracking-wider">
                  Select Delivery Method
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* WhatsApp */}
                  <Button
                    type="button"
                    className="bg-accent hover:bg-accent/[0.9] text-white font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    onClick={handleWhatsAppAction}
                  >
                    <Send className="h-4 w-4" />
                    WhatsApp
                  </Button>

                  {/* ChatCRM Internal Chat */}
                  <Button
                    type="button"
                    className="bg-primary hover:bg-primary/[0.9] text-white font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    onClick={handleChatAction}
                  >
                    <MessageSquare className="h-4 w-4" />
                    Internal Chat
                  </Button>

                  {/* Call Customer */}
                  <Button
                    type="button"
                    variant="outline"
                    className="border-border bg-card text-foreground hover:bg-muted font-bold text-xs h-10 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                    onClick={handleCallAction}
                  >
                    {copiedMobile ? (
                      <>
                        <Check className="h-4 w-4 text-success" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        Call / Copy
                      </>
                    )}
                  </Button>
                </div>
                {copiedMobile && (
                  <p className="text-xs text-success text-center font-medium animate-fade-in pt-1">
                    Phone number copied! (You can also dial <a href={`tel:${selectedCustomer.mobile_number}`} className="underline font-bold">tel:{selectedCustomer.mobile_number}</a>)
                  </p>
                )}
              </div>

              {/* Reminder Message Editor */}
              <div className="space-y-1.5">
                <label className="text-[13px] font-semibold text-muted-foreground flex items-center justify-between">
                  <span>Reminder Message (Editable)</span>
                  <span className="text-xs text-muted-foreground font-normal">Pre-filled template</span>
                </label>
                <textarea
                  rows={3}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="w-full text-xs rounded-xl border border-border p-2.5 text-foreground bg-muted/50 focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              {/* Mobile number snippet */}
              <div className="flex items-center justify-between px-1 text-xs text-muted-foreground pt-1">
                <span className="font-medium">Registered Contact:</span>
                <span className="font-mono font-bold text-foreground">
                  {selectedCustomer.mobile_number || "Not provided"}
                </span>
              </div>
            </div>
        </Modal>
      )}
    </Card>
  );
}
