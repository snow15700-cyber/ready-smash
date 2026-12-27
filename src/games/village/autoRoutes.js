// 🚙 보기용 차가 겨울 마을을 다니는 길 (docs/dev/village.md 33장) — three 없음, 점검: node src/games/village/checkAuto.mjs
//  모두 광장 쪽 다리에서 들어와 한 바퀴 돌고 다시 다리로 나감: 호수 한 바퀴 · 가운데 층 · 맨 위 층까지, 저마다 좌우 두 방향
import { ROADS, RING_R, T1_R, T2_R, pol } from './map.js';
import { laneOf } from './roadNet.js';
import { makePath } from './autoPath.js';

export const DECK = [84, 104]; // 다리에서 스르륵 나타나고 사라지는 z (남의 차 otherCars.js와 비슷하게)
export const EDGE = [-3.6, 0.65]; // 사람·세운 차를 비켜 갈 때 차선에서 벗어나도 되는 m [왼쪽, 오른쪽]
const D = Math.PI / 180, arc = (r, a0, a1) => { const n = Math.ceil((Math.abs(a1 - a0) * D * r) / 1.5); return Array.from({ length: n + 1 }, (_, i) => pol(r, a0 + ((a1 - a0) * i) / n)); };
const rev = (p) => [...p].reverse(), ring = (a, b) => arc(RING_R, a, b), t1 = (a, b) => arc(T1_R, a, b), out = ROADS.plaza.filter((p) => p[1] < DECK[1] + 4);
const LOOPS = {
  lake: () => ring(180, -180),
  mid: () => [...ring(180, 125), ...rev(ROADS.e1), ...t1(96, -96), ...ROADS.w1, ...ring(-125, -180)],
  top: () => [...ring(180, 125), ...rev(ROADS.e1), ...t1(96, 92), ...rev(ROADS.e2), ...arc(T2_R, 50, -50), ...ROADS.w2, ...t1(-92, -96), ...ROADS.w1, ...ring(-125, -180)],
};
export const ROUTES = Object.keys(LOOPS), made = new Map();
export function routeOf(name, flip = false) {
  const k = name + flip; if (made.has(k)) return made.get(k);
  const pts = [...rev(out), ...LOOPS[name](), ...out].map(([x, z]) => [flip ? -x : x, z]), P = makePath(laneOf(pts), { max: 8 }); made.set(k, P); return P;
}
export const deckFade = (z) => Math.min(1, Math.max(0, (DECK[1] - z) / (DECK[1] - DECK[0])));
