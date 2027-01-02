// 🚗 마을에서 보는 내 차 (docs/dev/village.md 25·26장): 09시 차(homeCars.js)를 색 칠한 덩어리로 합침
//  parkedCar = 차고에 세워 둔 차(그리기 1~3번) · rideCar = 타고 다니는 차(몸·유리·불빛 + 도는 바퀴 4개)
//  lk = 강화한 모습 숫자(carup/lookCode.js, 0 = 순정) · ren = 그 차를 그리는 그림판(도장에 비치는 방). 치수(부딪힘·길·자리)는 강화해도 순정 그대로
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { CAR_SPECS } from '../../arena-cars.js';
import { HOME_CAR, makeHomeCar } from '../home/homeCars.js';
import { tunable } from '../carup/levels.js';
import { cleanLook } from '../carup/lookCode.js';
import { freeParts, lumpOf, neonGlow, neonMat, surfMat, tunedParts } from '../carup/tunedMesh.js';
import { createFlame, rimAt, rimGlow } from '../carup/driveFx.js';
import { bladeGeo, bladeTip, bladesOf, createVeil, doorLight } from '../carup/bigFx.js';
import { carInside, insideOf } from './carInside.js';

export const PARK_K = 0.62; // 차고에 세운 차 크기 (homeGarage.js와 같음)

