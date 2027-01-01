// 👩‍🍳 일하는 사장님들 1단계 시안 (/shopkeepers-mock.html, docs/dev/shopkeepers.md 7장) — 진짜 탁구대·빵집·횟집 건물에서 동작만 보고 고르는 페이지. 게임과 연결 없음
// 주소: ?who=kim|boss · ?t=12(그 초에 멈춤) · ?cam=near|game|side · ?case=near|talk|match|door · ?joke=1 · ?lite=1 · ?shot=1(단추 숨김)
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { lightMat, plazaTable } from '../../arena-plaza.js';
import { addBox, std } from '../../arena-kit.js';
import { initAudio } from '../../audio.js';
import { MARKET, PIER } from '../../campusLayout.js';
import { floorMesh } from '../../campusFloor.js';
import { buildPierArea } from '../../campusPier.js';
import { bakery } from '../../campusProps.js';
import { bakeChar } from '../../charBake.js';
import { applyLook } from '../../items.js';
import { AI_LOOK, AI_NAME } from '../../match.js';
import { makeCharacter } from '../../scene.js';
import { holdPose } from '../../ui/stage.js';
import { dressBoss } from '../bigfish/boss.js';
import { hidePaddle } from '../fishing/world.js';
import { SHOP, makeFishman } from './fishman.js';
import { EDGE, STEP_IN, makeKim } from './kim.js';
import { CYCLE } from './kit.js';
import { playWork } from './sound.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), on = (k) => q.get(k) === '1', pick = (k, L) => (L.includes(q.get(k)) ? q.get(k) : L[0]);
const st = { who: pick('who', ['kim', 'boss']), cam: pick('cam', ['near', 'game', 'side']), case: pick('case', ['none', 'near', 'talk', 'match', 'door']), joke: on('joke'), lite: on('lite'), slow: false, snd: false };
if (on('shot')) document.body.classList.add('shot');
const ren = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.info.autoReset = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 300), orbit = new OrbitControls(cam, ren.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = PI2(); orbit.minDistance = 1.2; orbit.maxDistance = 24;
function PI2() { return Math.PI * 0.495; }
scene.background = new THREE.Color('#cfe8fb'); scene.fog = new THREE.Fog('#cfe8fb', 60, 220); scene.add(new THREE.HemisphereLight('#fffaf0', '#9fb08a', 1.55)); // 광장 낮 빛과 같음 (arena-plaza.js light)
const sun = new THREE.DirectionalLight('#fff1dc', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 50 }); scene.add(sun, sun.target);
const light = (g) => g.traverse((o) => { if (!o.isMesh) return; if (!o.isInstancedMesh) o.material = Array.isArray(o.material) ? o.material.map(lightMat) : lightMat(o.material); if (!o.castShadow) o.receiveShadow = true; });

/* ── 🍞 탁구대 + 뒤에 빵집 ── 탁구대 가운데 (0,0), 김제빵은 동쪽 끝(+x)에서 서쪽을 봄 */
const kimSet = new THREE.Group(), anim = []; scene.add(kimSet);
{ const t = plazaTable({ x: 0, z: 0 }, 0x2f8a4e), b = bakery(anim); b.position.set(3.4, 0, -7.2); kimSet.add(floorMesh(60, 50, 0, 0), t, b); light(kimSet); }
const KX = 2.12 - STEP_IN, kimC = makeCharacter('#2f8a4e'); kimC.setHold(true); applyLook(kimC, AI_LOOK); bakeChar(kimC); kimC.setTag(AI_NAME, false, ''); kimC.group.traverse((o) => { if (o.isMesh) o.castShadow = o === kimC.body.children[0]; });
const kim = makeKim(kimC); kim.root.position.set(KX, 0, 0); kim.root.rotation.y = Math.PI / 2; kimSet.add(kim.root);

