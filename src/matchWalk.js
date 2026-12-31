// 경기 중 발걸음과 내 카메라 자리 (docs/dev/gameplay-spin.md, 보기만 — 칠 자리·판정·타이밍 원은 그대로)
// 직선 = 칠 때 딱 맞춰 도착 · 스핀 = 처음엔 안 휠 줄 알고 가다가 휘는 쪽으로 따라가서 조금 먼저 도착 · 찬스볼 = 조금 먼저. 스매시는 원래대로(최대한 빨리)
const LEAD = { line: 0.06, slow: 0.25 }; // 치기 몇 초 전에 도착하나
const TURN = 0.32;                       // 스핀: 길의 이만큼에서 속은 걸 알고 방향을 바꿈
const FAKE_MAX = 0.4;                    // 속아서 가는 자리의 끝(m). 크면 화면이 휙 돌아 어지러움

const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

// c.walk에 이번 공의 걸음을 기억하고 지금 있을 자리를 돌려준다. x = 지금 자리, tx = 칠 때 설 자리, off = 공에서 비켜 서는 거리(부호 포함)
export function walkX(c, ex, kind, segs, now, x, tx, off) {
  let w = c.walk;
  if (!w || w.ex !== ex) {
    w = c.walk = { ex, x0: x, z0: null, t0: now, t1: ex.t - (kind === 'spin' || kind === 'chance' ? LEAD.slow : LEAD.line), fake: null };
    const s = segs?.[0];
    if (kind === 'spin' && s) w.fake = Math.max(-FAKE_MAX, Math.min(FAKE_MAX, s.p[0] + s.v[0] * (ex.t - s.t0))); // 안 휘었다면 갔을 곳
  }
  const u = (now - w.t0) / Math.max(0.08, w.t1 - w.t0);
  if (w.fake == null) return w.x0 + (tx - w.x0) * ease(u);
  const a = w.x0 + (w.fake - off - w.x0) * ease(u / 0.7);
  return a + (tx - a) * ease((u - TURN) / (1 - TURN));
}

// 앞뒤 걸음: 깊은 공(팡!)은 물러나며, 짧은 공은 다가가며 — 옆걸음과 같이 도착 (walkX 다음에 부름)
export function walkZ(c, now, z, to) {
  const w = c.walk;
  w.z0 ??= z;
  return w.z0 + (to - w.z0) * ease((now - w.t0) / Math.max(0.08, w.t1 - w.t0));
}

// 카메라가 따라갈 내 자리: 스핀을 받을 땐 캐릭터(속았다가 달려감)를 그대로 따라가지 않고, 되돌아가는 일 없이 조금만 부드럽게 옮긴다 (어지러움 줄이기)
const CAM_SPIN = 0.35; // 스핀 자리의 이만큼만 (카메라는 공도 따로 35% 따라가서, 합치면 칠 자리의 약 60%. 전엔 110%)
export function followX(g, me, dt, now) {
  const x = g.charX[me][g.mySlot], c = g.charOf(me, g.mySlot), w = c.walk;
  if (g.camX == null) g.camX = x;
  if (w?.fake != null && w.ex.side === me) {
    w.cam0 ??= g.camX;
    g.camX = w.cam0 + (w.ex.pos[0] * CAM_SPIN - w.cam0) * ease((now - w.t0) / Math.max(0.08, w.ex.t - w.t0));
    g.camHold = true;
  } else {
    // 치고 나서: 캐릭터가 카메라 자리까지 돌아올 때까지 기다렸다가 다시 따라간다 (밖으로 한 번 더 쏠리지 않게)
    // 돌아올 자리: 1대1은 가운데, 2대2에서 팀원 차례면 옆으로 물러난 자리
    const rest = g.mode === '2v2' && g.activeSlot(me) !== g.mySlot ? (g.mySlot === 0 ? -0.55 : 0.55) * (me === 0 ? 1 : -1) : 0;
    if (g.camHold && (x - rest) * (g.camX - rest) > 0 && Math.abs(x - rest) > Math.abs(g.camX - rest)) return g.camX;
    g.camHold = false;
    g.camX += (x - g.camX) * (1 - Math.exp(-dt * 14));
  }
  return g.camX;
}
