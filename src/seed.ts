import type { Customer, Product, Sale, Staff } from './lib';

const inDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

export const STAFF: Staff[] = [
  { id: 's1', name: 'Sam (Owner)', role: 'owner', pin: '1234' },
  { id: 's2', name: 'Adaeze — Cashier', role: 'cashier', pin: '1111' },
  { id: 's3', name: 'Tunde — Cashier', role: 'cashier', pin: '2222' },
];

// Seeded Nigerian supermarket. Prices stored in NGN (base); default display is USD,
// converted at the demo rate in lib.ts (NGN 1,550 = $1), e.g. Indomie 350 -> $0.23.
export const SEED_PRODUCTS: Product[] = [
  { id: 'p1', name: 'Indomie Chicken 70g', barcode: '615600026001', category: 'Food', price: 350, cost: 270, stock: 412, reorderAt: 100, cartonSize: 40, cartonPrice: 13200, expiry: inDays(140), emoji: '🍜' },
  { id: 'p2', name: 'Golden Penny Spaghetti 500g', barcode: '615600026002', category: 'Food', price: 1100, cost: 880, stock: 86, reorderAt: 40, cartonSize: 20, cartonPrice: 20500, expiry: inDays(210), emoji: '🍝' },
  { id: 'p3', name: 'Mama Gold Rice 5kg', barcode: '615600026003', category: 'Food', price: 9800, cost: 8400, stock: 34, reorderAt: 15, cartonSize: 4, cartonPrice: 38000, expiry: inDays(300), emoji: '🍚' },
  { id: 'p4', name: 'Peak Milk Tin 170g', barcode: '615600026004', category: 'Dairy', price: 950, cost: 760, stock: 58, reorderAt: 60, cartonSize: 48, cartonPrice: 43200, expiry: inDays(18), emoji: '🥛' },
  { id: 'p5', name: 'Milo Refill 400g', barcode: '615600026005', category: 'Drinks', price: 4200, cost: 3500, stock: 47, reorderAt: 20, cartonSize: 12, cartonPrice: 48600, expiry: inDays(160), emoji: '☕' },
  { id: 'p6', name: 'Coca-Cola 50cl PET', barcode: '615600026006', category: 'Drinks', price: 600, cost: 450, stock: 230, reorderAt: 96, cartonSize: 12, cartonPrice: 6800, expiry: inDays(75), emoji: '🥤' },
  { id: 'p7', name: 'Hollandia Yoghurt 1L', barcode: '615600026007', category: 'Dairy', price: 2800, cost: 2250, stock: 12, reorderAt: 24, cartonSize: 6, cartonPrice: 15900, expiry: inDays(6), emoji: '🍶' },
  { id: 'p8', name: 'Agege Bread Loaf', barcode: '615600026008', category: 'Bakery', price: 1500, cost: 1050, stock: 25, reorderAt: 10, cartonSize: 10, cartonPrice: 14000, expiry: inDays(2), emoji: '🍞' },
  { id: 'p9', name: 'Dettol Soap 100g', barcode: '615600026009', category: 'Household', price: 850, cost: 640, stock: 140, reorderAt: 48, cartonSize: 48, cartonPrice: 38400, expiry: inDays(400), emoji: '🧼' },
  { id: 'p10', name: 'Omo Fast Action 850g', barcode: '615600026010', category: 'Household', price: 3600, cost: 2950, stock: 39, reorderAt: 18, cartonSize: 10, cartonPrice: 34500, expiry: inDays(500), emoji: '🧺' },
  { id: 'p11', name: 'Gala Sausage Roll', barcode: '615600026011', category: 'Bakery', price: 400, cost: 300, stock: 8, reorderAt: 30, cartonSize: 24, cartonPrice: 9120, expiry: inDays(4), emoji: '🌭' },
  { id: 'p12', name: 'Big Bull Rice 50kg', barcode: '615600026012', category: 'Food', price: 88000, cost: 79000, stock: 9, reorderAt: 5, cartonSize: 1, cartonPrice: 88000, expiry: inDays(280), emoji: '🌾' },
  { id: 'p13', name: 'Devon King\u2019s Oil 5L', barcode: '615600026013', category: 'Food', price: 14500, cost: 12600, stock: 21, reorderAt: 10, cartonSize: 4, cartonPrice: 56400, expiry: inDays(190), emoji: '🫒' },
  { id: 'p14', name: 'Close-Up Toothpaste 140g', barcode: '615600026014', category: 'Household', price: 1800, cost: 1420, stock: 73, reorderAt: 36, cartonSize: 36, cartonPrice: 61200, expiry: inDays(320), emoji: '🪥' },
  { id: 'p15', name: 'Pure Water Bag (20)', barcode: '615600026015', category: 'Drinks', price: 500, cost: 320, stock: 95, reorderAt: 50, cartonSize: 1, cartonPrice: 500, expiry: inDays(45), emoji: '💧' },
  { id: 'p17', name: 'Fresh Tomatoes (per kg)', barcode: '615600026017', category: 'Fresh', price: 1800, cost: 1250, stock: 0, reorderAt: 10, cartonSize: 1, cartonPrice: 1800, expiry: inDays(5), emoji: '', weighed: true, pricePerKg: 1800, stockKg: 42.5 },
  { id: 'p18', name: 'Garri Ijebu (per kg)', barcode: '615600026018', category: 'Food', price: 1400, cost: 980, stock: 0, reorderAt: 15, cartonSize: 1, cartonPrice: 1400, expiry: inDays(120), emoji: '', weighed: true, pricePerKg: 1400, stockKg: 68 },
  { id: 'p16', name: 'Eggs Crate (30)', barcode: '615600026016', category: 'Dairy', price: 6500, cost: 5400, stock: 16, reorderAt: 8, cartonSize: 1, cartonPrice: 6500, expiry: inDays(9), emoji: '🥚' },
];

