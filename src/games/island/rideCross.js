// 🌉 섬을 몰다가 그대로 다리로 → 바다 안개 → 겨울 마을 (docs/dev/plaza/redesign.md '섬 드라이브' 4단계)
//  차는 하던 대로 달리고(내 차 drive.js 'cross' · 친구 차 rideOthers.js), 여기는 안개와 카메라만: 안개·고정 카메라·막에 놓을 차 사진 = village/crossing.js 그대로
//  다 짙어지면 end('gone') → 집·마을을 여는 쪽(home/plazaHome.js)이 막을 덮고 이어 감
import { world } from '../../ui/state.js';
import { farGate } from '../village/farVillage.js';
import { MIST_IN, SHAPE, camPull, createHaze, crossCam, onNextDraw, snapCar } from '../village/crossing.js';
import { GATE } from './rideWay.js';

const LATE = 5; // 초: 친구 차 소식이 끊겨도 이만큼 뒤엔 안개로

/* o = { groups() → [차, 탄 사람들…] (첫 번째가 차), end(why), done()(다 끝남: 차·카메라 되돌리기) } */
export function createCross(o) {
  const haze = createHaze(world.scene, SHAPE.plaza, [-1, 0, -GATE[0]], () => groups); let groups = o.groups(), mist = 0, t = 0, over = false, dead = false, last = 0;
  const end = (why) => { if (!over) { over = true; o.end(why); } };
  return {
    get pull() { return camPull(mist); }, get night() { return farGate.night.value; }, frame() {}, go() {},
    after(cam) { // 광장 카메라가 자리를 잡은 바로 뒤 (plazaView.js setRide after)
      if (dead) return; const now = performance.now(), dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; t += dt;
      const g = o.groups(); if (g.length) groups = g; const c = groups[0];
      if (c.position.x < GATE[0] || t > LATE) mist = Math.min(1, mist + dt / MIST_IN);
      haze.set(mist, farGate.night.value); crossCam(cam, c, camPull(mist)); if (mist >= 1) end('gone');
    },
    snap: () => snapCar(world.renderer, world.scene, world.camera, groups, (grab) => onNextDraw(world.renderer, world.scene, world.camera, grab)),
    cut: () => end('cut'),
    dispose() { if (dead) return; dead = true; end('cut'); haze.dispose(); o.done(); },
  };
}
