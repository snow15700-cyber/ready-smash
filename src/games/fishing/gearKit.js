// 🎣 낚시 아이템(낚싯대·찌) 모형 도구 (docs/dev/fishing/items.md) — 조각들을 한 덩어리로 합쳐 그리기 1번에
//  · 조각마다 색·빛·거칠기를 꼭짓점에 적음(재질 하나). 빛은 '채널' 숫자를 바꿔 켜고 끔(박자에 번쩍 등)
//  · 낚싯대는 마디 8개 + 따로 도는 조각(잎·탁구채…)을 뼈로 → 부드럽게 휨
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex } from '../../arena-kit.js';

export const SEG_N = 8, ROD_L = 2.5, SEG_H = ROD_L / SEG_N;
const CH = 12; // 빛 채널: 0 = 늘 같은 빛 · 1~11 = 움직이는 빛
const c0 = new THREE.Color();

// ── 모양 도구 (모두 THREE.BufferGeometry를 돌려줌)
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
export const taper = (y0, y1, r0, r1, sides = 8, rings = 1, cap = false) => new THREE.CylinderGeometry(r1, r0, y1 - y0, sides, rings, !cap).translate(0, (y0 + y1) / 2, 0);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const ball = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
export const disc = (r, h, sides = 16) => new THREE.CylinderGeometry(r, r, h, sides);
export const torus = (r, t, a = 6, b = 14) => new THREE.TorusGeometry(r, t, a, b).rotateX(Math.PI / 2); // 대에 끼운 고리 (y축 둘레)
export const lathe = (pts, sides = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), sides);
// 점들을 잇는 관: radii = 숫자 또는 배열, flat = 납작한 정도(잎 0.15), ref = 넓은 쪽 방향
export function tube(points, radii, { sides = 6, flat = 1, ref = [1, 0, 0] } = {}) {
  const P = points.map((p) => new THREE.Vector3(...p)), n = P.length, pos = [], idx = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), B = new THREE.Vector3(), R = new THREE.Vector3(...ref);
  for (let i = 0; i < n; i++) {
    T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    S.copy(R).addScaledVector(T, -R.dot(T)); if (S.lengthSq() < 1e-5) S.set(0, 0, 1).addScaledVector(T, -T.z); S.normalize(); B.crossVectors(T, S);
    const r = Array.isArray(radii) ? radii[i] : radii;
    for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * flat; pos.push(P[i].x + S.x * x + B.x * y, P[i].y + S.y * x + B.y * y, P[i].z + S.z * x + B.z * y); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + ((k + 1) % sides), c = a + sides, d = b + sides; idx.push(a, b, c, b, d, c); }
  for (const [o, f] of [[0, 1], [(n - 1) * sides, 0]]) for (let k = 1; k < sides - 1; k++) idx.push(...(f ? [o, o + k + 1, o + k] : [o, o + k, o + k + 1])); // 양 끝 막기
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export const helix = (y0, y1, r0, r1, turns, n = 40, ph = 0) => Array.from({ length: n + 1 }, (_, i) => { const k = i / n, a = ph + k * turns * Math.PI * 2, r = r0 + (r1 - r0) * k; return [Math.cos(a) * r, y0 + (y1 - y0) * k, Math.sin(a) * r]; });
export const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k)));

