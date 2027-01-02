// Web Audio API로 탁구 소리를 실시간 합성 (녹음 파일 없이)
import { onVolume } from './volume.js';
import { pmark } from './perfProbe.js';
import { SOLO } from './solo/flag.js';
import meowShortUrl from './sounds/meow-short.mp3?url';
import meowLongUrl from './sounds/meow-long.mp3?url';
import siuUrl from './sounds/siu.mp3?url';
import hornUrl from './sounds/ship-horn.mp3?url';
import boHitUrl from './sounds/blackout-hit.mp3?url';
import boCutUrl from './sounds/blackout-cut.mp3?url';
import gunUrl from './sounds/gun.mp3?url';
import rockUrl from './sounds/glove-rock.mp3?url';
import crackUrl from './sounds/glove-crack.mp3?url';
import keytarUrl from './sounds/keytar-song.mp3?url';
import { playGenreBars } from './games/fishing/rhythm.js'; // 감정표현 22 배경 음악 // 😎 감정표현 17 SIUUUUUU 외침 녹음 (사용자가 준 파일, 12/3)
let ctx = null;
let master, dryBus, revSend, noiseBuf;
let echoIn, echoFb, echoLevel = 0; // 몰입 에코 (랠리가 길어질수록 커짐)
let listener = { pos: [0, 1.7, 3.6], right: [1, 0, 0] };
let quiet = 1; // 위치가 있는 소리(타구·바운드)의 전체 크기. 로비 배경 랠리는 작게

// 로비 배경처럼 작게 들려야 할 때 0~1 (경기 중에는 1)
export function setQuiet(k) { quiet = k; }

// 소리 틀(장치·울림·메아리·잡음)을 미리 만들어 둠: 로딩 창 뒤에서(main.js) — 첫 누름에 한꺼번에 만들면 노트북에서 0.5초 멈췄음 (12/26, optimization.md 9장)
//  소리를 켜는 건 여전히 첫 누름(브라우저 규칙). 그 전엔 ctx가 비어 있어 모든 소리 함수가 조용히 지나감(누르기 전 소리가 밀렸다 한꺼번에 나지 않게)
let ready = null;
export function prepAudio() {
  if (ctx || ready) return;
  const t0 = performance.now();
  const ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  master = ac.createGain();
  master.gain.value = 0;
  onVolume((k) => master.gain.setTargetAtTime(0.9 * k, ac.currentTime, 0.03)); // 🔊·🔉·🔇 단추 (volume.js)
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 3;
  comp.attack.value = 0.002;
  comp.release.value = 0.1;
  master.connect(comp);
  softLimit(ac, comp).connect(ac.destination);

  dryBus = ac.createGain();
  dryBus.connect(master);

  // 체육관 잔향
  const conv = ac.createConvolver();
  conv.buffer = makeIR(ac, 1.5, 0.018);
  revSend = ac.createGain();
  revSend.gain.value = 0.22;
  revSend.connect(conv).connect(master);

  // 몰입 에코: 짧은 메아리가 몇 번 되풀이 (setEcho로 양 조절, 처음엔 0)
  echoIn = ac.createGain();
  echoIn.gain.value = 0;
  const dl = ac.createDelay(1);
  dl.delayTime.value = 0.17;
  echoFb = ac.createGain();
  echoFb.gain.value = 0.3;
  const elp = ac.createBiquadFilter();
  elp.type = 'lowpass';
  elp.frequency.value = 2600;
  echoIn.connect(dl).connect(elp).connect(echoFb).connect(dl);
  elp.connect(conv);
  elp.connect(master);

  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ready = ac;
  pmark(`소리 틀 준비 ${(performance.now() - t0).toFixed(0)}ms`);
}
// 안전장치: 0.8까지는 그대로, 그 위는 둥글게 눌러 1을 넘지 않게 (여러 소리가 겹치면 잘려서 찢어지던 것, 12/29)
function softLimit(ac, from) {
  const N = 4097, IN = 4, KNEE = 0.8, curve = new Float32Array(N); // IN = 받아 주는 가장 큰 소리
  for (let i = 0; i < N; i++) {
    const x = ((i / (N - 1)) * 2 - 1) * IN, a = Math.abs(x);
    curve[i] = a <= KNEE ? x : Math.sign(x) * (KNEE + (0.98 - KNEE) * Math.tanh((a - KNEE) / (0.98 - KNEE)));
  }
  const pre = ac.createGain(), ws = ac.createWaveShaper();
  pre.gain.value = 1 / IN;
  ws.curve = curve;
  from.connect(pre).connect(ws);
  return ws;
}
export const audioOn = () => ctx?.state === 'running';
// 📱 아이폰은 전화가 오거나 다른 앱에 다녀오면 'interrupted'로 멈춤 → 돌아왔을 때와 손가락을 뗄 때 다시 켬
function wake() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); }
addEventListener('pointerup', wake, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
export function initAudio() {
  if (ctx) {
    wake();
    return;
  }
  const t0 = performance.now(), early = !!ready;
  prepAudio();
  ctx = ready;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  loadMeows();
  for (const k in shots) if (shots[k].want) loadShot(k);
  if (kt.want) loadKeytar();
  pmark(`소리 켜기 ${(performance.now() - t0).toFixed(0)}ms${early ? '' : ' (미리 준비 못 함)'}`);
}
export function getAudio() {
  initAudio();
  return { ctx, master, dryBus, revSend, noiseBuf };
}

function makeIR(ac, seconds, predelay) {
  const rate = ac.sampleRate;
  const len = Math.floor(rate * seconds);
  const pre = Math.floor(rate * predelay);
  const buf = ac.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) {
    const ch = buf.getChannelData(c);
    let lp = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / rate;
      lp += (Math.random() * 2 - 1 - lp) * 0.35; // 거친 고음을 부드럽게
      ch[i] = lp * Math.exp(-t * 4.2);
    }
  }
  return buf;
}

export function setListener(pos, right) {
  listener.pos = pos;
  listener.right = right;
}

// 몰입 정도 k (0~1): 타구음·바운드음의 메아리와 잔향을 키운다
export function setEcho(k) {
  if (!ctx || Math.abs(k - echoLevel) < 0.005) return;
  echoLevel = k;
  const t = ctx.currentTime;
  echoIn.gain.setTargetAtTime(k * 0.45, t, 0.1);
  echoFb.gain.setTargetAtTime(0.3 + k * 0.25, t, 0.1);
  revSend.gain.setTargetAtTime(0.22 + k * 0.18, t, 0.1);
}

export const audioBus = () => (ctx ? { ctx, out: master, rev: revSend, noise: noiseBuf } : null); // 다른 파일에서 소리를 직접 만들 때 (carup/forgeSound.js)
export const audioNow = () => (ctx ? ctx.currentTime : 0);

// 소리 위치 → 좌우, 거리감
function spatial(pos) {
  if (!pos) return { pan: 0, gain: 1, cutoff: 20000 };
  const rel = [pos[0] - listener.pos[0], pos[1] - listener.pos[1], pos[2] - listener.pos[2]];
  const dist = Math.hypot(rel[0], rel[1], rel[2]);
  const side = rel[0] * listener.right[0] + rel[2] * listener.right[2];
  const pan = Math.max(-0.85, Math.min(0.85, (side / Math.max(dist, 0.5)) * 1.3));
  const gain = Math.max(0.12, Math.min(1, 2.2 / (dist + 0.4)));
  const cutoff = 20000 / (1 + Math.max(0, dist - 1.5) * 0.45);
  if (quiet < 1) return { pan, gain: gain * quiet, cutoff: Math.min(cutoff, 6000) }; // 로비 배경: 작고 부드럽게
  return { pan, gain, cutoff };
}

// 한 소리를 만들 출력 체인
function chain(when, pos, wet = 1, echo = false) {
  const sp = spatial(pos);
  const out = ctx.createGain();
  out.gain.value = sp.gain;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = sp.cutoff;
  const pan = ctx.createStereoPanner();
  pan.pan.value = sp.pan;
  out.connect(lp).connect(pan);
  pan.connect(dryBus);
  const send = ctx.createGain();
  send.gain.value = wet * (0.6 + (1 - sp.gain) * 0.8); // 멀수록 잔향 비율 증가
  pan.connect(send).connect(revSend);
  if (echo) pan.connect(echoIn);
  return out;
}

const jitter = (amt) => 1 + (Math.random() * 2 - 1) * amt;

// 감쇠하는 사인파 하나 (모달 합성)
function mode(dest, when, freq, amp, decay, glide = 0) {
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq * (1 + glide), when);
  if (glide) o.frequency.exponentialRampToValueAtTime(freq, when + 0.02);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(amp, when + 0.0012);
  g.gain.setTargetAtTime(0, when + 0.0012, decay);
  o.connect(g).connect(dest);
  o.start(when);
  o.stop(when + decay * 8 + 0.02);
}

// 짧은 노이즈 '틱'
function tick(dest, when, freq, q, amp, dur, type = 'bandpass') {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(amp, when);
  g.gain.setTargetAtTime(0, when, dur);
  s.connect(f).connect(g).connect(dest);
  const off = Math.random() * 0.5;
  s.start(when, off, dur * 8 + 0.02);
}

function at(when) {
  return when == null ? ctx.currentTime : Math.max(ctx.currentTime, when);
}

// 라켓 타구음. grade: perfect | smash(스매시, 건틀렛만 따로 · 나머지는 perfect와 같음) | hard(팡!) | good | bad | block. skin: 탁구채마다 다른 소리 (items.js의 sound, 없으면 기본). curve: 스핀 세기 (0~1)
export function playHit(grade, pos, when, skin = null, curve = 0) {
  if (!ctx) return;
  const smash = grade === 'smash'; if (smash) grade = 'perfect';
  const t = at(when);
  const p = jitter(0.04);
  const v = jitter(0.04);
  const out = chain(t, pos, 0.9, true);
  if (curve >= 0.3) {
    const ck = Math.min(1, curve);
    const low = skin === 'gauntlet' ? 0.22 : 1; // 건틀렛은 바람 소리도 낮게 '붕'
    burst(out, t, { type: 'bandpass', f: 1500 * p * low, f2: 3600 * p * low, q: 2.4, amp: (0.09 + 0.11 * ck) * v, a: 0.006, d: 0.038, sweep: 0.085 });
  }
  if (skin === 'revolver' && playShot('gun', out, t, { perfect: 'big', hard: 'big', block: 'block', bad: 'block' }[grade] || 'small')) return;
  const glove = skin === 'gauntlet' ? (smash ? 'smash' : { hard: 'pang', block: 'block', bad: 'bad' }[grade] || (curve >= 0.3 ? 'spin' : grade === 'perfect' ? 'perfect' : 'tok')) : { gauntlet_click: 'point', gauntlet_wake: gloveLevel > 1 ? 'wake2' : 'wake1' }[skin];
  if (glove && gloveSet(glove, out, t)) return;
  if (skin && HIT_SKINS[skin]) {
    // 등급: 퍼펙트일수록 크고 밝게 (bad는 얇고 작게, block은 먹먹하게)
    const isHard = grade === 'hard';
    const sg = isHard ? 'perfect' : grade;
    const k = { hard: 1.05, perfect: 1, good: 0.8, bad: 0.55, block: 0.6 }[grade] ?? 0.8;
    const bright = { hard: 0.9, perfect: 1, good: 0.8, bad: 0.7, block: 0.5 }[grade] ?? 0.8;
    if (isHard) mode(out, t, 118 * p, 0.42 * v, 0.032, 0.5);
    const soft = ctx.createBiquadFilter(); // 모든 특수 소리는 부드럽게 (귀 아픈 고음 컷)
    soft.type = 'lowpass';
    soft.frequency.value = 2500 + 5500 * bright;
    const vol = ctx.createGain();
    vol.gain.value = SKIN_GAIN[skin] ?? 1;
    soft.connect(vol).connect(out);
    HIT_SKINS[skin](soft, t, { grade: sg, k, bright, p, v, curve });
    return;
  }
  if (grade === 'hard') {
    // 팡!(빠른 직선): 퍼펙트의 고음을 줄이고 묵직한 저음을 더한 "팡"
    mode(out, t, 1060 * p, 0.46 * v, 0.018, 0.08);
    mode(out, t, 2300 * p, 0.2 * v, 0.008);
    mode(out, t, 230 * p, 0.42 * v, 0.018, 0.2);
    mode(out, t, 118 * p, 0.42 * v, 0.032, 0.5);
    tick(out, t, 2300 * p, 1.1, 0.42 * v, 0.005);
  } else if (grade === 'perfect') {
    // 맑고 단단한 "톡"
    mode(out, t, 1180 * p, 0.55 * v, 0.016, 0.06);
    mode(out, t, 2620 * p, 0.32 * v, 0.008);
    mode(out, t, 4350 * p, 0.14 * v, 0.004);
    mode(out, t, 240 * p, 0.35 * v, 0.012);
    tick(out, t, 3400 * p, 1.4, 0.55 * v, 0.004);
  } else if (grade === 'good') {
    // 약간 둔한 소리
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2400;
    f.connect(out);
    mode(f, t, 1020 * p, 0.5 * v, 0.02, 0.04);
    mode(f, t, 2250 * p, 0.22 * v, 0.009);
    mode(f, t, 200 * p, 0.3 * v, 0.016);
    tick(f, t, 2200 * p, 1, 0.35 * v, 0.005);
  } else if (grade === 'bad') {
    // 얇고 가벼운 소리
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1300;
    f.connect(out);
    mode(f, t, 1650 * p, 0.3 * v, 0.008);
    mode(f, t, 3600 * p, 0.14 * v, 0.004);
    tick(f, t, 4200 * p, 2, 0.25 * v, 0.003);
  } else if (grade === 'block') {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1700;
    f.connect(out);
    mode(f, t, 880 * p, 0.38 * v, 0.014);
    mode(f, t, 1900 * p, 0.14 * v, 0.007);
    tick(f, t, 1500 * p, 1, 0.2 * v, 0.004);
  }
}

/* ───────────── 탁구채별 타구음 (ASMR: 모두 짧고 부드럽게, 거친 고음 없이) ───────────── */
// 노이즈 한 번 (필터 주파수를 f → f2로 옮길 수 있음)
function burst(dest, when, { type = 'bandpass', f = 1000, f2 = null, q = 1, amp = 0.3, a = 0.002, d = 0.03, sweep = 0.06 }) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter();
  fl.type = type;
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f, when);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, when + sweep);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(amp, when + a);
  g.gain.setTargetAtTime(0, when + a, d);
  s.connect(fl).connect(g).connect(dest);
  s.start(when, Math.random() * 0.5, a + d * 8 + 0.02);
}
// 바삭바삭한 작은 알갱이들
function crackle(dest, when, n, spread, fLo, fHi, amp, type = 'bandpass', len = 1) {
  for (let i = 0; i < n; i++) {
    const dt = Math.pow(Math.random(), 1.6) * spread;
    tick(dest, when + dt, fLo + Math.random() * (fHi - fLo), type === 'bandpass' ? 2.2 : 0.7, amp * (0.5 + Math.random() * 0.5) * (1 - dt / spread * 0.6), (0.0018 + Math.random() * 0.0015) * len, type);
  }
}
// 음높이가 미끄러지는 소리 (뾱, 꽥)
function chirp(dest, when, pts, amp, type = 'sine', rel = 0.03) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(pts[0][1], when);
  for (const [dt, f] of pts.slice(1)) o.frequency.exponentialRampToValueAtTime(f, when + dt);
  const end = pts[pts.length - 1][0];
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(amp, when + 0.006);
  g.gain.setValueAtTime(amp, when + Math.max(0.007, end - rel));
  g.gain.linearRampToValueAtTime(0, when + end + rel * 0.5);
  o.connect(g).connect(dest);
  o.start(when);
  o.stop(when + end + rel + 0.02);
  return o;
}
// 줄 하나 튕기기 (기타): 배음마다 다르게 줄어듦
function pluck(dest, when, f, amp, len = 1) {
  for (let h = 1; h <= 6; h++) mode(dest, when, f * h * (1 + (h - 1) * 0.0015), amp / Math.pow(h, 1.25), (0.32 * len) / Math.pow(h, 0.7));
}
const GUITAR_CHORDS = [
  [196, 247, 294, 392], // G
  [165, 196, 247, 330], // Em
  [131, 165, 196, 262], // C
  [147, 220, 294, 370], // D
];
let chordIdx = 0;

// 소리마다 음량 맞추기 (기본 타구음과 비슷하게 들리게. 수세미는 일부러 작게)
const SKIN_GAIN = { bread: 2.3, melon: 2.2, fish: 1.7, plastic: 1.4, sponge: 2.3, pan: 1.15, guitar: 1.9, keyboard: 1.6, mouse: 2.8, phone: 2.3, duck: 0.65, hammer: 1.05, katana: 1.1, katana_wake: 1.2, katana_click: 1.1, revolver: 1, revolver_wake: 1.1, revolver_click: 1, gauntlet: 1, gauntlet_wake: 1, gauntlet_click: 1, keytar: 1.25, keytar_wake: 1, keytar_click: 1 };

// 🌃 네온 키타 '미드나이트 132'(paddle-myth.md 11장): 공을 칠 때 = 우리가 지은 가락(32음)의 다음 음 하나씩. 랠리 10회부터 베이스, 20회부터 화음·박자가 붙음
//  키타를 든 두 사람은 한 가락을 이어서 침 · 5초 넘게 안 치면(점수가 나면) 처음부터
//  ⚠️ 네온 출근길 곡은 점수 땄을 때·스매시 컷신·승리 포즈에만(1/2 사용자). 치는 소리에는 넣지 않음
const KT_SONG = [75, 78, 82, 80, 78, 75, 73, 75, 78, 75, 71, 75, 78, 83, 82, 78, 73, 78, 82, 78, 80, 82, 83, 82, 80, 77, 73, 77, 80, 78, 77, 73]; // 내림마단조 = 네온 출근길 곡과 같은 조
const KT_CHORD = [[63, 66, 70], [59, 63, 66], [61, 66, 70], [61, 65, 68]], KT_BASS = [39, 35, 42, 37]; // E♭m · B · G♭ · D♭
const kt = { i: -1, at: -1e9, level: 0, live: null, file: null }, midi = (n) => 440 * 2 ** ((n - 69) / 12);
export const keytarRally = (level) => { kt.level = level; };
// 모형(누를 건반)과 소리가 같은 음을 쓰게: 한 번 칠 때 누가 먼저 부르든 0.09초 안이면 같은 음
export function keytarStep() {
  const n = performance.now(); if (n - kt.at > 5000) kt.i = -1; if (n - kt.at > 90) { kt.i = (kt.i + 1) % KT_SONG.length; kt.at = n; }
  const c = kt.i >> 3; return { note: KT_SONG[kt.i], key: KT_SONG[kt.i] - 59, chord: KT_CHORD[c].map((x) => x - 59), c, i: kt.i };
}
// 네온 출근길 곡 파일(scripts/paddle/keytar-song.py가 만듦): 0초부터 10박(113.2 BPM, 4박 = 멜로디가 치고 나오는 곳) · 8초부터 승리 포즈용 132 BPM 판
const KT_SPB = 60 / 113.2, KT_WIN = 8;
export function loadKeytar() {
  kt.want = true; if (!ctx || kt.file) return;
  kt.file = fetch(keytarUrl).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((buf) => { kt.file = buf; }).catch((e) => { console.warn('[키타 노래]', e); kt.file = null; });
}
export function stopKeytar(fade = 0.03, when = null) { const L = kt.live; if (!L || !ctx) return; const t = when ?? ctx.currentTime; L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, fade); for (const s of L.src) s.stop(t + fade * 6); kt.live = null; }
// 곡의 beat박부터 len박. 파일이 아직 없으면 false
function keytarSong(dest, t, beat, gain, len, fade = 0.12) {
  const buf = kt.file; if (!(buf instanceof AudioBuffer)) { if (kt.want) loadKeytar(); return false; }
  stopKeytar(0.012, t); const g = ctx.createGain(), s = ctx.createBufferSource(); s.buffer = buf;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.setTargetAtTime(0, t + len * KT_SPB, fade);
  s.connect(g).connect(dest); s.start(t, beat * KT_SPB, len * KT_SPB + fade * 5); kt.live = { g, src: [s] }; return true;
}
// 아날로그 신스 한 음: 살짝 어긋난 톱니파 셋 + 한 옥타브 아래 네모파, 밝았다가 어두워지는 거름망
function keytarNote(dest, when, freq, { amp = 0.2, len = 0.3, top = 5200, low = 900, bend = 0, sub = 0.35, wide = 9 } = {}) {
  const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(top, when); f.frequency.setTargetAtTime(low, when + 0.012, len * 0.4);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(amp, when + 0.004); g.gain.setTargetAtTime(amp * 0.5, when + 0.01, 0.05); g.gain.setTargetAtTime(0, when + len * 0.55, len * 0.3);
  for (const [type, mul, cents, a] of [['sawtooth', 1, -wide, 0.4], ['sawtooth', 1, 0, 0.4], ['sawtooth', 1, wide, 0.4], ['square', 0.5, 0, sub]]) {
    const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.detune.value = cents; v.gain.value = a;
    if (bend) { o.frequency.setValueAtTime(freq * mul * 2 ** (bend / 12), when); o.frequency.exponentialRampToValueAtTime(freq * mul, when + 0.11); } else o.frequency.setValueAtTime(freq * mul, when);
    o.connect(v).connect(f); o.start(when); o.stop(when + len * 2.4 + 0.05);
  }
  f.connect(g).connect(dest);
}
const keyTap = (o, t, k) => { mode(o, t, 185, 0.34 * k, 0.014, 0.4); tick(o, t, 1700, 1.2, 0.3 * k, 0.003); }; // 건반에 공이 '톡' 닿는 소리
// 컷신·점수·승리 포즈. note·chord = 신스(곡과 같은 조) · song = 곡의 note박부터 len박 · win = 승리 포즈용 132 BPM 판 (2.8초에 '쟈앙')
export function playKeytar(kind, note = 63, gain = 1, pos = null, len = 4) {
  if (!ctx) return; const t = ctx.currentTime, out = chain(t, pos, kind === 'song' || kind === 'win' ? 0.35 : 0.9, true);
  if (kind === 'song') { keytarSong(out, t, note, 0.8 * gain, len); return; }
  if (kind === 'win') {
    const buf = kt.file; if (!(buf instanceof AudioBuffer)) { const t0 = performance.now(); loadKeytar(); kt.file?.then(() => { const e = note + (performance.now() - t0) / 1000; if (kt.file instanceof AudioBuffer && e < 5) playKeytar('win', e, gain, pos); }); return; } // 처음 켰을 땐 받자마자 이어서
    stopKeytar(); const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 16000; // 드롭 전엔 먹먹하다가 2.8초에 확 열림
    if (note > 2.6) g.gain.value = 0.95 * gain; else { f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3200, t + 2.7 - note); f.frequency.setValueAtTime(16000, t + 2.79 - note);
    g.gain.setValueAtTime(0.7 * gain, t); g.gain.setValueAtTime(0.7 * gain, t + 2.5 - note); g.gain.linearRampToValueAtTime(0.95 * gain, t + 2.8 - note); }
    s.connect(f).connect(g).connect(out); s.start(t, KT_WIN + note, 8.2 - note); kt.live = { g, src: [s] }; return;
  }
  if (kind === 'note') keytarNote(out, t, midi(note), { amp: 0.2 * gain, len: 0.24 });
  else [0, 7, 12, 15, 19].forEach((n, i) => keytarNote(out, t + i * 0.008, midi(note - 12 + n), { amp: 0.09 * gain, len: 0.6, top: 6500, low: 1300, sub: i ? 0 : 0.5, wide: 12 }));
}

