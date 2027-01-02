// ⚔️ 신화 감정표현 2: 천뢰일섬 : 납도 (myth_samurai)
// - 천뢰일섬 승리 에필로그: 유연 검객 자세·납도 스냅 · 수묵 핏빛 황혼 · 시네마 레터박스 · 시간차 베기 & 풀썩 주저앉음 · 스튜디오 리버브 사운드
import * as THREE from 'three';
import {
  clamp, lerp, lin, ease, easeOut, easeIn, easeInOut, spike,
  spring, evalKeys, fovKick,
} from './stage.js';
import { canvasTex } from '../util.js';
import { katanaPlaza, KATANA_GRIP, katanaVictory, PLAZA_CUT } from '../mythPaddles.js';
import { plazaPair } from './plazaPair.js';

const LEAF_COUNT = 56;
const PLAZA_LEAVES = 32;
const CLICK_T = 2.80; // '찰칵!' 납도 임팩트 시점

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// 결정적 의사난수 (스크럽 안전)
const hash = (i) => {
  const x = Math.sin(i * 91.7 + 173.3) * 43758.5453;
  return x - Math.floor(x);
};

/* ───────────── 키프레임 테이블 (승자 검객 납도 모션 & 패자 시간차 붕괴 & 시네마틱 컷 카메라) ───────────── */
const WINNER_KEYS = [
  // 긴장된 낮은 검객 자세 (측면·비틀림)
  { t: 0.0,           fwd: 0.22,  side: -0.06, twist: -0.45, squash: 0.88, gaze: 0.55, rotY: 2.02, headX: 0.06,  headY: 0.22,  headZ: -0.04 },
  { t: 1.35,          fwd: 0.24,  side: -0.07, twist: -0.48, squash: 0.87, gaze: 0.65, rotY: 2.05, headX: 0.08,  headY: 0.18,  headZ: -0.04, how: 'io' },
  // 천천히 칼집으로 끌어당기며 꼬임 응축
  { t: CLICK_T - 0.06, fwd: 0.28, side: -0.09, twist: -0.58, squash: 0.84, gaze: 0.72, rotY: 2.08, headX: 0.12,  headY: 0.12,  headZ: -0.05, how: 'inout' },
  // '찰칵!' 순간 허리가 날카롭게 풀리며 냉정하게 카메라 응시
  { t: CLICK_T + 0.10, fwd: -0.08, side: 0.06, twist: 0.18,  squash: 1.04, gaze: 0.92, rotY: 2.26, headX: -0.06, headY: -0.14, headZ: 0.03,  how: 'out' },
  // 고요한 잔심(殘心) 자세로 전환
  { t: 4.15,          fwd: -0.05, side: 0.05,  twist: 0.12,  squash: 1.02, gaze: 0.90, rotY: 2.84, headX: -0.04, headY: -0.05, headZ: 0.02,  how: 'io' },
  { t: 6.00,          fwd: -0.04, side: 0.05,  twist: 0.10,  squash: 1.02, gaze: 0.90, rotY: 2.86, headX: -0.04, headY: -0.04, headZ: 0.02,  how: 'io' },
];

const LOSER_KEYS = [
  // '찰칵!' 직전까지 경직된 공포(살짝 뒤로 젖힘)
  { t: 0.0,           fwd: -0.16, squash: 1.04, dy: 0.0,   headX: -0.12, headZ: 0.0 },
  { t: CLICK_T - 0.02, fwd: -0.20, squash: 1.06, dy: 0.0,  headX: -0.15, headZ: 0.0,  how: 'io' },
  // '찰칵!' 순간 시간차 참격에 격렬히 뒤로 젖혀짐
  { t: CLICK_T + 0.14, fwd: -0.46, squash: 1.14, dy: 0.06, headX: -0.38, headZ: 0.12, how: 'out' },
  // 무릎이 꺾이며 앞으로 풀썩 주저앉음
  { t: CLICK_T + 0.64, fwd: 0.85,  squash: 0.65, dy: -0.26, headX: 0.42, headZ: -0.10, how: 'in' },
  { t: CLICK_T + 0.88, fwd: 0.78,  squash: 0.68, dy: -0.24, headX: 0.36, headZ: -0.08, how: 'out' },
  { t: 6.00,          fwd: 0.82,  squash: 0.66, dy: -0.25, headX: 0.38, headZ: -0.06, how: 'io' },
];

// 시네마틱 하드 컷 카메라 테이블 (0.005초 간격으로 하드 컷 연출)
const CAM_KEYS = [
  // 컷 1: 고요한 황혼 여운 (로우 앵글 사선)
  { t: 0.0,            pos: [1.62,  0.72, 2.38], look: [0.05,  0.92,  0.0],  fov: 44, roll: -0.04 },
  { t: 1.095,          pos: [1.38,  0.82, 2.15], look: [0.08,  0.95,  0.08], fov: 42, roll: -0.035, how: 'io' },
  // 컷 2: 타이트 측면 납도 클로즈업
  { t: 1.10,           pos: [1.28,  1.02, 1.08], look: [0.14,  0.96,  0.32], fov: 32, roll: 0.02,  how: 'lin' },
  { t: CLICK_T + 0.245, pos: [0.96, 0.98, 0.84], look: [0.14,  0.92,  0.34], fov: 27, roll: 0.02,  how: 'io' },
  // 컷 3: 승자 전경 + 등 뒤 패자 붕괴 투샷
  { t: CLICK_T + 0.25, pos: [-0.52, 1.14, 2.95], look: [-0.08, 0.88, -0.45], fov: 40, roll: 0.0,   how: 'lin' },
  { t: 4.00,           pos: [0.0,   1.18, 3.28], look: [-0.04, 0.90, -0.40], fov: 42, roll: 0.0,   how: 'out' },
  // 컷 4: 고요한 달밤 와이드 풀백
  { t: 6.00,           pos: [0.28,  1.38, 4.15], look: [-0.08, 0.95, -0.35], fov: 46, roll: 0.0,   how: 'out' },
];

