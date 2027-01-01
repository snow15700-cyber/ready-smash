// 🏠 이사 온 단골의 집 안 (docs/dev/npc.md 11장): 사람 · 그 집 소품 · 놀거리 하나. 내 화면에만 있음(네트워크 0건). homeView.js가 부르고 말하기는 talk.js 그대로
//  E 안내 = 'np:이름'(말 걸기) · 'rs:이름'(그 집 놀거리). 가구 자리 = homes.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { playAlarmClock } from '../../audio.js';
import { talkBubble } from '../village/kid.js';
import { createNpc } from './people.js';
import { nextSay } from './neighbor.js';
import * as T from './talk.js';

const { PI, sin, cos, min, max, exp, atan2, hypot } = Math, F = 0.05; // F = 마루 윗면

// 자명종 (앞 = +z, 높이 약 0.22m): 몸통(시계마다 다른 색) + 숫자판·바늘·종(같은 색, 꼭짓점 색) → 두 번에 모두 그림
const bodyGeo = () => new THREE.CylinderGeometry(0.085, 0.085, 0.06, 20).rotateX(PI / 2).translate(0, 0.11, 0);
function faceGeo() {
  const L = [], put = (g, c, x, y, z, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.rotateX(rx).rotateZ(rz).translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  put(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 20), '#fff8e8', 0, 0.11, 0.029, PI / 2);
  put(new THREE.BoxGeometry(0.01, 0.045, 0.006), '#3a3f55', 0, 0.13, 0.038); put(new THREE.BoxGeometry(0.01, 0.035, 0.006), '#3a3f55', 0.014, 0.103, 0.038, 0, 1.1);
  for (const s of [-1, 1]) { put(new THREE.SphereGeometry(0.036, 12, 8, 0, PI * 2, 0, PI / 2), '#f0c24a', s * 0.052, 0.185, 0, 0, -s * 0.5); put(new THREE.CylinderGeometry(0.008, 0.01, 0.05, 6), '#8d6a45', s * 0.052, 0.025, 0, 0, s * 0.4); }
  put(new THREE.TorusGeometry(0.022, 0.005, 5, 10, PI), '#f0c24a', 0, 0.212, 0); const g = mergeGeometries(L); L.forEach((q) => q.dispose()); return g;
}

const ROOM = {
  // 🚗 지각 대리: 침대에서 자고, 자명종이 방 안 가득. 큰 자명종을 울리면 모두 울리고 벌떡 일어났다가 다시 잠
  late: {
    at: [2, 0.83, -0.72], yaw: 0, out: [1.95, 0.6, -1.25], hop: 0.35, h: 1.66, near: [1.25, -1.25], r: 1.2, pin: [1.7, 1.15, -1.35], bed: 'bed', // at = 누운 발 자리(머리는 −z) · out = 일어서는 곳(침대 위)
    cam: [[-0.95, 1.75, 0.35], [1.95, 1.32, -1.25]], toy: { at: [-2.25, -0.75], r: 1.25, pin: [-2.1, 1.35, -0.75], text: '자명종 울리기' }, wake: ['헉! 지각이다!', '아, 나 이사 왔지…'],
    clocks: [ // [x, y, z, 방향, 크기, 색] 첫째 = 울리는 큰 자명종
      [-2.22, 0.9, -0.75, PI / 2, 1.75, '#ef6f5e'], [1.25, 0.9, -2.2, 0.1, 1.1, '#7fc4b4'], [-0.82, 0.67, -2.2, 0.3, 1, '#f2c14e'], [-0.25, 0.67, -2.25, -0.2, 1.1, '#8fb7e6'], [1.36, F, -0.3, -0.5, 1.2, '#f39ab0'],
      [2.25, F, -0.2, -0.3, 1, '#7fc4b4'], [1.95, F, 1.0, -0.9, 1.25, '#ef6f5e'], [0.35, 0.08, 0.85, 0.5, 1.1, '#f2c14e'], [-0.3, 0.08, 0.25, -0.3, 0.9, '#8fb7e6'], [-2.25, F, 0.35, 1.3, 1.1, '#b79be0'],
      [-1.9, F, 2.25, 2.4, 1.3, '#7fc4b4'], [-1.35, F, 2.3, 2.9, 1, '#f39ab0'], [0.9, F, 2.25, -2.9, 1.15, '#8fb7e6'], [1.5, F, 2.2, -2.6, 0.95, '#f2c14e'],
    ],
  },
};

