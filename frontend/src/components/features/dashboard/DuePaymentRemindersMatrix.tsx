"use client";

import React, { useState, useMemo } from "react";
import {
  PaperPlaneTilt,
  CheckCircle,
  CaretLeft,
  CaretRight,
} from "@/components/hero-icons";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatToLocaleDateString } from "@/utils/timezone";
import { cn } from "@/lib/utils";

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
  formatCurrency: (val: number, fromCurrency?: string) => string;
  onOpenChatReminder: (customer: DueReminderItem, reminderMessage: string) => void;
}

const AVATAR_COLORS = ["#D9806E", "#7BA7FF", "#B488D9", "#8AC6A8", "#3BC690", "#E2A23B"];

function getAvatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function getInitials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
}

function getDaysText(dueAmount: number) {
  if (dueAmount > 20000) return "19d overdue";
  if (dueAmount > 5000) return "4d outstanding";
  if (dueAmount > 1000) return "Due tomorrow";
  return "Due in 2 days";
}

function getChipVariant(dueAmount: number): "danger" | "warning" | "accent" {
  if (dueAmount > 20000) return "danger";
  if (dueAmount > 5000) return "warning";
  if (dueAmount > 1000) return "warning";
  return "accent";
}

export default function DuePaymentRemindersMatrix({
  dueReminders,
  formatCurrency,
  onOpenChatReminder,
}: DuePaymentRemindersMatrixProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"due_high" | "due_old" | "name">("due_high");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(4);
  const [selectedCustomer, setSelectedCustomer] = useState<DueReminderItem | null>(null);
  const [customMessage, setCustomMessage] = useState("");
  const [showSentNote, setShowSentNote] = useState(false);
  const [copiedMobile, setCopiedMobile] = useState(false);

  const getReminderMessage = (item: DueReminderItem) => {
    const formattedDue = formatCurrency(item.due_amount, "INR");
    const formattedTotal = formatCurrency(item.total_amount, "INR");
    return `Hello ${item.customer_name}, this is a friendly reminder that your outstanding balance is ${formattedDue} out of a total invoice amount of ${formattedTotal}. Kindly make the payment at your earliest convenience. Thank you!`;
  };

  const handleOpenReminderModal = (item: DueReminderItem) => {
    setSelectedCustomer(item);
    setCustomMessage(getReminderMessage(item));
    setCopiedMobile(false);
  };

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
      if (sortBy === "due_high") return b.due_amount - a.due_amount;
      if (sortBy === "due_old") {
        const dateA = a.oldest_due_date ? new Date(a.oldest_due_date).getTime() : 0;
        const dateB = b.oldest_due_date ? new Date(b.oldest_due_date).getTime() : 0;
        return dateA - dateB;
      }
      return a.customer_name.localeCompare(b.customer_name);
    });
    return items;
  }, [dueReminders, searchQuery, sortBy]);

  const totalPages = Math.ceil(filteredAndSortedItems.length / pageSize) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedItems.slice(start, start + pageSize);
  }, [filteredAndSortedItems, currentPage, pageSize]);

  const handleWhatsAppAction = () => {
    if (!selectedCustomer) return;
    const cleanMobile = selectedCustomer.mobile_number.replace(/\D/g, "");
    const msg = customMessage || getReminderMessage(selectedCustomer);
    const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(cleanMobile || selectedCustomer.mobile_number)}&text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
    setSelectedCustomer(null);
    setShowSentNote(true);
  };

  const handleChatAction = () => {
    if (!selectedCustomer) return;
    const msg = customMessage || getReminderMessage(selectedCustomer);
    onOpenChatReminder(selectedCustomer, msg);
    setSelectedCustomer(null);
    setShowSentNote(true);
  };

  const handleCallAction = () => {
    if (!selectedCustomer) return;
    const isMobile =
      typeof window !== "undefined" &&
      (/Mobi|Android|iPhone/i.test(navigator.userAgent) || window.innerWidth <= 768);
    if (isMobile) {
      window.location.href = `tel:${selectedCustomer.mobile_number}`;
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(selectedCustomer.mobile_number);
      setCopiedMobile(true);
      setTimeout(() => setCopiedMobile(false), 2500);
    }
  };

  const handleRemindAll = () => {
    if (filteredAndSortedItems.length > 0) {
      handleOpenReminderModal(filteredAndSortedItems[0]);
    }
  };

  return (
    <div className="bg-surface border border-border rounded-[var(--radius-card)] shadow-sm p-0">
      <div className="h-[60px] px-6 shrink-0 flex justify-between items-center">
        <div className="font-[family-name:var(--font-head)] font-extrabold text-[15px]">Payment reminders</div>
        <Button variant="ghost" size="sm" className="flex items-center gap-1" onClick={handleRemindAll}>
          <PaperPlaneTilt weight="bold" size={13} />
          Remind all
        </Button>
      </div>

      {paginatedItems.length === 0 ? (
        <div className="py-[34px] px-6 text-center text-faint text-xs font-semibold">
          {searchQuery ? "No customers match your search." : "All accounts are clear."}
        </div>
      ) : (
        paginatedItems.map((item) => {
          const initials = getInitials(item.customer_name);
          const color = getAvatarColor(item.customer_name);
          const chipVariant = getChipVariant(item.due_amount);
          const daysText = getDaysText(item.due_amount);

          return (
            <div key={item.customer_id} className="flex gap-3 py-[13px] px-6 border-t border-border items-center">
              <span className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0" style={{ background: color }}>{initials}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <b className="text-[13px]">{item.customer_name}</b>
                  <span className="mono text-faint text-[11px]">{item.oldest_due_date ? formatToLocaleDateString(item.oldest_due_date) : ""}</span>
                </div>
                <div className="flex items-center gap-2 mt-[3px]">
                  <span className="font-bold text-[13px]">{formatCurrency(item.due_amount, "INR")}</span>
                  <Badge variant={chipVariant}>{daysText}</Badge>
                </div>
              </div>
              <Button variant="default" size="sm" className="ml-auto shrink-0 flex items-center gap-1" onClick={() => handleOpenReminderModal(item)}>
                <PaperPlaneTilt weight="bold" size={13} />
                Remind
              </Button>
            </div>
          );
        })
      )}

      {showSentNote && (
        <div className="flex items-start gap-2.5 mx-6 mt-2.5 p-3 rounded-xl bg-success-soft text-text-2 text-xs leading-[1.5]">
          <CheckCircle weight="fill" size={14} className="text-success shrink-0" />
          <span>Reminders sent — open the live chat to continue the conversation.</span>
        </div>
      )}

      {filteredAndSortedItems.length > pageSize && (
        <div className="flex justify-center items-center gap-2 pt-2.5 px-6 pb-0 text-xs text-muted">
          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            <CaretLeft weight="bold" size={14} />
          </Button>
          <span className="font-bold">{currentPage} / {totalPages}</span>
          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            <CaretRight weight="bold" size={14} />
          </Button>
        </div>
      )}

      {selectedCustomer && (
        <Dialog open onOpenChange={(open) => { if (!open) setSelectedCustomer(null); }}>
          <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh]">
            <DialogHeader>
              <DialogTitle>Send Payment Reminder</DialogTitle>
            </DialogHeader>
          <p className="-mt-2 text-xs text-muted">{selectedCustomer.customer_name}</p>

            <div className="flex-1 overflow-y-auto flex flex-col gap-3.5">
              <div className="grid grid-cols-2 gap-3 p-3 bg-bg rounded-[14px] border border-border">
              <div>
                <span className="text-[11px] font-extrabold uppercase text-muted">Due Balance</span>
                <p className="text-[15px] font-extrabold text-warning mt-0.5">{formatCurrency(selectedCustomer.due_amount, "INR")}</p>
              </div>
              <div>
                <span className="text-[11px] font-extrabold uppercase text-muted">Total Invoice</span>
                <p className="text-[15px] font-bold text-text mt-0.5">{formatCurrency(selectedCustomer.total_amount, "INR")}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" size="sm" className="flex items-center justify-center gap-1 h-9" onClick={handleWhatsAppAction}>
                WhatsApp
              </Button>
              <Button variant="default" size="sm" className="flex items-center justify-center gap-1 h-9" onClick={handleChatAction}>
                Internal Chat
              </Button>
              <Button variant="outline" size="sm" className="flex items-center justify-center gap-1 h-9" onClick={handleCallAction}>
                {copiedMobile ? "Copied!" : "Call / Copy"}
              </Button>
            </div>

            <div>
              <label className="text-[13px] font-semibold text-muted flex justify-between mb-1.5">
                <span>Reminder Message</span>
                <span className="text-[11px] font-normal">Editable</span>
              </label>
              <textarea
                rows={3}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                className="w-full border border-border-strong bg-surface rounded-[var(--radius-ctrl)] py-2.5 px-3 text-text text-xs resize-y focus:outline-none focus:border-primary focus:shadow-[0_0_0_3px_var(--primary-soft)] placeholder:text-faint"
              />
            </div>

            <div className="flex justify-between text-xs text-muted pt-1">
              <span className="font-semibold">Contact:</span>
              <span className="font-[family-name:var(--font-mono)] font-bold text-text">
                {selectedCustomer.mobile_number || "N/A"}
              </span>
            </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
