// 🐧 얼음 클럽 펭귄이 돌아다니는 길 (docs/dev/iceclub.md 5장) — 화면(three) 없음
// '멋대로 돌아다니는' 것처럼 보이지만 씨앗(몇 번째 되풀이인지)으로 미리 짠 것 → 같은 순간이면 누구 화면에서나 같은 자리, 보내는 소식 0건
// 때는 노래의 박. 춤 한 칸(8박)에 맞춰: 무리째 옮기기(뒤뚱 걷기·배 미끄럼) · 한두 마리만 자리 바꾸기 · 혼자 배로 한 바퀴 · 돌아보기. 웅크림·점프 때는 아무도 안 움직임
// 노래가 끝날 땐 모두 처음 자리로 → 노래가 넘어가도 자리가 이어짐
import { beatAt } from './clubDance.js';

const { PI, sin, cos, atan2, hypot, max, min, floor, abs } = Math, D = PI / 180;
const S = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };
export const FLOCKS = [ // s = 펭귄마다 크기 · gap = 서로 떨어진 거리(m) · side = 처음 서는 쪽(서 −1 · 동 +1)
  { name: '어른', s: [1.42, 1.16, 1.3, 1.06], gap: 1.3, side: -1 },
  { name: '꼬마', s: [0.84, 0.66, 0.9, 0.72, 0.6], gap: 0.85, side: 1, baby: true },
];
export const WALKERS = FLOCKS.flatMap((f, fi) => f.s.map((s, m) => ({ f: fi, m, s, baby: !!f.baby, o: m / f.s.length })));
const HOME = [[-50, 9], [46, 9.6]]; // [북쪽에서 돈 각, 가운데에서 거리]
const pol = (a, r) => [r * sin(a * D), -r * cos(a * D)];
export const canStand = (x, z) => { const r = hypot(x, z); return r < 20.3 && r > 4.5 && z < 6.4; }; // DJ 자리·퍽 골대 쪽(남쪽)·호수 끝은 비움
const SLOT = [[0, 0]]; for (let i = 0; i < 6; i++) SLOT.push([cos(i * 60 * D), sin(i * 60 * D)]); for (let i = 0; i < 12; i++) { const r = i % 2 ? 1.732 : 2; SLOT.push([r * cos(i * 30 * D), r * sin(i * 30 * D)]); }
const rand = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const segDist = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };

