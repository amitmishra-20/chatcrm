"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Badge as UiBadge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ShoppingCart, TrendingUp, Loader2, CheckCircle2, CircleDollarSign } from "lucide-react";

interface OrdersTabProps {
  role: string;
  currentUser?: any;
  orderFilter: string;
  setOrderFilter: (val: string) => void;
  orderView: "list" | "board";
  setOrderView: (val: "list" | "board") => void;
  filteredOrders: any[];
  formatCurrency: (value: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  updateOrderStatus: (id: number, status: string) => void;
  orderStatuses: string[];
  boardOrders: Record<string, any[]>;
}

export default function OrdersTab({
  role,
  currentUser,
  orderFilter,
  setOrderFilter,
  orderView,
  setOrderView,
  filteredOrders,
  formatCurrency,
  statusTone,
  updateOrderStatus,
  orderStatuses,
  boardOrders,
}: OrdersTabProps) {

  // Dynamically compute valid transitions based on state machine rules
  const getAllowedTransitions = (currentStatus: string): string[] => {
    const cur = (currentStatus || "").toLowerCase();
    const base = [currentStatus];

    const matrix: Record<string, string[]> = {
      "quotation_generated": ["pending", "confirmed", "packed", "shipped", "cancelled"],
      "under_negotiation": ["pending", "confirmed", "packed", "shipped", "cancelled"],
      "pending": ["confirmed", "cancelled"],
      "in_process": ["confirmed", "packed", "cancelled"],
      "confirmed": ["packed", "cancelled"],
      "packed": ["shipped", "cancelled"],
      "shipped": ["delivered"],
      "delivered": ["completed", "returned"],
      "completed": ["returned"],
      "returned": ["refunded"],
      "cancelled": [],
      "refunded": [],
    };

    const allowed = matrix[cur] || [];
    const result = [...base];
    for (const item of allowed) {
      const matched = orderStatuses.find((o) => o.toLowerCase() === item.toLowerCase()) || item;
      if (!result.includes(matched)) {
        result.push(matched);
      }
    }
    return result;
  };

  // Dashboard Calculations for Orders
  const metrics = React.useMemo(() => {
    let totalCount = filteredOrders.length;
    let totalValue = 0;
    let inProcessCount = 0;
    let completedCount = 0;

    filteredOrders.forEach((o) => {
      totalValue += o.total_amount || 0;
      const status = (o.status || "").toLowerCase();
      if (["pending", "in_process", "confirmed", "packed", "shipped"].includes(status)) {
        inProcessCount += 1;
      } else if (["delivered", "completed"].includes(status)) {
        completedCount += 1;
      }
    });

    return {
      totalCount,
      totalValue,
      inProcessCount,
      completedCount,
    };
  }, [filteredOrders]);

  return (
    <div className="space-y-4">
      {/* Orders Metrics Dashboard */}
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
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Total Orders</p>
              <h3 className="text-base md:text-xl font-extrabold text-slate-900 leading-none">{metrics.totalCount}</h3>
            </div>
            <div className="p-2 bg-blue-50 rounded-xl text-blue-600 group-hover:scale-110 transition-transform">
              <ShoppingCart className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-blue-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Active Orders</p>
              <h3 className="text-base md:text-xl font-extrabold text-amber-600 leading-none">{metrics.inProcessCount}</h3>
            </div>
            <div className="p-2 bg-amber-50 rounded-xl text-amber-600 group-hover:scale-110 transition-transform">
              <Loader2 className="h-4 w-4 md:h-5 md:w-5 animate-spin-slow" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-amber-500" />
        </Card>

        <Card className="border-border/40 shadow-2xs bg-white/50 backdrop-blur-md relative overflow-hidden group hover:shadow-xs transition-all duration-300">
          <CardContent className="p-3 md:p-4 flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider">Delivered</p>
              <h3 className="text-base md:text-xl font-extrabold text-emerald-600 leading-none">{metrics.completedCount}</h3>
            </div>
            <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="h-4 w-4 md:h-5 md:w-5" />
            </div>
          </CardContent>
          <div className="absolute bottom-0 inset-x-0 h-[3px] bg-emerald-500" />
        </Card>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-slate-800">Orders</h2>
        <div className="flex gap-2">
          <select
            className="soft-input max-w-[150px]"
            value={orderFilter}
            onChange={(e) => setOrderFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="confirmed">Confirmed</option>
            <option value="in_process">In Process</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <Button variant="outline" className="bg-white" onClick={() => setOrderView(orderView === "board" ? "list" : "board")}>
            {orderView === "board" ? "List View" : "Board View"}
          </Button>
        </div>
      </div>

      {orderView === "list" ? (
        <div className="space-y-2">
          {filteredOrders.map((o) => (
            <Card key={o.id} className="border-[#E8EAF5]">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-sm text-[#22263D]">{o.order_id}</p>
                  <p className="text-[#74809F]">Tracking: {o.tracking_number}</p>
                  <p className="mt-1 text-[#6F7898]">Address: {o.delivery_address}</p>
                </div>
                <div className="flex gap-3 items-center">
                  <span className="font-bold text-[#2A304A]">{formatCurrency(o.total_amount)}</span>
                  <UiBadge variant={statusTone(o.status)}>{o.status}</UiBadge>
                  {(role === "admin" || (role === "business" && o.business_id === currentUser?.id)) && (
                    <select
                      className="soft-input-sm max-w-[150px]"
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                    >
                      {getAllowedTransitions(o.status).map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="order-board overflow-x-auto pb-4 flex gap-4 min-h-[450px]">
          {Object.entries(boardOrders).map(([column, items]) => (
            <div key={column} className="order-col min-w-[250px] bg-slate-50 p-3 rounded-xl border border-slate-100 flex-1">
              <div className="order-col-head pb-2 border-b flex justify-between items-center mb-3">
                <span className="font-bold uppercase tracking-wider text-[#4E5675] text-xs">{column}</span>
                <UiBadge variant="secondary">{items.length}</UiBadge>
              </div>
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {items.map((o) => (
                  <div key={o.id} className="p-3 bg-white border border-slate-100 rounded-xl shadow-xs text-xs space-y-1.5">
                    <p className="font-bold text-slate-800">{o.order_id}</p>
                    <p className="text-slate-500 font-mono text-[9px]">{o.tracking_number}</p>
                    <p className="font-bold text-primary">{formatCurrency(o.total_amount)}</p>
                    
                    {(role === "admin" || (role === "business" && o.business_id === currentUser?.id)) && (
                      <select
                        className="soft-input-sm w-full mt-1.5"
                        value={o.status}
                        onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                      >
                        {getAllowedTransitions(o.status).map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
