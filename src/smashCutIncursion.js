// 🌀 신화 스매시 '종말의 인커전' — 일본 애니메이션 작화 + 3D 인커전 하이브리드 (smash-legend.md 6-4):
//   칠흑(#050908) · 에메랄드 녹색 마법(#00FF7F) · 인커전 균열 진홍(#FF2A4B) + 3D 회전 마법진 + 사선 애니 컷인(/smash-bg/incursion-cutin.webp) + 흑백 임팩트 + 차원 붕괴!
//   0.00~0.14 ❗ 예고 + 에메랄드 만화 집중선 히트스톱
//   0.14~0.82 인커전 하늘 무대(/smash-bg/incursion.webp) + 3D 회전 녹색 마법진 3겹 전개 + 대사 3종 랜덤
//   0.82~1.65 사선 일본 애니 작화 컷인(/smash-bg/incursion-cutin.webp, 14fps 리미티드 펀치) → 1.18 에메랄드 안광 '번쩍!' + 1프레임 반전
//   1.65~2.58 2프레임 흑백/에메랄드 임팩트 → 차원 균열(에메랄드+진홍 번개)을 찢으며 공 돌진 + 수묵 에메랄드 '滅 종말의 인커전' 사선 띠(섬광 위 레이어)
//   D-0.62 탁구대 복귀 · D-0.3 카메라 원복(공정함 유지)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_I = {
  stage: 0.14,  // 인커전 하늘 + 3D 회전 녹색 마법진 무대
  cutin: 0.82,  // 사선 일본 애니 작화 컷인 등장
  glint: 1.18,  // 에메랄드 안광 번쩍 + 1프레임 반전
  tear: 1.65,   // 2프레임 임팩트 → 인커전 차원 붕괴 + 공 돌진
};
const SHARDS = 72;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 만화 집중선 SVG 생성 (48가닥)
function buildBetaFlashSvg(color = '#000000') {
  const parts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.018;
    const da = 0.018 + (i % 5) * 0.008;
    const r0 = 185 + (i % 4) * 34;
    const r1 = 640;
    const x0 = 500 + Math.cos(a) * r0, y0 = 281 + Math.sin(a) * r0;
    const x1 = 500 + Math.cos(a - da) * r1, y1 = 281 + Math.sin(a - da) * r1;
    const x2 = 500 + Math.cos(a + da) * r1, y2 = 281 + Math.sin(a + da) * r1;
    parts.push(`<polygon points="${x0.toFixed(1)},${y0.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="${color}"/>`);
  }
  return parts.join('');
}

// 3D 에메랄드 엘드리치 마법진 텍스처 (캐릭터 발밑·공중 회전용)
function makeRuneCircleTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#00ff7f';
    g.shadowColor = '#00ff7f';
    g.shadowBlur = 14;
    // 외곽 이중 링
    g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, 224, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, 198, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(cx, cy, 132, 0, Math.PI * 2); g.stroke();
    // 회전 육망성(두 삼각형 교차)
    g.lineWidth = 4;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i / 3) * Math.PI * 2 + (k * Math.PI) / 3 - Math.PI / 2;
        const x = cx + Math.cos(a) * 196, y = cy + Math.sin(a) * 196;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    // 외곽 12방위 룬 눈금 + 마름모
    g.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 198, cy + Math.sin(a) * 198);
      g.lineTo(cx + Math.cos(a) * 224, cy + Math.sin(a) * 224);
      g.stroke();
      const rx = cx + Math.cos(a + Math.PI / 12) * 211;
      const ry = cy + Math.sin(a + Math.PI / 12) * 211;
      g.fillStyle = i % 3 === 0 ? '#ffffff' : '#00ff7f';
      g.beginPath(); g.arc(rx, ry, i % 3 === 0 ? 5 : 3.5, 0, Math.PI * 2); g.fill();
    }
    // 중앙 8각 기하학 사각형 2겹
    g.strokeStyle = '#c8ffe2';
    g.lineWidth = 2.5;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = (i / 4) * Math.PI * 2 + (k * Math.PI) / 4;
        const x = cx + Math.cos(a) * 130, y = cy + Math.sin(a) * 130;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  });
}

