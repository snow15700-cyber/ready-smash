// 🎣 고양이 토스 ! 시리즈 코스메틱 (Phase 2): 선착장 냥집사 후드(전설) · 치즈 냥 어부 모자(고급) · 어깨 위 치즈 고양이(전설)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리·어깨 아틀라스, 정적 메시 병합(tailor/once),
// 공용 캐시(shared), 전체 3종 풀세트 드로우콜 <= 12 / 삼각형 <= 18k.
import * as THREE from 'three';
import { shared } from '../util.js';
import { OUTFIT_KIT as K } from '../outfits.js';
import { CLOTH, R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { BACK, ball, both, layer, legs, mir, pipe, strand, swatch } from '../games/residents/fine/kit.js';
import { dome, once, oval, pivot, tilted } from '../games/npc/fine/parts.js';

const { sin, cos, PI, max, min } = Math;
const H = { to: 'head' };
const cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n);

// 팔레트 (고양이 토스 ! — 파스텔 아쿠아 선착장 + 포근한 크림 베스트 + 치즈 태비 고양이)
const AQUA = '#9ad8e6';
const AQUA_DEEP = '#6cb6c7';
const AQUA_LIGHT = '#dff6fa';
const VEST_CREAM = '#f1e4cb';
const VEST_TRIM = '#d9c49e';
const VEST_DARK = '#b2976e';
const PANTS_SLATE = '#4d6a7f';
const SHOE_CREAM = '#f6f1e6';
const SOLE_GUM = '#d7c3a6';
const CHEESE_FUR = '#f5a84b';
const CHEESE_STRIPE = '#cf7422';
const CHEESE_CREAM = '#fff4de';
const PINK_EAR = '#f8a6b8';
const PINK_NOSE = '#f0829c';
const BOBBER_RED = '#ea4d44';
const BOBBER_WHITE = '#fbfaf5';
const BRASS = '#ecc465';
const MACKEREL_BLUE = '#4e8ec9';
const MACKEREL_DARK = '#21456d';

/* ── 캔버스 문양 도우미 (발바닥 · 물결) ── */
function drawPaw(c, x, y, s, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y + 4 * s, 7.5 * s, 6.2 * s, 0, 0, PI * 2);
  c.fill();
  for (const [dx, dy] of [[-8.5, -2.5], [-3.2, -7.8], [3.2, -7.8], [8.5, -2.5]]) {
    c.beginPath();
    c.ellipse(x + dx * s, y + dy * s, 2.7 * s, 3.6 * s, dx * 0.04, 0, PI * 2);
    c.fill();
  }
}

function drawWaveRow(c, x, y, w, amp, count, color, lw = 2) {
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  const step = w / count;
  c.beginPath();
  for (let i = 0; i < count; i++) {
    const x0 = x + i * step;
    c.moveTo(x0, y);
    c.quadraticCurveTo(x0 + step * 0.25, y - amp, x0 + step * 0.5, y);
    c.quadraticCurveTo(x0 + step * 0.75, y + amp, x0 + step, y);
  }
  c.stroke();
}

