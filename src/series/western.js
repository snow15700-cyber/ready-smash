// 🤠 하이눈 매그넘 시리즈 코스메틱: 황혼의 판초 코트(전설) · 하이눈 카우보이 모자(고급) · 서부 반다나 마스크(고급)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리 베이크 캔버스, 정적 메시 병합(tailor/once/mergeGeometries),
// 공용 캐시(shared), 풀세트 <= 12 draw calls & <= 18k tris.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../util.js';
import { envCube } from '../outfits.js';
import { CLOTH, R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { belt, both, folds, layer, mir } from '../games/residents/fine/kit.js';
import { glow, once, tilted } from '../games/npc/fine/parts.js';
import { legendFx } from '../games/npc/fine/legendFx.js';

const { sin, cos, PI, max, min, abs, sqrt, exp, pow } = Math;

const HR = 0.16;
const H = { to: 'head' };

// 팔레트 (하이눈 매그넘 — 황혼 사막 · 가죽 더스터 · 진홍 반다나 · 황금 보안관 별)
const DUSTER_DARK = '#2c1b14';
const DUSTER_LINING = '#4e2618';
const LEATHER_SADDLE = '#5c3620';
const LEATHER_BAND = '#28150c';
const DENIM_DARK = '#262328';
const SHIRT_CREAM = '#ead8bc';
const VEST_BROWN = '#3f2518';
const GOLD_BRIGHT = '#f7c948';
const GOLD_WARM = '#e0a42a';
const CRIMSON = '#9e1824';
const CRIMSON_DEEP = '#660e18';
const CREAM = '#f7ead6';

/* ── 공용 기하 / 캔버스 문양 도우미 ── */

function prepGeo(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], crease = 0.55 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const sc = Array.isArray(s) ? s : [s, s, s];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(sc[0], sc[1], sc[2]),
  );
  g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return toCreasedNormals(g, crease);
}

function mergeShared(list) {
  const merged = mergeVertices(mergeGeometries(list, false), 1e-5);
  for (const g of list) g.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return shared(merged);
}

// 캔버스 마름모 그리기 (세라페 판초 직조 문양)
function drawDiamond(c, x, y, rx, ry, fill, stroke = null, lw = 1.2) {
  c.beginPath();
  c.moveTo(x, y - ry);
  c.lineTo(x + rx, y);
  c.lineTo(x, y + ry);
  c.lineTo(x - rx, y);
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}

// 캔버스 서부 페이즐리 눈물방울 문양 (반다나용)
function drawPaisley(c, x, y, sc, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sc, sc);
  // 외곽 크림색 페이즐리 물방울
  c.beginPath();
  c.moveTo(0, -14);
  c.bezierCurveTo(10, -11, 11, 4, 0, 12);
  c.bezierCurveTo(-11, 4, -8, -7, -2, -11);
  c.bezierCurveTo(-4, -14, -2, -16, 0, -14);
  c.closePath();
  c.fillStyle = CREAM;
  c.fill();
  c.strokeStyle = CRIMSON_DEEP;
  c.lineWidth = 1.4;
  c.stroke();
  // 내부 진홍 눈물 + 금빛 점
  c.beginPath();
  c.ellipse(0, 2, 4.4, 6.2, 0, 0, PI * 2);
  c.fillStyle = CRIMSON;
  c.fill();
  c.fillStyle = GOLD_BRIGHT;
  c.beginPath();
  c.arc(0, 3, 2.0, 0, PI * 2);
  c.fill();
  c.restore();
}

// 6각 황금 보안관 별 배지 지오메트리 (공용 캐시, 1 draw call)
let _sheriffStarGeo = null;
function getSheriffStarGeo() {
  if (_sheriffStarGeo) return _sheriffStarGeo;
  const parts = [];

  // 6각 별 본체 (XY 평면, 앞 -z 방향)
  const starShape = new THREE.Shape();
  const R_OUT = 0.032, R_IN = 0.0155;
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6 - PI / 2;
    const rad = i % 2 === 0 ? R_OUT : R_IN;
    const px = cos(a) * rad, py = sin(a) * rad;
    if (i === 0) starShape.moveTo(px, py);
    else starShape.lineTo(px, py);
  }
  starShape.closePath();
  const starBody = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.0055,
    bevelEnabled: true,
    bevelSize: 0.0018,
    bevelThickness: 0.0018,
    bevelSegments: 1,
  });
  starBody.translate(0, 0, -0.003);
  parts.push(prepGeo(starBody, { crease: 0.35 }));
  starBody.dispose();

  // 중앙 양각 링
  const ring = new THREE.TorusGeometry(0.0115, 0.0022, 5, 16);
  parts.push(prepGeo(ring, { p: [0, 0, -0.0046], crease: 0.5 }));
  ring.dispose();

  // 6개 꼭짓점 끝 구슬 장식 (서부 보안관 배지 상징)
  const tipBall = new THREE.SphereGeometry(0.0036, 6, 5);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3 - PI / 2;
    parts.push(prepGeo(tipBall, { p: [cos(a) * (R_OUT + 0.001), sin(a) * (R_OUT + 0.001), -0.0015], crease: 0.6 }));
  }
  tipBall.dispose();

  return (_sheriffStarGeo = mergeShared(parts));
}

