// 🐋 다 같이 대어잡이 — 난이도 숫자는 전부 여기 한 곳 (docs/dev/bigfish.md 3·3-1장, 사용자 확정 12/5)
// 막 = 따로 한 판(1막 → 투표 → 2막 → 투표 → 3막). '사용자'라고 적힌 값은 사용자가 정함, 나머지는 제안.
// 값 하나 = 세 막 모두 같음 · 값 [1막, 2막, 3막] = 막마다 다름.
// 바꾸는 곳: 시안 ⚙️ 창(바로 적용) · 주소 ?bpm=110 (세 막 모두) · ?bpm=100,115,130 (막마다) — 짧은 이름은 아래 URL_KEYS.
// 지금 숫자는 1단계 '제안' 값(문서 3장) — 사람이 해 보고 고친다.

export const TUNE = {
  bpm: [110, 120, 130], // 막마다 빠르기 (사용자 12/5)
  actSec: [60, 80, 100], // 막 시간(초, 마디 단위로 맞춤) — 이 안에 못 잡으면 줄이 끊김 (사용자 예시 1분·1분20초·1분40초)
  pullEvery: 2, // 당김 주기(박): 한 당김(묶음)의 마지막 원 뒤 몇 박 쉬고 다음 칸을 당기나 (문서 확정: 2박)
  burstMin: [1, 1, 2], // 🥁 리듬 묶음: 당김 한 번에 그 칸 원 최소 개수 (사용자 확정 12/7 — 기다림 줄이기)
  burstMax: [2, 3, 4], // 🥁 리듬 묶음: 최대 개수 (사용자 확정 12/7: 1막 2 · 2막 3 · 3막 4)
  burstHalf: [0, 0, 0.4], // 🥁 묶음 안 원 사이가 반 박(8분음표 '따다')일 확률 — 3막만 (Claude 제안)
  ringStart: 3.4, // 버티기 원: 줄어드는 원 시작 크기(기본 원의 몇 배) — 혼자 낚시와 같음
  shrink: 2, // 버티기 원: 몇 박 동안 줄어드나 — 혼자 낚시와 같음
  spikeRingStart: 4.4, // 한 방 원: 시작 크기 (더 굵고 큼)
  spikeShrink: 4, // 한 방 원: 몇 박 동안 줄어드나 ('!'부터 하나·둘·셋·넷 = 4박, 그보다 길게는 못 함)
  perfectMs: 60, // 버티기 Perfect 판정 폭 ±ms (문서 제안)
  goodMs: [130, 110, 100], // 버티기 Good 판정 폭 ±ms — 이보다 멀면 놓침 (사용자 12/8: 1막 130 그대로 · 2막 110 · 3막 100, '!' Good 범위도 같이)
  spikeMs: 50, // 한 방 Perfect 판정 폭 ±ms (Perfect만 성공, 문서 제안)
  spikeMin: [7, 10, 11], // '!' 간격: 당김 몇 번마다 한 번 — 가장 짧게 (사용자 12/5 · 12/8 2·3막 8·9 → 10·11)
  spikeMax: [12, 16, 18], // '!' 간격: 가장 길게 (사용자 12/5 · 12/8 2·3막 14·16 → 16·18)
  multi2: [0, 0.3, 0.35], // 👥 '!'가 2명에게 동시에 뜰 확률(사용자 확정 12/8: 2막 30% · 3막 35%) — 사람 수까지만, 모두 Perfect여야 수심 ▲. 안 받은 칸은 📣 응원
  multi3: [0, 0, 0.25], // 👥 '!'가 3명에게 동시에 뜰 확률(사용자 확정 12/8: 3막 25%) — 응원 없음
  lastAll: [0, 0, 1], // 👥 그 막 마지막 '!'(수심 need−1)는 사람 모두에게(사용자 확정 12/8: 3막)
  afterSpike: 2, // 한 방 뒤 숨 돌리는 박 수 (Claude 제안)
  cpuMiss: [0.08, 0.12, 0.16], // CPU(횟집 사장님)가 버티기를 놓칠 확률 (Claude 제안)
  need: [3, 4, 4], // 그 막 물고기를 잡는 데 필요한 한 방(Perfect) 수 — 수심이 100m씩 올라가 수면 (사용자 12/5 · 12/7 2막 4방)
  reel: [0, 0.3, 0.25], // 줄 풀림(2막 새 규칙: 꾹 누르고 끝 원에서 떼기) — 당김 중 몇 할이 줄 풀림이 되나. 1막 0 = 없음 (Claude 제안, 3막도 이어서)
  reelLen: [2, 2, 2], // 줄 풀림: 꾹 누르는 박 수 (시작 원 → 끝 원) (Claude 제안)
  cool: [0, 1, 1], // 쉬는 제약(2막부터, 사용자 확정): 1 켬 — 한 방 친 사람은 바로 다음 당김 못 받음 · 꾹 버틴 사람은 바로 다음 '!' 못 받음
  coolPulls: 2, // 꾹 버틴 사람이 '!'를 못 받는 동안 = 그 뒤 당김 몇 번 (Claude 제안)
  counter: [0, 0, 1], // 반격(3막 새 규칙, 사용자 확정): 1 켬 — 예고 뒤 세 칸 모두 동시 원, 한 명이라도 놓치면 수심 한 칸 뒤로
  counterMin: [6, 6, 6], // 반격 간격: 당김 몇 번마다 한 번 — 가장 짧게 (사용자 12/8: 8 → 6, 반격은 3막만)
  counterMax: [10, 10, 10], // 반격 간격: 가장 길게 (사용자 12/8: 12 → 10)
  counterLead: 3, // 반격 예고 박 수 (예고 '⚠️ 반격!' → 이만큼 뒤 박에 다 같이, 원도 이만큼 줄어듦) (Claude 제안)
  voteSec: 8, // 막 사이 투표 시간(초, 사용자 12/7 — 5초는 짧아서) — 안 낸 사람은 룰렛에서 빠짐, 아무도 안 내면 돌아가기
  countIn: 4, // 시작 카운트 박 수 (3·2·1·시작!)
  voice: 0, // '하나·둘·셋·넷'을 목소리로도 (브라우저 음성 — 1 켬 / 0 끔, 사용자 12/5 끔. 꺼도 '똑똑똑똑' 소리는 남)
  tutShade: 0.7, // 📖 연습 동안 화면 양옆 그늘 진하기(0 끔 ~ 1, 사용자 12/7 아이디어 · 숫자는 Claude 제안)
  tutShadeW: 0.22, // 그늘 폭(화면 너비의 몫, 한쪽)
  tut: 1, // 막 앞 연습(튜토리얼, 약 10초, 벌칙 없음 — 사용자 12/5) 1 켬 / 0 끔. 그 막에 새 규칙이 있을 때만 나옴
  hype: 1, // 🔥 열기 연출(물고기가 가까워질수록 음악 겹·드럼·효과음·화면·3D가 화려해짐, 사용자 12/5) 1 켬 / 0 끔(비교용)
  beatEnv: 1, // 🎶 주변 환경 박자 연출(배 소품·등·전구·바다 상시 물결/반짝임 · 1막 원경 등대 · 3막 반격 경광등, 사용자 12/7) 1 켬 / 0 끔(비교용)
  jam: [0, 1, 3], // 🕊️🌊🐳 방해(2e, 사용자 확정 12/5) — 막마다 최대 단계: 한 방 1번 성공 뒤 갈매기(2막부터, 사용자 12/5) · 2번 뒤 물벼락 · 3번 뒤 고래 물안개(줄어드는 원이 흐려짐) — 3막만. 0 끔. 소리·박자는 그대로, 연습엔 안 나옴
  fogBeats: 16, // 고래 물안개가 이어지는 박 수 (같은 만큼 쉬었다 다시) (Claude 제안)
  fogMin: 0, // 물안개 때 줄어드는 원이 가장 옅을 때 진하기(0~1)
  fogFrom: 0.3, // 물안개: 원이 이만큼 줄어들 때까지(0 = 막 나타남, 1 = 닿음) 그대로 — 사용자 확정 12/5: 0~30% 그대로
  fogTo: 0.85, // 여기까지 점점 옅어져 fogMin — 그 뒤(85~100%)는 아예 안 보임 (사용자 확정 12/5)
  ot: 1, // ⏱️ 추가시간(사용자 12/5, 오버워치 느낌): 시간이 다 됐는데 '마지막 한 방'만 남았으면 '!' 한 번 더. 1 켬 / 0 끔
  ringY: 0.68, // 기본 원(= 찌) 높이(화면 위 0 ~ 아래 1) — 12/5 사용자 '찌를 조금 내려' 0.6 → 0.68
  earn: 1, // ⚡ 잘하면 '!' 앞당기기(사용자 확정 12/5) 1 켬 / 0 끔(비교용): 당김 판정 점수가 '!' 간격을 채움 — 모두 Miss면 지금과 같고, 최소 간격은 그대로
  earnP: 2, // 당김 Perfect 점수 (사용자 12/5)
  earnG: 1.5, // 당김 Good 점수 (사용자 12/5)
  earnM: 1, // 당김 Miss 점수 = 당김 한 번어치 (사용자 12/5)
  tense: 1, // '!' 하나·둘·셋·넷 동안 소리 (사용자 12/5): 0 = 노래 멈춤(예전) · 1 = 빌드업(멜로디만 빠지고 드럼·베이스 계속 + 스네어 굴림·쏴아) · 2 = 노래 그대로 계속
  photo: 1, // 📸 기념사진(사용자 확정 12/5): 1 켬 / 0 끔 — 귀항 뒤(잡은 게 있을 때) 세 사람이 물고기를 번쩍 → 찰칵 → 결과 창에 폴라로이드. cine 0이어도 찍음
  cineBar: 21, // 🎬 출항·귀항·더 깊이 장면의 위아래 검은 띠(사용자 12/7 '시네마틱'): 21 = 21:9 극장 화면처럼 · 16 = 16:9처럼 · 0 = 예전 얇은 띠. 세로 휴대폰은 위아래 20%까지만
  cine: 1, // 🎬 이어지는 장면(사용자 12/5): 출항 · 방생 → 더 깊이 · 선착장으로 돌아감. 1 켬 / 0 끔(빨리 시험할 때). 화면을 누르면 건너뜀
  splatLen: [4.4, 5.2, 6], // 마지막 '철퍼덕' 물고기 길이(m) — 세 사람을 다 같이 깔 만큼(사용자 12/5 '훨씬 크게' → '20% 줄이자' 5.5·6.5·7.5 → 4.4·5.2·6). 세 사람 자리 폭 5.2m
  fishBase: [350, 420, 520], // 📏 물고기 보통 크기(cm, s=50 1.0배 — 혼자 낚시 cmOf·행운 주사위·월척/대물/괴물 재활용, 사용자 확정 12/7)
  sizeDiceMax: 3, // 📏 팀 실력(판정 평균)으로 얻는 추가 행운 주사위 최대 개수 (기본 1개 + 최대 이만큼)
  sizeVis: 0.15, // 📏 철퍼덕·거치 물고기 화면 크기 변화 폭 (보통 1배 기준, 점수 s에 따라 살짝 조절)
  heat: 1, // 음악 기본 겹(혼자 낚시 '달아오름'): 1막 = 이 값, 막마다 +1, 최대 3. 0이면 1막 음악이 듬성해 박이 덜 들림(12/5 고침)
  relay: [0.22, 0, 0.14], // 🌊 릴레이 패스('따·따·따!', 3단계): 1막·3막에서 릴레이가 나올 확률
  relayLen: [6, 0, 8], // 🌊 릴레이 길이(원 수, 사용자 확정 12/8): 1박마다 세 칸 중 아무 칸(사장님 칸 포함, 방금 받은 칸만 빼고)으로 바통. 2막은 릴레이 없음
  relayBonus: [1.5, 0.5, 0.5], // 🌊 릴레이 전원 성공 시 '!' 앞당김(당김 수, 12/7 · 사용자 12/8 2·3막 0.5)
  heave: [0, 0.2, 0.14], // 💪 다 같이 영차!(3단계): 2막·3막 공격형 동시 박자 확률 (놓쳐도 수심 후퇴 없음)
  heaveLead: 2, // 💪 다 같이 영차! 예고 박 수
  heaveBonus: [1.5, 0.5, 0.5], // 💪 다 같이 영차! 전원 성공 시 '!' 앞당김(당김 수, 12/7 · 사용자 12/8 2·3막 0.5)
  coopMiss: [0, 1, 1.5], // 🌊💪 릴레이·영차를 한 명이라도 놓치면 '!' 늦게(당김 수, 사용자 확정 12/8 — 1막은 벌칙 없음). 수심 후퇴는 없음
  missLate: [0, 0.5, 0.5], // 🎯 보통 원(당김·꾹 — 꾹은 시작·끝 반씩) Miss마다 '!' 늦게(당김 수, 사용자 확정 12/8 — 1막은 벌칙 없음)
  cheer: 1, // 📣 '!' 응원하기(예전 '우정 충전', 12/8 이름 바꿈): '!' 안 받은 칸이 둘·셋 박에 응원 원 → 주자의 아슬아슬한 Good을 Perfect로 · 1 켬 / 0 끔
  cpuCheer: [0.5, 0.25, 0.25], // 📣 사장님이 둘·셋에 응원하는 확률 (12/7 · 사용자 12/8 2·3막 0.25)
  cheerSpikeMs: [85, 65, 65], // 📣 응원 성공 시 아슬아슬한 Good을 Perfect로 구제하는 최대 폭(±ms, 12/7 · 사용자 12/8 2·3막 65)
  mash: 1, // 💪 '끌어올려!!' 연타(사용자 확정 12/8): 마지막 한 방 성공(추가시간 포함) 뒤 바로 철퍼덕 대신 다 같이 연타 → 게이지 → 철퍼덕. 1 켬 / 0 끔(예전처럼 바로)
  mashSec: 3, // 💪 연타 시간(초)
  mashGoal: 15, // 💪 게이지 목표 = 칸마다 이만큼(세 칸 합 = 45번) — 사람 1명당 3초 15번 (사용자 12/8)
  mashCpu: 12, // 💪 사장님 칸은 자동으로 이만큼 (사용자 12/8)
  mashHi: 0.7, // 💪 게이지 가득 = 행운 주사위 +1 · 이 몫 이상 = 0 · mashLo 이상 = −1 · 그 아래 = −2 (최소 1개, 사용자 12/8)
  mashLo: 0.4,
  cheerDice: 1, // 📣 응원 성공한 한 방 성공 시 추가 행운 주사위(초강력 응원은 ×2, 막당 최대 +3개)
};

