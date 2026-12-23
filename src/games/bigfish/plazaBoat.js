// 🐋 다 같이 대어잡이 — 광장 선착장의 배 (docs/dev/bigfish.md 8-7, 사용자 확정 12/6)
//  · 횟집 서쪽 새 부두(campusLayout.js BF_DOCK)에 대어잡이 배가 묶여 있음.
//  · 🚤 여러 팀 출항(A안, 사용자 확정 12/13): 부두 배(dock)는 늘 그대로 — 출항하는 팀은 복사본 배(trip, 방 코드마다 한 척)를 타고 나가고,
//    부두엔 새 배가 항구 앞바다에서 들어와 다시 묶임 · 돌아오는 배는 부두 바깥 옆 칸(BERTHS)에 붙었다가 선원이 다 내리면 사라짐.
//  · 출항: 부두 → 남쪽으로 빠져 항구 앞바다를 지나 → 동쪽 바다로 사라짐. 귀항은 그 길을 거꾸로(잡은 물고기를 싣고 / 빈 배).
//  · 실시간 위치는 안 보냄(서버 사용량 최소) — '나감'·'들어옴' 두 순간만 알리고 나머지는 모든 PC가 같은 애니메이션.
//  1단계: 배 모습 + 오가는 길. 2단계: 배 위 자리 3개(seatAt) — 타기·출항은 plazaCrew.js. 시험 = 주소 ?bfboat=1 (오른쪽 아래 단추) 또는 콘솔 __smash.bfBoat.go('out' | 'home', 'tuna' | 'sunfish' | 'pingwhale' | null)
import * as THREE from 'three';
import { BF_BOAT } from '../../campusLayout.js';
import { seaH } from '../../campusPier.js';
import { BOAT, makeFishingBoat } from './boat.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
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

const SPIN = 4; // 부두(옆 칸)에 닿으면 제자리에서 돌아 묶이는 초
// 🚤 돌아온 배가 붙는 옆 칸 (부두 배 바깥 서쪽 바다, 배 폭 3.7m + 틈) — 두 팀이 같이 돌아오면 두 번째 칸
const BERTHS = [{ x: BF_BOAT.x - 4.1, z: BF_BOAT.z }, { x: BF_BOAT.x - 8.2, z: BF_BOAT.z }];
// 🚤 부두에 새 배가 들어오기: 출항한 배가 멀어지면(길 45%) 항구 앞바다(돌아오는 길 30%)에서 스르륵 나타나 들어와 돌아 묶임
const ARRIVE = { u0: 0.3, len: 7, spin: 3, after: 0.45, fadeIn: 1.5 };
const FADE_OUT = 1.5; // 선원이 다 내린 배가 사라지는 초

