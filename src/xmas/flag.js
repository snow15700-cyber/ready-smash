// 🎄 크리스마스 · ❄️ 겨울 스위치 두 개 (docs/dev/xmas.md 2-1, 12/26 사용자 요청으로 나눔)
// SEASON_XMAS_DEFAULT = 🎄 트리·소원·선물 상자·Merry Christmas 글자·한정 뽑기·한정 물고기·징글벨 종 …
// SEASON_WINTER_DEFAULT = ❄️ 눈·줄전구·모닥불·눈싸움·광장 배경음악·둘레길 눈길·겨울 간식·겨울 화면색 … (1월 말까지)
//   'auto' = 오픈 시각(12/14(월) 09:00 한국 시간)부터 저절로 켜짐, 🎄는 12/31까지(1/1 0시부터 저절로 꺼짐, 사용자 확정) · true = 늘 켬 · false = 늘 끔
// - 서로 따로 움직임: 하나만 끌 수 있음. 페이지를 연 순간에 한 번 정함(열어 둔 화면은 새로고침해야 바뀜)
// - 시험: ?xmas=1|0 · ?winter=1|0(강제) · ?teaserAt=2026-12-14T09:10(그 시각 흉내, 한국 시간) — 진짜 서비스 주소에선 꼬리표가 지워짐(P-05)
const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

export const XMAS_OPEN = Date.UTC(2026, 11, 14, 0, 0); // 12/14(월) 09:00 한국 시간
export const XMAS_END = Date.UTC(2026, 11, 31, 15, 0); // 2027/1/1 0시 한국 시간 — 서버 쪽 마지막 날(xmas_end = 2026-12-31)과 같게
const FAKE = Q.get('teaserAt') ? Date.parse(Q.get('teaserAt') + '+09:00') : NaN;
const offset = Number.isFinite(FAKE) ? FAKE - Date.now() : 0;
export const xmasNow = () => Date.now() + offset;

export const SEASON_XMAS_DEFAULT = 'auto';
export const SEASON_WINTER_DEFAULT = 'auto';
const on = (key, def, end = Infinity) => (Q.has(key) ? Q.get(key) === '1' : def === 'auto' ? xmasNow() >= XMAS_OPEN && xmasNow() < end : def === true);
export const SEASON_XMAS = on('xmas', SEASON_XMAS_DEFAULT, XMAS_END);
export const SEASON_WINTER = on('winter', SEASON_WINTER_DEFAULT);
