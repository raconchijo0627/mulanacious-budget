# Family Budget Tracker - Static Demo Design

> **Approved:** 2026-12-03  
> **Stack:** Vanilla HTML/CSS/JS (ES Modules), localStorage, Chart.js (CDN), Lucide (CDN), Tailwind (CDN)

---

## Intent & Why

Build a fully functional, installable family budget tracker demo that runs entirely in the browser with zero backend. Demonstrates all core features: transaction tracking, category budgets, savings goals, spending insights, and simulated family sharing. Serves as both a portfolio piece and a usable personal finance tool.

---

## Goals

- **Core tracking:** Add/edit/delete income & expense transactions with categories
- **Monthly budgets:** Set per-category limits, visualize progress with progress bars
- **Savings goals:** Create goals (emergency fund, vacation, debt payoff), track progress
- **Insights dashboard:** Charts for spending by category, income vs expense trends, monthly comparison
- **Family sharing (simulated):** Switch between family members, shared budget view
- **Data portability:** Export/import JSON, clear all data
- **Persistence:** All data in localStorage, survives browser restart
- **Responsive:** Works on 375px–1440px, mobile-first
- **Accessible:** WCAG AA, keyboard nav, focus states, ARIA labels

## Non-Goals

- Real multi-user sync (no backend)
- Bank account linking (Plaid/Yodlee)
- Recurring transactions (v1)
- Multi-currency
- Reports/PDF export

## Anti-Goals

- No build step (must run by opening `index.html`)
- No `npm install` required
- No external API calls (except CDN libraries)
- No localStorage quota errors (warn at 80%)

---

## Constraints

| Constraint | Detail |
|------------|--------|
| **Runtime** | Browser only (Chrome 90+, Firefox 88+, Safari 15+, Edge 90+) |
| **Storage** | localStorage (~5MB), warn at 80% |
| **Libraries** | CDN only: Tailwind, Chart.js, Lucide |
| **Architecture** | Single HTML file or split `index.html` + `app.js` + `styles.css` |
| **Routing** | Hash-based (`#dashboard`, `#transactions`, etc.) |
| **State** | Single global `App` object, reactive via `render()` pattern |

---

## Approaches Considered

| Approach | Trade-offs | Decision |
|----------|------------|----------|
| **Vanilla ES Modules** | Zero deps, no build, runs anywhere; more boilerplate for reactivity | ✅ **Chosen** — meets "static demo" requirement |
| Alpine.js + Chart.js | 15KB reactivity helper, easier state; extra CDN dependency | Good alternative but adds dependency |
| Preact/Vite | Components, better DX; requires `npm install` + build | Violates "no build step" constraint |

---

## Data Model (localStorage keys)

```js
// app-family-budget:v1
{
  version: 1,
  settings: {
    currency: 'USD',
    monthStart: 1,           // 1 = 1st of month
    theme: 'light',          // 'light' | 'dark' | 'system'
    familyMode: false
  },
  members: [
    { id: 'm1', name: 'You', color: '#0EA5E9', isPrimary: true },
    { id: 'm2', name: 'Partner', color: '#F97316', isPrimary: false },
    { id: 'm3', name: 'Child', color: '#22C55E', isPrimary: false }
  ],
  activeMemberId: 'm1',
  categories: [
    { id: 'c1', name: 'Housing', type: 'expense', icon: 'home', color: '#3B82F6', budget: 2000 },
    { id: 'c2', name: 'Food', type: 'expense', icon: 'utensils', color: '#22C55E', budget: 800 },
    { id: 'c3', name: 'Transport', type: 'expense', icon: 'car', color: '#F97316', budget: 400 },
    { id: 'c4', name: 'Utilities', type: 'expense', icon: 'zap', color: '#A855F7', budget: 300 },
    { id: 'c5', name: 'Entertainment', type: 'expense', icon: 'film', color: '#EC4899', budget: 200 },
    { id: 'c6', name: 'Salary', type: 'income', icon: 'briefcase', color: '#10B981', budget: null },
    { id: 'c7', name: 'Freelance', type: 'income', icon: 'laptop', color: '#06B6D4', budget: null },
    { id: 'c8', name: 'Investments', type: 'income', icon: 'trending-up', color: '#8B5CF6', budget: null }
  ],
  transactions: [
    { id: 't1', memberId: 'm1', categoryId: 'c6', amount: 5000, date: '2026-12-01', note: 'Monthly salary' },
    { id: 't2', memberId: 'm1', categoryId: 'c1', amount: 1800, date: '2026-12-02', note: 'Rent' },
    { id: 't3', memberId: 'm2', categoryId: 'c2', amount: 150, date: '2026-12-03', note: 'Groceries' }
  ],
  goals: [
    { id: 'g1', name: 'Emergency Fund', target: 10000, current: 3500, deadline: '2027-06-01', memberId: 'm1' },
    { id: 'g2', name: 'Vacation', target: 5000, current: 1200, deadline: '2027-03-01', memberId: 'm1' }
  ]
}
```

---

## Views / Routes

