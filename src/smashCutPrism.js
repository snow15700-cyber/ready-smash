// 👁️ 신화 스매시 '파이널 프리즘 버스터' — 3D 시네마틱 진홍 광학 바이저 + 황금/무지개 프리즘 초거대 빔 (smash-legend.md 6-2):
//   기존 신화 스매시(별의 심판 · 결계 : 삼위일체 · 이터널 블리자드)와 같은 순수 3D 시네마틱 톤(일본 애니 작화/집중선 없음).
//   0.00~0.15 ❗ 예고·히트스톱
//   0.15~0.50 3D 얼굴 스냅 줌: 내 캐릭터 얼굴에 진홍·황금 광학 바이저 장착 + 바이저 틈에서 진홍 안광 점화
//   0.50~1.55 성층권 궤도 성당(/smash-bg/prism.webp) 로우 앵글: 전방 가는 직선 예고선(조준선) + 3겹 황금·무지개 프리즘 고리 응축 + 하단 사선 띠 '👁️ 파이널 프리즘 버스터'
//   1.55~1.92 정면 클로즈업 바이저 과충전 + 십자 별빛 응축(0.1초 정적)
//   1.92~2.58 '콰아아앙—!' 진홍 핵 + 황금·무지개 외곽 초거대 3D 일직선 프리즘 빔 발사 + 충격파 고리 + 화면 반동
//   D-0.62 탁구대 복귀 · D-0.3 카메라 원복(공정함 유지)
import * as THREE from 'three';
import { fxTex } from './fx.js';
import { canvasTex } from './util.js';

export const WT_P = {
  zoom: 0.15,   // 3D 얼굴 스냅 줌 + 광학 바이저 장착
  stage: 0.50,  // 성층권 성당 무대 + 직선 예고선 + 프리즘 고리 응축
  charge: 1.55, // 정면 클로즈업 과충전 + 십자 섬광(정적)
  beam: 1.92,   // 초거대 3D 프리즘 빔 발사!
};
const MOTES = 72;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) * (1 - x) * (1 - x));
const back = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const s = 1.7; x -= 1; return 1 + x * x * ((s + 1) * x + s); };
const lin = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
const rnd = (a, b) => a + Math.random() * (b - a);
const spike = (e, at, up, down, amp) => (e < at - up ? 0 : e < at ? amp * (1 - (at - e) / up) : amp * (1 - lin(e, at, at + down)));

// 바닥 황금·진홍 궤도 마법진 텍스처
function prismFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 10, m, m, m);
    gr.addColorStop(0, 'rgba(255,220,120,0.42)');
    gr.addColorStop(0.45, 'rgba(255,40,72,0.24)');
    gr.addColorStop(0.82, 'rgba(66,240,255,0.12)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,216,77,0.85)'; g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, 220, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,40,72,0.75)'; g.lineWidth = 3;
    g.beginPath(); g.arc(m, m, 168, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(m + Math.cos(a) * 140, m + Math.sin(a) * 140);
      g.lineTo(m + Math.cos(a) * 232, m + Math.sin(a) * 232);
      g.stroke();
    }
  });
}

// 황금·무지개 프리즘 광학 링 텍스처
function makePrismRingTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2;
    g.clearRect(0, 0, w, h);
    const cols = ['#ff1e3c', '#ffd84d', '#42f0ff', '#d46bff'];
    [224, 198, 172, 142].forEach((r, idx) => {
      g.strokeStyle = cols[idx % cols.length];
      g.shadowColor = cols[idx % cols.length];
      g.shadowBlur = 10;
      g.lineWidth = idx === 0 ? 6 : 3.5;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    });
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150);
      g.lineTo(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
      g.stroke();
    }
  });
}

