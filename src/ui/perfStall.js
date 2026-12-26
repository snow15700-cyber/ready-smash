// 🔎 툭 끊긴 동안 '누가 멈췄나' 가리기 (?fps=1 렉 찾기 판 전용, optimization.md 9장)
//  화면 시계 = 게임이 도는 줄(메인 스레드)에서 4ms마다 똑딱 · 일꾼 시계 = 따로 도는 줄(워커)에서 10ms마다 똑딱
//   화면 시계가 계속 똑딱였는데 끊김 → 게임은 한가했고 화면 내보내기(그래픽 카드·브라우저)를 기다림
//   화면 시계만 멈춤 → 게임 쪽 계산·메모리 정리 · 둘 다 멈춤 → 노트북 전체가 바쁨(다른 프로그램 등)
const clock = () => performance.timeOrigin + performance.now(); // 일꾼과 맞춰 보게 같은 기준
const KEEP = 90000;

export function createStall() {
  const mains = [], works = [];
  let hasWorker = false;
  const add = (list, a, b) => { list.push([a, b]); while (list.length && list[0][1] < b - KEEP) list.shift(); };
  let last = clock();
  const tick = () => { const t = clock(); if (t - last > 20) add(mains, last, t); last = t; setTimeout(tick, 4); };
  tick();
  try {
    const src = 'let l=performance.timeOrigin+performance.now();setInterval(()=>{const t=performance.timeOrigin+performance.now();if(t-l>30)postMessage([l,t]);l=t},10);postMessage(0)';
    const w = new Worker(URL.createObjectURL(new Blob([src])));
    w.onmessage = (e) => { hasWorker = true; if (e.data) add(works, ...e.data); };
  } catch { /* 일꾼을 못 쓰면 화면 시계만 */ }
  const longest = (list, a, b) => list.reduce((m, [x, y]) => Math.max(m, Math.min(y, b) - Math.max(x, a)), 0);
  // a~b(performance.now 기준 ms) 동안 가장 길게 멈춘 시간 { main, work(없으면 null) }
  return (a, b) => { const o = performance.timeOrigin; return { main: longest(mains, a + o, b + o), work: hasWorker ? longest(works, a + o, b + o) : null }; };
}
// 글로: 끊긴 ms와 두 시계가 멈춘 시간 → 까닭
export function stallText(ms, { main, work }) {
  if (work != null && work > ms * 0.5) return '노트북 전체가 바쁨(다른 프로그램·백신·절전 등) — 일꾼 시계도 멈춤';
  if (main > ms * 0.5) return '게임 쪽 줄이 막힘(이름 없는 계산·메모리 정리·그래픽 명령 기다림)';
  return '화면 내보내기 기다림(그래픽카드·브라우저) — 게임은 한가했음';
}
