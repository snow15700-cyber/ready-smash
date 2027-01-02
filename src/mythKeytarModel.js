// 🌃 네온 키타 모형 (mythKeytar.js가 씀). 건반 가운데 = 원점, 건반은 -z(상대 쪽)를 보고, 넥(손잡이)은 -y로 뻗음. +x = 흰 건반 끝 = 메었을 때 몸 쪽
// 통째로 한 덩어리·한 재질(그리는 횟수 1번). 움직이는 것은 꼭짓점에 적어 두고 셰이더가 처리:
//   aFx = [비침, 네온 밝기] · aKey = 눌리는 건반 번호(0 = 건반 아님) · aScr = [u, v, 종류(1 등판 이퀄라이저 · 2 앞 화면 파형)] · aSag = 어깨끈이 늘어지는 쪽
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, shared } from './util.js';
import { paint } from './mythPaddles.js';

export const KEYS = 25, ZC = 0.017, KX = 0.03; // 건반 수(낮은 음이 넥 쪽) · 두께의 가운데(= 돌리는 축) · 건반 가운데 x
const SHELL = '#251646', SHELL2 = '#160d2c', DARK = '#0d0918', IVORY = '#efeaf7', EBONY = '#1a1426', CHROME = '#a9a3c4', RUBBER = '#1c1530';
export const PINK = '#ff2fae', CYAN = '#22dcff';
const PI = Math.PI, W0 = -0.168, WW = 0.0237; // 첫 흰 건반 자리 · 흰 건반 너비
const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n).rotateX(-PI / 2); // 위쪽이 -z
const neon = (y) => new THREE.Color(PINK).lerp(new THREE.Color(CYAN), Math.max(0, Math.min(1, (y + 0.3) / 0.52)));

// 건반 번호 → 자리 (C부터, 검은 건반은 사이에)
const STEP = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6], BLACK = [1, 3, 6, 8, 10];
const isBlack = (i) => BLACK.includes(i % 12);
export const keyY = (i) => W0 + (Math.floor(i / 12) * 7 + STEP[i % 12] + 0.5) * WW;

const outline = (pts, r = 0.011) => { // 모서리를 둥글린 다각형
  const s = new THREE.Shape(), n = pts.length, P = pts.map((p) => new THREE.Vector2(...p));
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = Math.min(pts[i][2] ?? r, a.distanceTo(b) / 2, b.distanceTo(c) / 2), u = b.clone().lerp(a, d / b.distanceTo(a)), v = b.clone().lerp(c, d / b.distanceTo(c)); s[i ? 'lineTo' : 'moveTo'](u.x, u.y); s.quadraticCurveTo(b.x, b.y, v.x, v.y); }
  s.closePath(); return s;
};
const slab = (shape, z0, z1, bevel, seg = 3) => toCreasedNormals(new THREE.ExtrudeGeometry(shape, { depth: z1 - z0 - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg > 1 ? 2 : 1, curveSegments: seg }).translate(0, 0, z0 + bevel), 0.7);
// 몸통: 위로 갈수록 벌어지는 두 뿔, 넥 쪽은 날렵하게
const BODY = [[-0.026, -0.222], [-0.066, -0.192], [-0.084, -0.13], [-0.073, 0.05, 0.05], [-0.094, 0.175, 0.04], [-0.118, 0.292, 0.005], [-0.062, 0.232], [0.036, 0.226], [0.098, 0.262, 0.005], [0.086, 0.165, 0.03], [0.08, -0.15], [0.052, -0.198], [0.026, -0.222]];
const NECK = [[-0.019, -0.2], [-0.0165, -0.37], [-0.034, -0.395], [-0.045, -0.452, 0.004], [-0.004, -0.43], [0.022, -0.415], [0.0175, -0.37], [0.021, -0.2]];

