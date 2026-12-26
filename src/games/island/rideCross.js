// 🌉 섬을 몰다가 그대로 다리로 → 바다 안개 → 겨울 마을 (docs/dev/plaza/redesign.md '섬 드라이브' 4단계)
//  차는 하던 대로 달리고(내 차 drive.js 'cross' · 친구 차 rideOthers.js), 여기는 안개와 카메라만: 안개·고정 카메라·막에 놓을 차 사진 = village/crossing.js 그대로
//  돌아올 때(back)는 거꾸로: 다리 위 안개 속에 세워 두고 → go() 안개가 걷히며 달려 들어옴 → end('home') 뒤 그대로 직접 운전
//  다 짙어지면 end('gone') → 집·마을을 여는 쪽(home/plazaHome.js)이 막을 덮고 이어 감
import * as THREE from 'three';
import { world } from '../../ui/state.js';
import { farBridgeAt, farGate } from '../village/farVillage.js';
import { MIST_IN, MIST_OUT, SHAPE, camPull, createHaze, crossCam, onNextDraw, snapCar } from '../village/crossing.js';
import { GATE } from './rideWay.js';

const LATE = 5; // 초: 친구 차 소식이 끊겨도 이만큼 뒤엔 안개로

/* o = { groups() → [차, 탄 사람들…] (첫 번째가 차), end(why), done(why)(다 끝남: 차·카메라 되돌리기), back(돌아오는 길인가), settled()(돌아온 차를 이제 직접 모나), onGo(), ready() → 차가 준비됐나 } */
export function createCross(o) {
  const stand = new THREE.Object3D(); { const x = GATE[0] - 14, [, y, z] = farBridgeAt(x); stand.position.set(x, y, z); stand.rotation.y = -Math.PI / 2; stand.updateMatrixWorld(true); } // 친구 차를 기다리는 동안 카메라가 볼 자리
  const haze = createHaze(world.scene, SHAPE.plaza, [-1, 0, -GATE[0]], () => groups); let groups = [stand], mist = o.back ? 1 : 0, t = 0, over = '', dead = false, last = 0, going = false;
  const end = (why) => { if (!over) { over = why; o.end(why); } };
  return {
    get pull() { return camPull(mist); }, get night() { return farGate.night.value; }, get over() { return over; }, frame() {}, hold() {}, ready: () => o.ready?.() ?? true,
    go() { if (dead || over) return; going = true; o.onGo?.(); },
    after(cam) { // 광장 카메라가 자리를 잡은 바로 뒤 (plazaView.js setRide after)
      if (dead) return; const now = performance.now(), dt = last ? Math.min(0.2, (now - last) / 1000) : 0; last = now; t += dt;
      const g = o.groups(); if (g.length) groups = g; const c = groups[0];
      if (o.back) mist = Math.max(0, mist - (going ? dt / MIST_OUT : 0));
      else if (c.position.x < GATE[0] || t > LATE) mist = Math.min(1, mist + dt / MIST_IN);
      haze.set(mist, farGate.night.value); crossCam(cam, c, camPull(mist)); if (o.back) { if (going && !mist && o.settled()) end('home'); } else if (mist >= 1) end('gone');
    },
    snap: () => snapCar(world.renderer, world.scene, world.camera, groups, (grab) => onNextDraw(world.renderer, world.scene, world.camera, grab)),
    cut: () => end('cut'),
    dispose() { if (dead) return; dead = true; end('cut'); haze.dispose(); o.done(over); },
  };
}
