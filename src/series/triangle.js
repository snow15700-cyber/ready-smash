// △ 결계 : 삼위일체 3종 코스메틱 세트 (공허 성직자 로브 · 삼위일체 성관 · 차원 삼각 안대)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리 베이크 캔버스, 정적 메시 병합(tailor/once/mergeGeometries),
// 공용 캐시(shared), 움직이는 파츠 최소화, 전체 3종 풀세트 드로우콜 <= 12 / 삼각형 <= 18k.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../util.js';
import { OUTFIT_KIT as K } from '../outfits.js';
import { CLOTH, R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { both, layer, mir, pipe } from '../games/residents/fine/kit.js';
import { glow, once, tilted } from '../games/npc/fine/parts.js';

const { sin, cos, PI, max, min } = Math;
const markShared = shared;
const HR = 0.16;
const H = { to: 'head' };

// 팔레트 (결계 : 삼위일체 — smashLook.js / smashCutTriangle.js 통일 톤)
const OBSIDIAN = '#13101d';
const OBSIDIAN_MID = '#1e1833';
const VOID_LINING = '#4c1d95';
const STOLE_DEEP = '#241442';
const GOLD = '#e6b85c';
const GOLD_HI = '#fae09e';
const VIOLET = '#a855f7';
const VIOLET_BRIGHT = '#d896ff';
const VIOLET_CORE = '#f4d0ff';

/* ── 공용 기하 / 텍스처 도우미 (모두 markShared 처리) ── */

function normalizeForMerge(g, colorHex = null) {
  const geo = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(geo.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color') geo.deleteAttribute(k);
  }
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const n = geo.attributes.position.count;
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (colorHex != null) {
    const col = new THREE.Color(colorHex);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return geo;
}

// 3D 정삼각형 프레임 기하 (XY 평면, 중심 원점, 반지름 R, 변 두께 bar, 깊이 depth)
function makeTriFrameGeo(R, bar, depth, rot = 0) {
  const parts = [];
  const pts = [0, 1, 2].map((i) => {
    const a = rot + PI / 2 + (i * 2 * PI) / 3;
    return [cos(a) * R, sin(a) * R];
  });
  for (let i = 0; i < 3; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 3];
    const len = Math.hypot(x1 - x0, y1 - y0) + bar * 0.45;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const b = new THREE.BoxGeometry(len, bar, depth);
    b.rotateZ(ang);
    b.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
    parts.push(normalizeForMerge(b));
    b.dispose();
  }
  const merged = mergeVertices(mergeGeometries(parts, false), 1e-5);
  for (const p of parts) p.dispose();
  return merged;
}

// 캔버스 정삼각형 그리기 도우미
function drawTri(c, cx, cy, r, rot = -PI / 2, { fill = null, stroke = null, lw = 2 } = {}) {
  c.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = rot + (i * 2 * PI) / 3;
    const x = cx + cos(a) * r, y = cy + sin(a) * r;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
}

// 공용 64x64 보라 △ 룬 파티클 텍스처 (모자 legendFx + 로브 각성 불티 공유)
let _runeParticleTex = null;
function runeParticleTex() {
  if (_runeParticleTex) return _runeParticleTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.38, 'rgba(216,150,255,0.55)');
  gr.addColorStop(1, 'rgba(147,51,234,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  drawTri(g, 32, 34, 20, -PI / 2, { stroke: '#ffffff', lw: 4.5 });
  drawTri(g, 32, 34, 9, PI / 2, { stroke: 'rgba(244,208,255,0.9)', lw: 2.5 });
  _runeParticleTex = markShared(new THREE.CanvasTexture(cv));
  _runeParticleTex.colorSpace = THREE.SRGBColorSpace;
  return _runeParticleTex;
}

// 공용 256x256 삼위일체 마법진 텍스처 (outer / inner)
const _circleTexCache = {};
function trinityCircleTex(kind) {
  if (_circleTexCache[kind]) return _circleTexCache[kind];
  const S = 256, m = S / 2;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(m, m, 6, m, m, m * 0.96);
  if (kind === 'outer') {
    gr.addColorStop(0, 'rgba(168,85,247,0.06)');
    gr.addColorStop(0.68, 'rgba(168,85,247,0.22)');
    gr.addColorStop(0.86, 'rgba(216,150,255,0.48)');
    gr.addColorStop(1, 'rgba(91,33,182,0)');
  } else {
    gr.addColorStop(0, 'rgba(244,208,255,0.55)');
    gr.addColorStop(0.45, 'rgba(168,85,247,0.34)');
    gr.addColorStop(0.88, 'rgba(124,58,237,0.2)');
    gr.addColorStop(1, 'rgba(56,12,110,0)');
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);

  // 외곽 이중 원 + 기하 룬 눈금
  g.strokeStyle = kind === 'outer' ? '#e8a8ff' : '#f4d0ff';
  g.lineWidth = kind === 'outer' ? 4.5 : 3.5;
  g.beginPath(); g.arc(m, m, m * 0.88, 0, PI * 2); g.stroke();
  g.strokeStyle = kind === 'outer' ? 'rgba(230,184,92,0.85)' : 'rgba(192,132,252,0.85)';
  g.lineWidth = 2.2;
  g.beginPath(); g.arc(m, m, m * 0.78, 0, PI * 2); g.stroke();

  const ticks = kind === 'outer' ? 18 : 12;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * PI * 2;
    const r0 = m * 0.78, r1 = m * 0.88;
    g.strokeStyle = i % 3 === 0 ? '#ffffff' : 'rgba(216,150,255,0.75)';
    g.lineWidth = i % 3 === 0 ? 3 : 1.6;
    g.beginPath();
    g.moveTo(m + cos(a) * r0, m + sin(a) * r0);
    g.lineTo(m + cos(a) * r1, m + sin(a) * r1);
    g.stroke();
  }

  // 삼위일체 정삼각형 + 꼭짓점 노드
  const rot = kind === 'outer' ? -PI / 2 : PI / 2;
  drawTri(g, m, m, m * 0.76, rot, { stroke: '#ffffff', lw: 5 });
  drawTri(g, m, m, m * 0.76, rot, { stroke: '#c084fc', lw: 2.2 });
  drawTri(g, m, m, m * 0.44, rot + PI, { stroke: kind === 'outer' ? '#e6b85c' : '#e8a8ff', lw: 3 });

  for (let i = 0; i < 3; i++) {
    const a = rot + (i * 2 * PI) / 3;
    const vx = m + cos(a) * m * 0.76, vy = m + sin(a) * m * 0.76;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(vx, vy, 7, 0, PI * 2); g.fill();
    g.strokeStyle = '#c084fc'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(vx, vy, 12, 0, PI * 2); g.stroke();
  }

  // 중앙 봉인 코어
  if (kind === 'inner') {
    g.fillStyle = 'rgba(255,255,255,0.88)';
    g.beginPath(); g.arc(m, m, 9, 0, PI * 2); g.fill();
  }

  const t = markShared(new THREE.CanvasTexture(cv));
  t.colorSpace = THREE.SRGBColorSpace;
  _circleTexCache[kind] = t;
  return t;
}

