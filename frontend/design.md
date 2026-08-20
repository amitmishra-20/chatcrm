# Design System: ChatCRM

Design source of truth for the ChatCRM frontend (`/frontend`). Single-file
design preview at `frontend/design-preview-v2.html`. Semantic, anti-slop,
opinionated — encodes every token, component, responsive rule, and decision.

> **For agents:** before building any UI, read this file in full. It is the
> single authority. If a pattern you need is missing here, check the HTML
> preview for the canonical implementation. When in doubt, favor the token,
> not the hex.

> Status: **Light + Dark mode.** Theme toggle via `data-theme="dark"` on
> `<html>`, persisted as `ccrm-mode` in localStorage. Foundation + feature
> screens audited against this spec on **2026-08-17**.

---

## 1. Visual Theme & Atmosphere

A **light, high-agency cockpit** that trades the generic "quiet enterprise"
look for deliberate contrast and confidence. Warm terracotta primary held
against cool grey surfaces with hairline borders instead of shadows everywhere.

- **Density:** 6/10 — daily-app density with breathing room. Dense where data
  lives (tables, boards), airy where decisions are made (overview, KPI row).
- **Variance:** 7/10 — asymmetric grids, offset section headers, no three
  equal cards in a row. Hierarchy from weight and span, not decoration.
- **Motion:** 6/10 — fluid CSS, springy easing, perpetual micro-loops on
  active states. Never cinematic, never static.

The atmosphere reads like a **well-tuned trading desk**: terracotta as the
single command color, ink type on near-white surfaces, hairline borders.

---

## 2. Color Palette & Roles

All values live in CSS custom properties on `:root`. **Never use raw hex in
components** — use the semantic tokens.

Direction: **Terracotta + Slate** — warm rust-orange primary (`#C2410C`)
held against cool grey surfaces, with cyan accent (`#0891B2`) and amber
secondary (`#D97706`).

### Light Mode (`:root`)

| Token | Value | Usage |
|---|---|---|
| `--bg` | `#F7F8FA` | App background |
| `--surface` | `#FFFFFF` | Card / surface fill |
| `--surface-2` | `#F0F2F5` | Secondary surface, hover tints |
| `--surface-3` | `#E9ECF0` | Tertiary surface, chart grid |
| `--border` | `#E4E7EC` | Hairlines |
| `--border-strong` | `#CBD1D9` | Input borders, stronger dividers |
| `--text` | `#1A1D23` | Primary text |
| `--text-2` | `#3F444D` | Secondary text |
| `--muted` | `#6B7280` | Muted text (4.5:1 on white) |
| `--faint` | `#9AA1AB` | Faintest text / icons |
| `--primary` | `#C2410C` | **Terracotta** — CTAs, active nav, links, focus rings |
| `--primary-hover` | `#A0350A` | Primary darkens ~5% on hover |
| `--primary-soft` | `rgba(194,65,12,.09)` | Active nav tint, tonal fills |
| `--primary-border` | `rgba(194,65,12,.26)` | Primary-tinted borders |
| `--on-primary` | `#FFFFFF` | Text on primary |
| `--accent` | `#0891B2` | **Cyan** — secondary emphasis, info highlights |
| `--accent-soft` | `rgba(8,145,178,.09)` | Accent tint fills |
| `--secondary` | `#D97706` | **Amber** — supplementary emphasis |
| `--secondary-soft` | `rgba(217,119,6,.10)` | Secondary tint fills |
| `--success` | `#059669` | Orders, revenue, paid, delivered, in stock |
| `--success-soft` | `rgba(5,150,105,.12)` | Success tint fills |
| `--warning` | `#B45309` | Low stock, due payments, awaiting, pending |
| `--warning-soft` | `rgba(180,83,9,.14)` | Warning tint fills |
| `--danger` | `#DC2626` | Destructive, error, overdue |
| `--danger-soft` | `rgba(220,38,38,.1)` | Danger tint fills |

### Shadows

| Token | Value | Use |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(26,29,35,.05)` | Cards, subtle lift |
| `--shadow-md` | `0 1px 2px rgba(26,29,35,.05), 0 14px 30px -16px rgba(26,29,35,.18)` | Hover states, dropdowns |
| `--shadow-lg` | `0 2px 6px rgba(26,29,35,.05), 0 28px 56px -22px rgba(26,29,35,.24)` | Modals, overlays |

### Border Radius

| Token | Value | Use |
|---|---|---|
| `--radius-card` | `16px` | Cards, dialogs, sheets |
| `--radius-ctrl` | `10px` | Buttons, inputs, nav items |

### Dark Mode (`[data-theme="dark"]`)

| Token | Value |
|---|---|
| `--bg` | `#131118` (plum-tinged) |
| `--surface` | `#1A1720` |
| `--surface-2` | `#221E28` |
| `--surface-3` | `#2A2630` |
| `--border` | `#2E2A35` |
| `--border-strong` | `#3D3845` |
| `--text` | `#E9EBF0` |
| `--text-2` | `#C6CCD6` |
| `--muted` | `#98A1AF` |
| `--faint` | `#687180` |
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,.4)` |
| `--shadow-md` | `0 1px 2px rgba(0,0,0,.45), 0 14px 30px -16px rgba(0,0,0,.55)` |
| `--shadow-lg` | `0 2px 6px rgba(0,0,0,.45), 0 28px 56px -22px rgba(0,0,0,.6)` |

In dark mode, `color-scheme: dark` is set. Primary/accent/secondary/success/
warning/danger tokens remain unchanged. Inverted paper sheet uses:
```css
[data-theme="dark"] .paper .sheet {
  color: #1A1D23; --text: #1A1D23; --text-2: #3F444D;
  --muted: #6B7280; --faint: #9AA1AB; --border: #E4E7EC;
}
```

### Semantics (rules of thumb)
- **Terracotta (orange)** = primary: navigation, primary actions, links,
  interactive, focus rings. Never swapped for another hue.
- **Cyan** = secondary emphasis / info highlights. Used sparingly.
- **Amber** = supplementary emphasis.
- **Emerald** = success/paid/delivered/in stock.
- **Amber (warning)** = due/awaiting/low stock.
- **Red** = destructive/error/overdue only.
- Status badges: always **color + icon/text** — never color alone.
- Status colors always use **soft tint backgrounds** — never full-saturation fills.

### Banned palette patterns
- No purple, violet, indigo (`indigo-*` legacy classes).
- No pure black `#000000` — ink is `#1A1D23`.
- No neon / outer-glow shadows, no gradient CTAs, no glassmorphism.
- One primary only — blue/cyan may only appear as secondary emphasis.

