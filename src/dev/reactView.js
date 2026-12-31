// 🙌 '점수 반응' 시안 (motion-mock.html ?view=react): 가까이 = 한 명씩 · 경기 화면 = 내 자리에서 나와 상대를 같이 (점수 나고 다음 서브 준비까지 1.4초)
// 주소: &rcam=game · &big=1 · &t=0.7(그 순간에 멈춤, 앞 0.4초는 준비 자세)
import { CHAR_Z } from '../scene.js';
import { applyPose, poseAt } from '../motion/poses.js';
import { REACT, REACT_LEN, bigReact, calmReact } from '../motion/react.js';

const LEAD = 0.4, LOOP = LEAD + 1.4 + 0.5, ABC = { a: '가', b: '나', c: '다' };
export const reactCells = ['win', 'lose'].flatMap((w) => Object.entries(REACT[w]).map(([k, m]) => ({ w, k, name: `${ABC[k]}. ${m.name}`, sub: m.sub }))); // 윗줄 = 땄을 때, 아랫줄 = 잃었을 때

export function setupReact(c, cell, other) { // other = 경기 화면의 상대 (같은 글자의 반대 반응)
  c.re = cell; c.op = other;
  if (!other) return;
  c.char.group.position.z = CHAR_Z; other.group.position.z = -CHAR_Z; other.group.rotation.y = Math.PI;
  c.char.setOpacity(0.38, 0.9);
  c.scene.traverse((o) => { if (o.isDirectionalLight) { o.position.set(-2, 5, 3); Object.assign(o.shadow.camera, { left: -2.6, right: 2.6, top: 3, bottom: -3, far: 12 }); o.shadow.camera.updateProjectionMatrix(); } });
}
export function stepReact(c, clock, big) {
  const t = Math.max(0, Math.min(REACT_LEN, (clock % LOOP) - LEAD)), { w, k } = c.re;
  const put = (ch, m, me) => { let p = poseAt(m, t); if (big) p = bigReact(p); applyPose(ch, ch.rig, me ? calmReact(p) : p); };
  put(c.char, REACT[w][k], !!c.op);
  if (c.op) put(c.op, REACT[w === 'win' ? 'lose' : 'win'][k]);
}
export function reactCam(c, cam, yaw) {
  if (c.op) { cam.fov = 60; cam.position.set(0.3, 1.5, CHAR_Z + 0.78); cam.lookAt(0, 0.86, CHAR_Z - 3.04); } // 경기 중 내 화면 (scene.js CAM)
  else { const far = 4.2 * Math.max(1, 1.1 / cam.aspect); cam.fov = 30; cam.position.set(Math.sin(yaw) * far, 1.3, Math.cos(yaw) * far); cam.lookAt(0, 0.95, 0); }
  cam.updateProjectionMatrix();
}
