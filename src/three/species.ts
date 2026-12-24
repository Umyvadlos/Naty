import * as THREE from 'three';
import { smoothstep, type ControlPoint, type PetalSpec } from './petals';

const TAU = Math.PI * 2;
const linear = (hexes: string[]) => hexes.map((c) => new THREE.Color(c).toArray());
const deg = (d: number) => (d * Math.PI) / 180;

export type SpeciesId = 'lily' | 'spider' | 'tiger' | 'peony';

export const SPECIES_IDS: SpeciesId[] = ['lily', 'spider', 'tiger', 'peony'];

// ────────────────────────────────────────────────────────────────────────────
// Shared configuration shapes
// ────────────────────────────────────────────────────────────────────────────

/** How non-Czech words are coloured on a species' petals. */
export interface SpeciesTone {
  /** Czech MILUJI TĚ palette — always the brightest words. */
  bright: number[][];
  /** [base, span]: base + rng() * span. */
  brightGlow: [number, number];
  brightHeroBoost: number;
  main: number[][];
  /** [base, span]. */
  mainGlow: [number, number];
  secondary: number[][];
  /** [base, span]. */
  secondaryGlow: [number, number];
  accent: number[][];
  /** [base, span]. */
  accentGlow: [number, number];
  deep: number[][];
  /** [base, span]. */
  deepGlow: [number, number];
  accentChance: (s: number) => number;
  deepChance: (s: number) => number;
  secondaryChance: (s: number) => number;
}

export interface HubConfig {
  baseY: number;
  radiusScale: number;
  wordScale: number;
  /** 'upright' words circle the throat; 'facing' lays them flat like a daisy eye. */
  orientation?: 'upright' | 'facing';
  primary: number[][];
  primaryChance: number;
  secondary: number[][];
  /** [min, max]. */
  glow: [number, number];
  knot: number[][];
  /** [min, max]. */
  knotGlow: [number, number];
}

export interface StamenConfig {
  azimuths: number[];
  lengths: number[];
  spreads: number[];
  sways: number[];
  startY: number;
  startR: number;
  radialPower: number;
  curl: number;
  swirl: number;
  /** [base, span]. */
  wordScale: [number, number];
  palettePick: number;
  palette: { bright: number[][]; warm: number[][]; soft: number[][] };
  /** [base, span]. */
  filamentGlow: [number, number];
  antherSize: number;
  /** [base, span]. */
  antherScale: [number, number];
  antherRows: { side: number; longs: number[] }[];
  antherColors: number[][];
  /** [base, span]. */
  antherGlow: [number, number];
}

export interface PistilConfig {
  length: number;
  wordScale: [number, number];
  brightPick: number;
  palette: { bright: number[][]; soft: number[][] };
  /** [base, span]. */
  filamentGlow: [number, number];
  /** [base, span]. */
  lobeScale: [number, number];
  lobeBrightPick: number;
  lobePalette: { bright: number[][]; soft: number[][] };
  /** [base, span]. */
  lobeGlow: [number, number];
}

export interface LeafSpec {
  id: string;
  azimuth: number;
  rho0: number;
  y0: number;
  r1: number;
  h1: number;
  r2: number;
  h2: number;
  r3: number;
  h3: number;
  width: number;
  cup: number;
  sweep: number;
  seed: number;
}

export interface WordStyle {
  normal: number[][];
  bright: number[][];
  /** [min, max]. */
  glow: [number, number];
  /** [min, max]. */
  brightGlow: [number, number];
}

export interface SpeciesLeafConfig {
  specs: LeafSpec[];
  style: WordStyle;
  seed: number;
}

export interface SpeciesProfile {
  id: SpeciesId;
  /** Label on the serif caption under the selector and in logs. */
  label: string;
  /** Everyday name used in UI copy. */
  displayName: string;
  latin: string;
  blurb: string;
  accent: string;
  accentRgb: string;
  title: string;
  ariaLabel: string;
  /** Tilt / roll of each bloom in the composition and its scale multiplier. */
  tilts: number[];
  rolls: number[];
  bloomScale: number;
  heart: 'lily' | 'peony';
  tone: SpeciesTone;
  hub: HubConfig;
  stamens?: StamenConfig;
  pistil?: PistilConfig;
  leaf: SpeciesLeafConfig;
  pollen: [string, string, string, string, string, string];
  streamSeed: number;
}

/** One shuffled language bag shared by the whole bouquet (same bag for every species). */
export const LANGUAGE_STREAM_SEED = 0x1a669e;

// ────────────────────────────────────────────────────────────────────────────
// Lily — the original white and rose bloom
// ────────────────────────────────────────────────────────────────────────────