const HIT_SKINS = {
  // 식빵·바게트·도넛·와플·피자: 빵 '푸석'
  bread(o, t, { k, p, grade }) {
    // 높은 바삭 소리는 빼고, 낮고 둥근 '푹' + 먹먹한 부스럭
    burst(o, t, { type: 'lowpass', f: 900 * p, f2: 450, q: 0.6, amp: 0.4 * k, a: 0.007, d: 0.035, sweep: 0.06 });
    crackle(o, t + 0.004, grade === 'perfect' ? 7 : 5, 0.055, 500, 1100, 0.12 * k, 'lowpass', 2.5);
    mode(o, t, 150 * p, 0.26 * k, 0.022);
    mode(o, t, 320 * p, 0.08 * k, 0.012);
  },
  // 수박: 과육을 누르는 촉촉한 '츕'
  melon(o, t, { k, p, grade }) {
    // 수박 한 입: 부드러운 '사각'(높은 소리 없이) + 촉촉한 즙
    const crunch = ctx.createBiquadFilter();
    crunch.type = 'lowpass';
    crunch.frequency.value = 1500 * p;
    crunch.Q.value = 0.5;
    crunch.connect(o);
    burst(crunch, t, { f: 1000, q: 0.6, amp: 0.26 * k, a: 0.004, d: 0.02 });
    crackle(crunch, t + 0.003, grade === 'perfect' ? 12 : 8, 0.07, 700, 1500, 0.15 * k, 'bandpass', 2);
    burst(o, t + 0.02, { type: 'lowpass', f: 1000, f2: 380, q: 3, amp: 0.15 * k, a: 0.012, d: 0.045, sweep: 0.09 });
    mode(o, t, 150 * p, 0.14 * k, 0.02);
  },
  // 고등어: 젖은 생선 '철썩'
  fish(o, t, { k, p }) {
    burst(o, t, { f: 1100 * p, q: 0.6, amp: 0.48 * k, a: 0.0015, d: 0.02 });
    burst(o, t + 0.006, { type: 'lowpass', f: 1000, f2: 280, q: 2, amp: 0.2 * k, a: 0.005, d: 0.05, sweep: 0.09 });
    mode(o, t, 118 * p, 0.3 * k, 0.024);
    crackle(o, t + 0.01, 3, 0.06, 1800, 2800, 0.05 * k);
  },
  // 밥주걱·슬리퍼·파리채·부채: 약간 탁한 플라스틱 '탁'
  plastic(o, t, { k, p, v }) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    f.connect(o);
    mode(f, t, 640 * p, 0.36 * k * v, 0.011, 0.05);
    mode(f, t, 1490 * p, 0.18 * k, 0.006);
    mode(f, t, 2700 * p, 0.07 * k, 0.003);
    mode(f, t, 190 * p, 0.2 * k, 0.01);
    tick(f, t, 1600 * p, 1, 0.22 * k, 0.004);
  },
  // 수세미·칠판지우개: 약한 '푸석'
  sponge(o, t, { k, p }) {
    // 물 먹은 수세미: 먹먹한 '푹' + 물기 짜이는 '츄'
    burst(o, t, { type: 'lowpass', f: 650 * p, q: 0.8, amp: 0.2 * k, a: 0.006, d: 0.032 });
    burst(o, t + 0.01, { type: 'lowpass', f: 800, f2: 300, q: 2.6, amp: 0.1 * k, a: 0.008, d: 0.04, sweep: 0.08 });
    crackle(o, t, 4, 0.05, 450, 850, 0.05 * k, 'lowpass', 2.5);
    mode(o, t, 140 * p, 0.12 * k, 0.016);
  },

  // ── 전설 ──
  // 지팡이 사탕: 맑고 경쾌한 징글벨 '딸랑~'
  jingle(o, t, { k, p, grade }) {
    const len = grade === 'perfect' ? 1.1 : grade === 'good' ? 0.8 : 0.55;
    for (const [dt, f, amp] of [[0, 2093, 0.22], [0.022, 2637, 0.2], [0.048, 3136, 0.18], [0.075, 4186, 0.11]]) {
      mode(o, t + dt, f * p, amp * k, 0.16 * len);
    }
    crackle(o, t, 5, 0.08, 3600, 6200, 0.08 * k, 'highpass', 1.5);
  },
  // 선물 상자: 팡! 열리는 소리와 반짝 종소리
  gift(o, t, { k, p, grade }) {
    const len = grade === 'perfect' ? 1.05 : 0.75;
    burst(o, t, { type: 'bandpass', f: 1100 * p, f2: 420, q: 1.4, amp: 0.34 * k, a: 0.002, d: 0.032, sweep: 0.05 });
    mode(o, t + 0.015, 1318.5 * p, 0.2 * k, 0.18 * len);
    mode(o, t + 0.05, 1760 * p, 0.18 * k, 0.2 * len);
    if (grade === 'perfect') mode(o, t + 0.085, 2093 * p, 0.16 * k, 0.24 * len);
  },
  // 프라이팬: 맑게 울리는 '댕~' (레 음, 날카롭지 않게)
  pan(o, t, { k, p, grade }) {
    const len = grade === 'perfect' ? 1 : grade === 'good' ? 0.7 : 0.4;
    const B = 587 * p;
    mode(o, t, B, 0.3 * k, 0.2 * len);
    mode(o, t, B * 1.004, 0.1 * k, 0.24 * len); // 살짝 일렁임
    mode(o, t, B * 2.32, 0.13 * k, 0.1 * len);
    mode(o, t, B * 4.25, 0.05 * k, 0.05 * len);
    mode(o, t, B * 6.63, 0.02 * k, 0.025 * len);
    mode(o, t, 220 * p, 0.16 * k, 0.02);
    tick(o, t, 2800, 1, 0.22 * k, 0.003);
  },
  // 통기타: 칠 때마다 G → Em → C → D 화음을 차례로 '스르랑'
  guitar(o, t, { k, grade }) {
    const chord = GUITAR_CHORDS[chordIdx++ % GUITAR_CHORDS.length];
    const notes = grade === 'perfect' ? chord : grade === 'good' ? chord.slice(1, 3) : [chord[1]];
    const len = grade === 'block' ? 0.25 : grade === 'bad' ? 0.45 : 1;
    notes.forEach((f, i) => pluck(o, t + i * 0.014, f, (0.22 * k) / Math.sqrt(notes.length), len));
    mode(o, t, 110, 0.12 * k, 0.03); // 통 울림
    tick(o, t, 2400, 1.2, 0.1 * k, 0.003); // 피크
  },
  // 키보드: 청축 '찰칵'
  //  찰 = 클릭 재킷이 튀며 나는 맑고 높은 금속성 '틱'(4~7kHz 짧은 울림)
  //  칵 = 약 18ms 뒤 키가 바닥에 부딪히는 단단한 플라스틱 소리(1~2kHz)
  //  손을 떼면 작은 '찰'이 한 번 더
  keyboard(o, t, { k }) {
    const q = jitter(0.03);
    const hp = ctx.createBiquadFilter(); // 찰: 낮은 소리는 빼고 또렷하게
    hp.type = 'highpass';
    hp.frequency.value = 2000;
    hp.connect(o);
    const chal = (w, a) => {
      tick(hp, w, 5200 * q, 1.2, 0.55 * a, 0.0006);
      mode(hp, w, 4650 * q, 0.2 * a, 0.006);
      mode(hp, w, 6900 * q, 0.08 * a, 0.004);
      mode(hp, w, 3300 * q, 0.1 * a, 0.004);
    };
    chal(t, k);
    const w = t + 0.018; // 칵
    tick(o, w, 1900 * q, 1.4, 0.4 * k, 0.0015);
    mode(o, w, 1750 * q, 0.16 * k, 0.005);
    mode(o, w, 1050 * q, 0.14 * k, 0.007);
    mode(o, w, 380 * q, 0.1 * k, 0.01);
    chal(t + 0.11, k * 0.45); // 뗄 때
    mode(o, t + 0.113, 1500 * q, 0.05 * k, 0.004);
  },
  // 마우스: 또렷한 '딸깍' (퍼펙트는 더블클릭)
  mouse(o, t, { k, grade }) {
    const click = (w, a) => {
      tick(o, w, 4000, 3, 0.26 * a, 0.0016);
      mode(o, w, 2100, 0.1 * a, 0.004);
      mode(o, w, 640, 0.12 * a, 0.006);
      // 손을 떼는 작은 딸깍
      tick(o, w + 0.05, 3400, 3, 0.1 * a, 0.0014);
      mode(o, w + 0.05, 1800, 0.04 * a, 0.003);
    };
    click(t, k);
    if (grade === 'perfect') click(t + 0.1, k * 0.85);
  },
  // 스마트폰: 유리 '톡' + 작은 알림음 '띠링'
  phone(o, t, { k, grade }) {
    mode(o, t, 1900, 0.2 * k, 0.006);
    mode(o, t, 4100, 0.06 * k, 0.003);
    mode(o, t, 250, 0.14 * k, 0.01);
    tick(o, t, 4500, 2, 0.1 * k, 0.0015);
    if (grade === 'perfect') {
      mode(o, t + 0.05, 1319, 0.075, 0.12);
      mode(o, t + 0.05, 2638, 0.012, 0.05);
      mode(o, t + 0.13, 1976, 0.07, 0.2);
      mode(o, t + 0.13, 3952, 0.01, 0.06);
    } else if (grade === 'good') {
      mode(o, t + 0.05, 1568, 0.055, 0.14);
    }
  },
  // 고무 오리: 귀여운 '꽥' (부드러운 삼각파 + 떨림)
  duck(o, t, { k, grade }) {
    const len = { perfect: 0.15, good: 0.11, bad: 0.06, block: 0.04 }[grade] ?? 0.1;
    const top = grade === 'bad' ? 1350 : 1150;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 1.4;
    bp.connect(o);
    const osc = chirp(bp, t, [[0, 720], [len * 0.25, top], [len, top * 0.78]], 0.42 * k, 'triangle', 0.025);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26;
    const depth = ctx.createGain();
    depth.gain.value = 35;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + len + 0.05);
    burst(o, t, { f: 2200, q: 1, amp: 0.04 * k, a: 0.01, d: len * 0.4 }); // 바람 새는 소리
    mode(o, t, 260, 0.16 * k, 0.014); // 고무 '퐁'
  },
  // 신화 리볼버(paddle-myth.md): 총소리 파일(GUN_MODE)을 아직 못 받았을 때만 쓰는 합성음
  revolver(o, t, { k, p, grade }) {
    tick(o, t, 3600, 5, 0.3 * k, 0.006);
    if (grade === 'block' || grade === 'bad') { burst(o, t, { type: 'lowpass', f: 1500, f2: 300, q: 0.7, amp: 0.5 * k, a: 0.001, d: 0.03, sweep: 0.06 }); mode(o, t, 110 * p, 0.45 * k, 0.03, 0.9); return; }
    const big = grade === 'perfect' || grade === 'hard' ? 1 : 0.6;
    burst(o, t, { type: 'lowpass', f: 5200, f2: 420, q: 0.7, amp: 0.62 * k, a: 0.001, d: 0.022 + 0.03 * big, sweep: 0.07 });
    mode(o, t, 128 * p, 0.55 * k, 0.03 + 0.03 * big, 0.9);
    mode(o, t + 0.01, 1900 * p, 0.07 * k * big, 0.09);
  },
  revolver_wake(o, t, { k }) { // 깨어남: 탄창 '차르륵' → 화르르
    for (let i = 0; i < 7; i++) tick(o, t + i * 0.035 + i * i * 0.002, 2600 + i * 160, 5, 0.34 * k, 0.008);
    burst(o, t + 0.3, { type: 'lowpass', f: 300, f2: 1300, q: 0.8, amp: 0.4 * k, a: 0.08, d: 0.2, sweep: 0.2 });
  },
  revolver_click(o, t, { k }) { // 후~
    burst(o, t, { f: 900, f2: 1700, q: 0.9, amp: 0.3 * k, a: 0.07, d: 0.16, sweep: 0.2 });
  },
  // 신화 황금 건틀렛(paddle-myth.md): 소리 파일(GLOVE)을 아직 못 받았을 때만 쓰는 합성음. 모두 둔탁한 '쿵'
  gauntlet(o, t, { k, p }) {
    burst(o, t, { type: 'lowpass', f: 700, f2: 180, q: 0.7, amp: 0.6 * k, a: 0.002, d: 0.05, sweep: 0.08 });
    mode(o, t, 72 * p, 0.6 * k, 0.11, 0.8); mode(o, t, 148 * p, 0.35 * k, 0.05, 0.6);
  },
  gauntlet_wake(o, t, { k }) { for (const [d, a] of [[0, 0.6], [0.2, 1]]) { mode(o, t + d, 58, 0.6 * k * a, 0.16, 0.7); burst(o, t + d, { type: 'lowpass', f: 420, f2: 120, q: 0.7, amp: 0.45 * k * a, a: 0.003, d: 0.07, sweep: 0.1 }); } },
  gauntlet_click(o, t, { k }) { for (const [d, a] of [[0, 1], [0.11, 0.5]]) { mode(o, t + d, 68, 0.6 * k * a, 0.12, 0.7); burst(o, t + d, { type: 'lowpass', f: 600, f2: 150, q: 0.7, amp: 0.5 * k * a, a: 0.002, d: 0.05, sweep: 0.08 }); } },
  // 신화 네온 키타: 공이 닿는 '톡' + 노래의 다음 음. 스핀 = 음이 미끄러져 올라감, 블록 = 같은 음을 손으로 눌러 막은 듯 먹먹하게
  keytar(o, t, { k, grade, curve }) {
    const s = keytarStep(), f = midi(s.note), big = grade === 'perfect', mute = grade === 'block', bad = grade === 'bad'; keyTap(o, t, k); stopKeytar(0.06, t); // 공을 치면 점수·컷신의 곡은 잦아듦
    if (mute || bad) { keytarNote(o, t, f / 2, { amp: 0.34 * k, len: 0.13, top: mute ? 1100 : 1700, low: 350, bend: bad ? 1 : 0 }); return; }
    keytarNote(o, t, f, { amp: 0.25 * k, len: big ? 0.5 : 0.3, top: big ? 6800 : 4600, bend: curve >= 0.3 ? -3 : 0 });
    if (big) for (const n of KT_CHORD[s.c]) keytarNote(o, t + 0.006, midi(n - 12), { amp: 0.1 * k, len: 0.55, top: 3600, low: 800, sub: 0 });
    if (kt.level > 0) keytarNote(o, t, midi(KT_BASS[s.c] + (s.i % 2 ? 12 : 0)), { amp: 0.26 * k, len: 0.3, top: 1500, low: 260, sub: 0.6 });
    if (kt.level > 1) { if (!big) for (const n of KT_CHORD[s.c]) keytarNote(o, t + 0.01, midi(n), { amp: 0.055 * k, len: 0.5, top: 2800, low: 900, sub: 0 }); if (s.i % 2) burst(o, t, { f: 1900, q: 0.7, amp: 0.26 * k, a: 0.001, d: 0.05 }); else mode(o, t, 50, 0.34 * k, 0.09, 1.6); }
  },
  keytar_wake(o, t, { k }) { // 깨어남: 건반을 쭉 훑어 올라감
    [51, 54, 58, 61, 63, 66, 70, 73, 75, 78].forEach((n, i) => keytarNote(o, t + i * 0.045, midi(n), { amp: 0.1 * k, len: 0.22, sub: 0 }));
  },
  keytar_click(o, t, { k }) { // 점수: '쟈앙!' + 곡의 제일 신나는 한 마디
    if (!keytarSong(o, t, 4, 0.85, 3.5, 0.25)) mode(o, t, 52, 0.5 * k, 0.12, 1.2);
    [39, 51, 58, 63, 66, 70, 75].forEach((n, i) => keytarNote(o, t + i * 0.007, midi(n), { amp: 0.085 * k, len: 0.8, top: 6500, low: 1400, sub: i ? 0 : 0.6, wide: 12 }));
  },
  // 신화 칼(paddle-myth.md): '챙' 맑은 쇳소리 + 짧은 바람. 퍼펙트일수록 길게 울림
  katana(o, t, { k, p, grade }) {
    const long = grade === 'perfect' ? 1 : grade === 'good' ? 0.6 : 0.3;
    burst(o, t, { f: 2600, f2: 5200, q: 1.4, amp: 0.16 * k, a: 0.002, d: 0.02, sweep: 0.04 });
    mode(o, t, 1480 * p, 0.3 * k, 0.05 + 0.1 * long);
    mode(o, t, 2390 * p, 0.17 * k, 0.04 + 0.12 * long);
    mode(o, t, 3920 * p, 0.09 * k, 0.03 + 0.08 * long);
    mode(o, t, 210 * p, 0.3 * k, 0.016);
  },
  katana_wake(o, t, { k }) { // 깨어남: 지직 → 우르릉
    crackle(o, t, 16, 0.3, 1800, 6000, 0.3 * k);
    burst(o, t, { type: 'lowpass', f: 900, f2: 120, q: 0.8, amp: 0.55 * k, a: 0.01, d: 0.16, sweep: 0.3 });
    mode(o, t, 74, 0.5 * k, 0.22, 0.6);
    mode(o, t + 0.03, 1480, 0.14 * k, 0.3);
  },
  katana_click(o, t, { k }) { // 납도 '찰칵'
    tick(o, t, 4200, 5, 0.5 * k, 0.01); tick(o, t + 0.045, 3000, 4, 0.6 * k, 0.012);
    mode(o, t + 0.045, 3100, 0.13 * k, 0.12); mode(o, t + 0.045, 190, 0.3 * k, 0.02);
  },
  // 뿅망치: '뿅!' (음이 위로 미끄러짐) + 주름 '퍽'
  hammer(o, t, { k, grade }) {
    const top = { perfect: 1300, good: 1100, bad: 900, block: 700 }[grade] ?? 1000;
    const len = grade === 'perfect' ? 0.085 : 0.065;
    chirp(o, t + 0.004, [[0, 360], [len, top]], 0.24 * k, 'sine', 0.04);
    chirp(o, t + 0.004, [[0, 720], [len, top * 2]], 0.035 * k, 'triangle', 0.03);
    burst(o, t, { f: 700, q: 0.8, amp: 0.25 * k, a: 0.002, d: 0.014 });
    mode(o, t, 180, 0.22 * k, 0.02);
  },
};

