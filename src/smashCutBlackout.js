// 🤫 신화 스매시 '블랙아웃' 컷신 (smash-legend.md 6-3):
//   0.00~0.14 ❗ 예고·히트스톱(소리 급정지)
//   0.14~0.62 얼굴 정면 스냅 줌: 눈 완전 제거 + 불투명 은백 반사 동글이 안경 + '쉿' 손가락 → 0.34 '칭!' 번쩍
//   0.62~1.56 결승전 대형 실내 아레나(/smash-bg/blackout.webp) + 대사("불 좀 꺼줄래, 내 공 좀 보게.") + 5단계 도미노 소등('탁! 탁! 탁! 퍽! 쿵!')
//   1.56~1.92 칠흑의 정적: 빛나는 눈 없는 동글이 안경알 2개만 + 심장박동
//   1.92~2.58 공이 어둠을 가로로 '쩍!' 찢으며 카메라 정면으로 돌진 + '블랙아웃' 사선 띠(섬광보다 위 레이어, 선명하게 0.8초)
//   D-0.62 탁구대 조명 복귀 · D-0.3 카메라 원래 자리(공정함 유지)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_K = {
  zoom: 0.14, snap: 0.18, glint: 0.34,
  stage: 0.62,
  off: [0.76, 0.94, 1.12, 1.30, 1.48], // 5단계 경기장 도미노 소등
  dark: 1.56,
  beat: 1.72,
  tear: 1.92, // 공이 어둠을 찢고 튀어나옴
};
const DUST = 48;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 눈·눈썹·입을 완전히 지운 매끈한 얼굴 덮개 (장착한 얼굴 아이템도 안경 뒤로 안 보이게!)
function blankFaceTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f2f1ef';
    g.fillRect(0, 0, w, h);
    // 이마~눈가 위쪽으로 드리우는 차가운 그늘 (눈이 완전히 감춰지는 애니 연출)
    const sh = g.createLinearGradient(0, 32, 0, 152);
    sh.addColorStop(0, 'rgba(10,16,30,0.46)');
    sh.addColorStop(0.55, 'rgba(16,24,42,0.28)');
    sh.addColorStop(1, 'rgba(16,24,42,0)');
    g.fillStyle = sh;
    g.fillRect(0, 0, w, 160);
    // 코·입도 깨끗하게 생략 (안경 + '쉿' 손가락에 모든 시선 집중)
    void h;
  });
}

// 불투명 거울 반사 동글이 안경알 텍스처 (눈이 절대 안 비치도록!)
function opaqueLensTex() {
  return canvasTex(192, 192, (g, w, h) => {
    const m = w / 2, r = w * 0.48;
    g.clearRect(0, 0, w, h);
    g.save();
    g.beginPath();
    g.arc(m, m, r, 0, Math.PI * 2);
    g.clip();
    // 불투명 딥 슬레이트→아이스 화이트 반사 그라데이션 (속이 100% 안 보임)
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#eef7ff');
    bg.addColorStop(0.32, '#9ec4e4');
    bg.addColorStop(0.68, '#2b4466');
    bg.addColorStop(1, '#0e1828');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 날카로운 대각선 하얀 유리 광택 2줄
    g.translate(m, m);
    g.rotate(-0.62);
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.fillRect(-34, -h, 28, h * 2);
    g.fillStyle = 'rgba(215,240,255,0.72)';
    g.fillRect(10, -h, 11, h * 2);
    g.restore();
    // 렌즈 안쪽 얇은 은빛 림
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(m, m, r - 3, 0, Math.PI * 2);
    g.stroke();
  });
}

