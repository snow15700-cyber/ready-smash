// 🌫️ 잠입 놀이의 밤: 짙은 안개에 완전히 묻힌 먼 것은 그리지 않음 (docs/dev/stealth-fishing.md 9장 '가볍게'). 겉모습은 그대로, 그리기 수만 줄어듦
//  · 숨기기는 visible이 아니라 layers로: 다른 코드가 켜고 끄는 visible과 안 부딪힘 · 안개를 안 받는 것(하늘·별·불빛 번짐)과 움직이는 사람·경비는 안 건드림
import * as THREE from 'three';
import { world } from '../../ui/state.js';

const PAD = 4, GONE = 31, s = new THREE.Sphere(), fwd = new THREE.Vector3(); // PAD = 안개 끝보다 이만큼(m) 더 멀어야 숨김 (빨리 돌아도 안 튀게)
const TALL = 3.5, BRIDGE = -38; // 안 숨김: 밤하늘에 윤곽이 비치는 높은 것(m) · 겨울 마을 불빛 앞 다리 쪽(x)
let list = null, turn = 0;
const fogged = (o) => [].concat(o.material).every((m) => m && m.fog === true && !m.isShaderMaterial);
function collect(skip) {
  list = []; const walk = (o) => { if (o === skip || /^far/.test(o.name)) return; if ((o.isMesh || o.isPoints) && o.frustumCulled && o.geometry && fogged(o)) { if (o.isInstancedMesh ? !o.boundingSphere : !o.geometry.boundingSphere) (o.isInstancedMesh ? o : o.geometry).computeBoundingSphere(); list.push({ o, x: NaN, y: 0, z: 0, c: new THREE.Vector3(), r: 0, off: false }); } for (const c of o.children) walk(c); };
  walk(world.scene);
}
const put = (o, off) => { if (off) { o.layers.disable(0); o.layers.enable(GONE); } else { o.layers.enable(0); o.layers.disable(GONE); } };
/* 매 프레임 부름. skip = 사람·경비가 든 묶음 */
export function hideFar(skip) {
  const fog = world.scene.fog, cam = world.camera; if (!fog || (list && ++turn % 3)) return; if (!list) collect(skip); // 세 장면에 한 번이면 충분
  const e = cam.matrixWorld.elements, far = fog.far + PAD; fwd.set(-e[8], -e[9], -e[10]); const base = e[12] * fwd.x + e[13] * fwd.y + e[14] * fwd.z;
  for (const q of list) {
    const m = q.o.matrixWorld.elements; if (m[12] !== q.x || m[13] !== q.y || m[14] !== q.z) { q.x = m[12]; q.y = m[13]; q.z = m[14]; s.copy(q.o.boundingSphere || q.o.geometry.boundingSphere).applyMatrix4(q.o.matrixWorld); q.c.copy(s.center); q.r = s.radius; } // 안 움직인 것은 지난 계산 그대로
    const off = !(q.c.y > TALL || q.c.x < BRIDGE) && q.c.x * fwd.x + q.c.y * fwd.y + q.c.z * fwd.z - base - q.r > far; if (off !== q.off) { q.off = off; put(q.o, off); }
  }
}
export function showFar() { if (!list) return; for (const q of list) if (q.off) put(q.o, false); list = null; }
