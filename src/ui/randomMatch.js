// 🔀 랜덤 매칭 (docs/dev/modes.md 6장, 12/2 사용자 확정) — 1단계: 버튼·칩·알림 모습 · 2단계: 대기열·1대1 매칭·순간이동
// 왼쪽 위에 늘 떠 있는 알약. 광장·낚시 중·09시 덮개 위에서도 보임(body에 바로 붙여서 광장 글자 숨기기와 상관없음).
//  · 쉼: '🏓 랜덤 매칭' (휴대폰: '🔒 랜덤 매칭은 PC에서만')
//  · 기다림: '🔍 0:42 · 취소' + 칩 [아무거나·1대1만·2대2만] + '기다리는 사람 1대1 N명 · 2대2 N명' (오래 기다려도 계속 흐름)
//  · 성공: '🏓 매칭 성공!' + '하던 일을 마무리해 주세요' 3초 → 3·2·1(1초씩, '삐') → GO → 이동 — 주황 테두리 깜박 (화면을 덮지 않고 왼쪽 위 작게)
// 2단계 — 따로 서버 없이 광장 채널로:
//  · 기다리는 사람은 광장 상태 메시지에 rq: {p: 고른 것, at: 줄 선 시각} (ui/plazaAddons.js 콘센트, 칸 이름 'rq'는 바꾸지 않기)
//  · 줄에서 가장 먼저 기다린 사람의 PC가 짝을 정함(모든 PC가 같은 규칙) → {k:'rmm', t, p:[A, B], at} 한 번 보냄
//    1대1: 둘 다 '1대1만'이면 바로, '아무거나'가 끼면 둘이 모인 뒤 20초(그동안 2대2가 될 수도 — 2대2는 3단계)
//  · 받으면 rq: {r: {t, s, at}} = 그 자리 예약(남이 못 섬, ui/plaza.js tableState) → 6초 뒤 GO에 순간이동 + 준비 완료
//  · 15초 안에 경기가 안 시작되면(상대가 안 옴) 내려와서 다시 줄 섬
//  · 1분 동안 클릭·키보드가 없으면 줄에서 빠짐 · 탁구대에 직접 서거나 김제빵 경기를 시작하면 꺼짐
import { audioNow, playCountdown, playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { hud } from './hud.js';
import { plazaApi, registerAddon } from './plazaAddons.js';
import { IS_MOBILE, game } from './state.js';

const PREFS = [['any', '아무거나'], ['1v1', '1대1만'], ['2v2', '2대2만']];
const PREF_KEYS = PREFS.map(([k]) => k);
const ANY_WAIT = 20000; // '아무거나': 둘이 모인 뒤 이만큼 더 아무도 없으면 1대1 (modes.md 6장)
const AFK_MS = 60000; // 기다리는 동안 1분 동안 클릭·키보드가 없으면 줄에서 빠짐
const PLACE_WAIT = 15000; // 순간이동하고 이만큼 경기가 안 시작되면 다시 줄 섬
const NT = PLAZA.tables.length;
// rsv: 예약된 자리 {t, s, at} (성공 ~ GO) · at: 줄 선 시각(Date.now, 다른 PC와 비교) · placed: 순간이동한 때 {t, at}
export const rm = { st: 'idle', pref: 'any', since: 0, at: 0, wait: { '1v1': 0, '2v2': 0 }, found: null, rsv: null, placed: null, lastAct: 0 };

const css = document.createElement('style');
css.textContent = `
#rm { position: fixed; z-index: 11; top: var(--rm-top, 74px); left: var(--rm-left, clamp(16px, 2.2vw, 28px)); display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; pointer-events: none; }
#rm.hidden { display: none; }
body:not(.fishing-on):not(.cover-on):has(#lobby .howto-pop:not(.hidden), #pz-who:not(.hidden)) #rm:not(.hit) { visibility: hidden; } /* 광장 안내 창·사람 목록이 뜨면 비켜 줌 (매칭 성공 알림은 그대로) */
#rm > * { pointer-events: auto; }
#rm .rm-btn { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; border: 0; border-radius: 999px; cursor: pointer;
  font-weight: 800; font-size: 16px; font-family: inherit; color: #fff; background: linear-gradient(180deg, #ff9a3c, #f26b1d); box-shadow: 0 8px 22px rgba(242,107,29,.35), inset 0 1px 0 rgba(255,255,255,.35); }
#rm .rm-btn:hover { filter: brightness(1.06); }
#rm .rm-btn.lock { background: rgba(28,38,66,.62); box-shadow: 0 8px 22px rgba(0,0,0,.2); border: 1px solid rgba(255,255,255,.22); font-weight: 600; font-size: 14px; cursor: default; }
#rm .rm-card { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 18px; min-width: 232px;
  background: rgba(28,38,66,.82); border: 1px solid rgba(255,255,255,.22); box-shadow: 0 10px 26px rgba(0,0,0,.28); backdrop-filter: blur(8px); }
#rm .rm-row { display: flex; align-items: center; gap: 10px; }
#rm .rm-spin { width: 18px; height: 18px; border-radius: 50%; border: 3px solid rgba(255,255,255,.25); border-top-color: #ff9a3c; animation: rmSpin .9s linear infinite; flex: none; }
#rm .rm-time { font-weight: 800; font-size: 22px; font-family: inherit; font-variant-numeric: tabular-nums; letter-spacing: .5px; }
#rm .rm-lbl { font-size: 13px; font-weight: 600; opacity: .8; }
#rm .rm-x { margin-left: auto; height: 30px; padding: 0 12px; border: 0; border-radius: 999px; cursor: pointer; font-weight: 700; font-size: 13px; font-family: inherit; color: #fff; background: rgba(255,255,255,.14); }
#rm .rm-x:hover { background: rgba(224,51,60,.85); }
#rm .rm-chips { display: flex; gap: 4px; }
#rm .rm-chip { height: 28px; padding: 0 10px; border: 0; border-radius: 999px; cursor: pointer; font-weight: 700; font-size: 12.5px; font-family: inherit; color: rgba(255,255,255,.8); background: rgba(255,255,255,.1); }
#rm .rm-chip.on { color: #fff; background: #f26b1d; }
#rm .rm-who { font-size: 12.5px; font-weight: 600; opacity: .85; }
#rm .rm-who b { color: #ffc27a; }
/* 매칭 성공: 주황 테두리 깜박 */
#rm .rm-hit { position: relative; display: flex; align-items: center; gap: 12px; padding: 12px 16px 12px 14px; border-radius: 20px; min-width: 260px;
  background: rgba(28,38,66,.9); border: 3px solid #ff8a2a; animation: rmBlink .5s ease-in-out infinite alternate; backdrop-filter: blur(8px); }
#rm .rm-hit .rm-n { width: 52px; height: 52px; flex: none; display: grid; place-items: center; border-radius: 50%; font-weight: 900; font-size: 30px; font-family: inherit;
  background: #f26b1d; box-shadow: inset 0 -3px 0 rgba(0,0,0,.18); }
#rm .rm-hit .rm-n.ico { font-size: 26px; }
#rm .rm-hit .rm-n span { display: inline-block; animation: rmPop .35s cubic-bezier(.3,1.6,.5,1); }
#rm .rm-hit .rm-t1 { font-weight: 900; font-size: 19px; font-family: inherit; }
#rm .rm-hit .rm-t2 { font-size: 14px; font-weight: 700; color: #ffc27a; margin-top: 2px; }
#rm .rm-hit .rm-t3 { font-size: 12px; font-weight: 600; opacity: .75; margin-top: 2px; }
@keyframes rmBlink { from { border-color: #ff8a2a; box-shadow: 0 0 0 0 rgba(255,138,42,.0), 0 10px 26px rgba(0,0,0,.3); } to { border-color: rgba(255,138,42,.25); box-shadow: 0 0 0 6px rgba(255,138,42,.35), 0 10px 26px rgba(0,0,0,.3); } }
@keyframes rmSpin { to { transform: rotate(360deg); } }
@keyframes rmPop { from { transform: scale(1.8); opacity: 0; } to { transform: none; opacity: 1; } }
/* 낚시 중: 왼쪽 위 장르·잡은 수·채팅 아래로 / 09시 덮개 위: 맨 위 구석 */
body.fishing-on #rm { --rm-top: 12px; --rm-left: 16px; }
body.fishing-on #rm .rm-chips, body.fishing-on #rm .rm-who, body.fishing-on #rm .rm-lbl { display: none; } /* 낚시 중엔 한 줄로 (칩은 광장에서) */
body.fishing-on.rm-shown .fish-genre { top: 64px; } /* 알약 자리만큼 낚시 글자를 아래로 (잡은 물고기 수는 fishing/hud.js) */
body.fishing-on.rm-shown .fish-chat { top: 122px; }
body.cover-on #rm { --rm-top: 12px; --rm-left: 12px; z-index: 260; } /* 09시 덮개(z 200) 위 */
@media (max-width: 560px) { #rm { --rm-top: 60px; --rm-left: 10px; } #rm .rm-btn { height: 38px; font-size: 14px; padding: 0 14px; } }
`;
document.head.appendChild(css);

const el = Object.assign(document.createElement('div'), { id: 'rm', className: 'hidden' });
document.body.appendChild(el);

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MODE_TXT = { '1v1': '1대1', '2v2': '2대2' };

function render() {
  el.classList.toggle('hit', rm.st === 'hit');
  if (IS_MOBILE) { el.innerHTML = '<span class="rm-btn lock">🔒 랜덤 매칭은 PC에서만</span>'; return; }
  if (rm.st === 'idle') { el.innerHTML = '<button class="rm-btn" data-a="go" type="button">🏓 랜덤 매칭</button>'; return; }
  if (rm.st === 'wait') {
    el.innerHTML = `<div class="rm-card"><div class="rm-row"><i class="rm-spin"></i><div><div class="rm-time">${mmss((performance.now() - rm.since) / 1000)}</div><div class="rm-lbl">상대 찾는 중…</div></div>`
      + '<button class="rm-x" data-a="stop" type="button">취소</button></div>'
      + `<div class="rm-chips">${PREFS.map(([k, t]) => `<button class="rm-chip${rm.pref === k ? ' on' : ''}" data-p="${k}" type="button">${t}</button>`).join('')}</div>`
      + `<div class="rm-who">기다리는 사람 · 1대1 <b>${rm.wait['1v1']}명</b> · 2대2 <b>${rm.wait['2v2']}명</b></div></div>`;
    return;
  }
  const f = rm.found || {}, n = hitNum();
  el.innerHTML = `<div class="rm-hit"><div class="rm-n${n === '🏓' ? ' ico' : ''}"><span>${n}</span></div><div>`
    + `<div class="rm-t1">🏓 매칭 성공!</div><div class="rm-t2">하던 일을 마무리해 주세요</div>`
    + `<div class="rm-t3">${f.t || 1}번 탁구대 · ${MODE_TXT[f.mode] || '1대1'}${f.vs ? ` · vs ${f.vs}` : ''} — 곧 이동해요</div></div></div>`;
}

// 매칭 성공 뒤 시간표(12/2 사용자 확정): 0초 알림 → 3초 '3' → 4초 '2' → 5초 '1' → 6초 GO(이동). 참고 소리처럼 1초 간격
export const HIT_WARN = 3, HIT_COUNT = 3, HIT_GO = HIT_WARN + HIT_COUNT, HIT_END = HIT_GO + 0.5;
const hitEl = () => (performance.now() - rm.found.at) / 1000;
function hitNum() {
  const e = rm.found ? hitEl() : 0;
  if (e < HIT_WARN) return '🏓';
  if (e < HIT_GO) return String(HIT_COUNT - Math.floor(e - HIT_WARN));
  return 'GO';
}
function hitStart(found) {
  rm.st = 'hit'; rm.found = { ...found, at: performance.now() };
  plazaApi.sendInfo?.();
  blinkTitle();
  const t0 = audioNow(); // 소리는 처음에 한꺼번에 예약 → 탭이 뒤에 있어도 박자가 안 밀림
  playCountdown('found', t0);
  for (let i = 0; i < HIT_COUNT; i++) playCountdown('beep', t0 + HIT_WARN + i);
  playCountdown('go', t0 + HIT_GO);
  render();
}

let tick = 0, shownSec = -1, shownN = '';
function loop() {
  if (rm.st === 'wait') {
    const s = Math.floor((performance.now() - rm.since) / 1000);
    if (s !== shownSec) { shownSec = s; const t = el.querySelector('.rm-time'); if (t) t.textContent = mmss(s); }
  } else if (rm.st === 'hit' && !rm.found.frozen) {
    if (hitEl() >= HIT_END) done();
    else { const n = hitNum(); if (n !== shownN) { shownN = n; render(); } }
  }
}
tick = setInterval(loop, 50); // rAF 말고 타이머: 탭이 뒤에 있어도(느리게라도) 넘어감

const DEMO = new URLSearchParams(location.search).has('rmdemo'); // 1단계 시험용: 주소 끝 ?rmdemo=1 → 누르고 5초 뒤 가짜 '매칭 성공!' (이동은 안 함)
function start(quiet = false) {
  rm.st = 'wait'; rm.since = performance.now(); rm.at = Date.now(); rm.lastAct = Date.now(); rm.placed = null; shownSec = -1;
  if (!quiet) playUI('click');
  countWait(); render(); plazaApi.sendInfo?.();
  if (DEMO) { const at = rm.since; setTimeout(() => { if (rm.st === 'wait' && rm.since === at) rmDebug.demo('hit'); }, 5000); }
}
function stop(msg = '') {
  rm.st = 'idle'; rm.found = null; rm.rsv = null;
  if (msg) hud.toast(msg, 2600); else playUI('click');
  render(); plazaApi.sendInfo?.();
}
// GO: 예약된 자리로 순간이동 (ui/plaza.js rmPlace — 낚시·09시·창은 닫힘, 준비 완료)
function done() {
  const r = rm.rsv;
  rm.st = 'idle'; rm.found = null; rm.rsv = null;
  if (r) {
    if (plazaApi.place?.(r)) rm.placed = { t: r.t, at: Date.now() };
    else hud.toast('경기 중이라 매칭된 탁구대로 가지 못했어요', 2600);
  }
  render(); plazaApi.sendInfo?.();
}

// ───── 2단계: 대기열 · 짝 정하기 ─────
const byAt = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
const seen = new Map(); // 기다리는 사람(id:at)을 이 PC에서 처음 본 시각 — '둘이 모인 뒤 20초'는 이 PC 시계로 (PC마다 시계가 조금 달라서)
const seenAt = (x) => { const k = x.id + ':' + x.at; if (!seen.has(k)) { if (seen.size > 200) seen.clear(); seen.set(k, Date.now()); } return x.me ? rm.at : seen.get(k); };
const recent = new Map(); // 방금 짝지어 보낸 사람 id → 이 시각까지는 다시 안 고름 (상태가 바뀌어 오기 전에 두 번 고르지 않게)
// 지금 줄 선 사람들 (나 포함, 줄 선 순서). 휴대폰·김제빵 대결 중·탁구대에 선 사람은 빼고
function queue() {
  const myId = plazaApi.myId?.();
  const q = rm.st === 'wait' && myId ? [{ id: myId, nick: '', p: rm.pref, at: rm.at, me: true }] : [];
  for (const p of plazaApi.people?.().values() ?? []) if (p.rq?.p && !p.mob && !p.kim && !p.seat) q.push({ id: p.id, nick: p.nick, p: p.rq.p, at: p.rq.at });
  return q.sort(byAt);
}
function countWait(q = queue()) {
  const w = { '1v1': q.filter((x) => x.p !== '2v2').length, '2v2': q.filter((x) => x.p !== '1v1').length };
  if (w['1v1'] === rm.wait['1v1'] && w['2v2'] === rm.wait['2v2']) return;
  rm.wait = w;
  const b = el.querySelector('.rm-who');
  if (b) b.innerHTML = `기다리는 사람 · 1대1 <b>${w['1v1']}명</b> · 2대2 <b>${w['2v2']}명</b>`;
}
// 줄 맨 앞(가장 먼저 기다린 사람)의 PC만 짝을 정한다
function decide() {
  if (rm.st !== 'wait' || !plazaApi.connected?.()) return;
  const q = queue();
  countWait(q);
  if (!q[0]?.me) return;
  const now = Date.now();
  const c = q.filter((x) => x.p !== '2v2' && !((recent.get(x.id) || 0) > now)); // 1대1이 되는 사람 (2대2는 3단계)
  let pair = null;
  for (let i = 0; i < c.length && !pair; i++) for (let j = i + 1; j < c.length && !pair; j++) {
    const a = c[i], b = c[j];
    if ((a.p === '1v1' && b.p === '1v1') || now - Math.max(seenAt(a), seenAt(b)) >= ANY_WAIT) pair = [a, b];
  }
  if (!pair) return;
  const t = (plazaApi.tables?.() || []).findIndex((st) => !st.n && !st.busy && !st.soon); // 빈 탁구대 (다 차 있으면 빈 데가 생길 때까지 기다림)
  if (t < 0) return;
  const m = { k: 'rmm', t, p: pair.map((x) => x.id), at: now };
  for (const x of pair) recent.set(x.id, now + 10000);
  plazaApi.send?.(m);
  const me = pair.findIndex((x) => x.me);
  if (me >= 0) accept(m, pair[1 - me].nick);
}
// 짝이 정해짐 → 자리 예약 + '매칭 성공!' (A팀 첫 칸 vs B팀 첫 칸)
function accept(m, vs) {
  const i = m.p.indexOf(plazaApi.myId?.());
  if (i < 0) return;
  rm.rsv = { t: m.t, s: i === 0 ? 0 : 2, at: m.at };
  hitStart({ t: m.t + 1, mode: '1v1', vs });
}
function onMatchMsg(m, from) {
  if (rm.st !== 'wait' || !from?.rq) return; // 줄에 선 사람이 보낸 것만 (보낸 뒤 바로 예약 상태가 될 수 있음)
  if (!Array.isArray(m.p) || m.p.length !== 2 || m.p[0] === m.p[1] || !m.p.includes(plazaApi.myId?.())) return;
  if (!Number.isInteger(m.t) || m.t < 0 || m.t >= NT || !fin(m.at)) return;
  const other = m.p.find((id) => id !== plazaApi.myId());
  accept(m, plazaApi.people?.().get(other)?.nick || '');
}
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function cleanRq(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.r) { const r = v.r; return Number.isInteger(r.t) && r.t >= 0 && r.t < NT && (r.s === 0 || r.s === 2) && fin(r.at) ? { r: { t: r.t, s: r.s, at: r.at } } : null; }
  return PREF_KEYS.includes(v.p) && fin(v.at) ? { p: v.p, at: v.at } : null;
}
// 매칭 성공인데 탭이 뒤에 있으면 탭 제목 깜박
let blinkT = 0, title0 = '';
function blinkTitle() {
  if (!document.hidden || blinkT) return;
  title0 = document.title;
  let on = false;
  blinkT = setInterval(() => {
    if (!document.hidden || rm.st !== 'hit') { clearInterval(blinkT); blinkT = 0; document.title = title0; return; }
    on = !on; document.title = on ? '🏓 매칭 성공!' : title0;
  }, 800);
}

