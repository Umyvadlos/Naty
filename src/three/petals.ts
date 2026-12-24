import * as THREE from 'three';

export type PetalLayout = 'veins' | 'rows';

/** A point of the petal's centre line in the flower's radial–vertical plane. */
export interface ControlPoint {
  r: number;
  y: number;
}

/** Outline families: lily tepal, narrow spider-lily strap, recurved tiger tepal, ruffled peony petal. */
export type PetalOutline = 'lily' | 'strap' | 'tiger' | 'rounded';

export interface PetalSpec {
  id: string;
  kind: 'outer' | 'inner';
  /** Angle around the flower's local Y axis. 0 points towards the viewer. */
  azimuth: number;
  seed: number;
  layout: PetalLayout;
  length: number;
  width: number;
  cup: number;
  ruffle: number;
  bend: number;
  /** Lifts the tip of the petal; higher values make a more open, recurved lily. */
  reflex: number;
  /** Optional explicit centre line (already scaled to the flower). */
  curve?: [ControlPoint, ControlPoint, ControlPoint, ControlPoint];
  /** Width silhouette; defaults to the classic lily tepal. */
  outline?: PetalOutline;
  /** Alternating 0/1 column stagger for the vein layout. */
  stagger?: number;
}

export interface SurfaceFrame {
  position: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  normal: THREE.Vector3;
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function cubic(p0: number, p1: number, p2: number, p3: number, t: number) {
  const inv = 1 - t;
  return inv * inv * inv * p0 + 3 * inv * inv * t * p1 + 3 * inv * t * t * p2 + t * t * t * p3;
}

/**
 * A single tepal of the lily. The same parametric surface is used both for
 * placing inscriptions and for computing their exact tangent frame, so every
 * word hugs the curved, ruffled surface of the petal.
 */
export class PetalSurface {
  readonly spec: PetalSpec;
  readonly curve: [ControlPoint, ControlPoint, ControlPoint, ControlPoint];
  private readonly arcSamples = 256;
  private readonly centers: THREE.Vector3[] = [];
  private readonly cumulative: number[] = [];
  readonly arcLength: number;
  private readonly axisR = new THREE.Vector3();
  private readonly axisSide = new THREE.Vector3();
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  constructor(spec: PetalSpec) {
    this.spec = spec;
    const { seed, length, reflex, kind } = spec;
    // A whisper of asymmetry keeps the bloom from feeling mechanical.
    const wobble = Math.sin(seed * 7.13) * 0.08;
    const wobble2 = Math.cos(seed * 3.71) * 0.07;
    if (spec.curve) {
      this.curve = spec.curve;
    } else if (kind === 'outer') {
      this.curve = [
        { r: 0.035, y: 0.02 },
        { r: 0.4 * length + wobble * 0.1, y: 0.86 + wobble2 * 0.5 },
        { r: 1.6 * length, y: 1.56 + reflex * 0.22 + wobble * 0.5 },
        { r: 2.55 * length, y: 0.96 + reflex + wobble2 },
      ];
    } else {
      this.curve = [
        { r: 0.03, y: 0.08 },
        { r: 0.26 * length + wobble * 0.08, y: 0.86 + wobble2 * 0.4 },
        { r: 1.08 * length, y: 1.58 + reflex * 0.22 + wobble * 0.4 },
        { r: 1.92 * length, y: 1.3 + reflex * 0.9 + wobble2 * 0.7 },
      ];
    }

    this.axisR.set(Math.sin(spec.azimuth), 0, Math.cos(spec.azimuth));
    this.axisSide.set(Math.cos(spec.azimuth), 0, -Math.sin(spec.azimuth));

    // Pre-integrate the centre line so words can be evenly spaced by true arc length.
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

  /** Half-width of the tepal at longitudinal parameter s (0 at base, 1 at tip). */
  halfWidth(s: number): number {
    const ss = Math.min(1, Math.max(0, s));
    switch (this.spec.outline ?? 'lily') {
      case 'strap': {
        // Slender, grassy tepal of the spider lily.
        const body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(ss, 0.78))), 0.62);
        const claw = 1 - 0.34 * (1 - smoothstep(0.0, 0.2, ss));
        const taper = 1 - 0.22 * smoothstep(0.72, 1.0, ss);
        return this.spec.width * body * claw * taper;
      }
      case 'tiger': {
        // Slimmer, more pointed tepal that sweeps back into the Turk's cap.
        const body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(ss, 0.84))), 0.82);
        const claw = 1 - 0.38 * (1 - smoothstep(0.0, 0.22, ss));
        const taper = 1 - 0.42 * smoothstep(0.62, 1.0, ss);
        return this.spec.width * body * claw * taper;
      }
      case 'rounded': {
        // Broad, ruffled peony petal that keeps its width almost to the tip.
        const body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(ss, 0.62))), 0.52);
        const claw = 1 - 0.22 * (1 - smoothstep(0.0, 0.16, ss));
        const taper = 1 - 0.1 * smoothstep(0.8, 1.0, ss);
        return this.spec.width * body * claw * taper;
      }
      default: {
        const body = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(ss, 0.88))), 0.72);
        const claw = 1 - 0.42 * (1 - smoothstep(0.0, 0.24, ss));
        const taper = 1 - 0.34 * smoothstep(0.7, 1.0, ss);
        return this.spec.width * body * claw * taper;
      }
    }
  }

  private centerCoordinates(s: number) {
    const c = this.curve;
    return {
      r: cubic(c[0].r, c[1].r, c[2].r, c[3].r, s),
      y: cubic(c[0].y, c[1].y, c[2].y, c[3].y, s),
    };
  }

  /** Point on the petal surface for s in [0,1], u in [-1,1]. */
  point(s: number, u: number, target = new THREE.Vector3()): THREE.Vector3 {
    const ss = Math.min(1, Math.max(0, s));
    const { r, y } = this.centerCoordinates(ss);
    const d = 0.002;
    const a = this.centerCoordinates(Math.max(0, ss - d));
    const b = this.centerCoordinates(Math.min(1, ss + d));
    let tr = b.r - a.r;
    let ty = b.y - a.y;
    const len = Math.hypot(tr, ty) || 1;
    tr /= len;
    ty /= len;
    const nr = -ty;
    const ny = tr;

    const hw = this.halfWidth(ss);
    const cup = this.spec.cup;
    const cupEnvelope = 0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, ss * 0.98));
    const tipFade = 1 - 0.5 * smoothstep(0.72, 1.0, ss);
    const cupProfile = (u * u - 0.3) * cup * cupEnvelope * tipFade;

    const tip = smoothstep(0.4, 1.0, ss);
    const ruffle = this.spec.ruffle;
    const wave =
      ruffle *
      tip *
      tip *
      (0.06 * u * u * Math.sin(10.5 * ss + 3.4 * u + this.spec.seed * 2.3) +
        0.036 * Math.abs(u) * Math.sin(8.2 * ss + this.spec.seed * 1.7 + 1.3 * u));

    const normalOffset = cupProfile + wave;
    const radial = r + nr * normalOffset;
    const vertical = y + ny * normalOffset;

    const q = u * hw;
    const bend =
      this.spec.bend *
      Math.sin(ss * Math.PI * 1.25 + this.spec.seed * 0.9) *
      ss *
      (0.55 + 0.45 * ss);

    target.set(
      this.axisR.x * radial + this.axisSide.x * (q + bend),
      vertical,
      this.axisR.z * radial + this.axisSide.z * (q + bend),
    );
    return target;
  }

  /** Convert the s parameter into arc length along the centre line. */
  arcLengthAtS(s: number): number {
    const clamped = Math.min(1, Math.max(0, s));
    const f = clamped * this.arcSamples;
    const lo = Math.floor(f);
    const hi = Math.min(this.arcSamples, lo + 1);
    const t = f - lo;
    return this.cumulative[lo] + (this.cumulative[hi] - this.cumulative[lo]) * t;
  }

  /** Convert arc length along the centre line into the s parameter. */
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

  /** Orthonormal tangent frame at a surface point, aligned with the petal. */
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
      // Reading direction flows from the heart of the lily out along each petal vein.
      right.copy(ds);
      up.copy(du).addScaledVector(right, -du.dot(right)).normalize();
      normal.crossVectors(right, up).normalize();
    } else {
      // Concentric lines arc across the petal; the top of the letters points to its base.
      right.copy(du);
      up.copy(ds).multiplyScalar(-1).addScaledVector(right, ds.dot(right)).normalize();
      normal.crossVectors(right, up).normalize();
    }

    return {
      position: this.point(s, u),
      right,
      up,
      normal,
    };
  }

  /**
   * Frame for a vein line that keeps a constant physical offset `q` from the
   * centre line. As the petal narrows, the line converges towards the tip, so
   * the text itself bends gracefully with the silhouette.
   */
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

    return {
      position: base.position,
      right,
      up,
      normal,
    };
  }

  /** Physical width across the petal at s, including the lift of the cupped edges. */
  widthAt(s: number): number {
    return this.halfWidth(s) * 2.05;
  }
}
