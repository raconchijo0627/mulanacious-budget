# Design: Scroll Motion & Micro-Animations

## Intent & Why
Add modern motion to the Family Budget Tracker landing page so content reveals progressively as the user scrolls, creating a premium, app-store feel without adding dependencies or sacrificing accessibility.

## Goals
- Sections fade/slide up into view as they enter the viewport
- Child items within sections stagger (cascade) for polish
- Respect `prefers-reduced-motion` (already in CSS — no animation for reduced-motion users)
- Zero new dependencies (vanilla JS + CSS)
- Keep HTML-validate passing and WCAG AA intact

## Non-Goals
- No parallax that shifts layout on hover (anti-pattern per design system)
- No continuous bounce or looping animations (anti-pattern)
- No GSAP or heavy libraries (keep stack lightweight)
- No horizontal scroll or layout shift

## Approach: Intersection Observer + CSS (Approach A)
Recommended over:
- **GSAP ScrollTrigger**: ~50KB dependency, overkill for this page
- **Tailwind-only scroll classes**: Less control over stagger/easing, more verbose markup
- **CSS scroll-driven animations**: Unsupported in Firefox/Safari

### What gets built
1. **CSS**: `.reveal` base state (opacity 0, translateY 24px), `.reveal.visible` (opacity 1, translateY 0), 700ms ease transition. `.reveal-child` stagger delays via inline style or nth-child.
2. **JS**: IntersectionObserver, threshold 0.1, adds `.visible` class when element enters viewport. One observer, all `.reveal` targets.
3. **Markup**: Add `class="reveal"` to section wrappers; `class="reveal-child"` to feature cards, screenshot cards, testimonial cards, CTA buttons/forms.
4. **Reduced motion**: Existing `prefers-reduced-motion` block sets transitions to 0ms; observer can skip adding `.visible` (content stays visible) — content remains accessible either way.

## Files Touched
- `index.html` — add `reveal`/`reveal-child` classes, update `<script>` block
- `docs/superpowers/specs/2026-12-02-scroll-motion-design.md` — this doc (new)

## Calls Made (my decisions)
- Stagger children by 100ms using `transition-delay` via inline `style` on each child
- Threshold 0.1 (10% visible before trigger)
- Reveal runs once (no re-trigger on scroll up)
- Phone mockup and screenshots get a subtle `scale` variant on reveal

## Left to Builder
None — design is complete pending approval.
