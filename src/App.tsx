import { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { buildWordAtlas, type WordAtlas } from './three/atlas';
import type { FlowerStats } from './three/buildFlower';
import { getSpecies, isSpeciesId, type SpeciesId } from './three/species';
import { Experience } from './components/Experience';
import { Controls, FlightSwitch, LanguagePanel, SpeciesSwitch } from './components/Overlay';
import type { FlightMode, ViewMode } from './types';

function readInitialSpecies(): SpeciesId {
  if (typeof window === 'undefined') return 'lily';
  const raw = new URLSearchParams(window.location.search).get('flower');
  return isSpeciesId(raw) ? raw : 'lily';
}

function readInitialFlight(): FlightMode {
  if (typeof window === 'undefined') return 'birds';
  const raw = new URLSearchParams(window.location.search).get('flight');
  return raw === 'stars' || raw === 'jeeps' ? raw : 'birds';
}

export default function App() {
  const [atlas, setAtlas] = useState<WordAtlas | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stats, setStats] = useState<FlowerStats | null>(null);
  const [speciesId, setSpeciesId] = useState<SpeciesId>(readInitialSpecies);
  const [flightMode, setFlightMode] = useState<FlightMode>(readInitialFlight);
  const [viewMode, setViewMode] = useState<ViewMode>('hero');
  const [replayToken, setReplayToken] = useState(0);
  const [cinematic, setCinematic] = useState(false);
  const species = getSpecies(speciesId);

  // Keep the document title, description and canvas label in step with the flower.
  useEffect(() => {
    document.title = species.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', species.ariaLabel);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', species.title);
  }, [species]);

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

  const handleSpeciesChange = useCallback(
    (next: SpeciesId) => {
      if (next === speciesId) return;
      setSpeciesId(next);
      setViewMode('hero');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('flower', next);
        window.history.replaceState(null, '', url);
      }
    },
    [speciesId],
  );

  const handleFlightChange = useCallback(
    (next: FlightMode) => {
      if (next === flightMode) return;
      setFlightMode(next);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (next === 'birds') url.searchParams.delete('flight');
        else url.searchParams.set('flight', next);
        window.history.replaceState(null, '', url);
      }
      // Replay so the chosen carriers are immediately shown weaving the bloom.
      setViewMode('hero');
      setReplayToken((token) => token + 1);
    },
    [flightMode],
  );

  const handleStats = useCallback((next: FlowerStats) => setStats(next), []);

  return (
    <main className={`app view-${viewMode} ${atlas ? 'is-loaded' : ''} ${cinematic ? 'is-cinematic' : ''}`}>
      <div className="canvas-wrap" role="img" aria-label={species.ariaLabel}>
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
                speciesId={speciesId}
                flightMode={flightMode}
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
      {atlas && (
        <div className="stage-switch">
          <SpeciesSwitch speciesId={speciesId} onChange={handleSpeciesChange} />
          <FlightSwitch flightMode={flightMode} onChange={handleFlightChange} />
        </div>
      )}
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
