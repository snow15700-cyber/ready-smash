// 🔑 집을 산 순간 (docs/dev/cutscene.md 4-5장, 약 4.5초, 참고 그림 ref/home/K-3-lights-on.jpg): 부동산 지붕의 금 열쇠가 폴짝 → 내 두 손에 쏙 → 새 집 창에 불이 하나씩 → 열쇠를 들고 만세
// 부동산 창(realEstate.js) 안에서만 돎 · 그림판은 창의 미리보기 렌더러를 잠깐 빌림 · 아무 데나 누르거나 아무 키 = 마지막 화면으로
// 틀: 마지막 카메라 = (0, 높이, 0), 보는 쪽 = −z. 자리는 화면 비율에 맞춰 정함(at) — 가로 화면은 참고 그림처럼 왼쪽 나·오른쪽 집, 세로 화면은 아래 나·위 집
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { playKeyHome } from '../../audio.js';
import { Pile, chimneySmoke, pineGeo, snowfall } from '../village/build.js';
import { liteHouse, readPlan } from '../village/liteHouse.js';
import { oneShop } from '../village/shops.js';
import { LOOK } from '../village/facade.js';
import { SHOPS } from '../village/map.js';
import { bigKey } from './realKey.js';
import { noIcon } from '../../ui/nearPin.js';

const UP = 0.42, CATCH = 1.9, LIT0 = 2.2, LIT1 = 3.15, BACK = 3.3, JUMP = 3.42, END = 4.5, FADE = 0.22, SLOW = 9000; // 초: 열쇠가 떠오름 · 손에 쏙 · 첫 창·마지막 창 · 돌아섬 · 만세 · 끝 / 걷히는 시간 · 느린 기기 끝(ms)
const SEED = { '1-A': 5, '1-B': 5, '1-C': 5, '2-A': 5, '2-B': 8, '2-C': 7, '3-A': 8, '3-B': 5 }; // 모든 창이 켜지고 커튼이 노란 씨앗 (liteHouse는 가끔 불 꺼진 창을 섞음)
const LEFT = new Set(['2-B']); // 현관이 왼쪽 안으로 들어간 집 = 왼쪽 옆면이 보이게 돌림
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => { k = cl(k); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const adiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const css = document.createElement('style');
css.textContent = `
#realty .box { position: relative; }
#realty .kcut { position: absolute; inset: 0; z-index: 5; border-radius: inherit; overflow: hidden; background: #5d679c; opacity: 0; transition: opacity ${FADE}s; cursor: pointer; outline: none; }
#realty .kcut.on { opacity: 1; }
#realty .kcut canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
#realty .kcut .say { position: absolute; left: 50%; top: 3.5%; width: max-content; max-width: calc(100% - 28px); box-sizing: border-box; padding: 10px 24px 11px; border-radius: 22px; background: #fffaf0; color: #2b3350; text-align: center; font: 400 clamp(19px, 3.4vw, 27px)/1.25 Jua, sans-serif; word-break: keep-all; box-shadow: 0 8px 22px rgba(30,30,70,.3); transform: translateX(-50%) scale(0); }
#realty .kcut .say small { display: block; margin-top: 2px; font: 600 13.5px 'Pretendard Variable', sans-serif; color: #6d6a86; }
#realty .kcut .btns { position: absolute; right: 4%; bottom: max(18px, 4.5%); display: flex; gap: 10px; opacity: 0; transform: translateY(14px); visibility: hidden; }
#realty .kcut .btns button { padding: 13px 22px; font: 400 18px Jua, sans-serif; white-space: nowrap; background: var(--tt-red, #e0333c); box-shadow: 0 6px 16px rgba(120,20,40,.4); }
#realty .kcut .btns button.later { background: rgba(28,36,72,.72); box-shadow: inset 0 0 0 1px rgba(255,255,255,.35); }
#realty .kcut .btns button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
#realty .kcut.fin { cursor: default; }
#realty .kcut.fin .say { transform: translateX(-50%) scale(1); transition: transform .34s cubic-bezier(.3,1.6,.5,1); }
#realty .kcut.fin .btns { opacity: 1; transform: none; visibility: visible; transition: opacity .25s .2s, transform .25s .2s; }
@media (max-width: 680px) { #realty .kcut .btns { left: 0; right: 0; justify-content: center; } #realty .kcut .btns button { padding: 13px 18px; font-size: 17px; } }
`;
document.head.appendChild(css);

const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const soft = () => tex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
const star = () => tex(64, 64, (c) => { c.fillStyle = '#fff3b8'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 7 : 31; c.lineTo(32 + Math.sin(a) * r, 32 - Math.cos(a) * r); } c.closePath(); c.fill(); });
const T4 = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const W2 = 0x8a5a3c, W3 = 0xa97650, SNOW = 0xf6f8ff;

