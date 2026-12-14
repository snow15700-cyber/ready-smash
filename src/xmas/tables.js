// 🎄 크리스마스 한정 탁구대 4종 (docs/dev/ref/xmas/06_tables.png)
// 판 크기(TABLE_W×TABLE_L)·높이(TY)·네트 높이(NET_H)는 기본 탁구대와 동일 (보기만 다름).
import * as THREE from 'three';
import { TABLE_L, TABLE_W, HALF_L, HALF_W, TY, NET_H } from '../physics.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex, lam, flat, shiny, put, box, cyl } from '../table-kit.js';
import { lite } from '../plazaLook.js';

function addLines(root, color = '#ffffff') {
  const m = new THREE.MeshBasicMaterial({ color });
  const l = (w, d, x, z) => box(root, w, 0.002, d, m, x, TY + 0.0012, z, { shadow: false });
  l(0.02, TABLE_L, -HALF_W + 0.01, 0);
  l(0.02, TABLE_L, HALF_W - 0.01, 0);
  l(TABLE_W, 0.02, 0, -HALF_L + 0.01);
  l(TABLE_W, 0.02, 0, HALF_L - 0.01);
  l(0.006, TABLE_L, 0, 0);
}

function addNet(root, { postMat, tapeColor = '#ffffff', meshColor = 'rgba(255,255,255,0.75)' }) {
  const nt = canvasTex('xmas-net-' + meshColor, 256, 32, (g, w, h) => {
    g.strokeStyle = meshColor; g.lineWidth = 1.2;
    for (let x = 0; x <= w; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, { alpha: true });
  put(root, new THREE.PlaneGeometry(1.83, NET_H), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, TY + NET_H / 2, 0, { shadow: false });
  box(root, 1.83, 0.016, 0.008, flat(tapeColor), 0, TY + NET_H, 0, { shadow: false });
  if (postMat) for (const x of [-0.915, 0.915]) cyl(root, 0.014, 0.014, NET_H + 0.025, postMat, x, TY + NET_H / 2, 0, {}, 8); // 없으면 기둥은 따로 (과자집 굴뚝)
}

function candyStripeTex(key = 'xmas-candy-leg') {
  return canvasTex(key, 128, 128, (c, w) => {
    c.fillStyle = '#f8f8f5'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#d92626';
    for (let i = -w; i < w * 2; i += 32) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 15, 0); c.lineTo(i + w + 15, w); c.lineTo(i + w, w); c.fill();
    }
  }, { repeat: true });
}

