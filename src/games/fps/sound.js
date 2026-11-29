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

// 총소리·맞힘 소리는 '기초로'(11/29)에서 뺌 → fps.md 11장 '나중에 할 것'. 지금은 움직임 소리만
export function dash() { noise(0.22, { type: 'bandpass', f: 600, f2: 2600, q: 0.8, gain: 0.35, a: 0.02 }); }
export function jump() { noise(0.08, { type: 'lowpass', f: 900, gain: 0.12 }); }
export function land(k = 1) { noise(0.07, { type: 'lowpass', f: 400, gain: 0.25 * k }); tone(90, 0.08, { f2: 50, gain: 0.25 * k }); }
export function pad() { tone(220, 0.35, { f2: 880, gain: 0.3 }); tone(330, 0.3, { type: 'triangle', f2: 1320, gain: 0.12 }); }
export function step() { noise(0.035, { type: 'lowpass', f: 700, gain: 0.07 }); }
export function dashReady() { tone(1760, 0.06, { type: 'triangle', gain: 0.07 }); }
