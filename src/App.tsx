import { useEffect, useMemo, useState } from 'react';
import {
  applySaleToStock, cartProfit, cartTotal, changeDue, daySummary, expectedCash, expiringSoon,
  lineAmount, lowStock, money, paymentsCover, TAX,
  type CartLine, type Currency, type Customer, type Payment, type Product, type Sale, type Shift, type Staff,
} from './lib';
import { SEED_CUSTOMERS, SEED_PRODUCTS, SEED_SALES, STAFF } from './seed';

// ---------------------------------------------------------------------------
// Offline-first data layer (V0): everything lives on-device in localStorage,
// so checkout never waits for network. The store shape below is the sync
// contract: each record carries id + updatedAt, sales are append-only events,
// and a sync engine (V1) can push/pull deltas without changing the UI.
// Desktop (Electron/Tauri) swaps localStorage for SQLite behind this same API;
// mobile (Capacitor/PWA) keeps it as-is.
// ---------------------------------------------------------------------------
interface DB { products: Product[]; customers: Customer[]; sales: Sale[]; shift: Shift | null; shifts: Shift[] }
const KEY = 'selos-v0-db';
function loadDB(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* fall through to seed */ }
  return { products: SEED_PRODUCTS, customers: SEED_CUSTOMERS, sales: SEED_SALES, shift: null, shifts: [] };
}

type Screen = 'pos' | 'inventory' | 'credit' | 'reports' | 'shift';
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);

