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
// 느낌 3가지(⚙️ '소리 느낌'): light 가볍게 · heavy 묵직 · horn 뱃고동
const N = TUNE.snd;
let style = 'heavy';
export function setStyle(s) { style = s; }
// 묵직·뱃고동용: 살짝 찌그러뜨려 두껍게 만드는 길
let fat = null;
function fatBus() {
  if (fat || !ac) return fat;
  const ws = ac.createWaveShaper(), n = 1024, c = new Float32Array(n), d = N.drive;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * d) / Math.tanh(d); }
  ws.curve = c; ws.connect(out); fat = ws; return fat;
}
// 버티는 소리 모양: 올라와서(a) 버티다가(hold) 사라짐(rel)
function sus(g, at, a, peak, hold, rel) {
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + a);
  g.gain.setValueAtTime(peak, at + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, at + a + hold + rel);
}
// 뱃고동 '뿌—': 살짝 어긋난 톱니파 여러 개(5도 화음) → 낮은 거름망. drop = 끝에서 음이 내려가는 비율
function horn(f, { a = 0.04, hold = 0.2, rel = 0.3, gain = 0.3, cut = 700, cut2 = 300, drop = 0.94, delay = 0 } = {}) {
  if (!ac) return;
  const at = ac.currentTime + delay, end = at + a + hold + rel;
  const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 1.5;
  fl.frequency.setValueAtTime(cut * 0.4, at); fl.frequency.exponentialRampToValueAtTime(cut, at + a + 0.02); fl.frequency.exponentialRampToValueAtTime(cut2, end);
  const g = ac.createGain(); sus(g, at, a, gain, hold, rel);
  fl.connect(g); g.connect(fatBus());
  for (const [m, det, v] of [[1, -6, 1], [1, 7, 1], [1.5, 3, 0.6], [0.5, 0, 0.7]]) { // 바탕음 둘 · 5도 위 · 한 옥타브 아래
    const o = ac.createOscillator(); o.type = m === 0.5 ? 'sine' : 'sawtooth'; o.detune.value = det;
    o.frequency.setValueAtTime(f * m, at); o.frequency.setValueAtTime(f * m, at + a + hold); o.frequency.exponentialRampToValueAtTime(f * m * drop, end);
    const og = ac.createGain(); og.gain.value = v * 0.4; o.connect(og); og.connect(fl); o.start(at); o.stop(end + 0.05);
  }
}
// 낮은 '쿵' (몸으로 느끼는 소리)
function thump(f, f2, dur, gain, delay = 0) {
  if (!ac) return;
  const at = ac.currentTime + delay;
  const o = ac.createOscillator(); o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  const g = ac.createGain(); env(g, at, 0.004, gain, dur); o.connect(g); g.connect(fatBus()); o.start(at); o.stop(at + dur + 0.02);
}

