// 🪩 얼음 클럽 3D (docs/dev/iceclub.md) — 돌아다니며 춤추는 펭귄 두 무리(어른 4 · 꼬마 5) + DJ
// 펭귄 전부 = 뼈대 있는 한 덩어리(그리기 1번) + 발밑 그늘(1번). 춤 = clubDance.js · 다니는 길 = clubWalk.js (둘 다 시각만 보고 정해짐 → 보내는 소식 0건)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { LAKE_Y } from './map.js';
import { danceAt, djAt, secAt, cheerPose } from './clubDance.js';
import { createStage } from './clubStage.js';
import { WALKERS, planOf, walkAt, ownMove } from './clubWalk.js';

const C = { coat: 0x2d3550, coat2: 0x38507a, coat3: 0x3d3f52, white: 0xfbfcff, orange: 0xff9a3c, black: 0x1b2030, pink: 0xf59ab0, red: 0xe2504a, blue: 0x3b82d6, yellow: 0xf6c445, mint: 0x59c3a5, steel: 0x596377, fluff: 0x93a3bd, fluff2: 0xa9b3c4 };
const { PI } = Math, BONES = ['root', 'body', 'head', 'wl', 'wr', 'fl', 'fr'], N = BONES.length;
const HEAD_Y = 0.78, HIP = 0.1, SHOULDER = [0.29, 0.66]; // 뼈 자리 (m, 크기 1일 때)
const ball = (r, w = 10, h = 6, ...a) => new THREE.SphereGeometry(r, w, h, ...a);

