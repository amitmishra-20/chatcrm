# Design System: ChatCRM

Design source of truth for the ChatCRM frontend (`/frontend`). Next.js 16 +
React 19 + Tailwind CSS v4 + lucide-react + sonner. Semantic, anti-slop,
opinionated — encodes the atmosphere, tokens, and the explicit bans.

> **For agents:** before building any UI, read this file in full. It is the
> single authority. If a pattern you need is missing here, check the `ui/*`
> primitives before inventing new styling. When in doubt, favor the token,
> not the hex.

> Status: **Light mode only.** Dark-mode tokens are deferred; do not introduce
> hardcoded dark-only styles until a dark theme is officially scoped.
> Foundation + feature screens audited against this spec on **2026-08-12**.

---

## 1. Visual Theme & Atmosphere

A **light, high-agency cockpit** that trades the generic "quiet enterprise"
look for deliberate contrast and confidence. Warm-cool is locked to one cool
neutral family — nothing drifts warm-to-cool across screens.

- **Density:** 6/10 — daily-app density with breathing room. Dense where data
  lives (tables, boards), airy where decisions are made (overview, KPI row).
- **Variance:** 7/10 — asymmetric grids, offset section headers, no three
  equal cards in a row. Hierarchy comes from span and weight, not decoration.
- **Motion:** 6/10 — fluid CSS, springy easing, perpetual micro-loops on
  active states. Never cinematic, never static.

The atmosphere reads like a **well-tuned trading desk**: terracotta as the
single command color, ink type on near-white surfaces, hairline borders instead
of box shadows everywhere. One action per screen, one primary per palette.

---

## 2. Color Palette & Roles

Single HSL token system lives in `src/app/globals.css`. **Never use raw hex in
components** — use the semantic tokens or Tailwind scale.

Direction: **Terracotta + Slate** — a warm rust-orange primary (`#C2410C`)
held against cool grey surfaces, with a cool blue (`#2563EB`) reserved for
sparing secondary emphasis. One primary, locked.

| Token | Value | Usage |
|---|---|---|
| `--background` | `220 23% 97%` / `#F7F8FA` | App background (`--bg`) |
| `--foreground` | `220 5% 12%` / `#1A1D23` | Primary text (`--text`) |
| `--card` | `0 0% 100%` / `#FFFFFF` | Card / surface fill (`--surface`) |
| `--card-foreground` | `220 5% 12%` / `#1A1D23` | Text on card |
| `--primary` | `18 88% 40%` / `#C2410C` | **Terracotta** — CTAs, active nav, links, focus rings. The primary |
| `--primary-foreground` | `0 0% 100%` / `#FFFFFF` | Text on primary |
| `--secondary` | `216 20% 95%` / `#F0F2F5` | Secondary button / subtle fill (`--surface-2`) |
| `--secondary-foreground` | `219 12% 27%` / `#3F444D` | Secondary text (`--text-2`) |
| `--accent` | `221 83% 53%` / `#2563EB` | Secondary emphasis / info highlights. Used sparingly |
| `--accent-foreground` | `0 0% 100%` / `#FFFFFF` | Text on accent |
| `--muted` | `216 20% 95%` / `#F0F2F5` | Muted surface |
| `--muted-foreground` | `220 9% 46%` / `#6B7280` | Muted text (4.5:1 on white) |
| `--border` | `218 17% 91%` / `#E4E7EC` | Hairlines |
| `--input` | `214 16% 82%` / `#CBD1D9` | Input borders / chart secondary line (stronger than `--border`) |
| `--ring` | `18 88% 40%` / `#C2410C` | Focus rings |
| `--destructive` | `0 72% 51%` / `#DC2626` | Danger / delete / overdue |
| `--destructive-foreground` | `0 0% 100%` / `#FFFFFF` | Text on destructive |
| `--success` | `161 94% 30%` / `#059669` | Orders, revenue, paid, delivered, in stock |
| `--success-foreground` | `0 0% 100%` / `#FFFFFF` | Text on success |
| `--warning` | `26 90% 37%` / `#B45309` | Low stock, due payments, awaiting, pending |
| `--warning-foreground` | `0 0% 100%` / `#FFFFFF` | Text on warning |

