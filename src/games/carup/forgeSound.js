// 🚗 강화 소리 (carup.md 3-4장): 두근두근 올라가는 소리 → '쿵' → 성공 비트 (+ 5강↑ 성스러운 합창)
//  · 사용자가 준 음원(12/27)을 재 본 숫자로 코드가 다시 연주 — 강화 단계마다 다른 길이(1.35~10.35초)에 늘 딱 맞게. 합창(holy)만 녹음 그대로
//  · 원곡은 음 높이가 서로 달라(비트 솔#·합창 도미솔) 비트를 '도'로, 올라가는 소리 끝을 '솔'로 옮겨 겹쳐도 어울리게 함
//  · 결과가 나오기 전에는 성공·실패가 똑같이 들림 (미리 알 수 없게)
import { audioBus, playUI } from '../../audio.js';
import holyUrl from '../../sounds/holy.mp3?url';

export const HOLY_LV = 5; // 이 단계부터 성공하면 합창을 더함
const FAN_LV = 8, TOP_LV = 11; // 팡파르(8~10강) · 가장 큰 마무리(11강부터)
const STEP = 60 / 143.3 / 4; // 비트 한 칸 (원곡 빠르기)
const TICK = 0.125; // 올라가는 소리의 '틱' 간격 (원곡 그대로)

// ── 소리 조각 (bus = { ctx, out, rev, noise })
function env(g, t, peak, a, hold, rel) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(peak * 0.001, t + a + hold + rel); g.gain.linearRampToValueAtTime(0, t + a + hold + rel + 0.01); }
function osc(b, out, t, f, { type = 'sine', amp = 0.1, a = 0.003, hold = 0, rel = 0.2, f0 = 0, slide = 0.05 } = {}) {
  const o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = type;
  if (f0) { o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f, t + slide); } else o.frequency.setValueAtTime(f, t);
  env(g, t, amp, a, hold, rel); o.connect(g).connect(out); o.start(t); o.stop(t + a + hold + rel + 0.03);
}
function hiss(b, out, t, { type = 'highpass', f = 7000, q = 0.7, amp = 0.1, a = 0.001, rel = 0.05 } = {}) {
  const s = b.ctx.createBufferSource(), flt = b.ctx.createBiquadFilter(), g = b.ctx.createGain(); s.buffer = b.noise; s.loop = true;
  flt.type = type; flt.frequency.value = f; flt.Q.value = q; env(g, t, amp, a, 0, rel); s.connect(flt).connect(g).connect(out); s.start(t, (t * 7.3) % 0.9); s.stop(t + a + rel + 0.03);
}
function group(b, vol, wet) { const out = b.ctx.createGain(); out.gain.value = vol; out.connect(b.out); const w = b.ctx.createGain(); w.gain.value = wet; out.connect(w).connect(b.rev); return out; }
let curve; // 낮은 소리를 살짝 찌그러뜨려 노트북 스피커에서도 들리게
const drive = () => { if (!curve) { curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 2.6) / Math.tanh(2.6); } return curve; };

/** 결과가 나오기 전: t부터 dur초 동안 올라가다가 t+dur에 '쿵'. tier 1~4가 높을수록 크게 */
export function buildUp(b, t, dur, tier, vol = 1) {
  const out = group(b, vol * (0.95 + tier * 0.08), 0.35), end = t + dur;
  // 1) 틱-톡 (끝에서 거꾸로 세어 '쿵'에 딱 맞음, 마지막은 두 배로 촘촘)
  const fast = Math.min(1, dur * 0.2);
  for (let x = TICK, i = 0; x < dur; i++) {
    const at = end - x, p = 1 - x / dur, strong = i % 2 === 1;
    hiss(b, out, at, { type: 'bandpass', f: 900 + 1500 * p, q: 2.2, amp: (strong ? 0.3 : 0.18) * (0.45 + 0.75 * p), rel: 0.035 });
    if (strong) osc(b, out, at, 58, { amp: 0.17 + 0.17 * p, rel: 0.1, f0: 150, slide: 0.03 });
    x += x < fast ? TICK / 2 : TICK;
  }
  // 2) 점점 올라가는 음 (레 → 솔) 두 겹
  for (const [mul, amp, type] of [[1, 0.05, 'sine'], [0.5, 0.045, 'triangle'], [1.006, 0.022, 'sine']]) {
    const o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(784 * mul, t); o.frequency.exponentialRampToValueAtTime(980 * mul, t + dur * 0.55); o.frequency.exponentialRampToValueAtTime(1568 * mul, t + dur * 0.92);
    g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(amp * 0.35, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(amp, end); g.gain.exponentialRampToValueAtTime(0.0005, end + 1.6);
    o.connect(g).connect(out); o.start(t); o.stop(end + 1.65);
  }
  // 낮게 깔린 '우웅' (솔)
  for (const [hz, amp] of [[49, 0.12], [98, 0.07], [98.6, 0.05]]) { const o = b.ctx.createOscillator(), g = b.ctx.createGain(); o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0.002, t); g.gain.linearRampToValueAtTime(amp * 0.5, t + Math.min(0.4, dur * 0.3)); g.gain.linearRampToValueAtTime(amp, end - 0.02); g.gain.linearRampToValueAtTime(0, end + 0.02); o.connect(g).connect(out); o.start(t); o.stop(end + 0.05); }
  // 3) 바람이 차오름
  const s = b.ctx.createBufferSource(), f = b.ctx.createBiquadFilter(), g = b.ctx.createGain(); s.buffer = b.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.6;
  f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(5200, end); g.gain.setValueAtTime(0.002, t); g.gain.exponentialRampToValueAtTime(0.03, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.2, end - 0.02); g.gain.linearRampToValueAtTime(0, end + 0.02);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(end + 0.05);
  // 4) '쿵' (낮게 가라앉음)
  osc(b, out, end, 41, { amp: 0.5, rel: 3.2, f0: 110, slide: 0.35 }); osc(b, out, end, 76, { type: 'triangle', amp: 0.16, rel: 1, f0: 200, slide: 0.2 });
  hiss(b, out, end, { type: 'lowpass', f: 1400, amp: 0.28, rel: 0.35 });
  return out;
}

