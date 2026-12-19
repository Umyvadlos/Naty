import * as THREE from 'three';
import { LANGUAGES, type ScriptId } from '../data/languages';

/** One single alpha atlas holds every one of the 120 languages. */
export const ATLAS_SIZE = 4096;
export const ATLAS_FONT_PX = 100;

export interface WordSprite {
  languageIndex: number;
  text: string;
  /** Normalised atlas coordinates, measured from the TOP-left (texture v = row). */
  u0: number;
  v0: number;
  uw: number;
  vh: number;
  /** Width and height of the packed cell, in ems of the atlas font. */
  widthEm: number;
  heightEm: number;
  aspect: number;
}

export interface WordAtlas {
  /** Single-channel (alpha) texture sampled by the word shader. */
  texture: THREE.DataTexture;
  sprites: WordSprite[];
  canvas: HTMLCanvasElement;
}

/**
 * Font stacks per writing system. Latin and Cyrillic come from the bundled
 * Cormorant Garamond, Japanese and Korean from bundled Noto Serif faces, and
 * the remaining scripts use the richest locally available serif / UI faces,
 * with generous fallbacks so the atlas paints correctly on every platform.
 */
export const SCRIPT_FONTS: Record<ScriptId, string> = {
  latin: '"Cormorant Garamond", "Times New Roman", Georgia, serif',
  cyrillic: '"Cormorant Garamond", "PT Serif", Georgia, "Times New Roman", serif',
  greek: '"Palatino Linotype", "Times New Roman", Georgia, serif',
  japanese: '"Noto Serif JP", "Yu Mincho", "MS Mincho", serif',
  korean: '"Noto Serif KR", "Batang", "Malgun Gothic", serif',
  hans: '"Noto Serif SC", "SimSun", "NSimSun", "Songti SC", "Microsoft YaHei", serif',
  hant: '"Noto Serif TC", "PMingLiU", "MingLiU", "Songti TC", serif',
  arabic: '"Noto Naskh Arabic", "Traditional Arabic", "Arabic Typesetting", "Segoe UI", "Tahoma", serif',
  hebrew: '"Noto Serif Hebrew", "David", "Times New Roman", "Segoe UI", serif',
  devanagari: '"Noto Serif Devanagari", "Nirmala UI", "Mangal", serif',
  bengali: '"Noto Serif Bengali", "Nirmala UI", "Vrinda", sans-serif',
  gurmukhi: '"Noto Serif Gurmukhi", "Nirmala UI", "Raavi", sans-serif',
  gujarati: '"Noto Serif Gujarati", "Nirmala UI", "Shruti", sans-serif',
  oriya: '"Noto Serif Oriya", "Nirmala UI", "Kalinga", sans-serif',
  sinhala: '"Noto Serif Sinhala", "Nirmala UI", "Iskoola Pota", sans-serif',
  tamil: '"Noto Serif Tamil", "Nirmala UI", "Latha", sans-serif',
  telugu: '"Noto Serif Telugu", "Nirmala UI", "Gautami", sans-serif',
  kannada: '"Noto Serif Kannada", "Nirmala UI", "Tunga", sans-serif',
  malayalam: '"Noto Serif Malayalam", "Nirmala UI", "Kartika", sans-serif',
  thai: '"Noto Serif Thai", "Leelawadee UI", "Tahoma", serif',
  lao: '"Noto Serif Lao", "Leelawadee UI", "DokChampa", sans-serif',
  khmer: '"Noto Serif Khmer", "Khmer UI", "Leelawadee UI", serif',
  myanmar: '"Noto Serif Myanmar", "Myanmar Text", sans-serif',
  tibetan: '"Noto Serif Tibetan", "Microsoft Himalaya", "Kailasa", serif',
  ethiopic: '"Noto Serif Ethiopic", "Nyala", "Ebrima", serif',
  georgian: '"Noto Serif Georgian", "Sylfaen", "Segoe UI", serif',
  armenian: '"Noto Serif Armenian", "Sylfaen", "Segoe UI", serif',
  cherokee: '"Noto Serif Cherokee", "Gadugi", "Plantagenet Cherokee", serif',
};

const UNSPACED_SCRIPTS = new Set<ScriptId>([
  'greek',
  'japanese',
  'korean',
  'hans',
  'hant',
  'arabic',
  'hebrew',
  'devanagari',
  'bengali',
  'gurmukhi',
  'gujarati',
  'oriya',
  'sinhala',
  'tamil',
  'telugu',
  'kannada',
  'malayalam',
  'thai',
  'lao',
  'khmer',
  'myanmar',
  'tibetan',
  'ethiopic',
  'georgian',
  'armenian',
  'cherokee',
]);

const RTL_SCRIPTS = new Set<ScriptId>(['arabic', 'hebrew']);

function trackingFor(script: ScriptId) {
  if (script === 'latin' || script === 'cyrillic') return ATLAS_FONT_PX * 0.05;
  if (script === 'greek') return ATLAS_FONT_PX * 0.03;
  return ATLAS_FONT_PX * 0.012;
}

function strokeWeightFor(script: ScriptId) {
  const scale = ATLAS_FONT_PX / 144;
  if (script === 'latin' || script === 'cyrillic') return 2.1 * scale;
  if (UNSPACED_SCRIPTS.has(script)) return 1.2 * scale;
  return 1.55 * scale;
}

function setFont(ctx: CanvasRenderingContext2D, script: ScriptId) {
  ctx.font = `700 ${ATLAS_FONT_PX}px ${SCRIPT_FONTS[script]}`;
}

