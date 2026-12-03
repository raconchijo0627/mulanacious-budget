# Family Budget Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a fully functional static family budget tracker demo with vanilla HTML/CSS/JS (ES Modules), localStorage persistence, Chart.js visualizations, and all core features: transactions, budgets, goals, insights, family sharing simulation.

**Architecture:** Single-page app with hash routing, central `App` orchestrator, `Data` layer for localStorage CRUD, `Views` for each route, `Components` for reusable UI (Modal, Toast, Charts). No build step — runs by opening `index.html`.

**Tech Stack:** Vanilla ES Modules, Tailwind CSS (CDN), Chart.js (CDN), Lucide Icons (CDN), localStorage

**Spec:** `/Users/spm/Documents/Default Project/docs/superpowers/specs/2026-12-03-family-budget-tracker-design.md`

## Global Constraints

- No build step — runs by opening `index.html` directly
- No `npm install` required
- CDN only: Tailwind, Chart.js, Lucide
- localStorage ~5MB, warn at 80% quota
- Hash-based routing (`#dashboard`, `#transactions`, etc.)
- Single global `App` object, reactive via `render()` pattern
- WCAG AA: semantic HTML, focus states, ARIA labels, keyboard nav
- `prefers-reduced-motion` respected (disable chart animations)
- `prefers-color-scheme` supported (light/dark/system)
- Responsive: 375px, 768px, 1024px, 1440px
- Currency formatting via `Intl.NumberFormat`
- Date formatting via `Intl.DateTimeFormat`

## Review Focus

| Input / Condition | Expected Behavior |
|-------------------|-------------------|
| localStorage quota exceeded | Toast error, data not corrupted, user can export/clear |
| `prefers-reduced-motion: reduce` | Chart animations disabled, transitions instant |
| `prefers-color-scheme: dark` | Dark mode applied automatically, toggle in settings |
| Keyboard navigation (Tab/Enter/Esc) | All interactive elements reachable, modals trap focus, Esc closes |
| Mobile viewport (375px) | Bottom tab bar, no horizontal scroll, touch-friendly targets |
| First load (empty localStorage) | Seeded with realistic demo data, all views functional |
| Corrupted localStorage JSON | Graceful fallback to defaults, toast notification |

---

### Task 1: Project Scaffold & Core Files

**Files:**
- Create: `index.html` (main entry)
- Create: `styles.css` (custom styles beyond Tailwind)
- Create: `app.js` (central orchestrator)
- Create: `data.js` (localStorage CRUD layer)
- Create: `router.js` (hash routing)
- Create: `utils.js` (formatters, helpers)
- Create: `components/modal.js` (accessible modal)
- Create: `components/toast.js` (toast notifications)
- Create: `components/charts.js` (Chart.js wrappers)

**Interfaces:**
- Consumes: Spec data model, CDN library globals
- Produces: `App.init()`, `Data` API, `Router`, `Modal`, `Toast`, `Charts` modules

- [ ] **Step 1: Create `index.html` with CDN links, semantic structure, skip link, nav placeholder**

```html
<!-- Key elements: -->
<!-- <html class="no-js"> -->
<!-- <a href="#main" class="skip-link">Skip to main content</a> -->
<!-- <nav id="sidebar" role="navigation" aria-label="Main navigation"> -->
<!-- <main id="main" role="main"> -->
<!-- <footer> for mobile tab bar -->
<!-- <script type="module" src="./app.js"></script> -->
```

- [ ] **Step 2: Create `styles.css` with CSS custom properties, component styles, dark mode, reduced-motion**

```css
:root { --primary: #0EA5E9; --cta: #F97316; --success: #22C55E; --danger: #EF4444; --warning: #F59E0B; --bg: #F8FAFC; --surface: #FFFFFF; --text: #0F172A; --muted: #64748B; }
@media (prefers-color-scheme: dark) { :root { --bg: #0F172A; --surface: #1E293B; --text: #F8FAFC; --muted: #94A3B8; } }
@media (prefers-reduced-motion: reduce) { * { transition-duration: 0ms !important; animation-duration: 0ms !important; } .chartjs-render-monitor { animation: none !important; } }
.skip-link { position: absolute; top: -100%; left: 1rem; background: var(--primary); color: white; padding: 0.5rem 1rem; z-index: 100; }
.skip-link:focus { top: 1rem; }
/* Modal, Toast, Progress Ring, Chart container styles */
```

