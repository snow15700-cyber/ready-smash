// 🌃 전설 스매시 '네온 러시' 컷신 (09시 네온 출근길 모티브). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_N (D = 3.2초, 공 출발 = D, audio.js neon 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 네온 가로 컷인 슬릿 + '› › ›' 깜빡이 띡·띡·띡 + 선글라스 눈빛
//   → 0.48 분홍 노을 네온 고가도로(/smash-bg/neon.webp): 3D 네온 빛 터널 사각 고리 6개 휙휙 · 미니 네온 로드스터 질주 · 하단 사선 띠 '🌃 네온 러시'
//   → 0.96 1차 칼회피 드리프트(거대 네온 '09 출근' 버스 휙!) → 1.42 2차 칼회피 드리프트(분홍 꼬리 네온 오토바이 휙!)
//   → 1.82 네온 부스터 점프! (플레이어·공이 하늘로 뿅!)
//   → 2.18 '⚡ 부스터!!' 네온 신스웨이브 스매시 (분홍·하늘 임팩트 프레임 + 네온 별·고리 팡!)
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품(로드스터·버스·오토바이·터널 고리)은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/neon.webp) 우선
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_N = { zoom: 0.15, stage: 0.48, dodge1: 0.96, dodge2: 1.42, jump: 1.82, hit: 2.18 };
const PIX = 64;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 🚗 3D 귀여운 미니 네온 로드스터 (분홍·보라 본체 + 하늘색 헤드라이트 + 네온 언더글로우 + 바퀴 4개)
function makeRoadster() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#ff42b0', emissive: '#681048', emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.35 });
  const trimMat = new THREE.MeshBasicMaterial({ color: '#42f0ff' });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1b1628', roughness: 0.8 });
  const rimMat = new THREE.MeshBasicMaterial({ color: '#42f0ff' });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#78f0ff', emissive: '#1e88b8', emissiveIntensity: 0.4, roughness: 0.1, transparent: true, opacity: 0.72 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 1.12), bodyMat);
  hull.position.y = 0.2;
  g.add(hull);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.4), bodyMat);
  hood.position.set(0, 0.32, 0.3);
  g.add(hood);
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.04), glassMat);
  shield.position.set(0, 0.38, 0.12); shield.rotation.x = -0.42;
  g.add(shield);
  // 양옆 하늘색 네온 줄 + 앞 헤드라이트
  for (const sx of [-0.35, 0.35]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 1.06), trimMat);
    strip.position.set(sx, 0.16, 0); g.add(strip);
  }
  for (const sx of [-0.22, 0.22]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.03), trimMat);
    hl.position.set(sx, 0.24, 0.56); g.add(hl);
  }
  // 바퀴 4개
  const wGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 14);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.TorusGeometry(0.085, 0.018, 8, 14);
  rGeo.rotateY(Math.PI / 2);
  for (const [wx, wz] of [[-0.35, 0.32], [0.35, 0.32], [-0.35, -0.32], [0.35, -0.32]]) {
    const w = new THREE.Mesh(wGeo, wheelMat); w.position.set(wx, 0.13, wz); g.add(w);
    const r = new THREE.Mesh(rGeo, rimMat); r.position.set(wx + (wx > 0 ? 0.045 : -0.045), 0.13, wz); g.add(r);
  }
  return g;
}

// 🚌 3D 네온 '09 출근' 버스 (gaiden.md 고증: 남색 몸통 + 분홍 앞머리 + 하늘색 네온 2줄 + 초록 바퀴 테)
function makeNeonBus() {
  const g = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: '#1b2048', roughness: 0.4, metalness: 0.2 });
  const pink = new THREE.MeshStandardMaterial({ color: '#ff38a8', emissive: '#b81878', emissiveIntensity: 0.45, roughness: 0.3 });
  const cyan = new THREE.MeshBasicMaterial({ color: '#42f0ff' });
  const green = new THREE.MeshBasicMaterial({ color: '#48ff94' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 2.5), navy);
  body.position.y = 0.68; g.add(body);
  const front = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.55, 0.08), pink);
  front.position.set(0, 0.48, 1.25); g.add(front);
  for (const sx of [-0.47, 0.47]) {
    for (const sy of [0.38, 0.98]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.045, 2.45), cyan);
      st.position.set(sx, sy, 0); g.add(st);
    }
    const low = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 2.45), green);
    low.position.set(sx, 0.2, 0); g.add(low);
  }
  return g;
}

