// 🧪 김제빵 실험실의 발걸음 (docs/dev/gameplay-spin.md 5장, 보기만 — 칠 자리·판정·타이밍 원은 그대로)
// 직선 = 칠 때 딱 맞춰 도착 · 스핀 = 처음엔 안 휠 줄 알고 가다가 휘는 쪽으로 따라가서 조금 먼저 도착 · 찬스볼 = 조금 먼저. 스매시는 원래대로(최대한 빨리)
const LEAD = { line: 0.06, slow: 0.25 }; // 치기 몇 초 전에 도착하나
const TURN = 0.32;                       // 스핀: 길의 이만큼에서 속은 걸 알고 방향을 바꿈
const FAKE_MAX = 0.4;                    // 속아서 가는 자리의 끝(m). 크면 화면이 휙 돌아 어지러움

const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

// c.walk에 이번 공의 걸음을 기억하고 지금 있을 자리를 돌려준다. x = 지금 자리, tx = 칠 때 설 자리, off = 공에서 비켜 서는 거리(부호 포함)
export function walkX(c, ex, kind, segs, now, x, tx, off) {
  let w = c.walk;
  if (!w || w.ex !== ex) {
    w = c.walk = { ex, x0: x, t0: now, t1: ex.t - (kind === 'spin' || kind === 'chance' ? LEAD.slow : LEAD.line), fake: null };
    const s = segs?.[0];
    if (kind === 'spin' && s) w.fake = Math.max(-FAKE_MAX, Math.min(FAKE_MAX, s.p[0] + s.v[0] * (ex.t - s.t0))); // 안 휘었다면 갔을 곳
  }
  const u = (now - w.t0) / Math.max(0.08, w.t1 - w.t0);
  if (w.fake == null) return w.x0 + (tx - w.x0) * ease(u);
  const a = w.x0 + (w.fake - off - w.x0) * ease(u / 0.7);
  return a + (tx - a) * ease((u - TURN) / (1 - TURN));
}
