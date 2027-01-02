// 🚪 경기장 문 (docs/dev/cutscene.md 4-6장): 남색 벽 가운데의 큰 문 두 짝이 화면을 다 가린 동안 뒤에서 세상(광장 ↔ 경기장)을 통째로 바꾼다.
// 3D가 아니라 화면 위에 덮는 그림 두 장 + 옮기기·돌리기·투명도만 (그래서 게임 계산이 멈칫해도 대체로 계속 움직이고, 3D 그리기가 안 늘어남)
// 쓰는 곳: 경기 시작·끝 + 김제빵(ui/plazaBubble.js '경기장 문') · 시안 /door-mock.html
// ⭐ 시간(초): close 닫힘 · hold 적어도 이만큼 닫혀 있음(바꿀 준비가 늦으면 더) · open 열림
export const DOOR_T = {
  match: { close: 0.35, hold: 0.4, open: 0.65 }, // 경기 시작 1.4초
  back: { close: 0.3, hold: 0.25, open: 0.55 }, // 경기 끝 1.1초
  watch: { close: 0.2, hold: 0.12, open: 0.38 }, // 관전 드나들기 0.7초
};
// 그림 = 사용자가 AI로 뽑은 문(docs/dev/ref/arena-door-0102.jpg)의 왼쪽 반. 오른쪽은 거울로 뒤집어 씀. 숫자는 그 그림의 점(px)
const IMG = '/door/arena.webp', IW = 669, IH = 756, HINGE = 298; // HINGE = 벽과 문짝이 나뉘는 세로줄 (왼쪽은 안 움직이는 벽)
const LEAF = IW - HINGE, SWING = 'perspective(1500px)';

