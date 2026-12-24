// 링크 접속 시 겨울·산타 3종 랜덤 시네마틱 대기·인트로 화면 (뒤에서 3D 광장 로딩·안정화)
// - 처음 접속(새 세션, 약 2.85초): 🏓 탁구 / 🎣 낚시(핑퐁 고래) / 🚗 09시(기본 로드스터 vs 대형 버스) 중
//   직전에 본 것과 겹치지 않게 랜덤 재생 → 겨울 눈 내리는 '준비하시고, 스매시!' 로고 등장
//   · 자동 로그인 완료: "아무 곳이나 클릭해서 입장" → 클릭 시 소리 켜짐 + 광장 전경에서 내 캐릭터로 카메라 내려오기
//   · 비로그인: 클릭 없이 자동으로 광장 전경 + 로그인 화면 전환
// - 같은 세션 새로고침: 겨울 로고 짧은 로딩(약 0.85초) 후 클릭 없이 바로 입장
// - 그림은 일꾼(entryWorker.js, 그림 자체는 entryDraw.js)이 따로 그림 → 본 화면이 광장을 짓느라 멈춰도 안 끊김 (12/24). 못 쓰는 브라우저는 예전처럼 여기서 직접
// - 입장 전에 광장 전체를 미리 준비(plazaWarm.js) — 막대는 실제로 끝난 만큼
// - URL 시험용: ?intro=pingpong | fish | commute | 1 | short | 0
import { initAudio, playUI } from '../audio.js';
import { clamp, drawEntry, easeOut } from './entryDraw.js';

const SEEN_KEY = 'smash-intro-seen';
const LAST_SCENE_KEY = 'smash-intro-last';
const SCENES = ['pingpong', 'fish', 'commute'];
const STATUS_MSG = {
  pingpong: ['광장에 눈 치우는 중…', '산타 모자 챙기는 중…'],
  fish: ['선착장 낚싯대 챙기는 중…', '핑퐁 고래 부르는 중…'],
  commute: ['출근길 눈길 확인 중…', '09시 지각 막는 중…'],
};

const WARM_FRAMES = 4; // 가림막 뒤에서 미리 그려 둘 3D 프레임 수 (첫 프레임 '툭' 방지)
const FULL_WIPE_AT = 2.18; // 이 시각부터 뒤 3D를 그려 봄 (2.2초 시네마틱 구간 60fps 보장)
const FULL_MIN_DUR = 2.85; // 풀 인트로 최소 길이(초)
const SHORT_MIN_DUR = 0.85; // 새로고침 최소 길이(초)
const LOGIN_HOLD = 0.32; // 비로그인 자동 전환 전 100% 잠깐 보여 주는 시간(초)
const FULL_MAX_WAIT = 12; // 네트워크·소품이 아주 느려도 무한 대기 방지 상한(초)
const SHORT_MAX_WAIT = 10;
const WORKER_WAIT = 700; // 일꾼이 첫 장면을 그릴 때까지 광장 짓기를 미루는 상한(ms)

function pickNonRepeatingScene() {
  let last = '';
  try { last = localStorage.getItem(LAST_SCENE_KEY) || ''; } catch { /* 무시 */ }
  const pool = SCENES.filter((s) => s !== last);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || SCENES[0];
  try { localStorage.setItem(LAST_SCENE_KEY, chosen); } catch { /* 무시 */ }
  return chosen;
}

function detectConfig() {
  const q = (new URLSearchParams(location.search).get('intro') || '').toLowerCase();
  if (q === '0') return { mode: 'skip', scene: 'pingpong' };
  if (SCENES.includes(q)) return { mode: 'full', scene: q };
  if (q === '1' || q === 'full') return { mode: 'full', scene: pickNonRepeatingScene() };
  if (q === 'short') return { mode: 'short', scene: 'pingpong' };
  let seen = false;
  try { seen = !!sessionStorage.getItem(SEEN_KEY); } catch { /* 무시 */ }
  if (seen) return { mode: 'short', scene: 'pingpong' };
  return { mode: 'full', scene: pickNonRepeatingScene() };
}

