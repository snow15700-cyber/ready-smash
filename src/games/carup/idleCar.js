// 🚗 세워 둔 강화 차 (전시대): carTuner.js의 튜닝카(부품 100개쯤)를 재질 종류별로 합쳐 그리기 몇 번으로 (docs/dev/carup.md 4-1)
//  강화 연출 중에는 움직여야 해서 buildTunedCar를 그대로 씀 (plazaCarup.js)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeHomeCar } from '../home/homeCars.js';
import { buildTunedCar } from './carTuner.js';

// 유광 도장·크롬에 비치는 방 (광장엔 반사할 것이 없어 까맣게 보임) — 그림판(광장·집/마을)마다 한 번 만들어 같이 씀
const envs = new WeakMap();
export function carEnv(renderer) {
  let env = envs.get(renderer);
  if (!env) { const p = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(); env = p.fromScene(room, 0.04).texture; room.dispose?.(); p.dispose(); envs.set(renderer, env); }
  return env;
}
// 튜닝카의 유광 재질에 반사를 붙임 (연출용 진짜 차)
export function dressLive(car, renderer, order) {
  const tex = carEnv(renderer);
  car.root.traverse((o) => {
    if (!o.material) return;
    o.castShadow = false;
    for (const m of [].concat(o.material)) {
      if (m.isMeshStandardMaterial && !m.envMap) { m.envMap = tex; m.envMapIntensity = 0.55; }
      if (!m.transparent) { m.transparent = true; o.renderOrder = order; } // 암전 판(투명) 뒤에 그려야 차만 환함
      else if (o.renderOrder < order) o.renderOrder = order + 1;
    }
  });
}

const MATS = {}; // 종류별 재질 (차 여러 대가 같이 씀)
function matOf(kind, renderer) {
  if (MATS[kind]) return MATS[kind];
  const tex = carEnv(renderer), std = (roughness, metalness, envMapIntensity) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, envMap: tex, envMapIntensity });
  return (MATS[kind] = kind === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }) : kind === 'metal' ? std(0.28, 0.75, 0.7) : kind === 'gloss' ? std(0.24, 0.25, 0.6) : std(0.75, 0, 0.3));
}
const _c = new THREE.Color();
export const shown = (o, top) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === top) return true; } return true; };
export function piece(o, m, inv) { // 메시 → 자리·색을 꼭짓점에 구운 모양 (면이 각진 재질은 각지게)
  let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  if (m.flatShading || !g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, src = m.vertexColors && g.attributes.color, col = new Float32Array(n * 3);
  _c.copy(m.color || _c.set(0xffffff)); if (m.emissive && m.emissiveIntensity > 0) _c.add(m.emissive.clone().multiplyScalar(m.emissiveIntensity * 0.6));
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r * (src ? src.getX(i) : 1); col[i * 3 + 1] = _c.g * (src ? src.getY(i) : 1); col[i * 3 + 2] = _c.b * (src ? src.getZ(i) : 1); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.morphAttributes = {}; g.clearGroups();
  const M = inv.clone().multiply(o.matrixWorld); g.applyMatrix4(M);
  if (M.determinant() < 0) { for (const a of Object.values(g.attributes)) for (let i = 0; i < n; i += 3) for (let k = 0; k < a.itemSize; k++) { const j = (i + 1) * a.itemSize + k, l = (i + 2) * a.itemSize + k, t = a.array[j]; a.array[j] = a.array[l]; a.array[l] = t; } } // 거울로 뒤집힌 것은 면 방향도
  return g;
}

/* → { g(앞 = −z, 원래 크기), night(k 0~1), draws, dispose } · order = 암전 때 불빛이 살아 있게 그리는 순서 */
export function idleCar(carId, { level = 1, dented = false, renderer, order = 0 }) {
  const sleigh = carId === 'sleigh', car = sleigh ? { root: makeHomeCar('sleigh', { parked: true }), update() {}, dispose() {} } : buildTunedCar(carId, { level, dented });
  const g = new THREE.Group(), by = {}, clear = [], seen = new Map();
  car.update(0.016, 0, { night: 0 }); car.root.updateMatrixWorld(true);
  const inv = car.root.matrixWorld.clone().invert();
  car.root.traverse((o) => {
    if (!o.isMesh || !shown(o, car.root) || !o.geometry?.attributes.position) return;
    if (Array.isArray(o.material)) return;
    const m = o.material;
    if (m.transparent || m.map) { clear.push(o); return; }
    const kind = m.isMeshBasicMaterial ? 'glow' : m.metalness > 0.5 ? 'metal' : m.roughness < 0.5 || m.clearcoat > 0 ? 'gloss' : 'matte';
    (by[kind] ||= []).push(piece(o, m, inv));
  });
  const own = [];
  for (const [kind, list] of Object.entries(by)) {
    const geo = mergeGeometries(list); list.forEach((q) => q.dispose()); if (!geo) continue;
    const m = new THREE.Mesh(geo, matOf(kind, renderer)); m.receiveShadow = kind !== 'glow'; if (kind === 'glow') m.renderOrder = order; g.add(m); own.push(geo);
  }
  // 유리·바닥 네온처럼 비치는 것은 그대로 (밝기만 낮·밤 두 값)
  const day = clear.map((o) => o.material.opacity); car.update(0.016, 0, { night: 1 });
  clear.forEach((o, i) => {
    const m = o.material.clone(), q = new THREE.Mesh(o.geometry.clone(), m); if (m.isMeshStandardMaterial) { m.envMap = carEnv(renderer); m.envMapIntensity = 0.5; }
    q.applyMatrix4(inv.clone().multiply(o.matrixWorld)); q.renderOrder = Math.max(o.renderOrder, m.blending === THREE.AdditiveBlending || m.isMeshBasicMaterial ? order : 1); g.add(q); own.push(q.geometry, m); seen.set(m, [day[i], o.material.opacity]);
  });
  car.dispose();
  return { g, carId, level, dented, draws: g.children.length, night(k) { for (const [m, [a, b]] of seen) if (a !== b) m.opacity = a + (b - a) * k; }, dispose() { g.removeFromParent(); own.forEach((q) => q.dispose()); } };
}