- [ ] **Step 3: Create `utils.js` with pure helper functions**

```js
export const fmt = {
  currency: (amount, currency = 'USD') => new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount),
  number: (n) => new Intl.NumberFormat('en-US').format(n),
  date: (dateStr, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => new Intl.DateTimeFormat('en-US', opts).format(new Date(dateStr)),
  dateInput: (dateStr) => dateStr.split('T')[0], // YYYY-MM-DD for <input type="date">
  percent: (value, total) => total === 0 ? 0 : Math.round((value / total) * 100),
  id: () => crypto.randomUUID?.() ?? 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2),
  monthKey: (date = new Date(), monthStart = 1) => { const d = new Date(date); if (d.getDate() < monthStart) d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
};
```

- [ ] **Step 4: Create `data.js` with localStorage CRUD and seeding**

```js
const STORAGE_KEY = 'app-family-budget:v1';
const DEFAULT_DATA = { /* full default object from spec */ };

export const Data = {
  load() { try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : this.reset(); } catch { return this.reset(); } },
  save(state) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch (e) { if (e.name === 'QuotaExceededError') Toast.error('Storage full — export data to clear space'); return false; } },
  reset() { const data = JSON.parse(JSON.stringify(DEFAULT_DATA)); this.save(data); return data; },
  export() { return JSON.stringify(Data.load(), null, 2); },
  import(json) { try { const parsed = JSON.parse(json); Data.save(parsed); return true; } catch { return false; } },
  // CRUD: getCategories, addCategory, updateCategory, deleteCategory
  // CRUD: getTransactions, addTransaction, updateTransaction, deleteTransaction
  // CRUD: getGoals, addGoal, updateGoal, deleteGoal
  // CRUD: getMembers, getSettings, updateSettings
  // Computed: getMonthlyTransactions(monthKey), getCategoryTotals(monthKey), getIncomeExpense(monthKey)
};
```

- [ ] **Step 5: Create `router.js` with hash-based navigation**

```js
export const Router = {
  routes: ['dashboard', 'transactions', 'budgets', 'goals', 'insights', 'categories', 'settings'],
  current: 'dashboard',
  init(onChange) { window.addEventListener('hashchange', () => this.navigate()); this.navigate(); },
  navigate() { const hash = location.hash.slice(1) || 'dashboard'; if (this.routes.includes(hash)) { this.current = hash; onChange(hash); } else { location.hash = 'dashboard'; } },
  go(view) { location.hash = view; }
};
```

- [ ] **Step 6: Create `components/modal.js` — accessible modal with focus trap**

```js
export const Modal = {
  open(html, { onClose, size = 'md' } = {}) { /* create overlay, trap focus, ESC to close, render html */ },
  close() { /* remove overlay, restore focus */ },
  confirm(message, { confirmText = 'Confirm', cancelText = 'Cancel' } = {}) { return new Promise(resolve => { /* render confirm dialog */ }); }
};
```

- [ ] **Step 7: Create `components/toast.js` — non-blocking notifications**

```js
export const Toast = {
  container: null,
  init() { this.container = document.createElement('div'); this.container.id = 'toast-container'; this.container.className = 'fixed bottom-4 right-4 z-50 flex flex-col gap-2'; document.body.appendChild(this.container); },
  show(message, type = 'info', duration = 4000) { /* create toast element, animate in, auto-dismiss */ },
  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'error'); },
  info(msg) { this.show(msg, 'info'); }
};
```

- [ ] **Step 8: Create `components/charts.js` — Chart.js wrapper functions**

```js
import Chart from 'chart.js/auto'; // CDN global

export const Charts = {
  defaults: { responsive: true, maintainAspectRatio: false, animation: { duration: 700, easing: 'easeOutQuart' }, plugins: { legend: { labels: { font: { family: 'Work Sans' } } } } },
  init() { Chart.defaults.set(Chart.defaults); if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { Chart.defaults.animation = false; } },
  destroy(ctx) { if (ctx.chart) { ctx.chart.destroy(); ctx.chart = null; } },
  doughnut(ctx, data, options = {}) { this.destroy(ctx); ctx.chart = new Chart(ctx, { type: 'doughnut', data, options: { ...this.defaults, ...options } }); },
  bar(ctx, data, options = {}) { this.destroy(ctx); ctx.chart = new Chart(ctx, { type: 'bar', data, options: { ...this.defaults, ...options } }); },
  line(ctx, data, options = {}) { this.destroy(ctx); ctx.chart = new Chart(ctx, { type: 'line', data, options: { ...this.defaults, ...options } }); }
};
```