/* ───────── 전설 다듬기 공용 도구 (docs/dev/xmas-legend.md 6)·7)) ─────────
   여러 조각을 한 덩어리로 합쳐 한 번에 그린다(그리기 횟수 줄이기). 색은 꼭짓점 색으로 */
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function placed(geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}, color) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.applyMatrix4(_m4.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)));
  if (color) {
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  return g;
}
// parts: [geo(placed로 놓은 것)…] → 메시 하나. keepUv = 무늬(텍스처)를 쓰는 재질이면 true
function merged(root, parts, m, { shadow = true, keepUv = false } = {}) {
  for (const g of parts) { if (!keepUv) g.deleteAttribute('uv'); }
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), m);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}
// 상시 움직임(셰이더 시간)을 멈출까: ?lite=1 이상·자동 경량화 단계
const still = () => lite.step >= 1;
// 화면 크기에 맞는 점(Points) 크기: 그리기 직전에 카메라·화면에서 계산
function pointScale(points, u) {
  const v = new THREE.Vector2();
  points.onBeforeRender = (r, s, cam) => { r.getDrawingBufferSize(v); u.uScale.value = v.y * cam.projectionMatrix.elements[5] * 0.5; };
}
// 몽글몽글 연기·눈가루 점들: 한 번에 그림(1번). 움직임은 셰이더가 시간(uT)으로 계산
// seeds: [[x, y, z, 위상, 방향x, 방향z]…], o: { rise 올라가는 높이, drift 옆으로 흐름, size0·size1 크기(m), speed, color, alpha }
function puffPoints(root, seeds, o) {
  const n = seeds.length, pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
  seeds.forEach(([x, y, z, ph, dx, dz], i) => { pos.set([x, y, z], i * 3); seed.set([ph, dx, dz], i * 3); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  const u = { uT: { value: 0 }, uScale: { value: 500 }, uBoost: { value: 0 }, uColor: { value: new THREE.Color(o.color || '#ffffff') } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uScale, uBoost; attribute vec3 aSeed; varying float vA;
      void main() {
        float l = fract(uT * ${(o.speed || 0.25).toFixed(3)} * (1.0 + uBoost) + aSeed.x);
        vec3 p = position + vec3(aSeed.y, 0.0, aSeed.z) * ${(o.drift || 0.1).toFixed(3)} * l
          + vec3(sin(l * 6.0 + aSeed.x * 20.0) * 0.012, l * ${(o.rise || 0.3).toFixed(3)}, cos(l * 5.0 + aSeed.x * 13.0) * 0.012);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = mix(${(o.size0 || 0.04).toFixed(3)}, ${(o.size1 || 0.12).toFixed(3)}, l) * (1.0 + uBoost * 0.4) * uScale / -mv.z;
        vA = smoothstep(0.0, 0.12, l) * (1.0 - l) * ${(o.alpha || 0.5).toFixed(3)} * (1.0 + uBoost);
      }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.35, 1.0, d)) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uColor, a); }`,
  });
  const pts = new THREE.Points(geo, m);
  pts.frustumCulled = false; pts.renderOrder = 4;
  pointScale(pts, u);
  root.add(pts);
  return u;
}
// 바닥 빛 그림(탁구대 밑에 비치는 따뜻한 빛) 1장. blobs: [[x, z, 반지름, 세기]…] (m)
function floorGlow(root, key, w, l, blobs, color) {
  const tex = canvasTex(key, 256, Math.round(256 * l / w), (g, cw, ch) => {
    for (const [x, z, r, k] of blobs) {
      const px = (x / w + 0.5) * cw, pz = (z / l + 0.5) * ch, pr = (r / w) * cw;
      const gr = g.createRadialGradient(px, pz, 0, px, pz, pr);
      gr.addColorStop(0, `rgba(255,255,255,${k})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
    }
  });
  const m = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 });
  const p = put(root, new THREE.PlaneGeometry(w, l), m, 0, 0.004, 0, { shadow: false, rx: -Math.PI / 2 });
  p.receiveShadow = false; p.renderOrder = 3;
  return m;
}
// 상판 둘레에 흘러내린 아이싱 띠 (바깥을 보는 세로 띠, 아래 끝이 물결)
function dripBand(hw, hl, yTop, color) {
  const P = [], N = [], C = [], c = new THREE.Color(color);
  const drip = (s) => 0.02 + 0.042 * Math.pow(Math.max(0, Math.sin(s * 19 + 2 * Math.sin(s * 4.3))), 4) + 0.018 * Math.pow(Math.max(0, Math.sin(s * 41 + 1)), 6);
  const side = (ax, az, bx, bz, nx, nz, s0) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 0.012);
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const x0 = ax + (bx - ax) * u0, z0 = az + (bz - az) * u0, x1 = ax + (bx - ax) * u1, z1 = az + (bz - az) * u1;
      const y0 = yTop - drip(s0 + len * u0), y1 = yTop - drip(s0 + len * u1);
      P.push(x0, yTop, z0, x0, y0, z0, x1, y1, z1, x0, yTop, z0, x1, y1, z1, x1, yTop, z1);
      for (let k = 0; k < 6; k++) { N.push(nx, 0, nz); C.push(c.r, c.g, c.b); }
    }
    return s0 + len;
  };
  let s = 0;
  s = side(-hw, hl, hw, hl, 0, 1, s);
  s = side(hw, hl, hw, -hl, 1, 0, s);
  s = side(hw, -hl, -hw, -hl, 0, -1, s);
  side(-hw, -hl, -hw, hl, -1, 0, s);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

