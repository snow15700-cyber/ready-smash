// 뽑기방 3D 장면: 일본 가챠샵 (docs/dev/gacha-shop.md). 가게·기계·캡슐·쟁반·불빛만 만들고, 진행은 gachaShop.js가 함
//  가볍게: 이웃 기계 32대는 같은 모양을 한 번에 그림(InstancedMesh), 그림자는 가운데 기계 둘레만, 흐림 효과 없음
//  low = 느린 PC(화면 품질 3~4단계): 그림자·계단 없애기 끔
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { forSale, isHigh, ITEM, ITEMS, makePaddle, swatch } from './items.js';
import { canvasTex, seeded } from './util.js';

export const lerp = (a, b, k) => a + (b - a) * k;
export const GC = { common: 0xfff4dc, rare: 0xb58cff, legend: 0xffc24a, myth: 0xff4a5e }; // 등급 빛 색
// 캡슐 색 = 등급 (12/25 사용자): 흰색 일반 · 보라 고급 · 금 전설 · 진홍 신화. 가게에 보이는 캡슐도 이 네 색만, 섞인 비율 = 실제 확률
export const CAPC = { common: [0xf3ecdd, 0xf6f8f8], rare: [0x7d4fd0, 0xcdb4ff], legend: [0xe2a02c, 0xffdf94], myth: [0xc2142f, 0xff9aa2] }; // [아래 반쪽, 비치는 뚜껑]
const mixCap = (i) => CAPC[i % 36 === 17 ? 'myth' : i % 18 === 5 ? 'legend' : i % 4 === 2 ? 'rare' : 'common'][0];
// 가운데 기계: 뽑기 통마다 이름·판 색·안내 종이 그림 (진홍 캡슐과 헷갈리지 않게 빨간 판은 안 씀)
const POOL = {
  char: { name: '캐릭터', panel: 0x1f6f6a, ids: ['body_bear', 'head_crown', 'emote_siu', 'body_duck'] },
  arena: { name: '탁구', panel: 0x2c5488, ids: ['paddle_guitar', 'ball_dragon', 'table_turtle', 'paddle_pan'] },
  xmas: { name: '크리스마스', panel: 0x2f6b3c, ids: ['body_xmas_tree', 'head_xmas_crown', 'ball_xmas_snow', 'table_xmas_sled'] },
};
// 아이템 그림: 전설·신화는 미리 찍어 둔 큰 그림(src/thumbs/big), 나머지는 목록 그림
const BIG = import.meta.glob('./thumbs/big/*.webp', { eager: true, query: '?no-inline', import: 'default' });
export const smallSrc = (it) => { try { return (swatch(it).match(/src="([^"]+)"/) || [])[1] || ''; } catch { return ''; } };
const bigSrc = (it) => (it && BIG[`./thumbs/big/${it.id}.webp`]) || smallSrc(it);
export const load = (u) => new Promise((r) => { if (!u) { r(null); return; } const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });

export function makeShop(canvas, low = false) {
  const api = { shopK: 1, awake: 2 }; // 진행 쪽과 같이 쓰는 값: 불 밝기 · 캡슐 더미가 움직이는 남은 시간
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1626);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.05, 40);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, envMapIntensity: 0.35, ...o });
  const add = (p, geo, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; p.add(o); return o; };
  const rb = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);
  const M = { white: std(0xf1eee6), panel: std(0x1f6f6a, { roughness: 0.42 }), dark: std(0x2a2530, { roughness: 0.8 }), metal: std(0xcfd2d6, { metalness: 0.75, roughness: 0.32, envMapIntensity: 0.9 }), grip: std(0xf7f4ec, { roughness: 0.4 }), inner: std(0x8d8494, { roughness: 0.9 }) };
  const hemi = new THREE.HemisphereLight(0xffeed8, 0x6f5c66, 0.62), sun = new THREE.DirectionalLight(0xfff3df, 1.7), spot = new THREE.SpotLight(0xffdca0, 0, 9, 0.27, 0.75, 1.2);
  sun.position.set(1.7, 3.6, 3.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.01;
  Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.5, bottom: -1.5, near: 0.5, far: 9 });
  spot.position.set(0, 2.1, 3.4); spot.target.position.set(0, -0.1, 0.4); scene.add(hemi, sun, sun.target, spot, spot.target);
  // 기계 등 (1 켜짐 ~ 0 꺼짐). 천장 불은 늘 꺼져 있음 (12/25 사용자 '상시 어둡게')
  const key = new THREE.PointLight(0xffe6c4, 1.1, 4.2, 1.6); key.position.set(0.7, 1.15, 3.0); scene.add(key); // 손에 든 캡슐·쟁반을 비추는 빛
  const UG = { value: 0.5 }, lit = (m, k = 1) => { m.onBeforeCompile = (q) => { q.uniforms.uG = UG; q.fragmentShader = `uniform float uG;\n${q.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uG * ${k.toFixed(2)};`)}`; }; m.customProgramCacheKey = () => `lit${k}`; return m; }; // 기계 창 안에서 새는 불
  function setShop(k) { api.shopK = k; hemi.intensity = lerp(0.03, 0.075, k); sun.intensity = lerp(0.01, 0.07, k); spot.intensity = lerp(6, 4.5, k); scene.environmentIntensity = lerp(0.05, 0.085, k); UG.value = lerp(0.008, 0.5, k); signM.color.setScalar(lerp(0.05, 0.62, k)); }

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
  inst(rb(0.25, 0.06, 0.055, 0.02), M.grip, [at(0, -0.17, 0.07)]);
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
  const fonts = () => Promise.all([document.fonts.load('60px Jua', POST.map((q) => q[0]).join('') + '캐릭터탁구크리스마스 모두종캡슐뽑기방한번에100코인무엇이나올까요0123456789'), document.fonts.ready]).catch(() => {});
  async function drawPosters() {
    await fonts();
    const g = postCv.getContext('2d'), jobs = [];
    for (let i = 0; i < 16; i++) {
      const [nm, cat] = POST[i % 8], X = (i >> 3) * PW, Y = (i % 8) * PH, all = ITEMS.filter((t) => t.cat === cat && forSale(t)), n = all.length;
      g.fillStyle = PCOL[(i * 3 + (i >> 3)) % 8]; g.fillRect(X, Y, PW, PH); g.fillStyle = '#ffffff70'; g.beginPath(); g.ellipse(X + 330, Y + PH * 0.6, 200, 74, 0, 0, 7); g.fill();
      g.fillStyle = '#3a2c3f'; g.textBaseline = 'middle'; g.font = '56px Jua'; let s = 56; while (g.measureText(nm).width > 150) g.font = `${--s}px Jua`;
      g.fillText(nm, X + 16, Y + 58); g.font = '27px Jua'; g.fillStyle = '#8a4a3a'; g.fillText(`모두 ${n}종`, X + 18, Y + 110);
      for (let k = 0; k < 3; k++) { const t = all[(k * 7 + (i >> 3) * 5 + i) % n]; if (t) jobs.push(load(smallSrc(t)).then((im) => im && g.drawImage(im, X + 158 + k * 108, Y + 4 + (k % 2) * 10, 140, 140))); }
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
  async function setPool(pool) { // 가운데 기계 = 고른 뽑기 통: 이름·그림·판 색
    const p = POOL[pool] || POOL.char, n = ITEMS.filter((t) => t.pool === pool && forSale(t)).length, c = mainT.image.getContext('2d');
    M.panel.color.set(p.panel);
    const [ims] = await Promise.all([Promise.all(p.ids.map((i) => load(bigSrc(ITEM[i])))), fonts()]);
    c.fillStyle = '#f3d98f'; c.fillRect(0, 0, 1024, 286); c.fillStyle = '#fbefcc'; c.beginPath(); c.ellipse(700, 190, 380, 130, 0, 0, 7); c.fill();
    c.textBaseline = 'middle'; c.fillStyle = '#b3322b'; c.font = `${p.name.length > 3 ? 62 : 104}px Jua`; c.fillText(p.name, 34, 76); c.font = '104px Jua'; c.fillText('뽑기', 34, 176); c.fillStyle = '#5d4c56'; c.font = '40px Jua'; c.fillText(`모두 ${n}종`, 36, 248);
    ims.forEach((im, i) => im && c.drawImage(im, 316 + i * 168, 14 + (i % 2) * 14, 250, 250)); mainT.needsUpdate = true;
  }
  const mc = new THREE.Group(); scene.add(mc);
  add(mc, rb(1.0, 0.07, 0.8), M.white, 0, 0.545, -0.4); add(mc, rb(1.0, 0.05, 0.8), M.white, 0, -0.555, -0.4);
  for (const s of [-1, 1]) add(mc, rb(0.07, 1.16, 0.8), M.white, s * 0.465, 0, -0.4);
  add(mc, new THREE.BoxGeometry(0.88, 0.52, 0.02), M.inner, 0, 0.26, -0.5); add(mc, new THREE.BoxGeometry(0.88, 0.02, 0.5), M.inner, 0, 0.005, -0.25);
  add(mc, new THREE.PlaneGeometry(0.84, 0.02), new THREE.MeshBasicMaterial({ color: 0xfff6df }), 0, 0.505, -0.006, false);
  add(mc, rb(0.88, 0.345, 0.06), M.panel, 0, -0.172, -0.01); // 색 판: 손잡이 자리 / 아래 가운데는 나오는 곳(구멍)
  for (const s of [-1, 1]) add(mc, rb(0.265, 0.21, 0.06), M.panel, s * 0.3075, -0.43, -0.01);
  add(mc, new THREE.BoxGeometry(0.36, 0.2, 0.02), M.dark, 0, -0.44, -0.3); add(mc, new THREE.BoxGeometry(0.36, 0.012, 0.36), M.inner, 0, -0.534, -0.14);
  add(mc, rb(0.4, 0.03, 0.1, 0.012), M.white, 0, -0.545, 0.035); // 받침 턱
  const flap = new THREE.Group(); flap.position.set(0, -0.345, 0.012); mc.add(flap);
  const flapM = std(0xe8f2f4, { transparent: true, opacity: 0.32, roughness: 0.12, envMapIntensity: 1 }); add(flap, new THREE.BoxGeometry(0.33, 0.12, 0.008), flapM, 0, -0.06, 0).castShadow = false;
  add(mc, new THREE.PlaneGeometry(0.86, 0.24), lit(std(0xffffff, { map: mainT, roughness: 0.85 })), 0, 0.375, -0.035);
  add(mc, new THREE.PlaneGeometry(0.87, 0.5), std(0xffffff, { transparent: true, opacity: 0.07, roughness: 0.05, envMapIntensity: 1.6 }), 0, 0.255, -0.004);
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
  const V = new THREE.Vector3(), VQ = new THREE.Quaternion(), VM = new THREE.Matrix4(), VS = new THREE.Vector3();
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
  function stir(k = 1) { api.awake = 1.6; for (const b of B) { const n = Math.max(0, 1 - b.p.y / 0.3); b.v.x += (rnd() - 0.35) * 0.9 * k * n; b.v.y += rnd() * 0.75 * k * n; b.v.z += (rnd() - 0.5) * 0.7 * k * n; } }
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
  const kill = (o) => { if (!o) return; o.parent?.remove(o); if (o.userData.keep) return; o.traverse((q) => { if (q.isMesh && ![gLo, gUp, gRim, gRoll].includes(q.geometry)) q.geometry.dispose(); q.material?.map !== glowT && q.material?.map?.dispose(); q.material?.dispose?.(); }); };
  const TX = new THREE.TextureLoader();
  function itemPic(it) { // 뽑은 아이템 그림 (크기 1). 경기장 사진은 가로로 넓게, 그림이 없으면 번호
    const g = new THREE.Group(), wide = it.cat === 'bg', src = bigSrc(it), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 5; g.add(m);
    const t = src ? TX.load(src, (q) => { const a = q.image.width / q.image.height, k = wide ? 1.3 : 1; m.scale.set(a >= 1 ? k : a * k, a >= 1 ? k / a : k, 1); }) : canvasTex(128, 128, (c) => { c.fillStyle = '#efe0c2'; c.font = '64px Jua'; c.textAlign = 'center'; c.fillText(String(it.no || '?'), 64, 86); });
    t.colorSpace = THREE.SRGBColorSpace; m.material.map = t; return g;
  }
  function itemPaddle(it) { // 전설 탁구채는 3D로 (크기 1, 가운데 맞춤 — 효과 그림은 빼고 실제 부품만)
    const g = new THREE.Group(), m = makePaddle(it), box = new THREE.Box3(), bb = new THREE.Box3(); m.updateMatrixWorld(true);
    m.traverse((o) => { if (!o.isMesh || o.userData.fxKeep) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); });
    const inn = new THREE.Group(), s = 1.05 / box.getSize(new THREE.Vector3()).length(); m.position.sub(box.getCenter(new THREE.Vector3())); inn.scale.setScalar(s); inn.add(m); g.add(inn);
    g.userData = { keep: true, spin: 0, tick: m.userData.tick }; return g; // keep = 재질·모양을 다른 곳과 같이 쓰므로 버리지 않음
  }
  const veil = add(scene, new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: 0x1b1228, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), 0, 0, 1.05, false); veil.visible = false; veil.renderOrder = -2;

  /* 쟁반 (10회) */
  const tray = new THREE.Group(); tray.position.set(0, -0.86, 1.25); tray.visible = false; scene.add(tray);
  { const w = std(0xb98a5a, { roughness: 0.7 }), felt = std(0x4a3a56, { roughness: 1 }); add(tray, rb(2.1, 0.06, 1.0, 0.03), w); add(tray, new THREE.BoxGeometry(1.98, 0.02, 0.88), felt, 0, 0.03, 0); for (const s of [-1, 1]) { add(tray, rb(0.06, 0.13, 1.0, 0.025), w, s * 1.03, 0.04, 0); add(tray, rb(2.1, 0.13, 0.06, 0.025), w, 0, 0.04, s * 0.48); } }
  const TR = 0.145, slot = (i) => new THREE.Vector3(-0.8 + (i % 5) * 0.4, -0.86 + 0.04 + TR, 1.25 + (i < 5 ? -0.21 : 0.23));

  /* 색종이 */
  const CF = 150, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.022, 0.034), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), CF), cf = []; conf.frustumCulled = false; conf.visible = false; scene.add(conf);
  function confetti(cols) { conf.visible = true; cf.length = 0; for (let i = 0; i < CF; i++) { const a = Math.random() * 6.3, s = 0.5 + Math.random() * 1.3; cf.push({ p: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.05, 1.45), v: new THREE.Vector3(Math.cos(a) * s * 0.8, 0.8 + Math.random() * 1.5, Math.sin(a) * s * 0.35), r: Math.random() * 6, w: 4 + Math.random() * 8 }); conf.setColorAt(i, C(cols[i % cols.length])); } conf.instanceColor.needsUpdate = true; }
  drawPosters(); fonts().then(() => { drawSign(); drawPrice(); });
  return Object.assign(api, { renderer, scene, cam, setShop, spots, dist, lamps, lampM, setPool, dial, flap, coin, arrow, veil, tray, TR, slot, conf, cf, confetti, pile, drawPile, stir, makeCap, tint, kill, itemPic, itemPaddle, glowT, key, sun, CF, C });
}