/* 창은 하나씩 켜야 해서 따로 모음: liteHouse가 쌓는 'glow' 덩어리를 가까운 것끼리 묶음 → [{ c 가운데, gs }] */
function windowsOf(list) {
  const out = [], b = new THREE.Box3();
  for (const g of list) {
    const c = b.setFromBufferAttribute(g.attributes.position).getCenter(new THREE.Vector3());
    const w = out.find((q) => q.c.distanceTo(c) < 0.95); if (w) w.gs.push(g); else out.push({ c, gs: [g] });
  }
  return out;
}

let me = null;
function build(plan, look) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.05, 260), toonM = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }), glowM = () => new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 });
  const mesh = (g, m, p = scene) => { const o = new THREE.Mesh(g, m); p.add(o); return o; }, sm = soft(), st = star();
  scene.fog = new THREE.Fog(0x8d8fc0, 14, 115);
  const hemi = new THREE.HemisphereLight(0xb3c4ff, 0xa6a8dc, 1.7); scene.add(hemi); const sun = new THREE.DirectionalLight(0xffeee0, 1.3); sun.position.set(-3, 5, 7); scene.add(sun);
  // 하늘: 위 남보라 → 지평선 살구빛 노을
  const sky = mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: tex(4, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); for (const [k, q] of [[0, '#34437a'], [0.37, '#404f8b'], [0.42, '#525e9b'], [0.445, '#7d74a6'], [0.464, '#d0969b'], [0.48, '#f0ae8e'], [0.5, '#f4b690']]) g.addColorStop(k, q); c.fillStyle = g; c.fillRect(0, 0, w, h); }) })); sky.renderOrder = -3;
  const gnd = mesh(new THREE.CircleGeometry(190, 40), new THREE.MeshToonMaterial({ color: 0xd3dcf6, gradientMap: TOON })); gnd.rotation.x = -Math.PI / 2;

  /* 새 집 */
  const q = readPlan(plan.id), [x0, z0, x1, z1] = q.box, W = x1 - x0, DP = z1 - z0, HP = new Pile(false, LOOK), home = new THREE.Group(); scene.add(home); // home = 집 틀: 앞벽 가운데가 0, 앞 = +z
  const { smoke } = liteHouse(HP, 'm', plan.id, T4(-(x0 + x1) / 2, 0, -z1), { seed: SEED[plan.id], withGarage: false });
  const door = [q.door[0] - (x0 + x1) / 2, q.door[1] - z1]; HP.frame(door[0], 0.2, door[1] + 0.12);
  for (const s of [-1, 1]) { HP.put('m', new THREE.SphereGeometry(0.13, 8, 6).scale(1, 0.72, 0.4), 0xe0333c, s * 0.13, 1.5, 0, 0, 0, s * 0.35); HP.box('m', 0.07, 0.26, 0.03, 0xc92a34, s * 0.06, 1.3, 0, 0, 0, s * 0.28); } HP.put('m', new THREE.SphereGeometry(0.06, 8, 6), 0xff5a5f, 0, 1.49, 0.04); // 문의 빨간 리본
  mesh(mergeGeometries(HP.k.get('m')), toonM, home);
  const sgn = LEFT.has(plan.id) ? -1 : 1, wins = windowsOf(HP.k.get('glow')), front = (w) => w.c.z > -0.6 || w.c.x * sgn > W / 2 - 0.6, n = Math.max(2, Math.min(5, [2, 3, 5][plan.size - 1])), seen = wins.filter(front).sort((a, b) => a.c.x + a.c.y * 0.3 - b.c.x - b.c.y * 0.3), rest = wins.filter((w) => !front(w));
  const steps = Array.from({ length: Math.min(n, seen.length) }, () => []); seen.forEach((w, i) => steps[Math.floor((i * steps.length) / seen.length)].push(w)); steps[steps.length - 1].push(...rest); // 안 보이는 뒤쪽 창은 마지막에 같이
  const lamps = steps.map((ws, i) => {
    const m = glowM(); mesh(mergeGeometries(ws.flatMap((w) => w.gs)), m, home);
    const halo = ws.filter(front).map((w) => { const s = mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: sm, color: 0xff9a40, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), home), side = w.c.x * sgn > W / 2 - 0.25; s.position.copy(w.c); if (side) { s.position.x += 0.05 * sgn; s.rotation.y = (Math.PI / 2) * sgn; } else s.position.z += 0.05; s.renderOrder = 2; return s; });
    return { m, halo, at: LIT0 + ((LIT1 - LIT0) * i) / Math.max(1, steps.length - 1) };
  });
  for (const l of HP.k.values()) l.forEach((g) => g.dispose());
  const flat = (w, d, color, op, x, z, p = scene, y = 0.02) => { const o = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: sm, color, transparent: true, opacity: op, depthWrite: false, fog: false }), p); o.rotation.x = -Math.PI / 2; o.position.set(x, y, z); return o; };
  flat(W * 1.5 + 2, DP * 1.6 + 2, 0x6a6fa8, 0.75, 0, -DP / 2, home); const pool = flat(W * 1.5 + 4, 13, 0xffb04e, 0, 0, 3.2, home, 0.035); pool.renderOrder = 1;
  const fumes = smoke ? chimneySmoke([{ v: smoke, s: 1.15 }], 12) : null; if (fumes) { fumes.tint(new THREE.Color(0xf0e6f0)); home.add(fumes); }

  /* 부동산 + 지붕의 큰 금 열쇠 (shops.js shopKey와 같은 자리·자세) */
  const S = SHOPS.real, SP = new Pile(false, LOOK), shop = new THREE.Group(); scene.add(shop); oneShop(SP, 'real', []); mesh(mergeGeometries(SP.k.get('shops')), toonM, shop); mesh(mergeGeometries(SP.k.get('glow')), glowM(), shop); for (const l of SP.k.values()) l.forEach((g) => g.dispose());
  const sign = mesh(new THREE.PlaneGeometry(2.42, 0.62), new THREE.MeshBasicMaterial({ map: tex(512, 132, (c) => { c.fillStyle = '#2f5a94'; c.fillRect(0, 0, 512, 132); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; c.strokeRect(9, 9, 494, 114); c.fillStyle = '#fff4d8'; c.font = '78px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('부동산', 256, 70); }) }), shop); sign.position.set(-1.55, 3.42, 0.85);
  const slope = new THREE.Group(), perch = new THREE.Object3D(); slope.position.set(0, 3.08 + 2.35, -S.d / 2); slope.rotation.x = Math.atan2(2.35, S.d / 2); perch.position.set(-2.1, 0.2, 0.86); perch.rotation.y = -0.36; slope.add(perch); shop.add(slope);
  const key = bigKey(); scene.add(key); key.traverse((o) => { if (o.isMesh) { o.material.emissive.set(0xb87400); o.material.emissiveIntensity = 0.75; } });

  /* 마당·둘레 (집마다 자리가 달라서 place()에서 쌓음) */
  const yard = new THREE.Group(); scene.add(yard);
  const c = (me ||= makeCharacter('#e0333c')), G = c.group, B = c.body, hd = c.hands; applyLook(c, look || {}); c.setTag?.(null); c.arm.visible = false; hd.gripPaddleIn(B, 0.27, 0.8, -0.1); G.scale.setScalar(1); G.traverse((o) => { if (o.isMesh) o.castShadow = false; }); scene.add(G);
  const foot = flat(0.95, 0.95, 0x4a4f86, 0.6, 0, 0, scene, 0.03);
  const twinkle = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.visible = false; s.renderOrder = 6; scene.add(s); return s; });
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: sm, color: 0xffb640, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); aura.renderOrder = 5; scene.add(aura);
  const CN = 54, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), CN); paper.frustumCulled = false; scene.add(paper); { const k = new THREE.Color(); for (let i = 0; i < CN; i++) paper.setColorAt(i, k.set([0xe0333c, 0x3f8fd8, 0xff9a3d, 0xffe08a, 0x6fc5a8][i % 5])); }
  const snow = snowfall(420); scene.add(snow);
  return { plan, sgn, hemi, scene, cam, home, lamps, pool, fumes, shop, perch, key, yard, toonM, glowM, c, G, B, hd, foot, twinkle, aura, paper, CN, snow, W, DP, door, look, view: null };
}