/* ── 🍣 진짜 횟집(선착장 통째) — 진열대만 옆으로 옮기고, 수조 뚜껑을 테두리로 ── */
const pierSet = new THREE.Group(), pa = []; scene.add(pierSet); let boss = null; const M = MARKET, z1 = M.z + M.d / 2, top = PIER.y;
function buildShop() {
  const g = buildPierArea(pa); delete g.userData.shore; pierSet.add(g); g.updateMatrixWorld(true); const p = new THREE.Vector3(), hit = (x, y, z, e = 0.06) => Math.hypot(p.x - x, p.y - y, p.z - z) < e; const gone = [];
  g.traverse((o) => { o.getWorldPosition(p); if (o.isMesh && (hit(M.x - 0.2, top + 0.45, z1 - 0.95) || hit(M.x - 0.2, top + 0.75, z1 - 0.95) || hit(M.x - M.w / 2 + 0.5, top + 1.06, z1 + 0.42))) gone.push(o); if (o.isGroup && hit(M.x - 0.15, top + 0.18, z1 - 1.4)) gone.push(o); });
  console.info('[시안] 횟집에서 바꿔 놓은 것', gone.length); for (const o of gone) o.removeFromParent();
  const w = SHOP.counter, wood = std(0x8a5532, { roughness: 0.85 }), cx = M.x + w.x, cz = z1 - w.back; addBox(g, w.w, w.h - 0.05, w.d, wood, cx, top + SHOP.floor + (w.h - 0.05) / 2, cz); addBox(g, w.w + 0.06, 0.05, w.d + 0.06, std(0xf3efe6), cx, top + SHOP.floor + w.h - 0.025, cz);
  const base = std(0x3e3a37, { roughness: 0.9 }), tx = M.x - M.w / 2 + 0.5, tz = z1 + 0.42; for (const s of [-1, 1]) { addBox(g, 1.04, 0.04, 0.05, base, tx, top + 1.06, tz + s * 0.255); addBox(g, 0.05, 0.04, 0.46, base, tx + s * 0.495, top + 1.06, tz); }
  light(g);
  const c = makeCharacter('#e0333c'); dressBoss(c, 'c'); hidePaddle(c); c.setTag?.(null); bakeChar(c); c.group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  // 가게 안 그늘에서도 밝게 (지금 게임의 glowUp과 같은 값)
  const lit = new Map(), up = (m) => { if (!m?.emissive) return m; if (!lit.has(m)) { const n = m.clone(); n.emissive.copy(n.color).lerp(new THREE.Color(0xffe2b8), 0.3); n.emissiveMap = n.map; n.emissiveIntensity = 0.42; lit.set(m, n); } return lit.get(m); }; c.group.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(up) : up(o.material); });
  boss = makeFishman(c, { glow: { emissive: new THREE.Color(0x4a3f33) } }); boss.root.position.set(M.x + SHOP.x, top + SHOP.floor, z1 - SHOP.back); boss.root.rotation.y = Math.PI; pierSet.add(boss.root);
}

/* ── 나(손님) ── */
const me = makeCharacter('#e0333c'); me.setHold(true); me.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(me.group); const head = new THREE.Vector3(), walkTo = new THREE.Vector3();
const AT = { kim: { near: [KX - 0.2, 0, 1.6], talk: [KX - 1.05, 0, 1.4], match: [-1.9, 0, 0.0], far: [-3.6, 0, 4.6] }, boss: { near: [M.x + 0.45, top, z1 + 1.35], door: [M.door[0], top, M.door[1]], far: [M.x + 1.2, top, z1 + 4.6] } };
const spotOf = () => { const A = AT[st.who]; return A[st.case] || A.far; };

const CAMS = { kim: { near: [[KX - 0.45, 0.93, 0], [KX - 1.75, 1.75, 1.9]], game: [[-1.2, 1.1, 1.8], [-4.2, 4.55, 9.0]], side: [[KX - 0.45, 0.88, 0], [KX - 0.5, 1.4, 2.5]] },
  boss: { near: [[M.x + 0.3, top + 1.08, z1 - 0.7], [M.x - 0.25, top + 1.55, z1 + 1.55]], game: [[M.x + 0.4, top + 1.1, z1 + 2.3], [M.x + 1.0, top + 4.55, z1 + 10.1]], side: [[M.x - 0.9, top + 0.9, z1 + 0.4], [M.x - 3.3, top + 1.9, z1 + 3.9]] } };
