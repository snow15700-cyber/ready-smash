import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);

function toVec3(v, fallback = new THREE.Vector3()) {
  if (!v) return fallback.clone();
  if (v instanceof THREE.Vector3) return v.clone();
  return new THREE.Vector3(
    Number(v.x) || 0,
    Number(v.y) || 0,
    Number(v.z) || 0
  );
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutExpo(t) {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

// ---------------------------------------------------------------------------
// Procedural GLSL Shaders (00GameDevs-VFX-Library style, zero textures)
// ---------------------------------------------------------------------------

const BEAM_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BEAM_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;
uniform float uTime;

varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float fade = 1.0 - smoothstep(0.15, 1.0, uProgress);
  float fresnel = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float core = pow(clamp(fresnel, 0.0, 1.0), 1.35);

  // Flowing energy pulses along beam axis.
  float flow = 0.72 + 0.28 * sin(vUv.y * 28.0 - uTime * 42.0);
  float endFade = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.92, vUv.y);

  vec3 col = mix(uColor * 1.9, vec3(2.8, 2.75, 2.65), pow(core, 2.4)) * flow;
  float alpha = core * endFade * fade;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const LIGHTNING_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LIGHTNING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;
uniform float uTime;

varying vec2 vUv;

float hash(float n) {
  return fract(sin(n) * 43758.5453123);
}

void main() {
  float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
  float core = pow(clamp(across, 0.0, 1.0), 1.6);
  float hotCore = pow(clamp(across, 0.0, 1.0), 4.5);

  // High-frequency electric flicker & dissolve along bolt.
  float flicker = 0.65 + 0.35 * sin(uTime * 95.0 + vUv.x * 22.0);
  float segNoise = hash(floor(vUv.x * 18.0) + floor(uTime * 28.0));
  float dissolve = smoothstep(uProgress * 1.15 - 0.15, uProgress * 1.15 + 0.12, segNoise * 0.45 + 0.55);
  float fade = (1.0 - smoothstep(0.35, 1.0, uProgress)) * (0.45 + 0.55 * dissolve);

  vec3 col = mix(uColor * 2.4, vec3(3.2, 3.0, 3.6), hotCore) * flicker;
  float alpha = core * fade;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const SHOCKWAVE_RING_VERT = /* glsl */ `
varying vec2 vUv;
varying vec2 vLocal;
void main() {
  vUv = uv;
  vLocal = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHOCKWAVE_RING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;
uniform float uJagged;

varying vec2 vUv;
varying vec2 vLocal;

void main() {
  float r = length(vLocal);
  float ang = atan(vLocal.y, vLocal.x);
  float spike = 1.0 + uJagged * (0.06 * sin(ang * 14.0) + 0.04 * cos(ang * 23.0));
  float nr = r * spike;

  // Sharp leading rim + soft trailing tail.
  float outer = 1.0 - smoothstep(0.92, 1.02, nr);
  float inner = smoothstep(0.58 + uProgress * 0.22, 0.94, nr);
  float band = outer * inner;

  float hotEdge = smoothstep(0.84, 0.97, nr) * outer;
  float fade = 1.0 - smoothstep(0.25, 1.0, uProgress);

  vec3 col = mix(uColor * 1.9, vec3(2.8, 2.7, 2.5), hotEdge * 0.7);
  float alpha = band * fade;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const SHOCKWAVE_DOME_VERT = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vViewDir;
varying float vHeight;

void main() {
  vHeight = clamp(position.y, 0.0, 1.0);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const SHOCKWAVE_DOME_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;

varying vec3 vNormalView;
varying vec3 vViewDir;
varying float vHeight;

void main() {
  float rim = 1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(rim, 0.0, 1.0), 2.1);
  float baseGlow = smoothstep(0.65, 0.0, vHeight) * 0.45;
  float fade = (1.0 - smoothstep(0.1, 1.0, uProgress)) * 0.72;

  vec3 col = uColor * 1.75 + vec3(0.45) * pow(rim, 3.5);
  float alpha = (fresnel + baseGlow) * fade;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const MUZZLE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const MUZZLE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;

varying vec2 vUv;

void main() {
  // vUv.y runs from muzzle base (0) to tip (1); vUv.x across fin width (0..1).
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float taper = smoothstep(1.0, 0.05, vUv.y);
  float shape = pow(clamp(across * taper, 0.0, 1.0), 1.35);

  float hotBase = smoothstep(0.55, 0.0, vUv.y) * pow(across, 2.0);
  float fade = 1.0 - smoothstep(0.2, 1.0, uProgress);

  vec3 col = mix(uColor * 2.2, vec3(3.2, 3.0, 2.6), hotBase);
  float alpha = shape * fade;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

const STOVE_FIRE_VERT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;

varying vec2 vUv;
varying float vHeight;

void main() {
  vUv = uv;
  vHeight = clamp(position.y / 0.92, 0.0, 1.0);

  vec3 pos = position;
  float sway = vHeight * vHeight * 0.12 * uIntensity;
  pos.x += sin(uTime * 7.5 + position.y * 5.0) * sway;
  pos.z += cos(uTime * 6.2 + position.y * 4.5 + 1.3) * sway;
  float pulse = 1.0 + 0.08 * sin(uTime * 13.0 + position.y * 8.0);
  pos.xz *= pulse;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const STOVE_FIRE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uIntensity;

varying vec2 vUv;
varying float vHeight;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vec2(vUv.x * 3.0, vHeight * 2.6 - uTime * 2.8);
  float n = fbm(uv);
  float n2 = fbm(uv * 1.9 - vec2(0.0, uTime * 1.7));

  float flameMask = (1.0 - vHeight) * 1.25 + (n * 0.65 + n2 * 0.35) - 0.52;
  float alpha = smoothstep(0.02, 0.42, flameMask) * smoothstep(1.0, 0.72, vHeight);

  // Blackbody fire palette: white-yellow core -> orange -> deep amber-red tip.
  vec3 deepRed = vec3(1.15, 0.22, 0.03);
  vec3 orange  = vec3(2.25, 0.82, 0.12);
  vec3 hotCore = vec3(3.10, 2.55, 1.35);

  float heat = clamp(flameMask * 1.35, 0.0, 1.0);
  vec3 col = mix(deepRed, orange, smoothstep(0.05, 0.55, heat));
  col = mix(col, hotCore, smoothstep(0.55, 0.95, heat));

  float finalAlpha = clamp(alpha * uIntensity, 0.0, 1.0);
  if (finalAlpha < 0.01) discard;
  gl_FragColor = vec4(col * finalAlpha, finalAlpha);
}
`;

const EMBER_VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;

varying float vAlpha;

void main() {
  vAlpha = aAlpha;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (210.0 / max(-mvPos.z, 0.5));
  gl_Position = projectionMatrix * mvPos;
}
`;

const EMBER_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;

void main() {
  vec2 d = gl_PointCoord - vec2(0.5);
  float r = length(d);
  if (r > 0.5) discard;
  float soft = pow(1.0 - r * 2.0, 1.8);
  vec3 col = mix(uColor * 2.2, vec3(3.0, 2.6, 1.6), soft);
  float alpha = soft * vAlpha;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

// ---------------------------------------------------------------------------
// Helpers for procedural lightning geometry & damage number canvas textures
// ---------------------------------------------------------------------------

function buildJaggedPoints(from, to, segments, jitterScale) {
  const pts = [from.clone()];
  const delta = to.clone().sub(from);
  const len = Math.max(delta.length(), 0.001);
  const dir = delta.clone().divideScalar(len);

  // Build orthonormal basis perpendicular to bolt axis.
  const ref = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP;
  const sideA = new THREE.Vector3().crossVectors(dir, ref).normalize();
  const sideB = new THREE.Vector3().crossVectors(dir, sideA).normalize();

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const envelope = Math.sin(t * Math.PI); // 0 at ends, 1 in middle
    const amp = jitterScale * envelope;
    const p = from.clone().lerp(to, t);
    p.addScaledVector(sideA, (Math.random() * 2 - 1) * amp);
    p.addScaledVector(sideB, (Math.random() * 2 - 1) * amp);
    pts.push(p);
  }
  pts.push(to.clone());
  return pts;
}

function buildCrossedRibbonGeometry(points, halfWidth) {
  // Two orthogonal ribbons along the polyline so the bolt has 3D thickness from any angle.
  const segCount = points.length - 1;
  const vertsPerRibbon = points.length * 2;
  const positions = new Float32Array(vertsPerRibbon * 2 * 3);
  const uvs = new Float32Array(vertsPerRibbon * 2 * 2);
  const indices = [];

  const tangent = new THREE.Vector3();
  const side1 = new THREE.Vector3();
  const side2 = new THREE.Vector3();

  for (let r = 0; r < 2; r++) {
    const vOffset = r * vertsPerRibbon;
    for (let i = 0; i < points.length; i++) {
      if (i === 0) {
        tangent.subVectors(points[1], points[0]);
      } else if (i === points.length - 1) {
        tangent.subVectors(points[i], points[i - 1]);
      } else {
        tangent.subVectors(points[i + 1], points[i - 1]);
      }
      if (tangent.lengthSq() < 1e-8) tangent.set(0, 0, 1);
      tangent.normalize();

      const ref = Math.abs(tangent.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP;
      side1.crossVectors(tangent, ref).normalize();
      side2.crossVectors(tangent, side1).normalize();

      const perp = r === 0 ? side1 : side2;
      const t = i / Math.max(segCount, 1);
      const w = halfWidth * (0.45 + 0.55 * Math.sin(t * Math.PI));

      const p = points[i];
      const idx0 = (vOffset + i * 2) * 3;
      const idx1 = (vOffset + i * 2 + 1) * 3;

      positions[idx0] = p.x - perp.x * w;
      positions[idx0 + 1] = p.y - perp.y * w;
      positions[idx0 + 2] = p.z - perp.z * w;

      positions[idx1] = p.x + perp.x * w;
      positions[idx1 + 1] = p.y + perp.y * w;
      positions[idx1 + 2] = p.z + perp.z * w;

      const uv0 = (vOffset + i * 2) * 2;
      const uv1 = (vOffset + i * 2 + 1) * 2;
      uvs[uv0] = t;
      uvs[uv0 + 1] = 0;
      uvs[uv1] = t;
      uvs[uv1 + 1] = 1;

      if (i < segCount) {
        const a = vOffset + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createDmgCanvasTexture(amount, isCrit, label) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const text = Number.isFinite(Number(amount))
    ? String(Math.round(Number(amount)))
    : String(amount ?? '');

  if (label) {
    ctx.font = '900 24px Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(12, 8, 16, 0.95)';
    ctx.strokeText(String(label).toUpperCase(), 128, 28);
    ctx.fillStyle = isCrit ? '#ffea61' : '#9eeeff';
    ctx.fillText(String(label).toUpperCase(), 128, 28);
  }

  const numY = label ? 76 : 64;
  const fontSize = isCrit ? 66 : 52;
  ctx.font = `900 ${fontSize}px Impact, "Arial Black", sans-serif`;

  ctx.lineJoin = 'round';
  ctx.lineWidth = isCrit ? 12 : 9;
  ctx.strokeStyle = isCrit ? '#2a0408' : '#0a0e18';
  ctx.strokeText(isCrit ? `${text}!` : text, 128, numY);

  const grad = ctx.createLinearGradient(0, numY - fontSize * 0.5, 0, numY + fontSize * 0.5);
  if (isCrit) {
    grad.addColorStop(0, '#fff7a8');
    grad.addColorStop(0.55, '#ffb82e');
    grad.addColorStop(1, '#ff3b1f');
  } else {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.6, '#e6f4ff');
    grad.addColorStop(1, '#a9c7e8');
  }

  ctx.fillStyle = grad;
  ctx.fillText(isCrit ? `${text}!` : text, 128, numY);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Main VFX Factory
// ---------------------------------------------------------------------------

/**
 * Pure procedural Three.js + GLSL 3D VFX system for Arktrain (zero external assets).
 *
 * @param {THREE.Scene} scene
 */
export function createVfx3D(scene) {
  const MAX_TRANSIENT = 180;
  const transientEffects = [];
  const persistentEffects = [];

  // Shared pooled geometries (disposed only when createVfx3D.dispose() is called).
  const sharedGeos = {
    beamOuter: new THREE.CylinderGeometry(0.65, 1.0, 1.0, 10, 1, true),
    beamCore: new THREE.CylinderGeometry(0.28, 0.44, 1.0, 8, 1, true),
    sphere: new THREE.SphereGeometry(0.5, 10, 8),
    muzzleCone: (() => {
      const g = new THREE.ConeGeometry(0.24, 1.0, 8, 1, true);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.5);
      return g;
    })(),
    muzzleFin: (() => {
      const g = new THREE.PlaneGeometry(0.42, 0.95);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.46);
      return g;
    })(),
    shockRing: (() => {
      const g = new THREE.RingGeometry(0.52, 1.0, 40, 1);
      g.rotateX(-Math.PI / 2);
      return g;
    })(),
    shockDome: new THREE.SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    frostShard: (() => {
      const g = new THREE.OctahedronGeometry(0.22, 0);
      g.scale(0.55, 0.55, 2.2);
      return g;
    })(),
    sparkStreak: new THREE.BoxGeometry(0.04, 0.04, 0.42),
    stoveOuter: (() => {
      const g = new THREE.ConeGeometry(0.32, 0.92, 14, 12, true);
      g.translate(0, 0.46, 0);
      return g;
    })(),
    stoveInner: (() => {
      const g = new THREE.ConeGeometry(0.18, 0.62, 10, 8, true);
      g.translate(0, 0.31, 0);
      return g;
    })(),
  };

  function disposeEntry(entry) {
    if (entry.root && entry.root.parent) {
      entry.root.parent.remove(entry.root);
    }
    if (entry.ownedGeos) {
      for (const g of entry.ownedGeos) g.dispose();
    }
    if (entry.ownedMats) {
      for (const m of entry.ownedMats) m.dispose();
    }
    if (entry.ownedTexs) {
      for (const t of entry.ownedTexs) t.dispose();
    }
  }

  function pushTransient(entry) {
    if (transientEffects.length >= MAX_TRANSIENT) {
      const oldest = transientEffects.shift();
      if (oldest) disposeEntry(oldest);
    }
    transientEffects.push(entry);
  }

  // 1. Muzzle Flash: additive multi-fin starburst cone + brief HDR glow core
  function spawnMuzzleFlash(pos, dir, color = 0xffc466, scale = 1.0) {
    const origin = toVec3(pos);
    const forward = toVec3(dir, FWD);
    if (forward.lengthSq() < 1e-6) forward.copy(FWD);
    forward.normalize();

    const group = new THREE.Group();
    group.position.copy(origin);
    const quat = new THREE.Quaternion().setFromUnitVectors(FWD, forward);
    const roll = new THREE.Quaternion().setFromAxisAngle(FWD, Math.random() * Math.PI * 2);
    group.quaternion.copy(quat).multiply(roll);

    const col = new THREE.Color(color);
    const finMat = new THREE.ShaderMaterial({
      vertexShader: MUZZLE_VERT,
      fragmentShader: MUZZLE_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: col.clone().lerp(new THREE.Color(0xffffff), 0.7).multiplyScalar(2.4),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    // 3 crossed starburst fins at 60-degree intervals
    for (let i = 0; i < 3; i++) {
      const fin = new THREE.Mesh(sharedGeos.muzzleFin, finMat);
      fin.rotation.z = (i * Math.PI) / 3;
      group.add(fin);
    }

    // Forward plasma cone
    const cone = new THREE.Mesh(sharedGeos.muzzleCone, finMat);
    cone.scale.set(0.85, 0.85, 1.15);
    group.add(cone);

    // Hot brief glow core
    const core = new THREE.Mesh(sharedGeos.sphere, coreMat);
    core.scale.setScalar(0.32);
    group.add(core);

    const baseScale = Math.max(0.15, Number(scale) || 1.0);
    group.scale.setScalar(baseScale * 0.55);
    scene.add(group);

    const dur = 0.068;
    pushTransient({
      root: group,
      age: 0,
      dur,
      ownedMats: [finMat, coreMat],
      update(dt, p) {
        finMat.uniforms.uProgress.value = p;
        const pop = p < 0.3 ? 0.55 + (p / 0.3) * 0.65 : 1.2 - ((p - 0.3) / 0.7) * 0.75;
        group.scale.setScalar(baseScale * Math.max(0.05, pop));
        coreMat.opacity = Math.max(0, 1 - p * 1.45);
      },
    });
  }

  // 2. Beam: thick glowing 3D tapered cylinder beam + white-hot core
  function spawnBeam(from, to, color = 0xffcf70, width = 0.08, dur = 0.14) {
    const start = toVec3(from);
    const end = toVec3(to);
    const delta = end.clone().sub(start);
    const len = Math.max(delta.length(), 0.05);
    const dir = delta.clone().divideScalar(len);

    const group = new THREE.Group();
    group.position.copy(start).addScaledVector(dir, len * 0.5);
    group.quaternion.setFromUnitVectors(UP, dir);

    const col = new THREE.Color(color);
    const sheathMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
        uTime: { value: Math.random() * 10 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const coreMat = new THREE.MeshBasicMaterial({
      color: col.clone().lerp(new THREE.Color(0xffffff), 0.75).multiplyScalar(2.4),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    const w = Math.max(0.015, Number(width) || 0.08);
    const outerMesh = new THREE.Mesh(sharedGeos.beamOuter, sheathMat);
    outerMesh.scale.set(w * 1.7, len, w * 1.7);
    group.add(outerMesh);

    const coreMesh = new THREE.Mesh(sharedGeos.beamCore, coreMat);
    coreMesh.scale.set(w * 0.9, len, w * 0.9);
    group.add(coreMesh);

    const endFlare = new THREE.Mesh(sharedGeos.sphere, coreMat);
    endFlare.position.set(0, len * 0.5, 0);
    endFlare.scale.setScalar(w * 3.2);
    group.add(endFlare);

    scene.add(group);

    const safeDur = Math.max(0.04, Number(dur) || 0.14);
    pushTransient({
      root: group,
      age: 0,
      dur: safeDur,
      ownedMats: [sheathMat, coreMat],
      update(dt, p) {
        sheathMat.uniforms.uProgress.value = p;
        sheathMat.uniforms.uTime.value += dt;
        const shrink = 1 - p * 0.72;
        outerMesh.scale.set(w * 1.7 * (1 + p * 0.35), len, w * 1.7 * (1 + p * 0.35));
        coreMesh.scale.set(w * 0.9 * shrink, len, w * 0.9 * shrink);
        endFlare.scale.setScalar(w * 3.2 * (1 - p * 0.85));
        coreMat.opacity = Math.max(0, 1 - p * 1.15);
      },
    });
  }

  // 3. Lightning Bolt: jagged multi-segment electric ribbon + side forks + radial electric ring
  function spawnLightningBolt(from, to, color = 0xb388ff, dur = 0.32) {
    const start = toVec3(from);
    const end = toVec3(to);
    const dist = Math.max(start.distanceTo(end), 0.25);

    const group = new THREE.Group();
    const col = new THREE.Color(color);
    const ownedGeos = [];
    const ownedMats = [];

    const boltMat = new THREE.ShaderMaterial({
      vertexShader: LIGHTNING_VERT,
      fragmentShader: LIGHTNING_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
        uTime: { value: Math.random() * 10 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    ownedMats.push(boltMat);

    // Main jagged lightning bolt
    const segments = Math.min(26, Math.max(8, Math.round(dist * 1.1)));
    const jitter = Math.min(1.6, Math.max(0.28, dist * 0.065));
    const mainPts = buildJaggedPoints(start, end, segments, jitter);
    const mainWidth = Math.min(0.32, Math.max(0.11, dist * 0.012));
    const mainGeo = buildCrossedRibbonGeometry(mainPts, mainWidth);
    ownedGeos.push(mainGeo);
    group.add(new THREE.Mesh(mainGeo, boltMat));

    // Secondary crackling arcs / side forks
    const forkCount = dist > 6 ? 2 : 1;
    for (let f = 0; f < forkCount; f++) {
      const idx = Math.floor(mainPts.length * (0.25 + f * 0.32));
      const forkStart = mainPts[Math.min(idx, mainPts.length - 2)];
      const forkDir = end.clone().sub(start).normalize();
      const spread = Math.min(3.5, dist * 0.28);
      const forkEnd = forkStart
        .clone()
        .addScaledVector(forkDir, Math.min(dist * 0.35, 5.5))
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * spread * 2,
            (Math.random() - 0.5) * spread,
            (Math.random() - 0.5) * spread * 2
          )
        );
      const forkPts = buildJaggedPoints(forkStart, forkEnd, 6, jitter * 0.65);
      const forkGeo = buildCrossedRibbonGeometry(forkPts, mainWidth * 0.52);
      ownedGeos.push(forkGeo);
      group.add(new THREE.Mesh(forkGeo, boltMat));
    }

    // Radial electric ring at impact/origin
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_RING_VERT,
      fragmentShader: SHOCKWAVE_RING_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
        uJagged: { value: 1.4 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    ownedMats.push(ringMat);

    const ring = new THREE.Mesh(sharedGeos.shockRing, ringMat);
    ring.position.copy(end);
    ring.position.y = Math.max(0.08, ring.position.y * 0.25);
    ring.scale.setScalar(0.4);
    group.add(ring);

    scene.add(group);

    const safeDur = Math.max(0.08, Number(dur) || 0.32);
    const maxRingR = Math.min(5.2, Math.max(1.8, dist * 0.16));
    pushTransient({
      root: group,
      age: 0,
      dur: safeDur,
      ownedGeos,
      ownedMats,
      update(dt, p) {
        boltMat.uniforms.uProgress.value = p;
        boltMat.uniforms.uTime.value += dt;
        ringMat.uniforms.uProgress.value = p;
        ring.scale.setScalar(0.35 + easeOutExpo(p) * maxRingR);
        ring.rotation.y += dt * 4.5;
      },
    });
  }

  // 4. Frost Burst: swirling icy crystal shard burst + expanding frost shockwave ring
  function spawnFrostBurst(pos, dir, range = 14, color = 0x7be8ff, dur = 0.65) {
    const origin = toVec3(pos);
    const forward = toVec3(dir, FWD);
    if (forward.lengthSq() < 1e-6) forward.copy(FWD);
    forward.normalize();

    const group = new THREE.Group();
    const col = new THREE.Color(color);
    const ownedMats = [];

    // Expanding jagged frost shockwave ring
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_RING_VERT,
      fragmentShader: SHOCKWAVE_RING_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
        uJagged: { value: 1.8 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    ownedMats.push(ringMat);

    const ring = new THREE.Mesh(sharedGeos.shockRing, ringMat);
    ring.position.copy(origin);
    ring.position.y = Math.max(0.12, origin.y * 0.35);
    ring.scale.setScalar(0.5);
    group.add(ring);

    // Crystal shard burst flying in a swirling cone along dir
    const shardMat = new THREE.MeshBasicMaterial({
      color: col.clone().lerp(new THREE.Color(0xffffff), 0.45).multiplyScalar(1.9),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    ownedMats.push(shardMat);

    const ref = Math.abs(forward.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP;
    const right = new THREE.Vector3().crossVectors(forward, ref).normalize();
    const upVec = new THREE.Vector3().crossVectors(right, forward).normalize();

    const safeRange = Math.max(2, Number(range) || 14);
    const safeDur = Math.max(0.15, Number(dur) || 0.65);
    const shardCount = 18;
    const shards = [];

    for (let i = 0; i < shardCount; i++) {
      const mesh = new THREE.Mesh(sharedGeos.frostShard, shardMat);
      const coneAngle = (Math.random() * 0.68 + 0.08) * Math.PI * 0.5;
      const swirlAngle = (i / shardCount) * Math.PI * 2 + Math.random() * 0.4;
      const spreadR = Math.sin(coneAngle);

      const velDir = forward
        .clone()
        .multiplyScalar(Math.cos(coneAngle))
        .addScaledVector(right, Math.cos(swirlAngle) * spreadR)
        .addScaledVector(upVec, Math.sin(swirlAngle) * spreadR * 0.65)
        .normalize();

      const speed = (safeRange / safeDur) * (0.65 + Math.random() * 0.65);
      mesh.position.copy(origin).addScaledVector(velDir, 0.35);
      mesh.quaternion.setFromUnitVectors(FWD, velDir);
      const baseS = 0.65 + Math.random() * 0.95;
      mesh.scale.setScalar(baseS);
      group.add(mesh);

      shards.push({
        mesh,
        vel: velDir.multiplyScalar(speed),
        swirlSpeed: (Math.random() > 0.5 ? 1 : -1) * (4 + Math.random() * 5),
        baseS,
      });
    }

    scene.add(group);

    pushTransient({
      root: group,
      age: 0,
      dur: safeDur,
      ownedMats,
      update(dt, p) {
        ringMat.uniforms.uProgress.value = p;
        ring.scale.setScalar(0.5 + easeOutCubic(p) * safeRange * 0.85);
        ring.rotation.y += dt * 2.2;

        const drag = Math.exp(-2.6 * dt);
        shardMat.opacity = Math.max(0, 1 - Math.pow(p, 1.8));
        for (const s of shards) {
          s.vel.multiplyScalar(drag);
          s.mesh.position.addScaledVector(s.vel, dt);
          s.mesh.rotation.z += s.swirlSpeed * dt;
          s.mesh.scale.setScalar(s.baseS * (1 - p * 0.65));
        }
      },
    });
  }

  // 5. Shockwave: custom shader glowing ring + hemispherical energy dome
  function spawnShockwave(pos, maxR = 5, color = 0xffb84d, dur = 0.38) {
    const origin = toVec3(pos);
    const group = new THREE.Group();
    group.position.copy(origin);

    const col = new THREE.Color(color);
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_RING_VERT,
      fragmentShader: SHOCKWAVE_RING_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
        uJagged: { value: 0.25 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const domeMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_DOME_VERT,
      fragmentShader: SHOCKWAVE_DOME_FRAG,
      uniforms: {
        uColor: { value: col },
        uProgress: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const ring = new THREE.Mesh(sharedGeos.shockRing, ringMat);
    ring.position.y = 0.08;
    group.add(ring);

    const dome = new THREE.Mesh(sharedGeos.shockDome, domeMat);
    dome.scale.set(0.3, 0.22, 0.3);
    group.add(dome);

    scene.add(group);

    const safeMaxR = Math.max(0.5, Number(maxR) || 5);
    const safeDur = Math.max(0.08, Number(dur) || 0.38);

    pushTransient({
      root: group,
      age: 0,
      dur: safeDur,
      ownedMats: [ringMat, domeMat],
      update(dt, p) {
        const r = 0.3 + easeOutExpo(p) * (safeMaxR - 0.3);
        ringMat.uniforms.uProgress.value = p;
        domeMat.uniforms.uProgress.value = p;
        ring.scale.setScalar(r);
        dome.scale.set(r * 0.88, r * 0.42 * (1 - p * 0.35), r * 0.88);
      },
    });
  }

  // 6. Impact Sparks: bright velocity-aligned streak sparks with gravity
  function spawnImpactSparks(pos, color = 0xffc466, count = 10, speed = 8) {
    const origin = toVec3(pos);
    const group = new THREE.Group();
    const col = new THREE.Color(color);

    const sparkMat = new THREE.MeshBasicMaterial({
      color: col.clone().lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(2.4),
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    const n = Math.min(32, Math.max(1, Math.round(Number(count) || 10)));
    const baseSpeed = Math.max(1, Number(speed) || 8);
    const particles = [];
    const tmpDir = new THREE.Vector3();

    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(sharedGeos.sparkStreak, sparkMat);
      mesh.position.copy(origin);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.65;
      const spd = baseSpeed * (0.45 + Math.random() * 0.85);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        (Math.cos(phi) * 0.8 + 0.35) * spd,
        Math.sin(phi) * Math.sin(theta) * spd
      );

      const stretch = 0.65 + Math.random() * 0.9;
      mesh.scale.set(0.85, 0.85, stretch);
      group.add(mesh);
      particles.push({ mesh, vel, stretch });
    }

    scene.add(group);

    const dur = 0.42;
    const gravity = -18.0;
    pushTransient({
      root: group,
      age: 0,
      dur,
      ownedMats: [sparkMat],
      update(dt, p) {
        sparkMat.opacity = Math.max(0, 1 - Math.pow(p, 1.5));
        const drag = Math.exp(-1.8 * dt);
        for (const pt of particles) {
          pt.vel.y += gravity * dt;
          pt.vel.multiplyScalar(drag);
          pt.mesh.position.addScaledVector(pt.vel, dt);

          const speedLen = pt.vel.length();
          if (speedLen > 0.05) {
            tmpDir.copy(pt.vel).divideScalar(speedLen);
            pt.mesh.quaternion.setFromUnitVectors(FWD, tmpDir);
            pt.mesh.scale.set(
              0.75 * (1 - p * 0.5),
              0.75 * (1 - p * 0.5),
              Math.max(0.2, pt.stretch * Math.min(1.8, speedLen * 0.14) * (1 - p * 0.4))
            );
          }
        }
      },
    });
  }

  // 7. Stove Fire: animated GLSL procedural flame + rising warm ember particles for Car 1
  function createStoveFire(pos) {
    const origin = toVec3(pos);
    const group = new THREE.Group();
    group.position.copy(origin);

    let intensity = 1.0;

    const outerMat = new THREE.ShaderMaterial({
      vertexShader: STOVE_FIRE_VERT,
      fragmentShader: STOVE_FIRE_FRAG,
      uniforms: {
        uTime: { value: Math.random() * 10 },
        uIntensity: { value: intensity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const innerMat = new THREE.ShaderMaterial({
      vertexShader: STOVE_FIRE_VERT,
      fragmentShader: STOVE_FIRE_FRAG,
      uniforms: {
        uTime: { value: Math.random() * 10 + 3.1 },
        uIntensity: { value: intensity * 1.15 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const outerFlame = new THREE.Mesh(sharedGeos.stoveOuter, outerMat);
    const innerFlame = new THREE.Mesh(sharedGeos.stoveInner, innerMat);
    innerFlame.rotation.y = Math.PI * 0.6;
    group.add(outerFlame, innerFlame);

    // Rising warm ember particles
    const EMBER_COUNT = 26;
    const emberPositions = new Float32Array(EMBER_COUNT * 3);
    const emberSizes = new Float32Array(EMBER_COUNT);
    const emberAlphas = new Float32Array(EMBER_COUNT);
    const emberMeta = [];

    function resetEmber(i, randomLife = false) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.24;
      const life = randomLife ? Math.random() : 0;
      emberMeta[i] = {
        x0: Math.cos(a) * r,
        z0: Math.sin(a) * r,
        speed: 0.65 + Math.random() * 0.75,
        swirl: (Math.random() - 0.5) * 2.5,
        phase: Math.random() * Math.PI * 2,
        life,
        maxLife: 0.9 + Math.random() * 0.8,
      };
      emberPositions[i * 3] = emberMeta[i].x0;
      emberPositions[i * 3 + 1] = life * 1.1;
      emberPositions[i * 3 + 2] = emberMeta[i].z0;
      emberSizes[i] = 0.08 + Math.random() * 0.1;
      emberAlphas[i] = 0.8;
    }

    for (let i = 0; i < EMBER_COUNT; i++) resetEmber(i, true);

    const emberGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(emberPositions, 3);
    const sizeAttr = new THREE.BufferAttribute(emberSizes, 1);
    const alphaAttr = new THREE.BufferAttribute(emberAlphas, 1);
    emberGeo.setAttribute('position', posAttr);
    emberGeo.setAttribute('aSize', sizeAttr);
    emberGeo.setAttribute('aAlpha', alphaAttr);

    const emberMat = new THREE.ShaderMaterial({
      vertexShader: EMBER_VERT,
      fragmentShader: EMBER_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(0xff7b29) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    const emberPoints = new THREE.Points(emberGeo, emberMat);
    group.add(emberPoints);

    scene.add(group);

    let elapsed = 0;
    const entry = {
      root: group,
      ownedGeos: [emberGeo],
      ownedMats: [outerMat, innerMat, emberMat],
      update(dt) {
        elapsed += dt;
        outerMat.uniforms.uTime.value += dt;
        innerMat.uniforms.uTime.value += dt * 1.25;
        outerMat.uniforms.uIntensity.value = intensity;
        innerMat.uniforms.uIntensity.value = intensity * 1.15;

        for (let i = 0; i < EMBER_COUNT; i++) {
          const m = emberMeta[i];
          m.life += dt;
          if (m.life >= m.maxLife) {
            resetEmber(i, false);
            continue;
          }
          const t = m.life / m.maxLife;
          const y = t * m.speed * 1.45;
          const drift = 0.12 * t;
          emberPositions[i * 3] = m.x0 + Math.sin(elapsed * 3.2 + m.phase) * drift;
          emberPositions[i * 3 + 1] = y;
          emberPositions[i * 3 + 2] = m.z0 + Math.cos(elapsed * 2.8 + m.phase) * drift;
          emberAlphas[i] = Math.sin(t * Math.PI) * intensity;
        }
        posAttr.needsUpdate = true;
        alphaAttr.needsUpdate = true;
      },
    };

    persistentEffects.push(entry);

    return {
      group,
      setIntensity(v) {
        intensity = Math.max(0, Math.min(2.5, Number(v) || 0));
      },
      dispose() {
        const idx = persistentEffects.indexOf(entry);
        if (idx !== -1) persistentEffects.splice(idx, 1);
        disposeEntry(entry);
      },
    };
  }

  // 8. Floating 3D Sprite Damage Number (Ultrakill / Borderlands arcade pop-up)
  function spawnDmgNum(pos, amount, isCrit = false, label = '') {
    const tex = createDmgCanvasTexture(amount, Boolean(isCrit), label);
    if (!tex) return;

    const origin = toVec3(pos);
    // Slight horizontal scatter so rapid hits stay readable.
    origin.x += (Math.random() - 0.5) * 0.65;
    origin.y += 0.25 + Math.random() * 0.3;
    origin.z += (Math.random() - 0.5) * 0.65;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 1.0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(origin);
    sprite.renderOrder = 999;

    const baseW = isCrit ? 1.85 : 1.3;
    const baseH = baseW * 0.5;
    sprite.scale.set(baseW * 0.4, baseH * 0.4, 1);
    scene.add(sprite);

    const vx = (Math.random() - 0.5) * 1.1;
    const vz = (Math.random() - 0.5) * 1.1;
    let vy = isCrit ? 3.2 : 2.3;
    const dur = isCrit ? 0.92 : 0.72;

    pushTransient({
      root: sprite,
      age: 0,
      dur,
      ownedMats: [mat],
      ownedTexs: [tex],
      update(dt, p) {
        vy -= 3.6 * dt;
        sprite.position.x += vx * dt;
        sprite.position.y += Math.max(0.25, vy) * dt;
        sprite.position.z += vz * dt;

        // Punchy pop-in overshoot then settle
        let s;
        if (p < 0.16) {
          const k = p / 0.16;
          s = 0.35 + easeOutCubic(k) * (isCrit ? 1.05 : 0.8);
        } else if (p < 0.35) {
          const k = (p - 0.16) / 0.19;
          s = (isCrit ? 1.4 : 1.15) - k * (isCrit ? 0.32 : 0.15);
        } else {
          s = isCrit ? 1.08 : 1.0;
        }
        sprite.scale.set(baseW * s, baseH * s, 1);
        mat.opacity = p < 0.55 ? 1.0 : Math.max(0, 1 - (p - 0.55) / 0.45);
      },
    });
  }

  // 9. Update loop: ticks all active transient & persistent effects, disposes expired ones
  function update(dt = 0.016) {
    const safeDt = Math.min(Math.max(Number.isFinite(dt) ? dt : 0.016, 0), 0.1);

    for (let i = transientEffects.length - 1; i >= 0; i--) {
      const fx = transientEffects[i];
      fx.age += safeDt;
      const p = Math.min(1, fx.age / fx.dur);
      if (fx.age >= fx.dur) {
        disposeEntry(fx);
        transientEffects.splice(i, 1);
      } else {
        fx.update(safeDt, p);
      }
    }

    for (let i = 0; i < persistentEffects.length; i++) {
      persistentEffects[i].update(safeDt);
    }
  }

  function dispose() {
    while (transientEffects.length > 0) {
      disposeEntry(transientEffects.pop());
    }
    while (persistentEffects.length > 0) {
      disposeEntry(persistentEffects.pop());
    }
    for (const g of Object.values(sharedGeos)) {
      g.dispose();
    }
  }

  return {
    spawnMuzzleFlash,
    spawnBeam,
    spawnLightningBolt,
    spawnFrostBurst,
    spawnShockwave,
    spawnImpactSparks,
    createStoveFire,
    spawnDmgNum,
    update,
    dispose,
  };
}