- [ ] **Step 9: Create `app.js` — central orchestrator**

```js
import { Data } from './data.js';
import { Router } from './router.js';
import { Modal } from './components/modal.js';
import { Toast } from './components/toast.js';
import { Charts } from './components/charts.js';
import * as Views from './views/index.js';

const App = {
  state: { currentView: 'dashboard', data: null },
  async init() {
    document.documentElement.classList.remove('no-js');
    Toast.init();
    Charts.init();
    this.state.data = Data.load();
    Router.init(view => this.navigate(view));
    this.render();
  },
  navigate(view) { this.state.currentView = view; this.render(); },
  render() {
    const view = Views[this.state.currentView];
    if (view) view.render(this.state.data, this);
  },
  save(data) { this.state.data = data; Data.save(data); this.render(); }
};

App.init();
window.App = App; // for console debugging
```

- [ ] **Step 10: Create `views/index.js` — barrel export for all views**

```js
export * from './dashboard.js';
export * from './transactions.js';
export * from './budgets.js';
export * from './goals.js';
export * from './insights.js';
export * from './categories.js';
export * from './settings.js';
```

- [ ] **Step 11: Verify HTML validates and loads without errors**

Run: `npx html-validate index.html` → Exit 0  
Open `index.html` in browser → No console errors, navigation works

- [ ] **Step 12: Commit**

```bash
git add index.html styles.css app.js data.js router.js utils.js components/ views/index.js
git commit -m "feat: scaffold project structure with core modules"
```

---

### Task 2: Dashboard View

**Files:**
- Create: `views/dashboard.js`

**Interfaces:**
- Consumes: `App.state.data`, `App.save()`, `Charts`, `fmt`, `Modal`, `Toast`
- Produces: `Views.dashboard.render(data, App)`

- [ ] **Step 1: Write failing test for dashboard render** — verify summary cards, chart, quick-add form exist

```js
// In browser console after load:
const data = App.state.data;
Views.dashboard.render(data, App);
console.assert(document.querySelectorAll('.stat-card').length === 4);
console.assert(document.querySelector('#spending-chart'));
console.assert(document.querySelector('#quick-add-form'));
```

- [ ] **Step 2: Implement `Views.dashboard.render(data, App)`**

```js
// Summary cards: Income, Expenses, Net, Savings Rate
// Spending by category: doughnut chart (Charts.doughnut)
// Budget progress: horizontal bars for top 5 categories
// Goals preview: progress rings for active goals
// Quick-add transaction: inline form (type select, category, amount, date, note, member)
// Event listeners: form submit → App.save(Data.addTransaction(...))
```

- [ ] **Step 3: Test in browser** — verify data updates, chart re-renders on transaction add

- [ ] **Step 4: Commit**

```bash
git add views/dashboard.js
git commit -m "feat: add dashboard view with summary, charts, quick-add"
```

---

### Task 3: Transactions View

**Files:**
- Create: `views/transactions.js`

**Interfaces:**
- Consumes: `App.state.data`, `App.save()`, `Data`, `fmt`, `Modal`, `Toast`
- Produces: `Views.transactions.render(data, App)`

- [ ] **Step 1: Write failing test** — verify table, filters, pagination, inline edit/delete

```js
Views.transactions.render(data, App);
console.assert(document.querySelector('#transactions-table'));
console.assert(document.querySelector('#filter-category'));
console.assert(document.querySelector('#filter-member'));
```

- [ ] **Step 2: Implement `Views.transactions.render(data, App)`**

```js
// Filter bar: month select, category multi-select, member multi-select, search
// Table: Date | Category | Member | Amount | Note | Actions
// Inline edit: click row → replace cells with inputs → save/cancel
// Delete: click trash → Modal.confirm → Data.deleteTransaction → App.save
// Pagination: 25 rows/page, prev/next
// Empty state: illustration + "Add your first transaction" button
```

- [ ] **Step 3: Test in browser** — CRUD works, filters persist, pagination correct

- [ ] **Step 4: Commit**

