// 🔀 랜덤 매칭 (docs/dev/modes.md 6장, 12/2 사용자 확정) — 1단계: 버튼·칩·알림 모습 · 2단계: 대기열·순간이동 · ③' 짝 정하기 새로 짜기
// 왼쪽 위에 늘 떠 있는 알약. 광장·낚시 중·09시 덮개 위에서도 보임(body에 바로 붙여서 광장 글자 숨기기와 상관없음).
//  · 쉼: '🏓 랜덤 매칭' (휴대폰: 아무것도 안 보임)
//  · 기다림: '🔍 0:42 · 취소' + 칩 [아무거나·1대1 선호·2대2 선호] + 넓혀지는 때 안내('선호'만) + 5초마다 바뀌는 재밌는 문구(FUN, '현재 대기열 N명' 자리 — 12/2 사용자, 낚시 중에도 보임 12/3)
//  · 성공: '🏓 매칭 성공!' + '하던 일을 마무리해 주세요' 3초 → 3·2·1(1초씩, '삐') → GO → 이동 — 주황 테두리 깜박 (화면을 덮지 않고 왼쪽 위 작게)
// 따로 서버 없이 광장 채널로 (서버는 실력 숫자만, SQL 62):
//  · 기다리는 사람은 광장 상태 메시지에 rq: {p: 고른 것, at: 줄 선 시각, k: 지금 OK인 것(1대1 1 · 2대2 2), h: 탭이 뒤에 있음}
//    (ui/plazaAddons.js 콘센트, 칸 이름 'rq'는 바꾸지 않기). k는 각자 PC가 기다린 시간으로 정함(ui/rmRules.js okNow)
//  · 줄에서 가장 먼저 기다린 사람(탭이 앞에 있는)의 PC가 짝을 정함 → {k:'rmm', t, p:[0~3칸 id | null], at} 한 번 보냄 (규칙 ui/rmRules.js)
//  · 받으면 rq: {r: {t, s, at}} = 그 자리 예약(남이 못 섬, ui/plaza.js tableState) → 6초 뒤 GO에 순간이동 + 준비 완료
//    이동 직전에 같은 판 사람이 모두 같은 탁구대를 예약했는지 보고, 아니면(두 매칭이 겹침) 다시 줄 섬
//  · 15초 안에 경기가 안 시작되거나 '상대와 연결하지 못했어요'면 내려와서 다시 줄 섬
//  · 2분 동안 클릭·키보드가 없으면 줄에서 빠짐 · 탁구대에 직접 서거나 김제빵 경기를 시작하면 꺼짐 · 김제빵은 안 부름
//  · 🏓 탁구대에서 모으기: 방장만 자리 판 '🔀 랜덤으로 모으기' → rq에 g: 1 (at = 누른 시각, 상태의 seat가 그 탁구대)
//    혼자면 줄 선 사람과 같고(칩, 잡힌 사람이 내 탁구대로) · 2~3명이면 빈 칸만큼 먼저 채움(rmRules ①)
//    짝이 정해지면 그 탁구대에 서 있던 사람은 모두 바로 준비 완료 → 새로 온 사람이 GO에 서면 바로 시작
import { account, rmSkill } from '../account.js';
import { audioNow, playCountdown, playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { hud } from './hud.js';
import { BF_TWO, OK1, OK2, OKB, OKB2, decideBoat, decidePairs, nextWiden, okNow } from './rmRules.js';
import { addon, plazaApi, registerAddon } from './plazaAddons.js';
import { IS_MOBILE, game } from './state.js';

const QM = new URLSearchParams(location.search).has('qm'); // ⚡ 빠른 매치 시험 중이면 옛 랜덤 매칭 버튼은 숨김 (modes.md 6-0, 4단계에서 정리)
const PREFS = [['any', '아무거나'], ['1v1', '1대1 선호'], ['2v2', '2대2 선호'], ['bf', '🐋 대어잡이']]; // 🐋 = 대어잡이 선원만 (bigfish.md 8-7 ④, 사용자 12/6)
// 🐋 대어잡이 배 (games/bigfish/plazaCrew.js 콘센트): rmBoat() 배 상태 · rmPlace(r, ids) 배 위로 순간이동 · aboard() 내가 배 위 · leave() 내리기
const crewAd = () => addon('bigfishCrew');
const PREF_KEYS = PREFS.map(([k]) => k);
const AFK_MS = 120000; // 기다리는 동안 2분 동안 클릭·키보드가 없으면 줄에서 빠짐 (1분이면 '1분 넓혀지기'와 같은 순간 빠져서 12/2 바꿈)
const PLACE_WAIT = 15000; // 순간이동하고 이만큼 경기가 안 시작되면 다시 줄 섬
const NT = PLAZA.tables.length;
// rsv: 예약된 자리 {t, s, at} (성공 ~ GO) · at: 줄 선 시각(Date.now, 다른 PC와 비교) · placed: 순간이동한 때 {t, at}
// ok: 지금 받아들일 수 있는 것 (OK1 | OK2, ui/rmRules.js okNow)
export const rm = { qm: false, st: 'idle', pref: 'any', since: 0, at: 0, wait: 0, found: null, rsv: null, placed: null, lastAct: 0, ok: 0, home: null, regather: null, bfg: false };
// home: { t } = 내 탁구대로 사람 모으는 중 (방장만) · bfg = 🐋 배 위 선장이 '🔀 랜덤 선원 모으기' 중 (pref 'bf')
// rsv: 탁구 {t, s, at} · 🐋 배 {b: 1, s: 배 자리 0~2, at}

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
#rm .rm-hint { font-size: 12px; font-weight: 600; opacity: .7; margin-top: -2px; }
#rm .rm-hint:empty { display: none; }
#rm .rm-fun { font-size: 12px; font-weight: 600; font-style: italic; color: #ffd9ae; opacity: .8; max-width: 232px; }
#rm .rm-fun span { display: inline-block; animation: rmFun .5s ease-out; }
@keyframes rmFun { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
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
/* 매칭 성공 파동 (12/3 사용자): 알림 원에서 퍼져 화면 끝까지 — 성공 순간 세 겹 · 3·2·1마다 한 겹 · GO는 굵게 */
#rm-wave { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 11; pointer-events: none; display: none; }
#rm-wave.on { display: block; }
body.cover-on #rm-wave { z-index: 259; }
/* GO 뒤 ~ 경기 소개 전: 클릭이 광장 바닥(걷기)으로 새서 탁구대를 벗어나지 않게 막음 (12/3 사용자) */
#rm-block { position: fixed; inset: 0; z-index: 301; cursor: progress; display: none; }
#rm-block.on { display: block; }
#rm-block span { position: absolute; left: 50%; top: 18px; transform: translateX(-50%); padding: 8px 16px; border-radius: 999px; white-space: nowrap;
  font: 700 14px var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; background: rgba(28,38,66,.82); border: 1px solid rgba(255,255,255,.22); }
/* 낚시 중: 왼쪽 위 장르·잡은 수·채팅 아래로 / 09시 덮개 위: 맨 위 구석 */
body.fishing-on #rm { --rm-top: 12px; --rm-left: 16px; }
body.fishing-on #rm .rm-chips, body.fishing-on #rm .rm-hint, body.fishing-on #rm .rm-lbl { display: none; } /* 낚시 중엔 시간 줄 + 재밌는 문구만 (칩은 광장에서, 문구는 12/3 사용자) */
body.fishing-on.rm-shown .fish-genre { top: 64px; } /* 알약 자리만큼 낚시 글자를 아래로 (잡은 물고기 수는 fishing/hud.js) */
body.fishing-on.rm-shown .fish-chat { top: 122px; }
body.fishing-on #rm .rm-fun { max-width: 360px; white-space: nowrap; } /* 낚시 중엔 한 줄로 (장르 글자와 안 겹치게) */
body.fishing-on.rm-shown.rm-waiting .fish-genre { top: 98px; } /* 기다리는 카드(시간 + 문구)는 알약보다 길어서 더 아래로 */
body.fishing-on.rm-shown.rm-waiting .fish-chat { top: 156px; }
body.cover-on #rm { --rm-top: 12px; --rm-left: 12px; z-index: 260; } /* 09시 덮개(z 200) 위 */
@media (max-width: 560px) { #rm { --rm-top: 60px; --rm-left: 10px; } #rm .rm-btn { height: 38px; font-size: 14px; padding: 0 14px; } }
`;
document.head.appendChild(css);

// 파동은 투명 그림판(canvas) 하나에 직접 그림 (12/6 렉 고침): 예전엔 원 크기(수천 px)를 매 프레임 바꾸고 번지는 그림자(blur)까지 다시 그려 무거웠음.
// 지금은 파동이 있을 때만 선 몇 줄을 그리고, 번지는 빛은 blur 대신 굵고 연한 선을 겹쳐서 흉내 → 모양은 같고 훨씬 가벼움
const waveEl = Object.assign(document.createElement('canvas'), { id: 'rm-wave' }); // 알림 카드 밑에
document.body.appendChild(waveEl);
const el = Object.assign(document.createElement('div'), { id: 'rm', className: 'hidden' });
document.body.appendChild(el);
const wctx = waveEl.getContext('2d');
const rings = []; // { x, y, r, w, d(초), t0 }
let waveRaf = 0, waveDpr = 1;
// CSS cubic-bezier(.3,.5,.45,1)과 같은 부드러운 감속
const bez = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
function ease(x) {
  let lo = 0, hi = 1, t = x;
  for (let k = 0; k < 18; k++) { t = (lo + hi) / 2; if (bez(.3, .45, t) < x) lo = t; else hi = t; }
  return bez(.5, 1, t);
}
function waveFrame(now) {
  const W = waveEl.width, H = waveEl.height, k = waveDpr;
  wctx.clearRect(0, 0, W, H);
  for (let n = rings.length - 1; n >= 0; n--) {
    const g = rings[n], f = (now - g.t0) / (g.d * 1000);
    if (f >= 1) { rings.splice(n, 1); continue; }
    if (f < 0) continue;
    const R = ease(f) * g.r * k; // 반지름 (그림판 픽셀)
    const a = f < .75 ? 1 - .45 * (f / .75) : .55 * (1 - (f - .75) / .25); // 1 → .55 → 0 (예전 keyframes 그대로)
    if (R < 1) continue;
    const x = g.x * k, y = g.y * k, w = g.w * k;
    wctx.globalAlpha = a;
    // 안쪽 연한 주황 (예전 radial-gradient: 반지름 55%부터 가장자리로 진해짐) — 안쪽 45% 띠만 칠함
    const band = R * .45, rin = R - band / 2;
    const gr = wctx.createRadialGradient(x, y, R * .55, x, y, R);
    gr.addColorStop(0, 'rgba(255,138,42,0)'); gr.addColorStop(.67, 'rgba(255,138,42,.14)'); gr.addColorStop(1, 'rgba(255,170,90,.28)');
    wctx.strokeStyle = gr; wctx.lineWidth = band;
    wctx.beginPath(); wctx.arc(x, y, rin, 0, Math.PI * 2); wctx.stroke();
    // 번지는 빛 (blur 대신 굵고 연한 선 세 겹)
    wctx.strokeStyle = 'rgba(255,138,42,.06)'; wctx.lineWidth = w + 26 * k; wctx.stroke();
    wctx.strokeStyle = 'rgba(255,138,42,.12)'; wctx.lineWidth = w + 14 * k; wctx.stroke();
    wctx.strokeStyle = 'rgba(255,138,42,.22)'; wctx.lineWidth = w + 6 * k; wctx.stroke();
    // 고리 (테두리 선은 원 안쪽으로 붙어 있었으므로 반 두께만큼 안으로)
    wctx.beginPath(); wctx.arc(x, y, Math.max(1, R - w / 2), 0, Math.PI * 2);
    wctx.strokeStyle = 'rgba(255,150,60,.95)'; wctx.lineWidth = w; wctx.stroke();
  }
  wctx.globalAlpha = 1;
  if (rings.length) waveRaf = requestAnimationFrame(waveFrame);
  else { waveRaf = 0; wctx.clearRect(0, 0, W, H); waveEl.classList.remove('on'); }
}
// 매칭 성공 파동: 알림의 둥근 숫자에서 시작해 화면에서 가장 먼 구석까지 퍼짐 (12/3 사용자 — 낚시·09시 중에도 매칭된 걸 알아채게)
function wave(o = {}) {
  if (document.hidden || el.classList.contains('hidden')) return;
  const b = el.querySelector('.rm-n')?.getBoundingClientRect();
  if (!b) return;
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40;
  if (!waveRaf) { // 처음 시작할 때만 그림판 크기 맞춤 (선명도는 최대 1.5배까지만 — 큰 화면에서 가볍게)
    waveDpr = Math.min(devicePixelRatio || 1, 1.5);
    const W = Math.round(innerWidth * waveDpr), H = Math.round(innerHeight * waveDpr);
    if (waveEl.width !== W || waveEl.height !== H) { waveEl.width = W; waveEl.height = H; }
    waveEl.classList.add('on');
  }
  rings.push({ x, y, r, w: o.w || 4, d: o.d || 1.2, t0: performance.now() });
  if (!waveRaf) waveRaf = requestAnimationFrame(waveFrame);
}
function waves(n) {
  if (n === '🏓' || n === '🐋') [0, 220, 440].forEach((ms) => setTimeout(() => { if (rm.st === 'hit') wave(); }, ms)); // 성공 순간 세 겹
  else if (n === 'GO') { wave({ w: 7, d: 1 }); setTimeout(() => wave({ w: 3, d: 1 }), 120); }
  else wave();
}

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MODE_TXT = { '1v1': '1대1', '2v2': '2대2' };
// 기다리는 동안 심심하지 않게 — 5초마다 바뀌는 재밌는 문구 [세계관 50 · 개발자 유머 30 · 가짜 팁 20 · 매칭 10 · 김제빵(섬뜩) 8 · 개발자 TMI] (사용자 12/3). 매칭 시작마다 순서를 섞음
export const FUN = [ // ⚡ 빠른 매치(ui/quickMatch.js)도 같이 씀
  // 세계관 묘사 (50)
  '김제빵이 반죽 치대면서 손목 푸는 중...',
  '김제빵이 오븐 타이머 맞춰 놓고 탁구채 드는 중...',
  '김제빵이 \'오늘은 봐줄게\' 말하는 연습 중...',
  '탁구대 위에서 낮잠 자는 고양이 깨우는 중...',
  '고양이가 네트 밑으로 공 굴리는 중...',
  '광장 고양이들이 오늘 우승자 내기하는 중...',
  '고양이가 쓰다듬어 달라고 줄 서는 중...',
  '분수대에 동전이 쌓여 소원 처리가 밀리는 중...',
  '자판기가 이온음료를 시원하게 식히는 중...',
  '푸드트럭 사장님이 떡볶이 불 줄이는 중...',
  '빵집 앞 줄이 탁구대 앞 줄보다 길어지는 중...',
  '관중석 맨 앞자리 맡아 두는 중...',
  '응원단이 막대풍선에 바람 넣는 중...',
  '거품 속 관전자들이 팝콘 준비하는 중...',
  '강당 조명 하나씩 켜는 중...',
  '탁구대 위 낙엽 쓸어 내는 중...',
  '탁구대 번호판 다시 붙이는 중...',
  '탁구공들이 상자 안에서 줄 서는 중...',
  '찬스볼이 높이 뜰 타이밍 재는 중...',
  '네트가 팽팽한지 손가락으로 튕겨 보는 중...',
  '상대 선수가 신발 끈 묶는 중...',
  '2대2 짝꿍이 하이파이브 연습하는 중...',
  '랭킹판 1등 이름이 반짝이는 중...',
  '지난 경기 명장면 재방송하는 중...',
  '공 소리가 광장 끝까지 퍼지는 중... 딱, 딱...',
  '재즈 물가 물고기들이 즉흥 연주하는 중...',
  '록 물가 물고기가 헤드뱅잉하는 중...',
  '발라드 물가 물고기가 첫 소절 부르는 중...',
  '박자 친구들이 메트로놈 맞추는 중...',
  '횟집 수조 물고기들이 탁구 중계 보는 중...',
  '오늘 고등어 시세가 출렁이는 중...',
  '선착장 갈매기가 낚싯대 노리는 중...',
  '파도가 공 소리에 맞춰 철썩이는 중...',
  '도감 빈칸 바라보며 한숨 쉬는 중...',
  '가방 속 물고기들이 자리싸움하는 중...',
  '주차장 웰시코기가 차 지키는 중...',
  '09시 출근길 신호등이 일제히 빨간불로 바뀌는 중...',
  '지각한 자동차가 주차 자리 찾는 중...',
  '비가 언제 그칠지 하늘 올려다보는 중...',
  '눈 쌓인 바닥에서 하얀 탁구공 찾는 중...',
  '광장 가로등이 하나씩 켜지는 중...',
  '떠 있는 손이 탁구채 고쳐 잡는 중...',
  '떠 있는 손이 들고 있던 간식 내려놓는 중...',
  '상점 뽑기 기계가 몸 푸는 중... 덜컹덜컹...',
  '코인 저금통이 묵직해지는 중...',
  '칭호 장인이 새 이름표 새기는 중...',
  '\'다 같이 목표\' 게이지가 조금 차오르는 중...',
  '쉬는 시간 종이 언제 울릴지 눈치 보는 중...',
  '교육장 창문 너머로 탁구 소리가 새어 나가는 중...',
  '광장 벤치에서 누군가 어제 경기 얘기하는 중...',
  // 개발자 유머 · 제4의 벽 (30)
  '개발자가 어젯밤 급하게 고친 코드 돌리는 중...',
  '버그가 아니길 기도하는 중...',
  '서버 햄스터에게 해바라기씨 주는 중...',
  '서버 햄스터가 쳇바퀴 속도 올리는 중...',
  '서버가 커피 타러 가는 중...',
  '콘솔에 빨간 글씨 안 뜨게 숨 참는 중...',
  '개발자가 새로고침 누르며 기도하는 중...',
  '\'내 컴퓨터에선 됐는데\' 중얼거리는 중...',
  '매칭 코드가 \'아마 될 거야\' 하며 돌아가는 중...',
  '패치 노트에 안 적은 버그 숨기는 중...',
  '탁구공 물리 계산에서 소수점 아래를 슬쩍 버리는 중...',
  '무료 서버 한도 아껴 쓰는 중...',
  '1월 말까지 버티는 중... 파이팅...',
  '버그 아니고 기능입니다. 정말로.',
  '이 대기 시간은 연출입니다. 아마도요.',
  '개발자도 아직 김제빵을 못 이겼습니다.',
  '이 문구는 개발자가 쉬는 시간에 썼습니다.',
  '이 줄 쓰다가 개발자 혼자 웃었습니다.',
  '업데이트 내역에 이 문구는 안 적었습니다.',
  '사실 이 게임 테스트는 여러분이 하고 계십니다.',
  '지금 화면을 캡처하면 버그 제보처럼 보입니다.',
  '방금 딴짓하려던 거 다 압니다.',
  '지금 다른 탭 보고 있는 거 다 압니다.',
  '취소 버튼 누르려던 손, 잠깐만요.',
  '뒤에 강사님 서 계십니다. (농담)',
  '이번 판은 왠지 느낌이 좋네요. (아마도)',
  '이 문구들 중 몇 개나 봤어요?',
  '이 문구는 5초 뒤에 사라집니다. 아쉬워하지 마세요.',
  '다음 문구가 더 웃깁니다. (보장 못 함)',
  '모니터 너머로 손 흔드는 중...',
  // 가짜 팁 (20)
  '팁: 이기는 가장 좋은 방법은 지지 않는 것입니다.',
  '팁: 상대보다 한 점 더 내면 이깁니다.',
  '팁: 지고 있다면 이기고 있지 않은 것입니다.',
  '팁: 공은 탁구채로 치는 게 가장 효과적입니다.',
  '팁: 헛스윙하면 공에 맞지 않습니다.',
  '팁: 네트에 걸린 공은 넘어가지 않습니다.',
  '팁: 찬스볼은 기회입니다. 이름이 그렇거든요.',
  '팁: 눈을 감고 치면 공이 잘 안 보입니다.',
  '팁: 탁구공은 먹으면 안 됩니다.',
  '팁: 화면을 노려본다고 매칭이 빨라지진 않습니다.',
  '팁: 매칭이 안 잡히면 조금 더 기다려 보세요. (진짜 팁)',
  '팁: 물고기는 물에 삽니다.',
  '팁: 가방이 꽉 차면 더 들어가지 않습니다.',
  '팁: 코인이 없으면 아무것도 살 수 없습니다.',
  '팁: 09시가 지나서 도착하면 지각입니다.',
  '팁: 김제빵은 빵을 굽습니다. 아마도요.',
  '팁: 고양이는 쓰다듬으면 좋아합니다. 대부분은요.',
  '팁: 쉬는 시간이 끝나면 수업이 시작됩니다.',
  '팁: 인터넷이 끊기면 연결이 끊깁니다.',
  '팁: 공이 안 보이면 공을 찾아보세요.',
  // 매칭 (10, 12/3 사용자 추가)
  '이 매칭을 정말 잡아도 될지 고민하는 중...',
  '상대방과의 밸런스가 맞는지 저울질하는 중...',
  '비슷한 실력의 상대를 체로 거르는 중...',
  '1대1이 좋을지 2대2가 좋을지 회의하는 중...',
  '운명의 라이벌을 점쳐 보는 중...',
  '최대한 접전이 되도록 대진표 다시 짜는 중...',
  '상대가 쉬는 시간인지 확인하는 중...',
  '상대에게 마음의 준비를 시키는 중...',
  '비어 있는 탁구대 하나 찾는 중...',
  '줄 선 사람들 순서 다시 세는 중...',
  // 김제빵 이스터에그 — 살짝 섬뜩하게 (8, 12/3 사용자)
  '김제빵이 만드는 건 정말 빵일까요...?',
  '김제빵네 가게가 밀가루를 산 기록은 없습니다.',
  '김제빵에게 진 사람들은 다 어디로 갔을까요...?',
  '김제빵은 지금 이 화면을 보고 있습니다.',
  '밤이 되면 김제빵네 오븐에서 탁구공 튀는 소리가 납니다.',
  '김제빵은 한 번도 눈을 깜박인 적이 없습니다.',
  '김제빵의 웃는 얼굴은 언제나 같은 각도입니다.',
  '김제빵네 가게 뒷문은 열어 보지 마세요.',
  // 개발자 TMI (12/3 사용자)
  '이 게임을 만든 사람은 사실 코딩을 잘 모릅니다.',
  '개발자의 신장은 188입니다. (아마도)',
  '개발자의 벤치프레스 1RM은 85kg입니다.',
  '개발자의 본가에는 3살 된 고양이 후추가 있습니다.',
  '개발자는 커피를 잘 내립니다... (아마도)',
  '개발자는 자기 전에 레티놀 에센스·더마 크림을 바릅니다.',
  '개발자는 굉장히 내향적입니다......',
  '개발자의 MBTI는 ISFP입니다.',
];
let funOrder = [];
function shuffleFun() { funOrder = FUN.map((_, i) => i); for (let i = funOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [funOrder[i], funOrder[j]] = [funOrder[j], funOrder[i]]; } }
shuffleFun();
const funTxt = (sec) => FUN[funOrder[Math.floor(sec / 5) % FUN.length]];

// '선호'·'아무거나'가 언제 넓혀지나 — '1분이 지나면 2대2도 잡혀요' → 지나면 '이제 2대2도 잡혀요'
function hintTxt() {
  if (rm.pref === 'bf') return rm.bfg ? '꽉 차면 바로 출항해요 · 2명이면 ⛵ 출항을 눌러도 돼요' : rm.ok & OKB2 ? '이제 2명이서도 출항해요' : `${BF_TWO / 1000}초가 지나면 2명이서도 출항해요`;
  const w = nextWiden(rm.pref);
  if (!w || rm.pref === 'any') return ''; // '아무거나'는 안내 없음 (사용자 12/2)
  const when = w.at >= 60000 ? `${w.at / 60000}분이` : `${w.at / 1000}초가`;
  return rm.ok & (w.mode === '1v1' ? OK1 : OK2) ? `이제 ${MODE_TXT[w.mode]}도 잡혀요` : `${when} 지나면 ${MODE_TXT[w.mode]}도 잡혀요`;
}

function render() {
  el.classList.toggle('hit', rm.st === 'hit');
  document.body.classList.toggle('rm-waiting', rm.st === 'wait' && !IS_MOBILE);
  if (IS_MOBILE) { el.innerHTML = ''; return; } // 휴대폰: 아무것도 안 보임 (12/2 사용자 — 예전 '🔒 PC에서만' 안내도 없앰)
  if (rm.st === 'idle') { el.innerHTML = '<button class="rm-btn" data-a="go" type="button">🏓 랜덤 매칭</button>'; return; }
  if (rm.st === 'wait') {
    const h = homeInfo(), bn = rm.bfg ? crewAd()?.rmBoat?.()?.n ?? 1 : 0;
    const lbl = rm.bfg ? `🐋 배로 올 선원 찾는 중… (${bn}/3)` : rm.pref === 'bf' ? '🐋 대어잡이 선원 찾는 중…' : !h ? '상대 찾는 중…' : h.alone ? `${h.t + 1}번 탁구대로 올 상대 찾는 중…` : `${h.t + 1}번 탁구대 · ${h.need}명 더 모으는 중…`;
    rm.homeKey = h ? `${h.alone}:${h.need}` : rm.bfg ? 'b' + bn : '';
    el.innerHTML = `<div class="rm-card"><div class="rm-row"><i class="rm-spin"></i><div><div class="rm-time">${mmss((performance.now() - rm.since) / 1000)}</div><div class="rm-lbl">${lbl}</div></div>`
      + '<button class="rm-x" data-a="stop" type="button">취소</button></div>'
      + ((h && !h.alone) || rm.bfg ? '' : `<div class="rm-chips">${PREFS.filter(([k]) => !(h && k === 'bf')).map(([k, t]) => `<button class="rm-chip${rm.pref === k ? ' on' : ''}" data-p="${k}" type="button">${t}</button>`).join('')}</div>`)
      + `<div class="rm-hint">${hintTxt()}</div><div class="rm-fun"><span>${funTxt((performance.now() - rm.since) / 1000)}</span></div></div>`;
    return;
  }
  const f = rm.found || {}, n = hitNum();
  el.innerHTML = `<div class="rm-hit"><div class="rm-n${n === '🏓' || n === '🐋' ? ' ico' : ''}"><span>${n}</span></div><div>`
    + `<div class="rm-t1">${f.boat ? '🐋' : '🏓'} 매칭 성공!</div><div class="rm-t2">하던 일을 마무리해 주세요</div>`
    + (f.boat ? `<div class="rm-t3">🐋 대어잡이 배 · ${f.n}명${f.vs ? ` · 같이 ${f.vs}` : ''} — 곧 배로 이동해요</div></div></div>`
      : `<div class="rm-t3">${f.t || 1}번 탁구대 · ${MODE_TXT[f.mode] || '1대1'}${f.vs ? ` · vs ${f.vs}` : ''} — 곧 이동해요</div></div></div>`);
}

// 매칭 성공 뒤 시간표(12/2 사용자 확정): 0초 알림 → 3초 '3' → 4초 '2' → 5초 '1' → 6초 GO(이동). 참고 소리처럼 1초 간격
export const HIT_WARN = 3, HIT_COUNT = 3, HIT_GO = HIT_WARN + HIT_COUNT, HIT_END = HIT_GO + 0.5;
const HIT_CHECK = 2.5; // 같은 판 사람들이 모두 이 탁구대를 예약했나 보는 때 (GO 직전에도 한 번 더)
const hitEl = () => (performance.now() - rm.found.at) / 1000;
function hitNum() {
  const e = rm.found ? hitEl() : 0;
  if (e < HIT_WARN) return rm.found?.boat ? '🐋' : '🏓';
  if (e < HIT_GO) return String(HIT_COUNT - Math.floor(e - HIT_WARN));
  return 'GO';
}
function hitStart(found) {
  rm.st = 'hit'; rm.found = { ...found, at: performance.now() };
  plazaApi.sendInfo?.();
  blinkTitle();
  const t0 = audioNow(); // 소리는 처음에 한꺼번에 예약 → 탭이 뒤에 있어도 박자가 안 밀림
  const snd = rm.found.snd = [playCountdown('found', t0)];
  for (let i = 0; i < HIT_COUNT; i++) snd.push(playCountdown('beep', t0 + HIT_WARN + i));
  snd.push(playCountdown('go', t0 + HIT_GO));
  shownN = '🏓';
  render();
  waves('🏓');
}

let tick = 0, shownSec = -1, shownN = '';
function loop() {
  if (rm.st === 'wait') {
    const s = Math.floor((performance.now() - rm.since) / 1000);
    if (s !== shownSec) {
      shownSec = s; const t = el.querySelector('.rm-time'); if (t) t.textContent = mmss(s);
      const f = el.querySelector('.rm-fun'), txt = funTxt(s); // 5초마다 문구 바꾸기 (바뀔 때만 다시 그려 살짝 떠오르게)
      if (f && f.textContent !== txt) f.innerHTML = `<span>${txt}</span>`;
    }
  } else if (rm.st === 'hit' && !rm.found.frozen) {
    if (hitEl() >= HIT_CHECK && !rm.found.checked && rm.found.ids) { // 카운트다운 소리 전에 한 번 (상태가 오가기 충분한 때)
      rm.found.checked = true;
      if (!matchOk()) { requeue('같이 칠 사람이 다른 매칭으로 가서 다시 랜덤 매칭을 기다려요'); return; }
    }
    if (hitEl() >= HIT_END) done();
    else { const n = hitNum(); if (n !== shownN) { shownN = n; render(); waves(n); } }
  }
}
tick = setInterval(loop, 50); // rAF 말고 타이머: 탭이 뒤에 있어도(느리게라도) 넘어감

const DEMO = new URLSearchParams(location.search).has('rmdemo'); // 1단계 시험용: 주소 끝 ?rmdemo=1 → 누르고 5초 뒤 가짜 '매칭 성공!' (이동은 안 함)
function start(quiet = false) {
  rm.st = 'wait'; rm.since = performance.now(); rm.at = Date.now(); rm.lastAct = Date.now(); rm.placed = null; rm.ok = okNow(rm.pref, 0); shownSec = -1; shuffleFun();
  if (!quiet) playUI('click');
  countWait(); render(); plazaApi.sendInfo?.();
  if (DEMO) { const at = rm.since; setTimeout(() => { if (rm.st === 'wait' && rm.since === at) rmDebug.demo('hit'); }, 5000); }
}
// 왼쪽 위 '🏓 랜덤 매칭': 탁구대에 서 있으면 — 방장은 '🔀 랜덤으로 모으기'와 같음 · 아니면 걸어 나와서 줄 섬 (사용자 12/3)
function goBtn() {
  const seat = plazaApi.seat?.();
  const b = crewAd()?.rmBoat?.();
  if (b?.me) { // 🐋 배 위: 선장은 '🔀 랜덤 선원 모으기'와 같음 · 아니면 내려서 줄 섬
    if (b.cap && b.n < 3 && crewAd()?.gather?.(true)) return;
    crewAd()?.leave?.();
  }
  if (!seat) { start(); return; }
  const st = plazaApi.table?.(seat.t);
  if (st?.host?.me && st.n < 4 && !st.kim && !st.rsv && !st.busy && !st.soon) { startGather(seat.t); return; }
  plazaApi.stepOff?.();
  start();
}
// 🏓 내 탁구대로 사람 모으기 (방장만, 자리 판 버튼)
function startGather(t) {
  rm.home = { t };
  start();
}
// 모으는 중인 내 탁구대: 혼자인가(칩 그대로 1대1·2대2) · 몇 명 더 필요한가
function homeInfo() {
  if (!rm.home) return null;
  const st = plazaApi.table?.(rm.home.t);
  if (!st) return null;
  return { t: rm.home.t, alone: st.n <= 1, need: 4 - st.n, st };
}
// 🐋 배 위 선장: 랜덤 선원 모으기 (games/bigfish/plazaCrew.js 배 앞 창 단추 → 여기)
function startBoatGather() {
  if (rm.st === 'hit' || rm.st === 'go') return false;
  rm.pref = 'bf'; rm.bfg = true; rm.home = null;
  start();
  return true;
}
function stop(msg = '') {
  rm.st = 'idle'; rm.found = null; rm.rsv = null; rm.home = null; rm.bfg = false; rm.qm = false;
  if (msg.trim()) hud.toast(msg, 2600); else if (!msg) playUI('click');
  render(); plazaApi.sendInfo?.();
}
// 매칭이 깨짐 → 원래 줄 선 시각 그대로 다시 기다림 (먼저 기다린 차례를 잃지 않게)
function requeue(msg) {
  for (const o of rm.found?.snd || []) try { o?.disconnect(); } catch { /* 이미 끝남 */ } // 미리 예약한 3·2·1·GO 소리 끄기
  if (rm.qm) { // ⚡ 빠른 매치로 잡힌 판: 옛 줄로 가지 않고 빠른 매치 모집/참가를 되살림 (ui/quickMatch.js)
    rm.qm = false; rm.st = 'idle'; rm.found = null; rm.rsv = null; rm.placed = null;
    render(); plazaApi.sendInfo?.();
    addon('quickMatch')?.matchFail?.('같이 할 사람이 다른 매칭과 겹쳐서 다시 모집 중이에요');
    return;
  }
  rm.st = 'wait'; rm.found = null; rm.rsv = null; rm.placed = null; rm.lastAct = Date.now(); shownSec = -1;
  hud.toast(msg, 2800);
  render(); plazaApi.sendInfo?.();
}
// GO: 예약된 자리로 순간이동 (ui/plaza.js rmPlace — 낚시·09시·창은 닫힘, 준비 완료)
// 화면이 잠깐 어두워졌다 탁구대 앞에서 밝아짐 (사용자 12/2 — 툭 바뀌지 않게, 낚시 카메라가 되돌아가는 움직임과 안 섞이게)
const fadeEl = Object.assign(document.createElement('div'), { id: 'rm-fade' });
fadeEl.style.cssText = 'position:fixed;inset:0;z-index:300;background:#0b1020;opacity:0;pointer-events:none;transition:opacity .22s ease-in';
document.body.appendChild(fadeEl);
const FADE_IN = 220, FADE_HOLD = 160;
// GO 직후 ~ 경기 소개(intro)가 나올 때까지 클릭 막기 (12/3 사용자 — 이동하자마자 누른 클릭이 바닥 걷기가 돼 탁구대를 벗어나던 문제)
// 상대가 늦으면 BLOCK_MAX 뒤 풀림 (그 뒤는 예전처럼 15초 기다렸다 다시 줄 섬)
const blockEl = Object.assign(document.createElement('div'), { id: 'rm-block', innerHTML: '<span>🏓 탁구대로 왔어요 · 곧 경기가 시작돼요</span>' });
const BLOCK_TXT = { t: '🏓 탁구대로 왔어요 · 곧 경기가 시작돼요', b: '🐋 배에 탔어요 · 선원이 모이면 바로 출항해요' };
for (const ev of ['pointerdown', 'pointerup', 'click', 'contextmenu', 'wheel']) blockEl.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
document.body.appendChild(blockEl);
const BLOCK_MAX = 4000;
let blockAt = 0;
function block(on, boat = false) { blockAt = on ? Date.now() : 0; blockEl.classList.toggle('on', on); if (on) blockEl.firstChild.textContent = BLOCK_TXT[boat ? 'b' : 't']; }
setInterval(() => { // 풀기: 경기 소개 시작 · 시간 넘김 · 탁구대에서 내려옴(연결 실패 등) · 🐋 출항(덮개)·배에서 내림
  const there = plazaApi.seat?.() || crewAd()?.aboard?.();
  if (blockAt && (document.body.classList.contains('intro') || document.body.classList.contains('cover-on') || Date.now() - blockAt > BLOCK_MAX || (rm.st !== 'go' && !there))) block(false);
}, 100);
function done() {
  if (!matchOk()) { requeue('같이 칠 사람이 다른 매칭으로 가서 다시 랜덤 매칭을 기다려요'); return; }
  const r = rm.rsv;
  if (!r) { rm.st = 'idle'; rm.found = null; rm.rsv = null; render(); plazaApi.sendInfo?.(); return; }
  const qmGo = rm.qm; rm.qm = false;
  rm.st = 'go'; // 어두워지는 동안에도 예약은 그대로 보임 (다른 PC의 이동 전 확인)
  const ids = rm.found?.ids || [];
  block(true, !!r.b);
  fadeEl.style.transition = 'opacity .22s ease-in'; fadeEl.style.opacity = '1';
  setTimeout(() => {
    rm.st = 'idle'; rm.found = null; rm.rsv = null;
    render();
    rm.qm = qmGo; // place 뒤 rm.placed.qm에 실림
    if (r.b) { if (!crewAd()?.rmPlace?.(r, ids)) { block(false); hud.toast('🐋 배로 가지 못했어요', 2600); } } // 🐋 배 위 자리로 (오지 않는 선원은 plazaCrew가 기다림)
    else if (plazaApi.place?.(r)) rm.placed = { t: r.t, at: Date.now(), qm: rm.qm };
    else { block(false); hud.toast('경기 중이라 매칭된 탁구대로 가지 못했어요', 2600); }
    rm.qm = false;
    plazaApi.sendInfo?.();
    setTimeout(() => { // 그사이 낚시가 멈추며 걸어 둔 카메라 되돌리기를 끊고 탁구대 뒤 카메라로
      plazaApi.resetCam?.();
      fadeEl.style.transition = 'opacity .4s ease-out'; fadeEl.style.opacity = '0';
    }, FADE_HOLD);
  }, FADE_IN);
}

// ───── 대기열 · 짝 정하기 (규칙은 ui/rmRules.js) ─────
const byAt = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
const recentT = new Map(); // 방금 짝을 보낸 탁구대 → 이 시각까지는 다시 안 고름
const recent = new Map(); // 방금 짝지어 보낸 사람 id → 이 시각까지는 다시 안 고름 (상태가 바뀌어 오기 전에 두 번 고르지 않게)
const waited = () => performance.now() - rm.since;
// 내 '지금 OK인 것'이 바뀌면(30초·1분) 상태로 알림 + 카드 안내 바꾸기
function refreshOk() {
  const k = okNow(rm.pref, waited());
  if (k === rm.ok) return;
  rm.ok = k;
  plazaApi.sendInfo?.();
  render();
}
// 지금 줄 선 사람들 (나 포함, 줄 선 순서). 휴대폰·김제빵 대결 중·탁구대에 선 사람은 빼고
// 탁구대에서 모으는 방장(rq.g)도 넣음: 혼자면 home(그 탁구대로 오게) · 2~3명이면 짝 정하기 차례만(only) — 그 탁구대는 rmRules ①
function queue() {
  const myId = plazaApi.myId?.();
  const q = [];
  const homeOf = (id, seat) => {
    const st = seat && plazaApi.table?.(seat.t);
    if (!st || st.host?.id !== id && !(st.host?.me && id === myId)) return null; // 방장만
    return st.n <= 1 ? { home: { t: seat.t, s: seat.s } } : { only: true };
  };
  if (rm.st === 'wait' && myId) {
    const h = rm.bfg ? { only: true } : rm.home ? homeOf(myId, plazaApi.seat?.()) : {};
    if (h) q.push({ id: myId, p: rm.pref, at: rm.at, ok: rm.ok, h: document.hidden, pid: account.loggedIn ? account.player?.id ?? null : null, me: true, ...h });
  }
  for (const p of plazaApi.people?.().values() ?? []) {
    if (!p.rq?.p || p.mob || p.kim || (p.seat && !p.rq.g)) continue;
    const bfg = p.rq.g && p.rq.p === 'bf';
    if (p.bf && !bfg) continue; // 🐋 배에 탄 사람 (선장의 선원 모으기만 줄에 — 짝 정하기 차례만)
    const h = bfg ? { only: true } : p.rq.g ? homeOf(p.id, p.seat) : {};
    if (h) q.push({ id: p.id, p: p.rq.p, at: p.rq.at, ok: p.rq.k, h: !!p.rq.h, pid: p.pid, ...h });
  }
  return q.sort(byAt);
}
function countWait(q = queue()) {
  const n = q.filter((x) => !x.only).length;
  if (n === rm.wait) return;
  rm.wait = n; // 화면엔 안 보임 (12/2 사용자: '현재 대기열' 자리에 재밌는 문구) — 점검용으로만 셈
}
// 실력 (SQL 62 pingpong_rm_skill, 0~1): 짝 정하는 PC만 서버에 물어봄. 손님·모르는 사람은 0.5(중간)
const skill = new Map(); // pid → { v, t }
let skillAsk = 0;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const skillOf = (x) => (x.pid && skill.get(String(x.pid))?.v) ?? 0.5;
function askSkill(q) {
  const now = Date.now();
  if (now - skillAsk < 3000) return;
  const ids = q.map((x) => x.pid && String(x.pid)).filter((id) => id && UUID.test(id) && !(now - (skill.get(id)?.t || 0) < 180000)).slice(0, 8);
  if (!ids.length) return;
  skillAsk = now;
  rmSkill(ids).then((r) => { const t = Date.now(); for (const id of ids) { const v = r?.[id]; skill.set(id, { v: typeof v === 'number' && v >= 0 && v <= 1 ? v : 0.5, t }); } });
}
// 줄 맨 앞 PC만 짝을 정한다 — 뒤로 숨은 탭은 건너뜀(브라우저가 숨은 탭 타이머를 늦춰서). 모두 숨었으면 맨 앞
function decide() {
  if (rm.st !== 'wait' || !plazaApi.connected?.()) return;
  const q = queue();
  countWait(q);
  if (!(q.find((x) => !x.h) || q[0])?.me) return;
  askSkill(q);
  const now = Date.now();
  const line = q.filter((x) => !x.only && !((recent.get(x.id) || 0) > now)).map((x) => ({ id: x.id, at: x.at, ok: x.ok, sk: skillOf(x), home: x.home }));
  const ppl = plazaApi.people?.();
  const tables = (plazaApi.tables?.() || []).map((st, t) => {
    if ((recentT.get(t) || 0) > now) return { free: false, gather: null }; // 방금 정한 탁구대 (예약이 오기 전)
    const h = st.host, g = h && (h.me ? (rm.home?.t === t && rm.st === 'wait' ? rm.at : null) : (ppl?.get(h.id)?.rq?.g ? ppl.get(h.id).rq.at : null));
    const ok = !st.busy && !st.soon && !st.kim && !st.rsv;
    return { free: ok && !st.n, gather: ok && g != null && st.n >= 2 && st.n < 4 ? { at: g, seats: st.seats.map((p) => p?.id ?? null) } : null };
  });
  if (decideBf(line, now)) return;
  const res = decidePairs(line, tables);
  if (!res) return;
  const m = { k: 'rmm', t: res.t, p: res.p, at: now };
  for (const id of res.add) recent.set(id, now + 10000);
  recentT.set(res.t, now + 3000);
  plazaApi.send?.(m);
  const me = plazaApi.myId?.();
  if (res.add.includes(me)) accept(m);
  else if (res.p.includes(me)) gathered(m);
}
// 🐋 대어잡이 배 (rmRules decideBoat): 배 자리 = 배 위 사람 + 예약('rsv') · 모으기 = 배 위 선장이 모으는 중
let recentBoat = 0;
function decideBf(line, now) {
  const b = crewAd()?.rmBoat?.();
  if (!b || recentBoat > now) return false;
  const ppl = plazaApi.people?.(), seats = [...b.seats];
  for (const p of ppl?.values() ?? []) { const r = p.rq?.r; if (r?.b && !seats[r.s]) seats[r.s] = 'rsv'; }
  if (rm.rsv?.b && !seats[rm.rsv.s]) seats[rm.rsv.s] = 'rsv';
  const cap = b.capId, gather = !!cap && (cap === plazaApi.myId?.() ? rm.bfg && rm.st === 'wait' : !!(ppl?.get(cap)?.rq?.g && ppl.get(cap).rq.p === 'bf'));
  const res = decideBoat(line, { open: b.open, seats, gather });
  if (!res) return false;
  const m = { k: 'rmm', b: 1, t: 0, p: res.p, at: now };
  for (const id of res.add) recent.set(id, now + 10000);
  recentBoat = now + 3000;
  plazaApi.send?.(m);
  const me = plazaApi.myId?.();
  if (res.add.includes(me)) acceptBoat(m);
  else if (res.p.includes(me)) boatGathered(m);
  return true;
}
// 🐋 배로 가는 짝 → 배 자리 예약 + '🐋 매칭 성공!' (배 자리 시각 = 짝 정한 시각 + 차례 → 먼저 기다린 사람이 선장)
function acceptBoat(m) {
  const me = plazaApi.myId?.(), s = m.p.indexOf(me);
  if (s < 0) return;
  const ppl = plazaApi.people?.(), nick = (id) => ppl?.get(id)?.nick || '?';
  const others = m.p.filter((id) => id && id !== me);
  rm.rsv = { b: 1, s, at: m.at + [1, 0, 2].indexOf(s) };
  hitStart({ boat: true, n: m.p.filter(Boolean).length, vs: others.map(nick).join('·'), ids: others, mAt: m.at });
}
// 🐋 내가 모으는 배에 사람이 옴 (선장 · 이미 탄 선원)
function boatGathered(m) {
  const n = m.p.filter((id) => id && !crewAd()?.rmBoat?.()?.seats.includes(id)).length;
  playCountdown('found');
  hud.toast(`🔀 랜덤으로 선원 ${n > 0 ? n + '명을 ' : ''}찾았어요! 곧 와요`, 3000);
  render();
}
// 짝이 정해짐 → 자리 예약 + '매칭 성공!'. 0칸 사람이 방장(자리 시각이 가장 이름)
function accept(m) {
  const me = plazaApi.myId?.(), i = m.p.indexOf(me);
  if (i < 0) return;
  const ppl = plazaApi.people?.(), nick = (id) => ppl?.get(id)?.nick || '?';
  const side = (s) => (s < 2 ? 0 : 1);
  const opp = [0, 1, 2, 3].filter((s) => side(s) !== side(i) && m.p[s]);
  const mate = [0, 1, 2, 3].find((s) => s !== i && side(s) === side(i) && m.p[s]);
  rm.rsv = { t: m.t, s: i, at: m.at + i };
  hitStart({ t: m.t + 1, mode: m.p.filter(Boolean).length === 2 ? '1v1' : '2v2', vs: opp.map((s) => nick(m.p[s])).join('·') + (mate != null ? ` (우리 팀 ${nick(m.p[mate])})` : ''), ids: m.p.filter((id) => id && id !== me), mAt: m.at });
}
// 이동 직전 확인: 같은 판 사람이 모두 이 탁구대를 예약했나 (짝 정하기가 두 PC에서 겹쳐 한 사람이 다른 매칭으로 갔을 때)
// 같은 탁구대를 다른 매칭이 잡았으면 늦게 정해진 쪽이 물러남
function matchOk() {
  const f = rm.found, r = rm.rsv, ppl = plazaApi.people?.();
  if (!f?.ids || !r || !ppl) return true;
  if (r.b) { // 🐋 같은 배 사람이 모두 배 자리를 예약했거나 벌써 배 위 · 배 자리를 다른 매칭이 먼저 잡았으면 물러남
    for (const id of f.ids) { const o = ppl.get(id); if (!o?.rq?.r?.b && !(o?.bf && !o.bf.o)) return false; }
    for (const p of ppl.values()) {
      const o = p.rq?.r;
      if (!o?.b || f.ids.includes(p.id)) continue;
      const oAt = o.at - [1, 0, 2].indexOf(o.s); // 그 매칭을 정한 시각 — 배는 한 척이라 먼저 정해진 쪽이 감
      if (oAt < f.mAt || (oAt === f.mAt && p.id < plazaApi.myId?.())) return false;
    }
    return crewAd()?.rmBoat?.()?.open !== false;
  }
  for (const id of f.ids) { // 예약했거나, 먼저 GO가 와서 벌써 그 탁구대에 섰거나 (짝 정한 PC가 조금 먼저 성공을 받음)
    const o = ppl.get(id);
    if (o?.rq?.r?.t !== r.t && o?.seat?.t !== r.t) return false;
  }
  for (const p of ppl.values()) {
    const o = p.rq?.r;
    if (!o || o.t !== r.t || f.ids.includes(p.id)) continue;
    const oAt = o.at - o.s;
    if (oAt < f.mAt || (oAt === f.mAt && p.id < plazaApi.myId?.())) return false;
  }
  return true;
}
function onMatchMsg(m, from) {
  if (!from?.rq) return; // 줄에 선 사람이 보낸 것만 (보낸 뒤 바로 예약 상태가 될 수 있음)
  if (m.b === 1) { // 🐋 배
    if (!Array.isArray(m.p) || m.p.length !== 3 || !m.p.every((id) => id === null || (typeof id === 'string' && id.length <= 16)) || !fin(m.at)) return;
    const ids = m.p.filter(Boolean), me = plazaApi.myId?.();
    if (ids.length < 2 || new Set(ids).size !== ids.length || !ids.includes(me)) return;
    recentBoat = Date.now() + 3000;
    if (crewAd()?.aboard?.()) boatGathered(m); // 내가 탄 배로 사람이 옴
    else if (rm.st === 'wait' && rm.pref === 'bf' && !rm.home && !rm.bfg) acceptBoat(m);
    return;
  }
  if (!Array.isArray(m.p) || m.p.length !== 4 || !m.p.every((id) => id === null || (typeof id === 'string' && id.length <= 16))) return;
  const ids = m.p.filter(Boolean);
  if (ids.length < 2 || new Set(ids).size !== ids.length || !ids.includes(plazaApi.myId?.())) return;
  if (!Number.isInteger(m.t) || m.t < 0 || m.t >= NT || !fin(m.at)) return;
  if (ids.length !== 2 && ids.length !== 4) return;
  const seat = plazaApi.seat?.(), me = plazaApi.myId?.();
  if (seat?.t === m.t && m.p[seat.s] === me) { gathered(m); return; } // 내 탁구대로 사람이 옴
  if (rm.st === 'wait' && !rm.home) accept({ t: m.t, p: m.p, at: m.at });
}
// 🏓 탁구대에서 모으기: 짝이 정해짐 → 서 있던 사람은 모두 바로 준비 완료 (새로 온 사람이 GO에 서면 바로 시작)
function gathered(m) {
  plazaApi.setReady?.();
  const seats = plazaApi.table?.(m.t)?.seats || [];
  const n = m.p.filter((id) => id && !seats.some((p) => p?.id === id)).length; // 새로 오는 사람 수
  if (rm.home?.t === m.t) { rm.st = 'idle'; rm.home = null; rm.regather = { t: m.t }; render(); plazaApi.sendInfo?.(); } // 연결 못 하면 다시 모음 (roomEnd)
  playCountdown('found');
  hud.toast(`🔀 랜덤으로 ${n > 0 ? n + '명을 ' : ''}찾았어요! 곧 와요 (준비 완료로 바꿨어요)`, 3200);
}
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function cleanRq(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.r?.b) { const r = v.r; return Number.isInteger(r.s) && r.s >= 0 && r.s < 3 && fin(r.at) ? { r: { b: 1, s: r.s, at: r.at } } : null; } // 🐋 배 자리 예약
  if (v.r) { const r = v.r; return Number.isInteger(r.t) && r.t >= 0 && r.t < NT && Number.isInteger(r.s) && r.s >= 0 && r.s < 4 && fin(r.at) ? { r: { t: r.t, s: r.s, at: r.at } } : null; }
  return PREF_KEYS.includes(v.p) && fin(v.at) ? { p: v.p, at: v.at, k: Number.isInteger(v.k) ? v.k & (OK1 | OK2 | OKB | OKB2) : 0, h: v.h ? 1 : 0, g: v.g ? 1 : 0 } : null;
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
  state: () => (rm.st === 'wait' ? { p: rm.pref, at: rm.at, k: rm.ok, ...(document.hidden ? { h: 1 } : {}), ...(rm.home || rm.bfg ? { g: 1 } : {}) } : (rm.st === 'hit' || rm.st === 'go') && rm.rsv ? { r: rm.rsv } : null),
  clean: cleanRq,
  msgKind: 'rmm',
  onMsg: onMatchMsg,
  reserve: (p) => { const r = p ? p.rq?.r ?? null : rm.st === 'hit' || rm.st === 'go' ? rm.rsv : null; return r?.b ? null : r; }, // 예약된 탁구대 자리 (ui/plaza.js tableState) — 🐋 배 예약은 빼고
  // 🐋 배 예약 · 배 위 선장 모으기 (games/bigfish/plazaCrew.js가 부름)
  boatRsv: (p) => (p ? (p.rq?.r?.b ? p.rq.r : null) : (rm.st === 'hit' || rm.st === 'go') && rm.rsv?.b ? rm.rsv : null),
  boatGather: (on) => (on ? startBoatGather() : (rm.bfg && stop(), true)),
  beforeBoard: (dry = false) => { // dry = 막는지만 보기(끄지 않음) // 배에 직접 타기 전: 매칭 성공 뒤엔 막고, 기다리는 중이면 끔 (④ — 대어잡이 도중 탁구로 끌려가지 않게)
    // 돌려줌: { no: 막는 이유 } · { off: true } = 랜덤 매칭을 껐음 (안내는 배 쪽에서 '배에 탔어요'와 한 줄로) · null
    if (rm.st === 'hit' || rm.st === 'go') return { no: rm.rsv?.b ? '🔀 곧 매칭된 배로 이동해요' : '🔀 곧 매칭된 탁구대로 이동해요' };
    if (rm.st === 'wait' && !rm.bfg) { if (!dry) stop(' '); return { off: true }; }
    return null;
  },
  restart: () => { if (rm.st === 'idle' && !QM) { rm.pref = 'bf'; start(true); } }, // 🐋 배로 왔는데 선원이 안 옴 → 다시 줄 섬 (⚡ 빠른 매치 중이면 안 섬)
  qmMode: () => QM,
  beforeSit: () => {
    if (rm.st === 'hit' || rm.st === 'go') return '🔀 곧 매칭된 탁구대로 이동해요';
    if (rm.st === 'wait') stop(rm.home ? '자리를 옮겨서 랜덤으로 모으기를 껐어요' : '탁구대에 직접 서서 랜덤 매칭을 껐어요');
    return '';
  },
  // 🏓 탁구대 자리 판: 방장만 '🔀 랜덤으로 모으기'(누르면 '모으기 취소'), 다른 사람은 모으는 중이라는 글
  panelExtra: (st) => {
    if (QM || IS_MOBILE || !st || st.busy || st.soon) return '';
    const mine = rm.home?.t === st.t && rm.st === 'wait';
    if (st.host?.me) {
      if (mine) return '<button class="small" data-pzt="ad:randomMatch:gather">🔀 모으기 취소</button>';
      if (st.n < 4 && !st.kim && !st.rsv && rm.st !== 'hit') return '<button class="small" data-pzt="ad:randomMatch:gather">🔀 랜덤으로 모으기</button>';
      return '';
    }
    return gatheringAt(st) ? `<small class="pzt-kimtip">🔀 방장이 랜덤으로 ${4 - st.n}명 더 모으는 중 · 다 모이면 바로 시작해요</small>` : '';
  },
  // 경기 끝 자리 판: '🔁 한 판 더' 옆에 '🔀 다시 랜덤' → 탁구대에서 내려와 바로 랜덤 매칭
  afterBtn: (st, after) => (after && !QM && !IS_MOBILE && rm.st === 'idle' ? '<button class="big rm-again" data-pzt="ad:randomMatch:again">🔀 다시 랜덤</button>' : ''),
  panelClick: (k, st) => {
    if (k === 'again') { if (rm.st === 'idle') { plazaApi.stepOff?.(); start(); } return; }
    if (k !== 'gather' || !st?.host?.me) return;
    if (rm.home) stop(); else if (rm.st === 'idle') startGather(st.t);
  },
  longAfk: (t) => !!gatheringAt(plazaApi.table?.(t)), // 모으는 탁구대는 자리 비움 2분
  noAfk: (t) => rm.st !== 'idle' && rm.home?.t === t, // 모으는 방장 자신은 자리 비움 없음 (기다리는 건 자리를 비운 게 아님 — 2분 움직임 없으면 랜덤 매칭이 먼저 끔)
  // 랜덤으로 온 판이 '상대와 연결하지 못했어요'(ui/room.js timeout)로 끝나면 바로 다시 줄 섬
  roomEnd: (r, why) => {
    const rg = rm.regather;
    rm.regather = null;
    // 모아서 연 판이 '상대와 연결하지 못했어요'면 방장은 다시 모으기 (온 사람은 아래에서 다시 줄 섬)
    if (rg && rg.t === r.pt && why === 'timeout' && rm.st === 'idle' && plazaApi.seat?.()?.t === rg.t && plazaApi.table?.(rg.t)?.host?.me) {
      rm.home = { t: rg.t }; start(true); hud.toast('상대와 연결하지 못해서 다시 랜덤으로 모아요', 2800); return;
    }
    const pl = rm.placed;
    if (!pl || r.pt !== pl.t) return;
    rm.placed = null;
    if (why !== 'timeout' || rm.st !== 'idle') return;
    if (plazaApi.seat?.()?.t === pl.t) plazaApi.stepOff?.();
    if (pl.qm) { hud.toast('상대와 연결하지 못했어요 · 다시 ⚡ 빠른 매치를 눌러 주세요', 3000); return; }
    start(true); hud.toast('상대와 연결하지 못해서 다시 랜덤 매칭을 기다려요', 2800);
  },
});
// 모으기가 아직 이어지나 — 내려왔거나·방장이 아니거나·다 찼거나·경기가 시작되면 끝
function homeOk() {
  const seat = plazaApi.seat?.(), h = homeInfo();
  if (!seat || seat.t !== rm.home.t || !h) { stop('탁구대에서 내려와서 랜덤으로 모으기를 껐어요'); return false; }
  if (!h.st.host?.me) { stop('방장이 아니라서 랜덤으로 모으기를 껐어요'); return false; }
  if (h.st.busy || h.st.soon || h.st.kim) { stop(' '); return false; }
  if (h.st.n >= 4) { stop('자리가 다 차서 랜덤으로 모으기를 마쳤어요'); return false; }
  if (`${h.alone}:${h.need}` !== rm.homeKey) render(); // 혼자 ↔ 여럿 바뀌면 카드 글·칩
  return true;
}
// 🐋 배 선원 모으기가 이어지나 — 배에서 내렸거나·선장이 아니거나·출항했으면 끝 (꽉 차면 plazaCrew가 출항)
function boatOk() {
  const b = crewAd()?.rmBoat?.();
  if (!b?.me || !b.gather) { stop(b?.me && !b.open ? ' ' : b?.me ? '랜덤 선원 모으기를 껐어요' : '배에서 내려서 랜덤 선원 모으기를 껐어요'); return false; }
  if (('b' + b.n) !== rm.homeKey) render();
  return true;
}
// 이 탁구대 방장이 랜덤으로 모으는 중인가
function gatheringAt(st) {
  const h = st?.host;
  if (!h) return false;
  if (h.me) return rm.st === 'wait' && rm.home?.t === st.t;
  return !!plazaApi.people?.().get(h.id)?.rq?.g;
}
document.addEventListener('visibilitychange', () => { if (rm.st === 'wait') plazaApi.sendInfo?.(); }); // 숨은 탭은 짝 정하는 역할을 넘김

// 짝 메시지를 놓쳐도(경기 뒤 광장 채널에 다시 들어가는 순간 등) 내 탁구대에 랜덤 예약이 보이면 '찾았어요'와 똑같이
// (랜덤 예약은 빈 탁구대·모으는 탁구대에만 생기니, 내가 서 있는 탁구대에 생겼다면 모으기로 온 사람)
let rsvSeen = '';
function rsvCheck() {
  const seat = plazaApi.seat?.(), st = seat && rm.st !== 'hit' ? plazaApi.table?.(seat.t) : null;
  const key = st?.rsv && !st.busy ? st.owners.filter((p) => p.rsv).map((p) => p.id).join() : '';
  if (key === rsvSeen) return;
  rsvSeen = key;
  if (!key) return;
  const sent = rm.home?.t === seat.t;
  if (sent) { rm.st = 'idle'; rm.home = null; rm.regather = { t: seat.t }; render(); plazaApi.sendInfo?.(); }
  if (sent || !plazaApi.isReady?.()) { plazaApi.setReady?.(); playCountdown('found'); hud.toast('🔀 랜덤으로 사람을 찾았어요! 곧 와요 (준비 완료로 바꿨어요)', 3200); }
}
setInterval(() => {
  rsvCheck();
  if (rm.regather && plazaApi.inGame?.()) rm.regather = null;
  if (rm.st === 'wait') {
    if (game) { stop('경기를 시작해서 랜덤 매칭을 껐어요'); return; }
    // 2분 자리 비움 (09시 중엔 덮개 안 게임 입력이 여기 안 잡혀서 빼고 셈)
    if (document.body.classList.contains('cover-on')) rm.lastAct = Date.now();
    else if (Date.now() - rm.lastAct > AFK_MS) { stop('2분 동안 움직임이 없어서 랜덤 매칭에서 빠졌어요'); return; }
    if (rm.home && !homeOk()) return;
    if (rm.bfg && !boatOk()) return;
    refreshOk();
    decide();
  }
  // 순간이동했는데 경기가 안 시작되면 (상대가 안 옴) → 내려와서 다시 줄 서기
  if (rm.placed && rm.st === 'idle') {
    if (plazaApi.inGame?.()) rm.placed = null;
    else if (plazaApi.busy?.()) { /* 경기 채널에 들어가는 중 — 안 되면 roomEnd */ }
    else if (Date.now() - rm.placed.at > PLACE_WAIT) {
      const t = rm.placed.t, qmP = rm.placed.qm; rm.placed = null;
      if (plazaApi.seat?.()?.t === t) {
        plazaApi.stepOff?.();
        if (qmP) hud.toast('상대가 오지 않았어요 · 다시 ⚡ 빠른 매치를 눌러 주세요', 3000);
        else { start(true); hud.toast('상대가 오지 않아서 다시 랜덤 매칭을 기다려요', 2800); }
      }
    }
  }
}, 500);
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { rm.lastAct = Date.now(); }, { capture: true, passive: true });

el.addEventListener('click', (e) => {
  e.stopPropagation();
  const a = e.target.closest('[data-a]')?.dataset.a, p = e.target.closest('[data-p]')?.dataset.p;
  if (a === 'go') goBtn();
  else if (a === 'stop') stop();
  else if (p) { rm.pref = p; rm.ok = okNow(p, waited()); playUI('click'); render(); plazaApi.sendInfo?.(); }
});
el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 바닥 클릭(걷기)으로 새지 않게

// 보이기: 광장 화면 · 낚시 중 · 09시 덮개 위. 경기·대기 화면에선 숨김
const plazaOn = (lobby) => lobby && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden') && !document.body.classList.contains('intro');
function vis() {
  const lobby = document.getElementById('lobby');
  const on = !IS_MOBILE && (document.body.classList.contains('cover-on') || plazaOn(lobby)); // 휴대폰은 늘 숨김
  el.classList.toggle('hidden', !on);
  document.body.classList.toggle('rm-shown', on);
}
setInterval(vis, 300);
vis();
render();

// ⚡ 빠른 매치(ui/quickMatch.js)가 짝을 정하면 여기로 — 옛 랜덤 매칭과 같은 '매칭 성공 → 3·2·1 → GO 순간이동'
// m = 탁구 { t, p: [0~3칸 id | null], at } · 🐋 배 { b: 1, p: [배 자리 0~2 id | null], at }
export function rmQuick(m) {
  if (rm.st !== 'idle') return false;
  rm.qm = true;
  if (m.b) acceptBoat(m); else accept(m);
  if (rm.st !== 'hit') rm.qm = false;
  return rm.st === 'hit';
}
export const rmBusy = () => rm.st === 'hit' || rm.st === 'go';

// 시안 확인용 (1단계): __smash.rm.demo('wait' | 'hit' | 'idle')
export const rmDebug = {
  rm, decide, skill, recent, queue, matchOk, // 점검용 (짝 정하기를 바로 한 번 · 실력 바꾸기)
  demo(st = 'hit', o = {}) {
    if (st === 'wait') { rm.st = 'wait'; rm.since = performance.now() - (o.sec ?? 42) * 1000; rm.wait = o.n ?? 3; if (o.freeze) clearInterval(tick); }
    else if (st === 'hit') { // o.el: 성공 뒤 몇 초인 모습으로 (스크린샷용, freeze와 같이)
      hitStart({ t: o.t ?? 2, mode: o.mode ?? '1v1', vs: o.vs ?? '김철수' });
      if (o.el != null) rm.found.at = performance.now() - o.el * 1000;
      if (o.freeze) rm.found.frozen = true;
    }
    else rm.st = 'idle';
    render();
  },
};
