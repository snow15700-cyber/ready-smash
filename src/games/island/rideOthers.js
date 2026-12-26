// 🚗 섬을 달리는 남의 차 (docs/dev/plaza/redesign.md '섬 드라이브' 2단계, 첫 소식이 올 때 불러옴. 붙이는 곳 = plazaRide.js)
//  겨울 마을과 같은 방법: 키가 바뀔 때만 온 소식(village/carLink.js)으로 내 화면에서 똑같이 굴림 · 차 그리기 = village/otherCars.js
//  광장 소식 'iv' { a: 'cr' 달리는 차 · 'cs' 세워 둔 차(빈 것 = 치움) · 'hn' 빵빵 · 'cj' 점프 · 'ch' 사람이 치임 · 'q' 차 소식 다시 보내 줘요 }
import { ISLAND_SHOW as G } from '../../campusLayout.js';
import { PLAZA } from '../../arena-plaza.js';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { world } from '../../ui/state.js';
import { plazaApi } from '../../ui/plazaAddons.js';
import { playCarHorn, playCarJump } from '../../audio.js';
import { farBridgeAt, farGate } from '../village/farVillage.js';
import { cleanCar, cleanStand } from '../village/carLink.js';
import { createClock } from '../village/skateLink.js';
import { createFleet, hornVol } from '../village/otherCars.js';
import { HIT, cleanHit } from '../village/carBump.js';
import { PARK_K as K } from '../village/carMesh.js';
import { GATE, ISLE_WAY, toGate } from './rideWay.js';

const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, fwd = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];
const TAG = 32, WAIT = 1800; // 이름표가 보이는 거리 m · 내렸다는데 차 소식이 없으면 이만큼(ms) 뒤에 치움
// 차가 딛는 높이: 마을 다리 · 전시대 위 · 찻길 · 땅 (내 차도 같이 씀)
export const floor = (x, z) => x < GATE[0] ? farBridgeAt(x)[1] : (PLAZA.heightAt?.(x, z) || 0) - 0.04 + (x > G.x - 3 && Math.abs(z - G.z) < 1.1 ? (G.h - 0.04) * ss((G.x + G.r + 0.4 - x) / 0.5) : 0);
export const LINK_WAY = { ...ISLE_WAY, floor };
let me = null; // 차에 앉히는 내 캐릭터 (한 번 만들어 계속 씀 — 운전석 drive.js·친구 차 ridePals.js, 광장 캐릭터는 숨김)
export function myBody() { if (!me) { me = makeCharacter('#e0333c'); me.setTag?.(null); me.group.visible = false; plazaApi.view.root.add(me.group); } return me; }

