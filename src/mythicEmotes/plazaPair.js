// 😀 광장의 신화 감정표현 넷(천뢰일섬·하이눈·별의 심판·네온)의 고유 동작을 지금 손에 든 탁구채로 하기 (docs/dev/paddle-myth.md 12장)
//  짝 신화 탁구채면 그 탁구채의 불꽃·소리까지, 다른 탁구채면 같은 동작만 (1/2 사용자: 형평성). 동작은 katanaPlaza·gunVictory·glovePlaza·keytarPlaza
//  광장 캐릭터는 탁구채를 몸에 붙여 들므로(setHold) 그동안만 경기 자리로 옮기고, 처음·끝은 원래 들던 자세와 부드럽게 이음
import * as THREE from 'three';

const MATCH_Z = -0.4, LEAVE = 0.45; // 경기 때 탁구채의 앞뒤 자리(scene.js custom) · 끝날 때 원래 자세로 돌아가는 시간(초)
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), no = () => {};
const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// grip = 짝 탁구채의 손 자리(어깨 기준). 돌려줌 { pair 짝인가, c 동작 함수에 넘길 캐릭터, at(t, 자세), tip(v) 탁구채 머리 자리(props 기준), off() }
// 맨손·낚싯대 등 탁구채를 안 든 때는 null (예전 동작)
export function plazaPair(ctx, kind, grip) {
  const c = ctx.char, M = c?.paddleModel, own = M?.userData || {}, pair = own.pair === kind;
  if (!c?.hands || !(M ? M.visible && M.parent : c.handle.visible) || c.carryS?.sig) return null;
  const parts = [c.handle, c.blade, ...(M ? [M.parent] : [])], z0 = parts[0].position.z, arm = c.arm, off = c.hands.off;
  const q0 = arm.quaternion.clone(), p0 = new THREE.Vector3(0, 0, z0 - MATCH_Z).applyQuaternion(q0).add(arm.position), o0 = off.position.clone();
  for (const o of parts) o.position.z = MATCH_Z;
  c.hands.syncPaddle();
  // 짝이 아닐 때: 손은 같은 자리, 탁구채는 짝이 가리키는 쪽을 보게 (총만 앞으로 뻗고 나머지는 위로 뻗음)
  const hand = c.hands.paddle.position.clone(), axis = { western: X, neon: Y }[kind], fwd = (k) => (k === 'western' ? 1 : 0), lay = ((fwd(own.pair) - fwd(kind)) * Math.PI) / 2;
  let edge = 0;
  const U = pair ? own : { plain: true, setEdge: (a) => { edge = a; }, setGlow: no, glint: no, fire: no, puff: no, flare: no, hit: no, press: no, keyAt: (x, lift) => [grip[0], grip[1] + 0.07 + 0.1 * x, grip[2] - 0.05 - lift] }; // keyAt = 키타 건반 대신 판 위를 침
  return {
    pair, c: pair ? c : Object.create(c, { paddleModel: { value: { userData: U } } }),
    // h = { armPos, armRot, left 반대 손(없으면 쉼) }. into = 처음 자세로 들어가는 시간
    at(t, h, into = 0.3) {
      if (c.paddleModel !== M) return; // 그사이 탁구채를 바꿈
      const k = ss(t / into) * (1 - ss((t - ctx.len + LEAVE) / LEAVE));
      q1.setFromEuler(e1.set(...h.armRot, 'YXZ')); v1.set(...h.armPos);
      if (!pair) {
        v1.add(v2.set(...grip).applyQuaternion(q1)); // 손 자리
        if (axis) q1.multiply(q2.setFromAxisAngle(axis, edge));
        if (lay) q1.multiply(q2.setFromAxisAngle(X, lay));
        v1.sub(v2.copy(hand).applyQuaternion(q1));
      }
      arm.rotation.order = 'YXZ';
      arm.quaternion.slerpQuaternions(q0, q1, k);
      arm.position.lerpVectors(p0, v1, k);
      if (off.parent === (c.chest || c.body)) { off.position.copy(o0); if (h.left) off.position.lerp(v1.set(...h.left), k); }
    },
    tip(out) { arm.updateWorldMatrix(true, false); return ctx.props.worldToLocal(arm.localToWorld(out.set(0, 0.15, MATCH_Z))); },
    off() { for (const o of parts) o.position.z = z0; c.hands.syncPaddle(); },
  };
}
