// 🚗 '강화하시고, 출발!' 3D 튜닝 조립기 (docs/dev/carup.md 3장 · 참고 그림 docs/dev/ref/carup/)
//  - 공용 재질(arena-cars.js CARMAT)을 절대 직접 바꾸지 않음 → 여러 대 나란히/비교 안전
//  - 진짜 빛(PointLight) 0개 → 네온·불꽃·등 번짐은 캔버스 빛 판·가산 합성으로 가볍게
//  - 앞 = -z, 뒤 = +z, 바퀴 바닥 = y 0
import * as THREE from 'three';
import { CAR_SPECS, makeCar } from '../../arena-cars.js';
import { CARUP_CAR_BY_ID } from './levels.js';
import { buildSculptedRoadster } from './roadsterBodies.js';
import { buildSculptedSuv, buildSculptedLight } from './suvLightBodies.js';
import { buildRealRoadster } from './realRoadster.js';
import { buildRealClosed } from './realClosed.js';
import { realWheel } from './realWheel.js';
import { sheet } from './bodyLoft.js';
import { bladeGeo, bladesOf } from './bigFx.js';
import { FX_NEW, GLOW, createDriveFx, createFlame, rimAt, rimGlow, spillGeo, spillMat, spillTex } from './driveFx.js';
import { buildSculptedDrift, buildSculptedTime } from './driftTimeBodies.js';

// 차종별 부품 앵커 (src/arena-cars.js 치수·캐빈 좌표와 맞춤)
const CAR_FIT = {
  roadster: {
    tireW: 0.32, wheelX: 1.13,
    hood: { z0: -2.14, z1: -0.45, y: 0.905 },
    trunk: { z0: 1.48, z1: 2.15, y: 0.905 },
    roof: null,
    wing: { z: 1.88, y: 0.90, w: 2.68, h: 0.74 },
    door: { zFront: -0.42, len: 1.32, y: 0.62, h: 0.56, x: 1.17 },
    sideWing: { z: 0.28, y: 0.58, span: 1.25 },
    dentSpot: { z: 0.22, y: 0.64, x: 1.16 },
    head: { x: 0.75, y: 0.70, z: -2.23 },
    exhaustY: 0.42,
    rearZ: 2.24,
  },
  santafe: {
    tireW: 0.42, wheelX: 1.28,
    hood: { z0: -2.38, z1: -1.35, y: 1.56 },
    trunk: null,
    roof: { z0: -1.18, z1: 1.88, y: 2.51, w: 2.34 },
    wing: { z: 1.72, y: 2.50, w: 2.66, h: 0.52 },
    door: { zFront: -0.92, len: 1.50, y: 1.24, h: 0.80, x: 1.32 },
    sideWing: { z: 0.22, y: 0.96, span: 1.34 },
    dentSpot: { z: -0.15, y: 1.06, x: 1.31 },
    head: { x: 0.90, y: 1.17, z: -2.48 },
    exhaustY: 0.52,
    rearZ: 2.50,
  },
  pony: {
    tireW: 0.32, wheelX: 1.03,
    hood: { z0: -1.89, z1: -0.74, y: 1.105 },
    trunk: null,
    roof: { z0: -0.60, z1: 1.68, y: 1.995, w: 1.85 },
    wing: { z: 1.54, y: 1.98, w: 2.28, h: 0.46 },
    door: { zFront: -0.52, len: 1.12, y: 0.82, h: 0.66, x: 1.07 },
    sideWing: { z: 0.05, y: 0.66, span: 1.12 },
    dentSpot: { z: 0.05, y: 0.74, x: 1.06 },
    head: { x: 0.65, y: 0.87, z: -2.01 },
    exhaustY: 0.42,
    rearZ: 1.99,
  },
  sonata: {
    tireW: 0.42, wheelX: 1.33,
    hood: { z0: -2.42, z1: -0.76, y: 0.81 },
    trunk: { z0: 1.28, z1: 2.42, y: 0.81 },
    roof: { z0: -0.38, z1: 0.98, y: 1.355, w: 1.85 },
    wing: { z: 2.15, y: 0.80, w: 2.98, h: 0.90 },
    door: { zFront: -0.65, len: 1.48, y: 0.56, h: 0.50, x: 1.27 },
    sideWing: { z: 0.15, y: 0.54, span: 1.36 },
    dentSpot: { z: 0.05, y: 0.58, x: 1.27 },
    head: { x: 0.85, y: 0.63, z: -2.53 },
    exhaustY: 0.38,
    rearZ: 2.54,
  },
  grandeur: {
    tireW: 0.32, wheelX: 1.23,
    hood: { z0: -2.62, z1: -1.25, y: 1.13 },
    trunk: { z0: 1.58, z1: 2.62, y: 1.13 },
    roof: { z0: -0.82, z1: 1.12, y: 1.835, w: 2.10 },
    wing: { z: 2.28, y: 1.12, w: 2.86, h: 0.72 },
    door: { zFront: -1.00, len: 1.66, y: 0.80, h: 0.68, x: 1.27 },
    sideWing: { z: 0.0, y: 0.70, span: 1.32 },
    dentSpot: { z: -0.15, y: 0.80, x: 1.26 },
    head: { x: 0.82, y: 1.01, z: -2.74 },
    exhaustY: 0.46,
    rearZ: 2.74,
  },
};

// 🚗 '광장 톤의 실차'(carup.md 3-2)가 기본. 주소에 ?carreal=0 이면 예전 모습 (내 화면에서 견주기용)
const REAL_ON = new URLSearchParams(location.search).get('carreal') !== '0';

const PLATINUM_COLOR = 0xf2f6ff;
const TRACK_PALETTE = [0x22d3ee, 0xff8a3d, 0xf5c542, 0xe879f9];

function makeCanvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 부드러운 빛 텍스처 캐시 (텍스처는 공용, dispose에서 지우지 않음)
let _neonTex = null;
let _glowTex = null;
let _ribbonTex = null;
function neonTex() {
  return (_neonTex ||= makeCanvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, h * 0.48);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(0.62, 1.0);
    g.translate(-w / 2, -h / 2);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.restore();
  }));
}
function glowTex() {
  return (_glowTex ||= makeCanvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.3, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }));
}
function ribbonTex() {
  return (_ribbonTex ||= makeCanvasTex(64, 16, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }));
}

function accentHexForLevel(lv, carHex) {
  if (lv >= 11) return carHex; // 백금 차체 + 원래 차 고유 색 포인트
  if (lv >= 8) return 0xf5c542; // 금
  if (lv >= 5) return 0xdbeafe; // 은
  if (lv >= 3) return 0xd08a4e; // 동
  return 0xc8ccd2;
}

function neonHexForLevel(lv, carHex) {
  if (lv >= 11) return 0x38e8ff;
  if (lv >= 8) return 0xffb830;
  return carHex === 0x10b981 ? 0x34d399 : 0x22d3ee;
}

// 4각 별 스파크 (찌그러진 전조등용)
function starGeo(rOut = 0.12, rIn = 0.04) {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i / 8) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

/**
 * 튜닝된 3D 자동차 생성 (1~13강 + 찌그러짐)
 * @param {string} carId - 'roadster' | 'suv' | 'light' | 'drift' | 'time'
 * @param {{ level?: number, dented?: boolean }} opts
 */
