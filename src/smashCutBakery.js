// 🥖 전설 스매시 '갓 구운 스매시!' 컷신 (김제빵 빵집 모티브). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_B (D = 3.2초, 공 출발 = D, audio.js bakery 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 오븐 타이머 스냅 줌(반짝이는 기대 눈빛 + 민트 타이머 다이얼)
//   → 0.48 따뜻한 아침 빵집 주방 무대(/smash-bg/bakery.webp): 요리사 모자 '뿅!' · 공을 반죽처럼 톡톡 → 민트 토스터에 쏙! · 필살기 띠 '🥖 갓 구운 스매시!'
//   → 1.05~1.75 토스터가 달아오르며 통통 부들부들 떨림 + 모락모락 김 + 타이머 째깍째깍
//   → 1.75 '땡!! 🔔' 토스터 레버 팍! → 노릇한 황금 공 + 노란 버터 한 조각이 하늘로 뿅! 튀어 오름
//   → 2.15 '팡!!' 버터 & 밀가루 스매시 (따뜻한 골든 임팩트 + 별·밀가루 구름)
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/bakery.webp) 우선 · 타이머/'땡!'/띠는 CSS+SVG
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_B = { zoom: 0.15, stage: 0.48, toast: 1.02, pop: 1.75, hit: 2.15 };
const FLOUR = 65;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 3D 민트 레트로 토스터 (몸통 + 크롬 테두리 + 슬롯 2개 + 안쪽 주황 열선 글로우 + 위아래로 움직이는 레버)
function makeToaster() {
  const g = new THREE.Group();
  const mintMat = new THREE.MeshStandardMaterial({ color: '#7ee0c6', roughness: 0.35, metalness: 0.1 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fff5e4', roughness: 0.4 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 0.2, metalness: 0.75 });
  const slotMat = new THREE.MeshBasicMaterial({ color: '#2b1810' });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ff8a24', transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
  const footMat = new THREE.MeshStandardMaterial({ color: '#5c4338', roughness: 0.8 });

  // 둥근 레트로 본체 (가로로 살짝 긴 상자 + 양옆 라운드 캡)
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.28), mintMat);
  body.position.y = 0.2;
  g.add(body);
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.3), chromeMat);
  topTrim.position.y = 0.36;
  g.add(topTrim);
  const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.045, 0.31), creamMat);
  baseTrim.position.y = 0.045;
  g.add(baseTrim);

  // 앞면 귀여운 크림 엠블럼 & 다이얼
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 14), chromeMat);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0.11, 0.15, 0.145);
  g.add(dial);
  const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.012), creamMat);
  emblem.position.set(-0.07, 0.22, 0.142);
  g.add(emblem);

  // 윗면 빵 슬롯 2개 + 달아오르는 오븐 열선 글로우
  for (const dz of [-0.055, 0.055]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.05), slotMat);
    slot.position.set(0, 0.382, dz);
    g.add(slot);
  }
  const heatGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), glowMat);
  heatGlow.rotation.x = -Math.PI / 2;
  heatGlow.position.y = 0.392;
  g.add(heatGlow);

  // 옆면 토스터 레버 (내려갔다 '땡!' 순간 팍 올라옴)
  const lever = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.022), chromeMat);
  stem.position.x = 0.03;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), new THREE.MeshStandardMaterial({ color: '#ff9a52', roughness: 0.35 }));
  knob.position.x = 0.068;
  lever.add(stem, knob);
  lever.position.set(0.21, 0.28, 0);
  g.add(lever);

  // 발 4개
  for (const [fx, fz] of [[-0.16, -0.1], [0.16, -0.1], [-0.16, 0.1], [0.16, 0.1]]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.03, 10), footMat);
    foot.position.set(fx, 0.015, fz);
    g.add(foot);
  }
  return { g, lever, glowMat };
}

// 3D 귀여운 요리사 모자 (Toque)
function makeChefHat() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.65 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.11, 16), mat);
  band.position.y = 0.055;
  g.add(band);
  // 몽글몽글 주름진 윗부분
  const puffs = [
    [0, 0.18, 0, 0.135],
    [0.09, 0.15, 0.05, 0.095],
    [-0.09, 0.15, 0.05, 0.095],
    [0.06, 0.15, -0.08, 0.095],
    [-0.06, 0.15, -0.08, 0.095],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(x, y, z);
    g.add(m);
  }
  return g;
}

