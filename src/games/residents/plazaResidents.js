// 🏘️ 광장 주민 넷: 마이크 박·공도사·명탐정 허당·오배송 (docs/dev/residents.md 7-2). 내 화면에서만 그림(소식 0건) — 자리는 서버 시각으로 정해서(routine.js) 모두에게 같음
//  말을 걸거나 눈덩이에 맞으면 내 화면에서만 멈췄다가, 지금 있어야 할 자리로 걸어 돌아감 · 사람이 많으면 가까운 가게로 걸어 들어감 · 안 보이거나 멀면 쉼
import * as THREE from 'three';
import { srvClockReady, srvNow, syncServerClock } from '../../account.js';
import { PLAZA } from '../../arena-plaza.js';
import { playUI } from '../../audio.js';
import { addon, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { entrySplash } from '../../ui/entrySplash.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { snowNpcs } from '../../xmas/snowball.js';
import { BAKERY_FRONT } from '../props/clockBakery.js';
import { inGame } from '../stealth/plazaStealth.js';
import { talkBubble } from '../village/kid.js';
import { RES } from './data.js';
import { createResident } from './people.js';
import { PLAZA_IDS, createRoutine, crowd, stay } from './routine.js';

const { hypot, atan2, sin, cos, min, max, exp } = Math;
const FAR = 48, NEAR_TAG = 13, MEET = 1.8, WAIT = 6, SAY = 4.5, SLOW = 24; // 안 그리는 거리 · 이름표 · 멈춰서 나를 보는 거리 · 기다려 주는 초 · 말풍선 초 · 동작을 띄엄띄엄 하는 거리 (m)
const ON = !IS_MOBILE && new URLSearchParams(location.search).get('res') !== '0'; // ?res=0 = 끄기(렉 비교용). 휴대폰은 나중에
const wrap = (a) => atan2(sin(a), cos(a)), plan = (a, b) => PLAZA.nav.plan(a, b), rt = createRoutine(plan), dbg = { ms: 0, people: null };
// 사람이 많을 때 들어가는 가게 문
const DOORS = [...PLAZA.shops.map((s) => s.door), BAKERY_FRONT, ...PLAZA.spots.filter((s) => s.id === 'museum').map((s) => s.door)];
// st: sched 하루대로 · free 내 화면에서만 딴 곳에 있음(돌아가는 중) · leave 들어가는 중 · gone 안에 있음
const all = ON ? PLAZA_IDS.map((id) => ({ id, name: RES[id].name, m: null, st: 'gone', x: 0, z: 0, yaw: 0, y: null, path: null, seek: 0, hold: 0, near: 0, say: 0, line: 0, size: 1, acc: 0, u: 0, fig: null })) : [];
let last = 0, first = 0, out = 4, seen = false, bub = null, madeAt = 0; const made = []; // made = 점검용 [누구, 로딩 창 뒤였나]

function blob() { const m = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.26, depthWrite: false })); m.position.y = 0.03; return m; }
function make(r) { // 셰이더까지 준비된 뒤에 보임
  const m = createResident(r.id); m.ready = false; m.root.visible = false; m.root.name = 'resident'; m.root.traverse((o) => { o.userData.noBake = true; o.castShadow = false; }); m.root.add(blob()); r.m = m;
  r.fig = { c: { group: m.root }, yaw: 0, npc: true, onHit: (p, dx, dz) => { r.hold = 1.6 + p * 1.6; r.face = atan2(-dx, -dz); r.say = 0; if (r.st === 'sched') r.st = 'free'; r.path = null; } };
  plazaApi.view.root.add(m.root); const go = () => { m.ready = true; }; if (world.renderer.compileAsync) world.renderer.compileAsync(m.root, world.camera, world.scene).then(go, go); else go();
}
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere();
const dist = (p, r) => hypot(p[0] - r.x, p[1] - r.z), msNow = () => srvNow() + dbg.ms;
function follow(r, v, dt) { // 길을 따라 걸음 → 다 왔나
  let left = v * dt; while (r.path?.length && left > 0) { const [x, z] = r.path[0], l = hypot(x - r.x, z - r.z); if (l > 0.02) r.to = atan2(x - r.x, z - r.z); if (l <= left) { r.x = x; r.z = z; left -= l; r.path.shift(); } else { r.x += ((x - r.x) / l) * left; r.z += ((z - r.z) / l) * left; left = 0; } } return !r.path?.length;
}
const pace = (r) => max(RES[r.id].v * 1.5, 1.15); // 돌아가거나 들어갈 때 빠르기
function move(r, dt, p, want, ms) { // → 지금 동작 { move, u }
  const d = dist(p, r), s = r.st === 'leave' || r.st === 'gone' ? null : rt.at(r.id, ms); r.u += dt;
  if (r.say > 0 || r.hold > 0) { r.say = max(0, r.say - dt); r.hold = max(0, r.hold - dt); r.to = r.say > 0 ? atan2(p[0] - r.x, p[1] - r.z) : r.face; if (r.st === 'sched') r.st = 'free'; r.path = null; return { move: r.say > 0 ? 'talk' : 'idle', u: r.u }; }
  if (!want && r.st !== 'leave') { const D = DOORS.reduce((a, b) => (hypot(a[0] - r.x, a[1] - r.z) < hypot(b[0] - r.x, b[1] - r.z) ? a : b)); r.st = 'leave'; r.path = plan([r.x, r.z], D); r.u = 0; }
  if (r.st === 'leave' && !want && r.out && d > 12) { r.st = 'gone'; return { move: 'idle', u: 0 }; } // 안 보이면 바로 들어간 셈
  if (r.st === 'leave') { if (want) { r.st = 'free'; r.path = null; } else { if (follow(r, pace(r), dt)) { r.size -= dt * 3; if (r.size <= 0) r.st = 'gone'; } return { move: 'walk', u: r.u % 2.6 }; } }
  r.size = min(1, r.size + dt * 3); const q = s || rt.at(r.id, ms);
  // 걷는 길에 내가 가까이 오면 잠깐 멈춰서 봄 (계속 서 있으면 가던 길을 감)
  if (d > MEET + 1.2) r.near = 0; else if (d < MEET && (q.move === 'walk' || r.st === 'free')) { r.near += dt; if (r.near < WAIT) { r.to = atan2(p[0] - r.x, p[1] - r.z); r.st = 'free'; r.path = null; return { move: 'idle', u: r.u }; } }
  if (r.st === 'free') { // 하루의 자리로 걸어 돌아감
    const gap = hypot(q.x - r.x, q.z - r.z), v = pace(r); if (gap > v * dt * 1.5 + 0.05) { if (!r.path?.length || (r.seek -= dt) < 0) { r.seek = gap > 6 ? 2.5 : 0.4; r.path = plan([r.x, r.z], [q.x, q.z]); } follow(r, v, dt); return { move: 'walk', u: r.u % 2.6 }; }
    r.st = 'sched'; r.path = null;
  }
  r.x = q.x; r.z = q.z; r.to = q.yaw; return q;
}
function snap(r, want, ms) { // 안 보이는 동안: 하루의 자리로 바로
  if (!want) { r.st = 'gone'; return; } const q = rt.at(r.id, ms); Object.assign(r, { st: 'sched', x: q.x, z: q.z, yaw: q.yaw, to: q.yaw, y: null, path: null, size: 1, hold: 0, say: 0, near: 0 });
}
const hide = (r) => { if (r.m) r.m.root.visible = false; r.out = false; snowNpcs.delete(r.id); };
function off() { for (const r of all) { hide(r); r.say = r.hold = 0; r.back = true; } if (bub) bub.s.visible = false; }