// 메시 하나 → 꼭짓점 색으로 바꾼 모양 (자리까지 반영)
function painted(o, tint = null) {
  const c = new THREE.Color(), mats = [].concat(o.material), g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count, col = new Float32Array(n * 3), src = g.attributes.color, q = new THREE.BufferGeometry();
  for (const r of Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
    const m = mats[r.materialIndex] || mats[0]; c.copy(tint || m.color || c.set(0xffffff));
    for (let i = r.start; i < Math.min(n, r.start + r.count); i++) { const k = m.vertexColors && src; col[i * 3] = c.r * (k ? src.getX(i) : 1); col[i * 3 + 1] = c.g * (k ? src.getY(i) : 1); col[i * 3 + 2] = c.b * (k ? src.getZ(i) : 1); }
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.applyMatrix4(o.matrixWorld);
  return q;
}
// 여러 물건 → 색 칠한 메시 하나 (group 틀 기준, 원래 것은 뺌) — 광장 섬 차고의 셔터·세운 차
export function oneMesh(group, list) {
  group.updateMatrixWorld(true); const inv = group.matrixWorld.clone().invert(), geos = [];
  for (const o of list) { o.traverse((m) => { if (m.isMesh) geos.push(painted(m).applyMatrix4(inv)); }); o.removeFromParent(); }
  const m = new THREE.Mesh(join(geos), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); m.userData.noBake = true; group.add(m); return m;
}
// 멀리 달리는 차 = 한 덩어리 (앞 = −z, 원래 크기)
function lowCar(id) { const car = makeHomeCar(id, { parked: true }), list = []; car.updateMatrixWorld(true); car.traverse((o) => { if (o.isMesh) list.push(painted(o)); }); return join(list); }
const join = (list) => { const g = mergeGeometries(list); list.forEach((q) => q.dispose()); return g; };

// 밖에서 보는 내 차 (열린 차고 안). 크기·자리는 homeGarage.js와 같음(0.62배, 앞이 문턱) → 메시 (userData.free()로 치움)
export function parkedCar(id, lk = 0, ren = null, night = 0) {
  if (!tunable(id) || !cleanLook(lk) || !ren) {
    const car = makeHomeCar(id, { parked: true }), list = []; car.scale.setScalar(PARK_K); car.rotation.y = Math.PI; car.updateMatrixWorld(true);
    car.traverse((o) => { if (o.isMesh) list.push(painted(o)); });
    const g = join(list); g.computeBoundingBox(); g.translate(...slotOf(g.boundingBox.max.z)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); m.userData.free = () => { g.dispose(); m.material.dispose(); }; return m;
  }
  const P = tunedParts(id, lk), g = lumpOf(P), mats = [surfMat(ren)]; g.computeBoundingBox();
  const M = new THREE.Matrix4().makeRotationY(Math.PI).scale(new THREE.Vector3(PARK_K, PARK_K, PARK_K)).setPosition(...slotOf(-g.boundingBox.min.z * PARK_K)); g.applyMatrix4(M);
  const m = new THREE.Mesh(g, mats[0]), geos = [g];
  P.neon.forEach((n, i) => { const q = new THREE.Mesh(n.geo.clone().applyMatrix4(M).translate(0, 0.01, 0), neonMat(n, i)); q.material.opacity = neonGlow(i, night); q.renderOrder = 2; m.add(q); geos.push(q.geometry); mats.push(q.material); });
  freeParts(P); m.userData.free = () => { geos.forEach((q) => q.dispose()); mats.forEach((q) => q.dispose()); }; return m;
}
const slotOf = (front) => [-0.3, 0.18, 4.4 / 2 - 0.08 - front]; // 차고 가운데에서 본 차 가운데 (front = 차 가운데 ~ 앞 끝)

/* 운전석 (09시 public/until09/js/26-driver.js SEAT와 같은 숫자): x 왼쪽 = − · z 앞 = − · roof = 머리 꼭대기 한계 · 캐릭터는 차의 1.4배 크기 (12/7 사용자) */
export const DRIVER_K = 1.4;
const top = (t) => CAR_SPECS[t].cy + CAR_SPECS[t].bh / 2;
const SEAT = {
  roadster: { x: -0.45, z: 0.72, y: top('roadster') - 0.05, roof: top('roadster') + 1.15, open: true },
  santafe: { x: -0.5, z: -0.2, y: top('santafe') - 0.05, roof: top('santafe') + 0.81 },
  pony: { x: -0.42, z: 0.25, y: top('pony') - 0.05, roof: top('pony') + 0.8 },
  sonata: { x: -0.42, z: 0.15, y: top('sonata') - 0.05, roof: top('sonata') + 0.5 },
  grandeur: { x: -0.45, z: -0.1, y: top('grandeur') - 0.05, roof: top('grandeur') + 0.66 },
  sleigh: { x: 0, z: 0.14, y: 0.74, roof: 2.08, open: true },
};
// 친구 자리 1번부터: [x, 운전석에서 뒤로, 위로] — 수는 사용자 확정(12/23): 로드스터·눈썰매 1 · SUV 4 · 나머지 3
const back = (x, z) => [[x, 0], [-x, z], [x, z]], PALS = { roadster: [[0.45, 0]], pony: back(0.42, 1), sonata: back(0.42, 1), grandeur: back(0.45, 1.05), santafe: [[0.5, 0], [-0.55, 1.15], [0.55, 1.15], [0, 1.15]], sleigh: [[0, 0.95, 0.12]] };

const modelOf = (id) => (HOME_CAR[id] || HOME_CAR.roadster).model;
// 순정 차 → { box3, axle, wr, paint(몸·바퀴 재질), glowM, glassM, shell[메시], wheels, far()(한 덩어리) }
function stockCar(id) {
  const model = modelOf(id), car = makeHomeCar(id, { parked: true }), body = [], glass = [], glow = [], tyre = new Map();
  car.updateMatrixWorld(true);
  const box3 = new THREE.Box3().setFromObject(car);
  const slab = (w, h, d, x, y, z, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); m.updateMatrixWorld(true); body.push(painted(m)); m.geometry.dispose(); m.material.dispose(); };
  car.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.parameters || {}, q = o.position;
    if (model !== 'sleigh' && o.geometry.type === 'CylinderGeometry' && Math.abs(o.rotation.z - Math.PI / 2) < 0.01 && Math.abs(q.x) > 0.6 && q.y < 0.6) { const k = `${Math.sign(q.x)},${Math.sign(q.z)}`; if (!tyre.has(k)) tyre.set(k, []); tyre.get(k).push(o); return; }
    if (model === 'santafe' && Math.abs(p.height - 0.95) < 1e-6 && Math.abs(p.depth - 3.3) < 1e-6) { // 차체색 통상자 → 지붕 + 허리띠 + 앞 기둥 (창 높이만큼 비움)
      const c = o.material.color, w = p.width, t = q.y - 0.475;
      slab(w, 0.14, 3.3, 0, t + 0.88, q.z, c); slab(w, 0.24, 3.3, 0, t + 0.12, q.z, c); for (const s of [-1, 1]) for (const e of [-1, 1]) slab(0.12, 0.95, 0.12, s * (w / 2 - 0.06), t + 0.475, q.z + e * 1.59, c);
      return;
    }
    (o.material.isMeshBasicMaterial ? glow : o.material.color?.getHex() === 0x1c2a38 ? glass : body).push(painted(o));
  });
  if (model !== 'sleigh') { const s = CAR_SPECS[model]; slab(s.bw * 0.84, 0.32, s.bl * 0.9, 0, 0.28, 0, 0x15171b); } // 차 밑바닥 (캐릭터 아랫몸이 바퀴 사이로 안 보이게)
  const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON });
  const shell = [new THREE.Mesh(join(body), toon)];
  const glassM = new THREE.MeshBasicMaterial({ color: 0x23364a, transparent: true, opacity: 0.45, depthWrite: false }); if (glass.length) { const m = new THREE.Mesh(join(glass), glassM); m.renderOrder = 3; shell.push(m); }
  const glowM = new THREE.MeshBasicMaterial({ vertexColors: true }); if (glow.length) { shell.push(new THREE.Mesh(join(glow), glowM)); }
  // 바퀴: 바퀴 가운데를 원점으로 옮긴 한 덩어리씩 + 도는 게 보이게 살 두 줄
  const wheels = []; let axle = 0.95, wr = 0.38;
  for (const list of tyre.values()) {
    const q = list[0].position, geos = list.map((o) => painted(o).translate(-q.x, -q.y, -q.z)); axle = Math.abs(q.z); wr = q.y;
    for (const a of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, wr * 1.05, wr * 0.16), new THREE.MeshBasicMaterial({ color: 0x4a5058 })); m.rotation.x = a; m.updateMatrixWorld(true); geos.push(painted(m)); m.geometry.dispose(); m.material.dispose(); }
    const m = new THREE.Mesh(join(geos), toon); m.position.copy(q); m.rotation.order = 'YXZ'; wheels.push({ m, front: q.z < 0 });
  }
  return { box3, axle, wr, paint: toon, glowM, glassM, glassA: 0.45, shell, wheels, far: () => lowCar(id) };
}
// 강화한 차 → 같은 것 + P(움직이는 부품 모양). 치수는 순정 그대로
const sizes = new Map(), sizeOf = (id) => { if (!sizes.has(id)) { const c = makeHomeCar(id, { parked: true }); c.updateMatrixWorld(true); sizes.set(id, { box3: new THREE.Box3().setFromObject(c), axle: CAR_SPECS[modelOf(id)].bl * 0.31 }); } return sizes.get(id); };
function tunedCar(id, lk, ren, fx) {
  const P = tunedParts(id, lk, fx), paint = surfMat(ren), glassM = new THREE.MeshBasicMaterial({ color: 0x16222f, transparent: true, opacity: 0.6, depthWrite: false }), shell = [new THREE.Mesh(P.body, paint)];
  if (P.glass) { const m = new THREE.Mesh(P.glass, glassM); m.renderOrder = 3; shell.push(m); }
  const wheels = P.wheels.map((w) => { const m = new THREE.Mesh(w.geo, paint); m.position.copy(w.p); m.rotation.order = 'YXZ'; return { m, front: w.front }; });
  return { ...sizeOf(id), wr: P.anchors.wr, paint, glowM: null, glassM, glassA: 0.6, shell, wheels, far: () => lumpOf(P, true), P };
}

