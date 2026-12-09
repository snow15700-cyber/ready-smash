// 🎵 트리 주변 캐럴 오르골 + 🕰️ 시계탑 정각 캐럴 종소리 (docs/dev/xmas.md 3단계)
// - Web Audio 100% 실시간 합성 (외부 음원 0KB, 저작권 무료 캐럴 2곡 순환: 징글벨 · 고요한 밤)
// - 트리(FOUNTAIN = [0, 2]) 반경 12m 안에서만 거리에 비례해 은은하게 재생 (밖에서는 부하 0%)
// - 기존 소리 버튼(volume.js · M키) 연동 + 광장/트리 창 오르골 ON/OFF 토글
import { SEASON_XMAS } from './flag.js';
import { FOUNTAIN } from '../campusLayout.js';
import { watchIcons } from '../emojiIcons.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { onVolume, volume } from '../volume.js';

const KEY = 'pp-xmas-carol';
const TREE_X = FOUNTAIN[0], TREE_Z = FOUNTAIN[1];
const RADIUS = 12; // m

// MIDI 번호 → 주파수(Hz)
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 곡 1: 징글벨 (Jingle Bells, C장조, 밝고 경쾌한 오르골) — [멜로디 MIDI(0=쉼표), 박자, 화음 MIDI(선택)]
const JINGLE_BELLS = {
  name: '징글벨',
  beat: 0.34,
  notes: [
    [76, 1, 60], [76, 1, 0], [76, 2, 64],
    [76, 1, 60], [76, 1, 0], [76, 2, 64],
    [76, 1, 60], [79, 1, 0], [72, 1.5, 64], [74, 0.5, 0], [76, 4, 60],
    [77, 1, 65], [77, 1, 0], [77, 1.5, 69], [77, 0.5, 0],
    [77, 1, 60], [76, 1, 0], [76, 1, 64], [76, 0.5, 0], [76, 0.5, 0],
    [76, 1, 62], [74, 1, 0], [74, 1, 67], [76, 1, 0], [74, 2, 62], [79, 2, 67],
    [76, 1, 60], [76, 1, 0], [76, 2, 64],
    [76, 1, 60], [76, 1, 0], [76, 2, 64],
    [76, 1, 60], [79, 1, 0], [72, 1.5, 64], [74, 0.5, 0], [76, 4, 60],
    [77, 1, 65], [77, 1, 0], [77, 1.5, 69], [77, 0.5, 0],
    [77, 1, 60], [76, 1, 0], [76, 1, 64], [76, 0.5, 0], [76, 0.5, 0],
    [79, 1, 67], [79, 1, 0], [77, 1, 65], [74, 1, 62], [72, 4, 60],
    [0, 5, 0],
  ],
};

// 곡 2: 고요한 밤 (Silent Night, C장조 3/4, 따뜻하고 잔잔한 오르골)
const SILENT_NIGHT = {
  name: '고요한 밤',
  beat: 0.48,
  notes: [
    [79, 1.5, 60], [81, 0.5, 0], [79, 1, 64], [76, 3, 60],
    [79, 1.5, 60], [81, 0.5, 0], [79, 1, 64], [76, 3, 60],
    [86, 2, 67], [86, 1, 62], [83, 3, 67],
    [84, 2, 60], [84, 1, 64], [79, 3, 60],
    [81, 2, 65], [81, 1, 69], [84, 1.5, 65], [83, 0.5, 0], [81, 1, 69],
    [79, 1.5, 60], [81, 0.5, 0], [79, 1, 64], [76, 3, 60],
    [86, 2, 67], [86, 1, 62], [89, 1.5, 67], [86, 0.5, 0], [83, 1, 62],
    [84, 3, 60], [88, 3, 64],
    [84, 1.5, 60], [79, 0.5, 0], [76, 1, 64], [79, 1.5, 67], [77, 0.5, 0], [74, 1, 62],
    [72, 4.5, 60],
    [0, 5, 0],
  ],
};

const SONGS = [JINGLE_BELLS, SILENT_NIGHT];

let ctx = null;
let bus = null; // 거리 감쇄 × 볼륨 × ON/OFF
let chimeBus = null; // 정각 캐럴 종소리 (거리 감쇄와 독립)
let enabled = true;
try { if (localStorage.getItem(KEY) === '0') enabled = false; } catch { /* 무시 */ }

let songIdx = 0;
let noteIdx = 0;
let nextAt = 0;
let curAtt = 0;
let nearTree = false;
let pillBtn = null;
const subs = new Set();

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(ctx.destination);
    chimeBus = ctx.createGain();
    chimeBus.gain.value = volume();
    chimeBus.connect(ctx.destination);
    onVolume((v) => {
      if (chimeBus && ctx) chimeBus.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
      updateGain();
    });
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// 맑은 오르골 음 1개 합성 (사인 기본음 + 2배음 + 4배음 반짝임)
function pluck(dest, when, midi, amp = 0.14, decay = 1.15) {
  if (!ctx || !dest || !midi) return;
  const f = hz(midi);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(amp, when + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  g.connect(dest);

  const o1 = ctx.createOscillator();
  o1.type = 'sine';
  o1.frequency.setValueAtTime(f, when);
  o1.connect(g);
  o1.start(when);
  o1.stop(when + decay + 0.04);

  // 2배음 (오르골 특유의 맑은 배음)
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.0001, when);
  g2.gain.linearRampToValueAtTime(amp * 0.24, when + 0.004);
  g2.gain.exponentialRampToValueAtTime(0.0001, when + decay * 0.45);
  g2.connect(dest);
  const o2 = ctx.createOscillator();
  o2.type = 'triangle';
  o2.frequency.setValueAtTime(f * 2, when);
  o2.connect(g2);
  o2.start(when);
  o2.stop(when + decay * 0.5);

  // 4배음 (아주 짧은 금속 팅김)
  const g3 = ctx.createGain();
  g3.gain.setValueAtTime(0.0001, when);
  g3.gain.linearRampToValueAtTime(amp * 0.07, when + 0.002);
  g3.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
  g3.connect(dest);
  const o3 = ctx.createOscillator();
  o3.type = 'sine';
  o3.frequency.setValueAtTime(f * 4.01, when);
  o3.connect(g3);
  o3.start(when);
  o3.stop(when + 0.14);
}

