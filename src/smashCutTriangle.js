// △ 전설 스매시 '결계 : 삼위일체' 컷신 (썬더일레븐 '데스존' 3인 삼각 합체기 오마주). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 1대1 = 친 사람 + 보라 에너지 분신 2명 · 2대2 = 친 사람 + 실제 팀원(꾸밈 그대로!) + 보라 에너지 분신 1명.
// 시간표 WT_T (D = 3.2초, 공 출발 = D, audio.js triangle 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 얼굴 스냅 줌(눈동자에 보라 △ 결계 문양 번쩍!)
//   → 0.48 아공간 보라 차원 결계 무대(/smash-bg/triangle.webp 우선): 거대 3D 삼각 마법진 + 3개의 보라 빛 기둥 + 하단 사선 띠 '△ 결계 : 삼위일체'
//   → 0.65~1.55 3인(본체+팀원/분신)이 정삼각형 궤도를 돌며 질주하고 보라 에너지 결계 링 상승!
//   → 1.55~2.15 삼위일체 동시 도약 → 3갈래 보라 광선이 공 한 점으로 집중 → 2.15 '△ 삼위일체!!' 흑백/보라 임팩트 프레임 + 3인 동시 강타!
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/triangle.webp) 우선 · 띠/섬광/임팩트는 CSS
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_T = { zoom: 0.15, snap: 0.22, stage: 0.48, spin: 0.65, leap: 1.55, hit: 2.15 };
const SPARKS = 72;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 거대 3D 바닥 삼각 결계 마법진 텍스처
export function triSealTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 8, m, m, m * 0.96);
    bg.addColorStop(0, 'rgba(220,130,255,0.42)');
    bg.addColorStop(0.45, 'rgba(138,44,235,0.28)');
    bg.addColorStop(0.82, 'rgba(72,18,165,0.12)');
    bg.addColorStop(1, 'rgba(20,6,60,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);

    g.lineCap = 'round'; g.lineJoin = 'round';
    // 이중 외곽 결계 원
    g.strokeStyle = 'rgba(232,168,255,0.95)'; g.lineWidth = 5;
    g.beginPath(); g.arc(m, m, m * 0.88, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(176,84,255,0.8)'; g.lineWidth = 2.6;
    g.beginPath(); g.arc(m, m, m * 0.8, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(m, m, m * 0.44, 0, Math.PI * 2); g.stroke();

    // 정삼각형 + 내접 역삼각형
    const drawTri = (r, rot, col, lw) => {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = rot + (i / 3) * Math.PI * 2 - Math.PI / 2;
        const x = m + Math.cos(a) * r, y = m + Math.sin(a) * r;
        g[i ? 'lineTo' : 'moveTo'](x, y);
      }
      g.stroke();
    };
    drawTri(m * 0.82, 0, '#ffffff', 6.5);
    drawTri(m * 0.82, 0, 'rgba(204,88,255,0.9)', 12);
    drawTri(m * 0.82, 0, '#ffffff', 4.5);
    drawTri(m * 0.42, Math.PI, 'rgba(225,155,255,0.88)', 3.5);

    // 3꼭짓점 룬 원 + 광선
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const vx = m + Math.cos(a) * m * 0.82, vy = m + Math.sin(a) * m * 0.82;
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(vx, vy, 10, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d46bff'; g.lineWidth = 4; g.beginPath(); g.arc(vx, vy, 20, 0, Math.PI * 2); g.stroke();
    }
  });
}

// 보라빛 에너지 분신(Phantom Clone) — 1대1은 2명, 2대2는 팀원+1명 (노트북 경량 3D 실루엣)
function makePhantomClone() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#c868ff', emissive: '#9428ff', emissiveIntensity: 1.35,
    roughness: 0.2, transparent: true, opacity: 0.78,
  });
  const rimMat = new THREE.MeshBasicMaterial({
    color: '#f4d8ff', transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  // 몸통(둥근 캡슐 느낌) + 머리 + 탁구채 팔 + 발밑 고리
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.56, 12), bodyMat);
  torso.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), bodyMat);
  head.position.y = 1.12;
  const arm = new THREE.Group();
  arm.position.set(0.22, 0.82, 0);
  const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 14), rimMat);
  paddle.rotation.x = Math.PI / 2;
  paddle.position.set(0.08, 0.04, 0.24);
  arm.add(paddle);
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 18), rimMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.02;
  g.add(torso, head, arm, aura);
  g.userData.arm = arm;
  g.rotation.order = 'YXZ';
  return g;
}

