// 🎬 전설 스매시 컷신 (smash.md 4단계 · smash-legend.md, 사용자 확정 12/12): 전설 스매시는 매치 포인트(4점+)·랠리 30회+일 때마다(match.js smashCut), 멈춤 동안(약 3.2초) 짧은 영화 장면.
// 모든 화면(친 사람·받는 사람·관전)이 같은 장면을 보고, 공이 출발하기 0.3초 전에 카메라가 원래 자리로 돌아온다(받는 사람이 대비할 수 있게).
// 보기만 다름: 판정·궤적은 그대로, 멈춤 시간만 match.js SMASH_CUT.
// 🖥️ 노트북(Iris Xe) 대비: 컷신 동안 '전용 무대'(탁구대·관중·배경을 안 그리고 친 사람·공·무대 소품만) — scene.js renderStage.
//   소품은 처음에 한 번 만들어 두고 보였다 숨겼다만 함 · 조명 수·안개는 안 바꿈(바꾸면 재질을 다시 준비해 멈칫) · 배경은 AI 그림(/smash-bg/*.webp) 우선.
//   samurai ⚔️ 천뢰일섬(天雷一閃) — smashCutSamurai.js (사선 눈 컷인 → 핏빛 보름달 무대 → 붓터치 3연베기 → 찰칵)
//   winter ❄️ 이터널 블리자드 — 6각 얼음 마법진 + 다각 수정 빙산 길 질주 → 이중 결정 고리 응축 & 사선 컷인 띠 → '쨍!' 유리 파열 임팩트 프레임 → 얼음 혜성
import * as THREE from 'three';
import { sideSign } from './physics.js';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';
import { createSamuraiCut } from './smashCutSamurai.js';
import { createWesternCut } from './smashCutWestern.js';
import { createBakeryCut } from './smashCutBakery.js';
import { createFishingCut } from './smashCutFishing.js';
import { createNeonCut } from './smashCutNeon.js';
import { createMeteorCut } from './smashCutMeteor.js';
import { createTriangleCut } from './smashCutTriangle.js';
import { createBlackoutCut } from './smashCutBlackout.js';
import { createIncursionCut } from './smashCutIncursion.js';
import { createPrismCut } from './smashCutPrism.js';
import { createCutLine } from './smashLine.js';
import { cutBody } from './motion/cutPose.js';

export const CUT_INFO = {
  winter: { name: '이터널 블리자드', badge: '氷', band: ['#051d3a', '#1b7ec9', '#c8f4ff'] },
  samurai: { name: '⚔️ 천뢰일섬(天雷一閃)', band: ['#2a0a0a', '#b3122a', '#ffe9e0'] }, // 장면은 smashCutSamurai.js
  western: { name: '🤠 하이눈 매그넘', band: ['#220e05', '#c96a1c', '#ffe9a8'] }, // 장면은 smashCutWestern.js
  bakery: { name: '🍳 반숙 후라이 스매시', band: ['#3e1d08', '#ffae24', '#fffdf5'] }, // 장면은 smashCutBakery.js
  fishing: { name: '🎣 고양이 토스 !', band: ['#0a3052', '#38d2e8', '#e6fbff'] }, // 장면은 smashCutFishing.js
  neon: { name: '🌃 네온 러시', band: ['#160730', '#ff38b8', '#42f0ff'] }, // 장면은 smashCutNeon.js
  meteor: { name: '☄️ 별의 심판', band: ['#160528', '#a428ff', '#ff6a22'] }, // 장면은 smashCutMeteor.js
  triangle: { name: '△ 결계 : 삼위일체', band: ['#130528', '#9333ea', '#e9b3ff'] }, // 장면은 smashCutTriangle.js
  blackout: { name: '🤫 블랙아웃', band: ['#050103', '#9e0020', '#ff2448'] }, // 장면은 smashCutBlackout.js
  incursion: { name: '🌀 종말의 인커전', band: ['#031109', '#00b85c', '#00ff7f'] }, // 장면은 smashCutIncursion.js
  prism: { name: '👁️ 파이널 프리즘 버스터', band: ['#18050d', '#ff1e3c', '#ffd84d'] }, // 장면은 smashCutPrism.js
};

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); }; // 살짝 넘쳤다 돌아옴
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
// 번쩍: at에 가장 밝고(앞에서 up초 동안 밝아짐) down초 동안 사라짐
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// ❄️ 시간표 (D = 3.2초, 공 출발 = D, audio.js 타이밍과 일치):
//   0.15 '컷!' → 6각 마법진 + 다각 수정 빙산 길(카메라 로우·더치 앵글 질주)
//   → 1.15 이중 결정 고리·눈보라 소용돌이(사선 컷인 띠 '氷 이터널 블리자드') → 2.05 '쨍!'(흑백 반전 + 유리 파열 금)
//   → 2.15 다각 수정 혜성 → D-0.62 탁구대로 → D-0.3 카메라 원래 자리
const WT = { cut: 0.15, form: 1.15, imp: 2.05, comet: 2.15 };
const PATH_L = 5.2; // 얼음 길 길이(m, 친 사람 뒤쪽으로)
const SPIKES = 7; // 한쪽 크리스탈 빙산 군집 수
const SNOW = 90; // 눈보라 알갱이 수 (점 하나 = 그리기 한 번)