// ⚔️ 짝 탁구채(칼)일 때: 컷 2에서 물러나 앞모습·칼날 전체·훑는 손이 다 보이게
const CAM_KEYS_KATANA = [
  ...CAM_KEYS.slice(0, 2),
  { t: 1.10,           pos: [1.62,  0.98, 1.72], look: [0.10,  0.84,  0.30], fov: 38, roll: 0.03,  how: 'lin' },
  { t: CLICK_T + 0.245, pos: [1.34, 0.95, 1.52], look: [0.10,  0.84,  0.30], fov: 33, roll: 0.03,  how: 'io' },
  ...CAM_KEYS.slice(4),
];

/* ───────────── 절차적 텍스처 (수묵·단풍·검기·어지럼) ───────────── */
function makeInkFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const cx = w / 2, cy = w / 2;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, cx);
    gr.addColorStop(0, 'rgba(72,14,22,0.95)');
    gr.addColorStop(0.45, 'rgba(26,6,13,0.92)');
    gr.addColorStop(0.82, 'rgba(10,3,8,0.68)');
    gr.addColorStop(1, 'rgba(8,2,6,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);

    g.lineCap = 'round';
    g.strokeStyle = 'rgba(220,38,52,0.52)';
    g.lineWidth = 11;
    g.beginPath(); g.arc(cx, cy, w * 0.30, 0.25, Math.PI * 1.86); g.stroke();
    g.strokeStyle = 'rgba(255,210,190,0.28)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, w * 0.36, 0.85, Math.PI * 2.45); g.stroke();

    g.fillStyle = 'rgba(6,2,5,0.7)';
    for (let i = 0; i < 90; i++) {
      const a = hash(i * 3 + 1) * Math.PI * 2;
      const r = 34 + hash(i * 3 + 2) * (w * 0.41);
      const sz = 2 + hash(i * 3 + 3) * 5;
      g.beginPath();
      g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, sz, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeLeafTex() {
  return canvasTex(64, 64, (g, w) => {
    g.translate(w / 2, w / 2 + 4);
    g.fillStyle = '#ffffff';
    g.beginPath();
    const pts = [
      [0, -27], [6, -12], [21, -15], [12, -3], [25, 5], [10, 9],
      [14, 19], [2, 13], [0, 22], [-2, 13], [-14, 19], [-10, 9],
      [-25, 5], [-12, -3], [-21, -15], [-6, -12],
    ];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  });
}

function makeSlashArcTex() {
  return canvasTex(512, 128, (g, w, h) => {
    const cy = h * 0.5;
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,24,42,0)');
    gr.addColorStop(0.18, 'rgba(255,36,54,0.88)');
    gr.addColorStop(0.5, 'rgba(255,150,128,1)');
    gr.addColorStop(0.82, 'rgba(255,36,54,0.88)');
    gr.addColorStop(1, 'rgba(255,24,42,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(12, cy + 16);
    g.quadraticCurveTo(w * 0.5, cy - 42, w - 12, cy + 12);
    g.quadraticCurveTo(w * 0.5, cy - 8, 12, cy + 16);
    g.fill();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(38, cy + 8);
    g.quadraticCurveTo(w * 0.5, cy - 26, w - 38, cy + 6);
    g.quadraticCurveTo(w * 0.5, cy - 11, 38, cy + 8);
    g.fill();
  });
}

function makeRingTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,48,62,0.92)';
    g.lineWidth = 10;
    g.beginPath(); g.arc(m, m, m * 0.78, 0.12, Math.PI * 1.55); g.stroke();
    g.strokeStyle = 'rgba(255,240,226,0.9)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, m * 0.68, Math.PI * 0.55, Math.PI * 1.95); g.stroke();
  });
}

function makeDizzyTex() {
  return canvasTex(128, 128, (g, w, h) => {
    const cx = w * 0.44, cy = h * 0.52;
    g.strokeStyle = '#fff5d6';
    g.lineWidth = 6.5;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 54; i++) {
      const a = i * 0.34;
      const r = 3 + i * 0.62;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();

    const sx = w * 0.82, sy = h * 0.36;
    g.fillStyle = '#7ad8ff';
    g.strokeStyle = '#14263c';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(sx, sy - 16);
    g.quadraticCurveTo(sx + 13, sy + 4, sx, sy + 16);
    g.quadraticCurveTo(sx - 13, sy + 4, sx, sy - 16);
    g.closePath();
    g.fill();
    g.stroke();
  });
}

