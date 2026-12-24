// 🚗 마을에서 보는 내 차 (docs/dev/village.md 25·26장): 09시 차(homeCars.js)를 색 칠한 덩어리로 합침
//  flatCar = 차고에 세워 둔 차(그리기 1번) · rideCar = 타고 다니는 차(몸·유리·불빛 + 도는 바퀴 4개)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { CAR_SPECS } from '../../arena-cars.js';
import { HOME_CAR, makeHomeCar } from '../home/homeCars.js';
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

// 밖에서 보는 내 차 (열린 차고 안). 크기·자리는 homeGarage.js와 같음(0.62배, 앞이 문턱)
export function flatCar(id) {
  const car = makeHomeCar(id, { parked: true }), list = []; car.scale.setScalar(PARK_K); car.rotation.y = Math.PI; car.updateMatrixWorld(true);
  car.traverse((o) => { if (o.isMesh) list.push(painted(o)); });
  const g = join(list); g.computeBoundingBox(); g.translate(...slotOf(g.boundingBox.max.z)); g.computeBoundingSphere();
  return g;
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

// → { g(그룹, 앞 = −z, 원래 크기), wheels[{ m, front }], axle(가운데 ~ 바퀴), wr(바퀴 반지름), front(가운데 ~ 앞 끝), seat(h, 자리 0 = 운전석) → [x, 발 높이, z], seats(태울 친구 수), slot(차고 안 자리), glass, brake(on), night(k), low(on), fade(a), dispose }
export function rideCar(id) {
  const model = (HOME_CAR[id] || HOME_CAR.roadster).model, car = makeHomeCar(id, { parked: true }), body = [], glass = [], glow = [], tyre = new Map();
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
  const g = new THREE.Group(), tilt = new THREE.Group(), toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }); g.rotation.order = 'YXZ'; g.add(tilt);
  const shell = [new THREE.Mesh(join(body), toon)]; tilt.add(shell[0]);
  const glassM = new THREE.MeshBasicMaterial({ color: 0x23364a, transparent: true, opacity: 0.45, depthWrite: false }); if (glass.length) { const m = new THREE.Mesh(join(glass), glassM); m.renderOrder = 3; tilt.add(m); shell.push(m); }
  const glowM = new THREE.MeshBasicMaterial({ vertexColors: true }); if (glow.length) { const m = new THREE.Mesh(join(glow), glowM); tilt.add(m); shell.push(m); }
  // 바퀴: 바퀴 가운데를 원점으로 옮긴 한 덩어리씩 + 도는 게 보이게 살 두 줄
  const wheels = []; let axle = 0.95, wr = 0.38;
  for (const list of tyre.values()) {
    const q = list[0].position, geos = list.map((o) => painted(o).translate(-q.x, -q.y, -q.z)); axle = Math.abs(q.z); wr = q.y;
    for (const a of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, wr * 1.05, wr * 0.16), new THREE.MeshBasicMaterial({ color: 0x4a5058 })); m.rotation.x = a; m.updateMatrixWorld(true); geos.push(painted(m)); m.geometry.dispose(); m.material.dispose(); }
    const m = new THREE.Mesh(join(geos), toon); m.position.copy(q); m.rotation.order = 'YXZ'; g.add(m); wheels.push({ m, front: q.z < 0 });
  }
  // 전조등·뒷등 번짐 (점 4개 = 그리기 1번) + 길에 비친 빛 (진짜 불빛 0개, 5장 규칙)
  const dot = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const hw = (box3.max.x - box3.min.x) / 2 - 0.62, ly = model === 'sleigh' ? 0.95 : CAR_SPECS[model].cy + 0.08, lp = new THREE.BufferGeometry();
  lp.setAttribute('position', new THREE.Float32BufferAttribute([-hw, ly, box3.min.z - 0.12, hw, ly, box3.min.z - 0.12, -hw, ly, box3.max.z + 0.1, hw, ly, box3.max.z + 0.1], 3));
  const lc = new THREE.Float32BufferAttribute([1, 0.93, 0.72, 1, 0.93, 0.72, 1, 0.1, 0.1, 1, 0.1, 0.1], 3); lp.setAttribute('color', lc);
  const lm = new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: dot((x) => { const q = x.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, '#fff'); q.addColorStop(0.25, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); }) });
  tilt.add(new THREE.Points(lp, lm));
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffdc9a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, map: dot((x) => { x.globalCompositeOperation = 'lighter'; for (const s of [-1, 1]) { x.save(); x.translate(64 + s * 12, 76); x.scale(0.62, 1); const q = x.createRadialGradient(0, 34, 2, 0, 0, 50); q.addColorStop(0, 'rgba(255,255,255,.6)'); q.addColorStop(0.45, 'rgba(255,255,255,.24)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.beginPath(); x.arc(0, 0, 50, 0, 7); x.fill(); x.restore(); } }) });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 15).rotateX(-Math.PI / 2), beamM); beam.position.set(0, 0.1, box3.min.z - 5.9); beam.renderOrder = 2; g.add(beam);
  const shadeM = new THREE.MeshBasicMaterial({ color: 0x0b1020, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, map: dot((x) => { x.filter = 'blur(9px)'; x.fillStyle = '#fff'; x.fillRect(22, 16, 84, 96); }) });
  const shade = new THREE.Mesh(new THREE.PlaneGeometry((box3.max.x - box3.min.x) * 1.15, (box3.max.z - box3.min.z) * 1.12).rotateX(-Math.PI / 2), shadeM); shade.position.y = 0.05; shade.renderOrder = 1; g.add(shade);
  const S = SEAT[model]; let low = null, isLow = false, room = null, inn = false; // room = 1인칭에서 보는 차 안
  return {
    id, g, tilt, wheels, axle, wr, front: -box3.min.z, back: box3.max.z, half: (CAR_SPECS[model]?.bw || 1.9) / 2, slot: slotOf(-box3.min.z * PARK_K), open: !!S.open, glass: glassM,
    seats: PALS[model].length,
    seat(h, i = 0) { const b = S.roof - 0.06 - h * DRIVER_K, y = S.open ? Math.max(b, S.y - h * DRIVER_K * 0.55) : b, q = PALS[model][i - 1]; return q ? [q[0], y + (q[2] || 0), S.z + q[1]] : [S.x, y, S.z]; },
    brake(on) { const v = on ? 1 : 0.4; if (lc.getX(2) !== v) { for (const i of [2, 3]) lc.setXYZ(i, v, 0.1 * v, 0.1 * v); lc.needsUpdate = true; } },
    low(on) { // 여러 대일 때 멀리 있는 차: 그리기 1번짜리로 바꿈
      if (on === isLow) return; isLow = on; if (on && !low) { low = new THREE.Mesh(lowCar(id), toon); tilt.add(low); }
      for (const m of [...tilt.children, ...wheels.map((w) => w.m), shade]) if (m !== room?.g) m.visible = (m === low) === on; beam.visible = false;
    },
    night(k, off = false) { lm.opacity = off ? 0 : (0.25 + 0.6 * k) * this.alpha; beamM.opacity = 0.5 * k * this.alpha; beam.visible = k > 0.02 && !isLow; }, // off = 시동 끔
    alpha: 1,
    fade(a) { // 스르륵 (남의 차). night()은 그 뒤에
      if (a === this.alpha) return; this.alpha = a; shadeM.opacity = 0.42 * a; glassM.opacity = 0.45 * a;
      for (const m of [toon, glowM]) { m.opacity = a; if (m.transparent !== a < 1) { m.transparent = a < 1; m.needsUpdate = true; } }
    },
    // 👀 1인칭: 차 안을 보이고 바깥 몸통은 숨김 · 눈 자리 [x, y, z](원래 크기, 뒷자리는 앞 의자 사이로) | null(차 안 모양이 없는 차) · body = 차 안이 보일 때 앉은 사람의 발 (지붕에 맞춰 낮춘 seat 대신)
    eye(i = 0) { const E = insideOf(id)?.eye, q = PALS[model][i - 1]; return !E || !q ? E || null : q[1] < 0.5 ? [-E[0], E[1], E[2]] : [q[0] * 0.6, E[1] + 0.1, E[2] + q[1] - 0.2]; },
    body(i = 0) { const E = inn && insideOf(id)?.eye, q = PALS[model][i - 1]; return E ? [q ? q[0] : E[0], E[1] - 1.2 * DRIVER_K, E[2] + (q ? q[1] : 0)] : null; },
    inside(on, hand, speed = 0, turn = 0, night = 0, seat = 0) { if (!insideOf(id)) return; if (on && !room) { room = carInside(id, hand); tilt.add(room.g); } if (on !== inn) { inn = on; if (room) room.g.visible = on; for (const m of shell) m.visible = !on; } if (on) room.set(speed, turn, night, seat); },
    dispose() { room?.dispose(); room = null; g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); },
  };
}
export const carSeats = (id) => PALS[(HOME_CAR[id] || HOME_CAR.roadster).model].length; // 👥 태울 수 있는 친구 수
