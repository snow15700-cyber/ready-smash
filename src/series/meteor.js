// ☄️ 별의 심판 시리즈 코스메틱: 성좌의 심판자 갑주(전설) · 종말의 성좌 왕관(전설) · 등 뒤 부유 운석 궤도(전설)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리 베이크 캔버스, 정적 메시 병합(tailor/once/mergeGeometries),
// shared() 공용 캐시, 풀세트 <= 12 draw calls & <= 18k tris.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../util.js';
import { OUTFIT_KIT as K, envCube } from '../outfits.js';
import { R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { both, layer, mir, pipe, strand } from '../games/residents/fine/kit.js';
import { glow, once, tilted } from '../games/npc/fine/parts.js';
import { legendFx } from '../games/npc/fine/legendFx.js';

const { sin, cos, PI, max, min, abs } = Math;
const HR = 0.16;
const H = { to: 'head' };

// ── 팔레트 (☄️ 별의 심판 — 천체 티탄 황금 · 우주 보라 · 운석 화염) ──
const COSMIC_DARK = '#140f26';
const COSMIC_PLATE = '#20173d';
const COSMIC_MID = '#31215e';
const GOLD_DEEP = '#a67626';
const GOLD = '#e8bc58';
const GOLD_HI = '#ffefc2';
const VIOLET = '#a855f7';
const VIOLET_BRIGHT = '#d896ff';
const VIOLET_CORE = '#f6dcff';
const EMBER_HOT = '#ff6b2b';
const EMBER_GOLD = '#ffb347';

// ── 공용 지오메트리 병합·정규화 도우미 ──
function prepGeo(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], crease = 0.65, colorHex = null } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const sc = Array.isArray(s) ? s : [s, s, s];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(sc[0], sc[1], sc[2]),
  );
  g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  }
  g = toCreasedNormals(g, crease);
  if (colorHex != null) {
    const n = g.attributes.position.count;
    const col = new THREE.Color(colorHex);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }
  return g;
}

function mergeShared(list) {
  const merged = mergeVertices(mergeGeometries(list, false), 1e-5);
  for (const g of list) g.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return shared(merged);
}

// ── 캔버스 별자리·성좌 문양 도우미 ──
function drawStar4(c, x, y, rOuter, rInner, fill, stroke = null, lw = 1.2) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 - PI / 2;
    const rr = i % 2 === 0 ? rOuter : rInner;
    const px = x + cos(a) * rr;
    const py = y + sin(a) * rr;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

function drawConstellation(c, pts, edges, { lineColor, starColor, lw = 1.6, starR = 4.2, emissive = false } = {}) {
  c.save();
  c.strokeStyle = lineColor;
  c.lineWidth = emissive ? lw * 1.35 : lw;
  c.lineCap = 'round';
  c.beginPath();
  for (const [a, b] of edges) {
    c.moveTo(pts[a][0], pts[a][1]);
    c.lineTo(pts[b][0], pts[b][1]);
  }
  c.stroke();
  for (let i = 0; i < pts.length; i++) {
    const [x, y, major] = pts[i];
    if (major) {
      drawStar4(c, x, y, starR * (emissive ? 1.55 : 1.4), starR * 0.42, starColor);
    } else {
      c.fillStyle = starColor;
      c.beginPath();
      c.arc(x, y, starR * (emissive ? 0.62 : 0.52), 0, PI * 2);
      c.fill();
    }
  }
  c.restore();
}

// ── 1-드로우콜 화염·보라 불티 파티클 공용 텍스처 (1회 생성 캐시) ──
let _emberTex = null;
function emberTex() {
  if (_emberTex) return _emberTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.28, 'rgba(255,230,210,0.9)');
  rad.addColorStop(0.62, 'rgba(216,150,255,0.35)');
  rad.addColorStop(1, 'rgba(168,85,247,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  drawStar4(g, 32, 32, 22, 5.5, 'rgba(255,255,255,0.95)');
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_emberTex = shared(t));
}