---

## 3. Typography

- **Headings:** `--font-head: 'Lexend'` — tight, modern geometric sans.
- **Body:** `--font-body: 'Figtree'` — warm, clean humanist sans.
- **Mono:** `'JetBrains Mono'` — SKU codes, order numbers, timestamps, numeric data columns (`tabular-nums`).
- Loaded via Google Fonts: Lexend (400–800), Figtree (400–800), JetBrains Mono (400–600).

### Scale

| Element | Size | Weight | Font | Notes |
|---|---|---|---|---|
| Page title (topbar) | `21px` | 700 | Lexend | `letter-spacing: -0.02em` |
| Section title | `15.5px` | 700 | Lexend | `letter-spacing: -0.01em` |
| Card header | `15px` | 800 | Lexend | `letter-spacing: 0` |
| Body | `13–13.5px` | 400–600 | Figtree | Relaxed leading |
| Table cells | `13px` | 400 | Figtree | |
| Labels / meta | `12–12.5px` | 600–700 | Figtree | Muted color |
| KPI label | `11px` | 800 | Figtree | Uppercase, `letter-spacing: 0.1em` |
| KPI value | `32px` (featured) / `26px` (tiles) | 700 | Lexend | `letter-spacing: -0.03em`, `line-height: 1.05` |
| Table headers | `10.5px` | 800 | Figtree | Uppercase, `letter-spacing: 0.12em`, faint |
| Chip text | `11.5px` | 800 | Figtree | |
| Tab bar labels | `10px` | 600 | Figtree | |
| Badge (tab) | `8px` | 800 | Figtree | On danger bg |
| Eyebrow | `10.5px` | 800 | Figtree | Uppercase, `letter-spacing: 0.15em` |
| Keyboard key | `10.5px` | — | JetBrains Mono | `border: 1px solid`, `border-bottom-width: 2px` |

### Utility classes
- `.mono` — `font-family: 'JetBrains Mono'; font-variant-numeric: tabular-nums; letter-spacing: 0`
- `.num` — same as mono, `letter-spacing: -0.02em`
- `.disp` — `font-family: var(--font-head)`
- Base body: `font-family: var(--font-body); font-size: 14px`

### Floor: no UI text below `10px` (sole exceptions: tab bar labels at 10px, table headers at 10.5px). Body ≥ `13px`. Metric labels `11px`.

---

## 4. Surfaces, Radius, Elevation

One card language — **opaque white fill** (never translucent + blur), hairline
border, tinted shadow (never pure black).

| Element | Radius | Shadow | Use |
|---|---|---|---|
| Inputs | `10px` (`--radius-ctrl`) | none | Form controls |
| Buttons | `10px` | none (hover: `--shadow-md`) | Buttons |
| Cards | `16px` (`--radius-card`) | `--shadow-sm` | Content cards |
| Dialogs / sheets | `16–18px` | `--shadow-lg` + 1px border | Modals |
| Chips / badges | `999px` (pill) | none | Status |
| Tab bar | `0` (rectangular) | none | Fixed bottom |
| More sheet | `18px 18px 0 0` (top rounded) | `--shadow-lg` | Bottom sheet |
| Order cards | `14px` | `--shadow-sm` | Kanban cards |
| Avatar | `50%` (circle) | none | Profile images |
| Icon chips | `11px` | none | KPI icon containers |
| Thumbs (product) | `11px` | none | Product thumbnails |

- No gradients on surfaces or buttons. No glow shadows.
- Shadows always tint to the slate hue — never pure-black shadows in light mode.

---

## 5. Spacing System

- **Page gutter (content padding):** `20px 34px` desktop → `16px` tablet → `12px` mobile
- **Content bottom padding:** `36px` desktop → `70px` mobile (clears tab bar)
- **Vertical rhythm between card groups:** `20px`
- **Topbar height:** `66px` (flex-shrink: 0)
- **Card header height:** `60px` (padding: `0 24px`)
- **Card internal padding:** `24px`
- **Section title → content gap:** `14–18px`
- **Row padding (table):** `15px 16px`
- **Conv panel header:** `70px` height, `0 18px` padding
- **Thread header:** `70px` height, `0 24px` padding
- **Composer padding:** `14px 24px`
- **Message column max-width:** `760px`
- **Bubble max-width:** `470px`
- **Search box width:** `280px`

---

## 6. Global Typography & Icon Classes

### Phosphor Icons
- **Icon set:** Phosphor Icons v2.1.1 via CSS font (`@phosphor-icons/web` regular weight).
- Usage: `<i class="ph ph-{name}"></i>` — no SVG rendering.
- Base icon size: `20px` (`i.ph { font-size: 20px; line-height: 1; vertical-align: middle }`).
- Icon weight is always **regular** (no bold/fill variants).

---

## 7. Components

### App Shell (`.app`)
```
.app { display: flex; height: 100dvh; overflow: hidden }
```
Sidebar + Main. Full viewport height.

### Sidebar (`.sidebar`)
- Width: `262px`, `flex-shrink: 0`
- Background: `var(--surface)`, right border: `1px solid var(--border)`
- `display: flex; flex-direction: column; padding: 14px 14px 16px; overflow-y: auto`
- **Collapse animation:** `transition: width .2s ease`
- **Collapsed state** (`.sb-collapsed .sidebar`): width `64px`, padding `14px 10px 16px`