// 6각 눈결정 얼음 마법진 텍스처 (바닥 & 공 둘레 고리 공용)
function iceRuneTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 0, m, m, m);
    bg.addColorStop(0, 'rgba(210,250,255,0.45)');
    bg.addColorStop(0.42, 'rgba(85,205,255,0.28)');
    bg.addColorStop(0.82, 'rgba(40,145,230,0.12)');
    bg.addColorStop(1, 'rgba(20,80,180,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);

    g.strokeStyle = 'rgba(220,252,255,0.92)';
    g.lineCap = 'round';
    // 이중 외곽 원
    g.lineWidth = 4; g.beginPath(); g.arc(m, m, m * 0.88, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2.2; g.strokeStyle = 'rgba(130,230,255,0.8)';
    g.beginPath(); g.arc(m, m, m * 0.8, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(m, m, m * 0.44, 0, Math.PI * 2); g.stroke();

    // 6망성 (삼각형 2개 교차)
    g.strokeStyle = 'rgba(235,252,255,0.95)'; g.lineWidth = 3.5;
    for (const off of [0, Math.PI / 3]) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = off + (i / 3) * Math.PI * 2 - Math.PI / 2;
        const x = m + Math.cos(a) * m * 0.78, y = m + Math.sin(a) * m * 0.78;
        g[i ? 'lineTo' : 'moveTo'](x, y);
      }
      g.stroke();
    }

    // 6갈래 눈결정 가지 + 룬 점
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.moveTo(m, m); g.lineTo(m + dx * m * 0.86, m + dy * m * 0.86); g.stroke();
      for (const r of [0.36, 0.58]) {
        const bx = m + dx * m * r, by = m + dy * m * r;
        for (const s of [-1, 1]) {
          const ba = a + s * 0.65;
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(ba) * 34, by + Math.sin(ba) * 34); g.stroke();
        }
      }
      // 룬 다이아몬드 점
      const rx = m + Math.cos(a + Math.PI / 6) * m * 0.84, ry = m + Math.sin(a + Math.PI / 6) * m * 0.84;
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(rx, ry, 5, 0, Math.PI * 2); g.fill();
    }
  });
}

