import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  applySaleToStock, cartProfit, cartTotal, changeDue, daySummary, discountedTotal, expectedCash,
  expiringSoon, lineAmount, lineCost, lowStock, managerPinOk, money, needsManagerApproval,
  ownerSummaryMessage, paymentsCover, thermalReceiptText, whatsappLink, TAX, DEFAULT_CURRENCY, DEFAULT_COUNTRY,
  type CartLine, type Currency, type Customer, type Payment, type Product, type Sale, type Shift, type Staff,
} from './lib';
import { STAFF, demoStore, deleteSampleData, emptyStore, hasSampleData, sampleCounts, type StoreDB } from './seed';
import {
  authenticate, clearSession, createAccount, loadAccount, loadSession, saveAccount, saveSession,
  validateSignup, type Account, type SignupInput,
} from './auth';
import { CountUp, useClosing, useScrollReveals } from './motion';
import { enqueue, flushQueue, loadQueue, queuedCount, SimulatedServerAdapter, type SyncEvent } from './sync';

// Offline-first data layer: everything on-device, checkout never waits for
// network. Mutations also enqueue sync events (src/sync.ts) that flush to
// the server adapter when online. Desktop swaps localStorage for SQLite
// behind this same API; mobile keeps it via Capacitor/PWA.
type DB = StoreDB;
// v2 key: US-store-scale USD demo reseeds cleanly instead of migrating the old
// NGN-scale demo. An emptied store stays empty — seed products are never
// silently re-added (sample data is deletable, Sam 2026-12-28).
const KEY = 'selos-v2-db';
function loadDB(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DB;
      if (db && Array.isArray(db.products) && db.meta) return db;
    }
  } catch { /* seed */ }
  return demoStore();
}

type Screen = 'home' | 'pos' | 'inventory' | 'credit' | 'reports' | 'shift' | 'settings';
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);

// Inline SVG icons (stroke, human-drawn feel) — no emoji UI.
const I = {
  till: <svg viewBox="0 0 24 24"><path d="M4 10h16v9H4zM4 10l2-6h12l2 6M8 14h3M15 14h1" /></svg>,
  box: <svg viewBox="0 0 24 24"><path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8" /></svg>,
  book: <svg viewBox="0 0 24 24"><path d="M5 3h13a1 1 0 011 1v17l-3-2-3 2-3-2-3 2-2-1zM9 8h6M9 12h6" /></svg>,
  chart: <svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></svg>,
  clock: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>,
  scan: <svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 8v8M11 8v8M15 8v8" /></svg>,
  lock: <svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>,
  home: <svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg>,
  bell: <svg viewBox="0 0 24 24"><path d="M18 9a6 6 0 10-12 0c0 6-2 7-2 7h16s-2-1-2-7M10 20a2.2 2.2 0 004 0" /></svg>,
  search: <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  help: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3A2.6 2.6 0 1112 12.4V14M12 17.2v.1" /></svg>,
  gear: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></svg>,
};
const CAT_COLOURS: Record<string, string> = {
  Food: '#1E7A46', Drinks: '#2563EB', Dairy: '#B7791F', Bakery: '#C2410C',
  Household: '#6D28D9', Fresh: '#15803D',
};
// Soft tile tints (flat, no gradients) — colour identifies category only.
const CAT_TINT: Record<string, string> = {
  Food: '#E7F4EC', Drinks: '#E8EFFD', Dairy: '#FBF3DF', Bakery: '#FCEDE6',
  Household: '#F0EAFB', Fresh: '#E7F6EC',
};
const monogram = (name: string) => name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

