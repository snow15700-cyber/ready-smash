// 🐋 다 같이 대어잡이 — 난이도 숫자는 전부 여기 한 곳 (docs/dev/bigfish.md 3장, 사용자 확정 12/5)
// 값 하나 = 세 막 모두 같음 · 값 [1막, 2막, 3막] = 막마다 다름.
// 바꾸는 곳: 시안 ⚙️ 창(바로 적용) · 주소 ?bpm=110 (세 막 모두) · ?bpm=100,115,130 (막마다) — 짧은 이름은 아래 URL_KEYS.
// 지금 숫자는 1단계 '제안' 값(문서 3장) — 사람이 해 보고 고친다.

export const TUNE = {
  bpm: [100, 115, 130], // 막마다 빠르기 (문서 제안)
  songSec: 150, // 곡 길이(초) — 세 막이 똑같이 나눠 가짐(마디 단위로 맞춤). 시작 카운트는 따로
  pullEvery: 2, // 당김 주기(박): 초대어가 몇 박마다 한 칸을 당기나 (문서 확정: 2박)
  ringStart: 3.4, // 버티기 원: 줄어드는 원 시작 크기(기본 원의 몇 배) — 혼자 낚시와 같음
  shrink: 2, // 버티기 원: 몇 박 동안 줄어드나 — 혼자 낚시와 같음
  spikeRingStart: 4.4, // 한 방 원: 시작 크기 (더 굵고 큼)
  spikeShrink: 4, // 한 방 원: 몇 박 동안 줄어드나 ('!'부터 하나·둘·셋·넷 = 4박, 그보다 길게는 못 함)
  perfectMs: 60, // 버티기 Perfect 판정 폭 ±ms (문서 제안)
  goodMs: 130, // 버티기 Good 판정 폭 ±ms (문서 제안) — 이보다 멀면 놓침
  spikeMs: 50, // 한 방 Perfect 판정 폭 ±ms (Perfect만 성공, 문서 제안)
  spikeMin: 6, // '!' 간격: 당김 몇 번마다 한 번 — 가장 짧게 (문서 제안 6~14)
  spikeMax: 14, // '!' 간격: 가장 길게
  afterSpike: 2, // 한 방 뒤 숨 돌리는 박 수 (Claude 제안)
  cpuMiss: [0.08, 0.12, 0.16], // CPU(횟집 사장님)가 버티기를 놓칠 확률 (Claude 제안)
  need: 3, // 한 방 몇 번 성공하면 잡나 (사용자 확정 3번: 300m → 200 → 100 → 수면)
  countIn: 4, // 시작 카운트 박 수 (3·2·1·시작!)
  voice: 1, // '하나·둘·셋·넷'을 목소리로도 (브라우저 음성 — 1 켬 / 0 끔. 꺼도 '똑똑똑똑' 소리는 남)
};

// 막마다 다를 수 있는 값 (⚙️ 창에서 칸 3개)
export const PER_ACT = ['bpm', 'pullEvery', 'ringStart', 'shrink', 'spikeRingStart', 'spikeShrink', 'perfectMs', 'goodMs', 'spikeMs', 'spikeMin', 'spikeMax', 'cpuMiss'];

// 주소 짧은 이름 → TUNE 이름 (긴 이름 ?songSec=120 도 됨)
export const URL_KEYS = {
  bpm: 'bpm', song: 'songSec', pull: 'pullEvery', ring: 'ringStart', shrink: 'shrink', sring: 'spikeRingStart', sshrink: 'spikeShrink',
  p: 'perfectMs', g: 'goodMs', sp: 'spikeMs', bang: 'spikeMin', bangmax: 'spikeMax', rest: 'afterSpike', cpu: 'cpuMiss', need: 'need', count: 'countIn', voice: 'voice',
};

// ⚙️ 창 설명 (이름 · 단위 · 바꿀 수 있는 범위)
export const TUNE_INFO = {
  bpm: ['빠르기 BPM', '', 60, 200],
  songSec: ['곡 길이', '초', 30, 400],
  pullEvery: ['당김 주기', '박', 1, 8],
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
  cpuMiss: ['CPU 실수 확률', '0~1', 0, 1],
  need: ['잡는 데 필요한 한 방', '번', 1, 6],
  countIn: ['시작 카운트', '박', 2, 8],
  voice: ['하나·둘·셋·넷 목소리', '1/0', 0, 1],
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
