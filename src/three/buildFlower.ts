import * as THREE from 'three';
import {
  buildLanguageBag,
  CZECH_INDEX,
  CZECH_SHARE,
  LANGUAGES,
  mulberry32,
  pickOtherLanguage,
} from '../data/languages';
import type { WordAtlas, WordSprite } from './atlas';
import { PetalSurface, smoothstep, type PetalLayout, type PetalSpec, type SurfaceFrame } from './petals';
import {
  buildPetalSpecs,
  getSpecies,
  type LeafSpec,
  type SpeciesId,
  type SpeciesProfile,
  type WordStyle,
} from './species';

/** World size of one em of the atlas typeface on the petals. */
export const GLYPH = 0.0365;

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const linear = (hexes: string[]) => hexes.map((c) => new THREE.Color(c).toArray());

const PALETTE = {
  // Stems — greens shared by every flower.
  stem: linear(['#5fb46c', '#6ec47a', '#54a563', '#7fd089']),
  stemBright: linear(['#a7e59c', '#bdf0ae', '#93dc8f']),
  // The pot — warm terracotta browns.
  pot: linear(['#b87b52', '#a86a45', '#c88f60', '#9d603d', '#c99566', '#b27a52']),
  potBright: linear(['#e0ab79', '#e9b888', '#d59c69', '#efc196']),
  potRim: linear(['#dfa873', '#e8b684', '#d39460', '#edc294']),
  potRimBright: linear(['#f7cb9c', '#fbd6ab', '#f1c190']),
  soil: linear(['#8a5a3c', '#996745', '#7a4f34', '#a4734e']),
  soilBright: linear(['#c08a5c', '#cf9a6b', '#b37c50']),
};

/** [base, span] glow pair: base + rng() * span. */
const glowSpan = (pair: [number, number], rng: () => number) => pair[0] + rng() * pair[1];
/** [min, max] glow pair. */
const glowRange = (pair: [number, number], rng: () => number) => pair[0] + rng() * (pair[1] - pair[0]);
const pickColor = (colors: number[][], rng: () => number) =>
  colors[Math.min(colors.length - 1, Math.floor(rng() * colors.length))];

interface BuiltWord {
  center: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  normal: THREE.Vector3;
  width: number;
  height: number;
  sprite: WordSprite;
  color: number[];
  glow: number;
  shimmerSpeed: number;
  phase: number;
  canDetach: boolean;
  petalId?: string;
}

interface PlacementOptions {
  hero?: boolean;
  forceLanguage?: number;
  scaleMultiplier?: number;
  color?: number[];
  glow?: number;
  allowHero?: boolean;
}

export interface PetalCount {
  id: string;
  kind: 'outer' | 'inner';
  layout: PetalLayout;
  words: number;
}

export interface FlowerStats {
  totalWords: number;
  flowerWords: number;
  stemWords: number;
  /** Words woven into the brown flowerpot (walls, rim, foot and soil). */
  planterWords: number;
  /** Words woven into the green leaves. */
  leafWords: number;
  czechWords: number;
  czechShare: number;
  detachers: number;
  languageCounts: number[];
  flowerCount: number;
  petalCounts: PetalCount[];
}

/** One flower's instanced geometry pair. */
export interface FlowerRun {
  flowerGeometry: THREE.InstancedBufferGeometry;
  stemGeometry: THREE.InstancedBufferGeometry;
  detachers: number;
}

export interface BouquetBuild {
  flowers: FlowerRun[];
  /** Pot + leaves, authored hub-relative to the main bloom (no tilt / spin). */
  arrangementGeometry: THREE.InstancedBufferGeometry;
  stats: FlowerStats;
}

const BLOOM_SEEDS = [
  { petal: 0x51f15e, heart: 0x0b10f10, stem: 0x57e9a1 },
  { petal: 0x7a31c9, heart: 0x2c47d11, stem: 0x68fba2 },
  { petal: 0x1d8e4b, heart: 0x4e9ab02, stem: 0x79ac13 },
] as const;

/** One shuffled language bag shared by the whole bouquet. */
class LanguageStream {
  private readonly bag: number[];
  private cursor = 0;

  constructor(total: number, seed: number) {
    this.bag = buildLanguageBag(total, mulberry32(seed));
  }

  next(rng: () => number): number {
    if (this.cursor < this.bag.length) return this.bag[this.cursor++];
    return rng() < CZECH_SHARE ? CZECH_INDEX : pickOtherLanguage(rng);
  }
}

class FlowerBuilder {
  readonly atlas: WordAtlas;
  readonly profile: SpeciesProfile;
  readonly flowerWords: BuiltWord[] = [];
  readonly stemWords: BuiltWord[] = [];
  readonly petalCounts: PetalCount[] = [];
  private readonly stream: LanguageStream;
  private readonly seeds: { petal: number; heart: number; stem: number };

  constructor(
    atlas: WordAtlas,
    stream: LanguageStream,
    seeds: { petal: number; heart: number; stem: number },
    profile: SpeciesProfile,
  ) {
    this.atlas = atlas;
    this.profile = profile;
    this.stream = stream;
    this.seeds = seeds;
  }

  /** Next language for a petal word, drawn from the pre-balanced bag. */
  private nextLanguage(rng: () => number): number {
    return this.stream.next(rng);
  }

  /** Builds a single inscription with colour, glow and type size. */
  makeWord(rng: () => number, s: number, options: PlacementOptions = {}): BuiltWord {
    const hero = options.hero ?? false;
    // Hero words are larger, not exclusively Czech — every tongue gets its turn
    // to stand out, drawn from the same balanced bag as the rest.
    const languageIndex = options.forceLanguage ?? this.nextLanguage(rng);
    const sprite = this.atlas.sprites[languageIndex];
    const scale = hero ? 1.27 + rng() * 0.27 : 1.0;
    const em = GLYPH * (options.scaleMultiplier ?? 1) * scale;
    const width = sprite.widthEm * em;
    const height = sprite.heightEm * em;

    let color: number[];
    let glow: number;

    if (options.color) {
      color = options.color;
      glow = options.glow ?? 1.0;
    } else {
      const tone = this.profile.tone;
      if (languageIndex === CZECH_INDEX) {
        // MILUJI TĚ is always the brightest inscription on the flower.
        color = pickColor(tone.bright, rng);
        glow = glowSpan(tone.brightGlow, rng) + (hero ? tone.brightHeroBoost : 0);
      } else {
        const accentWeight = tone.accentChance(s);
        const deepWeight = tone.deep.length ? tone.deepChance(s) : 0;
        const secondaryWeight = tone.secondaryChance(s);
        const roll = rng();
        if (roll < accentWeight) {
          color = pickColor(tone.accent, rng);
          glow = glowSpan(tone.accentGlow, rng);
        } else if (roll < accentWeight + deepWeight) {
          color = pickColor(tone.deep, rng);
          glow = glowSpan(tone.deepGlow, rng);
        } else if (roll < accentWeight + deepWeight + secondaryWeight) {
          color = pickColor(tone.secondary, rng);
          glow = glowSpan(tone.secondaryGlow, rng);
        } else {
          color = pickColor(tone.main, rng);
          glow = glowSpan(tone.mainGlow, rng);
        }
      }
    }

    return {
      center: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      width,
      height,
      sprite,
      color,
      glow,
      shimmerSpeed: 1.0 + rng() * 2.1,
      phase: rng(),
      canDetach: false,
    };
  }

