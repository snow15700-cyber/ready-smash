// 👀 남이 '쉿, 낚시 금지'를 하는 모습 (docs/dev/stealth-fishing.md 2장 '다른 사람·손님'): 살금살금 · 물가에서 낚시 · 든 짐 · 차에 치여 나뒹굴기. 상자는 boxes.js
//  보내는 것 = 광장 상태 칸 'sk' { a: 0 그냥 · 1 낚싯대를 듦 · 2 감는 중, c: 1 회 접시 | [물고기 이름…], d: [치인 자리 x, z, 몇 번째] } — 바뀔 때만(0.5초에 한 번까지). 경비·밤·시간은 안 보냄
//  나머지(찌·대 휘기·걸음·날아가기)는 받는 쪽이 같은 코드로 그림. 보기만 다름
import * as THREE from 'three';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { world } from '../../ui/state.js';
import { freeFig, keepFig } from '../../motion/figSay.js';
import { hidePaddle, showPaddle } from '../fishing/world.js';
import { gripCargo, makeCargo, makeTackle, tumble } from './cargo.js';
import { dispose } from './look.js';
import { makeMover, myPose } from './moves.js';
import { showUp } from './night.js';
import { CAR, FISH, REEL } from './rules.js';

/* ── 보내기 ── */
const GAP = 500; let mine = null, key = '', sentT = -9e9;
export function shareAct(v) { // 매 장면 불러도 됨
  const k = v ? JSON.stringify(v) : ''; if (k === key) return; const t = performance.now(), now = !v || !key || !!v.d !== !!mine?.d; if (!now && t - sentT < GAP) return;
  key = k; mine = v; sentT = t; plazaApi.sendInfo?.();
}

/* ── 받기 ── */
const fin = Number.isFinite, NEAR = 32, MAX = 5; // 이보다 멀면(m) 새로 안 만듦
function clean(v) {
  if (!v || typeof v !== 'object') return null; const o = { a: v.a === 1 || v.a === 2 ? v.a : 0 };
  if (v.c === 1) o.c = 1; else if (Array.isArray(v.c)) { const L = v.c.slice(0, MAX).filter((k) => typeof k === 'string' && Object.hasOwn(FISH, k)); if (L.length) o.c = L; }
  if (Array.isArray(v.d) && v.d.length === 3 && v.d.every(fin)) o.d = v.d; return o;
}
const on = new Map(), since = { throw: 9, catch: 9, end: 9 }, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v3 = new THREE.Vector3(); // 사람 id → 그 사람에게 붙인 것
function carry(o, c) { // 든 짐 바꾸기 (c = 없음 · 1 · 물고기들)
  const k = c ? JSON.stringify(c) : ''; if (k === o.ck) return; o.ck = k; if (o.cargo) { gripCargo(o.f.c, o.cargo, false); o.cargo.userData.fill?.([]); dispose(o.cargo); o.cargo = null; }
  if (!c) return; o.n = c === 1 ? 0 : c.length; o.cargo = makeCargo(c === 1 ? 'dish' : 'fish'); o.cargo.traverse((q) => { q.castShadow = false; }); if (c !== 1) o.cargo.userData.fill(c); gripCargo(o.f.c, o.cargo, true);
}
function off(id) {
  const o = on.get(id); if (!o) return; on.delete(id); const { f } = o; carry(o, null); o.rod?.free(); o.mv.free(); f.c.group.rotation.x = 0; freeFig(f); showPaddle(f.c);
}
const settled = (f, t) => { if (f.skKey !== f.key) { f.skKey = f.key; f.skT = t; } return !f.hold && t - f.skT > 0.5; }; // 옷 조각 합치기(charBake.js)가 끝났나
let shine = false, shineT = 0; // 🌙 내가 작전 중(밤)이면 다른 플레이어를 살짝 밝게
function shineFrame(t, V) {
  const me = plazaApi.myId(), bodies = () => [...V.figs].filter(([id]) => id !== me).map(([, f]) => f.c.group);
  if (V.lock) { if (t > shineT) { shine = true; shineT = t + 0.4; showUp([...V.figs].filter(([id, f]) => id !== me && settled(f, t)).map(([, f]) => f.c.group)); } } else if (shine) { shine = false; shineT = 0; showUp(null, bodies()); }
}
function frame() {
  const t = performance.now() / 1000, V = plazaApi.view, people = plazaApi.people(); if (!V) return; shineFrame(t, V);
  for (const [id, o] of on) if (!people.get(id)?.sk || V.figs.get(id) !== o.f || o.f.key !== o.key) off(id);
  for (const [id, p] of people) {
    const s = p.sk; if (!s || id === plazaApi.myId()) continue; const f = V.figs.get(id); if (!f?.disp) continue; let o = on.get(id);
    if (!o) { // 옷 조각 합치기(charBake)가 끝난 뒤에 붙임
      if (!settled(f, t) || !f.seen || V.root.localToWorld(v3.set(f.disp[0], 1, f.disp[1])).distanceTo(world.camera.position) > NEAR) continue;
      keepFig(f); o = { f, key: f.key, mv: makeMover(f.c), rod: null, cargo: null, ck: '', n: 0, reel: 0, down: null, dn: 0, at: [...f.disp], goT: -9, t }; on.set(id, o);
    }
    const c = f.c, g = c.group, dt = Math.min(0.05, t - o.t); o.t = t; const d = f.disp, step = Math.hypot(d[0] - o.at[0], d[1] - o.at[1]); if (step > 0.002 && !o.down) o.goT = t; o.at = [d[0], d[1]];
    if (s.d && s.d[2] !== o.dn) { o.dn = s.d[2]; f.off = null; const to = [...(f.w?.to || d)]; if (Math.hypot(to[0] - s.d[0], to[1] - s.d[1]) < 9) o.down = { t: 0, from: [s.d[0], s.d[1]], to }; } // 치인 자리가 엉뚱하게 멀면 안 믿음
    hidePaddle(c); const boxed = !!p.sb, rod = !!s.a && !boxed && !o.down; carry(o, boxed || rod || o.down ? null : s.c);
    if (rod && !o.rod) o.rod = makeTackle(c, V.root); const T = o.rod; if (T && rod !== T.on) { T.show(rod, d); o.reel = 0; }
    if (o.down) { o.down.t += dt; if (o.down.t >= CAR.down) { o.down = null; g.rotation.x = 0; } else tumble(g, o.down); }
    if (rod) { const pull = s.a === 2 ? 1 : 0; o.reel = Math.max(0, Math.min(0.95, o.reel + (pull ? dt / REEL.sec : -dt * REEL.slip))); g.rotation.y = T.yaw; T.tick(t, o.reel, pull, d); }
    if (boxed || !f.seen) continue; const go = t - o.goT < 0.15;
    if (o.cargo) { o.cargo.parent.getWorldQuaternion(q1).invert(); o.cargo.userData.tick?.(t, f.phase || 0, go, q1.multiply(g.getWorldQuaternion(q2))); }
    o.mv.to(myPose({ go, run: go && (f.w?.v ?? 1) > 0.9, ph: f.phase || 0, reel: rod && s.a === 2 ? 1 : 0, big: 0, crate: !!o.cargo?.userData.crate, mark: false, tired: o.n, end: '', fly: o.down && o.down.t < 0.7, since }, t), dt);
  }
}
registerAddon({ id: 'stealthact', key: 'sk', order: 80.5, state: () => mine, clean, frame });
export const othersDebug = { on };
