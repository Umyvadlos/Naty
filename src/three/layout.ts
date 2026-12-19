import { BLOOM_COUNT, BLOOM_ROLLS, BLOOM_TILTS } from './buildFlower';

export type Vec3 = [number, number, number];

export interface SceneLayout {
  mode: 'desktop' | 'compact' | 'mobile';
  fov: number;
  heroPosition: Vec3;
  heroTarget: Vec3;
  introPosition: Vec3;
  introTarget: Vec3;
  macroPosition: Vec3;
  macroTarget: Vec3;
  /** Centre of the three-lily bouquet (the main lily's hub). */
  flowerPosition: Vec3;
  flowerScale: number;
  flowerTilt: number;
  /** Sideways offset of each companion lily, in flower-scale units. */
  flowerSpread: number;
  /** How far the companion lilies sit below the main bloom. */
  sideDrop: number;
  sideScale: number;
  pollenScale: number;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  bloom: number;
}

export interface FlowerPlacement {
  position: Vec3;
  scale: number;
  tiltX: number;
  rollZ: number;
  spinSpeed: number;
}

/**
 * Framing for the three aspect-ratio families. The bouquet fills the stage;
 * on desktop it sits slightly left of centre so the language index has room.
 */
export function getSceneLayout(width: number, height: number): SceneLayout {
  const aspect = width / Math.max(1, height);

  if (aspect < 0.82) {
    return {
      mode: 'mobile',
      fov: 36,
      heroPosition: [0, 1.84, 14.6],
      heroTarget: [0, 1.8, 0],
      // Closer overview: most of the flock ring in frame, outer birds may slip past the edges.
      introPosition: [0, 10.2, 32.5],
      introTarget: [0, 5.0, -1.5],
      macroPosition: [0.78, 1.73, 4.4],
      macroTarget: [0.05, 1.5, 0.55],
      flowerPosition: [0, 1.5, 0],
      flowerScale: 0.68,
      flowerTilt: BLOOM_TILTS[0],
      flowerSpread: 1.12,
      sideDrop: 0.36,
      sideScale: 0.72,
      pollenScale: 1.22,
      minDistance: 2.6,
      maxDistance: 58,
      minPolarAngle: 0.5,
      maxPolarAngle: 1.95,
      bloom: 0.96,
    };
  }

  if (aspect < 1.45 || height < 600) {
    const t = Math.min(1, Math.max(0, (aspect - 0.82) / (1.45 - 0.82)));
    const lerp = (a: number, b: number) => a + (b - a) * t;
    // Narrower windows need the establishing shot a little further back.
    const wideFit = Math.min(1.65, Math.max(1, 1.33 / aspect));
    return {
      mode: 'compact',
      fov: 36,
      heroPosition: [0, 1.42, lerp(14.8, 12.9)],
      heroTarget: [0, 1.42, 0],
      introPosition: [1.2 * wideFit, 5.6 + 5.6 * wideFit, -1.5 + 39.0 * wideFit],
      introTarget: [0, 5.3, -1.5],
      macroPosition: [1.0, 1.68, 4.85],
      macroTarget: [0.04, 1.36, 0.54],
      flowerPosition: [0, 1.08, 0],
      flowerScale: lerp(0.76, 0.92),
      flowerTilt: BLOOM_TILTS[0],
      flowerSpread: 1.36,
      sideDrop: 0.32,
      sideScale: 0.78,
      pollenScale: 1.28,
      minDistance: 2.6,
      maxDistance: 95,
      minPolarAngle: 0.5,
      maxPolarAngle: 1.95,
      bloom: 0.96,
    };
  }

  return {
    mode: 'desktop',
    fov: 36,
    heroPosition: [-0.61, 1.55, 12.2],
    heroTarget: [-0.61, 1.5, 0],
    // Elevated overview with most of the flock ring in frame, then eases down to the hero view.
    introPosition: [2.5, 11.0, 34.0],
    introTarget: [0, 5.2, -1.5],
    macroPosition: [0.16, 1.82, 4.85],
    macroTarget: [-0.81, 1.5, 0.54],
    flowerPosition: [-0.86, 1.25, 0],
    flowerScale: 1.0,
    flowerTilt: BLOOM_TILTS[0],
    flowerSpread: 1.55,
    sideDrop: 0.35,
    sideScale: 0.8,
    pollenScale: 1.32,
    minDistance: 2.7,
    maxDistance: 64,
    minPolarAngle: 0.5,
    maxPolarAngle: 1.95,
    bloom: 1.0,
  };
}

/** Three lilies: the main bloom in the middle, two companions tucked behind and to the sides. */
export function getFlowerPlacements(layout: SceneLayout): FlowerPlacement[] {
  const s = layout.flowerScale;
  const [x, y, z] = layout.flowerPosition;
  const count = Math.min(BLOOM_COUNT, BLOOM_TILTS.length);
  const placements: FlowerPlacement[] = [];
  for (let i = 0; i < count; i++) {
    if (i === 0) {
      placements.push({
        position: [x, y, z],
        scale: s,
        tiltX: BLOOM_TILTS[i],
        rollZ: BLOOM_ROLLS[i],
        spinSpeed: 0.128,
      });
    } else if (i === 1) {
      placements.push({
        position: [x - layout.flowerSpread * s, y - layout.sideDrop * s, z - 0.34 * s],
        scale: s * layout.sideScale,
        tiltX: BLOOM_TILTS[i],
        rollZ: BLOOM_ROLLS[i],
        spinSpeed: 0.106,
      });
    } else {
      placements.push({
        position: [x + layout.flowerSpread * s, y - (layout.sideDrop + 0.07) * s, z - 0.42 * s],
        scale: s * layout.sideScale * 0.96,
        tiltX: BLOOM_TILTS[i],
        rollZ: BLOOM_ROLLS[i],
        spinSpeed: 0.093,
      });
    }
  }
  return placements;
}

export function clamp01(x: number) {
  return Math.min(1, Math.max(0, x));
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}