// 한 곡치 계획: 펭귄마다 { go: 옮기기 목록, face: 돌아보기 목록 } (박 순서)
function makePlan(song, seed) {
  const R = rand((seed * 7919 + 17) | 0), pick = (a, b) => a + (b - a) * R(), nSeg = floor(beatAt(song, song.len) / 8);
  const jump = (k) => song.drops.includes(k * 8), tense = (k) => song.drops.includes((k + 1) * 8), free = (k) => k > 0 && k < nSeg && !jump(k) && !tense(k);
  const W = WALKERS.map(() => ({ go: [], face: [] }));
  const F = FLOCKS.map((f, fi) => { const ids = WALKERS.flatMap((w, i) => (w.f === fi ? [i] : [])); return { ...f, fi, ids, c: HOME[fi], slot: f.s.map((_, m) => m), turn: 0, jit: f.s.map(() => [0, 0]), since: 0, until: 0 }; });
  const local = (f, m, slot = f.slot[m], turn = f.turn, jit = f.jit[m]) => { const [x, z] = SLOT[slot], c = cos(turn), s = sin(turn); return [(x * c - z * s + jit[0]) * f.gap, (x * s + z * c + jit[1]) * f.gap]; };
  const where = (f, m) => { const [x, z] = pol(...f.c), [a, b] = local(f, m); return [x + a, z + b]; };
  const look = (f, m, b, kind) => { // 어디를 볼까: 0 DJ · 1 서로 · 2 바깥 · 3 아무 데나 (+ 저마다 조금씩 다르게)
    const [x, z] = where(f, m), [cx, cz] = pol(...f.c), alone = hypot(x - cx, z - cz) < 0.2;
    const y = kind === 0 ? atan2(-x, -z) : kind === 3 || alone ? pick(-PI, PI) : kind === 1 ? atan2(cx - x, cz - z) : atan2(x - cx, z - cz);
    W[f.ids[m]].face.push({ b, y: y + pick(-0.5, 0.5) });
  };
  F.forEach((f) => f.ids.forEach((_, m) => W[f.ids[m]].face.push({ b: -99, y: [0.4, -0.7, 1.5, -2.2, 2.6][m] + f.fi })));
  // 무리째 옮기기
  const travel = (f, c1, k, segs, mode, bump, home = false) => {
    const from = f.ids.map((_, m) => local(f, m)), c0 = f.c, n = f.ids.length, P0 = pol(...c0), mid = pol(c0[0] + (c1[0] - c0[0]) * 0.1, c0[1] + bump * 0.3);
    const order = from.map((o, m) => [-(o[0] * (mid[0] - P0[0]) + o[1] * (mid[1] - P0[1])), m]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); // 앞에 선 펭귄부터 떠남 → 서로 안 겹침
    f.c = c1; if (home) { f.slot = f.s.map((_, m) => m); f.turn = 0; f.jit = f.s.map(() => [0, 0]); } // 도착하면 같은 모양, 그 뒤에 한 마리씩 흩어짐
    const kind = [0, 1, 2, 3][floor(R() * 4)], t0 = k * 8, t1 = t0 + segs * 8 - 1.2;
    f.ids.forEach((id, m) => { const q = order.indexOf(m), a = t0 + q * 0.28, b = t1 - (n - 1 - q) * 0.22; W[id].go.push({ k: 'flock', mode, a, b, c0, c1, bump, o0: from[m], o1: local(f, m) }); if (home) W[id].face.push({ b: b - 0.4, y: [0.4, -0.7, 1.5, -2.2, 2.6][m] + f.fi }); else look(f, m, b - 0.4, R() < 0.75 ? kind : 3); });
    f.since = 0; f.until = k + segs;
  };
  let last = nSeg - 2; while (last > 1 && !(free(last) && free(last + 1))) last--; // 집으로 돌아가는 칸
  let swapped = false;
  for (let k = 1; k < nSeg; k++) {
    if (k === last) { F.forEach((f) => travel(f, HOME[f.fi], k, 2, 'slide', swapped ? (f.fi ? 4.5 : -1.5) : 0, true)); break; }
    if (free(k) && free(k + 1) && k + 1 < last && F.every((f) => f.since >= 2 && f.until <= k) && R() < 0.3) { // 두 무리가 자리를 맞바꿈 (안쪽·바깥쪽으로 갈라져 지나감)
      swapped = !swapped; F.forEach((f) => { const side = f.side * (swapped ? -1 : 1); travel(f, [side * pick(32, 55), pick(9, 11)], k, 2, 'slide', f.fi ? 4.5 : -1.5); }); continue;
    }
    for (const f of F) {
      if (f.until > k) continue; f.since++;
      const side = f.side * (swapped ? -1 : 1), here = pol(...f.c);
      if (free(k) && f.since > 2 && R() < 0.6) {
        const long = free(k + 1) && k + 1 < last && R() < 0.65; let c1 = null;
        for (let t = 0; t < 14 && !c1; t++) { const a = side * pick(26, 98), r = pick(7.6, 14), [x, z] = pol(a, r), d = hypot(x - here[0], z - here[1]); if (d > 4.5 && d < 9.5 && z < 2.5) c1 = [a, r]; }
        if (c1) { travel(f, c1, k, long ? 2 : 1, long ? 'walk' : 'slide', 0); continue; }
      }
      if (jump(k)) continue;
      const moved = new Set(), end = tense(k) ? 3.6 : 7.4;
      if (!tense(k) && R() < 0.5) { // 한 마리가 배로 한 바퀴 돌고 옴
        const m = floor(R() * f.ids.length), p = where(f, m), others = f.ids.map((_, q) => q).filter((q) => q !== m).map((q) => where(f, q)), rad = f.baby ? pick(1.4, 2) : pick(1.9, 2.6), a0 = atan2(p[1] - here[1], p[0] - here[0]) + pick(-0.4, 0.4), w = R() < 0.5 ? 1 : -1;
        for (const da of [0, 0.7, -0.7, 1.4, -1.4]) { const cx = p[0] + cos(a0 + da) * rad, cz = p[1] + sin(a0 + da) * rad, h0 = a0 + da + PI; let good = true; for (let i = 0; i < 16 && good; i++) { const x = cx + cos(h0 + w * i * PI / 8) * rad, z = cz + sin(h0 + w * i * PI / 8) * rad; good = canStand(x, z) && hypot(x, z) < 20 && (i < 2 || i > 14 || others.every((o) => hypot(o[0] - x, o[1] - z) > f.gap * 0.7)); } if (good) { const a = k * 8 + pick(0, 1.2); W[f.ids[m]].go.push({ k: 'loop', mode: 'slide', a, b: a + (f.baby ? 5 : 5.8), cx, cz, rad, h0, w }); look(f, m, a + 5.2, floor(R() * 4)); moved.add(m); break; } }
      }
      const loop = moved.size > 0, lines = [];
      for (let m = 0; m < f.ids.length; m++) if (!moved.has(m)) {
        const r = R(); if (r > 0.62) { if (r > 0.82) look(f, m, k * 8 + pick(0, min(end - 1, 5)), floor(R() * 4)); continue; }
        if (r > 0.42 || loop) continue;
        const a = where(f, m); for (let t = 0; t < 8; t++) { // 몇 걸음 걸어 빈자리로
          const s = floor(R() * SLOT.length); if (f.slot.includes(s)) continue; const jit = [pick(-0.15, 0.15), pick(-0.15, 0.15)], l = local(f, m, s, f.turn, jit), b = [here[0] + l[0], here[1] + l[1]], d = hypot(b[0] - a[0], b[1] - a[1]);
          if (d > (tense(k) ? 1.6 : 3) || !canStand(...b) || f.ids.some((_, q) => q !== m && segDist(where(f, q), a, b) < f.gap * 0.72) || lines.some(([c, e]) => min(segDist(a, c, e), segDist(b, c, e), segDist(c, a, b), segDist(e, a, b)) < f.gap * 0.72)) continue;
          const t0 = k * 8 + pick(0, tense(k) ? 0.4 : 2.5), dur = min(k * 8 + end - t0, max(1.6, d * 1.7)); W[f.ids[m]].go.push({ k: 'step', mode: 'walk', a: t0, b: t0 + dur, p0: a, p1: b }); f.slot[m] = s; f.jit[m] = jit; lines.push([a, b]); look(f, m, t0 + dur - 0.4, floor(R() * 4)); moved.add(m); break;
        }
      }
    }
  }
  W.forEach((w, i) => { const f = F[WALKERS[i].f], m = WALKERS[i].m, [x, z] = pol(...HOME[f.fi]), sl = SLOT[m]; w.home = [x + sl[0] * f.gap, z + sl[1] * f.gap]; w.go.sort((a, b) => a.a - b.a); w.face.sort((a, b) => a.b - b.b); });
  return W;
}
const kept = new Map();
export function planOf(song, seed) { const k = song.src + '|' + seed; if (!kept.has(k)) { if (kept.size > 3) kept.delete(kept.keys().next().value); kept.set(k, makePlan(song, seed)); } return kept.get(k); }

