import type { Customer, Payment, Product, Sale, Shift, Staff } from './lib';

const round2 = (n: number) => Math.round(n * 100) / 100;

const inDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

export const STAFF: Staff[] = [
  { id: 's1', name: 'Sam (Owner)', role: 'owner', pin: '1234' },
  { id: 's2', name: 'Adaeze — Cashier', role: 'cashier', pin: '1111' },
  { id: 's3', name: 'Tunde — Cashier', role: 'cashier', pin: '2222' },
];

// US-store-scale demo assortment (Sam, 2026-12-28): amounts are stored in USD
// (the base currency) at realistic US grocery prices, blending everyday US
// staples with Nigerian favourites (Indomie, Milo, garri, Agege bread) so the
// demo reads like an international/African market in the US. NGN/GBP display
// converts from USD at the demo rates in lib.ts.
export const SEED_PRODUCTS: Product[] = [
  { id: 'p1', name: 'Indomie Chicken Noodles 70g', barcode: '089686100101', category: 'Food', price: 0.89, cost: 0.58, stock: 412, reorderAt: 100, cartonSize: 40, cartonPrice: 29.99, expiry: inDays(140), emoji: '' },
  { id: 'p2', name: 'Barilla Spaghetti 16oz', barcode: '076808280102', category: 'Food', price: 1.79, cost: 1.24, stock: 86, reorderAt: 40, cartonSize: 20, cartonPrice: 32.99, expiry: inDays(210), emoji: '' },
  { id: 'p3', name: 'Jasmine Rice 10lb Bag', barcode: '073416100103', category: 'Food', price: 11.99, cost: 8.9, stock: 34, reorderAt: 15, cartonSize: 4, cartonPrice: 44.99, expiry: inDays(300), emoji: '' },
  { id: 'p4', name: 'Whole Milk Gallon', barcode: '041260100104', category: 'Dairy', price: 3.99, cost: 3.05, stock: 58, reorderAt: 60, cartonSize: 4, cartonPrice: 14.99, expiry: inDays(9), emoji: '' },
  { id: 'p5', name: 'Milo Malt Drink 400g', barcode: '028000100105', category: 'Drinks', price: 5.49, cost: 3.95, stock: 47, reorderAt: 20, cartonSize: 12, cartonPrice: 59.99, expiry: inDays(160), emoji: '' },
  { id: 'p6', name: 'Coca-Cola 20oz Bottle', barcode: '049000100106', category: 'Drinks', price: 1.99, cost: 1.25, stock: 230, reorderAt: 96, cartonSize: 24, cartonPrice: 39.99, expiry: inDays(75), emoji: '' },
  { id: 'p7', name: 'Greek Yogurt 32oz Tub', barcode: '036632100107', category: 'Dairy', price: 4.79, cost: 3.4, stock: 12, reorderAt: 24, cartonSize: 6, cartonPrice: 25.99, expiry: inDays(6), emoji: '' },
  { id: 'p8', name: 'Agege Bread Loaf', barcode: '071180100108', category: 'Bakery', price: 3.49, cost: 2.1, stock: 25, reorderAt: 10, cartonSize: 10, cartonPrice: 31.99, expiry: inDays(2), emoji: '' },
  { id: 'p9', name: 'Dove Soap Bar 3.75oz', barcode: '011111100109', category: 'Household', price: 1.99, cost: 1.3, stock: 140, reorderAt: 48, cartonSize: 48, cartonPrice: 79.99, expiry: inDays(400), emoji: '' },
  { id: 'p10', name: 'Tide Liquid Detergent 92oz', barcode: '037000100110', category: 'Household', price: 12.99, cost: 9.4, stock: 39, reorderAt: 18, cartonSize: 4, cartonPrice: 47.99, expiry: inDays(500), emoji: '' },
  { id: 'p11', name: 'Gala Sausage Roll', barcode: '089686100111', category: 'Bakery', price: 1.49, cost: 0.9, stock: 8, reorderAt: 30, cartonSize: 24, cartonPrice: 29.99, expiry: inDays(4), emoji: '' },
  { id: 'p12', name: 'Long Grain Rice 50lb Bag', barcode: '073416100112', category: 'Food', price: 39.99, cost: 31.5, stock: 9, reorderAt: 5, cartonSize: 1, cartonPrice: 39.99, expiry: inDays(280), emoji: '' },
  { id: 'p13', name: 'Vegetable Oil 1 Gallon', barcode: '027000100113', category: 'Food', price: 9.99, cost: 7.6, stock: 21, reorderAt: 10, cartonSize: 4, cartonPrice: 37.99, expiry: inDays(190), emoji: '' },
  { id: 'p14', name: 'Colgate Toothpaste 6oz', barcode: '035000100114', category: 'Household', price: 3.99, cost: 2.7, stock: 73, reorderAt: 36, cartonSize: 36, cartonPrice: 119.99, expiry: inDays(320), emoji: '' },
  { id: 'p15', name: 'Spring Water Case (24)', barcode: '072140100115', category: 'Drinks', price: 5.99, cost: 3.8, stock: 95, reorderAt: 50, cartonSize: 1, cartonPrice: 5.99, expiry: inDays(45), emoji: '' },
  { id: 'p16', name: 'Brown Eggs Dozen', barcode: '041260100116', category: 'Dairy', price: 4.29, cost: 3.1, stock: 16, reorderAt: 8, cartonSize: 15, cartonPrice: 54.99, expiry: inDays(9), emoji: '' },
  { id: 'p17', name: 'Fresh Tomatoes (per kg)', barcode: '094600100117', category: 'Fresh', price: 3.99, cost: 2.4, stock: 0, reorderAt: 10, cartonSize: 1, cartonPrice: 3.99, expiry: inDays(5), emoji: '', weighed: true, pricePerKg: 3.99, stockKg: 42.5 },
  { id: 'p18', name: 'Garri Ijebu (per kg)', barcode: '089686100118', category: 'Food', price: 4.49, cost: 2.9, stock: 0, reorderAt: 15, cartonSize: 1, cartonPrice: 4.49, expiry: inDays(120), emoji: '', weighed: true, pricePerKg: 4.49, stockKg: 68 },
  { id: 'p19', name: 'Ground Beef 80/20 (per kg)', barcode: '094600100119', category: 'Fresh', price: 11.99, cost: 8.8, stock: 0, reorderAt: 8, cartonSize: 1, cartonPrice: 11.99, expiry: inDays(3), emoji: '', weighed: true, pricePerKg: 11.99, stockKg: 18.5 },
  { id: 'p20', name: 'Cheddar Cheese Block 16oz', barcode: '041260100120', category: 'Dairy', price: 4.99, cost: 3.6, stock: 44, reorderAt: 20, cartonSize: 12, cartonPrice: 52.99, expiry: inDays(42), emoji: '' },
];

