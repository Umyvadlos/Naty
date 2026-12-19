import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { buildWordAtlas, type WordAtlas } from './three/atlas';
import type { FlowerStats } from './three/buildFlower';
import { Experience } from './components/Experience';
import { Controls, LanguagePanel } from './components/Overlay';
import type { ViewMode } from './types';

export default function App() {
  const [atlas, setAtlas] = useState<WordAtlas | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stats, setStats] = useState<FlowerStats | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('hero');
  const [replayToken, setReplayToken] = useState(0);
  const [cinematic, setCinematic] = useState(false);

  // Paint the word atlas (and make sure every bundled face is resolved)
  // before the WebGL scene mounts, so the first frame is already perfect.
  useEffect(() => {
    let cancelled = false;
    buildWordAtlas()
      .then((built) => {
        if (cancelled) {
          built.texture.dispose();
          return;
        }
        setAtlas(built);
      })
      .catch((error: unknown) => {
        console.error('[Kytice] Could not build the word atlas', error);
        setLoadError(error instanceof Error ? error.message : 'Unknown error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(
    () => () => {
      atlas?.texture.dispose();
    },
    [atlas],
  );

  const handleReplay = useCallback(() => {
    setViewMode('hero');
    setReplayToken((token) => token + 1);
  }, []);

  const handleToggleView = useCallback(() => {
    setViewMode((mode) => (mode === 'hero' ? 'macro' : 'hero'));
  }, []);

  const handleStats = useCallback((next: FlowerStats) => setStats(next), []);

  return (
    <main className={`app view-${viewMode} ${atlas ? 'is-loaded' : ''} ${cinematic ? 'is-cinematic' : ''}`}>
      <div
        className="canvas-wrap"
        role="img"
        aria-label="Three luminous lilies in a brown flowerpot with green leaves, built entirely from love notes in 120 languages"
      >
        {atlas && (
          <Canvas
            dpr={[1, 1.5]}
            gl={{
              antialias: false,
              alpha: false,
              stencil: false,
              powerPreference: 'high-performance',
              preserveDrawingBuffer: false,
            }}
            camera={{ fov: 36, near: 0.1, far: 80, position: [0, 1.4, 14.6] }}
            onCreated={({ gl }) => {
              gl.setClearColor(new THREE.Color('#000000'), 1);
            }}
          >
            <color attach="background" args={['#000000']} />
            <Suspense fallback={null}>
              <Experience
                atlas={atlas}
                replayToken={replayToken}
                viewMode={viewMode}
                onStats={handleStats}
                onCinematicChange={setCinematic}
              />
            </Suspense>
          </Canvas>
        )}
      </div>

      <div className="ambient-vignette" aria-hidden="true" />

      <LanguagePanel stats={stats} />
      {atlas && <Controls viewMode={viewMode} onToggleView={handleToggleView} onReplay={handleReplay} />}

      {loadError && (
        <div className="load-error" role="alert">
          <strong>The bloom could not open.</strong>
          <span>{loadError}</span>
          <button onClick={() => window.location.reload()}>Try again</button>
        </div>
      )}
    </main>
  );
}