```bash
git add views/transactions.js
git commit -m "feat: add transactions view with CRUD, filters, pagination"
```

---

### Task 4: Budgets View

**Files:**
- Create: `views/budgets.js`

**Interfaces:**
- Consumes: `App.state.data`, `App.save()`, `Data`, `fmt`, `Modal`, `Toast`
- Produces: `Views.budgets.render(data, App)`

- [ ] **Step 1: Implement budget grid with progress bars, inline budget editing**

```js
// Grid of expense categories with: icon, name, spent, budget, progress bar
// Progress bar color: green <70%, amber 70-90%, red >90%
// Click budget → inline input to edit → save
// "Set Budget" for categories without one
// Alert banner if any category over budget
// Monthly selector (defaults to current month)
```

- [ ] **Step 2: Test** — progress bars accurate, edits persist, over-budget highlighted

- [ ] **Step 3: Commit**

```bash
git add views/budgets.js
git commit -m "feat: add budgets view with progress bars and inline editing"
```

---

### Task 5: Goals View

**Files:**
- Create: `views/goals.js`

**Interfaces:**
- Consumes: `App.state.data`, `App.save()`, `Data`, `fmt`, `Modal`, `Toast`, `Charts` (for progress rings)
- Produces: `Views.goals.render(data, App)`

- [ ] **Step 1: Implement goal cards with SVG progress rings, CRUD**

```js
// Each goal: name, target, current, progress ring (SVG), projected completion date
// Progress ring: stroke-dasharray animation (respects reduced-motion)
// Add goal: Modal with form (name, target, deadline, member)
// Edit/Delete: inline actions
// Empty state: "Create your first savings goal"
// Projected date: current + (remaining / monthly_savings_rate)
```

- [ ] **Step 2: Test** — rings animate, CRUD works, projected dates reasonable

- [ ] **Step 3: Commit**

```bash
git add views/goals.js
git commit -m "feat: add goals view with progress rings and CRUD"
```

---

### Task 6: Insights View

**Files:**
- Create: `views/insights.js`

**Interfaces:**
- Consumes: `App.state.data`, `Charts`, `fmt`, `Data`
- Produces: `Views.insights.render(data, App)`

- [ ] **Step 1: Implement four charts with Chart.js**

```js
// 1. Category Pie (expenses only) — Charts.doughnut
// 2. Income vs Expense Bar (last 6 months) — Charts.bar
// 3. Net Worth Trend Line (cumulative) — Charts.line
// 4. Member Comparison Stacked Bar — Charts.bar
// Month range selector: 3M, 6M, 12M, All
// Responsive: charts resize on container change
// Empty states when insufficient data
```

- [ ] **Step 2: Test** — all 4 charts render, range selector updates data, no memory leaks

- [ ] **Step 3: Commit**

```bash
git add views/insights.js
git commit -m "feat: add insights view with 4 Chart.js visualizations"
```

---

### Task 7: Categories & Settings Views

**Files:**
- Create: `views/categories.js`
- Create: `views/settings.js`

**Interfaces:**
- Consumes: `App.state.data`, `App.save()`, `Data`, `Modal`, `Toast`, `fmt`
- Produces: `Views.categories.render()`, `Views.settings.render()`

- [ ] **Step 1: Categories view — CRUD with icon/color picker**

```js
// List all categories (income + expense)
// Add: Modal with name, type (income/expense), icon select (Lucide names), color picker, default budget
// Edit/Delete inline
// Cannot delete if transactions exist (show warning)
// Drag to reorder (optional)
```

- [ ] **Step 2: Settings view — app preferences, export/import, danger zone**

```js
// Currency select (USD, EUR, GBP, etc.) → Intl.NumberFormat
// Month start day (1-28) → affects monthly calculations
// Theme: Light / Dark / System → updates CSS custom property
// Family mode toggle → shows member filter in other views
// Export Data: downloads JSON file
// Import Data: file input → Modal.confirm → Data.import → App.save
// Clear All Data: Modal.confirm (type "DELETE") → Data.reset → App.save
```

- [ ] **Step 3: Test** — all settings persist, export/import round-trip works, clear data resets

- [ ] **Step 4: Commit**

```bash
git add views/categories.js views/settings.js
git commit -m "feat: add categories and settings views with export/import"
```

---

### Task 8: Navigation, Responsive Layout & Polish

