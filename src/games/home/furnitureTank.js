// 🏠 내 집 6-3 🐟 수조 (docs/dev/home.md 6단계 · 참고 그림 docs/dev/ref/home/E-2-big-tank.jpg)
// 작은 수조(tank, 1마리) · 큰 수조(tankBig, 1.5×0.5 · 3마리) — 가방에서 넣은 '진짜 낚시 물고기'가 헤엄침.
// 규칙은 furniture.js와 같음(원점 = 바닥 칸 가운데 · 앞 = +z). 모양 함수는 (g, data): data.fish = [물고기 id 또는 { f, cm, c, top, wk } …]
// 12/18 다시 기획(사용자 확정): 크기 = cm 비례(가장 큰 것이 수조에 꽉 차게 맞춤) · 앞에 명패(가장 대단한 한 마리: 이름·cm·👑 내 최고·🏆 이번 주 순위·잡은 날)
import * as THREE from 'three';
import { rbox, toon, glassMat } from './homeBuild.js';
import { C, cyl, ball } from './furnKit.js';
import { makeModel } from '../fishing/models.js';
import { solidBox } from './furnitureShow.js';
import { seeded } from '../../arena-kit.js';
import { CATCH, scoreOfCm, sizeTier } from '../fishing/rules.js';

import { TANK_CAP } from './rules.js';
export const TANK_MAX = TANK_CAP;
export const TANK_SAMPLE = {
  tank: ['mackerel', 'puffer', 'goldball'],
  tankBig: ['seabream', 'mackerel', 'octopus', 'rockfish', 'yellowtail', 'puffer', 'dragon', 'lattegoby'],
};

// 진짜 물고기 한 마리 — 길이 1로 맞추고 가운데 맞춤 (머리 = +x) · hr = 높이/길이 · dr = 두께/길이 (outer.scale로 키움)
function tankFish(id) {
  const m = makeModel(id), turn = new THREE.Group(), outer = new THREE.Group();
  turn.add(m);
  if (m.userData.faceZ) m.rotation.y = Math.PI / 2; // 문어·오징어 = 앞이 +z → +x로
  const sz = solidBox(turn).getSize(new THREE.Vector3()), L = Math.max(sz.x, sz.z, 1e-3);
  m.scale.multiplyScalar(1 / L);
  const c = solidBox(turn).getCenter(new THREE.Vector3());
  m.position.sub(c);
  m.traverse((o) => { o.castShadow = false; });
  outer.add(turn);
  return { outer, turn, m, hr: sz.y / L, dr: Math.min(sz.x, sz.z) / L };
}
// 물고기 칸 → { f, cm } (cm 모르면 그 물고기 보통 크기)
export const tankEntry = (e) => { const o = typeof e === 'string' ? { f: e } : e || {}; return { ...o, cm: +o.cm > 0 ? +o.cm : CATCH[o.f]?.base || 30, known: +o.cm > 0 }; };
// 길이(m) = cm × k — k는 보통(40cm = len)이되, 가장 큰 물고기가 수조 가로·높이에 꽉 차게 줄임 (모두 같은 비율 = cm 비례)
export function tankScale(list, box, len) {
  let k = len / 40;
  for (const f of list) k = Math.min(k, (box.hx * 2 * 0.82) / f.cm, ((box.y1 - box.y0) * 0.92) / (f.cm * Math.max(f.hr, 0.2)));
  return k;
}

// 물속 물고기들: 상자(가로 반폭 hx · 바닥 y0 ~ 위 y1 · 깊이 반폭 hz) 안에서 좌우로 왔다 갔다
function swimFish(g, items, box, len, seed) {
  const R = seeded(seed), list = [], made = [];
  for (const e of items) { try { made.push({ ...tankEntry(e), ...tankFish(tankEntry(e).f) }); } catch { /* 모르는 물고기 */ } }
  const k = tankScale(made, box, len);
  made.forEach((f, i) => {
    const L = Math.max(0.04, f.cm * k), hl = L / 2, hh = (L * f.hr) / 2, hz = (L * f.dr) / 2;
    f.outer.scale.setScalar(L);
    const n = Math.max(made.length, 1), lane = (i + 0.5) / n, span = Math.max(0, box.y1 - box.y0 - hh * 2);
    const y = box.y0 + hh + span * ((lane * 0.6 + R() * 0.4) % 1);
    const z = (R() * 2 - 1) * Math.max(0, box.hz - hz);
    const room = Math.max(0, box.hx - hl), r = Math.max(0.01, room * (0.55 + R() * 0.45)), cx = (R() * 2 - 1) * Math.max(0, room - r);
    const w = (0.35 + R() * 0.3) * Math.min(1, 0.25 / Math.max(L, 0.05) + 0.4), ph = R() * 6.28; // 큰 물고기는 느긋하게
    f.outer.position.set(cx, y, z); g.add(f.outer);
    list.push({ ...f, y, cx, r, w, ph });
  });
  return (t) => {
    for (const f of list) {
      const a = t * f.w + f.ph, vx = Math.cos(a);
      f.outer.position.x = f.cx + Math.sin(a) * f.r;
      f.outer.position.y = f.y + Math.sin(a * 1.7) * 0.012;
      f.turn.rotation.y = (1 - Math.max(-1, Math.min(1, vx * 3))) / 2 * Math.PI; // 끝에서 천천히 돌아섬
      f.m.userData.anim?.(t * 0.6 + f.ph);
    }
  };
}