/* ── 공용 파티클 텍스처 (1회 생성 캐시) ── */
let _waterDropTex = null;
function waterDropTex() {
  if (_waterDropTex) return _waterDropTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  // 은은한 아쿠아 글로우
  const rad = g.createRadialGradient(32, 34, 2, 32, 34, 28);
  rad.addColorStop(0, 'rgba(255,255,255,0.95)');
  rad.addColorStop(0.45, 'rgba(165,235,250,0.55)');
  rad.addColorStop(1, 'rgba(120,210,240,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  // 물방울 실루엣
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(32, 10);
  g.bezierCurveTo(46, 28, 49, 44, 32, 52);
  g.bezierCurveTo(15, 44, 18, 28, 32, 10);
  g.closePath();
  g.fill();
  // 작은 반짝이 하이라이트
  g.fillStyle = 'rgba(180,240,255,0.9)';
  g.beginPath();
  g.ellipse(26, 36, 3.8, 6.5, -0.3, 0, PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_waterDropTex = shared(t));
}

let _catHeartTex = null;
function catHeartTex() {
  if (_catHeartTex) return _catHeartTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 2, 32, 32, 28);
  rad.addColorStop(0, 'rgba(255,245,235,0.9)');
  rad.addColorStop(0.55, 'rgba(255,180,195,0.35)');
  rad.addColorStop(1, 'rgba(255,160,180,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  // 통통한 하트
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(32, 52);
  g.bezierCurveTo(6, 33, 13, 11, 32, 23);
  g.bezierCurveTo(51, 11, 58, 33, 32, 52);
  g.closePath();
  g.fill();
  // 작은 별빛 반짝이
  g.fillStyle = 'rgba(255,248,220,0.95)';
  g.beginPath();
  g.arc(48, 16, 4.2, 0, PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_catHeartTex = shared(t));
}

/* ── 1-드로우콜 전설 파티클 도우미 (legendFx.js 패턴) ── */
function makeSparkleFx(root, char, { tex, colors, size, baseN = 9, extraN = 9, center = [0, 0.08, 0], height = 0.85, radius = 0.34, speed = 0.16, name = 'fishingFx', watchCheer = true }) {
  const total = baseN + extraN;
  const P = new Float32Array(total * 3);
  const C = new Float32Array(total * 4);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3);
  const ca = new THREE.BufferAttribute(C, 4);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);

  const mat = new THREE.PointsMaterial({
    map: tex,
    size,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = name;
  pts.userData.fx = true;
  pts.userData.fxKeep = true;
  pts.userData.myFade = true;
  pts.onBeforeRender = (_, __, cam) => {
    pts.material.size = size * cam.projectionMatrix.elements[5];
  };
  root.add(pts);

  const cols = colors.map((c) => new THREE.Color(c));
  const cheer = watchCheer && char?.group ? K.cheerWatch(char) : null;
  let hot = 0;

  return {
    pts,
    trigger() { hot = 1; },
    update(t, dt = 0.016, fpScale = 1) {
      if (cheer?.()) hot = 1;
      hot = max(0, hot - min(0.1, dt) * 0.95);
      const opDim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.14 : 1;
      const dim = min(opDim, fpScale);
      const count = hot > 0.01 ? total : baseN;
      geo.setDrawRange(0, count);

      for (let i = 0; i < count; i++) {
        const extra = i >= baseN;
        const u = (t * speed * (1 + (i % 4) * 0.14) * (extra ? 2.6 : 1) + i * 0.618) % 1;
        const a = i * 2.399 + t * 0.28 * (i % 2 ? 1 : -0.7);
        const r = radius * (0.82 + 0.24 * sin(i * 6.3 + t * 0.9));
        const col = cols[i % cols.length];
        P[i * 3] = center[0] + sin(a) * r;
        P[i * 3 + 1] = center[1] + u * height;
        P[i * 3 + 2] = center[2] + cos(a) * r;
        C[i * 4] = col.r;
        C[i * 4 + 1] = col.g;
        C[i * 4 + 2] = col.b;
        C[i * 4 + 3] = min(1, sin(u * PI) * 1.35) * (0.7 + 0.3 * sin(t * 4.4 + i * 1.8)) * 0.92 * (extra ? hot : 1) * dim;
      }
      pa.needsUpdate = ca.needsUpdate = true;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   1. FISHING_OUTFIT — 선착장 냥집사 후드 (series_fishing, 전설)
   ═══════════════════════════════════════════════════════════════════════ */
function buildFishingBody() {
  const T = tailor({ size: 1024, seed: 411 });

  // 1) 선착장 슬레이트 조거 팬츠 + 크림 데크 스니커즈
  const P = legs(T, {
    pants: PANTS_SLATE, cloth: 'twill', shoe: SHOE_CREAM, sole: SOLE_GUM,
    toe: 'rgba(255,255,255,.32)', yShoe: 0.085, y1: 0.45, r: 0.183, w: 360, h: 170, crease: false, nv: 12,
  });
  P.zone(0.085, 0.125, (c, x, y, w, h) => {
    c.fillStyle = '#3b5467';
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(220,245,255,.35)';
    c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + w, y + 3); c.stroke();
  });
  P.fade(0.45, 0.34, 0.35);

  // 2) 포근한 파스텔 아쿠아 후드티
  const H_LAYER = layer(T, {
    y0: 0.385, y1: 0.985,
    prof: [[0.385, 0.197], [0.45, 0.205], [0.58, 0.198], [0.74, 0.196], [0.82, 0.194]],
    R: 0.194, color: AQUA, cloth: 'felt', w: 500, h: 270, nu: 38, nv: 12,
    hem: AQUA_DEEP, amp: 0.0055,
    fold: (a, y) => sin(a * 8 + 0.5) * ss(0.55, 0.4, y) * 0.65,
  });
  H_LAYER.zone(0.385, 0.985, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(235,252,255,0.22)');
    gr.addColorStop(0.65, 'rgba(110,185,205,0.08)');
    gr.addColorStop(1, 'rgba(65,130,150,0.24)');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);
  });
  // 후드 밑단 시보리 + 파스텔 물결 자수 + 작은 발바닥 포인트
  H_LAYER.zone(0.385, 0.44, (c, x, y, w, h) => {
    c.fillStyle = 'rgba(85,155,172,0.34)';
    c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(240,252,255,0.45)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 42; i++) {
      const rx = x + (i / 42) * w;
      c.beginPath(); c.moveTo(rx, y + 2); c.lineTo(rx, y + h - 2); c.stroke();
    }
    drawWaveRow(c, x, y + 6, w, 4.5, 16, 'rgba(255,255,255,0.75)', 1.8);
  });
  // 후드 앞 중앙 주머니(캥거루 포켓 느낌 음영) + 조임끈 2줄
  H_LAYER.seam([[0, 0.95], [0, 0.44]], 0.005, 0.14);
  both((s) => {
    T.solid(pipe([
      [s * 0.036, 0.935, -0.172],
      [s * 0.032, 0.865, -0.202],
      [s * 0.028, 0.785, -0.206],
    ], 0.0046, 10, 5), AQUA_LIGHT, { gloss: 0.25 });
    T.solid(ball(0.0082, 8, 6), s > 0 ? BOBBER_RED : BRASS, {
      p: [s * 0.028, 0.778, -0.208], gloss: 0.7,
    });
  });

  // 목 뒤로 포근하게 접힌 후드 칼라 (앞 -z는 열어 얼굴·목 깔끔)
  const hoodOpen = 0.56;
  T.grid(26, 4, (u, v) => {
    const a = hoodOpen + (2 * PI - 2 * hoodOpen) * u;
    const backK = 0.5 - 0.5 * cos(a);
    const rr = 0.155 + (1 - v) * (0.048 + 0.045 * backK) + sin(v * PI) * 0.014;
    const yy = 0.88 + v * (0.068 + 0.028 * backK) - (1 - v) * 0.035 * backK;
    return turn(a, rr, yy);
  }, {
    w: 240, h: 64, edge: 1.0,
    paint(c, o) {
      CLOTH.felt(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, AQUA, T.r);
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, 'rgba(245,254,255,0.28)');
      gr.addColorStop(1, 'rgba(65,128,146,0.38)');
      c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
      c.strokeStyle = 'rgba(255,255,255,0.55)';
      c.setLineDash([4, 3]); c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(o.x, o.y + 6); c.lineTo(o.x + o.w, o.y + 6); c.stroke();
      c.setLineDash([]);
    },
  });
  // 후드 안감
  T.grid(20, 2, (u, v) => {
    const a = hoodOpen + (2 * PI - 2 * hoodOpen) * u;
    const backK = 0.5 - 0.5 * cos(a);
    const rr = 0.148 + (1 - v) * (0.042 + 0.04 * backK);
    const yy = 0.882 + v * (0.066 + 0.026 * backK) - (1 - v) * 0.032 * backK;
    return turn(a, rr, yy);
  }, {
    w: 50, h: 20, flip: true,
    paint(c, o) { c.fillStyle = AQUA_LIGHT; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); },
  });

  // 3) 멀티 포켓 누빔 피싱 베스트 (앞트임, 1024 아틀라스에 퀼팅·자수·그늘 베이크)
  const vestOpen = (y) => 0.34 + 0.08 * ss(0.58, 0.42, y) - 0.04 * ss(0.82, 0.94, y);
  const V = layer(T, {
    y0: 0.42, y1: 0.945,
    prof: [[0.42, 0.222], [0.54, 0.215], [0.68, 0.21], [0.82, 0.207]],
    R: 0.207, open: vestOpen,
    color: VEST_CREAM, cloth: 'twill', w: 500, h: 280, nu: 38, nv: 11,
    hem: VEST_DARK, amp: 0.005,
    fold: (a, y) => sin(a * 7 + 1.1) * ss(0.6, 0.42, y) * 0.65,
  });

  // 베스트 퀼팅(다이아몬드 누빔) + 파스텔 물결 트림
  V.zone(0.42, 0.945, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(255,252,242,0.22)');
    gr.addColorStop(0.7, 'rgba(180,150,105,0.08)');
    gr.addColorStop(1, 'rgba(140,115,78,0.28)');
    c.fillStyle = gr; c.fillRect(x, y, w, h);

    // 다이아몬드 퀼팅 스티치 (그늘 + 하이라이트)
    const step = 28;
    for (const [dx, col, lw] of [[0, 'rgba(130,105,70,0.24)', 1.5], [1.4, 'rgba(255,252,245,0.45)', 1.1]]) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      for (let i = -10; i < 28; i++) {
        c.beginPath();
        c.moveTo(x + i * step + dx, y);
        c.lineTo(x + i * step + h + dx, y + h);
        c.moveTo(x + i * step + dx, y + h);
        c.lineTo(x + i * step + h + dx, y);
        c.stroke();
      }
    }
  });
  V.row(0.438, 'rgba(130,105,70,0.45)').fade(0.49, 0.42, 0.22);
  H_LAYER.ring(0.4, 0.43, 0.45);
  P.ring(0.36, 0.4, 0.55);

  // 앞단 트리밍 + 멀티 포켓 4개 (좌/우 가슴 포켓 + 좌/우 하단 카고 포켓)
  both((s) => {
    // 앞트임 테두리 패널
    V.panel(mir([[0.06, 0.94], [0.078, 0.945], [0.088, 0.62], [0.098, 0.425], [0.078, 0.425], [0.07, 0.62]], s), {
      color: VEST_TRIM, th: 0.0045, stitch: 0.005, shade: 0.35, dens: 360,
    });
    // 하단 카고 포켓 + 덮개 + 황동 단추
    V.panel(mir([[0.105, 0.58], [0.215, 0.58], [0.215, 0.455], [0.105, 0.455]], s), {
      color: VEST_CREAM, round: 0.011, th: 0.015, bev: 0.0045, shade: 0.68, stitch: 0.006, dens: 340,
    });
    V.panel(mir([[0.1, 0.592], [0.22, 0.592], [0.218, 0.555], [0.16, 0.542], [0.102, 0.555]], s), {
      color: VEST_TRIM, round: 0.006, th: 0.005, out: 0.017, shade: 0.25, stitch: 0.005, dens: 320,
    });
    const uLow = (s * 0.16) / R0;
    T.solid(dome(0.0085, 8), BRASS, {
      p: turn(uLow, V.surf(uLow, 0.558) + 0.025, 0.558),
      r: [0, -uLow, 0], s: [1, 1, 0.55], gloss: 0.85,
    });
  });

  // 왼쪽 가슴 포켓(-x): 덮개 + 발바닥 단추 + 작은 은빛 D링
  V.panel(mir([[0.095, 0.76], [0.185, 0.76], [0.185, 0.665], [0.095, 0.665]], -1), {
    color: VEST_CREAM, round: 0.01, th: 0.012, bev: 0.004, shade: 0.65, stitch: 0.006, dens: 340,
  });
  V.panel(mir([[0.091, 0.77], [0.189, 0.77], [0.187, 0.738], [0.14, 0.726], [0.093, 0.738]], -1), {
    color: VEST_TRIM, round: 0.005, th: 0.0045, out: 0.014, shade: 0.2, stitch: 0.005, dens: 320,
  });
  const uChestL = -0.14 / R0;
  T.solid(dome(0.008, 8), BRASS, {
    p: turn(uChestL, V.surf(uChestL, 0.742) + 0.021, 0.742),
    r: [0, -uChestL, 0], s: [1, 1, 0.55], gloss: 0.85,
  });
  T.solid(new THREE.TorusGeometry(0.011, 0.0028, 5, 12), '#d6dee4', {
    p: turn(-0.105 / R0, V.surf(-0.105 / R0, 0.64) + 0.012, 0.64),
    r: [0, 0.105 / R0, 0], gloss: 0.9,
  });

  // 오른쪽 가슴 포켓(+x): 아기 고등어 꼬리가 빼꼼 나온 열린 주머니!
  V.panel([[0.095, 0.755], [0.185, 0.755], [0.185, 0.662], [0.095, 0.662]], {
    color: VEST_CREAM, round: 0.01, th: 0.014, bev: 0.004, shade: 0.68, stitch: 0.006, dens: 340,
    draw(c, px, py, o) {
      // 주머니 입구 안쪽 어두운 틈 + 작은 물결 자수
      c.fillStyle = 'rgba(72,58,40,0.45)';
      c.fillRect(o.x + 4, o.y + 2, o.w - 8, 5);
      drawWaveRow(c, o.x + 5, o.y + o.h * 0.62, o.w - 10, 3.2, 3, AQUA_DEEP, 1.8);
    },
  });

  // 등판 요크 + 고양이 발바닥 & 파도 자수 패치
  V.panel([[BACK - 0.155, 0.865], [BACK + 0.155, 0.865], [BACK + 0.145, 0.72], [BACK, 0.7], [BACK - 0.145, 0.72]], {
    color: VEST_TRIM, round: 0.014, th: 0.0045, shade: 0.45, dens: 320,
  });
  V.panel(oval(BACK, 0.775, 0.056, 0.046, 16), {
    color: AQUA_LIGHT, cloth: 'felt', th: 0.003, out: 0.009, stitch: 0.005, thread: AQUA_DEEP, shade: 0.35, dens: 380,
    draw(c, px, py, o) {
      const cx = px(BACK), cy = py(0.775);
      drawWaveRow(c, o.x + 6, cy + 12, o.w - 12, 3.5, 3, AQUA_DEEP, 2.2);
      drawPaw(c, cx, cy - 4, 1.05, CHEESE_FUR);
    },
  });

  // 4) 오른쪽 가슴 주머니에서 빼꼼 나온 아기 고등어 꼬리 (to: 'fishTail', react 시 파닥파닥!)
  const aFish = 0.14 / R0;
  const rFish = V.surf(aFish, 0.755) + 0.014;
  const tailAt = turn(aFish, rFish, 0.756);
  const fishSwatch = swatch(T, 'plain', MACKEREL_BLUE, {
    to: 'fishTail', w: 96, h: 64,
    draw(c, o) {
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, MACKEREL_DARK);
      gr.addColorStop(0.42, MACKEREL_BLUE);
      gr.addColorStop(0.75, '#b8ddf2');
      gr.addColorStop(1, '#eef8ff');
      c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
      // 고등어 등줄기 물결 무늬
      c.strokeStyle = 'rgba(20,46,78,0.75)';
      c.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        const sx = o.x + 8 + i * 15;
        c.beginPath();
        c.moveTo(sx, o.y + 2);
        c.quadraticCurveTo(sx + 5, o.y + 13, sx - 2, o.y + 24);
        c.stroke();
      }
    },
  });
  tilted(T, tailAt, [0.18, -aFish, -0.14], () => {
    // 주머니 위로 살짝 나온 통통한 꼬리자루
    fishSwatch(strand([
      [0, -0.012, 0.002],
      [0.004, 0.016, -0.004],
      [0.008, 0.044, -0.008],
    ], (u) => 0.022 * (1 - 0.56 * u), { n: 8, m: 8, flat: 0.55 }));
    // V자 고등어 꼬리지느러미 (양 갈래)
    for (const s of [-1, 1]) {
      fishSwatch(new THREE.ConeGeometry(0.0145, 0.042, 5), {
        p: [0.008 + s * 0.014, 0.062, -0.01],
        r: [0.08, 0, -s * 0.58],
        s: [0.9, 1.0, 0.34],
      });
    }
  });

  return { ...T.done(), tailAt };
}

