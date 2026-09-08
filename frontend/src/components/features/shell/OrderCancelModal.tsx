"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { WarningCircle } from "@/components/hero-icons";
import { useOrdersInvoicesContext } from "@/contexts/OrdersInvoicesContext";

function OrderCancelModal() {
  const { cancellationConfirm, setCancellationConfirm, handleConfirmCancellation } = useOrdersInvoicesContext();

  return (
    <Dialog
      open={!!cancellationConfirm}
      onOpenChange={(open) => {
        if (!open) setCancellationConfirm(null);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Cancel this order?</DialogTitle>
          <DialogDescription>The order status will be moved to Cancelled.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--destructive)/0.08)] text-[hsl(var(--destructive))]">
            <WarningCircle className="h-5 w-5" />
          </div>
          <p className="text-[13.5px] font-medium leading-relaxed text-muted-foreground">
            This can&apos;t be undone. The customer will be notified of the change.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setCancellationConfirm(null)}>
            Keep order
          </Button>
          <Button variant="destructive" onClick={handleConfirmCancellation}>
            Cancel order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default React.memo(OrderCancelModal);
