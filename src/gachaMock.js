// 뽑기 장면 새 디자인 시안: 일본 가챠샵 (docs/dev/gacha-shop.md, 12/25 사용자 "일본 가챠샵에서 하는 것처럼") — gacha-mock.html에서만 씀
//  순서: 가게(기계가 가득한 벽) → 다가감 → 동전 → 손잡이를 끌어 돌리기(드르륵) → 캡슐이 툭 → 캡슐을 톡톡톡(흰 캡슐 → 저절로 색이 올라 등급을 알림) → 뿅
//  전설·신화: 금색으로 오르는 순간 기계 등이 모두 꺼짐 → 캡슐이 열리면 기계 등이 가운데부터 차례로 켜짐
//  10회: 손잡이를 돌리면 캡슐 10개가 쟁반으로 → 하나씩 눌러 열기
//  가볍게: 이웃 기계 44대는 같은 모양을 한 번에 그림(InstancedMesh), 그림자는 가운데 기계 둘레만
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CATS, forSale, GRADES, ITEMS } from './items.js';
import * as A from './audio.js';
import { canvasTex, seeded } from './util.js';

const Q = new URLSearchParams(location.search), AUTO = Q.get('auto') === '1', SPEED = clamp0(+Q.get('speed') || 1); // speed = 점검용 빨리 돌리기
function clamp0(v) { return Math.max(0.2, Math.min(4, v)); }
const $ = (id) => document.getElementById(id);
const PIC = { ...import.meta.glob('./thumbs/*.webp', { eager: true, query: '?url', import: 'default' }) }, BIG = import.meta.glob('./thumbs/big/*.webp', { eager: true, query: '?url', import: 'default' });
const pic = (id) => PIC[`./thumbs/${id}.webp`], big = (id) => BIG[`./thumbs/big/${id}.webp`] || pic(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const E = { out: (k) => 1 - (1 - k) ** 3, io: (k) => k * k * (3 - 2 * k), in: (k) => k * k, back: (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, lin: (k) => k };
const GC = { common: 0xfff4dc, rare: 0xb58cff, legend: 0xffc24a, myth: 0xff4a5e };
// 캡슐 색 = 등급 (12/25 사용자): 흰색 일반 · 보라 고급 · 금 전설 · 진홍 신화. 가게에 보이는 캡슐도 이 네 색만, 섞인 비율 = 실제 확률
const CAPC = { common: [0xf3ecdd, 0xf6f8f8], rare: [0x7d4fd0, 0xcdb4ff], legend: [0xe2a02c, 0xffdf94], myth: [0xc2142f, 0xff9aa2] }; // [아래 반쪽, 비치는 뚜껑]
const mixCap = (i) => CAPC[i % 36 === 17 ? 'myth' : i % 18 === 5 ? 'legend' : i % 4 === 2 ? 'rare' : 'common'][0];

const high = (g) => g === 'legend' || g === 'myth';

/* ───────── 소리: 플라스틱·동전 (진짜로 만들 땐 audio.js로) ───────── */
let ac = null, nb = null;
function snd() { A.initAudio(); if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); nb = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state === 'suspended') ac.resume(); }
function noise(f, q, amp, dur, at = 0) { if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur); }
function tone(f, amp, dur, at = 0, type = 'sine', f2 = f) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur); }
const S = {
  coin() { tone(3100, 0.05, 0.25); tone(4300, 0.04, 0.3, 0.05); noise(2400, 3, 0.25, 0.05, 0.22); noise(900, 2, 0.35, 0.08, 0.3); },
  tick(k = 1) { noise(1500 + Math.random() * 400, 2.5, 0.5 * k, 0.035); noise(420, 1.5, 0.5 * k, 0.05); },
  rattle() { for (let i = 0; i < 3; i++) noise(1100 + Math.random() * 1400, 4, 0.12, 0.04, Math.random() * 0.1); },
  stuck() { noise(180, 1, 1, 0.16); tone(82, 0.3, 0.4, 0, 'triangle', 55); },
  knock(v = 1) { noise(760, 3, 0.7 * v, 0.06); tone(340, 0.14 * v, 0.07, 0, 'triangle', 230); },
  crack() { noise(2600, 1.2, 0.6, 0.05); noise(1200, 2, 0.4, 0.07, 0.02); },
  twist() { for (let i = 0; i < 5; i++) noise(1900 + i * 160, 5, 0.22, 0.03, i * 0.035); },
  pop() { tone(420, 0.3, 0.1, 0, 'sine', 900); noise(1500, 0.8, 0.5, 0.09); },
};

