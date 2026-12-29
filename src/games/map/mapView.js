// 🗺️ 지도 조감도 (docs/dev/map.md) — 미리 찍은 그림(scripts/map-pics.cjs) + 오려 낸 건물 조각. 3D를 그리지 않아 가벼움
// PC: 마우스를 대면 솟아오름 → 누르면 onGo · 휴대폰: 한 번 누르면 솟아오르고 한 번 더 누르면 onGo
import { STUDY_OPEN } from '../study/rules.js';
import './map.css';
import { BIG } from './big.js';

const DIR = '/map/', TIME = 'sunset';
const WIDE = new Set(['fishing', 'lake', 'tables', 'pitch', 'sled', 'parking']); // 넓은 곳은 덜 커짐
const ROAD = { plaza: ['겨울 마을로', 8, 43.5], village: ['광장으로', 33, 91] }, NAME = { plaza: '광장', village: '겨울 마을' };

// 미리 받아 두기 (plazaMap.js가 한가할 때 부름): 자리표 + 그림을 풀어서 들고 있음 → 지도를 열 때 기다리지 않음. 바탕은 화면 크기에 맞는 것 하나만
const got = {}, pic = (w, id) => `${DIR}${w}-${TIME}-${id}.webp`;
const basePic = (w) => pic(w, Math.max(innerWidth, (innerHeight * 16) / 9) * Math.min(2, devicePixelRatio || 1) > 1760 ? 2560 : 1600);
export function prepMap(w) {
  const base = basePic(w); if (got[w]?.base === base) return got[w].wait;
  const g = (got[w] = { base, pics: [] });
  g.wait = (async () => {
    const r = await fetch(`${DIR}${w}.json`); if (!r.ok) throw new Error('map'); const J = await r.json(), load = (src) => { const i = new Image(); i.src = src; g.pics.push(i); return i.decode().catch(() => {}); };
    if (!STUDY_OPEN) J.pins = J.pins.filter((p) => p.id !== 'study'); await Promise.all([base, ...J.pins.filter((p) => p.box && !p.deco).map((p) => pic(w, p.id))].map(load)); return J;
  })();
  g.wait.catch(() => { if (got[w] === g) delete got[w]; }); return g.wait; // 못 받았으면 다음에 다시
}

