// 🌊 낚시 물보라 '지금 vs 새 물보라' (/splash-mock.html, docs/dev/fishing/catch.md 4-7) — 같은 바다·같은 순간·같은 세기를 나란히. 게임과 연결 없음
//  주소: ?m=0~7(순간) · &style=column|crown · &slow=1 · &near=1 · &hold=1(자동 촬영용: __splash.step(초)로만 움직임) · &shot=1(단추 숨김)
import * as THREE from 'three';
import { buildCampus } from '../../campusBuild.js';
import { PIER, SEA_Y } from '../../campusLayout.js';
import { makeModel } from './models.js';
import { modelScale } from './rules.js';
import { makeBobber, makeSplashes, seaHeight } from './world.js';
import { SPLASH_STYLES, makeSplashesNew } from './splashNew.js';

// 세기 [알갱이 수, 세기]·시간은 session.js가 부르는 값 그대로
const MOMENTS = [
  { n: '찌가 떨어질 때', b: [8, 0.45] }, { n: '입질', b: [14, 0.7] }, { n: '챔질', b: [22, 1] }, { n: '연속 Perfect', b: [26, 1.3, true] },
  { n: '보통 크기', b: [30, 1.3], fish: 'mackerel', s: 50, stamp: 1, slow: 0.2, shake: 0 }, { n: '월척', b: [40, 1.6], fish: 'seabream', s: 92, stamp: 1.1, slow: 0.3, shake: 10 },
  { n: '대물', b: [60, 2], fish: 'seabream', s: 115, stamp: 1.4, slow: 0.45, shake: 18 }, { n: '괴물', b: [90, 2.6], fish: 'goldball', s: 155, stamp: 1.9, slow: 0.7, shake: 26 },
];
const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), hold = q.get('hold') === '1';
const st = { m: Math.max(0, Math.min(7, q.has('m') ? +q.get('m') || 0 : 5)), style: SPLASH_STYLES.includes(q.get('style')) ? q.get('style') : 'column', slow: q.get('slow') === '1', near: q.get('near') === '1' };
if (q.get('shot') === '1') document.body.classList.add('shot');

const PR = Math.min(devicePixelRatio, 1.5), ren = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true });
ren.setPixelRatio(PR); ren.setScissorTest(true);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
scene.background = new THREE.Color(0xbfe2f7); scene.fog = new THREE.Fog(0xcfe8fb, 70, 300);
const sun = new THREE.DirectionalLight(0xfff1dc, 1.8); sun.position.set(-8, 40, 40); scene.add(new THREE.HemisphereLight(0xfffaf0, 0x9fb08a, 1.5), sun);
const { root, anim } = buildCampus(); scene.add(root);

const BOB = { x: 11, z: 54 }, DECK = PIER.y, STAND = { x: 11, z: 45.6 };
const bob = makeBobber(); bob.traverse?.((o) => { o.frustumCulled = false; }); scene.add(bob);
const groups = [new THREE.Group(), ...SPLASH_STYLES.map(() => new THREE.Group())]; scene.add(...groups);
const fxs = [makeSplashes(groups[0]), ...SPLASH_STYLES.map((s, i) => makeSplashesNew(groups[i + 1], s))];
const models = {}, model = (id) => (models[id] ||= (() => { const m = makeModel(id); m.visible = false; scene.add(m); return m; })());