// 막마다 다를 수 있는 값 (⚙️ 창에서 칸 3개)
export const PER_ACT = ['burstMin', 'burstMax', 'burstHalf', 'fishBase', 'splatLen', 'jam', 'bpm', 'actSec', 'need', 'reel', 'reelLen', 'cool', 'counter', 'counterMin', 'counterMax', 'relay', 'relayLen', 'relayBonus', 'heave', 'heaveBonus', 'coopMiss', 'missLate', 'cpuCheer', 'cheerSpikeMs', 'pullEvery', 'ringStart', 'shrink', 'spikeRingStart', 'spikeShrink', 'perfectMs', 'goodMs', 'spikeMs', 'spikeMin', 'spikeMax', 'cpuMiss', 'multi2', 'multi3', 'lastAll'];

// 주소 짧은 이름 → TUNE 이름 (긴 이름 ?actSec=60 도 됨)
export const URL_KEYS = {
  bpm: 'bpm', burst: 'burstMax', bmin: 'burstMin', half: 'burstHalf', sec: 'actSec', need: 'need', vote: 'voteSec', pull: 'pullEvery', ring: 'ringStart', shrink: 'shrink', sring: 'spikeRingStart', sshrink: 'spikeShrink',
  p: 'perfectMs', g: 'goodMs', sp: 'spikeMs', bang: 'spikeMin', bangmax: 'spikeMax', rest: 'afterSpike', cpu: 'cpuMiss', len: 'reelLen', reel: 'reel', cool: 'cool', cpull: 'coolPulls', counter: 'counter', ctr: 'counterMin', ctrmax: 'counterMax', lead: 'counterLead', count: 'countIn', voice: 'voice', tut: 'tut', heat: 'heat', hype: 'hype', benv: 'beatEnv', jam: 'jam', fog: 'fogBeats', fogmin: 'fogMin', fogfrom: 'fogFrom', fogto: 'fogTo', ot: 'ot', ringy: 'ringY', earn: 'earn', ep: 'earnP', eg: 'earnG', em: 'earnM', tense: 'tense', cine: 'cine', bar: 'cineBar', splat: 'splatLen', photo: 'photo', fbase: 'fishBase', sdice: 'sizeDiceMax', svis: 'sizeVis',
  relay: 'relay', rlen: 'relayLen', rbon: 'relayBonus', cmiss: 'coopMiss', mlate: 'missLate', heave: 'heave', hlead: 'heaveLead', hbon: 'heaveBonus', cheer: 'cheer', ccheer: 'cpuCheer', chms: 'cheerSpikeMs', cdice: 'cheerDice',
  m2: 'multi2', m3: 'multi3', lastall: 'lastAll',
  mash: 'mash', msec: 'mashSec', mgoal: 'mashGoal', mcpu: 'mashCpu', mhi: 'mashHi', mlo: 'mashLo',
};

