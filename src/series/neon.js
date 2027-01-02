// 🌃 네온 러시 시리즈 코스메틱 (Phase 2): 사이버 네온 라이더 재킷(전설) · 네온 라이더 캡(고급) · 사이버 네온 선글라스(전설)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리 아틀라스, 정적 메시 병합, shared/once 캐싱, 풀세트 <= 12 draw calls & <= 18k tris
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../util.js';
import { OUTFIT_KIT as K, envCube } from '../outfits.js';
import { CLOTH, R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { belt, both, layer, legs, mir, pipe } from '../games/residents/fine/kit.js';
import { glow, once, tilted } from '../games/npc/fine/parts.js';

const { sin, cos, PI, max, min, abs } = Math;
const HR = 0.16;
const H = { to: 'head' };

// ── 네온 러시 팔레트 (smashCutNeon.js 통일 톤) ──
const VIOLET_DEEP = '#160d2d';
const VIOLET_MID = '#231648';
const VIOLET_DARK = '#0f0920';
const PINK_NEON = '#ff38b8';
const PINK_HI = '#ff96e0';
const CYAN_NEON = '#42f0ff';
const CYAN_HI = '#b4fbff';
const CHROME = '#cddaf0';
const GUNMETAL = '#342954';

// ── 공용 지오메트리 정규화·병합 도우미 ──
function prepGeo(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], color = null, crease = 0.55 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const sc = Array.isArray(s) ? s : [s, s, s];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(sc[0], sc[1], sc[2]),
  );
  g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  }
  g = toCreasedNormals(g, crease);
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (color != null) {
    const col = new THREE.Color(color);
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

// ── 공용 64x64 디지털 픽셀 네온 파티클 텍스처 (1회 생성 캐시) ──
let _pixelTex = null;
function pixelTex() {
  if (_pixelTex) return _pixelTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  // 부드러운 네온 광채 + 선명한 디지털 픽셀 코어
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.42, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);

  g.fillStyle = '#ffffff';
  g.fillRect(20, 20, 24, 24);
  g.fillStyle = 'rgba(255,255,255,0.72)';
  g.fillRect(14, 26, 5, 12);
  g.fillRect(45, 26, 5, 12);
  g.fillRect(26, 14, 12, 5);
  g.fillRect(26, 45, 12, 5);

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_pixelTex = shared(t));
}

