// 🍳 신화 감정표현 4: 완벽한 반숙 (myth_bakery)
// 반숙 후라이 스매시 연장선 — 햇살 가득한 주방 쿠킹쇼 피날레 (통통 튀는 셰프 유연 모션 · 버터 크래클/마림바/천상 하프/딩동 벨 · 미슐랭 3스타 셰프 키스)
import * as THREE from 'three';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import { PADDLE_MODELS } from '../paddles.js';
import {
  clamp,
  lerp,
  lin,
  smoothstep,
  easeOut,
  easeOutBack,
  spike,
  spring,
  bump,
  evalKeys,
  fovKick,
} from './stage.js';

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

function hash01(i, salt = 1) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// 따뜻한 햇살 체크무늬 베이커리 주방 바닥 텍스처
function makeBakeryFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const tile = 48;
    for (let y = 0; y < w; y += tile) {
      for (let x = 0; x < w; x += tile) {
        const alt = ((x / tile) + (y / tile)) % 2 === 0;
        g.fillStyle = alt ? '#fff4dc' : '#f0cfa0';
        g.fillRect(x, y, tile, tile);
      }
    }
    g.globalCompositeOperation = 'destination-in';
    const mask = g.createRadialGradient(m, m, m * 0.45, m, m, m);
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.75, 'rgba(255,255,255,0.88)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = mask;
    g.fillRect(0, 0, w, w);
    g.globalCompositeOperation = 'source-over';
  });
}

// 3D 귀여운 셰프 모자 (Toque)
function makeChefHat(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#fffef9', roughness: 0.55 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: '#ffae24', roughness: 0.4 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.145, 0.12, 16), mat);
  band.position.y = 0.06;
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.152, 0.028, 16), ribbonMat);
  ribbon.position.y = 0.025;
  g.add(band, ribbon);
  const puffs = [
    [0, 0.19, 0, 0.145],
    [0.095, 0.16, 0.055, 0.10],
    [-0.095, 0.16, 0.055, 0.10],
    [0.065, 0.16, -0.085, 0.10],
    [-0.065, 0.16, -0.085, 0.10],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    m.position.set(x, y, z);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

// 3D 화이트 도자기 접시 + 윤기 좔좔 완벽한 반숙 계란 후라이
function makeEggPlate(scale = 1) {
  const g = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0.05 });
  const goldRimMat = new THREE.MeshStandardMaterial({ color: '#ffd052', roughness: 0.25, metalness: 0.72 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.045, 32), plateMat);
  plate.position.y = 0.022;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.015, 8, 36), goldRimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.044;
  g.add(plate, rim);

  const eggGrp = new THREE.Group();
  eggGrp.position.y = 0.048;

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fffef6', roughness: 0.28, metalness: 0.04 });
  const whiteMain = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.33, 0.026, 24), whiteMat);
  whiteMain.scale.set(1.12, 1, 0.94);
  const whiteLobe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.024, 18), whiteMat);
  whiteLobe1.position.set(0.14, -0.001, 0.09);
  const whiteLobe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.024, 18), whiteMat);
  whiteLobe2.position.set(-0.15, -0.001, -0.08);

  const yolkMat = new THREE.MeshStandardMaterial({
    color: '#ff9d0e',
    emissive: '#ff6e00',
    emissiveIntensity: 0.38,
    roughness: 0.08,
    metalness: 0.1,
  });
  const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.145, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), yolkMat);
  yolk.scale.set(1, 0.72, 1);
  yolk.position.set(0.01, 0.012, 0);

  const gloss = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 10, 8),
    new THREE.MeshBasicMaterial({ color: '#fffef5' }),
  );
  gloss.scale.set(1.2, 0.45, 0.8);
  gloss.position.set(-0.045, 0.092, 0.045);

  const herbMat = new THREE.MeshStandardMaterial({ color: '#3ea84b', roughness: 0.6 });
  const herb1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.02, 0), herbMat);
  herb1.position.set(0.17, 0.02, -0.06);
  const herb2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.016, 0), herbMat);
  herb2.position.set(-0.16, 0.02, 0.1);

  eggGrp.add(whiteMain, whiteLobe1, whiteLobe2, yolk, gloss, herb1, herb2);
  g.add(eggGrp);
  g.scale.setScalar(scale);
  return { g, eggGrp, yolk };
}

// 3D 반짝이는 은빛 클로슈 (서빙 돔 뚜껑)
function makeCloche(scale = 1) {
  const g = new THREE.Group();
  const silverMat = new THREE.MeshStandardMaterial({
    color: '#e8eef5',
    emissive: '#4a5568',
    emissiveIntensity: 0.14,
    metalness: 0.88,
    roughness: 0.16,
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    silverMat,
  );
  dome.scale.set(1, 0.82, 1);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.02, 8, 32), silverMat);
  lip.rotation.x = Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.08, 12), silverMat);
  stem.position.y = 0.39;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), silverMat);
  knob.position.y = 0.45;
  g.add(dome, lip, stem, knob);
  g.scale.setScalar(scale);
  return g;
}

