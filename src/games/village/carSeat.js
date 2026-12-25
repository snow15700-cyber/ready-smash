// 🚗 운전석에 앉히기 (village.md 26장): 캐릭터 몸에 핸들을 붙여 두 손으로 잡게 하고, 차가 움직이는 대로 따라 앉힘 — 마을 운전(carDrive.js)·광장 출발 장면(plazaDrive.js)이 같이 씀
import * as THREE from 'three';
import { DRIVER_K, PARK_K } from './carMesh.js';
const K = PARK_K, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createSeat(me) {
  const wheel = new THREE.Group(), tv = new THREE.Vector3(), eye = new THREE.Vector3(); let foot = [0, 0, 0], tall = 1.35, car = null, seatNo = 0, turnNow = 0, inside = false; // wheel = 핸들 (캐릭터 몸에 붙음, 손이 잡음)
  { const m = new THREE.MeshToonMaterial({ color: 0x23262d }); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 22), m), new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.02), m)); wheel.position.set(0, 0.76, -0.37); wheel.rotation.order = 'YXZ'; }
  const paddle = (on) => { const m = me.paddleModel; if (m) m.visible = on; if (me.handle) me.handle.visible = on && !m; if (me.blade) me.blade.visible = on && !m; };
  return {
    eye, get foot() { return foot; }, get tall() { return tall; },
    on(c, i = 0) { // i = 자리 (0 = 운전석, 1~ = 친구 자리: 핸들 없음)
      car = c; seatNo = i; const b = new THREE.Box3(), q = new THREE.Box3(); me.group.updateMatrixWorld(true); // 앉은 키 = 모자까지 (너무 큰 것은 지붕 위로)
      me.body.traverse((m) => { if (m.isMesh && m.visible && m.geometry.attributes.position && !m.material.transparent) { q.setFromObject(m, false); if (!q.isEmpty()) b.union(q); } });
      tall = clamp((b.isEmpty() ? 1.35 : b.max.y - me.group.position.y) / me.group.scale.y, 1.3, 1.6); foot = car.seat(tall, i);
      paddle(false); if (i) return; me.body.add(wheel); const h = me.hands;
      if (h) { h.gripPaddleIn(wheel, 0.15, 0.02, 0.01); h.holdIn(wheel, -0.15, 0.02, 0.01); }
    },
    off(yaw) {
      const h = me.hands; if (h) { if (h.paddleHeld === wheel) h.releasePaddle(); if (h.holding === wheel) h.release(); }
      wheel.removeFromParent(); paddle(true); me.group.scale.setScalar(1); me.group.rotation.set(0, yaw, 0); if (inside) car.inside(false); inside = false; car = null;
    },
    steer(turn) { turnNow = turn; wheel.rotation.set(-0.42, 0, clamp(turn * 1.9, -1.1, 1.1)); },
    place(pitch, yaw, lean, fp, now = null) { // 차 그림을 옮긴 뒤 부름 (fp = 1인칭인가 → 유리 맑게 · null = 유리는 그대로) · now = { show(차 안을 보이나), speed 0~1, night } — 내 자리만
      if (now) car.inside((inside = now.show), me.hands?.off?.material.color.getHex() ?? 0xffffff, now.speed, turnNow, now.night, seatNo);
      const G = me.group, F = car.body(seatNo) || foot, E = now && car.eye(seatNo); tv.set(...F).applyMatrix4(car.tilt.matrixWorld); G.position.copy(tv); G.scale.setScalar(K * DRIVER_K); G.rotation.order = 'YXZ'; G.rotation.set(pitch, yaw, -lean); me.body.position.y = 0; me.body.rotation.set(0, 0, 0);
      (E ? eye.set(...E) : eye.set(foot[0], foot[1] + 1.2 * DRIVER_K, foot[2])).applyMatrix4(car.tilt.matrixWorld); if (fp !== null) car.glass.opacity = (fp ? 0.1 : car.glassA) * car.alpha;
    },
    dispose() { wheel.children.forEach((m) => m.geometry.dispose()); },
  };
}