/* ═══════════════════════════════════════════════════════════════════════
   1. WESTERN_OUTFIT — 황혼의 판초 코트 (series_western, 전설)
   ═══════════════════════════════════════════════════════════════════════ */

function buildWesternBody() {
  const T = tailor({ size: 1024, seed: 407 });
  const { r } = T;
  const glowDraws = [];

  // 1) 안쪽 서부 복장 (부츠 · 데님 바지 · 크림 셔츠 · 가죽 조끼)
  const innerProf = [[0.015, 0.184], [0.22, 0.184], [0.46, 0.181], [0.7, 0.184], [0.82, 0.182]];
  const inner = layer(T, {
    y0: 0.015, y1: 0.96, prof: innerProf, R: 0.182, capsule: true,
    color: DENIM_DARK, cloth: 'denim', w: 300, h: 240, nu: 28, nv: 10, amp: 0.003,
    fold: (a, y) => sin(a * 6) * ss(0.55, 0.12, y) * 0.45,
  });
  // 카우보이 가죽 부츠 (하단 0.015..0.115)
  inner.zone(0.015, 0.115, (c, x, y, w, h) => {
    c.fillStyle = '#331c12';
    c.fillRect(x, y, w, h + 2);
    c.fillStyle = '#190d08';
    c.fillRect(x, y + h * 0.68, w, h * 0.4);
    // 부츠 상단 갈색 장식 스티치
    c.strokeStyle = '#b9834e';
    c.lineWidth = 1.6;
    c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x + w, y + 4); c.stroke();
    c.setLineDash([]);
  });
  inner.line([[0, 0.015], [0, 0.48]], 'rgba(0,0,0,0.42)', 2.4);
  // 상체 크림 셔츠 + 짙은 가죽 조끼
  inner.zone(0.49, 0.96, (c, x, y, w, h) => {
    CLOTH.plain(c, x, y, w, h, VEST_BROWN, r);
    // 가슴 앞 셔츠 브이넥 영역 (중앙)
    const cx = x + w * 0.5;
    c.fillStyle = SHIRT_CREAM;
    c.beginPath();
    c.moveTo(cx - w * 0.15, y);
    c.lineTo(cx + w * 0.15, y);
    c.lineTo(cx + w * 0.06, y + h * 0.55);
    c.lineTo(cx, y + h * 0.72);
    c.lineTo(cx - w * 0.06, y + h * 0.55);
    c.closePath();
    c.fill();
    // 셔츠 중앙 여밈선 + 황동 단추
    c.strokeStyle = 'rgba(110,80,50,0.4)';
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(cx, y); c.lineTo(cx, y + h); c.stroke();
    for (const f of [0.28, 0.46, 0.64, 0.8]) {
      c.fillStyle = GOLD_WARM;
      c.beginPath(); c.arc(cx, y + h * f, 2.6, 0, PI * 2); c.fill();
    }
  });
  inner.fade(0.82, 0.46, 0.25);

  // 2) 어두운 가죽 더스터 코트 (앞이 시원하게 열리고 아래로 펄럭이는 롱 코트)
  const open = (y) => 0.12 + 0.24 * ss(0.76, 0.07, y);
  const fWave = folds(0.76, 0.08, 7, 11, 0.52);
  const coatProf = [[0.065, 0.292], [0.22, 0.262], [0.44, 0.224], [0.64, 0.204], [0.8, 0.196]];
  const coat = layer(T, {
    y0: 0.065, y1: 0.955, prof: coatProf, R: 0.196, open,
    color: DUSTER_DARK, cloth: 'suede', w: 520, h: 360, nu: 44, nv: 14,
    amp: 0.011, fold: (a, y) => fWave(a, y) * 0.9,
  });

  // 더스터 코트 가죽 음영 · 사막 먼지 밑단 · 웨스턴 바느질
  coat.zone(0.065, 0.955, (c, x, y, w, h) => {
    const gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(18,10,6,0.42)');
    gr.addColorStop(0.55, 'rgba(58,34,20,0.16)');
    gr.addColorStop(0.84, 'rgba(95,62,38,0.22)');
    gr.addColorStop(1, 'rgba(178,132,84,0.34)'); // 사막 흙먼지 밑단 웨더링
    c.fillStyle = gr;
    c.fillRect(x, y, w, h);

    // 가죽 세로 접힘 하이라이트 & 웨스턴 등 요크 스티치
    c.strokeStyle = 'rgba(205,152,96,0.32)';
    c.lineWidth = 1.6;
    c.setLineDash([5, 3]);
    c.beginPath();
    c.moveTo(x, y + h * 0.24);
    c.lineTo(x + w * 0.5, y + h * 0.31);
    c.lineTo(x + w, y + h * 0.24);
    c.stroke();
    // 등 중앙 트임선
    c.setLineDash([]);
    c.strokeStyle = 'rgba(10,5,3,0.58)';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(x + w * 0.5, y + h * 0.52);
    c.lineTo(x + w * 0.5, y + h);
    c.stroke();
  });
  coat.row(0.082, 'rgba(212,164,106,0.62)');
  coat.row(0.095, 'rgba(212,164,106,0.35)');
  // 앞트임 양쪽 가죽 이중 스티치
  both((s) => {
    const ys = [0.94, 0.78, 0.62, 0.44, 0.26, 0.072];
    coat.line(ys.map((y) => [s * (open(y) * R0 + 0.009), y]), 'rgba(214,162,102,0.72)', 1.8, [5, 3]);
    coat.line(ys.map((y) => [s * (open(y) * R0 + 0.019), y]), 'rgba(15,8,4,0.45)', 1.4);
  });

  // 더스터 코트 안감 (따뜻한 적갈색 스웨이드)
  T.grid(28, 4, (u, v) => {
    const y = 0.068 + v * 0.78;
    const a = open(y) + (2 * PI - 2 * open(y)) * u;
    return turn(a, coat.surf(a, y) - 0.008, y);
  }, {
    w: 64, h: 64, flip: true,
    paint(c, k) {
      const gr = c.createLinearGradient(0, k.y, 0, k.y + k.h);
      gr.addColorStop(0, '#3a1b11');
      gr.addColorStop(1, DUSTER_LINING);
      c.fillStyle = gr;
      c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2);
    },
  });

  // 3) 서부 가죽 총잡이 벨트 + 황금 타원 버클
  belt(T, coat, { y: 0.515, h: 0.024, r: 0.004, color: '#3b2012', cloth: 'suede', stitch: true, d: 0.011, n: 36, shade: 0.55 });
  const bucklePos = [0, 0.515, -0.228];
  T.solid(new THREE.TorusGeometry(0.024, 0.0055, 5, 16), GOLD_BRIGHT, { p: bucklePos, s: [1.32, 0.92, 0.75], gloss: 1.0 });
  T.solid(new THREE.BoxGeometry(0.044, 0.028, 0.006), '#6b431c', { p: [0, 0.515, -0.224], gloss: 0.65 });
  T.solid(new THREE.BoxGeometry(0.018, 0.005, 0.007), GOLD_BRIGHT, { p: [0.004, 0.515, -0.231], gloss: 1.0 });

  // 4) 황혼 세라페 판초 (어깨를 덮고 앞·뒤로 V자 드레이프되는 서부 직조 판초)
  const ponchoPos = (a, v) => {
    const pointDip = abs(cos(a)); // 앞(-z)·뒤(+z)에서 1, 양옆에서 0
    const yTop = 0.942 - 0.024 * max(0, cos(a));
    const yBot = 0.635 - 0.195 * pow(pointDip, 1.35);
    const y = yBot + (yTop - yBot) * v;
    const rTop = 0.146;
    const rBot = 0.244 + 0.042 * (1 - pointDip) + 0.012 * sin(a * 8 + 0.3);
    let rad = rTop + (rBot - rTop) * pow(1 - v, 0.58) + 0.007 * sin(a * 6 + 0.5) * (1 - v);
    if (v < 0.88) rad = max(rad, coat.surf(a, y) + 0.012);
    return { rad, y };
  };

  const ponchoO = T.grid(48, 12, (u, v) => {
    const a = u * 2 * PI - PI;
    const { rad, y } = ponchoPos(a, v);
    return turn(a, rad, y);
  }, {
    w: 500, h: 240, edge: 1.0,
    paint(c, o) {
      // 황혼 그라데이션 바탕 (어깨 짙은 석양 진홍 → 테라코타 → 노을 오렌지 → 황금 모래)
      const bg = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      bg.addColorStop(0, '#6c181b');
      bg.addColorStop(0.28, '#a62c1c');
      bg.addColorStop(0.56, '#d9571e');
      bg.addColorStop(0.78, '#e88b26');
      bg.addColorStop(1, '#9e261a');
      c.fillStyle = bg;
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);

      // 수평 세라페 직조 띠 (노을 컬러 + 터키석 포인트)
      const bands = [
        [0.14, 0.045, '#f6c25b'],
        [0.2, 0.025, '#2b1210'],
        [0.24, 0.032, '#147a74'],
        [0.44, 0.06, '#f29f2e'],
        [0.51, 0.025, '#3b1512'],
        [0.55, 0.04, '#fde6a8'],
        [0.72, 0.05, '#137872'],
        [0.78, 0.03, '#f7c948'],
        [0.83, 0.042, '#4a1414'],
      ];
      for (const [fy, fh, col] of bands) {
        c.fillStyle = col;
        c.fillRect(o.x, o.y + o.h * fy, o.w, o.h * fh);
      }

      // 굵은 직조 씨실·날실 결 베이크
      for (let yy = o.y; yy < o.y + o.h; yy += 3) {
        c.fillStyle = yy % 6 === 0 ? 'rgba(255,235,200,0.08)' : 'rgba(25,8,4,0.11)';
        c.fillRect(o.x, yy, o.w, 1.2);
      }
      for (let xx = o.x; xx < o.x + o.w; xx += 6) {
        c.fillStyle = r() < 0.5 ? 'rgba(255,240,210,0.06)' : 'rgba(30,10,5,0.08)';
        c.fillRect(xx, o.y, 1.5, o.h);
      }

      // 남서부 기하학 마름모·지그재그 자수 문양
      const cols = 16, step = o.w / cols;
      for (let i = 0; i < cols; i++) {
        const cx = o.x + (i + 0.5) * step;
        drawDiamond(c, cx, o.y + o.h * 0.34, step * 0.38, 12, '#fde6a8', '#3a1310', 1.6);
        drawDiamond(c, cx, o.y + o.h * 0.34, step * 0.17, 5.5, '#147a74');
        drawDiamond(c, cx, o.y + o.h * 0.64, step * 0.42, 13, '#f7c948', '#521512', 1.6);
        drawDiamond(c, cx, o.y + o.h * 0.64, step * 0.18, 6, '#9e1824');
      }
      // 지그재그 선
      c.strokeStyle = '#fde6a8';
      c.lineWidth = 2.0;
      c.beginPath();
      for (let i = 0; i <= cols * 2; i++) {
        const zx = o.x + (i / (cols * 2)) * o.w;
        const zy = o.y + o.h * (i % 2 === 0 ? 0.85 : 0.89);
        if (i === 0) c.moveTo(zx, zy); else c.lineTo(zx, zy);
      }
      c.stroke();

      // 밑단 프린지(술) 장식 베이크
      const fringeY = o.y + o.h - 14;
      c.fillStyle = '#33120e';
      c.fillRect(o.x, fringeY - 2, o.w, 3);
      for (let xx = o.x + 2; xx < o.x + o.w; xx += 5) {
        c.fillStyle = ((xx / 5) | 0) % 3 === 0 ? '#fde6a8' : ((xx / 5) | 0) % 2 === 0 ? '#f59e0b' : '#d9571e';
        c.fillRect(xx, fringeY, 2.8, 14);
      }

      // 주름 음영 베이크
      for (let i = 0; i < 6; i++) {
        const sx = o.x + ((i + 0.5) / 6) * o.w;
        const sg = c.createLinearGradient(sx - 24, 0, sx + 24, 0);
        sg.addColorStop(0, 'rgba(20,8,4,0)');
        sg.addColorStop(0.5, 'rgba(20,8,4,0.22)');
        sg.addColorStop(1, 'rgba(20,8,4,0)');
        c.fillStyle = sg;
        c.fillRect(sx - 24, o.y + o.h * 0.25, 48, o.h * 0.75);
      }
    },
  });

  // 판초 황금 자수 은은한 발광 맵 (득점 시 react로 반짝임 증폭)
  glowDraws.push((ec) => {
    const o = ponchoO, cols = 16, step = o.w / cols;
    ec.fillStyle = 'rgba(247,201,72,0.55)';
    ec.fillRect(o.x, o.y + o.h * 0.145, o.w, o.h * 0.032);
    ec.fillRect(o.x, o.y + o.h * 0.785, o.w, o.h * 0.022);
    for (let i = 0; i < cols; i++) {
      const cx = o.x + (i + 0.5) * step;
      drawDiamond(ec, cx, o.y + o.h * 0.64, step * 0.24, 7.5, '#ffd76a');
    }
  });

  // 판초 안감 (어두운 적갈색 직물)
  T.grid(28, 3, (u, v) => {
    const a = u * 2 * PI - PI;
    const { rad, y } = ponchoPos(a, v * 0.55);
    return turn(a, rad - 0.006, y);
  }, {
    w: 60, h: 24, flip: true,
    paint(c, o) {
      c.fillStyle = '#4e1613';
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    },
  });

  // 5) 대각선 가죽 탄띠 (Bandolier: 왼쪽 어깨 → 가슴 사선 → 오른쪽 허리 → 등)
  const bandPoint = (u) => {
    const a = (u - 0.5) * 2 * PI; // u=0.5 가 정면 중앙 (a=0)
    // 왼쪽 어깨(a ≈ -0.65)에서 높고(0.92), 오른쪽 허리(a ≈ +1.15)에서 낮음(0.55)
    const y = 0.735 - 0.175 * sin(a - 0.25);
    // 해당 (a, y)에서 판초와 코트 중 바깥쪽 표면을 감싸도록
    const pointDip = abs(cos(a));
    const yTop = 0.942 - 0.024 * max(0, cos(a));
    const yBot = 0.635 - 0.195 * pow(pointDip, 1.35);
    const vP = min(1, max(0, (y - yBot) / max(0.05, yTop - yBot)));
    const rPoncho = y >= yBot ? ponchoPos(a, vP).rad : 0;
    const rSurf = max(rPoncho, coat.surf(a, y)) + 0.008;
    return { a, y, r: rSurf };
  };

  T.grid(36, 3, (u, v) => {
    const { a, y, r: rad } = bandPoint(u);
    const wOff = (v - 0.5) * 0.036;
    const arch = 0.0045 * sin(v * PI);
    return turn(a, rad + arch, y + wOff);
  }, {
    w: 220, h: 32, edge: 0.9,
    paint(c, o) {
      CLOTH.suede(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, LEATHER_BAND, r);
      c.strokeStyle = '#c89254';
      c.lineWidth = 1.4;
      c.setLineDash([4, 2.5]);
      c.beginPath();
      c.moveTo(o.x, o.y + 4); c.lineTo(o.x + o.w, o.y + 4);
      c.moveTo(o.x, o.y + o.h - 4); c.lineTo(o.x + o.w, o.y + o.h - 4);
      c.stroke();
      c.setLineDash([]);
      // 탄환 가죽 고리 표시
      c.fillStyle = '#3d2214';
      for (let i = 0; i < 18; i++) {
        c.fillRect(o.x + ((i + 0.3) / 18) * o.w, o.y + 7, 5, o.h - 14);
      }
    },
  });

  // 탄띠 앞면 황동 탄환 8발 (T.solid, 추가 draw call 없음)
  const shellCyl = new THREE.CylinderGeometry(0.0052, 0.0052, 0.022, 6);
  const bulletTip = new THREE.ConeGeometry(0.0052, 0.009, 6);
  for (let i = 0; i < 8; i++) {
    const u = 0.34 + i * 0.044;
    const { a, y, r: rad } = bandPoint(u);
    const p = turn(a, rad + 0.007, y);
    const rot = [0.12, -a, -0.34];
    T.solid(shellCyl, GOLD_WARM, { p, r: rot, gloss: 1.0 });
    const pTip = turn(a, rad + 0.007, y + 0.0145);
    T.solid(bulletTip, '#b86a34', { p: pTip, r: rot, gloss: 0.9 });
  }
  shellCyl.dispose();
  bulletTip.dispose();

  // 6) 코트 양쪽 카라 라펠 (판초 목선 아래 살짝 드러나는 가죽 깃)
  both((s) => {
    coat.panel(mir([[0.028, 0.95], [0.075, 0.935], [0.068, 0.875], [0.025, 0.895]], s), {
      color: '#3a2217', cloth: 'suede', th: 0.004, out: 0.004, bev: 0.002,
      stitch: 0.005, thread: '#c48d52', shade: 0.35, dens: 360,
    });
  });

  const B = T.done();
  glow(T, B.mesh.body, 0.28, (ec) => {
    for (const fn of glowDraws) fn(ec);
  });
  return B;
}

