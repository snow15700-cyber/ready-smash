// 🏓 '상대 톡·팡!' 시안 (motion-mock.html ?view=pang): 경기와 같은 동작 코드(rally.js)·공 계산(match.js)·카메라 자리로 상대가 치는 모습을 비교
import * as THREE from 'three';
import { computeShot } from '../match.js';
import { HIT_Z, HOLD, ballPos, findIdealHit, planShot, sideSign, simulate } from '../physics.js';
import { MAX_X } from '../stroke.js';
import { FORE_OFF, rallyPose, restPose, startHit } from '../motion/rally.js';

export const PANG_LEN = 2.6;
export const PANG_CELLS = [
  ['tok', false, '톡', '전 동작'], ['pang', false, '팡!', '전 동작'], ['spin', true, '스핀', '견줘 보기'],
  ['tok', true, '톡', '새 동작: 낮게, 가슴 앞에서 살짝'], ['pang', true, '팡!', '새 동작: 위로 감아 올리고 잠깐 멈춤'], ['block', true, '블록', '견줘 보기'],
];
const CHAR_Z = HIT_Z + 0.42, a = new THREE.Vector3();

// 한 번 치는 장면을 미리 계산. fore = 포핸드(상대 오른쪽 공)
export function setupPang(c, k, clear, fore) {
  const x = fore ? -0.35 : 0.3, from = [0.1, 1.0, HIT_Z], inc = simulate(from, planShot(from, 0, 'good', x < 0 ? -1 : 1, 5, false, 1), 0, 'hit', { side: 0, grade: 'good' });
  const ex = findIdealHit(inc, 1, MAX_X), grade = k === 'block' ? 'block' : 'good';
  const shot = computeShot({ mode: '1v1', seed: 3, shotIdx: 1, rally: 2, segs: inc, serve: false, side: 1, t: ex.t, grade, dir: 0, hold: HOLD, spin: k === 'spin' ? 1 : 0, power: k === 'pang' ? 1 : k === 'tok' ? 0 : 0.5 });
  const next = shot.next?.t ?? shot.t0 + 1;
  c.pg = { x: ex.pos[0], k, clear, inc, ex: { ...ex, side: 1 }, shot, next, last: -1, sd: -Math.sign(shot.ax || 0) * sideSign(1) };
  c.char.rig = c.rig; c.char.chest = c.rig.chest; c.char.fore = fore; c.char.group.rotation.y = Math.PI;
  c.char.group.position.set(ex.pos[0] + (fore ? FORE_OFF : 0), 0, -CHAR_Z);
  restPose(c.char);
  c.scene.traverse((o) => { if (o.isDirectionalLight) o.position.set(-2, 5, 3); });
}

export function stepPang(c, t, dt) {
  const g = c.pg, ch = c.char, s = g.shot;
  if (t < g.last) { restPose(ch); }
  if (g.last < g.ex.t && t >= g.ex.t) startHit(ch, { t: g.ex.t, t0: s.t0, p: s.from, v: s.v, k: g.k, sd: g.sd });
  g.last = t;
  const ball = t < g.ex.t ? ballPos(g.inc, Math.max(0, t)) : t < s.t0 ? s.from : t < g.next ? ballPos(s.segs, t) : null;
  if (dt > 0) rallyPose(ch, { now: t, dt, me: false, front: true, ex: t < g.ex.t ? g.ex : null, hitPos: g.ex.pos, ball: ball || [0, 1, 0], clear: g.clear });
  c.balls.forEach((o, i) => { const tt = t - i * 0.018, p = i && tt < s.t0 && t >= g.ex.t ? null : i ? (tt < 0 ? null : tt < g.ex.t ? ballPos(g.inc, tt) : tt < g.next ? ballPos(s.segs, tt) : null) : ball; o.visible = !!p; if (p) o.position.set(...p); });
}
// 경기 중 내 화면 자리 (scene.js CAM)에서 상대 둘레만 잘라 보여 줌. zoom 1 = 이 브라우저로 경기할 때와 같은 크기
export function pangCam(cam, x, w, h, W, Hh, zoom) {
  cam.fov = 60; cam.aspect = W / Hh; cam.position.set(0.3, 1.5, HIT_Z + 1.2); cam.lookAt(0, 0.86, -1);
  cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  a.set(x, 1.0, -CHAR_Z).project(cam);
  const fw = W * zoom, fh = Hh * zoom;
  cam.setViewOffset(fw, fh, (a.x * 0.5 + 0.5) * fw - w / 2, (0.5 - a.y * 0.5) * fh - h / 2, w, h);
}
