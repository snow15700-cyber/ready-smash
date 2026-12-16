// 🤠 전설 스매시 '하이눈 매그넘' 컷신 (사격감·빨간 조준선 락온 강화판). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_W (D = 3.2초, 공 출발 = D, audio.js western 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 서부 영화식 가로 눈 컷인(좁은 슬릿 + 찡그린 카우보이 눈) → 0.22 스냅 줌
//   → 0.55 한낮의 사막 협곡 무대(/smash-bg/western.webp): 로우·더치 앵글 · 허리춤 까딱까딱 · 모래바람 · 3D 회전초 · 보안관 '★' 사선 타이틀 띠
//   → 1.55 정오의 종 '뎅~' → 건스핀 뽑아 겨누기 + 화면 가득 좁혀지는 강렬한 '빨간 조준선(LOCK ON)' + 빨간 레이저 조준선
//   → 1.95 '탕!!' 흑백/세피아 임팩트 프레임 + 거대한 총구 섬광 + 총구→공 고속 탄환 광선 + 탄피 튐 + 강한 반동(리코일)
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 총알처럼 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/western.webp) 우선 · 조준선/컷인/섬광은 CSS+SVG
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_W = { zoom: 0.15, snap: 0.22, stage: 0.55, bell: 1.55, shot: 1.95 };
const DUST = 60;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 3D 총구 십자 섬광(Muzzle Flash) 텍스처
function muzzleTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,245,1)');
    gr.addColorStop(0.24, 'rgba(255,220,95,0.95)');
    gr.addColorStop(0.58, 'rgba(255,90,25,0.55)');
    gr.addColorStop(1, 'rgba(255,50,15,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = '#fffbe0';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? 124 : 86;
      const th = i % 2 === 0 ? 19 : 11;
      g.save(); g.translate(m, m); g.rotate(a);
      g.beginPath(); g.moveTo(0, -th); g.lineTo(len, 0); g.lineTo(0, th); g.closePath(); g.fill();
      g.restore();
    }
  });
}

// 3D 회전초(Tumbleweed)
function makeTumbleweed() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#a87846', roughness: 0.95, flatShading: true });
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), new THREE.MeshStandardMaterial({ color: '#8f6236', wireframe: true, roughness: 0.9 }));
  const inner = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), mat);
  inner.scale.set(1.1, 0.85, 0.95);
  g.add(wire, inner);
  return g;
}