// 🛳️ 배 한 척 = { boat, parts, trip, cargo, cargoId, rack, berth, docked, fade, u } — 부두 배(dock)는 away(출항한 배 key 동안 숨김)도
let dock = null;
const trips = new Map(); // 방 코드 → 바다에 나간(또는 돌아와 옆 칸에 붙은) 배
const now = () => performance.now() / 1000;
// ⚡ 배는 처음 한 번만 만들고(부두 배) 출항하는 팀 배는 그 복사본 — 모양(geometry)·그림은 같이 쓰고 재질만 따로 (12/23: 출항 순간 배를 통째로 새로 만들어 끊기던 것)
let proto = null;
function mk() {
  let parts;
  if (!proto) {
    parts = proto = makeFishingBoat();
    parts.boat.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
  } else {
    if (dock) setAlpha(dock, 1); // 새 배가 나타나는 중이어도 복사본은 또렷하게
    const boat = proto.boat.clone(true), mats = new Map();
    const copy = (m) => { let c = mats.get(m); if (!c) mats.set(m, (c = m.clone())); return c; };
    boat.traverse((o) => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material); });
    boat.visible = true;
    parts = { boat, flag: boat.children[proto.boat.children.indexOf(proto.flag)] };
  }
  const boat = parts.boat;
  plazaApi.view.root.add(boat);
  return { boat, parts, trip: null, cargo: null, cargoId: null, rack: null, berth: null, docked: false, fade: 0, u: 0, alpha: 1, mats: null, lastP: null, acc: 0 };
}
function ensure() {
  if (dock || !plazaApi.view?.root) return dock;
  dock = mk(); dock.boat.name = 'bfPlazaBoat'; dock.away = null;
  place(dock, 0, 0);
  return dock;
}
// u = 길 위 자리(0 = 부두, 1 = 바다 끝)
// back = 귀항(길을 거꾸로 감) → 뱃머리도 가는 쪽(후진 X, 사용자 12/6). 닿으면 제자리에서 돌아 묶인 방향(남쪽)으로 — 부두 배는 부두, 돌아온 배는 옆 칸(berth)
function place(b, u, t, back = false, spin = -1) {
  const boat = b.boat, R = back ? ROUTE_HOME : ROUTE, at = b.berth || BF_BOAT;
  const p = R.getPointAt(u), d = R.getTangentAt(Math.min(0.999, Math.max(0.001, u)));
  let yaw = Math.atan2(-d.z, d.x) + (back ? Math.PI : 0);
  if (spin >= 0) { // 0 = 돌 자리에 닿음(가던 방향) → 1 = 묶인 방향. 먼저 돌고, 다 돌 무렵 옆으로 붙음
    const w = Math.min(1, spin * 1.4), ws = w * w * (3 - 2 * w), m = spin * spin * (3 - 2 * spin);
    const diff = Math.atan2(Math.sin(yaw - BF_BOAT.yaw), Math.cos(yaw - BF_BOAT.yaw));
    yaw = BF_BOAT.yaw + diff * (1 - ws);
    p.x += (at.x - p.x) * m * m; p.z += (at.z - p.z) * m * m;
  } else if (u <= 0.001 && !back) yaw = BF_BOAT.yaw;
  const h = seaH(p.x, p.z, t);
  boat.position.set(p.x, h - 0.05, p.z);
  boat.rotation.set(0, yaw, 0, 'YXZ');
  // 물결 따라 살짝 기울기 (항구의 작은 배와 같은 식)
  boat.rotation.z = (seaH(p.x + 1.5 * Math.cos(yaw), p.z - 1.5 * Math.sin(yaw), t) - seaH(p.x - 1.5 * Math.cos(yaw), p.z + 1.5 * Math.sin(yaw), t)) * 0.06;
  boat.rotation.x = (seaH(p.x - Math.sin(yaw), p.z - Math.cos(yaw), t) - seaH(p.x + Math.sin(yaw), p.z + Math.cos(yaw), t)) * 0.08;
  if (b.dip) { const q = t - b.dip; if (q > 1.6) b.dip = 0; else { const w = Math.sin(q * 7) * Math.exp(-q * 2.6); boat.position.y -= w * 0.1; boat.rotation.x += w * 0.035; } } // 🦶 누가 올라탐
  // 길 끝에서는 바다 속으로 가라앉듯 사라짐 (멀리 수평선 너머로 간 느낌)
  const k = u > 1 - FADE ? (1 - u) / FADE : 1;
  boat.visible = k > 0.02;
  boat.position.y -= (1 - k) * 2.5;
}
// 배 한 척 투명도 (새 배가 나타날 때 · 다 내린 배가 사라질 때) — 재질은 배마다 따로(arena-kit std)
function setAlpha(b, a) {
  if (b.alpha === a) return;
  b.alpha = a;
  if (!b.mats) { b.mats = new Map(); b.boat.traverse((o) => { for (const m of [].concat(o.material || [])) if (!b.mats.has(m)) b.mats.set(m, { op: m.opacity, tr: m.transparent }); }); }
  for (const [m, v] of b.mats) {
    m.opacity = v.op * a;
    const tr = a < 1 || v.tr;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
  }
}
// ⚡ 배에 타면(출항 전에) 미리: 새 배가 스르륵 나타날 때 쓰는 '반투명 배' 셰이더 — 출항 장면 한가운데서 처음 만들면 멈칫함
let warmed = false;
export function boatWarm() {
  if (warmed || !ensure()) return;
  warmed = true;
  const g = new THREE.Group(), seen = new Map();
  dock.boat.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && !seen.has(o.material)) { const m = o.material.clone(); m.transparent = true; seen.set(o.material, m); const c = o.clone(false); c.material = m; g.add(c); } });
  warmMats = [...seen.values()];
  world.warmObjects(g);
}
let warmMats = []; // 셰이더가 지워지지 않게 들고 있음
const easeIn = (x) => x * x * (3 - 2 * x) * 0.35 + x * x * 0.65; // 천천히 출발해 점점 빨리
// 잡은 물고기를 갑판 거치대에 세로로 세워 싣기 (귀항, 사용자 확정 12/7 — 선원들과 겹치지 않게)
async function load(b, id, cm = null) {
  if (id && b.cargoId === id && b.cargoCm === cm) return; // 하얀 화면 동안 미리 실어 둠 (boatPrep)
  b.cargoCm = cm;
  if (b.mats) { setAlpha(b, 1); b.mats = null; } // 물고기·거치대도 같이 투명해지게 다시 모음
  if (b.cargo) { b.boat.remove(b.cargo); b.cargo = null; }
  if (b.rack) b.rack.visible = false;
  b.cargoId = id;
  if (!id) return;
  const [{ makeBigFish, makeMountRack, mountFishPose }, { BIG_FISH, bfScoreOfCm }] = await Promise.all([import('./models.js'), import('./fish.js')]);
  if (b.cargoId !== id || b.gone) return;
  if (!b.rack) {
    b.rack = makeMountRack(BOAT.deck);
    b.rack.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
    b.boat.add(b.rack);
  }
  b.rack.visible = true;
  const act = Math.max(0, BIG_FISH.findIndex((x) => x.id === id));
  const vis = cm ? 1 + 0.15 * Math.max(-0.8, Math.min(1.6, (bfScoreOfCm(act, cm) - 50) / 50)) : 1;
  const f = makeBigFish(id);
  mountFishPose(f, id, BOAT.deck, vis);
  f.traverse((o) => { o.userData.noBake = true; if (o.isMesh) o.castShadow = true; });
  b.cargo = f; b.boat.add(f);
  if (b.mats) { const a = b.alpha; b.alpha = 1; b.mats = null; setAlpha(b, a); }
}
// ⚡ 귀항: 화면이 하얘지는 동안 물고기를 미리 실어 둠 (배가 보이고 나서 만들면 멈칫함)
export function boatPrep(key, id, cm = null) { const b = trips.get(key); if (b) load(b, id, cm); }
function freeBerth(b) {
  const used = new Set([...trips.values()].filter((x) => x !== b && x.berth && (x.docked || x.trip?.kind === 'home')).map((x) => x.berth));
  return BERTHS.find((x) => !used.has(x)) || BERTHS[0];
}
// key = 방 코드(팀) · kind 'out' = 출항, 'home' = 귀항 (fish = 실은 물고기 id 또는 null = 빈 배)
//  o.len = 걸리는 초(기본 TRIP) · o.u0 = 귀항을 길 어디서부터(1 = 바다 끝, 0.4 = 항구 앞바다쯤 — 탄 사람 화면은 짧게) · o.cm = 잡은 크기(cm)
//  o.quick = 늦게 들어온 사람 화면: 이미 바다에 있는 배(부두 배는 그대로)
function go(key, kind, fish = null, o = {}) {
  if (!ensure() || !key) return false;
  let b = trips.get(key);
  if (!b) { b = mk(); b.key = key; b.boat.name = 'bfTripBoat'; trips.set(key, b); }
  b.fade = 0; setAlpha(b, 1); b.docked = false;
  b.berth = kind === 'home' ? (b.berth || freeBerth(b)) : null;
  b.trip = { kind, t0: now(), len: o.len ?? TRIP[kind], u0: o.u0 ?? 1, quick: !!o.quick };
  if (kind === 'out' && !o.quick) { dock.away = key; dock.trip = null; dock.docked = false; } // 부두 배 자리에서 떠남 → 부두 배는 잠깐 숨김
  if (kind === 'out' && o.quick) b.trip.t0 -= b.trip.len; // 바로 바다 끝
  load(b, kind === 'home' ? fish : null, o.cm || null);
  // 🚢 뱃고동 (사용자 B안 12/7): 출항은 막 떠날 때 · 귀항은 들어오기 시작할 때 — 광장이 보일 때만, 탄 사람(o.near) 화면은 크게
  if (!o.quick && o.horn !== false && plazaApi.view.root.visible) setTimeout(() => playHorn(o.near ? 1 : 0.55), kind === 'out' ? 600 : 300);
  step(b, now());
  return true;
}
function drop(b) {
  b.gone = true;
  trips.delete(b.key);
  plazaApi.view?.root?.remove(b.boat);
  // 배 모양·그림은 부두 배와 같이 쓰니 그대로 두고, 재질과 실었던 물고기·거치대만 치움
  for (const x of [b.cargo, b.rack]) if (x) { x.traverse((o) => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { m.map?.dispose?.(); m.dispose?.(); } }); b.boat.remove(x); }
  b.boat.traverse((o) => { for (const m of [].concat(o.material || [])) m.dispose?.(); });
}
// 🌊 배 뒤 하얀 물길 (사용자 B안 12/7): 움직이는 동안 배 꼬리 양쪽에서 거품 원판이 생겨 퍼지며 사라짐 (V자) — 배 여러 척이 같은 거품 묶음을 나눠 씀
const WAKE_N = 160, WAKE_LIFE = 2.6, wake = [], wakeGeo = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
let wakeTex = null; // 가장자리가 부드러운 거품 (가운데 진하고 바깥으로 옅어짐)
function foamTex() {
  if (wakeTex) return wakeTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (wakeTex = new THREE.CanvasTexture(c));
}
let wakeI = 0, lastT = 0;
const tmpS = new THREE.Vector3();
function wakeFrame(t) {
  if (!wake.length) for (let i = 0; i < WAKE_N; i++) {
    const m = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, map: foamTex(), transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; m.renderOrder = 2; m.userData.noBake = true; m.userData.w = { t0: -99, vx: 0, vz: 0 };
    plazaApi.view.root.add(m); wake.push(m);
  }
  const dt = lastT ? Math.min(0.1, t - lastT) : 0; lastT = t;
  for (const b of [dock, ...trips.values()]) {
    const boat = b.boat, p = boat.position, sp = b.lastP && dt > 0 ? Math.hypot(p.x - b.lastP.x, p.z - b.lastP.z) / dt : 0;
    b.lastP = (b.lastP || new THREE.Vector3()).copy(p);
    if (sp > 0.6 && sp < 60 && boat.visible) {
      b.acc += dt;
      for (; b.acc > 0.05; b.acc -= 0.05) for (const side of [-1, 1]) {
        const m = wake[wakeI++ % WAKE_N], w = m.userData.w, yaw = boat.rotation.y;
        tmpS.set(-4.7, 0, side * 0.9).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).add(p); // 배 꼬리 (배 앞 = +x)
        const out = Math.min(1.2, sp * 0.12); // 빠를수록 V가 넓게
        w.t0 = t; w.x = tmpS.x; w.z = tmpS.z; w.vx = side * Math.sin(yaw) * out; w.vz = side * Math.cos(yaw) * out; w.k = 0.5 + Math.min(1, sp / 6) * 0.5;
      }
    } else b.acc = 0;
  }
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
// 배 한 척 한 프레임: 출항 = 바다 끝까지 · 귀항 = 바다 끝(u0)에서 점점 느려지며 → 제자리에서 돌아 묶임 · 묶임(docked) = 그 자리
function step(b, t) {
  const tr = b.trip;
  let u = 0;
  if (tr) {
    const x = Math.min(1, (t - tr.t0) / tr.len);
    u = tr.kind === 'out' ? easeIn(x) : easeIn(1 - x) * tr.u0;
    if (x >= 1 && tr.kind === 'out') { u = 1; tr.done = true; }
    if (x >= 1 && tr.kind === 'home') {
      const sp = (t - tr.t0 - tr.len) / (tr.spin || SPIN);
      if (sp >= 1) { b.trip = null; b.docked = true; } else { b.u = 0; place(b, 0, t, true, sp); return; }
    }
  }
  b.u = u;
  if (!b.trip && b.docked) place(b, 0, t, true, 1);
  else place(b, u, t, tr?.kind === 'home');
}
function frame() {
  if (!ensure()) return;
  const t = now();
  // 🚤 부두 배: 출항한 배가 멀어지면 새 배가 들어옴
  if (dock.away) {
    const tb = trips.get(dock.away);
    if (!tb || !tb.trip || tb.trip.done || (tb.trip.kind === 'out' && tb.u > ARRIVE.after)) {
      // 광장이 쉬던 동안(대어잡이 덮개) 놓쳤으면 새 배는 벌써 묶여 있음 — 돌아오는 내 배와 길이 겹치지 않게
      const missed = !tb?.trip || t - tb.trip.t0 > tb.trip.len + 2;
      dock.away = null; dock.docked = false;
      dock.trip = missed ? null : { kind: 'home', t0: t, len: ARRIVE.len, u0: ARRIVE.u0, spin: ARRIVE.spin, arrive: true };
    }
  }
  step(dock, t);
  if (dock.away) dock.boat.visible = false;
  setAlpha(dock, dock.trip?.arrive ? Math.min(1, (t - dock.trip.t0) / ARRIVE.fadeIn) : 1);
  after(dock, t);
  for (const b of [...trips.values()]) {
    step(b, t);
    if (b.fade) { const a = 1 - (t - b.fade) / FADE_OUT; if (a <= 0) { drop(b); continue; } setAlpha(b, a); }
    after(b, t);
  }
  wakeFrame(t);
}
function after(b, t) {
  b.parts.flag && (b.parts.flag.rotation.y = Math.sin(t * (b.trip && !b.trip.done ? 9 : 3)) * 0.25);
  b.cargo?.userData.anim?.(t);
}

