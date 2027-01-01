// 📦 쉿, 낚시 금지 — 소리 (docs/dev/stealth-fishing.md 2장 '소리'). 사용자가 가져온 녹음(sounds/*.mp3) + 아직 없는 것은 합성음
//  · 음악 3곡(brief 작전 지시 · sneak 잠입 · chase 추격) = <audio>로 흘려 받음(긴 곡을 통째로 풀면 메모리를 많이 씀), 바뀔 때 겹쳐서 넘어감
//  · 효과음 = 미리 풀어 둠. 아직 못 받았으면 합성음이 대신 남
import { audioBus } from '../../audio.js';
import { VOICE } from './rules.js';

const URLS = Object.fromEntries(Object.entries(import.meta.glob('./sounds/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(9, -4), v]));
const SAYS = Object.fromEntries(Object.entries(import.meta.glob('./voice/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(8, -4), v]));
/* ⚙️ 크기. 음악 파일은 셋 다 같은 크기(-18 LUFS)로 맞춰 둠 */
const MUSIC = { brief: 0.26, sneak: 0.24, chase: 0.42 }, VOL = { box: 0.45, off: 0.35, slide: 0.3, reel: 0.34, splash1: 0.4, splash2: 0.55, alert: 0.6, win: 0.5, caught: 0.5, car: 0.5, lost: 0.4, ask: 0.4, wave: 0.26, wind: 0.13, ...Object.fromEntries(Object.entries({ road: 0.3, stone: 0.3, snow: 0.34, wood: 0.22 }).flatMap(([k, v]) => [1, 2, 3, 4, 5, 6].map((i) => [`${k}${i}`, v]))) }; // road~wood = 바닥마다 발소리 6개 (ground.js)
const CALM = 2.5, RUSH = 1.06, PAD = 0.1; // CALM = 추격이 끝나고 이만큼 더 추격 곡 · RUSH = 경계 중 잠입 곡 빠르기 · PAD = 도는 소리 앞뒤에 덧댄 길이(초)

/* ───── 효과음 파일 ───── */
const bufs = {}; let asked = false;
export function loadSounds() { // 작전 고르기를 열 때
  const B = audioBus(); if (!B || asked) return; asked = true;
  for (const [k, u] of [...Object.keys(VOL).map((q) => [q, URLS[q]]), ...Object.entries(SAYS).map(([q, w]) => [`v-${q}`, w])]) fetch(u).then((r) => r.arrayBuffer()).then((a) => B.ctx.decodeAudioData(a)).then((b) => { bufs[k] = b; }).catch((e) => console.warn('[쉿, 낚시 금지] 소리', k, e));
  track('brief'); track('sneak'); track('chase');
}
function play(B, k, { vol = 1, rate = 1, wait = 0 } = {}) {
  const b = bufs[k]; if (!b) return null; const s = B.ctx.createBufferSource(), g = B.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = VOL[k] * vol; s.connect(g).connect(B.out); s.start(B.ctx.currentTime + wait); return { s, g };
}
/* 누르고 있는 동안 도는 소리 (slide 상자 끌기 · reel 줄 감기). 매 프레임 불러도 됨 */
const loops = {};
export function loop(k, on, rate = 1) {
  const B = audioBus(), L = loops[k]; if (!B) return; const t = B.ctx.currentTime;
  if (!on) { if (L) { L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, 0.05); L.s.stop(t + 0.3); delete loops[k]; } return; }
  if (L) { L.s.playbackRate.value = rate; return; } const b = bufs[k]; if (!b) return;
  const s = B.ctx.createBufferSource(), g = B.ctx.createGain(), len = b.duration - PAD * 2; s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = b.duration - PAD; s.playbackRate.value = rate; g.gain.value = 0; g.gain.setTargetAtTime(VOL[k], t, 0.03); s.connect(g).connect(B.out); s.start(t, PAD + Math.random() * len); loops[k] = { s, g };
}

/* 🌊 장소마다 다른 배경 소리: wave 물결 · wind 바람, 크기 0~1. 매 프레임 불러도 됨 (자리가 바뀌면 1초쯤에 걸쳐 스르륵) */
const airs = {};
export function air(w) {
  const B = audioBus(); if (!B) return; const t = B.ctx.currentTime;
  for (const k of ['wave', 'wind']) {
    const v = w[k] || 0; let A = airs[k];
    if (!A) { const b = bufs[k]; if (!v || !b) continue; const s = B.ctx.createBufferSource(), g = B.ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = b.duration - PAD; g.gain.value = 0; s.connect(g).connect(B.out); s.start(t, PAD + Math.random() * (b.duration - PAD * 2)); A = airs[k] = { s, g, v: 0 }; }
    if (!v) { A.g.gain.setTargetAtTime(0, t, 0.3); A.s.stop(t + 2); delete airs[k]; } else if (Math.abs(v - A.v) > 0.02) { A.v = v; A.g.gain.setTargetAtTime(VOL[k] * v, t, 0.4); }
  }
}

/* ───── 🎙️ 경비 목소리 ───── d = 나와의 거리(m) · pan = -1 왼쪽 ~ 1 오른쪽 · rate = 사람마다 다른 높낮이 */
const TALK = { vol: 0.85, far: 26 }; let talkEnd = 0, talkAt = -9; // ⚙️ far m 밖은 안 들림
export function voice(text, { d = 0, pan = 0, rate = 1 } = {}) {
  const B = audioBus(), k = VOICE[text], b = bufs[`v-${k}`]; if (!B || !b || d > TALK.far) return; const t = B.ctx.currentTime, got = /^(grab|lift)/.test(k), loud = got || /^(chase|sunja|friend)/.test(k);
  if (!got && t < (loud ? talkAt + 0.5 : talkEnd)) return; // 여러 명이 한꺼번에 떠들지 않게 (잡았을 때는 꼭 들림)
  const s = B.ctx.createBufferSource(), g = B.ctx.createGain(), p = B.ctx.createStereoPanner(), at = t + (loud && !got ? 0.3 : 0.02); // 들킴 소리 바로 뒤에 외침
  s.buffer = b; s.playbackRate.value = rate; g.gain.value = TALK.vol * (loud ? Math.max(0.35, 1 - d / TALK.far) : (1 - d / TALK.far) ** 1.4); p.pan.value = pan * 0.7 * Math.min(1, d / 3); s.connect(g).connect(p).connect(B.out); s.start(at); talkAt = t; talkEnd = at + b.duration / rate; said.push(k); if (said.length > 9) said.shift();
}
const said = [];

/* ───── 📻 사장님 목소리 (만나서 = 쉰 목소리로 웅얼, 이동 중 = 로봇 무전기) · 이야기 속 경비 = 웅얼 ───── 대사마다 파일 하나(scripts/stealth-voice.py). 파일이 없는 대사는 글만 */
const LINES = Object.fromEntries(Object.entries(import.meta.glob('./voice/say/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(12, -4), v]));
const sayId = (t) => { let h = 5381; for (const c of t) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; return h.toString(16).padStart(8, '0'); };
const SAY_VOL = 0.75; let says = {}, nowSay = null, sayText = '';
export function loadSays(L) { // 이번 이야기의 대사를 미리 받음 (지난 이야기 것은 버림)
  const B = audioBus(); if (!B) return; says = {}; for (const t of L) { const u = t && LINES[sayId(t)]; if (u) says[t] = fetch(u).then((r) => r.arrayBuffer()).then((a) => B.ctx.decodeAudioData(a)).catch(() => null); }
}
export function sayLine(text) { // 앞 대사를 끊고 이 대사를 말함. '' = 조용히
  const B = audioBus(); if (!B) return; const t = B.ctx.currentTime; if (nowSay) { nowSay.g.gain.setTargetAtTime(0, t, 0.02); nowSay.s.stop(t + 0.12); nowSay = null; }
  sayText = text; says[text]?.then((b) => {
    if (!b || sayText !== text || nowSay) return; const s = B.ctx.createBufferSource(), g = B.ctx.createGain(); s.buffer = b; g.gain.value = SAY_VOL; s.connect(g).connect(B.out); s.start(); const me = (nowSay = { s, g, text }); s.onended = () => { if (nowSay === me) nowSay = null; };
    if (jingle) ramp(B, jingle.g, VOL.win * 0.3, 0.4); // 성공 음악이 말을 덮지 않게
  });
}

/* ───── 음악 ───── */
const tracks = {}; let cur = '', level = 1, hotAt = -9, jingle = null;
function track(k) {
  if (tracks[k]) return tracks[k]; const B = audioBus(); if (!B) return null; const el = new Audio(URLS[k]), g = B.ctx.createGain(); el.loop = true; el.preload = 'auto'; g.gain.value = 0; B.ctx.createMediaElementSource(el).connect(g).connect(B.out); return (tracks[k] = { el, g, off: 0 });
}
const ramp = (B, g, v, sec) => { const t = B.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, sec / 3); };
/* 매 프레임: want = '' · brief · sneak · chase. alert = 경계 중(잠입 곡이 조금 빨라짐) · low = 멈춤(작게) */
export function music(want, { alert = false, low = false } = {}) {
  const B = audioBus(); if (!B) return; const t = B.ctx.currentTime;
  if (want === 'chase') hotAt = t; else if (want === 'sneak' && cur === 'chase' && t - hotAt < CALM) want = 'chase'; // 금방 또 쫓기면 곡이 왔다 갔다 하지 않게
  if (jingle) { if (t > jingle.end) jingle = null; else if (want === 'brief') want = ''; else if (want) { ramp(B, jingle.g, 0, 0.4); jingle = null; } } // 성공 음악이 끝난 뒤에 작전 지시 곡
  const lv = low ? 0.3 : 1;
  if (want !== cur) {
    const fast = want === 'chase'; if (tracks[cur]) { ramp(B, tracks[cur].g, 0, fast ? 0.25 : 1.2); tracks[cur].off = t + (fast ? 0.6 : 2.4); }
    cur = want; level = lv; const q = cur && track(cur); if (q) { if (cur !== 'sneak') q.el.currentTime = 0; q.off = 0; q.el.play()?.catch(() => {}); ramp(B, q.g, MUSIC[cur] * lv, fast ? 0.1 : 1.5); } // 잠입 곡은 끊긴 곳부터 이어서
  } else if (lv !== level) { level = lv; if (tracks[cur]) ramp(B, tracks[cur].g, MUSIC[cur] * lv, 0.4); }
  if (tracks.sneak) { const r = alert ? RUSH : 1; if (tracks.sneak.el.playbackRate !== r) tracks.sneak.el.playbackRate = r; }
  for (const q of Object.values(tracks)) if (q.off && t > q.off) { q.off = 0; q.el.pause(); }
}
/* 놀이를 그만둠: 다 끔 (다음 장면이 안 불려도 저절로 멈추게 타이머로) */
export function silence() {
  loop('slide', false); loop('reel', false); air({}); music(''); const B = audioBus(); if (!B) return; if (jingle) { ramp(B, jingle.g, 0, 0.4); jingle = null; }
  if (tracks.sneak) setTimeout(() => { if (cur !== 'sneak') { tracks.sneak.el.pause(); tracks.sneak.el.currentTime = 0; } }, 2500);
  setTimeout(() => { if (!cur) for (const q of Object.values(tracks)) { q.off = 0; q.el.pause(); } }, 2500);
}
document.addEventListener('visibilitychange', () => { const q = tracks[cur]; if (!q) return; if (document.hidden) q.el.pause(); else q.el.play()?.catch(() => {}); }); // 다른 탭을 보는 동안
export const sayBusy = () => !!nowSay;
export const soundDebug = () => ({ cur, level, bufs: Object.keys(bufs), loops: Object.keys(loops), jingle: !!jingle, said: [...said], foot: lastStep, air: Object.fromEntries(Object.entries(airs).map(([k, A]) => [k, +A.v.toFixed(2)])), talk: nowSay?.text || '', on: Object.fromEntries(Object.entries(tracks).map(([k, q]) => [k, { at: +q.el.currentTime.toFixed(2), paused: q.el.paused, gain: +q.g.gain.value.toFixed(3), rate: q.el.playbackRate }])) });

/* ───── 합성음 ───── */
function note(B, f, t, len, { type = 'triangle', vol = 0.1, to = f } = {}) {
  const o = B.ctx.createOscillator(), g = B.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(B.out); o.start(t); o.stop(t + len + 0.02);
}
function thud(B, t, f, vol) { const s = B.ctx.createBufferSource(), q = B.ctx.createBiquadFilter(), g = B.ctx.createGain(); s.buffer = B.noise; q.type = 'lowpass'; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); s.connect(q).connect(g).connect(B.out); s.start(t, Math.random() * 0.2, 0.14); }
/* big = 큰 물고기 · step은 바닥 이름(ground.js) */
export function sfx(kind, big = false) {
  const B = audioBus(); if (!B?.noise) return; const t = B.ctx.currentTime + 0.005, vary = 0.95 + Math.random() * 0.1;
  if (kind === 'box') { if (play(B, 'box', { rate: vary })) return; thud(B, t + 0.1, 700, 0.5); note(B, 120, t + 0.1, 0.12, { type: 'sine', vol: 0.22, to: 70 }); }
  else if (kind === 'step') { if (foot(B, big, 0)) foot(B, big, 0.275); else thud(B, t, 520, 0.34); } // 0.55초마다 불림 = 두 걸음
  else if (kind === 'splash') { if (play(B, big ? 'splash2' : 'splash1', { rate: vary })) return; thud(B, t, 1800, 0.5); thud(B, t + 0.07, 900, 0.4); thud(B, t + 0.17, 2600, 0.16); }
  else if (kind === 'catch') { play(B, big ? 'splash2' : 'splash1', { vol: 0.5, rate: vary }); sfx('goal'); } // 첫 마리: 경비에게 안 들리는 작은 첨벙 + 띠링
  else if (kind === 'car') { if (play(B, 'car', { rate: vary })) return; thud(B, t, 380, 0.95); note(B, 150, t, 0.3, { type: 'sine', vol: 0.3, to: 46 }); note(B, 880, t + 0.05, 0.5, { vol: 0.07, to: 240 }); thud(B, t + 0.5, 600, 0.4); }
  else if (kind === 'off') { if (play(B, 'off', { rate: vary })) return; thud(B, t, 1500, 0.28); note(B, 190, t, 0.09, { type: 'sine', vol: 0.1, to: 280 }); }
  else if (kind === 'ask') { if (t - lastAsk < 0.6 || ((lastAsk = t), play(B, 'ask', { rate: vary }))) return; note(B, 392, t, 0.13, { vol: 0.12 }); note(B, 554, t + 0.12, 0.28, { vol: 0.12, to: 622 }); }
  else if (kind === 'chase') { if (t - lastCry < 0.8 || ((lastCry = t), play(B, 'alert'))) return; for (const [f, v] of [[784, 0.1], [831, 0.08], [1175, 0.06]]) note(B, f, t, 0.62, { type: 'sawtooth', vol: v * 0.7 }); thud(B, t, 2600, 0.3); } // 여러 명이 한꺼번에 알아채도 한 번만
  else if (kind === 'toss') { note(B, 300, t, 0.3, { type: 'sine', vol: 0.12, to: 760 }); thud(B, t, 1400, 0.16); }
  else if (kind === 'paper') { for (const [w, f, q] of [[0, 3400, 0.16], [0.09, 2400, 0.12], [0.15, 4200, 0.1]]) thud(B, t + w, f, q); }
  else if (kind === 'sting') { thud(B, t, 900, 0.5); note(B, 980, t, 0.3, { type: 'sawtooth', vol: 0.05, to: 420 }); }
  else if (kind === 'lost') { if (play(B, 'lost')) return; note(B, 494, t, 0.16, { vol: 0.09 }); note(B, 392, t + 0.15, 0.3, { vol: 0.09 }); }
  else if (kind === 'goal') { [659, 880].forEach((f, i) => note(B, f, t + i * 0.09, 0.26, { vol: 0.11 })); }
  else if (kind === 'win') { const q = play(B, 'win'); if (q) { jingle = { g: q.g, end: t + 5.2 }; return; } [523, 659, 784, 1047].forEach((f, i) => note(B, f, t + i * 0.1, 0.34, { vol: 0.12 })); } // 0.75초에 '짠' = 사장님 이야기가 뜨는 순간
  else if (kind === 'caught') { const q = play(B, 'caught', { wait: 0.8 }); if (q) { jingle = { g: q.g, end: t + 3.4 }; return; } [392, 330, 262, 196].forEach((f, i) => note(B, f, t + i * 0.15, 0.3, { vol: 0.13 })); }
}
let lastCry = -9, lastAsk = -9, lastFoot = 0, lastStep = '';
function foot(B, on, wait) { const soft = on === 'soft'; lastStep = on; lastFoot = 1 + ((lastFoot + ((Math.random() * 5) | 0)) % 6); return play(B, `${soft ? 'road' : on || 'road'}${lastFoot}`, { wait, vol: (soft ? 0.5 : 1) * (0.85 + Math.random() * 0.3), rate: 0.94 + Math.random() * 0.12 }); } // 같은 걸음이 잇달아 안 나오게
