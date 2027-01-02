// 💡 불 꺼짐 (docs/dev/cutscene.md 4-6장): 탁구대만 둥근 빛에 남기고 어두워진 동안 뒤에서 세상(광장·마을 ↔ 경기장)을 통째로 바꾸고, 불이 탁·탁·탁 켜진다.
// 화면 위에 덮는 판 네 장의 옮기기·투명도만 (3D 그리기가 안 늘어남). 카메라·세상 바꾸기는 ui/plazaBubble.js
// ⭐ 시간(초): dark 어두워짐 · lamp 불이 켜지는 순간들(바뀐 세상이 준비된 뒤부터) · end 카메라가 제자리에 오는 때
export const LIGHT_T = {
  match: { dark: 0.62, lamp: [0.26, 0.46, 0.66], end: 1.13 }, // 경기 시작 1.75초
  back: { dark: 0.5, lamp: [0.18, 0.34, 0.5], end: 0.8 }, // 경기 끝 1.3초
  watch: { dark: 0.36, lamp: [0.14, 0.26, 0.38], end: 0.59 }, // 관전 드나들기 0.95초
};
{ const k = +new URLSearchParams(location.search).get('dark') || 1; if (k !== 1) for (const T of Object.values(LIGHT_T)) { T.dark *= k; T.end *= k; T.lamp = T.lamp.map((v) => v * k); } } // 점검용 ?dark=4 = 4배 느리게
const INK = '#07060d', HOLE = 40; // HOLE = 배율 1일 때 빛 구멍 반지름(px)
const el = (tag, css, parent) => { const d = document.createElement(tag); d.style.cssText = `position:absolute;pointer-events:none;opacity:0;${css}`; parent.append(d); return d; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createLightsOut(parent = document.body, { z = 60 } = {}) {
  const root = el('div', `position:fixed;inset:0;opacity:1;z-index:${z};overflow:hidden;display:none;`, parent);
  const ghost = el('canvas', 'inset:0;width:100%;height:100%;will-change:opacity;', root), gx = ghost.getContext('2d'); // 바꾸기 직전 장면 한 장: 겹쳐 지워서 탁구대 색이 스르르 바뀜
  const ink = el('div', `inset:0;background:${INK};will-change:opacity;`, root); // 장면을 못 찍는 화면(마을)이면 대신 잠깐 까맣게
  const spot = el('div', `left:0;top:0;width:1000px;height:1000px;margin:-500px 0 0 -500px;will-change:transform,opacity;background:radial-gradient(circle at 50% 50%, ${INK}00 0, ${INK}00 26px, ${INK}99 36px, ${INK} 47px);`, root);
  const flash = el('div', 'inset:0;background:#fff3d6;will-change:opacity;', root);
  let me = null;

  // 탁구대가 화면에서 차지한 네모(px)에 빛 구멍을 맞춤. 판이 화면을 꼭 다 덮을 만큼은 키움
  function aim(box, grow) {
    const W = innerWidth, H = innerHeight, b = box || [W * 0.3, W * 0.7, H * 0.4, H * 0.75], lim = (v, n) => Math.max(-0.1 * n, Math.min(1.1 * n, v));
    const x0 = lim(b[0], W), x1 = lim(b[1], W), y0 = lim(b[2], H), y1 = lim(b[3], H), x = (x0 + x1) / 2, y = (y0 + y1) / 2;
    const sx = Math.max(((x1 - x0) * 0.56 * grow) / HOLE, Math.max(x, W - x) / 490), sy = Math.max(((y1 - y0) * 0.65 * grow) / HOLE, Math.max(y, H - y) / 490);
    spot.style.transform = `translate(${x}px,${y}px) scale(${sx},${sy})`;
  }
  function paint() {
    const r = me; if (!r) return;
    const now = performance.now(), s = (now - r.t0) / 1000;
    if (!r.openAt) { const u = Math.min(1, s / (r.T.dark * 0.85)), e = u * u * (3 - 2 * u); aim(r.box(), 1 + (1 - e) * 1.6); spot.style.opacity = e; }
    else {
      const t = (now - r.openAt) / 1000, L = r.T.lamp;
      while (r.lit < 3 && t >= L[r.lit]) { r.lit++; r.lampAt = now; r.on('lamp', r.lit); if (me !== r) return; }
      const since = r.lit ? (now - r.lampAt) / 1000 : 9;
      aim(r.box(), [1, 1.75, 3, 5][r.lit]);
      spot.style.opacity = r.lit === 3 ? Math.max(0, 0.45 * (1 - since / 0.16)) : [1, 0.94, 0.78][r.lit];
      flash.style.opacity = Math.max(0, 0.13 * (1 - since / 0.14));
    }
    if (r.cutAt) { const k = Math.max(0, 1 - (now - r.cutAt) / 170); (r.shot ? ghost : ink).style.opacity = k; }
    else if (!r.canShoot) ink.style.opacity = Math.max(0, Math.min(1, (s - r.T.dark + 0.14) / 0.14));
    r.raf = requestAnimationFrame(paint);
  }
  const clear = () => { root.style.display = 'none'; for (const d of [ghost, ink, spot, flash]) d.style.opacity = 0; };

  // box() = 지금 탁구대 네모 [x0, x1, y0, y1](px) | null · shoot() = 이전 세상을 지금 그리고 그 캔버스를 돌려줌(없으면 까맣게) · swap = 어두울 때 할 일(약속이 끝날 때까지 기다림)
  // on(이름, n) = 'dark' 다 어두워짐 | 'open' 바뀐 세상 준비됨 | 'lamp' n번째 불 | 'end'
  async function run({ T = LIGHT_T.match, box, shoot = null, swap, on = () => {} }) {
    stop();
    const r = me = { T, box, on, t0: performance.now(), openAt: 0, lit: 0, lampAt: 0, cutAt: 0, canShoot: !!shoot, shot: false, raf: 0 };
    root.style.display = 'block'; root.style.pointerEvents = 'auto'; // 가려진 것이 눌리지 않게 (불이 켜지면 풀림)
    paint();
    await wait(T.dark * 1000); if (me !== r) return;
    on('dark'); if (me !== r) return;
    const cv = shoot?.();
    if (cv) { ghost.width = Math.max(1, cv.width >> 1); ghost.height = Math.max(1, cv.height >> 1); gx.drawImage(cv, 0, 0, ghost.width, ghost.height); ghost.style.opacity = 1; r.shot = true; } else ink.style.opacity = 1;
    await swap?.(() => { r.cutAt ||= performance.now(); }); if (me !== r) return; // 넘겨준 것을 부르면(첫 장이 나옴) 겹친 장면이 지워지기 시작
    r.cutAt ||= performance.now(); r.openAt = performance.now(); root.style.pointerEvents = 'none'; on('open');
    await wait(T.end * 1000); if (me !== r) return;
    if (r.lit < 3) paintLast(r); // 그리기가 쉬고 있었음(뒤에 있는 탭)
    me = null; cancelAnimationFrame(r.raf); clear(); on('end');
  }
  const paintLast = (r) => { while (r.lit < 3 && me === r) r.on('lamp', ++r.lit); };
  function stop() { if (!me) return; cancelAnimationFrame(me.raf); me = null; clear(); } // 바로 치움. on('end')는 안 부름
  return { root, run, stop, get busy() { return !!me; } };
}