// ── 1-드로우콜 핑크/시안 디지털 픽셀 legendFx ──
function neonPixelFx(root, char) {
  const N = 9, MORE = 9, total = N + MORE;
  const P = new Float32Array(total * 3);
  const C = new Float32Array(total * 4);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3);
  const ca = new THREE.BufferAttribute(C, 4);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);

  const size = 0.054;
  const mat = new THREE.PointsMaterial({
    map: pixelTex(),
    size,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'neonPixelFx';
  pts.userData.fx = true;
  pts.userData.fxKeep = true;
  pts.onBeforeRender = (_, __, cam) => {
    mat.size = size * cam.projectionMatrix.elements[5];
  };
  root.add(pts);

  const cols = [new THREE.Color(PINK_NEON), new THREE.Color(CYAN_NEON), new THREE.Color(PINK_HI)];
  const cheer = char?.group ? K.cheerWatch(char) : null;
  let hot = 0;

  return {
    update(t, dt = 0.016) {
      const step = min(0.1, max(0, dt || 0.016));
      if (cheer?.()) hot = 1;
      hot = max(0, hot - step * 0.95);
      const dim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.12 : 1;
      const all = hot > 0 ? total : N;
      geo.setDrawRange(0, all);

      for (let i = 0; i < all; i++) {
        const extra = i >= N;
        const speed = 0.2 * (1 + (i % 4) * 0.15) * (extra ? 2.6 : 1);
        const u = (t * speed + i * 0.6180339) % 1;
        const a = i * 2.39996 + t * (i % 2 ? 0.42 : -0.34);
        const r = 0.32 + 0.06 * sin(i * 5.7 + t * 1.1) + (extra ? 0.04 : 0);
        const c = cols[i % 3];
        // 살짝 계단식 디지털 글리치 느낌
        const snapY = 0.1 + u * 0.88;
        P[i * 3] = sin(a) * r;
        P[i * 3 + 1] = snapY;
        P[i * 3 + 2] = cos(a) * r;

        const flicker = 0.62 + 0.38 * sin(t * 7.5 + i * 2.3);
        const fade = min(1, sin(u * PI) * 1.45);
        C[i * 4] = c.r;
        C[i * 4 + 1] = c.g;
        C[i * 4 + 2] = c.b;
        C[i * 4 + 3] = fade * flicker * 0.92 * (extra ? hot : 1) * dim;
      }
      pa.needsUpdate = ca.needsUpdate = true;
    },
    react(k) {
      if (k === 'score' || k === 'perfect' || k === 'smash') hot = 1;
    },
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   1. NEON_OUTFIT — 사이버 네온 라이더 재킷 (series_neon, 전설)
   ═══════════════════════════════════════════════════════════════════════ */

function buildNeonBody() {
  const T = tailor({ size: 1024, seed: 404 });
  const glowOps = [];

  // 1) 하의: 다크 바이올렛 사이버 라이더 팬츠 + 네온 아웃솔 부츠
  const L = legs(T, {
    pants: VIOLET_DARK,
    cloth: 'twill',
    shoe: '#150e28',
    sole: '#241744',
    toe: '#211542',
    yShoe: 0.085,
    y1: 0.45,
    r: 0.184,
    w: 360,
    h: 190,
    crease: true,
    nv: 8,
  });
  // 양옆 다리 시안 네온 스트라이프 + 무릎 테크 패드 절개선
  both((s) => {
    L.line([[s * 0.28, 0.44], [s * 0.28, 0.09]], CYAN_NEON, 2.4);
    L.line([[s * 0.292, 0.44], [s * 0.292, 0.09]], PINK_NEON, 1.4);
    L.line([[s * 0.05, 0.27], [s * 0.19, 0.285], [s * 0.24, 0.25]], 'rgba(200,220,255,0.22)', 1.6);
  });
  // 부츠 네온 솔 라인 (emissive 포함)
  L.zone(0.015, 0.085, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, PINK_NEON);
    gr.addColorStop(0.5, CYAN_NEON);
    gr.addColorStop(1, PINK_NEON);
    c.fillStyle = gr;
    c.fillRect(x, y + h * 0.62, w, 3.2);
    glowOps.push((ec) => {
      ec.fillStyle = gr;
      ec.fillRect(x, y + h * 0.62, w, 3.6);
    });
  });

  // 2) 이너 사이버 테크 셔츠 (재킷 앞 V-트임 사이로 보임)
  const inner = layer(T, {
    y0: 0.4,
    y1: 0.955,
    prof: [[0.4, 0.184], [0.64, 0.185], [0.82, 0.184]],
    R: 0.184,
    color: '#130c26',
    cloth: 'plain',
    w: 260,
    h: 170,
    nu: 26,
    nv: 7,
    amp: 0.002,
  });
  // 가슴 중앙 신스웨이브 격자 그래픽 + 시안 수평 바
  inner.zone(0.45, 0.9, (c, x, y, w, h) => {
    const cx = x + w * 0.5; // open 없음 → a=0(정면)이 u=0.5!
    const gy0 = y + h * 0.26;
    const gr = c.createLinearGradient(cx - 26, gy0, cx + 26, gy0 + 46);
    gr.addColorStop(0, PINK_NEON);
    gr.addColorStop(1, CYAN_NEON);
    c.strokeStyle = gr;
    c.lineWidth = 2.0;
    for (let i = 0; i < 4; i++) {
      const yy = gy0 + i * 11;
      const hw = 22 - i * 3;
      c.beginPath();
      c.moveTo(cx - hw, yy);
      c.lineTo(cx + hw, yy);
      c.stroke();
    }
    glowOps.push((ec) => {
      ec.strokeStyle = gr;
      ec.lineWidth = 2.4;
      for (let i = 0; i < 4; i++) {
        const yy = gy0 + i * 11;
        const hw = 22 - i * 3;
        ec.beginPath();
        ec.moveTo(cx - hw, yy);
        ec.lineTo(cx + hw, yy);
        ec.stroke();
      }
    });
  });

  // 3) 메인 사이버 네온 라이더 재킷 (크롭 기장 y 0.42~0.96, 앞 V-지퍼 오픈)
  const open = (y) => 0.045 + 0.19 * ss(0.56, 0.94, y);
  const jacketProf = [
    [0.42, 0.204],
    [0.54, 0.196],
    [0.7, 0.204],
    [0.82, 0.206],
  ];
  const J = layer(T, {
    y0: 0.42,
    y1: 0.96,
    prof: jacketProf,
    R: 0.206,
    open,
    color: VIOLET_DEEP,
    cloth: 'twill',
    w: 580,
    h: 350,
    nu: 48,
    nv: 14,
    amp: 0.0045,
    fold: (a, y) => sin(a * 6 + 0.4) * ss(0.75, 0.43, y) * 0.45,
    hem: '#261142',
  });
  const jo = J.o;

  // 재킷 1024 가죽 광택·절개선·핫핑크 & 시안 네온 파이핑·등 이퀄라이저 패널 베이크
  J.zone(0.42, 0.96, (c, x, y, w, h) => {
    // 딥 바이올렛 가죽 수직 톤 + 사선 반사 하이라이트
    const bg = c.createLinearGradient(0, y, 0, y + h);
    bg.addColorStop(0, 'rgba(54,32,102,0.52)');
    bg.addColorStop(0.45, 'rgba(22,13,45,0.2)');
    bg.addColorStop(1, 'rgba(10,6,22,0.58)');
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);

    // 가죽 셰이딩 사선 광택 띠
    for (const [u, bw, al] of [[0.14, 22, 0.16], [0.36, 18, 0.12], [0.64, 18, 0.12], [0.86, 22, 0.16]]) {
      const sg = c.createLinearGradient(x + w * u - bw, 0, x + w * u + bw, 0);
      sg.addColorStop(0, 'rgba(180,150,255,0)');
      sg.addColorStop(0.5, `rgba(180,150,255,${al})`);
      sg.addColorStop(1, 'rgba(180,150,255,0)');
      c.fillStyle = sg;
      c.fillRect(x + w * u - bw, y, bw * 2, h);
    }

    // 허리·갈비뼈 바이커 퀼팅 스티치 라인
    c.strokeStyle = 'rgba(130,105,195,0.34)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const qy = y + h * (0.64 + i * 0.065);
      c.beginPath();
      c.moveTo(x + w * 0.12, qy);
      c.lineTo(x + w * 0.32, qy);
      c.moveTo(x + w * 0.68, qy);
      c.lineTo(x + w * 0.88, qy);
      c.stroke();
    }

    // 가슴~옆구리~등으로 흐르는 사선 네온 파이핑 (핫핑크 + 시안 이중선)
    const drawPiping = (ctx, isGlow) => {
      const lwMain = isGlow ? 4.4 : 3.2;
      const lwSub = isGlow ? 2.6 : 1.8;

      // 상단 흉부→어깨 V-시안 네온 파이핑
      ctx.strokeStyle = CYAN_NEON;
      ctx.lineWidth = lwMain;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + h * 0.28);
      ctx.lineTo(x + w * 0.24, y + h * 0.38);
      ctx.lineTo(x + w * 0.36, y + h * 0.24);
      ctx.lineTo(x + w * 0.64, y + h * 0.24);
      ctx.lineTo(x + w * 0.76, y + h * 0.38);
      ctx.lineTo(x + w - 4, y + h * 0.28);
      ctx.stroke();

      // 하단 옆구리 핫핑크 네온 파이핑
      ctx.strokeStyle = PINK_NEON;
      ctx.lineWidth = lwMain;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + h * 0.88);
      ctx.lineTo(x + w * 0.22, y + h * 0.88);
      ctx.lineTo(x + w * 0.32, y + h * 0.76);
      ctx.lineTo(x + w * 0.68, y + h * 0.76);
      ctx.lineTo(x + w * 0.78, y + h * 0.88);
      ctx.lineTo(x + w - 4, y + h * 0.88);
      ctx.stroke();

      // 등 중앙 이퀄라이저 패널 테두리 (u = 0.5가 등 중앙 +z)
      const ex = x + w * 0.5 - 66;
      const ey = y + h * 0.27;
      const ew = 132;
      const eh = h * 0.45;
      if (!isGlow) {
        ctx.fillStyle = '#090514';
        ctx.fillRect(ex, ey, ew, eh);
        // 어두운 도트 매트릭스 배경
        ctx.fillStyle = 'rgba(66,240,255,0.14)';
        for (let r = 0; r < 8; r++) {
          for (let col = 0; col < 10; col++) {
            ctx.fillRect(ex + 8 + col * 12, ey + 8 + r * (eh - 16) / 8, 7, 3);
          }
        }
      }
      const eqGrad = ctx.createLinearGradient(ex, ey, ex + ew, ey + eh);
      eqGrad.addColorStop(0, PINK_NEON);
      eqGrad.addColorStop(0.5, '#a855f7');
      eqGrad.addColorStop(1, CYAN_NEON);
      ctx.strokeStyle = eqGrad;
      ctx.lineWidth = lwMain;
      ctx.strokeRect(ex, ey, ew, eh);

      // 밑단 얇은 시안 네온 라인
      ctx.fillStyle = CYAN_NEON;
      ctx.fillRect(x, y + h - 5, w, lwSub);
    };

    drawPiping(c, false);
    glowOps.push((ec) => drawPiping(ec, true));
  });

  // 앞트임 양쪽 지퍼 트랙 + 네온 가장자리선
  both((s) => {
    const ys = [0.95, 0.84, 0.72, 0.6, 0.44];
    J.line(ys.map((y) => [s * (open(y) * R0 + 0.005), y]), CHROME, 3.2, [3, 2.5]);
    J.line(ys.map((y) => [s * (open(y) * R0 + 0.015), y]), PINK_NEON, 2.2);
  });

  // 4) 좌우 입체 바이커 라펠 (비대칭 느낌 + 메탈 스터드 + 핫핑크 파이핑)
  both((s) => {
    const lapelPts = mir([
      [0.042, 0.94],
      [0.105, 0.915],
      [0.118, 0.76],
      [0.056, 0.69],
      [0.025, 0.78],
    ], s);
    let lapBox = null;
    J.panel(lapelPts, {
      color: VIOLET_MID,
      cloth: 'twill',
      th: 0.0055,
      out: 0.004,
      bev: 0.002,
      stitch: 0.006,
      thread: 'rgba(180,240,255,0.55)',
      shade: 0.55,
      dens: 340,
      cut: 0.08,
      draw(c, px, py, o) {
        lapBox = o;
        c.strokeStyle = s > 0 ? CYAN_NEON : PINK_NEON;
        c.lineWidth = 2.5;
        c.strokeRect(o.x + 3, o.y + 3, o.w - 6, o.h - 6);
        // 은빛 스냅 버튼 2개
        for (const yy of [0.87, 0.77]) {
          c.fillStyle = CHROME;
          c.beginPath();
          c.arc(px(s * 0.085), py(yy), 4.2, 0, PI * 2);
          c.fill();
        }
      },
    });
    glowOps.push((ec) => {
      if (!lapBox) return;
      ec.strokeStyle = s > 0 ? CYAN_NEON : PINK_NEON;
      ec.lineWidth = 2.8;
      ec.strokeRect(lapBox.x + 3, lapBox.y + 3, lapBox.w - 6, lapBox.h - 6);
    });
  });

  // 5) 허리 크롭 바이커 벨트 + 앞 메탈 버클
  belt(T, J, { y: 0.44, h: 0.022, r: 0.003, color: '#140c28', cloth: 'plain', stitch: false, d: 0.011, n: 36, wave: 0, shade: 0.65 });
  T.solid(new THREE.BoxGeometry(0.048, 0.032, 0.012), CHROME, { p: [0, 0.44, -0.22], gloss: 1.0 });
  T.solid(new THREE.BoxGeometry(0.026, 0.014, 0.014), CYAN_NEON, { p: [0, 0.44, -0.222], gloss: 0.6 });

  // 6) 세워진 사이버 라이더 하이 칼라 (앞 -z는 넓게 열어 얼굴·선글라스 방해 X)
  const collarOpen = 0.56;
  const collarO = T.grid(26, 4, (u, v) => {
    const a = collarOpen + (2 * PI - 2 * collarOpen) * u;
    const backK = 0.5 - 0.5 * cos(a);
    const rCol = 0.15 + v * (0.03 + 0.024 * backK);
    const yCol = 0.915 + v * (0.068 + 0.044 * backK);
    return turn(a, rCol, yCol);
  }, {
    w: 280,
    h: 64,
    edge: 0.85,
    paint(c, o) {
      CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, VIOLET_DEEP, T.r);
      const gr = c.createLinearGradient(o.x, 0, o.x + o.w, 0);
      gr.addColorStop(0, PINK_NEON);
      gr.addColorStop(0.5, CYAN_NEON);
      gr.addColorStop(1, PINK_NEON);
      c.fillStyle = gr;
      c.fillRect(o.x, o.y + 1, o.w, 5.5);
      c.fillStyle = 'rgba(255,255,255,0.65)';
      c.fillRect(o.x, o.y + 8, o.w, 1.8);
      glowOps.push((ec) => {
        ec.fillStyle = gr;
        ec.fillRect(o.x, o.y + 1, o.w, 6.5);
      });
    },
  });
  // 칼라 안감 (핫핑크 광택)
  T.grid(22, 2, (u, v) => {
    const a = collarOpen + (2 * PI - 2 * collarOpen) * u;
    const backK = 0.5 - 0.5 * cos(a);
    return turn(a, 0.144 + v * (0.028 + 0.022 * backK), 0.915 + v * (0.068 + 0.044 * backK));
  }, {
    w: 56,
    h: 22,
    flip: true,
    paint(c, o) {
      c.fillStyle = '#5a165e';
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    },
  });
  void collarO;

  // 7) 입체 사이버 어깨 패드 + 메탈 지퍼 손잡이 + 등 이퀄라이저 프레임 레일
  const padGeo = new THREE.BoxGeometry(0.066, 0.032, 0.11);
  const stripGeo = new THREE.BoxGeometry(0.068, 0.008, 0.104);
  both((s) => {
    // 각진 라이더 숄더 아머 패드
    T.solid(padGeo, VIOLET_MID, {
      p: [s * 0.19, 0.875, 0.002],
      r: [0.04, 0, -s * 0.42],
      gloss: 0.7,
      edge: 0.45,
    });
    // 어깨 네온 라인 (왼 핑크 / 오른 시안)
    T.solid(stripGeo, s > 0 ? CYAN_NEON : PINK_NEON, {
      p: [s * 0.198, 0.888, 0.002],
      r: [0.04, 0, -s * 0.42],
      gloss: 0.9,
      edge: 0.3,
    });
    // 대각선 가슴 지퍼 메탈 슬라이더
    T.solid(new THREE.BoxGeometry(0.011, 0.022, 0.007), CHROME, {
      p: [s * 0.095, 0.64, -0.192],
      r: [0.1, -s * 0.45, s * 0.25],
      gloss: 1.0,
    });
  });
  // 중앙 하단 지퍼 손잡이
  T.solid(new THREE.BoxGeometry(0.014, 0.028, 0.009), CHROME, { p: [0, 0.56, -0.206], r: [0.08, 0, 0], gloss: 1.0 });

  // 등 이퀄라이저 프레임 하우징 (입체 테두리 2줄, +z)
  T.solid(
    pipe([[-0.095, 0.565, 0.192], [0, 0.565, 0.214], [0.095, 0.565, 0.192]], 0.006, 10, 5),
    GUNMETAL,
    { gloss: 0.8 },
  );
  T.solid(
    pipe([[-0.095, 0.795, 0.192], [0, 0.795, 0.216], [0.095, 0.795, 0.192]], 0.006, 10, 5),
    GUNMETAL,
    { gloss: 0.8 },
  );

  padGeo.dispose();
  stripGeo.dispose();

  const B = T.done();
  glow(T, B.mesh.body, 0.82, (ec) => {
    for (const fn of glowOps) fn(ec);
    // 앞트임 네온선 발광 보강
    ec.fillStyle = 'rgba(255,56,184,0.45)';
    ec.fillRect(jo.x, jo.y + jo.h - 7, jo.w, 6);
  });
  return B;
}