// → { g(그룹, 앞 = −z, 원래 크기), wheels[{ m, front }], axle(가운데 ~ 바퀴), wr(바퀴 반지름), front(가운데 ~ 앞 끝), seat(h, 자리 0 = 운전석) → [x, 발 높이, z], seats(태울 친구 수), slot(차고 안 자리), glass, brake(on), night(k), low(on), fade(a), live(dt, v), doors(on), arrive(), dispose }
export const JUMP = { sec: 1.25, dip: 0.13, high: 1.75, rest: 350 }; // 뛰어서 닿기까지 초 · 움찔하는 초 · 가장 높이 m · 닿은 뒤 다시 뛸 때까지 ms
export function rideCar(id, lk = 0, ren = null, fx = undefined) { // fx = 견주기용 (carfx-mock.html)
  lk = ren && tunable(id) ? cleanLook(lk) : 0;
  const model = modelOf(id), B = lk ? tunedCar(id, lk, ren, fx) : stockCar(id), { box3, axle, wr, shell, wheels, glassM, P } = B, A = P?.anchors, g = new THREE.Group(), lift = new THREE.Group(), tilt = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(lift); lift.add(tilt); tilt.add(...shell); for (const w of wheels) lift.add(w.m); // lift = 🛹 점프할 때 바퀴까지 통째로 뜨고 도는 것
  // 전조등·뒷등 번짐 (점 4개 = 그리기 1번) + 길에 비친 빛 (진짜 불빛 0개, 5장 규칙)
  const dot = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const hw = A?.head.x ?? (box3.max.x - box3.min.x) / 2 - 0.62, ly = A?.head.y ?? (model === 'sleigh' ? 0.95 : CAR_SPECS[model].cy + 0.08), zf = (A ? A.head.z : box3.min.z) - 0.12, zb = (A ? A.rearZ : box3.max.z) + 0.1, lp = new THREE.BufferGeometry();
  lp.setAttribute('position', new THREE.Float32BufferAttribute([-hw, ly, zf, hw, ly, zf, -hw, ly, zb, hw, ly, zb], 3));
  const lc = new THREE.Float32BufferAttribute([1, 0.93, 0.72, 1, 0.93, 0.72, 1, 0.1, 0.1, 1, 0.1, 0.1], 3); lp.setAttribute('color', lc);
  const lm = new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: dot((x) => { const q = x.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, '#fff'); q.addColorStop(0.25, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }) });
  tilt.add(new THREE.Points(lp, lm));
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffdc9a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, map: dot((x) => { x.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) { x.save(); x.translate(64 + s * 12, 76); x.scale(0.62, 1); const q = x.createRadialGradient(0, 34, 2, 0, 0, 50); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(0.45, 'rgba(255,255,255,.24)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.beginPath(); x.arc(0, 0, 50, 0, 7); x.fill(); x.restore(); } }) });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 15).rotateX(-Math.PI / 2), beamM); beam.position.set(0, 0.1, box3.min.z - 5.9); beam.renderOrder = 2; g.add(beam);
  const shadeM = new THREE.MeshBasicMaterial({ color: 0x0b1020, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, map: dot((x) => { x.filter = 'blur(9px)'; x.fillStyle = '#fff'; x.fillRect(22, 16, 84, 96); }) });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry((box3.max.x - box3.min.x) * 1.15, (box3.max.z - box3.min.z) * 1.12).rotateX(-Math.PI / 2), shadeM); shade.position.y = 0.05; shade.renderOrder = 1; g.add(shade);
  // 강화한 차: 바닥 네온 · 문(11강) · 빛 꼬리(12강) · 변신 날개와 등장 빛(13강)
  const X = P ? extras(P, g, tilt, wheels) : null, dim = !!P?.dented; if (dim) lc.setXYZ(1, 0, 0, 0); // 찌그러짐 = 한쪽 전조등이 나감
  let S = SEAT[model], low = null, isLow = false, room = null, inn = false, nightK = 0, T = 0, J = -1, side = 1; const mid = (box3.min.y + box3.max.y) / 2; // room = 1인칭에서 보는 차 안
  if (P && !S.open) { const R = new THREE.Raycaster(new THREE.Vector3(S.x, 9, S.z), new THREE.Vector3(0, -1, 0)), h = R.intersectObjects(shell, false)[0]; if (h && h.point.y < S.roof) S = { ...S, roof: h.point.y - 0.03 }; } // 날렵해진 지붕 밑으로 머리
  // 🛹 새 점프 (carup.md 3-3): 뜨면 바퀴가 아래로 처지고, 닿으면 차체가 눌렸다 출렁이며 자리 잡음
  let sy = 0, sv = 0, droop = 0; const wy = wheels.map((w) => w.m.position.y);
  function spring(dt, fly) {
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) { const d = Math.min(left, 1 / 120); sv += (-230 * sy - 13 * sv) * d; sy += sv * d; } if (Math.abs(sy) < 5e-4 && Math.abs(sv) < 5e-3) sy = sv = 0;
    droop += ((fly ? 1 : 0) - droop) * (1 - Math.exp(-dt * (fly ? 9 : 40))); if (droop < 0.01 && !fly) droop = 0;
    tilt.position.y += Math.max(-0.12, sy) + droop * 0.03; wheels.forEach((w, i) => { w.m.position.y = wy[i] - droop * 0.09; });
  }
  return {
    fx3: P?.fx >= 3, tipAt: (i, v) => X?.tipAt(i, v), get coming() { return X ? X.coming : -1; }, // coming = 13강 등장 0~1 (아니면 -1)
    id, lk, lv: P?.lv || 1, dented: !!P?.dented, anchors: A, glassA: B.glassA, g, tilt, wheels, axle, wr, front: -box3.min.z, back: box3.max.z, half: (CAR_SPECS[model]?.bw || 1.9) / 2, slot: slotOf(-box3.min.z * PARK_K), open: !!S.open, glass: glassM, shade,
    seats: PALS[model].length,
    seat(h, i = 0) { const b = S.roof - 0.06 - h * DRIVER_K, y = S.open ? Math.max(b, S.y - h * DRIVER_K * 0.55) : b, q = PALS[model][i - 1]; return q ? [q[0], y + (q[2] || 0), S.z + q[1]] : [S.x, y, S.z]; },
    brake(on) { const v = on ? 1 : 0.4; if (lc.getX(2) !== v) { for (const i of [2, 3]) lc.setXYZ(i, v, 0.1 * v, 0.1 * v); lc.needsUpdate = true; } },
    low(on) { // 여러 대일 때 멀리 있는 차: 그리기 1번짜리로 바꿈
      if (on === isLow) return; isLow = on; if (on && !low) { low = new THREE.Mesh(B.far(), B.paint); tilt.add(low); }
      for (const m of [...tilt.children, ...wheels.map((w) => w.m), shade]) if (m !== room?.g) m.visible = (m === low) === on; beam.visible = false; X?.show(!on);
    },
    night(k, off = false) { nightK = k; X?.night(k, this.alpha); lm.opacity = off ? 0 : (0.25 + 0.6 * k) * this.alpha; beamM.opacity = 0.5 * k * this.alpha; beam.visible = k > 0.02 && !isLow; }, // off = 시동 끔
    glare(k) { lm.size = 0.9 + 1.3 * k; lm.color.setScalar(1 + 1.6 * k); beamM.color.set(0xffdc9a).multiplyScalar(1 + 2.2 * k); }, // 📦 잠입 놀이의 아주 어두운 밤(island/ops.js): 불빛을 더 세게 0~1
    alpha: 1, get nightK() { return nightK; },
    fade(a) { // 스르륵 (남의 차). night()은 그 뒤에
      if (a === this.alpha) return; this.alpha = a; shadeM.opacity = 0.42 * a; glassM.opacity = B.glassA * a; X?.night(nightK, a);
      for (const m of [B.paint, B.glowM]) { if (!m) continue; m.opacity = a; if (m.transparent !== a < 1) { m.transparent = a < 1; m.needsUpdate = true; } }
    },
    // 👀 1인칭: 차 안을 보이고 바깥 몸통은 숨김 · 눈 자리 [x, y, z](원래 크기, 뒷자리는 앞 의자 사이로) | null(차 안 모양이 없는 차) · body = 차 안이 보일 때 앉은 사람의 발 (지붕에 맞춰 낮춘 seat 대신)
    eye(i = 0) { const E = insideOf(id)?.eye, q = PALS[model][i - 1]; return !E || !q ? E || null : q[1] < 0.5 ? [-E[0], E[1], E[2]] : [q[0] * 0.6, E[1] + 0.1, E[2] + q[1] - 0.2]; },
    body(i = 0) { const E = inn && insideOf(id)?.eye, q = PALS[model][i - 1]; return E ? [q ? q[0] : E[0], E[1] - 1.2 * DRIVER_K, E[2] + (q ? q[1] : 0)] : null; },
    inside(on, hand, speed = 0, turn = 0, night = 0, seat = 0) { if (!insideOf(id)) return; if (on && !room) { room = carInside(id, hand, P?.lv >= 11 ? 0xf2f6ff : null); tilt.add(room.g); } if (on !== inn) { inn = on; if (room) room.g.visible = on; for (const m of shell) m.visible = !on; X?.inside(on); } if (on) room.set(speed, turn, night, seat); },
    // 매 장면: 빛 꼬리·문·등장·깜빡이는 전조등 (v = 빠르기 m/초). 순정은 할 일 없음
    live(dt, v = 0) { if (!X) return; T += dt; X.live(dt, isLow ? 0 : v, T, this.alpha); if (dim) { const f = Math.sin(T * 23) + Math.sin(T * 11) > -0.3 ? 1 : 0.15; if (lc.getX(0) !== f) { lc.setXYZ(0, f, 0.93 * f, 0.72 * f); lc.needsUpdate = true; } } },
    doors(on) { X?.doors(on); }, // 11강부터 위로 열림
    boost(on) { X?.boost(on); }, get boosting() { return !!X?.boosting; }, get canBoost() { return (P?.lv || 1) >= 9; }, get canMorph() { return P?.lv >= 13 && !P.dented; }, get morph() { return X?.morph || 0; }, // 🪽 날개가 펴진 정도 0~1 // 9강부터 
    // 🛹 10강 점프 = 테슬라 로드스터 '킥플립' (carup.md 5-7): 움찔 → 떠오르며 옆으로 한 바퀴 → 착지. d = 도는 쪽(왼쪽 +1). 자리·빠르기는 그대로 = 높이와 기울기만
    get canJump() { return (P?.lv || 1) >= 10; }, get air() { return J >= 0; }, get up() { return lift.position.y * PARK_K; }, get roll() { return lift.rotation.z; }, get airT() { return J; }, get side() { return side; }, lift,
    jump(d = 1) { if (!this.canJump || J >= 0) return false; J = 0; side = d < 0 ? -1 : 1; return true; },
    land() { if (J >= 0) { J = 1e3; this.hop(0); } }, // 바로 바닥으로
    hop(dt) { // 매 장면 (carPose.js) → 지금 돈 각
      if (J < 0) { if (this.fx3 && (sy || sv || droop)) spring(dt, false); return 0; } J += dt; const u = (J - JUMP.dip) / (JUMP.sec - JUMP.dip); if (u >= 1) J = -1; if (J < 0 && this.fx3) sv = -2.1; // 쿵: 차체만 눌렸다 올라옴
      const h = J < 0 ? 0 : u < 0 ? -0.07 * Math.sin((J / JUMP.dip) * Math.PI) : (JUMP.high / PARK_K) * 4 * u * (1 - u), r = J < 0 || u < 0 ? 0 : side * Math.PI * 2 * ss((u - 0.1) / 0.78);
      lift.rotation.z = r; lift.position.set(mid * Math.sin(r), h + mid * (1 - Math.cos(r)), 0); if (this.fx3) spring(dt, h > 0); shade.scale.setScalar(1 - 0.35 * Math.max(0, h) * PARK_K / JUMP.high); X?.high(Math.max(0, h) * PARK_K / JUMP.high); return r;
    },
    arrive() { return !!X?.arrive(); }, // 13강 전용 등장
    dispose() { X?.dispose(); if (P) freeParts(P); room?.dispose(); room = null; g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); },
  };
}
export const carSeats = (id) => PALS[(HOME_CAR[id] || HOME_CAR.roadster).model].length; // 👥 태울 수 있는 친구 수

