// 🎄 연말(크리스마스) 업데이트 숨김 스위치 (docs/dev/xmas.md 2-1)
// SEASON_XMAS_DEFAULT
//   'auto' = 오픈 시각(12/14(월) 09:00 한국 시간)부터 저절로 켜짐 — 미리 main에 합쳐 둬도 됨 (12/12 사용자 요청)
//   true   = 늘 켬 · false = 늘 끔 (끝나는 날·비상시 원클릭 롤백)
// - 페이지를 연 순간에 한 번 정함: 9시 전에 켜 둔 화면은 새로고침해야 크리스마스가 보임(예고 표지판이 알려 줌)
// - 시험: ?xmas=1|0(강제) · ?teaserAt=2026-12-14T09:10(그 시각 흉내, 한국 시간) — 진짜 서비스 주소에선 꼬리표가 지워짐(P-05)
const Q = new URLSearchParams(location.search);

export const XMAS_OPEN = Date.UTC(2026, 11, 14, 0, 0); // 12/14(월) 09:00 한국 시간
const FAKE = Q.get('teaserAt') ? Date.parse(Q.get('teaserAt') + '+09:00') : NaN;
const offset = Number.isFinite(FAKE) ? FAKE - Date.now() : 0;
export const xmasNow = () => Date.now() + offset;

export const SEASON_XMAS_DEFAULT = 'auto';
const AUTO_ON = SEASON_XMAS_DEFAULT === 'auto' ? xmasNow() >= XMAS_OPEN : SEASON_XMAS_DEFAULT === true;
export const SEASON_XMAS = Q.has('xmas') ? Q.get('xmas') === '1' : AUTO_ON;