const LILY_TONE: SpeciesTone = {
  bright: linear(['#fff4f9', '#ffe6f0', '#ffd9e8', '#ffeff6', '#ffe0ed']),
  brightGlow: [1.63, 0.34],
  brightHeroBoost: 0.08,
  main: linear(['#fff6f4', '#fff9fa', '#fff0f3']),
  mainGlow: [0.96, 0.16],
  secondary: linear(['#ff9bc4', '#ffb0d0', '#f98bb8', '#ffbdd7', '#ffa5ca']),
  secondaryGlow: [0.98, 0.16],
  accent: linear(['#f1d19b', '#e9c486', '#f6daad']),
  accentGlow: [0.9, 0.12],
  deep: [],
  deepGlow: [0.9, 0.1],
  accentChance: (s) => 0.035 + 0.045 * Math.pow(1 - s, 1.6),
  deepChance: () => 0,
  secondaryChance: (s) => 0.34 + 0.2 * Math.sin(Math.PI * Math.min(1, s * 0.92 + 0.04)),
};

const LILY_LEAVES: LeafSpec[] = [
  { id: 'leaf-0', azimuth: deg(36), rho0: 0.55, y0: -1.34, r1: 1.02, h1: -0.76, r2: 1.68, h2: -0.28, r3: 2.58, h3: -0.22, width: 0.225, cup: 0.5, sweep: 0.25, seed: 1.7 },
  { id: 'leaf-1', azimuth: deg(-39), rho0: 0.55, y0: -1.34, r1: 0.98, h1: -0.72, r2: 1.6, h2: -0.24, r3: 2.46, h3: -0.2, width: 0.225, cup: 0.52, sweep: -0.28, seed: 3.1 },
  { id: 'leaf-2', azimuth: deg(99), rho0: 0.5, y0: -1.33, r1: 0.95, h1: -0.62, r2: 1.78, h2: -0.06, r3: 2.78, h3: 0.06, width: 0.21, cup: 0.48, sweep: 0.2, seed: 4.6 },
  { id: 'leaf-3', azimuth: deg(-105), rho0: 0.5, y0: -1.33, r1: 0.92, h1: -0.66, r2: 1.72, h2: -0.1, r3: 2.66, h3: 0.02, width: 0.21, cup: 0.5, sweep: -0.22, seed: 5.9 },
  { id: 'leaf-4', azimuth: deg(152), rho0: 0.56, y0: -1.34, r1: 0.9, h1: -0.74, r2: 1.5, h2: -0.28, r3: 2.32, h3: -0.16, width: 0.195, cup: 0.46, sweep: 0.16, seed: 7.2 },
  { id: 'leaf-5', azimuth: deg(-151), rho0: 0.56, y0: -1.33, r1: 0.9, h1: -0.7, r2: 1.5, h2: -0.24, r3: 2.3, h3: -0.14, width: 0.195, cup: 0.46, sweep: -0.18, seed: 8.4 },
];

// ────────────────────────────────────────────────────────────────────────────
// Spider lily (Lycoris radiata) — crimson straps and long sweeping stamens
// ────────────────────────────────────────────────────────────────────────────

const SPIDER_BRIGHT = linear(['#fff2ed', '#ffe7df', '#ffeef0', '#fff8f3', '#ffded6']);
const SPIDER_TONE: SpeciesTone = {
  bright: SPIDER_BRIGHT,
  brightGlow: [1.7, 0.36],
  brightHeroBoost: 0.08,
  main: linear(['#ff3d50', '#fb2a40', '#ff4f5e', '#e9223a', '#ff3a55']),
  mainGlow: [1.04, 0.2],
  secondary: linear(['#ff6f73', '#ff8589', '#ff5d6a']),
  secondaryGlow: [1.02, 0.16],
  accent: linear(['#ffcf8a', '#ffbf66', '#ffe0ad']),
  accentGlow: [1.06, 0.14],
  deep: linear(['#b5122c', '#a30d27', '#c91a34', '#961026']),
  deepGlow: [0.94, 0.16],
  accentChance: (s) => 0.035 + 0.02 * (1 - s),
  deepChance: (s) => 0.08 + 0.06 * (1 - s),
  secondaryChance: () => 0.16,
};

