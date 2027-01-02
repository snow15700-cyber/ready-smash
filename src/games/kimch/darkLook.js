// 🌑 밤의 김제빵·흑막 김제빵 새 차림 (docs/dev/kimch-dark.md 2장) — '반죽(9)이 구워져 접시(10)가 된' 같은 존재의 전과 후
// 둘이 같은 것: 하얀 얼굴 · 속의 붉은 눈빛 · 단추 2줄×3 · 검붉은 띠 · 그을린 무쇠 팬. 다른 것: 윤곽(주저앉음 ↔ 곧음), 낡음 ↔ 새것
// 김제빵만 입음: 상점·SQL·옷장에 없음. 불러오면 ITEM에 kd_… 이 생겨 applyLook이 그대로 입힌다 (차림 고르기 = brain.js STAGES). 시안 /kimch-mock.html
import * as THREE from 'three';
import { ITEM, PADDLE_MODELS } from '../../items.js';
import { OUTFIT_KIT as K, addOutfit, canvasTex } from '../../outfits.js';
import { addHat } from '../../hats.js';
import { addAcc } from '../../accs.js';
import { DARK_ITEMS } from './darkItems.js';

const { band, FX, M, py, BY0, BY1, mesh } = K, { sin, cos, abs, max, min, exp, PI, hypot } = Math;
const WINE = '#6b1420', IRON = '#1b191d';
const mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// 등 뒤 화덕 빛이 윤곽을 따라 그려짐 (검은 옷이 검은 방에 안 묻히게). RIM.value = 세기, 어두운 경기장에서만 올림
export const RIM_DAY = 0.04, RIM = { value: RIM_DAY };
function rim(s) {
  s.uniforms.uRim = RIM;
  s.fragmentShader = 'uniform float uRim;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float rimK = pow( 1.0 - abs( dot( normalize( vViewPosition ), normal ) ), 2.6 ); totalEmissiveRadiance += vec3( 1.0, 0.13, 0.05 ) * rimK * uRim;');
}
const lit = (m) => { m.onBeforeCompile = rim; return m; };
const lam = (color, o) => lit(new THREE.MeshLambertMaterial({ color, ...o }));
const phong = (color, o) => lit(new THREE.MeshPhongMaterial({ color, ...o }));

// 면 만들기: P(u, v) → [x, y, z]. 법선은 옆 점으로 계산해 이음매가 안 보임
function surf(P, nu, nv, flip = 1) {
  const pos = [], nor = [], uv = [], idx = [], e = 1e-3, A = new THREE.Vector3(), B = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, vc = min(0.99, max(0.01, v)), v0 = vc - e, v1 = vc + e; // 꼭지(가운데 점)는 조금 옆에서 잰 법선으로
    pos.push(...P(u, v)); uv.push(u, v);
    const a = P(u - e, vc), b = P(u + e, vc), c = P(u, v0), d = P(u, v1);
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(d[0] - c[0], d[1] - c[1], d[2] - c[2]); A.cross(B).multiplyScalar(flip);
    if (A.lengthSq() < 1e-16) A.set(0, v < 0.5 ? -1 : 1, 0); A.normalize(); nor.push(A.x, A.y, A.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
// 공 모양 방향: u 한 바퀴(0 = 등), v 아래→위
const dir = (u, v) => { const a = u * PI * 2, p = (v - 0.5) * PI; return [sin(a) * cos(p), sin(p), cos(a) * cos(p)]; };
const stain = (g, w, h, seed, n, c, big) => { const r = rnd(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, q = big * (0.3 + r()), k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, c); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); } };
const specks = (g, w, h, seed, n, c) => { const r = rnd(seed); g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); };