const el = (css, parent) => { const d = document.createElement('div'); d.style.cssText = css; parent.append(d); return d; };
// parent 위에 문을 만든다 (여닫이, 1/2 사용자 확정)
export function createArenaDoor(parent = document.body, { z = 60 } = {}) {
  const root = el(`position:fixed;inset:0;z-index:${z};overflow:hidden;display:none;`, parent);
  const light = el(`position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, #fffaf0, #fff0cf 45%, #f3d9a4);opacity:0;will-change:opacity;`, root); // 문 뒤 빛 (바꾸는 모습도 가림)
  const rig = el('position:absolute;inset:0;will-change:transform;', root); // 카메라가 문을 지나가는 것처럼 통째로 커짐
  const piece = (right, x, w) => { // 그림의 x~x+w 조각. 그림이 안 왔으면 남색 판
    const c = document.createElement('canvas'); c.style.cssText = `position:absolute;background:#22385a;will-change:transform;transform-origin:${right ? '100%' : '0%'} 50%;`; rig.append(c); return { c, right, x, w };
  };
  const walls = [false, true].map((r) => piece(r, 0, HINGE)), leaves = [false, true].map((r) => piece(r, HINGE, LEAF));
  const seam = el(`position:absolute;top:0;bottom:0;left:50%;width:10vh;margin-left:-5vh;background:linear-gradient(90deg,#ffe9b800,#ffe9b84d 38%,#fffdf5 49%,#fffdf5 51%,#ffe9b84d 62%,#ffe9b800);opacity:0;will-change:opacity,transform;`, rig); // 문틈으로 새는 빛
  let busy = null, live = [], img = null, zoom = 1.9; // live = 지금 도는 움직임 (그만둘 때 지움) · zoom = 이만큼 커지면 벽이 화면 밖 = 문을 지나감
  // 그림 받기(한 번). 경기 준비 때 미리 부름. 그림은 그래픽 카드에 그대로 두고 크기만 화면에 맞춤
  function prepare() {
    if (img) return;
    img = new Image(); img.src = IMG;
    img.decode().then(() => {
      const k = img.naturalWidth / IW;
      for (const { c, right, x, w } of [...walls, ...leaves]) {
        c.width = Math.round(w * k); c.height = img.naturalHeight;
        const g = c.getContext('2d'); if (right) { g.translate(c.width, 0); g.scale(-1, 1); }
        g.drawImage(img, x * k, 0, w * k, img.naturalHeight, 0, 0, c.width, c.height);
      }
    }).catch(() => { img = null; });
  }
  // 화면을 빈틈없이 덮게: 문틈 = 화면 가운데
  function layout() {
    const W = innerWidth, H = innerHeight, s = Math.max(W / 2 / IW, H / IH) * 1.002;
    for (const { c, right, x, w } of [...walls, ...leaves]) Object.assign(c.style, { [right ? 'right' : 'left']: `${W / 2 - (IW - x) * s}px`, top: `${(H - IH * s) / 2}px`, width: `${w * s + (x ? 0 : 1)}px`, height: `${IH * s}px` });
    zoom = Math.max(1.3, W / 2 / (LEAF * s) * 1.04);
  }
  const play = (e, frames, ms, easing, o = {}) => e.animate(frames, { duration: ms, easing, fill: 'both', ...o });
  const turned = (right, a) => `${SWING} rotateY(${right ? -a : a}deg)`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // 다 가린 화면이 실제로 나온 뒤

  // swap = 문이 다 가린 동안 할 일(약속을 돌려주면 끝날 때까지 닫힌 채 기다림). on(이름) = 'close' | 'shut' | 'open' | 'end' (소리·카메라)
  async function run({ swap, t = DOOR_T.match, on = () => {} } = {}) {
    if (busy) return busy;
    const A = live = []; let breathe = null;
    const me = (async () => {
      try {
        prepare(); layout(); root.style.display = 'block'; root.style.pointerEvents = 'auto'; // 가려진 것이 눌리지 않게 (열리기 시작하면 풀림)
        const cl = t.close * 1000, op = t.open * 1000;
        on('close');
        A.push(play(light, [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], cl, 'linear'));
        A.push(play(seam, [{ opacity: 0 }, { opacity: 0 }], 1, 'linear'));
        const shut = leaves.map(({ c, right }) => play(c, [{ transform: turned(right, 97) }, { transform: turned(right, 0) }], cl, 'cubic-bezier(.3,0,.8,.6)'));
        A.push(...shut, play(rig, [{ transform: `scale(${zoom})` }, { transform: 'none' }], cl, 'cubic-bezier(.2,.5,.6,1)')); // 뒤로 물러나며 벽이 들어오고 문이 닫힘
        await Promise.all(shut.map((a) => a.finished));
        on('shut');
        A.push(play(rig, [{ transform: 'scale(1)' }, { transform: 'scale(1.018)' }, { transform: 'scale(1)' }], 150, 'ease-out')); // '쿵'
        A.push(play(seam, [{ opacity: 0 }, { opacity: 0.85 }], 180, 'ease-out'));
        A.push(breathe = play(seam, [{ opacity: 0.85 }, { opacity: 0.5 }, { opacity: 0.85 }], 1100, 'ease-in-out', { delay: 180, iterations: Infinity, fill: 'forwards' })); // 기다리는 동안 빛이 천천히
        const least = wait(t.hold * 1000);
        await frames2();
        try { await swap?.(); } finally { await least; }
        await frames2(); // 바뀐 세상을 한 번 그린 뒤 엶
        if (A !== live) return; // 그사이 그만둠
        on('open'); root.style.pointerEvents = 'none';
        breathe.cancel();
        A.push(play(seam, [{ opacity: 0.85, transform: 'none' }, { opacity: 0, transform: 'scaleX(5)' }], op * 0.35, 'ease-out'));
        A.push(play(light, [{ opacity: 1 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0 }], op, 'ease-out'));
        A.push(play(rig, [{ transform: 'scale(1)' }, { transform: `scale(${zoom})` }], op, 'cubic-bezier(.55,0,.75,.6)'));
        const end = leaves.map(({ c, right }) => play(c, [{ transform: turned(right, 0) }, { transform: turned(right, 97) }], op, 'cubic-bezier(.45,.05,.6,.95)'));
        A.push(...end);
        await Promise.all(end.map((a) => a.finished));
      } finally {
        for (const a of A) a.cancel();
        if (A === live) { root.style.display = 'none'; busy = null; on('end'); } // 그만둔 뒤라면 stop이 이미 치움 (새 문이 떠 있을 수도)
      }
    })();
    busy = me; me.catch(() => {}); // 그만두면 움직임 약속이 깨지는 것뿐
    return me;
  }
  // 바로 치움 (경기가 취소되거나 다른 문을 새로 열 때). on('end')는 안 부름
  function stop() { const A = live; live = []; busy = null; root.style.display = 'none'; for (const a of A) a.cancel(); }
  return { root, prepare, run, stop, get busy() { return !!busy; } };
}
