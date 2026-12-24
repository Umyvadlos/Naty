import { getSpecies, type SpeciesId, type SpeciesProfile } from './species';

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
  /** Centre of the flower arrangement (the main bloom's hub). */
  flowerPosition: Vec3;
  flowerScale: number;
  flowerTilt: number;
  /** Sideways offset of each companion bloom, in flower-scale units. */
  flowerSpread: number;
  /** How far the companion blooms sit below the main bloom. */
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
 * Framing for the three aspect-ratio families. The arrangement fills the stage;
 * on desktop it sits slightly left of centre so the language index has room.
 * The single peony gets a closer, slightly larger seat of its own.
 */
export function getSceneLayout(width: number, height: number, speciesId: SpeciesId = 'lily'): SceneLayout {
  const profile = getSpecies(speciesId);
  const aspect = width / Math.max(1, height);
  let layout: SceneLayout;

  if (aspect < 0.82) {
    layout = {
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
      flowerTilt: profile.tilts[0],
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
  } else if (aspect < 1.45 || height < 600) {
    const t = Math.min(1, Math.max(0, (aspect - 0.82) / (1.45 - 0.82)));
    const lerp = (a: number, b: number) => a + (b - a) * t;
    // Narrower windows need the establishing shot a little further back.
    const wideFit = Math.min(1.65, Math.max(1, 1.33 / aspect));
    layout = {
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
      flowerTilt: profile.tilts[0],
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
  } else {
    layout = {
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
      flowerTilt: profile.tilts[0],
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

  return applySpeciesLayout(layout, profile);
}

/** A single peony reads best closer and a little larger than the three-stem lilies. */
function applySpeciesLayout(layout: SceneLayout, profile: SpeciesProfile): SceneLayout {
  if (profile.id === 'spider') {
    // Long, sweeping tepals need a little more air between the three blooms.
    const spread = layout.mode === 'desktop' ? 1.88 : layout.mode === 'compact' ? 1.58 : 1.06;
    return { ...layout, flowerSpread: spread };
  }
  if (profile.id !== 'peony') return layout;

  if (layout.mode === 'desktop') {
    return {
      ...layout,
      heroPosition: [-0.56, 1.42, 11.8],
      heroTarget: [-0.56, 1.42, 0],
      macroPosition: [0.12, 1.95, 4.7],
      macroTarget: [-0.52, 1.62, 0.72],
      flowerPosition: [-0.66, 1.32, 0],
      flowerScale: 1.14,
    };
  }
  if (layout.mode === 'compact') {
    return {
      ...layout,
      heroPosition: [0, 1.42, layout.heroPosition[2] + 0.2],
      heroTarget: [0, 1.38, 0],
      macroPosition: [0.85, 1.9, 4.85],
      macroTarget: [0.04, 1.55, 0.62],
      flowerPosition: [0, 1.24, 0],
      flowerScale: layout.flowerScale * 1.2,
    };
  }
  return {
    ...layout,
    heroPosition: [0, 1.68, 13.4],
    heroTarget: [0, 1.52, 0],
    macroPosition: [0.7, 1.85, 4.5],
    macroTarget: [0.02, 1.5, 0.55],
    flowerPosition: [0, 1.28, 0],
    flowerScale: 0.72,
  };
}

const SPIN_SPEEDS = [0.128, 0.106, 0.093];

/**
 * Places the species' blooms: lilies and spider/tiger lilies form a trio with
 * the main bloom in the middle and two companions tucked behind and to the
 * sides; the peony is a single bloom standing on its own stem.
 */
export function getFlowerPlacements(layout: SceneLayout, speciesId: SpeciesId = 'lily'): FlowerPlacement[] {
  const profile = getSpecies(speciesId);
  const s = layout.flowerScale * profile.bloomScale;
  const [x, y, z] = layout.flowerPosition;
  const count = Math.min(profile.tilts.length, profile.rolls.length);
  const placements: FlowerPlacement[] = [];

  for (let i = 0; i < count; i++) {
    const tiltX = profile.tilts[i];
    const rollZ = profile.rolls[i];
    const spinSpeed = count === 1 ? 0.112 : SPIN_SPEEDS[i] ?? 0.09;
    if (i === 0) {
      placements.push({ position: [x, y, z], scale: s, tiltX, rollZ, spinSpeed });
    } else if (i === 1) {
      placements.push({
        position: [x - layout.flowerSpread * s, y - layout.sideDrop * s, z - 0.34 * s],
        scale: s * layout.sideScale,
        tiltX,
        rollZ,
        spinSpeed,
      });
    } else {
      placements.push({
        position: [x + layout.flowerSpread * s, y - (layout.sideDrop + 0.07) * s, z - 0.42 * s],
        scale: s * layout.sideScale * 0.96,
        tiltX,
        rollZ,
        spinSpeed,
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
