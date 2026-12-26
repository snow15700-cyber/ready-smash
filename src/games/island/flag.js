// 🏗️ 새 광장 섬 스위치 (docs/dev/plaza/redesign.md) — 12/26 사용자 요청으로 켬(기본 광장). 되돌리기는 ISLE_DEFAULT만 false로
// 비교: ?isle=0 (옛 광장)
export const ISLE_DEFAULT = true;
const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('isle');
export const ISLE = q == null ? ISLE_DEFAULT : q === '1';
