// 🕺 같이 춤추기 (docs/dev/iceclub.md 6장): 스케이트장에 멈춰 서서 시작 → 펭귄과 같은 노래·같은 박자·같은 춤 (clubDance.js). 움직이면 저절로 그만둠
// 보내는 것은 '추기 시작 / 그만' 1건씩뿐. 동작은 서버 시계로 저마다 계산 → 모두에게 같게 보임
import { onIce } from './skate.js';
import { danceAt, moveAt } from './clubDance.js';

const STILL = 0.6, WAIT = 0.35, GAP = 400; // 이보다 느리면(m/초) 멈춰 선 것 · 그렇게 지난 초 · 켜고 끄기 사이 ms
const S = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// 사람 몸에 춤 입히기. 앞 = −z, 왼손(빈손) = −x, 탁구채 손 = +x. k = 0(평소) ~ 1(춤). 매 프레임 평소 자세를 잡은 뒤에 부름
function wear(c, p, k, m, blades) {
  const b = c.body, h = c.hands, L = (a, q) => a + (q - a) * k;
  b.position.x = p.x * 1.3 * k; b.position.y += p.y * 1.15 * k; b.scale.set(1 + p.sq * 0.35 * k, 1 - p.sq * 0.8 * k, 1 + p.sq * 0.35 * k);
  b.rotation.y = p.yaw * k; b.rotation.x = L(-0.08, -p.pitch * 0.6); b.rotation.z = L(0, p.roll * 0.9);
  for (const o of [c.faceAt, c.hatAt, c.accAt]) if (o) o.rotation.set(-p.hx * 0.5 * k, p.hy * 0.5 * k, p.hz * 0.6 * k);
  if (blades) { blades.position.set(b.position.x * 0.4, p.y * 1.15 * k, 0); blades.rotation.y = p.yaw * k; } // 뛰고 돌 때 스케이트 날도 같이
  if (!h || h.own) return; // 팔 있는 옷(곰·펭귄…)은 몸만
  const at = (s, a) => [s * (0.2 + Math.sin(a) * 0.3), 0.88 - Math.cos(a) * 0.3, -0.16 - 0.06 * Math.sin(a)];
  if (!h.holding && !h.busy) { const [x, y, z] = at(-1, Math.max(0.5, p.wl)), o = h.off.position; o.set(L(o.x, x), L(o.y, y), L(o.z, z)); }
  if (m.arm && !h.paddleHeld) { // 탁구채 쥔 손: 들수록 채가 위를 봄
    const a = c.arm, up = Math.max(0, Math.min(1, (p.wr - 0.6) / 1.4)), [x, y, z] = at(1, Math.max(0.5, p.wr)), e = m.arm;
    a.rotation.set(L(e.r.x, e.r.x + up * 1.15), e.r.y, L(e.r.z, e.r.z - p.roll * 0.4)); const q = m.v.copy(h.paddle.position).applyEuler(a.rotation);
    a.position.set(L(e.p.x, x - q.x), L(e.p.y, y - q.y), L(e.p.z, z - q.z));
  }
}
function bare(c, m, blades) { // 평소로
  const b = c.body; b.position.x = 0; b.rotation.y = 0; b.scale.set(1, 1, 1); for (const o of [c.faceAt, c.hatAt, c.accAt]) o?.rotation.set(0, 0, 0);
  if (blades) { blades.position.set(0, 0, 0); blades.rotation.y = 0; } if (m.arm) { c.arm.position.copy(m.arm.p); c.arm.rotation.copy(m.arm.r); m.arm = null; }
}

