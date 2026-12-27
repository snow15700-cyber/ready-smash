// 새 광장 섬 — 지금 게임의 진짜 건물·소품을 새 자리에 세움 (모양은 그대로, docs/dev/plaza/redesign.md)
// 재질 가볍게(lightMat) · 작은 부품 그림자 끔 · 한 덩어리로 합치기(bakeArena) = 실제 광장과 같은 방법. 겨울이면 하늘에서 보이는 면에만 눈
import * as THREE from 'three';
import { addBox, canvasTex, seeded, std } from '../../arena-kit.js';
import { bakeArena } from '../../arena-bake.js';
import { lightMat, plazaTable } from '../../arena-plaza.js';
import { buildMainHall } from '../../campusBuilding.js';
import { closetShop, fameShop, gachaShop } from '../../campusShops.js';
import { book } from '../tips/stand.js';
import { bakery, clockTower, deck, foodTruck, fountain, photoZone, vending } from '../../campusProps.js';
import { buildUnder } from '../../campusUnder.js';
import { buildPitch } from '../../campusPitch.js';
import { buildPierArea } from '../../campusPier.js';
import { fillProps } from '../../campusModels.js';
import { BF_BOAT, DECK, ISLAND_SHOW, PITCH, SEA_Y, SPOTS, STAIRS } from '../../campusLayout.js';
import { stackHouse, yard } from '../museum/stackHouse.js';
import { buildParkingLot } from '../commute/parkingLot.js';
import { buildFurnitureShop, buildRealEstate } from '../home/plazaBuildings.js';
import { buildShowPads } from '../carup/plazaStage.js';
import { makeFishingBoat } from '../bigfish/boat.js';
import { buildXmasCozy, CAMPFIRE } from '../../xmas/cozy.js';
import { SEASON_WINTER } from '../../xmas/flag.js';
import { ISLE_SNOW } from './snowMap.js';
import { PIER_Y, SEA } from './layouts.js';
import { SKIN } from './skin.js';
import { shopRooms } from './shopDeco.js';
import { LOOK2, lodge } from './shops2.js';

