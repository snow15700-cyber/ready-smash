// ❄️ 내 집 바깥 = 겨울 마을 (docs/dev/village.md 12장)
// 마을은 '따로 그리는 장면': 같은 화면에 마을을 먼저, 집을 그 위에 겹쳐 그림(깊이는 같이 씀) → 방 조명과 마을 조명이 서로 안 섞이고, 마을 그림자는 한 번만 계산.
// 집은 제자리(0,0)에 두고 카메라만 마을 좌표로 옮겨서 봄 → 걷기·가구·손님 자리 계산은 그대로.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildWinterVillage, snowfall, Pile } from '../village/build.js';
import { liteHouse } from '../village/liteHouse.js';
import { makeSky } from '../village/sky.js';
import { TOON } from '../../outfits.js';
import { HOUSE_PLANS } from './plans.js';

const FLOOR = 0.2; // 집 바닥이 땅보다 높은 만큼 (이웃 집 받침과 같음)
export const HOME_LOT = ['1-5', '2-5', '3-4']; // 집 크기(원룸·투룸·쓰리룸)마다 내 땅 번호 (map.js LOTS) — 나중에 멀티플레이면 사람마다 다르게
const BUDGET = 14; // 한 장면에 마을 짓기에 쓰는 시간(ms)

/* → Promise<{ setTime(kind, now), tick(now, dt), draw(ren, camera), scene, … }> · alive() = false면 짓다가 그만둠(null) */
export async function buildHomeWinter(planId, start, alive = () => true) {
  const plan = HOUSE_PLANS.find((p) => p.id === planId) || HOUSE_PLANS[0], mine = { lot: HOME_LOT[(plan.size || 1) - 1], id: plan.id };
  const scene = new THREE.Scene(), sky = makeSky(scene, start), snow = snowfall(); scene.add(snow);
  const job = buildWinterVillage(scene, mine);
  let r = job.next();
  while (!r.done) {
    const t = performance.now();
    while (!r.done && performance.now() - t < BUDGET) r = job.next();
    if (r.done) break;
    await new Promise((f) => setTimeout(f, 0)); // rAF가 아니라서 창이 가려져 있어도 계속 지음
    if (!alive()) return null;
  }
  const world = r.value;
  // 내 집 그림자: 눈에는 안 보이고 눈밭에 그림자만 드리우는 가벼운 집
  { const P = new Pile(); liteHouse(P, 'm', plan.id, world.home, { seed: 1, withGarage: true });
    const g = mergeGeometries(P.k.get('m')); for (const l of P.k.values()) l.forEach((q) => q.dispose());
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); o.castShadow = true; o.matrixAutoUpdate = false; scene.add(o); }
  // 🚶 밖에 나갔을 때 보는 내 집: 이웃 집과 같은 가벼운 겉모습 (안에 있을 땐 진짜 집을 그리므로 숨김)
  const shell = new THREE.Group(); shell.visible = false; scene.add(shell);
  { const P = new Pile(); liteHouse(P, 'm', plan.id, world.home, { seed: 1, withGarage: true });
    for (const [k, gs] of P.k) { const o = new THREE.Mesh(mergeGeometries(gs), k === 'glow' ? world.glow : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); gs.forEach((q) => q.dispose()); o.receiveShadow = k !== 'glow'; o.matrixAutoUpdate = false; shell.add(o); } }
  sky.bind(world);
  // 집 좌표 → 마을 좌표
  const toVillage = world.home.clone().multiply(new THREE.Matrix4().makeTranslation(0, FLOOR, 0)).multiply(new THREE.Matrix4().makeRotationY(-world.homeYaw));
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const size = new THREE.Vector2();
  return {
    scene, world, sky, shell, toVillage, cam, camFar: 900,
    setTime: (kind, now) => { if ((kind || 'day') !== sky.kind) sky.setTime(kind, now); },
    tick(now, dt) { sky.tick(dt, now); },
    draw(ren, camera, now) {
      camera.updateMatrixWorld();
      cam.matrixWorld.multiplyMatrices(toVillage, camera.matrixWorld); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      cam.position.setFromMatrixPosition(cam.matrixWorld);
      const px = ren.getDrawingBufferSize(size).y / 700; snow.tick(now, cam, px); world.smoke.tick(now, px);
      ren.render(scene, cam);
    },
    // 밖에 있을 때: 카메라가 이미 마을 좌표
    drawOut(ren, camera, now) { const px = ren.getDrawingBufferSize(size).y / 700; snow.tick(now, camera, px); world.smoke.tick(now, px); ren.render(scene, camera); },
    dispose() {
      sky.sun.shadow.map?.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); } }); // 만화 단계 그림(gradientMap)은 같이 쓰는 것이라 그대로
    },
  };
}
