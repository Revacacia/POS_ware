# Selos (working name) — V0 prototype

Offline-first retail POS: checkout, inventory, staff shifts, credit book, owner
reports. One codebase, architected for downloadable desktop (Electron/Tauri-ready)
+ mobile (Capacitor/PWA-ready), Nigerian and international from day one
(multi-currency, per-country tax, pluggable payments).

**Stack:** React 19 + TypeScript + Vite. Chosen because one codebase covers web
demo today and desktop/mobile shells tomorrow without a rewrite; domain logic is
framework-free (`src/lib.ts`) and unit-tested; the build uses relative paths so it
loads from `file://` inside native shells.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

First load is **sign-up** (business, owner, email, password, country/currency),
then onboarding: start with demo data or an empty store, then staff-PIN unlock.
"Open the demo store" skips sign-up straight to the PIN screen.
Demo PINs: Owner `1234` · Cashier Adaeze `1111` · Cashier Tunde `2222`.
Demo data is a US-store-scale market in USD (Indomie $0.89, milk gallon $3.99,
14 sales today totalling $757.55, 4 credit customers) blending US staples with
Nigerian favourites. Sample data is deletable in owner **Settings** (type-to-
confirm; only sample records are removed, your own records stay) with a
restore-demo option. Data persists on-device (localStorage). Deep links for
demos/screenshots: `?demo=owner&screen=pos|inventory|credit|reports|shift|settings`,
`?auth=signup|login|pin`.

## Verify

```bash
npm test           # 13 domain tests: pricing, payments, stock, shift, USD scale, sample deletion, demo auth
npm run build      # typecheck + production build
npm run preview    # serve build on :4173
node scripts/screenshot.mjs http://localhost:4173   # screenshots + console-error + checkout-flow check
```

## What's in V0

- **Checkout:** search / barcode-scan (simulated), tap-to-add, carton-vs-piece
  pricing, split payment (cash/transfer/card/credit book), change, receipt + print.
- **Inventory:** CRUD, low-stock alerts, expiry alerts (FEFO), margins (owner).
- **Staff:** PIN login, owner/cashier roles (reports owner-only), shift open/close
  with expected-vs-counted cash reconciliation.
- **Credit book:** customers, limits enforced at checkout, repayments.
- **Reports:** revenue/profit today, payment mix, top sellers, owner daily summary
  (WhatsApp delivery is V1).
- **International:** USD is the base/default currency with US tax config; switcher USD/NGN/GBP converts from USD at demo rates (₦1,550 = $1, £0.79 = $1), tax config US/NG/GB.
- **Offline-first:** everything on-device; online/offline indicator in sidebar;
  sync-ready record design (see STRATEGY.md).

See [STRATEGY.md](STRATEGY.md) for competitor teardown, positioning, roadmap,
pricing hypothesis, and naming status.

## V1 (2026-12-27)
Redesigned "Counter Paper" UI (see DESIGN-RESEARCH.md): floating pill dock,
flat colour, no gradients. New: sync queue + simulated server adapter
(`src/sync.ts`), WhatsApp owner summary/reminders via wa.me, 58/80mm thermal
receipt, manager-PIN discount/void approvals, weighed goods by kg.
Verify: `npm test` (9 tests), `npm run build`, then
`npm run preview` + `node scripts/screenshot-v1.mjs`.

## Auth + US-scale demo + deletable samples (2026-12-28)
Sign-up / log-in / onboarding / staff-PIN flow in the approved V2 design system.
Auth is **local-only demo auth** (`src/auth.ts`): the account lives in this
device's localStorage, password stored as a demo-grade hash, no server, no
email verification or password reset — production swaps in a real backend
auth API once Sam provides hosting. Demo reseeded at US-store scale in USD;
sample data deletable/restorable from owner Settings with type-to-confirm
dialogs and designed empty states. Verify: `npm test` (13 tests),
`npm run build`, `npm run preview` + `node scripts/screenshot-auth.mjs`
(signup → onboarding → PIN → dashboard → delete-confirm → empty → login).
