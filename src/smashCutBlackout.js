// 🤫 신화 스매시 '블랙아웃' v3 — 일본 애니메이션 작화 하이브리드 (smash-legend.md 6-3):
//   완전 검정(#000) · 진홍(#E4002B) · 순백(#FFF) 3색 셀 셰이딩 + 먹물 집중선 + 흑백 임팩트 프레임 + 사선 애니 컷인(/smash-bg/blackout-cutin.webp) + '흑섬'식 먹물·진홍 번개 균열!
//   0.00~0.14 ❗ 예고 + 만화 흑백 펜선 히트스톱(먹물 집중선)
//   0.14~0.80 붉은 명암 아레나(/smash-bg/blackout.webp) + 대사("불 좀 꺼줄래, 내 공 좀 보게.") + 3컷 스냅 소등(0.36·0.54·0.72)
//   0.80~1.65 사선 애니 컷인(/smash-bg/blackout-cutin.webp, 14fps 리미티드 펀치) → 1.15 왼쪽 안경알 '칭—!' 스파클 + 1프레임 흑백 반전
//   1.65~2.58 2프레임 흑백 먹물 임팩트 → '흑섬'식 검은 번개+진홍 불꽃 균열로 어둠을 찢으며 공 돌진 + 붓터치 '블랙아웃' 사선 띠(섬광 위 레이어, 0.88초)
//   D-0.62 탁구대 조명 스냅 점등 · D-0.3 카메라 원래 자리(공정함 유지)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_K = {
  arena: 0.14,
  off: [0.36, 0.54, 0.72], // 3컷 스냅 소등 (1프레임 단차)
  cutin: 0.80,             // 사선 일본 애니 컷인 등장
  glint: 1.15,             // 안경 번쩍 + 1프레임 흑백 반전
  tear: 1.65,              // 2프레임 먹물 임팩트 → 흑섬식 균열 + 공 돌진
};
const EMBERS = 64;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 만화 먹물 집중선(베타플래시) SVG 생성 (48가닥 불규칙한 뾰족 쐐기)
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

// 아레나 샷 얼굴 그림자 덮개 (눈 100% 숨김)
function shadowFaceTex() {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#ece9ea';
    g.fillRect(0, 0, w, w);
    g.fillStyle = '#090306';
    g.fillRect(0, 0, w, 134); // 셀 셰이딩식 칼같이 끊긴 이마·눈 그림자
  });
}

// 아레나 샷용 3D 셀 화이트 동글이 안경
function makeArenaGlasses() {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const rimGeo = new THREE.TorusGeometry(0.053, 0.0056, 10, 28);
  const lensMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  const lensGeo = new THREE.CircleGeometry(0.05, 24);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(s * 0.068, 0.008, -0.172);
    g.add(rim);
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.rotation.y = Math.PI;
    lens.position.set(s * 0.068, 0.008, -0.171);
    g.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.036, 8), rimMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.014, -0.175);
  g.add(bridge);
  g.userData.noFocus = true;
  return g;
}