// 수초 (잎이 줄줄이, 흔들림)
function weed(g, x, y, z, h, col, sway) {
  const piv = new THREE.Group(); piv.position.set(x, y, z); g.add(piv);
  const lm = toon(col), n = Math.max(3, Math.round(h / 0.05));
  cyl(piv, 0.005, 0.008, h, toon(0x3f8a45), 0, h / 2, 0, 5);
  for (let i = 0; i < n; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), lm);
    const s = 1 - i / n * 0.45; leaf.scale.set(0.018 * s, 0.045 * s, 0.008);
    leaf.position.set((i % 2 ? 1 : -1) * 0.016, h * (i + 0.6) / (n + 0.3), 0); leaf.rotation.z = (i % 2 ? -1 : 1) * 0.7; piv.add(leaf);
  }
  sway.push((t) => { piv.rotation.z = Math.sin(t * 1.1 + x * 9) * 0.12; });
}
// 보물 상자
function chest(g, x, y, z, s, ry) {
  const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = ry; c.scale.setScalar(s); g.add(c);
  const br = toon(0x9a6436), gd = toon(C.gold);
  rbox(c, 0.1, 0.055, 0.07, br, 0, 0.0275, 0, 0.008);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 12, 1, false, 0, Math.PI), br);
  lid.rotation.z = Math.PI / 2; lid.rotation.y = 0; lid.rotation.x = -Math.PI / 2; lid.position.y = 0.055; c.add(lid);
  for (const sx of [-1, 1]) rbox(c, 0.012, 0.058, 0.074, gd, sx * 0.035, 0.03, 0, 0.003);
  rbox(c, 0.022, 0.026, 0.01, gd, 0, 0.05, 0.036, 0.003);
}
// 물방울 (아래에서 올라감)
function bubbles(g, xs, y0, y1, sway) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false });
  const bs = [];
  xs.forEach(([x, z], k) => { for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.006 + (i % 2) * 0.004, 8, 6), m); b.userData.ns = true; g.add(b); bs.push({ b, x, z, o: i / 4 + k * 0.13 }); } });
  sway.push((t) => { for (const q of bs) { const u = (t * 0.22 + q.o) % 1; q.b.position.set(q.x + Math.sin(u * 14 + q.o * 9) * 0.008, y0 + (y1 - y0) * u, q.z); } });
}

