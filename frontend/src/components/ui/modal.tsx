"use client";

import * as React from "react";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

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

function Modal({ open, onClose, title, description, position = "center", className, footer, children }: ModalProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();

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
      if (previous && typeof previous.focus === "function") previous.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex p-4",
        position === "right" ? "items-stretch justify-end p-0 sm:p-4" : "items-center justify-center",
      )}
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-[rgba(26,29,35,0.42)] backdrop-blur-[3px]"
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
          "relative z-10 w-full rounded-[14px] border border-border bg-card p-6 shadow-[var(--shadow-soft)] outline-none",
          position === "right" && "h-full max-w-xl rounded-none sm:h-[90vh] sm:rounded-l-2xl sm:rounded-r-none",
          className,
        )}
      >
        {title && (
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h3
                id={titleId}
                className="text-base font-semibold text-foreground"
              >
                {title}
              </h3>
              {description && (
                <p className="mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
        {footer && (
          <div className="-mx-6 -mb-6 mt-6 flex justify-end gap-2 rounded-b-[14px] border-t border-[hsl(var(--border))] bg-[hsl(var(--secondary))] px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export { Modal };