Derived values used by the UI (not separate tokens):
- `--primary-hover` `#9F3408` — primary darkens ~5% on hover.
- `--primary-soft` `rgba(194,65,12,.09)` — active nav tint, tonal fills, tints.
- `--faint` `#9AA1AB` — faintest text / icon strokes.
- Status soft tints: `--success/12`, `--warning/14`, `--danger/10`.

### Semantics (rules of thumb)
- **Terracotta (orange)** = primary: navigation, primary actions, links,
  interactive, focus rings. Never swapped for another hue.
- **Blue** = secondary emphasis / info highlights. Used sparingly.
- **Emerald** = success/paid/orders-in-good-state/delivered/in stock.
- **Amber** = warning / attention / due / awaiting / low stock.
- **Red** = destructive or error only / overdue.
- Status badges: use `ui/badge.tsx` variants. Never invent new badge colors
  inline. Money/status semantics are **always color + icon/text** — never
  color alone.
- Status colors always use **soft tint backgrounds** — never full-saturation
  fills for status pills.

### Banned palette patterns
- No purple, no violet, no indigo remnants (`indigo-*` legacy classes).
- No amber/emerald/cyan *utility* color usage for semantic states — use the
  semantic tokens above.
- No pure black `#000000` — ink is `#1A1D23`; Charcoal Ink is `#171A20`.
- No neon / outer-glow shadows, no gradient CTAs, no glassmorphism.
- One primary only — a competing accent that reads as primary is a defect.
  Blue may only ever appear as secondary emphasis.

---

## 3. Typography Rules

- **UI font:** Plus Jakarta Sans (`next/font/google` → `--font-jakarta`). Track-tight
  (`tracking-tight`), weight-driven hierarchy. Hierarchy through weight and
  ink color, not just size.
- **Mono:** JetBrains Mono (`--font-jetbrains-mono`) — SKU codes, order numbers,
  tracking numbers, timestamps, and **every numeric data column**
  (`tabular-nums`). Numbers never shift; figures always align.
- **Floor:** no UI text below `12px` (sole exception: chart axis labels can be
  `11px`). Body ≥ `13.5px`. Metric labels `12px`. Table/meta text `12px`.
- **Banned fonts:** Inter, generic system sans for premium contexts. Serif fonts
  are banned in this dashboard entirely — no exceptions.
- **Banned classes:** `font-serif` is a no-op alias — do not use it.

### Scale
| Token | Size | Weight | Tracking | Use |
|---|---|---|---|---|
| — | `28px / text-[28px]` | 800 | -2% | Page titles, KPI values |
| — | `22px / text-2xl` | 650 | -1% | Section titles |
| — | `19px / text-[19px]` | 700 | -1% | Panel / card titles |
| — | `15px / text-[15px]` | 700 | 0 | Section labels |
| — | `13.5px / text-[13.5px]` | 400–500 | 0 | Body (relaxed leading, 65ch max) |
| — | `13px / text-[13px] mono` | 500 | 0 | Numeric cells, SKUs, amounts (`tabular-nums`) |
| — | `12px / text-xs` | 500–600 | muted | Labels, meta, badges, table headers, captions |

---

## 4. Surfaces, Radius, Elevation

One card language — **opaque white fill** (never translucent `bg-card/50` +
blur), hairline border, tinted slate shadow (never pure black). Radius system:
**cards 14px, controls 10px, dialogs 14px, badges/avatars pill**.