type AuthView = 'login' | 'signup' | 'onboarding' | 'pin';
export default function App() {
  const [db, setDbState] = useState<DB>(loadDB);
  const [account, setAccount] = useState<Account | null>(loadAccount);
  const [authView, setAuthView] = useState<AuthView>(() => {
    const q = new URLSearchParams(location.search);
    const forced = q.get('auth');
    if (forced === 'login' || forced === 'signup' || forced === 'pin') return forced;
    const acct = loadAccount();
    if (acct && loadSession() === acct.email) return 'pin'; // signed in: staff PIN unlock
    return acct ? 'login' : 'signup';
  });
  const [user, setUser] = useState<Staff | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [accountOpen, setAccountOpen] = useState(false);
  const [currency, setCurrency] = useState<Currency>(() => loadAccount()?.currency ?? DEFAULT_CURRENCY);
  const [country, setCountry] = useState<keyof typeof TAX>(() => loadAccount()?.country ?? DEFAULT_COUNTRY);
  const [online, setOnline] = useState(navigator.onLine);
  const [toast, setToast] = useState('');
  const [queue, setQueue] = useState<SyncEvent[]>(loadQueue);
  const [syncing, setSyncing] = useState(false);
  const adapter = useRef(new SimulatedServerAdapter());
  useScrollReveals();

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
    const scr = q.get('screen');
    if (scr === 'account') setAccountOpen(true);
    else if (scr) setScreen(scr as Screen);
    // ?proof=1 — design-proof state: shift open so the till reads live.
    if (q.get('proof')) setDbState((d) => d.shift ? d : {
      ...d, shift: { id: 'proof-shift', staff: 'Sam (Owner)', openedAt: new Date().toISOString(), openingCash: 200 },
    });
  }, []);
  // keyboard: F1..F5 switch tabs like a real till
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const map: Record<string, Screen> = { F1: 'home', F2: 'pos', F3: 'inventory', F4: 'credit', F5: 'reports', F6: 'shift', F7: 'settings' };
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

  const shop = db.meta.shopName;
  const staff: Staff[] = account
    ? [{ id: 's1', name: `${account.ownerName} (Owner)`, role: 'owner', pin: '1234' }, ...STAFF.slice(1)]
    : STAFF;
  const handleSignup = (input: SignupInput): string | null => {
    const err = validateSignup(input);
    if (err) return err;
    const acct = createAccount(input);
    saveAccount(acct); setAccount(acct);
    setCurrency(acct.currency); setCountry(acct.country);
    setAuthView('onboarding');
    return null;
  };
  const handleOnboarding = (choice: 'demo' | 'empty') => {
    if (!account) return;
    setDbState(choice === 'demo' ? demoStore(account.businessName) : emptyStore(account.businessName));
    saveSession(account.email);
    setAuthView('pin');
  };
  const handleLogin = (email: string, password: string): string | null => {
    if (!account) return 'No account on this device yet — create one first.';
    if (!authenticate(account, email, password)) return 'Wrong email or password — try again.';
    saveSession(account.email);
    setCurrency(account.currency); setCountry(account.country);
    setAuthView('pin');
    return null;
  };
  const openDemo = () => { if (!hasSampleData(db) && db.products.length === 0) setDbState(demoStore()); setAuthView('pin'); };
  const signOut = () => { clearSession(); setUser(null); setScreen('home'); setAuthView(account ? 'login' : 'signup'); };

  if (!user) {
    if (authView === 'signup') return <Signup onSignup={handleSignup} goLogin={() => setAuthView('login')} openDemo={openDemo} />;
    if (authView === 'login') return <LoginPage account={account} onLogin={handleLogin} goSignup={() => setAuthView('signup')} openDemo={openDemo} />;
    if (authView === 'onboarding' && account) return <Onboarding account={account} onChoose={handleOnboarding} />;
    return <PinLogin staff={staff} shop={shop} account={account} onLogin={setUser} signOut={signOut} />;
  }

  const tabs: [Screen, string, ReactNode][] = [
    ['home', 'Dashboard', I.home], ['pos', 'Till', I.till], ['inventory', 'Stock', I.box],
    ['credit', 'Credit', I.book], ['reports', 'Reports', I.chart], ['shift', 'Shift', I.clock],
    ['settings', 'Settings', I.gear],
  ];

  const titles: Record<Screen, string> = { home: 'Dashboard', pos: 'Till', inventory: 'Stock', credit: 'Credit book', reports: 'Reports', shift: 'Shift & drawer', settings: 'Settings' };
  const dateLabel = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="shell">
      <aside className="rail">
        <nav className="rail-nav" aria-label="Main">
          <span className="rail-pill" aria-hidden="true"
            style={{ ['--rail-index' as string]: tabs.findIndex(([t]) => t === screen) } as CSSProperties} />
          {tabs.map(([s, label, icon]) => (
            <button key={s} title={label} aria-label={label}
              className={screen === s ? 'rail-item active' : 'rail-item'} onClick={() => setScreen(s)}
              aria-current={screen === s ? 'page' : undefined}>
              {icon}
              {s === 'inventory' && alerts > 0 && <em className="rail-badge">{alerts}</em>}
            </button>
          ))}
        </nav>
        <div className="rail-foot">
          <button className="rail-item" title="Help" aria-label="Help" onClick={() => flash('Help: F1 Dashboard · F2 Till · F3 Stock · F4 Credit · F5 Reports · F6 Shift · F7 Settings')}>{I.help}</button>
          <button className="rail-item" title="Lock till" aria-label="Lock till" onClick={() => { setUser(null); setAuthView('pin'); }}>{I.lock}</button>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">S</span>
            <span className="brand-stack"><small>{shop} · {titles[screen]}</small><span className="brand-name">selos</span></span>
          </div>
          <div className="top-tools">
            <span className={db.shift ? 'chip ok shift-chip' : 'chip warn shift-chip'}>{db.shift ? `Shift · ${db.shift.staff.split(' ')[0]}` : 'No shift open'}</span>
            <button className={`${online ? 'chip sync on' : 'chip sync off'}${syncing ? ' syncing' : ''}`} onClick={syncNow} title="Sync queued records to server">
              {syncing ? 'Syncing…' : <><span>{online ? 'Online' : 'Offline'}</span><span className="sync-queue"> · {pending} queued</span></>}
            </button>
            <select className="top-select" aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              <option value="USD">$ USD</option><option value="NGN">₦ NGN</option><option value="GBP">£ GBP</option>
            </select>
            <select className="top-select" aria-label="Country and tax" value={country} onChange={(e) => setCountry(e.target.value as keyof typeof TAX)}>
              <option value="US">US · {TAX.US.label}</option>
              <option value="NG">Nigeria · {TAX.NG.label}</option>
              <option value="GB">UK · {TAX.GB.label}</option>
            </select>
            <button className="icon-btn" aria-label="Stock alerts" title="Stock alerts" onClick={() => setScreen('inventory')}>
              {I.bell}{alerts > 0 && <em className="dot-badge">{alerts}</em>}
            </button>
            <label className="top-search">
              <span className="inline-icon">{I.search}</span>
              <input placeholder="Search products…" aria-label="Search products"
                onKeyDown={(e) => { if (e.key === 'Enter') setScreen('pos'); }} />
            </label>
            <button className="avatar top-avatar" title={`${user.name} — account, settings, lock`} aria-label="Account and settings" aria-haspopup="dialog" onClick={() => setAccountOpen(true)}>{monogram(user.name)}</button>
          </div>
        </header>

        <main>
          <div key={screen} className="screen-enter">
          {screen === 'home' && <Dashboard db={db} user={user} staff={staff} m={m} summary={summary} alerts={alerts}
            pending={pending} online={online} onSync={syncNow} go={setScreen} dateLabel={dateLabel} />}
          {screen === 'pos' && <Pos db={db} setDb={setDb} user={user} staff={staff} shop={shop} m={m} currency={currency} country={country} flash={flash} record={record} goShift={() => setScreen('shift')} goInventory={() => setScreen('inventory')} />}
          {screen === 'inventory' && <Inventory db={db} setDb={setDb} m={m} user={user} flash={flash} record={record} />}
          {screen === 'credit' && <Credit db={db} setDb={setDb} shop={shop} m={m} flash={flash} record={record} />}
          {screen === 'reports' && (user.role === 'owner'
            ? <Reports db={db} shop={shop} m={m} currency={currency} summary={summary} pending={pending} onSync={syncNow} />
            : <div><PageHead title="Reports" sub="Owner only." /><section className="dash-card locked-card">
                <span className="locked-icon">{I.lock}</span>
                <h2>Reports are locked for cashier accounts</h2>
                <p className="muted">Revenue and profit stay with the owner. Ask the owner to log in with their PIN.</p>
              </section></div>)}
          {screen === 'shift' && <ShiftScreen db={db} setDb={setDb} user={user} m={m} flash={flash} record={record} />}
          {screen === 'settings' && (user.role === 'owner'
            ? <Settings db={db} setDbState={setDbState} account={account} user={user} flash={flash} signOut={signOut} go={setScreen} />
            : <div><PageHead title="Settings" sub="Owner only." /><section className="dash-card locked-card">
                <span className="locked-icon">{I.lock}</span>
                <h2>Settings are locked for cashier accounts</h2>
                <p className="muted">Sample data, account and store controls stay with the owner.</p>
              </section></div>)}
          </div>
          <footer className="foot">
            <span>Selos · offline-first · desktop + mobile · Nigeria &amp; international</span>
            <button className="quiet" onClick={() => setScreen('settings')}>Store settings</button>
          </footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile">
        <button className={screen === 'home' ? 'mobile-tab active' : 'mobile-tab'} aria-current={screen === 'home' ? 'page' : undefined}
          onClick={() => { setAccountOpen(false); setScreen('home'); }}>{I.home}<span>Home</span></button>
        <button className={screen === 'pos' ? 'mobile-tab till-tab active' : 'mobile-tab till-tab'} aria-current={screen === 'pos' ? 'page' : undefined}
          onClick={() => { setAccountOpen(false); setScreen('pos'); }}>{I.till}<span>Till</span></button>
        <button className={screen === 'inventory' ? 'mobile-tab active' : 'mobile-tab'} aria-current={screen === 'inventory' ? 'page' : undefined}
          onClick={() => { setAccountOpen(false); setScreen('inventory'); }}>{I.box}<span>Stock</span>
          {alerts > 0 && <em className="mobile-badge">{alerts}</em>}</button>
        <button className={screen === 'reports' ? 'mobile-tab active' : 'mobile-tab'} aria-current={screen === 'reports' ? 'page' : undefined}
          onClick={() => { setAccountOpen(false); setScreen('reports'); }}>{I.chart}<span>Reports</span></button>
      </nav>

      {accountOpen && (
        <div className="account-sheet-backdrop" onClick={() => setAccountOpen(false)}>
          <section className="account-sheet" role="dialog" aria-modal="true" aria-label="Account and settings" onClick={(e) => e.stopPropagation()}>
            <div className="account-sheet-head">
              <span className="avatar dark">{monogram(user.name)}</span>
              <span className="account-profile"><b>{user.name}</b><small>{shop} · {db.shift ? `Shift open · ${db.shift.staff.split(' ')[0]}` : 'No shift open'}</small></span>
              <button className="account-close" aria-label="Close account" onClick={() => setAccountOpen(false)}>×</button>
            </div>
            <div className="account-grid">
              {([['credit', 'Credit book', I.book],
                 ['shift', 'Shift & drawer', I.clock], ['settings', 'Settings', I.gear]] as [Screen, string, ReactNode][]).map(([s, label, icon]) => (
                <button key={s} className={screen === s ? 'account-item active' : 'account-item'}
                  onClick={() => { setScreen(s); setAccountOpen(false); }}>{icon}<span>{label}</span></button>
              ))}
              <button className="account-item" onClick={() => { setScreen('inventory'); setAccountOpen(false); }}>
                {I.bell}<span>Stock alerts{alerts > 0 ? ` (${alerts})` : ''}</span></button>
              <button className="account-item" onClick={() => { setAccountOpen(false); flash('Help: Home, Till, Stock and Reports live in the bottom bar. Credit, Shift and Settings live here under your profile.'); }}>
                {I.help}<span>Help</span></button>
            </div>
            <div className="account-controls">
              <button className={online ? 'account-sync on' : 'account-sync off'} onClick={syncNow}>
                <i aria-hidden="true" />{syncing ? 'Syncing…' : online ? `Online · ${pending} queued — sync now` : `Offline · ${pending} queued`}
              </button>
              <label>Currency
                <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
                  <option value="USD">$ USD</option><option value="NGN">₦ NGN</option><option value="GBP">£ GBP</option>
                </select>
              </label>
              <label>Country &amp; tax
                <select aria-label="Country and tax" value={country} onChange={(e) => setCountry(e.target.value as keyof typeof TAX)}>
                  <option value="US">US · {TAX.US.label}</option>
                  <option value="NG">Nigeria · {TAX.NG.label}</option>
                  <option value="GB">UK · {TAX.GB.label}</option>
                </select>
              </label>
            </div>
            <button className="account-lock" onClick={() => { setAccountOpen(false); setUser(null); setAuthView('pin'); }}>
              {I.lock}<span>Lock till</span></button>
          </section>
        </div>
      )}
      {toast && <div className="toast" role="status"><span className="toast-tick" aria-hidden="true">✓</span>{toast}</div>}
    </div>
  );
}

