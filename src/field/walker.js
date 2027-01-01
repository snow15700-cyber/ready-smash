// 👟🌊 걷는 곳마다 하나씩: 몸이 통통 뛰는 박자에 맞춰 발소리 + 배경 소리 (광장 plazaField.js · 겨울 마을 villageField.js)
import { audioBus } from '../audio.js';
import { fieldOn, LEVEL, onField } from './prefs.js';
import { air, footstep, loadField } from './sound.js';

const clamp = (v) => Math.max(0, Math.min(1, v));
export function createWalker() {
  let half = null, live = false, steps = 0; // live = 지금 배경 소리를 이쪽에서 내는 중 (다른 곳의 소리를 끄지 않게)
  const off = () => { half = null; if (live) { live = false; air({}); } };
  onField((v) => { if (!v) off(); });
  let kick = null, stopAt = 0;
  function skate(phase, { sp, push, kick: n, back }) { // 한 발 밀 때마다 '사악' · Space 힘주기는 더 크게 · 빠르게 가다 거꾸로 밀면 '촤악'
    const h = push ? Math.floor(phase / Math.PI) : null, now = performance.now(), power = kick != null && n !== kick; kick = n;
    if (back && sp > 3 && now - stopAt > 1500) { stopAt = now; footstep('stop', { vol: LEVEL.step * clamp(sp / 7) }); steps++; }
    else if (power || (h != null && h !== half && now - stopAt > 500)) { footstep('push', { vol: LEVEL.step * (power ? 1.3 : 0.45 + 0.4 * clamp(sp / 7)) }); steps++; }
    half = h;
  }
  return {
    off, get steps() { return steps; },
    /* phase = 걸음 박자(π마다 한 걸음), 안 걸으면 null · floor() = 바닥 이름 · wave·wind 0~1 · sk = ⛸️ 얼음 위일 때 { sp: 빠르기 m/초, push: 미는 중, kick: 힘주기 번호, back: 가던 쪽과 거꾸로 미는 중 } */
    tick(phase, floor, wave, wind, sk = null) {
      if (!fieldOn()) { off(); return; } if (!audioBus()) return; loadField(); live = true; air({ wave: LEVEL.wave * wave, wind: LEVEL.wind * wind, glide: sk ? LEVEL.glide * clamp(sk.sp / 7) : 0 }); if (sk) { skate(phase, sk); return; } kick = null;
      const h = phase == null ? null : Math.floor(phase / Math.PI); if (h != null && half != null && h !== half) { const k = floor(); if (k !== 'ice') { footstep(k, { vol: LEVEL.step }); steps++; } } half = h;
    },
  };
}
