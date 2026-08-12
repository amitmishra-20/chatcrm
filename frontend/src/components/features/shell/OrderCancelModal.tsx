"use client";

import { Button } from "@/components/ui/button";
import { CircleAlert } from "@/components/icons";

interface OrderCancelModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function OrderCancelModal({ open, onClose, onConfirm }: OrderCancelModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[rgba(26,29,35,0.6)] backdrop-blur-xs p-4 animate-fade"
      onClick={onClose}
    >
      <div
        className="bg-white border border-border rounded-[14px] p-6 shadow-[var(--shadow-soft)] max-w-sm w-full animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-[hsl(var(--destructive)/0.08)] flex items-center justify-center text-[hsl(var(--destructive))] shrink-0">
            <CircleAlert className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Confirm Status Change</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Order Cancellation Check</p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground mt-4 leading-relaxed font-medium">
          Would you like to move this status to Cancelled.
        </p>

        <div className="flex items-center justify-end gap-2.5 mt-6">
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-4 text-xs font-semibold text-foreground bg-white border border-border rounded-xl hover:bg-muted hover:text-foreground transition-all cursor-pointer"
            onClick={onClose}
          >
            No, Keep
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="h-9 px-4 text-xs font-semibold text-white bg-[hsl(var(--destructive))] rounded-xl hover:bg-[hsl(var(--destructive)/0.9)] transition-all shadow-xs cursor-pointer border-none"
            onClick={onConfirm}
          >
            Yes, Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