// 바닥 반 크기 [x, z] (나무·가로등·걷기가 피하는 자리) · tall = 이름표 높이 · shop = 앞을 나무로 안 가림
export const REAL = {
  gacha: { box: [3, 2.9], tall: 7, shop: 1 }, closet: { box: [3, 2.8], tall: 7, shop: 1 }, fame: { box: [3, 2.8], tall: 7.4, shop: 1 }, bakery: { box: [3, 2.6], tall: 7, shop: 1 },
  clock: { box: [1.4, 1.4], tall: 12 }, museum: { box: [5, 4.3], tall: 9, shop: 1 }, realestate: { box: [2.8, 3.2], tall: 6.4, shop: 1 }, furniture: { box: [4.4, 2.9], tall: 6, shop: 1 },
  carshow: { box: [4.2, 4], tall: 3.4 }, parking: { box: [8.1, 5.9], tall: 8.6 }, truck: { box: [3, 2.4], tall: 4.4 }, vending: { box: [1.6, 0.7], tall: 3 }, fishBoard: { box: [1.3, 1], tall: 3.6 }, photo: { round: 2.1, tall: 4 },
};
const at0 = (o, x, y, z) => { const g = new THREE.Group(); o.position.set(-x, -y, -z); g.add(o); return g; }; // 제 자리를 스스로 잡는 모형을 가운데로
const MAKE = {
  ...(LOOK2 ? Object.fromEntries(['gacha', 'closet', 'fame', 'bakery'].map((k) => [k, (r, anim) => lodge(k, r, anim)])) : { gacha: gachaShop, closet: closetShop, fame: fameShop, bakery: (r, anim) => bakery(anim) }), clock: (r, anim) => clockTower(anim), photo: () => photoZone(), truck: () => foodTruck(), vending: () => vending(), fishBoard: () => book('bobber'), realestate: () => buildRealEstate(), furniture: () => buildFurnitureShop(),
  museum: (r, anim) => { const h = stackHouse({ bake: false }); h.group.add(yard({ bake: false })); anim.push(h.tick); return h.group; },
  parking: () => { const g = buildParkingLot(); g.position.set(0, 0, 0); g.rotation.y = 0; return g; },
  carshow: () => { const t = new THREE.Group(), F = ISLAND_SHOW.floor; buildShowPads(t); const g = at0(t, (F[0] + F[1]) / 2, 0, (F[2] + F[3]) / 2), q = new THREE.Group(); g.rotation.y = -Math.PI / 2; q.add(g); return q; }, // 앞 = +x → +z로
};
function mainHall(rnd) { // 본관 + 전광판 + 아래 연못 정원 (campusBuild.js와 같은 숫자)
  const g = new THREE.Group(), hall = buildMainHall(g, rnd, { leg: true }), tx = canvasTex(1024, 384, (c, w, h) => { c.fillStyle = '#0b1020'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff8a3d'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#ffe08a'; c.font = 'bold 64px Jua, sans-serif'; c.textAlign = 'center'; c.fillText('1번 탁구대  김OO 7 : 5 이OO', w / 2, 130); c.fillStyle = '#9fe0ff'; c.font = 'bold 56px Jua, sans-serif'; c.fillText('오늘의 1등  박OO  12승', w / 2, 270); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(15, 5.6), new THREE.MeshBasicMaterial({ map: tx })); s.position.set(-16, 17.2, hall.frontA + 0.42); s.name = 'scoreboard'; /* 진짜 글(다 같이 목표)은 ui/plazaBoards.js가 이 이름을 찾아 그림 */ s.userData.noBake = true; g.add(s); addBox(g, 15.5, 6.1, 0.2, std(0x15191c), -16, 17.2, hall.frontA + 0.3);
  g.add(buildUnder(() => new THREE.Group())); return g;
}
function pier(anim) { // 선착장·횟집·등대·고양이 쉼터: 지금 모형에서 절벽·돌계단만 빼고(새 땅이 대신함) 새 바다 높이로
  const g = buildPierArea(anim); delete g.userData.shore; g.updateMatrixWorld(true); const b = new THREE.Box3(), c = new THREE.Vector3();
  for (const o of [...g.children]) { b.setFromObject(o); if (b.isEmpty()) continue; b.getCenter(c); const st = STAIRS.some((s) => c.x > s.x0 - 0.5 && c.x < s.x1 + 0.5) && c.z < 43.75 && b.max.x - b.min.x < 6; if (o.name === 'pierStairs' || c.z < 39.15 || (st && b.max.y > SEA_Y + 1.7)) g.remove(o); }
  g.position.y = SEA - SEA_Y; return g;
}

const TIP_LOOK = { tipTable: 'paddle', tipBoat: 'fish', tipCommute: 'wheel', tipCarup: 'car', tipSnow: 'snow' };
export function buildReal(L, land, winter, game = null) {
  const root = new THREE.Group(), anim = game?.anim || [], rnd = seeded(2511); root.name = 'real';
  const bare = new THREE.Group(); bare.name = 'bare'; // 눈이 안 쌓이는 것 (치우고 쓰는 탁구대·축구장·배)
  const put = (o, x, z, yaw = 0, y = land.Y(x, z), to = root) => { const g = new THREE.Group(); g.add(o); g.position.set(x, y + 0.02, z); g.rotation.y = yaw; to.add(g); return g; };
  const shops = [];
  for (const [k, [x, z, tx, tz]] of Object.entries(L.put)) if (L.empty === k) continue; /* 자리만 비움 (팁 구조물 시안) */ else if (game && k === 'carshow') buildShowPads(root); else shops.push([k, put(MAKE[k](rnd, anim), x, z, Math.atan2(tx - x, tz - z))]);
  if (L.tips) for (const [k, [x, z, tx, tz]] of Object.entries(L.tips)) put(book(TIP_LOOK[k]), x, z, Math.atan2(tx - x, tz - z), k === 'tipBoat' ? PIER_Y : undefined); // 📖 길잡이 책 (tips.md)
  put(mainHall(rnd), L.hall[0], L.hall[1], 0, L.hall[2]); if (!game?.noFountain) put(fountain(anim), L.plaza[0], L.plaza[1]);
  if (!game) L.tables.forEach(([x, z]) => put(plazaTable({ x: 0, z: 0 }, 0x2a5db0), x, z, 0, land.Y(x, z), bare)); if (!game) put(plazaTable({ x: 0, z: 0 }, 0x2f8a4e), ...L.kim, 0, land.Y(...L.kim), bare); // 실제 광장 탁구대는 arena-plaza.js
  put(at0(buildPitch(), (PITCH.x0 + PITCH.x1) / 2, 0, (PITCH.z0 + PITCH.z1) / 2), L.pitch[0], L.pitch[1], (L.pitch[2] * Math.PI) / 180, land.Y(L.pitch[0], L.pitch[1]) + 0.06, game ? root : bare);
  if (!game || SEASON_WINTER) put(at0(buildXmasCozy(anim), CAMPFIRE.x, 0, CAMPFIRE.z), ...L.fire); put(deck(DECK.z1 - DECK.z0), SPOTS.deck.x, SPOTS.deck.z); root.add(pier(anim));
  if (SKIN) root.add(shopRooms(shops.filter(([k]) => ['gacha', 'closet', 'fame', 'bakery', 'realestate', 'furniture'].includes(k)))); // 🏠 가게 안
  if (game) return { root, shops, U: ISLE_SNOW }; // 재질·합치기·소품·눈은 광장 쪽에서 (arena-plaza.js · scene.js · plazaLook.js)
  const fb = makeFishingBoat().boat; put(fb, BF_BOAT.x, BF_BOAT.z, BF_BOAT.yaw, SEA, bare);
  const all = new THREE.Group(); all.add(root, bare);
  all.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.material = Array.isArray(o.material) ? o.material.map(lightMat) : lightMat(o.material); if (o.isMesh && !(Array.isArray(o.material) ? o.material[0] : o.material).transparent) o.receiveShadow = true; });
  all.updateMatrixWorld(true); const sc = new THREE.Vector3(); all.traverse((o) => { if (!o.isMesh || !o.castShadow) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); o.getWorldScale(sc); if (o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < 0.7) o.castShadow = false; });
  const props = new THREE.Group(); root.add(props); const tick = (t, cam) => { const c = cam?.isCamera ? cam : null; for (const f of anim) f(t, c); };
  const ready = fillProps(root, props, lightMat).then(() => link()).catch((e) => console.warn('[섬 소품]', e));
  bakeArena({ root, tick }, 'island'); bakeArena({ root: bare }, null);
  let glow = [], fx = [], now = 0; const U = ISLE_SNOW;
  bare.traverse((o) => { o.userData.bare = true; if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); });
  function link() { const G = new Set(); fx = []; all.traverse((o) => { for (const m of [].concat(o.material || [])) { if (m.userData?.glow || m.userData?.glowBase != null) G.add(m); if (winter && !o.userData.bare) snowy(m, U); } if (o.userData.nightFx) fx.push(o.userData.nightFx); }); glow = [...G]; night(now); }
  function night(k) { now = k; for (const m of glow) m.emissiveIntensity = m.userData.glow ? m.userData.glow[0] + (m.userData.glow[1] - m.userData.glow[0]) * k : m.userData.glowBase + k * 1.1; for (const f of fx) f(k); }
  link(); return { root: all, shops, tick, night, ready, U };
}