// 둥근 몸에 붙이는 둥근 무늬(배·얼굴): 원판을 타원 겉에 살짝 띄워 입힘 → 가장자리가 매끈
function patch([rx, ry, rz], [dx, dy], w, h, n = 12) {
  const pos = [], idx = [], K = 1.06; pos.push(0, 0, 1); for (const q of [0.55, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; pos.push(Math.sin(Math.cos(a) * w * q), Math.sin(Math.sin(a) * h * q), 1); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j); }
  const e = new THREE.Euler(-dy, dx, 0, 'YXZ'), v = new THREE.Vector3(), nor = []; for (let i = 0; i < pos.length; i += 3) { v.set(pos[i], pos[i + 1], Math.sqrt(Math.max(0, 1 - pos[i] ** 2 - pos[i + 1] ** 2))).applyEuler(e); pos[i] = v.x * rx * K; pos[i + 1] = v.y * ry * K; pos[i + 2] = v.z * rz * K; v.set(v.x / rx, v.y / ry, v.z / rz).normalize(); nor.push(v.x, v.y, v.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
const BODY = [0.36, 0.403, 0.338], HEAD = [0.312, 0.288, 0.3];

// 펭귄 한 마리 모양: [모양, 색, 뼈] (앞 = +z)
function parts(coat, hat, dj, baby) {
  const L = [], add = (b, c, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { L.push([g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)), c, b]); };
  add('body', coat, ball(1).scale(...BODY), 0, 0.44, 0);
  add('body', C.white, patch(BODY, [0, -0.08], 0.86, 1.02), 0, 0.44, 0); // 배
  add('body', coat, new THREE.ConeGeometry(0.13, 0.3, 4), 0, 0.17, -0.34, -2.35); // 꽁지
  add('head', baby ? C.coat3 : coat, ball(1).scale(...HEAD), 0, 0.98, 0);
  for (const s of [-1, 1]) {
    add('head', C.white, patch(HEAD, [s * 0.36, 0.0], 0.5, 0.62, 10), 0, 0.98, 0); // 얼굴 두 동그라미
    add('head', C.pink, new THREE.CircleGeometry(0.042, 7), s * 0.2, 0.9, 0.268, 0, s * 0.62);
    if (hat !== 'shades') { add('head', C.black, new THREE.CircleGeometry(0.045, 9).scale(0.9, 1.2, 1), s * 0.115, 1.01, 0.312, -0.12, s * 0.36); add('head', C.white, new THREE.CircleGeometry(0.016, 5), s * 0.115 + 0.012, 1.03, 0.318, -0.12, s * 0.36); }
    const w = s < 0 ? 'wl' : 'wr'; add(w, coat, ball(0.2, 6, 5).scale(0.3, 1.25, 0.68), s * 0.33, 0.46, 0.01, 0, 0, s * 0.12);
    add(s < 0 ? 'fl' : 'fr', C.orange, ball(0.13, 6, 4, 0, PI * 2, 0, PI / 2).scale(0.95, 0.5, 1.35), s * 0.15, 0, 0.13, 0, s * 0.25);
  }
  add('head', C.orange, new THREE.ConeGeometry(0.075, 0.17, 5), 0, 0.93, 0.36, PI / 2);
  const bow = (c) => { for (const s of [-1, 1]) add('body', c, new THREE.ConeGeometry(0.075, 0.15, 4), s * 0.075, 0.72, 0.335, 0.1, 0, s * PI / 2); add('body', c, new THREE.OctahedronGeometry(0.04), 0, 0.72, 0.36); };
  if (hat === 'shades') { for (const s of [-1, 1]) add('head', C.black, new THREE.CylinderGeometry(0.092, 0.092, 0.03, 9), s * 0.112, 1.015, 0.33, PI / 2 - 0.1, s * 0.25); add('head', C.black, new THREE.BoxGeometry(0.1, 0.025, 0.03), 0, 1.03, 0.35); bow(C.red); }
  if (hat === 'bow') bow(C.yellow);
  if (hat === 'beanie') { add('head', C.mint, ball(0.335, 10, 4, 0, PI * 2, 0, PI * 0.42), 0, 1.03, -0.02, -0.12); add('head', C.white, new THREE.CylinderGeometry(0.335, 0.345, 0.09, 10, 1, true), 0, 1.115, -0.035, -0.12); add('head', C.white, new THREE.OctahedronGeometry(0.085), 0, 1.4, -0.07); }
  if (hat === 'ribbon') { for (const s of [-1, 1]) add('head', C.pink, new THREE.ConeGeometry(0.09, 0.17, 4), 0.14 + s * 0.085, 1.25, 0.06, 0, 0, s * PI / 2 - 0.4); add('head', C.red, new THREE.OctahedronGeometry(0.045), 0.14, 1.25, 0.08); }
  if (dj) { add('head', C.steel, new THREE.TorusGeometry(0.33, 0.032, 4, 10, PI), 0, 1.0, 0); for (const s of [-1, 1]) { add('head', C.red, new THREE.CylinderGeometry(0.12, 0.12, 0.1, 9), s * 0.34, 0.97, 0, 0, 0, PI / 2); } }
  return L;
}

const HATS = ['shades', 'bow', 'beanie', 'none', 'none', 'ribbon', 'beanie', 'none', 'bow'], COATS = [C.coat, C.coat2, C.coat3, C.coat, C.fluff, C.fluff2, C.fluff, C.fluff2, C.fluff];
export const DJ_SPOT = { x: 0, y: 0.82, z: 0, yaw: 0, s: 1.3 };

export function createClub(scene) {
  const list = [...WALKERS.map((d, i) => ({ ...d, y: 0, hat: HATS[i], coat: COATS[i], ox: 0, oz: 0, hop: 0 })), { ...DJ_SPOT, coat: C.coat, hat: 'none', dj: true }], geos = [], bones = [], col = new THREE.Color();
  list.forEach((d, i) => {
    for (const [g0, c, b] of parts(d.coat, d.hat, d.dj, d.baby)) {
      const g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count, cs = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); col.set(c);
      for (let k = 0; k < n; k++) { col.toArray(cs, k * 3); si[k * 4] = i * N + BONES.indexOf(b); sw[k * 4] = 1; }
      g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(cs, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geos.push(g);
    }
    const B = Object.fromEntries(BONES.map((k) => [k, new THREE.Bone()])); B.root.add(B.body, B.fl, B.fr); B.body.add(B.head, B.wl, B.wr);
    B.body.position.y = HIP; B.head.position.y = HEAD_Y - HIP; B.wl.position.set(-SHOULDER[0], SHOULDER[1] - HIP, 0); B.wr.position.set(SHOULDER[0], SHOULDER[1] - HIP, 0); bones.push(...BONES.map((k) => B[k])); d.B = B;
  });
  const inv = list.flatMap(() => [[0, 0, 0], [0, HIP, 0], [0, HEAD_Y, 0], [-SHOULDER[0], SHOULDER[1], 0], [SHOULDER[0], SHOULDER[1], 0], [0, 0, 0], [0, 0, 0]]).map((p) => new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); // 모양은 저마다 원점에서 만들었으므로 뼈 자리만큼만 되돌림
  const geo = mergeGeometries(geos); geos.forEach((g) => g.dispose());
  const root = new THREE.Group(); root.name = 'ice-club'; root.position.y = LAKE_Y + 0.01;
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); for (const d of list) root.add(d.B.root);
  root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); mesh.bindMode = 'attached';
  geo.boundingSphere = mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 22); mesh.castShadow = false; // 마을 그림자는 한 번만 찍음 → 움직이는 펭귄은 발밑 그늘로
  const shade = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 14).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x24406e, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), list.length); shade.renderOrder = 2; shade.frustumCulled = false; root.add(shade);
  scene.add(root);
  const M = new THREE.Matrix4(), stage = createStage(root);
  // 가까이 온 것 피하기 (보기만, 저마다 자기 화면에서): near = [{ x, z, r, jump }] · 사람이면 옆으로 비켜 줌 · jump(퍽)면 폴짝 뛰어넘음
  function dodge(d, x, z, near, dt) {
    let hit = false; for (const n of near) {
      const dx = x + d.ox - n.x, dz = z + d.oz - n.z, l = Math.hypot(dx, dz) || 0.01, R = 0.42 * d.s + n.r; if (l >= R) continue;
      if (n.jump) { if (d.hop <= 0) d.hop = 1; continue; } hit = true; const k = (R - l) * Math.min(1, dt * 14); d.ox += (dx / l) * k; d.oz += (dz / l) * k;
    }
    if (!hit) { const k = Math.exp(-dt * 1.3); d.ox *= k; d.oz *= k; } d.hop = Math.max(0, d.hop - dt / 0.5);
  }
  // beat = 노래의 몇 번째 박 (소수) · seed = 몇 번째 되풀이인지(nowPlaying) · only = 그 춤만(제자리)
  function tick(song, beat, { seed = 0, only = null, near = [], dt = 0.016, t = 0, night = 1, px = 1, heat = 0, cheer = -1 } = {}) { // heat = 같이 춤추는 사람 수 · cheer = 골 뒤 몇 초(없으면 −1)
    const last = only ? undefined : song.drops.findLast((q) => q <= beat), since = last === undefined ? -1 : secAt(song, beat) - secAt(song, last);
    stage.tick({ beat, since: since < 6 ? since : -1, calm: !only && song.calm.some(([p, q]) => beat >= p && beat < q), t, night, px, dt, heat, bar: secAt(song, beat) - secAt(song, Math.floor(beat / 16) * 16) }); const up = cheer < 0 || cheer > 2.6 ? 0 : Math.min(1, cheer / 0.15, (2.6 - cheer) / 0.5); mesh.material.color.setScalar(1 + 0.35 * night); // 밤에는 무대 불빛을 받은 듯 조금 밝게
    const plan = planOf(song, seed), at = list.map((d, i) => (d.dj ? { x: d.x, z: d.z, yaw: d.yaw, go: 0 } : walkAt(plan, i, only ? 0 : beat)));
    for (let i = 0; i < WALKERS.length; i++) for (let j = i + 1; j < WALKERS.length; j++) { // 지나가다 부딪히면 서로 조금 밀림
      const p = list[i], q = list[j], dx = at[i].x + p.ox - at[j].x - q.ox, dz = at[i].z + p.oz - at[j].z - q.oz, l = Math.hypot(dx, dz) || 0.01, R = 0.38 * (p.s + q.s); if (l >= R) continue;
      const k = ((R - l) / l) * Math.min(0.5, dt * 6); p.ox += dx * k; p.oz += dz * k; q.ox -= dx * k; q.oz -= dz * k;
    }
    list.forEach((d, i) => {
      const { B } = d, w = at[i]; let p = d.dj ? djAt(song, beat) : danceAt(song, beat, i, d.o, { w, only, own: (a, m) => ownMove(seed, i, a, m) }); if (up) p = cheerPose(p, cheer + (i % 4) * 0.06, up * (1 - (w.go || 0)));
      if (!d.dj) dodge(d, w.x, w.z, near, dt); const yaw = w.yaw, c = Math.cos(yaw), s = Math.sin(yaw), y = p.y + (d.hop > 0 ? 0.55 * 4 * d.hop * (1 - d.hop) : 0) + p.sl * 0.26;
      const x = w.x + (d.ox || 0) + p.x * c * d.s, z = w.z + (d.oz || 0) - p.x * s * d.s; B.root.position.set(x, d.y + y * d.s, z); B.root.rotation.y = yaw + p.yaw; B.root.scale.setScalar(d.s);
      B.body.rotation.set(p.pitch + p.sl * 1.42, 0, p.roll); B.body.position.z = -p.sl * 0.42; B.body.scale.set(1 + p.sq * 0.45, 1 - p.sq, 1 + p.sq * 0.45); // 엎드리면 몸 가운데가 발 자리에 오게
      B.head.rotation.set(p.hx - p.sl * 1.05, p.hy, p.hz); B.wl.rotation.z = -p.wl; B.wr.rotation.z = p.wr;
      for (const [f, l] of [[B.fl, p.fl], [B.fr, p.fr]]) { f.position.set(0, l + p.sl * 0.02, -p.sl * 0.62); f.rotation.x = -l * 2 + p.sl * 1.5; }
      const k = d.s * (1 - Math.min(0.45, (y - p.sl * 0.26) * 0.7)); shade.setMatrixAt(i, M.makeScale(k, 1, k * (1 + p.sl * 0.5)).setPosition(x, d.y + 0.02, z));
    });
    shade.instanceMatrix.needsUpdate = true;
  }
  return { root, tick, tri: geo.attributes.position.count / 3, dispose() { stage.dispose(); root.removeFromParent(); mesh.skeleton.dispose(); geo.dispose(); mesh.material.dispose(); shade.geometry.dispose(); shade.material.dispose(); shade.dispose(); } };
}
