// ⚔️ 천뢰일섬 시리즈 코스메틱: 칠흑 검호 하오리(전설) · 적뢰 삿갓(전설) · 적뢰 검호 머플러(전설)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리 베이크 캔버스, 정적 메시 병합(tailor/once/mergeGeometries),
// 공용 캐시(shared), 풀세트 <= 12 draw calls & <= 18k tris.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../util.js';
import { OUTFIT_KIT as K } from '../outfits.js';
import { CLOTH, R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { both, folds, layer, mir, pipe } from '../games/residents/fine/kit.js';
import { glow, once, tilted } from '../games/npc/fine/parts.js';

const { sin, cos, PI, max, min, abs } = Math;
const HR = 0.16;
const H = { to: 'head' };

// 팔레트 (천뢰일섬 — 칠흑 흑요석 + 적뢰 진홍 + 먹빛 번개)
const OBSIDIAN = '#0f0e14';
const OBSIDIAN_KIMONO = '#181620';
const OBSIDIAN_HAKAMA = '#121119';
const CRIMSON = '#b91c1c';
const CRIMSON_BRIGHT = '#ef4444';
const CRIMSON_GLOW = '#ff5a5f';
const CRIMSON_DEEP = '#6e0f1a';
const CRIMSON_INK = '#2b0910';
const GOLD_ACCENT = '#d9a441';
const IVORY = '#dcd6cc';

/* ── 공용 캔버스 문양 / 파티클 텍스처 도우미 (shared 캐시) ── */

// 날카로운 적뢰(번개) 가지 그리기
function drawLightning(c, x0, y0, x1, y1, r, { color = CRIMSON_GLOW, lw = 2.2, depth = 0, branches = 2 } = {}) {
  const segs = 6;
  const pts = [[x0, y0]];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = (r() - 0.5) * len * 0.22 * sin(t * PI);
    pts.push([x0 + dx * t + nx * jitter, y0 + dy * t + ny * jitter]);
  }
  pts.push([x1, y1]);

  c.save();
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  c.restore();

  if (depth < 1 && branches > 0) {
    for (let b = 0; b < branches; b++) {
      const idx = 2 + Math.floor(r() * (segs - 3));
      const [bx, by] = pts[idx];
      const ang = Math.atan2(dy, dx) + (r() < 0.5 ? 1 : -1) * (0.45 + r() * 0.45);
      const blen = len * (0.28 + r() * 0.22);
      drawLightning(c, bx, by, bx + cos(ang) * blen, by + sin(ang) * blen, r, {
        color,
        lw: lw * 0.62,
        depth: depth + 1,
        branches: 0,
      });
    }
  }
}

// 천뢰일섬 가문 문장 (원형 링 + 교차 적뢰)
function drawThunderCrest(c, cx, cy, R, { stroke = CRIMSON_BRIGHT, core = GOLD_ACCENT, emissive = false } = {}) {
  c.save();
  c.strokeStyle = stroke;
  c.lineWidth = emissive ? 3.8 : 2.8;
  c.beginPath();
  c.arc(cx, cy, R, 0, PI * 2);
  c.stroke();

  if (!emissive) {
    c.strokeStyle = core;
    c.lineWidth = 1.4;
    c.beginPath();
    c.arc(cx, cy, R * 0.82, 0, PI * 2);
    c.stroke();
  }

  // 중앙 교차 번개 일섬 문양
  c.strokeStyle = emissive ? CRIMSON_GLOW : '#ff7b7b';
  c.lineWidth = emissive ? 3.6 : 2.6;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(cx - R * 0.58, cy - R * 0.42);
  c.lineTo(cx - R * 0.08, cy - R * 0.06);
  c.lineTo(cx - R * 0.22, cy + R * 0.14);
  c.lineTo(cx + R * 0.58, cy + R * 0.46);
  c.stroke();

  c.strokeStyle = emissive ? '#ff9494' : core;
  c.lineWidth = emissive ? 2.4 : 1.8;
  c.beginPath();
  c.moveTo(cx + R * 0.46, cy - R * 0.52);
  c.lineTo(cx + R * 0.04, cy - R * 0.02);
  c.lineTo(cx + R * 0.18, cy + R * 0.12);
  c.lineTo(cx - R * 0.46, cy + R * 0.52);
  c.stroke();
  c.restore();
}

// 공용 64x64 붉은 단풍/낙엽 파티클 텍스처 (하오리 + 머플러 공유)
let _leafTex = null;
function crimsonLeafTex() {
  if (_leafTex) return _leafTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  // 은은한 붉은 외곽 광채
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 28);
  gr.addColorStop(0, 'rgba(255,140,140,0.45)');
  gr.addColorStop(0.55, 'rgba(220,38,38,0.18)');
  gr.addColorStop(1, 'rgba(185,28,28,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);

  // 날렵한 검호 낙엽(단풍잎) 실루엣
  g.save();
  g.translate(32, 32);
  g.rotate(-0.35);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(0, -24);
  g.quadraticCurveTo(10, -10, 14, -12);
  g.quadraticCurveTo(10, 0, 18, 6);
  g.quadraticCurveTo(6, 10, 2, 20);
  g.lineTo(0, 25);
  g.lineTo(-2, 20);
  g.quadraticCurveTo(-6, 10, -18, 6);
  g.quadraticCurveTo(-10, 0, -14, -12);
  g.quadraticCurveTo(-10, -10, 0, -24);
  g.closePath();
  g.fill();
  // 중앙 잎맥
  g.strokeStyle = 'rgba(120,15,25,0.45)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, -18);
  g.lineTo(0, 20);
  g.stroke();
  g.restore();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_leafTex = shared(t));
}

// 공용 64x64 적뢰 불꽃 스파크 파티클 텍스처 (삿갓 legendFx)
let _sparkTex = null;
function crimsonSparkTex() {
  if (_sparkTex) return _sparkTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.24, 'rgba(255,155,145,0.92)');
  gr.addColorStop(0.58, 'rgba(239,68,68,0.42)');
  gr.addColorStop(1, 'rgba(185,28,28,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);

  // 4방향 날카로운 적뢰 십자 섬광
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    const rad = i % 2 === 0 ? 25 : 5.5;
    const x = 32 + cos(a) * rad;
    const y = 32 + sin(a) * rad;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_sparkTex = shared(t));
}