// 공용 궤도 삼각 룬 기하 (InstancedMesh용)
let _orbitRuneGeo = null;
function orbitRuneGeo() {
  if (_orbitRuneGeo) return _orbitRuneGeo;
  const frame = makeTriFrameGeo(0.062, 0.011, 0.012, 0);
  const core = new THREE.OctahedronGeometry(0.017, 0);
  const parts = [normalizeForMerge(frame), normalizeForMerge(core)];
  frame.dispose(); core.dispose();
  _orbitRuneGeo = markShared(mergeVertices(mergeGeometries(parts, false), 1e-5));
  for (const p of parts) p.dispose();
  return _orbitRuneGeo;
}

// 공용 마법진 원판 기하
let _outerCircleGeo = null, _innerCircleGeo = null;
function getCircleGeo(kind) {
  if (kind === 'outer') {
    if (!_outerCircleGeo) _outerCircleGeo = markShared(new THREE.CircleGeometry(0.47, 32));
    return _outerCircleGeo;
  }
  if (!_innerCircleGeo) _innerCircleGeo = markShared(new THREE.CircleGeometry(0.32, 28));
  return _innerCircleGeo;
}

// 공용 모자 △ 후광 링 기하 (외곽 얇은 원 + 내접 3D △ 프레임, 수평 XZ 평면)
let _haloGeo = null;
function haloGeo() {
  if (_haloGeo) return _haloGeo;
  const ring = new THREE.TorusGeometry(0.132, 0.0046, 6, 36);
  ring.rotateX(PI / 2);
  const tri = makeTriFrameGeo(0.122, 0.0082, 0.009, 0);
  tri.rotateX(-PI / 2);
  const parts = [normalizeForMerge(ring), normalizeForMerge(tri)];
  ring.dispose(); tri.dispose();
  _haloGeo = markShared(mergeVertices(mergeGeometries(parts, false), 1e-5));
  for (const p of parts) p.dispose();
  return _haloGeo;
}

