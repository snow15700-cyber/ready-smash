// ❄️ 이터널 블리자드 시리즈 코스메틱 (Phase 1): 빙결 군주 로브(신화) · 서리 결정 왕관(전설) · 얼음 수정 단안경(고급)
// 최적화 규격(docs/dev/npc-fine.md): 1024 몸 / 512 머리 아틀라스, 정적 메시 병합, shared/once 캐싱, 풀세트 <= 12 draw calls & <= 18k tris
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from '../util.js';
import { OUTFIT_KIT as K, envCube } from '../outfits.js';
import { R0, ss, tailor, turn } from '../games/residents/tailor.js';
import { both, folds, layer, pipe } from '../games/residents/fine/kit.js';
import { glow, once, tilted } from '../games/npc/fine/parts.js';
import { legendFx } from '../games/npc/fine/legendFx.js';

const { sin, cos, PI, max, min, abs } = Math;

// ── 공용 지오메트리 병합·정규화 도우미 ──
function prepGeo(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], crease = 0.65 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const sc = Array.isArray(s) ? s : [s, s, s];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    new THREE.Vector3(sc[0], sc[1], sc[2]),
  );
  g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g = toCreasedNormals(g, crease);
  return g;
}

function mergeShared(list) {
  const merged = mergeVertices(mergeGeometries(list, false), 1e-5);
  for (const g of list) g.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return shared(merged);
}

// ── 캔버스 눈꽃·서리 문양 도우미 ──
function drawSnowflake(c, x, y, R, color, lw = 1.6) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * PI) / 3);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -R);
    c.moveTo(-R * 0.28, -R * 0.72);
    c.lineTo(0, -R * 0.5);
    c.lineTo(R * 0.28, -R * 0.72);
    c.stroke();
    c.restore();
  }
  c.restore();
}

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

// ── 6각 뾰족 얼음 결정 프리즘 지오메트리 ──
function crystalShardGeo(rBase, h, tipRatio = 0.36, seg = 6) {
  const bodyH = h * (1 - tipRatio);
  const tipH = h * tipRatio;
  const base = new THREE.CylinderGeometry(rBase * 0.76, rBase * 0.28, bodyH, seg, 1, false);
  base.translate(0, bodyH * 0.5, 0);
  const tip = new THREE.ConeGeometry(rBase * 0.76, tipH, seg, 1, false);
  tip.translate(0, bodyH + tipH * 0.5, 0);
  const g = mergeGeometries([base.toNonIndexed(), tip.toNonIndexed()], false);
  base.dispose();
  tip.dispose();
  return g;
}

// ── 블리자드 눈보라 파티클 공용 텍스처 (1회 생성 캐시) ──
let _blizzardTex = null;
function blizzardTex() {
  if (_blizzardTex) return _blizzardTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.28, 'rgba(210,242,255,0.88)');
  rad.addColorStop(0.6, 'rgba(125,211,252,0.32)');
  rad.addColorStop(1, 'rgba(125,211,252,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  drawSnowflake(g, 32, 32, 22, 'rgba(255,255,255,0.95)', 3.2);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return (_blizzardTex = shared(t));
}

/* ═══════════════════════════════════════════════════════════════════════
   1. WINTER_OUTFIT — 빙결 군주 로브 (myth_winter, 신화)
   ═══════════════════════════════════════════════════════════════════════ */
const ICE_DEEP = '#162b52';
const ICE_SILVER = '#e8f5ff';