export const FISHING_OUTFIT = {
  id: 'series_fishing',
  name: '선착장 냥집사 후드',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'fishingOutfitRoot';

    const B = once(buildFishingBody);
    const body = B.mesh.body;
    body.name = 'fishingHoodieVest';
    group.add(body);

    const fishTailPivot = pivot(group, B.mesh.fishTail, B.tailAt);
    fishTailPivot.name = 'fishingPocketFishTail';

    const fx = makeSparkleFx(group, char, {
      tex: waterDropTex(),
      colors: ['#b5ecfa', '#ffffff', '#7fd4eb'],
      size: 0.056,
      baseN: 9,
      extraN: 9,
      center: [0, 0.12, 0],
      height: 0.84,
      radius: 0.34,
      speed: 0.17,
      name: 'fishingWaterDropFx',
      watchCheer: true,
    });

    const cheer = char?.group ? K.cheerWatch(char) : null;
    let wiggle = 0;

    return {
      group,
      update(t, dt = 0.016) {
        const step = min(0.1, max(0, dt));
        if (cheer?.()) wiggle = 1;
        wiggle = max(0, wiggle - step * 1.15);

        // 평상시 살짝 꿈틀, react 시 고등어 꼬리가 신나게 파닥파닥!
        const idlePulse = max(0, sin(t * 1.4)) ** 4 * 0.14 * sin(t * 9.5);
        const reactWig = wiggle * 0.42 * sin(t * 24);
        fishTailPivot.rotation.set(
          sin(t * 2.2) * 0.04 + wiggle * 0.16 * absCos(t * 12),
          0,
          idlePulse + reactWig,
        );
        fx.update(t, step, 1);
      },
      react(kind) {
        if (kind === 'score' || kind === 'perfect' || kind === 'smash') {
          wiggle = 1;
          fx.trigger();
        }
      },
    };
  },
};

