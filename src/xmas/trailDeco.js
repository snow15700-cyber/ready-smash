// 🎄 둘레길 연말 장식 — 1안 '🕯️ 따뜻한 눈길' (docs/dev/xmas.md 8-4 ③, 12/12 사용자 확정). ❄️ 겨울 스위치(SEASON_WINTER)일 때 campusBuild.js가 붙임. 오너먼트·선물 상자는 🎄 크리스마스(SEASON_XMAS)일 때만
// 길 자리는 src/campusTrail.js trailPoints()를 따라감 (길은 영구, 이 장식만 스위치로 켜고 끔)
// - 눈 덮인 잔디 띠(지붕 아래는 뺌) · 양옆 촛불 랜턴(2.5m마다) · 랜턴 발밑 둥근 빛 · 오너먼트 단 작은 눈 소나무 · 눈 둔덕
// - 곳곳 4곳: 눈사람 + 선물 상자 더미
// 노트북 규칙(3장): 반복 장식 = InstancedMesh · 실시간 조명 없음(발광 재질 userData.glow + 빛 번짐 Points + 랜턴 발밑 빛) ·
//   그림자 안 드리움 · liteGuard 단계가 내려가면 랜턴·나무 장식·빛 번짐 개수를 줄임(InstancedMesh.count)
import * as THREE from 'three';
import { canvasTex, seeded } from '../arena-kit.js';
import { CLIFF, ISLAND_BRIDGES, PITCH, PITCH_TREES, POND_MOUTHS, TRAIL_BENCHES } from '../campusLayout.js';
import { trailPoints } from '../campusTrail.js';
import { lite } from '../plazaLook.js';
import { SEASON_XMAS } from './flag.js';
import { photoClear } from './photoSpots.js';

const KEEP = [1, 1, 0.75, 0.5, 0.34]; // lite.step 0~4 → 보여 줄 몫

// 본관 유리 막대 ①·② 아래 (지붕 있는 길 — 눈·나무 없음, 랜턴만)
const ROOF = [{ x0: -36, x1: 8, z0: -30, z1: -17 }, { x0: 0, x1: 40, z0: -25, z1: -14.5 }];
const inR = (r, x, z, m = 0) => x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
const underRoof = (x, z) => ROOF.some((r) => inR(r, x, z));
// 놓으면 안 되는 곳 (광장 돌바닥·축구장·주차 빌딩·본관 기둥·전망대 데크·땅 끝·낚시 게시판·벤치)
const NO = [
  { x0: -22.5, x1: 22.5, z0: -10.5, z1: 33.5 }, // 광장 돌바닥
  { ...PITCH, z0: PITCH.z0 - 1, z1: PITCH.z1 + 1 }, // 축구장 (+ 골대 뒤)
  { x0: -34.35, x1: -22.85, z0: 17, z1: 33 }, // 🚗 주차 빌딩
  { x0: -7.5, x1: -0.5, z0: -28.5, z1: -19.5 }, { x0: 10, x1: 16, z0: -24, z1: -16 }, { x0: -34, x1: -30, z0: -27, z1: -21 }, // 본관 기둥
  { x0: 4, x1: 18, z0: 32.3, z1: 39 }, // 전망대 데크
];
function blocked(x, z, m = 0.3) {
  if (x < CLIFF.x0 + 0.5 || x > 33.2 || z < -30.3 || z > 38.2) return true;
  if (NO.some((r) => inR(r, x, z, m)) || PITCH_TREES.some(([a, b]) => Math.hypot(x - a, z - b) < 1.2 + m)) return true;
  if (POND_MOUTHS.some(([a, b]) => Math.hypot(x - a, z - b) < 1.15 + m)) return true; // 🌿 연못 정원 길목
  if (Math.hypot(x + 2.6, z - 35.4) < 1.4) return true; // 낚시 게시판
  if (x < CLIFF.x0 + 4.5 && ISLAND_BRIDGES.some((B) => Math.abs(z - B.z) < B.w / 2 + 0.9)) return true; // 🏝️ 섬 다리로 가는 길 입구
  if (TRAIL_BENCHES.some((B) => Math.hypot(x - B.x, z - B.z) < 1.6)) return true;
  return false;
}
const treeBelt = (x, z) => Math.abs(x) > 23.4 && Math.abs(x) < 27.4 && z > -9 && z < 32; // 광장 가장자리 소나무 줄(campusBuild.js)

const side = (p, d) => [p.x - p.dz * d, p.z + p.dx * d]; // 길 가운데에서 왼(+)·오른(−)쪽으로 d m
const noShadow = (o) => { o.castShadow = false; o.receiveShadow = false; o.userData.noCast = true; return o; };

