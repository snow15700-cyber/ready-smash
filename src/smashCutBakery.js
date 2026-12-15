// 🍳 전설 스매시 '반숙 후라이 스매시' 컷신 (김제빵 · 프라이팬 모티브). smashCut.js가 부름 — 같은 규칙:
// 보기만 다름(멈춤 3.2초 = match.js SMASH_CUT) · 출발 0.3초 전에 카메라 원래 자리 · 전용 무대(탁구대·관중 안 그림) · 조명 수·안개 그대로.
// 시간표 WT_B (D = 3.2초, 공 출발 = D, audio.js bakery 타이밍과 일치):
//   0 ❗ 예고·히트스톱(smashAlert.js) → 0.15 요리사 변신 스냅 줌(반짝이는 기대 눈빛 + 요리사 모자)
//   → 0.48 빵집 주방 무대(/smash-bg/bakery.webp): 3D 달걀이 게임 내 프라이팬(paddle_pan) 테두리에 '톡! 톡!' 부딪힘 · 필살기 띠 '🍳 반숙 후라이 스매시'
//   → 1.15 '파각!!' 달걀 껍질이 양옆으로 갈라지며 탱글탱글 주황 노른자(= 탁구공)가 프라이팬 위로 '철푸덕!'
//   → 1.38~1.82 프라이팬 위 '치이이익—' 기름 스파크 & 모락모락 김
//   → 1.82 '촥!' 프라이팬 웍질 토스 → 노른자(탁구공)가 하늘로 높게 뿅! 떠오름
//   → 2.18 '캉!!' 프라이팬 풀스윙 스매시 (노른자 골드 임팩트 프레임 + 기름 스파크·김 구름 팡!)
//   → D-0.62 탁구대로 → D-0.3 카메라 원래 자리 → D 출발(smashLook.js)
// 🖥️ 노트북(Iris Xe): 소품(달걀·프라이팬·요리사 모자)은 처음에 한 번만 생성 · 배경은 AI 그림(/smash-bg/bakery.webp) 우선
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';
import { PADDLE_MODELS } from './paddles.js';

export const WT_B = { zoom: 0.15, stage: 0.48, tap1: 0.72, tap2: 0.94, crack: 1.15, sizzle: 1.38, toss: 1.82, hit: 2.18 };
const STEAM = 58;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 3D 반으로 갈라지는 커다란 달걀 (위 반쪽 + 아래 반쪽 + 지그재그 금)
function makeEgg() {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: '#f7e1c4', roughness: 0.42, metalness: 0.04, side: THREE.DoubleSide });
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), shellMat);
  top.scale.set(1, 1.28, 1);
  const bot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), shellMat);
  bot.scale.set(1, 1.22, 1);
  // 껍질 위 지그재그 금 (톡! 톡! 칠 때 나타남)
  const crackTex = canvasTex(256, 64, (c, w, h) => {
    c.strokeStyle = '#3b2414'; c.lineWidth = 6; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0, h * 0.5);
    for (let x = 18; x <= w; x += 22) c.lineTo(x, h * 0.5 + (x % 44 === 18 ? -16 : 16));
    c.stroke();
  });
  const crackBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.144, 0.144, 0.055, 20, 1, true),
    new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false }),
  );
  g.add(top, bot, crackBand);
  return { g, top, bot, crackBand };
}

// 3D 탱글탱글 반숙 노른자 (탁구공을 감싸는 윤기 나는 주황빛 노른자!)
function makeYolk() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 18, 14),
    new THREE.MeshStandardMaterial({ color: '#ff9d1c', emissive: '#ff6e00', emissiveIntensity: 0.35, roughness: 0.14, metalness: 0.08 }),
  );
  return m;
}

// 3D 귀여운 요리사 모자 (Toque)
function makeChefHat() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.65 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.11, 16), mat);
  band.position.y = 0.055;
  g.add(band);
  for (const [x, y, z, r] of [[0, 0.18, 0, 0.135], [0.09, 0.15, 0.05, 0.095], [-0.09, 0.15, 0.05, 0.095], [0.06, 0.15, -0.08, 0.095], [-0.06, 0.15, -0.08, 0.095]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(x, y, z);
    g.add(m);
  }
  return g;
}

