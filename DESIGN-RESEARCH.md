# Selos design research — V1 dashboard redesign (2026-12-27)

Sam's brief: research POS dashboards on Pinterest / Behance / Dribbble and real
products; current V0 reads like "AI slop". Wants a realistic human-made
dashboard, very beautiful and creative, unique, tabs and/or icons, possibly
floating navigation. **No gradients** until branding. Dense-but-calm, built for
a cashier standing at a counter 10 hours a day.

## What the research actually shows

### Real products (Square, Shopify POS, Lightspeed, Toast)
- Square moved to a **bottom tab bar** for main tools and Keypad / Library /
  Favorites tabs at checkout; the item grid is customisable, tiles can show
  stock counts, categories, discounts and shortcuts. Navigation is thumb-first,
  not a SaaS sidebar. Source: https://squareup.com/us/en/the-bottom-line/inside-square/square-pos-redesign
  and https://squareup.com/help/us/en/article/8334-set-up-item-grid
- Shopify POS uses a **smart grid** of clearly labelled tiles, employee
  profiles that gate actions, and the same UI language across phone, tablet
  and terminal; bottom navigation + top search on mobile, generous touch
  spacing. Sources: https://www.shopify.com/blog/pos-ui and
  https://www.shopify.com/blog/pos-system-design
- Lightspeed balances comprehensiveness with logical top-level categories
  (Sales, Inventory, Customers, Reports), quick-access buttons + search at the
  till, denser back office on desktop, simplified mobile. Source:
  https://nextsprints.com/guide/lightspeed-commerce-product-teardown-analysis
- Toast-style restaurant POS research: category-first navigation, colour
  codes that match the physical menu, 48px+ targets, large item type, smaller
  prices, manager metrics always visible. Source:
  https://contra.com/p/OObqOLFs-pos-sistem-app-uxui-design

### Behance / Dribbble / Pinterest-style case studies and kits
- FreshMart POS (supermarket concept, 32 screens): catalogue left, live order
  right; one search for name/barcode/PLU; category chips; quantity steppers on
  every line; subtotal/discount/tax/total always visible; **colour reserved
  for meaning** — one action colour, green/amber/red only for status; mobile
  collapses to single column + bottom nav. Source:
  https://www.punyajayarajan.in/projects/freshmart-pos/
- CashCade (Behance POS CRM): dashboard = key metrics + sales trend + an
  actionable table; sales screen optimised for refunds/history/drafts;
  inventory with categories, adjustments, history. Source:
  https://www.behance.net/gallery/219665143/CashCade-POS-CRM-UXUI-Design?locale=en_US
- POSNova checklist (Dribbble-kit critique): **numeric legibility beats
  decoration** — tabular figures, line amounts ≥20px right-aligned, grand
  total ≥40px, ≥7:1 contrast (grey secondary text disappears under shop
  fluorescents); fixed register skeleton (grid left, ticket right, payment
  pinned to ticket bottom); 56px product tiles, 64px payment targets;
  awkward states are the real checklist (empty ticket, out of stock, split
  payment, void gated by role, offline queue count, printer error); cashier
  view ~12 interactive elements, back office can carry ~40. Source:
  https://dpopstudio.co/blog/pos-dashboard-ui-kit-checklist-register-patterns-posnova
- Operator-first POS essay: design for the thousandth use, not the first;
  chrome never competes with the cart; tabular numbers never truncated;
  **state-only colour** so peripheral vision does the monitoring;
  keyboard-first (barcode scanners are keyboards); one component vocabulary
  across till/checkout/owner surfaces; animation 150–250ms, state changes
  only. Source: https://portfolio-wod3.vercel.app/blog/designing-ui-for-repetitive-retail-work
- Counter ergonomics guides: ≥48×48px targets (64px for CASH/CARD/PRINT),
  grand total dominant and readable at 2–3 feet, no modal interruptions
  during item entry, guardrails on voids. Source:
  https://www.mysuperbiller.com/blog/pos-ui-design-principles-fast-retail-billing
- What to avoid, seen repeatedly in template kits (e.g. Tillora): indigo/navy
  palettes, **gradient card surfaces**, glassy KPI cards, emoji product
  tiles, generic admin-sidebar SaaS look. Pretty in a screenshot, slow and
  forgettable at a real counter — exactly the "AI slop" Sam rejected.
  Source (as anti-reference): https://thememag.com/tillora-pos-and-retail-management-admin-dashboard-html-template/