function trackedWidth(ctx: CanvasRenderingContext2D, chars: string[], tracking: number) {
  let width = 0;
  for (let i = 0; i < chars.length; i++) {
    width += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) width += tracking;
  }
  return width;
}

/** Letter-spaced drawing for Latin/Cyrillic, letting the shaper handle the rest. */
function drawPhrase(
  ctx: CanvasRenderingContext2D,
  text: string,
  script: ScriptId,
  x: number,
  y: number,
  cellX: number,
  cellW: number,
  rawWidth: number,
) {
  const tracking = trackingFor(script);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = strokeWeightFor(script);
  ctx.lineJoin = 'round';

  if (!UNSPACED_SCRIPTS.has(script)) {
    const chars = Array.from(text);
    let cursor = x;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      ctx.fillText(ch, cursor, y);
      ctx.strokeText(ch, cursor, y);
      cursor += ctx.measureText(ch).width + tracking;
    }
    return;
  }

  // Whole-string drawing preserves cursive joining (Arabic, Urdu, Persian),
  // conjuncts and vowel signs (Indic scripts, Thai, Khmer…) and RTL order.
  const rtl = RTL_SCRIPTS.has(script);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = rtl ? 'right' : 'left';
  const originX = rtl ? cellX + (cellW - rawWidth) * 0.5 : x;
  ctx.fillText(text, originX, y);
  ctx.strokeText(text, originX, y);
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
}

/**
 * Paints every language into one high-resolution alpha canvas. Each language
 * gets a single cell (one "I love you" per tongue), and all ~3,500 inscriptions
 * on the flower sample this one texture in a single instanced draw call.
 */
export async function buildWordAtlas(): Promise<WordAtlas> {
  const latinSample = LANGUAGES.filter((l) => l.script === 'latin')
    .map((l) => l.text)
    .join(' ');
  const cyrillicSample = LANGUAGES.filter((l) => l.script === 'cyrillic')
    .map((l) => l.text)
    .join(' ');
  const japaneseSample = LANGUAGES.find((l) => l.script === 'japanese')!.text;
  const koreanSample = LANGUAGES.find((l) => l.script === 'korean')!.text;

  const loadFaces = () =>
    Promise.allSettled([
      document.fonts.load(`700 ${ATLAS_FONT_PX}px "Cormorant Garamond"`, `${latinSample} ${cyrillicSample}`),
      document.fonts.load(`700 ${ATLAS_FONT_PX}px "Noto Serif JP"`, japaneseSample),
      document.fonts.load(`700 ${ATLAS_FONT_PX}px "Noto Serif KR"`, koreanSample),
      document.fonts.ready,
    ]);
  await loadFaces();
  await loadFaces();

  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d', { alpha: true })!;
  ctx.clearRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.miterLimit = 2;

  const padX = 12;
  const padY = 10;
  const rowGap = 6;
  const sprites: WordSprite[] = [];

  let cursorX = 6;
  let cursorY = 6;
  let rowHeight = 0;

  for (let languageIndex = 0; languageIndex < LANGUAGES.length; languageIndex++) {
    const language = LANGUAGES[languageIndex];
    const script = language.script;
    setFont(ctx, script);
    const chars = Array.from(language.text);
    const tracking = trackingFor(script);
    const shaped = UNSPACED_SCRIPTS.has(script);
    const rawWidth = shaped
      ? ctx.measureText(language.text).width
      : tracking > 0
        ? trackedWidth(ctx, chars, tracking)
        : ctx.measureText(language.text).width;
    const metrics = ctx.measureText(language.text);
    const ascent = Math.max(1, Math.ceil(metrics.actualBoundingBoxAscent || ATLAS_FONT_PX * 0.74));
    const descent = Math.max(1, Math.ceil(metrics.actualBoundingBoxDescent || ATLAS_FONT_PX * 0.2));
    const cellW = Math.ceil(rawWidth) + padX * 2;
    const cellH = ascent + descent + padY * 2;

    if (cursorX + cellW > ATLAS_SIZE - 6) {
      cursorX = 6;
      cursorY += rowHeight + rowGap;
      rowHeight = 0;
    }
    if (cursorY + cellH > ATLAS_SIZE - 6) {
      throw new Error('Word atlas overflowed — increase ATLAS_SIZE or reduce ATLAS_FONT_PX.');
    }

    // Baseline sits below the tallest accent in the phrase.
    const baselineY = cursorY + padY + ascent;
    drawPhrase(
      ctx,
      language.text,
      script,
      cursorX + padX,
      baselineY,
      cursorX,
      cellW,
      rawWidth,
    );

    sprites.push({
      languageIndex,
      text: language.text,
      u0: cursorX / ATLAS_SIZE,
      v0: cursorY / ATLAS_SIZE,
      uw: cellW / ATLAS_SIZE,
      vh: cellH / ATLAS_SIZE,
      widthEm: cellW / ATLAS_FONT_PX,
      heightEm: cellH / ATLAS_FONT_PX,
      aspect: cellW / cellH,
    });

    cursorX += cellW + rowGap;
    rowHeight = Math.max(rowHeight, cellH);
  }

  // Move the alpha channel into a single-channel GPU texture: 16 MB instead of 64 MB.
  const pixels = ctx.getImageData(0, 0, ATLAS_SIZE, ATLAS_SIZE).data;
  const alpha = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE);
  for (let i = 0, j = 3; i < alpha.length; i++, j += 4) alpha[i] = pixels[j];

  const texture = new THREE.DataTexture(alpha, ATLAS_SIZE, ATLAS_SIZE, THREE.RedFormat, THREE.UnsignedByteType);
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  return { texture, sprites, canvas };
}
