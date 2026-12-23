// 👁️ 신화 스매시 '파이널 프리즘 버스터' — 진홍 광학 바이저 + 황금/무지개 프리즘 초거대 빔 (smash-legend.md 6-2):
//   0.00~0.14 ❗ 예고 + 황금·진홍 만화 집중선 히트스톱
//   0.14~0.88 성층권 궤도 성당(/smash-bg/prism.webp) + 전방 가는 직선 예고선(레이저 조준) + 3겹 황금/무지개 프리즘 고리 응축
//   0.88~1.65 사선 일본 애니 바이저 컷인(/smash-bg/prism-cutin.webp, 14fps 리미티드 펀치) → 1.22 바이저 중앙 4각 섬광 + 무지개 프리즘 베기 + 1프레임 반전
//   1.65~2.58 2프레임 흑백/진홍·황금 임팩트 → 진홍 핵 + 황금·무지개 프리즘 초거대 일직선 빔 + 3D 광선 돌진 + '光 파이널 프리즘 버스터' 사선 띠
//   D-0.62 탁구대 복귀 · D-0.3 카메라 원복(공정함 유지)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_P = {
  stage: 0.14,  // 성층권 성당 + 직선 예고선 + 프리즘 고리 응축
  cutin: 0.88,  // 사선 일본 애니 바이저 컷인
  glint: 1.22,  // 바이저 중앙 섬광 + 1프레임 반전
  beam: 1.65,   // 2프레임 임팩트 → 초거대 프리즘 빔 발사!
};
const MOTES = 68;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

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

// 황금 + 무지개 프리즘 광학 링 텍스처
function makePrismRingTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.clearRect(0, 0, w, h);
    const cols = ['#ff2448', '#ffd84d', '#42f0ff', '#d46bff', '#ffffff'];
    [224, 196, 168, 134].forEach((r, idx) => {
      g.strokeStyle = cols[idx % cols.length];
      g.shadowColor = cols[idx % cols.length];
      g.shadowBlur = 12;
      g.lineWidth = idx === 0 ? 7 : 3.5;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    });
    // 8방위 광학 조준 눈금
    g.strokeStyle = '#ffffff'; g.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 145, cy + Math.sin(a) * 145);
      g.lineTo(cx + Math.cos(a) * 232, cy + Math.sin(a) * 232);
      g.stroke();
    }
  });
}

