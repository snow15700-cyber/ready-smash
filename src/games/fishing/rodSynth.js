// 🎼 전설 낚싯대 악기들이 같이 쓰는 도구 (items.md 10장): 튕긴 줄 · 여러 목소리(신스·합창) · 종 · 울림통 — 모두 계산으로 만듦(녹음 파일 없음)
// 소리마다 4음에 하나씩만 만들어 두고(banked) 틀 때는 재생만 함 → 낚시 중에 계산이 몰리지 않음
import { audioCtx, audioOut, noise as noise0, tone as tone0 } from './sound.js';

export const hz = (n) => 440 * 2 ** ((n - 69) / 12), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const fold = (n, b) => b + ((((n - b) % 12) + 12) % 12); // 같은 음 이름을 b부터 한 옥타브 안으로

// ── 크기 맞추기: 악기·자리·순간마다 원래 소리와 비슷한 크기로 (표 = dB, 귀에 들리는 크기로 재서 정함). 아래 tone·noise·voice가 모두 따름
let K = 1;
export const loud = () => K;
const at = (db, f) => { const k0 = K; K = 10 ** ((db || 0) / 20); try { return f(); } finally { K = k0; } };
export const tone = (a, b, d, o) => tone0(a, b, d, { ...o, gain: (o.gain ?? 0.2) * K }), noise = (d, o) => noise0(d, { ...o, gain: (o.gain ?? 0.3) * K });
export function trimmed(inst, T) {
  const sfx = {}; for (const [k, f] of Object.entries(inst.sfx)) sfx[k] = (...a) => at(T.sfx[k], () => f(...a));
  return { ...inst, sfx,
    part: (kind, ns, dur, when, genre) => at(T.part[genre || 'off'], () => inst.part(kind, ns, dur, when, genre)),
    melody: (n, n2, perfect, hold, when, genre) => at(T.mel[genre || 'off'], () => inst.melody(n, n2, perfect, hold, when, genre)),
    release: (...a) => at(T.mel.ballad, () => inst.release(...a)), finish: (...a) => at(T.finish, () => inst.finish(...a)) };
}

// ── 튕긴 줄 하나 (음 4개마다 하나씩만 만들어 두고 가까운 것을 빠르기로 맞춰 씀)
//   t60 = 소리가 사라지는 시간(초), dark = 높은 소리가 빨리 죽는 정도, tilt = 클수록 둥근 소리, noise = 피크가 긁는 소리, pick = 튕기는 자리(0 = 브리지)
const KIND = {
  open: { len: 3.2, t60: 7, dark: 0.22, tilt: 0.85, noise: 0.05, pick: 0.15 },
  mute: { len: 0.45, t60: 0.32, dark: 0.5, tilt: 0.95, noise: 0.08, pick: 0.13 }, // 손바닥으로 누른 줄 '둑'
  silk: { len: 2.4, t60: 2.6, dark: 0.3, tilt: 1.05, noise: 0.03, pick: 0.09 }, // 가야금 명주실
  warm: { len: 2.4, t60: 3.2, dark: 0.4, tilt: 1.35, noise: 0.015, pick: 0.28 }, // 재즈: 넥 쪽 픽업
};
const bank = new Map();
let bankOf = null;
// 만들어 둔 소리 꺼내기: 없으면 make(그 음)로 만들어 둠. 4음마다 하나 → 가까운 것을 빠르기로 맞춤
export function banked(ac, name, n, make, lo = 36, hi = 92) {
  if (bankOf !== ac) { bank.clear(); bankOf = ac; }
  const base = clamp(Math.round(n / 4) * 4, lo, hi), key = name + base;
  if (!bank.has(key)) bank.set(key, make(base));
  return { buf: bank.get(key), rate: 2 ** ((n - base) / 12) };
}
function pluck(ac, n, kind) {
  const K = KIND[kind], sr = ac.sampleRate, f = hz(n), P = sr / f, N = Math.floor(P - 1.3), a = P - 1 - N, ap = (1 - a) / (1 + a);
  const len = Math.floor(K.len * sr), out = ac.createBuffer(1, len, sr), y = out.getChannelData(0), line = new Float32Array(N), b = clamp((K.dark * 110) / f, 0.03, 0.5), g = 10 ** (-3 / (f * K.t60));
  let seed = 1234 + n * 77; // 정해진 난수: 언제 만들어도 같은 줄 소리
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  // 튕긴 순간의 줄 모양: 배음마다 1/h^tilt 크기 + 튕긴 자리에 따라 빠지는 배음 (실제 줄처럼 낮은 배음이 셈) + 피크 잡음 조금
  for (let h = 1; h * f < 9000 && h <= 90; h++) { const amp = Math.sin(Math.PI * h * K.pick) / h ** K.tilt; for (let i = 0; i < N; i++) line[i] += amp * Math.sin((2 * Math.PI * h * i) / N); }
  for (let i = 0; i < N; i++) line[i] += rnd() * K.noise;
  let i = 0, x1 = 0, x2 = 0, ax = 0, ay = 0, peak = 0;
  for (let t = 0; t < len; t++) {
    const x = line[i], lo = g * (x1 * (1 - b) + (x + x2) * b * 0.5); // 앞뒤 한 칸 평균 = 높은 소리가 조금씩 죽음 (한 칸 늦음)
    x2 = x1; x1 = x;
    ay = ap * lo + ax - ap * ay; ax = lo; // 소수점 줄 길이 (음이 정확하게)
    line[i] = ay; i = i + 1 === N ? 0 : i + 1;
    y[t] = x; if (Math.abs(x) > peak) peak = Math.abs(x);
  }
  for (let t = 0; t < len; t++) y[t] = (y[t] / peak) * Math.min(1, (len - t) / (sr * 0.05), (t + 1) / (sr * 0.0006));
  return out;
}
export const stringOf = (ac, n, kind) => banked(ac, kind, n, (b) => pluck(ac, b, kind));