registerAddon({
  id: 'randomMatch',
  key: 'rq', // 광장 상태 메시지의 칸 이름 (바꾸지 않기)
  state: () => (rm.st === 'wait' ? { p: rm.pref, at: rm.at } : rm.st === 'hit' && rm.rsv ? { r: rm.rsv } : null),
  clean: cleanRq,
  msgKind: 'rmm',
  onMsg: onMatchMsg,
  reserve: (p) => (p ? p.rq?.r ?? null : rm.st === 'hit' ? rm.rsv : null), // 예약된 자리 (ui/plaza.js tableState)
  beforeSit: () => {
    if (rm.st === 'hit') return '🔀 곧 매칭된 탁구대로 이동해요';
    if (rm.st === 'wait') stop('탁구대에 직접 서서 랜덤 매칭을 껐어요');
    return '';
  },
});

setInterval(() => {
  if (rm.st === 'wait') {
    if (game) { stop('경기를 시작해서 랜덤 매칭을 껐어요'); return; }
    // 1분 자리 비움 (09시 중엔 덮개 안 게임 입력이 여기 안 잡혀서 빼고 셈)
    if (document.body.classList.contains('cover-on')) rm.lastAct = Date.now();
    else if (Date.now() - rm.lastAct > AFK_MS) { stop('1분 동안 움직임이 없어서 랜덤 매칭에서 빠졌어요'); return; }
    decide();
  }
  // 순간이동했는데 경기가 안 시작되면 (상대가 안 옴) → 내려와서 다시 줄 서기
  if (rm.placed && rm.st === 'idle') {
    if (plazaApi.busy?.()) rm.placed = null;
    else if (Date.now() - rm.placed.at > PLACE_WAIT) {
      const t = rm.placed.t; rm.placed = null;
      if (plazaApi.seat?.()?.t === t) { plazaApi.unseat?.(); start(true); hud.toast('상대가 오지 않아서 다시 랜덤 매칭을 기다려요', 2800); }
    }
  }
}, 500);
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { rm.lastAct = Date.now(); }, { capture: true, passive: true });

