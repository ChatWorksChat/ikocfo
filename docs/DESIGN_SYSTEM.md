# Design System

Source of truth for values: `src/index.css` (`:root` tokens). This file records what exists. Items marked OPEN have not been decided or catalogued.

## 1. Design Direction
Style: Light, glass-style panels on a pale lilac background.
Mood: OPEN - not written down.
Design Principles:
- Numbers are the content: right-align and use a monospace face for amounts in tables.
- Every figure the user may challenge has its working visible (daily schedule, notes).
- OPEN - further principles.

## 2. Brand
Brand Name: IKO CFO
Logo: `public/logo.png`. Usage rules OPEN.
Brand Voice: Tagline "Know Your True Overdraft Cost". Voice rules OPEN.

## 3. Color Palette
Primary: #8458a3 (light #a07bbe, dark #6a4585)
Secondary: #e86060
Background: #f9f9ff
Surface: #ffffff
Text: #161616
Muted Text: #888888 (light text #555555)
Border: #e0dce6
Success: #2ecc71
Warning: #f39c12
Error: #e74c3c
Footer: #38454E
Charges highlight (daily audit table): #9333ea. This is an inline value, not a token. OPEN - promote to a token or replace with the primary.

## 4. Typography
Font Family: Lato, then system sans-serif.
Heading Font: same.
Body Font: same.
Scale (tokens): xs 0.75rem, sm 0.875rem, base 1rem, lg 1.125rem, xl 1.25rem, 2xl 1.5rem, 3xl 2rem, 4xl 2.5rem.
H1 / H2 / H3 / Body / Small mapping: OPEN - not catalogued.

## 5. Spacing
Base Unit: OPEN - no spacing tokens exist; components use inline values.
Layout: max width 1200px, header height 70px.

## 6. Border Radius
Small: 6px
Medium: 10px
Large: 16px
Extra large: 24px

## 7. Shadows
Small: 0 1px 3px rgba(132, 88, 163, 0.08)
Medium: 0 4px 12px rgba(132, 88, 163, 0.12)
Large: 0 8px 30px rgba(132, 88, 163, 0.16)
Glass panels: background rgba(255, 255, 255, 0.7), border rgba(132, 88, 163, 0.15), blur 12px.

## 8. Buttons
OPEN - not catalogued. Reuse the existing button classes in `src/index.css` and `src/App.css`; do not add new button styles.

## 9. Inputs
OPEN - not catalogued. New inputs (e.g. rate-change rows) must reuse the markup and classes of the existing nominal-rate and period fields in `StatementPreview.jsx`.

## 10. Cards
OPEN - not catalogued. Reuse existing card and breakdown classes.

## 11. Navigation
Header: `src/components/Header.jsx`, fixed height 70px.
Sidebar: none.
Mobile Navigation: OPEN - not checked.

## 12. States
Loading: `LoadingSpinner.jsx`.
Error: inline error text set through the page's `error` state.
Result status: `STATUS_CONFIG` in `CalculationResults.jsx` (matches / review / discrepancy).
Empty, Success, Disabled: OPEN - not catalogued.

## 13. Icons
Icon Library: `public/icons.svg` sprite.
Default Size and Style: OPEN.

## 14. Responsive Design
OPEN - breakpoints not catalogued. The daily audit table must stay horizontally scrollable on narrow screens.

## 15. Accessibility
- Use semantic HTML
- Maintain sufficient contrast
- Support keyboard navigation
- Provide visible focus states
- Provide accessible labels
- Do not rely only on color (the charges column must also show the amount, not just the purple highlight)

## 16. Rules for the interest results screens
- Amounts: `formatCurrency(value, currency)`; never hand-format.
- A reversed charge shows as a negative charge for the day.
- Data-quality notes are plain sentences under the daily schedule, in muted text at the xs size.
- Excel and PDF exports carry the same columns and totals as the on-screen table.
