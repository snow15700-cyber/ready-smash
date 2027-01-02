// 🎣 신화 감정표현 5: 고양이 떼 앙코르! (myth_fishing)
// '고양이 토스 !'의 사랑스러운 승리 에필로그 — 햇살 가득한 파스텔 항구 부두에서
// 유연한 허리 바운스·인사 모션, 실제 고양이 녹음 울음(playMeow) + 항구 마림바/스틸드럼 스튜디오 사운드로
// 치즈·삼색·고등어 고양이 떼 & 아기 고등어들과 기념 폴라로이드 앙코르!
import * as THREE from 'three';
import {
  clamp, lerp, lin, smoothstep, easeOut, easeInOut, easeOutBack, spike,
  spring, bump, evalKeys, fovKick,
} from './stage.js';
import { fxTex } from '../fx.js';
import { canvasTex, shared } from '../util.js';
import { makeCat, setCatWear } from '../games/cats/models.js';
import { makeModel, OUTLINE } from '../games/fishing/models.js';

// 공용 OUTLINE 셰이더가 컷신 종료 시 disposeObject에 의해 해제되지 않도록 보호
shared(OUTLINE);

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 절차적 텍스처 & 소품 빌더 ──
function makeOceanTex() {
  return canvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 18, m, m, m);
    gr.addColorStop(0, 'rgba(96,232,250,0.96)');
    gr.addColorStop(0.45, 'rgba(46,188,230,0.9)');
    gr.addColorStop(0.78, 'rgba(22,132,192,0.58)');
    gr.addColorStop(1, 'rgba(18,96,156,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);

    g.lineCap = 'round';
    for (let r = 46; r < 238; r += 34) {
      g.strokeStyle = r % 68 === 12 ? 'rgba(255,255,255,0.55)' : 'rgba(210,252,255,0.36)';
      g.lineWidth = r % 68 === 12 ? 4.5 : 3;
      g.beginPath();
      g.arc(m, m, r, (r * 0.03) % 6.28, ((r * 0.03) % 6.28) + Math.PI * 1.15);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 42; i++) {
      const a = i * 2.399;
      const rad = 40 + ((i * 37) % 185);
      const sx = m + Math.cos(a) * rad;
      const sy = m + Math.sin(a) * rad;
      const sz = 2 + (i % 4);
      g.beginPath();
      g.arc(sx, sy, sz, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeWoodTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9a166';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      g.fillStyle = y % 16 === 0 ? 'rgba(150,92,42,0.16)' : 'rgba(255,232,196,0.14)';
      g.fillRect(0, y, w, 4);
    }
    g.strokeStyle = 'rgba(115,68,30,0.28)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const yy = (i + 0.5) * (h / 9);
      g.beginPath();
      g.moveTo(0, yy);
      g.bezierCurveTo(w * 0.3, yy + 4, w * 0.7, yy - 4, w, yy);
      g.stroke();
    }
  });
}

function makeHeartTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createRadialGradient(64, 58, 6, 64, 64, 56);
    gr.addColorStop(0, '#fff5f8');
    gr.addColorStop(0.45, '#ff8eb8');
    gr.addColorStop(1, '#ff5294');
    g.fillStyle = gr;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(64, 106);
    g.bezierCurveTo(18, 76, 12, 34, 38, 22);
    g.bezierCurveTo(54, 15, 64, 28, 64, 38);
    g.bezierCurveTo(64, 28, 74, 15, 90, 22);
    g.bezierCurveTo(116, 34, 110, 76, 64, 106);
    g.closePath();
    g.fill();
    g.stroke();
  });
}

function makeSighCloudTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#9cc4e8';
    g.strokeStyle = '#3b648f';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(42, 62, 22, 0, Math.PI * 2);
    g.arc(66, 52, 26, 0, Math.PI * 2);
    g.arc(90, 64, 20, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = '#5da4e8';
    g.lineWidth = 5;
    g.lineCap = 'round';
    for (const [rx, ry] of [[42, 90], [64, 94], [86, 88]]) {
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx - 4, ry + 14);
      g.stroke();
    }
  });
}

function buildHarborPier() {
  const g = new THREE.Group();
  const woodTex = makeWoodTex();
  const plankMat = new THREE.MeshLambertMaterial({ map: woodTex, color: '#f3c794' });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: '#8f5b34' });
  const ropeMat = new THREE.MeshLambertMaterial({ color: '#f4e3be' });

  const beamGeo = new THREE.BoxGeometry(5.6, 0.12, 0.2);
  for (const bz of [-1.2, 1.15]) {
    const beam = new THREE.Mesh(beamGeo, darkWoodMat);
    beam.position.set(0.35, -0.07, bz);
    g.add(beam);
  }

  const plankGeo = new THREE.BoxGeometry(0.46, 0.08, 3.1);
  for (let i = 0; i < 11; i++) {
    const px = -2.2 + i * 0.51;
    const p = new THREE.Mesh(plankGeo, plankMat);
    p.position.set(px, -0.04 + ((i % 3) - 1) * 0.004, -0.02);
    g.add(p);
  }

  const postGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.92, 12);
  const capGeo = new THREE.CylinderGeometry(0.15, 0.14, 0.08, 12);
  const ropeGeo = new THREE.TorusGeometry(0.16, 0.032, 8, 18);
  ropeGeo.rotateX(Math.PI / 2);
  for (const [bx, bz] of [[-2.35, 1.32], [-2.35, -1.35], [2.95, 1.32], [2.95, -1.35]]) {
    const post = new THREE.Mesh(postGeo, darkWoodMat);
    post.position.set(bx, 0.22, bz);
    g.add(post);
    const cap = new THREE.Mesh(capGeo, plankMat);
    cap.position.set(bx, 0.7, bz);
    g.add(cap);
    for (let k = 0; k < 2; k++) {
      const rp = new THREE.Mesh(ropeGeo, ropeMat);
      rp.position.set(bx, 0.44 + k * 0.065, bz);
      g.add(rp);
    }
  }

  const bobber = new THREE.Group();
  const bTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#ff4e46' }),
  );
  const bBot = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#ffffff' }),
  );
  const bPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8),
    new THREE.MeshLambertMaterial({ color: '#fff8d0' }),
  );
  bPin.position.y = 0.18;
  bobber.add(bTop, bBot, bPin);
  bobber.position.set(-1.55, -0.02, 2.05);
  g.add(bobber);

  return { group: g, bobber };
}

