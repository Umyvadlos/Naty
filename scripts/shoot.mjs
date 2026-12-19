import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

// Usage: node scripts/shoot.mjs <url> <out> <width> <height> <waitMs> <dpr> [clickSelector] [extraWaitMs]
const args = process.argv.slice(2);
const url = args[0] || 'http://127.0.0.1:5173/';
const out = args[1] || 'shots/shot.png';
const width = Number(args[2] || 1440);
const height = Number(args[3] || 900);
const waitMs = Number(args[4] || 2500);
const dpr = Number(args[5] || 1);
const clickSelector = args[6] || '';
const extraWaitMs = Number(args[7] || 0);

fs.mkdirSync(path.dirname(out), { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
    '--hide-scrollbars',
    '--mute-audio',
  ],
});
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: false });
const page = await context.newPage();
const seen = new Set();
page.on('console', (msg) => {
  const text = msg.text();
  if (text.includes('GPU stall')) return;
  const key = msg.type() + text.slice(0, 140);
  if (seen.has(key)) return;
  seen.add(key);
  console.log(`[console:${msg.type()}] ${text.slice(0, 500)}`);
});
page.on('pageerror', (err) => console.log(`[pageerror] ${err.message}`));
page.on('requestfailed', (req) => console.log(`[requestfailed] ${req.url()} ${req.failure()?.errorText}`));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
try {
  await page.waitForFunction(() => document.querySelector('.app.is-loaded') !== null, { timeout: 90000 });
} catch (e) {
  console.log('load wait:', e.message);
}
await page.waitForTimeout(waitMs);
if (clickSelector) {
  try {
    await page.click(clickSelector, { timeout: 5000 });
    await page.waitForTimeout(extraWaitMs || 2500);
  } catch (e) {
    console.log('click failed:', e.message);
  }
}
await page.screenshot({ path: out, fullPage: false });
const info = await page.evaluate(() => ({
  phase: document.querySelector('.app')?.className,
  canvas: (() => {
    const c = document.querySelector('canvas');
    return c ? { w: c.width, h: c.height } : null;
  })(),
}));
console.log(JSON.stringify(info));
await browser.close();
