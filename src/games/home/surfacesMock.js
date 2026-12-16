// 🏠 ④ 벽지·바닥 시안 (home-mock.html ?v=S-…) — 벽지 8 · 바닥 6 모아 보기 + 방마다 다르게 칠한 집 예시
import { HOUSE_PLANS } from './plans.js';
import { WALLPAPERS, FLOORS } from './surfaces.js';
import { COL } from './homeBuild.js';

const plan = (id) => HOUSE_PLANS.find((p) => p.id === id);
// 작은 방 칸(바닥 2.5×2.5 + 뒤·왼쪽 벽)을 cols 줄로 늘어놓기
function booths(k, list, cols, deco) {
  const S = 2.5, gap = 1.3;
  list.forEach((d, i) => {
    const x0 = (i % cols) * (S + gap), z0 = Math.floor(i / cols) * (S + gap + 0.6);
    k.room(d.name, x0, z0, x0 + S, z0 + S, { color: COL.oak, seed: 40 + i });
    k.wall([x0, z0], [x0 + S, z0], { paint: COL.cream, h: 2.0 });
    k.wall([x0, z0 + S], [x0, z0], { paint: COL.cream, h: 2.0 });
  });
  k.restyle(list.map(deco));
  const w = cols * (S + gap) - gap, rows = Math.ceil(list.length / cols), d = rows * (S + gap + 0.6) - gap - 0.6;
  return { noChar: true, cam: { target: [w / 2, 0.2, d / 2 + 0.3], dir: [0.35, 1.05, 1], dist: Math.max(w, d * 1.6) * 1.55 + 3 } };
}
export const SURF_VIEWS = [
  { id: 'S-w', size: 'S', ref: 'map', name: '벽지 8', note: '단색 4(크림·민트·하늘·분홍) + 무늬 4(줄무늬·물방울·나무 판자·탁구 무늬)',
    build(k) { return booths(k, WALLPAPERS, 4, (d) => ({ w: d.id })); } },
  { id: 'S-f', size: 'S', ref: 'map', name: '바닥 6', note: '나무 마루 3색 + 체크 타일·포근한 카펫·탁구대 바닥',
    build(k) { return booths(k, FLOORS, 3, (d) => ({ w: 'w_cream', f: d.id })); } },
  { id: 'S-2A', size: 'S', ref: 'map', name: '투룸에 칠해 보기', note: '거실 = 탁구 무늬 + 탁구대 바닥 · 침실 = 물방울 + 카펫 (사이 벽은 양쪽 면이 따로)',
    build(k) { const info = plan('2-A').build(k); k.restyle([{ w: 'w_pong', f: 'f_table' }, { w: 'w_dot', f: 'f_carpet' }]); return info; } },
  { id: 'S-3B', size: 'S', ref: 'map', name: '쓰리룸에 칠해 보기', note: '침실 = 분홍 + 밝은 마루 · 거실 = 줄무늬 + 체크 타일 · 취미방 = 나무 판자 + 짙은 마루',
    build(k) { const info = plan('3-B').build(k); k.restyle([{ w: 'w_blush', f: 'f_pale' }, { w: 'w_stripe', f: 'f_check' }, { w: 'w_plank', f: 'f_walnut' }]); return info; } },
  { id: 'S-3A', size: 'S', ref: 'map', name: 'ㄱ자 거실에 칠해 보기', note: '거실(ㄱ자 두 칸 모두) = 하늘 + 체크 타일 · 침실 = 민트 + 카펫 · 취미방 = 탁구 무늬 + 탁구대',
    build(k) { const info = plan('3-A').build(k); k.restyle([{ w: 'w_sky', f: 'f_check' }, { w: 'w_mint', f: 'f_carpet' }, { w: 'w_pong', f: 'f_table' }]); return info; } },
];
