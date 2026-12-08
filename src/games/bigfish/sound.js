// 🐋 대어잡이 소리 — 합성음은 혼자 낚시 것(fishing/sound.js tone·noise·snd)을 그대로 씀, 여기는 대어잡이만의 소리
//  · 시작 카운트 '3·2·1·시작!' 똑딱 · '!' 긴장 4박: 쿵 + 올라가는 '똑' 4번(하나·둘·셋·넷) + 점점 커지는 쏴아 · 한 방 성공 쾅 · 줄 끊김
//  · 하나·둘·셋·넷 목소리: 브라우저 음성(speechSynthesis, 한국어 목소리가 있으면) — 녹음 파일 없음. 늦게 나오는 만큼 조금 일찍 부름
import { audioCtx, audioOut, noise, tone } from '../fishing/sound.js';
import hornUrl from '../../sounds/ship-horn.mp3?url';

const atOf = (when) => { const ac = audioCtx(); return ac ? Math.max(0, when - ac.currentTime) : 0; };

// 시작 카운트 똑딱 (k = 0·1·2 → '3·2·1', 3 → '시작!')
export function countTick(k, when) {
  const at = atOf(when);
  if (k < 3) { tone(880, 860, 0.09, { type: 'triangle', gain: 0.22, at }); noise(0.02, { f: 3000, q: 3, gain: 0.06, at }); }
  else { tone(1320, 1300, 0.22, { type: 'triangle', gain: 0.26, at }); tone(1760, 1760, 0.18, { type: 'sine', gain: 0.1, at }); }
}

// '!' 긴장 박 k = 0~3 (하나·둘·셋·넷): 보통 음악 대신. 쿵(점점 세게) + 나무 '똑'이 한 음씩 올라감 + 마지막 박엔 스네어 굴림
const COUNT_F = [523, 659, 784, 1047];
export function tenseBeat(k, when, spb) {
  const at = atOf(when);
  tone(140, 42, 0.22, { gain: 0.42 + k * 0.06, at }); // 쿵
  tone(COUNT_F[k], COUNT_F[k] * 0.98, 0.12, { type: 'square', gain: 0.06 + k * 0.01, at }); // 똑 (하나·둘·셋·넷)
  tone(COUNT_F[k] * 2, COUNT_F[k] * 2, 0.06, { type: 'triangle', gain: 0.08, at });
  noise(spb * 0.95, { type: 'bandpass', f: 600 + k * 500, f2: 900 + k * 700, q: 1.2, gain: 0.03 + k * 0.025, at }); // 쏴아 (점점 커짐)
  tone(55 + k * 4, 55 + k * 4, spb, { type: 'sawtooth', gain: 0.035, at }); // 낮게 깔리는 소리
  if (k === 3) for (let i = 0; i < 4; i++) noise(0.06, { type: 'highpass', f: 1600, gain: 0.07 + i * 0.04, at: at + spb * (0.5 + i / 8) });
}

// '!' 하나·둘·셋·넷 빌드업 (TUNE.tense 1·2): 노래 위에 얹음. 똑(한 음씩 올라감 — 박 세기 기준) + 1 = 스네어 굴림이 점점 빨라짐(2·4·4·8번) + 올라가는 쏴아
export function buildUp(k, when, spb, mode = 1) {
  const at = atOf(when);
  tone(COUNT_F[k], COUNT_F[k] * 0.98, 0.12, { type: 'square', gain: 0.06 + k * 0.012, at });
  tone(COUNT_F[k] * 2, COUNT_F[k] * 2, 0.06, { type: 'triangle', gain: 0.08, at });
  if (mode === 2) return;
  const n = [2, 4, 4, 8][k];
  for (let i = 0; i < n; i++) { const a = at + (i * spb) / n, g = 0.05 + k * 0.03 + (i / n) * 0.03; noise(0.06, { type: 'highpass', f: 1500, gain: g, at: a }); tone(210, 180, 0.04, { type: 'triangle', gain: g * 0.35, at: a }); }
  noise(spb * 0.95, { type: 'bandpass', f: 600 + k * 500, f2: 900 + k * 700, q: 1.2, gain: 0.025 + k * 0.022, at });
}

// 마지막 한 방 '철퍼덕'(2c): 배 위로 떨어져 사람을 깖 — 묵직한 쿵 + 철썩 물 + 삐익 하고 눌리는 소리
export function splat() {
  tone(120, 40, 0.35, { gain: 0.7 });
  noise(0.35, { type: 'lowpass', f: 1800, f2: 400, gain: 0.35 });
  noise(0.12, { type: 'bandpass', f: 2600, q: 1.5, gain: 0.18, at: 0.02 });
  tone(950, 320, 0.28, { type: 'square', gain: 0.05, at: 0.06 });
}

