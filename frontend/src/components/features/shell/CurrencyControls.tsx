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

export function CurrencyControls() {
  const { value, saving, handleChange, label } = useCurrencySetting();

  return (
    <div className="flex items-center gap-2.5 px-3.5 py-2 text-[12.5px] font-semibold">
      <span className="text-text">{label}</span>
      <span className="ml-auto">
        <Select
          value={value}
          disabled={saving}
          onValueChange={(v: string | null) => v && handleChange(v)}
        >
          <SelectTrigger
            size="sm"
            aria-label="Currency"
            className="tabular-nums"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent side="inline-end" align="start">
            {SUPPORTED_CURRENCIES.map((c) => (
              <SelectItem key={c} value={c} className="tabular-nums">
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </span>
    </div>
  );
}