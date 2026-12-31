// 🦴 몸 움직임 시안 (motion-mock.html, docs/dev/motion.md): 새 탁구 동작(밀어 치기·뻗기·다이빙, 6장) + 허리 세기·옷 모아 보기(1단계). 
// 주소: ?view=react|emote|greet|pang|stroke|rally|amt|wear · ?dir=-1(왼쪽) · ?cam=side|front|mine · ?m=swing · ?wear=bear · ?amt=1 · ?t=0.72(그 순간에 멈춤) · ?yaw=0.8
import * as THREE from 'three';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { makeCharacter } from '../scene.js';
import { OUTFITS, makeOutfit } from '../outfits.js';
import { makeHat } from '../hats.js';
import { makeFace } from '../faces.js';
import { initAudio, playEmoteSfx } from '../audio.js';
import { bakeMatchChar } from '../charBake.js';
import { makeBend } from '../motion/bend.js';
import { MOTIONS, applyPose, poseAt } from '../motion/poses.js';
import { STROKES, RALLY_LEN, addSteps, ballAt, meetBall, meetK, mirrorPose, rallyAt } from '../motion/strokes.js';
import { PANG_CELLS, PANG_LEN, pangCam, setupPang, stepPang } from './pangView.js';
import { GROUPS, emoteCells, groupOf, emoteCam, setupEmote, stepEmote } from './emoteView.js';
import { reactCam, reactCells, setupReact, stepReact } from './reactView.js';
import { GREET_CELLS, greetLen, setupGreet, stepGreet } from './greetView.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
const AMTS = [[0, '지금', '통째로 기울기만'], [0.55, '가', '조금'], [1, '나', '보통'], [1.4, '다', '많이']];
const WEAR = ['', ...OUTFITS.map((o) => o.id)], nameOf = (id) => OUTFITS.find((o) => o.id === id)?.name || '기본 몸';
const TRICKY = ['suit', 'apron', 'padding', 'gimbap', 'banana', 'milk', 'chick', 'cape', 'duck', 'knight', 'bear', 'xmas_tree'];
const S = { view: Q.get('view') || 'react', rcam: Q.get('rcam') || 'near', big: Q.get('big') === '1', zoom: +(Q.get('zoom') || 1), dir: +(Q.get('dir') || 1), cam: Q.get('cam') || 'front', m: Q.get('m') || 'swing', speed: 1, wear: Q.get('wear') || '', emo: Q.get('emo') || '', grp: Q.get('grp') || (Q.get('emo') ? groupOf(Q.get('emo')) : 'common'), snd: false, amt: +(Q.get('amt') || 1) };
let freeze = Q.has('t') ? +Q.get('t') : null;
const YAW = { side: 1.75, front: 2.35, mine: 0 };
let yaw = Q.has('yaw') ? +Q.get('yaw') : S.view === 'stroke' ? YAW[S.cam] : S.view === 'rally' ? YAW.front : S.view === 'emote' ? 2.7 : S.view === 'react' ? 2.8 : 2.3;
// 새 동작 6칸: 지금 경기의 휘두르기 + 새 동작 5가지
const NOW = { ...MOTIONS.swing, hit: 0.72, view: 0.3, steps: [[0.08, 0.62, 0, 0.5, 0], [1.2, 1.75, 0.5, 0, 0]], ball: [0.88, 1.0, -0.42], out: [-0.5, 1.5, -4.4] };
const SIX = [['now', { ...NOW, name: '지금', sub: '미끄러지듯 가서 오른쪽 뒤에서 휘두르기' }], ...Object.entries(STROKES)];

const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setScissorTest(true);
const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30);