const SPIDER_LEAVES: LeafSpec[] = [
  { id: 'spider-leaf-0', azimuth: deg(20), rho0: 0.42, y0: -1.34, r1: 0.72, h1: -0.64, r2: 1.22, h2: 0.16, r3: 1.76, h3: 0.62, width: 0.115, cup: 0.4, sweep: 0.34, seed: 11.2 },
  { id: 'spider-leaf-1', azimuth: deg(-26), rho0: 0.44, y0: -1.34, r1: 0.8, h1: -0.68, r2: 1.36, h2: 0.02, r3: 1.98, h3: 0.48, width: 0.12, cup: 0.42, sweep: -0.3, seed: 12.4 },
  { id: 'spider-leaf-2', azimuth: deg(74), rho0: 0.4, y0: -1.33, r1: 0.66, h1: -0.52, r2: 1.02, h2: 0.55, r3: 1.34, h3: 1.25, width: 0.11, cup: 0.38, sweep: 0.28, seed: 13.6 },
  { id: 'spider-leaf-3', azimuth: deg(-82), rho0: 0.42, y0: -1.33, r1: 0.7, h1: -0.56, r2: 1.1, h2: 0.44, r3: 1.48, h3: 1.08, width: 0.11, cup: 0.4, sweep: -0.32, seed: 14.8 },
  { id: 'spider-leaf-4', azimuth: deg(142), rho0: 0.46, y0: -1.34, r1: 0.78, h1: -0.68, r2: 1.32, h2: 0.05, r3: 1.86, h3: 0.6, width: 0.12, cup: 0.42, sweep: 0.26, seed: 15.9 },
  { id: 'spider-leaf-5', azimuth: deg(-148), rho0: 0.46, y0: -1.34, r1: 0.82, h1: -0.64, r2: 1.42, h2: 0.18, r3: 2.04, h3: 0.84, width: 0.12, cup: 0.4, sweep: -0.28, seed: 16.7 },
  { id: 'spider-leaf-6', azimuth: deg(180), rho0: 0.38, y0: -1.33, r1: 0.6, h1: -0.5, r2: 0.94, h2: 0.58, r3: 1.26, h3: 1.3, width: 0.105, cup: 0.36, sweep: 0.12, seed: 17.5 },
];

// ────────────────────────────────────────────────────────────────────────────
// Tiger lily (Lilium lancifolium) — amber Turk's-cap tepals with dark spots
// ────────────────────────────────────────────────────────────────────────────

const TIGER_BRIGHT = linear(['#fff4de', '#ffebc4', '#fff9ee', '#ffe4b2', '#fff0d2']);
const TIGER_TONE: SpeciesTone = {
  bright: TIGER_BRIGHT,
  brightGlow: [1.7, 0.36],
  brightHeroBoost: 0.08,
  main: linear(['#ff9130', '#ff7f22', '#ffa445', '#f8751d', '#ffb357', '#ee6c1a']),
  mainGlow: [1.08, 0.2],
  secondary: linear(['#ffcb6e', '#ffda8e', '#ffbd57', '#ffe0a3']),
  secondaryGlow: [1.06, 0.16],
  accent: linear(['#ffe6ad', '#ffd484', '#fff0cc']),
  accentGlow: [1.08, 0.14],
  deep: linear(['#7c1a22', '#8f2126', '#6c141c', '#a02a29']),
  deepGlow: [0.82, 0.16],
  accentChance: (s) => 0.04 + 0.03 * (1 - s),
  deepChance: (s) => 0.075 + 0.045 * Math.sin(Math.PI * s),
  secondaryChance: (s) => 0.17 + 0.15 * smoothstep(0.25, 0.9, s),
};

const TIGER_LEAVES: LeafSpec[] = LILY_LEAVES.map((leaf, index) => ({
  ...leaf,
  id: `tiger-${leaf.id}`,
  width: leaf.width * 0.93,
  sweep: leaf.sweep * 0.9,
  seed: leaf.seed + 2.6 + index * 0.2,
}));

// ────────────────────────────────────────────────────────────────────────────
// Peony (Paeonia lactiflora) — a single lush, ruffled coral-pink bloom
// ────────────────────────────────────────────────────────────────────────────

const PEONY_TONE: SpeciesTone = {
  bright: linear(['#fff4f8', '#ffe8f1', '#ffe0ec', '#fff9fb', '#ffeef4']),
  brightGlow: [1.67, 0.36],
  brightHeroBoost: 0.08,
  main: linear(['#ff7fb4', '#ff96c2', '#f86aa3', '#ffa9cc', '#ef5d99', '#ff8dbb']),
  mainGlow: [1.04, 0.2],
  secondary: linear(['#fff0f4', '#ffe2ec', '#ffe9f0', '#fff7f9']),
  secondaryGlow: [1.02, 0.16],
  accent: linear(['#ffe6a8', '#ffd98a', '#ffefc7']),
  accentGlow: [1.06, 0.14],
  deep: linear(['#d63a78', '#c42c69', '#e24a86', '#b92562']),
  deepGlow: [0.98, 0.16],
  accentChance: (s) => 0.04 + 0.02 * (1 - s),
  deepChance: (s) => 0.09 + 0.13 * (1 - smoothstep(0, 0.55, s)),
  secondaryChance: (s) => 0.18 + 0.2 * smoothstep(0.3, 0.95, s),
};

const PEONY_LEAVES: LeafSpec[] = LILY_LEAVES.map((leaf, index) => ({
  ...leaf,
  id: `peony-${leaf.id}`,
  r1: leaf.r1 * 0.96,
  h1: leaf.h1 - 0.1,
  r2: leaf.r2 * 0.96,
  h2: leaf.h2 - 0.14,
  r3: leaf.r3 * 0.95,
  h3: leaf.h3 - 0.14,
  width: leaf.width * 1.24,
  cup: leaf.cup * 0.9,
  sweep: leaf.sweep * 0.85,
  seed: leaf.seed + 4.2 + index * 0.3,
}));