**Files:**
- Modify: `index.html` (add sidebar, mobile tab bar)
- Modify: `styles.css` (layout, responsive breakpoints)
- Modify: `app.js` (active nav highlighting)

**Interfaces:**
- Consumes: All views, `Router.current`
- Produces: Working navigation at all breakpoints

- [ ] **Step 1: Implement desktop sidebar (≥1024px) with Lucide icons, active state**

```html
<nav id="sidebar" class="fixed inset-y-0 left-0 w-72 bg-white border-r" role="navigation" aria-label="Main navigation">
  <ul class="space-y-1 p-4">
    <li><a href="#dashboard" data-view="dashboard" class="nav-link flex items-center gap-3 px-3 py-2 rounded-lg">...</a></li>
    ...
  </ul>
</nav>
<main id="main" class="lg:ml-72 min-h-screen">...</main>
```

- [ ] **Step 2: Implement mobile bottom tab bar (≤767px) with 5 tabs**

```html
<footer class="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t" role="navigation" aria-label="Primary">
  <nav class="flex justify-around py-2">
    <a href="#dashboard" data-view="dashboard" class="tab-item flex flex-col items-center gap-1 px-3 py-2">...</a>
    ...
  </nav>
</footer>
```

- [ ] **Step 3: Add responsive CSS — sidebar collapse, content padding, chart containers**

```css
@media (min-width: 1024px) { #main { margin-left: 18rem; } }
@media (max-width: 767px) { #main { padding-bottom: 5rem; } .chart-container { height: 250px; } }
```

- [ ] **Step 4: Add active navigation highlighting in `app.js` render()**

```js
document.querySelectorAll('[data-view]').forEach(el => {
  el.classList.toggle('active', el.dataset.view === this.state.currentView);
});
```

- [ ] **Step 5: Test at 375px, 768px, 1024px, 1440px** — no horizontal scroll, navigation accessible

- [ ] **Step 6: Commit**

```bash
git add index.html styles.css app.js
git commit -m "feat: add responsive navigation and layout polish"
```

---

### Task 9: Accessibility, Dark Mode & Final Verification

**Files:**
- Modify: `styles.css`, `components/modal.js`, `views/*.js`

**Interfaces:**
- Consumes: All previous tasks
- Produces: WCAG AA compliant app

- [ ] **Step 1: Audit and fix focus states, ARIA labels, semantic HTML**

```css
/* Ensure all interactive elements have :focus-visible */
button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible {
  outline: 2px solid var(--primary); outline-offset: 2px;
}
```

- [ ] **Step 2: Verify modal focus trap, ESC close, backdrop click**

- [ ] **Step 3: Test dark mode** — toggle in settings, `prefers-color-scheme` respected

- [ ] **Step 4: Test reduced motion** — DevTools → Rendering → Emulate `prefers-reduced-motion: reduce` → charts static, transitions instant

- [ ] **Step 5: Keyboard navigation audit** — Tab through entire app, no traps

- [ ] **Step 6: HTML validation** — `npx html-validate index.html` → Exit 0

- [ ] **Step 7: Test localStorage quota** — fill storage → verify toast error

- [ ] **Step 8: Test export/import round-trip** — export, clear, import → data restored

- [ ] **Step 9: Commit final**

```bash
git add .
git commit -m "feat: accessibility, dark mode, reduced motion, final verification"
```

---

### Task 10: Demo Data Polish & README

**Files:**
- Modify: `data.js` (enhance seed data)
- Create: `README.md`

**Interfaces:**
- Consumes: Complete app
- Produces: Polished demo, documentation

- [ ] **Step 1: Enhance `DEFAULT_DATA` with 3 months of realistic transactions**

```js
// Generate ~150 transactions across 3 months, 3 members, all categories
// Realistic amounts, dates, notes
```

- [ ] **Step 2: Create `README.md` with project overview, features, usage**

```md
# Family Budget Tracker Demo
Static, zero-backend budget tracker running entirely in the browser.
Open `index.html` to run. Data persists in localStorage.
Features: Transactions, Budgets, Goals, Insights, Family sharing (simulated).
```

- [ ] **Step 3: Final browser test** — fresh incognito window, verify first-load experience

- [ ] **Step 4: Commit**

```bash
git add data.js README.md
git commit -m "chore: enhance demo data and add README"
```