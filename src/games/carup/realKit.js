// 🚗 '광장 톤의 실차' 5종이 같이 쓰는 도구 (docs/dev/carup.md 3-2): 재질 · 철판 겉면에 붙이기 · 바퀴 집 · 유리 램프 · 위로 열리는 문 · 찌그러짐
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mix, ribbon, sheet, smooth, tube } from './bodyLoft.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeKit({ lv, race, plat, carHex, lineHex = carHex, glowLine = false, leather = 0x7d3f20, geo, mat, basicMat, dented }) {
  const pbr = (color, roughness, metalness, o = {}) => mat(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o }));
  const M = {
    paint: mat(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: plat ? 0.26 : 0.3, metalness: plat ? 0.12 : 0.08, clearcoat: 1, clearcoatRoughness: 0.08 })),
    chrome: pbr(0xe9edf2, 0.12, 0.95), black: pbr(0x1b1d21, 0.55, 0.1), carbon: pbr(0x1c1e22, 0.6, 0.05), gap: pbr(plat ? 0x6f6a66 : new THREE.Color(carHex).multiplyScalar(0.2).getHex(), 0.9, 0), dark: pbr(0x101114, 0.95, 0, { side: THREE.DoubleSide }),
    leather: pbr(plat ? 0xa35a2c : leather, 0.62, 0), seam: pbr(plat ? 0x7f4320 : new THREE.Color(leather).multiplyScalar(0.6).getHex(), 0.7, 0), cloth: pbr(0x24221f, 0.92, 0), line: glowLine ? basicMat(lineHex) : pbr(lineHex, 0.35, 0.1), body: pbr(plat ? 0xf3f0ea : carHex, 0.3, 0.1), rubber: pbr(0x17181a, 0.85, 0),
    reflector: pbr(0xdfe5ea, 0.18, 0.85, { side: THREE.DoubleSide }), bulb: basicMat(0xffe9b8), amber: pbr(0xe8821e, 0.25, 0.05, { emissive: 0x7a3200, emissiveIntensity: 0.5 }), red: basicMat(0xd6202a), white: pbr(0xf2f2ee, 0.5, 0),
    glass: mat(new THREE.MeshPhysicalMaterial({ color: race ? 0x5b6b74 : 0x9fb6bd, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })),
    lens: mat(new THREE.MeshPhysicalMaterial({ color: 0xf4fbff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false })),
  };
  M.lens.userData.lens = true;
  const bodyGroup = new THREE.Group(), frontBumpers = [], doorPivots = [];
  const put = (g, m, to = bodyGroup, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(geo(g), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };
  const soft = (w, h, d, r = 0.05, s = 1) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const K = { M, put, soft, bodyGroup, frontBumpers, doorPivots, dents: (x, y, z) => (dented ? [{ x, y, z, r: 0.5, d: 0.13 }, { x: -x, y: y + 0.04, z: z + 0.75, r: 0.42, d: 0.1 }, { x, y, z: z - 1.75, r: 0.36, d: 0.08 }] : []) };
  let loft;
  const walk = (keys, step = 0.09) => { const o = []; for (let i = 0; i < keys.length; i++) { const a = keys[i], b = keys[i + 1]; if (!b) { o.push(a); break; } const n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / step)); for (let j = 0; j < n; j++) o.push([mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)]); } return o; };
  const sideD = (z, y, sd) => { const p = loft.sideAt(z, y, sd); loft.dent(p); return p; };
  const top = (z, x) => { const n = loft.normal((a, b) => loft.topAt(a, b), z, x); if (n.y < 0) n.negate(); return { p: loft.topAt(z, x), n }; };
  const onSide = (z, y, sd) => { const n = loft.normal((a, b) => sideD(a, b, sd), z, y); if (n.x * sd < 0) n.negate(); if (n.x * sd < 0.2) n.set(sd, 0, 0); return { p: sideD(z, y, sd), n }; };
  const topLine = (keys, w, m, lift, closed) => put(ribbon(walk(keys).map(([z, x]) => top(z, x)), w, lift, closed), m, bodyGroup, 0, 0, 0, false);
  const sideLine = (keys, w, m, sd, lift, to = bodyGroup) => put(ribbon(walk(keys).map(([z, y]) => onSide(z, y, sd)), w, lift), m, to, 0, 0, 0, false);
  const skirt = (list, f) => { for (const sd of [1, -1]) put(sheet((u, v) => { const k = u * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), t = k - i, a = list[i], b = list[i + 1], p = f(mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t), v); return V(sd * p[0], p[1], p[2]); }, list.length - 1, 1), M.dark, bodyGroup, 0, 0, 0, false); };
  Object.assign(K, { walk, top, onSide, topLine, sideLine, skirt });

  // 차체 한 장 + 앞뒤 아래턱·끝 면 + 바퀴 집
  K.shell = ({ loft: L, z0, z1, axles, wr, R, low, lip, lipM = M.body, floor, well, jaw = [0.42, 0.34], up = 8, down = 11 }) => {
    loft = L; put(new THREE.BoxGeometry(floor[0], 0.1, floor[1]), M.dark, bodyGroup, 0, floor[2], 0, false);
    const paint = new THREE.Color(plat ? 0xf3f0ea : carHex), wob = (a, b) => 0.5 + 0.25 * Math.sin(a * 7.3 + b * 11) + 0.25 * Math.sin(a * 17.1 - b * 5), dy = Math.max(0, wr - 0.41);
    const shade = (x, y, z) => {
      let s = 0.32 * (1 - smooth(0.2 + dy, 0.42 + dy, y)), d = (1 - smooth(0.26 + dy, 0.5 + dy, y + 0.09 * (wob(z, y) - 0.5))) * 0.55;
      for (const a of axles) { const q = Math.hypot(z - a, y - wr) - R; if (x > 0.6 && q < 0.16) { s = Math.max(s, 0.26 * (1 - smooth(0, 0.09, q))); d = Math.max(d, (1 - smooth(0, 0.16, q)) * 0.34 * (z > a ? 1 : 0.5) * wob(y * 3, z * 2)); } }
      return [s, d];
    };
    const B = (K.B = loft.body({ up, down, color: paint, shade })); put(B.g, M.paint);
    for (const rear of [false, true]) { // 아래턱: 옆 철판 아랫단을 가운데로 이은 면 · 끝 면
      const J = Math.min(jaw[rear ? 1 : 0], rear ? z1 - axles[1] - R - 0.01 : axles[0] - R - z0 - 0.01), z = rear ? z1 - 0.0006 : z0 + 0.0006, c = loft.sect(z), s = rear ? 1 : -1;
      put(sheet((u, v) => { const k = 1 - Math.cos((v * Math.PI) / 2), zz = z - s * J * k, e = loft.sect(zz), n = e.n - 1; return V(s * (1 - 2 * u) * e.xs[n], e.ys[n], zz); }, 20, 9), M.body);
      put(sheet((u, v) => { const k = Math.round((1 - v) * 16) / 16 * (c.n - 1), q = Math.round(k); return V(s * (2 * u - 1) * c.xs[q], c.ys[q], z); }, 8, 16), M.body, bodyGroup, 0, 0, 0, false);
    }
    const down0 = Math.max(-0.2, Math.min(0.22, Math.asin((wr + low - Math.min(...loft.sect(axles[0]).ys) - 0.02) / R)));
    for (const a of axles) {
      const arch = B.arch.filter((q) => Math.abs(q[2] - a) < R + 0.01); skirt(arch, (x, y, z, v) => [mix(x - 0.004, well - 0.01, v), y, z]);
      for (const sd of [1, -1]) { put(new THREE.CircleGeometry(R + 0.03, 18, -down0, Math.PI + 2 * down0), M.dark, bodyGroup, sd * well, wr + low, a, false).rotation.y = (sd * Math.PI) / 2; put(tube(arch.filter((q) => Math.abs(q[2] - a) < R - 0.002).map(([x, y, z]) => V(sd * (x + 0.002), y, z)), lip, { seg: 26, round: 4 }), lipM); }
    }
    return K;
  };
  K.lamp = (x, y, r, z, main, ring = M.chrome) => { // 깊이가 있는 둥근 유리 램프
    const g = new THREE.Group(); g.position.set(x, y, z); bodyGroup.add(g);
    const bowl = put(new THREE.SphereGeometry(r * 0.95, 14, 3, 0, Math.PI * 2, 0, Math.PI / 2), M.reflector, g, 0, 0, 0, false); bowl.rotation.x = Math.PI / 2; bowl.scale.y = 0.16;
    put(new THREE.CylinderGeometry(r * 1.06, r, main ? 0.34 : 0.13, 22, 1, true), main ? M.body : ring, g, 0, 0, main ? 0.17 : 0.065).rotation.x = -Math.PI / 2;
    if (!main) put(new THREE.CircleGeometry(r, 18), M.black, g, 0, 0, 0.13, false);
    put(new THREE.TorusGeometry(r * 1.02, r * 0.075, 6, 24), ring, g, 0, 0, -0.004);
    put(new THREE.SphereGeometry(r * (plat ? 0.62 : 0.46), 12, 5), M.bulb, g, 0, 0, 0, false).scale.z = 0.35;
    const lens = put(new THREE.SphereGeometry(r, 18, 4, 0, Math.PI * 2, 0, Math.PI / 2), M.lens, g, 0, 0, -0.006, false); lens.rotation.x = -Math.PI / 2; lens.scale.y = 0.34; return g;
  };
  K.boxLamp = (x, y, w, h, z, { ring = M.chrome, m = M.bulb, s = -1, split = 1 } = {}) => { // 네모 램프 (s = 1 이면 뒤)
    const g = new THREE.Group(); g.position.set(x, y, z); if (s > 0) g.rotation.y = Math.PI; bodyGroup.add(g);
    put(soft(w, h, 0.06, 0.02), M.black, g, 0, 0, 0.012); put(new THREE.PlaneGeometry(w * 0.92, h * 0.8), s < 0 ? M.reflector : m, g, 0, 0, -0.0195, false).rotation.y = Math.PI;
    if (s < 0) for (let i = 0; i < split; i++) { const q = put(new THREE.PlaneGeometry((w * 0.62) / split, h * 0.5), m, g, ((i + 0.5) / split - 0.5) * w * 0.86, 0, -0.022, false); q.rotation.y = Math.PI; }
    const a = w / 2, b = h / 2; put(tube([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([i, j], n) => { const p = V(i * a, j * (b - 0.02), -0.02), q = V(i * (a - 0.02), j * b, -0.02); return n % 2 ? [q, p] : [p, q]; }), 0.009, { seg: 48, round: 4, closed: true }), ring, g, 0, 0, 0, false); return g;
  };
  // 11강: 위로 열리는 문 (겉면에서 떼어 낸 판)
  K.scissor = ({ dz0, dz1, y0, y1, line }) => {
    M.leather.side = THREE.DoubleSide; const ym = y0 + 0.25;
    for (const sd of [1, -1]) {
      const piv = new THREE.Group(); piv.rotation.order = 'YXZ'; const hinge = loft.sideAt(dz0, ym, sd); piv.position.set(hinge.x, ym, dz0); bodyGroup.add(piv); const home = (g) => g.translate(-piv.position.x, -ym, -dz0);
      const skin = (off, a = 0, t = y1) => { const f = (u, v) => { const q = onSide(mix(dz0 + 0.012 + a, dz1 - 0.012 - a, u), mix(y0 + a, t, v), sd); return q.p.addScaledVector(q.n, off); }; return sheet(sd > 0 ? (u, v) => f(1 - u, v) : f, 12, 12); };
      put(skin(0.006, 0.012, y1 - 0.095), M.dark, bodyGroup, 0, 0, 0, false); put(home(skin(0.026)), M.body, piv); put(home(skin(-0.03, 0.02, y1 - 0.065)), M.leather, piv);
      put(home(ribbon(walk([[dz0 + 0.03, line], [dz1 - 0.03, line - 0.005]]).map(([z, y]) => onSide(z, y, sd)), 0.017, 0.034)), M.line, piv, 0, 0, 0, false);
      const h = onSide(dz1 - 0.12, y1 - 0.075, sd); put(soft(0.03, 0.028, 0.15, 0.013), M.chrome, piv, h.p.x + sd * 0.036 - hinge.x, y1 - 0.075 - ym, h.p.z - dz0); doorPivots.push({ piv, sd });
    }
  };
  // 찌그러진 차: 들뜬 보닛 + 깨진 오른쪽 전조등 + 깜빡이는 왼쪽 (문짝은 K.dents가 철판을 직접 우그러뜨림)
  K.dent = ({ hood: [a, b, w], lamp: [x, y, z, r, h = 0] }) => {
    const panel = (lift, k) => { const g = sheet((u, v) => { const q = top(mix(a, b, v), (1 - 2 * u) * w * k); return q.p.addScaledVector(q.n, lift); }, 10, 10); return g; };
    put(panel(0.006, 1), M.dark, bodyGroup, 0, 0, 0, false); M.body.side = THREE.DoubleSide;
    const y1 = loft.topAt(b, 0).y, g = panel(0.012, 0.98).translate(0, -y1, -b), o = put(g, M.body, bodyGroup, 0.03, y1 + 0.02, b); o.rotation.set(0.2, 0.035, -0.045);
    const cover = (sd, m) => { const q = put(h ? new THREE.PlaneGeometry(r * 1.8, h * 0.84) : new THREE.CircleGeometry(r * 0.96, 9), m, bodyGroup, sd * x, y, z - (h ? 0.03 : 0.052), false); q.rotation.y = Math.PI; return q; };
    cover(1, M.dark); for (let i = 0; i < 4; i++) { const q = put(new THREE.PlaneGeometry(0.008, r * 1.1), M.white, bodyGroup, x + (i - 1.5) * r * 0.25, y, z - 0.056, false); q.rotation.set(0, Math.PI, i * 0.8); }
    K.flicker = basicMat(0xffe996); cover(-1, K.flicker).scale.setScalar(0.62);
  };
  // 마무리: 바퀴 집 높이로 이미 반영한 낮추기 → 차체를 low만큼 내림 · 떨어질 범퍼는 제자리에서 돌게 가운데를 맞춤
  K.lower = (low) => {
    for (const o of frontBumpers) { o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox.getCenter(V(0, 0, 0)); o.geometry.translate(-c.x, -c.y, -c.z); o.position.add(c); }
    const inner = new THREE.Group(); while (bodyGroup.children.length) inner.add(bodyGroup.children[0]); inner.position.y = -low; bodyGroup.add(inner);
  };
  return K;
}
