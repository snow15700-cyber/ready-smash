// 💬 광장 빠른 채팅 — 로켓 리그식 (docs/dev/chat.md 0장, 12/17 사용자 확정)
// - 분류 10개를 숫자 키 1~0으로 고르고, 한 번 더 숫자 = 그 문구를 바로 보냄
// - 보내는 건 번호 + 숫자 몇 개만 {k:'say', id, c, v:[정수…]}. 문장은 받는 쪽이 만듦 (자유 입력 없음)
// - 숫자는 받는 쪽에서 문구마다 정한 범위 안의 정수만 받음 (자랑용 글자일 뿐 — 코인·기록에는 안 씀)
// - 문구마다 '뜻'(m)을 달고 감 → 받은 사람의 2번(대답) 4칸이 그 뜻으로 정해짐 (0-1-1)
// - 옛 번호(11~56, main 화면이 보내는 것)도 그대로 읽음
import { note } from '../games/residents/friend.js';
import { account } from '../account.js';
import { SPECIES } from '../games/fishing/rules.js';
import { breakAt, nowMs } from '../breaks.js';

const d1 = (x) => String(x / 10); // 873 → '87.3', 870 → '87'
const LAST_FRESH = 5 * 60e3; // '방금 낚았다'는 잡고 5분 동안만
let last = null; // 이번 접속에서 마지막으로 잡은 물고기 { i(종류 번호), cm, t }
let lastMatch = null; // 마지막 경기 { win, rally, t } (ui/room.js → noteMatch)
let liveRally = 0; // 경기 중 방금 점수의 랠리 (ui/matchChat.js)
export const setLiveRally = (n) => { liveRally = n | 0; };
let dexHave = () => 0; // 도감 채운 종류 수 (games/fishing/dex.js가 넣어 줌 — 서로 부르는 고리를 피하려고)
export const setDexCounter = (f) => { dexHave = f; };

// 뜻 (받은 사람의 2번 대답 줄을 정함): fight 승부욕(경기) · invite 같이 하자 · brag 알려 주기 · talk 가벼운 말 · hi 인사 · bye 마무리
//  · praise 칭찬 · outfitAsk 이 옷 어때요 · outfitPraise 옷 칭찬 · accept 수락 · decline 거절
// a = invite일 때 받은 사람의 `2`→`1` 대답 번호
const P = {};
const def = (id, t, m = 'talk', more = {}) => { P[id] = { t, m, ...more }; };

// ── 1번 상황 추천 전용 (100번대)
const HI = ['🌞 좋은 아침이에요!', '🍱 좋은 점심이에요!', '🌤️ 좋은 오후예요!', '🌙 좋은 저녁이에요!'];
const timeOfDay = () => { const h = new Date().getHours(); return h >= 5 && h < 11 ? 0 : h >= 11 && h < 14 ? 1 : h >= 14 && h < 18 ? 2 : 3; };
def(101, ([i]) => HI[i], 'hi', { n: [[0, 3]], v: () => [timeOfDay()] });
def(102, '🎉 쉬는 시간이다~!');
def(103, '🏃 딱 한 판만 더 해요!', 'invite', { a: 401 });
def(104, ([m]) => `⏰ ${m}분 남았어요!`, 'brag', { n: [[1, 60]], ph: '⏰ O분 남았어요!',
  v: () => { const b = breakAt(); return b ? [Math.max(1, Math.ceil((b.end - nowMs()) / 60e3))] : null; } });