function buildWinterBody() {
  const T = tailor({ size: 1024, seed: 211 });
  const { r } = T;
  let paintEmissive;

  // 1) 안쪽 빙하 남색 이너 튜닉 (바닥에서 살짝 떠서 부유 실루엣 강조)
  const innerProf = [[0.085, 0.215], [0.24, 0.198], [0.48, 0.185], [0.72, 0.182], [0.86, 0.178]];
  const inner = layer(T, {
    y0: 0.085, y1: 0.955, prof: innerProf, R: 0.178,
    color: '#11203d', cloth: 'plain', w: 320, h: 250, nu: 32, nv: 10,
    amp: 0.004, fold: (a, y) => sin(a * 6) * ss(0.6, 0.1, y),
  });
  inner.zone(0.085, 0.955, (c, x, y, w, h) => {
    const d = c.createLinearGradient(0, y, 0, y + h);
    d.addColorStop(0, 'rgba(130,205,255,0.16)');
    d.addColorStop(0.55, 'rgba(20,40,85,0.15)');
    d.addColorStop(1, 'rgba(120,215,255,0.45)');
    c.fillStyle = d;
    c.fillRect(x, y, w, h);
    // 은빛 수직 격자
    c.strokeStyle = 'rgba(195,235,255,0.22)';
    c.lineWidth = 1.2;
    for (let i = 1; i < 12; i++) {
      const gx = x + (i / 12) * w;
      c.beginPath(); c.moveTo(gx, y); c.lineTo(gx, y + h); c.stroke();
    }
  });
  inner.fade(0.28, 0.085, 0.22);

  // 2) 바깥 빙결 군주 로브 (앞이 우아하게 벌어지고 아래로 퍼지는 결정질 실루엣)
  const open = (y) => 0.06 + 0.27 * ss(0.74, 0.1, y);
  const fWave = folds(0.78, 0.09, 7, 13, 0.56);
  const robeProf = [[0.065, 0.288], [0.22, 0.262], [0.44, 0.228], [0.64, 0.206], [0.8, 0.194]];
  const R = layer(T, {
    y0: 0.065, y1: 0.968, prof: robeProf, R: 0.194, open,
    color: ICE_DEEP, cloth: 'twill', w: 620, h: 420, nu: 56, nv: 16,
    amp: 0.011, fold: (a, y) => fWave(a, y) * 0.85,
    grow: (a, y) => (y < 0.16 ? abs(sin(a * 6)) * 0.012 * ss(0.16, 0.065, y) : 0),
  });
  const ro = R.o;

  // 로브 1024 아틀라스 베이킹: 빙하 실크 광택·서리 그라데이션·눈결정 자수·발광 맥
  const emissiveOps = [];
  R.zone(0.065, 0.968, (c, x, y, w, h) => {
    // 빙하 실크 수직 그라데이션 (어깨 깊은 로열 네이비 → 허리 글레이셔 블루 → 밑단 프로스트 시안)
    const d = c.createLinearGradient(0, y, 0, y + h);
    d.addColorStop(0, 'rgba(12,24,56,0.72)');
    d.addColorStop(0.38, 'rgba(38,88,155,0.34)');
    d.addColorStop(0.74, 'rgba(105,185,245,0.52)');
    d.addColorStop(1, 'rgba(218,244,255,0.88)');
    c.fillStyle = d;
    c.fillRect(x, y, w, h);

    // 실크 사선 하이라이트 밴드 (미리 구운 광택)
    for (const [u, bw, a] of [[0.18, 28, 0.22], [0.46, 36, 0.28], [0.76, 30, 0.24]]) {
      const sg = c.createLinearGradient(x + w * u - bw, 0, x + w * u + bw, 0);
      sg.addColorStop(0, 'rgba(235,248,255,0)');
      sg.addColorStop(0.5, `rgba(235,248,255,${a})`);
      sg.addColorStop(1, 'rgba(235,248,255,0)');
      c.fillStyle = sg;
      c.fillRect(x + w * u - bw, y, bw * 2, h);
    }

    // 결정질 패싯 음영 라인
    c.strokeStyle = 'rgba(200,238,255,0.22)';
    c.lineWidth = 1.4;
    for (let i = 0; i < 12; i++) {
      const px = x + ((i + 0.5) / 12) * w;
      c.beginPath();
      c.moveTo(px, y + h * 0.52);
      c.lineTo(px - w / 24, y + h * 0.78);
      c.lineTo(px, y + h * 0.96);
      c.lineTo(px + w / 24, y + h * 0.78);
      c.closePath();
      c.stroke();
      emissiveOps.push((ec) => {
        ec.strokeStyle = 'rgba(125,211,252,0.75)';
        ec.lineWidth = 2;
        ec.beginPath();
        ec.moveTo(px, y + h * 0.54);
        ec.lineTo(px - w / 26, y + h * 0.78);
        ec.lineTo(px, y + h * 0.95);
        ec.lineTo(px + w / 26, y + h * 0.78);
        ec.closePath();
        ec.stroke();
      });
    }

    // 눈결정 자수 + 서리 반짝이 점
    for (let i = 0; i < 8; i++) {
      const fx = x + ((i + 0.5) / 8) * w;
      const fy = y + h * (i % 2 ? 0.68 : 0.8);
      drawSnowflake(c, fx, fy, 13, 'rgba(238,250,255,0.88)', 1.7);
      emissiveOps.push((ec) => drawSnowflake(ec, fx, fy, 13, '#bae6fd', 2.0));
    }
    for (let i = 0; i < 180; i++) {
      c.fillStyle = i % 3 ? 'rgba(255,255,255,0.75)' : 'rgba(140,220,255,0.55)';
      c.beginPath();
      c.arc(x + r() * w, y + h * (0.25 + r() * 0.75), 0.7 + r() * 1.5, 0, 7);
      c.fill();
    }
  });

  // 밑단 은빛·빙결 이중 트림
  R.zone(0.065, 0.125, (c, x, y, w, h) => {
    c.fillStyle = 'rgba(225,246,255,0.92)';
    c.fillRect(x, y, w, 3.2);
    c.fillRect(x, y + h - 5, w, 6);
    for (let i = 0; i < 28; i++) {
      const dx = x + ((i + 0.5) / 28) * w;
      drawDiamond(c, dx, y + h * 0.52, 5.5, 9, '#7dd3fc', '#ffffff', 1);
    }
    emissiveOps.push((ec) => {
      ec.fillStyle = '#93dcff';
      ec.fillRect(x, y, w, 3.5);
      ec.fillRect(x, y + h - 5, w, 5.5);
    });
  });

  // 앞트임 양쪽 은빛 서리 트리밍 패널
  both((s) => {
    const edgeX = (y, d) => s * (open(y) * R0 + d);
    const ys = [0.95, 0.78, 0.6, 0.42, 0.24, 0.075];
    R.panel(
      [...ys.map((y) => [edgeX(y, -0.002), y]), ...[...ys].reverse().map((y) => [edgeX(y, 0.015), y])],
      { color: ICE_SILVER, cloth: 'plain', stitch: 0, th: 0.004, out: 0.002, bev: 0.002, shade: 0.35, dens: 360, cut: 0.1 },
    );
  });

  // 로브 안감 (밝은 빙하 시안)
  T.grid(32, 4, (u, v) => {
    const y = 0.068 + v * 0.78;
    const a = open(y) + (2 * PI - 2 * open(y)) * u;
    return turn(a, R.surf(a, y) - 0.008, y);
  }, {
    w: 90, h: 90, flip: true,
    paint(c, k) {
      const d = c.createLinearGradient(0, k.y, 0, k.y + k.h);
      d.addColorStop(0, '#1e4e7a');
      d.addColorStop(1, '#9be2ff');
      c.fillStyle = d;
      c.fillRect(k.x - 1, k.y - 1, k.w + 2, k.h + 2);
    },
  });

  // 3) 중앙 앞 스톨(예복 띠) — 이너 튜닉 위에 은빛 빙결 문양
  inner.panel(
    [[-0.044, 0.84], [0.044, 0.84], [0.056, 0.14], [0, 0.095], [-0.056, 0.14]],
    {
      color: '#1b3e6e', cloth: 'twill', th: 0.005, out: 0.004, bev: 0.002,
      stitch: 0.006, thread: 'rgba(220,245,255,0.85)', shade: 0.4, dens: 360, cut: 0.09,
      draw(c, px, py, o) {
        c.strokeStyle = '#cfefff';
        c.lineWidth = 2.4;
        c.strokeRect(o.x + 5, o.y + 5, o.w - 10, o.h - 14);
        for (const yv of [0.66, 0.48, 0.3, 0.18]) {
          drawDiamond(c, px(0), py(yv), 10, 15, '#7dd3fc', '#ffffff', 1.4);
        }
        emissiveOps.push((ec) => {
          for (const yv of [0.66, 0.48, 0.3]) {
            drawDiamond(ec, px(0), py(yv), 9, 13, '#7dd3fc');
          }
        });
      },
    },
  );

  // 4) 허리 빙결 새시 벨트 (입체 띠 + 중앙 얼음 브로치)
  T.grid(36, 4, (u, v) => {
    const a = u * 2 * PI - PI;
    const p = [[-1, 0], [-0.7, 0.011], [0, 0.014], [0.7, 0.011], [1, 0]][Math.round(v * 4)];
    const y = 0.56 + p[0] * 0.026 - 0.012 * cos(a);
    const rr = max(R.surf(a, 0.56), inner.surf(a, 0.56)) + 0.003 + p[1];
    return turn(a, rr, y);
  }, {
    w: 300, h: 36,
    paint(c, o) {
      const d = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      d.addColorStop(0, '#eef8ff');
      d.addColorStop(0.5, '#68b8f0');
      d.addColorStop(1, '#26588c');
      c.fillStyle = d;
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      c.fillStyle = '#ffffff';
      c.fillRect(o.x, o.y + 3, o.w, 2);
      c.fillRect(o.x, o.y + o.h - 5, o.w, 2);
    },
  });
  R.ring(0.52, 0.6, 0.45);

  // 5) 드라마틱한 빙결 군주 하이 칼라 (뒷목~양옆을 감싸며 위·바깥으로 펼쳐짐, 앞 -z는 열어 얼굴/악세서리 방해 X)
  const collarOpen = 0.58;
  T.grid(28, 5, (u, v) => {
    const a = collarOpen + (2 * PI - 2 * collarOpen) * u;
    const backFactor = 0.5 - 0.5 * cos(a); // 등(+z)에서 1, 앞쪽 끝에서 0
    const flare = v * (0.045 + 0.045 * backFactor);
    const hCollar = 0.075 + 0.082 * backFactor + 0.014 * abs(sin(a * 4)) * v;
    const rCol = 0.148 + flare;
    const yCol = 0.915 + v * hCollar;
    return turn(a, rCol, yCol);
  }, {
    w: 280, h: 78, edge: 1.0,
    paint(c, o) {
      const d = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      d.addColorStop(0, '#e8f7ff');
      d.addColorStop(0.28, '#66bef5');
      d.addColorStop(1, '#1a3868');
      c.fillStyle = d;
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      c.fillStyle = '#ffffff';
      c.fillRect(o.x, o.y + 2, o.w, 3.5);
      emissiveOps.push((ec) => {
        ec.fillStyle = '#a5e6ff';
        ec.fillRect(o.x, o.y + 2, o.w, 4);
      });
    },
  });
  // 칼라 안쪽면 (등 쪽에서 봐도 두께감 있게)
  T.grid(24, 3, (u, v) => {
    const a = collarOpen + (2 * PI - 2 * collarOpen) * u;
    const backFactor = 0.5 - 0.5 * cos(a);
    const flare = v * (0.045 + 0.045 * backFactor);
    const hCollar = 0.075 + 0.082 * backFactor + 0.014 * abs(sin(a * 4)) * v;
    return turn(a, 0.141 + flare, 0.915 + v * hCollar);
  }, {
    w: 60, h: 24, flip: true,
    paint(c, o) {
      c.fillStyle = '#8ad6ff';
      c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
    },
  });

  // 6) 어깨 결정 견장(Pauldrons) + 가슴 빙결 다이아 브로치 + 은빛 사슬
  const shardLg = crystalShardGeo(0.024, 0.095, 0.42, 6);
  const shardSm = crystalShardGeo(0.016, 0.062, 0.42, 6);
  const gemOct = new THREE.OctahedronGeometry(0.03, 0);
  both((s) => {
    // 어깨 장식 받침판
    T.solid(new THREE.SphereGeometry(0.062, 10, 7, 0, PI * 2, 0, PI * 0.55), ICE_SILVER, {
      p: [s * 0.175, 0.875, 0.005], r: [0.05, 0, -s * 0.52], s: [1.15, 0.65, 1.05], gloss: 0.95, edge: 0.5,
    });
    // 어깨에서 솟는 3개의 뾰족한 서리 결정
    T.solid(shardLg, '#9ee0ff', { p: [s * 0.19, 0.895, 0.01], r: [0.12, 0, -s * 0.72], gloss: 1.0, edge: 0.2 });
    T.solid(shardSm, '#d8f4ff', { p: [s * 0.175, 0.905, -0.025], r: [-0.22, 0, -s * 0.52], gloss: 1.0, edge: 0.2 });
    T.solid(shardSm, '#7dd3fc', { p: [s * 0.18, 0.89, 0.042], r: [0.32, 0, -s * 0.85], gloss: 1.0, edge: 0.2 });
  });
  // 가슴 중앙 빙결 보석 브로치 & 은빛 연결 체인
  T.solid(gemOct, '#7dd3fc', { p: [0, 0.845, -0.206], s: [0.85, 1.32, 0.55], gloss: 1.0, edge: 0.15 });
  T.solid(new THREE.TorusGeometry(0.033, 0.0055, 5, 6), ICE_SILVER, { p: [0, 0.845, -0.201], s: [0.95, 1.25, 1], gloss: 1.0 });
  T.solid(pipe([[-0.125, 0.875, -0.155], [-0.065, 0.842, -0.198], [0, 0.845, -0.204], [0.065, 0.842, -0.198], [0.125, 0.875, -0.155]], 0.0042, 14, 5), ICE_SILVER, { gloss: 1.0 });
  // 허리 중앙 보석
  T.solid(gemOct, '#a5e6ff', { p: [0, 0.548, -0.225], s: [0.75, 1.1, 0.45], gloss: 1.0, edge: 0.15 });

  shardLg.dispose();
  shardSm.dispose();
  gemOct.dispose();

  paintEmissive = (ec) => {
    for (const fn of emissiveOps) fn(ec);
    // 로브 테두리 은은한 얼음 빛
    ec.fillStyle = 'rgba(125,211,252,0.35)';
    ec.fillRect(ro.x, ro.y + ro.h - 14, ro.w, 12);
  };

  const B = T.done();
  glow(T, B.mesh.body, 0.32, paintEmissive);
  return B;
}