// 테이블 바운드음: 빠를수록 크고 밝게. skin: 탁구공마다 다른 소리 (balls.js의 sound, 없으면 기본)
export function playTable(speed, pos, when, skin = null) {
  if (!ctx) return;
  const t = at(when);
  const s = Math.max(0, Math.min(1, (speed - 1.5) / 5));
  const p = jitter(0.03);
  const amp = (0.35 + 0.65 * s) * jitter(0.04);
  const out = chain(t, pos, 1, true);
  if (skin && BOUNCE_SKINS[skin]) return bounceSkin(skin, out, t, { s, amp, p, floor: false });
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 2200 + 7000 * s;
  f.connect(out);
  mode(f, t, 1320 * p, 0.5 * amp, 0.018 + 0.004 * s, 0.05);
  mode(f, t, 3050 * p, 0.25 * amp, 0.007);
  mode(f, t, 520 * p, 0.32 * amp, 0.02);
  mode(f, t, 150 * p, 0.25 * amp * (0.4 + s), 0.03);
  tick(f, t, 2700 * p, 1.2, 0.4 * amp, 0.004);
}

/* ───────────── 탁구공별 바운드음 (ASMR: 짧고 부드럽게, 계속 들어도 안 거슬리게) ─────────────
   o = 출력, t = 시각, s = 빠르기(0~1), amp = 크기, p = 음높이 흔들림, floor = 바닥에 튐(더 먹먹하게) */
const BOUNCE_GAIN = { jelly: 1.95, rubber: 1.3, peel: 2.2, tomato: 1.4, mochi: 1.5, tako: 2.3, eggshell: 2.4, billiard: 1.4, rock: 0.7, dragon: 1.75, sun: 1.45 };
function bounceSkin(skin, out, t, a) {
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = a.floor ? 2200 : 3200 + 4500 * a.s;
  const vol = ctx.createGain();
  vol.gain.value = (BOUNCE_GAIN[skin] ?? 1) * (a.floor ? 0.8 : 1);
  soft.connect(vol).connect(out);
  BOUNCE_SKINS[skin](soft, t, a);
}
const BOUNCE_SKINS = {
  // 눈 뭉치: 뽀득! 부드럽고 상쾌한 눈소리
  snow(o, t, { amp, p }) {
    burst(o, t, { type: 'bandpass', f: 2200 * p, f2: 900, q: 1.1, amp: 0.34 * amp, a: 0.004, d: 0.032, sweep: 0.05 });
    crackle(o, t + 0.002, 6, 0.045, 2400, 4800, 0.1 * amp, 'highpass', 1.8);
    mode(o, t, 280 * p, 0.14 * amp, 0.018);
  },
  // 눈알: 살짝 말랑한 젤리 '톡'
  jelly(o, t, { amp, p }) {
    mode(o, t, 820 * p, 0.32 * amp, 0.012, 0.18);
    mode(o, t, 300 * p, 0.22 * amp, 0.02, 0.1);
    burst(o, t, { type: 'lowpass', f: 1300 * p, f2: 500, q: 1.5, amp: 0.12 * amp, a: 0.003, d: 0.015, sweep: 0.03 });
  },
  // 스마일: 통통한 고무공 '통'
  rubber(o, t, { amp, p }) {
    mode(o, t, 430 * p, 0.42 * amp, 0.028, 0.12);
    mode(o, t, 860 * p, 0.1 * amp, 0.012);
    mode(o, t, 150 * p, 0.2 * amp, 0.03);
    tick(o, t, 1400 * p, 0.8, 0.12 * amp, 0.003, 'lowpass');
  },
  // 귤: 껍질이 둔탁한 '톡'
  peel(o, t, { amp, p }) {
    mode(o, t, 620 * p, 0.32 * amp, 0.01, 0.06);
    burst(o, t, { type: 'lowpass', f: 900 * p, q: 0.8, amp: 0.26 * amp, a: 0.002, d: 0.014 });
    mode(o, t, 190 * p, 0.2 * amp, 0.018);
    crackle(o, t + 0.002, 3, 0.02, 900, 1600, 0.05 * amp, 'bandpass', 1.5);
  },
  // 방울토마토: 탱글한 '퐁' (음이 살짝 올라감)
  tomato(o, t, { amp, p }) {
    mode(o, t, 640 * p, 0.38 * amp, 0.03, -0.28);
    mode(o, t, 1300 * p, 0.08 * amp, 0.012, -0.2);
    mode(o, t, 200 * p, 0.16 * amp, 0.02);
    burst(o, t, { type: 'lowpass', f: 1500, q: 0.7, amp: 0.08 * amp, a: 0.002, d: 0.006 });
  },
  // 찹쌀떡: 쫀득 (낮고 끈적하게 늘어나는 소리)
  mochi(o, t, { amp, p }) {
    burst(o, t, { type: 'lowpass', f: 650 * p, f2: 260, q: 2.2, amp: 0.36 * amp, a: 0.008, d: 0.035, sweep: 0.07 });
    chirp(o, t + 0.004, [[0, 250 * p], [0.06, 165 * p]], 0.16 * amp, 'sine', 0.03);
    mode(o, t, 120 * p, 0.2 * amp, 0.03);
  },
  // 타코야끼: 따끈 말랑한 '폭'
  tako(o, t, { amp, p }) {
    burst(o, t, { type: 'lowpass', f: 950 * p, f2: 420, q: 1, amp: 0.34 * amp, a: 0.004, d: 0.028, sweep: 0.05 });
    mode(o, t, 230 * p, 0.24 * amp, 0.024, 0.05);
    crackle(o, t + 0.006, 3, 0.04, 500, 1000, 0.06 * amp, 'lowpass', 2);
  },
  // 계란: 속이 빈 단단한 껍데기 '톡' (가볍고 맑게)
  eggshell(o, t, { amp, p }) {
    mode(o, t, 1500 * p, 0.3 * amp, 0.008);
    mode(o, t, 3100 * p, 0.1 * amp, 0.004);
    mode(o, t, 640 * p, 0.14 * amp, 0.012); // 빈 속 울림
    tick(o, t, 2400 * p, 1.3, 0.2 * amp, 0.003);
  },
  // 8번 당구공: 단단하고 맑은 '딱'
  billiard(o, t, { amp, p }) {
    mode(o, t, 2350 * p, 0.34 * amp, 0.011);
    mode(o, t, 3900 * p, 0.12 * amp, 0.006);
    mode(o, t, 1150 * p, 0.2 * amp, 0.008);
    mode(o, t, 420 * p, 0.12 * amp, 0.012);
    tick(o, t, 3200 * p, 1.6, 0.25 * amp, 0.003);
  },
  // 소행성: 운석이 떨어지듯 묵직한 '쿵-' (낮게 꺼지는 울림 + 퍼지는 먼지 + 튀는 자갈)
  rock(o, t, { amp, p, s }) {
    mode(o, t, 70 * p, 0.6 * amp, 0.09, 0.45);           // 땅이 울리는 낮은 쿵
    mode(o, t, 140 * p, 0.3 * amp, 0.05, 0.3);
    burst(o, t, { type: 'lowpass', f: 700 * p, f2: 160, q: 0.9, amp: 0.45 * amp, a: 0.002, d: 0.06, sweep: 0.12 }); // 충돌
    burst(o, t + 0.02, { type: 'lowpass', f: 420, f2: 200, q: 0.5, amp: 0.16 * amp, a: 0.03, d: 0.12, sweep: 0.25 }); // 먼지 '스으'
    crackle(o, t + 0.03, 8 + Math.round(s * 6), 0.22, 800, 2200, 0.06 * amp, 'bandpass', 1.4); // 자갈 후두두
  },
  // 드래곤 알: 단단한 알 껍데기 '톡' + 낮은 '화르륵'
  dragon(o, t, { amp, p }) {
    mode(o, t, 1150 * p, 0.28 * amp, 0.01);
    mode(o, t, 2300 * p, 0.08 * amp, 0.005);
    tick(o, t, 1800 * p, 1.2, 0.18 * amp, 0.003);
    burst(o, t + 0.01, { type: 'bandpass', f: 500, f2: 1300, q: 0.6, amp: 0.13 * amp, a: 0.03, d: 0.07, sweep: 0.14 });
    crackle(o, t + 0.02, 5, 0.14, 400, 900, 0.05 * amp, 'lowpass', 2);
    mode(o, t, 110 * p, 0.15 * amp, 0.06);
  },
  // 미니 태양: '치익'(달군 팬에 물방울) + 따뜻한 울림
  sun(o, t, { amp, p }) {
    mode(o, t, 900 * p, 0.2 * amp, 0.01);
    burst(o, t + 0.004, { type: 'bandpass', f: 2600, f2: 1700, q: 0.9, amp: 0.12 * amp, a: 0.006, d: 0.06, sweep: 0.18 });
    crackle(o, t + 0.01, 6, 0.12, 1800, 3000, 0.035 * amp, 'bandpass', 1);
    mode(o, t, 220 * p, 0.17 * amp, 0.14);
    mode(o, t, 330 * p, 0.08 * amp, 0.11);
  },
};

// 체육관 나무 바닥에 통통
export function playFloor(speed, pos, when, skin = null) {
  if (!ctx) return;
  const t = at(when);
  const s = Math.max(0, Math.min(1, speed / 5));
  const p = jitter(0.04);
  const amp = (0.1 + 0.75 * s) * jitter(0.05);
  const out = chain(t, pos, 1.3);
  if (skin && BOUNCE_SKINS[skin]) return bounceSkin(skin, out, t, { s, amp, p, floor: true });
  mode(out, t, 960 * p, 0.45 * amp, 0.02, 0.04);
  mode(out, t, 2200 * p, 0.18 * amp, 0.008);
  mode(out, t, 340 * p, 0.3 * amp, 0.03);
  tick(out, t, 2000 * p, 1, 0.25 * amp, 0.004);
}

// 네트: 둔하고 짧게
export function playNet(pos, when) {
  if (!ctx) return;
  const t = at(when);
  const out = chain(t, pos, 0.8);
  tick(out, t, 380, 0.7, 0.6, 0.02, 'lowpass');
  mode(out, t, 165, 0.35, 0.03);
}

// 서브 토스: 아주 작게
// ── 알이 깨질 때 (balls.js의 hatch) ──
// 껍데기가 '빠직' 깨지는 소리. kind: 'chick'(계란) | 'dragon'(드래곤 알: 더 묵직 + 불 '화르륵')
export function playCrack(pos, kind = 'chick') {
  if (!ctx) return;
  const t = at();
  const out = chain(t, pos, 1);
  const soft = ctx.createBiquadFilter();
  soft.type = 'lowpass'; soft.frequency.value = 6500;
  const vol = ctx.createGain(); vol.gain.value = 4.5;
  soft.connect(vol).connect(out);
  const heavy = kind === 'dragon';
  mode(soft, t, heavy ? 900 : 1400, 0.3, 0.01);
  burst(soft, t, { type: 'bandpass', f: heavy ? 1300 : 2200, q: 0.9, amp: 0.3, a: 0.001, d: 0.012 });
  crackle(soft, t + 0.004, heavy ? 10 : 8, 0.09, heavy ? 1200 : 1800, heavy ? 3200 : 4200, 0.12, 'bandpass', 1.2); // 조각이 바스락
  if (heavy) {
    mode(soft, t, 110, 0.3, 0.06, 0.3);
    burst(soft, t + 0.02, { type: 'bandpass', f: 450, f2: 1400, q: 0.6, amp: 0.2, a: 0.05, d: 0.12, sweep: 0.25 });
  }
}
// 털뭉치 병아리 '삐약' (두 음절, 작고 귀엽게)
export function playPeep(pos) {
  if (!ctx) return;
  const t = at();
  const out = chain(t, pos, 0.8);
  const q = 1 + (Math.random() - 0.5) * 0.1;
  for (const [dt, a, b, c] of [[0, 2600, 3500, 3000], [0.13, 3100, 3700, 2500]]) {
    chirp(out, t + dt, [[0, a * q], [0.03, b * q], [0.09, c * q]], 0.17, 'sine', 0.025);
    chirp(out, t + dt, [[0, a * 2 * q], [0.03, b * 2 * q], [0.09, c * 2 * q]], 0.022, 'sine', 0.025);
  }
}
// 아기 용 '꺄오!' (작은 울음) + 불 뿜는 '화르륵'
export function playRoar(pos) {
  if (!ctx) return;
  const t = at();
  const out = chain(t, pos, 1);
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(760, t + 0.08);
  o.frequency.exponentialRampToValueAtTime(380, t + 0.3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.03);
  g.gain.setValueAtTime(0.22, t + 0.2);
  g.gain.linearRampToValueAtTime(0, t + 0.32);
  const mix = ctx.createGain();
  for (const [f, qq, k] of [[800, 4, 1], [1500, 5, 0.6], [2600, 6, 0.25]]) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = qq;
    bp.frequency.setValueAtTime(f * 0.8, t); bp.frequency.linearRampToValueAtTime(f, t + 0.1);
    const kg = ctx.createGain(); kg.gain.value = k;
    g.connect(bp).connect(kg).connect(mix);
  }
  o.connect(g); mix.connect(out);
  o.start(t); o.stop(t + 0.35);
  burst(out, t + 0.08, { type: 'bandpass', f: 500, f2: 1500, q: 0.6, amp: 0.3, a: 0.06, d: 0.15, sweep: 0.3 });
}

