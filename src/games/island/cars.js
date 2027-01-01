// 새 광장 섬 — 외곽 찻길을 도는 차 (보기용, docs/dev/plaza/redesign.md '보기용 차'). 모양 = 09시 차 6종 순정(village/autoBody.js) · 고리 규칙 = traffic.js · 마을 다리 = gateCars.js
//  내 화면에만 있음(소식 0건). 모형은 6대를 미리 만들어 두고 4대가 다님 → 다리로 나간 차 대신 쉬던 차 중 랜덤으로 들어옴 (같은 차가 둘 있지 않음)
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { KINDS, autoBody, pick } from '../village/autoBody.js';
import { GIVE_UP } from '../village/autoPath.js';
import { FAR_ON, farBridgeAt, farGate } from '../village/farVillage.js';
import { createGateCars, fogAt } from './gateCars.js';
import { GATE } from './rideWay.js';
import { createTraffic } from './traffic.js';

const STARTS = [[0, 1], [0.36, 1], [0.2, -1], [0.7, -1]];
export function makeRingCars(Y) {
  const group = new THREE.Group(), T = createTraffic(STARTS), N = createGateCars(T, (x) => farBridgeAt(x)[2]);
  const floor = (x, z) => (x < GATE[0] ? farBridgeAt(x)[1] : PLAZA.heightAt && PLAZA.isle ? PLAZA.heightAt(x, z) + 0.015 : Y(x, z) + 0.1); // 찻길 겉면 = heightAt + 0.01 (잰 값)
  const bodies = KINDS.map((id) => autoBody(id, group, floor)), idle = [...bodies]; let now = 0, all = [], gone = null; // gone = 방금 나간 차 (바로 다시 들어오지 않게)
  const wear = (c, show) => { const B = pick(idle.filter((q) => q !== gone)); idle.splice(idle.indexOf(B), 1); B.hide(); if (show) B.show(); c.B = B; return c; }, off = (B) => { B.hide(); idle.push(gone = B); };
  T.list.forEach((c) => wear(c, true));
  // obs = 피할 것 (사람·내 차): plazaRide.js가 넣어 줌. yaw = 가는 쪽(0 = 북, 광장과 같음)
  const tick = (dt) => {
    now += dt; const night = farGate.night.value, near = (c) => api.obs.some((o) => o.move && Math.hypot(o.x - c.x, o.z - c.z) < 8); // 둘 이상이 달리면(duo) 모두 비킴(보기용 차는 저마다 다른 곳에 있어서) · 남의 차가 다가오면 그 차만 잠깐 사라짐
    T.tick(dt * api.rush, [...api.obs, ...N.block()]);
    if (FAR_ON) {
      const was = N.car, left = N.tick(dt, api.obs, api.hold || api.hush || api.duo); if (left) N.car.B = left.B; else if (N.car && !was) wear(N.car);
      const c = N.car; if (c) {
        if (api.hush || c.stuck > GIVE_UP) c.gone = true;
        c.B.put(c, dt, now, c.gone || api.duo || near(c) ? 0 : fogAt(c.x), night);
        if (c.gone && c.B.alpha <= 0) { off(c.B); N.clear(); } else { const r = N.done(); if (r === 'gone') off(c.B); else if (r) r.B = c.B; }
      }
    }
    for (const c of T.list) c.B.put(c, dt, now, api.duo || near(c) ? 0 : 1, night);
    all = N.car?.B ? [...T.list, N.car] : [...T.list];
  };
  const api = {
    glare(k) { for (const b of bodies) b.car.glare(k); },
    group, get list() { return all; }, tick, push: (c, ...a) => (c === N.car ? N.push(...a) : T.push(c, ...a)), obs: [], duo: false, rush: 1, // rush = 고리를 도는 빠르기 배수 (📦 쉿, 낚시 금지 3편)
    hold: false, hush: false, // 🌉 내가(남이) 다리를 쓰려 함 → 새로 안 오감 · 다리를 건너는 장면 → 다리의 차는 사라짐
    solid: () => all.filter((c) => c.a > 0.6), gate: () => N.gate() && N.car.a > 0.3, debug: { T, N, idle },
  };
  tick(0); return api;
}
