// 🙌 점수 났을 때 몸 반응 (docs/dev/motion.md 8장) — 시안, 사용자 고르기 전. 아직 게임에는 안 들어감. 보기만 다름
// 시간: 점수가 나고 다음 서브 준비까지 1.4초(match.js pointTo), 마지막 점수는 승리 화면까지 1.2초 → 동작은 REACT_LEN 안에 끝나고 준비 자세로 돌아옴
// 자세 값의 뜻은 poses.js. 상대는 탁구대 건너편 '정면'에서 보이므로 앞뒤로 휘는 것보다 키(squash·up)·손 높이·옆·비틀기로 구별되게
export const REACT_LEN = 1.2;
const R = { squash: 0.95, fwd: 0.16 }; // 랠리 준비 자세
const UP = { ap: 0.35, ay: -0.2, ayy: 0.48, az: 0.2, ox: -0.06, oy: 0.68, oz: 0.02 }; // 두 손 번쩍 (채는 눕히지 않고 통째로 올려야 정면에서 둥근 면이 보임)
const PUMP = { ap: 0.4, ay: -0.3, ayy: 0.08, ox: 0.02, oz: -0.2 };
const LIMP = { ap: -1.25, ay: -0.1, ayy: -0.08, ox: 0.02, oy: -0.16, oz: -0.06 }; // 팔에 힘이 빠짐
const HEAD = { ap: -0.8, ay: -0.2, ox: 0.23, oy: 0.4, oz: -0.06 }; // 빈손을 이마에

export const REACT = {
  win: {
    a: { name: '불끈', sub: '웅크렸다가 주먹을 두 번 당기기', keys: [
      { t: 0, ...R }, { t: 0.16, how: 'out', ...PUMP, squash: 1.03, fwd: 0, twist: 0.4, side: 0.12, oy: 0.46 },
      { t: 0.32, how: 'in', ...PUMP, squash: 0.82, fwd: 0.32, twist: -0.4, side: -0.16, oy: 0.06 }, { t: 0.5, how: 'out', ...PUMP, squash: 1.0, fwd: 0.05, twist: 0.25, side: 0.06, oy: 0.4 },
      { t: 0.64, how: 'in', ...PUMP, squash: 0.84, fwd: 0.28, twist: -0.35, side: -0.14, oy: 0.08 }, { t: 0.84, ...PUMP, squash: 0.88, fwd: 0.2, twist: -0.25, side: -0.1, oy: 0.1 }, { t: 1.2, ...R }] },
    b: { name: '폴짝', sub: '두 손 들고 폴짝 뛰기', keys: [
      { t: 0, ...R }, { t: 0.17, squash: 0.78, fwd: 0.35, ap: -0.6, oy: -0.12, oz: 0.08 }, { t: 0.4, how: 'out', ...UP, up: 0.24, squash: 1.08, fwd: -0.28 },
      { t: 0.58, how: 'in', ...UP, squash: 1.03, fwd: -0.1 }, { t: 0.67, how: 'out', ...UP, squash: 0.8, fwd: 0.16, oy: 0.6 }, { t: 0.84, ...UP, squash: 1.02, fwd: -0.12 }, { t: 1.2, ...R }] },
    c: { name: '활짝', sub: '몸을 말았다가 가슴을 활짝', keys: [
      { t: 0, ...R }, { t: 0.2, squash: 0.82, fwd: 0.6, gaze: 0.5, ap: -0.4, ay: 0.3, ox: 0.16, oy: 0.06, oz: -0.2 },
      { t: 0.4, how: 'out', squash: 1.07, fwd: -0.55, gaze: 0.7, ap: 0.2, ay: -0.55, ax: 0.2, ayy: 0.16, ox: -0.24, oy: 0.3, oz: 0.02 },
      { t: 0.82, squash: 1.05, fwd: -0.46, gaze: 0.7, ap: 0.15, ay: -0.5, ax: 0.18, ayy: 0.12, ox: -0.22, oy: 0.26, oz: 0.02 }, { t: 1.2, ...R }] },
  },
  lose: {
    a: { name: '털썩', sub: '힘이 쭉 빠져 고개 떨구기', keys: [
      { t: 0, ...R }, { t: 0.16, squash: 1.03, fwd: -0.12 }, { t: 0.42, how: 'in', ...LIMP, squash: 0.9, fwd: 0.72, gaze: 0.05, side: 0.16 },
      { t: 0.52, how: 'out', ...LIMP, squash: 0.94, fwd: 0.64, gaze: 0.08, side: 0.14 }, { t: 0.84, ...LIMP, squash: 0.92, fwd: 0.7, gaze: 0.05, side: 0.1 }, { t: 1.2, ...R }] },
    b: { name: '아이고', sub: '이마 짚고 뒤로 젖히기', keys: [
      { t: 0, ...R }, { t: 0.14, squash: 0.88, fwd: 0.3 }, { t: 0.4, how: 'out', ...HEAD, squash: 1.0, fwd: -0.5, side: -0.28, gaze: 0.3 },
      { t: 0.82, ...HEAD, squash: 0.97, fwd: -0.42, side: -0.34, gaze: 0.3 }, { t: 1.2, ...R }] },
    c: { name: '도리도리', sub: '분해서 온몸을 흔들기', keys: [
      { t: 0, ...R }, { t: 0.14, ...LIMP, squash: 0.84, fwd: 0.25 }, ...[1, -1, 1, -0.7].map((s, i) => ({ t: 0.27 + i * 0.16, squash: 0.95 - 0.05 * (i % 2), fwd: 0.18, twist: 0.8 * s, side: 0.4 * s, gaze: 0.2, ap: 0.1, ay: -0.3, ox: 0.02, oy: 0.16 })), { t: 0.9, ...LIMP, squash: 0.84, fwd: 0.4, gaze: 0.4 }, { t: 1.2, ...R }] },
  },
};
// 큰 점수(스매시로 끝냈을 때·매치 포인트): 같은 동작을 더 크게. 시간은 그대로
export const bigReact = (p) => ({ ...p, fwd: p.fwd * 1.25, side: p.side * 1.4, twist: p.twist * 1.4, squash: 1 + (p.squash - 1) * 1.35, up: p.up * 1.6 });
// 내 화면의 내 캐릭터(와 내 팀원): 카메라 바로 앞이라 뛰거나 뒤로 젖히면 화면을 가림 → 덜 뛰고 덜 젖힘. 남에게는 그대로 보임
export const calmReact = (p) => ({ ...p, up: p.up * 0.25, fwd: p.fwd < 0 ? p.fwd * 0.25 : p.fwd, squash: Math.min(1, p.squash), ayy: p.ayy * 0.5, oy: p.oy * 0.6 });