// 🐱 고양이 '야옹' (cats.md): 녹음 2개(src/sounds/meow-*.mp3, 출처는 cats.md)
// kind: 'hi' 짧은 '냥?'(누를 때·비빌 때·마중) | 'happy' 긴 '냐아앙~'(밥 먹고). voice = 재생 빠르기 배수(고양이마다 목소리 높이, models.js COATS.meow)
// 내가 한 일에 대한 대답이라 거리와 상관없이 같은 크기(광장 카메라가 멀어도 들리게). 파일은 처음 소리를 켤 때 한 번 받아 둠(합쳐 약 15KB)
const MEOW_URL = { hi: meowShortUrl, happy: meowLongUrl, siu: siuUrl, horn: hornUrl, boHit: boHitUrl, boCut: boCutUrl }; // siu·horn·boHit·boCut 함께 미리 받아 둠
const meowBuf = {};
function loadMeows() {
  for (const [k, url] of Object.entries(MEOW_URL)) {
    if (meowBuf[k] || (SOLO && (k === 'horn' || k === 'hi' || k === 'happy'))) continue; // 🏓 탁구 입구엔 배·고양이가 없음
    meowBuf[k] = fetch(url).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))) // 옛 사파리는 콜백 방식만
      .then((buf) => (meowBuf[k] = buf)).catch(() => (meowBuf[k] = null));
  }
}
// 🤠☄️ 신화 탁구채 소리 파일 (paddle-myth.md 8·10장): 그 탁구채가 있을 때만 받음. 녹음 파일로 바꾸려면 mp3만 갈아 끼우면 됨
//  파일마다 앞의 빈 곳을 재어 건너뜀(치는 순간과 딱 맞게) · 같은 소리를 세기만 바꿈: 팡!·스매시·컷신은 끝까지 크게, 톡·스핀은 짧고 작게, 블록·BAD는 더 낮고 먹먹하게
const GUN_MODE = { // 길이 · 크기 · 빠르기(낮을수록 낮은 소리) · 높은 소리 자르기 · 줄어들기 시작(초)·빠르기
  big: { gain: 0.85, rate: 1, cut: 16000 },
  small: { len: 0.34, gain: 0.4, rate: 1.12, cut: 7000, hold: 0.05, fade: 0.075 },
  block: { len: 0.3, gain: 0.46, rate: 0.92, cut: 1900, hold: 0.035, fade: 0.05 },
};
// ☄️ 건틀렛: 치는 소리는 모두 바위(팡!만 깨짐). 스매시는 멈춘 동안 레이저 → 출발 순간 바위가 깨짐 (1/2 사용자 확정). at = 파일의 몇 초부터, wob = 칠 때마다 달라지는 높이
const ROCK_MODE = { // 바위 '쿵' + 데구루루
  tok: { len: 0.45, gain: 0.42, rate: 1.1, cut: 2600, hold: 0.06, fade: 0.06, wob: 0.07 },
  spin: { len: 0.4, gain: 0.4, rate: 1.28, cut: 3000, hold: 0.05, fade: 0.05, wob: 0.07 },
  perfect: { len: 0.6, gain: 0.52, rate: 1, cut: 5000, hold: 0.1, fade: 0.09, wob: 0.06 },
  bad: { len: 0.4, gain: 0.42, rate: 0.95, cut: 800, hold: 0.05, fade: 0.05 },
  block: { len: 0.45, gain: 0.38, rate: 0.86, cut: 520, hold: 0.07, fade: 0.06, wob: 0.05 },
  wake: { gain: 0.42, rate: 0.6, cut: 1400, hold: 0.5, fade: 0.2 },
  big: { gain: 0.85, rate: 0.92, cut: 8000, hold: 0.4, fade: 0.2 },
  roll: { at: 0.3, gain: 0.95, rate: 0.95, cut: 9000, hold: 0.5, fade: 0.15 },
};
const CRACK_MODE = { // 바위 깨짐 '콰지직'
  pang: { len: 0.7, gain: 0.5, rate: 1.08, cut: 8000, hold: 0.2, fade: 0.07, wob: 0.07 },
  smash: { gain: 0.62, rate: 1, cut: 12000, hold: 0.5, fade: 0.2 },
  big: { gain: 0.66, rate: 0.92, cut: 14000, hold: 0.7, fade: 0.25 },
};
// 장면마다 [파일, 세기, 몇 초 뒤]. 레이저는 gloveLaser(합성음)로 스매시·컷신·승리 포즈에서만
const GLOVE = {
  tok: [['rock', 'tok']], spin: [['rock', 'spin']], perfect: [['rock', 'perfect']], bad: [['rock', 'bad']], block: [['rock', 'block']], pang: [['crack', 'pang']],
  smash: [['crack', 'smash'], ['rock', 'perfect']], wake1: [['rock', 'wake']], wake2: [['rock', 'wake'], ['rock', 'roll', 0.15]], point: [['rock', 'big']],
  shatter: [['crack', 'big']], debris: [['rock', 'roll']], judge: [['crack', 'big'], ['rock', 'big']], land: [['rock', 'big']], crush: [['crack', 'big'], ['rock', 'perfect']],
};
// 🔫 묵직한 광선 '우우웅— 쮸아아앙!' (코드로 만든 소리). dur초 동안: 앞 40%는 힘을 모으고 → 굵은 광선이 나가다가 → dur에 뚝 끊김(거기서 바위가 깨짐)
export function playGloveLaser(dur, pos = null, gain = 1) {
  if (!ctx || !(dur > 0.08)) return;
  const t = ctx.currentTime, out = chain(t, pos, 0.7, true), c = Math.min(0.42, dur * 0.4), f = t + c, end = t + dur;
  const osc = (type, f0, f1, t0, t1, to, a) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t1); g.gain.value = a; o.connect(g).connect(to); o.start(t0); o.stop(end + 0.35); return o; };
  const bus = (q, pts) => { const lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.Q.value = q; pts.forEach(([at, hz], i) => lp.frequency[i ? 'exponentialRampToValueAtTime' : 'setValueAtTime'](hz, at)); g.gain.value = 0; lp.connect(g).connect(out); return [lp, g.gain]; };
  // 모으기: 낮은 톱니파가 밝아지며 올라감
  const [lo, lg] = bus(5, [[t, 160], [f, 1500]]); lg.setValueAtTime(0.05 * gain, t); lg.exponentialRampToValueAtTime(0.34 * gain, f); lg.setTargetAtTime(0, f, 0.02);
  for (const k of [1, 1.011, 2.01]) osc('sawtooth', 42 * k, 98 * k, t, f, lo, 0.4);
  // 광선: 높은 데서 뚝 떨어지는 '쮸' + 굵게 우는 몸통(아주 빠른 떨림) + 바람
  const [bo, bg] = bus(1.6, [[f, 5200], [f + 0.14, 2600], [end + 0.3, 1200]]); bg.setValueAtTime(0, f); bg.linearRampToValueAtTime(0.3 * gain, f + 0.012); bg.setTargetAtTime(0.22 * gain, f + 0.06, 0.1); bg.setTargetAtTime(0, end, 0.035);
  osc('sawtooth', 1500, 110, f, f + 0.13, bo, 0.55); for (const k of [1, 1.007, 1.5, 2.012]) osc('sawtooth', 62 * k, 52 * k, f, end + 0.1, bo, 0.42);
  const am = ctx.createGain(), depth = ctx.createGain(); am.gain.value = 0.7; depth.gain.value = 0.3; osc('sine', 46, 30, f, end, depth, 1); depth.connect(am.gain); osc('square', 124, 104, f, end + 0.1, am, 0.3); am.connect(bo);
  osc('sine', 120, 44, f, f + 0.12, bo, 0.9);
  const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = noiseBuf; n.loop = true; bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.setValueAtTime(3200, f); bp.frequency.exponentialRampToValueAtTime(900, end + 0.1); ng.gain.value = 0.5; n.connect(bp).connect(ng).connect(bo); n.start(f); n.stop(end + 0.35);
}
let gloveLevel = 1;
export const gloveRally = (level) => { gloveLevel = level; };
const gloveSet = (kind, out, t, gain = 1) => GLOVE[kind].map(([k, m, d = 0]) => playShot(k, out, t + d, m, gain)).every(Boolean);
const shots = { gun: { url: gunUrl, modes: GUN_MODE }, rock: { url: rockUrl, modes: ROCK_MODE }, crack: { url: crackUrl, modes: CRACK_MODE } }; // .got = 받는 중(Promise) 또는 { buf, from } · .want
function loadShot(k) {
  const S = shots[k]; S.want = true; if (!ctx || S.got) return;
  S.got = fetch(S.url).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((buf) => {
    const d = buf.getChannelData(0); let top = 0, i = 0; for (const v of d) top = Math.max(top, Math.abs(v)); while (i < d.length && Math.abs(d[i]) < top * 0.12) i++;
    S.got = { buf, from: Math.max(0, i / buf.sampleRate - 0.0006) };
  }).catch((e) => { console.warn('[탁구채 소리]', k, e); S.got = null; });
}
function playShot(k, out, t, mode, gain = 1) { // 파일이 아직 없으면 false (부르는 쪽이 합성음)
  const S = shots[k], got = S.got;
  if (!got?.buf) { if (S.want) loadShot(k); return false; }
  const m = S.modes[mode], s = ctx.createBufferSource(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  s.buffer = got.buf; s.playbackRate.value = jitter(m.wob || 0.035) * m.rate;
  lp.type = 'lowpass'; lp.frequency.value = m.cut;
  g.gain.setValueAtTime(gain * m.gain, t); if (m.fade) g.gain.setTargetAtTime(0, t + m.hold, m.fade);
  s.connect(lp).connect(g).connect(out); s.start(t, got.from + (m.at || 0), m.len || got.buf.duration);
  return true;
}
const gunshot = (out, t, mode, gain) => playShot('gun', out, t, mode, gain);
export const loadGunshots = () => loadShot('gun');
export const loadGlove = () => { loadShot('rock'); loadShot('crack'); };
export function playGlove(kind, pos = null, gain = 1) { if (!ctx) return; const t = ctx.currentTime; gloveSet(kind, chain(t, pos, 0.9, true), t, gain); } // 컷신·승리 포즈 (kind = GLOVE의 이름)
export function playGunshot(pos = null) { if (!ctx) return false; const t = ctx.currentTime; return gunshot(chain(t, pos, 0.9, true), t, 'big'); }
function playSample(key, out, when, gain = 1, offset = 0) {
  const buf = meowBuf[key];
  if (!(buf instanceof AudioBuffer)) { if (!buf) loadMeows(); return false; }
  if (offset >= buf.duration) return true;
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = gain;
  s.connect(g).connect(out);
  s.start(when, offset);
  return true;
}
export function playMeow(kind = 'hi', voice = 1) {
  if (!ctx) return;
  const buf = meowBuf[kind];
  if (!(buf instanceof AudioBuffer)) { if (!buf) loadMeows(); return; } // 아직 받는 중이면 이번엔 조용히
  const t = at();
  const out = chain(t, null, 0.15);
  out.gain.value = kind === 'happy' ? 0.5 : 0.3; // 긴 녹음이 원래 더 작아서 맞춤
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = voice * jitter(0.03); // 들을 때마다 살짝 다르게
  s.connect(out);
  s.start(t);
}

export function playToss(pos) {
  if (!ctx) return;
  const t = at();
  const out = chain(t, pos, 0.3);
  tick(out, t, 2400, 1.5, 0.06, 0.006);
}

// 💥 스매시 멈춤(모으기): dur초 동안 낮은 '우우웅'이 올라가며 커지고, 출발 순간 뚝 끊김 (docs/dev/smash.md 1단계 기본 효과)
// look: 스매시 연출 시안 (fire 🔥 · bolt ⚡ · comic 💢, smashLook.js) — 기본 소리 위에 시안마다 조금씩 덧붙임
export function playSmashCharge(pos, dur, look = 'fire', vol = 1) { // vol = 다른 소리(건틀렛 레이저)가 같이 나면 줄임
  if (!ctx || dur < 0.05) return;
  const t = at(), end = t + dur;
  const out = chain(t, pos, 0.5); out.gain.value *= vol;
  if (look === 'fire') crackle(out, t + dur * 0.2, Math.round(dur * 40), dur * 0.8, 1500, 5000, 0.18); // 불 타는 타닥타닥
  if (look === 'bolt') { // 전기 웅웅 + 지직
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(110, t); o.frequency.linearRampToValueAtTime(150, end);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 23; const lg = ctx.createGain(); lg.gain.value = 0.035; lfo.connect(lg);
    const vg = ctx.createGain(); vg.gain.setValueAtTime(0.0001, t); vg.gain.exponentialRampToValueAtTime(0.05, end - 0.02); vg.gain.linearRampToValueAtTime(0, end);
    lg.connect(vg.gain);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    o.connect(lp).connect(vg).connect(out); o.start(t); o.stop(end + 0.02); lfo.start(t); lfo.stop(end + 0.02);
    crackle(out, t + dur * 0.3, Math.round(dur * 25), dur * 0.7, 3000, 8000, 0.22, 'highpass');
  }
  if (look === 'winter') { // 얼음 결정이 자라는 '찌릿찌릿' + 바람
    crackle(out, t + dur * 0.1, Math.round(dur * 22), dur * 0.85, 4000, 10000, 0.12, 'highpass');
    [1568, 2093, 2637].forEach((f, i) => mode(out, t + dur * (0.2 + i * 0.25), f, 0.07, 0.5));
  }
  if (look === 'samurai') { // 칼을 뽑는 '스릉' + 바람
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2400, t); o.frequency.exponentialRampToValueAtTime(3600, t + Math.min(0.5, dur));
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.05, t + 0.05); g2.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.6, dur));
    o.connect(g2).connect(out); o.start(t); o.stop(t + Math.min(0.62, dur));
    burst(out, t, { type: 'highpass', f: 5000, q: 0.8, amp: 0.12, a: 0.01, d: 0.18 });
  }
  if (look === 'western') { // 리볼버 실린더 '찰칵찰칵'
    for (let i = 0; i < 4; i++) tick(out, t + dur * (0.15 + i * 0.18), 3200 + i * 350, 4, 0.32, 0.008);
  }
  if (look === 'bakery') { // 프라이팬 위 '치이이익~' 지글지글
    crackle(out, t, 22, Math.min(0.85, dur), 2800, 9000, 0.22, 'highpass');
  }
  if (look === 'fishing') { // 바다 기포 '보글보글' + 릴 '드르륵'
    for (let i = 0; i < 6; i++) mode(out, t + dur * (0.1 + i * 0.14), 520 + i * 110, 0.08, 0.09);
  }
  if (look === 'neon') { // 신스웨이브 아르페지오 + 깜빡이 '띡띡'
    [523, 659, 784, 1046].forEach((f, i) => mode(out, t + dur * (0.12 + i * 0.2), f, 0.14, 0.14));
  }
  if (look === 'meteor') { // 묵직한 보라 중력장 '우우웅—' + 암석 균열
    mode(out, t, 58, 0.42, Math.min(0.8, dur), 0.3);
    crackle(out, t + 0.06, 16, Math.min(0.85, dur), 1200, 4800, 0.24, 'bandpass');
  }
  if (look === 'triangle') { // 삼위일체 3화음 결계 공명 + 전기 스파크
    [440, 554.4, 659.3].forEach((f, i) => mode(out, t + dur * (0.1 + i * 0.24), f, 0.14, 0.2));
    crackle(out, t + 0.05, 14, Math.min(0.8, dur), 2400, 7200, 0.2, 'highpass');
  }
  if (look === 'blackout') { // 짧은 버전: 정적 속 안경 번쩍 '칭!'
    mode(out, t + dur * 0.28, 2960, 0.14, 0.36);
    mode(out, t + dur * 0.28 + 0.02, 4435, 0.08, 0.32);
    return; // 요란한 기본 충전음 대신 고요하게
  }
  if (look === 'incursion') { // 짧은 버전: 녹색 마법진 공명 + 차원 균열 스파크
    [220, 329.6, 440, 659.3].forEach((f, i) => mode(out, t + dur * (0.08 + i * 0.18), f, 0.12, 0.26));
    crackle(out, t + 0.06, 14, Math.min(0.8, dur), 2200, 7600, 0.18, 'bandpass');
  }
  if (look === 'prism') { // 짧은 버전: 바이저 '철컥' + 예고 광선 상승 '피이잉—'
    tick(out, t, 3200, 3.2, 0.34, 0.008);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(620, t + 0.04); o.frequency.exponentialRampToValueAtTime(2480, end);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.04); g2.gain.exponentialRampToValueAtTime(0.11, end - 0.03); g2.gain.linearRampToValueAtTime(0, end);
    o.connect(g2).connect(out); o.start(t + 0.04); o.stop(end + 0.02);
  }
  if (look === 'comic') { // 만화 '뿌우웅' 올라가는 휘파람 (기본 소리는 작게)
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(1400, end);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 9; const lg = ctx.createGain(); lg.gain.value = 30; lfo.connect(lg).connect(o.frequency);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.09, end - 0.03); g2.gain.linearRampToValueAtTime(0, end);
    o.connect(g2).connect(out); o.start(t); o.stop(end + 0.02); lfo.start(t); lfo.stop(end + 0.02);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, end - 0.02);
  g.gain.linearRampToValueAtTime(0, end);
  g.connect(out);
  for (const [f0, f1, type, a] of [[90, 260, 'sawtooth', 0.5], [180, 520, 'triangle', 0.6]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, end);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.exponentialRampToValueAtTime(2200, end);
    const k = ctx.createGain();
    k.gain.value = a;
    o.connect(lp).connect(k).connect(g);
    o.start(t);
    o.stop(end + 0.02);
  }
  // 바람 모이는 소리 (거꾸로 부는 휙)
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  n.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.exponentialRampToValueAtTime(3200, end);
  const k = ctx.createGain();
  k.gain.value = 0.5;
  n.connect(bp).connect(k).connect(g);
  n.start(t);
  n.stop(end + 0.02);
}

// 💥 스매시 출발: 묵직한 '쾅' + 날카로운 '파앙' (when = 오디오 시계, 출발 순간에 맞춰 예약)
export function playSmashLaunch(pos, when, look = 'fire') {
  if (!ctx) return;
  const t = at(when);
  const out = chain(t, pos, 0.8, true);
  if (look === 'fire') { mode(out, t, 48, 0.5, 0.16, 0.5); burst(out, t + 0.02, { type: 'lowpass', f: 900, q: 0.5, amp: 0.25, a: 0.01, d: 0.12 }); } // 화르륵
  if (look === 'winter') { mode(out, t, 3136, 0.2, 0.35); mode(out, t, 4699, 0.12, 0.3); mode(out, t, 44, 0.45, 0.2, 0.4); crackle(out, t, 16, 0.12, 4000, 10000, 0.25, 'highpass'); } // 얼음 깨지는 '쨍!'
  if (look === 'samurai') { burst(out, t, { type: 'bandpass', f: 2500, f2: 7000, q: 1.2, amp: 0.4, a: 0.004, d: 0.09, sweep: 0.09 }); mode(out, t + 0.02, 3951, 0.14, 0.45); mode(out, t + 0.02, 5920, 0.07, 0.35); } // 슉! + 칼 울림 '칭'
  if (look === 'western') { // 총성 '탕!' + 도탄음 '삐융~'
    burst(out, t, { type: 'bandpass', f: 1600, q: 0.6, amp: 0.65, a: 0.002, d: 0.12 });
    mode(out, t, 58, 0.7, 0.22, 0.4);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2900, t + 0.04); o.frequency.exponentialRampToValueAtTime(920, t + 0.28);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.04); g2.gain.linearRampToValueAtTime(0.11, t + 0.06); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g2).connect(out); o.start(t + 0.04); o.stop(t + 0.32);
  }
  if (look === 'bakery') { // 계란 '탁!' + 프라이팬 '캉!'
    tick(out, t, 2800, 4, 0.35, 0.009);
    mode(out, t + 0.01, 587.3, 0.28, 0.55); mode(out, t + 0.01, 1175, 0.14, 0.38); mode(out, t + 0.01, 1760, 0.08, 0.25);
    crackle(out, t + 0.02, 14, 0.22, 3000, 9000, 0.2, 'highpass');
  }
  if (look === 'fishing') { // 찌 '퐁당!' + 시원한 물보라 '첨벙!'
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(1180, t + 0.12);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.16, t + 0.02); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g2).connect(out); o.start(t); o.stop(t + 0.18);
    burst(out, t + 0.02, { type: 'bandpass', f: 1400, f2: 3400, q: 0.7, amp: 0.52, a: 0.005, d: 0.18, sweep: 0.14 });
  }
  if (look === 'neon') { // 신스 베이스 '쿵!' + 칼회피 '슝!' + 네온 코드
    mode(out, t, 55, 0.72, 0.24, 0.45);
    mode(out, t, 523.3, 0.16, 0.35); mode(out, t, 784, 0.14, 0.35); mode(out, t, 1046.5, 0.12, 0.38);
    burst(out, t + 0.01, { type: 'bandpass', f: 1800, f2: 4600, q: 1.2, amp: 0.45, a: 0.004, d: 0.15, sweep: 0.14 });
  }
  if (look === 'meteor') { // ☄️ 콰앙! 깊은 저음 폭발 + 대기권 화염 포효 + 보라 파열
    mode(out, t, 42, 0.85, 0.32, 0.45);
    burst(out, t, { type: 'lowpass', f: 1200, q: 0.55, amp: 0.62, a: 0.003, d: 0.22 });
    crackle(out, t + 0.02, 18, 0.22, 1800, 6800, 0.26, 'bandpass');
  }
  if (look === 'triangle') { // △ 삼위일체 파열! 3화음 + 보라 충격파
    mode(out, t, 50, 0.78, 0.26, 0.45);
    mode(out, t, 587.3, 0.16, 0.4); mode(out, t, 880, 0.14, 0.42); mode(out, t, 1174.7, 0.12, 0.45);
    crackle(out, t + 0.01, 16, 0.18, 2800, 8800, 0.26, 'highpass');
  }
  if (look === 'blackout') { // 🤫 타격시: 시네마틱 임팩트 음원(blackout-hit.mp3)만 깔끔하게 재생
    if (playSample('boHit', out, t, 0.95)) return;
    mode(out, t, 46, 0.8, 0.28, 0.42); // 음원 로딩 전 예외 대비 최소 저음
    return;
  }
  if (look === 'incursion') { // 🌀 인커전 차원 파열! 깊은 저음 붕괴 + 에메랄드 마법 화음
    mode(out, t, 38, 0.92, 0.36, 0.42);
    mode(out, t, 329.6, 0.16, 0.42); mode(out, t + 0.01, 493.9, 0.14, 0.44); mode(out, t + 0.02, 659.3, 0.12, 0.48);
    crackle(out, t + 0.01, 18, 0.22, 2000, 8200, 0.24, 'bandpass');
  }
  if (look === 'prism') { // 👁️ 파이널 프리즘 버스터! 초고음 섬광 + 중저음 광선 포효
    mode(out, t, 44, 0.92, 0.36, 0.42);
    burst(out, t, { type: 'bandpass', f: 1600, f2: 5200, q: 0.75, amp: 0.68, a: 0.002, d: 0.28, sweep: 0.22 });
    mode(out, t, 1760, 0.14, 0.45); mode(out, t + 0.01, 2637, 0.1, 0.42);
  }
  if (look === 'bolt') { // 지지직 '파직!'
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(2600, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.18);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.18, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g2).connect(out); o.start(t); o.stop(t + 0.22);
    crackle(out, t, 18, 0.12, 4000, 10000, 0.4, 'highpass');
  }
  if (look === 'comic') { // '슈웅~' 내려가는 휘파람 + 뿅
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2200, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.3);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.12, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g2).connect(out); o.start(t); o.stop(t + 0.34);
    mode(out, t, 900, 0.25, 0.03, 0.6);
  }
  mode(out, t, 70, 0.6, 0.09, 0.8);
  mode(out, t, 140, 0.3, 0.05, 0.5);
  burst(out, t, { type: 'lowpass', f: 1200, q: 0.7, amp: 0.5, a: 0.001, d: 0.09 });
  tick(out, t, 3800, 1.2, 0.5, 0.012);
  mode(out, t, 1400, 0.25, 0.03);
  mode(out, t, 2900, 0.15, 0.02);
  // 공이 찢고 지나가는 '쉬익'
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.Q.value = 0.9;
  hp.frequency.setValueAtTime(4000, t);
  hp.frequency.exponentialRampToValueAtTime(900, t + 0.3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  n.connect(hp).connect(g).connect(out);
  n.start(t, 0, 0.34);
}

