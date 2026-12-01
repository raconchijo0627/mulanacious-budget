# Family Budget Tracker Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a high-converting, responsive landing page for a family budgeting app that drives freemium signups.

**Architecture:** Hybrid approach combining Approach B (Direct Conversion) and Approach C (Mobile-First App Store). Single-page HTML with Tailwind CSS, using Outfit/Work Sans typography and Sky Blue/Warm Orange color scheme.

**Tech Stack:** HTML5, Tailwind CSS, Google Fonts, Heroicons/Lucide

**Spec:** `/Users/spm/Documents/Default Project/design-system/MASTER.md`

## Global Constraints

- No emojis as icons - use SVG (Heroicons/Lucide)
- All clickable elements must have `cursor-pointer`
- Hover states must have smooth transitions (150-300ms)
- Light mode text contrast 4.5:1 minimum
- Focus states visible for keyboard navigation
- `prefers-reduced-motion` respected
- Responsive at 375px, 768px, 1024px, 1440px
- All images have alt text
- Form inputs must have labels
- Color not the only indicator
- Glass cards use bg-white/80 or higher opacity
- Borders visible in both modes
- No horizontal scroll on mobile
- Consistent max-width container

## Review Focus

- **Keyboard navigation**: All focus states must be visible and logical tab order
- **Reduced motion**: Animations must respect `prefers-reduced-motion`
- **Form validation**: Inline validation on blur, not just on submit
- **Responsive overflow**: No horizontal scroll at 375px width
- **Color contrast**: All text meets WCAG AA 4.5:1 minimum

---

### Task 1: HTML Structure & Global Styles

**Files:**
- Create: `index.html`

**Interfaces:**
- Produces: Base HTML structure with meta tags, fonts, and Tailwind CDN

- [ ] **Step 1: Create HTML boilerplate**

Create `index.html` with DOCTYPE, html, head (meta charset, viewport, title, Tailwind CDN, Google Fonts), and body skeleton.

- [ ] **Step 2: Add global CSS**

In `<style>` tag: import Google Fonts, set `font-family` to Outfit for headings, Work Sans for body, add `prefers-reduced-motion` media query.

- [ ] **Step 3: Verify structure**

Open in browser, confirm fonts load and no layout shift.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: create HTML structure with fonts and Tailwind"
```

---

### Task 2: Hero Section with Device Mockup

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: Global styles from Task 1
- Produces: Hero section with headline, subtext, lead magnet form, and phone mockup

- [ ] **Step 1: Build hero layout**

Create section with `min-h-screen`, flex center, container `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`. Left column: h1 with `text-5xl md:text-7xl font-black tracking-tight`, p subtext, form with label, input `h-10 px-3`, button with `bg-orange-500 hover:bg-orange-600 transition-colors duration-200 cursor-pointer`. Right column: phone mockup div with rounded corners and shadow.

- [ ] **Step 2: Add form semantics**

Wrap form in `<form>`, add `<label for="email" class="sr-only">Email address</label>`, input `id="email" type="email" required`, button `type="submit"`.

- [ ] **Step 3: Verify hero**

Check responsive: stacks on mobile, side-by-side on desktop.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: add hero section with lead magnet form and phone mockup"
```

---

### Task 3: Features Section with Icons

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: Hero section from Task 2
- Produces: Features grid with 3 columns, SVG icons

- [ ] **Step 1: Create features section**

Add section below hero with heading, 3-column grid `grid md:grid-cols-3 gap-8`. Each card: white bg, rounded-lg, shadow, SVG icon (Heroicons), h3, p.

- [ ] **Step 2: Add icons**

Use inline SVG for: chart icon, users icon, shield icon. All `w-12 h-12 text-sky-500`.

- [ ] **Step 3: Verify features**

Check grid stacks on mobile, icons render correctly.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: add features section with SVG icons"
```

---

### Task 4: Testimonials & Star Ratings

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: Features section from Task 3
- Produces: Testimonials grid with gold stars and avatars

- [ ] **Step 1: Build testimonials section**

Add section with heading, 3-column grid. Each card: quote text, 5 gold star SVGs, avatar circle with initials, name, role.

- [ ] **Step 2: Add star ratings**

Use SVG star icons `text-yellow-400`, fill currentColor.

- [ ] **Step 3: Verify testimonials**

Check layout and star visibility.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: add testimonials with star ratings"
```

---

### Task 5: Final CTA & Download Buttons

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: Testimonials from Task 4
- Produces: Sticky bottom CTA bar and download buttons

- [ ] **Step 1: Create final CTA section**

Add large CTA section with `bg-sky-500 text-white`, heading, paragraph, two buttons: App Store (black) and Play Store (black), each with `cursor-pointer transition-colors duration-200`.

- [ ] **Step 2: Add sticky bottom bar**

Add fixed bottom bar `fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-4`, hidden until scroll (JS optional), with mini CTA.

- [ ] **Step 3: Add QR code placeholder**

Add div for QR code `w-24 h-24 bg-white rounded`, with alt text "Scan to download".

- [ ] **Step 4: Verify CTA**

Check buttons have hover states, sticky bar doesn't overlap content.

- [ ] **Step 5: Commit**

```bash
git add index.html
git commit -m "feat: add final CTA with download buttons and QR code"
```

---

### Task 6: Accessibility & Polish

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: All previous tasks
- Produces: Fully accessible page with focus states

- [ ] **Step 1: Add focus states**

Add `focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2` to all interactive elements.

- [ ] **Step 2: Add skip link**

Add `<a href="#main" class="sr-only focus:not-sr-only">Skip to main content</a>` at body start, `id="main"` on main content.

- [ ] **Step 3: Verify accessibility**

Test keyboard tab order, focus visibility, screen reader labels.

- [ ] **Step 4: Final responsive check**

Test at 375px, 768px, 1024px, 1440px.

- [ ] **Step 5: Commit**

```bash
git add index.html
git commit -m "fix: add accessibility focus states and skip link"
```