/** 성공 비트. 2~4강 짧게(한 마디) · 5~7강 세 마디 · 8~10강 달리는 북 + 나팔 팡파르 · 11강부터 세 마디 + '두두둥' 마무리 */
export function success(b, t, lv, vol = 1) {
  const out = group(b, vol * 0.72, 0.3), ws = b.ctx.createWaveShaper(), low = b.ctx.createGain(); ws.curve = drive(); low.gain.value = 0.34; ws.connect(low).connect(out);
  const buzz = b.ctx.createBiquadFilter(); buzz.type = 'bandpass'; buzz.frequency.value = 420; buzz.Q.value = 0.5; buzz.connect(out); // 원곡 저음의 거친 결
  const T = (n) => t + n * STEP, long = lv >= HOLY_LV, top = lv >= TOP_LV, fan = lv >= FAN_LV && !top, C = 65.4, G = 49;
  const bass = (n, f, len) => { osc(b, ws, T(n), f, { amp: 0.8, a: 0.002, hold: len * STEP * 0.72, rel: len * STEP * 0.5, f0: f * 3, slide: 0.045 }); osc(b, buzz, T(n), f, { type: 'square', amp: 0.16, a: 0.004, hold: len * STEP * 0.6, rel: len * STEP * 0.5 }); hiss(b, out, T(n), { type: 'lowpass', f: 2600, amp: 0.3, rel: 0.03 }); };
  const snare = (n) => { hiss(b, out, T(n), { type: 'bandpass', f: 2100, q: 0.6, amp: 0.4, rel: 0.17 }); osc(b, out, T(n), 247, { type: 'triangle', amp: 0.16, rel: 0.1, f0: 340, slide: 0.03 }); };
  const bell = (n, f, amp, rel) => { osc(b, out, T(n), f, { type: 'triangle', amp, rel }); osc(b, out, T(n), f * 2.01, { amp: amp * 0.35, rel: rel * 0.6 }); };
  if (fan) { // 도 → 라 → 솔 → 도: 합창(도미솔)과 어울리는 길
    const kick = (n) => { osc(b, out, T(n), 48, { amp: 0.42, rel: 0.16, f0: 170, slide: 0.05 }); hiss(b, out, T(n), { type: 'lowpass', f: 3000, amp: 0.16, rel: 0.02 }); };
    const horn = (n, fs, len, amp) => { // 나팔: 톱니 두 겹이 '빠' 하고 열림
      const f = b.ctx.createBiquadFilter(), at = T(n), end = at + len * STEP; f.type = 'lowpass'; f.Q.value = 0.8; f.connect(out);
      f.frequency.setValueAtTime(500, at); f.frequency.exponentialRampToValueAtTime(3400, at + 0.06); f.frequency.exponentialRampToValueAtTime(1300, end + 0.2);
      for (const hz of fs) for (const d of [0.997, 1.003]) osc(b, f, at, hz * d, { type: 'sawtooth', amp: amp * 1.65, a: 0.018, hold: len * STEP * 0.75, rel: len * STEP * 0.4 + 0.1 });
    };
    bass(0, C, 15); bass(16, 55, 8); bass(24, G, 7); bass(32, C, 20);
    for (let n = 4; n < 32; n += 4) kick(n);
    for (const n of [4, 12, 20, 28, 29, 30, 31]) snare(n);
    for (let n = 2; n < 32; n++) if (n % 4) hiss(b, out, T(n), { f: 8200, amp: n % 4 === 2 ? 0.13 : 0.06, rel: 0.035 });
    hiss(b, out, T(0), { f: 5200, amp: 0.16, rel: 1.1 }); snare(32); hiss(b, out, T(32), { f: 5200, amp: 0.2, rel: 1.8 });
    horn(0, [392], 2, 0.07); horn(3, [392], 1, 0.06); horn(4, [523.3, 659.3], 8, 0.055); // 빰 · 빠-밤
    horn(16, [523.3, 659.3], 3, 0.055); horn(20, [659.3, 784], 3, 0.055); horn(24, [587.3, 784], 6, 0.055);
    horn(32, [523.3, 659.3, 784, 1046.5], 14, 0.05); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(32 + i, f, 0.05, 1.3));
    return out;
  }
  bass(0, C, 16); snare(8);
  if (long) { bass(24, G, 8); bass(32, C, 16); snare(28); snare(40); }
  if (top) { bass(48, C, 4); bass(52, C, 4); bass(56, G, 4); bass(60, C, 18); for (const n of [56, 57, 58, 59, 60]) snare(n); }
  for (let n = 1, N = top ? 60 : long ? 46 : 15; n < N; n += 2) if (n % 16 !== 15) hiss(b, out, T(n), { f: 8200, amp: n % 4 === 1 ? 0.09 : 0.14, rel: 0.04 });
  [523.3, 659.3, 784, 1046.5].forEach((f, i) => bell(i, f, 0.1, i === 3 ? 1.1 : 0.4)); // 도-미-솔-도
  if (long) [[24, 784], [26, 1046.5], [28, 1318.5], [32, 1568]].forEach(([n, f]) => bell(n, f, 0.07, n === 32 ? 1.4 : 0.35));
  if (top) [[60, 1046.5], [60, 1318.5], [60, 1568], [60, 2093]].forEach(([n, f]) => bell(n, f, 0.06, 1.8));
  return out;
}