| Style | Radius | Shadow | Use |
|---|---|---|---|
| Inputs | `rounded-[10px]` | none | Form controls |
| Buttons | `rounded-[10px]` | none (hover: tinted `shadow-card`) | Buttons |
| Cards | `rounded-[14px]` | `shadow-card` (tinted) | Content cards, panels |
| Dialogs / sheets | `rounded-[14px]` | `shadow-soft` (tinted) + 1px border | Modals |
| Toasts / popovers | `rounded-[14px]` | `shadow-soft` + 1px border | sonner, menus |
| Badges / chips | `rounded-full` | none | Status |

Tokens in `globals.css`:
- `--radius-card: 14px` · `--radius-control: 10px` · `--radius-pill: 999px`
- `--shadow-card: 0 1px 2px rgb(23 26 32 / 0.04), 0 8px 24px -8px rgb(23 26 32 / 0.1)`
- `--shadow-soft: 0 1px 2px rgb(23 26 32 / 0.04), 0 12px 32px -12px rgb(23 26 32 / 0.14)`

- No gradients on surfaces or buttons. No glow shadows. No `neo-*`/`glass-*`
  duplicated classes — use `ui/card.tsx` or tokens.
- Do not override primitives to `rounded-lg` (8px), `rounded-md` (6px), or
  `rounded-full` (pill) for controls.
- Legacy helper classes (`soft-input`, `soft-button`, `glass-card`, …) are
  being migrated to primitives; do not add new usages.
- Shadows always tint to the slate hue — never pure-black shadows.

---

## 5. Spacing

- Vertical rhythm between card groups: `space-y-6` (24px).
- Card padding: `p-6` (header/content).
- Section label → content gap: `12px`; page heading → section: `20px`.
- Page gutter: `16–24px`; shell max-width `1400px`.

---

## 6. Components

### Button (`ui/button.tsx`)
Variants: `default` (Terracotta fill), `secondary`, `outline`, `ghost`,
`destructive`. Sizes: `default h-10`, `sm h-8`, `lg h-11`, `icon h-10 w-10`.
- **Active state is tactile:** `transform: translateY(1px) scale(0.99)` —
  the button physically presses down. No outer glow, ever.
- Hover: primary darkens ~5% (`#9F3408` / `bg-primary/90`), `shadow-card` lift.
- Disabled: `opacity-50` + no pointer events. Loading: swap label for spinner
  (terracotta toned) and keep the button disabled.
- Touch targets ≥ 44px (minimum accepted 40px); WCAG AA contrast.

### Badge (`ui/badge.tsx`)
Variants: `default`, `secondary`, `success`, `warning`, `danger`, `outline`.
Pill shape, `text-xs`, dot indicator for success/warning/danger. Tonal fills
(soft tinted bg + strong text). Never invent new badge colors.

### Input (`ui/input.tsx`)
`h-10` minimum, `rounded-[10px]`, hairline `--input` border. **Terracotta focus
ring** (`ring-2 ring-primary/30 border-primary`). Always pair with a visible
`<label>` above the field (13px/600 muted) and error text below — never
placeholder-only, no floating labels.

### Card (`ui/card.tsx`)
`Card / CardHeader / CardTitle / CardDescription / CardContent / CardFooter`.
Used only when elevation communicates hierarchy. In dense areas (tables,
boards) replace card chrome with **border-top dividers + negative space** —
cards everywhere reads as slop. Opaque white fill, hairline border,
`rounded-[14px]`, tinted shadow. `CardHeader` = 19px bold title; content `p-6`.

### Metric / KPI cards
Label `12px` uppercase muted → value `28px` extra-bold `tabular-nums` →
delta line muted. Sparklines: 2px lines in terracotta/success/warning/accent.

### Sidebar & Shell
- Width 230–240px, hairline right border, brand mark + workspace name.
- Nav item: `13px/600` muted; active = terracotta text + `--primary/9%` tint +
  3px left indicator bar.
- Section labels: `12px` uppercase; unread pills: solid terracotta, white text,
  ≥ 12px.
