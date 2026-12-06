// 🐋 대어잡이 보상 물고기 시안 (bigfish-models.html, docs/dev/bigfish.md 2a). fishing/models-page.js와 같은 방식(한 캔버스를 칸마다 잘라 그림)
// 위 줄 = 막마다 물고기 3마리(크게) · 아래 줄 = 같은 배율로 혼자 낚시 방어와 크기 비교. ?t=2 = 시각 고정(스크린샷용)
import * as THREE from 'three';
import { makeModel } from '../fishing/models.js';
import { BIG_FISH, makeBigFish } from './models.js';
import { makeFishingBoat } from './boat.js';
import { makeCharacter } from '../../scene.js';
import { BOSSES, dressBoss } from './boss.js';

const params = new URLSearchParams(location.search);
const fixedT = params.has('t') ? Number(params.get('t')) : null;
const grid = document.getElementById('grid'), canvas = document.getElementById('c');
const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
r.setPixelRatio(Math.min(devicePixelRatio, 2));
r.outputColorSpace = THREE.SRGBColorSpace;
r.setScissorTest(true);

const cells = [];
function cell(m, label, cls, dist = 2.4, yaw = -0.55, camAt = null, look = [0, 0.04, 0]) {
  const el = document.createElement('div'); el.className = 'cell ' + cls; el.innerHTML = `<span>${label}</span>`; grid.appendChild(el);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8fb4d0, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(1.5, 3, 4); scene.add(sun);
  const holder = new THREE.Group(); holder.add(m); scene.add(holder);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 40); if (camAt) cam.position.set(...camAt); else cam.position.set(0, dist * 0.28, dist); cam.lookAt(...look);
  const c = { el, scene, holder, m, cam, yaw, drag: null };
  el.addEventListener('pointerdown', (e) => { c.drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (c.drag != null) { c.yaw += (e.clientX - c.drag) * 0.012; c.drag = e.clientX; } });
  el.addEventListener('pointerup', () => { c.drag = null; });
  cells.push(c);
}
BIG_FISH.forEach((f, a) => cell(makeBigFish(f.id), `${a + 1}막 · ${f.grade} — ${f.title}`, `a${a + 1}`, 3.3));
// 크기 비교: 게임 속 배율 그대로 (방어 = 혼자 낚시 1.0)
BIG_FISH.forEach((f, a) => {
  const g = new THREE.Group(), big = makeBigFish(f.id), small = makeModel('yellowtail');
  big.scale.setScalar(big.userData.size); big.position.x = -0.5; small.position.set(1.75, -0.2, 0.3); g.add(big, small);
  cell(g, `게임 속 크기 · 오른쪽 = 방어`, `a${a + 1} small`, 7.5, 0);
});

// 2b 배 한 척 (참고 그림처럼 비스듬히 위에서) — 사람 자리 = +z 난간 (게임에선 세 사람이 나란히)
{
  const g = new THREE.Group(), { boat } = makeFishingBoat(); g.add(boat);
  cell(g, '🚢 배 한 척 (2b) · 세 사람이 앞쪽(+z) 난간에 나란히', 'boat', 0, 0.45, [10, 9, 13], [0.2, 0.9, 0]);
}

// 2d 🍣 횟집 사장님(CPU) 후보 3개 + 비교용 '나'(기본 캐릭터) — 게임에선 ?boss=a|b|c
{
  const h = document.createElement('h2'); h.className = 'sec'; h.innerHTML = '🍣 횟집 사장님 (2d) 후보 <small>— 게임에서 보기: bigfish.html?boss=a · b · c</small>'; grid.appendChild(h);
  const ticks = [];
  for (const b of BOSSES) {
    const g = new THREE.Group(), ch = makeCharacter('#e0333c');
    ch.handle.visible = false; ch.blade.visible = false; ch.group.rotation.y = Math.PI; dressBoss(ch, b.id);
    g.add(ch.group); ticks.push(ch);
    cell(g, `${b.id.toUpperCase()} ${b.name}`, 'boss', 0, 0, [0, 1.0, 3.6], [0, 0.72, 0]);
    cells.at(-1).el.title = b.desc;
    const d = document.createElement('small'); d.textContent = b.desc; cells.at(-1).el.appendChild(d);
  }
  window.__bossTick = (t) => ticks.forEach((ch) => ch.tickOutfit(t, 0.016));
}

const wrap = canvas.parentElement;
function frame(ms) {
  const t = fixedT ?? ms / 1000;
  const W = wrap.clientWidth, H = wrap.clientHeight;
  if (canvas.width !== Math.round(W * r.getPixelRatio()) || canvas.height !== Math.round(H * r.getPixelRatio())) r.setSize(W, H, false);
  const wr = wrap.getBoundingClientRect();
  for (const c of cells) {
    const b = c.el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) continue;
    const x = b.left - wr.left, y = H - (b.bottom - wr.top);
    r.setViewport(x, y, b.width, b.height); r.setScissor(x, y, b.width, b.height);
    c.cam.aspect = b.width / b.height; c.cam.updateProjectionMatrix();
    c.holder.rotation.y = c.yaw + (c.drag == null && fixedT == null ? Math.sin(t * 0.6) * 0.35 : 0);
    c.holder.position.y = Math.sin(t * 1.8) * 0.02;
    c.m.traverse((o) => o.userData.anim && o.userData.anim(t));
    window.__bossTick?.(t);
    r.render(c.scene, c.cam);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__models = { cells };
