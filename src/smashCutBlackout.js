// 🤫 신화 스매시 '블랙아웃' 컷신 (smash-legend.md 6-3): 결승전 대형 실내 아레나 · 쉿 + 동글이 은테 안경 번쩍 → "불 좀 꺼줄래, 내 공 좀 보게." → 도미노 소등 → 칠흑 속 빛나는 안경알 & 공 → 수직 스포트라이트 폭발!
// 보기만 다름: 멈춤 3.2초(match.js SMASH_CUT) · 암전은 0.00~D-0.62 컷신 안에서만 · D-0.62 탁구대 조명 복귀 · D-0.3 카메라 원래 자리(공정함 유지).
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/blackout.webp) 우선 · 조명 수·안개 그대로 · 소등/섬광/띠는 CSS
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_K = { zoom: 0.15, snap: 0.22, glint: 0.42, stage: 0.76, say: 0.62, off: [1.24, 1.34, 1.44], dark: 1.44, beat: 1.74, hit: 2.12 };
const DUST = 46;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 얼굴 위 차분하고 서늘한 눈매·표정 텍스처 (기본 민머리여도 컷신 클로즈업이 살아나게)
function calmFaceTex() {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#f3f2f0';
    g.fillRect(0, 0, 512, 512);
    // 위쪽 얕은 그늘
    const sh = g.createLinearGradient(0, 115, 0, 228);
    sh.addColorStop(0, 'rgba(14,20,34,0.34)');
    sh.addColorStop(1, 'rgba(14,20,34,0)');
    g.fillStyle = sh;
    g.fillRect(0, 115, 512, 113);
    g.translate(0, 56);
    for (const [x, d] of [[156, 1], [356, -1]]) {
      // 차분한 일자 눈썹 (안경 윗테 바로 위)
      g.strokeStyle = '#181b24';
      g.lineWidth = 11;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - 46 * d, 134);
      g.quadraticCurveTo(x, 126, x + 42 * d, 138);
      g.stroke();
      // 반쯤 감긴 듯 날카롭고 냉정한 눈 (렌즈 중앙)
      g.fillStyle = '#141720';
      g.beginPath();
      g.moveTo(x - 44 * d, 198);
      g.quadraticCurveTo(x, 186, x + 40 * d, 202);
      g.quadraticCurveTo(x, 222, x - 44 * d, 198);
      g.fill();
      // 은백색 동공 광점
      g.fillStyle = '#d8f1ff';
      g.beginPath();
      g.arc(x + 2 * d, 202, 8.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x + 4 * d, 200, 3.8, 0, Math.PI * 2);
      g.fill();
    }
    // 담담한 작은 입
    g.strokeStyle = '#242834';
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(240, 294);
    g.lineTo(272, 294);
    g.stroke();
  });
}

// 안경알 대각선 반사광 텍스처
function lensSheenTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
    g.clip();
    g.translate(w / 2, h / 2);
    g.rotate(-0.62);
    const gr = g.createLinearGradient(-46, 0, 46, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.32, 'rgba(235,248,255,0.68)');
    gr.addColorStop(0.48, 'rgba(255,255,255,0.98)');
    gr.addColorStop(0.62, 'rgba(180,228,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(-16, -h, 28, h * 2);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillRect(20, -h, 8, h * 2);
  });
}

// 바닥 스포트라이트 원형 광원 텍스처
function spotFloorTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 8, m, m, m);
    gr.addColorStop(0, 'rgba(248,252,255,0.95)');
    gr.addColorStop(0.38, 'rgba(196,230,255,0.52)');
    gr.addColorStop(0.68, 'rgba(110,175,235,0.16)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(230,246,255,0.55)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(m, m, m * 0.72, 0, Math.PI * 2);
    g.stroke();
  });
}