  private pushPetal(
    frame: SurfaceFrame,
    word: BuiltWord,
    petalId: string,
    rng: () => number,
    detachChance: number,
    sValue: number,
  ) {
    word.center.copy(frame.position);
    word.right.copy(frame.right);
    word.up.copy(frame.up);
    word.normal.copy(frame.normal);
    word.petalId = petalId;
    word.canDetach = sValue > 0.34 && detachChance > 0 && rng() < detachChance;
    this.flowerWords.push(word);
    const counter = this.petalCounts.find((p) => p.id === petalId);
    if (counter) counter.words++;
  }

  private pushCenter(
    position: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    word: BuiltWord,
    normal?: THREE.Vector3,
  ) {
    word.center.copy(position);
    word.right.copy(right).normalize();
    word.up.copy(up).addScaledVector(word.right, -up.dot(word.right)).normalize();
    if (normal) word.normal.copy(normal).normalize();
    else word.normal.crossVectors(word.right, word.up).normalize();
    word.canDetach = false;
    this.flowerWords.push(word);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Petals
  // ──────────────────────────────────────────────────────────────────────────

  buildPetalSpecs(rng: () => number): PetalSpec[] {
    return buildPetalSpecs(this.profile.id, rng);
  }

  layoutVeinPetal(surface: PetalSurface, rng: () => number) {
    const G = GLYPH;
    const spec = surface.spec;
    const maxHW = spec.width * 0.98;
    const qMax = 0.9 * maxHW;
    const targetGap = G * 0.9;
    const nLines = Math.max(5, Math.floor((2 * qMax) / targetGap) + 1);
    const gap = (2 * qMax) / (nLines - 1);

    for (let k = 0; k < nLines; k++) {
      const q = -qMax + k * gap;
      const absQ = Math.abs(q);

      // Find the stretch of the petal where this vein has room for a word.
      let sMin = 1;
      let sMax = 0;
      for (let j = 2; j <= 198; j++) {
        const s = j / 200;
        const hw = surface.halfWidth(s);
        if (hw < 0.045) continue;
        if (absQ + G * 0.6 <= hw * 0.905) {
          if (j === 2 || sMax === 0) sMin = Math.min(sMin, s);
          sMax = s;
        }
      }
      if (sMax - sMin < 0.14) continue;

      // Symmetric columns are staggered slightly so the surface feels hand-set.
      const staggerBase = spec.stagger ?? (spec.kind === 'inner' ? 1 : 0);
      let arc = surface.arcLengthAtS(sMin) + G * 0.22 + ((k + staggerBase) % 2) * G * 0.22 + rng() * G * 0.1;
      const arcMax = surface.arcLengthAtS(sMax) - G * 0.1;
      let guard = 0;

      while (arc < arcMax && guard++ < 80) {
        const sGuess = surface.sAtArc(arc);
        const wantHero = rng() < 0.062;
        let word = this.makeWord(rng, sGuess, { hero: wantHero && sGuess > 0.16 && sGuess < 0.9 });
        if (arc + word.width > arcMax) {
          // Hero words are larger; let the column finish with a regular word instead.
          const retry = this.makeWord(rng, sGuess, { hero: false });
          if (arc + retry.width > arcMax) break;
          word = retry;
        }

        const centerArc = arc + word.width * 0.5;
        const s = surface.sAtArc(centerArc);
        const hw = surface.halfWidth(s);
        if (absQ + word.height * 0.5 > hw * 0.905) break;

        const frame = surface.veinFrameAt(s, q);
        this.pushPetal(frame, word, spec.id, rng, 0.05, s);
        arc += word.width + G * 0.25;
      }
    }
  }

  layoutRowPetal(surface: PetalSurface, rng: () => number) {
    const G = GLYPH;
    const spec = surface.spec;
    const rowStep = G * 0.98;
    const arcEnd = surface.arcLength - G * 0.1;
    let arc = G * 0.22;

    while (arc < arcEnd) {
      const s = surface.sAtArc(arc);
      const hw = surface.halfWidth(s);
      const usable = 2 * hw * 0.9;
      if (usable > G * 2.9) {
        const picked: BuiltWord[] = [];
        let total = 0;
        let heroUsed = false;
        let guard = 0;
        while (guard++ < 28) {
          const wantHero = !heroUsed && rng() < 0.075;
          let word = this.makeWord(rng, s, { hero: wantHero });
          if (total + (picked.length ? G * 0.24 : 0) + word.width > usable) {
            if (wantHero) {
              word = this.makeWord(rng, s, { hero: false });
              if (total + (picked.length ? G * 0.24 : 0) + word.width > usable) break;
            } else {
              break;
            }
          }
          if (word.sprite.languageIndex === CZECH_INDEX && word.width > G * 6 && picked.length > 0 && total + word.width > usable * 0.78 && rng() < 0.6) {
            // A long Czech phrase would crowd the row; try a shorter neighbour.
            continue;
          }
          if (total + (picked.length ? G * 0.24 : 0) + word.width > usable) break;
          picked.push(word);
          if (wantHero) heroUsed = true;
          total += (picked.length > 1 ? G * 0.24 : 0) + word.width;
        }

        if (picked.length > 0) {
          const extra = Math.max(0, usable - total);
          const gapAdd = picked.length > 1 ? Math.min(extra / (picked.length - 1), G * 0.45) : 0;
          const used = total + gapAdd * (picked.length - 1);
          let x = -used * 0.5;

          for (const word of picked) {
            const centerLat = x + word.width * 0.5;
            x += word.width + G * 0.24 + gapAdd;
            const u = Math.max(-0.93, Math.min(0.93, centerLat / Math.max(hw, 0.02)));
            const frame = surface.frameAt(s, u, 'rows');
            this.pushPetal(frame, word, spec.id, rng, 0.05, s);
          }
        }
      }
      arc += rowStep;
    }
  }

  buildPetals() {
    const rng = mulberry32(this.seeds.petal);
    const specs = this.buildPetalSpecs(rng);
    for (const spec of specs) {
      this.petalCounts.push({ id: spec.id, kind: spec.kind, layout: spec.layout, words: 0 });
      const surface = new PetalSurface(spec);
      if (spec.layout === 'veins') this.layoutVeinPetal(surface, rng);
      else this.layoutRowPetal(surface, rng);
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Heart of the lily: word-woven hub, stamens, anthers and pistil
  // ──────────────────────────────────────────────────────────────────────────

  private centerWord(
    rng: () => number,
    opts: {
      czechChance: number;
      scale: number;
      colors: number[] | number[][];
      glowMin: number;
      glowMax: number;
    },
  ): BuiltWord {
    const languageIndex = rng() < opts.czechChance ? CZECH_INDEX : pickOtherLanguage(rng);
    const single = typeof opts.colors[0] === 'number';
    const color = single
      ? (opts.colors as number[])
      : (opts.colors as number[][])[Math.floor(rng() * opts.colors.length)];
    const word = this.makeWord(rng, 0.4, {
      forceLanguage: languageIndex,
      scaleMultiplier: opts.scale,
      color,
      glow: opts.glowMin + rng() * (opts.glowMax - opts.glowMin),
    });
    return word;
  }

  private addHub(rng: () => number) {
    const hub = this.profile.hub;
    const rings = [
      { count: 9, y: 0.005, radius: 0.085, em: 0.45, offset: 0.2 },
      { count: 13, y: 0.062, radius: 0.155, em: 0.47, offset: 0.47 },
      { count: 15, y: 0.128, radius: 0.195, em: 0.47, offset: 0.1 },
      { count: 12, y: 0.195, radius: 0.16, em: 0.45, offset: 0.63 },
      { count: 8, y: 0.255, radius: 0.1, em: 0.43, offset: 0.35 },
    ];
    for (const ring of rings) {
      for (let j = 0; j < ring.count; j++) {
        const phi = ring.offset + (j / ring.count) * TAU + (rng() - 0.5) * 0.07;
        const r = (ring.radius + (rng() - 0.5) * 0.018) * hub.radiusScale;
        const position = new THREE.Vector3(
          Math.sin(phi) * r,
          hub.baseY + ring.y * hub.radiusScale + (rng() - 0.5) * 0.02,
          Math.cos(phi) * r,
        );
        const right = new THREE.Vector3(Math.cos(phi), 0, -Math.sin(phi));
        const up =
          hub.orientation === 'facing'
            ? new THREE.Vector3(-Math.sin(phi), 0, -Math.cos(phi))
            : UP.clone();
        const colors = rng() < hub.primaryChance ? hub.primary : hub.secondary;
        const word = this.centerWord(rng, {
          czechChance: CZECH_SHARE,
          scale: ring.em * hub.wordScale * (0.94 + rng() * 0.14),
          colors,
          glowMin: hub.glow[0],
          glowMax: hub.glow[1],
        });
        this.pushCenter(position, right, up, word);
      }
    }

    // A tiny glowing knot at the very centre closes the hub.
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * TAU + rng() * 0.3;
      const knotR = 0.035 * hub.radiusScale;
      const position = new THREE.Vector3(
        Math.sin(angle) * knotR,
        hub.baseY + (0.05 + rng() * 0.08) * hub.radiusScale,
        Math.cos(angle) * knotR,
      );
      const right =
        hub.orientation === 'facing'
          ? new THREE.Vector3(Math.cos(angle), 0.25 * Math.sin(angle * 2.0), -Math.sin(angle))
          : new THREE.Vector3(Math.cos(angle), 0.25 * Math.sin(angle * 2.0), -Math.sin(angle));
      const up =
        hub.orientation === 'facing'
          ? new THREE.Vector3(-Math.sin(angle), 0.15 * Math.cos(angle), -Math.cos(angle))
          : new THREE.Vector3(0.1 * Math.sin(angle), 1, 0.15 * Math.cos(angle));
      const word = this.centerWord(rng, {
        czechChance: CZECH_SHARE,
        scale: (0.42 + rng() * 0.08) * hub.wordScale,
        colors: hub.knot,
        glowMin: hub.knotGlow[0],
        glowMax: hub.knotGlow[1],
      });
      this.pushCenter(position, right, up, word);
    }
  }

  private addStamens(rng: () => number) {
    const cfg = this.profile.stamens;
    if (!cfg) return;
    const G = GLYPH;

    cfg.azimuths.forEach((azimuth, index) => {
      const axisR = new THREE.Vector3(Math.sin(azimuth), 0, Math.cos(azimuth));
      const axisS = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
      const length = cfg.lengths[index] ?? cfg.lengths[0];
      const spread = cfg.spreads[index] ?? cfg.spreads[0];
      const sway = cfg.sways[index] ?? 0;

      const curvePoint = (t: number) => {
        const radial =
          cfg.startR +
          spread * Math.pow(t, cfg.radialPower) +
          0.025 * Math.sin(Math.PI * t) +
          cfg.curl * 0.38 * Math.pow(t, 2.1);
        const y =
          cfg.startY +
          length * t -
          (0.055 + cfg.curl * 1.15 * smoothstep(0.52, 1, t)) * t * t;
        const lateral = sway * Math.sin(Math.PI * t) * t + cfg.swirl * Math.sin(t * Math.PI * 1.6) * t;
        return new THREE.Vector3(
          axisR.x * radial + axisS.x * lateral,
          y,
          axisR.z * radial + axisS.z * lateral,
        );
      };

      const { samples, cumulative, total } = sampleCurve(curvePoint, 140);
      const tangentAtArc = (arc: number) => {
        const a = pointAtArc(samples, cumulative, Math.max(0, arc - 0.008));
        const b = pointAtArc(samples, cumulative, Math.min(total, arc + 0.008));
        return b.clone().sub(a).normalize();
      };

      // Filament: a delicate ribbon of tiny love notes climbing to the anther.
      let arc = total * 0.075;
      const arcLimit = total * 0.875;
      let guard = 0;
      while (arc < arcLimit && guard++ < 24) {
        const colors =
          rng() < cfg.palettePick
            ? pickColor(cfg.palette.bright, rng)
            : rng() < 0.5
              ? pickColor(cfg.palette.warm, rng)
              : pickColor(cfg.palette.soft, rng);
        const word = this.centerWord(rng, {
          czechChance: CZECH_SHARE,
          scale: cfg.wordScale[0] + rng() * cfg.wordScale[1],
          colors,
          glowMin: cfg.filamentGlow[0],
          glowMax: cfg.filamentGlow[0] + cfg.filamentGlow[1],
        });
        if (arc + word.width > total * 0.905) break;
        const centerArc = arc + word.width * 0.5;
        const position = pointAtArc(samples, cumulative, centerArc);
        const tangent = tangentAtArc(centerArc);
        this.pushCenter(position, tangent, axisS, word);
        arc += word.width + G * 0.18;
      }

      // Anther: a bright pollen sac woven from a little cluster of golden words.
      const tipArc = total * 0.965;
      const tip = pointAtArc(samples, cumulative, tipArc);
      const tangent = tangentAtArc(tipArc);
      const antherUp = axisS.clone().addScaledVector(tangent, -axisS.dot(tangent)).normalize();
      const size = cfg.antherSize;
      for (const row of cfg.antherRows) {
        for (const longOffset of row.longs) {
          const word = this.centerWord(rng, {
            czechChance: CZECH_SHARE,
            scale: cfg.antherScale[0] + rng() * cfg.antherScale[1],
            colors: pickColor(cfg.antherColors, rng),
            glowMin: cfg.antherGlow[0],
            glowMax: cfg.antherGlow[0] + cfg.antherGlow[1],
          });
          const jitter = (rng() - 0.5) * 0.012;
          const position = tip
            .clone()
            .addScaledVector(tangent, (longOffset + 0.025 + jitter) * size)
            .addScaledVector(antherUp, (row.side + (rng() - 0.5) * 0.008) * size);
          position.addScaledVector(axisR, 0.012 * size * Math.sin(longOffset * 30));
          this.pushCenter(position, tangent, antherUp, word);
        }
      }
    });
  }

  private addPistil(rng: () => number) {
    const cfg = this.profile.pistil;
    if (!cfg) return;
    const G = GLYPH;
    const curvePoint = (t: number) => {
      const y = 0.12 + cfg.length * t;
      return new THREE.Vector3(0.035 * Math.sin(t * 2.8 + 0.4) * t + 0.02 * t, y + 0.02 * Math.sin(t * 3.1), 0.055 * Math.sin(t * 2.2) * t);
    };
    const { samples, cumulative, total } = sampleCurve(curvePoint, 120);
    const tangentAtArc = (arc: number) => {
      const a = pointAtArc(samples, cumulative, Math.max(0, arc - 0.008));
      const b = pointAtArc(samples, cumulative, Math.min(total, arc + 0.008));
      return b.clone().sub(a).normalize();
    };

    let arc = total * 0.07;
    const arcLimit = total * 0.91;
    const side = new THREE.Vector3(1, 0, 0);
    let guard = 0;
    while (arc < arcLimit && guard++ < 30) {
      const colors = rng() < cfg.brightPick ? pickColor(cfg.palette.bright, rng) : pickColor(cfg.palette.soft, rng);
      const word = this.centerWord(rng, {
        czechChance: CZECH_SHARE,
        scale: cfg.wordScale[0] + rng() * cfg.wordScale[1],
        colors,
        glowMin: cfg.filamentGlow[0],
        glowMax: cfg.filamentGlow[0] + cfg.filamentGlow[1],
      });
      if (arc + word.width > total * 0.93) break;
      const centerArc = arc + word.width * 0.5;
      const position = pointAtArc(samples, cumulative, centerArc);
      const tangent = tangentAtArc(centerArc);
      this.pushCenter(position, tangent, side, word);
      arc += word.width + G * 0.16;
    }

    // Three-lobed stigma: little rose-coloured words opening like a crown.
    const tip = pointAtArc(samples, cumulative, total * 0.975);
    const lobeK = cfg.lobeScale[0] / 0.42;
    const lobes = [
      { x: -0.06, y: 0.02, z: 0.01, right: new THREE.Vector3(0.93, -0.36, 0.05) },
      { x: 0.06, y: 0.02, z: 0.035, right: new THREE.Vector3(0.95, 0.3, 0.02) },
      { x: 0.0, y: 0.075, z: 0.04, right: new THREE.Vector3(1, 0, 0) },
    ];
    for (const lobe of lobes) {
      for (let j = 0; j < 3; j++) {
        const colors = rng() < cfg.lobeBrightPick ? pickColor(cfg.lobePalette.bright, rng) : pickColor(cfg.lobePalette.soft, rng);
        const word = this.centerWord(rng, {
          czechChance: CZECH_SHARE,
          scale: cfg.lobeScale[0] + rng() * cfg.lobeScale[1],
          colors,
          glowMin: cfg.lobeGlow[0],
          glowMax: cfg.lobeGlow[0] + cfg.lobeGlow[1],
        });
        const offset = new THREE.Vector3(
          (lobe.x + (j - 1) * 0.016) * lobeK,
          (lobe.y + (j - 1) * 0.026) * lobeK,
          (lobe.z + (j - 1) * 0.012) * lobeK,
        );
        const up = new THREE.Vector3(0.1 * (j - 1), 1, 0.25);
        this.pushCenter(tip.clone().add(offset), lobe.right, up, word);
      }
    }
  }

  buildHeart() {
    const rng = mulberry32(this.seeds.heart);
    this.addHub(rng);
    this.addStamens(rng);
    this.addPistil(rng);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // Slender stem beneath the bloom (hub-relative, world aligned)
  // ──────────────────────────────────────────────────────────────────────────

  buildStem() {
    const rng = mulberry32(this.seeds.stem);
    const G = GLYPH;
    const p0 = new THREE.Vector3(0.0, -0.02, 0.0);
    const p1 = new THREE.Vector3(0.24, -0.54, -0.2);
    const p2 = new THREE.Vector3(-0.3, -1.12, -0.3);
    const p3 = new THREE.Vector3(0.06, -1.74, -0.16);
    const curvePoint = (t: number) => {
      const inv = 1 - t;
      return new THREE.Vector3()
        .addScaledVector(p0, inv * inv * inv)
        .addScaledVector(p1, 3 * inv * inv * t)
        .addScaledVector(p2, 3 * inv * t * t)
        .addScaledVector(p3, t * t * t);
    };
    const { samples, cumulative, total } = sampleCurve(curvePoint, 120);
    const tangentAtArc = (arc: number) => {
      const a = pointAtArc(samples, cumulative, Math.max(0, arc - 0.008));
      const b = pointAtArc(samples, cumulative, Math.min(total, arc + 0.008));
      return b.clone().sub(a).normalize();
    };
    const viewDir = new THREE.Vector3(0, 0, 1);

    // Each stem is a green ribbon of words that runs down into the pot.
    let arc = total * 0.035;
    const arcLimit = total - G * 0.25;
    let guard = 0;
    while (arc < arcLimit && guard++ < 30) {
      const hero = rng() < 0.14;
      const languageIndex = rng() < CZECH_SHARE ? CZECH_INDEX : pickOtherLanguage(rng);
      const sprite = this.atlas.sprites[languageIndex];
      const em = G * (0.96 + rng() * 0.15) * (hero ? 1.24 : 1);
      const czech = languageIndex === CZECH_INDEX;
      const stemPalette = czech || hero ? PALETTE.stemBright : PALETTE.stem;
      const word = this.makeWord(rng, 0.5, {
        forceLanguage: languageIndex,
        hero: false,
        color: stemPalette[Math.floor(rng() * stemPalette.length)],
        glow: czech || hero ? 1.42 + rng() * 0.28 : 1.16 + rng() * 0.22,
      });
      word.width = sprite.widthEm * em;
      word.height = sprite.heightEm * em;
      if (arc + word.width > arcLimit) break;
      const centerArc = arc + word.width * 0.5;
      const position = pointAtArc(samples, cumulative, centerArc);
      const tangent = tangentAtArc(centerArc);
      const up = viewDir.clone().cross(tangent).normalize();
      word.center.copy(position);
      word.right.copy(tangent);
      word.up.copy(up);
      word.normal.copy(viewDir);
      word.canDetach = false;
      this.stemWords.push(word);
      arc += word.width + G * 0.22;
    }
  }
}

// ────────────────────────────────────────────────────────────────────────────
// The pot and its leaves — authored hub-relative to the main bloom
// ────────────────────────────────────────────────────────────────────────────

const POT_CX = 0;
const POT_CZ = -0.3;
const POT = {
  rimY: -1.345,
  rimR: 1.865,
  bodyTopY: -1.54,
  bodyTopR: 1.7,
  bodyBottomY: -2.52,
  bodyBottomR: 1.2,
  footY: -2.585,
  footR: 1.155,
  soilY: -1.325,
};
const POT_SLOPE = (POT.bodyTopR - POT.bodyBottomR) / (POT.bodyTopY - POT.bodyBottomY);

function potBodyRadius(y: number) {
  const t = Math.min(1, Math.max(0, (POT.bodyTopY - y) / (POT.bodyTopY - POT.bodyBottomY)));
  return POT.bodyTopR + (POT.bodyBottomR - POT.bodyTopR) * t;
}

/**
 * A long, arching lily leaf. Like PetalSurface it is parametric, so every
 * inscription can be placed exactly in the curved tangent frame of the blade.
 */
class LeafSurface {
  readonly spec: LeafSpec;
  private readonly arcSamples = 160;
  private readonly centers: THREE.Vector3[] = [];
  private readonly cumulative: number[] = [];
  readonly arcLength: number;
  private readonly axisR = new THREE.Vector3();
  private readonly axisSide = new THREE.Vector3();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  constructor(spec: LeafSpec) {
    this.spec = spec;
    this.axisR.set(Math.sin(spec.azimuth), 0, Math.cos(spec.azimuth));
    this.axisSide.set(Math.cos(spec.azimuth), 0, -Math.sin(spec.azimuth));
    let total = 0;
    for (let i = 0; i <= this.arcSamples; i++) {
      const s = i / this.arcSamples;
      const p = this.point(s, 0, new THREE.Vector3());
      this.centers.push(p);
      if (i > 0) total += p.distanceTo(this.centers[i - 1]);
      this.cumulative.push(total);
    }
    this.arcLength = total;
  }

  /** Lanceolate outline: narrow at the pot, widest around 40 %, pointed tip. */
  halfWidth(s: number): number {
    const ss = Math.min(1, Math.max(0, s));
    const body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(ss, 0.76))), 0.82);
    return this.spec.width * body;
  }

