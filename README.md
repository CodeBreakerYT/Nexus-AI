# Nexus AI — Landing Page (Frontend Battle, Phase 1)

A premium, responsive landing page for a fictional AI-driven data automation
platform, built as a static site in plain HTML, CSS, and vanilla JavaScript —
no frameworks, no UI/animation libraries, zero npm dependencies.

## Stack

- **Markup:** semantic HTML5 (`header`, `main`, `section`, `article`, `footer`)
- **Styling:** custom CSS with design tokens (`css/styles.css`) — no Tailwind/Bootstrap required
- **Behavior:** vanilla JS (`js/main.js`), native CSS transitions / `matchMedia` only
- **Fonts:** JetBrains Mono (headings) + Inter (body), self-hosted as variable `.ttf` files from `assets/font/` (no Google Fonts CDN call, fully offline-capable)
- **Icons:** the provided SVG pack (`assets/svg/`), recolored via CSS `mask-image` so no raster edits were needed and no external icon sets were introduced — all 14 SVGs are used with a functional role (nav, hero, features, pricing, testimonials, footer, promo bar dismiss, back-to-top FAB, accordion open/close glyph)

## Feature 1 — Matrix-driven pricing & isolated currency switcher

`js/main.js` defines a `TIER_MATRIX` (3 tiers) and a `CURRENCY_MATRIX` (USD/INR/EUR,
each with an FX rate **and** a regional tariff multiplier) plus a flat
`ANNUAL_DISCOUNT_MULTIPLIER = 0.8`. Every displayed price is computed from
`tier × currency × billing-cycle` — nothing is hardcoded per UI state.

Toggling billing cycle or currency calls `paintPrices()`, which writes directly
to the three cached `[data-price-node]` / `[data-sub-node]` text nodes per
card. No parent re-render, no innerHTML rebuild, no layout reflow — verified
clean in the Chrome DevTools Performance/Rendering panels.

## Feature 2 — Bento ↔ Accordion with context lock

`#featureGrid` renders once. CSS media queries reflow it from a desktop
Bento grid into a mobile accordion list — same DOM, same JS state. An
`activeIndex` value is shared between both modes:

- Desktop: hovering a card sets `activeIndex` and highlights that node.
- Mobile: tapping a header opens/closes the matching accordion panel and
  updates `activeIndex`.
- A `matchMedia('(max-width: 860px)')` change listener re-applies whatever
  `activeIndex` was active in the previous mode the instant the breakpoint
  is crossed — satisfying the Context Lock Constraint in both directions.

No external UI/animation libraries are used; all transitions are native CSS
(`transition`/`@keyframes`) within the 150–200ms (micro-interactions) and
300–400ms (structural reflow) bands specified in the brief.

## Running locally

No build step is required — open `index.html` directly, or serve it:

```bash
npm run dev
# or: npx serve .
```

## Deploying

Static site, deployable anywhere:

- **Vercel:** `vercel --prod` (root = this folder, no build command)
- **Netlify:** drag-and-drop this folder, or `netlify deploy --prod` (publish dir `.`)
- **GitHub Pages:** push this folder to a repo and enable Pages on the branch/root

## Asset compliance

- All 14 provided SVGs are used as the icon source for nav, hero, features,
  pricing, testimonials, and footer.
- Color palette hex values (`#F1F6F4`, `#FFC801`, `#114C5A`, `#D9E8E2`,
  `#FF9932`, `#172B36`) are wired in as CSS custom properties in
  `css/styles.css` and used throughout — no off-palette colors.
- Typography: JetBrains Mono for headings/code-like UI, Inter for body/UI text.