// 1-드로우콜 화염/보라 불티 legendFx (legendFx.js 패턴 동일)
function meteorEmberFx(root, char, move = null) {
  const N = 9;
  const MORE = 9;
  const total = N + MORE;
  const P = new Float32Array(total * 3);
  const C = new Float32Array(total * 4);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3);
  const ca = new THREE.BufferAttribute(C, 4);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);

  const cols = [
    new THREE.Color(VIOLET_BRIGHT),
    new THREE.Color(EMBER_GOLD),
    new THREE.Color(EMBER_HOT),
    new THREE.Color(VIOLET_CORE),
  ];
  const size = 0.058;
  const mat = new THREE.PointsMaterial({
    map: emberTex(),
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
  pts.name = 'meteorEmberFx';
  pts.onBeforeRender = (_, __, cam) => {
    mat.size = size * cam.projectionMatrix.elements[5];
  };
  root.add(pts);

  const cheer = char?.group ? K.cheerWatch(char) : null;
  let hot = 0;

  const update = (t, dt = 0) => {
    move?.(t, dt);
    if (cheer?.()) hot = 1;
    const step = min(0.1, max(0, dt || 0));
    hot = max(0, hot - step * 0.9);
    const dim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.12 : 1;
    const count = hot > 0 ? total : N;
    geo.setDrawRange(0, count);

    for (let i = 0; i < count; i++) {
      const extra = i >= N;
      const u = (t * 0.19 * (1 + (i % 4) * 0.14) * (extra ? 2.8 : 1) + i * 0.618) % 1;
      const a = i * 2.39996 + t * (0.36 + (i % 2 ? 0.14 : -0.1));
      const rad = 0.34 * (0.86 + 0.2 * sin(i * 5.7 + t * 0.9));
      const c = cols[i % cols.length];
      P[i * 3] = sin(a) * rad;
      P[i * 3 + 1] = 0.1 + u * 0.88;
      P[i * 3 + 2] = cos(a) * rad;
      C[i * 4] = c.r;
      C[i * 4 + 1] = c.g;
      C[i * 4 + 2] = c.b;
      C[i * 4 + 3] =
        min(1, sin(u * PI) * 1.35) *
        (0.68 + 0.32 * sin(t * 4.8 + i * 1.9)) *
        0.92 *
        (extra ? hot : 1) *
        dim;
    }
    pa.needsUpdate = ca.needsUpdate = true;
  };

  return {
    points: pts,
    update,
    react(k) {
      if (k === 'perfect' || k === 'score' || k === 'smash') hot = 1;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   1. METEOR_OUTFIT — 성좌의 심판자 갑주 (series_meteor, 전설)
   ═══════════════════════════════════════════════════════════════════════ */

function buildMeteorBody() {
  const T = tailor({ size: 1024, seed: 407 });
  const { r } = T;
  const emissiveOps = [];

  // 1) 안쪽 우주 감청 이너 아머 & 다리 장갑(Greaves)
  const innerProf = [[0.015, 0.188], [0.16, 0.188], [0.42, 0.182], [0.68, 0.184], [0.84, 0.18]];
  const inner = layer(T, {
    y0: 0.015, y1: 0.955, prof: innerProf, R: 0.18, capsule: true,
    color: COSMIC_DARK, cloth: 'plain', w: 300, h: 240, nu: 32, nv: 10,
    amp: 0.0025, fold: (a, y) => sin(a * 8) * ss(0.45, 0.08, y),
  });
  inner.zone(0.015, 0.955, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#0f0b1e');
    gr.addColorStop(0.5, '#1b1438');
    gr.addColorStop(0.82, '#281a52');
    gr.addColorStop(1, '#120d22');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);

    // 장갑 수직 성좌 에너지 라인
    c.strokeStyle = 'rgba(168,85,247,0.34)';
    c.lineWidth = 1.4;
    for (let i = 1; i < 8; i++) {
      const gx = x + (i / 8) * w;
      c.beginPath();
      c.moveTo(gx, y);
      c.lineTo(gx, y + h);
      c.stroke();
    }
    // 하단 황금 정강이 갑주 띠
    const greaveY = y + h * 0.78;
    c.fillStyle = GOLD_DEEP;
    c.fillRect(x, greaveY, w, 6);
    c.fillStyle = GOLD;
    c.fillRect(x, greaveY + 1, w, 3);
    c.fillStyle = '#0e0a1a';
    c.fillRect(x, y + h * 0.9, w, h * 0.1);
  });

  // 2) 바깥 티탄 판금 흉갑 + 분할 요갑(Tassets, 앞트임으로 기동감·갑주 실루엣 강조)
  const open = (y) => (y < 0.56 ? 0.05 + 0.24 * ss(0.56, 0.14, y) : 0.01);
  const armorProf = [
    [0.14, 0.268],
    [0.28, 0.242],
    [0.44, 0.214],
    [0.56, 0.198],
    [0.74, 0.216],
    [0.83, 0.212],
  ];
  const armor = layer(T, {
    y0: 0.14, y1: 0.96, prof: armorProf, R: 0.21, open,
    color: COSMIC_PLATE, cloth: 'plain', w: 620, h: 440, nu: 48, nv: 16,
    amp: 0.0085,
    fold: (a, y) => cos(a * 6) * ss(0.58, 0.14, y) * 0.75,
    grow: (a, y) => (y > 0.62 && y < 0.86 ? max(0, cos(a)) * 0.014 * sin(((y - 0.62) / 0.24) * PI) : 0),
  });
  const ao = armor.o;

  // 1024 갑주 아틀라스 베이킹: 금속 판금 광택·황금 세공·별자리 선각(emissive)
  armor.zone(0.14, 0.96, (c, x, y, w, h) => {
    // 우주 보라 금속 그라데이션
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#130e26');
    gr.addColorStop(0.26, '#2b1e54');
    gr.addColorStop(0.52, '#1a1334');
    gr.addColorStop(0.76, '#2c1d58');
    gr.addColorStop(1, '#150f29');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);

    // 금속 사선 스페큘러 광택 밴드
    for (const [u, bw, a] of [[0.14, 24, 0.18], [0.5, 40, 0.22], [0.86, 24, 0.18]]) {
      const sg = c.createLinearGradient(x + w * u - bw, 0, x + w * u + bw, 0);
      sg.addColorStop(0, 'rgba(216,180,255,0)');
      sg.addColorStop(0.5, `rgba(216,180,255,${a})`);
      sg.addColorStop(1, 'rgba(216,180,255,0)');
      c.fillStyle = sg;
      c.fillRect(x + w * u - bw, y, bw * 2, h);
    }

    // 흉갑/복부 수평 판금 이음선 + 황금 리벳
    for (const frac of [0.24, 0.44, 0.64, 0.82]) {
      const py = y + h * frac;
      c.fillStyle = 'rgba(8,5,18,0.65)';
      c.fillRect(x, py - 2, w, 4);
      c.fillStyle = 'rgba(232,188,88,0.75)';
      c.fillRect(x, py + 1.5, w, 1.8);
    }

    // 하단 요갑(Tassets) 분할 판금 세로 라인 & 황금 가장자리
    const tasY = y + h * 0.52;
    const panels = 8;
    for (let i = 0; i < panels; i++) {
      const px0 = x + (i / panels) * w;
      const pw = w / panels;
      c.strokeStyle = 'rgba(10,6,22,0.78)';
      c.lineWidth = 3.5;
      c.strokeRect(px0 + 2, tasY + 3, pw - 4, h * 0.46 - 8);
      c.strokeStyle = GOLD;
      c.lineWidth = 2.0;
      c.strokeRect(px0 + 5, tasY + 6, pw - 10, h * 0.46 - 14);

      // 각 요갑 판 위 작은 성좌 별자리 문양
      const cx = px0 + pw * 0.5;
      const pts = [
        [cx, tasY + h * 0.11, true],
        [cx - pw * 0.22, tasY + h * 0.22, false],
        [cx + pw * 0.2, tasY + h * 0.26, false],
        [cx, tasY + h * 0.36, true],
      ];
      const edges = [[0, 1], [1, 2], [2, 3], [0, 2]];
      drawConstellation(c, pts, edges, { lineColor: 'rgba(232,188,88,0.75)', starColor: GOLD_HI, lw: 1.4, starR: 3.6 });
      emissiveOps.push((ec) => {
        drawConstellation(ec, pts, edges, {
          lineColor: 'rgba(192,132,252,0.85)',
          starColor: VIOLET_CORE,
          lw: 1.6,
          starR: 3.8,
          emissive: true,
        });
      });
    }

    // 밑단 두꺼운 황금 베벨 테두리
    c.fillStyle = GOLD_DEEP;
    c.fillRect(x, y + h - 10, w, 10);
    c.fillStyle = GOLD;
    c.fillRect(x, y + h - 8, w, 5);
    c.fillStyle = GOLD_HI;
    c.fillRect(x, y + h - 8, w, 1.8);

    // 등 중앙 대형 성좌 천구의(Astrolabe) 각인 (u = 0.5 가 등 +z)
    const bx = x + w * 0.5;
    const by = y + h * 0.34;
    const bR = 54;
    c.strokeStyle = GOLD;
    c.lineWidth = 3.0;
    c.beginPath();
    c.arc(bx, by, bR, 0, PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(232,188,88,0.6)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(bx, by, bR * 0.72, 0, PI * 2);
    c.stroke();

    const backPts = [
      [bx, by - bR * 0.85, true],
      [bx + bR * 0.65, by - bR * 0.32, false],
      [bx + bR * 0.52, by + bR * 0.56, true],
      [bx - bR * 0.48, by + bR * 0.62, false],
      [bx - bR * 0.7, by - bR * 0.2, true],
      [bx, by, true],
    ];
    const backEdges = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5], [2, 5], [4, 5]];
    drawConstellation(c, backPts, backEdges, { lineColor: GOLD_HI, starColor: '#ffffff', lw: 1.8, starR: 4.6 });
    emissiveOps.push((ec) => {
      ec.strokeStyle = 'rgba(168,85,247,0.7)';
      ec.lineWidth = 2.6;
      ec.beginPath();
      ec.arc(bx, by, bR * 0.72, 0, PI * 2);
      ec.stroke();
      drawConstellation(ec, backPts, backEdges, {
        lineColor: '#d896ff',
        starColor: '#ffffff',
        lw: 2.2,
        starR: 5.0,
        emissive: true,
      });
    });

    // 앞 흉갑 좌·우 성좌 선각 (u ≈ 0.08 및 u ≈ 0.92 가 앞 -z 양측)
    for (const uSide of [0.11, 0.89]) {
      const fx = x + w * uSide;
      const fy = y + h * 0.26;
      const sgn = uSide < 0.5 ? 1 : -1;
      const fPts = [
        [fx, fy - 24, true],
        [fx + sgn * 24, fy - 4, false],
        [fx + sgn * 10, fy + 26, true],
        [fx - sgn * 18, fy + 40, false],
      ];
      const fEdges = [[0, 1], [1, 2], [2, 3]];
      drawConstellation(c, fPts, fEdges, { lineColor: GOLD, starColor: GOLD_HI, lw: 1.7, starR: 4.0 });
      emissiveOps.push((ec) => {
        drawConstellation(ec, fPts, fEdges, {
          lineColor: '#d896ff',
          starColor: VIOLET_CORE,
          lw: 2.0,
          starR: 4.2,
          emissive: true,
        });
      });
    }

    // 은은한 성운 미세 별점
    for (let i = 0; i < 110; i++) {
      c.fillStyle = i % 3 === 0 ? 'rgba(255,239,194,0.68)' : 'rgba(216,150,255,0.45)';
      c.beginPath();
      c.arc(x + r() * w, y + r() * h, 0.6 + r() * 1.2, 0, PI * 2);
      c.fill();
    }
  });

  // 앞트임 양측 황금 테두리 선
  both((s) => {
    const ys = [0.58, 0.44, 0.3, 0.145];
    armor.line(ys.map((y) => [s * (open(y) * R0 + 0.005), y]), GOLD, 3.6);
    armor.line(ys.map((y) => [s * (open(y) * R0 + 0.015), y]), 'rgba(216,150,255,0.75)', 1.5);
  });

  // 갑주 요갑 안감 (어두운 보라)
  T.grid(24, 3, (u, v) => {
    const y = 0.145 + v * 0.42;
    const a = open(y) + (2 * PI - 2 * open(y)) * u;
    return turn(a, armor.surf(a, y) - 0.008, y);
  }, {
    w: 80, h: 64, flip: true,
    paint(c, k) {
      c.fillStyle = '#190f33';
      c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2);
    },
  });

  // 3) 허리 황금 티탄 벨트 (입체 요대 + 중앙 마름모 황금 버클)
  T.grid(32, 4, (u, v) => {
    const a = u * 2 * PI - PI;
    const p = [[-1, 0], [-0.7, 0.012], [0, 0.016], [0.7, 0.012], [1, 0]][Math.round(v * 4)];
    const y = 0.555 + p[0] * 0.028 - 0.014 * cos(a);
    const rr = max(armor.surf(a, 0.555), inner.surf(a, 0.555)) + 0.004 + p[1];
    return turn(a, rr, y);
  }, {
    w: 300, h: 40,
    paint(c, o) {
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, GOLD_HI);
      gr.addColorStop(0.35, GOLD);
      gr.addColorStop(0.7, GOLD_DEEP);
      gr.addColorStop(1, '#4a3110');
      c.fillStyle = gr;
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      c.fillStyle = COSMIC_MID;
      c.fillRect(o.x, o.y + o.h * 0.32, o.w, o.h * 0.36);
      for (let i = 0; i < 12; i++) {
        const sx = o.x + ((i + 0.5) / 12) * o.w;
        drawStar4(c, sx, o.y + o.h * 0.5, 5.5, 2.0, GOLD_HI);
      }
    },
  });
  armor.ring(0.515, 0.595, 0.5);

  // 4) 높은 티탄 목보호대(Gorget) — 뒷목~옆목 감싸고 앞(-z)은 개방해 얼굴 방해 X
  const gOpen = 0.62;
  const gorgetO = T.grid(26, 4, (u, v) => {
    const a = gOpen + (2 * PI - 2 * gOpen) * u;
    const backK = 0.5 - 0.5 * cos(a);
    const flare = v * (0.036 + 0.042 * backK);
    const hG = 0.068 + 0.072 * backK;
    return turn(a, 0.15 + flare, 0.912 + v * hG);
  }, {
    w: 280, h: 72, edge: 0.9,
    paint(c, o) {
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, GOLD_HI);
      gr.addColorStop(0.16, GOLD);
      gr.addColorStop(0.24, COSMIC_MID);
      gr.addColorStop(1, COSMIC_DARK);
      c.fillStyle = gr;
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      for (let i = 0; i < 7; i++) {
        const sx = o.x + ((i + 0.5) / 7) * o.w;
        drawStar4(c, sx, o.y + o.h * 0.56, 7.5, 2.6, GOLD_HI);
      }
    },
  });
  emissiveOps.push((ec) => {
    for (let i = 0; i < 7; i++) {
      const sx = gorgetO.x + ((i + 0.5) / 7) * gorgetO.w;
      drawStar4(ec, sx, gorgetO.y + gorgetO.h * 0.56, 6.5, 2.4, VIOLET_BRIGHT);
    }
  });
  T.grid(20, 2, (u, v) => {
    const a = gOpen + (2 * PI - 2 * gOpen) * u;
    const backK = 0.5 - 0.5 * cos(a);
    const flare = v * (0.036 + 0.042 * backK);
    const hG = 0.068 + 0.072 * backK;
    return turn(a, 0.143 + flare, 0.912 + v * hG);
  }, {
    w: 60, h: 24, flip: true,
    paint(c, o) {
      c.fillStyle = '#241448';
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    },
  });

  // 5) 다층 티탄 견갑(Layered Pauldrons) — 양어깨 3중 겹판금 + 황금 깃날개 스파이크
  const pDome = new THREE.SphereGeometry(0.072, 10, 6, 0, PI * 2, 0, PI * 0.52);
  const pRim = new THREE.TorusGeometry(0.068, 0.007, 5, 14);
  const pFin = new THREE.ConeGeometry(0.018, 0.095, 4);
  both((s) => {
    // 하단 우주 보라 판금 견갑
    T.solid(pDome, COSMIC_MID, {
      p: [s * 0.188, 0.825, 0.004], r: [0.04, 0, -s * 0.95], s: [1.18, 0.62, 1.08], gloss: 0.7, edge: 0.5,
    });
    // 중단 황금 테두리 판금 견갑
    T.solid(pDome, COSMIC_PLATE, {
      p: [s * 0.182, 0.868, 0.004], r: [0.04, 0, -s * 0.68], s: [1.12, 0.62, 1.04], gloss: 0.8, edge: 0.45,
    });
    T.solid(pRim, GOLD, {
      p: [s * 0.194, 0.858, 0.004], r: [PI / 2 + 0.04, -s * 0.68, 0], s: [1.05, 1.0, 0.95], gloss: 1.0,
    });
    // 상단 황금 크레스트 판금 + 솟구치는 성좌 스파이크
    T.solid(pDome, GOLD, {
      p: [s * 0.168, 0.902, 0.002], r: [0.03, 0, -s * 0.44], s: [0.96, 0.52, 0.94], gloss: 1.0, edge: 0.4,
    });
    T.solid(pFin, GOLD_HI, {
      p: [s * 0.212, 0.935, 0.008], r: [0.08, 0, -s * 0.58], s: [0.75, 1.0, 0.42], gloss: 1.0, edge: 0.25,
    });
    // 어깨 장식 작은 보라 보석
    T.solid(new THREE.OctahedronGeometry(0.015, 0), VIOLET_BRIGHT, {
      p: [s * 0.198, 0.885, -0.056], s: [0.85, 1.15, 0.6], gloss: 1.0,
    });
  });
  pDome.dispose();
  pRim.dispose();
  pFin.dispose();

  // 6) 가슴 중앙 성좌 코어 황금 베젤(Bezel) + 황금 흉갑 장식선 + 허리 버클 보석
  T.solid(new THREE.TorusGeometry(0.046, 0.0085, 6, 8), GOLD, {
    p: [0, 0.785, -0.214], r: [0.08, 0, PI / 8], s: [1.0, 1.12, 0.85], gloss: 1.0, edge: 0.3,
  });
  // 베젤 사방 황금 갈퀴 프롱 4개
  const prong = new THREE.ConeGeometry(0.011, 0.036, 4);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    T.solid(prong, GOLD_HI, {
      p: [cos(a) * 0.052, 0.785 + sin(a) * 0.056, -0.216],
      r: [0.08, 0, a - PI / 2],
      s: [0.85, 1.0, 0.5],
      gloss: 1.0,
      edge: 0.2,
    });
  }
  prong.dispose();

  // 흉갑에서 견갑으로 이어지는 황금 세공 리브
  both((s) => {
    T.solid(
      pipe(
        [
          [s * 0.045, 0.815, -0.212],
          [s * 0.105, 0.845, -0.188],
          [s * 0.165, 0.885, -0.105],
        ],
        0.0052,
        10,
        5,
      ),
      GOLD,
      { gloss: 1.0 },
    );
  });

  // 허리 중앙 황금 버클 판 & 보라 보석
  T.solid(new THREE.OctahedronGeometry(0.024, 0), GOLD, {
    p: [0, 0.542, -0.218], s: [1.15, 1.35, 0.42], gloss: 1.0, edge: 0.25,
  });
  T.solid(new THREE.OctahedronGeometry(0.013, 0), VIOLET_CORE, {
    p: [0, 0.542, -0.228], s: [0.85, 1.15, 0.4], gloss: 1.0,
  });

  const B = T.done();
  glow(T, B.mesh.body, 0.58, (ec) => {
    for (const fn of emissiveOps) fn(ec);
    // 갑주 밑단 미세 보라 발광 라인
    ec.fillStyle = 'rgba(168,85,247,0.35)';
    ec.fillRect(ao.x, ao.y + ao.h - 14, ao.w, 3.5);
  });
  return B;
}

