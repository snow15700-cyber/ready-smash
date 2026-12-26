// 🎼 전설 낚싯대의 소리 (docs/dev/fishing/items.md 10장): 노래·빠르기·노트·화음은 자리(장르) 그대로, 연주하는 악기와 낚시 소리만 낚싯대 것으로.
// rodInst(id) → { part, melody, finish, release, sfx } 또는 null (그 낚싯대는 소리가 안 바뀜). rhythm.js가 song.inst로 받아 화음·멜로디 자리에 씀(드럼·베이스는 장르 것).
// 🎸 일렉기타 = 튕긴 줄을 계산한 것(Karplus-Strong: 튕긴 모양이 줄 길이만큼 돌며 점점 부드러워짐) → 앰프(일그러뜨림 + 스피커 통 소리) — 녹음 파일 없음
import { audioCtx, audioOut, noise, tone } from './sound.js';

const hz = (n) => 440 * 2 ** ((n - 69) / 12), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ── 튕긴 줄 하나 (음 4개마다 하나씩만 만들어 두고 가까운 것을 빠르기로 맞춰 씀)
//   t60 = 소리가 사라지는 시간(초), dark = 높은 소리가 빨리 죽는 정도, tilt = 클수록 둥근 소리, noise = 피크가 긁는 소리, pick = 튕기는 자리(0 = 브리지)
const KIND = {
  open: { len: 3.2, t60: 7, dark: 0.22, tilt: 0.85, noise: 0.05, pick: 0.15 },
  mute: { len: 0.45, t60: 0.32, dark: 0.5, tilt: 0.95, noise: 0.08, pick: 0.13 }, // 손바닥으로 누른 줄 '둑'
  warm: { len: 2.4, t60: 3.2, dark: 0.4, tilt: 1.35, noise: 0.015, pick: 0.28 }, // 재즈: 넥 쪽 픽업
};
const bank = new Map();
let bankOf = null;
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
function stringOf(ac, n, kind) {
  if (bankOf !== ac) { bank.clear(); bankOf = ac; }
  const base = clamp(Math.round(n / 4) * 4, 36, 92), key = kind + base;
  if (!bank.has(key)) bank.set(key, pluck(ac, base, kind));
  return { buf: bank.get(key), rate: 2 ** ((n - base) / 12) };
}

// ── 앰프 여섯 대 (한 번 만들어 계속 씀): 같은 앰프로 들어간 줄은 섞인 뒤에 일그러짐 → 진짜 파워코드처럼 뭉침
//   drive = 일그러짐, lp = 스피커 통이 막는 높은 소리, mid = 가운데 소리 돋움, echo·verb = 메아리·울림에 보내는 양
const AMPS = {
  lead: { drive: 24, hp: 170, mid: [1100, 5], lp: 4300, out: 0.055, echo: 0.2, verb: 0.16 }, // 록 솔로
  sing: { drive: 9, hp: 150, mid: [900, 4], lp: 3700, out: 0.1, echo: 0.3, verb: 0.35 }, // 록 발라드 솔로 (길게 우는 소리)
  chug: { drive: 15, hp: 95, mid: [650, 2], lp: 3600, out: 0.062, echo: 0, verb: 0.06 }, // 뒤에서 까는 파워코드
  small: { drive: 12, hp: 110, mid: [800, 3], lp: 3800, out: 0.028, echo: 0, verb: 0.15 }, // 작게 치는 소리 (기 모으기·막힌 줄 — 일그러지면 살살 쳐도 커져서 앰프를 따로)
  clean: { drive: 1.1, hp: 120, mid: [2600, 3], lp: 6000, out: 0.3, echo: 0.12, verb: 0.35 }, // 맑은 소리
  jazz: { drive: 1.6, hp: 80, mid: [450, 3], lp: 2300, out: 0.3, echo: 0, verb: 0.2 }, // 둥근 재즈 기타
};
let rig = null;
function amps(ac) {
  if (rig?.ac === ac) return rig;
  const out = audioOut(), G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, gain) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; if (gain) x.gain.value = gain; return x; };
  // 울림: 짧은 방 (잡음이 0.9초 동안 사라짐)
  const ir = ac.createBuffer(2, Math.floor(ac.sampleRate * 0.9), ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < d.length; i++) d[i] = (l += (Math.random() * 2 - 1 - l) * 0.45) * (1 - i / d.length) ** 3; }
  const verb = ac.createConvolver(); verb.buffer = ir; verb.connect(G(0.8, out));
  const echo = ac.createDelay(1); echo.delayTime.value = 0.31; const elp = F('lowpass', 2200, 0.5), back = G(0.3, echo); echo.connect(elp); elp.connect(back); elp.connect(out);
  rig = { ac, echo };
  for (const [k, A] of Object.entries(AMPS)) {
    const i = G(1), ws = ac.createWaveShaper(), curve = new Float32Array(4097), bias = 0.15;
    for (let j = 0; j < 4097; j++) curve[j] = Math.tanh(((j - 2048) / 2048) * A.drive + bias) - Math.tanh(bias); // 위아래를 조금 다르게 눌러 진공관처럼
    ws.curve = curve; ws.oversample = '2x';
    const end = G(A.out, out);
    [i, F('highpass', A.hp, 0.6), ws, F('highpass', 70, 0.6), F('peaking', A.mid[0], 0.9, A.mid[1]), F('lowpass', A.lp, 0.8), F('lowpass', A.lp * 1.15, 0.6), end].reduce((p, x) => (p.connect(x), x));
    if (A.echo) end.connect(G(A.echo, echo)); if (A.verb) end.connect(G(A.verb, verb));
    rig[k] = i;
  }
  return rig;
}

