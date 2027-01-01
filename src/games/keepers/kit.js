// 👩‍🍳 일하는 사장님들 — 공용 도우미 (docs/dev/shopkeepers.md). 서버 0: 지금 시각만으로 자세를 계산해서 모두 같은 장면을 봄
//  · 소품 = 색을 꼭짓점에 칠해 한 덩어리로 합침(한 덩어리 = 그리기 1번), 재질 하나를 같이 씀, 그림자 없음
//  · 손은 몸이 아니라 가게 일터(group)에 붙임 → 몸을 숙여도 손은 도마·반죽 위 제자리
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeBend } from '../../motion/bend.js';
import { hidePaddle } from '../fishing/world.js';

export const { sin, cos, PI, max, min, abs, floor, exp, atan2, hypot } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const seg = (u, a, b) => ease((u - a) / (b - a)); // a~b초 사이에 0 → 1 (부드럽게)
export const bump = (u, a, b) => (u <= a || u >= b ? 0 : sin(((u - a) / (b - a)) * PI)); // a~b초에 솟았다 내려옴
export const mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const add3 = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
// 여러 자리를 시간표대로 잇기: [[초, [x,y,z]], …]
export function track(u, L) {
  if (u <= L[0][0]) return L[0][1];
  for (let i = 1; i < L.length; i++) if (u < L[i][0]) return mix3(L[i - 1][1], L[i][1], seg(u, L[i - 1][0], L[i][0]));
  return L[L.length - 1][1];
}

const col = new THREE.Color(), dummy = new THREE.Object3D();
// 조각 [모양, 색, 자리, 돌리기, 크기] 여러 개 → 한 덩어리 모양
export function weld(parts) {
  return mergeGeometries(parts.map(([g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1]) => {
    dummy.position.set(...p); dummy.rotation.set(...r); if (Array.isArray(s)) dummy.scale.set(...s); else dummy.scale.setScalar(s); dummy.updateMatrix();
    const q = g.index ? g.toNonIndexed() : g.clone(); g.dispose(); q.applyMatrix4(dummy.matrix); q.deleteAttribute('uv'); col.set(c);
    const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q;
  }));
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);

// 밀가루·물방울: 점 묶음 하나(그리기 1번). fire한 뒤 지난 시간으로만 자리를 계산
let dot = null;
const dotTex = () => { if (dot) return dot; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#ffffffb0'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return (dot = new THREE.CanvasTexture(c)); };
export function makePuff(n = 22, { color = '#ffffff', size = 0.07, fall = 0.5 } = {}) {
  const geo = new THREE.BufferGeometry(), P = new Float32Array(n * 3); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex(), color, size, transparent: true, depthWrite: false })); m.frustumCulled = false; m.visible = false; m.userData.noBake = true;
  const D = Array.from({ length: n }, (_, i) => { const a = i * 2.4, r = ((i * 0.618) % 1) * 0.9 + 0.2; return [cos(a) * r, 0.35 + ((i * 0.37) % 1) * 0.65, sin(a) * r]; });
  return { m, at(p, age, k = 1, len = 0.9) { // age = 터진 뒤 지난 초 (밖이면 숨김)
    m.visible = age > 0 && age < len && k > 0; if (!m.visible) return; const e = 1 - exp(-age * 5);
    for (let i = 0; i < n; i++) { const d = D[i]; P[i * 3] = p[0] + d[0] * 0.2 * e * k; P[i * 3 + 1] = p[1] + d[1] * 0.2 * e * k - fall * age * age * 0.5; P[i * 3 + 2] = p[2] + d[2] * 0.2 * e * k; }
    geo.attributes.position.needsUpdate = true; m.material.opacity = (1 - age / len) * 0.85;
  } };
}

// 그늘진 가게 안 사람을 안쪽 등불 받은 것처럼 밝히기 (빛을 새로 켜지 않음). 그림자도 끔
export function lampLit(char, level) {
  const lit = new Map(), up = (m) => { if (!m?.emissive) return m; if (!lit.has(m)) { const n = m.clone(); n.emissive.copy(n.color).lerp(new THREE.Color(0xffe2b8), 0.3); n.emissiveMap = n.map; n.emissiveIntensity = level; lit.set(m, n); } return lit.get(m); };
  char.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.material = Array.isArray(o.material) ? o.material.map(up) : up(o.material); } });
}
export const LAMP_PROPS = { emissive: new THREE.Color(0x4a3f33) };