export default function App() {
  const [db, setDb] = useState<DB>(loadDB);
  const [user, setUser] = useState<Staff | null>(null);
  const [screen, setScreen] = useState<Screen>('pos');
  const [currency, setCurrency] = useState<Currency>('NGN');
  const [country, setCountry] = useState<keyof typeof TAX>('NG');
  const [online, setOnline] = useState(navigator.onLine);
  const [toast, setToast] = useState('');

  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(db)); }, [db]);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  // Demo/testing hooks: ?demo=owner|cashier auto-login, ?screen=reports deep-link.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const demo = q.get('demo');
    if (demo) setUser(STAFF.find((s) => s.role === demo) ?? STAFF[0]);
    const scr = q.get('screen') as Screen | null;
    if (scr) setScreen(scr);
  }, []);

  const m = (n: number) => money(n, currency);
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(''), 3200); };
  const summary = useMemo(() => daySummary(db.sales, today()), [db.sales]);
  const alerts = lowStock(db.products).length + expiringSoon(db.products).length;

  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="shell">
      <aside>
        <div className="brand">Selos<span>working name · V0</span></div>
        <nav>
          {([['pos', '🛒 Checkout'], ['inventory', `📦 Inventory${alerts ? ` (${alerts})` : ''}`], ['credit', '📒 Credit book'], ['reports', '📊 Reports'], ['shift', '🕐 Shift']] as [Screen, string][]).map(([s, label]) => (
            <button key={s} className={screen === s ? 'active' : ''} onClick={() => setScreen(s)}
              disabled={user.role === 'cashier' && s === 'reports'} title={user.role === 'cashier' && s === 'reports' ? 'Owner only' : ''}>
              {label}{user.role === 'cashier' && s === 'reports' ? ' 🔒' : ''}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className={online ? 'net on' : 'net off'}>{online ? '● Online — sync ready' : '● Offline — still selling'}</div>
          <label>Currency
            <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              <option value="NGN">₦ NGN</option><option value="USD">$ USD</option><option value="GBP">£ GBP</option>
            </select>
          </label>
          <label>Country / tax
            <select value={country} onChange={(e) => setCountry(e.target.value as keyof typeof TAX)}>
              <option value="NG">Nigeria · {TAX.NG.label}</option>
              <option value="GB">United Kingdom · {TAX.GB.label}</option>
              <option value="US">United States · {TAX.US.label}</option>
            </select>
          </label>
          <div className="who">{user.name}<button onClick={() => setUser(null)}>Lock</button></div>
          <button className="ghost" onClick={() => { localStorage.removeItem(KEY); setDb(loadDB()); flash('Demo data reset'); }}>Reset demo data</button>
        </div>
      </aside>

      <main>
        <header>
          <h1>{({ pos: 'Checkout', inventory: 'Inventory', credit: 'Customer credit book', reports: 'Daily report', shift: 'Shift & cash reconciliation' } as Record<Screen, string>)[screen]}</h1>
          <div className="head-stats">
            <span>Today <b>{m(summary.revenue)}</b></span>
            <span>{summary.count} sales</span>
            <span className={db.shift ? 'pill ok' : 'pill warn'}>{db.shift ? `Shift open · ${db.shift.staff}` : 'No shift open'}</span>
          </div>
        </header>

        {screen === 'pos' && <Pos db={db} setDb={setDb} user={user} m={m} country={country} flash={flash} goShift={() => setScreen('shift')} />}
        {screen === 'inventory' && <Inventory db={db} setDb={setDb} m={m} user={user} flash={flash} />}
        {screen === 'credit' && <Credit db={db} setDb={setDb} m={m} flash={flash} />}
        {screen === 'reports' && <Reports db={db} m={m} summary={summary} />}
        {screen === 'shift' && <ShiftScreen db={db} setDb={setDb} user={user} m={m} flash={flash} />}
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Login({ onLogin }: { onLogin: (s: Staff) => void }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const tryPin = (p: string) => {
    const staff = STAFF.find((s) => s.pin === p);
    if (staff) onLogin(staff); else { setErr('Wrong PIN'); setPin(''); }
  };
  return (
    <div className="login">
      <div className="login-card">
        <div className="brand big">Selos</div>
        <p>The operating system for selling.<br />Works offline. Desktop + mobile. Nigeria &amp; international.</p>
        <div className="pin-dots">{'●'.repeat(pin.length) || 'Enter staff PIN'}</div>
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
        <small>Demo PINs — Owner: <b>1234</b> · Cashier Adaeze: <b>1111</b> · Cashier Tunde: <b>2222</b></small>
      </div>
    </div>
  );
}

function Pos({ db, setDb, user, m, country, flash, goShift }: {
  db: DB; setDb: (f: (d: DB) => DB) => void; user: Staff; m: (n: number) => string;
  country: keyof typeof TAX; flash: (t: string) => void; goShift: () => void;
}) {
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [pay, setPay] = useState<Record<Payment['method'], string>>({ cash: '', transfer: '', card: '', credit: '' });
  const [customerId, setCustomerId] = useState('');
  const [receipt, setReceipt] = useState<Sale | null>(null);

  const total = cartTotal(db.products, cart);
  const tax = TAX[country];
  const taxIncluded = total - total / (1 + tax.rate);
  const payments: Payment[] = (Object.entries(pay) as [Payment['method'], string][])
    .map(([method, v]) => ({ method, amount: parseFloat(v) || 0 })).filter((p) => p.amount > 0);
  const covered = paymentsCover(payments, total) && total > 0;
  const creditAmount = payments.find((p) => p.method === 'credit')?.amount ?? 0;

  const visible = db.products.filter((p) =>
    p.name.toLowerCase().includes(query.toLowerCase()) || p.barcode.includes(query) || p.category.toLowerCase().includes(query.toLowerCase()));

  const add = (p: Product, unit: 'piece' | 'carton' = 'piece') =>
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === p.id && l.unit === unit);
      if (i >= 0) return c.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { productId: p.id, qty: 1, unit }];
    });

  const scanSimulated = () => {
    const p = db.products.find((x) => x.barcode === query.trim());
    if (p) { add(p); setQuery(''); flash(`Scanned: ${p.name}`); }
    else flash('No product with that barcode — try 615600026001');
  };

  const complete = () => {
    if (!db.shift) { flash('Open a shift first so cash reconciles'); goShift(); return; }
    if (creditAmount > 0 && !customerId) { flash('Pick a customer for the credit part'); return; }
    const customer = db.customers.find((c) => c.id === customerId);
    if (customer && customer.balance + creditAmount > customer.limit) { flash(`${customer.name} would pass their credit limit`); return; }
    const sale: Sale = {
      id: uid(), at: new Date().toISOString(), cashier: user.name, total,
      profit: cartProfit(db.products, cart), payments, customerId: customerId || undefined,
      lines: cart.map((l) => { const p = db.products.find((x) => x.id === l.productId)!; return { name: p.name, qty: l.qty, unit: l.unit, amount: lineAmount(p, l), cost: p.cost * (l.unit === 'carton' ? p.cartonSize * l.qty : l.qty) }; }),
    };
    setDb((d) => ({
      ...d,
      products: applySaleToStock(d.products, cart),
      sales: [...d.sales, sale],
      customers: d.customers.map((c) => (c.id === customerId ? { ...c, balance: c.balance + creditAmount } : c)),
    }));
    setReceipt(sale); setCart([]); setPay({ cash: '', transfer: '', card: '', credit: '' }); setCustomerId('');
  };

  return (
    <div className="pos">
      <section className="catalog">
        <div className="search-row">
          <input autoFocus placeholder="Search name, category, or type barcode + Scan…" value={query}
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && scanSimulated()} />
          <button onClick={scanSimulated}>📷 Scan</button>
        </div>
        <div className="grid">
          {visible.map((p) => (
            <div key={p.id} className="card" onClick={() => add(p)}>
              <div className="emoji">{p.emoji}</div>
              <div className="card-name">{p.name}</div>
              <div className="card-price">{m(p.price)} <small>/ piece</small></div>
              <div className={p.stock <= p.reorderAt ? 'stock low' : 'stock'}>{p.stock} in stock{p.stock <= p.reorderAt ? ' · LOW' : ''}</div>
              {p.cartonSize > 1 && (
                <button className="carton" onClick={(e) => { e.stopPropagation(); add(p, 'carton'); }}>
                  + Carton of {p.cartonSize} · {m(p.cartonPrice)}
                </button>
              )}
            </div>
          ))}
          {visible.length === 0 && <p className="muted">No products match “{query}”.</p>}
        </div>
      </section>

      <section className="till">
        <h2>Cart</h2>
        {cart.length === 0 && <p className="muted">Tap products to add. Carton pricing built in — no calculator wahala.</p>}
        {cart.map((l) => {
          const p = db.products.find((x) => x.id === l.productId)!;
          return (
            <div key={l.productId + l.unit} className="line">
              <span>{p.emoji} {p.name} <small>({l.unit})</small></span>
              <span className="qty">
                <button onClick={() => setCart(cart.map((x) => x === l ? { ...x, qty: Math.max(0, x.qty - 1) } : x).filter((x) => x.qty > 0))}>−</button>
                {l.qty}
                <button onClick={() => setCart(cart.map((x) => x === l ? { ...x, qty: x.qty + 1 } : x))}>+</button>
              </span>
              <b>{m(lineAmount(p, l))}</b>
            </div>
          );
        })}
        <div className="totals">
          <div><span>Total</span><b>{m(total)}</b></div>
          <div className="muted"><span>{tax.label} included</span><span>{m(taxIncluded)}</span></div>
          {user.role === 'owner' && <div className="muted"><span>Profit on this sale</span><span>{m(cartProfit(db.products, cart))}</span></div>}
        </div>
        <h3>Split payment</h3>
        {(['cash', 'transfer', 'card', 'credit'] as Payment['method'][]).map((method) => (
          <label key={method} className="pay-row">{method === 'credit' ? 'Credit book' : method[0].toUpperCase() + method.slice(1)}
            <input inputMode="numeric" placeholder="0" value={pay[method]} onChange={(e) => setPay({ ...pay, [method]: e.target.value })} />
            <button onClick={() => setPay({ ...pay, [method]: String(Math.max(0, total - payments.filter((p) => p.method !== method).reduce((a, p) => a + p.amount, 0))) })}>Rest</button>
          </label>
        ))}
        {creditAmount > 0 && (
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Who is taking credit?</option>
            {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} — owes {m(c.balance)} / limit {m(c.limit)}</option>)}
          </select>
        )}
        <div className="change">Paid {m(payments.reduce((a, p) => a + p.amount, 0))} · Change {m(changeDue(payments, total))}</div>
        <button className="primary big" disabled={!covered} onClick={complete}>Complete sale</button>
        {!db.shift && <p className="warn-text">No shift open — sale will ask you to open one so cash reconciles.</p>}
      </section>

      {receipt && (
        <div className="modal" onClick={() => setReceipt(null)}>
          <div className="receipt" onClick={(e) => e.stopPropagation()}>
            <h2>Selos</h2><p className="muted">Demo Supermarket · {new Date(receipt.at).toLocaleString()}<br />Cashier: {receipt.cashier}</p>
            {receipt.lines.map((l, i) => <div key={i} className="line"><span>{l.qty} × {l.name} ({l.unit})</span><b>{m(l.amount)}</b></div>)}
            <div className="totals"><div><span>Total</span><b>{m(receipt.total)}</b></div>
              {receipt.payments.map((p, i) => <div key={i} className="muted"><span>{p.method}</span><span>{m(p.amount)}</span></div>)}
              <div className="muted"><span>Change</span><span>{m(changeDue(receipt.payments, receipt.total))}</span></div></div>
            <p className="muted">Thank you! Receipt also sendable via WhatsApp (V1).</p>
            <div className="row"><button className="primary" onClick={() => window.print()}>🖨 Print receipt</button>
              <button onClick={() => setReceipt(null)}>New sale</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function Inventory({ db, setDb, m, user, flash }: { db: DB; setDb: (f: (d: DB) => DB) => void; m: (n: number) => string; user: Staff; flash: (t: string) => void }) {
  const blank: Product = { id: '', name: '', barcode: '', category: 'Food', price: 0, cost: 0, stock: 0, reorderAt: 10, cartonSize: 1, cartonPrice: 0, expiry: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), emoji: '📦' };
  const [form, setForm] = useState<Product>(blank);
  const low = lowStock(db.products); const exp = expiringSoon(db.products);
  const save = () => {
    if (!form.name || form.price <= 0) { flash('Name and selling price required'); return; }
    setDb((d) => ({ ...d, products: form.id ? d.products.map((p) => (p.id === form.id ? form : p)) : [...d.products, { ...form, id: uid(), barcode: form.barcode || '6156' + Math.floor(1e8 + Math.random() * 9e8) }] }));
    setForm(blank); flash('Product saved');
  };
  return (
    <div>
      <div className="alerts">
        <div className="alert warn">⚠ Low stock: {low.length ? low.map((p) => `${p.name} (${p.stock})`).join(' · ') : 'none'}</div>
        <div className="alert danger">⏳ Expiring ≤30 days: {exp.length ? exp.map((p) => `${p.name} (${p.expiry})`).join(' · ') : 'none'} — sell earliest-expiry first (FEFO).</div>
      </div>
      <div className="split">
        <table>
          <thead><tr><th>Product</th><th>Price</th><th>Carton</th><th>Stock</th><th>Expiry</th>{user.role === 'owner' && <th>Margin</th>}<th></th></tr></thead>
          <tbody>
            {db.products.map((p) => (
              <tr key={p.id} className={p.stock <= p.reorderAt ? 'row-low' : ''}>
                <td>{p.emoji} {p.name}<br /><small className="muted">{p.barcode} · {p.category}</small></td>
                <td>{m(p.price)}</td>
                <td>{p.cartonSize > 1 ? `${p.cartonSize} · ${m(p.cartonPrice)}` : '—'}</td>
                <td>{p.stock}{p.stock <= p.reorderAt ? ' ⚠' : ''}</td>
                <td>{p.expiry}</td>
                {user.role === 'owner' && <td>{Math.round(((p.price - p.cost) / p.price) * 100)}%</td>}
                <td><button onClick={() => setForm(p)}>Edit</button>{' '}
                  {user.role === 'owner' && <button onClick={() => { setDb((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) })); flash('Deleted'); }}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <form className="panel" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <h2>{form.id ? 'Edit product' : 'Add product'}</h2>
          {([['name', 'Name', 'text'], ['barcode', 'Barcode (blank = auto)', 'text'], ['category', 'Category', 'text'],
            ['price', 'Selling price / piece', 'number'], ['cost', 'Cost price / piece', 'number'], ['stock', 'Stock (pieces)', 'number'],
            ['reorderAt', 'Low-stock alert at', 'number'], ['cartonSize', 'Pieces per carton', 'number'], ['cartonPrice', 'Carton price', 'number'],
            ['expiry', 'Expiry date', 'date'], ['emoji', 'Emoji', 'text']] as [keyof Product, string, string][]).map(([k, label, type]) => (
            <label key={k}>{label}
              <input type={type} value={String(form[k])} onChange={(e) => setForm({ ...form, [k]: type === 'number' ? Number(e.target.value) : e.target.value })} />
            </label>
          ))}
          <div className="row"><button className="primary" type="submit">Save product</button>
            {form.id && <button type="button" onClick={() => setForm(blank)}>Cancel</button>}</div>
        </form>
      </div>
    </div>
  );
}

function Credit({ db, setDb, m, flash }: { db: DB; setDb: (f: (d: DB) => DB) => void; m: (n: number) => string; flash: (t: string) => void }) {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [limit, setLimit] = useState('20000');
  const [repay, setRepay] = useState<Record<string, string>>({});
  return (
    <div className="split">
      <table>
        <thead><tr><th>Customer</th><th>Owes</th><th>Limit</th><th>Record repayment</th></tr></thead>
        <tbody>
          {db.customers.map((c) => (
            <tr key={c.id}>
              <td>{c.name}<br /><small className="muted">{c.phone}</small></td>
              <td className={c.balance > 0 ? 'owed' : ''}>{m(c.balance)}</td>
              <td>{m(c.limit)}</td>
              <td><input inputMode="numeric" placeholder="Amount" value={repay[c.id] ?? ''} onChange={(e) => setRepay({ ...repay, [c.id]: e.target.value })} />{' '}
                <button onClick={() => {
                  const amt = parseFloat(repay[c.id] ?? '') || 0;
                  if (amt <= 0) return;
                  setDb((d) => ({ ...d, customers: d.customers.map((x) => x.id === c.id ? { ...x, balance: Math.max(0, x.balance - amt) } : x) }));
                  setRepay({ ...repay, [c.id]: '' }); flash(`Repayment recorded for ${c.name}`);
                }}>Save</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="panel" onSubmit={(e) => {
        e.preventDefault(); if (!name) return;
        setDb((d) => ({ ...d, customers: [...d.customers, { id: uid(), name, phone, balance: 0, limit: Number(limit) || 0 }] }));
        setName(''); setPhone(''); flash('Customer added to credit book');
      }}>
        <h2>Add customer</h2>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label>Phone (WhatsApp reminders in V1)<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>Credit limit<input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>
        <button className="primary">Add to credit book</button>
        <p className="muted">Total outstanding: <b>{m(db.customers.reduce((a, c) => a + c.balance, 0))}</b>. Credit sales at checkout check the limit automatically.</p>
      </form>
    </div>
  );
}

function Reports({ db, m, summary }: { db: DB; m: (n: number) => string; summary: ReturnType<typeof daySummary> }) {
  const top = useMemo(() => {
    const map = new Map<string, { qty: number; amount: number }>();
    for (const s of db.sales.filter((x) => x.at.slice(0, 10) === today()))
      for (const l of s.lines) { const t = map.get(l.name) ?? { qty: 0, amount: 0 }; t.qty += l.qty; t.amount += l.amount; map.set(l.name, t); }
    return [...map.entries()].sort((a, b) => b[1].amount - a[1].amount).slice(0, 5);
  }, [db.sales]);
  const stockValue = db.products.reduce((a, p) => a + p.cost * p.stock, 0);
  return (
    <div>
      <div className="kpis">
        <div className="kpi"><span>Revenue today</span><b>{m(summary.revenue)}</b></div>
        <div className="kpi"><span>Profit today</span><b>{m(summary.profit)}</b></div>
        <div className="kpi"><span>Sales</span><b>{summary.count}</b></div>
        <div className="kpi"><span>Stock value (cost)</span><b>{m(stockValue)}</b></div>
        <div className="kpi"><span>Credit outstanding</span><b>{m(db.customers.reduce((a, c) => a + c.balance, 0))}</b></div>
      </div>
      <div className="split">
        <div className="panel">
          <h2>Owner daily summary</h2>
          <p>Good evening 👋 Today you sold <b>{m(summary.revenue)}</b> across <b>{summary.count} sales</b>, profit <b>{m(summary.profit)}</b>.</p>
          <ul>
            <li>Cash {m(summary.byMethod.cash)} · Transfer {m(summary.byMethod.transfer)} · Card {m(summary.byMethod.card)} · Credit {m(summary.byMethod.credit)}</li>
            <li>{lowStock(db.products).length} products low on stock, {expiringSoon(db.products).length} expiring within 30 days.</li>
            <li>Customers owe you {m(db.customers.reduce((a, c) => a + c.balance, 0))}.</li>
          </ul>
          <p className="muted">V1 sends this to the owner on WhatsApp every night automatically — no login needed to know how the shop did.</p>
        </div>
        <div className="panel">
          <h2>Top sellers today</h2>
          {top.length === 0 && <p className="muted">No sales yet today.</p>}
          {top.map(([name, t]) => <div key={name} className="line"><span>{name} × {t.qty}</span><b>{m(t.amount)}</b></div>)}
          <h2>Recent sales</h2>
          {[...db.sales].slice(-6).reverse().map((s) => (
            <div key={s.id} className="line"><span>{new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {s.cashier} · {s.payments.map((p) => p.method).join('+')}</span><b>{m(s.total)}</b></div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ShiftScreen({ db, setDb, user, m, flash }: { db: DB; setDb: (f: (d: DB) => DB) => void; user: Staff; m: (n: number) => string; flash: (t: string) => void }) {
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
            setDb((d) => ({ ...d, shift: { id: uid(), staff: user.name, openedAt: new Date().toISOString(), openingCash: Number(opening) || 0 } }));
            flash('Shift opened');
          }}>Open shift as {user.name}</button>
        </>}
        {shift && <>
          <p>Opened by <b>{shift.staff}</b> at {new Date(shift.openedAt).toLocaleTimeString()} with float {m(shift.openingCash)}.</p>
          <p>Expected cash in drawer now: <b>{m(expected)}</b> <span className="muted">(float + cash sales this shift)</span></p>
          <label>Counted cash in drawer<input type="number" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Count the drawer, enter it" /></label>
          {counted && <p className={variance === 0 ? 'ok-text' : 'warn-text'}>
            {variance === 0 ? '✅ Drawer balances exactly.' : variance > 0 ? `⚠ Over by ${m(variance)}` : `🚨 Short by ${m(-variance)} — investigate before closing.`}</p>}
          <button className="primary big" disabled={!counted} onClick={() => {
            setDb((d) => ({ ...d, shift: null, shifts: [...d.shifts, { ...shift, closedAt: new Date().toISOString(), countedCash: Number(counted) }] }));
            setCounted(''); flash('Shift closed and reconciled');
          }}>Close shift</button>
        </>}
      </div>
      <div className="panel">
        <h2>Why this matters</h2>
        <p>Every sale is tied to a cashier and a shift. Voids, discounts and drawer shortages show up against a name — the quiet shrinkage Sellismart talks about becomes visible on day one.</p>
        <h2>Past shifts</h2>
        {db.shifts.length === 0 && <p className="muted">None closed yet this demo.</p>}
        {[...db.shifts].reverse().map((s) => (
          <div key={s.id} className="line"><span>{s.staff} · {new Date(s.openedAt).toLocaleDateString()}</span>
            <span>float {m(s.openingCash)} · counted {m(s.countedCash ?? 0)}</span></div>
        ))}
      </div>
    </div>
  );
}
