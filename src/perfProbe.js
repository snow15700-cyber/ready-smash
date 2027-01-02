// 🔎 렉 찾기 판의 '시간 재기' 도우미 (optimization.md 9번). 주소에 ?fps=1이 있을 때만 잰다 — 없으면 아무것도 안 함(거의 공짜)
// 쓰는 법: const t = pnow(); 무언가(); plap('이름', t);  → 이번 프레임에 '이름'이 쓴 시간(ms)이 쌓임 (ui/perfPanel.js가 읽고 비움)
export const PERF_ON = new URLSearchParams(location.search).has('fps');
export const lap = new Map(); // 이름 → 이번 프레임 ms
export const pnow = PERF_ON ? () => performance.now() : () => 0;
export function plap(name, t0) {
  if (!PERF_ON) return;
  lap.set(name, (lap.get(name) || 0) + performance.now() - t0);
}
// 이번 프레임에 일어난 일 (그림자 다시 그림 등) — 툭 끊김 기록에 같이 적음
export const events = new Set();
export function pevent(name) { if (PERF_ON) events.add(name); }
// 시각이 있는 일 (프레임 밖에서 끝나는 일도 — 셰이더 준비 끝, 창 바뀜 등). 끊김 기록에 '그 전 1.5초 안에 있었던 일'로 붙음
export const marks = [];
export function pmark(name) { if (!PERF_ON) return; marks.push({ t: performance.now(), name }); if (marks.length > 80) marks.shift(); }
// 🚪 접속 단계별 시각 (주소를 연 뒤 초, optimization.md 18번) — 렉 찾기 판 기록의 '접속 기록'에 그대로 나옴
export const entryLog = [];
export function estep(name) { if (PERF_ON && entryLog.length < 40) entryLog.push({ t: performance.now(), name }); }
if (PERF_ON) {
  estep('게임 코드 시작');
  addEventListener('blur', () => pmark('다른 창으로 감'));
  addEventListener('focus', () => pmark('이 창으로 돌아옴'));
  document.addEventListener('visibilitychange', () => pmark(document.hidden ? '탭 숨김' : '탭 보임'));
}
// 재는 동안 '느리면 저절로 가볍게'(plazaLook liteGuard)·유리 지킴이(main glassGuard)가 끼어들지 않게
export const hold = { on: false };
// 렉 찾기 판이 켜져 있으면 그 판 (main.js가 넣음) — 광장과 그림판이 따로인 내 집·마을(homeView.js)도 매 프레임 여기로 알림. 없으면 null
export const probe = { panel: null };
