// ❄️ 신화 감정표현 1: 빙결의 왕좌 (myth_winter)
// - 이터널 블리자드 승리 에필로그: 6각 얼음 마법진 · 수정 빙결 왕좌 융기 · 패자 빙결(부들부들 + 입김) · 여왕/군주 대관식
import * as THREE from 'three';
import {
  clamp, lerp, lin, ease, easeOut, easeInOut, easeOutBack, spike,
} from './stage.js';
import { canvasTex } from '../util.js';

const SNOW_COUNT = 64;
const PLAZA_SNOW = 28;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// 결정적 의사난수 (스크럽/리플레이 시 100% 동일)
const hash = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ───────────── 절차적 텍스처 ───────────── */
function makeIceRuneTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 0, m, m, m);
    bg.addColorStop(0, 'rgba(215,250,255,0.44)');
    bg.addColorStop(0.42, 'rgba(72,200,255,0.26)');
    bg.addColorStop(0.82, 'rgba(28,132,224,0.12)');
    bg.addColorStop(1, 'rgba(12,60,150,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, w);

    g.lineCap = 'round';
    g.strokeStyle = 'rgba(224,252,255,0.92)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, m * 0.89, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(130,232,255,0.78)';
    g.lineWidth = 2.2;
    g.beginPath(); g.arc(m, m, m * 0.81, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(m, m, m * 0.45, 0, Math.PI * 2); g.stroke();

    // 6망성
    g.strokeStyle = 'rgba(235,252,255,0.94)';
    g.lineWidth = 3.2;
    for (const off of [0, Math.PI / 3]) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = off + (i / 3) * Math.PI * 2 - Math.PI / 2;
        const x = m + Math.cos(a) * m * 0.78;
        const y = m + Math.sin(a) * m * 0.78;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }

    // 6갈래 눈결정 가지 + 룬 점
    g.lineWidth = 2.8;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.beginPath(); g.moveTo(m, m); g.lineTo(m + dx * m * 0.86, m + dy * m * 0.86); g.stroke();
      for (const r of [0.36, 0.59]) {
        const bx = m + dx * m * r, by = m + dy * m * r;
        for (const s of [-1, 1]) {
          const ba = a + s * 0.62;
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx + Math.cos(ba) * 32, by + Math.sin(ba) * 32);
          g.stroke();
        }
      }
      const rx = m + Math.cos(a + Math.PI / 6) * m * 0.85;
      const ry = m + Math.sin(a + Math.PI / 6) * m * 0.85;
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(rx, ry, 4.8, 0, Math.PI * 2); g.fill();
    }
  });
}

function makeSnowflakeTex() {
  return canvasTex(64, 64, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 2, m, m, m * 0.9);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(205,245,255,0.85)');
    gr.addColorStop(1, 'rgba(130,220,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);

    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath();
      g.moveTo(m, m);
      g.lineTo(m + Math.cos(a) * 22, m + Math.sin(a) * 22);
      g.stroke();
    }
  });
}

function makeAuroraTex() {
  return canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, 'rgba(85,220,255,0)');
    gr.addColorStop(0.2, 'rgba(110,235,255,0.52)');
    gr.addColorStop(0.55, 'rgba(135,255,220,0.34)');
    gr.addColorStop(1, 'rgba(165,190,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    // 세로 빛줄기
    const hor = g.createLinearGradient(0, 0, w, 0);
    hor.addColorStop(0, 'rgba(0,0,0,1)');
    hor.addColorStop(0.3, 'rgba(0,0,0,0)');
    hor.addColorStop(0.7, 'rgba(0,0,0,0)');
    hor.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = hor;
    g.fillRect(0, 0, w, h);
  });
}