export const SEED_CUSTOMERS: Customer[] = [
  { id: 'c1', name: 'Mama Nkechi', phone: '+1 713 555 0142', balance: 86.4, limit: 200 },
  { id: 'c2', name: 'Marcus Johnson', phone: '+1 832 555 0198', balance: 0, limit: 150 },
  { id: 'c3', name: 'Chiamaka O.', phone: '+1 346 555 0117', balance: 42.75, limit: 100 },
  { id: 'c4', name: 'Rosa Delgado', phone: '+1 281 555 0163', balance: 118.2, limit: 250 },
];

// A full morning of trading so dashboard/reports read at US-store scale
// (day revenue in the hundreds, heading for thousands) before first checkout.
const todayAt = (h: number, m: number) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); };
const byId = (id: string) => SEED_PRODUCTS.find((p) => p.id === id)!;
function seedSale(
  n: number, h: number, m: number, cashier: string,
  items: [string, number, 'piece' | 'carton' | 'kg'][],
  payments: Payment[], customerId?: string,
): Sale {
  const lines = items.map(([id, qty, unit]) => {
    const p = byId(id);
    const amount = unit === 'kg' ? round2((p.pricePerKg ?? p.price) * qty)
      : unit === 'carton' ? round2(p.cartonPrice * qty) : round2(p.price * qty);
    const cost = unit === 'kg' ? round2(p.cost * qty)
      : round2(p.cost * (unit === 'carton' ? p.cartonSize * qty : qty));
    return { name: p.name, qty, unit, amount, cost };
  });
  const total = round2(lines.reduce((a, l) => a + l.amount, 0));
  const profit = round2(total - lines.reduce((a, l) => a + l.cost, 0));
  return { id: `seed${n}`, at: todayAt(h, m), cashier, total, profit, payments, customerId, lines };
}
const A = 'Adaeze — Cashier'; const T = 'Tunde — Cashier';
export const SEED_SALES: Sale[] = [
  seedSale(1, 7, 42, A, [['p8', 2, 'piece'], ['p4', 1, 'piece'], ['p16', 1, 'piece'], ['p11', 4, 'piece']], [{ method: 'card', amount: 21.22 }]),
  seedSale(2, 8, 5, A, [['p1', 20, 'piece'], ['p5', 1, 'piece'], ['p6', 6, 'piece']], [{ method: 'cash', amount: 40 }]),
  seedSale(3, 8, 31, T, [['p3', 1, 'piece'], ['p13', 1, 'piece'], ['p17', 2, 'kg'], ['p19', 1.5, 'kg']], [{ method: 'card', amount: 47.95 }]),
  seedSale(4, 9, 3, A, [['p1', 1, 'carton'], ['p15', 2, 'piece'], ['p9', 4, 'piece']], [{ method: 'transfer', amount: 49.93 }]),
  seedSale(5, 9, 27, T, [['p10', 1, 'piece'], ['p14', 2, 'piece'], ['p15', 1, 'piece']], [{ method: 'cash', amount: 30 }]),
  seedSale(6, 9, 58, A, [['p12', 1, 'piece'], ['p18', 5, 'kg'], ['p13', 1, 'piece']], [{ method: 'credit', amount: 72.43 }], 'c1'),
  seedSale(7, 10, 14, T, [['p6', 1, 'carton'], ['p11', 12, 'piece'], ['p8', 3, 'piece']], [{ method: 'card', amount: 68.34 }]),
  seedSale(8, 10, 41, A, [['p4', 2, 'piece'], ['p7', 2, 'piece'], ['p20', 1, 'piece'], ['p2', 4, 'piece']], [{ method: 'cash', amount: 20 }, { method: 'card', amount: 9.71 }]),
  seedSale(9, 11, 8, T, [['p19', 3, 'kg'], ['p17', 3, 'kg'], ['p8', 2, 'piece'], ['p6', 4, 'piece']], [{ method: 'card', amount: 62.88 }]),
  seedSale(10, 11, 26, A, [['p3', 2, 'piece'], ['p5', 2, 'piece'], ['p1', 10, 'piece']], [{ method: 'transfer', amount: 43.86 }]),
  seedSale(11, 11, 52, T, [['p10', 2, 'piece'], ['p9', 6, 'piece'], ['p14', 3, 'piece']], [{ method: 'cash', amount: 50 }]),
  seedSale(12, 12, 17, A, [['p16', 3, 'piece'], ['p4', 3, 'piece'], ['p7', 1, 'piece'], ['p20', 2, 'piece']], [{ method: 'card', amount: 39.61 }]),
  seedSale(13, 12, 44, T, [['p12', 1, 'piece'], ['p3', 1, 'piece'], ['p13', 2, 'piece'], ['p18', 4, 'kg']], [{ method: 'card', amount: 89.92 }]),
  seedSale(14, 13, 9, A, [['p1', 2, 'carton'], ['p6', 12, 'piece'], ['p11', 24, 'piece']], [{ method: 'transfer', amount: 119.62 }]),
];