function dress(scene, wear, face = 'happy') {
  const char = makeCharacter('#e0333c'); scene.add(char.group);
  if (wear) char.setOutfit(makeOutfit(wear, char));
  else { char.setFace(makeFace(face)); }
  if (Q.get('hat')) char.setHat(makeHat(Q.get('hat'), char));
  if (Q.get('bake') !== '0') bakeMatchChar(char); // 경기에서처럼 조각을 합친 뒤 휜다
  const rig = makeBend(char), stat = rig.refresh(); char.rig = rig;
  return { char, rig, stat };
}
function makeCell(wear, amt, title, sub) {
  const el = document.createElement('div'); el.className = 'cell';
  el.innerHTML = '<div class="v"></div><div class="cap"></div>'; el.lastChild.append(title, Object.assign(document.createElement('small'), { textContent: sub }));
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#e9dcc6');
  scene.add(new THREE.HemisphereLight('#fff7ea', '#b98f62', 1.7));
  const sun = new THREE.DirectionalLight('#fff1dc', 1.7); sun.position.set(-2, 5, -3); sun.castShadow = true; sun.shadow.mapSize.set(512, 512); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2, bottom: -1.6, near: 1, far: 10 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshLambertMaterial({ color: '#d9b98c' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const { char, rig, stat } = dress(scene, wear);
  return { el, view: el.firstChild, scene, char, rig, amt, stat, wear };
}
// 탁구대 끝쪽 절반 + 공(지나온 자리 점)
function addTable(c, full) {
  const put = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col })); m.position.set(x, y, z); m.receiveShadow = m.castShadow = true; c.scene.add(m); return m; };
  if (full) { put(1.525, 0.03, 2.74, '#2f62b5', 0, 0.745, 0); for (const z of [-1.36, 1.36]) put(1.525, 0.004, 0.02, '#f4f1ea', 0, 0.762, z); for (const x of [-0.752, 0, 0.752]) put(x ? 0.02 : 0.008, 0.004, 2.74, '#f4f1ea', x, 0.762, 0); const net = put(1.83, 0.152, 0.008, '#dfe5ee', 0, 0.836, 0); net.castShadow = false; net.material.transparent = true; net.material.opacity = 0.35; }
  else { put(1.525, 0.03, 1.37, '#2f62b5', 0, 0.745, -1.355); put(1.525, 0.004, 0.02, '#f4f1ea', 0, 0.762, -0.68); for (const x of [-0.752, 0.752]) put(0.02, 0.004, 1.37, '#f4f1ea', x, 0.762, -1.355);
  for (const x of [-0.6, 0.6]) put(0.05, 0.73, 0.05, '#3a3a44', x, 0.365, -0.95); put(1.7, 0.15, 0.01, '#39414f', 0, 0.835, -2.04); }
  const geo = new THREE.SphereGeometry(0.028, 16, 12); c.balls = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: i ? '#ffffff' : '#ff9d3c', transparent: !!i, opacity: i ? 0.5 - i * 0.065 : 1 })); m.scale.setScalar(i ? 1 - i * 0.1 : 1.15); c.scene.add(m); return m; });
}
let cells = [];
function build() {
  for (const c of cells) { for (const ch of c.chars || [c.char, c.op].filter(Boolean)) { ch.setOutfit(null); ch.setHat(null); } c.scene.traverse((o) => { o.shadow?.map?.dispose(); }); }
  const stroke = S.view === 'stroke', rally = S.view === 'rally', pang = S.view === 'pang', greet = S.view === 'greet', emote = S.view === 'emote', react = S.view === 'react', eL = !emote ? [] : emoteCells(S.grp).filter((e) => !S.emo || e[0] === S.emo);
  cells = react ? reactCells.map((e) => { const game = S.rcam === 'game', c = makeCell(S.wear, 1, `${e.w === 'win' ? '땄을 때' : '잃었을 때'} ${e.name}`, e.sub); if (game) { addTable(c, true); for (const b of c.balls) b.visible = false; } setupReact(c, e, game ? dress(c.scene, S.wear).char : null); return c; }) : emote ? eL.flatMap((e) => [0, 1].map((neo) => { const c = makeCell(S.wear, 1, `${e[1]}, ${neo ? '새 몸' : '지금'}`, neo ? e[2] : ''); setupEmote(c, e[0], neo); return c; })) : greet ? GREET_CELLS.map(([n, d, wears, full]) => { const w = full ? wears.map((_, i) => (i ? '' : S.wear)) : wears, c = makeCell(w[0], 1, n, d); addTable(c, true); for (const b of c.balls) b.visible = false; setupGreet(c, [c.char, ...w.slice(1).map((id) => dress(c.scene, id).char)], full); return c; }) : pang ? PANG_CELLS.map(([k, clear, n, d]) => { const c = makeCell(S.wear, 1, n, d); addTable(c, true); setupPang(c, k, clear, S.dir < 0); return c; }) : rally ? [['front', '상대 쪽에서'], ['mine', '내 화면']].map(([cam, n]) => { const c = makeCell(S.wear, 1, n, '오른쪽 → 왼쪽 → 먼 왼쪽 → 오른쪽 → 왼쪽 → 아주 먼 오른쪽(다이빙)'); c.rally = true; c.cam = cam; addTable(c); if (cam === 'mine') c.char.setOpacity(0.38, 0.9); return c; }) : stroke ? SIX.map(([, m]) => { const c = makeCell(S.wear, 1, m.name, m.sub); c.m = m; addTable(c); if (S.cam === 'mine') c.char.setOpacity(0.38, 0.9); return c; }) : S.view === 'amt' ? AMTS.map(([a, n, d]) => makeCell(S.wear, a, n, d)) : TRICKY.map((w) => makeCell(w, S.amt, nameOf(w), ''));
  $('cells').style.gridTemplateColumns = greet ? 'repeat(6, 1fr)' : emote ? `repeat(${S.emo ? 2 : 4}, 1fr)` : `repeat(${rally ? 2 : stroke || pang || react ? 3 : S.view === 'amt' ? 4 : 6}, 1fr)`;
  $('cells').replaceChildren(...cells.map((c) => c.el));
  for (const c of cells) c.el.style.gridColumn = greet ? `span ${c.full ? 3 : 2}` : '';
  for (const c of cells) c.view.style.height = react ? 'min(34vh, 380px)' : emote ? (S.emo ? 'min(64vh, 640px)' : 'min(27vh, 300px)') : greet ? (c.full ? 'min(46vh, 26vw)' : 'min(32vh, 19vw)') : rally ? 'min(56vh, 560px)' : stroke || pang ? 'min(36vh, 380px)' : S.view === 'amt' ? 'min(58vh, 520px)' : 'min(38vh, 330px)';
  window.__motion = { cells, S, at(t) { freeze = t; }, stats: cells.map((c) => ({ wear: c.wear, ...c.stat })) };
}
const bar = (id, label, list, key, after) => {
  const draw = () => $(id).replaceChildren(Object.assign(document.createElement('span'), { textContent: label }), ...list.map(([v, n]) => {
    const b = document.createElement('button'); b.textContent = n; b.className = S[key] === v ? 'on' : ''; b.onclick = () => { S[key] = v; draw(); after?.(); }; return b;
  })); draw();
};
const show = () => { const re = S.view === 'react', pg = S.view === 'pang', gr = S.view === 'greet', em = S.view === 'emote', ra = S.view === 'rally' || pg || gr, st = S.view === 'stroke' || ra; $('b-hand').hidden = $('b-zoom').hidden = !pg; $('b-wear').hidden = S.view === 'wear'; $('b-amt').hidden = S.view !== 'wear'; $('b-move').hidden = st || em || re; $('b-rcam').hidden = $('b-big').hidden = !re; $('b-emo').hidden = $('b-grp').hidden = !em; $('b-snd').hidden = !em || !S.emo; $('b-dir').hidden = $('b-cam').hidden = !st || ra; for (const i of ['b-rcam', 'b-big', 'b-emo', 'b-grp', 'b-snd', 'b-wear', 'b-amt', 'b-move', 'b-dir', 'b-cam', 'b-hand', 'b-zoom']) $(i).style.display = $(i).hidden ? 'none' : ''; build(); };
let t0 = performance.now() / 1000, last = t0, clock = 0;
bar('b-view', '보기', [['react', '점수 반응'], ['emote', '감정표현'], ['greet', '인사·악수'], ['pang', '상대 톡·팡!'], ['stroke', '새 탁구 동작'], ['rally', '이어서 치기'], ['amt', '세기 비교'], ['wear', '옷 모아 보기']], 'view', () => { yaw = S.view === 'stroke' ? YAW[S.cam] : S.view === 'rally' ? YAW.front : S.view === 'emote' ? 2.7 : S.view === 'react' ? 2.8 : 2.3; clock = 0; show(); });
const emoBar = () => bar('b-emo', '동작', [['', '모두'], ...emoteCells(S.grp).map(([k, n]) => [k, n])], 'emo', () => { clock = 0; show(); });
emoBar(); bar('b-grp', '등급', GROUPS, 'grp', () => { S.emo = ''; clock = 0; emoBar(); show(); });
bar('b-rcam', '카메라', [['near', '가까이'], ['game', '경기 화면(상대도 같이)']], 'rcam', () => { clock = 0; build(); });
bar('b-big', '점수', [[false, '보통'], [true, '큰 점수(스매시·매치 포인트)']], 'big', () => { clock = 0; });
bar('b-snd', '소리', [[false, '끄기'], [true, '켜기']], 'snd', () => { if (S.snd) initAudio(); });
bar('b-dir', '방향', [[1, '오른쪽으로'], [-1, '왼쪽으로']], 'dir', () => { clock = 0; });
bar('b-hand', '받는 손', [[1, '백핸드'], [-1, '포핸드']], 'dir', () => { clock = 0; build(); });
bar('b-zoom', '크기', [[1, '경기 화면 그대로'], [1.7, '크게']], 'zoom');
bar('b-cam', '카메라', [['front', '상대 쪽에서'], ['side', '옆에서'], ['mine', '내 화면']], 'cam', () => { yaw = YAW[S.cam]; build(); });
bar('b-move', '동작', Object.entries(MOTIONS).map(([k, m]) => [k, m.name]), 'm', () => { clock = 0; });
bar('b-speed', '빠르기', [[1, '원래대로'], [0.3, '느리게']], 'speed');
{ const sel = document.createElement('select'); for (const w of WEAR) sel.add(new Option(nameOf(w), w)); sel.value = S.wear; sel.onchange = () => { S.wear = sel.value; build(); };
  $('b-wear').replaceChildren(Object.assign(document.createElement('span'), { textContent: '옷' }), sel); }
