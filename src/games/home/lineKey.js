// 🌙 집 ↔ 광장 화면 '조용한 모양' (docs/dev/design.md 4-9장) — PC만. 휴대폰·?hud=old는 예전 금 열쇠(plazaHome.js key…)
//  plazaHome.js의 keyShut·keyStep·keyOpen·keyClose가 부름. 그림 = 일꾼(lineDoorWorker.js), 일꾼을 못 쓰면 여기서 직접
import { playDoor, playUI } from '../../audio.js';
import { createLineDoor } from './lineDoor.js';
import { noIcon } from '../../ui/nearPin.js';

// 옛 화면 글 → 짧은 글
const STEP = { '가구 그림 준비': '가구 꺼내는 중', '고양이 데려오기': '고양이 부르는 중', '집 짓기': '집 짓는 중', '마을 짓기': '마을 짓는 중', '집 정리': '집 정리하는 중', '문 잠그기': '문 잠그는 중', '광장 깨우기': '광장 깨우는 중', '자리 옮기기': '자리 옮기는 중', '그림 준비': '거의 다 왔어요' };
export const lineTitle = (t) => noIcon(t).replace(/하우스 문을 여는 중…$/, '하우스로').replace(/ 문을 여는 중…$/, '으로').replace(/ (돌아)?가는 중…$/, '');
export const lineStep = (t) => STEP[t] || t;

export function createLineKey(box) { // box = .hm-key
  let cv = null, wk = null, door = null, raf = 0, at = 'home', on = false, waits = [];
  const size = () => [Math.max(1, innerWidth), Math.max(1, innerHeight), Math.min(2, devicePixelRatio || 1)];
  const say = (m) => {
    if (m.swing) { if (at === 'home') playDoor(true); else playUI('click'); }
    if (m.done) { if (m.done === 'open') on = false; waits = waits.filter((w) => w.k !== m.done || (w.ok(), false)); }
  };
  const loop = () => { raf = 0; door.frame(performance.now() / 1000); if (door.on) raf = requestAnimationFrame(loop); };
  let kept = {}; // 지금까지 보낸 것 (일꾼을 못 받아 직접 그리게 될 때 이어서)
  function send(m) {
    kept = m.start ? { ...m } : { ...kept, ...m };
    if (wk) { wk.postMessage(m); return; }
    for (const k of ['size', 'start', 'step']) if (m[k] != null) door[k](m[k]);
    if (m.go) door.go(); if (m.off) door.off();
    if (door.on && !raf) raf = requestAnimationFrame(loop);
  }
  function canvas() { const c = document.createElement('canvas'); c.className = 'hk-cv'; cv ? cv.replaceWith(c) : box.prepend(c); cv = c; }
  function here() { wk?.terminate(); wk = null; canvas(); door = createLineDoor(cv, say); if (on) send(kept); }
  canvas();
  if (cv.transferControlToOffscreen && typeof Worker !== 'undefined') {
    try {
      wk = new Worker(new URL('./lineDoorWorker.js', import.meta.url), { type: 'module' });
      wk.onmessage = ({ data }) => say(data);
      wk.onerror = (e) => { console.warn('[집 문 그림 일꾼]', e.message || e); here(); };
      const o = cv.transferControlToOffscreen(); wk.postMessage({ cv: o }, [o]);
    } catch { here(); }
  } else here();
  addEventListener('resize', () => { if (on) send({ size: size() }); });

  const start = (o) => { on = true; at = o.at; send({ size: size(), start: { ...o, calm: matchMedia('(prefers-reduced-motion: reduce)').matches } }); };
  const until = (k, ms) => new Promise((ok) => { waits.push({ k, ok }); setTimeout(ok, ms); }); // 그림이 늦어도 길게 안 기다림
  return {
    show(to) { box.classList.add('solid'); start({ at: to }); }, // 바로 덮음 (solid = 그림이 오기 전에도 뒤가 안 비침)
    async close(to) { box.classList.remove('solid'); const end = until('close', 1200); start({ at: to, close: true }); await end; box.classList.add('solid'); }, // 위아래가 만나며 닫힘
    step(n) { if (on) send({ step: n }); },
    async open() { box.classList.remove('solid'); const end = until('open', 3500); send({ go: 1 }); await end; if (on) this.off(); },
    off() { on = false; waits.forEach((w) => w.ok()); waits = []; send({ off: 1 }); box.classList.remove('solid'); },
    get on() { return on; },
  };
}
