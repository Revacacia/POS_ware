# Selos (working name) — Strategy

> Naming is **paused, not locked**. Candidates on the table: **Selos** (sell + OS,
> pronounced SELL-oss) and **Zelos** (zeal + OS). Rules from Sam: no Sam/Reva inside
> the brand, nothing local-capped, creative and international like Paystack, Stripe,
> Flutterwave, Sellismart. Domain snapshot 2026-12-27 (RDAP): selos.com/.app taken;
> selos.ng, selos.io, selos.co, getselos.com, selos.africa no record (likely free,
> confirm at registrar); zelos.io no record. CAC/trademark not yet checked.
> Do not print, buy, or brand-lock until Sam picks.

## Competitor teardown — Sellismart (sellismart.com)

All-in-one retail platform for Nigerian SMEs: POS, inventory, CRM, staff roles/time
tracking, expenses, online storefront, analytics, multi-branch. Targets supermarkets,
gadget stores, restaurants, fashion, laundromats. Offline sales recording with sync,
barcode, low-stock alerts, daily P&L. HQ Ilasamaja, Mushin, Lagos. CAC registered.

**Claims vs reality**
- Site: "10,000+ merchants", "all free, forever". Social post: pay-as-you-go.
  Aug–Dec screenshot: 5 states, ₦40M processed, 15,000 orders, team 2 → 7.
- 15k orders across supposedly 10k merchants = most merchants barely use it.
  The numbers don't agree with each other. Trust crack: real numbers, real shops,
  verifiable proof beats inflated claims.

**Weak spots**
1. **Too broad, no depth.** Supermarket + restaurant + fashion + laundromat at once
   means no vertical is truly built for. No visible expiry/FEFO, weighed goods,
   carton-vs-piece pricing, supplier credit — the things supermarket owners bleed from.
2. **Sloppy copy.** "How it works" repeats the same sync sentence three times;
   stats counters render zeros. If the marketing site is this careless, owners
   wonder about their money data.
3. **Pricing confusion.** "All free forever" vs pay-as-you-go. Nigerian owners have
   been burned by free-then-charged before.
4. **Web-first.** Offline is claimed, but it's an account-and-browser product.
   A downloadable desktop + mobile app is a real wedge: works when network dies,
   data lives in the shop, faster checkout, printer/scanner hardware support.

**Wider field (checked 2026-12-27):** Oja POS, Shoppa, Vendly, Tella, HazelOS,
VendOS, RetailOS, SellAm (Nigeria); ShopOS (Kenya/India/US), DukaOS (Kenya),
Vendora, Sellora, Stockr (international). Crowded with small players, none dominant.
Every obvious descriptive name is taken — hence coined-name direction.

## Positioning

**The operating system for selling.** Offline-first POS + inventory + staff + credit
+ owner reports, as a downloadable desktop and mobile app. Nigerian and
international from day one: multi-currency, per-country tax, pluggable payments
(Paystack/Flutterwave in NG, Stripe abroad). Broad eventually; supermarket-depth first.

Headline wedge: **"Network down? NEPA take light? You still sell."**
Offline-first is the headline, not a feature bullet.

## Beat-them wedges

1. **Supermarket depth they don't show:** expiry alerts + FEFO, carton/piece/unit
   pricing, supplier orders via WhatsApp, staff theft controls (shift reconciliation,
   void/discount approvals), owner daily summary on WhatsApp.
2. **Offline-first downloadable app** (desktop + mobile), data in the shop,
   hardware-ready (thermal printer, scanner, drawer).
3. **Transparent pricing** on the landing page. No "free forever" games.
4. **Proof over claims:** 5 real shops with names and faces beats "10,000+ merchants".
5. **International architecture from day one** so expansion is config, not a rewrite.

## Roadmap

### V0 — prototype (this repo, done)
PIN login (owner/cashier roles), fast checkout (search + barcode-scan simulated,
carton/piece), split payment cash/transfer/card/credit, receipt view/print,
inventory CRUD + low-stock + expiry alerts, shift open/close with cash
reconciliation, daily sales/profit report + owner summary, customer credit book
with limits, currency switcher (NGN/USD/GBP demo rates), per-country tax config
(NG VAT 7.5% / UK VAT 20% / US state), offline-first on-device data layer.

