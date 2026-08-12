import { Search, Boxes, ShoppingCart, FileText } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SearchResult, ChatSearchUser, Product, Order, Invoice } from "@/types";

type SearchCategory = "all" | "users" | "products" | "orders" | "invoices";

type SearchTabProps = {
  searchText: string;
  setSearchText: (val: string) => void;
  runSearch: () => void;
  searchResult: SearchResult | null;
  searchCategory: SearchCategory;
  setSearchCategory: (val: SearchCategory) => void;
  connectUser: (peer: ChatSearchUser) => void;
  role: string;
  formatCurrency: (val: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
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
        <span className="eyebrow">Workspace lookup</span>
        <h2 className="mt-1.5 text-[28px] font-extrabold tracking-tight text-foreground text-balance">Global Search</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Lookup client partners, active inventory products, order items, and billing invoices.</p>
      </div>

      {/* Search Bar Wrapper */}
      <div className="flex gap-2 bg-card p-2 rounded-[14px] border border-border shadow-[var(--shadow-card)]">
        <Input
          className="flex-1 bg-transparent border-none focus-visible:ring-0 focus-visible:ring-offset-0 text-sm h-10 px-2 text-foreground"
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
            <Card className="border-border bg-card rounded-[14px] p-8 text-center max-w-md mx-auto shadow-[var(--shadow-card)]">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Search className="h-5 w-5" />
              </div>
              <p className="mt-3 font-bold text-foreground text-sm">No Matching Records</p>
              <p className="text-sm text-muted-foreground mt-1">We couldn't find any results matching your search terms. Double check spelling or try a different term.</p>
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
                    "px-3 py-1.5 rounded-[10px] text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer",
                    searchCategory === cat.id
                      ? "bg-primary border-primary text-white shadow-xs"
                      : "bg-card border-border hover:bg-muted text-muted-foreground"
                  )}
                  onClick={() => setSearchCategory(cat.id as SearchCategory)}
                >
                  {cat.label}
                  <span className={cn(
                    "text-xs px-1.5 py-0.5 rounded-full font-bold",
                    searchCategory === cat.id ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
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
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1">Partners / Users</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {users.map((u: ChatSearchUser) => (
                      <Card key={u.id} className="p-6 border-border bg-card rounded-[14px] shadow-[var(--shadow-card)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-primary/[0.09] text-primary flex items-center justify-center font-bold text-xs uppercase border border-primary/15">
                            {(u.first_name || "?").charAt(0)}{(u.last_name || "").charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-foreground truncate">{u.first_name} {u.last_name}</p>
                            <p className="text-xs text-muted-foreground truncate">{u.user_id} • {u.email}</p>
                            {u.business_name && (
                              <p className="text-xs text-primary font-extrabold uppercase tracking-wide mt-0.5">{u.business_name}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <UiBadge variant={u.role === "business" ? "success" : "warning"} className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
                            {u.role}
                          </UiBadge>
                          {role !== "admin" && (
                            <Button
                              size="sm"
                              className="h-8 text-xs font-bold px-3 rounded-[10px] bg-primary/[0.09] text-primary hover:bg-primary/[0.14] border-none shadow-none cursor-pointer"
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
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1">Inventory Products</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {products.map((p: Product) => (
                      <Card key={p.id} className="p-6 border-border bg-card rounded-[14px] shadow-[var(--shadow-card)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center shrink-0 border border-border">
                            <Boxes className="h-5 w-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-foreground truncate">{p.name}</p>
                            <p className="text-xs text-muted-foreground truncate">SKU: {p.sku_code || p.product_id || "N/A"} • {p.category}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-bold text-xs text-primary font-mono tabular-nums">{formatCurrency(p.unit_price)}</p>
                          <p className="text-xs mt-0.5 text-muted-foreground">Qty: {p.available_quantity}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* 3. Orders segment */}
              {(searchCategory === "all" || searchCategory === "orders") && orders.length > 0 && (
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1">Customer Orders</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {orders.map((o: Order) => (
                      <Card key={o.id} className="p-6 border-border bg-card rounded-[14px] shadow-[var(--shadow-card)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center shrink-0 border border-border">
                            <ShoppingCart className="h-5 w-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-foreground truncate">Order {o.order_id}</p>
                            <p className="text-xs text-muted-foreground truncate">Ship: {o.delivery_address || "-"}</p>
                          </div>
                        </div>
                        <div className="text-right flex flex-col items-end gap-0.5 shrink-0">
                          <UiBadge variant={statusTone(o.status)} className="text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded-full">
                            {o.status}
                          </UiBadge>
                          <p className="font-extrabold text-xs text-foreground font-mono tabular-nums mt-0.5">{formatCurrency(o.total_amount)}</p>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Invoices segment */}
              {(searchCategory === "all" || searchCategory === "invoices") && invoices.length > 0 && (
                <div className="space-y-3 md:col-span-2">
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1">Billing Invoices</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {invoices.map((i: Invoice) => (
                      <Card key={i.id} className="p-6 border-border bg-card rounded-[14px] shadow-[var(--shadow-card)] transition-all flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-muted flex items-center justify-center shrink-0 border border-border">
                            <FileText className="h-5 w-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-xs text-foreground truncate">Invoice {i.invoice_number}</p>
                            <p className="text-xs text-muted-foreground truncate">Order: {i.order_id}</p>
                          </div>
                        </div>
                        <div className="text-right flex flex-col items-end gap-1 shrink-0">
                          <UiBadge variant={statusTone(i.payment_status)}>
                            {i.payment_status}
                          </UiBadge>
                          <a
                            href={invoiceDownloadUrl(i.invoice_number)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-primary hover:underline flex items-center gap-0.5 mt-0.5"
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
