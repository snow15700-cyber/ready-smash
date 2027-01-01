// 🏗️ 새 광장 섬 — 실제 게임 광장으로 짓기 (docs/dev/plaza/redesign.md). campusBuild.js buildCampus와 같은 것을 돌려줌
// 하늘·날씨·밤낮은 지금 게임 것(plazaSky.js) 그대로, 합치기·그림자는 scene.js setPlaza가 함
import { makeOps } from './ops.js';
import * as THREE from 'three';
import { FAR_ON, buildFarBridge, buildFarVillage } from '../village/farVillage.js';
import { makeDolphins, makeSea } from '../../campusFx.js';
import { FOUNTAIN, PITCH, SEA_CALM, SEA_Y, TABLE_SPOTS } from '../../campusLayout.js';
import { PLAZA } from '../../arena-plaza.js';
import { SEASON_WINTER, SEASON_XMAS } from '../../xmas/flag.js';
import { buildXmasTree } from '../../xmas/tree.js';
import { buildIsland } from './build.js';
import { buildIsleLights } from './lights.js';
import { REAL, bakeSnow } from './real.js';
import { PAD } from './nav.js';
import { WAY, openRoom } from './roads.js';
import { coverSolids, makePiles } from '../stealth/piles.js';
import { makeRoom } from '../village/roadRoom.js';
import { ISLE_SNOW } from './snowMap.js';
import { SK, SKIN, bakeSkin } from './skin.js';
import { lite } from '../../plazaLook.js';

export function buildIsleCampus() {
  const root = new THREE.Group(), anim = [];
  const tree = SEASON_XMAS ? buildXmasTree(anim) : null; // 🎄 12/31까지 분수 자리에 트리
  const w = buildIsland(root, SEASON_WINTER ? 'winter' : 'green', { anim, noFountain: !!tree });
  if (tree) { tree.group.position.set(FOUNTAIN[0], 0, FOUNTAIN[1]); root.add(tree.group); }
  for (const o of w.root.children) if (o !== w.real.root) o.userData.noBake = true; // 이미 한 덩어리
  const sea = makeSea(SEA_Y, { calm: SEA_CALM }); sea.group.name = 'sea'; if (SKIN) sea.group.traverse((o) => { o.renderOrder = 0.5; }); root.add(sea.group); anim.push(sea.update); // 물가가 가까워 물결을 낮게
  const dolphins = makeDolphins(SEA_Y); dolphins.group.name = 'dolphins'; root.add(dolphins.group); anim.push(dolphins.update);
  if (FAR_ON) { const far = buildFarVillage(); root.add(far, buildFarBridge()); if (far.userData.tick) anim.push(far.userData.tick); } // 바다 건너 겨울 마을 + 돌다리
  let lanterns = []; if (SEASON_WINTER) { const lt = buildIsleLights(w, anim); lanterns = lt.dots; root.add(lt.root); w.solids.push(...lt.solids); } // 💡 줄전구 · 빛 터널 · 길가 랜턴
  const piles = makePiles(); piles.name = 'piles'; root.add(piles); w.solids.push(...coverSolids); // 📦 짐더미 7곳 (잠입 놀이의 숨을 곳)
  // 찻길 차 · 굴뚝 연기
  w.cars.group.userData.dyn = true; let was = null; anim.push((t) => { w.cars.tick(Math.min(0.1, Math.max(0, t - (was ?? t)))); was = t; });
  PLAZA.isle = w; // 섬 드라이브(plazaRide.js)가 찻길 차를 씀
  const px = () => Math.min(devicePixelRatio, 2) * (innerHeight / 700); anim.push((t) => w.smoke.tick(t, px())); w.smoke.userData.dyn = true;
  // 밤: 창·등 색, 바닥 빛, 등불 번짐
  const day = SKIN ? new THREE.Color(1.0, 0.92, 0.80) : new THREE.Color(0.6, 0.86, 1.25), night = new THREE.Color(1.06, 1.02, 0.98), sd = new THREE.Color(1, 1, 1), sn = new THREE.Color(0.55, 0.62, 0.85), c = new THREE.Color();
  w.root.userData.nightFx = (k) => { w.glow.color.copy(day).lerp(night, Math.min(1, k * 2)); w.pool.visible = w.halo.visible = k > 0.02; w.pool.material.opacity = Math.min(1, k * 1.15); w.halo.material.opacity = k; w.smoke.tint(c.copy(sd).lerp(sn, k)); if (SKIN) { SK.skNight.value = k; w.pool.visible = false; SK.skFine.value = lite.step >= 3 ? 0 : 1; } };
  w.ops = makeOps(w); // 📦 잠입 놀이의 밤: 가로등 절반·길가 랜턴 끄기
  w.root.userData.nightFx(0); PLAZA.nav.add(w.solids); openRoom(makeRoom(WAY, () => 2.4, (x, z) => PLAZA.nav.solid(x, z, PAD))); // 🚗 찻길 옆으로 나갈 수 있는 폭
  // 눈 안 쌓이는 자리(탁구대·축구장): 위에서 찍을 때만 가려 둠
  const hide = [...TABLE_SPOTS, w.L.kim].map(([x, z]) => [x, z, 3.2, 2]); hide.push([(PITCH.x0 + PITCH.x1) / 2, (PITCH.z0 + PITCH.z1) / 2, 9, 18.6]);
  const shops = ['gacha', 'closet', 'fame', 'bakery', 'museum', 'realestate', 'furniture', 'truck'].map((k) => { const [x, z, tx, tz] = w.L.put[k], [bw, bd] = REAL[k].box; return [x, z, Math.atan2(tx - x, tz - z), bw, bd, { gacha: [1.8, 2.5, 2.4], closet: [1.8, 2.5, 2.4], fame: [1.8, 2.5, 2.4], bakery: [1.8, 2.5, 2.4], realestate: [1.35, 1.7, 0], furniture: [0.9, 2.8, 0] }[k]]; }); // 끝 = 진열장 자리 [앞, 반 폭, 오른쪽]
  const after = (ren) => { PLAZA.nav.warm(); /* 걷기 지도를 준비 화면 동안 미리 (안 그러면 바닥을 처음 누를 때 0.15초 멈춤, 12/26 사용자 노트북) */ if (SEASON_WINTER) { bakeSnow(ren, root, w.real, hide); if (SKIN) bakeSkin(ren, { snow: ISLE_SNOW, ...w.skin, lamps: w.lampsAt, shops, dots: lanterns }); } };
  // plazaSky가 눈 올 때 하얗게 바꾸는 바닥 (새 섬 땅은 처음부터 눈 색 → 빈 것)
  const none = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ transparent: true })); none.visible = false; none.userData.noBake = true; root.add(none);
  root.traverse((o) => { if (o.isMesh && !([].concat(o.material)[0].transparent) && !o.userData.noCast) o.receiveShadow = true; });
  return { root, anim, dolphins, ground: none, snowLayer: none, xmasTree: tree, after, isle: w };
}
