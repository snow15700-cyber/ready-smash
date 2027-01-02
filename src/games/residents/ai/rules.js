// 💬 AI 대화 공통 규칙 (docs/dev/residents.md 7-5) — 브라우저(chat.js)·서버 함수(api/resident.js)·내 PC(scripts/ai-local.mjs)·가짜 서버(localServer.js)가 같이 씀. 불러오는 것 없음
export const AI_IDS = ['caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet', 'baker']; // AI와 이야기할 수 있는 주민
export const MAX_Q = 60, MAX_A = 80, MAX_TIP = 16, DAY_TURNS = 30, HIST = 4; // 내 글 · 대답 · 추천 말 글자 수, 하루 마디, 같이 보내는 앞 대화 수
export const MONTH_USD = 10, EST_USD = 0.004; // 한 달 한도 · 대답 전에 미리 잡아 두는 값(끝나면 진짜 값으로 바꿈) — SQL 200과 같게

// 💛 기억(잠가서 계정에, box.js)·친해지기(SQL 201): 메모 글자 수 · 주민마다 몇 줄 · 아는 사이·단짝이 되는 만난 날 수
export const MAX_MEMO = 30, MEMOS = 5, KNOWN_DAYS = 3, BEST_DAYS = 10;
export const tierOf = (days) => (days >= BEST_DAYS ? 2 : days >= KNOWN_DAYS ? 1 : 0);
// 처음 보이는 추천 말 · AI가 못 할 때 대신 하는 말. {이름} = 닉네임 자리(friend.js fill)
export const TIPS = {
  caster: ['지금 나 어때 보여요?', '오늘 경기 중계해 줘요', '마이크는 왜 들고 다녀요?'],
  master: ['고민이 하나 있어요', '서브는 언제 넣어요?', '명언 하나 해 줘요'],
  sleuth: ['지금 무슨 사건이에요?', '저 수상해 보여요?', '단서 찾았어요'],
  courier: ['길 알려 드릴까요?', '상자에 뭐 들었어요?', '오늘 몇 개 배송했어요?'],
  granny: ['핫초코 한 잔 주세요', '오늘 좀 지쳤어요', '할머니 얘기 해 줘요'],
  singer: ['신곡 들려주세요', '이름이 진짜예요?', '제 얘기로 노래해 줘요'],
  reporter: ['오늘 특종이 뭐예요?', '제보할 게 있어요', '저 인터뷰해 주세요'],
  poet: ['시 한 편 읊어 줘요', '지금 자는 거예요?', '잠 잘 오는 법 있어요?'],
  baker: ['오늘은 무슨 빵이에요?', '저 오늘 좀 지쳤어요', '탁구 잘 치는 법 있어요?'],
};
export const LINES = {
  caster: {
    tired: '아~ 목이 쉬었습니다! 오늘 {이름} 선수랑 얘기해서 좋았어요. 내일 또 봐요!', // 하루 30마디 끝 · 이번 달 한도 · 꺼짐
    fail: '아~ 마이크가 잠깐 나갔습니다! 다시 한번 말씀해 주시죠!', // AI가 대답을 못 함 (마디 수는 안 줄어듦)
    ban: '아~ 그 말은 중계할 수 없습니다! 다른 이야기 가시죠!', // 금칙어
    info: '잠깐! 연락처 같은 건 적지 마세요! 방송 사고입니다!', // 전화번호·메일
    hard: '잠깐 마이크를 내려놓을게요. 많이 힘들었겠어요. 혼자 견디지 않아도 돼요.', // 정말 힘들다는 말
  },
  master: {
    tired: '오늘은 말이 가득 찼네. 남은 이야기는 내일 듣겠네.',
    fail: '잠시 졸았… 아니, 명상했네. 다시 말해 주겠나.',
    ban: '그 말은 바람에 흘려보내세. 다른 이야기를 하게.',
    info: '그런 것은 함부로 적는 게 아닐세. 넣어 두게.',
    hard: '자네, 많이 힘들었겠네. 혼자 견디지 않아도 되네.',
  },
  sleuth: {
    tired: '오늘 수사는 여기까지. 내일 이어서 듣지!',
    fail: '이런, 수첩을 떨어뜨렸군. 다시 말해 줄래?',
    ban: '그 말은 증거로 안 받아. 다른 얘기 하자고.',
    info: '쉿! 그런 정보는 아무한테도 주지 마.',
    hard: '추리는 그만할게. 많이 힘들었겠다. 혼자 견디지 않아도 돼.',
  },
  courier: {
    tired: '앗, 오늘 배송 마감이에요! 내일 또 얘기해요!',
    fail: '앗, 방금 말씀을 떨어뜨렸어요! 한 번만 더요!',
    ban: '그 말은 반송할게요! 다른 얘기 해요!',
    info: '앗, 그런 건 적으면 안 돼요! 저 잃어버려요!',
    hard: '잠깐 상자 내려놓을게요. 많이 힘드셨죠. 혼자 견디지 않아도 돼요.',
  },
  granny: {
    tired: '오늘은 얘기 많이 했다. 목 아프겠어. 내일 또 와.',
    fail: '아이고, 귀가 어두워서. 다시 한번 말해 줄래?',
    ban: '그런 말은 입 아파. 따뜻한 얘기 하자.',
    info: '그런 건 아무한테나 적어 주는 거 아니야. 넣어 둬.',
    hard: '많이 힘들었구나. 혼자 견디지 않아도 돼. 여기 같이 있자.',
  },
  singer: {
    tired: '오늘 공연은 여기까지예요! 내일 또 얘기해요!',
    fail: '앗, 기타 줄이 튕겨서 못 들었어요! 한 번만 더요!',
    ban: '그 말은 가사로 못 써요. 다른 얘기 해요!',
    info: '앗, 연락처 같은 건 적지 마세요! 소중한 거잖아요!',
    hard: '잠깐 기타 내려놓을게요. 많이 힘드셨겠어요. 혼자 견디지 않아도 돼요.',
  },
  reporter: {
    tired: '오늘 수첩이 꽉 찼어요! 내일 이어서 취재할게요!',
    fail: '앗, 연필이 부러졌어요! 다시 한번 말씀해 주세요!',
    ban: '그 말은 기사로 못 냅니다! 다른 소식 없나요?',
    info: '잠깐! 그런 정보는 저한테도 비밀로 하셔야 해요!',
    hard: '수첩은 덮을게요. 많이 힘드셨죠. 혼자 견디지 않아도 돼요.',
  },
  poet: {
    tired: '오늘 말을… 다 썼어요… 내일… 또 얘기해요…',
    fail: '아… 깜빡 졸았어요… 다시 말해 줄래요…?',
    ban: '그 말은… 꿈자리가 사나워요… 다른 얘기 해요…',
    info: '그런 건… 적으면 안 돼요… 꼭 간직해요…',
    hard: '저 지금 깨어 있어요. 많이 힘들었겠어요. 혼자 견디지 않아도 돼요.',
  },
  baker: {
    tired: '오늘 반죽은 다 썼어요. 내일 새로 해 둘게요. 또 오세요.',
    fail: '앗, 오븐 소리에 못 들었어요. 한 번만 더 말해 줄래요?',
    ban: '그 말은 반죽에 못 넣겠어요. 다른 얘기 해요.',
    info: '그런 건 적지 마세요. 소중한 건 꼭 넣어 두셔야죠.',
    hard: '손 멈추고 들을게요. 많이 힘드셨겠어요. 혼자 견디지 않아도 돼요.',
  },
};
// 도움받을 곳 (24시간 전화)
export const HELP = [['109', '자살예방 상담전화'], ['1577-0199', '정신건강 위기상담전화']];