// o = { id, scene, camera, st(내 자리), me(내 모습 그룹), blob, walkTo(x, z), onTalk(on) }
export function createResident(o) {
  const R = ROOM[o.id], n = createNpc(o.id), root = n.root, bub = talkBubble(), V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  root.rotation.order = 'YXZ'; o.scene.add(root, bub.s); bub.s.visible = false; if (n.char.bag) n.char.bag.visible = false; // 집에서는 가방을 내려놓음
  const clocks = [[bodyGeo(), false], [faceGeo(), true]].map(([g, vertexColors]) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors }), R.clocks.length); m.castShadow = true; o.scene.add(m); return m; });
  const lay = (t = 0, a = 0) => { R.clocks.forEach(([x, y, z, yaw, s], i) => { const w = a * sin(t * 62 + i * 1.7); M.compose(V.set(x, y + Math.abs(w) * 0.02, z), Q.setFromEuler(E.set(0, yaw + w * 0.12, w * 0.2)), new THREE.Vector3(s, s, s)); for (const m of clocks) m.setMatrixAt(i, M); }); for (const m of clocks) m.instanceMatrix.needsUpdate = true; };
  R.clocks.forEach((c, i) => clocks[0].setColorAt(i, new THREE.Color(c[5]))); lay(); for (const m of clocks) m.computeBoundingSphere();
  const shot = (() => { const p = new THREE.Vector3(...R.cam[0]), m = new THREE.Matrix4().lookAt(p, new THREE.Vector3(...R.cam[1]), new THREE.Vector3(0, 1, 0)); return { p, q: new THREE.Quaternion().setFromRotationMatrix(m) }; })();
  let up = 0, k = 0, ring = -1, mineTalk = null, gone = false; // up 0 누움 ~ 1 일어섬 · k = 말하는 카메라 · ring = 자명종이 울린 뒤 지난 시간(초)
  const head = () => [root.position.x, root.position.y + R.h, root.position.z];
  const H = { root: o.scene, camera: () => o.camera, at: head, say: () => nextSay(o.id), onTalk: (on) => { if (!on) mineTalk = null; o.onTalk?.(on); } };
  const on = () => !!mineTalk && T.talkNow() === mineTalk, d = ([x, z]) => hypot(o.st.x - x, o.st.z - z);
  const talk = () => { if (T.busy() || gone) return; if (ring >= 0) { ring = -1; lay(); bub.s.visible = false; } o.st.path = []; T.open(o.id, H); mineTalk = T.talkNow(); };
  const play = () => { if (ring >= 0 || T.busy()) return; ring = 0; playAlarmClock(); };
  const api = {
    get talking() { return on(); }, get noWalk() { return on() || !!T.bookNow(); }, get up() { return up; }, get ringing() { return ring >= 0; }, talk, play,
    near() { if (T.busy()) return null; const a = d(R.near), b = d(R.toy.at), L = [a < R.r && { key: 'np:' + o.id, d: a }, b < R.toy.r && ring < 0 && { key: 'rs:' + o.id, d: b }].filter(Boolean).sort((p, q) => p.d - q.d); return L[0] || null; },
    text: () => R.toy.text, pin: (key) => (key.startsWith('np:') ? R.pin : R.toy.pin),
    // 누른 가구가 그 사람 것이면 대신 처리 → true (침대 = 말 걸기)
    tap(it) { if (it?.f !== R.bed) return false; if (d(R.near) < R.r) talk(); else o.walkTo(...R.near); return true; },
    tick(t, dt) {
      if (ring >= 0) { const was = ring; ring += dt; const a = ring < 2.4 ? 1 : 0; lay(ring, a); if (was < 0.5 && ring >= 0.5) bub.set(R.wake[0]); if (was < 2.9 && ring >= 2.9) bub.set(R.wake[1]); if (ring > 5) { ring = -1; lay(); bub.s.visible = false; } }
      const want = on() || (ring > 0.4 && ring < 4.6) ? 1 : 0; up += (want - up) * (1 - exp(-dt * (want ? 9 : 4))); const u = up, A = R.at, B = R.out;
      root.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + R.hop * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u);
      const a = atan2(R.cam[0][0] - B[0], R.cam[0][2] - B[2]) - R.yaw; root.rotation.y = R.yaw + atan2(sin(a), cos(a)) * u; root.rotation.x = ((u - 1) * PI) / 2;
      n.tick(t, dt, (on() && !T.bookNow()) || (ring > 0.4 && ring < 2.9)); const b = n.char.body.rotation; b.x *= u; b.z *= u;
      if (on()) T.tickBubble(dt); else if (bub.s.visible) { bub.s.position.set(...head()); bub.fit(o.camera, dt); }
    },
    // 평소 카메라가 정해진 뒤에 부름 → 말하는 동안 그 사람 앞으로 (사이를 내 몸이 가리면 잠깐 숨김)
    cam(camera, dt) {
      k = max(0, min(1, k + (on() ? dt / 0.55 : -dt / 0.4))); if (!k) return; const e = k * k * (3 - 2 * k); camera.position.lerp(shot.p, e); camera.quaternion.slerp(shot.q, e);
      const [a, b] = R.cam, x = b[0] - a[0], z = b[2] - a[2], f = max(-0.3, min(1, ((o.st.x - a[0]) * x + (o.st.z - a[2]) * z) / (x * x + z * z))); if (k > 0.3 && hypot(o.st.x - a[0] - x * f, o.st.z - a[2] - z * f) < 0.75) o.me.visible = o.blob.visible = false;
    },
    dispose() { gone = true; if (on()) { T.closeBook(true); T.close(); } root.removeFromParent(); for (const m of clocks) { m.removeFromParent(); m.dispose(); m.geometry.dispose(); m.material.dispose(); } bub.s.removeFromParent(); bub.dispose(); },
  };
  return api;
}