function buildGoldenTreat() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd94a',
    emissive: '#ff9d1c',
    emissiveIntensity: 0.48,
    roughness: 0.22,
    metalness: 0.55,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), goldMat);
  body.scale.set(1.55, 0.72, 0.52);
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.16, 4), goldMat);
  tail.rotation.z = -Math.PI / 2;
  tail.position.set(-0.24, 0, 0);
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 4), goldMat);
  fin.position.set(0.02, 0.11, 0);
  fin.rotation.z = 0.3;
  g.add(fin);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#24182a' });
  const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  for (const sz of [-0.068, 0.068]) {
    const e = new THREE.Mesh(eyeGeo, eyeMat);
    e.position.set(0.11, 0.025, sz);
    g.add(e);
  }
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fxTex('star4'),
    color: '#fff4a8',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  aura.scale.setScalar(0.65);
  g.add(aura);
  return { group: g, aura };
}

// ── 유연 바디 키프레임 & 카메라 키프레임 ──
const WINNER_KEYS = [
  { t: 0.0, fwd: 0.25, side: 0.0, twist: -0.15, squash: 0.82, gaze: 0.85, headX: 0.05, headY: 0, headZ: 0 },
  { t: 0.28, how: 'out', fwd: -0.18, side: 0.12, twist: 0.1, squash: 1.18, gaze: 0.9, headX: -0.12, headY: 0.08, headZ: -0.08 },
  { t: 0.56, how: 'in', fwd: 0.22, side: -0.08, twist: 0.0, squash: 0.84, gaze: 0.95, headX: 0.06, headY: 0, headZ: 0.06 },
  { t: 1.15, how: 'back', fwd: -0.12, side: 0.2, twist: 0.22, squash: 1.05, gaze: 1.0, headX: -0.06, headY: -0.1, headZ: -0.14 },
  { t: 2.05, how: 'io', fwd: 0.44, side: -0.16, twist: -0.18, squash: 0.88, gaze: 0.85, headX: 0.18, headY: 0.16, headZ: 0.12 },
  { t: 3.15, how: 'io', fwd: 0.38, side: 0.18, twist: 0.16, squash: 0.9, gaze: 0.9, headX: 0.14, headY: -0.18, headZ: -0.1 },
  { t: 3.65, how: 'back', fwd: 0.12, side: -0.22, twist: 0.1, squash: 1.06, gaze: 1.0, headX: -0.05, headY: 0.08, headZ: -0.2 },
  { t: 6.0, how: 'io', fwd: 0.15, side: -0.18, twist: 0.08, squash: 1.0, gaze: 1.0, headX: -0.04, headY: 0.06, headZ: -0.18 },
];

const CAM_KEYS = [
  { t: 0.0, pos: [2.65, 2.05, 3.85], look: [0.2, 0.8, 0.0], fov: 48, roll: 0.02 },
  { t: 1.2, how: 'io', pos: [0.45, 1.38, 3.12], look: [0.05, 0.86, 0.1], fov: 43, roll: 0 },
  { t: 2.35, how: 'io', pos: [-0.92, 1.22, 2.86], look: [0.18, 0.8, 0.08], fov: 41, roll: -0.02 },
  { t: 3.55, how: 'io', pos: [-0.45, 1.28, 3.05], look: [0.2, 0.82, 0.05], fov: 42, roll: 0 },
  { t: 4.35, how: 'back', pos: [0.32, 1.34, 3.72], look: [0.35, 0.84, 0.0], fov: 42, roll: 0 },
  { t: 6.0, how: 'io', pos: [0.44, 1.36, 3.68], look: [0.35, 0.84, 0.0], fov: 41, roll: 0 },
];

// ── 스튜디오 오디오 헬퍼: 물방울 팝 & 항구 스틸드럼/마림바 ──
function playBubblePop(audio, pitch = 1.0, pan = 0, vol = 0.18) {
  audio.mode({ freq: 520 * pitch, amp: vol, decay: 0.11, glide: -0.45, pan, wet: 0.45 });
  audio.burst({ f0: 1400 * pitch, f1: 3200 * pitch, q: 2.6, type: 'bandpass', dur: 0.07, gain: vol * 0.45, pan, wet: 0.4 });
}