// 칠흑 속 빛나는 동글이 안경알 (2D 스프라이트용 고해상도 캔버스 텍스처)
function voidGlassesTex() {
  return canvasTex(512, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cy = h * 0.52, r = 64, lx = w * 0.5 - 94, rx = w * 0.5 + 94;
    // 은은한 푸른·은백 외곽 후광 (가장자리 부드럽게)
    g.save();
    for (const x of [lx, rx]) {
      const halo = g.createRadialGradient(x, cy, r * 0.4, x, cy, r * 1.55);
      halo.addColorStop(0, 'rgba(220,242,255,0.52)');
      halo.addColorStop(0.55, 'rgba(120,192,255,0.22)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(x, cy, r * 1.55, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // 렌즈 발광면 (아래쪽은 서늘하게 어둡게 + 대각선 하얀 반사줄)
    for (const [x, side] of [[lx, -1], [rx, 1]]) {
      const lg = g.createLinearGradient(x - r, cy - r, x + r, cy + r);
      lg.addColorStop(0, 'rgba(236,248,255,0.92)');
      lg.addColorStop(0.45, 'rgba(110,164,218,0.68)');
      lg.addColorStop(1, 'rgba(16,28,48,0.88)');
      g.fillStyle = lg;
      g.beginPath();
      g.arc(x, cy, r, 0, Math.PI * 2);
      g.fill();
      // 대각선 날카로운 반사줄
      g.save();
      g.beginPath();
      g.arc(x, cy, r - 2, 0, Math.PI * 2);
      g.clip();
      g.translate(x, cy);
      g.rotate(-0.56);
      g.fillStyle = 'rgba(255,255,255,0.92)';
      g.fillRect(-28, -r * 1.2, 22, r * 2.4);
      g.fillStyle = 'rgba(205,236,255,0.58)';
      g.fillRect(10, -r * 1.2, 9, r * 2.4);
      g.restore();
      // 은테 링
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6.5;
      g.beginPath();
      g.arc(x, cy, r, 0, Math.PI * 2);
      g.stroke();
      // 안경다리 시작점
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x + side * r, cy - 6);
      g.lineTo(x + side * (r + 34), cy - 12);
      g.stroke();
    }
    // 코 브릿지
    g.strokeStyle = '#f2fbff';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(lx + r, cy - 4);
    g.quadraticCurveTo(w * 0.5, cy - 18, rx - r, cy - 4);
    g.stroke();
    // 왼쪽 렌즈 4각 십자 섬광
    g.fillStyle = '#ffffff';
    const sx = lx - 24, sy = cy - 26;
    g.beginPath();
    g.moveTo(sx, sy - 42);
    g.lineTo(sx + 7, sy - 7);
    g.lineTo(sx + 46, sy);
    g.lineTo(sx + 7, sy + 7);
    g.lineTo(sx, sy + 42);
    g.lineTo(sx - 7, sy + 7);
    g.lineTo(sx - 46, sy);
    g.lineTo(sx - 7, sy - 7);
    g.closePath();
    g.fill();
  });
}

