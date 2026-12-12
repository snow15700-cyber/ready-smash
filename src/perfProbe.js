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
// 재는 동안 '느리면 저절로 가볍게'(plazaLook liteGuard)·유리 지킴이(main glassGuard)가 끼어들지 않게
export const hold = { on: false };