export function createIncursionCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tDir = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 0.14~0.82 무대: 캐릭터 발밑 + 등 뒤 회전하는 3D 에메랄드 마법진 3겹!
  const runeTex = makeRuneCircleTex();
  const runeMatA = new THREE.MeshBasicMaterial({ map: runeTex, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const runeMatB = new THREE.MeshBasicMaterial({ map: runeTex, color: '#80ffb8', transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const floorRune = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), runeMatA);
  floorRune.rotation.x = -Math.PI / 2;
  floorRune.renderOrder = 8;
  grp.add(floorRune);

  const backRune = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), runeMatB);
  backRune.renderOrder = 9;
  grp.add(backRune);

  const frontRune = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), runeMatA.clone());
  frontRune.renderOrder = 12;
  grp.add(frontRune);

  // 1.65~2.58: 인커전 차원 균열을 뚫고 카메라 정면으로 돌진하는 3D 에메랄드 공!
  const tearGrp = new THREE.Group();
  tearGrp.visible = false;
  grp.add(tearGrp);

  const tearBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.066, 24, 18),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  );
  tearBall.renderOrder = 23;
  tearGrp.add(tearBall);

  const tearHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#00ff7f', transparent: true, opacity: 0.96, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearHalo.renderOrder = 21;
  tearGrp.add(tearHalo);

  const tearStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#d8ffec', transparent: true, opacity: 1, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearStar.renderOrder = 24;
  tearGrp.add(tearStar);

  // 에메랄드 + 진홍 차원 꼬리 원뿔
  const streakGeo = new THREE.ConeGeometry(0.36, 4.2, 14, 1, true);
  streakGeo.rotateX(Math.PI / 2);
  streakGeo.translate(0, 0, -2.1);
  const streakTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.24, '#00ff7f');
    gr.addColorStop(0.68, '#0b4a2b');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const tearStreak = new THREE.Mesh(
    streakGeo,
    new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  tearStreak.renderOrder = 20;
  tearGrp.add(tearStreak);

  // 공이 관통하는 회전 에메랄드 마법진/충격파 링 3겹
  const ringGeo = new THREE.RingGeometry(0.11, 0.145, 6);
  const tearRings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: i === 1 ? '#ffffff' : i === 2 ? '#ff2a4b' : '#00ff7f',
        transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }),
    );
    m.renderOrder = 22;
    tearGrp.add(m);
    return m;
  });

  // 떠다니는 에메랄드 마력 불티
  const shPos = new Float32Array(SHARDS * 3);
  const shGeo = new THREE.BufferGeometry();
  shGeo.setAttribute('position', new THREE.BufferAttribute(shPos, 3));
  const shPts = new THREE.Points(
    shGeo,
    new THREE.PointsMaterial({ map: fxTex('dot'), color: '#00ff7f', size: 0.04, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  shPts.frustumCulled = false;
  grp.add(shPts);
  const shards = [];
  for (let i = 0; i < SHARDS; i++) shards.push({ x: rnd(-3.2, 3.2), y: rnd(0.05, 2.6), z: rnd(-2.5, 2.5), vy: rnd(0.28, 0.68), ph: rnd(0, Math.PI * 2) });

  // 배경 2장 미리 로드: 인커전 하늘(/smash-bg/incursion.webp) + 일본 애니 컷인(/smash-bg/incursion-cutin.webp)
  let bgTex = null;
  let extTried = false;
  let cutinPreloaded = false;
  function tryLoadExtBg() {
    if (typeof Image === 'undefined') return;
    if (!cutinPreloaded) {
      cutinPreloaded = true;
      const ci = new Image();
      ci.src = '/smash-bg/incursion-cutin.webp';
    }
    if (extTried) return;
    extTried = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      bgTex = tex;
      onTex?.(tex);
    };
    img.src = '/smash-bg/incursion.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      g.fillStyle = '#04120b'; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#04120b');
  const darkBg = new THREE.Color('#020705');

  // ── 화면 위 2D 일본 애니 작화 레이어 (z-index: 45, 대사 #smash-line z-index: 60 아래) ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-incursion';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    const betaDark = buildBetaFlashSvg('#000000');
    const betaWhite = buildBetaFlashSvg('#ffffff');
    ui.innerHTML = `
      <!-- 1) 히트스톱 에메랄드 만화 집중선 (0.00~0.14) -->
      <svg class="hsbeta" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;filter:drop-shadow(0 0 8px #00ff7f)">${betaWhite}</svg>

      <!-- 2) 0.82~1.65 사선 일본 애니 작화 컷인 (incursion-cutin.webp + 에메랄드/먹선 사선 테두리 + 안광 번쩍) -->
      <div class="cutwrap" style="position:absolute;inset:0;opacity:0">
        <!-- 뒤쪽 에메랄드 마력 테두리 -->
        <div class="cutrim" style="position:absolute;inset:-4%;background:linear-gradient(90deg,#00ff7f,#10b981 60%,#ff2a4b);clip-path:polygon(0 18%,100% 7%,100% 82%,0 93%)"></div>
        <!-- 굵은 먹선 테두리 -->
        <div class="cutink" style="position:absolute;inset:-4%;background:#000000;clip-path:polygon(0 19.8%,100% 8.8%,100% 80.2%,0 91.2%)"></div>
        <!-- 일본 애니 작화 일러스트 본체 (녹색 후드 + 가면 + 에메랄드 마법진) -->
        <div class="cutmask" style="position:absolute;inset:-4%;overflow:hidden;clip-path:polygon(0 21.4%,100% 10.4%,100% 78.6%,0 89.6%)">
          <img class="cutimg" src="/smash-bg/incursion-cutin.webp" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 42%;transform:scale(1.06);filter:contrast(1.12) saturate(1.14)"/>
        </div>
        <!-- 1.18 왼쪽 눈(화면 기준 44%, 38%) 에메랄드 4각 안광 + 대각선 차원 베기 -->
        <svg class="gstar" viewBox="0 0 200 200" style="position:absolute;left:43.8%;top:37.5%;width:min(42vh,46vw);height:min(42vh,46vw);transform:translate(-50%,-50%) scale(0);opacity:0;filter:drop-shadow(0 0 14px #00ff7f)">
          <path d="M100 0 L108 88 L200 100 L108 112 L100 200 L92 112 L0 100 L92 88 Z" fill="#ffffff"/>
          <path d="M100 26 L106 91 L174 100 L106 109 L100 174 L94 109 L26 100 L94 91 Z" fill="#00ff7f" opacity=".7"/>
          <circle cx="100" cy="100" r="10" fill="#ffffff"/>
        </svg>
        <div class="gslash" style="position:absolute;left:-12%;right:-12%;top:38%;height:1.1vh;margin-top:-.55vh;background:linear-gradient(90deg,transparent 6%,#00ff7f 28%,#ffffff 50%,#00ff7f 72%,transparent 94%);box-shadow:0 0 2vh #ffffff,0 0 4.5vh #00ff7f;opacity:0;transform:rotate(-14deg) scaleX(0)"></div>
      </div>

      <!-- 3) 1.65~1.73 2프레임 흑백/에메랄드 먹물 임팩트 프레임 -->
      <div class="imp1" style="position:absolute;inset:0;background:#ffffff;opacity:0">
        <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          ${betaDark}
          <polygon points="0,281 300,248 465,180 500,82 535,180 700,248 1000,281 700,318 535,382 500,480 465,382 300,318" fill="#000000"/>
          <polygon points="0,281 430,262 500,210 570,262 1000,281 570,300 500,352 430,300" fill="#ffffff"/>
        </svg>
      </div>
      <div class="imp2" style="position:absolute;inset:0;background:#020805;opacity:0">
        <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          ${betaWhite}
          <polygon points="0,281 310,254 500,126 690,254 1000,281 690,308 500,436 310,308" fill="#00ff7f"/>
          <polygon points="0,281 420,270 500,230 580,270 1000,281 580,292 500,332 420,292" fill="#ffffff"/>
        </svg>
      </div>

      <!-- 4) 1.72~2.58 인커전 차원 균열(에메랄드 + 진홍 번개 균열 + 집중선) -->
      <svg class="bf" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:50% 48%">
        <g opacity=".36">${betaWhite}</g>
        <!-- 진홍 차원 충돌 외곽 균열 -->
        <g fill="none" stroke="#ff2a4b" stroke-linejoin="miter" style="filter:drop-shadow(0 0 12px #ff2a4b)">
          <polyline points="20,65 190,158 280,136 445,252 500,281 660,352 780,338 970,485" stroke-width="18"/>
          <polyline points="960,55 795,152 710,134 555,248 500,281 340,362 210,350 40,492" stroke-width="16"/>
        </g>
        <!-- 거친 에메랄드 마법 번개 균열 -->
        <g fill="none" stroke="#00ff7f" stroke-linejoin="miter" style="filter:drop-shadow(0 0 14px #00ff7f)">
          <polyline points="-20,312 140,270 245,298 370,244 454,282 500,236 560,286 678,242 788,294 902,252 1020,268" stroke-width="32"/>
          <polyline points="500,276 426,184 468,140 385,48" stroke-width="22"/>
          <polyline points="500,276 582,172 544,126 640,34" stroke-width="22"/>
          <polyline points="500,276 415,372 454,412 362,520" stroke-width="20"/>
          <polyline points="500,276 585,376 548,418 648,524" stroke-width="20"/>
        </g>
        <!-- 칠흑 먹물 코어 -->
        <g fill="none" stroke="#000000" stroke-linejoin="miter">
          <polyline points="-20,312 140,270 245,298 370,244 454,282 500,236 560,286 678,242 788,294 902,252 1020,268" stroke-width="14"/>
          <polyline points="500,276 426,184 468,140 385,48" stroke-width="10"/>
          <polyline points="500,276 582,172 544,126 640,34" stroke-width="10"/>
        </g>
        <!-- 순백 마력 코어 스파크 -->
        <g fill="none" stroke="#ffffff" stroke-linejoin="miter">
          <polyline points="-20,312 140,270 245,298 370,244 454,282 500,236 560,286 678,242 788,294 902,252 1020,268" stroke-width="4.5"/>
          <polyline points="500,276 426,184 468,140 385,48" stroke-width="3.2"/>
          <polyline points="500,276 582,172 544,126 640,34" stroke-width="3.2"/>
        </g>
      </svg>

      <!-- 5) 영화 검은 띠 -->
      <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#000"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#000"></div>

      <!-- 6) 섬광 (band보다 아래!) -->
      <div class="flash" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,#ffffff 0%,#80ffb8 28%,#00ff7f 65%,#000000 100%);opacity:0"></div>

      <!-- 7) 수묵 + 에메랄드 사선 필살기 띠 (1.74~2.58, 섬광 위 레이어!) -->
      <div class="band" style="position:absolute;left:-14vw;right:-14vw;bottom:14.5vh;padding:2.1vh 14vw;background:linear-gradient(90deg,transparent 0%,#000 10%,#04140b 50%,#000 90%,transparent 100%);border-top:.45vh solid #00ff7f;border-bottom:.35vh solid #ffffff;box-shadow:0 0 28px rgba(0,255,127,.45);text-align:center;opacity:0;transform:rotate(-5deg) translateX(-115%)">
        <div style="display:inline-flex;align-items:center;gap:1.5vw">
          <span style="display:inline-block;padding:.35vh .95vw;background:#00b85c;border:.24vh solid #c8ffe2;color:#021008;font-size:min(4.2vh,5.8vw);line-height:1;letter-spacing:0;box-shadow:0 0 14px rgba(0,255,127,.7)">滅</span>
          <div style="text-align:left">
            <div style="font-size:min(6.4vh,8.8vw);color:#ffffff;letter-spacing:.14em;line-height:1;text-shadow:.35vh .35vh 0 #00b85c,-.22vh -.22vh 0 #000,0 0 20px rgba(0,255,127,.9)">종말의 인커전</div>
            <div class="who" style="font-size:min(2.1vh,3.1vw);color:#a7ffd0;letter-spacing:.16em;margin-top:.5vh;text-shadow:0 0 8px #000"></div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(ui);
    ui.hsbeta = ui.querySelector('.hsbeta');
    ui.cutwrap = ui.querySelector('.cutwrap');
    ui.cutimg = ui.querySelector('.cutimg');
    ui.gstar = ui.querySelector('.gstar');
    ui.gslash = ui.querySelector('.gslash');
    ui.imp1 = ui.querySelector('.imp1');
    ui.imp2 = ui.querySelector('.imp2');
    ui.bf = ui.querySelector('.bf');
    ui.flash = ui.querySelector('.flash');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    return ui;
  }

  function clearFilter(c) {
    const cv = getCanvas?.();
    if (cv && c?.filtered) { cv.style.filter = ''; c.filtered = false; }
  }

  function hide(c) {
    grp.visible = false;
    tearGrp.visible = false;
    clearFilter(c);
    if (ui) ui.style.display = 'none';
  }

  return {
    preload: tryLoadExtBg,
    hide,
    start(c, label) {
      c.fired = false;
      c.filtered = false;
      c.savedPose = null;
      const o = overlay();
      if (o) {
        o.style.display = 'block';
        o.who.textContent = label || '';
        o.hsbeta.style.opacity = '0';
        o.cutwrap.style.opacity = '0';
        o.gstar.style.opacity = '0';
        o.gslash.style.opacity = '0';
        o.imp1.style.opacity = '0';
        o.imp2.style.opacity = '0';
        o.bf.style.opacity = '0';
        o.flash.style.opacity = '0';
        o.band.style.opacity = '0';
      }
      tryLoadExtBg();
    },
    frame(c, e, D, dt, ball) {
      const ch = c.char, p = ch.group.position;
      const yaw = ch.group.rotation.y, f = Math.cos(yaw) >= 0 ? -1 : 1;
      const ret = D - 0.62;
      const inStage = e >= WT_I.stage && e < ret;

      // ── 3D 전용 무대 & 조명 ──
      if (inStage) {
        grp.visible = true;
        stageShow.clear();
        stageShow.add(root);
        const showChar = e < WT_I.cutin;
        if (showChar) { stageShow.add(topOf(ch.group)); stageShow.add(topOf(ball)); }
        else stageShow.add(topOf(ball));

        const skyC = showChar ? '#0a2e1d' : '#020705';
        const gndC = showChar ? '#04120b' : '#010302';
        stageLight.sky.set(skyC);
        stageLight.ground.set(gndC);
        stageLight.hi = showChar ? 1.55 : 0.6;
        stageLight.sun.set(showChar ? '#80ffb8' : '#00ff7f');
        stageLight.si = showChar ? 1.85 : 0.7;
        stageLight.sunPos.set(1.2, 4.2, -f * 2.2);

        const bg = showChar ? getBg() : null;
        if (bg) fitBg(bg, 1.05 + 0.08 * lin(e, WT_I.stage, WT_I.cutin));
        c.stage = { show: stageShow, bg: showChar ? (bg || fallbackBg) : darkBg, light: stageLight };

        // 0.14~0.82: 3D 회전 에메랄드 마법진 3겹 전개!
        floorRune.visible = backRune.visible = frontRune.visible = showChar;
        if (showChar) {
          const sk = easeOut(lin(e, WT_I.stage, WT_I.stage + 0.22));
          const rk = lin(e, WT_I.stage, WT_I.cutin);
          floorRune.position.set(p.x, 0.04, p.z);
          floorRune.scale.setScalar(0.2 + 0.95 * sk);
          floorRune.rotation.z = e * 1.8;
          backRune.position.set(p.x, 1.05, p.z - f * 0.55);
          backRune.lookAt(p.x, 1.05, p.z + f * 3);
          backRune.scale.setScalar(0.15 + 1.05 * easeOut(lin(e, WT_I.stage + 0.06, WT_I.stage + 0.32)));
          backRune.rotation.z = -e * 2.4;
          frontRune.position.set(p.x + f * 0.12, 0.96, p.z + f * 0.45);
          frontRune.lookAt(p.x, 0.96, p.z + f * 3);
          frontRune.scale.setScalar(0.1 + 0.85 * easeOut(lin(e, WT_I.stage + 0.12, WT_I.stage + 0.42)) * (1 - 0.18 * rk));
          frontRune.rotation.z = e * 3.6;
        }

        // 떠다니는 에메랄드 마력 불티
        for (let i = 0; i < SHARDS; i++) {
          const s = shards[i];
          const y = ((s.y + e * s.vy) % 2.55) + 0.05;
          shPos[i * 3] = p.x + s.x + Math.sin(e * 2.4 + s.ph) * 0.16;
          shPos[i * 3 + 1] = y;
          shPos[i * 3 + 2] = p.z + s.z + Math.cos(e * 2 + s.ph) * 0.16;
        }
        shGeo.attributes.position.needsUpdate = true;
        shPts.visible = true;
      } else {
        grp.visible = false;
        c.stage = null;
      }

      // ── 1.72~2.58: 인커전 차원 균열을 뚫고 카메라 정면으로 돌진하는 3D 공! ──
      const inTear = e >= WT_I.tear + 0.07 && e < ret;
      tearGrp.visible = inTear;
      if (inTear) {
        const tk = lin(e, WT_I.tear + 0.07, ret);
        const camZ = p.z + f * 2.15;
        const ballZ = p.z - f * 2.9 + f * 4.65 * easeIn(Math.min(1, tk * 1.05));
        const ballY = 0.98 + Math.sin(tk * Math.PI) * 0.07;
        tearGrp.position.set(p.x, ballY, ballZ);
        tearGrp.lookAt(p.x, 1.02, camZ);
        const sc = 0.72 + easeIn(tk) * 2.5;
        tearBall.scale.setScalar(sc);
        tearHalo.scale.setScalar(0.55 + sc * 0.92);
        tearStar.scale.setScalar(0.45 + sc * 0.8 + Math.sin(e * 52) * 0.1);
        tearStreak.scale.set(0.65 + sc * 0.52, 0.65 + sc * 0.52, 0.8 + tk * 1.75);
        tearRings.forEach((m, i) => {
          const rk = (tk * 2.7 + i * 0.33) % 1;
          m.position.z = -rk * 1.45;
          m.rotation.z = e * (i % 2 ? -5 : 5) + i;
          m.scale.setScalar(0.45 + rk * 4.4);
          m.material.opacity = (1 - rk) * 0.88;
        });
        if (!c.fired) {
          c.fired = true;
          fx.hit((emit) => {
            emit({ tex: 'star4', n: 10, color: '#00ff7f', size: 0.16, grow: 5.5, life: 0.34, speed: 2.8, up: 0.3, add: true });
            emit({ tex: 'dot', n: 26, color: '#c8ffe2', size: 0.042, grow: 0.3, life: 0.42, speed: 4.8, up: 0.8, drag: 3.2, add: true });
            emit({ tex: 'dot', n: 16, color: '#ff2a4b', size: 0.038, grow: 0.3, life: 0.36, speed: 4.2, up: 0.6, drag: 3.0, add: true });
          }, [p.x, 1.0, p.z], 3);
        }
      }

      // ── 카메라 워크 ──
      const sh = (amp) => (Math.random() - 0.5) * amp;
      if (c.cam) {
        if (e < WT_I.stage) {
          const k = ease(e / WT_I.stage);
          tA.set(p.x + f * 0.72, 1.12, p.z + f * (2.6 - k * 0.35));
          tB.set(p.x, 1.02, p.z);
          setCam(tA, tB, 46 - k * 5, k);
        } else if (e < WT_I.cutin) {
          const k = lin(e, WT_I.stage, WT_I.cutin);
          const stepZoom = Math.floor(k * 4) * 0.14;
          tA.set(p.x + f * (0.28 * (1 - k)), 0.92 + k * 0.16, p.z + f * (2.65 - k * 0.45 - stepZoom));
          tB.set(p.x, 1.05 + k * 0.1, p.z);
          setCam(tA, tB, 46 - k * 7, 1);
        } else if (e < ret) {
          const tk = Math.max(0, lin(e, WT_I.tear, ret));
          const shake = tk > 0 ? 0.11 * (1 - tk * 0.45) : 0;
          tA.set(p.x + sh(shake), 1.02 + sh(shake * 0.6), p.z + f * 2.15);
          tB.set(p.x, 0.98, p.z - f * 1.4);
          setCam(tA, tB, 52 - tk * 15, 1);
        } else {
          const rk = 1 - ease(lin(e, ret, D - 0.3));
          tA.set(p.x, 1.02, p.z + f * 2.15);
          tB.set(p.x, 0.98, p.z);
          setCam(tA, tB, 37, rk);
        }
      }

      // ── 2D 일본 애니 작화 레이어 업데이트 ──
      const o = overlay();
      if (!o) return;

      // 1) 0.00~0.14 히트스톱 에메랄드 만화 집중선
      o.hsbeta.style.opacity = e < WT_I.stage ? '0.92' : '0';

      // 2) 0.82~1.65 사선 일본 애니 컷인 (14fps 리미티드 펀치 + 1.18 안광 번쩍 + 1프레임 반전!)
      const inCutin = e >= WT_I.cutin && e < WT_I.tear;
      if (inCutin) {
        const snapIn = easeOut(lin(e, WT_I.cutin, WT_I.cutin + 0.08));
        const stepT = Math.floor((e - WT_I.cutin) * 14) / 14;
        const jx = e < WT_I.cutin + 0.12 || (e >= WT_I.glint && e < WT_I.glint + 0.12) ? Math.sin(stepT * 190) * 1.1 : 0;
        const jy = e < WT_I.cutin + 0.12 || (e >= WT_I.glint && e < WT_I.glint + 0.12) ? Math.cos(stepT * 230) * 0.7 : 0;
        o.cutwrap.style.opacity = '1';
        o.cutwrap.style.transform = `translate(${((1 - snapIn) * -18 + jx).toFixed(2)}%, ${jy.toFixed(2)}%)`;
        const invert = e >= WT_I.glint && e < WT_I.glint + 0.048;
        o.cutimg.style.transform = `scale(${(1.04 + 0.1 * stepT).toFixed(3)})`;
        o.cutimg.style.filter = invert
          ? 'grayscale(1) invert(1) contrast(3.0) drop-shadow(0 0 10px #00ff7f)'
          : 'contrast(1.14) saturate(1.16)';
        const gk = spike(e, WT_I.glint, 0.02, 0.34, 1);
        o.gstar.style.opacity = gk.toFixed(2);
        o.gstar.style.transform = `translate(-50%,-50%) scale(${(0.2 + 1.15 * gk).toFixed(3)}) rotate(${(stepT * 26).toFixed(1)}deg)`;
        const sk = spike(e, WT_I.glint, 0.015, 0.18, 1);
        o.gslash.style.opacity = sk.toFixed(2);
        o.gslash.style.transform = `rotate(-14deg) scaleX(${(0.15 + 0.95 * easeOut(lin(e, WT_I.glint - 0.015, WT_I.glint + 0.045))).toFixed(3)})`;
      } else {
        o.cutwrap.style.opacity = '0';
      }

      // 3) 1.65~1.73 2프레임 흑백/에메랄드 임팩트 프레임
      o.imp1.style.opacity = e >= WT_I.tear && e < WT_I.tear + 0.042 ? '1' : '0';
      o.imp2.style.opacity = e >= WT_I.tear + 0.042 && e < WT_I.tear + 0.084 ? '1' : '0';

      // 4) 1.72~2.58 인커전 차원 균열 번개 (16fps 진동)
      const inBf = e >= WT_I.tear + 0.07 && e < ret;
      if (inBf) {
        const tk = lin(e, WT_I.tear + 0.07, ret);
        const pop = easeOut(Math.min(1, tk / 0.1));
        const stepB = Math.floor((e - WT_I.tear) * 16);
        const flipY = stepB % 2 === 1 ? -1 : 1;
        o.bf.style.opacity = (1 - lin(tk, 0.62, 0.98)).toFixed(2);
        o.bf.style.transform = `scaleX(${(0.45 + pop * 0.7).toFixed(3)}) scaleY(${((0.55 + pop * 0.62) * flipY).toFixed(3)})`;
      } else {
        o.bf.style.opacity = '0';
      }

      // 5) 섬광 (band보다 아래!)
      o.flash.style.opacity = Math.max(
        spike(e, WT_I.cutin, 0.01, 0.09, 0.42),
        spike(e, WT_I.glint, 0.01, 0.1, 0.36),
        spike(e, ret, 0.03, 0.18, 0.68),
      ).toFixed(2);

      // 6) 수묵 + 에메랄드 사선 필살기 띠 (1.74~2.58)
      const b0 = 1.74, b1 = ret;
      const inK = easeOut(lin(e, b0, b0 + 0.09)), outK = ease(lin(e, b1 - 0.09, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-5deg) translateX(${(1 - inK) * -108 + outK * 112 + (e - b0) * 3.2}%)`;

      // 7) 히트스톱 흑백 대비
      const cv = getCanvas?.();
      if (cv) {
        let filt = '';
        if (e < WT_I.stage) filt = 'grayscale(1) contrast(2.2)';
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
      }
      void tDir; void topOf; void dt;
    },
  };
}
