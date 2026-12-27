import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  applySaleToStock, cartProfit, cartTotal, changeDue, daySummary, discountedTotal, expectedCash,
  expiringSoon, lineAmount, lineCost, lowStock, managerPinOk, money, needsManagerApproval,
  ownerSummaryMessage, paymentsCover, thermalReceiptText, whatsappLink, TAX,
  type CartLine, type Currency, type Customer, type Payment, type Product, type Sale, type Shift, type Staff,
} from './lib';
import { SEED_CUSTOMERS, SEED_PRODUCTS, SEED_SALES, STAFF } from './seed';
import { enqueue, flushQueue, loadQueue, queuedCount, SimulatedServerAdapter, type SyncEvent } from './sync';

// Offline-first data layer: everything on-device, checkout never waits for
// network. Mutations also enqueue sync events (src/sync.ts) that flush to
// the server adapter when online. Desktop swaps localStorage for SQLite
// behind this same API; mobile keeps it via Capacitor/PWA.
interface DB { products: Product[]; customers: Customer[]; sales: Sale[]; shift: Shift | null; shifts: Shift[] }
const KEY = 'selos-v1-db';
function loadDB(): DB {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem('selos-v0-db');
    if (raw) {
      const db = JSON.parse(raw) as DB;
      // migrate V0 saves: add weighed seed products if missing
      for (const p of SEED_PRODUCTS) if (!db.products.find((x) => x.id === p.id)) db.products.push(p);
      return db;
    }
  } catch { /* seed */ }
  return { products: SEED_PRODUCTS, customers: SEED_CUSTOMERS, sales: SEED_SALES, shift: null, shifts: [] };
}

type Screen = 'pos' | 'inventory' | 'credit' | 'reports' | 'shift';
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);
const SHOP = 'Demo Supermarket';

