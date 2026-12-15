// 🤠 전설 스매시 '황야의 한 발' 컷신 (smash-legend.md 3-1). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_W (D = 3.2초, 공 출발 = D, audio.js western 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 서부 영화식 가로 눈 컷인(좁은 슬릿 + 찡그린 카우보이 눈) → 0.22 스냅 줌
//   → 0.55 한낮의 사막 협곡 무대(/smash-bg/western.webp): 로우·더치 앵글 · 허리춤 탁구채 까딱까딱 · 모래바람 · 3D 회전초 · 보안관 '★' 사선 타이틀 띠
//   → 1.55 정오의 종 '뎅~' → 건스핀(탁구채 빙글 뽑기) → 1.95 '탕!!' 흑백/세피아 임팩트 프레임 + 황금 십자 총구 섬광 + 연기 고리 + 화면 반동
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 총알처럼 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/western.webp) 우선 · 가로 슬릿/타이틀/총구 섬광은 CSS+SVG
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
    gr.addColorStop(0, 'rgba(255,255,240,1)');
    gr.addColorStop(0.25, 'rgba(255,215,90,0.92)');
    gr.addColorStop(0.6, 'rgba(255,115,28,0.45)');
    gr.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 8갈래 날카로운 화염 가시
    g.fillStyle = '#fff9d6';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? 120 : 82;
      const th = i % 2 === 0 ? 18 : 10;
      g.save(); g.translate(m, m); g.rotate(a);
      g.beginPath(); g.moveTo(0, -th); g.lineTo(len, 0); g.lineTo(0, th); g.closePath(); g.fill();
      g.restore();
    }
  });
}

// 3D 회전초(Tumbleweed) 와이어/나뭇가지 구
function makeTumbleweed() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#a87846', roughness: 0.95, flatShading: true });
  const geo = new THREE.IcosahedronGeometry(0.18, 1);
  const wire = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#8f6236', wireframe: true, roughness: 0.9 }));
  const inner = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), mat);
  inner.scale.set(1.1, 0.85, 0.95);
  g.add(wire, inner);
  return g;
}

