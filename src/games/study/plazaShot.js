// 🪟 독서실 창밖 = 지금 광장을 그대로 찍음 (docs/dev/study.md 2-1): 진짜 시각·날씨·연말 장식. 섬을 따로 짓지 않아 가볍고, 광장과 늘 같은 모습
// 독서실에 있는 동안 광장은 멈춰 있으므로(main.js cover-on) 사람·차·떨어지는 눈만 잠깐 숨기고 찍은 뒤 되돌림
import * as THREE from 'three';
import { SEA_Y } from '../../campusLayout.js';
import { clearGrade, GU } from '../../plazaGrade.js';
import { SEASON_WINTER } from '../../xmas/flag.js';
import { plazaApi } from '../../ui/plazaAddons.js';
import { nearPlaza } from './nearPlaza.js';

// 지금 하늘 → 독서실 빛(낮·노을·밤)과 날씨, 그리고 '다시 찍을 만큼 바뀌었나'를 보는 숫자들
export function skyNow(world) {
  const S = plazaApi.skyBox(), at = world.camera.position.clone(); S.snap(); S.update(performance.now() / 1000); clearGrade(); world.camera.position.copy(at); const L = S.look, { phase, wx } = S.state;
  return { time: phase === 'night' || phase === 'evening' ? 'night' : phase === 'sunset' ? 'dusk' : 'day', wx: wx === 'cloudy' ? 'cloudy' : wx, phase, mark: [L.hi / 1.6, L.si / 2.6, L.glow, L.stars] };
}
export const moved = (a, b) => a.wx !== b.wx || a.time !== b.time || a.mark.some((v, i) => Math.abs(v - b.mark[i]) > 0.16);

export function plazaShot(world) {
  const { scene, renderer: ren } = world, plaza = world.plaza, view = plazaApi.view, sun = scene.children.find((o) => o.isDirectionalLight); let keep = null, grade = null, near = null; const tiny = new THREE.WebGLRenderTarget(8, 8);
  const rgb = (c) => ['r', 'g', 'b'].map((q) => [c, q]), hemi = scene.children.find((o) => o.isHemisphereLight), refs = [...rgb(hemi.color), ...rgb(hemi.groundColor), [hemi, 'intensity'], ...rgb(sun.color), [sun, 'intensity'], ...rgb(scene.fog.color), [scene.fog, 'near'], [scene.fog, 'far'], ...[GU.a, GU.s, GU.h].flatMap((v) => ['x', 'y', 'z', 'w'].filter((q) => typeof v[q] === 'number').map((q) => [v, q])), ...plaza.glow.map((m) => [m, 'emissiveIntensity']), ...plaza.halos.map((h) => [h.material, 'opacity'])];
  const bias = [sun.shadow.bias, sun.shadow.normalBias]; let from = null, to = null, real = null; const read = () => refs.map(([o, q]) => o[q]);
  return {
    scene, enc: true, sea: SEA_Y, flurry: SEASON_WINTER,
    get near() { return near; },
    async ready() { near ||= await nearPlaza(world, new Set([view.root, ...plazaApi.skyBox().falls])); },
    // 창 앞 모형의 빛 = 사진을 찍을 때의 값 그대로 (하늘을 다시 봐도 안 튐), 다시 찍어 겹치는 동안은 앞 사진 값에서 k만큼 넘어감
    tone(k) { real = read(); const a = from && k < 1 ? from : to; refs.forEach(([o, q], i) => { o[q] = a[i] + (to[i] - a[i]) * k; }); },
    untone() { refs.forEach(([o, q], i) => { o[q] = real[i]; }); clearGrade(); },
    begin() {
      if (keep) return; const sh = sun.shadow.camera; keep = { hid: [], sh: [sh.left, sh.right, sh.top, sh.bottom, sh.near, sh.far], pr: plaza.root.visible, auto: ren.shadowMap.autoUpdate, sun: sun.position.clone(), to: sun.target.position.clone() };
      for (const o of [view.root, ...plazaApi.skyBox().falls, ...scene.children.filter((q) => q !== plaza.root && !q.isLight && q !== sun.target)]) if (o.visible) { keep.hid.push(o); o.visible = false; } // 사람·차·고양이·탁구 물건
      plaza.root.visible = true;
    },
    set(time, wx, at) { // 하늘·물·불빛을 찍는 자리에 맞춤 + 그림자를 섬 전체로
      const c = world.camera, p = c.position.clone(), q = c.quaternion.clone(); c.position.copy(at); c.lookAt(at.x, at.y - 4, at.z + 20); c.updateMatrixWorld(); const S = plazaApi.skyBox(); S.snap(); S.update(performance.now() / 1000); grade = { ...GU.a, z: 0 }; GU.a.z = 0; from = to; to = read(); clearGrade(); c.position.copy(p); c.quaternion.copy(q); c.updateMatrixWorld();
      for (const o of plazaApi.skyBox().falls) if (o.visible) { keep.hid.push(o); o.visible = false; } if (plaza.island) plaza.island.visible = true;
      sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.16; // 그림자 그림을 섬 전체로 넓혀 한 칸이 커지므로 띄움(안 그러면 지붕에 점무늬). 나갈 때 되돌림
      const d = sun.position.clone().sub(sun.target.position).normalize(), sh = sun.shadow.camera; sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld(); sun.position.copy(d).multiplyScalar(130); sun.updateMatrixWorld(); Object.assign(sh, { left: -78, right: 78, top: 78, bottom: -78, near: 1, far: 300 }); sh.updateProjectionMatrix();
      ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; const was = ren.getRenderTarget(), c2 = c.clone(); c2.position.copy(at); c2.lookAt(at.x, 200, at.z); ren.setRenderTarget(tiny); ren.render(scene, c2); ren.setRenderTarget(was); near.cut(); // 그림자는 가까운 건물까지 다 있을 때 한 번 (하늘만 보며 그려서 가벼움)
    },
    on() { ren.shadowMap.autoUpdate = ren.shadowMap.needsUpdate = false; Object.assign(GU.a, grade); },
    off() { clearGrade(); },
    end() {
      if (!keep) return; near.back(); for (const o of keep.hid) o.visible = true; plaza.root.visible = keep.pr; const sh = sun.shadow.camera; [sh.left, sh.right, sh.top, sh.bottom, sh.near, sh.far] = keep.sh; sh.updateProjectionMatrix(); sun.position.copy(keep.sun); sun.target.position.copy(keep.to); sun.target.updateMatrixWorld(); ren.shadowMap.autoUpdate = keep.auto; ren.shadowMap.needsUpdate = false; keep = null; // 그림자 그림은 그대로 둠 (창 앞 건물이 씀) — 광장으로 나갈 때 다시 그림(studyView.js dispose)
    },
    dispose() { [sun.shadow.bias, sun.shadow.normalBias] = bias; near?.dispose(); tiny.dispose(); },
  };
}