function Dashboard({ db, user, staff, m, summary, alerts, pending, online, onSync, go, dateLabel }: {
  db: DB; user: Staff; staff: Staff[]; m: (n: number) => string; summary: ReturnType<typeof daySummary>;
  alerts: number; pending: number; online: boolean; onSync: () => void;
  go: (s: Screen) => void; dateLabel: string;
}) {
  const firstName = user.name.replace(/\(.*?\)/g, '').trim().split(' ')[0];
  const low = lowStock(db.products); const exp = expiringSoon(db.products);
  const owed = db.customers.reduce((a, c) => a + c.balance, 0);
  const margin = summary.revenue ? Math.round((summary.profit / summary.revenue) * 100) : 0;
  const avgBasket = summary.count ? summary.revenue / summary.count : 0;
  // Hourly sales bars for today (8:00–19:00)
  const hours = Array.from({ length: 12 }, (_, i) => 8 + i);
  const hourly = hours.map((h) => db.sales
    .filter((x) => x.at.slice(0, 10) === today() && new Date(x.at).getHours() === h)
    .reduce((a, x) => a + x.total, 0));
  const maxHour = Math.max(...hourly, 1);
  const mix = (['cash', 'transfer', 'card', 'credit'] as Payment['method'][])
    .map((k) => ({ k, v: summary.byMethod[k] }));
  const mixTotal = Math.max(mix.reduce((a, x) => a + x.v, 0), 1);
  const mixColours: Record<string, string> = { cash: '#14161A', transfer: '#FFC21C', card: '#8B93A3', credit: '#E3E6EC' };
  const gaugeArc = 2 * Math.PI * 52 * 0.75; // 270° arc
  const [gaugeOn, setGaugeOn] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setGaugeOn(true)); return () => cancelAnimationFrame(t); }, []);
  return (
    <div className="dash">
      <div className="dash-greet">
        <div>
          <h1>Hello, <span className="greet-name">{firstName}</span></h1>
          <p>See and control your shop here. {dateLabel}.</p>
        </div>
        <div className="staff-strip" aria-label="Staff on till">
          {staff.map((st) => (
            <span key={st.id} className={st.id === user.id ? 'staff-avatar active' : 'staff-avatar'} title={`${st.name} · ${st.role}`}>
              {monogram(st.name)}
            </span>
          ))}
          <button className="quiet" onClick={() => go('shift')}>{db.shift ? 'Shift open' : 'Open shift'} ›</button>
        </div>
      </div>

      {db.products.length === 0 && (
        <section className="dash-card empty-state">
          <span className="locked-icon">{I.box}</span>
          <div>
            <h2>Your store is empty and ready</h2>
            <p>Add your first products to start selling, or restore the sample store to explore Selos with demo data.</p>
          </div>
          <div className="row">
            <button className="amber-btn" onClick={() => go('inventory')}>Add products</button>
            <button onClick={() => go('settings')}>Restore demo data</button>
          </div>
        </section>
      )}
      <div className="dash-grid">
        <section className="dash-card stats-card">
          <div className="dash-card-head"><h2>Sales statistics</h2><span className="muted">Today</span></div>
          <div className="stats-big"><b className="num"><CountUp value={summary.revenue} format={m} /></b><span>Total sales</span></div>
          <div className="stats-row">
            <div><span>Profit</span><b className="num"><CountUp value={summary.profit} format={m} /></b></div>
            <div><span>Sales</span><b className="num"><CountUp value={summary.count} format={(n) => String(Math.round(n))} /></b></div>
            <div><span>Avg basket</span><b className="num"><CountUp value={avgBasket} format={m} /></b></div>
          </div>
          <div className="bars" aria-label="Sales by hour">
            {hourly.map((v, i) => (
              <div key={hours[i]} className="bar-col">
                <div className={v ? 'bar filled' : 'bar'} style={{ height: `${Math.max(8, (v / maxHour) * 64)}px`, animationDelay: `${i * 45}ms` }} title={`${hours[i]}:00 · ${m(v)}`} />
                <small>{hours[i]}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="dash-card feature-card">
          <div className="dash-card-head"><h2>Stock health</h2><span>{alerts} alerts</span></div>
          <div className="feature-big num">{low.length} low · {exp.length} expiring</div>
          <ul className="feature-list">
            {low.slice(0, 3).map((p) => <li key={p.id}>{p.name} — {p.stock} left</li>)}
            {exp.slice(0, 2).map((p) => <li key={p.id}>{p.name} — expires {new Date(p.expiry + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</li>)}
            {db.products.length === 0 && <li>No products yet — add stock to see alerts here.</li>}
            {db.products.length > 0 && alerts === 0 && <li>Everything stocked and fresh.</li>}
          </ul>
          <button className="feature-btn" onClick={() => go('inventory')}>View stock</button>
        </section>

        <section className="dash-card gauge-card">
          <div className="dash-card-head"><h2>Analytics</h2></div>
          <ul className="legend">
            <li><i style={{ background: '#14161A' }} /> Profit margin</li>
            <li><i style={{ background: '#FFC21C' }} /> Credit owed {m(owed)}</li>
          </ul>
          <div className="gauge">
            <svg viewBox="0 0 140 140">
              <circle cx="70" cy="70" r="52" className="gauge-track" />
              <circle cx="70" cy="70" r="52" className="gauge-value"
                strokeDasharray={`${gaugeOn ? (margin / 100) * gaugeArc : 0} ${2 * Math.PI * 52}`} />
            </svg>
            <div className="gauge-centre"><b className="num"><CountUp value={margin} format={(n) => `${Math.round(n)}%`} /></b><small>Margin</small></div>
          </div>
        </section>

        <section className="dash-card last-card">
          <div className="dash-card-head"><h2>Last sales</h2>
            <button className="quiet" onClick={() => go('reports')}>Reports ›</button></div>
          {[...db.sales].slice(-5).reverse().map((sale) => (
            <div key={sale.id} className="last-row">
              <span className="avatar dark">{monogram(sale.cashier)}</span>
              <span className="last-meta">
                <b>{sale.lines.map((l) => l.name).slice(0, 2).join(', ')}{sale.lines.length > 2 ? '…' : ''}</b>
                <small>{new Date(sale.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {sale.cashier} · {sale.payments.map((x) => x.method).join(' + ')}</small>
              </span>
              <b className="num">{m(sale.total)}</b>
            </div>
          ))}
          {db.sales.length === 0 && <p className="muted pad">No sales yet. Your first sale will appear here the moment the till rings.</p>}
        </section>

        <div className="dash-side">
          <section className="dash-card mix-card">
            <div className="dash-card-head"><h2>Payment mix</h2></div>
            <div className="mix-pcts">
              <div><b className="num"><CountUp value={summary.revenue ? Math.round((summary.byMethod.cash / mixTotal) * 100) : 0} format={(n) => `${Math.round(n)}%`} /></b><span>Cash</span></div>
              <div><b className="num"><CountUp value={summary.revenue ? Math.round(((mixTotal - summary.byMethod.cash) / mixTotal) * 100) : 0} format={(n) => `${Math.round(n)}%`} /></b><span>Digital + credit</span></div>
            </div>
            <div className="mix-bar">
              {mix.filter((x) => x.v > 0).map((x) => (
                <span key={x.k} title={`${x.k} ${m(x.v)}`}
                  style={{ width: `${(x.v / mixTotal) * 100}%`, background: mixColours[x.k] }} />
              ))}
            </div>
            <div className="mix-legend">
              {mix.map((x) => <span key={x.k}><i style={{ background: mixColours[x.k] }} />{x.k} <b className="num">{m(x.v)}</b></span>)}
            </div>
          </section>

          <section className="dash-card dark-card">
            <div>
              <h2>{online ? 'All caught up?' : 'Offline, still selling'}</h2>
              <p>{pending} record{pending === 1 ? '' : 's'} queued on this till. Sales never wait for network — sync when you are ready.</p>
            </div>
            <button className="dark-btn" onClick={onSync}>Sync now</button>
          </section>
        </div>
      </div>
    </div>
  );
}

function PageHead({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div><h1>{title}</h1><p>{sub}</p></div>
      {children && <div className="page-head-actions">{children}</div>}
    </div>
  );
}

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="login">
      <div className="login-shell">
        <section className="login-brand-panel">
          <div className="brand"><span className="brand-mark amber">S</span><span className="brand-name">selos</span></div>
          <div className="login-pitch">
            <h1>The operating system for selling.</h1>
            <p>Network down? NEPA take light? You still sell. Offline-first till, stock, credit book and reports — on desktop and mobile.</p>
          </div>
          <div className="login-stats">
            <div><b>Offline-first</b><span>Sales never wait</span></div>
            <div><b>US · NG · UK</b><span>Currency &amp; tax built in</span></div>
            <div><b>Every dollar</b><span>Shift reconciliation</span></div>
          </div>
        </section>
        {children}
      </div>
    </div>
  );
}

const COUNTRY_CURRENCY: Record<Account['country'], Currency> = { US: 'USD', NG: 'NGN', GB: 'GBP' };

function Signup({ onSignup, goLogin, openDemo }: {
  onSignup: (input: SignupInput) => string | null; goLogin: () => void; openDemo: () => void;
}) {
  const [form, setForm] = useState<SignupInput>({
    businessName: '', ownerName: '', email: '', password: '', country: 'US', currency: 'USD',
  });
  const [err, setErr] = useState('');
  const set = (patch: Partial<SignupInput>) => setForm((f) => ({ ...f, ...patch }));
  return (
    <AuthShell>
      <section className="login-card auth-card">
        <h2>Create your store</h2>
        <p className="login-sub">Set up Selos for your business in under a minute.</p>
        <form className="auth-form" onSubmit={(e) => { e.preventDefault(); setErr(onSignup(form) ?? ''); }}>
          <label>Business name
            <input autoFocus autoComplete="organization" placeholder="e.g. Sam's Market" value={form.businessName}
              onChange={(e) => set({ businessName: e.target.value })} />
          </label>
          <label>Your name
            <input autoComplete="name" placeholder="Owner name" value={form.ownerName}
              onChange={(e) => set({ ownerName: e.target.value })} />
          </label>
          <label>Email
            <input type="email" autoComplete="email" placeholder="you@business.com" value={form.email}
              onChange={(e) => set({ email: e.target.value })} />
          </label>
          <label>Password
            <input type="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password}
              onChange={(e) => set({ password: e.target.value })} />
          </label>
          <div className="form-2col">
            <label>Country
              <select value={form.country} onChange={(e) => {
                const country = e.target.value as Account['country'];
                set({ country, currency: COUNTRY_CURRENCY[country] });
              }}>
                <option value="US">United States</option>
                <option value="NG">Nigeria</option>
                <option value="GB">United Kingdom</option>
              </select>
            </label>
            <label>Currency
              <select value={form.currency} onChange={(e) => set({ currency: e.target.value as Currency })}>
                <option value="USD">$ USD</option>
                <option value="NGN">₦ NGN</option>
                <option value="GBP">£ GBP</option>
              </select>
            </label>
          </div>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="amber-btn full big-btn" type="submit">Create store</button>
        </form>
        <p className="auth-switch">Already have a store? <button className="quiet" onClick={goLogin}>Log in</button></p>
        <button className="quiet" onClick={openDemo}>Just exploring? Open the demo store</button>
        <p className="muted small auth-note">Demo build: your account is stored only on this device until Selos hosting is connected.</p>
      </section>
    </AuthShell>
  );
}

function LoginPage({ account, onLogin, goSignup, openDemo }: {
  account: Account | null; onLogin: (email: string, password: string) => string | null;
  goSignup: () => void; openDemo: () => void;
}) {
  const [email, setEmail] = useState(account?.email ?? '');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  return (
    <AuthShell>
      <section className="login-card auth-card">
        <h2>Welcome back</h2>
        <p className="login-sub">{account ? `Log in to ${account.businessName}, then unlock the till with your staff PIN.` : 'Log in to your store, then unlock the till with your staff PIN.'}</p>
        <form className="auth-form" onSubmit={(e) => { e.preventDefault(); setErr(onLogin(email, password) ?? ''); }}>
          <label>Email
            <input autoFocus type="email" autoComplete="email" placeholder="you@business.com" value={email}
              onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>Password
            <input type="password" autoComplete="current-password" placeholder="Your password" value={password}
              onChange={(e) => setPassword(e.target.value)} />
          </label>
          {err && <div className="err" role="alert">{err}</div>}
          <button className="amber-btn full big-btn" type="submit">Log in</button>
        </form>
        <p className="auth-switch">New to Selos? <button className="quiet" onClick={goSignup}>Create your store</button></p>
        <button className="quiet" onClick={openDemo}>Just exploring? Open the demo store</button>
        <p className="muted small auth-note">Demo build: accounts live only on this device until Selos hosting is connected.</p>
      </section>
    </AuthShell>
  );
}

function Onboarding({ account, onChoose }: { account: Account; onChoose: (choice: 'demo' | 'empty') => void }) {
  const [choice, setChoice] = useState<'demo' | 'empty'>('demo');
  return (
    <AuthShell>
      <section className="login-card auth-card onboarding">
        <span className="eyebrow">Store created</span>
        <h2>Welcome, {account.ownerName.split(' ')[0]}</h2>
        <p className="login-sub"><b>{account.businessName}</b> is set to {account.country} · {account.currency}. How do you want to start?</p>
        <div className="choice-grid" role="radiogroup" aria-label="Starting data">
          <button type="button" role="radio" aria-checked={choice === 'demo'}
            className={choice === 'demo' ? 'choice-card active' : 'choice-card'} onClick={() => setChoice('demo')}>
            <b>Start with demo data</b>
            <span>Sample products, customers and a morning of sales at US-store scale. Explore everything — delete the samples any time in Settings.</span>
          </button>
          <button type="button" role="radio" aria-checked={choice === 'empty'}
            className={choice === 'empty' ? 'choice-card active' : 'choice-card'} onClick={() => setChoice('empty')}>
            <b>Start with an empty store</b>
            <span>A clean till with no products or sales. Add your own stock and start selling your way.</span>
          </button>
        </div>
        <button className="amber-btn full big-btn" onClick={() => onChoose(choice)}>
          Continue to staff PIN
        </button>
        <p className="muted small auth-note">Your owner PIN is <b className="num">1234</b> in this demo build. Cashier PINs: Adaeze 1111 · Tunde 2222.</p>
      </section>
    </AuthShell>
  );
}

function PinLogin({ staff, shop, account, onLogin, signOut }: {
  staff: Staff[]; shop: string; account: Account | null;
  onLogin: (s: Staff) => void; signOut: () => void;
}) {
  const [pin, setPin] = useState(''); const [err, setErr] = useState('');
  const tryPin = (p: string) => {
    const member = staff.find((s) => s.pin === p);
    if (member) onLogin(member); else { setErr('Wrong PIN — try again'); setPin(''); }
  };
  return (
    <AuthShell>
      <section className="login-card">
        <h2>{shop}</h2>
        <p className="login-sub">Enter your staff PIN to open the till.</p>
        <div className="pin-dots" aria-label="PIN entry">
          {[0, 1, 2, 3].map((i) => <span key={i} className={pin.length > i ? 'pin-dot filled' : 'pin-dot'} />)}
        </div>
        <div className="pin-pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '✓'].map((k) => (
            <button key={k} aria-label={k === 'C' ? 'Clear PIN' : k === '✓' ? 'Confirm PIN' : `PIN digit ${k}`} onClick={() => {
              if (k === 'C') setPin('');
              else if (k === '✓') tryPin(pin);
              else if (pin.length < 4) { const p = pin + k; setPin(p); if (p.length === 4) tryPin(p); }
            }}>{k}</button>
          ))}
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="demo-pins">
          <span>Demo PINs</span>
          {staff.map((s) => (
            <span key={s.id}>{s.name.replace(/\(.*?\)/g, '').split('—')[0].trim()} <b className="num">{s.pin}</b></span>
          ))}
        </div>
        {account && <button className="quiet" onClick={signOut}>Sign out of {account.businessName}</button>}
      </section>
    </AuthShell>
  );
}

function Settings({ db, setDbState, account, user, flash, signOut, go }: {
  db: DB; setDbState: (d: DB) => void; account: Account | null; user: Staff;
  flash: (t: string) => void; signOut: () => void; go: (s: Screen) => void;
}) {
  const [confirm, setConfirm] = useState<null | 'delete' | 'restore'>(null);
  const [typed, setTyped] = useState('');
  const counts = sampleCounts(db);
  const hasSample = hasSampleData(db);
  const confirmClose = useClosing(() => { setConfirm(null); setTyped(''); });
  const close = confirmClose.close;
  return (
    <div>
      <PageHead title="Settings" sub="Your store, your data. Sample data is yours to delete whenever you are ready for real trading.">
        <span className="head-chip amber"><b>{db.meta.mode === 'demo' ? 'Demo data' : db.meta.mode === 'empty' ? 'Empty store' : 'Your data'}</b></span>
      </PageHead>
      <div className="split wide-left">
        <div className="stack">
          <section className="dash-card list-card">
            <div className="dash-card-head"><h2>Sample data</h2><span className="muted">Owner only</span></div>
            {hasSample ? (
              <>
                <p className="lead">This store still contains Selos sample records:
                  <b> {counts.products} products · {counts.customers} customers · {counts.sales} sales</b>.
                  Deleting removes only those sample records — anything you added yourself stays.</p>
                <div className="row form-actions">
                  <button className="danger-btn" onClick={() => setConfirm('delete')}>Delete sample data</button>
                  <button onClick={() => go('inventory')}>Review products first</button>
                </div>
              </>
            ) : (
              <>
                <p className="lead">No sample data in this store. {db.products.length === 0
                  ? 'It is clean and empty — add your first products to start selling.'
                  : 'Everything here is your own data.'}</p>
                <div className="row form-actions">
                  {db.products.length === 0 && <button className="amber-btn" onClick={() => go('inventory')}>Add products</button>}
                  <button onClick={() => setConfirm('restore')}>Restore demo data</button>
                </div>
              </>
            )}
            {hasSample && (
              <p className="muted">Want a fresh demo instead? <button className="quiet" onClick={() => setConfirm('restore')}>Restore demo data</button> replaces the whole store.</p>
            )}
          </section>
          <section className="dash-card list-card">
            <div className="dash-card-head"><h2>Store</h2></div>
            <div className="settings-rows">
              <div><span>Business</span><b>{db.meta.shopName}</b></div>
              <div><span>Products</span><b className="num">{db.products.length}</b></div>
              <div><span>Customers</span><b className="num">{db.customers.length}</b></div>
              <div><span>Sales recorded</span><b className="num">{db.sales.length}</b></div>
            </div>
          </section>
        </div>
        <div className="stack">
          <section className="dash-card form-card">
            <div className="dash-card-head"><h2>Account</h2></div>
            {account ? (
              <>
                <div className="settings-rows">
                  <div><span>Owner</span><b>{account.ownerName}</b></div>
                  <div><span>Email</span><b>{account.email}</b></div>
                  <div><span>Country · currency</span><b>{account.country} · {account.currency}</b></div>
                  <div><span>Signed in as</span><b>{user.name}</b></div>
                </div>
                <button className="ink-btn full-btn" onClick={signOut}>Sign out</button>
              </>
            ) : (
              <>
                <p className="lead">You are exploring the demo store without an account. Create your store to set your business name, country and currency.</p>
                <button className="amber-btn full" onClick={signOut}>Create your store</button>
              </>
            )}
            <p className="muted">Demo build: accounts are stored only on this device. Real sign-in, email verification and cloud sync arrive with Selos hosting.</p>
          </section>
          <section className="dash-card dark-card why-card">
            <div>
              <h2>Your data stays yours</h2>
              <p>Selos is offline-first: sales, stock and credit live on this till and sync when you choose. Deleting samples never touches records you created.</p>
            </div>
          </section>
        </div>
      </div>
      {confirm && (
        <div className={confirmClose.closing ? 'modal closing' : 'modal'} onClick={close}>
          <div className="dialog confirm-dialog" role="dialog" aria-label={confirm === 'delete' ? 'Delete sample data' : 'Restore demo data'}
            onClick={(e) => e.stopPropagation()}>
            <span className="locked-icon">{I.lock}</span>
            <h2>{confirm === 'delete' ? 'Delete sample data?' : 'Restore demo data?'}</h2>
            <p className="muted">{confirm === 'delete'
              ? `This removes ${counts.products} sample products, ${counts.customers} sample customers and ${counts.sales} sample sales. Records you added yourself are kept. This cannot be undone.`
              : 'This replaces everything in the store — products, customers and sales — with a fresh sample store. This cannot be undone.'}</p>
            <label>Type {confirm === 'delete' ? 'DELETE' : 'RESTORE'} to confirm
              <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)}
                placeholder={confirm === 'delete' ? 'DELETE' : 'RESTORE'} aria-label="Type to confirm" />
            </label>
            <div className="row">
              <button className={confirm === 'delete' ? 'danger-btn' : 'amber-btn'}
                disabled={typed !== (confirm === 'delete' ? 'DELETE' : 'RESTORE')}
                onClick={() => {
                  if (confirm === 'delete') {
                    setDbState(deleteSampleData(db));
                    flash('Sample data deleted — your store is clean');
                  } else {
                    setDbState(demoStore(account?.businessName ?? db.meta.shopName));
                    flash('Demo data restored');
                  }
                  close();
                }}>
                {confirm === 'delete' ? 'Delete sample data' : 'Restore demo data'}
              </button>
              <button onClick={close}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type RecordFn = (e: 'sale' | 'product' | 'customer' | 'shift', op: 'create' | 'update' | 'delete', id: string, payload: unknown) => void;

function Pos({ db, setDb, user, staff, shop, m, currency, country, flash, record, goShift, goInventory }: {
  db: DB; setDb: (f: (d: DB) => DB) => void; user: Staff; staff: Staff[]; shop: string;
  m: (n: number) => string; currency: Currency;
  country: keyof typeof TAX; flash: (t: string) => void; record: RecordFn; goShift: () => void; goInventory: () => void;
}) {
  const proof = typeof location !== 'undefined' && new URLSearchParams(location.search).get('proof');
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');
  const [cart, setCart] = useState<CartLine[]>(proof ? [
    { productId: 'p1', qty: 10, unit: 'piece' }, { productId: 'p4', qty: 2, unit: 'piece' },
    { productId: 'p6', qty: 4, unit: 'piece' }, { productId: 'p8', qty: 1, unit: 'piece' },
  ] : []);
  const [pay, setPay] = useState<Record<Payment['method'], string>>(
    proof ? { cash: '30', transfer: '', card: '', credit: '' } : { cash: '', transfer: '', card: '', credit: '' });
  const [payOpen, setPayOpen] = useState(!!proof);
  const [method, setMethod] = useState<Payment['method']>('cash');
  const [customerId, setCustomerId] = useState('');
  const [discountPct, setDiscountPct] = useState('0');
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [approval, setApproval] = useState<null | { action: () => void; label: string }>(null);
  const [managerPin, setManagerPin] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const payClose = useClosing(() => setPayOpen(false));
  const approvalClose = useClosing(() => setApproval(null));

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
    else flash(db.products.length ? `No product with that barcode — try ${db.products[0].barcode}` : 'No products yet — add stock first');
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
    setPayOpen(false);
    setReceipt(sale); setCart([]); setPay({ cash: '', transfer: '', card: '', credit: '' }); setCustomerId(''); setDiscountPct('0');
  };
  const tryComplete = () => {
    if (needsManagerApproval(user.role, pct)) guard(`Approve ${pct}% discount`, () => complete('Owner (manager PIN)'));
    else complete();
  };

  const paidTotal = payments.reduce((a, p) => a + p.amount, 0);
  const remaining = Math.max(0, total - paidTotal);
  const quickChips = [...new Set([total, Math.ceil(total), Math.ceil(total / 5) * 5,
    Math.ceil(total / 10) * 10, Math.ceil(total / 20) * 20])].filter((v) => v >= total && v > 0).slice(0, 4);
  const numpad = (k: string) => {
    const cur = pay[method];
    if (k === '⌫') setPay({ ...pay, [method]: cur.slice(0, -1) });
    else if (k === 'C') setPay({ ...pay, [method]: '' });
    else if (k === '.' && cur.includes('.')) return;
    else setPay({ ...pay, [method]: (cur === '0' && k !== '.' ? '' : cur) + k });
  };
  const methodLabel = (mm: Payment['method']) => mm === 'credit' ? 'Credit' : mm[0].toUpperCase() + mm.slice(1);

  return (
    <div className="pos">
      <section className="catalog panel-flat">
        <div className="search-row">
          <input autoFocus placeholder="Search products or type barcode, then Enter" value={query} aria-label="Search products"
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && scan()} />
          <button className="scan-btn" onClick={scan}><span className="inline-icon">{I.scan}</span> Scan</button>
        </div>
        <div className="cat-tabs" role="tablist" aria-label="Categories">
          {categories.map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} className={cat === c ? 'cat active' : 'cat'}
              onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="grid">
          {visible.map((p) => {
            const low = p.weighed ? (p.stockKg ?? 0) <= p.reorderAt : p.stock <= p.reorderAt;
            return (
              <article key={p.id} className="card" onClick={() => add(p, p.weighed ? 'kg' : 'piece', p.weighed ? 0.5 : 1)}>
                <div className="card-tile" style={{ background: CAT_TINT[p.category] ?? '#EEF0F3', color: CAT_COLOURS[p.category] ?? '#374151' }}>
                  <span className="monogram">{monogram(p.name)}</span>
                  {low && <span className="low-pill">Low</span>}
                </div>
                <div className="card-name">{p.name}</div>
                <div className="card-meta">{p.category} · {p.weighed ? `${p.stockKg ?? 0} kg left` : `${p.stock} in stock`}</div>
                <div className="card-price num">{m(p.weighed ? (p.pricePerKg ?? p.price) : p.price)}<small>{p.weighed ? ' / kg' : ''}</small></div>
                {p.weighed && (
                  <div className="weight-row" onClick={(e) => e.stopPropagation()}>
                    {[0.25, 0.5, 1, 2].map((w) => <button key={w} onClick={() => add(p, 'kg', w)}>{w}kg</button>)}
                  </div>
                )}
                {!p.weighed && p.cartonSize > 1 && (
                  <button className="carton" onClick={(e) => { e.stopPropagation(); add(p, 'carton'); }}>
                    Carton of {p.cartonSize} · <span className="num">{m(p.cartonPrice)}</span>
                  </button>
                )}
              </article>
            );
          })}
          {visible.length === 0 && (db.products.length === 0 ? (
            <div className="empty-inline">
              <b>No products yet</b>
              <p>Add your first products in Stock, then come back and ring your first sale.</p>
              <button className="amber-btn" onClick={goInventory}>Add products</button>
            </div>
          ) : <p className="muted">No products match “{query}”.</p>)}
        </div>
      </section>

      <section className="order" aria-label="Current order">
        <div className="order-head">
          <h2>Current order</h2>
          <span className="order-count">{cart.reduce((a, l) => a + (l.unit === 'kg' ? 1 : l.qty), 0)} items</span>
        </div>
        <div className="order-lines">
          {cart.length === 0 && (
            <div className="order-empty">
              <p>No items yet</p>
              <small>Tap a product or scan a barcode to start a sale.</small>
            </div>
          )}
          {cart.map((l) => {
            const p = db.products.find((x) => x.id === l.productId)!;
            const step = l.unit === 'kg' ? 0.25 : 1;
            return (
              <div key={l.productId + l.unit} className={removing === l.productId + l.unit ? 'line removing' : 'line'}>
                <span className="mini-tile" style={{ background: CAT_TINT[p.category] ?? '#EEF0F3', color: CAT_COLOURS[p.category] ?? '#374151' }}>{monogram(p.name)}</span>
                <span className="line-name">{p.name}
                  <small className="num">{m(l.unit === 'kg' ? (p.pricePerKg ?? p.price) : l.unit === 'carton' ? p.cartonPrice : p.price)}{l.unit === 'kg' ? ' / kg' : l.unit === 'carton' ? ` / carton of ${p.cartonSize}` : ''}</small>
                </span>
                <span className="qty">
                  <button aria-label="Decrease" onClick={() => {
                    if (l.qty - step <= 0) { setRemoving(l.productId + l.unit); setTimeout(() => { setCart((c) => c.filter((x) => !(x.productId === l.productId && x.unit === l.unit))); setRemoving(null); }, 180); }
                    else setCart(cart.map((x) => x === l ? { ...x, qty: +(x.qty - step).toFixed(3) } : x));
                  }}>−</button>
                  <b key={l.qty} className="num">{l.qty}{l.unit === 'kg' ? 'kg' : ''}</b>
                  <button aria-label="Increase" onClick={() => setCart(cart.map((x) => x === l ? { ...x, qty: +(x.qty + step).toFixed(3) } : x))}>+</button>
                </span>
                <b className="num line-amt">{m(lineAmount(p, l))}</b>
              </div>
            );
          })}
        </div>
        {cart.length > 0 && (
          <div className="ticket-actions">
            <label className="discount">Discount %
              <input inputMode="decimal" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} />
            </label>
            <button className="quiet danger-text" onClick={() => guard('Void whole ticket', () => { setCart([]); setDiscountPct('0'); flash('Ticket voided'); })}>Void order</button>
          </div>
        )}
        <div className="totals">
          <div><span>Subtotal</span><span className="num">{m(subtotal)}</span></div>
          {discountAmt > 0 && <div><span>Discount {pct}%{needsManagerApproval(user.role, pct) ? ' · manager PIN needed' : ''}</span><span className="num">−{m(discountAmt)}</span></div>}
          <div><span>{tax.label} included</span><span className="num">{m(taxIncluded)}</span></div>
          {user.role === 'owner' && cart.length > 0 && <div className="profit-row"><span>Profit on this sale</span><span className="num">{m(cartProfit(db.products, cart) - discountAmt)}</span></div>}
          <div className="grand"><span>Total</span><b className="num"><CountUp value={total} format={m} duration={260} /></b></div>
        </div>
        <button className="charge-btn" disabled={cart.length === 0} onClick={() => setPayOpen(true)}>
          Charge <span className="num">{m(total)}</span>
        </button>
        {!db.shift && <p className="warn-text center">No shift open — open one so the drawer reconciles.</p>}
      </section>

      {payOpen && (
        <div className={payClose.closing ? 'modal closing' : 'modal'} onClick={payClose.close}>
          <div className="pay-modal" role="dialog" aria-label="Payment" onClick={(e) => e.stopPropagation()}>
            <div className="pay-head">
              <h2>Payment</h2>
              <button className="quiet" aria-label="Close payment" onClick={payClose.close}>✕</button>
            </div>
            <div className="pay-cols">
              <div className="pay-details">
                <h3>Transaction details</h3>
                {cart.map((l) => {
                  const p = db.products.find((x) => x.id === l.productId)!;
                  return (
                    <div key={l.productId + l.unit} className="detail-line">
                      <span>{p.name}<small>{l.qty}{l.unit === 'kg' ? ' kg' : l.unit === 'carton' ? ` carton${l.qty > 1 ? 's' : ''}` : '×'}</small></span>
                      <span className="num">{m(lineAmount(p, l))}</span>
                    </div>
                  );
                })}
                <div className="detail-line muted-line"><span>Items ({cart.length})</span><span className="num">{m(subtotal)}</span></div>
                {discountAmt > 0 && <div className="detail-line muted-line"><span>Discount {pct}%</span><span className="num">−{m(discountAmt)}</span></div>}
                <div className="detail-line muted-line"><span>{tax.label} included</span><span className="num">{m(taxIncluded)}</span></div>
                <div className="detail-total"><span>Total</span><b className="num">{m(total)}</b></div>
                <div className="split-summary">
                  {payments.map((p) => (
                    <button key={p.method} className="split-chip" onClick={() => setMethod(p.method)}>
                      {methodLabel(p.method)} <b className="num">{m(p.amount)}</b>
                    </button>
                  ))}
                  {remaining > 0 && paidTotal > 0 && <span className="split-remaining">Remaining <b className="num">{m(remaining)}</b></span>}
                  {paidTotal > total && <span className="split-change">Change <b className="num">{m(changeDue(payments, total))}</b></span>}
                </div>
                {creditAmount > 0 && (
                  <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label="Credit customer">
                    <option value="">Who is taking credit?</option>
                    {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name} — owes {m(c.balance)} / limit {m(c.limit)}</option>)}
                  </select>
                )}
              </div>
              <div className="pay-pad">
                <div className="method-tabs" role="tablist" aria-label="Payment method">
                  {(['cash', 'transfer', 'card', 'credit'] as Payment['method'][]).map((mm) => (
                    <button key={mm} role="tab" aria-selected={method === mm}
                      className={method === mm ? 'method active' : 'method'} onClick={() => setMethod(mm)}>
                      {methodLabel(mm)}{pay[mm] && method !== mm ? <small className="num">{m(parseFloat(pay[mm]) || 0)}</small> : null}
                    </button>
                  ))}
                </div>
                <div className="pay-amount num">{pay[method] ? m(parseFloat(pay[method]) || 0) : m(0)}</div>
                <div className="quick-row">
                  {quickChips.map((v) => (
                    <button key={v} className="quick-chip num" onClick={() => setPay({ ...pay, [method]: String(v) })}>{m(v)}</button>
                  ))}
                  <button className="quick-chip" onClick={() => setPay({ ...pay, [method]: String(Math.max(0, total - payments.filter((p) => p.method !== method).reduce((a, p) => a + p.amount, 0))) })}>Exact</button>
                </div>
                <div className="numpad">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '.'].map((k) => (
                    <button key={k} onClick={() => numpad(k)}>{k}</button>
                  ))}
                </div>
                <button className="pay-btn" disabled={!covered} onClick={tryComplete}>
                  Pay <span className="num">{m(total)}</span>
                </button>
                {!covered && total > 0 && <p className="pay-hint">Remaining <b className="num">{m(remaining)}</b> — split across methods if needed.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
      {approval && (
        <div className={approvalClose.closing ? 'modal closing' : 'modal'}>
          <div className="dialog" role="dialog" aria-label="Manager approval">
            <span className="locked-icon">{I.lock}</span>
            <h2>Manager approval</h2>
            <p className="muted">{approval.label}. A manager (owner) PIN is required — this is recorded against the sale.</p>
            <input autoFocus type="password" inputMode="numeric" placeholder="Manager PIN" value={managerPin}
              className="manager-pin" aria-label="Manager PIN"
              onChange={(e) => setManagerPin(e.target.value)} />
            <div className="row">
              <button className="amber-btn" onClick={() => {
                if (managerPinOk(staff, managerPin)) { const a = approval.action; setApproval(null); a(); }
                else flash('Wrong manager PIN');
              }}>Approve</button>
              <button onClick={approvalClose.close}>Cancel</button>
            </div>
            <small className="muted">Demo owner PIN: 1234</small>
          </div>
        </div>
      )}
      {receipt && <Receipt sale={receipt} shop={shop} m={m} currency={currency} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function Receipt({ sale, shop, m, currency, onClose }: { sale: Sale; shop: string; m: (n: number) => string; currency: Currency; onClose: () => void }) {
  const [width, setWidth] = useState<58 | 80>(80);
  const receiptClose = useClosing(onClose);
  const text = thermalReceiptText(sale, { shop, widthMm: width, currency });
  return (
    <div className={receiptClose.closing ? 'modal closing' : 'modal'} onClick={receiptClose.close}>
      <div className="receipt-modal" role="dialog" aria-label="Receipt" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-side">
          <span className="eyebrow">Sale complete</span>
          <h2>Receipt</h2>
          <div className="receipt-total"><span>Total paid</span><b className="num">{m(sale.total)}</b></div>
          <div className="receipt-meta">
            <div><span>Change</span><b className="num">{m(changeDue(sale.payments, sale.total))}</b></div>
            <div><span>Payment</span><b>{sale.payments.map((p) => p.method).join(' + ')}</b></div>
            <div><span>Cashier</span><b>{sale.cashier}</b></div>
          </div>
          <div className="seg" role="group" aria-label="Receipt width">
            {([58, 80] as const).map((w) => <button key={w} className={width === w ? 'active' : ''} onClick={() => setWidth(w)}>{w}mm</button>)}
          </div>
          <div className="receipt-actions">
            <button className="amber-btn" onClick={() => window.print()}>Print thermal</button>
            <a className="button-link" target="_blank" rel="noreferrer"
              href={whatsappLink('', `Receipt from ${shop}\n${text}`)}>WhatsApp receipt</a>
            <button className="ink-btn" onClick={receiptClose.close}>New sale</button>
          </div>
          <p className="muted small">Fixed-width ESC/POS-ready layout for {width}mm thermal printers.</p>
        </div>
        <div className={`thermal w${width}`} id="thermal-receipt"><pre>{text}</pre></div>
      </div>
    </div>
  );
}

function Inventory({ db, setDb, m, user, flash, record }: { db: DB; setDb: (f: (d: DB) => DB) => void; m: (n: number) => string; user: Staff; flash: (t: string) => void; record: RecordFn }) {
  const blank: Product = { id: '', name: '', barcode: '', category: 'Food', price: 0, cost: 0, stock: 0, reorderAt: 10, cartonSize: 1, cartonPrice: 0, expiry: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), emoji: '' };
  const [form, setForm] = useState<Product>(blank);
  const [query, setQuery] = useState('');
  const low = lowStock(db.products); const exp = expiringSoon(db.products);
  const stockValue = db.products.reduce((a, p) => a + p.cost * (p.weighed ? (p.stockKg ?? 0) : p.stock), 0);
  const visible = db.products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()) || p.barcode.includes(query) || p.category.toLowerCase().includes(query.toLowerCase()));
  const save = () => {
    if (!form.name || form.price <= 0) { flash('Name and selling price required'); return; }
    const saved = form.id ? form : { ...form, id: uid(), barcode: form.barcode || '0' + Math.floor(1e11 + Math.random() * 9e11) };
    setDb((d) => ({ ...d, products: form.id ? d.products.map((p) => (p.id === form.id ? saved : p)) : [...d.products, saved] }));
    record('product', form.id ? 'update' : 'create', saved.id, saved);
    setForm(blank); flash('Product saved');
  };
  const expiryLabel = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div>
      <PageHead title="Stock" sub="Know what you have, what is running low, and what expires first.">
        <span className="head-chip"><b className="num">{db.products.length}</b> products</span>
        <span className="head-chip amber"><b className="num">{low.length + exp.length}</b> alerts</span>
      </PageHead>
      <div className="stat-grid">
        <section className="dash-card stat-card"><span>Stock value at cost</span><b className="num">{m(stockValue)}</b><small>Money sitting on your shelves</small></section>
        <section className="dash-card stat-card"><span>Low stock</span><b className="num">{low.length}</b><small>{low.length ? low.slice(0, 2).map((p) => p.name).join(' · ') : 'Everything is stocked'}</small></section>
        <section className="dash-card feature-card stat-card"><span>Expiring within 30 days</span><b className="num">{exp.length}</b><small>Sell earliest-expiry first (FEFO)</small></section>
      </div>
      <div className="split wide-left">
        <section className="dash-card list-card">
          <div className="dash-card-head">
            <h2>Products</h2>
            <label className="inline-search"><span className="inline-icon">{I.search}</span>
              <input placeholder="Search stock…" value={query} aria-label="Search stock" onChange={(e) => setQuery(e.target.value)} /></label>
          </div>
          <div className="product-rows">
            {visible.map((p) => {
              const isLow = p.weighed ? (p.stockKg ?? 0) <= p.reorderAt : p.stock <= p.reorderAt;
              const isExp = exp.some((x) => x.id === p.id);
              return (
                <div key={p.id} className="product-row">
                  <span className="mini-tile" style={{ background: CAT_TINT[p.category] ?? '#EEF0F3', color: CAT_COLOURS[p.category] ?? '#374151' }}>{monogram(p.name)}</span>
                  <span className="product-meta">
                    <b>{p.name}</b>
                    <small>{p.category}{p.weighed ? ' · weighed' : ''} · <span className="num">{p.barcode}</span></small>
                    <span className="pill-row">
                      {isLow && <em className="pill warn">Low stock</em>}
                      {isExp && <em className="pill danger">Expires {expiryLabel(p.expiry)}</em>}
                      {!p.weighed && p.cartonSize > 1 && <em className="pill">Carton of {p.cartonSize} · {m(p.cartonPrice)}</em>}
                    </span>
                  </span>
                  <span className="product-nums">
                    <b className="num">{m(p.weighed ? (p.pricePerKg ?? p.price) : p.price)}{p.weighed ? <small> / kg</small> : null}</b>
                    <small className="num">{p.weighed ? `${p.stockKg ?? 0} kg left` : `${p.stock} in stock`}{user.role === 'owner' ? ` · ${Math.round(((p.price - p.cost) / p.price) * 100)}% margin` : ''}</small>
                    <small>Expiry {expiryLabel(p.expiry)}</small>
                  </span>
                  <span className="row-actions">
                    <button onClick={() => setForm(p)}>Edit</button>
                    {user.role === 'owner' && <button className="quiet danger-text" onClick={() => { setDb((d) => ({ ...d, products: d.products.filter((x) => x.id !== p.id) })); record('product', 'delete', p.id, { id: p.id }); flash('Deleted'); }}>Delete</button>}
                  </span>
                </div>
              );
            })}
            {visible.length === 0 && (db.products.length === 0 ? (
              <div className="empty-inline">
                <b>Your shelves are empty</b>
                <p>Add your first product with the form — name, price, stock — and it appears on the till instantly.</p>
              </div>
            ) : <p className="muted pad">No products match “{query}”.</p>)}
          </div>
        </section>
        <form className="dash-card form-card" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <div className="dash-card-head"><h2>{form.id ? 'Edit product' : 'Add product'}</h2>{form.id && <span className="pill amber-pill">Editing</span>}</div>
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Indomie Chicken Noodles 70g" /></label>
          <div className="form-2col">
            <label>Barcode<input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} placeholder="Blank = auto" /></label>
            <label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
            <label>Selling price<input type="number" step="0.01" min="0" value={form.price || ''} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} placeholder="Per piece or per kg" /></label>
            <label>Cost price<input type="number" step="0.01" min="0" value={form.cost || ''} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} /></label>
            <label>Stock (pieces)<input type="number" value={form.stock || ''} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></label>
            <label>Low-stock alert at<input type="number" value={form.reorderAt || ''} onChange={(e) => setForm({ ...form, reorderAt: Number(e.target.value) })} /></label>
            <label>Pieces per carton<input type="number" value={form.cartonSize || ''} onChange={(e) => setForm({ ...form, cartonSize: Number(e.target.value) })} /></label>
            <label>Carton price<input type="number" step="0.01" min="0" value={form.cartonPrice || ''} onChange={(e) => setForm({ ...form, cartonPrice: Number(e.target.value) })} /></label>
          </div>
          <label>Expiry date<input type="date" value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={!!form.weighed}
            onChange={(e) => setForm({ ...form, weighed: e.target.checked, pricePerKg: form.price, stockKg: form.stockKg ?? 0 })} /> Sold by weight (kg)</label>
          {form.weighed && <label>Stock (kg)<input type="number" step="0.1" value={form.stockKg ?? 0}
            onChange={(e) => setForm({ ...form, stockKg: Number(e.target.value), pricePerKg: form.price })} /></label>}
          <div className="row form-actions">
            <button className="amber-btn" type="submit">Save product</button>
            {form.id && <button type="button" onClick={() => setForm(blank)}>Cancel</button>}
          </div>
        </form>
      </div>
    </div>
  );
}