// 공용 등 이퀄라이저 바 지오메트리 (바닥 y=0 기준 위로 뻗음, 12 tris)
let _eqBarGeo = null;
function getEqBarGeo() {
  if (_eqBarGeo) return _eqBarGeo;
  const g = new THREE.BoxGeometry(0.018, 0.195, 0.012);
  g.translate(0, 0.0975, 0);
  return (_eqBarGeo = shared(g));
}

export const NEON_OUTFIT = {
  id: 'series_neon',
  name: '사이버 네온 라이더 재킷',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'neonOutfitRoot';

    // 1) 정적 사이버 라이더 재킷 본체 (1 draw call)
    const M = once(buildNeonBody).mesh;
    M.body.name = 'neonRiderJacket';
    group.add(M.body);

    // 2) 등 뒤 애니메이션 이퀄라이저 바 7개 (InstancedMesh 1 draw call)
    const EQ_N = 7;
    const eqMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const eqBars = new THREE.InstancedMesh(getEqBarGeo(), eqMat, EQ_N);
    eqBars.castShadow = false;
    eqBars.name = 'neonBackEqualizer';

    const cPink = new THREE.Color(PINK_NEON);
    const cCyan = new THREE.Color(CYAN_NEON);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < EQ_N; i++) {
      // 바깥 핑크 → 중앙 시안 대칭 네온 그라데이션
      const k = 1 - abs(i - 3) / 3;
      tmpCol.copy(cPink).lerp(cCyan, k);
      eqBars.setColorAt(i, tmpCol);
    }
    if (eqBars.instanceColor) eqBars.instanceColor.needsUpdate = true;
    group.add(eqBars);

    // 3) 1-드로우콜 핑크/시안 디지털 픽셀 legendFx
    const fx = neonPixelFx(group, char);

    const dummy = new THREE.Object3D();
    const cheer = char?.group ? K.cheerWatch(char) : null;
    let boost = 0;

    // 초기 자세 세팅 (썸네일·정적 프레임에서도 이퀄라이저가 멋지게 보이도록)
    const layoutEq = (t, b) => {
      const freq = 4.6 + b * 7.5;
      for (let i = 0; i < EQ_N; i++) {
        const u = (i - 3) / 3; // -1..+1
        const a = PI + u * 0.44; // 등 중앙(+z, a=PI) 기준 좌우 곡면 배치
        const r = 0.214;
        const x = sin(a) * r;
        const z = -cos(a) * r;
        const wave = 0.38 + 0.34 * sin(t * freq + i * 1.15) + 0.22 * cos(t * (freq * 0.62) - i * 1.7);
        const hScale = min(1.18, max(0.18, wave * (0.85 + 0.25 * (1 - abs(u))) + b * (0.35 + 0.18 * sin(t * 16 + i))));
        dummy.position.set(x, 0.58, z);
        dummy.rotation.set(0, -u * 0.44, 0);
        dummy.scale.set(1, hScale, 1 + b * 0.35);
        dummy.updateMatrix();
        eqBars.setMatrixAt(i, dummy.matrix);
      }
      eqBars.instanceMatrix.needsUpdate = true;
    };
    layoutEq(0.8, 0);

    const react = (kind, n) => {
      fx.react(kind, n);
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') boost = 1;
    };

    const update = (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0.016));
      if (cheer?.()) boost = 1;
      boost = max(0, boost - step * 1.25);

      // 재킷 네온 파이핑 & 부스터 발광 맥동
      M.body.material.emissiveIntensity = 0.78 + 0.18 * sin(t * 3.1) + boost * 1.15;

      // 이퀄라이저 바 리듬 + 부스터 광채
      const bright = 0.92 + 0.12 * sin(t * 5.2) + boost * 0.55;
      eqMat.color.setRGB(bright, bright, bright);
      layoutEq(t, boost);

      fx.update(t, step);
    };

    return { group, update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. NEON_HAT — 네온 라이더 캡 (series_neon, 고급, no particles, 1 draw call)
   ═══════════════════════════════════════════════════════════════════════ */

function buildNeonCap() {
  const T = tailor({ size: 512, seed: 405, dens: 420 });
  const glowOps = [];
  const R = 0.168;

  // 앞은 눈썹 위(y >= 0.06)로 깔끔히 올리고 뒤통수를 감싸는 에어로 바이저 캡
  tilted(T, [0, 0.018, 0.008], [0.22, 0, 0], () => {
    // 1) 크라운 돔 (앞 -z: a=0, 뒤 +z: a=±PI)
    T.grid(36, 12, (u, v) => {
      const a = u * 2 * PI - PI;
      const backK = 0.5 - 0.5 * cos(a);
      const thMax = PI * (0.43 + 0.11 * backK);
      const th = thMax * (1 - v);
      // 정수리 쪽을 살짝 낮고 날렵하게 눌러 레이싱 캡 실루엣 강조
      const rr = R + (1 - v) * 0.005 * backK;
      const yFlat = rr * cos(th) * 0.93 + 0.008;
      return turn(a, rr * sin(th), yFlat);
    }, {
      ...H,
      w: 340,
      h: 164,
      edge: 1.1,
      paint(c, o) {
        CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, VIOLET_DEEP, T.r);
        // 상단 깊은 보라 → 하단 광택
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, 'rgba(56,34,110,0.45)');
        gr.addColorStop(0.65, 'rgba(18,10,38,0.18)');
        gr.addColorStop(1, 'rgba(10,5,24,0.55)');
        c.fillStyle = gr;
        c.fillRect(o.x, o.y, o.w, o.h);

        // 6패널 캡 절개선
        c.strokeStyle = 'rgba(175,150,245,0.28)';
        c.lineWidth = 1.4;
        for (let i = 1; i < 6; i++) {
          const sx = o.x + (i / 6) * o.w;
          c.beginPath();
          c.moveTo(sx, o.y);
          c.lineTo(sx, o.y + o.h);
          c.stroke();
        }

        // 핑크→시안 네온 트림 밴드 (크라운 하단 둘레)
        const neonGrad = c.createLinearGradient(o.x, 0, o.x + o.w, 0);
        neonGrad.addColorStop(0, CYAN_NEON);
        neonGrad.addColorStop(0.28, PINK_NEON);
        neonGrad.addColorStop(0.5, '#c048ff');
        neonGrad.addColorStop(0.72, CYAN_NEON);
        neonGrad.addColorStop(1, CYAN_NEON);
        c.fillStyle = neonGrad;
        c.fillRect(o.x, o.y + o.h - 14, o.w, 6.5);

        // 앞 중앙(u = 0.5) 사이버 '››' 엠블럼
        const fx = o.x + o.w * 0.5;
        const fy = o.y + o.h * 0.64;
        const drawBadge = (ctx, lw) => {
          ctx.strokeStyle = CYAN_NEON;
          ctx.lineWidth = lw;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(fx - 18, fy - 7);
          ctx.lineTo(fx, fy - 15);
          ctx.lineTo(fx + 18, fy - 7);
          ctx.stroke();

          ctx.strokeStyle = PINK_NEON;
          ctx.beginPath();
          ctx.moveTo(fx - 12, fy + 2);
          ctx.lineTo(fx, fy - 5);
          ctx.lineTo(fx + 12, fy + 2);
          ctx.stroke();
        };
        drawBadge(c, 3.0);

        glowOps.push((ec) => {
          ec.fillStyle = neonGrad;
          ec.fillRect(o.x, o.y + o.h - 14, o.w, 7.2);
          drawBadge(ec, 3.6);
        });
      },
    });

    // 2) 크라운 안쪽면 (눈썹 위 틈새 막음)
    T.grid(24, 2, (u, v) => {
      const a = u * 2 * PI - PI;
      const backK = 0.5 - 0.5 * cos(a);
      const th = PI * (0.43 + 0.11 * backK) - v * 0.16;
      const rr = R - 0.007;
      return turn(a, rr * sin(th), rr * cos(th) * 0.93 + 0.008);
    }, {
      ...H,
      w: 64,
      h: 20,
      flip: true,
      paint(c, o) {
        c.fillStyle = '#140a28';
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      },
    });

    // 3) 날렵한 곡면 사이버 바이저 챙 (앞 -z로 뻗고 가장자리에 핑크→시안 발광 네온 트림!)
    const brimPos = (u, v, dy = 0) => {
      const s = u * 2 - 1; // -1(왼) .. +1(오른)
      const curveArch = 1 - s * s * 0.82;
      const rootA = s * 0.92;
      const rootX = sin(rootA) * (R - 0.002);
      const rootZ = -cos(rootA) * (R - 0.002);
      const rootY = 0.042 + (1 - curveArch) * 0.012;

      const reach = 0.118 * (0.42 + 0.58 * curveArch);
      const tipX = rootX * 1.06;
      const tipZ = rootZ - reach;
      const tipY = 0.02 + (1 - curveArch) * 0.012 - s * s * 0.016;

      // v=0: 챙 끝, v=1: 이마 뿌리
      const x = tipX + (rootX - tipX) * v;
      const z = tipZ + (rootZ - tipZ) * v;
      const y = tipY + (rootY - tipY) * v + sin(v * PI) * 0.007 + dy;
      return [x, y, z];
    };

    // 챙 윗면 (법선 +y)
    T.grid(22, 6, (u, v) => brimPos(u, v, 0.003), {
      ...H,
      w: 220,
      h: 96,
      edge: 0.7,
      paint(c, o) {
        CLOTH.plain(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#180e32');
        const sheen = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        sheen.addColorStop(0, '#2a1a54');
        sheen.addColorStop(0.75, '#150c2b');
        sheen.addColorStop(1, '#221444');
        c.fillStyle = sheen;
        c.fillRect(o.x, o.y, o.w, o.h);

        // 챙 앞쪽 끝(v=0 → 캔버스 하단 y = o.y + o.h)에 선명한 핑크→시안 네온 스트립!
        const trimGrad = c.createLinearGradient(o.x, 0, o.x + o.w, 0);
        trimGrad.addColorStop(0, PINK_NEON);
        trimGrad.addColorStop(0.5, '#b84dff');
        trimGrad.addColorStop(1, CYAN_NEON);
        c.fillStyle = trimGrad;
        c.fillRect(o.x, o.y + o.h - 13, o.w, 12);

        // 안쪽 보조 시안/핑크 얇은 라인
        c.fillStyle = 'rgba(255,255,255,0.65)';
        c.fillRect(o.x, o.y + o.h - 18, o.w, 2.4);

        glowOps.push((ec) => {
          ec.fillStyle = trimGrad;
          ec.fillRect(o.x, o.y + o.h - 14, o.w, 14);
        });
      },
    });

    // 챙 아랫면 (법선 -y, 네온 반사 보라빛)
    T.grid(18, 4, (u, v) => brimPos(u, v, -0.004), {
      ...H,
      w: 84,
      h: 36,
      flip: true,
      edge: 0.7,
      paint(c, o) {
        const ug = c.createLinearGradient(o.x, 0, o.x + o.w, 0);
        ug.addColorStop(0, '#5c1858');
        ug.addColorStop(0.5, '#25144a');
        ug.addColorStop(1, '#12546c');
        c.fillStyle = ug;
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      },
    });

    // 챙 앞 테두리 두께 림 (시선 정면에서도 네온 스트립이 또렷이 보이도록)
    const rimPts = [];
    for (let i = 0; i <= 14; i++) {
      rimPts.push(brimPos(i / 14, 0, 0));
    }
    T.solid(pipe(rimPts, 0.0048, 18, 5), CYAN_NEON, { ...H, gloss: 0.9 });

    // 정수리 탑 버튼 + 양옆 에어로 사이드 핀 (게이밍 헤드셋과 완전히 다른 날렵한 스트리트 캡 실루엣)
    T.solid(new THREE.CylinderGeometry(0.014, 0.016, 0.009, 10), CHROME, { ...H, p: [0, 0.167, 0], gloss: 1.0 });
    both((s) => {
      T.solid(new THREE.BoxGeometry(0.01, 0.014, 0.072), s > 0 ? CYAN_NEON : PINK_NEON, {
        ...H,
        p: [s * 0.154, 0.088, 0.012],
        r: [-0.14, 0, -s * 0.35],
        gloss: 0.85,
      });
    });

    // 뒤통수 스냅백 버클 스트랩 (+z)
    T.solid(new THREE.BoxGeometry(0.068, 0.02, 0.01), GUNMETAL, { ...H, p: [0, 0.024, 0.168], gloss: 0.7 });
    T.solid(new THREE.BoxGeometry(0.022, 0.022, 0.013), CHROME, { ...H, p: [0, 0.024, 0.17], gloss: 1.0 });
  });

  const B = T.done();
  glow(T, B.mesh.head, 0.85, (ec) => {
    for (const fn of glowOps) fn(ec);
  });
  return B;
}