// ────────────────────────────────────────────────────────────────────────────
// Profiles
// ────────────────────────────────────────────────────────────────────────────

const LILY: SpeciesProfile = {
  id: 'lily',
  label: 'Lily',
  displayName: 'Lily',
  latin: 'Lilium',
  blurb: 'Three white-and-rose lilies',
  accent: '#ffc2da',
  accentRgb: '255, 194, 218',
  title: 'Kytice — Three lilies made of I love you',
  ariaLabel: 'Three luminous white-and-rose lilies in a brown flowerpot with green leaves, built entirely from love notes in 120 languages',
  tilts: [0.8, 0.755, 0.85],
  rolls: [0.02, 0.28, -0.258],
  bloomScale: 1,
  heart: 'lily',
  tone: LILY_TONE,
  hub: {
    baseY: 0,
    radiusScale: 1,
    wordScale: 1,
    primary: linear(['#fff4f9', '#ffe6f0', '#ffd9e8', '#ffeff6', '#ffe0ed']),
    primaryChance: 0.54,
    secondary: linear(['#ffe2ea', '#ffd3e1', '#fff0f3', '#ffc9db']),
    glow: [0.93, 1.24],
    knot: linear(['#fff4f9', '#ffe6f0', '#ffd9e8', '#ffeff6', '#ffe0ed', '#f1d19b', '#e9c486', '#f6daad']),
    knotGlow: [1.12, 1.48],
  },
  stamens: {
    azimuths: [10, 68, 131, 191, 249, 311].map(deg),
    lengths: [1.33, 1.19, 1.4, 1.27, 1.17, 1.37],
    spreads: [0.47, 0.57, 0.42, 0.5, 0.59, 0.45],
    sways: [0.05, -0.07, 0.06, -0.04, 0.06, -0.05],
    startY: 0.14,
    startR: 0.05,
    radialPower: 1.38,
    curl: 0.055,
    swirl: 0.025,
    wordScale: [0.64, 0.08],
    palettePick: 0.6,
    palette: {
      bright: linear(['#fff4f9', '#ffe6f0', '#ffd9e8', '#ffeff6', '#ffe0ed']),
      warm: linear(['#ff9bc4', '#ffb0d0', '#f98bb8', '#ffbdd7', '#ffa5ca']),
      soft: linear(['#fff6f4', '#fff9fa', '#fff0f3']),
    },
    filamentGlow: [1.02, 0.34],
    antherSize: 1,
    antherScale: [0.43, 0.09],
    antherRows: [
      { side: -0.036, longs: [-0.062, 0.055] },
      { side: 0.0, longs: [-0.096, 0.002, 0.092] },
      { side: 0.036, longs: [-0.058, 0.058] },
    ],
    antherColors: linear(['#ffd0e0', '#ffe6ef', '#fff4f8', '#ffbcd6', '#ffeef4']),
    antherGlow: [1.16, 0.3],
  },
  pistil: {
    length: 1.68,
    wordScale: [0.64, 0.08],
    brightPick: 0.7,
    palette: {
      bright: linear(['#fff4f9', '#ffe6f0', '#ffd9e8', '#ffeff6', '#ffe0ed']),
      soft: linear(['#fff6f4', '#fff9fa', '#fff0f3']),
    },
    filamentGlow: [1.06, 0.34],
    lobeScale: [0.42, 0.07],
    lobeBrightPick: 0.75,
    lobePalette: {
      bright: linear(['#fff4f9', '#ffe6f0', '#ffd9e8', '#ffeff6', '#ffe0ed']),
      soft: linear(['#ff9bc4', '#ffb0d0', '#f98bb8', '#ffbdd7', '#ffa5ca']),
    },
    lobeGlow: [1.16, 0.32],
  },
  leaf: {
    specs: LILY_LEAVES,
    seed: 0x1eaf42,
    style: {
      normal: linear(['#7fca73', '#68bb6b', '#96d98a', '#5fb066', '#a8e096', '#74c272']),
      bright: linear(['#c4efaa', '#d6f6bf', '#b0e896']),
      glow: [1.04, 1.3],
      brightGlow: [1.34, 1.62],
    },
  },
  pollen: ['#ffd7e6', '#ffb1d0', '#fff1e4', '#f4d39c', '#ffe4ef', '#ffeccf'],
  streamSeed: LANGUAGE_STREAM_SEED,
};

