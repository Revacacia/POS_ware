// Programmatic checkout-flow test against the real domain logic in src/lib.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySaleToStock, cartProfit, cartTotal, changeDue, daySummary, expectedCash, paymentsCover, money, DEFAULT_CURRENCY, DEFAULT_COUNTRY } from '../src/lib.ts';
import { SEED_PRODUCTS, SEED_SALES } from '../src/seed.ts';

test('carton + piece pricing', () => {
  const cart = [
    { productId: 'p1', qty: 1, unit: 'carton' }, // Indomie case $29.99
    { productId: 'p6', qty: 4, unit: 'piece' },  // Coke 4 x $1.99
  ];
  assert.equal(cartTotal(SEED_PRODUCTS, cart), 37.95);
  assert.ok(cartProfit(SEED_PRODUCTS, cart) > 0);
});

test('split payment covers total, change computed', () => {
  const payments = [{ method: 'cash', amount: 20 }, { method: 'transfer', amount: 17.95 }];
  assert.equal(paymentsCover(payments, 37.95), true);
  assert.equal(changeDue([{ method: 'cash', amount: 40 }], 37.95), 2.05);
  assert.equal(paymentsCover([{ method: 'cash', amount: 5 }], 37.95), false);
});

test('sale deducts stock incl. carton pieces', () => {
  const after = applySaleToStock(SEED_PRODUCTS, [{ productId: 'p1', qty: 1, unit: 'carton' }, { productId: 'p11', qty: 3, unit: 'piece' }]);
  assert.equal(after.find((p) => p.id === 'p1').stock, 412 - 40);
  assert.equal(after.find((p) => p.id === 'p11').stock, 8 - 3);
});

test('shift expected cash = float + cash sales only', () => {
  const shift = { id: 'x', staff: 'Adaeze', openedAt: new Date(new Date().setHours(0, 0, 0, 0)).toISOString(), openingCash: 200 };
  // seed cash payments: $40 + $30 + $20 (split) + $50; transfer/card/credit excluded
  assert.equal(expectedCash(shift, SEED_SALES), 200 + 140);
});

test('daily summary aggregates seeded sales', () => {
  const s = daySummary(SEED_SALES, new Date().toISOString().slice(0, 10));
  assert.equal(s.count, 14);
  assert.ok(s.revenue > 700 && s.revenue < 900, `US-store-scale day revenue, got ${s.revenue}`);
  assert.equal(s.byMethod.credit, 72.43);
});

import { discountedTotal, managerPinOk, needsManagerApproval, ownerSummaryMessage, thermalReceiptText, whatsappLink, daySummary as ds2 } from '../src/lib.ts';
import { STAFF } from '../src/seed.ts';

test('weighed goods: kg pricing and stock deduction', () => {
  const tomatoes = SEED_PRODUCTS.find((p) => p.id === 'p17');
  assert.equal(tomatoes.weighed, true);
  assert.equal(cartTotal(SEED_PRODUCTS, [{ productId: 'p17', qty: 1.5, unit: 'kg' }]), 5.99); // $3.99/kg tomatoes
  const after = applySaleToStock(SEED_PRODUCTS, [{ productId: 'p17', qty: 2.5, unit: 'kg' }]);
  assert.equal(after.find((p) => p.id === 'p17').stockKg, 40);
});

test('discount maths + manager approval rules', () => {
  assert.equal(discountedTotal(50, 10), 45);
  assert.equal(discountedTotal(50, 0), 50);
  assert.equal(needsManagerApproval('cashier', 10), true);
  assert.equal(needsManagerApproval('owner', 10), false);
  assert.equal(needsManagerApproval('cashier', 0), false);
  assert.equal(managerPinOk(STAFF, '1234')?.role, 'owner');
  assert.equal(managerPinOk(STAFF, '1111'), null); // cashier PIN cannot approve
});

test('whatsapp owner summary + wa.me link', () => {
  const s = ds2(SEED_SALES, new Date().toISOString().slice(0, 10));
  const msg = ownerSummaryMessage(s, { shop: 'Demo Market', currency: 'USD', low: 3, expiring: 2, owed: 247.35 });
  assert.match(msg, /Revenue:/);
  assert.match(msg, /Customers owe:/);
  const link = whatsappLink('+1 713 555 0142', msg);
  assert.ok(link.startsWith('https://wa.me/17135550142?text='));
  // Nigerian local format still maps to +234
  assert.ok(whatsappLink('0803 555 0142', msg).startsWith('https://wa.me/2348035550142?text='));
});