// 내 3D 캐릭터 얼굴에 장착되는 진홍·황금 광학 바이저 3D 소품
function makeVisorProp() {
  const g = new THREE.Group();
  // 흰색·황금 메탈릭 프레임(머리 앞면 곡면)
  const frameMat = new THREE.MeshStandardMaterial({ color: '#f5f2ea', metalness: 0.55, roughness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd84d', metalness: 0.72, roughness: 0.22, emissive: '#7a4a00', emissiveIntensity: 0.35 });
  const lensMat = new THREE.MeshBasicMaterial({ color: '#ff1e3c', side: THREE.DoubleSide });
  const slitMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  const frame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.174, 0.172, 0.088, 24, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    frameMat,
  );
  frame.position.y = 0.015;
  g.add(frame);

  const trimTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.177, 0.177, 0.014, 24, 1, true, Math.PI * 0.65, Math.PI * 0.70),
    goldMat,
  );
  trimTop.position.y = 0.056;
  g.add(trimTop);

  const trimBot = trimTop.clone();
  trimBot.position.y = -0.026;
  g.add(trimBot);

  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.176, 0.176, 0.044, 24, 1, true, Math.PI * 0.70, Math.PI * 0.60),
    lensMat,
  );
  lens.position.y = 0.015;
  g.add(lens);

  const slit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.179, 0.179, 0.014, 24, 1, true, Math.PI * 0.72, Math.PI * 0.56),
    slitMat,
  );
  slit.position.y = 0.015;
  g.add(slit);

  // 양옆 귀 쪽 황금 다이얼(바이저 조절 장치)
  const dialGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.018, 16);
  dialGeo.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    const dial = new THREE.Mesh(dialGeo, goldMat);
    dial.position.set(s * 0.168, 0.015, -0.04);
    g.add(dial);
  }

  // 바이저 중앙 십자 섬광 스프라이트
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffe484', transparent: true, opacity: 0,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  glint.position.set(0, 0.015, -0.195);
  glint.renderOrder = 22;
  g.add(glint);
  g.userData.glint = glint;
  g.userData.slitMat = slitMat;
  g.userData.noFocus = true;
  return g;
}

