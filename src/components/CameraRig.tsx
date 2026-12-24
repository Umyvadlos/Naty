import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { easeInOutCubic, type SceneLayout, type Vec3 } from '../three/layout';

export interface CameraApi {
  restartIntro: () => void;
}

interface CameraRigProps {
  controlsRef: RefObject<OrbitControlsImpl | null>;
  layout: SceneLayout;
  speciesId: string;
  replayToken: number;
  viewMode: 'hero' | 'macro';
  skipIntro: boolean;
  cameraApiRef: MutableRefObject<CameraApi | null>;
  /** Tells the UI when the wide flock choreography is on screen. */
  onCinematicChange?: (active: boolean) => void;
}

interface Transition {
  kind: 'intro' | 'morph';
  start: number;
  duration: number;
  fromPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toPos: THREE.Vector3;
  toTarget: THREE.Vector3;
}

const vec = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);

/**
 * Owns the opening camera dolly and the "step closer" macro move, while
 * leaving full orbit / pinch-zoom freedom to OrbitControls at all other times.
 */
export function CameraRig({
  controlsRef,
  layout,
  speciesId,
  replayToken,
  viewMode,
  skipIntro,
  cameraApiRef,
  onCinematicChange,
}: CameraRigProps) {
  const { camera } = useThree();
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const transitionRef = useRef<Transition | null>(null);
  const modeRef = useRef<'intro' | 'morph' | 'free'>('free');
  const prevViewRef = useRef(viewMode);
  const prevLayoutModeRef = useRef(layout.mode);
  const targetTmp = useRef(new THREE.Vector3());
  const lastReplayRef = useRef(replayToken);
  const prevSpeciesRef = useRef(speciesId);
  const initializedRef = useRef(false);
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const cinematicCallbackRef = useRef(onCinematicChange);
  cinematicCallbackRef.current = onCinematicChange;
  const cinematicRef = useRef(false);
  const setCinematic = (active: boolean) => {
    if (cinematicRef.current === active) return;
    cinematicRef.current = active;
    cinematicCallbackRef.current?.(active);
  };

  const startTransition = (
    kind: 'intro' | 'morph',
    fromPos: THREE.Vector3,
    fromTarget: THREE.Vector3,
    toPos: THREE.Vector3,
    toTarget: THREE.Vector3,
    duration: number,
  ) => {
    transitionRef.current = { kind, start: performance.now(), duration, fromPos, fromTarget, toPos, toTarget };
    modeRef.current = kind;
    camera.position.copy(fromPos);
    const controls = controlsRef.current;
    if (controls) {
      controls.target.copy(fromTarget);
      camera.lookAt(fromTarget);
    }
  };

  const startIntro = () => {
    const lay = layoutRef.current;
    // The language index steps aside while the whole flock ring is on stage.
    setCinematic(true);
    startTransition(
      'intro',
      vec(lay.introPosition),
      vec(lay.introTarget),
      vec(lay.heroPosition),
      vec(lay.heroTarget),
      8.6,
    );
  };

  // Initialise camera + controls once the OrbitControls instance exists.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const persp = camera as THREE.PerspectiveCamera;
    persp.fov = layoutRef.current.fov;
    persp.near = 0.1;
    // Far enough to see the whole flock ring from the wide establishing shot.
    persp.far = 180;
    persp.updateProjectionMatrix();

    if (skipIntro) {
      const lay = layoutRef.current;
      camera.position.fromArray(lay.heroPosition);
      controls.target.fromArray(lay.heroTarget);
      camera.lookAt(controls.target);
      controls.update();
      modeRef.current = 'free';
    } else {
      startIntro();
    }
    initializedRef.current = true;

    const onStart = () => {
      // The moment a visitor drags, scrolls or pinches, hand over control immediately.
      if (modeRef.current !== 'free') {
        transitionRef.current = null;
        modeRef.current = 'free';
        setCinematic(false);
      }
    };
    controls.addEventListener('start', onStart);

    cameraApiRef.current = {
      restartIntro: () => {
        if (skipIntro) {
          // A direct deep-link (?t=...) still replays the bloom, without forcing the dolly.
          const lay = layoutRef.current;
          const toPos = viewModeRef.current === 'macro' ? vec(lay.macroPosition) : vec(lay.heroPosition);
          const toTarget = viewModeRef.current === 'macro' ? vec(lay.macroTarget) : vec(lay.heroTarget);
          startTransition('morph', camera.position.clone(), controls.target.clone(), toPos, toTarget, 1.4);
        } else {
          startIntro();
        }
      },
    };

    return () => {
      controls.removeEventListener('start', onStart);
      cameraApiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  // "Step closer" / "Step back" morph between the editorial hero view and a macro view.
  useEffect(() => {
    if (prevViewRef.current === viewMode) return;
    prevViewRef.current = viewMode;
    if (!initializedRef.current) return;
    if (modeRef.current === 'intro' && viewMode === 'hero') return;
    const controls = controlsRef.current;
    if (!controls) return;
    const lay = layoutRef.current;
    const toPos = viewMode === 'macro' ? vec(lay.macroPosition) : vec(lay.heroPosition);
    const toTarget = viewMode === 'macro' ? vec(lay.macroTarget) : vec(lay.heroTarget);
    startTransition('morph', camera.position.clone(), controls.target.clone(), toPos, toTarget, 1.85);
  }, [viewMode, camera, controlsRef]);

  // If the viewport crosses a layout family, gracefully re-frame the current view.
  useEffect(() => {
    if (prevLayoutModeRef.current === layout.mode) return;
    prevLayoutModeRef.current = layout.mode;
    const controls = controlsRef.current;
    if (!controls || !initializedRef.current) return;
    if (modeRef.current === 'intro') return;
    const toPos = viewModeRef.current === 'macro' ? vec(layout.macroPosition) : vec(layout.heroPosition);
    const toTarget = viewModeRef.current === 'macro' ? vec(layout.macroTarget) : vec(layout.heroTarget);
    startTransition('morph', camera.position.clone(), controls.target.clone(), toPos, toTarget, 0.9);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.mode]);

  // Replay resets the camera to the opening dolly.
  useEffect(() => {
    if (replayToken === lastReplayRef.current) return;
    lastReplayRef.current = replayToken;
    const controls = controlsRef.current;
    if (!controls || !initializedRef.current) return;
    if (skipIntro) {
      const lay = layoutRef.current;
      startTransition(
        'morph',
        camera.position.clone(),
        controls.target.clone(),
        vec(lay.heroPosition),
        vec(lay.heroTarget),
        1.2,
      );
    } else {
      startIntro();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayToken]);

  // Switching flower gently glides the camera to the new species' hero framing.
  useEffect(() => {
    if (prevSpeciesRef.current === speciesId) return;
    prevSpeciesRef.current = speciesId;
    const controls = controlsRef.current;
    if (!controls || !initializedRef.current) return;
    transitionRef.current = null;
    modeRef.current = 'free';
    setCinematic(false);
    const lay = layoutRef.current;
    const macro = viewModeRef.current === 'macro';
    startTransition(
      'morph',
      camera.position.clone(),
      controls.target.clone(),
      vec(macro ? lay.macroPosition : lay.heroPosition),
      vec(macro ? lay.macroTarget : lay.heroTarget),
      1.65,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speciesId]);

  useFrame(() => {
    const transition = transitionRef.current;
    const controls = controlsRef.current;
    if (!transition || !controls) return;
    // Durations are authored in seconds; the clock runs in milliseconds.
    const raw = Math.min(1, Math.max(0, (performance.now() - transition.start) / (transition.duration * 1000)));
    // The intro lingers at the elevated overview while the flocks circle and
    // sweep in, then glides down to the hero framing as the last birds land.
    const introHeld = Math.min(1, Math.max(0, (raw - 0.2) / 0.8));
    const k = easeInOutCubic(transition.kind === 'intro' ? introHeld : raw);
    camera.position.lerpVectors(transition.fromPos, transition.toPos, k);
    targetTmp.current.lerpVectors(transition.fromTarget, transition.toTarget, k);
    controls.target.copy(targetTmp.current);
    camera.lookAt(targetTmp.current);
    // Bring the language index back as the camera closes in on the blooms.
    if (transition.kind === 'intro' && raw > 0.82) setCinematic(false);
    if (raw >= 1) {
      transitionRef.current = null;
      modeRef.current = 'free';
      setCinematic(false);
    }
  });

  return null;
}
