// 🚗 마을에서 타고 다니는 강화 차 (docs/dev/carup.md 5-3): carTuner.js 튜닝카(부품 100개쯤)를 움직이는 덩어리 몇 개로 합침
//  몸 1 · 유리 1 · 바퀴 4 · 문 2 · 바닥 네온 1~2 · 빛 꼬리 1 · 13강 변신 3. 도장·크롬·불빛 차이는 꼭짓점마다 적어서(surf) 재질 하나로 그림
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildTunedCar } from './carTuner.js';
import { carEnv, piece, shown } from './idleCar.js';
import { lookOf } from './lookCode.js';
import { FX_NEW, GLOW, spillMat } from './driveFx.js';

// surf = [거칠기, 금속, 스스로 빛남(0|1)] · aura(x 온몸이 빛나는 정도, y 훑고 지나가는 빛의 z) = 🪽 13강 변신 때만, 평소 0
export function surfMat(renderer) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMap: carEnv(renderer), envMapIntensity: 0.55 }), aura = m.userData.aura = { value: new THREE.Vector2(0, -99) }, auraC = m.userData.auraC = { value: new THREE.Color().setRGB(0.16, 0.72, 1, THREE.LinearSRGBColorSpace) };
  m.onBeforeCompile = (s) => {
    s.uniforms.aura = aura; s.uniforms.auraC = auraC;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf; varying float vLong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vLong = position.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf; varying float vLong; uniform vec2 aura; uniform vec3 auraC;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vSurf.z; diffuseColor.rgb *= 1.0 - vSurf.z;')
      .replace('#include <opaque_fragment>', 'if (vSurf.z > 0.5) outgoingLight = totalEmissiveRadiance;\nif (aura.x > 0.0) { float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0), band = exp(-pow((vLong - aura.y) * 2.6, 2.0)); outgoingLight += auraC * (aura.x * (0.05 + 0.6 * rim) + band * 0.9); }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'carup-surf'; return m;
}
const withSurf = (g, r, m, e) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = m; a[i * 3 + 2] = e; } g.setAttribute('surf', new THREE.BufferAttribute(a, 3)); return g; };
const join = (list) => { const g = list.length ? mergeGeometries(list) : null; list.forEach((q) => q.dispose()); return g; };
const glassy = (m) => m.transparent && m.blending !== THREE.AdditiveBlending;