export function createPrismCut({ camera, fx, root, setCam, fitBg, stageShow, stageLight, topOf, onTex }) {
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const grp = new THREE.Group();
  grp.visible = false;
  root.add(grp);

  // 바닥 궤도 마법진
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 36),
    new THREE.MeshBasicMaterial({ map: prismFloorTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  floor.rotation.x = -Math.PI / 2;
  grp.add(floor);

  // 내 캐릭터 머리 위 3D 광학 바이저
  const visor = makeVisorProp();

  // 전방 가는 직선 예고선(조준선 — Lux R 스타일!)
  const aimOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 12, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff1e3c', transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  aimOuter.rotation.x = Math.PI / 2;
  aimOuter.renderOrder = 14;
  grp.add(aimOuter);

  const aimCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 12, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.96, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  aimCore.rotation.x = Math.PI / 2;
  aimCore.renderOrder = 15;
  grp.add(aimCore);

  // 3겹 황금·무지개 프리즘 차징 고리
  const ringTex = makePrismRingTex();
  const chargeRings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85 - i * 0.3, 1.85 - i * 0.3),
      new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 10 + i;
    grp.add(m);
    return m;
  });

  // 눈앞 공에서 응축되는 황금·진홍 에너지 코어
  const chargeOrb = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'), color: '#ffd84d', transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  chargeOrb.renderOrder = 18;
  grp.add(chargeOrb);

  // 1.92~2.58: 초거대 3D 프리즘 일직선 빔 (무지개 외곽 + 황금 + 진홍 + 순백 코어!)
  const beamGrp = new THREE.Group();
  beamGrp.visible = false;
  grp.add(beamGrp);

  const beamPrism = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.56, 13, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: '#42f0ff', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beamPrism.rotation.x = Math.PI / 2;
  beamPrism.renderOrder = 18;
  beamGrp.add(beamPrism);

  const beamGold = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.38, 13, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.68, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beamGold.rotation.x = Math.PI / 2;
  beamGold.renderOrder = 19;
  beamGrp.add(beamGold);

  const beamCrimson = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.25, 13, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff1e3c', transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide }),
  );
  beamCrimson.rotation.x = Math.PI / 2;
  beamCrimson.renderOrder = 20;
  beamGrp.add(beamCrimson);

  const beamCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 13, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.98, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beamCore.rotation.x = Math.PI / 2;
  beamCore.renderOrder = 21;
  beamGrp.add(beamCore);

  // 발사구 거대 4각 섬광 + 충격파 고리 4겹
  const muzzleStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'), color: '#ffffff', transparent: true, opacity: 1,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }));
  muzzleStar.renderOrder = 24;
  beamGrp.add(muzzleStar);

  const shockGeo = new THREE.RingGeometry(0.22, 0.29, 28);
  const shockRings = ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'].map((col) => {
    const m = new THREE.Mesh(
      shockGeo,
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.renderOrder = 22;
    beamGrp.add(m);
    return m;
  });

  // 떠다니는 황금·프리즘 빛 알갱이
  const mPos = new Float32Array(MOTES * 3);
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const mPts = new THREE.Points(
    mGeo,
    new THREE.PointsMaterial({ map: fxTex('star4'), color: '#ffe484', size: 0.11, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  mPts.frustumCulled = false;
  grp.add(mPts);
  const motes = [];
  for (let i = 0; i < MOTES; i++) motes.push({ x: rnd(-3.4, 3.4), y: rnd(0.15, 3.0), z: rnd(-2.8, 2.8), vy: rnd(0.3, 0.72), ph: rnd(0, Math.PI * 2) });

  // 성층권 성당 배경(/smash-bg/prism.webp) 미리 로드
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
    img.src = '/smash-bg/prism.webp';
  }
  function getBg() {
    tryLoadExtBg();
    if (bgTex || typeof document === 'undefined') return bgTex;
    bgTex = canvasTex(1024, 576, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#0c1026'); gr.addColorStop(0.55, '#2c1428'); gr.addColorStop(1, '#5c301c');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    onTex?.(bgTex);
    return bgTex;
  }
  const fallbackBg = new THREE.Color('#180c1c');

  // ── 화면 위 2D: 영화 검은 띠 · 기존 신화 스매시 스타일 사선 필살기 띠 · 발사 섬광 (만화 집중선/애니 컷인 없음!) ──
  let ui = null;
  function overlay() {
    if (ui || typeof document === 'undefined') return ui;
    ui = document.createElement('div');
    ui.id = 'smash-cut-prism';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden;display:none;font-family:"Black Han Sans",Jua,sans-serif;';
    ui.innerHTML = `
      <!-- 1) 영화 검은 띠 -->
      <div style="position:absolute;left:0;right:0;top:0;height:9.5vh;background:#000"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:9.5vh;background:#000"></div>

      <!-- 2) 발사 순간 프리즘 섬광 (band 아래) -->
      <div class="flash" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,#ffffff 0%,rgba(255,224,102,.85) 32%,rgba(255,30,60,.52) 68%,rgba(16,4,10,0) 100%);opacity:0"></div>

      <!-- 3) 기존 신화 스매시 톤의 사선 타이틀 띠 (0.62~2.45) -->
      <div class="band" style="position:absolute;left:-14vw;right:-14vw;bottom:14vh;padding:2.0vh 14vw;background:linear-gradient(90deg,transparent 0%,rgba(22,6,14,.92) 12%,rgba(68,14,28,.94) 50%,rgba(22,6,14,.92) 88%,transparent 100%);border-top:.38vh solid #ffd84d;border-bottom:.32vh solid #ff1e3c;box-shadow:0 0 28px rgba(255,216,77,.42);text-align:center;opacity:0;transform:rotate(-4deg) translateX(-115%)">
        <div style="font-size:min(5.6vh,7.4vw);color:#fffdf5;letter-spacing:.1em;line-height:1.05;text-shadow:0 0 18px rgba(255,216,77,.9),0 .3vh 0 #991028">👁️ 파이널 프리즘 버스터</div>
        <div class="who" style="font-size:min(2.1vh,3.1vw);color:#ffe89c;letter-spacing:.15em;margin-top:.45vh;text-shadow:0 0 8px #000"></div>
      </div>`;
    document.body.appendChild(ui);
    ui.flash = ui.querySelector('.flash');
    ui.band = ui.querySelector('.band');
    ui.who = ui.querySelector('.who');
    return ui;
  }

  function detachVisor(c) {
    if (visor.parent) visor.parent.remove(visor);
    if (c?.char?.body) { c.char.body.position.y = 0; c.char.body.rotation.x = 0; }
  }

  function hide(c) {
    grp.visible = false;
    beamGrp.visible = false;
    detachVisor(c);
    if (ui) ui.style.display = 'none';
  }

  return {
    preload: tryLoadExtBg,
    hide,
    start(c, label) {
      c.fired = false;
      c.visorOn = false;
      const o = overlay();
      if (o) {
        o.style.display = 'block';
        o.who.textContent = label || '';
        o.flash.style.opacity = '0';
        o.band.style.opacity = '0';
      }
      tryLoadExtBg();
    },
    frame(c, e, D, dt, ball) {
      const ch = c.char, p = ch.group.position;
      const yaw = ch.group.rotation.y, f = Math.cos(yaw) >= 0 ? -1 : 1;
      const ret = D - 0.62;
      const inStage = e >= WT_P.zoom && e < ret;

      // 내 캐릭터 머리에 3D 광학 바이저 장착 (0.15~ret)
      if (inStage && ch.head) {
        if (visor.parent !== ch.head) ch.head.add(visor);
        const popK = back(lin(e, WT_P.zoom, WT_P.zoom + 0.14));
        visor.scale.setScalar(0.6 + 0.4 * popK);
        const glint = visor.userData.glint;
        const gk = Math.max(
          spike(e, WT_P.zoom + 0.16, 0.04, 0.2, 0.9),
          spike(e, WT_P.beam - 0.1, 0.06, 0.22, 1.35),
        );
        glint.material.opacity = Math.min(1, gk);
        glint.scale.setScalar(0.18 + 0.58 * gk);
        glint.material.rotation = e * 4.5;
        visor.userData.slitMat.opacity = 0.72 + 0.28 * Math.sin(e * 38);
      } else {
        detachVisor(c);
      }

      // ── 3D 전용 무대 & 조명 ──
      if (inStage) {
        grp.visible = true;
        stageShow.clear();
        stageShow.add(root);
        stageShow.add(topOf(ch.group));
        stageShow.add(topOf(ball));

        const firing = e >= WT_P.beam;
        stageLight.sky.set(firing ? '#fff2cc' : '#f4e0c8');
        stageLight.ground.set(firing ? '#521828' : '#2a1220');
        stageLight.hi = firing ? 2.1 : 1.65;
        stageLight.sun.set(firing ? '#ffffff' : '#ffe6a8');
        stageLight.si = firing ? 2.8 : 2.1;
        stageLight.sunPos.set(1.5, 4.5, -f * 2.2);

        const bg = getBg();
        if (bg) fitBg(bg, 1.03 + 0.09 * lin(e, WT_P.stage, ret));
        c.stage = { show: stageShow, bg: bg || fallbackBg, light: stageLight };

        // 캐릭터 살짝 부양 + 발사 시 뒤로 살짝 반동
        const lift = e >= WT_P.stage ? 0.18 * ease(lin(e, WT_P.stage, WT_P.stage + 0.35)) * (1 - lin(e, ret - 0.25, ret)) : 0;
        const recoil = firing ? -0.14 * Math.exp(-(e - WT_P.beam) * 6) : 0;
        ch.body.position.y = lift;
        ch.body.rotation.x = recoil;

        // 바닥 궤도 마법진
        floor.visible = e >= WT_P.stage;
        floor.position.set(p.x, 0.03, p.z);
        floor.rotation.z = e * 1.4;
        floor.scale.setScalar(0.3 + 0.8 * easeOut(lin(e, WT_P.stage, WT_P.stage + 0.35)));

        // 0.50~1.92: 전방 가는 직선 예고선(조준선) + 3겹 황금·무지개 프리즘 고리 응축!
        const aiming = e >= WT_P.stage && e < WT_P.beam;
        aimOuter.visible = aimCore.visible = aiming;
        chargeRings.forEach((m) => { m.visible = aiming; });
        chargeOrb.visible = aiming;
        if (aiming) {
          const rk = lin(e, WT_P.stage, WT_P.beam);
          const aimGrow = easeOut(lin(e, WT_P.stage, WT_P.stage + 0.22));
          const hush = e >= WT_P.beam - 0.12 ? 0.35 : 1; // 발사 0.1초 전 숨 고르기 정적!
          const pulse = (1 + Math.sin(e * 48) * 0.22) * hush;
          const eyeY = 1.12 + lift;
          aimOuter.position.set(p.x, eyeY, p.z + f * 6.0);
          aimOuter.scale.set(pulse * (1 + rk * 1.5), aimGrow, pulse * (1 + rk * 1.5));
          aimCore.position.set(p.x, eyeY, p.z + f * 6.0);
          aimCore.scale.set(pulse, aimGrow, pulse);

          chargeRings.forEach((m, i) => {
            const k = easeOut(lin(e, WT_P.stage + i * 0.07, WT_P.stage + 0.38 + i * 0.07));
            const squeeze = 1 - 0.58 * ease(lin(e, WT_P.charge, WT_P.beam));
            m.position.set(p.x, eyeY, p.z + f * (0.35 + i * 0.52 * squeeze));
            m.lookAt(p.x, eyeY, p.z + f * 8);
            m.scale.setScalar((0.18 + 0.95 * k) * squeeze);
            m.rotation.z = e * (i % 2 ? -3.2 : 3.2) + i;
          });

          chargeOrb.position.set(p.x, eyeY, p.z + f * 0.32);
          chargeOrb.scale.setScalar(0.22 + 0.72 * rk * (e >= WT_P.beam - 0.12 ? 1.45 : 1));
          chargeOrb.material.opacity = Math.min(1, rk * 1.4);
        }

        // 1.92~2.58: 초거대 3D 프리즘 일직선 빔 발사!
        const inBeam = e >= WT_P.beam && e < ret;
        beamGrp.visible = inBeam;
        if (inBeam) {
          const tk = lin(e, WT_P.beam, ret);
          const swell = easeOut(Math.min(1, tk / 0.11)) * (1 - 0.25 * lin(tk, 0.72, 1));
          const pulse = 1 + Math.sin(e * 68) * 0.09;
          const eyeY = 1.12 + lift;
          beamGrp.position.set(p.x, eyeY, p.z + f * 6.6);
          beamPrism.scale.set(swell * pulse * 1.05, 1, swell * pulse * 1.05);
          beamGold.scale.set(swell * pulse, 1, swell * pulse);
          beamCrimson.scale.set(swell * pulse, 1, swell * pulse);
          beamCore.scale.set(swell * pulse, 1, swell * pulse);
          muzzleStar.position.set(0, 0, -f * 6.25);
          muzzleStar.scale.setScalar(1.4 + swell * 2.2);
          muzzleStar.material.rotation = e * 6.5;

          shockRings.forEach((m, i) => {
            const rk = (tk * 2.9 + i * 0.25) % 1;
            m.position.set(0, 0, -f * 6.2 + f * rk * 9.5);
            m.rotation.z = e * (i % 2 ? -5 : 5);
            m.scale.setScalar(0.7 + rk * 4.8);
            m.material.opacity = (1 - rk) * 0.88;
          });

          if (!c.fired) {
            c.fired = true;
            fx.hit((emit) => {
              emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.14, grow: 9.5, life: 0.38, speed: 0, up: 0, add: true });
              emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.16, grow: 5.5, life: 0.42, speed: 3.4, up: 0.4, add: true });
              emit({ tex: 'dot', n: 26, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.042, grow: 0.3, life: 0.48, speed: 5.2, up: 0.7, drag: 2.8, add: true });
            }, [p.x, eyeY, p.z + f * 0.35], 3);
          }
        }

        // 떠다니는 황금·프리즘 빛 알갱이
        for (let i = 0; i < MOTES; i++) {
          const s = motes[i];
          const y = ((s.y + e * s.vy) % 2.8) + 0.1;
          mPos[i * 3] = p.x + s.x + Math.sin(e * 2.2 + s.ph) * 0.16;
          mPos[i * 3 + 1] = y;
          mPos[i * 3 + 2] = p.z + s.z + Math.cos(e * 1.9 + s.ph) * 0.16;
        }
        mGeo.attributes.position.needsUpdate = true;
        mPts.visible = true;
      } else {
        grp.visible = false;
        beamGrp.visible = false;
        c.stage = null;
      }

      // ── 순수 3D 시네마틱 카메라 워크 ──
      const sh = (amp) => (Math.random() - 0.5) * amp;
      if (c.cam) {
        if (e < WT_P.zoom) {
          const k = ease(e / WT_P.zoom);
          tA.set(p.x + f * 0.45, 1.18, p.z + f * (2.2 - k * 1.1));
          tB.set(p.x, 1.12, p.z);
          setCam(tA, tB, 46 - k * 10, k);
        } else if (e < WT_P.stage) {
          // 0.15~0.50: 내 캐릭터 얼굴 + 진홍 광학 바이저 스냅 클로즈업!
          const k = ease(lin(e, WT_P.zoom, WT_P.stage));
          tA.set(p.x + f * (0.16 - k * 0.06), 1.14, p.z + f * (0.98 - k * 0.12));
          tB.set(p.x, 1.12, p.z);
          setCam(tA, tB, 34 - k * 3, 1);
        } else if (e < WT_P.charge) {
          // 0.50~1.55: 성층권 성당 로우 앵글 — 캐릭터 + 직선 예고선 + 회전 프리즘 고리
          const k = ease(lin(e, WT_P.stage, WT_P.charge));
          tA.set(p.x + f * (0.95 - k * 0.35), 0.92 + k * 0.24, p.z + f * (2.55 - k * 0.4));
          tB.set(p.x, 1.12, p.z + f * 0.55);
          setCam(tA, tB, 46 - k * 5, 1);
        } else if (e < WT_P.beam) {
          // 1.55~1.92: 바이저 정면 클로즈업 + 발사 직전 응축!
          const k = ease(lin(e, WT_P.charge, WT_P.beam));
          tA.set(p.x + f * (0.38 - k * 0.28), 1.24, p.z + f * (1.35 - k * 0.25));
          tB.set(p.x, 1.24, p.z);
          setCam(tA, tB, 38 - k * 6, 1);
        } else if (e < ret) {
          // 1.92~2.58: 초거대 3D 프리즘 빔 발사 — 캐릭터와 거대 광선이 한눈에 보이는 와이드 사선 3/4 앵글 + 반동!
          const tk = lin(e, WT_P.beam, ret);
          const shake = 0.09 * (1 - tk * 0.55);
          tA.set(p.x + f * (2.65 + tk * 0.4) + sh(shake), 1.52 + sh(shake * 0.6), p.z + f * (2.85 + tk * 0.6));
          tB.set(p.x, 1.15, p.z + f * 1.45);
          setCam(tA, tB, 52 - tk * 6, 1);
        } else {
          const rk = 1 - ease(lin(e, ret, D - 0.3));
          tA.set(p.x + f * 1.5, 1.28, p.z + f * 2.6);
          tB.set(p.x, 1.12, p.z + f * 1.2);
          setCam(tA, tB, 44, rk);
        }
      }

      // ── 2D 영화 띠 · 사선 타이틀 띠 · 발사 섬광 ──
      const o = overlay();
      if (!o) return;
      o.flash.style.opacity = Math.max(
        spike(e, WT_P.stage, 0.02, 0.12, 0.35),
        spike(e, WT_P.beam, 0.02, 0.22, 0.88),
        spike(e, ret, 0.03, 0.18, 0.55),
      ).toFixed(2);

      const b0 = 0.62, b1 = 2.48;
      const inK = easeOut(lin(e, b0, b0 + 0.12)), outK = ease(lin(e, b1 - 0.12, b1));
      o.band.style.opacity = e > b0 && e < b1 ? '1' : '0';
      o.band.style.transform = `rotate(-4deg) translateX(${(1 - inK) * -108 + outK * 112 + (e - b0) * 1.8}%)`;
      void dt;
    },
  };
}
