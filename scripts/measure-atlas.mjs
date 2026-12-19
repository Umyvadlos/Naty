import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 200)));
await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
const res = await page.evaluate(async () => {
  const { LANGUAGES, mulberry32 } = await import('/src/data/languages.ts');
  const { SCRIPT_FONTS, ATLAS_FONT_PX } = await import('/src/three/atlas.ts');
  await document.fonts.ready;
  try {
    await document.fonts.load(`700 ${ATLAS_FONT_PX}px "Cormorant Garamond"`, 'MILUJI TĚ Я ТЕБЯ ЛЮБЛЮ');
  } catch (e) {}
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const sizes = {};
  for (const l of LANGUAGES) sizes[l.script] = (sizes[l.script] || 0) + 1;
  const noShaped = new Set(['latin', 'cyrillic']);
  const cells = [];
  let totalW = 0;
  for (const l of LANGUAGES) {
    ctx.font = `700 ${ATLAS_FONT_PX}px ${SCRIPT_FONTS[l.script]}`;
    const chars = Array.from(l.text);
    const tracking = l.script === 'latin' || l.script === 'cyrillic' ? ATLAS_FONT_PX * 0.05 : 0;
    let raw = 0;
    if (noShaped.has(l.script) && tracking > 0) {
      for (let i = 0; i < chars.length; i++) {
        raw += ctx.measureText(chars[i]).width + (i < chars.length - 1 ? tracking : 0);
      }
    } else raw = ctx.measureText(l.text).width;
    const m = ctx.measureText(l.text);
    const asc = Math.max(1, Math.ceil(m.actualBoundingBoxAscent || ATLAS_FONT_PX * 0.74));
    const desc = Math.max(1, Math.ceil(m.actualBoundingBoxDescent || ATLAS_FONT_PX * 0.2));
    const w = Math.ceil(raw) + 24;
    const h = asc + desc + 20;
    totalW += w + 6;
    cells.push({ id: l.id, w, h });
  }
  const pack = (size) => {
    let x = 6, y = 6, rowH = 0;
    for (const c of cells) {
      if (x + c.w > size - 6) { x = 6; y += rowH + 6; rowH = 0; }
      x += c.w + 6; rowH = Math.max(rowH, c.h);
    }
    return y + rowH;
  };
  return {
    count: LANGUAGES.length,
    scripts: sizes,
    totalW: Math.round(totalW),
    fontPx: ATLAS_FONT_PX,
    needed: { 'atlasHeightUsed': pack(4096) },
    biggest: cells.sort((a, b) => b.w - a.w).slice(0, 6),
  };
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