test('thermal receipt fixed width 58/80mm', () => {
  const sale = { id: 'x', at: new Date().toISOString(), cashier: 'Adaeze', total: 8.01, discount: 0.89,
    payments: [{ method: 'cash', amount: 10 }],
    lines: [{ name: 'Indomie Chicken Noodles 70g', qty: 10, unit: 'piece', amount: 8.9, cost: 5.8 }] };
  for (const [w, cols] of [[58, 32], [80, 48]]) {
    const text = thermalReceiptText(sale, { shop: 'Demo Market', widthMm: w, currency: 'USD' });
    assert.ok(text.split('\n').every((l) => l.length <= cols), `${w}mm lines within ${cols} cols`);
    assert.match(text, /TOTAL/);
    assert.match(text, /Discount/);
  }
});

test('default currency is USD, base currency USD, US tax config', () => {
  assert.equal(DEFAULT_CURRENCY, 'USD');
  assert.equal(DEFAULT_COUNTRY, 'US');
  assert.equal(money(1), '$1.00'); // base amounts are dollars now
  assert.equal(money(0.89), '$0.89'); // Indomie at US-store scale
  assert.equal(money(1, 'NGN'), '₦1,550'); // switcher converts from USD
  assert.match(money(100, 'GBP'), /^£79\.00$/);
  assert.equal(money(757.55), '$757.55');
});

import { demoStore, emptyStore, deleteSampleData, hasSampleData, sampleCounts } from '../src/seed.ts';

test('US-store-scale demo seed: realistic prices and day totals', () => {
  const db = demoStore();
  assert.equal(db.meta.mode, 'demo');
  const milk = db.products.find((p) => p.id === 'p4');
  assert.ok(milk.price > 3 && milk.price < 5, 'gallon of milk at US price');
  assert.ok(db.products.every((p) => p.price > 0 && p.price < 60), 'no NGN-scale prices left');
  const s = daySummary(db.sales, new Date().toISOString().slice(0, 10));
  assert.ok(s.revenue >= 500, `day revenue in hundreds+, got ${s.revenue}`);
  assert.ok(s.profit > 100);
});

test('sample data deletable: demo -> clean empty, own records kept', () => {
  const db = demoStore("Sam's Market");
  assert.equal(hasSampleData(db), true);
  assert.deepEqual(sampleCounts(db), { products: 20, customers: 4, sales: 14 });
  const cleaned = deleteSampleData(db);
  assert.equal(cleaned.products.length, 0);
  assert.equal(cleaned.customers.length, 0);
  assert.equal(cleaned.sales.length, 0);
  assert.equal(cleaned.meta.mode, 'empty');
  assert.equal(cleaned.meta.shopName, "Sam's Market");
  assert.equal(hasSampleData(cleaned), false);
  // owner-added records survive sample deletion
  const mixed = demoStore();
  mixed.products.push({ ...mixed.products[0], id: 'mine1', name: 'My Product' });
  mixed.customers.push({ id: 'mine2', name: 'My Customer', phone: '', balance: 5, limit: 50 });
  const kept = deleteSampleData(mixed);
  assert.deepEqual(kept.products.map((p) => p.id), ['mine1']);
  assert.deepEqual(kept.customers.map((c) => c.id), ['mine2']);
  assert.equal(kept.meta.mode, 'custom');
  // restore = fresh demo; empty store is truly empty
  assert.equal(demoStore().products.length, 20);
  assert.equal(emptyStore().products.length, 0);
  assert.equal(emptyStore().meta.mode, 'empty');
});

import { validateSignup, createAccount, authenticate } from '../src/auth.ts';

test('demo auth: signup validation, account creation, login check', () => {
  const good = { businessName: "Sam's Market", ownerName: 'Sam Obi', email: 'Sam@Example.com', password: 'password123', country: 'US', currency: 'USD' };
  assert.equal(validateSignup(good), null);
  assert.match(validateSignup({ ...good, businessName: ' ' }), /business name/);
  assert.match(validateSignup({ ...good, email: 'not-an-email' }), /valid email/);
  assert.match(validateSignup({ ...good, password: 'short' }), /at least 8/);
  const acct = createAccount(good);
  assert.equal(acct.email, 'sam@example.com'); // normalised
  assert.notEqual(acct.passwordHash, good.password); // never stored plain
  assert.equal(authenticate(acct, 'sam@example.com', 'password123'), true);
  assert.equal(authenticate(acct, 'SAM@example.com', 'password123'), true);
  assert.equal(authenticate(acct, 'sam@example.com', 'wrong-password'), false);
  assert.equal(authenticate(null, 'sam@example.com', 'password123'), false);
});
