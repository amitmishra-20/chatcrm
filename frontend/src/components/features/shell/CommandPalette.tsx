"use client";

import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  MagnifyingGlass,
  SquaresFour,
  ChatsTeardrop,
  Gear,
  FileText,
  ShoppingBag,
  Receipt,
  Bell,
  Tag,
  Users,
} from "@/components/hero-icons";
import type { MainTab } from "@/types";
import { cn } from "@/lib/utils";
import { useUIContext } from "@/contexts/UIContext";
import { useUIStore } from "@/stores/uiStore";
import { usePresence } from "@/hooks/usePresence";

const tabIcon: Record<MainTab, React.ReactNode> = {
  overview: <SquaresFour weight="regular" />,
  chat: <ChatsTeardrop weight="regular" />,
  profile: <Gear weight="regular" />,
  quotations: <FileText weight="regular" />,
  orders: <ShoppingBag weight="regular" />,
  invoices: <Receipt weight="regular" />,
  notifications: <Bell weight="regular" />,
  search: <MagnifyingGlass weight="regular" />,
  products: <Tag weight="regular" />,
  customers: <Users weight="regular" />,
  admin: <Users weight="regular" />,
};

const tabLabel: Record<MainTab, string> = {
  overview: "Overview",
  chat: "Live Chat",
  profile: "Settings",
  quotations: "Quotations",
  orders: "Orders",
  invoices: "Invoices",
  notifications: "Notifications",
  search: "Global Search",
  products: "Products",
  customers: "Customers",
  admin: "Admin",
};

const tabDescription: Record<MainTab, string> = {
  overview: "Business dashboard & analytics",
  chat: "Conversations with customers",
  profile: "Account & business settings",
  quotations: "Create & manage quotations",
  orders: "Track and fulfil orders",
  invoices: "Billing & payment records",
  notifications: "Recent alerts & updates",
  search: "Find anything in your workspace",
  products: "Manage your product catalog",
  customers: "Everyone who buys from you",
  admin: "User & system administration",
};

const tabSections: { section: string; items: MainTab[] }[] = [
  { section: "Core", items: ["overview"] },
  { section: "Communication", items: ["chat"] },
  { section: "Sales", items: ["products", "quotations", "orders", "invoices"] },
  { section: "Workspace", items: ["search", "customers"] },
  { section: "Identity", items: ["profile"] },
];

function orderedItems(all: MainTab[]): MainTab[] {
  const order = tabSections.flatMap((s) => s.items);
  const set = new Set(all);
  return order.filter((t) => set.has(t));
}

function groupItems(all: MainTab[]) {
  const set = new Set(all);
  return tabSections
    .map((g) => ({ ...g, items: g.items.filter((t) => set.has(t)) }))
    .filter((g) => g.items.length > 0);
}