  private centerCoordinates(s: number) {
    const sp = this.spec;
    return {
      rho: cubic(sp.rho0, sp.r1, sp.r2, sp.r3, s),
      y: cubic(sp.y0, sp.h1, sp.h2, sp.h3, s),
    };
  }

  point(s: number, u: number, target = new THREE.Vector3()): THREE.Vector3 {
    const ss = Math.min(1, Math.max(0, s));
    const { rho, y } = this.centerCoordinates(ss);
    const d = 0.004;
    const a = this.centerCoordinates(Math.max(0, ss - d));
    const b = this.centerCoordinates(Math.min(1, ss + d));
    let tr = b.rho - a.rho;
    let ty = b.y - a.y;
    const len = Math.hypot(tr, ty) || 1;
    tr /= len;
    ty /= len;
    // In-plane normal of the blade: outward at the base, up along the arch.
    const nr = ty;
    const ny = -tr;

    const hw = this.halfWidth(ss);
    const env = 0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, ss * 0.96 + 0.02));
    const wave =
      (0.016 * Math.sin(8.5 * ss + 2.3 * u + this.spec.seed * 1.9) + 0.01 * Math.sin(5.3 * ss + 3.1 * u)) *
      smoothstep(0.22, 1, ss) *
      hw;
    const off = (u * u - 0.32) * this.spec.cup * env * hw + wave;
    const along = rho + nr * off;
    const q = u * hw;
    const sweep = this.spec.sweep * Math.sin(Math.PI * ss) * ss * hw;

    target.set(
      POT_CX + this.axisR.x * along + this.axisSide.x * (q + sweep),
      y + ny * off,
      POT_CZ + this.axisR.z * along + this.axisSide.z * (q + sweep),
    );
    return target;
  }

  arcLengthAtS(s: number): number {
    const clamped = Math.min(1, Math.max(0, s));
    const f = clamped * this.arcSamples;
    const lo = Math.floor(f);
    const hi = Math.min(this.arcSamples, lo + 1);
    const t = f - lo;
    return this.cumulative[lo] + (this.cumulative[hi] - this.cumulative[lo]) * t;
  }

  sAtArc(arc: number): number {
    const total = this.arcLength;
    if (arc <= 0) return 0;
    if (arc >= total) return 1;
    let lo = 0;
    let hi = this.arcSamples;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cumulative[mid] <= arc) lo = mid;
      else hi = mid;
    }
    const span = this.cumulative[hi] - this.cumulative[lo] || 1;
    const t = (arc - this.cumulative[lo]) / span;
    return (lo + t) / this.arcSamples;
  }

  frameAt(s: number, u: number, layout: PetalLayout): SurfaceFrame {
    const eps = 0.003;
    const s0 = Math.max(0, s - eps);
    const s1 = Math.min(1, s + eps);
    const u0 = Math.max(-1, u - eps);
    const u1 = Math.min(1, u + eps);

    this.point(s1, u, this.tmpA);
    this.point(s0, u, this.tmpB);
    const ds = this.tmpA.clone().sub(this.tmpB).normalize();

    this.point(s, u1, this.tmpA);
    this.point(s, u0, this.tmpB);
    const du = this.tmpA.clone().sub(this.tmpB).normalize();

    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const normal = new THREE.Vector3();

    if (layout === 'veins') {
      right.copy(ds);
      up.copy(du).addScaledVector(right, -du.dot(right)).normalize();
      normal.crossVectors(right, up).normalize();
    } else {
      right.copy(du);
      up.copy(ds).multiplyScalar(-1).addScaledVector(right, ds.dot(right)).normalize();
      normal.crossVectors(right, up).normalize();
    }

    return { position: this.point(s, u), right, up, normal };
  }

  veinFrameAt(s: number, q: number): SurfaceFrame {
    const clampedS = Math.min(1, Math.max(0, s));
    const hw = Math.max(this.halfWidth(clampedS), 0.02);
    const u = Math.min(0.97, Math.max(-0.97, q / hw));
    const eps = 0.0035;
    const s0 = Math.max(0, clampedS - eps);
    const s1 = Math.min(1, clampedS + eps);
    const u0 = Math.max(-1, Math.min(1, q / Math.max(this.halfWidth(s0), 0.02)));
    const u1 = Math.max(-1, Math.min(1, q / Math.max(this.halfWidth(s1), 0.02)));

    this.point(s1, u1, this.tmpA);
    this.point(s0, u0, this.tmpB);
    const right = this.tmpA.clone().sub(this.tmpB).normalize();

    const base = this.frameAt(clampedS, u, 'veins');
    const up = base.up.clone().addScaledVector(right, -base.up.dot(right)).normalize();
    const normal = new THREE.Vector3().crossVectors(right, up).normalize();

    return { position: base.position, right, up, normal };
  }
}