| Route | View | Key Components |
|-------|------|----------------|
| `#dashboard` | Overview | Summary cards, spending chart, budget progress, upcoming goals, quick-add transaction |
| `#transactions` | List/Manage | Filterable table, inline add/edit/delete, category chips, pagination |
| `#budgets` | Budget Manager | Grid of category budgets with progress bars, set/edit limits, alerts |
| `#goals` | Goals Tracker | Goal cards with progress rings, add/edit/delete, projected completion |
| `#insights` | Analytics | Charts: category pie, income vs expense bar, monthly trend line, member comparison |
| `#categories` | Category Manager | CRUD for categories, icon/color picker, budget defaults |
| `#settings` | App Settings | Currency, month start, theme, family mode, export/import, clear data |

---

## UI/UX Design

### Color Palette (extends landing page)
| Role | Value | Usage |
|------|-------|-------|
| Primary | `#0EA5E9` | Sky blue - primary actions, links |
| CTA | `#F97316` | Warm orange - destructive actions, alerts |
| Success | `#22C55E` | Income, positive variance |
| Danger | `#EF4444` | Over budget, delete |
| Warning | `#F59E0B` | Near budget limit |
| Background | `#F8FAFC` | Page background (light) |
| Surface | `#FFFFFF` | Cards, modals |
| Text | `#0F172A` | Primary text |
| Muted | `#64748B` | Secondary text |

### Typography
- **Headings:** Outfit (from landing page)
- **Body:** Work Sans
- **Monospace:** JetBrains Mono (currency amounts)

### Layout
- **Desktop (≥1024px):** Persistent sidebar nav (280px), content area max 1200px
- **Tablet (768–1023px):** Collapsible sidebar (hamburger), content full width
- **Mobile (≤767px):** Bottom tab bar (5 tabs), swipeable content

### Components
- **Stat Card:** Large number, label, trend indicator
- **Progress Bar:** Budget usage with color zones (green <70%, amber 70-90%, red >90%)
- **Progress Ring:** SVG circular progress for goals
- **Transaction Row:** Date, category icon/name, member badge, amount (red/green), note
- **Chart Containers:** Responsive, maintain aspect ratio
- **Modal:** Accessible (focus trap, ESC close, backdrop click)
- **Toast:** Non-blocking notifications (success/error)

---

## Architecture

### File Structure
```
/ (repo root)
├── index.html          # Main entry point
├── app.js              # Application logic (ES Module)
├── styles.css          # Custom styles (beyond Tailwind)
├── data.js             # Data layer (localStorage CRUD)
├── charts.js           # Chart.js wrappers
├── views/
│   ├── dashboard.js
│   ├── transactions.js
│   ├── budgets.js
│   ├── goals.js
│   ├── insights.js
│   ├── categories.js
│   └── settings.js
└── components/
    ├── modal.js
    ├── toast.js
    ├── chart.js
    └── form.js
```

### Module Pattern
```js
// app.js - Central orchestrator
import { Data } from './data.js';
import { Router } from './router.js';
import { Views } from './views/index.js';
import { Components } from './components/index.js';

const App = {
  state: { currentView: 'dashboard', data: null },
  init() { /* load data, init router, render */ },
  render() { /* delegate to current view */ },
  navigate(hash) { /* update state, re-render */ }
};

App.init();
```

### Reactive Pattern (no framework)
```js
// Simple pub/sub for state changes
const Store = {
  _state: {},
  _subscribers: new Set(),
  get(key) { return this._state[key]; },
  set(key, value) {
    this._state[key] = value;
    this._subscribers.forEach(fn => fn(key, value));
  },
  subscribe(fn) { this._subscribers.add(fn); }
};
```

---

## Accessibility Checklist

- [ ] Semantic HTML5 (`<nav>`, `<main>`, `<section>`, `<article>`)
- [ ] Skip link to main content
- [ ] ARIA labels on icon-only buttons
- [ ] Focus visible on all interactive elements
- [ ] Modal: focus trap, `aria-modal`, `role="dialog"`
- [ ] Form labels associated with inputs
- [ ] Color not sole indicator (icons + text for status)
- [ ] `prefers-reduced-motion` respected (disable chart animations)
- [ ] `prefers-color-scheme` supported
- [ ] Keyboard navigable (Tab, Enter, Escape, arrows in tables)

---

## Acceptance Criteria

| Feature | Test |
|---------|------|
| Add transaction | Form validates, appears in list, totals update |
| Edit transaction | Inline edit, saves to localStorage |
| Delete transaction | Confirmation modal, removes from list |
| Set budget | Progress bar reflects actual vs budget |
| Over budget alert | Red progress bar, toast warning |
| Create goal | Progress ring shows %, projected date |
| Chart renders | Category pie, income/expense bar, trend line |
| Family switch | Data filters by member, shared totals |
| Export/import | JSON download/upload restores state |
| Clear data | Confirmation, resets to defaults |
| Responsive | No horizontal scroll at 375px |
| Keyboard | Tab through all controls, ESC closes modals |

---

## Builder Notes

- **Start with `data.js`** — pure functions, easy to test in console
- **Chart.js config** — extract to `charts.js`, reuse across views
- **Modal/Toast** — build once in `components/`, reuse everywhere
- **Date handling** — use `Intl.DateTimeFormat` + `date-fns` logic (inline, no dep)
- **Currency formatting** — `Intl.NumberFormat` with settings.currency
- **localStorage quota** — wrap `setItem` in try/catch, show toast on `QuotaExceededError`
- **Initial data** — seed with realistic demo data on first load