// 🎬 전설 컷신 소리 (smashCut.js). e0 = 이미 지난 시간(늦게 시작하면 지난 소리는 건너뜀), D = 컷신 길이
export function playSmashCut(kind, pos, e0 = 0, D = 3, paired = false) { // paired = 짝 탁구채를 듦(네온 키타는 진짜 곡이 나오므로 여기 음은 뺌)
  if (!ctx) return;
  const base = ctx.currentTime - e0;
  const at2 = (e) => (e < e0 - 0.02 ? null : base + e);
  const out = chain(ctx.currentTime, pos, 0.9, true);
  const sweep = (e, f0, f1, len, amp, type = 'sine') => {
    const t = at2(e); if (t == null) return;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  };
  const noise = (e, f0, f1, len, amp, type = 'bandpass') => {
    const t = at2(e); if (t == null) return;
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = 1.2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + len + 0.02);
  };
  const ring = (e, f, amp, d) => { const t = at2(e); if (t != null) mode(out, t, f, amp, d); };
  if (kind === 'winter') { // 시간표 = smashCut.js WT (cut 0.15 · form 1.15 · imp 2.05)
    noise(0.03, 2400, 400, 0.22, 0.25); // '컷!' 휙
    noise(0.2, 300, 1400, 1.9, 0.12); noise(0.4, 2500, 900, 1.6, 0.05, 'highpass'); // 눈보라 '휘이잉'
    for (let i = 0; i < 7; i++) { // 얼음 가시가 차례로 '빠직' (먼 곳 → 발밑)
      const e = 0.27 + i * 0.12, t = at2(e);
      if (t != null) { tick(out, t, 2600 + i * 250, 3, 0.35, 0.012); mode(out, t, 160 + i * 12, 0.18, 0.06); }
    }
    const NOTE = [1319, 1568, 1760, 2093, 2349, 2637, 3136]; // 얼음 결정이 모임: 올라가는 종소리
    NOTE.forEach((f, i) => ring(1.2 + i * 0.11, f, 0.09 + i * 0.01, 0.7));
    sweep(1.2, 220, 880, 0.85, 0.06, 'triangle'); // 차오름
    { const t = at2(2.05); if (t != null) { mode(out, t, 3520, 0.3, 0.6); mode(out, t, 5274, 0.15, 0.5); mode(out, t, 50, 0.8, 0.25, 0.4); burst(out, t, { type: 'highpass', f: 3500, q: 0.7, amp: 0.45, a: 0.002, d: 0.06 }); crackle(out, t, 30, 0.35, 3000, 10000, 0.3, 'highpass'); } } // '쨍!'
    noise(2.15, 600, 3200, 0.25, 0.22); // 얼음 혜성 '슈웅'
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'samurai') { // 시간표 = smashCutSamurai.js ST (snap 0.2 · glint 0.32 · stage 0.5 · slash 1.45/1.57/1.69 · click 2.42)
    noise(0.16, 5000, 1800, 0.08, 0.25, 'highpass'); // 스냅 줌 '휙'
    { const t = at2(0.32); if (t != null) { mode(out, t, 4186, 0.12, 0.5); mode(out, t, 6272, 0.06, 0.4); } } // 눈 번뜩 '칭'
    noise(0.5, 400, 700, 0.95, 0.09); noise(0.6, 1800, 1100, 0.8, 0.035, 'highpass'); // 노을 바람 (고요)
    { const t = at2(0.55); if (t != null) { mode(out, t, 98, 0.25, 0.5, 0.3); mode(out, t, 147, 0.12, 0.6); } } // 둥 (북 한 번)
    { const t = at2(1.38); if (t != null) tick(out, t, 1200, 2, 0.08, 0.02); } // 잎이 땅에 '톡'
    [1.45, 1.57, 1.69].forEach((e, i) => { const t = at2(e); if (t != null) { burst(out, t, { type: 'bandpass', f: 2200 + i * 500, f2: 8000, q: 1.2, amp: 0.45, a: 0.003, d: 0.08, sweep: 0.08 }); mode(out, t + 0.01, 3520 + i * 400, 0.1, 0.3); } }); // 슉·슉·슉
    sweep(1.85, 300, 600, 0.55, 0.035, 'triangle'); // 채를 거두는 '스르륵'
    { const t = at2(2.42); if (t != null) { tick(out, t, 3000, 4, 0.5, 0.01); tick(out, t + 0.03, 1800, 4, 0.3, 0.01); mode(out, t, 60, 0.6, 0.25, 0.4); mode(out, t + 0.02, 2637, 0.12, 0.6); } } // 찰칵! + 쿵
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'western') { // 시간표 = smashCutWestern.js WT_W (snap 0.22 · stage 0.55 · bell 1.55 · shot 1.95)
    noise(0.16, 4200, 1400, 0.09, 0.22, 'highpass'); // 가로 컷인 '휙'
    noise(0.55, 350, 900, 1.0, 0.1); // 사막 모래바람
    // 짧은 서부 휘파람 가락 (우리 합성 3음: A5 → D6 → C6)
    [[0.65, 880, 920, 0.24], [0.92, 1175, 1140, 0.24], [1.18, 1046, 988, 0.34]].forEach(([e, f0, f1, l]) => sweep(e, f0, f1, l, 0.075, 'sine'));
    { const t = at2(1.55); if (t != null) { mode(out, t, 293.7, 0.32, 0.9, 0.2); mode(out, t, 587.3, 0.18, 0.75); mode(out, t, 880, 0.1, 0.5); } } // 정오의 종 '뎅~'
    [1.68, 1.76, 1.84].forEach((e, i) => { const t = at2(e); if (t != null) tick(out, t, 3400 + i * 400, 4, 0.35, 0.008); }); // 건스핀 찰칵찰칵
    { const t = at2(1.95); if (t != null && !gunshot(out, t, 'big', 1.15)) { burst(out, t, { type: 'bandpass', f: 1500, q: 0.55, amp: 0.75, a: 0.002, d: 0.16 }); mode(out, t, 52, 0.85, 0.28, 0.4); burst(out, t + 0.02, { type: 'highpass', f: 3200, q: 0.7, amp: 0.45, a: 0.002, d: 0.08 }); } } // '탕!!'
    sweep(2.0, 3000, 880, 0.32, 0.11, 'sine'); // 도탄음 '삐융~'
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'bakery') { // 시간표 = smashCutBakery.js WT_B (zoom 0.15 · tap1 0.72 · tap2 0.94 · crack 1.15 · sizzle 1.38 · toss 1.82 · hit 2.18)
    sweep(0.15, 520, 1040, 0.14, 0.1, 'sine'); // 스냅 줌 '뿅!'
    [0.72, 0.94].forEach((e, i) => { const t = at2(e); if (t != null) { tick(out, t, 2200 + i * 350, 5, 0.34, 0.008); mode(out, t, 440 + i * 70, 0.1, 0.06); } }); // 달걀 '톡! 톡!'
    { const t = at2(1.15); if (t != null) { tick(out, t, 3100, 3, 0.45, 0.012); crackle(out, t, 14, 0.12, 2600, 8500, 0.25, 'highpass'); } } // '파각!!'
    { const t = at2(1.38); if (t != null) { burst(out, t, { type: 'lowpass', f: 750, q: 0.7, amp: 0.3, a: 0.005, d: 0.08 }); crackle(out, t, 36, 0.48, 3200, 10000, 0.26, 'highpass'); } } // 철푸덕 + 치이이익!
    sweep(1.82, 380, 1180, 0.22, 0.11, 'triangle'); // 프라이팬 웍질 '촥!'
    { const t = at2(2.18); if (t != null) { mode(out, t, 587.3, 0.36, 0.65); mode(out, t, 1175, 0.2, 0.45); mode(out, t, 1760, 0.1, 0.32); mode(out, t, 64, 0.7, 0.22, 0.45); burst(out, t, { type: 'bandpass', f: 1800, q: 0.7, amp: 0.48, a: 0.002, d: 0.12 }); } } // 프라이팬 풀스윙 '캉!!'
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'fishing') { // 시간표 = smashCutFishing.js WT_F (zoom 0.15 · toss1 0.85 · toss2 1.15 · toss3 1.45 · cat 1.78 · hit 2.18)
    sweep(0.15, 480, 1120, 0.14, 0.1, 'sine'); // 찌 퐁당 '뿅!'
    noise(0.48, 400, 1100, 0.9, 0.08); // 잔잔한 파도
    // 아기 고등어 3마리 리듬 토스 '톡! 톡! 톡!' (C6 → E6 → G6 + 작은 물보라)
    [[0.85, 1046], [1.15, 1318], [1.45, 1568]].forEach(([e, freq]) => {
      const t = at2(e); if (t != null) { mode(out, t, freq, 0.18, 0.18); burst(out, t, { type: 'bandpass', f: 2200, q: 1.0, amp: 0.25, a: 0.004, d: 0.09 }); }
    });
    // 1.78 치즈 고양이 귀여운 '냥!!' + 반짝 차임
    sweep(1.78, 780, 1480, 0.13, 0.12, 'triangle');
    sweep(1.91, 1480, 960, 0.16, 0.1, 'triangle');
    { const t = at2(1.78); if (t != null) { mode(out, t, 2093, 0.16, 0.38); mode(out, t + 0.05, 2637, 0.12, 0.35); } }
    // 2.18 시원한 물보라 '첨벙! 팡!!'
    { const t = at2(2.18); if (t != null) { burst(out, t, { type: 'bandpass', f: 1400, f2: 3600, q: 0.65, amp: 0.62, a: 0.003, d: 0.2, sweep: 0.16 }); mode(out, t, 64, 0.68, 0.22, 0.45); mode(out, t + 0.02, 1568, 0.12, 0.35); } }
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'neon') { // 시간표 = smashCutNeon.js WT_N (zoom 0.15 · stage 0.48 · dodge1 0.96 · dodge2 1.42 · jump 1.82 · hit 2.18)
    // 0.15~0.42 깜빡이 '띡·띡·띡'
    [0.16, 0.26, 0.36].forEach((e) => { const t = at2(e); if (t != null) tick(out, t, 3100, 5, 0.28, 0.008); });
    // 113 BPM 느낌 신스웨이브 킥 '쿵·쿵·쿵·쿵'
    [0.52, 0.78, 1.05, 1.32, 1.58].forEach((e, i) => {
      const t = at2(e); if (t != null && !paired) { mode(out, t, i % 2 ? 72 : 55, 0.55, 0.18, 0.4); mode(out, t, i % 2 ? 523 : 392, 0.09, 0.14); }
    });
    // 0.96 · 1.42 칼회피 드리프트 '슝! 슝!'
    [0.96, 1.42].forEach((e) => { const t = at2(e); if (t != null) burst(out, t, { type: 'bandpass', f: 1400, f2: 4400, q: 1.2, amp: 0.48, a: 0.006, d: 0.18, sweep: 0.18 }); });
    // 1.82 네온 부스터 점프
    sweep(1.82, 340, 1380, 0.28, 0.13, 'sawtooth');
    // 2.18 '⚡ 부스터!!' 신스 코드 + 묵직한 킥
    { const t = at2(2.18); if (t != null) { mode(out, t, 52, 0.8, 0.28, 0.45); if (!paired) { mode(out, t, 523.3, 0.2, 0.48); mode(out, t, 659.3, 0.16, 0.48); mode(out, t, 1046.5, 0.14, 0.5); } burst(out, t, { type: 'highpass', f: 2800, q: 0.8, amp: 0.42, a: 0.002, d: 0.12 }); } }
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'meteor') { // 시간표 = smashCutMeteor.js WT_M (zoom 0.15 · snap 0.22 · stage 0.48 · beam 0.62 · shatter 1.38 · throwAt 1.88 · hit 2.18)
    // 0.15~0.28 스냅 줌 보라 힘의 보석 점화 '웅—칭!'
    sweep(0.15, 180, 720, 0.24, 0.13, 'triangle');
    { const t = at2(0.24); if (t != null) { mode(out, t, 1480, 0.14, 0.35); mode(out, t + 0.03, 2217, 0.09, 0.32); } }
    // 0.48~1.38 압도적 초저음 우주 드론(34Hz+52Hz) + 보라 광선 조사 + 행성 균열 지진
    { const t = at2(0.48); if (t != null) { const q = paired ? 0.4 : 1; mode(out, t, 34, 0.92 * q, 0.95, 0.25); mode(out, t + 0.14, 52, 0.72 * q, 0.8, 0.3); } }
    if (!paired) sweep(0.62, 82, 320, 0.74, 0.18, 'sawtooth'); // paired = 황금 건틀렛: 진짜 레이저·바위 소리가 나옴(mythGlove.js gloveCut)
    [0.86, 1.04, 1.22].forEach((e, i) => {
      const t = at2(e);
      if (t != null && !paired) { tick(out, t, 1600 + i * 450, 3, 0.46, 0.014); crackle(out, t, 16, 0.18, 1200, 4800, 0.28, 'bandpass'); }
    });
    // 1.38 💥 행성 겉면 산산조각 '콰과과광!!' (이중 초저음 + 거대 암석 파쇄)
    {
      const t = at2(1.38);
      if (t != null) {
        mode(out, t, 30, paired ? 0.6 : 1.05, 0.55, 0.35);
        if (!paired) {
        mode(out, t + 0.02, 46, 0.85, 0.42, 0.4);
        burst(out, t, { type: 'lowpass', f: 950, q: 0.5, amp: 0.86, a: 0.002, d: 0.38 });
        crackle(out, t + 0.03, 42, 0.52, 1000, 6200, 0.38, 'bandpass');
        }
      }
    }
    // 1.88 ☄️ 끌어내려 투척 — 대기권 화염 돌입 '화아아악—!'
    if (!paired) sweep(1.88, 780, 130, 0.36, 0.17, 'sawtooth');
    noise(1.88, 1800, 320, paired ? 0.3 : 0.4, paired ? 0.14 : 0.28);
    // 2.18 '☄️ 심판!!' 핵심 운석 폭발 점화
    {
      const t = at2(2.18);
      if (t != null) {
        mode(out, t, 32, paired ? 0.55 : 1.02, 0.45, 0.4);
        if (!paired) {
        mode(out, t + 0.01, 52, 0.78, 0.36, 0.45);
        burst(out, t, { type: 'lowpass', f: 1200, q: 0.55, amp: 0.82, a: 0.002, d: 0.28 });
        mode(out, t + 0.01, 440, 0.16, 0.48); mode(out, t + 0.01, 659.3, 0.12, 0.44);
        }
      }
    }
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'triangle') { // 시간표 = smashCutTriangle.js WT_T (zoom 0.15 · snap 0.22 · stage 0.48 · spin 0.65 · leap 1.55 · hit 2.15)
    // 0.15~0.24 스냅 줌 보라 △ 공명
    sweep(0.15, 320, 1180, 0.22, 0.11, 'triangle');
    { const t = at2(0.24); if (t != null) { mode(out, t, 1760, 0.14, 0.32); mode(out, t + 0.03, 2637, 0.1, 0.3); } }
    // 0.65~1.45 삼각 결계 고속 회전 3박자 공명
    [[0.68, 440], [0.95, 554.4], [1.22, 659.3], [1.42, 880]].forEach(([e, f]) => {
      const t = at2(e);
      if (t != null) { mode(out, t, f, 0.15, 0.28); burst(out, t, { type: 'bandpass', f: 1400, f2: 3600, q: 1.2, amp: 0.32, a: 0.006, d: 0.16, sweep: 0.16 }); }
    });
    // 1.55 삼위일체 도약 + 에너지 집중
    sweep(1.55, 240, 1320, 0.52, 0.15, 'sawtooth');
    // 2.15 '△ 삼위일체!!' 3화음 폭발 + 결계 파열
    {
      const t = at2(2.15);
      if (t != null) {
        mode(out, t, 46, 0.9, 0.36, 0.42);
        mode(out, t, 587.3, 0.2, 0.5); mode(out, t, 880, 0.16, 0.5); mode(out, t, 1174.7, 0.14, 0.52);
        crackle(out, t + 0.02, 26, 0.36, 2600, 9200, 0.3, 'highpass');
      }
    }
    noise(D - 0.68, 3000, 500, 0.2, 0.15); // 탁구대로 돌아옴
  }
  if (kind === 'blackout') { // 시간표 = smashCutBlackout.js WT_K v3 (off [0.36,0.54,0.72] · cutin 0.80 · glint 1.15 · tear 1.65)
    // 0.36 · 0.54 · 0.72 경기장 3컷 스냅 차단기 '탁 · 탁 · 쿵'
    [[0.36, 2500, 130], [0.54, 1950, 92], [0.72, 1350, 56]].forEach(([e, hf, lf], i) => {
      const t = at2(e);
      if (t != null) {
        tick(out, t, hf, 3.4, 0.42 + i * 0.06, 0.008);
        mode(out, t + 0.004, lf, 0.32 + i * 0.1, 0.1 + i * 0.03, 0.4);
      }
    });
    // 0.80 컷신 전용 음원(blackout-cut.mp3): 0.80~1.65 패닝 스윕 → 1.65 흑섬 임팩트 정타!
    const cutStart = base + 0.80;
    playSample('boCut', out, Math.max(ctx.currentTime, cutStart), 0.95, Math.max(0, e0 - 0.80));
    // 1.15 왼쪽 안경알 번쩍 '칭!' (가벼운 유리 배음만)
    { const t = at2(1.15); if (t != null) { mode(out, t, 2960, 0.16, 0.45); mode(out, t + 0.015, 4435, 0.09, 0.36); } }
  }
  if (kind === 'incursion') { // 시간표 = smashCutIncursion.js WT_I (stage 0.14 · cutin 0.82 · glint 1.18 · tear 1.65)
    // 0.14~0.75 녹색 마법진 3겹 전개 화음 + 차원 저음 공명
    [[0.14, 220], [0.28, 329.6], [0.42, 493.9], [0.56, 659.3]].forEach(([e, f]) => {
      const t = at2(e); if (t != null) mode(out, t, f, 0.14, 0.45);
    });
    sweep(0.14, 52, 82, 0.68, 0.24, 'sawtooth');
    // 0.82 사선 애니 컷인 베어짐 + 마력 응축
    { const t = at2(0.82); if (t != null) burst(out, t, { type: 'bandpass', f: 1100, f2: 3800, q: 1.0, amp: 0.44, a: 0.004, d: 0.22, sweep: 0.2 }); }
    sweep(0.84, 72, 148, 0.78, 0.22, 'triangle');
    // 1.18 에메랄드 안광 '번쩍!'
    { const t = at2(1.18); if (t != null) { mode(out, t, 2637, 0.2, 0.5); mode(out, t + 0.018, 3951, 0.12, 0.42); } }
    // 1.65 인커전 차원 붕괴 폭발!
    {
      const t = at2(1.65);
      if (t != null) {
        mode(out, t, 34, 1.0, 0.56, 0.36);
        burst(out, t, { type: 'lowpass', f: 1400, q: 0.6, amp: 0.72, a: 0.002, d: 0.34 });
        crackle(out, t + 0.02, 26, 0.38, 1800, 8600, 0.3, 'bandpass');
        mode(out, t + 0.01, 493.9, 0.16, 0.52); mode(out, t + 0.02, 740, 0.12, 0.48);
      }
    }
    noise(D - 0.66, 2600, 480, 0.18, 0.14);
  }
  if (kind === 'prism') { // 시간표 = smashCutPrism.js WT_P (zoom 0.15 · stage 0.50 · charge 1.55 · beam 1.92)
    // 0.15 바이저 장착 '철컥!'
    { const t = at2(0.15); if (t != null) { tick(out, t, 3400, 3.6, 0.52, 0.008); mode(out, t + 0.006, 220, 0.24, 0.16, 0.4); } }
    // 0.50~1.72 직선 예고선 상승 '피이잉—' + 프리즘 고리 공명
    sweep(0.50, 480, 2240, 1.22, 0.17, 'sine');
    [[0.55, 880], [0.88, 1174.7], [1.22, 1568], [1.55, 2093]].forEach(([e, f]) => {
      const t = at2(e); if (t != null) mode(out, t, f, 0.11, 0.36);
    });
    // 1.82 발사 0.1초 전 바이저 십자 안광 '칭—!'
    { const t = at2(1.82); if (t != null) { mode(out, t, 2960, 0.22, 0.32); mode(out, t + 0.015, 4435, 0.14, 0.26); } }
    // 1.92 초거대 3D 프리즘 빔 발사 '콰아아앙—!'
    {
      const t = at2(1.92);
      if (t != null) {
        mode(out, t, 40, 1.0, 0.68, 0.36);
        burst(out, t, { type: 'bandpass', f: 1200, f2: 5600, q: 0.7, amp: 0.8, a: 0.002, d: 0.52, sweep: 0.38 });
        mode(out, t + 0.01, 1318.5, 0.16, 0.58); mode(out, t + 0.02, 1975.5, 0.12, 0.52);
        crackle(out, t + 0.03, 24, 0.44, 2400, 9200, 0.24, 'highpass');
      }
    }
    noise(D - 0.66, 3200, 620, 0.18, 0.14);
  }
}

// ❗ 전설 스매시 예고 '띵!' (smashAlert.js) — 머리 위 '!'
export function playSmashAlert(pos) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const out = chain(t, pos, 0.5);
  mode(out, t, 1760, 0.16, 0.18); mode(out, t + 0.05, 2637, 0.14, 0.25); // 띵!
  tick(out, t, 6000, 1, 0.25, 0.008, 'highpass');
}

