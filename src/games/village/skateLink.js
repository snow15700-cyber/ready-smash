// ⛸️ 스케이트를 서로 부드럽게 보이기 (docs/dev/village.md 23장 2단계) — 화면(three) 없음
//  자리를 계속 보내지 않음: '자리·속도·미는 쪽(또는 갈 길)·때'를 미는 쪽이 바뀔 때만 보내고, 받는 쪽도 같은 규칙(skateStep)으로 굴림.
//  보내는 쪽은 '남의 화면 속 나'(그림자 몸)를 같이 굴려 보다가 진짜 나와 어긋나면 그때 다시 보냄 → 가만히 미끄러지는 동안 0건
//  메시지 'sk' { x, z(cm), v:[cm/s], d(미는 각 ×100 | 없음), p(갈 길 cm | 없음), y(보는 각 ×100), s(눈에 맞아 느린 시간 1/100초 | 없음), t(보낸 사람 시계 ms) }
import { SKATE, onIce, skateStep, skateSteer } from './skate.js';

const GAP = 250, ERR = 0.35, REST = 0.08, TURN = 0.12, REFRESH = 5000, LOST = 9000, FAR = 26000; // 가장 짧은 간격 ms · 어긋남 m(움직일 때·섰을 때) · 미는 쪽 바뀜(라디안) · 계속 밀 때 다시 알림 · 소식 끊김 · 자리 끝 cm
const MAX_V = SKATE.boostMax * 100 + 50, WAY = 60, MAX_AGE = 600; // WAY = 가장 빨리 온 소식도 이만큼(ms)은 걸렸다고 봄
const cm = (v) => Math.round(v * 100), adiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const angOf = (d) => (d ? Math.atan2(-d[0], -d[1]) : null);

// 몸 b = { x, z, v, dir, path, yaw, boost } 를 sec초 굴림 → true = 얼음 밖으로 나감
export function rollBody(b, sec, ok) {
  for (let left = Math.min(sec, 1.5); left > 1e-4;) {
    const dt = Math.min(1 / 60, left); left -= dt;
    const s = b.path.length ? skateSteer(b.path, b.x, b.z) : { dir: b.dir, want: null };
    b.push = !!s.dir;
    const r = skateStep(b, b.x, b.z, s.dir, s.want, dt, ok);
    b.x = r.x; b.z = r.z;
    if (s.dir) b.yaw = angOf(s.dir); else if (Math.hypot(...b.v) > 0.3) b.yaw = angOf(b.v);
    if (r.out) { b.dir = s.dir; return true; }
  }
  return false;
}
export const packSkate = (b) => ({ x: cm(b.x), z: cm(b.z), v: b.v.map(cm), y: cm(b.yaw), ...(b.slow > 0 ? { s: cm(b.slow) } : {}), ...(b.path.length ? { p: b.path.slice(0, 40).map((q) => q.map(cm)) } : b.dir ? { d: cm(angOf(b.dir)) } : {}) });
// 받은 것 → 몸 | null (남이 보낸 숫자는 끝을 정해서)
export function cleanSkate(m) {
  const int = (n, max) => Number.isInteger(n) && Math.abs(n) <= max;
  if (!m || !int(m.x, FAR) || !int(m.z, FAR) || !onIce(m.x / 100, m.z / 100) || !int(m.y, 100000) || !Array.isArray(m.v) || m.v.length !== 2 || !m.v.every((n) => int(n, MAX_V))) return null;
  if (m.d != null && !int(m.d, 1000)) return null;
  if (m.p != null && !(Array.isArray(m.p) && m.p.length <= 40 && m.p.every((q) => Array.isArray(q) && q.length === 2 && q.every((n) => int(n, FAR))))) return null;
  if (m.s != null && !(int(m.s, 500) && m.s >= 0)) return null;
  const a = (m.d ?? 0) / 100;
  return { x: m.x / 100, z: m.z / 100, v: m.v.map((n) => n / 100), yaw: m.y / 100, dir: m.d != null ? [-Math.sin(a), -Math.cos(a)] : null, path: (m.p || []).map((q) => q.map((n) => n / 100)), slow: (m.s || 0) / 100, push: false };
}
// 소식이 얼마나 늦게 왔나(ms): PC 시계가 서로 달라 '가장 빨리 온 소식'과 견줌 · 나보다 먼저 보낸 것이 나중에 오면 null (🏒 퍽도 같이 씀)
export function createClock() {
  let min = Infinity, at = 0; const last = {}; // 순서는 종류(kind)마다 따로
  return (t, now, kind = '') => {
    const lastT = last[kind] ?? -Infinity;
    if (!Number.isFinite(t)) return WAY;
    if (t < lastT && lastT - t < 5000) return null;
    last[kind] = t; min = Math.min(min + Math.max(0, now - at) * 0.001, now - t); at = now;
    return Math.min(MAX_AGE, now - t - min + WAY);
  };
}
// 받은 몸이 소식 없이 너무 오래 밀고 있으면 손을 뗀 것으로
export const lostPush = (b, now) => { if (b.dir && now - b.heard > LOST) b.dir = null; };

// 보내는 쪽. q = { at(ms, 이 자리의 때), x, z, v, dir, path, pathId, yaw, kick(힘주기 센 수) } · n = 보는 사람 수
export function createSkateSender(send) {
  let b = null, at = 0, sentT = -1e9, pathId = -1, kick = 0, ang = null;
  return {
    reset() { b = null; },
    tick(q, n, ok) {
      if (b) { rollBody(b, (q.at - at) / 1000, ok); at = q.at; }
      const path = q.path.length > 0, a = path ? null : angOf(q.dir), wait = q.at - sentT, gap = Math.max(GAP, 60 * n);
      let go = !b || kick !== q.kick;
      if (!go && wait >= gap) {
        const err = Math.hypot(b.x - q.x, b.z - q.z), rest = !q.dir && !path && !Math.hypot(...q.v), slow = rest && !Math.hypot(...b.v);
        go = (path && pathId !== q.pathId) || (path !== b.path.length > 0 && !rest && err > REST) || (a == null) !== (ang == null) && !path || (a != null && ang != null && adiff(a, ang) > TURN)
          || err > ERR || (slow && (err > REST || (wait > 500 && adiff(q.yaw, b.yaw) > 0.3))) || (a != null && wait > REFRESH);
      }
      if (!go) return;
      b = { x: q.x, z: q.z, v: [...q.v], dir: path ? null : q.dir, path: q.path.map((p) => [...p]), yaw: q.yaw, slow: q.slow || 0, push: false };
      at = sentT = q.at; pathId = q.pathId; kick = q.kick; ang = a;
      send({ k: 'sk', ...packSkate(b), t: Math.round(q.at) });
    },
    // 창이 가려짐 → 남의 화면에서 혼자 계속 달리지 않게 멈춘 자리로
    halt(q) { b = null; send({ k: 'sk', ...packSkate({ x: q.x, z: q.z, v: [0, 0], dir: null, path: [], yaw: q.yaw }), t: Math.round(performance.now()) }); },
  };
}