// 들어오는 로딩 창 뒤에서 한 명씩 미리 만듦(한 명 50~80ms — 놀다가 만들면 툭 끊김). 그동안은 장면이 쉬므로 따로 돌림. 붐비면 안 만들고 필요할 때만
function prep() { const r = all.find((q) => !q.m), V = plazaApi.view; if (!r || !V?.root || V.figs.size >= 6) return; madeAt = performance.now() / 1000; r.back = true; made.push([r.id, entrySplash.active]); make(r); setTimeout(prep, 120); }
function frame(_, me) {
  const view = plazaApi.view; if (!view?.root || !me) return; const t = performance.now() / 1000, dt = min(0.1, t - (last || t)); last = t;
  if (!first) { first = t; prep(); syncServerClock().catch(() => {}); } if (!srvClockReady() && t - first < 4) return; // 시각을 맞춘 뒤에 나옴(아니면 자리가 튐)
  if (inGame() || plazaApi.inBubble?.()) { off(); return; } // 잠입 작전 · 경기장 거품 안
  const p = addon('iride')?.at?.() || me, ms = msNow(), n = dbg.people ?? view.figs.size; out = crowd(n, seen ? out : 4); seen = true; const keep = stay(out, ms);
  fr.setFromProjectionMatrix(pm.multiplyMatrices(world.camera.projectionMatrix, world.camera.matrixWorldInverse)); let talker = null;
  for (const r of all) {
    const want = keep.includes(r.id), shown = r.m?.root.visible;
    // 안 보이던 사람은 바로 제자리로. 집에서 나오는 것도 내 눈앞만 아니면 그냥 걷고 있던 것처럼
    if (r.back || !r.m?.ready || (!shown && !r.out && (r.st !== 'free' || dist(p, r) > FAR))) { snap(r, want, ms); r.back = false; }
    if (r.st === 'gone') { if (!want) { hide(r); continue; } const q = rt.at(r.id, ms); if (hypot(q.x - p[0], q.z - p[1]) < 14) { const D = DOORS.reduce((a, b) => (hypot(a[0] - q.x, a[1] - q.z) < hypot(b[0] - q.x, b[1] - q.z) ? a : b)); Object.assign(r, { st: 'free', x: D[0], z: D[1], y: null, size: 0, path: null }); } else snap(r, want, ms); }
    const d = dist(p, r); if (!r.m) { if (r.st !== 'gone' && d < FAR + 6 && t - madeAt > 0.5) { madeAt = t; make(r); } continue; } // 0.5초에 한 명씩 만듦
    const now = move(r, dt, p, want, ms); if (r.st === 'gone' || d > FAR || !r.m.ready) { hide(r); continue; }
    const g = r.m.root; r.yaw += wrap((r.to ?? r.yaw) - r.yaw) * (1 - exp(-dt * 6)); r.fig.yaw = r.yaw; const y = PLAZA.heightAt(r.x, r.z); r.y = r.y === null ? y : r.y + (y - r.y) * (1 - exp(-dt * 12));
    view.root.localToWorld(sp.center.set(r.x, r.y + 0.9, r.z)); sp.radius = 1.5; r.out = !fr.intersectsSphere(sp); g.visible = !r.out; if (r.out) { snowNpcs.delete(r.id); continue; } // 화면 밖: 자리만 계산
    g.position.set(r.x, r.y, r.z); g.rotation.set(0, r.yaw, 0); r.base ??= g.scale.x; g.scale.setScalar(max(0.01, r.base * r.size)); if (r.st !== 'leave' && r.size === 1) snowNpcs.set(r.id, r.fig); else snowNpcs.delete(r.id);
    r.acc += dt; if (d < SLOW || r.acc > 0.066) { r.m.tick(now.u, r.acc, now.move); r.acc = 0; } // 멀면 1초에 15번만
    const tag = d < NEAR_TAG; if (tag !== r.tag) { r.tag = tag; r.m.char.setTag(tag ? r.name : null, false, '주민'); } if (r.say > 0) talker = r;
  }
  if (bub) { if (talker) { bub.s.position.set(talker.x, talker.y + talker.m.h + 0.62, talker.z); bub.fit(world.camera, dt); } else bub.s.visible = false; }
}
function talk(r) { // 지금은 정해진 말(data.js lines)을 차례로. 3단계에서 AI로 바뀜
  if (!bub) bub = talkBubble(); const root = plazaApi.view.root; if (bub.s.parent !== root) root.add(bub.s); for (const q of all) if (q !== r) q.say = 0;
  const L = RES[r.id].lines; r.say = SAY; r.hold = 0; r.u = 0; r.near = 0; bub.s.visible = true; bub.set(L[r.line++ % L.length]); playUI('click');
}
if (ON) registerAddon({ id: 'residents', order: 52, frame, hidden: off, // 눈싸움(53)보다 먼저: 자리를 잡은 뒤 맞은 동작이 더해짐
  things: () => (inGame() ? [] : all.filter((r) => r.m?.root.visible && r.size === 1).map((r) => ({ id: `res-${r.id}`, r: 2.1, txt: `${r.name}에게 말 걸기`, d: (p) => dist(p, r) + 0.3, go: () => talk(r) }))) });
export const residentsDebug = { all, made, snow: snowNpcs, frame, rt, dbg, talk: (id) => talk(all.find((r) => r.id === id)), get out() { return out; }, get at() { return msNow(); } };
