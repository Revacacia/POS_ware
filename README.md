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

Demo PINs: Owner `1234` · Cashier Adaeze `1111` · Cashier Tunde `2222`.
Seeded with a Nigerian supermarket (Indomie, Peak Milk, Agege bread…), 4 sales
already today, 3 credit customers. Data persists on-device (localStorage);
"Reset demo data" in the sidebar reseeds. Deep links for demos/screenshots:
`?demo=owner&screen=pos|inventory|credit|reports|shift`.

## Verify

```bash
npm test           # 5 domain tests: carton pricing, split payment, stock, shift cash, daily summary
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
- **International:** default currency USD with US tax config; switcher USD/NGN/GBP, tax config US/NG/GB. Seed prices stored in NGN and converted at the demo rate (NGN 1,550 = $1) so every currency reads truthfully.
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