/* o = { root(광장 그룹), me() → [x, z] 듣는 자리, onChange() 운전하는 사람이 바뀜, onHit(운전자, { id, yaw, p }, 소리 크기) } */
export function createRideOthers(o) {
  const fleet = createFleet(o.root, world.renderer, LINK_WAY), D = new Map(), pool = [], clocks = new Map(), last = new Map(); // D = 운전 중인 사람 id → { c(캐릭터), key, near, off(내렸다고 들은 때) }
  const clockOf = (id) => { let c = clocks.get(id); if (!c) clocks.set(id, c = createClock()); return c; };
  const often = (key, ms) => { const n = performance.now(); if (n - (last.get(key) ?? -1e9) < ms) return true; last.set(key, n); return false; };
  const loud = (x, z) => { const m = o.me(); return hornVol(Math.hypot(x - m[0], z - m[1])); };
  function dress(e, p) { // 옷·이름표 (바뀌었을 때만)
    const look = JSON.stringify(p.look || {}); if (e.look !== look) { e.look = look; applyLook(e.c, p.look || {}); e.c.group.traverse((m) => { if (m.isMesh) m.castShadow = false; }); fleet.of(p.id)?.reseat(); }
    const tag = e.near ? JSON.stringify([p.nick, p.title, !!p.guest]) : ''; if (e.tag !== tag) { e.tag = tag; e.c.setTag(tag ? p.nick : null, false, p.title || '', !!p.guest); }
  }
  const giveBody = (c) => { c.setTag(null); c.setOpacity(1, 1); c.body.visible = true; c.group.visible = false; c.group.scale.setScalar(1); pool.push(c); }, takeBody = () => { const c = pool.pop() || makeCharacter('#e0333c'); if (!c.group.parent) o.root.add(c.group); c.group.visible = false; return c; }; // 남의 캐릭터를 돌려 씀 (운전자·탄 친구)
  function free(id) { const e = D.get(id); if (!e) return; D.delete(id); giveBody(e.c); o.onChange(); }
  function drive(p, b, age) {
    let e = D.get(p.id); const fresh = !e;
    if (fresh) { const c = takeBody(); e = { c, look: '', tag: '', near: false, off: 0 }; D.set(p.id, e); dress(e, p); }
    e.off = 0; fleet.drive(p.id, e.c, b, age, false); if (fresh) o.onChange();
  }
  const leave = (id) => { fleet.off(id); free(id); };
  return {
    has: (id) => D.has(id), get size() { return D.size; }, ids: () => [...D.keys()], fleet, takeBody, giveBody,
    onMsg(m, p) {
      const id = p.id, now = performance.now();
      if (m.a === 'cr') { const b = cleanCar(m, LINK_WAY), age = b && clockOf(id)(m.t, now); if (b && age != null) drive(p, b, age); }
      else if (m.a === 'cs') { const s = cleanStand(m, LINK_WAY); if (s || D.has(id) || fleet.standing(id)) { fleet.stand(id, s); free(id); } }
      else if (m.a === 'hn') { const R = fleet.of(id); if (R?.b && !often('hn' + id, 450)) { const v = loud(R.b.x, R.b.z); if (v > 0.02) playCarHorn(v); } }
      else if (m.a === 'cj') { const R = fleet.of(id); if (R?.b && !often('cj' + id, 900) && R.jump(m.d === 1 ? 1 : -1)) { const v = loud(R.b.x, R.b.z); if (v > 0.02) playCarJump(v); } }
      else if (m.a === 'ch') { const h = cleanHit(m), R = h && h.id !== id && fleet.of(id); if (R?.b && !often('ch' + h.id, HIT.rest)) o.onHit(p, h, [R.b.x, R.b.z], loud(R.b.x, R.b.z)); }
    },
    /* 매 프레임. people = 광장 사람들 Map(id → 사람, dv = 운전 중) */
    tick(dt, people) {
      const now = performance.now(), t = now / 1000, m = o.me(), k = farGate.night.value;
      for (const [id, e] of [...D]) {
        const p = people.get(id); if (!p || p.hid) { fleet.drop(id); free(id); continue; }
        if (p.dv === 1) { e.seen = true; e.off = 0; } else if (e.seen && now - (e.off ||= now) > WAIT) { leave(id); continue; }
        const R = fleet.of(id); if (!R) { free(id); continue; }
        const [x, z] = R.tick(dt, t, now), d = Math.hypot(x - m[0], z - m[1]); e.near = d < TAG; dress(e, p); e.c.hands?.sway(t, 0, 0); e.c.group.visible = R.sit(dt) && d < 90; e.c.tickOutfit?.(t, dt);
      }
      for (const [id] of [...fleet.still()]) if (!people.has(id) || people.get(id).hid) fleet.drop(id);
      fleet.tick(dt, t, { x: m[0], z: m[1] }, k > 0.75 ? 'night' : k > 0.3 ? 'dusk' : 'day');
    },
    cars: () => [...D.keys()].map((id) => { const R = fleet.of(id), q = R?.solid(); return q && !(R.b.cap != null) ? { id, q, push: R.push } : null; }).filter(Boolean), // 💥 직접 모는 차끼리만 부딪힘 (알아서 도는 차는 통과, 마을과 같음)
    at: (id) => { const h = fleet.of(id)?.host(); return h && { x: h.x, y: h.y, z: h.z }; }, // 그 사람 차 자리
    gate: () => [...D.keys()].some((id) => { const R = fleet.of(id); if (!R?.b || R.b.cap != null) return false; const h = R.host(), f = fwd(h.yaw); if (h.x < GATE[0] + 2.5 && h.x > -90) return true; /* 다리 위(가거나 돌아오거나) */ return toGate(h.x + f[0] * 1.3, h.z + f[1] * 1.3, h.yaw) && (!h.busy || h.x < -54); }), // 🚧 다리로 가는 차가 있나
    /* 보기용 차가 피할 것: 달리는 차(move) · 세워 둔 차 */
    blocks() {
      const L = [], add = (R, move) => { if (!R?.b) return; const h = R.host(), f = fwd(h.yaw), s = h.v < 0 ? -1 : 1; if (h.alpha > 0.3) L.push({ x: h.x, z: h.z, half: h.half, nose: Math.max(R.car.front, R.car.back) * K, v: Math.abs(h.v), dx: f[0] * s, dz: f[1] * s, move }); };
      for (const id of D.keys()) add(fleet.of(id), true); for (const [, R] of fleet.still()) add(R, false); return L;
    },
    clear() { for (const id of [...D.keys()]) { fleet.drop(id); free(id); } for (const [id] of [...fleet.still()]) fleet.drop(id); clocks.clear(); }, // 광장이 안 보이는 동안
  };
}