// 칠흑 속 떠 있는 눈 없는 반사 동글이 안경알 (2D 스프라이트용)
function voidGlassesTex() {
  return canvasTex(512, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cy = h * 0.52, r = 64, lx = w * 0.5 - 96, rx = w * 0.5 + 96;
    for (const x of [lx, rx]) {
      const halo = g.createRadialGradient(x, cy, r * 0.4, x, cy, r * 1.55);
      halo.addColorStop(0, 'rgba(215,242,255,0.48)');
      halo.addColorStop(0.55, 'rgba(110,185,255,0.2)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo;
      g.beginPath(); g.arc(x, cy, r * 1.55, 0, Math.PI * 2); g.fill();
    }
    for (const [x, side] of [[lx, -1], [rx, 1]]) {
      const lg = g.createLinearGradient(x - r, cy - r, x + r, cy + r);
      lg.addColorStop(0, '#f4fbff');
      lg.addColorStop(0.42, '#7da8d4');
      lg.addColorStop(1, '#101d30');
      g.fillStyle = lg;
      g.beginPath(); g.arc(x, cy, r, 0, Math.PI * 2); g.fill();
      g.save();
      g.beginPath(); g.arc(x, cy, r - 2, 0, Math.PI * 2); g.clip();
      g.translate(x, cy); g.rotate(-0.56);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.fillRect(-30, -r * 1.2, 24, r * 2.4);
      g.fillStyle = 'rgba(205,236,255,0.62)';
      g.fillRect(10, -r * 1.2, 10, r * 2.4);
      g.restore();
      g.strokeStyle = '#ffffff'; g.lineWidth = 6.5;
      g.beginPath(); g.arc(x, cy, r, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(x + side * r, cy - 6); g.lineTo(x + side * (r + 36), cy - 12); g.stroke();
    }
    g.strokeStyle = '#f4fbff'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(lx + r, cy - 4); g.quadraticCurveTo(w * 0.5, cy - 18, rx - r, cy - 4); g.stroke();
    g.fillStyle = '#ffffff';
    const sx = lx - 24, sy = cy - 26;
    g.beginPath();
    g.moveTo(sx, sy - 44); g.lineTo(sx + 7, sy - 7); g.lineTo(sx + 48, sy); g.lineTo(sx + 7, sy + 7);
    g.lineTo(sx, sy + 44); g.lineTo(sx - 7, sy + 7); g.lineTo(sx - 48, sy); g.lineTo(sx - 7, sy - 7);
    g.closePath(); g.fill();
  });
}

// 3D 동글이 은테 안경 (불투명 반사 유리 — 눈 완전 차단!)
function makeRoundGlasses() {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({ color: '#eef4fc', metalness: 0.88, roughness: 0.14, emissive: '#9cc8f0', emissiveIntensity: 0.3 });
  const rimGeo = new THREE.TorusGeometry(0.053, 0.0056, 12, 32);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(s * 0.068, 0.008, -0.172);
    g.add(rim);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.145), rimMat);
    arm.position.set(s * 0.122, 0.012, -0.1);
    g.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.036, 8), rimMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.014, -0.175);
  g.add(bridge);
  // 불투명 반사 렌즈 (transparent: false! 뒤쪽 눈이 절대 비치지 않음)
  const lensGeo = new THREE.CircleGeometry(0.051, 32);
  const lensTex = opaqueLensTex();
  const lensMats = [-1, 1].map(() => new THREE.MeshBasicMaterial({ map: lensTex, color: '#e6f3ff', side: THREE.DoubleSide }));
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? -1 : 1;
    const m = new THREE.Mesh(lensGeo, lensMats[i]);
    m.rotation.y = Math.PI;
    m.position.set(s * 0.068, 0.008, -0.171);
    g.add(m);
  }
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  glint.renderOrder = 22;
  glint.position.set(0.088, 0.028, -0.188);
  glint.scale.setScalar(0.001);
  g.add(glint);
  g.userData.noFocus = true;
  return { g, lensMats, glint, rimMat };
}

function makeShhHand() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#f6f5f1', emissive: '#9eb2cc', emissiveIntensity: 0.14 });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.031, 16, 12), mat);
  palm.scale.set(0.95, 1.05, 0.72);
  palm.position.set(0, -0.048, 0);
  g.add(palm);
  const index = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.064, 8, 12), mat);
  index.position.set(0, -0.004, -0.004);
  g.add(index);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 10, 8), mat);
    f.position.set(0.018 + (i === 1 ? 0.004 : 0), -0.036 - i * 0.012, -0.008);
    g.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.022, 6, 8), mat);
  thumb.position.set(-0.024, -0.042, -0.008);
  thumb.rotation.z = 0.55;
  g.add(thumb);
  g.userData.noFocus = true;
  return g;
}

