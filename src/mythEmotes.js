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
  { id: 'winter', key: 'myth_winter', name: '이터널 블리자드', emo: '❄️', ready: true },
  { id: 'meteor', key: 'myth_meteor', name: '별의 심판', emo: '☄️', ready: true },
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

// 기존 스매시 컷신 AI 배경 (/smash-bg/<id>.webp) 공용 로드 + 화면 비율 맞춤(fitBg)
const bgTexCache = new Map();
function getSmashBgTex(kind) {
  if (bgTexCache.has(kind)) return bgTexCache.get(kind);
  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const img = new Image();
  img.onload = () => {
    tex.image = img;
    tex.needsUpdate = true;
    tex.userData.ready = true;
  };
  img.src = `/smash-bg/${kind}.webp`;
  bgTexCache.set(kind, tex);
  return tex;
}

function fitBg(tex, camera, zoom = 1.04, px = 0, py = 0) {
  if (!tex?.userData?.ready) return;
  const ia = tex.image ? tex.image.width / tex.image.height : 16 / 9;
  const sa = camera?.aspect || 16 / 9;
  let rx = 1, ry = 1;
  if (sa > ia) ry = ia / sa; else rx = sa / ia;
  rx /= zoom; ry /= zoom;
  tex.repeat.set(rx, ry);
  tex.offset.set((1 - rx) / 2 + px * (1 - rx) / 2, (1 - ry) / 2 + py * (1 - ry) / 2);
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
function createSamuraiMyth({ char, scene, camera = null, mode = 'plaza', nick = '플레이어', extras = [], radius = MYTH_RADIUS, sound = true }) {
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

  // 2) 기존 스매시 연출 배경 이미지 (/smash-bg/samurai.webp) — 카메라 구도와 무관하게 화면에 꽉 차게 표시
  const bgTex = getSmashBgTex('samurai');
  const prevBg = scene.background;
  let bgApplied = false;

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

      // 1) 바닥 & 기존 스매시 배경 (/smash-bg/samurai.webp — 어떤 카메라 구도에서 봐도 화면에 꽉 차게!)
      const openK = easeOut(lin(t, 0, isWin ? 0.5 : 1.5));
      floor.scale.setScalar(Math.max(0.01, openK * (0.2 + 0.8 * foldK)));
      floor.rotation.z = t * 0.18;
      floorMat.opacity = Math.min(1, openK * 1.15) * foldK;

      const bgActive = foldK > 0.08 && !done;
      if (bgActive && bgTex.userData.ready) {
        if (!bgApplied) { scene.background = bgTex; bgApplied = true; }
        const bgZoom = 1.04 + 0.12 * lin(t, 0, T.fold);
        fitBg(bgTex, camera, bgZoom, 0.06 * Math.sin(t * 0.55), -0.05);
      } else if (bgApplied && !bgActive) {
        scene.background = prevBg;
        bgApplied = false;
      }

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

      return { done, flash, invert, shake, dim, freeze, bgActive };
    },

    clear() {
      if (bgApplied) { scene.background = prevBg; bgApplied = false; }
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

// ── 2호 ❄️ 이터널 블리자드 공용 텍스처 (smashCut.js 6각 눈결정 마법진 + 눈송이 재사용)
function getIceRuneTex() {
  return cachedTex('winter_rune', () => canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 0, m, m, m);
    bg.addColorStop(0, 'rgba(210,250,255,0.52)');
    bg.addColorStop(0.42, 'rgba(85,205,255,0.34)');
    bg.addColorStop(0.82, 'rgba(40,145,230,0.16)');
    bg.addColorStop(1, 'rgba(20,80,180,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(225,252,255,0.95)'; g.lineCap = 'round';
    g.lineWidth = 4; g.beginPath(); g.arc(m, m, m * 0.88, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2.4; g.strokeStyle = 'rgba(130,230,255,0.85)';
    g.beginPath(); g.arc(m, m, m * 0.78, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(m, m, m * 0.44, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(235,252,255,0.96)'; g.lineWidth = 3.5;
    for (const off of [0, Math.PI / 3]) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = off + (i / 3) * Math.PI * 2 - Math.PI / 2;
        const x = m + Math.cos(a) * m * 0.78, y = m + Math.sin(a) * m * 0.78;
        g[i ? 'lineTo' : 'moveTo'](x, y);
      }
      g.stroke();
    }
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      g.beginPath(); g.moveTo(m + dx * m * 0.14, m + dy * m * 0.14); g.lineTo(m + dx * m * 0.86, m + dy * m * 0.86); g.stroke();
    }
  }));
}

