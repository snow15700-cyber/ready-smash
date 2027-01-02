// 🚪 접속 화면 (docs/dev/entry.md): 첫 연출 + 로딩이 하나로. 뒤에서 자동 로그인·광장(또는 내 집) 준비를 끝낸 뒤 들어감
// - 그림 두 가지(1안 '공이 깨우는 곳' · 2안 '공 하나, 선 하나')를 접속할 때마다 아무거나, 각각 광장용·집용 (✅ 12/25 사용자)
// - 공이 닿는 5곳 = 준비 5단계 (실제로 끝난 만큼). 처음 접속 = 다 되면 눌러서 들어감 · 새로고침 = 마지막 한 번만 튀고 저절로 · 로그인 안 됨 = 저절로 로그인 화면
// - 그림은 일꾼(entryWorker.js → entryShow.js)이 따로 그림 → 본 화면이 광장을 짓느라 멈춰도 안 끊김. 못 쓰는 브라우저는 여기서 직접
// - 휴대폰: 세워 들면 세로로 찍은 그림(xp-·np-), 눕히면 PC 그림. ?hud=old는 예전 파란 화면
// - 시험: ?intro=0(건너뛰기) | 1(처음 접속) | short(새로고침) · ?entry=1|2(그림 고르기) · ?start=home|plaza · ?sky=evening 등 · ?introworker=0
import { entryLog, estep, pmark } from '../perfProbe.js';
import { initAudio, playDoor, playHit, playUI } from '../audio.js';
import { lastNick } from '../account.js';
import { kstMinutes, phaseAt } from '../plazaSky.js';
import { SEASON_WINTER, SEASON_XMAS } from '../xmas/flag.js';
import { ISLE } from '../games/island/flag.js';
import SPOT from '../../scripts/entry-spots.json';
import { createShow, GO, N } from './entryShow.js';
import { drawTitleBg } from './entryDraw.js';
import { funLine } from './funLines.js';
import { homePic } from './entryPics.js';
import { QUIET } from './quietHud.js';
import { QUIET_M } from './state.js';
import { SOLO } from '../solo/flag.js';

const Q = new URLSearchParams(location.search);
const SEEN_KEY = 'smash-intro-seen';
const PHASES = ['morning', 'noon', 'afternoon', 'sunset', 'evening', 'night'];
const MSG = {
  plaza: SEASON_XMAS ? ['탁구대를 펴는 중', '빵 굽는 중', '트리에 불 켜는 중', '모닥불 피우는 중', '거의 다 왔어요'] : SEASON_WINTER ? ['탁구대를 펴는 중', '빵 굽는 중', '분수 트는 중', '모닥불 피우는 중', '거의 다 왔어요'] : ['탁구대를 펴는 중', '빵 굽는 중', '트로피 닦는 중', '분수 트는 중', '거의 다 왔어요'],
  home: ['마당 쓰는 중', '문 앞 눈 치우는 중', '방 데우는 중', '불 켜는 중', '거의 다 왔어요'],
};
const TALL = SEASON_XMAS ? ['탁구대를 펴는 중', '트로피 닦는 중', '트리에 불 켜는 중', '시계 맞추는 중', '거의 다 왔어요'] : ['탁구대를 펴는 중', '트로피 닦는 중', '시계 맞추는 중', '분수 트는 중', '거의 다 왔어요']; // 📱 세로 그림에 보이는 것
if (ISLE) { // 🏗️ 새 광장 섬 그림에 보이는 순서 (scripts/entry-spots.json isle·isleP)
  const [a, , , , z] = MSG.plaza, last = SEASON_XMAS ? '트리에 불 켜는 중' : '분수 트는 중', gacha = '뽑기 기계 채우는 중';
  MSG.plaza = [a, '빵 굽는 중', gacha, last, z]; TALL.splice(0, 5, a, gacha, '시계 맞추는 중', last, z);
}
if (SOLO) MSG.plaza = ['탁구대를 펴는 중', '공 꺼내는 중', '빵 굽는 중', '불 켜는 중', '거의 다 왔어요']; // 🏓 탁구만 여는 입구: 광장 그림 없는 2안만
const READY = '아무 곳이나 눌러 들어가기';
const WARM_FRAMES = 4; // 가림막 뒤에서 미리 그려 둘 3D 프레임 수 (첫 프레임 '툭' 방지)
const OLD_MIN = 0.85; // 예전 파란 화면 최소 길이(초)
const MAX_WAIT = 12, HOME_MAX = 40; // 아주 느려도 이만큼 기다리면(초): 광장은 그냥 들어감 · 집은 광장으로 바꿈
const WORKER_WAIT = 700; // 일꾼이 첫 장면을 그릴 때까지 광장 짓기를 미루는 상한(ms)

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mode = (() => {
  const q = Q.get('intro');
  if (q === '0') return 'skip';
  if (q === '1') return 'full';
  if (q === 'short') return 'short';
  try { return sessionStorage.getItem(SEEN_KEY) ? 'short' : 'full'; } catch { return 'full'; }
})();