const SPIDER_LILY: SpeciesProfile = {
  id: 'spider',
  label: 'Spider lily',
  displayName: 'Spider lily',
  latin: 'Lycoris radiata',
  blurb: 'Three crimson spider lilies with long sweeping stamens',
  accent: '#ff5869',
  accentRgb: '255, 88, 105',
  title: 'Kytice — Spider lilies made of I love you',
  ariaLabel: 'Three crimson spider lilies with long sweeping stamens in a brown flowerpot with slender green leaves, built entirely from love notes in 120 languages',
  tilts: [0.8, 0.72, 0.72],
  rolls: [0.02, 0.32, -0.32],
  bloomScale: 0.94,
  heart: 'lily',
  tone: SPIDER_TONE,
  hub: {
    baseY: 0.02,
    radiusScale: 0.96,
    wordScale: 1,
    primary: linear(['#ffe0ae', '#ffd18f', '#ffeccd']),
    primaryChance: 0.5,
    secondary: linear(['#ff5560', '#ff736d', '#e62c40']),
    glow: [0.98, 1.3],
    knot: linear(['#ffe3b0', '#ffcf8a', '#fff0d0', '#ffb35c']),
    knotGlow: [1.15, 1.5],
  },
  stamens: {
    azimuths: [12, 71, 130, 188, 247, 308].map(deg),
    lengths: [2.12, 1.94, 2.26, 2.02, 1.88, 2.2],
    spreads: [0.8, 0.92, 0.74, 0.86, 0.96, 0.78],
    sways: [0.08, -0.1, 0.07, -0.08, 0.09, -0.07],
    startY: 0.14,
    startR: 0.05,
    radialPower: 1.26,
    curl: 0.24,
    swirl: 0.03,
    wordScale: [0.58, 0.08],
    palettePick: 0.52,
    palette: {
      bright: SPIDER_BRIGHT,
      warm: linear(['#ffb35c', '#ffd08a', '#ff8a6a']),
      soft: linear(['#ff6875', '#ff7f88', '#ff5868']),
    },
    filamentGlow: [1.04, 0.34],
    antherSize: 0.78,
    antherScale: [0.45, 0.09],
    antherRows: [
      { side: -0.036, longs: [-0.062, 0.055] },
      { side: 0.0, longs: [-0.096, 0.002, 0.092] },
      { side: 0.036, longs: [-0.058, 0.058] },
    ],
    antherColors: linear(['#ffd27a', '#ffe3a6', '#ffbf5c', '#fff0cc']),
    antherGlow: [1.14, 0.34],
  },
  pistil: {
    length: 2.45,
    wordScale: [0.58, 0.08],
    brightPick: 0.62,
    palette: {
      bright: SPIDER_BRIGHT,
      soft: linear(['#ffe3b5', '#ffd08a', '#fff0d2']),
    },
    filamentGlow: [1.06, 0.34],
    lobeScale: [0.42, 0.07],
    lobeBrightPick: 0.72,
    lobePalette: {
      bright: SPIDER_BRIGHT,
      soft: linear(['#ffcf8a', '#ffbf66', '#ffe0ad']),
    },
    lobeGlow: [1.16, 0.32],
  },
  leaf: {
    specs: SPIDER_LEAVES,
    seed: 0x2c1f77,
    style: {
      normal: linear(['#4a9d62', '#3f8f59', '#5cae70', '#368654', '#6bbb7e', '#449660']),
      bright: linear(['#9de3ad', '#b9f0c2', '#84d99c']),
      glow: [1.02, 1.28],
      brightGlow: [1.3, 1.58],
    },
  },
  pollen: ['#ff8b93', '#ff5a68', '#ffe0cf', '#ffd08a', '#ffb0b4', '#ffe9c4'],
  streamSeed: LANGUAGE_STREAM_SEED,
};

