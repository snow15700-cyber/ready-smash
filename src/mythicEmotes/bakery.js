// 🍳 신화 감정표현 4: 완벽한 반숙 (myth_bakery)
// 반숙 후라이 스매시 연장선 — 햇살 가득한 주방 쿠킹쇼 피날레 (요리사 변신 → 프라이팬 웍질 → 은빛 클로슈 오픈 & 황금 빛기둥 "반숙!" → 미슐랭 3스타 셰프 키스)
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
  easeInOut,
  easeOutBack,
  spike,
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
    // 가장자리 부드럽게 원형 페이드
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
  // 도자기 접시 (금빛 테두리)
  const plateMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0.05 });
  const goldRimMat = new THREE.MeshStandardMaterial({ color: '#ffd052', roughness: 0.25, metalness: 0.72 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.045, 32), plateMat);
  plate.position.y = 0.022;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.015, 8, 36), goldRimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.044;
  g.add(plate, rim);

  // 계란 그룹 (탱글탱글 흔들림용)
  const eggGrp = new THREE.Group();
  eggGrp.position.y = 0.048;

  // 유기적인 흰자 (살짝 물결치는 2겹 원반)
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fffef6', roughness: 0.28, metalness: 0.04 });
  const whiteMain = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.33, 0.026, 24), whiteMat);
  whiteMain.scale.set(1.12, 1, 0.94);
  const whiteLobe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.024, 18), whiteMat);
  whiteLobe1.position.set(0.14, -0.001, 0.09);
  const whiteLobe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.024, 18), whiteMat);
  whiteLobe2.position.set(-0.15, -0.001, -0.08);

  // 탱글탱글 황금 반숙 노른자 + 광택 하이라이트 점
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

  // 파슬리 장식 점 2개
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

    // 게임 내 실제 프라이팬 모델 활용 (초반 웍질 연출)
    const panWrap = ctx.add(new THREE.Group());
    const panMesh = PADDLE_MODELS.pan();
    panMesh.scale.setScalar(2.45);
    panWrap.add(panMesh);

    const chefHat = ctx.add(makeChefHat(1.08));
    const mateHat = ctx.teammate ? ctx.add(makeChefHat(0.92)) : null;

    // 클로슈 오픈 순간 내려오는 천상의 황금 빛기둥 + 노른자 후광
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

    // 모락모락 김 파티클 (48개, 1 draw call) — t >= 2.6부터 뒤쪽 패자들에게 향기롭게 퍼짐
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
        <!-- 따뜻한 햇살 노른자 글로우 비네트 -->
        <div class="b-vig" style="position:absolute;inset:0;box-shadow:inset 0 0 18vh rgba(255,178,46,.42);opacity:.75;"></div>
        <!-- 클로슈 오픈 황금빛 섬광 -->
        <div class="b-flash" style="position:absolute;inset:0;background:radial-gradient(circle at 56% 52%,rgba(255,254,235,.96) 0%,rgba(255,212,86,.62) 42%,rgba(255,165,30,0) 76%);opacity:0;"></div>
        <!-- 좌상단 쿠킹쇼 방송 배지 -->
        <div class="b-tv" style="position:absolute;left:3.2vw;top:3.2vh;display:flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;background:rgba(255,252,240,.92);border:2.5px solid #d97706;box-shadow:0 4px 16px rgba(92,38,8,.22);opacity:0;">
          <span style="width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 8px #ef4444;"></span>
          <span style="font-size:13px;font-weight:800;color:#78350f;letter-spacing:.1em;">COOKING SHOW · LIVE</span>
        </div>
        <!-- 우상단 미슐랭 반숙 인증 스탬프 (t >= 2.65) -->
        <div class="b-michelin" style="position:absolute;right:3.6vw;top:4vh;padding:1.2vh 2.4vh;border-radius:16px;background:linear-gradient(145deg,#fffef7,#ffe89c);border:4px solid #b45309;box-shadow:0 10px 28px rgba(120,53,15,.34),0 0 24px rgba(255,200,60,.65);text-align:center;opacity:0;transform:scale(.4) rotate(8deg);">
          <div style="font-size:min(2.4vh,3.8vw);color:#d97706;letter-spacing:.14em;line-height:1;">★★★</div>
          <div style="font-size:min(2.3vh,3.5vw);color:#5c2608;letter-spacing:.06em;margin-top:2px;white-space:nowrap;">미슐랭 반숙 인증</div>
        </div>
        <!-- 중앙 상단 "완벽한 반숙!" 지글지글 스탬프 (t >= 2.60) -->
        <div class="b-stamp" style="position:absolute;left:50%;top:18%;transform:translate(-50%,-50%) scale(.45);opacity:0;padding:1vh 3.4vh;border-radius:999px;background:linear-gradient(135deg,#fffef8 0%,#ffd859 100%);border:4px solid #6b2e0a;box-shadow:0 10px 30px rgba(107,46,10,.36),0 0 28px rgba(255,196,46,.8);white-space:nowrap;">
          <span style="font-size:min(4.8vh,7.2vw);color:#5c2608;text-shadow:0 2px 0 #ffffff;letter-spacing:.06em;">🍳 완벽한 반숙!</span>
        </div>
        <!-- 하단 크림/노른자 셰프 크레딧 리본 -->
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
        // --- A. 사운드 타임라인 (스크럽 안전 once) ---
        ctx.audio.once('b_jingle', () => {
          // 경쾌하고 통통 튀는 마림바/주방 징글
          const notes = [
            [523.25, 0.0, 0.14],
            [659.25, 0.13, 0.14],
            [783.99, 0.26, 0.14],
            [880.0, 0.39, 0.16],
            [1046.5, 0.54, 0.26],
          ];
          for (const [f, st, dur] of notes) {
            ctx.audio.tone({ freq: f, type: 'triangle', start: st, dur, gain: 0.13, attack: 0.008 });
          }
        });
        if (t >= 1.15) {
          ctx.audio.once('b_sizzle', () => {
            // 지글지글 프라이팬 기름 소리 + 웍질 토스 휙!
            ctx.audio.noise({ dur: 1.15, gain: 0.11, filterFreq: 4200, filterType: 'highpass', q: 0.8, attack: 0.06 });
            ctx.audio.tone({ freq: 310, freqEnd: 780, type: 'sine', start: 0.45, dur: 0.24, gain: 0.11, attack: 0.02 });
          });
        }
        if (t >= 2.60) {
          ctx.audio.once('b_harp', () => {
            // 클로슈 오픈 천상의 하프 아르페지오!
            ctx.audio.chord(
              [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 2093.0],
              { type: 'sine', dur: 0.95, stagger: 0.045, gain: 0.18, attack: 0.01 },
            );
          });
        }
        if (t >= 3.65) {
          ctx.audio.once('b_bell', () => {
            // 쿠킹쇼 완성 서비스 벨 "딩동!" + 따뜻한 마무리 화음
            ctx.audio.tone({ freq: 1046.5, type: 'sine', dur: 0.55, gain: 0.16, attack: 0.004 });
            ctx.audio.tone({ freq: 1318.5, type: 'sine', start: 0.16, dur: 0.7, gain: 0.16, attack: 0.004 });
            ctx.audio.chord([523.25, 659.25, 783.99, 1046.5], { type: 'triangle', start: 0.24, dur: 0.9, gain: 0.13 });
          });
        }

        // --- B. 승자 애니메이션 (요리사 변신 → 프라이팬 웍질 → 클로슈 오픈 → 셰프 키스) ---
        const tossK = lin(t, 1.35, 2.15);
        const openK = easeOutBack(lin(t, 2.60, 3.25));
        const kissK = smoothstep(lin(t, 3.85, 4.55));
        const bounce = Math.abs(Math.sin(t * 4.4)) * 0.05;

        let armRx = -0.5;
        let armRy = 0.2;
        let armRz = 0;
        let bodyRx = 0;
        let bodyRy = 0.18;
        let leftHand = [-0.34, 0.85, 0.15];

        if (t < 1.35) {
          // 신나게 요리 준비
          armRx = -0.75 + Math.sin(t * 7) * 0.15;
          armRy = 0.28;
          bodyRy = 0.22 + Math.sin(t * 3.5) * 0.08;
        } else if (t < 2.25) {
          // 프라이팬 웍질 토스!
          const flick = Math.sin(tossK * Math.PI);
          armRx = -0.65 - flick * 1.15;
          armRy = 0.35;
          bodyRx = -0.1 * flick;
          bodyRy = 0.28;
        } else if (t < 3.85) {
          // 클로슈 뚜껑 번쩍 들어 올리기!
          const lift = smoothstep(lin(t, 2.55, 3.15));
          armRx = lerp(-0.85, -2.05, lift);
          armRy = lerp(0.35, 0.15, lift);
          armRz = lerp(0, 0.32, lift);
          bodyRx = -0.06 * lift;
          bodyRy = lerp(0.28, 0.12, lift);
          leftHand = [-0.32, lerp(0.88, 1.15, lift), 0.22];
        } else {
          // 자랑스러운 셰프 키스 & 카메라 향해 요리 프레젠테이션!
          const kissWave = Math.sin(clamp((t - 3.95) * 3.2, 0, Math.PI));
          armRx = lerp(-2.05, -1.28, kissK) - kissWave * 0.32;
          armRy = lerp(0.15, -0.25, kissK) + kissWave * 0.45;
          armRz = lerp(0.32, 0.25, kissK);
          bodyRx = -0.05 * kissK;
          bodyRy = lerp(0.12, 0.04, kissK);
          leftHand = [-0.34, 1.05, 0.32];
        }

        ctx.poseChar(ctx.winner, {
          pos: [-0.42, bounce * (t < 2.5 ? 1 : 0.45), 0.32],
          rotY: Math.PI - 0.18 + kissK * 0.14,
          bodyRot: [bodyRx, bodyRy, 0],
          armRot: [armRx, armRy, armRz],
          leftHand,
        });

        // 셰프 모자 (t=0.3에 뿅! 등장)
        const hatPop = easeOutBack(lin(t, 0.28, 0.68));
        chefHat.visible = hatPop > 0.01;
        chefHat.scale.setScalar(1.08 * hatPop);
        chefHat.position.set(-0.42, 1.38 + bounce * (t < 2.5 ? 1 : 0.45), 0.32);
        chefHat.rotation.set(bodyRx * 0.5, 0.15, Math.sin(t * 4) * 0.05);

        // 2v2 팀원: t >= 4.0 수셰프(Sous-Chef)로 합류해 박수 & 서빙 제스처!
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.65));
          const clap = Math.sin(t * 14) * 0.22 * jk;
          const mx = lerp(-1.68, -1.18, jk);
          const mz = lerp(0.68, 0.42, jk);
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [mx, Math.abs(Math.sin(t * 6)) * 0.07 * jk, mz],
            rotY: Math.PI + 0.22 * jk,
            bodyRot: [0.05 * jk, 0.18 * jk, 0],
            armRot: [-1.15 * jk, -0.35 + clap, -0.25],
            leftHand: [-0.2 + clap * 0.2, 1.02, 0.25],
          });
          if (mateHat) {
            mateHat.visible = jk > 0.05;
            mateHat.scale.setScalar(0.92 * jk);
            mateHat.position.set(mx, 1.36 + Math.abs(Math.sin(t * 6)) * 0.07 * jk, mz);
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
          // 클로슈 오픈 동안 프라이팬은 카운터 앞쪽 옆에 귀엽게 세워둠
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

        // 반숙 계란 탱글탱글 푸딩 젤리 흔들림 (t >= 2.60)
        const jiggleT = Math.max(0, t - 2.60);
        const jiggle = Math.exp(-jiggleT * 1.4) * Math.sin(jiggleT * 16) * 0.14;
        const idleJig = Math.sin(t * 4.5) * 0.025;
        dish.eggGrp.scale.set(1 + jiggle + idleJig, 1 - (jiggle + idleJig) * 1.35, 1 + jiggle + idleJig);
        dish.g.rotation.y = t * 0.35;

        // 천상의 황금 빛기둥 & 노른자 글로우
        const beamK = smoothstep(lin(t, 2.60, 3.05));
        beamMat.opacity = beamK * (0.28 + Math.sin(t * 5) * 0.05) * (ctx.reducedMotion ? 0.55 : 1);
        lightBeam.rotation.y = t * 0.5;
        yolkGlow.material.opacity = beamK * 0.72;
        yolkGlow.scale.setScalar(0.85 + beamK * 0.55 + Math.sin(t * 6) * 0.08);

        // --- E. 모락모락 김(패자 쪽으로 향기 퍼짐) & 버터 스파크 ---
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

        // --- F. 패자 전원 반응 (ALL ctx.losers: 카운터 뒤에서 향기에 홀려 앞으로 기울이며 감동 박수 + 작은 흰 냅킨 흔들기!) ---
        const wowK = easeOut(lin(t, 2.68, 3.25));
        ctx.losers.forEach((l, i) => {
          const sx = ctx.losers.length > 1 ? (i === 0 ? -0.82 : 0.82) : 0.05;
          const sz = -1.65;
          const clap = Math.sin(t * 15 + i * 1.4) * 0.32 * wowK;
          const happyHop = Math.abs(Math.sin(t * 7.5 + i)) * 0.1 * wowK;

          // 패자 얼굴이 카메라(+Z)와 반숙 접시를 향함
          ctx.poseChar(l, {
            pos: [sx, happyHop, sz + wowK * 0.22],
            rotY: Math.PI + (sx > 0 ? -0.14 : 0.14),
            bodyRot: [0.24 * wowK, Math.sin(t * 4 + i) * 0.08 * wowK, 0],
            armRot: [lerp(-0.2, -1.35, wowK), lerp(0, -0.35, wowK) + clap, lerp(0, 0.25, wowK)],
            leftHand: [-0.24 + clap * 0.18, lerp(0.75, 1.12, wowK), 0.26],
          });

          const lp = loserProps[i];
          if (lp) {
            // 작은 흰색 항복 냅킨 흔들기
            lp.napkin.g.visible = wowK > 0.05;
            if (lp.napkin.g.visible) {
              lp.napkin.g.position.set(sx + 0.32, 1.02 + happyHop, sz + wowK * 0.22 + 0.24);
              lp.napkin.g.rotation.set(0.15, 0.1, Math.sin(t * 16 + i) * 0.55);
              lp.napkin.cloth.rotation.y = Math.sin(t * 18 + i) * 0.35;
            }
            // 감동 초롱초롱 별 스프라이트
            lp.eyeStar.visible = wowK > 0.1;
            if (lp.eyeStar.visible) {
              lp.eyeStar.position.set(sx + Math.sin(t * 5 + i) * 0.12, 1.48 + happyHop, sz + wowK * 0.22 + 0.28);
              lp.eyeStar.scale.setScalar(0.28 + Math.sin(t * 10 + i) * 0.07);
              lp.eyeStar.material.opacity = wowK * 0.9;
            }
          }
        });

        // --- G. 카메라 연출 (경쾌한 쿠킹쇼 팬 → 클로슈 클로즈업 오픈 → 미슐랭 피날레 투샷) ---
        if (t < 1.35) {
          const k = easeInOut(lin(t, 0, 1.35));
          ctx.lerpCam([1.85, 1.85, 3.65], [0.0, 0.92, 0.2], [0.22, 1.48, 3.05], [0.08, 0.95, 0.25], k, 45, 42);
        } else if (t < 2.55) {
          const k = smoothstep(lin(t, 1.35, 2.55));
          ctx.lerpCam([0.22, 1.48, 3.05], [0.08, 0.95, 0.25], [0.58, 1.32, 2.38], [0.35, 0.92, 0.22], k, 42, 37);
        } else if (t < 3.85) {
          const k = easeOut(lin(t, 2.55, 3.85));
          ctx.lerpCam([0.58, 1.32, 2.38], [0.35, 0.92, 0.22], [0.25, 1.42, 2.95], [0.18, 0.96, -0.2], k, 37, 41);
        } else {
          const k = easeOut(lin(t, 3.85, 4.7));
          ctx.lerpCam([0.25, 1.42, 2.95], [0.18, 0.96, -0.2], [-0.14, 1.44, 3.35], [-0.04, 0.95, -0.15], k, 41, 42);
        }

        // --- H. 2D 오버레이 업데이트 (TV 쿠킹쇼 & 미슐랭 반숙 인증) ---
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
    // 광장 제자리 3D 연출 (카메라/배경/2D 점유 금지)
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
          ctx.audio.noise({ dur: 0.85, gain: 0.09, filterFreq: 4200, filterType: 'highpass', q: 0.8 });
          ctx.audio.chord([523.25, 659.25, 783.99], { type: 'triangle', start: 0.1, dur: 0.35, stagger: 0.06, gain: 0.11 });
        });
        if (t >= 1.8) {
          ctx.audio.once('bp_ding', () => {
            ctx.audio.tone({ freq: 1046.5, type: 'sine', dur: 0.45, gain: 0.13 });
            ctx.audio.tone({ freq: 1318.5, type: 'sine', start: 0.14, dur: 0.55, gain: 0.13 });
          });
        }

        const fadeIn = easeOutBack(lin(t, 0, 0.4));
        const fadeOut = 1 - lin(t, ctx.len - 0.35, ctx.len);
        const vis = clamp(fadeIn * fadeOut, 0, 1);

        chefHat.scale.setScalar(0.95 * vis);
        chefHat.position.y = 1.38 + Math.abs(Math.sin(t * 5)) * 0.05;

        // 앞쪽에 떠서 탱글탱글 반짝이는 반숙 계란 접시 + 지글지글 프라이팬
        const orbit = t * 1.4;
        dish.g.scale.setScalar(0.75 * vis);
        dish.g.position.set(Math.cos(orbit) * 0.58, 0.92 + Math.sin(t * 4) * 0.07, 0.38 + Math.sin(orbit) * 0.2);
        dish.g.rotation.y = t * 1.2;
        const jig = Math.sin(t * 10) * 0.06;
        dish.eggGrp.scale.set(1 + jig, 1 - jig * 1.2, 1 + jig);

        panWrap.scale.setScalar(vis);
        panWrap.position.set(-0.48, 0.88 + Math.sin(t * 6) * 0.12, 0.32);
        panWrap.rotation.set(-0.35 - Math.sin(t * 6) * 0.35, 0.5, 0.15);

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
          bodyRot: [0, Math.sin(t * 3) * 0.14, 0],
          armRot: [-0.95 - Math.sin(t * 6) * 0.35, 0.25, 0.15],
        });
      },
      clear() {},
    };
  },
};

export default bakery;