def(105, '⏳ 시간 너무 빨라요…');
def(106, '👋 다음 쉬는 시간에 봐요!', 'bye');
def(108, '🍚 점심 뭐 먹어요?');
def(109, '🍚 밥 먹고 올게요!', 'bye');
def(110, '😋 배고프다…');
def(111, '😋 맛점하세요!', 'bye');
def(112, '🙇 잘 부탁드려요!', 'hi');
def(113, '😎 오늘 손 좀 풀리네요');
def(119, '📸 여기서 사진 찍어요!', 'invite', { a: 405, pin: 'me' }); // 📍 내 자리
def(120, '🖼️ 다 같이 네컷 찍어요!', 'invite', { a: 405 });
def(121, '🌟 소원 달고 왔어요', 'brag');
def(122, '✨ 트리 진짜 예쁘다');
def(123, '🎄 메리 크리스마스!', 'hi');
def(124, '👗 이 옷 어때요?', 'outfitAsk');
def(125, '🌈 전설 떴다!!', 'brag');
def(126, '😭 또 꽝이야…');
def(127, '🍀 행운을 빌어 주세요!', 'bye');
def(128, '✨ 그거 전설이에요?');
def(129, '🚶 둘레길 산책 갈래요?', 'invite', { a: 402 });
def(150, '🐱 여기 고양이 있어요!', 'brag', { pin: 'cat' }); // 📍 가장 가까운 고양이 (8m 안)
// 🏓 경기 중 점수 사이 전용 (0-3, 130번대)
def(131, '🔥 한 번 더!', 'fight'); def(132, '💪 한 점만 더!', 'fight'); def(133, '🔥 듀스다!', 'brag'); def(134, '🔥 가 봅시다!', 'fight');
def(135, '💥 받아 보시죠~', 'brag'); def(136, '💥 그걸 치네…', 'praise'); def(137, '😎 봤죠?', 'brag'); def(138, '😰 한 점만…');
def(139, '🥲 아이고…'); def(140, '🙏 운이었어요'); def(141, '👍 괜찮아요'); def(142, '🙏 봐주세요~'); def(143, '💪 좋았어!', 'brag'); def(144, '😎 저도 안 봐줘요');

// ── 3 🏓 탁구
def(301, '🏓 한 판 할래요?', 'invite', { a: 401 });
def(302, '🏓 한 명만 오면 2대2!', 'invite', { a: 402 });
def(303, '✅ 준비 눌러 주세요~');
def(304, '🏃 금방 가요! 자리 맡아 주세요');
def(305, '🐣 초보예요, 살살 해 주세요', 'talk', { r3: 411 });
def(306, '🔁 한 판 더?', 'invite', { a: 401 });
def(307, ([n]) => `🔥 랠리 ${n}회 미친`, 'brag', { n: [[1, 9999]], ph: '🔥 랠리 O회 미친',
  v: () => (liveRally > 0 ? [liveRally] : lastMatch?.rally > 0 ? [lastMatch.rally] : null) }); // 경기 중엔 방금 점수의 랠리
def(308, ([w, l]) => `📊 오늘 ${w}승 ${l}패!`, 'brag', { n: [[0, 999], [0, 999]], ph: '📊 오늘 O승 O패!',
  v: () => { const c = account.chat; return c && c.w + c.l > 0 ? [c.w, c.l] : null; } });
// ── 4 🎣 낚시
def(311, '🎣 같이 낚시해요~', 'invite', { a: 403 });
def(312, '🫧 여기 기포!', 'brag', { pin: 'bubble' }); // 📍 가장 가까운 기포
def(314, '😮 뭔가 무거운 게 걸렸다!!');
def(315, ([i, x]) => `🐟 ${SPECIES[i].name} ${d1(x)}cm 낚았다!`, 'brag', { n: [[0, SPECIES.length - 1], [1, 9999]], ph: '🐟 ○○ Ocm 낚았다!',
  v: () => (last && Date.now() - last.t < LAST_FRESH ? [last.i, Math.round(last.cm * 10)] : null) });
def(316, '😭 놓쳤다… 아까워라');
def(317, '🎒 횟집 가서 팔고 올게요', 'bye');
def(318, ([a, b]) => `📖 도감 ${a}/${b} 채웠어요`, 'brag', { n: [[1, 999], [1, 999]], ph: '📖 도감 O/O 채웠어요',
  v: () => { const a = dexHave(); return a > 0 ? [a, SPECIES.length] : null; } });