export const NEON_HAT = {
  id: 'series_neon',
  name: '네온 라이더 캡',
  grade: 'rare',
  build() {
    const group = new THREE.Group();
    group.name = 'neonCapRoot';

    // 정적 사이버 라이더 캡 본체 (1 draw call, 고급 등급: 파티클 없음)
    const M = once(buildNeonCap).mesh;
    M.head.name = 'neonRiderCap';
    group.add(M.head);

    return {
      group,
      update(t) {
        M.head.material.emissiveIntensity = 0.78 + 0.18 * sin(t * 2.6);
      },
    };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. NEON_ACC — 사이버 네온 선글라스 (series_neon, 전설, attach: 'head')
   ═══════════════════════════════════════════════════════════════════════ */

// 공용 바이저 렌즈 256x128 텍스처 (smashCutNeon.js 컷신 선글라스 고증: 핑크→보라→시안 + 사선 하이라이트)
let _visorTex = null;
function getVisorTex() {
  if (_visorTex) return _visorTex;
  const W = 256, Ht = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = Ht;
  const g = cv.getContext('2d');

  // 핑크 → 딥 바이올렛 → 시안 가로 그라데이션
  const vg = g.createLinearGradient(0, 12, W, Ht - 12);
  vg.addColorStop(0, PINK_NEON);
  vg.addColorStop(0.28, '#9e2498');
  vg.addColorStop(0.5, '#2b1256');
  vg.addColorStop(0.72, '#1d82b8');
  vg.addColorStop(1, CYAN_NEON);
  g.fillStyle = vg;
  g.fillRect(0, 0, W, Ht);

  // 미세한 수평 사이버 스캔라인
  g.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < Ht; y += 6) g.fillRect(0, y, W, 2);

  // 사선 네온 하이라이트 2줄 (smashCutNeon.js 컷신 시그니처)
  g.fillStyle = 'rgba(255,255,255,0.72)';
  g.beginPath();
  g.moveTo(46, 0);
  g.lineTo(82, 0);
  g.lineTo(54, Ht);
  g.lineTo(18, Ht);
  g.closePath();
  g.fill();

  g.fillStyle = 'rgba(255,255,255,0.48)';
  g.beginPath();
  g.moveTo(168, 0);
  g.lineTo(190, 0);
  g.lineTo(162, Ht);
  g.lineTo(140, Ht);
  g.closePath();
  g.fill();

  // 상·하 얇은 네온 테두리 빛
  const topG = g.createLinearGradient(0, 0, W, 0);
  topG.addColorStop(0, '#ffd4f4');
  topG.addColorStop(0.5, '#ffffff');
  topG.addColorStop(1, CYAN_HI);
  g.fillStyle = topG;
  g.fillRect(0, 0, W, 7);
  g.fillRect(0, Ht - 7, W, 7);

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_visorTex = shared(t));
}

