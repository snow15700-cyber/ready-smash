// 👟🌊 광장을 걸을 때 내 발소리 + 물가 물결·바람 (docs/dev/plaza/sound.md). 내 화면에서만, 다른 사람 발소리는 없음
//  · 끄기 = 메뉴 > 설정 > '발소리, 배경 소리' (이 기기에 기억). 소리 크기 단추(volume.js)도 그대로 먹음
import { audioBus } from '../audio.js';
import { plazaApi, registerAddon } from '../ui/plazaAddons.js';
import { BLOCK } from '../xmas/carol.js';
import { floorAt, waterAt } from './floor.js';
import { air, fieldDebug, footstep, loadField } from './sound.js';

const KEY = 'pp-field-sound', VOL = { step: 0.3, wave: 0.45, wind: 0.35 }; // ⚙️ 잠입보다 훨씬 작게 (늘 듣는 소리라)
let on = true, half = null, steps = 0; try { on = localStorage.getItem(KEY) !== '0'; } catch { /* 저장 안 됨 */ }
export const fieldOn = () => on;
export function setFieldOn(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장 안 됨 */ } if (!on) off(); }

const body = document.body.classList, mine = () => !body.contains('stealth-on'), quiet = () => !on || BLOCK.some((c) => body.contains(c)); // 📦 잠입 중에는 그 놀이가 직접 냄
const off = () => { half = null; if (mine()) air({}); };
function frame(now, p, walking) {
  if (quiet()) { off(); return; } if (!audioBus()) return; loadField();
  const ride = body.contains('isle-ride'), wet = waterAt(p[0], p[1]); air({ wave: VOL.wave * wet ** 1.5, wind: VOL.wind * (0.35 + 0.65 * (1 - wet)) });
  // 몸이 위아래로 통통 뛰는 박자(plazaView.js f.phase)에 맞춰, 발이 땅에 닿을 때마다
  const h = walking && !ride ? Math.floor((plazaApi.view?.phaseOf?.(plazaApi.myId?.()) ?? 0) / Math.PI) : null;
  if (h != null && half != null && h !== half) { footstep(floorAt(p[0], p[1]), { vol: VOL.step }); steps++; }
  half = h;
}
registerAddon({ id: 'field_sound', order: 50, frame, hidden: off });
new MutationObserver(() => { if (quiet()) off(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); // 내 집·09시 덮개 동안은 광장 프레임이 안 불림
export const plazaFieldDebug = { get on() { return on; }, get steps() { return steps; }, set: setFieldOn, sound: fieldDebug };