**Sidebar sections:**
- **Brand:** `.s-brand` — mark (36×36 rounded 11px, terracotta gradient + shadow-md) + name (15.5px Lexend 700) + subtitle (11px muted)
- **Workspace selector:** `.s-ws` — 12.5px bold, storefront icon primary, chevron right
- **Section groups:** `.s-group` — 10px uppercase, weight 800, `letter-spacing: 0.15em`, faint
- **Nav links:** `.s-link` — 13px/600, `padding: 9px 10px`, border-radius `--radius-ctrl`
  - Default: `color: var(--text-2)`, icon faint
  - Hover: `background: var(--surface-2); color: var(--text)`
  - Active: `background: var(--primary-soft); color: var(--primary); font-weight: 700`, icon primary
- **Badge:** `.s-badge` — solid terracotta bg, white text, 10.5px/800, pill
- **Collapse button:** `.s-collapse` — 30×30, rounded 8px, faint, hover surface-2
- **Profile footer:** `.s-profile` — `margin-top: auto`, top border, avatar + name + role + chevron

**Collapsed state hides:** brand text, workspace selector, group labels, link labels, badges, profile text. Links center with no label.

### Topbar (`.topbar`)
- Height: `66px`, flex-shrink 0
- `display: flex; align-items: center; justify-content: space-between; padding: 0 34px`
- Title: `21px` Lexend 700, `letter-spacing: -0.02em`
- Subtitle: `12.5px` muted, `margin-top: 2px`
- Actions: flex, gap 10px. Buttons height 36px.

### Content (`.content`)
- `flex: 1; overflow-y: auto; padding: 20px 34px 36px`

---

### KPI Grid (`.kpi-grid`)
```
grid-template-columns: 1.35fr 1fr 1fr; gap: 20px
```
- **Featured tile** (`.kpi-feat`): `padding: 24px`, `grid-column: 1/-1` at ≤1180. Has `::after` top gradient bar (3px, terracotta). Sparkline SVG positioned absolute bottom-right.
- **Standard tile** (`.kpi-tile`): `padding: 24px`
- KPI label: `11px` uppercase, weight 800, `letter-spacing: 0.1em`, muted
- KPI value: `32px` Lexend 700 (featured) / `26px` (tiles), `letter-spacing: -0.03em`, `line-height: 1.05`
- Delta: `11.5px` bold, up = success, down = danger

### Analytics Grid (`.ana-grid`)
```
grid-template-columns: repeat(4, 1fr); margin-bottom: 20px
```
Used on Products, Quotations, Orders, Invoices, Customers pages. Collapses: 2-col at ≤1180, 1-col at ≤640.

### Cards (`.card`)
```css
background: var(--surface);
border: 1px solid var(--border);
border-radius: var(--radius-card); /* 16px */
box-shadow: var(--shadow-sm);
```
- **Card header** (`.card-h`): `height: 60px; padding: 0 24px; flex-shrink: 0; display: flex; justify-content: space-between; align-items: center`
- Section title: `15px` Lexend 800

### Buttons

| Class | Height | Padding | Font | Notes |
|---|---|---|---|---|
| `.btn` | 40px | `0 18px` | 13px/700 | Base |
| `.btn-sm` | 34px | `0 13px` | 12.5px | Compact |
| `.btn-icon` | 40px | `0` | — | Icon-only |
| `.btn-primary` | — | — | — | Terracotta fill, white text, shadow tint |
| `.btn-outline` | — | — | — | Surface bg, strong border, text-2 |
| `.btn-ghost` | — | — | — | No bg, text-2, hover surface-2 |
| `.btn-done` | — | — | — | Success-soft bg, success text, no hover lift |

- **Primary hover:** `translateY(-1px)`, shadow darkens
- **Primary active:** `translateY(0) scale(.99)`
- **Border radius:** `--radius-ctrl` (10px) for `.btn`, 9px for `.btn-sm`
- `.btn-wa` — WhatsApp continue button: full width, 46px height, border, surface bg

### Icon Button (`.icon-btn`)
- `36×36`, `border-radius: 9px`, muted, hover surface-2 + text
- Row actions: `30×30`, faint, 14px icon

### Icon Chip (`.icon-chip`)
- `38×38`, `border-radius: 11px`, flex center, `flex-shrink: 0`
- Contains 16px icon
- Backgrounds: `var(--success-soft)`, `var(--primary-soft)`, `var(--warning-soft)`, `var(--danger-soft)`, `var(--accent-soft)`

### Avatar (`.avatar`)
- `38×38`, circle, flex center, weight 800, 12.5px white text, `flex-shrink: 0`
- Sizes: `.avatar-sm` `30×30` / 10.5px, `.avatar-lg` `64×64` / 20px
- Online dot: `.on::after` — 10×10 circle, success bg, 2px surface border

### Chips / Badges
- Pill shape, `padding: 4px 10px`, `font-size: 11.5px`, `font-weight: 800`
- `.chip-success`: success-soft bg, success text
- `.chip-warning`: warning-soft bg, warning text
- `.chip-danger`: danger-soft bg, danger text
- `.chip-muted`: surface-2 bg, muted text
- `.chip-accent`: accent-soft bg, accent text
- `.chip-line`: 1px strong border, surface bg, text-2 text
- Optional dot: `.dot` — 5×5 circle, `background: currentColor`

### Eyebrow (`.eyebrow`)
- `10.5px`/800, uppercase, `letter-spacing: 0.15em`, primary color
- `border: 1px solid var(--primary-border)`, primary-soft bg, pill
- `padding: 5px 12px`

### Inputs
- Height: `46px`, border `1px solid var(--border-strong)`, `border-radius: var(--radius-ctrl)`
- Padding: `0 14px`, font `13.5px`, surface bg
- Focus: `border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft)`
- Placeholder: faint color
- **Label:** `12px`/700, text-2, `margin-bottom: 7px`
- **Textarea in composer:** `font-size: 13.5px`, `line-height: 1.4`, `max-height: 110px`