/* 화면 비율(가로/세로)에 맞춰 자리 잡기 */
function place(R, asp) {
  const p = ease((1.2 - asp) / 0.55), fov = mix(34, 50, p), th = Math.tan((fov * Math.PI) / 360), hw = (d) => d * th * asp, L = {}; R.view = L; // p = 0 가로 · 1 세로
  const turn = -0.56 * R.sgn, wide = R.W * Math.cos(turn) + R.DP * Math.sin(Math.abs(turn)) + 0.9, D = Math.max(mix(17, 11.5, p), wide / (2 * th * asp * mix(0.68, 0.92, p)));
  R.cam.fov = fov; R.cam.aspect = asp; R.cam.updateProjectionMatrix();
  L.eye = new THREE.Vector3(0, mix(2.0, 3.1, p), 0); L.slope = mix(-0.095, -0.26, p); L.look = new THREE.Vector3(0, L.eye.y + L.slope * 10, -10);
  const cd = mix(5.2, 4.9, p); L.me = new THREE.Vector3(-mix(0.46, 0.1, p) * hw(cd), 0, -cd);
  R.home.rotation.y = turn; R.home.position.set(mix(0.3, 0, p) * hw(D) + Math.sin(turn) * R.DP * 0.2, 0, -D);
  const left = R.home.position.x - wide / 2, sd = 21; L.shopAt = new THREE.Vector3(Math.min(left - 5, -1.12 * hw(sd)), 0, -sd); R.shop.position.copy(L.shopAt); R.shop.rotation.y = 0.32; R.shop.updateMatrixWorld(true);
  const far = 11 * Math.max(1, 0.95 / asp); L.eye0 = new THREE.Vector3(1.2, 6.6, far).applyMatrix4(R.shop.matrixWorld); L.look0 = new THREE.Vector3(-0.2, 4.7, 0).applyMatrix4(R.shop.matrixWorld);
  R.home.updateMatrixWorld(true); L.door = new THREE.Vector3(R.door[0], 0, R.door[1] + 0.7).applyMatrix4(R.home.matrixWorld);
  const h = R.home.localToWorld(new THREE.Vector3(0, 0, -R.DP / 2)); L.toHome = Math.atan2(-(h.x - L.me.x), -(h.z - L.me.z)); // 캐릭터 앞 = −z

  // 마당: 디딤돌·전나무·울타리·가로등·탁구대·장작·언덕·이웃 집
  for (const o of [...R.yard.children]) { R.yard.remove(o); o.geometry.dispose(); }
  const P = new Pile(false, LOOK), K = 'm', at = (sx, d) => [sx * hw(d), -d], box = (...a) => P.box(K, ...a);
  const stones = cl(Math.round(L.door.distanceTo(L.me) / 0.95), 5, 11); for (let i = 1; i < stones; i++) { const k = i / stones, x = mix(L.me.x + 0.35, L.door.x, k) + Math.sin(k * 5) * 0.28, z = mix(L.me.z - 0.2, L.door.z, k); P.put(K, new THREE.CylinderGeometry(0.3, 0.33, 0.07, 8).scale(1.25, 1, 0.8), i % 2 ? 0x9b97a6 : 0x8b889c, x, 0.02, z, i * 1.3); }
  const picket = (x, z, dx, dz, m) => { const ry = Math.atan2(-dz, dx); for (let i = 0; i < m; i++) { const X = x + dx * i * 0.24, Z = z + dz * i * 0.24; box(0.15, 0.62, 0.06, i % 2 ? W2 : W3, X, 0.31, Z, ry); box(0.17, 0.09, 0.1, SNOW, X, 0.65, Z, ry); } for (const y of [0.2, 0.44]) box((m - 1) * 0.24, 0.07, 0.04, W2, x + (dx * (m - 1) * 0.24) / 2, y, z + (dz * (m - 1) * 0.24) / 2 - 0.05, ry); };
  { const [x, z] = at(-1.02, 5.9); picket(x, z, 0.98, 0.2, p > 0.5 ? 3 : 5); const [a, b] = at(-1.05, 9.5); picket(a, b, 0.99, -0.12, 9); const e = R.home.localToWorld(new THREE.Vector3(R.W / 2 + 0.9, 0, -0.3)); picket(e.x, e.z, 0.995, 0.1, 22); }
  const pine = pineGeo(), tree = (x, z, s, r = 0) => P.put(K, pine.clone().scale(s, s * 0.95, s), null, x, 0, z, r);
  { const [x, z] = at(-0.8, 9.6); if (p < 0.5) tree(x, z, 0.6, 0.4); const e = R.home.localToWorld(new THREE.Vector3(R.W / 2 + 2.2, 0, -R.DP * 0.7)), f = R.home.localToWorld(new THREE.Vector3(-R.W / 2 - 1.5, 0, -R.DP - 1)); tree(e.x, e.z, 1, 1); tree(f.x, f.z, 1.15, 2); for (let i = 0; i < 16; i++) tree(((i * 37) % 100) - 50, -58 - ((i * 23) % 26), 1.3 + (i % 3) * 0.35, i); }
  const bush = (x, z, s) => { P.put(K, new THREE.IcosahedronGeometry(0.5 * s, 1).scale(1.25, 0.8, 1), 0x4d8070, x, 0.28 * s, z); P.put(K, new THREE.IcosahedronGeometry(0.46 * s, 1).scale(1.2, 0.55, 1), SNOW, x, 0.52 * s, z); };
  for (const [x, z, s] of [[-R.W / 2 - 0.2, 0.75, 1.1], [R.W / 2 + 0.5, 0.5, 1.25]]) { if (x < 0 && R.sgn < 0) continue; // 현관 길을 막지 않게
    const e = R.home.localToWorld(new THREE.Vector3(x, 0, z)); bush(e.x, e.z, s); }
  const lamp = (x, z) => { P.cyl(K, 0.05, 0.08, 2.5, 0x3a4350, x, 1.25, z, 6); box(0.34, 0.08, 0.34, 0x3a4350, x, 2.5, z); P.box('glow', 0.24, 0.34, 0.24, 0xffdf9a, x, 2.72, z); P.put(K, new THREE.ConeGeometry(0.28, 0.2, 4), SNOW, x, 3.0, z, Math.PI / 4); };
  { const [x, z] = at(-0.6, 21); if (p < 0.5) lamp(x, z); const e = R.home.localToWorld(new THREE.Vector3(R.W / 2 + 3.4, 0, -1.5)); lamp(e.x, e.z); }
  // 눈 살짝 덮인 파란 탁구대 + 탁구채·공 · 장작
  if (p < 0.5) {
    const d = 8.2, [x, z] = at(0.66, d), F = T4(x, 0, z, -0.28); P.at.copy(F); box(1.9, 0.07, 1.05, 0x2f66b0, 0, 0.62, 0); for (const s of [-1, 1]) { box(1.9, 0.012, 0.03, 0xffffff, 0, 0.66, s * 0.5); box(0.03, 0.012, 1.05, 0xffffff, s * 0.93, 0.66, 0); for (const e of [-1, 1]) box(0.08, 0.6, 0.08, W2, s * 0.78, 0.3, e * 0.4); box(0.06, 0.06, 0.8, W2, s * 0.78, 0.2, 0); }
    box(0.02, 0.15, 1.12, 0x4f86c6, 0, 0.73, 0); box(0.03, 0.03, 1.14, 0xffffff, 0, 0.81, 0); for (const [a, b, s] of [[0.68, 0.3, 0.3], [0.3, -0.38, 0.24], [-0.75, -0.36, 0.22]]) P.put(K, new THREE.SphereGeometry(s, 10, 6).scale(1.2, 0.2, 0.6), SNOW, a, 0.66, b);
    P.put(K, new THREE.CylinderGeometry(0.15, 0.15, 0.03, 16), 0xe0333c, -0.45, 0.675, 0.12); box(0.18, 0.03, 0.05, 0xc99560, -0.67, 0.675, 0.17, 0.25); P.put(K, new THREE.SphereGeometry(0.055, 10, 8), 0xff8a3d, 0.24, 0.71, 0.2);
    P.at.copy(T4(x + 1.0, 0, z + 0.75, -0.5)); for (const [a, b] of [[-0.17, 0.13], [0.17, 0.13], [0, 0.38]]) { P.put(K, new THREE.CylinderGeometry(0.15, 0.15, 0.7, 9), W2, a, b, 0, 0, Math.PI / 2); P.put(K, new THREE.CylinderGeometry(0.12, 0.12, 0.71, 9), 0xd9b184, a, b, 0, 0, Math.PI / 2); } P.frame(0, 0, 0);
  }
  for (const [x, z, r, h, c2] of [[-46, -92, 40, 11, 0x9a97c4], [8, -110, 46, 13, 0x9590bf], [58, -90, 38, 12, 0x9a97c4], [-90, -100, 44, 12, 0x9590bf]]) P.put(K, new THREE.SphereGeometry(1, 20, 10).scale(r, h, r * 0.6), c2, x, -1, z);
  const mound = (x, z, r, h) => P.put(K, new THREE.SphereGeometry(1, 16, 8).scale(r, h, r * 0.7), 0xf1f4ff, x, -0.02, z); { for (const [a, d, r, h] of [[0.98, 5.1, 0.8, 0.2], [-1.05, 4.6, 0.7, 0.16], [0.35, 6.3, 0.9, 0.07]]) mound(...at(a, d), r, h); }
  // 멀리 불 켜진 이웃 집
  const far2 = D + R.DP + 14; [['2-A', at(0.92, far2), -0.5, 3], ['1-C', at(-0.42, far2 + 4), 0.4, 8]].forEach(([id, [x, z], ry, seed]) => liteHouse(P, K, id, T4(x, 0, z, ry), { seed, withGarage: false }));
  for (const [k, gs] of P.k) { R.yard.add(new THREE.Mesh(mergeGeometries(gs), k === 'glow' ? (R.gl ||= R.glowM()) : R.toonM)); gs.forEach((g) => g.dispose()); } pine.dispose();
}

