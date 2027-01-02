// 🚪 경기장 문 (docs/dev/cutscene.md 4-6장): 남색 큰 문 두 짝이 화면을 다 가린 동안 뒤에서 세상(광장 ↔ 경기장)을 통째로 바꾼다.
// 3D가 아니라 화면 위에 덮는 그림 두 장 + 옮기기·돌리기·투명도만 (그래서 게임 계산이 멈칫해도 대체로 계속 움직이고, 3D 그리기가 안 늘어남)
// 쓰는 곳: 지금은 시안 /door-mock.html 뿐. 2단계에서 경기 시작·끝(plazaBubble.js)에 연결
// ⭐ 시간(초): close 닫힘 · hold 적어도 이만큼 닫혀 있음(바꿀 준비가 늦으면 더) · open 열림
export const DOOR_T = {
  match: { close: 0.35, hold: 0.4, open: 0.65 }, // 경기 시작 1.4초
  back: { close: 0.3, hold: 0.25, open: 0.55 }, // 경기 끝 1.1초
  watch: { close: 0.2, hold: 0.12, open: 0.38 }, // 관전 드나들기 0.7초
};
const C = { top: '#34477f', mid: '#25345f', low: '#182341', dark: '#111a33', gold: '#d9ab55', goldHi: '#ffe3a3', goldLo: '#8f6527', cream: '#fff0cf' };
const SWING = 'perspective(1500px)';

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const grad = (g, x0, y0, x1, y1, ...st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => q.addColorStop(i / (st.length - 1), c)); return q; };
// 금색 띠: 위는 밝고 아래는 어두운 금속
const goldFill = (g, x, y, w, h) => (w > h ? grad(g, 0, y, 0, y + h, C.goldHi, C.gold, C.goldLo) : grad(g, x, 0, x + w, 0, C.goldHi, C.gold, C.goldLo));
const bar = (g, x, y, w, h, r = 0) => { g.fillStyle = goldFill(g, x, y, w, h); rr(g, x, y, w, h, r); g.fill(); };

