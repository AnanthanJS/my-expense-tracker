# Current UI Design — As-Built Snapshot

> **Status:** as-built description of the web application UI layer (`1.3.0`).
> **Purpose:** accurate reference point for navigation shell, theme tokens, components, and screen layouts.
> **Scope:** presentation and interaction — navigation, theme tokens, components, screens.

---

## 1. Stack

| Concern | Choice |
|---|---|
| Runtime | Vite 6, React 19, TypeScript 5.9 |
| Styling | Tailwind CSS v4 + CSS custom properties & `src/constants/theme.ts` tokens |
| Navigation | Custom bottom pill tab bar (`BottomNavBar.tsx`) driving tab views + pushed sub-screens in Settings |
| Icons | `@tabler/icons-react` throughout (no emoji icons) |
| Typography | `Sora` (display/headings/figures) + `Inter` (body/UI copy) + consolidated `TEXT` scale |
| Drawing | Inline SVG charts (`DonutChart.tsx`) and animated bar charts (`WeeklyChart.tsx`, `MonthlyTrendChart.tsx`, `CashflowChart.tsx`) |
| Motion | CSS keyframes & transitions governed by `src/constants/motion.ts` (`DURATION`, `EASING`, `staggerDelay`) + `useMotion` / `prefers-reduced-motion` |
| Storage | `localStorage` (`@expenses_v1`, `@settings_v1`, `@recurring_expenses_v1`, `@schema_version`) |

---

## 2. Theme tokens — `src/constants/theme.ts`

### 2.1 Color

Two hand-maintained palettes, selected by user preference (`system` | `light` | `dark`):

**Light — "Clean Professional"**

| Token | Value | Note |
|---|---|---|
| `primary` | `#2563eb` | Blue 600 |
| `background` | `#f8fafc` | Slate 50 |
| `surface` | `#ffffff` | Card fill |
| `surfaceLight` | `#f1f5f9` | Inputs, borders, tracks |
| `text` | `#0f172a` | Slate 900 |
| `textMuted` | `#475569` | Slate 600 |
| `textDim` | `#5b6b80` | WCAG AA compliant (`>= 4.5:1` on both `surface` and `surfaceLight`) |
| `accent` | `#3b82f6` | Blue 500 |
| `danger` / `success` / `info` / `warning` | `#ef4444` / `#22c55e` / `#0ea5e9` / `#f59e0b` | Decorative fills, dots, bars, icons, borders only |
| `dangerText` / `successText` / `warningText` | `#b91c1c` / `#15803d` / `#b45309` | WCAG AA text-safe semantic variants (`>= 4.5:1` on light surfaces) |
| `onPrimary` / `onDanger` / `onSurface` | `#ffffff` / `#ffffff` / `#0f172a` | Explicit foreground tokens |

**Dark — "Deep Onyx"**

| Token | Value | Note |
|---|---|---|
| `primary` | `#60a5fa` | Blue 400, brightened for OLED |
| `background` | `#000000` | Pure black |
| `surface` | `#141414` | Lifted for visible card layering |
| `surfaceLight` | `#1f1f1f` | Lifted for visible input & border layering |
| `text` | `#f8fafc` | Slate 50 |
| `textMuted` | `#cbd5e1` | Slate 300 |
| `textDim` | `#8b98a9` | WCAG AA compliant on `surface` and `surfaceLight` |
| `accent` | `#3b82f6` | Blue 500 |
| `danger` / `success` / `info` / `warning` | `#f87171` / `#4ade80` / `#38bdf8` / `#fbbf24` | Used for both fills and dark text |
| `dangerText` / `successText` / `warningText` | `#f87171` / `#4ade80` / `#fbbf24` | Same keys as light theme so call sites never branch on theme |
| `onPrimary` / `onDanger` / `onSurface` | `#000000` / `#000000` / `#f8fafc` | Explicit foreground tokens (`>= 4.5:1` on `primary`/`danger`) |

**Category colors** — `CATEGORY_COLORS` + `getCategoryColor(name)`:
Deterministic palette hashing gives user-created categories stable, bright colors.

### 2.2 Layout & Spacing