### Segmented Control (`.seg`)
- `inline-flex`, gap 2px, surface-2 bg, border, pill, `padding: 3px`
- Buttons: `padding: 6px 14px`, pill, `12px`/700, muted
- Active: surface bg, text color, shadow-sm
- Counter in button: `b` element, faint color

### Tables
- `.t-table`: `width: 100%; border-collapse: collapse`
- **Header** (`.th`): `10.5px`/800, uppercase, `letter-spacing: 0.12em`, faint, `padding: 16px 16px 10px`, `text-align: left`
- **Cells** (`.td`): `padding: 15px 16px`, `font-size: 13px`, `vertical-align: middle`, `border-top: 1px solid var(--border)`
- **Numeric:** JetBrains Mono `tabular-nums`, right-aligned
- **Row hover:** `.row-hover tbody tr { transition: .12s }` → `background: var(--surface-2)`
- **Wrapper:** `.t-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch }`
- **Row actions:** flex, gap 4px, right-aligned
- Products table: columns 4–6 right-aligned
- Customer list: columns 2–5 right-aligned

### Search Box (`.search-box`)
- `position: relative; width: 280px`
- Icon: absolute left 13px, 18px, faint
- Input: height 40px, border-strong, radius-ctrl, padding `0 14px 0 38px`, 13px
- Focus: primary border + 3px primary-soft ring

### Toolbar (`.toolbar`)
- `display: flex; align-items: center; gap: 14px; flex-wrap: wrap`
- `.grow { flex: 1 }`

### Divider (`.divider`)
- `height: 1px; background: var(--border)`

---

## 8. Chat System (Flagship)

### Layout
```
.chat-main { display: flex; flex-direction: row; flex: 1; min-height: 0 }
```
Three panels: Conversation (336px) → Thread (flex: 1) → Records (300px, toggleable).

### Conversation Panel (`.conv-panel`)
- `width: 336px; flex-shrink: 0; border-right: 1px solid var(--border)`
- `display: flex; flex-direction: column; background: var(--surface); min-height: 0`
- At ≤1180: `width: 300px`; at ≤1024: `width: 280px`

**Header** (`.conv-head`): `height: 70px; padding: 0 18px; border-bottom: 1px solid var(--border)`
- Title: `19px` Lexend, `letter-spacing: -0.02em`
- Subtitle: `11.5px` muted, `margin-top: 2px`
- Add button: `34×34`, rounded 10px, border, hover primary tint

**Search** (`.conv-search`): `margin: 10px 18px 2px`
- Icon: absolute left 13px, 18px
- Input: height 42px, border, radius-ctrl, surface-2 bg, padding `0 14px 0 38px`, 13px

**Find/New row** (`.find-row`): `margin: 10px 18px 12px`, flex gap 8px

**Filter pills** (`.conv-filter`): `padding: 0 18px 12px; border-bottom: 1px solid var(--border); margin-bottom: 8px`
- Buttons: `padding: 5px 12px`, pill, 11.5px/700, surface-2 bg
- Active: primary-soft, primary text, primary-border

**Conversation list** (`.conv-list`): `flex: 1; overflow-y: auto; padding: 0 10px 12px`

**Conversation item** (`.conv`): `display: flex; gap: 12px; padding: 12px 10px; border-radius: 14px`
- Hover: `background: var(--surface-2)`
- Active: `background: var(--primary-soft)`, name color primary
- Name: `13.5px`/700, truncate
- Preview: `12px` muted, truncate, flex with icon
- Time: `10.5px` faint
- Unread badge: `min-width: 20px; height: 20px; border-radius: 999px; background: var(--primary); color: #fff; font-size: 10px; font-weight: 800`

### Thread (`.thread`)
```
flex: 1; display: flex; flex-direction: column; min-width: 0; background: var(--surface)
```

**Thread header** (`.thread-head`): `height: 70px; flex-shrink: 0; border-bottom: 1px solid var(--border); padding: 0 24px; gap: 13px`
- Back button: `34×34`, rounded 10px, hidden by default (visible at ≤820)
- Name: `14.5px` bold
- Subtitle: `11.5px` muted/600
- Action buttons: `.t-act` `38×38`, rounded 11px, muted, hover surface-2
  - `.t-wa`: WhatsApp green bg/border, hover green fill
  - `.t-wa.dim`: `opacity: .45; pointer-events: none`

**In-chat search** (`.search-in`): `border-bottom: 1px solid var(--border); padding: 10px 24px; background: var(--surface-2)`
- Input: height 34px, border, 12.5px

**Thread body** (`.thread-body`): `flex: 1; overflow-y: auto; padding: 20px 28px 10px`
- Background: `linear-gradient(180deg, var(--bg) 0%, var(--surface-2) 100%)`
- Message column: `max-width: 760px; margin: 0 auto`

### Messages

**Message row** (`.msg`): `display: flex; margin-bottom: 16px`
- `.msg.in`: `justify-content: flex-start`
- `.msg.out`: `justify-content: flex-end`
- Wrapper: `.mwrap { max-width: 78%; position: relative }`

**Bubble** (`.bubble`): `max-width: 470px; padding: 11px 15px; font-size: 13.5px; line-height: 1.55`
- Incoming: `background: var(--surface); border: 1px solid var(--border); border-radius: 16px 16px 16px 4px; box-shadow: var(--shadow-sm)`
- Outgoing: `background: var(--primary); color: #fff; border-radius: 16px 16px 4px 16px; box-shadow: 0 2px 8px color-mix(in srgb, var(--primary) 30%, transparent)`
- Timestamp: `10px`, opacity `.7`
- Read tick: `14px`, primary (outgoing: white)

**Reply preview** (`.rpv`): `border-left: 2px solid var(--primary); background: var(--primary-soft); border-radius: 0 8px 8px 0; padding: 3px 9px; font-size: 11px; margin-bottom: 7px`
- Outgoing variant: darker bg, white border/text

