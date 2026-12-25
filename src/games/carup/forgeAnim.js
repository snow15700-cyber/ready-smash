// 🚗 '강화하시고, 출발!' 3박자 타격감 + 5강↑ 급암전·하늘 변화·에너지 파장 연출 엔진
//  - 건너뛰기 없음 · 무음 가독 · PointLight 0개 · InstancedMesh 1회 그리기 · 조용한 모양(이모지 없는 짧은 문구)
import * as THREE from 'three';
import { DENT_DROP, ENHANCE_TABLE } from './rules.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutQuad = (x) => { const t = clamp(x); return 1 - (1 - t) * (1 - t); };
const easeOutCubic = (x) => 1 - (1 - clamp(x)) ** 3;
const easeInQuad = (x) => { const t = clamp(x); return t * t; };
const easeInOut = (x) => { const t = clamp(x); return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2; };
const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

const MAX_PARTICLES = 40;
const HITSTOP_SEC = 0.12;

// 사용자 확정 구간별 길이: 1~4강 2.2~4.5초 / 5~7강 5.5~7.8초 / 8~10강 8.3~10.2초 / 11~13강 11~13초
// (chargeDur는 결과와 무관하게 동일 → 결과 사전 누출 없음)
const CHARGE_DUR = {
  1: 1.35, 2: 2.15, 3: 2.70,
  4: 4.10, 5: 4.95, 6: 5.60,
  7: 6.80, 8: 7.45, 9: 7.80,
  10: 9.30, 11: 9.95, 12: 10.35,
};
const OK_REVEAL = {
  1: 0.93, 2: 1.03, 3: 1.13,
  4: 1.28, 5: 1.33, 6: 1.38,
  7: 1.38, 8: 1.43, 9: 1.48,
  10: 1.58, 11: 1.63, 12: 1.68,
};
const PROT_REVEAL = {
  4: 1.38, 5: 1.38, 6: 1.38,
  7: 1.48, 8: 1.48, 9: 1.48,
  10: 1.58, 11: 1.58, 12: 1.63,
};
const ROLL_DUR = {
  3: 0.85,
  4: 0.95, 5: 1.00, 6: 1.05,
  7: 1.10, 8: 1.15, 9: 1.15,
  10: 1.20, 11: 1.25, 12: 1.25,
};
const LAND_DUR = {
  3: 0.65,
  4: 0.80, 5: 0.85, 6: 0.85,
  7: 0.90, 8: 0.92, 9: 0.95,
  10: 0.98, 11: 1.02, 12: 1.10,
};

const TIER_GLOW_HEX = { 1: 0xd99252, 2: 0xdbeafe, 3: 0xffd48a, 4: 0x67e8f9 };
const TIER_SKY = { 1: 'none', 2: 'silver', 3: 'gold', 4: 'platinum' };
const OK_COLORS = [0xffd48a, 0xfef08a, 0xefe0c2, 0x67e8f9, 0xf59e0b];
const DEBRIS_COLORS = [0x334155, 0x475569, 0x64748b, 0x94a3b8];
const PROTECT_COLORS = [0x38bdf8, 0x7dd3fc, 0xe0f2fe, 0xffffff];

export function tierIndexOfChallenge(fromLv) {
  if (fromLv <= 3) return 1; // 1→2 .. 3→4 (기본·동)
  if (fromLv <= 6) return 2; // 4→5 .. 6→7 (은)
  if (fromLv <= 9) return 3; // 7→8 .. 9→10 (금)
  return 4;                  // 10→11 .. 12→13 (백금)
}

export function getAnimPlan(fromLv, res) {
  const tier = tierIndexOfChallenge(fromLv);
  const chargeDur = CHARGE_DUR[fromLv] ?? 2.70;
  const hitstopDur = HITSTOP_SEC;
  const revealStart = chargeDur + hitstopDur;
  const row = ENHANCE_TABLE[fromLv];
  const maxDropLv = Math.max(1, row?.failDrops.length || fromLv - 1);

  let shockDur = 0;
  let rollDur = 0;
  let landDur = 0;
  let dropLandAt = revealStart;
  let totalDur = revealStart;

  if (res.ok) {
    totalDur = revealStart + (OK_REVEAL[fromLv] ?? 1.38);
  } else if (res.protected) {
    totalDur = revealStart + (PROT_REVEAL[fromLv] ?? 1.38);
  } else if (maxDropLv === 1) {
    // 2→3 실패는 떨어질 단계가 1강뿐이라 룰렛 없이 바로 착지
    landDur = 1.15;
    totalDur = dropLandAt + landDur;
  } else {
    shockDur = fromLv === 3 ? 0.16 : 0.18;
    rollDur = ROLL_DUR[fromLv] ?? 1.0;
    landDur = LAND_DUR[fromLv] ?? 0.9;
    dropLandAt = revealStart + shockDur + rollDur;
    totalDur = dropLandAt + landDur;
  }

  return {
    tier,
    fromLv,
    toLv: res.toLv,
    targetLv: fromLv + 1,
    res,
    chargeDur,
    hitstopDur,
    revealStart,
    shockDur,
    rollDur,
    landDur,
    dropLandAt,
    totalDur,
    maxDropLv,
    useShield: Boolean(res.usedProtection),
  };
}

function makeGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.42, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function drawChallengeBanner(canvas, text, color) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(30, 24, 45, 0.94)';
  g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 10); g.fill();
  g.lineWidth = 3.5; g.strokeStyle = color; g.stroke();
  g.font = '700 38px Pretendard, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#efe0c2';
  g.fillText(text, w / 2, h / 2 + 2);
}

// 매 프레임 할당 없이 재사용하는 임시 객체
const _dummy = new THREE.Object3D();
const _col = new THREE.Color();

export function createForgeFx(scene, padCenter) {
  const ownGeos = [];
  const ownMats = [];
  const ownTexs = [];
  const geo = (g) => { ownGeos.push(g); return g; };
  const mat = (m) => { ownMats.push(m); return m; };
  const tex = (t) => { ownTexs.push(t); return t; };
  const glowTex = tex(makeGlowTex());

  const root = new THREE.Group();
  root.position.set(padCenter.x, padCenter.y, padCenter.z);
  scene.add(root);

  // 1) 바닥 빛 원판 + 에너지 파장 링 2겹 + 반구형 에너지 돔 (성공 시 38m까지 퍼지며 암전을 밀어냄)
  const floorDisc = new THREE.Mesh(
    geo(new THREE.PlaneGeometry(8.0, 8.0)),
    mat(new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffd48a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = 0.03;
  root.add(floorDisc);

  const waveRing = new THREE.Mesh(
    geo(new THREE.RingGeometry(2.65, 3.15, 48)),
    mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })),
  );
  waveRing.rotation.x = -Math.PI / 2;
  waveRing.position.y = 0.05;
  waveRing.frustumCulled = false;
  root.add(waveRing);

  const waveRing2 = new THREE.Mesh(
    geo(new THREE.RingGeometry(2.75, 3.10, 48)),
    mat(new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })),
  );
  waveRing2.rotation.x = -Math.PI / 2;
  waveRing2.position.y = 0.06;
  waveRing2.frustumCulled = false;
  waveRing2.visible = false;
  root.add(waveRing2);

  const domeUniforms = {
    uCol: { value: new THREE.Color(0xffd48a) },
    uOp: { value: 0 },
  };
  const energyDomeMat = mat(new THREE.ShaderMaterial({
    uniforms: domeUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vNormW;
      varying vec3 vViewW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormW = normalize(mat3(modelMatrix) * normal);
        vViewW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uCol;
      uniform float uOp;
      varying vec3 vNormW;
      varying vec3 vViewW;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vNormW), normalize(vViewW))), 1.7);
        float alpha = (0.14 + fres * 0.86) * uOp;
        gl_FragColor = vec4(uCol, alpha);
      }
    `,
  }));
  energyDomeMat.color = domeUniforms.uCol.value;
  const energyDome = new THREE.Mesh(
    geo(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    energyDomeMat,
  );
  energyDome.position.y = -0.1;
  energyDome.frustumCulled = false;
  energyDome.visible = false;
  root.add(energyDome);

  // 2) 얇은 회전 궤도 링 (2~4단계 1/2/3겹)
  const rings = [];
  const ringConfigs = [
    { r: 3.15, tube: 0.052, col: 0x38e8ff, tiltX: Math.PI / 2 },
    { r: 3.62, tube: 0.048, col: 0xffd48a, tiltX: Math.PI / 2 + 0.42 },
    { r: 4.05, tube: 0.045, col: 0xfef3d8, tiltX: Math.PI / 2 - 0.52 },
  ];
  for (const rc of ringConfigs) {
    const rm = mat(new THREE.MeshBasicMaterial({ color: rc.col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    const mesh = new THREE.Mesh(geo(new THREE.TorusGeometry(rc.r, rc.tube, 8, 44)), rm);
    mesh.position.y = 1.15;
    mesh.rotation.x = rc.tiltX;
    mesh.visible = false;
    root.add(mesh);
    rings.push({ mesh, mat: rm, baseTiltX: rc.tiltX });
  }

  // 3) 보호권 반투명 돔 방패 (NormalBlending으로 낮·저녁에도 선명한 하늘색)
  const shieldGroup = new THREE.Group();
  shieldGroup.position.y = 1.2;
  const shieldShellMat = mat(new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const shieldWireMat = mat(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, wireframe: true, transparent: true, opacity: 0, depthWrite: false }));
  shieldGroup.add(new THREE.Mesh(geo(new THREE.IcosahedronGeometry(3.05, 1)), shieldShellMat));
  shieldGroup.add(new THREE.Mesh(geo(new THREE.IcosahedronGeometry(3.08, 1)), shieldWireMat));
  shieldGroup.visible = false;
  root.add(shieldGroup);

  // 4) 단일 InstancedMesh 파티클 풀 (40개, draw call 1회!)
  const pMat = mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
  const pInst = new THREE.InstancedMesh(geo(new THREE.OctahedronGeometry(0.18, 0)), pMat, MAX_PARTICLES);
  pInst.frustumCulled = false;
  pInst.renderOrder = 5;
  _dummy.scale.setScalar(0);
  _dummy.updateMatrix();
  _col.setHex(0xffffff);
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pInst.setMatrixAt(i, _dummy.matrix);
    pInst.setColorAt(i, _col);
  }
  pInst.instanceMatrix.needsUpdate = true;
  if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;
  root.add(pInst);

  // 5) 120ms 임팩트 정지용 3D 흰색 플래시 스프라이트
  const carFlashMat = mat(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffffff, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  }));
  const carFlash = new THREE.Sprite(carFlashMat);
  carFlash.scale.set(7.2, 7.2, 1);
  carFlash.position.y = 1.25;
  carFlash.renderOrder = 9;
  carFlash.visible = false;
  root.add(carFlash);

  // 6) 머리 위 짧은 도전 간판 (8→9강 이상 대기 중에만 표시)
  const bCanvas = document.createElement('canvas'); bCanvas.width = 420; bCanvas.height = 96;
  const bTex = tex(new THREE.CanvasTexture(bCanvas));
  bTex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: bTex, transparent: true, depthTest: false })));
  banner.scale.set(4.5, 1.03, 1);
  banner.position.y = 4.6;
  banner.renderOrder = 8;
  banner.visible = false;
  root.add(banner);

  let bannerText = '';
  function setBanner(text, color) {
    if (!text) { banner.visible = false; return; }
    if (text !== bannerText) {
      bannerText = text;
      drawChallengeBanner(bCanvas, text, color);
      bTex.needsUpdate = true;
    }
    banner.visible = true;
  }

  function hideAllParticles() {
    _dummy.position.set(0, 0, 0);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) pInst.setMatrixAt(i, _dummy.matrix);
    pInst.instanceMatrix.needsUpdate = true;
  }

  function setParticle(i, x, y, z, rx, ry, rz, sx, sy, sz, hex) {
    _dummy.position.set(x, y, z);
    _dummy.rotation.set(rx, ry, rz);
    _dummy.scale.set(sx, sy, sz);
    _dummy.updateMatrix();
    pInst.setMatrixAt(i, _dummy.matrix);
    _col.setHex(hex);
    pInst.setColorAt(i, _col);
  }

  function flushParticles() {
    pInst.instanceMatrix.needsUpdate = true;
    if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;
  }

  function reset() {
    floorDisc.material.opacity = 0;
    waveRing.material.opacity = 0;
    waveRing.scale.setScalar(1);
    waveRing2.visible = false;
    waveRing2.material.opacity = 0;
    waveRing2.scale.setScalar(1);
    energyDome.visible = false;
    domeUniforms.uOp.value = 0;
    energyDome.scale.setScalar(1);
    for (const r of rings) { r.mesh.visible = false; r.mat.opacity = 0; }
    shieldGroup.visible = false;
    shieldShellMat.opacity = 0;
    shieldWireMat.opacity = 0;
    carFlash.visible = false;
    carFlashMat.opacity = 0;
    pMat.opacity = 1;
    hideAllParticles();
    banner.visible = false;
    bannerText = '';
  }

  return {
    root, floorDisc, waveRing, waveRing2, energyDome, domeUniforms, rings, shieldGroup, shieldShellMat, shieldWireMat,
    pInst, pMat, carFlash, carFlashMat, banner,
    setBanner, hideAllParticles, setParticle, flushParticles, reset,
    dispose() {
      root.removeFromParent();
      for (const g of ownGeos) g.dispose();
      for (const m of ownMats) m.dispose();
      for (const t of ownTexs) t.dispose();
    },
  };
}

/**
 * 경과 시간 t초에서의 전체 연출 상태 계산 + 3D 적용 (완전 결정론)
 */
export function applyForgeFrame({ fx, carObj, padCenter, camera, baseCam, spectatorView, plan, t }) {
  const { tier, fromLv, targetLv, res, chargeDur, hitstopDur, revealStart, shockDur, rollDur, dropLandAt, totalDur, maxDropLv, useShield } = plan;
  const tierHex = TIER_GLOW_HEX[tier];
  const baseSkyTheme = TIER_SKY[tier];
  const done = t >= totalDur;

  const startDented = Boolean(res.recovered ? true : res.protected ? res.dented : (res.dented && !res.becameDented));
  let swapLv = fromLv;
  let swapDented = startDented;

  const maxLift = tier === 1 ? 0.28 : tier === 2 ? 0.45 : tier === 3 ? 0.68 : 0.92;
  const baseRotY = Math.PI - 0.34;

  let lift = 0;
  let tiltX = 0;
  let tiltZ = 0;
  let shakeX = 0;
  let shakeY = 0;
  let rotY = baseRotY;
  let carSx = 1;
  let carSy = 1;
  let carSz = 1;
  let camShakeX = 0;
  let camShakeY = 0;
  let drive = false;
  let boost = false;
  let dimAmt = 0;
  let blackout = 0;
  let skyTheme = baseSkyTheme;
  let skyPulse = 0;
  let desatAmt = 0;
  let flashAmt = 0;
  let rimHex = null;
  let waveRadius = -1;
  let crowdMood = 'watch';
  const crowdCount = tier >= 4 ? 12 : tier >= 3 ? 9 : tier >= 2 ? 6 : 4;

  const hud = {
    active: !done,
    tier,
    fromLv,
    targetLv,
    phase: 'charge',
    progress: clamp(t / Math.max(0.01, totalDur)),
    shieldOn: useShield,
    shieldState: 'ready', // 'ready' | 'block'
    roulette: null,       // { minLv, maxLv, curLvFloat, dentThresholdLv, landed, finalLv }
    impact: null,         // { kind: 'ok'|'protect'|'fail'|'dent', text, sub }
  };

  if (t < chargeDur) {
    // ── 1. 대기 단계: (5강↑ 0.18s 급암전 + 등급별 하늘 변화) · 진동 증가 + 상승 · 15입자 수렴
    const p = clamp(t / chargeDur);
    if (tier >= 2) {
      blackout = easeOutCubic(clamp(t / 0.18));
      skyTheme = baseSkyTheme;
      skyPulse = tier >= 3
        ? (0.4 + 0.6 * Math.max(0, Math.sin(p * Math.PI * (tier + 2)))) * clamp((p - 0.3) / 0.7)
        : 0;
      dimAmt = blackout * 0.55;
    } else {
      skyTheme = 'none';
      blackout = 0;
      dimAmt = easeOutQuad(p) * 0.28;
    }
    drive = true;
    boost = fromLv >= 9 && p > 0.35;
    crowdMood = p > 0.62 ? 'tense' : 'watch';
    hud.phase = p > 0.72 ? 'charge_peak' : 'charge';

    if (tier >= 3) {
      fx.setBanner(`${fromLv} → ${targetLv}강 도전`, tier === 4 ? '#67e8f9' : '#ffd48a');
      fx.banner.position.y = 4.35 + maxLift * 0.5 + Math.sin(t * 5) * 0.06;
    } else {
      fx.setBanner(null);
    }

    const pulse = tier >= 2 ? 1 + 0.25 * Math.max(0, Math.sin(p * Math.PI * (tier + 1))) : 1;
    const vibAmp = (0.024 + (p ** 1.8) * 0.11) * (0.85 + tier * 0.08) * pulse;
    shakeX = Math.sin(t * (28 + p * 38)) * vibAmp;
    shakeY = Math.cos(t * (22 + p * 26)) * vibAmp * 0.25;
    lift = easeInOut(p) * maxLift;
    const spinAmt = tier >= 4 ? Math.PI * 2 : tier >= 3 ? Math.PI * 0.45 : 0;
    if (spinAmt > 0 && p < 0.75) rotY = baseRotY + easeInOut(p / 0.75) * spinAmt;
    else rotY = baseRotY + spinAmt;

    fx.floorDisc.material.color.setHex(tierHex);
    fx.floorDisc.material.opacity = 0.16 + p * 0.34;
    fx.waveRing.material.opacity = 0;
    fx.waveRing2.visible = false;
    fx.energyDome.visible = false;
    fx.carFlash.visible = false;
    fx.carFlashMat.opacity = 0;
    rimHex = p > 0.25 && tier >= 2 ? tierHex : p > 0.55 ? tierHex : null;

    const activeRings = tier >= 4 ? 3 : tier === 3 ? 2 : tier === 2 ? 1 : 0;
    for (let i = 0; i < fx.rings.length; i++) {
      const r = fx.rings[i];
      r.mesh.visible = i < activeRings && p > 0.10 + i * 0.08;
      if (r.mesh.visible) {
        const rp = clamp((p - (0.10 + i * 0.08)) / 0.28);
        const implode = p > 0.78 ? 1 - easeInOut((p - 0.78) / 0.20) * 0.58 : 1;
        r.mat.opacity = rp * (tier === 4 ? 0.85 : 0.68);
        r.mesh.scale.setScalar((0.82 + rp * 0.25) * implode);
        r.mesh.rotation.x = r.baseTiltX + Math.sin(t * (1.5 + i * 0.4)) * 0.14;
        r.mesh.rotation.z = t * (i % 2 === 0 ? 1.8 : -2.2) * (1 + p * 2.4);
        r.mesh.position.y = 0.95 + i * 0.24 + lift * 0.6;
      }
    }

    fx.shieldGroup.visible = useShield && p > 0.12;
    if (fx.shieldGroup.visible) {
      const sp = clamp((p - 0.12) / 0.24);
      fx.shieldShellMat.color.setHex(0x0ea5e9);
      fx.shieldShellMat.opacity = sp * (0.12 + 0.04 * Math.sin(t * 7));
      fx.shieldWireMat.opacity = sp * 0.36;
      fx.shieldGroup.rotation.y = t * 0.55;
      fx.shieldGroup.position.y = 1.2 + lift;
    }

    fx.pMat.opacity = 0.95;
    fx.hideAllParticles();
    const centerY = 1.05 + lift;
    for (let i = 0; i < 15; i++) {
      const u = (t * (0.85 + p * 0.95) + hash(i, 2)) % 1;
      const inK = easeInQuad(u);
      const r0 = 4.6 + hash(i, 1) * 1.8;
      const r = r0 * (1 - inK);
      const ang = (i / 15) * Math.PI * 2 + hash(i, 3) * 0.8 + p * 1.6;
      const y0 = 0.55 + hash(i, 4) * 3.1;
      const py = y0 + (centerY - y0) * inK;
      const s = (1.15 + p * 0.55) * (1 - inK * 0.65) * Math.min(1, u * 5);
      const colHex = i % 3 === 0 ? 0xffffff : i % 2 === 0 ? tierHex : 0xffd48a;
      fx.setParticle(i, Math.cos(ang) * r, py, Math.sin(ang) * r, t * 4 + i, t * 3, 0, s, s, s, colHex);
    }
    fx.flushParticles();
  } else if (t < revealStart) {
    // ── 2. 임팩트 정지 (120ms): 정지 + 흰 플래시 (이 순간 성공 모델로 교체)
    const hk = clamp((t - chargeDur) / hitstopDur);
    hud.phase = 'hitstop';
    blackout = tier >= 2 ? 1 : 0;
    skyTheme = baseSkyTheme;
    dimAmt = 0.55;
    flashAmt = 1 - hk * 0.65;
    lift = maxLift;
    carSx = carSy = carSz = 1.04;
    drive = false;
    boost = false;
    crowdMood = 'tense';
    rimHex = 0xffffff;

    if (res.ok && hk >= 0.45) {
      swapLv = res.toLv;
      swapDented = false;
    }

    fx.setBanner(null);
    for (const r of fx.rings) r.mesh.visible = false;
    fx.shieldGroup.visible = false;
    fx.hideAllParticles();
    fx.floorDisc.material.color.setHex(0xffffff);
    fx.floorDisc.material.opacity = 0.45 * flashAmt;
    fx.waveRing.material.opacity = 0;
    fx.waveRing2.visible = false;
    fx.energyDome.visible = false;
    fx.carFlash.visible = true;
    fx.carFlash.position.y = 1.2 + lift;
    fx.carFlash.scale.setScalar(7.2 + hk * 1.4);
    fx.carFlashMat.opacity = Math.min(0.95, flashAmt);
  } else {
    // ── 3. 결과 단계
    const resPhase = t - revealStart;
    fx.setBanner(null);
    for (const r of fx.rings) r.mesh.visible = false;
    fx.carFlash.visible = false;
    fx.carFlashMat.opacity = 0;
    fx.waveRing2.visible = false;
    fx.energyDome.visible = false;

    if (res.ok) {
      // [성공]: 2겹 에너지 파장(38m까지 확산하며 암전 밀어내기) + 파도타기 환호 + 셰이크 250ms + 40입자 + 탄성 1→1.35→1.0
      swapLv = res.toLv;
      swapDented = false;
      crowdMood = 'cheer';
      hud.phase = 'result_ok';
      drive = res.toLv >= 13;
      boost = res.toLv >= 13;
      const waveCol = res.toLv >= 11 ? 0x67e8f9 : 0xffd48a;
      rimHex = waveCol;

      // 2겹 에너지 파장 (0..0.85s → 2.5m..36m)
      const waveK = clamp(resPhase / 0.85);
      waveRadius = 2.5 + easeOutCubic(waveK) * 33.5;
      blackout = tier >= 2 ? Math.max(0, 1 - easeOutQuad(clamp(resPhase / 0.72))) : 0;
      skyTheme = baseSkyTheme;
      dimAmt = Math.max(0, 0.55 * (1 - resPhase / 0.42));

      lift = maxLift * (1 - easeOutCubic(clamp(resPhase / 0.22)));

      if (resPhase < 0.25) {
        const amp = 0.24 * ((1 - resPhase / 0.25) ** 2);
        camShakeX = Math.sin(resPhase * 115) * amp;
        camShakeY = Math.cos(resPhase * 145) * amp * 0.7;
      }

      let s = 1;
      if (resPhase < 0.11) s = 1 + 0.35 * easeOutCubic(resPhase / 0.11);
      else if (resPhase < 0.27) s = 1.35 - 0.41 * easeInOut((resPhase - 0.11) / 0.16);
      else if (resPhase < 0.48) {
        const bk = (resPhase - 0.27) / 0.21;
        s = 0.94 + 0.06 * easeOutCubic(bk) + Math.sin(bk * Math.PI) * 0.04;
      }
      carSx = carSy = carSz = s;

      fx.floorDisc.material.color.setHex(waveCol);
      fx.floorDisc.material.opacity = Math.max(0, 0.42 * (1 - resPhase / 1.1));

      fx.waveRing.material.color.setHex(waveCol);
      fx.waveRing.scale.setScalar(waveRadius / 3.0);
      fx.waveRing.material.opacity = Math.max(0, 0.90 * (1 - waveK));

      fx.energyDome.visible = resPhase < 0.88;
      if (fx.energyDome.visible) {
        fx.domeUniforms.uCol.value.setHex(waveCol);
        fx.energyDome.scale.setScalar(waveRadius);
        fx.domeUniforms.uOp.value = Math.max(0, 0.72 * (1 - waveK));
      }

      // 13강 전용 2차 금빛 잔파장 (+0.25s)
      if (res.toLv === 13 && resPhase >= 0.25) {
        const wk2 = clamp((resPhase - 0.25) / 0.70);
        fx.waveRing2.visible = wk2 < 1;
        if (fx.waveRing2.visible) {
          fx.waveRing2.material.color.setHex(0xffd48a);
          fx.waveRing2.scale.setScalar((2.5 + easeOutCubic(wk2) * 32) / 3.0);
          fx.waveRing2.material.opacity = Math.max(0, 0.62 * (1 - wk2));
        }
      }

      const pk = clamp(resPhase / 1.05);
      fx.pMat.opacity = Math.max(0, 1 - pk);
      if (resPhase < 1.05) {
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const az = (i / MAX_PARTICLES) * Math.PI * 2 + (hash(i, 3) - 0.5) * 0.4;
          const spd = 4.2 + hash(i, 4) * 4.3;
          const vy = 3.0 + hash(i, 5) * 4.5;
          const px = Math.cos(az) * spd * resPhase;
          const pz = Math.sin(az) * spd * resPhase;
          const py = Math.max(0.08, 1.15 + vy * resPhase - 5.75 * resPhase * resPhase);
          const ps = (1.1 + hash(i, 6) * 0.5) * (1 - pk * 0.85);
          const colHex = i % 5 === 0 ? tierHex : OK_COLORS[i % OK_COLORS.length];
          fx.setParticle(i, px, py, pz, resPhase * 8 + i, resPhase * 6, i * 0.4, ps, ps * 0.75, ps, colHex);
        }
        fx.flushParticles();
      } else {
        fx.hideAllParticles();
      }

      hud.impact = {
        kind: 'ok',
        text: res.toLv === 13 ? '13강 달성!' : '+1 강화!',
        sub: res.recovered ? '복구 완료' : `${res.toLv}강`,
      };
    } else if (res.protected) {
      // [보호권 방어]: 부드러운 암전 해제(0.6s) + 하늘색 방패 + 20파편 튕김 + 수평 셰이크 180ms
      swapLv = fromLv;
      swapDented = Boolean(res.dented);
      crowdMood = 'watch';
      hud.phase = 'result_protect';
      hud.shieldState = 'block';
      rimHex = 0x38bdf8;
      blackout = tier >= 2 ? Math.max(0, 1 - easeInOut(clamp(resPhase / 0.60))) : 0;
      skyTheme = baseSkyTheme;
      dimAmt = Math.max(0, 0.55 * (1 - resPhase / 0.45));
      lift = maxLift * (1 - easeOutCubic(clamp(resPhase / 0.22)));

      if (resPhase < 0.18) {
        camShakeX = Math.sin(resPhase * 95) * 0.12 * (1 - resPhase / 0.18);
      }

      const sk = clamp(resPhase / 0.9);
      fx.shieldGroup.visible = resPhase < 0.95;
      fx.shieldGroup.position.y = 1.2 + lift;
      fx.shieldShellMat.color.setHex(resPhase < 0.06 ? 0x7dd3fc : 0x0ea5e9);
      fx.shieldShellMat.opacity = Math.max(0, 0.28 * (1 - sk));
      fx.shieldWireMat.opacity = Math.max(0, 0.72 * (1 - sk));

      fx.floorDisc.material.color.setHex(0x38bdf8);
      fx.floorDisc.material.opacity = Math.max(0, 0.42 * (1 - sk));
      fx.waveRing.material.color.setHex(0x7dd3fc);
      fx.waveRing.scale.setScalar(1 + easeOutCubic(sk) * 2.1);
      fx.waveRing.material.opacity = Math.max(0, 0.55 * (1 - sk));

      const pk = clamp(resPhase / 0.75);
      fx.pMat.opacity = Math.max(0, 1 - pk);
      fx.hideAllParticles();
      if (resPhase < 0.75) {
        for (let i = 0; i < 20; i++) {
          const az = (i / 20) * Math.PI * 2;
          const r = 2.1 + pk * 3.1;
          const py = 0.8 + (hash(i, 7) - 0.15) * 2.1 + Math.sin(pk * Math.PI) * 0.35;
          const ps = 0.95 * (1 - pk * 0.7);
          fx.setParticle(i, Math.cos(az) * r, py, Math.sin(az) * r, resPhase * 6, i, 0, ps, ps, ps, PROTECT_COLORS[i % PROTECT_COLORS.length]);
        }
        fx.flushParticles();
      }

      hud.impact = {
        kind: 'protect',
        text: '방어!',
        sub: `${fromLv}강 유지`,
      };
    } else {
      // [보호권 없는 실패]
      fx.shieldGroup.visible = false;
      const shockEnd = shockDur;
      const rollEnd = shockDur + rollDur;

      if (rollDur > 0 && resPhase < shockEnd) {
        const sk = clamp(resPhase / Math.max(0.01, shockEnd));
        hud.phase = 'fail_shock';
        crowdMood = 'shock';
        blackout = tier >= 2 ? 0.65 : 0;
        skyTheme = baseSkyTheme;
        dimAmt = 0.42;
        lift = maxLift * (1 - easeOutCubic(sk));
        camShakeX = Math.sin(resPhase * 95) * 0.12 * (1 - sk);
        fx.floorDisc.material.color.setHex(0xef4444);
        fx.floorDisc.material.opacity = 0.42 * (1 - sk * 0.3);
        fx.waveRing.material.color.setHex(0xf87171);
        fx.waveRing.scale.setScalar(1 + easeOutCubic(sk) * 1.4);
        fx.waveRing.material.opacity = 0.48 * (1 - sk);
        fx.hideAllParticles();
        hud.impact = { kind: 'fail', text: '실패', sub: '' };
        hud.roulette = {
          minLv: 1, maxLv: maxDropLv, curLvFloat: maxDropLv,
          dentThresholdLv: fromLv - DENT_DROP, landed: false, finalLv: null,
        };
      } else if (rollDur > 0 && resPhase < rollEnd) {
        const rk = clamp((resPhase - shockEnd) / rollDur);
        hud.phase = 'fail_roll';
        crowdMood = 'shock';
        blackout = tier >= 2 ? 0.65 : 0;
        skyTheme = baseSkyTheme;
        dimAmt = 0.36;
        const span = Math.max(0.5, maxDropLv - 1);
        const settle = easeOutCubic(rk);
        const osc = Math.sin(rk * Math.PI * 5.2) * (1 - settle) * (span * 0.42);
        const curFloat = clamp(res.toLv + (maxDropLv - res.toLv) * (1 - settle) + osc, 1, maxDropLv);
        shakeX = Math.sin(resPhase * 42) * 0.04 * (1 - rk);
        tiltZ = Math.sin(resPhase * 22) * 0.045 * (1 - rk);
        fx.floorDisc.material.color.setHex(0xef4444);
        fx.floorDisc.material.opacity = 0.34;
        fx.waveRing.material.opacity = 0;
        fx.hideAllParticles();
        hud.impact = null;
        hud.roulette = {
          minLv: 1, maxLv: maxDropLv, curLvFloat: curFloat,
          dentThresholdLv: fromLv - DENT_DROP, landed: false, finalLv: null,
        };
      } else {
        const landT = Math.max(0, t - dropLandAt);
        swapLv = res.toLv;
        swapDented = Boolean(res.dented);
        lift = rollDur === 0 ? maxLift * (1 - easeOutCubic(clamp(landT / 0.18))) : 0;
        dimAmt = Math.max(0, 0.24 * (1 - landT / 0.6));
        fx.waveRing.material.opacity = 0;

        if (rollDur > 0) {
          hud.roulette = {
            minLv: 1, maxLv: maxDropLv, curLvFloat: res.toLv,
            dentThresholdLv: fromLv - DENT_DROP, landed: true, finalLv: res.toLv,
          };
        }

        if (res.becameDented) {
          // 찌그러짐: 먹구름 하늘 + 강한 셰이크 400ms + 회색 금속 파편 30개 낙하 + 채도↓ 400ms
          hud.phase = 'result_dent';
          crowdMood = 'shock';
          skyTheme = 'gloom';
          blackout = landT < 0.75 ? 0.85 : Math.max(0, 0.85 * (1 - (landT - 0.75) / 0.35));
          rimHex = 0xef4444;
          tiltZ = 0.055;
          if (landT < 0.16) {
            const sq = landT / 0.16;
            carSy = 0.90 + 0.10 * easeOutCubic(sq);
            carSx = carSz = 1.05 - 0.05 * easeOutCubic(sq);
          }
          if (landT < 0.40) {
            const amp = 0.42 * ((1 - landT / 0.40) ** 1.6);
            camShakeX = Math.sin(landT * 105) * amp;
            camShakeY = Math.cos(landT * 135) * amp * 0.72;
          }
          desatAmt = landT < 0.40 ? 0.72 : Math.max(0, 0.72 * (1 - (landT - 0.40) / 0.25));

          fx.floorDisc.material.color.setHex(0x64748b);
          fx.floorDisc.material.opacity = Math.max(0, 0.40 * (1 - landT / 0.85));

          const dk = clamp(landT / 1.0);
          fx.pMat.opacity = Math.max(0, 1 - dk * 0.92);
          fx.hideAllParticles();
          if (landT < 1.0) {
            for (let i = 0; i < 30; i++) {
              const az = (i / 30) * Math.PI * 2 + (hash(i, 8) - 0.5) * 0.55;
              const spd = 1.8 + hash(i, 9) * 3.4;
              const x0 = Math.cos(az) * 0.95;
              const z0 = Math.sin(az) * 1.15;
              const y0 = 0.85 + hash(i, 10) * 1.15;
              const vy0 = 1.2 + hash(i, 11) * 2.6;
              let py = y0 + vy0 * landT - 7.25 * landT * landT;
              if (py < 0.08) {
                const over = 0.08 - py;
                py = 0.08 + Math.min(0.45, over * 0.38);
              }
              const ps = (0.85 + hash(i, 12) * 0.65) * (1 - dk * 0.72);
              fx.setParticle(
                i,
                x0 + Math.cos(az) * spd * landT,
                py,
                z0 + Math.sin(az) * spd * landT,
                landT * 9 + i, landT * 7 + i * 0.4, i,
                ps * 1.35, ps * 0.38, ps * 0.85,
                DEBRIS_COLORS[i % DEBRIS_COLORS.length],
              );
            }
            fx.flushParticles();
          }

          hud.impact = {
            kind: 'dent',
            text: '찌그러짐',
            sub: `${res.fromLv} → ${res.toLv}강`,
          };
        } else {
          // 약한 실패: 수평 셰이크 180ms + 채도↓ 400ms + 부드러운 암전 해제
          hud.phase = 'result_fail';
          crowdMood = 'watch';
          blackout = tier >= 2 ? Math.max(0, 0.65 * (1 - landT / 0.65)) : 0;
          skyTheme = baseSkyTheme;
          rimHex = 0x94a3b8;
          if (landT < 0.18) {
            camShakeX = Math.sin(landT * 95) * 0.12 * (1 - landT / 0.18);
          }
          desatAmt = landT < 0.40 ? 0.70 : Math.max(0, 0.70 * (1 - (landT - 0.40) / 0.25));

          fx.floorDisc.material.color.setHex(0x94a3b8);
          fx.floorDisc.material.opacity = Math.max(0, 0.28 * (1 - landT / 0.7));

          const pk = clamp(landT / 0.8);
          fx.pMat.opacity = Math.max(0, 0.68 * (1 - pk));
          fx.hideAllParticles();
          if (landT < 0.8) {
            for (let i = 0; i < 12; i++) {
              const az = (i / 12) * Math.PI * 2;
              const r = 1.1 + pk * 1.6;
              const py = 0.45 + pk * 1.55 + hash(i, 13) * 0.35;
              const ps = 0.9 + pk * 1.1;
              fx.setParticle(i, Math.cos(az) * r, py, Math.sin(az) * r, landT * 2, i, 0, ps, ps, ps, DEBRIS_COLORS[(i % 2) + 2]);
            }
            fx.flushParticles();
          }

          hud.impact = {
            kind: 'fail',
            text: `${res.toLv}강`,
            sub: `-${res.drop} 하락`,
          };
        }
      }
    }
  }

  const carTransform = {
    x: padCenter.x + shakeX,
    y: padCenter.y + lift + shakeY,
    z: padCenter.z,
    rx: tiltX,
    ry: rotY,
    rz: tiltZ,
    sx: carSx,
    sy: carSy,
    sz: carSz,
  };

  if (carObj) {
    carObj.root.position.set(carTransform.x, carTransform.y, carTransform.z);
    carObj.root.rotation.set(carTransform.rx, carTransform.ry, carTransform.rz);
    carObj.root.scale.set(carTransform.sx, carTransform.sy, carTransform.sz);
  }

  if (camera && baseCam) {
    const zoomK = !spectatorView && t < revealStart && tier >= 3
      ? easeInOut(clamp(t / Math.max(0.01, chargeDur))) * (tier === 4 ? 0.16 : 0.10)
      : 0;
    camera.position.set(
      baseCam.pos[0] * (1 - zoomK * 0.5) + camShakeX,
      baseCam.pos[1] * (1 - zoomK * 0.32) + camShakeY + (tier >= 4 && lift > 0.2 ? lift * 0.28 : 0),
      baseCam.pos[2] * (1 - zoomK * 0.72),
    );
    camera.lookAt(
      baseCam.target[0] + camShakeX * 0.35,
      baseCam.target[1] + lift * 0.3 + camShakeY * 0.35,
      baseCam.target[2],
    );
  }

  return {
    swapLv, swapDented, drive, boost, dimAmt, blackout, skyTheme, skyPulse, desatAmt, flashAmt, rimHex, waveRadius,
    carTransform, crowdMood, crowdCount, hud, done,
  };
}