// 줄 하나 치기. from = 처음 음이 몇 반음 아래/위에서 시작해 밀어 올리나(벤딩), vib = 떨기(반음), 돌려줌 = 그 줄을 손으로 막기
function str(amp, n, at, dur, { kind = 'open', v = 0.5, from = 0, slide = 0.06, vib = 0, to = 0 } = {}) {
  const ac = audioCtx(); if (!ac) return null;
  const R = amps(ac), t = ac.currentTime + at, { buf, rate } = stringOf(ac, n, kind);
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.connect(g); g.connect(R[amp]);
  s.playbackRate.setValueAtTime(rate * 2 ** (from / 12), t);
  if (from) s.playbackRate.exponentialRampToValueAtTime(rate, t + slide);
  if (to) { s.playbackRate.setValueAtTime(rate, t + dur * 0.25); s.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (to / 12), t + dur); } // 아밍 '우우웅' 떨어짐
  if (vib && dur > 0.35) { const o = ac.createOscillator(), d = ac.createGain(); o.frequency.value = 5.6; d.gain.setValueAtTime(0, t + 0.18); d.gain.linearRampToValueAtTime(vib * 100, t + 0.45); o.connect(d); d.connect(s.detune); o.start(t); o.stop(t + dur + 0.3); }
  g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + dur, 0.03);
  s.start(t); s.stop(t + dur + 0.3);
  return { stop: (when) => g.gain.setTargetAtTime(0, Math.max(when, ac.currentTime), 0.012) };
}
const strum = (amp, ns, at, dur, o = {}, gap = 0.012) => ns.forEach((n, i) => str(amp, n, at + i * gap, dur, { ...o, v: (o.v ?? 0.4) * (1 - i * 0.06) }));
const scratch = (at = 0, g = 0.1) => noise(0.018, { f: 2600, q: 1.2, gain: g, at }); // 피크가 줄에 닿는 '칙'

const low = (n) => 40 + ((((n - 40) % 12) + 12) % 12); // 기타 맨 아래 옥타브(미~레#)로
const power = (r) => [r, r + 7, r + 12];
const LEAD = { rock: 'lead', ballad: 'sing', jazz: 'jazz' }, CHORD = { rock: 'chug', ballad: 'clean', jazz: 'jazz' };

