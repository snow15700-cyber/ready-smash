// 🏆 신규 전설 2종 · 신화 3종 감정표현(승리 포즈) v2 — 일본 애니 작화 + 고밀도 3D 무대 하이브리드
// 1. homerun    (전설 1, 4.5s) 슬로모션 호머런
// 2. arcade     (전설 2, 4.5s) 오락실 클리어 (경기 데이터 연동 / 광장 HI-SCORE 999900)
// 3. last_smash (신화 1, 7.0s) 챔피언 피날레 '더 라스트 스매시'
// 4. cosmic     (신화 2, 7.5s) 성운 강림 '코스믹 오버로드'
// 5. t1_myth    (신화 3, 7.5s) T1 페이커 헌정 '침묵의 대관식 (SHHH...)' — 우승 별 6개
import * as THREE from 'three';
import { createFx } from './fx.js';
import { makeHand } from './emotes.js';
import t1LogoUrl from './emotes/t1-logo.webp?url';
import {
  applyCinemaCam,
  captureAvatarCutin,
  createCinemaAudio,
  createCinemaOverlay,
  disposeTree,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  easeSmooth,
  easeSnap,
  findRootScene,
  fitBackdropCover,
  lerp,
  loadBackdropTex,
  makeBanner,
  makeCometBall,
  makeCosmicFloorTex,
  makeCosmicPlanet,
  makeEmbossedCoinMat,
  makeFloatingPaddle,
  makeRingMesh,
  makeStadiumFloorTex,
  makeStar3D,
  makeT1FloorTex,
  seg,
} from './emoteCinema.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GOLD = ['#ffd23a', '#fff3b8', '#ff9f1c'];
const RAINBOW = ['#ff5f7e', '#ffab40', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
const T1_RED = '#e2012d';
const T1_GOLD = '#f5d28a';

const imgCache = {};
function loadImg(url, onLoad) {
  let e = imgCache[url];
  if (!e) {
    e = imgCache[url] = { img: new Image(), ok: false, wait: [] };
    e.img.onload = () => { e.ok = true; e.wait.splice(0).forEach((f) => f()); };
    e.img.src = url;
  }
  if (!e.ok && onLoad) e.wait.push(onLoad);
  return e.img;
}

// ── 오락실 네온 CRT 전광판 드로우
function drawArcadeScreen(cv, { scoreText, rallyText, isRecord, pulse }) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0720'); bg.addColorStop(1, '#1b0f3b');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  // CRT 스캔라인 + 그리드
  g.strokeStyle = 'rgba(66,240,255,0.08)'; g.lineWidth = 2;
  for (let x = 32; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 12; y < H; y += 12) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y, W, 4); }

  g.strokeStyle = pulse ? '#ffd43b' : '#42f0ff'; g.lineWidth = 12; g.strokeRect(18, 18, W - 36, H - 36);
  g.strokeStyle = '#ff38a8'; g.lineWidth = 4; g.strokeRect(34, 34, W - 68, H - 68);

  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 112px "Black Han Sans", monospace';
  g.fillStyle = '#ffd43b';
  g.shadowColor = '#ff6a00'; g.shadowBlur = 22;
  g.fillText('WINNER!', W / 2, 128);
  g.shadowBlur = 0;

  g.font = '900 54px monospace';
  g.fillStyle = '#7bf5ff';
  g.fillText(scoreText, W / 2, 236);

  g.font = '800 38px monospace';
  g.fillStyle = '#f5f2ff';
  g.fillText(rallyText, W / 2, 310);

  if (isRecord) {
    g.font = '900 46px monospace';
    g.fillStyle = pulse ? '#ff4d94' : '#ffe066';
    g.fillText('★ NEW RECORD! ★', W / 2, 392);
  }
}

