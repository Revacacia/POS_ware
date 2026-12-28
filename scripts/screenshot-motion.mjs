// Motion system verification: scroll reveals, count-ups, hover/focus/active
// states, modal + receipt animation, PIN dots, reduced-motion safety.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
mkdirSync('screenshots-motion', { recursive: true });
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) errors.push(name); };

const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const shot = async (path, wait = 500) => { await page.waitForTimeout(wait); await page.screenshot({ path }); console.log('shot', path); };

// 1. Dashboard: count-up mid-flight, then settled final values
await page.goto(`${base}/?demo=owner&screen=home&proof=1`, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.removeItem('selos-v2-db'));
await page.reload({ waitUntil: 'networkidle' });
await page.getByText('Sales statistics').waitFor();
await shot('screenshots-motion/01-dashboard-countup.png', 220);
await shot('screenshots-motion/02-dashboard-settled.png', 1300);
const dash = await page.locator('body').innerText();
check('count-up lands on $757.55', dash.includes('$757.55'));
const gauge = await page.locator('.gauge-value').evaluate((el) => el.getAttribute('stroke-dasharray'));
check('gauge swept to non-zero arc', !!gauge && parseFloat(gauge) > 0);
const barsAnim = await page.locator('.bar.filled').first().evaluate((el) => getComputedStyle(el).animationName);
check('chart bars use grow animation', barsAnim === 'bar-grow');

// 2. Scroll trigger: bottom cards reveal after scrolling
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await shot('screenshots-motion/03-dashboard-scrolled.png', 900);
const hiddenLeft = await page.evaluate(() =>
  [...document.querySelectorAll('.reveal-init:not(.revealed)')].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.top < innerHeight && r.bottom > 0;
  }).length);
check('no in-viewport card left hidden after scroll', hiddenLeft === 0);

// 3. Till: hover lift, focus ring, cart line add, total tick
// (navigate without proof=1, which auto-opens the payment modal)
await page.goto(`${base}/?demo=owner&screen=pos`, { waitUntil: 'networkidle' });
await page.getByText('Current order').waitFor();
await page.locator('.card').first().hover();
await shot('screenshots-motion/04-till-hover.png', 350);
const hoverTransform = await page.locator('.card').first().evaluate((el) => getComputedStyle(el).transform);
check('product tile lifts on hover', hoverTransform !== 'none');
await page.locator('.search-row input').focus();
await shot('screenshots-motion/05-till-focus.png', 300);
const focusShadow = await page.locator('.search-row input').evaluate((el) => getComputedStyle(el).boxShadow);
check('input focus glow present', focusShadow !== 'none');
await page.locator('.card').first().click();
await page.locator('.card').nth(1).click();
await page.locator('.order .line').first().waitFor();
await shot('screenshots-motion/06-till-cart-lines.png', 600);
check('cart lines added', (await page.locator('.order .line').count()) >= 1);

// 4. Active press state on Charge, then payment modal + numpad
const charge = page.locator('.charge-btn');
const box = await charge.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await shot('screenshots-motion/07-charge-active.png', 160);
const activeTransform = await charge.evaluate((el) => getComputedStyle(el).transform);
check('charge button presses on active', activeTransform !== 'none');
await page.mouse.up();
await page.getByRole('dialog', { name: 'Payment' }).waitFor();
await shot('screenshots-motion/08-payment-modal.png', 500);
await page.getByRole('button', { name: 'Exact' }).click();
await shot('screenshots-motion/09-payment-exact.png', 400);
await page.locator('.pay-btn').click();
await page.getByRole('dialog', { name: 'Receipt' }).waitFor();
await shot('screenshots-motion/10-receipt-print-in.png', 900);
check('receipt shows sale complete', (await page.locator('body').innerText()).toLowerCase().includes('sale complete'));
await page.getByRole('button', { name: 'New sale' }).click();
await page.waitForTimeout(400);
check('receipt modal closed after exit animation', (await page.locator('.receipt-modal').count()) === 0);

// 5. PIN dots pop
await page.goto(`${base}/?auth=pin`, { waitUntil: 'networkidle' });
await page.getByText('Enter your staff PIN').waitFor();
for (const d of ['1', '2']) await page.getByRole('button', { name: `PIN digit ${d}` }).click();
await shot('screenshots-motion/11-pin-dots.png', 300);
check('two PIN dots filled', (await page.locator('.pin-dot.filled').count()) === 2);

// 6. Reduced motion: content visible instantly, no reveal hiding
const rm = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
rm.on('pageerror', (e) => errors.push(String(e)));
await rm.goto(`${base}/?demo=owner&screen=home&proof=1`, { waitUntil: 'networkidle' });
await rm.getByText('Sales statistics').waitFor();
await rm.waitForTimeout(300);
const rmState = await rm.evaluate(() => ({
  jsMotion: document.documentElement.classList.contains('js-motion'),
  hidden: [...document.querySelectorAll('.dash-card')].filter((el) => getComputedStyle(el).opacity === '0').length,
  total: document.body.innerText.includes('$757.55'),
}));
check('reduced motion: no reveal hiding', !rmState.jsMotion && rmState.hidden === 0);
check('reduced motion: numbers render instantly', rmState.total);
await rm.screenshot({ path: 'screenshots-motion/12-reduced-motion.png' });
console.log('shot screenshots-motion/12-reduced-motion.png');

await page.close(); await rm.close(); await browser.close();
console.log(`console errors / failed checks: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