// 그림 속 수조: 나무 받침장(문 doors짝) + 나무 받침판 + 유리 수조(big = 위 나무 테두리) + 모래·돌·수초·보물 상자
function aquarium(g, data, o) {
  const w = toon(C.wood), wd = toon(C.woodDark), knob = toon(0x8a5a32);
  const W = o.W, D = 0.48, CH = 0.4, sway = [];
  // 받침장
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(g, 0.06, CH, 0.06, wd, sx * (W / 2 - 0.04), CH / 2, sz * (D / 2 - 0.04), 0.012);
  rbox(g, W - 0.06, CH - 0.08, D - 0.06, w, 0, CH / 2 + 0.01, 0, 0.02);
  rbox(g, W + 0.02, 0.05, D + 0.02, w, 0, CH + 0.005, 0, 0.02); // 윗판
  const dw = (W - 0.16) / o.doors;
  for (let i = 0; i < o.doors; i++) {
    const x = -(W - 0.16) / 2 + dw * (i + 0.5);
    rbox(g, dw - 0.02, CH - 0.14, 0.02, wd, x, CH / 2 + 0.01, D / 2 - 0.02, 0.012);
    rbox(g, dw - 0.07, CH - 0.2, 0.012, w, x, CH / 2 + 0.01, D / 2 - 0.006, 0.008);
    ball(g, 0.016, knob, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), CH / 2 + 0.02, D / 2 + 0.01, 8);
  }
  // 유리 수조
  const y0 = CH + 0.03, GW = W - 0.14, GD = 0.38, H = o.H;
  rbox(g, GW + 0.04, 0.03, GD + 0.04, wd, 0, y0 + 0.015, 0, 0.012); // 나무 받침판
  const gb = y0 + 0.03;
  const gm = glassMat(); gm.opacity = 0.1; const gl = new THREE.Mesh(new THREE.BoxGeometry(GW, H, GD), gm); gl.position.set(0, gb + H / 2, 0); gl.userData.ns = true; g.add(gl);
  const edge = new THREE.MeshStandardMaterial({ color: 0xbfe6f5, transparent: true, opacity: 0.55, roughness: 0.1, depthWrite: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.014, H, 0.014), edge); e.position.set(sx * GW / 2, gb + H / 2, sz * GD / 2); e.userData.ns = true; g.add(e); }
  if (o.rim) {
    for (const sz of [-1, 1]) rbox(g, GW + 0.05, 0.035, 0.035, w, 0, gb + H, sz * (GD / 2 + 0.005), 0.012);
    for (const sx of [-1, 1]) rbox(g, 0.035, 0.035, GD + 0.05, w, sx * (GW / 2 + 0.005), gb + H, 0, 0.012);
  } else {
    for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(GW, 0.012, 0.012), edge); e.position.set(0, gb + H, sz * GD / 2); g.add(e); }
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, GD), edge); e.position.set(sx * GW / 2, gb + H, 0); g.add(e); }
  }
  // 물 (위 물결 면은 조금 밝게)
  const WH = H * 0.86;
  const water = new THREE.Mesh(new THREE.BoxGeometry(GW - 0.02, WH, GD - 0.02), new THREE.MeshBasicMaterial({ color: 0x4fb6f0, transparent: true, opacity: 0.4, depthWrite: false }));
  water.position.set(0, gb + WH / 2, 0); water.userData.ns = true; g.add(water);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(GW - 0.02, GD - 0.02), new THREE.MeshBasicMaterial({ color: 0xd2f1ff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
  top.rotation.x = -Math.PI / 2; top.position.set(0, gb + WH, 0); top.userData.ns = true; g.add(top);
  // 모래 (낮은 언덕 몇 개)
  const sand = toon(0xf3e0b0), R = seeded(o.seed);
  rbox(g, GW - 0.02, 0.05, GD - 0.02, sand, 0, gb + 0.025, 0, 0.015);
  for (let i = 0; i < o.dunes; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), sand); d.scale.set(0.12 + R() * 0.1, 0.03 + R() * 0.03, 0.08 + R() * 0.05); d.position.set((R() * 2 - 1) * (GW / 2 - 0.12), gb + 0.045, (R() * 2 - 1) * 0.08 - 0.03); g.add(d); }
  const sy = gb + 0.05;
  // 돌
  const rk = toon(0x8f979f, { flatShading: true }), rk2 = toon(0xa9b1b8, { flatShading: true });
  for (const [x, z, s] of o.rocks) { const r = ball(g, s, R() > 0.5 ? rk : rk2, x * GW / 2, sy + s * 0.3, z, 6); r.scale.y = 0.6; }
  for (let i = 0; i < o.pebbles; i++) { const p = ball(g, 0.012 + R() * 0.01, rk2, (R() * 2 - 1) * (GW / 2 - 0.04), sy + 0.004, (R() * 2 - 1) * 0.14, 5); p.scale.y = 0.5; }
  // 수초
  for (const [x, z, h, k] of o.weeds) weed(g, x * GW / 2, sy, z, h * WH, k ? 0x6fbf5a : 0x4fa35a, sway);
  // 보물 상자
  for (const [x, z, ry] of o.chests) chest(g, x * GW / 2, sy - 0.005, z, o.chestS, ry);
  bubbles(g, o.bub.map(([x, z]) => [x * GW / 2, z]), sy, gb + WH, sway);
  // 진짜 물고기
  const fish = (Array.isArray(data?.fish) ? data.fish : []).slice(0, o.max);
  g.userData.fishN = fish.length; // 🐱 물고기가 있으면 고양이가 구경 옴 (homeCat.js)
  const swim = swimFish(g, fish, { hx: GW / 2 - 0.03, hz: GD / 2 - 0.05, y0: sy + 0.02, y1: gb + WH - 0.03 }, o.len, o.seed + fish.length);
  plaque(g, fish, 0, CH - 0.075, D / 2 + 0.006);
  g.userData.tick = (t) => { swim(t); for (const s of sway) s(t); };
}

