// 📦 쉿, 낚시 금지 — 숫자와 자리 (docs/dev/stealth-fishing.md). ⚙️ 해 보고 맞출 숫자는 모두 여기 한 곳. three 없음
// 좌표 = 광장 [x, z] m (북 = −z) · 방향 yaw: 앞 = (−sin, −cos), + = 왼쪽
export const START = [-6.6, 43.4]; // 횟집 옆 빈 상자 자리 (횟집 문 앞에서 3.5m 서쪽)
export const START_YAW = -Math.PI / 2;
export const SPOTS = [[9.3, 11.2], [22.6, 8.5], [-2.3, 5.9], [-6, -2.9], [2.6, -17.9], [17.5, -20]]; // 낚시 자리 6곳 (남·동남·서남·서·북·북동)
export const REACH = 1.7; // 이만큼 가까이 가면 도착
// 🎣 꾹 눌러 감기: 다 감는 시간(초) · 손을 놓으면 1초에 이만큼 풀림 · 물가에서 찌까지 (m)
export const REEL = { sec: 6, slip: 0.22, cast: 3.2 };
// 🎣 한 마리 더 (사용자 1/2: 오래 낚을수록 더 많이, 더 위험하게). 물가를 떠나기 전까지 max마리. 배열 = 지금 든 마릿수에 따라
export const GREED = {
  max: 5, worth: [12, 30, 80], big: [0, 0.25, 0.4, 0.55, 0.75], // 마리 값(작은 것·큰 것·순자) · 다음 그림자가 큰 놈일 확률
  combo: [0, 1, 1.25, 1.6, 2.1, 3], // 모두 무사히 가져가면 합계에 곱함
  splash: [0, 0, 9, 12, 15, 20], // n번째를 낚아 올릴 때 첨벙 소리가 들리는 거리(m)
  // 빠르기 = 광장 걷기 5m/s의 몇 배 (0.1 단위): 살금살금 2.5 · Shift 뛰기 5 · 상자 1.5. 물고기가 늘면 느려짐
  walk: [0.5, 0.5, 0.5, 0.4, 0.4, 0.3], run: [1, 1, 0.9, 0.8, 0.8, 0.7], box: [0.3, 0.3, 0.3, 0.3, 0.2, 0.2], eye: [1, 1, 1.1, 1.2, 1.35, 1.5], // 무거워 느려지고, 비린내에 경비가 예민해짐
  bigSec: 1.4, // 큰 놈은 감는 시간이 이만큼 배로
};
export const worthOf = (fish) => Math.round(fish.reduce((a, b) => a + GREED.worth[b], 0) * GREED.combo[fish.length]);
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
export const ALERT = { sec: 60, eye: 1.3, walk: 1.25, range: 2 };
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
  museum: [[24, -23], [28, -19], [33, -17]], // 역사관 앞
};
// 📦 상자 씌우기 (어려운 편): 등 뒤 reach m 안에서 E → sec초 동안 허우적댐, 그동안 나는 상자가 없음 · backT = 이 편들에서 바로 등 뒤 기척이 다 차는 시간(초, 살금살금일 때)
export const COVER = { sec: 20, reach: 1.6, backT: 2.8 };
// 🐈 고양이: 짐 냄새를 맡는 거리 m · 빠르기 m/s · 따라붙는 거리 · 첫 울음·다음 울음까지(초) · 울음이 경비에게 들리는 거리 · 가만히 있는 상자에 싫증 나는 시간 · 딴청 피우는 시간 · 놓치는 거리
export const CAT = { smell: 9, speed: 3.3, near: 1.3, first: 2.5, again: 5.5, loud: 12, bored: 4, rest: 16, lose: 15 };
// 🏠 경비 초소 (10편). ⚠️ 자리는 사용자가 고르기 전이라 10편을 하는 동안 내 화면에만 나옴(막지 않음) → 고르면 광장에 늘 세우기. to = 회를 내려놓는 곳
export const POST_SPOTS = { north: { at: [24, -21.4], yaw: 0.3, to: [23.4, -23.2] }, east: { at: [37.5, 3.2], yaw: -2.9, to: [37.9, 5] }, south: { at: [19, 13.6], yaw: 3.1, to: [19, 15.5] } };
export const POST = POST_SPOTS.north;
// 📖 편 (모두 10편). stops = 차례로 갈 곳들(mid = 지나가기만 하면 저장, 잡히면 거기서 다시) · siren = 처음부터 끝까지 경계 태세 · sunja = 순자: 잡는 순간 모두 추격, 잡히면 그 순간부터 다시 · need = 이만큼 낚아야 돌아감 · lift = 벽 옆 상자도 코앞에서 이만큼(초) 보면 들춤 · cover = 상자 씌우기 횟수 · cats = 고양이 자리 · job both = 낚아서 바로 to로 · job: steal = 낚아서 횟집으로 · give = 회를 가게 문 앞까지 · eye = '?'가 차는 빠르기 배수 · grace = 이 시간(초)이 지나면 신선도가 저절로 떨어짐(0 = 안 떨어짐) · rush = 차 빠르기 배수
export const EPISODES = [
  { name: '빈 상자', note: '물고기 한 마리를 횟집으로', job: 'steal', spots: [0, 1, 2, 3], posts: ['water'], eye: 1.3, walk: 1.1, range: 12, beat: 1, grace: 0, rush: 1 },
  { name: '첫 손님', note: '회 한 접시를 빵집으로', job: 'give', place: '빵집', to: [18.7, -23], posts: ['gate', 'shore', 'north'], eye: 1.1, walk: 1, range: 11, grace: 0, rush: 1 },
  { name: '빨간불', note: '찻길을 건너 부동산으로', job: 'give', place: '부동산', to: [-29.8, -3.1], posts: ['west', 'yard'], eye: 1.6, walk: 1.3, range: 13.5, grace: 180, rush: 1.5 },
  { name: '수상한 상자', note: '물고기 두 마리를 횟집으로', job: 'steal', need: 2, spots: [0, 1, 2, 3], posts: ['water'], eye: 1.3, walk: 1.2, range: 12, beat: 1, grace: 165, rush: 1, lift: 6, cover: 1 },
  { name: '냄새', note: '회를 명예의 전당으로', job: 'give', place: '명예의 전당', to: [6.2, -22.4], posts: ['gate', 'north'], eye: 1.5, walk: 1.2, range: 12.5, grace: 150, rush: 1, lift: 7, cover: 1, cats: [[-9, 1]] },
  { name: '두 개의 그림자', note: '물고기를 구해 역사관으로', job: 'both', place: '역사관', to: [29.2, -20.3], spots: [0, 1], posts: ['water', 'museum'], eye: 1.8, walk: 1.3, range: 13.5, beat: 1, grace: 150, rush: 1.3, lift: 6, cover: 2 },
  { name: '먼 길', note: '가까운 위험한 길, 먼 안전한 길', job: 'give', place: '뽑기방', to: [-8, -6.4], posts: ['gate', 'shore'], eye: 1.3, walk: 1.1, range: 12, grace: 180, rush: 1.5, lift: 7, cover: 2, cats: [[-21, 4]] },
  { name: '비상 경계', note: '두 집에 연달아 배달', job: 'give', stops: [{ place: '옷장', to: [-4.3, -16.1] }, { place: '빵집', to: [18.7, -23] }], posts: ['gate', 'north', 'water'], eye: 1.2, walk: 1, range: 11.5, grace: 120, rush: 1.3, lift: 7, cover: 3, siren: true },
  { name: '순자', note: '호수에서 순자를 데려오기', job: 'steal', sunja: true, spots: [4], posts: ['gate', 'water'], eye: 1.1, walk: 1, range: 11, beat: 1, grace: 120, rush: 1.3, lift: 7, cover: 2 },
  { name: '마지막 한 접시', note: '경비 초소로 화해의 회를', job: 'give', stops: [{ place: '명예의 전당 옆 짐더미', to: [0.4, -23.6], mid: true }, { place: '경비 초소', to: POST.to }], posts: ['gate', 'north', 'museum'], eye: 1.8, walk: 1.2, range: 13, grace: 90, rush: 1.5, lift: 6, cover: 3, cats: [[-9, 1]], host: true },
];
// 📦 짐더미 7곳 [x, z, 모양(0 나무통 · 1 궤짝), 방향] (사용자 1/2 고름: 1번 탁구대 옆은 뺌). 광장에 늘 서 있음 (piles.js)
// ⚠️ [-7, 20] 둘레는 비워 두기: 길 찾기(island/nav.js)가 거기서부터 갈 수 있는 땅을 셈 · 찻길 가운데에서 3.5m 밖
export const COVERS = [[5, 18.5, 0, 0.3], [-4, 22.5, 1, -0.5], [-12, 7.5, 0, 1.2], [-8.5, -11.2, 1, 0.1], [2, -24, 0, -0.4], [-19, 10, 1, 0.7], [-29.5, 9, 0, 0]];
export const SAY = { // 임시 대사
  ask: ['거기 누구야?', '방금 뭐였지?'], box: ['웬 상자야?', '이런 데 상자가 있었나?'], none: ['기분 탓인가', '잘못 봤나 보네'], fine: ['그냥 짐이네', '누가 두고 갔나'], lift: ['여기 있었구나!', '상자에 발이 달렸네!'],
  chase: ['거기 서!', '낚시 금지라니까!'], lost: ['어디로 갔지?', '분명히 이쪽이었는데'], give: ['놓쳤네', '다음엔 안 봐준다'], grab: ['잡았다!'], hear: ['무슨 일이야?', '저쪽이다!'], step: ['누가 뛰어?', '발소리가 났는데'], crash: ['무슨 소리야?', '찻길 쪽인데?'], splash: ['물소리가 났는데?', '누가 물장난이야?'], cover: ['앞이 안 보여!', '누가 불 껐어?'], free: ['누구 짓이야!', '이 상자, 낯이 익은데?'], friend: ['거기서 뭐 하는 거야!'], cat: ['웬 고양이지?', '고양이가 왜 울어?'], sunja: ['순자야!!', '우리 순자를!', '순자를 놔줘!'], meow: ['야옹', '미야아옹', '냐앙'],
};
