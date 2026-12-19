import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mulberry32 } from '../data/languages';
import { smoothstep } from '../three/petals';
import { pollenFragmentShader, pollenVertexShader } from '../three/shaders';
import type { SceneLayout } from '../three/layout';

const POLLEN_COUNT = 760;
const TAU = Math.PI * 2;

const POLLEN_COLORS = ['#ffd7e6', '#ffb1d0', '#fff1e4', '#f4d39c', '#ffe4ef', '#ffeccf'].map((hex) => {
  const c = new THREE.Color(hex);
  return [c.r * 1.55, c.g * 1.5, c.b * 1.55] as [number, number, number];
});

function buildPollenGeometry() {
  const rng = mulberry32(0x9011e5);
  const positions = new Float32Array(POLLEN_COUNT * 3);
  const colors = new Float32Array(POLLEN_COUNT * 3);
  const sizes = new Float32Array(POLLEN_COUNT);
  const phases = new Float32Array(POLLEN_COUNT);
  const speeds = new Float32Array(POLLEN_COUNT);
  const radii = new Float32Array(POLLEN_COUNT);
  const opacities = new Float32Array(POLLEN_COUNT);

  for (let i = 0; i < POLLEN_COUNT; i++) {
    const i3 = i * 3;
    const insideBloom = rng() < 0.6;
    let x: number;
    let y: number;
    let z: number;
    if (insideBloom) {
      // Pollen drifting in the cup, between petals and around the stamens.
      const phi = rng() * TAU;
      const radius = 0.14 + Math.pow(rng(), 0.72) * 2.75;
      x = Math.sin(phi) * radius;
      z = Math.cos(phi) * radius * 1.08;
      y = -0.15 + Math.pow(rng(), 0.82) * 2.45 + 0.16 * Math.sin(phi * 3.0 + radius);
    } else {
      // A loose halo of motes floating around the whole composition.
      x = (rng() - 0.5) * 8.4;
      y = -1.6 + rng() * 5.4;
      z = (rng() - 0.5) * 4.4 + 0.3;
    }
    positions.set([x, y, z], i3);

    const tint = rng();
    const paletteIndex = tint < 0.32 ? 0 : tint < 0.52 ? 1 : tint < 0.76 ? 2 : tint < 0.9 ? 3 : tint < 0.96 ? 4 : 5;
    const c = POLLEN_COLORS[paletteIndex];
    colors.set(c, i3);

    const sizeRoll = rng();
    let size: number;
    if (sizeRoll < 0.72) size = 1.1 + Math.pow(rng(), 2.1) * 2.9;
    else if (sizeRoll < 0.95) size = 4.0 + rng() * 3.8;
    else size = 7.8 + rng() * 5.4;
    sizes[i] = size;
    phases[i] = rng();
    speeds[i] = 0.35 + rng() * 1.25;
    radii[i] = 0.5 + rng() * 2.1;
    opacities[i] = 0.3 + rng() * 0.65;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
  geometry.setAttribute('aOpacity', new THREE.BufferAttribute(opacities, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 12);
  return geometry;
}

interface PollenProps {
  startRef: MutableRefObject<number>;
  layout: SceneLayout;
  replayToken: number;
}

/**
 * Luminous pollen dust — additive points only. These motes add atmosphere and
 * depth between the words; they never contribute to the shape of the flower.
 */
export function Pollen({ startRef, layout, replayToken }: PollenProps) {
  const { gl } = useThree();
  const geometry = useMemo(buildPollenGeometry, []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uReveal: { value: 0 },
          uPixelRatio: { value: 1 },
        },
        vertexShader: pollenVertexShader,
        fragmentShader: pollenFragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );

  useFrame(() => {
    const elapsed = (performance.now() - startRef.current) / 1000;
    material.uniforms.uTime.value = elapsed;
    material.uniforms.uReveal.value = smoothstep(0.15, 2.1, elapsed) * (0.65 + 0.35 * smoothstep(4.6, 7.6, elapsed));
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  void replayToken;

  return (
    <group
      position={layout.flowerPosition}
      rotation={[layout.flowerTilt, 0, 0]}
      scale={layout.flowerScale * layout.pollenScale}
    >
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}
