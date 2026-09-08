"use client";

import { Sun, Moon } from "@/components/hero-icons";
import { cn } from "@/lib/utils";
import { useUIStore, ACCENTS } from "@/stores/uiStore";

export function AppearanceControls({ variant = "menu" }: { variant?: "menu" | "page" }) {
  const themeMode = useUIStore((s) => s.themeMode);
  const setThemeMode = useUIStore((s) => s.setThemeMode);
  const accent = useUIStore((s) => s.accent);
  const setAccent = useUIStore((s) => s.setAccent);
  const page = variant === "page";

  const pill = (
    <div
      className={cn(
        "inline-flex items-center gap-0 bg-surface-2 border border-border rounded-[99px]",
        page ? "p-1" : "p-[3px]"
      )}
    >
      {([
        { mode: "light" as const, Icon: Sun, label: "Light" },
        { mode: "dark" as const, Icon: Moon, label: "Dark" },
      ]).map(({ mode, Icon, label }) => (
        <button
          key={mode}
          aria-label={`${label} theme`}
          className={cn(
            "flex items-center justify-center rounded-[99px] text-muted transition-colors cursor-pointer",
            page ? "w-[38px] h-[32px] text-[16px]" : "w-[30px] h-[26px] text-[14px]",
            themeMode === mode && "bg-surface text-text shadow-sm"
          )}
          onClick={() => setThemeMode(mode)}
        >
          <Icon weight="regular" size={page ? 16 : 14} />
        </button>
      ))}
    </div>
  );

  const dots = (
    <div className={cn("flex items-center", page ? "gap-2" : "gap-1.5")}>
      {ACCENTS.map((a) => (
        <button
          key={a.id || "default"}
          title={`${a.label} accent`}
          aria-label={`${a.label} accent`}
          onClick={() => setAccent(a.id)}
          className={cn(
            "rounded-full transition-transform cursor-pointer p-0 bg-transparent",
            page ? "w-[24px] h-[24px]" : "w-[18px] h-[18px]",
            accent === a.id
              ? "ring-2 ring-offset-2 ring-offset-[var(--surface)] ring-[var(--text)] scale-105"
              : "hover:scale-110 opacity-80"
          )}
          style={{ backgroundColor: a.swatch }}
        />
      ))}
    </div>
  );

  if (!page) {
    return (
      <>
        <div className="flex items-center gap-2.5 px-3.5 py-2 text-[12.5px] font-semibold">
          <span className="text-text">Theme</span>
          <span className="ml-auto">{pill}</span>
        </div>
        <div className="flex items-center gap-2 px-3.5 py-2 text-[12.5px] font-semibold">
          <span className="text-text">Colour</span>
          <span className="ml-auto">{dots}</span>
        </div>
      </>
    );
  }

  return (
    <div className="max-w-[600px]">
      <div className="flex items-center justify-between gap-8 border-b border-border pb-6">
        <div>
          <p className="text-text text-[14px] font-bold">Theme</p>
          <p className="text-muted text-[12.5px] mt-0.5">
            Choose light or dark for the whole app
          </p>
        </div>
        {pill}
      </div>

      <div className="flex items-center justify-between gap-8 pt-6">
        <div>
          <p className="text-text text-[14px] font-bold">Accent colour</p>
          <p className="text-muted text-[12.5px] mt-0.5">
            Used for buttons, links and highlights
          </p>
        </div>
        {dots}
      </div>
    </div>
  );
}
