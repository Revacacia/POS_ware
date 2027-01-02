import { chromium } from 'playwright-core';
import { homedir } from 'node:os';
const exe = `${homedir()}/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: exe });
const out = `${homedir()}/workspace/your_files/selos/mobile-nav-fix`;
for (const [screen,name] of [['home','01-home-mobile'],['pos','02-till-mobile'],['inventory','03-stock-mobile'],['reports','04-reports-mobile'],['account','05-account-mobile']]) {
  const page = await browser.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:2, isMobile:true, hasTouch:true });
  const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
  await page.goto(`http://localhost:4173/?demo=owner&screen=${screen}&proof=1`, {waitUntil:'networkidle'});
  await page.evaluate(()=>localStorage.clear()); await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(800);
  const close = page.locator('.pay-head .quiet'); if (await close.count()) { await close.click().catch(()=>{}); await page.waitForTimeout(300); }
  const nav = await page.locator('.mobile-nav').innerText().catch(()=>'(none)');
  const bodyHasMore = /\bMore\b/.test(await page.locator('body').innerText());
  await page.screenshot({path:`${out}/${name}.png`});
  console.log(name,'nav=',JSON.stringify(nav.replace(/\n/g,'/')),'MoreLabel=',bodyHasMore,'errors=',errs.length);
  await page.close();
}
const page = await browser.newPage({ viewport:{width:1440,height:1000} });
await page.goto(`http://localhost:4173/?demo=owner&screen=home&proof=1`, {waitUntil:'networkidle'});
await page.evaluate(()=>localStorage.clear()); await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(800);
console.log('desktop rail items=', await page.locator('.rail-item').count(), 'mobile nav visible=', await page.locator('.mobile-nav').isVisible());
await page.screenshot({path:`${out}/06-home-desktop.png`});
await browser.close();
