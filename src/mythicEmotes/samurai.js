// ⚔️ 신화 감정표현 2: 천뢰일섬 : 납도 (myth_samurai)
// - 천뢰일섬 승리 에필로그: 수묵·핏빛 황혼 · 시네마 레터박스 · 고요한 납도('찰칵!') 임팩트 프레임 · 패자 시간차 베기 & 풀썩 주저앉음
import * as THREE from 'three';
import {
  clamp, lerp, lin, ease, easeOut, easeIn, easeInOut, spike,
} from './stage.js';
import { canvasTex } from '../util.js';

const LEAF_COUNT = 56;
const PLAZA_LEAVES = 32;
const CLICK_T = 2.80; // '찰칵!' 납도 임팩트 시점

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// 결정적 의사난수 (스크럽 안전)
const hash = (i) => {
  const x = Math.sin(i * 91.7 + 173.3) * 43758.5453;
  return x - Math.floor(x);
};

/* ───────────── 절차적 텍스처 (수묵·단풍·검기·어지럼) ───────────── */
function makeInkFloorTex() {
  return canvasTex(512, 512, (g, w) => {
    const cx = w / 2, cy = w / 2;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, cx);
    gr.addColorStop(0, 'rgba(72,14,22,0.95)');
    gr.addColorStop(0.45, 'rgba(26,6,13,0.92)');
    gr.addColorStop(0.82, 'rgba(10,3,8,0.68)');
    gr.addColorStop(1, 'rgba(8,2,6,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);

    // 수묵 엔소(원형 붓터치)
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(220,38,52,0.52)';
    g.lineWidth = 11;
    g.beginPath(); g.arc(cx, cy, w * 0.30, 0.25, Math.PI * 1.86); g.stroke();
    g.strokeStyle = 'rgba(255,210,190,0.28)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, w * 0.36, 0.85, Math.PI * 2.45); g.stroke();

    // 먹물 흩뿌림
    g.fillStyle = 'rgba(6,2,5,0.7)';
    for (let i = 0; i < 90; i++) {
      const a = hash(i * 3 + 1) * Math.PI * 2;
      const r = 34 + hash(i * 3 + 2) * (w * 0.41);
      const sz = 2 + hash(i * 3 + 3) * 5;
      g.beginPath();
      g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, sz, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeLeafTex() {
  return canvasTex(64, 64, (g, w) => {
    g.translate(w / 2, w / 2 + 4);
    g.fillStyle = '#ffffff';
    g.beginPath();
    const pts = [
      [0, -27], [6, -12], [21, -15], [12, -3], [25, 5], [10, 9],
      [14, 19], [2, 13], [0, 22], [-2, 13], [-14, 19], [-10, 9],
      [-25, 5], [-12, -3], [-21, -15], [-6, -12],
    ];
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fill();
  });
}

function makeSlashArcTex() {
  return canvasTex(512, 128, (g, w, h) => {
    const cy = h * 0.5;
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,24,42,0)');
    gr.addColorStop(0.18, 'rgba(255,36,54,0.88)');
    gr.addColorStop(0.5, 'rgba(255,150,128,1)');
    gr.addColorStop(0.82, 'rgba(255,36,54,0.88)');
    gr.addColorStop(1, 'rgba(255,24,42,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(12, cy + 16);
    g.quadraticCurveTo(w * 0.5, cy - 42, w - 12, cy + 12);
    g.quadraticCurveTo(w * 0.5, cy - 8, 12, cy + 16);
    g.fill();

    // 하얀 번개 심지
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(38, cy + 8);
    g.quadraticCurveTo(w * 0.5, cy - 26, w - 38, cy + 6);
    g.quadraticCurveTo(w * 0.5, cy - 11, 38, cy + 8);
    g.fill();
  });
}

function makeRingTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,48,62,0.92)';
    g.lineWidth = 10;
    g.beginPath(); g.arc(m, m, m * 0.78, 0.12, Math.PI * 1.55); g.stroke();
    g.strokeStyle = 'rgba(255,240,226,0.9)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, m * 0.68, Math.PI * 0.55, Math.PI * 1.95); g.stroke();
  });
}