**Reaction chips** (`.rc`): `border: 1px solid var(--border); background: var(--surface); border-radius: 12px; padding: 3px 9px; box-shadow: var(--shadow-sm)`

**Product card** (`.prod-card`): `display: flex; gap: 12px; align-items: center; border: 1px solid var(--border); border-radius: 14px; padding: 11px; min-width: 270px`
- Thumbnail: `52×52`, rounded 11px, white text, weight 800
- Price: JetBrains Mono 600, primary color
- Request button: height 30px, 11.5px

**Quotation card** (`.q-card`): `border: 1px solid var(--primary-border); border-radius: 14px; width: 302px; border-top: 3px solid var(--primary)`
- Header: `12px 14px 10px`, bottom border, flex with ID + status badge
- Status badges: `.q-st` `10px`/800 pill — `.sent` primary, `.counter` warning, `.accepted` success, `.order` accent, `.rejected` muted
- Body: price in `20px` Lexend 700 primary, label `11px` muted
- Negotiation rows: `11px`, dashed borders, JetBrains Mono amounts
- Action buttons: height 32px, 11.5px/700
- Convert button: full width -28px, 36px height

**Quick actions** (`.qa`): Absolute positioned on bubble hover, `display: none → flex` on `.msg:hover`
- Container: `background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 3px; box-shadow: var(--shadow-md)`
- Buttons: `28×28`, rounded 8px, muted, hover surface-2
- Delete hover: danger-soft, danger text
- Emoji picker: `184px` wide, `14px` border radius, shows above/below

**Typing indicator** (`.typing`): `11.5px`/600, faint color
- Bubble: surface bg, border, rounded `16px 16px 16px 4px`
- Dots: `5×5` circles, faint, `animation: blink 1.2s infinite` with staggered delays

### Reply Bar (`.reply-bar`)
- `flex-shrink: 0; background: var(--primary-soft); border-top: 1px solid var(--primary-border); padding: 10px 24px`
- `12px` text, text-2 color, primary accent for sender name

### Composer (`.composer`)
- `flex-shrink: 0; border-top: 1px solid var(--border); padding: 14px 24px; display: flex; align-items: flex-end; gap: 10px`
- **Box** (`.composer .box`): `flex: 1; border: 1px solid var(--border-strong); border-radius: 14px; background: var(--surface-2); padding: 4px 6px`
  - Focus-within: primary border + 3px primary-soft ring, surface bg
- Inner buttons (`.ic`): `34×34`, rounded 10px, muted, hover surface-3
  - Active mic: `.on` → danger text, danger-soft bg, `animation: pulse 1s infinite`
- **Send button** (`.send`): `44×44`, circle, primary bg, white text, shadow primary 35%
  - Hover: primary-hover, `translateY(-1px)`
  - Disabled: `opacity: .5; pointer-events: none`
- WhatsApp note: inline-flex, 11px/600, muted, `margin-left: 14px`

### Records Drawer (`.records`)
```
width: 300px; flex-shrink: 0; border-left: 1px solid var(--border); background: var(--surface)
display: flex; flex-direction: column; min-height: 0; overflow: hidden; transition: margin .22s ease
```
- Closed: `margin-right: -300px`
- **Mobile (≤820):** `position: absolute; inset: 0; width: 100%; margin-right: 0; border-left: 0; z-index: 5`
  - Closed: `transform: translateX(100%)`
  - Open: `transform: translateX(0)`

**Header:** `padding: 20px 18px 14px`, title `15.5px` Lexend

**Sections** (`.rec-sec`): accordion, border-bottom
- Section header: `12.5px`/700, flex with icon chip + label + count + chevron
- Open state: chevron rotates 180°, body displays
- Icon chips: `32×32`, rounded 9px, surface-2 bg
- Products: `r-prod` — flex with thumb (38×39 rounded 9px) + name/SKU + price

### Modal (`.modal-wrap`)
- `position: fixed; inset: 0; background: rgba(20,22,27,.5); z-index: 500`
- Card: `border-radius: 18px; max-width: 430px; box-shadow: var(--shadow-lg)`
- Animation: `@keyframes rise` — translateY(8px) + opacity
- Head: `18px 22px` padding, bottom border, `14.5px` Lexend bold
- Body: `14px 22px 20px` padding
- User rows: flex, gap 12px, border-top dividers

---

## 9. Dashboard

### KPI Row
```
grid-template-columns: 1.35fr 1fr 1fr; gap: 20px
```
Featured tile spans full width at ≤1180. Two smaller tiles with icon-chip + delta + label + value + subtitle.

### Revenue Chart
- Bar chart: `.bars` flex, gap 14px, min-height 120px
- Bars: primary gradient fill (`var(--primary)` → `var(--primary-hover)`), 35% opacity after 3rd bar
- Month labels: `10px` faint/700
- Stats row below: 3 items (best month, avg order, growth) — JetBrains Mono, 16px/700, with `kpi-label` headers

### Order Status Bars
- `.stat-row`: flex, gap 12px, `padding: 13px 0`, border-top dividers
- Track: `height: 7px; border-radius: 999px; background: var(--surface-3)`
- Fill: `height: 7px; border-radius: 999px; background: var(--primary)` (colored per status)
- Count: `12.5px` muted

### Recent Customers List
- `.c-list`: `padding: 0 0 10px`
- `.c-row`: flex, gap 12px, `padding: 13px 24px`, border-top
- Avatar + name/email + chip + spent amount

### Payment Reminders
- `.rem-row`: flex, gap 12px, `padding: 13px 24px`, border-top, `align-items: center`
- Name + invoice number (mono faint) + amount + status chip
- Remind button: `.btn-primary btn-sm .rem-btn`, `margin-left: auto`
- Sent state: `.btn-done` — success-soft bg, success text
- "Remind all" in card header: ghost button
- Success note (`.rem-note`): hidden until all sent → `display: flex`, success-soft bg

