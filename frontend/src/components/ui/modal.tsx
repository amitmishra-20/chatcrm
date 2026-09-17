"use client";

import * as React from "react";
import { X } from "@/components/hero-icons";
import { cn } from "@/lib/utils";
import { usePresence } from "@/hooks/usePresence";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  position?: "center" | "right";
  className?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

function Modal({
  open,
  onClose,
  title,
  description,
  position = "center",
  className,
  footer,
  children,
}: ModalProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const { mounted, closing } = usePresence(open);

  React.useEffect(() => {
    if (!open) return;

    const previous = document.activeElement as HTMLElement | null;
    const root = ref.current;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const focusables = root.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    requestAnimationFrame(() => {
      const focusables = root?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      );
      const first = focusables && focusables[0];
      if (first) first.focus();
      else root?.focus();
    });

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      if (previous && typeof previous.focus === "function")
        previous.focus();
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-500 flex p-3 sm:p-5",
        position === "right"
          ? "items-stretch justify-end p-0 sm:p-5"
          : "items-center justify-center max-sm:items-end max-sm:p-0",
      )}
      role="presentation"
    >
      <div
        className={cn(
          "absolute inset-0 bg-[rgba(20,22,27,0.5)] backdrop-blur-[8px] max-sm:backdrop-blur-none",
          closing ? "animate-fade-out" : "animate-fade",
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          "relative z-10 w-full max-w-[430px] max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-[18px] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-lg)] outline-none sm:max-h-[calc(100dvh-2.5rem)] max-sm:rounded-b-none max-sm:rounded-t-[22px] max-sm:max-h-[calc(100svh-2.5rem)]",
          closing ? "animate-slide-up-out" : "animate-slide-up",
          position === "right" &&
            "h-full max-h-none max-w-xl rounded-none sm:h-full sm:rounded-l-[18px] sm:rounded-r-none",
          className,
        )}
      >
        {title && (
          <div className="flex items-start justify-between gap-4 px-[22px] py-[18px] border-b border-[var(--border)]">
            <div>
              <h3
                id={titleId}
                className="text-[14.5px] font-bold"
                style={{ fontFamily: "var(--font-head)" }}
              >
                {title}
              </h3>
              {description && (
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 inline-flex items-center justify-center rounded-[9px] text-muted transition-[background,color] border-none cursor-pointer hover:bg-surface-2 hover:text-text shrink-0"
            >
              <X className="h-4 w-4" weight="regular" />
            </button>
          </div>
        )}
        <div className="px-[22px] py-[14px] pb-5">
          {children}
        </div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-[var(--border)] bg-[var(--surface-2)] px-[22px] py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export { Modal };
