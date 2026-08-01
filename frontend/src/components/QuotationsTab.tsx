"use client";

import React from "react";
import { Trash2, Pencil, FileText, Plus, Minus, Mail, Link, CircleDollarSign, CheckCircle2, TrendingUp, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardContent, CardTitle } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";
import { toast } from "sonner";

interface QuotationsTabProps {
  role: string;
  quotationFilter: string;
  setQuotationFilter: (val: string) => void;
  quoteCustomerQuery: string;
  setQuoteCustomerQuery: (val: string) => void;
  searchQuotationCustomers: () => void;
  selectedQuoteCustomer: any;
  setSelectedQuoteCustomer: (val: any) => void;
  quoteCustomerResults: any[];
  setQuoteCustomerResults: (val: any[]) => void;
  quoteDiscount: number;
  setQuoteDiscount: (val: number) => void;
  quoteShipping: number;
  setQuoteShipping: (val: number) => void;
  quoteValidity: string;
  setQuoteValidity: (val: string) => void;
  quoteLines: any[];
  setQuoteLines: React.Dispatch<React.SetStateAction<any[]>>;
  activeProducts: any[];
  formatCurrency: (value: number) => string;
  updateLine: (index: number, patch: any, setter: any) => void;
  removeLine: (index: number, setter: any) => void;
  addLine: (setter: any) => void;
  saveQuotation: (e: React.FormEvent) => void;
  filteredQuotations: any[];
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  openedOfferPanel: number | null;
  setOpenedOfferPanel: (val: number | null) => void;
  loadOffers: (id: number) => void;
  offersByQuotation: Record<number, any[]>;
  currentUser: any;
  finalizeOffer: (qId: number, offId: number) => void;
  offerAmount: Record<number, number>;
  setOfferAmount: (val: Record<number, number>) => void;
  offerComment: Record<number, string>;
  setOfferComment: (val: Record<number, string>) => void;
  placeCounterOffer: (id: number) => void;
  deliveryAddressByQuotation: Record<number, string>;
  setDeliveryAddressByQuotation: (val: Record<number, string>) => void;
  confirmOrderFromQuotation: (id: number, addr: string) => void;
  quoteCreationMode?: "registered" | "external";
  setQuoteCreationMode?: (mode: "registered" | "external") => void;
  quoteExtName?: string;
  setQuoteExtName?: (name: string) => void;
  quoteExtMobile?: string;
  setQuoteExtMobile?: (mobile: string) => void;
  quotationDownloadUrl?: (qId: number) => string;
  shareQuotationViaEmail?: (qId: number, email: string) => Promise<void>;
}