// 그림 속 자리: 찍은 카메라(json의 cam)로 [x, y, z] → [x%, y%]
function project({ p, l, fov }, q) {
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
  const f = norm(sub(l, p)), r = norm([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], d = sub(q, p), z = dot(d, f), t = Math.tan((fov * Math.PI) / 360) * z;
  return [50 + (dot(d, r) / t / (16 / 9)) * 50, 50 - (dot(d, u) / t) * 50];
}

// me(place) = 내 자리 [x, y, z] | null · extra(place) = 그림에 없는 곳 [{ id, name, at: [x, y, z] }] (내 집)
// onGo({ place, id, name }) = 걸어갈 곳을 누름 · onCross(place) = 다리(다른 곳으로) · onClose · far(place, id) → '걸어서 12초'
export function openMap(host, { place = 'plaza', onGo, onCross, onClose, me = () => null, far = () => '', extra = () => [] }) {
  const root = document.createElement('div'), coarse = matchMedia('(pointer: coarse)').matches; root.className = 'mp'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '지도'); host.append(root);
  root.innerHTML = `<div class="mp-view"><div class="mp-stage"></div></div><div class="mp-top">${Object.entries(NAME).map(([k, t]) => `<button type="button" data-w="${k}">${t}</button>`).join('')}</div><button type="button" class="mp-x">${coarse ? '' : '<i>M</i>'}닫기</button><div class="mp-say"></div>`;
  const view = root.querySelector('.mp-view'), stage = root.querySelector('.mp-stage'), say = root.querySelector('.mp-say'); let now = '', on = null, no = 0, cam = null, meT = 0;
  const fit = () => { const w = Math.max(root.clientWidth, (root.clientHeight * 16) / 9); stage.style.width = `${w}px`; stage.style.height = `${(w * 9) / 16}px`; stage.style.setProperty('--h', `${(w * 9) / 16}px`); view.scrollLeft = (w - root.clientWidth) / 2; view.scrollTop = ((w * 9) / 16 - root.clientHeight) / 2; root.style.setProperty('--s', Math.max(0.68, Math.min(1.25, root.clientWidth / 1600, root.clientHeight / 900)).toFixed(3)); };
  // 창이 좁거나 납작해 지도가 넘칠 때: 우클릭으로 끌어서 옮기기 (휴대폰은 원래 손가락으로 밀기)
  const over = () => view.scrollWidth > view.clientWidth + 2 || view.scrollHeight > view.clientHeight + 2; let drag = null;
  const hint = () => { if (!coarse) say.textContent = `가고 싶은 곳을 누르면 걸어가요${over() ? ' · 우클릭으로 끌면 지도가 움직여요' : ''}`; };
  view.addEventListener('pointerdown', (e) => { if (e.button !== 2 || e.pointerType === 'touch') return; e.preventDefault(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop }; view.setPointerCapture(e.pointerId); view.classList.add('drag'); light(null); });
  view.addEventListener('pointermove', (e) => { if (drag?.id !== e.pointerId) return; if (!(e.buttons & 2)) { drop(); return; } view.scrollLeft = drag.l - (e.clientX - drag.x); view.scrollTop = drag.t - (e.clientY - drag.y); });
  const drop = () => { drag = null; view.classList.remove('drag'); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(t, drop);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  const light = (id) => { if (on === id) return; on = id; stage.classList.toggle('any', !!id); for (const e of stage.querySelectorAll('[data-id]')) e.classList.toggle('on', e.dataset.id === id); };
  async function show(w) {
    now = w; const k = ++no, J = await prepMap(w).catch(() => null); if (k !== no) return; if (!J) { say.textContent = '지도를 못 불러왔어요. 닫고 다시 열어 주세요'; return; } const pins = J.pins; cam = J.cam; on = null; stage.classList.remove('any');
    for (const b of root.querySelectorAll('.mp-top button')) b.classList.toggle('on', b.dataset.w === w);
    if (coarse) say.textContent = '가고 싶은 곳을 누르면 떠올라요, 한 번 더 누르면 걸어가요'; else hint();
    stage.innerHTML = `<img class="mp-base" alt="" draggable="false" src="${got[w].base}"><i class="mp-dim"></i>`;
    for (const p of pins) {
      if (!p.box || p.deco) continue; const [x, y, W, H] = p.box; // 본관(deco) = 바탕 그림에 들어 있음
      const g = BIG[p.id] || 1, wide = WIDE.has(p.id), b = document.createElement('button'), n = document.createElement('span');
      b.type = 'button'; b.className = 'mp-spot'; b.dataset.id = n.dataset.id = p.id; b.setAttribute('aria-label', p.name); b.style.cssText = `left:${x}%;top:${y}%;width:${W}%;height:${H}%;z-index:${wide ? 1 : Math.round(y + H) + 10};--g:${g};--up:${wide ? 1.07 : 1.4}`; b.innerHTML = `<img alt="" draggable="false" src="${pic(w, p.id)}">`;
      n.className = 'mp-name'; n.textContent = p.name; n.dataset.far = far(w, p.id) || '걸어가기'; const top = y + H * 0.94 - H * 0.94 * g; const [ox, oy] = p.off || [0, 0]; n.style.left = `${x + W / 2 + ox}%`; n.style.top = `${(wide && p.id !== 'parking' ? p.foot[1] : top - 0.3) + oy}%`; n.style.setProperty('--rise', wide ? 0 : (H * (0.94 * g * 0.4 + 0.05)).toFixed(2));
      b.onpointerenter = (e) => { if (e.pointerType === 'mouse') light(p.id); }; b.onpointerleave = (e) => { if (e.pointerType === 'mouse') light(null); }; b.onfocus = () => { if (b.matches(':focus-visible')) light(p.id); };
      b.onclick = (e) => { e.stopPropagation(); if (e.pointerType === 'touch' && !b.classList.contains('ok')) { stage.querySelector('.ok')?.classList.remove('ok'); b.classList.add('ok'); light(p.id); return; } onGo?.({ place: w, id: p.id, name: p.name }); };
      stage.append(b, n);
    }
    const [t, rx, ry] = ROAD[w], r = document.createElement('button'); r.type = 'button'; r.className = 'mp-road'; r.textContent = t; r.style.left = `${rx}%`; r.style.top = `${ry}%`; r.onclick = () => onCross?.(w === 'plaza' ? 'village' : 'plaza'); stage.append(r);
    for (const p of extra(w)) { const [x, y] = project(cam, p.at), b = document.createElement('button'); b.type = 'button'; b.className = 'mp-road mp-home'; b.textContent = p.name; b.style.left = `${x}%`; b.style.top = `${y}%`; b.onclick = () => onGo?.({ place: w, id: p.id, name: p.name }); stage.append(b); }
    const d = document.createElement('i'); d.className = 'mp-me'; stage.append(d); paintMe();
    await Promise.all([...stage.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))); root.dataset.ready = w;
  }
  function paintMe() { const d = stage.querySelector('.mp-me'), m = cam && me(now); if (!d) return; d.hidden = !m; if (m) { const [x, y] = project(cam, m); d.style.left = `${x}%`; d.style.top = `${y}%`; } }
  meT = setInterval(paintMe, 200); // 걷는 동안 열어 두면 따라 움직임
  root.addEventListener('click', (e) => { const b = e.target.closest('.mp-top button'); if (b) show(b.dataset.w); else if (e.target.closest('.mp-x')) onClose?.(); else if (coarse) { stage.querySelector('.ok')?.classList.remove('ok'); light(null); } });
  const ro = new ResizeObserver(() => { fit(); hint(); }); ro.observe(root); fit(); show(place);
  return { root, show, say: (t) => { say.textContent = t; }, close() { clearInterval(meT); ro.disconnect(); root.remove(); }, get place() { return now; } };
}
