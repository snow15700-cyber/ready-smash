// 💬 '채팅 동작' 시안 (motion-mock.html ?view=say): 가까이 = 한 명씩 · 경기 화면 = 내 자리에서 나와 상대가 같은 동작을
// 주소: &scam=game · &t=0.7(그 순간에 멈춤, 앞 0.4초는 준비 자세)
import { CHAR_Z } from '../scene.js';
import { applyPose, poseAt } from '../motion/poses.js';
import { MOVES, SAY, SAY_LEN, calmSay } from '../motion/sayMotion.js';
import { phraseHint } from '../ui/plazaChat.js';

const LEAD = 0.4, LOOP = LEAD + 1.4 + 0.5;
export const sayCells = Object.entries(MOVES).map(([k, m]) => ({ k, name: m.name, sub: Object.keys(SAY).filter((id) => SAY[id] === k).slice(0, 3).map((id) => phraseHint(id).replace(/^\S+ /, '')).join(' · ') }));

export function setupSay(c, cell, other) {
  c.sy = cell; c.op = other;
  if (!other) return;
  c.char.group.position.z = CHAR_Z; other.group.position.z = -CHAR_Z; other.group.rotation.y = Math.PI;
  c.char.setOpacity(0.38, 0.9);
  c.scene.traverse((o) => { if (o.isDirectionalLight) { o.position.set(-2, 5, 3); Object.assign(o.shadow.camera, { left: -2.6, right: 2.6, top: 3, bottom: -3, far: 12 }); o.shadow.camera.updateProjectionMatrix(); } });
}
export function stepSay(c, clock) {
  const p = poseAt(MOVES[c.sy.k], Math.max(0, Math.min(SAY_LEN, (clock % LOOP) - LEAD)));
  applyPose(c.char, c.char.rig, c.op ? calmSay(p) : p);
  if (c.op) applyPose(c.op, c.op.rig, p);
}
export function sayCam(c, cam, yaw) {
  if (c.op) { cam.fov = 60; cam.position.set(0.3, 1.5, CHAR_Z + 0.78); cam.lookAt(0, 0.86, CHAR_Z - 3.04); } // 경기 중 내 화면 (scene.js CAM)
  else { const far = 4.2 * Math.max(1, 1.1 / cam.aspect); cam.fov = 30; cam.position.set(Math.sin(yaw) * far, 1.3, Math.cos(yaw) * far); cam.lookAt(0, 0.95, 0); }
  cam.updateProjectionMatrix();
}
