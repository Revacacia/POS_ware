// V2 rollout screenshots: every screen, desktop + tablet + mobile.
// Exercises pay -> receipt and cashier void -> manager approval flows.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
mkdirSync('screenshots-v2-rollout', { recursive: true });
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];

async function page(viewport, url) {
  const p = await browser.newPage({ viewport });
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(350);
  return p;
}

const sizes = {
  desktop: { width: 1440, height: 1000 },
  tablet: { width: 1024, height: 1366 },
  mobile: { width: 390, height: 844 },
};
const screens = [
  ['01-login', '/'],
  ['02-dashboard', '/?demo=owner&screen=home&proof=1'],
  ['04-till', '/?demo=owner&screen=pos&proof=1'],
  ['07-stock', '/?demo=owner&screen=inventory&proof=1'],
  ['08-credit', '/?demo=owner&screen=credit&proof=1'],
  ['09-reports', '/?demo=owner&screen=reports&proof=1'],
  ['10-shift', '/?demo=owner&screen=shift&proof=1'],
];

for (const [size, viewport] of Object.entries(sizes)) {
  for (const [name, path] of screens) {
    const p = await page(viewport, base + path);
    if (name === '04-till') { // proof opens payment; close for till, reopen for payment shot
      await p.screenshot({ path: `screenshots-v2-rollout/05-payment-${size}.png` });
      await p.locator('.pay-head .quiet').click();
      await p.waitForTimeout(250);
    }
    await p.screenshot({ path: `screenshots-v2-rollout/${name}-${size}.png`, fullPage: size !== 'mobile' });
    await p.close();
  }
  // Receipt: pay the proof cart
  const rp = await page(viewport, `${base}/?demo=owner&screen=pos&proof=1`);
  await rp.locator('.pay-btn').click();
  await rp.getByText(/Sale complete/).waitFor({ timeout: 5000 });
  await rp.waitForTimeout(250);
  await rp.screenshot({ path: `screenshots-v2-rollout/06-receipt-${size}.png` });
  await rp.close();
  // Manager approval: cashier voids the ticket
  const ap = await page(viewport, `${base}/?demo=cashier&screen=pos&proof=1`);
  await ap.locator('.pay-head .quiet').click();
  await ap.getByRole('button', { name: 'Void order' }).click();
  await ap.getByText(/Manager approval/).waitFor({ timeout: 5000 });
  await ap.waitForTimeout(250);
  await ap.screenshot({ path: `screenshots-v2-rollout/11-manager-approval-${size}.png` });
  await ap.close();
  console.log(`${size}: done`);
}

await browser.close();
console.log(`console errors: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