### V1 — sellable
Sync engine (multi-device, cloud backup), real barcode camera scanning, thermal
receipt printing (ESC/POS), WhatsApp receipts + owner nightly summary + credit
reminders, supplier purchase orders via WhatsApp, void/discount approval PINs,
product CSV import + preloaded Nigerian catalog, Paystack/Flutterwave payment
links, Electron/Tauri desktop build + Capacitor Android build, onboarding/migration
from Excel/notebook.

### V2 — platform
Online storefront from same inventory, multi-branch + stock transfers, other
verticals (pharmacy batch/NAFDAC, fashion variants, restaurant tables/KDS),
loyalty, advanced analytics (dead stock, reorder prediction), international
rollout (Stripe, more tax regimes, languages), API for banks/payment providers
(white-label, like SooqOS's model).

## Pricing hypothesis (transparent, to validate with shops)

- **Starter ₦3,000/mo** — 1 shop, 1 register, core POS + inventory + credit book.
- **Growth ₦7,500/mo** — staff roles, shift reconciliation, WhatsApp owner summary,
  expiry/FEFO, supplier orders.
- **Business ₦15,000/mo** — multi-branch, storefront, advanced analytics, priority support.
- International pricing in USD/GBP at local equivalents; annual = 2 months free.
- Free 14-day trial, no card. Prices printed on the site. No commission on sales.
  (Anchors: Vendly ~₦15,000/mo, VendaOne ₦2,500–10,000, Tella ₦2,500–4,900,
  RetailOS ₦3,000–7,500 — checked 2026-12-27.)

## Architecture notes

One React + TypeScript codebase. `base: './'` build loads from file:// inside
Electron/Tauri (desktop) and Capacitor (mobile) shells; PWA is the fallback.
Domain logic in `src/lib.ts` is framework-free and unit-tested. Data layer is
offline-first: on-device store now (localStorage), SQLite behind the same API on
desktop, append-only sales events + id/updatedAt records so the V1 sync engine
pushes/pulls deltas without UI changes. Payments and tax are config/pluggable
per country from day one.

## V1 update (2026-12-27)
Dashboard redesigned after Pinterest/Behance/Dribbble + Square/Shopify POS/
Lightspeed/Toast research (see DESIGN-RESEARCH.md). Direction: "Counter
Paper" — flat colour only, no gradients until branding, floating pill tab
dock, price-tag product tiles (no emoji), paper-receipt ticket, tabular mono
numbers, category tabs, F1–F5 till shortcuts.

V1 features shipped in prototype:
- Sync queue + pluggable server adapter (simulated server demo; queue count
  always visible, checkout never waits for network)
- WhatsApp owner daily summary + credit reminders via wa.me deep links
- Thermal receipt 58/80mm fixed-width ESC/POS-ready layout + print stylesheet
- Discount + void gated by manager (owner) PIN for cashiers, recorded on sale
- Weighed goods by kg (tomatoes, garri) with weight buttons + kg stock

### Accounts Sam needs to provide for production V1
1. Hosting (e.g. a small VPS / Render / Railway / Supabase) for the real sync
   server — adapter interface is ready in src/sync.ts.
2. WhatsApp Business API (Meta) or a provider (Twilio/360dialog) for
   AUTOMATIC nightly owner summaries + reminders. Deep links work without it.
3. Domain + registrar decision (selos.io / selos.ng candidates) and
   CAC/trademark check before branding locks.
4. Payment provider accounts per country (Paystack/Flutterwave NG, Stripe
   international) when card payments move beyond recording.
5. Apple/Google developer accounts when mobile apps go to stores.

## Update (2026-12-28): auth, US-scale demo, deletable samples
- Sign-up (business/owner/email/password/country/currency) → onboarding
  (demo data or empty store) → staff-PIN unlock; log-in returns to PIN.
  Demo store still reachable without an account. **Local-only demo auth**
  (`src/auth.ts`): account in device localStorage, demo-grade password hash,
  no verification/reset. Production needs Sam's hosting for a real auth API
  (same account list above) — UI screens are already built for it.
- Demo data reseeded at US-store scale: USD is now the base currency,
  assortment blends US staples with Nigerian favourites, day revenue
  $757.55 across 14 sales. NGN/GBP switcher converts from USD.
- Sample data is deletable from owner Settings (type DELETE to confirm;
  only seeded records removed, owner-added records kept) with restore-demo
  (type RESTORE) and designed empty states across dashboard/till/stock/
  credit/reports/shift.