// 💫 전설 스매시 마무리 장면 소리 (smashFinish.js, 시간표 FT). 못 받은 사람 자리에서
export function playSmashFinish(kind, pos) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const out = chain(t, pos, 0.8, true);
  if (kind === 'samurai') playSamuraiFinish(out, t);
  if (kind === 'western') { // 총알 '탕!' + 도탄 '삐융~' + 털썩
    burst(out, t + 0.05, { type: 'bandpass', f: 1600, q: 0.6, amp: 0.55, a: 0.002, d: 0.12 });
    mode(out, t + 0.05, 58, 0.65, 0.2, 0.4);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2800, t + 0.1); o.frequency.exponentialRampToValueAtTime(860, t + 0.36);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.1); g2.gain.linearRampToValueAtTime(0.1, t + 0.13); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g2).connect(out); o.start(t + 0.1); o.stop(t + 0.4);
    mode(out, t + 0.85, 68, 0.52, 0.2, 0.4); burst(out, t + 0.85, { type: 'lowpass', f: 620, q: 0.6, amp: 0.32, a: 0.004, d: 0.07 }); // 털썩
  }
  if (kind === 'bakery') { // 달걀 낙하 '휘익~' → 0.28 '탁! 철썩!!' + 지글지글 → 0.92 털썩
    const f = ctx.createOscillator(); f.type = 'sine'; f.frequency.setValueAtTime(1100, t + 0.05); f.frequency.exponentialRampToValueAtTime(340, t + 0.27);
    const fg = ctx.createGain(); fg.gain.setValueAtTime(0.0001, t + 0.05); fg.gain.linearRampToValueAtTime(0.08, t + 0.1); fg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    f.connect(fg).connect(out); f.start(t + 0.05); f.stop(t + 0.29);
    tick(out, t + 0.28, 3000, 3, 0.42, 0.01); // '탁!'
    burst(out, t + 0.29, { type: 'lowpass', f: 900, q: 0.7, amp: 0.48, a: 0.004, d: 0.12 }); // '철썩!'
    crackle(out, t + 0.32, 18, 0.35, 3000, 9000, 0.18, 'highpass'); // 지글지글
    mode(out, t + 0.92, 68, 0.5, 0.18, 0.4); burst(out, t + 0.92, { type: 'lowpass', f: 620, q: 0.6, amp: 0.3, a: 0.004, d: 0.07 }); // 털썩
  }
  if (kind === 'fishing') { // 0.06 고등어 휙 → 0.30 젖은 고등어 뺨 '철썩!!' + 파닥파닥 → 0.85 털썩
    burst(out, t + 0.06, { type: 'bandpass', f: 1200, f2: 2800, q: 1.0, amp: 0.25, a: 0.02, d: 0.2, sweep: 0.2 });
    burst(out, t + 0.3, { type: 'bandpass', f: 1100, q: 0.65, amp: 0.65, a: 0.002, d: 0.12 }); // 뺨 '철썩!!'
    mode(out, t + 0.3, 145, 0.52, 0.1, 0.5);
    [0.58, 0.72, 0.98, 1.15].forEach((e) => burst(out, t + e, { type: 'lowpass', f: 850, q: 0.7, amp: 0.22, a: 0.003, d: 0.06 })); // 파닥파닥
    mode(out, t + 0.85, 68, 0.5, 0.18, 0.4); burst(out, t + 0.85, { type: 'lowpass', f: 620, q: 0.6, amp: 0.3, a: 0.004, d: 0.07 }); // 털썩
  }
  if (kind === 'neon') { // 네온 오토바이 2대 칼회피 '부아앙— 휙! 휙!' → 털썩
    [0.08, 0.3].forEach((e) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t + e); o.frequency.exponentialRampToValueAtTime(160, t + e + 0.35);
      const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + e); g2.gain.linearRampToValueAtTime(0.11, t + e + 0.1); g2.gain.exponentialRampToValueAtTime(0.0001, t + e + 0.38);
      o.connect(g2).connect(out); o.start(t + e); o.stop(t + e + 0.4);
      burst(out, t + e + 0.08, { type: 'bandpass', f: 1500, f2: 4200, q: 1.1, amp: 0.38, a: 0.01, d: 0.18, sweep: 0.16 });
    });
    mode(out, t + 0.88, 68, 0.52, 0.18, 0.4); burst(out, t + 0.88, { type: 'lowpass', f: 620, q: 0.6, amp: 0.3, a: 0.004, d: 0.07 }); // 털썩
  }
  if (kind === 'meteor') { // 0.06 거대 운석 낙하 '쉬이이이익—' → 0.44 '콰과광!!' 대폭발 + 암석 파편
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(760, t + 0.06); o.frequency.exponentialRampToValueAtTime(140, t + 0.44);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.06); g2.gain.linearRampToValueAtTime(0.12, t + 0.24); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
    o.connect(g2).connect(out); o.start(t + 0.06); o.stop(t + 0.48);
    const s = t + 0.44;
    mode(out, s, 36, 0.98, 0.45, 0.38);
    burst(out, s, { type: 'lowpass', f: 1150, q: 0.55, amp: 0.78, a: 0.002, d: 0.32 });
    crackle(out, s + 0.03, 32, 0.5, 1200, 6200, 0.32, 'bandpass');
  }
  if (kind === 'triangle') { // 0.06 삼각 결계 봉인 → 0.48 찌릿 → 0.92 파열 + 기절 별 띠링링 + 털썩
    [440, 659.3, 880].forEach((f, i) => mode(out, t + 0.06 + i * 0.04, f, 0.14, 0.35));
    crackle(out, t + 0.48, 22, 0.4, 2400, 8600, 0.25, 'highpass');
    const s = t + 0.92;
    mode(out, s, 54, 0.72, 0.24, 0.4);
    burst(out, s, { type: 'highpass', f: 2400, q: 0.8, amp: 0.45, a: 0.002, d: 0.14 });
    [1318, 1568, 1976, 1568].forEach((f, i) => mode(out, s + 0.14 + i * 0.14, f, 0.08, 0.18)); // 기절 별 띠링링
    mode(out, s + 0.1, 68, 0.5, 0.18, 0.4); // 털썩
  }
  if (kind === 'blackout') { // 3컷 소등 '탁 · 탁 · 쿵' + 암전 임팩트(blackout-hit.mp3)
    [[0.06, 2300, 120], [0.18, 1850, 92], [0.3, 1450, 64]].forEach(([e, hf, lf], i) => {
      tick(out, t + e, hf, 3, 0.34 + i * 0.04, 0.008);
      mode(out, t + e + 0.004, lf, 0.26 + i * 0.06, 0.1, 0.4);
    });
    playSample('boHit', out, t + 0.3, 0.85);
  }
  if (kind === 'incursion') { // 0.06 마법진 전개 → 0.42 에메랄드 광선 직격 + 차원 파열 → 0.86 털썩
    [220, 329.6, 493.9].forEach((f, i) => mode(out, t + 0.06 + i * 0.05, f, 0.14, 0.38));
    const s = t + 0.42;
    mode(out, s, 38, 0.92, 0.42, 0.4);
    burst(out, s, { type: 'bandpass', f: 1400, f2: 4200, q: 0.9, amp: 0.65, a: 0.003, d: 0.32, sweep: 0.22 });
    crackle(out, s + 0.02, 22, 0.36, 2000, 8200, 0.26, 'bandpass');
    mode(out, t + 0.86, 68, 0.5, 0.18, 0.4); // 털썩
  }
  if (kind === 'prism') { // 0.04 예고 광선 상승 → 0.38 거대 프리즘 빔 관통 → 0.86 털썩
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(680, t + 0.04); o.frequency.exponentialRampToValueAtTime(2200, t + 0.37);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.04); g2.gain.linearRampToValueAtTime(0.11, t + 0.28); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g2).connect(out); o.start(t + 0.04); o.stop(t + 0.4);
    const s = t + 0.38;
    mode(out, s, 44, 0.92, 0.45, 0.4);
    burst(out, s, { type: 'bandpass', f: 1400, f2: 5200, q: 0.75, amp: 0.72, a: 0.002, d: 0.38, sweep: 0.26 });
    mode(out, s + 0.01, 1760, 0.14, 0.42);
    mode(out, t + 0.86, 68, 0.5, 0.18, 0.4); // 털썩
  }
  if (kind === 'winter') {
    crackle(out, t, 34, 0.28, 2500, 9000, 0.28, 'highpass'); // 쩌저적 얼어붙음
    mode(out, t, 70, 0.45, 0.25, 0.5);
    mode(out, t + 0.22, 2349, 0.1, 0.5); mode(out, t + 0.22, 3136, 0.07, 0.5); // 꽁! (맑은 얼음 소리)
    for (const e of [1.15, 1.25, 1.32]) tick(out, t + e, 2200 + e * 600, 3, 0.45, 0.012); // 쩍 · 쩍 · 쩍
    const s = t + 1.38; // 와장창
    burst(out, s, { type: 'highpass', f: 3000, q: 0.7, amp: 0.5, a: 0.002, d: 0.08 });
    crackle(out, s, 40, 0.5, 2500, 11000, 0.35, 'highpass');
    [2637, 3520, 4186, 5274].forEach((f, i) => mode(out, s + i * 0.03, f, 0.12, 0.35));
    mode(out, s, 55, 0.5, 0.2, 0.4);
    // 덜덜 (떨리는 낮은 소리)
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(150, s + 0.1);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 22; const lg = ctx.createGain(); lg.gain.value = 40; lfo.connect(lg).connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, s + 0.1); g.gain.exponentialRampToValueAtTime(0.06, s + 0.18); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.55);
    o.connect(g).connect(out); o.start(s + 0.1); o.stop(s + 0.58); lfo.start(s + 0.1); lfo.stop(s + 0.58);
  }
}

// ⚔️ 천뢰일섬(天雷一閃) 마무리 소리 (smashFinish.js SAM): 고요한 바람 → 슉·슉·슉 + 칭 → 모자 '스르륵' → 털썩
function playSamuraiFinish(out, t) {
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1; f.frequency.value = 500;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + 0.6); // 휘이 (고요)
  [0.5, 0.58, 0.66].forEach((e, i) => { burst(out, t + e, { type: 'bandpass', f: 2400 + i * 500, f2: 8000, q: 1.2, amp: 0.4, a: 0.003, d: 0.07, sweep: 0.07 }); mode(out, t + e + 0.01, 3520 + i * 400, 0.09, 0.3); });
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(700, t + 0.8); o.frequency.exponentialRampToValueAtTime(250, t + 1.25);
  const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.8); g2.gain.exponentialRampToValueAtTime(0.04, t + 0.9); g2.gain.exponentialRampToValueAtTime(0.0001, t + 1.28);
  o.connect(g2).connect(out); o.start(t + 0.8); o.stop(t + 1.3); // 스르륵
  mode(out, t + 1.0, 70, 0.5, 0.18, 0.4); burst(out, t + 1.0, { type: 'lowpass', f: 600, q: 0.6, amp: 0.3, a: 0.004, d: 0.06 }); // 털썩
}

// 💥 스매시가 탁구대에 꽂힘 (첫 바운드, 시안마다)
export function playSmashBounce(pos, when, look = 'fire') {
  if (!ctx) return;
  const t = at(when);
  const out = chain(t, pos, 0.9, true);
  mode(out, t, 62, 0.55, 0.12, 0.4); // 묵직한 '쿵'
  if (look === 'fire') { burst(out, t, { type: 'lowpass', f: 1400, q: 0.6, amp: 0.35, a: 0.002, d: 0.06 }); crackle(out, t + 0.02, 14, 0.4, 1500, 6000, 0.2); }
  if (look === 'samurai') { tick(out, t, 5200, 2, 0.4, 0.015, 'highpass'); tick(out, t + 0.06, 4200, 2, 0.3, 0.015, 'highpass'); mode(out, t + 0.02, 3136, 0.08, 0.4); } // 탁구대가 X자로 '슥삭'
  if (look === 'western') { // 총알 구멍 '빵!' + 도탄 '삐융'
    burst(out, t, { type: 'bandpass', f: 1800, q: 0.7, amp: 0.5, a: 0.002, d: 0.08 });
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2400, t + 0.02); o.frequency.exponentialRampToValueAtTime(950, t + 0.22);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.02); g2.gain.linearRampToValueAtTime(0.08, t + 0.04); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g2).connect(out); o.start(t + 0.02); o.stop(t + 0.26);
  }
  if (look === 'bakery') { // 계란 '철썩!' + 지글지글
    burst(out, t, { type: 'lowpass', f: 950, q: 0.7, amp: 0.46, a: 0.004, d: 0.11 });
    crackle(out, t + 0.02, 18, 0.38, 3000, 9500, 0.22, 'highpass');
  }
  if (look === 'fishing') { // 물보라 '첨벙!' + 물방울 톡톡
    burst(out, t, { type: 'bandpass', f: 1300, f2: 3200, q: 0.7, amp: 0.5, a: 0.004, d: 0.16, sweep: 0.12 });
    mode(out, t + 0.03, 987, 0.1, 0.14); mode(out, t + 0.07, 1318, 0.09, 0.14);
  }
  if (look === 'neon') { // 네온 신스 '삐융! 쿵!'
    mode(out, t, 52, 0.65, 0.22, 0.4);
    mode(out, t + 0.01, 1046.5, 0.14, 0.24); mode(out, t + 0.04, 1568, 0.1, 0.22);
  }
  if (look === 'meteor') { // ☄️ 운석 크레이터 '콰앙!' + 용암 파열
    mode(out, t, 44, 0.85, 0.28, 0.4);
    burst(out, t, { type: 'lowpass', f: 1300, q: 0.55, amp: 0.58, a: 0.002, d: 0.18 });
    crackle(out, t + 0.02, 20, 0.38, 1600, 6400, 0.26, 'bandpass');
  }
  if (look === 'triangle') { // △ 삼각 결계 각인 '치잉! 쿵!'
    mode(out, t, 50, 0.74, 0.24, 0.4);
    mode(out, t + 0.01, 880, 0.14, 0.3); mode(out, t + 0.03, 1318.5, 0.11, 0.28);
    crackle(out, t + 0.02, 16, 0.25, 2600, 8800, 0.22, 'highpass');
  }
  if (look === 'winter') { mode(out, t, 40, 0.6, 0.3, 0.3); crackle(out, t, 26, 0.3, 3000, 9000, 0.3, 'highpass'); mode(out, t + 0.02, 2794, 0.12, 0.4); } // 탁구대가 얼어붙음 '쩌적'
  if (look === 'bolt') { tick(out, t, 6000, 1, 0.6, 0.01, 'highpass'); crackle(out, t, 20, 0.15, 4000, 10000, 0.35, 'highpass'); }
  if (look === 'comic') { // '쾅!' + 띠요옹
    burst(out, t, { type: 'lowpass', f: 900, q: 0.7, amp: 0.45, a: 0.002, d: 0.08 });
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(180, t + 0.04); o.frequency.exponentialRampToValueAtTime(420, t + 0.3);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 14; const lg = ctx.createGain(); lg.gain.value = 40; lfo.connect(lg).connect(o.frequency);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(0.12, t + 0.05); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g2).connect(out); o.start(t + 0.04); o.stop(t + 0.42); lfo.start(t); lfo.stop(t + 0.42);
  }
}

// 헛스윙: 작은 휙
// 🪜 나무 계단 네 칸 '토독토독' (cutscene.md)
export function playStairs(q = 1) {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.35);
  for (let i = 0; i < 4; i++) { const w = t + 0.08 + i * 0.15 * q, f = i % 2 ? 205 : 182; mode(out, w, f, 0.075, 0.028); mode(out, w, f * 2.7, 0.02, 0.014); tick(out, w, 620 + (i % 2) * 90, 1.3, 0.07, 0.013); }
}
// 🚪 가게·집 문 (cutscene.md): open = 손잡이 '찰칵' + 나무 문 미는 소리 + (bell = 가게) 종 '딸랑' · 아니면 문이 닫히는 낮은 '툭'
export function playDoor(open, bell = false) {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.45);
  if (!open) { mode(out, t, 118, 0.12, 0.045); tick(out, t, 420, 1.2, 0.14, 0.02, 'bandpass'); return; }
  tick(out, t, 1700, 2.2, 0.16, 0.01); mode(out, t, 210, 0.05, 0.03);
  tick(out, t + 0.04, 520, 1.4, 0.05, 0.09); if (!bell) { mode(out, t + 0.05, 156, 0.03, 0.12); return; }
  for (const [d, a] of [[0.12, 1], [0.27, 0.7], [0.44, 0.4]]) for (const [f, k, l] of [[2349, 0.03, 0.2], [3729, 0.014, 0.12], [6100, 0.006, 0.06]]) mode(out, t + d, f * (d > 0.2 && d < 0.4 ? 1.122 : 1), k * a, l);
}
// 🚪 경기장 문 (cutscene.md 4-6장): shut = 다 닫히는 순간 묵직한 '쿵' · open = 걸쇠 '철컥' + 문이 밀리는 바람
export function playGate(open) {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.7);
  if (!open) { mode(out, t, 62, 0.34, 0.11, 0.5); mode(out, t, 131, 0.13, 0.06); tick(out, t, 300, 0.9, 0.3, 0.035, 'lowpass'); tick(out, t + 0.02, 1500, 2.5, 0.05, 0.02); return; }
  tick(out, t, 2100, 3, 0.16, 0.012); mode(out, t, 340, 0.05, 0.03); tick(out, t + 0.05, 900, 2, 0.1, 0.02); mode(out, t + 0.05, 96, 0.14, 0.09);
  tick(out, t + 0.08, 520, 0.7, 0.07, 0.16);
}
// 🎁 가구 상자 (cutscene.md 4-5장): '쿵' → 리본 '사락' → 뚜껑 '뽁!' (때 = giftBox.js 숫자)
export function playBox() {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.35), a = t + 0.17, b = t + 0.42;
  mode(out, a, 92, 0.2, 0.07, 0.6); tick(out, a, 360, 1.1, 0.16, 0.03); tick(out, t + 0.27, 3400, 1.2, 0.05, 0.05);
  mode(out, b, 520, 0.1, 0.035, -0.45); tick(out, b, 1500, 1.5, 0.08, 0.012); [1047, 1319, 1568].forEach((f, i) => mode(out, b + 0.07 + i * 0.055, f, 0.045, 0.16));
}
// 🔑 집을 산 순간 (cutscene.md 4-5장): glint 반짝 '띠링' · up 휘릭 · catch 열쇠 '찰랑' · lamp 창에 불 '톡'(i마다 음이 올라감) · home 짧은 축하
export function playKeyHome(kind, i = 0) {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.4);
  if (kind === 'glint') [1568, 2093, 2637].forEach((f, k) => mode(out, t + k * 0.06, f, 0.045, 0.2));
  else if (kind === 'up') { tick(out, t, 1500, 0.8, 0.05, 0.22); [784, 988, 1175, 1568].forEach((f, k) => mode(out, t + 0.05 + k * 0.07, f, 0.035, 0.12)); }
  else if (kind === 'catch') { mode(out, t, 330, 0.12, 0.06, 0.4); for (const [d, f] of [[0, 3520], [0.05, 4186], [0.11, 3136], [0.16, 3951]]) { mode(out, t + d, f, 0.04, 0.09); tick(out, t + d, f * 1.3, 6, 0.04, 0.015); } }
  else if (kind === 'lamp') { const f = [523, 587, 659, 784, 880][i % 5]; tick(out, t, 2200, 1.6, 0.08, 0.012); mode(out, t + 0.01, f, 0.13, 0.16); mode(out, t + 0.01, f * 2, 0.04, 0.12); }
  else [[0, 523], [0.09, 659], [0.18, 784], [0.3, 1047], [0.3, 784], [0.3, 659]].forEach(([d, f]) => { mode(out, t + d, f, 0.1, d < 0.3 ? 0.14 : 0.5); mode(out, t + d, f * 2, 0.03, d < 0.3 ? 0.1 : 0.35); });
}
// 🚗 09시 '지각이다!' (cutscene.md 4-4장): alarm = 자명종 '따르르릉' · skid = 타이어 '끼이익'
export function playLate(kind) {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.35);
  if (kind === 'alarm') { for (let i = 0; i < 15; i++) { const w = t + 0.02 + i * 0.045, a = 0.045 * (i < 12 ? 1 : 0.5), f = i % 2 ? 2210 : 1870; mode(out, w, f, a, 0.04); mode(out, w, f * 2.41, a * 0.35, 0.02); tick(out, w, 4200, 1.5, 0.03, 0.004); } return; }
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(), T = 0.72;
  o.type = 'sawtooth'; o2.type = 'triangle'; for (const [q, k] of [[o, 1], [o2, 1.52]]) { q.frequency.setValueAtTime(820 * k, t); q.frequency.linearRampToValueAtTime(1120 * k, t + 0.28); q.frequency.linearRampToValueAtTime(760 * k, t + T); lg.connect(q.frequency); }
  lfo.frequency.value = 31; lg.gain.value = 46; lfo.connect(lg); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 1.1; o.connect(bp); o2.connect(bp); bp.connect(g).connect(out);
  n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 2300; nf.Q.value = 0.9; n.connect(nf).connect(ng).connect(out);
  for (const [q, a] of [[g, 0.05], [ng, 0.075]]) { q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(a, t + 0.05); q.gain.setValueAtTime(a, t + 0.42); q.gain.linearRampToValueAtTime(0, t + T); }
  for (const q of [o, o2, lfo, n]) { q.start(t); q.stop(t + T + 0.05); }
}
export function playWhoosh(pos) {
  if (!ctx) return;
  const t = at();
  const out = chain(t, pos, 0.4);
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(500, t);
  f.frequency.exponentialRampToValueAtTime(1600, t + 0.12);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.12, t + 0.05);
  g.gain.linearRampToValueAtTime(0, t + 0.17);
  s.connect(f).connect(g).connect(out);
  s.start(t, 0, 0.2);
}