export const EMOTES_NEW = {
  // ════════════════════════════════════════════════════════════════
  // [전설 1] 슬로모션 호머런 (4.5s)
  // ════════════════════════════════════════════════════════════════
  homerun: {
    id: 'homerun', name: '슬로모션 호머런', grade: 'legend', len: 4.5, joinAt: 2.8,
    hands: ['fist', 'fist'],
    camCuts: [
      { t0: 0.0, t1: 0.72, fromPos: [0.5, 1.42, -2.65], toPos: [0.45, 1.38, -2.55], fromLook: [0, 0.85, 0], toLook: [0, 0.88, 0], fovFrom: 48, fovTo: 48, ease: 'smooth' },
      // 1컷 로우앵글 스냅 줌인
      { t0: 0.72, t1: 1.45, fromPos: [0.45, 1.38, -2.55], toPos: [-0.92, 0.86, -2.02], fromLook: [0, 0.88, 0], toLook: [0.08, 0.96, 0], fovFrom: 48, fovTo: 54, ease: 'snap', shake: 0.055 },
      { t0: 1.45, t1: 4.5, fromPos: [-0.92, 0.86, -2.02], toPos: [-0.48, 1.16, -2.65], fromLook: [0.08, 0.96, 0], toLook: [0, 1.05, 0.2], fovFrom: 54, fovTo: 49, ease: 'smooth' },
    ],
    sfx: [[0.14, 'windup'], [0.85, 'crack'], [1.02, 'whoosh'], [1.55, 'ding'], [2.15, 'roar'], [2.3, 'fanfare']],
    build(ctx) {
      const paddle = makeFloatingPaddle('#d61c2e', '#ffd23a');
      ctx.add(paddle);
      const comet = makeCometBall('#ffffff', '#ffd23a', '#ffd23a', '#ff6a1a');
      ctx.add(comet.group);
      const ring1 = makeRingMesh(0.32, 0.44, '#ffd23a', 18);
      const ring2 = makeRingMesh(0.55, 0.65, '#ff8c24', 18);
      ctx.add(ring1, ring2);

      // 새틴 레드·골드 자수 CHAMPION! 현수막
      const banner = makeBanner({
        w: 2.5, h: 1.0, poleH: 2.85, poleColor: '#2a2d38', knobColor: '#ffd23a',
        draw(g, W, H) {
          const gr = g.createLinearGradient(0, 0, W, H);
          gr.addColorStop(0, '#5e0814'); gr.addColorStop(0.5, '#b80f24'); gr.addColorStop(1, '#4a0610');
          g.fillStyle = gr; g.fillRect(0, 0, W, H);
          // 대각선 새틴 광택
          g.fillStyle = 'rgba(255,235,170,0.08)';
          g.beginPath(); g.moveTo(W * 0.15, 0); g.lineTo(W * 0.45, 0); g.lineTo(W * 0.25, H); g.lineTo(0, H); g.fill();
          g.strokeStyle = '#ffd23a'; g.lineWidth = 22; g.strokeRect(18, 18, W - 36, H - 36);
          g.strokeStyle = 'rgba(255,244,195,0.7)'; g.lineWidth = 5; g.strokeRect(38, 38, W - 76, H - 76);
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = '900 132px "Black Han Sans", sans-serif';
          g.fillStyle = '#000'; g.fillText('CHAMPION!', W / 2 + 6, H / 2 + 10);
          g.fillStyle = '#fff3bf'; g.fillText('CHAMPION!', W / 2, H / 2 + 4);
        },
      });
      banner.group.position.set(1.28, -3.4, 1.05);
      ctx.add(banner.group);

      return { paddle, comet, ring1, ring2, banner, boomed: false, cheered: false };
    },
    update(ctx, a) {
      const { paddle, comet, ring1, ring2, banner } = ctx.p;
      const prep = seg(a, 0, 0.7);
      const swing = a < 0.7 ? 0 : a < 1.12 ? easeSmooth(seg(a, 0.7, 1.12)) * 0.62 : 0.62 + easeOutCubic(seg(a, 1.12, 1.48)) * 0.38;
      ctx.body.rotation.y = lerp(0, 0.72, prep) - lerp(0, 1.52, swing) + lerp(0, 0.8, seg(a, 2.05, 2.75));
      ctx.body.rotation.x = lerp(0, -0.1, prep) + lerp(0, 0.14, seg(a, 0.82, 1.3)) - lerp(0, 0.14, seg(a, 2.05, 2.75));
      ctx.body.position.y = Math.sin(seg(a, 2.15, 2.55) * Math.PI) * 0.12;

      if (a < 2.15) {
        const ang = lerp(-1.25, 1.95, swing);
        paddle.position.set(Math.sin(ang) * 0.52, 0.84 + lerp(0.05, 0.28, swing), -Math.cos(ang) * 0.42 - 0.12);
        paddle.rotation.set(0.25, -ang * 0.8, lerp(-1.1, 0.85, swing));
        paddle.scale.setScalar(1.35 + (a > 0.8 && a < 1.06 ? 0.32 : 0));
      } else {
        const ps = easeOutBack(seg(a, 2.15, 2.55));
        paddle.position.set(lerp(0.45, 0.38, ps), lerp(1.05, 1.42, ps), -0.12);
        paddle.rotation.set(0, Math.PI, -0.25);
        paddle.scale.setScalar(1.18);
      }

      ctx.setHandL(a < 2.05 ? V(-0.34, 0.86, -0.18) : V(-0.32, 0.62, 0.02));
      ctx.setHandR(a < 2.05 ? V(paddle.position.x * 0.78, paddle.position.y - 0.04, paddle.position.z * 0.68) : V(0.38, 1.56, -0.05));

      // 혜성 공 궤적
      if (a < 0.85) {
        const t = seg(a, 0.15, 0.85);
        comet.group.visible = true;
        comet.group.position.set(lerp(-1.15, 0.02, t), lerp(1.28, 0.9, t), lerp(-1.8, -0.5, t));
        comet.group.scale.setScalar(lerp(0.65, 1.15, t));
        comet.streak.visible = false;
      } else {
        const t = seg(a, 0.85, 2.25);
        comet.group.visible = t < 0.96;
        comet.group.position.set(lerp(0.02, 3.6, t), 0.9 + t * 4.8 - t * t * 0.8, lerp(-0.5, -8.5, t));
        comet.group.lookAt(3.8, 5.2, -9.5);
        comet.group.scale.setScalar(1.35 * (1 - t * 0.35));
        comet.streak.visible = true;
        comet.sonic.scale.setScalar(1 + t * 3.5);
        if (t < 0.8) ctx.emit([comet.group.position.x, comet.group.position.y, comet.group.position.z], { tex: 'star4', n: 2, color: GOLD, size: 0.16, life: 0.35, speed: 0.4, add: true, spread: 0.06 });
      }

      if (a >= 0.85 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, 0.9, -0.5], { tex: 'star4', n: 32, color: GOLD, size: 0.16, life: 0.85, speed: 3.6, add: true, spread: 0.08 });
      }
      if (a < 0.85) ctx.p.boomed = false;

      const rk1 = seg(a, 0.85, 1.85), rk2 = seg(a, 0.96, 2.05);
      ring1.scale.setScalar(lerp(0.5, 4.8, easeOutCubic(rk1))); ring1.material.opacity = rk1 > 0 && rk1 < 1 ? (1 - rk1) * 0.82 : 0;
      ring2.scale.setScalar(lerp(0.4, 3.9, easeOutCubic(rk2))); ring2.material.opacity = rk2 > 0 && rk2 < 1 ? (1 - rk2) * 0.62 : 0;

      const bk = easeOutBack(seg(a, 2.1, 2.7));
      banner.group.position.y = lerp(-3.2, 0, bk);
      banner.tick(a, 1.05);

      if (a >= 2.15 && !ctx.p.cheered) {
        ctx.p.cheered = true;
        ctx.cheer();
        ctx.emit([0, 2.9, 0.2], { tex: 'pix', n: 52, color: GOLD, size: 0.055, life: 2.3, speed: 1.4, up: 0.5, g: 1.05, wob: 0.4, spin: 8, spread: 1.5 });
      }
      if (a < 2.15) ctx.p.cheered = false;

      if (ctx.ov) {
        // 타격 순간 2프레임 마이크로 임팩트 + 먹물 집중선
        ctx.ov.setImpactFrame(a >= 0.85 && a < 0.9 ? 1 : a >= 0.9 && a < 0.95 ? 2 : 0, '#ff8c24');
        ctx.ov.setBeta(a >= 0.95 && a < 1.38 ? (1 - seg(a, 0.95, 1.38)) * 0.55 : 0, '#ffd23a');
      }
    },
  },

  // ════════════════════════════════════════════════════════════════
  // [전설 2] 오락실 클리어 (4.5s)
  // ════════════════════════════════════════════════════════════════
  arcade: {
    id: 'arcade', name: '오락실 클리어', grade: 'legend', len: 4.5, joinAt: 2.8,
    hands: ['v', 'thumb'],
    camCuts: [
      { t0: 0.0, t1: 0.78, fromPos: [0.38, 1.44, -2.8], toPos: [0.32, 1.42, -2.72], fromLook: [0, 0.9, 0], toLook: [0, 0.96, 0], fovFrom: 48, fovTo: 48, ease: 'smooth' },
      { t0: 0.78, t1: 1.38, fromPos: [0.32, 1.42, -2.72], toPos: [0.0, 1.36, -2.42], fromLook: [0, 0.96, 0], toLook: [0, 1.18, 0.2], fovFrom: 48, fovTo: 50, ease: 'snap' },
      { t0: 1.38, t1: 4.5, fromPos: [0.0, 1.36, -2.42], toPos: [0.0, 1.4, -2.55], fromLook: [0, 1.18, 0.2], toLook: [0, 1.16, 0.2], fovFrom: 50, fovTo: 50, ease: 'smooth' },
    ],
    sfx: [[0.08, 'jump8'], [0.36, 'jump8'], [0.7, 'coin8'], [0.95, 'coin8'], [1.2, 'coin8'], [1.45, 'coin8'], [1.82, 'clear8'], [3.3, 'ding']],
    build(ctx) {
      // 3D 베젤 CRT 아케이드 전광판
      const cabinet = new THREE.Group();
      const bezel = new THREE.Mesh(
        new THREE.BoxGeometry(2.74, 1.34, 0.14),
        new THREE.MeshStandardMaterial({ color: '#17132c', emissive: '#281654', emissiveIntensity: 0.35, metalness: 0.55, roughness: 0.35 }),
      );
      cabinet.add(bezel);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 460;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 1.14), new THREE.MeshBasicMaterial({ map: tex }));
      screen.position.z = -0.075;
      screen.rotation.y = Math.PI;
      screen.userData.ownTex = tex;
      cabinet.add(screen);
      cabinet.position.set(0, 2.08, 0.92);
      ctx.add(cabinet);

      // 발밑 네온 아케이드 발판
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.74, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: '#1b1438', emissive: '#42f0ff', emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.3 }),
      );
      pad.position.set(0, 0.06, 0);
      ctx.add(pad);
      const padRing = makeRingMesh(0.7, 0.82, '#ff38a8', 8);
      padRing.material.opacity = 0.75;
      ctx.add(padRing);

      // 양각 각인 금화 30개 (양옆으로 깔끔하게 분수!)
      const coinGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.024, 20);
      coinGeo.rotateX(Math.PI / 2);
      const coinMat = makeEmbossedCoinMat();
      const coins = Array.from({ length: 30 }, (_, i) => {
        const m = new THREE.Mesh(coinGeo, coinMat);
        m.visible = false;
        ctx.add(m);
        return {
          m,
          vx: (i % 2 ? 1 : -1) * (1.15 + (i % 5) * 0.32),
          vz: Math.sin((i / 30) * Math.PI * 2) * (0.4 + (i % 3) * 0.16),
          vy: 2.35 + (i % 6) * 0.36,
        };
      });

      return { cabinet, cv, tex, coins, lastDraw: -1, popped: false };
    },
    update(ctx, a) {
      const { cabinet, cv, tex, coins } = ctx.p;
      const j1 = a < 0.3 ? Math.sin(seg(a, 0, 0.3) * Math.PI) * 0.36 : 0;
      const j2 = a >= 0.3 && a < 0.62 ? Math.sin(seg(a, 0.3, 0.62) * Math.PI) * 0.44 : 0;
      const bounce = a >= 0.62 ? Math.abs(Math.sin((a - 0.62) * 5.2)) * 0.055 * (a < 3.2 ? 1 : 0.25) : 0;
      ctx.body.position.y = 0.12 + j1 + j2 + bounce;
      ctx.body.rotation.z = a >= 0.62 && a < 3.2 ? Math.sin((a - 0.62) * 5.2) * 0.06 : 0;

      ctx.setHandL(a < 1.8 ? V(-0.34, 1.38, -0.06) : V(-0.36, 0.65, 0.02));
      ctx.setHandR(a < 1.8 ? V(0.32, 0.96, -0.22) : V(0.36, 1.15 + Math.sin(a * 8) * 0.04, -0.22));

      const bk = easeOutBack(seg(a, 0.48, 0.92));
      cabinet.scale.setScalar(Math.max(0.01, bk));
      cabinet.visible = bk > 0.02;

      const isMatch = ctx.match && typeof ctx.match.score === 'number';
      const targetScore = isMatch ? (ctx.match.score * 1000 + (ctx.match.rallyMax || 0) * 100) : 999900;
      const curScore = Math.round(targetScore * easeOutCubic(seg(a, 0.65, 1.8)));
      const scoreText = isMatch ? `SCORE ${String(curScore).padStart(6, '0')}` : `HI-SCORE ${String(curScore).padStart(6, '0')}`;
      const rallyText = isMatch ? `MAX RALLY ${ctx.match.rallyMax || 0}` : 'STAGE CLEAR';
      const pulse = Math.floor(a * 4) % 2 === 0;
      if (Math.abs(a - ctx.p.lastDraw) > 0.045 || a < 0.05) {
        ctx.p.lastDraw = a;
        drawArcadeScreen(cv, { scoreText, rallyText, isRecord: a >= 1.8, pulse });
        tex.needsUpdate = true;
      }

      if (a >= 1.82) {
        const t = a - 1.82;
        if (!ctx.p.popped) {
          ctx.p.popped = true;
          ctx.cheer();
          ctx.emit([0, 1.8, 0.25], { tex: 'star4', n: 44, color: RAINBOW, size: 0.14, life: 1.5, speed: 3.4, up: 0.6, g: 1.4, add: true, spread: 0.2 });
        }
        coins.forEach((c, i) => {
          const ct = t - (i % 5) * 0.05;
          if (ct < 0 || ct > 2.2) { c.m.visible = false; return; }
          c.m.visible = true;
          c.m.position.set(c.vx * ct, Math.max(0.09, 0.95 + c.vy * ct - 4.2 * ct * ct), c.vz * ct);
          c.m.rotation.y = ct * 12 + i;
        });
      } else {
        ctx.p.popped = false;
        coins.forEach((c) => { c.m.visible = false; });
      }
    },
  },

  // ════════════════════════════════════════════════════════════════
  // [신화 1] 챔피언 피날레 '더 라스트 스매시' (7.0s)
  // ════════════════════════════════════════════════════════════════
  last_smash: {
    id: 'last_smash', name: '더 라스트 스매시', grade: 'myth', len: 7.0, joinAt: 4.5,
    hasCutscene: true, backdrop: '/emote-bg/last-smash.webp',
    hands: ['fist', 'fist'],
    camCuts: [
      { t0: 0.0, t1: 1.0, fromPos: [0.0, 2.0, -4.8], toPos: [0.22, 1.28, -2.65], fromLook: [0, 0.85, 0], toLook: [0, 0.92, 0], fovFrom: 56, fovTo: 48, ease: 'snap' },
      { t0: 1.0, t1: 2.2, fromPos: [-1.55, 0.48, -1.85], toPos: [1.05, 0.78, -1.62], fromLook: [0, 0.86, 0], toLook: [0, 0.98, 0], fovFrom: 52, fovTo: 46, ease: 'smooth', roll: [-0.07, 0.07] },
      { t0: 2.2, t1: 3.1, fromPos: [0.16, 1.12, -1.48], toPos: [0.14, 1.12, -1.36], fromLook: [0, 1.02, 0], toLook: [0, 1.02, 0], fovFrom: 42, fovTo: 38, ease: 'linear' },
      { t0: 3.1, t1: 4.25, fromPos: [0.0, 0.92, -1.75], toPos: [0.0, 1.28, -3.95], fromLook: [0, 0.95, 0], toLook: [0, 1.08, 0], fovFrom: 60, fovTo: 48, ease: 'snap', shake: 0.16 },
      { t0: 4.25, t1: 7.0, fromPos: [0.0, 0.88, -3.45], toPos: [0.0, 1.24, -3.2], fromLook: [0, 1.02, 0], toLook: [0, 1.08, 0], orbit: [-0.62, 0.12], fovFrom: 50, fovTo: 46, ease: 'smooth' },
    ],
    sfx: [[0.02, 'drumroll'], [1.05, 'charge'], [2.25, 'shing'], [3.1, 'smashBoom'], [4.5, 'firework'], [5.0, 'firework'], [5.5, 'firework']],
    build(ctx) {
      // 전용 스타디움 균열 바닥 (회색 테스트 그리드 완전 커버!)
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(11, 48),
        new THREE.MeshBasicMaterial({ map: makeStadiumFloorTex(), transparent: true, opacity: 0.98, depthWrite: false }),
      );
      floor.rotation.x = -Math.PI / 2; floor.position.y = 0.015;
      floor.userData.ownTex = floor.material.map;
      ctx.add(floor);

      const rings = [0, 1, 2, 3].map((i) => {
        const r = makeRingMesh(0.42 + i * 0.1, 0.56 + i * 0.12, i % 2 ? '#ff6a1a' : '#ffd23a', 18);
        ctx.add(r); return r;
      });
      const paddle = makeFloatingPaddle('#d61c2e', '#ffd23a');
      ctx.add(paddle);
      const comet = makeCometBall('#ffffff', '#ffd23a', '#ffd23a', '#ff4a00');
      ctx.add(comet.group);

      return { floor, rings, paddle, comet, boomed: false, cutinImg: null, fwStep: 0 };
    },
    update(ctx, a) {
      const { floor, rings, paddle, comet } = ctx.p;
      floor.visible = ctx.viewMode !== 'plaza_near' || a < 6.8;
      floor.material.opacity = ctx.viewMode === 'plaza_near' ? 0.65 * (1 - seg(a, 6.2, 7.0)) : 0.98;

      if (a < 2.2) {
        const k = seg(a, 0.2, 2.0);
        ctx.body.position.y = -0.08 * Math.sin(k * Math.PI * 0.5);
        ctx.body.rotation.set(0.16 * k, 0.68 * k, 0);
      } else if (a < 3.1) {
        ctx.body.position.y = -0.08; ctx.body.rotation.set(0.16, 0.72, 0);
      } else if (a < 4.2) {
        const sw = easeOutCubic(seg(a, 3.1, 3.42));
        ctx.body.position.y = lerp(-0.08, 0.18, Math.sin(sw * Math.PI));
        ctx.body.rotation.set(lerp(0.16, -0.08, sw), lerp(0.72, -0.52, sw), 0);
      } else {
        const bk = easeSmooth(seg(a, 4.2, 4.9));
        ctx.body.position.y = Math.sin(a * 2.4) * 0.02;
        ctx.body.rotation.set(0, lerp(-0.52, 0, bk), 0);
      }

      if (a < 3.1) {
        paddle.position.set(0.54, 0.95 + Math.sin(a * 8) * 0.02, 0.22);
        paddle.rotation.set(0.15, -0.9, -0.8);
        paddle.scale.setScalar(1.45);
        comet.group.visible = true;
        comet.streak.visible = false;
        const bk = seg(a, 0.8, 2.2);
        comet.group.position.set(lerp(-0.68, -0.45, bk), lerp(0.95, 1.15, bk) + Math.sin(a * 12) * 0.025, -0.42);
        comet.group.scale.setScalar(0.85 + bk * 0.45);
        if (a > 0.7) ctx.emit([comet.group.position.x, comet.group.position.y, comet.group.position.z], { tex: 'dot', n: 2, color: GOLD, size: 0.08, life: 0.45, speed: 0.7, add: true, spread: 0.1 });
      } else if (a < 4.25) {
        const sw = easeOutCubic(seg(a, 3.1, 3.32));
        paddle.position.set(lerp(0.54, -0.45, sw), 1.05, lerp(0.22, -0.65, sw));
        paddle.rotation.set(0.3, lerp(-0.9, 1.1, sw), lerp(-0.8, 1.1, sw));
        paddle.scale.setScalar(1.65);
        const bt = seg(a, 3.1, 4.15);
        comet.group.visible = true;
        comet.streak.visible = true;
        comet.group.position.set(lerp(-0.15, 2.8, bt), lerp(1.12, 2.55, bt), lerp(-0.55, -8.2, bt));
        comet.group.lookAt(3.0, 2.8, -9.0);
        comet.group.scale.setScalar(1.45);
        ctx.emit([comet.group.position.x, comet.group.position.y, Math.max(-5, comet.group.position.z)], { tex: 'star4', n: 3, color: ['#ff6a1a', '#ffd23a'], size: 0.22, life: 0.42, speed: 1.5, add: true, spread: 0.16 });
      } else {
        paddle.position.set(0.46, 1.42, -0.1);
        paddle.rotation.set(0, Math.PI, -0.2);
        paddle.scale.setScalar(1.25);
        comet.group.visible = false;
      }

      ctx.setHandL(a < 4.2 ? V(-0.34, 1.05, -0.28) : V(-0.34, 0.65, 0.04));
      ctx.setHandR(a < 4.2 ? V(0.42, 0.98, -0.1) : V(0.4, 1.56, -0.05));

      if (a >= 3.1 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, 1.0, -0.5], { tex: 'star4', n: 44, color: ['#ff6a1a', '#ffd23a', '#ffffff'], size: 0.22, life: 1.1, speed: 4.8, add: true, spread: 0.1 });
        ctx.emit([0, 2.8, 0.3], { tex: 'pix', n: 60, color: GOLD, size: 0.06, life: 2.6, speed: 1.8, up: 0.5, g: 1.0, spin: 9, spread: 1.8 });
      }
      if (a < 3.1) ctx.p.boomed = false;

      rings.forEach((r, i) => {
        const rk = seg(a, 3.1 + i * 0.08, 4.35 + i * 0.14);
        r.scale.setScalar(lerp(0.6, 5.8 + i * 1.4, easeOutCubic(rk)));
        r.material.opacity = rk > 0 && rk < 1 ? (1 - rk) * 0.88 : 0;
      });

      // 상승 불티
      if (Math.random() < 0.4) ctx.emit([(Math.random() - 0.5) * 4.5, 0.1, (Math.random() - 0.5) * 3.5], { tex: 'dot', n: 1, color: ['#ff6a1a', '#ffd23a'], size: 0.08, life: 1.2, speed: 0.3, up: 1.8, add: true, spread: 0.15 });

      const fwAt = [4.4, 4.9, 5.45];
      if (a < 4.4) ctx.p.fwStep = 0;
      for (let i = ctx.p.fwStep; i < fwAt.length; i++) {
        if (a >= fwAt[i]) {
          ctx.p.fwStep = i + 1;
          ctx.emit([i === 1 ? 0 : (i === 0 ? -1.5 : 1.5), 2.5 + i * 0.2, 1.2], { tex: 'dot', n: 40, color: GOLD, size: 0.075, life: 1.2, speed: 3.0, g: 1.2, add: true, spread: 0.04 });
        }
      }

      if (ctx.ov) {
        ctx.ov.setLetterbox(a < 6.4 ? easeSmooth(seg(a, 0, 0.35)) : 1 - seg(a, 6.4, 7.0));
        ctx.ov.setVignette(0.75 * (1 - seg(a, 6.2, 7.0)));

        // Cut 3: 사선 삼중 테두리 실시간 흑백 아바타 컷인 + 4각 스파클
        if (a >= 2.2 && a < 3.1) {
          if (!ctx.p.cutinImg) ctx.p.cutinImg = captureAvatarCutin(ctx.renderer, ctx.camera, ctx.char, { accent: '#ffd23a', bg: '#0a0806' });
          const step = Math.floor(a * 14);
          ctx.ov.setCutin('last_smash_v2', {
            show: 1, slide: easeSnap(seg(a, 2.2, 2.42)),
            rim: '#ff8c1a', liveCanvas: ctx.p.cutinImg,
            title: 'MATCH POINT', sub: 'FINAL SMASH READY',
            titleColor: '#fff4c2', shadowColor: '#ff5500',
            punchX: (step % 2 ? 0.3 : -0.3), punchY: (step % 3 ? 2 : -2),
          });
          ctx.ov.setGlint(seg(a, 2.52, 2.95), { x: 46, y: 44, color: '#ffd23a' });
          ctx.ov.setBeta(0.72, '#ffd23a');
        } else {
          ctx.ov.setCutin('last_smash_v2', { show: 0 });
          ctx.ov.setGlint(0);
          ctx.ov.setBeta(a >= 3.22 && a < 4.0 ? (1 - seg(a, 3.22, 4.0)) * 0.65 : 0, '#ff8c1a');
        }

        // 2프레임 일본 애니 먹물 임팩트 반전!
        ctx.ov.setImpactFrame(a >= 3.1 && a < 3.16 ? 1 : a >= 3.16 && a < 3.22 ? 2 : 0, '#ff7714');

        // 흑섬식 황금·화염 번개 균열 + 필살기 띠
        const bk = a >= 3.22 && a < 4.15 ? 1 - seg(a, 3.55, 4.15) : 0;
        ctx.ov.setBolt(bk, '#ff7714', 1 + (1 - bk) * 0.08, (Math.floor(a * 24) % 2 ? 5 : -5));
        if (a >= 3.22 && a < 4.7) {
          const fade = 1 - seg(a, 4.25, 4.7);
          ctx.ov.setBand({
            show: fade, scale: lerp(1.3, 1.0, easeOutBack(seg(a, 3.22, 3.45))), y: 59, rotate: -3.5,
            seal: '決', sealBg: '#cc4400', sealBorder: '#ffd23a',
            title: 'LAST SMASH!', sub: 'CHAMPIONSHIP FINALE',
            accent: '#ff7714', accent2: '#ffd23a', titleColor: '#fff8d6',
          });
        } else {
          ctx.ov.setBand({ show: 0 });
        }
        ctx.ov.setFlash(a >= 3.22 && a < 3.4 ? (1 - seg(a, 3.22, 3.4)) * 0.48 : 0, '#fff2c2');
      }
    },
  },

  // ════════════════════════════════════════════════════════════════
  // [신화 2] 성운 강림 '코스믹 오버로드' (7.5s)
  // ════════════════════════════════════════════════════════════════
  cosmic: {
    id: 'cosmic', name: '코스믹 오버로드', grade: 'myth', len: 7.5, joinAt: 5.1,
    hasCutscene: true, backdrop: '/emote-bg/cosmic.webp',
    hands: ['open', 'open'],
    camCuts: [
      { t0: 0.0, t1: 1.3, fromPos: [0.0, 4.6, -4.5], toPos: [0.0, 1.62, -2.85], fromLook: [0, 0.85, 0], toLook: [0, 1.02, 0], fovFrom: 60, fovTo: 50, ease: 'snap' },
      { t0: 1.3, t1: 2.8, fromPos: [0.0, 1.2, -2.9], toPos: [0.0, 2.02, -2.55], fromLook: [0, 1.1, 0], toLook: [0, 1.45, 0], orbit: [-0.85, 1.35], fovFrom: 50, fovTo: 48, ease: 'smooth' },
      { t0: 2.8, t1: 4.0, fromPos: [0.25, 0.55, -1.95], toPos: [0.0, 0.62, -1.62], fromLook: [0, 1.55, 0], toLook: [0, 1.65, 0], fovFrom: 52, fovTo: 44, ease: 'in' },
      { t0: 4.0, t1: 5.4, fromPos: [0.0, 1.18, -2.2], toPos: [0.0, 1.72, -4.45], fromLook: [0, 1.25, 0], toLook: [0, 1.22, 0], fovFrom: 62, fovTo: 50, ease: 'snap', shake: 0.16 },
      { t0: 5.4, t1: 7.5, fromPos: [0.0, 1.62, -4.2], toPos: [0.0, 1.45, -3.45], fromLook: [0, 1.22, 0], toLook: [0, 1.12, 0], orbit: [0.22, 0.0], fovFrom: 50, fovTo: 48, ease: 'smooth' },
    ],
    sfx: [[0.02, 'warp'], [1.15, 'cosmicBuild'], [2.95, 'suction'], [4.0, 'supernova'], [5.4, 'ding']],
    build(ctx) {
      // 코스믹 흑요석 + 룬 바닥
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(11, 48),
        new THREE.MeshBasicMaterial({ map: makeCosmicFloorTex(), transparent: true, opacity: 0.98, depthWrite: false }),
      );
      floor.rotation.x = -Math.PI / 2; floor.position.y = 0.015;
      floor.userData.ownTex = floor.material.map;
      ctx.add(floor);

      // 크레이터·균열·강착 원반 고밀도 행성 (smashCutMeteor 수준!)
      const planet = makeCosmicPlanet();
      planet.group.position.set(0, 3.15, 5.1);
      planet.group.scale.setScalar(0.01);
      ctx.add(planet.group);

      // 무중력 부유 흑요석 파편 14개
      const chunkMat = new THREE.MeshStandardMaterial({ color: '#45306e', emissive: '#6b3fa0', emissiveIntensity: 0.3, roughness: 0.65, flatShading: true });
      const chunks = Array.from({ length: 14 }, (_, i) => {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12 + (i % 4) * 0.055, 0), chunkMat);
        const ang = (i / 14) * Math.PI * 2;
        const r = 1.45 + (i % 3) * 0.65;
        ctx.add(m);
        return { m, ang, r, y0: 0.12, y1: 0.9 + (i % 5) * 0.42, spd: (i % 2 ? 1 : -1) * (0.4 + (i % 3) * 0.25) };
      });

      // 초신성 다각 충격파 링 3겹 (하얀 돔 대신 날카로운 링!)
      const novaRings = [0, 1, 2].map((i) => {
        const r = makeRingMesh(0.45, 0.65, i === 0 ? '#ffffff' : i === 1 ? '#b8ecff' : '#ffd978', 24);
        ctx.add(r); return r;
      });

      // 궤도 에너지 구슬 2개
      const orbs = [-1, 1].map((s) => {
        const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), new THREE.MeshStandardMaterial({ color: s < 0 ? '#b8ecff' : '#ffd978', emissive: s < 0 ? '#6ad6ff' : '#ffaa22', emissiveIntensity: 1.2 }));
        ctx.add(o); return o;
      });

      // 우주 번개
      const boltPos = new Float32Array(6 * 6 * 2 * 3);
      const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
      const bolts = new THREE.LineSegments(boltGeo, new THREE.LineBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0, blending: THREE.AdditiveBlending }));
      ctx.add(bolts);

      return { floor, planet, chunks, novaRings, orbs, bolts, boomed: false, nextBolt: 0 };
    },
    update(ctx, a) {
      const { floor, planet, chunks, novaRings, orbs, bolts } = ctx.p;
      floor.rotation.z = a * 0.22;
      floor.material.opacity = ctx.viewMode === 'plaza_near' ? 0.68 * (1 - seg(a, 6.5, 7.5)) : 0.98;

      const pk = easeOutBack(seg(a, 0.85, 2.0));
      planet.group.scale.setScalar(Math.max(0.01, pk * 1.08));
      planet.crust.rotation.y = a * 0.28;
      planet.crack.rotation.y = a * 0.28;
      planet.ring.rotation.z = a * 0.35;

      // 부유 흑요석 파편
      const floatK = easeSmooth(seg(a, 0.3, 1.8));
      chunks.forEach((c, i) => {
        const ang = c.ang + a * c.spd;
        const burst = a >= 4.0 ? easeOutCubic(seg(a, 4.0, 5.2)) * 1.8 : 0;
        const r = c.r + burst;
        c.m.position.set(Math.cos(ang) * r, lerp(c.y0, c.y1, floatK) + Math.sin(a * 2.5 + i) * 0.14, Math.sin(ang) * r);
        c.m.rotation.set(a * 1.1 + i, a * 0.8, i);
      });

      let liftY = 0;
      if (a < 1.3) liftY = 0;
      else if (a < 2.8) liftY = lerp(0, 0.85, easeSmooth(seg(a, 1.3, 2.6)));
      else if (a < 4.0) liftY = 0.85 + Math.sin(a * 6) * 0.04;
      else if (a < 5.4) liftY = lerp(0.85, 0.35, easeOutCubic(seg(a, 4.0, 5.2)));
      else liftY = 0.25 + Math.sin(a * 2.5) * 0.04;
      ctx.body.position.y = liftY;
      ctx.body.rotation.x = a < 2.6 ? lerp(0.24, -0.16, seg(a, 1.2, 2.6)) : -0.1 * (1 - seg(a, 4.2, 5.6));

      orbs.forEach((o, i) => {
        const s = i ? 1 : -1;
        o.rotation.y = a * 4;
        if (a < 2.8) {
          const ang = a * 4.2 + i * Math.PI;
          o.position.set(Math.cos(ang) * 0.72, liftY + 0.9 + Math.sin(a * 3 + i) * 0.14, Math.sin(ang) * 0.72);
          o.scale.setScalar(lerp(0.2, 1.2, seg(a, 0.9, 2.2)));
        } else if (a < 4.0) {
          const k = easeInCubic(seg(a, 2.8, 3.95));
          o.position.set(lerp(s * 0.65, 0, k), liftY + 1.0, lerp(0, -0.35, k));
          o.scale.setScalar(lerp(1.2, 0.5, k));
        } else {
          o.position.set(s * 0.98, liftY + 0.85 + Math.sin(a * 3 + i) * 0.1, -0.15);
          o.scale.setScalar(0.85 * (1 - seg(a, 6.4, 7.5)));
        }
      });

      ctx.setHandL(a < 4.0 ? V(-0.42, 1.28, -0.12) : V(-0.46, 0.82, -0.05));
      ctx.setHandR(a < 4.0 ? V(0.42, 1.28, -0.12) : V(0.46, 0.82, -0.05));

      if (a >= 2.2 && a < 4.2) {
        bolts.material.opacity = 0.92;
        if (a >= ctx.p.nextBolt || a < 2.25) {
          ctx.p.nextBolt = a + 0.06;
          const pos = bolts.geometry.attributes.position.array;
          let idx = 0;
          for (let b = 0; b < 6; b++) {
            const ang = (b / 6) * Math.PI * 2 + a * 2;
            let x = Math.cos(ang) * 1.5, y = 3.2, z = Math.sin(ang) * 1.5;
            for (let s = 0; s < 6; s++) {
              const nx = lerp(x, 0, 0.25) + (Math.random() - 0.5) * 0.35;
              const ny = lerp(y, liftY + 0.9, 0.28);
              const nz = lerp(z, 0, 0.25) + (Math.random() - 0.5) * 0.35;
              pos[idx++] = x; pos[idx++] = y; pos[idx++] = z;
              pos[idx++] = nx; pos[idx++] = ny; pos[idx++] = nz;
              x = nx; y = ny; z = nz;
            }
          }
          bolts.geometry.attributes.position.needsUpdate = true;
        }
      } else bolts.material.opacity = 0;

      if (a >= 4.0 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, liftY + 0.9, 0], { tex: 'star4', n: 58, color: ['#b8ecff', '#ffd978', '#b197fc', '#ffffff'], size: 0.22, life: 1.5, speed: 5.4, add: true, spread: 0.1 });
      }
      if (a < 4.0) ctx.p.boomed = false;

      novaRings.forEach((r, i) => {
        const nk = seg(a, 4.0 + i * 0.08, 5.25 + i * 0.12);
        r.position.y = liftY + 0.8;
        r.scale.setScalar(lerp(0.4, 8.2 + i * 2.0, easeOutCubic(nk)));
        r.material.opacity = nk > 0 && nk < 1 ? (1 - nk) * 0.85 : 0;
      });

      if (a > 0.6 && Math.random() < 0.38) {
        ctx.emit([(Math.random() - 0.5) * 5, 0.4 + Math.random() * 3.4, (Math.random() - 0.5) * 4], { tex: 'star4', n: 1, color: ['#ffd978', '#b8ecff'], size: 0.12, life: 0.9, speed: 0.2, up: 0.3, add: true, spread: 0.1 });
      }

      if (ctx.ov) {
        ctx.ov.setLetterbox(a < 6.8 ? easeSmooth(seg(a, 0, 0.42)) : 1 - seg(a, 6.8, 7.5));
        ctx.ov.setVignette(0.72 * (1 - seg(a, 6.6, 7.5)));

        // 2프레임 임팩트 반전 + 우주 번개 균열
        ctx.ov.setImpactFrame(a >= 4.0 && a < 4.07 ? 1 : a >= 4.07 && a < 4.14 ? 2 : 0, '#7c3aed');
        const bk = a >= 4.14 && a < 5.05 ? 1 - seg(a, 4.5, 5.05) : 0;
        ctx.ov.setBolt(bk, '#8b5cf6', 1 + (1 - bk) * 0.08, (Math.floor(a * 24) % 2 ? 4 : -4));
        ctx.ov.setBeta(a >= 2.9 && a < 4.0 ? 0.52 : (bk * 0.5), '#b8ecff');

        if (a >= 2.9 && a < 4.0) {
          ctx.ov.setBand({
            show: 1 - seg(a, 3.75, 4.0), scale: lerp(1.25, 1.0, easeOutBack(seg(a, 2.9, 3.18))), y: 60, rotate: -2.4,
            seal: '星', sealBg: '#4c1d95', sealBorder: '#b8ecff',
            title: 'OVERLORD', sub: 'COSMIC ASCENSION',
            accent: '#8b5cf6', accent2: '#ffd978', titleColor: '#e6f7ff',
          });
        } else {
          ctx.ov.setBand({ show: 0 });
        }
        ctx.ov.setFlash(a >= 4.14 && a < 4.35 ? (1 - seg(a, 4.14, 4.35)) * 0.45 : 0, '#d8f4ff');
      }
    },
  },

  // ════════════════════════════════════════════════════════════════
  // [신화 3] T1 페이커 헌정 '침묵의 대관식 (SHHH...)' (7.5s)
  // '도서관 봉인' 서사 · t1-stage.webp + t1-shhh-cutin.webp + 흑섬 번개 + 우승 별 6개
  // ════════════════════════════════════════════════════════════════
  t1_myth: {
    id: 't1_myth', name: '침묵의 대관식 (SHHH...)', grade: 'myth', len: 7.5, joinAt: 4.8,
    hasCutscene: true, backdrop: '/emote-bg/t1-stage.webp',
    hands: ['ball', 'point'],
    camCuts: [
      { t0: 0.0, t1: 1.8, fromPos: [0.0, 1.85, -4.8], toPos: [0.22, 1.35, -2.5], fromLook: [0, 0.95, 0], toLook: [0, 1.02, 0], fovFrom: 56, fovTo: 48, ease: 'snap' },
      { t0: 1.8, t1: 2.6, fromPos: [1.4, 1.16, -1.65], toPos: [0.16, 1.14, -1.4], fromLook: [0, 1.02, 0], toLook: [0, 1.06, 0], fovFrom: 46, fovTo: 40, ease: 'smooth' },
      { t0: 2.6, t1: 4.0, fromPos: [0.12, 1.14, -1.32], toPos: [0.08, 1.14, -1.24], fromLook: [0, 1.06, 0], toLook: [0, 1.06, 0], fovFrom: 38, fovTo: 36, ease: 'linear' },
      { t0: 4.0, t1: 5.7, fromPos: [0.0, 0.92, -1.85], toPos: [0.0, 1.15, -4.15], fromLook: [0, 1.05, 0], toLook: [0, 1.4, 0.4], fovFrom: 60, fovTo: 48, ease: 'snap', shake: 0.16 },
      { t0: 5.7, t1: 7.5, fromPos: [0.0, 1.15, -4.15], toPos: [0.0, 1.26, -3.92], fromLook: [0, 1.4, 0.4], toLook: [0, 1.36, 0.35], fovFrom: 48, fovTo: 46, ease: 'smooth' },
    ],
    sfx: [[0.02, 't1Intro'], [2.6, 'hardCut'], [2.72, 'whisperShh'], [3.42, 'heartbeat'], [4.0, 't1Drop'], [4.5, 'firework'], [5.1, 'firework'], [5.6, 'firework']],
    build(ctx) {
      // 컷인 일러스트 사전 로드
      if (typeof Image !== 'undefined') { const pre = new Image(); pre.src = '/emote-bg/t1-shhh-cutin.webp'; }

      // T1 흑요석 & 샴페인 골드 아레나 바닥
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(11, 48),
        new THREE.MeshBasicMaterial({ map: makeT1FloorTex(), transparent: true, opacity: 0.98, depthWrite: false }),
      );
      floor.rotation.x = -Math.PI / 2; floor.position.y = 0.015;
      floor.userData.ownTex = floor.material.map;
      ctx.add(floor);

      // 대형 로열 새틴 진홍 T1 깃발 3기 (t1-logo.webp 재활용!)
      const banners = [];
      const specs = [
        { x: 1.05, z: 1.3, w: 2.15, h: 1.18, poleH: 3.15 },
        { x: -1.18, z: 1.72, w: 1.65, h: 0.92, poleH: 2.75 },
        { x: 2.38, z: 1.92, w: 1.65, h: 0.92, poleH: 2.65 },
      ];
      for (const spec of specs) {
        let b = null;
        b = makeBanner({
          w: spec.w, h: spec.h, poleH: spec.poleH, poleColor: '#1f1e26', knobColor: T1_GOLD,
          draw(g, W, H) {
            const gr = g.createLinearGradient(0, 0, W, H);
            gr.addColorStop(0, '#5a0010'); gr.addColorStop(0.5, T1_RED); gr.addColorStop(1, '#3d000b');
            g.fillStyle = gr; g.fillRect(0, 0, W, H);
            g.fillStyle = 'rgba(245,210,138,0.08)';
            g.beginPath(); g.moveTo(W * 0.15, 0); g.lineTo(W * 0.45, 0); g.lineTo(W * 0.25, H); g.lineTo(0, H); g.fill();
            g.strokeStyle = T1_GOLD; g.lineWidth = 20; g.strokeRect(18, 18, W - 36, H - 36);
            g.strokeStyle = 'rgba(255,244,210,0.55)'; g.lineWidth = 4; g.strokeRect(36, 36, W - 72, H - 72);
            const img = loadImg(t1LogoUrl, () => b?.redraw());
            if (img.complete && img.naturalWidth) {
              const lw = W * 0.66, lh = lw * img.naturalHeight / img.naturalWidth;
              g.drawImage(img, (W - lw) / 2, (H - lh) / 2, lw, lh);
            }
          },
        });
        b.group.position.set(spec.x, -4.2, spec.z);
        ctx.add(b.group);
        banners.push(b);
      }

      // 우승 별 6개 (★ × 6: 2013·2015·2016·2023·2024·2025)
      const stars3D = Array.from({ length: 6 }, (_, i) => {
        const s = makeStar3D(0.18, 0.08, T1_GOLD);
        const t = (i / 5) - 0.5;
        s.position.set(t * 2.55, 2.55 + Math.cos(t * Math.PI) * 0.52, 1.2);
        s.scale.setScalar(0.01);
        ctx.add(s); return s;
      });

      const redRing = makeRingMesh(0.45, 0.68, T1_RED, 20);
      const goldRing = makeRingMesh(0.75, 0.92, T1_GOLD, 20);
      ctx.add(redRing, goldRing);

      return { floor, banners, stars3D, redRing, goldRing, boomed: false, fwStep: 0 };
    },
    update(ctx, a) {
      const { floor, banners, stars3D, redRing, goldRing } = ctx.p;
      floor.material.opacity = ctx.viewMode === 'plaza_near' ? 0.7 * (1 - seg(a, 6.6, 7.5)) : 0.98;

      ctx.body.rotation.y = a < 1.35 ? lerp(Math.PI, 0, easeSmooth(seg(a, 0, 1.35))) : 0;
      ctx.body.rotation.x = a >= 1.4 && a < 2.6 ? lerp(0.18, -0.05, seg(a, 1.8, 2.5)) : 0;

      if (a < 1.8) {
        ctx.setHandL(V(-0.32, 0.62, 0.05)); ctx.setHandR(V(0.32, 0.62, 0.05));
      } else if (a < 4.0) {
        const sk = easeOutCubic(seg(a, 1.8, 2.35));
        ctx.setHandL(V(-0.3, 0.58, 0.04));
        ctx.setHandR(V(lerp(0.32, 0.0, sk), lerp(0.62, 1.12, sk), lerp(0.05, -0.22, sk)));
      } else {
        const dk = easeSmooth(seg(a, 4.0, 4.7));
        ctx.setHandL(V(-0.34, 0.62, 0.04));
        ctx.setHandR(V(lerp(0.0, 0.34, dk), lerp(1.12, 0.72, dk), lerp(-0.22, -0.06, dk)));
      }

      const isFreeze = a >= 2.6 && a < 4.0;
      banners.forEach((b, i) => {
        const bk = easeOutBack(seg(a, 4.0 + i * 0.08, 4.65 + i * 0.08));
        b.group.position.y = lerp(-4.2, 0, bk);
        b.tick(isFreeze ? 2.6 : a, a >= 4.0 ? 1.15 : 0.3);
      });

      stars3D.forEach((s, i) => {
        const sk = easeOutBack(seg(a, 4.12 + i * 0.1, 4.56 + i * 0.1));
        s.scale.setScalar(Math.max(0.01, sk * (1 + Math.sin(a * 4 + i) * 0.07)));
        s.rotation.y = a * 1.4 + i;
      });

      if (a >= 4.0 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, 1.4, 0.2], { tex: 'star4', n: 54, color: [T1_RED, T1_GOLD, '#ffffff'], size: 0.22, life: 1.4, speed: 5.0, add: true, spread: 0.12 });
        ctx.emit([0, 3.3, 0.5], { tex: 'pix', n: 75, color: [T1_RED, T1_GOLD], size: 0.06, life: 2.9, speed: 1.6, up: 0.4, g: 0.9, wob: 0.5, spin: 8, spread: 2.2 });
      }
      if (a < 4.0) ctx.p.boomed = false;

      const rk = seg(a, 4.0, 5.2);
      redRing.scale.setScalar(lerp(0.5, 6.5, easeOutCubic(rk))); redRing.material.opacity = rk > 0 && rk < 1 ? (1 - rk) * 0.9 : 0;
      goldRing.scale.setScalar(lerp(0.4, 5.4, easeOutCubic(seg(a, 4.12, 5.4)))); goldRing.material.opacity = rk > 0.08 && rk < 1 ? (1 - rk) * 0.8 : 0;

      if (!isFreeze && a < 4.0 && Math.random() < 0.4) {
        ctx.emit([(Math.random() - 0.5) * 4.5, 0.15, (Math.random() - 0.5) * 3.5], { tex: 'dot', n: 1, color: [T1_RED, T1_GOLD], size: 0.08, life: 1.2, speed: 0.3, up: 1.7, add: true, spread: 0.2 });
      }
      const fwAt = [4.45, 5.05, 5.65];
      if (a < 4.45) ctx.p.fwStep = 0;
      for (let i = ctx.p.fwStep; i < fwAt.length; i++) {
        if (a >= fwAt[i]) {
          ctx.p.fwStep = i + 1;
          ctx.emit([i === 1 ? 0 : (i === 0 ? -1.6 : 1.6), 2.8, 1.35], { tex: 'dot', n: 40, color: [T1_RED, T1_GOLD, '#ffffff'], size: 0.08, life: 1.25, speed: 3.0, g: 1.15, add: true, spread: 0.04 });
        }
      }

      if (ctx.ov) {
        ctx.ov.setLetterbox(a < 6.9 ? easeSmooth(seg(a, 0, 0.38)) : 1 - seg(a, 6.9, 7.5));
        ctx.ov.setVignette(0.75 * (1 - seg(a, 6.8, 7.5) * 0.4));

        // 2.6~4.0s 도서관 봉인 정적: 완전 흑백 + 진홍 포인트 컬러 + 고퀄리티 일본 애니 컷인(t1-shhh-cutin.webp)!
        const grayK = a < 2.6 ? seg(a, 1.9, 2.6) : (a < 4.0 ? 1 : 1 - seg(a, 4.0, 4.25));
        ctx.ov.setGrade({
          gray: grayK, contrast: 1 + grayK * 0.45,
          tint: grayK > 0.1 ? `radial-gradient(circle at 50% 45%, rgba(226,1,45,${(0.14 * grayK).toFixed(2)}), rgba(6,6,10,${(0.4 * grayK).toFixed(2)}))` : '',
          opacity: grayK > 0.02 ? 1 : 0,
        });

        if (a >= 2.6 && a < 4.0) {
          const step = Math.floor(a * 14);
          ctx.ov.setCutin('t1_shhh_anime', {
            show: 1, slide: easeSnap(seg(a, 2.6, 2.8)),
            rim: T1_RED, artUrl: '/emote-bg/t1-shhh-cutin.webp',
            title: a < 3.35 ? 'SHHH...' : 'SILENCE',
            sub: 'THE LIBRARY IS CLOSED',
            titleColor: '#fff6e4', shadowColor: T1_RED,
            punchX: step % 2 ? 0.25 : -0.25, punchY: step % 3 ? 1.5 : -1.5,
          });
          ctx.ov.setGlint(seg(a, 3.05, 3.55), { x: 37, y: 31, color: T1_RED });
          ctx.ov.setBeta(0.32, T1_RED);
        } else {
          ctx.ov.setCutin('t1_shhh_anime', { show: 0 });
          ctx.ov.setGlint(0);
          ctx.ov.setBeta(a >= 4.14 && a < 4.75 ? (1 - seg(a, 4.14, 4.75)) * 0.58 : 0, T1_RED);
        }

        // 4.0~4.14s 2프레임 진홍·흑백 먹물 임팩트 + 흑섬식 번개 균열!
        ctx.ov.setImpactFrame(a >= 4.0 && a < 4.07 ? 1 : a >= 4.07 && a < 4.14 ? 2 : 0, T1_RED);
        const bk = a >= 4.14 && a < 5.0 ? 1 - seg(a, 4.5, 5.0) : 0;
        ctx.ov.setBolt(bk, T1_RED, 1 + (1 - bk) * 0.08, (Math.floor(a * 24) % 2 ? 5 : -5));

        // 대관식 사선 띠 + 상단 우승 별 6개
        if (a >= 4.14) {
          const fade = 1 - seg(a, 6.3, 7.15);
          ctx.ov.setBand({
            show: fade, scale: lerp(1.28, 1.0, easeOutBack(seg(a, 4.14, 4.42))), y: 61, rotate: -2.2,
            seal: '王', sealBg: '#a8001f', sealBorder: T1_GOLD,
            title: 'THE KING', sub: 'SIX-TIME CHAMPION',
            accent: T1_RED, accent2: T1_GOLD, titleColor: '#fff4d2',
          });
          ctx.ov.setStars(seg(a, 4.14, 4.95) * (a > 6.8 ? 1 - seg(a, 6.8, 7.5) : 1));
        } else {
          ctx.ov.setBand({ show: 0 });
          ctx.ov.setStars(0);
        }

        ctx.ov.setFlash(a >= 4.14 && a < 4.34 ? (1 - seg(a, 4.14, 4.34)) * 0.48 : 0, '#ffccd5');
      }
    },
  },
};

