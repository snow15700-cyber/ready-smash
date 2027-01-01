// 🏓 충전 서브 (docs/dev/serve.md): 꾹 누른 만큼(0~1) 높이 띄우고, 높을수록 빠른 서브 + 좁은 타이밍. 숫자는 모두 여기서
// charge = null이면 예전 서브(⏱️ 자동 서브) 그대로
export const CHARGE = {
  tap: 0.12,      // 이보다 짧게 누르면 톡 서브(0)
  full: 1.0,      // 가득 차는 시간(초)
  narrow: 0.3,    // 가득이면 PERFECT·GOOD 범위가 이만큼 좁아짐
  fly: [0.85, 0.55], // 상대가 칠 때까지(초, PERFECT 직선): 톡 → 가득
  spin: 0.12,     // 스핀 서브는 가득이어도 이만큼만 빨라짐
};
const FLY0 = 0.75; // 예전 서브(PERFECT 직선)가 상대가 칠 때까지 걸리는 시간
const TOSS0 = 3.6; // 예전 토스의 위 속도

// 받은 값 정리: 숫자가 아니면 null(예전 서브), 숫자면 0~1
export const cleanCharge = (c) => (c === null || c === undefined || !Number.isFinite(+c) ? null : Math.max(0, Math.min(1, +c)));
// 누르고 있던 시간(초) → 충전 0~1
export const chargeOf = (sec) => Math.max(0, Math.min(1, (sec - CHARGE.tap) / (CHARGE.full - CHARGE.tap)));
// 충전 0~1 → 누르고 있어야 하는 시간(초) — 김제빵용
export const holdOf = (c) => CHARGE.tap + c * (CHARGE.full - CHARGE.tap);
// 김제빵이 모으는 만큼: 1/4은 톡, 나머지는 max까지 골고루
export const botCharge = (max = 1) => (Math.random() < 0.25 ? 0 : max * (0.3 + 0.7 * Math.random()));
// 토스의 위 속도 (뜨는 높이: 톡 0.42m · 절반 0.81m · 가득 1.69m)
export const tossSpeed = (c) => (c === null ? TOSS0 : 2.6 + 1.4 * c + 1.2 * c * c);
// 서브 공의 빠르기 배수. BAD·블록은 충전과 상관없이 1
export function serveSpeed(c, grade, spin) {
  if (c === null || (grade !== 'perfect' && grade !== 'good')) return 1;
  return spin ? 1 + CHARGE.spin * c : FLY0 / (CHARGE.fly[0] + (CHARGE.fly[1] - CHARGE.fly[0]) * c);
}
