// 🚗 친구 태우기 (docs/dev/village.md 26-13): 멈춰 있는 친구 차에 올라타 옆자리·뒷자리에 앉아 감
//  보내는 것은 '누구 차 몇 번 자리 / 내림'뿐. 앉은 자리는 모두 자기 화면의 그 차에서 계산 → 타고 있는 동안 소식 0건
//  내릴지는 본인 화면이 정함. 운전자가 내리거나 나가면(차가 없어지면) 저절로 · 탄 사람에게서 걷기·스케이트·운전 소식이 오면 = 이미 내린 것
//  메시지 'rd': { c: 운전자 id, s: 자리 1~ } 탐 · { c: 0 } 내림 · { o: 1 집 앞 | 2 주차장 | 3 광장으로 } 운전자가 모두 내려 줌 (3 = 내리지 않고 같이 광장으로) · 새로 온 사람에게 { l: [[탄 사람, 운전자, 자리], …] }
import { createSeat } from './carSeat.js';
import { PARK_K } from './carMesh.js';
import { CAR } from './driveStep.js';
import { cleanRide, freeSeat, settleSeat } from './carLink.js';
import { createEngine, playUI } from '../../audio.js';

export const REACH = 2.9, STILL = 0.15; // 탈 수 있는 거리 m (차 가운데에서) · 멈춘 것으로 보는 빠르기 m/s
const HOP = 0.32, FADE = 0.45, WAIT = 6; // 올라타는 초 · 스르륵 초 · 차가 아직 안 보이는 사람을 기다리는 초
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

/* o = { me(내 캐릭터), st, others: Map('v:'+id → f), myId(), name(id), send(m), nearest(x, z), say(글), onUI(u|null), onSeat(탔나, 방향),
        host(id) → 그 사람이 모는 차 { car, x, z, y, yaw, pitch, lean, v, gas, alpha, half, show, own, fp } | null, hosts() → 차를 모는 남의 id들, clear(id)(걷기·운전을 멈춤), onOut(why, 운전자), full(id)(그 차를 다리에서도 또렷하게) } */