export function createBlackoutCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tDir = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  const FS = 2.65, FR = 0.163;
  const blankFace = new THREE.Mesh(
    new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS),
    new THREE.MeshLambertMaterial({ map: shadowFaceTex() }),
  );
  blankFace.userData.noFocus = true;
  const arenaGlasses = makeArenaGlasses();

  // 1.65~2.58: 어둠을 찢고 카메라로 돌진하는 3D 흑섬(검정+진홍+순백) 공!
  const tearGrp = new THREE.Group();
  tearGrp.visible = false;
  grp.add(tearGrp);

  const tearBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.064, 24, 18),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  );
  tearBall.renderOrder = 23;
  tearGrp.add(tearBall);

  // 공을 감싸는 진홍 링 오라 + 칠흑 먹물 외곽
  const tearHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#e4002b', transparent: true, opacity: 0.96, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearHalo.renderOrder = 21;
  tearGrp.add(tearHalo);

  const tearStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearStar.renderOrder = 24;
  tearGrp.add(tearStar);

  // 먹물+진홍 원뿔 꼬리
  const streakGeo = new THREE.ConeGeometry(0.34, 4.0, 14, 1, true);
  streakGeo.rotateX(Math.PI / 2);
  streakGeo.translate(0, 0, -2.0);
  const streakTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.22, '#e4002b');
    gr.addColorStop(0.65, '#3a000c');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const tearStreak = new THREE.Mesh(
    streakGeo,
    new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  tearStreak.renderOrder = 20;
  tearGrp.add(tearStreak);

  // 각진 소닉붐 링 3겹 (애니 느낌의 다각형 링)
  const ringGeo = new THREE.RingGeometry(0.11, 0.142, 16);
  const tearRings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: i === 1 ? '#ffffff' : '#e4002b', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 22;
    tearGrp.add(m);
    return m;
  });

  // 먹물+진홍 파편 (점 하나 = 그리기 1회)
  const embPos = new Float32Array(EMBERS * 3);
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embPts = new THREE.Points(
    embGeo,
    new THREE.PointsMaterial({ map: fxTex('dot'), color: '#ff1e42', size: 0.036, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  embPts.frustumCulled = false;
  grp.add(embPts);
  const embers = [];
  for (let i = 0; i < EMBERS; i++) embers.push({ x: rnd(-3, 3), y: rnd(0.1, 2.5), z: rnd(-2.4, 2.4), vy: rnd(0.22, 0.56), ph: rnd(0, Math.PI * 2) });

  // 배경 2장 미리 로드: 아레나(/smash-bg/blackout.webp) + 일본 애니 컷인(/smash-bg/blackout-cutin.webp)
  let bgTex = null;
  let extTried = false;
  let cutinPreloaded = false;
  function tryLoadExtBg() {
    if (typeof Image === 'undefined') return;
    if (!cutinPreloaded) {
      cutinPreloaded = true;
      const ci = new Image();
      ci.src = '/smash-bg/blackout-cutin.webp';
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
    img.src = '/smash-bg/blackout.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      g.fillStyle = '#0c0205'; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#0c0205');
  const darkBg = new THREE.Color('#000000');

  // ── 화면 위 2D 일본 애니 작화 레이어 (z-index: 45, 대사 #smash-line z-index: 60 아래) ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-blackout';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    const betaDark = buildBetaFlashSvg('#000000');
    const betaWhite = buildBetaFlashSvg('#ffffff');
    ui.innerHTML = `
      <!-- 1) 히트스톱 만화 집중선 (0.00~0.14, 어두운 코트 위에서 선명하게) -->
      <svg class="hsbeta" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;filter:drop-shadow(0 0 6px #e4002b)">${betaWhite}</svg>

      <!-- 2) 아레나 셀-크림슨 대비 + 3컷 스냅 소등(완전 검정, 하드 에지!) -->
      <div class="redtint" style="position:absolute;inset:0;opacity:0;background:rgba(228,0,43,.26);mix-blend-mode:multiply"></div>
      <div class="d0" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,#000 0%,#000 22%,transparent 23%,transparent 77%,#000 78%,#000 100%)"></div>
      <div class="d1" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,#000 0%,#000 37%,transparent 38%,transparent 62%,#000 63%,#000 100%)"></div>
      <div class="d2" style="position:absolute;inset:0;opacity:0;background:linear-gradient(180deg,#000 0%,#000 46%,transparent 47%,transparent 100%)"></div>

      <!-- 3) 0.80~1.65 사선 일본 애니 작화 컷인 (blackout-cutin.webp + 삐죽한 먹선 테두리 + 안경 번쩍) -->
      <div class="cutwrap" style="position:absolute;inset:0;opacity:0">
        <!-- 뒤쪽 진홍 붓터치 테두리 -->
        <div class="cutrim" style="position:absolute;inset:-4%;background:#e4002b;clip-path:polygon(0 18%,100% 7%,100% 82%,0 93%)"></div>
        <!-- 굵은 먹선 테두리 -->
        <div class="cutink" style="position:absolute;inset:-4%;background:#000000;clip-path:polygon(0 19.8%,100% 8.8%,100% 80.2%,0 91.2%)"></div>
        <!-- 일본 애니 작화 일러스트 본체 (눈 0% + 동글이 안경 + '쉿') -->
        <div class="cutmask" style="position:absolute;inset:-4%;overflow:hidden;clip-path:polygon(0 21.4%,100% 10.4%,100% 78.6%,0 89.6%)">
          <img class="cutimg" src="/smash-bg/blackout-cutin.webp" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 42%;transform:scale(1.06);filter:contrast(1.14) saturate(1.12)"/>
        </div>
        <!-- 1.15 왼쪽 안경알 '메가네 키란' 추가 4각 스파클 + 대각선 섬광 베기 -->
        <svg class="gstar" viewBox="0 0 200 200" style="position:absolute;left:40%;top:31.5%;width:min(42vh,46vw);height:min(42vh,46vw);transform:translate(-50%,-50%) scale(0);opacity:0;filter:drop-shadow(0 0 12px #e4002b)">
          <path d="M100 0 L108 88 L200 100 L108 112 L100 200 L92 112 L0 100 L92 88 Z" fill="#ffffff"/>
          <path d="M100 32 L105 92 L168 100 L105 108 L100 168 L95 108 L32 100 L95 92 Z" fill="#e4002b" opacity=".55"/>
          <circle cx="100" cy="100" r="10" fill="#ffffff"/>
        </svg>
        <div class="gslash" style="position:absolute;left:-12%;right:-12%;top:32%;height:1.1vh;margin-top:-.55vh;background:linear-gradient(90deg,transparent 6%,#e4002b 28%,#ffffff 50%,#e4002b 72%,transparent 94%);box-shadow:0 0 2vh #ffffff,0 0 4.5vh #e4002b;opacity:0;transform:rotate(-16deg) scaleX(0)"></div>
      </div>

      <!-- 4) 1.65~1.73 2프레임 흑백 먹물 임팩트 프레임 (진짜 일본 애니 작화 타격감!) -->
      <div class="imp1" style="position:absolute;inset:0;background:#ffffff;opacity:0">
        <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          ${betaDark}
          <polygon points="0,285 280,248 470,195 500,90 535,195 725,245 1000,275 730,322 530,375 500,475 465,375 270,322" fill="#000000"/>
          <polygon points="0,281 440,264 500,220 560,264 1000,281 560,298 500,342 440,298" fill="#ffffff"/>
        </svg>
      </div>
      <div class="imp2" style="position:absolute;inset:0;background:#000000;opacity:0">
        <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          ${betaWhite}
          <polygon points="0,281 320,256 500,140 680,256 1000,281 680,308 500,422 320,308" fill="#e4002b"/>
          <polygon points="0,281 420,272 500,235 580,272 1000,281 580,290 500,327 420,290" fill="#ffffff"/>
        </svg>
      </div>

      <!-- 5) 1.70~2.58 '흑섬(黑閃)'식 검은 먹물 번개 + 진홍 불꽃 균열 + 만화 집중선 -->
      <svg class="bf" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:50% 48%">
        <!-- 먹물 집중선(흰/진홍 혼합) -->
        <g opacity=".42">${betaWhite}</g>
        <!-- 거친 진홍 불꽃 외곽 번개 -->
        <g fill="none" stroke="#e4002b" stroke-linejoin="miter" style="filter:drop-shadow(0 0 14px #e4002b)">
          <polyline points="-20,318 140,276 235,302 365,248 452,282 500,238 562,288 675,244 785,296 900,254 1020,270" stroke-width="34"/>
          <polyline points="500,275 426,184 468,140 385,48" stroke-width="24"/>
          <polyline points="500,275 582,172 544,126 640,34" stroke-width="24"/>
          <polyline points="500,275 415,372 454,412 362,520" stroke-width="22"/>
          <polyline points="500,275 592,384 552,424 662,528" stroke-width="22"/>
          <polyline points="500,275 268,176 220,192 92,108" stroke-width="18"/>
          <polyline points="500,275 734,376 792,356 922,448" stroke-width="18"/>
        </g>
        <!-- 안쪽 칠흑 먹물 코어 번개 (흑섬 특유의 검정+빨강 대비!) -->
        <g fill="none" stroke="#000000" stroke-linejoin="miter">
          <polyline points="-20,318 140,276 235,302 365,248 452,282 500,238 562,288 675,244 785,296 900,254 1020,270" stroke-width="16"/>
          <polyline points="500,275 426,184 468,140 385,48" stroke-width="11"/>
          <polyline points="500,275 582,172 544,126 640,34" stroke-width="11"/>
          <polyline points="500,275 415,372 454,412 362,520" stroke-width="10"/>
          <polyline points="500,275 592,384 552,424 662,528" stroke-width="10"/>
        </g>
        <!-- 날카로운 순백 스파크 번개선 -->
        <g fill="none" stroke="#ffffff" stroke-width="4.2" stroke-linejoin="miter">
          <polyline points="-10,312 145,270 238,295 368,242 455,276 500,232 565,282 678,238 788,290 905,248 1015,264"/>
          <polyline points="500,275 430,180 470,136 390,44"/>
          <polyline points="500,275 586,168 548,122 644,30"/>
        </g>
      </svg>

      <!-- 6) 영화 위아래 검은 띠 -->
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#000000;transform-origin:top"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#000000;transform-origin:bottom"></div>
      </div>

      <!-- 7) 섬광 (band보다 아래!) -->
      <div class="flash" style="position:absolute;inset:0;background:#ffffff;opacity:0"></div>

      <!-- 8) 거친 수묵 붓터치 사선 필살기 띠 (1.70~2.58, 섬광 위에서 쾅!) -->
      <div class="band" style="position:absolute;left:-12%;right:-12%;top:66%;height:17.5vh;transform:rotate(-5deg);display:flex;align-items:center;justify-content:center;gap:2.4vh;background:linear-gradient(90deg,transparent 4%,#000000 14%,#120004 50%,#000000 86%,transparent 96%);border-top:.65vh solid #e4002b;border-bottom:.42vh solid #ffffff;box-shadow:0 12px 44px rgba(0,0,0,.95);opacity:0">
        <!-- 진홍 낙관 인장 '黒' -->
        <div style="width:7.8vh;height:7.8vh;border:.45vh solid #e4002b;background:#b80022;color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:4.2vh;line-height:1;transform:rotate(5deg);box-shadow:0 0 0 .35vh #000,0 0 22px rgba(228,0,43,.9);flex-shrink:0">黒</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(8.2vh,11vw);color:#ffffff;letter-spacing:.14em;line-height:1;text-shadow:.45vh .45vh 0 #e4002b,-.25vh -.25vh 0 #000,0 0 2.4vh rgba(228,0,43,.9);white-space:nowrap">블랙아웃</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#ffd0d8;margin-top:.4vh;letter-spacing:.1em;white-space:nowrap;text-shadow:0 2px 6px #000"></div>
        </div>
      </div>`;
    document.body.appendChild(ui);
    ui.hsbeta = ui.querySelector('.hsbeta');
    ui.redtint = ui.querySelector('.redtint');
    ui.dims = [0, 1, 2].map((i) => ui.querySelector(`.d${i}`));
    ui.cutwrap = ui.querySelector('.cutwrap');
    ui.cutimg = ui.querySelector('.cutimg');
    ui.gstar = ui.querySelector('.gstar');
    ui.gslash = ui.querySelector('.gslash');
    ui.imp1 = ui.querySelector('.imp1');
    ui.imp2 = ui.querySelector('.imp2');
    ui.bf = ui.querySelector('.bf');
    ui.bars = ui.querySelector('.bars').children;
    ui.flash = ui.querySelector('.flash');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    return ui;
  }

  function facePropsOn(c, on) {
    const at = c?.char?.faceAt;
    if (on && at && blankFace.parent !== at) at.add(blankFace);
    else if (!on && blankFace.parent) blankFace.parent.remove(blankFace);
    if (on && at && arenaGlasses.parent !== at) at.add(arenaGlasses);
    else if (!on && arenaGlasses.parent) arenaGlasses.parent.remove(arenaGlasses);
  }
  function resetCanvas(c) {
    const cv = getCanvas?.();
    if (cv && c?.filtered) { cv.style.filter = ''; c.filtered = false; }
  }
  function hide(c) {
    grp.visible = false;
    tearGrp.visible = false;
    facePropsOn(c, false);
    camera.up.set(0, 1, 0);
    if (ui) ui.style.display = 'none';
    resetCanvas(c);
    if (c?.char) c.char.group.visible = c.charVis ?? true;
  }

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < WT_K.arena) { camera.up.set(0, 1, 0); return; }
    if (e < WT_K.cutin) { // 3컷 스냅 소등: 컷마다 화각이 뚝! 뚝! 뚝! 좁아짐(리미티드 애니 감성)
      const step = WT_K.off.filter((t) => e >= t).length;
      camera.up.set(sx * (step % 2 ? -0.04 : 0.03), 1, 0).normalize();
      tA.set(ch.x + sx * (0.24 - step * 0.06), 0.72 - step * 0.04, ch.z + f * (3.55 - step * 0.25));
      tB.set(ch.x, 1.04, ch.z - f * 0.3);
      setCam(tA, tB, 52 - step * 4, 1);
    } else if (e < WT_K.tear) {
      camera.up.set(0, 1, 0);
      tB.set(ch.x, 1.04, ch.z);
      tA.set(ch.x, 1.04, ch.z + f * 2.2);
      setCam(tA, tB, 46, 1);
    } else if (e < ret) { // 1.65~2.58 공이 어둠을 찢고 정면 돌진!
      const k = easeOut(lin(e, WT_K.tear, ret));
      camera.up.set(sx * -0.05 * (1 - k), 1, 0).normalize();
      tB.set(ch.x, 1.04, ch.z);
      tA.set(ch.x, 1.04, ch.z + f * (2.6 + 0.32 * k));
      setCam(tA, tB, 48 + 9 * k, 1);
    } else { // 공정함 복귀 (D-0.3에 완전히 원래 시점)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.055;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.055;
    }
    c.shake *= 0.8;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); },
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.shake = 0; c.hit = false; c.filtered = false; c.offs = 0; c.glinted = false;
      for (const q of embers) { q.x = rnd(-3, 3); q.y = rnd(0.1, 2.5); q.z = rnd(-2.4, 2.4); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onArena = e >= WT_K.arena && e < WT_K.cutin;
      const onCutin = e >= WT_K.cutin && e < WT_K.tear;
      const onTear = e >= WT_K.tear && e < ret;
      const onStage = onArena || onCutin || onTear;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        if (onArena) {
          stageShow.add(topOf(c.char.group));
          stageShow.add(topOf(ball));
          stageShow.add(root);
          const bg = getBg();
          const step = WT_K.off.filter((t) => e >= t).length;
          if (bg) fitBg(bg, 1.02 + step * 0.035, 0, -0.05);
          const lv = [1, 0.65, 0.34, 0.08][step];
          stageLight.sky.set('#ffd0d8');
          stageLight.ground.set('#38040e');
          stageLight.hi = 1.45 * lv;
          stageLight.sun.set('#ff4260');
          stageLight.si = 2.5 * lv;
          stageLight.sunPos.set(ch.x, 4.2, ch.z + f * 1.4);
          stageLight.sunAt.set(ch.x, 0.9, ch.z);
          c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
        } else {
          stageShow.add(root);
          stageLight.sky.set('#1e0006');
          stageLight.ground.set('#000000');
          stageLight.hi = 0.2;
          stageLight.sun.set('#e4002b');
          stageLight.si = 0.2;
          stageLight.sunPos.set(ch.x, 2.5, ch.z + f * 1.8);
          stageLight.sunAt.set(ch.x, 1.0, ch.z);
          c.stage = { bg: darkBg, show: stageShow, light: stageLight };
        }
      } else c.stage = null;

      while (c.offs < WT_K.off.length && e >= WT_K.off[c.offs]) {
        c.offs++;
        c.shake = 0.45 + c.offs * 0.12;
      }
      if (e >= WT_K.glint && !c.glinted) { c.glinted = true; c.shake = 0.72; }

      c.char.group.visible = c.charVis && onArena;
      facePropsOn(c, onArena);

      // 1.65~2.58: 흑섬식 어둠 찢고 나오는 3D 공!
      tearGrp.visible = onTear && e >= WT_K.tear + 0.07;
      if (tearGrp.visible) {
        const tk = lin(e, WT_K.tear + 0.07, ret);
        const rush = easeIn(Math.min(1, tk * 1.15));
        tDir.subVectors(camera.position, tB.set(ch.x, 1.04, ch.z)).normalize();
        const dist = 0.08 + rush * 1.82;
        tearGrp.position.set(ch.x + tDir.x * dist, 1.04 + tDir.y * dist, ch.z + tDir.z * dist);
        tearBall.scale.setScalar(0.84 + rush * 4.6);
        tearHalo.scale.setScalar(0.48 + rush * 2.2);
        tearStar.scale.setScalar(0.35 + rush * 1.6);
        tearStar.material.rotation = (e - WT_K.tear) * 6.2;
        tearStreak.lookAt(ch.x, 1.04, ch.z);
        tearStreak.material.opacity = Number((0.92 * (1 - lin(tk, 0.72, 1))).toFixed(2));
        tearStreak.scale.set(0.7 + rush * 2.0, 0.7 + rush * 2.0, 0.55 + rush * 1.15);
        tearRings.forEach((m, i) => {
          const ph = Math.max(0, Math.min(1, (e - (WT_K.tear + 0.07) - i * 0.08) / 0.4));
          m.lookAt(camera.position);
          m.scale.setScalar(0.65 + ph * 10.2);
          m.material.opacity = ph > 0 && ph < 1 ? (1 - ph) * 0.92 : 0;
        });
      }

      embPts.visible = onStage;
      if (embPts.visible) {
        const speed = onTear ? 4.2 : 1.0;
        for (let i = 0; i < EMBERS; i++) {
          const q = embers[i];
          q.y += q.vy * dt * speed;
          if (q.y > 2.6) q.y = 0.1;
          embPos[i * 3] = ch.x + q.x + Math.sin(e * 1.8 + q.ph) * 0.08;
          embPos[i * 3 + 1] = q.y;
          embPos[i * 3 + 2] = ch.z + q.z;
        }
        embGeo.attributes.position.needsUpdate = true;
        embPts.material.opacity = onTear ? 0.95 : 0.6;
      }

      if (e >= WT_K.tear && !c.hit) {
        c.hit = true;
        c.shake = 1.6;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.12, grow: 10.5, life: 0.36, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#e4002b', size: 0.095, grow: 8.4, life: 0.5, speed: 0, up: 0, add: true, wait: 0.035 });
          emit({ tex: 'star4', n: 18, color: ['#ffffff', '#e4002b', '#ff6078'], size: 0.062, grow: 0.54, life: 0.46, speed: 4.1, up: 0.25, drag: 2.3, add: true, spin: 10 });
        }, [ch.x, 1.04, ch.z], 2, f);
      }

      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_K.arena, WT_K.arena + 0.12)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`;
      o.bars[1].style.transform = `scaleY(${bk})`;

      // 1) 히트스톱 먹물 집중선 (0.00~0.14)
      o.hsbeta.style.opacity = e < WT_K.arena ? '0.88' : '0';

      // 2) 아레나 3컷 스냅 소등 (1프레임 단차로 뚝! 뚝! 뚝!)
      const inArena = e >= WT_K.arena && e < WT_K.cutin;
      o.redtint.style.opacity = inArena ? '1' : '0';
      o.dims.forEach((el, i) => {
        el.style.opacity = inArena && e >= WT_K.off[i] ? '1' : '0';
      });

      // 3) 0.80~1.65 사선 일본 애니 컷인 (14fps 리미티드 애니 느낌 + 1.15 안경 번쩍 + 1프레임 흑백 반전!)
      const inCutin = e >= WT_K.cutin && e < WT_K.tear;
      if (inCutin) {
        const ck = lin(e, WT_K.cutin, WT_K.tear);
        const snapIn = easeOut(lin(e, WT_K.cutin, WT_K.cutin + 0.08));
        // 14fps 계단식(리미티드 애니) 줌 & 미세 흔들림
        const stepT = Math.floor((e - WT_K.cutin) * 14) / 14;
        const jx = e < WT_K.cutin + 0.12 || (e >= WT_K.glint && e < WT_K.glint + 0.12) ? Math.sin(stepT * 190) * 1.1 : 0;
        const jy = e < WT_K.cutin + 0.12 || (e >= WT_K.glint && e < WT_K.glint + 0.12) ? Math.cos(stepT * 230) * 0.7 : 0;
        o.cutwrap.style.opacity = '1';
        o.cutwrap.style.transform = `translate(${((1 - snapIn) * -18 + jx).toFixed(2)}%, ${jy.toFixed(2)}%)`;
        const invert = e >= WT_K.glint && e < WT_K.glint + 0.048;
        o.cutimg.style.transform = `scale(${(1.04 + 0.1 * stepT).toFixed(3)})`;
        o.cutimg.style.filter = invert
          ? 'grayscale(1) invert(1) contrast(3.2)'
          : 'contrast(1.16) saturate(1.14)';
        // 1.15 왼쪽 안경알 '메가네 키란' 스파클 + 대각선 섬광 베기
        const gk = spike(e, WT_K.glint, 0.02, 0.34, 1);
        o.gstar.style.opacity = gk.toFixed(2);
        o.gstar.style.transform = `translate(-50%,-50%) scale(${(0.2 + 1.15 * gk).toFixed(3)}) rotate(${(stepT * 24).toFixed(1)}deg)`;
        const sk = spike(e, WT_K.glint, 0.015, 0.18, 1);
        o.gslash.style.opacity = sk.toFixed(2);
        o.gslash.style.transform = `rotate(-16deg) scaleX(${(0.15 + 0.95 * easeOut(lin(e, WT_K.glint - 0.015, WT_K.glint + 0.045))).toFixed(3)})`;
        void ck;
      } else {
        o.cutwrap.style.opacity = '0';
      }

      // 4) 1.65~1.73 2프레임 흑백/진홍 먹물 임팩트 프레임!
      o.imp1.style.opacity = e >= WT_K.tear && e < WT_K.tear + 0.042 ? '1' : '0';
      o.imp2.style.opacity = e >= WT_K.tear + 0.042 && e < WT_K.tear + 0.084 ? '1' : '0';

      // 5) 1.72~2.58 '흑섬'식 먹물 번개 + 진홍 불꽃 균열 (16fps 리미티드 진동!)
      const inBf = e >= WT_K.tear + 0.07 && e < ret;
      if (inBf) {
        const tk = lin(e, WT_K.tear + 0.07, ret);
        const pop = easeOut(Math.min(1, tk / 0.1));
        const stepB = Math.floor((e - WT_K.tear) * 16);
        const flipY = stepB % 2 === 1 ? -1 : 1;
        o.bf.style.opacity = (1 - lin(tk, 0.62, 0.98)).toFixed(2);
        o.bf.style.transform = `scaleX(${(0.45 + pop * 0.7).toFixed(3)}) scaleY(${((0.55 + pop * 0.62) * flipY).toFixed(3)})`;
      } else {
        o.bf.style.opacity = '0';
      }

      // 6) 섬광 (band보다 아래!)
      o.flash.style.opacity = Math.max(
        spike(e, WT_K.cutin, 0.01, 0.09, 0.45),
        spike(e, WT_K.glint, 0.01, 0.1, 0.36),
        spike(e, ret, 0.03, 0.18, 0.68),
      ).toFixed(2);

      // 7) 거친 수묵 붓터치 사선 필살기 띠 (1.74~2.58, 임팩트 프레임 직후 0.84초 또렷하게!)
      const b0 = 1.74, b1 = ret;
      const inK = easeOut(lin(e, b0, b0 + 0.09)), outK = ease(lin(e, b1 - 0.09, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-5deg) translateX(${(1 - inK) * -108 + outK * 112 + (e - b0) * 3.2}%)`;

      // 8) 히트스톱 흑백 펜선 대비
      const cv = getCanvas?.();
      if (cv) {
        let filt = '';
        if (e < WT_K.arena) filt = 'grayscale(1) contrast(2.3)';
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
      }
    },
  };
}