export const EMOTE_NEW_IDS = Object.keys(EMOTES_NEW);

export function playNewEmote(char, id, opts = {}) {
  const def = EMOTES_NEW[id];
  if (!def || !char) return null;
  const {
    viewMode = 'victory',
    camera = null,
    renderer = null,
    sound = true,
    match = null,
    onResultShow = null,
    useOverlay = true,
  } = opts;

  const isNear = viewMode === 'plaza_near';
  const show2D = useOverlay && !isNear && (def.hasCutscene || def.grade === 'legend');
  const ov = show2D ? createCinemaOverlay() : null;
  const audio = createCinemaAudio();

  const rootScene = findRootScene(char.group);
  const bgEntry = !isNear && def.backdrop ? loadBackdropTex(def.backdrop) : null;

  const props = new THREE.Group();
  char.group.add(props);
  const fx = createFx(props, 460);

  const own = !!char.parts?.().outfit?.ownArms;
  const body = char.body;
  const save = {
    off: char.hands?.off?.visible ?? true,
    pad: char.hands?.paddle?.visible ?? true,
    arm: char.arm?.visible ?? true,
    rotY: char.group.rotation.y,
    pos: char.group.position.clone(),
    fov: camera?.fov ?? 50,
    camPos: camera?.position.clone() ?? null,
    camQuat: camera?.quaternion.clone() ?? null,
    sceneBg: rootScene?.background ?? null,
    sceneFog: rootScene?.fog ?? null,
  };
  const handL = !own && def.hands?.[0] ? makeHand(def.hands[0], -1, '#f6f5f1', false) : null;
  const handR = !own && def.hands?.[1] ? makeHand(def.hands[1], 1, '#f6f5f1', false) : null;
  if (handL) { handL.userData.fingers.scale.setScalar(1); body.add(handL); }
  if (handR) { handR.userData.fingers.scale.setScalar(1); body.add(handR); }

  if (char.hands?.off) char.hands.off.visible = false;
  if (char.arm) char.arm.visible = false;

  const ctx = {
    char, body, props, renderer, camera, viewMode, match, ov, audio, own, p: null,
    add(...objs) { for (const o of objs) props.add(o); return objs[0]; },
    emit(pos, o) { fx.hit((e) => e(o), pos, 0, 1); },
    cheer() { char.cheerT = performance.now() / 1000; },
    setHandL(v) { if (handL) { handL.visible = true; handL.position.copy(v); } },
    setHandR(v) { if (handR) { handR.visible = true; handR.position.copy(v); } },
  };
  ctx.p = def.build(ctx);

  let prevA = 0, resultShown = false;
  const tick = (a, dtOverride = null) => {
    const dt = dtOverride ?? Math.max(0, Math.min(0.1, a - prevA));
    prevA = a;
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1);

    // 신화급 전용 고해상도 AI 배경 자동 적용 (시전자·승리 포즈·가챠샵)
    if (rootScene && bgEntry?.ready && bgEntry.tex) {
      fitBackdropCover(bgEntry.tex, camera?.aspect || 16 / 9);
      rootScene.background = bgEntry.tex;
      rootScene.fog = null;
    }

    def.update(ctx, a, dt);
    fx.update(dt);

    if (!isNear && camera && def.camCuts) {
      applyCinemaCam(camera, char, def.camCuts, a, save.fov);
    }

    audio.tickCues(def.sfx, a, sound);

    if (onResultShow && def.hasCutscene && !resultShown && a >= def.len - 2.0) {
      resultShown = true;
      onResultShow();
    }
    if (ov && viewMode === 'gacha') ov.setBadge(`${def.grade === 'myth' ? '신화' : '전설'} · ${def.name}`);
  };

  const clear = () => {
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1);
    char.group.rotation.y = save.rotY;
    char.group.position.copy(save.pos);
    if (handL) { body.remove(handL); handL.userData.mat?.dispose(); }
    if (handR) { body.remove(handR); handR.userData.mat?.dispose(); }
    if (char.hands?.off) char.hands.off.visible = save.off;
    if (char.hands?.paddle) char.hands.paddle.visible = save.pad;
    if (char.arm) char.arm.visible = save.arm;
    char.group.remove(props);
    disposeTree(props);
    ov?.clear();
    audio.dispose();
    if (rootScene && !isNear && def.backdrop) {
      rootScene.background = save.sceneBg;
      rootScene.fog = save.sceneFog;
    }
    if (camera && save.camPos && !isNear) {
      camera.fov = save.fov; camera.updateProjectionMatrix();
      camera.position.copy(save.camPos);
      camera.quaternion.copy(save.camQuat);
    }
  };

  return { tick, clear, id, def, audio, resetAudio: () => audio.reset() };
}