const S = {
  mode, old: !QUIET && !QUIET_M, at: 'plaza', v: 1, active: false, fading: false, started: false, entered: false, canClick: false,
  authDone: false, authResult: '', plazaReady: false, prep: 0, prepDone: false, homeK: 0, warmFrames: 0,
  waited: 0, last: 0, n: 0, shown: 0, showReady: false, boot: false, worker: null, show: null, x: null, msgs: MSG.plaza, t0: 0, raf: 0,
  onEnter: null, onOther: null,
};
let placeOk; const placed = new Promise((r) => { placeOk = r; });

// 이번 그림의 재료: 어디·어느 안·사진 주소·카메라와 공 자리
function sceneOf() {
  const pick = SOLO ? 2 : +Q.get('entry') || (Math.random() < 0.5 ? 1 : 2), home = S.at === 'home', o = { v: pick, at: S.at, short: SOLO || S.mode === 'short', calm: matchMedia('(prefers-reduced-motion: reduce)').matches, pics: null, scene: null, m: QUIET_M }, tall = QUIET_M && innerHeight > innerWidth;
  S.plazaMsgs = MSG.plaza; S.msgs = MSG[S.at];
  if (pick !== 1) return o;
  if (home) { // 내 집 사진 (지난번 집에 있을 때 찍어 둔 것, entryPics.js). 없으면 2안
    const h = homePic(lastNick());
    if (!h || (h.scene.asp < 1) !== tall) { o.v = 2; return o; }
    S.homeMsgs = h.msgs; return { ...o, pics: h.pics, scene: h.scene };
  }
  const q = Q.get('sky'), s = (SEASON_XMAS ? 'x' : SEASON_WINTER ? 'w' : 'n') + (tall ? 'p' : '');
  if (tall) S.plazaMsgs = S.msgs = TALL;
  const dir = ISLE ? '/entry/isle' : '/entry';
  return { ...o, pics: { pic: `${dir}/${s}-${PHASES.includes(q) ? q : phaseAt(kstMinutes())}.webp`, map: `${dir}/${s}-map.webp` }, scene: ISLE ? SPOT[(tall ? 'isleP' : 'isle') + (SEASON_XMAS ? '' : 'N')] : SPOT[(tall ? 'plazaP' : 'plaza') + (SEASON_XMAS ? '' : SEASON_WINTER && !tall ? 'W' : 'N')] };
}
const say = (m) => {
  if (m.v) { S.v = m.v; $('entry-splash')?.classList.toggle('v2', m.v === 2); S.msgs = S.at === 'home' ? (m.v === 1 ? S.homeMsgs : MSG.home) : m.v === 1 ? S.plazaMsgs : MSG.plaza; if (!S.showReady) text(S.msgs[Math.max(0, S.mi || 0)]); }
  if (m.msg != null) { S.mi = Math.min(N - 1, m.msg); if (!S.showReady) text(S.msgs[S.mi]); }
  if (m.ready) S.showReady = true;
};
const text = (t, go = false) => { const p = $('entry-msg'); if (p) { p.textContent = t; p.classList.toggle('go', go); } };
const box = () => [Math.max(1, innerWidth), Math.max(1, innerHeight), Math.min(QUIET_M ? 1.75 : 2, devicePixelRatio || 1)];

