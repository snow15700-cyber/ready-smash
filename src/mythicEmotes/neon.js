// 🌃 신화 감정표현 6: 네온 피날레 (myth_neon)
// '네온 러시'의 일렉트릭 사이버펑크 승리 에필로그 — 극적인 S-커브 린인 드리프트 +
// 132 BPM 스튜디오 신스웨이브 미니 트랙 + t=2.8 비트 드롭 180° 스핀 & 카메라 지목 + t=4.0 네온 피날레!
import * as THREE from 'three';
import {
  clamp, lerp, lin, smoothstep, easeOut, easeInOut, easeOutBack, spike,
  spring, bump, evalKeys, fovKick,
} from './stage.js';
import { fxTex } from '../fx.js';
import { canvasTex } from '../util.js';
import { KEYTAR_GRIP, keytarPlaza, keytarVictory } from '../mythKeytar.js';
import { plazaPair } from './plazaPair.js';
import { stopKeytar } from '../audio.js';

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 네온 그리드 바닥 텍스처 ──
function makeNeonGridTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 10, m, m, m);
    bg.addColorStop(0, 'rgba(42,14,82,0.98)');
    bg.addColorStop(0.58, 'rgba(22,7,48,0.95)');
    bg.addColorStop(0.86, 'rgba(14,4,34,0.65)');
    bg.addColorStop(1, 'rgba(14,4,34,0)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, w);

    g.strokeStyle = 'rgba(66,240,255,0.42)';
    g.lineWidth = 2;
    const step = 32;
    for (let p = step; p < w; p += step) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, w); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }

    for (const [r, col, lw] of [[78, '#ff38b8', 4], [148, '#42f0ff', 4.5], [218, '#ff38b8', 5]]) {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      g.arc(m, m, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(m - 220, m); g.lineTo(m + 220, m);
    g.moveTo(m, m - 220); g.lineTo(m, m + 220);
    g.stroke();
  });
}

// 승자 드리프트 경로 (완전 결정적, 잔상 트레일과 공유)
function winnerDriftPos(t) {
  if (t < 2.65) {
    const u = lin(t, 0, 2.65);
    const x = Math.sin(u * Math.PI * 2.15) * (1.45 * (1 - u * 0.65)) - (1 - u) * 0.85;
    const z = Math.cos(u * Math.PI * 1.5) * 0.55 * (1 - u);
    return [x, z];
  }
  return [0, 0];
}

// ── 시네마틱 뮤직비디오 카메라 키프레임 ──
const NEON_CAM_KEYS = [
  { t: 0.0, pos: [-2.55, 1.08, 3.5], look: [-0.75, 0.86, 0.1], fov: 56, roll: -0.06 },
  { t: 1.25, how: 'io', pos: [0.35, 1.18, 3.1], look: [0.45, 0.86, 0.0], fov: 52, roll: 0.06 },
  { t: 2.55, how: 'io', pos: [1.85, 1.32, 2.45], look: [0.05, 0.9, 0.0], fov: 50, roll: -0.05 },
  { t: 2.82, how: 'out', pos: [-1.55, 1.26, 2.3], look: [0.0, 0.94, 0.0], fov: 46, roll: 0.08 },
  { t: 3.18, how: 'back', pos: [0.18, 1.12, 2.52], look: [0.0, 0.95, 0.0], fov: 40, roll: 0 },
  { t: 3.95, how: 'io', pos: [0.12, 1.14, 2.58], look: [0.0, 0.94, 0.0], fov: 41, roll: 0 },
  { t: 4.55, how: 'back', pos: [-0.24, 1.3, 3.42], look: [0.08, 0.88, -0.2], fov: 44, roll: 0 },
  { t: 6.0, how: 'io', pos: [0.28, 1.34, 3.48], look: [0.08, 0.88, -0.2], fov: 43, roll: 0 },
];

// ── 스튜디오 신스웨이브 오디오 헬퍼 ──
function playKick(audio, start = 0, vol = 0.32) {
  audio.mode({ freq: 138, amp: vol, decay: 0.22, glide: 0.42, start, pan: 0, wet: 0.14 });
  audio.tick({ freq: 1900, q: 1.8, dur: 0.009, gain: 0.16, start, wet: 0.1 });
}

function playSupersawChord(audio, freqs, dur = 0.95, gain = 0.13) {
  freqs.forEach((f, idx) => {
    const pan = freqs.length > 1 ? lerp(-0.55, 0.55, idx / (freqs.length - 1)) : 0;
    audio.synth({
      freq: f,
      type: 'sawtooth',
      detuneCents: 14,
      filterStart: 3600,
      filterEnd: 950,
      q: 1.8,
      attack: 0.015,
      dur,
      gain: gain / Math.sqrt(freqs.length),
      pan,
      wet: 0.65,
    });
  });
}

function playCyberArp(audio, start = 0) {
  const notes = [329.63, 392.0, 493.88, 659.25, 783.99, 987.77, 1318.5, 987.77, 783.99, 659.25];
  notes.forEach((f, i) => {
    const pan = (i % 2 === 0 ? -1 : 1) * 0.48;
    audio.fm({
      carrier: f,
      modRatio: 2.0,
      modIndex: 1.6,
      dur: 0.18,
      gain: 0.11,
      start: start + i * 0.075,
      pan,
      wet: 0.55,
    });
  });
}

