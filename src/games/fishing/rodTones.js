// 🎼 전설 낚싯대 악기 넷 (items.md 10장) — 모양은 rodSound.js의 기타와 같음: { name, warm, part, melody, release, finish, sfx }
// 🎚️ 이퀄라이저 = 클럽 신시사이저 · 🌌 은하수 = 오르골과 맑은 종 · 🪸 용왕의 산호 = 가야금과 물방울 · 🐋 핑퐁 고래 = 합창과 고래 노래
//   ⚠️ 모든 소리는 또렷하게 '톡' 시작 (박자 맞추기에 유리·불리 없게). alert('!')·tok·wiggle은 게임 신호라 만들지 않음
import { audioCtx } from './sound.js';
import { banked, bell, bus, chorus, clamp, fold, hz, loud, noise, stringOf, tone, voice, warmUp } from './rodSynth.js';

const STEPS = [0, 7, 12, 14, 19], step = (k) => STEPS[Math.round(clamp(k, 0, 1) * 4)]; // 기 모으기: 박마다 한 계단씩
const on = (id, S) => { const ac = audioCtx(); return ac && bus(ac, id, S); };
// 크기 표 (dB): 원래 소리와 비슷하게 — mel 멜로디·part 화음은 자리마다, sfx 낚시 소리, finish 마지막 화음 (scripts 없이 A가중으로 잼, items.md 10장)
export const TRIM = {
  rod_eq: { mel: { rock: -4.5, jazz: 2.5, ballad: -1, off: -1 }, part: { rock: 0, jazz: 0, ballad: 0, off: 0 }, sfx: { charge: 0, chargeFull: 4, swing: -7, hook: 1, noteMiss: 3, miss: 2, win: 5 }, finish: 2 },
  rod_galaxy: { mel: { rock: -13.5, jazz: -7, ballad: -7.5, off: -10 }, part: { rock: -4, jazz: -6, ballad: -6, off: -6 }, sfx: { charge: -13, chargeFull: -11, swing: -17, hook: -7, noteMiss: -9, miss: -8, win: -8 }, finish: -3 },
  rod_coral: { mel: { rock: -8, jazz: -0.5, ballad: 0, off: -4 }, part: { rock: -5, jazz: -6, ballad: -6, off: -6 }, sfx: { charge: -18, chargeFull: -12, swing: -20, hook: -8, noteMiss: -12, miss: -10, win: -8 }, finish: -4 },
  rod_whale: { mel: { rock: -6.5, jazz: 0, ballad: -3.5, off: -5 }, part: { rock: -3.5, jazz: -6, ballad: -6, off: -6 }, sfx: { charge: -10, chargeFull: -8, swing: -17, hook: -7, noteMiss: -5, miss: -13, win: -5 }, finish: -1.5 },
};
const each = (ns, at, gap, f) => ns.forEach((n, i) => f(n, at + i * gap, i));