---

## 10. Products

- KPI grid: 4 tiles (total, catalog value, low stock, out of stock)
- Toolbar: segmented control (All/In stock/Low stock/Out of stock) + search box
- Table card: standard table with product thumb (38×38 rounded 11px gradient) + name/category + SKU (mono muted) + category + price (bold) + stock (colored by status) + status chip + row actions (edit/delete)

---

## 11. Quotations

- KPI grid: 4 tiles (total, sent, accepted, conversion rate)
- Segmented control: Draft/Sent/Accepted/Expired with counts
- Table: customer (avatar + name) + quote ID (mono) + details + total (bold) + status chip + row actions (send/view/more)

---

## 12. Orders (Kanban Board)

```
.board { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px }
```
Four columns: Awaiting payment, Processing, Delivered, Cancelled.

**Column** (`.col`): `background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-card); padding: 14px; min-height: 400px`
- Header: dot (8×8, colored) + label (12.5px bold) + count (pill, surface bg)
- At ≤1180: 2 columns; at ≤900: 1 column

**Order card** (`.oc`): `background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 14px; box-shadow: var(--shadow-sm); cursor: pointer`
- Hover: `shadow-md; translateY(-1px)`
- ID: `12px`/600 mono
- Customer: avatar-sm (30×30) + name bold
- Items: `11.5px` muted
- Total: JetBrains Mono 700, `14px`, space-between with label

---

## 13. Invoices

- KPI grid: 4 tiles (paid, outstanding, overdue, draft)
- Split layout: `.inv-grid { grid-template-columns: 1.35fr 1fr; gap: 20px }`
  - At ≤1180: single column

**Invoice list** (`.inv-list`): overflow hidden, rows selectable
- `.inv-row`: flex, gap 14px, `padding: 15px 20px`, cursor pointer
- Hover/selected: surface-2 bg
- Icon chip + mono ID + status chip + customer/date + amount + download button

**Invoice paper** (`.paper`): flex column, no padding
- Sheet: `padding: 34px 36px`, background `#FAFAFC`
  - Brand mark (34px icon) + title "INVOICE" (18px Lexend 700)
  - Billed to / Issued / Due sections with `kpi-label` headers
  - Line items table
  - Totals: right-aligned, `220px` width, border-top before total
- Foot: `border-top: 1px solid var(--border); padding: 14px 36px; background: var(--surface-2)`

---

## 14. Customer Detail

- **Back button:** ghost, arrow-left icon, `margin-bottom: 14px`
- **Header** (`.cust-head`): flex, gap 20px, `padding: 24px`
  - Avatar-lg (64×64) + text (border-left, padding-left 20px) + actions (margin-left auto)
  - At ≤820: column direction, no border-left
- **KPIs** (`.cust-kpis`): `grid-template-columns: repeat(3, 1fr)` → 1-col at ≤900
- **Grid** (`.cust-grid`): `grid-template-columns: 1.4fr 1fr` → 1-col at ≤1180
- **Danger row** (`.danger-row`): flex, space-between, `margin-top: 28px; padding-top: 22px`, top border
  - At ≤480: column direction

---

## 15. Profile & Settings

- **Settings grid** (`.set-grid`): `grid-template-columns: 240px 1fr` → 1-col at ≤1180
- **Nav** (`.set-nav`): `padding: 10px`, card bg
  - Buttons: flex, gap 10px, 13px/600, text-2, hover surface-2
  - Active: primary-soft, primary text/700
  - At ≤1180: `display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr))`
- **Body** (`.set-body`): `padding: 24px`
- **Form grid** (`.form-grid`): `grid-template-columns: 1fr 1fr` → 1-col at ≤820
- **WhatsApp box** (`.wa-box`): flex, gap 14px, border, radius-card, padding 16px, surface-2 bg, green icon
- **Danger row:** border-top, flex space-between, column at ≤480

---

## 16. Notifications

- Day headers (`.notif-day`): `12px`/800, muted, `padding: 22px 6px 10px`
- Rows (`.notif-row`): flex, gap 14px, `padding: 15px 16px`, `border-radius: 14px`, hover surface-2
- Unread dot: `7×7` circle, primary, `margin-top: 7px`
- Icon chip + text (13px line-height 1.5, bold names) + time (11px faint)

---

## 17. Search Palette (Command Palette)

- Wrapper: `height: 100dvh; background: rgba(23,26,32,.5); backdrop-filter: blur(8px)`
- Centered, `padding: 13vh 20px 20px`, overflow-y auto
- Palette card: `max-width: 620px; border-radius: 18px; box-shadow: var(--shadow-lg)`
- Search row: `padding: 16px 18px`, border-bottom, flex
- Group headers: `10.5px`/800, uppercase, `letter-spacing: 0.13em`, faint
- Results: flex, gap 12px, `padding: 11px 18px`, hover surface-2, selected primary-soft
- Footer: `11px` faint, keyboard hints with `.kbd` elements

---

## 18. Auth Screen

- Two-panel split: `.auth { display: flex; height: 100dvh }`
- **Brand panel** (`AuthBrandPanel` → `.auth-brand`): `flex: 1.2`, terracotta gradient bg, white text
  - Radial gradient overlays + dot pattern (::before, ::after)
  - Brand mark: 36×36 white rounded 11px, primary text
  - Headline: `44px` Lexend 700, `line-height: 1.08`, `letter-spacing: -0.03em`
  - Subtitle: `15px`, `line-height: 1.6`
  - Proof badge: pill, `rgba(255,255,255,.08)` bg, stacked avatars
  - At ≤820: hidden
- **Form panel** (`AuthForm` barrel → `.auth-form`): `flex: 1`, surface bg, centered, `padding: 48px`
  - Form max-width: `384px`
  - Title: `26px` Lexend 700
  - Lead: `13.5px` muted
  - Labels: `margin-top: 18px`
  - Sign-in button: full width, `48px` height, `14px`
  - Divider: `.a-or` with flex lines
  - WhatsApp button: full width, `46px` height
  - At ≤820: `padding: 28px 18px`