- Sidebar footer: avatar (tinted circle, initials) + name + role.

### Chat
- Conversation list: avatar, name + time, preview, online dot / unread pill.
- Incoming bubble: white + hairline border, `rounded-[14px]`; outgoing:
  terracotta fill.
- Message text `13.5px`; timestamps `12px` muted; product cards with
  name/SKU/price/stock.
- Composer: attach icon + textarea (`rounded-[10px]`) + circular send button.

### Table / Data rows
- Header row: `12px`, weight 500, uppercase, `tracking-wider`, muted, sticky.
- Rows separated by hairline dividers; hover = subtle tinted row. Body `13.5px`.
- Numeric columns: JetBrains Mono `tabular-nums`, right-aligned.
- Row actions: ghost icon mini-buttons (edit/danger).
- Clickable rows: `role="button"` + `tabIndex={0}` + Enter/Space handler.

### Modal — REQUIRED pattern
Any overlay must use the accessible dialog pattern:
- Scrim `rgba(26,29,35,.42)` + blur, card `rounded-[14px]`, tinted
  `shadow-soft`, 1px hairline border.
- `role="dialog"` + `aria-modal="true"` + `aria-labelledby`
- Focus trap (Tab cycles within), Escape closes, overlay click closes
- Named close button (`aria-label="Close"`)

### Toast
White surface, hairline border, icon chip (success soft fill), title +
description. sonner, 3.5s auto-dismiss. No `window.confirm`/`alert` — styled
confirm modal or sonner action.

### Loading / Empty / Error states
- **Loading:** skeletal shimmer matching the exact layout dimensions (muted
  shimmer bars). No generic circular spinners for full-screen loads.
- **Empty:** composed composition — dashed-border card + tonal circle icon +
  short title + one-line hint + primary CTA that starts the first action.
  Never just "No data".
- **Error:** inline next to the field, `role="alert"`, `aria-invalid`.

---

## 7. Layout Principles

- **Grid-first.** CSS Grid over flexbox math; never `calc()` percentage hacks.
- **Max-width containment:** `max-w-[1400px]` centered; generous internal
  padding (`px-4 md:px-8 lg:px-12`).
- **Asymmetric sectioning (the bold move):** no three equal cards in a row.
  Overview rows use varied spans — a wide featured panel beside a narrower
  column, KPI tiles sized 1 / 1 / 1.5 / 1 instead of four identical squares.
  Zig-zag the two-up rows (panel A left / panel B right, then flip).
- **No overlapping elements.** Every element occupies its own clean spatial
  zone; no absolute-positioned content stacking.
- **Full-height views:** `min-h-dvh`, never `h-screen` (iOS Safari jump).
- **Auth screen is the first impression:** asymmetric split — a tonal brand
  panel (55%) beside the form (45%). **No centered card hero.** Inline image
  typography: small rounded product/brand chips embedded inside the brand
  headline, sitting at type-height as visual punctuation. One primary CTA
  only — no secondary "Learn more" links. Text never overlaps images.
- **Filler is banned:** no "Scroll to explore", no bouncing chevrons, no
  scroll-arrow affordances. Content pulls naturally.

---

## 8. Responsive Rules

- **Breakpoints:** 375 / 768 / 1024 / 1440.
- **Mobile-first collapse (< 768px):** every multi-column layout collapses to
  a single column. No exceptions.
- **No horizontal scroll** on mobile — fixed sidebars become drawers under
  `lg`; admin sidebar (`w-64`) collapses.
- **Typography:** headlines scale via `clamp()`; body never below `14px`.
- **Touch targets:** all interactive elements ≥ `44px` (minimum accepted
  `40px`, never below).
- **Inline typography images** (chips in headlines) stack below the headline
  on mobile.
- **Navigation:** desktop horizontal nav collapses to a clean mobile menu.
- **Spacing:** vertical section gaps scale with `clamp(3rem, 8vw, 6rem)`.