// ── 조각 하나 → 색·빛·뼈를 적은 모양. opt = { glow, ch, rough, metal, smooth, bone, y(통째로 이 높이에 붙음) }
//   color = 0xhex 또는 (x, y, z) => Color (면마다 한 색 — 낮은 폴리곤 느낌)
function bake(geo, color, opt, skin) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (!opt.smooth) g.computeVertexNormals();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), mat = new Float32Array(n * 4);
  const fn = typeof color === 'function' ? color : null; if (!fn) c0.set(color);
  for (let i = 0; i < n; i += 3) {
    const c = fn ? fn((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3) : c0;
    for (let k = 0; k < 3; k++) { const j = i + k; col.set([c.r, c.g, c.b], j * 3); mat.set([opt.glow ?? 0.1, opt.rough ?? 0.75, opt.metal || 0, opt.ch || 0], j * 4); }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
  if (skin) {
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      if (opt.bone != null) { si[i * 4] = opt.bone; sw[i * 4] = 1; continue; }
      const y = (opt.y ?? p.getY(i)) / SEG_H - 0.5, a = Math.max(0, Math.min(SEG_N - 1, Math.floor(y))), w = Math.max(0, Math.min(1, y - a));
      si[i * 4] = a; si[i * 4 + 1] = Math.min(SEG_N - 1, a + 1); sw[i * 4] = 1 - w; sw[i * 4 + 1] = w;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  return g;
}
// 은하수: 대 속에 별과 구름이 흐름 (채널 11)
const GALAXY = `
  if (vCh > 10.5) {
    float a = atan(vP.z, vP.x), y = vP.y - uT * 0.05;
    float band = sin(a * 1.0 + y * 7.0 + sin(y * 5.0) * 1.2);
    float cloud = smoothstep(-0.1, 1.0, band) * (0.65 + 0.35 * sin(y * 23.0 + a * 3.0));
    vec3 gc = mix(vec3(0.03, 0.02, 0.22), vec3(0.42, 0.16, 0.85), cloud);
    gc = mix(gc, vec3(0.25, 0.62, 1.0), smoothstep(0.55, 1.0, sin(a * 2.0 - y * 5.0 + 1.0)) * cloud);
    vec2 q = vec2(a * 3.2, y * 42.0), id = floor(q); float h = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    float star = step(0.86, h) * smoothstep(0.38, 0.0, length(fract(q) - 0.5)) * (0.55 + 0.45 * sin(uT * 3.0 + h * 90.0));
    diffuseColor.rgb = gc; gGal = gc * (0.35 + uCh[1] * 0.55) + vec3(1.0, 0.95, 0.85) * star * 1.6;
  }`;
function gearMat(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCh = u.ch; s.uniforms.uT = u.t;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aMat; varying vec4 vMat; varying float vCh; varying vec3 vP; uniform float uCh[${CH}];`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vCh = aMat.w; vMat.x *= uCh[int(min(aMat.w, 10.0) + 0.5)]; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vMat; varying float vCh; varying vec3 vP; uniform float uCh[${CH}]; uniform float uT;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 gGal = vec3(0.0);${GALAXY}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vMat.x * step(vCh, 10.5) + gGal;');
  };
  m.customProgramCacheKey = () => 'fishgear1';
  return m;
}
const uniforms = () => { const ch = new Array(CH).fill(0); ch[0] = 1; return { ch: { value: ch }, t: { value: 0 } }; };

// ── 빛 번짐 그림
let GLOW = null, STAR = null, RING = null, NOTE = null, LEAF = null;
const soft = () => (GLOW ||= canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }));
const star = () => (STAR ||= canvasTex(64, 64, (x) => { x.translate(32, 32); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 5 : 30; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); }));
const bubble = () => (RING ||= canvasTex(64, 64, (x) => { x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 25, 0, 7); x.stroke(); x.fillStyle = 'rgba(220,250,255,.25)'; x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(23, 22, 6, 0, 7); x.fill(); }));
const note = () => (NOTE ||= canvasTex(64, 64, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(22, 48, 11, 8, -0.4, 0, 7); x.fill(); x.fillRect(29, 10, 5, 38); x.beginPath(); x.moveTo(29, 10); x.quadraticCurveTo(36, 22, 50, 26); x.lineTo(47, 34); x.quadraticCurveTo(36, 28, 32, 24); x.fill(); }));
const leafT = () => (LEAF ||= canvasTex(64, 64, (x) => { x.fillStyle = '#fff'; x.translate(32, 32); x.rotate(0.6); x.beginPath(); x.ellipse(0, 0, 28, 9, 0, 0, 7); x.fill(); }));
export const SPR = { soft, star, bubble, note, leaf: leafT };
export function glowSprite(color, size, tex = soft) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); s.userData.fx = true; return s;
}
// 떠다니는 알갱이 (Points 1개): move(o, dt, t) 가 자리를 옮기고 false면 다시 태어남(born)
export function motes(n, { tex = soft, color = 0xffffff, size = 0.06, add = true, born, move }) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: tex(), size, color, vertexColors: true, transparent: true, depthWrite: false, alphaTest: add ? 0 : 0.35, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  p.frustumCulled = false; p.userData.fx = true;
  const L = Array.from({ length: n }, (_, i) => { const o = { i, x: 0, y: 0, z: 0, k: 1, c: null, life: 0 }; born(o, true); return o; });
  p.userData.list = L;
  p.userData.tick = (t, dt) => {
    for (const o of L) {
      if (move(o, dt, t) === false) born(o, false);
      const c = o.c || [1, 1, 1], k = Math.max(0, o.k);
      pos[o.i * 3] = k > 0.01 ? o.x : 0; pos[o.i * 3 + 1] = k > 0.01 || add ? o.y : -999; pos[o.i * 3 + 2] = o.z;
      col[o.i * 3] = c[0] * (add ? k : 1); col[o.i * 3 + 1] = c[1] * (add ? k : 1); col[o.i * 3 + 2] = c[2] * (add ? k : 1);
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  };
  return p;
}

// 대를 감싸는 은은한 빛 (대와 같이 휨 · 그리기 1번): 가운데가 밝고 가장자리로 사라짐
function auraMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0.2 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, // 뒷면만 → 빛이 대 뒤에 깔려 대 색이 안 바램
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN, vV; varying float vY;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vN = normalize(transformedNormal); vV = normalize(-mvPosition.xyz); vY = position.y;
      }`,
    fragmentShader: `uniform vec3 uC; uniform float uK; varying vec3 vN, vV; varying float vY;
      void main() {
        float a = pow(abs(dot(normalize(vN), normalize(vV))), 2.4) * smoothstep(-0.3, 0.25, vY) * (1.0 - smoothstep(1.5, 2.5, vY));
        gl_FragColor = vec4(uC, a * uK);
        #include <colorspace_fragment>
      }`,
  });
}