// ── 합창 녹음 (강화 창에서 처음 강화할 때 한 번 받음)
let holy = null, holyWait = null;
export function loadHoly() {
  const b = audioBus(); if (!b || holy) return Promise.resolve(holy);
  return holyWait ||= fetch(holyUrl).then((r) => r.arrayBuffer()).then((a) => new Promise((ok, no) => b.ctx.decodeAudioData(a, ok, no))).then((buf) => (holy = buf)).catch(() => { holyWait = null; return null; });
}
function choir(b, t, vol) { if (!holy) return null; const out = b.ctx.createGain(), s = b.ctx.createBufferSource(); out.gain.value = 0.6 * vol; s.buffer = holy; s.connect(out).connect(b.out); s.start(t); return out; }

const fade = (g, sec) => { if (!g) return; const b = audioBus(), n = b.ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + sec); setTimeout(() => g.disconnect(), sec * 1000 + 100); };
let tail = []; // 아직 울리는 성공 소리 (바로 다시 강화하면 스르륵 끔)

/** 연출 하나의 소리. 매 프레임 frame(지난 초, 크기 0~1), 도중에 끝나면 stop() */
export function forgeSound(plan) {
  let up = null, said = false, begun = false; loadHoly();
  return {
    frame(t, vol = 1) {
      const b = audioBus(); if (!b) return;
      if (!begun) { // 도중부터 보기 시작했으면 올라가는 소리는 건너뜀
        begun = true; const left = plan.chargeDur - t;
        if (vol > 0.02 && t < 0.5 && left > 0.4) { tail.forEach((g) => fade(g, 0.25)); tail = []; up = buildUp(b, b.ctx.currentTime + 0.01, left, plan.tier, vol); }
      }
      if (said || t < plan.revealStart) return; said = true;
      if (up) { fade(up, plan.res.ok ? 0.9 : 0.45); up = null; }
      if (vol <= 0.02 || t > plan.revealStart + 0.6) return;
      if (plan.res.ok) { const n = b.ctx.currentTime + 0.01, lv = plan.res.toLv; tail = [success(b, n, lv, vol), lv >= HOLY_LV ? choir(b, n, vol) : null].filter(Boolean); } else if (plan.res.protected) playUI('point');
    },
    stop() { if (up) fade(up, 0.15); up = null; },
    /** 화면을 떠날 때: 울리던 성공 소리까지 */
    hush() { this.stop(); tail.forEach((g) => fade(g, 0.3)); tail = []; },
  };
}
