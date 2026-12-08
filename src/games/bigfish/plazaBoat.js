// 🐋 다 같이 대어잡이 — 광장 선착장의 배 (docs/dev/bigfish.md 8-7, 사용자 확정 12/6)
//  · 횟집 서쪽 새 부두(campusLayout.js BF_DOCK)에 대어잡이 배가 묶여 있음. 한 번에 한 팀만 나감.
//  · 출항: 부두 → 남쪽으로 빠져 항구 앞바다를 지나 → 동쪽 바다로 사라짐. 귀항은 그 길을 거꾸로(잡은 물고기를 싣고 / 빈 배).
//  · 실시간 위치는 안 보냄(서버 사용량 최소) — '나감'·'들어옴' 두 순간만 알리고 나머지는 모든 PC가 같은 애니메이션.
//  1단계: 배 모습 + 오가는 길. 2단계: 배 위 자리 3개(seatAt) — 타기·출항은 plazaCrew.js. 시험 = 주소 ?bfboat=1 (오른쪽 아래 단추) 또는 콘솔 __smash.bfBoat.go('out' | 'home', 'tuna' | 'sunfish' | 'pingwhale' | null)
import * as THREE from 'three';
import { BF_BOAT } from '../../campusLayout.js';
import { seaH } from '../../campusPier.js';
import { BOAT, makeFishingBoat } from './boat.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { playHorn } from '../../audio.js';

