"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SUPPORTED_CURRENCIES } from "@/lib/helpers";
import { useCurrencySetting } from "@/hooks/useCurrencySetting";

export function CurrencyField({ variant }: { variant: "base" | "display" }) {
  const { value, saving, handleChange, label } = useCurrencySetting();
  const helper =
    variant === "base"
      ? "New products and documents use this currency. Existing documents keep the currency they were created in."
      : "Amounts from other currencies are converted to this one for display.";

  return (
    <div className="flex items-center justify-between gap-8 pt-6 max-[821px]:flex-col max-[821px]:items-start max-[821px]:gap-3">
      <div>
        <p className="text-text text-[14px] font-bold">{label}</p>
        <p className="text-muted text-[12.5px] mt-0.5">{helper}</p>
      </div>
      <Select value={value} onValueChange={(v: string | null) => v && handleChange(v)} disabled={saving}>
        <SelectTrigger className="w-[200px] shrink-0 text-[13.5px] tabular-nums max-[821px]:w-full">
          <SelectValue placeholder="Select currency…" />
        </SelectTrigger>
        <SelectContent>
          {SUPPORTED_CURRENCIES.map((c) => (
            <SelectItem key={c} value={c} className="tabular-nums">
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}