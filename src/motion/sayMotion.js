// 💬 경기 중 빠른 채팅을 보내면 몸도 같이 움직임 (docs/dev/motion.md 8장, chat.md 0-3). 보기만 다름: 채팅 번호만 오가고, 어떤 동작인지는 화면마다 SAY 표로 정함
//   startSay(c, 번호)              : 말풍선이 뜰 때 (ui/matchChat.js)
//   sayNow(c, { dt, on, calm })    : 매 프레임 (game.js) → { p: 자세, k: 세기 0~1 } | null. on = 점수 사이(false면 바로 준비 자세로), calm = 내 화면의 우리 편
// 자세 값의 뜻은 poses.js. 상대는 탁구대 건너편 '정면'에서 보이므로 앞뒤로 휘는 것보다 키(squash·up)·손 높이·옆·비틀기로 구별되게. 너무 숙이면 탁구대에 가려짐
import { poseAt } from './poses.js';

export const SAY_LEN = 1.2; // 점수가 나고 다음 서브 준비까지 1.4초(match.js pointTo) 안에 끝남
const R = { squash: 0.95, fwd: 0.16 }; // 랠리 준비 자세
const UP = { ap: 0.35, ay: -0.2, ayy: 0.48, az: 0.2, ox: -0.06, oy: 0.68, oz: 0.02 }; // 두 손 번쩍 (채는 눕히지 않고 통째로 올려야 정면에서 둥근 면이 보임)
const PUMP = { ap: 0.4, ay: -0.3, ayy: 0.08, ox: 0.02, oz: -0.2 };
const LIMP = { ap: -1.25, ay: -0.1, ayy: -0.08, ox: 0.02, oy: -0.16, oz: -0.06 }; // 팔에 힘이 빠짐
const HEAD = { ap: -0.8, ay: -0.2, ox: 0.23, oy: 0.4, oz: -0.06 }; // 빈손을 이마에
const BELLY = { ap: -0.7, ay: 0.1, ox: 0.16, oy: -0.02, oz: -0.14 }; // 배를 잡음
const BOW = { ap: -1.0, ay: 0.1, ox: 0.06, oy: -0.08, oz: -0.02 };
const WAVE = { ay: -0.35, ap: -0.3, oy: 0.56, oz: -0.02 };