// 1-드로우콜 전설 파티클 효과 (legendFx.js 패턴 동일, 적뢰 낙엽 / 적뢰 스파크)
function makeSamuraiFx(root, char, part, mode, move = null) {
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

  const isLeaf = mode === 'leaf';
  const size = isLeaf ? 0.06 : 0.056;
  const cols = isLeaf
    ? [new THREE.Color('#ef4444'), new THREE.Color('#dc2626'), new THREE.Color('#ff7b7b')]
    : [new THREE.Color('#ff5a5f'), new THREE.Color('#ffb4a2'), new THREE.Color('#ef4444')];

  const mat = new THREE.PointsMaterial({
    map: isLeaf ? crimsonLeafTex() : crimsonSparkTex(),
    size,
    transparent: true,
    depthWrite: false,
    blending: isLeaf ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexColors: true,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.fx = true;
  pts.userData.fxKeep = true;
  pts.userData.myFade = true;
  pts.name = isLeaf ? 'samuraiLeafFx' : 'samuraiSparkFx';
  pts.onBeforeRender = (_, __, cam) => {
    mat.size = size * cam.projectionMatrix.elements[5];
  };
  root.add(pts);

  const [y0, h, R] = part === 'head' ? [-0.02, 0.34, 0.31] : [0.06, 0.9, 0.35];
  const cheer = part === 'body' && char?.group ? K.cheerWatch(char) : null;
  let hot = 0;

  const update = (t, dt = 0.016) => {
    const step = min(0.1, max(0, dt || 0.016));
    move?.(t, step);
    if (cheer?.()) hot = 1;
    hot = max(0, hot - step * 0.95);

    const dim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.14 : 1;
    const all = hot > 0.01 ? total : N;
    geo.setDrawRange(0, all);

    for (let i = 0; i < all; i++) {
      const extra = i >= N;
      const spd = (isLeaf ? 0.15 : 0.24) * (1 + (i % 4) * 0.14) * (extra ? 2.4 : 1);
      const u = (t * spd + i * 0.618034) % 1;
      const swirl = i * 2.39996 + t * (isLeaf ? -0.45 : 0.82) * (i % 2 ? 1 : -0.75);
      const rad = R * (0.82 + 0.26 * sin(i * 5.7 + t * 0.9));
      const y = isLeaf ? y0 + (1 - u) * h : y0 + u * h;

      P[i * 3] = sin(swirl) * rad + (isLeaf ? sin(t * 2.3 + i) * 0.04 : 0);
      P[i * 3 + 1] = y;
      P[i * 3 + 2] = cos(swirl) * rad;

      const c = cols[i % cols.length];
      const fade = min(1, sin(u * PI) * 1.4);
      const twinkle = isLeaf ? 0.8 + 0.2 * sin(t * 3.1 + i * 1.7) : 0.65 + 0.35 * sin(t * 6.5 + i * 2.3);
      C[i * 4] = c.r;
      C[i * 4 + 1] = c.g;
      C[i * 4 + 2] = c.b;
      C[i * 4 + 3] = min(1, fade * twinkle * (isLeaf ? 0.88 : 0.95) * (extra ? hot : 1) * dim);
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
   1. SAMURAI_OUTFIT — 칠흑 검호 하오리 (series_samurai, 전설)
   ═══════════════════════════════════════════════════════════════════════ */

function buildSamuraiBody() {
  const T = tailor({ size: 1024, seed: 411 });
  const { r } = T;
  const emissiveOps = [];

  // 1) 하카마(주름 치마바지) + 타비/조리 신발 (y: 0.015 .. 0.56)
  const hakamaProf = [
    [0.018, 0.236],
    [0.14, 0.232],
    [0.34, 0.214],
    [0.56, 0.194],
  ];
  const hakama = layer(T, {
    y0: 0.015,
    y1: 0.56,
    prof: hakamaProf,
    R: 0.194,
    color: OBSIDIAN_HAKAMA,
    cloth: 'twill',
    w: 360,
    h: 200,
    nu: 36,
    nv: 10,
    amp: 0.0085,
    fold: (a, y) => sin(a * 10 + 0.3) * ss(0.54, 0.08, y) * 0.85,
  });
  hakama.zone(0.015, 0.56, (c, x, y, w, h) => {
    // 하카마 먹빛 수직 음영 + 밑단 적뢰 붉은 실선
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(8,6,12,0.45)');
    gr.addColorStop(0.75, 'rgba(20,16,28,0.18)');
    gr.addColorStop(1, 'rgba(90,14,22,0.38)');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);

    // 칼주름 명암선
    for (let i = 0; i < 10; i++) {
      const px = x + ((i + 0.5) / 10) * w;
      c.strokeStyle = 'rgba(0,0,0,0.42)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(px, y);
      c.lineTo(px, y + h);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.08)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(px + 2.5, y);
      c.lineTo(px + 2.5, y + h);
      c.stroke();
    }
  });
  // 타비 버선 + 진홍 조리 끈
  hakama.zone(0.015, 0.072, (c, x, y, w, h) => {
    c.fillStyle = '#09090d';
    c.fillRect(x, y, w, h + 2);
    c.fillStyle = CRIMSON;
    c.fillRect(x, y + 3, w, 3.5);
    c.fillStyle = '#1f1612';
    c.fillRect(x, y + h * 0.68, w, h * 0.35);
  });

  // 2) 이너 기모노(나가깅) 상의 (y: 0.46 .. 0.96)
  const kimonoProf = [
    [0.46, 0.194],
    [0.64, 0.19],
    [0.8, 0.186],
    [0.92, 0.178],
  ];
  const kimono = layer(T, {
    y0: 0.46,
    y1: 0.96,
    prof: kimonoProf,
    R: 0.186,
    color: OBSIDIAN_KIMONO,
    cloth: 'twill',
    w: 300,
    h: 180,
    nu: 32,
    nv: 8,
    amp: 0.003,
    fold: (a, y) => sin(a * 6) * ss(0.88, 0.5, y) * 0.45,
  });
  // V자 속옷 깃(주반) + 좌우 겹침선 표현
  kimono.fill(
    [[-0.075, 0.96], [0.075, 0.96], [0, 0.72]],
    IVORY,
  );
  kimono.fill(
    [[-0.056, 0.96], [0.056, 0.96], [0, 0.76]],
    '#14121b',
  );
  // 기모노 교차 옷깃 입체 패널 (우전: 왼쪽 깃이 오른쪽 위로 겹침)
  kimono.panel(
    [[0.075, 0.955], [0.045, 0.955], [-0.036, 0.66], [-0.008, 0.66]],
    {
      color: '#1e1b26',
      cloth: 'twill',
      th: 0.004,
      out: 0.002,
      bev: 0.0018,
      stitch: 0.005,
      thread: 'rgba(220,38,38,0.65)',
      shade: 0.4,
      dens: 300,
      cut: 0.12,
    },
  );
  kimono.panel(
    [[-0.078, 0.955], [-0.044, 0.955], [0.042, 0.64], [0.012, 0.64]],
    {
      color: '#221d2a',
      cloth: 'twill',
      th: 0.0048,
      out: 0.0042,
      bev: 0.002,
      stitch: 0.005,
      thread: 'rgba(239,68,68,0.8)',
      shade: 0.45,
      dens: 300,
      cut: 0.12,
    },
  );

  // 3) 오비(허리띠) + 진홍 오비지메 매듭 끈 (y: 0.485 .. 0.595)
  T.grid(
    36,
    5,
    (u, v) => {
      const a = u * 2 * PI - PI;
      const prof = [
        [-1, 0],
        [-0.85, 0.01],
        [-0.35, 0.014],
        [0.35, 0.014],
        [0.85, 0.01],
        [1, 0],
      ][Math.round(v * 5)];
      const y = 0.54 + prof[0] * 0.052;
      const rr = max(hakama.surf(a, y), kimono.surf(a, y)) + 0.004 + prof[1];
      return turn(a, rr, y);
    },
    {
      w: 340,
      h: 52,
      paint(c, o) {
        CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#3a0c14', r);
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, 'rgba(185,28,28,0.45)');
        gr.addColorStop(0.5, 'rgba(40,8,14,0.3)');
        gr.addColorStop(1, 'rgba(140,18,28,0.5)');
        c.fillStyle = gr;
        c.fillRect(o.x, o.y, o.w, o.h);

        // 상·하 금실/진홍 테두리 + 반복 기하 마름모 자수
        c.fillStyle = GOLD_ACCENT;
        c.fillRect(o.x, o.y + 3, o.w, 2.2);
        c.fillRect(o.x, o.y + o.h - 5.2, o.w, 2.2);
        c.strokeStyle = 'rgba(239,68,68,0.75)';
        c.lineWidth = 1.4;
        const n = 22;
        const step = o.w / n;
        for (let i = 0; i < n; i++) {
          const cx = o.x + (i + 0.5) * step;
          const cy = o.y + o.h * 0.5;
          c.beginPath();
          c.moveTo(cx, cy - 10);
          c.lineTo(cx + step * 0.36, cy);
          c.lineTo(cx, cy + 10);
          c.lineTo(cx - step * 0.36, cy);
          c.closePath();
          c.stroke();
        }
      },
    },
  );
  hakama.ring(0.48, 0.59, 0.55);

  // 오비 중앙 진홍 오비지메 매듭 끈 + 금빛 오지메 구슬
  const obiCordPts = [];
  for (let i = 0; i <= 14; i++) {
    const a = -0.75 + (i / 14) * 1.5;
    obiCordPts.push(turn(a, 0.214, 0.54 + sin(a * 2) * 0.004));
  }
  T.solid(pipe(obiCordPts, 0.0055, 16, 5), CRIMSON_BRIGHT, { gloss: 0.45 });
  T.solid(new THREE.SphereGeometry(0.012, 8, 6), GOLD_ACCENT, {
    p: [0, 0.54, -0.218],
    s: [1.15, 0.85, 0.75],
    gloss: 0.95,
  });

  // 4) 외투 칠흑 검호 하오리 (앞이 시원하게 열리고 진홍 안감과 적뢰 문양이 빛나는 겉옷)
  const open = (y) => 0.24 + 0.16 * ss(0.86, 0.19, y);
  const fWave = folds(0.78, 0.2, 6, 11, 0.54);
  const haoriProf = [
    [0.19, 0.268],
    [0.34, 0.246],
    [0.54, 0.222],
    [0.74, 0.214],
    [0.84, 0.205],
  ];
  const haori = layer(T, {
    y0: 0.19,
    y1: 0.965,
    prof: haoriProf,
    R: 0.205,
    open,
    color: OBSIDIAN,
    cloth: 'twill',
    w: 620,
    h: 420,
    nu: 44,
    nv: 14,
    amp: 0.0105,
    fold: (a, y) => fWave(a, y) * 0.82,
  });
  const ho = haori.o;

  // 하오리 1024 아틀라스 베이킹: 칠흑 직조 + 먹빛 그라데이션 + 적뢰 번개 맥 + 등 문장
  haori.zone(0.19, 0.965, (c, x, y, w, h) => {
    // 칠흑 수묵 그라데이션 (어깨 깊은 칠흑 → 밑단 짙은 적흑)
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(8,7,12,0.72)');
    gr.addColorStop(0.58, 'rgba(18,14,26,0.22)');
    gr.addColorStop(0.86, 'rgba(88,12,20,0.44)');
    gr.addColorStop(1, 'rgba(153,27,27,0.62)');
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);

    // 미세한 비단 광택 세로 결
    for (const [u, bw, a] of [[0.2, 26, 0.09], [0.5, 34, 0.11], [0.8, 26, 0.09]]) {
      const sg = c.createLinearGradient(x + w * u - bw, 0, x + w * u + bw, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, `rgba(220,210,235,${a})`);
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sg;
      c.fillRect(x + w * u - bw, y, bw * 2, h);
    }

    // 적뢰(붉은 번개) 문양 — 하단과 옆면, 등쪽을 가로지르는 날카로운 전격
    const bolts = [
      [0.1, 0.95, 0.22, 0.56],
      [0.24, 0.98, 0.33, 0.64],
      [0.42, 0.96, 0.48, 0.62],
      [0.58, 0.96, 0.52, 0.62],
      [0.76, 0.98, 0.67, 0.64],
      [0.9, 0.95, 0.78, 0.56],
    ];
    for (const [u0, v0, u1, v1] of bolts) {
      const seedSnap = r();
      const bx0 = x + w * u0;
      const by0 = y + h * v0;
      const bx1 = x + w * u1;
      const by1 = y + h * v1;
      // 붉은 후광 + 코어
      drawLightning(c, bx0, by0, bx1, by1, r, { color: 'rgba(239,68,68,0.55)', lw: 4.5, branches: 2 });
      drawLightning(c, bx0, by0, bx1, by1, r, { color: '#ff8a8a', lw: 1.8, branches: 1 });
      emissiveOps.push((ec) => {
        const er = () => {
          let s = Math.sin(seedSnap * 1234.5 + bx0) * 43758.5453;
          return s - Math.floor(s);
        };
        drawLightning(ec, bx0, by0, bx1, by1, er, { color: CRIMSON_GLOW, lw: 3.4, branches: 1 });
      });
    }

    // 등 중앙 천뢰일섬 가문 문장 (u = 0.5 가 정중앙 등 +z)
    const cx = x + w * 0.5;
    const cy = y + h * 0.32;
    drawThunderCrest(c, cx, cy, 44, { stroke: CRIMSON_BRIGHT, core: GOLD_ACCENT, emissive: false });
    emissiveOps.push((ec) => {
      drawThunderCrest(ec, cx, cy, 44, { stroke: CRIMSON_GLOW, core: '#ff8080', emissive: true });
    });
  });

  // 하오리 밑단 적뢰·금빛 이중 트림
  haori.zone(0.19, 0.245, (c, x, y, w, h) => {
    c.fillStyle = CRIMSON;
    c.fillRect(x, y + h - 9, w, 9);
    c.fillStyle = GOLD_ACCENT;
    c.fillRect(x, y + h - 12, w, 2.2);
    c.fillStyle = CRIMSON_BRIGHT;
    c.fillRect(x, y + 2, w, 2.5);
    emissiveOps.push((ec) => {
      ec.fillStyle = CRIMSON_GLOW;
      ec.fillRect(x, y + h - 8, w, 5.5);
      ec.fillRect(x, y + 2, w, 2.8);
    });
  });

  // 하오리 진홍 안감 (앞트임과 밑단 안쪽에서 강렬하게 비치는 붉은 실크)
  T.grid(
    24,
    4,
    (u, v) => {
      const y = 0.194 + v * 0.72;
      const a = open(y) + (2 * PI - 2 * open(y)) * u;
      return turn(a, haori.surf(a, y) - 0.0085, y);
    },
    {
      w: 90,
      h: 90,
      flip: true,
      paint(c, k) {
        const d = c.createLinearGradient(0, k.y, 0, k.y + k.h);
        d.addColorStop(0, CRIMSON_DEEP);
        d.addColorStop(0.65, CRIMSON);
        d.addColorStop(1, CRIMSON_BRIGHT);
        c.fillStyle = d;
        c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2);
      },
    },
  );

  // 하오리 앞트임 양쪽 입체 라펠(깃) + 적뢰 파이핑
  both((s) => {
    const edgeX = (y, d) => s * (open(y) * R0 + d);
    const ys = [0.955, 0.8, 0.64, 0.48, 0.32, 0.198];
    const pts = [
      ...ys.map((y) => [edgeX(y, -0.003), y]),
      ...[...ys].reverse().map((y) => [edgeX(y, 0.024), y]),
    ];
    haori.panel(pts, {
      color: '#14121b',
      cloth: 'twill',
      th: 0.0052,
      out: 0.0035,
      bev: 0.0022,
      stitch: 0.006,
      thread: 'rgba(239,68,68,0.85)',
      shade: 0.5,
      dens: 300,
      cut: 0.12,
      draw(c, px, py, o) {
        // 라펠 안쪽 가장자리 진홍 파이핑 라인
        c.strokeStyle = CRIMSON_BRIGHT;
        c.lineWidth = 3.0;
        c.beginPath();
        ys.forEach((y, i) => {
          const lx = px(edgeX(y, 0.002));
          const ly = py(y);
          if (i === 0) c.moveTo(lx, ly);
          else c.lineTo(lx, ly);
        });
        c.stroke();
        emissiveOps.push((ec) => {
          ec.strokeStyle = CRIMSON_GLOW;
          ec.lineWidth = 2.6;
          ec.beginPath();
          ys.forEach((y, i) => {
            const lx = px(edgeX(y, 0.002));
            const ly = py(y);
            if (i === 0) ec.moveTo(lx, ly);
            else ec.lineTo(lx, ly);
          });
          ec.stroke();
        });
      },
    });
  });

  // 5) 가슴 앞 진홍 하오리히모(겉옷 매듭 끈) + 금빛 끝장식
  T.solid(
    pipe(
      [
        [-0.068, 0.77, -0.205],
        [-0.032, 0.752, -0.222],
        [0, 0.756, -0.226],
        [0.032, 0.752, -0.222],
        [0.068, 0.77, -0.205],
      ],
      0.0048,
      14,
      5,
    ),
    CRIMSON_BRIGHT,
    { gloss: 0.5 },
  );
  // 중앙 매듭 + 양쪽 작은 술
  T.solid(new THREE.SphereGeometry(0.011, 8, 6), CRIMSON, {
    p: [0, 0.756, -0.227],
    s: [1.3, 0.85, 0.7],
    gloss: 0.5,
  });
  both((s) => {
    T.solid(new THREE.ConeGeometry(0.007, 0.026, 6), CRIMSON_BRIGHT, {
      p: [s * 0.014, 0.735, -0.224],
      r: [0.1, 0, s * 0.28],
      gloss: 0.45,
    });
    T.solid(new THREE.SphereGeometry(0.0065, 6, 5), GOLD_ACCENT, {
      p: [s * 0.068, 0.77, -0.208],
      gloss: 0.95,
    });
  });

  const B = T.done();
  glow(T, B.mesh.body, 0.55, (ec) => {
    for (const fn of emissiveOps) fn(ec);
    // 밑단 은은한 적뢰 잔광
    ec.fillStyle = 'rgba(239,68,68,0.28)';
    ec.fillRect(ho.x, ho.y + ho.h - 10, ho.w, 8);
  });
  return B;
}