const V = () => new THREE.Vector3(), E = () => new THREE.Quaternion(), M = new THREE.Matrix4();
const CUP = new THREE.Vector3(-0.06, 0.97, -0.38), CUPQ = E().setFromEuler(new THREE.Euler(0.5, 0.15, 0)), HAND = new THREE.Vector3(-0.41, 1.44, -0.14), HIQ = E().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.42, 0.907, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-0.907, 0.42, 0)));
const S0 = 1.6, S1 = 0.21, a = V(), b = V(), p1 = V(), aim = V(), q0 = E(), q1 = E(), spinQ = E(), YAX = new THREE.Vector3(0, 1, 0), O = new THREE.Object3D(), DARK = new THREE.Color(0.17, 0.25, 0.62), ON = new THREE.Color(1, 1, 1);

function frame(R, ren, t, dt = 0.016) {
  const { view: L, G, B, hd, key } = R, now = t;
  // 나: 두 손 모아 기다림 → 쏙 → 집 쪽으로 돌아 구경(창이 켜질 때마다 깡충) → 돌아서며 만세
  const watch = ease((t - CATCH - 0.12) / 0.32) * (1 - ease((t - BACK) / 0.24)), up = ease((t - JUMP + 0.06) / 0.2), face = Math.PI + 0.12; // 화면 보기
  let hop = 0; for (const l of R.lamps) { const k = (t - l.at) / 0.24; if (k > 0 && k < 1) hop += Math.sin(k * Math.PI) * 0.07; }
  const j = cl((t - JUMP) / 0.5), leap = Math.sin(j * Math.PI) * 0.34, after = t > JUMP + 0.6 ? Math.abs(Math.sin((t - JUMP - 0.6) * 3.4)) * 0.045 : 0, land = t > CATCH && t < CATCH + 0.22 ? Math.sin(((t - CATCH) / 0.22) * Math.PI) * 0.1 : j >= 1 && t < JUMP + 0.68 ? Math.sin(((t - JUMP - 0.5) / 0.18) * Math.PI) * 0.12 : 0;
  G.position.copy(L.me); G.rotation.y = face + adiff(L.toHome, face) * watch; B.position.y = hop + leap + after; B.scale.set(1 + land * 0.6, 1 - land, 1 + land * 0.6); B.rotation.set(t < CATCH ? 0.16 * ease((t - 0.7) / 0.5) : 0.1 * watch, 0, up * (0.05 + Math.sin(t * 3.4) * 0.03));
  const cup = 1 - up; hd.off.position.set(mix(HAND.x, -0.13, cup), mix(HAND.y, 0.92, cup), mix(HAND.z, -0.34, cup)); hd.paddle.position.set(mix(0.33, 0.11, cup), mix(0.78 + Math.sin(t * 6.8) * 0.02, 0.92, cup), mix(-0.12, -0.34, cup));
  if (t < CATCH - 0.35) { hd.off.position.y -= 0.02; hd.paddle.position.y -= 0.02; } R.c.tickOutfit?.(now, dt); G.updateMatrixWorld(true);
  R.foot.position.set(L.me.x, 0.03, L.me.z); R.foot.scale.setScalar(1 - cl(B.position.y * 1.1, 0, 0.45));
  // 열쇠: 지붕 → (빙글빙글 작아지며) 두 손 → 치켜든 손
  R.perch.matrixWorld.decompose(a, q0, p1); q1.setFromRotationMatrix(M.extractRotation(B.matrixWorld));
  if (t < CATCH) {
    const w = t < UP ? Math.sin(cl((t - 0.1) / (UP - 0.1)) * Math.PI * 3) * 0.05 : 0, k = cl((t - UP) / (CATCH - UP)), e = k * k * (3 - 2 * k), lift = cl((t - UP) / 0.3);
    b.copy(CUP).applyMatrix4(B.matrixWorld); p1.lerpVectors(a, b, 0.42); p1.y = a.y + 2.4; // 위로 폴짝한 뒤 포물선
    const u = 1 - e; key.position.set(a.x * u * u + 2 * p1.x * u * e + b.x * e * e, a.y * u * u + 2 * p1.y * u * e + b.y * e * e, a.z * u * u + 2 * p1.z * u * e + b.z * e * e); key.position.y += Math.sin(Math.min(1, lift) * Math.PI * 0.5) * 0.35 * (1 - e);
    q1.multiply(CUPQ); key.quaternion.copy(q0).slerp(q1, e); spinQ.setFromAxisAngle(YAX, w + e * Math.PI * 4); key.quaternion.premultiply(spinQ); key.scale.setScalar(S0 * Math.pow(S1 / S0, Math.pow(e, 0.85)));
  } else {
    a.lerpVectors(CUP, HAND, up).applyMatrix4(B.matrixWorld); key.position.copy(a); q0.copy(CUPQ).slerp(HIQ, up); key.quaternion.copy(q1).multiply(q0); key.scale.setScalar(S1 * (1 + 0.25 * up)); a.set(0.62, 0, 0).applyQuaternion(key.quaternion).multiplyScalar(key.scale.x * up); key.position.add(a); // 만세 = 머리 끝을 쥠
  }
  a.set(0.9, 0.05, 0).applyQuaternion(key.quaternion).multiplyScalar(key.scale.x).add(key.position); // 열쇠 가운데
  const ks = key.scale.x, shine = 0.45 + 0.1 * Math.sin(t * 5); R.aura.position.copy(a); R.aura.scale.setScalar(ks * 4.2); R.aura.material.opacity = shine * ease(t / 0.3) * (t > CATCH - 0.3 ? 0.35 + 0.35 * up : 0.7);
  R.twinkle.forEach((s, i) => { const T = 0.62 + (i % 4) * 0.13, k = ((t + i * 0.37) % T) / T, g = Math.floor((t + i * 0.37) / T), r = (z) => { const v = Math.sin((i * 13.7 + g * 7.3 + z) * 12.9898) * 43758.5453; return v - Math.floor(v); }, calm = t > CATCH + 0.3 && up < 0.5; s.visible = i < (calm ? 3 : 12) && t > 0.08; const an = r(1) * 6.283, rr = ks * (1.1 + r(2) * 1.7); s.position.set(a.x + Math.cos(an) * rr, a.y + Math.sin(an) * rr, a.z + 0.05); s.scale.setScalar(ks * (0.45 + r(3) * 0.75) * Math.sin(k * Math.PI)); });
  // 창 · 눈 위의 빛 · 굴뚝 연기
  let lit = 0; for (const l of R.lamps) { const k = cl((t - l.at) / 0.16), pop = t > l.at ? Math.exp(-(t - l.at) * 5) : 0; lit += k / R.lamps.length; l.m.color.copy(DARK).lerp(ON, k).multiplyScalar(1 + pop * 0.5); for (const h of l.halo) h.material.opacity = k * (0.42 + pop * 0.4); }
  R.pool.material.opacity = 0.85 * lit; R.hemi.intensity = 1.38 + 0.32 * lit; const px = ren.domElement.height / 700;
  if (R.fumes) { R.fumes.visible = lit > 0.3; R.fumes.geometry.setDrawRange(0, Math.round(12 * cl((lit - 0.3) / 0.7))); R.fumes.tick(t * 1.5, px); }
  // 색종이
  const f = t - JUMP - 0.12; R.paper.visible = f > 0 && f < 4; if (R.paper.visible) { b.set(L.me.x + 0.35, 1.75, L.me.z + 0.1); for (let i = 0; i < R.CN; i++) { const an = i * 2.399, v = 0.55 + ((i * 7) % 10) / 9, dr = 1 - Math.exp(-f * 2.6); O.position.set(b.x + Math.cos(an) * v * dr * 1.15 + Math.sin(f * 3 + i) * 0.06, b.y + (0.35 + ((i * 11) % 10) / 9) * dr * 1.25 - 0.36 * f * f * (0.7 + (i % 3) * 0.2), b.z + Math.sin(an) * v * dr * 0.5); O.rotation.set(f * (3 + (i % 4)) + i, f * 2.5 + i, f * 2); O.scale.setScalar(1 - cl((f - 3) / 1)); O.updateMatrix(); R.paper.setMatrixAt(i, O.matrix); } R.paper.instanceMatrix.needsUpdate = true; }
  // 카메라: 지붕 열쇠 앞 → 열쇠를 따라 내려와 → 집 앞마당 (끝엔 아주 천천히 다가감)
  const e = ease((t - 0.45) / 1.45), push = ease((t - LIT0) / (END - LIT0)); R.cam.position.lerpVectors(L.eye0, L.eye, e); R.cam.position.y += Math.sin(e * Math.PI) * 0.8; aim.lerpVectors(L.look0, L.look, e); const chase = Math.sin(cl((t - 0.42) / 1.4) * Math.PI) * 0.75; aim.lerp(key.position, chase); R.cam.position.z -= push * 0.22; R.cam.lookAt(aim);
  R.snow.tick(t, R.cam, px); ren.render(R.scene, R.cam);
}
function free(R) {
  if (!R) return; const c = R.c; c.hands.releasePaddle(); c.arm.visible = true; R.B.position.y = 0; R.B.rotation.set(0, 0, 0); R.B.scale.setScalar(1); R.G.removeFromParent();
  R.scene.traverse((o) => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { m.map?.dispose?.(); m.dispose?.(); } o.dispose?.(); });
}

