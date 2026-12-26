// 📸 둘레길 사진 명소 2곳 (docs/dev/xmas.md 8-4 ④) — ① 터널·난간 줄전구 = ❄️ 겨울, ② 글자 = 🎄 크리스마스 (campusBuild.js)
//   ① 본관 밑 ✨ 줄전구 터널: 둘레길이 지붕 아래를 지나는 구간. 기둥(짙은 초록) 사이로 전구 — 빛이 길을 따라 물결처럼 반짝
//      ✅ 12/12 사용자 확정: B 빛 커튼(양옆에 늘어뜨린 줄 + 머리 위 가로줄) — A 별빛 그물 지붕은 안 씀
//   ② 동쪽 바다 언덕 ❄️ 'Merry Christmas' 빛 글자 + 절벽 난간 줄전구: 둘레길에서 바다 쪽을 보고 찍으면 글자 뒤가 바다
// 노트북 규칙(3장): 실시간 조명 없음 — 전구 = InstancedMesh(빛 재질 userData.glow) + 반짝 빛 번짐 = Points 하나(셰이더 시간 값) ·
//   그림자 안 드리움 · liteGuard 단계가 내려가면 빛 번짐 점을 줄임
import * as THREE from 'three';
import { canvasTex } from '../arena-kit.js';
import { FONT } from '../campusShops.js';
import { trailPoints } from '../campusTrail.js';
import { lite } from '../plazaLook.js';
import { SEASON_XMAS } from './flag.js';

const ROOF = [{ x0: -36, x1: 8, z0: -30, z1: -17 }, { x0: 0, x1: 40, z0: -25, z1: -14.5 }];
const underRoof = (x, z) => ROOF.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
const CORES = [{ x0: -7.5, x1: -0.5, z0: -28.5, z1: -19.5 }, { x0: 10, x1: 16, z0: -24, z1: -16 }];
const inHallCore = (x, z) => CORES.some((r) => x > r.x0 - 0.25 && x < r.x1 + 0.25 && z > r.z0 - 0.25 && z < r.z1 + 0.25);
const KEEP = [1, 1, 0.75, 0.5, 0.34];
const noShadow = (o) => { o.castShadow = false; o.receiveShadow = false; o.userData.noCast = true; o.userData.noBake = true; return o; };
const side = (p, d) => [p.x - p.dz * d, p.z + p.dx * d];

let SOFT = null;
const softTex = () => (SOFT ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));

