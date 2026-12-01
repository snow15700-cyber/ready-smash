// 떠 있는 손 1단계 시안 (hands.html, docs/dev/hands.md). 한 캔버스에 칸마다 잘라 그림 (props.html과 같은 방식)
// 고를 것: 크기 3 × 색 3 = 1~9번. 아래 '장면 미리 보기'는 고른 번호로 경기·서브·광장 거리를 보여 줌
// 주소: ?t=12 시각 고정(스크린샷용) · ?view=front 앞에서 · ?pick=5 미리 보기 번호 · ?body=bear 몸 · ?big=3 그 칸 크게
import * as THREE from 'three';
import { makeCharacter } from './scene.js';
import { applyLook } from './items.js';
import { holdFood, EAT } from './games/props/models.js';
import { addHands, HAND_SIZE } from './hands.js';

const params = new URLSearchParams(location.search);
const fixedT = params.has('t') ? Number(params.get('t')) : null;
const grid = document.getElementById('grid'), canvas = document.getElementById('c'), bar = document.getElementById('bar');
const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
r.setPixelRatio(Math.min(devicePixelRatio, 2));
r.outputColorSpace = THREE.SRGBColorSpace;
r.setScissorTest(true);
await document.fonts.load('40px Jua').catch(() => {});

const SIZES = [['S', '작게'], ['M', '보통'], ['L', '크게']];
const COLORS = [['white', '흰색 (몸과 같은 색)'], ['gray', '연한 회색 (몸과 구분)'], ['outfit', '옷 색 따라']];
const COMBOS = SIZES.flatMap(([s, sn]) => COLORS.map(([c, cn]) => ({ size: s, color: c, name: `${sn} · ${cn}` })));
// 팔·날개·발바닥이 이미 있는 옷
const OWN_ARMS = new Set(['body_bear', 'body_gummy', 'body_chick', 'body_penguin']);
const BODIES = [['body_none', '흰 몸'], ['body_uniform', '유니폼'], ['body_padding', '롱패딩'], ['body_knight', '기사 갑옷'], ['body_penguin', '펭귄'], ['body_chick', '병아리'], ['body_gummy', '곰젤리'], ['body_bear', '곰 인형탈']];
const opt = { body: params.get('body') ? 'body_' + params.get('body') : 'body_none', view: params.get('view') || 'back', pick: Number(params.get('pick') || 5), ownArms: 'show', food: true };
const cells = [], people = [];

