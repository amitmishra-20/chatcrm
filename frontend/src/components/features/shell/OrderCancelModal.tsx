"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { CircleAlert } from "@/components/icons";
import { useAppContext } from "@/contexts/AppContext";

function OrderCancelModal() {
  const { cancellationConfirm, setCancellationConfirm, handleConfirmCancellation } = useAppContext();

  return (
    <Modal
      open={!!cancellationConfirm}
      onClose={() => setCancellationConfirm(null)}
      title="Cancel this order?"
      description="The order status will be moved to Cancelled."
      className="max-w-sm"
      footer={
        <>
          <Button variant="outline" onClick={() => setCancellationConfirm(null)}>
            Keep order
          </Button>
          <Button variant="destructive" onClick={handleConfirmCancellation}>
            Cancel order
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--destructive)/0.08)] text-[hsl(var(--destructive))]">
          <CircleAlert className="h-5 w-5" />
        </div>
        <p className="text-[13.5px] font-medium leading-relaxed text-muted-foreground">
          This can&apos;t be undone. The customer will be notified of the change.
        </p>
      </div>
    </Modal>
  );
}

export default React.memo(OrderCancelModal);