// ── 각성 1단계(10~19): 반투명 다면체 서리 날개 1짝 지오메트리 (좌/우 미러, 각 1 draw call) ──
let _wingGeos = null;
function getWingGeos() {
  if (_wingGeos) return _wingGeos;
  const makeSide = (sign) => {
    const parts = [];
    // 5개의 겹쳐진 날카로운 얼음 결정 깃털 + 중심 척추
    const feathers = [
      { x: 0.16, y: 0.24, z: 0.05, rz: -0.68, ry: -0.26, rx: 0.08, r: 0.044, h: 0.52 },
      { x: 0.22, y: 0.12, z: 0.07, rz: -1.04, ry: -0.32, rx: 0.06, r: 0.04, h: 0.46 },
      { x: 0.2, y: -0.02, z: 0.06, rz: -1.42, ry: -0.28, rx: 0.04, r: 0.035, h: 0.38 },
      { x: 0.14, y: -0.14, z: 0.04, rz: -1.86, ry: -0.22, rx: 0.02, r: 0.028, h: 0.3 },
      { x: 0.08, y: -0.22, z: 0.02, rz: -2.28, ry: -0.16, rx: 0.0, r: 0.022, h: 0.22 },
    ];
    // 날개 뿌리 결정 허브
    const hub = new THREE.OctahedronGeometry(0.052, 0);
    parts.push(prepGeo(hub, { p: [sign * 0.03, 0.04, 0.01], s: [0.9, 1.3, 0.45], crease: 0.1 }));
    hub.dispose();

    for (const f of feathers) {
      const sh = crystalShardGeo(f.r, f.h, 0.45, 6);
      parts.push(prepGeo(sh, {
        p: [sign * f.x * 0.36, f.y * 0.35, f.z * 0.4],
        r: [f.rx, sign * f.ry, sign * f.rz],
        s: [1.15, 1.0, 0.28],
        crease: 0.15,
      }));
      sh.dispose();
    }
    return mergeShared(parts);
  };
  return (_wingGeos = { L: makeSide(-1), R: makeSide(1) });
}

