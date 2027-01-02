// 😀 광장 감정표현에서 짝 신화 탁구채를 진짜 소품으로 쓰기 (docs/dev/paddle-myth.md 4장). 동작은 탁구채 파일(katanaPlaza·gunVictory·glovePlaza·keytarPlaza)에
//  광장 캐릭터는 탁구채를 몸에 붙여 들므로(setHold) 그동안만 경기 자리로 옮기고, 처음·끝은 원래 들던 자세와 부드럽게 이음
import * as THREE from 'three';

const MATCH_Z = -0.4, LEAVE = 0.45; // 경기 때 탁구채의 앞뒤 자리(scene.js custom) · 끝날 때 원래 자세로 돌아가는 시간(초)
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), v1 = new THREE.Vector3();
const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// 짝 탁구채를 손에 들고 있으면 { U, at(t, 자세), off() }, 아니면 null (맨손·낚싯대를 든 중이면 예전 동작)
export function plazaPair(ctx, pair) {
  const c = ctx.char, M = c?.paddleModel, box = M?.parent;
  if (M?.userData.pair !== pair || !M.visible || !box || c.carryS?.sig) return null;
  const parts = [c.handle, c.blade, box], z0 = box.position.z, arm = c.arm, off = c.hands.off;
  const q0 = arm.quaternion.clone(), p0 = new THREE.Vector3(0, 0, z0 - MATCH_Z).applyQuaternion(q0).add(arm.position), o0 = off.position.clone();
  for (const o of parts) o.position.z = MATCH_Z;
  c.hands.syncPaddle();
  return {
    U: M.userData,
    // h = { armPos, armRot, left 반대 손(없으면 쉼) }. into = 처음 자세로 들어가는 시간
    at(t, h, into = 0.3) {
      if (c.paddleModel !== M) return; // 그사이 탁구채를 바꿈
      const k = ss(t / into) * (1 - ss((t - ctx.len + LEAVE) / LEAVE));
      arm.rotation.order = 'YXZ';
      arm.quaternion.slerpQuaternions(q0, q1.setFromEuler(e1.set(...h.armRot, 'YXZ')), k);
      arm.position.lerpVectors(p0, v1.set(...h.armPos), k);
      if (off.parent === (c.chest || c.body)) { off.position.copy(o0); if (h.left) off.position.lerp(v1.set(...h.left), k); }
    },
    off() { for (const o of parts) o.position.z = z0; c.hands.syncPaddle(); },
  };
}
