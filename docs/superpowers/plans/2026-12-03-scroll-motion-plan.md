# Scroll Motion & Micro-Animations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add scroll-triggered reveal animations (fade/slide up + stagger) to all page sections using Intersection Observer + CSS, respecting `prefers-reduced-motion` and keeping zero dependencies.

**Architecture:** Vanilla JS IntersectionObserver (single instance) observing all `.reveal` elements. CSS handles animation states (`.reveal` → `.reveal.visible`). Stagger achieved via `transition-delay` on `.reveal-child` elements.

**Tech Stack:** HTML5, Tailwind CSS (CDN), Google Fonts, Lucide Icons (CDN), vanilla ES6 JS

**Spec:** `/Users/spm/Documents/Default Project/docs/superpowers/specs/2026-12-02-scroll-motion-design.md`

## Global Constraints

- No emojis as icons (use SVG: Heroicons/Lucide) — already satisfied
- `cursor-pointer` on all clickable elements — already satisfied
- Hover states with smooth transitions (150-300ms) — already satisfied
- Light mode: text contrast 4.5:1 minimum — already satisfied
- Focus states visible for keyboard navigation — already satisfied
- `prefers-reduced-motion` respected — already in CSS, must not break
- Responsive: 375px, 768px, 1024px, 1440px — already satisfied
- All images have alt text — already satisfied
- Form inputs have labels — already satisfied
- Color is not the only indicator — already satisfied
- Borders visible in both light/dark mode — already satisfied
- No horizontal scroll on mobile — already satisfied
- Consistent max-width container (1440px) — already satisfied
- Zero new dependencies (CDN-only stack) — must maintain
- HTML-validate must pass (exit code 0) — must maintain

## Review Focus

| Input / Condition | Expected Behavior |
|-------------------|-------------------|
| `prefers-reduced-motion: reduce` | No transitions/animations; content immediately visible (opacity 1, no transform) |
| JavaScript disabled | Content still visible (`.reveal` base state should be visible without JS — use `opacity: 1` in noscript or default visible) |
| Mobile 375px viewport | No layout shift; stagger still works; touch scroll doesn't misfire observer |
| Fast scroll / low-end device | Observer threshold 0.1 prevents missed triggers; `once: true` or class guard prevents re-trigger |
| Keyboard navigation (Tab) | Focus states unaffected; animated elements don't trap focus |

---

### Task 1: Add CSS Reveal Classes & Stagger Utilities

**Files:**
- Modify: `index.html` (lines 17-93 `<style>` block)

**Interfaces:**
- Consumes: Existing CSS custom properties, `prefers-reduced-motion` media query
- Produces: `.reveal`, `.reveal.visible`, `.reveal-child` classes for markup to use

- [ ] **Step 1: Add reveal CSS to `<style>` block**

```css
/* In <style> block, after existing rules */
.reveal {
  opacity: 0;
  transform: translateY(24px);
  transition: opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
}
.reveal.visible {
  opacity: 1;
  transform: none;
}
.reveal-child {
  opacity: 0;
  transform: translateY(20px);
  transition: opacity 0.6s cubic-bezier(0.16, 1, 0.3, 1), transform 0.6s cubic-bezier(0.16, 1, 0.3, 1);
}
.reveal.visible .reveal-child {
  opacity: 1;
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  .reveal, .reveal-child {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
}
/* Ensure content visible if JS fails to load */
.no-js .reveal, .no-js .reveal-child {
  opacity: 1;
  transform: none;
}
```

- [ ] **Step 2: Add `<html class="no-js">` and remove it via JS** — ensures content visible if JS disabled

```html
<html lang="en" class="no-js">
<script>document.documentElement.classList.remove('no-js');</script>
```

- [ ] **Step 3: Verify HTML validates**

Run: `npx html-validate index.html`
Expected: Exit code 0

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: add CSS reveal classes and no-js fallback"
```

---

### Task 2: Add Intersection Observer JavaScript

**Files:**
- Modify: `index.html` (lines 285-289 `<script>` block)

**Interfaces:**
- Consumes: DOM with `.reveal` elements, Lucide `lucide.createIcons()` call
- Produces: Single `IntersectionObserver` instance that adds `.visible` class to observed elements

- [ ] **Step 1: Replace existing `<script>` block with observer + Lucide init**

```html
<script>
  // Remove no-js class immediately
  document.documentElement.classList.remove('no-js');

  // Intersection Observer for scroll reveals
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target); // animate once
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  } else {
    // Reduced motion: make all reveal elements immediately visible
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
  }

  // Lucide icons
  if (typeof lucide !== 'undefined') {
    lucide.createIcons();
  }
</script>
```

- [ ] **Step 2: Verify HTML validates**

Run: `npx html-validate index.html`
Expected: Exit code 0

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: add Intersection Observer for scroll reveals"
```

---

### Task 3: Apply Reveal Classes to Page Sections

**Files:**
- Modify: `index.html` (section wrappers and child elements)

**Interfaces:**
- Consumes: `.reveal`, `.reveal.visible`, `.reveal-child` from Task 1
- Produces: Animated sections on scroll

- [ ] **Step 1: Add `class="reveal"` to each section wrapper**

Target sections (in order):
1. Screenshots Carousel section (line 132)
2. Features section (line 165)
3. Testimonials section (line 191)
4. Final CTA section (line 253)

```html
<section class="container py-20 px-4 sm:px-6 lg:px-8 bg-white reveal">
```

- [ ] **Step 2: Add `class="reveal-child"` with inline stagger delays to grid children**

For each grid container, add stagger via `style="transition-delay: {N}ms"`:

- Screenshots: 3 cards → 0ms, 100ms, 200ms
- Features: 3 cards → 0ms, 100ms, 200ms
- Testimonials: 3 cards → 0ms, 100ms, 200ms
- CTA: form (0ms), App Store button (100ms), Play Store button (200ms)

Example:
```html
<div class="reveal-child" style="transition-delay: 0ms">
<div class="reveal-child" style="transition-delay: 100ms">
<div class="reveal-child" style="transition-delay: 200ms">
```

- [ ] **Step 3: Verify HTML validates**

Run: `npx html-validate index.html`
Expected: Exit code 0

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "feat: apply reveal classes to all sections with stagger"
```

---

### Task 4: Final Verification & Polish

**Files:**
- Modify: `index.html` (if needed)

**Interfaces:**
- Consumes: All previous tasks
- Produces: Production-ready page

- [ ] **Step 1: Test reduced-motion**

1. Open DevTools → Rendering → Emulate `prefers-reduced-motion: reduce`
2. Reload page → all content immediately visible, no animation
3. Verify no layout shift

- [ ] **Step 2: Test responsive breakpoints**

Resize to 375px, 768px, 1024px, 1440px → verify:
- No horizontal scroll
- Stagger timing feels natural
- Cards don't overlap

- [ ] **Step 3: Test keyboard navigation**

Tab through page → focus states visible on all interactive elements, no focus trapping

- [ ] **Step 4: Run HTML validation**

Run: `npx html-validate index.html`
Expected: Exit code 0

- [ ] **Step 5: Commit final**

```bash
git add index.html
git commit -m "chore: final scroll motion verification and polish"
```