// 🔥 9강 부스터 불꽃 (carup.md 5-7): 배기구 둘에서 세 겹(주황 → 노랑 → 흰빛), 끝으로 갈수록 옅어짐. 13강은 파랑. 한 번에 그림(진짜 불빛 0개)
//  더하기 빛(Additive)은 눈길에서 하얗게 날아가서 보통 섞기로 — 주황색이 살아 있음
function flameGeo(A, blue) {
  const pos = [], col = [], C = (blue ? [0x0f7bff, 0x39c8ff, 0xeafcff] : [0xff5a0a, 0xffa31f, 0xfff2b0]).map((h) => new THREE.Color(h)), N = 7;
  [[0.4, 3.1, 0.82], [0.27, 2.1, 0.94], [0.15, 1.2, 1]].forEach(([r, L, a], k) => {
    const c = C[k], ring = (i, z, w) => { const t = ((i + k * 0.5) / N) * Math.PI * 2; return [Math.cos(t) * w, Math.sin(t) * w, z]; }, z0 = 0.02 * k, z1 = L * 0.26, put = (p, al) => { pos.push(...p); col.push(c.r, c.g, c.b, al); };
    for (const sd of [-1, 1]) for (let i = 0; i < N; i++) { // 가운데가 볼록하고 끝이 뾰족한 모양: 입구 → 볼록 → 끝
      const p = [ring(i, z0, r * 0.55), ring(i + 1, z0, r * 0.55), ring(i, z1, r), ring(i + 1, z1, r), [0, 0.05 * L, L]].map(([x, y, z]) => [x + sd * A.exhaustOffset, y + A.exhaustY, z]);
      for (const [j, al] of [[0, a], [2, a], [1, a], [1, a], [2, a], [3, a], [2, a], [4, 0], [3, a]]) put(p[j], al);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); return g;
}

// 🪽 13강 옆 날개 (carup.md 5-7, 참고 그림 2-lv13.jpg): 뿌리는 넓고 끝은 좁은 각진 날개 + 뒤·앞 하늘빛 줄 + 끝 주황(차 색) 판. 09시 날개(carTuner.js)와 따로
function wingGeo(A, sd, color) {
  const L = A.sideWing.span * 1.12, pos = [], nor = [], col = [], srf = [], WHITE = new THREE.Color(0xf4f8ff), CYAN = new THREE.Color(0x4bf3ff), ACC = new THREE.Color(color), a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  // 여섯 면 덩어리: 안쪽 네모(x0, z 앞~뒤, y 아래~위) → 바깥 네모
  const block = (x0, q0, x1, q1, c, glow) => {
    const P8 = [[x0, q0], [x1, q1]].flatMap(([x, [z0, z1, y0, y1]]) => [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]].map(([X, Y, Z]) => new THREE.Vector3(X * sd, Y, Z)));
    for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7], [4, 5, 1, 0], [1, 5, 6, 2], [4, 0, 3, 7]]) {
      const q = sd > 0 ? f : [...f].reverse(), v = q.map((i) => P8[i]); n.crossVectors(a.subVectors(v[1], v[0]), b.subVectors(v[2], v[0])).normalize();
      for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i].toArray()); nor.push(...n.toArray()); col.push(c.r, c.g, c.b); srf.push(glow ? 1 : 0.3, glow ? 0 : 0.2, glow ? 1 : 0); }
    }
  };
  const R = [-0.62, 0.62, -0.07, 0.07], T = [-0.05, 0.5, -0.035, 0.035], at = (k) => R.map((r, i) => r + (T[i] - r) * k); // R 뿌리 · T 끝
  block(0, R, L, T, WHITE, false);
  const edge = (k0, k1, z0, z1, c, up = 0.012) => { const p = at(k0), q = at(k1), e = (o) => [z0 < 0 ? o[0] + z0 : o[1] + z0, z0 < 0 ? o[0] + z1 : o[1] + z1, o[2] - up, o[3] + up]; block(L * k0, e(p), L * k1, e(q), c, true); };
  edge(0.04, 1, 0.0, 0.06, CYAN); edge(0.04, 1, -0.055, 0.02, CYAN); // 뒤 끝 · 앞 끝
  { const s = (k) => { const o = at(k), z = o[0] + (o[1] - o[0]) * 0.62; return [z - 0.035, z + 0.035, o[3] - 0.01, o[3] + 0.012]; }; block(L * 0.12, s(0.12), L * 0.94, s(0.94), ACC, true); } // 윗면 차 색 줄
  block(L, [-0.1, 0.62, -0.09, 0.13], L + 0.09, [-0.02, 0.6, -0.06, 0.2], ACC, true); // 끝 판
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col], ['surf', srf]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
  return g;
}
// 날개 끝에서 뒤로 흐르는 빛줄 (끝으로 갈수록 옅어짐, 한 번에 그림)
function tipGeo(A, color) {
  const pos = [], col = [], c1 = new THREE.Color(0x4bf3ff), c2 = new THREE.Color(color), X = A.bw / 2 + 0.04 + A.sideWing.span * 1.12 + 0.05, N = 8;
  for (const sd of [-1, 1]) for (const [c, dy, w] of [[c2, 0.1, 0.05], [c1, 0, 0.035]]) for (const flat of [true, false]) for (let i = 0; i < N; i++) {
    const p = (k, s) => { const e = w * (1 - k * 0.6) * s; pos.push(sd * X * 0.985 + (flat ? e : 0), dy + (flat ? 0 : e), k); col.push(c.r, c.g, c.b, 0.9 * (1 - k) ** 1.4); }, u = i / N, v = (i + 1) / N;
    p(u, -1); p(u, 1); p(v, 1); p(u, -1); p(v, 1); p(v, -1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); return g;
}

/* 강화한 차에만 있는 것들. g = 땅에 붙는 것 · tilt = 차 몸에 붙는 것 */
// 13강 등장 빛기둥: 가장자리와 위쪽이 스르르 옅어짐
const pillarMat = () => new THREE.ShaderMaterial({ uniforms: { a: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float vH, vE; void main(){ vH = position.y / 11.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vE = abs(dot(normalize(normalMatrix * normal), normalize(-p.xyz))); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform float a; varying float vH, vE; void main(){ gl_FragColor = vec4(vec3(0.3, 0.85, 1.0), a * 0.5 * pow(vE, 1.6) * pow(max(0.0, 1.0 - vH), 1.5));\n#include <colorspace_fragment>\n}' });
let heatTex = null; const heatMap = () => heatTex ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 1, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(0.45, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(); // 모든 차가 같이 씀
const UP_T = 1.8, ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function extras(P, g, tilt, wheels) {
  const add = (to, geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; to.add(m); return m; }, glow = (o) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...o });
  const neon = P.neon.map((n, i) => add(g, n.geo, neonMat(n, i), 2)), doors = P.doors.map((d) => { const m = add(tilt, d.geo, tilt.children[0].material); m.position.copy(d.p); m.rotation.order = 'YXZ'; return { m, sd: d.sd, x: d.p.x }; });
  const N3 = P.fx >= 3, lamp = N3 && doors.length ? doorLight(P.anchors, P.doors, heatMap()) : null; let dv = 0; if (lamp) { tilt.add(lamp.sill); g.add(lamp.pool); }
  const rims = P.fx && P.lv >= 12 ? wheels.map((w) => { const m = rimGlow(P.anchors, Math.sign(w.m.position.x), P.glow); w.m.add(m); return m; }) : []; if (P.fx) P.ribbon?.geo.dispose(); // 새 빛 꼬리는 지나온 길을 따라 carFx.js가 그림
  const tail = P.ribbon && !P.fx && add(tilt, P.ribbon.geo, glow({ map: P.ribbon.map, vertexColors: true, side: THREE.DoubleSide }), 4); if (tail) tail.visible = false;
  const paint = tilt.children[0].material, wings = N3 ? P.wings.flatMap((w) => bladesOf(P.anchors).map((B, i) => { const sd = Math.sign(w.p.x), m = add(tilt, bladeGeo(B, sd, P.glow), paint); if (i) w.geo.dispose(); m.position.set(w.p.x - sd * 0.16, w.p.y + B.dy, w.p.z + B.dz); m.visible = false; Object.assign(m.userData, { sd, lag: B.lag, tip: i ? null : bladeTip(B, sd) }); return m; })) : P.wings.map((w) => { const sd = Math.sign(w.p.x), m = add(tilt, wingGeo(P.anchors, sd, P.color), paint); w.geo.dispose(); m.position.copy(w.p); m.visible = false; m.userData.sd = sd; return m; }), strips = P.strips && add(tilt, P.strips, tilt.children[0].material); if (strips) strips.visible = false;
  if (N3 && P.lv >= 13) { const c = new THREE.Color(P.glow); paint.userData.auraC.value.copy(c); if (strips) { const a = strips.geometry.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); } }
  // 부스터: 불꽃 + 눈길에 비친 빛. 찌그러진 차는 불꽃 없이 '푸슉' 연기만(carFx.js)
  const A = P.anchors, flame = P.fx && P.lv >= 9 && !P.dented ? createFlame(A, P.lv >= 13) : null, fire = flame ? (tilt.add(flame.mesh), flame.mesh) : P.lv >= 9 && !P.dented ? add(tilt, flameGeo(A, P.lv >= 13), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), 5) : null;
  const heat = fire && add(g, new THREE.PlaneGeometry(4.2, 5).rotateX(-Math.PI / 2).translate(0, 0.07, A.rearZ + 1.3), glow({ color: P.lv >= 13 ? 0x2f9dff : 0xff7a1e, map: heatMap(), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 3); if (fire) { fire.position.z = A.rearZ + 0.16; fire.visible = heat.visible = false; }
  const flare = fire && !flame && new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-A.exhaustOffset, A.exhaustY, 0.3, A.exhaustOffset, A.exhaustY, 0.3], 3)), new THREE.PointsMaterial({ size: 1.5, color: P.lv >= 13 ? 0x3aa8ff : 0xff8a2a, map: heatMap(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); if (flare) { flare.renderOrder = 6; flare.position.z = A.rearZ + 0.16; flare.visible = false; tilt.add(flare); }
  const canMorph = wings.length > 0 && !P.dented, tips = canMorph && !N3 ? add(tilt, tipGeo(A, P.color), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }), 5) : null; if (tips) { tips.position.set(0, A.sideWing.y, A.sideWing.z + 0.55); tips.visible = false; }
  let far = 0; // 점프로 뜬 정도 0~1: 바닥 빛이 넓고 옅게 (새 효과만)
  let boost = false, burn = 0, kick = -1, nk = 0, na = 1, vv = 0; // kick = 변신을 시작한 뒤 초
  const glowUp = () => neon.forEach((m, i) => { m.material.opacity = neonGlow(i, nk) * na * (1 + 0.35 * wing) * (1 - 0.7 * far); if (P.neon[i].spill) m.scale.set(1 + far * 0.45, 1, 1 + far * 0.3); });
  const veil = N3 && canMorph ? createVeil(A) : null; if (veil) g.add(veil.mesh); const UPS = veil ? 2.3 : UP_T;
  let beam = null, ring = null, up = -1, wing = 0, open = 0, want = 0, tl = 0, on = true, inside = false;
  if (P.lv >= 13 && !N3) {
    beam = add(g, new THREE.CylinderGeometry(2.1, 2.7, 22, 18, 1, true).translate(0, 11, 0), pillarMat(), 5); ring = add(g, new THREE.RingGeometry(1.95, 2.2, 40).rotateX(-Math.PI / 2).translate(0, 0.1, 0), glow({ color: 0x8fefff, side: THREE.DoubleSide }), 5); beam.visible = ring.visible = false;
  }
  const see = () => { for (const d of doors) d.m.visible = on && !inside; for (const m of wings) m.visible = on && wing > 0.02; if (tips) tips.visible = on && !inside && wing > 0.6; if (strips) strips.visible = on && !inside && wing > 0.25; if (lamp && (!on || inside)) lamp.set(0, 0, 0); if (fire) { heat.visible = burn > 0.02; fire.visible = heat.visible && !inside; if (flare) flare.visible = fire.visible; } }; // 불꽃은 멀리 있는 차에도
  return {
    show(v) { on = v; for (const m of neon) m.visible = true; if (!v) { for (const m of rims) m.visible = false; if (tail) tail.visible = false; if (beam) beam.visible = ring.visible = false; if (veil) veil.mesh.visible = false; } see(); }, // 멀리 있는 차 = 한 덩어리 + 바닥 네온
    inside(v) { inside = v; see(); },
    night(k, a) { nk = k; na = a; glowUp(); }, high(k) { if (P.neon[0]?.spill && k !== far) { far = k; glowUp(); } },
    doors(v) { want = v ? 1 : 0; },
    boost(v) { if (v && !boost && canMorph && kick < 0 && wing < 0.3) kick = 0; boost = v; }, get morph() { return wing; }, get coming() { return veil && up >= 0 ? up / UPS : -1; }, tipAt(i, v) { const m = wings.filter((q) => q.userData.tip)[i]; return m ? v.copy(m.userData.tip).applyMatrix4(m.matrixWorld) : null; }, get boosting() { return boost; },
    arrive() { if (P.lv < 13 || P.dented || up >= 0) return false; up = 0; return true; },
    live(dt, v, T, a) {
      if (on) for (const m of rims) rimAt(m, v, 0.8 * a);
      if (tail) { tl += ((v > 1.5 ? Math.min(1, v / 8) : 0) - tl) * (1 - Math.exp(-dt * 5)); tail.visible = on && tl > 0.02; tail.material.opacity = 0.8 * tl * a * (0.85 + 0.15 * Math.sin(T * 14)); tail.scale.z = 0.45 + 0.55 * tl; tail.position.z = P.anchors.rearZ * (1 - tail.scale.z); }
      if (fire && (boost || burn > 0)) { // 켜면 확 커졌다가 자리 잡음 · 끄면 빨리 사그라듦
        const was = burn; burn = boost ? Math.min(1, burn + dt / 0.12) : Math.max(0, burn - dt / 0.18); if ((was > 0.02) !== (burn > 0.02)) see();
        const f = 0.86 + 0.1 * Math.sin(T * 47) + 0.07 * Math.sin(T * 83 + 1); heat.material.opacity = (flame ? 0.5 : 0.75) * burn * f * a; if (flame) flame.set(burn, T, a); else { fire.scale.z = burn * f; fire.material.opacity = a * Math.min(1, burn * 1.6); flare.material.opacity = 0.7 * burn * f * a; }
      }
      if (N3 && doors.length) { // 문: 바깥으로 살짝 빠져나온 뒤 부드럽게 올라가 살짝 넘쳤다 섬 · 닫힐 땐 내려와 쏙 들어감
        if (Math.abs(want - open) > 5e-4 || Math.abs(dv) > 1e-3) { for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) { const d = Math.min(left, 1 / 120); dv += ((want - open) * (want ? 58 : 80) - dv * (want ? 10.5 : 15)) * d; open += dv * d; if (open < 0) { open = 0; dv = 0; } } if (Math.abs(want - open) < 5e-4 && Math.abs(dv) < 5e-3) { open = want; dv = 0; }
          const out = ss(open / 0.14), rise = Math.max(0, open - 0.07) / 0.93; for (const { m, sd, x } of doors) { m.position.x = x + sd * 0.07 * out; m.rotation.set(-1.08 * rise, sd * (0.05 * out + 0.2 * rise), 0); } }
        lamp.set(on && !inside ? Math.min(1, open * 1.4) : 0, nk, a);
      } else if (doors.length && Math.abs(want - open) > 0.001) { open += (want - open) * (1 - Math.exp(-dt * 9)); for (const { m, sd } of doors) m.rotation.set(-1.04 * open, sd * 0.24 * open, 0); }
      // 🪽 변신: 날개가 옆구리에서 위로 접힌 채 나와 → 탁 펴짐(조금 넘었다 돌아옴) · 온몸이 하늘빛 · 앞에서 뒤로 빛이 훑고 바닥에 고리 (부스터를 켠 동안 / 등장할 때)
      const w = (canMorph && boost) || (up >= 0 && (N3 ? up > 0.95 && up < 2.15 : up < 1.35)) ? 1 : 0;
      if (wings.length && w !== wing) {
        wing = w ? Math.min(1, wing + dt / (N3 ? 0.55 : 0.42)) : Math.max(0, wing - dt / 0.28); const o = Math.min(1, wing / 0.35), u = Math.max(0, (wing - 0.25) / 0.75) - 1, h = 1 + 2.7 * u * u * u + 1.7 * u * u; // h = 살짝 넘치며 펴짐
        if (N3) for (const m of wings) { const { sd, lag } = m.userData, q = Math.min(1, Math.max(0, (wing - lag) / (1 - lag))), s = Math.min(1, q / 0.3), e = Math.max(0, (q - 0.12) / 0.88) - 1, f = 1 + 2.3 * e * e * e + 1.3 * e * e; m.scale.set(0.25 + 0.75 * s, 0.3 + 0.7 * s, 0.3 + 0.7 * s); m.rotation.set(0, -sd * 1.4 * (1 - f), sd * 0.03); } // 옆구리를 따라 접혀 있다가 앞으로 펼쳐짐
        else for (const m of wings) { m.scale.set(0.2 + 0.8 * o, o, 0.4 + 0.6 * o); m.rotation.z = m.userData.sd * (0.13 + 1.35 * (1 - h)); } see(); glowUp();
      }
      if (canMorph && (wing > 0 || kick >= 0)) {
        if (kick >= 0 && (kick += dt) > 0.6) kick = -1; const k = kick / 0.6, L = A.bl / 2 + 0.6;
        paint.userData.aura.value.set((N3 ? 0.45 : 1) * wing * (0.85 + 0.15 * Math.sin(T * 9)) * a, kick < 0 || kick > 0.45 ? -99 : -L + (kick / 0.45) * 2 * L);
        if (N3 && wing > 0.9) for (const m of wings) m.rotation.z = m.userData.sd * (0.03 + Math.min(1, Math.abs(v) / 12) * (0.03 + 0.008 * Math.sin(T * 37))); // 바람에 살짝 휨
        vv += (v - vv) * (1 - Math.exp(-dt * 6)); if (tips) { tips.scale.z = 0.4 + Math.max(0, vv) * 0.3; tips.material.opacity = Math.min(1, Math.max(0, (wing - 0.6) / 0.4)) * Math.min(1, vv / 4) * a;
        } if (up < 0 && ring) { ring.visible = on && kick >= 0; if (kick >= 0) { ring.scale.setScalar(0.6 + 1.7 * (1 - (1 - k) ** 3)); ring.material.opacity = (1 - k) ** 1.5 * a; } }
      }
      if (veil) { if (up >= 0 && (up += dt) >= UPS) up = -1; veil.mesh.visible = on && up >= 0; if (up >= 0) veil.set(up / UPS, T, nk, a, P.glow); }
      else if (up >= 0) { up += dt; const k = up / UP_T, r = Math.max(0, (k - 0.18) / 0.82); if (k >= 1) up = -1; beam.visible = ring.visible = on && up >= 0; beam.material.uniforms.a.value = (k < 0.25 ? k / 0.25 : 1 - ss((k - 0.25) / 0.75)) * 0.75 * a; ring.scale.setScalar(0.7 + r * 2.8); ring.material.opacity = r > 0 ? (1 - r) * 0.9 * a : 0; }
    },
    dispose() { for (const m of [...neon, ...rims, tail, beam, ring, fire, heat, flare, tips, veil?.mesh, lamp?.sill, lamp?.pool]) if (m) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }, // 그림(map)은 모든 차가 같이 씀 → 안 버림
  };
}
