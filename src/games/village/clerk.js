// 🐧 가구점 점원 (docs/dev/village.md 30장) — 얼음 클럽 펭귄과 같은 생김새를 가까이서 봐도 매끈하게 + 단정한 차림
// 옷은 몸(타원)을 살짝 띄워 감싼 천: wrap(아래, 위, 열림(y) → 앞가운데서 벌어진 각)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';

const C = { coat: 0x2f3a5c, white: 0xfbfcff, orange: 0xff9a3c, black: 0x1b2030, pink: 0xf59ab0, red: 0xd8383f, gold: 0xf2c04a, navy: 0x2f5aa8, mint: 0x6fc3ac, cream: 0xfff3dc, wood: 0xb9804e, tape: 0xffd23f, grey: 0x565e74, glass: 0x3a3f55 };
const { PI, sin, cos, sqrt } = Math, BODY = [0.36, 0.41, 0.335], HEAD = [0.312, 0.288, 0.3], BY = 0.44, HY = 0.98; // 몸·머리 타원 크기와 가운데 높이
const lerp = (a, b, t) => a + (b - a) * t, ball = (r, w = 28, h = 18, ...a) => new THREE.SphereGeometry(r, w, h, ...a);
export const CLERKS = { vest: '남색 조끼 + 빨간 나비넥타이', apron: '민트 앞치마 + 줄자', suit: '재킷 + 넥타이 + 둥근 안경' };