// 기본 샷
export function shot() {
  const r = 0.96 + Math.random() * 0.08; // 매번 살짝 달라서 덜 질림
  if (style === 'light') {
    const f = N.light.shotPitch * r;
    tone(f, 0.08, { type: 'square', f2: f * 0.32, gain: N.shot * 0.35 });
    tone(f * 0.5, 0.06, { type: 'triangle', f2: f * 0.2, gain: N.shot * 0.5 });
    noise(0.03, { type: 'highpass', f: 3500, gain: N.shot * 0.4 });
  } else if (style === 'heavy') { // '둥'
    const f = N.heavy.shotPitch * r;
    thump(f, f * 0.35, 0.22, N.shot * 1.6);
    noise(0.14, { type: 'lowpass', f: 900, f2: 120, gain: N.shot * 0.7, a: 0.003 });
    noise(0.02, { type: 'bandpass', f: 1400, q: 1.2, gain: N.shot * 0.25 });
  } else { // 뱃고동 짧게 '뿝'
    const f = N.horn.note * r;
    horn(f, { a: 0.012, hold: 0.05, rel: 0.14, gain: N.shot * 1.3, cut: 900, cut2: 200, drop: 0.85 });
    thump(f * 1.2, f * 0.5, 0.16, N.shot * 1.2);
  }
}
// 차지 샷: 차지한 만큼 낮고 크고 길게
export function chargeShot(k) {
  const g = N.boom * (0.35 + 0.65 * k);
  if (style === 'light') {
    tone(180 - 80 * k, 0.18 + 0.4 * k, { f2: 38, gain: g });
    tone(900 - 400 * k, 0.12 + 0.15 * k, { type: 'sawtooth', f2: 120, gain: g * 0.18 });
    noise(0.25 + 0.5 * k, { type: 'lowpass', f: 2400, f2: 200, gain: g * 0.5, a: 0.005 });
  } else if (style === 'heavy') { // '쿵——'
    const f = N.heavy.boomPitch * (1 - 0.3 * k);
    thump(f, 22, 0.35 + 0.9 * k, g * 1.5);
    thump(f * 2, 40, 0.15 + 0.3 * k, g * 0.5);
    noise(0.4 + 0.9 * k, { type: 'lowpass', f: 1200, f2: 60, gain: g * 0.7, a: 0.004 });
  } else { // '뿌우우—' + '쿵'
    const H = N.horn, f = H.blast * (1.25 - 0.25 * k), len = 0.25 + (H.len - 0.25) * k;
    horn(f, { a: 0.03, hold: len * 0.55, rel: len * 0.45, gain: g * 1.1, cut: 600 + 700 * k, cut2: 180, drop: 0.9 });
    thump(f * 1.4, 24, 0.3 + 0.6 * k, g * 1.4);
    noise(0.3 + 0.6 * k, { type: 'lowpass', f: 700, f2: 60, gain: g * 0.4, a: 0.005 });
  }
}
// 맞힘 (쏜 나에게만 들림, fps.md 11장 ③): s = 세기(데미지 ÷ 100), kill = 쓰러뜨림
export function hit(s, kill) {
  if (style === 'light') {
    tone(1900 - 600 * s, 0.06 + 0.1 * s, { type: 'triangle', f2: 900, gain: N.hit * (0.5 + 0.5 * s) });
    if (kill) { tone(880, 0.12, { type: 'triangle', gain: N.hit * 0.6, delay: 0.05 }); tone(1320, 0.2, { type: 'triangle', gain: N.hit * 0.6, delay: 0.12 }); }
    return;
  }
  // 묵직·뱃고동: '퍽' (낮은 몸통 소리 + 짧은 탁)
  thump(170 - 80 * s, 45, 0.09 + 0.25 * s, N.hit * (0.9 + 1.1 * s));
  noise(0.05 + 0.15 * s, { type: 'bandpass', f: 1300 - 600 * s, q: 1.1, gain: N.hit * (0.5 + 0.5 * s) });
  if (kill) { thump(95, 28, 0.5 + 0.4 * s, N.hit * 1.6, 0.04); noise(0.45, { type: 'lowpass', f: 900, f2: 70, gain: N.hit * 0.6, delay: 0.04 }); }
}
// 차지 중 모이는 소리: 누르는 동안 계속, 차지할수록 높아지고(밝아지고) 떨림이 빨라짐
let hum = null;
const humOf = () => (style === 'light' ? { from: N.light.humFrom, to: N.light.humTo, c0: 400, c1: 3400, t0: 4, t1: 22, vol: 1 }
  : style === 'heavy' ? { from: N.heavy.humFrom, to: N.heavy.humTo, c0: 150, c1: 1100, t0: 3, t1: 14, vol: 2 }
  : { from: N.horn.humFrom, to: N.horn.humTo, c0: 180, c1: 1400, t0: 2, t1: 9, vol: 2.2 });
