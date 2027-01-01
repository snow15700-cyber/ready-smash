// ❄️ 내 집 바깥 = 겨울 마을 (docs/dev/village.md 12장)
// 마을은 '따로 그리는 장면': 같은 화면에 마을을 먼저, 집을 그 위에 겹쳐 그림(깊이는 같이 씀) → 방 조명과 마을 조명이 서로 안 섞이고, 마을 그림자는 한 번만 계산.
// 집은 제자리(0,0)에 두고 카메라만 마을 좌표로 옮겨서 봄 → 걷기·가구·손님 자리 계산은 그대로.
import { LOOK } from '../village/facade.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWinterVillage, snowfall, brighten, Pile } from '../village/build.js';
import { liteHouse, readPlan, GARAGE_DX } from '../village/liteHouse.js';
import { parkedCar } from '../village/carMesh.js';
import { createClubLive } from '../village/clubLive.js';
import { buildTipBooks } from '../village/tipBooks.js';
import { createSkyStars } from '../stars/skyStars.js';
import { scopeBox } from '../stars/villageScope.js';
import { makeSky } from '../village/sky.js';
import { LOTS } from '../village/map.js';
import { TOON } from '../../outfits.js';
import { HOUSE_PLANS } from './plans.js';
import { homeStep, onHomeStep } from './homeLite.js';
import { INK, QUIET, worldText } from '../../quietTag.js';

const FLOOR = 0.2; // 집 바닥이 땅보다 높은 만큼 (이웃 집 받침과 같음)
export const HOME_LOT = ['1-5', '2-5', '3-4']; // 집 크기(원룸·투룸·쓰리룸)마다 내 땅 번호 (map.js LOTS) — 모델 하우스·땅 번호를 모를 때만. 보통은 서버가 준 땅(150)
export const goodLot = (lot, house) => typeof lot === 'string' && LOTS.some((l) => l.id === lot) && HOUSE_PLANS.some((p) => p.id === house) && lot[0] === house[0]; // 땅 크기 = 집 크기
function plateSprite(text, me) {
  if (QUIET()) { const s = worldText([[text, 44, me ? '#fff6df' : INK, true]], me ? 0.5 : 0.44, me); s.material.depthWrite = false; return s; } // 🌙 PC: 상자 없이 고운바탕, 내 집은 금색 밑줄
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 40px Pretendard, sans-serif'; g.font = F;
  const w = c.width = Math.ceil(g.measureText(text).width) + 48; c.height = 68; g.font = F; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = me ? '#ffd23f' : '#fffaf0'; g.beginPath(); g.roundRect(2, 2, w - 4, 64, 18); g.fill(); g.strokeStyle = '#7a4a2c'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#3a2a1e'; g.fillText(text, w / 2, 36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set((w / 68) * 0.42, 0.42, 1); return s;
}
const BUDGET = 14; // 한 장면에 마을 짓기에 쓰는 시간(ms)