function resize() {
  if (!S.active) return;
  if (S.worker) S.worker.postMessage({ size: box() });
  else if (S.show) S.show.size(...box());
  else if (S.x) { const [w, h, d] = box(), cv = $('entry-cv'); cv.width = Math.round(w * d); cv.height = Math.round(h * d); S.x.setTransform(d, 0, 0, d, 0, 0); }
}
addEventListener('resize', resize);

// ───────── 그림 시작: 일꾼 → 안 되면 직접 ─────────
function startWorker(o) {
  const cv = $('entry-cv'), gl = $('entry-gl');
  if (!cv?.transferControlToOffscreen || typeof Worker === 'undefined' || Q.get('introworker') === '0') return false;
  let wk;
  try { wk = new Worker(new URL('./entryWorker.js', import.meta.url), { type: 'module' }); } catch { return false; }
  const a = cv.transferControlToOffscreen(), b = gl.transferControlToOffscreen();
  S.worker = wk; S.boot = true;
  const go = () => { if (S.boot) requestAnimationFrame(() => requestAnimationFrame(() => { S.boot = false; })); }; // 첫 장면이 나온 뒤 광장 짓기 시작
  wk.onmessage = ({ data }) => { if (data.t0) go(); else say(data); };
  wk.onerror = (e) => { // 일꾼을 못 받음: 새 캔버스로 바꿔 직접 그림
    if (S.worker !== wk || S.entered) return;
    console.warn('[접속 화면 일꾼]', e.message || e);
    wk.terminate(); S.worker = null; S.boot = false;
    for (const c of [cv, gl]) c.replaceWith(c.cloneNode(false));
    startHere(o);
  };
  wk.postMessage({ cv: a, gl: b, size: box(), old: S.old, o }, [a, b]);
  setTimeout(() => { S.boot = false; }, WORKER_WAIT);
  return true;
}
function startHere(o) {
  if (S.old) { S.x = $('entry-cv').getContext('2d'); resize(); return; }
  S.show = createShow($('entry-gl'), $('entry-cv'), o, say); S.show.size(...box()); S.show.start(); S.show.prog(S.n);
}

// ───────── 얼마나 됐나 ─────────
const ready = () => (S.at === 'home' ? S.authDone && S.homeK >= 1 : S.authDone && (S.waited >= MAX_WAIT || (S.plazaReady && S.prepDone && S.warmFrames >= WARM_FRAMES)));
const real = () => (S.at === 'home' ? (S.authDone ? 0.1 : 0) + (S.started ? 0.15 : 0) + 0.75 * S.homeK : (S.authDone ? 0.1 : 0) + (S.plazaReady ? 0.1 : 0) + 0.65 * S.prep + 0.15 * Math.min(1, S.warmFrames / WARM_FRAMES));
function tick(now) {
  if (!S.active || S.fading && !S.show) return;
  S.raf = requestAnimationFrame(tick);
  const dt = Math.min(0.25, (now - (S.last || now)) / 1000); S.last = now; if (S.started) S.waited += dt; S.t0 += dt;
  if (S.show) S.show.frame(now / 1000);
  if (S.x) drawTitleBg(S.x, innerWidth, innerHeight, S.t0);
  if (S.entered) return;
  if (S.at === 'home' && S.waited > HOME_MAX && S.homeK < 1) { S.onOther?.(); return; }
  const ok = ready() && S.placed;
  if (S.old) { oldTick(ok); return; }
  const n = ok ? N : clamp(1 + Math.floor(real() * 4.2), 1, N - 1);
  if (n > S.n) { S.n = n; S.worker?.postMessage({ prog: n }); S.show?.prog(n); }
  if (ok && S.showReady && !S.canClick) arrive();
}
function arrive() {
  estep(`입장 준비 끝 (${S.at === 'home' ? '집' : S.plazaReady && S.prepDone && S.warmFrames >= WARM_FRAMES ? '광장, 다 됨' : `광장, ⚠️ ${MAX_WAIT}초 상한에 걸려 덜 된 채로 · 준비 ${Math.round(S.prep * 100)}%`})`);
  pmark(`🚪 입장 준비 끝 — 주소를 연 뒤 ${(performance.now() / 1000).toFixed(1)}초 (${S.at === 'home' ? '집' : '광장'})`); // ?fps=1 렉 판 기록
  if (S.mode === 'short' || (S.authResult !== 'ok' && !SOLO)) { enter(false); return; }
  S.canClick = true; text(READY, true); $('entry-splash').classList.add('can-enter');
}