export const XMAS_TABLES = {
  // 06-04 선물 상자 탁구대 (일반): 빨간 상판 + 초록 십자 리본 + 지팡이 사탕 다리 + 태그
  xmas_gift(root) {
    const red = flat('#d62828');
    const green = flat('#2b7d42');
    const gold = shiny('#f2c037', 100);
    const candyM = lam('#ffffff', { map: candyStripeTex() });

    const top = box(root, TABLE_W, 0.06, TABLE_L, red, 0, TY - 0.03, 0);
    top.userData.part = 'top';
    // 초록 십자 리본 띠 (상판 위 얇게 + 옆면 감싸기)
    box(root, 0.22, 0.064, TABLE_L + 0.01, green, 0, TY - 0.03, 0, { shadow: false });
    box(root, TABLE_W + 0.01, 0.064, 0.22, green, 0, TY - 0.03, 0, { shadow: false });
    addLines(root, '#fff7e6');

    // 네트 양쪽 포스트 옆에 작은 리본 포인트 + 모서리 금색 태그
    for (const sx of [-1, 1]) {
      for (const s of [-1, 1]) {
        put(root, new THREE.TorusGeometry(0.055, 0.018, 6, 12), green, sx * 0.915, TY + 0.04, s * 0.05, { ry: Math.PI / 2, rx: s * 0.35 });
      }
    }
    box(root, 0.16, 0.006, 0.1, gold, 0.45, TY + 0.004, 0.32, { ry: 0.25, shadow: false });

    // 지팡이 사탕 줄무늬 다리 + 가로대
    for (const x of [-0.62, 0.62]) {
      for (const z of [-1.12, 1.12]) {
        box(root, 0.075, TY - 0.06, 0.075, candyM, x, (TY - 0.06) / 2, z);
      }
      box(root, 0.05, 0.05, 2.2, candyM, x, 0.28, 0);
    }
    for (const z of [-1.12, 1.12]) box(root, 1.24, 0.05, 0.05, candyM, 0, 0.28, z);

    addNet(root, { postMat: candyM, tapeColor: '#2b7d42', meshColor: 'rgba(255,255,255,0.85)' });
    return {};
  },

  // 06-01 눈 덮인 탁구대 (고급): 겨울 파랑 상판 + 가장자리 눈더미·고드름 + 나무 다리 + 옆면 리스
  xmas_snow(root) {
    const topTex = canvasTex('xmas-snow-top', 512, 1024, (g, w, h) => {
      g.fillStyle = '#5a8ec2'; g.fillRect(0, 0, w, h);
      // 가장자리 서리/눈 얼룩
      const gr = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, h * 0.56);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.75, 'rgba(235,246,255,0.28)');
      gr.addColorStop(1, 'rgba(245,250,255,0.72)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const topM = lam('#ffffff', { map: topTex });
    const edgeM = flat('#4a77a8');
    const snowM = flat('#f2f7ff');
    const iceM = shiny('#cbe9ff', 120, { transparent: true, opacity: 0.85 });
    const woodM = flat('#7c5132');

    const top = put(root, new THREE.BoxGeometry(TABLE_W, 0.05, TABLE_L), [edgeM, edgeM, topM, edgeM, edgeM, edgeM], 0, TY - 0.025, 0);
    top.userData.part = 'top';
    addLines(root, '#ffffff');

    // 가장자리 뭉게 눈더미 + 아래로 매달린 고드름
    for (const sx of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        const z = i * 0.42;
        const puff = put(root, new THREE.IcosahedronGeometry(0.065, 1), snowM, sx * (HALF_W + 0.015), TY - 0.015, z, { shadow: false });
        puff.scale.set(0.65, 0.42, 1.7);
        if (i % 2 !== 0) {
          put(root, new THREE.ConeGeometry(0.018, 0.14 + (Math.abs(i) % 2) * 0.06, 5), iceM, sx * (HALF_W + 0.01), TY - 0.11, z, { rx: Math.PI, shadow: false });
        }
      }
    }
    for (const sz of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.34;
        const puff = put(root, new THREE.IcosahedronGeometry(0.065, 1), snowM, x, TY - 0.015, sz * (HALF_L + 0.015), { shadow: false });
        puff.scale.set(1.5, 0.42, 0.65);
        if (i % 2 === 0) put(root, new THREE.ConeGeometry(0.018, 0.15, 5), iceM, x, TY - 0.11, sz * (HALF_L + 0.01), { rx: Math.PI, shadow: false });
      }
    }

    // 나무 다리 + 눈 덮인 발 + 가로대
    for (const x of [-0.62, 0.62]) {
      for (const z of [-1.12, 1.12]) {
        box(root, 0.075, TY - 0.05, 0.075, woodM, x, (TY - 0.05) / 2, z);
        const foot = put(root, new THREE.IcosahedronGeometry(0.085, 1), snowM, x, 0.03, z, { shadow: false });
        foot.scale.set(1.15, 0.45, 1.15);
      }
      box(root, 0.055, 0.055, 2.2, woodM, x, 0.34, 0);
    }

    // 양 옆면 네트 아래 크리스마스 리스
    const wreathM = flat('#2e7d32');
    const berryM = shiny('#d92626', 80);
    for (const sx of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(sx * (HALF_W + 0.035), TY - 0.16, 0);
      wg.rotation.y = Math.PI / 2;
      root.add(wg);
      put(wg, new THREE.TorusGeometry(0.11, 0.034, 6, 12), wreathM, 0, 0, 0);
      box(wg, 0.09, 0.04, 0.03, berryM, 0, 0.11, 0.02);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(wg, new THREE.IcosahedronGeometry(0.016, 0), berryM, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.03, { shadow: false });
      }
    }

    addNet(root, { postMat: flat('#8fa9c4'), tapeColor: '#eef6ff', meshColor: 'rgba(235,246,255,0.85)' });
    return {
      bounce(p, smash, fx) {
        if (!fx) return;
        fx.hit((emit) => emit({ tex: 'dot', n: smash ? 10 : 4, color: ['#ffffff', '#cbe9ff'], size: 0.018, life: 0.5, speed: 0.8, up: 0.7, g: 3 }), [p[0], TY + 0.02, p[2]], smash ? 2 : 1, 0);
      },
    };
  },

  // 06-02 과자집 탁구대 (전설, docs/dev/xmas-legend.md 6)): 생강쿠키 상판·집 몸체 + 흘러내린 아이싱 + 캔디케인 기둥
  // + 굴뚝 네트 기둥(연기 몽글) + 진저브레드맨 그림자가 지나가는 창문 + 젤리. 조각은 합쳐서 그림(그리기 횟수 줄임)
  xmas_ginger(root) {
    const XL = new URLSearchParams(location.search).get('xl') || 'b'; // 시안 비교용 (고른 뒤 지움)
    const B = XL === 'b';
    const cookie = flat('#bd783c');
    const cookieDark = flat('#9e5f2b');
    const icingM = flat('#ffffff', { vertexColors: true, emissive: '#fff4e6', emissiveIntensity: 0.55 });
    const candyM = lam('#ffffff', { map: candyStripeTex('xmas-ginger-candy') });
    const colM = flat('#ffffff', { vertexColors: true });

    const top = box(root, TABLE_W + 0.06, 0.06, TABLE_L + 0.06, cookie, 0, TY - 0.03, 0);
    top.userData.part = 'top';
    addLines(root, '#fffaf2');

    // 과자집 몸통 (테이블 아래)
    const bodyH = TY - 0.06, BW = (TABLE_W - 0.14) / 2, BL = (TABLE_L - 0.14) / 2;
    box(root, BW * 2, bodyH, BL * 2, cookieDark, 0, bodyH / 2, 0);

    // 4개 모서리 캔디케인 기둥 (한 덩어리)
    const pil = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pil.push(placed(new THREE.CylinderGeometry(0.055, 0.055, bodyH + 0.01, 10), { x: sx * (HALF_W - 0.06), y: bodyH / 2, z: sz * (HALF_L - 0.06) }));
    merged(root, pil, candyM, { keepUv: true });

    // 문 4개 (양옆·앞뒤, 한 덩어리)
    const doorC = '#7a431d', ic = '#fffaf3';
    const col = [], ice = [];
    for (const sx of [-1, 1]) col.push(placed(new THREE.BoxGeometry(0.03, 0.34, 0.24), { x: sx * (BW + 0.005), y: 0.17 }, doorC));
    for (const sz of [-1, 1]) col.push(placed(new THREE.BoxGeometry(0.24, 0.32, 0.03), { y: 0.16, z: sz * (BL + 0.005) }, doorC));
    // 문 위 아이싱 아치 + 창문 아이싱 십자
    for (const sx of [-1, 1]) {
      ice.push(placed(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12, 1, false, 0, Math.PI), { x: sx * (BW + 0.012), y: 0.33, rz: Math.PI / 2, ry: 0, sx: 1 }, ic));
      for (const wz of [-0.62, 0.62]) {
        ice.push(placed(new THREE.BoxGeometry(0.02, 0.25, 0.025), { x: sx * (BW + 0.012), y: 0.38, z: wz }, ic));
        ice.push(placed(new THREE.BoxGeometry(0.02, 0.025, 0.25), { x: sx * (BW + 0.012), y: 0.38, z: wz }, ic));
        ice.push(placed(new THREE.BoxGeometry(0.02, 0.02, 0.27), { x: sx * (BW + 0.012), y: 0.255, z: wz }, ic)); // 창틀 아래 눈
      }
    }
    for (const sz of [-1, 1]) ice.push(placed(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12, 1, false, 0, Math.PI), { y: 0.31, z: sz * (BL + 0.012), rx: Math.PI / 2, ry: Math.PI / 2 }, ic));
    // 상판 가장자리에 흘러내린 아이싱 물결 (둘레 띠 하나)
    ice.push(dripBand(HALF_W + 0.036, HALF_L + 0.036, TY + 0.003, ic));

    // 네트 기둥 = 작은 굴뚝 2개 (쿠키 벽돌 + 아이싱 뚜껑 + 빨간 띠), 상판 옆에 붙음
    const chX = 0.93, chTop = TY + NET_H + 0.045, chBot = TY - 0.06;
    for (const sx of [-1, 1]) {
      col.push(placed(new THREE.BoxGeometry(0.11, chTop - chBot, 0.11), { x: sx * chX, y: (chTop + chBot) / 2 }, '#a8622c'));
      col.push(placed(new THREE.BoxGeometry(0.09, 0.06, 0.07), { x: sx * 0.84, y: TY - 0.03 }, '#a8622c'));
      col.push(placed(new THREE.BoxGeometry(0.118, 0.02, 0.118), { x: sx * chX, y: chTop - 0.06 }, '#d92626'));
      ice.push(placed(new THREE.BoxGeometry(0.14, 0.026, 0.14), { x: sx * chX, y: chTop + 0.004 }, ic));
      for (const [dx, dz] of [[-1, -1], [1, 1], [-1, 1]]) ice.push(placed(new THREE.SphereGeometry(0.012, 6, 4), { x: sx * chX + dx * 0.055, y: chTop - 0.012, z: dz * 0.055, sy: 1.6 }, ic));
    }
    merged(root, col, colM);
    merged(root, ice, icingM, { shadow: false });

    // 창문 4개 = 한 덩어리 (빛나는 그림: 진저브레드맨 그림자가 가끔 지나감 = 그림을 밀기만)
    const winTex = canvasTex('xmas-ginger-win', 512, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#fff1b8'); gr.addColorStop(0.6, '#ffc861'); gr.addColorStop(1, '#ff9f3a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(150,70,20,0.55)'; // 진저브레드맨 실루엣
      const man = (cx, cy, s) => {
        g.beginPath(); g.arc(cx, cy - s * 0.62, s * 0.2, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx, cy - s * 0.1, s * 0.22, s * 0.34, 0, 0, Math.PI * 2); g.fill();
        g.lineCap = 'round'; g.strokeStyle = g.fillStyle; g.lineWidth = s * 0.17;
        g.beginPath(); g.moveTo(cx - s * 0.42, cy - s * 0.42); g.lineTo(cx - s * 0.1, cy - s * 0.25); g.lineTo(cx + s * 0.1, cy - s * 0.25); g.lineTo(cx + s * 0.42, cy - s * 0.1); g.stroke();
        g.beginPath(); g.moveTo(cx - s * 0.3, cy + s * 0.45); g.lineTo(cx - s * 0.1, cy + s * 0.1); g.moveTo(cx + s * 0.1, cy + s * 0.1); g.lineTo(cx + s * 0.3, cy + s * 0.45); g.stroke();
      };
      man(64, 74, 70);
    }, { repeat: true });
    const winM = new THREE.MeshBasicMaterial({ map: winTex, vertexColors: true });
    const wins = [], WOFF = [0, 0.3, 0.55, 0.8];
    let wi = 0;
    for (const sx of [-1, 1]) for (const wz of [-0.62, 0.62]) {
      const g = placed(new THREE.PlaneGeometry(0.22, 0.22), { x: sx * (BW + 0.004), y: 0.38, z: wz, ry: sx * Math.PI / 2 }, '#ffffff');
      const uv = g.attributes.uv; // 창마다 그림의 다른 곳 (u 0.25 폭)
      for (let i = 0; i < uv.count; i++) uv.setX(i, WOFF[wi] + uv.getX(i) * 0.25);
      wins.push(g); wi++;
    }
    const winMesh = merged(root, wins, winM, { shadow: false, keepUv: true });
    const winCol = winMesh.geometry.attributes.color; // 창마다 6꼭짓점 (비인덱스 평면)

    // 아래쪽 젤리 줄 (한 번에 그리기)
    const jellyCols = ['#e03131', '#2ea043', '#3898e8', '#ffd43b', '#ff7eb6'];
    const jIdx = [];
    for (const sx of [-1, 1]) for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) jIdx.push([sx, i]);
    const jelly = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.038, 1), shiny('#ffffff', 90), jIdx.length);
    jIdx.forEach(([sx, i], k) => {
      jelly.setMatrixAt(k, _m4.makeTranslation(sx * (HALF_W - 0.04), 0.04, i * 0.21));
      jelly.setColorAt(k, new THREE.Color(jellyCols[(i + 10) % jellyCols.length]));
    });
    jelly.castShadow = false; jelly.receiveShadow = true;
    root.add(jelly);

    addNet(root, { postMat: null, tapeColor: '#fff8f0', meshColor: 'rgba(255,248,240,0.9)' });

    // 굴뚝 연기 (몽글몽글, 바깥쪽으로 흐름)
    const sm = [];
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) sm.push([sx * chX, chTop + 0.02, 0, i / 5 + sx * 0.07, sx * 0.6, 0.25 * Math.sin(i * 2.1)]);
    const smoke = puffPoints(root, sm, { rise: 0.34, drift: 0.12, size0: 0.06, size1: 0.16, speed: 0.22, color: '#ffffff', alpha: 0.62 });

    const glowM = B ? floorGlow(root, 'xmas-ginger-floor', TABLE_W + 1.3, TABLE_L + 0.9, [
      [-(BW + 0.12), -0.62, 0.34, 0.9], [-(BW + 0.12), 0.62, 0.34, 0.9], [BW + 0.12, -0.62, 0.34, 0.9], [BW + 0.12, 0.62, 0.34, 0.9],
      [-(BW + 0.1), 0, 0.22, 0.45], [BW + 0.1, 0, 0.22, 0.45], [0, -(BL + 0.12), 0.25, 0.5], [0, BL + 0.12, 0.25, 0.5],
    ], '#ffb060') : null;

    const winPos = [[-(BW + 0.02), 0.38, -0.62], [-(BW + 0.02), 0.38, 0.62], [BW + 0.02, 0.38, -0.62], [BW + 0.02, 0.38, 0.62]];
    const lvl = [1, 1, 1, 1]; // 창마다 밝기
    let glow = 0, tt = 0, seq = -1, seqSide = 1, boost = 0;
    const setWin = (k, v) => { for (let j = 0; j < 6; j++) winCol.setXYZ(k * 6 + j, v, v * 0.97, v * 0.92); };
    return {
      tick(t, dt, fx) {
        if (glow > 0) glow = Math.max(0, glow - dt * 1.6);
        if (boost > 0) boost = Math.max(0, boost - dt * 0.8);
        if (!still()) { tt += dt; winTex.offset.x = tt * 0.035; }
        smoke.uT.value = tt; smoke.uBoost.value = boost;
        const base = 0.86 + (still() ? 0 : Math.sin(tt * 2.5) * 0.06) + glow * 0.3;
        // 득점: 창문 불이 꺼졌다가 하나씩 차례로 켜짐 (B)
        if (seq >= 0) {
          seq += dt;
          for (let k = 0; k < 4; k++) {
            const on = 0.3 + k * 0.2, kk = seqSide > 0 ? k : 3 - k;
            if (seq < on) lvl[kk] = 0.22;
            else {
              if (lvl[kk] < 0.5 && fx) fx.hit((emit) => emit({ tex: 'star5', n: 4, color: jellyCols, size: 0.035, life: 0.6, speed: 0.6, up: 0.6, g: 2, spin: 5 }), winPos[kk], 1, 0);
              lvl[kk] = 1 + 0.7 * Math.exp(-(seq - on) * 5);
            }
          }
          if (seq > 1.6) { seq = -1; lvl.fill(1); }
        }
        for (let k = 0; k < 4; k++) setWin(k, lvl[k] * base);
        winCol.needsUpdate = true;
        if (glowM) glowM.opacity = (0.5 + glow * 0.35 + boost * 0.3) * (seq >= 0 ? 0.4 + 0.6 * Math.min(1, lvl.reduce((a, b) => a + b, 0) / 4) : 1);
      },
      bounce(p, smash, fx) {
        glow = smash ? 1 : 0.45;
        if (!fx) return;
        fx.hit((emit) => emit({ tex: 'star5', n: smash ? 10 : 4, color: jellyCols, size: 0.04, life: 0.6, speed: smash ? 1.3 : 0.7, up: 0.9, g: 3, spin: 6 }), [p[0], TY + 0.03, p[2]], smash ? 2 : 1, 0);
        if (B && smash) { // 스매시: 굴뚝에서 사탕 별가루 + 연기 펑
          boost = 1;
          for (const sx of [-1, 1]) fx.hit((emit) => {
            emit({ tex: 'star5', n: 6, color: jellyCols, size: 0.035, life: 0.8, speed: 0.5, up: 1.4, g: 2.6, spin: 6 });
            emit({ tex: 'puff', n: 2, color: '#ffffff', size: 0.07, grow: 2, life: 0.7, speed: 0.15, up: 0.5, g: -0.2, alpha: 0.5 });
          }, [sx * chX, chTop + 0.03, 0], 2, 0);
        }
      },
      score({ z, smash }, fx) {
        if (!B) return;
        seq = 0; seqSide = z > 0 ? 1 : -1; boost = smash ? 1 : 0.5;
        if (smash && fx) for (const sx of [-1, 1]) fx.hit((emit) => emit({ tex: 'puff', n: 3, color: '#ffffff', size: 0.08, grow: 2.2, life: 0.9, speed: 0.15, up: 0.6, g: -0.2, alpha: 0.55 }), [sx * chX, chTop + 0.03, 0], 2, 0);
      },
    };
  },

  // 06-03 썰매 탁구대 (전설): 빨간 곡선 썰매 몸체 + 금색 난간·러너 + 호랑가시나무 리본 장식
  xmas_sled(root) {
    const red = flat('#c8232c');
    const redDark = flat('#9e1920');
    const gold = shiny('#eab836', 120, { emissive: '#5a3e00', emissiveIntensity: 0.22 });
    const green = flat('#2b7d42');

    const top = box(root, TABLE_W, 0.055, TABLE_L, red, 0, TY - 0.0275, 0);
    top.userData.part = 'top';
    addLines(root, '#ffe8a8');

    // 썰매 하단 측면 패널 + 아치형 절개 느낌
    for (const sx of [-1, 1]) {
      const px = sx * (HALF_W - 0.03);
      box(root, 0.06, 0.28, TABLE_L - 0.08, redDark, px, TY - 0.17, 0);
      // 위쪽 금색 난간 (경기 방해 안 되게 상판 바깥쪽 낮게)
      box(root, 0.03, 0.03, TABLE_L + 0.06, gold, sx * (HALF_W + 0.02), TY + 0.015, 0);
      // 앞·뒤 말린 금색 장식 기둥
      for (const sz of [-1, 1]) {
        put(root, new THREE.TorusGeometry(0.085, 0.022, 6, 12), gold, sx * (HALF_W + 0.01), TY - 0.02, sz * (HALF_L + 0.02), { ry: Math.PI / 2 });
        // 썰매 다리 기둥
        box(root, 0.05, TY - 0.14, 0.07, gold, sx * (HALF_W - 0.12), (TY - 0.14) / 2 + 0.05, sz * 0.92);
      }
      // 바닥 금색 썰매 러너(날) + 앞뒤 말림
      box(root, 0.055, 0.055, TABLE_L + 0.34, gold, sx * (HALF_W - 0.12), 0.035, 0);
      for (const sz of [-1, 1]) {
        put(root, new THREE.TorusGeometry(0.11, 0.028, 6, 12, Math.PI), gold, sx * (HALF_W - 0.12), 0.14, sz * (HALF_L + 0.16), { ry: Math.PI / 2, rx: sz > 0 ? 0 : Math.PI });
      }
      // 옆면 초록 리본 띠 + 빨간 리본 포인트
      box(root, 0.072, 0.045, TABLE_L - 0.1, green, px, TY - 0.21, 0, { shadow: false });
      box(root, 0.085, 0.09, 0.14, red, px, TY - 0.21, 0, { shadow: false });
    }

    addNet(root, { postMat: gold, tapeColor: '#f5cc58', meshColor: 'rgba(255,244,210,0.85)' });
    let glint = 0;
    return {
      tick(t, dt) {
        if (glint > 0) glint = Math.max(0, glint - dt * 1.8);
        gold.emissiveIntensity = 0.2 + Math.sin(t * 2.4) * 0.08 + glint * 0.7;
      },
      bounce(p, smash, fx) {
        glint = smash ? 1 : 0.4;
        if (!fx) return;
        fx.hit((emit) => emit({ tex: 'star4', n: smash ? 10 : 4, color: ['#ffd859', '#ffffff', '#ff6b6b'], size: 0.045, life: 0.55, speed: smash ? 1.4 : 0.8, up: 0.95, g: 2.2, add: true, spin: 5 }), [p[0], TY + 0.03, p[2]], smash ? 2 : 1, 0);
      },
    };
  },
};
