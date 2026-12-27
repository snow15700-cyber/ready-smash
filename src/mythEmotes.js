// 🔴 신화급 감정표현 (docs/dev/emotes-myth.md): 스매시 연출 연계 신화 3종
// - 광장/마을 10초 (접힘 0.6초 포함 10.6초) · 공유 쿨타임 200초 · 반경 4m 무대 · 높이 5m 이하
// - 승리 포즈 4.5초 (전용 로우 앵글 + 카메라 셰이크 + 1프레임 임팩트 프레임)
// - 저사양(노트북 Iris Xe 50fps+): 동적 조명 0개, 텍스처 캐시 공유, Points 1드로우콜
import * as THREE from 'three';
import { canvasTex } from './util.js';
import { playMythEmoteSfx } from './audio.js';

export const MYTH_COOLDOWN = 200; // 공유 쿨타임 (초)
export const MYTH_RADIUS = 4.0; // 무대 반경 (m)
export const MYTH_DUR = { plaza: 10.6, victory: 4.5, afterglow: 10.0 };

export const MYTH_LIST = [
  { id: 'samurai', key: 'myth_samurai', name: '천뢰일섬(天雷一閃)', emo: '⚔️', ready: true },
  { id: 'winter', key: 'myth_winter', name: '이터널 블리자드', emo: '❄️', ready: false },
  { id: 'meteor', key: 'myth_meteor', name: '별의 심판', emo: '☄️', ready: false },
];

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeOut = (x) => { x = clamp01(x); return 1 - (1 - x) ** 3; };
const lin = (x, a, b) => clamp01((x - a) / (b - a));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (t, at, up, down, amp = 1) => (t < at - up ? 0 : t < at ? amp * (1 - (at - t) / up) : amp * (1 - lin(t, at, at + down)));

// ── 공용 텍스처 캐시 (한 번만 생성해 멈칫 0)
const texCache = new Map();
const cachedTex = (key, make) => {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
};

// 5갈래 뾰족 단풍잎 (smashCutSamurai.js 재사용)
function getLeafTex() {
  return cachedTex('samurai_leaf', () => canvasTex(64, 64, (g, w) => {
    g.translate(w / 2, w / 2 + 4);
    g.fillStyle = '#ffffff';
    g.beginPath();
    const pts = [
      [0, -28], [6, -12], [22, -16], [13, -3], [26, 5], [10, 9],
      [14, 19], [2, 13], [0, 22], [-2, 13], [-14, 19], [-10, 9],
      [-26, 5], [-13, -3], [-22, -16], [-6, -12],
    ];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  }));
}

// 3D 붓터치 초승달 검기 호 (smashCutSamurai.js 재사용)
function getSlashArcTex() {
  return cachedTex('samurai_slash', () => canvasTex(512, 128, (g, w, h) => {
    const cy = h * 0.5;
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,30,45,0)');
    gr.addColorStop(0.18, 'rgba(255,35,55,0.88)');
    gr.addColorStop(0.5, 'rgba(255,150,130,1)');
    gr.addColorStop(0.82, 'rgba(255,35,55,0.88)');
    gr.addColorStop(1, 'rgba(255,30,45,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(10, cy + 18);
    g.quadraticCurveTo(w * 0.5, cy - 44, w - 10, cy + 12);
    g.quadraticCurveTo(w * 0.5, cy - 8, 10, cy + 18);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(34, cy + 8);
    g.quadraticCurveTo(w * 0.5, cy - 30, w - 34, cy + 6);
    g.quadraticCurveTo(w * 0.5, cy - 12, 34, cy + 8);
    g.fill();
    g.fillStyle = 'rgba(255,220,210,0.82)';
    for (let i = 0; i < 16; i++) {
      const x = 50 + (i / 15) * (w - 100);
      const u = (x - w * 0.5) / (w * 0.5);
      const y = cy - 18 * (1 - u * u) + ((i * 7) % 15 - 7);
      g.fillRect(x, y, 6 + (i % 4) * 3, 1.8);
    }
  }));
}