// ───────── ?hud=old: 예전 파란 화면 (제목 + 막대) ─────────
function buildOld() {
  $('entry-splash').querySelector('.entry-ui').innerHTML = `<div class="entry-logo">준비하시고,<span>스매시!</span></div><div class="entry-foot">
    <div class="entry-bar-wrap"><div class="entry-bar"><div id="entry-bar-fill"></div></div><p id="entry-msg" class="entry-status"></p></div>
    <div class="entry-enter hidden"><button type="button" class="entry-enter-btn">아무 곳이나 눌러 들어가기</button></div></div>`;
  oldText();
}
const oldText = () => text(S.at === 'home' ? '집으로 가는 중…' : '광장으로 가는 중…');
function oldTick(ok) {
  const k = 1 - (1 - clamp(S.t0 / OLD_MIN, 0, 1)) ** 3, p = ok ? k : Math.min(0.96, k, 0.12 + 0.84 * real());
  S.shown = Math.max(S.shown, Math.round(p * 100));
  const bar = $('entry-bar-fill'); if (bar) bar.style.transform = `translateX(${S.shown - 100}%)`;
  if (!ok || S.t0 < OLD_MIN || S.canClick) return;
  arrive();
  if (S.canClick) { const r = $('entry-splash'); r.querySelector('.entry-bar-wrap').classList.add('hidden'); r.querySelector('.entry-enter').classList.remove('hidden'); }
}

// ───────── 들어가기 ─────────
function enter(sound) {
  if (S.entered) return;
  S.entered = S.fading = true; S.canClick = false;
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* 무시 */ }
  const go = S.old ? 0.48 : GO[S.v] + 0.05, root = $('entry-splash');
  S.worker?.postMessage({ go: 1 }); S.show?.go();
  if (sound) {
    initAudio(); playUI('enter');
    if (!S.old && S.v === 2) setTimeout(() => { if (S.at === 'home') playDoor(true); else playHit('perfect', null); }, 1000 * GO[2] * (S.at === 'home' ? 0.4 : 0.42)); // 선이 열리는 순간
  }
  root.classList.remove('can-enter'); root.classList.add(S.old ? 'out' : 'go');
  const cb = S.onEnter; S.onEnter = null; cb?.(S.authResult, S.at);
  setTimeout(() => {
    S.active = S.fading = false; cancelAnimationFrame(S.raf);
    S.worker?.terminate(); S.worker = S.show = S.x = null;
    root.classList.add('hidden'); root.classList.remove('out', 'go'); $('entry-gl')?.remove(); $('entry-cv')?.remove();
  }, go * 1000);
}