const went = new THREE.Vector3(), step = new THREE.Vector3();
function setCam() { const [a, b] = CAMS[st.who][st.cam]; orbit.target.set(...a); cam.position.set(...b); went.set(0, 0, 0); follow(1); fit(true); orbit.update(); }
function follow(k) { if (st.who !== 'boss' || st.cam !== 'near' || !boss) return; const g = boss.char.group.position, out = Math.min(1, Math.max(0, -g.z / 2.1)); step.set(-g.x * 0.75, out * 0.1, -g.z * 0.9 + out * 0.9).sub(went).multiplyScalar(k); went.add(step); cam.position.add(step); orbit.target.add(step); } // 밖으로 나오면 카메라도 따라감
function fit(force) { const w = innerWidth, h = Math.max(200, innerHeight - (on('shot') ? 0 : $('bar').offsetHeight)), s = ren.getSize(new THREE.Vector2()); if (!force && s.x === w && s.y === h) return; ren.setSize(w, h); cam.aspect = w / h; cam.fov = cam.aspect < 1.4 ? 60 : 42; cam.updateProjectionMatrix(); }

/* ── 시간 · 단추 ── */
let T = q.has('t') ? +q.get('t') : 0, hold = q.has('t'), live = null, shownStep = -1, moved = 0; const keeper = () => (st.who === 'kim' ? kim : boss), startOf = (i) => keeper().steps.slice(0, i).reduce((a, s) => a + s[0], 0);
const NOTE = { none: '', near: '가까이 가면 일을 계속하면서 고개만 들어 잠깐 봐요.', talk: '말을 걸면 손을 멈추고 밀가루를 털며 나를 봐요. 끝나면 하던 일로 돌아가요.', match: '누가 도전 중이면 반죽을 치우고 지금처럼 프라이팬을 휘둘러요.', door: '문 앞에 사람이 있으면 밖으로 나오지 않고 안에서 칼을 갈아요.' };
function row(id, label, L) { $(id).replaceChildren(Object.assign(document.createElement('span'), { textContent: label }), ...L.map((x) => { if (!x) return Object.assign(document.createElement('i'), { className: 'gap' }); const b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.className = x[1] ? 'on' : ''; b.onclick = () => { x[2](); ui(); }; return b; })); }
function ui() {
  const C = [['평소', 'none'], ['내가 다가감', 'near'], ...(st.who === 'kim' ? [['말 걸기', 'talk'], ['도전 중', 'match']] : [['문 앞에 손님', 'door']])], V = [['가까이', 'near'], ['광장에서 보는 거리', 'game'], ['옆에서', 'side']];
  row('r-who', '사장님', [['kim', '김제빵'], ['boss', '횟집 사장님']].map(([k, n]) => [n, st.who === k, () => { st.who = k; st.case = 'none'; T = 0; show(); }]));
  row('r-step', '동작', [...keeper().steps.map(([, n], i) => [n, shownStep === i, () => { T = startOf(i) + 0.01; hold = false; if (st.who === 'boss' && !i) boss.restart(st.case === 'door'); }]), null, ['장난 동작', st.joke, () => { st.joke = !st.joke; if (st.joke) T = st.who === 'kim' ? 13.5 : 43.6; }]]);
  row('r-case', '상황', C.map(([n, k]) => [n, st.case === k, () => { st.case = k; if (st.who === 'boss' && (k === 'door' || T < 14)) { T = 0; boss.restart(k === 'door'); } place(false); }]));
  row('r-view', '보기', [...V.map(([n, k]) => [n, st.cam === k, () => { st.cam = k; setCam(); }]), null, ['느리게', st.slow, () => { st.slow = !st.slow; }], ['소리', st.snd, () => { st.snd = !st.snd; if (st.snd) initAudio(); }], ['가볍게 설정', st.lite, () => { st.lite = !st.lite; }]]);
  $('note').textContent = st.joke && st.case === 'none' ? '장난 동작은 게임에서 세 바퀴에 한 번만 나와요. 여기서는 바퀴마다 나와요.' : NOTE[st.case] || '한 바퀴 1분이에요. 동작 이름을 누르면 그 장면부터 봐요. 화면을 끌면 돌아가요.';
}
function place(now) { walkTo.set(...spotOf()); me.group.visible = true; if (now) me.group.position.copy(walkTo); }
function show() { kimSet.visible = st.who === 'kim'; if (st.who === 'boss' && !boss) buildShop(); pierSet.visible = st.who === 'boss'; const o = st.who === 'kim' ? [0, 0, 0] : [M.x, top, z1 + 1]; sun.position.set(o[0] - 7, o[1] + 14, o[2] + 9); sun.target.position.set(...o); ui(); place(true); setCam(); }
const snd = (kind) => { if (!st.snd) return; keeper().char.group.getWorldPosition(walkV); playWork(kind, st.case === 'none' ? 1.2 : Math.min(3.4, walkV.distanceTo(me.group.position))); }, walkV = new THREE.Vector3();