const el = () => document.getElementById('entry-splash');
const cvEl = () => document.getElementById('entry-cv');
const uiEl = () => document.getElementById('entry-ui');
const logoEl = () => document.getElementById('entry-logo');
const barWrapEl = () => document.getElementById('entry-bar-wrap');
const barFillEl = () => document.getElementById('entry-bar-fill');
const statusEl = () => document.getElementById('entry-status');
const enterEl = () => document.getElementById('entry-enter');

const CFG = detectConfig();
const S = {
  mode: CFG.mode,
  scene: CFG.scene,
  active: false,
  fading: false,
  started: false,
  t0: 0,
  elapsed: 0,
  authDone: false,
  authResult: '',
  plazaReady: false,
  prep: 0, // 광장 통째 준비 진행 (0~1, plazaWarm.js)
  prepDone: false,
  waited: 0, // 기다린 시간(초) — 탭을 다녀온 동안은 안 셈
  last: 0,
  shown: 0, // 막대에 보여 준 % (뒤로 안 감)
  warmFrames: 0,
  titleShown: false,
  canClick: false,
  autoAt: 0,
  entered: false,
  onEnter: null,
  raf: 0,
  ctx: null,
  worker: null,
  boot: false, // 일꾼이 첫 장면을 그리는 중 (광장 짓기를 잠깐 미룸)
  w: 1,
  h: 1,
};

const canvasSize = (cv) => {
  const r = cv.getBoundingClientRect();
  S.w = Math.max(1, r.width || innerWidth);
  S.h = Math.max(1, r.height || innerHeight);
  return Math.min(2, window.devicePixelRatio || 1);
};
function resizeCanvas() {
  const cv = cvEl();
  if (!cv) return;
  const dpr = canvasSize(cv);
  if (S.worker) { S.worker.postMessage({ size: [S.w, S.h, dpr] }); return; }
  cv.width = Math.round(S.w * dpr);
  cv.height = Math.round(S.h * dpr);
  S.ctx = cv.getContext('2d');
  if (S.ctx) S.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ───────── 그림 일꾼 ─────────
function startWorker() {
  const cv = cvEl();
  if (!cv?.transferControlToOffscreen || typeof Worker === 'undefined' || /[?&]introworker=0/.test(location.search)) return false; // ?introworker=0 = 예전 방식 (비교용)
  let wk;
  try { wk = new Worker(new URL('./entryWorker.js', import.meta.url), { type: 'module' }); } catch { return false; }
  const dpr = canvasSize(cv);
  const off = cv.transferControlToOffscreen();
  S.worker = wk; S.boot = true;
  // 첫 장면이 화면에 나온 뒤(2프레임) 광장 짓기 시작. 이미 광장이 다 지어졌으면 그대로
  const go = () => { if (S.boot) requestAnimationFrame(() => requestAnimationFrame(() => { S.boot = false; })); };
  wk.onmessage = ({ data }) => { if (data.t0) { S.t0 = data.t0 - performance.timeOrigin; go(); } };
  // 일꾼을 못 받았으면: 새 캔버스로 바꿔 예전처럼 직접 그림
  wk.onerror = (e) => {
    if (S.worker !== wk) return;
    console.warn('[로딩 그림 일꾼]', e.message || e);
    wk.terminate(); S.worker = null; S.boot = false;
    const n = cv.cloneNode(false); cv.replaceWith(n);
    if (S.active) resizeCanvas();
  };
  wk.postMessage({ cv: off, w: S.w, h: S.h, dpr, mode: S.mode, scene: S.scene }, [off]);
  setTimeout(() => { S.boot = false; }, WORKER_WAIT);
  return true;
}

// ───────── 상태 전환 & 입장 처리 ─────────
function isBackendReady() {
  const maxWait = S.mode === 'short' ? SHORT_MAX_WAIT : FULL_MAX_WAIT;
  if (S.waited >= maxWait) return S.authDone;
  return S.authDone && S.plazaReady && S.prepDone && S.warmFrames >= WARM_FRAMES;
}
// 실제로 끝난 만큼 (0~1): 로그인 · 소품 모델 · 광장 통째 준비 · 첫 장면 그려 보기
const realProgress = () => (S.authDone ? 0.1 : 0) + (S.plazaReady ? 0.1 : 0) + 0.65 * S.prep + 0.15 * Math.min(1, S.warmFrames / WARM_FRAMES);
// 막대: 최소 시간(minP)과 실제 진행 중 느린 쪽. 다 됐으면 100%. 뒤로는 안 감
function setBar(minP, ready) {
  const p = ready ? easeOut(minP) : Math.min(0.96, easeOut(minP), 0.12 + 0.84 * realProgress());
  S.shown = Math.max(S.shown, Math.round(p * 100));
  if (barFillEl()) barFillEl().style.transform = `translateX(${S.shown - 100}%)`;
  return S.shown;
}

function showTitleUI() {
  if (S.titleShown) return;
  S.titleShown = true;
  uiEl()?.classList.remove('hidden');
  const lg = logoEl();
  if (lg) {
    lg.classList.remove('entry-slam');
    void lg.offsetWidth;
    lg.classList.add('entry-slam');
  }
}

function markSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* 무시 */ }
}

