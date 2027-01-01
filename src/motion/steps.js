// 👟 경기 중 스텝 (docs/dev/motion.md 6장): 걸어가는 자리(game.js charX·stepZ)는 그대로 부드럽게 두고, 몸에만 얹는 통통 딛기 — 내 카메라는 안 흔들림
// 보통 두 번(준비로 살짝 뛰고 → 통·통), 팡!은 크게 한 번. 조금만 움직이면 거의 안 뜀
const UP = 0.028, PRESS = 0.045, FULL = 0.4; // 뜨는 높이(m) · 딛을 때 눌림 · 이만큼(m) 움직이면 다 뜀
const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

// 스텝 시작: t0~t1초 동안 dx(옆)·dz(앞뒤)만큼 n번에. ready = 먼저 제자리에서 살짝 뛸지, split = 옆자리도 딛는 대로 끊어 갈지(스핀에 속은 길은 되돌아가므로 false)
export function planSteps(c, { t0, t1, dx, dz = 0, n = 2, ready = false, split = true }) {
  const T = Math.max(0.12, t1 - t0), r = ready ? Math.min(0.16, T * 0.2) : 0;
  const from = c.steps?.last || 0; // 앞 스텝이 덜 끝났으면 그 자리에서 이어서
  c.steps = { from, last: from, t0, T, n, r, dx: split ? dx : 0, amp: Math.min(1, Math.hypot(dx, dz) / FULL) * (n === 1 ? 1.25 : 1) };
}
// 지금 얹을 값 { x, up, squash }
const out = { x: 0, up: 0, squash: 0 };
export function stepNow(c, now) {
  out.x = out.up = out.squash = 0;
  const s = c.steps; if (!s) return out;
  const t = now - s.t0, k0 = s.from * (1 - ease(t / 0.18)), len = (s.T * 0.92 - s.r) / s.n;
  if (t > s.T * 0.92 + 0.2) { c.steps = null; return out; }
  out.x = s.last = k0;
  if (t < 0) return out;
  const land = (dt, a) => { if (dt >= 0 && dt < 0.15) out.squash -= PRESS * a * Math.sin(Math.PI * dt / 0.15); };
  if (t < s.r) { out.x = s.last = k0 - s.dx * ease(t / s.T) * 0.6; out.up = 0.014 * Math.sin((Math.PI * t) / s.r); return out; }
  land(t - s.r, s.r ? 0.4 : 0);
  const i = Math.min(s.n, Math.floor((t - s.r) / len)), u = i < s.n ? (t - s.r) / len - i : 0;
  if (i < s.n) { const k = Math.sin(Math.PI * u); out.up = UP * s.amp * k; out.squash += 0.015 * s.amp * k; }
  if (i > 0) land(t - s.r - i * len, s.amp);
  if (s.dx) { const smooth = ease(t / s.T), hop = (i + (i < s.n ? ease(u) : 0)) / s.n; out.x = s.last = k0 + s.dx * (hop - smooth) * 0.6; } // 딛는 느낌만 나게 60%만
  return out;
}
