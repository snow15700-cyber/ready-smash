// 📦 쉿, 낚시 금지 — 숫자와 자리 (docs/dev/stealth-fishing.md). ⚙️ 해 보고 맞출 숫자는 모두 여기 한 곳. three 없음
// 좌표 = 광장 [x, z] m (북 = −z) · 방향 yaw: 앞 = (−sin, −cos), + = 왼쪽
export const START = [-6.6, 43.4]; // 횟집 옆 빈 상자 자리 (횟집 문 앞에서 3.5m 서쪽)
export const START_YAW = -Math.PI / 2;
export const SPOTS = [[9.3, 11.2], [22.6, 8.5], [-2.3, 5.9], [-6, -2.9], [2.6, -17.9], [17.5, -20]]; // 낚시 자리 6곳 (남·동남·서남·서·북·북동)
export const REACH = 1.7; // 이만큼 가까이 가면 도착
// 🎣 꾹 눌러 감기: 다 감는 시간(초) · 손을 놓으면 1초에 이만큼 풀림 · 물가에서 찌까지 (m)
export const REEL = { sec: 6, slip: 0.22, box: 0.1, cast: 3.2 };
// 🎣 한 마리 더 (사용자 1/2: 오래 낚을수록 더 많이, 더 위험하게). 물가를 떠나기 전까지 max마리. 배열 = 지금 든 마릿수에 따라
export const GREED = {
  max: 5, worth: [12, 30, 80], big: [0, 0.25, 0.4, 0.55, 0.75], // 마리 값(작은 것·큰 것·순자) · 다음 그림자가 큰 놈일 확률
  combo: [0, 1, 1.25, 1.6, 2.1, 3], // 모두 무사히 가져가면 합계에 곱함
  splash: [0, 0, 9, 12, 15, 20], // n번째를 낚아 올릴 때 첨벙 소리가 들리는 거리(m)
  // 빠르기 = 광장 걷기 5m/s의 몇 배 (0.1 단위): 살금살금 2.5 · Shift 뛰기 5 · 상자 1.5. 물고기가 늘면 느려짐
  walk: [0.5, 0.5, 0.5, 0.4, 0.4, 0.3], run: [1, 1, 0.9, 0.8, 0.8, 0.7], box: [0.3, 0.3, 0.3, 0.3, 0.2, 0.2], eye: [1, 1, 1.1, 1.2, 1.35, 1.5], // 무거워 느려지고, 비린내에 경비가 예민해짐
  bigSec: 1.4, // 큰 놈은 감는 시간이 이만큼 배로
};
// 🎡 등급 룰렛: 이만큼 감으면 멈추며 등급이 드러남(0~1) · 도는 바퀴 수 · edge = 칸 가장자리에서 몇 도 안에 멈추나(가운데엔 안 걸림) · over = 그중 겨우 넘어온 쪽의 몫 · 칸 무늬를 몇 번 되풀이하나
export const WHEEL = { stop: 0.5, spins: 4, edge: [2.5, 6], over: 0.7, turns: 3 };
export const worthOf = (fish) => fish.length && Math.round(fish.reduce((a, b) => a + GREED.worth[b], 0) * GREED.combo[fish.length]);
// 🐟 신선도 0~100: 차에 치이면 · 쫓기며 움직이면 1초에 · 정한 시간이 지나면 1초에 · 별 3개·2개 기준
export const FRESH = { car: 40, chase: 2, decay: 0.8, star3: 80, star2: 50 };
// 🚗 차: 이 거리 안에서 다가오면 빵빵 · 넘어져 있는 시간(초) · 일어난 뒤 안 치이는 시간 · 튕겨 나가는 거리 · 부딪힌 소리가 들리는 거리(m)
export const CAR = { horn: 15, down: 2, safe: 1.5, throw: 2.8, loud: 30 };
// 경비는 호숫가부터: 이보다 남쪽(횟집·찻길)은 순찰 중에 안 봄·안 들음 (쫓거나 살피러 나온 뒤에는 봄)
export const CALM_Z = 24;