// 2막 줄 풀림: 꾹 누르는 동안 릴이 거꾸로 '지르르르' (dur초) — 딸깍 소리가 점점 빨라졌다가 + 줄 긁히는 쉬익
export function reelOut(dur) {
  noise(dur, { type: 'bandpass', f: 2400, f2: 1400, q: 2, gain: 0.05 });
  for (let t = 0, k = 0; t < dur - 0.03; k++) { tone(2600, 2400, 0.015, { type: 'square', gain: 0.025, at: t }); t += Math.max(0.035, 0.09 - k * 0.006); }
}

// 3막 반격: 예고 박 k(0~n-1)마다 경보 '삐용'(점점 높게) · k === n(반격 박)엔 쾅 + 쇳소리
export function counterTick(k, n, when, spb) {
  const at = atOf(when);
  if (k < n) { const f = 660 + k * 160; tone(f, f * 1.25, spb * 0.45, { type: 'sawtooth', gain: 0.05, at }); tone(f * 1.25, f, spb * 0.4, { type: 'sawtooth', gain: 0.04, at: at + spb * 0.5 }); return; }
  tone(120, 36, 0.35, { gain: 0.55, at }); noise(0.3, { type: 'lowpass', f: 1800, f2: 200, gain: 0.25, at });
}
export function counterBlock() { tone(1200, 1150, 0.25, { type: 'triangle', gain: 0.14 }); tone(1800, 1750, 0.2, { type: 'sine', gain: 0.08 }); noise(0.15, { type: 'highpass', f: 4000, gain: 0.08 }); } // 챙! 막았다
export function counterFail() { tone(400, 120, 0.6, { type: 'sawtooth', gain: 0.1 }); tone(300, 90, 0.7, { type: 'triangle', gain: 0.14 }); noise(0.6, { type: 'lowpass', f: 900, f2: 150, gain: 0.22 }); } // 우우웅… 밀림

// 🔥 열기(물고기가 가까워질수록, 한 방 성공마다 한 단계): 혼자 낚시 음악(rhythm.js playBeat 겹 1~3) 위에 대어잡이만의 겹을 더 얹음
//  lvl = 0 → 1 (수심 0 → 마지막 한 방 직전). 0.01↑ 네 박 킥 + 뒷박 열린 하이햇 · 0.5↑ 8분 아르페지오(곡의 화음 음) + 마디 첫 박 심벌
//  1(마지막 한 방) 서브 베이스 쿵 + 16분 박수 + 4마디마다 올라가는 쏴아(라이저)
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
export function hypeBeat(lvl, song, b, when, spb) {
  if (lvl <= 0.001 || b < 0) return;
  const at = atOf(when), inBar = ((b % 4) + 4) % 4, bar = Math.floor(b / 4);
  const [root, q] = song.prog[((bar % 4) + 4) % 4], base = song.key + root;
  tone(150, 45, 0.16, { gain: 0.12 + lvl * 0.16, at }); // 네 박 킥
  noise(0.09, { type: 'highpass', f: 6500, gain: 0.03 + lvl * 0.04, at: at + spb / 2 }); // 뒷박 열린 하이햇
  if (lvl >= 0.5) {
    const ch = [0, q ? 3 : 4, 7, 12];
    for (let i = 0; i < 2; i++) { const n = base + 24 + ch[(inBar * 2 + i) % 4]; tone(midi(n), midi(n), spb * 0.22, { type: 'square', gain: 0.018 + (lvl - 0.5) * 0.03, at: at + i * spb / 2 }); }
    if (inBar === 0) noise(0.7, { type: 'highpass', f: 5200, gain: 0.05 + lvl * 0.04, at }); // 심벌
  }
  if (lvl >= 0.999) {
    tone(midi(base - 24), midi(base - 24), spb * 0.5, { type: 'sine', gain: 0.22, at }); // 서브 베이스
    for (let i = 1; i < 4; i += 2) noise(0.05, { type: 'bandpass', f: 1400, q: 0.9, gain: 0.07, at: at + i * spb / 4 }); // 16분 박수
    if (bar % 4 === 0 && inBar === 0) noise(spb * 16, { type: 'bandpass', f: 400, f2: 6000, q: 0.7, gain: 0.04, at }); // 라이저 (4마디)
  }
}
// 한 단계 오를 때: 쏴아 올라가는 소리 + 심벌 (k = 새 단계 0~1)
export function hypeUp(k) {
  noise(0.6, { type: 'bandpass', f: 500, f2: 5000, q: 0.8, gain: 0.08 + k * 0.08 });
  noise(1.2, { type: 'highpass', f: 4500, gain: 0.1 + k * 0.06, at: 0.55 });
  tone(midi(72 + Math.round(k * 7)), midi(84 + Math.round(k * 7)), 0.5, { type: 'triangle', gain: 0.08, at: 0.05 });
}