export default function CommandPalette() {
  const tabs = useUIContext().tabs;
  const commandOpen = useUIStore((s) => s.commandOpen);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);
  const commandQuery = useUIStore((s) => s.commandQuery);
  const setCommandQuery = useUIStore((s) => s.setCommandQuery);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selIdx, setSelIdx] = useState(0);

  const items = useMemo(
    () => tabs.filter((t) => t.includes(commandQuery.toLowerCase())),
    [tabs, commandQuery],
  );

  const flat = useMemo(() => orderedItems(items), [items]);
  const grouped = useMemo(() => groupItems(items), [items]);

  const handleClose = useCallback(() => {
    setCommandOpen(false);
    setCommandQuery("");
  }, [setCommandOpen, setCommandQuery]);

  const handleSelect = useCallback(
    (tab: MainTab) => {
      if (tab === "admin") {
        window.location.href = "/admin";
      } else {
        const path = tab === "overview" ? "/dashboard" : `/${tab}`;
        router.push(path);
      }
      handleClose();
    },
    [router, handleClose],
  );

  useEffect(() => {
    setSelIdx(0);
  }, [items, commandQuery]);

  useEffect(() => {
    if (commandOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [commandOpen]);

  const selectIdx = useCallback(
    (idx: number) => {
      if (flat[idx]) handleSelect(flat[idx]);
    },
    [flat, handleSelect],
  );

  useEffect(() => {
    if (!commandOpen) return;

    function handleKey(e: KeyboardEvent) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelIdx((i) => (i + 1) % flat.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelIdx((i) => (i - 1 + flat.length) % flat.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        selectIdx(selIdx);
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [commandOpen, flat.length, selIdx, selectIdx, handleClose]);

  const { mounted, closing } = usePresence(commandOpen);

  if (!mounted) return null;

  let globalIdx = 0;

  return (
    <div
      className={cn(
        "fixed inset-0 h-dvh bg-[rgba(23,26,32,0.5)] backdrop-blur-[8px] max-sm:backdrop-blur-none flex items-start justify-center pt-[13vh] pb-5 px-5 overflow-y-auto z-[500]",
        closing ? "animate-fade-out" : "animate-fade"
      )}
      onClick={handleClose}
    >
      <div
        className={cn(
          "w-full max-w-[620px] bg-surface border border-border rounded-[18px] shadow-lg overflow-hidden",
          closing ? "animate-slide-down-out" : "animate-slide-down"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-[18px] py-4 border-b border-border">
          <MagnifyingGlass size={18} weight="regular" className="text-muted shrink-0" />
          <input
            ref={inputRef}
            autoFocus
            className="flex-1 border-none text-[14.5px] bg-transparent outline-none text-text placeholder:text-faint"
            placeholder="Search customers, orders, products…"
            value={commandQuery}
            onChange={(e) => setCommandQuery(e.target.value)}
          />
          <span className="font-[family-name:var(--font-mono)] text-[10.5px] border border-border-strong border-b-2 border-b-border-strong rounded-[6px] py-0.5 px-1.5 text-muted bg-surface leading-none">
            esc
          </span>
        </div>

        {grouped.map((group) => (
          <div key={group.section}>
            <div className="py-2.5 px-2 pl-[18px] text-[10.5px] font-extrabold tracking-[0.13em] uppercase text-faint">
              {group.section}
            </div>
            {group.items.map((tab) => {
              const idx = globalIdx++;
              const isSelected = idx === selIdx;
              return (
                <div
                  key={tab}
                  className={cn(
                    "flex items-center gap-3 py-[11px] px-[18px] cursor-pointer transition-colors hover:bg-surface-2",
                    isSelected && "bg-primary-soft",
                  )}
                  onClick={() => handleSelect(tab)}
                  onMouseEnter={() => setSelIdx(idx)}
                >
                  <span className="text-muted shrink-0">{tabIcon[tab]}</span>
                  <div className="min-w-0">
                    <b className="text-[13px] block">{tabLabel[tab]}</b>
                    <small className="text-muted text-[11.5px] block mt-px">
                      {tabDescription[tab]}
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {flat.length === 0 && (
          <div className="py-6 px-[18px] text-center text-muted text-[13px]">
            No results found
          </div>
        )}

        <div className="flex items-center gap-4 py-[11px] px-[18px] border-t border-border text-faint text-[11px]">
          <span>Searching across your workspace</span>
          <span className="ml-auto flex gap-4 items-center">
            <span>
              <span className="font-[family-name:var(--font-mono)] text-[10.5px] border border-border-strong border-b-2 border-b-border-strong rounded-[6px] py-0.5 px-1.5 text-muted bg-surface leading-none">
                ↑↓
              </span>{" "}
              navigate
            </span>
            <span>
              <span className="font-[family-name:var(--font-mono)] text-[10.5px] border border-border-strong border-b-2 border-b-border-strong rounded-[6px] py-0.5 px-1.5 text-muted bg-surface leading-none">
                ↵
              </span>{" "}
              open
            </span>
            <span>
              <span className="font-[family-name:var(--font-mono)] text-[10.5px] border border-border-strong border-b-2 border-b-border-strong rounded-[6px] py-0.5 px-1.5 text-muted bg-surface leading-none">
                esc
              </span>{" "}
              close
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
