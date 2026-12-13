// 🎄 광장 중앙 크리스마스 트리 (docs/dev/xmas.md 2단계)
// - SEASON_XMAS일 때 분수 자리(FOUNTAIN = [0, 2])에 대신 배치 (충돌 반지름 4.05m·바닥 원형 포장·둘레 바닥 조명 그대로)
// - 노트북 저사양 원칙: PointLight 0개 · 전구/선물/소원 오너먼트는 모두 InstancedMesh · 작은 장식 castShadow = false
import * as THREE from 'three';
import { canvasTex, seeded } from '../arena-kit.js';
import { fountainPaveTex } from '../campusFloor.js';

const MAX_PER_TYPE = 64; // 오너먼트 종류별 최대 표시 수 (총 256개까지 드로우콜 4회)

let SOFT_TEX = null;
const softTex = () => (SOFT_TEX ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,244,214,0.95)');
  gr.addColorStop(0.35, 'rgba(255,216,148,0.45)');
  gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
}));

// 트리 5단 잎의 높이(y) → 겉면 반지름 계산 (가랜드·전구·소원 오너먼트 공통, 전체 높이 ~11m)
const TIERS = [
  { y0: 1.55, h: 3.10, r: 3.85, col: 0x1F4529 },
  { y0: 3.35, h: 2.90, r: 3.22, col: 0x2B5733 },
  { y0: 5.05, h: 2.65, r: 2.55, col: 0x1F4529 },
  { y0: 6.60, h: 2.35, r: 1.88, col: 0x35643B },
  { y0: 8.05, h: 2.05, r: 1.22, col: 0x47663B },
];

function coneRadiusAt(y) {
  let best = 0.28;
  for (const t of TIERS) {
    if (y >= t.y0 && y <= t.y0 + t.h) {
      const k = 1 - (y - t.y0) / t.h;
      best = Math.max(best, t.r * k);
    }
  }
  return best;
}

// 👆 누르는 곳 모양 (12/13 사용자 요청: 원기둥 대신 트리 원뿔 모양 + 바닥 선물 상자들도) — arena-plaza.js 'xmas_tree' spot → plazaView.js hitProfile
//   높이 y(트리 안쪽 좌표, 바닥 0)에서 이 반지름 안이면 트리. 바닥 선물 띠(반지름 3.45~3.67 + 상자 반 폭) · 화단 위 선물 · 5단 잎 · 꼭대기 별
export const TREE_HIT = { R: 4.0, H: 11.45 };
export function treeHitRadius(y) {
  if (y < 0 || y > TREE_HIT.H) return 0;
  if (y <= 1.0) return 3.98; // 바닥 선물 상자 띠 + 돌 계단
  let r = y <= 1.62 ? 3.4 : 0; // 화단 + 화단 위 선물
  r = Math.max(r, coneRadiusAt(y) + 0.12);
  if (y >= 9.85) r = Math.max(r, 0.8); // 별
  return r;
}

function makeStarGeo() {
  const sh = new THREE.Shape();
  const outer = 0.72, inner = 0.31;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 });
  g.center();
  return g;
}

function makeCandyTex() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#fff9f2';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#A9C6D1';
    for (let i = -64; i < 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + 8, 0); g.lineTo(i + 72, 64); g.lineTo(i + 64, 64);
      g.closePath();
      g.fill();
    }
  });
}

function makeGiftTex() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#547792';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#EAE0CF';
    g.fillRect(26, 0, 12, 64);
    g.fillRect(0, 26, 64, 12);
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 2;
    g.strokeRect(2, 2, 60, 60);
  });
}

