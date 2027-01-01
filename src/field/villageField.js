// 👟🌊 겨울 마을을 걸을 때 내 발소리 + 바람·바다 물결 (docs/dev/plaza/sound.md) — home/homeView.js가 매 프레임 부름
import { createWalker } from './walker.js';
import { villageAir, villageFloor } from './villageFloor.js';

const W = createWalker(), B = document.body.classList;
new MutationObserver(() => { if (!B.contains('home-on') || B.contains('cover-on')) W.off(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
/* out = 마을에 나와 있음(집·가게 안이면 거짓) · walk = 두 발로 걷는 중(스케이트·차·썰매 아님) */
export function villageField(out, walk, x, z, phase) {
  if (!out || B.contains('cover-on')) { W.off(); return; } const a = villageAir(x, z); W.tick(walk ? phase : null, () => villageFloor(x, z), a.wet ** 1.5, a.wind);
}
export const villageFieldOff = W.off, villageFieldDebug = { get steps() { return W.steps; }, floor: villageFloor };
