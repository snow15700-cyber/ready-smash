// 🤫 신화 스매시 '블랙아웃' v2 컷신 (smash-legend.md 6-3):
//   칠흑(#030305) × 시그니처 진홍(#E4002B) × 순백 안경 광택(#FFFFFF) — 눈은 절대 보이지 않음!
//   0.00~0.14 ❗ 예고·히트스톱(소리 급정지)
//   0.14~0.85 붉은 안개가 감도는 결승전 아레나(/smash-bg/blackout.webp) + 대사("불 좀 꺼줄래, 내 공 좀 보게.") + 4연타 도미노 소등('탁! 탁! 탁! 쿵!')
//   0.85~1.72 칠흑 정중앙을 진홍빛 수평 균열이 찢으며 열림 → 눈 없는 반사 동글이 안경 + 어두운 역광 실루엣 '쉿' 손가락 → 1.18 진홍·순백 안경 번쩍('칭—!')
//   1.72~2.58 어둠이 진홍·순백 균열로 쫙 찢어지며 붉은 오라를 두른 공이 카메라 정면으로 돌진 + '블랙아웃' 사선 띠(섬광 위 레이어, 0.84초)
//   D-0.62 탁구대 조명 점등 · D-0.3 카메라 원래 자리(공정함 유지)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_K = {
  arena: 0.14,
  off: [0.40, 0.54, 0.68, 0.82], // 4연타 아레나 도미노 소등
  dark: 0.85,                    // 완전 암전 + 진홍 수평 균열 열림
  glint: 1.18,                   // 눈 없는 동글이 안경 번쩍('칭—!')
  tear: 1.72,                    // 어둠을 찢고 공 돌진!
};
const EMBERS = 64;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 눈·눈썹·입을 100% 가리는 어두운 그림자 덮개 (아레나 샷에서도 눈이 안 보이게)
function shadowFaceTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8e5e6';
    g.fillRect(0, 0, w, h);
    const sh = g.createLinearGradient(0, 24, 0, 170);
    sh.addColorStop(0, 'rgba(12,4,8,0.68)');
    sh.addColorStop(0.55, 'rgba(24,6,14,0.42)');
    sh.addColorStop(1, 'rgba(24,6,14,0)');
    g.fillStyle = sh;
    g.fillRect(0, 0, w, 175);
    void h;
  });
}

// 아레나 샷용 3D 불투명 반사 동글이 안경 (눈 100% 차단)
function makeArenaGlasses() {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({ color: '#f2f4f8', metalness: 0.9, roughness: 0.14, emissive: '#e4002b', emissiveIntensity: 0.28 });
  const rimGeo = new THREE.TorusGeometry(0.053, 0.0056, 12, 32);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(s * 0.068, 0.008, -0.172);
    g.add(rim);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.036, 8), rimMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.014, -0.175);
  g.add(bridge);
  const lensTex = canvasTex(128, 128, (c, w, h) => {
    const m = w / 2, r = w * 0.48;
    c.save(); c.beginPath(); c.arc(m, m, r, 0, Math.PI * 2); c.clip();
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.42, '#cfd6e0'); bg.addColorStop(0.8, '#2a0b14'); bg.addColorStop(1, '#090306');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.translate(m, m); c.rotate(-0.62);
    c.fillStyle = 'rgba(255,255,255,0.96)'; c.fillRect(-22, -h, 18, h * 2);
    c.fillStyle = 'rgba(255,60,90,0.45)'; c.fillRect(6, -h, 8, h * 2);
    c.restore();
  });
  const lensMat = new THREE.MeshBasicMaterial({ map: lensTex, side: THREE.DoubleSide });
  const lensGeo = new THREE.CircleGeometry(0.051, 28);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(lensGeo, lensMat);
    m.rotation.y = Math.PI;
    m.position.set(s * 0.068, 0.008, -0.171);
    g.add(m);
  }
  g.userData.noFocus = true;
  return g;
}