function Credit({ db, setDb, shop, m, flash, record }: { db: DB; setDb: (f: (d: DB) => DB) => void; shop: string; m: (n: number) => string; flash: (t: string) => void; record: RecordFn }) {
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [limit, setLimit] = useState('150');
  const [repay, setRepay] = useState<Record<string, string>>({});
  const owed = db.customers.reduce((a, c) => a + c.balance, 0);
  const withBalance = db.customers.filter((c) => c.balance > 0).length;
  return (
    <div>
      <PageHead title="Credit book" sub="Who owes what, with limits enforced at the till.">
        <span className="head-chip"><b className="num">{db.customers.length}</b> customers</span>
      </PageHead>
      <div className="stat-grid">
        <section className="dash-card feature-card stat-card"><span>Total outstanding</span><b className="num">{m(owed)}</b><small>Across {withBalance} customer{withBalance === 1 ? '' : 's'} with a balance</small></section>
        <section className="dash-card stat-card"><span>Credit limits</span><b className="num">{m(db.customers.reduce((a, c) => a + c.limit, 0))}</b><small>Checkout blocks sales past each limit</small></section>
        <section className="dash-card dark-card stat-card dark"><div><span>Reminders</span><b>WhatsApp, one tap</b><small>Send a gentle balance reminder from any row below.</small></div></section>
      </div>
      <div className="split wide-left">
        <section className="dash-card list-card">
          <div className="dash-card-head"><h2>Customers</h2><span className="muted">Owes / limit</span></div>
          {db.customers.map((c) => {
            const pctUsed = c.limit ? Math.min(100, Math.round((c.balance / c.limit) * 100)) : 0;
            return (
              <div key={c.id} className="customer-row">
                <span className="avatar dark">{monogram(c.name)}</span>
                <span className="customer-meta">
                  <b>{c.name}</b>
                  <small className="num">{c.phone || 'No phone saved'}</small>
                  <span className="limit-bar" aria-label={`${pctUsed}% of credit limit used`}><span style={{ width: `${pctUsed}%` }} className={pctUsed >= 80 ? 'hot' : ''} /></span>
                </span>
                <span className="customer-nums">
                  <b className={c.balance > 0 ? 'num owed-big' : 'num'}>{m(c.balance)}</b>
                  <small>of {m(c.limit)} limit</small>
                </span>
                <span className="repay-box">
                  <input inputMode="decimal" placeholder="Repayment" aria-label={`Repayment from ${c.name}`}
                    value={repay[c.id] ?? ''} onChange={(e) => setRepay({ ...repay, [c.id]: e.target.value })} />
                  <button className="ink-btn" onClick={() => {
                    const amt = parseFloat(repay[c.id] ?? '') || 0;
                    if (amt <= 0) { flash('Enter a repayment amount first'); return; }
                    setDb((d) => ({ ...d, customers: d.customers.map((x) => x.id === c.id ? { ...x, balance: Math.max(0, x.balance - amt) } : x) }));
                    record('customer', 'update', c.id, { id: c.id, repayment: amt });
                    setRepay({ ...repay, [c.id]: '' }); flash(`Repayment recorded for ${c.name}`);
                  }}>Save</button>
                  {c.balance > 0 && c.phone && <a className="button-link small" target="_blank" rel="noreferrer"
                    href={whatsappLink(c.phone, `Hello ${c.name}, gentle reminder from ${shop}: your balance is ${m(c.balance)}. Thank you!`)}>WhatsApp reminder</a>}
                </span>
              </div>
            );
          })}
          {db.customers.length === 0 && (
            <div className="empty-inline">
              <b>No credit customers yet</b>
              <p>Add a regular with a credit limit and Selos enforces it at the till automatically.</p>
            </div>
          )}
        </section>
        <form className="dash-card form-card" onSubmit={(e) => {
          e.preventDefault(); if (!name) return;
          const c: Customer = { id: uid(), name, phone, balance: 0, limit: Number(limit) || 0 };
          setDb((d) => ({ ...d, customers: [...d.customers, c] }));
          record('customer', 'create', c.id, c);
          setName(''); setPhone(''); flash('Customer added to credit book');
        }}>
          <div className="dash-card-head"><h2>Add customer</h2></div>
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Mama Nkechi" /></label>
          <label>Phone (WhatsApp)<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 713 555 0100" /></label>
          <label>Credit limit<input type="number" step="0.01" min="0" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>
          <button className="amber-btn full">Add to credit book</button>
          <p className="muted">Limits are enforced automatically at checkout — nobody quietly passes their limit.</p>
        </form>
      </div>
    </div>
  );
}

