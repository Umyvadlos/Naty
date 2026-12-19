import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { SceneLayout } from '../three/layout';

/**
 * Luminous finishing: a wide, mipmapped bloom for the thousands of glowing
 * glyphs, a soft vignette pulling the eye towards the lily, and ACES tone
 * mapping so the HDR pinks roll off into pearly white instead of clipping.
 */
export function Post({ layout }: { layout: SceneLayout }) {
  const strength = layout.bloom;
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        mipmapBlur
        resolutionScale={0.5}
        intensity={0.74 * strength}
        luminanceThreshold={0.8}
        luminanceSmoothing={0.3}
        radius={0.72}
      />
      <Vignette eskil={false} offset={0.16} darkness={0.82} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
