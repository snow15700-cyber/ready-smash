// △ 신화 감정표현 8: 삼위일체 : 봉인 (myth_triangle)
// - 전설 스매시 '결계 : 삼위일체' 승리 에필로그: 보라 아공간 정삼각 마법진 + 3꼭짓점 빛 기둥 →
//   3인(1v1=승자+분신2 / 2v2=승자+실제 팀원+분신1) 유연한 기 모으기 & 보라 광선 집중 → t=2.6 삼각 프리즘 '봉인 완료!'(스프링 해방)
//   패자들은 중앙 삼각 프리즘 안에 갇혀 무중력으로 공중에 둥둥 떠서 온몸으로 코믹하게 허우적거림 → t=4.0 3인 동시 승리 포즈
import * as THREE from 'three';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import {
  clamp,
  lerp,
  lin,
  smoothstep,
  easeOut,
  easeIn,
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

function seeded(i, salt = 1) {
  const x = Math.sin(i * 151.3 + salt * 271.9) * 43758.5453123;
  return x - Math.floor(x);
}

// 거대 정삼각형 결계 마법진 바닥 텍스처
function makeTriSealTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 8, m, m, m * 0.96);
    bg.addColorStop(0, 'rgba(226,196,255,0.42)');
    bg.addColorStop(0.42, 'rgba(155,77,255,0.32)');
    bg.addColorStop(0.8, 'rgba(66,18,145,0.16)');
    bg.addColorStop(1, 'rgba(20,7,43,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, w);

    g.lineCap = 'round';
    g.lineJoin = 'round';

    g.strokeStyle = 'rgba(226,196,255,0.92)';
    g.lineWidth = 4.5;
    g.beginPath();
    g.arc(m, m, m * 0.9, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(155,77,255,0.82)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(m, m, m * 0.82, 0, Math.PI * 2);
    g.stroke();

    g.beginPath();
    g.arc(m, m, m * 0.43, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(226,196,255,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r0 = i % 4 === 0 ? m * 0.78 : m * 0.83;
      g.beginPath();
      g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0);
      g.lineTo(m + Math.cos(a) * (m * 0.9), m + Math.sin(a) * (m * 0.9));
      g.stroke();
    }

    const drawTri = (r, rot, col, lw) => {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = rot + (i / 3) * Math.PI * 2 - Math.PI / 2;
        const x = m + Math.cos(a) * r;
        const y = m + Math.sin(a) * r;
        g[i ? 'lineTo' : 'moveTo'](x, y);
      }
      g.stroke();
    };

    drawTri(m * 0.82, 0, 'rgba(155,77,255,0.9)', 13);
    drawTri(m * 0.82, 0, '#ffffff', 4.5);
    drawTri(m * 0.43, Math.PI, 'rgba(226,196,255,0.88)', 3.2);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      const vx = m + Math.cos(a) * (m * 0.82);
      const vy = m + Math.sin(a) * (m * 0.82);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(vx, vy, 9, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#c880ff';
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(vx, vy, 21, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

// 반투명 보라 에너지 분신 (1v1은 2명, 2v2는 실제 팀원 + 1명, 광장은 소형 2명)
function makeEnergyClone(scale = 1) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#c98aff',
    emissive: '#8f30ff',
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.15,
    transparent: true,
    opacity: 0.72,
  });
  const rimMat = new THREE.MeshBasicMaterial({
    color: '#f0dcff',
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.58, 10), bodyMat);
  torso.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), bodyMat);
  head.position.y = 1.12;

  const armR = new THREE.Group();
  armR.position.set(0.24, 0.86, 0);
  const handR = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), rimMat);
  handR.position.set(0.04, 0.04, -0.26);
  armR.add(handR);

  const armL = new THREE.Group();
  armL.position.set(-0.24, 0.86, 0);
  const handL = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), rimMat);
  handL.position.set(-0.04, 0.04, -0.24);
  armL.add(handL);

  const halo = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.24, 3), rimMat);
  halo.position.set(0, 1.45, 0);
  body.add(torso, head, armR, armL, halo);

  const aura = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.37, 3), rimMat);
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.03;

  g.add(body, aura);
  g.scale.setScalar(scale);
  g.userData = { body, armR, armL, aura, halo, bodyMat, rimMat };
  return g;
}

// 3D 빔을 두 지점 사이에 배치하는 헬퍼
const _bDir = new THREE.Vector3();
const _bMid = new THREE.Vector3();
const _bUp = new THREE.Vector3(0, 1, 0);
function placeBeam(mesh, a, b, radius = 1) {
  _bDir.subVectors(b, a);
  const dist = _bDir.length();
  if (dist < 0.001) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  _bMid.addVectors(a, b).multiplyScalar(0.5);
  mesh.position.copy(_bMid);
  mesh.quaternion.setFromUnitVectors(_bUp, _bDir.normalize());
  mesh.scale.set(radius, dist, radius);
}