// ── 낚싯대 틀: build(k)가 조각을 채우고 { tick(t, dt, s), hit(perfect), pose(bend) } 를 돌려줌
export function buildRod(build) {
  const root = new THREE.Group(), segs = [], bones = [], parts = [], u = uniforms(), fx = [];
  let par = root;
  for (let i = 0; i < SEG_N; i++) { const s = new THREE.Group(); s.position.y = i ? SEG_H : 0; par.add(s); segs.push(s); bones.push(s); par = s; }
  const tip = new THREE.Object3D(); tip.position.y = SEG_H; segs[SEG_N - 1].add(tip);
  const k = {
    root, segs, ch: u.ch.value, handle: null, dx: 0, butt: 0, aura: null, // aura = 감싸는 빛 색
    add: (geo, color, opt = {}) => { parts.push(bake(geo, color, opt, true)); },
    // 따로 움직이는 조각의 축: 곧게 폈을 때 (x, y, z) 자리, 그 높이 마디에 붙음
    bone: (x, y, z, parent = null) => { const i = Math.max(0, Math.min(SEG_N - 1, Math.floor(y / SEG_H))), o = new THREE.Group(); if (parent) o.position.set(x, y, z).sub(parent.userData.at); else o.position.set(x, y - i * SEG_H, z); (parent || segs[i]).add(o); o.userData.at = new THREE.Vector3(x, y, z); bones.push(o); o.userData.id = bones.length - 1; return o; },
    // 알갱이·빛 번짐처럼 따로 그리는 것 (곧게 폈을 때 높이 y의 마디에 붙음)
    put: (o, y = 0) => { const i = Math.max(0, Math.min(SEG_N - 1, Math.floor(y / SEG_H))); o.position.y -= i * SEG_H; segs[i].add(o); fx.push(o); return o; },
  };
  const api = build(k) || {};
  root.updateMatrixWorld(true);
  const mesh = new THREE.SkinnedMesh(mergeGeometries(parts), gearMat(u));
  for (const p of parts) p.dispose();
  mesh.castShadow = true; mesh.frustumCulled = false;
  root.add(mesh); mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  let halo = null; // k.glow(세기, 색)으로 조절
  if (k.aura != null) { halo = new THREE.SkinnedMesh(bake(taper(-0.3, 2.5, 0.19, 0.12, 14, 16, true).toNonIndexed(), 0xffffff, { smooth: 1 }, true), auraMat(k.aura)); halo.frustumCulled = false; halo.userData.fx = true; root.add(halo); halo.bind(mesh.skeleton, new THREE.Matrix4()); }
  let kick = 0, off = 0, chg = 0; // off = 놓친 뒤 빛이 꺼진 시간, chg = 기 모으기
  k.glow = (v0, col) => { halo.material.uniforms.uK.value = off > 0 ? 0.03 : v0 + chg * 0.4; if (col != null) halo.material.uniforms.uC.value.set(col); };
  return {
    root, tip, segs, reelHandle: k.handle, dx: k.dx, butt: k.butt, mesh,
    posed(bend) { api.pose?.(bend); },
    hit(perfect) { kick = perfect ? 1 : 0.65; api.hit?.(perfect); },
    caught() { api.caught?.(); },
    miss() { kick = 0; off = 0.55; api.miss?.(); },
    // s = { heat 0~3, pulse 0~1, charge 0~1(기 모으기) } (없으면 0)
    tick(t, dt, s = {}) { u.t.value = t; off = Math.max(0, off - dt); chg = s.charge || 0; kick = Math.max(0, kick - dt * 2.6); u.ch.value[1] = kick; api.tick?.(t, dt, { heat: 0, pulse: 0, charge: 0, ...s, kick }); for (const o of fx) o.userData.tick?.(t, dt); },
  };
}
// ── 뼈 없는 한 덩어리 (찌·작은 고래 등)
export function buildSolid(list, u = uniforms()) {
  const parts = list.map(([geo, color, opt = {}]) => bake(geo, color, opt, false));
  const m = new THREE.Mesh(mergeGeometries(parts), gearMat(u)); for (const p of parts) p.dispose();
  m.userData.ch = u.ch.value; m.userData.u = u; return m;
}
// 흐르는 물 띠 (반투명): 밝은 물결이 길이 방향으로 흐름
export function waterMat(color = 0x7fe6f2, op = 0.55) {
  const m = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: op, roughness: 0.12, metalness: 0, emissive: color, emissiveIntensity: 0.28, side: THREE.DoubleSide, depthWrite: false, flatShading: true });
  return m;
}