export function createBakeryCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥: 따뜻한 원목 주방 바닥
  const floorTex = canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(222,174,120,0.95)');
    gr.addColorStop(0.55, 'rgba(186,132,78,0.86)');
    gr.addColorStop(0.86, 'rgba(142,92,48,0.42)');
    gr.addColorStop(1, 'rgba(120,74,38,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(104,60,26,0.32)'; g.lineWidth = 3;
    for (let y = 40; y < w; y += 52) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.8, 40), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  // 게임 내 실제 프라이팬 탁구채(paddle_pan) 모델!
  const panWrap = new THREE.Group();
  const panMesh = PADDLE_MODELS.pan();
  panWrap.add(panMesh);
  grp.add(panWrap);

  const egg = makeEgg();
  grp.add(egg.g);

  const yolk = makeYolk();
  grp.add(yolk);

  const chefHat = makeChefHat();
  grp.add(chefHat);

  // 공기 중 둥실둥실 따뜻한 김 & 요리 반짝이 (점 하나 = 그리기 1번)
  const steamPos = new Float32Array(STEAM * 3);
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamPts = new THREE.Points(steamGeo, new THREE.PointsMaterial({ map: fxTex('puff'), color: '#fff9ec', size: 0.13, transparent: true, depthWrite: false, opacity: 0.58 }));
  steamPts.frustumCulled = false;
  grp.add(steamPts);
  const steams = [];
  for (let i = 0; i < STEAM; i++) steams.push({ x: rnd(-3.0, 3.0), y: rnd(0.08, 2.2), z: rnd(-2.4, 2.4), vy: rnd(0.2, 0.58), ph: rnd(0, 6.28) });

  // 노른자 황금 오라
  const yolkGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#ffae24', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  grp.add(yolkGlow);

  // 스냅 줌 동안 얼굴에 반짝이는 초롱초롱 눈빛 + 볼터치
  const FS = 2.6, FR = 0.1625;
  const eyeTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#fff0dc'; g.fillRect(0, 0, 512, 512);
    for (const bx of [118, 394]) {
      const bl = g.createRadialGradient(bx, 295, 4, bx, 295, 44);
      bl.addColorStop(0, 'rgba(255,135,120,0.65)'); bl.addColorStop(1, 'rgba(255,135,120,0)');
      g.fillStyle = bl; g.fillRect(bx - 48, 245, 96, 96);
    }
    g.translate(0, 46);
    for (const x of [162, 350]) {
      g.fillStyle = '#3b2114';
      g.beginPath(); g.ellipse(x, 210, 34, 42, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x - 10, 194, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe566';
      g.beginPath(); g.arc(x + 12, 224, 7.5, 0, Math.PI * 2); g.fill();
    }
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
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#f4d9a6');

  // ── 화면 위 2D: 코코아 영화 띠 · 필살기 띠 '🍳 반숙 후라이 스매시' · '파각!' / '캉!!' 팝업 ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-bakery';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <div class="bars" style="position:absolute;inset:0;">
        <div style="position:absolute;left:0;right:0;top:0;height:9vh;background:#2b180e;transform-origin:top;box-shadow:0 2px 18px rgba(40,18,6,.55)"></div>
        <div style="position:absolute;left:0;right:0;bottom:0;height:9vh;background:#2b180e;transform-origin:bottom;box-shadow:0 -2px 18px rgba(40,18,6,.55)"></div>
      </div>
      <!-- 사선 필살기 띠: 노른자 오렌지·골드 + 흰자 크림 테두리 + 🍳 배지 -->
      <div class="band" style="position:absolute;left:-14%;right:-14%;top:62%;height:18vh;transform:rotate(-4.5deg);display:flex;align-items:center;justify-content:center;gap:2.2vh;background:linear-gradient(90deg,transparent 4%,#3e1d08 15%,#d46b12 40%,#ffae24 56%,#3e1d08 85%,transparent 96%);border-top:.55vh solid #fffdf5;border-bottom:.45vh solid #ffe566;box-shadow:0 12px 40px rgba(60,24,4,.6);opacity:0">
        <div style="width:8vh;height:8vh;border-radius:50%;border:.45vh solid #fffdf5;background:radial-gradient(circle,#fffdf5 35%,#ffae24 95%);display:flex;align-items:center;justify-content:center;font-size:4.6vh;box-shadow:0 0 22px rgba(255,190,60,.95);flex-shrink:0">🍳</div>
        <div style="display:flex;flex-direction:column;align-items:flex-start">
          <div class="nm" style="font-size:min(7.2vh,9.8vw);color:#fffef8;letter-spacing:.08em;line-height:1;text-shadow:0 .48vh 0 #5a2204,0 0 2.2vh rgba(255,195,50,.95);white-space:nowrap">반숙 후라이 스매시</div>
          <div class="who" style="font-family:Jua,sans-serif;font-size:min(2.6vh,3.8vw);color:#fff4cc;margin-top:.45vh;letter-spacing:.08em;white-space:nowrap;text-shadow:0 2px 6px rgba(60,20,4,.85)"></div>
        </div>
      </div>
      <!-- '파각!' / '촥!!' 귀여운 만화 의성어 팝업 -->
      <div class="sfx" style="position:absolute;left:50%;top:28%;transform:translate(-50%,-50%) scale(0.5);opacity:0;padding:1vh 3.4vh;border-radius:999px;background:linear-gradient(135deg,#fffef5,#ffe066);border:.5vh solid #5c2608;box-shadow:0 8px 26px rgba(90,38,6,.5),0 0 32px rgba(255,195,50,.85)">
        <span class="sfxt" style="font-size:min(5.8vh,8.4vw);color:#5c2608;text-shadow:0 2px 0 #ffffff;white-space:nowrap">파각!!</span>
      </div>
      <!-- 따뜻한 노른자 비네트 & 섬광 -->
      <div class="vig" style="position:absolute;inset:0;box-shadow:inset 0 0 22vh rgba(255,165,30,.64);opacity:0"></div>
      <div class="flash" style="position:absolute;inset:0;background:#fff8dc;opacity:0"></div>`;
    document.body.appendChild(ui);
    ui.bars = ui.querySelector('.bars').children;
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
    if (e < WT_B.zoom) { camera.up.set(0, 1, 0); return; }
    if (e < WT_B.stage) { // 요리사 변신 얼굴 스냅 줌
      camera.up.set(0, 1, 0);
      head(c, tB);
      tA.copy(tB); tA.z += f * 0.85; tA.x += sx * 0.04; tA.y += 0.03;
      const fov = 38 - 19 * easeOut(lin(e, WT_B.zoom, WT_B.zoom + 0.08)) - 1.5 * lin(e, WT_B.zoom + 0.08, WT_B.stage);
      setCam(tA, tB, fov, 1);
    } else if (e < WT_B.toss) { // 계란 톡톡 깨기 → 프라이팬 위 치이이익!
      const k = ease(lin(e, WT_B.stage, WT_B.toss));
      camera.up.set(sx * (0.04 * (1 - k)), 1, 0).normalize();
      const tx = (ch.x + p[0]) * 0.5, tz = (ch.z + p[2]) * 0.5;
      tA.set(tx + sx * (1.75 - 0.3 * k), 0.82 - 0.08 * k, tz + f * (1.68 - 0.22 * k));
      tB.set(p[0] * 0.65 + ch.x * 0.35, Math.max(0.55, p[1] - 0.08), p[2] * 0.65 + ch.z * 0.35);
      setCam(tA, tB, 42 - 6 * k, 1);
    } else if (e < ret) { // '촥!' 웍질 토스 → 공중 노른자를 프라이팬 풀스윙 '캉!!'
      const k = ease(lin(e, WT_B.toss, ret));
      const bump = spike(e, WT_B.hit, 0.015, 0.26, 1);
      camera.up.set(0, 1, 0);
      const lx = ch.x * 0.32 + p[0] * 0.68, ly = 0.86 * 0.32 + (p[1] + 0.16) * 0.68, lz = ch.z * 0.32 + p[2] * 0.68;
      tA.set(lx + sx * (1.28 - 0.36 * k), ly - 0.2 + 0.14 * k + 0.15 * bump, lz + f * (1.62 - 0.26 * k + 0.22 * bump));
      setCam(tA, tB.set(lx, ly + 0.12 * bump, lz), 44 - 7 * k - 5.5 * bump, 1);
    } else { // 탁구대로 복귀 (D-0.3 완전 원복)
      camera.up.set(0, 1, 0);
      const k = 1 - ease(lin(e, ret, D - 0.3));
      setCam(tA.set(p[0] + sx * 0.6, p[1] + 0.35, p[2] + f * 1.0), tB.set(p[0], p[1], p[2] - f * 0.4), 46, k);
    }
    if (c.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * c.shake * 0.075;
      camera.position.y += (Math.random() - 0.5) * c.shake * 0.075;
    }
    c.shake *= 0.83;
  }

  return {
    preload() { getBg(); },
    start(c, label) {
      c.charVis = c.char.group.visible;
      c.tapped1 = false; c.tapped2 = false; c.cracked = false; c.tossed = false; c.smashed = false;
      c.steamT = 0; c.shake = 0; c.shifted = false; c.filtered = false;
      for (const q of steams) { q.x = rnd(-3.0, 3.0); q.y = rnd(0.08, 2.2); q.z = rnd(-2.4, 2.4); }
      const o = overlay();
      if (o) o.who.textContent = label || '';
    },
    hide,
    frame(c, e, D, dt, ball) {
      const { f, sx, p } = c;
      const ch = c.char.group.position;
      const ret = D - 0.62;
      const onStage = e >= WT_B.stage && e < ret;
      c.ballRef = ball;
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

      floor.visible = steamPts.visible = panWrap.visible = chefHat.visible = onStage;
      floor.position.set(ch.x, 0.002, ch.z);

      // 요리사 모자: 뿅! 캐릭터 머리 위
      if (chefHat.visible) {
        const hk = back(lin(e, WT_B.stage, WT_B.stage + 0.22));
        chefHat.position.set(ch.x, 1.32 + (c.char.body.position.y || 0), ch.z);
        chefHat.scale.setScalar(Math.max(0.01, hk));
        chefHat.rotation.z = Math.sin(e * 6) * 0.05;
      }

      // 기준 높이: 프라이팬 수평 조리 위치 (공 바로 아래)
      const px = p[0], py = Math.max(0.28, p[1] - 0.24), pz = p[2];

      // 🍳 게임 내 프라이팬(PADDLE_MODELS.pan) 애니메이션:
      // 0.48~1.82 수평 대기 & 지글지글 → 1.82 '촥!' 웍질 토스 → 1.95~2.18 스윙 준비 → 2.18 '캉!!' 풀스윙!
      if (panWrap.visible) {
        const sc = 2.45 * back(lin(e, WT_B.stage, WT_B.stage + 0.2));
        panWrap.scale.setScalar(Math.max(0.01, sc));
        if (e < WT_B.toss) {
          // 수평 조리 자세 (팬 안쪽이 하늘 +y)
          const siz = e >= WT_B.sizzle ? Math.sin(e * 48) * 0.014 : 0;
          const tapDip = spike(e, WT_B.tap1, 0.02, 0.1, 0.04) + spike(e, WT_B.tap2, 0.02, 0.1, 0.055);
          panWrap.position.set(px + siz, py - tapDip, pz);
          panWrap.rotation.set(-Math.PI / 2, 0, sx * 0.35);
        } else if (e < WT_B.hit - 0.1) {
          // '촥!' 웍질 토스 → 바로 세워서 뒤로 크게 젖힘(풀스윙 준비)
          const tk = ease(lin(e, WT_B.toss, WT_B.toss + 0.14));
          const wind = ease(lin(e, WT_B.toss + 0.12, WT_B.hit - 0.1));
          panWrap.position.set(px + sx * (0.38 * wind), py + 0.14 * Math.sin(tk * Math.PI) + 0.18 * wind, pz - f * (0.28 * wind));
          panWrap.rotation.set(-Math.PI / 2 * (1 - wind) + 0.35 * Math.sin(tk * Math.PI), sx * (0.9 * wind), sx * 0.35 * (1 - wind));
        } else {
          // '캉!!' 프라이팬 풀스윙! 공을 시원하게 내리침
          const sw = easeOut(lin(e, WT_B.hit - 0.1, WT_B.hit + 0.14));
          const follow = lin(e, WT_B.hit + 0.14, ret);
          panWrap.position.set(px + sx * (0.38 - 0.65 * sw), py + 0.18 + 0.06 * Math.sin(sw * Math.PI), pz + f * (-0.28 + 0.56 * sw));
          panWrap.rotation.set(0.18 * sw, sx * (0.9 - 2.15 * sw - 0.25 * follow), -sx * 0.25 * sw);
        }
      }

      // 🥚 3D 달걀: 0.48~1.15 프라이팬 위에서 '톡! 톡!' → 1.15 '파각!!' 양옆으로 갈라져 사라짐
      egg.g.visible = onStage && e < WT_B.sizzle + 0.25;
      if (egg.g.visible) {
        if (e < WT_B.crack) {
          // 프라이팬 테두리에 톡! 톡! 내려찍는 모션
          const t1 = spike(e, WT_B.tap1, 0.06, 0.12, 1);
          const t2 = spike(e, WT_B.tap2, 0.06, 0.12, 1);
          const dip = 0.16 * Math.max(t1, t2);
          egg.g.position.set(px, py + 0.34 - dip, pz);
          egg.g.rotation.set(0, e * 1.4, (t1 - t2) * 0.22);
          egg.top.position.set(0, 0, 0); egg.top.rotation.set(0, 0, 0);
          egg.bot.position.set(0, 0, 0); egg.bot.rotation.set(0, 0, 0);
          egg.crackBand.material.opacity = e >= WT_B.tap2 ? 1 : e >= WT_B.tap1 ? 0.55 : 0;
        } else {
          // '파각!!' 위·아래 껍질이 양옆으로 확 갈라지며 날아감
          const ck = easeOut(lin(e, WT_B.crack, WT_B.sizzle + 0.22));
          egg.g.position.set(px, py + 0.34, pz);
          egg.top.position.set(-sx * 0.42 * ck, 0.18 * ck, 0);
          egg.top.rotation.set(0, 0, sx * 1.15 * ck);
          egg.bot.position.set(sx * 0.42 * ck, 0.12 * ck, 0);
          egg.bot.rotation.set(0, 0, -sx * 1.15 * ck);
          egg.crackBand.material.opacity = 0;
          const sc = Math.max(0.01, 1 - lin(e, WT_B.sizzle, WT_B.sizzle + 0.25));
          egg.top.scale.set(sc, 1.28 * sc, sc);
          egg.bot.scale.set(sc, 1.22 * sc, sc);
        }
      }

      // 🟡 3D 탱글 노른자 (= 탁구공!): 1.15 껍질에서 뚝 떨어짐 → 프라이팬 위 치이익 → 1.82 하늘로 뿅! → 2.18 스매시!
      yolk.visible = onStage && e >= WT_B.crack;
      if (onStage) {
        if (e < WT_B.crack) {
          ball.visible = false; // 달걀 껍질 안에 숨어 있음
        } else if (e < WT_B.sizzle) {
          // 껍질에서 프라이팬 위로 뚝! 낙하
          const fk = ease(lin(e, WT_B.crack, WT_B.sizzle));
          const yy = py + 0.32 - 0.27 * fk;
          yolk.position.set(px, yy, pz);
          yolk.scale.set(1 + 0.25 * fk, 1 - 0.28 * fk, 1 + 0.25 * fk); // 팬에 닿으며 탱글 납작!
          ball.visible = false;
        } else if (e < WT_B.toss) {
          // 프라이팬 위에서 지글지글 탱글탱글!
          const wob = Math.sin(e * 34) * 0.08;
          yolk.position.set(px, py + 0.06, pz);
          yolk.scale.set(1.22 + wob, 0.72 - wob, 1.22 + wob);
          ball.visible = false;
          // 지글지글 기름 방울 & 하얀 김!
          if (e - c.steamT > 0.075) {
            c.steamT = e;
            fx.hit((emit) => {
              emit({ tex: 'puff', n: 2, color: '#fffdf7', size: 0.055, grow: 2.1, life: 0.55, speed: 0.24, up: 0.85, g: -0.35, alpha: 0.62 });
              emit({ tex: 'dot', n: 3, color: ['#fff4b0', '#ffae24', '#ffffff'], size: 0.015, life: 0.35, speed: 1.1, up: 1.2, g: 5, add: true, spread: 0.1 });
            }, [px, py + 0.08, pz], 2);
          }
        } else if (e < WT_B.hit) {
          // '촥!' 프라이팬 웍질로 하늘 높이 포물선 뿅! → 탁구공 크기로 탱글하게 변하며 스매시 자리로
          const pk = lin(e, WT_B.toss, WT_B.hit);
          const arc = Math.sin(pk * Math.PI) * 0.54;
          const by = py + 0.08 + (p[1] - (py + 0.08)) * pk + arc;
          yolk.position.set(p[0], by, p[2]);
          yolk.scale.setScalar(1.0 + 0.12 * Math.sin(pk * Math.PI));
          ball.visible = true;
          ball.position.set(p[0], by, p[2]);
        } else {
          yolk.position.set(p[0], p[1], p[2]);
          yolk.scale.setScalar(Math.max(0.01, 1 - lin(e, WT_B.hit, ret)));
          ball.visible = true;
          ball.position.set(p[0], p[1], p[2]);
        }
      } else {
        ball.visible = true;
        ball.position.set(p[0], p[1], p[2]);
      }

      // 친 사람 팔/몸: 요리사 웍질 → '캉!!' 풀스윙
      if (onStage) {
        if (e < WT_B.toss) {
          c.char.arm.rotation.y = -0.3 + Math.sin(e * 12) * 0.08;
          c.char.body.position.y = Math.abs(Math.sin(e * 8)) * 0.03;
        } else if (e < WT_B.hit) {
          const rk = ease(lin(e, WT_B.toss, WT_B.hit));
          c.char.arm.rotation.y = -0.3 - 0.8 * rk;
          c.char.body.position.y = 0.09 * Math.sin(rk * Math.PI);
        } else {
          const sw = easeOut(lin(e, WT_B.hit, WT_B.hit + 0.16));
          c.char.arm.rotation.y = -1.1 + 1.75 * sw;
          c.char.body.position.y = 0;
        }
      }

      // 따뜻한 주방 김 둥실둥실
      if (steamPts.visible) {
        const gust = 1 + 2.8 * spike(e, WT_B.hit, 0.02, 0.35, 1);
        for (let i = 0; i < STEAM; i++) {
          const q = steams[i];
          q.y += q.vy * dt * gust; q.ph += dt * 2.2;
          if (q.y > 2.3) { q.y = 0.05; q.x = rnd(-3.0, 3.0); q.z = rnd(-2.4, 2.4); }
          steamPos[i * 3] = ch.x + q.x + Math.sin(q.ph) * 0.12;
          steamPos[i * 3 + 1] = q.y;
          steamPos[i * 3 + 2] = ch.z + q.z;
        }
        steamGeo.attributes.position.needsUpdate = true;
      }

      // 노른자 황금 오라
      const hitGlow = spike(e, WT_B.hit, 0.015, 0.3, 1);
      yolkGlow.visible = onStage && e >= WT_B.crack;
      if (yolkGlow.visible) {
        yolkGlow.position.copy(yolk.position);
        yolkGlow.scale.setScalar(0.28 + 0.25 * lin(e, WT_B.toss, WT_B.hit) + 0.65 * hitGlow);
        yolkGlow.material.opacity = 0.72 + 0.28 * hitGlow;
      }

      // 이벤트 트리거: 톡1 · 톡2 · 파각! · 촥! · 캉!!
      if (e >= WT_B.tap1 && !c.tapped1) { c.tapped1 = true; c.shake = 0.28; }
      if (e >= WT_B.tap2 && !c.tapped2) { c.tapped2 = true; c.shake = 0.42; }
      if (e >= WT_B.crack && !c.cracked) {
        c.cracked = true;
        c.shake = 0.65;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff4cc', size: 0.08, grow: 5.8, life: 0.32, speed: 0, up: 0, add: true });
          emit({ tex: 'dot', n: 12, color: ['#fffdf5', '#f7e1c4', '#ffae24'], size: 0.018, life: 0.48, speed: 2.2, up: 1.0, g: 5 });
        }, [px, py + 0.32, pz], 2);
      }
      if (e >= WT_B.toss && !c.tossed) {
        c.tossed = true;
        c.shake = 0.55;
        fx.hit((emit) => {
          emit({ tex: 'puff', n: 7, color: '#fffdf7', size: 0.08, grow: 2.1, life: 0.6, speed: 1.0, up: 1.1, g: -0.2, alpha: 0.72 });
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#ffe566', '#ff9d1c'], size: 0.045, grow: 0.45, life: 0.42, speed: 2.2, up: 1.4, g: 3, add: true, spin: 9 });
        }, [px, py + 0.1, pz], 2);
      }
      if (e >= WT_B.hit && !c.smashed) {
        c.smashed = true;
        c.shake = 1.65;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fffef5', size: 0.1, grow: 9.2, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffae24', size: 0.08, grow: 7.4, life: 0.46, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#ffe566', '#ff8c1a'], size: 0.065, grow: 0.55, life: 0.48, speed: 3.6, up: 0.5, drag: 2.4, add: true, spin: 10 });
          emit({ tex: 'puff', n: 10, color: '#fffdf5', size: 0.1, grow: 2.4, life: 0.7, speed: 1.7, up: 0.45, drag: 2.6, alpha: 0.78 });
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

      // 사선 필살기 띠 '🍳 반숙 후라이 스매시'
      const b0 = WT_B.stage + 0.06, b1 = WT_B.toss - 0.04;
      const inK = easeOut(lin(e, b0, b0 + 0.18)), outK = ease(lin(e, b1 - 0.16, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4.5deg) translateX(${(1 - inK) * 115 - outK * 125 - (e - b0) * 4}%)`;

      // 의성어 팝업: 1.15 '파각!!' → 2.18 '캉!!'
      if (e >= WT_B.crack && e < WT_B.sizzle + 0.22) {
        o.sfxt.textContent = '🥚 파각!!';
        const dk = back(lin(e, WT_B.crack, WT_B.crack + 0.14));
        const fade = 1 - lin(e, WT_B.sizzle + 0.05, WT_B.sizzle + 0.22);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.55 + 0.5 * dk).toFixed(3)}) rotate(-4deg)`;
      } else if (e >= WT_B.hit && e < ret) {
        o.sfxt.textContent = '🍳 캉!!';
        const dk = back(lin(e, WT_B.hit, WT_B.hit + 0.12));
        const fade = 1 - lin(e, ret - 0.16, ret);
        o.sfx.style.opacity = (Math.min(1, dk) * fade).toFixed(2);
        o.sfx.style.transform = `translate(-50%,-50%) scale(${(0.65 + 0.55 * dk).toFixed(3)}) rotate(3deg)`;
      } else {
        o.sfx.style.opacity = '0';
      }

      const hitK = spike(e, WT_B.hit, 0.015, 0.24, 1);
      o.vig.style.opacity = (0.52 * lin(e, WT_B.sizzle, WT_B.hit) * (1 - lin(e, ret - 0.1, ret)) + 0.48 * hitK).toFixed(2);

      o.flash.style.opacity = Math.max(
        spike(e, WT_B.zoom, 0.01, 0.1, 0.48),
        spike(e, WT_B.stage, 0.04, 0.16, 0.78),
        spike(e, WT_B.crack, 0.015, 0.14, 0.62),
        spike(e, WT_B.hit, 0.015, 0.22, 0.88),
        spike(e, ret, 0.05, 0.2, 0.72),
      ).toFixed(2);

      // '캉!!' 따뜻한 노른자 골드 임팩트 프레임
      const cv = getCanvas?.();
      if (cv) {
        let filt = '', sh = '';
        if (e >= WT_B.hit && e < WT_B.hit + 0.055) {
          filt = 'brightness(1.3) contrast(1.5) saturate(1.6)';
          sh = 'scale(1.065) translateY(-1.5vh)';
        } else if (e >= WT_B.hit + 0.055 && e < WT_B.hit + 0.11) {
          filt = 'brightness(1.12) saturate(1.28)';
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
