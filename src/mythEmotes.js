// 🔴 전설·신화급 감정표현 (docs/dev/emotes-myth.md — 4.5초 통일)
// 1. 🎤 월드 투어 (world_tour) — 4m LED 무대 + 4면 전광판 + 빛기둥 6개 + 불꽃/색종이 + 조연 응원봉
// 2. 💥 히어로 랜딩 (hero_landing) — 유성 수직 낙하 + 주먹 착지 + 방사형 크랙 + 먼지 구름 + 돌 파편 + 고개 들기 안광
// 3. 🎩 신사의 매너 (kingsman) — 문 잠그기 + 단추 채우기 + 장우산 빙글 정조준 + 마지막 1.2초 펍 조명 전환
// 4. 🔦 어둠 속의 검 (lightsaber) — 칠흑 암전 + 호흡 → 1.2초 광선검 기동 + 얼굴 반쪽 림 라이트 & 눈빛
import * as THREE from 'three';
import { canvasTex } from './util.js';
import { playMythEmoteSfx } from './audio.js';

export const MYTH_COOLDOWN = 200;
export const MYTH_RADIUS = 4.0;
export const MYTH_DUR = 4.5;

export const MYTH_LIST = [
  { id: 'world_tour', name: '월드 투어', emo: '🎤', ready: true },
  { id: 'hero_landing', name: '히어로 랜딩', emo: '💥', ready: true },
  { id: 'kingsman', name: '신사의 매너', emo: '🎩', ready: true },
  { id: 'lightsaber', name: '어둠 속의 검', emo: '🔦', ready: true },
];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => { x = clamp01(x); return 1 - (1 - x) ** 3; };
const easeIn = (x) => { x = clamp01(x); return x * x * x; };
const lin = (x, a, b) => clamp01((x - a) / (b - a));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (t, at, up, down, amp = 1) => (t < at - up ? 0 : t < at ? amp * (1 - (at - t) / up) : amp * (1 - lin(t, at, at + down)));

// ── 공용 텍스처 캐시
const texCache = new Map();
const cachedTex = (key, make) => {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
};

function getSoftDotTex() {
  return cachedTex('soft_dot', () => canvasTex(64, 64, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.65)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }));
}

function getGlintTex(color = '#ffd866') {
  return cachedTex(`glint_${color}`, () => canvasTex(128, 128, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m * 0.45);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.35, color);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(m, m, m * 0.94, 3.2, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(m, m, 3.2, m * 0.72, 0, 0, Math.PI * 2); g.fill();
  }));
}

// ═══════════════════════════════════════════════════════════════════════
// 1. 🎤 월드 투어 (4.5초)
// ═══════════════════════════════════════════════════════════════════════
function getLedFloorTex() {
  return cachedTex('wt_led_floor', () => canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 0, m, m, m);
    bg.addColorStop(0, 'rgba(255,40,120,0.92)');
    bg.addColorStop(0.42, 'rgba(92,16,96,0.92)');
    bg.addColorStop(0.82, 'rgba(18,12,42,0.88)');
    bg.addColorStop(1, 'rgba(12,8,28,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    // LED 타일 격자
    g.strokeStyle = 'rgba(255,140,210,0.38)'; g.lineWidth = 2;
    const step = 32;
    for (let i = step; i < w; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, w); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke();
    }
    // 황금·네온 링
    g.strokeStyle = 'rgba(255,215,90,0.9)'; g.lineWidth = 6;
    g.beginPath(); g.arc(m, m, m * 0.88, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(90,235,255,0.75)'; g.lineWidth = 3;
    g.beginPath(); g.arc(m, m, m * 0.52, 0, Math.PI * 2); g.stroke();
  }));
}

function makeJumbotronTex(nick = '스매시왕') {
  return canvasTex(512, 256, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1a0628'); bg.addColorStop(0.5, '#6a083a'); bg.addColorStop(1, '#120826');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    // 이퀄라이저 막대
    for (let i = 0; i < 24; i++) {
      const bh = 28 + Math.abs(Math.sin(i * 0.65)) * 88;
      g.fillStyle = i % 2 ? 'rgba(255,70,150,0.45)' : 'rgba(255,210,80,0.42)';
      g.fillRect(18 + i * 20, h - bh - 12, 13, bh);
    }
    g.strokeStyle = '#ffcf54'; g.lineWidth = 8;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffd55a';
    g.font = 'bold 28px Jua, sans-serif';
    g.fillText('★ LIVE WORLD TOUR ★', w / 2, 64);
    g.fillStyle = '#ffffff';
    let px = 62; g.font = `bold ${px}px Jua, sans-serif`;
    const label = String(nick || '스매시왕').slice(0, 10);
    const tw = g.measureText(label).width;
    if (tw > 430) { px = Math.floor((px * 430) / tw); g.font = `bold ${px}px Jua, sans-serif`; }
    g.shadowColor = '#ff2a85'; g.shadowBlur = 20;
    g.fillText(label, w / 2, 148);
  });
}

