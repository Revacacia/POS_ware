// Programmatic checkout-flow test against the real domain logic in src/lib.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySaleToStock, cartProfit, cartTotal, changeDue, daySummary, expectedCash, paymentsCover, money, DEFAULT_CURRENCY, DEFAULT_COUNTRY } from '../src/lib.ts';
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

import { discountedTotal, managerPinOk, needsManagerApproval, ownerSummaryMessage, thermalReceiptText, whatsappLink, daySummary as ds2 } from '../src/lib.ts';
import { STAFF } from '../src/seed.ts';

test('weighed goods: kg pricing and stock deduction', () => {
  const tomatoes = SEED_PRODUCTS.find((p) => p.id === 'p17');
  assert.equal(tomatoes.weighed, true);
  assert.equal(cartTotal(SEED_PRODUCTS, [{ productId: 'p17', qty: 1.5, unit: 'kg' }]), 2700);
  const after = applySaleToStock(SEED_PRODUCTS, [{ productId: 'p17', qty: 2.5, unit: 'kg' }]);
  assert.equal(after.find((p) => p.id === 'p17').stockKg, 40);
});

test('discount maths + manager approval rules', () => {
  assert.equal(discountedTotal(10000, 10), 9000);
  assert.equal(discountedTotal(10000, 0), 10000);
  assert.equal(needsManagerApproval('cashier', 10), true);
  assert.equal(needsManagerApproval('owner', 10), false);
  assert.equal(needsManagerApproval('cashier', 0), false);
  assert.equal(managerPinOk(STAFF, '1234')?.role, 'owner');
  assert.equal(managerPinOk(STAFF, '1111'), null); // cashier PIN cannot approve
});

test('whatsapp owner summary + wa.me link', () => {
  const s = ds2(SEED_SALES, new Date().toISOString().slice(0, 10));
  const msg = ownerSummaryMessage(s, { shop: 'Demo Supermarket', currency: 'NGN', low: 3, expiring: 2, owed: 17150 });
  assert.match(msg, /Revenue:/);
  assert.match(msg, /Customers owe:/);
  const link = whatsappLink('0803 555 0142', msg);
  assert.ok(link.startsWith('https://wa.me/2348035550142?text='));
});

test('thermal receipt fixed width 58/80mm', () => {
  const sale = { id: 'x', at: new Date().toISOString(), cashier: 'Adaeze', total: 9000, discount: 1000,
    payments: [{ method: 'cash', amount: 10000 }],
    lines: [{ name: 'Indomie Chicken 70g', qty: 10, unit: 'piece', amount: 3500, cost: 2700 }] };
  for (const [w, cols] of [[58, 32], [80, 48]]) {
    const text = thermalReceiptText(sale, { shop: 'Demo Supermarket', widthMm: w, currency: 'NGN' });
    assert.ok(text.split('\n').every((l) => l.length <= cols), `${w}mm lines within ${cols} cols`);
    assert.match(text, /TOTAL/);
    assert.match(text, /Discount/);
  }
});

test('default currency is USD with US tax config', () => {
  assert.equal(DEFAULT_CURRENCY, 'USD');
  assert.equal(DEFAULT_COUNTRY, 'US');
  assert.equal(money(1550), '$1.00'); // default arg = USD at demo rate
  assert.equal(money(350), '$0.23'); // Indomie seed price
  assert.equal(money(1550, 'NGN'), '₦1,550'); // switcher still truthful
  assert.match(money(1980, 'GBP'), /^£1\.00$/);
});