function getSnowTex() {
  return cachedTex('winter_snow', () => canvasTex(64, 64, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m * 0.48);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.55, 'rgba(195,242,255,0.85)');
    gr.addColorStop(1, 'rgba(140,220,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  }));
}

function makeBadgeTex({ badge, title, nick, c1, c2, stroke, glow }) {
  return canvasTex(512, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(20, 0, w - 20, 0);
    gr.addColorStop(0, 'rgba(8,14,28,0)');
    gr.addColorStop(0.14, 'rgba(8,14,28,0.84)');
    gr.addColorStop(0.86, 'rgba(8,14,28,0.84)');
    gr.addColorStop(1, 'rgba(8,14,28,0)');
    g.fillStyle = gr; g.fillRect(16, 42, w - 32, 136);
    g.strokeStyle = stroke; g.lineWidth = 5;
    g.strokeRect(46, 56, 108, 108);
    g.fillStyle = c1; g.fillRect(52, 62, 96, 96);
    g.fillStyle = '#ffffff';
    g.font = 'bold 48px "Gowun Batang", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(badge, 100, 112);
    g.textAlign = 'left';
    g.fillStyle = c2;
    g.font = 'bold 26px Jua, sans-serif';
    g.fillText(title, 176, 86);
    g.fillStyle = '#ffffff';
    let px = 44; g.font = `bold ${px}px Jua, sans-serif`;
    const label = String(nick || '플레이어').slice(0, 12);
    const tw = g.measureText(label).width;
    if (tw > 290) { px = Math.floor((px * 290) / tw); g.font = `bold ${px}px Jua, sans-serif`; }
    g.shadowColor = glow; g.shadowBlur = 16;
    g.fillText(label, 176, 136);
  });
}