// 3인 동기화 유연 바디 키프레임: 집중 채널링(전경+비틀기+압축) → t=2.6 봉인 해방 스냅 → 기하학 승리 포즈
const CASTER_BEND_KEYS = [
  { t: 0.0, fwd: 0.08, side: 0.0, twist: 0.0, squash: 0.96, gaze: 0.5, hipRoll: 0.0, headPitch: 0.05 },
  { t: 0.72, how: 'out', fwd: 0.26, side: 0.04, twist: 0.28, squash: 0.9, gaze: 0.65, hipRoll: -0.03, headPitch: 0.06 },
  { t: 2.52, how: 'in', fwd: 0.36, side: 0.08, twist: 0.42, squash: 0.86, gaze: 0.78, hipRoll: -0.06, headPitch: -0.04 },
  { t: 2.64, how: 'back', fwd: -0.28, side: -0.1, twist: -0.24, squash: 1.14, gaze: 0.9, hipRoll: 0.08, headPitch: -0.14 },
  { t: 3.35, how: 'io', fwd: -0.12, side: -0.08, twist: -0.1, squash: 1.02, gaze: 0.86, hipRoll: 0.06, headPitch: -0.04 },
  { t: 4.15, how: 'back', fwd: -0.12, side: -0.14, twist: 0.16, squash: 1.04, gaze: 0.94, hipRoll: 0.09, headPitch: -0.05 },
  { t: 6.0, how: 'io', fwd: -0.1, side: -0.12, twist: 0.14, squash: 1.02, gaze: 0.94, hipRoll: 0.08, headPitch: -0.04 },
];

// 시네마틱 카메라 키프레임: 하이앵글 오프닝 → 정삼각 오빗 → 봉인 완료 펀치인 → 3인 대칭 히어로 샷
const CAM_TIMELINE = [
  { t: 0.0, pos: [0.0, 4.45, 3.6], look: [0, 0.75, 0], fov: 48, roll: 0 },
  { t: 1.0, how: 'inout', pos: [2.25, 2.35, 3.75], look: [0, 1.02, 0], fov: 45, roll: 0.02 },
  { t: 1.85, how: 'io', pos: [0.15, 1.98, 4.12], look: [0, 1.12, 0], fov: 43, roll: -0.015 },
  { t: 2.6, how: 'in', pos: [-2.05, 1.65, 3.32], look: [0, 1.15, 0], fov: 41, roll: -0.025 },
  { t: 3.85, how: 'out', pos: [0.42, 1.52, 3.02], look: [0, 1.18, 0], fov: 38.5, roll: 0.01 },
  { t: 5.5, how: 'inout', pos: [0.0, 1.82, 4.86], look: [0, 1.08, 0], fov: 44, roll: 0 },
  { t: 6.0, how: 'io', pos: [0.0, 1.86, 4.94], look: [0, 1.09, 0], fov: 44.5, roll: 0 },
];