registerAddon({ id: 'bigfish', order: 50, frame });

// 🪑 배 위 자리 s(0·1·2, 선장 = 1)의 광장 좌표·캐릭터 방향 — 대어잡이 화면과 같은 자리(world.js LANE_X, 바다 쪽 난간 앞)
//  key 없음 = 부두 배 · key = 그 팀의 배 (없으면 null)
const SEAT_X = [-2.6, 0, 2.6], SEAT_Z = 1.12, tv = new THREE.Vector3();
export function seatAt(s, key = null) {
  if (!ensure()) return null;
  const b = key ? trips.get(key) : dock;
  if (!b) return null;
  b.boat.updateMatrix();
  tv.set(SEAT_X[s] ?? 0, BOAT.deck - 0.05, SEAT_Z).applyMatrix4(b.boat.matrix);
  return { x: tv.x, y: tv.y, z: tv.z, yaw: b.boat.rotation.y + Math.PI, shown: b.boat.visible && !(key == null && dock.away) };
}
// 🦶 부두 배 갑판 위 한 점(배 기준 lx·lz) → 광장 좌표 (올라타는 동작, plazaCrew.js) · 갑판에 쿵 내려서면 배가 살짝 출렁
export function deckAt(lx, lz) {
  if (!ensure()) return null;
  dock.boat.updateMatrix();
  tv.set(lx, BOAT.deck - 0.05, lz).applyMatrix4(dock.boat.matrix);
  return { x: tv.x, y: tv.y, z: tv.z };
}
export const seatLocal = (s) => [SEAT_X[s] ?? 0, SEAT_Z];
export const boatDip = () => { if (dock) dock.dip = now(); };
// 그 팀 배의 지금 길 (없거나 묶였으면 null) · 배가 있나 · 옆 칸에 묶였나
export const boatTrip = (key) => trips.get(key)?.trip || null;
export const hasBoat = (key) => trips.has(key);
export const boatDocked = (key) => !!trips.get(key)?.docked;
export const boatOf = (key) => (key ? trips.get(key)?.boat : dock?.boat) || null;
export const berthOf = (key) => trips.get(key)?.berth || BERTHS[0];
export const tripKeys = () => [...trips.keys()];
// 부두 배가 묶여 있어 탈 수 있나 (새 배가 들어오는 중이면 false)
export const dockReady = () => !!ensure() && !dock.away && !dock.trip;
// 선원이 다 내린 배 치우기: 보이면 스르륵 사라짐 · 안 보이면(바다 끝) 바로
export function boatRemove(key) {
  const b = trips.get(key);
  if (!b || b.fade) return;
  if (!b.boat.visible) { drop(b); return; }
  b.fade = now();
}
export { go as boatGo, ROUTE as BOAT_ROUTE };
// 출항이 안 됐을 때: 그 팀 배를 바로 치우고 부두 배를 그대로 보임
export function boatReset(key) {
  const b = key && trips.get(key);
  if (b) drop(b);
  if (dock && dock.away === key) dock.away = null;
}