/** Builds the brown pot, its dark soil and the green leaves out of words. */
class ArrangementBuilder {
  readonly potWords: BuiltWord[] = [];
  readonly leafWords: BuiltWord[] = [];
  private readonly builder: FlowerBuilder;
  private readonly profile: SpeciesProfile;

  constructor(atlas: WordAtlas, stream: LanguageStream, profile: SpeciesProfile) {
    this.profile = profile;
    this.builder = new FlowerBuilder(
      atlas,
      stream,
      { petal: 0xa11a7e, heart: 0xb22b8f, stem: 0xc33ca0 },
      profile,
    );
  }

  build() {
    this.buildPot();
    this.addSoil(mulberry32(0x50115));
    this.buildLeaves();
  }

  private styledWord(
    rng: () => number,
    s: number,
    opts: { hero: boolean; scale: number; style: WordStyle },
  ): BuiltWord {
    const word = this.builder.makeWord(rng, s, {
      hero: opts.hero,
      scaleMultiplier: opts.scale,
      color: opts.style.normal[0],
      glow: opts.style.glow[0],
    });
    const czech = word.sprite.languageIndex === CZECH_INDEX;
    const bright = czech || opts.hero;
    const palette = bright ? opts.style.bright : opts.style.normal;
    word.color = palette[Math.floor(rng() * palette.length)];
    const range = bright ? opts.style.brightGlow : opts.style.glow;
    word.glow = range[0] + rng() * (range[1] - range[0]);
    word.canDetach = false;
    return word;
  }

