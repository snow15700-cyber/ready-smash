// 🛋️ 가구 분류 + 미리 찍은 목록 그림 — 가구점 창(furnShop.js)과 집 ✏️ 꾸미기(plazaHome.js)가 같이 씀 (분류를 바꾸면 두 곳이 같이 바뀜)
// 그림은 npm run thumbs(-- --furn)가 src/thumbs/furn/<id>.webp 로 찍어 둠 → 창을 열 때 3D로 찍지 않아 렉이 없음
import { FURNITURE } from './furniture.js';
import { NEW_FURNITURE } from './furnitureNew.js';

const FILES = import.meta.glob('../../thumbs/furn/*.webp', { eager: true, query: '?no-inline', import: 'default' });
export const furnThumb = (id) => FILES[`../../thumbs/furn/${id}.webp`] || '';

const NEW_IDS = new Set(NEW_FURNITURE.map((f) => f.id));
const ids = (test) => FURNITURE.filter(test).map((f) => f.id);
export const FURN_CATS = [
  { k: 'base', name: '🏠 기본', ids: ids((f) => !NEW_IDS.has(f.id) && !f.show && !f.npc) },
  { k: 'life', name: '🛋️ 생활', ids: ids((f) => NEW_IDS.has(f.id) && !f.set && !f.show) },
  { k: 'pong', name: '🏓 탁구장', ids: ids((f) => f.set === 'pong') },
  { k: 'winter', name: '❄️ 겨울', ids: ids((f) => f.set === 'winter') },
  { k: 'show', name: '🏆 전시', ids: ids((f) => f.show) },
  { k: 'npc', name: '이웃의 가구', ids: ids((f) => f.npc) }, // 🏠 npc.md 12장
];
export const furnCatOf = (id) => FURN_CATS.find((c) => c.ids.includes(id))?.k || 'base';
