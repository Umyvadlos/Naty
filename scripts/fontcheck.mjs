import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const context = await browser.newContext({ viewport: { width: 800, height: 600 } });
const page = await context.newPage();
await page.goto('http://127.0.0.1:5173/?t=60', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(1500);
const fonts = [
  'Nirmala UI', 'Mangal', 'Vrinda', 'Raavi', 'Shruti', 'Kalinga', 'Iskoola Pota', 'Latha', 'Gautami', 'Tunga', 'Kartika',
  'Leelawadee UI', 'Leelawadee', 'DokChampa', 'Khmer UI', 'Myanmar Text', 'Microsoft Himalaya', 'Nyala', 'Ebrima',
  'Sylfaen', 'Gadugi', 'Segoe UI', 'Tahoma', 'Traditional Arabic', 'Arabic Typesetting', 'Simplified Arabic', 'Arial',
  'Times New Roman', 'Palatino Linotype', 'Georgia', 'David', 'Gisha', 'SimSun', 'NSimSun', 'Microsoft YaHei', 'SimHei',
  'PMingLiU', 'MingLiU', 'Microsoft JhengHei', 'Yu Mincho', 'MS Mincho', 'MS Gothic', 'Malgun Gothic', 'Batang', 'Gulim',
  'Mongolian Baiti', 'Noto Naskh Arabic', 'Noto Serif Devanagari', 'Noto Sans Devanagari', 'Segoe UI Historic', 'Segoe UI Symbol',
  'Cambria', 'Cambria Math', 'HoloLens MDL2 Assets', 'Consolas', 'Cordia New', 'Angsana New', 'Browallia New', 'DilleniaUPC', 'EucrosiaUPC', 'IrisUPC', 'JasmineUPC', 'KodchiangUPC', 'LilyUPC',
];
const res = await page.evaluate((fonts) => {
  const out = {};
  for (const f of fonts) {
    // A font name is installed if it renders differently from a guaranteed-missing fallback when combined with monospace?
    // document.fonts.check is the most reliable exposed signal.
    out[f] = document.fonts.check(`700 24px "${f}"`);
  }
  // Also measure a few scripts with candidate stacks to see if Chrome resolves them.
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const samples = {
    devanagari: ['मैं तुमसे प्यार करता हूँ', ['Nirmala UI', 'Mangal', 'sans-serif']],
    bengali: ['আমি তোমাকে ভালোবাসি', ['Nirmala UI', 'Vrinda', 'sans-serif']],
    gurmukhi: ['ਮੈਂ ਤੁਹਾਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ', ['Nirmala UI', 'Raavi', 'sans-serif']],
    gujarati: ['હું તને પ્રેમ કરું છું', ['Nirmala UI', 'Shruti', 'sans-serif']],
    oriya: ['ମୁଁ ତୁମକୁ ଭଲ ପାଏ', ['Nirmala UI', 'Kalinga', 'sans-serif']],
    sinhala: ['මම ඔයාට ආදරෙයි', ['Nirmala UI', 'Iskoola Pota', 'sans-serif']],
    tamil: ['நான் உன்னை காதலிக்கிறேன்', ['Nirmala UI', 'Latha', 'sans-serif']],
    telugu: ['నేను నిన్ను ప్రేమిస్తున్నాను', ['Nirmala UI', 'Gautami', 'sans-serif']],
    kannada: ['ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ', ['Nirmala UI', 'Tunga', 'sans-serif']],
    malayalam: ['ഞാൻ നിന്നെ സ്നേഹിക്കുന്നു', ['Nirmala UI', 'Kartika', 'sans-serif']],
    thai: ['ฉันรักเธอ', ['Leelawadee UI', 'Tahoma', 'sans-serif']],
    lao: ['ຂ້ອຍຮັກເຈົ້າ', ['Leelawadee UI', 'DokChampa', 'sans-serif']],
    khmer: ['ខ្ញុំស្រឡាញ់អ្នក', ['Khmer UI', 'Leelawadee UI', 'sans-serif']],
    myanmar: ['ငါ မင်းကို ချစ်တယ်', ['Myanmar Text', 'sans-serif']],
    tibetan: ['ང་ཁྱེད་ལ་དགའ་པོ་ཡོད།', ['Microsoft Himalaya', 'sans-serif']],
    ethiopic: ['እወድሃለሁ', ['Nyala', 'Ebrima', 'sans-serif']],
    georgian: ['მე შენ მიყვარხარ', ['Sylfaen', 'Segoe UI', 'sans-serif']],
    armenian: ['ԵՍ ՔԵԶ ՍԻՐՈՒՄ ԵՄ', ['Sylfaen', 'Segoe UI', 'sans-serif']],
    cherokee: ['ᏥᎨᏳᎢ', ['Gadugi', 'sans-serif']],
    arabic: ['أحبك', ['Segoe UI', 'Traditional Arabic', 'sans-serif']],
    persian: ['دوستت دارم', ['Segoe UI', 'Tahoma', 'sans-serif']],
    urdu: ['مجھے تم سے محبت ہے', ['Segoe UI', 'Tahoma', 'sans-serif']],
    pashto: ['زه تا سره مینه لرم', ['Segoe UI', 'Tahoma', 'sans-serif']],
    hebrew: ['אני אוהב אותך', ['Segoe UI', 'Times New Roman', 'sans-serif']],
    greek: ["Σ' ΑΓΑΠΩ", ['Palatino Linotype', 'Times New Roman', 'serif']],
    ancientgreek: ['ΦΙΛΩ ΣΕ', ['Palatino Linotype', 'Times New Roman', 'serif']],
  };
  const widths = {};
  for (const [key, [text, stack]] of Object.entries(samples)) {
    ctx.font = `700 100px ${stack.map((s) => `"${s}"`).join(', ')}`;
    widths[key] = Math.round(ctx.measureText(text).width);
  }
  return { out, widths };
}, fonts);
const installed = Object.entries(res.out).filter(([, v]) => v).map(([k]) => k);
const missing = Object.entries(res.out).filter(([, v]) => !v).map(([k]) => k);
console.log('INSTALLED:', installed.join(', '));
console.log('MISSING:', missing.join(', '));
console.log('WIDTHS:', JSON.stringify(res.widths));
await browser.close();
