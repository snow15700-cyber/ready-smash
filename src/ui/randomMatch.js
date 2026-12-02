// 🔀 랜덤 매칭 (docs/dev/modes.md 6장, 12/2 사용자 확정) — 1단계: 버튼·칩·알림 '모습'만 (진짜 매칭은 2단계)
// 왼쪽 위에 늘 떠 있는 알약. 광장·낚시 중·09시 덮개 위에서도 보임(body에 바로 붙여서 광장 글자 숨기기와 상관없음).
//  · 쉼: '🏓 랜덤 매칭' (휴대폰: '🔒 랜덤 매칭은 PC에서만')
//  · 기다림: '🔍 0:42 · 취소' + 칩 [아무거나·1대1만·2대2만] + '기다리는 사람 1대1 N명 · 2대2 N명' (오래 기다려도 계속 흐름)
//  · 성공: '🏓 매칭 성공!' + '하던 일을 마무리해 주세요' 3초 → 3·2·1(1초씩, '삐') → GO → 이동 — 주황 테두리 깜박 (화면을 덮지 않고 왼쪽 위 작게)
import { audioNow, playCountdown, playUI } from '../audio.js';
import { IS_MOBILE } from './state.js';

const PREFS = [['any', '아무거나'], ['1v1', '1대1만'], ['2v2', '2대2만']];
export const rm = { st: 'idle', pref: 'any', since: 0, wait: { '1v1': 0, '2v2': 0 }, found: null };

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

const DEMO = new URLSearchParams(location.search).has('rmdemo'); // 1단계 시험용: 주소 끝 ?rmdemo=1 → 누르고 5초 뒤 '매칭 성공!' (진짜 매칭은 2단계)
function start() {
  rm.st = 'wait'; rm.since = performance.now(); shownSec = -1; playUI('click'); render();
  if (DEMO) { const at = rm.since; setTimeout(() => { if (rm.st === 'wait' && rm.since === at) rmDebug.demo('hit'); }, 5000); }
}
function stop() { rm.st = 'idle'; playUI('click'); render(); }
function done() { rm.st = 'idle'; rm.found = null; render(); } // 2단계: 여기서 탁구대로 순간이동

el.addEventListener('click', (e) => {
  e.stopPropagation();
  const a = e.target.closest('[data-a]')?.dataset.a, p = e.target.closest('[data-p]')?.dataset.p;
  if (a === 'go') start();
  else if (a === 'stop') stop();
  else if (p) { rm.pref = p; playUI('click'); render(); }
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
