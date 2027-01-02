// 🧭 숨은 단골들 — 누가 · 어디에(place = 찾은 뒤에만 보여 줌) · 무엇을 · 무슨 말 · 보상 (docs/dev/npc.md 3·4·6장, 12/25 사용자 확정). 화면 없음 → 게임·시안·나중에 로컬 가짜 서버가 같이 씀
import { ISLE } from '../island/flag.js';
// quests[i] = [수첩에 적는 부탁, 목표 숫자, 세는 말, 부탁하는 말, 다 했을 때 말]
export const REWARDS = [ // ①~⑤
  { coins: 300 }, { coins: 700, free: 3 }, { coins: 1000, free: 5, item: 'head' }, { coins: 1400, free: 7, item: 'title' }, { coins: 2200, free: 10, item: 'body' }, // 12/27 사용자 확정 (서버 168)
];
export const FOUND = { coins: 100 };
// 모두의 ③ = 겨울 잔치 · 모두의 ⑤ = 완전 정복: 코인 대신 특별한 칭호 (12/25 사용자 확정 — 이름·모양도: 눈 쌓인 글자 · 별자리). 서버 164와 같게
// ask = 김제빵이 부르는 말 · say = 잔치 장면(party.js)에서 차례로 하는 말 (마지막 줄 = 다 같이)
export const PARTY = {
  id: 'party', step: 3, free: 10, name: '겨울 잔치', title: '축제의 주인공', ask: '단골들이 다 온대요! 잔치를 시작해도 될까요?',
  say: [['baker', '다들 와 줬네요! 빵이 아직 따뜻해요.'], ['late', '저… 오늘은 안 늦었죠? 처음이에요.'], ['angler', '빈손으론 못 오지. 제일 큰 놈으로 가져왔네.'], ['butler', '고양이님께서 케이크를 마음에 들어 하십니다.'],
    ['penguin', '펭귄도 빵 먹어요. 진짜 펭귄이라서요.'], ['snowkid', '나 이제 안 숨을래. 여기가 더 따뜻해!'], ['star', '오늘은 하늘보다 여기가 더 반짝이네요.'], ['baker', '모두 당신이 찾아 준 덕분이에요. 자, 다 같이!']],
};
export const MASTER = {
  id: 'master', step: 5, free: 30, name: '모두의 단골', title: '부탁은 저에게', ask: '모두가 당신한테 할 말이 있대요. 잠깐 와 볼래요?',
  say: [['baker', '끝까지 다 들어줄 줄은 몰랐어요.'], ['late', '이제 알람 말고 당신을 믿고 잘게요.'], ['angler', '자네는 이제 손님이 아니야. 여기 사람이지.'], ['butler', '고양이님께서 당신의 무릎을 허락하셨습니다.'],
    ['penguin', '당신한테만 말할게요. 저 사실… 펭귄이에요.'], ['snowkid', '다음엔 내가 술래 할게. 꼭 또 놀자!'], ['star', '별 일곱 개가 이어졌어요. 이 별자리는 당신 거예요.'], ['baker', '부탁할 게 생기면 또 당신한테 갈게요. 자, 다 같이!']],
};
export const PARTIES = { party: PARTY, master: MASTER };

