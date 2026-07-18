import { Search, Boxes, ShoppingCart, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import Badge from "./Badge";

type SearchTabProps = {
  searchText: string;
  setSearchText: (val: string) => void;
  runSearch: () => void;
  searchResult: any;
  searchCategory: "all" | "users" | "products" | "orders" | "invoices";
  setSearchCategory: (val: "all" | "users" | "products" | "orders" | "invoices") => void;
  connectUser: (peer: any) => void;
  role: string;
  formatCurrency: (val: number) => string;
  statusTone: (status: string) => string;
  invoiceDownloadUrl: (invoiceNumber: string) => string;
};

export default function SearchTab({
  searchText,
  setSearchText,
  runSearch,
  searchResult,
  searchCategory,
  setSearchCategory,
  connectUser,
  role,
  formatCurrency,
  statusTone,
  invoiceDownloadUrl,
}: SearchTabProps) {
  const users = searchResult?.users || [];
  const products = searchResult?.products || [];
  const orders = searchResult?.orders || [];
  const invoices = searchResult?.invoices || [];

  const totalCount = users.length + products.length + orders.length + invoices.length;
  const hasResults = totalCount > 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-150 w-full h-full">
      <div>
        <h2 className="text-2xl font-semibold text-[#1A1C29]">Global Search</h2>
        <p className="text-xs text-muted-foreground mt-0.5">Lookup client partners, active inventory products, order items, and billing invoices.</p>
      </div>

      {/* Search Bar Wrapper */}
      <div className="flex gap-2 bg-white p-2 rounded-2xl border border-[#E8EAF5] shadow-xs">
        <Input
          className="flex-1 bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm h-10 px-2 text-slate-800"
          placeholder="Type to search users, products, orders, invoices..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && runSearch()}
        />
        <Button className="h-10 px-6 font-bold shadow-xs bg-primary hover:bg-primary/95 text-white" onClick={runSearch}>
          Search
        </Button>
      </div>

      {searchResult && (() => {
        if (!hasResults) {
          return (
            <Card className="border-[#E8EAF5] bg-white rounded-2xl p-8 text-center max-w-md mx-auto shadow-xs">
              <Search className="h-10 w-10 text-slate-300 animate-pulse mx-auto mb-2" />
              <p className="font-bold text-slate-800 text-sm">No Matching Records</p>
              <p className="text-xs text-muted-foreground mt-1">We couldn't find any results matching your search terms. Double check spelling or try a different term.</p>
            </Card>
          );
        }

        return (
          <div className="space-y-4">
            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b pb-3">
              {[
                { id: "all", label: "All Results", count: totalCount },
                { id: "users", label: "Partners", count: users.length },
                { id: "products", label: "Catalog", count: products.length },
                { id: "orders", label: "Orders", count: orders.length },
                { id: "invoices", label: "Invoices", count: invoices.length }
              ].map((cat) => (
                <button
                  key={cat.id}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer",
                    searchCategory === cat.id
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                      : "bg-white border-slate-100 hover:bg-slate-50 text-slate-600"
                  )}
                  onClick={() => setSearchCategory(cat.id as any)}
                >
                  {cat.label}
                  <span className={cn(
                    "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                    searchCategory === cat.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                  )}>
                    {cat.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Results Container panels */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Users segment */}
              {(searchCategory === "all" || searchCategory === "users") && users.length > 0 && (
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Partners / Users</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {users.map((u: any) => (
                      <Card key={u.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs uppercase border border-indigo-100">
                            {(u.first_name || "?").charAt(0)}{(u.last_name || "").charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-800 truncate">{u.first_name} {u.last_name}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{u.user_id} • {u.email}</p>
                            {u.business_name && (
                              <p className="text-[10px] text-indigo-600 font-extrabold uppercase tracking-wide mt-0.5">{u.business_name}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <UiBadge variant={u.role === "business" ? "success" : "warning"} className="text-[9px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full">
                            {u.role}
                          </UiBadge>
                          {role !== "admin" && (
                            <Button
                              size="sm"
                              className="h-8 text-[11px] font-bold px-3 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border-none shadow-none cursor-pointer"
                              onClick={() => connectUser(u)}
                            >
                              Chat
                            </Button>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* 2. Products segment */}
              {(searchCategory === "all" || searchCategory === "products") && products.length > 0 && (
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Inventory Products</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {products.map((p: any) => (
                      <Card key={p.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                            <Boxes className="h-5 w-5 text-indigo-500" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-800 truncate">{p.name}</p>
                            <p className="text-[10px] text-muted-foreground truncate">SKU: {p.sku_code || p.product_id || "N/A"} • {p.category}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-xs text-indigo-600">{formatCurrency(p.unit_price)}</p>
                          <p className="text-[9px] mt-0.5 text-muted-foreground">Qty: {p.available_quantity}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. Orders segment */}
              {(searchCategory === "all" || searchCategory === "orders") && orders.length > 0 && (
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Customer Orders</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {orders.map((o: any) => (
                      <Card key={o.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                            <ShoppingCart className="h-5 w-5 text-indigo-500" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-800 truncate">Order {o.order_id}</p>
                            <p className="text-[10px] text-muted-foreground truncate">Ship: {o.delivery_address || "-"}</p>
                          </div>
                        </div>
                        <div className="text-right flex flex-col items-end gap-0.5 shrink-0">
                          <UiBadge variant={statusTone(o.status) as any} className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
                            {o.status}
                          </UiBadge>
                          <p className="font-extrabold text-xs text-slate-700 mt-0.5">{formatCurrency(o.total_amount)}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Invoices segment */}
              {(searchCategory === "all" || searchCategory === "invoices") && invoices.length > 0 && (
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Billing Invoices</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {invoices.map((i: any) => (
                      <Card key={i.id} className="p-4 border-[#E8EAF5] bg-white rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.02)] hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 border border-slate-100">
                            <FileText className="h-5 w-5 text-indigo-500" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-slate-800 truncate">Invoice {i.invoice_number}</p>
                            <p className="text-[10px] text-muted-foreground truncate">Order: {i.order_id}</p>
                          </div>
                        </div>
                        <div className="text-right flex flex-col items-end gap-1 shrink-0">
                          <Badge
                            text={i.payment_status}
                            tone={statusTone(i.payment_status) as any}
                          />
                          <a
                            href={invoiceDownloadUrl(i.invoice_number)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] font-bold text-indigo-600 hover:underline flex items-center gap-0.5 mt-0.5"
                          >
                            Download PDF
                          </a>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