export const ME = {
  still: 0.25, // 이 빠르기(m/s) 아래면 '가만히'
  settle: 0.12, // 멈추고 이만큼(초) 지나면 가만히 있는 상자로 봄
};
export const GUARD = { // 걷는 빠르기 m/s (나: 살금살금 2.5 · 뛰기 5)
  walk: 2, look: 2.6, search: 2.9, chase: 5.1, // 추격은 나보다 아주 조금 빠름 → 곧게만 달리면 결국 잡힘
  range: 11, half: 0.56, // 보는 거리 m · 부채꼴 반각(rad, 약 32도)
  chaseRange: 14, chaseHalf: 0.8,
  near: 0.3, far: 1.8, // '?'가 다 차는 시간(초): 코앞 / 보는 끝
  side: 1.2, sideR: 0.6, sideT: 2.6, // 👀 옆눈: 부채꼴 바깥으로 이 각(rad, 약 69도)까지 흐리게 봄 · 보는 거리의 몇 배까지 · 차는 시간이 몇 배 느린가
  back: 2.6, backT: 0.9, // 등 뒤·옆도 이 거리(m) 안이면 기척을 느낌 · 다 차는 시간(초)
  noise: 15, wall: 0.6, loud: 6, noiseT: 0.45, // 뛰는 소리가 들리는 거리(m) · 벽 너머면 몇 배 · 이 안이면 바로 '!' · 더 멀면 이 시간(초)에 '?'가 거의 참
  runSeen: 3, // 뛰는 모습이 보이면 '?'가 이만큼 빨리 참
  boxed: 0.7, // 움직이는 상자는 이만큼만 수상함
  cool: 0.3, hold: 0.8, // 안 보이면 1초에 이만큼 줄어듦 · 줄기 전 기다림(초)
  ask: 0.3, // '?'가 이만큼 차면 멈춰 서서 보러 옴
  sense: 0.4, // 추격 중 놓친 뒤 이만큼(초)은 어디로 갔는지 앎 (모퉁이 바로 뒤)
  startle: 0.5, // '!' 뒤 놀라서 멈칫하는 시간(초) = 달아날 틈
  grab: 1.05, // 잡는 거리 m
  searchT: 6, // 놓친 뒤 둘레를 뒤지는 시간(초)
  shout: 16, // 한 명이 '!' 하면 이 거리 안의 동료도 보러 옴 (m)
};
// 🚨 경계 태세: 한 번 쫓기고 나면 이만큼(초) 모두 예민함 (쫓기는 동안은 안 줄고, 또 들키면 처음부터)
export const ALERT = { sec: 60, /* 편마다 다름 = EPISODES의 alert */ eye: 1.3, walk: 1.25, range: 2 };
// 💨 숨찬 아저씨: run초 쫓으면 rest초 동안 허리 숙여 헉헉 (그동안 아무것도 못 봄)
export const PUFF = { run: 7, rest: 3 };
// 🐟 던지기(Q): 나를 쫓거나 찾는 경비가 reach m 안일 때. 물고기 = 주워서 가까운 물가에 놓아주고 옴(길어도 max초) · 와사비(물고기가 없는 편) = 눈이 매워 sting초 못 봄 · fly = 날아가는 시간
export const TOSS = { reach: 10, fly: 0.45, sting: 5, pick: 1, free: 1.2, max: 14 };
// 가만히 있는 상자도 수상함: 트인 자리면 보러 와서 들춤 = 잡힘. 벽·나무·의자 옆(beside m 안)이면 그냥 짐인 줄 앎
export const BOXED = { beside: 1.15, see: 8, open: 1.4, perM: 0.22, close: 3, closeT: 5, peek: 1.6, skip: 14 };
// see = 트인 상자가 눈에 띄는 거리 · open + perM×거리 = 수상함이 다 차는 시간 · close·closeT = 벽 옆이라도 코앞이면 · peek = 앞에서 들여다보는 시간(이때 도망) · skip = 한 번 확인한 짐은 이만큼(초) 신경 안 씀

