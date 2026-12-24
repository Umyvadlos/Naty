import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { WordAtlas } from '../three/atlas';
import { buildBouquet, type BouquetBuild, type FlowerRun, type FlowerStats } from '../three/buildFlower';
import {
  clamp01,
  getFlowerPlacements,
  getSceneLayout,
  type FlowerPlacement,
  type SceneLayout,
} from '../three/layout';
import { smoothstep } from '../three/petals';
import { wordFragmentShader, wordVertexShader } from '../three/shaders';
import type { SpeciesId } from '../three/species';
import { CameraRig, type CameraApi } from './CameraRig';
import { Pollen } from './Pollen';
import { Post } from './Post';
import type { FlightMode, ViewMode } from '../types';

interface ExperienceProps {
  atlas: WordAtlas;
  speciesId: SpeciesId;
  flightMode: FlightMode;
  replayToken: number;
  viewMode: ViewMode;
  onStats: (stats: FlowerStats) => void;
  onCinematicChange?: (active: boolean) => void;
}

const MAX_DPR = 1.5;

/**
 * Watches frame rate once the opening shader compile has settled, drops the
 * render resolution if the GPU struggles, and restores it when there is headroom.
 */
function AdaptiveQuality() {
  const setDpr = useThree((state) => state.setDpr);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Ignore the first few seconds: shader compilation and the first frame are
    // not representative of steady-state playback.
    const id = window.setTimeout(() => setReady(true), 3500);
    return () => window.clearTimeout(id);
  }, []);

  if (!ready) return null;
  return (
    <PerformanceMonitor
      iterations={6}
      ms={300}
      factor={1}
      onDecline={() => setDpr(1)}
      onIncline={() =>
        setDpr(Math.min(MAX_DPR, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1))
      }
    />
  );
}

interface SingleFlowerProps {
  run: FlowerRun;
  placement: FlowerPlacement;
  material: THREE.ShaderMaterial;
  startRef: MutableRefObject<number>;
  replayToken: number;
  index: number;
}

/** One lily: the bloom tilts and slowly turns while its stem hangs upright. */
function SingleFlower({ run, placement, material, startRef, replayToken, index }: SingleFlowerProps) {
  const tiltRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const spinAngleRef = useRef(0);
  const lastTimeRef = useRef(performance.now());

  useEffect(() => {
    if (replayToken === 0) return;
    spinAngleRef.current = 0;
    lastTimeRef.current = performance.now();
    if (spinRef.current) spinRef.current.rotation.y = 0;
  }, [replayToken]);

  useFrame(() => {
    const now = performance.now();
    const delta = Math.min(0.06, Math.max(0, (now - lastTimeRef.current) / 1000));
    lastTimeRef.current = now;
    const elapsed = (now - startRef.current) / 1000;

    // The blooms wait until the last flock has landed, then turn almost imperceptibly slowly.
    spinAngleRef.current += delta * placement.spinSpeed * smoothstep(7.2, 10.4, elapsed);
    if (spinRef.current) spinRef.current.rotation.y = spinAngleRef.current;
    if (tiltRef.current) {
      tiltRef.current.rotation.x = placement.tiltX + Math.sin(elapsed * 0.22 + index * 1.7) * 0.016;
      tiltRef.current.rotation.z = placement.rollZ + Math.sin(elapsed * 0.17 + 0.9 + index * 1.3) * 0.014;
    }
  });

  return (
    <group>
      <group
        ref={tiltRef}
        position={placement.position}
        scale={placement.scale}
        rotation={[placement.tiltX, 0, placement.rollZ]}
      >
        <group ref={spinRef}>
          <mesh geometry={run.flowerGeometry} material={material} frustumCulled={false} />
        </group>
      </group>
      <group position={placement.position} scale={placement.scale}>
        <mesh geometry={run.stemGeometry} material={material} frustumCulled={false} />
      </group>
    </group>
  );
}

interface FlowerMeshesProps {
  bouquet: BouquetBuild;
  material: THREE.ShaderMaterial;
  placements: FlowerPlacement[];
  startRef: MutableRefObject<number>;
  replayToken: number;
}

function FlowerMeshes({ bouquet, material, placements, startRef, replayToken }: FlowerMeshesProps) {
  return (
    <>
      {bouquet.flowers.map((run, index) => {
        const placement = placements[index];
        if (!placement) return null;
        return (
          <SingleFlower
            key={index}
            index={index}
            run={run}
            placement={placement}
            material={material}
            startRef={startRef}
            replayToken={replayToken}
          />
        );
      })}
    </>
  );
}