function absCos(x) { return Math.abs(cos(x)); }

/* ═══════════════════════════════════════════════════════════════════════
   2. FISHING_HAT — 치즈 냥 어부 모자 (series_fishing, 고급)
   ═══════════════════════════════════════════════════════════════════════ */
function buildFishingHat() {
  const T = tailor({ size: 512, seed: 412, dens: 420 });
  // 파스텔 버킷햇 프로필 [반지름, y] (앞 -z, R=0.16 머리에 깔끔하게 안착)
  const prof = [
    [0.242, -0.048],
    [0.204, -0.018],
    [0.166, 0.012],
    [0.158, 0.04],
    [0.146, 0.092],
    [0.126, 0.132],
    [0.082, 0.148],
    [0.0001, 0.151],
  ];
  const wave = (a) => 0.0055 * sin(a * 3 + 0.8) + 0.0035 * cos(a * 5);

  const tiltPos = [0, 0.048, 0.012];
  const tiltRot = [0.22, 0, -0.03];
  const bobLocal = turn(0.58, 0.226, -0.036);
  const tiltM = new THREE.Matrix4().compose(
    new THREE.Vector3(...tiltPos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...tiltRot)),
    new THREE.Vector3(1, 1, 1),
  );
  const bobAt = new THREE.Vector3(...bobLocal).applyMatrix4(tiltM).toArray();

  // 치즈 고양이 귀용 털 스와치 (모자 본체 'head'에 합쳐 1 draw call 유지)
  const earFur = swatch(T, 'hair', CHEESE_FUR, {
    ...H, w: 92, h: 72,
    draw(c, o) {
      c.fillStyle = CHEESE_STRIPE;
      for (let i = 0; i < 3; i++) {
        c.fillRect(o.x, o.y + 12 + i * 18, o.w, 6);
      }
    },
  });

  tilted(T, tiltPos, tiltRot, () => {
    // 1) 파스텔 아쿠아 버킷햇 겉면
    T.grid(40, 7, (u, v) => {
      const a = u * 2 * PI - PI;
      const i = Math.round(v * 7);
      const [q, y] = prof[i];
      return turn(a, q, y + (i < 2 ? wave(a) * (2 - i) * 0.55 : 0));
    }, {
      ...H, w: 340, h: 132, edge: 1.1,
      paint(c, o) {
        CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, AQUA, T.r);
        // 은은한 상단 밝기 + 챙 경계 그늘
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, 'rgba(255,255,255,0.22)');
        gr.addColorStop(0.55, 'rgba(100,175,195,0.08)');
        gr.addColorStop(1, 'rgba(70,135,155,0.24)');
        c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
        // 버킷햇 챙 스티치 라인
        c.setLineDash([4, 3]);
        c.lineWidth = 1.25;
        c.strokeStyle = 'rgba(255,255,255,0.62)';
        for (const vv of [0.05, 0.13, 0.21, 0.88]) {
          c.beginPath();
          c.moveTo(o.x, o.y + o.h * (1 - vv));
          c.lineTo(o.x + o.w, o.y + o.h * (1 - vv));
          c.stroke();
        }
        c.setLineDash([]);
      },
    });

    // 2) 버킷햇 챙 밑면
    T.grid(36, 2, (u, v) => {
      const a = u * 2 * PI - PI;
      const i = Math.round(v * 2);
      return turn(a, [0.152, 0.198, 0.242][i], [0.002, -0.022, -0.05][i] + (i > 1 ? wave(a) * 1.05 : 0));
    }, {
      ...H, w: 56, h: 18, flip: true,
      paint(c, o) { c.fillStyle = AQUA_DEEP; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); },
    });

    // 3) 크림-샌드 모자 리본 밴드 + 정면(-z) 고양이 발바닥 & 물결 자수
    T.grid(36, 3, (u, v) => {
      const i = Math.round(v * 3);
      return turn(u * 2 * PI - PI, [0.163, 0.17, 0.163, 0.153][i], [0.014, 0.022, 0.048, 0.054][i]);
    }, {
      ...H, w: 280, h: 32,
      paint(c, o) {
        CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, VEST_CREAM, T.r);
        c.setLineDash([4, 3]); c.lineWidth = 1.1; c.strokeStyle = 'rgba(165,135,95,0.65)';
        for (const k of [0.22, 0.78]) {
          c.beginPath(); c.moveTo(o.x, o.y + o.h * k); c.lineTo(o.x + o.w, o.y + o.h * k); c.stroke();
        }
        c.setLineDash([]);
        // 앞 중앙(u=0.5, a=0 -> -z)에 귀여운 치즈 발바닥 포인트
        drawPaw(c, o.x + o.w * 0.5, o.y + o.h * 0.5, 0.72, CHEESE_FUR);
      },
    });

    // 4) 모자 위 귀여운 치즈 고양이 귀 한 쌍
    both((s) => {
      earFur(new THREE.ConeGeometry(0.044, 0.078, 8), {
        ...H, p: [s * 0.088, 0.155, -0.018], r: [0.08, 0, -s * 0.34], s: [1.0, 1.0, 0.62],
      });
      T.solid(new THREE.ConeGeometry(0.024, 0.048, 6), PINK_EAR, {
        ...H, p: [s * 0.086, 0.151, -0.036], r: [0.1, 0, -s * 0.34], s: [1.0, 1.0, 0.48],
      });
    });

    // 5) 챙 끝 황동 고리 (정적) + 달랑이는 빨강-하양 낚시 찌 참 (to: 'bobber')
    T.solid(new THREE.TorusGeometry(0.0085, 0.0022, 5, 10), BRASS, {
      ...H, p: bobLocal, r: [0, -0.58, 0], gloss: 0.9,
    });

    const B = { to: 'bobber' };
    const [bx, by, bz] = bobLocal;
    // 짧은 낚싯줄
    T.solid(cyl(0.0018, 0.0018, 0.024, 5), '#eef6fa', { ...B, p: [bx, by - 0.014, bz] });
    // 빨강 상반구 + 하양 하반구 낚시 찌 + 위/아래 작은 핀
    T.solid(new THREE.SphereGeometry(0.0185, 12, 7, 0, PI * 2, 0, PI / 2), BOBBER_RED, {
      ...B, p: [bx, by - 0.042, bz], gloss: 0.85,
    });
    T.solid(new THREE.SphereGeometry(0.0185, 12, 7, 0, PI * 2, PI / 2, PI / 2), BOBBER_WHITE, {
      ...B, p: [bx, by - 0.042, bz], gloss: 0.85,
    });
    T.solid(new THREE.TorusGeometry(0.0182, 0.0022, 5, 14), BRASS, {
      ...B, p: [bx, by - 0.042, bz], r: [PI / 2, 0, 0], gloss: 0.9,
    });
    T.solid(cyl(0.0028, 0.0038, 0.012, 6), BOBBER_RED, { ...B, p: [bx, by - 0.021, bz], gloss: 0.7 });
    T.solid(cyl(0.0032, 0.0022, 0.01, 6), BOBBER_WHITE, { ...B, p: [bx, by - 0.064, bz], gloss: 0.7 });
  });

  return { ...T.done(), bobAt };
}

