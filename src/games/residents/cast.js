// 🎭 주민들을 화면에 세우는 공통 부분 (docs/dev/residents.md 7-2·7-3) — 광장(plazaResidents.js)·겨울 마을(villageResidents.js)이 같이 씀. 내 화면에서만 그림(소식 0건)
//  자리는 서버 시각으로 정해서(routine.js) 모두에게 같음. 말을 걸거나 눈덩이에 맞으면 내 화면에서만 멈췄다가, 지금 있어야 할 자리로 걸어 돌아감
//  사람이 많으면 가까운 문으로 걸어 들어감 · 안 보이거나 멀면 쉼
import * as THREE from 'three';
import { srvClockReady, srvNow, syncServerClock } from '../../account.js';
import { audioBus, playUI } from '../../audio.js';
import { IS_MOBILE } from '../../ui/state.js';
import { talkBubble } from '../village/kid.js';
import { RES } from './data.js';
import { createResident } from './people.js';
import { FRIEND, callOf, chat, fill, greet, more, ready } from './friend.js';
import { createRoutine, crowd, stay } from './routine.js';
import { HI, OK, RAIN, WALL, WALL_P } from './says.js';
import { SONGS, createSinger, lyricAt } from './song.js';
import { hushVoice, moveVoice, speak } from './voice.js';

const { hypot, atan2, sin, cos, min, max, exp } = Math, Q = new URLSearchParams(location.search);
const FAR = 48, NEAR_TAG = 13, HEAR = 13, MEET = 1.8, WAIT = 6, SAY = 4.5, SLOW = 24; // 안 그리는 거리 · 이름표 · 혼잣말이 보이는 거리 · 멈춰서 나를 보는 거리 · 기다려 주는 초 · 말풍선 초 · 동작을 띄엄띄엄 하는 거리 (m)
export const ON = !IS_MOBILE && Q.get('res') !== '0'; // ?res=0 = 끄기(렉 비교용). 휴대폰은 나중에
export const SAYS = OK; // 혼잣말·수다·첫인사 (끄기 = says.js OK)
const wrap = (a) => atan2(sin(a), cos(a)), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(), dist = (p, r) => hypot(p[0] - r.x, p[1] - r.z);
function blob() { const m = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.26, depthWrite: false })); m.position.y = 0.03; return m; }