// 가슴 맥동 성좌 코어 보석 지오메트리 (1 draw call, 공용 캐시)
let _starCoreGeo = null;
function getStarCoreGeo() {
  if (_starCoreGeo) return _starCoreGeo;
  const parts = [];
  // 중앙 다면 보라 크리스탈
  const oct = new THREE.OctahedronGeometry(0.032, 0);
  parts.push(prepGeo(oct, { s: [0.92, 1.18, 0.62], crease: 0.1 }));
  oct.dispose();

  // 4방향 뾰족한 별빛 십자 코어
  const ray = new THREE.ConeGeometry(0.009, 0.056, 4);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    parts.push(
      prepGeo(ray, {
        p: [cos(a) * 0.022, sin(a) * 0.022, -0.008],
        r: [0, 0, a - PI / 2],
        s: [0.9, 1.0, 0.45],
        crease: 0.1,
      }),
    );
  }
  ray.dispose();
  return (_starCoreGeo = mergeShared(parts));
}

export const METEOR_OUTFIT = {
  id: 'series_meteor',
  name: '성좌의 심판자 갑주',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'meteorOutfitRoot';

    // 1) 정적 티탄 갑주 본체 (1 draw call, once 공용 캐시)
    const M = once(buildMeteorBody).mesh;
    M.body.name = 'meteorTitanArmor';
    group.add(M.body);

    // 2) 가슴 맥동 보라 성좌 코어 보석 (1 draw call)
    const coreMat = new THREE.MeshPhongMaterial({
      color: VIOLET_CORE,
      emissive: VIOLET,
      emissiveIntensity: 1.15,
      specular: '#ffffff',
      shininess: 140,
      envMap: envCube('steel'),
      reflectivity: 0.8,
    });
    const starCore = new THREE.Mesh(getStarCoreGeo(), coreMat);
    starCore.position.set(0, 0.785, -0.222);
    starCore.rotation.x = 0.08;
    starCore.castShadow = false;
    starCore.name = 'meteorStarCore';
    group.add(starCore);

    // 3) 1-드로우콜 화염·보라 불티 legendFx
    let flare = 0;
    const fx = meteorEmberFx(group, char, (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0));
      flare = max(0, flare - step * 1.35);
      const pulse = 0.5 + 0.5 * sin(t * 3.1);
      coreMat.emissiveIntensity = 1.05 + pulse * 0.48 + flare * 2.1;
      const sc = 1 + pulse * 0.06 + flare * 0.28;
      starCore.scale.setScalar(sc);
      starCore.rotation.z = sin(t * 1.4) * 0.1 + flare * 0.45;
      M.body.material.emissiveIntensity = 0.52 + pulse * 0.22 + flare * 0.85;
    });

    const react = (kind, n) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
      fx.react(kind, n);
    };

    return { group, update: fx.update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. METEOR_HAT — 종말의 성좌 왕관 (series_meteor, 전설)
   ═══════════════════════════════════════════════════════════════════════ */

function buildMeteorCrownBase() {
  const T = tailor({ size: 512, seed: 408, dens: 420 });
  const bandR = 0.146;
  const browStars = [];

  // 앞면(-z) 눈썹 위(y >= 0.082)에 깔끔하게 안착 — 얼굴 완전 개방
  tilted(T, [0, 0.088, 0.008], [0.22, 0, 0], () => {
    // 황금 + 우주 보라 에나멜 서클릿 밴드 (512 베이크)
    T.grid(36, 4, (u, v) => {
      const a = u * 2 * PI - PI;
      // 정면(-z, a=0)이 뾰족하게 솟은 왕관 실루엣
      const frontPeak = 0.022 * max(0, cos(a)) ** 2;
      const ridge = 0.005 * abs(cos(a * 4)) * v;
      const rr = bandR - v * 0.005 + 0.003 * sin(v * PI);
      return turn(a, rr, v * (0.036 + frontPeak) + ridge);
    }, {
      ...H, w: 360, h: 72, edge: 0.9,
      paint(c, o) {
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, GOLD_HI);
        gr.addColorStop(0.24, GOLD);
        gr.addColorStop(0.32, COSMIC_MID);
        gr.addColorStop(0.68, COSMIC_DARK);
        gr.addColorStop(0.76, GOLD);
        gr.addColorStop(1, GOLD_DEEP);
        c.fillStyle = gr;
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);

        // 상·하 황금 테두리
        c.fillStyle = GOLD_HI;
        c.fillRect(o.x, o.y + 2, o.w, 3);
        c.fillRect(o.x, o.y + o.h - 6, o.w, 3);

        // 밴드 둘레 성좌 선각 & 별점
        c.strokeStyle = 'rgba(232,188,88,0.75)';
        c.lineWidth = 1.4;
        c.beginPath();
        for (let i = 0; i <= 12; i++) {
          const sx = o.x + (i / 12) * o.w;
          const sy = o.y + o.h * (i % 2 === 0 ? 0.42 : 0.58);
          if (i === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
          if (i < 12) browStars.push([sx, sy]);
        }
        c.stroke();
        for (const [sx, sy] of browStars) {
          drawStar4(c, sx, sy, 4.8, 1.8, GOLD_HI);
        }
      },
    });

    // 밴드 안쪽 면
    T.grid(24, 1, (u, v) => turn(u * 2 * PI - PI, bandR - 0.007, v * 0.032), {
      ...H, w: 64, h: 18, flip: true,
      paint(c, o) {
        c.fillStyle = COSMIC_DARK;
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      },
    });

    // 상·하 입체 황금 테두리 림
    T.solid(new THREE.TorusGeometry(bandR + 0.002, 0.0046, 5, 32), GOLD, {
      ...H, p: [0, 0.003, 0], r: [PI / 2, 0, 0], gloss: 1.0,
    });
    T.solid(new THREE.TorusGeometry(bandR - 0.003, 0.0036, 5, 32), GOLD_HI, {
      ...H, p: [0, 0.035, 0], r: [PI / 2, 0, 0], gloss: 1.0,
    });

    // 뒤로 유려하게 젖혀진 황금 쌍뿔 (Swept Golden Horns) + 보조 관뿔
    both((s) => {
      // 메인 황금 뿔 (관자놀이에서 바깥·위·뒤로 우아하게 뻗음)
      const mainHorn = strand(
        [
          [s * 0.128, 0.032, -0.068],
          [s * 0.185, 0.088, -0.032],
          [s * 0.212, 0.158, 0.035],
          [s * 0.172, 0.215, 0.095],
        ],
        (u) => 0.017 * (1 - u * 0.86) + 0.002,
        { n: 12, m: 7, flat: 0.85 },
      );
      T.solid(mainHorn, GOLD, { ...H, gloss: 1.0, edge: 0.55 });
      mainHorn.dispose();

      // 보조 안쪽 황금 뿔 (왕관의 위엄 있는 이중 실루엣)
      const subHorn = strand(
        [
          [s * 0.084, 0.042, -0.118],
          [s * 0.114, 0.095, -0.092],
          [s * 0.105, 0.142, -0.042],
        ],
        (u) => 0.011 * (1 - u * 0.85) + 0.0018,
        { n: 8, m: 6, flat: 0.8 },
      );
      T.solid(subHorn, GOLD_HI, { ...H, gloss: 1.0, edge: 0.5 });
      subHorn.dispose();

      // 뿔 뿌리 황금 링 칼라
      T.solid(new THREE.TorusGeometry(0.018, 0.0042, 5, 10), GOLD_DEEP, {
        ...H, p: [s * 0.138, 0.044, -0.062], r: [0.6, s * 0.5, 0.5], gloss: 1.0,
      });
    });

    // 이마 중앙 뾰족 황금 첨탑 + 보라 성좌 보석 베젤 (-z 정면)
    const spire = new THREE.ConeGeometry(0.022, 0.092, 4);
    T.solid(spire, GOLD, {
      ...H, p: [0, 0.082, -bandR - 0.002], r: [-0.14, PI / 4, 0], s: [0.88, 1.0, 0.45], gloss: 1.0, edge: 0.25,
    });
    spire.dispose();

    // 이마 보석 황금 마름모 프레임
    T.solid(new THREE.TorusGeometry(0.022, 0.0042, 5, 4), GOLD_HI, {
      ...H, p: [0, 0.046, -bandR - 0.008], r: [-0.1, 0, 0], s: [0.9, 1.25, 0.7], gloss: 1.0,
    });
  });

  const B = T.done();
  glow(T, B.mesh.head, 0.65, (ec) => {
    for (const [sx, sy] of browStars) {
      drawStar4(ec, sx, sy, 5.2, 2.0, VIOLET_BRIGHT);
    }
  });
  return B;
}