// 부담: 소품을 뺐을 때와 넣었을 때 그리는 횟수 차이 · 계산에 걸린 시간
let most = 0, calc = 0, costAt = 0;
function cost(now) { const k = keeper(), a = ren.info.render.calls; k.props.visible = false; ren.render(scene, cam); const d = a - ren.info.render.calls; k.props.visible = true; ren.render(scene, cam); /* 소품을 뺀 그림이 화면에 남아 깜빡이지 않게 다시 그림 */ most = Math.max(most, d); $('cost').innerHTML = `소품 때문에 더 그리는 횟수 <b>${d}</b>번, 가장 많을 때 <b>${most}</b>번 · 계산 ${calc.toFixed(2)}ms`; costAt = now; }

let prev = performance.now() / 1000, swing = 0;
function frame(rdt, now) {
  const dt = rdt * (st.slow ? 0.35 : 1); if (!hold) T += dt; const k = keeper(), m = me.group, dx = walkTo.x - m.position.x, dz = walkTo.z - m.position.z, d = Math.hypot(dx, dz);
  if (d > 0.03) { const s = Math.min(d, rdt * 2.6); m.position.x += (dx / d) * s; m.position.z += (dz / d) * s; m.rotation.y = Math.atan2(-dx, -dz); moved += s; m.position.y = walkTo.y + Math.abs(Math.sin(moved * 5)) * 0.03; }
  else { k.char.group.getWorldPosition(walkV); m.position.y = walkTo.y; m.rotation.y = Math.atan2(-(walkV.x - m.position.x), -(walkV.z - m.position.z)); }
  m.updateMatrixWorld(true); head.set(m.position.x, m.position.y + 1.17, m.position.z); k.root.updateMatrixWorld(true);
  const o = { me: head, joke: st.joke, lite: st.lite, snd, talk: st.case === 'talk' && d < 0.5, match: st.case === 'match', block: st.case === 'door' }, t0 = performance.now();
  m.visible = !(st.who === 'kim' && st.case === 'match') && cam.position.distanceTo(head) > 1.8; // 카메라 바로 앞이면 내 몸은 숨김
  live = k.tick(hold ? T : T % CYCLE, now, dt, o); calc += (performance.now() - t0 - calc) * 0.05;
  if (st.who === 'kim') { if (!live) { if (now > swing) { kimC.stSwing = now; swing = now + 1.1; } holdPose(kimC, now, 0); kimC.hands.sway(now); kimC.tickOutfit(now, dt); } for (const f of anim) f(now, cam); } else for (const f of pa) f(now, cam);
  follow(1 - Math.exp(-rdt * 5)); const s = live ? live.step : -1; if (s !== shownStep) { shownStep = s; ui(); }
}
function loop(ms) { const now = ms / 1000, rdt = Math.min(0.05, now - prev); prev = now; fit(); frame(rdt, now); orbit.update(); ren.render(scene, cam); if (now - costAt > 0.5 && live) cost(now); }
show(); place(true); ren.setAnimationLoop(loop);
window.__keep = { st, kim, get boss() { return boss; }, ren, scene, cam, orbit, EDGE, at(t, n = 12) { hold = true; T = t; for (let i = 0; i < n; i++) frame(0.05, 101 + i * 0.05); ren.render(scene, cam); }, set(o) { Object.assign(st, o); show(); } };
