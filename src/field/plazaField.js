// 👟🌊 광장을 걸을 때 내 발소리 + 물가 물결·바람 (docs/dev/plaza/sound.md). 내 화면에서만, 다른 사람 발소리는 없음
import { plazaApi, registerAddon } from '../ui/plazaAddons.js';
import { BLOCK } from '../xmas/carol.js';
import { floorAt, waterAt } from './floor.js';
import { fieldOn, setFieldOn } from './prefs.js';
import { fieldDebug } from './sound.js';
import { createWalker } from './walker.js';

const W = createWalker(), quiet = () => BLOCK.some((c) => document.body.classList.contains(c)); // 📦 잠입 중에는 그 놀이가 직접 냄
function frame(now, p, walking) {
  if (quiet()) { W.off(); return; } const wet = waterAt(p[0], p[1]), ride = document.body.classList.contains('isle-ride');
  W.tick(walking && !ride ? plazaApi.view?.phaseOf?.(plazaApi.myId?.()) ?? null : null, () => floorAt(p[0], p[1]), wet ** 1.5, 0.35 + 0.65 * (1 - wet));
}
registerAddon({ id: 'field_sound', order: 50, frame, hidden: W.off });
new MutationObserver(() => { if (quiet()) W.off(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); // 내 집·09시 덮개 동안은 광장 프레임이 안 불림
export const plazaFieldDebug = { get on() { return fieldOn(); }, get steps() { return W.steps; }, set: setFieldOn, sound: fieldDebug };