// ── 2호 ❄️ 이터널 블리자드 (광장 10.6초 / 승리 4.5초)
function createWinterMyth({ char, scene, camera = null, mode = 'plaza', nick = '플레이어', extras = [], radius = MYTH_RADIUS, sound = true }) {
  const isWin = mode === 'victory';
  const dur = isWin ? MYTH_DUR.victory : MYTH_DUR.plaza;
  const R = radius;
  const T = isWin
    ? { build: 0.35, freeze: 0.7, climax: 1.0, shatter: 2.3, pose: 2.6, fold: 4.5 }
    : { build: 2.0, freeze: 3.7, climax: 4.0, shatter: 7.2, pose: 8.5, fold: 10.0 };

  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownMats = [], ownGeos = [], ownTexs = [];
  const track = (geo, mat) => { if (geo) ownGeos.push(geo); if (mat) ownMats.push(mat); };

  // 1) 4m 6각 얼음 마법진 바닥
  const floorGeo = new THREE.CircleGeometry(R, 40);
  const floorMat = new THREE.MeshBasicMaterial({ map: getIceRuneTex(), transparent: true, opacity: 0, depthWrite: false });
  track(floorGeo, floorMat);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02;
  root.add(floor);

  // 충격파 링
  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#8ef0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(ringGeo, ringMat);
  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.rotation.x = -Math.PI / 2; shockRing.position.y = 0.035;
  root.add(shockRing);

  // 2) 하늘 교체 (/smash-bg/winter.webp)
  const bgTex = getSmashBgTex('winter');
  const prevBg = scene.background;
  let bgApplied = false;

  // 3) 외곽 다각 수정 빙산 가시 12개
  const spikeGeo = new THREE.ConeGeometry(0.42, 1.65, 6);
  spikeGeo.translate(0, 0.825, 0);
  const spikeMat = new THREE.MeshLambertMaterial({ color: '#7ce4ff', emissive: '#1e78b8', emissiveIntensity: 0.45, transparent: true, opacity: 0.88, flatShading: true });
  track(spikeGeo, spikeMat);
  const spikes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const m = new THREE.Mesh(spikeGeo, spikeMat);
    const rr = R * (0.86 + (i % 2) * 0.09);
    m.position.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    m.rotation.set((i % 2 ? 0.18 : -0.14) * Math.sin(a), a, (i % 2 ? -0.18 : 0.14) * Math.cos(a));
    m.scale.set(0.01, 0.01, 0.01);
    root.add(m);
    spikes.push({ mesh: m, h: 0.78 + (i % 3) * 0.32, delay: i * 0.09 });
  }

  // 4) 주인공 발밑 수정 빙하 기단 (절정 시 상승)
  const daisGeo = new THREE.CylinderGeometry(0.72, 1.05, 0.56, 7);
  daisGeo.translate(0, 0.28, 0);
  const daisMat = new THREE.MeshLambertMaterial({ color: '#aef4ff', emissive: '#2090d8', emissiveIntensity: 0.42, transparent: true, opacity: 0.92, flatShading: true });
  track(daisGeo, daisMat);
  const dais = new THREE.Mesh(daisGeo, daisMat);
  dais.scale.set(1, 0.01, 1);
  dais.visible = false;
  root.add(dais);

  // 5) 이중 얼음 결정 고리 (응축)
  const auraGeo = new THREE.RingGeometry(0.85, 1.35, 36);
  const auraMat1 = new THREE.MeshBasicMaterial({ map: getIceRuneTex(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const auraMat2 = auraMat1.clone();
  track(auraGeo, auraMat1); ownMats.push(auraMat2);
  const aura1 = new THREE.Mesh(auraGeo, auraMat1);
  const aura2 = new THREE.Mesh(auraGeo, auraMat2);
  aura1.position.y = 1.15; aura2.position.y = 1.15;
  aura1.rotation.x = Math.PI * 0.38; aura2.rotation.x = -Math.PI * 0.38;
  root.add(aura1, aura2);

  // 6) '氷 · 닉네임' 문장
  const sealTex = makeBadgeTex({ badge: '氷', title: '❄️ 이터널 블리자드', nick, c1: 'rgba(20,126,210,0.92)', c2: '#8ef0ff', stroke: '#7ce4ff', glow: 'rgba(80,220,255,0.9)' });
  ownTexs.push(sealTex);
  const sealMat = new THREE.SpriteMaterial({ map: sealTex, transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(sealMat);
  const seal = new THREE.Sprite(sealMat);
  const sealW = isWin ? 2.25 : 2.9, sealH = isWin ? 0.96 : 1.25;
  seal.position.set(0, isWin ? 2.35 : 2.95, 0.25);
  seal.scale.set(sealW, sealH, 1);
  root.add(seal);

  // 7) 눈보라 90송이 (Points 1드로우콜)
  const SNOW_N = 90;
  const snowPos = new Float32Array(SNOW_N * 3);
  const snowSeeds = Array.from({ length: SNOW_N }, () => ({
    ang: rnd(0, Math.PI * 2), rad: rnd(0.45, R * 1.05), y: rnd(0.2, 4.1), spd: rnd(1.0, 2.3), vy: rnd(0.28, 0.68),
  }));
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({ map: getSnowTex(), color: '#e6fbff', size: 0.22, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  track(snowGeo, snowMat);
  root.add(new THREE.Points(snowGeo, snowMat));

  // 8) [🙌 같이 하기] 조연 7각 반투명 수정 얼음 덩어리
  const prisonGeo = new THREE.CylinderGeometry(0.42, 0.5, 1.48, 7);
  prisonGeo.translate(0, 0.74, 0);
  ownGeos.push(prisonGeo);
  const extraStates = extras.map((ex, idx) => {
    const pm = new THREE.MeshLambertMaterial({ color: '#9cf4ff', emissive: '#1e88d8', emissiveIntensity: 0.4, transparent: true, opacity: 0.62, flatShading: true });
    ownMats.push(pm);
    const prison = new THREE.Mesh(prisonGeo, pm);
    prison.position.copy(ex.group.position);
    prison.visible = false;
    scene.add(prison);
    return { char: ex, basePos: ex.body.position.clone(), baseRot: ex.body.rotation.clone(), prison, pm, phase: idx * 0.7 };
  });

  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const fired = new Set();
  const cue = (n) => { if (!sound || fired.has(n)) return; fired.add(n); playMythEmoteSfx('winter', n); };
  let lastT = 0;

  return {
    id: 'winter',
    dur,
    tick(t) {
      const dt = Math.max(0, t - lastT); lastT = t;
      const done = t >= dur;

      if (t >= 0.02) cue('stage');
      if (t >= T.build) cue('build');
      if (t >= T.climax) cue('climax');
      if (!isWin && extras.length && t >= T.shatter - 0.44) cue('shatter');
      if (!isWin && t >= T.fold) cue('fold');

      const foldK = isWin ? 1 : 1 - ease(lin(t, T.fold, dur));
      const freeze = t >= T.freeze && t < T.climax;
      const openK = easeOut(lin(t, 0, isWin ? 0.5 : 1.4));

      // 하늘 교체 (winter.webp)
      const bgActive = foldK > 0.08 && !done;
      if (bgActive && bgTex.userData.ready) {
        if (!bgApplied) { scene.background = bgTex; bgApplied = true; }
        fitBg(bgTex, camera, 1.04 + 0.12 * lin(t, 0, T.fold), 0.07 * Math.sin(t * 0.55), -0.06);
      } else if (bgApplied && !bgActive) {
        scene.background = prevBg; bgApplied = false;
      }

      // 바닥 & 빙산 가시
      floor.scale.setScalar(Math.max(0.01, openK * (0.2 + 0.8 * foldK)));
      floor.rotation.z = -t * 0.24;
      floorMat.opacity = Math.min(1, openK * 1.15) * foldK;

      for (const s of spikes) {
        const sk = easeOut(lin(t, isWin ? s.delay * 0.25 : s.delay, (isWin ? s.delay * 0.25 : s.delay) + 0.35)) * foldK;
        s.mesh.scale.set(Math.max(0.01, sk), Math.max(0.01, sk * s.h), Math.max(0.01, sk));
      }

      // 충격파 링
      const r1 = lin(t, T.climax, T.climax + 0.65);
      shockRing.scale.setScalar(0.3 + easeOut(r1) * R * 1.18);
      ringMat.opacity = r1 > 0 && r1 < 1 ? (1 - r1) * 0.92 * foldK : 0;

      // 이중 결정 고리
      const auraK = easeOut(lin(t, T.build * 0.7, T.freeze)) * (1 - lin(t, T.climax, T.climax + 0.45)) * foldK;
      auraMat1.opacity = auraK * 0.85; auraMat2.opacity = auraK * 0.7;
      if (!freeze) { aura1.rotation.z += dt * 3.8; aura2.rotation.z -= dt * 3.2; }
      const aSc = 0.7 + 0.6 * auraK;
      aura1.scale.setScalar(aSc); aura2.scale.setScalar(aSc * 1.15);

      // 수정 빙하 기단 상승
      const daisK = easeOut(lin(t, T.climax, T.climax + 0.35)) * foldK;
      dais.visible = daisK > 0.01;
      dais.scale.set(0.8 + 0.2 * daisK, Math.max(0.01, daisK), 0.8 + 0.2 * daisK);

      // 눈보라 90송이
      snowMat.opacity = easeOut(lin(t, 0.1, 0.7)) * foldK * 0.92;
      const swirl = t >= T.climax && t < T.shatter ? 2.6 : t >= T.build && t < T.freeze ? 3.4 : 1.1;
      const arr = snowGeo.attributes.position.array;
      for (let i = 0; i < SNOW_N; i++) {
        const s = snowSeeds[i];
        if (!freeze) {
          s.ang += dt * s.spd * swirl;
          s.y -= dt * s.vy;
          if (s.y < 0.1) s.y = 4.0;
        }
        const pull = t >= T.build && t < T.climax ? 0.62 : 1.0;
        const rr = s.rad * pull * (0.35 + 0.65 * openK);
        arr[i * 3] = Math.cos(s.ang) * rr;
        arr[i * 3 + 1] = s.y;
        arr[i * 3 + 2] = Math.sin(s.ang) * rr;
      }
      snowGeo.attributes.position.needsUpdate = true;

      // '氷 · 닉네임' 문장
      const sealK = lin(t, T.climax + 0.08, T.climax + 0.3);
      if (sealK > 0) {
        const pop = 1.32 - 0.32 * easeOut(sealK);
        seal.scale.set(sealW * pop, sealH * pop, 1);
        sealMat.opacity = Math.min(1, sealK * 1.4) * foldK;
      } else sealMat.opacity = 0;

      // 주인공 동작 (부유 응축 → 수정 기단 위 군림)
      char.body.position.copy(basePos);
      char.body.rotation.copy(baseRot);
      const floatK = ease(lin(t, T.build, T.freeze));
      if (t < T.climax) {
        char.body.position.y = basePos.y + 0.38 * floatK + (freeze ? 0 : Math.sin(t * 5) * 0.025 * floatK);
        char.body.rotation.x = -0.14 * floatK;
      } else {
        const standH = 0.56 * daisK;
        char.body.position.y = basePos.y + standH;
        char.body.rotation.x = -0.06 * foldK;
        char.body.rotation.y = Math.sin(t * 1.2) * 0.08 * foldK;
      }

      // 조연: 추위에 떨기 → 절정 7각 수정 얼음 덩어리 갇힘 → 와장창 파열 후 환호
      for (const ex of extraStates) {
        ex.char.body.position.copy(ex.basePos);
        ex.char.body.rotation.copy(ex.baseRot);
        if (t < T.climax) {
          const shiver = t >= T.build * 0.7 ? Math.sin(t * 42 + ex.phase) * 0.03 : 0;
          ex.char.body.position.x = ex.basePos.x + shiver;
          ex.prison.visible = false;
        } else if (t < T.shatter) {
          const pk = easeOut(lin(t, T.climax, T.climax + 0.25));
          ex.prison.visible = true;
          ex.prison.scale.set(1, Math.max(0.01, pk), 1);
          const vib = lin(t, T.climax + 0.6, T.shatter) * 0.04;
          ex.prison.position.x = ex.char.group.position.x + Math.sin(t * 55 + ex.phase) * vib;
          ex.char.body.position.x = ex.basePos.x + Math.sin(t * 55 + ex.phase) * vib;
        } else {
          ex.prison.visible = false;
          const hop = Math.abs(Math.sin((t - T.shatter) * 8 + ex.phase)) * 0.14 * foldK;
          ex.char.body.position.y = ex.basePos.y + hop;
        }
      }

      const flash = spike(t, T.climax, 0.02, 0.22, 0.9);
      const invert = isWin && t >= T.climax && t < T.climax + 0.07;
      const shake = isWin ? spike(t, T.climax, 0.02, 0.3, 0.16) : 0;
      const dim = (isWin ? 0.35 : 0.22) * easeOut(lin(t, 0, 0.45)) * foldK * (freeze ? 1.35 : 1);
      return { done, flash, invert, shake, dim, freeze, bgActive };
    },
    clear() {
      if (bgApplied) { scene.background = prevBg; bgApplied = false; }
      scene.remove(root);
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      for (const ex of extraStates) {
        scene.remove(ex.prison);
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
      }
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
      ownTexs.forEach((t) => t.dispose());
    },
  };
}

// ── 3호 ☄️ 별의 심판 공용 텍스처 (smashCutMeteor.js 붉은 균열 암반 재사용)
function getTitanFloorTex() {
  return cachedTex('meteor_floor', () => canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(116,44,38,0.94)');
    gr.addColorStop(0.5, 'rgba(72,26,38,0.88)');
    gr.addColorStop(0.84, 'rgba(38,14,34,0.45)');
    gr.addColorStop(1, 'rgba(22,8,26,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 22; i++) {
      let x = 75 + ((i * 53) % (w - 150)), y = 75 + ((i * 89) % (w - 150));
      g.strokeStyle = i % 3 === 0 ? 'rgba(198,90,255,0.62)' : 'rgba(28,8,18,0.58)';
      g.lineWidth = i % 3 === 0 ? 3 : 3.2;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += ((i + k * 7) % 5 - 2) * 20; y += ((i * 3 + k) % 5 - 2) * 20; g.lineTo(x, y); }
      g.stroke();
    }
  }));
}

// ── 3호 ☄️ 별의 심판 (광장 10.6초 / 승리 4.5초)
function createMeteorMyth({ char, scene, camera = null, mode = 'plaza', nick = '플레이어', extras = [], radius = MYTH_RADIUS, sound = true }) {
  const isWin = mode === 'victory';
  const dur = isWin ? MYTH_DUR.victory : MYTH_DUR.plaza;
  const R = radius;
  const T = isWin
    ? { build: 0.35, freeze: 0.7, climax: 1.0, reign: 2.0, fold: 4.5 }
    : { build: 2.0, freeze: 3.7, climax: 4.0, reign: 6.5, fold: 10.0 };

  const root = new THREE.Group();
  root.position.copy(char.group.position);
  root.rotation.copy(char.group.rotation);
  scene.add(root);

  const ownMats = [], ownGeos = [], ownTexs = [];
  const track = (geo, mat) => { if (geo) ownGeos.push(geo); if (mat) ownMats.push(mat); };

  // 1) 4m 붉은 균열 암반 바닥
  const floorGeo = new THREE.CircleGeometry(R, 40);
  const floorMat = new THREE.MeshBasicMaterial({ map: getTitanFloorTex(), transparent: true, opacity: 0, depthWrite: false });
  track(floorGeo, floorMat);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02;
  root.add(floor);

  // 보라·화염 2중 충격파 링
  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ff6a22', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(ringGeo, ringMat);
  const shockRing = new THREE.Mesh(ringGeo, ringMat);
  shockRing.rotation.x = -Math.PI / 2; shockRing.position.y = 0.035;
  root.add(shockRing);

  // 2) 하늘 교체 (/smash-bg/meteor.webp)
  const bgTex = getSmashBgTex('meteor');
  const prevBg = scene.background;
  let bgApplied = false;

  // 3) 머리 위(높이 3.9m, 5m 제한 준수) 거대 3D 흑요석/용암 위성 + 보라 식(Eclipse) 고리
  const moonGrp = new THREE.Group();
  moonGrp.position.set(0, isWin ? 3.2 : 3.9, 1.35);
  root.add(moonGrp);
  const moonGeo = new THREE.IcosahedronGeometry(isWin ? 0.92 : 1.05, 2);
  const moonMat = new THREE.MeshStandardMaterial({ color: '#ff3412', emissive: '#9412ff', emissiveIntensity: 1.15, roughness: 0.4, metalness: 0.15, flatShading: true });
  track(moonGeo, moonMat);
  const moon = new THREE.Mesh(moonGeo, moonMat);
  moonGrp.add(moon);
  const eRingGeo = new THREE.RingGeometry(1.22, 1.56, 40);
  const eRingMat = new THREE.MeshBasicMaterial({ color: '#c44dff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(eRingGeo, eRingMat);
  const eRing = new THREE.Mesh(eRingGeo, eRingMat);
  eRing.rotation.x = Math.PI * 0.36;
  moonGrp.add(eRing);

  // 4) 하늘을 향한 보라 에너지 광선
  const beamGeo = new THREE.CylinderGeometry(0.14, 0.34, 3.6, 14, 1, true);
  beamGeo.translate(0, 1.8, 0);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#c84bff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  track(beamGeo, beamMat);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 0.9, 0.3);
  beam.rotation.x = 0.28;
  root.add(beam);

  // 5) 3D 암석 파편 18개 (무중력 부유 → 화염 운석우 낙하 → 군림 시 4개 공전)
  const chunkGeo = new THREE.DodecahedronGeometry(0.22, 0);
  const chunkMat = new THREE.MeshStandardMaterial({ color: '#45222b', emissive: '#ff5514', emissiveIntensity: 0.65, roughness: 0.7, flatShading: true });
  track(chunkGeo, chunkMat);
  const chunks = Array.from({ length: 18 }, (_, i) => {
    const m = new THREE.Mesh(chunkGeo, chunkMat);
    const ang = (i / 18) * Math.PI * 2;
    const rad = 1.45 + (i % 4) * 0.62;
    m.scale.setScalar(0.65 + (i % 3) * 0.45);
    m.visible = false;
    root.add(m);
    return { mesh: m, ang, rad, y0: 2.3 + (i % 5) * 0.45, delay: (i % 6) * 0.08, orbit: i < 4 };
  });

  // 6) '심판 · 닉네임' 보라 성흔
  const sealTex = makeBadgeTex({ badge: '審判', title: '☄️ 별의 심판', nick, c1: 'rgba(130,24,210,0.92)', c2: '#ff8f4d', stroke: '#c44dff', glow: 'rgba(180,60,255,0.9)' });
  ownTexs.push(sealTex);
  const sealMat = new THREE.SpriteMaterial({ map: sealTex, transparent: true, opacity: 0, depthWrite: false });
  ownMats.push(sealMat);
  const seal = new THREE.Sprite(sealMat);
  const sealW = isWin ? 2.25 : 2.9, sealH = isWin ? 0.96 : 1.25;
  seal.position.set(0, isWin ? 2.2 : 2.75, 0.25);
  seal.scale.set(sealW, sealH, 1);
  root.add(seal);

  // 7) [🙌 같이 하기] 조연: 무중력 부유 → 중력 풀려 쿵 착지 + 털썩
  const extraStates = extras.map((ex, idx) => ({
    char: ex, basePos: ex.body.position.clone(), baseRot: ex.body.rotation.clone(), phase: idx * 0.9, lift: 0.36 + (idx % 3) * 0.14,
  }));

  const basePos = char.body.position.clone();
  const baseRot = char.body.rotation.clone();
  const fired = new Set();
  const cue = (n) => { if (!sound || fired.has(n)) return; fired.add(n); playMythEmoteSfx('meteor', n); };
  let lastT = 0;

  return {
    id: 'meteor',
    dur,
    tick(t) {
      const dt = Math.max(0, t - lastT); lastT = t;
      const done = t >= dur;

      if (t >= 0.02) cue('stage');
      if (t >= T.build) cue('build');
      if (t >= T.climax) cue('climax');
      if (!isWin && t >= T.reign) cue('aftershock');
      if (!isWin && t >= T.fold) cue('fold');

      const foldK = isWin ? 1 : 1 - ease(lin(t, T.fold, dur));
      const freeze = t >= T.freeze && t < T.climax;
      const openK = easeOut(lin(t, 0, isWin ? 0.5 : 1.4));

      // 하늘 교체 (meteor.webp)
      const bgActive = foldK > 0.08 && !done;
      if (bgActive && bgTex.userData.ready) {
        if (!bgApplied) { scene.background = bgTex; bgApplied = true; }
        fitBg(bgTex, camera, 1.04 + 0.12 * lin(t, 0, T.fold), 0.05 * Math.sin(t * 0.5), -0.05);
      } else if (bgApplied && !bgActive) {
        scene.background = prevBg; bgApplied = false;
      }

      // 붉은 균열 바닥
      floor.scale.setScalar(Math.max(0.01, openK * (0.2 + 0.8 * foldK)));
      floorMat.opacity = Math.min(1, openK * 1.15) * foldK;

      // 거대 위성 + 식 고리
      const mK = easeOut(lin(t, isWin ? 0.05 : 0.3, isWin ? 0.5 : 1.6)) * foldK;
      moonGrp.visible = mK > 0.01;
      const vib = t >= T.build && t < T.freeze ? Math.sin(t * 48) * 0.06 : 0;
      moonGrp.position.x = vib;
      moonGrp.scale.setScalar(Math.max(0.01, mK));
      if (!freeze) { moon.rotation.y += dt * 0.45; eRing.rotation.z -= dt * 1.4; }
      eRingMat.opacity = mK * 0.82;

      // 보라 에너지 광선 (빌드업 동안만)
      const bOn = t >= T.build && t < T.freeze;
      beam.visible = bOn;
      beamMat.opacity = bOn ? (0.55 + 0.25 * Math.sin(t * 28)) * foldK : 0;

      // 충격파 링
      const r1 = lin(t, T.climax + 0.12, T.climax + 0.85);
      shockRing.scale.setScalar(0.3 + easeOut(r1) * R * 1.22);
      ringMat.opacity = r1 > 0 && r1 < 1 ? (1 - r1) * 0.92 * foldK : 0;

      // 암석 파편 18개
      chunkMat.emissiveIntensity = t >= T.climax && t < T.reign ? 1.85 : 0.65;
      for (const c of chunks) {
        if (t < T.build) { c.mesh.visible = false; continue; }
        c.mesh.visible = foldK > 0.02;
        if (t < T.climax) {
          const fk = easeOut(lin(t, T.build, T.freeze));
          const ang = c.ang + (freeze ? 0 : t * 0.45);
          c.mesh.position.set(Math.cos(ang) * c.rad * fk, c.y0 + Math.sin(t * 3 + c.ang) * 0.12, Math.sin(ang) * c.rad * fk);
          if (!freeze) { c.mesh.rotation.x += dt * 1.4; c.mesh.rotation.y += dt * 1.1; }
        } else if (t < T.reign) {
          const fall = ease(lin(t, T.climax + c.delay, T.climax + c.delay + 0.55));
          const ang = c.ang + T.climax * 0.45;
          c.mesh.position.set(Math.cos(ang) * c.rad, THREE.MathUtils.lerp(c.y0, 0.15, fall), Math.sin(ang) * c.rad);
          c.mesh.rotation.x += dt * 6; c.mesh.rotation.y += dt * 4;
        } else if (c.orbit) {
          const ang = c.ang + t * 2.1;
          c.mesh.position.set(Math.cos(ang) * 0.95, 0.95 + Math.sin(t * 2.6 + c.ang) * 0.15, Math.sin(ang) * 0.95);
          c.mesh.rotation.y += dt * 2.5;
        } else {
          c.mesh.visible = false;
        }
      }

      // '심판 · 닉네임' 성흔
      const sealK = lin(t, T.climax + 0.15, T.climax + 0.38);
      if (sealK > 0) {
        const pop = 1.32 - 0.32 * easeOut(sealK);
        seal.scale.set(sealW * pop, sealH * pop, 1);
        sealMat.opacity = Math.min(1, sealK * 1.4) * foldK;
      } else sealMat.opacity = 0;

      // 주인공 동작 (보라 보석 치켜듦 → 아래로 끌어내리기 → 0.35m 공중 부양 군림)
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      if (t < T.climax) {
        const upK = ease(lin(t, 0, T.build));
        char.body.rotation.x = -0.16 * upK;
      } else if (t < T.reign) {
        const slamK = spike(t, T.climax + 0.15, 0.1, 0.35, 1);
        char.body.rotation.x = 0.28 * slamK;
        char.body.position.y = basePos.y - 0.12 * slamK;
      } else {
        const hoverK = ease(lin(t, T.reign, T.reign + 0.5)) * foldK;
        char.body.position.y = basePos.y + (0.36 + Math.sin(t * 3.2) * 0.04) * hoverK;
        char.body.rotation.x = -0.08 * hoverK;
      }

      // 조연: 무중력 부유 → 쿵 착지 + 털썩 → 환호
      for (const ex of extraStates) {
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
        if (t >= T.build && t < T.climax) {
          const lk = ease(lin(t, T.build, T.build + 0.7));
          ex.char.body.position.y = ex.basePos.y + ex.lift * lk + (freeze ? 0 : Math.sin(t * 4.5 + ex.phase) * 0.06);
          ex.char.body.rotation.z = Math.sin(t * 5 + ex.phase) * 0.22 * lk;
        } else if (t >= T.climax && t < T.reign) {
          const drop = easeOut(lin(t, T.climax, T.climax + 0.24));
          ex.char.body.position.y = ex.basePos.y + ex.lift * (1 - drop) - 0.22 * drop;
          ex.char.body.rotation.x = 0.32 * drop;
        } else if (t >= T.reign) {
          const hop = Math.abs(Math.sin((t - T.reign) * 6 + ex.phase)) * 0.1 * foldK;
          ex.char.body.position.y = ex.basePos.y + hop;
        }
      }

      const flash = Math.max(spike(t, T.climax + 0.12, 0.02, 0.2, 0.85), spike(t, T.climax + 0.35, 0.02, 0.18, 0.65));
      const invert = isWin && t >= T.climax + 0.1 && t < T.climax + 0.17;
      const shake = isWin ? spike(t, T.climax + 0.12, 0.02, 0.42, 0.22) : 0;
      const dim = (isWin ? 0.38 : 0.24) * easeOut(lin(t, 0, 0.45)) * foldK * (freeze ? 1.35 : 1);
      return { done, flash, invert, shake, dim, freeze, bgActive };
    },
    clear() {
      if (bgApplied) { scene.background = prevBg; bgApplied = false; }
      scene.remove(root);
      char.body.position.copy(basePos); char.body.rotation.copy(baseRot);
      for (const ex of extraStates) {
        ex.char.body.position.copy(ex.basePos); ex.char.body.rotation.copy(ex.baseRot);
      }
      ownGeos.forEach((g) => g.dispose());
      ownMats.forEach((m) => m.dispose());
      ownTexs.forEach((t) => t.dispose());
    },
  };
}

// ── 10초 여운(Afterglow) 발자국 흔적 매니저 (테마별: 천뢰일섬 먹물+단풍 / 블리자드 서리+눈송이 / 별의심판 균열+공전 돌)
export function createMythAfterglow(scene, kind = 'samurai') {
  const grp = new THREE.Group();
  scene.add(grp);
  const ringGeo = new THREE.RingGeometry(0.12, 0.34, 24);
  const items = [];
  let lastDrop = -1;

  // 별의 심판 전용: 발목 주위 공전 돌조각 2개
  let orbitRocks = null;
  let rockGeo = null, rockMat = null;
  if (kind === 'meteor') {
    rockGeo = new THREE.DodecahedronGeometry(0.11, 0);
    rockMat = new THREE.MeshStandardMaterial({ color: '#45222b', emissive: '#a82cff', emissiveIntensity: 0.9, flatShading: true });
    orbitRocks = [new THREE.Mesh(rockGeo, rockMat), new THREE.Mesh(rockGeo, rockMat)];
    orbitRocks.forEach((m) => grp.add(m));
  }

  return {
    spawn(pos, isExtra = false) {
      const color = kind === 'winter' ? '#8ef0ff' : kind === 'meteor' ? '#c44dff' : (isExtra ? '#ff8b94' : '#c8142c');
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: isExtra ? 0.45 : 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, 0.025, pos.z);
      grp.add(ring);

      const count = isExtra ? 1 : 3;
      const sprites = [];
      const tex = kind === 'samurai' ? getLeafTex() : getSnowTex();
      const spColor = kind === 'winter' ? '#d6f8ff' : kind === 'meteor' ? '#ff7433' : '#ff3848';
      for (let i = 0; i < count; i++) {
        const sm = new THREE.SpriteMaterial({ map: tex, color: spColor, transparent: true, opacity: 0.9, depthWrite: false });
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
      if (orbitRocks && pos) {
        orbitRocks.forEach((m, i) => {
          const a = t * 3.2 + i * Math.PI;
          m.position.set(pos.x + Math.cos(a) * 0.52, 0.32 + Math.sin(t * 4 + i) * 0.08, pos.z + Math.sin(a) * 0.52);
          m.rotation.y += dt * 3;
        });
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.age += dt;
        const u = it.age / it.life;
        if (u >= 1) {
          grp.remove(it.ring); it.mat.dispose();
          for (const s of it.sprites) { grp.remove(s.sp); s.sm.dispose(); }
          items.splice(i, 1);
          continue;
        }
        it.ring.scale.setScalar(1 + u * 2.1);
        it.mat.opacity = (1 - u) * 0.7;
        for (const s of it.sprites) {
          s.sp.position.x += s.vx * dt; s.sp.position.y += s.vy * dt; s.sp.position.z += s.vz * dt;
          s.vy -= 0.45 * dt; s.sm.opacity = 1 - u;
        }
      }
    },
    clear() {
      for (const it of items) {
        grp.remove(it.ring); it.mat.dispose();
        for (const s of it.sprites) { grp.remove(s.sp); s.sm.dispose(); }
      }
      items.length = 0;
      scene.remove(grp);
      ringGeo.dispose();
      rockGeo?.dispose();
      rockMat?.dispose();
    },
  };
}

// ── 진입점
export function playMythEmote(id, opts) {
  if (id === 'samurai' || id === 'myth_samurai') return createSamuraiMyth(opts);
  if (id === 'winter' || id === 'myth_winter') return createWinterMyth(opts);
  if (id === 'meteor' || id === 'myth_meteor') return createMeteorMyth(opts);
  return null;
}