// 찬스볼 타이밍 신호: 나무 실로폰처럼 작고 둥근 '똑 똑 똑 띵' (high = 마지막 높은 음 = 칠 타이밍)
export function playCue(when, high = false) {
  if (!ctx) return;
  const t = at(when);
  const out = chain(t, null, 0.15);
  out.gain.value = 0.55;
  if (high) {
    mode(out, t, 1568, 0.07, 0.11);
    mode(out, t, 3136, 0.012, 0.04);
  } else {
    mode(out, t, 1047, 0.05, 0.045);
    mode(out, t, 2094, 0.008, 0.02);
  }
}

// UI: 작고 부드럽게
let lastHoverAt = 0;
export function playUI(kind = 'click') {
  if (!ctx) return;
  if (kind === 'hover') {
    const now = performance.now();
    if (now - lastHoverAt < 70) return;
    lastHoverAt = now;
  }
  const t = at();
  const out = chain(t, null, 0.2);
  out.gain.value = kind === 'hover' ? 0.16 : 0.5;
  if (kind === 'hover') {
    tick(out, t, 1950, 2.4, 0.24, 0.011, 'bandpass');
    mode(out, t, 1180, 0.025, 0.016);
  } else if (kind === 'click') {
    mode(out, t, 880, 0.08, 0.02);
  } else if (kind === 'point') {
    mode(out, t, 660, 0.06, 0.12);
    mode(out, t + 0.09, 990, 0.05, 0.16);
  } else if (kind === 'lose') {
    mode(out, t, 520, 0.05, 0.12);
    mode(out, t + 0.1, 390, 0.045, 0.16);
  } else if (kind === 'turn') {
    // 2v2 '내 차례!': 짧고 맑은 두 음
    mode(out, t, 1175, 0.045, 0.1);
    mode(out, t + 0.07, 1568, 0.04, 0.14);
  } else if (kind === 'coin') {
    // 코인 획득: 작고 맑은 '띠링'
    mode(out, t, 1319, 0.035, 0.08);
    mode(out, t + 0.06, 1976, 0.03, 0.18);
  } else if (kind === 'qm') {
    // ⚡ 빠른 매치 새 모집: 작은 '톡-토독' (사용자 12/8)
    mode(out, t, 988, 0.035, 0.07);
    mode(out, t + 0.13, 1319, 0.03, 0.05);
    mode(out, t + 0.19, 1175, 0.03, 0.07);
  } else if (kind === 'card') {
    // 뽑기 카드 (일반): 작은 '톡'
    mode(out, t, 988, 0.03, 0.06);
  } else if (kind === 'rare') {
    // 고급: 맑게 올라가는 세 음
    [1047, 1319, 1568].forEach((f, i) => mode(out, t + i * 0.06, f, 0.04, 0.14));
  } else if (kind === 'legend') {
    // 전설: 반짝이는 아르페지오
    [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => mode(out, t + i * 0.07, f, 0.05, 0.3));
  } else if (kind === 'heart') {
    // 경기 전 심장 소리: 낮은 '쿵-쿵' (노트북 스피커에서도 들리게 조금 높은 음도 섞음)
    for (const [d, k] of [[0, 1], [0.17, 0.6]]) {
      mode(out, t + d, 62, 0.5 * k, 0.07);
      mode(out, t + d, 124, 0.16 * k, 0.04);
      tick(out, t + d, 260, 0.8, 0.12 * k, 0.012, 'lowpass');
    }
  } else if (kind === 'count') {
    // 3·2·1: 또렷한 '삑'
    mode(out, t, 784, 0.09, 0.1);
    mode(out, t, 1568, 0.025, 0.06);
  } else if (kind === 'smash') {
    // '스매시!': 빠르게 올라가는 밝은 음 + 쾅
    [784, 1175, 1568, 2349].forEach((f, i) => mode(out, t + i * 0.035, f, 0.07, 0.22));
    burst(out, t, { type: 'lowpass', f: 900, q: 0.7, amp: 0.35, a: 0.002, d: 0.12 });
  } else if (kind === 'clunk') {
    // 🥤 자판기 캔이 떨어짐: 낮은 '덜컹' + 깡통 울림
    mode(out, t, 140, 0.35, 0.06, 0.3);
    tick(out, t, 420, 1.2, 0.5, 0.03, 'lowpass');
    mode(out, t + 0.012, 1870, 0.05, 0.09);
    mode(out, t + 0.012, 2630, 0.03, 0.07);
    mode(out, t + 0.11, 120, 0.15, 0.05);
    tick(out, t + 0.11, 380, 1.2, 0.22, 0.02, 'lowpass');
  } else if (kind === 'plop') {
    // ⛲ 분수에 탁구공 '퐁당': 아래로 미끄러지는 물방울 음 + 물 튀는 소리
    mode(out, t, 520, 0.22, 0.09, -0.45);
    mode(out, t + 0.03, 980, 0.06, 0.05, -0.3);
    tick(out, t, 1600, 0.8, 0.18, 0.06, 'bandpass');
    tick(out, t + 0.08, 3200, 1.2, 0.06, 0.05, 'bandpass');
  } else if (kind === 'shutter') {
    // 📸 사진 '찰칵': 셔터 막이 열리고 닫히는 짧은 두 번의 딸깍 (docs/dev/xmas.md 7단계)
    tick(out, t, 3200, 1.1, 0.45, 0.018, 'bandpass');
    tick(out, t, 900, 0.9, 0.25, 0.02, 'lowpass');
    tick(out, t + 0.085, 2400, 1.1, 0.4, 0.022, 'bandpass');
    tick(out, t + 0.085, 700, 0.9, 0.22, 0.025, 'lowpass');
  } else if (kind === 'stamp') {
    // 🎂 도장판 '쾅!': 나무 도장이 종이를 찍는 낮은 '탁' + 종이 소리, 조금 뒤 작은 '띠링' (docs/dev/anniversary.md 3단계)
    mode(out, t, 110, 0.45, 0.08, 0.8);
    tick(out, t, 520, 0.9, 0.55, 0.035, 'lowpass');
    tick(out, t, 2600, 0.7, 0.18, 0.03, 'bandpass');
    mode(out, t + 0.28, 1319, 0.035, 0.1);
    mode(out, t + 0.34, 1976, 0.03, 0.2);
  } else if (kind === 'win') {
    [660, 830, 990, 1320].forEach((f, i) => mode(out, t + i * 0.1, f, 0.06, 0.18));
  } else if (kind === 'enter') {
    // 입장 버튼 클릭: 경쾌한 탁구공 톡 + 밝게 올라가는 3화음
    tick(out, t, 1400, 1.0, 0.22, 0.014, 'bandpass');
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => mode(out, t + i * 0.045, f, 0.055, 0.2));
  }
}

// 🕰️ 시계탑 종 한 번 '데엥~' (plaza.md 10장): 낮은 울림 + 종 배음(길게 사라짐). vol = 거리에 따른 크기 0~1
export function playBell(vol = 1) {
  if (!ctx) return;
  const t = at();
  const out = chain(t, null, 0.9);
  out.gain.value = 0.55 * vol;
  const f = 294; // 레(D4) — 노트북 스피커에서도 들리게 너무 낮지 않게
  [[0.5, 0.1, 1.6], [1, 0.16, 1.2], [1.19, 0.07, 0.8], [1.5, 0.05, 0.6], [2, 0.06, 0.5], [2.52, 0.03, 0.35], [3.01, 0.02, 0.25]]
    .forEach(([r, a, d]) => mode(out, t, f * r, a, d));
  tick(out, t, 2200, 1.5, 0.12, 0.015); // 치는 순간 '딩'
}

// 🚢 뱃고동 '뿌웅~ 뿡' (🐋 대어잡이 배 출항·귀항, bigfish.md 8-7 — 사용자 B안 12/7). 낮은 두 음(라·미)을 톱니파 + 저역 필터로 부드럽게, 두 번
//  → 12/7 사용자가 준 진짜 배 경적 녹음(src/sounds/ship-horn.mp3, 약 5.9초)으로 바꿈 — 아직 못 받았으면 아래 합성 뱃고동
export function playHorn(vol = 1) {
  if (!ctx) return;
  const t = at(), out = ctx.createGain();
  const buf = meowBuf.horn;
  if (buf instanceof AudioBuffer) {
    out.gain.value = 0.45 * vol; out.connect(master);
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(out); s.start(t);
    return;
  }
  if (!buf) loadMeows();
  out.gain.value = 0.5 * vol; out.connect(master);
  for (const [dt, hold] of [[0, 1.3], [1.75, 0.45]]) {
    for (const [f, a] of [[110, 0.13], [164.8, 0.09], [220, 0.035]]) {
      synthNote(out, t + dt, f, { type: 'sawtooth', amp: a, hold, rel: 0.45, lp: 520 });
      synthNote(out, t + dt, f * 1.004, { type: 'sawtooth', amp: a * 0.6, hold, rel: 0.45, lp: 520 }); // 살짝 어긋난 음 = 웅웅 떨림
    }
  }
}

// 🚂 얼음 위 기차놀이에 붙을 때 짧은 기적 '뿌뿌~' (village.md 23장) — 합성음
export function playTrain(vol = 1) {
  if (!ctx) return;
  const t = at(), out = ctx.createGain(); out.gain.value = 0.5 * vol; out.connect(master);
  for (const [dt, hold] of [[0, 0.12], [0.24, 0.38]]) for (const [f, a] of [[466, 0.06], [587, 0.05], [698, 0.045]]) synthNote(out, t + dt, f, { type: 'triangle', amp: a, hold, rel: 0.2, lp: 2200 });
}

// 🚗 마을 운전 (village.md 26장) — 합성음. createEngine() = 계속 나는 엔진 소리 { set(빠르기 0~1, 밟는 정도 0~1), stop() }
export function createEngine(vol = 1) {
  if (!ctx) return { set() {}, boost() {}, stop() {} };
  const t = at(), out = ctx.createGain(), lp = ctx.createBiquadFilter(), g2 = ctx.createGain(), wind = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
  const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'triangle'; o2.type = 'sawtooth'; g2.gain.value = 0.22;
  out.gain.setValueAtTime(0, t); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.8;
  o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(out).connect(master);
  wind.buffer = noiseBuf; wind.loop = true; wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = 0.5; wg.gain.value = 0; wind.connect(wf).connect(wg).connect(master); // 눈길에 구르는 바퀴 소리
  for (const n of [o1, o2, wind]) n.start(t);
  let off = false, jet = null;
  return {
    boost(v) { // 🔥 부스터를 켠 동안 '쏴아'
      if (off || (!v && !jet)) return;
      if (!jet) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); jet = { s, g }; }
      jet.g.gain.setTargetAtTime(v ? 0.075 * vol : 0, ctx.currentTime, v ? 0.05 : 0.09);
    },
    set(k, load = 0) {
      if (off) return; const n = ctx.currentTime, gear = k < 0.02 ? 0 : 0.35 + 0.65 * ((k * 2.6) % 1), f = 46 + 26 * k + 34 * gear * Math.min(1, k * 4); // 세 번쯤 '부웅' 하고 올라감
      o1.frequency.setTargetAtTime(f, n, 0.09); o2.frequency.setTargetAtTime(f * 1.005, n, 0.09); lp.frequency.setTargetAtTime(220 + 380 * k + 260 * load, n, 0.1);
      out.gain.setTargetAtTime((0.05 + 0.05 * k + 0.05 * load) * vol, n, 0.12); wg.gain.setTargetAtTime(0.028 * k * vol, n, 0.15);
    },
    stop() { if (off) return; off = true; const n = ctx.currentTime; out.gain.setTargetAtTime(0, n, 0.1); wg.gain.setTargetAtTime(0, n, 0.1); jet?.g.gain.setTargetAtTime(0, n, 0.08); for (const q of [o1, o2, wind, jet?.s]) q?.stop(n + 0.7); },
  };
}
export function playBoost(fizz = false) { // 🔥 부스터 켜는 순간 '푸확' · 찌그러진 차는 '푸슉'
  if (!ctx) return;
  const t = at(), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), L = fizz ? 0.22 : 0.4; s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(fizz ? 1800 : 260, t); f.frequency.exponentialRampToValueAtTime(fizz ? 500 : 1300, t + L * 0.5);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fizz ? 0.12 : 0.2, t + 0.03); g.gain.setTargetAtTime(0, t + L * 0.4, L / 4); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + L * 2);
}
export function playCarJump(vol = 1) { // 🛹 10강 점프: 가스로 '푸쉭' 떠올라 '휘익' 돎
  if (!ctx) return;
  const t = at(), out = ctx.createGain(); out.gain.value = vol; out.connect(master);
  for (const [when, L, f0, f1, q, a] of [[0.08, 0.3, 2600, 700, 0.7, 0.2], [0.32, 0.55, 420, 1500, 1.6, 0.13], [0.36, 0.4, 3200, 2200, 0.8, 0.05]]) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), T = t + when; s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, T); f.frequency.exponentialRampToValueAtTime(f1, T + L); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(a, T + L * 0.2); g.gain.setTargetAtTime(0, T + L * 0.5, L / 5); s.connect(f).connect(g).connect(out); s.start(T); s.stop(T + L * 2);
  }
}
export function playCarMorph(open = true) { // 🪽 13강 변신: '철컥' + 맑게 올라가는 소리 · 접을 때는 낮은 '착'
  if (!ctx) return;
  const t = at(), out = ctx.createGain(); out.gain.value = 0.8; out.connect(master);
  mode(out, t + 0.02, open ? 320 : 240, 0.13, 0.05, 0.7); if (!open) return;
  mode(out, t + 0.3, 210, 0.2, 0.08, 0.6); mode(out, t + 0.31, 940, 0.05, 0.05);
  [[587, 0.05], [880, 0.13], [1175, 0.21], [1760, 0.31]].forEach(([f, d]) => synthNote(out, t + d, f, { type: 'triangle', amp: 0.045, hold: 0.05, rel: 0.45 }));
}
export function playCarHorn(vol = 1) { // 빵빵
  if (!ctx) return;
  const t = at(), out = ctx.createGain(); out.gain.value = 0.5 * vol; out.connect(master);
  for (const dt of [0, 0.2]) for (const [f, a] of [[392, 0.07], [494, 0.06]]) synthNote(out, t + dt, f, { type: 'square', amp: a, hold: 0.11, rel: 0.09, lp: 1700 });
}
export function playWhistle(vol = 1) { // 🦺 호루라기 '삑' (짧고 부드럽게: 구슬 떨림 + 바람 소리 조금)
  if (!ctx) return;
  const t = at(), out = ctx.createGain(), trill = ctx.createOscillator(), dep = ctx.createGain(); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.055 * vol, t + 0.02); out.gain.setValueAtTime(0.055 * vol, t + 0.2); out.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); out.connect(master);
  trill.frequency.value = 34; dep.gain.value = 110; trill.connect(dep); trill.start(t); trill.stop(t + 0.36);
  for (const [f, a] of [[2350, 1], [2790, 0.45]]) { const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = a; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.linearRampToValueAtTime(f, t + 0.04); dep.connect(o.frequency); o.connect(g).connect(out); o.start(t); o.stop(t + 0.36); }
}
export function playCarBump(k = 1) { // 연석·눈 둔덕에 툭
  if (!ctx) return;
  const t = at(), out = chain(t, null, 0.3); out.gain.value = 0.5 * Math.min(1, k); mode(out, t, 78, 0.34, 0.07, 0.6); mode(out, t, 190, 0.08, 0.03);
}

// 🔀 랜덤 매칭 카운트다운 (modes.md 6장, 12/2 사용자 요청 — 레이싱 게임 시작 신호 느낌, 녹음 없이 합성)
// 사용자가 준 참고 소리를 재 본 숫자: '삐' 3번은 1초 간격, 미(E5 ≈ 660Hz) + 아래 옥타브·배음 + 낮은 '둥', 0.25초 그대로 → 0.6초에 걸쳐 사라짐.
// 마지막 'GO'는 한 옥타브 위 바닥음 + 시(B5 ≈ 990Hz)가 더해져 밝고, 0.4초 그대로 → 1초에 걸쳐 사라짐.
// kind: found '매칭 성공!' 알림(띵-띠링) | beep 3·2·1 | go 출발
function synthNote(dest, when, f, { type = 'sine', amp = 0.1, hold = 0.2, rel = 0.5, lp = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, when);
  let last = o;
  if (lp) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; b.Q.value = 0.7; o.connect(b); last = b; }
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(amp, when + 0.006);
  g.gain.setValueAtTime(amp, when + hold);
  g.gain.setTargetAtTime(0, when + hold, rel / 3);
  last.connect(g).connect(dest); o.start(when); o.stop(when + hold + rel * 2 + 0.05);
}
// ⏰ 지각 대리 집의 자명종: '따르르릉' 2.4초 (종 두 개를 1초에 22번 번갈아 침) — npc/resident.js
export function playAlarmClock(vol = 1) {
  if (!ctx) return;
  const t = at(), out = chain(t, null, 2.8); out.gain.value = 0.34 * vol;
  for (let i = 0; i < 53; i++) { const q = t + i / 22, f = i % 2 ? 2350 : 2080; mode(out, q, f, 0.09, 0.05); mode(out, q, f * 1.51, 0.035, 0.03); }
}
export function playCountdown(kind = 'beep', when = null) {
  if (!ctx) return null;
  const t = at(when == null ? null : when);
  const out = chain(t, null, 0.5);
  out.gain.value = 0.55;
  const E5 = 659.25;
  if (kind === 'found') {
    [[E5, 0], [E5 * 1.5, 0.09], [E5 * 2, 0.18]].forEach(([f, d]) => synthNote(out, t + d, f, { type: 'triangle', amp: 0.09, hold: 0.05, rel: 0.35 }));
  } else if (kind === 'go') {
    synthNote(out, t, E5, { type: 'sawtooth', amp: 0.05, hold: 0.4, rel: 1.0, lp: 2400 });
    synthNote(out, t, E5 * 1.5, { type: 'sawtooth', amp: 0.03, hold: 0.4, rel: 0.9, lp: 2600 }); // 시(B5) — 밝은 'GO'
    synthNote(out, t, E5 / 4, { type: 'triangle', amp: 0.14, hold: 0.4, rel: 1.0 }); // 바닥음 (E3)
    synthNote(out, t, E5 * 3, { type: 'sine', amp: 0.02, hold: 0.3, rel: 0.6 });
    tick(out, t, 5200, 0.8, 0.05, 0.06); // 앞머리 '칙'
  } else {
    synthNote(out, t, E5, { type: 'square', amp: 0.045, hold: 0.22, rel: 0.6, lp: 2000 });
    synthNote(out, t, E5 / 2, { type: 'sine', amp: 0.05, hold: 0.22, rel: 0.5 });
    synthNote(out, t, E5 / 4, { type: 'triangle', amp: 0.1, hold: 0.18, rel: 0.4 }); // 낮은 '둥' (노트북 스피커에서도 들리게 E3)
  }
  return out; // 랜덤 매칭이 깨지면 미리 예약한 소리를 끄려고 (ui/randomMatch.js)
}