// 한 사람의 기타 (대어잡이는 칸마다 하나씩 — 남의 솔로를 막지 않게)
function makeGuitar() {
// 솔로는 한 번에 한 줄: 새 음을 치면 앞 음을 막음 (겹치면 일그러짐이 지저분해짐)
let ring = [];
function solo(amp, ns, at, dur, o) {
  const ac = audioCtx(); if (!ac) return;
  for (const x of ring) x?.stop(ac.currentTime + at);
  ring = ns.map((n, i) => str(amp, n, at, dur, { ...o, v: (o.v ?? 0.5) * (i ? 0.7 : 1) }));
}
return {
  // 앰프와 자주 쓰는 줄을 미리 준비 (던지기 전에 — 첫 음에서 멈칫하지 않게 조금씩 나눠서)
  warm() {
    const ac = audioCtx(); if (!ac) return;
    amps(ac);
    const todo = []; for (let n = 40; n <= 84; n += 4) { todo.push([n, 'open']); if (n <= 56) todo.push([n, 'mute']); if (n >= 48) todo.push([n, 'warm']); }
    const next = () => { const x = todo.shift(); if (!x || bankOf && bankOf !== ac) return; stringOf(ac, ...x); setTimeout(next, 25); };
    setTimeout(next, 25);
  },
  // 화음 자리: pad 길게 까는 화음 · stab 짧게 끊는 화음 · arp 한 음씩 · top 달아오름 3겹의 높은 소리
  part(kind, ns, dur, at, genre) {
    const amp = CHORD[genre] || 'clean', kd = genre === 'jazz' ? 'warm' : 'open';
    if (genre === 'rock') {
      if (kind === 'pad') strum('chug', ns, at, dur, { v: 0.42 }, 0.006);
      else if (kind === 'stab') for (const n of ns) str('chug', n, at, dur, { kind: 'mute', v: 0.5 });
      else str('lead', ns[0], at, dur * 0.8, { kind: 'mute', v: 0.16 }); // 솔로 뒤에서 작게
      return;
    }
    if (kind === 'pad') strum(amp, ns, at, dur, { kind: kd, v: 0.17 }, genre === 'jazz' ? 0.014 : 0.03);
    else if (kind === 'stab') strum(amp, ns, at, dur, { kind: kd, v: 0.2 }, 0.006);
    else for (const n of ns) str(amp, kind === 'top' ? n - 12 : n, at, dur, { kind: kd, v: kind === 'top' ? 0.12 : 0.2 });
  },
  // 내가 맞춘 노트 = 기타 솔로. n = 그 음, n2 = 화음 위 음(Perfect 때 같이), hold = 긴 노트 길이(초)
  melody(n, n2, perfect, hold, at, genre) {
    const amp = LEAD[genre] || 'sing';
    if (genre !== 'rock') { n -= 12; n2 -= 12; } // 건반 자리의 음은 기타엔 너무 높음 → 한 옥타브 아래 (같은 음 이름)
    if (genre === 'jazz') { solo('jazz', perfect ? [n, n2] : [n], at, 0.7, { kind: 'warm', v: 0.62 }); return; }
    scratch(at, perfect ? 0.07 : 0.04);
    if (genre === 'rock') { solo('lead', perfect ? [n, n + 7] : [n], at, 0.42, { v: 0.5, from: perfect ? -1 : 0, slide: 0.05, vib: 0.25 }); return; }
    // 발라드·항구: 길게 우는 소리, 긴 노트는 온음을 밀어 올려(벤딩) 누르는 동안 떨기
    solo(amp, [n], at, Math.max(0.9, hold + 0.1), { v: 0.55, from: hold > 0.5 ? -2 : perfect ? -1 : 0, slide: hold > 0.5 ? 0.14 : 0.06, vib: 0.35 });
    if (perfect) str('clean', n2, at, 0.9, { v: 0.3 });
  },
  release(n, perfect) { n -= 12; str('clean', n - 12, 0, 0.8, { v: perfect ? 0.5 : 0.35 }); str('clean', n, 0, 0.8, { v: perfect ? 0.4 : 0.25 }); }, // 긴 노트를 잘 뗌: 맑은 옥타브 '띵'
  // 마지막 큰 노트: 화음을 길게 (r = 근음, iv = 화음)
  finish(r, iv, genre) {
    const b = low(r); scratch(0, 0.16);
    if (genre === 'jazz') { strum('jazz', [b, b + 7, b + 12 + iv[1], b + 12 + (iv[3] ?? 7), b + 26], 0, 2.2, { kind: 'warm', v: 0.34 }, 0.03); return; }
    solo('lead', [b + 24], 0, 1.6, { v: 0.4, from: -2, slide: 0.12, vib: 0.5 });
    strum('chug', [...power(b), b + 19, b + 24], 0, 2.4, { v: 0.5 }, 0.014);
    if (genre !== 'rock') strum('clean', [b + 12, b + 12 + iv[1], b + 19, b + 24], 0, 2.4, { v: 0.3 }, 0.04);
  },
  // 낚시 소리 (sound.js snd와 같은 이름 = 그 소리를 바꿈, 없는 것은 원래 소리). r = 지금 화음의 근음
  //   ⚠️ alert('!')·tok·wiggle은 게임 신호라 바꾸지 않음
  sfx: {
    charge: (k, r) => { const n = low(r) + [0, 7, 12, 14, 19][Math.round(clamp(k, 0, 1) * 4)]; scratch(0, 0.05); str('small', n, 0, 0.17, { v: 0.6 }); str('small', n + 12, 0, 0.17, { v: 0.4 }); },
    chargeFull: (r) => { scratch(0, 0.12); str('lead', low(r) + 36, 0, 0.5, { v: 0.4, from: -2, slide: 0.05, vib: 0.8 }); str('chug', low(r) + 12, 0, 0.4, { v: 0.5 }); },
    swing: (r) => { // 피크로 줄을 쭉 긁고(쥬우웅) 낮은 줄이 울림
      noise(0.34, { f: 700, f2: 3400, q: 5, gain: 0.3 }); noise(0.3, { f: 1500, f2: 5200, q: 8, gain: 0.12 });
      for (let i = 0; i < 9; i++) noise(0.02, { f: 1200 + i * 260, q: 6, gain: 0.12, at: i * i * 0.0035 });
      str('chug', low(r), 0.02, 0.55, { v: 0.5, from: 14, slide: 0.3 });
    },
    hook: (g, r) => { tone(170, 55, 0.22, { type: 'triangle', gain: 0.4 }); scratch(0, 0.25); strum('chug', [...power(low(r)), low(r) + 19], 0, 0.75, { v: 0.62 }, 0.006); if (g === 'Perfect') str('lead', low(r) + 24, 0.05, 0.55, { v: 0.35, from: -2, slide: 0.08, vib: 0.5 }); },
    noteMiss: (r) => { const ac = audioCtx(); if (ac) for (const x of ring) x?.stop(ac.currentTime); for (let i = 0; i < 2; i++) { noise(0.03, { f: 900 + i * 500, q: 1.5, gain: 0.22, at: i * 0.055 }); str('small', low(r) - 1 + i, i * 0.055, 0.05, { kind: 'mute', v: 0.4 }); } }, // 막힌 줄 '틱-틱'
    miss: (r) => { str('chug', low(r) + 12, 0, 0.9, { v: 0.5, to: -14 }); str('lead', low(r) + 12, 0, 0.7, { v: 0.16, to: -14 }); }, // 아밍으로 '뿌우웅' 떨어짐
    win: (legend, r) => { // 짧은 릭 → 마지막 음을 밀어 올려 떨기 + 파워코드
      const b = low(r) + 12, L = legend ? [0, 7, 12, 14, 19] : [0, 7, 12, 19], d = 0.09;
      L.forEach((x, i) => { const last = i === L.length - 1; solo('lead', [b + 12 + x], 0.25 + i * d, last ? 1.1 : 0.12, last ? { v: 0.5, from: -2, slide: 0.12, vib: 0.6 } : { v: 0.45 }); });
      strum('chug', power(low(r)), 0.25 + (L.length - 1) * d, 1.3, { v: 0.5 });
    },
  },
};
}

const INST = { rod_guitar: makeGuitar };
export const rodInst = (id) => INST[id]?.() || null;