// ── 5 🐋 대어잡이
def(321, '🐋 대어잡이 한 명 구해요!', 'invite', { a: 404 });
def(322, '🚤 곧 출항합니다~', 'brag');
def(324, '💸 묻고 더블로 갈걸…');
def(325, '😵 더블은 무리였어…');
def(326, '📣 응원 고마워요!', 'bye');
// ── 6 👏 칭찬
def(331, '👏 나이스!', 'praise'); def(332, '😮 그걸 넣네', 'praise'); def(333, '🤝 GG! 잘 치시네요', 'praise');
def(334, '💥 방금 스매시 미쳤다', 'praise'); def(335, '🫶 믿어요', 'praise'); def(336, '😍 오늘 옷 예뻐요', 'outfitPraise');
def(337, '🎣 낚시 고수시네요', 'praise'); def(338, '🙇 덕분에 재밌었어요', 'praise');
// ── 7 😈 도발 (약하게만 — 사용자 12/17)
def(341, '😎 오늘은 안 봐줘요', 'fight'); def(342, '🙄 그게 최선이에요?'); def(343, '😂 ㅋㅋㅋㅋ');
def(344, '😏 아직 몸 푸는 중이에요'); def(345, '🤭 방금 그거 실화?'); def(346, '😤 다음엔 안 진다!');
// ── 8 💘 작업 멘트 (다 같이 웃는 농담 — 누구에게인지 안 정함)
def(351, '☕ 따뜻한 핫초코 한 잔 드실래요?'); def(352, '🌙 끝나고 뭐 해요?'); def(353, '🎣 저한테 낚이실래요?');
def(354, '🏓 제 마음도 스매시당했어요'); def(355, '🍞 김제빵보다 제가 더 따끈해요'); def(356, '🐋 같이 대어 낚으러 갈래요?');
// ── 9 💬 기본 대답
def(361, '👍 좋아요!', 'accept'); def(362, '🔥 콜!', 'accept'); def(363, '🙏 고마워요'); def(364, '😅 앗, 미안해요');
def(365, '😂 ㅋㅋㅋ'); def(366, '😮 대박!'); def(367, '✋ 잠깐만요!'); def(368, '🙏 다음에요', 'decline');
// ── 2번 대답 전용 (400번대)
def(401, '🏓 콜!', 'accept'); def(402, '🙋 저요!', 'accept'); def(403, '🎣 갈게요', 'accept'); def(404, '🚤 탈게요!', 'accept'); def(405, '📸 갈게요', 'accept');
def(411, '😇 살살 할게요'); def(412, '😂 ㅋㅋㅋ 가요 가요');
def(413, '🤔 진짜요?'); def(414, '👏 축하해요!', 'praise'); def(415, '😂 ㅋㅋ 부럽다');
def(416, '👍 맞아요!'); def(417, '🤔 글쎄요~'); def(418, '💪 힘내요!');
def(419, '👋 수고해요!', 'bye'); def(420, '🥺 벌써요?'); def(421, '🙇 고마웠어요', 'bye'); def(422, '😂 ㅋㅋ 또 봐요', 'bye');
def(423, '😍 예뻐요!', 'outfitPraise'); def(424, '🤔 음…'); def(425, '👗 잘 어울려요', 'outfitPraise'); def(426, '😂 ㅋㅋ 개성 있다');
def(427, '🙇 고마워요!'); def(428, '🤭 에이~'); def(429, '👗 뽑기에서 나왔어요'); def(430, '😂 ㅋㅋ 알아요');
def(431, '😎 다음엔 더 잘할게요');
def(432, '🏃 기다릴게요'); def(433, '🙏 역시 다음에…'); def(434, '😂 ㅋㅋ 빨리 와요');
def(435, '👋 반가워요!', 'hi'); def(436, '😊 오늘도 화이팅!');