export const WESTERN_OUTFIT = {
  id: 'series_western',
  name: '황혼의 판초 코트',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'westernOutfitRoot';

    // 1) 정적 판초 + 가죽 더스터 코트 + 탄띠 (1 draw call)
    const M = once(buildWesternBody).mesh;
    const body = M.body;
    body.name = 'westernPonchoCoat';
    group.add(body);

    // 2) 가슴 왼쪽 번쩍이는 황금 보안관 별 배지 (1 draw call)
    const badgeMat = new THREE.MeshPhongMaterial({
      color: GOLD_BRIGHT,
      emissive: '#f59e0b',
      emissiveIntensity: 0.35,
      specular: '#ffffff',
      shininess: 145,
      envMap: envCube('gold'),
      reflectivity: 0.9,
    });
    const badge = new THREE.Mesh(getSheriffStarGeo(), badgeMat);
    badge.position.set(0.075, 0.785, -0.200);
    badge.rotation.set(-0.24, -0.36, 0.06);
    badge.castShadow = true;
    badge.name = 'westernSheriffBadge';
    group.add(badge);

    // 3) 황금 사막 먼지·불티 legendFx (1 draw call)
    let flare = 0;
    const fx = legendFx(group, char, 'body', 'dust', (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0.016));
      flare = max(0, flare - step * 1.4);
      const glint = 0.5 + 0.5 * sin(t * 3.2);
      badgeMat.emissiveIntensity = 0.32 + glint * 0.22 + flare * 1.35;
      badge.scale.setScalar(1 + flare * 0.16);
      body.material.emissiveIntensity = 0.24 + glint * 0.1 + flare * 0.65;
    });

    const react = (kind, n) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
      fx.react(kind, n);
    };

    return { group, update: fx.update, react };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. WESTERN_HAT — 하이눈 카우보이 모자 (series_western, 고급)
   ═══════════════════════════════════════════════════════════════════════ */

