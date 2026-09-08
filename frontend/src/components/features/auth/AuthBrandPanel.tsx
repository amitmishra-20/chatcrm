import { ChatsTeardrop } from "@/components/hero-icons";

export function AuthBrandPanel() {
  return (
    <div className="flex-[1.2] bg-[radial-gradient(120%_90%_at_15%_0%,var(--primary)_0%,var(--primary-hover)_48%,color-mix(in_srgb,var(--primary-hover)_55%,#000)_100%)] text-white flex flex-col p-[44px_52px] relative overflow-hidden max-[821px]:hidden before:content-[''] before:absolute before:inset-0 before:bg-[radial-gradient(60%_50%_at_85%_108%,rgba(255,176,112,.2),transparent_60%)] after:content-[''] after:absolute after:inset-0 after:bg-[radial-gradient(rgba(255,255,255,.07)_1px,transparent_1px)] after:bg-[length:26px_26px] after:opacity-50">
      <div className="relative z-[1] flex items-center gap-3 font-[family-name:var(--font-head)] text-[17px] font-bold">
        <div className="w-9 h-9 rounded-[11px] bg-white text-primary flex items-center justify-center">
          <ChatsTeardrop className="w-5 h-5" weight="fill" />
        </div>
        <span>ChatCRM</span>
      </div>

      <h1 className="relative z-[1] font-[family-name:var(--font-head)] text-[44px] leading-[1.08] tracking-[-0.03em] font-bold mt-auto max-w-[440px]">
        Commerce, from your <em className="not-italic text-[color-mix(in_srgb,var(--primary)_55%,#fff)]">inbox.</em>
      </h1>

      <p className="relative z-[1] text-[color-mix(in_srgb,var(--primary)_34%,#fff)] text-[15px] leading-[1.6] mt-4 max-w-[420px]">
        Every WhatsApp conversation becomes a customer, an order, an invoice
        — in one calm workspace.
      </p>

      <div className="relative z-[1] inline-flex items-center gap-3 bg-white/8 border border-white/14 rounded-full py-2 px-[18px] pl-2.5 mt-7 backdrop-blur-[4px]">
        <div className="flex">
          <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0 border-2 border-primary-hover" style={{ background: "#3BC690" }}>AK</div>
          <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0 border-2 border-primary-hover" style={{ background: "#7BA7FF", marginLeft: -9 }}>RS</div>
          <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0 border-2 border-primary-hover" style={{ background: "#E2A23B", marginLeft: -9 }}>TO</div>
          <div className="w-[38px] h-[38px] rounded-full flex items-center justify-center font-extrabold text-[12.5px] text-white shrink-0 border-2 border-primary-hover" style={{ background: "#B488D9", marginLeft: -9 }}>+</div>
        </div>
        <span className="text-[12.5px] font-semibold text-[color-mix(in_srgb,var(--primary)_26%,#fff)]">2,400+ shops run sales on ChatCRM</span>
      </div>

      <p className="relative z-[1] text-[color-mix(in_srgb,var(--primary)_42%,#fff)] text-xs mt-10">WhatsApp-native · Orders · Invoices · Payments</p>
    </div>
  );
}
