// 🎵 광장 캐럴(유튜브 라이브) + 🕰️ 시계탑 정각 캐럴 종소리 (docs/dev/xmas.md 3단계 ②)
// - 캐럴 = 유튜브 라이브(YT_ID)를 화면 밖 작은 플레이어로 소리만. 라이브라서 모두 '지금 방송 중'을 들음(사람마다 몇 초 차이)
// - 소리 크기: 트리 옆 60% → 광장 가장자리 30% (기존 소리 버튼 volume.js · M키 곱함) · 아이폰은 음량 조절이 안 돼 켜기/끄기만
// - 끔: 낚시 선착장(절벽 아래)·대어잡이 부두·09시 출근 중·탁구 경기(배경 '눈 오는 밤'일 때만 켬)
// - 정각 종소리는 Web Audio 합성 그대로 (시계탑 clockBakery.js)
import { SEASON_XMAS } from './flag.js';
import { CLIFF, FOUNTAIN, onBfDock } from '../campusLayout.js';
import { watchIcons } from '../emojiIcons.js';
import { registerAddon } from '../ui/plazaAddons.js';
import { onVolume, volume } from '../volume.js';
import { game, world } from '../ui/state.js';
import { hud } from '../ui/hud.js';
import { commuteDebug } from '../games/commute/plazaCommute.js';

const KEY = 'pp-xmas-carol';
// 🔗 유튜브 라이브 주소가 바뀌면 여기 한 줄만 (https://www.youtube.com/watch?v=<이 부분>)
export const YT_ID = '4t4AQ15yj1M';
const TREE_X = FOUNTAIN[0], TREE_Z = FOUNTAIN[1];
const NEAR = 6, EDGE = 34; // m: NEAR 안 = 60%, EDGE 밖 = 30%, 그 사이는 조금씩
const VOL_NEAR = 0.6, VOL_EDGE = 0.3;
const VOL_MATCH = 0.3; // 탁구 경기 '눈 오는 밤' 배경 (경기 소리에 묻히지 않게 가장자리와 같게)
const PAUSE_AFTER = 20; // 초: 이만큼 계속 꺼져 있으면 멈춤(데이터·CPU 아끼기) → 다시 켤 때 방송 '지금'으로 점프

let ctx = null;
let chimeBus = null; // 정각 캐럴 종소리
let enabled = true;
try { if (localStorage.getItem(KEY) === '0') enabled = false; } catch { /* 무시 */ }

let want = 0; // 지금 나야 할 크기 (0~1, 소리 버튼 곱하기 전)
let curVol = -1; // 유튜브에 마지막으로 넣은 음량 (0~100)
let offSince = 0; // 꺼진(want 0) 때부터 (performance.now 초)
let audible = false; // 지금 캐럴이 들리는 자리인지 (버튼 반짝임)
let pillBtn = null;
const subs = new Set();

// ── 유튜브 플레이어 ──
let yt = null; // YT.Player
let ytReady = false;
let ytLoading = false;
let ytErr = 0; // 오류 번호 (101·150 = 다른 사이트 재생 막힘)
let paused = true; // 우리가 멈춰 둔 상태(방송 '지금'으로 점프 필요)

function loadYT() {
  if (ytLoading || yt) return;
  ytLoading = true;
  // iframe을 직접 만듦: 사이트 전체가 Referrer-Policy no-referrer라서, 유튜브가 요구하는 출처 정보를 이 iframe에만 보냄
  const box = document.createElement('div');
  box.id = 'xmas-carol-yt';
  box.setAttribute('aria-hidden', 'true');
  box.style.cssText = 'position:fixed;left:0;bottom:0;width:200px;height:200px;opacity:0;pointer-events:none;z-index:-1;overflow:hidden';
  const f = document.createElement('iframe');
  f.id = 'xmas-carol-yt-frame';
  f.width = '200'; f.height = '200';
  f.allow = 'autoplay; encrypted-media';
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.tabIndex = -1;
  f.src = `https://www.youtube.com/embed/${YT_ID}?enablejsapi=1&controls=0&disablekb=1&playsinline=1&rel=0&origin=${encodeURIComponent(location.origin)}`;
  box.appendChild(f);
  document.body.appendChild(box);
  const make = () => {
    yt = new window.YT.Player('xmas-carol-yt-frame', {
      events: {
        onReady: () => { ytReady = true; curVol = -1; yt.setVolume(0); paused = true; },
        onError: (e) => {
          ytErr = e?.data || 1;
          console.warn('[캐럴] 유튜브 오류', ytErr);
          if (ytErr === 101 || ytErr === 150 || ytErr === 153) hud.toast('🎵 이 유튜브 캐럴은 다른 사이트에서 재생이 막혀 있어요', 3200);
        },
      },
    });
  };
  if (window.YT?.Player) { make(); return; }
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { prev?.(); make(); };
  const sc = document.createElement('script');
  sc.src = 'https://www.youtube.com/iframe_api';
  sc.async = true;
  sc.onerror = () => { ytLoading = false; console.warn('[캐럴] 유튜브를 불러오지 못했어요(인터넷에서 막혔을 수 있음)'); };
  document.head.appendChild(sc);
}

