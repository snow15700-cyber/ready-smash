// 💬 AI 대화 공통 규칙 (docs/dev/residents.md 7-5) — 브라우저(chat.js)·서버 함수(api/resident.js)·내 PC(scripts/ai-local.mjs)·가짜 서버(localServer.js)가 같이 씀. 불러오는 것 없음
export const AI_IDS = ['caster']; // AI와 이야기할 수 있는 주민 (나머지는 4단계)
export const MAX_Q = 60, MAX_A = 80, MAX_TIP = 16, DAY_TURNS = 30, HIST = 4; // 내 글 · 대답 · 추천 말 글자 수, 하루 마디, 같이 보내는 앞 대화 수
export const MONTH_USD = 10, EST_USD = 0.004; // 한 달 한도 · 대답 전에 미리 잡아 두는 값(끝나면 진짜 값으로 바꿈) — SQL 200과 같게

// 처음 보이는 추천 말 · AI가 못 할 때 대신 하는 말. {이름} = 닉네임 자리(friend.js fill)
export const TIPS = { caster: ['지금 나 어때 보여요?', '오늘 경기 중계해 줘요', '마이크는 왜 들고 다녀요?'] };
export const LINES = {
  caster: {
    tired: '아~ 목이 쉬었습니다! 오늘 {이름} 선수랑 얘기해서 좋았어요. 내일 또 봐요!', // 하루 30마디 끝 · 이번 달 한도 · 꺼짐
    fail: '아~ 마이크가 잠깐 나갔습니다! 다시 한번 말씀해 주시죠!', // AI가 대답을 못 함 (마디 수는 안 줄어듦)
    ban: '아~ 그 말은 중계할 수 없습니다! 다른 이야기 가시죠!', // 금칙어
    info: '잠깐! 연락처 같은 건 적지 마세요! 방송 사고입니다!', // 전화번호·메일
    hard: '잠깐 마이크를 내려놓을게요. 많이 힘들었겠어요. 혼자 견디지 않아도 돼요.', // 정말 힘들다는 말
  },
};
// 도움받을 곳 (24시간 전화)
export const HELP = [['109', '자살예방 상담전화'], ['1577-0199', '정신건강 위기상담전화']];

const flat = (s) => String(s || '').toLowerCase().replace(/[\s_.,\-~!?*0-9]/g, '');
// 닉네임 금칙어(86번 SQL)에 대화용을 더함. 운영자·관리자는 말해도 됨
const BAD = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져', '섹스', '보지', '자지', '야동', '강간', '창녀', '느금마', '니애미', 'fuck', 'shit', 'bitch', 'sex'];
const OKAY = /보지(?=마|말|않|못|도|는|를|만|요|그)|자지(?=마|말|않|못|도|는|를|만|요|러지)|(?:아기|고양이|강아지|곰|토끼)새끼|새끼손/g; // '쳐다보지 마'·'잠을 자지 못해'·'새끼 고양이'는 괜찮음
export const isBad = (s) => { const f = flat(s).replace(/새끼(?=고양이|강아지|펭귄)/g, '').replace(OKAY, ''); return BAD.some((w) => f.includes(w)); };
export const hasInfo = (s) => /\d{2,4}[-. ]?\d{3,4}[-. ]?\d{4}|\d{6}[- ]?[1-4]\d{6}|[\w.+-]+@[\w-]+\.\w/.test(String(s || ''));
// 정말 위험한 말만: AI에 안 보내고 바로 도움받을 곳을 보여 줌. '배고파 죽겠다' 같은 말은 안 걸림. 나머지 힘든 말은 AI가 가려서 진지하게(serious)
//  (자살·자해는 띄어쓰기를 살려서 봄 — 붙이면 '혼자 살아요'·'혼자 해요'·'자, 해설해 줘요'가 걸림)
export const isHard = (s) => /(?:^|[^가-힣])(?:자살|자해(?!설))|(?:자살|자해)(?:하고|할|했|하려|충동|생각|시도)/.test(String(s || '').replace(/[혼투각]자(?:살|해)/g, '').replace(/자해설/g, ''))
  || /죽고싶|죽어버리고싶|죽어버릴|(?:그냥|확|나|내가)죽을까|죽는게(?:나|낫)|살기싫|살고싶지않|살이유가없|사라지고싶|없어지고싶|목숨을끊|뛰어내리고싶/.test(flat(s));
// 보내기 전 검사 → '' | 'bad' | 'hard' | 'ban' | 'info'
export function check(text) {
  const t = String(text ?? '').trim();
  if (!t || [...t].length > MAX_Q) return 'bad';
  return isHard(t) ? 'hard' : isBad(t) ? 'ban' : hasInfo(t) ? 'info' : '';
}
export const cut = (s, n) => { const a = [...String(s ?? '').replace(/\s+/g, ' ').trim()]; return a.length > n ? a.slice(0, n - 1).join('').trimEnd() + '…' : a.join(''); };