function readInitialOffset() {
  if (typeof window === 'undefined') return 0;
  const raw = new URLSearchParams(window.location.search).get('t');
  if (!raw) return 0;
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? Math.min(60, Math.max(0, value)) : 0;
}

export function Experience({
  atlas,
  speciesId,
  flightMode,
  replayToken,
  viewMode,
  onStats,
  onCinematicChange,
}: ExperienceProps) {
  const { size } = useThree();
  const layout = useMemo(
    () => getSceneLayout(size.width, size.height, speciesId),
    [size.width, size.height, speciesId],
  );
  const placements = useMemo(() => getFlowerPlacements(layout, speciesId), [layout, speciesId]);
  const bouquet = useMemo(() => buildBouquet(atlas, speciesId), [atlas, speciesId]);
  const initialOffset = useMemo(readInitialOffset, []);
  const skipIntro = initialOffset >= 7.8;
  const startRef = useRef(performance.now() - initialOffset * 1000);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const cameraApiRef = useRef<CameraApi | null>(null);
  const lastReplayRef = useRef(replayToken);
  const lastSpeciesRef = useRef(speciesId);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uAtlas: { value: atlas.texture },
          uTime: { value: 0 },
          uAssemble: { value: 0 },
          uEmergeTime: { value: -1 },
          uDetachLive: { value: 0 },
          uStars: { value: flightMode === 'stars' ? 1 : 0 },
          uJeeps: { value: flightMode === 'jeeps' ? 1 : 0 },
        },
        vertexShader: wordVertexShader,
        fragmentShader: wordFragmentShader,
        transparent: true,
        depthWrite: true,
        depthTest: true,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    [atlas],
  );

  useEffect(() => {
    onStats(bouquet.stats);
  }, [bouquet, onStats]);

  useEffect(() => {
    material.uniforms.uStars.value = flightMode === 'stars' ? 1 : 0;
    material.uniforms.uJeeps.value = flightMode === 'jeeps' ? 1 : 0;
  }, [flightMode, material]);

  // Replay: wind the whole timeline back to zero. The CameraRig watches replayToken too.
  useEffect(() => {
    if (replayToken === lastReplayRef.current) return;
    lastReplayRef.current = replayToken;
    startRef.current = performance.now();
    const u = material.uniforms;
    u.uTime.value = 0;
    u.uAssemble.value = 0;
    u.uEmergeTime.value = -1;
    u.uDetachLive.value = 0;
  }, [replayToken, material]);

  // Switching flower: the freshly chosen bloom is already fully woven, so it
  // appears complete while the camera glides over to its framing. Replay brings
  // the flock choreography for this flower back any time.
  useEffect(() => {
    if (lastSpeciesRef.current === speciesId) return;
    lastSpeciesRef.current = speciesId;
    startRef.current = performance.now() - 10_700;
    const u = material.uniforms;
    u.uTime.value = 10.7;
    u.uAssemble.value = 1;
    u.uEmergeTime.value = 10.5;
    u.uDetachLive.value = 1;
  }, [speciesId, material]);

  useFrame(() => {
    const elapsed = (performance.now() - startRef.current) / 1000;
    const u = material.uniforms;
    u.uTime.value = elapsed;
    u.uEmergeTime.value = elapsed - 0.2;
    // Birds, stars or jeeps appear, circle, and sweep into the blooms over ~6 seconds.
    u.uAssemble.value = clamp01((elapsed - 1.1) / 6.2);
    u.uDetachLive.value = smoothstep(8.0, 9.6, elapsed);
  });

  return (
    <>
      <CameraRig
        controlsRef={controlsRef}
        layout={layout}
        speciesId={speciesId}
        replayToken={replayToken}
        viewMode={viewMode}
        skipIntro={skipIntro}
        cameraApiRef={cameraApiRef}
        onCinematicChange={onCinematicChange}
      />
      <AdaptiveQuality />
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        rotateSpeed={0.55}
        zoomSpeed={0.75}
        minDistance={layout.minDistance}
        maxDistance={layout.maxDistance}
        minPolarAngle={layout.minPolarAngle}
        maxPolarAngle={layout.maxPolarAngle}
      />
      <FlowerMeshes
        key={speciesId}
        bouquet={bouquet}
        material={material}
        placements={placements}
        startRef={startRef}
        replayToken={replayToken}
      />
      {/* The pot and its leaves sit upright beneath the blooms. */}
      <group position={layout.flowerPosition} scale={layout.flowerScale}>
        <mesh geometry={bouquet.arrangementGeometry} material={material} frustumCulled={false} />
      </group>
      <Pollen startRef={startRef} layout={layout} replayToken={replayToken} />
      <Post layout={layout} />
    </>
  );
}