// 한 방 결과
export function bangHit(last) {
  for (const f of last ? [392, 523, 659, 784, 1047] : [392, 523, 659, 784]) tone(f, f, 0.8, { type: 'triangle', gain: 0.09 });
  tone(160, 38, 0.45, { gain: 0.6 }); noise(0.6, { type: 'lowpass', f: 2600, f2: 300, gain: 0.32 });
  noise(1.2, { type: 'highpass', f: 5000, gain: 0.1 });
}
export function bangHold() { tone(220, 200, 0.25, { type: 'triangle', gain: 0.18 }); tone(160, 120, 0.3, { type: 'sine', gain: 0.2 }); } // Good: 버텼지만 안 올라옴
export function lineSnap() { tone(1800, 300, 0.12, { type: 'square', gain: 0.08 }); noise(0.5, { type: 'lowpass', f: 1500, f2: 200, gain: 0.25, at: 0.05 }); tone(330, 110, 0.9, { type: 'triangle', gain: 0.16, at: 0.15 }); }

// 🎰 룰렛이 한 칸 넘어갈 때 '뚜' · 멈출 때 '딩!'
export function rouletteTick(last) {
  if (last) { tone(1047, 1047, 0.35, { type: 'triangle', gain: 0.2 }); tone(1568, 1568, 0.3, { type: 'sine', gain: 0.1, at: 0.02 }); }
  else tone(880, 860, 0.05, { type: 'square', gain: 0.05 });
}

// ── 목소리 (speechSynthesis)
let voice = null, ready = false;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  voice = vs.find((v) => /^ko/i.test(v.lang)) || null;
  ready = !!voice;
}
export function initVoice() {
  if (!('speechSynthesis' in window)) return;
  pickVoice(); speechSynthesis.onvoiceschanged = pickVoice;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch { /* 안 됨 */ } // 첫 음성이 늦게 나오는 것 줄이기 (미리 한 번)
}
export const hasVoice = () => ready;
const WORDS = ['하나', '둘', '셋', '넷'];
export function sayCount(k) {
  if (!ready) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(WORDS[k]); u.voice = voice; u.lang = voice.lang; u.rate = 1.7; u.pitch = 1.15; u.volume = 1;
    speechSynthesis.speak(u);
  } catch { /* 안 됨 */ }
}

// 🎬 장면 소리 (2f): 뱃고동 '뿌우-웅' (두 번) · 엔진 '두두두' (점점 빨라짐)
// ⛵ 출항·귀항 = 진짜 배 경적 녹음(사용자 12/7, src/sounds/ship-horn.mp3 약 5.9초) — 처음 한 번 받아 둠, 아직이면 합성 뱃고동
let hornBuf = null;
export function loadHorn() {
  const ac = audioCtx(); if (!ac || hornBuf) return;
  hornBuf = fetch(hornUrl).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
    .then((b) => (hornBuf = b)).catch(() => (hornBuf = null));
}
// at초 뒤 녹음 경적 → { stop(fade) } (장면이 끝나면 줄여서 끔)
export function realHorn(at = 0, gain = 0.55) {
  const ac = audioCtx(); if (!ac) return null;
  if (!(hornBuf instanceof AudioBuffer)) { loadHorn(); shipHorn(at); return null; }
  const t = ac.currentTime + at, g = ac.createGain(), s = ac.createBufferSource();
  g.gain.value = gain; s.buffer = hornBuf; s.connect(g); g.connect(audioOut()); s.start(t);
  return { stop(fade = 0.6) { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0.0001, n + fade); s.stop(Math.max(t, n) + fade + 0.05); } };
}
export function shipHorn(at = 0) {
  for (const [d, len] of [[0, 0.7], [0.85, 1.3]]) {
    tone(110, 108, len, { type: 'sawtooth', gain: 0.09, at: at + d });
    tone(165, 162, len, { type: 'sawtooth', gain: 0.05, at: at + d });
    tone(55, 55, len, { type: 'sine', gain: 0.18, at: at + d });
  }
}
export function engine(at = 0, dur = 3) {
  const n = Math.round(dur * 9);
  for (let i = 0; i < n; i++) { const k = i / n, a = at + dur * (1 - Math.sqrt(1 - k)) ; tone(70 + k * 30, 50 + k * 20, 0.07, { type: 'square', gain: 0.05 + k * 0.03, at: a }); }
  noise(dur, { type: 'lowpass', f: 300, f2: 900, gain: 0.08, at });
}