// ⚙️ 창 설명 (이름 · 단위 · 바꿀 수 있는 범위)
export const TUNE_INFO = {
  bpm: ['빠르기 BPM', '', 60, 200],
  actSec: ['막 시간', '초', 15, 300],
  pullEvery: ['당김 주기', '박', 1, 8],
  burstMin: ['🥁 한 당김 원 최소', '개', 1, 6],
  burstMax: ['🥁 한 당김 원 최대', '개', 1, 6],
  burstHalf: ['🥁 반 박 원 확률', '0~1', 0, 1],
  ringStart: ['버티기 원 시작 크기', '배', 1.5, 6],
  shrink: ['버티기 원 줄어드는 박', '박', 0.5, 4],
  spikeRingStart: ['한 방 원 시작 크기', '배', 1.5, 7],
  spikeShrink: ['한 방 원 줄어드는 박', '박', 1, 4],
  perfectMs: ['버티기 Perfect 폭', '±ms', 10, 200],
  goodMs: ['버티기 Good 폭', '±ms', 20, 300],
  spikeMs: ['한 방 Perfect 폭', '±ms', 10, 200],
  spikeMin: ["'!' 간격 최소", '당김', 1, 40],
  spikeMax: ["'!' 간격 최대", '당김', 1, 60],
  afterSpike: ['한 방 뒤 쉬는 박', '박', 0, 8],
  multi2: ["👥 '!' 2명 동시 확률", '0~1', 0, 1],
  multi3: ["👥 '!' 3명 동시 확률", '0~1', 0, 1],
  lastAll: ["👥 마지막 '!'는 사람 모두", '1/0', 0, 1],
  cpuMiss: ['CPU 실수 확률', '0~1', 0, 1],
  need: ['잡는 데 필요한 한 방', '번', 1, 6],
  reel: ['줄 풀림(꾹) 비율', '0~1', 0, 1],
  reelLen: ['줄 풀림 꾹 누르는 박', '박', 1, 6],
  cool: ['쉬는 제약', '1/0', 0, 1],
  coolPulls: ["꾹 뒤 '!' 쉬는 당김 수", '번', 1, 8],
  counter: ['반격', '1/0', 0, 1],
  counterMin: ['반격 간격 최소', '당김', 2, 40],
  counterMax: ['반격 간격 최대', '당김', 2, 60],
  counterLead: ['반격 예고 박', '박', 1, 4],
  relay: ['🌊 릴레이 패스 확률', '0~1', 0, 1],
  relayLen: ['🌊 릴레이 길이', '원', 0, 12],
  relayBonus: ['🌊 릴레이 전원 성공 앞당김', '당김', 0, 8],
  heave: ['💪 다 같이 영차! 확률', '0~1', 0, 1],
  heaveLead: ['💪 다 같이 영차! 예고 박', '박', 1, 4],
  heaveBonus: ['💪 영차 전원 성공 앞당김', '당김', 0, 8],
  coopMiss: ["🌊💪 릴레이·영차 놓치면 '!' 늦게", '당김', 0, 8],
  missLate: ["🎯 보통 원 Miss마다 '!' 늦게", '당김', 0, 4],
  cheer: ["📣 '!' 응원하기", '1/0', 0, 1],
  cpuCheer: ['📣 사장님 응원 확률', '0~1', 0, 1],
  cheerSpikeMs: ['📣 응원 성공 시 한 방 구제 폭', '±ms', 30, 180],
  cheerDice: ['📣 응원 성공 추가 행운 주사위', '개', 0, 3],
  mash: ["💪 '끌어올려!!' 연타", '1/0', 0, 1],
  mashSec: ['💪 연타 시간', '초', 1, 8],
  mashGoal: ['💪 연타 목표(칸마다)', '번', 3, 40],
  mashCpu: ['💪 사장님 칸 자동 연타', '번', 0, 40],
  mashHi: ['💪 주사위 0 기준(게이지 몫)', '0~1', 0, 1],
  mashLo: ['💪 주사위 −1 기준(게이지 몫)', '0~1', 0, 1],
  voteSec: ['투표 시간', '초', 2, 20],
  countIn: ['시작 카운트', '박', 2, 8],
  voice: ['하나·둘·셋·넷 목소리', '1/0', 0, 1],
  tut: ['막 앞 연습(튜토리얼)', '1/0', 0, 1],
  tutShade: ['📖 연습 양옆 그늘 진하기', '0~1', 0, 1],
  tutShadeW: ['📖 연습 그늘 폭(한쪽 몫)', '0~0.5', 0, 0.5],
  heat: ['음악 기본 겹', '0~3', 0, 3],
  hype: ['🔥 열기 연출', '1/0', 0, 1],
  beatEnv: ['🎶 주변 환경 박자 연출', '1/0', 0, 1],
  jam: ['🕊️🌊🐳 방해 최대 단계(1갈매기·2물벼락·3물안개)', '단계', 0, 3],
  fogFrom: ['물안개 옅어지기 시작(줄어든 몫)', '0~1', 0, 1],
  fogTo: ['물안개 다 사라짐(줄어든 몫)', '0~1', 0, 1],
  ot: ['⏱️ 추가시간(마지막 한 방)', '1/0', 0, 1],
  ringY: ['원·찌 높이(화면)', '0~1', 0.4, 0.85],
  fogBeats: ['물안개 박 수', '박', 4, 64],
  fogMin: ['물안개 원 진하기(닿기 직전)', '0~1', 0, 1],
  earn: ["⚡ 잘하면 '!' 앞당김", '1/0', 0, 1],
  earnP: ['앞당김 점수 Perfect', '점', 0, 5],
  earnG: ['앞당김 점수 Good', '점', 0, 5],
  earnM: ['앞당김 점수 Miss', '점', 0.1, 5],
  tense: ["'!' 4박 소리 (0멈춤·1빌드업·2계속)", '', 0, 2],
  cine: ['🎬 출항·방생·귀항 장면', '1/0', 0, 1],
  cineBar: ['🎬 장면 검은 띠 (21 = 21:9 · 16 = 16:9 · 0 = 얇게)', '', 0, 21],
  photo: ['📸 기념사진', '1/0', 0, 1],
  splatLen: ['마지막 철퍼덕 물고기 길이', 'm', 1, 12],
  fishBase: ['📏 물고기 보통 크기(s=50, 1배)', 'cm', 100, 1500],
  sizeDiceMax: ['📏 실력 추가 행운 주사위 최대', '개', 0, 6],
  sizeVis: ['📏 화면 크기 변화 폭', '0~1', 0, 0.5],
};

