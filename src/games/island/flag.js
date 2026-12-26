// 🏗️ 새 광장 섬 스위치 (docs/dev/plaza/redesign.md) — 다 될 때까지 숨겨 둠. 켤 때는 ISLE_DEFAULT만 true로
// 시험: ?isle=1 (켜기) · ?isle=0 (끄기)
export const ISLE_DEFAULT = false;
const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('isle');
export const ISLE = q == null ? ISLE_DEFAULT : q === '1';