let cache, sky;
const env = () => (sky ||= (() => { const t = shared(canvasTex(256, 128, (c, w, h) => { // 비치는 풍경: 밤하늘 + 분홍 지평선 + 하늘색 간판 불빛
  const g = c.createLinearGradient(0, 0, 0, h); [[0, '#120a2c'], [0.34, '#33206e'], [0.45, '#c33c9c'], [0.5, '#e872bd'], [0.54, '#2c1446'], [1, '#080510']].forEach(([a, k]) => g.addColorStop(a, k)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#9af1ff'; for (const x of [22, 118, 204]) c.fillRect(x, 16, 26, 7); c.fillStyle = '#ff8ed6'; for (const x of [70, 164]) c.fillRect(x, 30, 9, 22);
})); t.mapping = THREE.EquirectangularReflectionMapping; return t; })());

function build() {
  const parts = [];
  const put = (geo, color, m = M(0, 0, 0), { gloss = 0.5, glow = 0, key = 0, scr = null, sag = null } = {}) => {
    const g = paint(geo, typeof color === 'string' ? color : '#fff', m), n = g.attributes.position.count, P = g.attributes.position, fx = new Float32Array(n * 2), k = new Float32Array(n).fill(key), s = new Float32Array(n * 3), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { fx[i * 2] = gloss; fx[i * 2 + 1] = glow; if (typeof color === 'function') color(P.getY(i)).toArray(g.attributes.color.array, i * 3); if (scr) s.set(scr(P.getX(i), P.getY(i)), i * 3); if (sag) a.set(sag[i], i * 3); }
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 2)); g.setAttribute('aKey', new THREE.BufferAttribute(k, 1)); g.setAttribute('aScr', new THREE.BufferAttribute(s, 3)); g.setAttribute('aSag', new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  const body = outline(BODY), neck = outline(NECK, 0.008);
  put(slab(body, 0, 0.034, 0.0065), SHELL, undefined, { gloss: 1 });
  put(slab(neck, 0.004, 0.031, 0.006), SHELL2, undefined, { gloss: 0.9 });
  // 둘레를 도는 네온 관
  const rim = (shape, n, out, r) => { const p = shape.getSpacedPoints(n).slice(0, -1).map((v) => new THREE.Vector3(v.x, v.y, ZC)); const c = p.map((v, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], d = b.clone().sub(a).normalize(); return v.clone().add(new THREE.Vector3(d.y, -d.x, 0).multiplyScalar(THREE.ShapeUtils.isClockWise(shape.getPoints()) ? -out : out)); }); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, true), n, r, 4, true); };
  put(rim(body, 72, 0.0008, 0.0034), neon, undefined, { gloss: 0, glow: 1 });
  // 건반 자리(움푹한 검은 틀) + 건반 + 건반 뒤 네온 줄
  put(box(0.088, 0.366, 0.004), DARK, M(KX, 0.01, -0.0008), { gloss: 0.3 });
  for (let i = 0; i < KEYS; i++) {
    const y = keyY(i), b = isBlack(i);
    if (b) put(slab(outline([[-0.0235, -0.006], [0.0235, -0.006], [0.0235, 0.006], [-0.0235, 0.006]], 0.002), -0.0165, -0.004, 0.0022, 1), EBONY, M(KX - 0.0155, y, 0), { gloss: 0.3, key: i + 1 });
    else put(slab(outline([[-0.039, -WW / 2 + 0.0007], [0.039, -WW / 2 + 0.0007], [0.039, WW / 2 - 0.0007], [-0.039, WW / 2 - 0.0007]], 0.003), -0.0095, -0.001, 0.0013, 1), IVORY, M(KX, y, 0), { gloss: 0.35, key: i + 1 });
  }
  put(box(0.0035, 0.36, 0.0035), neon, M(KX - 0.0425, 0.01, -0.0035), { gloss: 0, glow: 0.9 });
  // 조작판: 파형 화면 · 손잡이 넷 · 미는 단추 셋 · 빛나는 패드 여섯
  put(slab(outline([[-0.066, 0.1], [-0.022, 0.1], [-0.022, 0.19], [-0.076, 0.19]], 0.005), -0.004, 0.002, 0.0015), DARK, undefined, { gloss: 0.8 });
  put(new THREE.PlaneGeometry(0.037, 0.076), '#05030c', M(-0.0455, 0.146, -0.0042, 0, PI), { gloss: 0.6, scr: (x, y) => [(y - 0.108) / 0.076, (-0.027 - x) / 0.037, 2] });
  for (let i = 0; i < 4; i++) { const y = 0.076 - i * 0.021; put(cyl(0.0066, 0.008, 0.011, 14), '#2b2340', M(-0.0355, y, -0.0045), { gloss: 0.8 }); put(cyl(0.0052, 0.0052, 0.001, 12), CHROME, M(-0.0355, y, -0.0105), { gloss: 1 }); put(box(0.0016, 0.005, 0.0012), neon, M(-0.0355, y + 0.003, -0.0112), { glow: 1 }); }
  for (let i = 0; i < 3; i++) { const x = -0.0575 + i * 0.0001, y = 0.072 - i * 0.027; put(box(0.003, 0.021, 0.0012), '#05030c', M(x, y, -0.0004)); put(box(0.0095, 0.0052, 0.0075), CHROME, M(x, y + [0.005, -0.004, 0.002][i], -0.0035), { gloss: 1 }); }
  for (let i = 0; i < 6; i++) { const x = -0.0595 + (i % 2) * 0.0205, y = -0.045 - (i >> 1) * 0.0215; put(slab(outline([[-0.0085, -0.009], [0.0085, -0.009], [0.0085, 0.009], [-0.0085, 0.009]], 0.003), -0.0045, 0.002, 0.0014, 1), (i * 7) % 3 ? CYAN : PINK, M(x, y, 0), { gloss: 0.4, glow: 0.55 }); }
  // 양쪽 뿔과 몸통 끝의 크롬 덧판 + 나사
  for (const [x, y] of [[-0.097, 0.245], [0.084, 0.228], [-0.06, -0.178], [0.055, -0.176]]) { put(cyl(0.0042, 0.0048, 0.003, 10), CHROME, M(x, y, -0.0012), { gloss: 1 }); put(box(0.0062, 0.0012, 0.0006), DARK, M(x, y, -0.0029, 0, 0, x * 9)); put(cyl(0.0042, 0.0048, 0.003, 10), CHROME, M(x, y, 0.0352, PI), { gloss: 1 }); }
  // 등판: 이퀄라이저 창 + 환풍 홈
  put(slab(outline([[-0.066, -0.135], [0.062, -0.135], [0.062, 0.185], [-0.07, 0.185]], 0.012), 0.032, 0.0365, 0.0015), DARK, undefined, { gloss: 0.3 });
  put(new THREE.PlaneGeometry(0.112, 0.296), '#05030c', M(-0.003, 0.025, 0.0368), { gloss: 0.2, scr: (x, y) => [(y + 0.123) / 0.296, (x + 0.059) / 0.112, 1] });
  for (let i = 0; i < 5; i++) put(box(0.034 - i * 0.003, 0.003, 0.001), '#05030c', M(0, -0.152 - i * 0.0075, 0.0342));
  // 넥: 고무 손잡이 마디 + 손가락으로 쓰는 빛 띠 + 단추 셋 + 머리 네온
  for (let i = 0; i < 9; i++) put(slab(outline([[-0.0205, -0.0062], [0.0215, -0.0062], [0.0215, 0.0062], [-0.0205, 0.0062]], 0.003), 0.0005, 0.0345, 0.0045, 1), RUBBER, M(0, -0.25 - i * 0.0143, 0), { gloss: 0.15 });
  put(box(0.0065, 0.125, 0.0016), neon, M(0.0005, -0.308, 0.0002), { glow: 0.85 });
  for (let i = 0; i < 3; i++) put(cyl(0.0038, 0.0044, 0.004, 10), i === 1 ? PINK : CYAN, M(-0.011 + i * 0.011, -0.228, -0.001), { glow: 0.5 });
  put(rim(neck, 36, -0.0002, 0.0022), neon, undefined, { gloss: 0, glow: 0.9 });
  // 어깨끈: 메면 몸을 둘러 넘어가고, 휘두를 땐 몸통 옆으로 바짝 당겨짐 (uSag)
  for (const y of [-0.168, 0.2]) { put(new THREE.CylinderGeometry(0.0055, 0.0042, 0.012, 10), CHROME, M(0.087, y, ZC, 0, 0, PI / 2), { gloss: 1 }); }
  const N = 26, sp = [], sg = [], sc = [], at = (i) => { const u = i / N, k = Math.sin(PI * u) ** 0.62; return { y: -0.168 + 0.368 * u, sag: [0.47 * k, 0.1 * Math.sin(2 * PI * u) * -1 * 0.9, 0.012 * k] }; };
  for (let i = 0; i < N; i++) { const a = at(i), b = at(i + 1), q = (p, z) => { sp.push(0.0905, p.y, ZC + z); sg.push(p.sag); }; for (const [z0, z1, c] of [[-0.014, -0.0105, 1], [-0.0105, 0.0105, 0], [0.0105, 0.014, 1]]) { q(a, z0); q(b, z0); q(b, z1); q(a, z0); q(b, z1); q(a, z1); for (let k = 0; k < 6; k++) sc.push(c); } }
  const strap = new THREE.BufferGeometry(); strap.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); strap.setAttribute('normal', new THREE.Float32BufferAttribute(sp.map((_, i) => (i % 3 ? 0 : 1)), 3));
  put(strap, RUBBER, undefined, { gloss: 0.1, sag: sg });
  const last = parts[parts.length - 1]; for (let i = 0; i < sc.length; i++) if (sc[i]) { neon(last.attributes.position.getY(i)).toArray(last.attributes.color.array, i * 3); last.attributes.aFx.array[i * 2 + 1] = 0.8; }
  const geo = mergeGeometries(parts.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aFx', 'aKey', 'aScr', 'aSag'].includes(k)) g.deleteAttribute(k); return g; }));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.1, -0.06, 0.02), 0.6); return shared(geo);
}