### Component Map

| Subcomponent | File | Purpose |
|---|---|---|
| `AuthForm` (barrel) | `src/components/features/auth/index.tsx` | Mode state machine, composes all subcomponents |
| `AuthBrandPanel` | `src/components/features/auth/AuthBrandPanel.tsx` | Left gradient panel with brand, social proof |
| `LoginForm` | `src/components/features/auth/LoginForm.tsx` | Email/password login, "Forgot password?" link |
| `RegisterForm` | `src/components/features/auth/RegisterForm.tsx` | Customer/business toggle, 6 fields, OTP trigger |
| `OtpVerification` | `src/components/features/auth/OtpVerification.tsx` | 6-digit OTP input, auto-submit, paste, timer |
| `ForgotPassword` | `src/components/features/auth/ForgotPassword.tsx` | Email/User ID entry, sends OTP |
| `ResetPassword` | `src/components/features/auth/ResetPassword.tsx` | OTP + new password, verify before submit |

### Shared UI Components

| Component | File | Used By |
|---|---|---|
| `Label` | `src/components/ui/label.tsx` | LoginForm, RegisterForm, ForgotPassword, ResetPassword |
| `PasswordInput` | `src/components/ui/password-input.tsx` | LoginForm, RegisterForm, ResetPassword |
| `Input` | `src/components/ui/input.tsx` | All auth forms |
| `Button` | `src/components/ui/button.tsx` | All auth forms |

### Icon Library

All auth components use **@phosphor-icons/react** (not lucide-react). Common icons:
- `ChatsTeardrop` — brand mark
- `EnvelopeSimple` — email fields
- `Buildings` — business account type
- `Phone` — phone field
- `User` — name field
- `FileText` — business name field
- `Warning` — error alerts
- `ArrowLeft` / `ArrowRight` — navigation
- `Eye` / `EyeSlash` — password toggle (via PasswordInput)

---

## 19. Mobile Navigation (4+1 Tab Bar)

Instagram-style fixed bottom tab bar, visible at ≤820px. Sidebar is hidden.

### Tab Bar (`.tab-bar`)
```css
display: none; position: fixed; bottom: 0; left: 0; right: 0;
height: 58px; background: var(--surface);
border-top: 1px solid var(--border); z-index: 60;
padding: 0 4px; padding-bottom: env(safe-area-inset-bottom, 0)
```
- Inner container: `display: flex; align-items: center; justify-content: space-around; height: 100%`

### Tab Items (`.tab-item`)
- `flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px`
- Height: 100%, muted color, `10px`/600, `letter-spacing: 0.01em`
- Icon: `22px` with `transition: color .15s`
- Active: primary color + primary icon
- Press: `transform: scale(.92)`

### Primary tabs (always visible):
| Icon | Label | Screen | Notes |
|---|---|---|---|
| `ph-squares-four` | Home | dashboard | |
| `ph-chat-circle` | Chat | chat | Badge: "4" |
| `ph-shopping-bag` | Orders | orders | |
| `ph-users` | Customers | customers | |

### Badge (`.tab-badge`)
```css
position: absolute; top: 6px; right: calc(50% - 18px);
min-width: 15px; height: 15px; border-radius: 99px;
background: var(--danger); color: #fff;
font-size: 8px; font-weight: 800; padding: 0 4px
```

### More button (5th slot)
- `ph-dots-three` icon in `.tab-more-icon` container: `22×22`, rounded 8px
- Press: background surface-2

### More Bottom Sheet

**Backdrop** (`.more-backdrop`):
```css
display: none; position: fixed; inset: 0;
background: rgba(0,0,0,.45); z-index: 61; opacity: 0;
transition: opacity .25s
```
Open: `opacity: 1`

**Sheet** (`.more-sheet`):
```css
display: none; position: fixed; bottom: 0; left: 0; right: 0;
max-height: 50vh; background: var(--surface);
border-radius: 18px 18px 0 0; z-index: 62;
transform: translateY(100%);
transition: transform .28s cubic-bezier(.4, 0, .2, 1);
padding-bottom: env(safe-area-inset-bottom, 0)
```
Open: `transform: translateY(0)`

**Handle** (`.more-handle`): `36×4` pill, `border-radius: 99px`, `background: var(--border-strong)`, `margin: 10px auto 4px`

**Grid** (`.more-grid`): `grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 12px 12px 20px`

**Items** (`.more-item`): `flex-direction: column; gap: 6px; padding: 14px 4px; border-radius: 14px`
- Hover: active background surface-2
- Active (current screen): primary-soft bg
- Icon: `22px`, primary color
- Label: `11px`/600, text-2

### More sheet items:
| Icon | Label | Screen |
|---|---|---|
| `ph-tag` | Products | products |
| `ph-file-text` | Quotations | quotations |
| `ph-receipt` | Invoices | invoices |
| `ph-gear` | Settings | profile |

### Interactions
- Clicking primary tab → navigates + closes sheet
- Clicking More → opens sheet (backdrop + sheet)
- Clicking backdrop → closes sheet
- Swipe down on sheet > 50px → closes sheet
- z-index: tab-bar=60, backdrop=61, sheet=62

---

## 20. Dark/Light Toggle

- Located in the topbar (top-right area), `z-index: 100`
- Container: pill, `border-radius: 99px; padding: 3px`
- Two buttons: sun (`ph-sun`) / moon (`ph-moon`), `30×26`
- Active: highlighted background, white text
- Toggle sets `data-theme` attribute on `<html>`
- Persists as `ccrm-mode` in `localStorage`

---

## 21. Responsive Breakpoints

### ≤1180px
- KPI grid: `1fr 1fr` (featured spans full)
- Analytics grid: `repeat(2, 1fr)`
- Board: `1fr 1fr`
- Invoice grid, customer grid, settings grid: single column
- Settings nav: `auto-fit` grid
- Conv panel: `300px`

