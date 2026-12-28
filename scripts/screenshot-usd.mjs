// USD-default screenshots: dashboard + till on first load (no currency switching).
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
mkdirSync('screenshots-usd', { recursive: true });
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
async function shot(url, path, closeModal = false) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const currency = await page.locator('select[aria-label="Currency"]').inputValue();
  const country = await page.locator('select[aria-label="Country and tax"]').inputValue();
  const text = await page.locator('body').innerText();
  console.log(`${path}: currency=${currency} country=${country} has$=${text.includes('$')} hasNaira=${text.includes('₦')}`);
  if (currency !== 'USD' || country !== 'US' || !text.includes('$')) errors.push(`USD default check failed on ${path}`);
  if (closeModal) { await page.locator('.pay-head .quiet').click(); await page.waitForTimeout(300); }
  await page.screenshot({ path, fullPage: !closeModal });
  await page.close();
}
await shot(`${base}/?demo=owner&screen=home&proof=1`, 'screenshots-usd/01-dashboard-usd.png');
await shot(`${base}/?demo=owner&screen=pos&proof=1`, 'screenshots-usd/02-till-usd.png', true);
await browser.close();
console.log(`console errors: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