// 이마 발광 보라 별 보석 + 왕관 위 부유 회전 성좌 링 지오메트리 (1 draw call)
let _crownHaloGeo = null;
function getCrownHaloGeo() {
  if (_crownHaloGeo) return _crownHaloGeo;
  const parts = [];

  // 외곽 얇은 성좌 링 (XZ 수평 평면)
  const outerRing = new THREE.TorusGeometry(0.144, 0.0038, 6, 36);
  parts.push(prepGeo(outerRing, { r: [PI / 2, 0, 0], crease: 0.4, colorHex: GOLD_HI }));
  outerRing.dispose();

  // 안쪽 얇은 보라 궤도 링
  const innerRing = new THREE.TorusGeometry(0.114, 0.0024, 5, 32);
  parts.push(prepGeo(innerRing, { r: [PI / 2, 0, 0], crease: 0.4, colorHex: VIOLET_BRIGHT }));
  innerRing.dispose();

  // 링 둘레 6개의 작은 다이아 별 노드 + 성좌 연결선 막대
  const node = new THREE.OctahedronGeometry(0.0105, 0);
  const starPts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    const rad = i % 2 === 0 ? 0.144 : 0.114;
    const x = cos(a) * rad;
    const z = sin(a) * rad;
    starPts.push([x, z]);
    parts.push(
      prepGeo(node, {
        p: [x, 0, z],
        s: i % 2 === 0 ? [1.0, 1.45, 1.0] : [0.75, 1.15, 0.75],
        crease: 0.1,
        colorHex: i % 2 === 0 ? VIOLET_CORE : GOLD_HI,
      }),
    );
  }
  node.dispose();

  // 성좌 노드들을 잇는 가느다란 기하 선분 6개
  for (let i = 0; i < 6; i++) {
    const [x0, z0] = starPts[i];
    const [x1, z1] = starPts[(i + 1) % 6];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(z1 - z0, x1 - x0);
    const bar = new THREE.BoxGeometry(len, 0.0028, 0.0028);
    parts.push(
      prepGeo(bar, {
        p: [(x0 + x1) * 0.5, 0, (z0 + z1) * 0.5],
        r: [0, -ang, 0],
        crease: 0.2,
        colorHex: VIOLET_BRIGHT,
      }),
    );
    bar.dispose();
  }

  return (_crownHaloGeo = mergeShared(parts));
}