// 3D 동글이 은테 안경 + '쉿' 손가락 소품 (얼굴 faceAt 로컬 -Z가 정면)
function makeRoundGlasses() {
  const g = new THREE.Group();
  const rimMat = new THREE.MeshStandardMaterial({ color: '#e6edf6', metalness: 0.85, roughness: 0.16, emissive: '#9cc4e8', emissiveIntensity: 0.25 });
  const rimGeo = new THREE.TorusGeometry(0.052, 0.0052, 12, 32);
  for (const s of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(s * 0.068, 0.008, -0.17);
    g.add(rim);
    // 안경다리 (+Z 쪽으로)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.145), rimMat);
    arm.position.set(s * 0.121, 0.012, -0.1);
    g.add(arm);
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.036, 8), rimMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.014, -0.173);
  g.add(bridge);
  // 얇고 반투명한 유리 렌즈 (정면 -Z 향하게 rotation.y = PI)
  const lensGeo = new THREE.CircleGeometry(0.049, 28);
  const sheenTex = lensSheenTex();
  const lensMats = [-1, 1].map(() => new THREE.MeshBasicMaterial({
    map: sheenTex, color: '#dceeff', transparent: true, opacity: 0.55,
    depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  const lenses = [-1, 1].map((s, i) => {
    const m = new THREE.Mesh(lensGeo, lensMats[i]);
    m.rotation.y = Math.PI;
    m.position.set(s * 0.068, 0.008, -0.168);
    g.add(m);
    return m;
  });
  // 왼쪽 렌즈 위에 강하게 번쩍이는 십자 별빛
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  glint.renderOrder = 22;
  glint.position.set(0.088, 0.026, -0.184);
  glint.scale.setScalar(0.001);
  g.add(glint);
  g.userData.noFocus = true;
  return { g, lensMats, lenses, glint, rimMat };
}

function makeShhHand() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: '#f6f5f1', emissive: '#a8b8d0', emissiveIntensity: 0.14 });
  // 손바닥 (둥글납작)
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.031, 16, 12), mat);
  palm.scale.set(0.95, 1.05, 0.72);
  palm.position.set(0, -0.048, 0);
  g.add(palm);
  // 세운 검지 ('쉿!' 핵심 실루엣)
  const index = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.064, 8, 12), mat);
  index.position.set(0, -0.004, -0.004);
  g.add(index);
  // 접힌 나머지 손가락 마디들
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
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 아레나 바닥 원형 스포트라이트
  const spotFloor = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 40),
    new THREE.MeshBasicMaterial({ map: spotFloorTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  spotFloor.rotation.x = -Math.PI / 2;
  spotFloor.position.y = 0.006;
  grp.add(spotFloor);

  // 2.12 암전을 찢고 수직으로 꽂히는 단 하나의 스포트라이트 기둥
  const coneGeo = new THREE.CylinderGeometry(0.24, 0.88, 5.2, 28, 1, true);
  coneGeo.translate(0, 2.6, 0);
  const coneTex = canvasTex(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0.72)');
    gr.addColorStop(0.55, 'rgba(195,232,255,0.28)');
    gr.addColorStop(1, 'rgba(180,224,255,0.04)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const spotConeMat = new THREE.MeshBasicMaterial({
    map: coneTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const spotCone = new THREE.Mesh(coneGeo, spotConeMat);
  grp.add(spotCone);

  // 얼굴 위 임시 소품 (calmFace + 동글이 은테 안경 + '쉿' 손)
  const FS = 2.6, FR = 0.1622;
  const eyes = new THREE.Mesh(
    new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS),
    new THREE.MeshLambertMaterial({ map: calmFaceTex() }),
  );
  eyes.userData.noFocus = true;
  const rg = makeRoundGlasses();
  const shh = makeShhHand();

  // 칠흑 속 떠 있는 빛나는 두 안경알 & 은백/시안 공 aura + 조용한 동심원 파동 3겹
  const voidGrp = new THREE.Group();
  voidGrp.visible = false;
  grp.add(voidGrp);

  const vGlass = new THREE.Sprite(new THREE.SpriteMaterial({
    map: voidGlassesTex(), color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  vGlass.renderOrder = 16;
  voidGrp.add(vGlass);

  const vBallHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#8dd8ff', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  vBallHalo.renderOrder = 17;
  voidGrp.add(vBallHalo);

  const vBallCore = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('dot'), color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, depthTest: false,
  }));
  vBallCore.renderOrder = 18;
  voidGrp.add(vBallCore);

  const vFlare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#e6f8ff', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  vFlare.renderOrder = 19;
  voidGrp.add(vFlare);

  const rippleGeo = new THREE.RingGeometry(0.11, 0.124, 48);
  const ripples = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(
      rippleGeo,
      new THREE.MeshBasicMaterial({ color: '#d8f1ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 15;
    voidGrp.add(m);
    return m;
  });

  // 칠흑/스포트라이트 속 부유 먼지 (점 하나 = 그리기 1회)
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPts = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ map: fxTex('dot'), color: '#e4f5ff', size: 0.026, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  dustPts.frustumCulled = false;
  grp.add(dustPts);
  const motes = [];
  for (let i = 0; i < DUST; i++) motes.push({ x: rnd(-2.6, 2.6), y: rnd(0.25, 2.5), z: rnd(-2.2, 2.2), vy: rnd(0.05, 0.16), ph: rnd(0, Math.PI * 2) });

  // ── 배경: 결승전 대형 실내 아레나 (/smash-bg/blackout.webp) ──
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
      sky.addColorStop(0, '#0a101b');
      sky.addColorStop(0.55, '#182438');
      sky.addColorStop(1, '#090e16');
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      const beam = g.createRadialGradient(w / 2, h * 0.78, 12, w / 2, h * 0.78, w * 0.42);
      beam.addColorStop(0, 'rgba(218,238,255,0.48)');
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = beam;
      g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#09101c');
  const darkBg = new THREE.Color('#020307');

  // ── 화면 위 2D: 영화 띠 · 도미노 소등 막 3단 · 안경 번쩍 섬광 · 옵시디언/플래티넘 사선 띠 · 번쩍 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-blackout';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <!-- 아레나 천장 조명 도미노 소등(탁! 탁! 탁!) -->
      <div class="dim1" style="position:absolute;inset:0;opacity:0;background:linear-gradient(90deg,rgba(2,3,7,.92) 0%,rgba(2,3,7,.84) 24%,rgba(2,3,7,0) 40%,rgba(2,3,7,0) 60%,rgba(2,3,7,.84) 76%,rgba(2,3,7,.92) 100%)"></div>
      <div class="dim2" style="position:absolute;inset:0;opacity:0;background:linear-gradient(180deg,rgba(2,3,7,.95) 0%,rgba(2,3,7,.88) 46%,rgba(2,3,7,.46) 100%)"></div>
      <!-- 안경 번쩍 대각선 섬광 -->
      <div class="shine" style="position:absolute;left:-10%;right:-10%;top:36%;height:.75vh;margin-top:-.38vh;background:linear-gradient(90deg,transparent 15%,rgba(190,232,255,.8) 42%,#ffffff 50%,rgba(190,232,255,.8) 58%,transparent 85%);box-shadow:0 0 2.4vh #fff,0 0 5vh rgba(140,210,255,.9);opacity:0;transform:rotate(-8deg) scaleX(0)"></div>
      <!-- 영화 위아래 검은 띠 -->
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#020307;transform-origin:top;box-shadow:0 2px 18px rgba(0,0,0,.8)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#020307;transform-origin:bottom;box-shadow:0 -2px 18px rgba(0,0,0,.8)"></div>
      </div>
      <!-- 미니멀 옵시디언 & 플래티넘 실버 사선 필살기 띠 -->
      <div class="band" style="position:absolute;left:-12%;right:-12%;top:64%;height:16.5vh;transform:rotate(-4.5deg);display:flex;align-items:center;justify-content:center;gap:2.4vh;background:linear-gradient(90deg,transparent 5%,rgba(4,6,12,.94) 18%,rgba(16,24,40,.96) 50%,rgba(4,6,12,.94) 82%,transparent 95%);border-top:.45vh solid #f4f9ff;border-bottom:.28vh solid #7ec8ff;box-shadow:0 10px 44px rgba(0,0,0,.85);opacity:0">
        <div style="width:7.2vh;height:7.2vh;border:.38vh solid #f4f9ff;border-radius:50%;background:radial-gradient(circle at 38% 35%,rgba(255,255,255,.92),rgba(130,198,255,.32) 45%,rgba(8,14,26,.95) 85%);display:flex;align-items:center;justify-content:center;box-shadow:0 0 24px rgba(180,228,255,.85);flex-shrink:0">
          <svg viewBox="0 0 64 32" style="width:5.4vh;height:2.7vh"><circle cx="17" cy="16" r="11" fill="none" stroke="#fff" stroke-width="3.2"/><circle cx="47" cy="16" r="11" fill="none" stroke="#fff" stroke-width="3.2"/><path d="M28 15 Q32 10 36 15" fill="none" stroke="#fff" stroke-width="3"/></svg>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.4vh,10vw);color:#ffffff;letter-spacing:.14em;line-height:1;text-shadow:0 .4vh 0 #0a1220,0 0 2.6vh rgba(175,225,255,.92);white-space:nowrap">블랙아웃</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.4vh,3.6vw);color:#cbe8ff;margin-top:.45vh;letter-spacing:.1em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.9)"></div>
        </div>
      </div>
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 20vh rgba(2,4,10,.88);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#eef8ff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.dim1 = ui.querySelector('.dim1');
    ui.dim2 = ui.querySelector('.dim2');
    ui.shine = ui.querySelector('.shine');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.vig = ui.querySelector('.vig');
    ui.flash = ui.querySelector('.flash');
    return ui;
  }

  function facePropsOn(c, onEyes, onGlasses, onShh) {
    const at = c?.char?.faceAt;
    if (onEyes && at && eyes.parent !== at) at.add(eyes);
    else if (!onEyes && eyes.parent) eyes.parent.remove(eyes);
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
    if (e < WT_K.stage) { // 정면 얼굴 스냅 줌: 동글이 은테 안경 + '쉿' 손가락
      camera.up.set(sx * -0.04, 1, 0).normalize();
      head(c, tB);
      tB.y -= 0.032;
      tA.copy(tB);
      tA.z += f * 0.94;
      tA.y += 0.006;
      const fov = e < WT_K.snap ? 38 : 38 - 17 * easeOut(lin(e, WT_K.snap, WT_K.snap + 0.07)) - 1.2 * lin(e, WT_K.snap + 0.07, WT_K.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_K.dark) { // 결승전 대형 실내 아레나 와이드 로우앵글 ("불 좀 꺼줄래, 내 공 좀 보게." + 도미노 소등)
      const k = ease(lin(e, WT_K.stage, WT_K.dark));
      camera.up.set(0, 1, 0);
      tA.set(ch.x + sx * (0.28 - 0.14 * k), 0.72 - 0.06 * k, ch.z + f * (3.1 - 0.35 * k));
      tB.set(ch.x, 1.08, ch.z - f * 0.3);
      setCam(tA, tB, 48 - 4 * k, 1);
    } else if (e < WT_K.hit) { // 칠흑 속: 떠 있는 빛나는 안경알 & 공 쪽으로 고요하게 밀고 들어감
      const k = ease(lin(e, WT_K.dark, WT_K.hit));
      const beat = spike(e, WT_K.beat, 0.03, 0.16, 1);
      camera.up.set(0, 1, 0);
      tB.set(p[0] * 0.55 + ch.x * 0.45, Math.max(0.82, p[1] * 0.5 + 1.02 * 0.5), p[2] * 0.55 + ch.z * 0.45);
      tA.set(tB.x + sx * (0.14 * (1 - k)), tB.y + 0.02, tB.z + f * (2.05 - 0.48 * k));
      setCam(tA, tB, 40 - 7 * k - 2 * beat, 1);
    } else if (e < ret) { // '탁!' 수직 스포트라이트 폭발! 살짝 낮은 구도로 시원하게 터짐
      const k = easeOut(lin(e, WT_K.hit, ret));
      camera.up.set(sx * -0.05 * (1 - k), 1, 0).normalize();
      tB.set(p[0] * 0.5 + ch.x * 0.5, 0.92, p[2] * 0.5 + ch.z * 0.5);
      tA.set(tB.x + sx * (0.72 - 0.18 * k), 0.62 + 0.12 * k, tB.z + f * (2.3 - 0.25 * k));
      setCam(tA, tB, 44 - 4 * k, 1);
    } else { // 공정함 복귀 (D-0.3에 완전히 원래 시점)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.045;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.045;
    }
    c.shake *= 0.82;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); },
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.shake = 0; c.hit = false; c.filtered = false; c.shifted = false; c.offs = 0;
      for (const q of motes) { q.x = rnd(-2.6, 2.6); q.y = rnd(0.25, 2.5); q.z = rnd(-2.2, 2.2); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onArena = e >= WT_K.zoom && e < WT_K.dark;
      const inDark = e >= WT_K.dark && e < WT_K.hit;
      const onSpot = e >= WT_K.hit && e < ret;
      const onStage = onArena || inDark || onSpot;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        if (!inDark) { // 암전 동안엔 빛나는 안경알+공(voidGrp)만 선명하게 (실제 공과 겹치지 않게)
          stageShow.add(topOf(c.char.group));
          stageShow.add(topOf(ball));
        }
        stageShow.add(root);
        if (onArena) {
          const bg = getBg();
          if (bg) fitBg(bg, 1.03 + 0.09 * lin(e, WT_K.zoom, WT_K.dark), 0.02 * Math.sin(e * 0.5), -0.06);
          const dimStep = e >= WT_K.off[1] ? 0.36 : e >= WT_K.off[0] ? 0.68 : 1;
          stageLight.sky.set('#dcecff');
          stageLight.ground.set('#283448');
          stageLight.hi = 1.5 * dimStep;
          stageLight.sun.set('#f4f9ff');
          stageLight.si = 2.4 * dimStep;
          stageLight.sunPos.set(ch.x, 4.2, ch.z + f * 1.4);
          stageLight.sunAt.set(ch.x, 0.9, ch.z);
          c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
        } else if (inDark) {
          stageLight.sky.set('#0e1c30');
          stageLight.ground.set('#020408');
          stageLight.hi = 0.2;
          stageLight.sun.set('#a8d8ff');
          stageLight.si = 0.1;
          stageLight.sunPos.set(ch.x, 2.5, ch.z + f * 1.8);
          stageLight.sunAt.set(ch.x, 1.0, ch.z);
          c.stage = { bg: darkBg, show: stageShow, light: stageLight };
        } else {
          const flashUp = spike(e, WT_K.hit, 0.02, 0.28, 1);
          stageLight.sky.set('#eef7ff');
          stageLight.ground.set('#141c28');
          stageLight.hi = 1.15 + 1.05 * flashUp;
          stageLight.sun.set('#ffffff');
          stageLight.si = 3.2 + 1.4 * flashUp;
          stageLight.sunPos.set(ch.x, 5.2, ch.z + f * 0.6);
          stageLight.sunAt.set(ch.x, 0.7, ch.z);
          c.stage = { bg: darkBg, show: stageShow, light: stageLight };
        }
      } else c.stage = null;

      // 천장 조명 도미노 소등('탁! 탁! 탁!') 미세 흔들림
      while (c.offs < 3 && e >= WT_K.off[c.offs]) {
        c.offs++;
        c.shake = 0.38;
      }

      // 3D 얼굴 위 소품 (정면 줌~아레나~스포트라이트 동안 은테 안경 유지, '쉿' 손가락은 줌 동안)
      c.char.group.visible = c.charVis && !inDark;
      const showFace = e >= WT_K.zoom && e < WT_K.dark;
      const showGlasses = (e >= WT_K.zoom && e < WT_K.dark) || onSpot;
      const showShh = e >= WT_K.zoom && e < WT_K.stage;
      facePropsOn(c, showFace, showGlasses, showShh);
      if (showShh) {
        const up = easeOut(lin(e, WT_K.zoom, WT_K.zoom + 0.16));
        shh.position.set(0.03 * (1 - up), -0.068 - 0.095 * (1 - up), -0.208);
      }
      if (showGlasses) {
        const gPulse = spike(e, WT_K.glint, 0.03, 0.19, 1);
        rg.lensMats[0].opacity = 0.36 + 0.62 * gPulse;
        rg.lensMats[1].opacity = 0.32 + 0.45 * gPulse;
        rg.rimMat.emissiveIntensity = 0.25 + 1.6 * gPulse;
        const gs = 0.001 + 0.14 * gPulse;
        rg.glint.scale.setScalar(gs);
        rg.glint.material.rotation = e * 2.2;
      }

      // 칠흑 속 떠 있는 빛나는 두 안경알 & 공 + 조용한 동심원 파동
      voidGrp.visible = inDark;
      if (inDark) {
        const dk = easeOut(lin(e, WT_K.dark, WT_K.dark + 0.2));
        const preHit = lin(e, WT_K.hit - 0.28, WT_K.hit);
        const beat = spike(e, WT_K.beat, 0.04, 0.2, 1);
        const midX = p[0] * 0.55 + ch.x * 0.45;
        const midZ = p[2] * 0.55 + ch.z * 0.45;
        // 빛나는 동글이 안경 (공 살짝 위/뒤)
        vGlass.position.set(midX, 1.32, midZ - f * 0.22);
        vGlass.scale.set(0.72 * (0.94 + 0.06 * dk + 0.08 * preHit), 0.31 * (0.94 + 0.06 * dk + 0.08 * preHit), 1);
        vGlass.material.opacity = Math.min(1, dk * (0.92 + 0.08 * Math.sin(e * 8)));
        // 빛나는 탁구공 (눈앞 정중앙에 서서히 부유)
        const by = Math.max(0.74, p[1] - 0.14) + 0.025 * Math.sin((e - WT_K.dark) * 3.8);
        vBallHalo.position.set(midX + sx * 0.03, by, midZ + f * 0.16);
        vBallCore.position.copy(vBallHalo.position);
        vFlare.position.copy(vBallHalo.position);
        const bSc = 0.26 + 0.24 * dk + 0.12 * beat + 0.28 * preHit;
        vBallHalo.scale.setScalar(bSc * 1.45);
        vBallCore.scale.setScalar(0.085 + 0.04 * preHit);
        vFlare.scale.setScalar((0.18 + 0.16 * preHit + 0.1 * beat));
        vFlare.material.rotation = e * 1.6;
        // 조용한 동심원 파동 3겹
        ripples.forEach((m, i) => {
          const ph = ((e - WT_K.dark) * 0.95 + i * 0.34) % 1;
          m.position.copy(vBallHalo.position);
          m.lookAt(camera.position);
          m.scale.setScalar(0.45 + ph * 3.6);
          m.material.opacity = (1 - ph) * (1 - ph) * 0.56 * dk;
        });
      }

      // 수직 스포트라이트 기둥 & 바닥 광원 ('탁!' 2.12에 단 하나로 어둠 절단)
      spotCone.visible = onSpot;
      spotCone.position.set(ch.x, 0, ch.z);
      if (onSpot) {
        const sk = easeOut(lin(e, WT_K.hit, WT_K.hit + 0.12));
        spotConeMat.opacity = (0.78 * sk) * (1 - lin(e, ret - 0.12, ret));
        spotCone.scale.set(0.75 + 0.32 * sk, 1, 0.75 + 0.32 * sk);
      }
      spotFloor.visible = onArena || onSpot;
      spotFloor.position.set(ch.x, 0.006, ch.z);
      spotFloor.material.opacity = onArena ? (0.48 * (1 - lin(e, WT_K.off[0], WT_K.off[2]))) : (0.9 * (1 - lin(e, ret - 0.12, ret)));
      spotFloor.scale.setScalar(onSpot ? 0.65 + 0.3 * easeOut(lin(e, WT_K.hit, WT_K.hit + 0.14)) : 1);

      // 부유 먼지
      dustPts.visible = onStage;
      if (dustPts.visible) {
        for (let i = 0; i < DUST; i++) {
          const q = motes[i];
          q.y += q.vy * dt * (onSpot ? 2.8 : 0.7);
          if (q.y > 2.6) q.y = 0.25;
          dustPos[i * 3] = ch.x + q.x + Math.sin(e * 0.8 + q.ph) * 0.06;
          dustPos[i * 3 + 1] = q.y;
          dustPos[i * 3 + 2] = ch.z + q.z;
        }
        dustGeo.attributes.position.needsUpdate = true;
        dustPts.material.opacity = inDark ? 0.42 : 0.78;
      }

      // 2.12 스포트라이트 폭발!
      if (e >= WT_K.hit && !c.hit) {
        c.hit = true;
        c.shake = 1.25;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.1, grow: 9.2, life: 0.38, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#8dd8ff', size: 0.08, grow: 6.8, life: 0.52, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#cceaff'], size: 0.056, grow: 0.52, life: 0.46, speed: 3.4, up: 0.35, drag: 2.6, add: true, spin: 8 });
        }, p, 2, f);
      }

      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_K.zoom, WT_K.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`;
      o.bars[1].style.transform = `scaleY(${bk})`;

      // 도미노 소등 3단 막 (1.24 좌우 → 1.34 천장 → 1.44 완전 암전은 3D darkBg)
      o.dim1.style.opacity = e >= WT_K.off[0] && e < WT_K.dark ? '1' : '0';
      o.dim2.style.opacity = e >= WT_K.off[1] && e < WT_K.dark ? '1' : '0';

      // 안경 번쩍 대각선 섬광 ('칭!' 0.42)
      const sk = spike(e, WT_K.glint, 0.025, 0.18, 1);
      o.shine.style.opacity = sk.toFixed(2);
      o.shine.style.transform = `rotate(-8deg) scaleX(${(0.1 + 0.95 * easeOut(lin(e, WT_K.glint - 0.025, WT_K.glint + 0.04))).toFixed(2)})`;

      // 사선 필살기 띠: 스포트라이트 폭발 순간(2.08~2.56) 시원하게 등장
      const b0 = WT_K.hit - 0.04, b1 = ret - 0.02;
      const inK = easeOut(lin(e, b0, b0 + 0.14)), outK = ease(lin(e, b1 - 0.12, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4.5deg) translateX(${(1 - inK) * -110 + outK * 115 + (e - b0) * 4}%)`;

      // 서늘한 외곽 비네트
      o.vig.style.opacity = ((e >= WT_K.zoom && e < WT_K.dark ? 0.55 : 0) + (e >= WT_K.hit && e < ret ? 0.65 * (1 - lin(e, ret - 0.14, ret)) : 0)).toFixed(2);

      // 번쩍: 스냅 줌 · 안경 번쩍 · 스포트라이트 폭발 · 탁구대 조명 복귀
      o.flash.style.opacity = Math.max(
        spike(e, WT_K.zoom, 0.01, 0.1, 0.48),
        spike(e, WT_K.glint, 0.015, 0.14, 0.38),
        spike(e, WT_K.hit, 0.012, 0.22, 0.56),
        spike(e, ret, 0.04, 0.22, 0.82),
      ).toFixed(2);

      // 임팩트 프레임 (2.12 스포트라이트 폭발 순간 모노크롬 반전 2장)
      const cv = getCanvas?.();
      if (cv) {
        let filt = '';
        if (e >= WT_K.hit && e < WT_K.hit + 0.05) filt = 'grayscale(1) invert(1) contrast(3.0)';
        else if (e >= WT_K.hit + 0.05 && e < WT_K.hit + 0.1) filt = 'grayscale(1) contrast(2.4) brightness(1.18)';
        if (filt) {
          cv.style.filter = filt;
          c.filtered = true;
        } else if (c.filtered) {
          cv.style.filter = '';
          c.filtered = false;
        }
      }
    },
  };
}
