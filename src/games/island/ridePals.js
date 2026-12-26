// 👥 섬에서 친구 차에 타기 (docs/dev/plaza/redesign.md '섬 드라이브' 3단계) — 앉히기·내리기·자리 정하기는 겨울 마을 것 그대로(village/carRiders.js), 여기는 광장에 맞춰 이어 줌
//  알리는 것은 광장 상태 칸 'dv' = { c: 운전자 id, s: 자리 1~ } 하나 (늦게 온 사람도 저절로 앎). 타고 있는 동안 소식 0건: 저마다 자기 화면의 그 차에 앉힘
import { applyLook } from '../../items.js';
import { PLAZA } from '../../arena-plaza.js';
import { createRiders } from '../village/carRiders.js';
import { farGate } from '../village/farVillage.js';
import { WAY, nearRoad } from './roads.js';
import { myBody } from './rideOthers.js';

const plain = (t) => t.replace(/^[^\p{L}\p{N}]+/u, ''); // 조용한 모양: 앞의 그림 글자를 뺌
/* 그 자리에서 가장 가까운 설 수 있는 곳 (되도록 찻길 밖) */
export function standBy(x, z) {
  let p = null, best = 1e9; for (const r of [0, 0.5, 1, 1.6, 2.4]) for (let i = 0; i < (r ? 12 : 1); i++) {
    const a = (i / 12) * Math.PI * 2, q = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (PLAZA.nav.solid(...q)) continue;
    const n = nearRoad(...q), w = r + Math.max(0, n ? WAY.half(n.id) + 0.3 - n.d : 0) * 1.2; if (w < best) { best = w; p = q; }
  }
  return p;
}

/* o = { api(plazaApi), look(), others(rideOthers.js), host()(내가 모는 차 | null), tell()(내 상태를 다시 알림), onUI(u), onSeat(탔나, [x, z], 방향), say(글), fp()(1인칭 정도 0~1), hideMe() } */
export function createPals(o) {
  const V = o.api.view, my = () => o.api.myId?.(), P = () => o.api.people(), F = new Map(), known = new Map(), st = { x: 0, z: 0, yaw: 0, moving: false, path: [] }, me = myBody(); // F = 친구 차에 탄 남 id → { c, look, tag, out, … } · known = 마지막으로 들은 상태
  const free = (id) => { const f = F.get(id); if (!f) return; F.delete(id); o.others.giveBody(f.c); o.api.refresh?.(); };
  const R = createRiders({
    me, st, others: { get: (k) => { const id = k.slice(2); return F.get(id) || (P().has(id) ? { out: true } : undefined); } }, myId: my, name: (id) => P().get(id)?.nick || '친구', send: (m) => { if (m.k === 'rd' && m.c != null) o.tell(); }, say: (t) => o.say(plain(t)), nearest: standBy, onUI: o.onUI,
    host: (id) => { if (id === my()) return o.host(); const h = o.others.fleet.of(id)?.host(); if (h) { const k = o.fp(); h.fp = k > 0.5; h.deep = k > 0.9; h.night = farGate.night.value; } return h || null; }, hosts: () => o.others.ids(),
    onSeat: (on, yaw) => { me.group.visible = on; o.onSeat(on, [st.x, st.z], yaw); }, onOut() {}, full: (id) => o.others.fleet.of(id)?.full(), clear() {},
  });
  function meet(id, p) { // 남이 탔다는 소식 → 몸을 마련 (서 있던 자리에서 올라탐)
    const c = o.others.takeBody(), to = p.w?.to || [0, 0]; c.group.position.set(to[0], PLAZA.heightAt?.(...to) || 0, to[1]); c.group.scale.setScalar(1);
    const h = o.others.fleet.of(p.dv.c)?.host() || (p.dv.c === my() ? o.host() : null); c.group.visible = !!h && Math.hypot(h.x - to[0], h.z - to[1]) < 5; F.set(id, { c, look: '', tag: '', out: true }); dress(id, p);
  }
  function dress(id, p) { const f = F.get(id), look = JSON.stringify(p.look || {}); if (f.look !== look) { f.look = look; applyLook(f.c, p.look || {}); f.c.group.traverse((m) => { if (m.isMesh) m.castShadow = false; }); R.reseat(id); } const tag = JSON.stringify([p.nick, p.title, !!p.guest]); if (f.tag !== tag) { f.tag = tag; f.c.setTag(p.nick, false, p.title || '', !!p.guest); } }
  return {
    get on() { return R.on; }, get mine() { return R.mine; }, get driver() { return R.driver; }, near: () => R.near(), full: (id) => R.full(id), off: () => R.off(), quit: () => R.quit(), has: (id) => F.has(id), hint: () => R.hint(), get guests() { return R.guests(); },
    get state() { const L = R.on && R.debug.link.get(my()); return L && !L.come ? { c: L.c, s: L.s } : null; }, get here() { return R.here; },
    come(id, s) { applyLook(me, o.look()); me.setTag?.(null); me.group.visible = false; R.come(id, s); }, // 🌉 마을에서 친구 차로 같이 돌아옴: 자리를 잡아 두고 차를 기다림
    // 🌉 운전자가 다리로 감 → 나도 내리지 않고 같이 → { driver, seat, nick } | null · bodies(운전자) = 그 차와 탄 사람들
    bye() { const b = R.bye(); return b && { driver: b.driver, seat: b.seat, nick: P().get(b.driver)?.nick || '친구' }; },
    bodies: (id) => { const q = R.bodies(id); if (id === my()) return q; const c = o.others.fleet.of(id); return c ? [c.car.g, ...(c.driver ? [c.driver.group] : []), ...q] : []; },
    at(p) { [st.x, st.z] = p; }, // 걸어 다니는 내 자리
    sit(id) { const p = o.api.pos(); [st.x, st.z] = p; applyLook(me, o.look()); me.setTag?.(null); me.group.position.set(p[0], PLAZA.heightAt?.(...p) || 0, p[1]); me.group.scale.setScalar(1); me.group.visible = true; const ok = R.sit(id); if (!ok) me.group.visible = false; return ok; },
    /* 차들을 다 놓은 뒤 매 프레임 */
    tick(dt) {
      const ppl = P(), now = performance.now() / 1000;
      for (const [id, p] of ppl) { if (id === my()) continue; const d = !p.hid && p.dv?.c ? p.dv : null, k = d ? d.c + '|' + d.s : ''; if ((known.get(id) || '') === k) continue; known.set(id, k); if (d) { if (!F.has(id)) meet(id, p); R.onMsg(id, { c: d.c, s: d.s }); } else { R.onMsg(id, { c: 0 }); free(id); } }
      for (const id of [...known.keys()]) if (!ppl.has(id)) { known.delete(id); R.gone(id); free(id); }
      R.tick(dt); if (R.on) { me.group.visible = o.fp() < 0.72 && !o.hideMe(); me.tickOutfit?.(now, dt); } // 1인칭이면 내 몸·손은 숨김 (마을과 같음)
      for (const [id, f] of F) { const p = ppl.get(id); if (!p) continue; dress(id, p); if (!R.riding(id)) { if (f.sat) f.c.group.visible = false; continue; } f.sat = true; f.c.hands?.sway(now, 0, 0); f.c.tickOutfit?.(now, dt); }
    },
    clear() { R.quit(); R.joined(); known.clear(); for (const id of [...F.keys()]) free(id); }, // 광장이 안 보이는 동안
    debug: R.debug, st,
  };
}
