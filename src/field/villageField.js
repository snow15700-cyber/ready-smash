// 👟🌊 겨울 마을·내 집·가구점에서 내 발소리 + ⛸️ 스케이트 + 마을의 바람·바다 물결 (docs/dev/plaza/sound.md) — home/homeView.js가 매 프레임 부름
import { createWalker } from './walker.js';
import { villageAir, villageFloor } from './villageFloor.js';

const RUG = { rug: [1.5, 1.5], furRug: [1.5, 1] }; // 러그 [가로, 세로] m
const W = createWalker(), B = document.body.classList;
new MutationObserver(() => { if (!B.contains('home-on') || B.contains('cover-on')) W.off(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
/* phase = 걷는 박자(안 걸으면 null, 스케이트는 늘) · indoor = 집·가게 안이면 그 자리 바닥 이름을 주는 함수, 마을이면 null · sk = ⛸️ (walker.js) */
export function villageField(x, z, phase, indoor, sk) {
  if (B.contains('cover-on')) { W.off(); return; } if (indoor) { W.tick(phase, indoor, 0, 0); return; }
  const a = villageAir(x, z); W.tick(phase, () => villageFloor(x, z), a.wet ** 1.5, a.wind, sk);
}
/* 집 안 바닥: id = 깔린 바닥(home/surfaces.js FLOORS) · items = 놓은 가구(러그 위는 카펫 소리) */
export function roomFloor(id, items, x, z) {
  for (const it of items || []) { const d = RUG[it.f]; if (d && !it.t && Math.abs(x - it.x) < d[it.r % 2] / 2 && Math.abs(z - it.z) < d[1 - (it.r % 2)] / 2) return 'carpet'; }
  return id === 'f_carpet' ? 'carpet' : id === 'f_check' ? 'stone' : 'plank';
}
export const villageFieldOff = W.off, villageFieldDebug = { get steps() { return W.steps; }, floor: villageFloor, room: roomFloor };
