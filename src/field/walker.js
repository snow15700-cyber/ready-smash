// 👟🌊 걷는 곳마다 하나씩: 몸이 통통 뛰는 박자에 맞춰 발소리 + 배경 소리 (광장 plazaField.js · 겨울 마을 villageField.js)
import { audioBus } from '../audio.js';
import { fieldOn, LEVEL, onField } from './prefs.js';
import { air, footstep, loadField } from './sound.js';

export function createWalker() {
  let half = null, live = false, steps = 0; // live = 지금 배경 소리를 이쪽에서 내는 중 (다른 곳의 소리를 끄지 않게)
  const off = () => { half = null; if (live) { live = false; air({}); } };
  onField((v) => { if (!v) off(); });
  return {
    off, get steps() { return steps; },
    /* phase = 걸음 박자(π마다 한 걸음), 안 걸으면 null · floor() = 바닥 이름 · wave·wind 0~1 */
    tick(phase, floor, wave, wind) {
      if (!fieldOn()) { off(); return; } if (!audioBus()) return; loadField(); live = true; air({ wave: LEVEL.wave * wave, wind: LEVEL.wind * wind });
      const h = phase == null ? null : Math.floor(phase / Math.PI); if (h != null && half != null && h !== half) { const k = floor(); if (k !== 'ice') { footstep(k, { vol: LEVEL.step }); steps++; } } half = h;
    },
  };
}