// 안으로 들어간 네모 판
function panel(g, x, y, w, h, u) {
  rr(g, x, y, w, h, u * 1.6); g.fillStyle = grad(g, 0, y, 0, y + h, C.dark, C.low); g.fill();
  rr(g, x + u, y + u, w - u * 2, h - u * 2, u * 1.1); g.fillStyle = grad(g, 0, y, 0, y + h, '#2c3d70', '#202e56'); g.fill();
  g.strokeStyle = goldFill(g, x, y, w, h); g.lineWidth = Math.max(1, u * 0.32); rr(g, x + u * 2.2, y + u * 2.2, w - u * 4.4, h - u * 4.4, u * 0.7); g.stroke();
}
// 가운데 무늬: 금 테 동그라미 + 탁구채 + 공 (문이 열리면 반으로 갈라짐). 원점 = 문틈 가운데
function emblem(g, R) {
  const disc = (r, f) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = f; g.fill(); };
  g.save(); g.shadowColor = '#0008'; g.shadowBlur = R * 0.16; g.shadowOffsetY = R * 0.05; disc(R, C.dark); g.restore();
  disc(R, grad(g, -R, -R, R, R, C.goldHi, C.gold, C.goldLo)); disc(R * 0.93, C.dark); disc(R * 0.9, grad(g, 0, -R, 0, R, '#3b5090', '#1c2950'));
  g.strokeStyle = C.gold; g.lineWidth = R * 0.014; g.beginPath(); g.arc(0, 0, R * 0.82, 0, 7); g.stroke();
  g.save(); g.rotate(-0.62); g.translate(0, -R * 0.13);
  g.shadowColor = '#0009'; g.shadowBlur = R * 0.1; g.shadowOffsetY = R * 0.05;
  g.fillStyle = grad(g, -R * 0.1, 0, R * 0.1, 0, '#e0b27a', '#b9824a', '#8a5a2e'); rr(g, -R * 0.095, R * 0.28, R * 0.19, R * 0.53, R * 0.06); g.fill(); // 손잡이
  const blade = (k) => { g.beginPath(); g.ellipse(0, -R * 0.06, R * 0.43 * k, R * 0.47 * k, 0, 0, 7); };
  blade(1); g.fillStyle = C.gold; g.fill(); g.shadowColor = 'transparent';
  blade(0.94); g.fillStyle = grad(g, -R * 0.4, -R * 0.4, R * 0.3, R * 0.4, '#e2574f', '#c23a38', '#932a2e'); g.fill();
  g.save(); blade(0.94); g.clip(); g.fillStyle = grad(g, 0, R * 0.25, 0, R * 0.42, '#d6a468', '#a9743f'); g.fillRect(-R, R * 0.27, R * 2, R); bar(g, -R, R * 0.255, R * 2, R * 0.025); g.restore();
  g.restore();
  g.save(); g.translate(R * 0.47, R * 0.4); g.shadowColor = '#0009'; g.shadowBlur = R * 0.07; g.shadowOffsetY = R * 0.03; // 공
  const b = g.createRadialGradient(-R * 0.04, -R * 0.05, 0, 0, 0, R * 0.14); b.addColorStop(0, '#fff'); b.addColorStop(0.7, '#f5ead2'); b.addColorStop(1, '#cdb994');
  g.beginPath(); g.arc(0, 0, R * 0.13, 0, 7); g.fillStyle = b; g.fill(); g.restore();
}
// 왼쪽 문 한 짝 (w × h, 문틈 = 오른쪽 끝). 오른쪽 짝은 거울로 그리고 무늬만 바로
function leaf(g, w, h, right) {
  const u = h / 100, R = Math.min(h * 0.235, w * 0.62), e = u * 2.6;
  g.save(); if (right) { g.translate(w, 0); g.scale(-1, 1); }
  g.fillStyle = grad(g, 0, 0, 0, h, C.top, C.mid, C.low); g.fillRect(0, 0, w, h);
  bar(g, 0, u * 2.2, w, u * 0.7); bar(g, 0, h - u * 2.9, w, u * 0.7); // 위아래 금 띠
  const px = e + u, pw = w - px - e - u * 1.2, mid = [33, 67]; // 판 셋: 위 · 가운데 · 아래
  panel(g, px, u * 6.5, pw, u * (mid[0] - 9), u); panel(g, px, u * mid[0], pw, u * (mid[1] - mid[0]), u); panel(g, px, u * (mid[1] + 2.5), pw, u * (91 - mid[1]), u);
  const hx = w - R - u * 9; // 세로 손잡이 (무늬 바깥)
  if (hx > px + u * 4) {
    g.save(); g.shadowColor = '#000a'; g.shadowBlur = u * 2; g.shadowOffsetY = u; g.shadowOffsetX = u * 0.5;
    for (const y of [39, 58.6]) bar(g, hx - u * 1.1, u * y, u * 4, u * 2.4, u * 0.6);
    bar(g, hx, u * 35, u * 1.8, u * 30, u * 0.9); g.restore();
  }
  for (const y of [14, 50, 86]) bar(g, 0, u * (y - 3.5), u * 1.5, u * 7, u * 0.5); // 경첩
  g.fillStyle = grad(g, w - u * 1.6, 0, w, 0, '#0000', '#0007'); g.fillRect(w - u * 1.6, 0, u * 1.6, h); // 문틈 쪽 그늘
  g.restore();
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.translate(right ? 0 : w, h / 2); emblem(g, R); g.restore();
}