// ── 각성 2단계(20+): 등 뒤 회전 육각 얼음 후광 고리 (1 draw call) ──
let _haloGeo = null;
function getHaloGeo() {
  if (_haloGeo) return _haloGeo;
  const parts = [];
  // 바깥 육각 링
  const outerRing = new THREE.TorusGeometry(0.36, 0.014, 5, 6);
  parts.push(prepGeo(outerRing, { r: [0, 0, PI / 6], crease: 0.2 }));
  outerRing.dispose();

  // 안쪽 30도 회전된 육각 링 (6각성 실루엣)
  const innerRing = new THREE.TorusGeometry(0.27, 0.009, 4, 6);
  parts.push(prepGeo(innerRing, { crease: 0.2 }));
  innerRing.dispose();

  // 6방향 외곽 얼음 창 + 안쪽 연결 살대
  const spike = crystalShardGeo(0.022, 0.14, 0.55, 4);
  const spoke = new THREE.CylinderGeometry(0.0055, 0.0055, 0.12, 4);
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3 + PI / 6;
    parts.push(prepGeo(spike, {
      p: [cos(a) * 0.35, sin(a) * 0.35, 0],
      r: [0, 0, a - PI / 2],
      s: [1, 1, 0.45],
      crease: 0.15,
    }));
    parts.push(prepGeo(spoke, {
      p: [cos(a) * 0.31, sin(a) * 0.31, 0],
      r: [0, 0, a - PI / 2],
      crease: 0.2,
    }));
  }
  spike.dispose();
  spoke.dispose();
  return (_haloGeo = mergeShared(parts));
}