// ---- Store factories: demo vs clean empty, sample-data deletion ----
export interface StoreDB {
  products: Product[]; customers: Customer[]; sales: Sale[];
  shift: Shift | null; shifts: Shift[];
  meta: { mode: 'demo' | 'empty' | 'custom'; shopName: string };
}
export const DEMO_SHOP_NAME = 'Demo Market';
export function demoStore(shopName = DEMO_SHOP_NAME): StoreDB {
  return {
    products: structuredClone(SEED_PRODUCTS), customers: structuredClone(SEED_CUSTOMERS),
    sales: structuredClone(SEED_SALES), shift: null, shifts: [],
    meta: { mode: 'demo', shopName },
  };
}
export function emptyStore(shopName = DEMO_SHOP_NAME): StoreDB {
  return { products: [], customers: [], sales: [], shift: null, shifts: [], meta: { mode: 'empty', shopName } };
}
const SEED_PRODUCT_IDS = new Set(SEED_PRODUCTS.map((p) => p.id));
const SEED_CUSTOMER_IDS = new Set(SEED_CUSTOMERS.map((c) => c.id));
const SEED_SALE_IDS = new Set(SEED_SALES.map((s) => s.id));
export function sampleCounts(db: StoreDB) {
  return {
    products: db.products.filter((p) => SEED_PRODUCT_IDS.has(p.id)).length,
    customers: db.customers.filter((c) => SEED_CUSTOMER_IDS.has(c.id)).length,
    sales: db.sales.filter((s) => SEED_SALE_IDS.has(s.id)).length,
  };
}
export function hasSampleData(db: StoreDB): boolean {
  const c = sampleCounts(db);
  return c.products + c.customers + c.sales > 0;
}
/** Remove only seeded sample records; anything the owner added stays.
 *  A pure demo store becomes a clean empty store. Shift history tied to the
 *  demo day is cleared only when no real sales remain. */
export function deleteSampleData(db: StoreDB): StoreDB {
  const products = db.products.filter((p) => !SEED_PRODUCT_IDS.has(p.id));
  const customers = db.customers.filter((c) => !SEED_CUSTOMER_IDS.has(c.id));
  const sales = db.sales.filter((s) => !SEED_SALE_IDS.has(s.id));
  const clean = products.length === 0 && customers.length === 0 && sales.length === 0;
  return {
    products, customers, sales,
    shift: clean ? null : db.shift,
    shifts: clean ? [] : db.shifts,
    meta: { ...db.meta, mode: clean ? 'empty' : 'custom' },
  };
}