/* ───────────── 공용 3D 빌더 ───────────── */
function buildIceMaterials() {
  const iceMain = new THREE.MeshStandardMaterial({
    color: '#d4f5ff',
    emissive: '#1e88d6',
    emissiveIntensity: 0.42,
    roughness: 0.1,
    metalness: 0.25,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
  });
  const iceBright = new THREE.MeshStandardMaterial({
    color: '#eefcff',
    emissive: '#58dcff',
    emissiveIntensity: 0.62,
    roughness: 0.06,
    metalness: 0.3,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
  });
  const iceBlock = new THREE.MeshStandardMaterial({
    color: '#a8ebff',
    emissive: '#2296e0',
    emissiveIntensity: 0.38,
    roughness: 0.08,
    metalness: 0.18,
    flatShading: true,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  return { iceMain, iceBright, iceBlock };
}

function buildCrown(iceBright) {
  const grp = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 6, 6), iceBright);
  band.rotation.x = Math.PI / 2;
  grp.add(band);

  const spikeGeo = new THREE.ConeGeometry(0.028, 0.11, 4);
  spikeGeo.translate(0, 0.055, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sp = new THREE.Mesh(spikeGeo, iceBright);
    sp.position.set(Math.cos(a) * 0.155, 0.01, Math.sin(a) * 0.155);
    sp.scale.y = i % 2 === 0 ? 1.35 : 0.85;
    sp.rotation.z = -Math.cos(a) * 0.18;
    sp.rotation.x = Math.sin(a) * 0.18;
    grp.add(sp);
  }
  return grp;
}