// ── 여러 목소리: 배음 크기 amp(진동수, 몇 번째)로 한 바퀴 모양을 만들고, 조금씩 다른 음높이로 겹침 (신시사이저 = 톱니, 합창 = 입 모양)
export function chorus(ac, n, { len, amp, cents, vib = 0, top = 12000, attack = 0.004 }) {
  const sr = ac.sampleRate, N = Math.floor(len * sr), out = ac.createBuffer(1, N, sr), y = out.getChannelData(0), W = 2048, tb = new Float32Array(W + 1), f = hz(n);
  let seed = 4321 + n * 91; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let h = 1; h * f < top && h <= 120; h++) { const a = amp(h * f, h), ph = rnd() * 6.283; if (a > 1e-4) for (let i = 0; i <= W; i++) tb[i] += a * Math.sin((2 * Math.PI * h * i) / W + ph); }
  for (const c of cents) {
    let p = rnd() * W; const st = (f * 2 ** (c / 1200) * W) / sr, vr = ((4.6 + rnd() * 1.4) * 6.283) / sr, vp = rnd() * 6.283, vd = vib * (0.6 + rnd() * 0.8) * 0.000578;
    for (let i = 0; i < N; i++) { const k = p | 0, q = p - k; y[i] += tb[k] + (tb[k + 1] - tb[k]) * q; p += vd ? st * (1 + vd * Math.sin(vp + i * vr)) : st; if (p >= W) p -= W; }
  }
  let peak = 0; for (let i = 0; i < N; i++) if (Math.abs(y[i]) > peak) peak = Math.abs(y[i]);
  for (let i = 0; i < N; i++) y[i] = (y[i] / peak) * Math.min(1, (i + 1) / (sr * attack), (N - i) / (sr * 0.05));
  return out;
}
// ── 종·오르골: 배음마다 따로 사라짐. list = [몇 배, 크기, 사라지는 시간(초)]
export function bell(ac, n, len, list) {
  const sr = ac.sampleRate, N = Math.floor(len * sr), out = ac.createBuffer(1, N, sr), y = out.getChannelData(0), f = hz(n);
  for (const [m, a, t60] of list) {
    if (f * m > 15000) continue;
    const w = (2 * Math.PI * f * m) / sr, c = 2 * Math.cos(w), d = 10 ** (-3 / (t60 * sr)); // 사인파를 되풀이 식으로 (빠름)
    let s1 = 0, s2 = -Math.sin(w), g = a; for (let i = 0; i < N; i++) { y[i] += s1 * g; const s = c * s1 - s2; s2 = s1; s1 = s; g *= d; }
  }
  let peak = 0; for (let i = 0; i < N; i++) if (Math.abs(y[i]) > peak) peak = Math.abs(y[i]);
  for (let i = 0; i < N; i++) y[i] = (y[i] / peak) * Math.min(1, (i + 1) / (sr * 0.0008), (N - i) / (sr * 0.05));
  return out;
}

