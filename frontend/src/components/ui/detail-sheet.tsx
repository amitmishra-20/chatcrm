"use client"

import type { ReactNode, ComponentProps } from "react"

import { cn } from "@/lib/utils"
import {
  Sheet,
  SheetContent,
  SheetClose,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { X } from "@/components/hero-icons";

export type DetailSheetRow = {
  k: string;
  v: ReactNode;
  full?: boolean;
}

type DetailSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  title: ReactNode;
  subtitle?: ReactNode;
  media?: ReactNode;
  priceBanner?: ReactNode;
  rows?: DetailSheetRow[];
  children?: ReactNode;
  actions?: ReactNode;
  contentClassName?: ComponentProps<"div">["className"];
}

/**
 * Mobile bottom-sheet detail view (see frontend/product-mobile-preview.html).
 * Desktop is untouched: every DetailSheet instance must be wrapped in an
 * `md:hidden` container so it only ever renders on phones.
 */
export function DetailSheet({
  open,
  onOpenChange,
  onOpenChangeComplete,
  title,
  subtitle,
  media,
  priceBanner,
  rows,
  children,
  actions,
  contentClassName,
}: DetailSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className={cn(
          "gap-0 p-0 max-h-[86svh] rounded-t-[22px] overflow-hidden",
          contentClassName
        )}
      >
        <div className="flex justify-center pt-3 pb-1.5 shrink-0">
          <span className="w-10 h-[5px] rounded-full bg-border-strong" aria-hidden />
        </div>
        <div className="flex items-center gap-3.5 px-4 pt-1 pb-3.5 border-b border-border min-w-0 shrink-0">
          {media && (
            <div className="w-[54px] h-[54px] rounded-[14px] overflow-hidden flex items-center justify-center text-white font-extrabold text-[14px] shrink-0 bg-surface-2">
              {media}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <SheetTitle
              className={cn(
                "font-[family-name:var(--font-head)] text-[16px] font-extrabold tracking-[-0.01em] text-text truncate",
                !media && "pr-8"
              )}
            >
              {title}
            </SheetTitle>
            {subtitle && (
              <SheetDescription className="text-faint text-[11.5px] mt-1 truncate tabular-nums">
                {subtitle}
              </SheetDescription>
            )}
          </div>
          <SheetClose
            render={
              <button
                type="button"
                aria-label="Close"
                className="w-7 h-7 shrink-0 rounded-[9px] text-muted border-none cursor-pointer flex items-center justify-center hover:bg-surface-2 hover:text-text transition-colors"
              >
                <X size={15} weight="bold" />
              </button>
            }
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3.5 pb-5">
          {priceBanner && (
            <div className="flex items-center justify-between gap-3 rounded-[12px] bg-surface-2 px-4 py-3 mb-3.5 [&>span:first-child]:text-left [&>span:last-child]:shrink-0 [&>span:last-child]:text-right">
              {priceBanner}
            </div>
          )}
          {(rows?.length ?? 0) > 0 && (
            <div className="grid grid-cols-2 gap-px bg-border border border-border rounded-[14px] overflow-hidden">
              {(rows ?? []).map((r) => (
                <div
                  key={r.k}
                  className={cn("bg-surface px-3.5 py-3", r.full && "col-span-2")}
                >
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint mb-1.5">
                    {r.k}
                  </div>
                  <div className="text-[13px] font-semibold text-text flex items-center gap-1.5 flex-wrap min-w-0">
                    {r.v}
                  </div>
                </div>
              ))}
            </div>
          )}
          {children}
        </div>
        {actions && (
          <div className="px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0 flex flex-col gap-2 border-t border-border bg-surface">
            {actions}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}