// 🕰️ 시계탑 정각 캐럴 종소리 (징글벨 모티프 반짝임, 약 2.6초)
export function playCarolChime(vol = 1) {
  if (!SEASON_XMAS) return;
  const v = volume();
  if (v <= 0) return;
  const ac = ensureCtx();
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime + 0.02;
  const a = 0.22 * Math.max(0.2, Math.min(1, vol));
  // E5-E5-E5 · E5-G5-C5-D5-E5 + 마지막 화음 C6
  const motif = [
    [0.00, 76, 0.9, 1.0],
    [0.24, 76, 0.9, 1.0],
    [0.48, 76, 1.2, 1.1],
    [0.92, 76, 0.9, 1.0],
    [1.16, 79, 0.9, 1.0],
    [1.40, 72, 1.1, 1.0],
    [1.68, 74, 0.8, 0.9],
    [1.92, 76, 1.8, 1.15],
    [1.92, 84, 2.0, 0.65],
    [1.92, 72, 1.8, 0.55],
  ];
  for (const [dt, midi, dec, k] of motif) {
    pluck(chimeBus, t0 + dt, midi, a * k, dec);
  }
}

function updateGain() {
  if (!bus || !ctx) return;
  const target = enabled && nearTree ? curAtt * volume() * 0.85 : 0;
  bus.gain.setTargetAtTime(target, ctx.currentTime, 0.18);
}

function paintUI() {
  if (pillBtn) {
    pillBtn.classList.toggle('off', !enabled);
    pillBtn.classList.toggle('near', enabled && nearTree);
    pillBtn.title = enabled ? '트리 캐럴 오르골 켜짐 (눌러서 끄기)' : '트리 캐럴 오르골 꺼짐 (눌러서 켜기)';
    pillBtn.innerHTML = `<span data-emoji>${enabled ? '🎵' : '🔇'}</span><span class="t"> 캐럴</span>`;
  }
  for (const fn of subs) fn(enabled);
}

export const isCarolOn = () => enabled;
export function setCarolOn(on) {
  enabled = !!on;
  try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch { /* 무시 */ }
  if (enabled) ensureCtx();
  updateGain();
  paintUI();
}
export function toggleCarol() { setCarolOn(!enabled); }
export function onCarolToggle(fn) { subs.add(fn); fn(enabled); return () => subs.delete(fn); }

function mountButton() {
  if (pillBtn) return;
  const top = document.querySelector('#plaza-ui .pz-top');
  if (!top) return;
  const btn = document.createElement('button');
  btn.id = 'pz-xmas-carol';
  btn.type = 'button';
  btn.className = 'pz-pill pz-xmas-carol';
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleCarol();
    btn.blur();
  });
  const snd = document.getElementById('pz-snd');
  if (snd && snd.parentNode === top) snd.insertAdjacentElement('afterend', btn);
  else top.appendChild(btn);
  pillBtn = btn;
  watchIcons(btn);
  paintUI();
}

function frame(_now, p) {
  if (!pillBtn) mountButton();
  const dist = Math.hypot(p[0] - TREE_X, p[1] - TREE_Z);
  const isNear = dist < RADIUS;
  curAtt = isNear ? Math.pow(1 - dist / RADIUS, 1.35) : 0;
  if (isNear !== nearTree) {
    nearTree = isNear;
    paintUI();
  }
  if (!enabled || !isNear || volume() <= 0) {
    if (bus && ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.18);
    nextAt = 0;
    return;
  }
  if (!ctx || ctx.state !== 'running') return;
  updateGain();

  const tNow = ctx.currentTime;
  if (!nextAt || nextAt < tNow - 0.5) nextAt = tNow + 0.08;
  // 최대 0.35초 앞까지 미리 예약 (부드러운 박자 + 프레임 드랍 영향 없음)
  while (nextAt < tNow + 0.35) {
    const song = SONGS[songIdx];
    const [mel, beats, bass] = song.notes[noteIdx];
    const dur = beats * song.beat;
    if (mel) pluck(bus, nextAt, mel, 0.14, Math.min(1.5, dur * 1.65 + 0.35));
    if (bass) pluck(bus, nextAt, bass, 0.065, Math.min(1.6, dur * 1.8 + 0.4));
    nextAt += dur;
    noteIdx++;
    if (noteIdx >= song.notes.length) {
      noteIdx = 0;
      songIdx = (songIdx + 1) % SONGS.length;
    }
  }
}

function hidden() {
  nearTree = false;
  curAtt = 0;
  nextAt = 0;
  if (bus && ctx) bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
}

if (SEASON_XMAS) {
  const unlock = () => {
    ensureCtx();
    removeEventListener('pointerdown', unlock);
    removeEventListener('keydown', unlock);
  };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  registerAddon({
    id: 'xmas_carol',
    frame,
    hidden,
  });
}

export const xmasCarolDebug = SEASON_XMAS ? {
  get on() { return enabled; },
  get near() { return nearTree; },
  get att() { return curAtt; },
  get song() { return SONGS[songIdx].name; },
  toggle: toggleCarol,
  setOn: setCarolOn,
  chime: playCarolChime,
} : null;
