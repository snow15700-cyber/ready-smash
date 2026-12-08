// 💬 광장 채팅 문구 (plaza/basics.md 2장·2-2, 사용자 12/4): 분류 5칸 + 숫자를 넣는 문구
// - 보내는 건 번호 + 숫자 몇 개만 {k:'say', id, c, v:[정수…]} (보내는 횟수는 예전과 같음). 문장은 받는 쪽이 만듦
// - 숫자는 받는 쪽에서 문구마다 정한 범위 안의 정수만 받음 (자랑용 글자일 뿐 — 코인·기록에는 안 씀)
// - 내 숫자: 광장에 들어올 때·내 경기가 끝났을 때 서버에서 한 번(account.chatMe, 69_chat_me.sql) + 낚시로 잡을 때 이 PC에서 더함
import { account } from '../account.js';
import { SPECIES } from '../games/fishing/rules.js';
import { SEASON_XMAS } from '../xmas/flag.js';

const HI = ['☀️ 좋은 아침이에요', '🍱 좋은 점심이에요', '🌤️ 좋은 오후예요', '🌙 좋은 저녁이에요'];
const timeOfDay = () => { const h = new Date().getHours(); return h >= 5 && h < 11 ? 0 : h >= 11 && h < 14 ? 1 : h >= 14 && h < 18 ? 2 : 3; };
const d1 = (x) => String(x / 10); // 873 → '87.3', 870 → '87'
const LAST_FRESH = 5 * 60e3; // '방금 Ocm 잡았어요'는 잡고 5분 동안만
let last = null; // 이번 접속에서 마지막으로 잡은 물고기 { cm, t }

const COURSE = [['morning', '🚗 출근길'], ['evening', '🌆 퇴근길'], ['night', '🧺 소풍길']];
const eb = (course) => Math.max(+account.chat?.eb?.[course] || 0, +account.cmSave?.eb?.[course] || 0);