// o = { ids, plan(a, b) → 걸어갈 점들, stand(x, z) 설 수 있나, height(x, z), doors() → [[x, z]] 붐빌 때 들어가는 문, root() 세울 곳, gl() → { ren, camera, scene }, figs 눈싸움이 맞힐 사람 Map, full() 미리 만들지 말 만큼 붐비나, rain(), mute() 노래가 안 들릴 때 }
export function createCast(o) {
  // st: sched 하루대로 · free 내 화면에서만 딴 곳에 있음(돌아가는 중) · leave 들어가는 중 · gone 안에 있음
  const all = o.ids.map((id) => ({ id, name: RES[id].name, m: null, st: 'gone', x: 0, z: 0, yaw: 0, y: null, path: null, seek: 0, hold: 0, near: 0, say: 0, line: 0, size: 1, acc: 0, u: 0, fig: null }));
  const rt = createRoutine(o.ids, o.plan, o.stand, SAYS), dbg = { ms: 0, people: null }, made = []; // made = 점검용 [누구, 만든 ms]
  let last = 0, first = 0, out = 4, seen = false, bub = null, madeAt = 0, keep = o.ids, job = 0; const song = o.ids.includes('singer') ? createSinger(audioBus) : null, side = new THREE.Vector3();
  const msNow = () => srvNow() + dbg.ms, door = (x, z) => o.doors().reduce((a, b) => (hypot(a[0] - x, a[1] - z) < hypot(b[0] - x, b[1] - z) ? a : b));
  function make(r) { // 셰이더까지 준비된 뒤에 보임
    const t = performance.now(), m = createResident(r.id); m.root.visible = false; m.root.name = 'resident'; m.root.traverse((q) => { q.userData.noBake = true; q.castShadow = false; }); m.root.add(blob()); r.m = m;
    r.fig = { c: { group: m.root }, yaw: 0, npc: true, onHit: (p, dx, dz) => { r.hold = 1.6 + p * 1.6; r.face = atan2(-dx, -dz); r.say = 0; if (r.st === 'sched') r.st = 'free'; r.path = null; } };
    seat(r); made.push([r.id, Math.round(performance.now() - t)]);
  }
  function seat(r) { const { ren, camera, scene } = o.gl(), m = r.m; m.ready = false; o.root().add(m.root); const go = () => { m.ready = true; }; if (ren.compileAsync) ren.compileAsync(m.root, camera, scene).then(go, go); else go(); }
  function follow(r, v, dt) { // 길을 따라 걸음 → 다 왔나
    let left = v * dt; while (r.path?.length && left > 0) { const [x, z] = r.path[0], l = hypot(x - r.x, z - r.z); if (l > 0.02) r.to = atan2(x - r.x, z - r.z); if (l <= left) { r.x = x; r.z = z; left -= l; r.path.shift(); } else { r.x += ((x - r.x) / l) * left; r.z += ((z - r.z) / l) * left; left = 0; } } return !r.path?.length;
  }
  // 🗣️ 혼잣말·수다의 말소리: 9m 안에서만 작게 (나에게 하는 말은 크게 = tell·chat)
  const MURMUR = 9, murmur = (r, d, camera) => { side.set(r.x, r.y ?? 0, r.z); o.root().localToWorld(side).applyMatrix4(camera.matrixWorldInverse); return o.mute?.() ? [0, 0] : [0.5 * max(0, 1 - max(0, d - 2) / (MURMUR - 2)) ** 1.5, max(-0.7, min(0.7, side.x / max(4, d)))]; };
  const pace = (r) => max(RES[r.id].v * 1.5, 1.15); // 돌아가거나 들어갈 때 빠르기
  const at = (r, ms) => rt.at(r.id, ms, keep);
  function move(r, dt, p, want, ms) { // → 지금 동작 { move, u }
    const d = dist(p, r); r.u += dt;
    if (r.chat && d > 4.5) r.chat = null; // 멀어지면 대화 끝
    if (r.chat) { r.say = r.hold = 0; r.st = 'free'; r.path = null; r.to = atan2(p[0] - r.x, p[1] - r.z); return { move: r.u < r.chat.sec ? r.chat.move : 'idle', u: r.u }; } // 💬 AI 대화 중 (ai/chat.js)
    if (r.say > 0 || r.hold > 0) { r.say = max(0, r.say - dt); r.hold = max(0, r.hold - dt); r.to = r.say > 0 ? atan2(p[0] - r.x, p[1] - r.z) : r.face; if (r.st === 'sched') r.st = 'free'; r.path = null; return { move: r.say > 0 ? r.act || 'talk' : 'idle', u: r.u }; }
    if (!want && r.st !== 'leave') { r.st = 'leave'; r.path = o.plan([r.x, r.z], door(r.x, r.z)); r.u = 0; }
    if (r.st === 'leave' && !want && r.out && d > 12) { r.st = 'gone'; return { move: 'idle', u: 0 }; } // 안 보이면 바로 들어간 셈
    if (r.st === 'leave') { if (want) { r.st = 'free'; r.path = null; } else { if (follow(r, pace(r), dt)) { r.size -= dt * 3; if (r.size <= 0) r.st = 'gone'; } return { move: 'walk', u: r.u % 2.6 }; } }
    r.size = min(1, r.size + dt * 3); const q = at(r, ms);
    // 걷는 길에 내가 가까이 오면 잠깐 멈춰서 봄 (계속 서 있으면 가던 길을 감)
    if (d > MEET + 1.2) r.near = 0; else if (d < MEET && (q.move === 'walk' || r.st === 'free')) { r.near += dt; if (r.near < WAIT) { r.to = atan2(p[0] - r.x, p[1] - r.z); r.st = 'free'; r.path = null; return { move: 'idle', u: r.u }; } }
    if (r.st === 'free') { // 하루의 자리로 걸어 돌아감
      const gap = hypot(q.x - r.x, q.z - r.z), v = pace(r); if (gap > v * dt * 1.5 + 0.05) { if (!r.path?.length || (r.seek -= dt) < 0) { r.seek = gap > 6 ? 2.5 : 0.4; r.path = o.plan([r.x, r.z], [q.x, q.z]); } follow(r, v, dt); return { move: 'walk', u: r.u % 2.6 }; }
      r.st = 'sched'; r.path = null;
    }
    r.x = q.x; r.z = q.z; r.to = q.yaw; return q;
  }
  function snap(r, want, ms) { // 안 보이는 동안: 하루의 자리로 바로
    if (!want) { r.st = 'gone'; return; } const q = at(r, ms); Object.assign(r, { st: 'sched', x: q.x, z: q.z, yaw: q.yaw, to: q.yaw, y: null, path: null, size: 1, hold: 0, say: 0, near: 0 });
  }
  const hide = (r) => { if (r.m) r.m.root.visible = false; r.out = false; o.figs.delete(r.id); };
  // 🎸 공연하는 동안 노래 (song.js): 4m 안이 가장 크고 24m에서 안 들림. 머무는 곳마다 다른 곡, 시각으로 정해서 모두 같은 곳을 들음
  function sing(r, now, d, ms, camera) {
    r.lyric = ''; const on = d < 24 && !o.mute?.(), i = rt.slot(r.id, ms).k % SONGS.length; if (d < 34) song.prep(i);
    if (!on || r.st !== 'sched' || now.move !== 'a') { song.rest(); return; } r.lyric = lyricAt(i, now.u); const k = 1 - max(0, d - 4) / 20; side.set(r.x, r.y ?? 0, r.z); o.root().localToWorld(side).applyMatrix4(camera.matrixWorldInverse);
    song.play(i, now.u, 0.34 * k * k, max(-0.7, min(0.7, side.x / max(4, d))));
  }
  function off() { song?.rest(); for (const r of all) { hide(r); r.say = r.hold = 0; r.chat = null; r.back = true; } if (bub) bub.s.visible = false; hushVoice(o); hushVoice(rt); }
  function bubble() { if (!bub) bub = talkBubble(); const root = o.root(); if (bub.s.parent !== root) root.add(bub.s); return bub; }
  // 들어오는 로딩 창 뒤에서 한 명씩 미리 만듦(한 명 50~80ms — 놀다가 만들면 툭 끊김). 그동안은 장면이 쉬므로 따로 돌림. 붐비면 안 만들고 필요할 때만
  function prep() { clearTimeout(job); const r = all.find((q) => !q.m); if (!r || !o.root() || o.full()) return; madeAt = performance.now() / 1000; r.back = true; make(r); job = setTimeout(prep, 120); }
  // p = 내 자리 · n = 여기 있는 사람 수 · quiet = 혼잣말을 안 보일 때(낚시·놀이 중)
  function tick(p, n, quiet = false) {
    const t = performance.now() / 1000, dt = min(0.1, t - (last || t)); last = t;
    if (!first) { first = t; prep(); syncServerClock().catch(() => {}); } if (!srvClockReady() && t - first < 4) return; // 시각을 맞춘 뒤에 나옴(아니면 자리가 튐)
    const ms = msNow(), { camera } = o.gl(), root = o.root(); out = crowd(dbg.people ?? n, seen ? out : 4); seen = true; keep = stay(o.ids, out, ms);
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let talker = null, voice = null;
    for (const r of all) {
      const want = keep.includes(r.id), shown = r.m?.root.visible;
      // 안 보이던 사람은 바로 제자리로. 집에서 나오는 것도 내 눈앞만 아니면 그냥 걷고 있던 것처럼
      if (r.back || !r.m?.ready || (!shown && !r.out && (r.st !== 'free' || dist(p, r) > FAR))) { snap(r, want, ms); r.back = false; }
      if (r.st === 'gone') { if (!want) { hide(r); continue; } const q = at(r, ms); if (hypot(q.x - p[0], q.z - p[1]) < 14) { const D = door(q.x, q.z); Object.assign(r, { st: 'free', x: D[0], z: D[1], y: null, size: 0, path: null }); } else snap(r, want, ms); }
      const d = dist(p, r); if (!r.m) { if (r.st !== 'gone' && d < FAR + 6 && t - madeAt > 0.5) { madeAt = t; make(r); } continue; } // 0.5초에 한 명씩 만듦
      const now = move(r, dt, p, want, ms); if (song && r.id === 'singer') sing(r, now, d, ms, camera); if (r.st === 'gone' || d > FAR || !r.m.ready) { hide(r); continue; }
      const g = r.m.root; r.yaw += wrap((r.to ?? r.yaw) - r.yaw) * (1 - exp(-dt * 6)); r.fig.yaw = r.yaw; const y = o.height(r.x, r.z); r.y = r.y === null ? y : r.y + (y - r.y) * (1 - exp(-dt * 12));
      root.localToWorld(sp.center.set(r.x, r.y + 0.9, r.z)); sp.radius = 1.5; r.out = !fr.intersectsSphere(sp); g.visible = !r.out; if (r.out) { o.figs.delete(r.id); continue; } // 화면 밖: 자리만 계산
      g.position.set(r.x, r.y, r.z); g.rotation.set(0, r.yaw, 0); r.base ??= g.scale.x; g.scale.setScalar(max(0.01, r.base * r.size)); if (r.st !== 'leave' && r.size === 1) o.figs.set(r.id, r.fig); else o.figs.delete(r.id);
      r.acc += dt; if (d < SLOW || r.acc > 0.066) { r.m.tick(now.u, r.acc, now.move); r.acc = 0; } // 멀면 1초에 15번만
      const tag = d < NEAR_TAG; if (tag !== r.tag) { r.tag = tag; r.m.char.setTag(tag ? r.name : null, false, '주민'); }
      if (r.chat) talker = r; else if (r.say > 0) { if (!talker?.chat) talker = r; } else if (SAYS && !quiet && d < HEAR && r.st === 'sched' && (!voice || d < voice.d)) { const s = r.lyric || rt.says(r.id, ms, keep, o.rain?.()); /* 노래 중이면 가사 */ if (s) voice = { r, s, d }; }
    }
    // 말풍선은 하나: 나에게 하는 말이 먼저, 아니면 가장 가까운 사람의 혼잣말·수다
    const w = talker || voice?.r; if (!w) { if (bub) bub.s.visible = false; hushVoice(o); hushVoice(rt); return; } const B = bubble(); if (!talker) { const key = w.id + voice.s; if (B.key !== key || !B.s.visible) { B.key = key; B.s.visible = true; B.set(voice.s); const [far, sd] = murmur(w, voice.d, camera); if (w.lyric) hushVoice(rt); else speak(rt, w.id, voice.s, { far, side: sd }); } else if (!w.lyric) moveVoice(rt, ...murmur(w, voice.d, camera)); }
    B.s.position.set(w.x, w.y + w.m.h + 0.62, w.z); B.fit(camera, dt);
  }
  // 나에게 하는 말 한 줄: 내 화면에서만 멈춰서 나를 봄
  function tell(r, text, act = 'talk') { const B = bubble(); for (const q of all) if (q !== r) q.say = 0; r.act = act; r.say = SAY; r.hold = 0; r.u = 0; r.near = 0; B.key = ''; B.s.visible = true; text = fill(text, callOf(r.id)); B.set(text); speak(o, r.id, text); }
  return {
    all, rt, dbg, made, song, figs: o.figs, prep, tick, off, people: () => all.filter((r) => r.m?.root.visible && r.size === 1), walkers: () => all.filter((r) => r.st !== 'gone' && keep.includes(r.id)),
    // 💬 AI 대화: 끝낼 때까지 내 화면에서만 멈춰서 나를 봄 (ai/chat.js) → { r, say(글, 몸짓, 초), end(), on }. 없거나 안 보이면 null
    chat(id) {
      const r = all.find((q) => q.id === id); if (!r?.m?.root.visible) return null; for (const q of all) { q.say = 0; q.chat = null; }
      const C = (r.chat = { move: 'idle', sec: 0 }), B = bubble(); r.hi = true; r.u = 0; r.near = 0; r.st = 'free';
      return { r, get on() { return r.chat === C; }, say(text, move = 'talk', sec = 4.2, mood = '') { if (r.chat !== C) return; r.u = 0; C.move = move; C.sec = sec; B.key = ''; B.s.visible = true; text = fill(text, callOf(id)); B.set(text); speak(o, id, text, { mood }); }, end() { if (r.chat === C) { r.chat = null; hushVoice(o); } } };
    },
    // 첫인사 (나를 알아보는 주민은 friend.js)
    hello(id) { const h = new Date(msNow()).getHours(); return (o.rain?.() && RAIN[id]?.[0]) || HI[id][h >= 5 && h < 11 ? 0 : h >= 11 && h < 18 ? 1 : 2]; },
    tell(id, text, act) { const r = all.find((q) => q.id === id); if (r?.m?.root.visible) tell(r, text, act); },
    // 💛 하루 한 번: 가까이 온 나를 먼저 알아보고 손을 흔듦 (friend.js). p = 내 자리
    welcome(p) { if (!SAYS || !ready() || all.some((r) => r.chat || r.say > 0)) return; /* 한 사람씩 */ for (const r of all) { if (!FRIEND[r.id] || !r.m?.root.visible || r.size < 1 || r.chat || r.say > 0 || r.hold > 0 || r.st === 'leave' || dist(p, r) > 5.5) continue; const s = greet(r.id, msNow(), o.rain?.()); if (s) { r.hi = true; tell(r, s, 'wave'); return; } } },
    // 정해진 말을 차례로 (첫마디 = 때에 맞는 인사). AI 대화가 안 되는 주민·손님·한도를 넘었을 때
    talk(id) {
      const r = all.find((q) => q.id === id); if (!r?.m) return; const L = RES[id].lines, F = FRIEND[id], yo = SAYS && F && greet(id, msNow(), o.rain?.()), hi = F ? SAYS && !yo && more(id, msNow()) : SAYS && !r.hi && this.hello(id), wall = SAYS && !hi && !yo && Math.random() < WALL_P && WALL[id];
      r.hi = true; tell(r, yo || hi || wall || (F ? chat(id, L) : L[r.line++ % L.length]), yo ? 'wave' : 'talk'); playUI('click');
    },
    // 장면이 바뀜: 새 곳에 다시 세움 / 떠남: 몸은 남겨 두고 뺌(다시 만들지 않게)
    enter() { for (const r of all) if (r.m) seat(r); off(); first = 0; seen = false; }, leave() { clearTimeout(job); off(); for (const r of all) r.m?.root.removeFromParent(); bub?.s.removeFromParent(); },
    get out() { return out; }, get at() { return msNow(); },
  };
}