function dismiss(withSound) {
  if (S.entered) return;
  S.entered = true;
  S.fading = true;
  S.canClick = false;
  markSeen();
  if (withSound) {
    initAudio();
    playUI('enter');
  }
  const cb = S.onEnter;
  S.onEnter = null;
  cb?.(S.authResult);

  const root = el();
  if (root) {
    root.classList.remove('can-enter');
    root.classList.add('out');
    setTimeout(() => {
      S.active = false;
      S.fading = false;
      cancelAnimationFrame(S.raf);
      root.classList.add('hidden');
      root.classList.remove('out');
      const cv = cvEl();
      if (S.worker) { S.worker.terminate(); S.worker = null; cv?.remove(); }
      else if (cv) { cv.width = 1; cv.height = 1; }
    }, 480);
  } else {
    S.active = false;
    S.fading = false;
    cancelAnimationFrame(S.raf);
  }
}

function tick(now) {
  if (!S.active) return;
  const dt = Math.min(0.25, (now - (S.last || now)) / 1000);
  S.last = now;
  if (S.started) S.waited += dt;
  if (!S.t0) { if (S.worker && S.boot) { S.raf = requestAnimationFrame(tick); return; } S.t0 = now; }
  const elapsed = Math.max(0, (now - S.t0) / 1000);
  S.elapsed = elapsed;

  if (S.ctx) drawEntry(S.ctx, S.w, S.h, elapsed, S.mode, S.scene);

  if (S.mode === 'short') {
    showTitleUI();
    const minP = clamp(elapsed / SHORT_MIN_DUR, 0, 1);
    const ready = isBackendReady();
    setBar(minP, ready);
    if (statusEl()) statusEl().textContent = ready ? '준비 끝!' : '광장으로 돌아가는 중…';
    if (minP >= 1 && ready) { dismiss(false); return; }
  } else {
    if (elapsed >= 2.16) showTitleUI();
    if (S.titleShown && !S.canClick) {
      const minP = clamp((elapsed - 2.16) / (FULL_MIN_DUR - 2.16), 0, 1);
      const ready = isBackendReady();
      const pct = setBar(minP, ready);
      if (statusEl()) {
        const msgs = STATUS_MSG[S.scene] || STATUS_MSG.pingpong;
        statusEl().textContent = pct >= 100 ? '준비 끝!' : pct >= 55 ? msgs[1] : msgs[0];
      }
      if (minP >= 1 && ready) {
        if (S.authResult === 'ok') {
          S.canClick = true;
          barWrapEl()?.classList.add('hidden');
          enterEl()?.classList.remove('hidden');
          el()?.classList.add('can-enter');
        } else {
          if (!S.autoAt) S.autoAt = elapsed;
          if (elapsed - S.autoAt >= LOGIN_HOLD) { dismiss(false); return; }
        }
      }
    }
  }

  S.raf = requestAnimationFrame(tick);
}