// ── 옛 번호 (main 화면이 아직 보내는 것: plaza/basics.md 2-2) — 읽기만
const OLD_HI = ['☀️ 좋은 아침이에요', '🍱 좋은 점심이에요', '🌤️ 좋은 오후예요', '🌙 좋은 저녁이에요'];
def(11, ([i]) => OLD_HI[i], 'hi', { n: [[0, 3]], old: 1 });
for (const [id, t, m, a] of [
  [12, '👋 안녕하세요', 'hi'], [13, '🤗 반가워요!', 'hi'], [14, '☕ 쉬는 시간이다!'], [15, '⏳ 잠깐만요!'], [16, '🔔 곧 쉬는 시간 끝나요!'],
  [17, '🙇 수고하셨어요', 'bye'], [18, '🏃 먼저 들어가 볼게요', 'bye'], [19, '🍀 즐거운 하루 되세요', 'bye'],
  [21, '🏓 1대1 한 판 하실래요?', 'invite', 401], [22, '👥 2대2 한 판 하실래요?', 'invite', 402], [23, '🙋 저도 한 판 하고 싶어요'], [24, '🪑 빈자리 들어오세요'],
  [25, '🔁 한 판 더?', 'invite', 401], [26, '🔀 팀 바꾸는 거 어때요?'], [27, '👏 잘 치시네요!', 'praise'], [28, '🔰 저 초보예요, 살살 해 주세요'], [30, '🙏 다음에 해요', 'decline'],
  [31, '🎣 같이 낚시해요', 'invite', 403], [34, '❓ 오늘 몇 마리 잡으셨어요?'], [35, '📏 최대 몇 cm 잡아 보셨어요?'], [37, '😭 아깝다, 놓쳤어요'], [38, '🍣 횟집 가요!'],
  [44, '🚙 같이 출근해요!'], [45, '⏱️ 몇 초 나오셨어요?'], [46, '😵 지각했어요…'], [47, '🎉 클리어했어요!', 'brag'], [48, '🚘 새 차 뽑았어요', 'brag'],
  [51, '🎄 메리 크리스마스!', 'hi'], [52, '📸 트리 앞에서 사진 찍어요!', 'invite', 405], [53, '❄️ 눈싸움 한 판?', 'invite', 402],
  [54, '🎁 선물 상자 열었어요?'], [55, '☕ 따뜻한 핫초코 한 잔 해요'], [56, '✨ 올 한 해도 수고 많으셨어요!', 'bye'],
]) def(id, t, m, { old: 1, ...(a ? { a } : {}) });
def(29, ([w, l]) => `📊 오늘 ${w}승 ${l}패예요`, 'brag', { n: [[0, 999], [0, 999]], old: 1 });
def(32, ([x]) => `🐟 방금 ${d1(x)}cm 잡았어요!`, 'brag', { n: [[1, 9999]], old: 1 });
def(33, ([n]) => `🪣 오늘 ${n}마리 잡았어요`, 'brag', { n: [[1, 9999]], old: 1 });
def(36, ([i, x]) => `🏆 최고 기록 '${SPECIES[i].name}' ${d1(x)}cm예요`, 'brag', { n: [[0, SPECIES.length - 1], [1, 9999]], old: 1 });
for (const [id, name] of [[41, '🚗 출근길'], [42, '🌆 퇴근길'], [43, '✈️ 여행길'], [49, '🌃 네온 출근길']]) def(id, ([s]) => `${name} 무한모드 ${d1(s)}초 깨 보세요`, 'brag', { n: [[1, 99999]], old: 1 });

export const PHRASES = P;

// ── 분류 10개 (키 1~0, 사용자 확정 12/17). 1·2는 장면·받은 말에 따라 바뀜, 0 = 옷장에서 고른 감정표현 4개
export const CATS = [
  { k: 1, ic: '💬', name: '말 걸기', title: '💬 말 걸기 (상황 추천)' },
  { k: 2, ic: '↩', name: '대답', title: '↩ 대답 (상황 추천)' },
  { k: 3, ic: '🏓', name: '탁구', list: [301, 302, 303, 304, 305, 306, 307, 308] },
  { k: 4, ic: '🎣', name: '낚시', list: [311, 312, 314, 315, 316, 317, 318] },
  { k: 5, ic: '🐋', name: '대어잡이', list: [321, 322, 324, 325, 326] },
  { k: 6, ic: '👏', name: '칭찬', list: [331, 332, 333, 334, 335, 336, 337, 338] },
  { k: 7, ic: '😈', name: '도발', list: [341, 342, 343, 344, 345, 346] },
  { k: 8, ic: '💘', name: '작업 멘트', list: [351, 352, 353, 354, 355, 356] },
  { k: 9, ic: '💬', name: '기본 대답', list: [361, 362, 363, 364, 365, 366, 367, 368] },
  { k: 0, ic: '😀', name: '감정표현', emote: true },
];
export const SLOT_Q = ['🤝 같이 하자', '📣 알려 주기', '💬 가벼운 말', '👋 인사'];
export const SLOT_A = ['👍 좋아요', '🙏 아니요', '👏 반응', '😂 맞장구'];