// 📸 찰칵 (기념사진): 셔터 '찰-칵' + 필름 감는 소리
export function shutter() {
  noise(0.04, { type: 'highpass', f: 3000, gain: 0.25 }); tone(2400, 1800, 0.03, { type: 'square', gain: 0.06 });
  noise(0.05, { type: 'bandpass', f: 1800, gain: 0.22, at: 0.09 }); tone(900, 700, 0.04, { type: 'square', gain: 0.05, at: 0.09 });
  for (let i = 0; i < 6; i++) noise(0.025, { type: 'bandpass', f: 2600, gain: 0.07, at: 0.3 + i * 0.05 });
}

// 🎬 1단계 영화 합성음: 대어 조우 저음 '둥~' · 3막 빗소리 · 먼 천둥 · 실패 김빠지는 코믹음
export function encounterBoom() {
  tone(58, 36, 1.5, { type: 'sine', gain: 0.52 });
  tone(116, 74, 1.35, { type: 'sawtooth', gain: 0.11 });
  tone(87, 58, 1.2, { type: 'triangle', gain: 0.16, at: 0.03 });
  noise(0.55, { type: 'lowpass', f: 900, f2: 140, gain: 0.26 });
  noise(1.1, { type: 'bandpass', f: 420, f2: 180, q: 1.5, gain: 0.12, at: 0.08 });
}
export function rainBeat(when, spb) {
  const at = atOf(when);
  noise(spb * 1.15, { type: 'bandpass', f: 2600, f2: 3200, q: 0.6, gain: 0.022, at });
}
export function distantThunder() {
  noise(1.6, { type: 'lowpass', f: 280, f2: 65, gain: 0.22 });
  noise(1.1, { type: 'lowpass', f: 190, f2: 50, gain: 0.16, at: 0.45 });
  tone(62, 34, 1.2, { type: 'sine', gain: 0.14, at: 0.05 });
}
export function failComic(at = 0) {
  const notes = [[233, 224, 0.26], [220, 210, 0.26], [207, 198, 0.28], [196, 152, 0.85]];
  let t = at;
  for (let i = 0; i < notes.length; i++) {
    const [f1, f2, dur] = notes[i];
    tone(f1, f2, dur, { type: 'sawtooth', gain: 0.08, at: t });
    tone(f1 * 0.5, f2 * 0.5, dur, { type: 'triangle', gain: 0.12, at: t });
    t += dur + 0.04;
  }
  noise(0.45, { type: 'bandpass', f: 1400, f2: 450, q: 2, gain: 0.06, at: at + 0.95 }); // 김빠지는 푸쉬익
}