// 문구: t = 글자(숫자가 있으면 함수) · n = 숫자마다 [최소, 최대] · v = 내가 보낼 숫자(없으면 null → 흐리게) · ph = 숫자가 없을 때 보이는 글자
const F = (t) => ({ t });
export const PHRASES = {
  // 👋 인사
  11: { t: ([i]) => HI[i], n: [[0, 3]], v: () => [timeOfDay()] },
  12: F('👋 안녕하세요'), 13: F('🤗 반가워요!'), 14: F('☕ 쉬는 시간이다!'), 15: F('⏳ 잠깐만요!'),
  16: F('🔔 곧 쉬는 시간 끝나요!'), 17: F('🙇 수고하셨어요'), 18: F('🏃 먼저 들어가 볼게요'), 19: F('🍀 즐거운 하루 되세요'),
  // 🏓 탁구
  21: F('🏓 1대1 한 판 하실래요?'), 22: F('👥 2대2 한 판 하실래요?'), 23: F('🙋 저도 한 판 하고 싶어요'), 24: F('🪑 빈자리 들어오세요'),
  25: F('🔁 한 판 더?'), 26: F('🔀 팀 바꾸는 거 어때요?'), 27: F('👏 잘 치시네요!'), 28: F('🔰 저 초보예요, 살살 해 주세요'),
  29: { t: ([w, l]) => `📊 오늘 ${w}승 ${l}패예요`, n: [[0, 999], [0, 999]], ph: '📊 오늘 O승 O패예요',
    v: () => { const c = account.chat; return c && c.w + c.l > 0 ? [c.w, c.l] : null; } },
  30: F('🙏 다음에 해요'),
  // 🎣 낚시
  31: F('🎣 같이 낚시해요'),
  32: { t: ([x]) => `🐟 방금 ${d1(x)}cm 잡았어요!`, n: [[1, 9999]], ph: '🐟 방금 Ocm 잡았어요!',
    v: () => (last && Date.now() - last.t < LAST_FRESH ? [Math.round(last.cm * 10)] : null) },
  33: { t: ([n]) => `🪣 오늘 ${n}마리 잡았어요`, n: [[1, 9999]], ph: '🪣 오늘 O마리 잡았어요',
    v: () => (account.chat?.fishN > 0 ? [account.chat.fishN] : null) },
  34: F('❓ 오늘 몇 마리 잡으셨어요?'), 35: F('📏 최대 몇 cm 잡아 보셨어요?'),
  36: { t: ([i, x]) => `🏆 최고 기록 '${SPECIES[i].name}' ${d1(x)}cm예요`, n: [[0, SPECIES.length - 1], [1, 9999]], ph: "🏆 최고 기록 '물고기' Ocm예요",
    v: () => { const f = account.chat?.fish, i = f ? SPECIES.findIndex((s) => s.id === f.id) : -1; return i >= 0 && f.cm > 0 ? [i, Math.round(f.cm * 10)] : null; } },
  37: F('😭 아깝다, 놓쳤어요'), 38: F('🍣 횟집 가요!'),
  // 🚗 09시 (무한모드 최고 기록, 사용자 12/4)
  ...Object.fromEntries(COURSE.map(([k, name], i) => [41 + i, {
    t: ([s]) => `${name} 무한모드 ${d1(s)}초 깨 보세요`, n: [[1, 99999]], ph: `${name} 무한모드 O초 깨 보세요`,
    v: () => (eb(k) > 0 ? [Math.round(eb(k) * 10)] : null),
  }])),
  49: { t: ([s]) => `🌃 네온 출근길 무한모드 ${d1(s)}초 깨 보세요`, n: [[1, 99999]], ph: '🌃 네온 출근길 무한모드 O초 깨 보세요',   // 75 (12/6)
    v: () => (eb('gaiden') > 0 ? [Math.round(eb('gaiden') * 10)] : null) },
  44: F('🚙 같이 출근해요!'), 45: F('⏱️ 몇 초 나오셨어요?'), 46: F('😵 지각했어요…'), 47: F('🎉 클리어했어요!'), 48: F('🚘 새 차 뽑았어요'),
  // 🎄 연말(크리스마스) — 탭은 SEASON_XMAS일 때만 노출, 해석은 항상 가능
  51: F('🎄 메리 크리스마스!'), 52: F('📸 트리 앞에서 사진 찍어요!'), 53: F('❄️ 눈싸움 한 판?'),
  54: F('🎁 선물 상자 열었어요?'), 55: F('☕ 따뜻한 핫초코 한 잔 해요'), 56: F('✨ 올 한 해도 수고 많으셨어요!'),
};
// 분류 (순서 사용자 확정): 감정표현은 옷장에서 고른 4개(ui/plazaEmote.js)
export const CHAT_CATS = [
  ['hi', '👋 인사', [11, 12, 13, 14, 15, 16, 17, 18, 19]],
  ...(SEASON_XMAS ? [['xmas', '🎄 연말', [51, 52, 53, 54, 55, 56]]] : []),
  ['pp', '🏓 탁구', [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]],
  ['fish', '🎣 낚시', [31, 32, 33, 34, 35, 36, 37, 38]],
  ['cm', '🚗 09시', [41, 42, 43, 49, 44, 45, 46, 47, 48]],
  ['emo', '😀 감정표현', null],
];

// 받은 번호·숫자 → 글자 (틀리면 null)
export function phraseText(c, v) {
  if (!Object.hasOwn(PHRASES, c)) return null;
  const p = PHRASES[c];
  if (!p.n) return typeof p.t === 'string' ? p.t : null;
  if (!Array.isArray(v) || v.length !== p.n.length || !v.every((x, i) => Number.isInteger(x) && x >= p.n[i][0] && x <= p.n[i][1])) return null;
  return p.t(v);
}
// 내가 지금 말할 수 있는 모양: { v, text } 또는 null(숫자가 없음 → 흐리게)
export function myPhrase(c) {
  if (!Object.hasOwn(PHRASES, c)) return null;
  const p = PHRASES[c];
  if (!p.n) return { v: null, text: p.t };
  const v = p.v();
  return v ? { v, text: p.t(v) } : null;
}
export const phraseHint = (c) => PHRASES[c]?.ph || '';

// 🎣 낚시로 잡았을 때 (ui/fishing.js): '방금 Ocm' + 오늘 잡은 수·최고 기록을 서버에 다시 묻지 않고 더함
export function noteCatch(c, cm) {
  if (c?.kind !== 'fish' || !(cm > 0)) return;
  last = { cm, t: Date.now() };
  const s = account.chat;
  if (!s) return;
  s.fishN++;
  if (!s.fish || cm > s.fish.cm) s.fish = { id: c.id, cm };
}