### Patterns worth stealing
1. Fixed register skeleton: catalogue left, ticket right, payment pinned.
2. Bottom/floating tab navigation (Square, Shopify mobile, FreshMart mobile).
3. Category chips/tabs + one search field for name/barcode/PLU.
4. Tabular figures everywhere money appears; total huge.
5. Colour = meaning only. One action colour; status colours never decorate.
6. Big targets: ≥56px tiles, ≥64px payment actions.
7. Offline state + unsynced queue count always visible.
8. Role-gated voids/discounts (manager PIN), not hidden buttons.
9. Two densities, one system: calm sparse till, denser owner back office.

## Three creative directions considered

### A. "Counter Paper" — ledger & receipt (CHOSEN)
Warm receipt-paper cream background, ink-black text, flat deep market-green
and signal-orange accents, hairline ledger rules instead of floating cards,
serif display type for headings, tabular mono for every number. Navigation is
a **floating pill dock** (icon + label tabs) detached from the edges — bottom
centre on mobile, floating left rail on desktop. Product tiles are printed
price-tag style: category colour band, two-letter monogram (no emoji), name,
barcode, big price, stock line. The ticket looks like a real paper receipt
with torn-edge perforation. Feels like a beautiful printed artefact a human
designed for a shop, not a SaaS template.

### B. "Night Till" — dark operator console
Near-black surfaces, one acid accent, huge mono totals, keyboard-first,
state-only colour. Gorgeous and fast for bars/restaurants at night, but
wrong for a bright supermarket, harder on cheap screens in sunlight, and
dark-mode-everything is its own cliché now.

### C. "Market Colour" — category colour-blocking
Each category owns a flat colour (food, drinks, dairy, household…), tiles and
tabs colour-blocked like market stalls / danfo livery. Very Nigerian, very
memorable, but risks visual noise at 10-hour exposure and fights the
colour-equals-state rule; kept as an accent inside Direction A (category
bands) rather than the whole system.

## Chosen: A. Counter Paper, with a dash of C
Why: it is the only direction that is simultaneously (1) unmistakably
human-made and ownable before branding, (2) flat colour only, zero gradients,
(3) calm under fluorescent light for a full shift, (4) fast — fixed skeleton,
big targets, tabular numbers, keyboard friendly, and (5) creative in the
places Sam asked: floating tab dock with icons, receipt-style ticket,
price-tag tiles. Category colour bands borrow Market Colour's joy without
the noise. Final brand colours/type can swap tokens later without layout
changes.

### Design tokens (pre-brand, flat only)
- Paper `#F6F1E7`, panel `#FFFDF8`, ink `#1B1712`, muted ink `#6E6455`
- Market green `#14532D` (primary action), signal orange `#E4572E` (attention/CTA accent)
- Status only: ok `#1E7A46`, warn `#B7791F`, danger `#B3261E`
- Ledger line `#E3D9C6`; radius small (10–14px), shadows minimal and warm
- Type: Georgia/serif display, system sans UI, ui-monospace tabular figures


## V2 proof (2026-12-27) — Sam's references win

Sam rejected Counter Paper (too cramped, not an OS/system) and supplied the
formula himself: Bitepoint restaurant POS (payment modal, amber accent),
Whale Loans (monochrome calm), restaurant POS payment (big numpad), and
Fenco finance dashboard (floating dark icon rail, rounded light canvas,
"Hello, [name]", statistics + mini bars, coloured feature card, analytics
gauge, last transactions, split bars, dark promo card).

V2 proof = dashboard home (Fenco feel) + till/payment modal (Bitepoint feel),
one system. Tokens: canvas #F4F5F7 on #E4E6EB, white panels radius 20-26px,
ink #14161A, muted #6B7280, ONE flat amber accent #FFC21C (hover #F5B400),
Inter Variable, tabular numbers, huge calm totals, no gradients anywhere.
Other screens inherit tokens only; full rollout waits for Sam's approval.

## V2 rollout (2026-12-27) — approved, every screen

Sam approved the proof ("Love thiss"). The system now covers Stock, Credit
book, Reports, Shift & drawer, Login/PIN (dark brand panel + PIN pad),
receipt modal, manager approval and the owner-only lock, plus a floating
bottom dock on mobile. Page pattern: huge title + muted subline, stat cards
(one amber feature card per screen), spacious rows instead of dense tables,
amber primary action, ink secondary, flat colour only. Verified with
scripts/screenshot-v2-rollout.mjs: 10 screens x desktop/tablet/mobile,
pay -> receipt and cashier-void -> manager-PIN flows exercised, console
errors 0. Screenshots in screenshots-v2-rollout/ (local only).