export function createWesternCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 땅: 갈라진 사막 흙바닥 + 모래 그림자
  const floorTex = canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(196,128,68,0.96)');
    gr.addColorStop(0.55, 'rgba(154,90,46,0.88)');
    gr.addColorStop(0.86, 'rgba(112,58,32,0.45)');
    gr.addColorStop(1, 'rgba(90,45,25,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 마른 땅 갈라짐 금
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

  // 3D 회전초 (바람에 데굴데굴 굴러감)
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

  // 총구 십자 섬광(Muzzle Flash) + 공 황금 탄환 오라 + 조준선 고리
  const muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: muzzleTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(muzzle);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ffbe42', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(core);
  // 황금 조준선(크로스헤어) 링
  const scopeTex = canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    g.strokeStyle = 'rgba(255,215,100,0.95)'; g.lineWidth = 5;
    g.beginPath(); g.arc(m, m, m * 0.72, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.beginPath(); g.moveTo(m + Math.cos(a) * m * 0.42, m + Math.sin(a) * m * 0.42);
      g.lineTo(m + Math.cos(a) * m * 0.92, m + Math.sin(a) * m * 0.92); g.stroke();
    }
  });
  const scope = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), new THREE.MeshBasicMaterial({ map: scopeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  grp.add(scope);

  // 🔍 가로 눈 컷인 동안 얼굴에 '찡그린 서부 카우보이 눈매' 덧그림
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#f5e8d6'; g.fillRect(0, 0, 512, 512);
    // 카우보이 모자 챙 드리운 짙은 그림자
    const sh = g.createLinearGradient(0, 110, 0, 232);
    sh.addColorStop(0, 'rgba(42,18,8,0.68)'); sh.addColorStop(1, 'rgba(42,18,8,0)');
    g.fillStyle = sh; g.fillRect(0, 110, 512, 122);
    g.translate(0, 48);
    for (const [x, d] of [[156, 1], [356, -1]]) {
      // 가늘게 찡그린 날카로운 눈
      g.fillStyle = '#1d100a';
      g.beginPath();
      g.moveTo(x - 58 * d, 198);
      g.lineTo(x + 52 * d, 206);
      g.quadraticCurveTo(x, 224, x - 58 * d, 198);
      g.fill();
      // 호박빛 황금 눈동자
      g.fillStyle = '#f29b2e';
      g.beginPath(); g.arc(x - 2 * d, 207, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x + 2 * d, 205, 4, 0, Math.PI * 2); g.fill();
      // 굵고 일직선으로 내리깐 눈썹
      g.strokeStyle = '#24120a'; g.lineWidth = 16; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 60 * d, 174); g.lineTo(x + 54 * d, 184); g.stroke();
    }
  });
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(FR, 40, 40, (3 * Math.PI) / 2 - FS / 2, FS, Math.PI / 2 - FS / 2, FS), new THREE.MeshLambertMaterial({ map: eyeTex }));
  eyes.userData.noFocus = true;

  // ── 배경: AI 그림(/smash-bg/western.webp) 우선 로드, 없으면 한낮의 사막 코드 배경 ──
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
      g.fillStyle = '#8f4024';
      g.fillRect(w * 0.1, h * 0.38, w * 0.16, h * 0.35);
      g.fillRect(w * 0.72, h * 0.3, w * 0.18, h * 0.42);
      g.fillStyle = '#c47438'; g.fillRect(0, h * 0.66, w, h * 0.34);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#c8783c');

  // ── 화면 위 2D: 영화 띠 · 서부 가로 눈 슬릿 · 보안관 '★' 사선 타이틀 띠 · 정오 종 파동 · '탕!' 황금 십자 번쩍 ──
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
        <div style="position:absolute;left:0;right:0;top:0;height:31vh;background:linear-gradient(180deg,#0f0603 86%,#d68a2c 97%,#fff4c8 100%);box-shadow:0 8px 28px rgba(0,0,0,.8)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:31vh;background:linear-gradient(0deg,#0f0603 86%,#d68a2c 97%,#fff4c8 100%);box-shadow:0 -8px 28px rgba(0,0,0,.8)"></div>
      </div>
      <!-- 보안관 별 배지 '★' + 황금 가죽 톤 사선 필살기 띠 -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:62%;height:18vh;transform:rotate(-5deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#220e05 16%,#7a3610 42%,#c96a1c 54%,#220e05 84%,transparent 96%);border-top:.55vh solid #ffe9a8;border-bottom:.35vh solid #ff9d2e;box-shadow:0 12px 44px rgba(30,10,0,.7);opacity:0">
        <div style="width:7.6vh;height:7.6vh;border-radius:50%;border:.45vh solid #ffe38a;background:radial-gradient(circle,#ffd452,#a85210);color:#2b1104;display:flex;align-items:center;justify-content:center;font-size:4.4vh;box-shadow:0 0 22px rgba(255,180,60,.9),inset 0 0 8px rgba(255,255,220,.6);flex-shrink:0">★</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.8vh,10.5vw);color:#fff9e6;letter-spacing:.1em;line-height:1;text-shadow:0 .5vh 0 #381404,0 0 2.4vh rgba(255,175,50,.95);white-space:nowrap">황야의 한 발</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#ffe4a8;margin-top:.4vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(0,0,0,.85)"></div>
        </div>
      </div>
      <!-- '탕!' 순간 2D 황금 십자 섬광 & 화약 비네트 -->
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 20vh rgba(180,70,10,.72);opacity:0"></div>
      <div class="bang" style="position:absolute;left:50%;top:50%;width:120vh;height:120vh;margin:-60vh 0 0 -60vh;opacity:0;background:radial-gradient(circle,rgba(255,255,240,.98) 0%,rgba(255,205,75,.75) 18%,rgba(255,110,20,.25) 45%,transparent 68%)"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff6dc;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
    ui.slit = ui.querySelector('.slit');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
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
    } else if (e < WT_W.bell) { // 한낮의 사막 결투: 낮은 옆 아래에서 허리춤과 얼굴을 함께 올려다봄
      const k = ease(lin(e, WT_W.stage, WT_W.bell));
      camera.up.set(sx * (0.07 - 0.03 * k), 1, 0).normalize();
      tA.set(ch.x + sx * (2.3 - 0.65 * k), 0.34 + 0.16 * k, ch.z - f * (1.25 - 0.45 * k));
      tB.set(ch.x + sx * 0.12, 0.82, ch.z + f * 0.35);
      setCam(tA, tB, 42 - 7 * k, 1);
    } else if (e < ret) { // 종 '뎅' → 건스핀 뽑기 → '탕!' (공과 캐릭터를 정면 역광으로 확 꺾어 잡음)
      const k = ease(lin(e, WT_W.bell, ret));
      const recoil = spike(e, WT_W.shot, 0.015, 0.24, 1);
      camera.up.set(sx * (-0.05 * (1 - k)), 1, 0).normalize();
      const lx = ch.x * 0.35 + p[0] * 0.65, ly = 0.88 * 0.35 + p[1] * 0.65, lz = ch.z * 0.35 + p[2] * 0.65;
      tA.set(lx + sx * (0.95 - 0.3 * k), ly - 0.12 + 0.08 * k, lz + f * (1.65 - 0.35 * k));
      setCam(tA, tB.set(lx, ly, lz), 44 - 8 * k - 5 * recoil, 1);
    } else { // 탁구대로 돌아옴 (출발 0.3초 전 완전 복구)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.07;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.07;
    }
    c.shake *= 0.83;
  }

  return {
    preload() { getBg(); },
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

      // 3D 회전초: 사막 바람을 타고 화면 앞뒤를 데굴데굴 굴러 지나감
      if (tumble.visible) {
        const tk = lin(e, WT_W.stage, ret);
        tumble.position.set(ch.x + sx * (2.4 - 4.8 * tk), 0.18 + Math.abs(Math.sin(e * 6.5)) * 0.14, ch.z + f * 0.65);
        tumble.rotation.z = sx * e * 7.5;
        tumble.rotation.x = e * 2.2;
      }

      // 모래바람 알갱이
      if (dustPts.visible) {
        const gust = 1 + 2.8 * spike(e, WT_W.shot, 0.02, 0.45, 1);
        for (let i = 0; i < DUST; i++) {
          const q = dusts[i];
          q.x += sx * -q.v * dt * gust; q.ph += dt * 2.5;
          if (Math.abs(q.x) > 3.8) { q.x = sx * rnd(2.8, 3.7); q.y = rnd(0.05, 1.8); q.z = rnd(-2.6, 2.6); }
          dustPos[i * 3] = ch.x + q.x;
          dustPos[i * 3 + 1] = q.y + Math.sin(q.ph) * 0.08;
          dustPos[i * 3 + 2] = ch.z + q.z;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }

      // 친 사람 손/팔 동작: 허리춤에서 까딱까딱 → 종 '뎅' 후 건스핀 빙글 뽑기 → '탕!' 겨누기 반동
      if (onStage) {
        if (e < WT_W.bell) {
          c.char.body.position.y = -0.05 * ease(lin(e, WT_W.stage, WT_W.stage + 0.2));
          c.char.arm.rotation.y = -0.75 + Math.sin(e * 18) * 0.08; // 허리춤에서 까딱까딱
        } else if (e < WT_W.shot) {
          const sp = lin(e, WT_W.bell, WT_W.shot);
          c.char.arm.rotation.y = -0.75 + sp * Math.PI * 2.35; // 건스핀 빙글 뽑기!
          c.char.body.position.y = -0.05 * (1 - sp);
        } else {
          const rec = spike(e, WT_W.shot, 0.015, 0.25, 1);
          c.char.arm.rotation.y = 0.65 - 0.35 * rec; // '탕!' 반동
        }
      }

      // 황금 조준선(크로스헤어): 종 '뎅'부터 '탕!'까지 공으로 확 좁혀짐
      scope.visible = onStage && e >= WT_W.bell && e < WT_W.shot + 0.12;
      if (scope.visible) {
        const sk = easeOut(lin(e, WT_W.bell, WT_W.shot));
        scope.position.set(p[0], p[1], p[2]);
        scope.lookAt(camera.position);
        scope.rotateZ(-sk * Math.PI * 0.85);
        scope.scale.setScalar(Math.max(0.05, 1.8 - 1.25 * sk));
        scope.material.opacity = e < WT_W.shot ? 0.35 + 0.65 * sk : 1 - lin(e, WT_W.shot, WT_W.shot + 0.12);
      }

      // 3D 총구 십자 섬광 & 공 황금 탄환 오라
      const mz = spike(e, WT_W.shot, 0.015, 0.22, 1);
      muzzle.visible = onStage && mz > 0.02;
      if (muzzle.visible) {
        muzzle.position.set(p[0], p[1], p[2]);
        muzzle.scale.setScalar(0.35 + 1.05 * mz);
        muzzle.material.opacity = mz;
        muzzle.material.rotation = e * 6;
      }
      core.visible = onStage;
      core.position.set(p[0], p[1], p[2]);
      core.scale.setScalar((e >= WT_W.shot ? 0.36 : 0.12) * (1 + 0.12 * Math.sin(e * 30)) + 0.45 * mz);

      // 종 '뎅!' 이벤트
      if (e >= WT_W.bell && !c.belled) {
        c.belled = true;
        c.shake = 0.55;
      }

      // '탕!!' 발사 이벤트: 총구 섬광 + 연기 고리 + 화약 불티 폭발
      if (e >= WT_W.shot && !c.fired) {
        c.fired = true;
        c.shake = 1.65;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff4c8', size: 0.09, grow: 8.5, life: 0.38, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#d8cfc4', size: 0.07, grow: 6.5, life: 0.65, speed: 0, up: 0, alpha: 0.7, wait: 0.03 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ffd858', '#ff8c24'], size: 0.065, grow: 0.55, life: 0.42, speed: 3.4, up: 0.35, drag: 2.5, add: true, spin: 9 });
          emit({ tex: 'puff', n: 10, color: '#d9d0c5', size: 0.11, grow: 2.4, life: 0.75, speed: 1.5, up: 0.55, drag: 2.8, alpha: 0.68 });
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

      // 서부 가로 눈 컷인 슬릿 (0.15~0.55)
      const sk = easeOut(lin(e, WT_W.zoom, WT_W.zoom + 0.07)) * (1 - lin(e, WT_W.stage - 0.04, WT_W.stage));
      o.slit.style.opacity = (e >= WT_W.zoom && e < WT_W.stage ? sk : 0).toFixed(2);

      // 보안관 배지 사선 타이틀 띠
      const b0 = WT_W.stage + 0.08, b1 = WT_W.bell - 0.04;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // '탕!' 2D 총구 섬광 & 비네트
      const bgk = spike(e, WT_W.shot, 0.015, 0.22, 1);
      o.bang.style.opacity = (bgk * 0.85).toFixed(2);
      o.bang.style.transform = `scale(${(0.45 + 0.85 * easeOut(lin(e, WT_W.shot, WT_W.shot + 0.12))).toFixed(2)})`;
      o.vig.style.opacity = (0.65 * lin(e, WT_W.bell, WT_W.shot) * (1 - lin(e, ret - 0.1, ret)) + 0.5 * bgk).toFixed(2);

      // 번쩍: 컷 전환 · 종 '뎅' · '탕!' · 탁구대 복귀
      o.flash.style.opacity = Math.max(
        spike(e, WT_W.zoom, 0.01, 0.1, 0.55),
        spike(e, WT_W.stage, 0.04, 0.18, 0.88),
        spike(e, WT_W.bell, 0.015, 0.12, 0.45),
        spike(e, WT_W.shot, 0.015, 0.22, 0.85),
        spike(e, ret, 0.05, 0.2, 0.78),
      ).toFixed(2);

      // '탕!!' 흑백/세피아 임팩트 프레임 + 화면 반동 펀치
      const cv = getCanvas?.();
      if (cv) {
        let filt = '', sh = '';
        if (e >= WT_W.shot && e < WT_W.shot + 0.055) {
          filt = 'grayscale(1) invert(1) contrast(2.8)';
          sh = 'scale(1.06) translateY(-1.2vh)';
        } else if (e >= WT_W.shot + 0.055 && e < WT_W.shot + 0.11) {
          filt = 'sepia(0.85) contrast(2.3) saturate(2.1)';
          sh = 'scale(1.025)';
        }
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
        if (sh) { cv.style.transform = sh; c.shifted = true; }
        else if (c.shifted) { cv.style.transform = ''; c.shifted = false; }
      }
    },
  };
}
