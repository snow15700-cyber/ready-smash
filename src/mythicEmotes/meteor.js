// ☄️ 신화 감정표현 7: 별의 심판 : 낙하 후 (myth_meteor)
// - 전설 스매시 '별의 심판' 승리 에필로그: 용암 크레이터 충격파 → 천체 강림 & 히어로 착지(스쿼시+스프링) →
//   패자들이 하늘 끝까지 날아가 '띵!' 별이 되는 코믹 아크 → 어깨 툭툭 & 미니 운석 궤도 + 웅장한 우주 풀백
import * as THREE from 'three';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import { CRUSH_T, glovePlaza, GLOVE_GRIP, gloveVictory, PLAZA_CRUSH } from '../mythGlove.js';
import { plazaPair } from './plazaPair.js';
import {
  clamp,
  lerp,
  lin,
  smoothstep,
  easeOut,
  easeIn,
  easeInOut,
  easeOutBack,
  spike,
  spring,
  bump,
  evalKeys,
  fovKick,
} from './stage.js';

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 결정론적 의사난수 (스크럽/재재생 일관성 유지)
function seeded(i, salt = 1) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// 용암 크레이터 + 보라 우주 균열 바닥 텍스처
function makeCraterFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 10, m, m, m);
    bg.addColorStop(0, 'rgba(255,146,56,0.96)');
    bg.addColorStop(0.18, 'rgba(232,68,24,0.9)');
    bg.addColorStop(0.4, 'rgba(78,20,58,0.92)');
    bg.addColorStop(0.72, 'rgba(34,10,44,0.82)');
    bg.addColorStop(0.92, 'rgba(22,5,40,0.28)');
    bg.addColorStop(1, 'rgba(22,5,40,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, w);

    g.strokeStyle = 'rgba(18,5,28,0.75)';
    g.lineWidth = 22;
    g.beginPath();
    g.arc(m, m, m * 0.44, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(255,134,54,0.7)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(m, m, m * 0.49, 0, Math.PI * 2);
    g.stroke();

    g.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const baseA = (i / 18) * Math.PI * 2 + seeded(i, 3) * 0.22;
      const isViolet = i % 3 === 0;
      g.strokeStyle = isViolet ? 'rgba(186,86,255,0.75)' : 'rgba(255,126,48,0.85)';
      g.lineWidth = isViolet ? 3.2 : 4.2;
      g.beginPath();
      let r = 24 + seeded(i, 7) * 18;
      g.moveTo(m + Math.cos(baseA) * r, m + Math.sin(baseA) * r);
      for (let s = 1; s <= 5; s++) {
        r += 34 + seeded(i * 7 + s, 11) * 16;
        const a = baseA + (seeded(i * 11 + s, 13) - 0.5) * 0.24;
        g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r);
      }
      g.stroke();
    }

    const core = g.createRadialGradient(m, m, 2, m, m, 64);
    core.addColorStop(0, 'rgba(255,244,210,0.95)');
    core.addColorStop(0.5, 'rgba(255,124,42,0.55)');
    core.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(m, m, 64, 0, Math.PI * 2);
    g.fill();
  });
}