// ── 블리자드 소용돌이 파티클 시스템 (1 draw call) ──
function makeBlizzardParticles(parent) {
  const MAX_N = 36;
  const P = new Float32Array(MAX_N * 3);
  const C = new Float32Array(MAX_N * 4);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(P, 3);
  const ca = new THREE.BufferAttribute(C, 4);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);

  const mat = new THREE.PointsMaterial({
    map: blizzardTex(),
    size: 0.068,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'winterBlizzard';
  pts.userData.myFade = true;
  pts.userData.fx = true;
  pts.userData.fxKeep = true;
  pts.onBeforeRender = (_, __, cam) => {
    mat.size = 0.068 * cam.projectionMatrix.elements[5];
  };
  parent.add(pts);

  const cIce = new THREE.Color('#e0f7ff');
  const cCyan = new THREE.Color('#7dd3fc');
  const cWhite = new THREE.Color('#ffffff');
  const cols = [cWhite, cIce, cCyan];

  return {
    pts,
    update(t, stage, fpK, flare) {
      const count = stage >= 2 ? MAX_N : stage >= 1 ? 20 : (flare > 0.05 ? 18 : 10);
      geo.setDrawRange(0, count);
      const speed = stage >= 2 ? 1.55 : stage >= 1 ? 0.95 : 0.45;
      const radiusBase = stage >= 2 ? 0.44 : stage >= 1 ? 0.37 : 0.32;
      const alphaScale = (stage >= 2 ? 0.95 : stage >= 1 ? 0.78 : 0.55) * (1 + flare * 0.45) * fpK;

      for (let i = 0; i < count; i++) {
        const seed = i * 0.6180339;
        const life = (t * (0.18 + (i % 5) * 0.04) * speed + seed) % 1;
        const swirl = i * 2.39996 + t * (stage >= 2 ? 2.1 : 0.75) * (i % 2 ? 1 : -0.75);
        const rad = radiusBase * (0.72 + 0.38 * sin(i * 4.7 + t * 0.9)) + (stage >= 2 ? (1 - life) * 0.14 : 0);
        const y = 0.08 + (1 - life) * 1.15;

        P[i * 3] = cos(swirl) * rad;
        P[i * 3 + 1] = y;
        P[i * 3 + 2] = sin(swirl) * rad;

        const col = cols[i % 3];
        const fade = min(1, sin(life * PI) * 1.45);
        const twinkle = 0.65 + 0.35 * sin(t * 5.2 + i * 2.1);
        C[i * 4] = col.r;
        C[i * 4 + 1] = col.g;
        C[i * 4 + 2] = col.b;
        C[i * 4 + 3] = min(1, fade * twinkle * alphaScale);
      }
      pa.needsUpdate = ca.needsUpdate = true;
    },
  };
}

export const WINTER_OUTFIT = {
  id: 'myth_winter',
  name: '빙결 군주 로브',
  grade: 'myth',
  build(char) {
    const group = new THREE.Group();
    group.name = 'winterOutfitRoot';

    // 부유 모션용 내부 그룹 (초기 y=0으로 썸네일 프레이밍 안정, update에서 부드럽게 부유)
    const hover = new THREE.Group();
    group.add(hover);

    const M = once(buildWinterBody).mesh;
    const body = M.body;
    body.name = 'winterRobe';
    hover.add(body);

    // 각성 1단계(n >= 10): 등 뒤 반투명 서리 날개 2짝
    const wingGeos = getWingGeos();
    const wingMat = new THREE.MeshPhongMaterial({
      color: '#d8f3ff',
      emissive: '#38bdf8',
      emissiveIntensity: 0.45,
      specular: '#ffffff',
      shininess: 120,
      envMap: envCube('steel'),
      reflectivity: 0.72,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const wingPivotL = new THREE.Group();
    wingPivotL.position.set(-0.075, 0.72, 0.165);
    const wingMeshL = new THREE.Mesh(wingGeos.L, wingMat);
    wingMeshL.userData.myFade = true;
    wingMeshL.userData.fx = true;
    wingMeshL.userData.fxKeep = true;
    wingPivotL.add(wingMeshL);
    wingPivotL.visible = false;

    const wingPivotR = new THREE.Group();
    wingPivotR.position.set(0.075, 0.72, 0.165);
    const wingMeshR = new THREE.Mesh(wingGeos.R, wingMat);
    wingMeshR.userData.myFade = true;
    wingMeshR.userData.fx = true;
    wingMeshR.userData.fxKeep = true;
    wingPivotR.add(wingMeshR);
    wingPivotR.visible = false;

    hover.add(wingPivotL, wingPivotR);

    // 각성 2단계(n >= 20): 등 뒤 육각 얼음 후광 고리
    const haloMat = new THREE.MeshPhongMaterial({
      color: '#e8f8ff',
      emissive: '#7dd3fc',
      emissiveIntensity: 0.65,
      specular: '#ffffff',
      shininess: 130,
      envMap: envCube('steel'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(getHaloGeo(), haloMat);
    halo.position.set(0, 0.86, 0.255);
    halo.userData.myFade = true;
    halo.userData.fx = true;
    halo.userData.fxKeep = true;
    halo.visible = false;
    hover.add(halo);

    // 블리자드 눈보라 파티클 (1 draw call)
    const blizzard = makeBlizzardParticles(group);

    // 상태
    const cheer = char?.group ? K.cheerWatch(char) : null;
    let rallyN = 0;
    let stage = 0; // 0: <10, 1: 10~19, 2: >=20
    let wingOpen = 0;
    let haloOpen = 0;
    let firstPerson = false;
    let flare = 0;
    let hoverBlend = 0;

    const getFpFactor = () => {
      if (firstPerson) return 0.14;
      const op = [].concat(char?.opacity?.() ?? 1)[0];
      return op < 1 ? 0.14 : 1;
    };

    const applyFxOpacity = () => {
      const fpK = getFpFactor();
      wingMat.opacity = wingOpen * 0.78 * fpK;
      haloMat.opacity = haloOpen * 0.84 * fpK;
      wingPivotL.visible = wingOpen > 0.01;
      wingPivotR.visible = wingOpen > 0.01;
      halo.visible = haloOpen > 0.01;
    };

    const setRally = (n) => {
      rallyN = max(0, n | 0);
      const next = rallyN >= 20 ? 2 : rallyN >= 10 ? 1 : 0;
      const woke = next > stage;
      if (woke) flare = 1;
      stage = next;
      return woke;
    };

    const setFirstPerson = (isMe) => {
      firstPerson = !!isMe;
      applyFxOpacity();
    };

    const react = (kind) => {
      if (kind === 'score' || kind === 'perfect' || kind === 'smash') flare = 1;
    };

    const update = (t, dt = 0.016) => {
      const step = min(0.1, max(0, dt || 0.016));
      if (cheer?.()) flare = 1;
      flare = max(0, flare - step * 1.15);

      // 부드러운 부유 모션 (캡슐 실루엣 탈피)
      hoverBlend = min(1, hoverBlend + step * 3.5);
      hover.position.y = hoverBlend * (0.018 + sin(t * 2.15) * 0.02);
      hover.rotation.z = hoverBlend * sin(t * 1.05) * 0.018;

      // 각성 단계별 부드러운 전개 보간
      const wantWing = stage >= 1 ? 1 : 0;
      const wantHalo = stage >= 2 ? 1 : 0;
      wingOpen += (wantWing - wingOpen) * min(1, step * 5.2);
      haloOpen += (wantHalo - haloOpen) * min(1, step * 4.5);
      if (abs(wantWing - wingOpen) < 0.002) wingOpen = wantWing;
      if (abs(wantHalo - haloOpen) < 0.002) haloOpen = wantHalo;

      // 로브 빙결 발광 맥동
      const baseGlow = stage >= 2 ? 0.85 : stage >= 1 ? 0.58 : 0.3;
      body.material.emissiveIntensity = baseGlow + sin(t * 2.4) * 0.1 + flare * 0.55;

      // 서리 날개 전개 및 호흡
      if (wingOpen > 0.01) {
        const s = 0.25 + 0.75 * wingOpen;
        const flap = sin(t * 2.3) * 0.075 + flare * 0.12;
        const foldY = (1 - wingOpen) * 0.75;
        wingPivotL.scale.setScalar(s);
        wingPivotR.scale.setScalar(s);
        wingPivotL.rotation.set(0.05, -foldY - flap, -flap * 0.5);
        wingPivotR.rotation.set(0.05, foldY + flap, flap * 0.5);
        wingMat.emissiveIntensity = (stage >= 2 ? 0.72 : 0.48) + sin(t * 3.1) * 0.12 + flare * 0.55;
      }

      // 육각 얼음 후광 고리 회전
      if (haloOpen > 0.01) {
        const hs = 0.35 + 0.65 * haloOpen + flare * 0.08;
        halo.scale.setScalar(hs);
        halo.rotation.z = t * 0.72;
        halo.rotation.y = sin(t * 1.1) * 0.1;
        haloMat.emissiveIntensity = 0.68 + sin(t * 3.8) * 0.15 + flare * 0.65;
      }

      applyFxOpacity();
      blizzard.update(t, stage, getFpFactor(), flare);
    };

    return { group, update, react, setRally, setFirstPerson };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   2. WINTER_HAT — 서리 결정 왕관 (series_winter, 전설)
   ═══════════════════════════════════════════════════════════════════════ */
const HR = 0.16;

function buildWinterCrownBase() {
  const T = tailor({ size: 512, seed: 212, dens: 420 });
  const H = { to: 'head' };
  const bandR = 0.138;
  const gems = [];

  tilted(T, [0, 0.092, 0.01], [0.24, 0, 0], () => {
    // 은빛 빙결 서클릿 밴드 (앞 눈썹 y=0.06 위로 깔끔하게 안착)
    T.grid(36, 3, (u, v) => {
      const a = u * 2 * PI - PI;
      const wave = 0.008 * cos(a * 6) * v;
      const rBand = bandR - v * 0.006 + 0.004 * sin(v * PI);
      return turn(a, rBand, v * 0.036 + wave);
    }, {
      ...H, w: 380, h: 68, edge: 0.9,
      paint(c, o) {
        const d = c.createLinearGradient(0, o.y, 0, o.y + o.h);
        d.addColorStop(0, '#ffffff');
        d.addColorStop(0.45, '#b8dcf7');
        d.addColorStop(1, '#4b78ad');
        c.fillStyle = d;
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
        // 상·하 은선 테두리
        c.fillStyle = '#ffffff';
        c.fillRect(o.x, o.y + 3, o.w, 3);
        c.fillRect(o.x, o.y + o.h - 6, o.w, 3);
        // 6각 얼음 보석 세팅
        for (let i = 0; i < 6; i++) {
          const gx = o.x + ((i + 0.5) / 6) * o.w;
          const gy = o.y + o.h * 0.52;
          gems.push([gx, gy]);
          drawDiamond(c, gx, gy, 7.5, 11.5, '#38bdf8', '#ffffff', 1.6);
        }
      },
    });
    // 밴드 안쪽 면
    T.grid(24, 1, (u, v) => turn(u * 2 * PI - PI, bandR - 0.007, v * 0.032), {
      ...H, w: 48, h: 14, flip: true,
      paint(c, o) {
        c.fillStyle = '#294978';
        c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2);
      },
    });
    // 상·하 은빛 림 링
    T.solid(new THREE.TorusGeometry(bandR + 0.002, 0.0045, 5, 36), ICE_SILVER, { ...H, p: [0, 0.003, 0], r: [PI / 2, 0, 0], gloss: 1.0 });
    T.solid(new THREE.TorusGeometry(bandR - 0.004, 0.0038, 5, 36), '#b8e3ff', { ...H, p: [0, 0.034, 0], r: [PI / 2, 0, 0], gloss: 1.0 });
  });

  const B = T.done();
  glow(T, B.mesh.head, 0.55, (c) => {
    for (const [gx, gy] of gems) drawDiamond(c, gx, gy, 7, 10.5, '#7dd3fc');
  });
  return B;
}

let _crownCrystalsGeo = null;
function getCrownCrystalsGeo() {
  if (_crownCrystalsGeo) return _crownCrystalsGeo;
  const parts = [];
  const bandR = 0.135;

  // 6개의 메인 뾰족 얼음 결정 첨탑 (앞 중앙이 가장 웅장함, -z = 각도 0)
  const heights = [0.145, 0.102, 0.082, 0.072, 0.082, 0.102];
  const radii = [0.023, 0.017, 0.015, 0.014, 0.015, 0.017];
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3;
    const h = heights[i];
    const rad = radii[i];
    const sh = crystalShardGeo(rad, h, 0.44, 6);
    const [x, y, z] = turn(a, bandR, 0.024);
    // 바깥쪽으로 살짝 펼쳐지도록 기울임
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16 * cos(a), 0, -0.16 * sin(a)));
    const e = new THREE.Euler().setFromQuaternion(q);
    parts.push(prepGeo(sh, { p: [x, y, z], r: [e.x, e.y, e.z], s: [1, 1, 0.72], crease: 0.15 }));
    sh.dispose();

    // 사이사이 작은 서리 결정 6개
    const am = a + PI / 6;
    const sm = crystalShardGeo(0.01, 0.046, 0.48, 5);
    const [sx, sy, sz] = turn(am, bandR, 0.022);
    parts.push(prepGeo(sm, { p: [sx, sy, sz], r: [-0.22 * cos(am), 0, -0.22 * sin(am)], crease: 0.15 }));
    sm.dispose();
  }

  // 중앙 첨탑 위 작은 마름모 별 보석
  const starGem = new THREE.OctahedronGeometry(0.016, 0);
  parts.push(prepGeo(starGem, { p: [0, 0.19, -bandR - 0.022], s: [0.85, 1.35, 0.65], crease: 0.1 }));
  starGem.dispose();

  return (_crownCrystalsGeo = mergeShared(parts));
}

export const WINTER_HAT = {
  id: 'series_winter',
  name: '서리 결정 왕관',
  grade: 'legend',
  build(char) {
    const group = new THREE.Group();
    group.name = 'winterCrownRoot';

    const M = once(buildWinterCrownBase).mesh;
    group.add(M.head);

    // 반투명 6포인트 얼음 결정 첨탑 (1 draw call)
    const crystalMat = new THREE.MeshPhongMaterial({
      color: '#d8f4ff',
      emissive: '#38bdf8',
      emissiveIntensity: 0.42,
      specular: '#ffffff',
      shininess: 125,
      envMap: envCube('steel'),
      reflectivity: 0.75,
      transparent: true,
      opacity: 0.84,
      depthWrite: true,
    });
    crystalMat.userData.baseOp = 0.84;

    const crystals = new THREE.Mesh(getCrownCrystalsGeo(), crystalMat);
    crystals.position.set(0, 0.092, 0.01);
    crystals.rotation.x = 0.24;
    crystals.castShadow = true;
    group.add(crystals);

    let burst = 0;
    const fx = legendFx(group, char, 'head', 'flake', (t, dt = 0.016) => {
      burst = max(0, burst - min(0.1, dt) * 1.4);
      const shimmer = 0.42 + sin(t * 2.8) * 0.12 + burst * 0.75;
      crystalMat.emissiveIntensity = shimmer;
      M.head.material.emissiveIntensity = 0.52 + sin(t * 2.2) * 0.1 + burst * 0.55;
      const sc = 1 + burst * 0.06;
      crystals.scale.setScalar(sc);
    });

    return {
      group,
      update(t, dt) {
        fx.update(t, dt);
      },
      react(kind) {
        fx.react(kind);
        if (kind === 'score' || kind === 'perfect' || kind === 'smash') burst = 1;
      },
    };
  },
};

/* ═══════════════════════════════════════════════════════════════════════
   3. WINTER_ACC — 얼음 수정 단안경 (series_winter, 고급, attach: 'head')
   ═══════════════════════════════════════════════════════════════════════ */
let _monocleGeos = null;
function getMonocleGeos() {
  if (_monocleGeos) return _monocleGeos;
  const frameParts = [];

  // 얇은 은빛 육각형 프레임
  const rim = new THREE.TorusGeometry(0.039, 0.0042, 5, 6);
  frameParts.push(prepGeo(rim, { r: [0, 0, PI / 6], crease: 0.2 }));
  rim.dispose();

  // 바깥쪽 관자놀이 작은 서리 결정 장식
  const sideGem = crystalShardGeo(0.0075, 0.026, 0.45, 5);
  frameParts.push(prepGeo(sideGem, { p: [0.044, 0.006, 0.002], r: [0, 0, -1.35], crease: 0.15 }));
  sideGem.dispose();

  // 관자놀이로 이어지는 얇은 은빛 단안경 체인 (머리 곡면 반지름 ~0.168 따라감)
  const chain = pipe([
    [0.039, 0.002, 0.002],
    [0.062, -0.008, 0.022],
    [0.084, -0.022, 0.055],
    [0.095, -0.02, 0.095],
  ], 0.0022, 12, 4);
  frameParts.push(prepGeo(chain, { crease: 0.5 }));
  chain.dispose();

  // 육각형 얼음 수정 렌즈 (1 draw call)
  const lensCyl = new THREE.CylinderGeometry(0.037, 0.037, 0.0026, 6);
  const lens = mergeShared([prepGeo(lensCyl, { r: [PI / 2, PI / 6, 0], crease: 0.2 })]);
  lensCyl.dispose();

  return (_monocleGeos = { frame: mergeShared(frameParts), lens });
}

export const WINTER_ACC = {
  id: 'series_winter',
  name: '얼음 수정 단안경',
  grade: 'rare',
  attach: 'head',
  build() {
    const group = new THREE.Group();
    group.name = 'winterMonocleRoot';

    // 캐릭터 오른쪽 눈(+x, 정면 -z, 머리 반지름 0.16 바깥)에 밀착 배치
    const anchor = new THREE.Group();
    const angle = 0.4;
    const rad = HR + 0.011;
    anchor.position.set(sin(angle) * rad, 0.004, -cos(angle) * rad);
    anchor.rotation.set(0.04, -angle, 0.03);
    group.add(anchor);

    const { frame: frameGeo, lens: lensGeo } = getMonocleGeos();

    const frameMat = new THREE.MeshPhongMaterial({
      color: '#e6f4ff',
      emissive: '#38bdf8',
      emissiveIntensity: 0.22,
      specular: '#ffffff',
      shininess: 115,
      envMap: envCube('steel'),
      reflectivity: 0.8,
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.castShadow = true;
    anchor.add(frame);

    const lensMat = new THREE.MeshPhongMaterial({
      color: '#bae6fd',
      emissive: '#7dd3fc',
      emissiveIntensity: 0.3,
      specular: '#ffffff',
      shininess: 140,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    lensMat.userData.baseOp = 0.42;
    const lens = new THREE.Mesh(lensGeo, lensMat);
    anchor.add(lens);

    return {
      group,
      update(t) {
        const glint = 0.5 + 0.5 * sin(t * 2.6);
        lensMat.emissiveIntensity = 0.22 + glint * 0.26;
        frameMat.emissiveIntensity = 0.18 + glint * 0.12;
      },
    };
  },
};