export function humStart() {
  if (!ac || hum) return;
  const at = ac.currentTime, H = humOf();
  const o1 = ac.createOscillator(); o1.type = 'sawtooth';
  const o2 = ac.createOscillator(); o2.type = style === 'light' ? 'triangle' : 'sawtooth';
  const o3 = ac.createOscillator(); o3.type = 'sine'; // 한 옥타브 아래 (묵직·뱃고동)
  const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = style === 'light' ? 6 : 2;
  const trem = ac.createOscillator(); const tg = ac.createGain(); tg.gain.value = style === 'light' ? 0.35 : 0.2; // 떨림
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(N.hum * 0.5 * H.vol, at + (style === 'light' ? 0.12 : 0.3));
  const amp = ac.createGain(); amp.gain.value = 0.65; trem.connect(tg); tg.connect(amp.gain);
  const o3g = ac.createGain(); o3g.gain.value = style === 'light' ? 0 : 0.8;
  o1.connect(fl); o2.connect(fl); o3.connect(o3g); o3g.connect(fl); fl.connect(amp); amp.connect(g); g.connect(style === 'light' ? out : fatBus());
  for (const o of [o1, o2, o3, trem]) o.start(at);
  hum = { o1, o2, o3, fl, trem, g, H };
  humSet(0);
}
export function humSet(k) {
  if (!hum) return;
  const at = ac.currentTime, H = hum.H, f = H.from * Math.pow(H.to / H.from, k);
  hum.o1.frequency.setTargetAtTime(f, at, 0.03); hum.o2.frequency.setTargetAtTime(style === 'light' ? f * 2.005 : f * 1.505, at, 0.03); // 가볍게: 옥타브 · 나머지: 5도
  hum.o3.frequency.setTargetAtTime(f * 0.5, at, 0.03);
  hum.fl.frequency.setTargetAtTime(H.c0 * Math.pow(H.c1 / H.c0, k), at, 0.03);
  hum.trem.frequency.setTargetAtTime(H.t0 + (H.t1 - H.t0) * k, at, 0.05);
  hum.g.gain.setTargetAtTime(N.hum * H.vol * (0.5 + 0.5 * k), at, 0.05);
}
export function humStop(fast = true) {
  if (!hum) return;
  const at = ac.currentTime, h = hum; hum = null;
  h.g.gain.cancelScheduledValues(at); h.g.gain.setTargetAtTime(0.0001, at, fast ? 0.015 : 0.08);
  for (const o of [h.o1, h.o2, h.o3, h.trem]) o.stop(at + 0.4);
}
// 꽉 찼을 때 한 번
export function full() {
  if (style === 'light') { tone(1320, 0.5, { type: 'triangle', gain: N.full }); tone(1980, 0.4, { gain: N.full * 0.5, delay: 0.04 }); }
  else if (style === 'heavy') { const f = N.heavy.fullPitch; for (const [m, v] of [[1, 1], [2.76, 0.4], [5.4, 0.2]]) tone(f * m, 1.4, { gain: N.full * 1.6 * v, a: 0.004 }); } // 낮은 징 '웅~'
  else { const f = N.horn.fullPitch; horn(f * 1.5, { a: 0.03, hold: 0.12, rel: 0.12, gain: N.full * 1.4, cut: 900 }); horn(f * 1.5, { a: 0.03, hold: 0.25, rel: 0.4, gain: N.full * 1.4, cut: 900, delay: 0.32 }); } // '뿌, 뿌우—'
}
// ⚙️ '▶ 들어 보기'용
export function preview(kind) {
  if (kind === 'shot') shot();
  else if (kind === 'full') full();
  else if (kind === 'charge') chargeShot(1);
  else if (kind === 'hum') { humStart(); let k = 0; const id = setInterval(() => { k += 0.05; humSet(Math.min(1, k)); if (k >= 1.3) { clearInterval(id); humStop(false); } }, 100); }
}

export function dash() { noise(0.22, { type: 'bandpass', f: 600, f2: 2600, q: 0.8, gain: 0.35, a: 0.02 }); }
export function jump() { noise(0.08, { type: 'lowpass', f: 900, gain: 0.12 }); }
export function land(k = 1) { noise(0.07, { type: 'lowpass', f: 400, gain: 0.25 * k }); tone(90, 0.08, { f2: 50, gain: 0.25 * k }); }
export function pad() { tone(220, 0.35, { f2: 880, gain: 0.3 }); tone(330, 0.3, { type: 'triangle', f2: 1320, gain: 0.12 }); }
export function step() { noise(0.035, { type: 'lowpass', f: 700, gain: 0.07 }); }
export function dashReady() { tone(1760, 0.06, { type: 'triangle', gain: 0.07 }); }