export function createRiders(o) {
  const link = new Map(), body = new Map(); // 탄 사람 id → { c, s, on, wait } · → { S, who, car, hop, op, at }
  const my = () => o.myId(), fOf = (id) => o.others.get('v:' + id), has = (id) => id === my() || !!fOf(id)?.out, whoOf = (id) => (id === my() ? o.me : fOf(id)?.c);
  let want = false, uiKey = '', eng = null, mine = null;
  const ui = () => { const L = link.get(my()), u = L ? { pal: o.name(L.c), want } : null, k = JSON.stringify(u); if (k !== uiKey) { uiKey = k; o.onUI(u); } };

  function attach(id, h, L) {
    const c = whoOf(id), me = id === my(), seen = me || c.group.visible, S = createSeat(c), b = { S, who: c, car: h.car, op: me || seen ? 1 : 0, at: null, s: L.s, hop: seen ? { t: 0, p: c.group.position.clone(), k: c.group.scale.x } : null };
    if (!me) o.clear(id); S.on(h.car, L.s); body.set(id, b); return b;
  }
  function detach(id) { // 의자에서 일어나 차 옆에 섬
    const b = body.get(id); if (!b) return; body.delete(id);
    const G = b.who.group, h = { t: 0, p: G.position.clone(), k: G.scale.x, op: b.op }, q = b.at; b.who.body.visible = true; b.S.off(q?.yaw || 0); b.S.dispose(); if (!q) return;
    const [sx, , sz] = b.S.foot, side = (sx > 0.1 ? 1 : -1) * (q.half + 0.5), back = sz * PARK_K, sn = Math.sin(q.yaw), cs = Math.cos(q.yaw), p = o.nearest(q.x + cs * side + sn * back, q.z - sn * side + cs * back) || [q.x, q.z];
    if (id === my()) { [o.st.x, o.st.z] = p; o.st.yaw = q.yaw; } else { const f = fOf(id); if (f) { f.x = f.tx = p[0]; f.z = f.tz = p[1]; f.ox = f.oz = 0; f.yaw = f.ty = q.yaw; f.y = null; f.hop = h; } }
  }
  function drop(id, tell = true) { // 내림
    const L = link.get(id); if (!L) return; link.delete(id); detach(id);
    if (id === my()) { mine = null; want = false; eng?.stop(); eng = null; if (tell) o.send({ k: 'rd', c: 0 }); o.onSeat(false, o.st.yaw); ui(); }
    else if (L.c === my() && L.on && !L.hush) o.say(`🚗 ${o.name(id)}님이 내렸어요`);
  }
  function hold(c, s) { link.set(my(), { c, s }); o.send({ k: 'rd', c, s }); }
  function sit(c) {
    if (link.has(my())) return false;
    const h = o.host(c), s = h && Math.abs(h.v) < 0.3 ? freeSeat(link, c, h.car.seats) : 0; if (!s) return false;
    hold(c, s); playUI('clunk'); eng = createEngine(); want = false; o.onSeat(true, h.yaw); ui(); return true;
  }

  function put(id, dt) {
    const L = link.get(id), me = id === my();
    if (me && (L.come || L.bye) && !o.host(L.c)) return; // 🌫️ 광장에서 같이 왔는데 운전자가 아직 · 같이 광장으로 가는 중 (화면은 막·안개, 그만둘 때는 plazaHome.js가 정함)
    if (!has(id) || !has(L.c)) { if (me) o.say(`🚗 ${o.name(L.c)}님이 나갔어요`); drop(id); return; }
    const h = o.host(L.c);
    if (!h || L.s > h.car.seats) { if (me && L.on) o.say(`🚗 ${o.name(L.c)}님이 운전을 마쳤어요`); if (L.on || me || (L.wait = (L.wait || 0) + dt) > WAIT) drop(id); return; }
    if (me) {
      const s = settleSeat(link, id, h.car.seats); if (s === 0) { o.say('🚗 자리가 꽉 찼어요'); drop(id); return; } if (s) { hold(L.c, s); detach(id); put(id, dt); return; }
      o.full(L.c); if (h.alpha > 0.9) L.seen = true;
      if (!L.bye && ((want && Math.abs(h.v) < STILL) || (L.seen && h.alpha < 0.5))) { drop(id); playUI('click'); return; } // 멈추면 내림 · 차가 사라지는 중(차고·다리)이면 바로
      if (L.come) { L.come = false; eng ||= createEngine(); o.onSeat(true, h.yaw); }
    }
    let b = body.get(id); if (b && (b.car !== h.car || b.s !== L.s || b.who !== whoOf(id))) { detach(id); b = null; }
    if (!L.on) { L.on = true; if (L.c === my()) { o.say(`🚗 ${o.name(id)}님이 탔어요`); playUI('clunk'); } }
    b ||= attach(id, h, L); const G = b.who.group; b.at = { x: h.x, z: h.z, yaw: h.yaw, half: h.half };
    b.S.place(h.pitch, h.yaw, h.lean, me ? h.fp : null, me ? { show: !!h.deep, speed: (Math.abs(h.v) * 3.6) / 60, night: h.night || 0 } : null);
    if (b.hop) { const t = b.hop; t.t += dt / HOP; if (t.t >= 1) b.hop = null; else { const k = ss(t.t); G.position.lerpVectors(t.p, G.position, k); G.position.y += 0.3 * Math.sin(k * Math.PI); G.scale.setScalar(t.k + (G.scale.x - t.k) * k); } }
    if (me) { mine = { yaw: h.yaw, y: h.y, v: h.v, roll: h.car.roll, eye: b.S.eye }; o.st.x = h.x; o.st.z = h.z; o.st.yaw = h.yaw; o.st.moving = false; o.st.path = []; eng?.set(Math.min(1, Math.abs(h.v) / CAR.max), h.gas ? 0.8 : 0); return; }
    const f = fOf(id), was = b.op; b.op += Math.min(dt / FADE, Math.max(-dt / FADE, h.alpha - b.op)); if (was !== b.op) { const a = Math.round(b.op * 8) / 8; b.who.setOpacity(a, a); }
    f.fresh = f.away = false; f.x = f.tx = h.x; f.z = f.tz = h.z; f.yaw = f.ty = h.yaw; f.y = h.y; f.ox = f.oz = 0; G.visible = b.op > 0.05 && Math.hypot(h.x - o.st.x, h.z - o.st.z) < 90; b.who.body.visible = h.show;
  }
  return {
    tick(dt) { if (!link.size) return; for (const id of [...link.keys()]) if (id !== my() && link.has(id)) put(id, dt); if (link.has(my())) put(my(), dt); ui(); }, // 차들을 다 놓은 뒤 · 나는 맨 나중(유리 투명도)
    get on() { return link.has(my()); }, get mine() { return link.has(my()) ? mine : null; }, get driver() { return link.get(my())?.c || null; },
    has: (id) => link.has(id), riding: (id) => body.has(id), guests: () => [...link].filter(([, L]) => L.c === my()).map(([i]) => i),
    // 옆에 멈춰 있는 친구 차 → 운전자 id | null · 꽉 찼나
    near() {
      if (link.has(my())) return null; let best = null, bd = REACH;
      for (const id of o.hosts()) { const h = o.host(id); if (!h || h.busy || h.alpha < 0.9 || Math.abs(h.v) > 0.3) continue; const d = Math.hypot(h.x - o.st.x, h.z - o.st.z); if (d < bd) { bd = d; best = id; } }
      return best;
    },
    full: (id) => { const h = o.host(id); return !h || !freeSeat(link, id, h.car.seats); },
    sit,
    // 🌫️ 광장에서 친구와 같이 옴: 자리를 잡아 두고 운전자를 기다림 → here = 앉았고 차가 달리기 시작했나
    come(c, s) { if (link.has(my())) return; link.set(my(), { c, s, come: true }); o.send({ k: 'rd', c, s }); ui(); },
    get here() { const L = link.get(my()), h = L && !L.come && o.host(L.c); return !!(h && mine && (Math.abs(h.v) > 0.5 || h.z < 98)); },
    get waiting() { return !!link.get(my())?.come; },
    quit() { if (link.has(my())) drop(my()); }, // 기다리기 그만둠
    // 운전자가 다리로 나감 → 나도 같이 (내리지 않음) → { car, seat } | null
    bye() { const L = link.get(my()), h = L && o.host(L.c); if (!h) return null; L.bye = true; want = false; ui(); return { car: h.car.id, lk: h.car.lk, seat: L.s, driver: L.c }; },
    mates(c) { return [...link].filter(([i, L]) => L.c === c && i !== my()).map(([i, L]) => ({ id: i, s: L.s })); }, // 그 차에 탄 나 말고 다른 친구들
    bodies(c) { return [...body].filter(([i]) => link.get(i)?.c === c).map(([, b]) => b.who.group); },
    off() { if (!link.has(my()) || link.get(my()).bye || link.get(my()).come) return; if (mine && Math.abs(mine.v) >= STILL) { want = !want; o.say(want ? '🚪 차가 멈추면 내려요' : '🚗 계속 타고 가요'); ui(); } else { drop(my()); playUI('click'); } }, // 달리는 중이면 멈출 때 · 다시 누르면 취소
    hint() { o.say(`🚗 ${o.name(link.get(my()).c)}님이 운전해요`); },
    out(why) { const g = this.guests(); if (!g.length) return g; if (why === 3) { for (const i of g) link.get(i).hush = true; o.send({ k: 'rd', o: 3 }); return g; } for (const i of g) { link.get(i).on = false; drop(i); } o.send({ k: 'rd', o: why }); return g; }, // 운전자: 모두 내려 줌
    onMsg(id, raw) {
      const m = cleanRide(raw); if (!m) return;
      if (m.l) { for (const [a, c, s] of m.l) if (a !== my() && !link.has(a)) link.set(a, { c, s }); }
      else if (m.o === 3) { if (link.get(my())?.c === id) o.onOut(3, id); }
      else if (m.o) { for (const [i, L] of [...link]) if (L.c === id) { drop(i); if (i === my()) o.onOut(m.o, id); } }
      else if (m.c === 0) drop(id);
      else if (m.c !== id) { const L = link.get(id); if (L?.c === m.c) L.s = m.s; else { drop(id); link.set(id, { c: m.c, s: m.s }); } }
    },
    moved(id) { drop(id); }, // 스스로 움직인다는 소식 = 내렸음
    gone(id) { const b = body.get(id), op = b?.op; drop(id); if (op < 1) b.who.setOpacity(1, 1); }, // 마을에서 나감
    reseat(id) { const b = body.get(id); if (b) b.S.on(b.car, b.s); }, // 옷을 바꿔 입음
    again() { const L = link.get(my()); if (L) o.send({ k: 'rd', c: L.c, s: L.s }); },
    welcome() { const l = [...link].filter(([a, L]) => has(a) && has(L.c)).slice(0, 60).map(([a, L]) => [a, L.c, L.s]); if (l.length) o.send({ k: 'rd', l }); },
    joined() { for (const id of [...link.keys()]) drop(id, false); },
    leave() { for (const id of [...link.keys()]) drop(id, id === my()); },
    dispose() { for (const id of [...link.keys()]) drop(id, false); }, debug: { link, body },
  };
}