// 공용 바이저 프레임 + 곡면 렌즈 지오메트리 (1회 생성 캐시)
let _visorGeos = null;
function getVisorGeos() {
  if (_visorGeos) return _visorGeos;

  // 1) 곡면 바이저 렌즈 격자 (정면 -z, R=0.16 바깥 r=0.175, 코 브릿지 노치 포함)
  const nu = 22, nv = 6;
  const P = [], U = [], I = [];
  const azMax = 0.74;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv; // 0(아래) .. 1(위)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu; // 0(왼 -x) .. 1(오른 +x)
      const s = u * 2 - 1; // -1..+1
      const a = s * azMax;
      // 날카로운 레트로-퓨처 실루엣: 상단은 살짝 바깥으로 올라가고, 하단 중앙에 코 브릿지 노치
      const noseNotch = Math.exp(-((s * 4.2) ** 2)) * 0.014;
      const wingTaper = abs(s) ** 1.6 * 0.012;
      const yTop = 0.036 + abs(s) * 0.008;
      const yBot = -0.028 + noseNotch + wingTaper;
      const y = yBot + (yTop - yBot) * v;
      const r = HR + 0.014 + (1 - abs(s)) * 0.004;
      P.push(sin(a) * r, y, -cos(a) * r);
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
  const lensGeo = new THREE.BufferGeometry();
  lensGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  lensGeo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  lensGeo.setIndex(I);
  lensGeo.computeVertexNormals();

  // 2) 바이저 프레임 (상단 브로우 바 + 하단 엣지 + 양쪽 안경다리 템플, 정점색 병합)
  const fParts = [];
  const topPts = [];
  const botPts = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const s = u * 2 - 1;
    const a = s * (azMax + 0.04);
    const noseNotch = Math.exp(-((s * 4.2) ** 2)) * 0.014;
    const wingTaper = abs(s) ** 1.6 * 0.012;
    const r = HR + 0.0145 + (1 - abs(s)) * 0.004;
    topPts.push([sin(a) * r, 0.039 + abs(s) * 0.0085, -cos(a) * r]);
    botPts.push([sin(a) * r, -0.029 + noseNotch + wingTaper, -cos(a) * r]);
  }
  const topBar = pipe(topPts, 0.0056, 20, 6);
  fParts.push(prepGeo(topBar, { color: VIOLET_DEEP, crease: 0.4 }));
  topBar.dispose();

  const botBar = pipe(botPts, 0.0038, 20, 5);
  fParts.push(prepGeo(botBar, { color: CHROME, crease: 0.4 }));
  botBar.dispose();

  // 양쪽 안경다리 템플 (머리 곡면 R=0.165 따라 귀 쪽으로 깔끔히 밀착) + 측면 네온 포인트
  both((s) => {
    const tPts = [
      [sin(s * 0.76) * (HR + 0.013), 0.034, -cos(s * 0.76) * (HR + 0.013)],
      [sin(s * 1.05) * (HR + 0.008), 0.028, -cos(s * 1.05) * (HR + 0.008)],
      [sin(s * 1.38) * (HR + 0.005), 0.018, -cos(s * 1.38) * (HR + 0.005)],
      [sin(s * 1.65) * (HR + 0.004), 0.006, -cos(s * 1.65) * (HR + 0.004)],
    ];
    const arm = pipe(tPts, 0.0048, 12, 5);
    fParts.push(prepGeo(arm, { color: VIOLET_DEEP, crease: 0.45 }));
    arm.dispose();

    // 관자놀이 측면 힌지 캡 (왼 핑크 / 오른 시안)
    const hinge = new THREE.BoxGeometry(0.012, 0.026, 0.022);
    fParts.push(prepGeo(hinge, {
      p: [sin(s * 0.8) * (HR + 0.015), 0.022, -cos(s * 0.8) * (HR + 0.015)],
      r: [0, -s * 0.8, 0],
      color: s > 0 ? CYAN_NEON : PINK_NEON,
      crease: 0.3,
    }));
    hinge.dispose();
  });

  return (_visorGeos = {
    frame: mergeShared(fParts),
    lens: shared(lensGeo),
  });
}