// ── 소리 하나 틀기. from = 처음에 몇 반음 아래/위에서 시작해 slide초 동안 제 음으로, fall = 끝까지 몇 반음 떨어짐, vib·vr = 떨기(반음·빠르기), a·rel = 커지는·꺼지는 시간, lp = [처음 밝기, 끝 밝기, 걸리는 시간, 뾰족함]
export function voice(dest, { buf, rate }, when, dur, { v = 0.5, from = 0, slide = 0.06, vib = 0, vr = 5.6, vd = 0.18, fall = 0, a = 0, rel = 0.03, lp = null } = {}) {
  const ac = audioCtx(); if (!ac) return null;
  v *= K; const t = ac.currentTime + when, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.connect(g);
  if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = lp[3] ?? 1; f.frequency.setValueAtTime(lp[0], t); f.frequency.exponentialRampToValueAtTime(lp[1], t + lp[2]); g.connect(f); f.connect(dest); } else g.connect(dest);
  s.playbackRate.setValueAtTime(rate * 2 ** (from / 12), t);
  if (from) s.playbackRate.exponentialRampToValueAtTime(rate, t + slide);
  if (fall) { s.playbackRate.setValueAtTime(rate, t + dur * 0.25); s.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (fall / 12), t + dur); }
  if (vib && dur > 0.35) { const o = ac.createOscillator(), d = ac.createGain(); o.frequency.value = vr; d.gain.setValueAtTime(0, t + vd); d.gain.linearRampToValueAtTime(vib * 100, t + vd + 0.27); o.connect(d); d.connect(s.detune); o.start(t); o.stop(t + dur + 0.3); }
  if (a) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); } else g.gain.setValueAtTime(v, t);
  g.gain.setTargetAtTime(0, t + Math.max(dur, a), rel);
  s.start(t); s.stop(t + dur + a + rel * 8 + 0.06);
  return { stop: (when, r = 0.012) => g.gain.setTargetAtTime(0, Math.max(when, ac.currentTime), r) };
}

// ── 울림통: 같은 악기로 들어간 소리를 한데 모아 다듬고(낮은·높은 소리 깎기, 통 울림) 방 울림·메아리를 더함. 한 번 만들어 계속 씀
//   out = 크기, hp·lp = 깎기, eq = [[자리, 세기, 폭]…], drive = 살짝 일그러뜨림, verb = [길이, 양], echo = [간격, 되풀이, 양]
const buses = new Map();
let busOf = null;
export function bus(ac, id, S) {
  if (busOf !== ac) { buses.clear(); busOf = ac; }
  if (buses.has(id)) return buses.get(id);
  const out = audioOut(), G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, gain) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; if (gain) x.gain.value = gain; return x; };
  const i = G(1), end = G(S.out, out), chain = [i];
  if (S.hp) chain.push(F('highpass', S.hp, 0.6));
  if (S.drive) { const ws = ac.createWaveShaper(), c = new Float32Array(2049); for (let j = 0; j < 2049; j++) c[j] = Math.tanh(((j - 1024) / 1024) * S.drive) / Math.tanh(S.drive); ws.curve = c; ws.oversample = '2x'; chain.push(ws); }
  for (const [f, gain, q] of S.eq || []) chain.push(F('peaking', f, q ?? 1, gain));
  if (S.lp) chain.push(F('lowpass', S.lp, 0.7));
  chain.push(end); chain.reduce((p, x) => (p.connect(x), x));
  if (S.verb) {
    const [len, wet] = S.verb, ir = ac.createBuffer(2, Math.floor(ac.sampleRate * len), ac.sampleRate), cv = ac.createConvolver();
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let k = 0; k < d.length; k++) d[k] = (l += (Math.random() * 2 - 1 - l) * 0.45) * (1 - k / d.length) ** 3; }
    cv.buffer = ir; end.connect(G(wet, cv)); cv.connect(out);
  }
  if (S.echo) { const [time, fb, wet] = S.echo, d = ac.createDelay(1), lp = F('lowpass', 2600, 0.5), back = G(fb, d); d.delayTime.value = time; end.connect(G(wet, d)); d.connect(lp); lp.connect(back); lp.connect(out); }
  buses.set(id, i); return i;
}
// 자주 쓰는 소리를 조금씩 나눠 미리 만들기 (첫 음에서 멈칫하지 않게). jobs = 만드는 함수 목록
export function warmUp(jobs) {
  const ac = audioCtx(); if (!ac) return;
  const next = () => { const f = jobs.shift(); if (!f || audioCtx() !== ac) return; f(ac); setTimeout(next, 25); };
  setTimeout(next, 25);
}