/* box = 부동산 창(.box) · ren = 미리보기 렌더러 · done() = 그림판을 돌려줌(미리보기 다시) */
export function createKeyCut(box, ren) {
  let R = null, live = null;
  const ready = (plan, look) => { if (R?.plan === plan && R.look === look) return R; free(R); R = build(plan, look); return R; };
  function size(L) { const w = L.el.clientWidth, h = L.el.clientHeight; if (!w || !h || (w === L.w && h === L.h)) return; L.w = w; L.h = h; ren.setSize(w, h, false); place(R, w / h); }
  function end(now = false) {
    const L = live; if (!L) return; live = null; cancelAnimationFrame(L.raf); clearTimeout(L.slow);
    if (now) L.el.remove(); else { const c = document.createElement('canvas'), cv = ren.domElement; c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); cv.replaceWith(c); L.el.style.pointerEvents = 'none'; L.el.classList.remove('on'); setTimeout(() => L.el.remove(), FADE * 1000 + 30); } // 걷히는 동안은 마지막 그림
    ren.setPixelRatio(L.keep[2]); ren.setSize(L.keep[0], L.keep[1], false); free(R); R = null; L.done();
  }
  return {
    prep(plan, look) { if (!live) { ready(plan, look); place(R, Math.max(0.4, box.clientWidth / (box.clientHeight || 1))); ren.compile(R.scene, R.cam); } }, // [정말 살래요]를 묻는 동안 미리
    /* { plan, look, text, sub, later = 둘째 단추 글자, enter() = [🏠 들어가 보기], done() } */
    play({ plan, look, text, sub, later = '나중에', enter, done }) {
      end(true); ready(plan, look);
      const el = document.createElement('div'), v = ren.getSize(new THREE.Vector2()), cv = ren.domElement; el.className = 'kcut'; el.tabIndex = -1;
      el.innerHTML = `<div class="say"></div><div class="btns"><button type="button" class="in">${noIcon('🏠 들어가 보기')}</button><button type="button" class="later"></button></div>`; const say = el.querySelector('.say'); say.textContent = noIcon(text); el.querySelector('.later').textContent = noIcon(later); if (sub) { const s = document.createElement('small'); s.textContent = noIcon(sub); say.append(s); }
      const L = live = { el, done, raf: 0, slow: 0, w: 0, h: 0, keep: [v.x, v.y, ren.getPixelRatio()] }; el.prepend(cv); box.appendChild(el);
      ren.setPixelRatio(Math.min(devicePixelRatio, 1.5)); size(L);
      let t = 0, last = 0, cue = 0, finAt = 0; const cues = [[0.12, 'glint'], [UP, 'up'], [CATCH, 'catch'], ...R.lamps.map((l, i) => [l.at, 'lamp', i]), [JUMP, 'home']];
      const fin = () => { if (finAt) return; finAt = performance.now(); t = Math.max(t, END); el.classList.add('fin'); el.querySelector('.in').focus({ preventScroll: true }); };
      const skip = () => { if (finAt || live !== L) return; if (cue < cues.length) { cue = cues.length; playKeyHome('home'); } fin(); };
      el.addEventListener('click', (e) => { e.stopPropagation(); if (!finAt) { skip(); return; } if (performance.now() - finAt < 350) return; const q = e.target.closest('button'); if (!q) return; if (q.className === 'in') { end(true); enter(); } else end(); });
      el.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'Tab') return; if (!finAt) { e.preventDefault(); if (!e.repeat) skip(); } else if (e.repeat) e.preventDefault(); }); // ESC = 창 닫기(realEstate.js)
      frame(R, ren, END); frame(R, ren, 0); el.offsetWidth; el.classList.add('on'); el.focus({ preventScroll: true }); // 처음 그릴 준비를 먼저 (시계는 그다음부터)
      L.slow = setTimeout(skip, SLOW); // 아주 느린 기기: 오래 안 붙잡음
      const tick = (now) => { if (live !== L) return; const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; t += dt; while (cue < cues.length && t >= cues[cue][0]) { playKeyHome(cues[cue][1], cues[cue][2]); cue++; } if (t >= END) fin(); size(L); frame(R, ren, t, dt); L.raf = requestAnimationFrame(tick); };
      L.raf = requestAnimationFrame(tick);
    },
    end, get on() { return !!live; }, dispose() { end(true); free(R); R = null; },
    debug: (t) => { if (live) { cancelAnimationFrame(live.raf); clearTimeout(live.slow); frame(R, ren, t); } },
  };
}