el.addEventListener('click', (e) => {
  e.stopPropagation();
  const a = e.target.closest('[data-a]')?.dataset.a, p = e.target.closest('[data-p]')?.dataset.p;
  if (a === 'go') start();
  else if (a === 'stop') stop();
  else if (p) { rm.pref = p; playUI('click'); render(); plazaApi.sendInfo?.(); }
});
el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 바닥 클릭(걷기)으로 새지 않게

// 보이기: 광장 화면 · 낚시 중 · 09시 덮개 위. 경기·대기 화면에선 숨김
const plazaOn = (lobby) => lobby && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden') && !document.body.classList.contains('intro');
function vis() {
  const lobby = document.getElementById('lobby');
  const on = IS_MOBILE ? !document.body.classList.contains('fishing-on') && plazaOn(lobby) : document.body.classList.contains('cover-on') || plazaOn(lobby);
  el.classList.toggle('hidden', !on);
  document.body.classList.toggle('rm-shown', on && !IS_MOBILE);
}
setInterval(vis, 300);
vis();
render();

// 시안 확인용 (1단계): __smash.rm.demo('wait' | 'hit' | 'idle')
export const rmDebug = {
  rm,
  demo(st = 'hit', o = {}) {
    if (st === 'wait') { rm.st = 'wait'; rm.since = performance.now() - (o.sec ?? 42) * 1000; rm.wait = { '1v1': o.w1 ?? 1, '2v2': o.w2 ?? 2 }; if (o.freeze) clearInterval(tick); }
    else if (st === 'hit') { // o.el: 성공 뒤 몇 초인 모습으로 (스크린샷용, freeze와 같이)
      hitStart({ t: o.t ?? 2, mode: o.mode ?? '1v1', vs: o.vs ?? '김철수' });
      if (o.el != null) rm.found.at = performance.now() - o.el * 1000;
      if (o.freeze) rm.found.frozen = true;
    }
    else rm.st = 'idle';
    render();
  },
};
