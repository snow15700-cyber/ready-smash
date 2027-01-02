// 광장 로비 3D 쪽 (docs/dev/plaza.md 1장·8장): 사람 캐릭터, 걷기, 3인칭 카메라, 바닥·가게 클릭.
// 걷기는 {from, to, t}(t = 출발 시각, ms)만 알면 언제든 같은 자리를 계산할 수 있다 → 네트워크로는 클릭할 때 한 번만 보낸다.
// 보기만 하는 장면이라 경기 판정과 상관없음. 네트워크·화면 흐름은 src/ui/plaza.js.
import { RUN } from './games/home/homeWalk.js';
import { CLIFF, MARKET, PIER, SPOTS, toWorld as spotAt } from './campusLayout.js';
import { bakeChar } from './charBake.js';
import { dropFigSay, sayFig, tickFigSay } from './motion/figSay.js';
import * as THREE from 'three';
import { setPlazaFrame } from './plazaFrame.js';
import { makeSign, drawSign } from './plazaSigns.js';
import { BUBBLE_IN, PLAZA } from './arena-plaza.js';
import { SHOP_D } from './campusShops.js';
import { bubble } from './crowd.js';
import { QUIET, drawQuietSpot } from './quietTag.js';
import { applyLook } from './items.js';
import { tickCarry } from './carry.js';
import { stopEmote, tickEmote } from './emotes.js';
import { playEmoteSfx } from './audio.js';
import { holdPose } from './ui/stage.js';
import { createKimRunners } from './plazaKim.js';
import { makeKim } from './games/keepers/kim.js';
import { SEASON_WINTER } from './xmas/flag.js';
import { shopBoss } from './games/keepers/fishman.js';
import { GIVE, SERVE_AT, TRUCK, truckAuntie } from './games/keepers/auntie.js';
import { HEAR, playWork } from './games/keepers/sound.js';
import { IS_MOBILE } from './ui/state.js';
import { lite } from './plazaLook.js';
import { makeCharacter } from './scene.js';
import { disposeTree, shared } from './util.js';
import { camInvert } from './camPrefs.js';

export const WALK_SPEED = 5; // m/s (광장이 넓어져서 11/24 4 → 5)
const NEAR_TAG = 40; // 카메라에서 이 거리(m)보다 먼 사람은 이름표 생략 (12/27 사용자 요청 16 → 40: 카메라가 내 뒤 8~15m라 16이면 바로 옆 사람만 보였음)
const KEEPER_TICK = 25, KEEPER_SEE = 48; // 일하는 사장님들이 움직이는 거리 · 횟집 사장님을 그리는 거리 (m, 카메라에서)
const SEEN_R = 1.8; // 사람 한 명을 감싸는 공 반지름(m, 가슴 높이 중심 — 큰 모자·탁구채까지)
const NEAR_TICK = 24; // 이 거리보다 먼 사람은 움직이는 옷 효과도 멈춤
export const FOCUS_DUR = 0.9; // 창을 여닫을 때 카메라가 날아가는 시간(초)
export const CAM = {
  dist: 8.5, minDist: 3.2, maxDist: 15, pitch: 0.42, minPitch: 0.12, maxPitch: 1.15, lookY: 1.1, follow: 1.4,
  fpEyeY: 1.45, fpMinPitch: -0.68, fpMaxPitch: 0.85, fpFov: 68, fpRestoreDist: 4.5,
};
const TOUCH_SLOP = 8; // 이만큼(px) 안 움직이고 떼면 '클릭(탭)'

// 걷기 정보 w = {from:[x,z], to:[x,z], t, v?} → 지금(ms) 서 있는 곳. v = 걷는 빠르기 배수(0.1~1, 없으면 1, 🏃 달리기 RUN — ❄️ 눈덩이 모으는 동안 느리게, snowball.md 2-1)
export function posAt(w, nowMs) {
  const [fx, fz] = w.from, [tx, tz] = w.to;
  const dx = tx - fx, dz = tz - fz, d = Math.hypot(dx, dz);
  if (d < 1e-6) return [tx, tz];
  const s = Math.min(d, Math.max(0, (nowMs - w.t) / 1000) * WALK_SPEED * (w.v || 1)) / d;
  return [fx + dx * s, fz + dz * s];
}
const pace = (v = 1) => (v > 1 ? v : 0.4 + 0.6 * v); // 발 박자 배수
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
// 받은 걷기 정보 다듬기: 숫자 아님·광장 밖은 버리거나 광장 안으로
export function cleanWalk(w, nowMs) {
  if (!w || !Array.isArray(w.from) || !Array.isArray(w.to)) return null;
  const n = [w.from[0], w.from[1], w.to[0], w.to[1], w.t];
  if (!n.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const P = PLAZA;
  return {
    from: [clampN(n[0], P.minX, P.maxX), clampN(n[1], P.minZ, P.maxZ)],
    to: [clampN(n[2], P.minX, P.maxX), clampN(n[3], P.minZ, P.maxZ)],
    t: Math.min(n[4], nowMs), // 시계가 앞선 PC가 보낸 것도 '지금 출발'로
    ...(w.bk === 1 ? { bk: 1 } : {}), // ⌨️ S 뒷걸음 — 12/12 예전 WASD 버전이 보냄 (12/13부터 화면 기준이라 안 보냄)
    ...(typeof w.v === 'number' && Number.isFinite(w.v) && w.v !== 1 ? { v: clampN(w.v, 0.1, RUN) } : {}), // 느리게 걷기·달리기 (0.1~RUN으로 자름 — ❄️ 큰 눈덩이 15%, 12/14)
  };
}
// 걸어서 못 지나가는 곳 (arena-plaza.js PLAZA.shops[].rect + PLAZA.blocks): 돌린 네모 { x, z, yaw, x0, x1, z0, z1 } 또는 동그라미 { x, z, r }
const obstacles = () => [...PLAZA.shops.map((s) => s.rect), ...(PLAZA.blocks || [])];
// 광장 점 ↔ 물건 안쪽 좌표 (three.js rotation.y = yaw 와 같은 돌림)
const toL = (o, x, z) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
const toW = (o, lx, lz) => { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c]; };
// 선분 from→from+d(0~1)가 장애물(여유 pad)에 처음 닿는 t. 안 닿으면 null. 이미 안에 있으면 0
function hitT(o, from, to, pad) {
  if (o.r != null) {
    const fx = from[0] - o.x, fz = from[1] - o.z, dx = to[0] - from[0], dz = to[1] - from[1], R = o.r + pad;
    const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - R * R;
    if (C <= 0) return 0;
    if (A < 1e-12) return null;
    const D = B * B - 4 * A * C;
    if (D < 0) return null;
    const t = (-B - Math.sqrt(D)) / (2 * A);
    return t >= 0 && t <= 1 ? t : null;
  }
  const a = toL(o, from[0], from[1]), b = toL(o, to[0], to[1]);
  const dx = b[0] - a[0], dz = b[1] - a[1];
  let t0 = 0, t1 = 1;
  for (const [oo, d, lo, hi] of [[a[0], dx, o.x0 - pad, o.x1 + pad], [a[1], dz, o.z0 - pad, o.z1 + pad]]) {
    if (Math.abs(d) < 1e-9) { if (oo < lo || oo > hi) return null; continue; }
    let u = (lo - oo) / d, v = (hi - oo) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return null;
  }
  return t0;
}
const insideOb = (o, p, pad) => {
  if (o.r != null) return Math.hypot(p[0] - o.x, p[1] - o.z) < o.r + pad;
  const [lx, lz] = toL(o, p[0], p[1]);
  return lx > o.x0 - pad && lx < o.x1 + pad && lz > o.z0 - pad && lz < o.z1 + pad;
};
// 걸어갈 곳 정하기: 광장 안으로, 가는 길에 건물·탁구대가 있으면 그 앞에서 멈춘다
export function clipWalk(from, to) {
  const P = PLAZA;
  const tx = clampN(to[0], P.minX, P.maxX), tz = clampN(to[1], P.minZ, P.maxZ);
  if (P.nav) return P.nav.clip(from, [tx, tz]); // 🏗️ 새 광장 섬 (games/island/nav.js)
  const dx = tx - from[0], dz = tz - from[1];
  let best = 1;
  const east = from[0] > -37 && tx > -37; // 🏝️ 섬 쪽 막기(o.west)는 광장 안 걸음과 상관없음
  for (const o of obstacles()) {
    if (east && o.west) continue;
    const t = hitT(o, from, [tx, tz], 0.35);
    if (t != null && t > 0) best = Math.min(best, Math.max(0, t - 0.02)); // 이미 그 안에 있으면(t = 0) 빠져나가는 길은 막지 않음
  }
  return [from[0] + dx * best, from[1] + dz * best];
}