// ───── 몸: 조리복 + 허리에 두른 앞치마 ─────
// 앞치마: 허리에서 늘어진 주름. 주름 골은 그림으로도 어둡게 (멀리서도 천으로 보임)
const foldAt = (a, t, f) => (0.5 + 0.5 * sin(a * f + sin(a * 2.3) * 1.4 + t * 0.7)) * sm(0, 0.5, t);
function apron(root, { y1, y0, half, f, deep, flare, top, low, edge, torn }) {
  const tex = canvasTex(1024, 1024, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, top); q.addColorStop(0.72, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 32) { const k = foldAt((x / w - 0.5) * 2 * half, y / h, f); g.fillStyle = k < 0.5 ? `rgba(0,0,0,${(0.5 - k) * 0.95})` : `rgba(255,225,215,${(k - 0.5) * 0.13})`; g.fillRect(x, y, 4, 32); }
    specks(g, w, h, 11, 2600, 'rgba(255,255,255,.035)'); specks(g, w, h, 5, 2600, 'rgba(0,0,0,.12)');
    if (edge) { g.fillStyle = edge; g.fillRect(0, h - 64, w, 12); }
    if (torn) { // 타서 해진 끝
      stain(g, w, h, 21, 26, 'rgba(120,58,26,.34)', 90); const r = rnd(33), pts = []; for (let x = 0; x <= w; ) { pts.push([x, h - 24 - r() * 120 - (r() > 0.8 ? 130 : 0)]); x += 14 + r() * 36; pts.push([x, h - 4 - r() * 34]); x += 10 + r() * 26; }
      g.lineJoin = 'round'; const path = () => { g.beginPath(); g.moveTo(-9, h + 9); g.lineTo(-9, h - 70); for (const p of pts) g.lineTo(...p); g.lineTo(w + 9, h - 40); g.lineTo(w + 9, h + 9); g.closePath(); };
      path(); g.strokeStyle = 'rgba(74,34,16,.8)'; g.lineWidth = 30; g.stroke(); path(); g.strokeStyle = '#0a0706'; g.lineWidth = 11; g.stroke(); path(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over';
    }
  });
  const P = (u, v) => { const t = 1 - v, a = (u - 0.5) * 2 * half, r = 0.191 + flare * t + (foldAt(a, t, f) - 0.3) * deep * t; return [-sin(a) * r, mix(y0, y1, v), -cos(a) * r]; };
  return mesh(surf(P, 96, 16), lam('#ffffff', { map: tex, side: THREE.DoubleSide, alphaTest: 0.3 }), 0, 0, 0, root);
}
const ringM = (root, r, tube, y, m, sy = 1) => { const o = mesh(new THREE.TorusGeometry(r, tube, 12, 56), m, 0, y, 0, root); o.rotation.x = PI / 2; o.scale.z = sy; return o; };
// 둘이 똑같은 자리의 단추 (2줄 × 3)
const buttons = (root, m) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = s * 0.36, y = 0.83 - i * 0.105, b = mesh(new THREE.SphereGeometry(0.0155, 16, 10), m, sin(a) * 0.187, y, -cos(a) * 0.187, root); b.scale.z = 0.5; b.rotation.y = -a; } };
function collar(root, m, r0, r1, y0, y1, open) { mesh(surf((u, v) => { const a = mix(open * (1 + v * 0.5), PI * 2 - open * (1 + v * 0.5), u), r = mix(r0, r1, v); return [-sin(a) * r, mix(y0, y1, v), -cos(a) * r]; }, 56, 4), m, 0, 0, 0, root); }
function jacket(root, { cloth, dirt, seam, pants, neck }) {
  K.skin(root, (g) => {
    band(g, BY0, BY1, cloth); if (dirt) { stain(g, K.TW, py(0.4), 3, 260, 'rgba(38,30,26,.13)', 46); stain(g, K.TW, py(0.4), 8, 40, 'rgba(96,58,34,.16)', 30); stain(g, K.TW, py(0.4), 12, 7, 'rgba(38,30,26,.2)', 130); } K.grain(g, 0.4, BY1, 1800, 3, dirt ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.04)');
    for (const [dx, c, w] of [[0, seam, 0.006], [-0.006, 'rgba(0,0,0,.28)', 0.01]]) { g.strokeStyle = c; g.lineWidth = M(w); g.beginPath(); g.moveTo(FX - M(0.105 + dx), py(0.45)); g.lineTo(FX - M(0.105 + dx), py(0.82)); g.quadraticCurveTo(FX - M(0.1 + dx), py(0.92), FX + M(0.03 - dx), py(0.97)); g.stroke(); }
    band(g, BY0, 0.42, pants); band(g, 0.955, BY1, neck);
  }, (t) => lam('#ffffff', { map: t }), 1.02);
}
const neckHole = (root) => { const m = new THREE.MeshBasicMaterial({ color: '#050406' }), o = mesh(new THREE.CylinderGeometry(0.113, 0.121, 0.04, 32), m, 0, 0.962, 0, root); o.castShadow = false; }; // 깃 안은 그냥 어둠
addOutfit('kd_rag', (root) => {
  jacket(root, { cloth: '#b9b2ab', dirt: true, seam: '#4b4441', pants: '#161417', neck: '#0b090b' });
  const old = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#b0a9a2'; g.fillRect(0, 0, w, h); stain(g, w, h, 9, 40, 'rgba(30,22,20,.42)', 60); });
  collar(root, lam('#ffffff', { map: old, side: THREE.DoubleSide }), 0.127, 0.118, 0.935, 1.0, 0.16);
  mesh(surf((u, v) => { const a = u * PI * 2, r = mix(0.209, 0.19, v) + sin(a * 7) * 0.004 * (1 - v); return [sin(a) * r, mix(0.335, 0.49, v), cos(a) * r]; }, 72, 4), lam('#ffffff', { map: old, side: THREE.DoubleSide }), 0, 0, 0, root); // 조리복 자락
  neckHole(root); buttons(root, phong('#2b272a', { shininess: 50, specular: '#77706c' }));
  apron(root, { y1: 0.492, y0: -0.005, half: 1.45, f: 9, deep: 0.026, flare: 0.022, top: '#262327', low: '#3a2318', torn: true });
  ringM(root, 0.191, 0.013, 0.49, lam('#201d21'), 1.7); ringM(root, 0.1955, 0.0055, 0.472, lam(WINE)); // 검붉은 띠 (10단계 앞치마와 같은 색)
});
addOutfit('kd_tail', (root) => {
  jacket(root, { cloth: '#1d1b20', seam: '#45151d', pants: '#0f0e12', neck: '#050406' });
  const coat = lam('#211f25', { side: THREE.DoubleSide }); collar(root, coat, 0.13, 0.137, 0.93, 1.025, 0.2);
  ringM(root, 0.129, 0.0045, 0.938, lam(WINE));
  neckHole(root); const hot = lam('#c8481c', { emissive: '#ff4a12', emissiveIntensity: 0.55 }); buttons(root, hot);
  apron(root, { y1: 0.475, y0: 0.13, half: 1.25, f: 6.5, deep: 0.016, flare: 0.01, top: '#7a1725', low: '#4c0c16', edge: '#a8323c' });
  ringM(root, 0.19, 0.016, 0.478, lam('#85192a'), 1.8);
  return (t) => { hot.emissiveIntensity = 0.5 + sin(t * 1.7) * 0.18; };
});