// 순찰 길 (오감). 물가(water)는 이번에 갈 곳에서 가까운 점 앞뒤 BEAT만큼
export const PATROL = [[14, -22.6], [6, -21.6], [-2, -18.5], [-7, -13], [-8.4, -5], [-8.4, 4], [-4.6, 9.4], [0, 11.5], [10, 14.4], [21, 13], [30, 7.4]];
export const BEAT = 2; // 편에 beat가 있으면 그 값 (1 = 좁게 지켜서 자주 지나감)
export const POSTS = { // 맡은 길
  gate: [[-7.1, 14.5], [-3.5, 13], [4, 15], [12, 15.6]], // 길목 = 안쪽 바다 들머리
  north: [[-7, -13], [-2, -18.5], [6, -21.6], [14, -22.6]], // 빵집 가는 북쪽 물가
  shore: [[-4.6, 9.4], [-8.4, 4], [-8.4, -5], [-7, -13]], // 서쪽 물가
  west: [[-8.4, 17.5], [-16.5, 14], [-22, 7], [-27.8, 1.4]], // 부동산 가는 길
  yard: [[-35, -1.6], [-28.4, 0.6], [-22.5, -1]], // 부동산 앞
  stairs: [[-10, 36.8], [8, 36.8]], // 🪜 횟집 앞 가운데 계단 위 (동쪽 계단 x 20은 비움: 8보다 동쪽으로 늘리면 거기까지 봄)
  stairs2: [[-1, 36.8], [10, 36.8], [22.5, 36.8]], // 두 계단 사이
  museum: [[24, -23], [28, -19], [33, -17]], // 역사관 앞
};
// 📦 상자 씌우기 (어려운 편): 등 뒤 reach m 안에서 E → sec초 동안 허우적댐, 그동안 나는 상자가 없음 · backT = 이 편들에서 바로 등 뒤 기척이 다 차는 시간(초, 살금살금일 때)
export const COVER = { sec: 20, reach: 1.6, backT: 2.8 };
// 🐈 고양이: 짐 냄새를 맡는 거리 m · 빠르기 m/s · 따라붙는 거리 · 첫 울음·다음 울음까지(초) · 울음이 경비에게 들리는 거리 · 가만히 있는 상자에 싫증 나는 시간 · 딴청 피우는 시간 · 놓치는 거리
export const CAT = { smell: 9, speed: 3.3, near: 1.3, first: 2.5, again: 5.5, loud: 12, bored: 4, rest: 16, lose: 15 };
// 🏠 경비 초소 (사용자 1번 고름: 빵집 옆 물가). 광장에 늘 서 있음 (piles.js). to = 10편에서 회를 내려놓는 곳
export const POST = { at: [24, -21.4], yaw: 0.3 + Math.PI, to: [24.6, -19.5] };
// stairRest = 그 경비가 길 끝에서 딴짓하는 시간(없으면 rest) · stair = 🪜 물고기를 다 낚은 뒤에만 계단 위에 나타나는 경비의 길. 이 경비만 CALM_Z 남쪽도 봄
// 📖 편 (모두 10편). stops = 차례로 갈 곳들(mid = 지나가기만 하면 저장, 잡히면 거기서 다시) · siren = 처음부터 끝까지 경계 태세 · sunja = 순자: 잡는 순간 모두 추격, 잡히면 그 순간부터 다시 · need = 이만큼 낚아야 돌아감 · lift = 벽 옆 상자도 코앞에서 이만큼(초) 보면 들춤 · cover = 상자 씌우기 횟수 · cats = 고양이 자리 · job both = 낚아서 바로 to로 · job: steal = 낚아서 횟집으로 · give = 회를 가게 문 앞까지 · eye = '?'가 차는 빠르기 배수 · grace = 이 시간(초)이 지나면 신선도가 저절로 떨어짐(0 = 안 떨어짐) · rush = 차 빠르기 배수
export const EPISODES = [
  { name: '빈 상자', note: '물고기 한 마리를 횟집으로', job: 'steal', spots: [0, 1, 2, 3], posts: ['water'], eye: 1.3, walk: 1.1, range: 12, beat: 3, grace: 0, rush: 1 },
  { name: '첫 손님', note: '회 한 접시를 빵집으로', job: 'give', place: '빵집', to: [18.7, -23], posts: ['gate', 'shore', 'north'], eye: 1.1, walk: 1, range: 11, grace: 0, rush: 1 },
  { name: '빨간불', note: '찻길을 건너 부동산으로', job: 'give', place: '부동산', to: [-29.8, -3.1], posts: ['west', 'yard'], eye: 1.6, walk: 1.3, range: 13.5, grace: 180, rush: 1.5 },
  { name: '수상한 상자', note: '물고기 두 마리를 횟집으로', job: 'steal', need: 2, spots: [0, 1, 2, 3], posts: ['water'], eye: 1.3, walk: 1.2, range: 12, beat: 2, grace: 165, rush: 1, lift: 6, cover: 1, stair: 'stairs', stairRest: 5 },
  { name: '냄새', note: '회를 명예의 전당으로', job: 'give', place: '명예의 전당', to: [6.2, -22.4], posts: ['gate', 'north'], eye: 1.5, walk: 1.2, range: 12.5, grace: 150, rush: 1, lift: 7, cover: 1, cats: [[-9, 1]] },
  { name: '두 개의 그림자', note: '물고기를 구해 역사관으로', job: 'both', place: '역사관', to: [29.2, -20.3], spots: [0, 1], posts: ['water', 'museum'], eye: 1.8, walk: 1.3, range: 13.5, beat: 2, grace: 150, rush: 1.3, lift: 6, cover: 2 },
  { name: '먼 길', note: '가까운 위험한 길, 먼 안전한 길', job: 'give', place: '뽑기방', to: [-8, -6.4], posts: ['gate', 'shore'], eye: 1.3, walk: 1.1, range: 12, grace: 180, rush: 1.5, lift: 7, cover: 2, cats: [[-21, 4]] },
  { name: '비상 경계', note: '두 집에 연달아 배달', job: 'give', stops: [{ place: '옷장', to: [-4.3, -16.1] }, { place: '빵집', to: [18.7, -23] }], posts: ['gate', 'north', 'water'], eye: 1.2, walk: 1, range: 11.5, grace: 120, rush: 1.3, lift: 7, cover: 3, siren: true },
  { name: '순자', note: '호수에서 순자를 데려오기', job: 'steal', sunja: true, spots: [4], posts: ['gate', 'water'], eye: 1.1, walk: 1, range: 11, beat: 1, grace: 120, rush: 1.3, lift: 7, cover: 2, stair: 'stairs2' },
  { name: '마지막 한 접시', note: '경비 초소로 화해의 회를', job: 'give', stops: [{ place: '명예의 전당 옆 짐더미', to: [0.4, -23.6], mid: true }, { place: '경비 초소', to: POST.to }], posts: ['gate', 'north', 'museum'], eye: 1.8, walk: 1.2, range: 13, grace: 90, rush: 1.5, lift: 6, cover: 3, cats: [[-9, 1]], host: true },
];
// 뒤로 갈수록 (사용자 확정): rest = 순찰 길 양 끝에서 딴짓하는 시간 · alert = 들킨 뒤 경계 태세(초) · wasabi = 와사비 개수 (물고기를 던질 수 있는 편은 0)
EPISODES.forEach((L, i) => Object.assign(L, { rest: i < 3 ? 4 : i < 7 ? 3 : 2, alert: i < 3 ? 20 : i < 7 ? 40 : 60, wasabi: L.job !== 'give' && !L.sunja ? 0 : i < 3 ? 2 : 1 }));
// 📦 짐더미 7곳 [x, z, 모양(0 나무통 · 1 궤짝), 방향] (사용자 1/2 고름: 1번 탁구대 옆은 뺌). 광장에 늘 서 있음 (piles.js)
// ⚠️ [-7, 20] 둘레는 비워 두기: 길 찾기(island/nav.js)가 거기서부터 갈 수 있는 땅을 셈 · 찻길 가운데에서 3.5m 밖
export const COVERS = [[5, 18.5, 0, 0.3], [-4, 22.5, 1, -0.5], [-12, 7.5, 0, 1.2], [-8.5, -11.2, 1, 0.1], [2, -24, 0, -0.4], [-19, 10, 1, 0.7], [-29.5, 9, 0, 0]];
export const SAY = { // 임시 대사
  ask: ['음?', '거기 누구야?', '방금 뭐였지?'], box: ['웬 상자야?', '이런 데 상자가 있었나?'], none: ['기분 탓인가', '잘못 봤나 보네'], fine: ['그냥 짐이네', '누가 두고 갔나'], lift: ['여기 있었구나!', '상자에 발이 달렸네!'],
  chase: ['거기 서!', '낚시 금지라니까!'], lost: ['어디로 갔지?', '분명히 이쪽이었는데'], give: ['놓쳤네', '다음엔 안 봐준다'], grab: ['잡았다!'], hear: ['무슨 일이야?', '저쪽이다!'], step: ['누가 뛰어?', '발소리가 났는데'], crash: ['무슨 소리야?', '찻길 쪽인데?'], splash: ['물소리가 났는데?', '누가 물장난이야?'], cover: ['앞이 안 보여!', '누가 불 껐어?'], free: ['누구 짓이야!', '이 상자, 낯이 익은데?'], friend: ['거기서 뭐 하는 거야!'], cat: ['웬 고양이지?', '고양이가 왜 울어?'], sunja: ['순자야!!', '우리 순자를!', '순자를 놔줘!'], puff: ['헉... 헉...', '아이고, 숨차...'], rest: ['하아암...', '물 참 좋다', '오늘도 조용하네'], fish: ['어이쿠, 물고기!', '얘가 왜 여기 있어!'], bye: ['잘 가라', '다신 잡히지 마라'], sting: ['아이고 매워!', '내 눈!'], meow: ['야옹', '미야아옹', '냐앙'],
};
/* 🎙️ 사용자가 녹음한 경비 목소리(1/1, voice/*.mp3): 대사 → 파일. 한 상황에 녹음된 말이 있으면 그 말만 씀. */
export const VOICE = { '음?': 'ask0', '거기 누구야?': 'ask1', '방금 뭐였지?': 'ask2', '거기 서!': 'chase1', '낚시 금지라니까!': 'chase2', '잡았다!': 'grab', '여기 있었구나!': 'lift', '앞이 안 보여!': 'cover1', '누가 불 껐어?': 'cover2', '어디로 갔지?': 'lost', '다음엔 안 봐준다': 'give', '기분 탓인가': 'none', '그냥 짐이네': 'fine', '무슨 소리야?': 'hear', '물소리가 났는데?': 'splash', '순자야!!': 'sunja1', '순자를 놔줘!': 'sunja2',
  '헉... 헉...': 'puff1', '아이고, 숨차...': 'puff2', '하아암...': 'rest1', '물 참 좋다': 'rest2', '오늘도 조용하네': 'rest3', '어이쿠, 물고기!': 'fish1', '얘가 왜 여기 있어!': 'fish2', '잘 가라': 'bye1', '다신 잡히지 마라': 'bye2', '아이고 매워!': 'sting1', '내 눈!': 'sting2', '누구 짓이야!': 'free1', '이 상자, 낯이 익은데?': 'free2', '거기서 뭐 하는 거야!': 'friend', '웬 상자야?': 'box1', '이런 데 상자가 있었나?': 'box2', '잘못 봤나 보네': 'none2', '누가 두고 갔나': 'fine2', '상자에 발이 달렸네!': 'lift2', '분명히 이쪽이었는데': 'lost2', '놓쳤네': 'give2', '무슨 일이야?': 'hear1', '저쪽이다!': 'hear2', '누가 뛰어?': 'step1', '발소리가 났는데': 'step2', '찻길 쪽인데?': 'crash2', '누가 물장난이야?': 'splash2', '웬 고양이지?': 'cat1', '고양이가 왜 울어?': 'cat2', '우리 순자를!': 'sunja3' };