// 오가는 길 (x, z): 부두 옆 → 남쪽 → 항구 앞바다(등대 남쪽) → 동쪽 바다 끝. 귀항은 거꾸로
const ROUTE = new THREE.CatmullRomCurve3([
  [BF_BOAT.x, BF_BOAT.z], [BF_BOAT.x, 59], [-28, 66], [-15, 67.5], [-6, 68.5], [11, 69], [28, 67.5], [40, 63.5], [58, 61], [90, 57],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
// 귀항 길: 부두 서쪽 바다(돌 자리 SPOT)까지 — 거기서 돌면서 부두 옆으로 붙음 (부두에 배 끝이 안 걸리게)
const SPOT = [BF_BOAT.x - 4.2, BF_BOAT.z + 2];
const ROUTE_HOME = new THREE.CatmullRomCurve3([
  SPOT, [SPOT[0] + 0.5, 60], [-28, 66], [-15, 67.5], [-6, 68.5], [11, 69], [28, 67.5], [40, 63.5], [58, 61], [90, 57],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal', 0.5);
export const TRIP = { out: 18, home: 18 }; // 초 (나갈 때 천천히 출발 · 들어올 때 천천히 멈춤)
const FADE = 0.06; // 길 끝 6%에서 바다 위로 사라짐/나타남

let boat = null, parts = null, trip = null, cargo = null, cargoId = null, rack = null;
function ensure() {
  if (boat || !plazaApi.view?.root) return boat;
  parts = makeFishingBoat();
  boat = parts.boat; boat.name = 'bfPlazaBoat';
  boat.traverse((o) => { o.userData.noBake = true; if (o.isMesh) { o.castShadow = true; } });
  plazaApi.view.root.add(boat);
  place(0, 0);
  return boat;
}
// u = 길 위 자리(0 = 부두, 1 = 바다 끝)
// back = 귀항(길을 거꾸로 감) → 뱃머리도 가는 쪽(후진 X, 사용자 12/6). 부두에 닿으면 제자리에서 SPIN초 동안 돌아 묶인 방향(남쪽)으로
const SPIN = 4;
function place(u, t, back = false, spin = -1) {
  const R = back ? ROUTE_HOME : ROUTE;
  const p = R.getPointAt(u), d = R.getTangentAt(Math.min(0.999, Math.max(0.001, u)));
  let yaw = Math.atan2(-d.z, d.x) + (back ? Math.PI : 0);
  if (spin >= 0) { // 0 = 돌 자리에 닿음(가던 방향) → 1 = 부두 옆에 묶인 방향. 먼저 돌고, 다 돌 무렵 옆으로 붙음
    const w = Math.min(1, spin * 1.4), ws = w * w * (3 - 2 * w), m = spin * spin * (3 - 2 * spin);
    const diff = Math.atan2(Math.sin(yaw - BF_BOAT.yaw), Math.cos(yaw - BF_BOAT.yaw));
    yaw = BF_BOAT.yaw + diff * (1 - ws);
    p.x += (BF_BOAT.x - p.x) * m * m; p.z += (BF_BOAT.z - p.z) * m * m;
  } else if (u <= 0.001 && !back) yaw = BF_BOAT.yaw;
  const h = seaH(p.x, p.z, t);
  boat.position.set(p.x, h - 0.05, p.z);
  boat.rotation.set(0, yaw, 0, 'YXZ');
  // 물결 따라 살짝 기울기 (항구의 작은 배와 같은 식)
  boat.rotation.z = (seaH(p.x + 1.5 * Math.cos(yaw), p.z - 1.5 * Math.sin(yaw), t) - seaH(p.x - 1.5 * Math.cos(yaw), p.z + 1.5 * Math.sin(yaw), t)) * 0.06;
  boat.rotation.x = (seaH(p.x - Math.sin(yaw), p.z - Math.cos(yaw), t) - seaH(p.x + Math.sin(yaw), p.z + Math.cos(yaw), t)) * 0.08;
  // 길 끝에서는 바다 속으로 가라앉듯 사라짐 (멀리 수평선 너머로 간 느낌)
  const k = u > 1 - FADE ? (1 - u) / FADE : 1;
  boat.visible = k > 0.02;
  boat.position.y -= (1 - k) * 2.5;
}
const easeIn = (x) => x * x * (3 - 2 * x) * 0.35 + x * x * 0.65; // 천천히 출발해 점점 빨리
// 잡은 물고기를 갑판 거치대에 세로로 세워 싣기 (귀항, 사용자 확정 12/7 — 선원들과 겹치지 않게)
async function load(id, cm = null) {
  if (cargo) { boat.remove(cargo); cargo = null; }
  if (rack) rack.visible = false;
  cargoId = id;
  if (!id) return;
  const [{ makeBigFish, makeMountRack, mountFishPose }, { BIG_FISH, bfScoreOfCm }] = await Promise.all([import('./models.js'), import('./fish.js')]);
  if (cargoId !== id) return;
  if (!rack) {
    rack = makeMountRack(BOAT.deck);
    rack.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
    boat.add(rack);
  }
  rack.visible = true;
  const act = Math.max(0, BIG_FISH.findIndex((x) => x.id === id));
  const vis = cm ? 1 + 0.15 * Math.max(-0.8, Math.min(1.6, (bfScoreOfCm(act, cm) - 50) / 50)) : 1;
  const f = makeBigFish(id);
  mountFishPose(f, id, BOAT.deck, vis);
  f.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
  cargo = f; boat.add(f);
}
// kind 'out' = 출항, 'home' = 귀항 (fish = 실은 물고기 id 또는 null = 빈 배)
//  o.len = 걸리는 초(기본 TRIP) · o.u0 = 귀항을 길 어디서부터(1 = 바다 끝, 0.4 = 항구 앞바다쯤 — 탄 사람 화면은 짧게) · o.cm = 잡은 크기(cm)
function go(kind, fish = null, o = {}) {
  if (!ensure()) return false;
  trip = { kind, t0: performance.now() / 1000, len: o.len ?? TRIP[kind], u0: o.u0 ?? 1 };
  load(kind === 'home' ? fish : null, o.cm || null);
  // 🚢 뱃고동 (사용자 B안 12/7): 출항은 막 떠날 때 · 귀항은 들어오기 시작할 때 — 광장이 보일 때만, 탄 사람(o.near) 화면은 크게
  if (o.horn !== false && plazaApi.view.root.visible) setTimeout(() => playHorn(o.near ? 1 : 0.55), kind === 'out' ? 600 : 300);
  return true;
}
// 🌊 배 뒤 하얀 물길 (사용자 B안 12/7): 움직이는 동안 배 꼬리 양쪽에서 거품 원판이 생겨 퍼지며 사라짐 (V자)
const WAKE_N = 110, WAKE_LIFE = 2.6, wake = [], wakeGeo = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
let wakeTex = null; // 가장자리가 부드러운 거품 (가운데 진하고 바깥으로 옅어짐)
function foamTex() {
  if (wakeTex) return wakeTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (wakeTex = new THREE.CanvasTexture(c));
}
let wakeI = 0, wakeAcc = 0, lastP = null, lastT = 0;
const tmpS = new THREE.Vector3();
function wakeFrame(t) {
  if (!wake.length) for (let i = 0; i < WAKE_N; i++) {
    const m = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, map: foamTex(), transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; m.renderOrder = 2; m.userData.noBake = true; m.userData.w = { t0: -99, vx: 0, vz: 0 };
    plazaApi.view.root.add(m); wake.push(m);
  }
  const dt = lastT ? Math.min(0.1, t - lastT) : 0; lastT = t;
  const p = boat.position, sp = lastP && dt > 0 ? Math.hypot(p.x - lastP.x, p.z - lastP.z) / dt : 0;
  lastP = (lastP || new THREE.Vector3()).copy(p);
  if (sp > 0.6 && boat.visible) {
    wakeAcc += dt;
    for (; wakeAcc > 0.05; wakeAcc -= 0.05) for (const side of [-1, 1]) {
      const m = wake[wakeI++ % WAKE_N], w = m.userData.w, yaw = boat.rotation.y;
      tmpS.set(-4.7, 0, side * 0.9).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).add(p); // 배 꼬리 (배 앞 = +x)
      const out = Math.min(1.2, sp * 0.12); // 빠를수록 V가 넓게
      w.t0 = t; w.x = tmpS.x; w.z = tmpS.z; w.vx = side * Math.sin(yaw) * out; w.vz = side * Math.cos(yaw) * out; w.k = 0.5 + Math.min(1, sp / 6) * 0.5;
    }
  } else wakeAcc = 0;
  for (const m of wake) {
    const w = m.userData.w, a = (t - w.t0) / WAKE_LIFE;
    if (a < 0 || a >= 1) { m.visible = false; continue; }
    const x = w.x + w.vx * (t - w.t0), z = w.z + w.vz * (t - w.t0);
    m.visible = true;
    m.position.set(x, seaH(x, z, t) + 0.06, z);
    m.scale.setScalar((0.55 + a * 1.3) * w.k);
    m.material.opacity = 0.6 * (1 - a) * (1 - a) * Math.min(1, a * 8);
  }
}
function frame() {
  if (!ensure()) return;
  const t = performance.now() / 1000;
  wakeFrame(t);
  let u = 0;
  if (trip) {
    const x = Math.min(1, (t - trip.t0) / trip.len);
    u = trip.kind === 'out' ? easeIn(x) : easeIn(1 - x) * trip.u0; // 귀항: 바다 끝(1)에서 점점 느려지며 부두(0)로
    if (x >= 1 && trip.kind === 'out') { u = 1; trip.done = true; }
    if (x >= 1 && trip.kind === 'home') { // 부두에 닿음 → 제자리에서 돌아 묶임
      const sp = (t - trip.t0 - trip.len) / SPIN;
      if (sp >= 1) trip = null; else { place(0, t, true, sp); return after(t); }
    }
  }
  place(u, t, trip?.kind === 'home');
  after(t);
}
function after(t) {
  parts.flag && (parts.flag.rotation.y = Math.sin(t * (trip && !trip.done ? 9 : 3)) * 0.25);
  cargo?.userData.anim?.(t);
}

registerAddon({ id: 'bigfish', order: 50, frame });

// 🪑 배 위 자리 s(0·1·2, 선장 = 1)의 광장 좌표·캐릭터 방향 — 대어잡이 화면과 같은 자리(world.js LANE_X, 바다 쪽 난간 앞)
const SEAT_X = [-2.6, 0, 2.6], SEAT_Z = 1.12, tv = new THREE.Vector3();
export function seatAt(s) {
  if (!ensure()) return null;
  boat.updateMatrix();
  tv.set(SEAT_X[s] ?? 0, BOAT.deck - 0.05, SEAT_Z).applyMatrix4(boat.matrix);
  return { x: tv.x, y: tv.y, z: tv.z, yaw: boat.rotation.y + Math.PI, shown: boat.visible };
}
export const boatTrip = () => trip;
export { go as boatGo };
export function boatReset() { trip = null; if (boat) load(null); } // 부두에 묶인 빈 배로 (출항이 안 됐을 때)

// 시험 (1단계): ?bfboat=1 이면 오른쪽 아래에 단추
export const bfBoatDebug = { go, seatAt, ROUTE, get trip() { return trip; }, get boat() { return boat; } };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bfboat') === '1') {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:300;display:flex;flex-direction:column;gap:6px;font:700 13px system-ui';
  for (const [t, k, f] of [['⛵ 출항', 'out', null], ['🏠 귀항 · 빈 배', 'home', null], ['🏠 귀항 · 🐟 참치', 'home', 'tuna'], ['🏠 귀항 · 🐡 개복치', 'home', 'sunfish'], ['🏠 귀항 · 🏓 핑퐁 고래', 'home', 'pingwhale']]) {
    const b = document.createElement('button'); b.textContent = t;
    b.style.cssText = 'padding:8px 12px;border:0;border-radius:99px;background:#FF8A1F;color:#fff;cursor:pointer';
    b.onclick = (e) => { e.stopPropagation(); go(k, f); };
    box.appendChild(b);
  }
  if (document.body) document.body.appendChild(box); else addEventListener('DOMContentLoaded', () => document.body.appendChild(box));
}