const TIGER_LILY: SpeciesProfile = {
  id: 'tiger',
  label: 'Tiger lily',
  displayName: 'Tiger lily',
  latin: 'Lilium lancifolium',
  blurb: 'Three amber tiger lilies with dark-spotted, recurved petals',
  accent: '#ffa23f',
  accentRgb: '255, 162, 63',
  title: 'Kytice — Tiger lilies made of I love you',
  ariaLabel: 'Three amber tiger lilies with dark-spotted recurved petals in a brown flowerpot with green leaves, built entirely from love notes in 120 languages',
  tilts: [0.8, 0.755, 0.85],
  rolls: [0.02, 0.28, -0.258],
  bloomScale: 1,
  heart: 'lily',
  tone: TIGER_TONE,
  hub: {
    baseY: 0.02,
    radiusScale: 0.96,
    wordScale: 1,
    primary: linear(['#ffe0a8', '#ffd28a', '#fff0cf']),
    primaryChance: 0.52,
    secondary: linear(['#ff9b3f', '#ffb35c', '#e8681e']),
    glow: [0.98, 1.28],
    knot: linear(['#ffd27a', '#ffe4ad', '#ffb347', '#8f2126', '#ffeccd']),
    knotGlow: [1.08, 1.46],
  },
  stamens: {
    azimuths: [15, 74, 134, 194, 252, 313].map(deg),
    lengths: [1.62, 1.5, 1.72, 1.58, 1.46, 1.68],
    spreads: [0.62, 0.72, 0.56, 0.66, 0.76, 0.6],
    sways: [0.06, -0.08, 0.05, -0.07, 0.07, -0.06],
    startY: 0.14,
    startR: 0.05,
    radialPower: 1.3,
    curl: 0.09,
    swirl: 0.025,
    wordScale: [0.62, 0.08],
    palettePick: 0.52,
    palette: {
      bright: TIGER_BRIGHT,
      warm: linear(['#ffcb6e', '#ffb347', '#ffda8e']),
      soft: linear(['#ff9b3f', '#ffb35c', '#f07a22']),
    },
    filamentGlow: [1.04, 0.34],
    antherSize: 1.08,
    antherScale: [0.44, 0.09],
    antherRows: [
      { side: -0.036, longs: [-0.062, 0.055] },
      { side: 0.0, longs: [-0.096, 0.002, 0.092] },
      { side: 0.036, longs: [-0.058, 0.058] },
    ],
    antherColors: linear(['#8f2126', '#7c1a22', '#a02a29', '#ffcf7a', '#ffb347']),
    antherGlow: [0.98, 0.3],
  },
  pistil: {
    length: 1.78,
    wordScale: [0.62, 0.08],
    brightPick: 0.66,
    palette: {
      bright: TIGER_BRIGHT,
      soft: linear(['#ffd27a', '#ffe3a6', '#ffbf5c']),
    },
    filamentGlow: [1.06, 0.34],
    lobeScale: [0.42, 0.07],
    lobeBrightPick: 0.72,
    lobePalette: {
      bright: TIGER_BRIGHT,
      soft: linear(['#ffcb6e', '#ffb347', '#ffda8e']),
    },
    lobeGlow: [1.16, 0.32],
  },
  leaf: {
    specs: TIGER_LEAVES,
    seed: 0x2eaf53,
    style: {
      normal: linear(['#76c46a', '#5fb363', '#8ad37e', '#54a65c', '#9cdb8a', '#6aba68']),
      bright: linear(['#bcecab', '#d0f3b8', '#a6e292']),
      glow: [1.02, 1.28],
      brightGlow: [1.32, 1.6],
    },
  },
  pollen: ['#ffc46b', '#ff9a3c', '#fff1d6', '#ffe08a', '#ffb85c', '#ffe9c0'],
  streamSeed: LANGUAGE_STREAM_SEED,
};

const PEONY: SpeciesProfile = {
  id: 'peony',
  label: 'Peony',
  displayName: 'Peony',
  latin: 'Paeonia lactiflora',
  blurb: 'A single lush, ruffled peony with a golden heart',
  accent: '#ff8dbb',
  accentRgb: '255, 141, 187',
  title: 'Kytice — A peony made of I love you',
  ariaLabel: 'A single luminous coral-pink peony with a golden heart in a brown flowerpot with green leaves, built entirely from love notes in 120 languages',
  tilts: [1.02],
  rolls: [0.03],
  bloomScale: 1.12,
  heart: 'peony',
  tone: PEONY_TONE,
  hub: {
    baseY: 1.35,
    radiusScale: 1.2,
    wordScale: 1.15,
    orientation: 'facing',
    primary: linear(['#ffe6a8', '#ffd98a', '#ffefc7']),
    primaryChance: 0.55,
    secondary: linear(['#fff0f4', '#ffe2ec', '#ffe9f0']),
    glow: [1.06, 1.44],
    knot: linear(['#ffe6a8', '#fff0cf', '#ffd98a', '#fff7e2']),
    knotGlow: [1.16, 1.5],
  },
  leaf: {
    specs: PEONY_LEAVES,
    seed: 0x3eaf76,
    style: {
      normal: linear(['#4f9468', '#5aa372', '#438359', '#68b17f', '#3b7a53', '#579c6e']),
      bright: linear(['#a2dea8', '#bdeabf', '#8fd59a']),
      glow: [1.02, 1.28],
      brightGlow: [1.3, 1.58],
    },
  },
  pollen: ['#ffc0d8', '#ff9cc4', '#fff1e4', '#f4d39c', '#ffe4ef', '#ffeccf'],
  streamSeed: LANGUAGE_STREAM_SEED,
};

const PROFILES: Record<SpeciesId, SpeciesProfile> = {
  lily: LILY,
  spider: SPIDER_LILY,
  tiger: TIGER_LILY,
  peony: PEONY,
};

export const SPECIES_LIST: SpeciesProfile[] = SPECIES_IDS.map((id) => PROFILES[id]);

export function getSpecies(id: SpeciesId): SpeciesProfile {
  return PROFILES[id];
}

export function isSpeciesId(value: string | null | undefined): value is SpeciesId {
  return value === 'lily' || value === 'spider' || value === 'tiger' || value === 'peony';
}

