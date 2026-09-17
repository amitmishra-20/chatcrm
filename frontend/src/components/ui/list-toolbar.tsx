"use client";

import { Funnel, MagnifyingGlass } from "@/components/hero-icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type ListToolbarFilter<K extends string = string> = {
  key: K;
  label: string;
  count?: number;
};

export function ListToolbar<K extends string>({
  filters,
  value,
  onValueChange,
  query,
  onQueryChange,
  placeholder,
  className,
}: {
  filters: ListToolbarFilter<K>[];
  value: K;
  onValueChange: (key: K) => void;
  query: string;
  onQueryChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between",
        className
      )}
    >
      <div className="hidden lg:block">
        <div className="inline-flex items-center gap-0.5 rounded-full border border-border bg-surface-2 p-[3px]">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => onValueChange(f.key)}
              className={cn(
                "rounded-full px-[14px] py-[6px] text-xs font-bold transition-[background,color]",
                value === f.key
                  ? "bg-surface text-text shadow-sm"
                  : "text-muted hover:text-text"
              )}
            >
              {f.label}
              {f.count != null && <b> {f.count}</b>}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 lg:contents">
        <div className="relative min-w-0 flex-1 lg:w-[260px] lg:flex-none lg:shrink-0">
          <MagnifyingGlass
            size={14}
            weight="regular"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
          />
          <input
            className="h-[34px] w-full rounded-[9px] border border-border bg-surface-2 pl-8 pr-3 text-[12px] outline-none placeholder:text-faint focus:border-primary/40"
            placeholder={placeholder}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>

        <Select value={value} onValueChange={(v) => onValueChange(v as K)}>
          <SelectTrigger
            aria-label="Filter"
            className="h-[34px] shrink-0 gap-2 rounded-[9px] border-border bg-surface-2 px-3 text-[12px] font-bold text-text hover:bg-surface-2 focus-visible:ring-0 lg:hidden"
          >
            <Funnel size={13} weight="bold" className="text-muted" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {filters.map((f) => (
              <SelectItem key={f.key} value={f.key}>
                {f.label}
                {f.count != null && <span className="text-muted">{f.count}</span>}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
