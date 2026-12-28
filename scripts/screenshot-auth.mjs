// Auth + US-scale demo + deletable sample data flow screenshots.
// Flow: signup -> onboarding (demo) -> PIN -> dashboard ($ scale) ->
// Settings delete-sample confirm -> empty store -> sign out -> login.
import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173';
mkdirSync('screenshots-auth', { recursive: true });
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const shot = async (path) => { await page.waitForTimeout(450); await page.screenshot({ path }); console.log('shot', path); };
const bodyText = () => page.locator('body').innerText();

// 1. Sign up (fresh device)
await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.getByLabel('Business name').fill("Sam's Market");
await page.getByLabel('Your name').fill('Sam Obi');
await page.getByLabel('Email').fill('sam@example.com');
await page.getByLabel('Password').fill('password123');
await shot('screenshots-auth/01-signup.png');
await page.getByRole('button', { name: 'Create store' }).click();

// 2. Onboarding: demo vs empty
await page.getByText('Start with demo data').waitFor();
await shot('screenshots-auth/02-onboarding.png');
await page.getByRole('button', { name: 'Continue to staff PIN' }).click();

// 3. Staff PIN unlock (owner 1234)
await page.getByText('Enter your staff PIN').waitFor();
for (const d of ['1', '2', '3', '4']) await page.getByRole('button', { name: `PIN digit ${d}` }).click();

// 4. Dashboard at US-store scale in USD
await page.getByText('Sales statistics').waitFor();
const dash = await bodyText();
console.log('dashboard has $757.55:', dash.includes('$757.55'), '| greeting Sam:', dash.includes('Hello, Sam'));
if (!dash.includes('$757.55')) errors.push('dashboard USD-scale total $757.55 not found');
await shot('screenshots-auth/03-dashboard-usd-scale.png');

// 5. Settings -> delete sample data confirm dialog
await page.getByRole('button', { name: 'Settings', exact: true }).click();
await page.getByText('Sample data').first().waitFor();
await page.getByRole('button', { name: 'Delete sample data' }).first().click();
await page.getByLabel('Type to confirm').waitFor();
const deleteBtn = page.locator('.confirm-dialog .danger-btn');
if (!(await deleteBtn.isDisabled())) errors.push('delete button enabled before typing DELETE');
await shot('screenshots-auth/04-delete-confirm.png');
await page.getByLabel('Type to confirm').fill('DELETE');
await deleteBtn.click();
await page.getByText('No sample data in this store').waitFor();

// 6. Empty store dashboard (designed empty state)
await page.getByRole('button', { name: 'Dashboard', exact: true }).click();
await page.getByText('Your store is empty and ready').waitFor();
const empty = await bodyText();
console.log('empty dashboard $0.00:', empty.includes('$0.00'));
await shot('screenshots-auth/05-empty-store.png');

// 7. Sign out -> login page, then log back in to PIN
await page.getByRole('button', { name: 'Settings', exact: true }).click();
await page.getByRole('button', { name: 'Sign out' }).click();
await page.getByText('Welcome back').waitFor();
await shot('screenshots-auth/06-login.png');
await page.getByLabel('Password').fill('password123');
await page.getByRole('button', { name: 'Log in', exact: true }).click();
await page.getByText('Enter your staff PIN').waitFor();
console.log('login -> PIN unlock ok');

await page.close();
await browser.close();
console.log(`console errors: ${errors.length}`);
for (const e of errors) console.log('ERROR:', e);
process.exit(errors.length ? 1 : 0);