function spot(g, b) { // 옮기는 중의 자리
  const u = (b - g.a) / (g.b - g.a), e = S(u) * 0.55 + max(0, min(1, u)) * 0.45, q = S(u); // 처음·끝만 부드럽게, 가운데는 고르게
  if (g.k === 'step') return [g.p0[0] + (g.p1[0] - g.p0[0]) * q, g.p0[1] + (g.p1[1] - g.p0[1]) * q];
  if (g.k === 'loop') { const h = g.h0 + g.w * e * PI * 2; return [g.cx + cos(h) * g.rad, g.cz + sin(h) * g.rad]; }
  const [x, z] = pol(g.c0[0] + (g.c1[0] - g.c0[0]) * q, g.c0[1] + (g.c1[1] - g.c0[1]) * q + g.bump * sin(PI * q)); return [x + g.o0[0] + (g.o1[0] - g.o0[0]) * q, z + g.o0[1] + (g.o1[1] - g.o0[1]) * q];
}
const turnTo = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k;
// 이 박에 이 펭귄은 → { x, z, yaw, go: 옮기는 정도 0~1, mode, since: 떠난 뒤 몇 박, left: 닿기까지 몇 박 }
export function walkAt(plan, i, b) {
  const w = plan[i]; let g = null; for (const q of w.go) { if (q.a > b) break; g = q; }
  const p = g ? spot(g, min(b, g.b)) : w.home; let yaw = 0; w.face.forEach((f, k) => { if (k === 0) yaw = f.y; else if (f.b <= b) yaw = turnTo(yaw, f.y, S((b - f.b) / 1.1)); });
  if (!g || b >= g.b) return { x: p[0], z: p[1], yaw, go: 0, mode: 'walk', since: 0, left: 0 };
  const c = max(g.a + 0.06, min(g.b - 0.06, b)), p0 = spot(g, c - 0.05), p1 = spot(g, c + 0.05), h = atan2(p1[0] - p0[0], p1[1] - p0[1]), k = S(min((b - g.a) / 0.5, (g.b - b) / 0.5));
  return { x: p[0], z: p[1], yaw: turnTo(yaw, h, k), go: k, mode: g.mode, since: b - g.a, left: g.b - b };
}
// 이 칸에 저마다 추는 춤 (절반은 다 같이 같은 춤, 나머지는 자기 멋대로)
const OWN = ['step', 'flap', 'twirl', 'tail', 'sway', 'look', 'look'];
export const ownMove = (seed, i, a, crew) => { const r = rand((seed * 131 + i * 977 + floor(a) * 7) | 0); r(); return r() < 0.45 ? crew : OWN[floor(r() * OWN.length)]; };