export const line = (L) => { const V = L.filter((t) => VOICE[t]), A = V.length ? V : L; return A[(Math.random() * A.length) | 0]; };

/* ───── 💰 보상과 자유 배송 (서버 supabase/191과 같은 숫자 — 바꾸면 둘 다) ───── */
export const STORY_COINS = [100, 150, 200, 250, 300, 300, 350, 400, 450, 500]; // 편마다 처음 깰 때 한 번 (모두 3000)
export const PAY = [0.6, 0.8, 1]; // 신선도 별 1·2·3개일 때 받는 몫
export const FISH = { // 🐟 여기서만 나오는 10종 (모양·도감은 6-2단계). big = 큰 그림자
  st_box: { name: '상자복' }, st_mask: { name: '복면 멸치' }, st_hush: { name: '쉿 망둥어' }, st_gold: { name: '뻐끔 금붕어' }, st_guppy: { name: '꼬리 구피' },
  st_eel: { name: '그림자 장어', big: 1 }, st_cat: { name: '수염 메기', big: 1 }, st_betta: { name: '새침 베타', big: 1 }, st_koi: { name: '비단잉어 영감', big: 1 }, st_sunja: { name: '순자', big: 2 },
};
const SMALL = Object.keys(FISH).filter((k) => !FISH[k].big), BIG = Object.keys(FISH).filter((k) => FISH[k].big === 1), one = (L) => L[(Math.random() * L.length) | 0];
export const rollRun = (sunja) => (sunja ? ['st_sunja'] : GREED.big.map((p) => one(Math.random() < p ? BIG : SMALL))); // 손님·서버 없을 때
/* 다음에 물 다섯 마리: 낚아 올린 n자리만 새로 뽑음 (서버 196과 같게, 리세마라 방지) */
export const nextRun = (old, n) => { const r = rollRun(); return r.map((k, i) => (i < n || old?.length !== 5 ? k : old[i])); };
// 주문: tier 1 쉬움 · 2 보통 · 3 어려움 · pay 코인(낚는 주문은 + 물고기 값) · ep = 어느 편의 경비·시간을 쓰나(0부터), 나머지는 덮어씀
const order = (ep, tier, pay, name, note, o = {}) => ({ ...EPISODES[ep], name, note, tier, pay, free: true, ...o });
export const ORDERS = {
  bread: order(1, 1, 50, '빵집 새벽 간식', '회 한 접시를 빵집으로', { posts: ['gate', 'north'], cover: 1 }),
  closet: order(1, 1, 50, '옷장 야근 도시락', '회 한 접시를 옷장으로', { place: '옷장', to: [-4.3, -16.1], posts: ['gate', 'north'], cover: 1 }),
  catch1: order(0, 1, 40, '오늘의 생선', '한 마리 이상을 횟집으로', { cover: 1 }),
  estate: order(2, 2, 80, '부동산 계약 파티', '찻길을 건너 부동산으로', { cover: 1 }),
  hall: order(4, 2, 80, '명예의 전당 회식', '고양이를 따돌리고 명예의 전당으로'),
  catch2: order(3, 2, 60, '단체 손님', '두 마리 이상을 횟집으로'),
  museum: order(5, 3, 100, '역사관 급한 손님', '낚아서 바로 역사관으로'),
  gacha: order(6, 3, 110, '뽑기방 당첨 축하', '먼 길을 지나 뽑기방으로'),
  double: order(7, 3, 140, '비상 경계 두 집', '옷장과 빵집에 연달아'),
  post: order(9, 3, 130, '초소 아저씨 야식', '경비 초소로 한 접시'),
};
export const TIERS = ['', '쉬움', '보통', '어려움'];
export const dealOrders = (old = [], used = '') => [1, 2, 3].map((t, i) => (old[i] && old[i] !== used ? old[i] : one(Object.keys(ORDERS).filter((k) => ORDERS[k].tier === t && k !== used))));
export const payOf = (o, fish, star) => Math.round((o.pay + worthOf(fish)) * PAY[star - 1]);