/* 지붕 눈: 하늘에서 똑바로 내려다본 높이 그림 한 장 → 맨 위에 있는 윗면만 하얗게 */
function snowy(m, U) {
  if (m.userData.snowy || m.transparent || !(m.isMeshLambertMaterial || m.isMeshPhongMaterial) || m.userData.noSnow || (m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile)) return;
  m.userData.snowy = true; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW; varying float vSN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { mat4 sM = modelMatrix;
      #ifdef USE_INSTANCING
        sM = modelMatrix * instanceMatrix;
      #endif
      vSW = (sM * vec4(position, 1.)).xyz; vSN = normalize(mat3(sM) * normal).y; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#include <packing>\nvarying vec3 vSW; varying float vSN; uniform sampler2D snowMap; uniform vec4 snowBox; uniform vec2 snowY; uniform float snowK;'.replace('#include <packing>\n', ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (snowK > 0. && vSN > .45 && vSW.y > -.9) { vec2 q = (vSW.xz - snowBox.xy) / snowBox.zw; float top = snowY.x - texture2D(snowMap, vec2(q.x, 1. - q.y)).r * snowY.y; float on = smoothstep(.34, .14, top - vSW.y) * smoothstep(.45, .72, vSN); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .97, 1.), on * .93 * snowK); }`);
  }; m.customProgramCacheKey = () => 'islandSnow'; m.needsUpdate = true;
}
// hide = [[x, z, 폭, 깊이]] 눈이 안 쌓일 네모 (찍을 때만 하늘에 가림판)
let snowRT = null;
export function bakeSnow(ren, scene, real, hide = []) {
  const X = 74, Z0 = -66, Z1 = 72, TOP = 40, D = 50, rt = (snowRT ||= new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType) })), c = new THREE.OrthographicCamera(-X, X, (Z1 - Z0) / 2, -(Z1 - Z0) / 2, 0, D);
  c.position.set(0, TOP, (Z0 + Z1) / 2); c.up.set(0, 0, -1); c.lookAt(0, 0, (Z0 + Z1) / 2); const hid = []; scene.traverse((o) => { if (o.visible && (o.isPoints || o.isSprite || (o.isMesh && [].concat(o.material).some((m) => m.transparent)))) { hid.push(o); o.visible = false; } });
  // 색은 필요 없으니 가벼운 재질 하나로 (진짜 재질로 찍으면 빛 없는 셰이더를 전부 새로 준비하느라 멈칫함)
  const S = new THREE.Scene(), up = scene.parent, plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); S.overrideMaterial = plain;
  const cover = hide.map(([x, z, w, d]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), plain); m.position.set(x, 36, z); S.add(m); return m; });
  const vis = scene.visible, auto = ren.shadowMap.autoUpdate, need = ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate = ren.shadowMap.needsUpdate = false; if (scene.isScene) { S.children.push(...scene.children); } else { scene.visible = true; S.children.push(scene); } S.matrixWorldAutoUpdate = false; scene.updateMatrixWorld(true); cover.forEach((m) => m.updateMatrixWorld()); void up;
  const prev = ren.getRenderTarget(); ren.setRenderTarget(rt); ren.clear(); ren.render(S, c); ren.setRenderTarget(prev); S.children.length = 0; scene.visible = vis; ren.shadowMap.autoUpdate = auto; ren.shadowMap.needsUpdate = need; cover.forEach((m) => m.geometry.dispose()); hid.forEach((o) => { o.visible = true; });
  real.U.snowMap.value = rt.depthTexture; real.U.snowBox.value.set(-X, Z0, X * 2, Z1 - Z0); real.U.snowY.value.set(TOP, D); real.U.snowK.value = 1;
}