export function createPrismCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex, getCanvas }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 0.14~0.88 무대: 전방 가는 직선 예고선(Lux R 조준선!) + 3겹 황금/무지개 프리즘 고리 응축
  const aimLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 9.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff2448', transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  aimLine.rotation.x = Math.PI / 2;
  aimLine.renderOrder = 14;
  grp.add(aimLine);

  const aimCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 9.5, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  aimCore.rotation.x = Math.PI / 2;
  aimCore.renderOrder = 15;
  grp.add(aimCore);

  const ringTex = makePrismRingTex();
  const chargeRings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9 - i * 0.32, 1.9 - i * 0.32),
      new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 10 + i;
    grp.add(m);
    return m;
  });

  // 1.72~2.58: 초거대 진홍·황금·무지개 일직선 빔 + 3D 광구 돌진!
  const beamGrp = new THREE.Group();
  beamGrp.visible = false;
  grp.add(beamGrp);

  const beamOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.68, 8.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beamOuter.rotation.x = Math.PI / 2;
  beamOuter.renderOrder = 19;
  beamGrp.add(beamOuter);

  const beamMid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.4, 8.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff1e3c', transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beamMid.rotation.x = Math.PI / 2;
  beamMid.renderOrder = 20;
  beamGrp.add(beamMid);

  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 8.5, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.98, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beamCore.rotation.x = Math.PI / 2;
  beamCore.renderOrder = 21;
  beamGrp.add(beamCore);

  const beamHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#ffd84d', transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  beamHalo.renderOrder = 22;
  beamGrp.add(beamHalo);

  const beamStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, opacity: 1, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  beamStar.renderOrder = 24;
  beamGrp.add(beamStar);

  // 무지개 프리즘 충격파 링 3겹
  const shockGeo = new THREE.RingGeometry(0.14, 0.19, 24);
  const shockRings = ['#ff2448', '#ffd84d', '#42f0ff'].map((col) => {
    const m = new THREE.Mesh(
      shockGeo,
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 23;
    beamGrp.add(m);
    return m;
  });

  // 떠다니는 황금 프리즘 빛 알갱이
  const mPos = new Float32Array(MOTES * 3);
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const mPts = new THREE.Points(
    mGeo,
    new THREE.PointsMaterial({ map: fxTex('dot'), color: '#ffe484', size: 0.04, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  mPts.frustumCulled = false;
  grp.add(mPts);
  const motes = [];
  for (let i = 0; i < MOTES; i++) motes.push({ x: rnd(-3.2, 3.2), y: rnd(0.1, 2.6), z: rnd(-2.4, 2.4), vy: rnd(0.24, 0.62), ph: rnd(0, Math.PI * 2) });

  // 배경 2장 미리 로드: 성층권 성당(/smash-bg/prism.webp) + 일본 애니 바이저 컷인(/smash-bg/prism-cutin.webp)
  let bgTex = null;
  let extTried = false;
  let cutinPreloaded = false;
  function tryLoadExtBg() {
    if (typeof Image === 'undefined') return;
    if (!cutinPreloaded) {
      cutinPreloaded = true;
      const ci = new Image();
      ci.src = '/smash-bg/prism-cutin.webp';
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
    img.src = '/smash-bg/prism.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      g.fillStyle = '#180c1c'; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#180c1c');
  const darkBg = new THREE.Color('#0c040a');

  // ── 화면 위 2D 일본 애니 작화 레이어 (z-index: 45, 대사 #smash-line z-index: 60 아래) ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-prism';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    const betaDark = buildBetaFlashSvg('#000000');
    const betaWhite = buildBetaFlashSvg('#ffffff');
    ui.innerHTML = `
      <!-- 1) 히트스톱 황금·진홍 만화 집중선 (0.00~0.14) -->
      <svg class="hsbeta" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;filter:drop-shadow(0 0 8px #ffd84d)">${betaWhite}</svg>

      <!-- 2) 0.88~1.65 사선 일본 애니 바이저 컷인 (prism-cutin.webp + 황금/진홍 테두리 + 바이저 섬광) -->
      <div class="cutwrap" style="position:absolute;inset:0;opacity:0">
        <div class="cutrim" style="position:absolute;inset:-4%;background:linear-gradient(90deg,#ff1e3c,#ffd84d 50%,#42f0ff);clip-path:polygon(0 18%,100% 7%,100% 82%,0 93%)"></div>
        <div class="cutink" style="position:absolute;inset:-4%;background:#000000;clip-path:polygon(0 19.8%,100% 8.8%,100% 80.2%,0 91.2%)"></div>
        <div class="cutmask" style="position:absolute;inset:-4%;overflow:hidden;clip-path:polygon(0 21.4%,100% 10.4%,100% 78.6%,0 89.6%)">
          <img class="cutimg" src="/smash-bg/prism-cutin.webp" alt="" style="width:100%;height:100%;object-fit:cover;object-position:50% 44%;transform:scale(1.05);filter:contrast(1.12) saturate(1.14)"/>
        </div>
        <!-- 1.22 바이저 중앙 황금·진홍 4각 섬광 + 무지개 프리즘 베기 -->
        <svg class="gstar" viewBox="0 0 200 200" style="position:absolute;left:52.2%;top:43.5%;width:min(46vh,50vw);height:min(46vh,50vw);transform:translate(-50%,-50%) scale(0);opacity:0;filter:drop-shadow(0 0 16px #ffd84d)">
          <path d="M100 0 L108 88 L200 100 L108 112 L100 200 L92 112 L0 100 L92 88 Z" fill="#ffffff"/>
          <path d="M100 24 L106 91 L176 100 L106 109 L100 176 L94 109 L24 100 L94 91 Z" fill="#ff1e3c" opacity=".68"/>
          <circle cx="100" cy="100" r="11" fill="#ffffff"/>
        </svg>
        <div class="gslash" style="position:absolute;left:-12%;right:-12%;top:43.5%;height:1.3vh;margin-top:-.65vh;background:linear-gradient(90deg,transparent 4%,#ff1e3c 22%,#ffd84d 38%,#ffffff 50%,#42f0ff 64%,#d46bff 80%,transparent 96%);box-shadow:0 0 2.2vh #ffffff,0 0 5vh #ffd84d;opacity:0;transform:rotate(-15deg) scaleX(0)"></div>
      </div>

      <!-- 3) 1.65~1.73 2프레임 흑백/진홍·황금 임팩트 프레임 -->
      <div class="imp1" style="position:absolute;inset:0;background:#ffffff;opacity:0">
        <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          ${betaDark}
          <rect x="0" y="218" width="1000" height="126" fill="#000000"/>
          <polygon points="0,281 420,248 500,145 580,248 1000,281 580,314 500,417 420,314" fill="#ffffff"/>
        </svg>
      </div>
      <div class="imp2" style="position:absolute;inset:0;background:#12040a;opacity:0">
        <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
          ${betaWhite}
          <rect x="0" y="196" width="1000" height="170" fill="#ff1e3c"/>
          <rect x="0" y="232" width="1000" height="98" fill="#ffd84d"/>
          <rect x="0" y="256" width="1000" height="50" fill="#ffffff"/>
        </svg>
      </div>

      <!-- 4) 1.72~2.58 초거대 일직선 프리즘 빔(진홍 + 황금 + 무지개 굴절 + 집중선) -->
      <svg class="bf" viewBox="0 0 1000 562" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:50% 48%">
        <defs>
          <linearGradient id="prismGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#42f0ff" stop-opacity="0"/>
            <stop offset="14%" stop-color="#42f0ff" stop-opacity=".85"/>
            <stop offset="28%" stop-color="#ffd84d" stop-opacity=".95"/>
            <stop offset="42%" stop-color="#ff1e3c" stop-opacity="1"/>
            <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
            <stop offset="58%" stop-color="#ff1e3c" stop-opacity="1"/>
            <stop offset="72%" stop-color="#ffd84d" stop-opacity=".95"/>
            <stop offset="86%" stop-color="#d46bff" stop-opacity=".85"/>
            <stop offset="100%" stop-color="#d46bff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <g opacity=".42">${betaWhite}</g>
        <!-- 무지개 외곽 굴절 광선 -->
        <rect x="-20" y="120" width="1040" height="322" fill="url(#prismGrad)" style="filter:drop-shadow(0 0 18px #ffd84d)"/>
        <!-- 진홍·황금 고속 스파크 선 -->
        <g fill="none" stroke="#ffffff" stroke-width="4" opacity=".9">
          <line x1="0" y1="242" x2="1000" y2="242"/>
          <line x1="0" y1="320" x2="1000" y2="320"/>
        </g>
        <g fill="none" stroke="#ff1e3c" stroke-width="10" opacity=".85">
          <polyline points="0,192 220,210 460,180 720,208 1000,188"/>
          <polyline points="0,370 260,352 540,382 780,354 1000,374"/>
        </g>
      </svg>

      <!-- 5) 영화 검은 띠 -->
      <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#000"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#000"></div>

      <!-- 6) 섬광 (band보다 아래!) -->
      <div class="flash" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,#ffffff 0%,#ffe680 30%,#ff1e3c 68%,#000000 100%);opacity:0"></div>

      <!-- 7) 수묵 + 황금·진홍 사선 필살기 띠 (1.74~2.58, 섬광 위 레이어!) -->
      <div class="band" style="position:absolute;left:-14vw;right:-14vw;bottom:14.5vh;padding:2.0vh 14vw;background:linear-gradient(90deg,transparent 0%,#080205 10%,#240812 50%,#080205 90%,transparent 100%);border-top:.45vh solid #ffd84d;border-bottom:.38vh solid #ff1e3c;box-shadow:0 0 30px rgba(255,216,77,.5);text-align:center;opacity:0;transform:rotate(-5deg) translateX(-115%)">
        <div style="display:inline-flex;align-items:center;gap:1.4vw">
          <span style="display:inline-block;padding:.35vh .95vw;background:linear-gradient(135deg,#ff1e3c,#ffd84d);border:.24vh solid #ffffff;color:#140308;font-size:min(4.0vh,5.4vw);line-height:1;letter-spacing:0;box-shadow:0 0 16px rgba(255,216,77,.8)">光</span>
          <div style="text-align:left">
            <div style="font-size:min(5.6vh,7.6vw);color:#ffffff;letter-spacing:.1em;line-height:1;text-shadow:.32vh .32vh 0 #ff1e3c,-.2vh -.2vh 0 #000,0 0 22px rgba(255,216,77,.95)">파이널 프리즘 버스터</div>
            <div class="who" style="font-size:min(2.0vh,3.0vw);color:#ffe89c;letter-spacing:.16em;margin-top:.5vh;text-shadow:0 0 8px #000"></div>
          </div>
        </div>
      </div>`;
    document.body.appendChild(ui);
    ui.hsbeta = ui.querySelector('.hsbeta');
    ui.cutwrap = ui.querySelector('.cutwrap');
    ui.cutimg = ui.querySelector('.cutimg');
    ui.gstar = ui.querySelector('.gstar');
    ui.gslash = ui.querySelector('.gslash');
    ui.imp1 = ui.querySelector('.imp1');
    ui.imp2 = ui.querySelector('.imp2');
    ui.bf = ui.querySelector('.bf');
    ui.flash = ui.querySelector('.flash');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    return ui;
  }

  function clearFilter(c) {
    const cv = getCanvas?.();
    if (cv && c?.filtered) { cv.style.filter = ''; c.filtered = false; }
  }

  function hide(c) {
    grp.visible = false;
    beamGrp.visible = false;
    clearFilter(c);
    if (ui) ui.style.display = 'none';
  }

  return {
    preload: tryLoadExtBg,
    hide,
    start(c, label) {
      c.fired = false;
      c.filtered = false;
      const o = overlay();
      if (o) {
        o.style.display = 'block';
        o.who.textContent = label || '';
        o.hsbeta.style.opacity = '0';
        o.cutwrap.style.opacity = '0';
        o.gstar.style.opacity = '0';
        o.gslash.style.opacity = '0';
        o.imp1.style.opacity = '0';
        o.imp2.style.opacity = '0';
        o.bf.style.opacity = '0';
        o.flash.style.opacity = '0';
        o.band.style.opacity = '0';
      }
      tryLoadExtBg();
    },
    frame(c, e, D, dt, ball) {
      const ch = c.char, p = ch.group.position;
      const yaw = ch.group.rotation.y, f = Math.cos(yaw) >= 0 ? -1 : 1;
      const ret = D - 0.62;
      const inStage = e >= WT_P.stage && e < ret;

      // ── 3D 전용 무대 & 조명 ──
      if (inStage) {
        grp.visible = true;
        stageShow.clear();
        stageShow.add(root);
        const showChar = e < WT_P.cutin;
        if (showChar) { stageShow.add(topOf(ch.group)); stageShow.add(topOf(ball)); }
        else stageShow.add(topOf(ball));

        stageLight.sky.set(showChar ? '#ffe6c4' : '#260812');
        stageLight.ground.set(showChar ? '#361622' : '#080205');
        stageLight.hi = showChar ? 1.65 : 0.7;
        stageLight.sun.set(showChar ? '#fff0c8' : '#ffd84d');
        stageLight.si = showChar ? 2.1 : 0.9;
        stageLight.sunPos.set(1.4, 4.5, -f * 2.0);

        const bg = showChar ? getBg() : null;
        if (bg) fitBg(bg, 1.04 + 0.08 * lin(e, WT_P.stage, WT_P.cutin));
        c.stage = { show: stageShow, bg: showChar ? (bg || fallbackBg) : darkBg, light: stageLight };

        // 0.14~0.88: 전방 가는 직선 예고선(Lux R 조준선!) + 3겹 프리즘 고리 응축
        aimLine.visible = aimCore.visible = showChar;
        chargeRings.forEach((m) => { m.visible = showChar; });
        if (showChar) {
          const rk = lin(e, WT_P.stage, WT_P.cutin);
          const aimGrow = easeOut(lin(e, WT_P.stage, WT_P.stage + 0.18));
          const pulse = 1 + Math.sin(e * 45) * 0.25;
          aimLine.position.set(p.x, 1.04, p.z + f * 4.5);
          aimLine.scale.set(pulse * (1 + rk * 1.4), aimGrow, pulse * (1 + rk * 1.4));
          aimCore.position.set(p.x, 1.04, p.z + f * 4.5);
          aimCore.scale.set(pulse, aimGrow, pulse);
          chargeRings.forEach((m, i) => {
            const k = easeOut(lin(e, WT_P.stage + i * 0.06, WT_P.stage + 0.34 + i * 0.06));
            const squeeze = 1 - 0.32 * rk;
            m.position.set(p.x, 1.04, p.z + f * (0.25 + i * 0.48 * (1 - 0.35 * rk)));
            m.lookAt(p.x, 1.04, p.z + f * 5);
            m.scale.setScalar((0.15 + 0.95 * k) * squeeze);
            m.rotation.z = e * (i % 2 ? -3.4 : 3.4) + i;
          });
        }

        // 떠다니는 황금 프리즘 빛 알갱이
        for (let i = 0; i < MOTES; i++) {
          const s = motes[i];
          const y = ((s.y + e * s.vy) % 2.55) + 0.05;
          mPos[i * 3] = p.x + s.x + Math.sin(e * 2.2 + s.ph) * 0.14;
          mPos[i * 3 + 1] = y;
          mPos[i * 3 + 2] = p.z + s.z + Math.cos(e * 1.8 + s.ph) * 0.14;
        }
        mGeo.attributes.position.needsUpdate = true;
        mPts.visible = true;
      } else {
        grp.visible = false;
        c.stage = null;
      }

      // ── 1.72~2.58: 초거대 진홍·황금·무지개 프리즘 빔 돌진! ──
      const inBeam = e >= WT_P.beam + 0.07 && e < ret;
      beamGrp.visible = inBeam;
      if (inBeam) {
        const tk = lin(e, WT_P.beam + 0.07, ret);
        const swell = easeOut(Math.min(1, tk / 0.14)) * (1 - 0.25 * lin(tk, 0.72, 1));
        const pulse = 1 + Math.sin(e * 62) * 0.08;
        beamGrp.position.set(p.x, 1.02, p.z - f * 0.6);
        beamOuter.scale.set(swell * pulse, 1, swell * pulse);
        beamMid.scale.set(swell * pulse, 1, swell * pulse);
        beamCore.scale.set(swell * pulse, 1, swell * pulse);
        beamHalo.position.set(0, 0, f * (0.2 + easeIn(tk) * 1.9));
        beamHalo.scale.setScalar(1.2 + swell * 2.4);
        beamStar.position.copy(beamHalo.position);
        beamStar.scale.setScalar(0.9 + swell * 1.9);
        beamStar.material.rotation = e * 6;
        shockRings.forEach((m, i) => {
          const rk = (tk * 2.8 + i * 0.33) % 1;
          m.position.set(0, 0, f * (-1.2 + rk * 3.4));
          m.rotation.z = e * (i % 2 ? -4 : 4);
          m.scale.setScalar(0.6 + rk * 5.2);
          m.material.opacity = (1 - rk) * 0.9;
        });
        if (!c.fired) {
          c.fired = true;
          fx.hit((emit) => {
            emit({ tex: 'star4', n: 12, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.16, grow: 5.8, life: 0.36, speed: 3.0, up: 0.3, add: true });
            emit({ tex: 'dot', n: 26, color: ['#ffffff', '#ffd84d', '#ff1e3c'], size: 0.04, grow: 0.3, life: 0.44, speed: 5.0, up: 0.8, drag: 3.0, add: true });
          }, [p.x, 1.02, p.z], 3);
        }
      }

      // ── 카메라 워크 ──
      const sh = (amp) => (Math.random() - 0.5) * amp;
      if (c.cam) {
        if (e < WT_P.stage) {
          const k = ease(e / WT_P.stage);
          tA.set(p.x + f * 0.72, 1.12, p.z + f * (2.6 - k * 0.35));
          tB.set(p.x, 1.02, p.z);
          setCam(tA, tB, 46 - k * 5, k);
        } else if (e < WT_P.cutin) {
          const k = lin(e, WT_P.stage, WT_P.cutin);
          tA.set(p.x + f * (0.55 - k * 0.38), 1.04 + k * 0.1, p.z + f * (2.75 - k * 0.55));
          tB.set(p.x, 1.04, p.z);
          setCam(tA, tB, 46 - k * 7, 1);
        } else if (e < ret) {
          const tk = Math.max(0, lin(e, WT_P.beam, ret));
          const shake = tk > 0 ? 0.13 * (1 - tk * 0.45) : 0;
          tA.set(p.x + sh(shake), 1.02 + sh(shake * 0.65), p.z + f * 2.15);
          tB.set(p.x, 1.0, p.z - f * 1.4);
          setCam(tA, tB, 54 - tk * 16, 1);
        } else {
          const rk = 1 - ease(lin(e, ret, D - 0.3));
          tA.set(p.x, 1.02, p.z + f * 2.15);
          tB.set(p.x, 1.0, p.z);
          setCam(tA, tB, 38, rk);
        }
      }

      // ── 2D 일본 애니 작화 레이어 ──
      const o = overlay();
      if (!o) return;

      o.hsbeta.style.opacity = e < WT_P.stage ? '0.92' : '0';

      const inCutin = e >= WT_P.cutin && e < WT_P.beam;
      if (inCutin) {
        const snapIn = easeOut(lin(e, WT_P.cutin, WT_P.cutin + 0.08));
        const stepT = Math.floor((e - WT_P.cutin) * 14) / 14;
        const jx = e < WT_P.cutin + 0.12 || (e >= WT_P.glint && e < WT_P.glint + 0.12) ? Math.sin(stepT * 190) * 1.1 : 0;
        const jy = e < WT_P.cutin + 0.12 || (e >= WT_P.glint && e < WT_P.glint + 0.12) ? Math.cos(stepT * 230) * 0.7 : 0;
        o.cutwrap.style.opacity = '1';
        o.cutwrap.style.transform = `translate(${((1 - snapIn) * -18 + jx).toFixed(2)}%, ${jy.toFixed(2)}%)`;
        const invert = e >= WT_P.glint && e < WT_P.glint + 0.048;
        o.cutimg.style.transform = `scale(${(1.04 + 0.1 * stepT).toFixed(3)})`;
        o.cutimg.style.filter = invert
          ? 'grayscale(1) invert(1) contrast(3.0) drop-shadow(0 0 12px #ffd84d)'
          : 'contrast(1.14) saturate(1.16)';
        const gk = spike(e, WT_P.glint, 0.02, 0.34, 1);
        o.gstar.style.opacity = gk.toFixed(2);
        o.gstar.style.transform = `translate(-50%,-50%) scale(${(0.2 + 1.2 * gk).toFixed(3)}) rotate(${(stepT * 26).toFixed(1)}deg)`;
        const sk = spike(e, WT_P.glint, 0.015, 0.18, 1);
        o.gslash.style.opacity = sk.toFixed(2);
        o.gslash.style.transform = `rotate(-15deg) scaleX(${(0.15 + 0.95 * easeOut(lin(e, WT_P.glint - 0.015, WT_P.glint + 0.045))).toFixed(3)})`;
      } else {
        o.cutwrap.style.opacity = '0';
      }

      o.imp1.style.opacity = e >= WT_P.beam && e < WT_P.beam + 0.042 ? '1' : '0';
      o.imp2.style.opacity = e >= WT_P.beam + 0.042 && e < WT_P.beam + 0.084 ? '1' : '0';

      const inBf = e >= WT_P.beam + 0.07 && e < ret;
      if (inBf) {
        const tk = lin(e, WT_P.beam + 0.07, ret);
        const pop = easeOut(Math.min(1, tk / 0.1));
        const stepB = Math.floor((e - WT_P.beam) * 16);
        const sy = 0.65 + pop * 0.5 + (stepB % 2 ? 0.08 : -0.05);
        o.bf.style.opacity = (1 - lin(tk, 0.66, 0.98)).toFixed(2);
        o.bf.style.transform = `scaleY(${sy.toFixed(3)})`;
      } else {
        o.bf.style.opacity = '0';
      }

      o.flash.style.opacity = Math.max(
        spike(e, WT_P.cutin, 0.01, 0.09, 0.42),
        spike(e, WT_P.glint, 0.01, 0.1, 0.38),
        spike(e, ret, 0.03, 0.18, 0.68),
      ).toFixed(2);

      const b0 = 1.74, b1 = ret;
      const inK = easeOut(lin(e, b0, b0 + 0.09)), outK = ease(lin(e, b1 - 0.09, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-5deg) translateX(${(1 - inK) * -108 + outK * 112 + (e - b0) * 3.2}%)`;

      const cv = getCanvas?.();
      if (cv) {
        let filt = '';
        if (e < WT_P.stage) filt = 'grayscale(1) contrast(2.2)';
        if (filt) { cv.style.filter = filt; c.filtered = true; }
        else if (c.filtered) { cv.style.filter = ''; c.filtered = false; }
      }
      void dt;
    },
  };
}