// 걸어갈 길 (꺾어 가기): 곧장 가는 길이 건물·탁구대에 막히면 모서리를 한두 번 돌아서 간다.
// 돌려주는 것 = 지나갈 점들 [..., 도착점]. 걷기 정보는 한 구간씩 보낸다(꺾을 때마다 한 번 — 매 프레임 전송 없음)
// clear = clipWalk으로 끝까지 가지나 (답은 같고, 막힌 것을 하나 찾으면 바로 그만둠 — 길 찾기 한 번에 수만 번 불림)
function clear(a, b, obs = obstacles()) {
  const P = PLAZA, tx = clampN(b[0], P.minX, P.maxX), tz = clampN(b[1], P.minZ, P.maxZ), to = [tx, tz];
  const dx = tx - a[0], dz = tz - a[1], len = Math.hypot(dx, dz), east = a[0] > -37 && tx > -37;
  let best = 1;
  for (const o of obs) {
    if (east && o.west) continue;
    const t = hitT(o, a, to, 0.35);
    if (t == null || t <= 0) continue;
    best = Math.min(best, Math.max(0, t - 0.02));
    if (tx === b[0] && tz === b[1] && (1 - best) * len > 2e-3) return false;
  }
  return Math.hypot(a[0] + dx * best - b[0], a[1] + dz * best - b[1]) < 1e-3;
}
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = (p) => (PLAZA.nav ? PLAZA.nav.solid(p[0], p[1]) : obstacles().some((o) => insideOb(o, p, 0.36)));
// 돌아갈 모서리: 네모는 네 귀퉁이, 동그라미는 둘레 10곳 (조금 떨어져서)
function cornersOf(o, pad) {
  if (o.r != null) {
    const R = (o.r + pad) / Math.cos(Math.PI / 10);
    return Array.from({ length: 10 }, (_, i) => [o.x + Math.cos((i / 10) * Math.PI * 2) * R, o.z + Math.sin((i / 10) * Math.PI * 2) * R]);
  }
  const out = [];
  for (const lx of [o.x0 - pad, o.x1 + pad]) for (const lz of [o.z0 - pad, o.z1 + pad]) out.push(toW(o, lx, lz));
  return out;
}
export function planWalk(from, to) {
  const P = PLAZA;
  let end = [clampN(to[0], P.minX, P.maxX), clampN(to[1], P.minZ, P.maxZ)];
  if (P.nav) return P.nav.plan(from, end); // 🏗️ 새 광장 섬 (games/island/nav.js)
  if (P.snapEnd) end = P.snapEnd(end); // 🏝️ 섬 둘레 바다를 누르면 가까운 땅(섬·해안)으로
  // 높이가 다른 곳(광장 ↔ 전망대 밑 낚시 판)은 돌계단으로 (fishing.md 12장): 계단 입구 → 계단 → 그다음 평소처럼. 계단은 데크 양옆 2개 → 가까운 쪽
  const SS = P.stairs ? [].concat(P.stairs) : [];
  if (SS.length) {
    const stOf = (p) => SS.find((S) => p[0] > S.x0 && p[0] <= S.x1 && p[1] > S.z0 - 0.4 && p[1] < S.z1 + 0.4);
    const low = (p) => (P.heightAt(p[0], p[1]) < -0.05 || p[1] > SS[0].z0) && !stOf(p);
    const fromSt = stOf(from), endSt = stOf(end);
    const endLow = low(end) || (endSt && P.heightAt(end[0], end[1]) < P.heightAt(from[0], from[1]));
    if (fromSt && endSt !== fromSt) { const g = endLow ? fromSt.bottom : fromSt.top; return [g, ...planWalk(g, end)]; }
    if (!fromSt && !endSt && low(from) !== low(end)) {
      const ends = (S) => (low(from) ? [S.bottom, S.top] : [S.top, S.bottom]);
      const len = (S) => { const [a, b] = ends(S); return Math.sqrt(dist2(from, a)) + Math.sqrt(dist2(b, end)); };
      const [a, b] = ends(SS.reduce((m, S) => (len(S) < len(m) ? S : m)));
      return [...planWalk(from, a), b, ...planWalk(b, end)];
    }
    if (!fromSt && endSt) { const g = low(from) ? endSt.bottom : endSt.top; return [...planWalk(from, g), end]; }
  }
  // 문 하나로만 이어진 곳(🐋 대어잡이 부두 등, PLAZA.gates): 안 ↔ 밖은 그 문을 지나감 (모서리 2개로 못 찾는 길)
  //   문이 여러 개면(🏝️ 섬 다리 2개) 돌아가는 길이 가장 짧은 문
  for (const G of P.gates || []) {
    const a = G.in(from[0], from[1]), b = G.in(end[0], end[1]);
    if (a === b || inside(end)) continue;
    const via = (d) => Math.sqrt(dist2(from, d)) + Math.sqrt(dist2(d, end));
    const D = (G.doors || [G.door]).reduce((m, d) => (via(d) < via(m) ? d : m));
    if (dist2(from, D) > 0.01 && dist2(end, D) > 0.01) return [...planWalk(from, D), ...planWalk(D, end)];
  }
  const obs = obstacles();
  if (clear(from, end, obs)) return [end];
  const pad = 0.62; // 모서리에서 조금 떨어져서 (clipWalk 여유 0.35보다 넉넉히)
  const corners = [];
  const west = Math.min(from[0], end[0]) < -37; // 🏝️ 섬 쪽 막기(o.west)의 모서리는 섬 쪽으로 갈 때만 (광장 안 길 찾기가 느려지지 않게)
  const north = Math.min(from[1], end[1]) < -15; // 🌿 본관 아래 연못도 같은 식 (그쪽으로 갈 때만)
  for (const o of obs) if ((west || !o.west) && (north || !o.north)) for (const [x, z] of cornersOf(o, pad)) {
    if (x >= P.minX && x <= P.maxX && z >= P.minZ && z <= P.maxZ && !inside([x, z])) corners.push([x, z]);
  }
  // 모서리가 200개가 넘어서 순서가 중요 (12/26: 눌러서 걸을 때마다 0.1초 멈칫하던 것):
  //   도착점이 보이는 모서리는 한 번만 재고, 지금 길보다 먼 짝은 재지 않음. 고르는 길은 모두 재던 때와 같음
  let best = null, bd = Infinity;
  const toEnd = corners.map((c) => dist2(c, end)), sees = corners.map((c) => clear(c, end, obs));
  corners.forEach((c, i) => {
    const d1 = dist2(from, c);
    if (d1 >= bd || !clear(from, c, obs)) return;
    if (sees[i]) { const d = d1 + toEnd[i]; if (d < bd) { bd = d; best = [c, end]; } return; }
    for (let k = 0; k < corners.length; k++) {
      if (k === i || !sees[k]) continue;
      const d = d1 + dist2(c, corners[k]) + toEnd[k];
      if (d < bd && clear(c, corners[k], obs)) { bd = d; best = [c, corners[k], end]; }
    }
  });
  return best || [clipWalk(from, end)]; // 못 찾으면(도착점이 건물 안 등) 막히는 곳 앞까지
}

// 장소 위 말풍선 (긴 말도 두 줄로): 화면 크기 고정(멀어도 읽히게), 빵색 테두리
function spotBubble() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  sp.renderOrder = 22;
  sp.scale.set(0.5, 0.125, 1);
  sp.center.set(0.5, 0);
  sp.visible = false;
  sp.draw = (text) => {
    if (QUIET()) { drawQuietSpot(sp, text); return; } // 🌙 PC 새 모양 (quietTag.js)
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.font = 'bold 54px Jua, sans-serif';
    // 너무 길면 가운데쯤 띄어쓰기에서 두 줄로
    let lines = [text];
    if (g.measureText(text).width > 900) {
      const mid = text.length / 2, sps = [...text.matchAll(/ /g)].map((m) => m.index);
      const cut = sps.length ? sps.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a)) : Math.floor(mid);
      lines = [text.slice(0, cut), text.slice(cut).trim()];
    }
    const w = Math.min(1000, Math.max(...lines.map((l) => g.measureText(l).width)) + 80), h = lines.length * 66 + 54;
    const x = (c.width - w) / 2, y = c.height - h - 26;
    g.fillStyle = 'rgba(255,250,240,.97)'; g.strokeStyle = '#a0522d'; g.lineWidth = 8;
    g.beginPath(); g.roundRect(x, y, w, h, 40); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(c.width / 2 - 20, y + h - 2); g.lineTo(c.width / 2, c.height - 4); g.lineTo(c.width / 2 + 20, y + h - 2); g.fillStyle = '#a0522d'; g.fill();
    g.fillStyle = '#5a3418'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, c.width / 2, y + 27 + 33 + i * 66, 940));
    tex.needsUpdate = true;
  };
  return sp;
}

// 발밑 동그란 그림자 (진짜 그림자 대신: 사람이 많아도 가볍게)
let BLOB = null;
function blobShadow() {
  if (!BLOB) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(0.6, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    BLOB = shared(new THREE.MeshBasicMaterial({ map: shared(new THREE.CanvasTexture(c)), transparent: true, depthWrite: false }));
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), BLOB);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.015;
  m.userData.keepOp = true;
  return m;
}

// 걸어갈 곳 표시 (바닥의 작은 고리)
function makeMarker() {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 32), new THREE.MeshBasicMaterial({ color: '#ff8a3d', transparent: true, opacity: 0.9, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.visible = false;
  return m;
}

// 탁구대 자리 칸 (바닥 동그라미) + 탁구대 위 상태 표지판. 색: A팀 주황, B팀 파랑
export const TEAM_COLOR = ['#ff8a3d', '#3d8bff'];
export function makeSeatMark(team) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 32), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[team], transparent: true, opacity: 0.95, depthWrite: false }));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: TEAM_COLOR[team], transparent: true, opacity: 0.18, depthWrite: false }));
  for (const m of [ring, fill]) { m.rotation.x = -Math.PI / 2; g.add(m); }
  g.position.y = 0.022;
  return { g, ring, fill };
}
// 경기장 거품 원(plaza.md 16장): 경기 중인 탁구대 둘레 바닥에 천천히 도는 주황 불꽃 고리 마법진 (반지름 = 들어가기 BUBBLE_IN 6m)
function ringTex(dashes) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, 'rgba(255,140,30,0)'); grd.addColorStop(0.5, 'rgba(255,200,80,1)'); grd.addColorStop(1, 'rgba(255,140,30,0)');
  g.fillStyle = grd;
  if (dashes) {
    for (let i = 0; i < dashes; i++) g.fillRect((i * 1024) / dashes, 0, (1024 / dashes) * 0.62, 64);
    g.fillStyle = 'rgba(255,230,150,.9)';
    for (let i = 0; i < dashes; i++) g.fillRect((i * 1024) / dashes + 6, 26, 6, 12);
  } else g.fillRect(0, 0, 1024, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 반지름 1짜리 빛 띠 (scale로 키움)
export function fireBand(inner, outer, dashes) {
  const g = new THREE.RingGeometry(inner, outer, 128, 1);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getY(i), pos.getX(i)); uv.setXY(i, (a / (Math.PI * 2) + 0.5) * 4, Math.hypot(pos.getX(i), pos.getY(i)) > (inner + outer) / 2 ? 1 : 0); }
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ringTex(dashes), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.renderOrder = 3;
  return m;
}