// ───── 모자 ─────
const HATBAND = (h, m, y0 = 0.052, y1 = 0.118) => mesh(new THREE.CylinderGeometry(0.171, 0.168, y1 - y0, 48, 1, true), m, 0, (y0 + y1) / 2, 0, h);
// 9: 주저앉아 한쪽으로 처진 모자
addHat('kd_hat9', (g) => {
  const h = new THREE.Group(); h.rotation.set(0.14, 0, -0.1); g.add(h);
  const tex = canvasTex(1024, 512, (c, w, hh) => { c.fillStyle = '#c9c2bb'; c.fillRect(0, 0, w, hh); for (let i = 0; i < 18; i++) { const x = (i / 18) * w, q = c.createLinearGradient(x, 0, x + w / 18, 0); q.addColorStop(0, 'rgba(30,22,20,.3)'); q.addColorStop(0.4, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(30,22,20,.3)'); c.fillStyle = q; c.fillRect(x, hh * 0.25, w / 18 + 1, hh); } stain(c, w, hh, 4, 46, 'rgba(34,26,22,.36)', 90); stain(c, w, hh, 14, 14, 'rgba(104,60,34,.26)', 60); });
  const m = lam('#ffffff', { map: tex, side: THREE.DoubleSide, emissive: '#26211e' });
  HATBAND(h, lam('#b5aea7', { side: THREE.DoubleSide })); ringM(h, 0.171, 0.0055, 0.118, lam(WINE));
  mesh(surf((u, v) => { const [x, y, z] = dir(u, v), a = u * PI * 2, pl = abs(sin(a * 9)), low = 1 - sm(0.2, 0.95, v), r = 1 - 0.13 * (1 - pl) * (0.35 + low) + 0.03 * sin(a * 3 + 1);
    const w = mix(0.168, 0.205, sm(0.05, 0.5, v)); return [x * w * r + 0.07 * sm(0.2, 1, v), 0.185 + y * 0.085 * r - 0.085 * max(0, x) * sm(0.15, 0.7, v), z * w * r]; }, 144, 30), m, 0, 0, 0, h);
});
// 10: 아주 높고 곧은 주름 모자
addHat('kd_hat10', (g) => {
  const h = new THREE.Group(); h.rotation.x = 0.1; g.add(h);
  const N = 11, tex = canvasTex(1024, 64, (c, w, hh) => { c.fillStyle = '#29262c'; c.fillRect(0, 0, w, hh); for (let i = 0; i < N * 2; i++) { const x = (i / N / 2) * w, s = w / N / 2, q = c.createLinearGradient(x, 0, x + s, 0); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,.05)'); q.addColorStop(1, 'rgba(0,0,0,.75)'); c.fillStyle = q; c.fillRect(x, 0, s + 1, hh); } });
  HATBAND(h, lam('#1a181c', { side: THREE.DoubleSide })); const ember = lam('#85192a', { emissive: '#ff3a10', emissiveIntensity: 0.3 }); ringM(h, 0.172, 0.006, 0.118, ember); ringM(h, 0.1695, 0.0045, 0.054, ember); // 띠가 잉걸불처럼 은은하게
  mesh(surf((u, v) => { const a = u * PI * 2, pl = abs(sin(a * N)), k = min(1, v / 0.82), e = max(0, (v - 0.82) / 0.18), r = (mix(0.163, 0.196, k ** 1.5) * (0.945 + 0.055 * pl)) * cos(e * PI / 2), y = 0.118 + 0.27 * k + sin(e * PI / 2) * 0.022 + 0.008 * pl * k * (1 - e);
    return [sin(a) * r, y, cos(a) * r]; }, N * 18, 28), lam('#ffffff', { map: tex, side: THREE.DoubleSide }), 0, 0, 0, h);
  return (t) => { ember.emissiveIntensity = 0.38 + sin(t * 1.7) * 0.2 + sin(t * 5.3) * 0.05; };
});

// ───── 얼굴을 덮는 것 (악세사리 칸) ─────
// 머리가 가는 대로: level(k) 0~1 = 9는 얼마나 흘러내렸나 · 10은 금이 얼마나 갔나
const EYE = [0.42, 0.1]; // 눈 자리 (좌우 각, 위아래 각) — 둘이 같은 자리
// 9: 손가락 자국 두 개가 눈인 반죽. 아주 천천히 처졌다 돌아옴
// (흰 머리를 숨기므로 눈 자국을 깊게 팔 수 있음)
addAcc('kd_dough', (g) => {
  const face = (sag) => (u, v) => {
    const [x, y, z] = dir(u, v), yaw = Math.atan2(x, -z), pit = Math.asin(max(-1, min(1, y)));
    let r = 0.178 + 0.0022 * sin(x * 7 + y * 5) + 0.0016 * sin(z * 8 - y * 6 + 2) + 0.0006 * sin(x * 17 + z * 13);
    for (const s of [-1, 1]) { const dx = yaw - s * EYE[0], dy = pit - EYE[1] + (s > 0 ? 0 : sag * 0.16), d = hypot(dx, dy * (0.9 - sag * 0.18)); r += -0.042 * exp(-((d / 0.215) ** 4)) + 0.0045 * exp(-(((d - 0.31) / 0.08) ** 2)); }
    r = mix(r, 0.1635, sm(0.02, 0.38, y)); // 위는 머리에 맞게: 어떤 모자든 씀
    const drip = exp(-((yaw + 0.5) ** 2) / 0.2) * sm(0.15, -0.75, y), lowK = sm(0.25, -0.9, y);
    r *= 1 + 0.055 * sm(0.1, -0.45, y) * (1 - sm(-0.75, -1, y)); // 아래가 묵직하게
    return [x * r * (1 + lowK * sag * 0.05) * (1 + 0.07 * sm(0.3, 0, y) * sm(-1, -0.55, y)) - lowK * sag * 0.014, y * r * (1 + drip * (0.1 + sag * 0.2)) - lowK * sag * 0.02, z * r * (1 + drip * 0.06)];
  };
  const geo = surf(face(0), 120, 80), s1 = surf(face(1), 120, 80), col = [], p = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = dir(p.getX(i), p.getY(i)), yaw = Math.atan2(x, -z), pit = Math.asin(max(-1, min(1, y))); let k = 0; for (const s of [-1, 1]) k = max(k, exp(-((hypot(yaw - s * EYE[0], (pit - EYE[1]) * 0.9) / 0.225) ** 4))); col.push(mix(0.93, 0.07, k), mix(0.89, 0.025, k), mix(0.8, 0.025, k)); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.morphAttributes.position = [s1.attributes.position]; geo.morphAttributes.normal = [s1.attributes.normal];
  const m = mesh(geo, phong('#ffffff', { vertexColors: true, shininess: 24, specular: '#3a342c' }), 0, 0, 0, g); m.morphTargetInfluences = [0];
  const eyes = new THREE.Group(); g.add(eyes); for (const s of [-1, 1]) { const a = s * EYE[0], e = mesh(new THREE.SphereGeometry(0.0095, 14, 10), new THREE.MeshBasicMaterial({ color: '#ff2416' }), sin(a) * cos(EYE[1]) * 0.143, sin(EYE[1]) * 0.143, -cos(a) * cos(EYE[1]) * 0.143, eyes); e.castShadow = false; }
  let want = 0, now = 0;
  g.userData.level = (k) => { want = k; }; g.userData.eyes = eyes;
  return (t, dt) => { now += (want - now) * min(1, (dt || 0.016) * 1.5); m.morphTargetInfluences[0] = now * 0.88 + 0.12 * (0.5 + 0.5 * sin(t * 0.8)); eyes.children[0].position.y = eyes.children[1].position.y - m.morphTargetInfluences[0] * 0.022; };
}, { hideFace: true, hideHead: true });
// 10: 웃는 접시. 구멍은 진짜로 뚫려 있고 눈은 그 뒤 어둠 속에 있음 (보는 자리가 바뀌면 눈이 따라오는 것처럼 보임)
const R = 0.164;
const CRACKS = [ // [몇 단계부터, 굵기, 점들(접시 반지름 = 1, 왼쪽 위가 -x +y)]
  [0, 3, [[0.5, 0.86], [0.4, 0.66], [0.45, 0.52], [0.34, 0.34]]], [0, 2.5, [[0.4, 0.66], [0.27, 0.6]]], [0, 3, [[-0.72, -0.69], [-0.58, -0.5], [-0.6, -0.38]]], [0, 2.5, [[-0.84, 0.53], [-0.68, 0.46], [-0.6, 0.5]]],
  [1, 5, [[0.34, 0.34], [0.38, 0.2], [0.3, 0.02], [0.36, -0.14], [0.24, -0.34]]], [1, 3, [[0.3, 0.02], [0.14, -0.05], [0.08, -0.16]]],
  [2, 6, [[-0.3, 0.95], [-0.24, 0.72], [-0.34, 0.5], [-0.26, 0.3]]], [2, 3.5, [[-0.24, 0.72], [-0.06, 0.6], [0.05, 0.64], [0.4, 0.66]]],
  [3, 6, [[-0.6, -0.38], [-0.44, -0.2], [-0.48, -0.02], [-0.36, 0.1]]], [3, 4, [[-0.44, -0.2], [-0.2, -0.12], [-0.1, 0.06], [0.08, 0.16], [0.26, 0.14]]], [3, 5, [[0.97, -0.22], [0.76, -0.18], [0.64, -0.3]]],
  [4, 8, [[0.05, 0.64], [0.02, 0.4], [-0.08, 0.24], [-0.1, 0.06]]], [4, 6, [[0.2, -0.97], [0.14, -0.78], [0.22, -0.6]]],
];
function paintPlate(c, lv) {
  const g = c.getContext('2d'), S = c.width, H = S / 2, P = ([x, y]) => [H + x * H, H - y * H]; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, S, S);
  const q = g.createRadialGradient(H, H, 0, H, H, H); q.addColorStop(0, '#f5f0e6'); q.addColorStop(0.6, '#efe9dd'); q.addColorStop(0.67, '#cfc7ba'); q.addColorStop(0.75, '#f3eee3'); q.addColorStop(0.95, '#ebe4d7'); q.addColorStop(1, '#bdb3a4'); g.fillStyle = q; g.fillRect(0, 0, S, S);
  stain(g, S, S, 17, 16, 'rgba(120,92,60,.1)', 130); specks(g, S, S, 6, 260, 'rgba(90,66,44,.25)');
  g.lineCap = g.lineJoin = 'round';
  for (const [from, w, pts] of CRACKS) if (from <= lv) { const d = (o) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x + o, y + o) : g.moveTo(x + o, y + o); }); g.stroke(); }; const W = w * (S / 1024) * 1.5; g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = W; d(W * 0.8); g.strokeStyle = '#20130f'; g.lineWidth = W; d(0); }
  const hole = (path, edge = 9) => { g.globalCompositeOperation = 'source-over'; path(); g.strokeStyle = 'rgba(70,40,32,.75)'; g.lineWidth = edge; g.stroke(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; path(); g.fill(); };
  const to = (x, y) => P([x, y]);
  for (const s of [-1, 1]) hole(() => { g.beginPath(); g.moveTo(...to(s * 0.16, 0.12)); g.quadraticCurveTo(...to(s * 0.34, 0.4), ...to(s * 0.56, 0.17)); g.quadraticCurveTo(...to(s * 0.36, 0.05), ...to(s * 0.16, 0.12)); g.closePath(); });
  hole(() => { g.beginPath(); g.moveTo(...to(-0.62, -0.14)); g.bezierCurveTo(...to(-0.42, -0.72), ...to(0.42, -0.72), ...to(0.62, -0.14)); g.bezierCurveTo(...to(0.36, -0.55), ...to(-0.36, -0.55), ...to(-0.62, -0.14)); g.closePath(); });
  if (lv >= 4) hole(() => { g.beginPath(); [[-0.3, 1.02], [-0.24, 0.72], [-0.06, 0.6], [0.05, 0.64], [0.4, 0.66], [0.52, 0.9], [0.5, 1.02]].forEach((p, i) => (i ? g.lineTo(...P(p)) : g.moveTo(...P(p)))); g.closePath(); }, 12); // 이마 조각이 떨어져 나감
}
addAcc('kd_plate', (g) => {
  const prof = [[0, 0], [0.05, 0], [0.1, 0.0005], [0.108, 0.003], [0.116, 0.009], [0.125, 0.013], [0.145, 0.0165], [0.16, 0.0185], [0.164, 0.017]];
  const at = (k) => { const x = k * (prof.length - 1), i = min(prof.length - 2, Math.floor(x)), f = x - i; return [mix(prof[i][0], prof[i + 1][0], f), mix(prof[i][1], prof[i + 1][1], f)]; };
  const geo = surf((u, v) => { const a = u * PI * 2, [r, h] = at(v); return [sin(a) * r, cos(a) * r, -h]; }, 72, 24, -1), pp = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pp.count; i++) uv.setXY(i, 0.5 - pp.getX(i) / R / 2, 0.5 + pp.getY(i) / R / 2);
  const tex = canvasTex(1024, 1024, (c) => paintPlate(c.canvas, 0)), Z = -0.18;
  const plates = [mesh(geo, phong('#ffffff', { map: tex, alphaTest: 0.3, side: THREE.DoubleSide, shininess: 95, specular: '#8f8b86' }), 0, 0, Z, g)];
  for (const d of [0.002, 0.004]) plates.push(mesh(geo, lam('#8d8374', { map: tex, alphaTest: 0.3, side: THREE.DoubleSide }), 0, 0, Z + d, g)); // 접시 두께
  const dark = new THREE.MeshBasicMaterial({ color: '#030203' });
  mesh(surf((u, v) => { const a = u * PI * 2, p = v * 1.35; return [sin(a) * sin(p) * 0.1625, cos(a) * sin(p) * 0.1625, -cos(p) * 0.1625]; }, 48, 20, -1), new THREE.MeshBasicMaterial({ color: '#030203', side: THREE.DoubleSide }), 0, 0, 0, g); // 가면 뒤는 얼굴이 아니라 어둠
  const strap = mesh(new THREE.TorusGeometry(0.1655, 0.006, 10, 30, PI), lam(IRON), 0, 0.005, 0, g); strap.rotation.x = PI / 2; strap.scale.z = 1.8; for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.014, 0.03, 0.03), dark, s * 0.158, 0.005, -0.155, g);
  const eyes = new THREE.Group(); g.add(eyes); const hot = new THREE.MeshBasicMaterial({ color: '#ff2416' }), red = new THREE.MeshBasicMaterial({ color: '#4d0705' });
  for (const s of [-1, 1]) for (const [r, m, z] of [[0.017, red, 0], [0.0075, hot, -0.002]]) { const e = mesh(new THREE.CircleGeometry(r, 20), m, s * 0.058, 0.03, -0.163 + z, eyes); e.rotation.y = PI; e.castShadow = false; }
  let lv = 0; g.userData.eyes = eyes;
  g.userData.level = (k) => { const n = Math.round(k * 4); if (n === lv) return; lv = n; paintPlate(tex.image, lv); tex.needsUpdate = true; };
  // 결말: 접시가 조각나 떨어지고 어둠 속 눈만 잠깐 남음 (조각 = 접시 면을 가까운 씨앗끼리 나눈 것)
  let shards = null, bt = 0;
  g.userData.shatter = () => {
    if (shards) return; const r = rnd(77), seeds = [...Array(15)].map((_, i) => { const a = i * 2.4, q = R * Math.sqrt((i + 0.5) / 15); return [cos(a) * q + (r() - 0.5) * 0.02, sin(a) * q + (r() - 0.5) * 0.02]; }), I = geo.index.array, cells = seeds.map(() => []);
    for (let i = 0; i < I.length; i += 3) { const x = (pp.getX(I[i]) + pp.getX(I[i + 1]) + pp.getX(I[i + 2])) / 3, y = (pp.getY(I[i]) + pp.getY(I[i + 1]) + pp.getY(I[i + 2])) / 3; let b = 0, bd = 9; seeds.forEach(([sx, sy], k) => { const d = hypot(x - sx, y - sy); if (d < bd) { bd = d; b = k; } }); cells[b].push(I[i], I[i + 1], I[i + 2]); }
    shards = cells.filter((c) => c.length).map((c) => { const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) q.setAttribute(k, geo.attributes[k].clone()); q.setIndex(c); let x = 0, y = 0; for (const i of c) { x += pp.getX(i) / c.length; y += pp.getY(i) / c.length; } q.translate(-x, -y, 0); const m = mesh(q, plates[0].material, x, y, Z, g); return { m, x, y, vx: x * (5 + r() * 5), vy: y * 4 + 0.5 + r() * 0.7, vz: -0.5 - r() * 0.9, w: [r() * 9 - 4.5, r() * 9 - 4.5, r() * 7 - 3.5] }; });
    for (const o of plates) o.visible = false;
  };
  return (t, dt) => { if (!shards) return; bt += dt || 0; for (const s of shards) { s.m.position.set(s.x + s.vx * bt, s.y + s.vy * bt - 4.9 * bt * bt, Z + s.vz * bt); s.m.rotation.set(s.w[0] * bt, s.w[1] * bt, s.w[2] * bt); s.m.visible = s.m.position.y > -1.15; } };
}, { hideFace: true });