export function createBlackoutCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tDir = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 눈 완전 제거 덮개(장착 얼굴도 가림) + 불투명 반사 동글이 안경 + '쉿' 손
  const FS = 2.65, FR = 0.163;
  const blankFace = new THREE.Mesh(
    new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS),
    new THREE.MeshLambertMaterial({ map: blankFaceTex() }),
  );
  blankFace.userData.noFocus = true;
  const rg = makeRoundGlasses();
  const shh = makeShhHand();

  // 칠흑 속 떠 있는 눈 없는 반사 안경알
  const voidGrp = new THREE.Group();
  voidGrp.visible = false;
  grp.add(voidGrp);
  const vGlass = new THREE.Sprite(new THREE.SpriteMaterial({
    map: voidGlassesTex(), color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, depthTest: false,
  }));
  vGlass.renderOrder = 16;
  voidGrp.add(vGlass);

  // 1.92~2.58: 어둠을 찢고 카메라 정면으로 튀어나오는 3D 빛나는 공 + 꼬리 고리 3겹!
  const tearGrp = new THREE.Group();
  tearGrp.visible = false;
  grp.add(tearGrp);

  const tearBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 28, 22),
    new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  );
  tearBall.renderOrder = 22;
  tearGrp.add(tearBall);

  const tearHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#8dd8ff', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearHalo.renderOrder = 21;
  tearGrp.add(tearHalo);

  const tearStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, opacity: 0.96, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  tearStar.renderOrder = 23;
  tearGrp.add(tearStar);

  // 공이 찢고 나온 자리에서 카메라 쪽으로 퍼지는 날카로운 은청색 꼬리 광선 원뿔
  const streakGeo = new THREE.ConeGeometry(0.28, 3.6, 18, 1, true);
  streakGeo.rotateX(Math.PI / 2); // 앞이 -Z/+Z 방향 (lookAt으로 맞춤)
  streakGeo.translate(0, 0, -1.8);
  const streakTex = canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0.92)');
    gr.addColorStop(0.35, 'rgba(130,210,255,0.48)');
    gr.addColorStop(1, 'rgba(40,100,180,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const tearStreak = new THREE.Mesh(
    streakGeo,
    new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  tearStreak.renderOrder = 20;
  tearGrp.add(tearStreak);

  // 공 둘레 동심원 소닉붐 파동 3겹
  const ringGeo = new THREE.RingGeometry(0.11, 0.132, 48);
  const tearRings = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: '#e6f7ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 21;
    tearGrp.add(m);
    return m;
  });

  // 부유 먼지 (점 하나 = 그리기 1회)
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPts = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ map: fxTex('dot'), color: '#e6f6ff', size: 0.026, transparent: true, opacity: 0.65, depthWrite: false }),
  );
  dustPts.frustumCulled = false;
  grp.add(dustPts);
  const motes = [];
  for (let i = 0; i < DUST; i++) motes.push({ x: rnd(-2.8, 2.8), y: rnd(0.2, 2.6), z: rnd(-2.2, 2.2), vy: rnd(0.05, 0.14), ph: rnd(0, Math.PI * 2) });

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
      sky.addColorStop(0, '#0a101b'); sky.addColorStop(0.55, '#182438'); sky.addColorStop(1, '#090e16');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      const beam = g.createRadialGradient(w / 2, h * 0.78, 12, w / 2, h * 0.78, w * 0.42);
      beam.addColorStop(0, 'rgba(218,238,255,0.48)'); beam.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = beam; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#09101c');
  const darkBg = new THREE.Color('#000003');

  // ── 화면 위 2D: z-index 45(대사 #smash-line z-index 60 아래, 경기 HUD 위) ──
  // DOM 순서 중요: 소등 막 → 어둠 균열/스피드선 → 영화 띠 → 섬광(flash) → 필살기 띠(band, 섬광 위라 절대 안 묻힘!)
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-blackout';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <!-- 5단계 경기장 천장 조명 도미노 소등 (blackout.webp 실제 조명 구역 순서대로 '탁! 탁! 탁! 퍽! 쿵!') -->
      <div class="d0" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,#010205 0%,rgba(1,2,5,.98) 17%,rgba(1,2,5,0) 27%,rgba(1,2,5,0) 73%,rgba(1,2,5,.98) 83%,#010205 100%)"></div>
      <div class="d1" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,#010205 0%,rgba(1,2,5,.98) 32%,rgba(1,2,5,0) 41%,rgba(1,2,5,0) 59%,rgba(1,2,5,.98) 68%,#010205 100%)"></div>
      <div class="d2" style="position:absolute;inset:0;opacity:0;background:linear-gradient(180deg,#010205 0%,rgba(1,2,5,.98) 34%,rgba(1,2,5,.7) 48%,rgba(1,2,5,0) 64%)"></div>
      <div class="d3" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 30% 34% at 50% 62%,rgba(0,0,0,0) 0%,rgba(1,2,5,.94) 68%,#010205 100%)"></div>
      <div class="d4" style="position:absolute;inset:0;opacity:0;background:#000003"></div>
      <!-- 안경 번쩍 대각선 섬광 ('칭!' 0.34) -->
      <div class="shine" style="position:absolute;left:-10%;right:-10%;top:36%;height:.8vh;margin-top:-.4vh;background:linear-gradient(90deg,transparent 12%,rgba(185,232,255,.85) 42%,#ffffff 50%,rgba(185,232,255,.85) 58%,transparent 88%);box-shadow:0 0 2.6vh #fff,0 0 5.4vh rgba(140,210,255,.95);opacity:0;transform:rotate(-8deg) scaleX(0)"></div>
      <!-- 1.92 공이 어둠을 가로로 '쩍!' 찢는 날카로운 균열 광선 + 방사형 스피드 라인 -->
      <svg class="tear" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:50% 48%;filter:drop-shadow(0 0 14px rgba(135,215,255,.92))">
        <defs>
          <linearGradient id="boTearG" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#48b8ff" stop-opacity="0"/>
            <stop offset="18%" stop-color="#90d8ff" stop-opacity=".85"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
            <stop offset="82%" stop-color="#90d8ff" stop-opacity=".85"/>
            <stop offset="100%" stop-color="#48b8ff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <polygon points="0,270 190,265 370,254 455,240 500,222 545,240 630,254 810,265 1000,270 810,276 630,286 545,300 500,318 455,300 370,286 190,276" fill="url(#boTearG)" opacity=".95"/>
        <path d="M0 270 L180 266 L340 258 L460 250 L500 242 L540 250 L660 258 L820 266 L1000 270 M500 242 L452 155 L425 110 M500 242 L562 148 L595 105 M500 298 L442 385 L418 430 M500 298 L565 390 L592 432" stroke="#ffffff" stroke-width="3.6" stroke-linejoin="round" fill="none"/>
      </svg>
      <svg class="spdl" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0">
        <g stroke="#e4f6ff" stroke-linecap="round" opacity=".68">
          <line x1="500" y1="270" x2="20" y2="20" stroke-width="3"/><line x1="500" y1="270" x2="220" y2="-10" stroke-width="2"/>
          <line x1="500" y1="270" x2="780" y2="-10" stroke-width="2"/><line x1="500" y1="270" x2="980" y2="20" stroke-width="3"/>
          <line x1="500" y1="270" x2="10" y2="170" stroke-width="2.5"/><line x1="500" y1="270" x2="990" y2="180" stroke-width="2.5"/>
          <line x1="500" y1="270" x2="10" y2="390" stroke-width="2.5"/><line x1="500" y1="270" x2="990" y2="380" stroke-width="2.5"/>
          <line x1="500" y1="270" x2="30" y2="540" stroke-width="3"/><line x1="500" y1="270" x2="970" y2="540" stroke-width="3"/>
          <line x1="500" y1="270" x2="280" y2="570" stroke-width="2"/><line x1="500" y1="270" x2="720" y2="570" stroke-width="2"/>
        </g>
      </svg>
      <!-- 영화 위아래 검은 띠 -->
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#010205;transform-origin:top;box-shadow:0 2px 18px rgba(0,0,0,.85)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#010205;transform-origin:bottom;box-shadow:0 -2px 18px rgba(0,0,0,.85)"></div>
      </div>
      <!-- 섬광 (띠보다 아래에 둬서 기술명이 절대 안 가려짐!) -->
      <div class="flash" style="position:absolute;inset:0;background:#eef8ff;opacity:0"></div>
      <!-- 옵시디언 & 플래티넘 사선 필살기 띠 (1.76~2.58, 0.8초간 또렷하게 표시!) -->
      <div class="band" style="position:absolute;left:-12%;right:-12%;top:66%;height:16.5vh;transform:rotate(-4deg);display:flex;align-items:center;justify-content:center;gap:2.4vh;background:linear-gradient(90deg,transparent 5%,rgba(2,4,10,.96) 16%,rgba(14,22,38,.98) 50%,rgba(2,4,10,.96) 84%,transparent 95%);border-top:.48vh solid #ffffff;border-bottom:.32vh solid #7ec8ff;box-shadow:0 12px 48px rgba(0,0,0,.92);opacity:0">
        <div style="width:7.2vh;height:7.2vh;border:.38vh solid #ffffff;border-radius:50%;background:radial-gradient(circle at 38% 35%,rgba(255,255,255,.94),rgba(130,198,255,.32) 45%,rgba(8,14,26,.95) 85%);display:flex;align-items:center;justify-content:center;box-shadow:0 0 24px rgba(180,228,255,.9);flex-shrink:0">
          <svg viewBox="0 0 64 32" style="width:5.4vh;height:2.7vh"><circle cx="17" cy="16" r="11" fill="none" stroke="#fff" stroke-width="3.2"/><circle cx="47" cy="16" r="11" fill="none" stroke="#fff" stroke-width="3.2"/><path d="M28 15 Q32 10 36 15" fill="none" stroke="#fff" stroke-width="3"/></svg>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.8vh,10.5vw);color:#ffffff;letter-spacing:.14em;line-height:1;text-shadow:0 .4vh 0 #050a14,0 0 2.4vh rgba(175,225,255,.98),0 0 4.5vh rgba(90,175,255,.72);white-space:nowrap">블랙아웃</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#d8efff;margin-top:.45vh;letter-spacing:.1em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.95)"></div>
        </div>
      </div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.dims = [0, 1, 2, 3, 4].map((i) => ui.querySelector(`.d${i}`));
    ui.shine = ui.querySelector('.shine');
    ui.tear = ui.querySelector('.tear');
    ui.spdl = ui.querySelector('.spdl');
    ui.flash = ui.querySelector('.flash');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    return ui;
  }

  function facePropsOn(c, onBlank, onGlasses, onShh) {
    const at = c?.char?.faceAt;
    if (onBlank && at && blankFace.parent !== at) at.add(blankFace);
    else if (!onBlank && blankFace.parent) blankFace.parent.remove(blankFace);
    if (onGlasses && at && rg.g.parent !== at) at.add(rg.g);
    else if (!onGlasses && rg.g.parent) rg.g.parent.remove(rg.g);
    if (onShh && at && shh.parent !== at) at.add(shh);
    else if (!onShh && shh.parent) shh.parent.remove(shh);
  }
  function resetCanvas(c) {
    const cv = getCanvas?.();
    if (cv && (c?.filtered || c?.shifted)) {
      cv.style.filter = '';
      cv.style.transform = '';
      c.filtered = false;
      c.shifted = false;
    }
  }
  function hide(c) {
    grp.visible = false;
    voidGrp.visible = false;
    tearGrp.visible = false;
    facePropsOn(c, false, false, false);
    camera.up.set(0, 1, 0);
    if (ui) ui.style.display = 'none';
    resetCanvas(c);
    if (c?.char) c.char.group.visible = c.charVis ?? true;
  }

  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < WT_K.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_K.stage) { // 정면 얼굴 스냅 줌: 눈 없는 은테 안경 + '쉿' 손가락
      camera.up.set(sx * -0.04, 1, 0).normalize();
      head(c, tB);
      tB.y -= 0.032;
      tA.copy(tB);
      tA.z += f * 0.94;
      tA.y += 0.006;
      const fov = e < WT_K.snap ? 38 : 38 - 17 * easeOut(lin(e, WT_K.snap, WT_K.snap + 0.06)) - 1.2 * lin(e, WT_K.snap + 0.06, WT_K.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_K.dark) { // 경기장 와이드 샷: 천장 조명이 차례로 꺼지는 걸 똑똑히 봄!
      const k = ease(lin(e, WT_K.stage, WT_K.dark));
      camera.up.set(0, 1, 0);
      tA.set(ch.x + sx * (0.22 - 0.14 * k), 0.72 - 0.08 * k, ch.z + f * (3.55 - 0.3 * k));
      tB.set(ch.x, 1.06, ch.z - f * 0.35);
      setCam(tA, tB, 52 - 4 * k, 1);
    } else if (e < WT_K.tear) { // 칠흑의 정적: 떠 있는 눈 없는 반사 안경알로 고요하게 접근
      const k = ease(lin(e, WT_K.dark, WT_K.tear));
      const beat = spike(e, WT_K.beat, 0.03, 0.15, 1);
      camera.up.set(0, 1, 0);
      tB.set(ch.x, 1.18, ch.z);
      tA.set(ch.x, 1.18, ch.z + f * (1.85 - 0.38 * k));
      setCam(tA, tB, 42 - 7 * k - 2.5 * beat, 1);
    } else if (e < ret) { // 공이 정면으로 어둠을 찢고 튀어나옴!
      const k = easeOut(lin(e, WT_K.tear, ret));
      camera.up.set(sx * -0.04 * (1 - k), 1, 0).normalize();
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
      c.shake = 0; c.hit = false; c.filtered = false; c.shifted = false; c.offs = 0;
      for (const q of motes) { q.x = rnd(-2.8, 2.8); q.y = rnd(0.2, 2.6); q.z = rnd(-2.2, 2.2); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onArena = e >= WT_K.zoom && e < WT_K.dark;
      const inDark = e >= WT_K.dark && e < WT_K.tear;
      const onTear = e >= WT_K.tear && e < ret;
      const onStage = onArena || inDark || onTear;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        if (onArena) { // 경기장 & 눈 가린 캐릭터 (소등 단계에 따라 조명 확 줄어듦!)
          stageShow.add(topOf(c.char.group));
          stageShow.add(topOf(ball));
          stageShow.add(root);
          const bg = getBg();
          if (bg) fitBg(bg, 1.02 + 0.08 * lin(e, WT_K.zoom, WT_K.dark), 0.015 * Math.sin(e * 0.5), -0.05);
          const dimLevels = [1, 0.78, 0.58, 0.4, 0.24, 0.08];
          const lv = dimLevels[WT_K.off.filter((t) => e >= t).length];
          stageLight.sky.set('#dcecff');
          stageLight.ground.set('#223044');
          stageLight.hi = 1.5 * lv;
          stageLight.sun.set('#f4f9ff');
          stageLight.si = 2.4 * lv;
          stageLight.sunPos.set(ch.x, 4.2, ch.z + f * 1.4);
          stageLight.sunAt.set(ch.x, 0.9, ch.z);
          c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
        } else { // 칠흑 속 (안경알만 / 어둠을 찢고 나오는 공만 선명하게!)
          stageShow.add(root);
          stageLight.sky.set('#08101c');
          stageLight.ground.set('#000000');
          stageLight.hi = 0.2;
          stageLight.sun.set('#8dd8ff');
          stageLight.si = 0.1;
          stageLight.sunPos.set(ch.x, 2.5, ch.z + f * 1.8);
          stageLight.sunAt.set(ch.x, 1.0, ch.z);
          c.stage = { bg: darkBg, show: stageShow, light: stageLight };
        }
      } else c.stage = null;

      // 5단계 도미노 소등('탁! 탁! 탁! 퍽! 쿵!') 미세 충격
      while (c.offs < WT_K.off.length && e >= WT_K.off[c.offs]) {
        c.offs++;
        c.shake = 0.28 + c.offs * 0.08;
      }

      // 3D 얼굴 위 소품 (눈 완전 제거 덮개 + 불투명 반사 동글이 안경 + '쉿' 손가락)
      c.char.group.visible = c.charVis && onArena;
      facePropsOn(c, onArena, onArena, e >= WT_K.zoom && e < WT_K.stage);
      if (e >= WT_K.zoom && e < WT_K.stage) {
        const up = easeOut(lin(e, WT_K.zoom, WT_K.zoom + 0.14));
        shh.position.set(0.025 * (1 - up), -0.068 - 0.09 * (1 - up), -0.208);
      }
      if (onArena) {
        const gPulse = spike(e, WT_K.glint, 0.028, 0.18, 1);
        rg.rimMat.emissiveIntensity = 0.3 + 1.8 * gPulse;
        const gs = 0.001 + 0.15 * gPulse;
        rg.glint.scale.setScalar(gs);
        rg.glint.material.rotation = e * 2.2;
      }

      // 칠흑 속 눈 없는 동글이 안경알 (1.56~1.92, 공이 찢고 나올 때까지 배경에 서늘하게 잔류)
      voidGrp.visible = inDark || onTear;
      if (voidGrp.visible) {
        const dk = easeOut(lin(e, WT_K.dark, WT_K.dark + 0.14));
        const beat = spike(e, WT_K.beat, 0.03, 0.18, 1);
        const fadeOut = onTear ? 1 - lin(e, WT_K.tear + 0.08, WT_K.tear + 0.34) : 1;
        vGlass.position.set(ch.x, onTear ? 1.32 : 1.2, ch.z - f * 0.18);
        const sc = 0.72 * (0.94 + 0.06 * dk + 0.06 * beat);
        vGlass.scale.set(sc, sc * 0.43, 1);
        vGlass.material.opacity = Math.max(0, Math.min(1, dk * fadeOut));
      }

      // 1.92~2.58: 공이 어둠을 찢고 카메라 정면으로 튀어나옴!!
      tearGrp.visible = onTear;
      if (onTear) {
        const tk = lin(e, WT_K.tear, ret);
        const rush = easeIn(Math.min(1, tk * 1.12));
        // 카메라 방향을 따라 어둠 깊은 곳 → 카메라 코앞으로 급가속 돌진!
        tDir.subVectors(camera.position, tB.set(ch.x, 1.04, ch.z)).normalize();
        const dist = 0.1 + rush * 1.72;
        tearGrp.position.set(ch.x + tDir.x * dist, 1.04 + tDir.y * dist, ch.z + tDir.z * dist);
        const bSc = 0.8 + rush * 4.4;
        tearBall.scale.setScalar(bSc);
        tearHalo.scale.setScalar(0.32 + rush * 1.65);
        tearStar.scale.setScalar(0.28 + rush * 1.45);
        tearStar.material.rotation = (e - WT_K.tear) * 5.2;
        // 뒤쪽 꼬리 원뿔이 어둠 속 출발점을 향하게
        tearStreak.lookAt(ch.x, 1.04, ch.z);
        tearStreak.material.opacity = (0.85 * (1 - lin(tk, 0.72, 1))).toFixed(2);
        tearStreak.scale.set(0.6 + rush * 1.8, 0.6 + rush * 1.8, 0.5 + rush * 1.1);
        // 동심원 소닉붐 파동 3겹
        tearRings.forEach((m, i) => {
          const ph = Math.max(0, Math.min(1, (e - WT_K.tear - i * 0.09) / 0.44));
          m.lookAt(camera.position);
          m.scale.setScalar(0.6 + ph * 9.5);
          m.material.opacity = ph > 0 && ph < 1 ? (1 - ph) * 0.85 : 0;
        });
      }

      // 부유 먼지
      dustPts.visible = onStage;
      if (dustPts.visible) {
        for (let i = 0; i < DUST; i++) {
          const q = motes[i];
          q.y += q.vy * dt * (onTear ? 3.6 : 0.75);
          if (q.y > 2.6) q.y = 0.2;
          dustPos[i * 3] = ch.x + q.x + Math.sin(e * 0.8 + q.ph) * 0.06;
          dustPos[i * 3 + 1] = q.y;
          dustPos[i * 3 + 2] = ch.z + q.z;
        }
        dustGeo.attributes.position.needsUpdate = true;
        dustPts.material.opacity = onArena ? 0.65 : inDark ? 0.25 : 0.88;
      }

      // 1.92 어둠 찢김 폭발!
      if (e >= WT_K.tear && !c.hit) {
        c.hit = true;
        c.shake = 1.4;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.12, grow: 10.5, life: 0.38, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#8dd8ff', size: 0.09, grow: 7.5, life: 0.52, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#cceaff'], size: 0.058, grow: 0.52, life: 0.46, speed: 3.8, up: 0.25, drag: 2.4, add: true, spin: 9 });
        }, [ch.x, 1.04, ch.z], 2, f);
      }

      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_K.zoom, WT_K.zoom + 0.16)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`;
      o.bars[1].style.transform = `scaleY(${bk})`;

      // 5단계 도미노 소등 막 (탁! 탁! 탁! 퍽! 쿵!)
      o.dims.forEach((el, i) => {
        el.style.opacity = e >= WT_K.off[i] && e < WT_K.dark ? '1' : '0';
      });

      // 안경 번쩍 대각선 섬광 ('칭!' 0.34)
      const sk = spike(e, WT_K.glint, 0.025, 0.16, 1);
      o.shine.style.opacity = sk.toFixed(2);
      o.shine.style.transform = `rotate(-8deg) scaleX(${(0.1 + 0.95 * easeOut(lin(e, WT_K.glint - 0.025, WT_K.glint + 0.04))).toFixed(2)})`;

      // 1.92 공이 어둠을 가로로 '쩍!' 찢는 균열 광선 + 방사형 스피드 라인
      if (e >= WT_K.tear && e < ret) {
        const tk = lin(e, WT_K.tear, ret);
        const pop = easeOut(Math.min(1, tk / 0.12));
        o.tear.style.opacity = (1 - lin(tk, 0.35, 0.96)).toFixed(2);
        o.tear.style.transform = `scaleX(${(0.18 + pop * 1.15).toFixed(3)}) scaleY(${(0.4 + pop * 0.95).toFixed(3)})`;
        o.spdl.style.opacity = (0.85 * (1 - lin(tk, 0.55, 1))).toFixed(2);
      } else {
        o.tear.style.opacity = '0';
        o.spdl.style.opacity = '0';
      }

      // 번쩍 (섬광은 band보다 아래 레이어라 기술명을 절대 안 가림!)
      o.flash.style.opacity = Math.max(
        spike(e, WT_K.zoom, 0.01, 0.1, 0.42),
        spike(e, WT_K.glint, 0.015, 0.12, 0.36),
        spike(e, WT_K.tear, 0.012, 0.18, 0.52),
        spike(e, ret, 0.04, 0.2, 0.72),
      ).toFixed(2);

      // 옵시디언 & 플래티넘 사선 필살기 띠: 1.76~2.58 (0.82초 동안 또렷하게!)
      const b0 = 1.76, b1 = ret;
      const inK = easeOut(lin(e, b0, b0 + 0.12)), outK = ease(lin(e, b1 - 0.1, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4deg) translateX(${(1 - inK) * -108 + outK * 112 + (e - b0) * 3.2}%)`;

      // 임팩트 프레임 (1.92 어둠 찢김 순간 모노크롬 반전 2장)
      const cv = getCanvas?.();
      if (cv) {
        let filt = '';
        if (e >= WT_K.tear && e < WT_K.tear + 0.048) filt = 'grayscale(1) invert(1) contrast(2.8)';
        else if (e >= WT_K.tear + 0.048 && e < WT_K.tear + 0.095) filt = 'grayscale(1) contrast(2.3) brightness(1.16)';
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
      }
    },
  };
}