export const DEFAULTS = JSON.parse(JSON.stringify(TUNE));

// 막 a(0·1·2)의 값
export const at = (k, a) => (Array.isArray(TUNE[k]) ? TUNE[k][Math.min(a, TUNE[k].length - 1)] : TUNE[k]);

// 값 하나 바꾸기 (범위 안으로). act = 막 번호(없으면 세 막 모두)
export function setTune(k, v, act = null) {
  if (!(k in TUNE) || !Number.isFinite(+v)) return;
  const [, , lo, hi] = TUNE_INFO[k];
  const c = Math.min(hi, Math.max(lo, +v));
  if (act === null || !PER_ACT.includes(k)) { TUNE[k] = c; return; }
  const arr = Array.isArray(TUNE[k]) ? [...TUNE[k]] : [TUNE[k], TUNE[k], TUNE[k]];
  arr[act] = c;
  TUNE[k] = arr.every((x) => x === arr[0]) ? arr[0] : arr;
}

// 주소에서 읽기: ?bpm=110 → 세 막 모두 · ?bpm=100,115,130 → 막마다
export function readUrl(search = location.search) {
  const q = new URLSearchParams(search);
  for (const [short, k] of [...Object.entries(URL_KEYS), ...Object.keys(TUNE).map((k) => [k, k])]) {
    const s = q.get(short); if (s === null || s === '') continue;
    const parts = s.split(',').map(Number);
    if (parts.length > 1 && PER_ACT.includes(k)) parts.slice(0, 3).forEach((v, i) => setTune(k, v, i));
    else setTune(k, parts[0]);
  }
}

// 지금 TUNE을 주소로 (기본값과 다른 것만) — ⚙️ '주소 복사'
export function toUrl() {
  const q = [];
  for (const [short, k] of Object.entries(URL_KEYS)) {
    if (JSON.stringify(TUNE[k]) === JSON.stringify(DEFAULTS[k])) continue;
    q.push(`${short}=${Array.isArray(TUNE[k]) ? TUNE[k].join(',') : TUNE[k]}`);
  }
  return q.join('&');
}