// 다른 사람 캐릭터를 누르면 이름 + '초대하기' 팝업 (plaza.md 5장) — 지금은 잠깐 끔. 끄면 그 자리 클릭은 바닥 클릭처럼 걸어감
const PICK_PEOPLE = false;
// handlers: onGround([x, z]) · onShop(shop) · onSpot(spot, 맞은 점[안쪽 x, y, z]) · onTable(t) · onSeat(t, s) · onKim(김제빵을 눌렀나) · onPerson(id)
// 카메라 두 자리 사이를 '빙 돌아' 잇기: 보는 점은 곧게, 카메라는 보는 점 둘레를 (방향·높이각·거리) 나눠 섞음
//  → 직선으로 섞을 때처럼 캐릭터 옆을 스치거나 화면이 휙 돌지 않고, 캐릭터 둘레를 돌며 내려가는 느낌 (낚시 시작·그만)
const _o0 = new THREE.Vector3(), _o1 = new THREE.Vector3(), _L = new THREE.Vector3();
export function orbitBlend(camera, fromPos, fromLook, toPos, toLook, e) {
  _o0.subVectors(fromPos, fromLook); _o1.subVectors(toPos, toLook);
  const r0 = _o0.length() || 1e-3, r1 = _o1.length() || 1e-3;
  const y0 = Math.atan2(_o0.x, _o0.z), y1 = Math.atan2(_o1.x, _o1.z);
  const p0 = Math.asin(Math.max(-1, Math.min(1, _o0.y / r0))), p1 = Math.asin(Math.max(-1, Math.min(1, _o1.y / r1)));
  const dy = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0));
  const yaw = y0 + dy * e, pitch = p0 + (p1 - p0) * e, r = r0 + (r1 - r0) * e;
  _L.lerpVectors(fromLook, toLook, e);
  camera.position.set(_L.x + Math.sin(yaw) * Math.cos(pitch) * r, _L.y + Math.sin(pitch) * r, _L.z + Math.cos(yaw) * Math.cos(pitch) * r);
  camera.lookAt(_L);
}
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createPlazaView(world, handlers) {
  const K = PLAZA.kim;
  const root = new THREE.Group();
  root.name = 'plaza-people'; // 🔎 렉 찾기 판(?fps=1)이 껐다 켜 보는 이름
  root.visible = false;
  world.scene.add(root);
  const marker = makeMarker();
  root.add(marker);
  const figs = new Map(); // id → { c, bub, blob, w, disp, yaw, phase, key, me, near, bubT }
  const cam = { yaw: 0, pitch: CAM.pitch, dist: CAM.dist, manual: false, init: false, pos: new THREE.Vector3(), look: new THREE.Vector3(), fp: false, fpK: 0, savedDist: CAM.dist, onPov: null };
  function setFirstPerson(on, restoreDist = null) {
    const next = !!on;
    if (next === cam.fp) return;
    if (next) {
      cam.savedDist = Math.max(CAM.fpRestoreDist, cam.dist);
      cam.fp = true;
      cam.pitch = clampN(cam.pitch * 0.5, CAM.fpMinPitch, CAM.fpMaxPitch);
      cam.shownPitch = cam.pitch;
      cam.manual = true;
    } else {
      cam.fp = false;
      cam.dist = clampN(restoreDist ?? cam.savedDist ?? CAM.fpRestoreDist, CAM.minDist, CAM.maxDist);
      cam.pitch = clampN(Math.max(CAM.minPitch, cam.pitch), CAM.minPitch, CAM.maxPitch);
      cam.shownPitch = cam.pitch;
    }
    cam.onPov?.(cam.fp);
  }
  let last = 0, markerT = -9, fov0 = 0;
  // 📸 사진 후면(1인칭) 망원 줌 (docs/dev/xmas.md 7-3a): zoomHook이 있으면 휠·두 손가락이 시점 바꾸기 대신 그걸 부름(배율 곱하기), zoomK = 화각 배율
  let zoomHook = null, zoomK = 1;
  let grab = null; // ❄️ 누르고 있기 { down(e) → true면 맡음, up(e), cancel() } (setGrab)

  function make(me) {
    const c = makeCharacter('#e0333c');
    c.setHold(true);
    c.group.traverse((o) => { o.castShadow = false; });
    const bub = bubble();
    bub.scale.multiplyScalar(1.4); // 광장에서는 말풍선을 조금 크게 (채팅이라 읽혀야 함)
    c.group.add(bub);
    const blob = blobShadow();
    c.group.add(blob);
    root.add(c.group);
    return { c, bub, blob, w: null, disp: null, yaw: (me && PLAZA.spawnYaw) || 0, face: null, phase: Math.random() * 6, key: '', me, near: true, bubT: -9 };
  }
  // 지우기: 모양뿐 아니라 이름표·말풍선·옷 재질·그림도 그래픽 카드에서 내린다 (예전엔 남아서 오래 있으면 쌓였음 — optimization.md 프레임 드랍 5)
  // 다른 사람·김제빵 등 광장에서 아직 쓰는 것과 같이 쓰는 그림(shared)은 그대로
  const drop = (id, f) => {
    stopEmote(f); dropFigSay(f);
    root.remove(f.c.group);
    figs.delete(id);
    parked.delete(id);
    disposeTree(f.c.group, root);
  };
  // 잠깐 안 보이는 사람은 지우지 않고 숨겨 둔다 (내가 경기 갔다 오거나, 그 사람이 잠깐 나갔다 오면 새로 안 만들고 그대로 다시 씀)
  // PARK_MS 지나도 안 돌아오면 그때 지움. 숨겨 둔 동안은 그리지 않음
  const parked = new Map(); // id → { f, at }
  const PARK_MS = 5 * 60000, PARK_MAX = 20; // 교육생 10~20명
  function park(id, f) {
    figs.delete(id);
    f.c.group.visible = false;
    f.bub.visible = false;
    parked.set(id, { f, at: Date.now() });
    if (parked.size > PARK_MAX) { const [oid, o] = parked.entries().next().value; drop(oid, o.f); }
  }
  function unpark(id) {
    const pk = parked.get(id);
    if (!pk) return null;
    parked.delete(id);
    const f = pk.f;
    f.w = null; f.disp = null; // 그동안 걸어간 곳으로 바로 (미끄러지지 않게)
    if (f.fishOp) { f.c.setOpacity(1, 1); f.fishOp = false; } // 낚시 화면이 흐리게 해 둔 채 숨었을 수 있음 (ui/fishing.js가 다시 정함)
    figs.set(id, f);
    return f;
  }
  // 탁구대 자리 칸·표지판
  const tables = PLAZA.tables.map((t) => {
    const marks = t.seats.map((pt, i) => { const m = makeSeatMark(i < 2 ? 0 : 1); m.g.position.x = pt[0]; m.g.position.z = pt[1]; root.add(m.g); return m; });
    const sign = makeSign();
    sign.sp.position.set(t.x, 2.45, t.z);
    root.add(sign.sp);
    // 경기 중일 때만 보이는 불꽃 고리 마법진
    const rune = new THREE.Group();
    const r1 = fireBand(0.96, 1.04, 24), r2 = fireBand(0.9, 0.93, 60);
    rune.add(r1, r2); rune.scale.setScalar(BUBBLE_IN); rune.position.set(t.x, 0, t.z); rune.visible = false;
    root.add(rune);
    return { t, marks, sign, rune, r1, r2 };
  });

  // 김제빵 탁구대 (③): 김제빵이 동쪽 끝에 늘 서 있고 (다른 사람 눈엔 도전하는 사람은 안 보이고 김제빵 혼자), 위에 '🔥 N명 도전 중' 표지판
  const kim = { c: makeCharacter('#2f8a4e'), sign: makeSign(), n: -1, swingAt: 2 };
  kim.c.setHold(true);
  kim.c.group.traverse((o) => { o.castShadow = false; });
  kim.c.group.add(blobShadow());
  // 👩‍🍳 평소엔 탁구대를 조리대 삼아 빵을 만듦 (games/keepers/kim.js, docs/dev/shopkeepers.md). kim.at = 서는 자리, work = 일하는 몸(옷을 입힌 뒤 setKim에서 만듦)
  Object.assign(kim, { at: new THREE.Group(), work: null, talk: false });
  kim.at.position.set(K.chef[0], 0, K.chef[1]);
  kim.at.rotation.y = Math.PI / 2; // 서쪽(탁구대 쪽)을 본다
  kim.at.add(kim.c.group); root.add(kim.at);
  // 🍣 횟집 사장님 (games/keepers/fishman.js): 회 썰고 칼 갈고, 가끔 뜰채를 들고 앞 수조로 나옴. 처음 가까이 갔을 때 만듦. stay = '쉿, 낚시 금지' 중엔 안에만
  const shop = { work: null, stay: false, at: [MARKET.x, MARKET.z + MARKET.d / 2] };
  // 🚚 푸드트럭 이모님 (games/keepers/auntie.js): 트럭 안에서 간식을 만들고, 내가 사면 직접 내밀어 줌(내 화면에서만)
  const truck = { work: null, at: spotAt(SPOTS.truck, TRUCK.x, TRUCK.z) };
  // 가까이(KEEPER_SEE) 가면 만들고, 셰이더를 미리 준비한 뒤에 보임 (멈칫 막기). 돌려줌: 보일 거리인가
  function keeperSee(k, x, y, z, make) {
    const see = toWorld(tmpV.set(x, y + 1, z)).distanceTo(world.camera.position) < KEEPER_SEE;
    if (see && !k.work) { const b = k.work = make(); b.root.visible = false; root.add(b.root); Promise.resolve(world.warmObjects?.(b.root)).then(() => { k.ready = true; }); }
    if (k.work) k.work.root.visible = see && !!k.ready;
    return see;
  }
  // 일하는 사람이 지금 움직여야 하나: 내가 4m 안(소리) 이거나, 카메라 25m 안이면서 화면에 보일 때. 아니면 그 자세로 멈춤(계산 0)
  const keeperMe = new THREE.Vector3();
  function keeperNear(x, y, z, myId) {
    const f = figs.get(myId), shown = !!f?.disp && f.c.group.visible, d = shown ? Math.hypot(f.disp[0] - x, f.disp[1] - z) : 99, far = toWorld(tmpV.set(x, y + 1, z)).distanceTo(world.camera.position);
    if (d >= HEAR && !(far < KEEPER_TICK && viewFr.intersectsSphere(viewS.set(tmpV, SEEN_R)))) return null;
    return { me: shown ? toWorld(keeperMe.set(f.disp[0], f.c.group.position.y + 1.17, f.disp[1])) : null,
      snd: (kind) => { if (d < HEAR) playWork(kind, d, Math.max(-0.6, Math.min(0.6, toWorld(tmpV.set(x, y + 1, z)).project(world.camera).x * 0.5))); } }; // 4m 안에서만 작게 (화면 왼쪽·오른쪽)
  }
  kim.sign.sp.position.set(K.x - 0.4, 3.05, K.z); // 김제빵 이름표 위로
  root.add(kim.sign.sp);
  tables.push({ sign: kim.sign }); // 카메라 앞 흐리게 (아래 update)
  // ⑤ 2대2에 불려 와 뛰어오는 김제빵 (src/plazaKim.js)
  const spotBubs = new Map(); // 장소 말풍선 (spotSay)
  const runners = createKimRunners(root, { path: planWalk, bubble, blob: blobShadow, home: PLAZA.kimHome });
  const camObs = [...PLAZA.shops.map((s) => ({ ...s.rect, y1: s.h + 3 })), ...(PLAZA.camBlocks || [])];

  // 😀 감정표현 (emotes.md): 준비 → 포즈(일반은 EMOTE_HOLD초 유지, 고급·전설은 정해진 길이) → 돌아오기, 한 번 하고 끝
  // 걷기 흔들기 다음에 불러서 몸 자세를 감정표현이 덮어씀. sound: 고급·전설 효과음(내 것만) — emotes.js tickEmote·stopEmote

  // 처음 보는 사람은 줄을 세워 한 프레임에 한 명씩 만든다 (12/24: 입장 순간 광장에 있던 사람을 모두 한 프레임에 만들어 멈칫하던 것).
  // 다 만들면 셰이더를 그래픽 카드가 뒤에서 준비하게 하고, 끝난 뒤(늦어도 1.5초) 보이기 → 보이는 순간 멈칫 없음
  const newQ = new Map(); // id → 가장 최근 p
  const HOLD_MAX = 1500;
  function prepFig(f) {
    if (!f.hold) return;
    const ok = () => { f.hold = 0; };
    if (!world.renderer.compileAsync) { ok(); return; }
    world.renderer.compileAsync(f.c.group, world.camera, world.scene).then(ok, ok);
  }

  // 사람 한 명 그리기 정보 p = { id, nick(이름표 글자), title(글자), look, w, me, face(서 있을 때 바라볼 쪽, 없으면 null) }
  function put(p) {
    let f = figs.get(p.id) || unpark(p.id);
    if (!f) { f = make(!!p.me); figs.set(p.id, f); }
    f.me = !!p.me;
    f.face = typeof p.face === 'number' ? p.face : null;
    f.seat = p.seat ?? f.face != null; // 탁구대 자리 (옷장에서 돌아서 있는 것과 구별 — carry.js)
    const key = JSON.stringify([p.nick, p.title, p.look, !!p.guest]);
    if (f.key !== key) {
      f.key = key;
      applyLook(f.c, p.look || {});
      f.c.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      bakeQ.add(f); // 옷·모자·얼굴·탁구채의 안 움직이는 조각을 합쳐 그리기 줄이기 (charBake.js, 겉모습 그대로) — 한 프레임에 한 명씩
      if (f.near) f.c.setTag(p.nick, f.me, p.title || '', !!p.guest);
      f.nick = p.nick; f.title = p.title || ''; f.guest = !!p.guest;
    }
    if (p.w && (!f.w || f.w.t !== p.w.t || f.w.to[0] !== p.w.to[0] || f.w.to[1] !== p.w.to[1])) {
      if (f.disp && !f.me) { const q = posAt(p.w, Date.now()); f.off = [f.disp[0] - q[0], f.disp[1] - q[1]]; if (Math.hypot(f.off[0], f.off[1]) > 3) f.off = null; } // 다른 사람: 어긋난 만큼은 걸으면서 천천히 없앰
      f.w = p.w;
      if (!f.disp) { const q = posAt(p.w, Date.now()); f.disp = [q[0], q[1]]; }
    }
    return f;
  }

  // 화면 좌표 → 광장 (가게면 그 가게, 아니면 바닥 점)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3();
  // 바닥 클릭: 높이가 다른 바닥(데크 0.25 · 계단 · 낚시 판 −4.35)을 광선이 처음 만나는 곳 — 높이 0 평면만 보면 낚시 판을 누를 때 그 위 빈 공중이 눌림
  const H_MIN = Math.min(0, PLAZA.floorMin ?? 0) - 0.1, H_MAX = PLAZA.hTop ?? 0.75; // 가장 낮은 바닥(낚시 판) ~ 연못 다리 꼭대기보다 조금 위
  function groundHit(r, out) {
    const H = PLAZA.heightAt || (() => 0), o = r.origin, d = r.direction;
    if (d.y > -1e-4) return false;
    const t0 = Math.max(0, (H_MAX - o.y) / d.y), t1 = (H_MIN - o.y) / d.y; // 바닥이 있을 수 있는 높이 사이만 훑음
    if (t1 < t0) return false;
    const above = (t) => o.y + d.y * t - H(o.x + d.x * t, o.z + d.z * t);
    let a = t0;
    for (let t = t0 + 0.15; ; t += 0.15) {
      const tt = Math.min(t, t1);
      if (above(tt) <= 0) {
        let b = tt;
        for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (above(m) > 0) a = m; else b = m; }
        r.at(b, out); out.y = H(out.x, out.z); return true;
      }
      a = tt;
      if (tt >= t1) return false;
    }
  }
  // 가게 클릭 상자: 가게 안쪽 좌표 (돌린 가게라서 광선을 가게 안쪽 좌표로 돌려서 잰다).
  // 건물 몸통(앞면 + 0.3m, 지붕 장식까지) + 문 앞 낮은 상자(1.1m 높이, 문 앞 계단·작은 뽑기 기계).
  // 11/28: 전에는 문 앞 2m를 지붕 높이까지 통째로 잡아서, 뽑기방 ↔ 옷장 사이 골목 길을 눌러도 가게가 눌렸음
  const boxes = PLAZA.shops.flatMap((s) => {
    const r = s.rect, inv = new THREE.Matrix4().makeRotationY(r.yaw).setPosition(r.x, 0, r.z).invert();
    return [
      { s, box: new THREE.Box3(new THREE.Vector3(r.x0, 0, r.z0), new THREE.Vector3(r.x1, s.h + 2.6, SHOP_D / 2 + 0.3)), inv },
      { s, box: new THREE.Box3(new THREE.Vector3(r.x0, 0, r.z0), new THREE.Vector3(r.x1, 1.1, r.z1 + 0.6)), inv },
    ];
  });
  const lray = new THREE.Ray();
  // 둥근 물건(분수): 안쪽 좌표 원기둥 [반지름, 높이]에 광선이 닿는지 (옆면 또는 윗면), 닿은 점을 out에
  function hitCyl(r, [R, H], out) {
    const o = r.origin, v = r.direction;
    const a = v.x * v.x + v.z * v.z, bb = o.x * v.x + o.z * v.z, c = o.x * o.x + o.z * o.z - R * R;
    if (a > 1e-9) { const disc = bb * bb - a * c; if (disc >= 0) { const t = (-bb - Math.sqrt(disc)) / a; if (t > 0) { const y = o.y + v.y * t; if (y >= 0 && y <= H) { r.at(t, out); return true; } } } }
    if (Math.abs(v.y) > 1e-9) { const t = (H - o.y) / v.y; if (t > 0) { r.at(t, out); if (out.x * out.x + out.z * out.z <= R * R) return true; } }
    return false;
  }
  // 높이마다 반지름이 다른 둥근 물건(🎄 트리 원뿔): prof(y) = 그 높이의 반지름. 바깥 원기둥 [R, H] 안을 조금씩 걸어 들어가며 처음 닿는 점
  function hitProfile(r, prof, [R, H], out) {
    const o = r.origin, v = r.direction;
    let t0 = 0, t1 = Infinity;
    const a = v.x * v.x + v.z * v.z, bb = o.x * v.x + o.z * v.z, c = o.x * o.x + o.z * o.z - R * R;
    if (a > 1e-9) { const disc = bb * bb - a * c; if (disc < 0) return false; const s = Math.sqrt(disc); t0 = Math.max(t0, (-bb - s) / a); t1 = Math.min(t1, (-bb + s) / a); } else if (c > 0) return false;
    if (Math.abs(v.y) > 1e-9) { const ta = -o.y / v.y, tb = (H - o.y) / v.y; t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb)); } else if (o.y < 0 || o.y > H) return false;
    if (!(t1 > t0)) return false;
    const inside = (t) => { const x = o.x + v.x * t, y = o.y + v.y * t, z = o.z + v.z * t; const pr = prof(y); return pr > 0 && x * x + z * z <= pr * pr; };
    const step = 0.08;
    let prev = t0;
    for (let t = t0; t <= t1 + 1e-6; t += step) {
      if (inside(t)) {
        let lo = prev, hi = t; // 경계 다듬기
        if (t > t0) for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (inside(m)) hi = m; else lo = m; }
        r.at(hi, out);
        return true;
      }
      prev = t;
    }
    return false;
  }
  // 눌러서 뭔가 되는 곳 (빵집·게시판·시계탑, 광장 20장 ②): 가게처럼 안쪽 좌표로 잼, 맞은 점(안쪽 좌표)도 같이 넘김
  const spotBoxes = (PLAZA.spots || []).map((sp) => {
    const [x0, x1, z0, z1, h] = sp.box;
    const m = new THREE.Matrix4().makeRotationY(sp.yaw || 0).setPosition(sp.x, sp.y || 0, sp.z); // y: 낚시 선착장(횟집)처럼 낮은 곳
    return { sp, box: new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1)), inv: m.invert() };
  });
  // 탁구대 상자 (판 + 표지판 높이까지): 사람 대결용 t = 0~2, 김제빵 = 'kim'
  const tBox = (r, h) => new THREE.Box3(new THREE.Vector3(r.x0, 0, r.z0), new THREE.Vector3(r.x1, h, r.z1));
  const tableBoxes = [...PLAZA.tables.map((t, i) => ({ t: i, box: tBox(t.rect, 1.1) })), { t: 'kim', box: tBox(K.rect, 1.1) },
    { t: 'kim', who: true, box: tBox({ x0: K.chef[0] - 0.45, x1: K.chef[0] + 0.45, z0: K.z - 0.45, z1: K.z + 0.45 }, 1.9) }]; // who = 김제빵을 누름 → 말 걸기 (탁구대 = 챌린지)
  const pBox = new THREE.Box3(), groundP = new THREE.Vector3();
  const pickers = []; // 다른 파일이 더하는 누를 것 (고양이 등): (광선) → { d: 거리, click() } | null
  function pick(px, py) {
    const rect = world.renderer.domElement.getBoundingClientRect();
    ndc.set(((px - rect.left) / rect.width) * 2 - 1, -((py - rect.top) / rect.height) * 2 + 1);
    world.camera.updateMatrixWorld();
    ray.setFromCamera(ndc, world.camera);
    if (frame.on) ray.ray.applyMatrix4(frame.inv); // 경기장 거품 안: 세상 좌표 → 광장 좌표
    // 바닥을 먼저 잰다: 땅바닥 너머(절벽 아래 횟집·고양이·배 등)에 있는 물건이 땅을 뚫고 눌리는 버그 방지
    const hasGround = groundHit(ray.ray, groundP);
    let best = null, bd = hasGround ? groundP.distanceTo(ray.ray.origin) + 0.15 : Infinity;
    // 경기장 거품 안(관전 중): 광장 물건(가게·탁구대·김제빵·고양이 등)은 안 보이므로 누르지 않음 — 바닥(걷기)과 거품 안 사람만.
    // 11/28: 관전 중 바닥을 누른 곳이 마침 김제빵 탁구대 자리면 김제빵과 1대1이 시작되던 것
    const bubbleIn = frame.on;
    if (!bubbleIn) for (const b of boxes) {
      lray.copy(ray.ray).applyMatrix4(b.inv);
      // 카메라가 건물 상자 안(건물 앞 바로 앞)에 있으면 그 건물은 건너뜀 — 안 그러면 어디를 눌러도 건물이 눌림
      if (b.box.containsPoint(lray.origin)) continue;
      if (lray.intersectBox(b.box, hitP)) { const d = hitP.distanceTo(lray.origin); if (d < bd) { bd = d; best = { shop: b.s }; } } // 돌림만 해서 거리는 그대로
    }
    if (!bubbleIn) for (const b of spotBoxes) {
      lray.copy(ray.ray).applyMatrix4(b.inv);
      if (b.box.containsPoint(lray.origin)) continue;
      if (b.sp.profile ? hitProfile(lray, b.sp.profile, b.sp.round, hitP) : b.sp.round ? hitCyl(lray, b.sp.round, hitP) : lray.intersectBox(b.box, hitP)) { const d = hitP.distanceTo(lray.origin); if (d < bd) { bd = d; best = { spot: b.sp, at: [hitP.x, hitP.y, hitP.z] }; } }
    }
    if (!bubbleIn) for (const b of tableBoxes) {
      if (ray.ray.intersectBox(b.box, hitP)) { const d = hitP.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = b.t === 'kim' ? { kim: true, who: !!b.who } : { table: b.t }; } }
    }
    // 다른 사람 캐릭터 (콕 집어 초대) — 12/2 사용자 요청으로 잠깐 끔(PICK_PEOPLE). 다시 살리려면 true로
    if (PICK_PEOPLE) for (const [id, f] of figs) {
      if (f.me || !f.c.group.visible) continue;
      const gp = f.c.group.position;
      pBox.min.set(gp.x - 0.35, 0, gp.z - 0.35); pBox.max.set(gp.x + 0.35, 1.9, gp.z + 0.35);
      if (ray.ray.intersectBox(pBox, hitP)) { const d = hitP.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = { person: id }; } }
    }
    if (!bubbleIn) for (const pk of pickers) { const r = pk(ray.ray); if (r && r.d < bd) { bd = r.d; best = { extra: r }; } }
    if (best) return best;
    if (!hasGround) return null;
    if (bubbleIn) return { ground: [groundP.x, groundP.z] };
    // 바닥의 자리 칸 근처를 눌렀으면 그 칸
    for (let t = 0; t < PLAZA.tables.length; t++) {
      const s = PLAZA.tables[t].seats.findIndex((pt) => Math.hypot(pt[0] - groundP.x, pt[1] - groundP.z) < 0.55);
      if (s >= 0) return { seat: [t, s] };
    }
    if (Math.hypot(PLAZA.kim.spot[0] - groundP.x, PLAZA.kim.spot[1] - groundP.z) < 0.55) return { kim: true };
    return { ground: [groundP.x, groundP.z] };
  }

  // ───── 입력: 왼쪽 클릭(탭) = 걷기, 왼쪽·오른쪽 버튼 끌기(휴대폰은 한 손가락 끌기) = 돌리기, 휠(두 손가락) = 가까이/멀리 ─────
  // 끄는 방향(1/2 사용자 확정): 기본은 좌우·상하 반전 켬(끄는 쪽을 봄), ⚙️ 설정에서 끄면 화면을 잡아끄는 방식 (src/camPrefs.js) — 1인칭·3인칭·셀카 모두 같음
  const canvas = world.renderer.domElement;
  const ptrs = new Map(); // pointerId → { x, y, x0, y0, t0, btn, moved }
  let pinch0 = 0, pinchDist0 = 0;
  const active = () => root.visible && inputOn;
  canvas.addEventListener('contextmenu', (e) => { if (active()) e.preventDefault(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (!active() || lock) return;
    // ❄️ 누르고 있기를 맡는 곳 (눈싸움 모으기, xmas/snowball.js): 왼쪽 버튼(한 손가락) 하나일 때 grab.down이 true면 그쪽이 떼기까지 맡음 — 걷기·돌리기 안 함
    if (grab && e.button === 0 && !ptrs.size && grab.down(e)) {
      ptrs.set(e.pointerId, { grab: true, x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' });
      try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
      return;
    }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), btn: e.button, moved: false, touch: e.pointerType !== 'mouse' });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinchDist0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; pinch0 = cam.dist;
      for (const p of ptrs.values()) p.moved = true; // 두 손가락이면 탭 아님
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!active() || lock) return;
    const p = ptrs.get(e.pointerId);
    if (p?.grab) {
      // ❄️ PC: 왼쪽 꾹(모으는 중) + 오른쪽 버튼 끌기 = 화면 돌리기 (마우스는 두 번째 버튼이 pointermove로만 옴, snowball.md 1장)
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (!p.mouse) return;
      if (!(e.buttons & 1)) { // 오른쪽을 누른 채 왼쪽만 뗌 → 던지기 (pointerup이 안 옴), 남은 오른쪽은 그냥 화면 돌리기로
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), btn: 2, moved: true, touch: false });
        grab?.up(e);
        return;
      }
      if (e.buttons & 2) turnBy(dx, dy);
      return;
    }
    if (!p) { const h = pick(e.clientX, e.clientY); canvas.style.cursor = h && (!h.ground || handlers.hot?.(h.ground)) ? 'pointer' : ''; return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.x0, p.y - p.y0) > TOUCH_SLOP) p.moved = true;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const ratio = d / pinchDist0;
      if (zoomHook) { zoomHook(ratio); pinchDist0 = d; return; }
      if (!cam.fp && pinch0 <= CAM.minDist + 0.8 && ratio > 1.22) { setFirstPerson(true); pinchDist0 = d; return; }
      if (cam.fp && ratio < 0.82) { setFirstPerson(false, CAM.fpRestoreDist); pinch0 = cam.dist; pinchDist0 = d; return; }
      if (!cam.fp) cam.dist = clampN(pinch0 * (pinchDist0 / d), CAM.minDist, CAM.maxDist);
      return;
    }
    // 돌리기: 마우스는 왼쪽·오른쪽 버튼 끌기(조금만 움직이고 떼면 클릭), 손가락은 한 손가락 끌기 (1인칭은 위쪽 하늘까지 올려다보기 가능)
    if ((p.btn === 0 || p.btn === 2 || p.touch) && p.moved) turnBy(dx, dy);
  });
  function turnBy(dx, dy) {
    const fp = cam.fpK > 0.5;
    const inv = camInvert(), sx = inv.x ? -1 : 1, sy = inv.y ? -1 : 1; // 반전 켬(기본) = 끄는 쪽을 봄, 끄면 그 축은 잡아끄는 방식(풍경이 손을 따라옴)
    cam.yaw += sx * dx * (fp ? 0.0045 : 0.006) / zoomK; // 당겨 볼수록 천천히 돌아감
    const minP = fp ? CAM.fpMinPitch : CAM.minPitch, maxP = fp ? CAM.fpMaxPitch : CAM.maxPitch;
    cam.pitch = cam.shownPitch = clampN((cam.shownPitch ?? cam.pitch) - sy * dy * (fp ? 0.0038 : 0.004) / zoomK, minP, maxP);
    cam.manual = true; turnT = performance.now();
  }
  const up = (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    ptrs.delete(e.pointerId);
    if (p.grab) { grab?.up(e); return; }
    if (!active() || p.moved || p.btn !== 0 || performance.now() - p.t0 > 900) return;
    act(pick(e.clientX, e.clientY));
  };
  // 누른 것 하기 (낚시 화면이 자기 누름을 광장에 넘길 때도 씀 — view.tap)
  const act = (h) => {
    if (ride || lock) return; // 🚗 운전 중엔 누르기로 걷지 않음
    if (h?.extra) h.extra.click();
    else if (h?.shop) handlers.onShop?.(h.shop);
    else if (h?.spot) handlers.onSpot?.(h.spot, h.at);
    else if (h?.table != null) handlers.onTable?.(h.table);
    else if (h?.seat) handlers.onSeat?.(h.seat[0], h.seat[1]);
    else if (h?.kim) handlers.onKim?.(h.who);
    else if (h?.person) handlers.onPerson?.(h.person);
    else if (h?.ground) handlers.onGround?.(h.ground);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', (e) => { if (ptrs.get(e.pointerId)?.grab) grab?.cancel?.(); ptrs.delete(e.pointerId); });
  canvas.addEventListener('wheel', (e) => {
    if (!active()) return;
    e.preventDefault();
    if (zoomHook) { zoomHook(Math.exp(-e.deltaY * 0.0015)); return; }
    if (lock) { if (e.deltaY) setFirstPerson(e.deltaY < 0, lock.dist); return; } // 📦 등 뒤 ↔ 1인칭 둘뿐
    if (cam.fp) {
      if (e.deltaY > 0) setFirstPerson(false, CAM.fpRestoreDist); // 1인칭에서 축소 → 3인칭 복귀
      return;
    }
    if (e.deltaY < 0 && cam.dist <= CAM.minDist + 0.06) { setFirstPerson(true); return; } // 최소 거리에서 한 번 더 확대 → 1인칭 스냅
    cam.dist = clampN(cam.dist * Math.exp(e.deltaY * 0.0012), CAM.minDist, CAM.maxDist);
  }, { passive: false });

  const bakeQ = new Set(); // 아직 조각을 안 합친 사람 (update에서 한 프레임에 한 명씩)
  const tmpV = new THREE.Vector3(), rollQ = new THREE.Quaternion();
  const viewFr = new THREE.Frustum(), projM = new THREE.Matrix4(), viewS = new THREE.Sphere(); // 화면 밖 사람 거르기 (update)
  // 경기장 거품: 탁구대 t가 세상 원점(경기 좌표)에 오도록 광장을 돌려 놓는다 (광장 배경·사람·카메라 모두)
  const frame = { on: false, m: new THREE.Matrix4(), inv: new THREE.Matrix4(), t: -1 };
  const carryQ = new THREE.Quaternion();
  const toWorld = (v) => (frame.on ? v.applyMatrix4(frame.m) : v);
  let filter = null, alone = false, camOff = false, plazaBits = true, camClamp = null, inputOn = true, meHidden = false, ride = null, lock = null, turnT = -9e9, rideFov = 0; // ride = 🚗 카메라가 나 대신 따라가는 차 (setRide) · turnT = 손으로 화면을 돌린 때
  // 창(랭킹·꾸미기)을 여는 동안 카메라가 날아갈 곳 (plaza.md 19장): want = { pos, look } (광장 좌표) | null.
  // p: 0 = 3인칭 카메라, 1 = 그 자리 (FOCUS_DUR초 동안 부드럽게). 날아가는 중 목표가 바뀌면(얼굴 보기 등) cur가 따라감
  // 다른 카메라(낚시 등)에서 3인칭 카메라로 돌아올 때: 그 자리에서 부드럽게 이어 감 (blendFrom)
  const blend = { t: 1, dur: 1, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55 };
  const lastLook = new THREE.Vector3(), toPos = new THREE.Vector3(); // 마지막으로 카메라가 본 점(월드)
  const focus = { want: null, p: 0, cur: { pos: new THREE.Vector3(), look: new THREE.Vector3() }, to: { pos: new THREE.Vector3(), look: new THREE.Vector3() } };
  return {
    root,
    figs,
    addPicker: (f) => pickers.push(f),
    cam,
    setFirstPerson,
    isFirstPerson: () => cam.fp,
    onPov(fn) { cam.onPov = fn; fn?.(cam.fp); },
    pick,
    tap(px, py) { act(pick(px, py)); }, // 화면의 그 점을 누른 것처럼
    walkable: (x, z) => x >= PLAZA.minX && x <= PLAZA.maxX && z >= PLAZA.minZ && z <= PLAZA.maxZ && !inside([x, z]), // 거기 설 수 있나
    setVisible(on) {
      root.visible = on;
      canvas.style.touchAction = on ? 'none' : '';
      // 광장 카메라 화각은 광장에서만 (다른 화면 카메라는 원래 화각으로)
      if (on) fov0 = world.camera.fov;
      else if (fov0 && world.camera.fov !== fov0) { world.camera.fov = fov0; world.camera.updateProjectionMatrix(); }
      if (!on) { canvas.style.cursor = ''; ptrs.clear(); }
    },
    // 사람 명단 (나 포함). list = [{ id, nick, title, look, w, me }]
    sync(list) {
      const keep = new Set(list.map((p) => p.id));
      for (const [id, f] of figs) if (!keep.has(id)) { if (f.me) drop(id, f); else park(id, f); }
      const old = Date.now() - PARK_MS;
      for (const [id, pk] of parked) if (pk.at < old) drop(id, pk.f);
      for (const id of newQ.keys()) if (!keep.has(id)) newQ.delete(id);
      for (const p of list) { if (p.me || figs.has(p.id) || parked.has(p.id)) put(p); else newQ.set(p.id, p); }
    },
    put,
    remove(id) { newQ.delete(id); const f = figs.get(id) || parked.get(id)?.f; if (f) drop(id, f); },
    clear() { newQ.clear(); for (const [id, f] of figs) drop(id, f); for (const [id, pk] of parked) drop(id, pk.f); },
    // 😀 감정표현 시작(emoteId) / 멈춤(null). 하는 중이면 처음부터 다시
    emote(id, emoteId, { sound = false } = {}) {
      const f = figs.get(id);
      if (!f) return;
      stopEmote(f);
      if (emoteId) f.emo = { id: emoteId, sound, play: null, t0: performance.now() / 1000 }; // 바라보던 쪽 그대로 (카메라는 오른쪽 끌기로 돌려 봄, 사용자 12/4)
    },
    emoting(id) { return !!figs.get(id)?.emo; },
    // 그 사람 캐릭터 (🎬 소원 달기 컷씬이 손 위치를 읽음, xmas/wishCut.js). 없으면 null
    charOf(id) { return figs.get(id)?.c || null; },
    // 머리 위 말풍선 (약 3초)
    // phrase = 문구 번호: 몸짓도 같이 (motion/figSay.js)
    say(id, text, phrase = 0) {
      const f = figs.get(id);
      if (!f) return;
      if (phrase && f.c.group.visible && !f.emo && (f.me || f.near)) sayFig(f, phrase, (g) => world.renderer.compileAsync?.(g, world.camera, world.scene));
      f.bub.draw(text);
      f.bub.visible = true;
      f.bubT = performance.now() / 1000;
    },
    // 장소 위 말풍선 (빵집을 누르면 김제빵 대사 등, 내 화면에서만): 약 4초
    spotSay(sp, text, y = 6.6) {
      let b = spotBubs.get(sp.id);
      if (!b) { b = spotBubble(); root.add(b); spotBubs.set(sp.id, b); }
      b.position.set(sp.x, y, sp.z);
      b.draw(text); b.visible = true; b.userData.t = performance.now() / 1000;
    },
    // 탁구대 하나의 모습: seats = ['empty'|'taken'|'ready'] ×4, lines = 표지판 글자 [큰 줄, 작은 줄], color = 표지판 테두리
    setTable(t, { seats, lines, color = '#ffd23f', busy = false }) {
      const T = tables[t];
      if (!T) return;
      T.rune.visible = busy;
      T.busy = busy; // 🛡️ 눈싸움 보호막이 읽음 (busyTables)
      seats.forEach((st, i) => {
        const m = T.marks[i];
        m.fill.material.opacity = st === 'empty' ? 0.18 : st === 'ready' ? 0.85 : 0.55;
        m.ring.material.opacity = st === 'off' ? 0.25 : 0.95;
        if (st === 'off') m.fill.material.opacity = 0.06;
      });
      drawSign(T.sign, lines, color);
    },
    // 경기 중인 탁구대 [{ i, x, z }] — 🛡️ 눈싸움 보호막 (xmas/snowShield.js)
    busyTables() { const out = []; tables.forEach((T, i) => { if (T.busy) out.push({ i, x: T.t.x, z: T.t.z }); }); return out; },
    // 김제빵 모습 (꾸미기·이름표) + 도전 중인 사람 수
    setKim(look, name, n) {
      if (!kim.look) { kim.look = true; applyLook(kim.c, look); kim.c.group.traverse((o) => { if (o.isMesh) o.castShadow = false; }); bakeChar(kim.c); kim.c.setTag(name, false, ''); kim.work = makeKim(kim.c); kim.at.add(kim.work.root); }
      if (n === kim.n) return;
      kim.n = n;
      drawSign(kim.sign, ['🤖 김제빵 탁구대', n > 0 ? `🔥 ${n}명 도전 중` : '누르면 혼자 하기 · 휴대폰도 OK'], n > 0 ? '#ff8a3d' : '#2f8a4e');
    },
    get kimN() { return kim.n; },
    // 김제빵에게 말 거는 중 (games/npc/plazaNpc.js) — 손을 멈추고 나를 봄
    setKimTalk(on) { kim.talk = on; },
    get kimDuel() { return kim.duel; }, setKimDuel(d) { kim.duel = d; }, // 🎬 챌린지 시작·끝 (games/kimch/cutPlaza.js): null · { kind: look|take|pan|put, … }
    get kimWork() { return kim.work; },
    // 📦 '쉿, 낚시 금지' 작전 중: 김제빵(표지판도)·불려 온 김제빵·푸드트럭 이모님을 숨김 (내 화면만, games/stealth)
    setAlone(on) { if (alone === on) return; alone = on; kim.at.visible = plazaBits && !on; runners.show(!on); },
    setShopStay(on) { shop.stay = on; }, // 🍣 횟집 사장님은 안에만 ('쉿, 낚시 금지' 중, games/stealth)
    get shopWork() { return shop.work; },
    get truckWork() { return truck.work; },
    // 🚚 간식을 사면 이모님이 내밀어 줌. 돌려줌: { at 내민 자리(광장 좌표), wait 몇 초 뒤, yaw, release() 손을 떠남 } — 이모님이 안 보이면 null
    serveSnack(food) {
      if (!truck.on) return null;
      food.rotation.y = Math.PI; truck.work.serve(food, truck.now, true); truck.work.root.updateMatrix();
      return { at: new THREE.Vector3(...GIVE).applyMatrix4(truck.work.root.matrix), wait: SERVE_AT, yaw: SPOTS.truck.yaw || 0, release: truck.work.release };
    },
    // 불려 온 김제빵들 [{ key, seat, face, at, bye }]
    setKimRuns(list) { runners.sync(list); },
    get kimRuns() { return runners.count; },
    // 경기장 거품 좌표: t = 탁구대 번호 | null(광장 그대로). 광장 배경(world.plaza.root)도 같이
    // carryCam = 이번 프레임 카메라가 이미 정해진 뒤에 광장을 옮길 때: 카메라도 같이 옮겨 한 프레임 엉뚱한 곳이 비치지 않게 (12/26)
    setFrame(t, carryCam = false) {
      if (carryCam) { // 옛 틀 → 광장 좌표로 (새 틀은 아래에서)
        const cm = world.camera;
        if (frame.on) { cm.position.applyMatrix4(frame.inv); cm.quaternion.premultiply(carryQ.setFromRotationMatrix(frame.inv)); }
        if (t != null) { this.setFrame(t); cm.position.applyMatrix4(frame.m); cm.quaternion.premultiply(carryQ.setFromRotationMatrix(frame.m)); return; }
      }
      const roots = [root, world.plaza?.root].filter(Boolean);
      if (t == null) { frame.on = false; frame.t = -1; setPlazaFrame(null); for (const r of roots) { r.rotation.y = 0; r.position.set(0, 0, 0); r.updateMatrixWorld(true); } return; }
      const T = t === 'kim' ? PLAZA.kim : PLAZA.tables[t]; // 'kim' = 김제빵 탁구대 (혼자 하기 물결)
      frame.on = true; frame.t = t;
      for (const r of roots) { r.rotation.y = Math.PI / 2; r.position.set(-T.z, 0, T.x); r.updateMatrixWorld(true); }
      frame.m.copy(root.matrixWorld); setPlazaFrame(frame.m); frame.inv.copy(frame.m).invert();
    },
    get frameT() { return frame.on ? frame.t : null; },
    // 보일 사람 고르기 (거품 안에서는 원 안 사람만): fn(id, [x, z]) → true/false. null이면 모두
    setFilter(fn) { filter = fn; },
    // 관중석에 앉아 있는 동안은 카메라를 경기 쪽(관전 시점)이 정한다
    setCamOff(on) { camOff = on; },
    // 🚗 카메라가 내 캐릭터 대신 차를 따라감 (games/island/drive.js, 새 광장 섬). r = { x, z, y, yaw, speed(0~1.3), eye(1인칭 눈 자리), roll, step() } — step = 매 프레임 카메라보다 먼저 불러 줌(여기서 setRide로 자리를 고침) · after(카메라) = 카메라를 놓은 바로 뒤 · null = 끝
    setRide(r, dist = 7.2, pitch = 0.3) {
      if (r && !ride) { ride = { save: [cam.dist, cam.pitch] }; cam.yaw = r.yaw; if (cam.fp) cam.pitch = 0; else { cam.dist = dist; cam.pitch = pitch; } cam.shownPitch = cam.pitch; }
      else if (!r && ride && !cam.fp) { [cam.dist, cam.pitch] = ride.save; cam.shownPitch = cam.pitch; }
      if (r) Object.assign(ride, r); else ride = null;
    },
    // 📦 등 뒤 고정 시점 (games/stealth): 몸이 늘 화면이 보는 쪽을 봄, 끌어서 돌리기·누르기 없음 → lookBy(마우스 움직임)로만 돎
    //  o = { dist, pitch, minPitch, maxPitch, side(오른쪽 어깨 너머 m), eyeY(1인칭 눈높이), lookY, obs(카메라가 더 피할 것) } | null(원래 카메라로). 하는 동안 eyeY·lookY는 바꿔도 됨
    setLock(o) {
      if (o && !lock) { const save = [cam.dist, cam.pitch, cam.fp]; ptrs.clear(); canvas.style.cursor = ''; if (cam.fp) setFirstPerson(false, o.dist); lock = { ...o, save }; cam.dist = o.dist; cam.pitch = cam.shownPitch = o.pitch; cam.manual = true; }
      else if (!o && lock) { const [d, p, fp] = lock.save; lock = null; if (cam.fp !== fp) setFirstPerson(fp, d); if (!fp) { cam.dist = d; cam.pitch = cam.shownPitch = p; } }
      return lock;
    },
    get lock() { return lock; },
    lookBy(dx, dy) {
      if (!lock) return; const fp = cam.fp; cam.yaw -= dx * 0.0026; // 마우스를 오른쪽으로 = 오른쪽을 봄
      cam.pitch = cam.shownPitch = clampN(cam.pitch + dy * 0.0021, fp ? CAM.fpMinPitch : lock.minPitch, fp ? CAM.fpMaxPitch : lock.maxPitch);
    },
    get riding() { return !!ride; }, get fpK() { return cam.fpK; },
    // 카메라가 벽 밖으로 안 나가게: fn(나[x,z], 카메라[x,z]) → 0~1 (카메라를 나 쪽으로 당기는 비율, 광장 좌표). null이면 그대로
    setCamClamp(fn) { camClamp = fn; },
    // 🪧 콘텐츠가 만든 떠 있는 판도 탁구대 판처럼 (가까우면 흐리게·거품 안에서 숨김). off() = true면 숨김
    addSign(sign, off) { root.add(sign.sp); tables.push({ sign, off }); },
    // 탁구대 자리 칸·표지판·김제빵·걷기 표시 (광장 것: 거품 안에서는 숨김)
    setPlazaBits(on) { for (const T of tables) { T.sign.sp.visible = on && T.sign.sp.visible; for (const m of T.marks || []) m.g.visible = on; if (T.rune) T.rune.visible = on && T.rune.visible; } kim.at.visible = on && !alone; plazaBits = on; },
    // 걷기·돌리기·휠 받기 (창이 떠 있는 동안은 끔)
    setInput(on) { inputOn = on; if (!on) { if ([...ptrs.values()].some((p) => p.grab)) grab?.cancel?.(); ptrs.clear(); canvas.style.cursor = ''; } },
    setGrab(h) { grab = h; },
    canInput: () => active(), // ⌨️ WASD 걷기도 클릭 걷기와 같은 때만 (ui/plazaKeys.js)
    phaseOf: (id) => figs.get(id)?.phase ?? null, // 걸음 박자 (π마다 한 걸음 — field/plazaField.js 발소리)
    yawOf: (id) => figs.get(id)?.yaw ?? null, // 캐릭터가 보는 방향 (W = 이쪽)
    // 카메라 날아가기: f = { pos: [x, y, z], look: [x, y, z] } (광장 좌표) | null(3인칭으로 돌아오기)
    // instant: 날아가지 않고 바로 그 자리 (광장이 막 보이기 시작했을 때 — 예: 첫 화면 로그인)
    // 📸 망원 줌: fn(배율) | null, k = 지금 배율(1 = 그대로)
    setZoomHook(fn) { zoomHook = fn; },
    setZoom(k) { zoomK = Math.max(1, k || 1); },
    setFocus(f, instant = false) {
      if (!f) { focus.want = null; if (instant) focus.p = 0; return; }
      focus.rate = f.rate || 5; // 목표가 바뀔 때 따라가는 빠르기
      focus.dur = f.dur || FOCUS_DUR; // 3인칭으로 돌아갈 때 걸리는 시간(초)
      focus.to.pos.set(...f.pos); focus.to.look.set(...f.look);
      if (instant || (!focus.want && focus.p <= 0)) { focus.cur.pos.copy(focus.to.pos); focus.cur.look.copy(focus.to.look); }
      if (instant) focus.p = 1;
      focus.want = f;
    },
    // 내 캐릭터 숨기기 (로그인 화면: 아직 누군지 모름)
    setMeHidden(on) { meHidden = on; },
    get focusP() { return focus.p; },
    showMarker(x, z) { marker.position.set(x, (PLAZA.heightAt?.(x, z) || 0) + 0.03, z); marker.visible = true; markerT = performance.now() / 1000; },
    // 카메라를 내 캐릭터 뒤로 바로 (처음 들어올 때)
    resetCam(cut = false) { cam.init = false; cam.manual = false; if (cut) blend.t = 1; }, // cut: 낚시 등에서 이어 오던 카메라 움직임도 끊음 (랜덤 매칭 순간이동)
    // 지금 카메라 모습(위치·방향·화각)에서 출발해 dur초 동안 3인칭 카메라로 부드럽게 넘어감
    //  pos·look = 출발 카메라 자리·보는 점 (월드), 캐릭터 둘레를 돌며 넘어감(orbitBlend)
    blendFrom(pos, look, fov, dur = 1) { blend.pos.copy(pos); blend.look.copy(look); blend.fov = fov; blend.dur = dur; blend.t = 0; },
    // 지금 광장 카메라가 보는 점 (월드) — 낚시로 넘어갈 때 출발점
    camLook() { return lastLook.clone(); },
    update(now, myId) {
      const dt = Math.min(0.1, now - (last || now));
      last = now;
      const nowMs = Date.now();
      const camP = world.camera.position;
      // 화면 안에 보이는 범위 (지난 프레임 카메라 — 카메라는 아래에서 움직임). 화면 밖 사람은 몸 흔들기·손·옷 효과 계산을 건너뜀
      // (사람이 많을 때 가볍게, optimization.md 프레임 드랍 6-③. 자리·방향은 계속 계산해서 화면에 들어오면 바로 맞는 곳에)
      if (bakeQ.size) { for (const f of bakeQ) { bakeQ.delete(f); if (f.c.group.parent) { bakeChar(f.c); prepFig(f); } break; } } // 지운 사람은 건너뜀
      else for (const [id, p] of newQ) { newQ.delete(id); put(p).hold = performance.now(); break; }
      viewFr.setFromProjectionMatrix(projM.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse));
      for (const f of figs.values()) {
        if (!f.w) continue;
        const [tx, tz] = posAt(f.w, nowMs);
        if (!f.disp) f.disp = [tx, tz];
        // 받은 걷기가 바뀌면 화면 위치가 조금 어긋날 수 있다 → 순간 이동 대신 부드럽게 따라붙기 (너무 멀면 바로)
        const ex = tx - f.disp[0], ez = tz - f.disp[1], e = Math.hypot(ex, ez);
        if (!f.me) { const o = f.off; if (o) { const k = Math.exp(-dt * 5); o[0] *= k; o[1] *= k; if (Math.hypot(o[0], o[1]) < 0.01) f.off = null; } f.disp[0] = tx + (o ? o[0] : 0); f.disp[1] = tz + (o ? o[1] : 0); }
        else if (e > 3) { f.disp[0] = tx; f.disp[1] = tz; } else { const k = 1 - Math.exp(-dt * 10); f.disp[0] += ex * k; f.disp[1] += ez * k; }
        const g = f.c.group;
        g.position.set(f.disp[0], PLAZA.heightAt?.(f.disp[0], f.disp[1]) || 0, f.disp[1]); // 전망대 데크 위면 조금 높이
        if (f.hold && performance.now() - f.hold > HOLD_MAX) f.hold = 0;
        g.visible = f.me ? !meHidden : !f.hold && (!filter || filter(f, f.disp));
        const left = Math.hypot(f.w.to[0] - f.disp[0], f.w.to[1] - f.disp[1]);
        const moving = left > 0.04, held = lock && f.me; // held = 📦 몸은 화면이 보는 쪽 (옆걸음·뒷걸음)
        if (held) { f.yaw = cam.yaw; if (moving) f.phase += dt * 11 * pace(f.w.v); }
        else if (moving) {
          const dx = f.w.to[0] - f.w.from[0], dz = f.w.to[1] - f.w.from[1];
          if (Math.hypot(dx, dz) > 0.01) {
            const want = Math.atan2(-dx, -dz) + (f.w.bk ? Math.PI : 0); // 캐릭터 앞 = -z · bk = ⌨️ S 뒷걸음(앞을 본 채로)
            let d = want - f.yaw;
            d = Math.atan2(Math.sin(d), Math.cos(d));
            f.yaw += d * (1 - Math.exp(-dt * 12));
          }
          f.phase += dt * 11 * pace(f.w.v); // 느리게 걸으면 발걸음도 느리게, 달리면 빠르게
        }
        else if (f.face != null) { // 탁구대 자리에 서 있으면 탁구대 쪽을 본다
          let d = f.face - f.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          f.yaw += d * (1 - Math.exp(-dt * 8));
        }
        g.rotation.y = f.yaw;
        const wp = toWorld(tmpV.set(f.disp[0], 1, f.disp[1]));
        const seen = g.visible && (f.me || viewFr.intersectsSphere(viewS.set(wp, SEEN_R)));
        f.seen = seen; // 몸을 이번 장면에 새로 놓았나 (games/stealth/others.js)
        // 먼 사람은 간단히 (이름표 생략·옷 효과 멈춤)
        const dist = wp.distanceTo(camP);
        const near = f.me || dist < (f.near ? NEAR_TAG + 1 : NEAR_TAG - 1);
        if (near !== f.near) { f.near = near; f.c.setTag(near ? f.nick : null, f.me, f.title, f.guest); }
        if (f.bub.visible && now - f.bubT > 3) f.bub.visible = false;
        // 😀 감정표현: 걷기 시작하면 멈춤 · 안 보이는 동안 끝날 시간이 지나면 치움
        if (f.emo && (moving || (!seen && now - f.emo.t0 > 6))) stopEmote(f);
        if (!seen) { tickFigSay(f, dt, false); continue; }
        // 걷는 모습: 통통 튀며 살짝 앞으로 기울기 (다리가 없는 캐릭터)
        const walkK = moving ? 1 : 0, run = moving && f.w.v > 1; // 🏃 달리면 더 기울고 더 통통
        f.c.body.position.y = walkK * Math.abs(Math.sin(f.phase)) * (run ? 0.1 : 0.07) + Math.sin(now * 2.2 + f.phase) * 0.006;
        f.c.body.rotation.x += ((run ? -0.22 : moving ? -0.13 : 0) - f.c.body.rotation.x) * (1 - Math.exp(-dt * 10));
        f.c.body.rotation.z = walkK * Math.sin(f.phase) * 0.05;
        f.c.hands.sway(now, walkK, f.phase); // 빈손 살랑 (hands.md)
        tickCarry(f.c, { seat: f.seat, emo: !!f.emo, now, walk: walkK, phase: f.phase }); // ✋ 평소 손에 드는 것
        if (f.me || dist < NEAR_TICK) f.c.tickOutfit(now, dt);
        tickFigSay(f, dt, !f.emo); // 💬 채팅 몸짓
        if (f.emo) tickEmote(f, now, playEmoteSfx);
      }
      for (const b of spotBubs.values()) if (b.visible && now - b.userData.t > 4) b.visible = false;
      runners.update(now, dt);
      // 김제빵: 평소엔 시각에 맞춰 빵을 만들고, 누가 도전 중이면 프라이팬을 자주 휘두른다 (같이 치는 중).
      const keepLite = IS_MOBILE || lite.step >= 1, kn = kim.work && kim.at.visible ? keeperNear(K.chef[0], 0, K.chef[1], myId) : null;
      if (kim.duel?.kind === 'put' && now > kim.duel.t0 + kim.duel.sec) kim.duel = null;
      // 말할 때는 카메라 = 나
      if (kn && !kim.work.tick(nowMs / 1000, now, dt, { me: kim.talk || kim.duel ? keeperMe.copy(camP) : kn.me, talk: kim.talk || kim.duel?.kind === 'look', duel: kim.duel && kim.duel.kind !== 'look' ? kim.duel : null, match: kim.n > 0, lite: keepLite, snd: kn.snd })) {
        if (now > kim.swingAt && !kim.duel) { kim.c.stSwing = now; kim.c.stBlock = Math.random() < 0.25; kim.swingAt = now + 0.9 + Math.random() * 0.6; }
        kim.c.body.position.y = Math.sin(now * 2.6) * 0.008;
        holdPose(kim.c, now, 0); kim.c.tickOutfit(now, dt);
      }
      // 횟집 사장님
      const sx = shop.at[0], sz = shop.at[1], see = keeperSee(shop, sx, PIER.y, sz, shopBoss);
      const sn = see ? keeperNear(sx, PIER.y, sz, myId) : null;
      if (sn) { // 문 앞·나오는 길에 누가 서 있으면 이번 바퀴는 안에서
        let block = shop.stay; for (const f of figs.values()) if (!block && f.disp && f.c.group.visible && Math.abs(f.disp[0] - sx + 0.45) < 1.4 && f.disp[1] > sz - 0.2 && f.disp[1] < sz + 1.9) block = true;
        shop.work.tick(nowMs / 1000, now, dt, { me: sn.me, block, lite: keepLite, snd: sn.snd });
      }
      // 푸드트럭 이모님
      const [ux, uz] = truck.at, un = keeperSee(truck, ux, TRUCK.y, uz, () => { const b = truckAuntie({ winter: SEASON_WINTER }); b.root.position.set(ux, TRUCK.y, uz); b.root.rotation.y = (SPOTS.truck.yaw || 0) + Math.PI; return b; }) ? keeperNear(ux, TRUCK.y, uz, myId) : null;
      if (alone && truck.work) truck.work.root.visible = false;
      truck.now = now; truck.on = !!un && truck.work.root.visible;
      if (un) truck.work.tick(nowMs / 1000, now, dt, { me: un.me, lite: keepLite, snd: un.snd });
      // 카메라 바로 앞의 탁구대 표지판은 흐리게 (화면을 가리지 않게)
      for (const T of tables) {
        if (T.rune?.visible) { T.r1.rotation.z = now * 0.25; T.r2.rotation.z = -now * 0.4; }
        if (!plazaBits || T.off?.() || (alone && T.sign === kim.sign)) { T.sign.sp.visible = false; continue; }
        const d = toWorld(tmpV.copy(T.sign.sp.position)).distanceTo(camP);
        T.sign.sp.material.opacity = Math.min(1, Math.max(0, (d - 3.5) / 3));
        T.sign.sp.visible = T.sign.sp.material.opacity > 0.02;
      }
      if (marker.visible) {
        const a = now - markerT;
        const me = figs.get(myId);
        const arrived = me?.w && Math.hypot(me.w.to[0] - me.disp[0], me.w.to[1] - me.disp[1]) < 0.05;
        marker.scale.setScalar(1 + Math.sin(a * 6) * 0.12);
        marker.material.opacity = arrived ? Math.max(0, marker.material.opacity - dt * 3) : 0.9;
        if (arrived && marker.material.opacity <= 0) marker.visible = false;
      }
      // 3인칭 ↔ 1인칭 카메라: 휠/핀치로 더 확대하거나 👁️ 버튼으로 1인칭 전환 (감정표현·창·거품·외부 카메라 중엔 자동으로 3인칭)
      const me = figs.get(myId);
      if (!me?.disp) return;
      const meMoving = me.w && Math.hypot(me.w.to[0] - me.disp[0], me.w.to[1] - me.disp[1]) > 0.3;
      const fpActive = cam.fp && !me.emo && !focus.want && focus.p < 0.05 && !frame.on && !camOff && blend.t >= 1;
      cam.fpK += ((fpActive ? 1 : 0) - cam.fpK) * (1 - Math.exp(-dt * 8));
      if (Math.abs(cam.fpK - (fpActive ? 1 : 0)) < 0.002) cam.fpK = fpActive ? 1 : 0;
      const fpE = easeInOut(cam.fpK);
      // 1인칭 진입/복귀 시 내 캐릭터 서서히 페이드 & 숨김 (모자·이름표 가림 방지, 낚시 투명도와 충돌 없음)
      if (cam.fpK > 0.02) {
        me.fpFade = true;
        if (cam.fpK > 0.72) me.c.group.visible = false;
        else { me.c.group.visible = !meHidden; me.c.setOpacity(Math.max(0.05, 1 - (cam.fpK - 0.02) / 0.7), 1); }
      } else if (me.fpFade) {
        me.fpFade = false;
        me.c.setOpacity(1, 1);
      }
      ride?.step?.(); // 차를 먼저 옮기고 카메라를 놓음 (한 장면씩 밀리면 1인칭이 떨림)
      const at = ride ? [ride.x, ride.z] : me.disp; // 카메라가 따라가는 자리 (보통 나, 운전 중엔 차)
      if (ride) { if (!ptrs.size && performance.now() - turnT > 900) { const d = Math.atan2(Math.sin(ride.yaw - cam.yaw), Math.cos(ride.yaw - cam.yaw)); cam.yaw += d * (1 - Math.exp(-dt * (0.6 + 3 * ride.speed))); } } // 차 뒤로 (끌어서 돌리면 잠깐 그대로, 마을과 같음)
      else if (!cam.init) { cam.yaw = me.yaw; }
      else if (!cam.manual && !focus.want && focus.p <= 0 && !cam.fp) {
        if (meMoving || me.face != null) { // 탁구대 자리에 서면 탁구대 쪽을 보는 내 뒤로
          let d = me.yaw - cam.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          cam.yaw += d * (1 - Math.exp(-dt * CAM.follow));
        }
      }
      // 1인칭에서 가만히 서 있을 때는 내 캐릭터도 시선 방향을 따라감 (3인칭 복귀 시 자연스럽게)
      if (!ride && cam.fp && !meMoving && !me.prop?.sitK && me.face == null) {
        let d = cam.yaw - me.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        me.yaw += d * (1 - Math.exp(-dt * 10));
        me.c.group.rotation.y = me.yaw;
      }
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw); // 카메라가 보는 방향
      const floorY = ride ? ride.y : PLAZA.heightAt?.(at[0], at[1]) || 0;
      const lookY = (lock?.lookY ?? CAM.lookY) + floorY, sideX = lock ? Math.cos(cam.yaw) * lock.side : 0, sideZ = lock ? -Math.sin(cam.yaw) * lock.side : 0; // side = 오른쪽 어깨 너머
      const tpLook = tmpV.set(at[0] + sideX + fx * (ride ? 0.6 : 1.2), lookY, at[1] + sideZ + fz * (ride ? 0.6 : 1.2));
      // 낚시 판·계단처럼 광장보다 낮은 곳: 나 → 카메라 사이를 절벽·데크(난간)가 실제로 가릴 때만 그만큼 위로 들어 올림 (fishing.md 12장)
      const tpDist = cam.fp && me.emo ? Math.min(cam.savedDist || 5.2, 5.4) : cam.dist;
      let pitch = cam.fpK > 0.5 ? cam.pitch : Math.max(lock ? lock.minPitch : CAM.minPitch, cam.pitch);
      // 새 광장 섬: 물가 내리막·언덕이 많아 땅에 실제로 파묻힐 때만 (난간 높이만큼 미리 들지 않음) — 선착장·항구 위는 옛 방식
      const deck = !PLAZA.nav || at[1] > CLIFF.face, gap = deck ? 1.7 : 0.4;
      if ((floorY < -0.5 || !deck) && cam.fpK < 0.8) {
        const H = PLAZA.heightAt || (() => 0);
        const blocked = (p) => { // 높은 땅(내 바닥 +0.5m 위) 윗면 +1.7m(데크 난간·풀숲) 아래를 지나면 가림
          const c = Math.cos(p) * tpDist, sy = Math.sin(p) * tpDist;
          for (let i = 2; i <= 16; i++) {
            const f = i / 16, x = at[0] - fx * c * f, z = at[1] - fz * c * f, g = H(x, z);
            if (g > floorY + 0.5 && lookY + sy * f < g + gap) return true;
            if ((PLAZA.camTrees || []).some((t) => Math.hypot(x - t[0], z - t[1]) < t[2] && lookY + sy * f < t[3])) return true; // 절벽 끝 나무 (⚓ 항구 뒤)
          }
          return false;
        };
        for (let i = 0; i < 24 && blocked(pitch) && pitch < 1.3; i++) pitch += 0.05;
      }
      cam.shownPitch = pitch; // 오른쪽 끌기는 화면에 보이는 각도에서 출발 (안 움직이는 구간 없게)
      const h = Math.cos(pitch) * tpDist;
      let px = at[0] - fx * h + sideX, pz = at[1] - fz * h + sideZ;
      let py = lookY + Math.sin(pitch) * tpDist;
      if (camClamp) { const k = camClamp(at, [px, pz]); px = at[0] + (px - at[0]) * k; pz = at[1] + (pz - at[1]) * k; py = lookY + (py - lookY) * Math.max(0.8, k); }
      // 카메라가 건물(가게·본관 기둥·유리 막대·빵집 등) 안으로 들어가지 않게: 들어가면 내 쪽으로 당긴다
      if (cam.fpK < 0.95) {
        let k = 1;
        const obs = lock?.obs ? camObs.concat(lock.obs.filter((o) => !insideOb(o, at, 0.4))) : camObs; // 📦 낮은 고정 시점은 나무·눈사람에도 가려져서 같이 피함
        const inCam = (x, y, z) => obs.some((o) => (y >= (o.y0 ?? -1) && y <= (o.y1 ?? 9)) && insideOb(o, [x, z], 0.4));
        if (!camObs.some((o) => insideOb(o, at, 0.4) && (o.y0 ?? -1) < 1.5)) {
          if (PLAZA.nav) for (let i = 1; i <= 24; i++) { const f = i / 24; if (inCam(at[0] + (px - at[0]) * f, lookY + (py - lookY) * f, at[1] + (pz - at[1]) * f)) { k = Math.max(0.2, (i - 1) / 24); break; } } // 새 광장 섬: 나와 카메라 사이를 건물이 막으면 건물 앞까지 당김 (가게가 길 바로 옆)
          for (let i = 0; i < 14 && inCam(at[0] + (px - at[0]) * k, lookY + (py - lookY) * k, at[1] + (pz - at[1]) * k); i++) k *= 0.82;
        }
        px = at[0] + (px - at[0]) * k; pz = at[1] + (pz - at[1]) * k; py = lookY + (py - lookY) * Math.max(PLAZA.nav ? 0.12 : 0.8, k);
      }
      // 1인칭 눈 위치 & 시선 (벤치에 앉았으면 앉은 눈높이, 걸을 때는 아주 약한 걷기 리듬)
      const sitK = me.prop?.sitK || 0;
      const sitEyeY = me.prop?.seatY != null ? me.prop.seatY + 1.02 : floorY + CAM.fpEyeY;
      const bobY = meMoving ? Math.abs(Math.sin(me.phase)) * 0.035 * fpE : 0;
      const eyeY = ride ? ride.eye.y : (floorY + (lock?.eyeY ?? CAM.fpEyeY)) * (1 - sitK) + sitEyeY * sitK + bobY, ex = ride ? ride.eye.x : at[0], ez = ride ? ride.eye.z : at[1];
      const fpPitch = clampN(cam.pitch, CAM.fpMinPitch, CAM.fpMaxPitch);
      const cp = Math.cos(fpPitch), sp = Math.sin(fpPitch);
      const fpLx = ex + fx * cp * 8, fpLy = eyeY - sp * 8, fpLz = ez + fz * cp * 8;
      // 3인칭 ↔ 1인칭 부드럽게 섞기
      px += (ex - px) * fpE;
      py += (eyeY - py) * fpE;
      pz += (ez - pz) * fpE;
      const lx = tpLook.x + (fpLx - tpLook.x) * fpE;
      const ly = tpLook.y + (fpLy - tpLook.y) * fpE;
      const lz = tpLook.z + (fpLz - tpLook.z) * fpE;
      const rate = lock ? (cam.fpK > 0.8 ? 60 : 20) : cam.fpK > 0.8 ? (ride ? 1e6 : 24) : ride ? 10 : 9;
      const k = cam.init ? 1 - Math.exp(-dt * rate) : 1;
      cam.pos.lerp(tmpV.set(px, py, pz), cam.init ? k : 1);
      if (!cam.init) cam.pos.set(px, py, pz);
      cam.look.lerp(tmpV.set(lx, ly, lz), cam.init ? k : 1);
      if (!cam.init) cam.look.set(lx, ly, lz);
      cam.init = true;
      if (camOff) return;
      // 창을 여닫을 때: 3인칭 카메라 ↔ 그 창의 카메라 자리 (부드럽게 출발·도착)
      focus.p = Math.min(1, Math.max(0, focus.p + (focus.want ? dt : -dt) / (focus.dur || FOCUS_DUR)));
      const fk = focus.p * focus.p * (3 - 2 * focus.p);
      if (focus.want) { const k2 = 1 - Math.exp(-dt * (focus.rate || 5)); focus.cur.pos.lerp(focus.to.pos, k2); focus.cur.look.lerp(focus.to.look, k2); }
      world.camera.position.copy(cam.pos).lerp(focus.cur.pos, fk);
      toWorld(world.camera.position);
      // 세로로 긴 화면(휴대폰)은 가게 3개가 다 들어오게, 1인칭은 바닥·풍경이 시원하게 보이도록 화각을 살짝 넓힌다
      const baseFov = Math.min(80, Math.max(55, (2 * Math.atan(Math.tan(0.4) / world.camera.aspect) * 180) / Math.PI));
      let fov = baseFov + (Math.max(baseFov, CAM.fpFov) - baseFov) * fpE * (1 - fk);
      rideFov = ride ? rideFov + (ride.speed * 0.8 - rideFov) * (1 - Math.exp(-dt * 4)) : 0; fov += rideFov * 12; // 🚗 빠를수록 넓게
      if (zoomK > 1.001) fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / zoomK) * 180) / Math.PI; // 📸 망원 줌
      if (Math.abs(world.camera.fov - fov) > 0.01) { world.camera.fov = fov; world.camera.updateProjectionMatrix(); }
      world.camera.lookAt(lastLook.copy(toWorld(tmpV.copy(cam.look).lerp(focus.cur.look, fk))));
      if (ride?.roll && fpE > 0.5) world.camera.quaternion.premultiply(rollQ.setFromAxisAngle(tmpV.set(Math.sin(ride.yaw), 0, Math.cos(ride.yaw)), ride.roll)); // 🛹 1인칭: 차와 같이 한 바퀴
      if (blend.t < 1) {
        blend.t = Math.min(1, blend.t + dt / blend.dur);
        const e = easeInOut(blend.t);
        orbitBlend(world.camera, blend.pos, blend.look, toPos.copy(world.camera.position), lastLook, e);
        world.camera.fov = blend.fov + (world.camera.fov - blend.fov) * e;
        world.camera.updateProjectionMatrix();
      }
      ride?.after?.(world.camera); // 🌉 다리에서 안개 속으로: 카메라를 차 뒤 고정 자리로 (games/island/rideCross.js)
    },
  };
}