  /** One ring of words wrapped around the pot at height y. */
  private addPotRing(
    rng: () => number,
    opts: {
      id: string;
      y: number;
      radius: number;
      slope: number;
      scale: number;
      heroChance: number;
      gapFactor: number;
      style: WordStyle;
    },
  ) {
    const G = GLYPH;
    const circumference = TAU * opts.radius;
    const gap = G * opts.gapFactor;
    const picked: BuiltWord[] = [];
    let total = 0;
    let guard = 0;
    while (guard++ < 160) {
      const wantHero = rng() < opts.heroChance;
      let word = this.styledWord(rng, 0.5, { hero: wantHero, scale: opts.scale, style: opts.style });
      let need = (picked.length ? gap : 0) + word.width;
      if (total + need > circumference) {
        if (!wantHero) break;
        word = this.styledWord(rng, 0.5, { hero: false, scale: opts.scale, style: opts.style });
        need = (picked.length ? gap : 0) + word.width;
        if (total + need > circumference) break;
      }
      picked.push(word);
      total += need;
    }
    if (!picked.length) return;

    // Spread whatever is left of the circumference so the ring closes seamlessly.
    const gapAdd = (circumference - total) / picked.length;
    let cursor = rng() * TAU;

    for (const word of picked) {
      const theta = cursor + (word.width * 0.5 + gapAdd * 0.5) / opts.radius;
      const radial = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta));
      const right = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta));
      const up = new THREE.Vector3(radial.x * opts.slope, 1, radial.z * opts.slope).normalize();
      const normal = new THREE.Vector3().crossVectors(right, up).normalize();
      word.center.set(POT_CX + radial.x * opts.radius, opts.y, POT_CZ + radial.z * opts.radius);
      word.right.copy(right);
      word.up.copy(up);
      word.normal.copy(normal);
      word.petalId = opts.id;
      this.potWords.push(word);
      cursor += (word.width + gap + gapAdd) / opts.radius;
    }
  }

  private buildPot() {
    const rng = mulberry32(0x9017a1);

    const bodyStyle: WordStyle = {
      normal: PALETTE.pot,
      bright: PALETTE.potBright,
      glow: [1.22, 1.55],
      brightGlow: [1.5, 1.84],
    };

    // A bright, bold band of words gives the pot its rolled rim.
    this.addPotRing(rng, {
      id: 'pot-rim',
      y: POT.rimY,
      radius: POT.rimR,
      slope: 0,
      scale: 1.2,
      heroChance: 0.11,
      gapFactor: 0.3,
      style: {
        normal: PALETTE.potRim,
        bright: PALETTE.potRimBright,
        glow: [1.45, 1.8],
        brightGlow: [1.72, 2.05],
      },
    });

    // A narrow lip tucked underneath.
    this.addPotRing(rng, {
      id: 'pot-lip',
      y: POT.rimY - 0.115,
      radius: POT.rimR - 0.035,
      slope: 0.1,
      scale: 0.92,
      heroChance: 0.04,
      gapFactor: 0.27,
      style: {
        normal: PALETTE.potBright,
        bright: PALETTE.potRimBright,
        glow: [1.32, 1.62],
        brightGlow: [1.62, 1.92],
      },
    });

    // Tapered body: dense horizontal lines of text wrap the whole pot in brown.
    const rows = 15;
    const topRowY = -1.6;
    const bottomRowY = -2.52;
    for (let j = 0; j < rows; j++) {
      const y = topRowY + ((bottomRowY - topRowY) * j) / (rows - 1);
      this.addPotRing(rng, {
        id: `pot-row-${j}`,
        y,
        radius: potBodyRadius(y) + 0.014,
        slope: POT_SLOPE,
        scale: 1.03,
        heroChance: 0.05,
        gapFactor: 0.21,
        style: bodyStyle,
      });
    }

    // Darker foot ring at the base.
    this.addPotRing(rng, {
      id: 'pot-foot',
      y: POT.footY,
      radius: POT.footR,
      slope: 0.62,
      scale: 0.92,
      heroChance: 0.03,
      gapFactor: 0.24,
      style: {
        normal: PALETTE.soil,
        bright: PALETTE.potBright,
        glow: [1.18, 1.48],
        brightGlow: [1.46, 1.76],
      },
    });
  }

  /** Dark soil inside the rim — mostly glimpsed between the stems. */
  private addSoil(rng: () => number) {
    const style: WordStyle = {
      normal: PALETTE.soil,
      bright: PALETTE.soilBright,
      glow: [1.12, 1.38],
      brightGlow: [1.35, 1.62],
    };
    const rings = [
      { count: 19, radius: 1.34, em: 0.8 },
      { count: 14, radius: 1.03, em: 0.8 },
      { count: 10, radius: 0.73, em: 0.76 },
      { count: 6, radius: 0.44, em: 0.74 },
      { count: 3, radius: 0.17, em: 0.7 },
    ];
    for (const ring of rings) {
      for (let j = 0; j < ring.count; j++) {
        const phi = (j / ring.count) * TAU + rng() * 0.32;
        const r = ring.radius + (rng() - 0.5) * 0.06;
        const hero = rng() < 0.05;
        const word = this.styledWord(rng, 0.35, { hero, scale: ring.em * (0.92 + rng() * 0.16), style });
        const dome = 0.018 * Math.cos((r / 1.45) * Math.PI * 0.5);
        word.center.set(
          POT_CX + Math.sin(phi) * r,
          POT.soilY + dome + (rng() - 0.5) * 0.02,
          POT_CZ + Math.cos(phi) * r,
        );
        word.right.set(Math.cos(phi), 0, -Math.sin(phi));
        word.up.set(-Math.sin(phi), 0, -Math.cos(phi));
        word.normal.set(0, 1, 0);
        word.petalId = 'pot-soil';
        this.potWords.push(word);
      }
    }
  }

  private layoutLeaf(surface: LeafSurface, rng: () => number) {
    const G = GLYPH;
    const spec = surface.spec;
    const style: WordStyle = this.profile.leaf.style;
    const qMax = spec.width * 0.82;
    const targetGap = G * 0.94;
    const nLines = Math.max(3, Math.floor((2 * qMax) / targetGap) + 1);
    const gap = (2 * qMax) / (nLines - 1);

    for (let k = 0; k < nLines; k++) {
      const q = -qMax + k * gap;
      const absQ = Math.abs(q);
      let sMin = 1;
      let sMax = 0;
      for (let j = 2; j <= 118; j++) {
        const s = j / 120;
        const hw = surface.halfWidth(s);
        if (hw < 0.035) continue;
        if (absQ + G * 0.55 <= hw * 0.9) {
          if (sMax === 0) sMin = s;
          else sMin = Math.min(sMin, s);
          sMax = s;
        }
      }
      if (sMax - sMin < 0.12) continue;

      let arc = surface.arcLengthAtS(sMin) + G * 0.2 + (k % 2) * G * 0.2 + rng() * G * 0.1;
      const arcMax = surface.arcLengthAtS(sMax) - G * 0.08;
      let guard = 0;
      while (arc < arcMax && guard++ < 50) {
        const sGuess = surface.sAtArc(arc);
        const wantHero = rng() < 0.075 && sGuess > 0.16 && sGuess < 0.86;
        let word = this.styledWord(rng, sGuess, { hero: wantHero, scale: 0.98, style });
        if (arc + word.width > arcMax) {
          const retry = this.styledWord(rng, sGuess, { hero: false, scale: 0.98, style });
          if (arc + retry.width > arcMax) break;
          word = retry;
        }
        const centerArc = arc + word.width * 0.5;
        const s = surface.sAtArc(centerArc);
        const hw = surface.halfWidth(s);
        if (absQ + word.height * 0.5 > hw * 0.9) break;
        const frame = surface.veinFrameAt(s, q);
        word.center.copy(frame.position);
        word.right.copy(frame.right);
        word.up.copy(frame.up);
        word.normal.copy(frame.normal);
        word.petalId = spec.id;
        word.canDetach = false;
        this.leafWords.push(word);
        arc += word.width + G * 0.24;
      }
    }
  }

  private buildLeaves() {
    const rng = mulberry32(this.profile.leaf.seed);
    for (const spec of this.profile.leaf.specs) {
      const surface = new LeafSurface(spec);
      this.layoutLeaf(surface, rng);
    }
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Curve helpers
// ────────────────────────────────────────────────────────────────────────────

function cubic(p0: number, p1: number, p2: number, p3: number, t: number) {
  const inv = 1 - t;
  return inv * inv * inv * p0 + 3 * inv * inv * t * p1 + 3 * inv * t * t * p2 + t * t * t * p3;
}

function sampleCurve(fn: (t: number) => THREE.Vector3, steps: number) {
  const samples: THREE.Vector3[] = [];
  const cumulative: number[] = [0];
  let total = 0;
  for (let i = 0; i <= steps; i++) {
    const p = fn(i / steps);
    samples.push(p);
    if (i > 0) total += p.distanceTo(samples[i - 1]);
    cumulative.push(total);
  }
  return { samples, cumulative, total };
}

function pointAtArc(samples: THREE.Vector3[], cumulative: number[], arc: number): THREE.Vector3 {
  const total = cumulative[cumulative.length - 1];
  const target = Math.min(total, Math.max(0, arc));
  let lo = 0;
  let hi = cumulative.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cumulative[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = cumulative[hi] - cumulative[lo] || 1;
  const t = (target - cumulative[lo]) / span;
  return samples[lo].clone().lerp(samples[hi], t);
}

// ────────────────────────────────────────────────────────────────────────────
// Instanced geometry baking
// ────────────────────────────────────────────────────────────────────────────

interface InstanceBakeOptions {
  space: 'flower' | 'stem' | 'arrangement';
  seed: number;
  flowerIndex: number;
  tiltX: number;
  rollZ: number;
}

/**
 * Bakes one mesh's words into a single instanced geometry. On top of each
 * word's final petal frame it paints a flock flight: every petal is claimed by
 * its own flock, which circles in the distance and then sweeps in along a
 * curved Bézier corridor before folding into the surface.
 */
function bakeInstances(words: BuiltWord[], options: InstanceBakeOptions) {
  const rng = mulberry32(options.seed);
  const count = words.length;

  const targetCenter = new Float32Array(count * 3);
  const targetRight = new Float32Array(count * 3);
  const targetUp = new Float32Array(count * 3);
  const startCenter = new Float32Array(count * 3);
  const controlA = new Float32Array(count * 3);
  const controlB = new Float32Array(count * 3);
  const flight = new Float32Array(count * 4); // phase, wing speed, size mult, loiter radius
  const scale = new Float32Array(count * 2);
  const uvRect = new Float32Array(count * 4);
  const color = new Float32Array(count * 3);
  const meta = new Float32Array(count * 4); // emergeDelay, arrivalDelay, glow, phase
  const detach = new Float32Array(count * 4); // amplitude, phase, speed, twist
  const driftDir = new Float32Array(count * 4); // azimuth, elevation, shimmer speed, bank gain

  const isStem = options.space === 'stem';
  const isArrangement = options.space === 'arrangement';

  // Group words by petal (or heart / stem / pot ring / leaf), so every group arrives as a flock.
  const groups: { key: string; indices: number[] }[] = [];
  const groupIdByKey = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const key = words[i].petalId ?? (isStem ? 'stem' : isArrangement ? 'arrangement' : 'heart');
    let gid = groupIdByKey.get(key);
    if (gid === undefined) {
      gid = groups.length;
      groupIdByKey.set(key, gid);
      groups.push({ key, indices: [] });
    }
    groups[gid].indices.push(i);
  }

  // The flower mesh lives inside its tilted, rolled group at flight time; the
  // stem group is upright. Convert authored world-offset flight points into
  // the mesh's own coordinates so the flocks converge correctly in world space.
  const invQuat = new THREE.Quaternion();
  if (options.space === 'flower') {
    invQuat.setFromEuler(new THREE.Euler(options.tiltX, 0, options.rollZ, 'XYZ')).invert();
  }
  const toLocal = (world: THREE.Vector3) => {
    if (options.space === 'flower') world.applyQuaternion(invQuat);
    return world;
  };

  // Let the pot and leaves arrive a beat after the first petals so the blooms lead.
  const baseDelay = (isArrangement ? 0.055 : isStem ? 0.06 : 0.025) + (isArrangement ? 0 : options.flowerIndex * 0.012);
  const tmpDir = new THREE.Vector3();
  let detachers = 0;

  for (let g = 0; g < groups.length; g++) {
    const group = groups[g];

    // Where this flock loiters before it begins its approach.
    const theta = (g / Math.max(1, groups.length)) * TAU + options.flowerIndex * 1.31 + (rng() - 0.5) * 0.75;
    const radius = 12.0 + rng() * 7.5;
    const ox = Math.cos(theta) * radius * (0.92 + rng() * 0.36);
    let oz = Math.sin(theta) * radius * 0.58 - 3.2;
    if (oz > 3.4) oz = 3.4;
    let oy = 2.6 + rng() * 8.2;
    if (rng() < 0.22) oy = 0.6 + rng() * 3.2; // a few low sweeps along the horizon

    const horizLen = Math.hypot(ox, oz) || 1;
    const dirX = ox / horizLen;
    const dirZ = oz / horizLen;
    const sideX = -dirZ;
    const sideZ = dirX;
    const swirlSign = rng() < 0.5 ? -1 : 1;
    const swirl = swirlSign * (1.8 + rng() * 3.4);
    const lift = 1.2 + rng() * 2.6;
    const approach = 2.5 + rng() * 1.7;

    const p0 = new THREE.Vector3(ox, oy, oz);
    const p1 = new THREE.Vector3(ox * 0.55 + sideX * swirl, oy * 0.8 + lift, oz * 0.55 + sideZ * swirl);
    const p2 = new THREE.Vector3(
      dirX * approach + sideX * swirl * 0.16,
      (isStem ? 0.45 : 1.1) + rng() * 0.9,
      dirZ * approach + sideZ * swirl * 0.16,
    );

    const wave = isStem
      ? 0.06 + options.flowerIndex * 0.012
      : isArrangement
        ? baseDelay + (((g * 5 + 3) % 13) / 13) * 0.3
        : baseDelay + (((g * 5 + options.flowerIndex * 3) % 13) / 13) * 0.33;

    for (const wi of group.indices) {
      const w = words[wi];
      const i3 = wi * 3;
      const i2 = wi * 2;
      const i4 = wi * 4;

      targetCenter.set([w.center.x, w.center.y, w.center.z], i3);
      targetRight.set([w.right.x, w.right.y, w.right.z], i3);
      targetUp.set([w.up.x, w.up.y, w.up.z], i3);

      const jitter = new THREE.Vector3((rng() - 0.5) * 1.9, (rng() - 0.5) * 1.0, (rng() - 0.5) * 1.4);
      const jitter2 = new THREE.Vector3((rng() - 0.5) * 0.9, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.7);
      const q0 = toLocal(p0.clone().add(jitter));
      const q1 = toLocal(p1.clone().addScaledVector(jitter, 0.4).add(jitter2));
      const q2 = toLocal(p2.clone().addScaledVector(jitter, 0.16).addScaledVector(jitter2, 0.4));
      startCenter.set([q0.x, q0.y, q0.z], i3);
      controlA.set([q1.x, q1.y, q1.z], i3);
      controlB.set([q2.x, q2.y, q2.z], i3);

      scale[i2] = w.width;
      scale[i2 + 1] = w.height;
      uvRect.set([w.sprite.u0, w.sprite.v0, w.sprite.uw, w.sprite.vh], i4);
      color.set([w.color[0], w.color[1], w.color[2]], i3);

      // Birds appear out of the dark in waves, circle their roost, then fly.
      const emergeDelay = Math.pow(rng(), 1.05) * 0.62;
      const arrivalDelay = Math.min(0.42, wave + rng() * 0.045);
      meta.set([emergeDelay, arrivalDelay, w.glow, w.phase], i4);

      const birdPhase = rng();
      const wingSpeed = 10.5 + rng() * 5.2;
      const sizeMult = 0.86 + rng() * 0.3;
      const loiterRadius = 0.8 + rng() * 0.55;
      flight.set([birdPhase, wingSpeed, sizeMult, loiterRadius], i4);

      // A small selection of words lift off the petals, drift around the bloom and return.
      let driftAzimuth = 0;
      let driftElevation = 0;
      if (w.canDetach) {
        detachers++;
        const radial = new THREE.Vector3(w.center.x, 0.08, w.center.z);
        if (radial.lengthSq() < 1e-5) radial.set(-dirZ, 0.1, dirX);
        radial.normalize();
        tmpDir
          .copy(radial)
          .multiplyScalar(0.62)
          .addScaledVector(UP, 0.24)
          .addScaledVector(w.normal, 0.22)
          .addScaledVector(w.right, (rng() - 0.5) * 0.5)
          .addScaledVector(w.up, (rng() - 0.3) * 0.3)
          .normalize();
        const amplitude = 0.2 + Math.pow(rng(), 1.35) * 0.46;
        driftAzimuth = Math.atan2(tmpDir.x, tmpDir.z);
        driftElevation = Math.asin(Math.min(1, Math.max(-1, tmpDir.y)));
        detach.set([amplitude, rng(), 1 / (16 + rng() * 10), 0.22 + rng() * 0.28], i4);
      } else {
        detach.set([0, 0, 0.05, 0], i4);
      }
      driftDir.set([driftAzimuth, driftElevation, w.shimmerSpeed, 0.55 + rng() * 0.8], i4);
    }
  }

  const base = new THREE.PlaneGeometry(1, 1, 1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.attributes.position);
  geometry.instanceCount = count;

  const attr = (name: string, array: Float32Array, itemSize: number) => {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(array, itemSize));
  };
  attr('aTargetCenter', targetCenter, 3);
  attr('aTargetRight', targetRight, 3);
  attr('aTargetUp', targetUp, 3);
  attr('aStartCenter', startCenter, 3);
  attr('aControlA', controlA, 3);
  attr('aControlB', controlB, 3);
  attr('aFlight', flight, 4);
  attr('aScale', scale, 2);
  attr('aUvRect', uvRect, 4);
  attr('aColor', color, 3);
  attr('aMeta', meta, 4);
  attr('aDetach', detach, 4);
  attr('aDriftDir', driftDir, 4);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 50);

  return { geometry, detachers };
}