// 공용 홀로그램 '›' 셰브론 화살표 지오메트리 (양쪽 3개씩 총 6개 InstancedMesh 공유)
let _chevronGeo = null;
function getChevronGeo() {
  if (_chevronGeo) return _chevronGeo;
  const sh = new THREE.Shape();
  // 오른쪽(›)을 향하는 날카로운 네온 셰브론
  sh.moveTo(-0.01, 0.022);
  sh.lineTo(-0.001, 0.022);
  sh.lineTo(0.012, 0);
  sh.lineTo(-0.001, -0.022);
  sh.lineTo(-0.01, -0.022);
  sh.lineTo(0.003, 0);
  sh.closePath();

  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0035, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -0.00175);
  return (_chevronGeo = shared(g));
}

export const NEON_ACC = {
  id: 'series_neon',
  name: '사이버 네온 선글라스',
  grade: 'legend',
  attach: 'head',
  build(char) {
    const group = new THREE.Group();
    group.name = 'neonSunglassesRoot';

    const { frame: frameGeo, lens: lensGeo } = getVisorGeos();

    // 1) 사이버 바이저 프레임 + 템플 (1 draw call)
    const frameMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.castShadow = true;
    frameMesh.name = 'neonVisorFrame';
    group.add(frameMesh);

    // 2) 핑크→시안 네온 그라데이션 바이저 렌즈 (1 draw call)
    const visorTex = getVisorTex();
    const lensMat = new THREE.MeshPhongMaterial({
      map: visorTex,
      emissive: '#ffffff',
      emissiveMap: visorTex,
      emissiveIntensity: 0.52,
      specular: '#ffffff',
      shininess: 145,
      envMap: envCube('steel'),
      reflectivity: 0.65,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    lensMat.userData.baseOp = 0.9;
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.name = 'neonVisorLens';
    group.add(lensMesh);

    // 3) 양 관자놀이 홀로그램 '‹ ‹ ‹' / '› › ›' 깜빡이 셰브론 6개 (InstancedMesh 1 draw call)
    const CHEV_N = 6; // 0..2 오른쪽(› › ›), 3..5 왼쪽(‹ ‹ ‹)
    const chevMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    chevMat.userData.baseOp = 0.9;
    const chevrons = new THREE.InstancedMesh(getChevronGeo(), chevMat, CHEV_N);
    chevrons.castShadow = false;
    chevrons.name = 'neonHoloChevrons';
    chevrons.userData.fx = true;
    chevrons.userData.fxKeep = true;
    group.add(chevrons);

    const dummy = new THREE.Object3D();
    const cPink = new THREE.Color(PINK_NEON);
    const cCyan = new THREE.Color(CYAN_NEON);
    const cWhite = new THREE.Color('#ffffff');
    const tmpCol = new THREE.Color();

    let flare = 0;
    let phase = 0;

    // 셰브론 배치 및 순차 점멸 갱신
    const layoutChevrons = (ph, fl) => {
      const dim = [].concat(char?.opacity?.() ?? 1)[0] < 1 ? 0.14 : 1;
      chevMat.opacity = (0.86 + fl * 0.14) * dim;

      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const s = sideIdx === 0 ? 1 : -1; // +1: 오른쪽(› › ›), -1: 왼쪽(‹ ‹ ‹)
        const baseCol = s > 0 ? cCyan : cPink;
        for (let k = 0; k < 3; k++) {
          const idx = sideIdx * 3 + k;
          // 안쪽(k=0) → 바깥쪽(k=2) 순차 깜빡임 파동 (네온 러시 '› › ›' 깜빡이 고증)
          const wave = 0.5 + 0.5 * sin(ph - k * 1.15);
          const pulse = 0.22 + 0.78 * (wave * wave);
          const sc = (0.72 + 0.34 * pulse + fl * 0.22) * (1 - k * 0.08);

          const xOff = s * (0.194 + k * 0.025 + wave * 0.004);
          const yOff = 0.018 + sin(ph * 0.5 + k) * 0.003;
          const zOff = -0.098 + k * 0.012;

          dummy.position.set(xOff, yOff, zOff);
          // 왼쪽(-1)은 Y축 180도 회전해 바깥(‹)을 향하게, 살짝 뒤로 스윕
          dummy.rotation.set(0, s > 0 ? -0.26 : PI + 0.26, 0);
          dummy.scale.setScalar(sc);
          dummy.updateMatrix();
          chevrons.setMatrixAt(idx, dummy.matrix);

          tmpCol.copy(baseCol).lerp(cWhite, pulse * 0.35 + fl * 0.35).multiplyScalar(0.45 + 0.85 * pulse);
          chevrons.setColorAt(idx, tmpCol);
        }
      }
      chevrons.instanceMatrix.needsUpdate = true;
      if (chevrons.instanceColor) chevrons.instanceColor.needsUpdate = true;
    };
    layoutChevrons(0.4, 0);

    const react = (kind) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
    };

    const update = (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0.016));
      flare = max(0, flare - step * 1.25);

      // 리액트 시 셰브론 점멸 속도 가속
      phase += step * (5.4 + flare * 11.5);
      layoutChevrons(phase, flare);

      // 바이저 렌즈 네온 반짝임
      lensMat.emissiveIntensity = 0.5 + 0.14 * sin(t * 3.2) + flare * 0.85;
    };

    return { group, update, react };
  },
};
