// 🎵 광장 음악(mp3 7곡 = 캐럴 4 + 새해 3, 시계로 모두 같은 곳) + 🕰️ 시계탑 정각 캐럴 종소리 (docs/dev/xmas.md 3단계 ②)
// - 곡 = public/carol/carol1~4.mp3 + newyear1~3.mp3 (64kbps 모노, 합쳐서 6.2MB, 듣는 곡만 그때그때 받음 · 한 번 받으면 브라우저에 저장)
//   '지금 시각 ÷ 7곡 전체 길이'의 나머지로 몇 번째 곡 몇 초인지 정함 → 모두 같은 곡 같은 곳(기기 시계 차이만큼만 어긋남)
// - 소리 크기: 트리 옆 25% → 광장 가장자리·선착장·산책로 12% (기존 소리 버튼 volume.js · M키 곱함) · Web Audio 음량이라 아이폰도 됨
// - 끔(바로): 🎣 낚시하기 중(body.fishing-on)·🐋 대어잡이 배에 탐(bf-aboard)·09시/대어잡이 덮개(cover-on — 이때 광장 프레임이 안 돌아서 body 클래스를 지켜봄)
//   · 🏘️ 내 집·겨울 마을(home-on — 여기도 광장 프레임이 안 돎)·마을 탁구 쉼터 관전(tt-watch)
//   · 탁구 경기(배경 '눈 오는 밤'일 때만 켬)
// - 정각 종소리는 Web Audio 합성 그대로 (시계탑 clockBakery.js)
import { SEASON_XMAS } from './flag.js';
import { FOUNTAIN } from '../campusLayout.js';
import { watchIcons } from '../emojiIcons.js';
import { registerAddon } from '../ui/plazaAddons.js';
import { onVolume, volume } from '../volume.js';
import { game, world } from '../ui/state.js';

const KEY = 'pp-xmas-carol';
// 🎶 곡 목록 (길이 d = 초, ffprobe로 잰 값 — 곡을 바꾸면 길이도 같이 고치기. 모든 사람이 같은 목록이어야 맞음)
// 캐럴과 새해 노래를 번갈아 (쉬는 시간에 잠깐 들어와도 둘 다 들리게)
const TRACKS = [
  { src: '/carol/carol1.mp3', d: 88.058776 }, // vibehorn - Magic Christmas Holiday
  { src: '/carol/newyear1.mp3', d: 74.631837 }, // tatamusic - New Year Music (644885)
  { src: '/carol/carol2.mp3', d: 66.925714 }, // nastelbom - Christmas
  { src: '/carol/newyear2.mp3', d: 175.046531 }, // ViacheslavStarostin - New Year Music (645442)
  { src: '/carol/carol3.mp3', d: 129.802449 }, // mickeyscat - Christmas Magic Bells
  { src: '/carol/newyear3.mp3', d: 119.745306 }, // Starostin - New Year Music (654071)
  { src: '/carol/carol4.mp3', d: 114.938776 }, // sub_clair - Christmas
];
const TOTAL = TRACKS.reduce((a, t) => a + t.d, 0);
const TREE_X = FOUNTAIN[0], TREE_Z = FOUNTAIN[1];
const NEAR = 6, EDGE = 34; // m: NEAR 안 = 25%, EDGE 밖(선착장·산책로 포함) = 12%, 그 사이는 조금씩
const VOL_NEAR = 0.25, VOL_EDGE = 0.12;
const VOL_MATCH = 0.12; // 탁구 경기 '눈 오는 밤' 배경 (가장자리와 같게)
const BLOCK = ['fishing-on', 'bf-aboard', 'cover-on', 'home-on', 'tt-watch']; // body에 이 중 하나라도 있으면 바로 끔
const blocked = () => BLOCK.some((c) => document.body.classList.contains(c));
const PAUSE_AFTER = 20; // 초: 이만큼 계속 꺼져 있으면 멈춤 → 다시 켤 때 시계로 다시 맞춤
const DRIFT = 1.5; // 초: 시계와 이만큼 어긋나면 다시 맞춤

let ctx = null;
let chimeBus = null; // 정각 캐럴 종소리
let enabled = true;
try { if (localStorage.getItem(KEY) === '0') enabled = false; } catch { /* 무시 */ }

let want = 0; // 지금 나야 할 크기 (0~1, 소리 버튼 곱하기 전)
let curGain = -1; // 마지막으로 넣은 음량
let offSince = 0; // 꺼진(want 0) 때부터 (performance.now 초)
let audible = false; // 지금 캐럴이 들리는 자리인지 (버튼 반짝임)
let pillBtn = null;
const subs = new Set();

// ── mp3 재생 (audio 1개 → Web Audio 음량) ──
let el = null; // <audio>
let musicGain = null;
let curTrack = -1;
let paused = true;
let checkAt = 0;

// 지금 시각이면 몇 번째 곡 몇 초?
function clockPos() {
  let t = (Date.now() / 1000) % TOTAL;
  for (let i = 0; i < TRACKS.length; i++) {
    if (t < TRACKS[i].d) return [i, t];
    t -= TRACKS[i].d;
  }
  return [0, 0];
}