// 🏍️ 3D 분홍 꼬리 네온 오토바이 (gaiden.md 고증: 분홍·보라 카울 + 하늘 전조등 + 초록 바퀴 테 + 분홍 빛 꼬리)
export function makeNeonBike() {
  const g = new THREE.Group();
  const cowl = new THREE.MeshStandardMaterial({ color: '#ff38b8', emissive: '#961268', emissiveIntensity: 0.45, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1a1430', roughness: 0.6 });
  const cyan = new THREE.MeshBasicMaterial({ color: '#42f0ff' });
  const green = new THREE.MeshBasicMaterial({ color: '#48ff94' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.92), cowl);
  body.position.y = 0.38; g.add(body);
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.22), dark);
  shield.position.set(0, 0.58, 0.26); shield.rotation.x = -0.35; g.add(shield);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.05), cyan);
  head.position.set(0, 0.48, 0.47); g.add(head);
  const wGeo = new THREE.TorusGeometry(0.16, 0.045, 8, 16);
  wGeo.rotateY(Math.PI / 2);
  for (const wz of [-0.34, 0.34]) {
    const w = new THREE.Mesh(wGeo, green); w.position.set(0, 0.2, wz); g.add(w);
  }
  // 뒤로 길게 뻗는 분홍 빛 꼬리
  const trail = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 2.6),
    new THREE.MeshBasicMaterial({ color: '#ff38b8', transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  trail.rotation.x = -Math.PI / 2;
  trail.position.set(0, 0.22, -1.7);
  g.add(trail);
  return g;
}

// 🟪 3D 네온 사각 빛 터널 아치
function makeTunnelArch(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
  const W = 3.6, H = 2.6, th = 0.065;
  const top = new THREE.Mesh(new THREE.BoxGeometry(W, th, th), mat); top.position.y = H;
  const left = new THREE.Mesh(new THREE.BoxGeometry(th, H, th), mat); left.position.set(-W / 2, H / 2, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(th, H, th), mat); right.position.set(W / 2, H / 2, 0);
  g.add(top, left, right);
  return g;
}

export function createNeonCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥: 젖은 보라색 네온 아스팔트 + 분홍/하늘 차선
  const floorTex = canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(38,18,68,0.96)');
    gr.addColorStop(0.6, 'rgba(24,12,48,0.9)');
    gr.addColorStop(0.88, 'rgba(18,8,38,0.45)');
    gr.addColorStop(1, 'rgba(18,8,38,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 하늘색 가장자리 실선 + 분홍 중앙 점선
    g.strokeStyle = 'rgba(66,240,255,0.85)'; g.lineWidth = 6;
    for (const x of [96, w - 96]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, w); g.stroke(); }
    g.strokeStyle = 'rgba(255,56,184,0.85)'; g.lineWidth = 5; g.setLineDash([28, 22]);
    for (const x of [m - 64, m + 64]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, w); g.stroke(); }
    g.setLineDash([]);
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  const roadster = makeRoadster();
  grp.add(roadster);
  const bus = makeNeonBus();
  grp.add(bus);
  const bike = makeNeonBike();
  grp.add(bike);

  // 6개 네온 사각 터널 고리 (분홍 ↔ 하늘 교차)
  const arches = Array.from({ length: 6 }, (_, i) => {
    const a = makeTunnelArch(i % 2 ? '#ff38b8' : '#42f0ff');
    grp.add(a);
    return a;
  });

  // 네온 보케 & 디지털 빛 조각 (점 하나 = 그리기 1번)
  const pixPos = new Float32Array(PIX * 3);
  const pixGeo = new THREE.BufferGeometry();
  pixGeo.setAttribute('position', new THREE.BufferAttribute(pixPos, 3));
  const pixPts = new THREE.Points(pixGeo, new THREE.PointsMaterial({ map: fxTex('glow'), color: '#ff70d8', size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
  pixPts.frustumCulled = false;
  grp.add(pixPts);
  const pixs = [];
  for (let i = 0; i < PIX; i++) pixs.push({ x: rnd(-3.2, 3.2), y: rnd(0.1, 2.3), z: rnd(-3.5, 3.5), v: rnd(3.2, 5.8), ph: rnd(0, 6.28) });

  const neonCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ff42c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(neonCore);

  // 가로 컷인 동안 네온 선글라스 눈매 덧그림
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#ffe8f5'; g.fillRect(0, 0, 512, 512);
    g.translate(0, 48);
    // 사이버 네온 선글라스 바이저!
    const vg = g.createLinearGradient(70, 175, 442, 245);
    vg.addColorStop(0, '#ff38b8'); vg.addColorStop(0.5, '#301458'); vg.addColorStop(1, '#42f0ff');
    g.fillStyle = vg; g.strokeStyle = '#ffffff'; g.lineWidth = 8;
    g.beginPath(); g.roundRect(76, 174, 360, 76, 26); g.fill(); g.stroke();
    // 사선 네온 하이라이트
    g.fillStyle = 'rgba(255,255,255,0.68)';
    g.beginPath(); g.moveTo(132, 180); g.lineTo(176, 180); g.lineTo(148, 244); g.lineTo(104, 244); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(318, 180); g.lineTo(344, 180); g.lineTo(316, 244); g.lineTo(290, 244); g.closePath(); g.fill();
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/neon.webp) 우선 로드 ──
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
    img.src = '/smash-bg/neon.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#160830'); sky.addColorStop(0.48, '#6e1b6c'); sky.addColorStop(0.64, '#ff5c98'); sky.addColorStop(1, '#1c0c38');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      const sun = g.createLinearGradient(0, h * 0.24, 0, h * 0.62);
      sun.addColorStop(0, '#ffe066'); sun.addColorStop(1, '#ff3898');
      g.fillStyle = sun; g.beginPath(); g.arc(w / 2, h * 0.45, 115, 0, Math.PI * 2); g.fill();
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#240c44');

  // ── 화면 위 2D: 네온 영화 띠 · 가로 컷인 + '› › ›' 깜빡이 · 하단 사선 띠 '🌃 네온 러시' · '⚡ 부스터!!' ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-neon';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:8.5vh;background:#100622;border-bottom:.3vh solid #42f0ff;transform-origin:top;box-shadow:0 2px 22px rgba(66,240,255,.45)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:8.5vh;background:#100622;border-top:.3vh solid #ff38b8;transform-origin:bottom;box-shadow:0 -2px 22px rgba(255,56,184,.45)"></div>
      </div>
      <!-- 네온 가로 컷인 슬릿 + '› › ›' 차선 변경 깜빡이 (0.15~0.48) -->
      <div class="slit" style="position:absolute;inset:0;opacity:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:30vh;background:linear-gradient(180deg,#0e0520 84%,#ff38b8 97%,#42f0ff 100%);box-shadow:0 8px 28px rgba(255,56,184,.55)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:30vh;background:linear-gradient(0deg,#0e0520 84%,#42f0ff 97%,#ff38b8 100%);box-shadow:0 -8px 28px rgba(66,240,255,.55)"></div>
        <div class="blinks" style="position:absolute;right:7vw;top:50%;transform:translateY(-50%);font-size:min(8vh,11vw);color:#42f0ff;letter-spacing:.12em;text-shadow:0 0 18px #42f0ff,0 0 36px #ff38b8">› › ›</div>
      </div>
      <!-- 하단 사선 필살기 띠 '🌃 네온 러시' (분홍→보라→하늘 네온 카드 감성) -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:72%;height:15vh;transform:rotate(-3.5deg);display:flex;align-items:center;justify-content:center;gap:2vh;background:linear-gradient(90deg,transparent 4%,#160730 15%,#a61c88 42%,#2898d8 60%,#160730 85%,transparent 96%);border-top:.5vh solid #42f0ff;border-bottom:.45vh solid #ff38b8;box-shadow:0 12px 40px rgba(20,4,48,.7),0 0 28px rgba(255,56,184,.45);opacity:0">
        <div style="width:7vh;height:7vh;border-radius:50%;border:.4vh solid #42f0ff;background:radial-gradient(circle,#ff66c8,#361268);display:flex;align-items:center;justify-content:center;font-size:4vh;box-shadow:0 0 22px rgba(66,240,255,.95);flex-shrink:0">🌃</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(6.4vh,9vw);color:#ffffff;letter-spacing:.08em;line-height:1;text-shadow:0 .42vh 0 #2b094e,0 0 2.2vh #ff38b8,0 0 3.6vh #42f0ff;white-space:nowrap">네온 러시</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.4vh,3.6vw);color:#b8f7ff;margin-top:.35vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 8px rgba(10,4,30,.9)"></div>
        </div>
      </div>
      <!-- '› › › 칼회피!' / '⚡ 부스터!!' 네온 팝업 -->
      <div class="sfx" style="position:absolute;left:50%;top:22%;transform:translate(-50%,-50%) scale(0.5);opacity:0;padding:.9vh 3.4vh;border-radius:999px;background:linear-gradient(135deg,#240a48,#681478);border:.45vh solid #42f0ff;box-shadow:0 0 28px rgba(66,240,255,.85),0 0 42px rgba(255,56,184,.65)">
        <span class="sfxt" style="font-size:min(5.2vh,7.8vw);color:#ffffff;text-shadow:0 0 12px #42f0ff;white-space:nowrap">› › › 칼회피!</span>
      </div>
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 24vh rgba(255,46,178,.58);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#ffe4fb;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.slit = ui.querySelector('.slit');
    ui.blinks = ui.querySelector('.blinks');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.sfx = ui.querySelector('.sfx');
    ui.sfxt = ui.querySelector('.sfxt');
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
    if (e < WT_N.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_N.stage) { // 가로 네온 선글라스 컷인
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.84; tA.x += sx * 0.03; tA.y += 0.02;
      const fov = 36 - 19 * easeOut(lin(e, WT_N.zoom, WT_N.zoom + 0.07)) - 1.5 * lin(e, WT_N.zoom + 0.07, WT_N.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_N.jump) { // 네온 고속도로 앞 대각선에서 로드스터 칼회피 드리프트 + 버스/오토바이를 한눈에!
      const k = ease(lin(e, WT_N.stage, WT_N.jump));
      const beatPulse = Math.pow(Math.max(0, Math.sin(e * Math.PI * 3.77)), 4) * 2.2; // 113 BPM 느낌 박자 둥!
      const tilt = (e >= WT_N.dodge2 ? -0.06 : e >= WT_N.dodge1 ? 0.06 : 0) * sx;
      camera.up.set(tilt, 1, 0).normalize();
      tA.set(ch.x + sx * (1.35 - 0.3 * k), 0.72 + 0.14 * k, ch.z + f * (2.35 - 0.35 * k));
      tB.set(ch.x, 0.62, ch.z);
      setCam(tA, tB, 46 - 4 * k - beatPulse, 1);
    } else if (e < ret) { // 네온 부스터 점프 → '⚡ 부스터!!' 스매시!
      const k = ease(lin(e, WT_N.jump, ret));
      const bump = spike(e, WT_N.hit, 0.015, 0.26, 1);
      camera.up.set(0, 1, 0);
      const lx = ch.x * 0.35 + p[0] * 0.65, ly = 0.9 * 0.35 + (p[1] + 0.14) * 0.65, lz = ch.z * 0.35 + p[2] * 0.65;
      tA.set(lx + sx * (1.28 - 0.34 * k), ly - 0.14 + 0.12 * k + 0.14 * bump, lz + f * (1.65 - 0.25 * k + 0.24 * bump));
      setCam(tA, tB.set(lx, ly + 0.1 * bump, lz), 44 - 7 * k - 6 * bump, 1);
    } else { // 탁구대로 복귀 (D-0.3 완전 원복)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.08;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.08;
    }
    c.shake *= 0.83;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); }, // light = 그림 파일만 받기 (🎒 matchPrep 카운트다운 중) · 아니면 그림까지 준비해서 돌려줌
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.d1 = false; c.d2 = false; c.jumped = false; c.smashed = false;
      c.shake = 0; c.shifted = false; c.filtered = false;
      for (const q of pixs) { q.x = rnd(-3.2, 3.2); q.y = rnd(0.1, 2.3); q.z = rnd(-3.5, 3.5); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= WT_N.stage && e < ret;
      c.ballRef = ball;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        stageShow.add(topOf(c.char.group));
        stageShow.add(topOf(ball));
        stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.05 + 0.14 * lin(e, WT_N.stage, ret), 0.05 * Math.sin(e * 1.2), -0.03);
        stageLight.sky.set('#ff8ae0'); stageLight.ground.set('#2a1252'); stageLight.hi = 1.65;
        stageLight.sun.set('#66f0ff'); stageLight.si = 2.5;
        stageLight.sunPos.set(ch.x - sx * 1.2, 3.5, ch.z + f * 3.0); stageLight.sunAt.set(ch.x, 0.7, ch.z);
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;

      floor.visible = pixPts.visible = roadster.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);

      // 🟪 네온 터널 사각 아치 6개가 박자에 맞춰 앞으로 휙휙 다가옴!
      arches.forEach((a, i) => {
        a.visible = onStage;
        if (onStage) {
          const zOff = ((e * 7.5 + i * 1.45) % 8.7) - 3.2;
          a.position.set(ch.x, 0, ch.z + f * (2.6 - zOff));
        }
      });

      // 🚗 미니 네온 로드스터: 플레이어 발밑에서 칼회피 드리프트!
      const lane = ease(lin(e, WT_N.dodge1 - 0.12, WT_N.dodge1 + 0.16)) * -0.58 * sx
        + ease(lin(e, WT_N.dodge2 - 0.12, WT_N.dodge2 + 0.16)) * 1.12 * sx
        - ease(lin(e, WT_N.jump, WT_N.jump + 0.25)) * 0.54 * sx;
      const steer = (spike(e, WT_N.dodge1, 0.1, 0.18, -0.35) + spike(e, WT_N.dodge2, 0.1, 0.18, 0.35)) * sx;
      if (roadster.visible) {
        const dropOut = lin(e, WT_N.jump + 0.1, WT_N.hit);
        roadster.position.set(ch.x + lane, 0.02 - 0.12 * dropOut, ch.z - f * dropOut * 1.2);
        roadster.rotation.set(0, (f > 0 ? 0 : Math.PI) + steer, steer * 0.55);
        roadster.scale.setScalar(Math.max(0.01, 1.18 * (1 - 0.6 * dropOut)));
      }

      // 🚌 거대 네온 '09 출근' 버스 (dodge1 순간 반대 차선으로 휙—!)
      const bU = lin(e, WT_N.dodge1 - 0.36, WT_N.dodge1 + 0.38);
      bus.visible = onStage && bU > 0.01 && bU < 0.99;
      if (bus.visible) {
        bus.position.set(ch.x + sx * 0.82, 0.02, ch.z + f * (5.2 - 10.4 * bU));
        bus.rotation.y = f > 0 ? Math.PI : 0;
      }

      // 🏍️ 분홍 꼬리 네온 오토바이 (dodge2 순간 반대 차선으로 휙—!)
      const kU = lin(e, WT_N.dodge2 - 0.32, WT_N.dodge2 + 0.34);
      bike.visible = onStage && kU > 0.01 && kU < 0.99;
      if (bike.visible) {
        bike.position.set(ch.x - sx * 0.85, 0.02, ch.z + f * (4.8 - 9.6 * kU));
        bike.rotation.set(0, f > 0 ? Math.PI : 0, sx * 0.24);
      }

      // 친 사람 & 공: 로드스터 위 드리프트 → 1.82 부스터 점프! → 2.18 '⚡ 부스터!!' 스매시
      if (onStage) {
        ball.visible = true;
        if (e < WT_N.jump) {
          c.char.body.position.y = 0.22 + Math.abs(Math.sin(e * 12)) * 0.03;
          c.char.arm.rotation.y = -0.35 + steer * 0.8;
          ball.position.set(ch.x + lane, 0.72 + Math.sin(e * 12) * 0.05, ch.z + f * 0.65);
        } else if (e < WT_N.hit) {
          const jk = lin(e, WT_N.jump, WT_N.hit);
          c.char.body.position.y = 0.22 + 0.32 * Math.sin(jk * Math.PI);
          c.char.arm.rotation.y = -0.35 - 0.8 * ease(jk);
          ball.position.set(
            ch.x + (p[0] - ch.x) * jk,
            0.78 + (p[1] - 0.78) * jk + Math.sin(jk * Math.PI) * 0.56,
            ch.z + f * 0.65 + (p[2] - (ch.z + f * 0.65)) * jk,
          );
        } else {
          const sw = easeOut(lin(e, WT_N.hit, WT_N.hit + 0.16));
          c.char.body.position.y = 0;
          c.char.arm.rotation.y = -1.15 + 1.82 * sw;
          ball.position.set(p[0], p[1], p[2]);
        }
      } else {
        ball.position.set(p[0], p[1], p[2]);
      }

      // 네온 빛 조각 흐름
      if (pixPts.visible) {
        const gust = 1 + 2.5 * spike(e, WT_N.hit, 0.02, 0.35, 1);
        for (let i = 0; i < PIX; i++) {
          const q = pixs[i];
          q.z -= f * q.v * dt * gust;
          if (Math.abs(q.z) > 3.8) { q.z = f * rnd(2.2, 3.6); q.x = rnd(-3.2, 3.2); q.y = rnd(0.1, 2.3); }
          pixPos[i * 3] = ch.x + q.x; pixPos[i * 3 + 1] = q.y; pixPos[i * 3 + 2] = ch.z + q.z;
        }
        pixGeo.attributes.position.needsUpdate = true;
      }

      const hitGlow = spike(e, WT_N.hit, 0.015, 0.3, 1);
      neonCore.visible = onStage;
      if (neonCore.visible) {
        neonCore.position.copy(ball.position);
        neonCore.scale.setScalar(0.32 + 0.25 * lin(e, WT_N.jump, WT_N.hit) + 0.68 * hitGlow);
        neonCore.material.opacity = 0.78 + 0.22 * hitGlow;
      }

      // 칼회피 불티 & 부스터 스매시 폭발
      const spark = () => fx.hit((emit) => {
        emit({ tex: 'star4', n: 10, color: ['#ffffff', '#42f0ff', '#ff38b8'], size: 0.05, grow: 0.45, life: 0.4, speed: 2.8, up: 0.6, drag: 2.4, add: true, spin: 10 });
      }, [ch.x + lane, 0.22, ch.z], 2);

      if (e >= WT_N.dodge1 && !c.d1) { c.d1 = true; c.shake = 0.45; spark(); }
      if (e >= WT_N.dodge2 && !c.d2) { c.d2 = true; c.shake = 0.55; spark(); }
      if (e >= WT_N.jump && !c.jumped) {
        c.jumped = true; c.shake = 0.6;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#42f0ff', size: 0.1, grow: 7.0, life: 0.36, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff38b8', size: 0.08, grow: 5.5, life: 0.42, speed: 0, up: 0, add: true, wait: 0.03 });
        }, [ch.x, 0.25, ch.z], 2);
      }
      if (e >= WT_N.hit && !c.smashed) {
        c.smashed = true; c.shake = 1.7;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.5, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff38b8', size: 0.085, grow: 7.5, life: 0.46, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#42f0ff', size: 0.075, grow: 6.5, life: 0.52, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#42f0ff', '#ff38b8', '#ffe566'], size: 0.068, grow: 0.55, life: 0.48, speed: 3.8, up: 0.5, drag: 2.3, add: true, spin: 10 });
        }, p, 2, f);
      }

      eyesOn(c, e >= WT_N.zoom - 0.02 && e < WT_N.stage);
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_N.zoom, WT_N.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      // 가로 네온 슬릿 + 깜빡이는 '› › ›'
      const sk = easeOut(lin(e, WT_N.zoom, WT_N.zoom + 0.07)) * (1 - lin(e, WT_N.stage - 0.04, WT_N.stage));
      o.slit.style.opacity = (e >= WT_N.zoom && e < WT_N.stage ? sk : 0).toFixed(2);
      if (e >= WT_N.zoom && e < WT_N.stage) {
        const blink = Math.floor((e - WT_N.zoom) * 14) % 2 === 0 ? 1 : 0.35;
        o.blinks.style.opacity = blink + '';
      }

      // 하단 사선 필살기 띠 '🌃 네온 러시'
      const b0 = WT_N.stage + 0.06, b1 = WT_N.jump - 0.02;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-3.5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // 팝업: 1.42 '› › › 칼회피!' → 2.18 '⚡ 부스터!!'
      if (e >= WT_N.dodge2 && e < WT_N.jump + 0.04) {
        o.sfxt.textContent = '› › › 칼회피!';
        const dk = back(lin(e, WT_N.dodge2, WT_N.dodge2 + 0.14));
        const fade = 1 - lin(e, WT_N.jump - 0.1, WT_N.jump + 0.04);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.5 * dk).toFixed(3)}) rotate(-3deg)`;
      } else if (e >= WT_N.hit && e < ret) {
        o.sfxt.textContent = '⚡ 부스터!!';
        const dk = back(lin(e, WT_N.hit, WT_N.hit + 0.12));
        const fade = 1 - lin(e, ret - 0.16, ret);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.65 + 0.55 * dk).toFixed(3)}) rotate(3deg)`;
      } else {
        o.sfx.style.opacity = '0';
      }

      const hitK = spike(e, WT_N.hit, 0.015, 0.24, 1);
      o.vig.style.opacity = (0.48 * lin(e, WT_N.dodge1, WT_N.hit) * (1 - lin(e, ret - 0.1, ret)) + 0.52 * hitK).toFixed(2);

      o.flash.style.opacity = Math.max(
        spike(e, WT_N.zoom, 0.01, 0.1, 0.5),
        spike(e, WT_N.stage, 0.04, 0.16, 0.8),
        spike(e, WT_N.jump, 0.015, 0.14, 0.58),
        spike(e, WT_N.hit, 0.015, 0.24, 0.9),
        spike(e, ret, 0.05, 0.2, 0.72),
      ).toFixed(2);

      // '⚡ 부스터!!' 사이버 네온 임팩트 프레임
      const cv = getCanvas?.();
      if (cv) {
        let filt = '', sh = '';
        if (e >= WT_N.hit && e < WT_N.hit + 0.055) {
          filt = 'contrast(2.1) saturate(2.3) hue-rotate(-18deg)';
          sh = 'scale(1.07) translateY(-1.6vh)';
        } else if (e >= WT_N.hit + 0.055 && e < WT_N.hit + 0.115) {
          filt = 'contrast(1.4) saturate(1.7)';
          sh = 'scale(1.025) translateY(-0.5vh)';
        }
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
        if (sh) { cv.style.transform = sh; c.shifted = true; }
        else if (c.shifted) { cv.style.transform = ''; c.shifted = false; }
      }
    },
  };
}