function buildWesternHat() {
  const T = tailor({ size: 512, seed: 408, dens: 420 });
  const { r } = T;

  // 앞(-z) 눈썹 위로 깔끔하게 안착하고 뒤로 살짝 젖힌 건슬링거 각도
  tilted(T, [0, 0.095, 0.008], [0.16, 0, 0], () => {
    const rBase = 0.156;
    const crownH = 0.132;

    // 1) 앞쪽이 오목하게 잡힌 카우보이 크라운 (Cattleman Crease)
    T.grid(40, 12, (u, v) => {
      const a = u * 2 * PI - PI; // a=0 앞(-z)
      // 위쪽으로 갈수록 살짝 좁아지며 꼭대기 닫힘
      const topClose = v > 0.84 ? ss(1.0, 0.84, v) : 1.0;
      const taper = 1 - 0.16 * min(v, 0.85);
      // 앞쪽 양옆 핀치(움푹 들어간 멋)
      const pinch = 0.017 * ss(0.25, 0.85, v) * (exp(-pow((abs(a) - 0.48) / 0.36, 2)));
      const rad = max(0.002, (rBase * taper - pinch) * topClose);
      // 정수리 중앙 세로 골(Cattleman crease)
      const crease = 0.025 * exp(-pow(sin(a) / 0.38, 2)) * ss(0.68, 1.0, v);
      const domeY = v <= 0.84 ? (v / 0.84) * (crownH * 0.86) : crownH * (0.86 + 0.14 * sin(((v - 0.84) / 0.16) * (PI / 2)));
      return turn(a, rad, domeY - crease);
    }, {
      ...H, w: 340, h: 160, edge: 1.1,
      paint(c, o) {
        CLOTH.suede(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, LEATHER_SADDLE, r);
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, 'rgba(255,222,180,0.18)');
        gr.addColorStop(0.35, 'rgba(80,42,18,0.1)');
        gr.addColorStop(0.85, 'rgba(30,14,6,0.34)');
        gr.addColorStop(1, 'rgba(18,8,4,0.52)');
        c.fillStyle = gr;
        c.fillRect(o.x, o.y, o.w, o.h);
        // 낡은 가죽 웨더링 스크래치
        c.strokeStyle = 'rgba(235,190,140,0.14)';
        c.lineWidth = 1.2;
        for (let i = 0; i < 24; i++) {
          const sx = o.x + r() * o.w, sy = o.y + r() * o.h;
          c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + 8 + r() * 14, sy + (r() - 0.5) * 6); c.stroke();
        }
      },
    });

    // 2) 넓은 서부 카우보이 챙 (양옆이 위로 말리고 앞·뒤가 살짝 내려오는 클래식 실루엣)
    const brimPos = (a, v, dy = 0) => {
      const rIn = 0.148;
      const rOut = 0.295 + 0.022 * abs(cos(a));
      const rad = rIn + (rOut - rIn) * v;
      const curlUp = 0.056 * (sin(a) * sin(a)) * pow(v, 1.55);
      const dipFrontBack = -0.018 * (cos(a) * cos(a)) * pow(v, 1.35);
      return turn(a, rad, 0.004 + curlUp + dipFrontBack + dy);
    };

    T.grid(44, 7, (u, v) => brimPos(u * 2 * PI - PI, v, 0), {
      ...H, w: 340, h: 120, edge: 1.0,
      paint(c, o) {
        CLOTH.suede(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#623a22', r);
        const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        gr.addColorStop(0, 'rgba(24,11,5,0.48)'); // 챙 끝 어두운 번니싱
        gr.addColorStop(0.2, 'rgba(130,82,46,0.12)');
        gr.addColorStop(0.85, 'rgba(24,11,5,0.36)'); // 크라운 경계 그늘
        gr.addColorStop(1, 'rgba(16,7,3,0.58)');
        c.fillStyle = gr;
        c.fillRect(o.x, o.y, o.w, o.h);
        // 챙 외곽 이중 가죽 스티치
        c.strokeStyle = 'rgba(222,174,112,0.72)';
        c.lineWidth = 1.8;
        c.setLineDash([5, 3]);
        c.beginPath(); c.moveTo(o.x, o.y + 7); c.lineTo(o.x + o.w, o.y + 7); c.stroke();
        c.setLineDash([]);
      },
    });

    // 챙 아랫면 (아래에서 올려다봐도 두께감 유지)
    T.grid(32, 3, (u, v) => brimPos(u * 2 * PI - PI, v, -0.0065), {
      ...H, w: 120, h: 40, flip: true, edge: 1.0,
      paint(c, o) {
        c.fillStyle = '#331c10';
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      },
    });

    // 3) 짙은 가죽 모자 밴드 + 황금 버클
    T.grid(36, 3, (u, v) => {
      const a = u * 2 * PI - PI;
      const rad = rBase + 0.003 + 0.0035 * sin(v * PI);
      return turn(a, rad, 0.006 + v * 0.025);
    }, {
      ...H, w: 220, h: 28, edge: 0.9,
      paint(c, o) {
        CLOTH.suede(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, LEATHER_BAND, r);
        c.strokeStyle = '#d49d56';
        c.lineWidth = 1.4;
        c.setLineDash([4, 2.5]);
        c.beginPath();
        c.moveTo(o.x, o.y + 4); c.lineTo(o.x + o.w, o.y + 4);
        c.moveTo(o.x, o.y + o.h - 4); c.lineTo(o.x + o.w, o.y + o.h - 4);
        c.stroke();
        c.setLineDash([]);
        // 밴드 장식 금빛 리벳
        c.fillStyle = GOLD_BRIGHT;
        for (let i = 0; i < 12; i++) {
          c.beginPath();
          c.arc(o.x + ((i + 0.5) / 12) * o.w, o.y + o.h * 0.5, 2.1, 0, PI * 2);
          c.fill();
        }
      },
    });

    // 황금 서부 버클 (앞왼쪽 a = -0.45)
    const bA = -0.45;
    const bPos = turn(bA, rBase + 0.0085, 0.0185);
    T.solid(new THREE.TorusGeometry(0.015, 0.0036, 5, 14), GOLD_BRIGHT, {
      ...H, p: bPos, r: [0, -bA, 0], s: [1.3, 0.92, 0.72], gloss: 1.0,
    });
    T.solid(new THREE.BoxGeometry(0.014, 0.0038, 0.004), GOLD_WARM, {
      ...H, p: turn(bA, rBase + 0.011, 0.0185), r: [0, -bA, 0], gloss: 1.0,
    });
  });

  return T.done();
}