export function createSmashCut(scene, camera, fx, sfx) {
  const root = new THREE.Group();
  root.visible = false;
  root.userData.noFocus = true;
  scene.add(root);
  let cur = null;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3(), camLook = new THREE.Vector3();

  // ── ❄️ 무대 소품 (한 번만 만듦) ──
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#d8f6ff', emissive: '#22a6e8', emissiveIntensity: 0.45,
    roughness: 0.08, metalness: 0.22, flatShading: true, transparent: true, opacity: 0.9,
  });
  const iceBrightMat = new THREE.MeshStandardMaterial({
    color: '#eefbff', emissive: '#5ae2ff', emissiveIntensity: 0.65,
    roughness: 0.05, metalness: 0.3, flatShading: true, transparent: true, opacity: 0.86,
  });

  // 바닥: 6각 얼음 마법진 (회전하며 빛남)
  const runeTex = iceRuneTex();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 40),
    new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);

  // 얼음 길: 친 사람 뒤에서 발밑까지 (가운데 빛나는 수정 줄 + 균열)
  const pathTex = canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(90,210,255,0)');
    gr.addColorStop(0.14, 'rgba(130,235,255,0.85)');
    gr.addColorStop(0.5, 'rgba(245,253,255,0.98)');
    gr.addColorStop(0.86, 'rgba(130,235,255,0.85)');
    gr.addColorStop(1, 'rgba(90,210,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      const x = rnd(20, w - 20), y = rnd(0, h);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-16, 16), y + rnd(10, 32)); g.stroke();
    }
  });
  const pathGeo = new THREE.PlaneGeometry(1.15, 1);
  pathGeo.translate(0, 0.5, 0); // 한쪽 끝(친 사람 발밑)에서 뒤로 자람
  const path = new THREE.Mesh(pathGeo, new THREE.MeshBasicMaterial({ map: pathTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(path);

  // 다각 수정 빙산 군집 (단순 원뿔 1개 대신 메인 결정 + 서브 결정 2개가 뭉친 크리스탈 클러스터)
  const mainShardGeo = new THREE.ConeGeometry(0.16, 1, 6);
  mainShardGeo.translate(0, 0.5, 0);
  const subShardGeo = new THREE.ConeGeometry(0.09, 0.62, 5);
  subShardGeo.translate(0, 0.31, 0);
  const spikes = [];
  for (let i = 0; i < SPIKES * 2; i++) {
    const g = new THREE.Group();
    const m0 = new THREE.Mesh(mainShardGeo, iceMat);
    const m1 = new THREE.Mesh(subShardGeo, iceBrightMat);
    m1.position.set(0.12, 0, 0.08); m1.rotation.set(0.18, 0.6, -0.35);
    const m2 = new THREE.Mesh(subShardGeo, iceMat);
    m2.position.set(-0.11, 0, -0.07); m2.rotation.set(-0.15, -0.5, 0.32); m2.scale.setScalar(0.8);
    g.add(m0, m1, m2);
    root.add(g);
    spikes.push({ m: g, h: rnd(0.65, 1.35), tilt: rnd(0.16, 0.38), tw: rnd(-0.5, 0.5) });
  }

  // 공 둘레 8방향 수정 결정체 + 이중 회전 3D 얼음 마법진 고리
  const shardGeo = new THREE.OctahedronGeometry(0.032, 0);
  shardGeo.scale(1, 3.8, 1); shardGeo.translate(0, 0.11, 0);
  const crystal = new THREE.Group();
  const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0], [-0.7, -0.7, 0]];
  for (const d of DIRS) {
    const m = new THREE.Mesh(shardGeo, iceBrightMat);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize());
    crystal.add(m);
  }
  root.add(crystal);

  const ringMat = new THREE.MeshBasicMaterial({ map: runeTex, color: '#9cf0ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ring1 = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), ringMat);
  const ring2 = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), ringMat.clone());
  root.add(ring1, ring2);

  // 공 뒤 커다란 눈 결정 · 공 빛 · 다각 얼음 껍질(혜성)
  const flake = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('flake'), color: '#e4f8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(flake);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#7de4ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  root.add(core);
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.068, 1),
    new THREE.MeshStandardMaterial({ color: '#eefbff', emissive: '#42ccff', emissiveIntensity: 0.75, roughness: 0.08, metalness: 0.25, flatShading: true, transparent: true, opacity: 0.82 }),
  );
  root.add(shell);

  // 눈보라: 공 둘레를 돌며 빨려 들어가는 눈송이 (점 하나 = 그리기 한 번)
  const snowPos = new Float32Array(SNOW * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: fxTex('flake'), color: '#ffffff', size: 0.042, transparent: true, depthWrite: false, opacity: 0.94 }));
  snow.frustumCulled = false;
  root.add(snow);
  const flakes = [];
  for (let i = 0; i < SNOW; i++) flakes.push({ a: rnd(0, Math.PI * 2), r: rnd(0.3, 1.35), y: rnd(-0.45, 0.65), w: rnd(2.2, 5.2) });

  // ── 배경: AI 그림(/smash-bg/winter.webp) 우선 로드, 없으면 밤하늘 + 오로라 코드 배경 ──
  let bgTex = null;
  let extTried = false;
  function tryLoadExtBg() {
    if (extTried || typeof Image === 'undefined') return;
    extTried = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      bgTex = tex;
      api.onTex?.(tex);
    };
    img.src = '/smash-bg/winter.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#040b22'); sky.addColorStop(0.55, '#0c2b56'); sky.addColorStop(0.8, '#286ea8'); sky.addColorStop(1, '#bce8ff');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${rnd(0.3, 0.95)})`; const s = rnd(0.6, 2.2); g.fillRect(rnd(0, w), rnd(0, h * 0.6), s, s); }
      g.globalCompositeOperation = 'lighter';
      for (const [y0, col, amp] of [[150, '60,255,190', 60], [200, '80,200,255', 45], [120, '170,120,255', 35]]) {
        for (let x = 0; x < w; x += 3) {
          const y = y0 + Math.sin(x * 0.006 + y0) * amp + Math.sin(x * 0.017) * 14;
          const gr = g.createLinearGradient(0, y - 110, 0, y + 20);
          gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.75, `rgba(${col},0.22)`); gr.addColorStop(1, `rgba(${col},0)`);
          g.fillStyle = gr; g.fillRect(x, y - 110, 3, 130);
        }
      }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#e6f5ff';
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.86 - Math.abs(Math.sin(x * 0.011)) * 70 - Math.sin(x * 0.037) * 14);
      g.lineTo(w, h); g.fill();
    });
    api.onTex?.(bgTex);
    return bgTex;
  }
  // 배경 그림을 화면에 꽉 차게(잘라서) + 천천히 당기기
  function fitBg(tex, zoom, px = 0, py = 0) {
    const ia = tex.image ? tex.image.width / tex.image.height : 16 / 9, sa = camera.aspect || 16 / 9;
    let rx = 1, ry = 1;
    if (sa > ia) ry = ia / sa; else rx = sa / ia;
    rx /= zoom; ry /= zoom;
    tex.repeat.set(rx, ry);
    tex.offset.set((1 - rx) / 2 + px * (1 - rx) / 2, (1 - ry) / 2 + py * (1 - ry) / 2);
  }

  // ── 🌌 전용 무대: scene.js render가 stage가 있으면 그 프레임만 다른 것을 숨기고 그림 ──
  const stageShow = new Set();
  const stageLight = { sky: new THREE.Color(), ground: new THREE.Color(), hi: 1, sun: new THREE.Color(), si: 1, sunPos: new THREE.Vector3(), sunAt: new THREE.Vector3() };
  const topOf = (o) => { while (o && o.parent && o.parent !== scene) o = o.parent; return o; };
  const fallbackBg = new THREE.Color('#0c2b56');
  // light = 그림 파일만 받기(가벼움, 🎒 matchPrep 카운트다운 중) · 아니면 배경 그림까지 준비해서 돌려줌(그래픽 카드에 미리 올리게)
  function preload(kind, light = false) {
    if (kind === 'winter') return light ? tryLoadExtBg() : getBg();
    const m = { samurai: sam, western: west, bakery: bak, fishing: fish, neon, meteor, triangle: tri, blackout: bo, incursion: inc, prism: pri }[kind];
    return m?.preload(light);
  }
  // ⚔️ 천뢰일섬(天雷一閃) · 🤠 하이눈 매그넘 · 🍳 반숙 후라이 · 🎣 고양이 토스 · 🌃 네온 러시 · ☄️ 별의 심판 · △ 결계 : 삼위일체 · 🤫 블랙아웃 · 🌀 종말의 인커전 · 👁️ 파이널 프리즘 버스터
  const cutCtx = { camera, fx, root, setCam: (...a) => setCam(...a), fitBg: (...a) => fitBg(...a), stageShow, stageLight, topOf, onTex: (t) => api.onTex?.(t), getCanvas: () => api.canvas };
  const sam = createSamuraiCut(cutCtx);
  const west = createWesternCut(cutCtx);
  const bak = createBakeryCut(cutCtx);
  const fish = createFishingCut(cutCtx);
  const neon = createNeonCut(cutCtx);
  const meteor = createMeteorCut(cutCtx);
  const tri = createTriangleCut(cutCtx);
  const bo = createBlackoutCut(cutCtx);
  const inc = createIncursionCut(cutCtx);
  const pri = createPrismCut(cutCtx);
  const line = createCutLine(); // 💬 대사 자막 (모든 컷신 공통)

  // ── 화면 위 2D: 영화 띠 · 서리 결정 테두리 · 사선 크리스탈 엠블럼 타이틀 띠 · 유리 파열 금 SVG · 번쩍 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    // 쨍! 순간 화면 전체로 쫙 갈라지는 유리/얼음 파열 SVG
    const shatterPaths = [
      'M 50 50 L 38 36 L 22 28 L 4 12',
      'M 50 50 L 62 34 L 78 24 L 96 8',
      'M 50 50 L 66 56 L 84 64 L 102 78',
      'M 50 50 L 42 66 L 28 78 L 8 96',
      'M 50 50 L 52 28 L 48 10 L 54 -4',
      'M 50 50 L 28 52 L 10 48 L -4 56',
      'M 50 50 L 72 46 L 90 42 L 104 38',
      'M 38 36 L 46 22 M 62 34 L 74 40 M 66 56 L 58 76 M 42 66 L 26 62',
    ].map((d) => `<path d="${d}"/>`).join('');

    ui.innerHTML = `
      <div class="frost" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0) 44%, rgba(120,220,255,.32) 70%, rgba(220,250,255,.88) 100%);box-shadow:inset 0 0 12vh rgba(110,225,255,.65)"></div>
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#040c18;transform-origin:top;box-shadow:0 2px 18px rgba(0,20,50,.6)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#040c18;transform-origin:bottom;box-shadow:0 -2px 18px rgba(0,20,50,.6)"></div>
      </div>
      <!-- 다이아몬드 결정 엠블럼 + 사선 필살기 띠 -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:62%;height:18vh;transform:rotate(-6.5deg);display:flex;align-items:center;justify-content:center;gap:2.4vh;background:linear-gradient(90deg,transparent 4%,#051b38 16%,#0f5c9e 44%,#2db8f0 54%,#051b38 84%,transparent 96%);border-top:.55vh solid #e6fbff;border-bottom:.35vh solid #4ee0ff;box-shadow:0 12px 44px rgba(0,25,60,.65);opacity:0">
        <div style="width:7.2vh;height:7.2vh;border:.45vh solid #b8f6ff;background:linear-gradient(135deg,#42d4ff,#0b4b8a);color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:3.6vh;transform:rotate(45deg);box-shadow:0 0 22px rgba(90,230,255,.95),inset 0 0 10px rgba(255,255,255,.5);flex-shrink:0"><span style="transform:rotate(-45deg);text-shadow:0 2px 8px rgba(0,40,90,.8)">氷</span></div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.8vh,10.5vw);color:#ffffff;letter-spacing:.12em;line-height:1;text-shadow:0 .5vh 0 #05264c,0 0 2.6vh rgba(110,235,255,.98);white-space:nowrap">이터널 블리자드</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#d8f6ff;margin-top:.4vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,20,50,.85)"></div>
        </div>
      </div>
      <!-- 쨍! 유리/얼음 파열 금 SVG -->
      <svg class="shat" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;fill:none;stroke:#ffffff;stroke-width:.65;stroke-linecap:round;filter:drop-shadow(0 0 1px #5ce6ff) drop-shadow(0 0 2.5px #1ea8ff)">${shatterPaths}</svg>
      <div class="flash" style="position:absolute;inset:0;background:#eefaff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children; ui.band = ui.querySelector('.band'); ui.nm = ui.querySelector('.nm'); ui.who = ui.querySelector('.who');
    ui.flash = ui.querySelector('.flash'); ui.frost = ui.querySelector('.frost'); ui.shat = ui.querySelector('.shat');
    return ui;
  }
  function drawUI(c, e, D) {
    const o = overlay();
    if (!o) return;
    o.style.display = 'block';
    const ret = D - 0.62;
    const bk = ease(lin(e, 0, 0.22)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
    o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

    // 필살기 띠: 얼음 결정 응축 동안 빠르고 날카롭게 꽂혔다 빠짐
    const b0 = WT.form + 0.04, b1 = WT.imp - 0.02;
    const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
    o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
    o.band.style.transform = `rotate(-6.5deg) translateX(${(1 - inK) * -115 + outK * 125 + (e - b0) * 4.5}%)`;

    // 유리 파열 금 SVG: WT.imp(2.05 '쨍!') 순간 쫙 터졌다가 서서히 사라짐
    const shOp = e < WT.imp ? 0 : (1 - lin(e, WT.imp + 0.14, ret));
    o.shat.style.opacity = shOp.toFixed(2);
    if (shOp > 0.01) {
      const sc = 0.85 + 0.2 * easeOut(lin(e, WT.imp, WT.imp + 0.07));
      o.shat.style.transform = `scale(${sc.toFixed(3)})`;
    }

    // 번쩍: '컷!' · '쨍!' · 탁구대 복귀
    o.flash.style.opacity = Math.max(
      spike(e, WT.cut, 0.06, 0.18, 0.9),
      spike(e, WT.imp, 0.015, 0.12, 0.7),
      spike(e, WT.comet, 0.02, 0.24, 0.72),
      spike(e, ret, 0.05, 0.2, 0.78),
    ).toFixed(2);

    // 서리 테두리: 얼음이 모일수록 화면 가장자리가 강하게 얼어붙음
    o.frost.style.opacity = ((0.38 * lin(e, WT.cut, WT.form) + 0.62 * lin(e, WT.form, WT.imp)) * (1 - lin(e, ret, D - 0.3))).toFixed(2);

    // 임팩트 프레임 ('쨍!' 순간 두 장 + 순간 줌 펀치)
    const cv = api.canvas;
    if (cv) {
      const imp = e >= WT.imp && e < WT.imp + 0.11 ? (e < WT.imp + 0.055 ? 1 : 2) : 0;
      if (imp !== c.imp) {
        c.imp = imp;
        cv.style.filter = imp === 1 ? 'grayscale(1) invert(1) contrast(3.2)' : imp === 2 ? 'contrast(2.6) saturate(2.2) brightness(1.15)' : '';
        cv.style.transform = imp === 1 ? 'scale(1.045)' : imp === 2 ? 'scale(1.02)' : '';
      }
    }
  }
  function hideUI() {
    if (ui) ui.style.display = 'none';
    if (api.canvas) { api.canvas.style.filter = ''; api.canvas.style.transform = ''; }
    camera.up.set(0, 1, 0);
  }

  // 겨울 소품만 (천뢰일섬(天雷一閃) 소품은 sam이 따로)
  const winterParts = [floor, path, crystal, ring1, ring2, flake, core, shell, snow, ...spikes.map((q) => q.m)];
  function hideAll(c = null) {
    root.visible = false;
    hideUI();
    sam.hide(c);
    west.hide(c);
    bak.hide(c);
    fish.hide(c);
    neon.hide(c);
    meteor.hide(c);
    tri.hide(c);
    bo.hide(c);
    inc.hide(c);
    pri.hide(c);
  }

  // ── 카메라 (원래 카메라 위치에서 섞어 들어갔다 나옴) ──
  function setCam(pos, look, fov, k) {
    if (k <= 0) return;
    if (camera.aspect < 1) fov = Math.min(80, fov * (1 + 0.6 * (1 - camera.aspect))); // 세로 화면(휴대폰)은 넓게
    camera.getWorldDirection(tmpC);
    camLook.copy(camera.position).addScaledVector(tmpC, 2);
    camera.position.lerp(pos, k);
    camLook.lerp(look, k);
    camera.lookAt(camLook);
    const tf = camera.fov + (fov - camera.fov) * k;
    if (Math.abs(camera.fov - tf) > 0.01) { camera.fov = tf; camera.updateProjectionMatrix(); }
  }
  // 얼음 길 장면에서 카메라가 친 사람 뒤 몇 m에 있나 (길을 타고 미끄러져 옴)
  const camDist = (e) => PATH_L + 0.35 - (PATH_L - 1.5) * ease(lin(e, WT.cut, WT.form));
  // f = 공이 날아갈 쪽(z 부호), sx = 탁구대 안쪽(x 부호), ch = 친 사람 발 자리, p = 공
  function camWinter(c, e, D) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    const ret = D - 0.62;
    if (e < WT.cut) { // '컷!' 직전: 공 쪽으로 확 당김
      camera.up.set(0, 1, 0);
      setCam(tmpA.set(p[0] + sx * 0.5, p[1] + 0.25, p[2] + f * 0.7), tmpB.set(p[0], p[1], p[2]), 38, ease(e / WT.cut) * 0.65);
    } else if (e < WT.form) { // 얼음 길을 타고 낮게 더치 앵글로 급가속 질주
      const k = ease(lin(e, WT.cut, WT.form));
      camera.up.set(sx * (0.1 - 0.06 * k), 1, 0).normalize();
      tmpA.set(ch.x + sx * (0.16 * k), 0.34 + 0.22 * k, ch.z - f * camDist(e));
      tmpB.set(ch.x * 0.5 + p[0] * 0.5, 0.48 + 0.44 * k, ch.z * 0.5 + p[2] * 0.5);
      setCam(tmpA, tmpB, 62 - 16 * k, 1);
    } else if (e < ret) { // 앞 아래에서 공과 친 사람을 올려다보며 역동적으로 선회 + '쨍!' 펀치 줌
      const k = ease(lin(e, WT.form, ret));
      const punch = spike(e, WT.imp, 0.02, 0.2, 1);
      camera.up.set(sx * (-0.07 * (1 - k)), 1, 0).normalize();
      const lx = ch.x * 0.38 + p[0] * 0.62, ly = 0.92 * 0.38 + p[1] * 0.62 + 0.05, lz = ch.z * 0.38 + p[2] * 0.62;
      const an = 1.15 - 0.58 * k, dist = 1.88 - 0.45 * k;
      tmpA.set(lx + sx * Math.sin(an) * dist, ly - 0.26 + 0.12 * k, lz + f * Math.cos(an) * dist);
      setCam(tmpA, tmpB.set(lx, ly, lz), 43 - 9 * k - 4 * punch, 1);
    } else { // 탁구대로 돌아옴 (출발 0.3초 전 완전 복구)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tmpA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tmpB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * c.shake * 0.06; camera.position.y += (Math.random() - 0.5) * c.shake * 0.06; camera.lookAt(camLook); }
    c.shake *= 0.84;
  }

  // ── ❄️ 장면 움직임 ──
  function winter(c, e, D, dt, ball) {
    const { f, p } = c;
    const ch = c.char.group.position;
    const ret = D - 0.62;
    const onStage = e >= WT.cut && e < ret;

    // 무대: 친 사람 · 공 · 소품만, 수정 빙하 협곡 오로라 배경, 에메랄드·시안 차가운 빛
    if (onStage && c.cam) {
      stageShow.clear();
      stageShow.add(topOf(c.char.group)); stageShow.add(topOf(ball)); stageShow.add(root);
      const bg = getBg();
      if (bg) fitBg(bg, 1.04 + 0.14 * lin(e, WT.cut, ret), 0.1 * Math.sin(e * 0.6), -0.15);
      stageLight.sky.set('#c4f4ff'); stageLight.ground.set('#38a8e8'); stageLight.hi = 1.75 + 0.55 * lin(e, WT.form, WT.imp);
      stageLight.sun.set('#e8fdff'); stageLight.si = 2.6;
      stageLight.sunPos.set(ch.x + 0.8, 3, ch.z - f * 3); stageLight.sunAt.set(ch.x, 0.8, ch.z);
      c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
    } else c.stage = null;

    // 바닥 6각 얼음 마법진 (회전 + 빛남)
    floor.visible = path.visible = onStage;
    floor.position.set(ch.x, 0.003, ch.z);
    floor.rotation.z = e * 0.65;
    floor.scale.setScalar(0.35 + 0.72 * easeOut(lin(e, WT.cut, WT.cut + 0.35)));
    floor.material.opacity = 0.85 + 0.15 * Math.sin(e * 12);

    // 얼음 길: 카메라 앞에서 친 사람 발밑 쪽으로 쭉 깔려 나감
    const dCam = camDist(e), front = Math.max(0, dCam - 2.2 - 1.2 * lin(e, WT.cut, WT.cut + 0.3));
    path.position.set(ch.x, 0.005, ch.z - f * front);
    path.rotation.set(-Math.PI / 2, 0, f > 0 ? Math.PI : 0);
    path.scale.set(1, Math.max(0.001, PATH_L + 1 - front), 1);

    // 다각 수정 빙산 군집: 깔리는 끝이 지나가면 양옆에서 연쇄 폭발하듯 솟음
    for (let i = 0; i < spikes.length; i++) {
      const s = spikes[i], j = i % SPIKES, side = i < SPIKES ? 1 : -1;
      const along = PATH_L * (1 - (j + 0.5) / SPIKES) - 0.4;
      const k = back((along + 0.38 - front) / 0.42);
      s.m.visible = onStage && k > 0.01;
      s.m.position.set(ch.x + side * (0.82 + 0.12 * (j % 2)), 0, ch.z - f * along);
      s.m.rotation.set(0, s.tw, side * s.tilt);
      s.m.scale.set(0.95 + 0.15 * k, s.h * k, 0.95 + 0.15 * k);
    }

    // 공 둘레: 8방향 수정 결정 + 이중 회전 얼음 마법진 고리 → '쨍!' → 다각 수정 혜성
    const form = ease(lin(e, WT.form - 0.1, WT.imp));
    const comet = e >= WT.comet;
    crystal.visible = onStage && form > 0.01 && !comet;
    crystal.position.set(p[0], p[1], p[2]);
    crystal.scale.setScalar(Math.max(0.001, 0.78 * form * (1 + 0.07 * Math.sin(e * 44) * form)));
    crystal.rotation.y += dt * (0.8 + 3.2 * form); crystal.rotation.x += dt * 0.6;

    // 이중 회전 마법진 고리 (공 주위를 감싸며 가속 회전)
    const rVis = onStage && form > 0.02 && e < WT.comet + 0.25;
    ring1.visible = ring2.visible = rVis;
    if (rVis) {
      const fadeR = comet ? 1 - lin(e, WT.comet, WT.comet + 0.25) : 1;
      ring1.position.set(p[0], p[1], p[2]); ring2.position.set(p[0], p[1], p[2]);
      ring1.lookAt(camera.position); ring2.lookAt(camera.position);
      ring1.rotateZ(e * (1.5 + 3.5 * form));
      ring2.rotateZ(-e * (2.2 + 4.5 * form));
      const sc1 = (0.35 + 0.8 * easeOut(form)) * (comet ? 1 + 0.5 * lin(e, WT.comet, WT.comet + 0.25) : 1);
      ring1.scale.setScalar(sc1); ring2.scale.setScalar(sc1 * 0.74);
      ring1.material.opacity = (0.75 * form * fadeR);
      ring2.material.opacity = (0.85 * form * fadeR);
    }

    flake.visible = onStage && form > 0.01;
    flake.position.set(p[0], p[1], p[2]);
    flake.scale.setScalar((comet ? 0.6 * (1 - lin(e, WT.comet, WT.comet + 0.3)) + 0.001 : 0.1 + 0.32 * form));
    flake.material.rotation = e * 1.1;
    flake.material.opacity = comet ? 0.85 * (1 - lin(e, WT.comet, WT.comet + 0.3)) : 0.35 + 0.45 * form;

    shell.visible = comet && e < D;
    shell.position.set(p[0], p[1], p[2]);
    shell.rotation.y += dt * 3.8; shell.rotation.z += dt * 2.5;
    shell.scale.setScalar(back(lin(e, WT.comet, WT.comet + 0.18)) * (1 + 0.07 * Math.sin(e * 34)));

    core.visible = e > WT.cut;
    core.position.set(p[0], p[1], p[2]);
    core.scale.setScalar((comet ? 0.5 : 0.12 + 0.3 * form) * (1 + 0.14 * Math.sin(e * 28)));

    // 눈보라 소용돌이: 길이 깔리는 동안 시작해 결정 응축 때 공으로 강하게 빨려 듦
    const sk = onStage ? lin(e, WT.cut + 0.15, WT.form) : 0;
    snow.visible = sk > 0;
    if (snow.visible) {
      const pull = lin(e, WT.form, WT.imp);
      for (let i = 0; i < SNOW; i++) {
        const q = flakes[i];
        q.a += q.w * dt * (1.2 + 2.6 * pull);
        q.r -= dt * (0.28 + 1.9 * pull) * q.r;
        q.y *= 1 - dt * 1.6 * pull;
        if (q.r < 0.07) { q.r = rnd(0.75, 1.35); q.y = rnd(-0.45, 0.65); }
        snowPos[i * 3] = p[0] + Math.cos(q.a) * q.r;
        snowPos[i * 3 + 1] = p[1] + q.y;
        snowPos[i * 3 + 2] = p[2] + Math.sin(q.a) * q.r;
      }
      snowGeo.attributes.position.needsUpdate = true;
      snow.material.opacity = 0.94 * sk * (comet ? 1 - lin(e, WT.comet, WT.comet + 0.22) : 1);
    }

    // '쨍!' 순간: 강한 흔들림 + 얼음 수정 파편·눈 결정·이중 고리 폭발
    if (e >= WT.imp && !c.burst) {
      c.burst = true; c.shake = 1.45;
      fx.hit((emit) => {
        emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 6.8, life: 0.36, speed: 0, up: 0, add: true });
        emit({ tex: 'ring', n: 1, color: '#42dcff', size: 0.06, grow: 5.2, life: 0.48, speed: 0, up: 0, add: true, wait: 0.04 });
        emit({ tex: 'flake', n: 16, color: ['#ffffff', '#c4f4ff', '#5ae0ff'], size: 0.048, grow: 0.85, life: 0.72, speed: 2.8, up: 0.45, g: 1, drag: 2.1, add: true, spin: 5 });
        emit({ tex: 'star4', n: 14, color: ['#ffffff', '#9ef0ff'], size: 0.06, grow: 0.55, life: 0.44, speed: 3.4, up: 0.35, drag: 2.8, add: true, spin: 9 });
      }, p, 2, f);
    }
  }

  const api = {
    canvas: null, // 임팩트 프레임용 (scene.js가 renderer.domElement를 넣음)
    get active() { return !!cur; },
    // 🌌 전용 무대 (있으면 scene.js render가 이것만 그림) { bg: 배경 텍스처|색, show: 보일 scene 바로 아래 물체들, light }
    get stage() { return cur?.stage || null; },
    preload, // 경기 시작 때 장착한 전설 연출의 그림을 미리 준비 (game.js)
    // kind: 'winter'|'samurai', t·t0: 친 시각·출발 시각(경기 시계), char: 친 사람 캐릭터, label: '닉네임 · 칭호'
    start(kind, { t, t0, from, side, char, mate = null, label, now }) {
      if (!CUT_INFO[kind]) return;
      preload(kind);
      if (cur) this.stop();
      cur = { kind, t, t0, D: t0 - t, from, side, char, mate, f: -sideSign(side), sx: from[0] >= 0 ? -1 : 1, p: from, shake: 0, burst: false, imp: 0, stage: null, cam: true };
      root.visible = true;
      for (const m of winterParts) m.visible = false;
      line.start(kind);
      if (kind === 'samurai') { sam.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'western') { west.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'bakery') { bak.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'fishing') { fish.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'neon') { neon.start(cur, label); sfx?.(kind, from, now - t, t0 - t, char?.paddleModel?.userData.pair === kind); return; }
      if (kind === 'meteor') { meteor.start(cur, label); sfx?.(kind, from, now - t, t0 - t, char?.paddleModel?.userData.pair === kind); return; }
      if (kind === 'triangle') { tri.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'blackout') { bo.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'incursion') { inc.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      if (kind === 'prism') { pri.start(cur, label); sfx?.(kind, from, now - t, t0 - t); return; }
      for (const q of flakes) { q.r = rnd(0.3, 1.35); q.y = rnd(-0.45, 0.65); }
      const o = overlay();
      if (o) {
        o.nm.textContent = CUT_INFO[kind].name;
        o.who.textContent = label || '';
      }
      sfx?.(kind, from, now - t, t0 - t); // 장면 소리 예약 (지난 부분은 건너뜀)
    },
    // 매 프레임 (game.update, 카메라 다음). 컷신 카메라는 cam = true일 때만 (관전 '자유 시점'은 안 건드림)
    frame(now, dt, ball, cam = true) {
      if (!cur) return;
      const c = cur;
      const e = now - c.t, D = c.D;
      if (e >= D + 0.05 || e < -0.5) { this.stop(); return; }
      c.cam = cam;
      line.frame(e, D);
      if (c.char) cutBody(c, c.char, e, D); // 🦴 몸동작 (허리 뼈대)
      if (c.kind === 'triangle' && c.mate) cutBody(c, c.mate, e, D);
      if (c.kind === 'samurai') { sam.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'western') { west.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'bakery') { bak.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'fishing') { fish.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'neon') { neon.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'meteor') { meteor.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'triangle') { tri.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'blackout') { bo.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'incursion') { inc.frame(c, e, D, dt, ball); return; }
      if (c.kind === 'prism') { pri.frame(c, e, D, dt, ball); return; }
      winter(c, e, D, dt, ball);
      if (cam) camWinter(c, e, D);
      drawUI(c, e, D);
    },
    stop() { const c = cur; cur = null; line.stop(); hideAll(c); },
  };
  hideAll();
  return api;
}
