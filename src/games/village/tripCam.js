// 🎥 광장에서 차로 떠날 때 카메라 (docs/dev/village.md 26-14): 타도 보던 시점 그대로 → 차가 유턴하기 시작하면 같이 움직여 → 유턴이 끝날 때 차 뒤
//  · 유턴 중에는 차 꽁무니를 바로 쫓지 않음(시작할 때 차 뒤 = 차고 안) → '다 돈 뒤의 차 뒤'(늘 동쪽)로, 차를 가로지르지 않게 차 둘레를 돌아서 감
//  · 예외: 1인칭·많이 확대 = 보던 쪽 그대로 뒤로 물러남 · 차고가 화면 밖 = 자리는 그대로, 고개만 돌림 · 차고에 가려 안 보임 = 길 건너 자리
import * as THREE from 'three';
import { adiff } from './roadNet.js';

const NEAR = 6.6, BACK = 8, D = 6.4; // 나와 이보다 가까우면 물러남 · 물러나는 거리 · 차 뒤 거리
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* from = { pos, look }(탈 때 카메라) · me = [x, z](내가 선 곳) · g = { door: [x, z], eye: [x, y, z](길 건너 자리) } */
export function leaveCam(cam, from, me, g) {
  const pos = from.pos.clone(), look = from.look.clone(), [dx, dz] = g.door, v = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const dir = look.clone().sub(pos).setY(0); if (dir.lengthSq() < 1e-6) dir.set(-1, 0, 0); dir.normalize();
  if (Math.hypot(pos.x - me[0], pos.y - 1.1, pos.z - me[1]) < NEAR) { const p = clamp(Math.asin(clamp((pos.y - look.y) / (pos.distanceTo(look) || 1), -1, 1)), 0.32, 0.8); look.set(me[0], 1.1, me[1]); pos.copy(look).addScaledVector(dir, -BACK * Math.cos(p)); pos.y += BACK * Math.sin(p); }
  if (pos.x < dx && Math.abs(pos.z - dz) < 3.6) { pos.set(...g.eye); look.set(dx, 0.9, dz); } // 차고 뒤·지붕 위
  else { // 셔터와 도는 자리가 화면에 다 들어오나
    const c = cam.clone(); c.position.copy(pos); c.lookAt(look); c.updateMatrixWorld(true);
    if ([[dx, dz], [dx + 3, dz]].some(([x, z]) => { v.set(x, 0.8, z).project(c); return v.z > 1 || Math.abs(v.x) > 0.9 || Math.abs(v.y) > 0.9; })) look.set(dx + 1.5, 0.9, dz);
  }
  let side = null; // 차에서 본 카메라 쪽 각 − 차 뒤쪽 각 (−π~π를 넘어도 이어지게)
  return {
    hold: { pos, look }, eye, aim,
    // c = 차 자리 · y = 바닥 높이 · u = 유턴을 얼마나 했나(0~1) · t = 장면이 시작된 뒤(초)
    tick(dt, c, y, u, t) {
      if (u <= 0) { eye.copy(pos); aim.copy(look); } else {
        const bx = D, bz = -1.5 * ss((c.x + D + 53) / 4), a1 = Math.atan2(bz, bx), hx = pos.x - c.x, hz = pos.z - c.z, raw = adiff(Math.atan2(hz, hx), a1); // −1.5 = 길 옆 가로등이 앞을 가리지 않게 조금 북쪽으로
        side = side === null ? raw : side + adiff(raw, side);
        const k = ss(u), a = a1 + side * (1 - k), r0 = Math.hypot(hx, hz), r = r0 + (Math.hypot(bx, bz) - r0) * k;
        v.set(c.x + Math.cos(a) * r, pos.y + (y + 2.7 - pos.y) * k, c.z + Math.sin(a) * r); eye.lerp(v, 1 - Math.exp(-dt * 6));
        const q = ss(u * 3); v.set(c.x - 2.2 * k, y + 0.9 + 0.3 * k, c.z); v.lerpVectors(look, v, q); aim.lerp(v, 1 - Math.exp(-dt * 12));
      }
      const e = ss(t / 0.75); cam.position.lerpVectors(from.pos, eye, e); cam.lookAt(v.lerpVectors(from.look, aim, e)); return e;
    },
  };
}