// 🤝 3단계 협동 리듬 · 힘 보태기('우정의 끌어올리기') 합성음
export function relayClear() {
  for (const [i, f] of [523, 659, 784, 1047].entries()) tone(f, f * 1.01, 0.24, { type: 'triangle', gain: 0.13, at: i * 0.055 });
  noise(0.28, { type: 'highpass', f: 4200, gain: 0.07, at: 0.15 });
}
export function heaveTick(k, n, when, spb) {
  const at = atOf(when);
  if (k < n) { const f = 523 + k * 140; tone(f, f * 1.12, spb * 0.35, { type: 'triangle', gain: 0.11, at }); return; }
  tone(180, 70, 0.26, { type: 'sine', gain: 0.36, at }); tone(784, 1047, 0.22, { type: 'triangle', gain: 0.12, at });
}
export function heaveClear() {
  for (const f of [392, 523, 659, 988]) tone(f, f, 0.55, { type: 'triangle', gain: 0.11 });
  tone(196, 196, 0.45, { type: 'sine', gain: 0.22 });
  noise(0.4, { type: 'highpass', f: 3600, gain: 0.08 });
}
// 💪 '끌어올려!!' 연타 (12/8): 누를 때마다 '툭' — 게이지(k 0~1)가 찰수록 높아짐 · 시작 = 쏴아 + 북 · 끝 = 게이지만큼 '딩'
export function mashTap(k = 0) { const f = 260 + k * 520; tone(f, f * 1.3, 0.08, { type: 'triangle', gain: 0.12 }); tone(110, 70, 0.07, { type: 'sine', gain: 0.18 }); noise(0.04, { type: 'highpass', f: 2600, gain: 0.05 }); }
export function mashStart() { tone(160, 90, 0.3, { type: 'sine', gain: 0.32 }); noise(0.5, { type: 'bandpass', f: 900, f2: 3200, q: 0.8, gain: 0.12 }); for (const [i, f] of [392, 523, 659].entries()) tone(f, f, 0.12, { type: 'square', gain: 0.05, at: i * 0.07 }); }
export function mashEnd(k = 0) { const top = k >= 1 ? [523, 659, 784, 1047, 1319] : k >= 0.7 ? [523, 659, 784] : k >= 0.4 ? [523, 587] : [392, 330]; for (const [i, f] of top.entries()) tone(f, f, 0.2, { type: 'triangle', gain: 0.12, at: i * 0.06 }); }
export function cheerTap(ci = 0) {
  const f = ci ? 988 : 784;
  tone(f, f * 1.08, 0.14, { type: 'triangle', gain: 0.13 });
  noise(0.05, { type: 'bandpass', f: 2200, q: 1.5, gain: 0.06 });
}
export function cheerCharged(superOn = false) {
  const notes = superOn ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
  for (const [i, f] of notes.entries()) tone(f, f * 1.02, 0.32, { type: 'triangle', gain: 0.11, at: i * 0.04 });
  noise(0.35, { type: 'bandpass', f: 1600, f2: 4800, q: 1.2, gain: 0.06 });
}
export function friendshipPull(superOn = false) {
  const chord = superOn ? [262, 392, 523, 659, 784, 1047, 1319] : [262, 392, 523, 659, 784, 1047];
  for (const f of chord) tone(f, f * 1.005, 0.9, { type: 'triangle', gain: 0.085 });
  tone(130, 48, 0.45, { type: 'sine', gain: 0.42 });
  noise(0.9, { type: 'highpass', f: 4500, gain: 0.09, at: 0.05 });
}
export function cheerSigh() {
  tone(380, 220, 0.32, { type: 'triangle', gain: 0.11, at: 0.18 });
  noise(0.25, { type: 'bandpass', f: 1200, f2: 500, q: 2, gain: 0.05, at: 0.22 });
}

// 🛟💬 4단계 나이스 커버 · 빈 박자 응원 합성음
export function niceCoverSfx() {
  for (const [i, f] of [659, 880, 1175, 1319].entries()) tone(f, f * 1.02, 0.22, { type: 'triangle', gain: 0.13, at: i * 0.045 });
  noise(0.18, { type: 'highpass', f: 3800, gain: 0.07, at: 0.08 });
}
export function idleCheerSfx() {
  noise(0.055, { type: 'bandpass', f: 1850, q: 1.4, gain: 0.11 });
  tone(660, 880, 0.09, { type: 'triangle', gain: 0.09, at: 0.01 });
}

// 🎬 투표 시네마틱 사운드: 남은 3·2·1초 심장박동 + 시계 틱 · 선택 시 묵직한 타격음('묻고 더블로 가'는 금빛 울림)
export function votePulse(secLeft = 3) {
  const k = Math.max(0, 4 - secLeft); // 3→1, 2→2, 1→3
  tone(68 + k * 4, 38, 0.18, { type: 'sine', gain: 0.24 + k * 0.05 });
  tone(62 + k * 4, 36, 0.15, { type: 'sine', gain: 0.17 + k * 0.04, at: 0.16 });
  noise(0.03, { type: 'bandpass', f: 1600 + k * 350, q: 2.2, gain: 0.06 + k * 0.02 });
  tone(920 + k * 140, 880 + k * 140, 0.045, { type: 'triangle', gain: 0.05 + k * 0.015 });
}
export function votePick(isDouble = false) {
  if (isDouble) {
    tone(110, 40, 0.34, { type: 'sine', gain: 0.44 });
    tone(220, 146, 0.26, { type: 'sawtooth', gain: 0.06 });
    for (const [i, f] of [587, 740, 880].entries()) tone(f, f * 1.01, 0.3, { type: 'triangle', gain: 0.09, at: 0.03 + i * 0.035 });
    noise(0.18, { type: 'bandpass', f: 1800, f2: 4200, q: 1.2, gain: 0.08, at: 0.02 });
    return;
  }
  tone(150, 72, 0.24, { type: 'sine', gain: 0.32 });
  tone(330, 330, 0.26, { type: 'triangle', gain: 0.09, at: 0.02 });
  tone(494, 494, 0.24, { type: 'sine', gain: 0.07, at: 0.05 });
  noise(0.07, { type: 'lowpass', f: 1100, gain: 0.09 });
}