const flat = (s) => String(s || '').toLowerCase().replace(/[\s_.,\-~!?*0-9]/g, '');
// 닉네임 금칙어(86번 SQL)에 대화용을 더함. 운영자·관리자는 말해도 됨
const BAD = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져', '섹스', '보지', '자지', '야동', '강간', '창녀', '느금마', '니애미', 'fuck', 'shit', 'bitch', 'sex'];
const OKAY = /(?<=[혀해펴려러워써쳐겨켜져아어와])보지|보지(?=마|말|않|못|도|는|를|만|요|그)|자지(?=마|말|않|못|도|는|를|만|요|러지)|(?:아기|고양이|강아지|곰|토끼)새끼|새끼손/g; // '맞혀 보지'·'살펴보지'·'쳐다보지 마'·'잠을 자지 못해'·'새끼 고양이'는 괜찮음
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
// 사용자 1/2 '다 적어': 이름·회사·사는 곳·종교·정치·힘들었던 일도 적음. 훔쳐 가면 바로 피해가 나는 것만 안 적음 = 비밀번호·계좌·카드 (전화번호·메일·주민번호는 hasInfo)
const SECRET = /비밀번호|비번|패스워드|계좌번호|카드번호|\d[\d\s-]{7,}\d/;
// AI가 적은 메모 → { memo, line } | null. line = 다른 날 먼저 꺼낼 말
export function cleanMemo(memo, line) {
  const m = String(memo ?? '').replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim(), l = String(line ?? '').replace(/\s+/g, ' ').trim();
  return m && l && [...m].length <= MAX_MEMO && [...l].length <= MAX_A && ![m, l].some((t) => isHard(t) || isBad(t) || hasInfo(t) || SECRET.test(t)) ? { memo: m, line: l } : null;
}
// 적어 둔 것 바꾸기(서버 함수·가짜 서버 같이): add 새 메모 · told 꺼냈음 · del 지우기 → 새 목록 | null(바뀐 것 없음). 한 줄 = { id, memo, line, day(한국 날짜 번호), told }
export const kstDay = (ms) => Math.floor((ms + 324e5) / 864e5);
export function editMemos(L, act, v, day) {
  if (act === 'add') return !v || L.some((x) => x.memo === v.memo) ? null : [...L, { id: Math.max(0, ...L.map((x) => x.id)) + 1, memo: v.memo, line: v.line, day, told: false }].slice(-MEMOS);
  const x = L.find((q) => q.id === +v); return !x ? null : act === 'del' ? L.filter((q) => q !== x) : act === 'told' && !x.told ? L.map((q) => (q === x ? { ...q, told: true } : q)) : null;
}
export const showMemos = (L, day) => L.map((x) => ({ id: x.id, memo: x.memo, line: x.line, told: !!x.told, old: x.day < day })); // old = 다른 날 적은 것
