// Programmatic checkout-flow test against the real domain logic in src/lib.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySaleToStock, cartProfit, cartTotal, changeDue, daySummary, expectedCash, paymentsCover } from '../src/lib.ts';
import { SEED_PRODUCTS, SEED_SALES } from '../src/seed.ts';

test('carton + piece pricing', () => {
  const cart = [
    { productId: 'p1', qty: 1, unit: 'carton' }, // Indomie carton 13,200
    { productId: 'p6', qty: 4, unit: 'piece' },  // Coke 4 x 600
  ];
  assert.equal(cartTotal(SEED_PRODUCTS, cart), 13200 + 2400);
  assert.ok(cartProfit(SEED_PRODUCTS, cart) > 0);
});

test('split payment covers total, change computed', () => {
  const payments = [{ method: 'cash', amount: 10000 }, { method: 'transfer', amount: 6000 }];
  assert.equal(paymentsCover(payments, 15600), true);
  assert.equal(changeDue(payments, 15600), 400);
  assert.equal(paymentsCover([{ method: 'cash', amount: 100 }], 15600), false);
});

test('sale deducts stock incl. carton pieces', () => {
  const after = applySaleToStock(SEED_PRODUCTS, [{ productId: 'p1', qty: 1, unit: 'carton' }, { productId: 'p11', qty: 3, unit: 'piece' }]);
  assert.equal(after.find((p) => p.id === 'p1').stock, 412 - 40);
  assert.equal(after.find((p) => p.id === 'p11').stock, 8 - 3);
});

test('shift expected cash = float + cash sales only', () => {
  const shift = { id: 'x', staff: 'Adaeze', openedAt: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(), openingCash: 20000 };
  // seed cash: 5,000 + 4,000 (split) ; transfer/card/credit excluded
  assert.equal(expectedCash(shift, SEED_SALES), 20000 + 9000);
});

test('daily summary aggregates seeded sales', () => {
  const s = daySummary(SEED_SALES, new Date().toISOString().slice(0, 10));
  assert.equal(s.count, 4);
  assert.equal(s.revenue, 4850 + 13200 + 7600 + 9800);
  assert.equal(s.byMethod.credit, 9800);
});
