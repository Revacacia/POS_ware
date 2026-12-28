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
  emoji: string; // legacy seed field; UI uses monograms, not emoji tiles
  /** weighed goods (tomatoes, garri…): sold by kg, stock tracked in kg */
  weighed?: boolean;
  pricePerKg?: number;
  stockKg?: number;
}

export interface CartLine { productId: string; qty: number; unit: 'piece' | 'carton' | 'kg' }
export interface Payment { method: 'cash' | 'transfer' | 'card' | 'credit'; amount: number }
export interface Sale {
  id: string; at: string; cashier: string; lines: { name: string; qty: number; unit: string; amount: number; cost: number }[];
  total: number; profit: number; payments: Payment[]; customerId?: string;
  discount?: number; approvedBy?: string; voided?: boolean;
}
export interface Customer { id: string; name: string; phone: string; balance: number; limit: number }
export interface Staff { id: string; name: string; role: Role; pin: string }
export interface Shift { id: string; staff: string; openedAt: string; openingCash: number; closedAt?: string; countedCash?: number }

// Default currency is USD (Sam, 2026-12-28) and USD is now the base currency:
// seed/demo amounts are stored in dollars at US-store scale, and the NGN/GBP
// switcher converts from USD at the demo rates below.
// Production: per-store base currency + live/entered rates.
export const DEFAULT_CURRENCY: Currency = 'USD';
export const DEFAULT_COUNTRY = 'US';
export const RATES: Record<Currency, number> = { USD: 1, NGN: 1550, GBP: 0.79 };
export const SYMBOLS: Record<Currency, string> = { NGN: '₦', USD: '$', GBP: '£' };
// Per-country tax config (international from day one). NG VAT 7.5%, UK VAT 20%, US sales tax varies by state (demo 0, configurable).
export const TAX: Record<string, { label: string; rate: number }> = {
  NG: { label: 'VAT 7.5%', rate: 0.075 },
  GB: { label: 'VAT 20%', rate: 0.2 },
  US: { label: 'Sales tax (state)', rate: 0 },
};

export const round2 = (n: number) => Math.round(n * 100) / 100;
const LOCALES: Record<Currency, string> = { NGN: 'en-NG', USD: 'en-US', GBP: 'en-GB' };
export function money(amountUSD: number, currency: Currency = DEFAULT_CURRENCY): string {
  const v = amountUSD * RATES[currency];
  return SYMBOLS[currency] + v.toLocaleString(LOCALES[currency], { maximumFractionDigits: currency === 'NGN' ? 0 : 2, minimumFractionDigits: currency === 'NGN' ? 0 : 2 });
}