// 수묵 먹물 + 핏빛 파동 바닥 (반경 4m)
function getSamuraiFloorTex() {
  return cachedTex('samurai_floor', () => canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(115,18,30,0.92)');
    gr.addColorStop(0.38, 'rgba(38,8,16,0.92)');
    gr.addColorStop(0.76, 'rgba(14,4,10,0.78)');
    gr.addColorStop(0.93, 'rgba(180,22,40,0.36)');
    gr.addColorStop(1, 'rgba(10,3,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 수묵 동심원 붓선
    g.strokeStyle = 'rgba(255,70,85,0.48)'; g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, m * 0.88, 0.2, Math.PI * 1.9); g.stroke();
    g.strokeStyle = 'rgba(255,205,190,0.28)'; g.lineWidth = 2;
    g.beginPath(); g.arc(m, m, m * 0.56, 0.8, Math.PI * 2.4); g.stroke();
    // 먹물 튐 점
    g.fillStyle = 'rgba(230,36,56,0.42)';
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
      const r = m * (0.28 + ((i * 19) % 58) / 100);
      g.beginPath(); g.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, 2 + (i % 4) * 1.6, 0, Math.PI * 2); g.fill();
    }
  }));
}

// 핏빛 보름달 + 검은 대나무 실루엣 배경판 (높이 5m 이하)
function getBloodMoonTex() {
  return cachedTex('samurai_moon', () => canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    // 외곽 핏빛 대기 광채
    const glow = g.createRadialGradient(m, m, m * 0.36, m, m, m);
    glow.addColorStop(0, 'rgba(255,60,72,0.52)');
    glow.addColorStop(0.58, 'rgba(195,20,38,0.22)');
    glow.addColorStop(1, 'rgba(120,10,20,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, w);
    // 핏빛 보름달 본체
    const moon = g.createRadialGradient(m - 20, m - 26, 20, m, m, m * 0.54);
    moon.addColorStop(0, '#ffd4c4');
    moon.addColorStop(0.32, '#ff4d5a');
    moon.addColorStop(0.82, '#b81028');
    moon.addColorStop(1, '#680814');
    g.fillStyle = moon;
    g.beginPath(); g.arc(m, m, m * 0.54, 0, Math.PI * 2); g.fill();
    // 수묵 구름 띠
    g.fillStyle = 'rgba(18,5,10,0.42)';
    g.beginPath(); g.ellipse(m - 48, m + 58, 128, 18, -0.06, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(m + 66, m - 42, 92, 13, 0.08, 0, Math.PI * 2); g.fill();
    // 검은 대나무 줄기·잎 실루엣 (좌우 가장자리)
    g.strokeStyle = 'rgba(16,4,8,0.88)'; g.lineCap = 'round';
    const stalks = [
      [m - 122, w - 34, m - 96, 86, 11],
      [m - 150, w - 50, m - 134, 148, 7],
      [m + 128, w - 30, m + 104, 96, 10],
    ];
    for (const [x0, y0, x1, y1, lw] of stalks) {
      g.lineWidth = lw;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      // 대나무 잎
      g.fillStyle = 'rgba(16,4,8,0.9)';
      for (let k = 0; k < 4; k++) {
        const t = 0.25 + k * 0.18;
        const bx = x0 + (x1 - x0) * t, by = y0 + (y1 - y0) * t;
        const dir = x0 < m ? 1 : -1;
        g.save(); g.translate(bx, by); g.rotate(dir * (0.4 + k * 0.12));
        g.beginPath(); g.ellipse(dir * 26, 0, 28, 5, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }
  }));
}

// 붉은 수묵 낙관 '一閃 · 닉네임' (개인화 텍스처)
function makeSealTex(nick = '플레이어') {
  return canvasTex(512, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // 수묵 붓터치 배경 띠
    const gr = g.createLinearGradient(20, 0, w - 20, 0);
    gr.addColorStop(0, 'rgba(18,4,8,0)');
    gr.addColorStop(0.14, 'rgba(18,4,8,0.84)');
    gr.addColorStop(0.86, 'rgba(18,4,8,0.84)');
    gr.addColorStop(1, 'rgba(18,4,8,0)');
    g.fillStyle = gr;
    g.fillRect(16, 42, w - 32, 136);
    // 붉은 낙관 도장 (왼쪽)
    g.strokeStyle = '#ff2a40'; g.lineWidth = 6;
    g.strokeRect(46, 56, 108, 108);
    g.fillStyle = 'rgba(195,18,36,0.92)';
    g.fillRect(52, 62, 96, 96);
    g.fillStyle = '#fff5ee';
    g.font = 'bold 46px "Gowun Batang", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('一閃', 100, 112);
    // 오른쪽: 천뢰일섬 + 닉네임
    g.textAlign = 'left';
    g.fillStyle = '#ff6b78';
    g.font = 'bold 26px Jua, sans-serif';
    g.fillText('⚔️ 천뢰일섬', 176, 86);
    g.fillStyle = '#ffffff';
    let px = 44;
    g.font = `bold ${px}px Jua, sans-serif`;
    const label = String(nick || '플레이어').slice(0, 12);
    const tw = g.measureText(label).width;
    if (tw > 290) { px = Math.floor((px * 290) / tw); g.font = `bold ${px}px Jua, sans-serif`; }
    g.shadowColor = 'rgba(255,40,65,0.85)'; g.shadowBlur = 16;
    g.fillText(label, 176, 136);
  });
}

// 십자 안광 별빛 텍스처
function getGlintTex() {
  return cachedTex('samurai_glint', () => canvasTex(128, 128, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m * 0.45);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,60,80,0.85)');
    gr.addColorStop(1, 'rgba(255,20,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(m, m, m * 0.94, 3.2, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(m, m, 3.2, m * 0.72, 0, 0, Math.PI * 2); g.fill();
  }));
}