// 3D 베이커리 서빙 카운터 테이블
function makeServingCounter() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#c48144', roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#8f5222', roughness: 0.78 });
  const topMat = new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.25, metalness: 0.06 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.64, 0.92), woodMat);
  body.position.y = 0.32;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.075, 1.04), topMat);
  top.position.y = 0.66;
  const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.04), trimMat);
  frontStrip.position.set(0, 0.56, 0.46);
  g.add(body, top, frontStrip);
  return g;
}

// 3D 패자용 작은 흰색 항복 냅킨
function makeWhiteNapkin() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.36, 6),
    new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.7 }),
  );
  stick.position.y = 0.18;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.18),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, side: THREE.DoubleSide }),
  );
  cloth.position.set(0.12, 0.28, 0);
  g.add(stick, cloth);
  return { g, cloth };
}

// 승자 TV 셰프 유연 바디 키프레임 (통통 리듬 → 웍질 토스 → 클로슈 극적 숙임/오픈 → 과장된 셰프 키스)
const CHEF_KEYS = [
  { t: 0.0, fwd: 0.08, side: -0.14, twist: 0.22, squash: 0.98, gaze: 0.9, hipRoll: 0.09, hRx: 0.04, hRy: 0.1, hRz: -0.06 },
  { t: 1.32, how: 'io', fwd: 0.12, side: 0.12, twist: 0.3, squash: 0.96, gaze: 0.9, hipRoll: -0.08, hRx: 0.05, hRy: 0.14, hRz: 0.06 },
  { t: 1.56, how: 'in', fwd: 0.34, side: 0.16, twist: 0.42, squash: 0.84, gaze: 0.85, hipRoll: -0.1, hRx: 0.14, hRy: 0.18, hRz: 0.08 },
  { t: 1.88, how: 'back', fwd: -0.22, side: -0.12, twist: -0.34, squash: 1.12, gaze: 0.92, hipRoll: 0.08, hRx: -0.16, hRy: -0.12, hRz: -0.08 },
  { t: 2.52, how: 'io', fwd: 0.42, side: 0.22, twist: -0.26, squash: 0.88, gaze: 0.85, hipRoll: -0.12, hRx: 0.18, hRy: -0.2, hRz: 0.1 },
  { t: 3.1, how: 'back', fwd: -0.14, side: -0.16, twist: 0.2, squash: 1.08, gaze: 0.95, hipRoll: 0.1, hRx: -0.1, hRy: 0.1, hRz: -0.1 },
  { t: 4.15, how: 'back', fwd: -0.25, side: -0.2, twist: 0.18, squash: 1.04, gaze: 0.95, hipRoll: 0.13, hRx: -0.14, hRy: -0.08, hRz: 0.16 },
  { t: 6.0, how: 'io', fwd: -0.24, side: -0.18, twist: 0.16, squash: 1.02, gaze: 0.95, hipRoll: 0.12, hRx: -0.12, hRy: -0.06, hRz: 0.14 },
];

// 쿠킹쇼 시네마틱 카메라 키프레임
const BAKERY_CAM_KEYS = [
  { t: 0.0, pos: [1.86, 1.86, 3.68], look: [0.0, 0.92, 0.2], fov: 45, roll: 0.03 },
  { t: 1.35, how: 'inout', pos: [0.22, 1.48, 3.04], look: [0.08, 0.95, 0.25], fov: 42, roll: -0.02 },
  { t: 2.52, how: 'io', pos: [0.58, 1.32, 2.34], look: [0.36, 0.92, 0.22], fov: 37, roll: 0.015 },
  { t: 3.85, how: 'out', pos: [0.26, 1.42, 2.96], look: [0.18, 0.96, -0.2], fov: 41, roll: -0.015 },
  { t: 4.75, how: 'io', pos: [-0.14, 1.44, 3.34], look: [-0.04, 0.95, -0.15], fov: 42, roll: 0.01 },
  { t: 6.0, how: 'io', pos: [-0.18, 1.45, 3.32], look: [-0.04, 0.95, -0.15], fov: 41.5, roll: 0 },
];

