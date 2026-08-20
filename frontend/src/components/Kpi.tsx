import React from "react";
import { cn } from "@/lib/utils";

interface KpiProps {
  title: string;
  value: number | string;
  featured?: boolean;
  icon?: React.ReactNode;
  delta?: { value: string; up: boolean };
  sparkline?: React.ReactNode;
  subtitle?: string;
}

function Kpi({
  title,
  value,
  featured = false,
  icon,
  delta,
  sparkline,
  subtitle,
}: KpiProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden bg-surface border border-border rounded-[var(--radius-card)] shadow-sm",
        featured ? "p-6 relative overflow-hidden max-md:col-span-full" : "p-6 rounded-[var(--radius-card)] bg-surface border border-border shadow-sm relative overflow-hidden"
      )}
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between">
          {icon && (
            <div className="w-[38px] h-[38px] rounded-[11px] flex items-center justify-center shrink-0 text-[16px] bg-[var(--primary-soft)] text-[var(--primary)]">
              {icon}
            </div>
          )}
          {delta && (
            <span
              className={cn(
                "text-[11.5px] font-bold",
                delta.up ? "text-[var(--success)]" : "text-[var(--danger)]"
              )}
            >
              {delta.value}
            </span>
          )}
        </div>
        <p className={cn("text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted", icon || delta ? "mt-3" : "mt-0")}>
          {title}
        </p>
        <p className={cn("font-bold font-[family-name:var(--font-head)] tracking-[-0.03em] leading-[1.05] mt-1 tabular-nums", featured ? "text-[32px]" : "text-[26px]")}>
          {value}
        </p>
        {subtitle && (
          <p className="text-xs font-semibold text-muted mt-1">
            {subtitle}
          </p>
        )}
      </div>
      {sparkline}
    </div>
  );
}

export default React.memo(Kpi);
