// 🚗 '강화하시고, 출발!' 최대 ~20초 5박자 강화 연출 엔진 (건너뛰기 없음 · 소리 없이도 읽히는 무음 연출 · PointLight 0개)
//  - 모든 그림은 경과 시간 t 하나로만 결정됨 → 느린 PC에서도 길이가 일정하고, 시안/점검에서 아무 순간이나 정확히 재현
import * as THREE from 'three';
import { tierOfLevel } from './levels.js';
import { DENT_DROP, ENHANCE_TABLE } from './rules.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutCubic = (x) => 1 - (1 - clamp(x)) ** 3;
const easeInOut = (x) => { const t = clamp(x); return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2; };
const hash = (i, s = 0) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

export function tierIndexOfChallenge(fromLv) {
  if (fromLv <= 3) return 1; // 1→2 .. 3→4 (기본·동)
  if (fromLv <= 6) return 2; // 4→5 .. 6→7 (은)
  if (fromLv <= 9) return 3; // 7→8 .. 9→10 (금)
  return 4;                  // 10→11 .. 12→13 (백금, 최대 ~20초)
}

export function getAnimPlan(fromLv, res) {
  const tier = tierIndexOfChallenge(fromLv);
  let chargeDur;
  if (tier === 1) chargeDur = 2.4 + (fromLv - 1) * 0.35;
  else if (tier === 2) chargeDur = 5.4 + (fromLv - 4) * 0.75;
  else if (tier === 3) chargeDur = 9.8 + (fromLv - 7) * 1.15;
  else chargeDur = 14.0 + (fromLv - 10) * 1.2; // 10→11: 14.0 · 11→12: 15.2 · 12→13: 16.4

  let revealDur = 0;
  let shockDur = 0;
  let rollDur = 0;
  let holdDur = 0;
  if (res.ok) {
    revealDur = 1.6 + tier * 0.25;
  } else if (res.protected) {
    revealDur = 2.0;
  } else {
    shockDur = 0.70;
    rollDur = tier === 1 ? 1.0 : tier === 2 ? 1.5 : tier === 3 ? 2.0 : 2.4;
    holdDur = 1.3;
    revealDur = shockDur + rollDur + holdDur;
  }

  const row = ENHANCE_TABLE[fromLv];
  return {
    tier,
    fromLv,
    toLv: res.toLv,
    targetLv: fromLv + 1,
    res,
    chargeDur,
    shockDur,
    rollDur,
    holdDur,
    dropLandAt: chargeDur + shockDur + rollDur,
    totalDur: chargeDur + revealDur,
    maxDropLv: Math.max(1, row?.failDrops.length || fromLv - 1),
    useShield: Boolean(res.usedProtection),
  };
}

function makeGlowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.42, 'rgba(255,255,255,0.4)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function drawChallengeBanner(canvas, text, color) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(15, 23, 42, 0.88)';
  g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 26); g.fill();
  g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  g.font = 'bold 40px Pretendard, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f8fafc';
  g.fillText(text, w / 2, h / 2 + 2);
}

function makeBeamTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.28, 'rgba(255,255,255,0.48)');
  gr.addColorStop(0.68, 'rgba(255,255,255,0.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TIER_GLOW_HEX = { 1: 0xd99252, 2: 0xdbeafe, 3: 0xf5c542, 4: 0x67e8f9 };

export function createForgeFx(scene, padCenter) {
  const ownGeos = [];
  const ownMats = [];
  const ownTexs = [];
  const geo = (g) => { ownGeos.push(g); return g; };
  const mat = (m) => { ownMats.push(m); return m; };
  const glowTex = makeGlowTex(); ownTexs.push(glowTex);
  const beamTex = makeBeamTex(); ownTexs.push(beamTex);

  const root = new THREE.Group();
  root.position.set(padCenter.x, padCenter.y, padCenter.z);
  scene.add(root);

  // 1) 바닥 빛 원판 + 충격파 링
  const floorDisc = new THREE.Mesh(
    geo(new THREE.PlaneGeometry(8.2, 8.2)),
    mat(new THREE.MeshBasicMaterial({ map: glowTex, color: 0x67e8f9, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = 0.03;
  root.add(floorDisc);

  const waveRing = new THREE.Mesh(
    geo(new THREE.RingGeometry(2.4, 3.25, 42)),
    mat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  waveRing.rotation.x = -Math.PI / 2;
  waveRing.position.y = 0.05;
  root.add(waveRing);

  // 2) 하늘 빛기둥 (부드러운 위쪽 페이드 + 가산 합성, PointLight 없음)
  const beamMat = mat(new THREE.MeshBasicMaterial({
    map: beamTex, color: 0x67e8f9, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const beam = new THREE.Mesh(geo(new THREE.CylinderGeometry(2.9, 3.3, 14, 24, 1, true)), beamMat);
  beam.position.y = 7;
  root.add(beam);

  // 3) 3겹 회전 에너지 링 (2~4단계에 따라 1/2/3겹)
  const rings = [];
  const ringConfigs = [
    { r: 3.15, tube: 0.065, col: 0x38e8ff, tiltX: Math.PI / 2 },
    { r: 3.65, tube: 0.06, col: 0xf5c542, tiltX: Math.PI / 2 + 0.42 },
    { r: 4.10, tube: 0.055, col: 0xf0abfc, tiltX: Math.PI / 2 - 0.52 },
  ];
  for (const rc of ringConfigs) {
    const rm = mat(new THREE.MeshBasicMaterial({ color: rc.col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    const mesh = new THREE.Mesh(geo(new THREE.TorusGeometry(rc.r, rc.tube, 8, 48)), rm);
    mesh.position.y = 1.25;
    mesh.rotation.x = rc.tiltX;
    mesh.visible = false;
    root.add(mesh);
    rings.push({ mesh, mat: rm, baseTiltX: rc.tiltX, col: rc.col });
  }

  // 4) 보호권 반투명 돔 방패
  const shieldGroup = new THREE.Group();
  shieldGroup.position.y = 1.25;
  const shieldShellMat = mat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const shieldWireMat = mat(new THREE.MeshBasicMaterial({ color: 0xcffafe, wireframe: true, transparent: true, opacity: 0, depthWrite: false }));
  shieldGroup.add(new THREE.Mesh(geo(new THREE.IcosahedronGeometry(3.15, 1)), shieldShellMat));
  shieldGroup.add(new THREE.Mesh(geo(new THREE.IcosahedronGeometry(3.18, 1)), shieldWireMat));
  shieldGroup.visible = false;
  root.add(shieldGroup);

  // 5) 36개 입자 (스파크 소용돌이 / 성공 꽃가루 / 실패 연기)
  const sparkGeo = geo(new THREE.OctahedronGeometry(0.16, 0));
  const confettiGeo = geo(new THREE.BoxGeometry(0.22, 0.06, 0.14));
  const puffGeo = geo(new THREE.IcosahedronGeometry(0.32, 0));
  const particles = [];
  const confColors = [0xf5c542, 0x38e8ff, 0xf472b6, 0x4ade80, 0xffffff];
  for (let i = 0; i < 36; i++) {
    const pm = mat(new THREE.MeshBasicMaterial({ color: confColors[i % confColors.length], transparent: true, opacity: 0 }));
    const m = new THREE.Mesh(sparkGeo, pm);
    m.visible = false;
    root.add(m);
    particles.push({ m, mat: pm, idx: i });
  }

  // 6) 머리 위 도전 알림 간판 (7→8강 이상)
  const bCanvas = document.createElement('canvas'); bCanvas.width = 520; bCanvas.height = 112;
  const bTex = tex(new THREE.CanvasTexture(bCanvas));
  bTex.colorSpace = THREE.SRGBColorSpace;
  function tex(t) { ownTexs.push(t); return t; }
  const banner = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: bTex, transparent: true, depthTest: false })));
  banner.scale.set(5.6, 1.2, 1);
  banner.position.y = 4.65;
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

  function reset() {
    floorDisc.material.opacity = 0;
    waveRing.material.opacity = 0;
    waveRing.scale.setScalar(1);
    beamMat.opacity = 0;
    beam.visible = false;
    for (const r of rings) { r.mesh.visible = false; r.mat.opacity = 0; }
    shieldGroup.visible = false;
    shieldShellMat.opacity = 0;
    shieldWireMat.opacity = 0;
    for (const p of particles) p.m.visible = false;
    banner.visible = false;
    bannerText = '';
  }

  return {
    root, floorDisc, waveRing, beam, beamMat, rings, shieldGroup, shieldShellMat, shieldWireMat,
    particles, sparkGeo, confettiGeo, puffGeo, banner, setBanner, reset,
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
  const { tier, fromLv, targetLv, res, chargeDur, shockDur, rollDur, dropLandAt, totalDur, maxDropLv, useShield } = plan;
  const tierHex = TIER_GLOW_HEX[tier];
  const tierCss = tierOfLevel(targetLv).color;
  const done = t >= totalDur;

  let swapLv = fromLv;
  let swapDented = Boolean(res.recovered ? true : res.protected ? res.dented : (res.dented && !res.becameDented));
  // 시작할 때(t < reveal)는 원래 단계 그대로 유지
  const resPhase = t - chargeDur;

  let lift = 0;
  let tiltX = 0;
  let tiltZ = 0;
  let shakeX = 0;
  let shakeY = 0;
  let rotY = Math.PI - 0.34;
  let drive = false;
  let boost = false;
  let dimAmt = 0;
  let crowdMood = 'watch';
  let crowdCount = tier >= 4 ? 12 : tier >= 3 ? 9 : tier >= 2 ? 6 : 4;

  // HUD 페이로드
  const hud = {
    active: !done,
    tier,
    fromLv,
    targetLv,
    phase: 'charge',
    label: '',
    sub: '',
    gauge: 0, // 0..100
    beatPulse: 0,
    shieldOn: useShield,
    shieldState: 'ready', // 'ready' | 'block' | 'none'
    roulette: null,       // { minLv: 1, maxLv: maxDropLv, curLvFloat, dentThresholdLv, landed, finalLv }
    resultBanner: null,   // { kind: 'ok'|'protect'|'fail'|'dent', title, sub }
  };

  if (t < chargeDur) {
    const p = clamp(t / chargeDur);
    // 머리 위 도전 예고 간판 (3~4단계)
    if (tier >= 3) {
      fx.setBanner(`🔥 ${fromLv}→${targetLv}강 도전 중!`, tier === 4 ? '#67e8f9' : '#f5c542');
      fx.banner.position.y = (tier === 4 ? 4.9 : 4.35) + Math.sin(t * 4) * 0.08;
    } else {
      fx.setBanner(null);
    }

    // 빛 원판 + 빛기둥 (은은하게 감싸 차체가 흐려지지 않게)
    fx.floorDisc.material.color.setHex(tierHex);
    fx.floorDisc.material.opacity = 0.16 + p * 0.28;
    fx.beam.visible = tier >= 2;
    fx.beamMat.color.setHex(tierHex);
    fx.beamMat.opacity = tier >= 2 ? clamp((p - 0.14) * 1.4) * (tier === 4 ? 0.16 : tier === 3 ? 0.12 : 0.08) : 0;

    // 3겹 링
    const activeRings = tier >= 4 ? 3 : tier === 3 ? 2 : tier === 2 ? 1 : 0;
    for (let i = 0; i < fx.rings.length; i++) {
      const r = fx.rings[i];
      r.mesh.visible = i < activeRings && p > 0.14 + i * 0.08;
      if (r.mesh.visible) {
        const rp = clamp((p - (0.14 + i * 0.08)) / 0.3);
        const implode = p > 0.80 ? 1 - easeInOut((p - 0.80) / 0.18) * 0.48 : 1;
        r.mat.opacity = rp * (tier === 4 ? 0.82 : 0.65);
        r.mesh.scale.setScalar((0.75 + rp * 0.35) * implode);
        r.mesh.rotation.x = r.baseTiltX + Math.sin(t * (1.2 + i * 0.4)) * 0.16;
        r.mesh.rotation.z = t * (i % 2 === 0 ? 1.5 : -1.9) * (1 + p * 2.2);
        r.mesh.position.y = 1.0 + i * 0.28 + (tier >= 3 ? p * 0.55 : 0);
      }
    }

    // 보호권 돔 방패
    fx.shieldGroup.visible = useShield && p > 0.16;
    if (fx.shieldGroup.visible) {
      const sp = clamp((p - 0.16) / 0.22);
      fx.shieldShellMat.color.setHex(0x38bdf8);
      fx.shieldShellMat.opacity = sp * (0.11 + 0.04 * Math.sin(t * 6));
      fx.shieldWireMat.opacity = sp * 0.34;
      fx.shieldGroup.rotation.y = t * 0.5;
      fx.shieldGroup.position.y = 1.25 + lift;
    }

    // 박자별 움직임 & 문구 (소리 없이도 한눈에 읽힘)
    if (p < 0.22) {
      const k = p / 0.22;
      drive = true;
      hud.phase = 'beat1';
      hud.label = '엔진 시동 & 예열 중…';
      hud.sub = tier >= 4 ? '전설의 문이 열릴 준비를 합니다' : '출력 게이지가 올라갑니다';
      hud.gauge = easeOutCubic(k) * 34;
      rotY += Math.sin(t * 1.4) * 0.08 * k;
      dimAmt = tier === 4 ? k * 0.28 : tier === 3 ? k * 0.16 : 0;
    } else if (p < 0.54) {
      const k = (p - 0.22) / 0.32;
      drive = true;
      boost = fromLv >= 9;
      hud.phase = 'beat2';
      hud.label = useShield ? '🛡️ 보호권 방패 전개 & 에너지 충전!' : '에너지 충전 중…';
      hud.sub = tier >= 4 ? '광장 친구들이 모여 숨을 죽이고 있어요' : '바퀴가 고속으로 회전합니다';
      hud.gauge = 34 + easeInOut(k) * 36;
      lift = tier === 4 ? easeInOut(k) * 0.92 : tier === 3 ? easeInOut(k) * 0.52 : Math.sin(k * Math.PI) * 0.12;
      rotY += k * Math.PI * (tier >= 4 ? 1.4 : tier === 3 ? 0.9 : 0.4);
      dimAmt = tier === 4 ? 0.28 + k * 0.18 : tier === 3 ? 0.16 + k * 0.12 : 0;
    } else if (p < 0.78) {
      const k = (p - 0.54) / 0.24;
      drive = true;
      boost = fromLv >= 9;
      crowdMood = 'tense';
      hud.phase = 'beat3';
      const wob = Math.sin(k * Math.PI * 5) * (1 - k * 0.25);
      hud.gauge = clamp(70 + k * 22 + wob * 9, 45, 97);
      if (tier === 4 && k > 0.72) {
        hud.label = '✨ 1차 관문 돌파! 최종 판정 직전!';
        hud.sub = '여기서 한 번만 더 버티면 성공입니다!';
      } else {
        hud.label = '출력 밀고 당기기… 버텨라!';
        hud.sub = '성공선 바로 앞에서 계기판이 떨립니다';
      }
      lift = tier === 4 ? 0.92 + Math.sin(t * 7) * 0.08 : tier === 3 ? 0.52 + Math.sin(t * 6) * 0.06 : 0.06;
      rotY += Math.PI * (tier >= 4 ? 1.4 : tier === 3 ? 0.9 : 0.4) + k * Math.PI * (tier >= 3 ? 0.8 : 0.3);
      shakeX = Math.sin(t * 36) * (0.02 + tier * 0.01);
      dimAmt = tier === 4 ? 0.46 : tier === 3 ? 0.28 : 0.06;
    } else {
      // Beat 4: 심장 박동 슬로우모션 & 정적 (마지막 0.45초 완전 정지)
      const k = (p - 0.78) / 0.22;
      const timeLeft = chargeDur - t;
      crowdMood = 'tense';
      drive = timeLeft > 0.45;
      boost = fromLv >= 9 && timeLeft > 0.45;
      hud.phase = 'beat4';
      const pulsePhase = Math.sin(k * Math.PI * 3);
      hud.beatPulse = timeLeft > 0.45 ? Math.max(0, pulsePhase) : 0.95;
      hud.gauge = timeLeft > 0.45 ? 92 + pulsePhase * 5 : 97;
      hud.label = timeLeft > 0.45 ? '💓 두근… 두근… 두근!' : '···';
      hud.sub = timeLeft > 0.45 ? '모든 빛이 차체로 모여듭니다' : '운명의 순간';
      lift = tier === 4 ? 0.95 * (1 - clamp((0.45 - timeLeft) / 0.45) * 0.08) : tier === 3 ? 0.55 : 0.05;
      rotY = Math.PI - 0.34 + Math.PI * 2; // 정면 3/4 멋지게 정렬
      shakeX = timeLeft > 0.45 ? Math.sin(t * 48) * 0.028 * (1 - k * 0.5) : 0;
      dimAmt = tier === 4 ? 0.56 : tier === 3 ? 0.36 : 0.14;
    }

    // 스파크 나선 상승 → 마지막 구간 차체로 수축
    const implode = p > 0.78 ? 1 - easeInOut((p - 0.78) / 0.20) * 0.76 : 1;
    for (const pt of fx.particles) {
      const show = tier >= 2 || pt.idx < 14;
      pt.m.visible = show && p > 0.08;
      if (!pt.m.visible) continue;
      pt.m.geometry = fx.sparkGeo;
      pt.mat.color.setHex(pt.idx % 3 === 0 ? 0xffffff : pt.idx % 2 === 0 ? tierHex : 0xf5c542);
      pt.mat.opacity = 0.85 * Math.min(1, p * 4);
      const a = pt.idx * 0.55 + t * (2.6 + (pt.idx % 4) * 0.35);
      const r = (2.1 + hash(pt.idx, 1) * 1.45) * implode;
      const py = ((t * 1.7 + hash(pt.idx, 2) * 3.8) % 3.6) + 0.15;
      pt.m.position.set(Math.cos(a) * r, py, Math.sin(a) * r);
      pt.m.scale.setScalar(0.55 + p * 0.65);
      pt.m.rotation.set(t * 3, t * 2, 0);
    }
    fx.waveRing.material.opacity = 0;
  } else {
    // Beat 5: 결과 공개!
    fx.beam.visible = true;
    fx.shieldGroup.visible = false;
    for (const r of fx.rings) r.mesh.visible = false;

    if (res.ok) {
      // 🎉 성공!
      swapLv = res.toLv;
      swapDented = false;
      const k = clamp(resPhase / Math.max(0.8, totalDur - chargeDur));
      const pop = resPhase < 0.45 ? Math.sin((resPhase / 0.45) * Math.PI) * 0.65 : 0;
      lift = pop;
      boost = res.toLv >= 13;
      drive = res.toLv >= 13;
      crowdMood = 'cheer';
      hud.phase = 'result_ok';
      hud.gauge = 100;
      hud.label = `🎉 ${res.toLv}강 강화 성공!`;
      hud.sub = res.recovered ? '찌그러졌던 차도 말끔히 고쳐졌어요!' : `${tierOfLevel(res.toLv).name} 등급으로 한 단계 도약!`;
      hud.resultBanner = {
        kind: 'ok',
        title: `🎉 ${res.fromLv} → ${res.toLv}강 성공!`,
        sub: res.recovered ? '✨ 찌그러짐 완전 복구!' : (res.toLv === 13 ? '👑 최고 등급! 부스터 변신 & 전용 등장!' : `${tierOfLevel(res.toLv).name} 등급 달성`),
      };
      fx.setBanner(null);
      fx.floorDisc.material.color.setHex(0xf5c542);
      fx.floorDisc.material.opacity = 0.45 * (1 - k * 0.5);
      fx.beamMat.color.setHex(res.toLv >= 11 ? 0x67e8f9 : 0xf5c542);
      fx.beamMat.opacity = Math.max(0, 0.20 * (1 - k));
      fx.waveRing.material.color.setHex(0xfef08a);
      fx.waveRing.scale.setScalar(1 + easeOutCubic(k) * 3.1);
      fx.waveRing.material.opacity = Math.max(0, 0.9 * (1 - k));
      for (const pt of fx.particles) {
        pt.m.visible = resPhase < 2.3;
        pt.m.geometry = fx.confettiGeo;
        pt.mat.opacity = Math.max(0, 1 - resPhase / 2.3);
        const a = (pt.idx / 36) * Math.PI * 2 + hash(pt.idx, 3) * 0.4;
        const v = 3.2 + hash(pt.idx, 4) * 3.8;
        const vy = 4.5 + hash(pt.idx, 5) * 4.2;
        pt.m.position.set(
          Math.cos(a) * v * resPhase,
          Math.max(0.1, 1.3 + vy * resPhase - 4.4 * resPhase * resPhase),
          Math.sin(a) * v * resPhase,
        );
        pt.m.rotation.set(resPhase * 6 + pt.idx, resPhase * 4, pt.idx);
        pt.m.scale.setScalar(1.1);
      }
      dimAmt = Math.max(0, 0.25 * (1 - k * 2));
    } else if (res.protected) {
      // 🛡️ 보호권이 막아 냄!
      swapLv = fromLv;
      swapDented = Boolean(res.dented);
      const k = clamp(resPhase / Math.max(0.8, totalDur - chargeDur));
      fx.shieldGroup.visible = resPhase < 1.25;
      fx.shieldShellMat.color.setHex(resPhase < 0.35 ? 0xf87171 : 0x38bdf8);
      fx.shieldShellMat.opacity = Math.max(0, 0.34 * (1 - resPhase / 1.25));
      fx.shieldWireMat.opacity = Math.max(0, 0.65 * (1 - resPhase / 1.25));
      fx.beamMat.opacity = 0;
      fx.floorDisc.material.color.setHex(0x38bdf8);
      fx.floorDisc.material.opacity = 0.45 * (1 - k);
      fx.waveRing.material.color.setHex(0x7dd3fc);
      fx.waveRing.scale.setScalar(1 + easeOutCubic(k) * 1.9);
      fx.waveRing.material.opacity = Math.max(0, 0.72 * (1 - k));
      fx.setBanner(null);
      shakeX = resPhase < 0.28 ? Math.sin(resPhase * 55) * 0.08 : 0;
      hud.phase = 'result_protect';
      hud.gauge = 38;
      hud.shieldState = 'block';
      hud.label = '🛡️ 실패했지만 보호권이 막았어요!';
      hud.sub = `${fromLv}강 그대로 안전하게 지켜냈습니다`;
      hud.resultBanner = { kind: 'protect', title: '🛡️ 방어 성공!', sub: `${fromLv}강 그대로 유지 (보호권 1장 사용)` };
      for (const pt of fx.particles) {
        pt.m.visible = resPhase < 1.1;
        pt.m.geometry = fx.sparkGeo;
        pt.mat.color.setHex(pt.idx % 2 ? 0x7dd3fc : 0xffffff);
        pt.mat.opacity = Math.max(0, 1 - resPhase / 1.1);
        const a = (pt.idx / 36) * Math.PI * 2;
        pt.m.position.set(Math.cos(a) * (2.6 + resPhase * 2.2), 1.3 + Math.sin(pt.idx) * 1.2, Math.sin(a) * (2.6 + resPhase * 2.2));
      }
      crowdMood = 'watch';
    } else {
      // 💥 두 번 떨림 실패 연출! (충격 → 하락 룰렛 굴림 → 최종 착지)
      fx.beamMat.opacity = 0;
      const shockEnd = shockDur;
      const rollEnd = shockDur + rollDur;
      if (resPhase < shockEnd) {
        // 1차 떨림: 실패 충격 (떨어질 단계 아직 공개 안 함!)
        const sk = resPhase / shockDur;
        crowdMood = 'shock';
        shakeX = Math.sin(resPhase * 62) * 0.14 * (1 - sk * 0.4);
        tiltZ = Math.sin(resPhase * 24) * 0.08 * (1 - sk * 0.5);
        fx.floorDisc.material.color.setHex(0xef4444);
        fx.floorDisc.material.opacity = 0.6 * (1 - sk * 0.4);
        fx.waveRing.material.color.setHex(0xf87171);
        fx.waveRing.scale.setScalar(1 + easeOutCubic(sk) * 1.8);
        fx.waveRing.material.opacity = 0.75 * (1 - sk);
        fx.setBanner('💥 강화 실패!', '#ef4444');
        hud.phase = 'fail_shock';
        hud.gauge = 18;
        hud.label = '💥 실패! 어디까지 떨어질지 판정 중…';
        hud.sub = '심장 조이는 두 번째 떨림이 시작됩니다';
        hud.roulette = {
          minLv: 1, maxLv: maxDropLv, curLvFloat: maxDropLv,
          dentThresholdLv: fromLv - DENT_DROP, landed: false, finalLv: null,
        };
      } else if (resPhase < rollEnd) {
        // 2차 떨림: 떨어질 단계 룰렛 굴림 (높은 단계 → 아래로 휘청이며 res.toLv에 정지!)
        const rk = clamp((resPhase - shockEnd) / rollDur);
        crowdMood = 'shock';
        const span = Math.max(0.5, maxDropLv - 1);
        const settle = easeOutCubic(rk);
        const osc = Math.sin(rk * Math.PI * 6.5) * (1 - settle) * (span * 0.45);
        const curFloat = clamp(res.toLv + (maxDropLv - res.toLv) * (1 - settle) + osc, 1, maxDropLv);
        tiltZ = Math.sin(resPhase * 20) * 0.055 * (1 - rk);
        shakeX = Math.sin(resPhase * 42) * 0.045 * (1 - rk);
        fx.floorDisc.material.color.setHex(0xef4444);
        fx.floorDisc.material.opacity = 0.42;
        fx.setBanner(`📉 ${Math.round(curFloat)}강?!`, '#f87171');
        hud.phase = 'fail_roll';
        hud.gauge = clamp((curFloat / Math.max(1, fromLv)) * 80, 8, 80);
        hud.label = '떨어질 단계 결정 중…';
        hud.sub = `빨간 구간(${Math.max(1, fromLv - DENT_DROP)}강 이하)이면 차가 찌그러져요!`;
        hud.roulette = {
          minLv: 1, maxLv: maxDropLv, curLvFloat: curFloat,
          dentThresholdLv: fromLv - DENT_DROP, landed: false, finalLv: null,
        };
      } else {
        // 최종 착지!
        swapLv = res.toLv;
        swapDented = Boolean(res.dented);
        const lk = clamp((resPhase - rollEnd) / Math.max(0.5, totalDur - dropLandAt));
        crowdMood = res.becameDented ? 'shock' : 'watch';
        tiltZ = res.becameDented ? 0.055 : 0;
        fx.floorDisc.material.color.setHex(res.becameDented ? 0xef4444 : 0x94a3b8);
        fx.floorDisc.material.opacity = 0.42 * (1 - lk * 0.6);
        fx.setBanner(null);
        hud.phase = 'result_fail';
        hud.gauge = 10;
        hud.label = res.becameDented ? `💥 ${res.drop}단계 하락! 차가 찌그러졌어요…` : `아쉽지만 ${res.toLv}강으로 내려갔어요`;
        hud.sub = res.becameDented ? '다음 강화에 성공하면 말끔하게 고쳐집니다' : '보호권 카운트가 +1 올랐어요';
        hud.roulette = {
          minLv: 1, maxLv: maxDropLv, curLvFloat: res.toLv,
          dentThresholdLv: fromLv - DENT_DROP, landed: true, finalLv: res.toLv,
        };
        hud.resultBanner = {
          kind: res.becameDented ? 'dent' : 'fail',
          title: res.becameDented ? `💥 ${res.fromLv} → ${res.toLv}강 (찌그러짐)` : `📉 ${res.fromLv} → ${res.toLv}강 하락`,
          sub: res.becameDented ? '다음 강화 성공 시 자동 복구' : `보호권 없이 ${res.drop}단계 내려감`,
        };
      }

      // 연기 뭉게뭉게
      for (const pt of fx.particles) {
        pt.m.visible = pt.idx < 16 && resPhase < 3.6;
        if (!pt.m.visible) continue;
        pt.m.geometry = fx.puffGeo;
        pt.mat.color.setHex(pt.idx % 3 === 0 ? 0x64748b : pt.idx % 3 === 1 ? 0x94a3b8 : 0xef4444);
        const pk = clamp(resPhase / 3.4);
        pt.mat.opacity = Math.max(0, 0.55 * (1 - pk));
        const a = (pt.idx / 16) * Math.PI * 2;
        pt.m.position.set(Math.cos(a) * (1.2 + pk * 2.8), 0.35 + pk * 2.2 + hash(pt.idx) * 0.6, Math.sin(a) * (1.2 + pk * 2.8));
        pt.m.scale.setScalar(0.6 + pk * 1.4);
      }
      dimAmt = 0.14 * (1 - clamp(resPhase / 1.5));
    }
  }

  // 차 위치·자세 적용
  if (carObj) {
    carObj.root.position.set(padCenter.x + shakeX, padCenter.y + lift + shakeY, padCenter.z);
    carObj.root.rotation.set(tiltX, rotY, tiltZ);
  }

  // 카메라 구도 (구경꾼 시점일 땐 살짝 멀리서 뒤 3대 전시대까지 함께 보임)
  if (camera && baseCam) {
    const zoomK = !spectatorView && t < chargeDur && tier >= 3
      ? easeInOut(clamp(t / chargeDur)) * (tier === 4 ? 0.22 : 0.14)
      : 0;
    camera.position.set(
      baseCam.pos[0] * (1 - zoomK * 0.5) + shakeX * 1.8,
      baseCam.pos[1] * (1 - zoomK * 0.35) + (tier >= 4 && lift > 0.2 ? lift * 0.35 : 0),
      baseCam.pos[2] * (1 - zoomK * 0.72),
    );
    camera.lookAt(baseCam.target[0], baseCam.target[1] + lift * 0.35, baseCam.target[2]);
  }

  return {
    swapLv, swapDented, drive, boost, dimAmt, crowdMood, crowdCount, hud, done,
  };
}