// ── 🎚️ 클럽 신시사이저 ────────────────────────────────────────
const SAW = { len: 3.6, amp: (f, h) => 1 / h, cents: [-17, -9, -4, 0, 5, 10, 16] }, SQR = { len: 2.4, amp: (f, h) => (h % 2 ? 1 / h : 0.12 / h), cents: [-3, 3] };
const saw = (ac, n) => banked(ac, 'saw', n, (b) => chorus(ac, b, SAW)), sqr = (ac, n) => banked(ac, 'sqr', n, (b) => chorus(ac, b, SQR));
const EQ_BUS = {
  lead: { out: 0.2, hp: 160, drive: 1.6, lp: 7500, verb: [0.9, 0.18], echo: [0.24, 0.32, 0.2] },
  pad: { out: 0.16, hp: 130, lp: 8000, verb: [1.2, 0.25], echo: [0.24, 0.3, 0.12] },
};
export function makeSynth() {
  let last = null; // 앞 음 (한 번에 한 음, 짧게 미끄러지듯 이어짐)
  const sy = (b, src, n, at, dur, o) => { const ac = audioCtx(); return ac && voice(on('eq-' + b, EQ_BUS[b]), src(ac, n), at, dur, o); };
  const lead = (n, at, dur, o = {}) => { last?.stop(audioCtx() ? audioCtx().currentTime + at : 0); last = sy('lead', saw, n, at, dur, { v: 0.5, lp: [5200, 2300, 0.22, 3], ...o }); sy('lead', sqr, n - 12, at, dur * 0.8, { v: 0.22 }); };
  const stab = (ns, at, dur, v, bright = 3600) => { for (const n of ns) sy('pad', saw, n, at, dur, { v, lp: [bright, 420, Math.max(0.12, dur), 4] }); };
  return {
    name: '신시사이저',
    warm() { const jobs = []; for (let n = 44; n <= 88; n += 4) { jobs.push((ac) => saw(ac, n)); if (n <= 80) jobs.push((ac) => sqr(ac, n)); } jobs.push(() => { for (const k in EQ_BUS) on('eq-' + k, EQ_BUS[k]); }); warmUp(jobs); },
    part(kind, ns, dur, at, genre) {
      if (kind === 'pad') { const r = genre === 'rock'; for (const n of ns) sy('pad', saw, n, at, dur, { v: r ? 0.3 : 0.16, a: r ? 0 : 0.12, rel: 0.12, lp: r ? [3200, 700, dur, 2] : [500, genre === 'jazz' ? 1500 : 1900, dur * 0.6, 1.5] }); }
      else if (kind === 'stab') stab(ns, at, Math.min(0.22, dur), genre === 'rock' ? 0.26 : 0.2, genre === 'rock' ? 4200 : 2600);
      else for (const n of ns) sy('pad', kind === 'top' ? sqr : saw, kind === 'top' ? n - 12 : n, at, 0.13, { v: kind === 'top' ? 0.16 : 0.24, rel: 0.05, lp: [4600, 600, 0.16, 6] }); // 또르르 끊어 치는 신스
    },
    melody(n, n2, perfect, hold, at, genre) {
      if (genre !== 'rock') { n -= 12; n2 -= 12; }
      const dur = genre === 'rock' ? 0.3 : genre === 'jazz' ? 0.34 : Math.max(0.42, hold);
      lead(n, at, dur, { from: perfect ? -2 : 0, slide: 0.03, vib: hold > 0.5 ? 0.25 : 0, lp: hold > 0.5 ? [1600, 5200, hold, 4] : [5600, 1500, 0.24, 4] }); // 긴 노트는 누르는 동안 점점 밝아짐
      if (perfect) sy('lead', saw, genre === 'rock' ? n + 7 : n2, at, dur * 0.8, { v: 0.24, lp: [5000, 1500, 0.24, 3] });
    },
    release(n, perfect) { each(perfect ? [n - 12, n, n + 12] : [n - 12, n], 0, 0.06, (x, a) => sy('pad', sqr, x, a, 0.14, { v: 0.3, lp: [6000, 1200, 0.2, 4] })); },
    finish(r, iv, genre) { const b = fold(r, 45); stab([b, b + 7, b + 12, b + 12 + iv[1], b + 19, b + 24], 0, 1.7, 0.2, 7000); lead(b + 24, 0, 1.2, { v: 0.35, vib: 0.3 }); tone(hz(b) , hz(b - 12), 0.8, { gain: 0.22 }); if (genre !== 'rock') noise(0.7, { type: 'highpass', f: 5000, gain: 0.06 }); },
    sfx: {
      charge: (k, r) => { const n = fold(r, 45) + step(k); sy('pad', saw, n, 0, 0.11, { v: 0.34, lp: [900 + k * 5200, 500, 0.15, 7] }); sy('pad', sqr, n + 12, 0, 0.08, { v: 0.14, lp: [900 + k * 6000, 600, 0.12, 5] }); },
      chargeFull: (r) => { stab([fold(r, 45) + 12, fold(r, 45) + 19, fold(r, 45) + 24], 0, 0.32, 0.26, 7000); noise(0.25, { type: 'highpass', f: 4000, f2: 9000, gain: 0.06 }); },
      swing: (r) => { const n = fold(r, 45); sy('lead', saw, n + 12, 0, 0.34, { v: 0.42, from: 26, slide: 0.3, lp: [7000, 700, 0.34, 5] }); noise(0.34, { f: 900, f2: 5200, q: 2, gain: 0.16 }); }, // '퓨우웅'
      hook: (g, r) => { const n = fold(r, 45); tone(170, 38, 0.5, { gain: 0.42 }); noise(0.12, { f: 1500, q: 0.8, gain: 0.2 }); stab([n, n + 7, n + 12, n + 19, n + 24], 0, 0.5, 0.26, 7000); if (g === 'Perfect') each([24, 31, 36], 0.09, 0.07, (x, a) => sy('pad', sqr, n + x, a, 0.09, { v: 0.2 })); }, // 저음 '둥' + 신스 '쟝'
      noteMiss: (r) => { last?.stop(0); for (let i = 0; i < 3; i++) sy('pad', sqr, fold(r, 45) - 1, i * 0.045, 0.02, { v: 0.4, rel: 0.004, lp: [1500, 900, 0.03, 1] }); }, // 소리가 '지지직' 끊김
      miss: (r) => { for (const x of [12, 19, 24]) sy('pad', saw, fold(r, 45) + x, 0, 0.95, { v: 0.28, fall: -30, lp: [3600, 300, 0.95, 2] }); }, // 전원이 꺼지듯 '뷰우웅'
      win: (legend, r) => {
        const n = fold(r, 45) + 12, L = legend ? [0, 7, 12, 16, 19, 24] : [0, 7, 12, 19], d = 0.08, t = 0.25 + L.length * d;
        each(L, 0.25, d, (x, a) => sy('pad', saw, n + x, a, 0.09, { v: 0.3, lp: [6500, 900, 0.14, 5] }));
        stab([n - 12, n, n + 7, n + 12, n + 16], t, 1.2, 0.24, 7500); tone(hz(n - 24), hz(n - 24), 0.5, { gain: 0.25, at: t });
      },
    },
  };
}