/* ───────────── 모듈 정의 ───────────── */
export const winter = {
  id: 'myth_winter',
  name: '빙결의 왕좌',
  emo: '❄️',
  theme: 'winter',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#071b33', '#1c6ea4', '#bceeff'],

  playVictory(ctx) {
    // 1) 차가운 오로라·빙하 조명
    ctx.setLight({
      sky: new THREE.Color('#9be8ff'),
      ground: new THREE.Color('#0f2d52'),
      hi: 1.55,
      sun: new THREE.Color('#e6f9ff'),
      si: 1.75,
      sunPos: new THREE.Vector3(-2.6, 7.2, 4.4),
      sunAt: new THREE.Vector3(0, 0.9, -0.3),
    });

    const { iceMain, iceBright, iceBlock } = buildIceMaterials();
    const runeTex = makeIceRuneTex();
    const flakeTex = makeSnowflakeTex();
    const auroraTex = makeAuroraTex();

    // 2) 바닥: 짙은 빙하 반사판 + 6각 얼음 마법진
    const darkBase = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(5.2, 36),
      new THREE.MeshStandardMaterial({
        color: '#091f3a',
        emissive: '#0c3562',
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.35,
      }),
    ));
    darkBase.rotation.x = -Math.PI / 2;
    darkBase.position.y = -0.01;

    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.95,
    });
    const runeFloor = ctx.add(new THREE.Mesh(new THREE.CircleGeometry(3.35, 40), runeMat));
    runeFloor.rotation.x = -Math.PI / 2;
    runeFloor.position.y = 0.015;

    // 3) 빙결의 왕좌 (중앙 z = -0.25)
    const throne = ctx.add(new THREE.Group());
    throne.position.set(0, 0, -0.25);

    // 6각 계단 받침
    const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 0.16, 6), iceMain);
    dais1.position.y = 0.08;
    const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 0.16, 6), iceBright);
    dais2.position.y = 0.22;
    throne.add(dais1, dais2);

    // 좌석 & 팔걸이
    const seatGroup = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.22, 6), iceMain);
    seat.position.set(0, 0.39, 0.05);
    const armGeo = new THREE.BoxGeometry(0.14, 0.34, 0.54);
    const armL = new THREE.Mesh(armGeo, iceBright);
    armL.position.set(-0.46, 0.56, 0.04);
    armL.rotation.z = 0.14;
    const armR = new THREE.Mesh(armGeo, iceBright);
    armR.position.set(0.46, 0.56, 0.04);
    armR.rotation.z = -0.14;
    seatGroup.add(seat, armL, armR);
    throne.add(seatGroup);

    // 등받이 거대 크리스탈 첨탑 9개 (부채꼴 왕관 형태)
    const shardGeo = new THREE.ConeGeometry(0.18, 1.0, 6);
    shardGeo.translate(0, 0.5, 0);
    const subShardGeo = new THREE.ConeGeometry(0.11, 0.72, 5);
    subShardGeo.translate(0, 0.36, 0);

    const spireSpecs = [
      { x: 0, z: -0.34, h: 2.45, rz: 0, rx: -0.12, delay: 0.0, mat: iceBright },
      { x: -0.26, z: -0.30, h: 2.08, rz: 0.16, rx: -0.10, delay: 0.07, mat: iceMain },
      { x: 0.26, z: -0.30, h: 2.08, rz: -0.16, rx: -0.10, delay: 0.07, mat: iceMain },
      { x: -0.52, z: -0.22, h: 1.72, rz: 0.32, rx: -0.06, delay: 0.14, mat: iceBright },
      { x: 0.52, z: -0.22, h: 1.72, rz: -0.32, rx: -0.06, delay: 0.14, mat: iceBright },
      { x: -0.78, z: -0.10, h: 1.32, rz: 0.48, rx: 0.0, delay: 0.21, mat: iceMain },
      { x: 0.78, z: -0.10, h: 1.32, rz: -0.48, rx: 0.0, delay: 0.21, mat: iceMain },
      { x: -0.38, z: -0.42, h: 1.55, rz: 0.08, rx: -0.22, delay: 0.12, mat: iceMain },
      { x: 0.38, z: -0.42, h: 1.55, rz: -0.08, rx: -0.22, delay: 0.12, mat: iceMain },
    ];
    const spires = spireSpecs.map((s) => {
      const m = new THREE.Mesh(shardGeo, s.mat);
      m.position.set(s.x, 0.2, s.z);
      m.rotation.set(s.rx, s.x * 0.4, s.rz);
      throne.add(m);
      return { mesh: m, ...s };
    });

    // 양옆 보조 빙산 군집 4개
    const sideClusters = [
      { x: -2.05, z: -0.8, h: 1.15, rz: 0.25, delay: 0.18 },
      { x: 2.05, z: -0.8, h: 1.15, rz: -0.25, delay: 0.18 },
      { x: -1.65, z: 0.7, h: 0.78, rz: 0.32, delay: 0.26 },
      { x: 1.65, z: 0.7, h: 0.78, rz: -0.32, delay: 0.26 },
    ].map((c) => {
      const g = new THREE.Group();
      const a = new THREE.Mesh(shardGeo, iceMain);
      const b = new THREE.Mesh(subShardGeo, iceBright);
      b.position.set(0.14, 0, 0.08);
      b.rotation.set(0.12, 0.4, -0.34);
      g.add(a, b);
      g.position.set(c.x, 0, c.z);
      g.rotation.z = c.rz;
      ctx.add(g);
      return { grp: g, ...c };
    });

    // 4) 왕좌 뒤 회전 이중 후광 고리 & 오로라 기둥
    const haloMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      color: '#a8f2ff',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0,
    });
    const halo1 = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.35), haloMat));
    halo1.position.set(0, 1.48, -0.78);
    const halo2 = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65), haloMat));
    halo2.position.set(0, 1.48, -0.75);

    const auroraMat = new THREE.MeshBasicMaterial({
      map: auroraTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.45,
    });
    const auroras = [-2.4, -0.9, 1.1, 2.5].map((ax, i) => {
      const m = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.4), auroraMat));
      m.position.set(ax, 2.1, -3.2 - (i % 2) * 0.6);
      m.rotation.y = (i - 1.5) * 0.14;
      return m;
    });

    // 5) 승자 머리 위 서리 왕관
    const crown = ctx.add(buildCrown(iceBright));
    crown.visible = false;

    // 6) 패자 빙결 블록 + 입김(breath puffs) — 모든 ctx.losers 지원 (1명 또는 2명)
    const blockBodyGeo = new THREE.CylinderGeometry(0.46, 0.56, 1.52, 6);
    blockBodyGeo.translate(0, 0.76, 0);
    const blockCapGeo = new THREE.ConeGeometry(0.46, 0.34, 6);
    blockCapGeo.translate(0, 1.69, 0);
    const puffGeo = new THREE.SphereGeometry(0.055, 8, 6);
    const puffMat = new THREE.MeshBasicMaterial({
      color: '#e8fbff',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    const loserSlots = ctx.losers.map((char, i) => {
      const sx = ctx.losers.length > 1 ? (i === 0 ? -1.55 : 1.55) : 1.45;
      const sz = -1.52;
      const block = ctx.add(new THREE.Group());
      block.position.set(sx, 0, sz);

      const shell = new THREE.Mesh(blockBodyGeo, iceBlock);
      const cap = new THREE.Mesh(blockCapGeo, iceBlock);
      const rim = new THREE.Mesh(subShardGeo, iceBright);
      rim.position.set(0.32, 0, 0.18);
      rim.rotation.set(0.15, 0.4, -0.35);
      rim.scale.setScalar(0.75);
      const rim2 = new THREE.Mesh(subShardGeo, iceMain);
      rim2.position.set(-0.3, 0, 0.22);
      rim2.rotation.set(0.1, -0.5, 0.38);
      rim2.scale.setScalar(0.62);
      block.add(shell, cap, rim, rim2);

      // 입김 2개 (주기적으로 뿜어져 나옴)
      const puffs = [0, 1].map(() => {
        const p = ctx.add(new THREE.Mesh(puffGeo, puffMat.clone()));
        p.visible = false;
        return p;
      });

      return { char, sx, sz, block, puffs };
    });

    // 7) 눈보라 파티클 (단일 Points 드로우콜, 결정적 좌표)
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      map: flakeTex,
      color: '#eefbff',
      size: 0.085,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9,
    });
    const snowPts = ctx.add(new THREE.Points(snowGeo, snowMat));
    snowPts.frustumCulled = false;

    const snowSeeds = Array.from({ length: SNOW_COUNT }, (_, i) => ({
      a0: hash(i * 3 + 1) * Math.PI * 2,
      r: 0.55 + hash(i * 3 + 2) * 3.1,
      y0: hash(i * 3 + 3) * 3.4,
      vy: 0.32 + hash(i * 5 + 1) * 0.48,
      w: (hash(i * 5 + 2) > 0.5 ? 1 : -1) * (0.45 + hash(i * 5 + 3) * 0.7),
    }));

    // 8) 2D 오버레이: 서리 유리 비네팅 + 크리스탈 엠블럼 '氷' + 왕실 배너
    const [s0, s1] = ctx.score || [5, 3];
    ctx.overlayEl.innerHTML = `
      <div class="mw-vignette" style="
        position:absolute;inset:0;pointer-events:none;
        box-shadow:inset 0 0 90px rgba(130,228,255,0.42), inset 0 0 28px rgba(225,250,255,0.34);
        border:2px solid rgba(190,242,255,0.22);
        transition:none;opacity:0;
      "></div>
      <div class="mw-flash" style="
        position:absolute;inset:0;pointer-events:none;
        background:radial-gradient(circle at 50% 42%, rgba(235,253,255,0.92), rgba(95,212,255,0.42) 55%, rgba(10,40,80,0) 85%);
        opacity:0;
      "></div>
      <div class="mw-banner" style="
        position:absolute;left:50%;top:7.5%;transform:translate(-50%,-12px);
        display:flex;align-items:center;gap:14px;padding:10px 22px 10px 14px;
        background:linear-gradient(135deg, rgba(6,24,48,0.78), rgba(18,68,118,0.68));
        border:1px solid rgba(185,240,255,0.52);
        border-radius:14px;
        box-shadow:0 8px 32px rgba(4,22,48,0.55), inset 0 1px 0 rgba(255,255,255,0.35);
        backdrop-filter:blur(6px);
        color:#eefbff;opacity:0;
      ">
        <div style="
          width:44px;height:44px;display:flex;align-items:center;justify-content:center;
          transform:rotate(45deg);border-radius:7px;
          background:linear-gradient(135deg, #c8f6ff, #3ab4f2);
          box-shadow:0 0 18px rgba(110,228,255,0.75);
          flex-shrink:0;margin:4px;
        ">
          <span style="transform:rotate(-45deg);font:900 22px/1 Georgia,'Times New Roman',serif;color:#062344;">氷</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:2px;">
          <div style="font:700 11px/1.1 Pretendard,sans-serif;letter-spacing:.22em;color:#8ee8ff;text-transform:uppercase;">MYTHIC EPILOGUE · ETERNAL BLIZZARD</div>
          <div style="font:900 24px/1.15 Georgia,'Noto Serif KR',serif;letter-spacing:.08em;text-shadow:0 0 14px rgba(120,230,255,0.8);">빙결의 왕좌</div>
          <div style="display:flex;align-items:center;gap:8px;font:700 13px/1.2 Pretendard,sans-serif;color:#d6f5ff;">
            <span>${esc(ctx.winnerName)}</span>
            <span style="padding:2px 8px;border-radius:999px;background:rgba(130,230,255,0.22);border:1px solid rgba(185,245,255,0.45);font-variant-numeric:tabular-nums;">${esc(s0)} : ${esc(s1)}</span>
          </div>
        </div>
      </div>
    `;
    const vigEl = ctx.overlayEl.querySelector('.mw-vignette');
    const flashEl = ctx.overlayEl.querySelector('.mw-flash');
    const bannerEl = ctx.overlayEl.querySelector('.mw-banner');

    return {
      tick(t) {
        const rm = ctx.reducedMotion;

        // ── 사운드 큐 (once 기반 스크럽 안전) ──
        if (t >= 0.04) {
          ctx.audio.once('w_open', () => {
            ctx.audio.noise({ dur: 1.2, gain: 0.11, filterFreq: 1600, filterType: 'bandpass', q: 1.8, attack: 0.18 });
            ctx.audio.chord([1046.5, 1318.5, 1568.0, 2093.0], { type: 'sine', dur: 0.75, gain: 0.12, stagger: 0.07 });
          });
        }
        if (t >= 0.92) {
          ctx.audio.once('w_freeze', () => {
            // 패자 빙결 '쨍!' 유리 얼음 균열음
            ctx.audio.noise({ dur: 0.18, gain: 0.16, filterFreq: 3800, filterType: 'highpass', q: 2.2, attack: 0.004 });
            ctx.audio.tone({ freq: 2480, freqEnd: 1120, type: 'triangle', dur: 0.24, gain: 0.14, attack: 0.004 });
            ctx.audio.tone({ freq: 1860, freqEnd: 880, type: 'sine', start: 0.04, dur: 0.28, gain: 0.11 });
          });
        }
        if (t >= 1.42) {
          ctx.audio.once('w_throne', () => {
            // 왕좌 크리스탈 융기
            ctx.audio.tone({ freq: 110, freqEnd: 58, type: 'sine', dur: 0.65, gain: 0.18, attack: 0.03 });
            ctx.audio.chord([587.33, 880, 1174.66, 1760], { type: 'triangle', dur: 0.9, gain: 0.13, stagger: 0.06 });
          });
        }
        if (t >= 2.62) {
          ctx.audio.once('w_crown', () => {
            // 대관식 청아한 종소리
            ctx.audio.chord([1568.0, 2093.0, 2637.0], { type: 'sine', dur: 1.1, gain: 0.14, stagger: 0.05 });
          });
        }
        if (t >= 4.0) {
          ctx.audio.once('w_fanfare', () => {
            // 장엄한 빙결 신스 코드 팡파르 (Dmaj9 / icy pad)
            ctx.audio.chord([293.66, 440.0, 554.37, 659.25, 880.0], { type: 'triangle', dur: 1.85, gain: 0.16, attack: 0.12 });
            ctx.audio.chord([1174.66, 1479.98, 1760.0], { type: 'sine', start: 0.14, dur: 1.35, gain: 0.11, stagger: 0.09 });
          });
        }

        // ── 바닥 마법진 & 오로라 ──
        const runeK = easeOut(lin(t, 0.0, 0.9));
        runeFloor.scale.setScalar(0.15 + 0.85 * runeK);
        runeFloor.rotation.z = t * 0.42;
        runeMat.opacity = (0.35 + 0.6 * runeK) * (0.9 + 0.1 * Math.sin(t * 3.2));

        auroras.forEach((a, i) => {
          a.position.y = 2.0 + Math.sin(t * 0.9 + i * 1.4) * 0.18;
        });
        auroraMat.opacity = 0.25 + 0.22 * ease(lin(t, 0.4, 1.8)) + 0.05 * Math.sin(t * 2.1);

        // ── 왕좌 융기 ──
        const daisK = easeOutBack(lin(t, 0.45, 1.25));
        dais1.scale.set(daisK, Math.max(0.01, daisK), daisK);
        dais2.scale.set(daisK, Math.max(0.01, daisK), daisK);

        const seatK = easeOutBack(lin(t, 1.05, 1.75));
        seatGroup.scale.setScalar(Math.max(0.001, seatK));
        seatGroup.visible = seatK > 0.01;

        for (const s of spires) {
          const sk = easeOutBack(lin(t, 1.25 + s.delay, 1.95 + s.delay));
          s.mesh.visible = sk > 0.01;
          s.mesh.scale.set(0.85 + 0.15 * sk, Math.max(0.001, sk * s.h), 0.85 + 0.15 * sk);
        }
        for (const c of sideClusters) {
          const ck = easeOutBack(lin(t, 0.7 + c.delay, 1.45 + c.delay));
          c.grp.visible = ck > 0.01;
          c.grp.scale.set(ck, Math.max(0.001, ck * c.h), ck);
        }

        // 후광 고리
        const haloK = ease(lin(t, 2.1, 3.0));
        haloMat.opacity = haloK * 0.68;
        halo1.rotation.z = t * 0.35;
        halo2.rotation.z = -t * 0.55;
        halo1.scale.setScalar(0.6 + 0.4 * haloK);
        halo2.scale.setScalar(0.5 + 0.5 * haloK);

        // ── 승자 모션: 빙하 위 대기 → 우아하게 도약해 왕좌 착석 → 왕홀(탁구채) 위엄 포즈 ──
        const leapK = easeInOut(lin(t, 1.45, 2.35));
        const settleK = easeOut(lin(t, 2.35, 2.9));
        const wy = lerp(0.0, 0.46, leapK) + Math.sin(leapK * Math.PI) * 0.42;
        const wz = lerp(0.85, -0.16, leapK);
        const wRotY = Math.PI + Math.sin(t * 0.9) * 0.04 * settleK;

        // 오른팔: 탁구채를 왕홀(scepter)처럼 수직으로 들고, 왼손: 턱/가슴 쪽으로 우아하게 올림
        const armRx = lerp(0.15, -0.35, leapK);
        const armRz = lerp(-0.1, 0.22, settleK);
        ctx.poseChar(ctx.winner, {
          pos: [0, wy, wz],
          rotY: wRotY,
          bodyRot: [lerp(0.06, -0.05, settleK), 0, 0],
          armPos: [lerp(0.28, 0.34, settleK), lerp(0.68, 0.82, settleK), lerp(-0.08, -0.22, settleK)],
          armRot: [armRx, 0.12, armRz],
          leftHand: [lerp(-0.24, -0.12, settleK), lerp(0.62, 0.86, settleK), lerp(-0.12, -0.24, settleK)],
        });

        // 서리 왕관 강림
        const crownK = easeOut(lin(t, 2.55, 3.15));
        crown.visible = crownK > 0.01;
        crown.position.set(0, wy + 1.46 + (1 - crownK) * 0.45 + Math.sin(t * 2.4) * 0.025, wz);
        crown.rotation.y = t * 0.9;
        crown.scale.setScalar(0.4 + 0.6 * crownK);

        // ── 2v2 팀원: t >= 4.0 왕좌 옆 근위병(Royal Guard) 포즈 합류 ──
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.55));
          const tx = lerp(-1.85, -1.08, jk);
          const ty = Math.sin(jk * Math.PI) * 0.35;
          const tz = lerp(-0.4, 0.15, jk);
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [tx, ty, tz],
            rotY: Math.PI + 0.22,
            bodyRot: [-0.04, 0, 0],
            armPos: [0.28, 0.84, -0.24],
            armRot: [-0.55, 0.18, 0.12],
            leftHand: [-0.22, 0.62, -0.14],
          });
        }

        // ── 패자들: 얼음 블록에 갇혀 부들부들 떨며 입김 뿜기 ──
        const freezeK = easeOutBack(lin(t, 0.88, 1.32));
        const shiverAmp = rm ? 0.008 : 0.026;
        const frozenOn = lin(t, 1.15, 1.35);

        loserSlots.forEach((slot, i) => {
          slot.block.visible = freezeK > 0.01;
          slot.block.scale.set(
            0.7 + 0.3 * freezeK,
            Math.max(0.001, freezeK),
            0.7 + 0.3 * freezeK,
          );

          const chatter = frozenOn * Math.sin(t * 44 + i * 2.1);
          const shX = chatter * shiverAmp;
          const shRotZ = chatter * (rm ? 0.015 : 0.055);
          const faceYaw = Math.PI + (slot.sx > 0 ? -0.25 : 0.25);

          ctx.poseChar(slot.char, {
            pos: [slot.sx + shX, 0.04, slot.sz],
            rotY: faceYaw,
            bodyRot: [0.14 * frozenOn, 0, shRotZ],
            armPos: [0.18, 0.62, -0.18],
            armRot: [0.45, -0.4, 0.35],
            leftHand: [-0.16, 0.62, -0.20],
          });

          // 입김 퍼프 (1.3초 주기 결정적 루프)
          slot.puffs.forEach((p, pi) => {
            if (t < 1.55) { p.visible = false; return; }
            const cyc = ((t - 1.55 + pi * 0.65 + i * 0.3) % 1.3) / 1.3;
            p.visible = cyc < 0.72;
            const pk = cyc / 0.72;
            p.position.set(
              slot.sx + Math.sin(pk * 4 + i) * 0.04,
              1.06 + pk * 0.26,
              slot.sz + 0.24 + pk * 0.28,
            );
            p.scale.setScalar(0.45 + pk * 1.35);
            p.material.opacity = (1 - pk) * 0.55;
          });
        });

        // ── 눈보라 파티클 (결정적) ──
        const pArr = snowGeo.attributes.position.array;
        for (let i = 0; i < SNOW_COUNT; i++) {
          const s = snowSeeds[i];
          const a = s.a0 + t * s.w;
          const y = ((s.y0 - t * s.vy) % 3.6 + 3.6) % 3.6;
          pArr[i * 3] = Math.cos(a) * s.r;
          pArr[i * 3 + 1] = y;
          pArr[i * 3 + 2] = Math.sin(a) * s.r - 0.3;
        }
        snowGeo.attributes.position.needsUpdate = true;

        // ── 카메라 워크: 로우 서리 스윕 → 왕좌 융기 상승 → 대관식 클로즈업 → 장엄한 궤도 줌아웃 ──
        if (t < 1.3) {
          const k = easeInOut(lin(t, 0, 1.3));
          ctx.lerpCam([-2.55, 0.58, 3.65], [0.25, 0.65, -0.4], [-0.75, 0.98, 3.15], [0, 0.85, -0.2], k, 48, 42, -0.04 * (1 - k));
        } else if (t < 2.6) {
          const k = easeInOut(lin(t, 1.3, 2.6));
          ctx.lerpCam([-0.75, 0.98, 3.15], [0, 0.85, -0.2], [0.38, 1.48, 2.7], [0, 1.15, -0.2], k, 42, 38);
        } else if (t < 4.0) {
          const k = ease(lin(t, 2.6, 4.0));
          ctx.lerpCam([0.38, 1.48, 2.7], [0, 1.15, -0.2], [0.0, 1.38, 2.48], [0, 1.18, -0.2], k, 38, 36);
        } else {
          const k = easeOut(lin(t, 4.0, 6.0));
          const ang = lerp(0.0, 0.38, k);
          const rad = lerp(2.48, 3.95, k);
          const cy = lerp(1.38, 1.78, k);
          ctx.setCam(
            [Math.sin(ang) * rad, cy, Math.cos(ang) * rad - 0.15],
            [0, lerp(1.18, 1.05, k), -0.35],
            lerp(36, 44, k),
          );
        }

        // 왕좌 융기 & 빙결 미세 진동
        const shk = spike(t, 1.0, 0.05, 0.18, 0.05) + spike(t, 1.5, 0.08, 0.28, 0.06);
        if (shk > 0.002) ctx.shake(shk, t);

        // ── 2D 오버레이 애니메이션 ──
        if (vigEl) vigEl.style.opacity = String(0.85 * ease(lin(t, 0.1, 1.0)));
        if (flashEl) {
          const fl = spike(t, 0.96, 0.04, 0.22, rm ? 0.18 : 0.48)
            + spike(t, 2.68, 0.05, 0.32, rm ? 0.16 : 0.42);
          flashEl.style.opacity = String(clamp(fl, 0, 1));
        }
        if (bannerEl) {
          const bk = easeOut(lin(t, 0.55, 1.25));
          const fadeOut = 1 - 0.15 * ease(lin(t, 4.0, 4.5));
          bannerEl.style.opacity = String(bk * fadeOut);
          bannerEl.style.transform = `translate(-50%, ${lerp(-14, 0, bk)}px)`;
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 (카메라·배경·2D 오버레이 점유 금지)
    const { iceMain, iceBright } = buildIceMaterials();
    const runeTex = makeIceRuneTex();
    const flakeTex = makeSnowflakeTex();

    const runeMat = new THREE.MeshBasicMaterial({
      map: runeTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9,
    });
    const rune = ctx.add(new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), runeMat));
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.03;

    // 미니 얼음 왕좌 첨탑 5개 (캐릭터 뒤쪽 +z 방향 — 캐릭터 정면은 -z)
    const shardGeo = new THREE.ConeGeometry(0.11, 0.85, 5);
    shardGeo.translate(0, 0.425, 0);
    const miniSpires = [
      { x: 0, z: 0.42, h: 1.35, rz: 0, rx: 0.12 },
      { x: -0.26, z: 0.36, h: 1.05, rz: 0.22, rx: 0.1 },
      { x: 0.26, z: 0.36, h: 1.05, rz: -0.22, rx: 0.1 },
      { x: -0.46, z: 0.22, h: 0.72, rz: 0.38, rx: 0.05 },
      { x: 0.46, z: 0.22, h: 0.72, rz: -0.38, rx: 0.05 },
    ].map((s, i) => {
      const m = ctx.add(new THREE.Mesh(shardGeo, i % 2 === 0 ? iceBright : iceMain));
      m.position.set(s.x, 0, s.z);
      m.rotation.set(s.rx, 0, s.rz);
      return { mesh: m, ...s };
    });

    const crown = ctx.add(buildCrown(iceBright));

    const snowPos = new Float32Array(PLAZA_SNOW * 3);
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowPts = ctx.add(new THREE.Points(snowGeo, new THREE.PointsMaterial({
      map: flakeTex,
      color: '#e8fbff',
      size: 0.07,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.88,
    })));
    snowPts.frustumCulled = false;

    return {
      tick(t) {
        const intro = easeOut(lin(t, 0, 0.6));
        const outro = 1 - ease(lin(t, ctx.len - 0.55, ctx.len));
        const env = intro * outro;

        rune.scale.setScalar(Math.max(0.01, env));
        rune.rotation.z = t * 1.1;
        runeMat.opacity = 0.9 * env;

        miniSpires.forEach((s, i) => {
          const sk = easeOutBack(lin(t, 0.12 + i * 0.04, 0.65 + i * 0.04)) * outro;
          s.mesh.visible = sk > 0.01;
          s.mesh.scale.set(0.85, Math.max(0.001, sk * s.h), 0.85);
        });

        const hoverY = 0.16 * env + Math.sin(t * 2.8) * 0.03 * env;
        if (ctx.char?.body) {
          ctx.char.body.position.y = hoverY;
          ctx.char.body.rotation.x = -0.05 * env;
        }
        if (ctx.char?.arm) {
          ctx.char.arm.rotation.set(-0.35 * env, 0.12 * env, 0.2 * env);
        }

        crown.visible = env > 0.05;
        crown.position.set(0, 1.44 + hoverY, 0);
        crown.rotation.y = t * 1.3;
        crown.scale.setScalar(Math.max(0.01, env * 0.95));

        const pArr = snowGeo.attributes.position.array;
        for (let i = 0; i < PLAZA_SNOW; i++) {
          const a = hash(i * 3 + 1) * Math.PI * 2 + t * 1.4;
          const r = 0.42 + hash(i * 3 + 2) * 0.68;
          const y = ((hash(i * 3 + 3) * 1.8 - t * 0.55) % 1.8 + 1.8) % 1.8;
          pArr[i * 3] = Math.cos(a) * r;
          pArr[i * 3 + 1] = y;
          pArr[i * 3 + 2] = Math.sin(a) * r;
        }
        snowGeo.attributes.position.needsUpdate = true;

        if (t >= 0.05) {
          ctx.audio.once('pw_open', () => {
            ctx.audio.noise({ dur: 0.55, gain: 0.09, filterFreq: 1800, filterType: 'bandpass', q: 1.6 });
            ctx.audio.chord([1046.5, 1318.5, 1568.0, 2093.0], { type: 'sine', dur: 0.65, gain: 0.11, stagger: 0.06 });
          });
        }
        if (t >= 1.2) {
          ctx.audio.once('pw_chime', () => {
            ctx.audio.chord([1568.0, 2093.0], { type: 'triangle', dur: 0.7, gain: 0.09, stagger: 0.08 });
          });
        }
      },
      clear() {},
    };
  },
};

export default winter;