---

## 9. Data Viz

- KPI sparklines: 2px terracotta/success/warning/accent lines.
- Revenue chart: terracotta gradient fill + dashed `#CBD1D9` comparison line;
  grid `#E9ECF0`.
- Horizontal bars: terracotta at varying opacity.

---

## 10. Motion & Interaction

- **Easing:** `--ease-premium: cubic-bezier(0.32, 0.72, 0, 1)` — weighty,
  premium, never linear. Transitions 150–300ms.
- **Perpetual micro-interactions** on active components:
  - Online presence dot: soft infinite pulse.
  - Live/unread badges: gentle shimmer or pulse loop.
  - Primary buttons: tactile press on active (see Buttons).
  - Cards: hover lift (`translateY(-2px)` + tinted shadow).
- **Staggered orchestration:** lists and KPI rows reveal in cascade
  (30–50ms stagger), never mounted instantly.
- **Performance:** animate exclusively via `transform` and `opacity`. Never
  animate `top`, `left`, `width`, `height`. Grain/noise on fixed pseudo-
  elements only. Respect `prefers-reduced-motion` (kill animation durations).
- **Feedback:** sonner toasts (3.5s auto-dismiss). No `window.confirm`/`alert`.

---

## 11. Anti-Patterns (Banned — AI tells)

**Never do:**
- Emojis as UI icons — lucide-react only.
- Inter, or generic system fonts.
- Serif fonts anywhere in this dashboard.
- Pure black (`#000000`) — use Charcoal Ink `#171A20`.
- Neon / outer-glow shadows, glassmorphism, gradient buttons or gradient text
  on large headers.
- Oversaturated neon accents or a second competing primary.
- Purple / violet / indigo anywhere.
- Raw hex colors in components — tokens only.
- Overlapping elements / absolute-positioned stacking.
- Three equal cards in a row; centered hero/auth layouts.
- Generic names ("John Doe", "Acme", "Nexus"), fake round numbers.
- AI copywriting clichés ("Elevate", "Seamless", "Unleash", "Next-Gen",
  "Supercharge").
- Filler UI text ("Scroll to explore", "Swipe down"), bouncing chevrons.
- Broken image links — use app assets, `picsum.photos`, or SVG avatars.
- Circular spinners for full-screen loads, placeholder-only labels,
  hover-only reveals, `font-serif`, `neo-*`/`glass-*`/`soft-*` classes.

---

## 12. Do / Don't

**Do**
- Use tokens (`bg-[hsl(var(--primary))]`, `text-muted-foreground`, …) or
  Tailwind scale classes.
- Use `ui/*` primitives for new UI.
- Raise any `text-[9px]`/`[10px]`/`[11px]` you touch to ≥12px.
- Add `aria-label`/visible labels to every control you touch.
- Keep one primary CTA per screen.
- Use JetBrains Mono `tabular-nums` for every number column.

**Don't**
- Raw hex colors in components.
- Indigo/violet (`indigo-*`) — Terracotta primary or tokens only.
- `font-serif`, `neo-*`/`glass-*`/`soft-*` classes.
- Emoji icons, `window.confirm`, placeholder-only labels, hover-only reveals.
- New parallel styling systems — if a pattern repeats 3×, extract a primitive.

---

## 13. Verification Checklist

Before shipping UI changes:
1. `npm run build` passes (typecheck + lint).
2. No text < 12px in the changed area (except chart axis labels).
3. All interactive elements ≥ 40px and keyboard-reachable.
4. All dialogs trap focus and close on Escape.
5. `prefers-reduced-motion` smoke test.
6. Contrast spot-check on new color pairs (WCAG AA).
7. Layout checked at 375 / 768 / 1024 / 1440.
8. No three-equal-cards rows, no centered hero, single accent verified.
9. Verify foundation: `npx tsc --noEmit`, `npm run build`.