export function createBlackoutCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tDir = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 아레나 샷 얼굴 덮개 + 불투명 은테 안경
  const FS = 2.65, FR = 0.163;
  const blankFace = new THREE.Mesh(
    new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS),
    new THREE.MeshLambertMaterial({ map: shadowFaceTex() }),
  );
  blankFace.userData.noFocus = true;
  const arenaGlasses = makeArenaGlasses();

  // 1.72~2.58: 칠흑을 찢고 카메라 정면으로 돌진하는 3D 진홍·순백 공 + 꼬리 광선 + 소닉붐 링!
  const tearGrp = new THREE.Group();
  tearGrp.visible = false;
  grp.add(tearGrp);

  const tearBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 28, 22),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  );
  tearBall.renderOrder = 22;
  tearGrp.add(tearBall);

  const tearHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#e4002b', transparent: true, opacity: 0.96, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearHalo.renderOrder = 21;
  tearGrp.add(tearHalo);

  const tearStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, opacity: 0.96, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearStar.renderOrder = 23;
  tearGrp.add(tearStar);

  const streakGeo = new THREE.ConeGeometry(0.32, 3.8, 18, 1, true);
  streakGeo.rotateX(Math.PI / 2);
  streakGeo.translate(0, 0, -1.9);
  const streakTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0.96)');
    gr.addColorStop(0.28, 'rgba(255,40,72,0.78)');
    gr.addColorStop(0.68, 'rgba(180,0,34,0.34)');
    gr.addColorStop(1, 'rgba(20,0,6,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const tearStreak = new THREE.Mesh(
    streakGeo,
    new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  tearStreak.renderOrder = 20;
  tearGrp.add(tearStreak);

  const ringGeo = new THREE.RingGeometry(0.11, 0.138, 48);
  const tearRings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: i === 0 ? '#ffffff' : '#ff2448', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 21;
    tearGrp.add(m);
    return m;
  });

  // 붉은 불티·재 입자 (점 하나 = 그리기 1회)
  const embPos = new Float32Array(EMBERS * 3);
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embPts = new THREE.Points(
    embGeo,
    new THREE.PointsMaterial({ map: fxTex('dot'), color: '#ff3050', size: 0.032, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  embPts.frustumCulled = false;
  grp.add(embPts);
  const embers = [];
  for (let i = 0; i < EMBERS; i++) embers.push({ x: rnd(-3, 3), y: rnd(0.1, 2.5), z: rnd(-2.4, 2.4), vy: rnd(0.18, 0.48), ph: rnd(0, Math.PI * 2) });

  // 배경: 결승전 대형 실내 아레나 (/smash-bg/blackout.webp)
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
      onTex?.(tex);
    };
    img.src = '/smash-bg/blackout.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#14040a'); sky.addColorStop(0.55, '#2b0812'); sky.addColorStop(1, '#080205');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#14040a');
  const darkBg = new THREE.Color('#000002');

  // ── 화면 위 2D: z-index 45 (대사 #smash-line z-index 60 아래, 경기 HUD 위) ──
  // DOM 순서: 붉은 아레나 안개 → 4단계 도미노 소등 막 → 진홍 수평 균열 + 눈 없는 동글이 안경 & 역광 '쉿' 실루엣 → 안경 섬광 → 어둠 찢김 균열 & 스피드선 → 영화 띠 → 섬광 → 필살기 띠(band, 맨 위!)
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-blackout';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <!-- 1) 결승전 아레나를 붉게 물들이는 시그니처 진홍 조명 안개 -->
      <div class="redhaze" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 85% 70% at 50% 45%,rgba(228,0,43,.22) 0%,rgba(130,0,26,.44) 62%,rgba(8,1,4,.84) 100%);mix-blend-mode:multiply"></div>
      <div class="redglow" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 72% 48% at 50% 82%,rgba(228,0,43,.34) 0%,rgba(228,0,43,0) 72%)"></div>
      <!-- 2) 4연타 아레나 도미노 소등 ('탁! 탁! 탁! 쿵!') -->
      <div class="d0" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,#020103 0%,rgba(2,1,3,.98) 20%,rgba(2,1,3,0) 30%,rgba(2,1,3,0) 70%,rgba(2,1,3,.98) 80%,#020103 100%)"></div>
      <div class="d1" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,#020103 0%,rgba(2,1,3,.98) 35%,rgba(2,1,3,0) 44%,rgba(2,1,3,0) 56%,rgba(2,1,3,.98) 65%,#020103 100%)"></div>
      <div class="d2" style="position:absolute;inset:0;opacity:0;background:linear-gradient(180deg,#020103 0%,rgba(2,1,3,.98) 42%,rgba(2,1,3,.55) 62%,rgba(2,1,3,0) 80%)"></div>
      <div class="d3" style="position:absolute;inset:0;opacity:0;background:#010002"></div>

      <!-- 3) 0.85~1.72 칠흑을 찢고 나타나는 진홍 수평 균열 + 눈 없는 동글이 안경 + 어두운 역광 '쉿' 실루엣 -->
      <div class="vis" style="position:absolute;inset:0;opacity:0">
        <!-- 뒤쪽 진홍 오라 + 수평으로 찢어진 빛 틈 -->
        <div class="riftbg" style="position:absolute;left:-6%;right:-6%;top:50%;height:46vh;margin-top:-23vh;background:linear-gradient(180deg,transparent 0%,rgba(228,0,43,.16) 24%,rgba(228,0,43,.42) 50%,rgba(228,0,43,.16) 76%,transparent 100%);transform:scaleY(0);transform-origin:50% 50%"></div>
        <div class="riftline" style="position:absolute;left:-6%;right:-6%;top:43%;height:.55vh;background:linear-gradient(90deg,transparent 4%,#e4002b 24%,#ffffff 50%,#e4002b 76%,transparent 96%);box-shadow:0 0 2.2vh #e4002b,0 0 5vh rgba(228,0,43,.95);transform:scaleX(0)"></div>
        <!-- 눈이 전혀 보이지 않는 순백 반사 동글이 안경 + 아래 어두운 역광 '쉿' 손가락 실루엣 (고해상도 SVG) -->
        <svg class="hero" viewBox="0 0 640 420" style="position:absolute;left:50%;top:50%;width:min(86vh,94vw);height:auto;transform:translate(-50%,-50%);overflow:visible">
          <defs>
            <linearGradient id="boLensG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="36%" stop-color="#d4dce6"/>
              <stop offset="72%" stop-color="#2a0a12"/>
              <stop offset="100%" stop-color="#070204"/>
            </linearGradient>
            <linearGradient id="boHandRim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ff4866"/>
              <stop offset="45%" stop-color="#e4002b"/>
              <stop offset="100%" stop-color="#3a000c"/>
            </linearGradient>
            <clipPath id="boClipL"><circle cx="218" cy="146" r="76"/></clipPath>
            <clipPath id="boClipR"><circle cx="422" cy="146" r="76"/></clipPath>
            <radialGradient id="boRedAura" cx="50%" cy="42%" r="52%">
              <stop offset="0%" stop-color="rgba(228,0,43,.52)"/>
              <stop offset="55%" stop-color="rgba(160,0,30,.18)"/>
              <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
            </radialGradient>
            <linearGradient id="boSilRim" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="rgba(228,0,43,.42)"/>
              <stop offset="68%" stop-color="rgba(228,0,43,.22)"/>
              <stop offset="100%" stop-color="rgba(228,0,43,0)"/>
            </linearGradient>
          </defs>
          <!-- 붉은 후광 -->
          <ellipse cx="320" cy="170" rx="280" ry="150" fill="url(#boRedAura)"/>
          <!-- 어렴풋한 머리/어깨 역광 실루엣 (눈 없음, 아래쪽은 칠흑에 자연스럽게 녹아듦) -->
          <path d="M115 470 C138 282 178 242 230 232 C180 198 164 134 196 76 C228 20 412 20 444 76 C476 134 460 198 410 232 C462 242 502 282 525 470" fill="#050204" stroke="url(#boSilRim)" stroke-width="2.6"/>
          <!-- 왼쪽·오른쪽 불투명 반사 동글이 안경알 (눈 0%) -->
          <g style="filter:drop-shadow(0 0 18px rgba(255,255,255,.55)) drop-shadow(0 0 32px rgba(228,0,43,.85))">
            <!-- 안경다리 -->
            <path d="M140 140 L92 130 M500 140 L548 130" stroke="#f4f6fa" stroke-width="6.5" stroke-linecap="round"/>
            <!-- 왼쪽 렌즈 -->
            <circle cx="218" cy="146" r="76" fill="url(#boLensG)"/>
            <g clip-path="url(#boClipL)">
              <polygon points="154,60 194,60 278,236 238,236" fill="rgba(255,255,255,.96)"/>
              <polygon points="212,60 228,60 310,236 294,236" fill="rgba(255,190,202,.65)"/>
            </g>
            <circle cx="218" cy="146" r="76" fill="none" stroke="#ffffff" stroke-width="7"/>
            <!-- 오른쪽 렌즈 -->
            <circle cx="422" cy="146" r="76" fill="url(#boLensG)"/>
            <g clip-path="url(#boClipR)">
              <polygon points="358,60 398,60 482,236 442,236" fill="rgba(255,255,255,.96)"/>
              <polygon points="416,60 432,60 514,236 498,236" fill="rgba(255,190,202,.65)"/>
            </g>
            <circle cx="422" cy="146" r="76" fill="none" stroke="#ffffff" stroke-width="7"/>
            <!-- 코 브릿지 -->
            <path d="M294 142 Q320 124 346 142" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round"/>
          </g>
          <!-- 안경 아래 어두운 역광 실루엣 '쉿' 오른손 (검지 왼쪽 수직 + 오른쪽에 접힌 중지·약지·소지 3마디 + 앞 엄지) -->
          <g class="shh" style="transform-origin:320px 330px;filter:drop-shadow(0 0 14px rgba(228,0,43,.82))">
            <!-- 손바닥 & 손목 실루엣 -->
            <path d="M296 322 C292 356 306 382 336 384 C368 386 386 362 384 328 C382 308 364 294 342 296 L326 296 Z" fill="#070204" stroke="url(#boHandRim)" stroke-width="4" stroke-linejoin="round"/>
            <!-- 오른쪽에 접힌 3손가락 (중지·약지·소지 비대칭 스택) -->
            <rect x="326" y="294" width="38" height="24" rx="12" fill="#070204" stroke="url(#boHandRim)" stroke-width="3.6"/>
            <rect x="330" y="316" width="36" height="23" rx="11.5" fill="#070204" stroke="url(#boHandRim)" stroke-width="3.6"/>
            <rect x="332" y="337" width="30" height="21" rx="10.5" fill="#070204" stroke="url(#boHandRim)" stroke-width="3.6"/>
            <!-- 세운 검지 (정중앙 x=316, 확실한 검지 위치) -->
            <rect x="299" y="214" width="32" height="118" rx="16" fill="#070204" stroke="url(#boHandRim)" stroke-width="4.2"/>
            <!-- 검지 끝 날카로운 붉은 림 하이라이트 -->
            <path d="M308 226 C312 220 318 220 322 226" fill="none" stroke="#ff9aaa" stroke-width="2.6" stroke-linecap="round"/>
            <!-- 앞쪽으로 감아 쥔 엄지 -->
            <path d="M298 320 C298 308 314 304 334 314 C344 319 346 332 336 338 C322 344 302 338 298 320 Z" fill="#070204" stroke="url(#boHandRim)" stroke-width="3.8" stroke-linejoin="round"/>
          </g>
          <!-- 1.18 안경 번쩍 십자 별빛 ('칭—!') -->
          <g class="gstar" style="transform-origin:190px 118px;opacity:0;filter:drop-shadow(0 0 18px #e4002b) drop-shadow(0 0 8px #ffffff)">
            <path d="M190 10 L200 106 L320 118 L200 130 L190 226 L180 130 L60 118 L180 106 Z" fill="#ffffff"/>
            <circle cx="190" cy="118" r="24" fill="#ff3858" opacity=".72"/>
            <circle cx="190" cy="118" r="12" fill="#ffffff"/>
          </g>
        </svg>
        <!-- 1.18 화면을 대각선으로 가르는 진홍·순백 안경 섬광 줄 -->
        <div class="gslash" style="position:absolute;left:-12%;right:-12%;top:37%;height:.9vh;margin-top:-.45vh;background:linear-gradient(90deg,transparent 8%,#e4002b 32%,#ffffff 50%,#e4002b 68%,transparent 92%);box-shadow:0 0 2.4vh #fff,0 0 5.5vh #e4002b;opacity:0;transform:rotate(-8deg) scaleX(0)"></div>
      </div>

      <!-- 4) 1.72 공이 칠흑을 '쩍!' 찢고 나오는 진홍·순백 균열 + 스피드선 -->
      <svg class="tear" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:50% 48%;filter:drop-shadow(0 0 18px #e4002b) drop-shadow(0 0 8px #ff6078)">
        <defs>
          <linearGradient id="boRedTearG" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#e4002b" stop-opacity="0"/>
            <stop offset="16%" stop-color="#e4002b" stop-opacity=".95"/>
            <stop offset="46%" stop-color="#ff4866" stop-opacity="1"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
            <stop offset="54%" stop-color="#ff4866" stop-opacity="1"/>
            <stop offset="84%" stop-color="#e4002b" stop-opacity=".95"/>
            <stop offset="100%" stop-color="#e4002b" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <polygon points="0,270 185,264 365,250 452,232 500,210 548,232 635,250 815,264 1000,270 815,277 635,292 548,310 500,332 452,310 365,292 185,277" fill="url(#boRedTearG)"/>
        <path d="M0 270 L180 266 L350 256 L460 246 L500 236 L540 246 L650 256 L820 266 L1000 270 M500 236 L444 136 L412 88 M500 236 L566 130 L602 82 M500 306 L436 402 L408 452 M500 306 L572 408 L600 456" stroke="#ffffff" stroke-width="4" stroke-linejoin="round" fill="none"/>
      </svg>
      <svg class="spdl" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0">
        <g stroke-linecap="round">
          <line x1="500" y1="270" x2="20" y2="20" stroke="#ff2a48" stroke-width="3.5"/><line x1="500" y1="270" x2="220" y2="-10" stroke="#ffffff" stroke-width="2"/>
          <line x1="500" y1="270" x2="780" y2="-10" stroke="#ffffff" stroke-width="2"/><line x1="500" y1="270" x2="980" y2="20" stroke="#ff2a48" stroke-width="3.5"/>
          <line x1="500" y1="270" x2="10" y2="170" stroke="#ff667e" stroke-width="2.5"/><line x1="500" y1="270" x2="990" y2="180" stroke="#ff667e" stroke-width="2.5"/>
          <line x1="500" y1="270" x2="10" y2="390" stroke="#ff667e" stroke-width="2.5"/><line x1="500" y1="270" x2="990" y2="380" stroke="#ff667e" stroke-width="2.5"/>
          <line x1="500" y1="270" x2="30" y2="540" stroke="#ff2a48" stroke-width="3.5"/><line x1="500" y1="270" x2="970" y2="540" stroke="#ff2a48" stroke-width="3.5"/>
          <line x1="500" y1="270" x2="280" y2="570" stroke="#ffffff" stroke-width="2"/><line x1="500" y1="270" x2="720" y2="570" stroke="#ffffff" stroke-width="2"/>
        </g>
      </svg>

      <!-- 5) 영화 위아래 검은 띠 -->
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#020002;transform-origin:top;box-shadow:0 2px 18px rgba(0,0,0,.9)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#020002;transform-origin:bottom;box-shadow:0 -2px 18px rgba(0,0,0,.9)"></div>
      </div>

      <!-- 6) 섬광 (band보다 아래!) -->
      <div class="flash" style="position:absolute;inset:0;background:radial-gradient(circle,#ffffff 0%,#ff9eb0 55%,#e4002b 100%);opacity:0"></div>

      <!-- 7) 칠흑 × 진홍 시그니처 사선 필살기 띠 (1.74~2.58, 섬광 위에서 또렷하게!) -->
      <div class="band" style="position:absolute;left:-12%;right:-12%;top:66%;height:17vh;transform:rotate(-4.5deg);display:flex;align-items:center;justify-content:center;gap:2.5vh;background:linear-gradient(90deg,transparent 5%,rgba(5,1,3,.97) 16%,rgba(32,2,10,.98) 48%,rgba(5,1,3,.97) 84%,transparent 95%);border-top:.5vh solid #ff2448;border-bottom:.38vh solid #ffffff;box-shadow:0 12px 48px rgba(0,0,0,.95),0 0 28px rgba(228,0,43,.58);opacity:0">
        <div style="width:7.4vh;height:7.4vh;border:.4vh solid #ff2448;border-radius:50%;background:radial-gradient(circle at 38% 35%,rgba(255,255,255,.22),rgba(228,0,43,.28) 52%,rgba(6,1,3,.96) 88%);display:flex;align-items:center;justify-content:center;box-shadow:0 0 24px rgba(228,0,43,.92),inset 0 0 12px rgba(255,255,255,.22);flex-shrink:0">
          <svg viewBox="0 0 64 32" style="width:5.6vh;height:2.8vh"><circle cx="17" cy="16" r="11" fill="rgba(255,255,255,.18)" stroke="#fff" stroke-width="3.2"/><circle cx="47" cy="16" r="11" fill="rgba(255,255,255,.18)" stroke="#fff" stroke-width="3.2"/><path d="M28 15 Q32 10 36 15" fill="none" stroke="#fff" stroke-width="3"/><path d="M13 8 L15 13 L20 15 L15 17 L13 22 L11 17 L6 15 L11 13 Z" fill="#ff2448"/></svg>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(8vh,10.8vw);color:#ffffff;letter-spacing:.14em;line-height:1;text-shadow:0 .45vh 0 #3a000c,0 0 2.4vh #e4002b,0 0 4.6vh rgba(228,0,43,.85);white-space:nowrap">블랙아웃</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#ffc4ce;margin-top:.45vh;letter-spacing:.1em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.95)"></div>
        </div>
      </div>`;
    document.body.appendChild(ui);
    ui.redhaze = ui.querySelector('.redhaze');
    ui.redglow = ui.querySelector('.redglow');
    ui.dims = [0, 1, 2, 3].map((i) => ui.querySelector(`.d${i}`));
    ui.vis = ui.querySelector('.vis');
    ui.riftbg = ui.querySelector('.riftbg');
    ui.riftline = ui.querySelector('.riftline');
    ui.hero = ui.querySelector('.hero');
    ui.shh = ui.querySelector('.shh');
    ui.gstar = ui.querySelector('.gstar');
    ui.gslash = ui.querySelector('.gslash');
    ui.tear = ui.querySelector('.tear');
    ui.spdl = ui.querySelector('.spdl');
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
    if (e < WT_K.dark) { // 결승전 아레나 로우·와이드 샷 (조명이 4연타로 꺼짐)
      const k = ease(lin(e, WT_K.arena, WT_K.dark));
      camera.up.set(0, 1, 0);
      tA.set(ch.x + sx * (0.2 - 0.12 * k), 0.72 - 0.08 * k, ch.z + f * (3.5 - 0.35 * k));
      tB.set(ch.x, 1.04, ch.z - f * 0.3);
      setCam(tA, tB, 52 - 5 * k, 1);
    } else if (e < WT_K.tear) { // 칠흑 속 (3D는 붉은 불티만 은은히)
      camera.up.set(0, 1, 0);
      tB.set(ch.x, 1.04, ch.z);
      tA.set(ch.x, 1.04, ch.z + f * 2.2);
      setCam(tA, tB, 46, 1);
    } else if (e < ret) { // 1.72 공이 어둠을 찢고 정면으로 튀어나옴!
      const k = easeOut(lin(e, WT_K.tear, ret));
      camera.up.set(sx * -0.045 * (1 - k), 1, 0).normalize();
      tB.set(ch.x, 1.04, ch.z);
      tA.set(ch.x, 1.04, ch.z + f * (2.6 + 0.3 * k));
      setCam(tA, tB, 48 + 8 * k, 1);
    } else { // 공정함 복귀 (D-0.3에 완전히 원래 시점)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.05;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.05;
    }
    c.shake *= 0.82;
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
      const onArena = e >= WT_K.arena && e < WT_K.dark;
      const inDark = e >= WT_K.dark && e < WT_K.tear;
      const onTear = e >= WT_K.tear && e < ret;
      const onStage = onArena || inDark || onTear;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        if (onArena) {
          stageShow.add(topOf(c.char.group));
          stageShow.add(topOf(ball));
          stageShow.add(root);
          const bg = getBg();
          if (bg) fitBg(bg, 1.02 + 0.07 * lin(e, WT_K.arena, WT_K.dark), 0, -0.05);
          const dimLevels = [1, 0.72, 0.48, 0.24, 0.05];
          const lv = dimLevels[WT_K.off.filter((t) => e >= t).length];
          stageLight.sky.set('#ffd4dc');
          stageLight.ground.set('#380610');
          stageLight.hi = 1.4 * lv;
          stageLight.sun.set('#ff6880');
          stageLight.si = 2.4 * lv;
          stageLight.sunPos.set(ch.x, 4.2, ch.z + f * 1.4);
          stageLight.sunAt.set(ch.x, 0.9, ch.z);
          c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
        } else { // 칠흑 속 (3D 불티 + 어둠 찢고 나오는 공)
          stageShow.add(root);
          stageLight.sky.set('#22040a');
          stageLight.ground.set('#000000');
          stageLight.hi = 0.2;
          stageLight.sun.set('#ff2a48');
          stageLight.si = 0.2;
          stageLight.sunPos.set(ch.x, 2.5, ch.z + f * 1.8);
          stageLight.sunAt.set(ch.x, 1.0, ch.z);
          c.stage = { bg: darkBg, show: stageShow, light: stageLight };
        }
      } else c.stage = null;

      // 4연타 도미노 소등 미세 흔들림
      while (c.offs < WT_K.off.length && e >= WT_K.off[c.offs]) {
        c.offs++;
        c.shake = 0.3 + c.offs * 0.09;
      }
      if (e >= WT_K.glint && !c.glinted) { c.glinted = true; c.shake = 0.55; }

      // 캐릭터는 아레나 소등 동안만 보이고(눈 가림 + 불투명 안경), 완전 암전 시 사라짐
      c.char.group.visible = c.charVis && onArena;
      facePropsOn(c, onArena);

      // 1.72~2.58: 진홍 오라를 두른 순백의 공이 어둠을 찢고 카메라 정면으로 돌진!
      tearGrp.visible = onTear;
      if (onTear) {
        const tk = lin(e, WT_K.tear, ret);
        const rush = easeIn(Math.min(1, tk * 1.12));
        tDir.subVectors(camera.position, tB.set(ch.x, 1.04, ch.z)).normalize();
        const dist = 0.08 + rush * 1.78;
        tearGrp.position.set(ch.x + tDir.x * dist, 1.04 + tDir.y * dist, ch.z + tDir.z * dist);
        tearBall.scale.setScalar(0.82 + rush * 4.5);
        tearHalo.scale.setScalar(0.45 + rush * 2.1);
        tearStar.scale.setScalar(0.32 + rush * 1.55);
        tearStar.material.rotation = (e - WT_K.tear) * 5.6;
        tearStreak.lookAt(ch.x, 1.04, ch.z);
        tearStreak.material.opacity = Number((0.9 * (1 - lin(tk, 0.72, 1))).toFixed(2));
        tearStreak.scale.set(0.65 + rush * 1.9, 0.65 + rush * 1.9, 0.55 + rush * 1.15);
        tearRings.forEach((m, i) => {
          const ph = Math.max(0, Math.min(1, (e - WT_K.tear - i * 0.085) / 0.42));
          m.lookAt(camera.position);
          m.scale.setScalar(0.6 + ph * 10);
          m.material.opacity = ph > 0 && ph < 1 ? (1 - ph) * 0.9 : 0;
        });
      }

      // 붉은 불티 상승
      embPts.visible = onStage;
      if (embPts.visible) {
        const speed = onTear ? 3.8 : inDark ? 1.4 : 0.8;
        for (let i = 0; i < EMBERS; i++) {
          const q = embers[i];
          q.y += q.vy * dt * speed;
          if (q.y > 2.6) q.y = 0.1;
          embPos[i * 3] = ch.x + q.x + Math.sin(e * 1.5 + q.ph) * 0.08;
          embPos[i * 3 + 1] = q.y;
          embPos[i * 3 + 2] = ch.z + q.z;
        }
        embGeo.attributes.position.needsUpdate = true;
        embPts.material.opacity = onArena ? 0.55 : inDark ? 0.78 : 0.96;
      }

      // 1.72 어둠 찢김 폭발!
      if (e >= WT_K.tear && !c.hit) {
        c.hit = true;
        c.shake = 1.45;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.12, grow: 10.5, life: 0.36, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#e4002b', size: 0.095, grow: 8.2, life: 0.5, speed: 0, up: 0, add: true, wait: 0.035 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#ff2448', '#ff8098'], size: 0.06, grow: 0.52, life: 0.46, speed: 3.9, up: 0.25, drag: 2.3, add: true, spin: 9 });
        }, [ch.x, 1.04, ch.z], 2, f);
      }

      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_K.arena, WT_K.arena + 0.15)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`;
      o.bars[1].style.transform = `scaleY(${bk})`;

      // 1) 아레나 붉은 조명 안개 + 4연타 도미노 소등 막
      const inArena = e >= WT_K.arena && e < WT_K.dark;
      o.redhaze.style.opacity = inArena ? '1' : '0';
      o.redglow.style.opacity = inArena ? (1 - lin(e, WT_K.off[1], WT_K.dark)).toFixed(2) : '0';
      o.dims.forEach((el, i) => {
        el.style.opacity = inArena && e >= WT_K.off[i] ? '1' : '0';
      });

      // 2) 0.85~1.72 칠흑을 찢고 나타나는 눈 없는 동글이 안경 + 어두운 역광 '쉿' 실루엣 + 진홍 섬광!
      const inVis = e >= WT_K.dark && e < WT_K.tear + 0.14;
      if (inVis) {
        const openK = easeOut(lin(e, WT_K.dark, WT_K.dark + 0.18));
        const fadeOut = e >= WT_K.tear ? 1 - lin(e, WT_K.tear, WT_K.tear + 0.14) : 1;
        o.vis.style.opacity = (openK * fadeOut).toFixed(2);
        o.riftbg.style.transform = `scaleY(${(0.08 + 0.92 * openK).toFixed(3)})`;
        o.riftline.style.transform = `scaleX(${easeOut(lin(e, WT_K.dark, WT_K.dark + 0.12)).toFixed(3)})`;
        o.riftline.style.opacity = (1 - 0.45 * lin(e, WT_K.dark + 0.2, WT_K.tear)).toFixed(2);
        const zoomIn = 0.92 + 0.1 * ease(lin(e, WT_K.dark, WT_K.tear));
        o.hero.style.transform = `translate(-50%,-50%) scale(${zoomIn.toFixed(3)})`;
        // '쉿' 손가락이 아래에서 스윽 올라오며 자리잡음
        const handUp = easeOut(lin(e, WT_K.dark + 0.04, WT_K.dark + 0.28));
        o.shh.style.transform = `translateY(${((1 - handUp) * 46).toFixed(1)}px)`;
        // 1.18 안경 번쩍 ('칭—!')
        const gk = spike(e, WT_K.glint, 0.025, 0.34, 1);
        o.gstar.style.opacity = gk.toFixed(2);
        o.gstar.style.transform = `scale(${(0.25 + 1.05 * gk).toFixed(3)}) rotate(${((e - WT_K.glint) * 28).toFixed(1)}deg)`;
        const sk = spike(e, WT_K.glint, 0.02, 0.2, 1);
        o.gslash.style.opacity = sk.toFixed(2);
        o.gslash.style.transform = `rotate(-8deg) scaleX(${(0.1 + 0.98 * easeOut(lin(e, WT_K.glint - 0.02, WT_K.glint + 0.05))).toFixed(3)})`;
      } else {
        o.vis.style.opacity = '0';
      }

      // 3) 1.72~2.58 공이 칠흑을 찢고 나오는 진홍·순백 균열 + 스피드선
      if (e >= WT_K.tear && e < ret) {
        const tk = lin(e, WT_K.tear, ret);
        const pop = easeOut(Math.min(1, tk / 0.12));
        o.tear.style.opacity = (1 - lin(tk, 0.4, 0.96)).toFixed(2);
        o.tear.style.transform = `scaleX(${(0.2 + pop * 1.12).toFixed(3)}) scaleY(${(0.35 + pop * 0.92).toFixed(3)})`;
        o.spdl.style.opacity = (0.88 * (1 - lin(tk, 0.56, 1))).toFixed(2);
      } else {
        o.tear.style.opacity = '0';
        o.spdl.style.opacity = '0';
      }

      // 4) 섬광 (band보다 아래!)
      o.flash.style.opacity = Math.max(
        spike(e, WT_K.dark, 0.015, 0.12, 0.32),
        spike(e, WT_K.glint, 0.015, 0.14, 0.42),
        spike(e, WT_K.tear, 0.012, 0.18, 0.56),
        spike(e, ret, 0.04, 0.2, 0.68),
      ).toFixed(2);

      // 5) 칠흑 × 진홍 사선 필살기 띠 (1.74~2.58, 0.84초 또렷이 표시!)
      const b0 = 1.74, b1 = ret;
      const inK = easeOut(lin(e, b0, b0 + 0.12)), outK = ease(lin(e, b1 - 0.1, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4.5deg) translateX(${(1 - inK) * -108 + outK * 112 + (e - b0) * 3}%)`;

      // 6) 임팩트 프레임 (0.00~0.14 히트스톱 흑백 대비 · 1.72 어둠 찢김 흑백/진홍 반전 2장)
      const cv = getCanvas?.();
      if (cv) {
        let filt = '';
        if (e < WT_K.arena) filt = 'grayscale(1) contrast(1.65)';
        else if (e >= WT_K.tear && e < WT_K.tear + 0.048) filt = 'grayscale(1) invert(1) contrast(2.8)';
        else if (e >= WT_K.tear + 0.048 && e < WT_K.tear + 0.095) filt = 'contrast(2.4) saturate(2.2) brightness(1.12)';
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
      }
    },
  };
}