export const NPCS = [
  {
    id: 'baker', name: '김제빵', role: '빵집 주인', map: '광장', place: '김제빵 탁구대', hidden: false,
    grade: 'legend', look: { hat: 'npcf_baker', outfit: 'npcf_baker', face: 'mustache' }, items: { head: '황금 조리모', body: '제빵 명장 조리복' }, title: '빵집 VIP',
    idle: '반죽은 재워 뒀고… 한 판 칠 사람?',
    hello: ['어서 와요! 마침 잘 왔어요.', '겨울 잔치를 열려는데 단골들이 통 안 보여요.', '이 수첩 받아요. 찾으면 안부 좀 전해 주고요.'],
    quests: [
      ['김제빵과 랠리 합쳐 100번', 100, '번', '잔치 전에 몸부터 풀어야죠. 랠리 합쳐서 백 번만!', '반죽보다 손이 먼저 풀렸네요.'],
      ['랠리 합쳐 500번', 500, '번', '오븐이 달궈질 때까지 오백 번 더 쳐 볼까요?', '빵이 다 구워졌는데 몰랐어요. 재밌어서.'],
      ['한 랠리에 60번', 60, '번', '이번엔 끊기면 안 돼요. 한 번에 예순 번.', '와, 숨도 안 쉬고 봤어요. 이 모자는 이제 당신 거예요.'],
      ['랠리 합쳐 1,000번', 1000, '번', '잔칫날 빵 천 개를 구워요. 공도 천 번, 어때요?', '천 번! 팔은 괜찮아요? 저는 안 괜찮아요.'],
      ['한 랠리에 80번', 80, '번', '저도 전력으로 갑니다. 한 번에 여든 번.', '졌어요. 아니, 이겼나? 아무튼 명장은 당신이에요.'],
    ],
  },
  {
    id: 'angler', name: '낚시 영감', role: '섬 뒤편의 터줏대감', map: '광장', place: ISLE ? '섬 북서쪽 끝 절벽 아래 갯바위' : '서쪽 섬 북쪽 끝 절벽 아래 갯바위', hidden: true,
    grade: 'rare', look: { hat: 'npcf_angler', outfit: 'npcf_angler', face: 'happy', beard: true }, items: { head: '미끼 벙거지', body: '낚시 조끼와 가슴 장화' }, title: '물때를 아는 사람',
    idle: '쉿. 물고기가 듣고 있어.',
    hello: ['허, 여길 다 찾아오고. 발소리가 작은 걸 보니 낚시할 줄 아는구먼.', '잔치? 빈손으론 못 가지. 자네가 좀 거들어.'],
    quests: [
      ['물고기 10마리', 10, '마리', '우선 열 마리. 크기는 안 따져.', '손이 비린내를 기억하기 시작했구먼.'],
      ['희귀 물고기 8마리', 8, '마리', '이번엔 귀한 놈으로 여덟. 기포 옆을 노려.', '눈이 좋아졌어. 물이 아니라 물속을 보는구먼.', '전설 물고기도 함께 세요'],
      ['월척 3마리', 3, '마리', '큰 놈 셋. 팔이 아니라 박자로 당기는 거야.', '이 모자, 내가 삼십 년 썼네. 자네한테 더 어울려.'],
      ['전설 물고기 3마리', 3, '마리', '전설이라는 게 있지. 셋이면 나도 믿겠네.', '세 번이면 운이 아니야. 실력이지.'],
      ['대물 1마리', 1, '마리', '마지막이야. 내가 평생 놓친 그놈, 대물 하나.', '그놈이야… 그놈이 맞아. 이 조끼, 이제 자네가 입게.', '월척 12마리를 잡아도 돼요'],
    ],
  },
  {
    id: 'late', name: '지각 대리', role: '오늘도 늦은 회사원', map: '광장', place: '주차 빌딩 경사로 옆 덤불 뒤', hidden: true,
    grade: 'rare', look: { hat: 'npcf_late', outfit: 'npcf_late', face: 'sleepy' }, items: { head: '까치집과 안대', body: '위는 출근 아래는 잠옷' }, title: '5분만 더 대리',
    idle: '드르렁… 네, 부장님… 거의 다 왔습니다…',
    hello: ['헉! 지금 몇 시예요?', '…아, 부장님인 줄 알았잖아요. 저 여기 있는 거 비밀이에요.', '대신 출근 좀 해 주시면 안 돼요?'],
    quests: [
      ['출근길 60초 버티기', 60, '초', '출근길 딱 1분만요. 저는 1분 더 잘게요.', '벌써요? 저는 아직 양말도 못 신었는데.'],
      ['09시 합쳐 10분 달리기', 10, '분', '합쳐서 10분만 달려 주세요. 근무 시간으로 칠게요.', '제 출근 기록이 이렇게 깨끗한 건 처음이에요.'],
      ['퇴근길이나 여행길 60초', 60, '초', '이번엔 집에 가는 길이요. 그건 제가 더 간절해요.', '퇴근의 신이시네요. 안대는 졸업 선물이에요.'],
      ['09시 합쳐 20분 달리기', 20, '분', '밀린 근무가 20분이래요. 나눠서 하셔도 돼요.', '부장님이 저보고 요즘 성실하대요. 찔리네요.'],
      ['네온 출근길 노래 두 바퀴', 306, '초', '야근의 끝, 네온 출근길. 노래가 두 바퀴 돌 때까지만요.', '저 내일부터 일찍 일어날게요. 아마도. 옷은 가지세요.', '한 판에 5분 6초쯤 버티면 돼요'],
    ],
  },
  {
    id: 'butler', name: '고양이 집사', role: '여섯 분을 모시는 몸', map: '광장', place: '남동쪽 절벽 끝 큰 나무 위', hidden: true,
    grade: 'legend', look: { hat: 'npcf_butler', outfit: 'npcf_butler', face: 'sparkle' }, items: { head: '머리 위 낮잠 고양이', body: '집사 연미복' }, title: '고양이님의 집사',
    idle: '목소리를 낮춰 주십시오. 위에서 주무십니다.',
    hello: ['쉿. 머리 위 이분이 방금 잠드셨습니다.', '잔치에 가고 싶지만, 여섯 분의 식사가 먼저입니다.', '손이 모자라니 도와주시겠습니까?'],
    quests: [
      ['서로 다른 고양이 3마리 쓰다듬기', 3, '마리', '우선 세 분께 인사를 드리시지요. 머리부터 천천히.', '세 분 모두 불쾌해하지 않으셨습니다. 대단한 일입니다.'],
      ['고양이 밥 10번', 10, '번', '식사 열 번을 부탁드립니다. 한 분당 한 시간에 한 번입니다.', '그릇이 비었습니다. 최고의 칭찬이지요.'],
      ['고양이 밥 30번', 30, '번', '이제 서른 번입니다. 식사 시간을 외우게 되실 겁니다.', '저분이 당신 머리에도 올라가고 싶어 하십니다.'],
      ['고양이 밥 80번', 80, '번', '여든 번. 집사의 길은 원래 밥그릇의 길입니다.', '이제 발소리만 듣고도 나오시는군요.'],
      ['단짝 고양이 2마리', 2, '마리', '두 분의 단짝이 되어 주십시오. 이건 부탁이 아니라 영광입니다.', '제가 입던 옷입니다. 털은… 떨어지지 않습니다.', '전부터 단짝이면 인정돼요'],
    ],
  },
  {
    id: 'penguin', name: '가짜 펭귄', role: '얼음 클럽의 열한 번째 펭귄', map: '마을', place: '얼음 클럽 펭귄들 사이', hidden: true,
    grade: 'rare', look: { hat: 'npcf_penguin', outfit: 'npcf_penguin', face: 'sweat' }, items: { head: '펭귄 두건', body: '지퍼 펭귄 잠옷' }, title: '진짜 펭귄 아님',
    idle: '꽥? …아니, 펭귄은 뭐라고 울더라.',
    hello: ['꽥꽥. 저는 평범한 펭귄입니다.', '…지퍼 봤어요? 제발 조용히 해 주세요. 여기 노래가 너무 좋단 말이에요.', '의심 안 받게 옆에서 같이 좀 놀아 줘요.'],
    quests: [
      ['얼음 클럽에서 1분 춤추기', 60, '초', '일단 1분만 같이 춤춰요. 둘이면 덜 수상하잖아요.', '아무도 몰라요! 우리 완벽해요!'],
      ['퍽 10골', 10, '골', '펭귄들이 저보고 하키 할 줄 아냐고 물어봐요. 열 골만 대신.', '저 이제 에이스로 소문났어요. 큰일 났다.', '얼음 호수에서 몸으로 부딪쳐 골대에 넣어요'],
      ['노래 한 곡 끝까지 춤추기', 1, '곡', '한 곡을 처음부터 끝까지. 중간에 멈추면 들켜요.', '두건 하나 더 있어요. 써요. 이제 우리 둘 다 펭귄이에요.', '새 노래가 시작될 때부터 춤추고 있어야 해요'],
      ['기차놀이로 3명 기차 만들기', 3, '명', '펭귄은 원래 줄지어 다닌대요. 셋이서 기차 한 번만 만들어 줘요.', '진짜 펭귄들이 줄 서는 법을 배우러 왔어요. 저한테요.', '얼음 호수에서 친구 뒤에 붙어요. 나까지 세 명이면 돼요'],
      ['1분 안에 퍽 4골', 4, '골', '대장 펭귄이 시험을 낸대요. 1분 안에 네 골!', '대장이 처음부터 알고 있었대요. 지퍼 때문에. 이 옷은 당신 거예요.'],
    ],
  },
  {
    id: 'snowkid', name: '눈사람 아이', role: '숨바꼭질 사흘째', map: '마을', place: '동쪽 바닷가 숲 나무 사이', hidden: true, size: 0.76,
    grade: 'legend', look: { hat: 'npcf_snowkid', outfit: 'npcf_snowkid', face: 'blush' }, items: { head: '빨간 양동이', body: '퐁신 눈사람 옷' }, title: '숨바꼭질 챔피언',
    idle: '…….', idle2: '에취!',
    hello: ['…….', '……에취!', '아 들켰다! 사흘이나 버텼는데! 술래가 너예요?', '들켰으니까 이제 나랑 놀아야 돼요. 규칙이에요.'],
    quests: [
      ['눈썰매 3번 타기', 3, '번', '썰매 세 번 타고 오기! 나는 여기서 세고 있을게요.', '하나, 둘, 셋! 진짜 세 번이다!'],
      ['눈사람 2개 완성', 2, '개', '숨을 데가 모자라요. 눈사람 친구 둘만 만들어 줘요.', '우아, 이제 어디 숨었는지 모르겠죠?'],
      ["눈썰매 '힘껏 밀기' 거의 완벽하게 3번", 3, '번', "'출발!' 할 때 딱 맞춰서 밀기. 그거 세 번!", '슈웅! 너무 멋있어서 양동이 줄게요. 하나 더 있어요.'],
      ['눈사람 8개 완성', 8, '개', '눈사람 마을을 만들 거예요. 여덟 개!', '이 정도면 봄까지 안 들켜요.'],
      ['거의 완벽하게 5번 연속', 5, '번', '이거 되면 인정. 완벽하게 밀기 다섯 번 연속!', '인정! 이 옷 입으면 이제 숨바꼭질 챔피언이에요.', '한 번 빗나가면 처음부터 다시 세요'],
    ],
  },
  {
    id: 'star', name: '별 보는 사람', role: '전망대의 밤 손님', map: '마을', place: '꼭대기 전망대 바람막이 뒤', hidden: true,
    grade: 'legend', look: { hat: 'npcf_star', outfit: 'npcf_star', face: 'dots' }, items: { head: '작은 천문대', body: '별자리 망토' }, title: '별을 세는 사람',
    idle: '만 삼백이십… 아, 어디까지 셌더라.',
    hello: ['여기까지 올라온 사람은 오랜만이에요.', '별을 세다 몇 조각 떨어뜨렸어요. 광장까지 굴러간 것 같은데.', '잔치에는 별을 가져가고 싶어요. 도와줄래요?'],
    quests: [
      ['별 조각 5개 줍기', 5, '개', '먼저 다섯 조각. 가까이 가면 반짝여요.', '따뜻하네요. 방금까지 누가 쥐고 있던 것처럼.'],
      ['수수께끼 3곳 찾기', 3, '곳', '별이 떨어진 자리를 수수께끼로 적어 뒀어요. 세 군데예요.', '제 글씨를 알아보다니. 저도 가끔 못 읽는데.', '답인 곳에 가서 잠깐 서 있으면 돼요'],
      ['별 조각 20개 줍기', 20, '개', '스무 조각이면 별자리 하나를 고칠 수 있어요.', '북두칠성이 다시 일곱 개예요. 천문대 하나 나눠 줄게요.'],
      ['어려운 수수께끼 5곳', 5, '곳', '이번 건 어려워요. 저도 답을 잊은 게 하나 있어요.', '그래요, 거기였어요. 오래전에 제가 앉아 있던 자리.', '답인 곳에 가서 잠깐 서 있으면 돼요'],
      ['다른 세 사람의 마지막 부탁 끝내기', 3, '명', '마지막 별은 하늘에 없어요. 세 사람의 가장 어려운 부탁 속에 있죠.', '다 셌어요. 마지막 별은 당신이었네요. 이 망토, 밤에 따뜻해요.'],
    ],
  },
];
// 지금 게임에 나와 있는 사람 (서버 pingpong__npc_open과 같게 — 단계마다 늘어남)
export const OPEN = ['baker', 'late', 'angler', 'butler', 'penguin', 'snowkid', 'star'];
// 진행 세기 (서버 161·163·186 pingpong__npc_rally·pingpong__npc_eval·pingpong__npc_fed와 같은 규칙 — 로컬 가짜 서버가 씀)
// 네온 노래 두 바퀴 = 306초: 첫 바퀴 163.4 + 둘째 바퀴(1.1배) 142.6 — 지각 대리 ⑤ 목표 (서버 186)
export const goalOf = (id, step) => NPC[id]?.quests[step]?.[1] ?? null;
export const rallyCount = (step, n, hits) => Math.min(goalOf('baker', step), step === 2 || step === 4 ? Math.max(n, hits) : n + hits); // ①②④ 합 · ③⑤ 한 랠리
export function runCount(step, n, runs) { // runs = 부탁을 받은 뒤 시작해서 끝낸 09시 판 [{ course, secs }]
  const best = (...cs) => Math.max(0, ...runs.filter((r) => cs.includes(r.course)).map((r) => r.secs)), sum = runs.reduce((t, r) => t + r.secs, 0);
  const v = step === 0 ? best('morning') : step === 2 ? best('evening', 'night') : step === 4 ? best('gaiden') : Math.round(sum * 10) / 600;
  return Math.max(n, Math.min(goalOf('late', step), Math.floor(v)));
}
export const BIG = 88, HUGE = 110, HUGE_ALT = 12, PAL_PTS = 50; // 월척·대물(fishing/rules.js SIZE_TIERS) · 대물 대신 월척 몇 마리 · 단짝 ♥5(cats/rules.js)
export function fishCount(step, n, fish) { // fish = 부탁을 받은 뒤 잡은 물고기 [{ grade, s(크기 점수) }]
  const c = (f) => fish.filter(f).length, big = c((x) => x.s >= BIG);
  const v = step === 0 ? fish.length : step === 1 ? c((x) => x.grade !== 'common') : step === 2 ? big : step === 3 ? c((x) => x.grade === 'legend') : c((x) => x.s >= HUGE) || big >= HUGE_ALT ? 1 : 0;
  return Math.max(n, Math.min(goalOf('angler', step), v));
}
// cats = [{ pts, touch(마지막으로 쓰다듬은 때) }] · at = 부탁을 받은 때. ②③④ 밥은 줄 때마다 하나씩 더함
export const catCount = (step, n, cats, at) => Math.max(n, Math.min(goalOf('butler', step), step === 0 ? cats.filter((c) => c.touch >= at).length : step === 4 ? cats.filter((c) => c.pts >= PAL_PTS).length : n));
// 🏔️ 마을 셋(163): 화면이 '했다'고 알리면 서버가 센다. DID = 단계마다 받는 소식 · GAP = 하나에 걸리는 최소 시간(초) — 서버 pingpong_npc_did와 같게
export const DID = { penguin: ['dance', 'goal', 'song', 'train', 'rush'], snowkid: ['sled', 'snowman', 'push', 'snowman', 'push'], star: ['piece', 'riddle', 'piece', 'riddle', null] };
export const GAP = { dance: 1, goal: 3, song: 100, train: 3, rush: 3, sled: 8, snowman: 25, push: 8, piece: 2, riddle: 3 };
export const DID_OF = Object.fromEntries(Object.entries(DID).flatMap(([id, L]) => L.filter(Boolean).map((k) => [k, id])));
export const PIECES_N = 36; // 별 조각 수 (starData.js)
// r = { step, n, at(받은 때 ms), did(마지막 소식), got: [번호] } 를 고치고 → { status, took } (서버와 같은 규칙)
export function didCount(id, r, kind, v, now) {
  const g = goalOf(id, r.step); if (r.step >= 5 || !r.at || DID[id][r.step] !== kind) return { status: 'skip' };
  if (r.n >= g) return { status: 'ok', took: 1 };
  const fresh = !(r.did >= r.at), since = (now - (fresh ? r.at : r.did)) / 1000, gap = GAP[kind], late = (s) => ({ status: 'fast', wait: Math.max(1, Math.ceil(s)) });
  if (fresh) r.got = [];
  let took = 1;
  if (kind === 'push' && v !== 1) { if (v !== 0) return { status: 'bad' }; if (r.step === 4) r.n = 0; return { status: 'ok', took: 0 }; } // 빗나감: 연속이면 처음부터
  if (kind === 'rush' || kind === 'train') { if (!(v >= 1 && v <= g)) return { status: 'bad' }; const s = (now - r.at) / 1000; if (s < v * gap) return late(v * gap - s); r.n = Math.max(r.n, v); took = v; }
  else if (kind === 'piece' || kind === 'riddle') { if (!(v >= 0 && v < (kind === 'piece' ? PIECES_N : g))) return { status: 'bad' }; if (r.got.includes(v)) return { status: 'ok', took: 1 }; if (since < gap) return late(gap - since); r.got.push(v); r.n = Math.min(g, r.got.length); }
  else { if (!(v >= 1 && v <= 60) || ((kind === 'push' || kind === 'song') && v !== 1)) return { status: 'bad' }; if (since < gap) return late(gap - since); took = Math.min(v, Math.floor(since / gap)); r.n = Math.min(g, r.n + took); }
  r.did = now; return { status: 'ok', took };
}
export const starCount = (n, others) => Math.max(n, Math.min(goalOf('star', 4), others)); // 별 ⑤ = 다른 단골 중 마지막 부탁까지 끝낸 사람 수 (전에 끝냈어도)
export const NPC = Object.fromEntries(NPCS.map((n) => [n.id, n]));
// 잔치를 열 수 있나 → 'party' | 'master' | null. m = account.npc(진행) · got = 받았나 { party, master }(서버에 164가 없으면 null) · ids = 나와 있는 사람
export const allStep = (m, ids, step) => ids.filter((id) => (m?.[id]?.step || 0) >= step).length;
export const partyReady = (m, got, ids = OPEN) => (got && m && [PARTY, MASTER].find((e) => !got[e.id] && ids.length > 0 && allStep(m, ids, e.step) === ids.length)?.id) || null;
export const fmt = (n) => Number(n).toLocaleString('ko-KR');
