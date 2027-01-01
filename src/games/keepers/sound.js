// 👩‍🍳 사장님들 일하는 소리 (docs/dev/shopkeepers.md 4장): 약 4m 안에서만 작게. 모두 합성음, 켜진 소리가 없으면 아무것도 안 함
import { audioBus } from '../../audio.js';

export const HEAR = 4; // m
export function playWork(kind, d = 0, pan = 0) {
  const A = audioBus(), v = Math.max(0, 1 - d / HEAR); if (!A || v <= 0) return;
  const { ctx, out } = A, t = ctx.currentTime + 0.005, g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = v * 0.5; p.pan.value = pan; g.connect(p).connect(out);
  const hiss = (at, f, q, a, len, type = 'bandpass', f2 = f) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), e = ctx.createGain(); s.buffer = A.noise; b.type = type; b.frequency.setValueAtTime(f, t + at); b.frequency.linearRampToValueAtTime(f2, t + at + len); b.Q.value = q; e.gain.setValueAtTime(0.0001, t + at); e.gain.linearRampToValueAtTime(a, t + at + Math.min(0.02, len * 0.2)); e.gain.exponentialRampToValueAtTime(0.0001, t + at + len); s.connect(b).connect(e).connect(g); s.start(t + at, Math.random() * 0.3, len + 0.05); };
  const tone = (at, f, a, len, f2 = f, type = 'sine') => { const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(f2, t + at + len); e.gain.setValueAtTime(0.0001, t + at); e.gain.linearRampToValueAtTime(a, t + at + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + at + len); o.connect(e).connect(g); o.start(t + at); o.stop(t + at + len + 0.02); };
  const r = 0.94 + Math.random() * 0.12;
  if (kind === 'knead') { tone(0, 120 * r, 0.22, 0.13, 74); hiss(0, 480 * r, 0.9, 0.12, 0.1); }
  else if (kind === 'slam') { tone(0, 150, 0.55, 0.16, 62); hiss(0, 900, 0.7, 0.34, 0.07); }
  else if (kind === 'flour') hiss(0, 3600, 0.8, 0.09, 0.22, 'bandpass', 2200);
  else if (kind === 'roll') hiss(0, 260 * r, 1.4, 0.16, 0.4, 'bandpass', 340);
  else if (kind === 'clap') { hiss(0, 1300 * r, 1, 0.2, 0.05); tone(0, 260, 0.05, 0.05, 190); }
  else if (kind === 'chop') { tone(0, 410 * r, 0.16, 0.05, 260); hiss(0, 2100 * r, 1.3, 0.2, 0.03); }
  else if (kind === 'hone') { hiss(0, 4300 * r, 3.2, 0.11, 0.42, 'bandpass', 6100); tone(0.02, 2900 * r, 0.006, 0.4, 3300); }
  else if (kind === 'splash') { hiss(0, 1100, 0.6, 0.34, 0.38, 'bandpass', 2600); tone(0.05, 420, 0.07, 0.12, 900); tone(0.16, 620, 0.05, 0.1, 1200); }
  else if (kind === 'flop') { tone(0, 190 * r, 0.24, 0.09, 110); hiss(0, 1500 * r, 0.8, 0.16, 0.06); }
  else if (kind === 'wipe') hiss(0, 1700 * r, 0.9, 0.07, 0.3, 'bandpass', 1100);
  else if (kind === 'step') { tone(0, 130 * r, 0.1, 0.06, 90); hiss(0, 520, 1, 0.06, 0.04); }
  else if (kind === 'ting') { tone(0, 2637, 0.07, 0.7, 2630); tone(0.01, 5274, 0.03, 0.45, 5270); }
  // 푸드트럭
  else if (kind === 'pour') hiss(0, 620 * r, 1.2, 0.1, 0.6, 'bandpass', 900);
  else if (kind === 'drip') { tone(0, 900 * r, 0.03, 0.08, 1300); hiss(0, 1500, 1, 0.04, 0.4, 'bandpass', 2000); }
  else if (kind === 'sizzle') hiss(0, 5200, 0.7, 0.1, 0.9, 'bandpass', 3800);
  else if (kind === 'clank') { tone(0, 740 * r, 0.1, 0.12, 690, 'triangle'); hiss(0, 2600, 1.4, 0.16, 0.05); }
  else if (kind === 'crank') { hiss(0, 900 * r, 2.6, 0.1, 0.22, 'bandpass', 620); tone(0, 330 * r, 0.03, 0.08, 290); }
  else if (kind === 'squeeze') hiss(0, 1900 * r, 1.6, 0.05, 0.35, 'bandpass', 1300);
  else if (kind === 'pop') { tone(0, 520, 0.09, 0.07, 820); hiss(0, 1800, 1, 0.07, 0.04); }
  else if (kind === 'toss') hiss(0, 700, 1, 0.12, 0.35, 'bandpass', 1900);
  else if (kind === 'catch') { hiss(0, 2800, 0.8, 0.22, 0.12); tone(0, 210, 0.12, 0.08, 140); }
  setTimeout(() => p.disconnect(), 1600);
}
