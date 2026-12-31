import * as THREE from 'three';
import {
  BlendFunction,
  BloomEffect,
  ChromaticAberrationEffect,
  Effect,
  EffectComposer,
  EffectPass,
  RenderPass,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';

const WARMTH_FRAGMENT_SHADER = /* glsl */ `
uniform float uWarmth;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float w = clamp(uWarmth, 0.0, 1.0);
  vec3 c = inputColor.rgb;
  // Crisp cold blizzard exterior vs warm Car-1 stove interior grading.
  vec3 coolGrade = vec3(0.97, 0.99, 1.03);
  vec3 warmGrade = vec3(1.08, 1.02, 0.91);
  vec3 grade = mix(coolGrade, warmGrade, w);
  // Subtle warm lift in midtones/shadows when indoors near the stove.
  vec3 lift = vec3(0.018, 0.008, -0.006) * w;
  outputColor = vec4(max(c * grade + lift, vec3(0.0)), inputColor.a);
}
`;

class WarmthGradeEffect extends Effect {
  constructor() {
    super('WarmthGradeEffect', WARMTH_FRAGMENT_SHADER, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([['uWarmth', new THREE.Uniform(0.0)]]),
    });
  }

  setWarmth(value) {
    const u = this.uniforms.get('uWarmth');
    if (u) u.value = value;
  }
}

/**
 * Creates a single-pass cinematic post-processing pipeline for Arktrain.
 * Falls back cleanly to `renderer.render(scene, camera)` if WebGL/composer fails or is disabled.
 *
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 */
export function createPostFX(renderer, scene, camera) {
  const BASE_BLOOM_INTENSITY = 1.15;
  const BASE_VIGNETTE_DARKNESS = 0.52;

  let enabled = true;
  let failed = false;
  let composer = null;
  let bloomEffect = null;
  let vignetteEffect = null;
  let chromaEffect = null;
  let warmthEffect = null;

  let chromaPulse = 0;
  let bloomPulse = 0;
  let targetWarmth = 0;
  let currentWarmth = 0;

  try {
    const isWebGL2 = Boolean(renderer?.capabilities?.isWebGL2);
    composer = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: isWebGL2 ? 4 : 0,
    });

    const renderPass = new RenderPass(scene, camera);

    bloomEffect = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: 0.78,
      luminanceSmoothing: 0.14,
      intensity: BASE_BLOOM_INTENSITY,
      radius: 0.62,
    });

    chromaEffect = new ChromaticAberrationEffect({
      offset: new THREE.Vector2(0, 0),
      radialModulation: true,
      modulationOffset: 0.22,
    });

    warmthEffect = new WarmthGradeEffect();

    vignetteEffect = new VignetteEffect({
      offset: 0.34,
      darkness: BASE_VIGNETTE_DARKNESS,
    });

    const toneMappingEffect = new ToneMappingEffect({
      mode: ToneMappingMode.ACES_FILMIC,
    });

    // Single merged EffectPass for high laptop FPS.
    const effectPass = new EffectPass(
      camera,
      bloomEffect,
      chromaEffect,
      warmthEffect,
      vignetteEffect,
      toneMappingEffect
    );

    composer.addPass(renderPass);
    composer.addPass(effectPass);

    const size = new THREE.Vector2();
    renderer.getSize(size);
    if (size.x > 0 && size.y > 0) {
      composer.setSize(size.x, size.y, false);
    }
  } catch (err) {
    failed = true;
    composer = null;
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('[arktrain/postfx] Falling back to direct renderer:', err);
    }
  }

  function updateDynamicParams(dt) {
    // Exponential damping for smooth, frame-rate independent decay.
    if (chromaPulse > 1e-5) {
      chromaPulse *= Math.exp(-9.5 * dt);
      if (chromaPulse < 1e-5) chromaPulse = 0;
    }

    if (bloomPulse > 1e-4) {
      bloomPulse *= Math.exp(-6.5 * dt);
      if (bloomPulse < 1e-4) bloomPulse = 0;
    }

    currentWarmth += (targetWarmth - currentWarmth) * (1 - Math.exp(-5.0 * dt));

    if (chromaEffect) {
      chromaEffect.offset.set(chromaPulse, chromaPulse * 0.62);
    }
    if (bloomEffect) {
      bloomEffect.intensity = BASE_BLOOM_INTENSITY + bloomPulse + currentWarmth * 0.16;
    }
    if (warmthEffect) {
      warmthEffect.setWarmth(currentWarmth);
    }
    if (vignetteEffect) {
      vignetteEffect.darkness =
        BASE_VIGNETTE_DARKNESS + currentWarmth * 0.06 + Math.min(chromaPulse * 8.0, 0.14);
    }
  }

  function render(dt = 0.016) {
    const safeDt = Math.min(Math.max(Number.isFinite(dt) ? dt : 0.016, 0), 0.1);
    updateDynamicParams(safeDt);

    if (!enabled || failed || !composer) {
      renderer.render(scene, camera);
      return;
    }

    try {
      composer.render(safeDt);
    } catch (err) {
      failed = true;
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[arktrain/postfx] Render error, falling back to direct renderer:', err);
      }
      renderer.render(scene, camera);
    }
  }

  function setSize(w, h) {
    if (!composer || failed) return;
    if (!(w > 0 && h > 0)) return;
    try {
      composer.setSize(w, h, false);
    } catch {
      // Ignore transient resize errors.
    }
  }

  function pulseChroma(amount = 0.008) {
    const raw = Math.max(0, Number(amount) || 0);
    // Support both UV-space offsets (<= 0.05) and normalized 0..1 intensity values.
    const uvAmount = raw > 0.05 ? raw * 0.012 : raw;
    chromaPulse = Math.min(Math.max(chromaPulse, uvAmount), 0.026);
  }

  function pulseBloom(amount = 0.6) {
    const val = Math.max(0, Number(amount) || 0);
    bloomPulse = Math.min(Math.max(bloomPulse, val), 2.2);
  }

  function setIndoorWarmth(amount = 0) {
    const val = Number(amount);
    targetWarmth = Number.isFinite(val) ? Math.min(Math.max(val, 0), 1) : 0;
  }

  function setEnabled(on) {
    enabled = Boolean(on);
  }

  function dispose() {
    if (composer) {
      try {
        composer.dispose();
      } catch {
        // Ignore disposal errors.
      }
      composer = null;
    }
  }

  return {
    render,
    setSize,
    pulseChroma,
    pulseBloom,
    setIndoorWarmth,
    setEnabled,
    dispose,
  };
}