function makeDizzyTex() {
  // 코믹 어지럼 나선 + 땀방울 스프라이트
  return canvasTex(128, 128, (g, w, h) => {
    const cx = w * 0.44, cy = h * 0.52;
    g.strokeStyle = '#fff5d6';
    g.lineWidth = 6.5;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 54; i++) {
      const a = i * 0.34;
      const r = 3 + i * 0.62;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();

    // 파란 땀방울
    const sx = w * 0.82, sy = h * 0.36;
    g.fillStyle = '#7ad8ff';
    g.strokeStyle = '#14263c';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(sx, sy - 16);
    g.quadraticCurveTo(sx + 13, sy + 4, sx, sy + 16);
    g.quadraticCurveTo(sx - 13, sy + 4, sx, sy - 16);
    g.closePath();
    g.fill();
    g.stroke();
  });
}

/* ───────────── 모듈 정의 ───────────── */
export const samurai = {
  id: 'myth_samurai',
  name: '천뢰일섬 : 납도',
  emo: '⚔️',
  theme: 'samurai',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#2a0a0a', '#b3122a', '#ffe9e0'],

  playVictory(ctx) {
    // 1) 수묵·핏빛 달밤 황혼 조명 (역광 림라이트 강조)
    ctx.setLight({
      sky: new THREE.Color('#7a2232'),
      ground: new THREE.Color('#14050b'),
      hi: 1.28,
      sun: new THREE.Color('#ffa28c'),
      si: 1.95,
      sunPos: new THREE.Vector3(-1.8, 5.2, -5.0),
      sunAt: new THREE.Vector3(0, 0.9, 0),
    });

    const floorTex = makeInkFloorTex();
    const leafTex = makeLeafTex();
    const slashTex = makeSlashArcTex();
    const ringTex = makeRingTex();
    const dizzyTex = makeDizzyTex();

    // 2) 수묵 바닥
    const floor = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 40),
      new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }),
    ));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01;

    // 3) 공중에 남은 잔영 검기 리본 4개 ('찰칵!' 순간 흩어짐)
    const slashMat = new THREE.MeshBasicMaterial({
      map: slashTex,
      color: '#ff4252',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.85,
    });
    const slashGeo = new THREE.PlaneGeometry(2.2, 0.42);
    const lingeringSpecs = [
      { pos: [-0.9, 1.45, -1.1], rot: [0.15, 0.3, 0.42] },
      { pos: [1.05, 1.15, -1.35], rot: [-0.1, -0.25, -0.52] },
      { pos: [0.1, 1.75, -1.7], rot: [0.05, 0.08, 0.14] },
      { pos: [-0.45, 0.85, -1.6], rot: [0.2, 0.18, -0.28] },
    ];
    const lingering = lingeringSpecs.map((s) => {
      const m = ctx.add(new THREE.Mesh(slashGeo, slashMat));
      m.position.set(...s.pos);
      m.rotation.set(...s.rot);
      return m;
    });

    // 4) '찰칵!' 순간 승자 허리에서 퍼지는 붉은 천뢰 충격파 고리
    const shockMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: '#ff4d58',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0,
    });
    const shockRing = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), shockMat));
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.set(0, 0.08, 0.35);

    const flashRing = ctx.add(new THREE.Mesh(new THREE.RingGeometry(0.18, 0.28, 28), new THREE.MeshBasicMaterial({
      color: '#fff2ec',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0,
    })));
    flashRing.position.set(-0.22, 0.68, 0.32);

    // 5) 패자들 (승자 등 뒤 z = -1.75): '찰칵!' 전까지 경직 → '찰칵!' 순간 X자 시간차 검기 + 풀썩 주저앉음 + 어지럼 스프라이트
    const hitSlashGeo = new THREE.PlaneGeometry(1.45, 0.26);
    const loserSlots = ctx.losers.map((char, i) => {
      const sx = ctx.losers.length > 1 ? (i === 0 ? -0.92 : 0.92) : -0.35;
      const sz = -1.72;
      const sMat = new THREE.MeshBasicMaterial({
        map: slashTex,
        color: '#ffffff',
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        opacity: 0,
      });
      const slash1 = ctx.add(new THREE.Mesh(hitSlashGeo, sMat));
      slash1.position.set(sx, 0.85, sz + 0.22);
      slash1.rotation.z = 0.62;
      const slash2 = ctx.add(new THREE.Mesh(hitSlashGeo, sMat));
      slash2.position.set(sx, 0.82, sz + 0.24);
      slash2.rotation.z = -0.54;

      const dizzyMat = new THREE.SpriteMaterial({
        map: dizzyTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const dizzy = ctx.add(new THREE.Sprite(dizzyMat));
      dizzy.scale.set(0.46, 0.46, 1);
      dizzy.visible = false;

      return { char, sx, sz, slash1, slash2, sMat, dizzy, dizzyMat };
    });

    // 6) 흩날리는 단풍잎 / 붉은 꽃잎 (단일 Points, 결정적)
    const leafPos = new Float32Array(LEAF_COUNT * 3);
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    const leafPts = ctx.add(new THREE.Points(leafGeo, new THREE.PointsMaterial({
      map: leafTex,
      color: '#ff342e',
      size: 0.088,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    })));
    leafPts.frustumCulled = false;

    const leafSeeds = Array.from({ length: LEAF_COUNT }, (_, i) => ({
      x0: (hash(i * 4 + 1) - 0.5) * 6.4,
      y0: 0.2 + hash(i * 4 + 2) * 3.0,
      z0: (hash(i * 4 + 3) - 0.5) * 4.8 - 0.6,
      vx: -0.55 - hash(i * 4 + 4) * 0.65,
      vy: 0.16 + hash(i * 5 + 1) * 0.26,
      ph: hash(i * 5 + 2) * Math.PI * 2,
    }));

    // 7) 2D 오버레이: 흑백 시네마 레터박스 + 우측 세로 붓글씨('天雷一閃 · 납도') + 붉은 낙관 + 1프레임 임팩트 플래시
    const [s0, s1] = ctx.score || [5, 3];
    ctx.overlayEl.innerHTML = `
      <div class="ms-bar-top" style="
        position:absolute;left:0;right:0;top:0;height:10.5%;background:#060204;
        transform:translateY(-100%);pointer-events:none;
        border-bottom:1px solid rgba(255,60,72,0.22);
      "></div>
      <div class="ms-bar-bot" style="
        position:absolute;left:0;right:0;bottom:0;height:10.5%;background:#060204;
        transform:translateY(100%);pointer-events:none;
        border-top:1px solid rgba(255,60,72,0.22);
      "></div>
      <div class="ms-impact" style="
        position:absolute;inset:0;pointer-events:none;opacity:0;
        background:linear-gradient(125deg, rgba(255,255,255,0.95) 0%, rgba(255,34,54,0.68) 52%, rgba(12,2,6,0.9) 100%);
      "></div>
      <svg class="ms-slash-svg" viewBox="0 0 100 100" preserveAspectRatio="none" style="
        position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;
      ">
        <line x1="-5" y1="68" x2="105" y2="28" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="-5" y1="68" x2="105" y2="28" stroke="#ff263c" stroke-width="4.2" stroke-opacity="0.45"/>
      </svg>
      <div class="ms-calligraphy" style="
        position:absolute;right:5.2%;top:15%;display:flex;flex-direction:row-reverse;align-items:flex-start;gap:12px;
        pointer-events:none;opacity:0;transform:translateX(18px);
      ">
        <div style="
          writing-mode:vertical-rl;text-orientation:upright;
          font:900 32px/1.05 'Gungsuh','Batang','Noto Serif KR',serif;
          color:#fff4ec;letter-spacing:.14em;
          text-shadow:0 3px 16px rgba(175,10,28,0.95), 0 0 4px #000;
          padding:10px 8px;
          background:linear-gradient(180deg, rgba(16,3,8,0.72), rgba(45,6,14,0.52), rgba(16,3,8,0));
          border-right:2px solid rgba(255,68,78,0.78);
        ">天雷一閃 · 납도</div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:12px;">
          <div style="
            width:34px;height:34px;border:2px solid #e62632;border-radius:4px;
            background:rgba(195,18,32,0.88);color:#fff2ea;
            display:flex;align-items:center;justify-content:center;
            font:900 18px/1 'Batang','Noto Serif KR',serif;
            box-shadow:0 2px 12px rgba(180,10,25,0.75);
          ">勝</div>
          <div style="
            writing-mode:vertical-rl;font:800 14px/1.2 Pretendard,sans-serif;
            color:#ffd9cf;letter-spacing:.1em;text-shadow:0 2px 8px rgba(0,0,0,0.9);
          ">${esc(ctx.winnerName)}</div>
          <div style="
            padding:3px 6px;border-radius:4px;background:rgba(20,4,9,0.76);
            border:1px solid rgba(255,95,95,0.45);color:#ffe8df;
            font:800 11px/1.1 Pretendard,sans-serif;font-variant-numeric:tabular-nums;
          ">${esc(s0)}-${esc(s1)}</div>
        </div>
      </div>
      <div class="ms-click-text" style="
        position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(0.8);
        font:900 34px/1 'Batang','Noto Serif KR',serif;letter-spacing:.22em;
        color:#fff6f0;text-shadow:0 0 20px rgba(255,34,54,0.95), 0 3px 10px #000;
        opacity:0;pointer-events:none;
      ">찰칵 —</div>
    `;
    const barTop = ctx.overlayEl.querySelector('.ms-bar-top');
    const barBot = ctx.overlayEl.querySelector('.ms-bar-bot');
    const impactEl = ctx.overlayEl.querySelector('.ms-impact');
    const slashSvg = ctx.overlayEl.querySelector('.ms-slash-svg');
    const calEl = ctx.overlayEl.querySelector('.ms-calligraphy');
    const clickTextEl = ctx.overlayEl.querySelector('.ms-click-text');

    return {
      tick(t) {
        const rm = ctx.reducedMotion;

        // ── 사운드 큐 (once 기반 스크럽 안전) ──
        if (t >= 0.04) {
          ctx.audio.once('s_wind', () => {
            // 쓸쓸한 바람 + 대나무 피리(샤쿠하치) 여운
            ctx.audio.noise({ dur: 1.5, gain: 0.08, filterFreq: 720, filterType: 'bandpass', q: 2.8, attack: 0.25 });
            ctx.audio.tone({ freq: 587.33, freqEnd: 554.37, type: 'sine', start: 0.15, dur: 1.2, gain: 0.08, attack: 0.22 });
          });
        }
        if (t >= 1.45) {
          ctx.audio.once('s_slide', () => {
            // 검신이 칼집으로 미끄러져 들어가는 금속 마찰음
            ctx.audio.noise({ dur: 0.85, gain: 0.09, filterFreq: 3100, filterType: 'bandpass', q: 5.5, attack: 0.12 });
            ctx.audio.tone({ freq: 1760, freqEnd: 2349, type: 'triangle', dur: 0.72, gain: 0.045, attack: 0.15 });
          });
        }
        if (t >= CLICK_T) {
          ctx.audio.once('s_click', () => {
            // 초선명 고음 '찰칵!' 납도음 + 0.05초 뒤 서브베이스 천뢰 폭발
            ctx.audio.tone({ freq: 3850, freqEnd: 1920, type: 'square', dur: 0.045, gain: 0.16, attack: 0.002 });
            ctx.audio.tone({ freq: 5200, freqEnd: 2600, type: 'sine', dur: 0.09, gain: 0.14, attack: 0.002 });
            ctx.audio.noise({ dur: 0.06, gain: 0.18, filterFreq: 5400, filterType: 'highpass', q: 1.5, attack: 0.002 });
            // 천뢰(서브베이스 벼락) + 베기
            ctx.audio.tone({ freq: 98, freqEnd: 28, type: 'sine', start: 0.05, dur: 0.72, gain: 0.24, attack: 0.008 });
            ctx.audio.noise({ start: 0.05, dur: 0.55, gain: 0.17, filterFreq: 420, filterType: 'lowpass', q: 0.9, attack: 0.01 });
          });
        }
        if (t >= 3.25) {
          ctx.audio.once('s_thud', () => {
            // 패자 풀썩 주저앉는 묵직한 착지음
            ctx.audio.tone({ freq: 120, freqEnd: 46, type: 'triangle', dur: 0.22, gain: 0.15, attack: 0.006 });
            ctx.audio.noise({ dur: 0.14, gain: 0.09, filterFreq: 300, filterType: 'lowpass', q: 1.0 });
          });
        }
        if (t >= 4.05) {
          ctx.audio.once('s_shamisen', () => {
            // 샤미센 풍 일본 음계 피날레 (D4 - Eb4 - G4 - A4 - D5)
            const notes = [293.66, 311.13, 392.0, 440.0, 587.33];
            notes.forEach((f, idx) => {
              ctx.audio.tone({
                freq: f,
                type: 'sawtooth',
                start: idx * 0.13,
                dur: idx === notes.length - 1 ? 0.75 : 0.22,
                gain: idx === notes.length - 1 ? 0.11 : 0.085,
                attack: 0.004,
              });
            });
          });
        }

        // ── 잔영 검기 리본 ('찰칵!' 전까지 공중에서 번뜩이다가 '찰칵!' 순간 흩어짐) ──
        const lingerFade = 1 - easeOut(lin(t, CLICK_T, CLICK_T + 0.42));
        slashMat.opacity = lingerFade * (0.65 + 0.25 * Math.sin(t * 14));
        lingering.forEach((m, i) => {
          m.visible = lingerFade > 0.01;
          const burst = easeOut(lin(t, CLICK_T, CLICK_T + 0.42));
          m.scale.set(1 + burst * 0.8, 1 - burst * 0.65, 1);
          m.position.y = lingeringSpecs[i].pos[1] + Math.sin(t * 2.2 + i) * 0.04;
        });

        // ── '찰칵!' 충격파 고리 & 검집 번뜩임 ──
        const shockK = easeOut(lin(t, CLICK_T, CLICK_T + 0.72));
        shockRing.visible = t >= CLICK_T && shockK < 0.99;
        shockRing.scale.setScalar(0.4 + shockK * 4.6);
        shockRing.rotation.z = -t * 2.2;
        shockMat.opacity = (1 - shockK) * 0.85;

        const glintK = spike(t, CLICK_T + 0.02, 0.02, 0.22, 1);
        flashRing.visible = glintK > 0.01;
        flashRing.scale.setScalar(0.5 + (1 - glintK) * 1.8);
        flashRing.material.opacity = glintK * (rm ? 0.45 : 0.95);

        // ── 승자 모션: 옆모습/등 돌린 정적 → 천천히 검(탁구채)을 허리로 끌어당겨 납도 → '찰칵!' 직후 고요한 잔심 ──
        const sheatheK = easeInOut(lin(t, 1.35, CLICK_T - 0.04));
        const snapK = easeOut(lin(t, CLICK_T - 0.04, CLICK_T + 0.08));
        const turnWide = ease(lin(t, 3.25, 4.35));

        // 0..3.25: 옆모습/반측면(rotY ~ 2.15), 4.0+: 정면 약간 비튼 위엄 있는 잔심(rotY ~ 2.82)
        const wRotY = lerp(2.05, 2.84, turnWide);
        const wArmPos = [
          lerp(0.36, -0.14, sheatheK),
          lerp(0.76, 0.56, sheatheK),
          lerp(-0.28, -0.12, sheatheK),
        ];
        const wArmRot = [
          lerp(-0.25, 0.72, sheatheK) + snapK * 0.14,
          lerp(-0.4, 0.85, sheatheK),
          lerp(-0.6, 0.42, sheatheK),
        ];
        ctx.poseChar(ctx.winner, {
          pos: [0.18, 0, 0.35],
          rotY: wRotY,
          bodyRot: [lerp(0.05, -0.02, snapK), 0, 0],
          armPos: wArmPos,
          armRot: wArmRot,
          leftHand: [lerp(-0.22, -0.20, sheatheK), lerp(0.56, 0.54, sheatheK), -0.16],
        });

        // ── 2v2 팀원: t >= 4.0 위에서 내려와 사무라이 무릎 꿇기/대기 포즈 착지 ──
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.48));
          const dropY = lerp(1.65, 0, easeIn(lin(t, 4.0, 4.32)));
          const crouch = easeOut(lin(t, 4.32, 4.6));
          ctx.poseChar(ctx.teammate, {
            visible: jk > 0.01,
            pos: [-1.04, dropY - crouch * 0.12, 0.42],
            rotY: Math.PI + 0.18,
            bodyRot: [0.16 * crouch, 0, 0],
            armPos: [0.3, 0.58, -0.2],
            armRot: [0.45, -0.35, -0.25],
            leftHand: [-0.22, 0.48, -0.18],
          });
        }

        // ── 패자들: '찰칵!' 전 경직 → '찰칵!' 순간 시간차 X자 베기 번쩍 → 풀썩 주저앉음 + 어지럼 ──
        const slashFlash = spike(t, CLICK_T + 0.06, 0.03, 0.42, 1);
        const collapseK = easeInOut(lin(t, CLICK_T + 0.22, CLICK_T + 0.68));
        const bounceK = spike(t, CLICK_T + 0.66, 0.06, 0.18, 0.05);
        const dizzyK = easeOut(lin(t, CLICK_T + 0.55, CLICK_T + 0.95));

        loserSlots.forEach((slot, i) => {
          // 시간차 X자 검기
          slot.sMat.opacity = slashFlash * (rm ? 0.55 : 1.0);
          slot.slash1.visible = slashFlash > 0.01;
          slot.slash2.visible = slashFlash > 0.01;
          const sc = 0.7 + (1 - slashFlash) * 0.45;
          slot.slash1.scale.set(sc, 1, 1);
          slot.slash2.scale.set(sc, 1, 1);

          // 경직 미세 떨림 → 풀썩 주저앉음
          const preTense = t < CLICK_T ? Math.sin(t * 26 + i * 1.7) * (rm ? 0.004 : 0.01) : 0;
          const dropY = -0.26 * collapseK + bounceK;
          const pitch = lerp(0.04, 0.48, collapseK);
          const tilt = (i % 2 === 0 ? 1 : -1) * 0.12 * collapseK;

          ctx.poseChar(slot.char, {
            pos: [slot.sx + preTense, dropY, slot.sz],
            rotY: Math.PI + (slot.sx > 0 ? -0.15 : 0.15),
            bodyRot: [pitch, 0, tilt],
            armPos: [0.24, lerp(0.68, 0.32, collapseK), -0.18],
            armRot: [lerp(0.2, 1.05, collapseK), 0.1, lerp(0.2, -0.4, collapseK)],
            leftHand: [-0.22, lerp(0.66, 0.34, collapseK), -0.2],
          });

          // 코믹 어지럼 나선 + 땀방울
          slot.dizzy.visible = dizzyK > 0.01;
          slot.dizzyMat.opacity = dizzyK * 0.95;
          slot.dizzy.position.set(
            slot.sx + Math.sin(t * 4.5 + i) * 0.05,
            1.28 - collapseK * 0.16 + Math.sin(t * 3.8 + i) * 0.04,
            slot.sz + 0.18,
          );
          slot.dizzy.material.rotation = -t * 3.2;
        });

        // ── 단풍잎 파티클 ('찰칵!' 순간 돌풍 가속) ──
        const gust = t > CLICK_T ? (t - CLICK_T) * 2.4 : 0;
        const pArr = leafGeo.attributes.position.array;
        for (let i = 0; i < LEAF_COUNT; i++) {
          const s = leafSeeds[i];
          const x = ((s.x0 + s.vx * (t + gust) + 3.6) % 7.2 + 7.2) % 7.2 - 3.6;
          const y = ((s.y0 - s.vy * t + Math.sin(t * 2.1 + s.ph) * 0.14) % 3.2 + 3.2) % 3.2;
          const z = s.z0 + Math.cos(t * 1.4 + s.ph) * 0.22;
          pArr[i * 3] = x;
          pArr[i * 3 + 1] = y;
          pArr[i * 3 + 2] = z;
        }
        leafGeo.attributes.position.needsUpdate = true;

        // ── 카메라 언어 (winter와 완전히 다름: 정적 컷 → 타이트 측면 클로즈업 → '찰칵!' 임팩트 → 시간차 투샷 → 고요한 달밤 와이드) ──
        if (t < 1.1) {
          const k = ease(lin(t, 0, 1.1));
          ctx.lerpCam([1.62, 0.72, 2.38], [0.05, 0.92, 0.0], [1.38, 0.82, 2.15], [0.08, 0.95, 0.08], k, 44, 42, -0.04);
        } else if (t < CLICK_T + 0.25) {
          // 하드 컷: 타이트한 측면 납도 클로즈업
          const k = ease(lin(t, 1.1, CLICK_T));
          const punch = spike(t, CLICK_T + 0.02, 0.03, 0.18, 1);
          ctx.lerpCam([1.28, 1.02, 1.08], [0.14, 0.96, 0.32], [0.98, 0.98, 0.86], [0.14, 0.92, 0.34], k, 32, 27 - punch * 3, 0.02);
        } else if (t < 4.0) {
          // 하드 컷: 승자 전경 + 뒤쪽 패자 풀썩 주저앉는 투샷
          const k = easeOut(lin(t, CLICK_T + 0.25, 4.0));
          ctx.lerpCam([-0.52, 1.14, 2.95], [-0.08, 0.88, -0.45], [0.0, 1.18, 3.28], [-0.04, 0.9, -0.4], k, 40, 42);
        } else {
          // 고요한 달밤 와이드 풀백
          const k = easeOut(lin(t, 4.0, 6.0));
          ctx.lerpCam([0.0, 1.18, 3.28], [-0.04, 0.9, -0.4], [0.28, 1.38, 4.15], [-0.08, 0.95, -0.35], k, 42, 46);
        }

        // '찰칵!' 카메라 임팩트 쉐이크
        const shk = spike(t, CLICK_T + 0.02, 0.02, 0.22, 0.11);
        if (shk > 0.002) ctx.shake(shk, t);

        // ── 2D 오버레이 (시네마 레터박스 · 임팩트 프레임 · 세로 붓글씨) ──
        const barK = easeOut(lin(t, 0, 0.36));
        if (barTop) barTop.style.transform = `translateY(${lerp(-100, 0, barK)}%)`;
        if (barBot) barBot.style.transform = `translateY(${lerp(100, 0, barK)}%)`;

        if (impactEl) {
          const imp = spike(t, CLICK_T + 0.02, 0.015, 0.16, rm ? 0.2 : 0.82);
          impactEl.style.opacity = String(clamp(imp, 0, 1));
        }
        if (slashSvg) {
          const sl = spike(t, CLICK_T + 0.02, 0.015, 0.24, rm ? 0.35 : 0.95);
          slashSvg.style.opacity = String(clamp(sl, 0, 1));
        }
        if (clickTextEl) {
          const ck = spike(t, CLICK_T + 0.08, 0.05, 0.55, 1);
          clickTextEl.style.opacity = String(clamp(ck, 0, 1));
          clickTextEl.style.transform = `translate(-50%,-50%) scale(${lerp(0.88, 1.08, 1 - ck * 0.4)})`;
        }
        if (calEl) {
          const tk = easeOut(lin(t, 0.45, 1.05));
          calEl.style.opacity = String(tk);
          calEl.style.transform = `translateX(${lerp(18, 0, tk)}px)`;
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 3D 연출 (카메라·배경·2D 오버레이 점유 금지)
    const leafTex = makeLeafTex();
    const slashTex = makeSlashArcTex();
    const ringTex = makeRingTex();
    const plazaClick = 1.85;

    const ringMat = new THREE.MeshBasicMaterial({
      map: ringTex,
      color: '#ff3b4c',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.9,
    });
    const ring = ctx.add(new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), ringMat));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;

    const arcMat = new THREE.MeshBasicMaterial({
      map: slashTex,
      color: '#ff4858',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.85,
    });
    const arcGeo = new THREE.PlaneGeometry(1.35, 0.28);
    const arc1 = ctx.add(new THREE.Mesh(arcGeo, arcMat));
    arc1.position.set(0, 0.92, -0.55);
    arc1.rotation.set(0.1, 0, 0.45);
    const arc2 = ctx.add(new THREE.Mesh(arcGeo, arcMat));
    arc2.position.set(0, 0.85, 0.52);
    arc2.rotation.set(-0.1, Math.PI, -0.45);

    const leafPos = new Float32Array(PLAZA_LEAVES * 3);
    const leafGeo = new THREE.BufferGeometry();
    leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
    const leafPts = ctx.add(new THREE.Points(leafGeo, new THREE.PointsMaterial({
      map: leafTex,
      color: '#ff342e',
      size: 0.075,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    })));
    leafPts.frustumCulled = false;

    return {
      tick(t) {
        const intro = easeOut(lin(t, 0, 0.45));
        const outro = 1 - ease(lin(t, ctx.len - 0.5, ctx.len));
        const env = intro * outro;

        const burst = easeOut(lin(t, plazaClick, plazaClick + 0.55));
        ring.rotation.z = -t * 1.8;
        ring.scale.setScalar(Math.max(0.01, env * (0.9 + burst * 0.55)));
        ringMat.opacity = env * (0.85 - burst * 0.3);

        const arcFade = (1 - easeOut(lin(t, plazaClick, plazaClick + 0.35))) * env;
        arc1.visible = arcFade > 0.01;
        arc2.visible = arcFade > 0.01;
        arcMat.opacity = arcFade * 0.9;
        arc1.rotation.y = t * 1.2;
        arc2.rotation.y = Math.PI + t * 1.2;

        // 차분한 납도 팔 모션
        const sh = easeInOut(lin(t, 0.75, plazaClick));
        if (ctx.char?.body) {
          ctx.char.body.rotation.x = 0.04 * (1 - sh) * env;
        }
        if (ctx.char?.arm) {
          ctx.char.arm.rotation.set(lerp(-0.2, 0.72, sh) * env, lerp(-0.35, 0.8, sh) * env, lerp(-0.45, 0.38, sh) * env);
        }

        const pArr = leafGeo.attributes.position.array;
        const speed = t > plazaClick ? 2.6 : 1.3;
        for (let i = 0; i < PLAZA_LEAVES; i++) {
          const a = hash(i * 3 + 1) * Math.PI * 2 - t * speed;
          const r = 0.48 + hash(i * 3 + 2) * 0.72 + (t > plazaClick ? (t - plazaClick) * 0.25 : 0);
          const y = ((hash(i * 3 + 3) * 1.7 - t * 0.42) % 1.7 + 1.7) % 1.7;
          pArr[i * 3] = Math.cos(a) * r;
          pArr[i * 3 + 1] = y;
          pArr[i * 3 + 2] = Math.sin(a) * r;
        }
        leafGeo.attributes.position.needsUpdate = true;

        if (t >= 0.05) {
          ctx.audio.once('ps_wind', () => {
            ctx.audio.noise({ dur: 0.75, gain: 0.07, filterFreq: 900, filterType: 'bandpass', q: 2.4 });
          });
        }
        if (t >= plazaClick) {
          ctx.audio.once('ps_click', () => {
            ctx.audio.tone({ freq: 3850, freqEnd: 1920, type: 'square', dur: 0.04, gain: 0.14, attack: 0.002 });
            ctx.audio.tone({ freq: 5100, freqEnd: 2500, type: 'sine', dur: 0.08, gain: 0.11, attack: 0.002 });
            ctx.audio.tone({ freq: 92, freqEnd: 32, type: 'sine', start: 0.04, dur: 0.48, gain: 0.18, attack: 0.008 });
          });
        }
      },
      clear() {},
    };
  },
};

export default samurai;