export function createTriangleCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥 거대 삼각 결계 마법진
  const sealTex = triSealTex();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.5, 40),
    new THREE.MeshBasicMaterial({ map: sealTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  // 공중으로 솟아오르는 3D 삼각 결계 링 2겹
  const triRingGeo = new THREE.RingGeometry(1.45, 1.62, 3);
  const triRingMat = new THREE.MeshBasicMaterial({
    color: '#d870ff', transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const triRing1 = new THREE.Mesh(triRingGeo, triRingMat);
  triRing1.rotation.x = -Math.PI / 2;
  const triRing2 = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.22, 3), triRingMat.clone());
  triRing2.rotation.x = -Math.PI / 2;
  grp.add(triRing1, triRing2);

  // 3꼭짓점에서 솟는 보라빛 에너지 기둥 3개
  const pillarGeo = new THREE.CylinderGeometry(0.14, 0.26, 4.6, 8, 1, true);
  pillarGeo.translate(0, 2.3, 0);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: '#b848ff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const pillars = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(pillarGeo, pillarMat);
    grp.add(m);
    return m;
  });

  // 3명에서 공 중심으로 모이는 3갈래 보라-하양 에너지 광선
  const beamGeo = new THREE.CylinderGeometry(0.045, 0.024, 1, 6, 1, true);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#e8a8ff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const beams = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(beamGeo, beamMat);
    grp.add(m);
    return m;
  });

  // 보라 에너지 분신 2명 (2대2면 1명만 쓰고, 나머지 자리는 실제 팀원 c.mate!)
  const clones = [makePhantomClone(), makePhantomClone()];
  for (const cl of clones) { cl.visible = false; grp.add(cl); }

  // 공 중심 삼위일체 결계 코어 + 삼각 충격파
  const coreSphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.12, 1),
    new THREE.MeshBasicMaterial({ color: '#f4d0ff', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  grp.add(coreSphere);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#c44dff', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  grp.add(coreGlow);

  // 보라 에너지 입자 소용돌이 (점 하나 = 그리기 한 번)
  const spPos = new Float32Array(SPARKS * 3);
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const spPts = new THREE.Points(spGeo, new THREE.PointsMaterial({
    map: fxTex('star4'), color: '#df8cff', size: 0.14,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9,
  }));
  spPts.frustumCulled = false;
  grp.add(spPts);
  const sps = [];
  for (let i = 0; i < SPARKS; i++) sps.push({ a: rnd(0, 6.28), r: rnd(0.6, 2.5), y: rnd(0.1, 2.4), w: rnd(2.2, 4.5) });

  // 스냅 줌 동안 얼굴에 보라 △ 삼각 결계 안광 눈동자 덧그림
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f2e6fa'; g.fillRect(0, 0, 512, 512);
    g.translate(0, 48);
    for (const [x, d] of [[156, 1], [356, -1]]) {
      g.fillStyle = '#180828';
      g.beginPath();
      g.moveTo(x - 54 * d, 192);
      g.quadraticCurveTo(x - 2 * d, 178, x + 52 * d, 222);
      g.quadraticCurveTo(x - 4 * d, 238, x - 54 * d, 192);
      g.fill();
      // 보라빛 동공 + 하얀 △ 결계 문양!
      const eg = g.createRadialGradient(x + 2 * d, 210, 2, x + 2 * d, 210, 21);
      eg.addColorStop(0, '#ffffff'); eg.addColorStop(0.45, '#d86eff'); eg.addColorStop(1, 'rgba(110,24,220,0)');
      g.fillStyle = eg; g.beginPath(); g.arc(x + 2 * d, 210, 21, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.2; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x + 2 * d, 196); g.lineTo(x + 14 * d, 218); g.lineTo(x - 10 * d, 218); g.closePath();
      g.stroke();
      g.strokeStyle = '#1c0a2e'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 56 * d, 150); g.lineTo(x + 48 * d, 186); g.stroke();
    }
  });
  const eyes = new THREE.Mesh(
    new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS),
    new THREE.MeshLambertMaterial({ map: eyeTex }),
  );
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/triangle.webp) 우선 로드 ──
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
    img.src = '/smash-bg/triangle.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#0a041a'); sky.addColorStop(0.45, '#260b48'); sky.addColorStop(0.78, '#461472'); sky.addColorStop(1, '#120526');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#1a0836');

  // ── 화면 위 2D: 결계 영화 띠 · 보라 △ 스냅 안광 · 하단 사선 띠 '△ 결계 : 삼위일체' · '△ 삼위일체!!' 팝업 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-triangle';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:8.5vh;background:#0c041c;border-bottom:.3vh solid #d46bff;transform-origin:top;box-shadow:0 2px 24px rgba(196,82,255,.55)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:8.5vh;background:#0c041c;border-top:.3vh solid #8b5cf6;transform-origin:bottom;box-shadow:0 -2px 24px rgba(139,92,246,.5)"></div>
      </div>
      <!-- 스냅 줌 순간 보라 △ 안광 (0.15~0.48) -->
      <svg class="glint" viewBox="0 0 200 200" style="position:absolute;left:50%;top:48%;width:38vh;height:38vh;transform:translate(-50%,-50%) scale(0.3);opacity:0;filter:drop-shadow(0 0 18px #d46bff)">
        <polygon points="100,24 176,158 24,158" fill="none" stroke="#ffffff" stroke-width="6"/>
        <polygon points="100,44 158,148 42,148" fill="none" stroke="#d46bff" stroke-width="3.5"/>
      </svg>
      <!-- 하단 사선 필살기 띠 '△ 결계 : 삼위일체' -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:72%;height:15vh;transform:rotate(-4deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#130528 15%,#6b21a8 42%,#9333ea 58%,#130528 86%,transparent 96%);border-top:.48vh solid #e9b3ff;border-bottom:.45vh solid #a855f7;box-shadow:0 12px 42px rgba(12,2,32,.8),0 0 30px rgba(186,82,255,.55);opacity:0">
        <div style="width:7.2vh;height:7.2vh;border-radius:50%;border:.4vh solid #f3d4ff;background:radial-gradient(circle,#e49aff 10%,#7e22ce 65%,#1e053d 100%);display:flex;align-items:center;justify-content:center;font-size:4.2vh;color:#ffffff;text-shadow:0 0 12px #ffffff;box-shadow:0 0 24px rgba(212,107,255,.95);flex-shrink:0">△</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(6.2vh,8.6vw);color:#ffffff;letter-spacing:.08em;line-height:1;text-shadow:0 .42vh 0 #260646,0 0 2.2vh #c852ff,0 0 3.6vh #7c3aed;white-space:nowrap">결계 : 삼위일체</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.4vh,3.6vw);color:#ebd2ff;margin-top:.35vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 8px rgba(12,2,28,.92)"></div>
        </div>
      </div>
      <!-- '△ 삼위일체!!' 임팩트 팝업 -->
      <div class="sfx" style="position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(0.5);opacity:0;padding:.9vh 3.6vh;border-radius:999px;background:linear-gradient(135deg,#240642,#7e22ce,#c026d3);border:.45vh solid #f4d8ff;box-shadow:0 0 32px rgba(212,107,255,.9),0 0 46px rgba(139,92,246,.72)">
        <span style="font-size:min(5.2vh,7.8vw);color:#ffffff;text-shadow:0 0 14px #e8a8ff;white-space:nowrap">△ 삼위일체!!</span>
      </div>
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 24vh rgba(168,52,255,.58);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#f4d8ff;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.glint = ui.querySelector('.glint');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.sfx = ui.querySelector('.sfx');
    ui.vig = ui.querySelector('.vig');
    ui.flash = ui.querySelector('.flash');
    return ui;
  }

  function eyesOn(c, on) {
    const at = c?.char?.faceAt;
    if (on && at && eyes.parent !== at) at.add(eyes);
    else if (!on && eyes.parent) eyes.parent.remove(eyes);
  }
  function resetCanvas(c) {
    const cv = getCanvas?.();
    if (cv && (c?.shifted || c?.filtered)) {
      cv.style.transform = '';
      cv.style.filter = '';
      c.shifted = false;
      c.filtered = false;
    }
  }
  function restoreMate(c) {
    if (c?.mate && c.matePos) {
      c.mate.group.position.copy(c.matePos);
      c.mate.group.rotation.y = c.mateRotY;
      c.mate.group.visible = c.mateVis;
      c.mate.body.position.set(0, 0, 0);
      c.mate.body.rotation.set(0, 0, 0);
      c.mate.arm.rotation.set(0, 0, 0);
    }
  }
  function hide(c) {
    grp.visible = false;
    eyesOn(c, false);
    camera.up.set(0, 1, 0);
    if (ui) ui.style.display = 'none';
    resetCanvas(c);
    if (c?.char) {
      c.char.group.visible = c.charVis ?? true;
      c.char.body.position.set(0, 0, 0);
      c.char.body.rotation.set(0, 0, 0);
      c.char.arm.rotation.set(0, 0, 0);
    }
    restoreMate(c);
    if (c?.ballRef) {
      c.ballRef.position.set(c.p[0], c.p[1], c.p[2]);
      c.ballRef.scale.setScalar(1);
      c.ballRef.visible = true;
    }
  }

  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < WT_T.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_T.stage) {
      // 스냅 줌: 얼굴 가까이 당기며 보라 △ 안광 포착!
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.84; tA.x += sx * 0.04; tA.y += 0.01;
      const fov = 40 - 23 * easeOut(lin(e, WT_T.zoom, WT_T.snap)) - 1.5 * lin(e, WT_T.snap, WT_T.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_T.leap) {
      // 하이 앵글 → 선회 샷: 거대 삼각 결계 마법진과 3인 고속 회전을 한눈에!
      const k = ease(lin(e, WT_T.stage, WT_T.leap));
      const ang = 0.65 * sx + (e - WT_T.stage) * 1.1 * sx;
      const dist = 3.4 - 0.5 * k;
      camera.up.set(sx * (-0.06 * (1 - k)), 1, 0).normalize();
      tA.set(ch.x + Math.sin(ang) * dist, 2.65 - 0.65 * k, ch.z + f * Math.cos(ang) * dist);
      tB.set(ch.x, 0.72 + 0.18 * k, ch.z);
      setCam(tA, tB, 52 - 5 * k, 1);
    } else if (e < ret) {
      // 삼위일체 도약 → 3갈래 광선 집중 → '△ 삼위일체!!' 동시 강타!
      const k = ease(lin(e, WT_T.leap, ret));
      const punch = spike(e, WT_T.hit, 0.018, 0.26, 1);
      camera.up.set(0, 1, 0);
      const lx = ch.x * 0.4 + p[0] * 0.6, ly = 1.05 * 0.4 + (p[1] + 0.25) * 0.6, lz = ch.z * 0.4 + p[2] * 0.6;
      tA.set(lx + sx * (1.85 - 0.5 * k), ly - 0.15 + 0.2 * k + 0.12 * punch, lz + f * (2.2 - 0.4 * k + 0.2 * punch));
      setCam(tA, tB.set(lx, ly, lz), 48 - 8 * k - 6 * punch, 1);
    } else {
      // 탁구대로 복귀 (D-0.3 완전 원복)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.085;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.085;
    }
    c.shake *= 0.83;
  }

  // 3인 꼭짓점 위치 계산용 임시 배열
  const vPos = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); }, // light = 그림 파일만 받기 (🎒 matchPrep 카운트다운 중) · 아니면 그림까지 준비해서 돌려줌
    start(c, label) {
      c.charVis = c.char.group.visible;
      if (c.mate) {
        c.matePos = c.mate.group.position.clone();
        c.mateRotY = c.mate.group.rotation.y;
        c.mateVis = c.mate.group.visible;
      }
      c.leaped = false; c.smashed = false;
      c.shake = 0; c.shifted = false; c.filtered = false;
      for (const q of sps) { q.a = rnd(0, 6.28); q.r = rnd(0.6, 2.5); q.y = rnd(0.1, 2.4); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= WT_T.stage && e < ret;
      c.ballRef = ball;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        stageShow.add(topOf(c.char.group));
        if (c.mate) stageShow.add(topOf(c.mate.group));
        stageShow.add(topOf(ball));
        stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.04 + 0.14 * lin(e, WT_T.stage, ret), 0.04 * Math.sin(e * 1.4), -0.02);
        stageLight.sky.set('#d88aff'); stageLight.ground.set('#22083d'); stageLight.hi = 1.65;
        stageLight.sun.set('#f0c8ff'); stageLight.si = 2.6;
        stageLight.sunPos.set(ch.x, 4.5, ch.z + f * 2.5); stageLight.sunAt.set(ch.x, 0.8, ch.z);
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else {
        c.stage = null;
        if (e >= ret && c.mate) restoreMate(c);
      }

      floor.visible = triRing1.visible = triRing2.visible = spPts.visible = coreSphere.visible = coreGlow.visible = onStage;
      if (onStage) {
        const spinK = lin(e, WT_T.spin, WT_T.leap);
        const leapK = lin(e, WT_T.leap, WT_T.hit);
        const hitK = lin(e, WT_T.hit, ret);
        const hitGlow = spike(e, WT_T.hit, 0.018, 0.3, 1);

        // 바닥 거대 삼각 마법진
        floor.position.set(ch.x, 0.004, ch.z);
        floor.rotation.z = e * (0.8 + 2.8 * spinK);
        floor.scale.setScalar(back(lin(e, WT_T.stage, WT_T.stage + 0.22)));

        // 공중 상승 삼각 링 2겹
        const rH = 0.25 + 1.55 * easeOut(spinK) + 0.4 * leapK;
        triRing1.position.set(ch.x, rH, ch.z);
        triRing1.rotation.z = -e * (1.8 + 4.2 * spinK);
        triRing1.scale.setScalar(1 - 0.35 * leapK + 1.6 * easeOut(hitK));
        triRing1.material.opacity = 0.85 * (1 - 0.8 * hitK);

        triRing2.position.set(ch.x, rH * 0.55 + 0.3, ch.z);
        triRing2.rotation.z = e * (2.6 + 5.0 * spinK) + Math.PI;
        triRing2.scale.setScalar(1 - 0.4 * leapK + 1.9 * easeOut(hitK));
        triRing2.material.opacity = 0.78 * (1 - 0.8 * hitK);

        // 공: 결계 중심에서 떠오르다 2.15 동시 강타 순간 원래 타점 p로!
        const bY = e < WT_T.hit
          ? 0.65 + 0.75 * easeOut(spinK) + 0.28 * Math.sin(leapK * Math.PI)
          : p[1];
        const bX = e < WT_T.hit ? ch.x : p[0];
        const bZ = e < WT_T.hit ? ch.z : p[2];
        ball.visible = true;
        ball.position.set(bX, bY, bZ);

        // 3인 꼭짓점 궤도 (0.65~1.55 회전 → 1.55~2.15 공중 도약 & 수렴 → 2.15 동시 강타!)
        // 1/1 사용자 요청으로 절반쯤 느리게(옛 3.2 + 4.8). 강타(2.15) 때 각도가 옛것과 딱 한 바퀴 차이라 치는 순간 구도는 그대로 — 바꿀 땐 두 수의 합 3.81을 지키기
        const orbitAng = e < WT_T.spin ? 0 : (e - WT_T.spin) * (1.6 + 2.21 * spinK);
        const radius = e < WT_T.leap
          ? 1.55 - 0.25 * spinK
          : e < WT_T.hit ? 1.3 - 0.72 * ease(leapK) : 0.58 + 0.5 * easeOut(hitK);
        const airY = e < WT_T.leap
          ? 0.04 * Math.abs(Math.sin(e * 16))
          : e < WT_T.hit ? 1.25 * Math.sin(leapK * Math.PI * 0.85) : Math.max(0, 0.6 * (1 - hitK * 2));

        for (let i = 0; i < 3; i++) {
          const a = orbitAng + (i / 3) * Math.PI * 2;
          vPos[i].set(ch.x + Math.cos(a) * radius, airY, ch.z + Math.sin(a) * radius);
          // 3개의 빛 기둥
          pillars[i].visible = true;
          pillars[i].position.set(ch.x + Math.cos(a) * 1.55, 0, ch.z + Math.sin(a) * 1.55);
          pillars[i].scale.set(0.6 + 0.5 * spinK + 0.8 * hitGlow, 1, 0.6 + 0.5 * spinK + 0.8 * hitGlow);
          pillarMat.opacity = (0.32 + 0.42 * spinK) * (1 - 0.7 * hitK);
        }

        // 꼭짓점 0: 친 사람 본체 (ch 기준 상대 오프셋을 body에 적용!)
        const dx0 = vPos[0].x - ch.x, dz0 = vPos[0].z - ch.z;
        c.char.body.position.set(dx0, vPos[0].y, dz0);
        c.char.body.rotation.y = Math.atan2(-dx0, -dz0) - (f > 0 ? 0 : Math.PI);
        // 허리·팔은 motion/cutPose.js triangle

        // 분신도 같이: 뛰며 젖혔다가 치며 앞으로 숙임
        const lean = e < WT_T.leap ? 0.22 * spinK : e < WT_T.hit ? 0.22 - 0.6 * ease(leapK) : -0.38 + 0.85 * easeOut(lin(e, WT_T.hit - 0.02, WT_T.hit + 0.12));
        // 꼭짓점 1: 2대2면 실제 팀원 c.mate, 1대1면 보라 분신 clones[0]
        if (c.mate) {
          clones[0].visible = false;
          c.mate.group.visible = true;
          c.mate.group.position.set(vPos[1].x, 0, vPos[1].z);
          c.mate.group.rotation.y = Math.atan2(vPos[1].x - ch.x, vPos[1].z - ch.z); // 캐릭터 앞 = -z → 가운데를 봄
          c.mate.body.position.set(0, vPos[1].y, 0);
        } else {
          clones[0].visible = true;
          clones[0].position.copy(vPos[1]);
          clones[0].rotation.set(lean, Math.atan2(ch.x - vPos[1].x, ch.z - vPos[1].z), 0);
          clones[0].userData.arm.rotation.y = e < WT_T.hit ? -0.9 * ease(leapK) : 0.9;
        }

        // 꼭짓점 2: 보라 분신 clones[1]
        clones[1].visible = true;
        clones[1].position.copy(vPos[2]);
        clones[1].rotation.set(lean, Math.atan2(ch.x - vPos[2].x, ch.z - vPos[2].z), 0);
        clones[1].userData.arm.rotation.y = e < WT_T.hit ? -0.9 * ease(leapK) : 0.9;

        // 3갈래 에너지 광선 (도약~강타 동안 3인 → 공 중심으로 집중!)
        const beamOn = e >= WT_T.leap && e < WT_T.hit + 0.16;
        beamMat.opacity = beamOn ? 0.9 * (1 - lin(e, WT_T.hit, WT_T.hit + 0.16)) : 0;
        for (let i = 0; i < 3; i++) {
          beams[i].visible = beamOn;
          if (beamOn) {
            tA.set(vPos[i].x, vPos[i].y + 0.85, vPos[i].z);
            tB.copy(ball.position);
            const len = Math.max(0.05, tA.distanceTo(tB));
            beams[i].position.copy(tA).lerp(tB, 0.5);
            beams[i].lookAt(tB);
            beams[i].scale.set(1 + 0.5 * hitGlow, 1 + 0.5 * hitGlow, len);
          }
        }

        // 결계 코어 + 광채
        coreSphere.position.copy(ball.position);
        coreSphere.rotation.y += dt * 6; coreSphere.rotation.x += dt * 4;
        coreSphere.scale.setScalar(0.55 + 0.95 * leapK + 1.3 * hitGlow);
        coreGlow.position.copy(ball.position);
        coreGlow.scale.setScalar(0.45 + 0.65 * leapK + 1.15 * hitGlow);
        coreGlow.material.opacity = 0.78 + 0.22 * hitGlow;

        // 보라 에너지 입자 소용돌이
        for (let i = 0; i < SPARKS; i++) {
          const q = sps[i];
          q.a += q.w * dt * (1 + 2.2 * spinK);
          q.y += dt * (0.9 + 1.4 * leapK);
          if (q.y > 2.8) q.y = 0.08;
          const rr = q.r * (1 - 0.45 * leapK);
          spPos[i * 3] = ch.x + Math.cos(q.a) * rr;
          spPos[i * 3 + 1] = q.y;
          spPos[i * 3 + 2] = ch.z + Math.sin(q.a) * rr;
        }
        spGeo.attributes.position.needsUpdate = true;
      } else {
        for (const p0 of pillars) p0.visible = false;
        for (const b0 of beams) b0.visible = false;
        for (const cl of clones) cl.visible = false;
        c.char.body.position.set(0, 0, 0);
        c.char.body.rotation.set(0, 0, 0);
        ball.visible = true;
        ball.position.set(p[0], p[1], p[2]);
      }

      // 도약 & '△ 삼위일체!!' 동시 강타 폭발
      if (e >= WT_T.leap && !c.leaped) {
        c.leaped = true; c.shake = 0.7;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#d46bff', size: 0.14, grow: 8.5, life: 0.38, speed: 0, up: 0, add: true });
        }, [ch.x, 0.35, ch.z], 2);
      }
      if (e >= WT_T.hit && !c.smashed) {
        c.smashed = true; c.shake = 1.85;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.13, grow: 10.2, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#d46bff', size: 0.1, grow: 8.4, life: 0.48, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#7c3aed', size: 0.085, grow: 7.0, life: 0.56, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 20, color: ['#ffffff', '#e8a8ff', '#c026d3', '#8b5cf6'], size: 0.072, grow: 0.6, life: 0.52, speed: 4.1, up: 0.5, drag: 2.2, add: true, spin: 10 });
        }, p, 2, f);
      }

      eyesOn(c, e >= WT_T.zoom - 0.02 && e < WT_T.stage);
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_T.zoom, WT_T.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      // 스냅 줌 보라 △ 안광
      const gl = spike(e, WT_T.snap + 0.06, 0.05, 0.18, 0.92);
      o.glint.style.opacity = gl.toFixed(2);
      if (gl > 0.01) {
        const sc = 0.45 + 0.7 * easeOut(lin(e, WT_T.snap, WT_T.snap + 0.14));
        o.glint.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(3)}) rotate(${(e * 45).toFixed(1)}deg)`;
      }

      // 하단 사선 필살기 띠 '△ 결계 : 삼위일체'
      const b0 = WT_T.stage + 0.06, b1 = WT_T.leap - 0.02;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4deg) translateX(${(1 - inK) * -115 + outK * 125 + (e - b0) * 4}%)`;

      // '△ 삼위일체!!' 팝업
      if (e >= WT_T.hit && e < ret) {
        const dk = back(lin(e, WT_T.hit, WT_T.hit + 0.12));
        const fade = 1 - lin(e, ret - 0.16, ret);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.55 * dk).toFixed(3)}) rotate(-3deg)`;
      } else {
        o.sfx.style.opacity = '0';
      }

      const vigOp = (0.35 + 0.45 * lin(e, WT_T.spin, WT_T.hit)) * (1 - lin(e, ret, D - 0.3));
      o.vig.style.opacity = (e >= WT_T.stage ? vigOp : 0).toFixed(2);

      o.flash.style.opacity = Math.max(
        spike(e, WT_T.stage, 0.03, 0.12, 0.72),
        spike(e, WT_T.leap, 0.02, 0.14, 0.6),
        spike(e, WT_T.hit, 0.015, 0.18, 0.9),
        spike(e, ret, 0.04, 0.18, 0.7),
      ).toFixed(2);

      // 임팩트 프레임 (2.15 '△ 삼위일체!!')
      const cv = getCanvas?.();
      if (cv) {
        const imp = e >= WT_T.hit && e < WT_T.hit + 0.11 ? (e < WT_T.hit + 0.055 ? 1 : 2) : 0;
        if (imp) {
          cv.style.filter = imp === 1 ? 'grayscale(1) invert(1) contrast(3.2)' : 'contrast(2.6) saturate(2.5) hue-rotate(-12deg)';
          cv.style.transform = imp === 1 ? 'scale(1.045)' : 'scale(1.02)';
          c.filtered = true; c.shifted = true;
        } else if (c.filtered || c.shifted) {
          resetCanvas(c);
        }
      }
    },
  };
}