export const MOVES = {
  pump: { name: '불끈', sub: '웅크렸다가 주먹을 두 번 당기기', keys: [
    { t: 0, ...R }, { t: 0.16, how: 'out', ...PUMP, squash: 1.03, fwd: 0, twist: 0.4, side: 0.12, oy: 0.46 },
    { t: 0.32, how: 'in', ...PUMP, squash: 0.82, fwd: 0.32, twist: -0.4, side: -0.16, oy: 0.06 }, { t: 0.5, how: 'out', ...PUMP, squash: 1.0, fwd: 0.05, twist: 0.25, side: 0.06, oy: 0.4 },
    { t: 0.64, how: 'in', ...PUMP, squash: 0.84, fwd: 0.28, twist: -0.35, side: -0.14, oy: 0.08 }, { t: 0.84, ...PUMP, squash: 0.88, fwd: 0.2, twist: -0.25, side: -0.1, oy: 0.1 }, { t: 1.2, ...R }] },
  hop: { name: '폴짝', sub: '두 손 들고 폴짝 뛰기', keys: [
    { t: 0, ...R }, { t: 0.17, squash: 0.78, fwd: 0.35, ap: -0.6, oy: -0.12, oz: 0.08 }, { t: 0.4, how: 'out', ...UP, up: 0.24, squash: 1.08, fwd: -0.28 },
    { t: 0.58, how: 'in', ...UP, squash: 1.03, fwd: -0.1 }, { t: 0.67, how: 'out', ...UP, squash: 0.8, fwd: 0.16, oy: 0.6 }, { t: 0.84, ...UP, squash: 1.02, fwd: -0.12 }, { t: 1.2, ...R }] },
  proud: { name: '활짝', sub: '몸을 말았다가 가슴을 활짝', keys: [
    { t: 0, ...R }, { t: 0.2, squash: 0.82, fwd: 0.6, gaze: 0.5, ap: -0.4, ay: 0.3, ox: 0.16, oy: 0.06, oz: -0.2 },
    { t: 0.4, how: 'out', squash: 1.07, fwd: -0.55, gaze: 0.7, ap: 0.2, ay: -0.55, ax: 0.2, ayy: 0.16, ox: -0.24, oy: 0.3, oz: 0.02 },
    { t: 0.82, squash: 1.05, fwd: -0.46, gaze: 0.7, ap: 0.15, ay: -0.5, ax: 0.18, ayy: 0.12, ox: -0.22, oy: 0.26, oz: 0.02 }, { t: 1.2, ...R }] },
  slump: { name: '털썩', sub: '힘이 쭉 빠져 고개 떨구기', keys: [
    { t: 0, ...R }, { t: 0.16, squash: 1.03, fwd: -0.12 }, { t: 0.42, how: 'in', ...LIMP, squash: 0.9, fwd: 0.72, gaze: 0.05, side: 0.16 },
    { t: 0.52, how: 'out', ...LIMP, squash: 0.94, fwd: 0.64, gaze: 0.08, side: 0.14 }, { t: 0.84, ...LIMP, squash: 0.92, fwd: 0.7, gaze: 0.05, side: 0.1 }, { t: 1.2, ...R }] },
  oops: { name: '이마 짚기', sub: '이마 짚고 뒤로 젖히기', keys: [
    { t: 0, ...R }, { t: 0.14, squash: 0.88, fwd: 0.3 }, { t: 0.4, how: 'out', ...HEAD, squash: 1.0, fwd: -0.5, side: -0.28, gaze: 0.3 },
    { t: 0.82, ...HEAD, squash: 0.97, fwd: -0.42, side: -0.34, gaze: 0.3 }, { t: 1.2, ...R }] },
  shake: { name: '도리도리', sub: '온몸을 좌우로 흔들기', keys: [
    { t: 0, ...R }, { t: 0.14, ...LIMP, squash: 0.84, fwd: 0.25 }, ...[1, -1, 1, -0.7].map((s, i) => ({ t: 0.27 + i * 0.16, squash: 0.95 - 0.05 * (i % 2), fwd: 0.18, twist: 0.8 * s, side: 0.4 * s, gaze: 0.2, ap: 0.1, ay: -0.3, ox: 0.02, oy: 0.16 })),
    { t: 0.9, ...LIMP, squash: 0.84, fwd: 0.4, gaze: 0.4 }, { t: 1.2, ...R }] },
  bow: { name: '꾸벅', sub: '허리 숙여 인사', keys: [
    { t: 0, ...R }, { t: 0.1, squash: 1.02, fwd: 0 }, { t: 0.4, ...BOW, squash: 0.96, fwd: 0.76, gaze: 0.05 }, { t: 0.7, ...BOW, squash: 0.96, fwd: 0.76, gaze: 0.05 }, { t: 1.2, ...R }] },
  laugh: { name: '깔깔', sub: '배 잡고 들썩들썩', keys: [
    { t: 0, ...R }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: 0.16 + i * 0.13, ...BELLY, squash: i % 2 ? 0.86 : 1.03, fwd: i < 3 ? 0.42 : -0.22, side: i < 3 ? 0.14 : -0.14, gaze: 0.6, up: i % 2 ? 0 : 0.03 })), { t: 1.2, ...R }] },
  nod: { name: '끄덕', sub: '고개를 크게 두 번', keys: [
    { t: 0, ...R }, { t: 0.2, squash: 0.9, fwd: 0.52, gaze: 0.05 }, { t: 0.4, squash: 1.0, fwd: 0, oy: 0.06 }, { t: 0.6, squash: 0.91, fwd: 0.48, gaze: 0.05 }, { t: 0.8, squash: 0.99, fwd: 0.04, oy: 0.05 }, { t: 1.1, ...R }, { t: 1.2, ...R }] },
  wave: { name: '손 흔들기', sub: '손 들고 허리까지 흔들', keys: [
    { t: 0, ...R }, ...[-1, 1, -1, 1].map((s, i) => ({ t: 0.22 + i * 0.18, ...WAVE, squash: 1.0, fwd: 0.05, side: 0.16 * s, ox: -0.06 + 0.12 * s })), { t: 1.2, ...R }] },
};

