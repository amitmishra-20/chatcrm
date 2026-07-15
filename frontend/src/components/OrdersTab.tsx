"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge as UiBadge } from "@/components/ui/badge";

interface OrdersTabProps {
  role: string;
  orderFilter: string;
  setOrderFilter: (val: string) => void;
  orderView: "board" | "list";
  setOrderView: (val: "board" | "list") => void;
  filteredOrders: any[];
  formatCurrency: (value: number) => string;
  statusTone: (status: string) => "success" | "warning" | "danger" | "secondary";
  updateOrderStatus: (id: number, status: string) => void;
  orderStatuses: string[];
  boardOrders: Record<string, any[]>;
}

export default function OrdersTab({
  role,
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
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl">Orders</h2>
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
          <Button variant="outline" onClick={() => setOrderView(orderView === "board" ? "list" : "board")}>
            {orderView === "board" ? "List View" : "Board View"}
          </Button>
        </div>
      </div>

      {orderView === "list" ? (
        <div className="space-y-2">
          {filteredOrders.map((o) => (
            <Card key={o.id} className="border-border/40">
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-bold text-sm">{o.order_id}</p>
                  <p className="text-muted-foreground">Tracking: {o.tracking_number}</p>
                  <p className="mt-1">Address: {o.delivery_address}</p>
                </div>
                <div className="flex gap-3 items-center">
                  <span className="font-bold">{formatCurrency(o.total_amount)}</span>
                  <UiBadge variant={statusTone(o.status)}>{o.status}</UiBadge>
                  {(role === "business" || role === "admin") && (
                    <select
                      className="soft-input-sm max-w-[120px]"
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                    >
                      {orderStatuses.map((st) => (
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
        <div className="order-board">
          {Object.entries(boardOrders).map(([column, items]) => (
            <div key={column} className="order-col">
              <div className="order-col-head pb-2 border-b">
                <span className="font-bold uppercase tracking-wider text-[#4E5675]">{column}</span>
                <UiBadge variant="secondary">{items.length}</UiBadge>
              </div>
              <div className="space-y-2 pt-2">
                {items.map((o) => (
                  <div key={o.id} className="p-2.5 bg-white border border-slate-100 rounded-lg shadow-xs text-xs space-y-1.5">
                    <p className="font-bold text-slate-800">{o.order_id}</p>
                    <p className="text-slate-500 font-mono text-[10px]">{o.tracking_number}</p>
                    <p className="font-semibold text-primary">{formatCurrency(o.total_amount)}</p>
                    
                    {(role === "business" || role === "admin") && (
                      <select
                        className="soft-input-sm w-full"
                        value={o.status}
                        onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                      >
                        {orderStatuses.map((st) => (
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