/* ───────────── 모듈 정의 ───────────── */
export const samurai = {
  id: 'myth_samurai',
  name: '천뢰일섬 : 납도',
  emo: '⚔️',
  theme: 'samurai',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#2a0a0a', '#b3122a', '#ffe9e0'],

  playVictory(ctx) {
    // 1) 수묵·핏빛 달밤 황혼 조명 (역광 림라이트)
    const withKatana = ctx.winner?.paddleModel?.userData.pair === 'samurai';
    ctx.setLight({
      sky: new THREE.Color('#7a2232'),
      ground: new THREE.Color('#14050b'),
      hi: 1.28,
      sun: new THREE.Color('#ffa28c'),
      si: 1.95,
      sunPos: withKatana ? new THREE.Vector3(2.6, 3.4, 4.0) : new THREE.Vector3(-1.8, 5.2, -5.0), // 칼은 앞에서 비춰야 보임
      sunAt: new THREE.Vector3(0, 0.9, 0),
    });

    const floorTex = makeInkFloorTex();
    const leafTex = makeLeafTex();
    const slashTex = makeSlashArcTex();
    const ringTex = makeRingTex();
    const dizzyTex = makeDizzyTex();

    // 2) 수묵 바닥
    const floor = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 40),
      new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }),
    ));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;

    // 3) 공중에 남은 잔영 검기 리본 4개 ('찰칵!' 순간 흩어짐)
    const slashMat = new THREE.MeshBasicMaterial({
      map: slashTex,
      color: '#ff4252',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.85,
    });
    const slashGeo = new THREE.PlaneGeometry(2.2, 0.42);
    const lingeringSpecs = [
      { pos: [-0.9, 1.45, -1.1], rot: [0.15, 0.3, 0.42] },
      { pos: [1.05, 1.15, -1.35], rot: [-0.1, -0.25, -0.52] },
      { pos: [0.1, 1.75, -1.7], rot: [0.05, 0.08, 0.14] },
      { pos: [-0.45, 0.85, -1.6], rot: [0.2, 0.18, -0.28] },
    ];
    const lingering = lingeringSpecs.map((s) => {
      const m = ctx.add(new THREE.Mesh(slashGeo, slashMat));
      m.position.set(...s.pos);
      m.rotation.set(...s.rot);
      return m;
    });

    // 4) '찰칵!' 순간 승자 허리에서 퍼지는 붉은 천뢰 충격파 고리
    const shockMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: '#ff4d58',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0,
    });
    const shockRing = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), shockMat));
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.set(0, 0.08, 0.35);

    const flashRing = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 28), new THREE.MeshBasicMaterial({
      color: '#fff2ec',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0,
    })));
    flashRing.position.set(-0.22, 0.68, 0.32);

    // 5) 패자들 (승자 등 뒤 z = -1.72)
    const hitSlashGeo = new THREE.PlaneGeometry(1.45, 0.26);
    const loserSlots = ctx.losers.map((char, i) => {
      const sx = ctx.losers.length > 1 ? (i === 0 ? -0.92 : 0.92) : -0.35;
      const sz = -1.72;
      const sMat = new THREE.MeshBasicMaterial({
        map: slashTex,
        color: '#ffffff',
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        opacity: 0,
      });
      const slash1 = ctx.add(new THREE.Mesh(hitSlashGeo, sMat));
      slash1.position.set(sx, 0.85, sz + 0.22);
      slash1.rotation.z = 0.62;
      const slash2 = ctx.add(new THREE.Mesh(hitSlashGeo, sMat));
      slash2.position.set(sx, 0.82, sz + 0.24);
      slash2.rotation.z = -0.54;

      const dizzyMat = new THREE.SpriteMaterial({
        map: dizzyTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const dizzy = ctx.add(new THREE.Sprite(dizzyMat));
      dizzy.scale.set(0.46, 0.46, 1);
      dizzy.visible = false;

      return { char, sx, sz, slash1, slash2, sMat, dizzy, dizzyMat };
    });

    // 6) 흩날리는 단풍잎 / 붉은 꽃잎 (단일 Points, 결정적)
    const leafPos = new Float32Array(LEAF_COUNT * 3);
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    const leafPts = ctx.add(new THREE.Points(leafGeo, new THREE.PointsMaterial({
      map: leafTex,
      color: '#ff342e',
      size: 0.088,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    })));
    leafPts.frustumCulled = false;

    const leafSeeds = Array.from({ length: LEAF_COUNT }, (_, i) => ({
      x0: (hash(i * 4 + 1) - 0.5) * 6.4,
      y0: 0.2 + hash(i * 4 + 2) * 3.0,
      z0: (hash(i * 4 + 3) - 0.5) * 4.8 - 0.6,
      vx: -0.55 - hash(i * 4 + 4) * 0.65,
      vy: 0.16 + hash(i * 5 + 1) * 0.26,
      ph: hash(i * 5 + 2) * Math.PI * 2,
    }));

    // 7) 2D 오버레이: 시네마 레터박스 + 세로 붓글씨('天雷一閃 · 납도') + 붉은 낙관 + 1프레임 임팩트 플래시
    const [s0, s1] = ctx.score || [5, 3];
    ctx.overlayEl.innerHTML = `
      <div class="ms-bar-top" style="
        position:absolute;left:0;right:0;top:0;height:10.5%;background:#060204;
        transform:translateY(-100%);pointer-events:none;
        border-bottom:1px solid rgba(255,60,72,0.22);
      "></div>
      <div class="ms-bar-bot" style="
        position:absolute;left:0;right:0;bottom:0;height:10.5%;background:#060204;
        transform:translateY(100%);pointer-events:none;
        border-top:1px solid rgba(255,60,72,0.22);
      "></div>
      <div class="ms-impact" style="
        position:absolute;inset:0;pointer-events:none;opacity:0;
        background:linear-gradient(125deg, rgba(255,255,255,0.95) 0%, rgba(255,34,54,0.68) 52%, rgba(12,2,6,0.9) 100%);
      "></div>
      <svg class="ms-slash-svg" viewBox="0 0 100 100" preserveAspectRatio="none" style="
        position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;
      ">
        <line x1="-5" y1="68" x2="105" y2="28" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="-5" y1="68" x2="105" y2="28" stroke="#ff263c" stroke-width="4.2" stroke-opacity="0.45"/>
      </svg>
      <div class="ms-calligraphy" style="
        position:absolute;right:5.2%;top:15%;display:flex;flex-direction:row-reverse;align-items:flex-start;gap:12px;
        pointer-events:none;opacity:0;transform:translateX(18px);
      ">
        <div style="
          writing-mode:vertical-rl;text-orientation:upright;
          font:900 32px/1.05 'Gungsuh','Batang','Noto Serif KR',serif;
          color:#fff4ec;letter-spacing:.14em;
          text-shadow:0 3px 16px rgba(175,10,28,0.95), 0 0 4px #000;
          padding:10px 8px;
          background:linear-gradient(180deg, rgba(16,3,8,0.72), rgba(45,6,14,0.52), rgba(16,3,8,0));
          border-right:2px solid rgba(255,68,78,0.78);
        ">天雷一閃 · 납도</div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:12px;">
          <div style="
            width:34px;height:34px;border:2px solid #e62632;border-radius:4px;
            background:rgba(195,18,32,0.88);color:#fff2ea;
            display:flex;align-items:center;justify-content:center;
            font:900 18px/1 'Batang','Noto Serif KR',serif;
            box-shadow:0 2px 12px rgba(180,10,25,0.75);
          ">勝</div>
          <div style="
            writing-mode:vertical-rl;font:800 14px/1.2 Pretendard,sans-serif;
            color:#ffd9cf;letter-spacing:.1em;text-shadow:0 2px 8px rgba(0,0,0,0.9);
          ">${esc(ctx.winnerName)}</div>
          <div style="
            padding:3px 6px;border-radius:4px;background:rgba(20,4,9,0.76);
            border:1px solid rgba(255,95,95,0.45);color:#ffe8df;
            font:800 11px/1.1 Pretendard,sans-serif;font-variant-numeric:tabular-nums;
          ">${esc(s0)}-${esc(s1)}</div>
        </div>
      </div>
      <div class="ms-click-text" style="
        position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(0.8);
        font:900 34px/1 'Batang','Noto Serif KR',serif;letter-spacing:.22em;
        color:#fff6f0;text-shadow:0 0 20px rgba(255,34,54,0.95), 0 3px 10px #000;
        opacity:0;pointer-events:none;
      ">찰칵 —</div>
    `;
    const barTop = ctx.overlayEl.querySelector('.ms-bar-top');
    const barBot = ctx.overlayEl.querySelector('.ms-bar-bot');
    const impactEl = ctx.overlayEl.querySelector('.ms-impact');
    const slashSvg = ctx.overlayEl.querySelector('.ms-slash-svg');
    const calEl = ctx.overlayEl.querySelector('.ms-calligraphy');
    const clickTextEl = ctx.overlayEl.querySelector('.ms-click-text');

    return {
      tick(t) {
        const rm = ctx.reducedMotion;

        // ── 스튜디오 사운드 큐 (스테레오 바람 · 샤쿠하치 · 금속 마찰 · 초선명 '찰칵!' + 천뢰 · 샤미센 피날레) ──
        if (t >= 0.04) {
          ctx.audio.once('s_wind', () => {
            // 스테레오 황혼 바람
            ctx.audio.burst({ f0: 460, f1: 1150, q: 2.6, type: 'bandpass', dur: 1.55, gain: 0.19, attack: 0.28, pan: -0.62, wet: 0.72 });
            ctx.audio.burst({ f0: 980, f1: 420, q: 2.4, type: 'bandpass', dur: 1.45, gain: 0.15, attack: 0.30, start: 0.2, pan: 0.62, wet: 0.72 });
            // 숨결 실린 비브라토 샤쿠하치(대나무 피리)
            ctx.audio.synth({
              freq: 587.33,
              freqEnd: 554.37,
              type: 'triangle',
              detuneCents: 6,
              filterStart: 1350,
              filterEnd: 680,
              q: 1.8,
              vibratoHz: 5.2,
              vibratoCents: 24,
              attack: 0.24,
              dur: 1.35,
              gain: 0.13,
              start: 0.12,
              pan: -0.18,
              wet: 0.78,
            });
          });
        }
        if (t >= 1.42) {
          ctx.audio.once('s_slide', () => {
            // 칼날이 칼집으로 미끄러지는 날카로운 금속 마찰음 + FM 잔광
            ctx.audio.burst({ f0: 2100, f1: 6200, q: 6.2, type: 'bandpass', dur: 0.92, gain: 0.20, attack: 0.14, pan: -0.25, wet: 0.58 });
            ctx.audio.fm({ carrier: 2640, modRatio: 3.14, modIndex: 3.2, dur: 0.72, gain: 0.065, attack: 0.18, pan: 0.22, wet: 0.66 });
          });
        }
        if (t >= CLICK_T) {
          ctx.audio.once('s_click', () => {
            // 다층 초선명 '찰칵!' 납도음 (이중 high-Q tick + 날카로운 금속 FM 링)
            ctx.audio.tick({ freq: 4200, q: 5.2, dur: 0.014, gain: 0.48, pan: -0.1, wet: 0.35 });
            ctx.audio.tick({ freq: 6600, q: 3.6, dur: 0.010, gain: 0.42, start: 0.012, pan: 0.1, wet: 0.42 });
            ctx.audio.fm({ carrier: 3920, modRatio: 2.756, modIndex: 3.6, dur: 0.34, gain: 0.16, attack: 0.002, wet: 0.62 });
            // 0.05초 뒤 지축을 울리는 천뢰 폭발 + 스테레오 시간차 참격 바람
            ctx.audio.impact({ subFreq: 42, punch: 0.92, crackleCount: 16, filterFreq: 1450, start: 0.05, wet: 0.72 });
            ctx.audio.burst({ f0: 5400, f1: 640, q: 1.8, type: 'bandpass', dur: 0.32, gain: 0.34, start: 0.06, pan: -0.52, wet: 0.62 });
            ctx.audio.burst({ f0: 4800, f1: 520, q: 1.9, type: 'bandpass', dur: 0.36, gain: 0.30, start: 0.11, pan: 0.52, wet: 0.62 });
          });
        }
        if (t >= 3.28) {
          ctx.audio.once('s_thud', () => {
            // 패자 풀썩 주저앉는 묵직한 착지음
            ctx.audio.impact({ subFreq: 66, punch: 0.44, crackleCount: 5, filterFreq: 520, pan: -0.15, wet: 0.38 });
          });
        }
        if (t >= 4.05) {
          ctx.audio.once('s_shamisen', () => {
            // 스테레오 샤미센 풍 탄현 피날레 (일본 음계 D4 - Eb4 - G4 - A4 - C5 - D5) + 저음 여운
            ctx.audio.mode({ freq: 146.83, amp: 0.16, decay: 1.5, pan: -0.35, wet: 0.65 });
            const notes = [
              [0.00, 293.66, 0.24, 0.24, -0.45],
              [0.14, 311.13, 0.24, 0.22, -0.22],
              [0.28, 392.00, 0.26, 0.24,  0.05],
              [0.42, 440.00, 0.28, 0.25,  0.28],
              [0.58, 523.25, 0.28, 0.23,  0.48],
              [0.74, 587.33, 1.15, 0.28,  0.00],
            ];
            for (const [st, f, dur, amp, pan] of notes) {
              ctx.audio.mode({ freq: f, amp, decay: dur, glide: 0.06, start: st, pan, wet: 0.55 });
              ctx.audio.tick({ freq: f * 4.5, q: 2.8, dur: 0.010, gain: 0.16, start: st, pan, wet: 0.35 });
            }
          });
        }

        // ── 잔영 검기 리본 ('찰칵!' 전까지 공중에서 번뜩이다가 '찰칵!' 순간 흩어짐) ──
        const lingerFade = 1 - easeOut(lin(t, CLICK_T, CLICK_T + 0.42));
        slashMat.opacity = lingerFade * (0.65 + 0.25 * Math.sin(t * 14));
        lingering.forEach((m, i) => {
          m.visible = lingerFade > 0.01;
          const burst = easeOut(lin(t, CLICK_T, CLICK_T + 0.42));
          m.scale.set(1 + burst * 0.8, 1 - burst * 0.65, 1);
          m.position.y = lingeringSpecs[i].pos[1] + Math.sin(t * 2.2 + i) * 0.04;
        });

        // ── '찰칵!' 충격파 고리 & 검집 번뜩임 ──
        const shockK = easeOut(lin(t, CLICK_T, CLICK_T + 0.72));
        shockRing.visible = t >= CLICK_T && shockK < 0.99;
        shockRing.scale.setScalar(0.4 + shockK * 4.6);
        shockRing.rotation.z = -t * 2.2;
        shockMat.opacity = (1 - shockK) * 0.85;

        const glintK = spike(t, CLICK_T + 0.02, 0.02, 0.22, 1);
        flashRing.visible = glintK > 0.01;
        flashRing.scale.setScalar(0.5 + (1 - glintK) * 1.8);
        flashRing.material.opacity = glintK * (rm ? 0.45 : 0.95);

        // ── 승자 유연 모션: 긴장된 낮은 검객 자세 → '찰칵!' 날카로운 허리 스냅(spring) & 냉정한 시선 → 고요한 잔심 ──
        const wk = evalKeys(WINNER_KEYS, t);
        const snapSpring = spring(t, CLICK_T, 24, 7.5);
        const tenseSway = t < CLICK_T ? Math.sin(t * 1.9) * 0.025 : Math.sin(t * 1.5) * 0.018;
        const sheatheK = easeInOut(lin(t, 1.35, CLICK_T - 0.04));
        const snapK = easeOut(lin(t, CLICK_T - 0.04, CLICK_T + 0.08));

        // ⚔️ 짝 탁구채(칼)면 칼날의 번개를 손으로 훑어 끄는 납도 (docs/dev/paddle-myth.md)
        const kat = withKatana ? katanaVictory(ctx.winner.paddleModel, t, CLICK_T) : null;
        if (kat) ctx.winner.arm.rotation.order = 'YXZ';
        ctx.poseChar(ctx.winner, {
          pos: [0.18, 0, 0.35],
          rotY: kat ? kat.rotY : wk.rotY,
          hipRoll: -wk.side * 0.45,
          bend: {
            fwd: wk.fwd + tenseSway * 0.7 - snapSpring * 0.14,
            side: wk.side + tenseSway,
            twist: wk.twist * (kat ? 0.3 : 1) + snapSpring * 0.24,
            squash: clamp(wk.squash + snapSpring * 0.06, 0.75, 1.15),
            gaze: wk.gaze,
          },
          headRot: [wk.headX, wk.headY - snapSpring * 0.08, wk.headZ],
          armPos: kat ? kat.armPos : [
            lerp(0.36, -0.14, sheatheK),
            lerp(0.76, 0.56, sheatheK),
            lerp(-0.28, -0.12, sheatheK),
          ],
          armRot: kat ? kat.armRot : [
            lerp(-0.25, 0.72, sheatheK) + snapK * 0.14,
            lerp(-0.4, 0.85, sheatheK),
            lerp(-0.6, 0.42, sheatheK),
          ],
          leftHand: kat?.leftHand || [lerp(-0.22, -0.20, sheatheK), lerp(0.56, 0.54, sheatheK), -0.16],
        });

        // ── 2v2 팀원: t >= 4.0 공중 강하 → 깊은 사무라이 무릎 꿇기 대기 자세 (fwd: 0.5, squash: 0.75 + spring) ──
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.48));
          const dropY = lerp(1.75, 0, easeIn(lin(t, 4.0, 4.30)));
          const land = easeOut(lin(t, 4.28, 4.62));
          const sp = spring(t, 4.30, 20, 7.0);
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [-1.04, dropY - land * 0.08, 0.42],
            rotY: Math.PI + 0.18,
            hipRoll: 0.06 * land,
            bend: {
              fwd: lerp(-0.12, 0.50, land) + sp * 0.18,
              side: -0.08 * land,
              twist: -0.24 * land,
              squash: clamp(lerp(1.12, 0.75, land) - sp * 0.10, 0.64, 1.18),
              gaze: 0.9,
            },
            headRot: [-0.14 * land, 0.12 * land, 0],
            armPos: [0.3, 0.58, -0.2],
            armRot: [0.45 + sp * 0.15, -0.35, -0.25],
            leftHand: [-0.22, 0.48, -0.18],
          });
        }

        // ── 패자들: 경직 → '찰칵!' 순간 뒤로 젖혀짐(fwd: -0.45) → 앞으로 풀썩 주저앉음(fwd: 0.85, squash: 0.65) + 어지럼 ──
        const lk = evalKeys(LOSER_KEYS, t);
        const slashFlash = spike(t, CLICK_T + 0.06, 0.03, 0.42, 1);
        const collapseK = easeInOut(lin(t, CLICK_T + 0.22, CLICK_T + 0.68));
        const dizzyK = easeOut(lin(t, CLICK_T + 0.55, CLICK_T + 0.95));
        const thudSpring = spring(t, CLICK_T + 0.64, 18, 6.8);

        loserSlots.forEach((slot, i) => {
          slot.sMat.opacity = slashFlash * (rm ? 0.55 : 1.0);
          slot.slash1.visible = slashFlash > 0.01;
          slot.slash2.visible = slashFlash > 0.01;
          const sc = 0.7 + (1 - slashFlash) * 0.45;
          slot.slash1.scale.set(sc, 1, 1);
          slot.slash2.scale.set(sc, 1, 1);

          const preTense = t < CLICK_T ? Math.sin(t * 28 + i * 1.7) * (rm ? 0.004 : 0.012) : 0;
          const dizzySway = dizzyK * Math.sin(t * 4.2 + i * 1.8) * (rm ? 0.06 : 0.16);
          const dir = i % 2 === 0 ? 1 : -1;

          ctx.poseChar(slot.char, {
            pos: [slot.sx + preTense, lk.dy + thudSpring * 0.03, slot.sz],
            rotY: Math.PI + (slot.sx > 0 ? -0.16 : 0.16),
            hipRoll: dir * 0.08 * collapseK + dizzySway * 0.35,
            bend: {
              fwd: lk.fwd + thudSpring * 0.14,
              side: dizzySway,
              twist: dir * 0.14 * collapseK + dizzySway * 0.5,
              squash: clamp(lk.squash - thudSpring * 0.06, 0.58, 1.2),
              gaze: lerp(0.8, 0.25, collapseK),
            },
            headRot: [
              lk.headX + dizzyK * Math.cos(t * 3.8 + i) * 0.08,
              dizzySway * 1.2,
              lk.headZ * dir + dizzySway * 0.9,
            ],
            armPos: [0.24, lerp(0.68, 0.32, collapseK), -0.18],
            armRot: [lerp(0.2, 1.05, collapseK), 0.1, lerp(0.2, -0.4, collapseK)],
            leftHand: [-0.22, lerp(0.66, 0.34, collapseK), -0.2],
          });

          slot.dizzy.visible = dizzyK > 0.01;
          slot.dizzyMat.opacity = dizzyK * 0.95;
          slot.dizzy.position.set(
            slot.sx + Math.sin(t * 4.5 + i) * 0.05,
            1.24 - collapseK * 0.22 + Math.sin(t * 3.8 + i) * 0.04,
            slot.sz + 0.22,
          );
          slot.dizzy.material.rotation = -t * 3.2;
        });

        // ── 단풍잎 파티클 ('찰칵!' 순간 돌풍 가속) ──
        const gust = t > CLICK_T ? (t - CLICK_T) * 2.4 : 0;
        const pArr = leafGeo.attributes.position.array;
        for (let i = 0; i < LEAF_COUNT; i++) {
          const s = leafSeeds[i];
          const x = ((s.x0 + s.vx * (t + gust) + 3.6) % 7.2 + 7.2) % 7.2 - 3.6;
          const y = ((s.y0 - s.vy * t + Math.sin(t * 2.1 + s.ph) * 0.14) % 3.2 + 3.2) % 3.2;
          const z = s.z0 + Math.cos(t * 1.4 + s.ph) * 0.22;
          pArr[i * 3] = x;
          pArr[i * 3 + 1] = y;
          pArr[i * 3 + 2] = z;
        }
        leafGeo.attributes.position.needsUpdate = true;

        // ── 시네마틱 카메라: camKeys (하드 컷) + '찰칵!' 날카로운 fovKick + 긴장된 미세 camDrift ──
        const kick = fovKick(t, CLICK_T, -7.5, 0.28, rm);
        ctx.camKeys(kat ? CAM_KEYS_KATANA : CAM_KEYS, t, { drift: 0.024, fovOffset: kick });

        const shk = spike(t, CLICK_T + 0.02, 0.02, 0.22, 0.11);
        if (shk > 0.002) ctx.shake(shk, t);

        // ── 2D 오버레이 (시네마 레터박스 · 임팩트 프레임 · 세로 붓글씨) ──
        const barK = easeOut(lin(t, 0, 0.36));
        if (barTop) barTop.style.transform = `translateY(${lerp(-100, 0, barK)}%)`;
        if (barBot) barBot.style.transform = `translateY(${lerp(100, 0, barK)}%)`;

        if (impactEl) {
          const imp = spike(t, CLICK_T + 0.02, 0.015, 0.16, rm ? 0.2 : 0.82);
          impactEl.style.opacity = String(clamp(imp, 0, 1));
        }
        if (slashSvg) {
          const sl = spike(t, CLICK_T + 0.02, 0.015, 0.24, rm ? 0.35 : 0.95);
          slashSvg.style.opacity = String(clamp(sl, 0, 1));
        }
        if (clickTextEl) {
          const ck = spike(t, CLICK_T + 0.08, 0.05, 0.55, 1);
          clickTextEl.style.opacity = String(clamp(ck, 0, 1));
          clickTextEl.style.transform = `translate(-50%,-50%) scale(${lerp(0.88, 1.08, 1 - ck * 0.4)})`;
        }
        if (calEl) {
          const tk = easeOut(lin(t, 0.45, 1.05));
          calEl.style.opacity = String(tk);
          calEl.style.transform = `translateX(${lerp(18, 0, tk)}px)`;
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 (카메라·배경·2D 오버레이 점유 금지)
    const leafTex = makeLeafTex();
    const slashTex = makeSlashArcTex();
    const ringTex = makeRingTex();
    const plazaClick = 1.85, hold = plazaPair(ctx, 'samurai', KATANA_GRIP); // ⚔️ 손에 든 탁구채로 뽑아 베기 (적뢰도면 번개까지)

    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: '#ff3b4c',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9,
    });
    const ring = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), ringMat));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;

    const arcMat = new THREE.MeshBasicMaterial({
      map: slashTex,
      color: '#ff4858',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.85,
    });
    const arcGeo = new THREE.PlaneGeometry(1.35, 0.28);
    const arc1 = ctx.add(new THREE.Mesh(arcGeo, arcMat));
    arc1.position.set(0, 0.92, -0.55);
    arc1.rotation.set(0.1, 0, 0.45);
    const arc2 = ctx.add(new THREE.Mesh(arcGeo, arcMat));
    arc2.position.set(0, 0.85, 0.52);
    arc2.rotation.set(-0.1, Math.PI, -0.45);

    const leafPos = new Float32Array(PLAZA_LEAVES * 3);
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    const leafPts = ctx.add(new THREE.Points(leafGeo, new THREE.PointsMaterial({
      map: leafTex,
      color: '#ff342e',
      size: 0.075,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    })));
    leafPts.frustumCulled = false;

    const PLAZA_KEYS = [
      { t: 0.0,              fwd: 0.0,   side: 0.0,   twist: 0.0,   squash: 1.0 },
      { t: 0.55,             fwd: 0.22,  side: -0.06, twist: -0.42, squash: 0.88, how: 'out' },
      { t: plazaClick - 0.05, fwd: 0.26, side: -0.08, twist: -0.52, squash: 0.85, how: 'io' },
      { t: plazaClick + 0.12, fwd: -0.06, side: 0.05, twist: 0.16,  squash: 1.03, how: 'out' },
      { t: 3.45,             fwd: -0.04, side: 0.04,  twist: 0.10,  squash: 1.01, how: 'io' },
      { t: 4.0,              fwd: 0.0,   side: 0.0,   twist: 0.0,   squash: 1.0,  how: 'io' },
    ];

    return {
      tick(t) {
        const intro = easeOut(lin(t, 0, 0.45));
        const outro = 1 - ease(lin(t, ctx.len - 0.5, ctx.len));
        const env = intro * outro;

        const burst = easeOut(lin(t, plazaClick, plazaClick + 0.55));
        ring.rotation.z = -t * 1.8;
        ring.scale.setScalar(Math.max(0.01, env * (0.9 + burst * 0.55)));
        ringMat.opacity = env * (0.85 - burst * 0.3);

        const arcFade = (1 - easeOut(lin(t, plazaClick, plazaClick + 0.35))) * env;
        arc1.visible = arcFade > 0.01 && (!hold || t > PLAZA_CUT); // 칼을 들었으면 벤 뒤에 검기가 남음
        arc2.visible = arc1.visible;
        arcMat.opacity = arcFade * 0.9;
        arc1.rotation.y = t * 1.2;
        arc2.rotation.y = Math.PI + t * 1.2;

        // 유연 검객 납도 모션 + '찰칵!' spring 스냅
        const pk = evalKeys(PLAZA_KEYS, t);
        const sp = spring(t, plazaClick, 24, 7.5);
        const sh = easeInOut(lin(t, 0.75, plazaClick));
        ctx.poseChar(ctx.char, {
          hipRoll: -pk.side * 0.45,
          bend: {
            fwd: pk.fwd - sp * 0.12,
            side: pk.side,
            twist: pk.twist + sp * 0.22,
            squash: clamp(pk.squash + sp * 0.05, 0.78, 1.12),
            gaze: 0.85,
          },
          headRot: [lerp(0.08, -0.05, sh) * env, lerp(0.16, -0.08, sh) * env, 0],
          armRot: [lerp(-0.2, 0.72, sh) * env, lerp(-0.35, 0.8, sh) * env, lerp(-0.45, 0.38, sh) * env],
        });
        if (hold) hold.at(t, katanaPlaza(hold.c.paddleModel, t, plazaClick), 0.22);

        const pArr = leafGeo.attributes.position.array;
        const speed = t > plazaClick ? 2.6 : 1.3;
        for (let i = 0; i < PLAZA_LEAVES; i++) {
          const a = hash(i * 3 + 1) * Math.PI * 2 - t * speed;
          const r = 0.48 + hash(i * 3 + 2) * 0.72 + (t > plazaClick ? (t - plazaClick) * 0.25 : 0);
          const y = ((hash(i * 3 + 3) * 1.7 - t * 0.42) % 1.7 + 1.7) % 1.7;
          pArr[i * 3] = Math.cos(a) * r;
          pArr[i * 3 + 1] = y;
          pArr[i * 3 + 2] = Math.sin(a) * r;
        }
        leafGeo.attributes.position.needsUpdate = true;

        if (t >= 0.05) {
          ctx.audio.once('ps_wind', () => {
            ctx.audio.burst({ f0: 520, f1: 1200, q: 2.4, type: 'bandpass', dur: 0.85, gain: 0.14, wet: 0.62 });
          });
        }
        if (hold && t >= PLAZA_CUT - 0.02) ctx.audio.once('ps_cut', () => ctx.audio.burst({ f0: 1500, f1: 5600, q: 1.6, type: 'bandpass', dur: 0.2, gain: 0.3, wet: 0.4 }));
        if (t >= 0.9) {
          ctx.audio.once('ps_slide', () => {
            ctx.audio.burst({ f0: 2200, f1: 5200, q: 5.5, type: 'bandpass', dur: 0.65, gain: 0.12, wet: 0.52 });
          });
        }
        if (t >= plazaClick) {
          ctx.audio.once('ps_click', () => {
            ctx.audio.tick({ freq: 4200, q: 5.0, dur: 0.012, gain: 0.42, wet: 0.35 });
            ctx.audio.fm({ carrier: 3850, modRatio: 2.756, modIndex: 3.4, dur: 0.28, gain: 0.13, wet: 0.58 });
            ctx.audio.impact({ subFreq: 46, punch: 0.72, crackleCount: 10, filterFreq: 1300, start: 0.04, wet: 0.65 });
          });
        }
      },
      clear() { hold?.off(); },
    };
  },
};

export default samurai;
