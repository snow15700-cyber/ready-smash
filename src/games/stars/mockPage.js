// 🌟 소원 별자리 시안 (/star-mock.html, docs/dev/stars.md) — 게임·서버와 연결 없음. 소원은 모두 지어낸 보기 글
// 주소: ?d=a|b|c (관측대) · &v=near|plaza|top|sky|lens · &time=day|dusk|night · &shot=1
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { makeCharacter } from '../../scene.js';
import { buildIsland } from '../island/build.js';
import { bakeSnow } from '../island/real.js';
import { makeSky } from '../village/sky.js';
import { createStarMap, layout } from './starMap.js';
import { DESIGNS } from './starSpot.js';

const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), pick = (k, l, d) => (l.includes(q.get(k)) ? q.get(k) : d);
let d = pick('d', ['a', 'b', 'c'], 'a'), v = pick('v', ['near', 'plaza', 'top', 'sky', 'lens'], 'near'), time = pick('time', ['day', 'dusk', 'night'], 'night');
if (q.get('shot') === '1') document.body.classList.add('shot');
const SITE = (q.get('at') || '-11.6,5.3').split(',').map(Number), FACE = Math.atan2(-3.5 - SITE[0], 17 - SITE[1]); // 처음 들어오는 자리 쪽을 봄
const canvas = $('cv'), ren = new THREE.WebGLRenderer({ canvas, antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 0.2, 1100), orbit = new OrbitControls(cam, canvas), sky = makeSky(scene, time); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.6; orbit.minDistance = 2.5; orbit.maxDistance = 90;
Object.assign(sky.sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(-8, 0, 6); sky.sun.shadow.mapSize.set(4096, 4096);
let world = null, made = {}, map = null;
const at = (x, y, z) => { const c = Math.cos(FACE), s = Math.sin(FACE); return [SITE[0] + x * c + z * s, y, SITE[1] - x * s + z * c]; };
const me = makeCharacter('#e0333c').group; me.position.set(...at(1.35, 0, 2.75)); me.rotation.y = FACE + Math.PI + 0.35; scene.add(me);
const CAMS = { near: [at(-2.6, 2.2, 8.2), at(0.1, 1.75, 0), 42], plaza: [[-1.2, 3.4, 21], [-10.6, 2.9, 6.4], 50], top: [[-12, 36, 14.1], [-12, 0, 14], 50] };

// 밤하늘에 소원 별: 소원 하나 = 별 하나 (광장·마을 밤하늘 공통으로 쓸 모양)
const T = ['올해도 다들 고생 많았어요', '수료까지 아무도 안 아프기', '김제빵 꼭 이기게 해 주세요', '취업 성공', '엄마 아빠 건강하세요', '스매시 한 번만 성공하고 싶다', '월척 잡게 해 주세요', '내년엔 운동 꾸준히', '고양이 친구 더 많이 생기기', '09시까지 지각 안 하기', '여기서 만난 사람들 계속 연락하기', '잠 좀 푹 자고 싶어요'], N = ['탁구왕', '민트초코', '고등어', '하늘', '도토리', '눈사람', '감자', '토끼'];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wishes = Array.from({ length: 120 }, (_, i) => ({ id: 'w' + i, nick: rnd() < 0.2 ? '익명' : N[Math.floor(rnd() * N.length)], ornament: ['ball', 'star', 'cane', 'gift'][Math.floor(rnd() * 4)], text: T[Math.floor(rnd() * T.length)], likes: Math.floor(rnd() ** 3 * 30), is_mine: [3, 41, 77].includes(i), liked: rnd() < 0.2 }));
const COL = { ball: [1, 0.55, 0.48], star: [1, 0.82, 0.42], cane: [0.96, 0.95, 1], gift: [0.56, 0.9, 0.74] };
function wishSky() {
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; const c = dot.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.16, '#ffffffee'); g.addColorStop(0.3, '#ffffff44'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const o = new THREE.Group(), L = layout(wishes), K = 0.00135, put = (s) => { const a = s.x * K * 1.35, e = Math.max(0.2, 0.72 - s.y * K * 0.85); return [Math.sin(a + 3.45) * Math.cos(e) * 575, Math.sin(e) * 575, Math.cos(a + 3.45) * Math.cos(e) * 575]; }, pos = L.stars.flatMap(put), col = L.stars.flatMap((s) => COL[s.w.ornament]), line = L.lines.flatMap(([a, b]) => [...put(L.stars[a]), ...put(L.stars[b])]); // 하늘 지도와 같은 별자리를 북쪽 하늘에
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const P = new THREE.Points(G, new THREE.PointsMaterial({ size: 13 * ren.getPixelRatio(), map: new THREE.CanvasTexture(dot), sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  const LG = new THREE.BufferGeometry(); LG.setAttribute('position', new THREE.Float32BufferAttribute(line, 3)); const S = new THREE.LineSegments(LG, new THREE.LineBasicMaterial({ color: 0xcfd8ff, transparent: true, opacity: 0.28, depthWrite: false, fog: false })); for (const x of [S, P]) { x.frustumCulled = false; x.renderOrder = -2; o.add(x); } return o;
}
const ws = wishSky(); scene.add(ws);

function glowAll() { const k = time === 'day' ? 0 : time === 'dusk' ? 0.55 : 1, seen = new Set(); for (const m of Object.values(made)) m.group.traverse((o) => { const x = o.material; if (x?.userData?.glow && !seen.has(x)) { seen.add(x); const [a, b] = x.userData.glow; x.emissiveIntensity = a + (b - a) * k; } }); ws.visible = time !== 'day'; ws.children[1].material.opacity = k; }
function openSky() {
  if (!map) { map = createStarMap($('sky'), { onPick: card }); map.setWishes(wishes); map.start(); } else { map.resize(); map.start(); }
  map.fit(); map.select('w3'); card(wishes[3]);
}
function card(w) { $('card').hidden = !w; if (!w) return; $('who').textContent = w.nick + (w.is_mine ? ' · 내 소원' : ''); $('say').textContent = w.text; $('like').textContent = `${w.liked ? '공감했어요' : '공감'} ${w.likes}`; $('like').classList.toggle('on', w.liked); $('like').onclick = () => { w.liked = !w.liked; w.likes += w.liked ? 1 : -1; card(w); }; }
async function show(first) {
  const inSky = v === 'sky' || v === 'lens'; history.replaceState(null, '', `?${new URLSearchParams({ d, v, time, ...(q.get('shot') === '1' ? { shot: 1 } : {}) })}`);
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('on', [d, v, time].includes(b.dataset.k)); $('name').textContent = inSky ? (v === 'lens' ? '마을 전망대 망원경으로' : '누르면 열리는 하늘') : DESIGNS[d].name; $('note').textContent = inSky ? '별을 누르면 소원이 보여요. 끌어서 둘러보고 휠로 크게' : DESIGNS[d].note;
  $('over').hidden = !inSky; $('over').classList.toggle('lens', v === 'lens'); if (inSky) { openSky(); return; } map?.stop();
  if (!world) { await new Promise((r) => setTimeout(r, 30)); world = buildIsland(scene, 'winter'); await world.real.ready; world.root.updateMatrixWorld(true); bakeSnow(ren, scene, world.real); sky.bind({ ...world, skin: null }); if (world.farPic) world.farPic.visible = false; $('load').hidden = true; }
  made[d] ||= (() => { const m = DESIGNS[d].make(); m.group.position.set(SITE[0], 0, SITE[1]); m.group.rotation.y = FACE; scene.add(m.group); return m; })(); for (const k in made) made[k].group.visible = k === d;
  if (sky.kind !== time || first) sky.setTime(time, true); world.real.night(time === 'day' ? 0 : 1); glowAll(); sky.sun.shadow.needsUpdate = true; const [p, t, f] = CAMS[v]; cam.fov = f; cam.position.set(...p); orbit.target.set(...t); orbit.update(); cam.updateProjectionMatrix();
}
document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => { const k = b.dataset.k; if (DESIGNS[k]) { d = k; if (v === 'sky' || v === 'lens') v = 'near'; } else if (CAMS[k] || k === 'sky' || k === 'lens') v = k; else time = k; show(); }; });
$('mine').onclick = () => { const m = wishes.filter((w) => w.is_mine), w = m[(show.i = ((show.i || 0) + 1) % m.length)]; map.focus(w.id); card(w); };
addEventListener('resize', () => map?.resize());
function draw(ms) {
  const w = innerWidth, h = innerHeight, s = ren.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) { ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  if (!world || !$('over').hidden) return; const t = ms / 1000, k = time === 'day' ? 0 : 1; orbit.update(); made[d]?.tick(t); world.water.tick(t, k); world.smoke.tick(t, 1); world.real.tick(t, cam); if (v === 'top') { scene.fog.near = 200; scene.fog.far = 900; } ren.render(scene, cam);
}
if (q.get('shot') !== '1') ren.setAnimationLoop(draw); // shot = 찍을 때만 한 장씩 (window.__draw)
window.__star = { set: async (n) => { ({ d = d, v = v, time = time } = n); await show(); if (!['sky', 'lens'].includes(v)) { draw(20000); draw(20000); } } };
await show(true); $('load').hidden = true; window.__ready = true;