// 시험: ?bfboat=1 이면 오른쪽 아래에 단추 (누를 때마다 새 팀 배)
let dbgN = 0;
export const bfBoatDebug = { go, seatAt, ROUTE, BERTHS, trips, get dock() { return dock; }, get boat() { return dock?.boat; } };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bfboat') === '1') {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:300;display:flex;flex-direction:column;gap:6px;font:700 13px system-ui';
  for (const [t, k, f] of [['⛵ 출항', 'out', null], ['🏠 귀항 · 빈 배', 'home', null], ['🏠 귀항 · 🐟 참치', 'home', 'tuna'], ['🏠 귀항 · 🐡 개복치', 'home', 'sunfish'], ['🏠 귀항 · 🏓 핑퐁 고래', 'home', 'pingwhale'], ['🧹 돌아온 배 치우기', 'clear', null]]) {
    const b = document.createElement('button'); b.textContent = t;
    b.style.cssText = 'padding:8px 12px;border:0;border-radius:99px;background:#FF8A1F;color:#fff;cursor:pointer';
    b.onclick = (e) => { e.stopPropagation(); if (k === 'clear') { for (const key of tripKeys()) boatRemove(key); return; } go('DBG' + dbgN++, k, f); };
    box.appendChild(b);
  }
  if (document.body) document.body.appendChild(box); else addEventListener('DOMContentLoaded', () => document.body.appendChild(box));
}