// ── 1번 장면 (0-1-1 표). 칸마다 [번호…] = 앞에서부터 지금 말할 수 있는 것 하나, null = 기본 줄
const BASE = [[301], [308, 307, 315, 318], [102], [101]]; // 2칸: 숫자가 있는 자랑부터 (없으면 '오늘 O승 O패' 흐리게)
const SCENES = {
  break: ['☕ 쉬는 시간 끝 5분 전', [[103], [104], [105], [106]]],
  lunch: ['🍚 점심시간', [[108], [109], [110], [111]]],
  table: ['🏓 탁구대 앞', [[301], [308], [305], [112]]],
  end: ['🏆 경기 끝', [[306], [307, 308], null, [333]]],
  pier: ['🎣 선착장', [[311], [315, 312], [314], [317]]],
  boat: ['🐋 부두 배', [[321], [322], [324], [326]]],
  xmas: ['🎄 트리 앞', [[119, 120], [121], [122], [123]]],
  gacha: ['🛒 뽑기 뒤', [[124], [125], [126], [127]]],
  cat: ['🐱 고양이 옆', [null, [150], null, null]], // 2칸 📣 알려 주기만 바꿈
  home: ['🏠 집', [null, null, null, null]], // 🏠 내 집 (5단계) — 기본 줄 그대로, 이름만
};
// 장면 한 칸 → 번호 (말할 수 있는 첫 것, 없으면 첫 것 = 흐리게)
const pickSlot = (ids) => ids.find((c) => myPhrase(c)) ?? ids[0];
// ctx = { scene: SCENES 키 | null, won(경기 끝), legend(뽑기 뒤) } (ui/plaza.js가 지금 자리·시간·일로 정함)
export function sceneList(ctx) {
  const sc = SCENES[ctx.scene];
  const slots = (sc?.[1] || BASE).map((s, i) => pickSlot(s || BASE[i]));
  if (ctx.scene === 'end') slots[2] = ctx.won ? 113 : 346; // 이김 = 손 좀 풀리네요 · 짐 = 다음엔 안 진다
  if (ctx.scene === 'gacha' && !ctx.legend) slots[1] = pickSlot(BASE[1]); // '전설 떴다'는 전설·신화가 나왔을 때만
  // 👗 근처 사람이 5분 안에 옷을 바꿈 → 3칸 '오늘 옷 예뻐요' (+ 전설 이상을 꼈으면 2칸 '그거 전설이에요?') — 뽑기 뒤·경기 끝엔 안 덮음
  if (ctx.dress && ctx.scene !== 'gacha' && ctx.scene !== 'end') { slots[2] = 336; if (ctx.dress.legend) slots[1] = 128; }
  return { label: (sc?.[0] || '🏠 광장') + (ctx.dress && ctx.scene !== 'gacha' && ctx.scene !== 'end' ? ' · 👗' : ''), list: slots };
}

// 받은 말의 뜻·'콜' 단추 (🙋 2단계): invite = 수락 단추 하나(누르면 그 자리로) · outfitAsk = [예뻐요][음…]
export const meaningOf = (c) => P[c]?.m || 'talk';
export function callButtons(c) {
  const p = P[c];
  if (p?.m === 'invite') return [p.a || 361];
  if (p?.m === 'outfitAsk') return [423, 424];
  return null;
}
// ── 🏓 경기 중 1번 (0-1-1 '경기 중 점수 사이' 줄 + 0-3 표) — pt = game.chatPt | null(경기 전), team = 2대2
export function matchList(pt, team) {
  if (!pt) return { label: '🏓 경기 시작 전', list: [134, 305, 341, 112] };
  const s1 = team ? 132 : 131;
  const s2 = pt.deuce ? 133 : pt.smash ? (pt.mine ? 135 : 136) : pt.rally >= 10 ? 307 : pt.mine ? 143 : 331; // 📣 듀스·스매시·긴 랠리·좋았어/나이스
  const s3 = pt.mp ? 138 : pt.mine ? 137 : 332;
  const s4 = pt.mine ? 140 : 139;
  const label = pt.deuce ? '🔥 듀스' : pt.mp ? '😰 매치 포인트' : pt.mine ? '😎 우리 득점' : '😮 상대 득점';
  return { label, list: [s1, s2, s3, s4] };
}
// 경기 중 쓸 수 있는 분류 (0-3: 탁구 관련만)
export const MATCH_OFF = new Set([4, 5, 8, 0]);