// Inline SVG icons (stroke, human-drawn feel) — no emoji UI.
const I = {
  till: <svg viewBox="0 0 24 24"><path d="M4 10h16v9H4zM4 10l2-6h12l2 6M8 14h3M15 14h1" /></svg>,
  box: <svg viewBox="0 0 24 24"><path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" /></svg>,
  book: <svg viewBox="0 0 24 24"><path d="M5 3h13a1 1 0 011 1v17l-3-2-3 2-3-2-3 2-2-1zM9 8h6M9 12h6" /></svg>,
  chart: <svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></svg>,
  clock: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>,
  scan: <svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 8v8M11 8v8M15 8v8" /></svg>,
  lock: <svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>,
};
const CAT_COLOURS: Record<string, string> = {
  Food: '#14532D', Drinks: '#1D4E89', Dairy: '#B7791F', Bakery: '#9A3412',
  Household: '#5B21B6', Fresh: '#1E7A46',
};
const monogram = (name: string) => name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export default function App() {
  const [db, setDbState] = useState<DB>(loadDB);
  const [user, setUser] = useState<Staff | null>(null);
  const [screen, setScreen] = useState<Screen>('pos');
  const [currency, setCurrency] = useState<Currency>('NGN');
  const [country, setCountry] = useState<keyof typeof TAX>('NG');
  const [online, setOnline] = useState(navigator.onLine);
  const [toast, setToast] = useState('');
  const [queue, setQueue] = useState<SyncEvent[]>(loadQueue);
  const [syncing, setSyncing] = useState(false);
  const adapter = useRef(new SimulatedServerAdapter());

  const setDb = (f: (d: DB) => DB) => setDbState((d) => f(d));
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(db)); }, [db]);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const demo = q.get('demo');
    if (demo) setUser(STAFF.find((s) => s.role === demo) ?? STAFF[0]);
    const scr = q.get('screen') as Screen | null;
    if (scr) setScreen(scr);
  }, []);
  // keyboard: F1..F5 switch tabs like a real till
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const map: Record<string, Screen> = { F1: 'pos', F2: 'inventory', F3: 'credit', F4: 'reports', F5: 'shift' };
      if (map[e.key]) { e.preventDefault(); setScreen(map[e.key]); }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);

  const m = (n: number) => money(n, currency);
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3400); };
  const summary = useMemo(() => daySummary(db.sales, today()), [db.sales]);
  const alerts = lowStock(db.products).length + expiringSoon(db.products).length;
  const pending = queuedCount(queue);

  const syncNow = async () => {
    if (!online) { flash('Offline — sales are queued safely on this till'); return; }
    setSyncing(true);
    const next = await flushQueue(adapter.current);
    setQueue(next); setSyncing(false);
    flash(queuedCount(next) === 0 ? 'All synced to server' : 'Sync incomplete — will retry');
  };
  const record = (entity: Parameters<typeof enqueue>[0], op: Parameters<typeof enqueue>[1], id: string, payload: unknown) =>
    setQueue(enqueue(entity, op, id, payload));

  if (!user) return <Login onLogin={setUser} />;

  const tabs: [Screen, string, ReactNode][] = [
    ['pos', 'Till', I.till], ['inventory', 'Stock', I.box], ['credit', 'Credit', I.book],
    ['reports', 'Reports', I.chart], ['shift', 'Shift', I.clock],
  ];

  return (
    <div className="shell">
      <header className="topbar">
        <div className="wordmark">Selos<span>working name · V1</span></div>
        <div className="top-stats">
          <span className="stat"><label>Today</label><b className="num">{m(summary.revenue)}</b></span>
          <span className="stat"><label>Sales</label><b className="num">{summary.count}</b></span>
          <span className={db.shift ? 'chip ok' : 'chip warn'}>{db.shift ? `Shift · ${db.shift.staff.split(' ')[0]}` : 'No shift open'}</span>
          <button className={online ? 'chip sync on' : 'chip sync off'} onClick={syncNow} title="Sync queued records to server">
            {syncing ? 'Syncing…' : online ? `Online · ${pending} queued` : `Offline · ${pending} queued`}
          </button>
        </div>
        <div className="top-tools">
          <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
            <option value="NGN">₦ NGN</option><option value="USD">$ USD</option><option value="GBP">£ GBP</option>
          </select>
          <select aria-label="Country and tax" value={country} onChange={(e) => setCountry(e.target.value as keyof typeof TAX)}>
            <option value="NG">Nigeria · {TAX.NG.label}</option>
            <option value="GB">UK · {TAX.GB.label}</option>
            <option value="US">US · {TAX.US.label}</option>
          </select>
          <span className="who">{user.name}</span>
          <button className="quiet" onClick={() => setUser(null)}>Lock</button>
        </div>
      </header>

      <main>
        <h1 className="screen-title">{{ pos: 'Till', inventory: 'Stock room', credit: 'Credit book', reports: 'Daily report', shift: 'Shift & drawer' }[screen]}</h1>
        {screen === 'pos' && <Pos db={db} setDb={setDb} user={user} m={m} currency={currency} country={country} flash={flash} record={record} goShift={() => setScreen('shift')} />}
        {screen === 'inventory' && <Inventory db={db} setDb={setDb} m={m} user={user} flash={flash} record={record} />}
        {screen === 'credit' && <Credit db={db} setDb={setDb} m={m} flash={flash} record={record} />}
        {screen === 'reports' && (user.role === 'owner'
          ? <Reports db={db} m={m} currency={currency} summary={summary} pending={pending} onSync={syncNow} />
          : <div className="panel"><h2>Owner only</h2><p className="muted">Reports are locked for cashier accounts. Ask the owner to log in.</p></div>)}
        {screen === 'shift' && <ShiftScreen db={db} setDb={setDb} user={user} m={m} flash={flash} record={record} />}
        <footer className="foot">
          <span>Selos V1 · offline-first · desktop + mobile · Nigeria &amp; international</span>
          <button className="quiet" onClick={() => { localStorage.removeItem(KEY); setDbState(loadDB()); flash('Demo data reset'); }}>Reset demo data</button>
        </footer>
      </main>

      <nav className="dock" aria-label="Main">
        {tabs.map(([s, label, icon]) => (
          <button key={s} className={screen === s ? 'dock-tab active' : 'dock-tab'} onClick={() => setScreen(s)}
            aria-current={screen === s ? 'page' : undefined}>
            <span className="dock-icon">{icon}{s === 'inventory' && alerts > 0 && <em className="badge">{alerts}</em>}</span>
            <span>{label}{s === 'reports' && user.role === 'cashier' ? ' · owner' : ''}</span>
          </button>
        ))}
      </nav>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function Login({ onLogin }: { onLogin: (s: Staff) => void }) {
  const [pin, setPin] = useState(''); const [err, setErr] = useState('');
  const tryPin = (p: string) => {
    const staff = STAFF.find((s) => s.pin === p);
    if (staff) onLogin(staff); else { setErr('Wrong PIN — try again'); setPin(''); }
  };
  return (
    <div className="login">
      <div className="login-card">
        <div className="wordmark big">Selos</div>
        <p className="login-sub">The operating system for selling.<br />Network down? NEPA take light? You still sell.</p>
        <div className="pin-dots" aria-label="PIN entry">{pin ? '●'.repeat(pin.length) : 'Enter staff PIN'}</div>
        <div className="pin-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'].map((k) => (
            <button key={k} onClick={() => {
              if (k === 'C') setPin('');
              else if (k === '✓') tryPin(pin);
              else if (pin.length < 4) { const p = pin + k; setPin(p); if (p.length === 4) tryPin(p); }
            }}>{k}</button>
          ))}
        </div>
        {err && <div className="err">{err}</div>}
        <small className="muted">Demo PINs — Owner <b>1234</b> · Adaeze <b>1111</b> · Tunde <b>2222</b></small>
      </div>
    </div>
  );
}

