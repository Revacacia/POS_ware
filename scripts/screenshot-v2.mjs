// V2 proof screenshots: dashboard home + till + payment modal, desktop + tablet.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
mkdirSync('screenshots-v2', { recursive: true });
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
async function shot(viewport, url, path, fullPage = false) {
  const page = await browser.newPage({ viewport });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path, fullPage });
  return page;
}
const D = { width: 1440, height: 1000 };
const T = { width: 1024, height: 1366 };

await shot(D, `${base}/?demo=owner&screen=home&proof=1`, 'screenshots-v2/01-dashboard-desktop.png', true);
await shot(T, `${base}/?demo=owner&screen=home&proof=1`, 'screenshots-v2/02-dashboard-tablet.png', true);
// Till without modal: proof cart, close payment first
const till = await shot(D, `${base}/?demo=owner&screen=pos&proof=1`, 'screenshots-v2/04-payment-desktop.png');
await till.keyboard.press('Escape').catch(() => {});
await till.locator('.pay-head .quiet').click();
await till.waitForTimeout(300);
await till.screenshot({ path: 'screenshots-v2/03-till-desktop.png' });
// Pay flow: reopen, pay exact-ish cash already entered, expect receipt
await till.locator('.charge-btn').click();
await till.locator('.pay-btn').click();
await till.getByText(/Thank you/).waitFor({ timeout: 5000 });
console.log('pay flow: receipt shown OK');
await till.close();
await shot(T, `${base}/?demo=owner&screen=pos&proof=1`, 'screenshots-v2/05-payment-tablet.png');
await browser.close();
console.log(`console errors: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
