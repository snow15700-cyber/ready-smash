// 🎄 연말(크리스마스) 업데이트 숨김 스위치 (docs/dev/xmas.md 2-1)
const Q = new URLSearchParams(location.search);
// 개발 중: false (기본 꺼짐, 주소 뒤에 ?xmas=1 붙여서 테스트)
// 오픈 날: true  (기본 켜짐, ?xmas=0 으로 원래 광장 비교)
// 종료 날: false (원클릭 롤백)
export const SEASON_XMAS_DEFAULT = false;
export const SEASON_XMAS = Q.has('xmas') ? Q.get('xmas') === '1' : SEASON_XMAS_DEFAULT;