// 1-드로우콜 보라 △ 룬 파티클 효과 (legendFx.js 패턴 동일)
function violetRuneFx(root, char, part, move = null) {
  const N = 9, MORE = 9, total = N + MORE;
  const P = new Float32Array(total * 3), C = new Float32Array(total * 4);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3), ca = new THREE.BufferAttribute(C, 4);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);
  const cols = [new THREE.Color(VIOLET_BRIGHT), new THREE.Color(VIOLET_CORE)];
  const size = part === 'head' ? 0.056 : 0.062;
  const mat = new THREE.PointsMaterial({
    map: runeParticleTex(),
    size,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.fx = true;
  pts.userData.fxKeep = true;
  pts.name = 'triangleRuneFx';
  pts.onBeforeRender = (_, __, cam) => { pts.material.size = size * cam.projectionMatrix.elements[5]; };
  root.add(pts);

  const [y0, h, R] = part === 'head' ? [0.02, 0.36, 0.23] : [0.1, 0.85, 0.36];
  const cheer = part === 'body' && char?.group ? K.cheerWatch(char) : null;
  let hot = 0;

  const update = (t, dt = 0) => {
    move?.(t, dt);
    if (cheer?.()) hot = 1;
    hot = max(0, hot - dt * 0.95);
    const dim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.12 : 1;
    const all = hot > 0 ? total : N;
    geo.setDrawRange(0, all);
    for (let i = 0; i < all; i++) {
      const extra = i >= N;
      const u = (t * 0.17 * (1 + (i % 4) * 0.14) * (extra ? 2.6 : 1) + i * 0.618) % 1;
      const a = i * 2.399 + t * 0.34;
      const q = R * (0.88 + 0.18 * sin(i * 5.3 + t * 0.8));
      const c = cols[i % 2];
      P[i * 3] = sin(a) * q;
      P[i * 3 + 1] = y0 + u * h;
      P[i * 3 + 2] = cos(a) * q;
      C[i * 4] = c.r; C[i * 4 + 1] = c.g; C[i * 4 + 2] = c.b;
      C[i * 4 + 3] = min(1, sin(u * PI) * 1.35) * (0.72 + 0.28 * sin(t * 4.2 + i * 1.9)) * 0.9 * (extra ? hot : 1) * dim;
    }
    pa.needsUpdate = ca.needsUpdate = true;
  };
  return {
    points: pts,
    update,
    react(k) { if (k === 'perfect' || k === 'score' || k === 'smash') hot = 1; },
  };
}

/* ═══════════════════════════════════════════════════════════════
   1. TRIANGLE_OUTFIT — 공허 성직자 로브 (myth)
   ═══════════════════════════════════════════════════════════════ */

function triangleBody() {
  const T = tailor({ size: 1024, seed: 303 });
  const glowDraws = [];

  // 1) 안쪽 공허 튜닉 (하단 부유 그라데이션 + 세로 주름)
  const inner = layer(T, {
    y0: 0.055, y1: 0.955,
    prof: [[0.055, 0.232], [0.22, 0.206], [0.46, 0.172], [0.68, 0.182], [0.82, 0.184]],
    R: 0.184, color: '#110d1b', cloth: 'twill', w: 320, h: 240, nu: 32, nv: 10, amp: 0.004,
    fold: (a, y) => sin(a * 8) * ss(0.6, 0.06, y) * 0.6,
  });
  inner.zone(0.055, 0.26, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(91,33,182,0)');
    gr.addColorStop(0.65, 'rgba(124,58,237,0.34)');
    gr.addColorStop(1, 'rgba(192,132,252,0.58)');
    c.fillStyle = gr; c.fillRect(x, y, w, h);
  });
  inner.fade(0.86, 0.55, 0.35);

  // 2) 바깥 성직자 플레어 로브 (비캡슐 실루엣: 잘록한 허리 → 넓게 퍼지는 부유 밑단, 앞트임)
  const open = (y) => 0.075 + 0.25 * ss(0.74, 0.065, y);
  const fold = (a, y) => sin(a * 6 + 0.52) * ss(0.76, 0.065, y) * 0.92;
  const prof = [[0.065, 0.305], [0.18, 0.268], [0.36, 0.224], [0.56, 0.194], [0.74, 0.208], [0.82, 0.205]];
  const robe = layer(T, {
    y0: 0.065, y1: 0.955, prof, R: 0.205, open,
    color: OBSIDIAN, cloth: 'twill', w: 660, h: 480, nu: 60, nv: 18, amp: 0.013, fold,
  });
  const ro = robe.o;

  // 로브 깊은 공허 그라데이션 + 하단 보라·금빛 삼각 자수 띠 + 등 삼위일체 문장
  robe.zone(0.065, 0.955, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(10,7,18,0.68)');
    gr.addColorStop(0.55, 'rgba(30,22,56,0.22)');
    gr.addColorStop(0.88, 'rgba(76,29,149,0.42)');
    gr.addColorStop(1, 'rgba(124,58,237,0.52)');
    c.fillStyle = gr; c.fillRect(x, y, w, h);
  });

  // 밑단 금실 + 보라 삼각 기하 자수 띠
  const hemY0 = 0.065, hemY1 = 0.165;
  const paintHem = (c, emissiveOnly) => {
    const x = ro.x, yTop = robe.Y(hemY1), yBot = robe.Y(hemY0), w = ro.w, h = yBot - yTop;
    if (!emissiveOnly) {
      c.fillStyle = '#171029';
      c.fillRect(x, yTop, w, h);
      c.fillStyle = GOLD;
      c.fillRect(x, yTop, w, 3.2);
      c.fillRect(x, yBot - 5.5, w, 4.5);
    }
    const cols = 18, step = w / cols;
    for (let i = 0; i < cols; i++) {
      const cx = x + (i + 0.5) * step, cy = yTop + h * 0.54;
      if (!emissiveOnly) {
        drawTri(c, cx, cy, step * 0.42, -PI / 2, { stroke: GOLD, lw: 2.0 });
        drawTri(c, cx, cy - 2, step * 0.25, PI / 2, { stroke: GOLD_HI, lw: 1.2 });
      }
      drawTri(c, cx, cy + 1, step * 0.2, -PI / 2, {
        fill: emissiveOnly ? '#c084fc' : 'rgba(192,132,252,0.85)',
        stroke: emissiveOnly ? '#f4d0ff' : '#e8a8ff',
        lw: 1.4,
      });
    }
  };
  paintHem(T.g, false);
  glowDraws.push((c) => paintHem(c, true));

  // 등 중앙 삼위일체 결계 자수 문장 (u ≈ 0.5 가 등 중앙 +z; open(y) 기준으로 A(y)..2PI-A(y)의 중앙이 PI = 등!)
  const paintBackCrest = (c, emissiveOnly) => {
    const cx = ro.x + ro.w * 0.5, cy = robe.Y(0.54);
    const R = 56;
    if (!emissiveOnly) {
      c.strokeStyle = GOLD; c.lineWidth = 3.2;
      c.beginPath(); c.arc(cx, cy, R, 0, PI * 2); c.stroke();
      c.strokeStyle = 'rgba(230,184,92,0.55)'; c.lineWidth = 1.6;
      c.beginPath(); c.arc(cx, cy, R * 0.84, 0, PI * 2); c.stroke();
    }
    drawTri(c, cx, cy, R * 0.82, -PI / 2, { stroke: emissiveOnly ? '#e8a8ff' : VIOLET_BRIGHT, lw: emissiveOnly ? 4.2 : 3.2 });
    drawTri(c, cx, cy, R * 0.45, PI / 2, { stroke: emissiveOnly ? '#a855f7' : GOLD_HI, lw: 2.2 });
    for (let i = 0; i < 3; i++) {
      const a = -PI / 2 + (i * 2 * PI) / 3;
      c.fillStyle = emissiveOnly ? '#f4d0ff' : VIOLET_CORE;
      c.beginPath(); c.arc(cx + cos(a) * R * 0.82, cy + sin(a) * R * 0.82, 4.2, 0, PI * 2); c.fill();
    }
    // 등 세로 금실 척추선
    if (!emissiveOnly) {
      c.strokeStyle = 'rgba(230,184,92,0.5)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(cx, robe.Y(0.88)); c.lineTo(cx, cy - R - 8); c.moveTo(cx, cy + R + 8); c.lineTo(cx, robe.Y(0.2)); c.stroke();
    }
  };
  paintBackCrest(T.g, false);
  glowDraws.push((c) => paintBackCrest(c, true));

  // 앞트임 양쪽 금빛 테두리선
  both((s) => {
    const ys = [0.94, 0.78, 0.62, 0.44, 0.26, 0.07];
    robe.line(ys.map((y) => [s * (open(y) * R0 + 0.006), y]), GOLD, 3.2);
    robe.line(ys.map((y) => [s * (open(y) * R0 + 0.017), y]), 'rgba(192,132,252,0.7)', 1.5);
  });

  // 로브 안감 (깊은 보랏빛)
  T.grid(32, 4, (u, v) => {
    const y = 0.068 + v * 0.78;
    const a = open(y) + (2 * PI - 2 * open(y)) * u;
    return turn(a, robe.surf(a, y) - 0.008, y);
  }, {
    w: 90, h: 90, flip: true,
    paint(c, k) {
      const gr = c.createLinearGradient(0, k.y, 0, k.y + k.h);
      gr.addColorStop(0, '#231048');
      gr.addColorStop(1, VOID_LINING);
      c.fillStyle = gr; c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2);
    },
  });

  // 3) 기하학적 성직자 어깨 망토 (숄더 맨틀 — 각진 실루엣)
  const mantleO = T.grid(42, 6, (u, v) => {
    const a = u * 2 * PI - PI;
    const y = 0.73 + v * 0.225;
    const flare = (1 - v) * (0.048 + 0.022 * absCos3(a));
    const r = (v > 0.7 ? 0.175 + (1 - v) * 0.14 : 0.205 + flare);
    const dip = -0.024 * (1 - v) * max(0, cos(a * 3));
    return turn(a, r, y + dip);
  }, {
    w: 420, h: 140, edge: 0.9,
    paint(c, o) {
      CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, OBSIDIAN_MID, T.r);
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, 'rgba(12,8,24,0.55)');
      gr.addColorStop(1, 'rgba(59,29,110,0.45)');
      c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
      // 금빛 가장자리 테두리 + 반복 삼각 자수
      c.fillStyle = GOLD;
      c.fillRect(o.x, o.y + o.h - 7, o.w, 5);
      c.fillStyle = 'rgba(250,224,158,0.6)';
      c.fillRect(o.x, o.y + o.h - 13, o.w, 2);
      const n = 12, st = o.w / n;
      for (let i = 0; i < n; i++) {
        drawTri(c, o.x + (i + 0.5) * st, o.y + o.h - 24, 10, -PI / 2, { stroke: GOLD, lw: 1.8 });
        drawTri(c, o.x + (i + 0.5) * st, o.y + o.h - 23, 5, -PI / 2, { fill: VIOLET_BRIGHT });
      }
    },
  });
  glowDraws.push((c) => {
    const o = mantleO, n = 12, st = o.w / n;
    for (let i = 0; i < n; i++) {
      drawTri(c, o.x + (i + 0.5) * st, o.y + o.h - 23, 5.5, -PI / 2, { fill: '#d896ff' });
    }
  });

  // 4) 양어깨에서 앞으로 길게 드리워지는 성직자 스톨 (삼각 뾰족 끝 + 발광 △ 3연 자수)
  both((s) => {
    const pts = mir([[0.038, 0.94], [0.105, 0.94], [0.118, 0.25], [0.078, 0.175], [0.04, 0.25]], s);
    let stoleBox = null, stolePx = null, stolePy = null;
    robe.panel(pts, {
      color: STOLE_DEEP, cloth: 'twill', th: 0.006, out: 0.009, bev: 0.0025,
      stitch: 0.007, thread: GOLD, shade: 0.55, dens: 360, cut: 0.08,
      draw(c, px, py, o) {
        stoleBox = o; stolePx = px; stolePy = py;
        // 금빛 세로 테두리
        c.strokeStyle = GOLD; c.lineWidth = 2.4;
        c.strokeRect(o.x + 4, o.y + 4, o.w - 8, o.h - 14);
        // 스톨 위 3개의 삼위일체 △ 문양
        const cx = px(s * 0.076);
        for (const yy of [0.72, 0.52, 0.32]) {
          drawTri(c, cx, py(yy), 11, -PI / 2, { stroke: GOLD_HI, lw: 1.8 });
          drawTri(c, cx, py(yy) + 1, 6, -PI / 2, { fill: VIOLET_BRIGHT });
        }
      },
    });
    glowDraws.push((c) => {
      if (!stoleBox) return;
      const cx = stolePx(s * 0.076);
      for (const yy of [0.72, 0.52, 0.32]) {
        drawTri(c, cx, stolePy(yy) + 1, 6.5, -PI / 2, { fill: '#e8a8ff' });
      }
    });
  });

  // 5) 높은 건축적 스탠딩 성직자 깃 (앞 V자로 열어 머리·얼굴·턱 전혀 안 가림)
  const collarO = T.grid(28, 4, (u, v) => {
    const a = 0.52 + (2 * PI - 1.04) * u; // 앞(-z, a=0)을 넓게 열어둠
    const backK = 0.5 - 0.5 * cos(a); // 뒤(+z)로 갈수록 더 높고 우아하게 올라감
    const y = 0.91 + v * (0.07 + 0.055 * backK);
    const r = 0.148 + v * (0.032 + 0.025 * backK);
    return turn(a, r, y);
  }, {
    w: 320, h: 72, edge: 0.8,
    paint(c, o) {
      CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, OBSIDIAN, T.r);
      c.fillStyle = GOLD;
      c.fillRect(o.x, o.y, o.w, 4.5);
      c.fillStyle = 'rgba(168,85,247,0.45)';
      c.fillRect(o.x, o.y + 8, o.w, 3);
      for (let i = 0; i < 9; i++) {
        drawTri(c, o.x + ((i + 0.5) / 9) * o.w, o.y + o.h * 0.5, 8, -PI / 2, { stroke: GOLD, lw: 1.5, fill: 'rgba(192,132,252,0.55)' });
      }
    },
  });
  // 깃 안감
  T.grid(24, 3, (u, v) => {
    const a = 0.52 + (2 * PI - 1.04) * u;
    const backK = 0.5 - 0.5 * cos(a);
    const y = 0.91 + v * (0.07 + 0.055 * backK);
    const r = 0.144 + v * (0.03 + 0.024 * backK);
    return turn(a, r, y);
  }, {
    w: 60, h: 24, flip: true,
    paint(c, o) { c.fillStyle = VOID_LINING; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); },
  });
  glowDraws.push((c) => {
    for (let i = 0; i < 9; i++) {
      drawTri(c, collarO.x + ((i + 0.5) / 9) * collarO.w, collarO.y + collarO.h * 0.5, 6, -PI / 2, { fill: '#d896ff' });
    }
  });

  // 6) 가슴 중앙 삼위일체 금·보라 브로치 + 어깨 연결 사슬
  const claspFrame = makeTriFrameGeo(0.038, 0.0085, 0.011, 0);
  T.solid(claspFrame, GOLD, { p: [0, 0.855, -0.214], r: [0.16, 0, 0], gloss: 0.95 });
  claspFrame.dispose();
  T.solid(new THREE.OctahedronGeometry(0.015, 0), VIOLET_BRIGHT, { p: [0, 0.853, -0.222], s: [0.85, 1.1, 0.55], gloss: 1 });
  both((s) => {
    T.solid(pipe([
      [s * 0.034, 0.865, -0.212],
      [s * 0.068, 0.848, -0.216],
      [s * 0.105, 0.875, -0.195],
    ], 0.0028, 10, 4), GOLD, { gloss: 0.9 });
  });

  // 7) 1024 아틀라스 완료 + 512 발광(emissiveMap) 베이크
  const B = T.done();
  glow(T, B.mesh.body, 0.72, (c) => {
    for (const fn of glowDraws) fn(c);
  });
  return B;
}