export const fishing = {
  id: 'myth_fishing',
  name: '고양이 떼 앙코르!',
  emo: '🎣',
  theme: 'fishing',
  len: 6.0,
  plazaLen: 4.0,
  joinAt: 4.0,
  palette: ['#0a3052', '#38d2e8', '#e6fbff'],

  playVictory(ctx) {
    // 1) 화사한 파스텔 항구 햇살 조명
    ctx.setLight({
      sky: new THREE.Color('#e2faff'),
      ground: new THREE.Color('#3ab8d8'),
      hi: 1.85,
      sun: new THREE.Color('#fff4cc'),
      si: 2.5,
      sunPos: new THREE.Vector3(-2.6, 5.2, 4.4),
      sunAt: new THREE.Vector3(0.2, 0.7, 0),
    });

    // 2) 반짝이는 아쿠아 바다 원판
    const oceanTex = makeOceanTex();
    const ocean = ctx.add(new THREE.Mesh(
      new THREE.CircleGeometry(6.2, 44),
      new THREE.MeshBasicMaterial({ map: oceanTex, transparent: true, depthWrite: false }),
    ));
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0.2, -0.09, 0.2);

    // 3) 나무 부두 + 볼라드 + 낚시 찌
    const pier = buildHarborPier();
    ctx.add(pier.group);

    // 4) 귀여운 고양이 떼 3마리 (치즈 + 삼색이 + 고등어)
    const cheeseCat = ctx.add(makeCat('cheese'));
    setCatWear(cheeseCat, { bell: true });
    const calicoCat = ctx.add(makeCat('calico'));
    setCatWear(calicoCat, { ribbon: true });
    const tabbyCat = ctx.add(makeCat('mackerel'));
    setCatWear(tabbyCat, { bell: true });

    // 5) 폴짝 뛰노는 아기 고등어 4마리
    const fishes = [0, 1, 2, 3].map(() => ctx.add(makeModel('mackerel')));

    // 6) 황금 생선 간식
    const treat = buildGoldenTreat();
    ctx.add(treat.group);

    // 7) 반짝 물방울 알갱이 (48개, t 기반 완전 결정적)
    const BUB_N = 48;
    const bubSeeds = Array.from({ length: BUB_N }, (_, i) => ({
      x: Math.sin(i * 12.9898) * 3.4,
      z: Math.cos(i * 78.233) * 2.8,
      y0: (i * 0.37) % 2.4,
      vy: 0.35 + (i % 7) * 0.08,
      ph: i * 1.13,
    }));
    const bubPos = new Float32Array(BUB_N * 3);
    const bubGeo = new THREE.BufferGeometry();
    bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
    const bubPts = ctx.add(new THREE.Points(
      bubGeo,
      new THREE.PointsMaterial({
        map: fxTex('glow'),
        color: '#dffcff',
        size: 0.16,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ));
    bubPts.frustumCulled = false;

    // 8) 파스텔 하트 & 반짝 별 스프라이트 (16개)
    const heartTex = makeHeartTex();
    const heartMat = new THREE.SpriteMaterial({ map: heartTex, transparent: true, opacity: 0, depthWrite: false });
    const starMat = new THREE.SpriteMaterial({ map: fxTex('star4'), color: '#fff3a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const charms = Array.from({ length: 16 }, (_, i) => {
      const sp = ctx.add(new THREE.Sprite(i % 2 === 0 ? heartMat.clone() : starMat.clone()));
      sp.scale.setScalar(0.24 + (i % 3) * 0.05);
      return {
        sp,
        ang: (i / 16) * Math.PI * 2,
        rad: 0.65 + (i % 4) * 0.38,
        yBase: 0.45 + (i % 5) * 0.24,
        speed: 0.7 + (i % 3) * 0.35,
        phase: i * 0.83,
      };
    });

    // 9) 패자 위 부러움/한숨 구름 스프라이트 (모든 ctx.losers 각각 1개)
    const sighTex = makeSighCloudTex();
    const sighClouds = ctx.losers.map(() => {
      const sp = ctx.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: sighTex, transparent: true, opacity: 0, depthWrite: false })));
      sp.scale.setScalar(0.46);
      return sp;
    });

    // 10) 2D 파스텔 아쿠아 폴라로이드 / 리본 프레임 오버레이
    const safeWinner = escHtml(ctx.winnerName);
    const safeTeam = ctx.teammateName ? ` &amp; ${escHtml(ctx.teammateName)}` : '';
    ctx.overlayEl.innerHTML = `
      <div class="mf-root" style="position:absolute;inset:0;font-family:'Jua','Black Han Sans',Pretendard,sans-serif;pointer-events:none;">
        <div class="mf-frame" style="position:absolute;inset:2.2vh 2.8vw;border:.55vh solid rgba(255,255,255,.88);border-radius:2.4vh;box-shadow:inset 0 0 4vh rgba(72,222,245,.42),0 0 0 100vmax rgba(10,56,88,.14);opacity:0;transition:none;">
          <div style="position:absolute;left:2.2vh;top:1.8vh;font-size:3.6vh;filter:drop-shadow(0 3px 6px rgba(10,52,84,.35));transform:rotate(-14deg)">🐾</div>
          <div style="position:absolute;right:2.2vh;top:1.8vh;font-size:3.6vh;filter:drop-shadow(0 3px 6px rgba(10,52,84,.35));transform:rotate(12deg)">🐟</div>
          <div style="position:absolute;left:2.4vh;bottom:1.8vh;font-size:3vh;opacity:.9">🫧✨</div>
          <div style="position:absolute;right:2.4vh;bottom:1.8vh;font-size:3.2vh;opacity:.92">🐱💛</div>
        </div>
        <div class="mf-banner" style="position:absolute;left:50%;top:5.2vh;transform:translate(-50%,-18px) scale(0.9);opacity:0;display:flex;flex-direction:column;align-items:center;gap:.7vh;">
          <div style="padding:.85vh 3.2vh;border-radius:999px;background:linear-gradient(135deg,#fffef6 0%,#d8fbff 55%,#92eeff 100%);border:.42vh solid #1a6c96;box-shadow:0 .7vh 2.2vh rgba(8,52,84,.34),inset 0 2px 0 #ffffff;display:flex;align-items:center;gap:1.1vh;">
            <span style="font-size:min(3.8vh,5.5vw)">🎣</span>
            <span style="font-size:min(4.2vh,6.2vw);font-weight:900;color:#0e4c73;letter-spacing:.05em;text-shadow:0 2px 0 #ffffff;white-space:nowrap;">고양이 떼 앙코르!</span>
          </div>
          <div style="padding:.4vh 2.2vh;border-radius:999px;background:rgba(14,76,115,.82);border:2px solid #b4f6ff;color:#fff9d6;font-size:min(2.2vh,3.4vw);letter-spacing:.06em;box-shadow:0 4px 12px rgba(8,40,68,.35);white-space:nowrap;">
            ★ ${safeWinner}${safeTeam} ★
          </div>
        </div>
        <div class="mf-snap" style="position:absolute;right:6vw;bottom:11vh;padding:.7vh 2vh;border-radius:1.4vh;background:linear-gradient(135deg,#fff6c8,#ffd6e8);border:.35vh solid #ff7ba9;color:#8a224d;font-size:min(2.7vh,4vw);font-weight:900;box-shadow:0 6px 18px rgba(138,34,77,.28);transform:rotate(-6deg) scale(0.5);opacity:0;">
          📸 ENCORE SNAP!
        </div>
        <div class="mf-flash" style="position:absolute;inset:0;background:#ffffff;opacity:0;"></div>
      </div>
    `;
    const elFrame = ctx.overlayEl.querySelector('.mf-frame');
    const elBanner = ctx.overlayEl.querySelector('.mf-banner');
    const elSnap = ctx.overlayEl.querySelector('.mf-snap');
    const elFlash = ctx.overlayEl.querySelector('.mf-flash');

    return {
      tick(t) {
        // ── 1. 바다 & 부두 낚시 찌 ──
        ocean.rotation.z = t * 0.14;
        pier.bobber.position.y = -0.02 + Math.sin(t * 4.2) * 0.045;
        pier.bobber.rotation.z = Math.sin(t * 2.8) * 0.14;

        // ── 2. 승자 유연 바디 모션 (점프 스쿼시&스트레치 → 고양이 인사 굽힘 → 탄성 폴라로이드 포즈!) ──
        const wk = evalKeys(WINNER_KEYS, t);
        const landK = easeOut(lin(t, 0, 0.56));
        const landJump = Math.sin(landK * Math.PI) * 0.56;
        const landSpring = spring(t, 0.56, 18, 6);
        const popSpring = spring(t, 3.62, 16, 5.5);
        const happyBounce = t >= 0.56 ? Math.abs(Math.sin((t - 0.56) * 4.6)) : 0;
        const winY = t < 0.56 ? landJump : happyBounce * (t >= 3.6 ? 0.1 : 0.075);
        const winX = lerp(-0.55, -0.15, landK) + (ctx.teammate ? 0.25 * easeOut(lin(t, 3.8, 4.4)) : 0);

        const sway = Math.sin(t * 3.4) * 0.09;
        const sideBend = wk.side + sway;
        const squash = clamp(wk.squash - landSpring * 0.14 + popSpring * 0.12 - happyBounce * 0.06, 0.72, 1.24);
        const wave = t >= 3.6 ? Math.sin(t * 9.5) * 0.24 : Math.sin(t * 5.0) * 0.12;

        ctx.poseChar(ctx.winner, {
          pos: [winX, winY, 0.05],
          rotY: Math.PI + Math.sin(t * 2.2) * 0.1,
          hipRoll: -sideBend * 0.32,
          bend: {
            fwd: wk.fwd + popSpring * 0.08,
            side: sideBend,
            twist: wk.twist + Math.sin(t * 2.6) * 0.06,
            squash,
            gaze: wk.gaze,
          },
          headRot: [
            wk.headX + Math.sin(t * 4.6) * 0.05,
            wk.headY,
            wk.headZ + Math.sin(t * 3.4) * 0.06,
          ],
          leftHand: [
            -0.28 - (t >= 3.6 ? 0.08 : 0),
            0.22 + (t >= 3.6 ? 0.34 + wave * 0.35 : 0.15 * Math.sin(t * 4.2)),
            0.26,
          ],
          hidePaddle: true,
        });

        // 황금 생선 간식 위치 (승자 오른손 위에서 반짝반짝)
        const treatShow = easeOutBack(lin(t, 0.55, 0.95));
        const treatBounce = Math.sin(t * 5.8) * 0.06;
        treat.group.visible = treatShow > 0.02;
        treat.group.position.set(
          winX + 0.34,
          1.3 + winY + treatBounce - wk.fwd * 0.25,
          0.32 + wk.fwd * 0.2,
        );
        treat.group.rotation.set(0.15, t * 2.4, Math.sin(t * 6.0) * 0.2);
        treat.group.scale.setScalar(Math.max(0.001, treatShow * (t >= 3.8 ? 0.85 : 1.05)));
        treat.aura.material.rotation = t * 1.8;
        treat.aura.scale.setScalar(0.55 + Math.sin(t * 8.0) * 0.14);

        // ── 3. 2v2 팀원 유연 바운스 합류 (t >= 4.0) ──
        if (ctx.teammate) {
          const jk = easeOut(lin(t, 4.0, 4.62));
          const jSpring = spring(t, 4.62, 18, 6);
          const jHop = Math.sin(jk * Math.PI) * 0.48 + (t > 4.62 ? Math.abs(Math.sin((t - 4.62) * 5.0)) * 0.08 : 0);
          const jSquash = t < 4.62
            ? lerp(0.84, 1.16, Math.sin(jk * Math.PI))
            : clamp(1.0 - jSpring * 0.16 - Math.abs(Math.sin((t - 4.62) * 5.0)) * 0.05, 0.78, 1.18);
          const jSide = 0.2 + Math.sin(t * 4.2) * 0.08;
          ctx.poseChar(ctx.teammate, {
            visible: t >= 4.0,
            pos: [lerp(-2.2, -0.95, jk), jHop, lerp(0.55, 0.22, jk)],
            rotY: Math.PI + 0.22,
            hipRoll: -jSide * 0.3,
            bend: {
              fwd: 0.16 + jSpring * 0.1,
              side: jSide,
              twist: -0.15,
              squash: jSquash,
              gaze: 1.0,
            },
            headRot: [-0.05, -0.12, 0.16 + Math.sin(t * 4.4) * 0.06],
            leftHand: [-0.32, 0.52 + Math.sin(t * 9.0) * 0.12, 0.25],
            hidePaddle: true,
          });
        }

        // ── 4. 고양이 떼 3마리 앙코르 퍼레이드! ──
        const cPop = easeOutBack(lin(t, 0.1, 0.55));
        let catLeadX = 0.58;
        if (t < 1.15) {
          const k = easeOut(lin(t, 0.35, 1.15));
          catLeadX = lerp(0.95, 0.58, k);
          cheeseCat.position.set(catLeadX, Math.abs(Math.sin(t * 6.5)) * 0.12, lerp(0.95, 0.72, k));
          cheeseCat.rotation.y = -0.55;
          cheeseCat.userData.fx.tailUp = 1;
          cheeseCat.userData.anim(t * 1.8, 'nod');
        } else if (t < 3.55) {
          const u = lin(t, 1.15, 3.55);
          const ang = u * Math.PI * 2.2 - 0.5;
          const r = 0.85 - 0.18 * Math.sin(u * Math.PI);
          const hop = Math.abs(Math.sin(u * Math.PI * 5)) * 0.42;
          catLeadX = winX + Math.cos(ang) * r;
          cheeseCat.position.set(catLeadX, hop, 0.15 + Math.sin(ang) * r * 0.8);
          cheeseCat.rotation.y = Math.atan2(-Math.sin(ang), Math.cos(ang));
          cheeseCat.userData.fx.tailUp = 1;
          cheeseCat.userData.anim(t * 2.4, hop > 0.15 ? 'walk' : 'nod');
        } else {
          const pk = easeOut(lin(t, 3.55, 4.15));
          const happyHop = Math.abs(Math.sin((t - 3.55) * 5.0)) * 0.16;
          const endAng = Math.PI * 2.2 - 0.5;
          const startX = -0.15 + Math.cos(endAng) * 0.85;
          const startZ = 0.15 + Math.sin(endAng) * 0.85 * 0.8;
          catLeadX = lerp(startX, winX - 0.48, pk);
          cheeseCat.position.set(catLeadX, happyHop, lerp(startZ, 0.75, pk));
          cheeseCat.rotation.y = lerp(Math.atan2(-Math.sin(endAng), Math.cos(endAng)), 0.22, pk);
          cheeseCat.userData.fx.tailUp = 1;
          cheeseCat.userData.anim(t * 2.0, t >= 4.4 ? 'pet' : 'nod');
        }
        cheeseCat.scale.setScalar(Math.max(0.001, 1.18 * cPop));

        const calIn = easeOutBack(lin(t, 1.0, 1.55));
        calicoCat.visible = calIn > 0.01;
        if (calicoCat.visible) {
          const u = lin(t, 1.2, 3.7);
          const hop = Math.abs(Math.sin(t * 5.6 + 1.1)) * (t < 3.7 ? 0.28 : 0.1);
          const cx = t < 3.7 ? lerp(-1.85, winX + 0.68, easeInOut(u)) : winX + 0.68;
          const cz = t < 3.7 ? lerp(0.55, 0.68, easeOut(u)) + Math.sin(u * Math.PI * 2) * 0.35 : 0.68;
          calicoCat.position.set(cx, hop, cz);
          calicoCat.rotation.y = t < 3.7 ? 0.85 * (1 - u) - 0.25 * u : -0.25;
          calicoCat.scale.setScalar(Math.max(0.001, 1.02 * calIn));
          calicoCat.userData.fx.tailUp = 1;
          calicoCat.userData.anim(t * 2.1, t >= 3.9 ? 'pet' : 'walk');
        }

        const tabIn = easeOutBack(lin(t, 1.35, 1.9));
        tabbyCat.visible = tabIn > 0.01;
        if (tabbyCat.visible) {
          const u = lin(t, 1.4, 3.85);
          const hop = Math.abs(Math.sin(t * 6.2 + 2.2)) * (t < 3.85 ? 0.26 : 0.12);
          const tx = ctx.teammate ? lerp(-1.6, -1.22, easeOut(u)) : lerp(-1.55, -0.95, easeOut(u));
          const tz = lerp(-0.95, 0.32, easeOut(u));
          tabbyCat.position.set(tx, hop, tz);
          tabbyCat.rotation.y = 0.38;
          tabbyCat.scale.setScalar(Math.max(0.001, 0.96 * tabIn));
          tabbyCat.userData.fx.tailUp = 1;
          tabbyCat.userData.anim(t * 2.0, t >= 4.0 ? 'tap' : 'nod');
        }

        // ── 5. 아기 고등어 4마리: 바다에서 포물선 점프 앙코르! ──
        const fishDefs = [
          { t0: 1.25, period: 1.55, x0: -1.45, x1: -0.45, z: -0.85, h: 1.25, s: 1.05 },
          { t0: 1.65, period: 1.6, x0: 1.05, x1: 0.15, z: -0.95, h: 1.35, s: 0.98 },
          { t0: 2.05, period: 1.5, x0: -0.95, x1: 0.45, z: 1.25, h: 1.05, s: 0.92 },
          { t0: 2.45, period: 1.65, x0: 0.85, x1: -0.35, z: -1.2, h: 1.42, s: 1.1 },
        ];
        fishes.forEach((fm, i) => {
          const d = fishDefs[i];
          if (t < d.t0) {
            fm.visible = false;
            return;
          }
          const cyc = ((t - d.t0) % d.period) / d.period;
          const active = cyc < 0.72;
          fm.visible = active;
          if (active) {
            const u = cyc / 0.72;
            const arc = Math.sin(u * Math.PI);
            const fx = lerp(d.x0, d.x1, u);
            const fy = -0.15 + arc * d.h;
            fm.position.set(fx, fy, d.z);
            const dir = d.x1 >= d.x0 ? 1 : -1;
            fm.rotation.set(0, dir > 0 ? 0 : Math.PI, (0.5 - u) * 1.35 * dir);
            fm.scale.setScalar(d.s);
            fm.userData.anim?.(t * 2.5);
          }
        });

        // ── 6. 패자 반응 (ALL ctx.losers): 과장된 허리 축 처짐(fwd 0.52, squash 0.80) + 고양이 쫓는 목 빼기 + 한숨 바운스! ──
        ctx.losers.forEach((loser, i) => {
          const lx = ctx.losers.length > 1 ? (i === 0 ? 1.85 : 2.35) : 1.95;
          const lz = ctx.losers.length > 1 ? (i === 0 ? 0.05 : -0.65) : -0.15;
          const slump = easeOut(lin(t, 1.4, 3.3));
          const sighPulse = bump(t, 2.3 + i * 0.45, 0.55) + bump(t, 4.5 + i * 0.35, 0.6);
          const headTrack = clamp((catLeadX - lx) * 0.22, -0.45, 0.25);

          ctx.poseChar(loser, {
            pos: [lx, 0, lz],
            rotY: Math.PI * 0.58,
            hipRoll: -0.12 * slump + Math.sin(t * 2.4 + i) * 0.05,
            bend: {
              fwd: lerp(0.28, 0.54, slump) + sighPulse * 0.14,
              side: -0.14 * slump + Math.sin(t * 2.1 + i) * 0.06,
              twist: 0.16 * (1 - slump) - 0.1 * slump,
              squash: clamp(lerp(0.96, 0.8, slump) - sighPulse * 0.08, 0.72, 1.0),
              gaze: 0.35,
            },
            headRot: [
              lerp(-0.1, 0.24, slump) + sighPulse * 0.12,
              headTrack + Math.sin(t * 2.3 + i) * 0.16,
              -0.16 * slump,
            ],
            leftHand: [-0.18, lerp(0.28, 0.04, slump), lerp(0.38, 0.12, slump)],
            hidePaddle: true,
          });

          const cl = sighClouds[i];
          if (cl) {
            const clOp = smoothstep(lin(t, 1.4, 2.2)) * (0.78 + 0.18 * Math.sin(t * 4.0 + i));
            cl.material.opacity = clOp;
            cl.position.set(lx, 1.54 + Math.sin(t * 2.6 + i) * 0.07 - slump * 0.08, lz);
          }
        });

        // ── 7. 반짝 물방울 & 파스텔 하트/별 파티클 (완전 결정적) ──
        for (let i = 0; i < BUB_N; i++) {
          const s = bubSeeds[i];
          const yy = ((s.y0 + t * s.vy) % 2.5) + 0.02;
          bubPos[i * 3] = s.x + Math.sin(t * 2.1 + s.ph) * 0.15;
          bubPos[i * 3 + 1] = yy;
          bubPos[i * 3 + 2] = s.z + Math.cos(t * 1.7 + s.ph) * 0.12;
        }
        bubGeo.attributes.position.needsUpdate = true;

        const charmVis = smoothstep(lin(t, 1.3, 2.0));
        const photoBoost = 1 + 0.35 * easeOut(lin(t, 3.8, 4.4));
        charms.forEach((ch) => {
          const a = ch.ang + t * ch.speed * 0.55;
          const r = ch.rad * (0.9 + 0.15 * Math.sin(t * 2.0 + ch.phase));
          const y = ch.yBase + ((t * 0.35 + ch.phase) % 1.35);
          ch.sp.position.set(winX + Math.cos(a) * r, y, 0.1 + Math.sin(a) * r * 0.75);
          const fade = Math.sin(((t * 0.35 + ch.phase) % 1.35) / 1.35 * Math.PI);
          ch.sp.material.opacity = clamp(charmVis * fade * 0.92, 0, 1);
          ch.sp.scale.setScalar((0.22 + 0.05 * Math.sin(t * 5 + ch.phase)) * photoBoost);
        });

        // ── 8. 시네마틱 카메라 (ctx.camKeys + 폴라로이드 fovKick + 항구 camDrift) ──
        ctx.camKeys(CAM_KEYS, t, {
          drift: 0.042,
          fovOffset: fovKick(t, 4.35, -5.5, 0.32, ctx.reducedMotion),
        });

        // ── 9. 2D 오버레이 애니메이션 ──
        elFrame.style.opacity = easeOut(lin(t, 0.15, 0.65)).toFixed(3);

        const banIn = easeOutBack(lin(t, 0.35, 0.9));
        elBanner.style.opacity = clamp(banIn, 0, 1).toFixed(3);
        elBanner.style.transform = `translate(-50%, ${(1 - banIn) * -18}px) scale(${(0.86 + 0.14 * banIn).toFixed(3)})`;

        const snapIn = easeOutBack(lin(t, 4.35, 4.72));
        elSnap.style.opacity = t >= 4.35 ? clamp(snapIn, 0, 1).toFixed(3) : '0';
        elSnap.style.transform = `rotate(-6deg) scale(${(0.5 + 0.5 * snapIn).toFixed(3)})`;

        const flashAmp = ctx.reducedMotion ? 0.16 : 0.62;
        elFlash.style.opacity = spike(t, 4.35, 0.025, 0.22, flashAmp).toFixed(3);

        // ── 10. 스튜디오 오디오: 실제 고양이 녹음 울음(meow) + 물보라 burst + 스테레오 물방울 mode + 항구 마림바 melody ──
        ctx.audio.once('harbor_open', () => {
          ctx.audio.burst({ f0: 800, f1: 3600, q: 1.2, type: 'bandpass', dur: 0.42, gain: 0.24, pan: -0.25, wet: 0.55 });
          ctx.audio.melody(
            [[0, 523.25, 0.22], [0.11, 659.25, 0.22], [0.22, 783.99, 0.25], [0.34, 1046.5, 0.42]],
            { voice: 'mode', gain: 0.18, pan: 0.15, wet: 0.5 },
          );
          ctx.audio.synth({ freq: 261.63, type: 'triangle', detuneCents: 10, filterStart: 1600, filterEnd: 900, dur: 0.9, gain: 0.1, wet: 0.5 });
        });
        if (t >= 0.82) ctx.audio.once('meow_1', () => ctx.audio.meow('hi', 1.0));
        if (t >= 1.25) ctx.audio.once('pop_1', () => playBubblePop(ctx.audio, 0.95, -0.5, 0.18));
        if (t >= 1.48) ctx.audio.once('meow_2', () => ctx.audio.meow('hi', 1.18));
        if (t >= 1.65) ctx.audio.once('pop_2', () => playBubblePop(ctx.audio, 1.15, 0.45, 0.18));
        if (t >= 2.0) {
          ctx.audio.once('harbor_melody', () => {
            // 경쾌한 항구 스틸드럼/마림바 멜로디 + 따뜻한 화음
            ctx.audio.melody(
              [
                [0.0, 587.33, 0.18, 0.17], [0.14, 659.25, 0.18, 0.17], [0.28, 783.99, 0.2, 0.19],
                [0.44, 1046.5, 0.26, 0.2], [0.62, 987.77, 0.18, 0.17], [0.76, 1174.66, 0.36, 0.21],
              ],
              { voice: 'mode', pan: -0.1, wet: 0.52 },
            );
            ctx.audio.synth({ freq: 392.0, type: 'triangle', detuneCents: 12, filterStart: 1900, filterEnd: 1100, dur: 1.1, gain: 0.09, pan: 0.3, wet: 0.55 });
          });
        }
        if (t >= 2.45) {
          ctx.audio.once('pop_3', () => {
            playBubblePop(ctx.audio, 1.32, -0.35, 0.18);
            ctx.audio.burst({ f0: 1200, f1: 4200, q: 1.4, type: 'bandpass', dur: 0.22, gain: 0.16, pan: 0.4, wet: 0.45 });
          });
        }
        if (t >= 2.85) ctx.audio.once('meow_3', () => ctx.audio.meow('long', 0.94));
        if (t >= 3.95) {
          ctx.audio.once('encore_fanfare', () => {
            ctx.audio.melody(
              [[0, 523.25, 0.25], [0.09, 659.25, 0.25], [0.18, 783.99, 0.28], [0.27, 1046.5, 0.36], [0.38, 1318.5, 0.58]],
              { voice: 'fm', modRatio: 2.0, modIndex: 1.3, gain: 0.15, pan: 0, wet: 0.6 },
            );
            ctx.audio.synth({ freq: 523.25, type: 'triangle', detuneCents: 12, filterStart: 2200, filterEnd: 1200, dur: 1.2, gain: 0.11, wet: 0.55 });
            ctx.audio.meow('hi', 1.08);
          });
        }
        if (t >= 4.35) {
          ctx.audio.once('photo_shutter', () => {
            ctx.audio.tick({ freq: 3800, q: 3.6, dur: 0.014, gain: 0.42, wet: 0.25 });
            ctx.audio.tick({ freq: 2400, q: 2.8, dur: 0.018, gain: 0.32, start: 0.032, wet: 0.25 });
            ctx.audio.fm({ carrier: 1567.98, modRatio: 2.756, modIndex: 1.4, dur: 0.48, gain: 0.14, start: 0.04, pan: 0.2, wet: 0.6 });
          });
        }
      },
      clear() {},
    };
  },

  playPlaza(ctx) {
    // 광장 제자리 연출: 발밑 아쿠아 물결 고리 + 치즈 고양이 + 아기 고등어 3마리 + 유연 바운스 모션 & 실제 야옹
    const waterRing = ctx.add(new THREE.Mesh(
      new THREE.RingGeometry(0.45, 1.18, 36),
      new THREE.MeshBasicMaterial({ color: '#6beeff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    ));
    waterRing.rotation.x = -Math.PI / 2;
    waterRing.position.y = 0.04;

    const cat = ctx.add(makeCat('cheese'));
    setCatWear(cat, { bell: true });
    cat.scale.setScalar(0.92);

    const fishes = [0, 1, 2].map(() => {
      const m = ctx.add(makeModel('mackerel'));
      m.scale.setScalar(0.75);
      return m;
    });

    const BUB_N = 24;
    const bubPos = new Float32Array(BUB_N * 3);
    const bubGeo = new THREE.BufferGeometry();
    bubGeo.setAttribute('position', new THREE.BufferAttribute(bubPos, 3));
    const bubPts = ctx.add(new THREE.Points(
      bubGeo,
      new THREE.PointsMaterial({
        map: fxTex('glow'),
        color: '#d8fbff',
        size: 0.12,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ));
    bubPts.frustumCulled = false;

    return {
      tick(t) {
        const env = smoothstep(lin(t, 0, 0.35)) * (1 - smoothstep(lin(t, ctx.len - 0.4, ctx.len)));
        waterRing.material.opacity = 0.55 * env;
        waterRing.scale.setScalar(0.85 + 0.18 * Math.sin(t * 3.5));

        const ca = t * 2.1;
        cat.position.set(Math.cos(ca) * 0.85, Math.abs(Math.sin(t * 6.0)) * 0.22, Math.sin(ca) * 0.85);
        cat.rotation.y = -ca;
        cat.scale.setScalar(Math.max(0.001, 0.92 * env));
        cat.userData.fx.tailUp = 1;
        cat.userData.anim(t * 2.2, 'walk');

        fishes.forEach((fm, i) => {
          const fa = -t * 2.6 + (i / 3) * Math.PI * 2;
          const jump = Math.abs(Math.sin(t * 4.2 + i * 2.1)) * 0.48;
          fm.position.set(Math.cos(fa) * 1.05, 0.1 + jump, Math.sin(fa) * 1.05);
          fm.rotation.set(0, -fa + Math.PI / 2, Math.cos(t * 4.2 + i * 2.1) * 0.55);
          fm.scale.setScalar(Math.max(0.001, 0.72 * env));
          fm.userData.anim?.(t * 2.4);
        });

        for (let i = 0; i < BUB_N; i++) {
          const a = (i / BUB_N) * Math.PI * 2 + t * 0.9;
          const r = 0.5 + (i % 5) * 0.16;
          const y = ((t * 0.65 + i * 0.23) % 1.45) + 0.05;
          bubPos[i * 3] = Math.cos(a) * r;
          bubPos[i * 3 + 1] = y;
          bubPos[i * 3 + 2] = Math.sin(a) * r;
        }
        bubGeo.attributes.position.needsUpdate = true;
        bubPts.material.opacity = 0.85 * env;

        // 제자리 유연 바운스 & 인사 모션 (group.position / rotY 건드리지 않음)
        const bounce = Math.abs(Math.sin(t * 5.2));
        const side = Math.sin(t * 3.8) * 0.2 * env;
        ctx.poseChar(ctx.char, {
          bodyPos: [0, bounce * 0.065 * env, 0],
          hipRoll: -side * 0.35,
          bend: {
            fwd: 0.16 * env,
            side,
            twist: Math.sin(t * 3.8) * 0.14 * env,
            squash: 1 - bounce * 0.09 * env,
            gaze: 0.95,
          },
          headRot: [-0.04 * env, Math.sin(t * 3.8) * 0.12 * env, -side * 0.5],
          leftHand: [-0.28, 0.45 * env + Math.sin(t * 9.0) * 0.1 * env, 0.22],
          hidePaddle: true,
        });

        ctx.audio.once('plaza_meow1', () => {
          ctx.audio.meow('hi', 1.05);
          playBubblePop(ctx.audio, 1.05, -0.25, 0.15);
          ctx.audio.melody([[0.05, 587.33, 0.18], [0.17, 783.99, 0.2], [0.3, 1046.5, 0.32]], { voice: 'mode', gain: 0.15, wet: 0.45 });
        });
        if (t >= 1.45) ctx.audio.once('plaza_pop', () => playBubblePop(ctx.audio, 1.28, 0.3, 0.15));
        if (t >= 2.25) ctx.audio.once('plaza_meow2', () => ctx.audio.meow('hi', 1.18));
      },
      clear() {},
    };
  },
};

export default fishing;
