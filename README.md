# My Expense Tracker

A local-first web expense tracker for everyday budgeting. Record expenses, track money lent and borrowed with contact tags, import bank CSV statements, configure auto-categorization rules, monitor income vs spend cashflow and savings goals, and back up everything locally.

## Features

- Monthly dashboard with spending summary, income vs spend cashflow, savings goal progress, and loans needing attention
- Expense entry with description, amount, date, categories, optional receipt attachment, recurrence rules, and optional contact/loan tagging
- Contact tagging (`With`) and loan tracking (`I lent` / `I borrowed` with due dates and quick settle/reopen with Undo)
- Dedicated `Loans` view grouping open balances per contact and settled loan history
- Loans are excluded from spend totals across budgets, category limits, weekly pace, 6-month trends, and PDF totals
- Recent expenses list with search (including contact names), date range (`From` / `To` / `Last 30 days`), category and price range filters, sorting, and multi-select bulk delete / category move
- Bank CSV statement importer with column auto-detection, signed or Debit/Credit mode, rule-based auto-categorization, and preview
- Categorization rules manager and category budgets editor in Settings
- Monthly income, budget, savings goal, currency, and theme (System / Light / Dark) settings
- Scoped export (`Visible` vs `All entries`) to JSON, CSV (including Contact/Loan columns), and printable PDF
- Duplicate-safe JSON import with Merge or Replace options
- Local-first storage in `localStorage` with schema versioning and `ErrorBoundary` recovery

## Tech Stack

- React 19 + TypeScript
- Vite 6 + Tailwind CSS v4
- Tabler Icons (`@tabler/icons-react`)
- `localStorage` persistence (`SCHEMA_VERSION = 3`)

## Getting Started

Install dependencies:

```bash
npm install
```

Start the dev server on port 3000:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

## Scripts

```bash
npm run dev         # Start Vite dev server
npm run build       # Build production bundle
npm run lint        # Run ESLint
npx tsc --noEmit    # Run TypeScript typecheck
npx tsx --test src/utils/expenseLogic.test.ts  # Run pure logic unit tests
```

## App Structure

```text
src/App.tsx                         App shell, tabs, ErrorBoundary, providers
src/components/                     Shared UI components, sheets, charts, loan cards
src/components/screens/             Home, Expenses, Analytics, Settings, About, Rules, Budgets
src/context/AppContext.tsx          Pure reducer & awaited async storage actions
src/hooks/                          Theme, monthly stats, motion, toast hooks
src/constants/                      Theme tokens, motion tokens, category icons/groups
src/utils/                          Storage schema, loans, rules, CSV import, JSON/CSV/PDF transfer
```

## Data and Privacy

All expenses, recurring rules, and settings stay locally in your browser's `localStorage`. The app does not require an account and sends zero data to a server.

- **Contact Privacy**: When you tag an expense or loan with a person, only the selected contact's display name snapshot (and optional device handle if picked from browser contacts) is saved on that expense entry. Your device contact list is never read in the background or stored in app storage.
- **Stored data includes**: Expenses (with optional `contact` and `loan` fields), recurring bill rules, income/budget/savings goal, currency, theme, categories, category budgets/groups, and categorization rules.

## Export and Import

The **Expenses → Transfer** sheet and **About** screen support:

- **Export JSON**: Full structured backup (excludes large inline receipt images; preserves `hasReceipt`, contacts, loans, rules, and settings).
- **Export CSV**: Includes `Date`, `Description`, `Category`, `Amount`, `Contact`, `Loan`, `Due date`, and `Settled on` columns.
- **Export PDF**: Printable summary report with spend-only total (loans excluded from spend total and clearly labeled per row).
- **Import Bank CSV**: Auto-maps columns, supports `Debit / Credit` or `Signed amount` formats, applies your keyword categorization rules, and deduplicates exact matches on import.
- **Import JSON**: Validates amounts and dates strictly and lets you Merge (skipping duplicates) or Replace.