// 키타 하나. press[1~25] = 건반 눌림 0~1 · u = { uGlow 네온, uBeat 이퀄라이저 힘, uTime, uSag 어깨끈 }
export function keytarModel() {
  cache ||= build();
  const press = new Float32Array(KEYS + 1), u = { uPress: { value: press }, uGlow: { value: 0.5 }, uBeat: { value: 0.2 }, uTime: { value: 0 }, uSag: { value: 0 } };
  const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: '#4d4380', envMap: env(), combine: THREE.AddOperation, reflectivity: 0.22, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aFx; attribute float aKey; attribute vec3 aScr, aSag; uniform float uPress[${KEYS + 1}]; uniform float uSag; varying vec2 vFx; varying vec3 vScr; varying float vPress, vY;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFx = aFx; vScr = aScr; vY = position.y; vPress = aKey > 0.5 ? uPress[int(aKey + 0.5)] : 0.0;
      transformed.z += vPress * 0.0065 * clamp((position.x + 0.02) / 0.09, 0.0, 1.0); transformed += aSag * uSag;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFx; varying vec3 vScr; varying float vPress, vY; uniform float uGlow, uBeat, uTime;
      vec3 neonAt(float y) { return mix(vec3(1.0, 0.03, 0.42), vec3(0.02, 0.72, 1.0), clamp((y + 0.3) / 0.52, 0.0, 1.0)); }`)
      .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= vFx.x * (1.0 - 0.8 * vPress);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vColor.rgb * vFx.y * uGlow + neonAt(vY * 1.4) * vPress * 1.5;
      if (vPress > 0.01) diffuseColor.rgb *= 1.0 - 0.75 * vPress;
      if (vScr.z > 1.5) { // 파형 화면
        float w = 0.5 + (0.1 + 0.3 * uBeat) * sin(vScr.x * 19.0 + uTime * 9.0) * sin(vScr.x * 3.14159) * cos(vScr.x * 7.0 - uTime * 3.0);
        totalEmissiveRadiance += vec3(0.05, 0.8, 1.0) * (smoothstep(0.09, 0.02, abs(vScr.y - w)) * 1.3 + 0.07 + 0.08 * step(0.9, fract(vScr.x * 8.0)) + 0.08 * step(0.86, fract(vScr.y * 4.0)));
      } else if (vScr.z > 0.5) { // 등판 이퀄라이저: 막대 14줄 x 9칸
        vec2 g = vec2(vScr.x * 14.0, vScr.y * 9.0); float c = floor(g.x);
        float h = (0.16 + 0.84 * uBeat) * (0.35 + 0.65 * abs(sin(uTime * (3.1 + mod(c * 1.7, 2.3)) + c * 1.9))) * (0.6 + 0.4 * sin((c + 0.5) / 14.0 * 3.14159)) * 9.0;
        float cell = step(0.16, fract(g.x)) * step(0.2, fract(g.y)), on = step(floor(g.y), h);
        totalEmissiveRadiance += mix(vec3(0.02, 0.62, 1.0), vec3(1.0, 0.04, 0.45), vScr.y) * cell * (on * 1.25 + 0.05);
      }`);
  };
  mat.customProgramCacheKey = () => 'keytar';
  return { mesh: new THREE.Mesh(cache, mat), press, u };
}
