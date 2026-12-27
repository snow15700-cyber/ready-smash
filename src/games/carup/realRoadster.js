// 🚗 '광장 톤의 실차' 로드스터 시안 (docs/dev/carup.md 3-2, 목표 그림 ref/carup/5-real-roadster.jpg)
//  5강 클래식 오픈카 · 8강 서킷 경주차 · 11강 진주 흰색. 돌려주는 모양은 roadsterBodies.js와 같음 (carTuner.js가 끼움)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { curve, makeLoft, mix, ribbon, sheet, smooth, tube } from './bodyLoft.js';
import { realWheel } from './realWheel.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function buildRealRoadster({ lv, carHex: rawHex, geo, mat, basicMat }) {
  const carHex = new THREE.Color(rawHex).lerp(new THREE.Color(0xb83a06), 0.5).getHex(); // 진짜 도장처럼 조금 깊은 색으로
  const plat = lv >= 11, race = lv >= 8 && !plat;
  const wr = 0.41, tireW = race ? 0.31 : plat ? 0.28 : 0.25, axF = -1.37, axR = 1.3, R = wr + (race ? 0.055 : 0.065), z0 = -2.16, z1 = 2.14, low = race ? 0.05 : plat ? 0.035 : 0;
  const pbr = (color, roughness, metalness, o = {}) => mat(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o }));
  const M = {
    paint: mat(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: plat ? 0.26 : 0.3, metalness: plat ? 0.12 : 0.08, clearcoat: 1, clearcoatRoughness: 0.08 })),
    chrome: pbr(0xe9edf2, 0.12, 0.95), black: pbr(0x1b1d21, 0.55, 0.1), carbon: pbr(0x1c1e22, 0.6, 0.05), gap: pbr(plat ? 0x6f6a66 : 0x3a1606, 0.9, 0), dark: pbr(0x101114, 0.95, 0, { side: THREE.DoubleSide }),
    leather: pbr(plat ? 0xa35a2c : 0x7d3f20, 0.62, 0), seam: pbr(plat ? 0x7f4320 : 0x5b2c15, 0.7, 0), cloth: pbr(0x24221f, 0.92, 0), line: pbr(carHex, 0.35, 0.1), body: pbr(plat ? 0xf3f0ea : carHex, 0.3, 0.1), rubber: pbr(0x17181a, 0.85, 0),
    reflector: pbr(0xdfe5ea, 0.18, 0.85), bulb: basicMat(0xffe9b8), amber: pbr(0xe8821e, 0.25, 0.05, { emissive: 0x7a3200, emissiveIntensity: 0.5 }), red: basicMat(0xd6202a), white: pbr(0xf2f2ee, 0.5, 0),
    glass: mat(new THREE.MeshPhysicalMaterial({ color: race ? 0x5b6b74 : 0x9fb6bd, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })),
    lens: mat(new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false })),
  };
  const bodyGroup = new THREE.Group(), headMeshes = [], frontBumpers = [], doorPivots = []; let wingGroup = null;
  const put = (g, m, to = bodyGroup, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(geo(g), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };
  const soft = (w, h, d, r = 0.05, s = 1) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

  // ── 차체 한 장
  const flare = race ? 0.13 : plat ? 0.05 : 0.018, bump = (z, a) => Math.exp(-(((z - a) / 0.5) ** 2) * 1.4);
  const plan = curve([[z0, 0.86], [-1.85, 0.9], [-1.4, 0.955], [-0.7, 0.985], [0.1, 1], [1.0, 0.99], [1.6, 0.95], [z1, 0.88]]);
  const OP = [-0.36, 1.02], OW = 0.745;
  const loft = makeLoft({
    z0, z1, nose: { len: 0.42, y: 0.53, w: 0.8 }, tail: { len: 0.34, y: 0.58, w: 0.86 },
    W: (z) => 1.0 * plan(z) + flare * (bump(z, axF) + bump(z, axR)),
    yF: (() => { const f = curve([[z0, 0.845], [-1.8, 0.895], [-1.35, 0.93], [-0.7, 0.915], [0.0, 0.875], [0.5, 0.87], [1.2, 0.93], [1.65, 0.885], [z1, 0.79]]); return (z) => f(z) + (low + 0.03) * (bump(z, axF) + bump(z, axR)); })(),
    yC: curve([[z0, 0.8], [-1.8, 0.9], [-1.3, 0.965], [-0.7, 1.0], [-0.36, 1.005], [0.4, 0.95], [1.02, 0.945], [1.5, 0.905], [z1, 0.79]]),
    yB: curve([[z0, 0.3], [-1.6, 0.25], [0, 0.23], [1.6, 0.26], [z1, 0.34]]),
    arches: [{ z: axF, y: wr + low, r: R }, { z: axR, y: wr + low, r: R }],
    openEnds: OP, open: (z) => { const k = (z - (OP[0] + OP[1]) / 2) / ((OP[1] - OP[0]) / 2); return Math.abs(k) >= 1 ? 0 : OW * Math.pow(1 - Math.abs(k) ** 7, 1 / 4); },
  });
  const paint = new THREE.Color(plat ? 0xf3f0ea : carHex), wob = (a, b) => 0.5 + 0.25 * Math.sin(a * 7.3 + b * 11) + 0.25 * Math.sin(a * 17.1 - b * 5);
  const shade = (x, y, z) => {
    let s = 0.32 * (1 - smooth(0.2, 0.42, y)), d = (1 - smooth(0.26, 0.5, y + 0.09 * (wob(z, y) - 0.5))) * 0.55;
    for (const a of [axF, axR]) { const q = Math.hypot(z - a, y - wr) - R; if (x > 0.6 && q < 0.16) { s = Math.max(s, 0.26 * (1 - smooth(0, 0.09, q))); d = Math.max(d, (1 - smooth(0, 0.16, q)) * 0.34 * (z > a ? 1 : 0.5) * wob(y * 3, z * 2)); } }
    return [s, d];
  };
  const B = loft.body({ up: 8, down: 11, color: paint, shade }); put(B.g, M.paint);
  // 앞뒤 아래턱: 옆 철판 아랫단을 가운데로 이은 면 (그릴·번호판 아래)
  for (const rear of [false, true]) { const L = rear ? 0.34 : 0.42; put(sheet((u, v) => { const k = 1 - Math.cos((v * Math.PI) / 2), z = rear ? z1 - 0.0006 - L * k : z0 + 0.0006 + L * k, c = loft.sect(z), n = c.n - 1; return V((rear ? 1 : -1) * (1 - 2 * u) * c.xs[n], c.ys[n], z); }, 20, 9), M.body); }
  for (const rear of [false, true]) { const z = rear ? z1 - 0.0006 : z0 + 0.0006, c = loft.sect(z), w = c.xs[c.n - 1]; put(sheet((u, v) => { const x = (rear ? 1 : -1) * (2 * u - 1) * w; return V(x, mix(c.ys[c.n - 1], loft.topAt(z, x).y, v), z); }, 12, 1), M.body, bodyGroup, 0, 0, 0, false); }
  const onTop = (z, x) => ({ p: loft.topAt(z, x), n: loft.normal((a, b) => loft.topAt(a, b), z, x) }), onSide = (z, y, sd) => { const p = loft.sideAt(z, y, sd), n = loft.normal((a, b) => loft.sideAt(a, b, 1), z, y); n.x = Math.abs(n.x) * sd; if (n.x * sd < 0.2) n.set(sd, 0, 0); return { p, n }; };
  const up = (q) => { if (q.n.y < 0) q.n.negate(); return q; };
  const top = (z, x) => up(onTop(z, x));
  const walk = (keys, step = 0.09) => { const o = []; for (let i = 0; i < keys.length; i++) { const a = keys[i], b = keys[i + 1]; if (!b) { o.push(a); break; } const n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / step)); for (let j = 0; j < n; j++) o.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)]); } return o; };
  const topLine = (keys, w, m, lift, closed) => put(ribbon(walk(keys).map(([z, x]) => top(z, x)), w, lift, closed), m, bodyGroup, 0, 0, 0, false);
  const sideLine = (keys, w, m, sd, lift, to = bodyGroup) => { const l = walk(keys).map(([z, y]) => onSide(z, y, sd)); const g = ribbon(l, w, lift); if (sd < 0) { /* 띠는 법선 쪽이 앞이라 그대로 */ } return put(g, m, to, 0, 0, 0, false); };

  // 속: 바닥·바퀴 집·조종석 벽
  put(new THREE.BoxGeometry(1.36, 0.1, 3.7), M.dark, bodyGroup, 0, 0.29, 0, false);
  const skirt = (list, f) => { for (const sd of [1, -1]) put(sheet((u, v) => { const k = u * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), t = k - i, a = list[i], b = list[i + 1], p = f(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), v); return V(sd * p[0], p[1], p[2]); }, list.length - 1, 1), M.dark, bodyGroup, 0, 0, 0, false); };
  for (const a of [axF, axR]) skirt(B.arch.filter((q) => Math.abs(q[2] - a) < R + 0.01), (x, y, z, v) => [mix(x - 0.004, 0.59, v), y, z]);
  for (const a of [axF, axR]) for (const sd of [1, -1]) put(new THREE.CircleGeometry(R + 0.03, 18, -0.22, Math.PI + 0.44), M.dark, bodyGroup, sd * 0.6, wr + low, a, false).rotation.y = (sd * Math.PI) / 2; // 바퀴 집 안쪽 벽 (건너편이 비치지 않게)
  skirt(B.edge, (x, y, z, v) => [x * (1 - 0.06 * v), mix(y - 0.004, 0.34, v), z]);
  for (const [z, w] of [[OP[0] + 0.02, 1.3], [OP[1] - 0.02, 1.3]]) put(new THREE.BoxGeometry(w, 0.58, 0.02), M.dark, bodyGroup, 0, 0.62, z, false);
  put(new THREE.BoxGeometry(1.4, 0.03, 1.36), M.cloth, bodyGroup, 0, 0.36, 0.33, false);
  // 바퀴 집 테두리 (철판이 접힌 두께)
  for (const a of [axF, axR]) for (const sd of [1, -1]) put(tube(B.arch.filter((q) => Math.abs(q[2] - a) < R - 0.002).map(([x, y, z]) => V(sd * (x + 0.002), y, z)), race ? 0.02 : 0.013, { seg: 26, round: 4 }), M.body);
  // 조종석 테두리
  const rim = [...B.edge.map(([x, y, z]) => V(x, y + 0.004, z)), ...[...B.edge].reverse().map(([x, y, z]) => V(-x, y + 0.004, z))].filter((p, i, l) => !i || p.distanceTo(l[i - 1]) > 0.02);
  put(tube(rim, 0.022, { seg: 64, round: 5, closed: true }), M.black);

  // 틈·몰딩
  const dz0 = -0.27, dz1 = 0.78, doorTop = 0.84, G = 0.013;
  for (const sd of [1, -1]) {
    sideLine([[dz0, doorTop], [dz0 - 0.01, 0.42], [dz0 + 0.05, 0.335], [dz1 - 0.12, 0.335], [dz1 - 0.02, 0.46], [dz1, doorTop]], G, M.gap, sd, 0.004);
    if (!plat) { const h = onSide(dz1 - 0.12, 0.745, sd); const k = put(soft(0.035, 0.03, 0.15, 0.014), M.chrome, bodyGroup, h.p.x + sd * 0.014, h.p.y, h.p.z); k.rotation.y = 0; }
    if (!race) for (const l of plat ? [[[axF + R + 0.1, 0.69], [dz0 - 0.02, 0.69]], [[dz1 + 0.02, 0.685], [axR - R - 0.02, 0.685]]] : [[[axF + R + 0.1, 0.69], [axR - R - 0.06, 0.685]]]) sideLine(l, 0.017, plat ? M.line : M.chrome, sd, 0.008);
    if (plat) sideLine([[axF - 0.35, 0.865], [axF + 0.3, 0.87], [dz0 - 0.08, 0.835]], 0.012, M.line, sd, 0.007);
    sideLine([[axF + R + 0.004, 0.27], [axR - R - 0.004, 0.27]], 0.07, race ? M.carbon : M.black, sd, 0.008);
    // 옆 깜빡이 · 거울
    const s = onSide(axF - R - 0.1, 0.66, sd); put(new THREE.SphereGeometry(0.035, 8, 5), M.amber, bodyGroup, s.p.x, s.p.y, s.p.z, false).scale.set(0.5, 1, 1.5);
    const mr = top(-0.42, sd * 0.79), arm = V(mr.p.x + sd * 0.07, mr.p.y + 0.13, mr.p.z); put(tube([mr.p.clone(), V(mr.p.x + sd * 0.03, mr.p.y + 0.08, mr.p.z), arm], 0.011, { seg: 6, round: 5 }), race ? M.black : M.chrome);
    const mh = put(new THREE.SphereGeometry(0.078, 12, 7), race ? M.black : plat ? M.body : M.chrome, bodyGroup, arm.x + sd * 0.03, arm.y + 0.025, arm.z); mh.scale.set(1.15, 0.85, 0.6);
    put(new THREE.CircleGeometry(0.066, 14), M.reflector, bodyGroup, arm.x + sd * 0.03, arm.y + 0.025, arm.z + 0.048, false).scale.set(1.12, 0.84, 1);
  }
  topLine([[-0.46, -0.6], [-1.72, -0.47], [-1.86, -0.36], [-1.88, 0], [-1.86, 0.36], [-1.72, 0.47], [-0.46, 0.6], [-0.43, 0]], G, M.gap, 0.004, true);
  topLine([[1.24, -0.58], [1.86, -0.5], [1.9, 0], [1.86, 0.5], [1.24, 0.58], [1.2, 0]], G, M.gap, 0.004, true);
  if (plat) topLine([[-0.56, -0.49], [-1.62, -0.37], [-1.74, -0.26], [-1.76, 0], [-1.74, 0.26], [-1.62, 0.37], [-0.56, 0.49], [-0.53, 0]], 0.014, M.line, 0.006, true);
  if (race) { // 보닛 숨구멍 + 가죽 끈 자리 고리
    for (const sd of [1, -1]) for (let i = 0; i < 5; i++) { const q = top(-1.0 + i * 0.075, sd * 0.32), o = put(soft(0.2, 0.012, 0.03, 0.006, 1), M.black, bodyGroup, q.p.x, q.p.y + 0.004, q.p.z, false); o.rotation.x = -0.25; }
    for (const sd of [1, -1]) { const q = top(-1.66, sd * 0.36); put(new THREE.CylinderGeometry(0.032, 0.034, 0.02, 12), M.chrome, bodyGroup, q.p.x, q.p.y + 0.008, q.p.z, false); }
  }

  // ── 앞: 그릴 · 램프 · 범퍼
  const gw = race ? 0.54 : 0.5, gy0 = race ? 0.395 : 0.42, gy1 = 0.63;
  const gx = (v, u) => (u * 2 - 1) * gw * (0.9 + 0.1 * Math.sin(v * Math.PI)) * (v < 0.12 ? 0.93 + v * 0.58 : v > 0.88 ? 0.93 + (1 - v) * 0.58 : 1), gp = (u, v, off) => { const p = loft.faceAt(gx(v, u), mix(gy0, gy1, v)); p.z -= off; return p; };
  put(sheet((u, v) => gp(u, v, 0.006), 16, 6), M.dark, bodyGroup, 0, 0, 0, false);
  const ring = []; for (let i = 0; i <= 14; i++) ring.push(gp(i / 14, 0, 0.012)); for (let i = 1; i <= 4; i++) ring.push(gp(1, i / 5, 0.012)); for (let i = 14; i >= 0; i--) ring.push(gp(i / 14, 1, 0.012)); for (let i = 4; i >= 1; i--) ring.push(gp(0, i / 5, 0.012));
  put(tube(ring, race ? 0.017 : 0.021, { seg: 52, round: 5, closed: true }), race ? M.black : M.chrome);
  const mesh = race ? M.carbon : M.chrome, th = race ? 0.004 : 0.0055;
  for (let i = 1; i < (race ? 7 : 6); i++) put(tube(Array.from({ length: 9 }, (_, k) => gp(k / 8, i / (race ? 7 : 6), 0.012)), th, { seg: 8, round: 3 }), mesh, bodyGroup, 0, 0, 0, false);
  for (let i = 1; i < 22; i++) put(tube([gp(i / 22, 0.02, 0.014), gp(i / 22, 0.5, 0.014), gp(i / 22, 0.98, 0.014)], th * 0.9, { seg: 2, round: 3 }), mesh, bodyGroup, 0, 0, 0, false);
  const lamp = (x, y, r, z, main) => { // 깊이가 있는 유리 램프
    const g = new THREE.Group(); g.position.set(x, y, z); bodyGroup.add(g);
    const bowl = put(new THREE.SphereGeometry(r * 0.95, 14, 3, 0, Math.PI * 2, 0, Math.PI / 2), M.reflector, g, 0, 0, 0.0, false); bowl.rotation.x = Math.PI / 2; bowl.scale.y = 0.16; bowl.material.side = THREE.DoubleSide;
    const shell = put(new THREE.CylinderGeometry(r * 1.06, r * 1.0, 0.34, 22, 1, true), main ? M.body : M.chrome, g, 0, 0, 0.17); shell.rotation.x = -Math.PI / 2;
    put(new THREE.TorusGeometry(r * 1.02, r * 0.075, 6, 24), M.chrome, g, 0, 0, -0.004);
    const b = put(new THREE.SphereGeometry(r * (plat ? 0.62 : 0.46), 12, 5), M.bulb, g, 0, 0, 0.0, false); b.scale.z = 0.35;
    const lens = put(new THREE.SphereGeometry(r, 18, 4, 0, Math.PI * 2, 0, Math.PI / 2), M.lens, g, 0, 0, -0.006, false); lens.rotation.x = -Math.PI / 2; lens.scale.y = 0.34;
    if (main) { const h = put(new THREE.CircleGeometry(r * 0.3, 12), M.bulb, bodyGroup, x, y, z - 0.075, false); h.rotation.y = Math.PI; h.visible = false; headMeshes.push(h); }
  };
  for (const sd of [1, -1]) {
    const lx = 0.69, ly = 0.715, lz = loft.face(lx, ly - 0.1) - 0.022; lamp(sd * lx, ly, 0.142, lz, true);
    const iy = 0.5, iz = loft.face(0.7, iy); const q = put(new THREE.SphereGeometry(0.052, 10, 6), M.amber, bodyGroup, sd * 0.7, iy, iz, false); q.scale.z = 0.5; const t = put(new THREE.TorusGeometry(0.053, 0.009, 6, 18), M.chrome, bodyGroup, sd * 0.7, iy, iz - 0.004, false); t.rotation.y = -sd * 0.35;
    if (plat) lamp(sd * 0.4, 0.5, 0.082, loft.face(0.4, 0.5) - 0.075, false);
    // 뒤 등
    const rz = loft.face(0.72, 0.64, true), a = put(new THREE.SphereGeometry(0.07, 12, 7), M.red, bodyGroup, sd * 0.72, 0.67, rz - 0.005, false); a.scale.set(0.8, 1.25, 0.5); const c = put(new THREE.TorusGeometry(0.072, 0.012, 6, 20), M.chrome, bodyGroup, sd * 0.72, 0.67, rz, false); c.scale.set(0.82, 1.27, 1);
    const am = put(new THREE.SphereGeometry(0.036, 8, 6), M.amber, bodyGroup, sd * 0.72, 0.53, loft.face(0.72, 0.53, true) - 0.004, false); am.scale.z = 0.5;
  }
  const bar = (rear) => { // 크롬 범퍼 + 세움쇠
    const s = rear ? 1 : -1, pts = []; for (let i = -6; i <= 6; i++) { const x = (i / 6) * 0.87, z = (rear ? z1 : z0) + s * 0.075 - s * 0.34 * Math.pow(Math.abs(i / 6), 3.2); pts.push(V(x, 0.37, z)); }
    const o = put(tube(pts, 0.036, { seg: 34, round: 8, flat: 1.45 }), M.chrome); if (!rear) frontBumpers.push(o);
    for (const sd of [1, -1]) { put(new THREE.CapsuleGeometry(0.034, 0.12, 4, 8), M.chrome, bodyGroup, sd * 0.4, 0.395, (rear ? z1 : z0) + s * 0.1).scale.z = 1.3; const st = put(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), M.black, bodyGroup, sd * 0.4, 0.37, (rear ? z1 : z0) - s * 0.03, false); st.rotation.x = Math.PI / 2; }
  };
  if (!race && !plat) { bar(false); bar(true); }
  if (!plat || true) { // 앞 립: 5강 얇게 · 8강 크게 · 11강 없음에 가깝게
    const d = race ? 0.13 : 0.035, y = race ? 0.2 : 0.265, pts = (o) => (u) => { const x = (u * 2 - 1) * (race ? 0.95 : 0.84), k = Math.abs(u * 2 - 1); return V(x, y, z0 + 0.09 - o + 0.36 * Math.pow(k, 2.8)); };
    for (const [yy, flip] of [[0.012, 1], [-0.012, 0]]) put(sheet((u, v) => { const p = pts(mix(d, -0.3, flip ? v : 1 - v))(u); p.y += yy; return p; }, 22, 1), race ? M.carbon : M.black);
    const e = put(tube(Array.from({ length: 13 }, (_, i) => pts(d)(i / 12)), 0.014, { seg: 26, round: 6 }), race ? M.carbon : M.black); if (!frontBumpers.length) frontBumpers.push(e);
    if (race) { put(sheet((u, v) => { const x = (u * 2 - 1) * 0.86, k = Math.abs(u * 2 - 1); return V(x, mix(0.2, 0.34, v), z0 + 0.07 + 0.36 * Math.pow(k, 2.8)); }, 22, 1), M.carbon); for (const sd of [1, -1]) put(soft(0.018, 0.13, 0.26, 0.008, 1), M.carbon, bodyGroup, sd * 0.95, 0.25, z0 + 0.42); }
    if (plat) for (const x of [-0.24, 0, 0.24]) { const q = loft.faceAt(x, 0.36); const o = put(soft(0.19, 0.055, 0.03, 0.02), M.dark, bodyGroup, x, 0.36, q.z + 0.002, false); o.rotation.x = -0.35; }
  }
  // 뒤: 번호판(글자 없음) · 배기구
  put(soft(0.46, 0.14, 0.02, 0.012, 1), M.white, bodyGroup, 0, 0.56, z1 + 0.004); put(soft(0.5, 0.18, 0.016, 0.012, 1), M.black, bodyGroup, 0, 0.56, z1 - 0.002);
  const exX = race || plat ? 0.42 : 0.42; for (const sd of race || plat || lv >= 9 ? [1, -1] : [1]) { const e = put(new THREE.CylinderGeometry(race ? 0.062 : 0.045, race ? 0.062 : 0.045, 0.3, 16, 1, true), M.chrome, bodyGroup, sd * exX, 0.27, z1 - 0.13); e.rotation.x = Math.PI / 2; const i = put(new THREE.CylinderGeometry(race ? 0.055 : 0.04, race ? 0.055 : 0.04, 0.28, 14), M.dark, bodyGroup, sd * exX, 0.27, z1 - 0.132, false); i.rotation.x = Math.PI / 2; put(new THREE.TorusGeometry(race ? 0.06 : 0.044, 0.007, 6, 18), M.chrome, bodyGroup, sd * exX, 0.27, z1 + 0.02, false); }

  // ── 앞유리
  const hW = race ? 0.33 : 0.42, wsp = (u, v) => { const s = u * 2 - 1, w = mix(0.79, 0.68, v); return V(s * w, mix(loft.topAt(-0.42, s * 0.79).y - 0.005, 1.0 + hW - 0.03 * s * s, v), -0.5 + 0.1 * s * s + v * hW * 0.72); };
  put(sheet(wsp, 14, 4), M.glass, bodyGroup, 0, 0, 0, false);
  const fr = []; for (let i = 0; i <= 5; i++) fr.push(wsp(0, i / 5)); for (let i = 1; i <= 12; i++) fr.push(wsp(i / 12, 1)); for (let i = 4; i >= 0; i--) fr.push(wsp(1, i / 5));
  put(tube(fr, 0.017, { seg: 56, round: 6 }), race ? M.black : M.chrome); put(tube(Array.from({ length: 13 }, (_, i) => wsp(i / 12, 0)), 0.016, { seg: 24, round: 5 }), M.black);
  for (const x of [0.32, -0.32]) { const a = wsp(0.5 + x / 1.6, 0.02), b = wsp(0.5 + (x - 0.24) / 1.6, 0.34); for (const p of [a, b]) p.z -= 0.012; put(tube([a, b], 0.006, { seg: 3, round: 4 }), M.black, bodyGroup, 0, 0, 0, false); }

  // ── 조종석: 계기판 · 운전대 · 의자
  put(soft(1.4, 0.16, 0.2, 0.06), plat ? M.leather : M.black, bodyGroup, 0, 0.86, -0.25); 
  for (const [x, r] of [[-0.5, 0.05], [-0.36, 0.05], [-0.1, 0.034], [0.0, 0.034], [0.1, 0.034]]) { const c = put(new THREE.CylinderGeometry(r, r, 0.012, 16), M.white, bodyGroup, x, 0.87, -0.148, false); c.rotation.x = Math.PI / 2; const t = put(new THREE.TorusGeometry(r, 0.007, 5, 18), M.chrome, bodyGroup, x, 0.87, -0.145, false); void t; }
  const sw = new THREE.Group(); sw.position.set(-0.4, 0.87, 0.0); sw.rotation.x = -0.42; bodyGroup.add(sw); put(new THREE.TorusGeometry(0.165, 0.016, 8, 26), race ? M.black : M.leather, sw); for (let i = 0; i < 3; i++) { const s = put(new THREE.BoxGeometry(0.02, 0.15, 0.008), M.chrome, sw, Math.sin(i * 2.094) * 0.08, -Math.cos(i * 2.094) * 0.08, 0, false); s.rotation.z = i * 2.094; } put(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), M.black, sw, 0, 0, 0, false).rotation.x = Math.PI / 2;
  put(soft(0.2, 0.2, 1.05, 0.05), M.cloth, bodyGroup, 0, 0.44, 0.3, false); put(new THREE.CylinderGeometry(0.01, 0.014, 0.16, 6), M.chrome, bodyGroup, 0, 0.6, 0.05, false); put(new THREE.SphereGeometry(0.03, 10, 8), M.black, bodyGroup, 0, 0.69, 0.05, false);
  for (const sd of [1, -1]) {
    const s = new THREE.Group(); s.position.set(sd * 0.4, 0, 0); bodyGroup.add(s);
    put(soft(0.5, 0.15, 0.52, 0.06), M.leather, s, 0, 0.5, 0.42);
    const bk = new THREE.Group(); bk.position.set(0, 0.54, 0.7); bk.rotation.x = 0.2; s.add(bk);
    const bh = race || plat ? 0.66 : 0.54; put(soft(0.5, bh, 0.13, 0.062, 2), M.leather, bk, 0, bh / 2, 0);
    for (const e of [1, -1]) { put(soft(0.075, bh * 0.72, 0.19, 0.036), M.leather, bk, e * 0.225, bh * 0.4, -0.05); put(soft(0.07, 0.1, 0.46, 0.035), M.leather, s, e * 0.22, 0.57, 0.42); }
    for (let i = -2; i <= 2; i++) { put(new THREE.BoxGeometry(0.008, bh * 0.62, 0.006), M.seam, bk, i * 0.066, bh * 0.42, -0.067, false); put(new THREE.BoxGeometry(0.008, 0.006, 0.36), M.seam, s, i * 0.066, 0.576, 0.4, false); }
    if (race) for (const e of [0.09, -0.09]) put(soft(0.07, 0.04, 0.02, 0.012, 1), M.black, bk, e, bh * 0.83, -0.068, false);
    if (plat) { const f = put(new THREE.SphereGeometry(0.25, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), M.body, bodyGroup, sd * 0.4, loft.topAt(1.3, 0.4).y - 0.05, 1.33); f.scale.set(0.82, 0.95, 1.5); }
  }
  if (!race && !plat) { // 접어 둔 천 지붕
    put(soft(1.42, 0.13, 0.27, 0.062, 2), M.cloth, bodyGroup, 0, 0.985, 1.03); put(soft(1.3, 0.08, 0.2, 0.038, 2), M.cloth, bodyGroup, 0, 1.055, 1.02); for (const x of [0.45, -0.45]) put(soft(0.035, 0.16, 0.285, 0.01, 1), M.leather, bodyGroup, x, 1.0, 1.03, false);
  }
  if (race) { // 롤바 · 날개
    const hoop = [V(-0.68, 0.7, 0.98), V(-0.67, 1.15, 0.98), V(-0.6, 1.34, 0.98), V(-0.42, 1.4, 0.98), V(0.42, 1.4, 0.98), V(0.6, 1.34, 0.98), V(0.67, 1.15, 0.98), V(0.68, 0.7, 0.98)]; put(tube(hoop, 0.03, { seg: 44, round: 8 }), M.black);
    put(tube([V(-0.66, 1.12, 0.98), V(0.66, 1.12, 0.98)], 0.022, { seg: 2, round: 7 }), M.black); for (const sd of [1, -1]) put(tube([V(sd * 0.56, 1.33, 0.99), V(sd * 0.6, 0.93, 1.5)], 0.024, { seg: 2, round: 7 }), M.black);
    wingGroup = new THREE.Group(); wingGroup.position.set(0, 0.86, 1.9); bodyGroup.add(wingGroup); const foil = new THREE.Shape(); foil.moveTo(-0.17, 0); foil.quadraticCurveTo(-0.16, 0.035, -0.04, 0.034); foil.quadraticCurveTo(0.1, 0.03, 0.18, 0.055); foil.quadraticCurveTo(0.08, 0.005, -0.04, -0.008); foil.quadraticCurveTo(-0.15, -0.018, -0.17, 0);
    const fg = new THREE.ExtrudeGeometry(foil, { depth: 1.84, bevelEnabled: false, curveSegments: 6 }); fg.translate(0, 0, -0.92); fg.rotateY(-Math.PI / 2); put(fg, M.carbon, wingGroup, 0, 0.36, 0.05);
    for (const sd of [1, -1]) { put(soft(0.016, 0.17, 0.4, 0.007, 1), M.carbon, wingGroup, sd * 0.925, 0.35, 0.07); const st = put(soft(0.02, 0.38, 0.11, 0.009, 1), M.black, wingGroup, sd * 0.5, 0.18, 0.01); st.rotation.x = 0.12; put(new THREE.BoxGeometry(0.018, 0.03, 0.34), M.line, wingGroup, sd * 0.927, 0.42, 0.07, false); }
  }

  // ── 11강: 위로 열리는 문 (겉면에서 떼어 낸 판)
  if (plat) for (const sd of [1, -1]) {
    const piv = new THREE.Group(); piv.rotation.order = 'YXZ'; const hinge = loft.sideAt(dz0, 0.6, sd); piv.position.set(hinge.x, 0.6, dz0); bodyGroup.add(piv);
    const skin = (off, m, a = 0, top0 = 0.835) => { const f = (u, v) => { const z = mix(dz0 + 0.012 + a, dz1 - 0.012 - a, u), y = mix(0.35 + a, top0, v), q = onSide(z, y, sd); return q.p.addScaledVector(q.n, off); }; const g = sheet(sd > 0 ? (u, v) => f(1 - u, v) : f, 12, 12); return [g, m]; };
    const [g1] = skin(0.026), [g2] = skin(-0.03, null, 0.02, 0.77), inner = skin(0.006, M.dark, 0.012, 0.74)[0]; put(inner, M.dark, bodyGroup, 0, 0, 0, false);
    for (const [g, m] of [[g1, M.body], [g2, M.leather]]) { g.translate(-piv.position.x, -piv.position.y, -piv.position.z); const o = put(g, m, piv); if (m === M.leather) { m.side = THREE.DoubleSide; } void o; }
    const ln = (y) => { const g = ribbon(walk([[dz0 + 0.03, y], [dz1 - 0.03, y - 0.005]]).map(([z, yy]) => onSide(z, yy, sd)), 0.017, 0.034); g.translate(-piv.position.x, -piv.position.y, -piv.position.z); put(g, M.line, piv, 0, 0, 0, false); }; ln(0.69);
    const h = onSide(dz1 - 0.12, 0.76, sd); put(soft(0.03, 0.028, 0.15, 0.013), M.chrome, piv, h.p.x + sd * 0.036 - piv.position.x, 0.76 - piv.position.y, h.p.z - piv.position.z); doorPivots.push({ piv, sd });
  }

  // ── 바퀴
  const wheels = [], wx = (z) => loft.sideAt(z, wr + R - 0.03).x - tireW / 2 - (race ? 0.0 : 0.035);
  for (const sx of [-1, 1]) for (const z of [axF, axR]) { const g = realWheel({ kind: plat ? 'glow' : race ? 'race' : 'wire', wr, tireW, sx, geo, mat, basicMat }), x = sx * wx(z); g.position.set(x, wr, z); wheels.push({ g, sx, sz: Math.sign(z), x, z }); }
  // 낮추기는 바퀴 집 높이로 이미 반영 → 차체를 low만큼 내림
  const all = new THREE.Group(); all.add(bodyGroup); const inner = new THREE.Group(); while (bodyGroup.children.length) inner.add(bodyGroup.children[0]); inner.position.y = -low; bodyGroup.add(inner);
  return {
    bodyGroup, wheels, frontBumpers, headMeshes, wingGroup, doorPivots,
    anchors: { bw: 2.06 + flare, bl: 4.3, wr, tireW, wheelX: wheels[2].x, axle: axR, hood: { z0: -1.8, z1: -0.5, y: 0.98 - low }, sideWing: { z: 0.28, y: 0.5, span: 1.38 }, dentSpot: { z: 0.25, y: 0.6, x: 1.0 }, head: { x: 0.69, y: 0.715 - low, z: z0 - 0.02 }, doorH: 0.44, exhaustY: 0.27 - low, exhaustOffset: exX, rearZ: z1, sideAccentY: 0.69 - low, hoodLineY: 0.985 - low, hoodSlope: -0.05 },
  };
}
