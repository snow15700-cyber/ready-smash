// 🪟 시안 페이지(/study-mock.html)용 창밖: 따로 지은 섬을 낮·노을·밤 × 맑음·눈·비로 (게임은 plazaShot.js가 진짜 광장을 찍음)
import * as THREE from 'three';
import { makeSky } from '../village/sky.js';
import { buildIsland } from '../island/build.js';
import { bakeSnow } from '../island/real.js';

export function islandShot(ren) {
  const scene = new THREE.Scene(), sky = makeSky(scene, 'dusk'); Object.assign(sky.sun.shadow.camera, { left: -82, right: 82, top: 70, bottom: -74 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(0, 0, 0); sky.sun.shadow.mapSize.set(2048, 2048);
  const world = buildIsland(scene, 'winter'); world.root.updateMatrixWorld(true); bakeSnow(ren, scene, world.real); sky.bind(Object.create(world, { skin: { value: null } })); world.cars.group.visible = false;
  const dome = scene.children.find((o) => o.name === 'vill-sky' && o.material?.vertexColors), domeSky = dome.material, domeFlat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }); let wx = 'clear';
  function weather() { // 하늘·빛 숫자에 날씨를 얹음
    for (const o of scene.children) if (o.name === 'vill-sky' && o !== dome) o.visible = wx === 'clear' && sky.kind === 'night';
    if (wx !== 'clear') { const g = scene.fog.color, l = g.r * 0.3 + g.g * 0.5 + g.b * 0.2, k = wx === 'snow' ? 0.92 : 0.7; sky.sun.intensity *= wx === 'snow' ? 0.35 : 0.12; sky.hemi.intensity *= wx === 'snow' ? 1 : 0.82; g.lerp(new THREE.Color(l * 0.96, l, l * 1.07), 0.75).multiplyScalar(k); scene.fog.near *= 0.3; scene.fog.far *= wx === 'snow' ? 0.42 : 0.5; }
    dome.material = wx === 'clear' ? domeSky : domeFlat; domeFlat.color.copy(scene.fog.color); scene.background.copy(scene.fog.color);
  }
  return {
    scene, sea: -1.2,
    async ready(cam) { await world.real.ready; this.set('dusk', 'clear'); const sk = scene.children.filter((o) => o.name === 'vill-sky'), vis = sk.map((o) => o.visible); sk.forEach((o) => { o.visible = true; }); await ren.compileAsync(scene, cam); sk.forEach((o, i) => { o.visible = vis[i]; }); },
    set(time, w) { wx = w; sky.setTime(time, true); weather(); const night = world.halo.visible ? Math.min(1, world.halo.material.opacity * 1.15) : 0; world.real.night(night); world.farPic?.userData.nightFx(night); world.real.tick(3); world.water.tick(3, night); world.smoke.tick(3, 3); sky.sun.shadow.needsUpdate = true; },
  };
}