function createWorldTour({ char, scene, mode = 'plaza', nick = '스매시왕', extras = [], radius = MYTH_RADIUS, sound = true }) {
  const isWin = mode === 'victory';
  const R = isWin ? Math.min(radius, 3.2) : radius;
  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownGeos = [], ownMats = [], ownTexs = [];
  const track = (g, m) => { if (g) ownGeos.push(g); if (m) ownMats.push(m); };

  // 1) LED 무대 바닥
  const floorGeo = new THREE.CircleGeometry(R, 48);
  const floorMat = new THREE.MeshBasicMaterial({ map: getLedFloorTex(), transparent: true, opacity: 0, depthWrite: false });
  track(floorGeo, floorMat);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02;
  root.add(floor);

  // 바닥 충격파 링 (피날레 착지)
  const ringGeo = new THREE.RingGeometry(0.6, 1.0, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd452', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(ringGeo, ringMat);
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.035;
  root.add(ring);

  // 2) 머리 위 4면 전광판 (높이 3.3m, 5m 제한 준수)
  const jbTex = makeJumbotronTex(nick);
  ownTexs.push(jbTex);
  const jbGeo = new THREE.BoxGeometry(2.35, 1.25, 2.35);
  const jbScreenMat = new THREE.MeshBasicMaterial({ map: jbTex, color: '#222222' });
  const jbCapMat = new THREE.MeshLambertMaterial({ color: '#181822' });
  track(jbGeo, jbScreenMat); ownMats.push(jbCapMat);
  const jb = new THREE.Mesh(jbGeo, [jbScreenMat, jbScreenMat, jbCapMat, jbCapMat, jbScreenMat, jbScreenMat]);
  jb.position.set(0, 5.4, 0);
  root.add(jb);

  // 3) 빛기둥 6개 (부채꼴 전개 → 피날레 중앙 집중)
  const beamGeo = new THREE.ConeGeometry(0.65, 4.6, 16, 1, true);
  beamGeo.translate(0, 2.3, 0);
  ownGeos.push(beamGeo);
  const beamColors = ['#ff2e88', '#ffd447', '#38d2ff', '#ff2e88', '#ffd447', '#38d2ff'];
  const beams = beamColors.map((col, i) => {
    const bm = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    ownMats.push(bm);
    const m = new THREE.Mesh(beamGeo, bm);
    const a = -Math.PI * 0.42 + (i / 5) * Math.PI * 0.84;
    m.position.set(Math.sin(a) * R * 0.78, 0.02, Math.cos(a) * R * 0.65);
    root.add(m);
    return { mesh: m, mat: bm, ang: a };
  });

  // 4) 3D 마이크 소품
  const micGrp = new THREE.Group();
  const micStemGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.24, 10);
  const micHeadGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const micStemMat = new THREE.MeshLambertMaterial({ color: '#22242c' });
  const micHeadMat = new THREE.MeshLambertMaterial({ color: '#ffd452', emissive: '#a86b00', emissiveIntensity: 0.4 });
  track(micStemGeo, micStemMat); track(micHeadGeo, micHeadMat);
  micGrp.add(new THREE.Mesh(micStemGeo, micStemMat));
  const mh = new THREE.Mesh(micHeadGeo, micHeadMat); mh.position.y = 0.14; micGrp.add(mh);
  root.add(micGrp);

  // 5) 색종이 대포 (Points 120개, 1드로우콜)
  const CONF_N = 120;
  const confPos = new Float32Array(CONF_N * 3);
  const confCol = new Float32Array(CONF_N * 3);
  const palette = [new THREE.Color('#ff4d8d'), new THREE.Color('#ffd447'), new THREE.Color('#47d7ff'), new THREE.Color('#a78bfa'), new THREE.Color('#4ade80')];
  const confSeeds = Array.from({ length: CONF_N }, (_, i) => {
    const c = palette[i % palette.length];
    confCol[i * 3] = c.r; confCol[i * 3 + 1] = c.g; confCol[i * 3 + 2] = c.b;
    const a = rnd(0, Math.PI * 2), sp = rnd(1.4, 3.8);
    return { vx: Math.cos(a) * sp, vy: rnd(3.2, 5.6), vz: Math.sin(a) * sp, x: 0, y: 0.3, z: 0 };
  });
  const confGeo = new THREE.BufferGeometry();
  confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
  confGeo.setAttribute('color', new THREE.BufferAttribute(confCol, 3));
  const confMat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0, depthWrite: false });
  track(confGeo, confMat);
  root.add(new THREE.Points(confGeo, confMat));

  // 6) 조연 응원봉
  const stickGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.38, 8);
  ownGeos.push(stickGeo);
  const extraStates = extras.map((ex, idx) => {
    const sm = new THREE.MeshBasicMaterial({ color: idx % 2 ? '#38e8ff' : '#ff55a5' });
    ownMats.push(sm);
    const stick = new THREE.Mesh(stickGeo, sm);
    stick.position.set(0.24, 1.05, -0.15);
    ex.body.add(stick);
    return { char: ex, basePos: ex.body.position.clone(), baseRot: ex.body.rotation.clone(), stick, phase: idx * 0.45 };
  });

  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const basePaddleVis = char.paddle ? char.paddle.visible : true;
  if (char.paddle) char.paddle.visible = false;

  const fired = new Set();
  const cue = (n) => { if (!sound || fired.has(n)) return; fired.add(n); playMythEmoteSfx('world_tour', n); };
  let lastT = 0;

  return {
    id: 'world_tour',
    dur: MYTH_DUR,
    tick(t) {
      const dt = Math.max(0, t - lastT); lastT = t;
      const done = t >= MYTH_DUR;

      if (t >= 0.02) cue('stage');
      if (t >= 0.9) cue('drop');
      if (t >= 3.3) cue('finale');

      const silent = t >= 0.6 && t < 0.9;
      const dropOn = t >= 0.9;

      // LED 바닥
      const fk = easeOut(lin(t, 0, 0.55));
      floor.scale.setScalar(Math.max(0.01, fk));
      floorMat.opacity = silent ? 0.12 : fk * 0.95;
      floor.rotation.z = t * (dropOn ? 0.45 : 0.1);

      // 4면 전광판 하강 & 점등
      const jbK = easeOut(lin(t, 0.12, 0.55));
      jb.position.y = THREE.MathUtils.lerp(5.5, isWin ? 3.15 : 3.45, jbK);
      jb.rotation.y = t * (dropOn ? 0.65 : 0.15);
      jbScreenMat.color.set(dropOn ? '#ffffff' : silent ? '#08080c' : '#2a2232');

      // 빛기둥 6개
      const spinPhase = lin(t, 2.6, 3.3);
      for (const b of beams) {
        b.mat.opacity = dropOn ? (0.34 + 0.12 * Math.sin(t * 10 + b.ang)) : 0;
        const spread = 0.42 * (1 - spinPhase);
        b.mesh.rotation.z = Math.sin(b.ang) * spread + Math.sin(t * 4 + b.ang) * 0.12;
        b.mesh.rotation.x = -Math.cos(b.ang) * spread;
      }

      // 색종이 대포 (3.3초 착지 폭발)
      if (t >= 3.3) {
        const ct = t - 3.3;
        confMat.opacity = 1 - lin(ct, 0.8, 1.2);
        const arr = confGeo.attributes.position.array;
        for (let i = 0; i < CONF_N; i++) {
          const s = confSeeds[i];
          arr[i * 3] = s.vx * ct * 0.82;
          arr[i * 3 + 1] = Math.max(0.08, 0.35 + s.vy * ct - 4.2 * ct * ct);
          arr[i * 3 + 2] = s.vz * ct * 0.82;
        }
        confGeo.attributes.position.needsUpdate = true;
      } else {
        confMat.opacity = 0;
      }

      // 착지 충격파 링
      const rk = lin(t, 3.3, 3.95);
      ring.scale.setScalar(0.3 + easeOut(rk) * R * 1.15);
      ringMat.opacity = rk > 0 && rk < 1 ? (1 - rk) * 0.95 : 0;

      // 주인공 동작 (숙임 → 정적 → 드롭 댄스 → 2.6~3.3 한 바퀴 점프 → 3.3 마이크 하늘로 정지)
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      if (t < 0.9) {
        const bow = ease(lin(t, 0, 0.35));
        char.body.rotation.x = 0.28 * bow;
        micGrp.position.set(0.22, 0.72, -0.2);
        micGrp.rotation.set(0.5, 0, 0);
      } else if (t < 2.6) {
        const beat = Math.sin((t - 0.9) * Math.PI * 4);
        char.body.position.y = basePos.y + Math.abs(beat) * 0.14;
        char.body.rotation.z = beat * 0.16;
        micGrp.position.set(0.28, 1.25 + Math.abs(beat) * 0.18, -0.18);
        micGrp.rotation.set(0.2, 0, -0.25);
      } else if (t < 3.3) {
        const u = lin(t, 2.6, 3.3);
        const jumpY = Math.sin(u * Math.PI) * 0.95;
        char.body.position.y = basePos.y + jumpY;
        char.body.rotation.y = u * Math.PI * 2;
        micGrp.position.set(0.26, 1.35 + jumpY, -0.12);
        micGrp.rotation.set(0, 0, -0.1);
      } else {
        const land = spike(t, 3.3, 0.03, 0.18, 0.12);
        char.body.position.y = basePos.y - land;
        char.body.rotation.x = -0.12;
        micGrp.position.set(0.24, 1.62 - land, -0.16);
        micGrp.rotation.set(-0.2, 0, -0.18);
      }

      // 조연 응원봉 흔들기
      for (const ex of extraStates) {
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
        if (dropOn) {
          const w = Math.sin(t * 10 + ex.phase);
          ex.char.body.position.y = ex.basePos.y + Math.abs(w) * 0.12;
          ex.stick.rotation.z = w * 0.65;
        }
      }

      const flash = Math.max(spike(t, 0.9, 0.02, 0.16, 0.75), spike(t, 3.3, 0.02, 0.18, 0.65));
      const shake = Math.max(spike(t, 0.9, 0.02, 0.22, 0.14), spike(t, 3.3, 0.02, 0.24, 0.16));
      const dim = silent ? 0.58 : (isWin ? 0.36 : 0.26) * fk;
      return { done, flash, invert: false, shake, dim, camHint: { zoom: isWin ? -1.4 : 0 } };
    },
    clear() {
      scene.remove(root);
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      if (char.paddle) char.paddle.visible = basePaddleVis;
      for (const ex of extraStates) {
        ex.char.body.remove(ex.stick);
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
      }
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
      ownTexs.forEach((t) => t.dispose());
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════
// 2. 💥 히어로 랜딩 (4.5초 — 데드풀 / 아이언맨)
// ═══════════════════════════════════════════════════════════════════════
function getCrackTex() {
  return cachedTex('hero_crack', () => canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    // 중앙 찌그러진 분화구 그림자
    const bg = g.createRadialGradient(m, m, 0, m, m, m * 0.85);
    bg.addColorStop(0, 'rgba(18,12,10,0.92)');
    bg.addColorStop(0.28, 'rgba(35,24,18,0.68)');
    bg.addColorStop(0.75, 'rgba(20,16,14,0.18)');
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    // 방사형 굵은 크랙 14줄 + 미세 열기 오렌지 심지
    for (let i = 0; i < 14; i++) {
      let a = (i / 14) * Math.PI * 2 + (i % 3) * 0.11;
      let r = 12;
      const pts = [[m + Math.cos(a) * r, m + Math.sin(a) * r]];
      for (let s = 0; s < 6; s++) {
        r += 24 + ((i * 13 + s * 17) % 24);
        a += ((i + s) % 2 ? 1 : -1) * 0.14;
        pts.push([m + Math.cos(a) * r, m + Math.sin(a) * r]);
      }
      g.strokeStyle = 'rgba(12,8,8,0.95)'; g.lineWidth = 8 - (i % 3); g.lineCap = 'round';
      g.beginPath(); pts.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y)); g.stroke();
      g.strokeStyle = 'rgba(255,140,45,0.72)'; g.lineWidth = 2.4;
      g.beginPath(); pts.slice(0, 4).forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y)); g.stroke();
    }
  }));
}