const el = (css, parent) => { const d = document.createElement('div'); d.style.cssText = css; parent.append(d); return d; };
// parent 위에 문을 만든다. style: 'swing'(여닫이) | 'slide'(미닫이 — 닫힐 때만, 열릴 땐 언제나 여닫이)
export function createArenaDoor(parent = document.body, { z = 60 } = {}) {
  const root = el(`position:fixed;inset:0;z-index:${z};overflow:hidden;display:none;`, parent);
  const light = el(`position:absolute;inset:0;background:radial-gradient(circle at 50% 50%, #fffaf0, ${C.cream} 45%, #f3d9a4);opacity:0;will-change:opacity;`, root); // 문 뒤 빛 (바꾸는 모습도 가림)
  const rig = el('position:absolute;inset:0;will-change:transform;', root); // 카메라가 문을 지나가는 것처럼 통째로 커짐
  const leaves = [0, 1].map((i) => {
    const d = el(`position:absolute;top:0;height:100%;width:50%;${i ? 'right' : 'left'}:0;transform-origin:${i ? '100%' : '0%'} 50%;will-change:transform;`, rig), c = document.createElement('canvas');
    c.style.cssText = 'display:block;width:100%;height:100%;'; d.append(c); return { d, c, right: !!i };
  });
  const seam = el(`position:absolute;top:0;bottom:0;left:50%;width:10vh;margin-left:-5vh;background:linear-gradient(90deg,#ffe9b800,#ffe9b84d 38%,#fffdf5 49%,#fffdf5 51%,#ffe9b84d 62%,#ffe9b800);opacity:0;will-change:opacity,transform;`, rig); // 문틈으로 새는 빛
  let size = '', busy = null;
  // 그림은 화면 크기가 바뀐 뒤 처음 쓸 때만 다시 (미리 불러 두면 시작할 때 0)
  function prepare() {
    const w = Math.ceil(innerWidth / 2), h = innerHeight, k = Math.min(devicePixelRatio || 1, 1.5), s = `${w}x${h}x${k}`;
    if (s === size) return;
    size = s;
    for (const { c, right } of leaves) { c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(k, k); leaf(g, w, h, right); }
  }
  const play = (e, frames, ms, easing, o = {}) => e.animate(frames, { duration: ms, easing, fill: 'both', ...o });
  const turned = (right, a) => `${SWING} rotateY(${right ? -a : a}deg)`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // 다 가린 화면이 실제로 나온 뒤

  // swap = 문이 다 가린 동안 할 일(약속을 돌려주면 끝날 때까지 닫힌 채 기다림). on(이름) = 'close' | 'shut' | 'open' | 'end' (소리·카메라)
  async function run({ swap, t = DOOR_T.match, style = 'swing', on = () => {} } = {}) {
    if (busy) return busy;
    return (busy = (async () => {
      const A = []; let breathe = null;
      try {
        prepare(); root.style.display = 'block';
        const cl = t.close * 1000, op = t.open * 1000;
        on('close');
        A.push(play(light, [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], cl, 'linear'));
        A.push(play(seam, [{ opacity: 0 }, { opacity: 0 }], 1, 'linear'));
        const shut = leaves.map(({ d, right }) => (style === 'slide'
          ? play(d, [{ transform: `translateX(${right ? 101 : -101}%)` }, { transform: 'none' }], cl, 'cubic-bezier(.5,0,.85,.6)')
          : play(d, [{ transform: turned(right, 96) }, { transform: turned(right, 0) }], cl, 'cubic-bezier(.45,0,.85,.55)')));
        A.push(...shut, play(rig, [{ transform: style === 'slide' ? 'none' : 'scale(1.3)' }, { transform: 'none' }], cl, 'ease-in'));
        await Promise.all(shut.map((a) => a.finished));
        on('shut');
        A.push(play(rig, [{ transform: 'scale(1)' }, { transform: 'scale(1.018)' }, { transform: 'scale(1)' }], 150, 'ease-out')); // '쿵'
        A.push(play(seam, [{ opacity: 0 }, { opacity: 0.85 }], 180, 'ease-out'));
        breathe = play(seam, [{ opacity: 0.85 }, { opacity: 0.5 }, { opacity: 0.85 }], 1100, 'ease-in-out', { delay: 180, iterations: Infinity, fill: 'forwards' }); // 기다리는 동안 빛이 천천히
        const least = wait(t.hold * 1000);
        await frames2();
        try { await swap?.(); } finally { await least; }
        await frames2(); // 바뀐 세상을 한 번 그린 뒤 엶
        on('open');
        breathe.cancel();
        A.push(play(seam, [{ opacity: 0.85, transform: 'none' }, { opacity: 0, transform: 'scaleX(5)' }], op * 0.35, 'ease-out'));
        A.push(play(light, [{ opacity: 1 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0 }], op, 'ease-out'));
        A.push(play(rig, [{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }], op, 'cubic-bezier(.6,0,.8,.7)'));
        const end = leaves.map(({ d, right }) => play(d, [{ transform: turned(right, 0) }, { transform: turned(right, 97) }], op, 'cubic-bezier(.45,.05,.6,.95)'));
        A.push(...end);
        await Promise.all(end.map((a) => a.finished));
      } finally {
        root.style.display = 'none'; breathe?.cancel(); for (const a of A) a.cancel(); busy = null; on('end');
      }
    })());
  }
  return { root, prepare, run, get busy() { return !!busy; } };
}