let clock = 5, t = 99, slow = 0, shake = 0, fish = null, from = new THREE.Vector3(); const to = new THREE.Vector3();
function fire() {
  const M = MOMENTS[st.m], y = seaHeight(BOB.x, BOB.z, clock);
  for (const k in models) models[k].visible = false;
  fish = M.fish ? model(M.fish) : null; t = 0; slow = M.slow || 0; shake = M.shake || 0; from.set(BOB.x, y, BOB.z);
  if (fish) { fish.visible = true; fish.scale.setScalar(modelScale(M.s)); fish.position.copy(from); }
  for (const f of fxs) f.burst(BOB.x, y, BOB.z, ...M.b);
}
function step(rdt) {
  const M = MOMENTS[st.m]; clock += rdt; let dt = rdt * (st.slow ? 0.25 : 1);
  if (slow > 0) { slow -= dt; dt *= 0.3; } // 잡는 순간 느린 동작 (session.js frame과 같음)
  t += dt; shake = Math.max(0, shake - dt * 30);
  if (t > (M.fish ? M.stamp + 1.6 : 1.9)) fire();
  for (const f of fxs) f.update(dt, clock);
  for (const f of anim) f(clock);
  if (fish) { // 물고기가 튀어 오르는 길 = session.js tickLand
    const c = fish.scale.x, k = Math.min(1, t / M.stamp), e = 1 - (1 - k) ** 3;
    to.set(STAND.x - 0.3, DECK + 1.9 + Math.max(0, c - 1) * 0.25, STAND.z + 1.6 + Math.max(0, c - 1) * 0.6);
    fish.position.lerpVectors(from, to, e); fish.position.y += Math.sin(k * Math.PI) * (2.2 + c * 0.6);
    fish.rotation.set(Math.sin(t * 25) * 0.25 * (1 - k), fish.userData.faceZ ? Math.PI + 0.3 : Math.PI / 2 + 0.5, Math.sin(t * 18) * 0.4 * (1 - k)); fish.userData.anim?.(clock);
  }
  bob.visible = !fish; bob.position.set(BOB.x, seaHeight(BOB.x, BOB.z, clock), BOB.z);
  const pull = fish ? Math.min(1.8, Math.max(0, (fish.scale.x - 2) * 0.55)) * Math.min(1, t / 0.8) : 0, j = () => (Math.random() - 0.5) * shake * 0.012;
  if (st.near) { cam.position.set(BOB.x + 1.2 + j(), SEA_Y + 2 + j(), BOB.z - 5.5); cam.lookAt(BOB.x, SEA_Y + 0.9, BOB.z); }
  else { cam.position.set(STAND.x + 0.95 + pull * 0.3 + j(), DECK + 2.15 + pull * 0.55 + j(), STAND.z - 3 - pull); cam.lookAt(STAND.x, SEA_Y + 0.4 + pull * 1.3, STAND.z + (fish ? 7 + pull : 11)); }
}
const calls = [0, 0];
function draw() {
  const w = innerWidth, h = innerHeight; if ($('cv').width !== Math.floor(w * PR) || $('cv').height !== Math.floor(h * PR)) ren.setSize(w, h, false);
  cam.aspect = w / 2 / h; cam.updateProjectionMatrix();
  const R = 1 + SPLASH_STYLES.indexOf(st.style);
  [0, R].forEach((g, i) => { groups.forEach((o, k) => { o.visible = k === g; }); ren.setViewport((i * w) / 2, 0, w / 2, h); ren.setScissor((i * w) / 2, 0, w / 2, h); ren.render(scene, cam); calls[i] = Math.max(calls[i], ren.info.render.calls); });
}
const save = () => { const u = new URL(location.href); u.searchParams.set('m', st.m); u.searchParams.set('style', st.style); history.replaceState(null, '', u); };
function ui() {
  const bar = $('bar'); bar.textContent = '';
  const row = (name, list, key, after) => { const d = document.createElement('div'), s = document.createElement('span'); s.textContent = name; d.append(s);
    for (const [v, n] of list) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.className = st[key] === v ? 'on' : ''; b.setAttribute('aria-pressed', st[key] === v); b.onclick = () => { st[key] = v; after?.(); save(); ui(); }; d.append(b); } bar.append(d); };
  const again = () => { calls[0] = calls[1] = 0; fire(); };
  row('순간', MOMENTS.map((m, i) => [i, m.n]), 'm', again);
  row('새 물보라', [['column', 'A 통통한 물기둥'], ['crown', 'B 활짝 왕관']], 'style', again);
  row('빠르기', [[false, '게임 그대로'], [true, '느리게']], 'slow'); row('거리', [[false, '게임 그대로'], [true, '가까이']], 'near');
  const go = document.createElement('a'); go.className = 'main'; go.textContent = '이 물보라로 직접 낚시하기'; go.href = `/fishing.html?splash=${st.style}`; bar.append(go);
  $('tb').textContent = st.style === 'crown' ? 'B 활짝 왕관' : 'A 통통한 물기둥';
}
let last = 0, n = 0, acc = 0;
function loop(ms) {
  requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); acc += ms - last; last = ms; step(dt); draw();
  if (++n && acc > 1000) { $('stat').textContent = `${Math.round((n * 1000) / acc)}fps · 그리기 최대 지금 ${calls[0]} / 새 ${calls[1]}`; n = acc = 0; }
}
ui(); step(0.001); draw(); fire(); $('load').hidden = true;
window.__splash = { st, fire, step, draw, calls, ren };
if (!hold) requestAnimationFrame((ms) => { last = ms; loop(ms); });