### ≤1024px
- Topbar padding: `0 24px`
- Content padding: `18px 24px 28px`
- Conv panel: `280px`

### ≤900px
- Topbar padding: `0 20px`
- Content padding: `16px 20px 26px`
- KPI grid: `1fr` (single column)
- Analytics grid: `repeat(2, 1fr)` (featured not spanning)
- Board: `1fr` (single column)
- Customer KPIs: `1fr`

### ≤820px (mobile breakpoint)
- **Sidebar: `display: none`**
- **Tab bar: `display: block`**
- **More backdrop/sheet: `display: block`** (CSS only, JS controls open state)
- Topbar padding: `0 16px`
- Content padding: `14px 16px 70px` (bottom clears tab bar)
- Auth brand: hidden
- Form grid: single column
- **Chat:**
  - `.chat-main` becomes relative, overflow hidden
  - Conv panel: absolute, inset 0, full width, z-index 2
  - Thread: absolute, inset 0, z-index 3, hidden by default
  - `.chat-main.thread-on`: conv panel hidden, thread visible
  - Thread back button: visible
  - Records drawer: absolute, inset 0, full width, z-index 5, translateX toggle
- Customer head: column direction, no border-left
- Customer head actions: margin-left 0

### ≤640px
- Analytics grid: `1fr`
- **Table card layout:**
  - `.t-wrap`: overflow visible
  - `thead`: hidden
  - `tbody`, `tr`: block display
  - `tr`: surface bg, border, `border-radius: 14px`, `margin-bottom: 10px`
  - `td`: flex, space-between, `padding: 10px 14px`, border-top
  - `td::before`: `content: attr(data-label)`, uppercase 10px/800, faint, flex-shrink 0
  - First cell: flex-start, no ::before
  - Last cell: flex-end, no ::before
  - **JS requirement:** `labelTables()` must run on mount — iterates all `.t-table` elements, reads `thead th` text content, sets `data-label` attribute on each `tbody td` so `::before` pseudo-element can display the column header. Called after render and on screen switch.

### ≤480px
- Topbar padding: `0 12px`
- Topbar subtitle: hidden
- Topbar title: `17px`
- Content padding: `12px 12px 70px`
- Toolbar: column direction, stretch
- Auth form padding: `28px 18px`
- Conv head: `0 14px`
- Thread head: `0 14px`, gap 10px
- Danger row: column direction

---

## 22. Motion & Interaction

- **Easing:** default transitions `0.15s–0.28s`
  - Sheet: `cubic-bezier(.4, 0, .2, 1)` (Material standard)
  - Buttons: `.18s` ease
  - Cards: `.12s` ease
  - Sidebar collapse: `.2s ease`
- **Tactile press:** primary buttons `scale(.99)` on active, tab items `scale(.92)`
- **Hover lifts:** order cards `translateY(-1px) + shadow-md`
- **Animations:**
  - `@keyframes blink` (typing dots): `0%,60%,100% { opacity: .25 } 30% { opacity: 1 }`
  - `@keyframes pulse` (mic active): `0%,100% { opacity: 1 } 50% { opacity: .55 }`
  - `@keyframes rise` (modal): `translateY(8px) + opacity → none`
- **Perpetual micro-interactions:** online dot, typing dots, mic pulse
- **Performance:** animate `transform` and `opacity` only. Headless Chrome: inject `* { transition: none !important; animation: none !important }` for testing.

---

## 23. Anti-Patterns (Banned)

**Never do:**
- Emoji as UI icons — Phosphor Icons only.
- Serif fonts anywhere.
- Raw hex colors in components — tokens only.
- Overlapping elements / absolute stacking (except mobile chat/drawer at ≤820).
- Three equal cards in a row.
- Neon / outer-glow shadows, glassmorphism, gradient buttons.
- Purple / violet / indigo.
- Pure black `#000000`.
- Generic names ("John Doe", "Acme"), fake round numbers.
- AI copywriting clichés ("Elevate", "Seamless", "Unleash").
- Filler UI ("Scroll to explore", bouncing chevrons).
- Circular spinners for full-screen loads.
- Placeholder-only labels, hover-only reveals.
- `font-serif`.

---

## 24. Do / Don't

**Do**
- Use CSS custom properties (`var(--primary)`, `var(--surface-2)`, etc.).
- Use Phosphor Icons (`ph ph-{name}`).
- Keep text ≥ 10px (body ≥ 13px).
- Use JetBrains Mono `tabular-nums` for numeric columns.
- One primary CTA per screen.
- Use `.num`/`.mono` classes for formatted numbers.

**Don't**
- Raw hex in components.
- Indigo/violet color classes.
- `font-serif`.
- Emoji icons.
- New parallel styling systems.

---

## 25. File Reference

| File | Role |
|---|---|
| `frontend/design-preview-v2.html` | Single-file design preview (~2442 lines). 11 interactive screens. |
| `frontend/design.md` | This file — the design spec. |
| `frontend/src/components/features/chat/index.tsx` | Real React chat source |
| `frontend/src/components/features/chat/ChatHub.tsx` | Real React chat hub |
| `frontend/src/components/features/chat/ChatDrawer.tsx` | Real React chat drawer |

---

## 26. Verification Checklist

Before shipping UI changes:
1. `npm run build` passes (typecheck + lint).
2. No text < 10px in the changed area (body text ≥ 13px).
3. All interactive elements ≥ 40px and keyboard-reachable.
4. All dialogs trap focus and close on Escape.
5. `prefers-reduced-motion` smoke test.
6. Contrast spot-check on new color pairs (WCAG AA).
7. Layout checked at 1180 / 1024 / 900 / 820 / 640 / 480.
8. Mobile: tab bar visible, sidebar hidden, content has 70px bottom padding.
9. No three-equal-cards rows, single accent verified.
10. Verify foundation: `npx tsc --noEmit`, `npm run build`.
