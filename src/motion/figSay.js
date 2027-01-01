// 💬 광장·내 집·겨울 마을에서 빠른 채팅을 보내면 몸도 같이 움직임 (docs/dev/motion.md 8장). 동작 표·시간은 경기와 같음(sayMotion.js)
// 사람이 많을 수 있으므로 평소엔 뼈대를 쓰지 않는다: 처음 말할 때 뼈대를 만들고, 동작하는 동안만 휘는 재질로 바꿔 끼웠다가 끝나면 되돌림
//   sayFig(f, 번호, ready)  : 말풍선이 뜰 때. ready(그룹) = 셰이더 준비(약속을 돌려줌) → 끝난 뒤 시작해서 멈칫하지 않게
//   tickFigSay(f, dt, on, sit) : 매 프레임, 걷기·손 흔들기·carry 다음, 감정표현 앞. on = false면 바로 평소 모습으로(감정표현·안 보임) · sit = 앉아 있음(허리만)
//   dropFigSay(f)           : 그 사람을 지울 때
import { OFF_MATCH } from '../hands.js';
import { makeBend } from './bend.js';
import { moveOf, sayNow, startSay } from './sayMotion.js';

const LATE = 1.5; // 초: 준비가 이보다 늦으면(말풍선이 반쯤 지나감) 몸짓은 생략
const MATCH_Z = -0.4, HOLD_Z = -0.17; // 탁구채 자리: 경기 · 옆에 붙여 들기 (scene.js setHold)
const lerp = (a, b, k) => a + (b - a) * k;

const swap = (f, on) => { for (const s of f.sayS.list) { if (s.o.material === (on ? s.old : s.neu)) s.o.material = on ? s.neu : s.old; s.o.frustumCulled = on ? false : s.cull; if (s.o.isMesh) s.o.customDepthMaterial = on ? f.sayS.depth : s.dep; } };
// 옷이 스스로 바꾸는 색·밝기(무지개·반짝임)를 휘는 재질에도
function follow(list) {
  for (const s of list) {
    const A = [].concat(s.old), B = [].concat(s.neu);
    A.forEach((a, i) => { const b = B[i]; if (!a || a === b) return; if (a.color) b.color.copy(a.color); if (a.emissive) { b.emissive.copy(a.emissive); b.emissiveIntensity = a.emissiveIntensity; } b.opacity = a.opacity; b.visible = a.visible; });
  }
}
const opOf = (c) => `${c.opacity() || ''}`;
function end(f) {
  const S = f.sayS; if (!S?.on) return;
  S.on = false; f.c.say = null; swap(f, false);
  f.c.rig.set({ fwd: 0, side: 0, twist: 0, squash: 1, gaze: 0 }); f.c.rig.update(); f.c.rig.attach(false);
  if (opOf(f.c) !== S.op && f.c.opacity()) { const op = f.c.opacity(); f.c.group.userData.op = null; f.c.setOpacity(...op); } // 그동안 바뀐 투명도(1인칭으로 넘어감 등)를 원래 재질에도
  if (S.hands) { S.hands = false; f.c.arm.rotation.set(0, 0, 0); f.c.setHold(true); }
}

export function sayFig(f, id, ready) {
  const c = f.c; if (!moveOf(id) || f.sayS?.keep) return;
  if (f.sayS?.on) { startSay(c, id); return; } // 앞 동작에서 이어 감
  if (!c.rig) { c.rig = makeBend(c); c.rig.update(); } else c.rig.attach(true);
  const S = (f.sayS ||= { on: false, list: [], n: 0 }), n = ++S.n, t0 = performance.now();
  ({ list: S.list, depth: S.depth } = c.rig.refresh(true));
  swap(f, true); const wait = ready(c.group); swap(f, false); c.rig.attach(false); // 준비만 시키고 그동안은 평소 재질로 그림
  const go = () => {
    if (S.n !== n || S.on || !c.group.parent || performance.now() - t0 > LATE * 1000) return;
    if (S.list.some((s) => s.o.material !== s.old)) return; // 그사이 옷을 갈아입음
    S.on = true; S.op = opOf(c); c.rig.attach(true); swap(f, true); startSay(c, id);
  };
  Promise.resolve(wait).then(go, () => {});
}
export function tickFigSay(f, dt, on, sit = false) {
  const S = f.sayS; if (!S?.on) return;
  const c = f.c, s = on && opOf(c) === S.op ? sayNow(c, { dt, on: true, calm: false }) : null;
  if (!s || (sit && S.hands)) { end(f); return; } // 서서 말하다 앉으면 거기서 끝
  const { p, k } = s, h = c.hands;
  follow(S.list);
  if (!sit) c.body.position.y += p.up * k;
  c.rig.set({ fwd: p.fwd * k, side: p.side * k, twist: p.twist * k, squash: 1 + (p.squash - 1) * k, gaze: p.gaze * k }); c.rig.update();
  if (sit || h.holding || h.paddleHeld || h.busy) return; // 손에 다른 것을 듦: 허리만
  if (h.off.parent !== c.rig.chest) c.rig.chest.add(h.off);
  S.hands = true;
  c.arm.rotation.order = 'YXZ'; c.arm.rotation.set(p.ap * k, p.ay * k, p.ar * k);
  c.arm.position.set(lerp(0.27, 0.19 + p.ax, k), lerp(0.8, 0.98 + p.ayy, k), p.az * k);
  const z = lerp(HOLD_Z, MATCH_Z, k);
  for (const o of [c.handle, c.blade, c.paddleModel]) if (o) o.position.z = z;
  if (c.carryS?.bare) h.paddle.position.z = lerp(h.paddle.position.z, MATCH_Z, k); else h.syncPaddle(); // 맨손·낚싯대여도 손은 같은 곳으로
  h.off.position.set(lerp(h.off.position.x, OFF_MATCH.x + p.ox, k), lerp(h.off.position.y, OFF_MATCH.y + p.oy, k), lerp(h.off.position.z, OFF_MATCH.z + p.oz, k));
}
/* 놀이 내내 휘는 몸을 쓸 때 (쉿, 낚시 금지: games/stealth/moves.js). keepFig로 시작, 끝나면 꼭 freeFig. 그동안 채팅 몸짓은 쉼 */
export function keepFig(f) {
  const c = f.c; end(f); if (!c.rig) { c.rig = makeBend(c); c.rig.update(); } else c.rig.attach(true);
  const S = (f.sayS ||= { on: false, list: [], n: 0 }); S.n++; ({ list: S.list, depth: S.depth } = c.rig.refresh(true)); follow(S.list); S.keep = { op: opOf(c) }; swap(f, true);
}
export function freeFig(f) {
  const S = f.sayS, c = f.c; if (!S?.keep) return; const { op } = S.keep; S.keep = null; swap(f, false); c.rig.set({ fwd: 0, side: 0, twist: 0, squash: 1, gaze: 0 }); c.rig.update(); c.rig.attach(false);
  if (opOf(c) !== op && c.opacity()) { const o = c.opacity(); c.group.userData.op = null; c.setOpacity(...o); }
}
export function dropFigSay(f) { if (!f.sayS) return; freeFig(f); end(f); f.sayS.n++; f.c.rig?.dispose(); }