// 3D 노릇한 버터 한 조각
function makeButter() {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.028, 0.075),
    new THREE.MeshStandardMaterial({ color: '#ffe566', emissive: '#e8a818', emissiveIntensity: 0.25, roughness: 0.25 }),
  );
  return m;
}

export function createBakeryCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥: 따뜻한 원목 주방 바닥 + 하얀 밀가루 톡톡
  const floorTex = canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(222,174,120,0.95)');
    gr.addColorStop(0.55, 'rgba(186,132,78,0.86)');
    gr.addColorStop(0.86, 'rgba(142,92,48,0.42)');
    gr.addColorStop(1, 'rgba(120,74,38,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 나무 판자 줄
    g.strokeStyle = 'rgba(104,60,26,0.32)'; g.lineWidth = 3;
    for (let y = 40; y < w; y += 52) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // 바닥에 톡톡 흩뿌려진 하얀 밀가루
    for (let i = 0; i < 18; i++) {
      const fx0 = rnd(110, w - 110), fy0 = rnd(110, w - 110), fr = rnd(12, 34);
      const fg = g.createRadialGradient(fx0, fy0, 0, fx0, fy0, fr);
      fg.addColorStop(0, 'rgba(255,252,242,0.55)'); fg.addColorStop(1, 'rgba(255,252,242,0)');
      g.fillStyle = fg; g.fillRect(fx0 - fr, fy0 - fr, fr * 2, fr * 2);
    }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.8, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  const toaster = makeToaster();
  grp.add(toaster.g);

  const chefHat = makeChefHat();
  grp.add(chefHat);

  const butter = makeButter();
  grp.add(butter);

  // 공기 중 둥실둥실 밀가루 & 아침 햇살 가루 (점 하나 = 그리기 1번)
  const flourPos = new Float32Array(FLOUR * 3);
  const flourGeo = new THREE.BufferGeometry();
  flourGeo.setAttribute('position', new THREE.BufferAttribute(flourPos, 3));
  const flourPts = new THREE.Points(flourGeo, new THREE.PointsMaterial({ map: fxTex('puff'), color: '#fffaf0', size: 0.13, transparent: true, depthWrite: false, opacity: 0.65 }));
  flourPts.frustumCulled = false;
  grp.add(flourPts);
  const flours = [];
  for (let i = 0; i < FLOUR; i++) flours.push({ x: rnd(-3.0, 3.0), y: rnd(0.08, 2.2), z: rnd(-2.4, 2.4), vy: rnd(0.18, 0.55), ph: rnd(0, 6.28) });

  // 노릇노릇 황금빛 공 오라
  const goldenCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ffd25a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(goldenCore);

  // 스냅 줌 동안 얼굴에 반짝이는 기대 눈빛 (초롱초롱 별 눈!)
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#fff0dc'; g.fillRect(0, 0, 512, 512);
    // 볼터치 (귀여움 포인트!)
    for (const bx of [118, 394]) {
      const bl = g.createRadialGradient(bx, 295, 4, bx, 295, 44);
      bl.addColorStop(0, 'rgba(255,135,120,0.65)'); bl.addColorStop(1, 'rgba(255,135,120,0)');
      g.fillStyle = bl; g.fillRect(bx - 48, 245, 96, 96);
    }
    g.translate(0, 46);
    for (const x of [162, 350]) {
      g.fillStyle = '#3b2114';
      g.beginPath(); g.ellipse(x, 210, 34, 42, 0, 0, Math.PI * 2); g.fill();
      // 큰 하얀 별 하이라이트
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x - 10, 194, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe566';
      g.beginPath(); g.arc(x + 12, 224, 7.5, 0, Math.PI * 2); g.fill();
    }
    // 귀여운 'ω' 웃는 입
    g.strokeStyle = '#4a2818'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath();
    g.arc(240, 266, 16, 0.15 * Math.PI, 0.9 * Math.PI);
    g.arc(272, 266, 16, 0.1 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/bakery.webp) 우선 로드 ──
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
    img.src = '/smash-bg/bakery.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const wall = g.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, '#fff4dc'); wall.addColorStop(0.55, '#f4d9a6'); wall.addColorStop(1, '#c78c52');
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      const sun = g.createRadialGradient(w * 0.5, h * 0.28, 20, w * 0.5, h * 0.28, 360);
      sun.addColorStop(0, 'rgba(255,250,220,0.95)'); sun.addColorStop(1, 'rgba(255,220,140,0)');
      g.fillStyle = sun; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#f4d9a6');

  // ── 화면 위 2D: 코코아 영화 띠 · 귀여운 민트 오븐 타이머 · 필살기 띠 '🥖 갓 구운 스매시!' · '땡!! 🔔' 팝업 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-bakery';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#2e1a10;transform-origin:top;box-shadow:0 2px 18px rgba(40,18,6,.55)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#2e1a10;transform-origin:bottom;box-shadow:0 -2px 18px rgba(40,18,6,.55)"></div>
      </div>
      <!-- 귀여운 민트 오븐 타이머 다이얼 (오른쪽 위, 째깍째깍 → '땡!') -->
      <div class="timer" style="position:absolute;right:6vw;top:13vh;width:16vh;height:16vh;opacity:0;transform-origin:center;filter:drop-shadow(0 6px 14px rgba(50,26,10,.45))">
        <svg viewBox="0 0 120 120" style="width:100%;height:100%">
          <circle cx="60" cy="60" r="54" fill="#7ee0c6" stroke="#fff8e8" stroke-width="6"/>
          <circle cx="60" cy="60" r="42" fill="#fffaf0" stroke="#4d3122" stroke-width="3"/>
          <!-- 눈금 -->
          <g stroke="#8c6244" stroke-width="3" stroke-linecap="round">
            <line x1="60" y1="22" x2="60" y2="30"/><line x1="98" y1="60" x2="90" y2="60"/>
            <line x1="60" y1="98" x2="60" y2="90"/><line x1="22" y1="60" x2="30" y2="60"/>
          </g>
          <circle cx="60" cy="24" r="4.5" fill="#ff5e3a"/>
          <g class="hand" style="transform-origin:60px 60px">
            <line x1="60" y1="60" x2="60" y2="28" stroke="#ff5e3a" stroke-width="5" stroke-linecap="round"/>
            <circle cx="60" cy="60" r="6" fill="#4d3122"/>
          </g>
        </svg>
      </div>
      <!-- 사선 필살기 띠: 따뜻한 크림·카라멜 + 민트 테두리 + 🥖 배지 -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:62%;height:18vh;transform:rotate(-4.5deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#522d16 15%,#b86b2c 40%,#e8a248 56%,#522d16 85%,transparent 96%);border-top:.55vh solid #fff4d2;border-bottom:.45vh solid #7ee0c6;box-shadow:0 12px 40px rgba(60,28,8,.55);opacity:0">
        <div style="width:8vh;height:8vh;border-radius:50%;border:.45vh solid #fff8e2;background:radial-gradient(circle,#ffe9a3,#d67d2c);display:flex;align-items:center;justify-content:center;font-size:4.4vh;box-shadow:0 0 20px rgba(255,215,110,.9);flex-shrink:0">🥖</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.4vh,10vw);color:#fffdf5;letter-spacing:.08em;line-height:1;text-shadow:0 .48vh 0 #5a2b10,0 0 2.2vh rgba(255,220,120,.95);white-space:nowrap">갓 구운 스매시!</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#fff3cc;margin-top:.45vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(60,24,6,.8)"></div>
        </div>
      </div>
      <!-- '땡!! 🔔' 팝업 배너 (1.75 토스터 팝업 순간) -->
      <div class="ding" style="position:absolute;left:50%;top:32%;transform:translate(-50%,-50%) scale(0.5);opacity:0;display:flex;align-items:center;gap:1.2vh;padding:1.2vh 3.8vh;border-radius:999px;background:linear-gradient(135deg,#fff8d6,#ffd25a);border:.55vh solid #5c2e12;box-shadow:0 10px 30px rgba(90,42,10,.55),0 0 36px rgba(255,215,90,.95)">
        <span style="font-size:min(6.4vh,9vw);color:#5c2e12;text-shadow:0 2px 0 #ffffff;white-space:nowrap">🔔 땡!!</span>
      </div>
      <!-- 따뜻한 황금 비네트 & 섬광 -->
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 22vh rgba(255,195,80,.62);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff8e0;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.timer = ui.querySelector('.timer');
    ui.hand = ui.querySelector('.hand');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.ding = ui.querySelector('.ding');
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
  function hide(c) {
    grp.visible = false;
    eyesOn(c, false);
    camera.up.set(0, 1, 0);
    if (ui) ui.style.display = 'none';
    resetCanvas(c);
    if (c?.char) c.char.group.visible = c.charVis ?? true;
    if (c?.ballVis != null && c.ballRef) {
      c.ballRef.position.set(c.p[0], c.p[1], c.p[2]);
      c.ballRef.scale.setScalar(1);
    }
  }

  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < WT_B.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_B.stage) { // 기대 가득 얼굴 스냅 줌
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.85; tA.x += sx * 0.04; tA.y += 0.03;
      const fov = 38 - 19 * easeOut(lin(e, WT_B.zoom, WT_B.zoom + 0.08)) - 1.5 * lin(e, WT_B.zoom + 0.08, WT_B.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_B.pop) { // 빵집 주방 무대: 친 사람 + 민트 토스터를 따뜻하게 비춤
      const k = ease(lin(e, WT_B.stage, WT_B.pop));
      camera.up.set(sx * (0.04 * (1 - k)), 1, 0).normalize();
      const tx = (ch.x + p[0]) * 0.5, tz = (ch.z + p[2]) * 0.5;
      tA.set(tx + sx * (1.85 - 0.35 * k), 0.72 + 0.14 * k, tz + f * (1.75 - 0.25 * k));
      tB.set(tx, 0.72, tz);
      setCam(tA, tB, 42 - 5 * k, 1);
    } else if (e < ret) { // '땡!!' 토스터 팝업 → 튀어 오른 황금 공을 올려다보며 시원하게 스매시!
      const k = ease(lin(e, WT_B.pop, ret));
      const bump = spike(e, WT_B.hit, 0.015, 0.26, 1);
      camera.up.set(0, 1, 0);
      const lx = ch.x * 0.35 + p[0] * 0.65, ly = 0.85 * 0.35 + (p[1] + 0.22) * 0.65, lz = ch.z * 0.35 + p[2] * 0.65;
      tA.set(lx + sx * (1.25 - 0.35 * k), ly - 0.18 + 0.12 * k + 0.12 * bump, lz + f * (1.58 - 0.24 * k + 0.2 * bump));
      setCam(tA, tB.set(lx, ly + 0.1 * bump, lz), 43 - 6 * k - 5 * bump, 1);
    } else { // 탁구대로 복귀 (D-0.3 완전 원복)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.07;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.07;
    }
    c.shake *= 0.84;
  }

  return {
    preload() { getBg(); },
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.popped = false; c.smashed = false; c.steamT = 0; c.shake = 0; c.shifted = false; c.filtered = false;
      for (const q of flours) { q.x = rnd(-3.0, 3.0); q.y = rnd(0.08, 2.2); q.z = rnd(-2.4, 2.4); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= WT_B.stage && e < ret;
      c.ballRef = ball; c.ballVis = true;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        stageShow.add(topOf(c.char.group));
        stageShow.add(topOf(ball));
        stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.04 + 0.1 * lin(e, WT_B.stage, ret), 0.05 * Math.sin(e * 0.6), -0.02);
        stageLight.sky.set('#fff5dd'); stageLight.ground.set('#c4864a'); stageLight.hi = 1.75;
        stageLight.sun.set('#ffd98a'); stageLight.si = 2.6;
        stageLight.sunPos.set(ch.x - sx * 1.4, 3.5, ch.z + f * 3.0); stageLight.sunAt.set(ch.x, 0.8, ch.z);
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;

      floor.visible = flourPts.visible = toaster.g.visible = chefHat.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);

      // 귀여운 3D 요리사 모자: 뿅! 튀어나와 캐릭터 머리 위에 얹힘
      if (chefHat.visible) {
        const hk = back(lin(e, WT_B.stage, WT_B.stage + 0.24));
        chefHat.position.set(ch.x, 1.32 + (c.char.body.position.y || 0), ch.z);
        chefHat.scale.setScalar(Math.max(0.01, hk));
        chefHat.rotation.z = Math.sin(e * 6) * 0.05;
      }

      // 토스터 자리: 공 바로 아래 (작은 나무 받침 높이 0.42m)
      const tx = p[0], ty = Math.max(0.02, p[1] - 0.48), tz = p[2];
      if (toaster.g.visible) {
        const tk = back(lin(e, WT_B.stage, WT_B.stage + 0.22));
        toaster.g.position.set(tx, ty, tz);
        toaster.g.rotation.y = f > 0 ? 0.28 * sx : Math.PI - 0.28 * sx;
        if (e >= WT_B.toast && e < WT_B.pop) {
          // 달아오르며 통통 부들부들!
          const heat = lin(e, WT_B.toast, WT_B.pop);
          const wig = Math.sin(e * (36 + 38 * heat));
          const squash = 1 + (0.04 + 0.09 * heat) * Math.sin(e * (22 + 24 * heat));
          toaster.g.scale.set(tk * (2 - squash), tk * squash, tk * (2 - squash));
          toaster.g.position.x = tx + wig * (0.012 + 0.025 * heat);
          toaster.g.rotation.z = wig * (0.04 + 0.08 * heat);
          toaster.lever.position.y = 0.14;
          toaster.glowMat.opacity = 0.25 + 0.75 * heat;
          // 모락모락 김 퐁퐁
          if (e - c.steamT > 0.09) {
            c.steamT = e;
            fx.hit((emit) => emit({ tex: 'puff', n: 2, color: '#fffdf7', size: 0.055, grow: 2.2, life: 0.55, speed: 0.22, up: 0.75, g: -0.35, alpha: 0.58 }), [tx, ty + 0.42, tz], 2);
          }
        } else if (e >= WT_B.pop) {
          // '땡!!' 레버 팍 올라가고 통통 반동
          const pk = spike(e, WT_B.pop, 0.02, 0.25, 1);
          toaster.g.scale.set(tk * (1 - 0.14 * pk), tk * (1 + 0.22 * pk), tk * (1 - 0.14 * pk));
          toaster.g.rotation.z = 0;
          toaster.lever.position.y = 0.28;
          toaster.glowMat.opacity = 0.9 * (1 - lin(e, WT_B.pop, WT_B.pop + 0.35));
        } else {
          // 토스터에 공이 들어가는 구간
          const down = ease(lin(e, WT_B.toast - 0.18, WT_B.toast));
          toaster.g.scale.setScalar(Math.max(0.01, tk));
          toaster.g.rotation.z = 0;
          toaster.lever.position.y = 0.28 - 0.14 * down;
          toaster.glowMat.opacity = 0;
        }
      }

      // 공 & 버터 움직임 (토스터에 쏙 → '땡!' 하늘로 뿅! → 원래 자리에서 스매시!)
      if (onStage) {
        if (e < WT_B.toast) {
          // 반죽 톡톡 → 토스터 안으로 쏙
          const drop = ease(lin(e, WT_B.toast - 0.22, WT_B.toast));
          const pat = Math.abs(Math.sin(e * 18)) * 0.06 * (1 - drop);
          ball.position.set(p[0], p[1] + pat - drop * 0.24, p[2]);
          ball.scale.setScalar(1 - 0.35 * drop);
        } else if (e < WT_B.pop) {
          // 토스터 안에서 구워지는 중
          ball.position.set(tx, ty + 0.26, tz);
          ball.scale.setScalar(0.65);
        } else if (e < WT_B.hit) {
          // '땡!!' 하늘로 포물선 뿅! 튀어 올라 원래 스매시 자리로
          const pk = lin(e, WT_B.pop, WT_B.hit);
          const arc = Math.sin(pk * Math.PI) * 0.56;
          ball.position.set(p[0], ty + 0.36 + (p[1] - (ty + 0.36)) * pk + arc, p[2]);
          ball.scale.setScalar(1.0 + 0.18 * Math.sin(pk * Math.PI));
        } else {
          ball.position.set(p[0], p[1], p[2]);
          ball.scale.setScalar(1);
        }
      } else {
        ball.position.set(p[0], p[1], p[2]);
        ball.scale.setScalar(1);
      }

      // 3D 노란 버터 한 조각: '땡!!' 순간 노릇한 공 위에 사르르 얹혀서 빙글!
      butter.visible = onStage && e >= WT_B.pop && e < ret;
      if (butter.visible) {
        const bk = back(lin(e, WT_B.pop, WT_B.pop + 0.18));
        butter.position.set(ball.position.x, ball.position.y + 0.075, ball.position.z);
        butter.rotation.set(0.18, e * 5.2, 0.12 * Math.sin(e * 9));
        butter.scale.setScalar(Math.max(0.01, bk * (1 - 0.5 * lin(e, WT_B.hit, ret))));
      }

      // 친 사람 팔/몸: 반죽 톡톡 → 기대하며 까딱까딱 → '땡!' 점프 준비 → '팡!' 시원하게 스윙
      if (onStage) {
        if (e < WT_B.toast) {
          c.char.arm.rotation.y = -0.25 + Math.sin(e * 18) * 0.24;
          c.char.body.position.y = Math.abs(Math.sin(e * 9)) * 0.04;
        } else if (e < WT_B.pop) {
          c.char.arm.rotation.y = -0.35 + Math.sin(e * 14) * 0.1;
          c.char.body.position.y = Math.abs(Math.sin(e * 14)) * 0.03;
        } else if (e < WT_B.hit) {
          const rk = ease(lin(e, WT_B.pop, WT_B.hit));
          c.char.arm.rotation.y = -0.35 - 0.65 * rk;
          c.char.body.position.y = 0.08 * Math.sin(rk * Math.PI);
        } else {
          const sw = easeOut(lin(e, WT_B.hit, WT_B.hit + 0.18));
          c.char.arm.rotation.y = -1.0 + 1.55 * sw;
          c.char.body.position.y = 0;
        }
      }

      // 밀가루 & 아침 햇살 가루 둥실둥실
      if (flourPts.visible) {
        const gust = 1 + 2.6 * spike(e, WT_B.hit, 0.02, 0.35, 1);
        for (let i = 0; i < FLOUR; i++) {
          const q = flours[i];
          q.y += q.vy * dt * gust; q.ph += dt * 2.2;
          if (q.y > 2.3) { q.y = 0.05; q.x = rnd(-3.0, 3.0); q.z = rnd(-2.4, 2.4); }
          flourPos[i * 3] = ch.x + q.x + Math.sin(q.ph) * 0.12;
          flourPos[i * 3 + 1] = q.y;
          flourPos[i * 3 + 2] = ch.z + q.z;
        }
        flourGeo.attributes.position.needsUpdate = true;
      }

      // 노릇한 황금 오라
      const popGlow = spike(e, WT_B.pop, 0.02, 0.35, 1);
      const hitGlow = spike(e, WT_B.hit, 0.015, 0.3, 1);
      goldenCore.visible = onStage && e >= WT_B.pop;
      if (goldenCore.visible) {
        goldenCore.position.copy(ball.position);
        goldenCore.scale.setScalar(0.32 + 0.52 * popGlow + 0.6 * hitGlow);
        goldenCore.material.opacity = 0.72 + 0.28 * Math.max(popGlow, hitGlow);
      }

      // '땡!!' 팝업 파티클 (황금 별 + 하얀 김)
      if (e >= WT_B.pop && !c.popped) {
        c.popped = true;
        c.shake = 0.65;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff2b0', size: 0.09, grow: 7.0, life: 0.38, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#ffe566', '#ffb43a'], size: 0.055, grow: 0.5, life: 0.5, speed: 2.6, up: 1.4, g: 3, drag: 2, add: true, spin: 9 });
          emit({ tex: 'puff', n: 8, color: '#fffcf2', size: 0.08, grow: 2.2, life: 0.65, speed: 0.9, up: 0.9, g: -0.2, alpha: 0.7 });
        }, [tx, ty + 0.4, tz], 2);
      }

      // '팡!!' 스매시 순간 밀가루 구름 + 버터 별
      if (e >= WT_B.hit && !c.smashed) {
        c.smashed = true;
        c.shake = 1.45;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fffbe6', size: 0.1, grow: 9.0, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffd452', size: 0.08, grow: 7.2, life: 0.45, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#ffe566', '#ffae38'], size: 0.065, grow: 0.55, life: 0.48, speed: 3.5, up: 0.5, drag: 2.4, add: true, spin: 10 });
          emit({ tex: 'puff', n: 12, color: '#fffaf0', size: 0.11, grow: 2.4, life: 0.72, speed: 1.8, up: 0.45, drag: 2.6, alpha: 0.78 });
        }, p, 2, f);
      }

      eyesOn(c, e >= WT_B.zoom - 0.02 && e < WT_B.stage);
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_B.zoom, WT_B.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      // 민트 오븐 타이머 (0.18~1.92): 바늘이 시계 방향으로 째깍째깍 → '땡!' 직전 부들부들
      if (e >= WT_B.zoom && e < WT_B.pop + 0.25) {
        const inT = back(lin(e, WT_B.zoom, WT_B.zoom + 0.18));
        const outT = 1 - lin(e, WT_B.pop + 0.08, WT_B.pop + 0.25);
        const prog = lin(e, WT_B.zoom, WT_B.pop);
        const deg = -210 * (1 - prog); // 0도(12시 빨간 점)를 향해 돌아감
        const jig = e >= WT_B.toast && e < WT_B.pop ? Math.sin(e * 55) * 6 * lin(e, WT_B.toast, WT_B.pop) : 0;
        const popBump = spike(e, WT_B.pop, 0.02, 0.16, 0.32);
        o.timer.style.opacity = (Math.min(1, inT) * outT).toFixed(2);
        o.timer.style.transform = `scale(${(inT * (1 + popBump)).toFixed(3)}) rotate(${jig.toFixed(1)}deg)`;
        o.hand.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      } else {
        o.timer.style.opacity = '0';
      }

      // 사선 필살기 띠 '🥖 갓 구운 스매시!'
      const b0 = WT_B.stage + 0.08, b1 = WT_B.pop - 0.06;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4.5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // '🔔 땡!!' 팝업 배너
      if (e >= WT_B.pop && e < WT_B.hit + 0.1) {
        const dk = back(lin(e, WT_B.pop, WT_B.pop + 0.16));
        const fade = 1 - lin(e, WT_B.hit - 0.06, WT_B.hit + 0.1);
        o.ding.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.ding.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.55 * dk).toFixed(3)}) rotate(${(-4 + 4 * dk).toFixed(1)}deg)`;
      } else {
        o.ding.style.opacity = '0';
      }

      const hitK = spike(e, WT_B.hit, 0.015, 0.24, 1);
      o.vig.style.opacity = (0.55 * lin(e, WT_B.toast, WT_B.pop) * (1 - lin(e, ret - 0.1, ret)) + 0.45 * hitK).toFixed(2);

      o.flash.style.opacity = Math.max(
        spike(e, WT_B.zoom, 0.01, 0.1, 0.48),
        spike(e, WT_B.stage, 0.04, 0.16, 0.78),
        spike(e, WT_B.pop, 0.015, 0.16, 0.68),
        spike(e, WT_B.hit, 0.015, 0.22, 0.85),
        spike(e, ret, 0.05, 0.2, 0.72),
      ).toFixed(2);

      // '팡!!' 따뜻한 골든 임팩트 프레임 (너무 어둡지 않고 밝고 경쾌하게)
      const cv = getCanvas?.();
      if (cv) {
        let filt = '', sh = '';
        if (e >= WT_B.hit && e < WT_B.hit + 0.055) {
          filt = 'brightness(1.28) contrast(1.45) saturate(1.55)';
          sh = 'scale(1.06) translateY(-1.4vh)';
        } else if (e >= WT_B.hit + 0.055 && e < WT_B.hit + 0.11) {
          filt = 'brightness(1.1) saturate(1.25)';
          sh = 'scale(1.02) translateY(-0.5vh)';
        }
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
        if (sh) { cv.style.transform = sh; c.shifted = true; }
        else if (c.shifted) { cv.style.transform = ''; c.shifted = false; }
      }
    },
  };
}