// ────────────────────────────────────────────────────────────────────────────
// Petal specifications per species
// ────────────────────────────────────────────────────────────────────────────

/** Classic lily: six broad outer tepals and six ruffled inner tepals. */
function buildLilyPetals(rng: () => number): PetalSpec[] {
  const specs: PetalSpec[] = [];
  for (let i = 0; i < 6; i++) {
    specs.push({
      id: `outer-${i}`,
      kind: 'outer',
      azimuth: (i * Math.PI) / 3,
      seed: 1.3 + i * 0.917 + rng() * 0.4,
      layout: 'veins',
      length: 0.99 + rng() * 0.065,
      width: 0.64 + rng() * 0.035,
      cup: 0.15 + rng() * 0.035,
      ruffle: 0.78 + rng() * 0.22,
      bend: 0.045 + rng() * 0.05,
      reflex: 0.02 + rng() * 0.12,
    });
  }
  for (let i = 0; i < 6; i++) {
    specs.push({
      id: `inner-${i}`,
      kind: 'inner',
      azimuth: Math.PI / 6 + (i * Math.PI) / 3,
      seed: 5.1 + i * 0.731 + rng() * 0.4,
      layout: i % 2 === 0 ? 'rows' : 'veins',
      length: 1.04 + rng() * 0.07,
      width: 0.525 + rng() * 0.035,
      cup: 0.21 + rng() * 0.045,
      ruffle: 0.5 + rng() * 0.22,
      bend: 0.03 + rng() * 0.04,
      reflex: 0.02 + rng() * 0.1,
    });
  }
  return specs;
}

/** Spider lily: six narrow, wavy tepals sweeping out and curling back like spider legs. */
function buildSpiderPetals(rng: () => number): PetalSpec[] {
  const specs: PetalSpec[] = [];
  for (let i = 0; i < 6; i++) {
    const seed = 2.1 + i * 0.86 + rng() * 0.4;
    const length = 1.08 + rng() * 0.09;
    const wobble = Math.sin(seed * 7.13) * 0.08;
    const wobble2 = Math.cos(seed * 3.71) * 0.07;
    specs.push({
      id: `spider-${i}`,
      kind: 'outer',
      azimuth: (i * Math.PI) / 3 + 0.04,
      seed,
      layout: 'veins',
      length,
      width: 0.3 + rng() * 0.025,
      cup: 0.16 + rng() * 0.03,
      ruffle: 1.1 + rng() * 0.28,
      bend: 0.05 + rng() * 0.05,
      reflex: 0.03 + rng() * 0.05,
      outline: 'strap',
      stagger: i % 2,
      curve: [
        { r: 0.035, y: 0.02 },
        { r: 0.56 * length + wobble * 0.1, y: 1.04 + wobble2 * 0.4 },
        { r: 1.6 * length, y: 1.56 + wobble * 0.5 },
        { r: 2.42 * length, y: 0.42 + wobble2 * 0.9 },
      ],
    });
  }
  return specs;
}

/** Tiger lily: six tepals arching high, then curling back under into a Turk's cap. */
function buildTigerPetals(rng: () => number): PetalSpec[] {
  const specs: PetalSpec[] = [];
  for (let i = 0; i < 3; i++) {
    const seed = 3.4 + i * 1.07 + rng() * 0.35;
    const length = 1.08 + rng() * 0.08;
    const wobble = Math.sin(seed * 7.13) * 0.08;
    const wobble2 = Math.cos(seed * 3.71) * 0.07;
    specs.push({
      id: `tiger-outer-${i}`,
      kind: 'outer',
      azimuth: (i * TAU) / 3 + 0.03,
      seed,
      layout: 'veins',
      length,
      width: 0.52 + rng() * 0.045,
      cup: 0.2 + rng() * 0.04,
      ruffle: 0.5 + rng() * 0.2,
      bend: 0.05 + rng() * 0.05,
      reflex: 0.3 + rng() * 0.1,
      outline: 'tiger',
      stagger: i % 2,
      curve: [
        { r: 0.035, y: 0.02 },
        { r: 0.45 * length + wobble * 0.1, y: 1.05 + wobble2 * 0.4 },
        { r: 2.05 * length, y: 2.2 + wobble2 * 0.6 },
        { r: 1.35 * length, y: 0.3 + wobble * 0.7 },
      ],
    });
  }
  for (let i = 0; i < 3; i++) {
    const seed = 6.6 + i * 0.93 + rng() * 0.35;
    const length = 1.04 + rng() * 0.08;
    const wobble = Math.sin(seed * 7.13) * 0.08;
    const wobble2 = Math.cos(seed * 3.71) * 0.07;
    specs.push({
      id: `tiger-inner-${i}`,
      kind: 'inner',
      azimuth: Math.PI / 3 + (i * TAU) / 3 + 0.05,
      seed,
      layout: i % 2 === 0 ? 'rows' : 'veins',
      length,
      width: 0.47 + rng() * 0.04,
      cup: 0.24 + rng() * 0.04,
      ruffle: 0.42 + rng() * 0.18,
      bend: 0.04 + rng() * 0.04,
      reflex: 0.34 + rng() * 0.1,
      outline: 'tiger',
      stagger: (i + 1) % 2,
      curve: [
        { r: 0.03, y: 0.07 },
        { r: 0.37 * length + wobble * 0.1, y: 1.0 + wobble2 * 0.4 },
        { r: 1.78 * length, y: 2.36 + wobble2 * 0.6 },
        { r: 1.2 * length, y: 0.56 + wobble * 0.7 },
      ],
    });
  }
  return specs;
}