// 미니 운석 구체 그룹 생성 (승리 + 광장 공용)
function makeMiniMeteor(scale = 1) {
  const grp = new THREE.Group();
  const rockGeo = new THREE.IcosahedronGeometry(0.18 * scale, 1);
  const posAttr = rockGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    const bumpAmt = 1 + 0.16 * Math.sin(v.x * 19 + v.y * 13) * Math.cos(v.z * 17);
    v.multiplyScalar(bumpAmt);
    posAttr.setXYZ(i, v.x, v.y, v.z);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#4b1a36',
    emissive: '#ff5a18',
    emissiveIntensity: 1.45,
    roughness: 0.45,
    metalness: 0.2,
    flatShading: true,
  });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  grp.add(rock);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.28 * scale, 0.016 * scale, 8, 28),
    new THREE.MeshBasicMaterial({
      color: '#c45cff',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  ring.rotation.x = Math.PI * 0.38;
  grp.add(ring);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('glow'),
    color: '#ff7d2e',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  glow.scale.setScalar(0.85 * scale);
  grp.add(glow);

  grp.userData = { rock, ring, glow };
  return grp;
}

// 승자 유연 바디 키프레임: 천체 강림 → 히어로 착지 크라우치 → 어깨 툭툭 → 영웅적 우주 스탠스
const WINNER_BEND_KEYS = [
  { t: 0.0, fwd: -0.22, side: 0.04, twist: -0.1, squash: 1.09, gaze: 0.45, hipRoll: -0.04, headPitch: 0.16, headYaw: 0.0 },
  { t: 1.48, how: 'io', fwd: -0.18, side: -0.04, twist: 0.05, squash: 1.08, gaze: 0.65, hipRoll: 0.03, headPitch: 0.22, headYaw: 0.0 },
  { t: 1.6, how: 'in', fwd: 0.65, side: 0.06, twist: 0.26, squash: 0.68, gaze: 0.35, hipRoll: -0.05, headPitch: 0.28, headYaw: -0.12 },
  { t: 2.02, how: 'out', fwd: 0.46, side: 0.04, twist: 0.18, squash: 0.84, gaze: 0.55, hipRoll: -0.03, headPitch: 0.1, headYaw: -0.06 },
  { t: 2.38, how: 'io', fwd: 0.02, side: -0.06, twist: -0.28, squash: 1.02, gaze: 0.4, hipRoll: 0.05, headPitch: 0.08, headYaw: -0.42 },
  { t: 2.75, how: 'io', fwd: -0.04, side: -0.08, twist: -0.22, squash: 1.01, gaze: 0.5, hipRoll: 0.06, headPitch: 0.05, headYaw: -0.35 },
  { t: 3.15, how: 'back', fwd: -0.14, side: -0.12, twist: 0.16, squash: 1.04, gaze: 0.9, hipRoll: 0.08, headPitch: -0.06, headYaw: 0.08 },
  { t: 4.5, how: 'io', fwd: -0.12, side: -0.1, twist: 0.12, squash: 1.02, gaze: 0.92, hipRoll: 0.07, headPitch: -0.05, headYaw: 0.04 },
  { t: 6.0, how: 'io', fwd: -0.15, side: -0.13, twist: 0.15, squash: 1.03, gaze: 0.94, hipRoll: 0.09, headPitch: -0.06, headYaw: 0.06 },
];

export const meteor = {
  id: 'myth_meteor',
  name: '별의 심판 : 낙하 후',
  emo: '☄️',
  theme: 'meteor',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#160528', '#a428ff', '#ff6a22'],

  playVictory(ctx) {
    // ── 1. 성운 보라 + 화염 주황 조명 ──
    const lightCfg = {
      sky: new THREE.Color('#c878ff'),
      ground: new THREE.Color('#3b1224'),
      hi: 1.45,
      sun: new THREE.Color('#ff9d52'),
      si: 2.5,
      sunPos: new THREE.Vector3(2.8, 5.2, 3.4),
      sunAt: new THREE.Vector3(0, 0.7, 0),
    };
    ctx.setLight(lightCfg);

    // ── 2. 시네마틱 카메라 키프레임 (ctx.camKeys + fovKick + camDrift) ──
    const focusX = ctx.teammate ? 0.42 : 0.0;
    const camTimeline = [
      { t: 0.0, pos: [-1.45, 0.78, 4.35], look: [0, 2.35, -0.2], fov: 52, roll: -0.03 },
      { t: 1.6, how: 'inout', pos: [0.35, 1.22, 3.62], look: [0, 0.85, -0.2], fov: 46, roll: 0.02 },
      { t: 2.35, how: 'out', pos: [0.54, 1.32, 3.02], look: [0.1, 1.28, -0.5], fov: 44, roll: 0.01 },
      { t: 3.95, how: 'inout', pos: [-0.38, 1.32, 3.08], look: [0.12, 1.18, -0.3], fov: 42, roll: -0.01 },
      { t: 5.75, how: 'inout', pos: [focusX, 2.12, 5.18], look: [focusX * 0.7, 0.95, 0], fov: 48, roll: 0 },
      { t: 6.0, how: 'io', pos: [focusX, 2.16, 5.26], look: [focusX * 0.7, 0.96, 0], fov: 48.5, roll: 0 },
    ];

    // ── 3. 3D 무대: 용암 크레이터 + 부유 암반 + 충격파 + 별조각 + 성간 먼지 ──
    const floorMat = new THREE.MeshBasicMaterial({
      map: makeCraterFloorTex(),
      transparent: true,
      depthWrite: false,
    });
    const floor = ctx.add(new THREE.Mesh(new THREE.CircleGeometry(4.6, 44), floorMat));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;

    const rimGeo = new THREE.TorusGeometry(2.15, 0.19, 8, 28);
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#2b1236',
      emissive: '#6e1c38',
      emissiveIntensity: 0.65,
      roughness: 0.72,
      flatShading: true,
    });
    const craterRim = ctx.add(new THREE.Mesh(rimGeo, rimMat));
    craterRim.rotation.x = Math.PI / 2;
    craterRim.scale.set(1, 1, 0.45);
    craterRim.position.y = 0.04;

    const slabGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const slabMat = new THREE.MeshStandardMaterial({
      color: '#341540',
      emissive: '#8f2448',
      emissiveIntensity: 0.55,
      roughness: 0.65,
      metalness: 0.15,
      flatShading: true,
    });
    const slabs = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.18;
      const dist = 2.05 + seeded(i, 2) * 0.85;
      const mesh = ctx.add(new THREE.Mesh(slabGeo, slabMat));
      mesh.scale.set(
        0.95 + seeded(i, 4) * 0.75,
        0.28 + seeded(i, 5) * 0.22,
        0.8 + seeded(i, 6) * 0.65,
      );
      slabs.push({
        mesh,
        a,
        dist,
        baseY: 0.12 + seeded(i, 8) * 0.35,
        tiltX: (seeded(i, 9) - 0.5) * 0.7,
        tiltZ: (seeded(i, 10) - 0.5) * 0.7,
        phase: seeded(i, 12) * Math.PI * 2,
      });
    }

    const waveOrangeMat = new THREE.MeshBasicMaterial({
      color: '#ff7b33',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const waveOrange = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 36), waveOrangeMat));
    waveOrange.rotation.x = -Math.PI / 2;
    waveOrange.position.y = 0.06;

    const waveVioletMat = new THREE.MeshBasicMaterial({
      color: '#b84dff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const waveViolet = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.84, 1.02, 36), waveVioletMat));
    waveViolet.rotation.x = -Math.PI / 2;
    waveViolet.position.y = 0.09;

    const landingGlowMat = new THREE.SpriteMaterial({
      map: fxTex('glow'),
      color: '#ff8238',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const landingGlow = ctx.add(new THREE.Sprite(landingGlowMat));
    landingGlow.position.set(0, 0.35, 0);
    landingGlow.scale.setScalar(2.8);

    const miniMeteor = ctx.add(makeMiniMeteor(1.0));
    // ☄️ 짝 장갑이 운석을 쥐어 부술 때의 불티
    const DUST_N = 34, dustPos = new Float32Array(DUST_N * 3), dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = ctx.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: fxTex('glow'), color: '#ffb060', size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); dust.visible = false; dust.frustumCulled = false;

    const dustRingMat = new THREE.MeshBasicMaterial({
      color: '#c978ff',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const dustRing = ctx.add(new THREE.Mesh(new THREE.RingGeometry(2.85, 3.18, 48), dustRingMat));
    dustRing.rotation.x = -Math.PI / 2 + 0.24;
    dustRing.position.set(0, 1.65, -0.35);

    const shardGeo = new THREE.OctahedronGeometry(0.065, 0);
    const shardMat = new THREE.MeshBasicMaterial({
      color: '#ffd996',
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const shards = [];
    for (let i = 0; i < 12; i++) {
      const m = ctx.add(new THREE.Mesh(shardGeo, shardMat));
      shards.push({
        mesh: m,
        a: (i / 12) * Math.PI * 2,
        r: 1.55 + seeded(i, 21) * 1.65,
        y0: 0.4 + seeded(i, 22) * 2.4,
        spd: 0.35 + seeded(i, 23) * 0.55,
      });
    }

    const EMBER_N = 56;
    const emberPos = new Float32Array(EMBER_N * 3);
    const emberMeta = [];
    for (let i = 0; i < EMBER_N; i++) {
      emberMeta.push({
        a: seeded(i, 31) * Math.PI * 2,
        r: 0.35 + seeded(i, 32) * 3.1,
        phase: seeded(i, 33),
        spd: 0.22 + seeded(i, 34) * 0.35,
        swirl: (seeded(i, 35) - 0.5) * 1.4,
      });
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberPts = ctx.add(new THREE.Points(emberGeo, new THREE.PointsMaterial({
      map: fxTex('glow'),
      color: '#ff9642',
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })));
    emberPts.frustumCulled = false;

    // 패자 '별이 됨 (띵!)' 하늘 반짝임 스타 스프라이트
    const loserCount = Math.max(1, ctx.losers.length);
    const starGlints = [];
    for (let i = 0; i < loserCount; i++) {
      const gx = loserCount > 1 ? (i === 0 ? -1.45 : 1.45) : 0.95;
      const gy = loserCount > 1 ? (i === 0 ? 4.05 : 4.35) : 4.25;
      const gz = -5.6;
      const star = ctx.add(new THREE.Sprite(new THREE.SpriteMaterial({
        map: fxTex('star4'),
        color: '#fff6cc',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })));
      star.position.set(gx, gy, gz);
      const halo = ctx.add(new THREE.Sprite(new THREE.SpriteMaterial({
        map: fxTex('glow'),
        color: '#d48cff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })));
      halo.position.set(gx, gy, gz);
      starGlints.push({
        star,
        halo,
        gx,
        gy,
        gz,
        launchAt: 1.62 + i * 0.08,
        twinkleAt: 3.12 + i * 0.14,
      });
    }

    // 2v2 팀원 착지 보조 링
    const mateRingMat = new THREE.MeshBasicMaterial({
      color: '#d678ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mateRing = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.4, 0.56, 24), mateRingMat));
    mateRing.rotation.x = -Math.PI / 2;
    mateRing.position.set(1.18, 0.06, 0.42);

    // ── 4. 2D 오버레이: 성운 골드/바이올렛 별자리 프레임 + 타이틀 + '별이 됨' 띵! 큐 ──
    const scoreStr = Array.isArray(ctx.score) ? `${ctx.score[0]} : ${ctx.score[1]}` : '';
    const crestName = ctx.is2v2 && ctx.teammateName
      ? `${escHtml(ctx.winnerName)} & ${escHtml(ctx.teammateName)}`
      : escHtml(ctx.winnerName);

    ctx.overlayEl.innerHTML = `
      <div class="mm-flash" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 58%,rgba(255,214,158,0.85),rgba(164,40,255,0.45) 55%,rgba(22,5,40,0) 80%);opacity:0;"></div>
      <div class="mm-frame" style="position:absolute;inset:14px;border:1.5px solid rgba(255,205,138,0.42);box-shadow:inset 0 0 42px rgba(132,36,210,0.28);border-radius:10px;opacity:0;">
        <svg viewBox="0 0 1000 600" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;opacity:0.75;">
          <g stroke="rgba(255,214,148,0.55)" stroke-width="1.2" fill="none">
            <polyline points="22,88 64,44 132,54 176,24" />
            <polyline points="978,88 936,44 868,54 824,24" />
            <polyline points="22,512 68,554 148,544" />
            <polyline points="978,512 932,554 852,544" />
          </g>
          <g fill="#ffe8b0">
            <circle cx="22" cy="88" r="2.6" /><circle cx="64" cy="44" r="3.4" /><circle cx="132" cy="54" r="2.2" /><circle cx="176" cy="24" r="3" />
            <circle cx="978" cy="88" r="2.6" /><circle cx="936" cy="44" r="3.4" /><circle cx="868" cy="54" r="2.2" /><circle cx="824" cy="24" r="3" />
            <circle cx="22" cy="512" r="2.6" /><circle cx="68" cy="554" r="3.2" /><circle cx="148" cy="544" r="2.2" />
            <circle cx="978" cy="512" r="2.6" /><circle cx="932" cy="554" r="3.2" /><circle cx="852" cy="544" r="2.2" />
          </g>
        </svg>
      </div>
      <div class="mm-header" style="position:absolute;left:50%;top:7.5%;transform:translateX(-50%) translateY(-10px);text-align:center;opacity:0;white-space:nowrap;">
        <div style="font:800 12px/1 Pretendard,sans-serif;letter-spacing:.34em;color:#d9a6ff;text-shadow:0 0 12px rgba(164,40,255,0.9);margin-bottom:6px;">✦ CELESTIAL JUDGMENT · AFTERMATH ✦</div>
        <div style="font:900 clamp(22px,3.4vw,34px)/1.15 Pretendard,sans-serif;background:linear-gradient(180deg,#fff6d6 0%,#ffb76b 55%,#d27aff 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 3px 16px rgba(164,40,255,0.88));letter-spacing:.06em;">☄️ 별의 심판 : 낙하 후</div>
        <div style="display:inline-flex;align-items:center;gap:10px;margin-top:8px;padding:4px 16px;border-radius:999px;background:rgba(22,5,40,0.68);border:1px solid rgba(255,196,120,0.52);box-shadow:0 0 18px rgba(255,106,34,0.32);">
          <span style="font:800 13px/1.2 Pretendard,sans-serif;color:#ffe6bd;letter-spacing:.08em;">★ ${crestName}</span>
          ${scoreStr ? `<span style="font:800 12px/1.2 Pretendard,sans-serif;color:#ff9b54;border-left:1px solid rgba(255,205,138,0.35);padding-left:10px;">${scoreStr}</span>` : ''}
        </div>
      </div>
      <div class="mm-ding" style="position:absolute;right:18%;top:22%;font:900 18px/1.1 Pretendard,sans-serif;color:#fff6c8;text-shadow:0 0 14px #ffb347,0 0 28px #a428ff;letter-spacing:.08em;opacity:0;transform:scale(0.6);">✦ 띵!</div>
    `;

    const flashEl = ctx.overlayEl.querySelector('.mm-flash');
    const frameEl = ctx.overlayEl.querySelector('.mm-frame');
    const headerEl = ctx.overlayEl.querySelector('.mm-header');
    const dingEl = ctx.overlayEl.querySelector('.mm-ding');

    // ── 5. 프레임 업데이트 (100% t 기반 결정론적) ──
    return {
      tick(t) {
        const landImpact = spike(t, 1.6, 0.04, 0.55, 1);
        const landSpring = spring(t, 1.6, 17, 5.8);
        const openWave = lin(t, 0.0, 1.15);
        const landWave = lin(t, 1.6, 2.75);

        lightCfg.hi = 1.4 + 0.55 * landImpact;
        lightCfg.si = 2.4 + 1.1 * landImpact;

        // 충격파 링 2종
        if (t < 1.35) {
          const r = 0.6 + easeOut(openWave) * 3.8;
          waveOrange.scale.setScalar(r);
          waveOrangeMat.opacity = (1 - openWave) * 0.55;
          waveViolet.scale.setScalar(0.5 + easeOut(openWave) * 3.2);
          waveVioletMat.opacity = (1 - openWave) * 0.45;
        } else {
          const r1 = 0.45 + easeOut(landWave) * 4.8;
          const r2 = 0.45 + easeOut(lin(t, 1.66, 2.95)) * 4.3;
          waveOrange.scale.setScalar(r1);
          waveOrangeMat.opacity = t >= 1.6 ? (1 - landWave) * 0.92 : 0;
          waveViolet.scale.setScalar(r2);
          waveVioletMat.opacity = t >= 1.66 ? (1 - lin(t, 1.66, 2.95)) * 0.85 : 0;
        }

        floor.rotation.z = t * 0.09;
        dustRing.rotation.z = -t * 0.42;
        dustRingMat.opacity = 0.22 + 0.22 * smoothstep(lin(t, 3.4, 4.6));
        landingGlow.scale.setScalar(2.4 + 1.8 * landImpact + Math.sin(t * 4.2) * 0.2);
        landingGlowMat.opacity = 0.42 + 0.45 * landImpact;

        for (const s of slabs) {
          const jolt = landImpact * (0.45 + 0.35 * Math.sin(s.phase));
          const hover = Math.sin(t * 1.9 + s.phase) * 0.09;
          const rOut = s.dist + landImpact * 0.28;
          s.mesh.position.set(
            Math.cos(s.a + t * 0.06) * rOut,
            s.baseY + jolt + hover,
            Math.sin(s.a + t * 0.06) * rOut,
          );
          s.mesh.rotation.set(s.tiltX + Math.sin(t * 1.1 + s.phase) * 0.14, s.a + t * 0.2, s.tiltZ);
        }

        for (const sh of shards) {
          const ang = sh.a + t * sh.spd;
          sh.mesh.position.set(
            Math.cos(ang) * sh.r,
            sh.y0 + Math.sin(t * 2.1 + sh.a) * 0.24,
            Math.sin(ang) * sh.r,
          );
          sh.mesh.rotation.set(t * 1.8 + sh.a, t * 2.3, 0);
        }

        for (let i = 0; i < EMBER_N; i++) {
          const em = emberMeta[i];
          const p = (em.phase + t * em.spd) % 1;
          const ang = em.a + t * em.swirl;
          const rad = em.r * (0.85 + 0.35 * p);
          emberPos[i * 3] = Math.cos(ang) * rad;
          emberPos[i * 3 + 1] = 0.08 + p * 4.4;
          emberPos[i * 3 + 2] = Math.sin(ang) * rad;
        }
        emberGeo.attributes.position.needsUpdate = true;

        // ── 승자 유연 모션: evalKeys + 히어로 착지 spring 반동 + 어깨 털기 headRot ──
        const wb = evalKeys(WINNER_BEND_KEYS, t);
        const breath = Math.sin(t * 2.1) * 0.025;
        const brushTwist = t >= 2.3 && t < 3.05 ? Math.sin(lin(t, 2.3, 3.05) * Math.PI * 4) * 0.14 : 0;

        let wY = 0;
        let wBodyY = 0;
        let wYaw = Math.PI;
        let armRot = [0, 0, 0];
        let leftHand = [-0.28, 0.72, 0.08];

        if (t < 1.6) {
          const dk = easeInOut(lin(t, 0.0, 1.6));
          wY = lerp(3.6, 0.0, dk);
          armRot = [-0.35, 0, -0.55 + 0.2 * dk];
          leftHand = [-0.42, 0.88, 0.14];
        } else if (t < 2.25) {
          const ck = lin(t, 1.6, 2.25);
          const crouch = Math.sin(clamp(ck * 1.15) * Math.PI);
          wBodyY = -0.22 * (1 - smoothstep(lin(t, 1.82, 2.25))) - landSpring * 0.05;
          armRot = [0.65 * (1 - ck), 0, -0.42 * (1 - ck)];
          leftHand = [-0.32, 0.42 + 0.32 * ck, 0.26 - 0.12 * crouch];
        } else if (t < 3.1) {
          const brushK = lin(t, 2.3, 3.05);
          const sw = Math.sin(brushK * Math.PI * 4);
          wBodyY = breath;
          wYaw = Math.PI + Math.sin(brushK * Math.PI) * 0.16;
          armRot = [-0.15, 0, -0.18];
          leftHand = [0.06 + sw * 0.09, 0.92 + Math.abs(sw) * 0.04, 0.24];
        } else {
          const rk = easeOut(lin(t, 3.1, 3.7));
          wBodyY = breath * 1.2;
          wYaw = Math.PI - 0.12 * rk;
          armRot = [-1.18 * rk, 0.15 * rk, -0.28 * rk];
          leftHand = [-0.34, 0.68 + breath, 0.12];
        }

        ctx.poseChar(ctx.winner, {
          visible: true,
          pos: [0, wY, 0],
          rotY: wYaw,
          bodyPos: [0, wBodyY, 0],
          bodyRot: [0, 0, 0],
          hipRoll: wb.hipRoll,
          bend: {
            fwd: wb.fwd - landSpring * 0.16 + breath * 0.6,
            side: wb.side + Math.sin(t * 1.6) * 0.025,
            twist: wb.twist + brushTwist,
            squash: clamp(wb.squash + landSpring * 0.14, 0.58, 1.24),
            gaze: wb.gaze,
          },
          headRot: [wb.headPitch, wb.headYaw, -wb.hipRoll * 0.6],
          armRot,
          leftHand,
          hidePaddle: true,
        });

        const glove = ctx.winner.paddleModel?.userData.pair === 'meteor' ? gloveVictory(ctx.winner, t) : null; // ☄️ 짝 장갑: 착지·운석 부수기를 진짜 주먹으로 (docs/dev/paddle-myth.md)

        // 미니 운석 궤도
        const orbitK = smoothstep(lin(t, 2.15, 3.15));
        const orbAng = t * 2.8;
        miniMeteor.position.set(
          lerp(0.85 * Math.cos(t * 1.4), 0.36 + Math.cos(orbAng) * 0.42, orbitK),
          lerp(wY + 1.35, 1.48 + Math.sin(orbAng * 1.2) * 0.12, orbitK),
          lerp(-0.65, 0.28 + Math.sin(orbAng) * 0.42, orbitK),
        );
        miniMeteor.scale.setScalar(lerp(0.55, 0.92, orbitK));
        if (glove) { // 머리 옆으로 불러들였다가 주먹으로 올려치면 부서짐
          miniMeteor.position.lerp(glove.rock, glove.call); miniMeteor.scale.multiplyScalar(1 - 0.5 * glove.call);
          const b = glove.crush; miniMeteor.visible = b < 1; if (b > 0) miniMeteor.scale.multiplyScalar(1 - b);
          const s = (t - CRUSH_T) / 0.7; dust.visible = s > 0 && s < 1;
          if (dust.visible) { if (!dust.at) dust.at = glove.rock.clone(); for (let n = 0; n < DUST_N; n++) { const a = n * 2.4, up = 1 - 2 * ((n + 0.5) / DUST_N), r = Math.sqrt(1 - up * up), d = (0.1 + 0.55 * easeOut(s)) * (0.5 + seeded(n, 51) * 0.6); dustPos.set([dust.at.x + Math.cos(a) * r * d, dust.at.y + up * d - 0.3 * s * s, dust.at.z + Math.sin(a) * r * d], n * 3); } dust.geometry.attributes.position.needsUpdate = true; dust.material.opacity = 1 - s * s; }
        }
        miniMeteor.userData.rock.rotation.set(t * 2.1, t * 2.8, t * 1.3);
        miniMeteor.userData.ring.rotation.z = -t * 3.5;

        // ── 2v2 팀원: t >= 4.0 강하 → 매칭 히어로 착지 크라우치-스프링 반동 ──
        if (ctx.teammate) {
          const jk = lin(t, 4.0, 4.52);
          const jEase = easeOut(jk);
          const mVis = t >= 4.0;
          const mY = lerp(2.8, 0.0, jEase);
          const mLand = bump(t, 4.46, 0.38);
          const mSpr = spring(t, 4.52, 18, 6.2);
          const mRise = smoothstep(lin(t, 4.72, 5.18));
          ctx.poseChar(ctx.teammate, {
            visible: mVis,
            pos: [1.18, mY, 0.42],
            rotY: Math.PI - 0.22,
            bodyPos: [0, -0.18 * mLand - mSpr * 0.04, 0],
            bodyRot: [0, 0, 0],
            hipRoll: -0.07 * mRise,
            bend: {
              fwd: lerp(-0.18, 0.58 * mLand - 0.12 * mRise, smoothstep(lin(t, 4.35, 4.58))) - mSpr * 0.14,
              side: 0.1 * mRise,
              twist: -0.18 * mRise + 0.2 * mLand,
              squash: clamp(1.06 - 0.34 * mLand + mSpr * 0.12, 0.62, 1.22),
              gaze: lerp(0.45, 0.88, mRise),
            },
            headRot: [0.18 * mLand - 0.05 * mRise, 0.08 * mRise, 0.05 * mRise],
            armRot: [-0.75 * mRise + 0.45 * mLand, 0, -0.35],
            hidePaddle: true,
          });
          const mrk = lin(t, 4.5, 5.22);
          mateRing.scale.setScalar(0.5 + easeOut(mrk) * 2.1);
          mateRingMat.opacity = t >= 4.5 ? (1 - mrk) * 0.72 : 0;
        } else {
          mateRingMat.opacity = 0;
        }

        // ── 패자 유연 모션 (ALL ctx.losers): 공포 스쿼시(0.72) → 발사 스트레치(1.28) + 허우적 회전 → 별이 됨! ──
        ctx.losers.forEach((loser, i) => {
          const sg = starGlints[i] || starGlints[0];
          const startX = ctx.losers.length > 1 ? (i === 0 ? -1.05 : 1.05) : 0.35;
          const startZ = -1.78;

          if (t < sg.launchAt) {
            const panic = smoothstep(lin(t, 0.25, 1.45));
            const shiver = ctx.reducedMotion ? 0 : Math.sin(t * 38 + i * 2) * 0.04;
            const headShake = ctx.reducedMotion ? 0 : Math.sin(t * 28 + i) * 0.22 * panic;
            ctx.poseChar(loser, {
              visible: true,
              pos: [startX + shiver, 0, startZ],
              rotY: Math.PI + (startX > 0 ? -0.25 : 0.25),
              bodyPos: [0, -0.06 * panic, 0],
              bodyRot: [0, 0, 0],
              hipRoll: shiver * 2.2,
              bend: {
                fwd: 0.28 * panic,
                side: shiver * 4.5,
                twist: Math.sin(t * 18 + i) * 0.16 * panic,
                squash: lerp(0.96, 0.72, panic),
                gaze: 0.25,
              },
              headRot: [-0.42 * panic, headShake, shiver * 3.0],
              armRot: [-0.85, 0, 0.45],
              leftHand: [-0.36, 0.95, 0.2],
              scale: 1,
              hidePaddle: true,
            });
          } else if (t < sg.twinkleAt) {
            const fk = lin(t, sg.launchAt, sg.twinkleAt);
            const posK = easeIn(fk) * 0.35 + fk * 0.65;
            const lx = lerp(startX, sg.gx, posK);
            const ly = lerp(0.1, sg.gy, easeOut(fk)) + Math.sin(fk * Math.PI) * 1.15;
            const lz = lerp(startZ, sg.gz, posK);
            const sc = Math.max(0.02, 1 - Math.pow(fk, 0.72));
            const spin = ctx.reducedMotion ? fk * 2.5 : fk * 18.0;
            const flail = ctx.reducedMotion ? 2.5 : 16.0;
            ctx.poseChar(loser, {
              visible: true,
              pos: [lx, ly, lz],
              rot: [spin * 0.9, spin * 1.25 + i, spin * 1.1],
              bodyPos: [0, 0, 0],
              bodyRot: [0, 0, 0],
              bend: {
                fwd: Math.sin(t * flail + i) * 0.55,
                side: Math.cos(t * flail * 1.15 + i) * 0.5,
                twist: Math.sin(t * flail * 0.9 + 1) * 0.65,
                squash: lerp(1.28, 1.12, fk),
                gaze: 0,
              },
              headRot: [Math.sin(t * flail) * 0.4, Math.cos(t * flail) * 0.45, 0],
              armRot: [-1.4, 0, 0.9],
              scale: sc,
              hidePaddle: true,
            });
          } else {
            ctx.poseChar(loser, { visible: false });
          }
        });

        // 하늘 '띵!' 별 반짝임 스프라이트
        for (const sg of starGlints) {
          const pulse = Math.max(0, spike(t, sg.twinkleAt + 0.08, 0.08, 0.55, 1));
          const sc = pulse * (1.85 + 0.45 * Math.sin((t - sg.twinkleAt) * 28));
          sg.star.scale.setScalar(Math.max(0.001, sc));
          sg.star.material.opacity = pulse;
          sg.star.material.rotation = (t - sg.twinkleAt) * 2.4;
          sg.halo.scale.setScalar(Math.max(0.001, sc * 1.45));
          sg.halo.material.opacity = pulse * 0.65;
        }

        // ── 시네마틱 카메라: ctx.camKeys + 히어로 착지 대폭 fovKick + 우주 camDrift ──
        const fovOff =
          fovKick(t, 1.6, -9.5, 0.44, ctx.reducedMotion) +
          (ctx.teammate ? fovKick(t, 4.52, -4.0, 0.3, ctx.reducedMotion) : 0);
        ctx.camKeys(camTimeline, t, { drift: 0.042, fovOffset: fovOff });
        if (landImpact > 0.01) ctx.shake(0.24 * landImpact, t);

        // ── 2D 오버레이 업데이트 ──
        if (flashEl) {
          flashEl.style.opacity = ctx.reducedMotion ? '0' : String((landImpact * 0.65).toFixed(3));
        }
        if (frameEl) {
          frameEl.style.opacity = String(smoothstep(lin(t, 0.15, 0.85)).toFixed(3));
        }
        if (headerEl) {
          const hk = easeOut(lin(t, 0.25, 1.0));
          headerEl.style.opacity = String((hk * 0.96).toFixed(3));
          headerEl.style.transform = `translateX(-50%) translateY(${((1 - hk) * -14).toFixed(1)}px)`;
        }
        if (dingEl) {
          const dk = spike(t, 3.22, 0.08, 1.15, 1);
          dingEl.style.opacity = String((dk * 0.95).toFixed(3));
          dingEl.style.transform = `scale(${(0.65 + 0.45 * easeOutBack(lin(t, 3.12, 3.35))).toFixed(3)})`;
        }

        // ── 스튜디오급 Web Audio (리버브 + 스테레오 패닝 + FM/신스/임팩트/크래클) ──
        if (t >= 0.04) {
          ctx.audio.once('cosmic_open', () => {
            // 웅장한 우주 서브 럼블 + 성운 바람
            ctx.audio.synth({
              freq: 62,
              freqEnd: 42,
              type: 'sawtooth',
              detuneCents: 14,
              filterStart: 420,
              filterEnd: 130,
              q: 1.8,
              dur: 1.65,
              gain: 0.22,
              attack: 0.14,
              wet: 0.65,
            });
            ctx.audio.burst({
              f0: 260,
              f1: 780,
              q: 1.2,
              type: 'bandpass',
              dur: 1.35,
              gain: 0.16,
              attack: 0.2,
              pan: -0.22,
              wet: 0.6,
            });
          });
        }
        if (t >= 1.58) {
          ctx.audio.once('meteor_land', () => {
            // 대지를 울리는 히어로 착지 임팩트 + 화염 파편 크래클
            ctx.audio.impact({
              subFreq: 48,
              punch: 0.74,
              crackleCount: 16,
              filterFreq: 1450,
              wet: 0.55,
            });
            if (ctx.winner.paddleModel?.userData.pair !== 'meteor') ctx.audio.crackle({ // 건틀렛이면 진짜 바위 소리가 나옴
              count: 22,
              span: 0.58,
              fMin: 900,
              fMax: 5200,
              gain: 0.24,
              type: 'bandpass',
              start: 0.06,
              wet: 0.45,
            });
            ctx.audio.burst({
              f0: 1200,
              f1: 180,
              q: 0.9,
              type: 'lowpass',
              dur: 0.55,
              gain: 0.26,
              wet: 0.5,
            });
          });
        }
        if (t >= 1.66) {
          ctx.audio.once('loser_launch', () => {
            // 스테레오 피치 상승 만화 로켓단 발사 휘파람!
            ctx.audio.synth({
              freq: 320,
              freqEnd: 2250,
              type: 'sine',
              detuneCents: 4,
              filterStart: 4200,
              filterEnd: 6500,
              vibratoHz: 14,
              vibratoCents: 38,
              dur: 1.25,
              gain: 0.16,
              attack: 0.02,
              pan: ctx.losers.length > 1 ? -0.45 : 0.28,
              wet: 0.58,
            });
            if (ctx.losers.length > 1) {
              ctx.audio.synth({
                start: 0.09,
                freq: 370,
                freqEnd: 2480,
                type: 'sine',
                detuneCents: 4,
                filterStart: 4200,
                filterEnd: 6500,
                vibratoHz: 15,
                vibratoCents: 38,
                dur: 1.18,
                gain: 0.14,
                attack: 0.02,
                pan: 0.45,
                wet: 0.58,
              });
            }
          });
        }
        if (t >= 3.12) {
          ctx.audio.once('star_ding_0', () => {
            // 초청명 수정 FM 별 반짝임 '띵!' 차임
            const p0 = ctx.losers.length > 1 ? -0.42 : 0.35;
            ctx.audio.fm({ carrier: 2093, modRatio: 2.0, modIndex: 1.8, dur: 0.85, gain: 0.2, attack: 0.003, pan: p0, wet: 0.85 });
            ctx.audio.mode({ freq: 3136, amp: 0.14, decay: 0.38, pan: p0, wet: 0.85 });
            ctx.audio.tick({ freq: 5800, q: 5.0, dur: 0.008, gain: 0.16, pan: p0, wet: 0.5 });
          });
        }
        if (ctx.losers.length > 1 && t >= 3.26) {
          ctx.audio.once('star_ding_1', () => {
            ctx.audio.fm({ carrier: 2349.32, modRatio: 2.0, modIndex: 1.8, dur: 0.8, gain: 0.18, attack: 0.003, pan: 0.42, wet: 0.85 });
            ctx.audio.mode({ freq: 3520, amp: 0.12, decay: 0.35, pan: 0.42, wet: 0.85 });
          });
        }
        if (t >= 4.0) {
          ctx.audio.once('cosmic_choir', () => {
            // 웅장한 SF 디튠 합창 패드 + 성간 멜로디 팡파르
            const padNotes = [
              [146.83, -0.55],
              [220.0, 0.55],
              [293.66, -0.25],
              [349.23, 0.25],
              [440.0, 0.0],
            ];
            for (const [f, pan] of padNotes) {
              ctx.audio.synth({
                freq: f,
                type: 'sawtooth',
                detuneCents: 12,
                filterStart: 900,
                filterEnd: 2400,
                q: 1.2,
                vibratoHz: 4.5,
                vibratoCents: 10,
                attack: 0.35,
                dur: 1.95,
                gain: 0.075,
                pan,
                wet: 0.8,
              });
            }
            ctx.audio.melody(
              [
                [0.08, 587.33, 0.42, 0.11],
                [0.34, 659.25, 0.42, 0.11],
                [0.62, 880.0, 0.55, 0.13],
                [0.98, 1046.5, 0.95, 0.14],
              ],
              { voice: 'fm', modRatio: 1.5, modIndex: 1.4, wet: 0.78 },
            );
          });
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 ONLY (카메라·배경·2D 오버레이 점유 없음)
    const hold = plazaPair(ctx, 'meteor', GLOVE_GRIP), DN = 24; // ☄️ 운석을 불러 손에 든 탁구채로 부숨 (황금 건틀렛이면 주먹으로)
    const dust = hold && ctx.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(DN * 3), 3)), new THREE.PointsMaterial({ map: fxTex('glow'), color: '#ffb060', size: 0.11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    if (dust) { dust.visible = false; dust.frustumCulled = false; }
    const rockAt = new THREE.Vector3();
    const craterRing = ctx.add(new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.88, 32),
      new THREE.MeshBasicMaterial({
        color: '#ff6a22',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    ));
    craterRing.rotation.x = -Math.PI / 2;
    craterRing.position.y = 0.04;

    const outerRing = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.025, 8, 32),
      new THREE.MeshBasicMaterial({
        color: '#b44dff',
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ));
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.07;

    const miniMeteor = ctx.add(makeMiniMeteor(0.68));

    const rockGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#3c164a',
      emissive: '#ff5e1a',
      emissiveIntensity: 0.9,
      flatShading: true,
    });
    const rocks = [];
    for (let i = 0; i < 6; i++) {
      const m = ctx.add(new THREE.Mesh(rockGeo, rockMat));
      rocks.push({ mesh: m, a: (i / 6) * Math.PI * 2 });
    }

    const N = 24;
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const embers = ctx.add(new THREE.Points(geo, new THREE.PointsMaterial({
      map: fxTex('glow'),
      color: '#ff9642',
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })));
    embers.frustumCulled = false;

    return {
      tick(t) {
        const len = ctx.len || 4.0;
        const env = Math.sin(clamp(t / len) * Math.PI);
        const takeOff = bump(t, 0.0, 0.35);
        const hover = easeOut(lin(t, 0.28, 0.95)) * (1 - easeIn(lin(t, len - 0.85, len - 0.22)));
        const landDip = bump(t, len - 0.42, 0.35);
        const landSpr = spring(t, len - 0.32, 18, 7.0);

        craterRing.rotation.z = -t * 1.4;
        craterRing.scale.setScalar(0.65 + 0.45 * env);
        outerRing.rotation.z = t * 2.1;
        outerRing.position.y = 0.07 + hover * 0.22;

        // 유연한 천체 부양 → 히어로 착지 반동 포즈
        ctx.poseChar(ctx.char, {
          bodyPos: [0, hover * 0.38 - 0.1 * takeOff - 0.12 * landDip, 0],
          bodyRot: [0, 0, 0],
          hipRoll: 0.08 * hover * Math.sin(t * 1.8),
          bend: {
            fwd: -0.2 * hover + 0.34 * takeOff + 0.45 * landDip - landSpr * 0.12,
            side: -0.1 * hover * Math.sin(t * 1.8),
            twist: 0.18 * hover,
            squash: clamp(1 + 0.09 * hover - 0.18 * takeOff - 0.22 * landDip + landSpr * 0.1, 0.68, 1.2),
            gaze: 0.85,
          },
          headRot: [-0.1 * hover + 0.14 * landDip, Math.sin(t * 1.4) * 0.14 * hover, 0],
          armRot: [-1.1 * hover, 0, -0.35 * hover],
          leftHand: [-0.34, 0.72 + hover * 0.22, 0.14],
          hidePaddle: !hold,
        });

        const a = t * 3.4;
        miniMeteor.position.set(Math.cos(a) * 0.62, 1.25 + hover * 0.36 + Math.sin(a * 1.5) * 0.1, Math.sin(a) * 0.62);
        miniMeteor.scale.setScalar(0.85 * Math.max(0.01, env));
        miniMeteor.userData.rock.rotation.set(t * 2.6, t * 3.2, 0);
        if (hold) {
          const g = glovePlaza(hold.c, t, hold.pair && !!ctx.audioCtx); hold.at(t, g);
          if (!hold.pair && t >= PLAZA_CRUSH) ctx.audio.once('plaza_meteor_crush', () => ctx.audio.impact({ subFreq: 50, punch: 0.6, crackleCount: 14, filterFreq: 1900, wet: 0.45 }));
          const s = (t - PLAZA_CRUSH) / 0.7, at = (ctx.char.chest || ctx.char.body); dust.visible = s > 0 && s < 1;
          if (s < 0) { at.updateWorldMatrix(true, false); ctx.props.worldToLocal(at.localToWorld(rockAt.set(...g.rock))); }
          miniMeteor.position.lerp(rockAt, g.call); miniMeteor.scale.multiplyScalar((1 - 0.45 * g.call) * Math.max(0.01, 1 - g.crush)); miniMeteor.visible = g.crush < 1;
          if (dust.visible) { const P = dust.geometry.attributes.position; for (let n = 0; n < DN; n++) { const b = n * 2.4, up = 1 - 2 * ((n + 0.5) / DN), r = Math.sqrt(1 - up * up), d = (0.1 + 0.55 * easeOut(s)) * (0.5 + seeded(n, 51) * 0.6); P.setXYZ(n, rockAt.x + Math.cos(b) * r * d, rockAt.y + up * d - 0.3 * s * s, rockAt.z + Math.sin(b) * r * d); } P.needsUpdate = true; dust.material.opacity = 1 - s * s; }
        }

        for (const r of rocks) {
          const ra = r.a + t * 1.6;
          r.mesh.position.set(Math.cos(ra) * 0.85, 0.2 + hover * 0.55 + Math.sin(t * 3 + r.a) * 0.1, Math.sin(ra) * 0.85);
          r.mesh.rotation.set(t * 2, t * 2.5, 0);
          r.mesh.scale.setScalar(Math.max(0.01, env));
        }

        for (let i = 0; i < N; i++) {
          const p = (seeded(i, 41) + t * 0.55) % 1;
          const ea = seeded(i, 42) * Math.PI * 2 + t * 1.4;
          pos[i * 3] = Math.cos(ea) * (0.35 + p * 0.55);
          pos[i * 3 + 1] = 0.08 + p * 1.9;
          pos[i * 3 + 2] = Math.sin(ea) * (0.35 + p * 0.55);
        }
        geo.attributes.position.needsUpdate = true;

        if (t >= 0.05) {
          ctx.audio.once('plaza_meteor_open', () => {
            ctx.audio.synth({ freq: 88, freqEnd: 52, type: 'sawtooth', filterStart: 480, filterEnd: 160, dur: 0.78, gain: 0.14, attack: 0.04, wet: 0.5 });
            ctx.audio.burst({ f0: 280, f1: 720, dur: 0.55, gain: 0.1, wet: 0.45 });
          });
        }
        if (t >= 1.1) {
          ctx.audio.once('plaza_meteor_chime', () => {
            ctx.audio.fm({ carrier: 1760, modRatio: 2.0, modIndex: 1.6, dur: 0.6, gain: 0.13, wet: 0.75 });
            ctx.audio.mode({ freq: 2637, amp: 0.09, decay: 0.3, start: 0.06, wet: 0.75 });
          });
        }
        if (t >= len - 0.35) {
          ctx.audio.once('plaza_meteor_land', () => {
            ctx.audio.impact({ subFreq: 56, punch: 0.34, crackleCount: 6, filterFreq: 1100, wet: 0.35 });
          });
        }
      },
      clear() { hold?.off(); },
    };
  },
};

export default meteor;