// 같은 모양 여러 개 = InstancedMesh 하나. list 순서 = 중요한 것 먼저(뒤쪽부터 줄임)
function inst(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), o = new THREE.Object3D();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y || 0, t.z); o.rotation.set(0, t.ry || 0, 0);
    o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (t.c != null) m.setColorAt(i, new THREE.Color(t.c));
  });
  m.count = list.length;
  m.userData.full = list.length;
  return noShadow(m);
}
// 자리 번호 k(길 따라 0, 1, 2…)를 비트 뒤집은 순서로 → 앞에서 몇 개만 남겨도 길 전체에 고르게 듬성듬성 (같은 자리 양쪽 랜턴은 같이)
const rev = (k) => { let r = 0; for (let b = 0; b < 12; b++) r = (r << 1) | ((k >> b) & 1); return r; };
export const spread = (list) => list.map((t, i) => [rev(t.k ?? i), i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((e) => e[2]);

let SOFT = null;
const softTex = () => (SOFT ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));

// 길을 따라가는 띠 (폭 w, 높이 y). skip(p)인 점 사이는 비움. v = 길이 방향 거리 / vLen
function ribbon(S, w, y, mat, { skip = null, vLen = 1 } = {}) {
  const pos = [], uv = [], idx = [];
  S.forEach((p, i) => {
    const nx = -p.dz, nz = p.dx;
    for (const sd of [-1, 1]) { pos.push(p.x + nx * sd * w / 2, y, p.z + nz * sd * w / 2); uv.push(sd < 0 ? 0 : 1, p.s / vLen); }
    if (i && !(skip && (skip(p) || skip(S[i - 1])))) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return noShadow(new THREE.Mesh(g, mat));
}

function mergeCones(list) { // [반지름, 높이, 가운데 높이] — 원뿔 여러 단을 한 모양으로
  const gs = list.map(([r, h, y]) => new THREE.ConeGeometry(r, h, 7).translate(0, y, 0).toNonIndexed());
  const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3);
  let o = 0; for (const g of gs) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

function snowman(M) {
  const g = new THREE.Group();
  for (const [r, y] of [[0.48, 0.42], [0.34, 1.08], [0.24, 1.55]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), M.snow); b.position.y = y; g.add(b); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), M.carrot); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.56, 0.3); g.add(nose);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 16), M.red); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.33; g.add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.04), M.red); tail.position.set(0.16, 1.2, 0.24); tail.rotation.z = 0.25; g.add(tail);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 12), M.black); hat.position.y = 1.86; g.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14), M.black); brim.position.y = 1.74; g.add(brim);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), M.black); e.position.set(s * 0.08, 1.62, 0.21); g.add(e); }
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.55, 5), M.wood); arm.position.set(s * 0.45, 1.15, 0); arm.rotation.z = s * -1.0; g.add(arm); }
  return g;
}
function giftPile(M, rnd) {
  const g = new THREE.Group();
  const C = [[M.red, M.gold], [M.green, M.cream], [M.cream, M.red], [M.blue, M.cream], [M.gold, M.red]];
  [[0, 0, 0.6], [0.65, 0.1, 0.45], [-0.5, 0.25, 0.42], [0.15, -0.55, 0.38], [0.1, 0.05, 0.36]].forEach(([dx, dz, s], i) => {
    const [a, b] = C[i % C.length], y = i === 4 ? 0.6 + s / 2 : s / 2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), a); box.position.set(dx, y, dz); box.rotation.y = rnd() * 1.5; g.add(box);
    for (const [w, d] of [[1.02, 0.16], [0.16, 1.02]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(s * w, s * 1.02, s * d), b); r.position.copy(box.position); r.rotation.copy(box.rotation); g.add(r); }
  });
  return g;
}

