// V1 screenshot + console verification, desktop + mobile.
// Usage: npm run build && npm run preview & node scripts/screenshot-v1.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
mkdirSync('screenshots-v1', { recursive: true });
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
const watch = (page) => {
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
};

// Desktop
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } });
watch(page);
await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots-v1/00-login-desktop.png' });

// Till with piece + carton + weighed goods in ticket
await page.goto(`${base}/?demo=owner&screen=pos`, { waitUntil: 'networkidle' });
await page.getByText('Indomie Chicken 70g').first().click();
await page.getByText('+ Carton of 12').first().click();
await page.getByText('Fresh Tomatoes (per kg)').first().click();
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(250);
await page.screenshot({ path: 'screenshots-v1/01-till-desktop.png' });

await page.goto(`${base}/?demo=owner&screen=inventory`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots-v1/02-stock-desktop.png' });
await page.goto(`${base}/?demo=owner&screen=reports`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots-v1/03-reports-desktop.png' });
await page.goto(`${base}/?demo=owner&screen=credit`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots-v1/04-credit-desktop.png' });

// Full flow: open shift, discounted sale as cashier -> manager PIN -> receipt
await page.goto(`${base}/?demo=cashier&screen=shift`, { waitUntil: 'networkidle' });
await page.getByText(/Open shift as/).click();
await page.goto(`${base}/?demo=cashier&screen=pos`, { waitUntil: 'networkidle' });
await page.getByText('Milo Refill 400g').first().click();
await page.locator('.discount input').fill('10');
await page.locator('.pay-row input').first().fill('5000');
await page.getByText('Complete sale').click();
await page.getByText('Manager approval').waitFor({ timeout: 5000 });
await page.screenshot({ path: 'screenshots-v1/05-manager-approval-desktop.png' });
await page.locator('.dialog input').fill('1234');
await page.getByText('Approve', { exact: true }).click();
await page.getByText('Thank you for shopping').waitFor({ timeout: 5000 });
await page.screenshot({ path: 'screenshots-v1/06-thermal-receipt-desktop.png' });
console.log('flow: shift -> discount -> manager PIN -> thermal receipt OK');
// sync flush
await page.getByText('New sale').click();
await page.locator('.chip.sync').click();
await page.waitForTimeout(900);
console.log('sync chip:', await page.locator('.chip.sync').innerText());

// Mobile
const mob = await browser.newPage({ viewport: { width: 390, height: 844 } });
watch(mob);
await mob.goto(`${base}/?demo=owner&screen=pos`, { waitUntil: 'networkidle' });
await mob.getByText('Indomie Chicken 70g').first().click();
await mob.screenshot({ path: 'screenshots-v1/07-till-mobile.png' });
await mob.goto(`${base}/?demo=owner&screen=reports`, { waitUntil: 'networkidle' });
await mob.screenshot({ path: 'screenshots-v1/08-reports-mobile.png' });

await browser.close();
console.log(`console errors: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