function createHeroLanding({ char, scene, mode = 'plaza', extras = [], radius = MYTH_RADIUS, sound = true }) {
  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownGeos = [], ownMats = [];
  const track = (g, m) => { if (g) ownGeos.push(g); if (m) ownMats.push(m); };

  // 1) 방사형 크랙 데칼
  const crackGeo = new THREE.CircleGeometry(3.2, 40);
  const crackMat = new THREE.MeshBasicMaterial({ map: getCrackTex(), transparent: true, opacity: 0, depthWrite: false });
  track(crackGeo, crackMat);
  const crack = new THREE.Mesh(crackGeo, crackMat);
  crack.rotation.x = -Math.PI / 2; crack.position.y = 0.022;
  root.add(crack);

  // 2) 충격파 링 2겹
  const rGeo = new THREE.RingGeometry(0.65, 1.0, 40);
  const rMat1 = new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const rMat2 = new THREE.MeshBasicMaterial({ color: '#ff6a22', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(rGeo, rMat1); ownMats.push(rMat2);
  const ring1 = new THREE.Mesh(rGeo, rMat1);
  const ring2 = new THREE.Mesh(rGeo, rMat2);
  ring1.rotation.x = ring2.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.04; ring2.position.y = 0.05;
  root.add(ring1, ring2);

  // 3) 유성 낙하 꼬리 원뿔 (0~0.5초)
  const trailGeo = new THREE.ConeGeometry(0.45, 2.8, 16, 1, true);
  trailGeo.translate(0, 1.4, 0);
  const trailMat = new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(trailGeo, trailMat);
  const trail = new THREE.Mesh(trailGeo, trailMat);
  root.add(trail);

  // 4) 큰 먼지 구름 (구체 16개 방사형 폭발)
  const dustGeo = new THREE.SphereGeometry(0.42, 10, 8);
  ownGeos.push(dustGeo);
  const dusts = Array.from({ length: 16 }, (_, i) => {
    const dm = new THREE.MeshLambertMaterial({ color: i % 2 ? '#d8cfc4' : '#bfb5a8', transparent: true, opacity: 0, depthWrite: false });
    ownMats.push(dm);
    const m = new THREE.Mesh(dustGeo, dm);
    const a = (i / 16) * Math.PI * 2 + rnd(-0.15, 0.15);
    root.add(m);
    return { mesh: m, mat: dm, ang: a, spd: rnd(1.8, 3.6), ySpd: rnd(0.4, 1.35), sc0: rnd(0.65, 1.25) };
  });

  // 5) 암석 파편 10개
  const rockGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: '#5b524b', flatShading: true });
  track(rockGeo, rockMat);
  const rocks = Array.from({ length: 10 }, (_, i) => {
    const m = new THREE.Mesh(rockGeo, rockMat);
    m.visible = false;
    root.add(m);
    const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2);
    return { mesh: m, vx: Math.cos(a) * rnd(1.4, 3.1), vy: rnd(2.4, 4.6), vz: Math.sin(a) * rnd(1.4, 3.1) };
  });

  // 6) 바닥 찍는 오른 주먹 강조 (3D 구체 주먹)
  const fistGeo = new THREE.SphereGeometry(0.11, 14, 12);
  const fistMat = new THREE.MeshLambertMaterial({ color: '#f6f5f1' });
  track(fistGeo, fistMat);
  const fist = new THREE.Mesh(fistGeo, fistMat);
  fist.visible = false;
  root.add(fist);

  // 7) 눈빛 안광 (고개 들 때 '칭!')
  const glintMat = new THREE.SpriteMaterial({ map: getGlintTex('#ffe070'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  ownMats.push(glintMat);
  const glint = new THREE.Sprite(glintMat);
  root.add(glint);

  // 조연 충격파 리액션
  const extraStates = extras.map((ex) => ({
    char: ex, basePos: ex.body.position.clone(), baseRot: ex.body.rotation.clone(),
  }));

  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const basePaddleVis = char.paddle ? char.paddle.visible : true;
  if (char.paddle) char.paddle.visible = false;

  const fired = new Set();
  const cue = (n) => { if (!sound || fired.has(n)) return; fired.add(n); playMythEmoteSfx('hero_landing', n); };

  return {
    id: 'hero_landing',
    dur: MYTH_DUR,
    tick(t) {
      const done = t >= MYTH_DUR;
      if (t >= 0.02) cue('fall');
      if (t >= 0.5) cue('impact');
      if (t >= 2.05) cue('glint');

      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);

      if (t < 0.5) {
        // 유성 수직 낙하 (4.8m → 0m)
        const u = easeIn(lin(t, 0, 0.5));
        const y = THREE.MathUtils.lerp(4.8, 0.0, u);
        char.body.position.y = basePos.y + y;
        char.body.rotation.x = 0.25;
        trail.visible = true;
        trail.position.set(0, y + 0.5, 0);
        trailMat.opacity = 0.85;
        crackMat.opacity = 0;
        fist.visible = false;
      } else {
        trail.visible = false;
        const it = t - 0.5;
        // 착지 크랙
        const ck = easeOut(lin(it, 0, 0.14));
        crack.scale.setScalar(0.2 + 0.8 * ck);
        crackMat.opacity = ck * 0.95;

        // 2겹 충격파 링
        const k1 = lin(it, 0, 0.55);
        ring1.scale.setScalar(0.3 + easeOut(k1) * 3.8);
        rMat1.opacity = k1 < 1 ? (1 - k1) * 0.95 : 0;
        const k2 = lin(it, 0.08, 0.7);
        ring2.scale.setScalar(0.3 + easeOut(k2) * 4.2);
        rMat2.opacity = k2 > 0 && k2 < 1 ? (1 - k2) * 0.8 : 0;

        // 큰 먼지 구름 폭발 (0.5~2.1초)
        const dk = lin(it, 0, 1.55);
        for (const d of dusts) {
          if (dk < 1) {
            d.mesh.visible = true;
            const r = easeOut(dk) * d.spd;
            d.mesh.position.set(Math.cos(d.ang) * r, 0.25 + easeOut(dk) * d.ySpd, Math.sin(d.ang) * r);
            d.mesh.scale.setScalar(d.sc0 * (0.45 + easeOut(dk) * 1.45));
            d.mat.opacity = (1 - dk) * 0.72;
          } else {
            d.mesh.visible = false;
          }
        }

        // 암석 파편 포물선
        for (const r of rocks) {
          if (it < 1.3) {
            r.mesh.visible = true;
            const py = Math.max(0.1, 0.2 + r.vy * it - 4.9 * it * it);
            r.mesh.position.set(r.vx * it, py, r.vz * it);
            r.mesh.rotation.set(it * 6, it * 4, 0);
          } else {
            r.mesh.visible = false;
          }
        }

        // 히어로 랜딩 자세: 0.5~1.5 고개 숙임 → 1.5~2.5 천천히 고개 들어 정면 노려봄!
        const liftHead = ease(lin(t, 1.5, 2.45));
        const slamSquish = spike(t, 0.5, 0.02, 0.16, 0.1);
        char.body.position.y = basePos.y - 0.24 - slamSquish + 0.08 * liftHead;
        char.body.rotation.x = 0.44 * (1 - 0.72 * liftHead); // 확 숙였다가 천천히 고개 들어 정면 응시
        char.body.rotation.y = -0.22 * (1 - 0.5 * liftHead);
        fist.visible = true;
        fist.position.set(0.22, 0.1, -0.32);

        // 눈빛 안광 '칭!'
        const ga = spike(t, 2.08, 0.05, 0.35, 1);
        glintMat.opacity = ga;
        glint.position.set(0.05, 1.02 + 0.08 * liftHead, -0.26);
        glint.scale.setScalar(0.35 + ga * 0.55);
      }

      // 조연: 착지 충격파에 뒤로 홱 젖혀졌다가 감탄
      for (const ex of extraStates) {
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
        if (t >= 0.55) {
          const knock = spike(t, 0.65, 0.08, 0.45, 0.38);
          ex.char.body.rotation.x = -knock;
          ex.char.body.position.y = ex.basePos.y + knock * 0.25;
        }
      }

      const flash = spike(t, 0.5, 0.02, 0.16, 0.85);
      const invert = t >= 0.5 && t < 0.555;
      const shake = spike(t, 0.5, 0.02, 0.38, 0.28);
      const dim = 0.22 * easeOut(lin(t, 0.48, 0.75));
      return { done, flash, invert, shake, dim, camHint: { zoom: t >= 1.5 ? 0.55 * ease(lin(t, 1.5, 2.5)) : 0 } };
    },
    clear() {
      scene.remove(root);
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      if (char.paddle) char.paddle.visible = basePaddleVis;
      for (const ex of extraStates) {
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
      }
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════
// 3. 🎩 신사의 매너 (4.5초 — 킹스맨 '매너가 사람을 만든다')
// ═══════════════════════════════════════════════════════════════════════
function createKingsman({ char, scene, mode = 'plaza', extras = [], sound = true }) {
  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownGeos = [], ownMats = [];
  const track = (g, m) => { if (g) ownGeos.push(g); if (m) ownMats.push(m); };

  // 1) 가상의 클래식 펍 문틀 + 황금 자물쇠 걸쇠 (앞쪽 -z)
  const doorGrp = new THREE.Group();
  doorGrp.position.set(0, 0, -0.82);
  root.add(doorGrp);
  const woodMat = new THREE.MeshLambertMaterial({ color: '#4a2b18', transparent: true, opacity: 0.9 });
  const brassMat = new THREE.MeshLambertMaterial({ color: '#e8b948', emissive: '#6e4a06', emissiveIntensity: 0.35, transparent: true, opacity: 0.95 });
  ownMats.push(woodMat, brassMat);
  const postGeo = new THREE.BoxGeometry(0.11, 2.05, 0.11);
  const topGeo = new THREE.BoxGeometry(1.38, 0.12, 0.12);
  const plateGeo = new THREE.BoxGeometry(0.32, 0.12, 0.04);
  const boltGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10);
  ownGeos.push(postGeo, topGeo, plateGeo, boltGeo);
  const lp = new THREE.Mesh(postGeo, woodMat); lp.position.set(-0.62, 1.02, 0);
  const rp = new THREE.Mesh(postGeo, woodMat); rp.position.set(0.62, 1.02, 0);
  const tb = new THREE.Mesh(topGeo, woodMat); tb.position.set(0, 2.02, 0);
  const lockPlate = new THREE.Mesh(plateGeo, brassMat); lockPlate.position.set(0, 1.02, 0.04);
  const bolt = new THREE.Mesh(boltGeo, brassMat); bolt.rotation.z = Math.PI / 2; bolt.position.set(-0.08, 1.02, 0.07);
  doorGrp.add(lp, rp, tb, lockPlate, bolt);

  // 자물쇠 딸깍 반짝임
  const lockGlintMat = new THREE.SpriteMaterial({ map: getGlintTex('#ffd466'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  ownMats.push(lockGlintMat);
  const lockGlint = new THREE.Sprite(lockGlintMat);
  lockGlint.position.set(0, 1.02, -0.72);
  root.add(lockGlint);

  // 2) 검은 장우산 (금빛 손잡이 + 은빛 끝)
  const umbGrp = new THREE.Group();
  umbGrp.visible = false;
  root.add(umbGrp);
  const canopyGeo = new THREE.ConeGeometry(0.085, 0.95, 10);
  canopyGeo.rotateX(-Math.PI / 2); // 끝이 -z(카메라 정면)을 향하도록!
  const tipGeo = new THREE.ConeGeometry(0.02, 0.16, 8);
  tipGeo.rotateX(-Math.PI / 2);
  const handleGeo = new THREE.TorusGeometry(0.065, 0.018, 8, 14, Math.PI);
  const umbDarkMat = new THREE.MeshLambertMaterial({ color: '#171920' });
  const tipMat = new THREE.MeshLambertMaterial({ color: '#d8dee8', emissive: '#667799', emissiveIntensity: 0.4 });
  track(canopyGeo, umbDarkMat); track(tipGeo, tipMat); ownGeos.push(handleGeo);
  const canopy = new THREE.Mesh(canopyGeo, umbDarkMat); canopy.position.z = -0.35;
  const tip = new THREE.Mesh(tipGeo, tipMat); tip.position.z = -0.88;
  const handle = new THREE.Mesh(handleGeo, brassMat); handle.position.set(0, -0.04, 0.18); handle.rotation.y = Math.PI / 2;
  umbGrp.add(canopy, tip, handle);

  // 3) 어두운 클래식 펍 호박색 스포트라이트 원뿔 (마지막 1.2초 전환!)
  const spotGeo = new THREE.ConeGeometry(1.85, 4.4, 28, 1, true);
  spotGeo.translate(0, -2.2, 0);
  const spotMat = new THREE.MeshBasicMaterial({ color: '#ffae42', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(spotGeo, spotMat);
  const spot = new THREE.Mesh(spotGeo, spotMat);
  spot.position.set(0, 4.4, -0.15);
  root.add(spot);

  // 펍 바닥 따뜻한 원형 조명
  const poolGeo = new THREE.CircleGeometry(1.9, 36);
  const poolMat = new THREE.MeshBasicMaterial({ color: '#ffaa38', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  track(poolGeo, poolMat);
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.025, -0.15);
  root.add(pool);

  // 펍 공기 중 부유 금빛 먼지 (Points 40개)
  const MOTE_N = 40;
  const motePos = new Float32Array(MOTE_N * 3);
  const moteSeeds = Array.from({ length: MOTE_N }, () => ({ x: rnd(-1.5, 1.5), y: rnd(0.2, 3.2), z: rnd(-1.4, 1.2), ph: rnd(0, 6.28) }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({ map: getSoftDotTex(), color: '#ffd278', size: 0.09, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  track(moteGeo, moteMat);
  root.add(new THREE.Points(moteGeo, moteMat));

  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const basePaddleVis = char.paddle ? char.paddle.visible : true;
  if (char.paddle) char.paddle.visible = false;

  const fired = new Set();
  const cue = (n) => { if (!sound || fired.has(n)) return; fired.add(n); playMythEmoteSfx('kingsman', n); };

  return {
    id: 'kingsman',
    dur: MYTH_DUR,
    tick(t) {
      const done = t >= MYTH_DUR;
      if (t >= 0.05) cue('step');
      if (t >= 0.85) cue('lock');
      if (t >= 1.55) cue('button');
      if (t >= 2.35) cue('spin');
      if (t >= 3.3) cue('pub');

      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);

      // 0.0~1.3초: 절도 있게 두 걸음 걸어가 자물쇠 딸깍 잠금
      const walkK = ease(lin(t, 0, 0.8));
      const lockK = easeOut(lin(t, 0.85, 1.05));
      const doorFade = 1 - ease(lin(t, 1.3, 1.8));
      doorGrp.visible = doorFade > 0.01;
      woodMat.opacity = 0.9 * doorFade;
      brassMat.opacity = 0.95 * doorFade;
      bolt.position.x = -0.08 + 0.16 * lockK;
      const lg = spike(t, 1.02, 0.04, 0.25, 1);
      lockGlintMat.opacity = lg;
      lockGlint.scale.setScalar(0.3 + lg * 0.45);

      if (t < 1.3) {
        const stepBounce = t < 0.8 ? Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.04 : 0;
        char.body.position.z = basePos.z + THREE.MathUtils.lerp(0.45, -0.15, walkK);
        char.body.position.y = basePos.y + stepBounce;
        // 잠글 때 살짝 앞으로 끊어침
        char.body.rotation.x = spike(t, 0.96, 0.06, 0.14, 0.14);
        umbGrp.visible = false;
      } else if (t < 2.3) {
        // 1.3~2.3초: 절도 있게 정면으로 자리 잡으며 단추 채우기 → 옷매무새 정리 (끊어치기)
        const backK = ease(lin(t, 1.3, 1.6));
        char.body.position.z = basePos.z - 0.15 * (1 - backK);
        const btn1 = spike(t, 1.65, 0.05, 0.12, 0.08);
        const btn2 = spike(t, 1.95, 0.05, 0.14, 0.08);
        char.body.rotation.x = -0.05 + btn1;
        char.body.rotation.z = btn2 - btn1;
        umbGrp.visible = false;
      } else {
        // 2.3~3.3초: 우산 빙글 돌리기 → 3.3~4.5초 카메라 정조준 + 어두운 펍 조명!
        const spinK = easeOut(lin(t, 2.3, 3.15));
        const aimK = easeOut(lin(t, 3.1, 3.32));
        umbGrp.visible = true;
        umbGrp.position.set(0.24, 0.94, -0.25 - 0.25 * aimK);
        if (t < 3.15) {
          umbGrp.rotation.set(0.15, 0, spinK * Math.PI * 2);
        } else {
          umbGrp.rotation.set(0.02, 0, 0);
        }
        char.body.rotation.y = 0.22 * aimK;
        char.body.rotation.x = -0.06 * aimK;
      }

      // 마지막 1.2초 (3.3~4.5초): 어두운 클래식 펍 조명 전환!
      const pubK = easeOut(lin(t, 3.28, 3.45));
      spotMat.opacity = pubK * 0.28;
      poolMat.opacity = pubK * 0.34;
      moteMat.opacity = pubK * 0.85;
      if (pubK > 0.01) {
        const arr = moteGeo.attributes.position.array;
        for (let i = 0; i < MOTE_N; i++) {
          const s = moteSeeds[i];
          arr[i * 3] = s.x + Math.sin(t * 0.8 + s.ph) * 0.12;
          arr[i * 3 + 1] = s.y + Math.sin(t * 0.6 + s.ph) * 0.08;
          arr[i * 3 + 2] = s.z;
        }
        moteGeo.attributes.position.needsUpdate = true;
      }

      const dim = pubK * 0.68;
      const flash = spike(t, 3.3, 0.02, 0.1, 0.25);
      return { done, flash, invert: false, shake: 0, dim, camHint: { zoom: pubK * 0.85 } };
    },
    clear() {
      scene.remove(root);
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      if (char.paddle) char.paddle.visible = basePaddleVis;
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════
// 4. 🔦 어둠 속의 검 (4.5초 — 스타워즈 광선검 기동 + 칠흑 암전 + 단색 림 라이트)
// ═══════════════════════════════════════════════════════════════════════
function createLightsaber({ char, scene, mode = 'plaza', extras = [], color = 'red', sound = true }) {
  const isWin = mode === 'victory';
  const mainHex = color === 'blue' ? '#1ea8ff' : '#ff1e34';
  const rimHex = color === 'blue' ? '#5cd0ff' : '#ff384a';
  const altHex = color === 'blue' ? '#ff1e34' : '#1ea8ff';

  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownGeos = [], ownMats = [];
  const track = (g, m) => { if (g) ownGeos.push(g); if (m) ownMats.push(m); };

  // 1) 칠흑 암전 돔 (광장에서도 주인공 주변 반경 3.6m가 칠흑처럼 잠기게!)
  const domeGeo = new THREE.SphereGeometry(isWin ? 8.5 : 3.7, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({ color: '#030306', side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false });
  track(domeGeo, domeMat);
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.y = 0.8;
  root.add(dome);

  // 2) 광선검 자루 + 순백 코어 + Additive 발광 플라즈마 외곽
  const saberGrp = new THREE.Group();
  root.add(saberGrp);
  const hiltGeo = new THREE.CylinderGeometry(0.026, 0.028, 0.28, 12);
  const hiltMat = new THREE.MeshLambertMaterial({ color: '#2b2e38', emissive: '#111318' });
  track(hiltGeo, hiltMat);
  const hilt = new THREE.Mesh(hiltGeo, hiltMat);
  saberGrp.add(hilt);

  const bladeLen = 1.32;
  const coreGeo = new THREE.CylinderGeometry(0.017, 0.02, bladeLen, 12);
  coreGeo.translate(0, bladeLen / 2, 0);
  const glowGeo = new THREE.CylinderGeometry(0.052, 0.058, bladeLen + 0.04, 14);
  glowGeo.translate(0, (bladeLen + 0.04) / 2, 0);
  const outerGeo = new THREE.CylinderGeometry(0.105, 0.115, bladeLen + 0.08, 14);
  outerGeo.translate(0, (bladeLen + 0.08) / 2, 0);
  const coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const glowMat = new THREE.MeshBasicMaterial({ color: mainHex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const outerMat = new THREE.MeshBasicMaterial({ color: mainHex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
  track(coreGeo, coreMat); track(glowGeo, glowMat); track(outerGeo, outerMat);

  const bladeGrp = new THREE.Group();
  bladeGrp.position.y = 0.14;
  bladeGrp.scale.set(1, 0.001, 1);
  bladeGrp.visible = false;
  bladeGrp.add(new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(glowGeo, glowMat), new THREE.Mesh(outerGeo, outerMat));
  saberGrp.add(bladeGrp);

  // 3) 캐릭터 얼굴 반쪽 + 몸 옆면 단색 림 라이트(동적 조명 0개, 가벼운 Additive 글로우 쉘!)
  const rimHeadGeo = new THREE.SphereGeometry(0.172, 20, 14, -Math.PI * 0.1, Math.PI * 1.05);
  const rimMat = new THREE.MeshBasicMaterial({ color: rimHex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  track(rimHeadGeo, rimMat);
  const rimHead = new THREE.Mesh(rimHeadGeo, rimMat);
  rimHead.position.set(0.02, 1.17, -0.01);
  char.body.add(rimHead);

  // 강렬한 눈빛 2개 (암전 속에서 빛남)
  const eyeGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 });
  track(eyeGeo, eyeMat);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat); eyeL.position.set(-0.055, 1.18, -0.155);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat); eyeR.position.set(0.055, 1.18, -0.155);
  char.body.add(eyeL, eyeR);

  // 바닥 단색 반사광
  const floorGlowGeo = new THREE.CircleGeometry(2.2, 32);
  const floorGlowMat = new THREE.MeshBasicMaterial({ color: mainHex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  track(floorGlowGeo, floorGlowMat);
  const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = 0.025;
  root.add(floorGlow);

  // 기동 스파크 (Points 24개)
  const SPK_N = 24;
  const spkPos = new Float32Array(SPK_N * 3);
  const spkSeeds = Array.from({ length: SPK_N }, () => ({ vx: rnd(-1.4, 1.4), vy: rnd(-0.6, 1.8), vz: rnd(-1.4, 1.4) }));
  const spkGeo = new THREE.BufferGeometry();
  spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
  const spkMat = new THREE.PointsMaterial({ map: getSoftDotTex(), color: rimHex, size: 0.14, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  track(spkGeo, spkMat);
  root.add(new THREE.Points(spkGeo, spkMat));

  // [🙌 같이 하기] 조연들도 반대색 광선검 동시 기동!
  const exBladeMat = new THREE.MeshBasicMaterial({ color: altHex, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false });
  ownMats.push(exBladeMat);
  const extraStates = extras.map((ex) => {
    const eg = new THREE.Group();
    eg.position.set(0.24, 0.82, -0.22);
    eg.rotation.set(0.35, 0, -0.45);
    const eb = new THREE.Group();
    eb.scale.set(1, 0.001, 1); eb.visible = false;
    eb.add(new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(glowGeo, exBladeMat));
    eg.add(new THREE.Mesh(hiltGeo, hiltMat), eb);
    ex.body.add(eg);
    return { char: ex, eg, eb };
  });

  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const basePaddleVis = char.paddle ? char.paddle.visible : true;
  if (char.paddle) char.paddle.visible = false;

  const fired = new Set();
  const cue = (n) => { if (!sound || fired.has(n)) return; fired.add(n); playMythEmoteSfx('lightsaber', n); };

  return {
    id: 'lightsaber',
    dur: MYTH_DUR,
    tick(t) {
      const done = t >= MYTH_DUR;
      if (t >= 0.05) cue('breath');
      if (t >= 1.2) cue('ignite');

      // 0~1.2초 칠흑 암전 + 거친 호흡
      const darkK = easeOut(lin(t, 0, 0.35));
      domeMat.opacity = darkK * (isWin ? 0.96 : 0.78);

      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      const breath = t < 1.2 ? Math.sin(t * Math.PI * 1.7) * 0.025 : 0;
      char.body.position.y = basePos.y + breath;

      // 1.2초 광선검 기동 ('부우웅—츠지지직!')
      const igK = easeOut(lin(t, 1.2, 1.48));
      const poiseK = ease(lin(t, 1.65, 2.35));
      const flicker = t >= 1.2 ? 0.9 + 0.1 * Math.sin(t * 62) : 0;

      bladeGrp.visible = igK > 0.01;
      bladeGrp.scale.set(1, Math.max(0.001, igK), 1);
      glowMat.opacity = 0.85 * flicker;
      outerMat.opacity = 0.36 * flicker;

      // 검 위치: 오른손에 쥐고 얼굴 옆에서 대각선 아래로 천천히 겨눔
      saberGrp.position.set(0.28 + 0.06 * poiseK, 0.88 - 0.08 * poiseK, -0.26);
      saberGrp.rotation.set(0.18 + 0.22 * poiseK, 0, -0.35 - 0.42 * poiseK);
      char.body.rotation.y = -0.18 * poiseK;

      // 얼굴 반쪽 림 라이트 + 강렬한 눈빛 점화!
      rimMat.opacity = igK * 0.62 * flicker;
      eyeMat.opacity = igK * 0.98;
      floorGlowMat.opacity = igK * 0.38 * flicker;

      // 기동 스파크 (1.2~1.75초)
      if (t >= 1.2 && t < 1.78) {
        const st = t - 1.2;
        spkMat.opacity = 1 - st / 0.58;
        const arr = spkGeo.attributes.position.array;
        for (let i = 0; i < SPK_N; i++) {
          const s = spkSeeds[i];
          arr[i * 3] = 0.28 + s.vx * st * 0.8;
          arr[i * 3 + 1] = 1.02 + s.vy * st * 0.8 - 1.8 * st * st;
          arr[i * 3 + 2] = -0.26 + s.vz * st * 0.8;
        }
        spkGeo.attributes.position.needsUpdate = true;
      } else {
        spkMat.opacity = 0;
      }

      // 조연 광선검 동시 기동 (1.45초)
      const exIg = easeOut(lin(t, 1.45, 1.72));
      for (const ex of extraStates) {
        ex.eb.visible = exIg > 0.01;
        ex.eb.scale.set(1, Math.max(0.001, exIg), 1);
      }

      const flash = spike(t, 1.22, 0.02, 0.14, 0.45);
      const dim = darkK * (isWin ? 0.55 : 0.45);
      return { done, flash, invert: false, shake: spike(t, 1.22, 0.02, 0.18, 0.08), dim, camHint: { zoom: 0.75 * ease(lin(t, 1.15, 2.2)) } };
    },
    clear() {
      scene.remove(root);
      char.body.remove(rimHead, eyeL, eyeR);
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      if (char.paddle) char.paddle.visible = basePaddleVis;
      for (const ex of extraStates) ex.char.body.remove(ex.eg);
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
    },
  };
}

// ── 진입점
export function playMythEmote(id, opts) {
  if (id === 'world_tour') return createWorldTour(opts);
  if (id === 'hero_landing') return createHeroLanding(opts);
  if (id === 'kingsman') return createKingsman(opts);
  if (id === 'lightsaber') return createLightsaber(opts);
  return null;
}