export function createWesternCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 땅: 갈라진 사막 흙바닥
  const floorTex = canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(196,128,68,0.96)');
    gr.addColorStop(0.55, 'rgba(154,90,46,0.88)');
    gr.addColorStop(0.86, 'rgba(112,58,32,0.45)');
    gr.addColorStop(1, 'rgba(90,45,25,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(72,34,16,0.45)'; g.lineWidth = 2.5;
    for (let i = 0; i < 24; i++) {
      let x = rnd(80, w - 80), y = rnd(80, w - 80);
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rnd(-34, 34); y += rnd(-34, 34); g.lineTo(x, y); }
      g.stroke();
    }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.0, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  const tumble = makeTumbleweed();
  grp.add(tumble);

  // 모래바람 알갱이 (점 하나 = 그리기 한 번)
  const dustPos = new Float32Array(DUST * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: fxTex('puff'), color: '#f2c98a', size: 0.14, transparent: true, depthWrite: false, opacity: 0.45 }));
  dustPts.frustumCulled = false;
  grp.add(dustPts);
  const dusts = [];
  for (let i = 0; i < DUST; i++) dusts.push({ x: rnd(-3.6, 3.6), y: rnd(0.05, 1.8), z: rnd(-2.6, 2.6), v: rnd(1.0, 2.4), ph: rnd(0, 6) });

  // 총구 섬광(Muzzle Flash) + 공 탄환 오라
  const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: muzzleTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(muzzle);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ff5228', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(core);

  // 🎯 3D 빨간 조준선(크로스헤어) 링 — 공 위에서 강렬하게 좁혀지며 락온!
  const scopeTex = canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    // 외곽 빨간 원 + 눈금
    g.strokeStyle = 'rgba(255,34,48,0.98)'; g.lineWidth = 7;
    g.beginPath(); g.arc(m, m, m * 0.74, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,140,140,0.85)'; g.lineWidth = 3;
    g.beginPath(); g.arc(m, m, m * 0.46, 0, Math.PI * 2); g.stroke();
    // 4방향 십자선
    g.strokeStyle = '#ff2230'; g.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.beginPath(); g.moveTo(m + Math.cos(a) * m * 0.24, m + Math.sin(a) * m * 0.24);
      g.lineTo(m + Math.cos(a) * m * 0.96, m + Math.sin(a) * m * 0.96); g.stroke();
    }
    // 가운데 빨간 락온 점
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff1a2a'; g.lineWidth = 4; g.stroke();
  });
  const scope = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.82), new THREE.MeshBasicMaterial({ map: scopeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  grp.add(scope);

  // 🔴 캐릭터 손(총구) → 공으로 이어지는 빨간 레이저 조준선 & '탕!' 순간 고속 탄환 광선
  const beamGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1, true);
  beamGeo.rotateX(Math.PI / 2); // Z축 방향
  const laserMat = new THREE.MeshBasicMaterial({ color: '#ff2230', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const laser = new THREE.Mesh(beamGeo, laserMat);
  grp.add(laser);
  const tracerGeo = new THREE.CylinderGeometry(0.036, 0.016, 1, 6, 1, true);
  tracerGeo.rotateX(Math.PI / 2);
  const tracerMat = new THREE.MeshBasicMaterial({ color: '#fff4b8', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const tracer = new THREE.Mesh(tracerGeo, tracerMat);
  grp.add(tracer);

  // 🟡 황동 탄피(Shell Casing): '탕!' 순간 옆으로 핑- 튀어 오르며 회전!
  const casing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.055, 8),
    new THREE.MeshStandardMaterial({ color: '#ffd254', metalness: 0.75, roughness: 0.25, emissive: '#a86410', emissiveIntensity: 0.35 }),
  );
  grp.add(casing);

  // 🔍 가로 눈 컷인 동안 얼굴에 '찡그린 서부 카우보이 눈매' 덧그림
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f5e8d6'; g.fillRect(0, 0, 512, 512);
    const sh = g.createLinearGradient(0, 110, 0, 232);
    sh.addColorStop(0, 'rgba(42,18,8,0.68)'); sh.addColorStop(1, 'rgba(42,18,8,0)');
    g.fillStyle = sh; g.fillRect(0, 110, 512, 122);
    g.translate(0, 48);
    for (const [x, d] of [[156, 1], [356, -1]]) {
      g.fillStyle = '#1d100a';
      g.beginPath(); g.moveTo(x - 58 * d, 198); g.lineTo(x + 52 * d, 206); g.quadraticCurveTo(x, 224, x - 58 * d, 198); g.fill();
      g.fillStyle = '#ff3628'; // 강렬한 붉은 데드아이 눈빛
      g.beginPath(); g.arc(x - 2 * d, 207, 9.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x + 2 * d, 205, 4, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#24120a'; g.lineWidth = 16; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 60 * d, 174); g.lineTo(x + 54 * d, 184); g.stroke();
    }
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/western.webp) 우선 로드 ──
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
    img.src = '/smash-bg/western.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#4a6a8a'); sky.addColorStop(0.42, '#d8a66a'); sky.addColorStop(0.7, '#f5c77e'); sky.addColorStop(1, '#c8783c');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      const sun = g.createRadialGradient(w * 0.36, h * 0.22, 10, w * 0.36, h * 0.22, 220);
      sun.addColorStop(0, 'rgba(255,252,230,1)'); sun.addColorStop(0.3, 'rgba(255,215,120,0.55)'); sun.addColorStop(1, 'rgba(255,180,80,0)');
      g.fillStyle = sun; g.fillRect(0, 0, w, h);
      g.fillStyle = '#8f4024'; g.fillRect(w * 0.1, h * 0.38, w * 0.16, h * 0.35); g.fillRect(w * 0.72, h * 0.3, w * 0.18, h * 0.42);
      g.fillStyle = '#c47438'; g.fillRect(0, h * 0.66, w, h * 0.34);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#c8783c');

  // ── 화면 위 2D: 영화 띠 · 가로 눈 슬릿 · 보안관 '★' 사선 띠 · 강렬한 빨간 스나이퍼 조준선(LOCK ON) · '탕!' 총구 섬광 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-western';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#120804;transform-origin:top;box-shadow:0 2px 18px rgba(0,0,0,.6)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#120804;transform-origin:bottom;box-shadow:0 -2px 18px rgba(0,0,0,.6)"></div>
      </div>
      <!-- 서부 영화식 가로 눈 컷인 슬릿 (0.15~0.55) -->
      <div class="slit" style="position:absolute;inset:0;opacity:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:31vh;background:linear-gradient(180deg,#0f0603 86%,#cc2626 97%,#ffe4a8 100%);box-shadow:0 8px 28px rgba(0,0,0,.8)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:31vh;background:linear-gradient(0deg,#0f0603 86%,#cc2626 97%,#ffe4a8 100%);box-shadow:0 -8px 28px rgba(0,0,0,.8)"></div>
      </div>
      <!-- 보안관 별 배지 '★' + 사선 필살기 띠 -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:62%;height:18vh;transform:rotate(-5deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#220e05 16%,#7a3610 42%,#c96a1c 54%,#220e05 84%,transparent 96%);border-top:.55vh solid #ffe9a8;border-bottom:.35vh solid #ff4030;box-shadow:0 12px 44px rgba(30,10,0,.7);opacity:0">
        <div style="width:7.6vh;height:7.6vh;border-radius:50%;border:.45vh solid #ffe38a;background:radial-gradient(circle,#ffd452,#a85210);color:#2b1104;display:flex;align-items:center;justify-content:center;font-size:4.4vh;box-shadow:0 0 22px rgba(255,180,60,.9),inset 0 0 8px rgba(255,255,220,.6);flex-shrink:0">★</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.8vh,10.5vw);color:#fff9e6;letter-spacing:.1em;line-height:1;text-shadow:0 .5vh 0 #381404,0 0 2.4vh rgba(255,175,50,.95);white-space:nowrap">하이눈 매그넘</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#ffe4a8;margin-top:.4vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.85)"></div>
        </div>
      </div>
      <!-- 🎯 2D 빨간 데드아이 조준선 (1.55~2.08: 크게 들어와 찰칵! 락온 → '탕!' 폭발) -->
      <svg class="ret" viewBox="0 0 200 200" style="position:absolute;left:50%;top:50%;width:52vh;height:52vh;margin:-26vh 0 0 -26vh;opacity:0;filter:drop-shadow(0 0 6px #ff1a2a) drop-shadow(0 0 14px rgba(255,20,30,.7))">
        <circle cx="100" cy="100" r="76" fill="none" stroke="#ff2030" stroke-width="3.5" stroke-dasharray="28 12"/>
        <circle cx="100" cy="100" r="46" fill="none" stroke="#ff5a5a" stroke-width="2"/>
        <line x1="100" y1="6" x2="100" y2="62" stroke="#ff2030" stroke-width="4" stroke-linecap="round"/>
        <line x1="100" y1="138" x2="100" y2="194" stroke="#ff2030" stroke-width="4" stroke-linecap="round"/>
        <line x1="6" y1="100" x2="62" y2="100" stroke="#ff2030" stroke-width="4" stroke-linecap="round"/>
        <line x1="138" y1="100" x2="194" y2="100" stroke="#ff2030" stroke-width="4" stroke-linecap="round"/>
        <!-- 빨간 X 락온 마크 -->
        <g class="lockx" stroke="#ffffff" stroke-width="4" stroke-linecap="round" style="opacity:0">
          <line x1="82" y1="82" x2="118" y2="118"/><line x1="118" y1="82" x2="82" y2="118"/>
        </g>
        <circle cx="100" cy="100" r="5" fill="#ff1a2a" stroke="#ffffff" stroke-width="2"/>
      </svg>
      <!-- '탕!' 순간 2D 총구 십자 섬광 & 붉은 비네트 -->
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 22vh rgba(185,22,22,.78);opacity:0"></div>
      <div class="bang" style="position:absolute;left:50%;top:50%;width:120vh;height:120vh;margin:-60vh 0 0 -60vh;opacity:0;background:radial-gradient(circle,rgba(255,255,245,.98) 0%,rgba(255,205,70,.8) 16%,rgba(255,70,25,.32) 42%,transparent 66%)"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff6dc;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.slit = ui.querySelector('.slit');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    ui.ret = ui.querySelector('.ret');
    ui.lockx = ui.querySelector('.lockx');
    ui.vig = ui.querySelector('.vig');
    ui.bang = ui.querySelector('.bang');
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
  }

  const head = (c, out) => out.set(c.char.group.position.x, 1.17, c.char.group.position.z);

  function camera_(c, e, D, ret) {
    const { f, sx, p } = c;
    const ch = c.char.group.position;
    if (e < WT_W.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_W.stage) { // 서부 영화식 가로 눈 클로즈업
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.84; tA.x += sx * 0.03; tA.y += 0.02;
      const fov = e < WT_W.snap ? 36 : 36 - 21 * easeOut(lin(e, WT_W.snap, WT_W.snap + 0.06)) - 1.5 * lin(e, WT_W.snap + 0.06, WT_W.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_W.bell) { // 한낮의 사막 결투: 낮은 옆 아래에서 올려다봄
      const k = ease(lin(e, WT_W.stage, WT_W.bell));
      camera.up.set(sx * (0.07 - 0.03 * k), 1, 0).normalize();
      tA.set(ch.x + sx * (2.3 - 0.65 * k), 0.34 + 0.16 * k, ch.z - f * (1.25 - 0.45 * k));
      tB.set(ch.x + sx * 0.12, 0.82, ch.z + f * 0.35);
      setCam(tA, tB, 42 - 7 * k, 1);
    } else if (e < ret) { // 종 '뎅' → 겨누기 + 빨간 조준선 락온 → '탕!' 강한 총구 반동(리코일)
      const k = ease(lin(e, WT_W.bell, ret));
      const recoil = spike(e, WT_W.shot, 0.012, 0.28, 1);
      camera.up.set(sx * (-0.05 * (1 - k)), 1, 0).normalize();
      const lx = ch.x * 0.32 + p[0] * 0.68, ly = 0.88 * 0.32 + p[1] * 0.68, lz = ch.z * 0.32 + p[2] * 0.68;
      // '탕!' 순간 카메라가 뒤로 확 밀리며 위로 들리는 반동
      tA.set(lx + sx * (0.95 - 0.32 * k), ly - 0.12 + 0.08 * k + 0.18 * recoil, lz + f * (1.68 - 0.38 * k + 0.28 * recoil));
      setCam(tA, tB.set(lx, ly + 0.14 * recoil, lz), 44 - 9 * k - 6.5 * recoil, 1);
    } else { // 탁구대로 돌아옴 (출발 0.3초 전 완전 복구)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.085;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.085;
    }
    c.shake *= 0.82;
  }

  return {
    preload(light) { if (light) tryLoadExtBg(); else return getBg(); }, // light = 그림 파일만 받기 (🎒 matchPrep 카운트다운 중) · 아니면 그림까지 준비해서 돌려줌
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.belled = false; c.fired = false; c.shake = 0; c.shifted = false; c.filtered = false;
      for (const q of dusts) { q.x = rnd(-3.6, 3.6); q.y = rnd(0.05, 1.8); q.z = rnd(-2.6, 2.6); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= WT_W.stage && e < ret;
      grp.visible = true;

      if (onStage && c.cam) {
        stageShow.clear();
        stageShow.add(topOf(c.char.group));
        stageShow.add(topOf(ball));
        stageShow.add(root);
        const bg = getBg();
        if (bg) fitBg(bg, 1.04 + 0.12 * lin(e, WT_W.stage, ret), 0.08 * Math.sin(e * 0.5), -0.05);
        stageLight.sky.set('#ffe4b8'); stageLight.ground.set('#a85828'); stageLight.hi = 1.65;
        stageLight.sun.set('#ffd27a'); stageLight.si = 2.9;
        stageLight.sunPos.set(ch.x - sx * 1.2, 3.2, ch.z + f * 3.5); stageLight.sunAt.set(ch.x, 0.8, ch.z);
        c.stage = { bg: bg || fallbackBg, show: stageShow, light: stageLight };
      } else c.stage = null;

      floor.visible = dustPts.visible = tumble.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);

      if (tumble.visible) {
        const tk = lin(e, WT_W.stage, ret);
        tumble.position.set(ch.x + sx * (2.4 - 4.8 * tk), 0.18 + Math.abs(Math.sin(e * 6.5)) * 0.14, ch.z + f * 0.65);
        tumble.rotation.z = sx * e * 7.5;
        tumble.rotation.x = e * 2.2;
      }

      if (dustPts.visible) {
        const gust = 1 + 3.2 * spike(e, WT_W.shot, 0.02, 0.45, 1);
        for (let i = 0; i < DUST; i++) {
          const q = dusts[i];
          q.x += sx * -q.v * dt * gust; q.ph += dt * 2.5;
          if (Math.abs(q.x) > 3.8) { q.x = sx * rnd(2.8, 3.7); q.y = rnd(0.05, 1.8); q.z = rnd(-2.6, 2.6); }
          dustPos[i * 3] = ch.x + q.x; dustPos[i * 3 + 1] = q.y + Math.sin(q.ph) * 0.08; dustPos[i * 3 + 2] = ch.z + q.z;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }

      // 친 사람 손/팔: 허리춤 까딱 → 종 '뎅' 후 건스핀 뽑아 정면 조준 → '탕!' 강한 팔 반동(위로 확 튕김)
      if (onStage) {
        if (e < WT_W.bell) {
          c.char.body.position.y = -0.05 * ease(lin(e, WT_W.stage, WT_W.stage + 0.2));
          c.char.arm.rotation.y = -0.75 + Math.sin(e * 18) * 0.08;
        } else if (e < WT_W.shot) {
          const sp = lin(e, WT_W.bell, WT_W.shot - 0.12);
          c.char.arm.rotation.y = sp < 1 ? -0.75 + sp * Math.PI * 2.0 : 0.08; // 빙글 뽑아 앞으로 딱 겨눔!
          c.char.body.position.y = -0.05 * (1 - Math.min(1, sp));
        } else {
          const rec = spike(e, WT_W.shot, 0.012, 0.28, 1);
          c.char.arm.rotation.y = 0.08 - 0.55 * rec; // '탕!' 강한 총구 반동
        }
      }

      // 총구 위치 추정 (캐릭터 앞쪽 손 높이) → 공 위치
      tA.set(ch.x - sx * 0.16, 0.88, ch.z + f * 0.32);
      tB.set(p[0], p[1], p[2]);
      const dist = Math.max(0.1, tA.distanceTo(tB));

      // 🔴 빨간 레이저 조준선 (1.65~1.95: 총구에서 공을 향해 빨간 레이저 직선 조준!)
      laser.visible = onStage && e >= WT_W.bell + 0.1 && e < WT_W.shot;
      if (laser.visible) {
        tC.copy(tA).lerp(tB, 0.5);
        laser.position.copy(tC);
        laser.lookAt(tB);
        laser.scale.set(1, 1, dist);
        laserMat.opacity = 0.4 + 0.6 * Math.abs(Math.sin(e * 45));
      }

      // 💥 '탕!' 고속 탄환 광선 (1.95~2.18: 총구 → 공 → 앞쪽으로 뚫고 나가는 강렬한 총알 광선!)
      const tr = spike(e, WT_W.shot, 0.01, 0.22, 1);
      tracer.visible = onStage && tr > 0.02;
      if (tracer.visible) {
        tC.copy(tB).sub(tA).normalize();
        const endPt = tB.clone().addScaledVector(tC, 2.2);
        tracer.position.copy(tA).lerp(endPt, 0.5);
        tracer.lookAt(endPt);
        tracer.scale.set(0.6 + 1.4 * tr, 0.6 + 1.4 * tr, tA.distanceTo(endPt));
        tracerMat.opacity = tr;
      }

      // 🟡 황동 탄피 튐 (1.95~2.55: 총구 옆에서 포물선으로 핑- 튕겨 나감)
      casing.visible = onStage && e >= WT_W.shot && e < ret;
      if (casing.visible) {
        const ct = e - WT_W.shot;
        casing.position.set(tA.x + sx * (0.1 + 1.15 * ct), tA.y + 1.55 * ct - 3.6 * ct * ct, tA.z - f * 0.2 * ct);
        casing.rotation.set(ct * 18, ct * 12, ct * 24);
      }

      // 🎯 3D 빨간 조준선(크로스헤어): 종 '뎅'부터 '탕!'까지 공 위로 확 좁혀지며 락온!
      scope.visible = onStage && e >= WT_W.bell && e < WT_W.shot + 0.1;
      if (scope.visible) {
        const sk = easeOut(lin(e, WT_W.bell, WT_W.shot - 0.06));
        scope.position.set(p[0], p[1], p[2]);
        scope.lookAt(camera.position);
        scope.rotateZ(-sk * Math.PI * 0.5);
        scope.scale.setScalar(Math.max(0.05, 1.9 - 1.32 * sk));
        scope.material.opacity = e < WT_W.shot ? 0.45 + 0.55 * sk : 1 - lin(e, WT_W.shot, WT_W.shot + 0.1);
      }

      // 3D 총구 십자 섬광 (총구 앞 & 공 앞)
      const mz = spike(e, WT_W.shot, 0.012, 0.22, 1);
      muzzle.visible = onStage && mz > 0.02;
      if (muzzle.visible) {
        muzzle.position.copy(tA).lerp(tB, 0.35);
        muzzle.scale.setScalar(0.45 + 1.2 * mz);
        muzzle.material.opacity = mz;
        muzzle.material.rotation = e * 7;
      }
      core.visible = onStage;
      core.position.set(p[0], p[1], p[2]);
      core.scale.setScalar((e >= WT_W.shot ? 0.4 : 0.12) * (1 + 0.12 * Math.sin(e * 32)) + 0.5 * mz);

      if (e >= WT_W.bell && !c.belled) { c.belled = true; c.shake = 0.6; }

      if (e >= WT_W.shot && !c.fired) {
        c.fired = true;
        c.shake = 1.95;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff8dc', size: 0.1, grow: 9.5, life: 0.36, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff3038', size: 0.08, grow: 7.5, life: 0.45, speed: 0, up: 0, add: true, wait: 0.02 });
          emit({ tex: 'ring', n: 1, color: '#d8cfc4', size: 0.08, grow: 7.0, life: 0.7, speed: 0, up: 0, alpha: 0.72, wait: 0.04 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#ffd858', '#ff4824'], size: 0.07, grow: 0.58, life: 0.44, speed: 3.8, up: 0.38, drag: 2.4, add: true, spin: 10 });
          emit({ tex: 'puff', n: 12, color: '#d9d0c5', size: 0.12, grow: 2.5, life: 0.78, speed: 1.7, up: 0.58, drag: 2.7, alpha: 0.7 });
        }, p, 2, f);
      }

      eyesOn(c, e >= WT_W.zoom - 0.02 && e < WT_W.stage);
      if (c.cam) camera_(c, e, D, ret);
      this.ui(c, e, D, ret);
    },
    ui(c, e, D, ret) {
      const o = overlay();
      if (!o) return;
      o.style.display = 'block';
      const bk = ease(lin(e, WT_W.zoom, WT_W.zoom + 0.18)) * (1 - ease(lin(e, D - 0.6, D - 0.3)));
      o.bars[0].style.transform = `scaleY(${bk})`; o.bars[1].style.transform = `scaleY(${bk})`;

      const sk = easeOut(lin(e, WT_W.zoom, WT_W.zoom + 0.07)) * (1 - lin(e, WT_W.stage - 0.04, WT_W.stage));
      o.slit.style.opacity = (e >= WT_W.zoom && e < WT_W.stage ? sk : 0).toFixed(2);

      const b0 = WT_W.stage + 0.08, b1 = WT_W.bell - 0.04;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // 🎯 2D 빨간 데드아이 조준선: 1.55 크게 등장 → 1.86 찰칵! 락온(X 번쩍) → 1.95 '탕!' 폭발 확장 소멸
      if (e >= WT_W.bell && e < WT_W.shot + 0.18) {
        const lk = easeOut(lin(e, WT_W.bell, WT_W.shot - 0.09));
        const after = lin(e, WT_W.shot, WT_W.shot + 0.18);
        const sc = e < WT_W.shot ? (2.1 - 1.32 * lk) : (0.78 + 0.9 * after);
        const rot = e < WT_W.shot ? -45 * (1 - lk) : 0;
        o.ret.style.opacity = (e < WT_W.shot ? (0.3 + 0.7 * lk) : (1 - after)).toFixed(2);
        o.ret.style.transform = `scale(${sc.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
        o.lockx.style.opacity = (e >= WT_W.shot - 0.1 && e < WT_W.shot + 0.08 ? 1 : 0) + '';
      } else {
        o.ret.style.opacity = '0';
      }

      const bgk = spike(e, WT_W.shot, 0.012, 0.22, 1);
      o.bang.style.opacity = (bgk * 0.9).toFixed(2);
      o.bang.style.transform = `scale(${(0.45 + 0.95 * easeOut(lin(e, WT_W.shot, WT_W.shot + 0.12))).toFixed(2)})`;
      o.vig.style.opacity = (0.7 * lin(e, WT_W.bell, WT_W.shot) * (1 - lin(e, ret - 0.1, ret)) + 0.6 * bgk).toFixed(2);

      o.flash.style.opacity = Math.max(
        spike(e, WT_W.zoom, 0.01, 0.1, 0.55),
        spike(e, WT_W.stage, 0.04, 0.18, 0.88),
        spike(e, WT_W.bell, 0.015, 0.12, 0.45),
        spike(e, WT_W.shot, 0.012, 0.24, 0.9),
        spike(e, ret, 0.05, 0.2, 0.78),
      ).toFixed(2);

      // '탕!!' 흑백 반전 → 붉은 세피아 임팩트 프레임 + 강한 반동(위로 확 튕김)
      const cv = getCanvas?.();
      if (cv) {
        let filt = '', sh = '';
        if (e >= WT_W.shot && e < WT_W.shot + 0.055) {
          filt = 'grayscale(1) invert(1) contrast(3)';
          sh = 'scale(1.075) translateY(-2.2vh)';
        } else if (e >= WT_W.shot + 0.055 && e < WT_W.shot + 0.12) {
          filt = 'sepia(0.75) contrast(2.4) saturate(2.4)';
          sh = 'scale(1.03) translateY(-0.8vh)';
        }
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
        if (sh) { cv.style.transform = sh; c.shifted = true; }
        else if (c.shifted) { cv.style.transform = ''; c.shifted = false; }
      }
    },
  };
}
