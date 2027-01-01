// 🤿 멀리 빠지는 공: 크게 뻗기·다이빙 (docs/dev/motion.md 6장). 보기만 다름
// 걷는 자리(game.js charX — 카메라·타이밍 원이 쓰는 값)는 그대로 두고, 보이는 몸만 따로 날아갔다가 돌아온다
// 동작 시계 ph = strokes.js의 시각(1.0 = 공에 닿는 때). 닿은 뒤엔 다음 공이 오기 전에 일어나도록 빨라짐
import { poseAt } from './poses.js';
import { STROKES, mirrorPose } from './strokes.js';

export const FAR = { reach: 1.2, dive: 1.5 }; // 칠 자리가 가운데에서 이만큼 옆이면(m)
const KIND = {
  // at = 닿을 때 몸이 공에서 떨어진 거리 · x = 그때 자세 표의 x · from = 시작 · up = 이때부터 자세를 풂 · walk = 이때부터 제자리로 · end = 끝 · hops = 돌아올 때 스텝 수
  reach: { m: STROKES.reach, at: 0.67, x: 0.48, from: 0.42, up: [1.4, 1.72], walk: 1.5, end: 2.05, hops: 2 },
  dive: { m: STROKES.dive, at: 1.3, x: 0.32, from: 0.28, up: [2.2, 2.5], walk: 2.3, end: 3, hops: 3 },
};
const LAY = 1.7, LIE_MORE = 0.75; // 놓쳤을 때: 미끄러진 뒤 이만큼(초) 더 엎어져 있음(고개를 들었다가 털썩)
const cl = (v) => Math.max(0, Math.min(1, v)), ease = (u) => { u = cl(u); return u * u * (3 - 2 * u); };

// 새 공이 왔을 때: 몸을 날릴 공인지. x = 지금 몸 자리, m = 보는 쪽(+1/-1)
export function planLunge(c, ex, x, m, now, v = 0) {
  if (ex.t - now < 0.35) return; // 이미 늦었으면(방금 일어남) 그냥 달려가서 침
  const far = Math.abs(ex.pos[0]), run = Math.abs(ex.pos[0] - x);
  const kind = far >= FAR.dive && run > 1 ? 'dive' : far >= FAR.reach && run > 0.6 ? 'reach' : null;
  if (kind) c.lunge = { kind, ex, v: Math.max(-5, Math.min(5, v)), d: Math.sign(ex.pos[0]) * m, m, a: kind === 'dive' ? 1 : 0.45 + 0.55 * cl((far - FAR.reach) / 0.3), ph: null, last: 0, by: 0, lie: 0 };
}
// 다음에 칠 공까지 일어나기: by = 이때까지 제자리에
export function hurryLunge(c, by) { const L = c.lunge; if (L) L.by = L.by ? Math.min(L.by, by) : by; }

// 매 프레임. x = 원래 설 자리(charX + 스텝). 돌려줌: null(평소) 또는 { x, k, p, cam, steps }
export function lungeNow(c, now, x, hit) {
  const L = c.lunge; if (!L) return null;
  const K = KIND[L.kind];
  if (L.ph == null) { // 날아오를 때까지는 평소처럼 (스핀에 속아 반대로 가기도)
    const ph = 1 - (L.ex.t - now);
    const v = L.seen ? (x - L.px) / Math.max(1e-3, now - L.seen) : 0; L.v = Math.max(-5, Math.min(5, now > L.seen ? v : L.v || 0)); L.px = x; L.seen = now;
    if (ph < K.from) return null;
    Object.assign(L, { ph, ph0: ph, x0: x, x1: L.ex.pos[0] - L.d * L.m * K.at * L.a, last: now });
  }
  const dt = Math.max(0, Math.min(0.1, now - L.last)); L.last = now;
  if (hit) L.hit = true;
  let steps = 0;
  if (L.ph < 1) L.ph = Math.min(1.02, Math.max(L.ph, 1 - (L.ex.t - now)));
  else {
    if (L.kind === 'dive' && !L.hit && L.ph >= LAY && L.lie < LIE_MORE && !L.by) L.lie += dt;
    else {
      const rate = Math.max(1.15, L.by ? (K.end - L.ph) / Math.max(0.12, L.by - now) : 0), was = L.ph;
      L.ph += dt * Math.min(5, rate);
      if (was < K.walk && L.ph >= K.walk) steps = (K.end - K.walk) / Math.min(5, rate);
    }
  }
  if (L.ph >= K.end) { c.lunge = null; return null; }
  let p = poseAt(K.m, L.ph);
  const go = L.ph < 1 ? 0 : (p.x - K.x) * L.a;
  if (L.lie > 0 && L.lie < LIE_MORE) { const u = Math.sin(Math.PI * cl(L.lie / 0.45)); p.side -= 0.26 * u; p.ayy -= 0.08 * u; }
  if (L.d < 0) p = mirrorPose(p);
  const u = cl((L.ph - L.ph0) / Math.max(0.05, 1 - L.ph0)), back = ease((L.ph - K.walk) / (K.end - K.walk));
  const path = L.x0 + (L.x1 - L.x0) * u * u * (1.6 - 0.6 * u) + (L.v || 0) * u * (1 - L.ph0) * (1 - u) ** 2 /* 달리던 빠르기를 이어서 */ + go * L.d * L.m;
  const k = ease((L.ph - L.ph0) / 0.16) * (1 - ease((L.ph - K.up[0]) / (K.up[1] - K.up[0]))) * L.a;
  return { x: path + (x - path) * back, k, p, steps, hops: K.hops, kind: L.kind, d: L.d, cam: L.kind === 'dive' ? ease((L.ph - 1) / 0.5) * (1 - ease((L.ph - 2.1) / 0.8)) : 0 };
}