export default function QuotationsTab({
  role,
  quotationFilter,
  setQuotationFilter,
  quoteCustomerQuery,
  setQuoteCustomerQuery,
  searchQuotationCustomers,
  selectedQuoteCustomer,
  setSelectedQuoteCustomer,
  quoteCustomerResults,
  setQuoteCustomerResults,
  quoteDiscount,
  setQuoteDiscount,
  quoteShipping,
  setQuoteShipping,
  quoteValidity,
  setQuoteValidity,
  quoteLines,
  setQuoteLines,
  activeProducts,
  formatCurrency,
  updateLine,
  removeLine,
  addLine,
  saveQuotation,
  filteredQuotations,
  statusTone,
  openedOfferPanel,
  setOpenedOfferPanel,
  loadOffers,
  offersByQuotation,
  currentUser,
  finalizeOffer,
  offerAmount,
  setOfferAmount,
  offerComment,
  setOfferComment,
  placeCounterOffer,
  deliveryAddressByQuotation,
  setDeliveryAddressByQuotation,
  confirmOrderFromQuotation,
  quoteCreationMode = "registered",
  setQuoteCreationMode,
  quoteExtName = "",
  setQuoteExtName,
  quoteExtMobile = "",
  setQuoteExtMobile,
  quotationDownloadUrl,
  shareQuotationViaEmail,
}: QuotationsTabProps) {
  const [emailInputOpen, setEmailInputOpen] = React.useState<Record<number, boolean>>({});
  const [shareEmail, setShareEmail] = React.useState<Record<number, string>>({});
  const [emailSending, setEmailSending] = React.useState<Record<number, boolean>>({});

  const copyShareableLink = (qId: number) => {
    if (quotationDownloadUrl) {
      navigator.clipboard.writeText(quotationDownloadUrl(qId));
      toast.success("Public shareable link copied to clipboard!");
    }
  };

  const handleShareEmailSubmit = async (qId: number) => {
    const email = shareEmail[qId]?.trim() || "";
    if (!email) {
      toast.error("Please enter a valid email address.");
      return;
    }
    setEmailSending((prev) => ({ ...prev, [qId]: true }));
    try {
      if (shareQuotationViaEmail) {
        await shareQuotationViaEmail(qId, email);
      }
      setEmailInputOpen((prev) => ({ ...prev, [qId]: false }));
    } catch (e) {
      // errors handled by parent
    } finally {
      setEmailSending((prev) => ({ ...prev, [qId]: false }));
    }
  };

  // Dashboard Calculations for Quotations
  const metrics = React.useMemo(() => {
    let totalCount = filteredQuotations.length;
    let totalValue = 0;
    let acceptedCount = 0;
    let acceptedValue = 0;
    let pendingCount = 0;

    let sent = 0;
    let viewed = 0;
    let accepted = 0;
    let rejected = 0;
    let counterOffer = 0;

    filteredQuotations.forEach((q) => {
      totalValue += q.total_value || 0;
      const status = (q.status || "").toLowerCase();

      if (status === "sent") sent += 1;
      else if (status === "viewed") viewed += 1;
      else if (status === "accepted") accepted += 1;
      else if (status === "rejected") rejected += 1;
      else if (status === "counter_offer" || status === "negotiating") counterOffer += 1;

      if (q.status === "accepted") {
        acceptedCount += 1;
        acceptedValue += q.total_value || 0;
      } else if (["sent", "viewed", "counter_offer", "negotiating"].includes(q.status)) {
        pendingCount += 1;
      }
    });

    return {
      totalCount,
      totalValue,
      acceptedCount,
      acceptedValue,
      pendingCount,
      statusCounts: {
        sent,
        viewed,
        accepted,
        rejected,
        counterOffer,
      }
    };
  }, [filteredQuotations]);

  return (
    <div className="space-y-4 business-friendly-tab">
      {/* Quotation Metrics Dashboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Value</p>
              <h3 className="text-base md:text-xl font-extrabold text-slate-900 leading-none">{formatCurrency(metrics.totalValue)}</h3>
            </div>
            <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600 group-hover:scale-110 transition-transform">
              <CircleDollarSign className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-indigo-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Quotes</p>
              <h3 className="text-base md:text-xl font-extrabold text-slate-900 leading-none">{metrics.totalCount}</h3>
            </div>
            <div className="p-2 bg-blue-50 rounded-xl text-blue-600 group-hover:scale-110 transition-transform">
              <Layers className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Accepted Value</p>
              <h3 className="text-base md:text-xl font-extrabold text-emerald-600 leading-none">{formatCurrency(metrics.acceptedValue)}</h3>
            </div>
            <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-emerald-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Quotes</p>
              <h3 className="text-base md:text-xl font-extrabold text-amber-600 leading-none">{metrics.pendingCount}</h3>
            </div>
            <div className="p-2 bg-amber-50 rounded-xl text-amber-600 group-hover:scale-110 transition-transform">
              <TrendingUp className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-amber-500" />
        </Card>
      </div>

      {/* Quotation Status Distribution Bar Chart */}
      <Card className="border-border/40 bg-white/50 backdrop-blur-md shadow-2xs overflow-hidden">
        <CardHeader className="py-3 px-4 border-b">
          <CardTitle className="text-xs md:text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-indigo-500" /> Status Distribution
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 md:p-6 flex flex-col md:flex-row items-center gap-6">
          <div className="w-full max-w-[450px]">
            {(() => {
              const counts = metrics.statusCounts;
              const categories = [
                { label: "Sent", val: counts.sent, color: "#6366F1", bg: "rgba(99, 102, 241, 0.15)" },
                { label: "Viewed", val: counts.viewed, color: "#3B82F6", bg: "rgba(59, 130, 246, 0.15)" },
                { label: "Accepted", val: counts.accepted, color: "#10B981", bg: "rgba(16, 185, 129, 0.15)" },
                { label: "Rejected", val: counts.rejected, color: "#EF4444", bg: "rgba(239, 68, 68, 0.15)" },
                { label: "Counter Offer", val: counts.counterOffer, color: "#F59E0B", bg: "rgba(245, 158, 11, 0.15)" },
              ];
              const maxVal = Math.max(...categories.map(c => c.val), 1);

              return (
                <svg className="w-full h-auto" viewBox="0 0 420 180" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Grid Lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
                    const y = 20 + (1 - ratio) * 120;
                    const val = Math.round(ratio * maxVal);
                    return (
                      <g key={i}>
                        <line x1="45" y1={y} x2="400" y2={y} stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
                        <text x="35" y={y + 4} fill="#94A3B8" fontSize="9" fontWeight="bold" textAnchor="end">{val}</text>
                      </g>
                    );
                  })}

                  {/* Bars */}
                  {categories.map((c, idx) => {
                    const barWidth = 32;
                    const x = 70 + idx * 70;
                    const barHeight = (c.val / maxVal) * 120;
                    const y = 140 - barHeight;

                    return (
                      <g key={idx} className="group cursor-pointer">
                        {/* Shadow/Hover Background */}
                        <rect x={x - 8} y="20" width={barWidth + 16} height="120" fill="transparent" className="group-hover:fill-slate-50/50 transition-colors" rx="8" />
                        
                        {/* Actual Bar with rounded top */}
                        <path
                          d={`M ${x} 140 L ${x} ${y + 4} Q ${x} ${y} ${x + 4} ${y} L ${x + barWidth - 4} ${y} Q ${x + barWidth} ${y} ${x + barWidth} ${y + 4} L ${x + barWidth} 140 Z`}
                          fill={c.color}
                          opacity="0.85"
                          className="group-hover:opacity-100 transition-opacity duration-300"
                        />

                        {/* Value text on top of bar */}
                        {c.val > 0 && (
                          <text x={x + barWidth / 2} y={y - 6} fill={c.color} fontSize="9" fontWeight="extrabold" textAnchor="middle" className="opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            {c.val}
                          </text>
                        )}

                        {/* X Axis Labels */}
                        <text x={x + barWidth / 2} y="160" fill="#64748B" fontSize="9" fontWeight="bold" textAnchor="middle">{c.label}</text>
                      </g>
                    );
                  })}
                  <line x1="45" y1="140" x2="400" y2="140" stroke="#CBD5E1" strokeWidth="1.5" />
                </svg>
              );
            })()}
          </div>

          {/* Side Legend/Detail panel */}
          <div className="flex-1 w-full space-y-3">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">Breakdown Summary</h4>
            <div className="grid grid-cols-2 gap-2.5">
              {(() => {
                const counts = metrics.statusCounts;
                return [
                  { label: "Sent", val: counts.sent, color: "bg-indigo-500" },
                  { label: "Viewed", val: counts.viewed, color: "bg-blue-500" },
                  { label: "Accepted", val: counts.accepted, color: "bg-emerald-500" },
                  { label: "Rejected", val: counts.rejected, color: "bg-rose-500" },
                  { label: "Negotiating", val: counts.counterOffer, color: "bg-amber-500" },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded-xl border border-slate-100 bg-slate-50/50">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                      <span className="text-slate-600 text-xs font-medium">{item.label}</span>
                    </div>
                    <span className="font-extrabold text-slate-800 text-xs">{item.val}</span>
                  </div>
                ));
              })()}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">Quotations</h2>
        <select
          className="soft-input max-w-[150px]"
          value={quotationFilter}
          onChange={(e) => setQuotationFilter(e.target.value)}
        >
          <option value="all">All</option>
          <option value="sent">Sent</option>
          <option value="viewed">Viewed</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="counter_offer">Counter Offer</option>
        </select>
      </div>

      {role === "business" && (
        <Card className="border-[#E8EAF5] bg-white">
          <CardHeader>
            <CardTitle>Create Quotation</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveQuotation} className="space-y-3">
              {/* Creation Mode Options */}
              <div className="flex flex-col sm:flex-row gap-2.5 pb-2 border-b">
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-[#4C5678]">
                  <input
                    type="radio"
                    checked={quoteCreationMode === "registered"}
                    onChange={() => setQuoteCreationMode?.("registered")}
                    className="text-primary focus:ring-primary h-3.5 w-3.5"
                  />
                  Registered ChatCRM User
                </label>
                <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-[#4C5678]">
                  <input
                    type="radio"
                    checked={quoteCreationMode === "external"}
                    onChange={() => setQuoteCreationMode?.("external")}
                    className="text-primary focus:ring-primary h-3.5 w-3.5"
                  />
                  External Customer (Send via WhatsApp)
                </label>
              </div>

              {quoteCreationMode === "registered" ? (
                <>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <label className="space-y-1 text-sm font-medium text-[#4C5678]">
                      Customer Username / Email Lookup
                      <Input
                        placeholder="Type user ID to search"
                        value={quoteCustomerQuery}
                        onChange={(e) => setQuoteCustomerQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && searchQuotationCustomers()}
                      />
                    </label>
                    <div className="flex items-end gap-1">
                      <Button type="button" onClick={searchQuotationCustomers}>Lookup</Button>
                      {selectedQuoteCustomer && (
                        <UiBadge variant="success" className="h-9 flex items-center">
                          Selected: {selectedQuoteCustomer.full_name}
                        </UiBadge>
                      )}
                    </div>
                  </div>

                  {quoteCustomerResults.length > 0 && (
                    <div className="p-2 border border-slate-100 rounded-lg max-h-24 overflow-y-auto space-y-1">
                      {quoteCustomerResults.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedQuoteCustomer(u);
                            setQuoteCustomerResults([]);
                          }}
                          className="w-full text-left p-1.5 hover:bg-slate-50 text-xs rounded"
                        >
                          {u.full_name} ({u.email})
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="space-y-1 text-sm font-medium text-[#4C5678]">
                    Customer Name *
                    <Input
                      placeholder="E.g. John Doe"
                      value={quoteExtName}
                      onChange={(e) => setQuoteExtName?.(e.target.value)}
                    />
                  </label>
                  <label className="space-y-1 text-sm font-medium text-[#4C5678]">
                    WhatsApp Number *
                    <Input
                      placeholder="E.g. +919876543210"
                      value={quoteExtMobile}
                      onChange={(e) => setQuoteExtMobile?.(e.target.value)}
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-600">Discount (INR)</label>
                  <Input type="number" value={quoteDiscount} onChange={(e) => setQuoteDiscount(Number(e.target.value))} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-600">Shipping (INR)</label>
                  <Input type="number" value={quoteShipping} onChange={(e) => setQuoteShipping(Number(e.target.value))} />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-600">Validity Date</label>
                  <Input type="date" value={quoteValidity} onChange={(e) => setQuoteValidity(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold">Lines</p>
                {quoteLines.map((line, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-2 border-b sm:border-b-0 pb-3 sm:pb-0">
                    <select
                      className="soft-input flex-1 w-full text-xs"
                      value={line.productId}
                      onChange={(e) => updateLine(idx, { productId: e.target.value }, setQuoteLines)}
                    >
                      <option value="">Select product</option>
                      {activeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} | {formatCurrency(p.unit_price)}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2 items-center justify-end shrink-0">
                      <div className="flex items-center border border-slate-200 rounded-lg h-9 bg-white shrink-0 overflow-hidden shadow-xs">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => updateLine(idx, { quantity: Math.max(1, (line.quantity || 1) - 1) }, setQuoteLines)}
                          className="h-full px-2.5 hover:bg-slate-100 text-slate-500 font-bold border-r border-slate-200 text-xs rounded-none"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <input
                          type="number"
                          className="w-12 text-center text-xs h-full focus:outline-hidden font-semibold border-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none bg-transparent"
                          value={line.quantity || 1}
                          onChange={(e) => updateLine(idx, { quantity: Math.max(1, Number(e.target.value) || 1) }, setQuoteLines)}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => updateLine(idx, { quantity: (line.quantity || 1) + 1 }, setQuoteLines)}
                          className="h-full px-2.5 hover:bg-slate-100 text-slate-500 font-bold border-l border-slate-200 text-xs rounded-none"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <Button type="button" variant="destructive" size="icon" className="h-9 w-9 shrink-0" onClick={() => removeLine(idx, setQuoteLines)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => addLine(setQuoteLines)}>Add Line</Button>
                  <Button type="submit" size="sm">Generate</Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {filteredQuotations.map((q) => (
          <Card key={q.id} className="border-border/40 shadow-xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b pb-2">
                <div>
                  <p className="font-bold text-sm text-foreground">{q.quotation_number}</p>
                  <p className="text-xs text-muted-foreground">Expires: {q.validity_date}</p>
                </div>
                <UiBadge variant={statusTone(q.status)}>{q.status}</UiBadge>
              </div>

              <div className="text-xs space-y-1">
                <p><strong>Customer:</strong> {q.customer_details?.name || `ID ${q.customer_id}`}</p>
                <p><strong>Business:</strong> {q.business_details?.name || `ID ${q.business_id}`}</p>
                <p><strong>Total Value:</strong> <span className="font-semibold text-primary">{formatCurrency(q.total_value)}</span></p>
              </div>

              {/* PDF & Counter Offer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => {
                    setOpenedOfferPanel(openedOfferPanel === q.id ? null : q.id);
                    if (openedOfferPanel !== q.id) loadOffers(q.id);
                  }}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {openedOfferPanel === q.id ? "Hide negotiation panel" : "View counter offers"}
                </button>

                <div className="flex items-center gap-1.5">
                  {quotationDownloadUrl && (
                    <>
                      <a
                        href={quotationDownloadUrl(q.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-slate-800"
                        title="Download PDF"
                      >
                        <FileText className="h-3.5 w-3.5" /> PDF
                      </a>
                      <button
                        type="button"
                        onClick={() => copyShareableLink(q.id)}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-slate-800 h-7.5 w-7.5"
                        title="Copy Shareable Link"
                      >
                        <Link className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEmailInputOpen((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
                      if (!shareEmail[q.id] && q.customer_details?.email) {
                        setShareEmail((prev) => ({ ...prev, [q.id]: q.customer_details.email }));
                      }
                    }}
                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer text-slate-800 h-7.5 w-7.5"
                    title="Share via Email"
                  >
                    <Mail className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Email Share Box */}
              {emailInputOpen[q.id] && (
                <div className="pt-2 border-t mt-2 space-y-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60 animate-slide-down">
                  <p className="text-[10px] font-bold text-slate-600">Share Quotation PDF via Email</p>
                  <div className="flex gap-2 items-center">
                    <Input
                      placeholder="Enter recipient email"
                      type="email"
                      className="text-xs flex-1 bg-white"
                      value={shareEmail[q.id] || ""}
                      onChange={(e) => setShareEmail({ ...shareEmail, [q.id]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      onClick={() => handleShareEmailSubmit(q.id)}
                      disabled={emailSending[q.id]}
                    >
                      {emailSending[q.id] ? "Sending..." : "Send"}
                    </Button>
                  </div>
                </div>
              )}

              {openedOfferPanel === q.id && (
                  <div className="space-y-2 mt-2 bg-slate-50 p-3 rounded-lg border">
                    {offersByQuotation[q.id]?.map((off) => (
                      <div key={off.id} className="flex justify-between items-center text-xs p-1.5 border-b border-slate-200">
                        <div>
                          <p><strong>{off.sender_name}</strong> ({off.sender_role})</p>
                          <p className="text-slate-500">{off.comment}</p>
                        </div>
                        <div className="flex gap-2 items-center">
                          <span className="font-semibold">{formatCurrency(off.proposed_amount)}</span>
                          {off.sender_id !== currentUser?.id && q.status !== "accepted" && q.status !== "converted_to_order" && (
                            <Button size="sm" onClick={() => finalizeOffer(q.id, off.id)}>Finalize</Button>
                          )}
                        </div>
                      </div>
                    ))}
                    {!(offersByQuotation[q.id]?.length) && (
                      <p className="text-[11px] text-muted-foreground">No counter offers placed yet.</p>
                    )}

                    {q.status !== "accepted" && q.status !== "converted_to_order" && (
                      <div className="flex flex-wrap gap-2 pt-2 border-t">
                        <Input
                          type="number"
                          placeholder="Counter value"
                          className="max-w-xs text-xs"
                          value={offerAmount[q.id] || ""}
                          onChange={(e) => setOfferAmount({ ...offerAmount, [q.id]: Number(e.target.value) })}
                        />
                        <Input
                          placeholder="Comment"
                          className="max-w-xs text-xs"
                          value={offerComment[q.id] || ""}
                          onChange={(e) => setOfferComment({ ...offerComment, [q.id]: e.target.value })}
                        />
                        <Button size="sm" onClick={() => placeCounterOffer(q.id)}>Send Offer</Button>
                      </div>
                    )}
                  </div>
                )}

              {["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(q.status) && (role === "customer" || (role === "business" && !q.has_negotiation)) && (
                <div className="pt-2 border-t mt-2 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-700">Convert Quotation to Order</p>
                  <div className="flex gap-2 items-center">
                    <Input
                      placeholder="Enter Delivery Address"
                      className="text-xs flex-1"
                      id={`addr-${q.id}`}
                      value={deliveryAddressByQuotation[q.id] || ""}
                      onChange={(e) => setDeliveryAddressByQuotation({
                        ...deliveryAddressByQuotation,
                        [q.id]: e.target.value
                      })}
                    />
                    <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={() => confirmOrderFromQuotation(q.id, deliveryAddressByQuotation[q.id])}>
                      Confirm Order
                    </Button>
                  </div>
                </div>
              )}

              {["sent", "viewed", "counter_offer", "negotiating", "accepted"].includes(q.status) && role === "business" && q.has_negotiation && (
                <div className="pt-2 border-t mt-2">
                  <p className="text-[10px] text-indigo-600 font-semibold bg-indigo-50/50 p-2 rounded-lg border border-indigo-100/50 text-center">
                    Awaiting customer order confirmation (negotiation occurred).
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