// ── 🌌 오르골과 맑은 종 ────────────────────────────────────────
const BOX = [[1, 1, 2.2], [2, 0.12, 1.1], [3.01, 0.05, 0.6], [6.27, 0.2, 0.28], [17.5, 0.06, 0.05]], CHIME = [[1, 1, 3.6], [2, 0.42, 2.4], [3, 0.2, 1.5], [4.2, 0.14, 0.9], [5.4, 0.08, 0.5], [0.5, 0.18, 3]];
const box = (ac, n) => banked(ac, 'box', n, (b) => bell(ac, b, 2, BOX), 48, 104), chime = (ac, n) => banked(ac, 'chime', n, (b) => bell(ac, b, 3, CHIME), 40, 96);
const GX_BUS = { lead: { out: 0.24, hp: 150, eq: [[2600, 3, 0.8]], verb: [2.2, 0.3], echo: [0.36, 0.3, 0.14] }, pad: { out: 0.14, hp: 120, verb: [2.2, 0.35] } };
export function makeMusicBox() {
  const p = (b, src, n, at, v, dur = 1.8) => { const ac = audioCtx(); return ac && voice(on('gx-' + b, GX_BUS[b]), src(ac, n), at, dur, { v, rel: 0.08 }); };
  const tick = (at, g = 0.03) => noise(0.008, { f: 5200, q: 1.5, gain: g, at }); // 오르골 이가 튕기는 '틱'
  return {
    name: '오르골',
    warm() { const jobs = []; for (let n = 48; n <= 100; n += 4) { jobs.push((ac) => box(ac, n)); if (n <= 84) jobs.push((ac) => chime(ac, n)); } jobs.push(() => { for (const k in GX_BUS) on('gx-' + k, GX_BUS[k]); }); warmUp(jobs); },
    part(kind, ns, dur, at, genre) {
      const up = genre === 'rock' ? 12 : 0; // 록의 낮은 화음은 종으로 치면 웅웅거림 → 한 옥타브 위로
      if (kind === 'pad') each(ns, at, genre === 'rock' ? 0 : 0.035, (n, a) => p('pad', chime, n + up, a, 0.3, Math.min(2.6, dur)));
      else if (kind === 'stab') each(ns, at, 0, (n, a) => p('pad', box, n + up, a, 0.34, 0.16));
      else for (const n of ns) p('pad', box, kind === 'top' ? n : n + 12, at, kind === 'top' ? 0.3 : 0.42, 1.2);
    },
    melody(n, n2, perfect, hold, at, genre) {
      tick(at, perfect ? 0.05 : 0.03); p('lead', box, n, at, 0.7, Math.max(1.2, hold)); p('lead', chime, n - 12, at, 0.3, Math.max(0.8, hold));
      if (perfect) { p('lead', box, n2, at, 0.4, 1.2); p('lead', box, n + 12, at + 0.05, 0.2, 0.8); }
      if (hold > 0.5) for (let t = 0.24, i = 0; t < hold - 0.1; t += 0.12, i++) p('lead', box, i % 2 ? n : n2, at + t, 0.16, 0.5); // 긴 노트: 잔잔하게 반짝임
      if (genre === 'rock') p('lead', box, n, at, 0.25, 0.3);
    },
    release(n, perfect) { each(perfect ? [n, n + 5, n + 12] : [n], 0, 0.055, (x, a) => p('lead', box, x, a, 0.4)); },
    finish(r, iv) { const b = fold(r, 48); each([b, b + 7, b + 12, b + 12 + iv[1], b + 19, b + 24, b + 24 + iv[1], b + 31], 0, 0.045, (n, a, i) => { p('lead', chime, n, a, i ? 0.3 : 0.5, 2.8); p('lead', box, n + 12, a, 0.26); }); },
    sfx: {
      charge: (k, r) => { const n = fold(r, 60) + step(k); for (let i = 0; i < 3; i++) tick(i * 0.028, 0.07); p('lead', box, n, 0, 0.55, 0.7); }, // 태엽 감는 '드륵' + 한 음
      chargeFull: (r) => each([0, 4, 7, 12, 16, 19], 0, 0.035, (x, a) => p('lead', box, fold(r, 60) + 12 + x, a, 0.34, 1)),
      swing: (r) => { noise(0.4, { f: 5200, f2: 1300, q: 1.6, gain: 0.13 }); each([31, 28, 24, 19, 16, 12, 7], 0, 0.04, (x, a, i) => p('lead', box, fold(r, 60) + x, a, 0.42 - i * 0.03, 0.7)); }, // 별똥별 '또로로롱'
      hook: (g, r) => { const n = fold(r, 48); tone(150, 60, 0.2, { gain: 0.3 }); each([0, 7, 12, 19, 24], 0, 0, (x, a) => p('lead', chime, n + x, a, 0.42, 1.8)); noise(0.5, { type: 'highpass', f: 6500, gain: 0.05 }); if (g === 'Perfect') each([24, 28, 31, 36], 0.07, 0.05, (x, a) => p('lead', box, n + x, a, 0.3, 1)); },
      noteMiss: (r) => { for (let i = 0; i < 2; i++) { tick(i * 0.06, 0.2); p('lead', box, fold(r, 60) - 1 + i * 6, i * 0.06, 0.4, 0.03); } }, // 오르골이 걸린 '틱틱'
      miss: (r) => { let t = 0; [12, 7, 4, 0, -5].forEach((x, i) => { tick(t, 0.05); p('lead', box, fold(r, 60) + x, t, 0.5 - i * 0.05, 0.8); t += 0.09 + i * 0.075; }); }, // 태엽이 풀리며 점점 느려짐
      win: (legend, r) => { const n = fold(r, 60), L = legend ? [0, 4, 7, 12, 16, 19, 24, 28] : [0, 4, 7, 12, 19], d = legend ? 0.07 : 0.085, t = 0.25 + L.length * d; each(L, 0.25, d, (x, a) => p('lead', box, n + x, a, 0.45, 1.2)); each([-12, 0, 7, 12, 16, 24], t, 0.02, (x, a) => p('lead', chime, n + x, a, 0.34, 2.8)); },
    },
  };
}