function hashStr(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function buildXmasTree(anim) {
  const root = new THREE.Group();
  root.name = 'xmas-tree';

  // 1) 바닥 원형 포장 (기존 분수와 동일: 반지름 5.2m, 경로 Z-파이팅 방지 polygonOffset)
  const ringTex = fountainPaveTex(5.2);
  const pave = new THREE.Mesh(
    new THREE.CircleGeometry(5.2, 64),
    new THREE.MeshLambertMaterial({ map: ringTex.map, bumpMap: ringTex.bump, bumpScale: 1.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  );
  pave.rotation.x = -Math.PI / 2;
  pave.position.y = 0.022;
  pave.receiveShadow = true;
  root.add(pave);

  // 2) 받침 화단 (낮은 돌 계단 + 딥 버건디 화단 벽 + 샴페인 골드 테두리 + 눈 덮인 윗면)
  const stoneM = new THREE.MeshLambertMaterial({ color: 0xd8d2c6 });
  const burgM = new THREE.MeshLambertMaterial({ color: 0x547792 });
  const creamM = new THREE.MeshLambertMaterial({ color: 0xEAE0CF });
  const snowM = new THREE.MeshLambertMaterial({ color: 0xedf4fa });

  const step = new THREE.Mesh(new THREE.CylinderGeometry(3.72, 3.9, 0.22, 16), stoneM);
  step.position.y = 0.11;
  step.receiveShadow = true;
  root.add(step);

  const planter = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.4, 0.65, 16), burgM);
  planter.position.y = 0.5;
  planter.castShadow = true;
  planter.receiveShadow = true;
  root.add(planter);

  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(3.27, 0.075, 6, 24), creamM);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 0.82;
  rimTop.userData.noCast = true;
  root.add(rimTop);

  const snowCap = new THREE.Mesh(new THREE.CircleGeometry(3.23, 24), snowM);
  snowCap.rotation.x = -Math.PI / 2;
  snowCap.position.y = 0.84; // 화단 윗면(0.825)보다 살짝 위 — 같은 높이면 깜빡임
  snowCap.receiveShadow = true;
  root.add(snowCap);

  // 3) 나무 기둥
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.82, 2.2, 10),
    new THREE.MeshLambertMaterial({ color: 0x5a3a22 }),
  );
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  root.add(trunk);

  // 4) 5단 층층이 로우폴리 잎 + 얇은 눈 테두리
  for (let i = 0; i < TIERS.length; i++) {
    const t = TIERS[i];
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(t.r, t.h, 12),
      new THREE.MeshLambertMaterial({ color: t.col, flatShading: true }),
    );
    cone.position.y = t.y0 + t.h / 2;
    cone.rotation.y = i * 0.42;
    cone.castShadow = true;
    cone.receiveShadow = true;
    root.add(cone);

    // 잎 끝 살짝 쌓인 눈 테두리
    const frost = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.94, 0.068, 5, 12), snowM);
    frost.rotation.x = Math.PI / 2;
    frost.rotation.z = i * 0.42;
    frost.position.y = t.y0 + 0.09;
    frost.userData.noCast = true;
    root.add(frost);
  }

  // 5) 황금 샴페인 리본 가랜드 (나선형 튜브 1개)
  const ribbonPts = [];
  const R_STEPS = 50;
  for (let i = 0; i <= R_STEPS; i++) {
    const k = i / R_STEPS;
    const y = 1.9 + k * 7.85;
    const a = k * Math.PI * 2 * 4.5;
    const r = coneRadiusAt(y) + 0.09;
    ribbonPts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const ribbonMat = new THREE.MeshLambertMaterial({ color: 0xEAE0CF, emissive: 0x4A5A6A, emissiveIntensity: 0.14 });
  ribbonMat.userData.glow = [0.14, 0.58];
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribbonPts), 72, 0.07, 5, false),
    ribbonMat,
  );
  ribbon.castShadow = false;
  ribbon.userData.noCast = true;
  root.add(ribbon);

  // 6) 트리 기본 꼬마전구 (색상별 InstancedMesh 3개 + 밤 빛 번짐 Points 1개)
  const BULB_COLS = [
    { color: 0xEAE0CF, emissive: 0xFFE3A8 }, // 샴페인 크림 골드
    { color: 0x94B4C1, emissive: 0xB8D4E0 }, // 크림슨 레드
    { color: 0x0C2C55, emissive: 0xFFD08A }, // 포레스트 그린
  ];
  const BULB_PAT = [0, 0, 1, 0, 2];
  const buckets = [[], [], []];
  const haloPos = [];
  const haloCol = [];
  const tmpC = new THREE.Color();
  const N_BULBS = 96;
  for (let i = 0; i < N_BULBS; i++) {
    const k = (i + 0.5) / N_BULBS;
    const y = 2.0 + k * 7.75;
    const a = k * Math.PI * 2 * 6.0 + 0.6;
    const r = coneRadiusAt(y) + 0.13;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const ci = BULB_PAT[i % BULB_PAT.length];
    buckets[ci].push(x, y, z);
    haloPos.push(x, y, z);
    tmpC.setHex(BULB_COLS[ci].emissive);
    haloCol.push(tmpC.r, tmpC.g, tmpC.b);
  }
  const bulbGeo = new THREE.SphereGeometry(0.09, 6, 5);
  const m4 = new THREE.Matrix4();
  BULB_COLS.forEach((p, ci) => {
    const arr = buckets[ci];
    const n = arr.length / 3;
    if (!n) return;
    const mat = new THREE.MeshLambertMaterial({ color: p.color, emissive: p.emissive, emissiveIntensity: 0.3 });
    mat.userData.glow = [0.3, 1.35];
    const im = new THREE.InstancedMesh(bulbGeo, mat, n);
    im.castShadow = false;
    im.receiveShadow = false;
    im.userData.noCast = true;
    im.userData.noBake = true;
    for (let i = 0; i < n; i++) {
      m4.makeTranslation(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
    root.add(im);
  });

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(haloCol, 3));
  const haloMat = new THREE.PointsMaterial({
    size: 0.68,
    sizeAttenuation: true,
    map: softTex(),
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const halos = new THREE.Points(haloGeo, haloMat);
  halos.visible = false;
  halos.renderOrder = 3;
  halos.userData.noFocus = true;
  halos.userData.noCast = true;
  halos.userData.noBake = true;
  root.add(halos);

  // 7) 꼭대기 황금 별 (천천히 회전 + 반짝임, 밤엔 부드러운 빛 번짐 스프라이트)
  const starMat = new THREE.MeshLambertMaterial({ color: 0xFAB95B, emissive: 0xffc84a, emissiveIntensity: 0.5 });
  starMat.userData.glow = [0.45, 1.85];
  const star = new THREE.Mesh(makeStarGeo(), starMat);
  star.position.y = 10.65;
  star.castShadow = false;
  star.userData.noCast = true;
  star.userData.noBake = true;
  root.add(star);

  const starGlowMat = new THREE.SpriteMaterial({
    map: softTex(),
    color: 0xffe090,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const starGlow = new THREE.Sprite(starGlowMat);
  starGlow.position.y = 10.65;
  starGlow.scale.setScalar(3.1);
  starGlow.userData.noFocus = true;
  starGlow.userData.noBake = true;
  root.add(starGlow);

  // 8) 트리 바닥 선물 상자 장식 (InstancedMesh 2개: 상자 + 리본 띠)
  const rnd = seeded(122502);
  // 상자 색 5가지 (12/13 사용자 지정) + 각 상자 리본 색 (같은 5색 안에서 잘 보이는 짝)
  const giftColors = [0xBD4444, 0x677E61, 0xFF9C4C, 0xFAFAFA, 0x6E1A37];
  const ribColors = [0xFAFAFA, 0xBD4444, 0xFAFAFA, 0xBD4444, 0xFF9C4C];
  const N_GIFTS = 12;
  const giftBoxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), N_GIFTS);
  const giftRibs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, 1.03, 0.22), new THREE.MeshLambertMaterial({ color: 0xffffff }), N_GIFTS);
  giftBoxes.castShadow = giftRibs.castShadow = false;
  giftBoxes.userData.noCast = giftRibs.userData.noCast = true;
  giftBoxes.userData.noBake = giftRibs.userData.noBake = true;
  const q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), eul = new THREE.Euler();
  for (let i = 0; i < N_GIFTS; i++) {
    const a = (i / N_GIFTS) * Math.PI * 2 + (rnd() - 0.5) * 0.22;
    const onPlanter = i % 3 === 0;
    const r = onPlanter ? 2.35 + rnd() * 0.42 : 3.45 + rnd() * 0.22;
    const w = 0.5 + rnd() * 0.34;
    const h = 0.4 + rnd() * 0.36;
    const d = 0.5 + rnd() * 0.32;
    const baseY = onPlanter ? 0.825 : 0.22;
    pos.set(Math.cos(a) * r, baseY + h / 2, Math.sin(a) * r);
    eul.set(0, -a + (rnd() - 0.5) * 0.6, 0);
    q.setFromEuler(eul);
    scl.set(w, h, d);
    m4.compose(pos, q, scl);
    giftBoxes.setMatrixAt(i, m4);
    giftRibs.setMatrixAt(i, m4);
    tmpC.setHex(giftColors[i % giftColors.length]);
    giftBoxes.setColorAt(i, tmpC);
    giftRibs.setColorAt(i, tmpC.setHex(ribColors[i % ribColors.length]));
  }
  giftBoxes.instanceMatrix.needsUpdate = true;
  if (giftBoxes.instanceColor) giftBoxes.instanceColor.needsUpdate = true;
  giftRibs.instanceMatrix.needsUpdate = true;
  if (giftRibs.instanceColor) giftRibs.instanceColor.needsUpdate = true;
  root.add(giftBoxes, giftRibs);

  // 9) 둘레 바닥 조명 기둥 8개 (기존 분수 자리 조명 재사용) + 밤 바닥 빛 웅덩이
  const aluM = new THREE.MeshLambertMaterial({ color: 0x9fa7b0 });
  const lampM = new THREE.MeshLambertMaterial({ color: 0xfff4d8, emissive: 0xffe2a0, emissiveIntensity: 0.2 });
  lampM.userData.glow = [0.2, 2.2];
  const lPost = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 8), aluM, 8);
  const lHead = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 8), lampM, 8);
  lPost.castShadow = lHead.castShadow = false;
  lPost.userData.noCast = lHead.userData.noCast = true;
  lPost.userData.noBake = lHead.userData.noBake = true;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    m4.makeTranslation(Math.cos(a) * 4.6, 0.22, Math.sin(a) * 4.6);
    lPost.setMatrixAt(i, m4);
    m4.makeTranslation(Math.cos(a) * 4.6, 0.48, Math.sin(a) * 4.6);
    lHead.setMatrixAt(i, m4);
  }
  lPost.instanceMatrix.needsUpdate = true;
  lHead.instanceMatrix.needsUpdate = true;
  root.add(lPost, lHead);

  const floorGlowMat = new THREE.MeshBasicMaterial({
    map: softTex(),
    color: 0xffd78a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 11.6), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.036;
  floorGlow.visible = false;
  floorGlow.userData.noFocus = true;
  floorGlow.userData.noCast = true;
  floorGlow.userData.noBake = true;
  root.add(floorGlow);

  root.userData.nightFx = (night) => {
    haloMat.opacity = night * 0.62;
    halos.visible = night > 0.04;
    starGlowMat.opacity = 0.14 + night * 0.68;
    floorGlowMat.opacity = night * 0.36;
    floorGlow.visible = night > 0.05;
  };

  // 10) 동적 소원 오너먼트 (종류별 InstancedMesh 4개 — 소원 개수에 따라 트리 겉면에 자동 배치)
  const ornMatBall = new THREE.MeshLambertMaterial({ color: 0x7FA6BA, emissive: 0x3E5A72, emissiveIntensity: 0.16 });
  ornMatBall.userData.glow = [0.16, 0.72];
  const ornMatStar = new THREE.MeshLambertMaterial({ color: 0xF5D996, emissive: 0xd9a738, emissiveIntensity: 0.25 });
  ornMatStar.userData.glow = [0.25, 1.0];
  const ornMatCane = new THREE.MeshLambertMaterial({ map: makeCandyTex(), emissive: 0x552222, emissiveIntensity: 0.12 });
  ornMatCane.userData.glow = [0.12, 0.5];
  const ornMatGift = new THREE.MeshLambertMaterial({ map: makeGiftTex(), emissive: 0x4a2a18, emissiveIntensity: 0.12 });
  ornMatGift.userData.glow = [0.12, 0.5];

  const ornPools = {
    ball: new THREE.InstancedMesh(new THREE.SphereGeometry(0.20, 10, 8), ornMatBall, MAX_PER_TYPE),
    star: new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.22, 0), ornMatStar, MAX_PER_TYPE),
    cane: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.068, 0.068, 0.42, 8), ornMatCane, MAX_PER_TYPE),
    gift: new THREE.InstancedMesh(new THREE.BoxGeometry(0.29, 0.29, 0.29), ornMatGift, MAX_PER_TYPE),
  };
  for (const im of Object.values(ornPools)) {
    im.count = 0;
    im.castShadow = false;
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.noCast = true;
    im.userData.noBake = true;
    root.add(im);
  }

  let wishCount = 0;
  let pulse = null; // 방금 단 소원 잠깐 반짝 강조 { type, index, basePos, baseQuat, t0 } — t0 = null이면 숨긴 채 기다림(🎬 컷씬)
  const slotPos = new Map(); // 소원 id → 트리 안 자리 (컷씬이 날아갈 곳)

  // hold: 그 소원 오너먼트를 숨겨 두기 (🎬 소원 달기 컷씬에서 날아온 뒤 releasePulse()로 나타남)
  function setWishes(wishes = [], highlightId = null, { hold = false } = {}) {
    const list = Array.isArray(wishes) ? wishes : [];
    wishCount = list.length;
    const counts = { ball: 0, star: 0, cane: 0, gift: 0 };
    pulse = null;
    slotPos.clear();
    const goldenAngle = 2.399963229728653;
    const total = Math.max(1, list.length);

    for (let i = 0; i < list.length; i++) {
      const w = list[i];
      const type = ornPools[w.ornament] ? w.ornament : 'ball';
      const idx = counts[type];
      if (idx >= MAX_PER_TYPE) continue;

      // 소원이 적을 때도 보기 좋게 트리 중간~아래쪽부터 황금각 나선으로 고르게 배치
      const h = hashStr(w.id || i);
      const frac = total <= 1 ? 0.38 : (i + 0.5) / Math.min(total, 120);
      const y = 2.3 + Math.min(0.95, frac) * 7.1 + (h - 0.5) * 0.26;
      const clampedY = Math.max(2.15, Math.min(9.55, y));
      const a = i * goldenAngle + h * 0.45;
      const r = coneRadiusAt(clampedY) + 0.16;

      const p = new THREE.Vector3(Math.cos(a) * r, clampedY, Math.sin(a) * r);
      const e = new THREE.Euler(
        type === 'cane' ? 0.32 : 0,
        -a + Math.PI / 2,
        type === 'cane' ? -0.35 : (h - 0.5) * 0.25,
      );
      const qt = new THREE.Quaternion().setFromEuler(e);
      const held = hold && highlightId && w.id === highlightId;
      const sc = new THREE.Vector3(1, 1, 1).setScalar(held ? 0.0001 : 1);
      m4.compose(p, qt, sc);
      ornPools[type].setMatrixAt(idx, m4);
      counts[type] = idx + 1;
      if (w.id != null) slotPos.set(w.id, p.clone());

      if (highlightId && w.id === highlightId) {
        pulse = { type, index: idx, basePos: p.clone(), baseQuat: qt.clone(), t0: held ? null : performance.now() / 1000 };
      }
    }

    for (const [k, im] of Object.entries(ornPools)) {
      im.count = counts[k];
      im.instanceMatrix.needsUpdate = true;
    }
  }

  // 11) 정각 시계탑 연동 미니 폭죽 (트리 꼭대기 별에서 5초간 황금 별가루 분수 — 평소엔 visible=false 부하 0%)
  const N_FW = 72;
  const fwPos = new Float32Array(N_FW * 3);
  const fwCol = new Float32Array(N_FW * 3);
  const fwVel = new Float32Array(N_FW * 3);
  const fwDelay = new Float32Array(N_FW);
  const fwPalette = [0xffe7a0, 0xEAE0CF, 0xffc44d, 0xff8a65, 0xffffff];
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
  const fwMat = new THREE.PointsMaterial({
    size: 0.42,
    sizeAttenuation: true,
    map: softTex(),
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const fwPts = new THREE.Points(fwGeo, fwMat);
  fwPts.visible = false;
  fwPts.frustumCulled = false;
  fwPts.renderOrder = 4;
  fwPts.userData.noFocus = true;
  fwPts.userData.noCast = true;
  fwPts.userData.noBake = true;
  root.add(fwPts);

  let fwState = null; // { t0, dur }
  function burstFirework(dur = 5.0) {
    const waves = 3;
    const perWave = Math.floor(N_FW / waves);
    for (let i = 0; i < N_FW; i++) {
      const wave = Math.min(waves - 1, Math.floor(i / perWave));
      const a = Math.random() * Math.PI * 2;
      const elev = 0.25 + Math.random() * 1.15;
      const spd = 2.0 + Math.random() * 2.8;
      fwVel[i * 3] = Math.cos(a) * Math.cos(elev) * spd;
      fwVel[i * 3 + 1] = Math.sin(elev) * spd + 1.8;
      fwVel[i * 3 + 2] = Math.sin(a) * Math.cos(elev) * spd;
      fwDelay[i] = wave * (dur / 3.2) + Math.random() * 0.14;
      tmpC.setHex(fwPalette[i % fwPalette.length]);
      fwCol[i * 3] = tmpC.r;
      fwCol[i * 3 + 1] = tmpC.g;
      fwCol[i * 3 + 2] = tmpC.b;
    }
    fwGeo.attributes.color.needsUpdate = true;
    fwPts.visible = true;
    fwState = { t0: performance.now() / 1000, dur };
  }

  // 애니메이션: 꼭대기 별 천천히 회전·반짝임 + 새 소원 오너먼트 통통 강조 + 정각 폭죽
  anim?.push((t) => {
    star.rotation.y = t * 0.55;
    const fwBoost = fwState ? 0.22 : 0;
    const s = 1 + Math.sin(t * 2.2) * 0.055 + fwBoost * Math.abs(Math.sin(t * 9));
    star.scale.setScalar(s);
    starGlow.scale.setScalar(2.9 + Math.sin(t * 2.2) * 0.4 + fwBoost * 4.5);
    if (fwState) {
      const e = performance.now() / 1000 - fwState.t0;
      if (e >= fwState.dur) {
        fwPts.visible = false;
        fwState = null;
      } else {
        const life = 1.65;
        let maxA = 0;
        for (let i = 0; i < N_FW; i++) {
          const dt = e - fwDelay[i];
          if (dt < 0 || dt > life) {
            fwPos[i * 3 + 1] = -999;
            continue;
          }
          const k = dt / life;
          maxA = Math.max(maxA, 1 - k);
          fwPos[i * 3] = fwVel[i * 3] * dt;
          fwPos[i * 3 + 1] = 10.65 + fwVel[i * 3 + 1] * dt - 2.9 * dt * dt;
          fwPos[i * 3 + 2] = fwVel[i * 3 + 2] * dt;
        }
        fwMat.opacity = Math.min(1, maxA * 1.15);
        fwGeo.attributes.position.needsUpdate = true;
      }
    }
    if (pulse && pulse.t0 != null) {
      const dt = performance.now() / 1000 - pulse.t0;
      const im = ornPools[pulse.type];
      if (dt < 2.2 && pulse.index < im.count) {
        const k = 1 + Math.abs(Math.sin(dt * 7)) * 0.42 * (1 - dt / 2.2);
        m4.compose(pulse.basePos, pulse.baseQuat, scl.setScalar(k));
        im.setMatrixAt(pulse.index, m4);
        im.instanceMatrix.needsUpdate = true;
      } else {
        m4.compose(pulse.basePos, pulse.baseQuat, scl.set(1, 1, 1));
        if (pulse.index < im.count) {
          im.setMatrixAt(pulse.index, m4);
          im.instanceMatrix.needsUpdate = true;
        }
        pulse = null;
      }
    }
  });

  // 🎬 소원 달기 컷씬 (src/xmas/wishCut.js): 그 소원 자리(월드 좌표) · 숨겨 둔 오너먼트 나타내기 · 오너먼트 모양 하나 복사
  function slotWorld(id) {
    const p = slotPos.get(id);
    if (!p) return null;
    root.updateMatrixWorld(true);
    return root.localToWorld(p.clone());
  }
  function releasePulse() {
    if (pulse && pulse.t0 == null) pulse.t0 = performance.now() / 1000;
  }
  function makeOrnament(type) {
    const im = ornPools[type] || ornPools.ball;
    const m = new THREE.Mesh(im.geometry, im.material);
    if (type === 'cane') m.rotation.set(0.32, 0, -0.35);
    m.castShadow = false;
    m.userData.noCast = true;
    m.userData.noBake = true;
    return m;
  }

  return {
    group: root,
    setWishes,
    slotWorld,
    releasePulse,
    makeOrnament,
    softTex,
    burstFirework,
    getWishCount: () => wishCount,
  };
}