export const bakery = {
  id: 'myth_bakery',
  name: '완벽한 반숙',
  emo: '🍳',
  theme: 'bakery',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#3e1d08', '#ffae24', '#fffdf5'],

  playVictory(ctx) {
    // 1. 따뜻하고 화사한 햇살 주방/베이커리 황금 조명
    ctx.setLight({
      sky: new THREE.Color('#fff9e8'),
      ground: new THREE.Color('#d69a5c'),
      hi: 1.85,
      sun: new THREE.Color('#ffe59e'),
      si: 2.75,
      sunPos: new THREE.Vector3(2.4, 4.2, 3.6),
      sunAt: new THREE.Vector3(0.15, 0.85, 0.1),
    });

    // 2. 무대 소품: 체크무늬 주방 바닥, 대리석 서빙 카운터, 반숙 계란 접시, 은빛 클로슈, 거대 프라이팬, 셰프 모자, 천상의 빛기둥
    const floor = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 40),
      new THREE.MeshBasicMaterial({ map: makeBakeryFloorTex(), transparent: true, depthWrite: false }),
    ));
    floor.rotation.x = -Math.PI / 2;

    const counter = ctx.add(makeServingCounter());
    counter.position.set(0.42, 0, 0.22);

    const dish = makeEggPlate(1.05);
    ctx.add(dish.g);
    dish.g.position.set(0.42, 0.70, 0.22);

    const cloche = ctx.add(makeCloche(1.08));
    cloche.position.set(0.42, 0.73, 0.22);

    const panWrap = ctx.add(new THREE.Group());
    const panMesh = PADDLE_MODELS.pan();
    panMesh.scale.setScalar(2.45);
    panWrap.add(panMesh);

    const chefHat = ctx.add(makeChefHat(1.08));
    const mateHat = ctx.teammate ? ctx.add(makeChefHat(0.92)) : null;

    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe37a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const lightBeam = ctx.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.78, 3.6, 20, 1, true), beamMat));
    lightBeam.position.set(0.42, 2.48, 0.22);

    const yolkGlow = ctx.add(new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: fxTex('glow'),
        color: '#ffbe33',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ));
    yolkGlow.position.set(0.42, 0.92, 0.22);

    // 모락모락 김 파티클 (48개, 1 draw call)
    const STEAM_N = 48;
    const steamPos = new Float32Array(STEAM_N * 3);
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamPts = ctx.add(new THREE.Points(
      steamGeo,
      new THREE.PointsMaterial({
        map: fxTex('puff'),
        color: '#fffef5',
        size: 0.19,
        transparent: true,
        depthWrite: false,
        opacity: 0.56,
      }),
    ));
    steamPts.frustumCulled = false;
    const steams = [];
    for (let i = 0; i < STEAM_N; i++) {
      steams.push({
        ang: hash01(i, 21) * Math.PI * 2,
        rad: 0.08 + hash01(i, 22) * 0.34,
        spd: 0.45 + hash01(i, 23) * 0.55,
        ph: hash01(i, 24),
        drift: hash01(i, 25),
      });
    }

    // 지글지글 버터/황금 반짝이 스파크 (26개, 1 draw call)
    const SPARK_N = 26;
    const sparkPos = new Float32Array(SPARK_N * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkPts = ctx.add(new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        map: fxTex('star4'),
        color: '#ffe266',
        size: 0.18,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.88,
      }),
    ));
    sparkPts.frustumCulled = false;
    const sparks = [];
    for (let i = 0; i < SPARK_N; i++) {
      sparks.push({
        ang: hash01(i, 31) * Math.PI * 2,
        rad: 0.25 + hash01(i, 32) * 0.95,
        h: 0.35 + hash01(i, 33) * 1.45,
        ph: hash01(i, 34) * Math.PI * 2,
      });
    }

    // 패자별 흰색 항복 냅킨 + 초롱초롱 반짝이 스프라이트 (ALL ctx.losers: 1명 또는 2명)
    const loserProps = ctx.losers.map(() => {
      const napkin = makeWhiteNapkin();
      ctx.add(napkin.g);
      napkin.g.visible = false;
      const eyeStar = ctx.add(new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: fxTex('star4'),
          color: '#ffe875',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ));
      return { napkin, eyeStar };
    });

    // 3. 2D 오버레이: 밝은 TV 쿠킹쇼 / 미슐랭 패러디 UI
    const safeName = escHtml(ctx.winnerName);
    const s0 = ctx.score?.[0] ?? 11;
    const s1 = ctx.score?.[1] ?? 5;
    const sousLine = ctx.teammate && ctx.teammateName
      ? `<span style="margin-left:10px;padding:2px 8px;border-radius:999px;background:rgba(92,38,8,.14);color:#6b2e0a;font-size:12px;">SOUS-CHEF ${escHtml(ctx.teammateName)}</span>`
      : '';

    ctx.overlayEl.innerHTML = `
      <div class="b-root" style="position:absolute;inset:0;font-family:'Black Han Sans',Jua,Pretendard,sans-serif;overflow:hidden;">
        <div class="b-vig" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(255,178,46,.42);opacity:.75;"></div>
        <div class="b-flash" style="position:absolute;inset:0;background:radial-gradient(circle at 56% 52%,rgba(255,254,235,.96) 0%,rgba(255,212,86,.62) 42%,rgba(255,165,30,0) 76%);opacity:0;"></div>
        <div class="b-tv" style="position:absolute;left:3.2vw;top:3.2vh;display:flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(255,252,240,.92);border:2.5px solid #d97706;box-shadow:0 4px 16px rgba(92,38,8,.22);opacity:0;">
          <span style="width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 8px #ef4444;"></span>
          <span style="font-size:13px;font-weight:800;color:#78350f;letter-spacing:.1em;">COOKING SHOW · LIVE</span>
        </div>
        <div class="b-michelin" style="position:absolute;right:3.6vw;top:4vh;padding:1.2vh 2.4vh;border-radius:16px;background:linear-gradient(145deg,#fffef7,#ffe89c);border:4px solid #b45309;box-shadow:0 10px 28px rgba(120,53,15,.34),0 0 24px rgba(255,200,60,.65);text-align:center;opacity:0;transform:scale(.4) rotate(8deg);">
          <div style="font-size:min(2.4vh,3.8vw);color:#d97706;letter-spacing:.14em;line-height:1;">★★★</div>
          <div style="font-size:min(2.3vh,3.5vw);color:#5c2608;letter-spacing:.06em;margin-top:2px;white-space:nowrap;">미슐랭 반숙 인증</div>
        </div>
        <div class="b-stamp" style="position:absolute;left:50%;top:18%;transform:translate(-50%,-50%) scale(.45);opacity:0;padding:1vh 3.4vh;border-radius:999px;background:linear-gradient(135deg,#fffef8 0%,#ffd859 100%);border:4px solid #6b2e0a;box-shadow:0 10px 30px rgba(107,46,10,.36),0 0 28px rgba(255,196,46,.8);white-space:nowrap;">
          <span style="font-size:min(4.8vh,7.2vw);color:#5c2608;text-shadow:0 2px 0 #ffffff;letter-spacing:.06em;">🍳 완벽한 반숙!</span>
        </div>
        <div class="b-ribbon" style="position:absolute;left:50%;bottom:3.2vh;transform:translate(-50%,24px);opacity:0;display:flex;align-items:center;gap:14px;padding:1.2vh 3.2vh;border-radius:999px;background:linear-gradient(90deg,#fffef6 0%,#ffe58f 50%,#fffef6 100%);border:3px solid #c2650e;box-shadow:0 8px 26px rgba(92,38,8,.34);white-space:nowrap;">
          <span style="font-size:min(3.4vh,5.2vw);">👨‍🍳</span>
          <div style="display:flex;flex-direction:column;align-items:flex-start;">
            <div style="font-size:min(1.5vh,2.3vw);color:#b45309;font-weight:800;letter-spacing:.18em;">HEAD CHEF · SCORE ${s0} - ${s1}</div>
            <div style="font-size:min(3vh,4.6vw);color:#451a03;line-height:1.1;display:flex;align-items:center;">${safeName}${sousLine}</div>
          </div>
        </div>
      </div>
    `;

    const flashEl = ctx.overlayEl.querySelector('.b-flash');
    const tvEl = ctx.overlayEl.querySelector('.b-tv');
    const michelinEl = ctx.overlayEl.querySelector('.b-michelin');
    const stampEl = ctx.overlayEl.querySelector('.b-stamp');
    const ribbonEl = ctx.overlayEl.querySelector('.b-ribbon');

    return {
      tick(t) {
        // --- A. 스튜디오 쿠킹쇼 사운드 타임라인 (마림바 mode · 버터 지글지글 crackle · 천상 FM/신스 하프 · 브라스 팡파르 & 딩동 벨 & 박수 crackle) ---
        ctx.audio.once('b_jingle', () => {
          // 통통 튀는 스테레오 마림바 주방 징글 (voice: 'mode')
          ctx.audio.melody(
            [
              [0.0, 523.25, 0.2, 0.2],
              [0.12, 659.25, 0.2, 0.19],
              [0.24, 783.99, 0.22, 0.2],
              [0.36, 880.0, 0.22, 0.19],
              [0.5, 1046.5, 0.34, 0.22],
              [0.68, 783.99, 0.2, 0.16],
              [0.82, 1046.5, 0.38, 0.21],
            ],
            { voice: 'mode', glide: 0.08, wet: 0.38 },
          );
        });
        if (t >= 1.15) {
          ctx.audio.once('b_sizzle', () => {
            // 현실적인 버터/계란 팬 지글지글 crackle + 따뜻한 고역 burst + 웍질 토스 휙!
            ctx.audio.crackle({ count: 28, span: 1.05, fMin: 3600, fMax: 10500, gain: 0.18, type: 'highpass', pan: 0.15, wet: 0.25 });
            ctx.audio.burst({ f0: 5400, f1: 3200, q: 0.8, type: 'highpass', dur: 1.05, gain: 0.14, attack: 0.08, pan: 0.12, wet: 0.25 });
            ctx.audio.burst({ f0: 420, f1: 1850, q: 1.4, type: 'bandpass', dur: 0.28, gain: 0.22, start: 0.42, pan: -0.15, wet: 0.32 });
            ctx.audio.mode({ freq: 620, amp: 0.14, decay: 0.14, glide: -0.35, start: 0.46, pan: -0.1, wet: 0.3 });
          });
        }
        if (t >= 2.60) {
          ctx.audio.once('b_harp', () => {
            // 은빛 클로슈 오픈! 천상의 반짝이는 FM + 신스 하프 아르페지오 (wet: 0.75)
            ctx.audio.melody(
              [
                [0.0, 523.25, 0.7, 0.13],
                [0.045, 659.25, 0.72, 0.13],
                [0.09, 783.99, 0.75, 0.13],
                [0.135, 987.77, 0.78, 0.13],
                [0.18, 1174.66, 0.82, 0.12],
                [0.225, 1318.51, 0.86, 0.12],
                [0.27, 1567.98, 0.92, 0.12],
                [0.32, 2093.0, 1.05, 0.13],
              ],
              { voice: 'fm', modRatio: 2.0, modIndex: 1.35, wet: 0.75 },
            );
            ctx.audio.synth({
              freq: 523.25,
              type: 'triangle',
              detuneCents: 10,
              filterStart: 3400,
              filterEnd: 1400,
              dur: 1.1,
              gain: 0.11,
              start: 0.08,
              wet: 0.75,
            });
            ctx.audio.synth({
              freq: 783.99,
              type: 'triangle',
              detuneCents: 10,
              filterStart: 3400,
              filterEnd: 1400,
              dur: 1.1,
              gain: 0.1,
              start: 0.12,
              wet: 0.75,
            });
          });
        }
        if (t >= 3.55) {
          ctx.audio.once('b_bell', () => {
            // 쿠킹쇼 경쾌한 브라스 팡파르 + 맑은 FM 주방 서비스 벨 "딩동!" + 패자 박수 crackle!
            ctx.audio.fm({ carrier: 1046.5, modRatio: 2.0, modIndex: 1.5, dur: 0.72, gain: 0.16, attack: 0.003, pan: 0.25, wet: 0.65 });
            ctx.audio.fm({ carrier: 1318.5, modRatio: 2.0, modIndex: 1.5, dur: 0.9, gain: 0.17, attack: 0.003, start: 0.16, pan: 0.3, wet: 0.68 });
            // 밝은 브라스 팡파르 화음
            ctx.audio.melody(
              [
                [0.24, 523.25, 0.95, 0.12],
                [0.26, 659.25, 0.95, 0.11],
                [0.28, 783.99, 0.95, 0.11],
                [0.30, 1046.5, 1.05, 0.12],
              ],
              { voice: 'synth', type: 'sawtooth', detuneCents: 9, filterStart: 2800, filterEnd: 950, q: 1.5, attack: 0.03, wet: 0.52 },
            );
            // 패자 감동 박수 갈채 crackle!
            ctx.audio.crackle({ count: 24, span: 1.45, fMin: 1200, fMax: 4200, gain: 0.14, type: 'bandpass', start: 0.2, pan: 0, wet: 0.4 });
          });
        }

        // --- B. 승자 유연 TV 셰프 애니메이션 (통통 리듬 → 웍질 토스 → 클로슈 숙임/오픈 → 셰프 키스) ---
        const ck = evalKeys(CHEF_KEYS, t);
        const tossK = lin(t, 1.35, 2.15);
        const tossBump = bump(t, 1.38, 0.24);
        const tossSpr = spring(t, 1.66, 20, 6);
        const clocheSpr = spring(t, 2.60, 18, 6);
        const openK = easeOutBack(lin(t, 2.60, 3.25));
        const kissK = smoothstep(lin(t, 3.85, 4.55));
        const bounce = Math.abs(Math.sin(t * 4.6)) * 0.055;
        const chefSqPulse = t < 1.35 ? Math.sin(t * 9.2) * 0.065 : Math.sin(t * 6.5) * 0.025;
        const kissNod = t >= 4.0 ? Math.sin(clamp((t - 4.05) * 5.2, 0, Math.PI * 2)) * 0.1 : 0;

        let armRx = -0.5;
        let armRy = 0.2;
        let armRz = 0;
        let leftHand = [-0.34, 0.85, 0.15];

        if (t < 1.35) {
          armRx = -0.75 + Math.sin(t * 7) * 0.15;
          armRy = 0.28;
        } else if (t < 2.25) {
          const flick = Math.sin(tossK * Math.PI);
          armRx = -0.65 - flick * 1.18;
          armRy = 0.35;
        } else if (t < 3.85) {
          const lift = smoothstep(lin(t, 2.55, 3.15));
          armRx = lerp(-0.85, -2.08, lift);
          armRy = lerp(0.35, 0.15, lift);
          armRz = lerp(0, 0.34, lift);
          leftHand = [-0.32, lerp(0.88, 1.16, lift), 0.22];
        } else {
          const kissWave = Math.sin(clamp((t - 3.95) * 3.2, 0, Math.PI));
          armRx = lerp(-2.08, -1.28, kissK) - kissWave * 0.34;
          armRy = lerp(0.15, -0.25, kissK) + kissWave * 0.48;
          armRz = lerp(0.34, 0.25, kissK);
          leftHand = [-0.34, 1.06, 0.32];
        }

        const winY = bounce * (t < 2.5 ? 1 : 0.45);
        ctx.poseChar(ctx.winner, {
          pos: [-0.42, winY, 0.32],
          rotY: Math.PI - 0.18 + kissK * 0.14,
          bend: {
            fwd: ck.fwd + tossBump * 0.1 - tossSpr * 0.14 - clocheSpr * 0.1,
            side: ck.side + Math.sin(t * 4.6) * 0.06 * (t < 1.35 ? 1 : 0.35),
            twist: ck.twist - tossSpr * 0.2,
            squash: clamp(ck.squash + chefSqPulse - tossBump * 0.08 + tossSpr * 0.07 + clocheSpr * 0.06, 0.74, 1.24),
            gaze: ck.gaze,
          },
          hipRoll: ck.hipRoll - Math.sin(t * 4.6) * 0.04 * (t < 1.35 ? 1 : 0.35),
          headRot: [ck.hRx + kissNod, ck.hRy, ck.hRz],
          armRot: [armRx, armRy, armRz],
          leftHand,
        });

        const hatPop = easeOutBack(lin(t, 0.28, 0.68));
        chefHat.visible = hatPop > 0.01;
        chefHat.scale.setScalar(1.08 * hatPop);
        chefHat.position.set(-0.42, 1.38 + winY, 0.32);
        chefHat.rotation.set(ck.fwd * 0.35, 0.15, Math.sin(t * 4.6) * 0.06 - ck.side * 0.35);

        // 2v2 팀원: t >= 4.0 수셰프(Sous-Chef) 통통 바운스 & 박수 합류
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.62));
          const clap = Math.sin(t * 14) * 0.24 * jk;
          const mSway = Math.sin(t * 6.2) * 0.16 * jk;
          const mHop = Math.abs(Math.sin(t * 6.2)) * 0.08 * jk;
          const mx = lerp(-1.68, -1.18, jk);
          const mz = lerp(0.68, 0.42, jk);
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [mx, mHop, mz],
            rotY: Math.PI + 0.22 * jk,
            bend: {
              fwd: 0.08 * jk,
              side: mSway,
              twist: 0.18 * jk,
              squash: clamp(1 - Math.sin(t * 12.4) * 0.07 * jk, 0.84, 1.14),
              gaze: 0.92,
            },
            hipRoll: -mSway * 0.55,
            headRot: [Math.sin(t * 12.4) * 0.08 * jk, 0.14 * jk, -mSway * 0.4],
            armRot: [-1.15 * jk, -0.35 + clap, -0.25],
            leftHand: [-0.2 + clap * 0.2, 1.02, 0.25],
          });
          if (mateHat) {
            mateHat.visible = jk > 0.05;
            mateHat.scale.setScalar(0.92 * jk);
            mateHat.position.set(mx, 1.36 + mHop, mz);
            mateHat.rotation.z = -mSway * 0.4;
          }
        }

        // --- C. 거대 프라이팬 웍질 → 카운터 옆 안착 ---
        if (t < 2.35) {
          panWrap.visible = true;
          const tossArc = Math.sin(tossK * Math.PI);
          panWrap.position.set(-0.08 + tossArc * 0.14, 0.92 + tossArc * 0.36, 0.62);
          panWrap.rotation.set(-0.25 - tossArc * 0.85, 0.4, Math.sin(t * 12) * 0.08);
          panWrap.scale.setScalar(1.0);
        } else {
          const restK = easeOut(lin(t, 2.35, 2.75));
          panWrap.visible = true;
          panWrap.position.set(lerp(-0.08, -0.18, restK), lerp(0.92, 0.74, restK), lerp(0.62, 0.56, restK));
          panWrap.rotation.set(lerp(-0.25, -1.45, restK), 0.55, 0.25);
          panWrap.scale.setScalar(lerp(1.0, 0.72, restK));
        }

        // --- D. 은빛 클로슈 오픈 & 탱글탱글 반숙 계란 & 천상의 황금 빛기둥 ---
        if (t < 2.60) {
          cloche.position.set(0.42, 0.73 + Math.sin(t * 18) * 0.004 * lin(t, 2.2, 2.6), 0.22);
          cloche.rotation.set(0, 0, 0);
        } else {
          cloche.position.set(
            0.42 + openK * 0.68,
            0.73 + openK * 0.95,
            0.22 - openK * 0.24,
          );
          cloche.rotation.set(-openK * 0.28, openK * 0.4, -openK * 0.62);
        }

        const jiggleT = Math.max(0, t - 2.60);
        const jiggle = Math.exp(-jiggleT * 1.4) * Math.sin(jiggleT * 16) * 0.14;
        const idleJig = Math.sin(t * 4.5) * 0.025;
        dish.eggGrp.scale.set(1 + jiggle + idleJig, 1 - (jiggle + idleJig) * 1.35, 1 + jiggle + idleJig);
        dish.g.rotation.y = t * 0.35;

        const beamK = smoothstep(lin(t, 2.60, 3.05));
        beamMat.opacity = beamK * (0.28 + Math.sin(t * 5) * 0.05) * (ctx.reducedMotion ? 0.55 : 1);
        lightBeam.rotation.y = t * 0.5;
        yolkGlow.material.opacity = beamK * 0.72;
        yolkGlow.scale.setScalar(0.85 + beamK * 0.55 + Math.sin(t * 6) * 0.08);

        // --- E. 모락모락 김 & 버터 스파크 ---
        const waft = smoothstep(lin(t, 2.60, 3.45));
        for (let i = 0; i < STEAM_N; i++) {
          const s = steams[i];
          const cyc = (t * s.spd + s.ph) % 1;
          const x = 0.42 + Math.cos(s.ang + t) * s.rad * (0.6 + cyc) - waft * cyc * (0.35 + (s.drift - 0.5) * 1.6);
          const y = 0.78 + cyc * 1.45;
          const z = 0.22 + Math.sin(s.ang + t) * s.rad - waft * cyc * 2.15;
          steamPos[i * 3] = x;
          steamPos[i * 3 + 1] = y;
          steamPos[i * 3 + 2] = z;
        }
        steamGeo.attributes.position.needsUpdate = true;

        const sparkBoost = t >= 1.25 && t <= 2.25 ? 1.0 : beamK;
        sparkPts.visible = sparkBoost > 0.05;
        if (sparkPts.visible) {
          for (let i = 0; i < SPARK_N; i++) {
            const sp = sparks[i];
            const a = sp.ang + t * 1.4;
            const r = sp.rad * (0.65 + 0.35 * Math.sin(t * 3 + sp.ph));
            sparkPos[i * 3] = 0.42 + Math.cos(a) * r;
            sparkPos[i * 3 + 1] = 0.75 + ((sp.h + t * 0.55) % 1.45);
            sparkPos[i * 3 + 2] = 0.22 + Math.sin(a) * r;
          }
          sparkGeo.attributes.position.needsUpdate = true;
          sparkPts.material.opacity = sparkBoost * 0.85;
        }

        // --- F. 패자 전원 유연 반응 (향기 킁킁 앞으로 확 기울임 fwd:0.55 + 고개 까딱 → 행복한 좌우 스웨이 S커브 + 박수 & 흰 냅킨 흔들기!) ---
        const sniffK = easeOut(lin(t, 2.65, 3.18));
        const swayK = smoothstep(lin(t, 3.25, 3.85));

        ctx.losers.forEach((l, i) => {
          const sx = ctx.losers.length > 1 ? (i === 0 ? -0.82 : 0.82) : 0.05;
          const sz = -1.65;
          const clap = Math.sin(t * 15 + i * 1.4) * 0.32 * sniffK;
          const happyHop = Math.abs(Math.sin(t * 7.2 + i)) * 0.1 * sniffK;
          const blissSway = Math.sin(t * 5.2 + i * 1.1) * 0.26 * swayK;
          const sniffBob = Math.sin(t * 12 + i) * 0.14 * sniffK;

          ctx.poseChar(l, {
            pos: [sx, happyHop, sz + sniffK * 0.24],
            rotY: Math.PI + (sx > 0 ? -0.14 : 0.14),
            bend: {
              fwd: lerp(0.08, lerp(0.55, 0.36, swayK), sniffK),
              side: blissSway,
              twist: Math.sin(t * 5.2 + i) * 0.16 * swayK,
              squash: clamp(1 - Math.sin(t * 14.4 + i) * 0.07 * sniffK, 0.82, 1.16),
              gaze: 0.9,
            },
            hipRoll: -blissSway * 0.58,
            headRot: [0.12 * sniffK + sniffBob, Math.sin(t * 4.5 + i) * 0.12 * sniffK, -blissSway * 0.45],
            armRot: [lerp(-0.2, -1.35, sniffK), lerp(0, -0.35, sniffK) + clap, lerp(0, 0.25, sniffK)],
            leftHand: [-0.24 + clap * 0.18, lerp(0.75, 1.12, sniffK), 0.26],
          });

          const lp = loserProps[i];
          if (lp) {
            lp.napkin.g.visible = sniffK > 0.05;
            if (lp.napkin.g.visible) {
              lp.napkin.g.position.set(sx + 0.32, 1.02 + happyHop, sz + sniffK * 0.24 + 0.24);
              lp.napkin.g.rotation.set(0.15, 0.1, Math.sin(t * 16 + i) * 0.55);
              lp.napkin.cloth.rotation.y = Math.sin(t * 18 + i) * 0.35;
            }
            lp.eyeStar.visible = sniffK > 0.1;
            if (lp.eyeStar.visible) {
              lp.eyeStar.position.set(sx + Math.sin(t * 5 + i) * 0.12, 1.48 + happyHop, sz + sniffK * 0.24 + 0.28);
              lp.eyeStar.scale.setScalar(0.28 + Math.sin(t * 10 + i) * 0.07);
              lp.eyeStar.material.opacity = sniffK * 0.9;
            }
          }
        });

        // --- G. 시네마틱 카메라 (camKeys + 클로슈 오픈 밝은 fovKick + 경쾌한 camDrift) ---
        const revealFov = fovKick(t, 2.60, -7.2, 0.36, ctx.reducedMotion);
        ctx.camKeys(BAKERY_CAM_KEYS, t, {
          drift: 0.028,
          fovOffset: revealFov,
        });

        // --- H. 2D 오버레이 업데이트 ---
        tvEl.style.opacity = easeOut(lin(t, 0.15, 0.65)).toFixed(3);
        flashEl.style.opacity = spike(t, 2.64, 0.05, 0.36, ctx.reducedMotion ? 0.22 : 0.68).toFixed(3);

        const stampK = easeOutBack(lin(t, 2.62, 3.12));
        const stampFade = 1 - lin(t, 4.5, 5.1);
        stampEl.style.opacity = clamp(stampK * stampFade, 0, 1).toFixed(3);
        stampEl.style.transform = `translate(-50%,-50%) scale(${lerp(0.45, 1.0, stampK).toFixed(3)}) rotate(${(-3 + Math.sin(t * 6) * 1.5).toFixed(2)}deg)`;

        const michK = easeOutBack(lin(t, 2.85, 3.35));
        michelinEl.style.opacity = clamp(michK, 0, 1).toFixed(3);
        michelinEl.style.transform = `scale(${lerp(0.4, 1.0, michK).toFixed(3)}) rotate(${lerp(12, 4, michK).toFixed(2)}deg)`;

        const ribK = easeOut(lin(t, 3.35, 3.95));
        ribbonEl.style.opacity = ribK.toFixed(3);
        ribbonEl.style.transform = `translate(-50%, ${lerp(26, 0, ribK).toFixed(1)}px)`;
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 (카메라/배경/2D 점유 금지, 통통 튀는 셰프 유연 모션 & 스튜디오 사운드 업그레이드)
    const chefHat = ctx.add(makeChefHat(0.95));
    chefHat.position.set(0, 1.38, 0);

    const dish = makeEggPlate(0.75);
    ctx.add(dish.g);

    const panWrap = ctx.add(new THREE.Group());
    const panMesh = PADDLE_MODELS.pan();
    panMesh.scale.setScalar(1.85);
    panWrap.add(panMesh);

    const STEAM_N = 18;
    const steamPos = new Float32Array(STEAM_N * 3);
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamPts = ctx.add(new THREE.Points(
      steamGeo,
      new THREE.PointsMaterial({
        map: fxTex('puff'),
        color: '#fffef5',
        size: 0.14,
        transparent: true,
        depthWrite: false,
        opacity: 0.52,
      }),
    ));
    steamPts.frustumCulled = false;

    const ring = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.028, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#ffcf48', transparent: true, opacity: 0.8 }),
    ));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.05;

    return {
      tick(t) {
        ctx.audio.once('bp_sizzle', () => {
          ctx.audio.crackle({ count: 18, span: 0.85, fMin: 3600, fMax: 9500, gain: 0.14, type: 'highpass', wet: 0.25 });
          ctx.audio.melody(
            [
              [0.06, 523.25, 0.2, 0.16],
              [0.18, 659.25, 0.2, 0.15],
              [0.3, 783.99, 0.26, 0.17],
              [0.44, 1046.5, 0.34, 0.18],
            ],
            { voice: 'mode', glide: 0.08, wet: 0.35 },
          );
        });
        if (t >= 1.8) {
          ctx.audio.once('bp_ding', () => {
            ctx.audio.fm({ carrier: 1046.5, modRatio: 2.0, modIndex: 1.4, dur: 0.55, gain: 0.13, wet: 0.55 });
            ctx.audio.fm({ carrier: 1318.5, modRatio: 2.0, modIndex: 1.4, dur: 0.65, gain: 0.14, start: 0.14, wet: 0.6 });
          });
        }

        const fadeIn = easeOutBack(lin(t, 0, 0.4));
        const fadeOut = 1 - lin(t, ctx.len - 0.35, ctx.len);
        const vis = clamp(fadeIn * fadeOut, 0, 1);

        const sway = Math.sin(t * 4.5) * 0.2;
        const sq = clamp(1 + Math.sin(t * 9.0) * 0.08, 0.84, 1.16);
        const tossPop = Math.sin(t * 6.0);

        chefHat.scale.setScalar(0.95 * vis);
        chefHat.position.y = 1.38 + Math.abs(Math.sin(t * 4.5)) * 0.05;
        chefHat.rotation.z = -sway * 0.45;

        const orbit = t * 1.4;
        dish.g.scale.setScalar(0.75 * vis);
        dish.g.position.set(Math.cos(orbit) * 0.58, 0.92 + Math.sin(t * 4) * 0.07, 0.38 + Math.sin(orbit) * 0.2);
        dish.g.rotation.y = t * 1.2;
        const jig = Math.sin(t * 10) * 0.06;
        dish.eggGrp.scale.set(1 + jig, 1 - jig * 1.2, 1 + jig);

        panWrap.scale.setScalar(vis);
        panWrap.position.set(-0.48, 0.88 + tossPop * 0.12, 0.32);
        panWrap.rotation.set(-0.35 - tossPop * 0.35, 0.5, 0.15);

        ring.rotation.z = t * 1.8;
        ring.scale.setScalar(0.85 + 0.15 * vis);

        for (let i = 0; i < STEAM_N; i++) {
          const cyc = (t * 0.65 + i / STEAM_N) % 1;
          const a = i * 1.7 + t * 2;
          steamPos[i * 3] = dish.g.position.x + Math.cos(a) * 0.18;
          steamPos[i * 3 + 1] = dish.g.position.y + 0.08 + cyc * 0.65;
          steamPos[i * 3 + 2] = dish.g.position.z + Math.sin(a) * 0.18;
        }
        steamGeo.attributes.position.needsUpdate = true;

        ctx.poseChar(ctx.char, {
          bend: {
            fwd: -0.06 - tossPop * 0.1,
            side: sway,
            twist: Math.sin(t * 3.0) * 0.22,
            squash: sq,
            gaze: 0.92,
          },
          hipRoll: -sway * 0.55,
          headRot: [Math.sin(t * 9.0) * 0.08, Math.sin(t * 3.0) * 0.12, -sway * 0.4],
          armRot: [-0.95 - tossPop * 0.38, 0.25, 0.15],
        });
      },
      clear() {},
    };
  },
};

export default bakery;
