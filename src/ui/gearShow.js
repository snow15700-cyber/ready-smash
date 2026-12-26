// 👕 꾸미기에서 낚싯대·찌를 고르는 동안: 내 캐릭터가 낚싯대를 앞으로 뻗고 찌를 매달아 보여 줌 (fishing/items.md)
//  0.5초마다 박자를 맞춘 것처럼 반응(대파 잎이 휘청, 은하수 별똥별…). 소리는 [소리 듣기]를 눌렀을 때만 (gearDemo.js)
import * as THREE from 'three';
import { makeRodFx } from '../games/fishing/rodFx.js';
import { world } from './state.js';

const BEAT = 0.5, HANG = 1.35; // 박 하나(초) · 대 끝에서 찌까지(m)
export function gearShow(o, c, root) {
  const { rod, bob, line } = o, box = new THREE.Group(); root.add(box);
  const fx = makeRodFx(box, o.gk.split('|')[0], world.camera, 0.7);
  const tip = new THREE.Vector3(), top = new THREE.Vector3();
  let t0 = null, last = -1, kick = 0;
  return {
    frame(now, dt) {
      t0 ??= now;
      const k = Math.floor((now - t0) / BEAT), pulse = Math.max(0, 1 - ((now - t0) % BEAT) / BEAT * 2.5);
      if (k !== last && k > 1) { const big = k % 4 !== 3; rod.hit(big); bob.userData.hit?.(big); kick = 1; fx?.hit(bob.position, big, k % 16); }
      last = k; kick = Math.max(0, kick - dt * 4);
      rod.pose(-0.78 + kick * 0.05, 0.3 + kick * 0.22, 0, 0); rod.tick(now, dt, { heat: 2, pulse });
      c.group.updateMatrixWorld(true); rod.tip.getWorldPosition(tip);
      bob.visible = line.line.visible = true;
      bob.position.set(tip.x + Math.sin(now * 1.7) * 0.04, tip.y - HANG - 0.8, tip.z + Math.cos(now * 1.4) * 0.04);
      bob.rotation.set(0, Math.atan2(world.camera.position.x - bob.position.x, world.camera.position.z - bob.position.z), Math.sin(now * 1.7) * 0.05);
      bob.userData.alert?.(k % 8 > 3); bob.userData.tick?.(now, dt, 0); // 🐙 아기 문어는 자다 깨다
      bob.userData.glow.material.opacity = 0.6 + 0.4 * Math.sin(now * 5);
      top.copy(bob.position); top.y += 0.8;
      line.set(tip, top, 0, 0, now);
      fx?.tick(now, dt, { from: tip, to: top, sag: 0, yaw: c.group.rotation.y, sea: () => bob.position.y });
    },
    drop() { root.remove(box); bob.visible = line.line.visible = false; },
  };
}