// 문구 번호(ui/plazaChat.js) → 동작. 경기 중에 쓸 수 있는 문구(1·2·3·6·7·9번)만. 새 문구를 더하면 여기에도
const BY = {
  pump: [131, 132, 133, 134, 143, 346, 362, 401, 418, 432, 436], // 한 번 더!·한 점만 더!·듀스다!·가 봅시다!·좋았어!·다음엔 안 진다!·콜!·힘내요!
  hop: [307, 331, 333, 366, 414], // 랠리 O회·나이스!·GG!·대박!·축하해요!
  proud: [135, 137, 144, 308, 341, 344, 431], // 받아 보시죠~·봤죠?·안 봐줘요·오늘 O승 O패·몸 푸는 중·다음엔 더 잘할게요
  slump: [138, 139], // 한 점만…·아이고…
  oops: [136, 332, 334, 345], // 그걸 치네…·그걸 넣네·스매시 미쳤다·그거 실화?
  shake: [342, 368, 413, 417, 428, 433], // 그게 최선이에요?·다음에요·진짜요?·글쎄요~·에이~
  bow: [112, 140, 142, 305, 338, 363, 364, 421, 427], // 잘 부탁드려요·운이었어요·봐주세요~·살살·고마워요·미안해요
  laugh: [343, 365, 412, 415, 422, 426, 430, 434], // ㅋㅋㅋ
  nod: [141, 303, 335, 336, 337, 361, 411, 416, 423, 424, 425, 429], // 괜찮아요·준비 눌러 주세요·믿어요·좋아요!·맞아요!
  wave: [301, 302, 304, 306, 367, 402, 419, 420, 435], // 한 판 할래요?·자리 맡아 주세요·한 판 더?·잠깐만요!·수고해요·반가워요
};
export const SAY = Object.fromEntries(Object.entries(BY).flatMap(([k, ids]) => ids.map((id) => [id, k])));

// 내 화면의 우리 편: 카메라 바로 앞이라 뛰거나 뒤로 젖히면 화면을 가림 → 덜 뛰고 덜 젖힘. 상대 화면에는 그대로 보임
export const calmSay = (p) => ({ ...p, up: p.up * 0.25, fwd: p.fwd < 0 ? p.fwd * 0.25 : p.fwd, squash: Math.min(1, p.squash), ayy: p.ayy * 0.5, oy: p.oy * 0.6 });

const now = () => performance.now() / 1000;
export function startSay(c, id) {
  const k = SAY[id];
  if (k && c.rig) c.say = { m: MOVES[k], t0: now(), p: c.say?.p || null, k: c.say?.k || 0 }; // 앞 동작 중이면 그 자세에서 이어 감
}
export function sayNow(c, { dt, on, calm }) {
  const s = c.say;
  if (!s) return null;
  const t = now() - s.t0, live = on && t < SAY_LEN - 0.05;
  if (live) {
    let p = poseAt(s.m, t); if (calm) p = calmSay(p);
    if (!s.p) s.p = p; else { const e = 1 - Math.exp(-dt * 30); for (const i in p) s.p[i] += (p[i] - s.p[i]) * e; }
  }
  s.k += ((live ? 1 : 0) - s.k) * (1 - Math.exp(-dt * (on ? 20 : 30))); // 토스가 시작되면 0.1초 안에 준비 자세로
  if (!live && s.k < 0.01) { c.say = null; return null; }
  return s;
}