export const SEED_CUSTOMERS: Customer[] = [
  { id: 'c1', name: 'Mama Nkechi', phone: '0803 555 0142', balance: 12400, limit: 30000 },
  { id: 'c2', name: 'Baba Sule', phone: '0812 555 0198', balance: 0, limit: 20000 },
  { id: 'c3', name: 'Chiamaka O.', phone: '0905 555 0117', balance: 4750, limit: 15000 },
];

// A few sales earlier today so reports/shift reconciliation have life before first checkout.
const todayAt = (h: number, m: number) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.toISOString(); };
export const SEED_SALES: Sale[] = [
  { id: 'seed1', at: todayAt(8, 12), cashier: 'Adaeze — Cashier', total: 4850, profit: 1120, payments: [{ method: 'cash', amount: 5000 }], lines: [{ name: 'Indomie Chicken 70g', qty: 10, unit: 'piece', amount: 3500, cost: 2700 }, { name: 'Peak Milk Tin 170g', qty: 1, unit: 'piece', amount: 950, cost: 760 }, { name: 'Gala Sausage Roll', qty: 1, unit: 'piece', amount: 400, cost: 300 }] },
  { id: 'seed2', at: todayAt(9, 3), cashier: 'Adaeze — Cashier', total: 13200, profit: 2400, payments: [{ method: 'transfer', amount: 13200 }], lines: [{ name: 'Indomie Chicken 70g', qty: 1, unit: 'carton', amount: 13200, cost: 10800 }] },
  { id: 'seed3', at: todayAt(10, 41), cashier: 'Tunde — Cashier', total: 7600, profit: 1580, payments: [{ method: 'cash', amount: 4000 }, { method: 'card', amount: 3600 }], lines: [{ name: 'Milo Refill 400g', qty: 1, unit: 'piece', amount: 4200, cost: 3500 }, { name: 'Coca-Cola 50cl PET', qty: 4, unit: 'piece', amount: 2400, cost: 1800 }, { name: 'Pure Water Bag (20)', qty: 2, unit: 'piece', amount: 1000, cost: 640 }] },
  { id: 'seed4', at: todayAt(11, 26), cashier: 'Adaeze — Cashier', total: 9800, profit: 1400, payments: [{ method: 'credit', amount: 9800 }], customerId: 'c1', lines: [{ name: 'Mama Gold Rice 5kg', qty: 1, unit: 'piece', amount: 9800, cost: 8400 }] },
];