export const triangle = {
  id: 'myth_triangle',
  name: '삼위일체 : 봉인',
  emo: '△',
  theme: 'triangle',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#14072b', '#9b4dff', '#e2c4ff'],

  playVictory(ctx) {
    // ── 1. 보라 아공간 차원 조명 ──
    const lightCfg = {
      sky: new THREE.Color('#d89eff'),
      ground: new THREE.Color('#190733'),
      hi: 1.55,
      sun: new THREE.Color('#f0d8ff'),
      si: 2.5,
      sunPos: new THREE.Vector3(-2.5, 5.5, 2.8),
      sunAt: new THREE.Vector3(0, 1.0, 0),
    };
    ctx.setLight(lightCfg);

    // ── 2. 거대 정삼각 마법진 바닥 + 상승 기하학 삼각 링 2겹 ──
    const floorMat = new THREE.MeshBasicMaterial({
      map: makeTriSealTex(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const floor = ctx.add(new THREE.Mesh(new THREE.CircleGeometry(3.9, 44), floorMat));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.015;

    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: '#c980ff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const triRing1 = ctx.add(new THREE.Mesh(new THREE.RingGeometry(2.15, 2.3, 3), ringOuterMat));
    triRing1.rotation.x = -Math.PI / 2;

    const ringInnerMat = new THREE.MeshBasicMaterial({
      color: '#efe0ff',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const triRing2 = ctx.add(new THREE.Mesh(new THREE.RingGeometry(1.45, 1.56, 3), ringInnerMat));
    triRing2.rotation.x = -Math.PI / 2;

    // ── 3. 정삼각형 3꼭짓점 빛 기둥 3개 + 수렴 보라 광선 3줄 ──
    const R = 1.92;
    const vertexAngles = [
      (5 * Math.PI) / 6, // front-left  (승자)
      Math.PI / 6,       // front-right (2v2 팀원 또는 분신0)
      (3 * Math.PI) / 2, // back-center (분신1)
    ];
    const vertices = vertexAngles.map((a) => new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R));

    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.3, 5.2, 3, 1, true);
    pillarGeo.translate(0, 2.6, 0);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: '#9b4dff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const pillars = vertices.map((vp) => {
      const m = ctx.add(new THREE.Mesh(pillarGeo, pillarMat));
      m.position.set(vp.x, 0, vp.z);
      return m;
    });

    const beamGeo = new THREE.CylinderGeometry(0.055, 0.032, 1, 6, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#e6c8ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beams = [0, 1, 2].map(() => ctx.add(new THREE.Mesh(beamGeo, beamMat)));

    const clone0 = ctx.add(makeEnergyClone(1.0));
    const clone1 = ctx.add(makeEnergyClone(1.0));
    clone0.visible = !ctx.teammate;
    clone1.visible = true;

    // ── 4. 중앙 삼위일체 봉인 프리즘 ──
    const prismRad = ctx.losers.length > 1 ? 1.12 : 0.88;
    const prismH = 2.05;
    const prismGrp = ctx.add(new THREE.Group());

    const prismGeo = new THREE.CylinderGeometry(prismRad, prismRad, prismH, 3, 1, false);
    const prismMat = new THREE.MeshPhongMaterial({
      color: '#a855ff',
      emissive: '#6d1cd8',
      emissiveIntensity: 0.85,
      shininess: 95,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const prismBody = new THREE.Mesh(prismGeo, prismMat);
    prismGrp.add(prismBody);

    const prismEdgeMat = new THREE.LineBasicMaterial({
      color: '#f2e0ff',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const prismEdges = new THREE.LineSegments(new THREE.EdgesGeometry(prismGeo), prismEdgeMat);
    prismGrp.add(prismEdges);

    const capGeo = new THREE.CircleGeometry(prismRad * 1.05, 3);
    const capMat = new THREE.MeshBasicMaterial({
      color: '#d9a4ff',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const topCap = new THREE.Mesh(capGeo, capMat);
    topCap.rotation.x = -Math.PI / 2;
    const botCap = new THREE.Mesh(capGeo, capMat);
    botCap.rotation.x = Math.PI / 2;
    prismGrp.add(topCap, botCap);

    const shockMat = new THREE.MeshBasicMaterial({
      color: '#f0d4ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const shockTri = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 3), shockMat));
    shockTri.rotation.x = -Math.PI / 2;
    shockTri.position.y = 1.05;

    const coreGlowMat = new THREE.SpriteMaterial({
      map: fxTex('glow'),
      color: '#b45cff',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const coreGlow = ctx.add(new THREE.Sprite(coreGlowMat));
    coreGlow.position.set(0, 1.1, 0);
    coreGlow.scale.setScalar(2.6);

    const runeGeo = new THREE.RingGeometry(0.11, 0.16, 3);
    const runeMat = new THREE.MeshBasicMaterial({
      color: '#e6c8ff',
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const runes = [];
    for (let i = 0; i < 9; i++) {
      const m = ctx.add(new THREE.Mesh(runeGeo, runeMat));
      runes.push({
        mesh: m,
        a: (i / 9) * Math.PI * 2,
        r: 1.35 + (i % 3) * 0.45,
        y0: 0.55 + (i % 3) * 0.72,
        spd: (i % 2 === 0 ? 1 : -1) * (0.65 + seeded(i, 5) * 0.45),
      });
    }

    const PART_N = 56;
    const partPos = new Float32Array(PART_N * 3);
    const partMeta = [];
    for (let i = 0; i < PART_N; i++) {
      partMeta.push({
        a: seeded(i, 11) * Math.PI * 2,
        r: 0.65 + seeded(i, 12) * 2.5,
        phase: seeded(i, 13),
        spd: 0.24 + seeded(i, 14) * 0.34,
      });
    }
    const partGeo = new THREE.BufferGeometry();
    partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
    const partPts = ctx.add(new THREE.Points(partGeo, new THREE.PointsMaterial({
      map: fxTex('star4'),
      color: '#e2c4ff',
      size: 0.14,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })));
    partPts.frustumCulled = false;

    // ── 5. 2D 오버레이: 날카로운 기하학 신성 삼각 HUD ──
    const scoreStr = Array.isArray(ctx.score) ? `${ctx.score[0]} - ${ctx.score[1]}` : '';
    const whoStr = ctx.is2v2 && ctx.teammateName
      ? `${escHtml(ctx.winnerName)} + ${escHtml(ctx.teammateName)}`
      : escHtml(ctx.winnerName);

    ctx.overlayEl.innerHTML = `
      <div class="tr-flash" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(240,218,255,0.88),rgba(155,77,255,0.4) 55%,rgba(20,7,43,0) 82%);opacity:0;"></div>
      <div class="tr-hud" style="position:absolute;inset:18px;opacity:0;">
        <div style="position:absolute;left:0;top:0;width:36px;height:36px;border-top:2.5px solid #e2c4ff;border-left:2.5px solid #e2c4ff;box-shadow:0 0 12px rgba(155,77,255,0.9);"></div>
        <div style="position:absolute;right:0;top:0;width:36px;height:36px;border-top:2.5px solid #e2c4ff;border-right:2.5px solid #e2c4ff;box-shadow:0 0 12px rgba(155,77,255,0.9);"></div>
        <div style="position:absolute;left:0;bottom:0;width:36px;height:36px;border-bottom:2.5px solid #9b4dff;border-left:2.5px solid #9b4dff;box-shadow:0 0 12px rgba(155,77,255,0.9);"></div>
        <div style="position:absolute;right:0;bottom:0;width:36px;height:36px;border-bottom:2.5px solid #9b4dff;border-right:2.5px solid #9b4dff;box-shadow:0 0 12px rgba(155,77,255,0.9);"></div>

        <div style="position:absolute;left:18px;top:14px;display:flex;align-items:center;gap:14px;">
          <svg class="tr-crest" width="54" height="54" viewBox="0 0 64 64" style="filter:drop-shadow(0 0 10px rgba(178,102,255,0.95));">
            <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(226,196,255,0.45)" stroke-width="1.5" stroke-dasharray="6 4" />
            <polygon points="32,7 55,47 9,47" fill="rgba(155,77,255,0.18)" stroke="#f2e0ff" stroke-width="2.4" />
            <polygon points="32,49 44,27 20,27" fill="none" stroke="#b975ff" stroke-width="1.6" />
            <circle cx="32" cy="34" r="3.2" fill="#ffffff" />
          </svg>
          <div>
            <div style="font:900 clamp(18px,2.7vw,28px)/1.12 Pretendard,sans-serif;color:#f4e6ff;text-shadow:0 0 16px rgba(155,77,255,0.95),0 2px 6px rgba(20,7,43,0.9);letter-spacing:.08em;">△ 삼위일체 : 봉인</div>
            <div class="tr-status" style="margin-top:5px;font:800 12px/1.2 'JetBrains Mono',Pretendard,monospace;color:#d6b2ff;letter-spacing:.14em;background:rgba(20,7,43,0.72);border-left:3px solid #b46aff;padding:3px 10px;display:inline-block;">SYNCING TRI-VERTEX...</div>
          </div>
        </div>

        <div style="position:absolute;right:18px;top:16px;text-align:right;font:800 12px/1.35 'JetBrains Mono',Pretendard,monospace;color:#e2c4ff;text-shadow:0 0 10px rgba(155,77,255,0.85);">
          <div style="letter-spacing:.16em;opacity:.85;">DIM-SEAL // 03</div>
          ${scoreStr ? `<div style="font-size:16px;color:#ffffff;letter-spacing:.1em;margin-top:2px;">SCORE ${scoreStr}</div>` : ''}
        </div>

        <div class="tr-seal-badge" style="position:absolute;left:50%;bottom:13%;transform:translateX(-50%) scale(0.75);padding:6px 22px;background:linear-gradient(90deg,rgba(20,7,43,0.15),rgba(98,28,185,0.82) 25%,rgba(98,28,185,0.82) 75%,rgba(20,7,43,0.15));border-top:1.5px solid #e2c4ff;border-bottom:1.5px solid #e2c4ff;font:900 15px/1.2 Pretendard,sans-serif;color:#ffffff;letter-spacing:.22em;text-shadow:0 0 12px #c880ff;opacity:0;white-space:nowrap;">△ 봉인 완료 · SEAL COMPLETE // ${whoStr}</div>
      </div>
    `;

    const flashEl = ctx.overlayEl.querySelector('.tr-flash');
    const hudEl = ctx.overlayEl.querySelector('.tr-hud');
    const crestEl = ctx.overlayEl.querySelector('.tr-crest');
    const statusEl = ctx.overlayEl.querySelector('.tr-status');
    const badgeEl = ctx.overlayEl.querySelector('.tr-seal-badge');

    const beamFrom = new THREE.Vector3();
    const beamTo = new THREE.Vector3();

    // ── 6. 프레임 업데이트 (100% t 기반 결정론적) ──
    return {
      tick(t) {
        const openK = easeOut(lin(t, 0.0, 0.85));
        const chargeK = smoothstep(lin(t, 0.75, 2.58));
        const sealed = t >= 2.6;
        const sealPop = spike(t, 2.6, 0.035, 0.45, 1);
        const sealSpring = spring(t, 2.6, 20, 6.2);
        const sealAfter = smoothstep(lin(t, 2.6, 3.6));
        const poseK = easeOut(lin(t, 3.9, 4.5));

        lightCfg.hi = 1.45 + 0.65 * sealPop;
        lightCfg.si = 2.4 + 1.15 * sealPop;

        floor.scale.setScalar(0.25 + 0.75 * easeOutBack(lin(t, 0, 0.65)));
        floor.rotation.z = t * (0.45 + 0.85 * chargeK * (1 - 0.55 * sealAfter));

        triRing1.position.y = 0.25 + 1.35 * chargeK - 0.45 * sealAfter + Math.sin(t * 2.2) * 0.06;
        triRing1.rotation.z = -t * 1.15;
        triRing1.scale.setScalar(1.0 - 0.22 * chargeK + 0.12 * sealAfter);

        triRing2.position.y = 0.18 + 0.65 * chargeK + 0.85 * sealAfter;
        triRing2.rotation.z = t * 1.65 + Math.PI;
        triRing2.scale.setScalar(1.0 - 0.18 * chargeK);

        pillarMat.opacity = (0.2 + 0.36 * openK + 0.28 * chargeK) * (1 - 0.25 * sealAfter) + 0.32 * sealPop;
        for (let i = 0; i < 3; i++) {
          const ps = 0.55 + 0.45 * openK + 0.45 * sealPop;
          pillars[i].scale.set(ps, openK, ps);
          pillars[i].rotation.y = t * 0.8 + i * 2.094;
        }

        const prismY = 1.02 + 0.32 * sealAfter + Math.sin(t * 2.2) * 0.07 * sealAfter;
        prismGrp.position.set(0, prismY, 0);
        prismGrp.rotation.y = t * (sealed ? 0.65 : 0.35 + 1.2 * chargeK);
        const prismOpenScale = sealed ? 1.0 + 0.08 * sealPop + sealSpring * 0.04 : lerp(1.38, 1.04, chargeK);
        prismGrp.scale.set(prismOpenScale, lerp(0.15, 1.0, smoothstep(lin(t, 0.35, 1.2))), prismOpenScale);
        prismMat.opacity = sealed ? 0.28 + 0.24 * sealPop : 0.08 + 0.18 * chargeK;
        prismEdgeMat.opacity = sealed ? 0.96 : 0.25 + 0.65 * chargeK;

        const capGap = sealed ? 0 : lerp(1.15, 0.18, chargeK);
        topCap.position.y = prismH * 0.5 + capGap;
        botCap.position.y = -prismH * 0.5 - capGap;
        capMat.opacity = sealed ? 0.55 + 0.35 * sealPop : 0.18 + 0.35 * chargeK;

        const shk = lin(t, 2.6, 3.55);
        shockTri.scale.setScalar(0.8 + easeOut(shk) * 4.4);
        shockTri.rotation.z = t * 1.4;
        shockMat.opacity = sealed ? (1 - shk) * 0.92 : 0;

        coreGlow.position.y = prismY;
        coreGlow.scale.setScalar(2.1 + 2.2 * sealPop + 0.4 * chargeK);
        coreGlowMat.opacity = 0.28 + 0.32 * chargeK + 0.4 * sealPop;

        for (const r of runes) {
          const ang = r.a + t * r.spd;
          const rr = r.r + (sealed ? 0.22 * sealAfter : -0.18 * chargeK);
          r.mesh.position.set(Math.cos(ang) * rr, r.y0 + Math.sin(t * 2.4 + r.a) * 0.14, Math.sin(ang) * rr);
          r.mesh.rotation.set(t * 0.9 + r.a, ang, t * 1.4);
        }

        for (let i = 0; i < PART_N; i++) {
          const pm = partMeta[i];
          const p = (pm.phase + t * pm.spd) % 1;
          const ang = pm.a + t * (sealed ? 0.7 : 1.5);
          const rad = pm.r * (1 - 0.25 * p);
          partPos[i * 3] = Math.cos(ang) * rad;
          partPos[i * 3 + 1] = 0.08 + p * 3.8;
          partPos[i * 3 + 2] = Math.sin(ang) * rad;
        }
        partGeo.attributes.position.needsUpdate = true;

        // ── 3인 정삼각형 유연 모션 (채널링 집중 → t=2.6 스프링 해방 → 기하학 대칭 스탠스) ──
        const cb = evalKeys(CASTER_BEND_KEYS, t);
        const snapFwd = cb.fwd - sealSpring * 0.15;
        const snapSq = clamp(cb.squash + sealSpring * 0.12, 0.72, 1.24);
        const tenseVib = !sealed && t > 1.2 && !ctx.reducedMotion ? Math.sin(t * 32) * 0.03 * chargeK : 0;

        const faceCenter0 = Math.atan2(-vertices[0].x, -vertices[0].z) + Math.PI;
        const faceCenter1 = Math.atan2(-vertices[1].x, -vertices[1].z) + Math.PI;
        const faceCenter2 = Math.atan2(-vertices[2].x, -vertices[2].z) + Math.PI;

        const wRotY = lerp(faceCenter0, Math.PI + 0.18, poseK);
        const mRotY = lerp(faceCenter1, Math.PI - 0.18, poseK);

        const chArm = [-1.15 * chargeK, 0, -0.15];
        const winArm = [-1.28, 0.18, -0.42];
        const curArm = [
          lerp(chArm[0], winArm[0], poseK),
          lerp(chArm[1], winArm[1], poseK),
          lerp(chArm[2], winArm[2], poseK),
        ];

        ctx.poseChar(ctx.winner, {
          visible: true,
          pos: [vertices[0].x, Math.sin(t * 2.2) * 0.03 * sealAfter, vertices[0].z],
          rotY: wRotY,
          bodyPos: [0, 0, 0],
          bodyRot: [0, 0, 0],
          hipRoll: cb.hipRoll,
          bend: {
            fwd: snapFwd,
            side: cb.side + tenseVib,
            twist: cb.twist,
            squash: snapSq,
            gaze: cb.gaze,
          },
          headRot: [cb.headPitch, -0.06 * poseK, -cb.hipRoll * 0.5],
          armRot: curArm,
          leftHand: [-0.28, lerp(0.86, 0.72, poseK), lerp(0.28, 0.12, poseK)],
          hidePaddle: true,
        });

        if (ctx.teammate) {
          // 2v2: 실제 팀원이 꼭짓점 1에서 좌우 대칭(mirror twist/side/hipRoll)으로 동기화!
          clone0.visible = false;
          const mateIn = easeOut(lin(t, 0.0, 0.55));
          ctx.poseChar(ctx.teammate, {
            visible: true,
            pos: [
              lerp(vertices[1].x * 1.25, vertices[1].x, mateIn),
              Math.sin(t * 2.2 + 0.6) * 0.03 * sealAfter,
              lerp(vertices[1].z * 1.25, vertices[1].z, mateIn),
            ],
            rotY: mRotY,
            bodyPos: [0, 0, 0],
            bodyRot: [0, 0, 0],
            hipRoll: -cb.hipRoll,
            bend: {
              fwd: snapFwd,
              side: -cb.side - tenseVib,
              twist: -cb.twist,
              squash: snapSq,
              gaze: cb.gaze,
            },
            headRot: [cb.headPitch, 0.06 * poseK, cb.hipRoll * 0.5],
            armRot: curArm,
            leftHand: [-0.28, lerp(0.86, 0.72, poseK), lerp(0.28, 0.12, poseK)],
            hidePaddle: true,
          });
        } else {
          clone0.visible = true;
          clone0.position.set(vertices[1].x, Math.sin(t * 2.4 + 1) * 0.04, vertices[1].z);
          clone0.rotation.y = mRotY;
          clone0.userData.body.rotation.x = -snapFwd * 0.42;
          clone0.userData.body.scale.set(1 / Math.sqrt(snapSq), snapSq, 1 / Math.sqrt(snapSq));
          clone0.userData.armR.rotation.x = lerp(0.35 * chargeK, 0.85, poseK);
          clone0.userData.armL.rotation.x = lerp(0.35 * chargeK, 0.25, poseK);
          clone0.userData.aura.rotation.z = t * 2.2;
          clone0.userData.halo.rotation.z = -t * 1.8;
        }

        // 꼭짓점 2(뒤중앙): 보라 에너지 분신 1도 동일 타이밍으로 유연 틸트/스냅!
        clone1.visible = true;
        clone1.position.set(vertices[2].x, Math.sin(t * 2.4 + 2) * 0.04, vertices[2].z);
        clone1.rotation.y = faceCenter2;
        clone1.userData.body.rotation.x = -snapFwd * 0.42;
        clone1.userData.body.scale.set(1 / Math.sqrt(snapSq), snapSq, 1 / Math.sqrt(snapSq));
        clone1.userData.armR.rotation.x = lerp(0.35 * chargeK, 0.9, poseK);
        clone1.userData.armL.rotation.x = lerp(0.35 * chargeK, 0.9, poseK);
        clone1.userData.aura.rotation.z = -t * 2.2;
        clone1.userData.halo.rotation.z = t * 1.8;

        // 3갈래 보라 에너지 광선
        const beamEnv = smoothstep(lin(t, 0.65, 1.05)) * (1 - smoothstep(lin(t, 2.62, 2.9)));
        beamMat.opacity = beamEnv * (0.72 + 0.22 * Math.sin(t * 26));
        beamTo.set(0, prismY, 0);
        for (let i = 0; i < 3; i++) {
          if (beamEnv > 0.01) {
            beamFrom.set(vertices[i].x, 0.98, vertices[i].z);
            placeBeam(beams[i], beamFrom, beamTo, 0.75 + 0.55 * chargeK);
          } else {
            beams[i].visible = false;
          }
        }

        // ── 패자 유연 모션 (ALL ctx.losers): 프리즘 안에서 무중력 다축 허우적거림! ──
        ctx.losers.forEach((loser, i) => {
          const liftK = smoothstep(lin(t, 0.85, 2.55));
          const floatBase = lerp(0.0, 0.72, liftK) + 0.28 * sealAfter;
          const bob = liftK * Math.sin(t * 2.7 + i * 2.1) * 0.13;

          const orbitA = t * 0.75 + i * Math.PI;
          const offR = ctx.losers.length > 1 ? 0.36 : 0;
          const lx = Math.cos(orbitA) * offR;
          const lz = Math.sin(orbitA) * offR;

          const flailSpd = ctx.reducedMotion ? 3.2 : 11.5;
          const flailAmp = liftK * (ctx.reducedMotion ? 0.32 : 1.0);
          const writheK = liftK * (ctx.reducedMotion ? 0.35 : 1.0);

          const spinY = Math.PI + (liftK > 0.05 ? Math.sin(t * 1.6 + i) * 0.85 + t * 0.55 * sealAfter : Math.sin(t * 4.5 + i) * 0.45);
          const lookAround = (1 - liftK) * Math.sin(t * 5.2 + i * 2) * 0.55;

          ctx.poseChar(loser, {
            visible: true,
            pos: [lx, floatBase + bob, lz],
            rotY: spinY,
            bodyPos: [0, 0, 0],
            bodyRot: [
              Math.cos(t * 1.9 + i * 1.3) * 0.24 * writheK,
              0,
              Math.sin(t * 2.3 + i * 1.7) * 0.32 * writheK,
            ],
            bend: {
              fwd: lerp(0.22, Math.sin(t * 4.1 + i * 1.7) * 0.44 * writheK, liftK),
              side: Math.cos(t * 3.3 + i * 2.1) * 0.4 * writheK,
              twist: Math.sin(t * 2.9 + i * 1.4) * 0.54 * writheK,
              squash: clamp(0.94 + Math.sin(t * 5.2 + i) * 0.1 * writheK - sealPop * 0.12, 0.78, 1.15),
              gaze: 0.15,
            },
            headRot: [
              Math.cos(t * 4.6 + i) * 0.34 * writheK,
              lookAround + Math.sin(t * 3.8 + i) * 0.46 * writheK,
              Math.sin(t * 5.1 + i) * 0.3 * writheK,
            ],
            armRot: [
              -1.15 + Math.sin(t * flailSpd + i) * 0.85 * flailAmp,
              Math.cos(t * flailSpd * 0.7) * 0.35 * flailAmp,
              0.45 + Math.sin(t * flailSpd * 1.2 + 1) * 0.55 * flailAmp,
            ],
            leftHand: [
              -0.34 + Math.cos(t * flailSpd + i) * 0.14 * flailAmp,
              0.88 + Math.sin(t * flailSpd * 1.15 + 2) * 0.22 * flailAmp,
              0.18 + Math.sin(t * flailSpd * 0.8) * 0.12 * flailAmp,
            ],
            scale: 0.94,
            hidePaddle: true,
          });
        });

        // ── 시네마틱 카메라: ctx.camKeys + 봉인 잠금 fovKick + 신성기하학 camDrift ──
        const fovOff = fovKick(t, 2.6, -8.5, 0.36, ctx.reducedMotion);
        ctx.camKeys(CAM_TIMELINE, t, { drift: 0.036, fovOffset: fovOff });
        if (sealPop > 0.01) ctx.shake(0.2 * sealPop, t);

        // ── 2D 오버레이 업데이트 ──
        if (flashEl) {
          flashEl.style.opacity = ctx.reducedMotion ? '0' : String((sealPop * 0.62).toFixed(3));
        }
        if (hudEl) {
          hudEl.style.opacity = String(smoothstep(lin(t, 0.12, 0.7)).toFixed(3));
        }
        if (crestEl) {
          crestEl.style.transform = `rotate(${(t * 28).toFixed(1)}deg)`;
        }
        if (statusEl) {
          statusEl.textContent = sealed
            ? `SEAL COMPLETE // ${ctx.winnerName}`
            : t >= 0.8
              ? 'CHANNELING TRI-SEAL...'
              : 'SYNCING TRI-VERTEX...';
          statusEl.style.color = sealed ? '#ffffff' : '#d6b2ff';
          statusEl.style.borderLeftColor = sealed ? '#f5d8ff' : '#b46aff';
        }
        if (badgeEl) {
          const bk = easeOutBack(lin(t, 2.6, 3.05));
          badgeEl.style.opacity = sealed ? String(clamp(bk).toFixed(3)) : '0';
          badgeEl.style.transform = `translateX(-50%) scale(${(0.72 + 0.28 * bk).toFixed(3)})`;
        }

        // ── 스튜디오급 Web Audio (3꼭짓점 스테레오 3옥타브 빌드 → 크리스탈 봉인 스냅 → 차원 팡파르) ──
        if (t >= 0.04) {
          ctx.audio.once('tri_open', () => {
            ctx.audio.fm({ carrier: 293.66, modRatio: 1.5, modIndex: 1.4, dur: 1.05, gain: 0.13, attack: 0.08, wet: 0.7 });
            ctx.audio.burst({ f0: 360, f1: 1400, q: 1.4, dur: 0.75, gain: 0.12, wet: 0.55 });
          });
        }
        if (t >= 0.82) {
          ctx.audio.once('tri_charge_octaves', () => {
            // 3꼭짓점 스테레오 패닝(좌/우/중앙) 3옥타브 누적 신스 빌드 + 상승 필터 스윕
            ctx.audio.synth({
              start: 0.0,
              freq: 220,
              freqEnd: 293.66,
              type: 'triangle',
              detuneCents: 8,
              filterStart: 420,
              filterEnd: 3200,
              q: 2.2,
              dur: 1.72,
              gain: 0.13,
              attack: 0.2,
              pan: -0.65,
              wet: 0.65,
            });
            ctx.audio.synth({
              start: 0.34,
              freq: 440,
              freqEnd: 587.33,
              type: 'triangle',
              detuneCents: 9,
              filterStart: 620,
              filterEnd: 4200,
              q: 2.2,
              dur: 1.4,
              gain: 0.11,
              attack: 0.16,
              pan: 0.65,
              wet: 0.68,
            });
            ctx.audio.synth({
              start: 0.68,
              freq: 880,
              freqEnd: 1174.66,
              type: 'triangle',
              detuneCents: 10,
              filterStart: 900,
              filterEnd: 5800,
              q: 2.0,
              dur: 1.06,
              gain: 0.09,
              attack: 0.12,
              pan: 0.0,
              wet: 0.72,
            });
            // 반짝이는 기하학 룬 FM 펄스 3연타
            ctx.audio.fm({ start: 0.15, carrier: 1174.66, modRatio: 2.5, modIndex: 1.6, dur: 0.45, gain: 0.08, pan: -0.5, wet: 0.7 });
            ctx.audio.fm({ start: 0.65, carrier: 1479.98, modRatio: 2.5, modIndex: 1.6, dur: 0.45, gain: 0.08, pan: 0.5, wet: 0.7 });
            ctx.audio.fm({ start: 1.15, carrier: 1760.0, modRatio: 2.5, modIndex: 1.8, dur: 0.5, gain: 0.09, pan: 0.0, wet: 0.75 });
          });
        }
        if (t >= 2.58) {
          ctx.audio.once('tri_seal_snap', () => {
            // 날카로운 크리스탈 프리즘 잠금 스냅! (tick + impact + crackle + FM 차임)
            ctx.audio.tick({ freq: 4400, q: 5.5, dur: 0.014, gain: 0.44, wet: 0.45 });
            ctx.audio.impact({ subFreq: 58, punch: 0.66, crackleCount: 14, filterFreq: 2600, wet: 0.55 });
            ctx.audio.crackle({ count: 16, span: 0.26, fMin: 3200, fMax: 9500, gain: 0.24, type: 'highpass', start: 0.02, wet: 0.65 });
            ctx.audio.fm({ carrier: 1760, modRatio: 2.756, modIndex: 2.4, dur: 0.78, gain: 0.17, attack: 0.003, wet: 0.78 });
          });
        }
        if (t >= 3.92) {
          ctx.audio.once('tri_fanfare', () => {
            // 영롱한 차원 3화음 멜로디 + 풍성한 신스 패드
            ctx.audio.melody(
              [
                [0.0, 587.33, 0.42, 0.12],
                [0.14, 739.99, 0.42, 0.12],
                [0.28, 880.0, 0.48, 0.13],
                [0.44, 1174.66, 0.95, 0.15],
                [0.62, 1479.98, 0.85, 0.11],
              ],
              { voice: 'fm', modRatio: 2.0, modIndex: 1.5, wet: 0.75 },
            );
            const chordNotes = [
              [293.66, -0.5],
              [440.0, 0.0],
              [587.33, 0.5],
            ];
            for (const [f, pan] of chordNotes) {
              ctx.audio.synth({
                freq: f,
                type: 'triangle',
                detuneCents: 11,
                filterStart: 2200,
                filterEnd: 1100,
                attack: 0.18,
                dur: 1.85,
                gain: 0.1,
                pan,
                wet: 0.78,
              });
            }
          });
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 ONLY (카메라·배경·2D 오버레이 점유 없음)
    const seal = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(1.15, 36),
      new THREE.MeshBasicMaterial({
        map: makeTriSealTex(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ));
    seal.rotation.x = -Math.PI / 2;
    seal.position.y = 0.03;

    const echoL = ctx.add(makeEnergyClone(0.58));
    const echoR = ctx.add(makeEnergyClone(0.58));
    echoL.position.set(-0.78, 0, -0.35);
    echoR.position.set(0.78, 0, -0.35);

    const pGeo = new THREE.CylinderGeometry(0.08, 0.14, 1.85, 3, 1, true);
    pGeo.translate(0, 0.925, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: '#9b4dff',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const pillarL = ctx.add(new THREE.Mesh(pGeo, pMat));
    pillarL.position.set(-0.78, 0, -0.35);
    const pillarR = ctx.add(new THREE.Mesh(pGeo, pMat));
    pillarR.position.set(0.78, 0, -0.35);

    const miniPrismGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.44, 3);
    const miniPrism = ctx.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(miniPrismGeo),
      new THREE.LineBasicMaterial({
        color: '#f0dcff',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ));
    miniPrismGeo.dispose();

    const N = 20;
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = ctx.add(new THREE.Points(geo, new THREE.PointsMaterial({
      map: fxTex('star4'),
      color: '#e2c4ff',
      size: 0.11,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })));
    pts.frustumCulled = false;

    return {
      tick(t) {
        const len = ctx.len || 4.0;
        const env = Math.sin(clamp(t / len) * Math.PI);
        const hold = easeOut(lin(t, 0.15, 0.85)) * (1 - easeIn(lin(t, len - 0.75, len)));
        const charge = bump(t, 0.2, 1.05);
        const snapSpr = spring(t, 1.2, 20, 6.5);
        const poised = smoothstep(lin(t, 1.2, 1.65)) * (1 - easeIn(lin(t, len - 0.75, len)));

        seal.rotation.z = t * 1.45;
        seal.scale.setScalar(0.45 + 0.65 * env);

        const eSc = 0.58 * Math.max(0.01, hold);
        echoL.scale.setScalar(eSc);
        echoR.scale.setScalar(eSc);
        echoL.position.y = Math.sin(t * 2.8) * 0.05;
        echoR.position.y = Math.sin(t * 2.8 + 1.2) * 0.05;
        echoL.userData.armR.rotation.x = 0.85 * hold;
        echoR.userData.armR.rotation.x = 0.85 * hold;
        pillarL.scale.set(1, Math.max(0.01, hold), 1);
        pillarR.scale.set(1, Math.max(0.01, hold), 1);

        miniPrism.position.set(0, 1.72 + Math.sin(t * 3.0) * 0.08, 0);
        miniPrism.rotation.set(0.25, t * 2.4, 0);
        miniPrism.scale.setScalar(Math.max(0.01, hold) * (1 + snapSpr * 0.15));

        // 유연한 기 모으기 → t=1.2 스프링 봉인 스냅 포즈
        ctx.poseChar(ctx.char, {
          bodyPos: [0, poised * 0.12 + Math.sin(t * 2.6) * 0.025 * poised, 0],
          bodyRot: [0, 0, 0],
          hipRoll: 0.08 * poised,
          bend: {
            fwd: 0.34 * charge - 0.2 * poised - snapSpr * 0.14,
            side: -0.11 * poised,
            twist: 0.34 * charge - 0.15 * poised,
            squash: clamp(1 - 0.14 * charge + 0.08 * poised + snapSpr * 0.12, 0.78, 1.22),
            gaze: 0.9,
          },
          headRot: [0.1 * charge - 0.06 * poised, 0, -0.05 * poised],
          armRot: [-1.25 * hold, 0.15 * hold, -0.35 * hold],
          leftHand: [-0.32, 0.78 + hold * 0.18, 0.18],
          hidePaddle: true,
        });

        for (let i = 0; i < N; i++) {
          const p = (seeded(i, 51) + t * 0.52) % 1;
          const a = seeded(i, 52) * Math.PI * 2 + t * 1.9;
          pos[i * 3] = Math.cos(a) * (0.42 + (1 - p) * 0.45);
          pos[i * 3 + 1] = 0.08 + p * 1.85;
          pos[i * 3 + 2] = Math.sin(a) * (0.42 + (1 - p) * 0.45);
        }
        geo.attributes.position.needsUpdate = true;

        if (t >= 0.05) {
          ctx.audio.once('plaza_tri_chord', () => {
            ctx.audio.synth({ freq: 293.66, freqEnd: 440, type: 'triangle', filterStart: 600, filterEnd: 2600, dur: 0.95, gain: 0.12, pan: -0.4, wet: 0.6 });
            ctx.audio.synth({ freq: 587.33, freqEnd: 880, type: 'triangle', filterStart: 800, filterEnd: 3400, dur: 0.95, gain: 0.1, pan: 0.4, wet: 0.65 });
          });
        }
        if (t >= 1.2) {
          ctx.audio.once('plaza_tri_snap', () => {
            ctx.audio.tick({ freq: 4200, q: 5.0, dur: 0.012, gain: 0.34, wet: 0.4 });
            ctx.audio.fm({ carrier: 1174.66, modRatio: 2.5, modIndex: 1.8, dur: 0.65, gain: 0.13, wet: 0.72 });
          });
        }
      },
      clear() {},
    };
  },
};

export default triangle;