// ── 🪸 가야금과 물방울 ────────────────────────────────────────
const PENTA = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24]; // 가야금 줄 (다섯 음)
const CR_BUS = { lead: { out: 0.4, hp: 90, eq: [[230, 5, 1.6], [520, 3, 1.5], [1900, 2, 0.8]], lp: 6500, verb: [1.4, 0.2] }, pad: { out: 0.22, hp: 90, eq: [[230, 4, 1.6], [520, 2, 1.5]], lp: 4200, verb: [1.4, 0.25] } };
export function makeGayageum() {
  const p = (b, n, at, dur, o = {}) => { const ac = audioCtx(); return ac && voice(on('cr-' + b, CR_BUS[b]), stringOf(ac, n, 'silk'), at, dur, { v: 0.5, rel: 0.05, ...o }); };
  const drop = (at, f = 700, g = 0.1) => tone(f, f * 2.3, 0.07, { gain: g, at, attack: 0.002 }); // 물방울 '퐁' (음이 휙 올라감)
  const glug = (at, f = 260, g = 0.12) => tone(f, f * 1.7, 0.1, { gain: g, at, attack: 0.006 });
  const gliss = (r, at, gap, v, down = false, len = PENTA.length) => { const L = PENTA.slice(0, len); if (down) L.reverse(); each(L, at, gap, (x, a) => p('lead', fold(r, 45) + 12 + x, a, 0.5, { v })); };
  return {
    name: '가야금',
    warm() { const jobs = []; for (let n = 44; n <= 88; n += 4) jobs.push((ac) => stringOf(ac, n, 'silk')); jobs.push(() => { for (const k in CR_BUS) on('cr-' + k, CR_BUS[k]); }); warmUp(jobs); },
    part(kind, ns, dur, at, genre) {
      if (kind === 'pad') each(ns, at, genre === 'rock' ? 0.008 : 0.05, (n, a) => p('pad', n, a, Math.min(2.2, dur), { v: 0.42 }));
      else if (kind === 'stab') each(ns, at, 0.006, (n, a) => p('pad', n, a, 0.09, { v: 0.4, rel: 0.02 }));
      else for (const n of ns) p('pad', kind === 'top' ? n - 12 : n, at, 0.8, { v: kind === 'top' ? 0.3 : 0.45 });
    },
    melody(n, n2, perfect, hold, at, genre) {
      if (genre !== 'rock') { n -= 12; n2 -= 12; }
      // 뜯고 나서 왼손으로 줄을 눌러 깊게 떨기(농현) — 긴 노트는 아래에서 밀어 올림
      p('lead', n, at, Math.max(genre === 'rock' ? 0.55 : 1, hold + 0.2), { v: 0.62, from: hold > 0.5 ? -2 : perfect ? 0.7 : 0.35, slide: hold > 0.5 ? 0.16 : 0.07, vib: hold > 0.5 ? 0.6 : 0.35, vr: 4.6, vd: 0.16 });
      if (perfect) { p('lead', n - 12, at, 0.7, { v: 0.3 }); p('lead', n2, at + 0.045, 0.6, { v: 0.28 }); drop(at + 0.02, 760 + (n % 12) * 40, 0.06); }
      if (hold > 0.5) for (let t = 0.3, i = 0; t < hold - 0.05; t += 0.22, i++) drop(at + t, 520 + (i % 3) * 160, 0.035);
    },
    release(n, perfect) { p('lead', n - 24, 0, 1, { v: 0.4 }); p('lead', n - 12, 0.05, 1, { v: perfect ? 0.5 : 0.35 }); drop(0.02, 900, 0.09); },
    finish(r) { gliss(r, 0, 0.028, 0.34); const b = fold(r, 45); each([b, b + 12, b + 19, b + 24], 0.3, 0.012, (n, a) => p('lead', n, a, 2.2, { v: 0.5, vib: 0.3, vr: 4.6 })); each([600, 820, 1100], 0.36, 0.09, (f, a) => drop(a, f, 0.08)); },
    sfx: {
      charge: (k, r) => { const n = fold(r, 45) + step(k); p('lead', n + 12, 0, 0.4, { v: 0.6, from: 0.5, slide: 0.05 }); drop(0.01, 420 + k * 620, 0.1); },
      chargeFull: (r) => { gliss(r, 0, 0.02, 0.36, false, 8); drop(0.12, 1100, 0.1); },
      swing: (r) => { gliss(r, 0, 0.024, 0.42, true); noise(0.38, { type: 'lowpass', f: 2600, f2: 420, gain: 0.2 }); drop(0.24, 600, 0.09); }, // '스르르릉' + 물결
      hook: (g, r) => { const n = fold(r, 45); tone(135, 78, 0.3, { gain: 0.42 }); noise(0.05, { f: 900, q: 0.8, gain: 0.22 }); each([n, n + 7, n + 12, n + 19], 0, 0.004, (x, a) => p('lead', x, a, 1, { v: 0.62, from: 0.6, slide: 0.07 })); noise(0.45, { type: 'lowpass', f: 3200, f2: 600, gain: 0.16 }); if (g === 'Perfect') each([700, 950, 1300, 1750], 0.08, 0.05, (f, a) => drop(a, f, 0.1)); }, // 장구 '덩' + 두 줄 '당!' + 물보라
      noteMiss: (r) => { p('lead', fold(r, 45) + 11, 0, 0.03, { v: 0.6, rel: 0.012 }); glug(0.03, 300, 0.16); glug(0.11, 220, 0.14); }, // 줄이 막히고 '꼬르륵'
      miss: (r) => { p('lead', fold(r, 45) + 12, 0, 1.1, { v: 0.62, fall: -7, vib: 0.7, vr: 4.2 }); each([420, 340, 270, 200], 0.15, 0.13, (f, a) => glug(a, f, 0.13)); },
      win: (legend, r) => { const n = fold(r, 45) + 12, L = legend ? [0, 2, 5, 7, 12, 14, 19] : [0, 5, 7, 12], d = 0.09, t = 0.25 + L.length * d; each(L, 0.25, d, (x, a) => p('lead', n + x, a, 0.5, { v: 0.5 })); each([n - 12, n, n + 7, n + 12, n + 19], t, 0.014, (x, a) => p('lead', x, a, 2, { v: 0.45, vib: 0.35, vr: 4.6 })); each([800, 1050, 1400], t + 0.1, 0.1, (f, a) => drop(a, f, 0.09)); },
    },
  };
}