// o = { st, sk, others, myId(), at() → { song, beat }, busy() → 기차·썰매·차에 있나, send(m), onUI({ can, on, n }) }
export function createParty(o) {
  const who = new Set(), body = new Map(); // 추는 사람 id · 캐릭터(id) → { k, arm, v, drop }
  let still = 0, flip = -1e9, key = '';
  const my = () => o.myId(), me = () => who.has(my()), speed = () => Math.hypot(...o.sk.v), other = (id) => o.others.get('v:' + id);
  const tell = () => o.send({ k: 'dc', d: me() ? 1 : 0 });
  const can = () => o.sk.on && !o.busy() && onIce(o.st.x, o.st.z);
  function stop() { if (!who.delete(my())) return; flip = performance.now(); tell(); }
  function start() { if (me() || !can() || speed() > STILL * 2 || performance.now() - flip < GAP) return false; o.sk.v = [0, 0]; o.st.path = []; who.add(my()); flip = performance.now(); tell(); return true; }
  const ok = (id) => typeof id === 'string' && id.length <= 64;
  return {
    get on() { return me(); }, get n() { return who.size; }, who,
    start, stop, toggle: () => (me() ? (stop(), false) : start()),
    // 매 프레임 한 번 (몸을 그리기 전)
    tick(dt) {
      if (me() && (!can() || speed() > STILL || o.st.path.length || o.sk.push)) stop();
      for (const id of who) if (id !== my()) { const f = other(id); if (!f || !f.out) { who.delete(id); continue; } if (f.fresh) continue; f.off = (f.sk && Math.hypot(...f.sk.v) > STILL) || f.walk || !onIce(f.x, f.z) ? (f.off || 0) + dt : 0; if (f.off > 0.6) who.delete(id); } // 그만둔 소식을 못 받았어도 움직이면 뺌
      still = can() && speed() < STILL ? still + dt : 0;
      const u = { can: still > WAIT, on: me(), n: who.size }, q = `${u.can}|${u.on}|${u.n}`; if (q !== key) { key = q; o.onUI(u); }
    },
    // 한 사람 몸 (평소 자세·손까지 잡은 뒤). free = 감정표현 중이 아님
    body(id, c, blades, free, dt) {
      const on = who.has(id) && free; let m = body.get(id); if (!on && !m) return;
      if (m && m.c !== c) { body.delete(id); m = null; if (!on) return; }
      if (!m) body.set(id, m = { c, k: 0, arm: { p: c.arm.position.clone(), r: c.arm.rotation.clone() }, v: c.arm.position.clone(), drop: 0 });
      m.k = Math.max(0, Math.min(1, m.k + (on ? dt / 0.35 : -dt / 0.22))); if (!m.k || (!free && who.has(id))) { bare(c, m, blades); body.delete(id); return; }
      const { song, beat } = o.at(), L = [...who].sort(), i = Math.max(0, L.indexOf(id)); wear(c, danceAt(song, beat, i, i / Math.max(1, L.length)), S(m.k), m, blades); // 파도타기는 추는 사람끼리 차례로
      const [mv, a] = moveAt(song, beat); if (mv === 'jump' && m.drop !== a) { m.drop = a; if (c.hands?.own) c.cheerT = (c.cheerT || 0) + 1; } // 팔 있는 옷은 터질 때 '짠!'
    },
    onMsg(id, m) {
      if (m.d === 1) who.add(id); else if (m.d === 0) who.delete(id);
      else if (Array.isArray(m.l)) for (const q of m.l.slice(0, 40)) if (ok(q) && q !== my() && other(q)) who.add(q);
      const f = other(id); if (f) f.off = 0;
    },
    moved(id) { who.delete(id); }, // 걷기·운전 소식이 옴 = 이미 그만둠
    again() { if (me()) tell(); },
    joined() { const on = me(); who.clear(); if (on) who.add(my()); }, // 마을에 새로 붙음
    welcome() { if (who.size) o.send({ k: 'dc', l: [...who].slice(0, 40) }); },
    leave() { stop(); const m = body.get(my()); if (m) { bare(m.c, m, null); body.delete(my()); } key = ''; o.onUI({ can: false, on: false, n: 0 }); },
  };
}
