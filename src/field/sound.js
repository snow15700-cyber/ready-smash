// 👟🌊 돌아다니는 곳의 소리: 바닥마다 다른 발소리 + 장소마다 다른 배경 소리 (docs/dev/plaza/sound.md). 광장(plazaField.js)·마을과 집(villageField.js)·📦 쉿, 낚시 금지가 같이 씀
import { audioBus } from '../audio.js';

const URLS = Object.fromEntries(Object.entries(import.meta.glob('./sounds/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(9, -4), v]));
const STEP = { road: 0.3, stone: 0.3, snow: 0.34, wood: 0.22, plank: 0.24, carpet: 0.16, push: 0.3, stop: 0.34 }, AIR = { wave: 0.26, wind: 0.13, glide: 0.1 }, PAD = 0.1; // ⚙️ 크기 (잠입 기준 = 1배) · PAD = 도는 소리 앞뒤에 덧댄 길이(초)
const bufs = {}; let asked = false, last = 0, lastOn = '';
export function loadField() {
  const B = audioBus(); if (!B || asked) return; asked = true;
  for (const [k, u] of Object.entries(URLS)) fetch(u).then((r) => r.arrayBuffer()).then((a) => B.ctx.decodeAudioData(a)).then((b) => { bufs[k] = b; }).catch((e) => console.warn('[발소리·배경 소리]', k, e));
}
/* 한 걸음. on = 바닥(floor.js floorAt · villageFloor.js) 또는 ⛸️ push 얼음 밀기·stop 급히 멈추기(1개뿐) · vol = 크기 배수 · wait = 몇 초 뒤. 소리를 냈으면 true. 같은 걸음이 잇달아 안 나오게 6개를 섞음 */
export function footstep(on, { vol = 1, wait = 0 } = {}) {
  const B = audioBus(), soft = on === 'soft', k = STEP[on] ? on : 'road'; lastOn = on; last = 1 + ((last + ((Math.random() * 5) | 0)) % 6); const b = bufs[k + (k === 'stop' ? 1 : last)]; if (!B || !b) return false;
  const s = B.ctx.createBufferSource(), g = B.ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = STEP[k] * vol * (soft ? 0.5 : 1) * (0.85 + Math.random() * 0.3); s.connect(g).connect(B.out); s.start(B.ctx.currentTime + wait); return true;
}
/* wave 물결 · wind 바람 · glide 얼음 위 미끄러짐, 크기 0~1. 매 프레임 불러도 됨 (자리가 바뀌면 1초쯤에 걸쳐 스르륵) · 빈 {} = 끔 */
const airs = {};
export function air(w) {
  const B = audioBus(); if (!B) return; const t = B.ctx.currentTime;
  for (const k in AIR) {
    const v = w[k] || 0; let A = airs[k];
    if (!A) { const b = bufs[k]; if (!v || !b) continue; const s = B.ctx.createBufferSource(), g = B.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = b.duration - PAD; g.gain.value = 0; s.connect(g).connect(B.out); s.start(t, PAD + Math.random() * (b.duration - PAD * 2)); A = airs[k] = { s, g, v: 0 }; }
    if (!v) { A.g.gain.setTargetAtTime(0, t, 0.3); A.s.stop(t + 2); delete airs[k]; } else if (Math.abs(v - A.v) > 0.01) { A.v = v; A.g.gain.setTargetAtTime(AIR[k] * v, t, 0.4); }
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) air({}); }); // 다른 탭을 보는 동안은 조용히 (돌아오면 다음 프레임에 다시 켜짐)
export const fieldDebug = () => ({ foot: lastOn, air: Object.fromEntries(Object.entries(airs).map(([k, A]) => [k, +A.v.toFixed(2)])), bufs: Object.keys(bufs).length });