// ── 1호 ⚔️ 천뢰일섬 (광장 10.6초 / 승리 4.5초)
function createSamuraiMyth({ char, scene, mode = 'plaza', nick = '플레이어', extras = [], radius = MYTH_RADIUS, sound = true }) {
  const isWin = mode === 'victory';
  const dur = isWin ? MYTH_DUR.victory : MYTH_DUR.plaza;
  const R = radius;

  // 타임라인 (광장 10.6초 vs 승리 4.5초)
  const T = isWin
    ? { build: 0.35, freeze: 0.7, climax: 1.0, slide: 1.8, click: 2.2, pose: 2.55, fold: 4.5 }
    : { build: 2.0, freeze: 3.7, climax: 4.0, slide: 6.1, click: 7.2, pose: 8.5, fold: 10.0 };

  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownMats = [];
  const ownGeos = [];
  const ownTexs = [];
  const track = (geo, mat) => { if (geo) ownGeos.push(geo); if (mat) ownMats.push(mat); };

  // 1) 4m 수묵·진홍 바닥
  const floorGeo = new THREE.CircleGeometry(R, 40);
  const floorMat = new THREE.MeshBasicMaterial({ map: getSamuraiFloorTex(), transparent: true, opacity: 0, depthWrite: false });
  track(floorGeo, floorMat);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.018;
  root.add(floor);

  // 바닥 충격파 링 (절정 + 납도)
  const ringGeo = new THREE.RingGeometry(0.6, 1.0, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ff3448', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(ringGeo, ringMat);
  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.rotation.x = -Math.PI / 2;
  shockRing.position.y = 0.03;
  root.add(shockRing);

  // 2) 등 뒤 공중 핏빛 보름달 + 대나무 실루엣 (높이 5m 이하)
  const moonGeo = new THREE.PlaneGeometry(3.6, 3.6);
  const moonMat = new THREE.MeshBasicMaterial({ map: getBloodMoonTex(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  track(moonGeo, moonMat);
  const moon = new THREE.Mesh(moonGeo, moonMat);
  moon.position.set(0, 2.75, 2.55); // 주인공 뒤(+z), 윗변 약 4.55m (5m 제한 준수!)
  root.add(moon);

  // 3) 붉은 낙관 '一閃 · 닉네임' (머리 위/보름달 앞 — 승리 카메라는 레터박스 아래로)
  const sealTex = makeSealTex(nick);
  ownTexs.push(sealTex);
  const sealMat = new THREE.SpriteMaterial({ map: sealTex, transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(sealMat);
  const seal = new THREE.Sprite(sealMat);
  const sealW = isWin ? 2.25 : 2.9, sealH = isWin ? 0.96 : 1.25;
  seal.position.set(0, isWin ? 2.12 : 2.68, 0.35);
  seal.scale.set(sealW, sealH, 1);
  root.add(seal);

  // 4) 3D 붓터치 검기 호 3줄 (절정)
  const slashGeo = new THREE.PlaneGeometry(R * 1.95, 0.95);
  ownGeos.push(slashGeo);
  const slashes = [
    { pos: [0, 1.15, -0.35], rot: [0.18, 0.12, 0.42], delay: 0.0 },
    { pos: [0.1, 1.55, -0.1], rot: [-0.12, -0.22, -0.34], delay: 0.14 },
    { pos: [-0.08, 0.95, -0.55], rot: [0.06, 0.08, 0.14], delay: 0.28 },
  ].map((s) => {
    const m = new THREE.MeshBasicMaterial({ map: getSlashArcTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    ownMats.push(m);
    const mesh = new THREE.Mesh(slashGeo, m);
    mesh.position.set(...s.pos);
    mesh.rotation.set(...s.rot);
    root.add(mesh);
    return { mesh, mat: m, delay: s.delay };
  });

  // 5) 단풍잎 56장 (Points 1드로우콜)
  const LEAF_N = 56;
  const leafPos = new Float32Array(LEAF_N * 3);
  const leafSeeds = [];
  for (let i = 0; i < LEAF_N; i++) {
    leafSeeds.push({
      ang: rnd(0, Math.PI * 2),
      rad: rnd(0.55, R * 0.96),
      y: rnd(0.25, 3.9),
      spd: rnd(0.7, 1.9),
      vy: rnd(0.22, 0.55),
      phase: rnd(0, Math.PI * 2),
    });
  }
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leafMat = new THREE.PointsMaterial({ map: getLeafTex(), color: '#ff3444', size: 0.24, transparent: true, opacity: 0, depthWrite: false, alphaTest: 0.05 });
  track(leafGeo, leafMat);
  const leaves = new THREE.Points(leafGeo, leafMat);
  root.add(leaves);

  // 6) 주인공 앞 큰 단풍잎 1장 (정적 → 땅 착지 트리거)
  const heroLeafMat = new THREE.SpriteMaterial({ map: getLeafTex(), color: '#ff4856', transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(heroLeafMat);
  const heroLeaf = new THREE.Sprite(heroLeafMat);
  heroLeaf.scale.set(0.32, 0.32, 1);
  root.add(heroLeaf);

  // 7) 안광 십자 별빛 (캐릭터 얼굴 앞)
  const glintMat = new THREE.SpriteMaterial({ map: getGlintTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  ownMats.push(glintMat);
  const glint = new THREE.Sprite(glintMat);
  glint.scale.set(0.55, 0.55, 1);
  root.add(glint);

  // 8) 조연([🙌 같이 하기])별 지연 베기 호 + 초기 상태 저장
  const extraSlashGeo = new THREE.PlaneGeometry(1.45, 0.34);
  ownGeos.push(extraSlashGeo);
  const extraStates = extras.map((ex, idx) => {
    const hatAt = ex.hatAt;
    const m = new THREE.MeshBasicMaterial({ map: getSlashArcTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    ownMats.push(m);
    const mesh = new THREE.Mesh(extraSlashGeo, m);
    mesh.position.copy(ex.group.position).add(new THREE.Vector3(0, 0.85, 0));
    mesh.rotation.set(0, ex.group.rotation.y, idx % 2 ? 0.52 : -0.48);
    scene.add(mesh);
    return {
      char: ex,
      baseBodyPos: ex.body.position.clone(),
      baseBodyRot: ex.body.rotation.clone(),
      baseHatPos: hatAt ? hatAt.position.clone() : null,
      baseHatRot: hatAt ? hatAt.rotation.clone() : null,
      slashMesh: mesh,
      slashMat: m,
      dir: idx % 2 ? 1 : -1,
      delay: (idx % 3) * 0.05,
    };
  });

  // 주인공 초기 상태 저장
  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const basePaddleVis = char.paddle ? char.paddle.visible : true;
  const basePaddlePos = char.paddle ? char.paddle.position.clone() : null;
  const basePaddleRot = char.paddle ? char.paddle.rotation.clone() : null;

  // 사운드 큐 예약 상태
  const fired = new Set();
  const cue = (name) => {
    if (!sound || fired.has(name)) return;
    fired.add(name);
    playMythEmoteSfx('samurai', name);
  };

  let lastT = 0;

  return {
    id: 'samurai',
    dur,
    tick(t) {
      const dt = Math.max(0, t - lastT);
      lastT = t;
      const done = t >= dur;

      // 사운드 트리거
      if (t >= 0.02) cue('stage');
      if (t >= T.build) cue('build');
      if (t >= T.climax - 0.06) cue('leaf');
      if (t >= T.climax) cue('slash');
      if (t >= T.slide) cue('slide');
      if (t >= T.click) cue('click');
      if (!isWin && extras.length && t >= T.click + 0.14) cue('extrasHit');
      if (!isWin && t >= T.fold) cue('fold');

      // 접힘 계수 (1 → 0)
      const foldK = isWin ? 1 : 1 - ease(lin(t, T.fold, dur));
      const freeze = t >= T.freeze && t < T.climax;

      // 1) 바닥 & 보름달
      const openK = easeOut(lin(t, 0, isWin ? 0.5 : 1.5));
      floor.scale.setScalar(Math.max(0.01, openK * (0.2 + 0.8 * foldK)));
      floor.rotation.z = t * 0.18;
      floorMat.opacity = Math.min(1, openK * 1.15) * foldK;

      const moonK = easeOut(lin(t, isWin ? 0.05 : 0.45, isWin ? 0.55 : 1.8));
      moon.position.y = 2.0 + moonK * 0.85;
      moon.scale.setScalar(0.65 + 0.35 * moonK);
      moonMat.opacity = moonK * (freeze ? 0.42 : 0.94) * foldK;

      // 충격파 링 (절정 & 납도 찰칵)
      const r1 = lin(t, T.climax, T.climax + 0.65);
      const r2 = lin(t, T.click, T.click + 0.65);
      const rAct = r2 > 0 && r2 < 1 ? r2 : r1 > 0 && r1 < 1 ? r1 : 0;
      shockRing.scale.setScalar(0.3 + easeOut(rAct) * R * 1.15);
      ringMat.opacity = rAct > 0 ? (1 - rAct) * 0.9 * foldK : 0;

      // 2) 단풍잎 56장 (정적 구간엔 완전 정지!)
      const leafFade = easeOut(lin(t, 0.15, 0.8)) * foldK;
      leafMat.opacity = leafFade * (freeze ? 0.85 : 0.95);
      const swirlBoost = t >= T.climax && t < T.slide ? 3.2 : t >= T.build && t < T.freeze ? 1.8 : 1.0;
      const arr = leafGeo.attributes.position.array;
      for (let i = 0; i < LEAF_N; i++) {
        const s = leafSeeds[i];
        if (!freeze) {
          s.ang += dt * s.spd * swirlBoost * 0.75;
          s.y -= dt * s.vy * (t >= T.climax ? 1.35 : 0.85);
          if (s.y < 0.12) s.y = 3.85;
        }
        const rr = s.rad * (0.35 + 0.65 * openK);
        arr[i * 3] = Math.cos(s.ang) * rr;
        arr[i * 3 + 1] = s.y + Math.sin(t * 2.2 + s.phase) * 0.08;
        arr[i * 3 + 2] = Math.sin(s.ang) * rr;
      }
      leafGeo.attributes.position.needsUpdate = true;

      // 3) 히어로 단풍잎 1장 (빌드업 낙하 → 정적 공중 정지 → 절정 착지)
      if (t >= T.build * 0.5 && t <= T.climax + 0.25) {
        const dropK = t < T.freeze ? lin(t, T.build * 0.5, T.freeze) * 0.92 : t < T.climax ? 0.92 : 1.0;
        heroLeaf.position.set(Math.sin(dropK * 5) * 0.25, 2.2 * (1 - dropK) + 0.16, -0.78);
        heroLeafMat.opacity = t > T.climax ? 1 - lin(t, T.climax, T.climax + 0.25) : 0.96;
      } else {
        heroLeafMat.opacity = 0;
      }

      // 4) 3연 붓터치 검기 호
      for (const s of slashes) {
        const u = lin(t, T.climax + s.delay, T.climax + s.delay + 0.55);
        if (u > 0 && u < 1) {
          s.mesh.visible = true;
          const sc = 0.4 + easeOut(Math.min(1, u * 2.6)) * 0.95;
          s.mesh.scale.set(sc, 0.7 + (1 - u) * 0.6, 1);
          s.mat.opacity = (u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8) * foldK;
        } else {
          s.mesh.visible = false;
          s.mat.opacity = 0;
        }
      }

      // 5) 붉은 낙관 '一閃 · 닉네임' (절정 직후 쾅 찍힘)
      const sealAt = isWin ? T.click : T.climax + 0.12;
      const sealK = lin(t, sealAt, sealAt + 0.22);
      if (sealK > 0) {
        const pop = 1.35 - 0.35 * easeOut(sealK);
        seal.scale.set(sealW * pop, sealH * pop, 1);
        sealMat.opacity = Math.min(1, sealK * 1.4) * foldK;
      } else {
        sealMat.opacity = 0;
      }

      // 6) 주인공 동작 (웅크림 → 순간이동 잔상 → 등 돌린 납도 → 어깨 너머 시선)
      const crouchK = ease(lin(t, 0, isWin ? 0.35 : 0.9));
      const dashWindow = t >= T.climax && t < T.climax + 0.45;
      const turnK = ease(lin(t, T.climax + 0.45, T.slide));
      const sheatheK = ease(lin(t, T.slide, T.click));
      const lookBackK = ease(lin(t, T.click + 0.15, T.pose));

      char.body.position.copy(basePos);
      char.body.rotation.copy(baseRot);

      if (dashWindow) {
        // 3연 발도 순간이동 잔상 연출
        const step = Math.floor((t - T.climax) / 0.14);
        const offsets = [[-0.55, 0.08, -0.45], [0.62, 0.12, -0.25], [0, 0.04, -0.65]];
        const o = offsets[Math.min(2, step)];
        char.body.position.set(basePos.x + o[0], basePos.y + o[1], basePos.z + o[2]);
        char.body.rotation.set(0.32, step === 1 ? -0.9 : 0.9, step === 1 ? -0.18 : 0.18);
      } else if (t < T.climax) {
        // 낮게 웅크린 발도 대기 자세
        const breathe = freeze ? 0 : Math.sin(t * 4.5) * 0.012;
        char.body.position.y = basePos.y - 0.16 * crouchK + breathe;
        char.body.rotation.x = 0.26 * crouchK;
        char.body.rotation.y = 0.35 * crouchK;
      } else {
        // 등 돌린 납도 → 찰칵 반동 → 어깨 너머 정지
        const clickRecoil = spike(t, T.click, 0.04, 0.18, 0.08);
        const standY = -0.16 * (1 - turnK) - clickRecoil;
        char.body.position.y = basePos.y + standY * foldK;
        char.body.rotation.x = (0.26 * (1 - turnK) - 0.05 * lookBackK) * foldK;
        char.body.rotation.y = (0.35 + (Math.PI * 0.82 - 0.35) * turnK - 0.38 * lookBackK) * foldK;
      }

      // 탁구채를 허리춤 칼처럼 잡기 (팔 있는 옷도 채 위치만 자연스럽게)
      if (char.paddle) {
        char.paddle.visible = !dashWindow;
        if (basePaddlePos && basePaddleRot) {
          const hipK = (t < T.climax ? crouchK : 1 - 0.3 * sheatheK) * foldK;
          char.paddle.position.set(
            THREE.MathUtils.lerp(basePaddlePos.x, -0.24, hipK),
            THREE.MathUtils.lerp(basePaddlePos.y, 0.56 - 0.06 * sheatheK, hipK),
            THREE.MathUtils.lerp(basePaddlePos.z, -0.16 + 0.22 * sheatheK, hipK),
          );
          char.paddle.rotation.set(
            THREE.MathUtils.lerp(basePaddleRot.x, 1.35, hipK),
            THREE.MathUtils.lerp(basePaddleRot.y, 0.45, hipK),
            THREE.MathUtils.lerp(basePaddleRot.z, -0.65, hipK),
          );
        }
      }

      // 눈 번뜩 안광
      const glintAmp = Math.max(
        spike(t, T.build + 0.1, 0.06, 0.28, 1),
        spike(t, T.click + 0.02, 0.04, 0.26, 0.9),
      );
      glintMat.opacity = glintAmp * foldK;
      glint.position.set(char.body.position.x + 0.04, char.body.position.y + 1.18, char.body.position.z - 0.22);
      glint.scale.setScalar(0.32 + glintAmp * 0.45);

      // 7) [🙌 같이 하기] 조연 연출 (대치 → 납도 '찰칵' 직후 지연 베기 + 모자 스르륵 + 털썩!)
      for (const ex of extraStates) {
        const hitAt = T.click + 0.12 + ex.delay;
        const slU = lin(t, hitAt, hitAt + 0.36);
        ex.slashMesh.visible = slU > 0 && slU < 1;
        ex.slashMat.opacity = slU > 0 && slU < 1 ? (1 - slU) * 0.95 : 0;
        ex.slashMesh.scale.setScalar(0.75 + easeOut(slU) * 0.55);

        ex.char.body.position.copy(ex.baseBodyPos);
        ex.char.body.rotation.copy(ex.baseBodyRot);
        if (ex.char.hatAt && ex.baseHatPos && ex.baseHatRot) {
          ex.char.hatAt.position.copy(ex.baseHatPos);
          ex.char.hatAt.rotation.copy(ex.baseHatRot);
        }

        if (t < hitAt) {
          // 긴장한 대치 자세 (살짝 웅크림)
          const readyK = ease(lin(t, 0.4, 1.2));
          ex.char.body.position.y = ex.baseBodyPos.y - 0.08 * readyK;
          ex.char.body.rotation.x = 0.12 * readyK;
        } else {
          // 모자 스르륵 떨어짐 + 털썩 주저앉음 (fold 구간에 원복)
          const hatK = ease(lin(t, hitAt + 0.16, hitAt + 0.56)) * foldK;
          const fallK = easeOut(lin(t, hitAt + 0.34, hitAt + 0.68)) * foldK;
          if (ex.char.hatAt && ex.baseHatPos && ex.baseHatRot) {
            ex.char.hatAt.position.x = ex.baseHatPos.x + ex.dir * 0.36 * hatK;
            ex.char.hatAt.position.y = ex.baseHatPos.y - 0.95 * hatK * hatK;
            ex.char.hatAt.rotation.z = ex.baseHatRot.z - ex.dir * 1.15 * hatK;
          }
          ex.char.body.position.y = ex.baseBodyPos.y - 0.28 * fallK;
          ex.char.body.rotation.x = 0.34 * fallK;
        }
      }

      // 화면 효과 힌트 반환 (광장 25% 어두워짐 / 승리 포즈 임팩트·셰이크)
      const flash = Math.max(
        spike(t, T.climax, 0.02, 0.14, 0.85),
        spike(t, T.climax + 0.14, 0.02, 0.12, 0.7),
        spike(t, T.click, 0.02, 0.18, 0.75),
      );
      const invert = isWin && ((t >= T.climax && t < T.climax + 0.06) || (t >= T.click && t < T.click + 0.05));
      const shake = isWin
        ? Math.max(spike(t, T.climax, 0.02, 0.34, 0.18), spike(t, T.click, 0.02, 0.22, 0.12))
        : 0;
      const dim = (isWin ? 0.52 : 0.26) * easeOut(lin(t, 0, 0.45)) * foldK * (freeze ? 1.35 : 1);

      return { done, flash, invert, shake, dim, freeze };
    },

    clear() {
      scene.remove(root);
      char.body.position.copy(basePos);
      char.body.rotation.copy(baseRot);
      if (char.paddle && basePaddlePos && basePaddleRot) {
        char.paddle.visible = basePaddleVis;
        char.paddle.position.copy(basePaddlePos);
        char.paddle.rotation.copy(basePaddleRot);
      }
      for (const ex of extraStates) {
        scene.remove(ex.slashMesh);
        ex.char.body.position.copy(ex.baseBodyPos);
        ex.char.body.rotation.copy(ex.baseBodyRot);
        if (ex.char.hatAt && ex.baseHatPos && ex.baseHatRot) {
          ex.char.hatAt.position.copy(ex.baseHatPos);
          ex.char.hatAt.rotation.copy(ex.baseHatRot);
        }
      }
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
      ownTexs.forEach((t) => t.dispose());
    },
  };
}

// ── 10초 여운(Afterglow) 발자국 흔적 매니저 (광장 이동 시 발밑 먹물 파문 + 단풍잎)
export function createMythAfterglow(scene, kind = 'samurai') {
  const grp = new THREE.Group();
  scene.add(grp);
  const ringGeo = new THREE.RingGeometry(0.12, 0.34, 24);
  const items = [];
  let lastDrop = -1;

  return {
    spawn(pos, isExtra = false) {
      if (kind !== 'samurai') return;
      const mat = new THREE.MeshBasicMaterial({
        color: isExtra ? '#ff8b94' : '#c8142c',
        transparent: true,
        opacity: isExtra ? 0.45 : 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, 0.025, pos.z);
      grp.add(ring);

      const leafCount = isExtra ? 1 : 3;
      const sprites = [];
      for (let i = 0; i < leafCount; i++) {
        const sm = new THREE.SpriteMaterial({ map: getLeafTex(), color: '#ff3848', transparent: true, opacity: 0.9, depthWrite: false });
        const sp = new THREE.Sprite(sm);
        sp.position.set(pos.x + rnd(-0.22, 0.22), 0.14, pos.z + rnd(-0.22, 0.22));
        sp.scale.setScalar(rnd(0.14, 0.22));
        grp.add(sp);
        sprites.push({ sp, sm, vx: rnd(-0.35, 0.35), vy: rnd(0.45, 0.9), vz: rnd(-0.35, 0.35) });
      }
      items.push({ ring, mat, sprites, age: 0, life: 1.35 });
    },
    tick(dt, pos, t) {
      if (pos && t - lastDrop > 0.24) {
        lastDrop = t;
        this.spawn(pos, false);
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.age += dt;
        const u = it.age / it.life;
        if (u >= 1) {
          grp.remove(it.ring);
          it.mat.dispose();
          for (const s of it.sprites) { grp.remove(s.sp); s.sm.dispose(); }
          items.splice(i, 1);
          continue;
        }
        it.ring.scale.setScalar(1 + u * 2.1);
        it.mat.opacity = (1 - u) * 0.7;
        for (const s of it.sprites) {
          s.sp.position.x += s.vx * dt;
          s.sp.position.y += s.vy * dt;
          s.sp.position.z += s.vz * dt;
          s.vy -= 0.45 * dt;
          s.sm.opacity = 1 - u;
        }
      }
    },
    clear() {
      for (const it of items) {
        grp.remove(it.ring);
        it.mat.dispose();
        for (const s of it.sprites) { grp.remove(s.sp); s.sm.dispose(); }
      }
      items.length = 0;
      scene.remove(grp);
      ringGeo.dispose();
    },
  };
}

// ── 진입점
export function playMythEmote(id, opts) {
  if (id === 'samurai' || id === 'myth_samurai') return createSamuraiMyth(opts);
  return null;
}