function Reports({ db, shop, m, currency, summary, pending, onSync }: {
  db: DB; shop: string; m: (n: number) => string; currency: Currency;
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
  const margin = summary.revenue ? Math.round((summary.profit / summary.revenue) * 100) : 0;
  const message = ownerSummaryMessage(summary, {
    shop, currency, low: lowStock(db.products).length, expiring: expiringSoon(db.products).length, owed,
  });
  const maxTop = Math.max(...top.map(([, t]) => t.amount), 1);
  return (
    <div>
      <PageHead title="Reports" sub="Today at a glance — revenue, profit, and what is selling.">
        <span className="head-chip amber"><b className="num">{margin}%</b> margin today</span>
      </PageHead>
      <div className="stat-grid four">
        <section className="dash-card stat-card"><span>Revenue today</span><b className="num">{m(summary.revenue)}</b><small>{summary.count} sales</small></section>
        <section className="dash-card stat-card"><span>Profit today</span><b className="num">{m(summary.profit)}</b><small>After cost of goods</small></section>
        <section className="dash-card stat-card"><span>Stock value</span><b className="num">{m(stockValue)}</b><small>At cost, on shelves now</small></section>
        <section className="dash-card feature-card stat-card"><span>Credit outstanding</span><b className="num">{m(owed)}</b><small>To collect from customers</small></section>
      </div>
      <div className="split wide-left">
        <div className="stack">
          <section className="dash-card list-card">
            <div className="dash-card-head"><h2>Top sellers today</h2></div>
            {top.length === 0 && <div className="empty-inline"><b>No sales yet today</b><p>Top sellers appear here as soon as the till starts ringing.</p></div>}
            {top.map(([name, t], i) => (
              <div key={name} className="top-row">
                <span className="rank num">{i + 1}</span>
                <span className="top-meta"><b>{name}</b>
                  <span className="top-bar"><span style={{ width: `${Math.max(6, (t.amount / maxTop) * 100)}%` }} /></span>
                </span>
                <span className="top-nums"><b className="num">{m(t.amount)}</b><small className="num">× {t.qty}</small></span>
              </div>
            ))}
          </section>
          <section className="dash-card list-card">
            <div className="dash-card-head"><h2>Recent sales</h2></div>
            {[...db.sales].slice(-6).reverse().map((s) => (
              <div key={s.id} className="last-row">
                <span className="avatar dark">{monogram(s.cashier)}</span>
                <span className="last-meta">
                  <b>{s.lines.map((l) => l.name).slice(0, 2).join(', ')}{s.lines.length > 2 ? '…' : ''}</b>
                  <small>{new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {s.cashier} · {s.payments.map((p) => p.method).join(' + ')}{s.discount ? ` · −${m(s.discount)} discount` : ''}</small>
                </span>
                <b className="num">{m(s.total)}</b>
              </div>
            ))}
            {db.sales.length === 0 && <div className="empty-inline"><b>No sales recorded yet</b><p>Open a shift, ring your first sale, and it lands here with cashier and payment method.</p></div>}
          </section>
        </div>
        <div className="stack">
          <section className="dash-card form-card">
            <div className="dash-card-head"><h2>Owner daily summary</h2></div>
            <pre className="summary-preview">{message}</pre>
            <label>Owner WhatsApp number<input placeholder="+1 713 555 0100" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} /></label>
            <div className="row form-actions">
              <a className="amber-btn link-btn" target="_blank" rel="noreferrer" href={whatsappLink(ownerPhone, message)}>Send on WhatsApp</a>
              <button onClick={() => { navigator.clipboard?.writeText(message); }}>Copy text</button>
            </div>
            <p className="muted">Works today via wa.me deep link — no account needed. Automatic nightly sending needs a WhatsApp Business API account (see STRATEGY.md).</p>
          </section>
          <section className="dash-card dark-card sync-card">
            <div>
              <h2>Sync queue</h2>
              <p><b className="num">{pending}</b> record{pending === 1 ? '' : 's'} queued on this till. Sales never wait for network; the queue flushes when online.</p>
            </div>
            <button className="dark-btn" onClick={onSync}>Sync now</button>
          </section>
        </div>
      </div>
    </div>
  );
}

function ShiftScreen({ db, setDb, user, m, flash, record }: { db: DB; setDb: (f: (d: DB) => DB) => void; user: Staff; m: (n: number) => string; flash: (t: string) => void; record: RecordFn }) {
  const [opening, setOpening] = useState('200');
  const [counted, setCounted] = useState('');
  const shift = db.shift;
  const expected = shift ? expectedCash(shift, db.sales) : 0;
  const variance = counted ? Number(counted) - expected : 0;
  const shiftSales = shift ? db.sales.filter((s) => s.at >= shift.openedAt) : [];
  return (
    <div>
      <PageHead title="Shift & drawer" sub="Every sale tied to a cashier and a shift. Shortages show up against a name.">
        <span className={shift ? 'head-chip ok-chip' : 'head-chip amber'}>{shift ? `Open · ${shift.staff.split(' ')[0]}` : 'No shift open'}</span>
      </PageHead>
      <div className="split wide-left">
        <section className="dash-card shift-card">
          {!shift && <>
            <div className="dash-card-head"><h2>Open shift</h2></div>
            <p className="muted lead">Count the float, open your shift, and start selling. The drawer reconciles against your name at close.</p>
            <label>Opening cash float<input type="number" step="0.01" min="0" value={opening} onChange={(e) => setOpening(e.target.value)} /></label>
            <button className="amber-btn full big-btn" onClick={() => {
              const s: Shift = { id: uid(), staff: user.name, openedAt: new Date().toISOString(), openingCash: Number(opening) || 0 };
              setDb((d) => ({ ...d, shift: s })); record('shift', 'create', s.id, s); flash('Shift opened');
            }}>Open shift as {user.name}</button>
          </>}
          {shift && <>
            <div className="dash-card-head"><h2>Close shift</h2><span className="muted">Opened {new Date(shift.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} by {shift.staff}</span></div>
            <div className="expected-box">
              <span>Expected cash in drawer</span>
              <b className="num">{m(expected)}</b>
              <small>Float {m(shift.openingCash)} + cash sales this shift · {shiftSales.length} sale{shiftSales.length === 1 ? '' : 's'}</small>
            </div>
            <label>Counted cash in drawer<input type="number" step="0.01" min="0" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Count the drawer, enter it" /></label>
            {counted && (
              <div className={variance === 0 ? 'variance ok' : 'variance warn'} role="status">
                {variance === 0 ? 'Drawer balances exactly.' : variance > 0 ? `Over by ${m(variance)}` : `Short by ${m(-variance)} — investigate before closing.`}
              </div>
            )}
            <button className="amber-btn full big-btn" disabled={!counted} onClick={() => {
              const closed = { ...shift, closedAt: new Date().toISOString(), countedCash: Number(counted) };
              setDb((d) => ({ ...d, shift: null, shifts: [...d.shifts, closed] }));
              record('shift', 'update', shift.id, closed);
              setCounted(''); flash('Shift closed and reconciled');
            }}>Close shift</button>
          </>}
        </section>
        <div className="stack">
          <section className="dash-card dark-card why-card">
            <div>
              <h2>Why this matters</h2>
              <p>Every sale, discount and void is tied to a cashier and a shift. Drawer shortages show up against a name — quiet shrinkage becomes visible on day one.</p>
            </div>
          </section>
          <section className="dash-card list-card">
            <div className="dash-card-head"><h2>Past shifts</h2></div>
            {db.shifts.length === 0 && <div className="empty-inline"><b>No closed shifts yet</b><p>Close your first shift and the drawer reconciliation history starts here.</p></div>}
            {[...db.shifts].reverse().map((s) => {
              const diff = (s.countedCash ?? 0) - expectedCash(s, db.sales);
              return (
                <div key={s.id} className="last-row">
                  <span className="avatar dark">{monogram(s.staff)}</span>
                  <span className="last-meta">
                    <b>{s.staff}</b>
                    <small>{new Date(s.openedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · float {m(s.openingCash)}</small>
                  </span>
                  <span className="past-nums">
                    <b className="num">{m(s.countedCash ?? 0)}</b>
                    <small className={diff === 0 ? 'ok-text' : 'warn-text'}>{diff === 0 ? 'Balanced' : diff > 0 ? `Over ${m(diff)}` : `Short ${m(-diff)}`}</small>
                  </span>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