// 방송 '지금' 부분으로 점프해서 재생 (라이브가 아니면 시계로 모두 같은 곳)
function playNow() {
  if (!ytReady || ytErr) return;
  try {
    const live = yt.getVideoData?.()?.isLive;
    const dur = yt.getDuration?.() || 0;
    if (live) yt.seekTo(dur + 60, true); // 라이브: 끝(= 지금)으로
    else if (dur > 10) yt.seekTo((Date.now() / 1000) % dur, true);
    yt.playVideo();
    paused = false;
  } catch { /* 무시 */ }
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

// 매 프레임: 원하는 크기(want)를 유튜브 음량으로 (부드럽게 · 바뀔 때만 보냄)
function apply() {
  const now = performance.now() / 1000;
  const target = enabled ? want * volume() : 0;
  if (target <= 0) { if (!offSince) offSince = now; } else offSince = 0;
  const on = target > 0;
  if (on !== audible) { audible = on; paintUI(); }
  if (!ytReady || ytErr) return;
  // 오래 꺼져 있었거나 캐럴 끔 → 멈춤
  if (!paused && (!enabled || (offSince && now - offSince > PAUSE_AFTER))) {
    try { yt.pauseVideo(); } catch { /* 무시 */ }
    paused = true;
  }
  if (on && paused) playNow();
  const goal = Math.round(target * 100);
  const v = curVol < 0 ? goal : Math.round(curVol + (goal - curVol) * 0.12 + Math.sign(goal - curVol) * 0.5);
  const nv = Math.max(0, Math.min(100, Math.abs(goal - v) <= 1 ? goal : v));
  if (nv !== curVol) {
    curVol = nv;
    try { yt.setVolume(nv); if (nv > 0 && yt.isMuted?.()) yt.unMute(); } catch { /* 무시 */ }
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
  if (enabled) { loadYT(); if (ytReady && want > 0) playNow(); } // 버튼 누름 = 사용자 동작이라 바로 재생 가능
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

// 광장에서 내 자리 → 크기 (트리 옆 60% → 가장자리 30%, 선착장·부두·09시 = 0)
export function plazaLevel(x, z) {
  if (z > CLIFF.face || onBfDock(x, z)) return 0; // 낚시 선착장(절벽 아래)·대어잡이 부두
  const d = Math.hypot(x - TREE_X, z - TREE_Z);
  const k = Math.min(1, Math.max(0, (d - NEAR) / (EDGE - NEAR)));
  return VOL_NEAR + (VOL_EDGE - VOL_NEAR) * k;
}

function frame(_now, p) {
  if (!pillBtn) mountButton();
  want = commuteDebug.playing ? 0 : plazaLevel(p[0], p[1]);
  apply();
}

// 광장이 안 보일 때: 탁구 경기 중 + 배경 '눈 오는 밤'만 켬
function hidden() {
  want = game && world.arenaId === 'snow' ? VOL_MATCH : 0;
  apply();
}

if (SEASON_XMAS) {
  // 브라우저 규칙: 소리는 사용자가 한 번 누른 뒤부터 → 누를 때마다 (아직이면) 불러오고 재생
  const unlock = () => {
    ensureCtx();
    if (!enabled) return;
    loadYT();
    if (ytReady && !ytErr && want > 0) {
      try {
        if (yt.isMuted?.()) yt.unMute();
        if (yt.getPlayerState?.() !== 1) playNow();
      } catch { /* 무시 */ }
    }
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
  get want() { return want; },
  get vol() { return curVol; },
  get ready() { return ytReady; },
  get err() { return ytErr; },
  get state() { return yt?.getPlayerState?.(); },
  level: plazaLevel,
  toggle: toggleCarol,
  setOn: setCarolOn,
  chime: playCarolChime,
} : null;