const bouquetCache = new WeakMap<WordAtlas, Map<SpeciesId, BouquetBuild>>();

/**
 * Builds (or returns the cached) complete flower for a species: its blooms in
 * a brown pot with green leaves. Every part is baked into instanced geometry
 * (one bloom mesh and one stem mesh per bloom, plus one shared arrangement
 * mesh for pot + leaves) and all of them share one balanced bag of 120 languages.
 */
export function buildBouquet(atlas: WordAtlas, speciesId: SpeciesId = 'lily'): BouquetBuild {
  let perAtlas = bouquetCache.get(atlas);
  if (!perAtlas) {
    perAtlas = new Map();
    bouquetCache.set(atlas, perAtlas);
  }
  const cached = perAtlas.get(speciesId);
  if (cached) return cached;
  const built = buildBouquetUncached(atlas, speciesId);
  perAtlas.set(speciesId, built);
  return built;
}

function buildBouquetUncached(atlas: WordAtlas, speciesId: SpeciesId): BouquetBuild {
  const profile = getSpecies(speciesId);
  // A compact bag (3 200 draws) keeps every one of the 120 languages woven in
  // several times even on the smaller blooms; larger flowers keep drawing from
  // the weighted fallback once the bag is spent.
  const stream = new LanguageStream(3200, profile.streamSeed);
  const bloomCount = Math.min(profile.tilts.length, profile.rolls.length, BLOOM_SEEDS.length);
  const flowers: FlowerRun[] = [];
  const petalCounts: PetalCount[] = [];
  const languageCounts = new Array(LANGUAGES.length).fill(0) as number[];

  let totalWords = 0;
  let flowerWords = 0;
  let stemWords = 0;
  let planterWords = 0;
  let leafWords = 0;
  let petalWordCount = 0;
  let totalDetachers = 0;

  for (let flowerIndex = 0; flowerIndex < bloomCount; flowerIndex++) {
    const tiltX = profile.tilts[flowerIndex];
    const rollZ = profile.rolls[flowerIndex];
    const builder = new FlowerBuilder(atlas, stream, BLOOM_SEEDS[flowerIndex], profile);
    builder.buildPetals();
    builder.buildHeart();
    builder.buildStem();

    const flower = bakeInstances(builder.flowerWords, {
      space: 'flower',
      seed: 0x2222aa + flowerIndex * 0x10101,
      flowerIndex,
      tiltX,
      rollZ,
    });
    const stem = bakeInstances(builder.stemWords, {
      space: 'stem',
      seed: 0x3333bb + flowerIndex * 0x20202,
      flowerIndex,
      tiltX: 0,
      rollZ: 0,
    });
    flowers.push({ flowerGeometry: flower.geometry, stemGeometry: stem.geometry, detachers: flower.detachers });

    totalDetachers += flower.detachers + stem.detachers;
    const petalWordsHere = builder.petalCounts.reduce((sum, p) => sum + p.words, 0);
    petalWordCount += petalWordsHere;
    totalWords += builder.flowerWords.length + builder.stemWords.length;
    flowerWords += builder.flowerWords.length;
    stemWords += builder.stemWords.length;
    for (const p of builder.petalCounts) petalCounts.push({ ...p, id: `f${flowerIndex}-${p.id}` });
    for (const w of builder.flowerWords) languageCounts[w.sprite.languageIndex]++;
    for (const w of builder.stemWords) languageCounts[w.sprite.languageIndex]++;
  }

  // Pot, soil and leaves join the same language stream after the blooms.
  const arrangementBuilder = new ArrangementBuilder(atlas, stream, profile);
  arrangementBuilder.build();
  const arrangementWords = [...arrangementBuilder.potWords, ...arrangementBuilder.leafWords];
  const arrangement = bakeInstances(arrangementWords, {
    space: 'arrangement',
    seed: 0x4444cc,
    flowerIndex: 3,
    tiltX: 0,
    rollZ: 0,
  });
  planterWords = arrangementBuilder.potWords.length;
  leafWords = arrangementBuilder.leafWords.length;
  totalWords += planterWords + leafWords;
  for (const w of arrangementWords) languageCounts[w.sprite.languageIndex]++;
  totalDetachers += arrangement.detachers;

  const czechWords = languageCounts[CZECH_INDEX];
  const stats: FlowerStats = {
    totalWords,
    flowerWords,
    stemWords,
    planterWords,
    leafWords,
    czechWords,
    czechShare: totalWords ? czechWords / totalWords : 0,
    detachers: totalDetachers,
    languageCounts,
    flowerCount: bloomCount,
    petalCounts,
  };

  if (import.meta.env.DEV) {
    // Handy while tuning density and typography in development.
    const present = languageCounts.filter((count) => count > 0).length;
    const othersSorted = languageCounts.slice(1).sort((a, b) => a - b);
    console.info(
      `[Kytice] ${profile.label} · ${bloomCount} bloom${bloomCount === 1 ? '' : 's'} in a woven pot · ${stats.totalWords} words (${petalWordCount} petals · ${stats.planterWords} pot · ${stats.leafWords} leaves · ${stemWords} stems) · ${stats.czechWords} MILUJI TĚ (${(stats.czechShare * 100).toFixed(1)}%) · ${present}/${LANGUAGES.length} languages · rarest ${othersSorted[0]}× · loudest other ${othersSorted[othersSorted.length - 1]}× · ${stats.detachers} detachers`,
    );
  }

  return { flowers, arrangementGeometry: arrangement.geometry, stats };
}