// 소품 여러 개를 한 메시로 (따로따로 움직여도 그리기 1번): 조각마다 뼈 하나, 안 보이는 것은 크기 0
export function makeParts(defs, mat) {
  const names = Object.keys(defs), geos = names.map((n, i) => { const g = weld(defs[n]), c = g.attributes.position.count, ix = new Uint16Array(c * 4), w = new Float32Array(c * 4); for (let k = 0; k < c; k++) { ix[k * 4] = i; w[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); return g; });
  const geo = mergeGeometries(geos); geos.forEach((g) => g.dispose()); const mesh = new THREE.SkinnedMesh(geo, mat), bones = names.map(() => new THREE.Bone()); mesh.add(...bones); mesh.bind(new THREE.Skeleton(bones, names.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  mesh.frustumCulled = false; mesh.userData.noBake = true; const at = Object.fromEntries(names.map((n, i) => [n, bones[i]]));
  return { mesh, set(n, p, r, s) { const b = at[n]; b.position.set(...p); b.rotation.set(...r); if (Array.isArray(s)) b.scale.set(...s); else b.scale.setScalar(s); } };
}

// 일터 하나: root(앞 = -z) 아래 사람 + 소품. rest = 손이 쉬는 자리 [왼손, 오른손]
export function makeBench(char, { rest, glow = null, scale = 1 }) {
  const root = new THREE.Group(), rig = makeBend(char), mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...glow }); rig.refresh(); char.rig = rig;
  root.add(char.group); char.group.scale.setScalar(scale);
  const props = new THREE.Group(); props.userData.noBake = true; root.add(props);
  const L = new THREE.Group(), R = new THREE.Group(); root.add(L, R); // 손이 붙는 점 (root 기준)
  const prop = (parts, to = props) => { const m = new THREE.Mesh(Array.isArray(parts) ? weld(parts) : parts, mat); m.userData.noBake = true; to.add(m); return m; };
  const many = (parts, n, to = props) => { const m = new THREE.InstancedMesh(weld(parts), mat, n); m.frustumCulled = false; m.userData.noBake = true; to.add(m); return m; };
  let held = false;
  const api = {
    root, char, rig, props, L, R, prop, many, mat, rest,
    hold(on) { // 손을 일터에 붙이기(true) / 원래대로 탁구채 쥔 몸으로(false)
      if (on === held) return; held = on; const h = char.hands;
      if (on) { hidePaddle(char); h.gripPaddleIn(R, 0, 0, 0); h.holdIn(L, 0, 0, 0); h.paddle.scale.setScalar(0.045 * scale); h.off.scale.setScalar(0.045 * scale); }
      else { if (char.paddleModel) char.paddleModel.visible = true; else char.handle.visible = char.blade.visible = true; h.releasePaddle(); h.release(); h.paddle.scale.setScalar(0.045); h.off.scale.setScalar(0.045); }
    },
    // 자세 입히기. P = { fwd, side, twist, squash, L, R, yaw, pitch, x, z, turn, up } · look = { yaw, pitch, k } 나를 볼 때
    pose(P, look) {
      rig.set({ fwd: P.fwd || 0, side: P.side || 0, twist: P.twist || 0, squash: P.squash ?? 1, gaze: 0 }); rig.update();
      const k = look?.k || 0, e = rig.neck.rotation; e.order = 'YXZ';
      e.set(mix(P.pitch || 0, (look?.pitch || 0) + (P.fwd || 0), k), mix(P.yaw || 0, clamp((look?.yaw || 0) + (P.twist || 0) * -1, -1.25, 1.25), k), (P.tilt || 0) * (1 - k));
      char.group.position.set(P.x || 0, P.up || 0, P.z || 0); char.group.rotation.y = P.turn || 0;
      L.position.set(...P.L); R.position.set(...P.R);
    },
  };
  return api;
}

// 동작 표: [초, 이름, 함수(u, 길이, P)]. 바뀔 때 손이 쉬는 자리에서 부드럽게 나갔다 돌아옴
export function runSteps(steps, t, P, rest, soft = 0.35) {
  let a = 0, i = 0; for (; i < steps.length - 1 && t >= a + steps[i][0]; i++) a += steps[i][0];
  const [len, , fn] = steps[i], u = t - a; fn(u, len, P);
  const k = ease(u / soft) * ease((len - u) / soft); P.L = mix3(P.restL || rest[0], P.L, k); P.R = mix3(P.restR || rest[1], P.R, k);
  for (const q of ['fwd', 'side', 'twist', 'pitch', 'yaw', 'tilt']) P[q] = (P[q] || 0) * k; P.squash = mix(1, P.squash ?? 1, k);
  P.step = i; P.u = u; return P;
}
export const CYCLE = 60;
// 시각(초) → 한 바퀴 안의 자리 + 장난 동작을 하는 바퀴인가 (세 바퀴에 한 번)
export const clockAt = (sec, off = 0) => { const t = sec + off; return { t: ((t % CYCLE) + CYCLE) % CYCLE, joke: floor(t / CYCLE) % 3 === 2 }; };

// 가까이 온 나를 힐끗: 3.2m 안에 들어오면 바로 2.4초, 그 뒤 9초마다 다시
export function makeGlance({ near = 3.2, say = 2.4, gap = 9, eye = 1.17 } = {}) {
  let t0 = -99, inside = false, k = 0; const v = new THREE.Vector3(), out = { yaw: 0, pitch: 0, k: 0 };
  return (now, dt, group, who, hold = false) => { // who = 나의 머리 자리(세계) | null, hold = 계속 봄(말 걸기)
    let want = 0;
    if (who) { v.copy(who); group.worldToLocal(v); const d = hypot(v.x, v.z), y = atan2(-v.x, -v.z);
      if (d < near) { if (!inside) { inside = true; t0 = now; } else if (now - t0 > gap) t0 = now; } else if (d > near + 0.6) inside = false;
      want = hold || (inside && now - t0 < say && abs(y) < 2.1) ? 1 : 0; if (want) { out.yaw = clamp(y, -1.2, 1.2); out.pitch = clamp(atan2(v.y - eye, max(d, 0.4)), -0.5, 0.6); }
    } else inside = false;
    k += (want - k) * (1 - exp(-dt * 7)); out.k = k < 0.002 ? 0 : k; return out;
  };
}