function handleEnterClick(e) {
  if (!S.canClick || S.entered) return;
  e?.preventDefault?.();
  dismiss(true);
}

function handleEnterKey(e) {
  if (!S.canClick || S.entered) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    dismiss(true);
  }
}

window.addEventListener('resize', () => { if (S.active) resizeCanvas(); });

// ───────── 공개 API (main.js에서 연결) ─────────
export const entrySplash = {
  get active() { return S.active; },
  get mode() { return S.mode; },

  init(onEnter) {
    S.onEnter = onEnter;
    const root = el();
    if (S.mode === 'skip' || !root) {
      root?.classList.add('hidden');
      S.active = false;
      return;
    }
    S.active = true;
    root.classList.remove('hidden', 'out', 'can-enter');
    if (startWorker()) S.raf = requestAnimationFrame(tick); // 광장 짓기 전부터 바로 재생
    else {
      resizeCanvas();
      if (S.ctx) drawEntry(S.ctx, S.w, S.h, 0, 'short'); // 광장을 짓는 동안 보일 첫 장면
    }
    root.addEventListener('click', handleEnterClick);
    window.addEventListener('keydown', handleEnterKey);
  },

  // 광장을 다 지은 뒤 (첫 3D 프레임 끝). 일꾼이 있으면 그림은 이미 돌고 있음
  start() {
    if (!S.active || S.started) return;
    S.started = true;
    if (S.worker) return;
    S.t0 = 0;
    S.raf = requestAnimationFrame(tick);
  },

  setAuthDone(r) {
    S.authDone = true;
    S.authResult = r;
    if (S.mode === 'skip' && !S.entered) {
      S.entered = true;
      const cb = S.onEnter;
      S.onEnter = null;
      cb?.(r);
    }
  },

  setPlazaReady() {
    S.plazaReady = true;
  },

  // 광장 통째 준비(plazaWarm.js) 진행
  setPrep(k) { S.prep = Math.max(S.prep, k); if (k >= 1) S.prepDone = true; },
  // 지금 3D를 그려 봐도 되나 (시네마틱이 한창일 때는 안 됨)
  get canDraw3D() { return S.mode !== 'full' || S.elapsed >= FULL_WIPE_AT; },

  markWarmFrame() {
    if (S.active && !S.fading && S.authDone) S.warmFrames++;
  },

  pause3D() {
    if (!S.active || S.fading) return false;
    if (S.boot) return true; // 로딩 그림이 먼저 나온 뒤에 광장 짓기
    if (!S.started) return false;
    if (S.mode === 'full' && S.elapsed < FULL_WIPE_AT) return true;
    if (!S.prepDone && S.waited < (S.mode === 'short' ? SHORT_MAX_WAIT : FULL_MAX_WAIT)) return true; // 광장 통째 준비 중
    if (S.warmFrames >= WARM_FRAMES && S.authDone && S.plazaReady) return true;
    return false;
  },
};

export const entryDebug = {
  get state() {
    return {
      mode: S.mode, scene: S.scene, active: S.active, elapsed: +S.elapsed.toFixed(2),
      authDone: S.authDone, authResult: S.authResult, plazaReady: S.plazaReady, prep: +S.prep.toFixed(2), prepDone: S.prepDone, worker: !!S.worker, warmFrames: S.warmFrames, canClick: S.canClick,
    };
  },
  dismiss: () => dismiss(false),
};
