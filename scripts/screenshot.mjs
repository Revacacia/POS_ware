// Screenshot + console-error verification. Usage: node scripts/screenshot.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';

const base = process.argv[2] ?? 'http://localhost:4173';
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));

// Login screen
await page.goto(base, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots/00-login.png' });

// Checkout as owner, build a cart (piece + carton), split payment
await page.goto(`${base}/?demo=owner&screen=pos`, { waitUntil: 'networkidle' });
await page.getByText('Indomie Chicken 70g').first().click();
await page.getByText('+ Carton of 12').first().click(); // Coca-Cola carton
await page.getByText('Agege Bread Loaf').first().click();
await page.screenshot({ path: 'screenshots/01-checkout.png' });

// Inventory + reports
await page.goto(`${base}/?demo=owner&screen=inventory`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots/02-inventory.png' });
await page.goto(`${base}/?demo=owner&screen=reports`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots/03-reports.png' });
await page.goto(`${base}/?demo=owner&screen=credit`, { waitUntil: 'networkidle' });
await page.screenshot({ path: 'screenshots/04-credit.png' });

// Full checkout flow: open shift, sell, expect receipt
await page.goto(`${base}/?demo=owner&screen=shift`, { waitUntil: 'networkidle' });
await page.getByText(/Open shift as/).click();
await page.goto(`${base}/?demo=owner&screen=pos`, { waitUntil: 'networkidle' });
await page.getByText('Gala Sausage Roll').first().click();
await page.locator('.pay-row input').first().fill('1000');
await page.getByText('Complete sale').click();
await page.getByText('Thank you!').waitFor({ timeout: 5000 });
await page.screenshot({ path: 'screenshots/05-receipt.png' });
console.log('checkout flow: receipt shown OK');

await browser.close();
console.log(`console errors: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