function absCos3(a) { return Math.abs(cos(a * 3)); }

export const TRIANGLE_OUTFIT = {
  id: 'myth_triangle',
  name: '공허 성직자 로브',
  grade: 'myth',
  build(char) {
    const group = new THREE.Group();
    const robePivot = new THREE.Group();
    group.add(robePivot);

    // 1) 정적 로브 본체 (1 draw call, once로 지오메트리·텍스처 공용 캐시 + 재질 복제)
    const M = once(triangleBody).mesh;
    M.body.name = 'triangleRobe';
    robePivot.add(M.body);

    // 2) 각성 1단계 (rally >= 10): 어깨·등 주위를 공전하는 보라 △ 룬 3개 (InstancedMesh 1 draw call)
    const runeMat = new THREE.MeshLambertMaterial({
      color: VIOLET_BRIGHT,
      emissive: VIOLET,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const runes = new THREE.InstancedMesh(orbitRuneGeo(), runeMat, 3);
    runes.castShadow = false;
    runes.visible = false;
    runes.frustumCulled = false;
    runes.userData.myFade = true;
    runes.userData.fx = true;
    runes.userData.fxKeep = true;
    runes.name = 'triangleOrbitRunes';
    group.add(runes);

    // 3) 각성 2단계 (rally >= 20): 등 뒤 역회전 이중 3D 삼위일체 마법진 (2 draw calls)
    const circlePivot = new THREE.Group();
    circlePivot.position.set(0, 0.74, 0.30);
    circlePivot.visible = false;
    group.add(circlePivot);

    const outerMat = new THREE.MeshBasicMaterial({
      map: trinityCircleTex('outer'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const outerCircle = new THREE.Mesh(getCircleGeo('outer'), outerMat);
    outerCircle.castShadow = false;
    outerCircle.userData.myFade = true;
    outerCircle.userData.fx = true;
    outerCircle.userData.fxKeep = true;
    outerCircle.name = 'triangleCircleOuter';
    circlePivot.add(outerCircle);

    const innerMat = new THREE.MeshBasicMaterial({
      map: trinityCircleTex('inner'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const innerCircle = new THREE.Mesh(getCircleGeo('inner'), innerMat);
    innerCircle.position.z = 0.045;
    innerCircle.castShadow = false;
    innerCircle.userData.myFade = true;
    innerCircle.userData.fx = true;
    innerCircle.userData.fxKeep = true;
    innerCircle.name = 'triangleCircleInner';
    circlePivot.add(innerCircle);

    // 4) 각성 2단계 (rally >= 20): 공허 불티 파티클 (1 draw call)
    const SPARK_N = 18;
    const sPos = new Float32Array(SPARK_N * 3);
    const sCol = new Float32Array(SPARK_N * 4);
    const sparkGeo = new THREE.BufferGeometry();
    const sPa = new THREE.BufferAttribute(sPos, 3);
    const sCa = new THREE.BufferAttribute(sCol, 4);
    sparkGeo.setAttribute('position', sPa);
    sparkGeo.setAttribute('color', sCa);
    const sparkMat = new THREE.PointsMaterial({
      map: runeParticleTex(),
      size: 0.058,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.visible = false;
    sparks.frustumCulled = false;
    sparks.userData.myFade = true;
    sparks.userData.fx = true;
    sparks.userData.fxKeep = true;
    sparks.name = 'triangleVoidSparks';
    sparks.onBeforeRender = (_, __, cam) => { sparks.material.size = 0.058 * cam.projectionMatrix.elements[5]; };
    group.add(sparks);

    // 상태 변수
    const dummy = new THREE.Object3D();
    const sparkCols = [new THREE.Color(VIOLET_BRIGHT), new THREE.Color(VIOLET_CORE), new THREE.Color(VIOLET)];
    let rally = 0;
    let stage1 = 0; // 0..1 (rally >= 10)
    let stage2 = 0; // 0..1 (rally >= 20)
    let isMe = false;
    let flare = 0;

    const fpFactor = () => (isMe || [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.14 : 1.0);

    const applyOpacityNow = () => {
      const fp = fpFactor();
      runeMat.opacity = stage1 * 0.92 * fp;
      outerMat.opacity = stage2 * (0.86 + flare * 0.14) * fp;
      innerMat.opacity = stage2 * (0.94 + flare * 0.06) * fp;
    };

    const setRally = (n) => {
      rally = max(0, Number(n) || 0);
      // 정적 스냅샷/즉시 호출 대응: 0이면 즉시 목표 반영에 도움
      if (rally >= 10 && stage1 < 0.05) { stage1 = 0.15; runes.visible = true; }
      if (rally >= 20 && stage2 < 0.05) { stage2 = 0.15; circlePivot.visible = true; sparks.visible = true; }
      applyOpacityNow();
    };

    const setFirstPerson = (v) => {
      isMe = !!v;
      applyOpacityNow();
    };

    const react = (kind) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
    };

    const update = (t, dt = 0.016) => {
      const d = min(0.1, max(0, dt));
      flare = max(0, flare - d * 1.35);

      // 부유하는 성직자 로브 기본 유영 모션
      robePivot.position.y = sin(t * 2.15) * 0.014;
      robePivot.rotation.z = sin(t * 1.1) * 0.012;

      // 단계 부드러운 전환
      const t1 = rally >= 10 ? 1 : 0;
      const t2 = rally >= 20 ? 1 : 0;
      const k = d > 0 ? min(1, d * 5.5) : 1;
      stage1 += (t1 - stage1) * k;
      stage2 += (t2 - stage2) * k;
      if (stage1 < 0.004 && t1 === 0) stage1 = 0;
      if (stage2 < 0.004 && t2 === 0) stage2 = 0;

      // 로브 자수 발광 맥동 (랠리 단계에 따라 강해짐)
      M.body.material.emissiveIntensity =
        0.52 + 0.16 * sin(t * 2.6) + stage1 * 0.35 + stage2 * 0.45 + flare * 0.85;

      const fp = fpFactor();

      // 각성 1단계: 3개의 보라 △ 룬 어깨·등 주위 공전
      runes.visible = stage1 > 0.005;
      if (runes.visible) {
        runeMat.opacity = stage1 * 0.92 * fp;
        runeMat.emissiveIntensity = 1.4 + 0.35 * sin(t * 4.2) + flare * 1.4;
        const speed = 1.05 + stage2 * 0.45 + flare * 1.1;
        for (let i = 0; i < 3; i++) {
          const a = t * speed + (i * 2 * PI) / 3;
          const r = 0.33 + 0.02 * sin(t * 2.3 + i);
          dummy.position.set(
            sin(a) * r,
            0.84 + 0.045 * sin(t * 2.8 + i * 2.1) + 0.03 * cos(a),
            0.09 + cos(a) * r * 0.72,
          );
          dummy.rotation.set(0.2 * sin(t * 2 + i), a + PI, t * 0.9 + i);
          const sc = stage1 * (0.88 + 0.12 * sin(t * 3.5 + i) + flare * 0.25);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          runes.setMatrixAt(i, dummy.matrix);
        }
        runes.instanceMatrix.needsUpdate = true;
      }

      // 각성 2단계: 등 뒤 이중 역회전 3D 삼위일체 마법진 + 공허 불티
      circlePivot.visible = stage2 > 0.005;
      sparks.visible = stage2 > 0.005;
      if (circlePivot.visible) {
        const s = 0.25 + 0.75 * stage2 + flare * 0.12;
        circlePivot.position.y = 0.74 + sin(t * 2.15) * 0.018;
        circlePivot.scale.setScalar(s);
        outerCircle.rotation.z = t * (0.65 + flare * 1.4);
        innerCircle.rotation.z = -t * (1.15 + flare * 2.2);
        outerMat.opacity = stage2 * (0.84 + 0.1 * sin(t * 3.4) + flare * 0.16) * fp;
        innerMat.opacity = stage2 * (0.92 + 0.08 * cos(t * 4.1) + flare * 0.08) * fp;

        for (let i = 0; i < SPARK_N; i++) {
          const u = (t * (0.28 + (i % 4) * 0.05) + i * 0.381) % 1;
          const a = i * 2.399 + t * 0.55;
          const rad = 0.24 + 0.26 * (0.5 + 0.5 * sin(i * 4.7 + t));
          sPos[i * 3] = sin(a) * rad;
          sPos[i * 3 + 1] = 0.22 + u * 0.92;
          sPos[i * 3 + 2] = 0.26 + cos(a) * 0.14;
          const c = sparkCols[i % 3];
          sCol[i * 4] = c.r; sCol[i * 4 + 1] = c.g; sCol[i * 4 + 2] = c.b;
          sCol[i * 4 + 3] = min(1, sin(u * PI) * 1.4) * stage2 * (0.85 + flare * 0.3) * fp;
        }
        sPa.needsUpdate = sCa.needsUpdate = true;
      }
    };

    return { group, update, react, setRally, setFirstPerson };
  },
};

/* ═══════════════════════════════════════════════════════════════
   2. TRIANGLE_HAT — 삼위일체 성관 (legend)
   ═══════════════════════════════════════════════════════════════ */

function triangleHead() {
  const T = tailor({ size: 512, seed: 304, dens: 420 });
  const glowDraws = [];
  const R = 0.174;

  // 1) 어두운 의식용 베일 / 후드 (앞면은 눈썹 위 y >= 0.06까지만 — 얼굴 완전 개방)
  tilted(T, [0, 0.01, 0.01], [0.34, 0, 0], () => {
    const hoodO = T.grid(40, 14, (u, v) => {
      const a = u * 2 * PI - PI; // a=0 앞(-z), a=±PI 뒤(+z)
      const backK = 0.5 - 0.5 * cos(a);
      // 위쪽(v=1) 정수리에서 아래쪽(v=0) 가장자리로: 앞은 높고 뒤는 낮게 감쌈
      const thetaMax = PI * (0.43 + 0.24 * backK);
      const th = thetaMax * (1 - v);
      const rr = R + (1 - v) * 0.01 * backK + 0.004 * sin(a * 6) * (1 - v);
      return turn(a, rr * sin(th), rr * cos(th));
    }, {
      ...H, w: 380, h: 196, edge: 1.3,
      paint(c, o) {
        CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, OBSIDIAN, T.r);
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, 'rgba(12,8,24,0.5)');
        gr.addColorStop(0.65, 'rgba(42,20,82,0.28)');
        gr.addColorStop(1, 'rgba(91,33,182,0.45)');
        c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
        // 금빛 가장자리 띠 + 보라 삼각 룬 테두리
        c.fillStyle = GOLD;
        c.fillRect(o.x, o.y + o.h - 8, o.w, 5.5);
        c.fillStyle = 'rgba(250,224,158,0.55)';
        c.fillRect(o.x, o.y + o.h - 15, o.w, 2);
        const n = 12, st = o.w / n;
        for (let i = 0; i < n; i++) {
          drawTri(c, o.x + (i + 0.5) * st, o.y + o.h - 26, 9, -PI / 2, { stroke: GOLD, lw: 1.6 });
          drawTri(c, o.x + (i + 0.5) * st, o.y + o.h - 25, 4.2, -PI / 2, { fill: VIOLET_BRIGHT });
        }
      },
    });
    glowDraws.push((c) => {
      const n = 12, st = hoodO.w / n;
      for (let i = 0; i < n; i++) {
        drawTri(c, hoodO.x + (i + 0.5) * st, hoodO.y + hoodO.h - 25, 4.8, -PI / 2, { fill: '#d896ff' });
      }
    });

    // 베일 안쪽 보랏빛 안감
    T.grid(28, 3, (u, v) => {
      const a = u * 2 * PI - PI;
      const backK = 0.5 - 0.5 * cos(a);
      const thetaMax = PI * (0.43 + 0.24 * backK);
      const th = thetaMax - v * 0.24;
      const rr = R - 0.008 + (1 - v) * 0.008 * backK;
      return turn(a, rr * sin(th), rr * cos(th));
    }, {
      ...H, w: 140, h: 28, flip: true, edge: 1.3,
      paint(c, o) { c.fillStyle = VOID_LINING; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); },
    });

    // 이마 성관 왕관 테두리 + 기하학적 삼각 관(Miter Diadem)
    T.solid(new THREE.TorusGeometry(0.166, 0.0085, 6, 36, PI * 1.15), GOLD, {
      ...H, p: [0, 0.042, -0.012], r: [PI / 2, PI * 1.075, 0], gloss: 0.95,
    });
    // 중앙 뾰족 삼각 관장식 (흑요석 + 금테 + 발광 보라 보석)
    const crest = new THREE.ConeGeometry(0.044, 0.105, 3);
    T.solid(crest, OBSIDIAN_MID, { ...H, p: [0, 0.112, -0.156], r: [0.18, PI, 0], s: [1.0, 1.0, 0.34], gloss: 0.35 });
    crest.dispose();
    const crestRim = makeTriFrameGeo(0.046, 0.0065, 0.009, 0);
    T.solid(crestRim, GOLD, { ...H, p: [0, 0.105, -0.164], r: [0.18, 0, 0], gloss: 0.95 });
    crestRim.dispose();
    T.solid(new THREE.OctahedronGeometry(0.015, 0), VIOLET_CORE, {
      ...H, p: [0, 0.102, -0.172], s: [0.75, 1.15, 0.5], gloss: 1,
    });

    // 양 관자놀이 날개형 성관 핀
    both((s) => {
      const fin = new THREE.ConeGeometry(0.024, 0.088, 3);
      T.solid(fin, GOLD, {
        ...H, p: [s * 0.154, 0.095, -0.068],
        r: [-0.25, -s * 0.55, -s * 0.42], s: [0.42, 1.0, 0.85], gloss: 0.9,
      });
      fin.dispose();
    });
  });

  // 2) 뒤통수 아래로 흘러내리는 뾰족 의식 베일 자락 (머리 뒤 +z, 바깥면 +z 향하게 flip: true)
  T.grid(16, 8, (u, v) => {
    const t = u * 2 - 1; // -1..1 좌우
    const taper = 0.22 + 0.78 * v; // 아래로 갈수록 뾰족하게 모임
    const x = t * 0.135 * taper;
    const y = -0.13 + v * 0.22;
    const z = 0.155 + (1 - v) * 0.048 - t * t * 0.032 * taper;
    return [x, y, z];
  }, {
    ...H, w: 140, h: 140, edge: 1.2, flip: true,
    paint(c, o) {
      CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, OBSIDIAN, T.r);
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, 'rgba(18,12,34,0.3)');
      gr.addColorStop(1, 'rgba(91,33,182,0.52)');
      c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
      c.strokeStyle = GOLD; c.lineWidth = 3;
      c.beginPath(); c.moveTo(o.x + 8, o.y); c.lineTo(o.x + o.w * 0.5, o.y + o.h - 6); c.lineTo(o.x + o.w - 8, o.y); c.stroke();
      drawTri(c, o.x + o.w * 0.5, o.y + o.h * 0.45, 22, PI / 2, { stroke: GOLD_HI, lw: 2, fill: 'rgba(168,85,247,0.38)' });
    },
  });

  const B = T.done();
  glow(T, B.mesh.head, 0.85, (c) => {
    for (const fn of glowDraws) fn(c);
  });
  return B;
}

export const TRIANGLE_HAT = {
  id: 'series_triangle',
  name: '삼위일체 성관',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();

    // 1) 정적 의식용 베일·성관 (1 draw call)
    const M = once(triangleHead).mesh;
    M.head.name = 'triangleCrown';
    group.add(M.head);

    // 2) 머리 위 부유 발광 보라 △ 후광 링 (1 draw call)
    const haloMat = new THREE.MeshLambertMaterial({
      color: VIOLET_CORE,
      emissive: VIOLET,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.92,
    });
    haloMat.userData.baseOp = 0.92;
    const halo = new THREE.Mesh(haloGeo(), haloMat);
    halo.position.set(0, 0.255, 0.012);
    halo.castShadow = false;
    halo.name = 'triangleHalo';
    group.add(halo);

    // 3) 1-드로우콜 보라 △ 룬 legendFx
    let flare = 0;
    const fx = violetRuneFx(group, char, 'head', (t, dt = 0.016) => {
      const d = min(0.1, max(0, dt));
      flare = max(0, flare - d * 1.45);
      halo.position.y = 0.255 + sin(t * 2.4) * 0.012 + flare * 0.025;
      halo.rotation.y = t * 0.78 + flare * 1.8;
      halo.rotation.x = 0.08 * sin(t * 1.5);
      const sc = 1 + 0.03 * sin(t * 3.1) + flare * 0.3;
      halo.scale.setScalar(sc);
      haloMat.emissiveIntensity = 1.45 + 0.35 * sin(t * 3.6) + flare * 2.4;
      M.head.material.emissiveIntensity = 0.8 + 0.2 * sin(t * 2.5) + flare * 1.2;
    });

    const react = (kind, n) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
      fx.react(kind, n);
    };

    return { group, update: fx.update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════
   3. TRIANGLE_ACC — 차원 삼각 안대 (rare, attach: 'head')
   ═══════════════════════════════════════════════════════════════ */

let _accBaseGeo = null, _accEmblemGeo = null;

function buildAccGeos() {
  if (_accBaseGeo && _accEmblemGeo) return { base: _accBaseGeo, emblem: _accEmblemGeo };

  const parts = [];
  // 눈 위치: faces.js 기준 정면 오른쪽 눈(+x = 0.074, y = -0.002, z = -0.144, yaw = -0.48)
  const eyeYaw = -0.48;
  const eyePos = new THREE.Vector3(0.075, -0.002, -0.145);
  const eyeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, eyeYaw, 0.06));
  const eyeMat = new THREE.Matrix4().compose(eyePos, eyeQuat, new THREE.Vector3(1, 1, 1));

  // 흑요석 다각형 안대 본체 (구면 곡률에 맞춰 살짝 휜 방패형)
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, 0.033);
  shieldShape.lineTo(0.034, 0.016);
  shieldShape.lineTo(0.028, -0.022);
  shieldShape.lineTo(0, -0.034);
  shieldShape.lineTo(-0.028, -0.022);
  shieldShape.lineTo(-0.034, 0.016);
  shieldShape.closePath();

  const patchGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.0025,
    bevelSegments: 1,
    curveSegments: 2,
  });
  patchGeo.translate(0, 0, -0.004);
  // 머리 곡률(R=0.16)에 맞게 양옆을 살짝 뒤(+z)로 구부림
  const pp = patchGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
    pp.setZ(i, z + (x * x + y * y) * 2.8);
  }
  patchGeo.computeVertexNormals();
  patchGeo.applyMatrix4(eyeMat);
  parts.push(normalizeForMerge(patchGeo, OBSIDIAN));
  patchGeo.dispose();

  // 안대 외곽 금빛 테두리 링
  const rimGeo = makeTriFrameGeo(0.032, 0.0034, 0.0045, PI);
  rimGeo.translate(0, 0.001, -0.0055);
  rimGeo.applyMatrix4(eyeMat);
  parts.push(normalizeForMerge(rimGeo, GOLD));
  rimGeo.dispose();

  // 머리를 대각선으로 감싸는 얇은 흑요석 끈 (반지름 0.163 구면 밀착)
  const strapAngles = [
    [-0.25, 0.36],  // 왼쪽 위 관자놀이
    [0.04, 0.16],   // 콧등 위
    [0.48, -0.02],  // 안대 중앙(+x, -z)
    [1.15, -0.14],  // 오른쪽 귀 아래
    [2.1, -0.18],   // 뒤통수 오른쪽
    [PI, -0.08],    // 뒤통수 중앙
    [-2.2, 0.12],   // 뒤통수 왼쪽
    [-1.15, 0.28],  // 왼쪽 귀 위
  ];
  const strapPts = strapAngles.map(([az, el]) => {
    const r = HR + 0.0042;
    return new THREE.Vector3(
      sin(az) * cos(el) * r,
      sin(el) * r,
      -cos(az) * cos(el) * r,
    );
  });
  const strapCurve = new THREE.CatmullRomCurve3(strapPts, true);
  const strapGeo = new THREE.TubeGeometry(strapCurve, 32, 0.0036, 5, true);
  parts.push(normalizeForMerge(strapGeo, '#1b162a'));
  strapGeo.dispose();

  _accBaseGeo = markShared(mergeVertices(mergeGeometries(parts, false), 1e-5));
  for (const p of parts) p.dispose();

  // 발광 보라 △ 문양 (안대 정면 중앙)
  const emblem = makeTriFrameGeo(0.019, 0.0034, 0.0042, 0);
  emblem.translate(0, -0.001, -0.0072);
  emblem.applyMatrix4(eyeMat);
  _accEmblemGeo = markShared(emblem);

  return { base: _accBaseGeo, emblem: _accEmblemGeo };
}

export const TRIANGLE_ACC = {
  id: 'series_triangle',
  name: '차원 삼각 안대',
  grade: 'rare',
  attach: 'head',
  build() {
    const group = new THREE.Group();
    const { base, emblem } = buildAccGeos();

    // 1) 흑요석 안대 + 금테 + 대각선 끈 (1 draw call)
    const baseMesh = new THREE.Mesh(base, new THREE.MeshLambertMaterial({ vertexColors: true }));
    baseMesh.castShadow = true;
    baseMesh.name = 'triangleEyepatch';
    group.add(baseMesh);

    // 2) 발광 보라 △ 문양 (1 draw call)
    const emblemMat = new THREE.MeshLambertMaterial({
      color: VIOLET_CORE,
      emissive: VIOLET,
      emissiveIntensity: 1.4,
    });
    const emblemMesh = new THREE.Mesh(emblem, emblemMat);
    emblemMesh.castShadow = false;
    emblemMesh.name = 'triangleEyepatchSigil';
    group.add(emblemMesh);

    const update = (t) => {
      emblemMat.emissiveIntensity = 1.25 + 0.4 * sin(t * 3.1);
    };

    return { group, update };
  },
};