bar('b-amt', '세기', AMTS.slice(1).map(([a, n, d]) => [a, `${n} (${d})`]), 'amt', () => { for (const c of cells) c.amt = S.amt; });
show();

const tmp = new THREE.Vector3();
let drag = null;
$('cells').addEventListener('pointerdown', (e) => { drag = e.clientX; $('cells').setPointerCapture(e.pointerId); });
$('cells').addEventListener('pointermove', (e) => { if (drag != null) { yaw -= (e.clientX - drag) * 0.01; drag = e.clientX; } });
for (const n of ['pointerup', 'pointercancel']) $('cells').addEventListener(n, () => { drag = null; });

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now() / 1000, dt = Math.min(0.05, now - last); last = now;
  clock += dt * S.speed;
  if (R.domElement.width !== Math.round(innerWidth * R.getPixelRatio()) || R.domElement.height !== Math.round(innerHeight * R.getPixelRatio())) R.setSize(innerWidth, innerHeight, false);
  R.setScissor(0, 0, innerWidth, innerHeight); R.setViewport(0, 0, innerWidth, innerHeight); R.setClearColor(0, 0); R.clear();
  for (const c of cells) {
    if (c.pg) stepPang(c, freeze ?? clock % PANG_LEN, dt * S.speed);
    const r = c.view.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    if (c.re) {
      stepReact(c, freeze ?? clock, S.big); c.char.tickOutfit(now - t0, dt); c.op?.tickOutfit(now - t0, dt);
      cam.clearViewOffset(); cam.aspect = r.width / r.height; reactCam(c, cam, yaw);
      R.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height); R.render(c.scene, cam);
      continue;
    }
    if (c.emo) {
      stepEmote(c, freeze ?? clock, now - t0, S.snd && S.emo && c.neo ? playEmoteSfx : null); c.char.tickOutfit(now - t0, dt);
      cam.clearViewOffset(); cam.aspect = r.width / r.height; emoteCam(c, cam, yaw);
      R.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height); R.render(c.scene, cam);
      continue;
    }
    if (c.chars) {
      cam.clearViewOffset(); cam.aspect = r.width / r.height; stepGreet(c, (freeze ?? clock) % greetLen(c), cam); cam.updateProjectionMatrix();
      for (const ch of c.chars) ch.tickOutfit(now - t0, dt);
      R.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height); R.render(c.scene, cam);
      continue;
    }
    if (c.pg) {
      c.char.tickOutfit(now - t0, dt); pangCam(cam, c.pg.x, r.width, r.height, innerWidth, innerHeight, S.zoom);
      R.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height); R.render(c.scene, cam);
      continue;
    }
    const ral = c.rally && rallyAt((freeze ?? clock) % RALLY_LEN), dir = ral ? ral.dir : S.dir, view = c.cam || S.cam;
    const m = ral ? ral.m : c.m || MOTIONS[S.m], t = ral ? ral.t : freeze != null ? Math.min(freeze, m.len) : clock % m.len;
    const paddle = m.paddle !== false && c.char.arm; c.char.handle.visible = c.char.blade.visible = !!paddle;
    let p = addSteps(poseAt(m, t), m.steps, t); if (m.side && dir < 0) p = mirrorPose(p);
    applyPose(c.char, c.rig, p, c.amt);
    if (c.balls) {
      const at = ballAt(m, t, dir);
      if (at) meetBall(c.char, c.rig, p, tmp.set(t < m.hit ? m.ball[0] * (m.side ? dir : 1) : at[0], t < m.hit ? m.ball[1] : at[1], (t < m.hit ? m.ball[2] : Math.max(at[2], m.ball[2] - 0.25)) + 0.03), meetK(m, t));
      c.balls.forEach((o, i) => { const q = ballAt(m, t - i * 0.022, dir); o.visible = !!q && !(i && q && at && Math.hypot(q[0] - at[0], q[2] - at[2]) < 0.03); if (q) o.position.set(...q); });
    }
    c.char.tickOutfit(now - t0, dt);
    cam.clearViewOffset(); cam.aspect = r.width / r.height;
    if (c.balls && view === 'mine') { // 경기 중 내 화면과 같은 자리 (scene.js CAM) — 옆으로는 조금만 따라가고, 눕거나 넘어지지 않음
      const ss = THREE.MathUtils.smoothstep, k = m.side ? ss(t, 0.3, 1) * (1 - ss(t, m.len - 1.5, m.len - 0.5)) : 0, x = m.side ? m.ball[0] * dir * 0.72 * k : p.x * 0.6, d = m.wide ? k : k * 0.3; // 멀리 뛸 때만 공 쪽으로 따라가며 살짝 물러남
      cam.fov = 60; cam.position.set(x + 0.3 * (1 - k), 1.5 + d * 0.25, 0.78 + d * 0.9); cam.lookAt(x * 0.85, 0.86 - d * 0.35, -3.04);
    } else if (c.rally) { // 넓게, 한 자리에서
      cam.fov = 30; const far = 4.9 * Math.max(1, 1.45 / cam.aspect); cam.position.set(Math.sin(yaw) * far, 2.7, -0.35 + Math.cos(yaw) * far); cam.lookAt(0, 0.6, -0.35);
    } else if (c.balls) {
      cam.fov = 30; const y = (yaw + (m.side && S.cam === 'front' ? 0.4 : 0)) * (m.side ? S.dir : m.flip ? -1 : 1), w = m.side ? S.dir * (m.wide ? 0.85 : 0.5) : m.view || 0, far = (m.wide ? 5.1 : m.side ? 4.3 : 4) * Math.max(1, 1.3 / cam.aspect); cam.position.set(w + Math.sin(y) * far, 1.5, -0.35 + Math.cos(y) * far); cam.lookAt(w, 0.72, -0.35);
    } else { cam.fov = 30; const far = Math.max(m.tall ? 3.9 : 3.3, 2.75 / cam.aspect); const cz = -0.16; cam.position.set(Math.sin(yaw) * far, 1.25, cz + Math.cos(yaw) * far); cam.lookAt(0, m.tall ? 0.95 : 0.7, cz); }
    cam.updateProjectionMatrix();
    R.setViewport(r.left, innerHeight - r.bottom, r.width, r.height); R.setScissor(r.left, innerHeight - r.bottom, r.width, r.height);
    R.render(c.scene, cam);
  }
  document.body.dataset.ready = '1';
}
loop();