// 반짝이는 빛 번짐 점: 점마다 위상(phase) — 시간에 따라 밝기가 물결처럼 오르내림. uNight = 밤 정도(낮엔 안 보임)
function twinkle(list, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((h) => h.p), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap((h) => new THREE.Color(h.c).toArray()), 3));
  g.setAttribute('phase', new THREE.Float32BufferAttribute(list.map((h) => h.ph), 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uSize: { value: size }, uMap: { value: softTex() } },
    vertexShader: `attribute float phase; attribute vec3 color; uniform float uTime, uSize; varying vec3 vC; varying float vK;
      void main(){ vC = color; vK = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * 2.2 + phase), 2.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uSize * vK * 300.0 / -mv.z; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uNight; varying vec3 vC; varying float vK;
      void main(){ float a = texture2D(uMap, gl_PointCoord).a * uNight * vK; if (a < 0.01) discard; gl_FragColor = vec4(vC * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = noShadow(new THREE.Points(g, mat));
  pts.renderOrder = 3; pts.visible = false; pts.userData.noFocus = true; pts.frustumCulled = false;
  pts.userData.n = list.length;
  return pts;
}
function bulbs(list, r = 0.05) { // 전구 = 작은 팔면체, 색은 점마다. 낮엔 은은 · 밤엔 환하게
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffe2a8, emissiveIntensity: 0.4 });
  mat.userData.glow = [0.4, 1.4];
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(r, 0), mat, Math.max(1, list.length)), o = new THREE.Object3D();
  list.forEach((b, i) => { o.position.set(...b.p); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color(b.c)); });
  m.count = list.length;
  return noShadow(m);
}
const cat = (a, b, sag, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
const WARM = ['#fff3d6', '#fff3d6', '#ffd98a', '#fff3d6', '#ffe9b8'];

// ① 줄전구 터널
function tunnel(kind, B, H, W, isle) { // isle = { S 길 점, y 땅 높이 } (새 광장 섬) · 없으면 옛 둘레길의 지붕 아래
  const S = isle?.S || trailPoints().filter((p) => underRoof(p.x, p.z)), y0 = isle?.y || 0, top0 = y0 + 3.9, inCore = isle ? () => false : inHallCore;
  const posts = [];
  S.forEach((p, i) => {
    if (i % 6) return; // 3m마다
    const L = side(p, p.w / 2 + 0.45), R = side(p, -(p.w / 2 + 0.45));
    posts.push({ L: inCore(...L) ? null : [L[0], top0, L[1]], R: inCore(...R) ? null : [R[0], top0, R[1]], s: p.s });
  });
  const str = (a, b, sag, step = 0.3) => {
    if (!a || !b) return;
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step));
    for (let k = 0; k < n; k++) { W.push(...cat(a, b, sag, k / n), ...cat(a, b, sag, (k + 1) / n)); }
    for (let k = 1; k < n; k++) { const p = cat(a, b, sag, k / n); p[1] -= 0.06; const c = WARM[(k + B.length) % WARM.length]; B.push({ p, c }); H.push({ p, c, ph: -p[0] * 0.35 - p[2] * 0.35 + k * 0.9 }); }
  };
  posts.forEach((q, i) => {
    const nx = posts[i + 1];
    str(q.L, q.R, 0.45);
    if (nx) {
      str(q.L, nx.L, 0.22); str(q.R, nx.R, 0.22);
      if (kind === 'a') { str(q.L, nx.R, 0.55); str(q.R, nx.L, 0.55); } // 엇갈린 그물
    }
    if (kind === 'b' && nx) for (const [a, b] of [[q.L, nx.L], [q.R, nx.R]]) { // 빛 커튼: 옆 줄에서 늘어뜨린 줄
      if (!a || !b) continue;
      const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.38);
      for (let k = 1; k < n; k++) {
        const top = cat(a, b, 0.22, k / n), bot = y0 + 0.7 + ((k * 37 + i * 11) % 9) / 10;
        W.push(...top, top[0], bot, top[2]);
        for (let y = top[1] - 0.32; y > bot; y -= 0.32) { const p = [top[0], y, top[2]], c = WARM[(k + Math.round(y * 3)) % WARM.length]; B.push({ p, c }); H.push({ p, c, ph: -top[0] * 0.35 - top[2] * 0.35 + y * 1.3 }); }
      }
    }
  });
  return posts.flatMap((q) => [q.L, q.R].filter(Boolean));
}

// ② 'Merry Christmas' 빛 글자 (바다 쪽 언덕, 길을 보고 섬) — 글자판 1장(빛 재질) + 테두리 전구 + 받침 기둥
const SIGN = { x: 32.3, z: 22.5, yaw: -Math.PI / 2, w: 9.6, h: 2.4, y0: 0.55 };
export const photoClear = (x, z) => x > 29.4 && z > SIGN.z - 6 && z < SIGN.z + 6; // 글자 앞을 가리는 소나무·눈 둔덕은 빼기(trailDeco.js)
function sign(root, B, H) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const face = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 });
  face.userData.glow = [0.25, 1.0];
  const g = new THREE.Group(); g.position.set(SIGN.x, 0, SIGN.z); g.rotation.y = SIGN.yaw; root.add(g);
  const plane = noShadow(new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.h), face)); plane.position.y = SIGN.y0 + SIGN.h / 2; g.add(plane);
  // 받침: 짙은 초록 막대 2개 + 가로대
  const pm = new THREE.MeshLambertMaterial({ color: 0x213448 });
  for (const sx of [-0.36, 0.36]) { const p = noShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, SIGN.y0 + 0.9, 0.1), pm)); p.position.set(sx * SIGN.w, (SIGN.y0 + 0.9) / 2, -0.08); g.add(p); }
  const bar = noShadow(new THREE.Mesh(new THREE.BoxGeometry(SIGN.w * 0.8, 0.08, 0.08), pm)); bar.position.set(0, SIGN.y0 + 0.75, -0.08); g.add(bar);
  // 글자 그리기 + 전구 자리(글자 테두리를 따라) — 글꼴(Jua)이 늦게 오면 다시 그림
  const bulbMesh = { m: null };
  const draw = () => {
    const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    const T = '❄ Merry Christmas ❄';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.font = FONT(300); // 글자 폭을 재서 판(양옆 여백 포함)에 다 들어가게 줄임 — 글꼴마다 폭이 달라 끝 글자가 잘리던 것
    const px = Math.min(300, Math.floor(300 * (c.width - 120) / (x.measureText(T).width + 46)));
    x.font = FONT(px);
    x.lineWidth = 46; x.strokeStyle = '#94B4C1'; x.strokeText(T, 1024, 270);
    x.lineWidth = 18; x.strokeStyle = '#EAE0CF'; x.strokeText(T, 1024, 270);
    x.fillStyle = '#fff6e2'; x.fillText(T, 1024, 270);
    tex.needsUpdate = true;
    // 테두리 전구: 바깥 빨간 띠 위의 점을 격자로 골라냄
    const d = x.getImageData(0, 0, c.width, c.height).data, list = [];
    const solid = (px, py) => px >= 0 && py >= 0 && px < c.width && py < c.height && d[(py * c.width + px) * 4 + 3] > 120;
    for (let py = 8; py < c.height; py += 22) for (let px = 8; px < c.width; px += 22) {
      if (!solid(px, py)) continue;
      if (solid(px - 22, py) && solid(px + 22, py) && solid(px, py - 22) && solid(px, py + 22)) continue; // 안쪽은 건너뜀
      list.push([(px / c.width - 0.5) * SIGN.w, SIGN.y0 + (1 - py / c.height) * SIGN.h, 0.04]);
    }
    return list;
  };
  const place = () => {
    const pts = draw(), wp = new THREE.Vector3();
    g.updateMatrixWorld(true);
    const bl = [], hl = [];
    pts.forEach((p, i) => { wp.set(...p).applyMatrix4(g.matrixWorld); const q = wp.toArray(), col = i % 3 ? '#ffd98a' : '#fff3d6'; bl.push({ p: q, c: col }); hl.push({ p: q, c: col, ph: i * 0.7 }); });
    return { bl, hl };
  };
  return { place, g, bulbMesh };
}
// 절벽 난간 줄전구 (글자 양옆 바다 쪽, 기둥 사이 처진 줄)
function railLights(B, H, W) {
  const pts = [];
  for (let z = 13.5; z <= 31.5; z += 3) pts.push([33.4, 1.25, z]);
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], n = 10;
    for (let k = 0; k < n; k++) W.push(...cat(a, b, 0.28, k / n), ...cat(a, b, 0.28, (k + 1) / n));
    for (let k = 1; k < n; k++) { const p = cat(a, b, 0.28, k / n); p[1] -= 0.06; const c = ['#ffd98a', '#94B4C1', '#fff3d6', '#FAB95B'][k % 4]; B.push({ p, c }); H.push({ p, c, ph: p[2] * 0.6 }); }
  }
  return pts;
}

export function buildPhotoSpots(anim, isle = null) { // 새 광장 섬은 터널만 (난간 줄전구·글자는 옛 바다 언덕 자리)
  const y0 = isle?.y || 0;
  const root = new THREE.Group(); root.name = 'xmas-photo-spots';
  const B = [], H = [], W = [];
  const posts = tunnel('b', B, H, W, isle); // 12/12 사용자 확정: B 빛 커튼 (A 그물 지붕 = tunnel('a') 남겨 둠)
  const railPosts = isle ? [] : railLights(B, H, W);
  // 기둥 (터널·난간): 짙은 초록 막대 + 금빛 꼭지
  const pg = new THREE.CylinderGeometry(0.05, 0.07, 1, 7).translate(0, 0.5, 0);
  const poles = noShadow(new THREE.InstancedMesh(pg, new THREE.MeshLambertMaterial({ color: 0x213448 }), posts.length + railPosts.length));
  const o = new THREE.Object3D();
  [...posts.map((p) => [p, 3.95]), ...railPosts.map((p) => [p, 1.3])].forEach(([p, h], i) => { o.position.set(p[0], y0, p[2]); o.scale.set(1, h, 1); o.updateMatrix(); poles.setMatrixAt(i, o.matrix); });
  const capMat = new THREE.MeshLambertMaterial({ color: 0xEAE0CF, emissive: 0xEAE0CF, emissiveIntensity: 0.2 }); capMat.userData.glow = [0.15, 0.8];
  const caps = noShadow(new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 7, 5), capMat, posts.length));
  posts.forEach((p, i) => { o.position.set(p[0], y0 + 3.98, p[2]); o.scale.set(1, 1, 1); o.updateMatrix(); caps.setMatrixAt(i, o.matrix); });
  root.add(poles, caps);
  // 전선 (LineSegments 하나)
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(W, 3));
  root.add(noShadow(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x22262e }))));
  const lights = bulbs(B), halo = twinkle(H, 0.42), HAL = [halo];
  root.add(lights, halo);
  if (SEASON_XMAS && !isle) { // 🎄 'Merry Christmas' 글자는 크리스마스에만
    // 글자판 + 글자 테두리 전구 (글꼴이 늦게 오면 다시 그리고 전구 자리도 다시)
    const sg = sign(root, B, H);
    const MAXS = 900;
    const signBulbs = bulbs(new Array(MAXS).fill({ p: [0, -50, 0], c: '#fff3d6' }), 0.045);
    const signHalo = twinkle(new Array(MAXS).fill({ p: [0, -50, 0], c: '#fff3d6', ph: 0 }), 0.32);
    const fill = () => {
      const { bl, hl } = sg.place(), n = Math.min(MAXS, bl.length), m4 = new THREE.Matrix4(), col = new THREE.Color();
      const pa = signHalo.geometry.attributes.position, ca = signHalo.geometry.attributes.color, ph = signHalo.geometry.attributes.phase;
      for (let i = 0; i < n; i++) {
        m4.makeTranslation(...bl[i].p); signBulbs.setMatrixAt(i, m4); signBulbs.setColorAt(i, col.set(bl[i].c));
        pa.setXYZ(i, ...hl[i].p); ca.setXYZ(i, col.r, col.g, col.b); ph.setX(i, hl[i].ph);
      }
      signBulbs.count = n; signBulbs.instanceMatrix.needsUpdate = true; if (signBulbs.instanceColor) signBulbs.instanceColor.needsUpdate = true;
      pa.needsUpdate = ca.needsUpdate = ph.needsUpdate = true; signHalo.userData.n = n; signHalo.geometry.setDrawRange(0, n);
    };
    fill();
    document.fonts?.load(FONT(300)).then(fill).catch(() => {});
    root.add(signBulbs, signHalo); HAL.push(signHalo);
  }
  root.userData.posts = posts;
  root.userData.nightFx = (night) => { for (const h of HAL) { h.material.uniforms.uNight.value = night; h.visible = night > 0.04; } };
  anim.push((t) => {
    const k = KEEP[lite.step] ?? 0.34;
    for (const h of HAL) { h.material.uniforms.uTime.value = t; if (h === halo) h.geometry.setDrawRange(0, Math.ceil(h.userData.n * k)); }
  });
  return root;
}