// 이마 발광 보라 별 보석 지오메트리 (1 draw call, 공용 캐시)
let _browGemGeo = null;
function getBrowGemGeo() {
  if (_browGemGeo) return _browGemGeo;
  const parts = [];
  const gem = new THREE.OctahedronGeometry(0.017, 0);
  parts.push(prepGeo(gem, { s: [0.85, 1.32, 0.52], crease: 0.1 }));
  gem.dispose();
  return (_browGemGeo = mergeShared(parts));
}

export const METEOR_HAT = {
  id: 'series_meteor',
  name: '종말의 성좌 왕관',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'meteorCrownRoot';

    // 1) 정적 황금 쌍뿔 왕관 본체 (1 draw call, 512 베이크)
    const M = once(buildMeteorCrownBase).mesh;
    M.head.name = 'meteorCrownBase';
    group.add(M.head);

    // 2) 이마 발광 보라 별 보석 (1 draw call)
    const gemMat = new THREE.MeshPhongMaterial({
      color: VIOLET_CORE,
      emissive: VIOLET,
      emissiveIntensity: 1.35,
      specular: '#ffffff',
      shininess: 140,
      envMap: envCube('steel'),
    });
    const browGem = new THREE.Mesh(getBrowGemGeo(), gemMat);
    // tilted([0, 0.088, 0.008], [0.22, 0, 0]) 기준 이마 정면 위치
    browGem.position.set(0, 0.165, -0.132);
    browGem.rotation.x = 0.16;
    browGem.castShadow = false;
    browGem.name = 'meteorBrowGem';
    group.add(browGem);

    // 3) 왕관 위 부유 회전 성좌 링 (1 draw call)
    const haloMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: VIOLET,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.92,
    });
    haloMat.userData.baseOp = 0.92;
    const halo = new THREE.Mesh(getCrownHaloGeo(), haloMat);
    halo.position.set(0, 0.258, 0.015);
    halo.rotation.x = 0.1;
    halo.castShadow = false;
    halo.name = 'meteorConstellationRing';
    group.add(halo);

    // 4) 1-드로우콜 별빛 legendFx
    let flare = 0;
    let ringAngle = 0;
    const fx = legendFx(group, char, 'head', 'star', (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0));
      flare = max(0, flare - step * 1.45);
      ringAngle += step * (0.85 + flare * 2.8);

      const pulse = 0.5 + 0.5 * sin(t * 3.0);
      halo.position.y = 0.258 + sin(t * 2.3) * 0.01 + flare * 0.022;
      halo.rotation.y = ringAngle;
      halo.rotation.x = 0.1 + 0.06 * sin(t * 1.4);
      halo.scale.setScalar(1 + 0.025 * pulse + flare * 0.22);

      haloMat.emissiveIntensity = 1.05 + 0.35 * pulse + flare * 2.2;
      gemMat.emissiveIntensity = 1.25 + 0.45 * pulse + flare * 2.4;
      browGem.scale.setScalar(1 + 0.05 * pulse + flare * 0.24);
      M.head.material.emissiveIntensity = 0.6 + 0.2 * pulse + flare * 1.1;
    });

    const react = (kind, n) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
      fx.react(kind, n);
    };

    return { group, update: fx.update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. METEOR_ACC — 등 뒤 부유 운석 궤도 (series_meteor, 전설, attach: 'body')
   ═══════════════════════════════════════════════════════════════════════ */

// 기울어진 보라 중력 궤도 링 지오메트리 (1 draw call, 공용 캐시)
let _gravityRingGeo = null;
function getGravityRingGeo() {
  if (_gravityRingGeo) return _gravityRingGeo;
  const parts = [];

  // 메인 보라 중력 링 (XY 평면, 반지름 0.275)
  const mainRing = new THREE.TorusGeometry(0.275, 0.0068, 6, 40);
  parts.push(prepGeo(mainRing, { crease: 0.4, colorHex: VIOLET_BRIGHT }));
  mainRing.dispose();

  // 안쪽 얇은 황금·보라 보조 궤도 링
  const subRing = new THREE.TorusGeometry(0.236, 0.0032, 5, 36);
  parts.push(prepGeo(subRing, { crease: 0.4, colorHex: GOLD_HI }));
  subRing.dispose();

  // 궤도 위 6개의 작은 별빛 마커 노드
  const node = new THREE.OctahedronGeometry(0.011, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    parts.push(
      prepGeo(node, {
        p: [cos(a) * 0.275, sin(a) * 0.275, 0],
        s: [1.0, 1.0, 0.7],
        crease: 0.1,
        colorHex: i % 2 === 0 ? VIOLET_CORE : EMBER_GOLD,
      }),
    );
  }
  node.dispose();

  return (_gravityRingGeo = mergeShared(parts));
}

// 다면체 화염·보라 미니 운석 지오메트리 (InstancedMesh 3개용, 1 draw call, 공용 캐시)
let _miniMeteorGeo = null;
function getMiniMeteorGeo() {
  if (_miniMeteorGeo) return _miniMeteorGeo;
  const parts = [];

  // 불규칙하게 깎인 다면체 운석 핵 (Icosahedron detail=1, 80 tris)
  const rock = new THREE.IcosahedronGeometry(0.044, 1);
  const pos = rock.attributes.position;
  const tmp = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    tmp.fromBufferAttribute(pos, i);
    // 결정론적 암석 요철 변형
    const n =
      0.86 +
      0.16 * sin(tmp.x * 52 + tmp.y * 37) +
      0.12 * cos(tmp.z * 48 - tmp.x * 29);
    tmp.multiplyScalar(n);
    pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  let rockG = rock.index ? rock.toNonIndexed() : rock.clone();
  rock.dispose();
  for (const k of Object.keys(rockG.attributes)) {
    if (k !== 'position' && k !== 'normal') rockG.deleteAttribute(k);
  }
  rockG = toCreasedNormals(rockG, 0.25);

  // 꼭짓점 색상: 깊은 암석은 탄 우주 바위색, 움푹한 균열/돌출부는 용암 화염·보라빛
  const rPos = rockG.attributes.position;
  const rCol = new Float32Array(rPos.count * 3);
  const cRock = new THREE.Color('#231636');
  const cEmber = new THREE.Color(EMBER_HOT);
  const cGold = new THREE.Color(EMBER_GOLD);
  const cMix = new THREE.Color();
  for (let i = 0; i < rPos.count; i++) {
    tmp.fromBufferAttribute(rPos, i);
    const len = tmp.length();
    if (len < 0.0395) {
      cMix.copy(cEmber).lerp(cGold, 0.45);
    } else if (len < 0.0435) {
      cMix.copy(cRock).lerp(cEmber, 0.42);
    } else {
      cMix.copy(cRock);
    }
    cMix.toArray(rCol, i * 3);
  }
  rockG.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
  parts.push(rockG);

  // 운석 표면에 박힌 3개의 빛나는 화염·보라 결정 파편
  const shard = new THREE.ConeGeometry(0.012, 0.042, 4);
  const shardSpecs = [
    { p: [0.028, 0.022, 0.01], r: [0.3, 0.2, -0.9], col: EMBER_GOLD },
    { p: [-0.026, -0.018, 0.02], r: [-0.5, -0.3, 2.2], col: VIOLET_BRIGHT },
    { p: [0.005, -0.03, -0.022], r: [2.4, 0.4, -0.3], col: EMBER_HOT },
  ];
  for (const sp of shardSpecs) {
    parts.push(prepGeo(shard, { p: sp.p, r: sp.r, crease: 0.15, colorHex: sp.col }));
  }
  shard.dispose();

  return (_miniMeteorGeo = mergeShared(parts));
}

export const METEOR_ACC = {
  id: 'series_meteor',
  name: '등 뒤 부유 운석 궤도',
  grade: 'legend',
  attach: 'body',
  build(char) {
    const group = new THREE.Group();
    group.name = 'meteorOrbitAccRoot';

    // 등 뒤(+z) 기울어진 중력 궤도 피벗
    const orbitPivot = new THREE.Group();
    orbitPivot.position.set(0, 0.72, 0.295);
    orbitPivot.rotation.set(0.32, 0.08, -0.36);
    group.add(orbitPivot);

    // 1) 기울어진 보라 중력 궤도 링 (1 draw call)
    const ringMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: VIOLET,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
    });
    ringMat.userData.baseOp = 0.84;
    const ringMesh = new THREE.Mesh(getGravityRingGeo(), ringMat);
    ringMesh.castShadow = false;
    ringMesh.userData.myFade = true;
    ringMesh.userData.fx = true;
    ringMesh.userData.fxKeep = true;
    ringMesh.name = 'meteorGravityRing';
    orbitPivot.add(ringMesh);

    // 2) 공전하는 3개의 화염·보라 다면체 미니 운석 (InstancedMesh, 1 draw call)
    const meteorMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: EMBER_HOT,
      emissiveIntensity: 0.58,
      transparent: true,
      opacity: 0.96,
      depthWrite: true,
    });
    meteorMat.userData.baseOp = 0.96;
    const meteors = new THREE.InstancedMesh(getMiniMeteorGeo(), meteorMat, 3);
    meteors.castShadow = false;
    meteors.frustumCulled = false;
    meteors.userData.myFade = true;
    meteors.userData.fx = true;
    meteors.userData.fxKeep = true;
    meteors.name = 'meteorMiniOrbiters';
    orbitPivot.add(meteors);

    // 상태 변수
    const dummy = new THREE.Object3D();
    const meteorScales = [1.05, 0.88, 0.96];
    let isMe = false;
    let boost = 0;
    let orbitAngle = 0.45; // 썸네일 정지 프레임에서도 3개가 균형 있게 보이도록 초기 각도 설정

    const getFpFactor = () => {
      if (isMe) return 0.14;
      const op = [].concat(char?.opacity?.() ?? 1)[0];
      return op < 1 ? 0.14 : 1;
    };

    const applyOpacity = () => {
      const fp = getFpFactor();
      const faded = fp < 0.5;
      ringMat.opacity = 0.84 * fp;
      meteorMat.opacity = 0.96 * fp;
      meteorMat.depthWrite = !faded;
    };

    const placeMeteors = (t) => {
      for (let i = 0; i < 3; i++) {
        const a = orbitAngle + (i * 2 * PI) / 3;
        const rad = 0.275 + 0.012 * sin(t * 2.4 + i * 2.1);
        dummy.position.set(
          cos(a) * rad,
          sin(a) * rad,
          0.022 * sin(t * 2.8 + i * 2.3),
        );
        dummy.rotation.set(
          t * (1.2 + i * 0.35) + i * 1.1,
          t * (1.5 - i * 0.25) + i * 2.0,
          a * 0.7,
        );
        const sc = meteorScales[i] * (1 + boost * 0.18);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        meteors.setMatrixAt(i, dummy.matrix);
      }
      meteors.instanceMatrix.needsUpdate = true;
    };

    // 초기 프레임(썸네일 등) 배치 즉시 반영
    placeMeteors(0);
    applyOpacity();

    const setFirstPerson = (v) => {
      isMe = !!v;
      applyOpacity();
    };

    const react = (kind) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') boost = 1;
    };

    const update = (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0));
      boost = max(0, boost - step * 0.95);

      // 평상시 부드럽게 공전, 스매시/득점 시 순간 가속 후 자연스럽게 감속
      orbitAngle += step * (1.35 + boost * 4.4);

      orbitPivot.position.y = 0.72 + sin(t * 2.1) * 0.016;
      ringMesh.rotation.z = -orbitAngle * 0.45;

      const pulse = 0.5 + 0.5 * sin(t * 3.2);
      ringMat.emissiveIntensity = 1.05 + pulse * 0.38 + boost * 1.85;
      meteorMat.emissiveIntensity = 0.52 + pulse * 0.28 + boost * 1.55;

      placeMeteors(t);
      applyOpacity();
    };

    return { group, update, react, setFirstPerson };
  },
};