type RecordFn = (e: 'sale' | 'product' | 'customer' | 'shift', op: 'create' | 'update' | 'delete', id: string, payload: unknown) => void;

function Pos({ db, setDb, user, m, currency, country, flash, record, goShift }: {
  db: DB; setDb: (f: (d: DB) => DB) => void; user: Staff; m: (n: number) => string; currency: Currency;
  country: keyof typeof TAX; flash: (t: string) => void; record: RecordFn; goShift: () => void;
}) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pay, setPay] = useState<Record<Payment['method'], string>>({ cash: '', transfer: '', card: '', credit: '' });
  const [customerId, setCustomerId] = useState('');
  const [discountPct, setDiscountPct] = useState('0');
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [approval, setApproval] = useState<null | { action: () => void; label: string }>(null);
  const [managerPin, setManagerPin] = useState('');

  const subtotal = cartTotal(db.products, cart);
  const pct = Math.min(90, Math.max(0, parseFloat(discountPct) || 0));
  const total = discountedTotal(subtotal, pct);
  const discountAmt = subtotal - total;
  const tax = TAX[country];
  const taxIncluded = total - total / (1 + tax.rate);
  const payments: Payment[] = (Object.entries(pay) as [Payment['method'], string][])
    .map(([method, v]) => ({ method, amount: parseFloat(v) || 0 })).filter((p) => p.amount > 0);
  const covered = paymentsCover(payments, total) && total > 0;
  const creditAmount = payments.find((p) => p.method === 'credit')?.amount ?? 0;
  const categories = ['All', ...new Set(db.products.map((p) => p.category))];
  const visible = db.products.filter((p) =>
    (cat === 'All' || p.category === cat) &&
    (p.name.toLowerCase().includes(query.toLowerCase()) || p.barcode.includes(query)));

  const add = (p: Product, unit: CartLine['unit'] = 'piece', qty = 1) =>
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === p.id && l.unit === unit);
      if (i >= 0) return c.map((l, j) => (j === i ? { ...l, qty: +(l.qty + qty).toFixed(3) } : l));
      return [...c, { productId: p.id, qty, unit }];
    });
  const scan = () => {
    const p = db.products.find((x) => x.barcode === query.trim());
    if (p) { add(p, p.weighed ? 'kg' : 'piece', p.weighed ? 0.5 : 1); setQuery(''); flash(`Scanned: ${p.name}`); }
    else flash('No product with that barcode — try 615600026001');
  };
  const guard = (label: string, action: () => void) => {
    if (user.role === 'owner') action();
    else { setManagerPin(''); setApproval({ label, action }); }
  };

  const complete = (approvedBy?: string) => {
    if (!db.shift) { flash('Open a shift first so the drawer reconciles'); goShift(); return; }
    if (creditAmount > 0 && !customerId) { flash('Pick a customer for the credit part'); return; }
    const customer = db.customers.find((c) => c.id === customerId);
    if (customer && customer.balance + creditAmount > customer.limit) { flash(`${customer.name} would pass their credit limit`); return; }
    const sale: Sale = {
      id: uid(), at: new Date().toISOString(), cashier: user.name, total,
      profit: cartProfit(db.products, cart) - discountAmt, payments,
      customerId: customerId || undefined, discount: discountAmt || undefined, approvedBy,
      lines: cart.map((l) => { const p = db.products.find((x) => x.id === l.productId)!; return { name: p.name, qty: l.qty, unit: l.unit, amount: lineAmount(p, l), cost: lineCost(p, l) }; }),
    };
    setDb((d) => ({
      ...d,
      products: applySaleToStock(d.products, cart),
      sales: [...d.sales, sale],
      customers: d.customers.map((c) => (c.id === customerId ? { ...c, balance: c.balance + creditAmount } : c)),
    }));
    record('sale', 'create', sale.id, sale);
    setReceipt(sale); setCart([]); setPay({ cash: '', transfer: '', card: '', credit: '' }); setCustomerId(''); setDiscountPct('0');
  };
  const tryComplete = () => {
    if (needsManagerApproval(user.role, pct)) guard(`Approve ${pct}% discount`, () => complete('Owner (manager PIN)'));
    else complete();
  };

  return (
    <div className="pos">
      <section className="catalog">
        <div className="search-row">
          <input autoFocus placeholder="Search name or type barcode, then Enter" value={query} aria-label="Search products"
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && scan()} />
          <button className="scan-btn" onClick={scan}><span className="inline-icon">{I.scan}</span> Scan</button>
        </div>
        <div className="cat-tabs" role="tablist" aria-label="Categories">
          {categories.map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'cat active' : 'cat'}
              style={cat === c && CAT_COLOURS[c] ? { background: CAT_COLOURS[c], borderColor: CAT_COLOURS[c] } : undefined}
              onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="grid">
          {visible.map((p) => {
            const low = p.weighed ? (p.stockKg ?? 0) <= p.reorderAt : p.stock <= p.reorderAt;
            return (
              <article key={p.id} className="tag" onClick={() => add(p, p.weighed ? 'kg' : 'piece', p.weighed ? 0.5 : 1)}>
                <div className="tag-band" style={{ background: CAT_COLOURS[p.category] ?? '#14532D' }}>
                  <span className="monogram">{monogram(p.name)}</span><span>{p.category}</span>
                </div>
                <div className="tag-body">
                  <div className="tag-name">{p.name}</div>
                  <div className="tag-price num">{m(p.weighed ? (p.pricePerKg ?? p.price) : p.price)}<small>{p.weighed ? ' / kg' : ' / piece'}</small></div>
                  <div className={low ? 'stock low' : 'stock'}>{p.weighed ? `${p.stockKg ?? 0} kg left` : `${p.stock} in stock`}{low ? ' · LOW' : ''} · {p.barcode.slice(-4)}</div>
                  {p.weighed && (
                    <div className="weight-row" onClick={(e) => e.stopPropagation()}>
                      {[0.25, 0.5, 1, 2].map((w) => <button key={w} onClick={() => add(p, 'kg', w)}>{w}kg</button>)}
                    </div>
                  )}
                  {!p.weighed && p.cartonSize > 1 && (
                    <button className="carton" onClick={(e) => { e.stopPropagation(); add(p, 'carton'); }}>
                      + Carton of {p.cartonSize} · <span className="num">{m(p.cartonPrice)}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {visible.length === 0 && <p className="muted">No products match “{query}”.</p>}
        </div>
      </section>

      <section className="ticket" aria-label="Current sale">
        <div className="ticket-head"><h2>Ticket</h2><span className="muted">{cart.length} lines</span></div>
        {cart.length === 0 && <p className="muted">Tap a price tag or scan a barcode. Carton and kilo pricing built in — no calculator wahala.</p>}
        {cart.map((l) => {
          const p = db.products.find((x) => x.id === l.productId)!;
          const step = l.unit === 'kg' ? 0.25 : 1;
          return (
            <div key={l.productId + l.unit} className="line">
              <span className="line-name">{p.name}<small>{l.unit === 'kg' ? 'by weight' : l.unit}</small></span>
              <span className="qty">
                <button aria-label="Decrease" onClick={() => setCart(cart.map((x) => x === l ? { ...x, qty: +(x.qty - step).toFixed(3) } : x).filter((x) => x.qty > 0))}>−</button>
                <b className="num">{l.qty}{l.unit === 'kg' ? 'kg' : ''}</b>
                <button aria-label="Increase" onClick={() => setCart(cart.map((x) => x === l ? { ...x, qty: +(x.qty + step).toFixed(3) } : x))}>+</button>
              </span>
              <b className="num">{m(lineAmount(p, l))}</b>
            </div>
          );
        })}
        {cart.length > 0 && (
          <div className="ticket-actions">
            <label className="discount">Discount %
              <input inputMode="decimal" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} />
            </label>
            <button className="quiet danger-text" onClick={() => guard('Void whole ticket', () => { setCart([]); setDiscountPct('0'); flash('Ticket voided'); })}>Void ticket</button>
          </div>
        )}
        <div className="totals">
          {discountAmt > 0 && <div className="muted"><span>Subtotal</span><span className="num">{m(subtotal)}</span></div>}
          {discountAmt > 0 && <div className="muted"><span>Discount {pct}%{needsManagerApproval(user.role, pct) ? ' · manager PIN needed' : ''}</span><span className="num">−{m(discountAmt)}</span></div>}
          <div className="grand"><span>Total</span><b className="num">{m(total)}</b></div>
          <div className="muted"><span>{tax.label} included</span><span className="num">{m(taxIncluded)}</span></div>
          {user.role === 'owner' && cart.length > 0 && <div className="muted"><span>Profit on this sale</span><span className="num">{m(cartProfit(db.products, cart) - discountAmt)}</span></div>}
        </div>
        <h3>Payment</h3>
        {(['cash', 'transfer', 'card', 'credit'] as Payment['method'][]).map((method) => (
          <label key={method} className="pay-row">{method === 'credit' ? 'Credit book' : method[0].toUpperCase() + method.slice(1)}
            <input inputMode="numeric" placeholder="0" value={pay[method]} onChange={(e) => setPay({ ...pay, [method]: e.target.value })} />
            <button onClick={() => setPay({ ...pay, [method]: String(Math.max(0, total - payments.filter((p) => p.method !== method).reduce((a, p) => a + p.amount, 0))) })}>Rest</button>
          </label>
        ))}
        {creditAmount > 0 && (
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label="Credit customer">
            <option value="">Who is taking credit?</option>
            {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} — owes {m(c.balance)} / limit {m(c.limit)}</option>)}
          </select>
        )}
        <div className="change num">Paid {m(payments.reduce((a, p) => a + p.amount, 0))} · Change {m(changeDue(payments, total))}</div>
        <button className="primary big" disabled={!covered} onClick={tryComplete}>Complete sale</button>
        {!db.shift && <p className="warn-text">No shift open — open one so the drawer reconciles.</p>}
      </section>

      {approval && (
        <div className="modal">
          <div className="dialog">
            <div className="inline-icon big-icon">{I.lock}</div>
            <h2>Manager approval</h2>
            <p className="muted">{approval.label}. A manager (owner) PIN is required — this is recorded against the sale.</p>
            <input autoFocus type="password" inputMode="numeric" placeholder="Manager PIN" value={managerPin}
              onChange={(e) => setManagerPin(e.target.value)} />
            <div className="row">
              <button className="primary" onClick={() => {
                if (managerPinOk(STAFF, managerPin)) { const a = approval.action; setApproval(null); a(); }
                else flash('Wrong manager PIN');
              }}>Approve</button>
              <button onClick={() => setApproval(null)}>Cancel</button>
            </div>
            <small className="muted">Demo manager PIN: 1234</small>
          </div>
        </div>
      )}
      {receipt && <Receipt sale={receipt} m={m} currency={currency} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function Receipt({ sale, m, currency, onClose }: { sale: Sale; m: (n: number) => string; currency: Currency; onClose: () => void }) {
  const [width, setWidth] = useState<58 | 80>(80);
  const text = thermalReceiptText(sale, { shop: SHOP, widthMm: width, currency });
  return (
    <div className="modal" onClick={onClose}>
      <div className="receipt-wrap" onClick={(e) => e.stopPropagation()}>
        <div className={`thermal w${width}`} id="thermal-receipt"><pre>{text}</pre></div>
        <div className="receipt-tools">
          <div className="seg" role="group" aria-label="Receipt width">
            {([58, 80] as const).map((w) => <button key={w} className={width === w ? 'active' : ''} onClick={() => setWidth(w)}>{w}mm</button>)}
          </div>
          <button className="primary" onClick={() => window.print()}>Print thermal</button>
          <a className="button-link" target="_blank" rel="noreferrer"
            href={whatsappLink('', `Receipt from ${SHOP}\n${text}`)}>WhatsApp receipt</a>
          <button onClick={onClose}>New sale</button>
        </div>
        <p className="muted small">Fixed-width ESC/POS-ready layout. Total {m(sale.total)} · change {m(changeDue(sale.payments, sale.total))}.</p>
      </div>
    </div>
  );
}

function Inventory({ db, setDb, m, user, flash, record }: { db: DB; setDb: (f: (d: DB) => DB) => void; m: (n: number) => string; user: Staff; flash: (t: string) => void; record: RecordFn }) {
  const blank: Product = { id: '', name: '', barcode: '', category: 'Food', price: 0, cost: 0, stock: 0, reorderAt: 10, cartonSize: 1, cartonPrice: 0, expiry: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), emoji: '' };
  const [form, setForm] = useState<Product>(blank);
  const low = lowStock(db.products); const exp = expiringSoon(db.products);
  const save = () => {
    if (!form.name || form.price <= 0) { flash('Name and selling price required'); return; }
    const saved = form.id ? form : { ...form, id: uid(), barcode: form.barcode || '6156' + Math.floor(1e8 + Math.random() * 9e8) };
    setDb((d) => ({ ...d, products: form.id ? d.products.map((p) => (p.id === form.id ? saved : p)) : [...d.products, saved] }));
    record('product', form.id ? 'update' : 'create', saved.id, saved);
    setForm(blank); flash('Product saved');
  };
  return (
    <div>
      <div className="alerts">
        <div className="alert warn"><b>Low stock</b> — {low.length ? low.map((p) => `${p.name} (${p.stock})`).join(' · ') : 'none'}</div>
        <div className="alert danger"><b>Expiring within 30 days</b> — {exp.length ? exp.map((p) => `${p.name} (${p.expiry})`).join(' · ') : 'none'}. Sell earliest-expiry first (FEFO).</div>
      </div>
      <div className="split">
        <div className="table-wrap"><table>
          <thead><tr><th>Product</th><th>Price</th><th>Carton</th><th>Stock</th><th>Expiry</th>{user.role === 'owner' && <th>Margin</th>}<th></th></tr></thead>
          <tbody>
            {db.products.map((p) => (
              <tr key={p.id} className={(p.weighed ? (p.stockKg ?? 0) <= p.reorderAt : p.stock <= p.reorderAt) ? 'row-low' : ''}>
                <td><span className="mini-mono" style={{ background: CAT_COLOURS[p.category] ?? '#14532D' }}>{monogram(p.name)}</span> {p.name}
                  <br /><small className="muted num">{p.barcode} · {p.category}{p.weighed ? ' · weighed' : ''}</small></td>
                <td className="num">{m(p.weighed ? (p.pricePerKg ?? p.price) : p.price)}{p.weighed ? '/kg' : ''}</td>
                <td className="num">{!p.weighed && p.cartonSize > 1 ? `${p.cartonSize} · ${m(p.cartonPrice)}` : '—'}</td>
                <td className="num">{p.weighed ? `${p.stockKg ?? 0} kg` : p.stock}</td>
                <td className="num">{p.expiry}</td>
                {user.role === 'owner' && <td className="num">{Math.round(((p.price - p.cost) / p.price) * 100)}%</td>}
                <td><button onClick={() => setForm(p)}>Edit</button>{' '}
                  {user.role === 'owner' && <button onClick={() => { setDb((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) })); record('product', 'delete', p.id, { id: p.id }); flash('Deleted'); }}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <form className="panel" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <h2>{form.id ? 'Edit product' : 'Add product'}</h2>
          {([['name', 'Name', 'text'], ['barcode', 'Barcode (blank = auto)', 'text'], ['category', 'Category', 'text'],
            ['price', 'Selling price / piece (or /kg if weighed)', 'number'], ['cost', 'Cost price', 'number'], ['stock', 'Stock (pieces)', 'number'],
            ['reorderAt', 'Low-stock alert at', 'number'], ['cartonSize', 'Pieces per carton', 'number'], ['cartonPrice', 'Carton price', 'number'],
            ['expiry', 'Expiry date', 'date']] as [keyof Product, string, string][]).map(([k, label, type]) => (
            <label key={k}>{label}
              <input type={type} value={String(form[k] ?? '')} onChange={(e) => setForm({ ...form, [k]: type === 'number' ? Number(e.target.value) : e.target.value })} />
            </label>
          ))}
          <label className="check"><input type="checkbox" checked={!!form.weighed}
            onChange={(e) => setForm({ ...form, weighed: e.target.checked, pricePerKg: form.price, stockKg: form.stockKg ?? 0 })} /> Sold by weight (kg)</label>
          {form.weighed && <label>Stock (kg)<input type="number" step="0.1" value={form.stockKg ?? 0}
            onChange={(e) => setForm({ ...form, stockKg: Number(e.target.value), pricePerKg: form.price })} /></label>}
          <div className="row"><button className="primary" type="submit">Save product</button>
            {form.id && <button type="button" onClick={() => setForm(blank)}>Cancel</button>}</div>
        </form>
      </div>
    </div>
  );
}

function Credit({ db, setDb, m, flash, record }: { db: DB; setDb: (f: (d: DB) => DB) => void; m: (n: number) => string; flash: (t: string) => void; record: RecordFn }) {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [limit, setLimit] = useState('20000');
  const [repay, setRepay] = useState<Record<string, string>>({});
  return (
    <div className="split">
      <div className="table-wrap"><table>
        <thead><tr><th>Customer</th><th>Owes</th><th>Limit</th><th>Repayment</th><th></th></tr></thead>
        <tbody>
          {db.customers.map((c) => (
            <tr key={c.id}>
              <td>{c.name}<br /><small className="muted num">{c.phone}</small></td>
              <td className={c.balance > 0 ? 'owed num' : 'num'}>{m(c.balance)}</td>
              <td className="num">{m(c.limit)}</td>
              <td><input inputMode="numeric" placeholder="Amount" value={repay[c.id] ?? ''} onChange={(e) => setRepay({ ...repay, [c.id]: e.target.value })} />{' '}
                <button onClick={() => {
                  const amt = parseFloat(repay[c.id] ?? '') || 0;
                  if (amt <= 0) return;
                  setDb((d) => ({ ...d, customers: d.customers.map((x) => x.id === c.id ? { ...x, balance: Math.max(0, x.balance - amt) } : x) }));
                  record('customer', 'update', c.id, { id: c.id, repayment: amt });
                  setRepay({ ...repay, [c.id]: '' }); flash(`Repayment recorded for ${c.name}`);
                }}>Save</button></td>
              <td>{c.balance > 0 && c.phone && <a className="button-link small" target="_blank" rel="noreferrer"
                href={whatsappLink(c.phone, `Hello ${c.name}, gentle reminder from ${SHOP}: your balance is ${m(c.balance)}. Thank you!`)}>WhatsApp reminder</a>}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <form className="panel" onSubmit={(e) => {
        e.preventDefault(); if (!name) return;
        const c: Customer = { id: uid(), name, phone, balance: 0, limit: Number(limit) || 0 };
        setDb((d) => ({ ...d, customers: [...d.customers, c] }));
        record('customer', 'create', c.id, c);
        setName(''); setPhone(''); flash('Customer added to credit book');
      }}>
        <h2>Add customer</h2>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label>Phone (WhatsApp)<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>Credit limit<input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>
        <button className="primary">Add to credit book</button>
        <p className="muted">Total outstanding: <b className="num">{m(db.customers.reduce((a, c) => a + c.balance, 0))}</b>. Checkout enforces each limit automatically.</p>
      </form>
    </div>
  );
}

function Reports({ db, m, currency, summary, pending, onSync }: {
  db: DB; m: (n: number) => string; currency: Currency;
  summary: ReturnType<typeof daySummary>; pending: number; onSync: () => void;
}) {
  const [ownerPhone, setOwnerPhone] = useState('');
  const top = useMemo(() => {
    const map = new Map<string, { qty: number; amount: number }>();
    for (const s of db.sales.filter((x) => x.at.slice(0, 10) === today()))
      for (const l of s.lines) { const t = map.get(l.name) ?? { qty: 0, amount: 0 }; t.qty += l.qty; t.amount += l.amount; map.set(l.name, t); }
    return [...map.entries()].sort((a, b) => b[1].amount - a[1].amount).slice(0, 5);
  }, [db.sales]);
  const stockValue = db.products.reduce((a, p) => a + p.cost * (p.weighed ? (p.stockKg ?? 0) : p.stock), 0);
  const owed = db.customers.reduce((a, c) => a + c.balance, 0);
  const message = ownerSummaryMessage(summary, {
    shop: SHOP, currency, low: lowStock(db.products).length, expiring: expiringSoon(db.products).length, owed,
  });
  return (
    <div>
      <div className="ledger-strip">
        {([['Revenue today', m(summary.revenue)], ['Profit today', m(summary.profit)], ['Sales', String(summary.count)],
          ['Stock value (cost)', m(stockValue)], ['Credit outstanding', m(owed)]] as [string, string][]).map(([k, v]) => (
          <div key={k} className="ledger-cell"><span>{k}</span><b className="num">{v}</b></div>
        ))}
      </div>
      <div className="split">
        <div className="panel">
          <h2>Owner daily summary</h2>
          <pre className="summary-preview">{message}</pre>
          <label>Owner WhatsApp number<input placeholder="0803 000 0000" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} /></label>
          <div className="row">
            <a className="button-link primary-link" target="_blank" rel="noreferrer" href={whatsappLink(ownerPhone, message)}>Send on WhatsApp</a>
            <button onClick={() => { navigator.clipboard?.writeText(message); }}>Copy text</button>
          </div>
          <p className="muted">Works today via wa.me deep link — no account needed. Automatic nightly sending needs a WhatsApp Business API account (see STRATEGY.md).</p>
          <h2>Sync</h2>
          <p className="muted">{pending} record{pending === 1 ? '' : 's'} queued on this till. Sales never wait for network; the queue flushes when online.</p>
          <button onClick={onSync}>Sync now</button>
        </div>
        <div className="panel">
          <h2>Top sellers today</h2>
          {top.length === 0 && <p className="muted">No sales yet today.</p>}
          {top.map(([name, t]) => <div key={name} className="line"><span>{name} × {t.qty}</span><b className="num">{m(t.amount)}</b></div>)}
          <h2>Recent sales</h2>
          {[...db.sales].slice(-6).reverse().map((s) => (
            <div key={s.id} className="line">
              <span>{new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {s.cashier} · {s.payments.map((p) => p.method).join('+')}{s.discount ? ` · −${m(s.discount)} discount` : ''}</span>
              <b className="num">{m(s.total)}</b></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ShiftScreen({ db, setDb, user, m, flash, record }: { db: DB; setDb: (f: (d: DB) => DB) => void; user: Staff; m: (n: number) => string; flash: (t: string) => void; record: RecordFn }) {
  const [opening, setOpening] = useState('20000');
  const [counted, setCounted] = useState('');
  const shift = db.shift;
  const expected = shift ? expectedCash(shift, db.sales) : 0;
  const variance = counted ? Number(counted) - expected : 0;
  return (
    <div className="split">
      <div className="panel">
        <h2>{shift ? 'Close shift' : 'Open shift'}</h2>
        {!shift && <>
          <label>Opening cash float<input type="number" value={opening} onChange={(e) => setOpening(e.target.value)} /></label>
          <button className="primary big" onClick={() => {
            const s: Shift = { id: uid(), staff: user.name, openedAt: new Date().toISOString(), openingCash: Number(opening) || 0 };
            setDb((d) => ({ ...d, shift: s })); record('shift', 'create', s.id, s); flash('Shift opened');
          }}>Open shift as {user.name}</button>
        </>}
        {shift && <>
          <p>Opened by <b>{shift.staff}</b> at {new Date(shift.openedAt).toLocaleTimeString()} with float <span className="num">{m(shift.openingCash)}</span>.</p>
          <p>Expected cash in drawer: <b className="num">{m(expected)}</b> <span className="muted">(float + cash sales this shift)</span></p>
          <label>Counted cash in drawer<input type="number" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Count the drawer, enter it" /></label>
          {counted && <p className={variance === 0 ? 'ok-text' : 'warn-text'}>
            {variance === 0 ? 'Drawer balances exactly.' : variance > 0 ? `Over by ${m(variance)}` : `Short by ${m(-variance)} — investigate before closing.`}</p>}
          <button className="primary big" disabled={!counted} onClick={() => {
            const closed = { ...shift, closedAt: new Date().toISOString(), countedCash: Number(counted) };
            setDb((d) => ({ ...d, shift: null, shifts: [...d.shifts, closed] }));
            record('shift', 'update', shift.id, closed);
            setCounted(''); flash('Shift closed and reconciled');
          }}>Close shift</button>
        </>}
      </div>
      <div className="panel">
        <h2>Why this matters</h2>
        <p>Every sale, discount and void is tied to a cashier and a shift. Drawer shortages show up against a name — quiet shrinkage becomes visible on day one.</p>
        <h2>Past shifts</h2>
        {db.shifts.length === 0 && <p className="muted">None closed yet this demo.</p>}
        {[...db.shifts].reverse().map((s) => (
          <div key={s.id} className="line"><span>{s.staff} · {new Date(s.openedAt).toLocaleDateString()}</span>
            <span className="num">float {m(s.openingCash)} · counted {m(s.countedCash ?? 0)}</span></div>
        ))}
      </div>
    </div>
  );
}