export const WESTERN_HAT = {
  id: 'series_western',
  name: '하이눈 카우보이 모자',
  grade: 'rare',
  build() {
    const group = new THREE.Group();
    group.name = 'westernHatRoot';

    // 정적 카우보이 모자 (1 draw call, 고급 등급: 파티클 없음)
    const M = once(buildWesternHat).mesh;
    M.head.name = 'westernCowboyHat';
    group.add(M.head);

    return { group, update() {} };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. WESTERN_ACC — 서부 반다나 마스크 (series_western, 고급, attach: 'head')
   ═══════════════════════════════════════════════════════════════════════ */

function buildWesternBandana() {
  const T = tailor({ size: 512, seed: 409, dens: 420 });
  const { r } = T;

  // 1) 얼굴 하단(코~입~턱)을 감싸는 진홍 페이즐리 반다나 + 앞 삼각 드레이프
  const bandanaPos = (a, v, offset = 0) => {
    const frontK = 0.5 + 0.5 * cos(a); // 앞(-z)에서 1, 뒤(+z)에서 0
    // 눈(y=-0.002) 아래 콧등(y=-0.022)에서 시작해 뒤쪽 매듭(y=-0.072)으로 자연스럽게 하강
    const yTop = -0.072 + 0.05 * pow(frontK, 1.3);
    // 앞쪽 턱 아래로 뾰족하게 늘어지는 삼각 끝(y=-0.195), 뒤쪽은 좁은 띠(y=-0.112)
    const yBot = -0.112 - 0.083 * pow(frontK, 1.85);
    const y = yBot + (yTop - yBot) * v;
    const rSphere = sqrt(max(0, HR * HR - y * y));
    // 얼굴 곡면에 밀착 + 앞쪽 하단 삼각 자락은 살짝 앞으로 퍼지며 자연스러운 천 주름
    const drapeOut = 0.032 * (1 - v) * pow(frontK, 2.0) + 0.0038 * sin(a * 9 + 0.4) * (1 - v);
    const rad = max(rSphere + 0.009, 0.114 + 0.025 * frontK) + drapeOut + offset;
    return turn(a, rad, y);
  };

  T.grid(44, 10, (u, v) => bandanaPos(u * 2 * PI - PI, v, 0), {
    ...H, w: 360, h: 180, edge: 1.0,
    paint(c, o) {
      CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, CRIMSON, r);
      // 입체감 음영 (콧등 하이라이트 + 턱 아래 그늘)
      const gr = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      gr.addColorStop(0, 'rgba(255,215,195,0.14)');
      gr.addColorStop(0.45, 'rgba(110,12,20,0.08)');
      gr.addColorStop(1, 'rgba(42,4,10,0.44)');
      c.fillStyle = gr;
      c.fillRect(o.x, o.y, o.w, o.h);

      // 상·하단 클래식 웨스턴 반다나 크림 테두리 라인
      c.fillStyle = CREAM;
      c.fillRect(o.x, o.y + 6, o.w, 3.2);
      c.fillRect(o.x, o.y + 13, o.w, 1.6);
      c.fillRect(o.x, o.y + o.h - 10, o.w, 3.4);
      c.fillRect(o.x, o.y + o.h - 17, o.w, 1.6);

      // 테두리 미니 마름모 패턴
      for (let i = 0; i < 24; i++) {
        const dx = o.x + ((i + 0.5) / 24) * o.w;
        drawDiamond(c, dx, o.y + 22, 3.5, 4.2, CREAM);
        drawDiamond(c, dx, o.y + o.h - 25, 3.5, 4.2, CREAM);
      }

      // 진홍 바탕 위 서부 페이즐리 문양 반복 배치
      const cols = 9;
      for (let i = 0; i < cols; i++) {
        const px = o.x + ((i + 0.5) / cols) * o.w;
        const rot = i % 2 === 0 ? 0.35 : -0.35;
        drawPaisley(c, px, o.y + o.h * 0.42, 0.92, rot);
        drawPaisley(c, px + (o.w / cols) * 0.5, o.y + o.h * 0.68, 0.78, -rot + PI);
      }
      // 미세한 장식 점
      c.fillStyle = 'rgba(247,234,214,0.68)';
      for (let i = 0; i < 42; i++) {
        c.beginPath();
        c.arc(o.x + r() * o.w, o.y + 28 + r() * (o.h - 56), 1.3, 0, PI * 2);
        c.fill();
      }
    },
  });

  // 반다나 앞쪽 안감 (아래서 올려다볼 때 깔끔하게)
  T.grid(24, 3, (u, v) => bandanaPos(u * 2 * PI - PI, v * 0.6, -0.005), {
    ...H, w: 60, h: 24, flip: true, edge: 1.0,
    paint(c, o) {
      c.fillStyle = CRIMSON_DEEP;
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    },
  });

  // 2) 뒤통수 매듭 (+z, y = -0.092)
  T.solid(new THREE.SphereGeometry(0.024, 9, 7), '#8c1520', {
    ...H, p: [0, -0.092, 0.148], s: [1.22, 0.88, 0.78], gloss: 0.15,
  });
  T.solid(new THREE.TorusGeometry(0.017, 0.005, 5, 12), CRIMSON_DEEP, {
    ...H, p: [0, -0.092, 0.156], r: [0.25, 0, 0.3], gloss: 0.1,
  });

  // 3) 뒤 매듭에서 양쪽으로 늘어지는 짧은 반다나 자락 2가닥
  both((s) => {
    T.grid(7, 6, (u, v) => {
      const wNorm = u * 2 - 1; // -1..1
      const taper = 0.25 + 0.75 * v;
      const x = s * (0.014 + (1 - v) * 0.052) + wNorm * 0.018 * taper;
      const y = -0.094 - (1 - v) * 0.072;
      const z = 0.152 + (1 - v) * 0.036 + abs(wNorm) * 0.005;
      return [x, y, z];
    }, {
      ...H, w: 56, h: 56, flip: true, edge: 1.0,
      paint(c, o) {
        CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, CRIMSON, r);
        c.strokeStyle = CREAM;
        c.lineWidth = 2.4;
        c.strokeRect(o.x + 5, o.y + 5, o.w - 10, o.h - 10);
        drawPaisley(c, o.x + o.w * 0.5, o.y + o.h * 0.5, 0.65, s * 0.4);
      },
    });
  });

  return T.done();
}

export const WESTERN_ACC = {
  id: 'series_western',
  name: '서부 반다나 마스크',
  grade: 'rare',
  attach: 'head',
  build() {
    const group = new THREE.Group();
    group.name = 'westernBandanaRoot';

    // 정적 페이즐리 반다나 + 뒤 매듭 (1 draw call, 고급 등급)
    const M = once(buildWesternBandana).mesh;
    M.head.name = 'westernBandana';
    group.add(M.head);

    return { group, update() {} };
  },
};
