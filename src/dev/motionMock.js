// 🦴 몸 움직임 1단계 시안 (motion-mock.html, docs/dev/motion.md): 허리를 얼마나 휠지 고르기 + 옷이 같이 잘 휘는지 보기. 게임에는 아직 안 들어감
// 주소: ?view=amt|wear · ?m=swing · ?wear=bear · ?amt=1 · ?t=0.72(그 순간에 멈춤) · ?yaw=0.8
import * as THREE from 'three';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { makeCharacter } from '../scene.js';
import { OUTFITS, makeOutfit } from '../outfits.js';
import { makeHat } from '../hats.js';
import { makeFace } from '../faces.js';
import { bakeMatchChar } from '../charBake.js';
import { makeBend } from '../motion/bend.js';
import { MOTIONS, applyPose, poseAt } from '../motion/poses.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const AMTS = [[0, '지금', '통째로 기울기만'], [0.55, '가', '조금'], [1, '나', '보통'], [1.4, '다', '많이']];
const WEAR = ['', ...OUTFITS.map((o) => o.id)], nameOf = (id) => OUTFITS.find((o) => o.id === id)?.name || '기본 몸';
const TRICKY = ['suit', 'apron', 'padding', 'gimbap', 'banana', 'milk', 'chick', 'cape', 'duck', 'knight', 'bear', 'xmas_tree'];
const S = { view: Q.get('view') || 'amt', m: Q.get('m') || 'swing', speed: 1, wear: Q.get('wear') || '', amt: +(Q.get('amt') || 1) };
const freeze = Q.has('t') ? +Q.get('t') : null;
let yaw = Q.has('yaw') ? +Q.get('yaw') : 2.3;

const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setScissorTest(true);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);

function makeCell(wear, amt, title, sub) {
  const el = document.createElement('div'); el.className = 'cell';
  el.innerHTML = '<div class="v"></div><div class="cap"></div>'; el.lastChild.append(title, Object.assign(document.createElement('small'), { textContent: sub }));
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9dcc6');
  scene.add(new THREE.HemisphereLight('#fff7ea', '#b98f62', 1.7));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.7); sun.position.set(-2, 5, -3); sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2, bottom: -1.6, near: 1, far: 10 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshLambertMaterial({ color: '#d9b98c' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const char = makeCharacter('#e0333c'); scene.add(char.group);
  if (wear) char.setOutfit(makeOutfit(wear, char));
  else { char.setFace(makeFace('happy')); }
  if (Q.get('hat')) char.setHat(makeHat(Q.get('hat'), char));
  if (Q.get('bake') !== '0') bakeMatchChar(char); // 경기에서처럼 조각을 합친 뒤 휜다
  const rig = makeBend(char), stat = rig.refresh();
  return { el, view: el.firstChild, scene, char, rig, amt, stat, wear };
}
let cells = [];
function build() {
  for (const c of cells) { c.char.setOutfit(null); c.char.setHat(null); c.scene.traverse((o) => { o.shadow?.map?.dispose(); }); }
  cells = S.view === 'amt' ? AMTS.map(([a, n, d]) => makeCell(S.wear, a, n, d)) : TRICKY.map((w) => makeCell(w, S.amt, nameOf(w), ''));
  $('cells').style.gridTemplateColumns = `repeat(${S.view === 'amt' ? 4 : 6}, 1fr)`;
  $('cells').replaceChildren(...cells.map((c) => c.el));
  for (const c of cells) c.view.style.height = S.view === 'amt' ? 'min(58vh, 520px)' : 'min(38vh, 330px)';
  window.__motion = { cells, S, stats: cells.map((c) => ({ wear: c.wear, ...c.stat })) };
}
const bar = (id, label, list, key, after) => {
  const draw = () => $(id).replaceChildren(Object.assign(document.createElement('span'), { textContent: label }), ...list.map(([v, n]) => {
    const b = document.createElement('button'); b.textContent = n; b.className = S[key] === v ? 'on' : ''; b.onclick = () => { S[key] = v; draw(); after?.(); }; return b;
  })); draw();
};
const show = () => { $('b-wear').hidden = S.view !== 'amt'; $('b-amt').hidden = S.view === 'amt'; for (const i of ['b-wear', 'b-amt']) $(i).style.display = $(i).hidden ? 'none' : ''; build(); };
let t0 = performance.now() / 1000, last = t0, clock = 0;
bar('b-view', '보기', [['amt', '세기 비교'], ['wear', '옷 모아 보기']], 'view', show);
bar('b-move', '동작', Object.entries(MOTIONS).map(([k, m]) => [k, m.name]), 'm', () => { clock = 0; });
bar('b-speed', '빠르기', [[1, '원래대로'], [0.3, '느리게']], 'speed');
{ const sel = document.createElement('select'); for (const w of WEAR) sel.add(new Option(nameOf(w), w)); sel.value = S.wear; sel.onchange = () => { S.wear = sel.value; build(); };
  $('b-wear').replaceChildren(Object.assign(document.createElement('span'), { textContent: '옷' }), sel); }
bar('b-amt', '세기', AMTS.slice(1).map(([a, n, d]) => [a, `${n} (${d})`]), 'amt', () => { for (const c of cells) c.amt = S.amt; });
show();

let drag = null;
$('cells').addEventListener('pointerdown', (e) => { drag = e.clientX; $('cells').setPointerCapture(e.pointerId); });
$('cells').addEventListener('pointermove', (e) => { if (drag != null) { yaw -= (e.clientX - drag) * 0.01; drag = e.clientX; } });
for (const n of ['pointerup', 'pointercancel']) $('cells').addEventListener(n, () => { drag = null; });

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now() / 1000, dt = Math.min(0.05, now - last); last = now;
  const m = MOTIONS[S.m]; clock = (clock + dt * S.speed) % m.len;
  const t = freeze ?? clock;
  if (R.domElement.width !== Math.round(innerWidth * R.getPixelRatio()) || R.domElement.height !== Math.round(innerHeight * R.getPixelRatio())) R.setSize(innerWidth, innerHeight, false);
  R.setScissor(0, 0, innerWidth, innerHeight); R.setViewport(0, 0, innerWidth, innerHeight); R.setClearColor(0, 0); R.clear();
  for (const c of cells) {
    const r = c.view.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    const paddle = m.paddle !== false && c.char.arm; c.char.handle.visible = c.char.blade.visible = !!paddle;
    applyPose(c.char, c.rig, poseAt(m, t), c.amt);
    c.char.tickOutfit(now - t0, dt);
    cam.aspect = r.width / r.height; const far = Math.max(m.tall ? 3.9 : 3.3, 2.75 / cam.aspect); cam.updateProjectionMatrix();
    const cz = -0.16; cam.position.set(Math.sin(yaw) * far, 1.25, cz + Math.cos(yaw) * far); cam.lookAt(0, m.tall ? 0.95 : 0.7, cz);
    R.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height);
    R.render(c.scene, cam);
  }
  document.body.dataset.ready = '1';
}
loop();