function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c8a0, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(3, 6, 5); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.9); fill.position.set(-3, 4, -5); scene.add(fill);
}
function floor(scene, rad, col = 0xd9d3c6) { const f = new THREE.Mesh(new THREE.CircleGeometry(rad, 48), new THREE.MeshLambertMaterial({ color: col })); f.rotation.x = -Math.PI / 2; scene.add(f); }
// combo = 번호(1~9)의 손 모양, 또는 null이면 '고른 번호'를 따라감
function person(combo) {
  const c = makeCharacter('#e0333c');
  applyLook(c, { body: opt.body });
  const h = addHands(c, combo || COMBOS[opt.pick - 1]);
  const p = { c, h, combo };
  people.push(p);
  return p;
}
function restyle() {
  for (const p of people) {
    applyLook(p.c, { body: opt.body });
    p.h.setStyle(p.combo || COMBOS[opt.pick - 1]);
    const hide = opt.ownArms === 'hide' && OWN_ARMS.has(opt.body);
    p.h.paddle.visible = p.h.off.visible = !hide;
  }
}
const section = (title, sub) => { const h = document.createElement('h2'); h.className = 'sec'; h.innerHTML = `${title} <small>${sub}</small>`; grid.appendChild(h); };
function cell(no, label, sub, kind, setup) {
  const el = document.createElement('div'); el.className = 'cell ' + kind;
  el.innerHTML = `<span>${no ? `<i>${no}</i>` : ''}${label}</span><small>${sub}</small>`; grid.appendChild(el);
  const scene = new THREE.Scene(); lights(scene);
  const holder = new THREE.Group(); scene.add(holder);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const c = { el, no, scene, holder, cam, yaw: 0, drag: null, ticks: [], view: null };
  setup(c);
  el.addEventListener('pointerdown', (e) => { c.drag = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => { if (c.drag != null) { c.yaw += (e.clientX - c.drag) * 0.012; c.drag = e.clientX; } });
  el.addEventListener('pointerup', () => { c.drag = null; });
  el.addEventListener('dblclick', () => el.classList.toggle('big'));
  if (params.get('big') === String(no)) el.classList.add('big');
  cells.push(c);
  return c;
}
const look = (cam, pos, at) => { cam.position.set(...pos); cam.lookAt(...at); };

// 반대 손에 커피: 음식 그룹(입으로 가는 것)에 손을 붙임. 손 자리 = 음식 바깥쪽 아래
function eatLoop(c, p, seed) {
  c.make = (t) => {
    c.f?.drop(); p.h.release();
    c.f = opt.food ? holdFood(p.c, 'coffee', 'A', t, seed) : null; c.t0 = t;
    if (!c.f) return;
    const root = c.f.food.parent, box = new THREE.Box3().setFromObject(c.f.food);
    root.updateMatrixWorld(true);
    const lo = root.worldToLocal(box.min.clone()), hi = root.worldToLocal(box.max.clone());
    const rr = HAND_SIZE[(p.combo || COMBOS[opt.pick - 1]).size];
    p.h.holdIn(root, Math.min(lo.x, hi.x) + rr * 0.25, Math.min(lo.y, hi.y) + Math.abs(hi.y - lo.y) * 0.3, 0);
  };
  c.ticks.push((t) => {
    if (c.f === undefined || (c.f && t - c.t0 > EAT.life + 2.5)) c.make(t);
    if (c.f) { c.f.tick(t); p.c.body.rotation.x = c.f.nod; if (!c.f.food.parent.visible) p.h.release(); }
    p.h.tick(t);
  });
}

// ── 1~9: 크기 × 색 (광장에서 서 있는 모습: 탁구채 + 커피)
section('✋ 손 크기 × 색', '오른손 = 탁구채 쥔 손 · 왼손 = 커피 든 손(5초마다 한 입). 끌면 돌려 보고, 두 번 누르면 크게');
COMBOS.forEach((combo, i) => cell(i + 1, combo.name, `반지름 ${Math.round(HAND_SIZE[combo.size] * 100)}cm (머리 16cm)`, '', (c) => {
  floor(c.scene, 1.2);
  const p = person(combo); p.c.setHold(true); c.holder.add(p.c.group);
  eatLoop(c, p, i);
  c.view = () => (opt.view === 'back' ? look(c.cam, [0.5, 1.45, 2.3], [0, 0.88, 0]) : look(c.cam, [-0.6, 1.2, -2.2], [0, 0.88, 0]));
}));

// ── 장면 미리 보기 (고른 번호)
section('🎬 장면 미리 보기', '위 단추 줄의 \'미리 보기 번호\'로 바뀌어요');
// 경기 자세: 뒤로 빼고 → 휘두르고 → 제자리 (game.js armPose와 같은 각도)
cell(0, '경기 자세 · 휘두르기', '탁구채 손이 휘두르기를 그대로 따라가요 · 반대 손은 균형 잡기', '', (c) => {
  floor(c.scene, 1.5, 0x5c8fd6);
  const p = person(null); c.holder.add(p.c.group);
  p.c.arm.rotation.order = 'YXZ';
  c.ticks.push((t) => {
    const u = (t % 1.6) / 1.6;
    const yaw = u < 0.4 ? -0.35 + (-1.0 + 0.35) * (u / 0.4) : u < 0.5 ? -1.0 + 1.85 * ((u - 0.4) / 0.1) : 0.85 + (-0.35 - 0.85) * Math.min(1, (u - 0.5) / 0.3);
    p.c.arm.rotation.y = yaw; p.c.arm.rotation.x = -0.36;
    p.c.body.rotation.y = (yaw + 0.35) * 0.25;
    p.h.tick(t);
    p.h.off.position.set(-0.3, 0.86 - (yaw + 0.35) * 0.04, -0.18 + (yaw + 0.35) * 0.08); // 반대 손: 휘두를 때 살짝 뒤로
  });
  c.view = () => (opt.view === 'back' ? look(c.cam, [0.3, 1.8, 3.4], [0, 0.95, -0.2]) : look(c.cam, [-0.6, 1.4, -3.4], [0, 0.95, -0.2]));
});
// 서브: 반대 손으로 공 띄우기 → 떨어질 때 치기
cell(0, '서브 · 공 띄우기', '반대 손 위에 공 → 위로 톡 → 떨어질 때 탁!', '', (c) => {
  floor(c.scene, 1.5, 0x5c8fd6);
  const p = person(null); c.holder.add(p.c.group);
  p.c.arm.rotation.order = 'YXZ';
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  p.c.body.add(ball);
  c.ticks.push((t) => {
    const u = (t % 2.4) / 2.4;
    const handY = 0.85 + (u > 0.1 && u < 0.25 ? Math.sin(((u - 0.1) / 0.15) * Math.PI) * 0.12 : 0);
    p.h.tick(t);
    p.h.off.position.set(-0.12, handY, -0.32);
    const rr = p.h.off.scale.x;
    // 공: 0.18~0.6 동안 위로 0.4m 올라갔다 내려옴, 0.6에 맞음 → 앞으로 날아감
    let by = handY + rr + 0.02, bz = -0.32, bx = -0.12;
    if (u >= 0.18 && u < 0.6) { const k = (u - 0.18) / 0.42; by = 0.85 + rr + 0.02 + Math.sin(k * Math.PI) * 0.4 - k * 0.08; }
    if (u >= 0.6) { const k = (u - 0.6) / 0.4; by = 0.85 + rr - 0.06 - k * 0.2; bz = -0.32 - k * 3; bx = -0.12 + k * 0.2; }
    ball.position.set(bx, by, bz);
    ball.visible = u < 0.85;
    const yaw = u < 0.45 ? -0.35 : u < 0.55 ? -0.35 - 0.65 * ((u - 0.45) / 0.1) : u < 0.62 ? -1.0 + 1.85 * ((u - 0.55) / 0.07) : 0.85 - 1.2 * Math.min(1, (u - 0.62) / 0.25);
    p.c.arm.rotation.y = yaw; p.c.arm.rotation.x = -0.36;
  });
  c.view = () => (opt.view === 'back' ? look(c.cam, [1.0, 1.6, 2.6], [-0.1, 1.0, -0.3]) : look(c.cam, [-1.2, 1.3, -2.8], [-0.1, 1.0, -0.3]));
});
// 광장 카메라 거리 (8.5m 뒤) · 걷기
cell(0, '광장 카메라 거리 · 걷기', '실제 광장처럼 8.5m 뒤에서 — 이 거리에서 손이 보이나요?', '', (c) => {
  floor(c.scene, 40);
  const p = person(null); p.c.setHold(true); c.holder.add(p.c.group);
  const q = person(null); q.c.setHold(true); c.holder.add(q.c.group); q.c.group.position.set(1.6, 0, -2.5); q.c.group.rotation.y = 0.6;
  eatLoop(c, q, 7);
  c.ticks.push((t) => { p.c.group.position.y = Math.abs(Math.sin(t * 7)) * 0.04; p.h.tick(t, 1); });
  c.cam.fov = 50; c.noSpin = true;
  c.view = () => look(c.cam, [0, 1.1 + Math.sin(0.42) * 8.5, Math.cos(0.42) * 8.5], [0, 1.1, 0]);
});

// ── 단추 줄
function buttons() {
  bar.innerHTML = '';
  const grp = (label, list, key, after) => {
    const b = document.createElement('b'); b.textContent = label; bar.appendChild(b);
    for (const [v, name] of list) {
      const e = document.createElement('button'); e.textContent = name; if (opt[key] === v) e.className = 'on';
      e.onclick = () => { opt[key] = v; after?.(); buttons(); };
      bar.appendChild(e);
    }
  };
  grp('몸', BODIES, 'body', restyle);
  grp('팔 있는 옷(펭귄·병아리·곰젤리·곰)에서 손', [['show', '보이기'], ['hide', '숨기기']], 'ownArms', restyle);
  grp('보기', [['back', '뒤에서 (광장처럼)'], ['front', '앞에서']], 'view');
  grp('미리 보기 번호', COMBOS.map((_, i) => [i + 1, String(i + 1)]), 'pick', restyle);
  grp('왼손', [[true, '커피 들기'], [false, '빈손']], 'food', () => { for (const c of cells) c.make?.(clock()); });
}
buttons();
restyle();

const wrap = canvas.parentElement;
let simT = 0, lastMs = null;
const clock = () => (fixedT ?? simT);
function frame(ms) {
  if (lastMs != null) simT += (ms - lastMs) / 1000;
  lastMs = ms;
  const t = clock();
  const W = wrap.clientWidth, H = wrap.clientHeight;
  if (canvas.width !== Math.round(W * r.getPixelRatio()) || canvas.height !== Math.round(H * r.getPixelRatio())) r.setSize(W, H, false);
  r.setScissor(0, 0, W, H); r.clear();
  const wr = wrap.getBoundingClientRect();
  for (const p of people) p.c.tickOutfit(t, 1 / 60);
  for (const c of cells) {
    const b = c.el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) continue;
    const x = b.left - wr.left, y = H - (b.bottom - wr.top);
    r.setViewport(x, y, b.width, b.height); r.setScissor(x, y, b.width, b.height);
    c.cam.aspect = b.width / b.height; c.view(); c.cam.updateProjectionMatrix();
    c.holder.rotation.y = c.yaw + (c.drag == null && fixedT == null && !c.noSpin ? Math.sin(simT * 0.35) * 0.25 : 0);
    for (const f of c.ticks) f(t);
    r.render(c.scene, c.cam);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__hands = { cells, opt, people, restyle };