export const SAMURAI_OUTFIT = {
  id: 'series_samurai',
  name: '칠흑 검호 하오리',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'samuraiOutfitRoot';

    // 1) 정적 칠흑 검호 하오리 본체 (1 draw call)
    const M = once(buildSamuraiBody).mesh;
    M.body.name = 'samuraiHaori';
    group.add(M.body);

    // 2) 은은한 1-드로우콜 붉은 낙엽 legendFx + 적뢰 발광 맥동
    let flare = 0;
    const fx = makeSamuraiFx(group, char, 'body', 'leaf', (t, dt) => {
      flare = max(0, flare - dt * 1.35);
      // 평소 은은한 적뢰 맥동, 득점/퍼펙트/스매시 시 강렬한 번개 섬광
      const pulse = sin(t * 2.7) * 0.14 + (flare > 0.05 ? abs(sin(t * 28)) * 0.55 * flare : 0);
      M.body.material.emissiveIntensity = 0.48 + pulse + flare * 1.15;
    });

    const react = (kind, n) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
      fx.react(kind, n);
    };

    return { group, update: fx.update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. SAMURAI_HAT — 적뢰 삿갓 (series_samurai, 전설)
   ═══════════════════════════════════════════════════════════════════════ */

function buildSamuraiKasa() {
  const T = tailor({ size: 512, seed: 412, dens: 400 });
  const { r } = T;
  const emissiveOps = [];

  // 머리 반지름 0.16, 정면 -z. rx = +0.22로 앞쪽(-z)을 살짝 들어올려 얼굴/눈이 또렷하게 보이게 배치
  tilted(T, [0, 0.088, 0.014], [0.22, 0, 0], () => {
    const kasaR = (v) => 0.345 * (1 - v) + 0.014 * v + 0.022 * sin(v * PI);
    const kasaY = (v) => 0.008 + 0.186 * Math.pow(v, 0.88);

    // 1) 바깥 검은 대나무 삿갓 본체 (512 베이크 대나무 직조 텍스처)
    T.grid(
      44,
      10,
      (u, v) => {
        const a = u * 2 * PI - PI;
        const rad = kasaR(v);
        const y = kasaY(v) - (v < 0.12 ? (0.12 - v) * 0.04 : 0);
        return turn(a, rad, y);
      },
      {
        ...H,
        w: 360,
        h: 200,
        edge: 0.9,
        paint(c, o) {
          // 옻칠한 검은 대나무 베이스
          const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
          gr.addColorStop(0, '#0c0b10');
          gr.addColorStop(0.55, '#191722');
          gr.addColorStop(0.88, '#141118');
          gr.addColorStop(1, '#290c12');
          c.fillStyle = gr;
          c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);

          // 동심원 대나무 엮임 가로 결
          const rows = 18;
          const rh = o.h / rows;
          for (let j = 0; j < rows; j++) {
            const ry = o.y + j * rh;
            c.fillStyle = j % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.22)';
            c.fillRect(o.x, ry, o.w, rh * 0.45);
            c.strokeStyle = 'rgba(0,0,0,0.45)';
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(o.x, ry);
            c.lineTo(o.x + o.w, ry);
            c.stroke();
          }

          // 방사형 대나무 살대(세로 줄) + 바둑판 교차 음영
          const cols = 32;
          const cw = o.w / cols;
          for (let i = 0; i < cols; i++) {
            const rx = o.x + i * cw;
            c.strokeStyle = i % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.48)';
            c.lineWidth = i % 4 === 0 ? 1.8 : 1.0;
            c.beginPath();
            c.moveTo(rx, o.y);
            c.lineTo(rx, o.y + o.h);
            c.stroke();
          }

          // 가장자리 진홍 옻칠 테두리 + 금선 + 적뢰 지그재그 문양
          const rimY = o.y + o.h - 24;
          c.fillStyle = CRIMSON_DEEP;
          c.fillRect(o.x, rimY, o.w, 24);
          c.fillStyle = CRIMSON_BRIGHT;
          c.fillRect(o.x, o.y + o.h - 7, o.w, 6);
          c.fillStyle = GOLD_ACCENT;
          c.fillRect(o.x, rimY, o.w, 2.2);

          // 테두리 위 번개 지그재그
          c.strokeStyle = '#ff7b7b';
          c.lineWidth = 1.6;
          c.beginPath();
          const zig = 24;
          for (let i = 0; i <= zig; i++) {
            const zx = o.x + (i / zig) * o.w;
            const zy = rimY + 11 + (i % 2 ? -5 : 5);
            if (i === 0) c.moveTo(zx, zy);
            else c.lineTo(zx, zy);
          }
          c.stroke();

          // 삿갓 중단에 은은한 적뢰 줄기 4개
          for (let i = 0; i < 4; i++) {
            const sx = o.x + ((i + 0.5) / 4) * o.w;
            drawLightning(c, sx, o.y + o.h - 24, sx + (i % 2 ? 18 : -18), o.y + o.h * 0.34, r, {
              color: 'rgba(239,68,68,0.68)',
              lw: 2.0,
              branches: 1,
            });
          }

          emissiveOps.push((ec) => {
            ec.fillStyle = CRIMSON_GLOW;
            ec.fillRect(o.x, o.y + o.h - 6.5, o.w, 4.5);
            ec.strokeStyle = '#ff6b6b';
            ec.lineWidth = 1.8;
            ec.beginPath();
            for (let i = 0; i <= zig; i++) {
              const zx = o.x + (i / zig) * o.w;
              const zy = rimY + 11 + (i % 2 ? -5 : 5);
              if (i === 0) ec.moveTo(zx, zy);
              else ec.lineTo(zx, zy);
            }
            ec.stroke();
          });
        },
      },
    );

    // 2) 삿갓 안쪽면 (깊은 진홍 옻칠 대나무 + 방사형 살대)
    T.grid(
      36,
      5,
      (u, v) => {
        const a = u * 2 * PI - PI;
        const rad = kasaR(v) - 0.004;
        const y = kasaY(v) - 0.009 - (v < 0.12 ? (0.12 - v) * 0.04 : 0);
        return turn(a, rad, y);
      },
      {
        ...H,
        w: 220,
        h: 96,
        flip: true,
        edge: 1.0,
        paint(c, o) {
          const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
          gr.addColorStop(0, '#2a070d');
          gr.addColorStop(0.6, '#5c0e19');
          gr.addColorStop(1, '#8c1622');
          c.fillStyle = gr;
          c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
          // 안쪽 방사형 대나무 살대
          c.strokeStyle = 'rgba(0,0,0,0.35)';
          c.lineWidth = 1.2;
          for (let i = 0; i < 24; i++) {
            const rx = o.x + (i / 24) * o.w;
            c.beginPath();
            c.moveTo(rx, o.y);
            c.lineTo(rx, o.y + o.h);
            c.stroke();
          }
        },
      },
    );

    // 3) 삿갓 최외곽 옻칠 림(테두리) + 정수리 장식 캡
    T.solid(new THREE.TorusGeometry(0.344, 0.0075, 5, 44), '#17141d', {
      ...H,
      p: [0, 0.002, 0],
      r: [PI / 2, 0, 0],
      gloss: 0.65,
    });
    T.solid(new THREE.ConeGeometry(0.036, 0.028, 12), '#1a1622', {
      ...H,
      p: [0, 0.204, 0],
      gloss: 0.85,
    });
    T.solid(new THREE.TorusGeometry(0.033, 0.0045, 5, 16), GOLD_ACCENT, {
      ...H,
      p: [0, 0.191, 0],
      r: [PI / 2, 0, 0],
      gloss: 0.95,
    });

    // 4) 안쪽 머리 고정 테(고토쿠)
    T.grid(
      24,
      2,
      (u, v) => turn(u * 2 * PI - PI, 0.152 - v * 0.004, -0.005 + v * 0.042),
      {
        ...H,
        w: 140,
        h: 22,
        paint(c, o) {
          c.fillStyle = '#241418';
          c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
        },
      },
    );
  });

  // 5) 양쪽 진홍 턱끈 + 매듭 + 붉은 술 태슬 (얼굴 양옆을 우아하게 감싸며 시야 방해 없음)
  both((s) => {
    // 삿갓 안쪽에서 양 볼 바깥쪽을 따라 내려오는 진홍 끈
    T.solid(
      pipe(
        [
          [s * 0.158, 0.095, 0.005],
          [s * 0.172, 0.02, -0.012],
          [s * 0.165, -0.058, -0.028],
          [s * 0.142, -0.125, -0.035],
        ],
        0.0046,
        12,
        5,
      ),
      CRIMSON_BRIGHT,
      { ...H, gloss: 0.45 },
    );
    // 매듭 금빛 구슬 + 붉은 태슬 술
    T.solid(new THREE.SphereGeometry(0.0095, 7, 6), GOLD_ACCENT, {
      ...H,
      p: [s * 0.142, -0.128, -0.035],
      gloss: 0.95,
    });
    T.solid(new THREE.ConeGeometry(0.012, 0.048, 7), CRIMSON, {
      ...H,
      p: [s * 0.142, -0.158, -0.035],
      r: [0.06, 0, -s * 0.08],
      gloss: 0.4,
    });
  });

  const B = T.done();
  glow(T, B.mesh.head, 0.48, (ec) => {
    for (const fn of emissiveOps) fn(ec);
  });
  return B;
}

