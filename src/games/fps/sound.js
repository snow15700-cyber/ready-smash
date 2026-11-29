import { TUNE } from './tune.js';
// FPS 소리 (Web Audio 합성 — 녹음 파일 없음)
let ac = null, out = null, noiseBuf = null;
export function initSound() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.connect(ac.destination);
    out = ac.createGain(); out.gain.value = 0.7; out.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch { ac = null; }
}
export function setVolume(v) { if (out) out.gain.value = v; }

function env(g, at, a, peak, dur) {
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + a);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
}
function noise(dur, { type = 'bandpass', f = 2000, f2 = null, q = 1, gain = 0.3, a = 0.002, delay = 0 } = {}) {
  if (!ac) return;
  const at = ac.currentTime + delay;
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, at); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, at + dur);
  const g = ac.createGain(); env(g, at, a, gain, dur);
  s.connect(fl); fl.connect(g); g.connect(out); s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.02);
}
function tone(f, dur, { type = 'sine', f2 = null, gain = 0.3, a = 0.002, delay = 0 } = {}) {
  if (!ac) return;
  const at = ac.currentTime + delay;
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  const g = ac.createGain(); env(g, at, a, gain, dur);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.02);
}

// ── 쏘는 소리 (fps.md 11장 ②). 맞힘 소리는 ③에서 ──
const N = TUNE.snd;
// 기본 샷: 장난감 블래스터 '퓩' (짧게 높은 데서 떨어지는 소리 + 딸깍)
export function shot() {
  const f = N.shotPitch * (0.96 + Math.random() * 0.08); // 매번 살짝 달라서 덜 질림
  tone(f, 0.08, { type: 'square', f2: f * 0.32, gain: N.shot * 0.35 });
  tone(f * 0.5, 0.06, { type: 'triangle', f2: f * 0.2, gain: N.shot * 0.5 });
  noise(0.03, { type: 'highpass', f: 3500, gain: N.shot * 0.4 });
}
// 차지 샷: 차지한 만큼 낮고 크게 '쿵 — 슈욱'
export function chargeShot(k) {
  const g = N.boom * (0.35 + 0.65 * k);
  tone(180 - 80 * k, 0.18 + 0.4 * k, { f2: 38, gain: g }); // 쿵 (몸으로 느끼는 낮은 소리)
  tone(900 - 400 * k, 0.12 + 0.15 * k, { type: 'sawtooth', f2: 120, gain: g * 0.18 }); // 뿅
  noise(0.25 + 0.5 * k, { type: 'lowpass', f: 2400, f2: 200, gain: g * 0.5, a: 0.005 }); // 슈욱 (바람)
}
// 차지 중 모이는 소리: 누르는 동안 계속, 차지할수록 높아지고 떨림이 빨라짐
let hum = null;
export function humStart() {
  if (!ac || hum) return;
  const at = ac.currentTime;
  const o1 = ac.createOscillator(); o1.type = 'sawtooth';
  const o2 = ac.createOscillator(); o2.type = 'triangle';
  const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 6;
  const trem = ac.createOscillator(); const tg = ac.createGain(); tg.gain.value = 0.35; // 떨림
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(N.hum * 0.5, at + 0.12);
  const amp = ac.createGain(); amp.gain.value = 0.65; trem.connect(tg); tg.connect(amp.gain);
  o1.connect(fl); o2.connect(fl); fl.connect(amp); amp.connect(g); g.connect(out);
  for (const o of [o1, o2, trem]) o.start(at);
  hum = { o1, o2, fl, trem, g };
  humSet(0);
}
export function humSet(k) {
  if (!hum) return;
  const at = ac.currentTime, f = N.humFrom * Math.pow(N.humTo / N.humFrom, k);
  hum.o1.frequency.setTargetAtTime(f, at, 0.03); hum.o2.frequency.setTargetAtTime(f * 2.005, at, 0.03);
  hum.fl.frequency.setTargetAtTime(400 + 3000 * k, at, 0.03);
  hum.trem.frequency.setTargetAtTime(4 + 18 * k, at, 0.05);
  hum.g.gain.setTargetAtTime(N.hum * (0.5 + 0.5 * k), at, 0.05);
}
export function humStop(fast = true) {
  if (!hum) return;
  const at = ac.currentTime, h = hum; hum = null;
  h.g.gain.cancelScheduledValues(at); h.g.gain.setTargetAtTime(0.0001, at, fast ? 0.015 : 0.08);
  for (const o of [h.o1, h.o2, h.trem]) o.stop(at + 0.4);
}
// 꽉 찼을 때 한 번 '딩~'
export function full() { tone(1320, 0.5, { type: 'triangle', gain: N.full }); tone(1980, 0.4, { gain: N.full * 0.5, delay: 0.04 }); }

export function dash() { noise(0.22, { type: 'bandpass', f: 600, f2: 2600, q: 0.8, gain: 0.35, a: 0.02 }); }
export function jump() { noise(0.08, { type: 'lowpass', f: 900, gain: 0.12 }); }
export function land(k = 1) { noise(0.07, { type: 'lowpass', f: 400, gain: 0.25 * k }); tone(90, 0.08, { f2: 50, gain: 0.25 * k }); }
export function pad() { tone(220, 0.35, { f2: 880, gain: 0.3 }); tone(330, 0.3, { type: 'triangle', f2: 1320, gain: 0.12 }); }
export function step() { noise(0.035, { type: 'lowpass', f: 700, gain: 0.07 }); }
export function dashReady() { tone(1760, 0.06, { type: 'triangle', gain: 0.07 }); }