/* → Promise<{ setTime(kind, now), tick(now, dt), draw(ren, camera), scene, … }> · alive() = false면 짓다가 그만둠(null) */
// land.walk = 🏘️ 집 없이 마을만 걷기(광장에서 바로) → 내 집 자리를 비우지 않고 이웃 집으로
// land = { lot, nick, homes: [{lot, house, nick, on}] } — 이 집 땅 · 문패 이름 · 마을 사람들 (village/allot.js) · on = 접속 중(창이 조금 더 밝음)
export async function buildHomeWinter(planId, start, alive = () => true, land = {}) {
  const plan = HOUSE_PLANS.find((p) => p.id === planId) || HOUSE_PLANS[0], mine = land.walk ? null : { lot: goodLot(land.lot, plan.id) ? land.lot : HOME_LOT[(plan.size || 1) - 1], id: plan.id };
  const owners = new Map((land.homes || []).filter((h) => h && goodLot(h.lot, h.house) && h.lot !== mine?.lot).map((h) => [h.lot, h]));
  const scene = new THREE.Scene(), sky = makeSky(scene, start), snow = snowfall(); scene.add(snow);
  const job = buildWinterVillage(scene, mine, owners);
  let r = job.next();
  while (!r.done) {
    const t = performance.now();
    while (!r.done && performance.now() - t < BUDGET) r = job.next();
    if (r.done) break;
    await new Promise((f) => setTimeout(f, 0)); // rAF가 아니라서 창이 가려져 있어도 계속 지음
    if (!alive()) return null;
  }
  const world = r.value, books = buildTipBooks(world.boxes); scene.add(books.root); world.boxes.push(scopeBox); // 🔭
  if (land.ren) { await world.bake(land.ren, alive); if (!alive()) return null; }
  const fine = () => world.skin?.fine(homeStep() < 3), offFine = onHomeStep(fine); fine(); // 가볍게 3단계↑ = 결·반짝임 끔
  // 내 집 그림자: 눈에는 안 보이고 눈밭에 그림자만 드리우는 가벼운 집
  if (mine) { const P = new Pile(!!world.skin, LOOK); liteHouse(P, 'm', plan.id, world.home, { seed: 1, withGarage: true });
    const g = mergeGeometries(P.k.get('m')); for (const l of P.k.values()) l.forEach((q) => q.dispose());
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); o.castShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
  // 🚶 밖에 나갔을 때 보는 내 집: 이웃 집과 같은 가벼운 겉모습 (안에 있을 땐 진짜 집을 그리므로 숨김)
  const shell = new THREE.Group(); shell.visible = false; scene.add(shell);
  if (mine) { const P = new Pile(!!world.skin, LOOK); liteHouse(P, 'm', plan.id, world.home, { seed: 1, withGarage: true, openGarage: true });
    for (const [k, gs] of P.k) { const o = new THREE.Mesh(mergeGeometries(gs), k === 'glow' ? world.glow : world.skin ? world.mat : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); gs.forEach((q) => q.dispose()); if (k === 'glow' && land.nick) brighten(o.geometry.attributes.color.array); o.receiveShadow = k !== 'glow'; o.matrixAutoUpdate = false; shell.add(o); } }
  // 🚗 열린 차고에 세운 내 차 (처음 나갈 때 만들고, 차를 바꿨으면 다시)
  let carM = null;
  const setCar = (id, lk = 0, ren = null, night = 0) => { // lk = 강화한 모습 (carMesh.js)
    const key = `${id}:${lk}`; if (carM?.userData.key === key) return;
    if (carM) { shell.remove(carM); carM.userData.free(); }
    const { box } = readPlan(plan.id);
    carM = parkedCar(id, lk, ren, night); carM.userData.key = key;
    carM.matrixAutoUpdate = false; carM.matrix.copy(world.home).multiply(new THREE.Matrix4().makeTranslation(box[2] + GARAGE_DX, 0, box[3] - 2.35)); shell.add(carM); carM.visible = carIn;
  };
  let carIn = true; const showCar = (on) => { carIn = on; if (carM) carM.visible = on; }; // 타고 나가 있으면 차고는 빔 (26장)
  // 🪧 문패: 사람이 사는 집 우편함 위에 이름 (가까이 가면 보임)
  const plates = new Map(); // 땅 → 문패
  const plate = (lot, nick, me) => {
    const old = plates.get(lot); if ((old?.userData.nick || '') === (nick || '')) return;
    if (old) { scene.remove(old); old.material.map.dispose(); old.material.dispose(); plates.delete(lot); }
    if (!nick) return;
    const s = plateSprite(`${nick}의 집`, me); s.userData.nick = nick; s.position.copy(world.posts[lot]); s.visible = false; scene.add(s); plates.set(lot, s);
  };
  if (mine && land.nick) plate(mine.lot, land.nick, true);
  // 들어온 뒤 바뀐 것: 문패·불빛은 바로, 집 모양은 다음에 들어올 때 (마을이 한 덩어리라 다시 짓지 않음)
  const setHomes = (homes) => {
    const by = new Map(homes.filter((h) => goodLot(h.lot, h.house) && h.lot !== mine?.lot).map((h) => [h.lot, h]));
    for (const l of LOTS) if (l.id !== mine?.lot) plate(l.id, by.get(l.id)?.nick, false);
    world.setLit([...by.values()].filter((h) => h.on).map((h) => h.lot));
  };
  setHomes(land.homes || []);
  const wish = createSkyStars(585); sky.setWish(wish); // 🌟 소원 별자리
  sky.bind(world); const club = createClubLive(scene); // 🪩 얼음 클럽 (iceclub.md)
  // 집 좌표 → 마을 좌표
  const toVillage = (world.home || new THREE.Matrix4()).clone().multiply(new THREE.Matrix4().makeTranslation(0, FLOOR, 0)).multiply(new THREE.Matrix4().makeRotationY(-(world.homeYaw || 0)));
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const size = new THREE.Vector2();
  return {
    scene, world, sky, club, shell, setCar, showCar, setHomes, plates, toVillage, cam, camFar: 900,
    setTime: (kind, now) => { if ((kind || 'day') !== sky.kind) sky.setTime(kind, now); },
    tick(now, dt, me = null, near = [], h = 700, heat = 0) { sky.tick(dt, now); books.night(world.halo.visible ? world.halo.material.opacity : 0); club.tick(dt, me, near, world.halo.visible ? world.halo.material.opacity : 0, h / 700, heat); }, // me = 밖에 있는 나 · near = 펭귄이 피할 것
    draw(ren, camera, now) {
      camera.updateMatrixWorld();
      cam.matrixWorld.multiplyMatrices(toVillage, camera.matrixWorld); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      cam.position.setFromMatrixPosition(cam.matrixWorld);
      const px = ren.getDrawingBufferSize(size).y / 700; snow.tick(now, cam, px); world.smoke.tick(now, px);
      ren.render(scene, cam);
    },
    // 밖에 있을 때: 카메라가 이미 마을 좌표
    plate: (t) => plateSprite(t, false),
    drawOut(ren, camera, now) { for (const s of plates.values()) { const d = s.position.distanceTo(camera.position); s.visible = d < 26 && d > 2.5; s.material.opacity = Math.min(1, (26 - d) / 5, (d - 2.5) / 2.5); } const px = ren.getDrawingBufferSize(size).y / 700; snow.tick(now, camera, px); world.smoke.tick(now, px); ren.render(scene, camera); },
    dispose() {
      offFine(); wish.dispose(); world.skin?.dispose(); club.dispose(); sky.sun.shadow.map?.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); // 만화 단계 그림(gradientMap)은 같이 쓰는 것이라 그대로
    },
  };
}
