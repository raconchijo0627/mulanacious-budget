# Design System: Family Budget Tracker Landing Page

## Pattern: App Store Style Landing
Conversion: Show real screenshots. Include ratings (4.5+ stars). QR code for mobile. Platform-specific CTAs throughout.

Sections:
1. Hero with device mockup
2. Screenshots carousel
3. Features with icons
4. Reviews/ratings
5. Download CTAs (App Store + Play Store)

## Style: Exaggerated Minimalism
Keywords: Bold minimalism, oversized typography, high contrast, negative space, loud minimal, statement design

Best For: Fashion, architecture, portfolios, agency landing pages, luxury brands, editorial

Performance: ⚡ Excellent | Accessibility: ✓ WCAG AA

## Colors
- Primary: #0EA5E9 (Sky blue - trust)
- Secondary: #38BDF8 (Lighter blue)
- CTA: #F97316 (Warm orange - action)
- Background: #F0F9FF (Very light cyan)
- Text: #0C4A6E (Deep blue-gray - readability)
- Notes: Sky blue trust + warm CTA contrast

## Typography
- Font: Outfit / Work Sans
- Google Fonts: https://fonts.google.com/share?selection.family=Outfit:wght@300;400;500;600;700|Work+Sans:wght@300;400;500;600;700
- CSS Import: @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Work+Sans:wght@300;400;500;600;700&display=swap')
- Mood: geometric, modern, clean, balanced, contemporary, versatile
- Best For: General purpose, portfolios, agencies, modern brands, landing pages

## Key Effects
- font-size: clamp(3rem 10vw 12rem), font-weight: 900, letter-spacing: -0.05em, massive whitespace
- Testimonial carousel animations
- Logo grid fade-in
- Stat counter animations (number count-up)
- Review star ratings

## Anti-patterns to Avoid
- Complex navigation + Hidden contact info
- Emoji icons (use SVG: Heroicons/Lucide instead)
- Scale transforms that shift layout on hover
- Continuous bounce animations (distracting, motion sickness)
- Form placeholder-only inputs (must have associated labels)
- No feedback after form submit

## Pre-Delivery Checklist
- [ ] No emojis as icons (use SVG: Heroicons/Lucide)
- [ ] cursor-pointer on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] prefers-reduced-motion respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] All images have alt text
- [ ] Form inputs have labels
- [ ] Color is not the only indicator
- [ ] Glass card light mode: bg-white/80 or higher opacity
- [ ] Borders visible in both light/dark mode
- [ ] No horizontal scroll on mobile
- [ ] Consistent max-width container

## UX Guidelines (from searches)
- Form labels must be associated with inputs (Do: label with for attribute or wrap input)
- Validate on blur for most fields (not just on submit)
- Show loading then success/error state after form submission
- Users should be able to skip tutorials
- Provide Skip and Back buttons
- Form fields ≤ 3 for best conversion rate
- Show real screenshots, not mockups only
- Include ratings (4.5+ stars)
- QR code for mobile download
- Platform-specific CTAs throughout

## Technical Stack
- HTML5 + Tailwind CSS
- Google Fonts (Outfit, Work Sans)
- Heroicons or Lucide for SVG icons
- Responsive design at 375px, 768px, 1024px, 1440px
- prefers-reduced-motion media query support