// ───────── main.js에서 연결 ─────────
export const entrySplash = {
  get active() { return S.active; },
  get mode() { return S.mode; },
  get at() { return S.at; }, // 지금 준비하는 곳 (로그인 전에는 짐작)
  get booting() { return S.boot; }, // 접속 그림 첫 장면이 나오기 전
  placed, // 어디서 시작할지 정해지면 'plaza' | 'home'

  // onEnter(로그인 결과, 곳) · onOther = [광장에서 시작하기]를 누름 (또는 집이 너무 늦음)
  init({ at, onEnter, onOther }) {
    Object.assign(S, { at, onEnter, onOther });
    const root = $('entry-splash');
    if (S.mode === 'skip' || !root) { root?.classList.add('hidden'); S.mode = 'skip'; return; }
    S.active = true;
    root.classList.toggle('old', S.old); root.classList.toggle('at-home', at === 'home' && S.mode === 'full');
    if (S.old) buildOld();
    else {
      $('entry-fun').textContent = funLine('entry'); // 준비 글 밑 사소한 문구 한 줄 (funLines.js)
      // 제목은 글꼴이 온 뒤에 (다른 글꼴로 잠깐 보이지 않게, 늦으면 그냥)
      const f = async () => { for (let i = 0; i < 12; i++) { const l = await document.fonts?.load("700 62px 'Gowun Batang'", '준비하시고, 스매시!').catch(() => []); if (l?.length) return; await new Promise((r) => setTimeout(r, 90)); } };
      Promise.race([f(), new Promise((r) => setTimeout(r, 1100))]).then(() => root.classList.add('titled'));
    }
    const o = S.old ? {} : sceneOf(); S.v = o.v || 1; root.classList.toggle('v2', o.v === 2); if (!S.old) text(S.msgs[0]);
    if (!startWorker(o)) startHere(o);
    S.raf = requestAnimationFrame(tick);
    root.addEventListener('click', (e) => {
      if (e.target.closest('#entry-other')) { if (!S.entered) { initAudio(); playUI('click'); S.onOther?.(); } return; }
      if (S.canClick) { e.preventDefault(); enter(true); }
    });
    addEventListener('keydown', (e) => { if (S.canClick && !S.entered && (e.key === 'Enter' || e.key === ' ') && e.target.id !== 'entry-other') { e.preventDefault(); enter(true); } });
  },
  start() { if (!S.started) estep('첫 화면 지나감 (여기서부터 상한을 셈)'); S.started = true; }, // 광장 첫 3D 프레임이 끝남
  setAuthDone(r) {
    S.authDone = true; S.authResult = r; estep(`로그인 확인 (${r})`);
    if (S.mode === 'skip' && !S.entered) { S.entered = true; const cb = S.onEnter; S.onEnter = null; cb?.(r, S.at); }
  },
  // 어디서 시작할지 정함 (로그인 뒤). 짐작과 다르면 그림을 새로 시작
  setPlace(at) {
    const was = S.at; S.at = at; S.placed = true; placeOk(at);
    if (at === was || !S.active || S.entered) return;
    S.n = 0; S.showReady = S.canClick = false; S.waited = 0; $('entry-splash').classList.remove('can-enter'); $('entry-splash').classList.toggle('at-home', at === 'home' && S.mode === 'full');
    if (S.old) { oldText(); return; }
    const o = sceneOf(); S.worker?.postMessage({ start: o }); if (S.show) { S.show.reset(); S.show.start(o); }
  },
  setPlazaReady() { S.plazaReady = true; estep('소품 모델까지 도착'); },
  setPrep(k) { S.prep = Math.max(S.prep, k); if (k >= 1) S.prepDone = true; }, // 광장 통째 준비(plazaWarm.js)
  setHome(k) { if (k > S.homeK) estep(`집 준비 ${Math.round(k * 100)}%`); S.homeK = Math.max(S.homeK, k); }, // 집 준비 (1 = 다 됨)
  markWarmFrame() { if (S.active && !S.fading && S.authDone && S.at === 'plaza') S.warmFrames++; },
  // 뒤 3D를 쉬게 할 때: 접속 그림이 먼저 나올 때까지 · 어디서 시작할지 모를 때 · 광장(집) 준비 중 · 누르기를 기다리는 중
  pause3D() {
    if (!S.active || S.fading) return false;
    if (S.boot) return true;
    if (!S.started) return false;
    if (!S.placed || S.at === 'home') return true;
    if (!S.prepDone && S.waited < MAX_WAIT) return !SOLO; // 🏓 탁구 입구는 여기서 쉬면 안 됨: 빵집이 이 루프에서 지어져야 준비가 끝남 (쉬면 서로 기다리다 12초)
    return S.warmFrames >= WARM_FRAMES && S.authDone && S.plazaReady;
  },
};

export const entryDebug = {
  get state() { const { mode: m, at, v, n, old, active, authDone, authResult, plazaReady, prep, prepDone, homeK, warmFrames, canClick, waited, showReady } = S; return { mode: m, at, v, n, old, active, authDone, authResult, plazaReady, prep: +prep.toFixed(2), prepDone, homeK, warmFrames, canClick, waited: +waited.toFixed(1), showReady, worker: !!S.worker }; },
  dismiss: () => enter(false),
  get log() { return entryLog; },
};