// 🏷️ 명패: 가장 대단한(크기 점수가 큰) 한 마리 — 받침장 문 앞에 금빛 판
export function plaqueFish(fish) {
  let best = null;
  for (const e of fish) { const f = tankEntry(e); if (!f.known) continue; const s = scoreOfCm(f.f, f.cm); if (!best || s > best.s) best = { ...f, s }; }
  return best;
}
export const cmText = (cm) => `${(+cm).toFixed(1).replace(/\.0$/, '')}cm`;
export function plaqueLines(fish) {
  const b = plaqueFish(fish);
  if (!b) return fish.length ? ['우리 집 수조', `🐟 ${fish.length}마리가 살아요`] : ['우리 집 수조', '물고기를 넣어 주세요'];
  const t = sizeTier(b.s), d = b.c ? new Date(b.c) : null;
  const tags = [b.top ? '👑 내 최고 기록' : t ? `${t.icon} ${t.label}` : '', b.wk ? `🏆 이번 주 ${b.wk}위` : '', d && Number.isFinite(d.getTime()) ? `${d.getMonth() + 1}/${d.getDate()} 잡음` : ''].filter(Boolean);
  return [`${CATCH[b.f]?.name || b.f} ${cmText(b.cm)}`, tags.join(' · ')];
}
function plaque(g, fish, x, y, z) {
  const [a, b] = plaqueLines(fish);
  const c = document.createElement('canvas'); c.width = 512; c.height = 150;
  const t = c.getContext('2d');
  const gr = t.createLinearGradient(0, 0, 0, 150); gr.addColorStop(0, '#f6dc8a'); gr.addColorStop(0.5, '#e2b24a'); gr.addColorStop(1, '#c08a2a');
  t.fillStyle = gr; t.beginPath(); t.roundRect(4, 4, 504, 142, 22); t.fill();
  t.strokeStyle = '#8a5a1a'; t.lineWidth = 5; t.beginPath(); t.roundRect(14, 14, 484, 122, 16); t.stroke();
  t.fillStyle = '#4a2c08'; t.textAlign = 'center'; t.textBaseline = 'middle';
  t.font = `bold ${a.length > 12 ? 40 : 48}px Jua, Pretendard, sans-serif`; t.fillText(a, 256, 58, 460);
  t.font = 'bold 26px Pretendard, sans-serif'; t.fillText(b, 256, 106, 470);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const W = 0.36, H = W * 150 / 512;
  rbox(g, W + 0.02, H + 0.02, 0.012, toon(0x6b4420), x, y, z, 0.006);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  p.position.set(x, y, z + 0.0075); g.add(p);
}

export const TANK_BUILD = {
  // 🐟 큰 수조 (1.5 × 0.5) — 문 네 짝 받침장 · 위 나무 테두리 · 보물 상자 둘 · 3마리
  tankBig(g, data = { fish: TANK_SAMPLE.tankBig }) {
    aquarium(g, data, {
      W: 1.48, doors: 4, H: 0.42, rim: true, max: TANK_MAX.tankBig, len: 0.15, seed: 21, dunes: 4, pebbles: 10,
      rocks: [[-0.55, -0.08, 0.06], [-0.42, -0.1, 0.04], [0.62, 0.02, 0.05], [0.12, -0.11, 0.035]],
      weeds: [[-0.85, -0.1, 0.7, 0], [-0.78, -0.12, 0.5, 1], [-0.3, -0.13, 0.85, 0], [-0.22, -0.12, 0.6, 1], [0.35, -0.12, 0.55, 0], [0.82, -0.1, 0.75, 1], [0.9, 0.05, 0.4, 0], [0.55, 0.1, 0.3, 1]],
      chests: [[-0.48, 0.02, 0.3], [0.38, 0.04, -0.25]], chestS: 1.5,
      bub: [[-0.65, 0.05], [0.68, -0.02]],
    });
  },
  // 🐟 작은 수조 (1.0 × 0.5) — 그림처럼 테두리 없는 유리 · 보물 상자 · 1마리 (12/18 사용자 'B 새 작은 수조')
  tank(g, data = { fish: TANK_SAMPLE.tank }) {
    aquarium(g, data, {
      W: 0.98, doors: 2, H: 0.44, rim: false, max: TANK_MAX.tank, len: 0.15, seed: 7, dunes: 3, pebbles: 6,
      rocks: [[-0.5, -0.08, 0.06], [0.55, 0.0, 0.045]],
      weeds: [[-0.75, -0.1, 0.6, 0], [-0.62, -0.12, 0.8, 1], [0.7, -0.1, 0.55, 1], [0.8, 0.06, 0.35, 0]],
      chests: [[-0.15, 0.03, 0.2]], chestS: 1.6,
      bub: [[0.4, 0.0]],
    });
  },
};
export const TANK_FURNITURE = [
  { id: 'tankBig', name: '큰 수조', icon: '🐠', w: 1.5, d: 0.5, h: 0.9, show: 'fish', note: '🎣 잡은 물고기를 3마리까지 넣어 자랑해요 · 넣은 물고기는 팔 수 없어요' },
];