function ensureEl() {
  if (el || !ensureCtx()) return el;
  el = new Audio();
  el.preload = 'auto';
  el.loop = false;
  el.setAttribute('playsinline', '');
  musicGain = ctx.createGain();
  musicGain.gain.value = 0;
  ctx.createMediaElementSource(el).connect(musicGain);
  musicGain.connect(ctx.destination);
  el.addEventListener('ended', () => { if (!paused) syncPlay(); }); // 다음 곡 (시계가 이미 다음 곡 첫머리)
  el.addEventListener('error', () => console.warn('[캐럴] 곡을 불러오지 못했어요', el?.src));
  return el;
}

// 시계에 맞춰 그 곡 그 자리부터 재생
function syncPlay() {
  if (!ensureEl()) return;
  const [i, off] = clockPos();
  const seek = () => { try { el.currentTime = Math.min(off + 0.15, TRACKS[i].d - 0.05); } catch { /* 무시 */ } };
  if (i !== curTrack) {
    curTrack = i;
    el.src = TRACKS[i].src;
    el.addEventListener('loadedmetadata', seek, { once: true });
  } else seek();
  paused = false;
  el.play()?.catch(() => { paused = true; }); // 아직 사용자가 안 눌렀으면 다음 누를 때 다시
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    chimeBus = ctx.createGain();
    chimeBus.gain.value = volume();
    chimeBus.connect(ctx.destination);
    onVolume((v) => { if (chimeBus && ctx) chimeBus.gain.setTargetAtTime(v, ctx.currentTime, 0.03); });
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12); // 미디 번호 → 주파수 (12/13 mp3로 바꿀 때 빠져서 정각 종이 오류 났던 것)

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

// 매 프레임: 원하는 크기(want) → 음량 (부드럽게) · 오래 꺼지면 멈춤 · 가끔 시계와 맞는지 확인
function apply() {
  const now = performance.now() / 1000;
  const block = blocked();
  const target = enabled && !block ? want * volume() : 0;
  if (target <= 0) { if (!offSince) offSince = now; } else offSince = 0;
  const on = target > 0;
  if (on !== audible) { audible = on; paintUI(); }
  if (!el || !ctx || ctx.state !== 'running') return;
  if (!paused && (!enabled || block || (offSince && now - offSince > PAUSE_AFTER))) {
    el.pause();
    paused = true;
  }
  if (on && paused) syncPlay();
  if (!paused && now > checkAt) { // 2초마다: 다른 곡이 됐거나 1.5초 넘게 어긋나면 다시 맞춤
    checkAt = now + 2;
    const [i, off] = clockPos();
    if (!el.seeking && el.readyState >= 2 && (i !== curTrack || Math.abs(el.currentTime - off) > DRIFT)) syncPlay();
  }
  if (Math.abs(target - curGain) > 0.002) {
    curGain = target;
    musicGain.gain.setTargetAtTime(target, ctx.currentTime, 0.25);
  }
}

function paintUI() {
  if (pillBtn) {
    pillBtn.classList.toggle('off', !enabled);
    pillBtn.classList.toggle('near', enabled && audible);
    pillBtn.title = enabled ? '광장 캐럴 켜짐 (눌러서 끄기)' : '광장 캐럴 꺼짐 (눌러서 켜기)';
    pillBtn.innerHTML = `<span data-emoji>${enabled ? '🎵' : '🔇'}</span><span class="t"> 캐럴</span>`;
  }
  for (const fn of subs) fn(enabled);
}

export const isCarolOn = () => enabled;
export function setCarolOn(on) {
  enabled = !!on;
  try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch { /* 무시 */ }
  if (enabled && want > 0 && !blocked()) syncPlay(); // 버튼 누름 = 사용자 동작이라 바로 재생 가능
  apply();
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

// 광장에서 내 자리 → 크기 (트리 옆 25% → 가장자리 12%, 그 밖 선착장·항구·산책로도 12%)
export function plazaLevel(x, z) {
  const d = Math.hypot(x - TREE_X, z - TREE_Z);
  const k = Math.min(1, Math.max(0, (d - NEAR) / (EDGE - NEAR)));
  return VOL_NEAR + (VOL_EDGE - VOL_NEAR) * k;
}

function frame(_now, p) {
  if (!pillBtn) mountButton();
  want = plazaLevel(p[0], p[1]);
  apply();
}

// 광장이 안 보일 때: 탁구 경기 중 + 배경 '눈 오는 밤'만 켬
function hidden() {
  want = game && world.arenaId === 'snow' ? VOL_MATCH : 0;
  apply();
}

if (SEASON_XMAS) {
  // 브라우저 규칙: 소리는 사용자가 한 번 누른 뒤부터 → 누를 때 (멈춰 있으면) 시작
  const unlock = () => {
    ensureCtx();
    if (enabled && want > 0 && !blocked() && (paused || el?.paused)) syncPlay();
  };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);
  // 09시·대어잡이 덮개 동안은 광장 프레임(frame/hidden)이 안 불려서 → body 클래스가 바뀌면 바로 확인
  new MutationObserver(() => apply()).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  registerAddon({
    id: 'xmas_carol',
    frame,
    hidden,
  });
}

export const xmasCarolDebug = SEASON_XMAS ? {
  get on() { return enabled; },
  get want() { return want; },
  get gain() { return curGain; },
  get track() { return curTrack; },
  get time() { return el?.currentTime; },
  get paused() { return paused; },
  get blocked() { return blocked(); },
  clockPos,
  level: plazaLevel,
  toggle: toggleCarol,
  setOn: setCarolOn,
  chime: playCarolChime,
} : null;