// 타원 겉을 따라 붙는 판. f(u, v) → [방위각(앞 = 0), 높이(-1~1)]
function skin([rx, ry, rz], cy, K, f, nu = 28, nv = 12) {
  const pos = [], nor = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [a, y] = f(i / nu, j / nv), r = sqrt(Math.max(0, 1 - y * y)), x = sin(a) * r, z = cos(a) * r, n = new THREE.Vector3(x / rx, y / ry, z / rz).normalize();
    pos.push(x * rx * K, cy + y * ry * K, z * rz * K); nor.push(n.x, n.y, n.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + nu + 1; idx.push(p, p + 1, q + 1, p, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
const oval = (E, cy, [ax, ay], w, h) => skin(E, cy, 1.012, (u, v) => { const t = -u * PI * 2, r = v, sx = cos(t) * w * r, sy = sin(t) * h * r; return [ax + sx / Math.max(0.35, sqrt(1 - Math.min(0.9, (ay + sy) ** 2))), ay + sy]; }, 32, 6);
const wrap = (y0, y1, open, K = 1.05) => skin(BODY, BY, K, (u, v) => { const y = lerp(y0, y1, v), a = open(y); return [lerp(a, PI * 2 - a, u), y]; }, 40, 14);
const front = (y0, y1, half, K = 1.06) => skin(BODY, BY, K, (u, v) => { const y = lerp(y0, y1, v), a = half(y); return [lerp(-a, a, u), y]; }, 24, 14);

/* 옷차림(kind) 하나 → { group, tick(now, dt, 나 {x, z}), greet() } · 앞 = +z */
export function makeClerk(kind = 'vest') {
  const parts = { body: [], head: [], wl: [], wr: [], feet: [] }, col = new THREE.Color();
  const add = (b, c, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts[b].push(g);
  };
  const on = (a, y, K = 1.08) => { const r = sqrt(1 - y * y); return [sin(a) * r * BODY[0] * K, BY + y * BODY[1] * K, cos(a) * r * BODY[2] * K]; }; // 몸 겉의 한 점
  // 몸
  add('body', C.coat, ball(1).scale(...BODY), 0, BY); add('body', C.white, oval(BODY, BY, [0, -0.06], 0.78, 0.84));
  add('body', C.coat, new THREE.ConeGeometry(0.12, 0.28, 12), 0, 0.17, -0.33, -2.35);
  add('head', C.coat, ball(1).scale(...HEAD), 0, HY);
  for (const s of [-1, 1]) {
    add('head', C.white, oval(HEAD, HY, [s * 0.4, 0.02], 0.45, 0.56));
    add('head', C.pink, new THREE.CircleGeometry(0.04, 18), s * 0.2, 0.895, 0.262, 0.2, s * 0.68);
    add('head', C.black, ball(0.043, 16, 12).scale(0.85, 1.2, 0.45), s * 0.112, 1.012, 0.287, 0, s * 0.36); add('head', C.white, ball(0.014, 10, 8), s * 0.112 + 0.013, 1.034, 0.306);
    add(s < 0 ? 'wl' : 'wr', C.coat, ball(0.2, 18, 14).scale(0.27, 1.2, 0.66), s * 0.035, -0.2, 0.01, 0, 0, s * 0.12);
    add('feet', C.orange, ball(0.13, 20, 10, 0, PI * 2, 0, PI / 2).scale(0.95, 0.5, 1.35), s * 0.15, 0, 0.12, 0, s * 0.25);
  }
  add('head', C.orange, new THREE.ConeGeometry(0.068, 0.15, 16).scale(1.15, 1, 0.8), 0, 0.935, 0.36, PI / 2);
  // 앞머리: 2:8 가르마처럼 단정하게 빗어 넘긴 깃털
  for (const [x, y, z, r, k] of [[0.03, 1.262, 0.1, -0.95, 1], [-0.045, 1.258, 0.09, -0.75, 0.8]]) add('head', C.coat, ball(0.062, 14, 10).scale(0.62 * k, 0.42, 1.55 * k), x, y, z, 0.28, r * 0.6);
  const bow = (c, y = 0.735, z = 0.3) => { for (const s of [-1, 1]) add('body', c, new THREE.ConeGeometry(0.066, 0.13, 14).scale(1, 1, 0.62), s * 0.072, y, z, 0.1, 0, s * PI / 2); add('body', c, ball(0.034, 14, 10), 0, y, z + 0.012); };
  const collar = () => { for (const s of [-1, 1]) add('body', C.white, new THREE.BoxGeometry(0.13, 0.055, 0.02), s * 0.085, 0.755, 0.272, -0.35, s * 0.3, s * -0.42); };
  const tag = (a, y, K) => { const [x, yy, z] = on(a, y, K); add('body', C.white, new THREE.BoxGeometry(0.115, 0.052, 0.012), x, yy, z, -0.25, a); add('body', C.gold, new THREE.BoxGeometry(0.125, 0.062, 0.008), x - sin(a) * 0.004, yy, z - cos(a) * 0.004, -0.25, a); add('body', C.grey, new THREE.BoxGeometry(0.07, 0.01, 0.014), x + sin(a) * 0.002, yy, z + cos(a) * 0.002, -0.25, a); };
  const rod = (b, c, p, q, r) => { const A = new THREE.Vector3(...p), D = new THREE.Vector3(...q).sub(A), g = new THREE.CylinderGeometry(r, r, D.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())); add(b, c, g, A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2); };
  const dot = (c, a, y, r, K) => { const [x, yy, z] = on(a, y, K); add('body', c, ball(r, 12, 8).scale(1, 1, 0.5), x, yy, z, 0, a); };
  if (kind === 'vest') {
    add('body', C.navy, wrap(-0.5, 0.66, (y) => (y < 0.02 ? 0.015 + Math.max(0, -0.3 - y) * 0.9 : 0.015 + (y - 0.02) * 1.05))); // 앞이 V로 열린 조끼
    for (const y of [-0.02, -0.17, -0.32]) dot(C.gold, 0.07, y, 0.02, 1.075);
    collar(); bow(C.red); tag(0.62, 0.3, 1.075);
  }
  if (kind === 'apron') {
    add('body', C.mint, front(-0.86, -0.02, () => 1.25)); add('body', C.mint, front(-0.03, 0.44, (y) => lerp(0.86, 0.6, y / 0.44)));
    add('body', C.white, front(-0.06, 0.02, () => PI, 1.085)); // 허리끈
    add('body', C.cream, front(-0.52, -0.2, () => 0.46, 1.08)); add('body', C.wood, front(-0.215, -0.185, () => 0.47, 1.085)); // 주머니
    for (const s of [-1, 1]) add('body', C.mint, skin(BODY, BY, 1.05, (u, v) => [s * lerp(0.5, 0.95, v) + (u - 0.5) * 0.17, lerp(0.42, 0.8, v)], 4, 10));
    collar(); bow(C.red);
    { const pts = [[0.26, 0.02], [0.27, 0.3], [0.2, 0.62], [0, 0.72], [-0.2, 0.62], [-0.27, 0.3], [-0.26, -0.12]].map(([x, y], i) => { const a = Math.atan2(x, i === 3 ? -0.2 : 0.24); return new THREE.Vector3(...on(i === 3 ? PI : a * 1.0, y, 1.11)); }); add('body', C.tape, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.017, 8)); } // 목에 건 줄자
    for (const [a, k] of [[0.83, 0.02], [-0.83, -0.12]]) dot(C.grey, a, k - 0.03, 0.028, 1.11);
    rod('head', C.red, [0.312, 1.1, -0.06], [0.306, 1.07, 0.13], 0.017); rod('head', C.cream, [0.306, 1.07, 0.13], [0.303, 1.063, 0.165], 0.012); // 귀에 꽂은 연필
  }
  if (kind === 'suit') {
    add('body', C.grey, wrap(-0.72, 0.7, (y) => (y < -0.08 ? 0.02 + Math.max(0, -0.35 - y) * 1.1 : 0.02 + (y + 0.08) * 0.78)));
    for (const s of [-1, 1]) add('body', 0x6d7690, skin(BODY, BY, 1.066, (u, v) => { const y = lerp(-0.08, 0.66, v), a = 0.02 + (y + 0.08) * 0.78; return [s * (s > 0 ? lerp(a, a + 0.24 * sin(v * PI * 0.8 + 0.3), u) : lerp(a + 0.24 * sin(v * PI * 0.8 + 0.3), a, u)), y]; }, 6, 12)); // 깃
    dot(C.black, 0.07, -0.17, 0.022, 1.075); dot(C.black, 0.07, -0.34, 0.022, 1.075);
    collar(); add('body', C.red, ball(0.036, 14, 10).scale(1.05, 0.9, 0.8), 0, 0.728, 0.305);
    add('body', C.red, skin(BODY, BY, 1.045, (u, v) => { const y = lerp(-0.1, 0.62, v); return [(u - 0.5) * lerp(0.02, 0.2, Math.min(1, (y + 0.1) * 6)) * lerp(1.35, 0.75, v), y]; }, 4, 16));
    add('body', C.white, new THREE.ConeGeometry(0.045, 0.06, 4).scale(1, 1, 0.3), ...on(0.66, 0.36, 1.085), -0.25, 0.66); tag(-0.66, 0.3, 1.075);
    for (const s of [-1, 1]) add('head', C.glass, new THREE.TorusGeometry(0.078, 0.0105, 8, 26), s * 0.115, 1.012, 0.318, 0, s * 0.26); // 둥근 안경
    add('head', C.glass, new THREE.TorusGeometry(0.036, 0.009, 6, 12, PI), 0, 1.012, 0.335);
    for (const s of [-1, 1]) { rod('head', C.glass, [s * 0.188, 1.022, 0.302], [s * 0.292, 1.022, 0.15], 0.009); rod('head', C.glass, [s * 0.292, 1.022, 0.15], [s * 0.318, 1.015, -0.03], 0.009); }
  }
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON, side: THREE.DoubleSide }), group = new THREE.Group(), B = {};
  for (const k of ['feet', 'body', 'head', 'wl', 'wr']) { const g = mergeGeometries(parts[k]); parts[k].forEach((q) => q.dispose()); const m = new THREE.Mesh(g, mat); m.castShadow = true; B[k] = m; }
  const PV = { body: [0, 0.08, 0], head: [0, 0.76, 0], wl: [-0.3, 0.68, 0], wr: [0.3, 0.68, 0] }, J = {}; // 돌아가는 축 자리
  for (const k of ['body', 'head', 'wl', 'wr']) { const j = J[k] = new THREE.Group(); j.position.set(...PV[k]); if (k === 'body' || k === 'head') B[k].position.set(-PV[k][0], -PV[k][1], -PV[k][2]); j.add(B[k]); }
  group.add(B.feet, J.body); for (const k of ['head', 'wl', 'wr']) { J[k].position.y -= PV.body[1]; J.body.add(J[k]); }
  let hi = -9, look = 0, now0 = 0; const sm = (x) => Math.max(0, Math.min(1, x));
  return {
    group, tri: Object.values(B).reduce((a, m) => a + m.geometry.attributes.position.count / 3, 0),
    greet() { hi = now0; }, // 꾸벅 인사하고 날개 흔들기
    tick(now, dt, me) {
      now0 = now; const t = now - hi, bowK = t < 1.1 ? sin(sm(t / 1.1) * PI) : 0, wave = t > 1 && t < 3.4 ? Math.min(sm((t - 1) * 4), sm((3.4 - t) * 4)) : 0;
      let a = 0; if (me) { const dx = me.x - group.position.x, dz = me.z - group.position.z; a = Math.atan2(dx, dz) - group.rotation.y; a = Math.atan2(sin(a), cos(a)); a = Math.hypot(dx, dz) < 5 ? Math.max(-1, Math.min(1, a)) : 0; }
      look += (a - look) * (1 - Math.exp(-dt * 5));
      J.body.rotation.set(bowK * 0.5, look * 0.25, sin(now * 1.5) * 0.012); J.body.scale.y = 1 + sin(now * 2.4) * 0.008;
      J.head.rotation.set(bowK * 0.25 + sin(now * 0.7) * 0.02, look * 0.6, sin(now * 0.9) * 0.025);
      J.wr.rotation.z = wave * (2.25 + sin(now * 11) * 0.3) + 0.06 + sin(now * 2.4) * 0.03; J.wl.rotation.z = -0.06 - sin(now * 2.4) * 0.03 - bowK * 0.2;
    },
    dispose() { for (const m of Object.values(B)) m.geometry.dispose(); mat.dispose(); },
  };
}