// ── 2번: 받은 말의 뜻 → 4칸 (0-1-1 아래 표)
const ANS = {
  invite: (h) => [P[h.c]?.a || 361, 368, P[h.c]?.r3 || 411, 412],
  accept: () => [432, 433, 427, 434],
  brag: () => [366, 413, 414, 415],
  talk: (h, m) => [m ? 141 : 416, m ? 142 : 417, P[h.c]?.r3 || 418, 365], // 경기 중: 👍 괜찮아요 · 🙏 봐주세요~
  decline: () => [416, 417, 418, 365],
  hi: () => [435, 367, 436, 365],
  bye: () => [419, 420, 421, 422],
  praise: () => [427, 428, 431, 365],
  outfitAsk: () => [423, 424, 425, 426],
  fight: () => [362, 142, 144, 365], // 🔥 가 봅시다·안 봐줘요 → 🔥 콜! · 🙏 봐주세요~ · 😎 저도 안 봐줘요 · 😂 ㅋㅋㅋ
  outfitPraise: () => [427, 428, 429, 430],
};
const NONE = [361, 368, 331, 365], NONE_M = [141, 142, 331, 365];
// heard = { c, nick } | null · match = 경기 중
export const answerList = (heard, match = false) => (heard && P[heard.c] ? (ANS[P[heard.c].m] || ANS.talk)(heard, match) : match ? NONE_M : NONE);
// 받은 '탁구 하자'에 콜 받았을 때만 '준비 눌러 주세요~'가 앞에 (탁구 초대였을 때)
export function answerListFor(heard, match = false) {
  const l = answerList(heard, match);
  if (heard && P[heard.c]?.m === 'accept' && heard.mine && [301, 302, 306, 103, 21, 22, 25].includes(heard.mine)) l[0] = 303;
  return l;
}

// ── 받은 번호·숫자 → 글자 (틀리면 null)
export function phraseText(c, v) {
  if (!Object.hasOwn(P, c)) return null;
  const p = P[c];
  if (!p.n) return typeof p.t === 'string' ? p.t : null;
  if (!Array.isArray(v) || v.length !== p.n.length || !v.every((x, i) => Number.isInteger(x) && x >= p.n[i][0] && x <= p.n[i][1])) return null;
  return p.t(v);
}
// 내가 지금 말할 수 있는 모양: { v, text } 또는 null(숫자가 없음 → 흐리게)
export function myPhrase(c) {
  if (!Object.hasOwn(P, c) || P[c].old) return null;
  const p = P[c];
  if (!p.n) return { v: null, text: p.t };
  const v = p.v?.();
  return v ? { v, text: p.t(v) } : null;
}
// 📍 가리키는 문구: 'me' 내 자리 · 'bubble' 가장 가까운 기포 · 'cat' 가장 가까운 고양이 | null
export const pinOf = (c) => P[c]?.pin || null;
export const phraseHint = (c) => P[c]?.ph || (typeof P[c]?.t === 'string' ? P[c].t : '');

// 🎣 낚시로 잡았을 때 (ui/fishing.js): '방금 ○○ Ocm' + 오늘 잡은 수·최고 기록을 서버에 다시 묻지 않고 더함
export function noteCatch(c, cm) {
  if (c?.kind !== 'fish' || !(cm > 0)) return;
  const i = SPECIES.findIndex((s) => s.id === c.id);
  if (i >= 0) last = { i, cm, t: Date.now() };
  const s = account.chat;
  if (!s) return;
  s.fishN++;
  if (!s.fish || cm > s.fish.cm) s.fish = { id: c.id, cm };
}
// 🏓 내 경기가 끝났을 때 (ui/room.js·hud.js): '경기 끝' 장면 + '랠리 O회'
export function noteMatch(win, rally) { lastMatch = { win: !!win, rally: rally | 0, t: Date.now() }; note(win ? 'win' : 'lose'); /* 💛 주민이 아는 척 (residents/friend.js) */ }
export const lastMatchInfo = () => lastMatch;
