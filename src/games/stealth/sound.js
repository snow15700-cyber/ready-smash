// 📦 잠입 낚시 — 짧은 소리 (합성음, 1단계 임시). 상자 쓰기 '툭' · '?' · '!' · 따돌림 · 잡힘 · 성공
import { audioBus } from '../../audio.js';

function note(B, f, t, len, { type = 'triangle', vol = 0.1, to = f } = {}) {
  const o = B.ctx.createOscillator(), g = B.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(B.out); o.start(t); o.stop(t + len + 0.02);
}
function thud(B, t, f, vol) { const s = B.ctx.createBufferSource(), q = B.ctx.createBiquadFilter(), g = B.ctx.createGain(); s.buffer = B.noise; q.type = 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); s.connect(q).connect(g).connect(B.out); s.start(t, Math.random() * 0.2, 0.14); }
export function sfx(kind) {
  const B = audioBus(); if (!B?.noise) return; const t = B.ctx.currentTime + 0.005;
  if (kind === 'box') { thud(B, t + 0.1, 700, 0.5); note(B, 120, t + 0.1, 0.12, { type: 'sine', vol: 0.22, to: 70 }); }
  else if (kind === 'step') thud(B, t, 520, 0.34);
  else if (kind === 'reel') thud(B, t, 3200, 0.07);
  else if (kind === 'splash') { thud(B, t, 1800, 0.5); thud(B, t + 0.07, 900, 0.4); thud(B, t + 0.17, 2600, 0.16); }
  else if (kind === 'car') { thud(B, t, 380, 0.95); note(B, 150, t, 0.3, { type: 'sine', vol: 0.3, to: 46 }); note(B, 880, t + 0.05, 0.5, { vol: 0.07, to: 240 }); thud(B, t + 0.5, 600, 0.4); }
  else if (kind === 'off') { thud(B, t, 1500, 0.28); note(B, 190, t, 0.09, { type: 'sine', vol: 0.1, to: 280 }); }
  else if (kind === 'ask') { note(B, 392, t, 0.13, { vol: 0.12 }); note(B, 554, t + 0.12, 0.28, { vol: 0.12, to: 622 }); }
  else if (kind === 'chase') { for (const [f, v] of [[784, 0.1], [831, 0.08], [1175, 0.06]]) note(B, f, t, 0.62, { type: 'sawtooth', vol: v * 0.7 }); thud(B, t, 2600, 0.3); }
  else if (kind === 'lost') { note(B, 494, t, 0.16, { vol: 0.09 }); note(B, 392, t + 0.15, 0.3, { vol: 0.09 }); }
  else if (kind === 'goal') { [659, 880].forEach((f, i) => note(B, f, t + i * 0.09, 0.26, { vol: 0.11 })); }
  else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => note(B, f, t + i * 0.1, 0.34, { vol: 0.12 })); }
  else if (kind === 'caught') { [392, 330, 262, 196].forEach((f, i) => note(B, f, t + i * 0.15, 0.3, { vol: 0.13 })); }
}