// ───── 그을린 무쇠 팬 (둘이 같은 팬: 9는 녹슬고 10은 닦임) ─────
const pan = (rust) => () => {
  const g = new THREE.Group(), p = new THREE.Group(); p.rotation.x = PI / 2; g.add(p);
  const iron = phong(rust ? '#2a2624' : '#232227', { shininess: rust ? 22 : 75, specular: rust ? '#5a4c42' : '#a8a4ac', side: THREE.DoubleSide });
  const prof = [[0, -0.013], [0.074, -0.013], [0.088, -0.009], [0.097, 0.01], [0.101, 0.0155], [0.098, 0.017], [0.093, 0.01], [0.083, -0.006], [0, -0.0075]];
  mesh(surf((u, v) => { const a = u * PI * 2, x = v * (prof.length - 1), i = min(prof.length - 2, Math.floor(x)), f = x - i, lip = 1 + 0.07 * sm(0.085, 0.1, mix(prof[i][0], prof[i + 1][0], f)) * (exp(-((a - PI / 2) ** 2) * 26) + exp(-((a - PI * 1.5) ** 2) * 26)), r = mix(prof[i][0], prof[i + 1][0], f) * lip; return [sin(a) * r, mix(prof[i][1], prof[i + 1][1], f), cos(a) * r]; }, 72, 32), iron, 0, 0, 0, p);
  const face = (seed) => canvasTex(256, 256, (c, w) => { c.fillStyle = rust ? '#2b2725' : '#2a292e'; c.fillRect(0, 0, w, w); if (rust) { stain(c, w, w, seed, 26, 'rgba(126,62,28,.42)', 34); stain(c, w, w, seed + 3, 16, 'rgba(0,0,0,.5)', 30); } else { c.lineWidth = 1.5; for (let r = 6; r < w / 2; r += 4) { c.strokeStyle = `rgba(255,255,255,${0.03 + 0.05 * abs(sin(r))})`; c.beginPath(); c.arc(w / 2, w / 2, r, 0, 7); c.stroke(); } } });
  const pm = (s) => new THREE.MeshPhongMaterial({ color: '#ffffff', map: face(s), shininess: rust ? 18 : 80, specular: rust ? '#453a32' : '#8d8a92' });
  mesh(new THREE.CircleGeometry(0.0825, 40), pm(5), 0, -0.0068, 0, p).rotation.x = -PI / 2; mesh(new THREE.CircleGeometry(0.0745, 40), pm(9), 0, -0.0135, 0, p).rotation.x = PI / 2;
  const hd = mesh(new THREE.CylinderGeometry(0.0105, 0.0135, 0.145, 14), iron, 0, -0.17, 0.006, g); hd.scale.z = 0.6; mesh(new THREE.TorusGeometry(0.011, 0.0048, 8, 20), iron, 0, -0.25, 0.006, g);
  return g;
};
PADDLE_MODELS.kd_pan9 = pan(true); PADDLE_MODELS.kd_pan10 = pan(false);

const KEY = { paddle: 'model', head: 'hat', body: 'outfit', acc: 'acc' };
for (const o of DARK_ITEMS) ITEM[o.id] = { ...o, [KEY[o.cat]]: o.id, ...(o.cat === 'paddle' && { sound: 'pan' }) };
ITEM.kd_smash = { id: 'kd_smash', name: 'kd_smash', grade: 'rare', cat: 'smash', fx: 'blackout' };
// 얼굴 장치 (acc 부품): level(0~1)·eyes
export const faceOf = (c) => c.parts().acc?.group.userData || {};
// 머리째 기울이기 (모자·가면·얼굴이 같은 중심을 돎)
export function tiltHead(c, yaw, roll, pitch = 0) { const p = c.parts(); for (const o of [p.hat?.group, p.acc?.group, p.face?.group]) if (o) o.rotation.set(pitch, yaw, roll, 'YXZ'); }