/* → { lv, dented, body, glass, wheels[{ geo, p, front }], doors[{ geo, p, sd }], neon[{ geo, mat, y }], ribbon, wings[{ geo, p }], strips, anchors, color } (모양만, 앞 = −z) */
export function tunedParts(id, lk, fx = FX_NEW) {
  const { level, dented } = lookOf(lk), car = buildTunedCar(id, { level, dented, fx }), T = car.parts, own = new Set(), I = new THREE.Matrix4();
  car.update(0.016, 0, { night: 0 }); car.root.updateMatrixWorld(true);
  const bake = (o, inv) => { const m = o.material, glow = m.isMeshBasicMaterial; return withSurf(piece(o, m, inv), glow ? 1 : m.roughness ?? 0.75, glow ? 0 : m.metalness ?? 0, glow ? 1 : 0); };
  const under = (top, inv, all = false) => { const l = []; top.traverse((o) => { own.add(o); if (o.isMesh && !Array.isArray(o.material) && (all || (shown(o, top) && !o.material.transparent))) l.push(bake(o, inv)); }); return l; };
  const inverse = (o) => o.matrixWorld.clone().invert(), at = (o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const wheels = T.wheels.map((w) => ({ geo: join(under(w.g, inverse(w.g))), p: at(w.g), front: w.g.position.z < 0 }));
  const doors = T.doors.map(({ piv, sd }) => ({ geo: join(under(piv, inverse(piv))), p: at(piv), sd }));
  const wings = T.wings.map(({ g }) => { g.scale.x = 1; g.rotation.y = 0; g.updateMatrixWorld(true); return { geo: join(under(g, inverse(g), true)), p: at(g) }; });
  const strips = join(T.strips.map((o) => { own.add(o); return bake(o, I); }));
  const neon = T.neon.map((o) => { own.add(o); return { geo: o.geometry.clone().applyMatrix4(o.matrixWorld), map: o.material.map, color: o.material.color.clone(), spill: fx }; });
  // 빛 꼬리: 줄 2~4개를 한 덩어리로 (색 = 꼭짓점)
  const ribbon = T.ribbons.length ? { map: T.ribbons[0].material.map, geo: join(T.ribbons.map((o) => { own.add(o); const g = o.geometry.toNonIndexed().applyMatrix4(o.matrixWorld), n = g.attributes.position.count, c = o.material.color, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; })) } : null;
  for (const o of T.skip) own.add(o);
  const body = [], glass = [];
  car.root.traverse((o) => { // 전조등 앞 유리(lens)는 뺌: 창문과 같은 짙은 유리가 되면 등이 꺼져 보임
    if (own.has(o) || !o.isMesh || Array.isArray(o.material) || !shown(o, car.root) || !o.geometry.attributes.position) return;
    const m = o.material; if (m.userData.lens) return; if (glassy(m) || m.color?.getHex() === 0x1c2a38) glass.push(bake(o, I)); else if (!m.transparent) body.push(bake(o, I));
  });
  const out = { lv: level, dented, body: join(body), glass: join(glass), wheels, doors, neon, ribbon, wings, strips, anchors: T.anchors, color: T.color, fx, glow: GLOW[id] ?? T.color };
  car.dispose(); return out;
}
// 멀리서 볼 모양: 꼭짓점을 칸(step)에 맞춰 붙이고 납작해지거나 겹친 세모를 버림 (3만 7천 → 몇천 개)
function rough(g, step) {
  const names = Object.keys(g.attributes), p = g.attributes.position, n = p.count, seen = new Set(), keep = [], q = (v) => Math.round(v / step);
  for (let i = 0; i < n; i += 3) {
    const k = [0, 1, 2].map((j) => `${q(p.getX(i + j))},${q(p.getY(i + j))},${q(p.getZ(i + j))}`); if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    const id = [...k].sort().join(';'); if (seen.has(id)) continue; seen.add(id); keep.push(i);
  }
  const out = new THREE.BufferGeometry();
  for (const name of names) { const a = g.attributes[name].array, b = new Float32Array(keep.length * 9); keep.forEach((i, j) => { for (let c = 0; c < 9; c++) b[j * 9 + c] = name === 'position' ? q(a[i * 3 + c]) * step : a[i * 3 + c]; }); out.setAttribute(name, new THREE.BufferAttribute(b, 3)); }
  g.dispose(); return out;
}
// 부품 → 한 덩어리 (차고에 세운 차 · far = 멀리 있는 차, 대충)
export function lumpOf(P, far = false) {
  const l = [P.body.clone()], dark = new THREE.Color(0x182636), put = (g, p) => l.push(g.clone().translate(p.x, p.y, p.z));
  if (P.glass) { const g = P.glass.clone(), c = g.attributes.color, s = g.attributes.surf; for (let i = 0; i < c.count; i++) { c.setXYZ(i, dark.r, dark.g, dark.b); s.setXYZ(i, 0.2, 0.2, 0); } l.push(g); }
  for (const q of [...P.wheels, ...P.doors]) if (q.geo) put(q.geo, q.p);
  const g = join(l); return far ? rough(g, 0.1) : g;
}
export const neonMat = (n, i) => n.spill ? spillMat(n.map, n.color, i) : new THREE.MeshBasicMaterial({ map: n.map, color: n.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3 - i, polygonOffsetUnits: -6 - i * 2 });
export const neonGlow = (i, k) => (i ? 0.14 + 0.3 * k : 0.28 + 0.56 * k); // k = 밤 0~1
export function freeParts(P) { for (const g of [P.body, P.glass, P.strips, P.ribbon?.geo, ...[...P.wheels, ...P.doors, ...P.neon, ...P.wings].map((q) => q.geo)]) g?.dispose(); }