```ts
SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 }
```
Centered column width is `max-w-[640px]` with `px-5` (`20px`) horizontal screen gutter. Interactive touch targets are at least `44px` tall.

### 2.3 Scales

- **Radius:** `RADII = { xs: 8, sm: 12, md: 16, lg: 20, xl: 24, pill: 999 }`
- **Typography (`TEXT`):** Consolidated scale — `11` (`tabLabel` only), `12` (`caption`), `13` (`label`), `15` (`body` / `rowTitle`), `17` (`subheading`), `20` (`title`), `24` (`heading`), `28` (`display`), `32` (`hero`), with `tabular-nums` (`money*` roles) on all currency and numeric readouts.
- **Elevation:** `ELEVATION.light` / `ELEVATION.dark` (`sm`, `md`, `lg`) — slate-tinted soft shadows on light, deep shadows + subtle rim highlights on dark.
- **Scrim:** `SCRIM_COLOR = 'rgba(0, 0, 0, 0.5)'`, `SCRIM_COLOR_OPAQUE = 'rgba(0, 0, 0, 0.94)'`.

---

## 3. Navigation shell — `src/App.tsx`

- Floating bottom `BottomNavBar` with centered `max-w-[640px]` container and animated sliding pill indicator.
- Top-level tabs: `Home`, `Expenses`, `Analytics`, `Settings`.
- `About & backups` (`AboutScreen.tsx`) lives inside `Settings` as a pushed sub-screen alongside `Categories & budgets` and `Categorization rules`.
- Global feedback rendered via `ToastBridge` / `ToastProvider` using `Toast.tsx`.

---

## 4. Component inventory

| File | Role | Used by |
|---|---|---|
| `MainHeader.tsx` | Title + subtitle + currency badge | `Home`, `Expenses`, `Analytics` |
| `BottomNavBar.tsx` | Floating bottom tab bar with animated active pill | `App.tsx` |
| `MonthPill.tsx` | ◀ Month ▶ + modal month/year picker | `Home`, `Expenses`, `Analytics` |
| `SummaryCard.tsx` | Spent / budget / remaining + trend badge + stat strip | `Home` |
| `CashflowCard.tsx` | Monthly income vs spend & savings goal card | `Home` |
| `UpcomingBills.tsx` | Horizontal upcoming/overdue recurring bills carousel | `Home` |
| `LoansDue.tsx` | Overdue / due-soon loans callout | `Home` |
| `SpendInsight.tsx` | Top category concentration alert | `Home` |
| `ExpenseForm.tsx` | Modal bottom sheet with pinned submit footer & collapsible options | `Home`, `Expenses` |
| `CategoryBreakdown.tsx` | Horizontal category share bars | `Home` |
| `RecentActivity.tsx` | Latest expenses preview card | `Home` |
| `Toast.tsx` | Tokenised floating feedback toast with `44px` action button | `ToastProvider` |
| `OnboardingModal.tsx` | 7-step first-run guide | `Home` |
| `ErrorBoundary.tsx` | Crash fallback with retry and confirmed reset | `App.tsx` |

---

## 5. Screen layouts

- **Home (`HomeScreen.tsx`):** `MonthPill` → `SummaryCard` → urgent attention cards (capped to max 2 above category breakdown, prioritized by overdue urgency) → `CashflowCard` → `CategoryBreakdown` → `RecentActivity`, plus floating `Add expense` CTA.
- **Expenses (`RecentExpensesScreen.tsx`):** 3-way segmented control (`Expenses` / `Recurring` / `Loans`), search, filters (sort, date range, price range, categories), bulk multi-select, transfer/CSV import sheet, swipe-to-delete rows + edit-sheet delete.
- **Analytics (`AnalyticsScreen.tsx`):** Interactive `DonutChart` + category drilldown, `WeeklyChart` pace, `MonthlyTrendChart`, and `CashflowChart`.
- **Settings (`SettingsScreen.tsx`):** Auto-saving income, budget, savings goal, currency picker, theme switch, plus pushed sub-screens for `Categories & budgets`, `Categorization rules`, and `About & backups`.