export function buildTunedCar(carId = 'roadster', { level = 1, dented = false, real = REAL_ON, fx = FX_NEW } = {}) {
  const lv = Math.max(1, Math.min(13, level | 0));
  const meta = CARUP_CAR_BY_ID[carId] || CARUP_CAR_BY_ID.roadster;
  const type = meta.model;
  const S = CAR_SPECS[type];
  const F = CAR_FIT[type];
  const { bw, bl, bh, cy, wr } = S;
  const top = cy + bh / 2;
  const front = -bl / 2;
  const back = bl / 2;
  const axle = bl * 0.31;

  // 우리가 새로 만든 geometry·material 추적 → dispose 때만 정리 (CARMAT/공용 템플릿 보호)
  const ownGeos = [];
  const ownMats = [];
  const geo = (g) => { ownGeos.push(g); return g; };
  const mat = (m) => { ownMats.push(m); return m; };
  const stdMat = (color, opts = {}) => mat(new THREE.MeshStandardMaterial({ color, roughness: 0.55, flatShading: true, ...opts }));
  const basicMat = (color, opts = {}) => mat(new THREE.MeshBasicMaterial({ color, ...opts }));
  const addPart = (parent, g, m, x = 0, y = 0, z = 0, cast = true) => {
    const mesh = new THREE.Mesh(geo(g), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const root = new THREE.Group();
  const fxGroup = new THREE.Group();
  const SCULPT_BUILDERS = {
    roadster: buildSculptedRoadster,
    santafe: buildSculptedSuv,
    pony: buildSculptedLight,
    sonata: buildSculptedDrift,
    grandeur: buildSculptedTime,
  };
  const sculptFn = lv >= 5 ? (!real ? SCULPT_BUILDERS[type] : type === 'roadster' ? buildRealRoadster : buildRealClosed) : null;
  const sculpted = !!sculptFn, thin = sculpted && real; // 새 차체는 바퀴 빛 고리를 가늘게

  let bodyGroup;
  let wheels = [];
  let frontBumpers = [];
  let headMeshes = [];
  let wingGroup = null;
  let doorPivots = [];
  let stanceDrop = 0, flicker = null, ringsOff = [];

  // 공용 동적 연출이 참조할 치수/앵커 (업그레이드 차체와 기존 차체 통일)
  let A = {
    bw, bl, wr, tireW: F.tireW, wheelX: F.wheelX, axle,
    front, back,
    hood: F.hood, sideWing: F.sideWing, dentSpot: F.dentSpot, head: F.head,
    doorH: F.door.h, exhaustY: F.exhaustY, exhaustOffset: 0.56, rearZ: F.rearZ,
    sideAccentY: cy + bh * 0.28, sideLowY: cy - bh * 0.04, hoodLineY: F.hood.y + 0.02,
    hoodSlope: 0,
  };

  if (sculpted) {
    const sc = sculptFn({ type, dented, lv, carHex: meta.color, geo, mat, stdMat, basicMat });
    bodyGroup = sc.bodyGroup;
    wheels = sc.wheels;
    frontBumpers = sc.frontBumpers;
    headMeshes = sc.headMeshes;
    wingGroup = sc.wingGroup;
    doorPivots = sc.doorPivots; flicker = sc.flicker;
    for (const w of wheels) root.add(w.g);
    root.add(bodyGroup, fxGroup);
    const sa = sc.anchors;
    A = {
      bw: sa.bw, bl: sa.bl, wr: sa.wr, tireW: sa.tireW, wheelX: sa.wheelX, axle: sa.axle,
      front: -sa.bl / 2, back: sa.bl / 2,
      hood: sa.hood, sideWing: sa.sideWing, dentSpot: sa.dentSpot, head: sa.head,
      doorH: sa.doorH ?? 0.46, exhaustY: sa.exhaustY, exhaustOffset: sa.exhaustOffset, rearZ: sa.rearZ,
      sideAccentY: sa.sideAccentY, sideLowY: Math.max(0.20, sa.sideAccentY - 0.06), hoodLineY: sa.hoodLineY,
      hoodSlope: sa.hoodSlope ?? -0.14,
    };
  } else {
    bodyGroup = new THREE.Group();
    root.add(bodyGroup, fxGroup);

    // 원본 09시 차 모델(스프라이트만 제거, 기존 네온판/윙/휠링은 단계에 따라 유지·교체)
    const base = makeCar(type, meta.color);
    const toRemove = [];
    const wheelBuckets = new Map();
    const paintMeshes = [];
    const glassMeshes = [];
    const existingWings = [];
    const existingWheelRings = [];
    const existingNeons = [];

    base.traverse((o) => {
      if (o.isSprite) { toRemove.push(o); return; }
      if (!o.isMesh) return;
      const gType = o.geometry?.type;
      const p = o.geometry?.parameters || {};
      const q = o.position;
      if (gType === 'PlaneGeometry' && q.y < 0.1) { existingNeons.push(o); return; }
      if (type === 'grandeur' && gType === 'TorusGeometry' && Math.abs(q.y - wr) < 0.06) {
        existingWheelRings.push(o);
        return;
      }
      if (type === 'sonata' && gType === 'BoxGeometry' && q.y > top + 0.05 && q.z > back - 0.8) {
        existingWings.push(o);
        return;
      }
      if (gType === 'CylinderGeometry' && Math.abs(o.rotation.z - Math.PI / 2) < 0.02 && Math.abs(q.x) > 0.6 && q.y < wr + 0.08) {
        const k = `${Math.sign(q.x)},${Math.sign(q.z)}`;
        if (!wheelBuckets.has(k)) wheelBuckets.set(k, []);
        wheelBuckets.get(k).push(o);
        return;
      }
      if (o.material?.isMeshStandardMaterial && o.material.color?.getHex() === meta.color) paintMeshes.push(o);
      if (o.material?.isMeshStandardMaterial && o.material.color?.getHex() === 0x1c2a38) glassMeshes.push(o);
      if (o.material?.isMeshBasicMaterial && o.material.color?.getHex() === 0xfff6d5) headMeshes.push(o);
      if (gType === 'BoxGeometry' && Math.abs(p.width - bw * 0.98) < 0.06 && Math.abs(p.height - 0.18) < 0.02 && q.z < 0) {
        frontBumpers.push(o);
      }
    });

    // 상위 단계 교체 대상 제거 (1강은 기존 09시 차 그대로)
    for (const o of toRemove) o.removeFromParent();
    if (lv >= 6) for (const o of existingNeons) o.removeFromParent();
    if (lv >= 8) for (const o of existingWings) o.removeFromParent();
    if (lv >= 12) for (const o of existingWheelRings) o.removeFromParent();

    // 바퀴 4개를 별도 회전 그룹으로 분리 (땅 y=0 기준, 차체 낮추기와 무관)
    for (const [key, list] of wheelBuckets.entries()) {
      const [sx, sz] = key.split(',').map(Number);
      const qx = list[0].position.x;
      const qy = list[0].position.y;
      const qz = list[0].position.z;
      const wg = new THREE.Group();
      wg.position.set(qx, wr, qz);
      for (const o of list) {
        o.removeFromParent();
        o.position.set(o.position.x - qx, o.position.y - wr, o.position.z - qz);
        wg.add(o);
      }
      root.add(wg);
      wheels.push({ g: wg, sx, sz, x: qx, z: qz, origY: qy });
    }
    bodyGroup.add(base); ringsOff = existingWheelRings;
    bodyGroup.userData.paintMeshes = paintMeshes;
    bodyGroup.userData.glassMeshes = glassMeshes;
  }

  // 등급별 포인트 재질 (과한 metalness 없이 밝고 경쾌한 토이 블록 느낌)
  const accentHex = accentHexForLevel(lv, meta.color);
  const neonHex = neonHexForLevel(lv, meta.color);
  const metalTrimMat = stdMat(accentHex, { metalness: 0.35, roughness: 0.28 });
  const carbonMat = stdMat(0x28303d, { metalness: 0.15, roughness: 0.62 });
  const silverEdgeMat = stdMat(lv >= 11 ? meta.color : lv >= 8 ? 0xf5c542 : 0xe2eeff, { metalness: 0.32, roughness: 0.28 });
  const chromeMat = stdMat(0xf0f4fa, { metalness: 0.45, roughness: 0.20 });
  const neonLineMat = basicMat(neonHex);
  const carAccentBasicMat = basicMat(lv >= 11 ? meta.color : neonHex);

  // ── Lv 2: 번쩍이는 새 휠 (멀티스포크 + 반짝이는 림 링)
  const glowWheelRings = [];
  if (!sculpted && real && lv >= 2) { // 진짜 고무 타이어 + 살 있는 휠
    const kind = { roadster: 'wire', santafe: 'steel', pony: 'steel', sonata: 'five', grandeur: 'five' }[type];
    for (const w of wheels) { for (const o of [...w.g.children]) o.removeFromParent(); w.g.add(realWheel({ kind, wr, tireW: F.tireW, sx: w.sx, geo, mat, basicMat })); }
    for (const o of ringsOff) o.removeFromParent();
  } else if (!sculpted && lv >= 2) {
    const spokeMat = stdMat(lv >= 11 ? 0xffffff : lv >= 8 ? 0xffd04a : lv >= 3 ? 0xd99252 : 0xf0f5fc, { metalness: 0.42, roughness: 0.22 });
    const lipMat = stdMat(lv >= 11 ? meta.color : lv >= 8 ? 0xffd04a : 0xf0f5fc, { metalness: 0.42, roughness: 0.22 });
    const outerX = (sx) => sx * (F.tireW / 2 + 0.02);
    for (const w of wheels) {
      // 림 링
      const lip = new THREE.Mesh(geo(new THREE.TorusGeometry(wr * 0.63, 0.032, 8, 20)), lipMat);
      lip.rotation.y = Math.PI / 2;
      lip.position.x = outerX(w.sx);
      w.g.add(lip);
      // 6스포크 별 모양
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.03, wr * 1.18, 0.055)), spokeMat);
        sp.rotation.x = (i / 3) * Math.PI;
        sp.position.x = outerX(w.sx);
        w.g.add(sp);
      }
      // 허브 캡
      const cap = new THREE.Mesh(geo(new THREE.CylinderGeometry(wr * 0.17, wr * 0.17, 0.05, 10)), metalTrimMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = outerX(w.sx);
      w.g.add(cap);
    }
  }

  // ── Lv 3 (동): 차체 낮추기 + 경주 줄무늬 + 옆 포인트 줄
  if (!sculpted) {
    stanceDrop = lv >= 3 ? 0.09 : 0;
    bodyGroup.position.y = -stanceDrop;
  }
  if (!sculpted && lv >= 3) {
    const stripeHex = lv >= 11 ? meta.color : lv >= 8 ? 0xf5c542 : 0xfaf7ef;
    const stripeMat = stdMat(stripeHex, { metalness: 0.25, roughness: 0.35 });
    const addStripes = (z0, z1, y, gap = 0.26, w = 0.22) => {
      const len = z1 - z0;
      const cz = (z0 + z1) / 2;
      for (const sd of [-1, 1]) {
        addPart(bodyGroup, new THREE.BoxGeometry(w, 0.024, len), stripeMat, sd * gap, y, cz, false);
      }
    };
    addStripes(F.hood.z0, F.hood.z1, F.hood.y, type === 'pony' ? 0.25 : 0.24, type === 'pony' ? 0.22 : 0.2);
    if (F.trunk) addStripes(F.trunk.z0, F.trunk.z1, F.trunk.y, 0.24, 0.2);
    if (F.roof && type === 'pony') addStripes(F.roof.z0, F.roof.z1, F.roof.y + 0.01, 0.25, 0.22);
    else if (F.roof) addStripes(F.roof.z0, F.roof.z1, F.roof.y, 0.22, 0.16);
    // 양옆 동/금/포인트 줄
    const sideAccentMat = stdMat(lv >= 11 ? meta.color : lv >= 8 ? 0xf5c542 : 0xd08a4e, { metalness: 0.72, roughness: 0.28 });
    for (const sd of [-1, 1]) {
      addPart(bodyGroup, new THREE.BoxGeometry(0.035, 0.065, bl * 0.88), sideAccentMat, sd * (bw / 2 + 0.018), cy - bh * 0.18, 0, false);
    }
  }

  if (!sculpted && real && lv >= 3) { // 도장 광택
    const gloss = mat(new THREE.MeshPhysicalMaterial({ color: meta.color, roughness: 0.3, metalness: 0.08, clearcoat: 1, clearcoatRoughness: 0.08 }));
    for (const o of bodyGroup.userData.paintMeshes) o.material = gloss;
  }
  if (!sculpted && real && lv >= 4) { // 유리 램프 · 문 틈과 손잡이 · 창틀 아래 크롬 줄
    const gap = stdMat(new THREE.Color(meta.color).multiplyScalar(0.22).getHex(), { roughness: 0.9 }), chr = stdMat(0xe9edf2, { metalness: 0.95, roughness: 0.14, flatShading: false }), lens = stdMat(0xf4fbff, { roughness: 0.05, transparent: true, opacity: 0.35, flatShading: false, depthWrite: false }), D = F.door, sx = bw / 2 + 0.004, y0 = cy - bh / 2 + 0.07, y1 = top - 0.03;
    for (const sd of [-1, 1]) {
      for (const z of [D.zFront, D.zFront + D.len]) addPart(bodyGroup, new THREE.BoxGeometry(0.012, y1 - y0, 0.016), gap, sd * sx, (y0 + y1) / 2, z, false);
      addPart(bodyGroup, new THREE.BoxGeometry(0.012, 0.016, D.len), gap, sd * sx, y0, D.zFront + D.len / 2, false);
      addPart(bodyGroup, new THREE.BoxGeometry(0.05, 0.035, 0.17), chr, sd * (sx + 0.02), y1 - 0.1, D.zFront + D.len - 0.16, false);
}
    lens.userData.lens = true;
    for (const o of headMeshes) { // 순정 램프에 크롬 테 + 유리 (둥근 램프는 둥글게)
      const { x, y, z } = o.position, p = o.geometry.parameters, w = p.width, h = p.height, f = z - (w ? p.depth / 2 : h / 2) - 0.012;
      if (!w) { addPart(bodyGroup, new THREE.TorusGeometry(p.radiusTop, 0.02, 8, 28), chr, x, y, f); const q = addPart(bodyGroup, new THREE.SphereGeometry(p.radiusTop, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), lens, x, y, f, false); q.rotation.x = -Math.PI / 2; q.scale.y = 0.4; continue; }
      for (const e of [-1, 1]) { addPart(bodyGroup, new THREE.BoxGeometry(w + 0.03, 0.02, 0.04), chr, x, y + (e * h) / 2, f, false); addPart(bodyGroup, new THREE.BoxGeometry(0.02, h + 0.02, 0.04), chr, x + (e * w) / 2, y, f, false); }
      addPart(bodyGroup, new THREE.BoxGeometry(w, h, 0.016), lens, x, y, f, false); addPart(bodyGroup, new THREE.BoxGeometry(0.014, h, 0.02), gap, x, y, f - 0.004, false);
    }
  }

  // ── Lv 5 (은): 앞·옆 에어로 파츠 + 짙은 유리
  if (!sculpted && lv >= 5) {
    // 짙은 스모크 틴팅 (새 재질 대입 — 공용 CARMAT 보호)
    const tintMat = stdMat(0x1b2f47, { metalness: 0.25, roughness: 0.16, flatShading: false, transparent: true, opacity: 0.88 });
    for (const gm of bodyGroup.userData.glassMeshes || []) gm.material = tintMat;

    // 앞 스플리터 (불바 없는 차는 더 길게)
    const splitZ = front - (type === 'santafe' ? 0.24 : 0.20);
    const splitY = cy - bh / 2 - 0.01;
    addPart(bodyGroup, new THREE.BoxGeometry(bw + 0.26, 0.08, 0.56), carbonMat, 0, splitY, splitZ);
    addPart(bodyGroup, new THREE.BoxGeometry(bw + 0.28, 0.035, 0.07), silverEdgeMat, 0, splitY + 0.04, splitZ - 0.26, false);
    // 양옆 카나드 날개
    for (const sd of [-1, 1]) {
      addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.16, 0.30), carbonMat, sd * (bw / 2 + 0.09), splitY + 0.12, front - 0.04);
      // 사이드 스커트
      addPart(bodyGroup, new THREE.BoxGeometry(0.20, 0.11, axle * 1.48), carbonMat, sd * (bw / 2 + 0.09), cy - bh / 2 + 0.02, 0);
      addPart(bodyGroup, new THREE.BoxGeometry(0.22, 0.03, axle * 1.48), silverEdgeMat, sd * (bw / 2 + 0.10), cy - bh / 2 + 0.08, 0, false);
    }
    // 뒤 디퓨저 + 핀 4개
    addPart(bodyGroup, new THREE.BoxGeometry(bw * 0.94, 0.14, 0.28), carbonMat, 0, cy - bh / 2 + 0.01, back + 0.06);
    for (const x of [-0.62, -0.22, 0.22, 0.62]) {
      addPart(bodyGroup, new THREE.BoxGeometry(0.055, 0.22, 0.30), carbonMat, x * (bw / 2.3), cy - bh / 2 + 0.04, back + 0.14);
    }
  }

  // ── Lv 6: 바닥 네온 (진짜 빛 대신 부드러운 빛 그림판)
  let neonPlane = null;
  let neonPlane2 = null;
  if (lv >= 6 && fx) { // 차 밑에서 새어 나와 눈에 번지는 빛 한 장 (driveFx.js)
    neonPlane = new THREE.Mesh(geo(spillGeo(A.bw, A.bl)), mat(spillMat(spillTex(), GLOW[carId] ?? meta.color)));
    neonPlane.rotation.x = -Math.PI / 2; neonPlane.position.y = 0.035; neonPlane.renderOrder = 1; fxGroup.add(neonPlane);
  } else if (lv >= 6) {
    const nm = mat(new THREE.MeshBasicMaterial({
      map: neonTex(),
      color: neonHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
    }));
    neonPlane = new THREE.Mesh(geo(new THREE.PlaneGeometry(A.bw + 1.9, A.bl + 1.7)), nm);
    neonPlane.rotation.x = -Math.PI / 2;
    neonPlane.position.y = 0.035;
    neonPlane.renderOrder = 1;
    fxGroup.add(neonPlane);

    if (lv >= 11) {
      const nm2 = mat(new THREE.MeshBasicMaterial({
        map: neonTex(),
        color: meta.color,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -8,
      }));
      neonPlane2 = new THREE.Mesh(geo(new THREE.PlaneGeometry(A.bw + 1.0, A.bl + 0.9)), nm2);
      neonPlane2.rotation.x = -Math.PI / 2;
      neonPlane2.position.y = 0.04;
      neonPlane2.renderOrder = 2;
      fxGroup.add(neonPlane2);
    }
  }

  // ── Lv 8 (금): 넓은 차체(와이드 펜더) + 큰 GT 뒷날개 + 쌍 배기구 (기존 각진 4종 + 1~4강용)
  if (!sculpted && lv >= 8) {
    const fenderMat = stdMat(lv >= 11 ? 0xf8fbff : meta.color, {
      metalness: lv >= 11 ? 0.28 : 0.22,
      roughness: lv >= 11 ? 0.22 : 0.30,
    });
    const fenderW = 0.24;
    const archTopY = Math.min(top + 0.04, wr * 2 + stanceDrop + 0.04);
    const cheekBotY = cy - bh / 2 + 0.03;
    const cheekH = Math.max(0.24, archTopY - cheekBotY);
    for (const sd of [-1, 1]) {
      const fx = sd * (bw / 2 + 0.10);
      for (const z of [-axle, axle]) {
        // 휠 위를 덮는 각진 와이드 펜더 눈썹 (바퀴 옆면은 100% 보이게!)
        addPart(bodyGroup, new THREE.BoxGeometry(fenderW, 0.13, wr * 2.48), fenderMat, fx, archTopY, z);
        addPart(bodyGroup, new THREE.BoxGeometry(fenderW + 0.02, 0.038, wr * 2.24), metalTrimMat, fx, archTopY + 0.075, z, false);
        // 휠 앞·뒤 각진 오버펜더 기둥
        for (const ez of [-1, 1]) {
          addPart(bodyGroup, new THREE.BoxGeometry(fenderW, cheekH, 0.18), fenderMat, fx, cheekBotY + cheekH / 2, z + ez * (wr + 0.14));
        }
      }
    }
    // 공격적인 앞 에어댐 (SUV는 불바가 있어 낮게만)
    const airDamZ = front - (type === 'santafe' ? 0.08 : 0.10);
    addPart(bodyGroup, new THREE.BoxGeometry(bw + 0.26, type === 'santafe' ? 0.14 : 0.20, 0.24), fenderMat, 0, cy - bh / 2 + 0.06, airDamZ);
    if (type !== 'santafe') {
      addPart(bodyGroup, new THREE.BoxGeometry(bw * 0.58, 0.12, 0.07), carbonMat, 0, cy - bh / 2 + 0.06, airDamZ - 0.11, false);
    }

    // 큰 GT 리어 윙 (찌그러짐 시 이 그룹을 통째로 기울임!)
    wingGroup = new THREE.Group();
    wingGroup.position.set(0, F.wing.y, F.wing.z);
    const wgW = F.wing.w;
    const wgH = F.wing.h;
    const wingBladeMat = stdMat(lv >= 11 ? 0xf8fbff : carbonMat.color.getHex(), {
      metalness: lv >= 11 ? 0.28 : 0.20,
      roughness: lv >= 11 ? 0.20 : 0.45,
    });
    const standOffset = Math.min(0.68, bw * 0.28);
    for (const sd of [-1, 1]) {
      // 지지대 (살짝 뒤로 기울임)
      const st = addPart(wingGroup, new THREE.BoxGeometry(0.08, wgH + 0.08, 0.20), carbonMat, sd * standOffset, wgH / 2, 0);
      st.rotation.x = 0.22;
      // 양끝 엔드플레이트
      addPart(wingGroup, new THREE.BoxGeometry(0.07, 0.34, 0.72), metalTrimMat, sd * (wgW / 2), wgH + 0.02, 0.08);
    }
    // 주 날개판
    const blade = addPart(wingGroup, new THREE.BoxGeometry(wgW, 0.09, 0.56), wingBladeMat, 0, wgH + 0.04, 0.08);
    blade.rotation.x = 0.14;
    // 날개 뒤 포인트 테두리
    addPart(wingGroup, new THREE.BoxGeometry(wgW + 0.02, 0.045, 0.08), metalTrimMat, 0, wgH + 0.08, 0.34, false);
    bodyGroup.add(wingGroup);

    // 뒤 범퍼 쌍 크롬 배기구
    for (const sd of [-1, 1]) {
      const ex = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.11, 0.13, 0.36, 10)), chromeMat);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sd * 0.56, F.exhaustY, F.rearZ + 0.04);
      ex.castShadow = true;
      bodyGroup.add(ex);
      const hole = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10)), carbonMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(sd * 0.56, F.exhaustY, F.rearZ + 0.21);
      bodyGroup.add(hole);
    }
  }

  // ── Lv 9: 부스터 불꽃 (배기구 뒤 2겹 로우폴리 원뿔 + 빛 번짐)
  const flameGroups = [], flame = fx && lv >= 9 ? createFlame(A, lv >= 13) : null; let burn = 0;
  if (flame) { flame.mesh.position.z = A.rearZ + 0.1; bodyGroup.add(flame.mesh); }
  if (lv >= 9 && !fx) {
    const outerCol = lv >= 13 ? 0x1ea7ff : 0xff7b1f;
    const innerCol = lv >= 13 ? 0xdcf8ff : 0xfff3a8;
    const outerFlameMat = basicMat(outerCol, { transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const innerFlameMat = basicMat(innerCol, { transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const sd of [-1, 1]) {
      const fg = new THREE.Group();
      fg.position.set(sd * A.exhaustOffset, A.exhaustY, A.rearZ + 0.18);
      const out = new THREE.Mesh(geo(new THREE.ConeGeometry(lv >= 13 ? 0.20 : 0.16, lv >= 13 ? 1.45 : 1.05, 7)), outerFlameMat);
      out.rotation.x = Math.PI / 2;
      out.position.z = lv >= 13 ? 0.72 : 0.52;
      const inn = new THREE.Mesh(geo(new THREE.ConeGeometry(lv >= 13 ? 0.11 : 0.09, lv >= 13 ? 0.92 : 0.65, 6)), innerFlameMat);
      inn.rotation.x = Math.PI / 2;
      inn.position.z = lv >= 13 ? 0.44 : 0.32;
      const sp = new THREE.Sprite(mat(new THREE.SpriteMaterial({
        map: glowTex(),
        color: outerCol,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })));
      sp.scale.setScalar(lv >= 13 ? 1.45 : 1.0);
      sp.position.z = 0.25;
      fg.add(out, inn, sp);
      fg.visible = false;
      bodyGroup.add(fg);
      flameGroups.push(fg);
    }
  }

  // ── Lv 11 (백금): 백금 차체 교체 + 위로 열리는 문 (시저 도어 — 기존 각진 4종용)
  if (!sculpted && lv >= 11) {
    const platMat = stdMat(0xf8fbff, { metalness: 0.26, roughness: 0.22, flatShading: true });
    for (const pm of bodyGroup.userData.paintMeshes || []) pm.material = platMat;

    const innerDoorMat = stdMat(0x2b3442, { roughness: 0.7 });
    const dStripeMat = basicMat(meta.color);
    for (const sd of [-1, 1]) {
      const piv = new THREE.Group();
      piv.rotation.order = 'YXZ';
      piv.position.set(sd * F.door.x, F.door.y, F.door.zFront);
      // 바깥 문 판
      addPart(piv, new THREE.BoxGeometry(0.11, F.door.h, F.door.len), platMat, 0, 0, F.door.len / 2);
      // 안쪽 검은 트림
      addPart(piv, new THREE.BoxGeometry(0.06, F.door.h * 0.88, F.door.len * 0.9), innerDoorMat, -sd * 0.04, 0, F.door.len / 2, false);
      // 원래 차 색 포인트 띠
      addPart(piv, new THREE.BoxGeometry(0.125, 0.07, F.door.len * 0.92), dStripeMat, sd * 0.005, F.door.h * 0.18, F.door.len / 2, false);
      // 손잡이
      addPart(piv, new THREE.BoxGeometry(0.14, 0.05, 0.22), chromeMat, sd * 0.015, F.door.h * 0.05, F.door.len * 0.78, false);
      bodyGroup.add(piv);
      doorPivots.push({ piv, sd });
    }
  }

  // ── Lv 12: 빛나는 휠 + 발광 빛 꼬리 리본
  const tailRibbons = [], rims = [];
  if (lv >= 12) {
    const wheelGlowMat1 = basicMat(fx ? GLOW[carId] ?? meta.color : 0x38e8ff);
    const wheelGlowMat2 = basicMat(meta.color);
    const outerX = (sx) => sx * (A.tireW / 2 + (thin ? 0.004 : 0.045));
    for (const w of wheels) {
      if (fx) { const m = rimGlow(A, w.sx, GLOW[carId] ?? meta.color); w.g.add(m); rims.push(m); }
      const r1 = new THREE.Mesh(geo(new THREE.TorusGeometry(A.wr * (thin ? 0.7 : 0.72), thin ? 0.012 : 0.044, thin ? 5 : 8, 28)), wheelGlowMat1);
      r1.rotation.y = Math.PI / 2;
      r1.position.x = outerX(w.sx);
      w.g.add(r1);
      const r2 = new THREE.Mesh(geo(new THREE.TorusGeometry(A.wr * (thin ? 0.24 : 0.54), thin ? 0.008 : 0.026, thin ? 5 : 6, 22)), wheelGlowMat2);
      r2.rotation.y = Math.PI / 2;
      r2.position.x = outerX(w.sx) + w.sx * 0.01;
      w.g.add(r2);
      glowWheelRings.push(r1, r2);
    }

    // 빛 꼬리 리본 2줄(13강이면 안쪽 시안/주황 이중 리본 4줄)
    const ribbonLen = lv >= 13 ? 4.8 : 3.4;
    const ribConfigs = lv >= 13
      ? [
          { x: -A.bw * 0.44, y: A.exhaustY + 0.22, col: 0x38e8ff, h: 0.20 },
          { x: A.bw * 0.44, y: A.exhaustY + 0.22, col: 0x38e8ff, h: 0.20 },
          { x: -A.bw * 0.30, y: 0.16, col: meta.color, h: 0.14 },
          { x: A.bw * 0.30, y: 0.16, col: meta.color, h: 0.14 },
        ]
      : [
          { x: -A.bw * 0.40, y: A.exhaustY + 0.16, col: 0x38e8ff, h: 0.18 },
          { x: A.bw * 0.40, y: A.exhaustY + 0.16, col: meta.color, h: 0.18 },
        ];
    if (!fx) for (const rc of ribConfigs) {
      const rm = mat(new THREE.MeshBasicMaterial({
        map: ribbonTex(),
        color: rc.col,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const plane = new THREE.Mesh(geo(new THREE.PlaneGeometry(ribbonLen, rc.h)), rm);
      plane.rotation.y = -Math.PI / 2; // x=0(밝은 앞) → car 뒤, x=1(투명 끝) → +z 뒤
      plane.position.set(rc.x, rc.y, A.rearZ + ribbonLen / 2 - 0.12);
      plane.renderOrder = 3;
      plane.visible = false;
      bodyGroup.add(plane);
      tailRibbons.push(plane);
    }
  }

  // ── Lv 13: 부스터 변신 (펼쳐지는 옆 날개 + 온몸 네온 라인 + 전용 등장 빛기둥)
  const transformWings = [];
  const transformStrips = [];
  let arrivalGroup = null;
  if (lv >= 13) {
    const wingBodyMat = mat(new THREE.MeshPhysicalMaterial({ color: 0xf8fbff, metalness: 0.3, roughness: 0.2, clearcoat: 0.9 }));
    const N3 = fx >= 3, glowCyanMat = basicMat(N3 ? GLOW[carId] ?? meta.color : 0x4bf3ff);
    const glowAccentMat = basicMat(meta.color), bladeMat = N3 && stdMat(0xffffff, { vertexColors: true, metalness: 0.2, roughness: 0.3 }), gapMat = N3 && basicMat(0x15181d);
    for (const sd of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(sd * (A.bw / 2 + 0.04), A.sideWing.y, A.sideWing.z);
      if (N3) for (const B of bladesOf(A)) bladeGeo(B, sd, GLOW[carId] ?? meta.color, true).forEach((q, i) => { if (i) q.deleteAttribute('color'); addPart(wg, q, [bladeMat, glowCyanMat, gapMat][i], -sd * 0.16, B.dy, B.dz, i === 0); }); // 마을 차와 같은 날개 (bigFx.js)
      else if (thin) { // 얇게 휜 날개: 뿌리는 넓고 끝은 좁게 뒤로 젖혀짐
        const n = A.sideWing.span, zf = (u) => -0.32 + 0.3 * u, zb = (u) => 0.3 + 0.1 * u, yy = (u, k) => 0.16 * u * u + 0.02 * k, at = (u, v, k) => new THREE.Vector3(sd * n * u, yy(u, k) + k * 0.05 * (1 - 0.6 * u) * Math.sin(Math.PI * Math.sqrt(v)), zf(u) + (zb(u) - zf(u)) * v);
        for (const k of [1, -1]) addPart(wg, sheet(k * sd > 0 ? (u, v) => at(1 - u, v, k * 0.5) : (u, v) => at(u, v, k * 0.5), 10, 10), wingBodyMat);
        for (const [f, m, w] of [[zf, glowCyanMat, 0.022], [zb, glowAccentMat, 0.016]]) addPart(wg, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.35, 0.7, 1].map((u) => new THREE.Vector3(sd * n * u, yy(u, 0), f(u)))), 12, w, 5), m, 0, 0, 0, false);
        const tip = addPart(wg, new THREE.BoxGeometry(0.022, 0.24, 0.4), wingBodyMat, sd * n, 0.22, 0.2); tip.rotation.z = -sd * 0.25; addPart(wg, new THREE.BoxGeometry(0.026, 0.016, 0.42), glowCyanMat, sd * (n + 0.03), 0.345, 0.2, false);
      } else {
      // 각진 옆 날개 본체
      addPart(wg, new THREE.BoxGeometry(A.sideWing.span, 0.09, 0.62), wingBodyMat, sd * (A.sideWing.span / 2), 0, 0);
      // 앞·뒤 발광 라인
      addPart(wg, new THREE.BoxGeometry(A.sideWing.span + 0.06, 0.055, 0.085), glowCyanMat, sd * (A.sideWing.span / 2), 0.02, -0.30, false);
      addPart(wg, new THREE.BoxGeometry(A.sideWing.span, 0.045, 0.075), glowAccentMat, sd * (A.sideWing.span / 2), 0.035, 0.27, false);
      // 끝단 세운 윙렛
      addPart(wg, new THREE.BoxGeometry(0.075, 0.34, 0.56), glowAccentMat, sd * A.sideWing.span, 0.08, 0.08, false);
      }
      wg.scale.x = 0.001;
      wg.visible = false;
      bodyGroup.add(wg);
      transformWings.push({ g: wg, sd });

      // 차체 모서리 빛나는 라인
      const stripOff = sculpted ? A.bw / 2 + 0.06 : A.bw / 2 + 0.13;
      const st1 = addPart(bodyGroup, new THREE.BoxGeometry(thin ? 0.014 : 0.045, thin ? 0.016 : 0.04, A.bl * (sculpted ? 0.56 : 0.94)), glowCyanMat, sd * stripOff, A.sideAccentY, sculpted ? 0.16 : 0, false);
      const st2 = addPart(bodyGroup, new THREE.BoxGeometry(thin ? 0.014 : 0.04, thin ? 0.014 : 0.038, A.bl * (sculpted ? 0.42 : 0.72)), glowAccentMat, sd * stripOff, A.sideLowY, sculpted ? 0.16 : 0, false);
      st1.visible = false;
      st2.visible = false;
      transformStrips.push(st1, st2);
    }
    // 보닛 중앙 빛 줄기
    const stHood = addPart(bodyGroup, new THREE.BoxGeometry(thin ? 0.03 : 0.075, thin ? 0.016 : 0.035, A.hood.z1 - A.hood.z0), glowCyanMat, 0, A.hoodLineY, (A.hood.z0 + A.hood.z1) / 2, false);
    if (sculpted) stHood.rotation.x = A.hoodSlope;
    stHood.visible = false;
    transformStrips.push(stHood);

    // 전용 등장 빛기둥 + 바닥 폭발 링
    arrivalGroup = new THREE.Group();
    const pillar = new THREE.Mesh(
      geo(new THREE.CylinderGeometry(2.1, 2.7, 22, 18, 1, true)),
      mat(new THREE.MeshBasicMaterial({
        color: 0x7ef3ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })),
    );
    pillar.position.y = 11;
    const ring = new THREE.Mesh(
      geo(new THREE.RingGeometry(1.1, 2.2, 28)),
      mat(new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    arrivalGroup.add(pillar, ring);
    arrivalGroup.visible = false;
    fxGroup.add(arrivalGroup);
  }

  // ── 찌그러진 내 차 (공용 3D 파츠, v2 참고 그림 4번)
  let flickerHeadMat = null;
  const sparkSprites = [];
  const hoodSmokes = [];
  if (dented) {
    // 1) 앞 범퍼 덜렁 + 떨어진 조각
    for (const fb of frontBumpers) {
      fb.rotation.z = -0.13;
      fb.rotation.x = 0.24;
      fb.position.y -= 0.09;
      fb.position.z -= 0.08;
    }
    const chip = addPart(bodyGroup, new THREE.BoxGeometry(0.42, 0.12, 0.24), carbonMat, A.bw * 0.36, 0.14, A.front - 0.34);
    chip.rotation.set(0.2, 0.45, -0.3);

    if (!thin) { // 새 차체는 realKit.js dent()가 직접
    // 2) 들뜬 보닛 판 (앞쪽이 살짝 벌어지고 안쪽 어두운 틈 노출)
    const hLen = A.hood.z1 - A.hood.z0;
    addPart(bodyGroup, new THREE.BoxGeometry(A.bw * 0.72, 0.07, hLen * 0.88), carbonMat, 0, A.hood.y - 0.02, (A.hood.z0 + A.hood.z1) / 2, false);
    const poppedHoodMat = stdMat(lv >= 11 ? 0xf8fbff : meta.color, { metalness: 0.25, roughness: 0.26 });
    const poppedHood = addPart(bodyGroup, new THREE.BoxGeometry(A.bw * 0.74, 0.08, hLen * 0.88), poppedHoodMat, 0.04, A.hood.y + 0.12, (A.hood.z0 + A.hood.z1) / 2);
    poppedHood.rotation.set(0.18, 0.03, -0.04);

    }
    // 3) 한쪽 전조등 파손(어둡고 삐딱) + 반대쪽 깜빡 + 귀여운 별 스파크
    const brokenMat = basicMat(0x23272e);
    flickerHeadMat = basicMat(0xffe996);
    if (thin) flickerHeadMat = flicker;
    else if (headMeshes.length >= 2) {
      // x < 0 왼쪽은 깜빡, x > 0 오른쪽은 깨짐
      for (const hm of headMeshes) {
        if (hm.position.x > 0) {
          hm.material = brokenMat;
          hm.rotation.z = -0.25;
        } else {
          hm.material = flickerHeadMat;
        }
      }
    } else {
      // grandeur처럼 별도 헤드램프 박스가 없는 경우 덧대어 표시
      addPart(bodyGroup, new THREE.BoxGeometry(0.46, 0.18, 0.09), brokenMat, A.head.x, A.head.y, A.head.z, false).rotation.z = -0.25;
      addPart(bodyGroup, new THREE.BoxGeometry(0.46, 0.18, 0.09), flickerHeadMat, -A.head.x, A.head.y, A.head.z, false);
    }
    const stG = geo(starGeo(0.16, 0.055));
    const stM = basicMat(0xffe14d, { side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(stG, stM);
      sp.position.set(A.head.x + (i % 2 ? 0.16 : -0.14), A.head.y + 0.12, A.head.z - 0.10);
      sp.userData.ph = i * 1.65;
      bodyGroup.add(sp);
      sparkSprites.push(sp);
    }

    if (!thin) { // 4) 옆문 움푹 들어간 각진 찌그러짐 패치 (양쪽/한쪽)
    const dentMat = stdMat(0x2b2d34, { roughness: 0.72 });
    const d1 = addPart(bodyGroup, new THREE.BoxGeometry(0.08, A.doorH * 0.62, 0.74), dentMat, A.dentSpot.x - 0.01, A.dentSpot.y, A.dentSpot.z);
    d1.rotation.set(0.08, 0.16, -0.14);
    const d2 = addPart(bodyGroup, new THREE.BoxGeometry(0.07, A.doorH * 0.48, 0.56), dentMat, -A.dentSpot.x + 0.01, A.dentSpot.y - 0.03, A.dentSpot.z + 0.15);
    d2.rotation.set(-0.08, -0.14, 0.12);

    }
    // 5) 8강+ 큰 뒷날개 삐딱하게 기울이기
    if (wingGroup) {
      wingGroup.rotation.z = 0.24;
      wingGroup.rotation.x = -0.09;
    }

    // 6) 보닛 위 귀여운 로우폴리 뭉게구름 연기
    const smGeo = geo(new THREE.IcosahedronGeometry(0.22, 0));
    const smMat = stdMat(0xdde2eb, { roughness: 0.95, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(smGeo, smMat.clone());
      ownMats.push(m.material);
      m.userData.ph = i / 6;
      m.userData.sx = (i % 2 ? 1 : -1) * 0.18;
      bodyGroup.add(m);
      hoodSmokes.push(m);
    }
  }

  // ── 달리기 연출 풀 (Lv 4 색 바퀴 자국 · Lv 7 색 연기 · Lv 9 찌그러진 푸슉 연기 · Lv 10 점프 링)
  const tracks = [];
  let trackTimer = 0;
  if (lv >= 4 && !fx) {
    const trGeo = geo(new THREE.PlaneGeometry(0.30, 0.86));
    for (let i = 0; i < 24; i++) {
      const tm = mat(new THREE.MeshBasicMaterial({
        color: TRACK_PALETTE[i % TRACK_PALETTE.length],
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }));
      const p = new THREE.Mesh(trGeo, tm);
      p.rotation.x = -Math.PI / 2;
      p.position.y = 0.024;
      p.visible = false;
      fxGroup.add(p);
      tracks.push({ m: p, age: 99, life: 1.4 });
    }
  }

  const smokePuffs = [];
  let smokeTimer = 0;
  if (lv >= 7 && !fx) {
    const sfGeo = geo(new THREE.IcosahedronGeometry(0.24, 0));
    for (let i = 0; i < 16; i++) {
      const sm = mat(new THREE.MeshStandardMaterial({
        color: TRACK_PALETTE[i % TRACK_PALETTE.length],
        roughness: 0.9,
        flatShading: true,
        transparent: true,
        opacity: 0,
      }));
      const p = new THREE.Mesh(sfGeo, sm);
      p.visible = false;
      fxGroup.add(p);
      smokePuffs.push({ m: p, age: 99, life: 0.95, vx: 0, vy: 0 });
    }
  }

  let fizzSmoke = null;
  if (dented && lv >= 9) {
    const fzGeo = geo(new THREE.IcosahedronGeometry(0.16, 0));
    fizzSmoke = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(fzGeo, mat(new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.95, flatShading: true, transparent: true, opacity: 0 })));
      m.visible = false;
      fxGroup.add(m);
      fizzSmoke.push({ m, age: 99, life: 0.7 });
    }
  }

  // 하이드로 점프 충격파 링 (Lv 10+)
  let jumpRing = null;
  if (lv >= 10) {
    jumpRing = new THREE.Mesh(
      geo(new THREE.RingGeometry(1.1, 1.65, 28)),
      mat(new THREE.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })),
    );
    jumpRing.rotation.x = -Math.PI / 2;
    jumpRing.position.y = 0.05;
    jumpRing.visible = false;
    fxGroup.add(jumpRing);
  }

  // ❄️ 새 효과: 제자리에서 달리는 차라 '흐르는 땅'(flow)에 자국·눈가루·빛 꼬리를 남김 (마을은 carFx.js)
  const flow = new THREE.Group(), U = 1 / 0.62, hot = GLOW[carId] ?? meta.color, mk = [{}, {}], tq = [{}, {}, {}, {}]; let D = null, scroll = 0, pw = 0, ps = 0, was = false, since = 9;
  function driveFx(dt, drive, boost, night) {
    if (!fx || lv < 4) return; if (drive && !D) { D = createDriveFx(flow, U); fxGroup.add(flow); } if (!D) return;
    const v = drive ? (boost ? 10 : 6.2) : 0, rnd = () => Math.random() - 0.5; since = drive && !was ? 0 : since + dt; was = drive; scroll += v * dt; flow.position.z = scroll; D.night(night); const z0 = -scroll;
    if (drive) {
      for (const i of [0, 1]) D.mark(mk[i], (i ? 1 : -1) * A.wheelX, 0.03, A.axle + z0, 1, 0, hot);
      if (lv >= 7) { const hard = Math.max(0, 1 - since / 1.2); pw += dt * (12 + hard * 40); while (pw > 1) { pw -= 1; const sd = Math.random() < 0.5 ? -1 : 1; D.puff(sd * (A.wheelX + rnd() * 0.4), 0.25, A.axle + 0.5 + Math.random() * 0.4 + z0, sd * (0.4 + Math.random() * 1.2), 0.5 + Math.random() * 0.7 + hard, -v * 0.4, { size: (0.45 + Math.random() * 0.25 + hard * 0.25) * U, life: 0.8 + Math.random() * 0.5, a: 0.5 + hard * 0.25, hex: hot, tint: 0.45, floor: 0.03 }); } }
      if (lv >= 12) for (let i = 0; i < (lv >= 13 ? 4 : 2); i++) { const low = i > 1; D.trail(tq[i], (i % 2 ? 1 : -1) * A.bw * (low ? 0.27 : 0.4), low ? A.exhaustY + 0.05 : A.head.y + 0.02, A.rearZ + z0, low ? 0xbfeaff : hot, (low ? 0.07 : 0.13) * (boost ? 1.35 : 1), low ? (boost ? 0 : 0.45) : 0.9); }
      if (boost && lv >= 9 && !dented) { ps += dt * 26; while (ps > 1) { ps -= 1; D.puff((Math.random() < 0.5 ? -1 : 1) * A.exhaustOffset, A.exhaustY, A.rearZ + 0.7 + Math.random() * 1.6 + z0, rnd() * 2.2, 0.4 + Math.random() * 1.8, rnd() * 3, { size: (0.02 + Math.random() * 0.03) * U, life: 0.35 + Math.random() * 0.4, a: 1, hex: lv >= 13 ? 0x48b4ff : 0xff7a1e, tint: 1, floor: 0.03, spark: true }); } }
    } else for (const q of [...mk, ...tq]) q.p = null;
    D.tick(dt);
  }

  // ── 상태 변수 & update()
  let wheelSpin = 0;
  let doorAmt = 0;
  let wingAmt = 0;
  let jumpT = -1;
  let jumpRingT = -1;
  let arrivalT = -1;
  let fizzTimer = 0;

  function triggerJump() {
    if (lv < 10) return false;
    jumpT = 0;
    return true;
  }
  function triggerArrival() {
    if (lv < 13) return false;
    arrivalT = 0;
    return true;
  }

  function update(dt, t, state = {}) {
    const { drive = false, boost = false, doors = false, night = 0.5 } = state;

    // 1) 바닥 네온 강도 (밤·저녁에 돋보이고 낮은 은은하게)
    const neonBoost = boost && lv >= 13 ? 1.35 : 1;
    if (neonPlane) neonPlane.material.opacity = Math.min(0.95, (0.28 + 0.56 * night) * neonBoost);
    if (neonPlane2) neonPlane2.material.opacity = Math.min(0.65, (0.14 + 0.30 * night) * neonBoost);

    // 2) 바퀴 굴림
    if (drive) {
      wheelSpin -= dt * (boost ? 18 : 11);
      for (const w of wheels) w.g.rotation.x = wheelSpin;
    }

    // 3) 문 열기 (Lv 11+)
    const targetDoor = lv >= 11 && doors ? 1 : 0;
    doorAmt += (targetDoor - doorAmt) * (1 - Math.exp(-dt * 9));
    for (const { piv, sd } of doorPivots) {
      piv.rotation.x = -1.04 * doorAmt; // 뒤쪽 끝을 위로 들어 올림(시저 도어)
      piv.rotation.y = sd * 0.24 * doorAmt; // 살짝 바깥으로 벌림
    }

    // 4) 13강 부스터 변신 (날개 펼침 + 온몸 빛 라인)
    const transforming = lv >= 13 && (boost || (arrivalT >= 0 && arrivalT < 1.35));
    const targetWing = transforming ? 1 : 0;
    wingAmt += (targetWing - wingAmt) * (1 - Math.exp(-dt * 8));
    for (const { g, sd } of transformWings) {
      if (fx >= 3) g.rotation.y = -sd * 1.4 * (1 - wingAmt); // 옆구리를 따라 접혀 있다 펼쳐짐
      g.visible = wingAmt > 0.02;
      g.scale.x = Math.max(0.001, wingAmt);
    }
    for (const st of transformStrips) st.visible = transforming || wingAmt > 0.25;

    if (flame) { burn = boost && !dented ? Math.min(1, burn + dt / 0.12) : Math.max(0, burn - dt / 0.18); flame.mesh.visible = burn > 0.02; flame.set(burn, t); }
    for (const m of rims) rimAt(m, drive ? (boost ? 10 : 6.5) : 0, 0.8);
    driveFx(dt, drive, boost, night);

    // 5) Lv 9+ 부스터 불꽃 (찌그러진 상태에선 '푸슉' 연기)
    for (let i = 0; i < flameGroups.length; i++) {
      const fg = flameGroups[i];
      const show = boost && !dented;
      fg.visible = show;
      if (show) {
        const flicker = 0.85 + 0.35 * Math.sin(t * 42 + i * 2.1);
        fg.scale.set(0.95 + 0.1 * Math.sin(t * 30), 0.95 + 0.1 * Math.cos(t * 28), flicker);
      }
    }
    if (fizzSmoke && boost) {
      fizzTimer += dt;
      if (fizzTimer > 0.12) {
        fizzTimer = 0;
        const p = fizzSmoke.find((q) => q.age >= q.life);
        if (p) {
          p.age = 0;
          p.m.visible = true;
          const sd = Math.random() < 0.5 ? -1 : 1;
          p.m.position.set(sd * A.exhaustOffset, A.exhaustY, A.rearZ + 0.32);
        }
      }
    }
    if (fizzSmoke) {
      for (const p of fizzSmoke) {
        if (p.age >= p.life) continue;
        p.age += dt;
        const k = p.age / p.life;
        p.m.position.z += dt * 1.8;
        p.m.position.y += dt * 0.7;
        p.m.scale.setScalar(0.6 + k * 1.2);
        p.m.material.opacity = 0.7 * (1 - k);
        if (p.age >= p.life) p.m.visible = false;
      }
    }

    // 6) Lv 12 빛 꼬리
    for (let i = 0; i < tailRibbons.length; i++) {
      const rb = tailRibbons[i];
      rb.visible = drive;
      if (drive) {
        rb.material.opacity = (boost ? 0.95 : 0.72) * (0.85 + 0.15 * Math.sin(t * 14 + i));
        rb.scale.x = boost ? 1.3 : 1.0;
      }
    }

    // 7) Lv 4 색 바퀴 자국
    if (tracks.length && drive) {
      trackTimer += dt;
      if (trackTimer > 0.085) {
        trackTimer = 0;
        for (const sd of [-1, 1]) {
          const slot = tracks.find((q) => q.age >= q.life);
          if (slot) {
            slot.age = 0;
            slot.m.visible = true;
            slot.m.position.set(sd * A.wheelX, 0.024, A.axle + 0.25);
          }
        }
      }
    }
    for (const tr of tracks) {
      if (tr.age >= tr.life) continue;
      tr.age += dt;
      const k = tr.age / tr.life;
      tr.m.position.z += dt * (boost ? 10 : 6.2);
      tr.m.material.opacity = Math.max(0, 0.72 * (1 - k));
      if (tr.age >= tr.life) tr.m.visible = false;
    }

    // 8) Lv 7 색 연기
    if (smokePuffs.length && drive) {
      smokeTimer += dt;
      if (smokeTimer > 0.10) {
        smokeTimer = 0;
        const sd = Math.random() < 0.5 ? -1 : 1;
        const slot = smokePuffs.find((q) => q.age >= q.life);
        if (slot) {
          slot.age = 0;
          slot.vx = sd * (0.3 + Math.random() * 0.4);
          slot.vy = 0.65 + Math.random() * 0.45;
          slot.m.visible = true;
          slot.m.position.set(sd * (A.wheelX + 0.08), 0.28, A.axle + 0.45);
          slot.m.scale.setScalar(0.55);
        }
      }
    }
    for (const sm of smokePuffs) {
      if (sm.age >= sm.life) continue;
      sm.age += dt;
      const k = sm.age / sm.life;
      sm.m.position.z += dt * (boost ? 7.5 : 4.8);
      sm.m.position.x += dt * sm.vx;
      sm.m.position.y += dt * sm.vy;
      sm.m.scale.setScalar(0.55 + k * 1.45);
      sm.m.material.opacity = Math.max(0, 0.78 * (1 - k));
      if (sm.age >= sm.life) sm.m.visible = false;
    }

    // 9) 하이드로 점프(Lv 10+) & 전용 등장(Lv 13) & 찌그러짐 덜컹거림
    let extraY = 0;
    let pitch = 0;
    let roll = 0;
    if (dented) {
      roll = 0.045 + (drive ? Math.sin(t * 17) * 0.025 : 0);
      if (drive) extraY += Math.abs(Math.sin(t * 19)) * 0.05;
    } else if (drive) {
      extraY += Math.sin(t * 22) * 0.015;
    }

    if (jumpT >= 0) {
      const dur = 0.72;
      jumpT += dt;
      const k = jumpT / dur;
      if (k < 0.78) {
        const u = k / 0.78;
        const h = dented ? 0.55 : 1.55;
        extraY += Math.sin(u * Math.PI) * h;
        pitch = -Math.sin(u * Math.PI * 2) * (dented ? 0.14 : 0.12);
      } else if (k < 1.0) {
        const u = (k - 0.78) / 0.22;
        extraY -= Math.sin(u * Math.PI) * 0.10;
        if (jumpRingT < 0) jumpRingT = 0;
      } else {
        jumpT = -1;
      }
    }
    if (jumpRing && jumpRingT >= 0) {
      jumpRingT += dt;
      const k = jumpRingT / 0.55;
      if (k >= 1) {
        jumpRing.visible = false;
        jumpRingT = -1;
      } else {
        jumpRing.visible = true;
        jumpRing.scale.setScalar(0.85 + k * 1.9);
        jumpRing.material.opacity = 0.75 * (1 - k);
      }
    }

    if (arrivalGroup && arrivalT >= 0) {
      arrivalT += dt;
      const dur = 1.8;
      const k = arrivalT / dur;
      if (k >= 1) {
        arrivalGroup.visible = false;
        arrivalT = -1;
      } else {
        arrivalGroup.visible = true;
        const drop = k < 0.35 ? (1 - (k / 0.35) ** 2) * 6.5 : 0;
        extraY += drop;
        const pOp = k < 0.25 ? (k / 0.25) * 0.75 : Math.max(0, (1 - (k - 0.25) / 0.75) * 0.75);
        arrivalGroup.children[0].material.opacity = pOp;
        const rK = Math.max(0, (k - 0.32) / 0.68);
        arrivalGroup.children[1].scale.setScalar(0.7 + rK * 2.8);
        arrivalGroup.children[1].material.opacity = rK > 0 ? (1 - rK) * 0.9 : 0;
      }
    }

    bodyGroup.position.y = -stanceDrop + extraY;
    bodyGroup.rotation.x = pitch;
    bodyGroup.rotation.z = roll;
    for (const w of wheels) w.g.position.y = A.wr + (jumpT >= 0 || arrivalT >= 0 ? Math.max(0, extraY) : 0);

    // 10) 찌그러진 전조등 깜빡임 + 스파크 별 + 보닛 연기
    if (dented) {
      if (flickerHeadMat) {
        const blink = Math.sin(t * 23) + Math.sin(t * 11) > -0.3;
        flickerHeadMat.color.setHex(blink ? 0xffe996 : 0x5c5334);
      }
      for (const sp of sparkSprites) {
        const ph = (t * 2.8 + sp.userData.ph) % 1;
        sp.visible = ph < 0.7;
        sp.scale.setScalar(0.55 + Math.sin(ph * Math.PI) * 0.85);
        sp.position.y = A.head.y + 0.08 + ph * 0.45;
        sp.rotation.z = t * 5 + sp.userData.ph;
      }
      for (const hm of hoodSmokes) {
        const ph = (t * 0.55 + hm.userData.ph) % 1;
        hm.position.set(
          hm.userData.sx * (0.4 + ph * 1.4),
          A.hood.y + 0.18 + ph * 1.45,
          A.hood.z0 + 0.45 + ph * 0.55,
        );
        hm.scale.setScalar(0.55 + ph * 1.35);
        hm.material.opacity = 0.85 * (1 - ph);
        hm.rotation.y = t + hm.userData.ph * 4;
      }
    }
  }

  function dispose() {
    root.removeFromParent(); D?.dispose(); for (const m of [flame?.mesh, ...rims]) if (m) { m.geometry.dispose(); m.material.dispose(); }
    for (const g of ownGeos) g.dispose();
    for (const m of ownMats) m.dispose();
  }

  return {
    root,
    lv,
    carId,
    dented,
    update,
    triggerJump,
    triggerArrival,
    dispose,
    // 마을에서 타는 차로 합칠 때 따로 움직여야 하는 것들 (tunedMesh.js)
    parts: { wheels, doors: doorPivots, neon: [neonPlane, neonPlane2].filter(Boolean), ribbons: tailRibbons, wings: transformWings, strips: transformStrips, skip: [...hoodSmokes, ...sparkSprites], anchors: A, color: meta.color },
  };
}