export const neon = {
  id: 'myth_neon',
  name: '네온 피날레',
  emo: '🌃',
  theme: 'neon',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#160730', '#ff38b8', '#42f0ff'],

  playVictory(ctx) {
    // 1) 일렉트릭 사이버펑크 조명
    ctx.setLight({
      sky: new THREE.Color('#42187a'),
      ground: new THREE.Color('#14052c'),
      hi: 1.4,
      sun: new THREE.Color('#ff72dc'),
      si: 2.35,
      sunPos: new THREE.Vector3(2.8, 4.4, 3.8),
      sunAt: new THREE.Vector3(0, 0.85, 0),
    });

    // 2) 네온 퍼스펙티브 그리드 바닥
    const gridTex = makeNeonGridTex();
    const floor = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(6.4, 48),
      new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false }),
    ));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.004;

    // 3) 홀로그래픽 네온 링 3개 + 폭발 충격파 링
    const holoMatC = new THREE.MeshBasicMaterial({ color: '#42f0ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const holoMatM = new THREE.MeshBasicMaterial({ color: '#ff38b8', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    const floorRing = ctx.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.04, 10, 48), holoMatC));
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.y = 0.04;

    const tiltRing1 = ctx.add(new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.032, 10, 48), holoMatM));
    tiltRing1.position.y = 0.95;

    const tiltRing2 = ctx.add(new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.025, 10, 48), holoMatC.clone()));
    tiltRing2.position.y = 0.95;

    const burstRing = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.055, 8, 44),
      new THREE.MeshBasicMaterial({ color: '#ff66d8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    ));
    burstRing.rotation.x = Math.PI / 2;
    burstRing.position.y = 0.08;

    // 4) 반원형 3D 이퀄라이저 바 16개
    const eqGeo = new THREE.BoxGeometry(0.18, 1.0, 0.18);
    eqGeo.translate(0, 0.5, 0);
    const eqMatM = new THREE.MeshBasicMaterial({ color: '#ff38b8', transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const eqMatC = new THREE.MeshBasicMaterial({ color: '#42f0ff', transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const eqBars = Array.from({ length: 16 }, (_, i) => {
      const m = ctx.add(new THREE.Mesh(eqGeo, i % 2 === 0 ? eqMatM : eqMatC));
      const ang = lerp(-Math.PI * 0.78, -Math.PI * 0.22, i / 15);
      const rad = 3.25;
      m.position.set(Math.cos(ang) * rad, 0.02, Math.sin(ang) * rad - 0.35);
      return m;
    });

    // 5) 다이내믹 스포트라이트 빔 4개
    const beamGeo = new THREE.ConeGeometry(0.95, 5.4, 16, 1, true);
    beamGeo.translate(0, -2.7, 0);
    const beams = [
      { pos: [-2.8, 4.6, -1.6], col: '#42f0ff' },
      { pos: [2.8, 4.6, -1.6], col: '#ff38b8' },
      { pos: [-2.1, 4.6, 1.8], col: '#ff38b8' },
      { pos: [2.1, 4.6, 1.8], col: '#42f0ff' },
    ].map((b) => {
      const m = ctx.add(new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({
          color: b.col,
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ));
      m.position.set(...b.pos);
      return m;
    });

    // 6) 승자 드리프트 잔상 빛기둥 6개
    const ghostGeo = new THREE.CylinderGeometry(0.22, 0.32, 1.25, 10, 1, true);
    ghostGeo.translate(0, 0.625, 0);
    const ghosts = Array.from({ length: 6 }, (_, i) => ctx.add(new THREE.Mesh(
      ghostGeo,
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#ff38b8' : '#42f0ff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )));

    // 7) 2v2 팀원 슬라이드용 시안 네온 레일
    const rail = ctx.add(new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.08, 0.22),
      new THREE.MeshBasicMaterial({ color: '#42f0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    ));
    rail.position.set(-2.1, 0.18, -0.2);
    rail.rotation.z = -0.14;

    // 8) 패자용 네온 소용돌이 + 머리 위 어지럼 네온 별
    const vortexGroup = ctx.add(new THREE.Group());
    const vortexRings = [0, 1, 2].map((i) => {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.75 + i * 0.22, 0.028, 8, 32),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#ff38b8' : '#42f0ff',
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      r.rotation.x = Math.PI / 2;
      r.position.y = 0.25 + i * 0.42;
      vortexGroup.add(r);
      return r;
    });

    const starGeo = new THREE.OctahedronGeometry(0.085, 0);
    const starMatY = new THREE.MeshBasicMaterial({ color: '#ffe666' });
    const starMatC = new THREE.MeshBasicMaterial({ color: '#42f0ff' });
    const dizzyRings = ctx.losers.map(() => {
      const g = ctx.add(new THREE.Group());
      const stars = [0, 1, 2].map((k) => {
        const s = new THREE.Mesh(starGeo, k % 2 === 0 ? starMatY : starMatC);
        g.add(s);
        return s;
      });
      g.visible = false;
      return { g, stars };
    });

    // 9) 사이버 디지털 스파크 파티클 (60개)
    const SPARK_N = 60;
    const sparkSeeds = Array.from({ length: SPARK_N }, (_, i) => ({
      a: (i / SPARK_N) * Math.PI * 2,
      r: 0.9 + (i % 7) * 0.48,
      y0: (i * 0.41) % 2.8,
      vy: 0.9 + (i % 5) * 0.32,
      spin: (i % 2 === 0 ? 1 : -1) * (0.8 + (i % 4) * 0.35),
    }));
    const sparkPos = new Float32Array(SPARK_N * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkPts = ctx.add(new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        map: fxTex('star4'),
        color: '#88f4ff',
        size: 0.16,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ));
    sparkPts.frustumCulled = false;

    // 10) 2D 아케이드 / 신스웨이브 HUD 오버레이
    const safeWinner = escHtml(ctx.winnerName);
    const safeTeam = ctx.teammateName ? escHtml(ctx.teammateName) : '';
    const sc = Array.isArray(ctx.score) ? `${ctx.score[0]} - ${ctx.score[1]}` : '5 - 3';
    const eqBarsHtml = Array.from({ length: 8 }, () =>
      '<div class="mn-eqb" style="width:.75vh;height:18%;background:linear-gradient(0deg,#ff38b8,#42f0ff);border-radius:2px;box-shadow:0 0 8px rgba(66,240,255,.8);"></div>',
    ).join('');

    ctx.overlayEl.innerHTML = `
      <div class="mn-root" style="position:absolute;inset:0;font-family:'Black Han Sans','Pretendard',monospace,sans-serif;pointer-events:none;color:#ffffff;">
        <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.03) 0px,rgba(255,255,255,.03) 1px,transparent 1px,transparent 4px);opacity:.65;"></div>
        <div class="mn-hud" style="position:absolute;inset:0;opacity:0;">
          <div style="position:absolute;left:2.8vw;right:2.8vw;top:2.4vh;height:2px;background:linear-gradient(90deg,#42f0ff,transparent 35%,transparent 65%,#ff38b8);box-shadow:0 0 12px #42f0ff;"></div>
          <div style="position:absolute;left:2.8vw;right:2.8vw;bottom:2.4vh;height:2px;background:linear-gradient(90deg,#ff38b8,transparent 35%,transparent 65%,#42f0ff);box-shadow:0 0 12px #ff38b8;"></div>
          <div class="mn-eq-l" style="position:absolute;left:3.4vw;top:4.2vh;height:6.5vh;display:flex;align-items:flex-end;gap:.5vh;">${eqBarsHtml}</div>
          <div class="mn-eq-r" style="position:absolute;right:3.4vw;top:4.2vh;height:6.5vh;display:flex;align-items:flex-end;gap:.5vh;">${eqBarsHtml}</div>
        </div>
        <div class="mn-title" style="position:absolute;left:50%;top:4.2vh;transform:translateX(-50%) scale(0.9);opacity:0;text-align:center;">
          <div style="font-size:min(4.6vh,6.6vw);font-weight:900;letter-spacing:.12em;line-height:1;color:#ffffff;text-shadow:-3px 0 0 #ff38b8,3px 0 0 #42f0ff,0 0 22px rgba(255,56,184,.85);white-space:nowrap;">
            🌃 NEON FINALE
          </div>
          <div style="margin-top:.55vh;font-size:min(2.1vh,3.1vw);letter-spacing:.26em;color:#8cf6ff;text-shadow:0 0 12px #42f0ff;">
            네온 피날레 // SYNC 132 BPM
          </div>
        </div>
        <div class="mn-card" style="position:absolute;left:3.6vw;bottom:4.8vh;padding:1vh 2.2vh;background:linear-gradient(135deg,rgba(22,7,48,.86),rgba(58,14,96,.76));border-left:.5vh solid #42f0ff;border-right:.3vh solid #ff38b8;box-shadow:0 0 24px rgba(66,240,255,.32);transform:translateX(-24px);opacity:0;">
          <div style="font-size:min(2.5vh,3.8vw);font-weight:900;letter-spacing:.08em;color:#ffffff;text-shadow:0 0 10px #ff38b8;white-space:nowrap;">
            WINNER // ${safeWinner}
          </div>
          <div style="margin-top:.3vh;font-size:min(1.75vh,2.7vw);letter-spacing:.14em;color:#7ef4ff;white-space:nowrap;">
            SCORE ${sc}${safeTeam ? ` &nbsp;|&nbsp; DUO // ${safeTeam}` : ''}
          </div>
        </div>
        <div class="mn-flash" style="position:absolute;inset:0;background:radial-gradient(circle,rgba(66,240,255,.85),rgba(255,56,184,.72));opacity:0;"></div>
      </div>
    `;
    const elHud = ctx.overlayEl.querySelector('.mn-hud');
    const elTitle = ctx.overlayEl.querySelector('.mn-title');
    const elCard = ctx.overlayEl.querySelector('.mn-card');
    const elFlash = ctx.overlayEl.querySelector('.mn-flash');
    const eqDomL = Array.from(ctx.overlayEl.querySelectorAll('.mn-eq-l .mn-eqb'));
    const eqDomR = Array.from(ctx.overlayEl.querySelectorAll('.mn-eq-r .mn-eqb'));

    // 🌃 짝 탁구채(네온 키타)면 진짜로 메고 연주, 비트 드롭마다 음표가 뿜어져 나옴 (docs/dev/paddle-myth.md)
    const keytar = ctx.winner.paddleModel?.userData.pair === 'neon';
    let notes = null; const NOTE_N = 22, notePos = new Float32Array(NOTE_N * 3), noteAt = new THREE.Vector3(); let noteDrop = -1;
    if (keytar) { const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(notePos, 3)); notes = ctx.add(new THREE.Points(ng, new THREE.PointsMaterial({ map: fxTex('note2'), color: '#ff7ad0', size: 0.2, transparent: true, depthWrite: false }))); notes.visible = false; notes.frustumCulled = false; }
    const playKt = (t) => { const k = keytarVictory(ctx.winner, t); ctx.winner.arm.rotation.order = 'YXZ'; return { armPos: k.armPos, armRot: k.armRot, leftHand: k.left, hidePaddle: false }; };
    const tickNotes = (t) => {
      const i = t >= 4 ? 1 : t >= 2.8 ? 0 : -1, s = i < 0 ? 1 : (t - [2.8, 4][i]) / 1.15; notes.visible = s < 1; if (i !== noteDrop) { noteDrop = i; ctx.winner.group.updateMatrixWorld(true); ctx.winner.paddleModel.getWorldPosition(noteAt); } if (s >= 1) return;
      for (let n = 0; n < NOTE_N; n++) { const a = n * 2.4, r = (0.25 + 0.95 * easeOut(s)) * (0.5 + 0.5 * ((n * 7) % 11) / 10); notePos[n * 3] = noteAt.x + Math.cos(a) * r; notePos[n * 3 + 1] = noteAt.y + 0.1 + 0.8 * s * (0.4 + ((n * 5) % 7) / 7) + 0.04 * Math.sin(t * 9 + n); notePos[n * 3 + 2] = noteAt.z + Math.sin(a) * r * 0.6; }
      notes.geometry.attributes.position.needsUpdate = true; notes.material.opacity = 1 - s * s; notes.material.color.set(i ? '#5fe6ff' : '#ff7ad0');
    };

    return {
      tick(t) {
        // 132 BPM 비트 펄스 (2.2 beats/sec)
        const beatPhase = (t * 2.2) % 1;
        const beatKick = Math.pow(1 - beatPhase, 3.0);
        const dropK = easeOut(lin(t, 2.75, 3.1));
        const dropSpike = spike(t, 2.8, 0.03, 0.35, 1);
        const finSpike = spike(t, 4.0, 0.03, 0.38, 1);

        // ── 1. 승자 유연 바디 모션: 극적인 S-커브 드리프트 린 → 2.8초 탄성 180° 스핀 & 쿨 백아치 지목 + 132BPM 바운스! ──
        if (t < 2.7) {
          const [wx, wz] = winnerDriftPos(t);
          const [nx, nz] = winnerDriftPos(Math.min(2.65, t + 0.05));
          const dx = nx - wx;
          const dz = nz - wz;
          const heading = Math.atan2(-dx, -dz);
          const lean = clamp(dx * 5.8, -0.55, 0.55);
          ctx.poseChar(ctx.winner, {
            pos: [wx, 0.06 + Math.abs(Math.sin(t * 14)) * 0.04, wz],
            rotY: heading,
            hipRoll: -lean * 0.42,
            bend: {
              fwd: 0.36,
              side: lean,
              twist: -lean * 0.55,
              squash: 0.91 - beatKick * 0.04,
              gaze: 0.75,
            },
            headRot: [-0.12, lean * 0.4, -lean * 0.25],
            leftHand: [-0.34, 0.25, 0.24],
            hidePaddle: true,
            ...(keytar && playKt(t)),
          });
        } else {
          const spinK = easeOut(lin(t, 2.7, 3.08));
          const dropSpring = spring(t, 2.82, 22, 6.2);
          const finSpring = spring(t, 4.0, 18, 6.0);
          const duoShift = ctx.teammate ? 0.42 * easeOut(lin(t, 3.95, 4.45)) : 0;
          const duoAngle = ctx.teammate ? -0.34 * easeOut(lin(t, 3.95, 4.45)) : 0;
          const groove = beatKick * 0.065;
          const sideSway = 0.16 + Math.sin(t * 4.4) * 0.06;

          ctx.poseChar(ctx.winner, {
            pos: [duoShift, groove, 0],
            rotY: Math.PI + (1 - spinK) * Math.PI * 2 + duoAngle,
            hipRoll: -sideSway * 0.4,
            bend: {
              fwd: -0.22 - dropSpring * 0.18 - finSpring * 0.1,
              side: sideSway,
              twist: -0.35 + dropSpring * 0.25,
              squash: clamp(1.02 - beatKick * 0.09 + dropSpring * 0.14, 0.84, 1.18),
              gaze: 0.95,
            },
            headRot: [
              -0.08 + beatKick * 0.14,
              0.24 - duoAngle * 0.5,
              -0.14 + Math.sin(t * 4.4) * 0.05,
            ],
            // 쿨하게 카메라를 지목하는 왼손 포즈
            leftHand: [-0.18, 0.44 + groove * 0.8, 0.48],
            hidePaddle: true,
            ...(keytar && playKt(t)),
          });
        }
        if (keytar) tickNotes(t);

        // ── 2. 드리프트 잔상 트레일 (0~2.85s) ──
        const trailFade = 1 - smoothstep(lin(t, 2.55, 2.95));
        ghosts.forEach((gm, i) => {
          const dtBack = (i + 1) * 0.095;
          const gt = t - dtBack;
          if (gt <= 0 || trailFade <= 0.01) {
            gm.visible = false;
            return;
          }
          gm.visible = true;
          const [gx, gz] = winnerDriftPos(gt);
          gm.position.set(gx, 0.04, gz);
          gm.scale.set(1 - i * 0.07, 1 - i * 0.05, 1 - i * 0.07);
          gm.material.opacity = (0.42 - i * 0.055) * trailFade;
        });

        // ── 3. 2v2 팀원 시안 네온 레일 슬라이드 합류 → 백투백 듀오 스탠스 (t >= 4.0) ──
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.55));
          const lockSpring = spring(t, 4.52, 20, 6.2);
          const railVis = smoothstep(lin(t, 3.85, 4.05)) * (1 - smoothstep(lin(t, 4.65, 5.15)));
          rail.material.opacity = 0.85 * railVis;
          const slideLean = lerp(-0.46, -0.16, jk);
          ctx.poseChar(ctx.teammate, {
            visible: t >= 3.98,
            pos: [lerp(-3.3, -0.52, jk), lerp(0.45, 0, jk) + beatKick * 0.05, lerp(-0.35, -0.12, jk)],
            rotY: Math.PI + 0.48,
            hipRoll: -slideLean * 0.38,
            bend: {
              fwd: lerp(0.32, -0.18, jk) - lockSpring * 0.14,
              side: slideLean,
              twist: lerp(-0.3, 0.32, jk) + lockSpring * 0.18,
              squash: clamp(lerp(0.86, 1.0, jk) - beatKick * 0.08 + lockSpring * 0.1, 0.8, 1.15),
              gaze: 0.95,
            },
            headRot: [-0.06 + beatKick * 0.12, -0.26, 0.14],
            leftHand: [-0.28, 0.42 + beatKick * 0.08, 0.42],
            hidePaddle: true,
          });
        } else {
          rail.material.opacity = 0;
        }

        // ── 4. 패자 반응 (ALL ctx.losers): 네온 볼텍스 허리 꺾임 회전 → 튕겨나와 비틀비틀 어지럼 스웨이! ──
        const vortexOn = smoothstep(lin(t, 0.35, 0.7)) * (1 - smoothstep(lin(t, 2.75, 3.1)));
        vortexGroup.position.set(0, 0, -1.35);
        vortexGroup.rotation.y = t * 5.8;
        vortexRings.forEach((vr, i) => {
          vr.material.opacity = vortexOn * (0.72 - i * 0.14);
          vr.scale.setScalar(0.85 + 0.25 * Math.sin(t * 7 + i));
        });

        ctx.losers.forEach((loser, i) => {
          const sideSign = ctx.losers.length > 1 ? (i === 0 ? -1 : 1) : 1;
          const endX = ctx.losers.length > 1 ? sideSign * 1.48 : 1.52;
          const endZ = -1.48;

          if (t < 2.8) {
            const pull = easeInOut(lin(t, 0.25, 0.9));
            const orbAng = t * 5.6 + i * Math.PI;
            const orbR = lerp(0.85, 0.48, pull);
            const lx = Math.cos(orbAng) * orbR * pull + (1 - pull) * endX;
            const lz = -1.35 + Math.sin(orbAng) * orbR * pull;
            const ly = (0.18 + Math.abs(Math.sin(t * 9.5 + i)) * 0.32) * pull;
            ctx.poseChar(loser, {
              pos: [lx, ly, lz],
              rotY: t * 14.5 + i * 2.1,
              bend: {
                fwd: Math.sin(t * 12 + i) * 0.35 * pull,
                side: Math.cos(t * 11 + i) * 0.52 * pull,
                twist: Math.sin(t * 14 + i) * 0.4 * pull,
                squash: 1 + 0.18 * pull,
                gaze: 0.1,
              },
              headRot: [Math.sin(t * 15) * 0.3, 0, Math.cos(t * 13) * 0.35],
              leftHand: [-0.42, 0.55 + Math.sin(t * 16 + i) * 0.18, 0.2],
              hidePaddle: true,
            });
            dizzyRings[i].g.visible = false;
          } else {
            const eject = easeOut(lin(t, 2.8, 3.25));
            const thudSpring = spring(t, 3.25, 16, 5.5);
            const hop = Math.sin(eject * Math.PI) * 0.55;
            const wobSide = Math.sin(t * 3.8 + i * 1.7) * 0.38;
            const wobFwd = 0.18 + Math.cos(t * 3.2 + i * 1.7) * 0.22;
            const lx = lerp(sideSign * 0.35, endX, eject);
            ctx.poseChar(loser, {
              pos: [lx, hop, endZ],
              rotY: Math.PI - sideSign * 0.25 + Math.sin(t * 2.6 + i) * 0.32,
              hipRoll: -wobSide * 0.35,
              bend: {
                fwd: wobFwd + thudSpring * 0.16,
                side: wobSide,
                twist: Math.sin(t * 2.9 + i) * 0.25,
                squash: clamp(0.92 - thudSpring * 0.16 + Math.sin(t * 3.8) * 0.05, 0.75, 1.1),
                gaze: 0.2,
              },
              headRot: [
                0.15 + Math.sin(t * 4.2 + i) * 0.22,
                Math.sin(t * 3.4 + i) * 0.35,
                Math.cos(t * 3.8 + i) * 0.28,
              ],
              leftHand: [-0.3, 0.22 + Math.sin(t * 5.2 + i) * 0.15, 0.25],
              hidePaddle: true,
            });
            const dz = dizzyRings[i];
            dz.g.visible = t >= 3.05;
            dz.g.position.set(lx, 1.46 + hop * 0.5 + Math.sin(t * 4.5) * 0.04, endZ);
            dz.stars.forEach((st, k) => {
              const sa = t * 4.8 + (k / 3) * Math.PI * 2 + i;
              st.position.set(Math.cos(sa) * 0.34, Math.sin(sa * 2) * 0.05, Math.sin(sa) * 0.34);
              st.rotation.set(t * 3, t * 4, 0);
            });
          }
        });

        // ── 5. 네온 그리드 · 이퀄라이저 · 홀로그램 링 · 스포트라이트 ──
        floorRing.rotation.z = t * 1.8;
        floorRing.scale.setScalar(1.0 + beatKick * 0.12 + dropSpike * 0.45 + finSpike * 0.5);

        tiltRing1.rotation.set(0.65 + t * 0.9, t * 1.5, 0.3);
        tiltRing1.scale.setScalar(0.85 + 0.35 * dropK + beatKick * 0.12);
        tiltRing2.rotation.set(-0.55 - t * 0.7, -t * 1.2, -0.4);
        tiltRing2.scale.setScalar(0.75 + 0.45 * easeOut(lin(t, 3.8, 4.4)) + beatKick * 0.1);

        const b1 = lin(t, 2.8, 3.45);
        const b2 = lin(t, 4.0, 4.75);
        const bActive = b2 > 0 && b2 < 1 ? b2 : (b1 > 0 && b1 < 1 ? b1 : 0);
        burstRing.visible = bActive > 0.01 && bActive < 0.99;
        if (burstRing.visible) {
          burstRing.scale.setScalar(0.7 + easeOut(bActive) * 3.8);
          burstRing.material.opacity = (1 - bActive) * 0.9;
        }

        const eqEnergy = t >= 2.8 ? 1.35 : 0.75;
        eqBars.forEach((bar, i) => {
          const wave = 0.5 + 0.5 * Math.sin(t * 7.5 + i * 0.65);
          bar.scale.y = 0.35 + (wave * 1.35 + beatKick * 0.95) * eqEnergy;
        });

        beams.forEach((bm, i) => {
          const s = i % 2 === 0 ? 1 : -1;
          const sweep = (1 - dropK) * Math.sin(t * 2.8 + i * 1.4) * 0.45;
          bm.rotation.set(0.22 * (i < 2 ? 1 : -1), 0, s * (0.42 + sweep));
          bm.material.opacity = 0.13 + beatKick * 0.08 + dropSpike * 0.18;
        });

        const speedMul = t >= 2.8 ? 1.65 : 1.0;
        for (let i = 0; i < SPARK_N; i++) {
          const s = sparkSeeds[i];
          const a = s.a + t * s.spin * speedMul;
          const y = ((s.y0 + t * s.vy * speedMul) % 3.0) + 0.05;
          sparkPos[i * 3] = Math.cos(a) * s.r;
          sparkPos[i * 3 + 1] = y;
          sparkPos[i * 3 + 2] = Math.sin(a) * s.r;
        }
        sparkGeo.attributes.position.needsUpdate = true;

        // ── 6. 뮤직비디오 카메라 (ctx.camKeys + 강렬한 fovKick + 리듬 바운스) ──
        const beatFov = (!ctx.reducedMotion && t >= 2.8) ? -beatKick * 2.1 : 0;
        const kFov = fovKick(t, 2.8, -9.5, 0.36, ctx.reducedMotion)
          + fovKick(t, 4.0, -7.5, 0.34, ctx.reducedMotion)
          + beatFov;
        ctx.camKeys(NEON_CAM_KEYS, t, { drift: 0.05, fovOffset: kFov });
        if (dropSpike > 0.02) ctx.shake(dropSpike * 0.15, t);
        if (finSpike > 0.02) ctx.shake(finSpike * 0.1, t);

        // ── 7. 2D 신스웨이브 HUD 애니메이션 ──
        elHud.style.opacity = easeOut(lin(t, 0.1, 0.45)).toFixed(3);
        const titleIn = easeOutBack(lin(t, 0.25, 0.75));
        elTitle.style.opacity = clamp(titleIn, 0, 1).toFixed(3);
        elTitle.style.transform = `translateX(-50%) scale(${(0.84 + 0.16 * titleIn + beatKick * 0.03).toFixed(3)})`;

        const cardIn = easeOut(lin(t, 0.5, 1.0));
        elCard.style.opacity = cardIn.toFixed(3);
        elCard.style.transform = `translateX(${((1 - cardIn) * -24).toFixed(1)}px)`;

        for (let i = 0; i < 8; i++) {
          const hL = Math.round(clamp(18 + 62 * (0.5 + 0.5 * Math.sin(t * 9.2 + i * 0.8)) + beatKick * 22, 14, 100));
          const hR = Math.round(clamp(18 + 62 * (0.5 + 0.5 * Math.cos(t * 8.8 + i * 0.75)) + beatKick * 22, 14, 100));
          eqDomL[i].style.height = `${hL}%`;
          eqDomR[i].style.height = `${hR}%`;
        }

        const flAmp = ctx.reducedMotion ? 0.14 : 0.62;
        elFlash.style.opacity = Math.max(
          spike(t, 2.8, 0.02, 0.22, flAmp),
          spike(t, 4.0, 0.02, 0.2, flAmp * 0.8),
        ).toFixed(3);

        // ── 8. 스튜디오 신스웨이브 미니 트랙 (132 BPM 베이스 + 킥 + 라이저 + 2.8초 MASSIVE 비트 드롭 + 아르페지오!) ──
        ctx.audio.once('neon_intro', () => {
          if (!keytar) { // 키타를 들었으면 진짜 곡이 나옴(mythKeytar.js keytarVictory)
            // 132 BPM 드라이빙 8비트 신스 베이스라인 (0~1.8초)
            ctx.audio.melody(
              [
                [0.0, 82.41, 0.19], [0.227, 82.41, 0.19], [0.454, 82.41, 0.19], [0.681, 98.0, 0.19],
                [0.909, 98.0, 0.19], [1.136, 110.0, 0.19], [1.363, 110.0, 0.19], [1.59, 123.47, 0.19],
              ],
              { voice: 'synth', type: 'sawtooth', detuneCents: 10, filterStart: 1500, filterEnd: 360, gain: 0.14, wet: 0.35 },
            );
            playKick(ctx.audio, 0.0, 0.28);
            playKick(ctx.audio, 0.454, 0.28);
            playKick(ctx.audio, 0.909, 0.28);
            playKick(ctx.audio, 1.363, 0.3);
          }
          ctx.audio.burst({ f0: 500, f1: 2800, q: 1.4, type: 'bandpass', dur: 0.32, gain: 0.2, pan: -0.35, wet: 0.45 });
        });
        if (t >= 1.65) {
          ctx.audio.once('neon_riser', () => {
            // 스네어 롤 + 필터 라이저 스윕 → 2.8초 드롭 빌드업!
            if (!keytar) ctx.audio.synth({
              freq: 164.81, freqEnd: 987.77, type: 'sawtooth', detuneCents: 14,
              filterStart: 600, filterEnd: 4600, q: 2.4, dur: 1.12, gain: 0.12, attack: 0.08, wet: 0.6,
            });
            ctx.audio.burst({ f0: 360, f1: 5800, q: 2.0, type: 'bandpass', dur: 1.08, gain: 0.26, start: 0.04, wet: 0.5 });
            for (let i = 0; i < 6; i++) {
              ctx.audio.tick({ freq: 2400 + i * 320, q: 2.6, dur: 0.014, gain: 0.24, start: 0.2 + i * 0.14, pan: (i % 2 ? 0.3 : -0.3) });
            }
          });
        }
        if (t >= 2.8) {
          ctx.audio.once('neon_drop', () => {
            // MASSIVE EDM 비트 드롭!
            ctx.audio.impact({ subFreq: 46, punch: 0.85, crackleCount: 14, filterFreq: 2600, wet: 0.52 });
            if (!keytar) playSupersawChord(ctx.audio, [164.81, 246.94, 329.63, 392.0, 493.88], 1.15, 0.18);
            if (!keytar) playCyberArp(ctx.audio, 0.06);
            if (!keytar) playKick(ctx.audio, 0.454, 0.32);
            if (!keytar) playKick(ctx.audio, 0.909, 0.32);
          });
        }
        if (t >= 4.0) {
          ctx.audio.once('neon_finale', () => {
            ctx.audio.impact({ subFreq: 52, punch: 0.72, crackleCount: 10, filterFreq: 2400, wet: 0.55 });
            if (!keytar) playSupersawChord(ctx.audio, [130.81, 196.0, 246.94, 329.63, 493.88], 1.55, 0.19);
            if (!keytar) playCyberArp(ctx.audio, 0.08);
            if (!keytar) playKick(ctx.audio, 0.454, 0.3);
            if (!keytar) playKick(ctx.audio, 0.909, 0.3);
          });
        }
      },
      clear() { if (keytar) stopKeytar(0.15); },
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 연출: 발밑 네온 그리드 + 이퀄라이저 바 12개 + 132BPM 유연 바운스 & 스튜디오 신스 드롭
    const hold = plazaPair(ctx, 'neon', KEYTAR_GRIP); // 🌃 손에 든 탁구채를 악기처럼 연주 (미드나이트 132면 건반 소리까지)
    const gridTex = makeNeonGridTex();
    const pad = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 36),
      new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0.85, depthWrite: false }),
    ));
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.035;

    const ringC = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.032, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#42f0ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
    ));
    ringC.rotation.x = Math.PI / 2;
    ringC.position.y = 0.08;

    const ringM = ctx.add(new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.028, 8, 32),
      new THREE.MeshBasicMaterial({ color: '#ff38b8', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    ));
    ringM.position.y = 0.72;

    const barGeo = new THREE.BoxGeometry(0.08, 0.75, 0.08);
    barGeo.translate(0, 0.375, 0);
    const matC = new THREE.MeshBasicMaterial({ color: '#42f0ff', transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const matM = new THREE.MeshBasicMaterial({ color: '#ff38b8', transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false });
    const bars = Array.from({ length: 12 }, (_, i) => {
      const m = ctx.add(new THREE.Mesh(barGeo, i % 2 === 0 ? matM : matC));
      const a = (i / 12) * Math.PI * 2;
      m.position.set(Math.cos(a) * 1.02, 0.04, Math.sin(a) * 1.02);
      return m;
    });

    return {
      tick(t) {
        const env = smoothstep(lin(t, 0, 0.3)) * (1 - smoothstep(lin(t, ctx.len - 0.35, ctx.len)));
        const beat = Math.pow(1 - ((t * 2.2) % 1), 3.0);

        pad.rotation.z = t * 1.1;
        pad.material.opacity = 0.85 * env;

        ringC.rotation.z = -t * 2.6;
        ringC.scale.setScalar((0.92 + beat * 0.15) * env);
        ringC.material.opacity = 0.9 * env;

        ringM.rotation.set(0.55 + t * 2.2, t * 2.8, 0.25);
        ringM.scale.setScalar((0.9 + beat * 0.14) * env);
        ringM.material.opacity = 0.85 * env;

        bars.forEach((b, i) => {
          const w = 0.3 + 0.7 * Math.abs(Math.sin(t * 7.2 + i * 0.7));
          b.scale.set(1, Math.max(0.01, (w + beat * 0.55) * env), 1);
        });

        // 제자리 132BPM 유연 신스 바운스 & 쿨 지목 포즈 (group.position / rotY 건드리지 않음)
        const side = Math.sin(t * 4.4) * 0.22 * env;
        ctx.poseChar(ctx.char, {
          bodyPos: [0, beat * 0.07 * env, 0],
          hipRoll: -side * 0.4,
          bend: {
            fwd: -0.16 * env,
            side,
            twist: -0.24 * env + Math.sin(t * 4.4) * 0.12 * env,
            squash: 1 - beat * 0.1 * env,
            gaze: 0.95,
          },
          headRot: [(-0.06 + beat * 0.15) * env, 0.16 * env, -side * 0.45],
          leftHand: [-0.2, 0.42 * env + beat * 0.08 * env, 0.44 * env],
          hidePaddle: !hold,
        });
        if (hold) hold.at(t, keytarPlaza(hold.c, t, hold.pair && !!ctx.audioCtx), 0.25);

        ctx.audio.once('plaza_neon_open', () => {
          playKick(ctx.audio, 0, 0.26);
          ctx.audio.melody(
            [[0, 82.41, 0.2], [0.227, 82.41, 0.2], [0.454, 98.0, 0.2], [0.681, 110.0, 0.2]],
            { voice: 'synth', type: 'sawtooth', detuneCents: 10, filterStart: 1400, filterEnd: 400, gain: 0.12, wet: 0.35 },
          );
          ctx.audio.burst({ f0: 500, f1: 3600, q: 1.8, type: 'bandpass', dur: 0.55, gain: 0.18, start: 0.75, wet: 0.45 });
        });
        if (t >= 1.35) {
          ctx.audio.once('plaza_neon_drop', () => {
            ctx.audio.impact({ subFreq: 48, punch: 0.68, crackleCount: 10, filterFreq: 2400, wet: 0.5 });
            if (hold?.pair) return; // 키타를 들었으면 그 건반에서 소리가 남
            playSupersawChord(ctx.audio, [164.81, 246.94, 329.63, 493.88], 1.1, 0.16);
            playCyberArp(ctx.audio, 0.05);
          });
        }
      },
      clear() { hold?.off(); },
    };
  },
};

export default neon;