export function lineAmount(p: Product, line: CartLine): number {
  if (line.unit === 'kg') return round2((p.pricePerKg ?? p.price) * line.qty);
  return line.unit === 'carton' ? p.cartonPrice * line.qty : p.price * line.qty;
}
export function linePieces(p: Product, line: CartLine): number {
  if (line.unit === 'kg') return 0; // weighed stock tracked separately in kg
  return line.unit === 'carton' ? p.cartonSize * line.qty : line.qty;
}
export function lineCost(p: Product, line: CartLine): number {
  if (line.unit === 'kg') return round2(p.cost * line.qty); // cost = cost per kg for weighed goods
  return p.cost * linePieces(p, line);
}
export function cartTotal(products: Product[], cart: CartLine[]): number {
  return round2(cart.reduce((sum, l) => {
    const p = products.find((x) => x.id === l.productId);
    return p ? sum + lineAmount(p, l) : sum;
  }, 0));
}
export function cartProfit(products: Product[], cart: CartLine[]): number {
  return round2(cart.reduce((sum, l) => {
    const p = products.find((x) => x.id === l.productId);
    return p ? sum + lineAmount(p, l) - lineCost(p, l) : sum;
  }, 0));
}
/** Apply a completed sale to stock. Returns new product list (immutable). */
export function applySaleToStock(products: Product[], cart: CartLine[]): Product[] {
  return products.map((p) => {
    const lines = cart.filter((x) => x.productId === p.id);
    if (!lines.length) return p;
    let stock = p.stock; let stockKg = p.stockKg ?? 0;
    for (const l of lines) {
      if (l.unit === 'kg') stockKg = Math.max(0, +(stockKg - l.qty).toFixed(3));
      else stock = Math.max(0, stock - linePieces(p, l));
    }
    return { ...p, stock, stockKg };
  });
}
/** Discount: returns discounted total. Discounts/voids by a cashier need manager approval. */
export function discountedTotal(total: number, discountPct: number): number {
  return round2(total * (1 - Math.min(90, Math.max(0, discountPct)) / 100));
}
export function needsManagerApproval(role: Role, discountPct: number): boolean {
  return role !== 'owner' && discountPct > 0;
}
export function managerPinOk(staff: Staff[], pin: string): Staff | null {
  return staff.find((s) => s.role === 'owner' && s.pin === pin) ?? null;
}
export function paymentsCover(payments: Payment[], total: number): boolean {
  return round2(payments.reduce((s, p) => s + p.amount, 0)) >= round2(total) - 0.001;
}
export function changeDue(payments: Payment[], total: number): number {
  return Math.max(0, round2(payments.reduce((s, p) => s + p.amount, 0) - total));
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
  return round2(shift.openingCash + cash);
}
export function daySummary(sales: Sale[], dayISO: string) {
  const todays = sales.filter((s) => s.at.slice(0, 10) === dayISO);
  const byMethod = { cash: 0, transfer: 0, card: 0, credit: 0 } as Record<Payment['method'], number>;
  for (const s of todays) for (const p of s.payments) byMethod[p.method] = round2(byMethod[p.method] + p.amount);
  return {
    count: todays.length,
    revenue: round2(todays.reduce((a, s) => a + s.total, 0)),
    profit: round2(todays.reduce((a, s) => a + s.profit, 0)),
    byMethod,
  };
}

/** Owner nightly summary as a WhatsApp-ready message + wa.me deep link (no API account needed). */
export function ownerSummaryMessage(summary: ReturnType<typeof daySummary>, opts: { shop: string; currency: Currency; low: number; expiring: number; owed: number }): string {
  const m = (n: number) => money(n, opts.currency);
  return [
    `${opts.shop} — daily summary`,
    `Revenue: ${m(summary.revenue)} from ${summary.count} sales`,
    `Profit: ${m(summary.profit)}`,
    `Cash ${m(summary.byMethod.cash)} · Transfer ${m(summary.byMethod.transfer)} · Card ${m(summary.byMethod.card)} · Credit ${m(summary.byMethod.credit)}`,
    `Low stock: ${opts.low} products · Expiring soon: ${opts.expiring}`,
    `Customers owe: ${m(opts.owed)}`,
    `— Selos`,
  ].join('\n');
}
export function whatsappLink(phone: string, message: string): string {
  const raw = phone.replace(/[^0-9]/g, '');
  const digits = raw.startsWith('0') ? '234' + raw.slice(1) : raw;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
/** Thermal receipt as fixed-width plain text (58mm = 32 cols, 80mm = 48 cols).
 *  This is the exact payload an ESC/POS printer receives in production. */
export function thermalReceiptText(sale: Sale, opts: { shop: string; widthMm: 58 | 80; currency: Currency }): string {
  const cols = opts.widthMm === 58 ? 32 : 48;
  const m = (n: number) => money(n, opts.currency);
  const row = (a: string, b: string) => a.slice(0, cols - b.length - 1).padEnd(cols - b.length) + b;
  const lines = [
    opts.shop.toUpperCase().padStart(Math.floor((cols + opts.shop.length) / 2)),
    new Date(sale.at).toLocaleString(),
    `Cashier: ${sale.cashier}`,
    '-'.repeat(cols),
    ...sale.lines.map((l) => row(`${l.qty} x ${l.name} (${l.unit})`, m(l.amount))),
    '-'.repeat(cols),
  ];
  if (sale.discount) lines.push(row('Discount', '-' + m(sale.discount)));
  lines.push(row('TOTAL', m(sale.total)));
  for (const p of sale.payments) lines.push(row(p.method, m(p.amount)));
  lines.push(row('Change', m(changeDue(sale.payments, sale.total))), '', 'Thank you for shopping with us', 'Powered by Selos');
  return lines.join('\n');
}