export const SAMURAI_HAT = {
  id: 'series_samurai',
  name: '적뢰 삿갓',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'samuraiKasaRoot';

    // 1) 정적 검은 대나무 삿갓 + 진홍 태슬 (1 draw call)
    const M = once(buildSamuraiKasa).mesh;
    M.head.name = 'samuraiKasa';
    group.add(M.head);

    // 2) 1-드로우콜 적뢰 스파크 legendFx + 반응 버스트
    let burst = 0;
    const fx = makeSamuraiFx(group, char, 'head', 'spark', (t, dt) => {
      burst = max(0, burst - dt * 1.45);
      const crackle = burst > 0.05 ? abs(sin(t * 32)) * 0.65 * burst : 0;
      M.head.material.emissiveIntensity = 0.46 + sin(t * 2.9) * 0.14 + burst * 1.1 + crackle;
    });

    const react = (kind, n) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') burst = 1;
      fx.react(kind, n);
    };

    return { group, update: fx.update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. SAMURAI_ACC — 적뢰 검호 머플러 (series_samurai, 전설, attach: 'body')
   ═══════════════════════════════════════════════════════════════════════ */

// 공용 512x256 진홍 수묵화 머플러 텍스처 + 발광맵 (shared 캐시)
let _scarfTexPair = null;
function getScarfTextures() {
  if (_scarfTexPair) return _scarfTexPair;

  const W = 512;
  const Hh = 256;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = Hh;
  const c = cv.getContext('2d');

  // 수묵 진홍 그라데이션 (목 쪽 짙은 진홍 → 꼬리 끝 먹빛 수묵 번짐)
  const gr = c.createLinearGradient(0, 0, 0, Hh);
  gr.addColorStop(0, '#991b1b');
  gr.addColorStop(0.42, '#dc2626');
  gr.addColorStop(0.76, '#7f1d1d');
  gr.addColorStop(0.92, '#2a080f');
  gr.addColorStop(1, '#12060a');
  c.fillStyle = gr;
  c.fillRect(0, 0, W, Hh);

  // 비단 직조 결
  c.strokeStyle = 'rgba(255,255,255,0.06)';
  c.lineWidth = 1;
  for (let i = -Hh; i < W; i += 5) {
    c.beginPath();
    c.moveTo(i, Hh);
    c.lineTo(i + Hh, 0);
    c.stroke();
  }

  // 수묵 붓터치(먹번짐) 스트로크
  for (let i = 0; i < 16; i++) {
    const sx = (i / 16) * W;
    const sw = 18 + (i % 4) * 14;
    const sy = Hh * (0.45 + (i % 3) * 0.14);
    const ink = c.createLinearGradient(0, sy, 0, Hh);
    ink.addColorStop(0, 'rgba(15,6,10,0)');
    ink.addColorStop(0.5, 'rgba(18,5,10,0.48)');
    ink.addColorStop(1, 'rgba(10,4,8,0.85)');
    c.fillStyle = ink;
    c.fillRect(sx, sy, sw, Hh - sy);
  }

  // 양쪽 가장자리 금·적뢰 가느다란 테두리선
  c.fillStyle = 'rgba(217,164,65,0.75)';
  c.fillRect(8, 0, 4, Hh);
  c.fillRect(W - 12, 0, 4, Hh);

  // 발광맵 (256x128) — 은은한 적뢰 전격 줄기
  const ecv = document.createElement('canvas');
  ecv.width = 256;
  ecv.height = 128;
  const ec = ecv.getContext('2d');
  ec.fillStyle = '#000';
  ec.fillRect(0, 0, 256, 128);
  ec.scale(0.5, 0.5);

  let sVal = 71;
  const prng = () => {
    sVal = (sVal * 16807) % 2147483647;
    return (sVal - 1) / 2147483646;
  };
  for (const [x0, y0, x1, y1] of [
    [90, 20, 145, 225],
    [255, 10, 230, 235],
    [410, 25, 365, 220],
  ]) {
    drawLightning(c, x0, y0, x1, y1, prng, { color: 'rgba(255,140,140,0.65)', lw: 2.2, branches: 1 });
    drawLightning(ec, x0, y0, x1, y1, prng, { color: CRIMSON_GLOW, lw: 3.2, branches: 1 });
  }
  ec.fillStyle = 'rgba(239,68,68,0.5)';
  ec.fillRect(8, 0, 4, Hh);
  ec.fillRect(W - 12, 0, 4, Hh);

  const map = shared(new THREE.CanvasTexture(cv));
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = shared(new THREE.CanvasTexture(ecv));
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return (_scarfTexPair = { map, emissiveMap });
}

// 공용 목 감싸는 머플러 칼라 + 뒤 매듭 지오메트리 (1 draw call, shared 캐시)
let _scarfCollarGeo = null;
function getScarfCollarGeo() {
  if (_scarfCollarGeo) return _scarfCollarGeo;
  const parts = [];

  // 목 둘레를 두 겹으로 감싸는 풍성한 머플러 링 (y: 0.875..0.955, 얼굴/턱 아래에 깔끔하게 안착)
  const makeWrap = (yMid, halfH, rBase, twist) => {
    const nu = 32;
    const nv = 6;
    const P = [];
    const U = [];
    const I = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const bulge = sin(v * PI);
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const a = u * 2 * PI - PI;
        const y = yMid + (v - 0.5) * 2 * halfH + sin(a * 2 + twist) * 0.008;
        const rad = rBase + bulge * 0.022 + sin(a * 3 + twist) * 0.006;
        const [px, py, pz] = turn(a, rad, y);
        P.push(px, py, pz);
        U.push(u, v);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i;
        const b = a + 1;
        const c = a + nu + 1;
        const d = c + 1;
        I.push(a, d, b, a, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    return toCreasedNormals(g.toNonIndexed(), 1.1);
  };

  parts.push(makeWrap(0.925, 0.036, 0.168, 0.4));
  parts.push(makeWrap(0.892, 0.032, 0.184, 2.1));

  // 등 뒤(+z) 머플러 매듭 덩어리
  const knot = new THREE.SphereGeometry(0.044, 10, 8);
  knot.scale(1.18, 0.85, 0.78);
  knot.translate(0.015, 0.895, 0.198);
  const kn = toCreasedNormals(knot.toNonIndexed(), 1.0);
  knot.dispose();
  parts.push(kn);

  const merged = mergeVertices(mergeGeometries(parts, false), 1e-5);
  for (const p of parts) p.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return (_scarfCollarGeo = shared(merged));
}

// 등 뒤(+z)로 길게 나부끼는 2가닥 머플러 꼬리 템플릿 (basePos + 메타데이터 캐시)
let _scarfTailTemplate = null;
function getScarfTailTemplate() {
  if (_scarfTailTemplate) return _scarfTailTemplate;

  const specs = [
    // 메인 긴 꼬리 (등 중앙~오른쪽으로 길게 흐름)
    { nx: 4, ny: 14, xOff: 0.012, yStart: 0.895, zStart: 0.21, len: 0.68, w0: 0.056, w1: 0.095, driftX: 0.055, driftZ: 0.19, phase: 0 },
    // 보조 짧은 꼬리 (왼쪽으로 살짝 갈라지며 겹쳐 나부낌)
    { nx: 3, ny: 12, xOff: -0.024, yStart: 0.888, zStart: 0.202, len: 0.52, w0: 0.046, w1: 0.076, driftX: -0.068, driftZ: 0.145, phase: 1.45 },
  ];

  const P = [];
  const U = [];
  const I = [];
  const meta = []; // [v(0..1), phase, sideSign] per vertex
  let vBase = 0;

  for (const sp of specs) {
    for (let j = 0; j <= sp.ny; j++) {
      const v = j / sp.ny; // 0 = 매듭(고정), 1 = 끝단(가장 크게 나부낌)
      const hw = (sp.w0 + (sp.w1 - sp.w0) * Math.pow(v, 0.85)) * 0.5;
      // 끝단 V자 제비꼬리 느낌의 미세한 갈라짐
      const yCenter = sp.yStart - v * sp.len;
      const zCenter = sp.zStart + sp.driftZ * Math.pow(v, 0.92);
      const xCenter = sp.xOff + sp.driftX * v;

      for (let i = 0; i <= sp.nx; i++) {
        const u = i / sp.nx; // 0..1 좌우
        const sx = u * 2 - 1; // -1..1
        const edgeCurl = -abs(sx) * 0.012 * v;
        const notch = v > 0.85 ? (1 - abs(sx)) * 0.024 * ((v - 0.85) / 0.15) : 0;
        P.push(
          xCenter + sx * hw,
          yCenter + notch,
          zCenter + edgeCurl,
        );
        U.push(u, 1 - v);
        meta.push(v, sp.phase, sx);
      }
    }

    const row = sp.nx + 1;
    for (let j = 0; j < sp.ny; j++) {
      for (let i = 0; i < sp.nx; i++) {
        const a = vBase + j * row + i;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        I.push(a, b, d, a, d, c);
      }
    }
    vBase += (sp.ny + 1) * (sp.nx + 1);
  }

  _scarfTailTemplate = {
    basePos: new Float32Array(P),
    uv: new Float32Array(U),
    index: I,
    meta: new Float32Array(meta),
  };
  return _scarfTailTemplate;
}

// 머플러 뒤(+z) 1-드로우콜 붉은 낙엽 궤적 파티클
function makeScarfLeafTrail(parent) {
  const N = 8;
  const MORE = 8;
  const total = N + MORE;
  const P = new Float32Array(total * 3);
  const C = new Float32Array(total * 4);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3);
  const ca = new THREE.BufferAttribute(C, 4);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);

  const size = 0.052;
  const mat = new THREE.PointsMaterial({
    map: crimsonLeafTex(),
    size,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.myFade = true;
  pts.userData.fx = true;
  pts.userData.fxKeep = true;
  pts.name = 'samuraiScarfLeafTrail';
  pts.onBeforeRender = (_, __, cam) => {
    mat.size = size * cam.projectionMatrix.elements[5];
  };
  parent.add(pts);

  const cols = [new THREE.Color('#ef4444'), new THREE.Color('#b91c1c'), new THREE.Color('#ff8080')];

  return {
    pts,
    update(t, fpK, flare) {
      const count = flare > 0.04 ? total : N;
      geo.setDrawRange(0, count);
      for (let i = 0; i < count; i++) {
        const extra = i >= N;
        const u = (t * (0.24 + (i % 4) * 0.045) * (extra ? 1.9 : 1) + i * 0.371) % 1;
        // 등 뒤(+z) 머플러 끝단을 따라 바람에 흩날리며 떨어지는 낙엽 궤적
        const swayX = sin(t * 2.6 + i * 1.9 + u * 4.5) * (0.06 + u * 0.14);
        const driftZ = 0.24 + u * 0.36 + cos(t * 2.1 + i) * 0.03;
        const y = 0.86 - u * 0.78 + sin(t * 3.2 + i) * 0.025;

        P[i * 3] = swayX + (i % 2 ? 0.03 : -0.03);
        P[i * 3 + 1] = y;
        P[i * 3 + 2] = driftZ;

        const c = cols[i % cols.length];
        const fade = min(1, sin(u * PI) * 1.45);
        C[i * 4] = c.r;
        C[i * 4 + 1] = c.g;
        C[i * 4 + 2] = c.b;
        C[i * 4 + 3] = min(1, fade * (0.84 + flare * 0.16) * (extra ? flare : 1) * fpK);
      }
      pa.needsUpdate = ca.needsUpdate = true;
    },
  };
}

export const SAMURAI_ACC = {
  id: 'series_samurai',
  name: '적뢰 검호 머플러',
  grade: 'legend',
  attach: 'body',
  build(char) {
    const group = new THREE.Group();
    group.name = 'samuraiScarfRoot';

    const { map, emissiveMap } = getScarfTextures();

    // 1) 목을 감싸는 진홍 수묵 칼라 + 뒤 매듭 (1 draw call)
    const collarMat = new THREE.MeshLambertMaterial({
      map,
      emissive: '#ffffff',
      emissiveMap,
      emissiveIntensity: 0.42,
    });
    const collarMesh = new THREE.Mesh(getScarfCollarGeo(), collarMat);
    collarMesh.castShadow = true;
    collarMesh.name = 'samuraiScarfCollar';
    group.add(collarMesh);

    // 2) 등 뒤(+z)로 길게 나부끼는 2가닥 수묵 머플러 꼬리 (1 draw call, 정점 바람 파동 애니메이션)
    const tpl = getScarfTailTemplate();
    const tailGeo = new THREE.BufferGeometry();
    const tailPos = new Float32Array(tpl.basePos);
    const posAttr = new THREE.BufferAttribute(tailPos, 3);
    tailGeo.setAttribute('position', posAttr);
    tailGeo.setAttribute('uv', new THREE.BufferAttribute(tpl.uv, 2));
    tailGeo.setIndex(tpl.index);
    tailGeo.computeVertexNormals();

    const tailMat = new THREE.MeshLambertMaterial({
      map,
      emissive: '#ffffff',
      emissiveMap,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.96,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    tailMat.userData.baseOp = 0.96;

    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.castShadow = true;
    tailMesh.frustumCulled = false;
    tailMesh.userData.myFade = true;
    tailMesh.name = 'samuraiScarfTail';
    group.add(tailMesh);

    // 3) 은은한 1-드로우콜 붉은 낙엽 궤적 파티클 (뒤쪽 +z)
    const trail = makeScarfLeafTrail(group);

    // 상태
    const cheer = char?.group ? K.cheerWatch(char) : null;
    let firstPerson = false;
    let flare = 0;

    const getFpFactor = () => {
      if (firstPerson) return 0.14;
      const op = [].concat(char?.opacity?.() ?? 1)[0];
      return op < 1 ? 0.14 : 1;
    };

    const applyFpOpacity = () => {
      const fpK = getFpFactor();
      tailMat.opacity = fpK < 0.5 ? 0.14 : 0.96;
      tailMat.depthWrite = fpK >= 0.5;
    };

    const setFirstPerson = (isMe) => {
      firstPerson = !!isMe;
      applyFpOpacity();
    };

    const react = (kind) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
    };

    const basePos = tpl.basePos;
    const meta = tpl.meta;
    const vCount = basePos.length / 3;

    const update = (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0.016));
      if (cheer?.()) flare = 1;
      flare = max(0, flare - step * 1.25);

      // 바람에 흩날리는 머플러 꼬리 정점 웨이브 (react 시 강풍 펄럭임)
      const windSpeed = 3.4 + flare * 3.8;
      const windAmp = 1 + flare * 0.75;
      for (let i = 0; i < vCount; i++) {
        const v = meta[i * 3];
        const phase = meta[i * 3 + 1];
        const sx = meta[i * 3 + 2];
        const w = v * v; // 매듭(v=0)은 고정, 꼬리 끝(v=1)으로 갈수록 크게 나부낌
        const wave1 = sin(t * windSpeed - v * 5.2 + phase);
        const wave2 = cos(t * (windSpeed * 0.68) - v * 3.4 + phase * 1.7);

        tailPos[i * 3] = basePos[i * 3] + wave1 * 0.048 * w * windAmp + wave2 * 0.016 * v;
        tailPos[i * 3 + 1] = basePos[i * 3 + 1] + abs(wave1) * 0.024 * w * windAmp;
        tailPos[i * 3 + 2] = basePos[i * 3 + 2] + (wave2 * 0.042 + 0.022 * flare) * w * windAmp + sx * wave1 * 0.012 * v;
      }
      posAttr.needsUpdate = true;
      tailGeo.computeVertexNormals();

      // 적뢰 문양 은은한 발광 맥동
      const glowK = 0.42 + sin(t * 2.5) * 0.12 + flare * 1.1;
      collarMat.emissiveIntensity = glowK;
      tailMat.emissiveIntensity = glowK + 0.05;

      applyFpOpacity();
      trail.update(t, getFpFactor(), flare);
    };

    return { group, update, react, setFirstPerson };
  },
};
