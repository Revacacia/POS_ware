// Selos core domain logic — framework-free so it can be unit-tested and reused
// unchanged inside Electron/Tauri (desktop) and Capacitor (mobile) shells.

export type Currency = 'NGN' | 'USD' | 'GBP';
export type Role = 'owner' | 'cashier';

export interface Product {
  id: string;
  name: string;
  barcode: string;
  category: string;
  /** selling price per piece, in base currency minor units are avoided for the prototype: plain major units */
  price: number;
  cost: number;
  stock: number; // pieces
  reorderAt: number;
  /** pieces per carton; cartonPrice is what a full carton sells for */
  cartonSize: number;
  cartonPrice: number;
  expiry: string; // ISO date
  emoji: string;
}

export interface CartLine { productId: string; qty: number; unit: 'piece' | 'carton' }
export interface Payment { method: 'cash' | 'transfer' | 'card' | 'credit'; amount: number }
export interface Sale {
  id: string; at: string; cashier: string; lines: { name: string; qty: number; unit: string; amount: number; cost: number }[];
  total: number; profit: number; payments: Payment[]; customerId?: string;
}
export interface Customer { id: string; name: string; phone: string; balance: number; limit: number }
export interface Staff { id: string; name: string; role: Role; pin: string }
export interface Shift { id: string; staff: string; openedAt: string; openingCash: number; closedAt?: string; countedCash?: number }

// Demo FX from NGN base. Production: per-store base currency + live/entered rates.
export const RATES: Record<Currency, number> = { NGN: 1, USD: 1 / 1550, GBP: 1 / 1980 };
export const SYMBOLS: Record<Currency, string> = { NGN: '₦', USD: '$', GBP: '£' };
// Per-country tax config (international from day one). NG VAT 7.5%, UK VAT 20%, US sales tax varies by state (demo 0, configurable).
export const TAX: Record<string, { label: string; rate: number }> = {
  NG: { label: 'VAT 7.5%', rate: 0.075 },
  GB: { label: 'VAT 20%', rate: 0.2 },
  US: { label: 'Sales tax (state)', rate: 0 },
};

export function money(amountNGN: number, currency: Currency): string {
  const v = amountNGN * RATES[currency];
  return SYMBOLS[currency] + v.toLocaleString('en-NG', { maximumFractionDigits: currency === 'NGN' ? 0 : 2, minimumFractionDigits: currency === 'NGN' ? 0 : 2 });
}

export function lineAmount(p: Product, line: CartLine): number {
  return line.unit === 'carton' ? p.cartonPrice * line.qty : p.price * line.qty;
}
export function linePieces(p: Product, line: CartLine): number {
  return line.unit === 'carton' ? p.cartonSize * line.qty : line.qty;
}
export function cartTotal(products: Product[], cart: CartLine[]): number {
  return cart.reduce((sum, l) => {
    const p = products.find((x) => x.id === l.productId);
    return p ? sum + lineAmount(p, l) : sum;
  }, 0);
}
export function cartProfit(products: Product[], cart: CartLine[]): number {
  return cart.reduce((sum, l) => {
    const p = products.find((x) => x.id === l.productId);
    return p ? sum + lineAmount(p, l) - p.cost * linePieces(p, l) : sum;
  }, 0);
}
/** Apply a completed sale to stock. Returns new product list (immutable). */
export function applySaleToStock(products: Product[], cart: CartLine[]): Product[] {
  return products.map((p) => {
    const l = cart.find((x) => x.productId === p.id);
    return l ? { ...p, stock: Math.max(0, p.stock - linePieces(p, l)) } : p;
  });
}
export function paymentsCover(payments: Payment[], total: number): boolean {
  return payments.reduce((s, p) => s + p.amount, 0) >= total - 0.001;
}
export function changeDue(payments: Payment[], total: number): number {
  return Math.max(0, payments.reduce((s, p) => s + p.amount, 0) - total);
}
export function lowStock(products: Product[]): Product[] {
  return products.filter((p) => p.stock <= p.reorderAt);
}
export function expiringSoon(products: Product[], withinDays = 30, now = new Date()): Product[] {
  const limit = new Date(now.getTime() + withinDays * 864e5);
  return products.filter((p) => new Date(p.expiry) <= limit).sort((a, b) => a.expiry.localeCompare(b.expiry));
}
/** Cash that should be in the drawer: opening float + cash payments since shift opened. */
export function expectedCash(shift: Shift, sales: Sale[]): number {
  const cash = sales
    .filter((s) => s.at >= shift.openedAt)
    .reduce((sum, s) => sum + s.payments.filter((p) => p.method === 'cash').reduce((a, p) => a + p.amount, 0), 0);
  return shift.openingCash + cash;
}
export function daySummary(sales: Sale[], dayISO: string) {
  const todays = sales.filter((s) => s.at.slice(0, 10) === dayISO);
  const byMethod = { cash: 0, transfer: 0, card: 0, credit: 0 } as Record<Payment['method'], number>;
  for (const s of todays) for (const p of s.payments) byMethod[p.method] += p.amount;
  return {
    count: todays.length,
    revenue: todays.reduce((a, s) => a + s.total, 0),
    profit: todays.reduce((a, s) => a + s.profit, 0),
    byMethod,
  };
}