// ── 뽑기 연출 소리 (src/gachaShop.js 가챠샵 · gachaShow.js 예전 화면) ──
// 길게 차오르는 음 (부드럽게 시작해서 사라짐)
function swell(dest, when, f, dur, { type = 'sine', amp = 0.1, a = 0.01, f2 = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, when);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + dur);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(amp, when + a);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  o.connect(g).connect(dest); o.start(when); o.stop(when + dur + 0.05);
}
// 걸러 낸 노이즈 (휘이익·쉬익)
function hiss(dest, when, dur, { f = 2000, f2 = null, q = 1, amp = 0.2, a = 0.005, type = 'bandpass' } = {}) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const bf = ctx.createBiquadFilter(); bf.type = type; bf.Q.value = q; bf.frequency.setValueAtTime(f, when);
  if (f2) bf.frequency.exponentialRampToValueAtTime(f2, when + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(amp, when + a); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  s.connect(bf).connect(g).connect(dest); s.start(when, Math.random() * 0.5); s.stop(when + dur + 0.05);
}
// kind: tap 두드림 | pop 공이 깨짐 | ting 고급 공 | upRare 보라로 바뀜 | upLegend 금빛으로 바뀜 | riser 날아옴
//       shine 전설 섬광 | choir 전설 화음 | launch 폭죽 올라감 | firework 폭죽 터짐
//       upMyth 진홍으로 바뀜(12/25 사용자 '금색보다 더 묵직하게': 땅울림이 차오르다 0.55초에 쿵 + 낮은 단조 화음 + 큰 징의 여운)
//       가챠샵: coin 동전 | tick 손잡이 톱니 | rattle 캡슐 달그락 | knock 툭 · knock2 작게 툭 | capCrack 틈이 벌어짐 | twist 비틀기 | capPop 뿅 | dark 기계 등이 꺼짐
export function playGacha(kind) {
  if (!ctx) return;
  const t = at();
  const out = chain(t, null, 0.7);
  if (kind === 'tap') { hiss(out, t, 0.05, { f: 3200, q: 2, amp: 0.25 }); swell(out, t, 1800, 0.05, { amp: 0.05 }); }
  else if (kind === 'pop') { hiss(out, t, 0.12, { f: 1800, f2: 500, q: 0.8, amp: 0.4 }); swell(out, t, 660, 0.12, { type: 'triangle', amp: 0.12, f2: 1320 }); }
  else if (kind === 'ting') { swell(out, t, 1568, 0.5, { amp: 0.08 }); swell(out, t + 0.06, 2349, 0.6, { amp: 0.06 }); }
  else if (kind === 'upRare') { [1047, 1319, 1568, 2093].forEach((f, i) => swell(out, t + i * 0.05, f, 0.5, { amp: 0.07 })); hiss(out, t, 0.4, { f: 4000, f2: 9000, q: 3, amp: 0.05 }); }
  else if (kind === 'upLegend') {
    hiss(out, t, 1.1, { f: 300, f2: 5000, q: 1.4, amp: 0.16, a: 0.9 });
    swell(out, t, 110, 1.4, { type: 'triangle', amp: 0.12, a: 0.6 });
    [784, 988, 1175, 1568].forEach((f, i) => swell(out, t + 0.75 + i * 0.07, f, 0.7, { amp: 0.07 }));
  }
  else if (kind === 'upMyth') {
    const b = t + 0.55, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8; // 화음은 어둡게 시작해 쿵 할 때만 살짝 열림
    lp.frequency.setValueAtTime(140, t); lp.frequency.exponentialRampToValueAtTime(520, b); lp.frequency.exponentialRampToValueAtTime(1900, b + 0.1); lp.frequency.exponentialRampToValueAtTime(180, b + 2.2); lp.connect(out);
    hiss(out, t, 0.6, { type: 'lowpass', f: 90, f2: 420, q: 1, amp: 0.4, a: 0.5 }); // 땅울림이 차오름
    swell(lp, t, 55, 0.62, { type: 'sawtooth', amp: 0.2, a: 0.5, f2: 73.4 });
    swell(out, b, 150, 0.5, { amp: 0.4, a: 0.004, f2: 48 }); swell(out, b, 74, 1.7, { amp: 0.26, a: 0.006, f2: 36 }); // 쿵
    hiss(out, b, 0.4, { type: 'lowpass', f: 700, f2: 90, q: 0.8, amp: 0.55, a: 0.003 }); swell(out, b + 0.26, 98, 0.8, { amp: 0.24, a: 0.005, f2: 44 }); // 뒤따르는 작은 쿵
    for (const f of [73.4, 146.8, 174.6, 220, 293.7]) for (const d of [-0.005, 0.005]) swell(lp, b, f * (1 + d), 2.4, { type: 'sawtooth', amp: 0.085, a: 0.03 }); // 낮은 단조 화음
    [[1, 0.1], [1.48, 0.09], [2.09, 0.09], [2.76, 0.07], [4.1, 0.035]].forEach(([r, amp]) => swell(out, b, 98 * r, 3, { amp, a: 0.01 })); // 큰 징
  }
  else if (kind === 'coin') { swell(out, t, 3100, 0.25, { amp: 0.04, a: 0.002 }); swell(out, t + 0.05, 4300, 0.3, { amp: 0.03, a: 0.002 }); hiss(out, t + 0.22, 0.05, { f: 2400, q: 3, amp: 0.25, a: 0.001 }); hiss(out, t + 0.3, 0.08, { f: 900, q: 2, amp: 0.35, a: 0.001 }); }
  else if (kind === 'tick') { hiss(out, t, 0.035, { f: 1500 + Math.random() * 400, q: 2.5, amp: 0.45, a: 0.001 }); hiss(out, t, 0.05, { f: 420, q: 1.5, amp: 0.45, a: 0.001 }); }
  else if (kind === 'rattle') { for (let i = 0; i < 3; i++) hiss(out, t + Math.random() * 0.1, 0.04, { f: 1100 + Math.random() * 1400, q: 4, amp: 0.12, a: 0.001 }); }
  else if (kind === 'knock' || kind === 'knock2') { const v = kind === 'knock' ? 1 : 0.5; hiss(out, t, 0.06, { f: 760, q: 3, amp: 0.65 * v, a: 0.001 }); swell(out, t, 340, 0.07, { type: 'triangle', amp: 0.14 * v, a: 0.002, f2: 230 }); }
  else if (kind === 'capCrack') { hiss(out, t, 0.05, { f: 2600, q: 1.2, amp: 0.5, a: 0.001 }); hiss(out, t + 0.02, 0.07, { f: 1200, q: 2, amp: 0.35, a: 0.001 }); }
  else if (kind === 'twist') { for (let i = 0; i < 5; i++) hiss(out, t + i * 0.035, 0.03, { f: 1900 + i * 160, q: 5, amp: 0.2, a: 0.001 }); }
  else if (kind === 'capPop') { swell(out, t, 420, 0.1, { amp: 0.28, a: 0.002, f2: 900 }); hiss(out, t, 0.09, { f: 1500, q: 0.8, amp: 0.45, a: 0.001 }); }
  else if (kind === 'dark') { hiss(out, t, 0.16, { f: 180, q: 1, amp: 0.8, a: 0.002 }); swell(out, t, 82, 0.4, { type: 'triangle', amp: 0.28, a: 0.004, f2: 55 }); }
  else if (kind === 'riser') hiss(out, t, 0.9, { f: 400, f2: 6000, q: 2, amp: 0.12, a: 0.8 });
  else if (kind === 'shine') { hiss(out, t, 0.25, { f: 6000, q: 0.7, amp: 0.15 }); swell(out, t, 2093, 1.2, { amp: 0.06 }); }
  else if (kind === 'choir') {
    // 따뜻한 화음(합창 느낌, 살짝 어긋난 두 음씩) + 맑은 종소리
    for (const f of [261.6, 329.6, 392, 523.3, 659.3]) for (const dt of [-0.006, 0.006]) swell(out, t, f * (1 + dt), 3.2, { type: 'triangle', amp: 0.035, a: 0.5 });
    [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => swell(out, t + 0.1 + i * 0.09, f, 1.4, { amp: 0.05 }));
  }
  else if (kind === 'launch') hiss(out, t, 0.35, { f: 800, f2: 3000, q: 4, amp: 0.05 });
  else if (kind === 'firework') { hiss(out, t, 0.6, { f: 900, f2: 200, q: 0.5, amp: 0.25 }); hiss(out, t + 0.05, 0.5, { f: 5000, q: 1, amp: 0.05 }); }
}

// 관중 소리 (관전 4단계). kind: clap(박수) | fire(함성) | go(화이팅) | roar(점수 났을 때 다 같이)
// vol: 0~1 (랠리 중에는 main.js가 아주 작게 — 찬스볼 신호음·타구음을 가리지 않게). n: 관중 수(roar 크기)
// clap: false면 roar에서 박수를 뺀다 (경기 전 연출의 '스매시!' 함성)
export function playCrowd(kind, vol = 1, pos = null, n = 1, clap = true) {
  if (!ctx || vol <= 0) return;
  const t = at();
  const out = chain(t, pos, 0.9);
  out.gain.value *= vol;
  const claps = (start, count, gap, amp) => {
    for (let i = 0; i < count; i++) {
      const w = start + i * gap + Math.random() * gap * 0.35;
      burst(out, w, { type: 'bandpass', f: 1100 + Math.random() * 900, q: 1.1, amp: amp * (0.7 + Math.random() * 0.3), a: 0.001, d: 0.011 });
      burst(out, w, { type: 'lowpass', f: 600, q: 0.7, amp: amp * 0.35, a: 0.001, d: 0.02 });
    }
  };
  // '와아': 톱니파 + 모음처럼 들리는 필터 몇 개, 음높이는 사람마다 조금씩
  const voice = (start, dur, f0, amp) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.9, start);
    o.frequency.linearRampToValueAtTime(f0 * 1.12, start + dur * 0.35);
    o.frequency.linearRampToValueAtTime(f0 * 0.95, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(amp, start + dur * 0.25);
    g.gain.setValueAtTime(amp, start + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, start + dur);
    const mix = ctx.createGain();
    for (const [f, qq, k] of [[700, 5, 1], [1150, 6, 0.55], [2500, 7, 0.2]]) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = qq; bp.frequency.value = f;
      const kg = ctx.createGain(); kg.gain.value = k;
      g.connect(bp).connect(kg).connect(mix);
    }
    o.connect(g); mix.connect(out);
    o.start(start); o.stop(start + dur + 0.05);
  };
  const hiss = (start, dur, amp) => burst(out, start, { type: 'bandpass', f: 700, f2: 1400, q: 0.5, amp, a: dur * 0.3, d: dur * 0.35, sweep: dur * 0.5 });
  if (kind === 'clap') claps(t, 7, 0.16, 0.32);
  else if (kind === 'fire') { voice(t, 0.75, 200 + Math.random() * 60, 0.09); voice(t + 0.03, 0.7, 290 + Math.random() * 60, 0.06); hiss(t, 0.7, 0.12); }
  else if (kind === 'go') { voice(t, 0.22, 260 + Math.random() * 50, 0.08); voice(t + 0.28, 0.4, 300 + Math.random() * 50, 0.09); claps(t + 0.75, 3, 0.18, 0.25); }
  else if (kind === 'roar') {
    const k = Math.min(1, 0.35 + n * 0.06);
    for (let i = 0; i < Math.min(5, 1 + n); i++) voice(t + Math.random() * 0.12, 0.9 + Math.random() * 0.4, 180 + Math.random() * 160, 0.05 * k);
    hiss(t, 1.1, 0.16 * k);
    if (clap) claps(t + 0.35, 6 + Math.min(10, n * 2), 0.07, 0.22 * k);
  }
}

// 😎 감정표현 고급 효과음 (docs/dev/emotes.md, 녹음 없이 합성). 동작 시간에 맞춰 emotes.js의 sfx 표가 부름
// siu 17번 외침 녹음 · huff 헬스 '흡!' · beat 좌우 춤 리듬(3초) · clap 박수 한 번 · twirl 탁구채 휙휙(2.5초) · janggu 어깨춤 장구 장단(3초)
// snore 코 고는 소리 한 번 · whirl 한 바퀴 휘익 · tada '짠!' · thud 땅 치기 '쿵'
export function playEmoteSfx(kind) {
  if (!ctx) return;
  if (kind === 'launch' || kind === 'firework') return playGacha(kind); // 전설: 뽑기 폭죽 소리 그대로
  if (kind === 'roar') return playCrowd('roar', 0.8, null, 8);
  if (kind === 'crowdClap') return playCrowd('clap', 0.9);
  if (kind === 'disco') return playGenreBars('rock', 3); // 22 디스코 킹: 낚시 록 자리 비트 (사용자 12/3)
  const t = at();
  const out = chain(t, null, 0.35);
  out.gain.value = 0.6;
  if (kind === 'huff') {
    hiss(out, t, 0.16, { f: 1400, f2: 700, q: 0.9, amp: 0.3, a: 0.01 }); // 숨 '흡'
    swell(out, t, 170, 0.14, { type: 'triangle', amp: 0.12, f2: 130 }); // 힘주는 낮은 소리
    tick(out, t, 300, 0.8, 0.15, 0.02, 'lowpass');
  } else if (kind === 'beat') {
    // 0.5초마다 '쿵-칙' (몸이 좌우로 기우는 박자) + 통통 튀는 베이스
    for (let i = 0; i < 6; i++) {
      const w = t + i * 0.5;
      mode(out, w, 70, 0.4, 0.06, 0.8); // 쿵
      tick(out, w + 0.25, 6000, 0.9, 0.06, 0.025); // 칙
      synthNote(out, w, [196, 196, 247, 220, 196, 294][i], { type: 'square', amp: 0.025, hold: 0.12, rel: 0.12, lp: 1200 });
    }
  } else if (kind === 'clap') {
    burst(out, t, { type: 'bandpass', f: 1300, q: 1.1, amp: 0.45, a: 0.001, d: 0.012 });
    burst(out, t, { type: 'lowpass', f: 700, q: 0.7, amp: 0.18, a: 0.001, d: 0.02 });
  } else if (kind === 'twirl') {
    // 휙휙: 한 바퀴마다 바람 소리 (점점 느려짐)
    for (let i = 0, w = t; i < 7; i++) { hiss(out, w, 0.2, { f: 700, f2: 1900, q: 1.3, amp: 0.12, a: 0.08 }); w += 0.36 + i * 0.03; }
  } else if (kind === 'janggu') {
    // 세마치 느낌 한 마디(0.75초) × 4: '덩'(낮은 북 + 채 소리) · '기덕'(높은 쪽 두 번) · '쿵'
    const deong = (w) => { mode(out, w, 95, 0.45, 0.09, 0.4); tick(out, w, 2600, 1.4, 0.18, 0.02); };
    const gi = (w, a = 0.16) => { tick(out, w, 2400, 1.6, a, 0.018); mode(out, w, 420, 0.05, 0.03); };
    const kung = (w) => mode(out, w, 90, 0.35, 0.08, 0.4);
    for (let i = 0; i < 4; i++) { const w = t + i * 0.75; deong(w); gi(w + 0.375); gi(w + 0.44, 0.12); kung(w + 0.5625); }
  } else if (kind === 'snore') {
    // 드르렁(들숨, 떨리는 낮은 소리) → 휘유(날숨)
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 3;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    const trem = ctx.createGain(); trem.gain.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 32; const lg = ctx.createGain(); lg.gain.value = 0.4; lfo.connect(lg).connect(trem.gain);
    s.connect(lp).connect(trem).connect(g).connect(out); s.start(t); s.stop(t + 0.75); lfo.start(t); lfo.stop(t + 0.75);
    swell(out, t + 0.75, 520, 0.4, { amp: 0.035, a: 0.15, f2: 380 }); // 휘유
    hiss(out, t + 0.75, 0.4, { f: 900, q: 0.8, amp: 0.05, a: 0.12 });
  } else if (kind === 'whirl') {
    hiss(out, t, 0.75, { f: 400, f2: 2200, q: 1.2, amp: 0.16, a: 0.3 });
  } else if (kind === 'tada') {
    // 짠!: 밝은 화음 + 반짝
    for (const f of [523.3, 659.3, 784, 1047]) synthNote(out, t, f, { type: 'triangle', amp: 0.06, hold: 0.35, rel: 0.6 });
    synthNote(out, t, 261.6, { type: 'sine', amp: 0.1, hold: 0.3, rel: 0.5 });
    [1568, 2093, 2637].forEach((f, i) => mode(out, t + 0.05 + i * 0.05, f, 0.03, 0.2));
    tick(out, t, 5000, 0.8, 0.06, 0.04);
  } else if (kind === 'siu') {
    // 'SIUUUU' 외침: 사용자가 준 녹음을 작게 (사용자 12/3)
    const buf = meowBuf.siu;
    if (!(buf instanceof AudioBuffer)) { if (!buf) loadMeows(); return; }
    out.gain.value = 0.3;
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(out); src.start(t);
  } else if (kind === 'fanfare') {
    // 빠밤빠 빠밤~: 금관 느낌(걸러 낸 톱니파) 셋잇단 + 긴 화음
    const brass = (w, f, hold, amp = 0.05) => { synthNote(out, w, f, { type: 'sawtooth', amp, hold, rel: 0.25, lp: 2600 }); synthNote(out, w, f / 2, { type: 'triangle', amp: amp * 0.8, hold, rel: 0.25 }); };
    [[0, 392], [0.11, 392], [0.22, 392], [0.36, 523.3]].forEach(([d, f]) => brass(t + d, f, 0.07));
    [[0.6, 523.3], [0.6, 659.3], [0.6, 784]].forEach(([d, f]) => brass(t + d, f, 0.9, 0.04));
    [1568, 2093, 2637].forEach((f, i) => mode(out, t + 0.62 + i * 0.06, f, 0.025, 0.3));
  } else if (kind === 'shh') {
    // 쉬잇~ (입 앞에 손가락)
    hiss(out, t, 1.0, { f: 3800, q: 1.6, amp: 0.22, a: 0.12 });
    hiss(out, t, 1.0, { f: 6500, q: 1.0, amp: 0.08, a: 0.15 });
  } else if (kind === 'charge') {
    // 우우웅: 낮게 떨리며 차오름 (1초)
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(220, t + 1);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(1800, t + 1);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.9); g.gain.linearRampToValueAtTime(0, t + 1.02);
    const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(8, t); lfo.frequency.linearRampToValueAtTime(30, t + 1); const lg = ctx.createGain(); lg.gain.value = 0.08; lfo.connect(lg).connect(g.gain);
    o.connect(lp).connect(g).connect(out); o.start(t); o.stop(t + 1.05); lfo.start(t); lfo.stop(t + 1.05);
    hiss(out, t, 1.0, { f: 800, f2: 5000, q: 2, amp: 0.06, a: 0.9 });
  } else if (kind === 'boom') {
    // 펑!
    mode(out, t, 55, 0.7, 0.15, 0.8);
    burst(out, t, { type: 'lowpass', f: 1200, q: 0.7, amp: 0.5, a: 0.002, d: 0.12 });
    hiss(out, t, 0.6, { f: 3000, f2: 400, q: 0.6, amp: 0.2, a: 0.005 });
    swell(out, t + 0.05, 880, 0.8, { amp: 0.04, f2: 1760 });
  } else if (kind === 'rumble') {
    // 단상이 솟는 소리: 낮게 우르르 (1초)
    hiss(out, t, 1.0, { f: 160, q: 0.8, amp: 0.5, a: 0.2, type: 'lowpass' });
    swell(out, t, 60, 1.0, { type: 'triangle', amp: 0.15, a: 0.2, f2: 90 });
    mode(out, t + 1.0, 80, 0.3, 0.06);
  } else if (kind === 'reel') {
    // 릴 감는 소리: 딸깍딸깍 (1.5초)
    for (let i = 0; i < 26; i++) tick(out, t + i * 0.055 + Math.random() * 0.01, 3200 + Math.random() * 600, 3, 0.12, 0.006);
    hiss(out, t, 1.5, { f: 1500, q: 4, amp: 0.03, a: 0.2 });
  } else if (kind === 'splash') {
    // 첨벙!
    burst(out, t, { type: 'lowpass', f: 700, q: 0.6, amp: 0.45, a: 0.004, d: 0.08 });
    hiss(out, t, 0.7, { f: 2200, f2: 900, q: 0.7, amp: 0.3, a: 0.01 });
    for (let i = 0; i < 8; i++) mode(out, t + 0.1 + Math.random() * 0.4, 700 + Math.random() * 900, 0.04, 0.03, -0.3);
  } else if (kind === 'thud') {
    mode(out, t, 62, 0.6, 0.08, 0.6);
    mode(out, t, 124, 0.18, 0.04);
    tick(out, t, 320, 0.8, 0.3, 0.025, 'lowpass');
  }
}

