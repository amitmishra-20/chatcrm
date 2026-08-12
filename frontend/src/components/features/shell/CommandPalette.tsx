"use client";

import type { MainTab } from "@/types";

interface CommandPaletteProps {
  open: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  items: MainTab[];
  onSelect: (tab: MainTab) => void;
  onClose: () => void;
}

export default function CommandPalette({
  open,
  query,
  onQueryChange,
  items,
  onSelect,
  onClose,
}: CommandPaletteProps) {
  if (!open) return null;
  return (
    <div className="command-overlay" onClick={onClose}>
      <div className="command-box" onClick={(e) => e.stopPropagation()}>
        <input
          className="soft-input"
          autoFocus
          placeholder="Jump to module..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
        />
        <div className="mt-2 space-y-1">
          {items.map((item) => (
            <button
              key={item}
              className="command-item"
              onClick={() => onSelect(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