interface PeonyRing {
  count: number;
  offset: number;
  kind: 'outer' | 'inner';
  curve: [ControlPoint, ControlPoint, ControlPoint, ControlPoint];
  width: number;
  cup: number;
  ruffle: number;
  bend: number;
  layout: 'veins' | 'rows';
}

/** Five concentric rings: broad outer guard petals down to a cupped golden core. */
const PEONY_RINGS: PeonyRing[] = [
  {
    count: 8,
    offset: 0.05,
    kind: 'outer',
    curve: [
      { r: 0.04, y: 0.02 },
      { r: 0.56, y: 0.48 },
      { r: 1.46, y: 0.86 },
      { r: 1.88, y: 1.0 },
    ],
    width: 0.76,
    cup: 0.26,
    ruffle: 1.2,
    bend: 0.05,
    layout: 'rows',
  },
  {
    count: 7,
    offset: 0.42,
    kind: 'outer',
    curve: [
      { r: 0.035, y: 0.04 },
      { r: 0.44, y: 0.68 },
      { r: 1.2, y: 1.2 },
      { r: 1.52, y: 1.52 },
    ],
    width: 0.7,
    cup: 0.3,
    ruffle: 1.05,
    bend: 0.05,
    layout: 'veins',
  },
  {
    count: 6,
    offset: 0.16,
    kind: 'inner',
    curve: [
      { r: 0.03, y: 0.08 },
      { r: 0.34, y: 0.72 },
      { r: 0.9, y: 1.26 },
      { r: 1.08, y: 1.62 },
    ],
    width: 0.6,
    cup: 0.34,
    ruffle: 0.95,
    bend: 0.04,
    layout: 'rows',
  },
  {
    count: 5,
    offset: 0.33,
    kind: 'inner',
    curve: [
      { r: 0.028, y: 0.1 },
      { r: 0.24, y: 0.68 },
      { r: 0.58, y: 1.18 },
      { r: 0.68, y: 1.56 },
    ],
    width: 0.5,
    cup: 0.4,
    ruffle: 0.85,
    bend: 0.035,
    layout: 'veins',
  },
];

function buildPeonyPetals(rng: () => number): PetalSpec[] {
  const specs: PetalSpec[] = [];
  PEONY_RINGS.forEach((ring, r) => {
    for (let i = 0; i < ring.count; i++) {
      const seed = 11.3 + r * 2.9 + i * 0.73 + rng() * 0.35;
      const wobble = Math.sin(seed * 7.13) * 0.06;
      const grow = 0.97 + rng() * 0.06;
      const width = ring.width * (0.95 + rng() * 0.09);
      const lift = 1 + wobble + (rng() - 0.5) * 0.05;
      const curve: [ControlPoint, ControlPoint, ControlPoint, ControlPoint] = [
        { r: ring.curve[0].r * grow, y: ring.curve[0].y },
        { r: ring.curve[1].r * grow, y: ring.curve[1].y * lift },
        { r: ring.curve[2].r * grow, y: ring.curve[2].y * lift },
        { r: ring.curve[3].r * grow, y: ring.curve[3].y * lift },
      ];
      specs.push({
        id: `peony-${r}-${i}`,
        kind: ring.kind,
        azimuth: ring.offset + (i * TAU) / ring.count + (rng() - 0.5) * 0.08,
        seed,
        layout: ring.layout,
        length: 1,
        width,
        cup: ring.cup * (0.9 + rng() * 0.2),
        ruffle: ring.ruffle * (0.88 + rng() * 0.24),
        bend: ring.bend * (0.7 + rng() * 0.6),
        reflex: 0.05,
        outline: 'rounded',
        stagger: (r + i) % 2,
        curve,
      });
    }
  });
  return specs;
}

export function buildPetalSpecs(species: SpeciesId, rng: () => number): PetalSpec[] {
  switch (species) {
    case 'spider':
      return buildSpiderPetals(rng);
    case 'tiger':
      return buildTigerPetals(rng);
    case 'peony':
      return buildPeonyPetals(rng);
    default:
      return buildLilyPetals(rng);
  }
}