/* ───────── 바탕 ───────── */
const renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1626);
const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, envMapIntensity: 0.35, ...o });
const add = (p, geo, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; p.add(o); return o; };
const rb = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, r);
const M = { white: std(0xf1eee6), panel: std(0x1f6f6a, { roughness: 0.42 }), dark: std(0x2a2530, { roughness: 0.8 }), metal: std(0xcfd2d6, { metalness: 0.75, roughness: 0.32, envMapIntensity: 0.9 }), grip: std(0xf7f4ec, { roughness: 0.4 }), inner: std(0x8d8494, { roughness: 0.9 }) };
const hemi = new THREE.HemisphereLight(0xffeed8, 0x6f5c66, 0.62), sun = new THREE.DirectionalLight(0xfff3df, 1.7), spot = new THREE.SpotLight(0xffdca0, 0, 9, 0.27, 0.75, 1.2);
sun.position.set(1.7, 3.6, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.01;
Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.5, bottom: -1.5, near: 0.5, far: 9 });
spot.position.set(0, 2.1, 3.4); spot.target.position.set(0, -0.1, 0.4); scene.add(hemi, sun, sun.target, spot, spot.target);
let shopK = 1; // 기계 등 (1 켜짐 ~ 0 꺼짐). 천장 불은 늘 꺼져 있음 (12/25 사용자 '상시 어둡게')
const key = new THREE.PointLight(0xffe6c4, 1.1, 4.2, 1.6); key.position.set(0.7, 1.15, 3.0); scene.add(key); // 손에 든 캡슐·쟁반을 비추는 빛
const UG = { value: 0.5 }, lit = (m, k = 1) => { m.onBeforeCompile = (q) => { q.uniforms.uG = UG; q.fragmentShader = `uniform float uG;\n${q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uG * ${k.toFixed(2)};`)}`; }; m.customProgramCacheKey = () => `lit${k}`; return m; }; // 기계 창 안에서 새는 불
function setShop(k) { shopK = k; hemi.intensity = lerp(0.03, 0.075, k); sun.intensity = lerp(0.01, 0.07, k); spot.intensity = lerp(6, 4.5, k); scene.environmentIntensity = lerp(0.05, 0.085, k); UG.value = lerp(0.008, 0.5, k); signM.color.setScalar(lerp(0.05, 0.62, k)); }

/* ───────── 가게: 이웃 기계들 ───────── */
const CW = 1.06, CH = 1.22, rnd = seeded(77);
const spots = []; // 이웃 기계 자리 { m: Matrix4, d: 가운데 기계와 거리 }
for (let r = -1; r <= 1; r++) {
  for (let c = -2; c <= 2; c++) if (r || c) spots.push([c * CW, r * CH, 0, 0]);
  for (let i = 0; i < 6; i++) { spots.push([-2.78, r * CH, 0.7 + i * CW, Math.PI / 2]); spots.push([2.78, r * CH, 0.7 + i * CW, -Math.PI / 2]); }
}
const mats = spots.map(([x, y, z, ry]) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)), dist = spots.map(([x, y, z]) => Math.hypot(x, y, z * 0.8));
const at = (x, y, z, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z);
function inst(geo, m, locals, colorOf, shadow = false) { // 기계마다 locals 자리에 하나씩
  const n = mats.length * locals.length, I = new THREE.InstancedMesh(geo, m, n), t = new THREE.Matrix4(); let i = 0;
  mats.forEach((mm, k) => locals.forEach((L, j) => { I.setMatrixAt(i, t.multiplyMatrices(mm, typeof L === 'function' ? L(k) : L)); if (colorOf) I.setColorAt(i, colorOf(k, j)); i++; }));
  I.castShadow = shadow; I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I;
}
const C = (h) => new THREE.Color(h), PAN = [0xc93a34, 0x2f6fa8, 0xd8951f, 0x3f8763, 0xc9607f, 0x66539c, 0xcf6428, 0x2f8787].map(C), panOf = spots.map(() => PAN[Math.floor(rnd() * PAN.length)]);
inst(rb(1.0, 1.16, 0.8, 0.035), M.white, [at(0, 0, -0.4)], null, true);
inst(new THREE.PlaneGeometry(0.86, 0.5), lit(std(0x6b6470, { roughness: 0.9 }), 0.7), [at(0, 0.27, 0.003)]);
inst(rb(0.9, 0.56, 0.04, 0.02), std(0xffffff, { roughness: 0.45 }), [at(0, -0.285, 0)], (k) => panOf[k]);
inst(new THREE.CylinderGeometry(0.15, 0.16, 0.035, 28), M.metal, [at(0, -0.17, 0.035, Math.PI / 2)]);
const nGrip = inst(rb(0.25, 0.06, 0.055, 0.02), M.grip, [at(0, -0.17, 0.07)]);
inst(new THREE.PlaneGeometry(0.34, 0.19), M.dark, [at(0, -0.445, 0.022)]);
const priceT = canvasTex(256, 208, (c) => { c.fillStyle = '#fbf6e9'; c.fillRect(0, 0, 256, 208); });
inst(new THREE.PlaneGeometry(0.155, 0.126), std(0xffffff, { map: priceT }), [at(0.31, -0.12, 0.024)]); inst(rb(0.13, 0.11, 0.012, 0.005), M.metal, [at(-0.31, -0.12, 0.022)]); inst(new THREE.PlaneGeometry(0.012, 0.065), M.dark, [at(-0.31, -0.12, 0.03)]);
const lampM = new THREE.MeshBasicMaterial({ color: 0xffffff }), lamps = inst(new THREE.PlaneGeometry(0.86, 0.034), lampM, [at(0, 0.535, 0.008)], () => C(0xfff6df));
const halfLo = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), halfUp = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const tilt = Array.from({ length: 14 }, (_, i) => { const x = -0.36 + (i % 7) * 0.12 + (i > 6 ? 0.03 : 0), y = i > 6 ? 0.185 : 0.085; return () => new THREE.Matrix4().compose(new THREE.Vector3(x + (rnd() - 0.5) * 0.03, y + (rnd() - 0.5) * 0.02, 0.0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3(0.062, 0.062, 0.045)); });
const tl = tilt.map((f) => { const c = []; return (k) => (c[k] ||= f()); });
let nCap = 0; inst(halfLo, lit(std(0xffffff, { roughness: 0.35 })), tl, () => C(mixCap(nCap++)));
inst(halfUp, lit(std(0xfbf9f4, { roughness: 0.25 }), 0.75), tl);

/* 안내 종이 (진짜 아이템 그림) */
const POST = [['탁구채', 'paddle'], ['머리', 'head'], ['얼굴', 'face'], ['악세사리', 'acc'], ['몸', 'body'], ['탁구공', 'ball'], ['탁구대', 'table'], ['감정표현', 'emote']];
const PCOL = ['#efcf7a', '#9fcbdc', '#eba793', '#b5d193', '#c9afdf', '#f2b964', '#94ccb9', '#eda9bd'], PW = 512, PH = 156;
const postCv = document.createElement('canvas'); postCv.width = PW * 2; postCv.height = PH * 8;
const postTex = new THREE.CanvasTexture(postCv); postTex.colorSpace = THREE.SRGBColorSpace; postTex.anisotropy = 8;
const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
async function drawPosters() {
  await Promise.all([document.fonts.load('60px Jua', POST.map((q) => q[0]).join('') + '캐릭터 모두종캡슐뽑기방한번에100코인무엇이나올까요0123456789'), document.fonts.ready]).catch(() => {});
  const g = postCv.getContext('2d'), jobs = [];
  for (let i = 0; i < 16; i++) {
    const [nm, cat] = POST[i % 8], X = (i >> 3) * PW, Y = (i % 8) * PH, all = ITEMS.filter((t) => t.cat === cat && forSale(t) && pic(t.id)), n = all.length;
    g.fillStyle = PCOL[(i * 3 + (i >> 3)) % 8]; g.fillRect(X, Y, PW, PH); g.fillStyle = '#ffffff70'; g.beginPath(); g.ellipse(X + 330, Y + PH * 0.6, 200, 74, 0, 0, 7); g.fill();
    g.fillStyle = '#3a2c3f'; g.textBaseline = 'middle'; g.font = '56px Jua'; let s = 56; while (g.measureText(nm).width > 150) g.font = `${--s}px Jua`;
    g.fillText(nm, X + 16, Y + 58); g.font = '27px Jua'; g.fillStyle = '#8a4a3a'; g.fillText(`모두 ${n}종`, X + 18, Y + 110);
    for (let k = 0; k < 3; k++) { const t = all[(k * 7 + (i >> 3) * 5 + i) % n]; if (t) jobs.push(load(pic(t.id)).then((im) => im && g.drawImage(im, X + 158 + k * 108, Y + 4 + (k % 2) * 10, 140, 140))); }
  }
  await Promise.all(jobs); postTex.needsUpdate = true;
}
const postGeo = (i, w = 0.86, h = 0.26) => { const p = new THREE.PlaneGeometry(w, h), u = p.attributes.uv, c = i >> 3, r = i % 8; for (let k = 0; k < 4; k++) u.setXY(k, (u.getX(k) + c) / 2, 1 - (r + 1 - u.getY(k)) / 8); return p; };
const postM = lit(std(0xffffff, { map: postTex, roughness: 0.85 }));
add(scene, mergeGeometries(mats.map((m, k) => postGeo((k * 5 + 3) % 16).applyMatrix4(at(0, 0.39, 0.012)).applyMatrix4(m))), postM).castShadow = false;

/* 가게 바닥·천장·간판 */
const floorT = canvasTex(256, 256, (c) => { c.fillStyle = '#cfc5b6'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#c3b8a8'; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); c.strokeStyle = '#a99d8d'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128); c.strokeRect(128, 128, 128, 128); });
floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(5, 8);
add(scene, new THREE.PlaneGeometry(6.4, 10), std(0xffffff, { map: floorT, roughness: 0.5 }), 0, -1.86, 4).rotation.x = -Math.PI / 2;
add(scene, new THREE.PlaneGeometry(6.4, 10), std(0xe9e4da, { roughness: 0.95 }), 0, 2.42, 4).rotation.x = Math.PI / 2;
add(scene, new THREE.PlaneGeometry(6.4, 4.6), M.dark, 0, 0.2, -0.7);
for (const s of [-1, 1]) add(scene, new THREE.BoxGeometry(0.16, 3.7, 0.3), std(0xd8d1c4), s * 2.74, 0, 0.03);
const tubeM = new THREE.MeshBasicMaterial({ color: 0x2b2533 }); // 꺼진 형광등
for (const x of [-1.2, 1.2]) for (const z of [1.4, 4]) add(scene, new THREE.BoxGeometry(0.16, 0.05, 2), tubeM, x, 2.38, z, false);
const signT = canvasTex(2048, 200, (c) => { c.fillStyle = '#f4ead2'; c.fillRect(0, 0, 2048, 200); });
const signM = new THREE.MeshBasicMaterial({ map: signT });
add(scene, new THREE.BoxGeometry(5.5, 0.5, 0.2), M.white, 0, 2.1, -0.12); const sign = add(scene, new THREE.PlaneGeometry(5.3, 0.46), signM, 0, 2.1, -0.01, false); sign.castShadow = false;
function drawSign() { const c = signT.image.getContext('2d'); c.fillStyle = '#f4ead2'; c.fillRect(0, 0, 2048, 200); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c33d34'; c.font = '128px Jua'; c.fillText('캡슐 뽑기방', 1024, 108); c.fillStyle = '#5d4c56'; c.font = '52px Jua'; c.fillText('한 번에 100코인', 330, 108); c.fillText('무엇이 나올까요', 1718, 108); signT.needsUpdate = true; }

/* ───────── 가운데 기계 ───────── */
const mainT = canvasTex(1024, 286, (c) => { c.fillStyle = '#f3d98f'; c.fillRect(0, 0, 1024, 286); });
async function drawMain() {
  const c = mainT.image.getContext('2d'), ids = ['body_bear', 'head_crown', 'emote_siu', 'body_duck'].filter(big), ims = await Promise.all(ids.map((i) => load(big(i)))), n = ITEMS.filter((t) => t.pool === 'char' && forSale(t)).length;
  c.fillStyle = '#f3d98f'; c.fillRect(0, 0, 1024, 286); c.fillStyle = '#fbefcc'; c.beginPath(); c.ellipse(700, 190, 380, 130, 0, 0, 7); c.fill();
  c.textBaseline = 'middle'; c.fillStyle = '#b3322b'; c.font = '104px Jua'; c.fillText('캐릭터', 34, 76); c.fillText('뽑기', 34, 176); c.fillStyle = '#5d4c56'; c.font = '40px Jua'; c.fillText(`모두 ${n}종`, 36, 248);
  ims.forEach((im, i) => im && c.drawImage(im, 316 + i * 168, 14 + (i % 2) * 14, 250, 250)); mainT.needsUpdate = true;
}
const mc = new THREE.Group(); scene.add(mc);
add(mc, rb(1.0, 0.07, 0.8), M.white, 0, 0.545, -0.4); add(mc, rb(1.0, 0.05, 0.8), M.white, 0, -0.555, -0.4);
for (const s of [-1, 1]) add(mc, rb(0.07, 1.16, 0.8), M.white, s * 0.465, 0, -0.4);
add(mc, new THREE.BoxGeometry(0.88, 0.52, 0.02), M.inner, 0, 0.26, -0.5); add(mc, new THREE.BoxGeometry(0.88, 0.02, 0.5), M.inner, 0, 0.005, -0.25);
const lampMain = add(mc, new THREE.PlaneGeometry(0.84, 0.02), new THREE.MeshBasicMaterial({ color: 0xfff6df }), 0, 0.505, -0.006, false);
add(mc, rb(0.88, 0.345, 0.06), M.panel, 0, -0.172, -0.01); // 색 판: 손잡이 자리 / 아래 가운데는 나오는 곳(구멍)
for (const s of [-1, 1]) add(mc, rb(0.265, 0.21, 0.06), M.panel, s * 0.3075, -0.43, -0.01);
add(mc, new THREE.BoxGeometry(0.36, 0.2, 0.02), M.dark, 0, -0.44, -0.3); add(mc, new THREE.BoxGeometry(0.36, 0.012, 0.36), M.inner, 0, -0.534, -0.14);
add(mc, rb(0.4, 0.03, 0.1, 0.012), M.white, 0, -0.545, 0.035); // 받침 턱
const flap = new THREE.Group(); flap.position.set(0, -0.345, 0.012); mc.add(flap);
const flapM = std(0xe8f2f4, { transparent: true, opacity: 0.32, roughness: 0.12, envMapIntensity: 1 }); add(flap, new THREE.BoxGeometry(0.33, 0.12, 0.008), flapM, 0, -0.06, 0).castShadow = false;
const mainPoster = add(mc, new THREE.PlaneGeometry(0.86, 0.24), lit(std(0xffffff, { map: mainT, roughness: 0.85 })), 0, 0.375, -0.035); mainPoster.castShadow = false;
const glass = add(mc, new THREE.PlaneGeometry(0.87, 0.5), std(0xffffff, { transparent: true, opacity: 0.07, roughness: 0.05, envMapIntensity: 1.6 }), 0, 0.255, -0.004); glass.castShadow = false;
// 손잡이
add(mc, new THREE.CylinderGeometry(0.168, 0.175, 0.03, 48), M.white, 0, -0.17, 0.03).rotation.x = Math.PI / 2;
const dial = new THREE.Group(); dial.position.set(0, -0.17, 0.05); mc.add(dial);
add(dial, new THREE.CylinderGeometry(0.142, 0.15, 0.04, 48), M.metal).rotation.x = Math.PI / 2;
add(dial, rb(0.262, 0.066, 0.075, 0.026), M.grip, 0, 0, 0.045); add(dial, new THREE.CylinderGeometry(0.03, 0.03, 0.012, 24), M.panel, 0, 0, 0.088).rotation.x = Math.PI / 2;
// 동전 넣는 곳 · 값
add(mc, rb(0.15, 0.13, 0.02, 0.01), M.metal, -0.31, -0.12, 0.025); add(mc, new THREE.BoxGeometry(0.014, 0.075, 0.006), M.dark, -0.31, -0.12, 0.037);
add(mc, rb(0.17, 0.14, 0.016, 0.008), M.white, 0.31, -0.12, 0.024); add(mc, new THREE.PlaneGeometry(0.155, 0.126), std(0xffffff, { map: priceT }), 0.31, -0.12, 0.0335).castShadow = false;
function drawPrice() { const c = priceT.image.getContext('2d'); c.fillStyle = '#fbf6e9'; c.fillRect(0, 0, 256, 208); c.fillStyle = '#c33d34'; c.textAlign = 'center'; c.font = '104px Jua'; c.fillText('100', 128, 112); c.fillStyle = '#5d4c56'; c.font = '50px Jua'; c.fillText('코인', 128, 176); priceT.needsUpdate = true; }
const coin = new THREE.Group(); { const m = std(0xe9b44c, { metalness: 0.7, roughness: 0.3, envMapIntensity: 1 }); add(coin, new THREE.CylinderGeometry(0.045, 0.045, 0.009, 32), m).rotation.x = Math.PI / 2; add(coin, new THREE.TorusGeometry(0.04, 0.004, 8, 32), m, 0, 0, 0.005); } coin.visible = false; scene.add(coin);
// 돌리는 방향 화살표
const arrow = add(mc, new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTex(256, 256, (c) => {
  c.lineWidth = 11; c.lineCap = 'round'; c.strokeStyle = c.fillStyle = '#fff3d8'; c.shadowColor = '#120e20'; c.shadowBlur = 8;
  for (const a of [-2.5, 0.64]) { c.beginPath(); c.arc(128, 128, 100, a, a + 1.75); c.stroke(); const e = a + 1.8, x = 128 + 100 * Math.cos(e), y = 128 + 100 * Math.sin(e); c.save(); c.translate(x, y); c.rotate(e + Math.PI / 2); c.beginPath(); c.moveTo(20, 0); c.lineTo(-9, -17); c.lineTo(-9, 17); c.fill(); c.restore(); }
}) }), 0, -0.17, 0.15, false); arrow.visible = false;

/* 창 안 캡슐 더미: 공끼리 밀어내는 간단한 계산 — 손잡이를 돌리면 뒤섞임 */
const NB = 36, BR = 0.061, bx = { x: 0.425, z0: -0.485, z1: -0.045, y0: 0.017 };
const B = Array.from({ length: NB }, (_, i) => ({ p: new THREE.Vector3((rnd() - 0.5) * 0.7, 0.08 + (i / NB) * 0.8, -0.1 - rnd() * 0.32), v: new THREE.Vector3(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), c: mixCap((i * 7 + 3) % 36) }));
const hLo = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hUp = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const pLo = new THREE.InstancedMesh(hLo, lit(std(0xffffff, { roughness: 0.3 }), 0.6), NB), pUp = new THREE.InstancedMesh(hUp, lit(std(0xfcfaf5, { roughness: 0.2 }), 0.45), NB);
for (const I of [pLo, pUp]) { I.castShadow = I.receiveShadow = true; I.frustumCulled = false; mc.add(I); } B.forEach((b, i) => pLo.setColorAt(i, C(b.c)));
let awake = 2; const V = new THREE.Vector3(), VQ = new THREE.Quaternion(), VM = new THREE.Matrix4(), VS = new THREE.Vector3();
function pile(dt) {
  for (let s = 0; s < 2; s++) {
    const h = Math.min(dt, 0.033) / 2;
    for (const b of B) { b.v.y -= 5 * h; b.v.multiplyScalar(0.985); b.p.addScaledVector(b.v, h); }
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < NB; i++) for (let j = i + 1; j < NB; j++) { const d = V.subVectors(B[j].p, B[i].p), l = d.length(); if (l > BR * 2 || !l) continue; d.multiplyScalar((BR * 2 - l) / l / 2); B[i].p.sub(d); B[j].p.add(d); d.multiplyScalar(6); B[i].v.sub(d); B[j].v.add(d); }
      for (const b of B) { if (b.p.y < bx.y0 + BR) { b.p.y = bx.y0 + BR; if (b.v.y < 0) b.v.y *= -0.2; b.v.x *= 0.96; b.v.z *= 0.96; } for (const [a, lo, hi] of [['x', -bx.x, bx.x], ['z', bx.z0, bx.z1]]) { if (b.p[a] < lo + BR) { b.p[a] = lo + BR; b.v[a] = Math.abs(b.v[a]) * 0.3; } if (b.p[a] > hi - BR) { b.p[a] = hi - BR; b.v[a] = -Math.abs(b.v[a]) * 0.3; } } }
    }
    for (const b of B) { const sp = b.v.length(); if (sp > 0.03) b.q.premultiply(VQ.setFromAxisAngle(V.set(b.v.z, 0.2, -b.v.x).normalize(), Math.min(0.3, sp * h / BR))); }
  }
}
function drawPile() { B.forEach((b, i) => { VM.compose(b.p, b.q, VS.setScalar(BR)); pLo.setMatrixAt(i, VM); pUp.setMatrixAt(i, VM); }); pLo.instanceMatrix.needsUpdate = pUp.instanceMatrix.needsUpdate = true; }
function stir(k = 1) { awake = 1.6; for (const b of B) { const n = Math.max(0, 1 - b.p.y / 0.3); b.v.x += (rnd() - 0.35) * 0.9 * k * n; b.v.y += rnd() * 0.75 * k * n; b.v.z += (rnd() - 0.5) * 0.7 * k * n; } }
for (let i = 0; i < 260; i++) pile(0.02); drawPile();

/* ───────── 뽑힌 캡슐 (열리는 것) ───────── */
const glowT = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#ffffff70'); g.addColorStop(1, '#ffffff00'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
const gLo = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), gUp = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), gRim = new THREE.CylinderGeometry(1.035, 1.035, 0.13, 40, 1, true), gRoll = new THREE.CylinderGeometry(0.3, 0.3, 1.0, 20);
function makeCap() { // 모두 흰색으로 나옴 → 색은 rise()로 저절로 오름
  const [col, upCol] = CAPC.common; // 반지름 1. lo = 색 반쪽 · up = 투명 반쪽(돌리면 열림) · 안에 돌돌 만 종이
  const g = new THREE.Group(), lo = new THREE.Group(), up = new THREE.Group(); g.add(lo, up);
  const m = std(col, { roughness: 0.3, envMapIntensity: 0.6, emissive: col, emissiveIntensity: 0.26, side: THREE.DoubleSide }); m.side = THREE.DoubleSide;
  add(lo, gLo, m); const rim = add(lo, gRim, m, 0, -0.03, 0); rim.material = m;
  const um = std(upCol, { transparent: true, opacity: 0.5, roughness: 0.08, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }); add(up, gUp, um).castShadow = false; add(up, new THREE.TorusGeometry(1.0, 0.03, 8, 48), std(0xffffff, { transparent: true, opacity: 0.6, roughness: 0.2 }), 0, 0.05, 0).rotation.x = Math.PI / 2;
  const roll = add(lo, gRoll, std(0xfbf5e6, { roughness: 0.9 }), 0, 0.12, 0); roll.rotation.z = 1.1;
  const seam = add(g, new THREE.TorusGeometry(1.03, 0.07, 8, 60), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, depthWrite: false }), 0, 0.05, 0, false); seam.rotation.x = Math.PI / 2;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); glow.scale.setScalar(4.4); glow.renderOrder = -1; g.add(glow);
  return Object.assign(g, { P: { lo, up, m, um, roll, seam, glow } });
}
const tint = (c, hex, k) => { c.P.seam.material.color.set(hex); c.P.glow.material.color.set(hex); c.P.seam.material.opacity = k; c.P.glow.material.opacity = k * 0.35; };
const kill = (o) => { if (!o) return; o.parent?.remove(o); o.traverse((q) => { if (q.isMesh && ![gLo, gUp, gRim, gRoll].includes(q.geometry)) q.geometry.dispose(); q.material?.dispose?.(); }); };
const TX = new THREE.TextureLoader(), itemPlane = (it, s) => { const t = TX.load(big(it.id)); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.scale.setScalar(s); m.userData.s = s; m.renderOrder = 5; return m; };

const veil = add(scene, new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: 0x1b1228, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), 0, 0, 1.05, false); veil.visible = false; veil.renderOrder = -2;
function setVeil(v, dur = 0.6) { const a = veil.material.opacity; veil.visible = true; return tw(dur, (k) => { veil.material.opacity = lerp(a, v, k); veil.visible = veil.material.opacity > 0.01; }); }

/* 쟁반 (10회) */
const tray = new THREE.Group(); tray.position.set(0, -0.86, 1.25); tray.visible = false; scene.add(tray);
{ const w = std(0xb98a5a, { roughness: 0.7 }), felt = std(0x4a3a56, { roughness: 1 }); add(tray, rb(2.1, 0.06, 1.0, 0.03), w); add(tray, new THREE.BoxGeometry(1.98, 0.02, 0.88), felt, 0, 0.03, 0); for (const s of [-1, 1]) { add(tray, rb(0.06, 0.13, 1.0, 0.025), w, s * 1.03, 0.04, 0); add(tray, rb(2.1, 0.13, 0.06, 0.025), w, 0, 0.04, s * 0.48); } }
const TR = 0.145, slot = (i) => new THREE.Vector3(-0.8 + (i % 5) * 0.4, -0.86 + 0.04 + TR, 1.25 + (i < 5 ? -0.21 : 0.23));

/* 색종이 */
const CF = 150, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.022, 0.034), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CF), cf = []; conf.frustumCulled = false; conf.visible = false; scene.add(conf);
function confetti(cols) { conf.visible = true; cf.length = 0; for (let i = 0; i < CF; i++) { const a = Math.random() * 6.3, s = 0.5 + Math.random() * 1.3; cf.push({ p: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.05, 1.45), v: new THREE.Vector3(Math.cos(a) * s * 0.8, 0.8 + Math.random() * 1.5, Math.sin(a) * s * 0.35), r: Math.random() * 6, w: 4 + Math.random() * 8 }); conf.setColorAt(i, C(cols[i % cols.length])); } conf.instanceColor.needsUpdate = true; }

/* ───────── 움직임 도구 ───────── */
let gen = 0; const tws = new Set();
const tw = (dur, fn, ease = E.io) => new Promise((res) => tws.add({ t: 0, dur, fn, ease, res, gen }));
const wait = (s) => tw(s, () => {});
let camP = new THREE.Vector3(0, 0.2, 6.6), camL = new THREE.Vector3(0, 0.1, 0), shake = 0;
const view = { wide: [[0, 0.22, 6.5], [0, 0.12, 0]], near: [[0, 0.06, 2.75], [0, 0.0, 0]], dial: [[0.0, -0.02, 2.05], [0, -0.13, 0]], out: [[0.0, -0.12, 1.55], [0, -0.38, 0]], open: [[0, 0.06, 2.75], [0, 0.02, 0]], tray: [[0, 0.86, 3.35], [0, -0.72, 1.12]] };
const far = () => Math.max(1, 1.25 / cam.aspect); // 세로 화면이면 뒤로
function go(name, dur = 0.9) { const [p, l] = view[name], a = camP.clone(), b = camL.clone(), P = new THREE.Vector3(...p), L = new THREE.Vector3(...l); P.sub(L).multiplyScalar(far()).add(L); return tw(dur, (k) => { camP.lerpVectors(a, P, k); camL.lerpVectors(b, L, k); }); }
const hint = (t) => { $('hint').textContent = t || ' '; $('hint').classList.toggle('off', !t); };
const res = (it) => { const e = $('res'); if (!it) { e.className = 'res'; return; } e.innerHTML = `<small style="color:#${it.grade === 'common' ? 'efe0c2' : GC[it.grade].toString(16)}">${GRADES[it.grade].name} · ${CATS[it.cat].name}</small><b>${it.name}</b><span>옷장에 넣었어요</span>`; e.className = 'res'; void e.offsetWidth; e.className = 'res on'; };
const btns = (list) => { $('btns').className = `btns${list ? ' on' : ''}`; $('btns').innerHTML = (list || []).map(([k, t, m]) => `<button data-k="${k}"${m ? ' class="main"' : ''}>${t}</button>`).join(''); };

/* ───────── 뽑기 한 판 ───────── */
let mode = 'idle', want = Q.get('g') || 'random', next = null, turned = 0, turnMax = Math.PI * 2, coins = 4820, props = [], caps10 = [];
const roll = (g) => { const r = Math.random(); const gr = g !== 'random' ? g : r < 0.68 ? 'common' : r < 0.93 ? 'rare' : r < 0.98 ? 'legend' : 'myth'; if (Q.get('item')) return ITEMS.find((i) => i.id === Q.get('item')); const L = ITEMS.filter((i) => i.grade === gr && (i.pool === 'char' || gr === 'myth') && forSale(i) && big(i.id)); return L[Math.floor(Math.random() * L.length)]; };
const waitTap = (m) => { mode = m; return new Promise((r) => { next = r; if (AUTO) setTimeout(() => { if (next === r) act(); }, 450); }); };
function act() { const n = next; if (n) { next = null; n(); } }

async function lightsOut() { S.stuck(); for (const [k, d] of [[0.55, 0.05], [0.8, 0.06], [0.2, 0.08], [0.35, 0.05], [0, 0.25]]) { const a = shopK; await tw(d, (q) => setLamp(lerp(a, k, q))); } }
let lampOn = null; // 전설 물결 { t, hex }
function setLamp(k) { setShop(k); lampM.color.setScalar(lerp(0.03, 1, k)); }
function lampWave(hex) { lampOn = { t: 0, col: C(hex) }; lampM.color.setScalar(1); }
function lampReset() { lampOn = null; spots.forEach((_, i) => lamps.setColorAt(i, C(0xfff6df))); lamps.instanceColor.needsUpdate = true; }

async function play(n) {
  const my = ++gen; tws.clear(); next = null; const dead = () => gen !== my;
  props.forEach(kill); props = []; caps10 = []; tray.visible = false; conf.visible = false; res(null); btns(null); lampReset(); setLamp(1); veil.visible = false; veil.material.opacity = 0; mode = 'busy'; hint('');
  const items = Array.from({ length: n }, () => roll(n === 1 ? want : 'random')); if (n > 1 && want !== 'random') items[3] = roll(want); else if (n > 1) items[6] = roll('rare');
  coins -= n === 1 ? 100 : 900; $('coin').textContent = coins.toLocaleString();
  await go('near', camP.z > 5 ? 1.5 : 0.6); if (dead()) return;
  // 동전
  coin.visible = true; coin.rotation.set(0, 0, 0); S.coin();
  await tw(0.34, (k) => { coin.position.set(lerp(-0.62, -0.31, k), lerp(-0.42, -0.12, k) + Math.sin(k * 3.14) * 0.08, lerp(0.7, 0.12, k)); coin.rotation.y = k * Math.PI * 1.5; }, E.out); if (dead()) return;
  await tw(0.16, (k) => { coin.position.z = lerp(0.12, -0.02, k); }, E.in); coin.visible = false; if (dead()) return;
  // 손잡이: 끌어서 한 바퀴 (누르기만 하면 반 바퀴씩)
  turned = 0; arrow.visible = true; go('dial', 0.6);
  hint(n === 1 ? '손잡이를 잡고 오른쪽으로 돌려요' : '손잡이를 돌리면 열 개가 쏟아져요');
  await waitTap('turn'); if (dead()) return; mode = 'busy'; arrow.visible = false; hint('');
  if (n === 1) await one(items[0], dead); else await ten(items, dead);
}
let dialA = 0, lastTick = 0;
function turnBy(d) { // 한쪽으로만 도는 톱니 (등급과 상관없이 늘 똑같이 — 미리 들키지 않게)
  if (mode !== 'turn' || d <= 0) return;
  const was = turned; turned = Math.min(turnMax, turned + d); dialA -= turned - was;
  const n = Math.floor(turned / (Math.PI / 6)); if (n !== lastTick) { lastTick = n; S.tick(); if (n % 2) { S.rattle(); stir(0.8); } }
  if (turned >= turnMax) { lastTick = 0; act(); }
}
const autoTurn = (a) => { let was = 0; return tw(0.42, (k) => { turnBy((k - was) * a); was = k; }, E.io); };

// 구멍 안에서 툭 떨어져 앞으로 굴러 나옴
async function drop(c, r, sp = 1) {
  c.scale.setScalar(r); c.position.set(0, -0.3, -0.2); c.visible = true; const y0 = -0.528 + r; let hit = false;
  await tw(0.3 * sp, (k) => c.position.set(0, lerp(-0.3, y0, k * k), -0.2), E.lin); S.knock(1);
  await tw(0.42 * sp, (k) => { c.position.set(0, y0 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.035 * (1 - k), lerp(-0.2, -0.03, k)); c.rotation.x = k * 2.6; flap.rotation.x = -Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.45; if (k > 0.5 && !hit) { hit = true; S.knock(0.5); } }, E.out);
}
async function one(it, dead) {
  const hi = high(it.grade), c = makeCap(); c.visible = false; scene.add(c); props.push(c); // 떨어지기 전엔 숨김: 안 그러면 원래 크기(화면 가득)로 잠깐 보임
  go('out', 0.5); await wait(0.12); await drop(c, 0.066); if (dead()) return;
  hint('캡슐을 집어요'); await waitTap('pick'); if (dead()) return; mode = 'busy'; hint(''); A.playUI('click');
  go('open', 0.75); setVeil(0.4);
  const a = c.position.clone(), sx = c.rotation.x; // 손에 든 것처럼 눈앞으로
  await tw(0.75, (k) => { flap.rotation.x = -Math.sin(Math.min(1, k * 2.4) * Math.PI) * 0.9; c.position.set(0, lerp(a.y, 0.03, k), lerp(a.z, 1.5, Math.min(1, k * 1.05))); c.position.y += Math.sin(k * 3.14) * 0.04; c.scale.setScalar(lerp(0.066, 0.17, k)); c.rotation.set(lerp(sx, 0.28, k), k * 0.6, lerp(0, -0.14, k)); }); if (dead()) return;
  await reveal(c, it.grade, dead); if (dead()) return;
  await openCap(c, it, dead); if (dead()) return;
  res(it); mode = 'done'; await wait(hi ? 1.6 : 0.5); if (dead()) return; hint(''); btns([['1', '한 번 더', 1], ['10', '열 번 뽑기']]);
}
// 캡슐 색 오르기 (12/25 사용자 확정 '가만히 두면 색이 변하게'): 흰 → 보라 → 금 → 진홍, 등급만큼만
const colA = new THREE.Color();
function tremble(c, dur, amp) { const z = c.rotation.z; S.rattle(); return tw(dur, (k) => { c.rotation.z = z + Math.sin(k * dur * 62) * amp * Math.sin(k * Math.PI); }, E.lin); }
function rise(c, grade, soft = false) { // 한 단계: 틈에서 빛이 터지며 색이 바뀜
  const { m, um } = c.P, [lo, up] = CAPC[grade].map(C), m0 = m.color.clone(), u0 = um.color.clone(), s0 = c.scale.x, hot = high(grade), mt = m.metalness;
  if (!soft) A.playGacha(hot ? 'upLegend' : 'upRare'); else A.playGacha(hot ? 'upLegend' : 'ting');
  if (hot) shake = soft ? 0.015 : 0.03;
  return tw(hot ? 0.5 : 0.38, (k) => {
    const q = E.out(Math.min(1, k * 1.8)); m.color.copy(colA.lerpColors(m0, lo, q)); m.emissive.copy(m.color); m.metalness = lerp(mt, hot ? 0.3 : 0, q); um.color.lerpColors(u0, up, q);
    tint(c, GC[grade], k < 0.25 ? k * 4 : lerp(1, 0.22, (k - 0.25) / 0.75)); c.P.glow.material.opacity *= 2.2; c.scale.setScalar(s0 * (1 + Math.sin(k * Math.PI) * (hot ? 0.13 : 0.08)));
  }, E.lin);
}
async function reveal(c, g, dead) { // 1회: 눈앞에 든 채로. 처음 떨림은 모든 등급이 똑같음
  await wait(0.15); await tremble(c, 0.5, 0.06); if (dead() || g === 'common') return;
  await rise(c, 'rare'); if (dead() || g === 'rare') return;
  await wait(0.3); await Promise.all([tremble(c, 0.5, 0.1), lightsOut()]); if (dead()) return; await rise(c, 'legend'); if (dead() || g === 'legend') return;
  await wait(0.35); await tremble(c, 0.4, 0.14); if (!dead()) await rise(c, 'myth');
}
async function revealTen(dead) { // 10회: 다 같이 떨림 → 고급부터 하나씩 보라 → 전설·신화는 마지막에 크게
  const of = (f) => caps10.filter((q) => f(q.it.grade)), hot = of(high), all = (L, f) => Promise.all(L.map((q) => f(q.c)));
  await wait(0.2); await all(caps10, (c) => tremble(c, 0.45, 0.06)); if (dead()) return;
  await Promise.all(of((g) => g === 'rare').map(async (q, i) => { await wait(i * 0.18); if (!dead()) await rise(q.c, 'rare', true); })); if (dead() || !hot.length) return;
  await wait(0.35); await all(hot, (c) => rise(c, 'rare', true)); await wait(0.2); await Promise.all([all(hot, (c) => tremble(c, 0.5, 0.1)), lightsOut()]); if (dead()) return; await all(hot, (c) => rise(c, 'legend', true));
  const my = hot.filter((q) => q.it.grade === 'myth'); if (my.length && !dead()) { await wait(0.3); await all(my, (c) => tremble(c, 0.4, 0.14)); if (!dead()) await all(my, (c) => rise(c, 'myth', true)); }
  await wait(0.3); if (!dead()) { const a = shopK; await tw(0.5, (k) => setLamp(lerp(a, 1, k))); }
}
// 톡톡톡: ① 틈에서 빛 ② 비틀림(등급 색) ③ 뿅
async function openCap(c, it, dead) {
  const g = it.grade, P = c.P, steps = [[GC[g], 0.35], [GC[g], 0.75], [GC[g], 1]], base = c.rotation.clone(), pos = c.position.clone(), s0 = c.scale.x;
  for (let i = 0; i < 3; i++) {
    hint(['캡슐을 톡톡톡 두드려 열어요', '한 번 더', high(g) ? '열려요' : '마지막'][i]);
    await waitTap('open'); if (dead()) return; mode = 'busy';
    [S.crack, S.twist, S.twist][i](); if (i === 2 && high(g)) A.playGacha('riser');
    const k0 = P.seam.material.opacity, amp = 0.05 + i * 0.04;
    await tw(i === 2 ? (high(g) ? 0.75 : 0.22) : 0.3, (k) => {
      tint(c, steps[i][0], lerp(k0, steps[i][1], k)); P.up.rotation.y = -(i + k) * 0.75; P.up.position.y = 0.05 * (i + k);
      const w = Math.sin(k * 26) * (1 - k * (i === 2 ? 0 : 1)) * amp; c.rotation.z = base.z + w; c.scale.setScalar(s0 * (1 - Math.sin(k * 3.14) * 0.05)); if (i === 2) c.position.set(pos.x + w * 0.06, pos.y, pos.z);
    }, E.lin);
  }
  hint(''); S.pop(); A.playGacha(high(g) ? 'shine' : 'pop');
  const m = itemPlane(it, 0.44); m.position.copy(pos); scene.add(m); props.push(m); P.roll.visible = false;
  if (high(g)) { shake = 0.03; lampWave(GC[g]); tw(1.2, (k) => setShop(lerp(0, 0.6, k))); setVeil(0.5, 1); A.playGacha('choir'); setTimeout(() => { if (!dead()) { confetti(g === 'myth' ? [0xe2425a, 0xffb3a8, 0xfff0d8, 0xb8243c] : [0xffc24a, 0xfff0d0, 0xe8866a, 0x8fb8d8]); A.playCrowd('roar', 0.5, null, 8); } }, 380); }
  const halo = high(g) && new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: GC[g], transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); if (halo) { halo.position.set(0, pos.y + 0.115, pos.z - 0.1); halo.renderOrder = 1; scene.add(halo); props.push(halo); m.userData.halo = halo; props.splice(props.indexOf(m), 1); props.push(m); }
  await tw(0.62, (k) => {
    if (halo) { halo.material.opacity = 0.5 * E.out(k); halo.scale.setScalar(0.5 + 0.75 * E.out(k)); }
    const o = E.out(k), b = E.back(k);
    P.up.position.set(o * 1.9, 0.15 + o * 2.0 - k * k * 0.9, -o * 0.6); P.up.rotation.set(k * 2.2, -2.2, -k * 2.6); P.um.opacity = 0.5 * (1 - k * k);
    P.lo.position.set(0, -k * k * 3.4, 0); P.lo.rotation.z = -o * 0.3; tint(c, GC[g], 1 - k);
    m.position.set(0, pos.y + b * 0.115, pos.z + 0.02); m.scale.setScalar(0.4 * (0.25 + 0.75 * b)); m.userData.s = 0.4;
  }, E.lin);
  P.up.visible = false; P.lo.visible = false; m.userData.bob = pos.y + 0.115;
}
async function ten(items, dead) {
  tray.visible = true; go('out', 0.4); await wait(0.25); if (dead()) return; const jobs = [];
  items.forEach((it, i) => {
    const c = makeCap(); c.visible = false; scene.add(c); props.push(c); caps10.push({ c, it, i, open: false });
    jobs.push((async () => { await wait(i * 0.17); if (dead()) return; stir(0.5); S.tick(0.8); await drop(c, 0.066, 0.55); if (dead()) return;
      const a = c.position.clone(), b = slot(i); let h = false; await tw(0.6, (k) => { const f = k < 0.72 ? k / 0.72 : 1, y = k < 0.72 ? lerp(a.y, b.y, f * f) + Math.sin(f * 3.14) * 0.2 : b.y + Math.sin((k - 0.72) / 0.28 * 3.14) * 0.05; if (f === 1 && !h) { h = true; S.knock(0.6); } c.position.set(lerp(a.x, b.x, E.out(k)), y, lerp(a.z, b.z, E.out(k))); c.scale.setScalar(lerp(0.066, TR, k)); c.rotation.set(2.6 + k * 4 - (k > 0.9 ? 0 : 0), i, lerp(0, 0.3, k)); }, E.lin);
      const r0 = c.rotation.clone(); await tw(0.2, (k) => c.rotation.set(lerp(r0.x, 6.283 + 0.35, k), lerp(i, 0.3, k), lerp(0.3, (i % 3 - 1) * 0.18, k))); })());
  });
  setTimeout(() => { if (!dead()) go('tray', 1.1); }, 750);
  await Promise.all(jobs); if (dead()) return; await revealTen(dead); if (dead()) return;
  tenReady();
}
function tenReady() { const left = caps10.filter((q) => !q.open); if (!left.length) { mode = 'done'; hint(''); btns([['10', '열 번 더', 1], ['1', '한 번 뽑기']]); return; } mode = 'tray'; hint(left.every((q) => high(q.it.grade)) ? '빛나는 캡슐이 남았어요. 눌러서 열어요' : '캡슐을 눌러 열어요'); btns(left.some((q) => !high(q.it.grade)) ? [['all', '모두 열기']] : null); $('hint').style.bottom = left.some((q) => !high(q.it.grade)) ? '130px' : ''; if (AUTO) setTimeout(() => (left.some((q) => !high(q.it.grade)) ? openAll() : openTray(left[0])), 900); }
async function popSmall(q) {
  q.open = true; const { c, it } = q, P = c.P, p = c.position.clone(), my = gen; S.crack(); tint(c, GC[it.grade], 1);
  await tw(0.14, (k) => { P.up.rotation.y = -k * 1.2; }); if (gen !== my) return; S.pop(); if (it.grade === 'rare') A.playGacha('upRare');
  const m = itemPlane(it, 0.33); m.position.copy(p); scene.add(m); props.push(m); q.m = m; P.roll.visible = false;
  await tw(0.45, (k) => { const o = E.out(k); P.up.position.set(o * 1.2, o * 1.6, -o); P.up.rotation.z = -k * 2; P.um.opacity = 0.5 * (1 - k); tint(c, GC[it.grade], 1 - k); m.position.set(p.x, p.y + E.back(k) * 0.17, p.z + 0.03); m.scale.setScalar(0.33 * (0.2 + 0.8 * E.back(k))); }, E.lin); P.up.visible = false; m.userData.bob = p.y + 0.17;
}
async function openTray(q) {
  if (mode !== 'tray' || q.open) return; if (!high(q.it.grade)) { popSmall(q).then(() => { if (mode === 'tray') tenReady(); }); return; }
  mode = 'busy'; hint(''); btns(null); const my = gen, dead = () => gen !== my, { c, it } = q; q.open = true; const home = c.position.clone(), r = c.rotation.clone(); await lightsOut(); if (dead()) return; go('open', 0.8); setVeil(0.35);
  caps10.forEach((o) => { if (o !== q) { o.c.visible = false; if (o.m) o.m.visible = false; } });
  await tw(0.8, (k) => { c.position.set(lerp(home.x, 0, k), lerp(home.y, 0.03, k) + Math.sin(k * 3.14) * 0.1, lerp(home.z, 1.5, k)); c.scale.setScalar(lerp(TR, 0.17, k)); c.rotation.set(lerp(r.x, 6.283 + 0.28, k), lerp(r.y, 0.6, k), lerp(r.z, -0.14, k)); }); if (dead()) return;
  tray.visible = false; await openCap(c, it, dead); if (dead()) return; res(it); await wait(1.4); if (dead()) return; hint('화면을 눌러 계속'); await waitTap('open'); if (dead()) return; mode = 'busy'; hint(''); res(null); conf.visible = false;
  tray.visible = true; const m = props.at(-1); q.m = m; m.userData.bob = home.y + 0.17; m.position.set(home.x, home.y + 0.17, home.z + 0.03); m.userData.s = 0.33; m.scale.setScalar(0.33); c.position.copy(home); c.scale.setScalar(TR); c.rotation.copy(r); if (m.userData.halo) m.userData.halo.visible = false; c.P.lo.position.set(0, 0, 0); c.P.lo.rotation.z = 0; c.P.lo.visible = true;
  caps10.forEach((o) => { o.c.visible = true; if (o.m) o.m.visible = true; }); const a = shopK; lampReset(); tw(0.6, (k) => setLamp(lerp(a, 1, k))); setVeil(0, 0.4); await go('tray', 0.7); if (!dead()) tenReady();
}
async function openAll() { if (mode !== 'tray') return; mode = 'busy'; btns(null); hint(''); const my = gen; await Promise.all(caps10.filter((q) => !q.open && !high(q.it.grade)).map(async (q, i) => { await wait(i * 0.13); if (gen === my) await popSmall(q); })); if (gen === my) tenReady(); }

/* ───────── 입력 ───────── */
const ray = new THREE.Raycaster(), P2 = new THREE.Vector2(); let drag = null;
const scr = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
const dialPos = new THREE.Vector3(0, -0.17, 0.08);
$('cv').addEventListener('pointerdown', (e) => {
  snd();
  if (mode === 'turn') { const [x, y] = scr(dialPos); drag = { x, y, a: Math.atan2(e.clientY - y, e.clientX - x), sum: 0, id: e.pointerId }; $('cv').setPointerCapture(e.pointerId); return; }
  if (mode === 'tray') { P2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(P2, cam); let best = null, bd = 0.2; for (const q of caps10) if (!q.open) { const d = ray.ray.distanceToPoint(q.c.position); if (d < bd) { bd = d; best = q; } } if (best) openTray(best); return; }
  act();
});
$('cv').addEventListener('pointermove', (e) => {
  if (!drag || mode !== 'turn') return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) < 14) return;
  const a = Math.atan2(dy, dx), d = Math.atan2(Math.sin(a - drag.a), Math.cos(a - drag.a)); drag.a = a; drag.sum += Math.abs(d); if (Math.abs(d) < 1.2) turnBy(d);
});
const up = () => { if (drag && mode === 'turn' && drag.sum < 0.12) autoTurn(Math.PI * 1.02); drag = null; };
$('cv').addEventListener('pointerup', up); $('cv').addEventListener('pointercancel', up);
addEventListener('keydown', (e) => { if (e.code !== 'Space' || e.repeat) return; e.preventDefault(); snd(); if (mode === 'turn') autoTurn(Math.PI * 1.02); else if (mode === 'done') $('btns').querySelector('.main')?.click(); else if (mode === 'tray') openAll(); else act(); });
$('btns').addEventListener('click', (e) => { const k = e.target.closest('button')?.dataset.k; if (!k) return; snd(); if (k === 'all') openAll(); else { A.playUI('click'); $('hint').style.bottom = ''; play(+k); } });
const LAB = [['random', '실제 확률'], ['common', '일반'], ['rare', '고급'], ['legend', '전설'], ['myth', '신화']];
const lab = () => { $('lab').innerHTML = LAB.map(([k, t]) => `<button data-g="${k}" class="${want === k ? 'on' : ''}">${t}</button>`).join(''); }; lab();
$('lab').addEventListener('click', (e) => { const g = e.target.dataset.g; if (!g) return; snd(); want = g; lab(); play(1); });

/* ───────── 매 프레임 ───────── */
function size() { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
let last = performance.now(); const cM = new THREE.Matrix4(), cE = new THREE.Euler(), cQ = new THREE.Quaternion(), one3 = new THREE.Vector3(1, 1, 1), tmpC = new THREE.Color(), warm = C(0xfff6df);
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000) * SPEED, t = now / 1000; last = now;
  for (const w of [...tws]) { if (w.gen !== gen) { tws.delete(w); continue; } w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.ease(k)); if (k === 1) { tws.delete(w); w.res(); } }
  if (AUTO && mode === 'turn') turnBy(dt * 7);
  dial.rotation.z = dialA; if (arrow.visible) { arrow.rotation.z = -t * 0.9; arrow.material.opacity = 0.65 + Math.sin(t * 4) * 0.25; }
  if (awake > 0) { awake -= dt; pile(dt); drawPile(); }
  if (lampOn) { lampOn.t += dt * 3.2; for (let i = 0; i < spots.length; i++) { const k = clamp(lampOn.t - dist[i], 0, 1), w = 0.72 + 0.28 * Math.sin(t * 5 - dist[i] * 2); lamps.setColorAt(i, tmpC.copy(lampOn.col).multiplyScalar(k * w + 0.03)); } lamps.instanceColor.needsUpdate = true; }
  for (const o of props) if (o.userData.bob != null) { o.position.y = o.userData.bob + Math.sin(t * 2.1 + o.position.x * 3) * 0.008; o.lookAt(cam.position); }
  if (conf.visible) { for (let i = 0; i < cf.length; i++) { const c = cf[i]; c.v.y -= 1.5 * dt; c.v.multiplyScalar(1 - 1.1 * dt); c.p.addScaledVector(c.v, dt); c.r += c.w * dt; conf.setMatrixAt(i, cM.compose(c.p, cQ.setFromEuler(cE.set(c.r, c.r * 0.7, i)), one3)); } conf.instanceMatrix.needsUpdate = true; }
  shake = Math.max(0, shake - dt * 0.06); cam.position.copy(camP); cam.position.x += Math.sin(t * 0.5) * 0.02 + (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; cam.lookAt(camL);
  renderer.render(scene, cam);
}
window.__gm = { play, caps: () => props.filter((c) => c.P && c.visible).map((c) => [c.scale.x, c.position.z, c.P.m.color.getHexString()]), lamp: () => shopK, grades: () => caps10.map((q) => [q.it.grade, q.c.P.m.color.getHexString()]), state: () => mode, info: () => renderer.info.render, setWant: (g) => { want = g; }, dial: () => scr(dialPos), left: () => { const q = caps10.find((o) => !o.open); return q && scr(q.c.position); } }; // 점검용
drawPosters().then(() => { drawSign(); drawPrice(); drawMain(); requestAnimationFrame(frame); play(+(Q.get('n') || 1)); });