// 랜턴 한 묶음: 쇠 받침·불 켜진 유리·지붕 + 발밑 빛 (l.y = 땅 높이) — 새 광장 섬(games/island/lights.js)도 같이 씀
export function lanternSet(L) {
  // 랜턴 빛이 바닥에 번지는 둥근 빛 — 랜턴이 실제로 선 자리에만 하나씩 (12/13: 예전 길 띠는 랜턴 사이에 빛이 떠 있었음)
  const poolT = canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,200,120,0.85)'); gr.addColorStop(0.45, 'rgba(255,190,110,0.3)'); gr.addColorStop(1, 'rgba(255,180,100,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const glassMat = lam(0xffc768, { emissive: 0xffb04a, emissiveIntensity: 0.5 }); glassMat.userData.glow = [0.5, 1.5];
  const iron = lam(0x2b2a30);
  const parts = [
    inst(new THREE.BoxGeometry(0.28, 0.08, 0.28), iron, L.map((l) => ({ ...l, y: (l.y || 0) + 0.04 }))),
    inst(new THREE.BoxGeometry(0.2, 0.36, 0.2), glassMat, L.map((l) => ({ ...l, y: (l.y || 0) + 0.3 }))),
    inst(new THREE.ConeGeometry(0.2, 0.14, 4), iron, L.map((l) => ({ ...l, y: (l.y || 0) + 0.54, ry: l.ry + Math.PI / 4 }))),
  ];
  const pool = inst(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), poolMat, L.map((l) => ({ ...l, y: (l.y || 0) + 0.045 })));
  pool.renderOrder = 2; pool.visible = false;
  return { parts, pool, poolMat };
}
// 빛 번짐 점 [{ p, c }]
export function haloSet(H) {
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(H.flatMap((h) => h.p), 3));
  hg.setAttribute('color', new THREE.Float32BufferAttribute(H.flatMap((h) => new THREE.Color(h.c).toArray()), 3));
  const haloMat = new THREE.PointsMaterial({ size: 0.9, map: softTex(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const halos = noShadow(new THREE.Points(hg, haloMat));
  halos.renderOrder = 3; halos.visible = false; halos.userData.noFocus = true;
  return { hg, haloMat, halos };
}

export function buildTrailDeco(anim) {
  const rnd = seeded(1212);
  const S = trailPoints();
  const root = new THREE.Group(); root.name = 'xmas-trail';
  const inst0 = new THREE.Group(); inst0.userData.noBake = true; root.add(inst0); // 개수를 바꾸는 것들은 합치지 않음
  noShadow(root);

  // 1) 눈 덮인 잔디 띠 (가장자리 흐리게, 지붕 아래·광장 돌바닥 위는 뺌)
  const snowT = canvasTex(64, 8, (g) => {
    const gr = g.createLinearGradient(0, 0, 64, 0);
    for (const [k, a] of [[0, 0], [0.2, 0.9], [0.8, 0.9], [1, 0]]) gr.addColorStop(k, `rgba(244,248,251,${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 8);
  });
  const snowMat = lam(0xffffff, { map: snowT, transparent: true, depthWrite: false });
  const snow = ribbon(S, 7.4, 0.008, snowMat, { skip: (p) => underRoof(p.x, p.z) || inR(NO[0], p.x, p.z, -0.6) || inR(NO[4], p.x, p.z) });
  snow.renderOrder = 1; snow.userData.noBake = true; root.add(snow);

  // 3) 놓을 것 모으기
  const lanterns = [], pines = [], orns = [], mounds = [], hl = [];
  S.forEach((p, i) => {
    if (i % 5 === 0) for (const sd of [-1, 1]) { // 2.5m마다 양쪽 랜턴
      const [x, z] = side(p, sd * (p.w / 2 + 0.35));
      if (blocked(x, z, 0.15)) continue;
      lanterns.push({ x, z, ry: rnd() * 0.6, k: i / 5 });
      hl.push({ p: [x, 0.32, z], c: '#ffb04a', k: i / 5 });
    }
    if (i % 12 === 6) { // 6m마다 엇갈려 작은 눈 소나무 (지붕 아래·소나무 줄·막힌 곳은 건너뜀)
      const sd = Math.floor(i / 12) % 2 ? 1 : -1, k = 0.75 + rnd() * 0.45;
      const [x, z] = side(p, sd * (p.w / 2 + 1.6 + rnd() * 0.6));
      if (blocked(x, z, 0.9) || underRoof(x, z) || treeBelt(x, z) || photoClear(x, z)) return;
      const n = pines.length;
      pines.push({ x, z, s: k, ry: rnd() * 6 });
      const cs = ['#c81f2a', '#f2c14e', '#e8e8f0', '#2a6fc2'];
      for (let j = 0; j < 9; j++) { const a = j * 2.4 + rnd(), h = 0.7 + (j / 9) * 1.5, r = (1 - (h - 0.5) / 2.2) * 0.75 * k; orns.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: h * k, s: 0.09 + rnd() * 0.04, c: cs[j % 4], k: n * 9 + j }); }
      for (let j = 0; j < 6; j++) { const a = j * 1.9 + rnd(), h = 0.6 + (j / 6) * 1.6, r = (1 - (h - 0.5) / 2.2) * 0.8 * k; hl.push({ p: [x + Math.cos(a) * r, h * k, z + Math.sin(a) * r], c: j % 2 ? '#fff1c4' : '#ffd27a', k: 200 + n * 6 + j }); }
    }
    if (i % 7 === 3) for (const sd of [-1, 1]) { // 길가 눈 둔덕
      const [x, z] = side(p, sd * (p.w / 2 + 0.9 + rnd() * 1.4));
      if (blocked(x, z, 0.4) || underRoof(x, z) || photoClear(x, z)) continue;
      mounds.push({ k: mounds.length, x, z, sx: 0.6 + rnd() * 0.6, sy: 0.18 + rnd() * 0.1, sz: 0.5 + rnd() * 0.5, ry: rnd() * 3 });
    }
  });

  // 랜턴: 검은 쇠 받침·지붕 + 불 켜진 유리(낮엔 은은, 밤엔 환하게)
  const L = spread(lanterns);
  const { parts: lanternParts, pool, poolMat } = lanternSet(L);
  // 눈 소나무: 줄기 + 원뿔 3단 + 눈 모자 + 오너먼트
  const pineParts = [
    inst(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 6).translate(0, 0.25, 0), lam(0x6d4a2e), pines),
    inst(mergeCones([[0.8, 1.1, 0.75], [0.62, 0.95, 1.3], [0.42, 0.8, 1.8]]), lam(0x2f6b3c, { flatShading: true }), pines),
    inst(mergeCones([[0.5, 0.35, 1.95], [0.3, 0.3, 2.25]]), lam(0xf4f8fb, { flatShading: true }), pines),
  ];
  const ornMesh = inst(new THREE.SphereGeometry(1, 8, 6), lam(0xffffff, { emissive: 0x331100 }), spread(orns));
  const moundMesh = inst(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xf4f8fb), spread(mounds));
  ornMesh.visible = SEASON_XMAS; // 겨울만 켜져 있으면 눈 덮인 소나무만
  inst0.add(...lanternParts, pool, ...pineParts, ornMesh, moundMesh);

  // 빛 번짐 점 (Points 하나, 밤에만)
  const H = spread(hl);
  const { hg, haloMat, halos } = haloSet(H);
  inst0.add(halos);
  inst0.userData.nightFx = (night) => {
    haloMat.opacity = night * 0.85; halos.visible = night > 0.04;
    poolMat.opacity = night * 0.75; pool.visible = night > 0.04;
  };

  // 4) 눈사람 + 선물 상자 더미 4곳 (움직이지 않음 → 광장 합치기에 묶임)
  const M = { snow: lam(0xf7fafc), carrot: lam(0xff7a1a), red: lam(0xc81f2a), black: lam(0x222226), wood: lam(0x6d4a2e), gold: lam(0xd9b35a), green: lam(0x2f6b3c), cream: lam(0xf4ead2), blue: lam(0x2a5db0) };
  for (const [fx, fz] of [[-33, 8], [23.4, -19.5], [28.6, 17], [-27, 36]]) {
    const p = S.reduce((b, q) => (Math.hypot(q.x - fx, q.z - fz) < Math.hypot(b.x - fx, b.z - fz) ? q : b), S[0]);
    let placed = false;
    for (const sd of [-1, 1]) {
      const [sx, sz] = side(p, sd * (p.w / 2 + 1.5)), [gx, gz] = side(p, sd * (p.w / 2 + 1.4));
      const o = [gx + p.dx * 1.6, gz + p.dz * 1.6];
      if (placed || blocked(sx, sz, 0.7) || blocked(o[0], o[1], 0.9)) continue;
      const sm = snowman(M); sm.position.set(sx, 0, sz); sm.lookAt(p.x, 0, p.z); root.add(sm);
      if (SEASON_XMAS) { const gp = giftPile(M, rnd); gp.position.set(o[0], 0, o[1]); root.add(gp); }
      placed = true;
    }
  }
  root.traverse(noShadow);

  // 5) 느린 PC: liteGuard 단계가 내려가면 개수 줄이기 (단계가 바뀔 때만 계산)
  let step = -1;
  anim.push(() => {
    if (lite.step === step) return;
    step = lite.step;
    const k = KEEP[step] ?? 0.34;
    for (const m of [...lanternParts, pool, ornMesh, moundMesh]) m.count = Math.ceil(m.userData.full * k);
    hg.setDrawRange(0, Math.ceil(H.length * k));
    snow.visible = step < 4;
  });
  return root;
}