export const FISHING_HAT = {
  id: 'series_fishing',
  name: '치즈 냥 어부 모자',
  grade: 'rare',
  build() {
    const group = new THREE.Group();
    group.name = 'fishingHatRoot';

    const B = once(buildFishingHat);
    B.mesh.head.name = 'fishingBucketHat';
    group.add(B.mesh.head);

    const bobPivot = pivot(group, B.mesh.bobber, B.bobAt);
    bobPivot.name = 'fishingHatBobber';

    return {
      group,
      update(t) {
        bobPivot.rotation.set(
          sin(t * 2.1 + 0.5) * 0.09,
          0,
          sin(t * 2.7) * 0.14,
        );
      },
    };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. FISHING_ACC — 어깨 위 치즈 고양이 (series_fishing, 전설, attach: 'body')
   ═══════════════════════════════════════════════════════════════════════ */
function buildShoulderCat() {
  const T = tailor({ size: 512, seed: 413, dens: 420 });
  const C = { to: 'cat' };

  // 치즈 태비 털 스와치 (등 줄무늬 + 크림 배)
  const fur = swatch(T, 'hair', CHEESE_FUR, {
    ...C, w: 160, h: 96,
    draw(c, o) {
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, 'rgba(185,88,20,0.24)');
      gr.addColorStop(0.55, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(255,240,210,0.58)');
      c.fillStyle = gr; c.fillRect(o.x, o.y, o.w, o.h);
      c.strokeStyle = CHEESE_STRIPE;
      c.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const x = o.x + 10 + i * 20;
        c.lineWidth = 6 - (i % 2) * 1.8;
        c.beginPath();
        c.moveTo(x, o.y);
        c.quadraticCurveTo(x + 6, o.y + o.h * 0.28, x - 1, o.y + o.h * (0.45 + (i % 2) * 0.08));
        c.stroke();
      }
    },
  });
  // 얼굴 스와치 (이마 M자 치즈 줄무늬)
  const face = swatch(T, 'hair', CHEESE_FUR, {
    ...C, w: 96, h: 76,
    draw(c, o) {
      c.fillStyle = CHEESE_STRIPE;
      for (const k of [-1, 0, 1]) {
        c.beginPath();
        c.ellipse(o.x + o.w * (0.25 + k * 0.05), o.y + 18, 2.5, 11, 0, 0, PI * 2);
        c.fill();
      }
    },
  });
  const cream = swatch(T, 'hair', CHEESE_CREAM, { ...C, w: 56, h: 48 });

  // 1) 통통한 식빵 자세 치즈 고양이 몸통 + 뒷다리 + 앞발
  fur(ball(0.066, 16, 12), { p: [0, 0.036, 0.008], s: [0.96, 0.78, 1.24] });
  fur(ball(0.044, 12, 9), { p: [-0.012, 0.03, 0.042], s: [1.05, 0.86, 1.05] });
  // 배 앞쪽 크림 털 + 가지런한 앞발 두 개
  cream(ball(0.034, 10, 8), { p: [0, 0.03, -0.045], s: [1.0, 0.85, 0.85] });
  both((s) => {
    cream(ball(0.017, 9, 7), { p: [s * 0.024, 0.012, -0.068], s: [0.95, 0.72, 1.32] });
  });

  // 2) 파스텔 아쿠아 미니 반다나 + 작은 황동 방울 (후드와 세트 통일감)
  T.solid(new THREE.TorusGeometry(0.041, 0.0075, 6, 18), AQUA, {
    ...C, p: [0.004, 0.062, -0.038], r: [PI / 2 + 0.35, 0, 0], gloss: 0.2,
  });
  T.solid(ball(0.009, 8, 6), BRASS, {
    ...C, p: [0.006, 0.044, -0.075], gloss: 0.9,
  });

  // 3) 동그랗고 귀여운 치즈 고양이 얼굴 (정면 -z, 살짝 안쪽으로 기울어 사랑스러운 표정)
  tilted(T, [0.006, 0.095, -0.052], [0.08, -0.18, -0.06], () => {
    face(ball(0.05, 16, 12), { s: [1.14, 0.94, 0.96] });
    both((s) => {
      // 볼록한 크림 냥이 입가(ω)
      cream(ball(0.017, 9, 7), { p: [s * 0.012, -0.015, -0.042], s: [1.1, 0.78, 0.8] });
      // 귀 (바깥 치즈 + 안쪽 핑크)
      face(new THREE.ConeGeometry(0.023, 0.042, 7), {
        p: [s * 0.035, 0.044, 0.002], r: [0.06, 0, -s * 0.32], s: [1, 1, 0.58],
      });
      T.solid(new THREE.ConeGeometry(0.013, 0.026, 5), PINK_EAR, {
        ...C, p: [s * 0.034, 0.042, -0.008], r: [0.06, 0, -s * 0.32], s: [1, 1, 0.45],
      });
      // 반달 웃는 눈 (행복한 냥이 표정)
      T.solid(new THREE.TorusGeometry(0.011, 0.0024, 5, 10, PI), '#3b2214', {
        ...C, p: [s * 0.022, 0.006, -0.045], r: [0, -s * 0.38, 0],
      });
      // 발그레 볼터치
      T.solid(ball(0.0075, 7, 5), '#f9b1bf', {
        ...C, p: [s * 0.036, -0.008, -0.036], s: [1.2, 0.65, 0.5],
      });
      // 수염 2쌍
      for (const k of [-1, 1]) {
        T.solid(cyl(0.001, 0.001, 0.038, 4), CHEESE_CREAM, {
          ...C, p: [s * 0.044, -0.013 + k * 0.0055, -0.041], r: [0, -s * 0.45, PI / 2 + s * k * 0.16],
        });
      }
    });
    // 분홍 버튼 코
    T.solid(ball(0.0062, 7, 6), PINK_NOSE, {
      ...C, p: [0, -0.006, -0.054], s: [1.2, 0.82, 0.8], gloss: 0.55,
    });
  });

  // 4) 살랑살랑 움직이는 줄무늬 꼬리 (to: 'tail')
  const tailAt = [-0.006, 0.034, 0.072];
  const tailFur = swatch(T, 'hair', CHEESE_FUR, {
    to: 'tail', w: 56, h: 84,
    draw(c, o) {
      c.fillStyle = CHEESE_STRIPE;
      for (let i = 0; i < 4; i++) c.fillRect(o.x, o.y + 18 + i * 16, o.w, 6.5);
      c.fillStyle = CHEESE_CREAM;
      c.fillRect(o.x, o.y, o.w, 14);
    },
  });
  tailFur(strand([
    tailAt,
    [-0.014, 0.048, 0.116],
    [-0.028, 0.088, 0.132],
    [-0.018, 0.126, 0.122],
    [-0.004, 0.142, 0.104],
  ], (u) => 0.0165 * (u > 0.88 ? 1 - ((u - 0.88) / 0.12) ** 2 * 0.72 : 1), { n: 14, m: 7 }));

  return { ...T.done(), tailAt };
}

export const FISHING_ACC = {
  id: 'series_fishing',
  name: '어깨 위 치즈 고양이',
  grade: 'legend',
  attach: 'body',
  build(char) {
    const group = new THREE.Group();
    group.name = 'fishingShoulderCatRoot';

    // 캐릭터 왼쪽 어깨(-x, y ≈ 1.0, 오른쪽 라켓 팔 +x와 완전 분리, 머리와 겹치지 않게 배치)
    const catAnchor = new THREE.Group();
    catAnchor.position.set(-0.205, 0.992, 0.012);
    catAnchor.rotation.set(0.03, 0.12, 0.08);
    group.add(catAnchor);

    const catPivot = new THREE.Group();
    catAnchor.add(catPivot);

    const B = once(buildShoulderCat);
    const catMesh = B.mesh.cat;
    const tailMesh = B.mesh.tail;
    catMesh.name = 'fishingShoulderCat';
    tailMesh.name = 'fishingShoulderCatTail';
    catMesh.userData.myFade = true;
    tailMesh.userData.myFade = true;
    catPivot.add(catMesh);

    const tailPivot = pivot(catPivot, tailMesh, B.tailAt);
    tailPivot.name = 'fishingCatTailPivot';

    const fx = makeSparkleFx(group, char, {
      tex: catHeartTex(),
      colors: ['#ff9fb6', '#ffd28a', '#fff0d6'],
      size: 0.052,
      baseN: 8,
      extraN: 8,
      center: [-0.205, 1.02, 0.01],
      height: 0.34,
      radius: 0.16,
      speed: 0.2,
      name: 'fishingCatHeartFx',
      watchCheer: true,
    });

    const cheer = char?.group ? K.cheerWatch(char) : null;
    let firstPerson = false;
    let hop = 0; // 0..1 happy hop timer
    let perk = 0; // tail perk intensity

    const applyOpacity = () => {
      const charDim = [].concat(char?.opacity?.() ?? 1)[0] < 1;
      const faded = firstPerson || charDim;
      const op = faded ? 0.25 : 1;
      for (const m of [catMesh, tailMesh]) {
        m.material.transparent = faded;
        m.material.opacity = op;
        m.material.depthWrite = !faded;
        m.material.needsUpdate = true;
      }
      return faded ? 0.2 : 1;
    };

    const setFirstPerson = (isMe) => {
      firstPerson = !!isMe;
      applyOpacity();
    };

    const react = (kind) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') {
        hop = 1;
        perk = 1;
        fx.trigger();
      }
    };

    const update = (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt));
      if (cheer?.()) {
        hop = 1;
        perk = 1;
      }
      hop = max(0, hop - step * 1.9);
      perk = max(0, perk - step * 1.05);

      // 포근한 숨쉬기 + react 시 기쁜 폴짝 점프
      const hopArc = hop > 0 ? sin(hop * PI) : 0;
      const breath = sin(t * 2.3) * 0.032;
      catPivot.position.y = hopArc * 0.048 + sin(t * 2.3) * 0.004;
      catPivot.scale.set(
        1 - hopArc * 0.05 - breath * 0.35,
        1 + hopArc * 0.1 + breath,
        1 - hopArc * 0.05,
      );
      catPivot.rotation.z = sin(t * 1.25) * 0.035 + hopArc * 0.09;

      // 꼬리 살랑살랑 + react 시 꼬리 바짝 세우고 신나게 흔들기
      tailPivot.rotation.set(
        -perk * 0.32 + sin(t * 1.5) * 0.08,
        sin(t * (2.2 + perk * 8.5)) * (0.18 + perk * 0.26),
        sin(t * (1.8 + perk * 6.0)) * (0.12 + perk * 0.18),
      );

      const fpScale = applyOpacity();
      fx.update(t, step, fpScale);
    };

    return { group, update, react, setFirstPerson };
  },
};