// ── 🐋 합창과 고래 노래 ────────────────────────────────────────
const mouth = (F) => (f, h) => F.reduce((s, [c, g, w]) => s + g / (1 + ((f - c) / w) ** 2), 0.012) / h ** 0.55; // 입 모양 = 잘 울리는 자리 몇 군데
const AH = { len: 3, amp: mouth([[760, 1, 130], [1180, 0.6, 140], [2850, 0.22, 220], [3700, 0.1, 300]]), cents: [-13, -8, -3, 3, 8, 13], vib: 16, top: 6000, attack: 0.018 };
const OO = { ...AH, amp: mouth([[340, 1, 110], [760, 0.35, 140], [2500, 0.04, 250]]), attack: 0.02 };
const ah = (ac, n) => banked(ac, 'ah', n, (b) => chorus(ac, b, AH)), oo = (ac, n) => banked(ac, 'oo', n, (b) => chorus(ac, b, OO));
const WH_BUS = { lead: { out: 0.34, hp: 130, lp: 7000, verb: [2.4, 0.35] }, pad: { out: 0.2, hp: 110, lp: 5000, verb: [2.4, 0.4] }, whale: { out: 0.3, hp: 70, lp: 2400, verb: [2.4, 0.7], echo: [0.42, 0.3, 0.25] } };
export function makeChoir() {
  let last = null;
  const p = (b, src, n, at, dur, o = {}) => { const ac = audioCtx(); return ac && voice(on('wh-' + b, WH_BUS[b]), src(ac, n), at, dur, { v: 0.5, rel: 0.09, ...o }); };
  const hit = (n, at, v) => tone(hz(n), hz(n), 0.14, { type: 'triangle', gain: v, at, attack: 0.002 }); // 목소리 앞의 또렷한 '톡'
  // 고래 노래: 휘어지는 음 길 pts = [시간, 진동수]… (목이 울리는 결을 조금 섞음)
  const song = (pts, at, v = 0.5) => {
    const ac = audioCtx(); if (!ac) return; const to = on('wh-whale', WH_BUS.whale), t = ac.currentTime + at, T = pts.at(-1)[0], g = ac.createGain(); g.connect(to); v *= loud();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.12, T * 0.2)); g.gain.setValueAtTime(v, t + T * 0.65); g.gain.linearRampToValueAtTime(0.0001, t + T);
    for (const [m, a, type] of [[1, 1, 'sine'], [2, 0.28, 'sine'], [1.004, 0.16, 'sawtooth']]) { const o = ac.createOscillator(), q = ac.createGain(); o.type = type; q.gain.value = a; o.frequency.setValueAtTime(pts[0][1] * m, t); for (const [x, f] of pts.slice(1)) o.frequency.exponentialRampToValueAtTime(f * m, t + x); o.connect(q); q.connect(g); o.start(t); o.stop(t + T + 0.05); }
  };
  const spray = (at, dur, g) => noise(dur, { type: 'highpass', f: 2600, f2: 1200, gain: g, at }); // 물줄기 '푸슈'
  return {
    name: '합창',
    warm() { const jobs = []; for (let n = 44; n <= 84; n += 4) { jobs.push((ac) => ah(ac, n)); if (n <= 76) jobs.push((ac) => oo(ac, n)); } jobs.push(() => { for (const k in WH_BUS) on('wh-' + k, WH_BUS[k]); }); warmUp(jobs); },
    part(kind, ns, dur, at, genre) {
      if (kind === 'pad') for (const n of ns) p('pad', genre === 'rock' ? ah : oo, n, at, Math.min(2.6, dur), { v: 0.3, a: genre === 'rock' ? 0 : 0.18, rel: 0.2 });
      else if (kind === 'stab') for (const n of ns) p('pad', ah, n, at, 0.1, { v: 0.28, rel: 0.035 }); // '아! 아!'
      else for (const n of ns) { p('pad', oo, kind === 'top' ? n - 12 : n, at, 0.22, { v: 0.26, rel: 0.12 }); hit(n, at, 0.012); }
    },
    melody(n, n2, perfect, hold, at, genre) {
      if (genre !== 'rock') { n -= 12; n2 -= 12; }
      const dur = genre === 'rock' ? 0.26 : genre === 'jazz' ? 0.4 : Math.max(0.62, hold);
      last?.stop(audioCtx() ? audioCtx().currentTime + at : 0, 0.03);
      hit(n, at, 0.08); last = p('lead', ah, n, at, dur, { v: 0.6, from: hold > 0.5 ? -2 : 0, slide: 0.12, rel: 0.1 });
      if (perfect) p('lead', ah, n2, at, dur, { v: 0.32 });
      if (hold > 0.5) song([[0, 220], [hold * 0.6, 440], [hold, 330]], at, 0.12);
    },
    release(n, perfect) { hit(n - 12, 0, 0.09); p('lead', ah, n - 12, 0, 0.4, { v: perfect ? 0.5 : 0.35, rel: 0.2 }); if (perfect) p('lead', oo, n - 24, 0, 0.4, { v: 0.35, rel: 0.2 }); },
    finish(r, iv) { const b = fold(r, 45); for (const x of [0, 7, 12, 12 + iv[1], 19, 24]) p('lead', ah, b + x, 0, 1.7, { v: 0.32, rel: 0.35 }); song([[0, 160], [0.7, 520], [1.3, 380], [2, 250]], 0.1, 0.35); spray(0, 0.7, 0.07); },
    sfx: {
      charge: (k, r) => { const n = fold(r, 45) + step(k); hit(n + 12, 0, 0.07); p('lead', k > 0.6 ? ah : oo, n, 0, 0.16, { v: 0.5, rel: 0.05 }); p('lead', oo, n + 12, 0, 0.12, { v: 0.25, rel: 0.05 }); },
      chargeFull: (r) => { song([[0, 300], [0.16, 900], [0.34, 1250]], 0, 0.3); for (const x of [12, 19]) p('lead', ah, fold(r, 45) + x, 0, 0.35, { v: 0.35 }); },
      swing: () => { song([[0, 190], [0.22, 560], [0.5, 300], [0.62, 240]], 0, 0.6); noise(0.4, { type: 'lowpass', f: 900, f2: 3000, gain: 0.16 }); }, // 고래가 '우우웅~'
      hook: (g, r) => { const n = fold(r, 45); tone(120, 46, 0.5, { gain: 0.45 }); noise(0.03, { f: 700, q: 0.8, gain: 0.2 }); for (const x of [0, 7, 12, 19]) p('lead', ah, n + x, 0, 0.42, { v: 0.4, rel: 0.12 }); spray(0.03, 0.6, 0.13); if (g === 'Perfect') song([[0, 320], [0.25, 820], [0.7, 520]], 0.08, 0.3); }, // 큰북 + '하!' + 물줄기
      noteMiss: (r) => { last?.stop(0, 0.01); p('lead', oo, fold(r, 45) - 1, 0, 0.07, { v: 0.4, rel: 0.02 }); tone(300, 170, 0.1, { gain: 0.13, at: 0.02 }); tone(230, 120, 0.12, { gain: 0.12, at: 0.1 }); }, // '읍' + 물속으로 '꿀렁'
      miss: () => { song([[0, 420], [0.3, 470], [0.8, 230], [1.3, 130]], 0, 0.6); }, // 고래가 아쉬워하는 '우우우…'
      win: (legend, r) => { const n = fold(r, 45), L = legend ? [0, 4, 7, 12] : [0, 7, 12], d = 0.15, t = 0.25 + L.length * d; each(L, 0.25, d, (x, a) => { hit(n + 12 + x, a, 0.05); p('lead', ah, n + 12 + x, a, 0.14, { v: 0.4, rel: 0.05 }); }); for (const x of [0, 7, 12, 16, 19, 24]) p('lead', ah, n + x, t, 1.5, { v: 0.3, rel: 0.35 }); song([[0, 180], [0.6, 640], [1.1, 430], [1.7, 560]], t, 0.3); },
    },
  };
}
