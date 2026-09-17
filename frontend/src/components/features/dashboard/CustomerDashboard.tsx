"use client";

import { useState } from "react";
import { CaretRight, Chats, Download, FileText, MagnifyingGlass, ShoppingCart } from "@/components/hero-icons";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import DuePaymentRemindersMatrix, { DueReminderItem } from "@/components/features/dashboard/DuePaymentRemindersMatrix";
import type { Conversation, Quotation, Order, Invoice } from "@/types";

type CustomerDashboardProps = {
  conversations: Conversation[];
  onSelectConversation: (id: number) => void;
  quotations: Quotation[];
  orders: Order[];
  invoices: Invoice[];
  dueReminders?: DueReminderItem[];
  formatCurrency: (value: number, fromCurrency?: string) => string;
  formatStatusLabel: (value: string) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  invoiceDownloadUrl: (invoiceNumber: string) => string;
  shareInvoice: (invoiceNumber: string) => void;
  setSelectedTab: (tab: string) => void;
  onSearch: (text: string) => void;
  onOpenChatReminder?: (customer: DueReminderItem, reminderMessage: string) => void;
};

export default function CustomerDashboard({
  conversations,
  onSelectConversation,
  quotations,
  orders,
  invoices,
  dueReminders = [],
  formatCurrency,
  formatStatusLabel,
  statusTone,
  invoiceDownloadUrl,
  shareInvoice,
  setSelectedTab,
  onSearch,
  onOpenChatReminder = () => {},
}: CustomerDashboardProps) {
  const [purchaseTab, setPurchaseTab] = useState<"quotations" | "orders" | "invoices">("quotations");
  const [searchText, setSearchText] = useState("");
  const [showOverview, setShowOverview] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchText.trim()) {
      onSearch(searchText.trim());
      setSelectedTab("search");
    }
  };

  return (
    <div className="space-y-5 rise-in">
      {/* 1. Global MagnifyingGlass */}
      <form onSubmit={handleSearchSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <MagnifyingGlass className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-muted-foreground z-10 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search items, invoices, order numbers..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="!pl-11"
          />
        </div>
        <button type="submit" className="border-none rounded-[var(--radius-ctrl)] py-[0.6rem] px-5 sm:px-6 text-on-primary bg-primary cursor-pointer font-bold transition-[background-color,box-shadow] hover:bg-primary-hover hover:shadow-md shrink-0">
          MagnifyingGlass
        </button>
      </form>

      {!showOverview ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* 2. Recent Chats Sidebar */}
          <Card className="border-border/40 lg:col-span-2 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2 text-primary">
                <Chats className="h-5 w-5" />
                <CardTitle className="text-lg">Recent Chats</CardTitle>
              </div>
              <CardDescription>Connect instantly with your business relations.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {conversations.slice(0, 5).map((chat) => (
                <div
                  key={chat.conversation_id}
                  onClick={() => {
                    onSelectConversation(chat.conversation_id);
                    setSelectedTab("chat");
                  }}
                  className="flex items-center justify-between p-3.5 rounded-[14px] border border-border hover:border-primary/20 hover:bg-primary/[0.09] cursor-pointer transition-all duration-200"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-sm text-foreground">
                      {chat.peer_business_name || chat.peer_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate max-w-[160px]">
                      {chat.peer_email}
                    </p>
                  </div>
                  <CaretRight className="h-4 w-4 text-muted-foreground" />
                </div>
              ))}
              {!conversations.length && (
                <div className="flex flex-col items-center gap-2 py-8 text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Chats className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">No active conversations</p>
                  <p className="text-xs text-muted-foreground">Chats with businesses will appear here.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. Purchase Overview Redirect Button Card */}
          <Card className="border-border/40 lg:col-span-1 shadow-sm flex flex-col justify-between p-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-primary">
                <FileText className="h-6 w-6" />
                <h3 className="text-lg font-bold">Record Vault</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Access and track your transactions history, custom proposals, purchase orders, and payment invoices in one secure space.
              </p>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                <div className="bg-primary/[0.09] p-2.5 rounded-[10px]">
                  <p className="font-bold text-primary text-base">{quotations.length}</p>
                  <p className="text-xs text-muted-foreground">Quotes</p>
                </div>
                <div className="bg-success/[0.12] p-2.5 rounded-[10px]">
                  <p className="font-bold text-success text-base">{orders.length}</p>
                  <p className="text-xs text-muted-foreground">Orders</p>
                </div>
                <div className="bg-warning/[0.12] p-2.5 rounded-[10px]">
                  <p className="font-bold text-warning text-base">{invoices.length}</p>
                  <p className="text-xs text-muted-foreground">Invoices</p>
                </div>
              </div>
            </div>
            <Button
              className="w-full h-12 text-sm font-semibold mt-6"
              onClick={() => setShowOverview(true)}
            >
              Purchase Overview
            </Button>
          </Card>
        </div>
      ) : (
        <div className="space-y-4 animate-slide-up">
          <div className="flex justify-between items-center bg-card p-3 rounded-[14px] border border-border shadow-sm">
            <span className="text-xs text-muted-foreground">Purchase Vault Navigation</span>
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-9 font-semibold"
              onClick={() => setShowOverview(false)}
            >
              ← Back to Chat
            </Button>
          </div>

          {/* 3. Purchase Overview Tabs */}
          <Card className="border-border/40 shadow-sm">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-primary">
                  <ShoppingCart className="h-5 w-5" />
                  <CardTitle className="text-lg">Purchase Overview</CardTitle>
                </div>
                <div className="flex bg-surface-2 rounded-[var(--radius-ctrl)] p-[3px]">
                  <button
                    type="button"
                    className={cn("px-3 py-1.5 text-[12.5px] font-bold rounded-[8px] transition-colors cursor-pointer", purchaseTab === "quotations" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")}
                    onClick={() => setPurchaseTab("quotations")}
                  >
                    Quotations
                  </button>
                  <button
                    type="button"
                    className={cn("px-3 py-1.5 text-[12.5px] font-bold rounded-[8px] transition-colors cursor-pointer", purchaseTab === "orders" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")}
                    onClick={() => setPurchaseTab("orders")}
                  >
                    Orders
                  </button>
                  <button
                    type="button"
                    className={cn("px-3 py-1.5 text-[12.5px] font-bold rounded-[8px] transition-colors cursor-pointer", purchaseTab === "invoices" ? "bg-surface shadow-sm text-text" : "text-muted hover:text-text")}
                    onClick={() => setPurchaseTab("invoices")}
                  >
                    Invoices
                  </button>
                </div>
              </div>
              <CardDescription>Track all quotations, invoices, and active orders.</CardDescription>
            </CardHeader>
            <CardContent className="pt-4 max-h-[420px] overflow-y-auto pr-1">
              
              {/* Tab contents */}
              {purchaseTab === "quotations" && (
                <div className="space-y-2">
                  {quotations.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between p-3.5 rounded-[14px] border border-border bg-card hover:shadow-sm transition-all"
                    >
                      <div>
                        <p className="font-semibold text-sm text-foreground">{q.quotation_number}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Expires: {q.validity_date}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="font-semibold text-sm text-foreground tabular-nums">
                          {formatCurrency(q.total_value, q.currency)}
                        </p>
                        <Badge variant={statusTone(q.status)}>
                          {formatStatusLabel(q.status)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {!quotations.length && (
                    <div className="flex flex-col items-center gap-2 py-12 text-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <FileText className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">No quotations</p>
                      <p className="text-xs text-muted-foreground">Quotes shared with you will show up here.</p>
                    </div>
                  )}
                </div>
              )}

              {purchaseTab === "orders" && (
                <div className="space-y-2">
                  {orders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between p-3.5 rounded-[14px] border border-border bg-card hover:shadow-sm transition-all"
                    >
                      <div>
                        <p className="font-semibold text-sm text-foreground">{o.order_id}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Tracking: <span className="font-mono bg-muted px-1 py-0.5 rounded-[10px] text-xs">{o.tracking_number}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <p className="font-semibold text-sm text-foreground tabular-nums">
                          {formatCurrency(o.total_amount, o.currency)}
                        </p>
                        <Badge variant={statusTone(o.status)}>
                          {formatStatusLabel(o.status)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {!orders.length && (
                    <div className="flex flex-col items-center gap-2 py-12 text-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <ShoppingCart className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">No orders</p>
                      <p className="text-xs text-muted-foreground">Confirmed orders will appear here.</p>
                    </div>
                  )}
                </div>
              )}

              {purchaseTab === "invoices" && (
                <div className="space-y-2">
                  {invoices.map((i) => (
                    <div
                      key={i.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[14px] border border-border bg-card hover:shadow-sm transition-all"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-sm text-foreground">{i.invoice_number}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          Status: <Badge className="text-xs px-1 py-0" variant={statusTone(i.payment_status)}>{i.payment_status}</Badge>
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="font-semibold text-sm text-foreground tabular-nums">
                            {formatCurrency(i.grand_total, i.currency)}
                          </p>
                          {i.balance_due > 0 && (
                            <p className="text-xs text-destructive font-semibold mt-0.5">
                              Due: {formatCurrency(i.balance_due, i.currency)}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={invoiceDownloadUrl(i.invoice_number)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center text-xs font-semibold h-9 px-3 rounded-[10px] border border-border hover:bg-muted cursor-pointer"
                          >
                            PDF
                          </a>
                          <button
                            onClick={() => shareInvoice(i.invoice_number)}
                            className="inline-flex items-center justify-center text-xs font-semibold h-9 px-3 rounded-[10px] border border-border hover:bg-muted cursor-pointer"
                          >
                            Share
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {!invoices.length && (
                    <div className="flex flex-col items-center gap-2 py-12 text-center">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <FileText className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">No invoices</p>
                      <p className="text-xs text-muted-foreground">Payment invoices will appear here.</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Due Payment Reminders Matrix Section */}
      <DuePaymentRemindersMatrix
        dueReminders={dueReminders}
        formatCurrency={formatCurrency}
        onOpenChatReminder={onOpenChatReminder}
      />
    </div>
  );
}
