// 🏆 신규 전설 2종 · 신화 3종 감정표현(승리 포즈) 제작 모듈 (docs/dev/emotes-new-spec.md)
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
  clamp01,
  createCinemaAudio,
  createCinemaOverlay,
  disposeTree,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  easeSmooth,
  lerp,
  makeBanner,
  makeFloatingPaddle,
  makeMagicCircleTex,
  makePillarMesh,
  makeRingMesh,
  makeStar3D,
  seg,
} from './emoteCinema.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GOLD = ['#ffd23a', '#fff3b8', '#ff9f1c'];
const RAINBOW = ['#ff5f7e', '#ffab40', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
const T1_RED = '#e2012d';
const T1_GOLD = '#f5d28a';
const T1_BLACK = '#0a0a0d';

// 그림 파일 캐시 (t1-logo.webp)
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

// ── 오락실 픽셀 전광판 캔버스 드로우
function drawArcadeBoard(cv, { scoreText, rallyText, isRecord, pulse }) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  // 레트로 프레임
  g.fillStyle = '#120d26';
  g.fillRect(16, 16, W - 32, H - 32);
  g.strokeStyle = pulse ? '#ffd43b' : '#42f0ff';
  g.lineWidth = 14;
  g.strokeRect(22, 22, W - 44, H - 44);
  g.strokeStyle = '#ff4dab';
  g.lineWidth = 6;
  g.strokeRect(38, 38, W - 76, H - 76);

  // 스캔라인 느낌
  g.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 44; y < H - 44; y += 14) g.fillRect(42, y, W - 84, 4);

  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 108px monospace';
  g.fillStyle = '#ffd43b';
  g.shadowColor = '#ff7b00'; g.shadowBlur = 18;
  g.fillText('WINNER!', W / 2, 132);
  g.shadowBlur = 0;

  g.font = '800 54px monospace';
  g.fillStyle = '#7bf5ff';
  g.fillText(scoreText, W / 2, 242);

  g.font = '700 40px monospace';
  g.fillStyle = '#ffffff';
  g.fillText(rallyText, W / 2, 318);

  if (isRecord && pulse) {
    g.font = '900 48px monospace';
    g.fillStyle = '#ff5f8f';
    g.fillText('★ NEW RECORD! ★', W / 2, 398);
  }
}

// ── 5종 명세표 (메타 · 카메라 · 사운드 큐 · 3D 연출)
export const EMOTES_NEW = {
  // ════════════════════════════════════════════════════════════════
  // [전설 1] 슬로모션 호머런 (4.5s)
  // ════════════════════════════════════════════════════════════════
  homerun: {
    id: 'homerun', name: '슬로모션 호머런', grade: 'legend', len: 4.5, joinAt: 2.8,
    hands: ['fist', 'fist'],
    camCuts: [
      { t0: 0.0, t1: 0.65, fromPos: [0.45, 1.48, -2.6], toPos: [0.42, 1.45, -2.55], fromLook: [0, 0.78, 0], toLook: [0, 0.8, 0], fovFrom: 48, fovTo: 48, ease: 'smooth' },
      // 짧은 1컷 이동: 로우앵글 줌인
      { t0: 0.65, t1: 1.45, fromPos: [0.42, 1.45, -2.55], toPos: [-0.85, 0.92, -2.05], fromLook: [0, 0.8, 0], toLook: [0.1, 0.95, 0], fovFrom: 48, fovTo: 54, ease: 'out', shake: 0.04 },
      { t0: 1.45, t1: 4.5, fromPos: [-0.85, 0.92, -2.05], toPos: [-0.55, 1.18, -2.55], fromLook: [0.1, 0.95, 0], toLook: [0, 1.0, 0.15], fovFrom: 54, fovTo: 50, ease: 'smooth' },
    ],
    sfx: [[0.15, 'windup'], [0.85, 'crack'], [1.05, 'whoosh'], [1.55, 'ding'], [2.2, 'roar'], [2.35, 'fanfare']],
    build(ctx) {
      const paddle = makeFloatingPaddle('#e0333c', '#ffd23a');
      ctx.add(paddle);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 20, 16),
        new THREE.MeshStandardMaterial({ color: '#fff3a8', emissive: '#ffaa00', emissiveIntensity: 1.1, roughness: 0.2 }),
      );
      ctx.add(ball);
      const ring1 = makeRingMesh(0.32, 0.45, '#ffd23a');
      const ring2 = makeRingMesh(0.55, 0.66, '#fff0b8');
      ctx.add(ring1); ctx.add(ring2);
      const pillarL = makePillarMesh(0.14, 0.85, 5.2, '#ffe9a8'); pillarL.position.set(-0.9, 0, 0.85); pillarL.rotation.z = -0.18;
      const pillarR = makePillarMesh(0.14, 0.85, 5.2, '#ffe9a8'); pillarR.position.set(0.9, 0, 0.85); pillarR.rotation.z = 0.18;
      ctx.add(pillarL); ctx.add(pillarR);

      const banner = makeBanner({
        w: 2.35, h: 0.95, poleH: 2.75, knobColor: '#ffd23a',
        draw(g, W, H) {
          const gr = g.createLinearGradient(0, 0, W, H);
          gr.addColorStop(0, '#b81d24'); gr.addColorStop(0.5, '#e0333c'); gr.addColorStop(1, '#8c1018');
          g.fillStyle = gr; g.fillRect(0, 0, W, H);
          g.strokeStyle = '#ffd23a'; g.lineWidth = 22; g.strokeRect(18, 18, W - 36, H - 36);
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = '900 132px sans-serif'; g.fillStyle = '#fff5c8';
          g.fillText('CHAMPION!', W / 2, H / 2 + 4);
        },
      });
      banner.group.position.set(1.22, -3.2, 0.95);
      ctx.add(banner.group);

      return { paddle, ball, ring1, ring2, pillarL, pillarR, banner, boomed: false, cheered: false };
    },
    update(ctx, a) {
      const { paddle, ball, ring1, ring2, pillarL, pillarR, banner } = ctx.p;
      // 스윙(슬로모 구간 0.72~1.12)
      const prep = seg(a, 0, 0.7);
      const swing = a < 0.7 ? 0 : a < 1.12 ? easeSmooth(seg(a, 0.7, 1.12)) * 0.65 : 0.65 + easeOutCubic(seg(a, 1.12, 1.5)) * 0.35;
      const bodyTwist = lerp(0, 0.68, prep) - lerp(0, 1.48, swing) + lerp(0, 0.8, seg(a, 2.1, 2.8));
      ctx.body.rotation.y = bodyTwist;
      ctx.body.rotation.x = lerp(0, -0.1, prep) + lerp(0, 0.14, seg(a, 0.82, 1.3)) - lerp(0, 0.14, seg(a, 2.1, 2.8));
      ctx.body.position.y = Math.sin(seg(a, 2.2, 2.6) * Math.PI) * 0.12;

      // 떠 있는 탁구채 (일반 아바타·팔 있는 옷 공통 임팩트!)
      if (a < 2.2) {
        const ang = lerp(-1.2, 1.9, swing);
        paddle.visible = true;
        paddle.position.set(Math.sin(ang) * 0.52, 0.82 + lerp(0.05, 0.28, swing), -Math.cos(ang) * 0.42 - 0.12);
        paddle.rotation.set(0.25, -ang * 0.8, lerp(-1.1, 0.85, swing));
        paddle.scale.setScalar(1.35 + (a > 0.78 && a < 1.05 ? 0.35 : 0));
      } else {
        const pShow = seg(a, 2.2, 2.6);
        paddle.visible = true;
        paddle.position.set(lerp(0.42, 0.38, pShow), lerp(1.05, 1.42, pShow), -0.12);
        paddle.rotation.set(0, Math.PI, -0.25);
        paddle.scale.setScalar(1.15);
      }

      // 손 (팔 있는 옷은 자동 숨김)
      ctx.setHandL(a < 2.1 ? V(-0.34, 0.86, -0.18) : V(-0.32, 0.62, 0.02));
      ctx.setHandR(a < 2.1 ? V(paddle.position.x * 0.8, paddle.position.y - 0.05, paddle.position.z * 0.7) : V(0.38, 1.56, -0.05));

      // 거대 황금 공 발사 궤적
      if (a < 0.85) {
        const t = seg(a, 0.15, 0.85);
        ball.visible = true;
        ball.position.set(lerp(-0.95, 0.02, t), lerp(1.25, 0.88, t), lerp(-1.7, -0.52, t));
        ball.scale.setScalar(lerp(0.9, 2.0, t));
      } else {
        const t = seg(a, 0.85, 2.45);
        ball.visible = t < 0.98;
        ball.position.set(lerp(0.02, 2.8, t), 0.88 + t * 5.2 - t * t * 0.9, lerp(-0.52, -7.2, t));
        ball.scale.setScalar(2.2 * (1 - t * 0.4));
        if (t < 0.85) ctx.emit([ball.position.x, ball.position.y, ball.position.z], { tex: 'star4', n: 2, color: GOLD, size: 0.18, life: 0.38, speed: 0.35, add: true, spread: 0.08 });
      }

      // 타격 순간 폭발
      if (a >= 0.85 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, 0.9, -0.5], { tex: 'star4', n: 26, color: GOLD, size: 0.16, life: 0.85, speed: 3.2, add: true, spread: 0.08 });
        ctx.emit([0, 0.9, -0.5], { tex: 'glow', n: 1, color: '#fff2aa', size: 0.85, grow: 2.6, life: 0.35, add: true, spread: 0 });
      }
      if (a < 0.85) ctx.p.boomed = false;

      // 바닥 충격파 링
      const rk1 = seg(a, 0.85, 1.85), rk2 = seg(a, 0.95, 2.05);
      ring1.scale.setScalar(lerp(0.5, 4.6, easeOutCubic(rk1))); ring1.material.opacity = rk1 > 0 && rk1 < 1 ? (1 - rk1) * 0.78 : 0;
      ring2.scale.setScalar(lerp(0.4, 3.8, easeOutCubic(rk2))); ring2.material.opacity = rk2 > 0 && rk2 < 1 ? (1 - rk2) * 0.55 : 0;

      // 현수막 & 스포트라이트
      const bk = easeOutBack(seg(a, 2.15, 2.75));
      banner.group.position.y = lerp(-3.0, 0, bk);
      banner.tick(a, 1.0);
      const pk = seg(a, 2.0, 2.6);
      pillarL.userData.mat.opacity = pk * 0.11;
      pillarR.userData.mat.opacity = pk * 0.11;

      if (a >= 2.2 && !ctx.p.cheered) {
        ctx.p.cheered = true;
        ctx.cheer();
        ctx.emit([0, 2.8, 0.2], { tex: 'pix', n: 45, color: GOLD, size: 0.055, life: 2.2, speed: 1.2, up: 0.5, g: 1.1, wob: 0.4, spin: 8, spread: 1.3 });
      }
      if (a < 2.2) ctx.p.cheered = false;

      // 2D 경량 플래시(타격 순간만)
      if (ctx.ov) {
        const fl = a >= 0.85 && a < 1.15 ? (1 - seg(a, 0.85, 1.15)) * 0.55 : 0;
        ctx.ov.setFlash(fl, '#fff2b8');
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
      { t0: 0.0, t1: 0.8, fromPos: [0.35, 1.48, -2.75], toPos: [0.3, 1.45, -2.7], fromLook: [0, 0.88, 0], toLook: [0, 0.95, 0], fovFrom: 48, fovTo: 48, ease: 'smooth' },
      // 짧은 1컷 이동: 정면 평행 줌
      { t0: 0.8, t1: 1.4, fromPos: [0.3, 1.45, -2.7], toPos: [0.0, 1.38, -2.35], fromLook: [0, 0.95, 0], toLook: [0, 1.18, 0.2], fovFrom: 48, fovTo: 50, ease: 'out' },
      { t0: 1.4, t1: 4.5, fromPos: [0.0, 1.38, -2.35], toPos: [0.0, 1.42, -2.5], fromLook: [0, 1.18, 0.2], toLook: [0, 1.15, 0.2], fovFrom: 50, fovTo: 50, ease: 'smooth' },
    ],
    sfx: [[0.08, 'jump8'], [0.36, 'jump8'], [0.7, 'coin8'], [0.95, 'coin8'], [1.2, 'coin8'], [1.45, 'coin8'], [1.82, 'clear8'], [3.3, 'ding']],
    build(ctx) {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 460;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55, 1.15),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }),
      );
      board.position.set(0, 2.05, 0.85);
      board.rotation.y = Math.PI; // 캐릭터 앞(-z)을 바라보는 카메라 쪽
      board.userData.ownTex = tex;
      ctx.add(board);

      // 바닥 픽셀 발판
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.12, 1.1),
        new THREE.MeshStandardMaterial({ color: '#2b245a', emissive: '#42f0ff', emissiveIntensity: 0.25 }),
      );
      pad.position.set(0, 0.06, 0);
      ctx.add(pad);

      // 황금 코인 풀 (28개)
      const coinGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.024, 16);
      coinGeo.rotateX(Math.PI / 2);
      const coinMat = new THREE.MeshStandardMaterial({ color: '#ffd43b', emissive: '#b57b00', emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.2 });
      const coins = Array.from({ length: 28 }, (_, i) => {
        const m = new THREE.Mesh(coinGeo, coinMat);
        m.visible = false;
        ctx.add(m);
        return {
          m,
          vx: (i % 2 ? 1 : -1) * (1.05 + (i % 5) * 0.34),
          vz: Math.sin((i / 28) * Math.PI * 2) * (0.45 + (i % 4) * 0.18),
          vy: 2.3 + (i % 6) * 0.38,
        };
      });

      return { cv, tex, board, pad, coins, lastDraw: -1, cheered: false, popped: false };
    },
    update(ctx, a) {
      const { cv, tex, board, coins } = ctx.p;
      // 2회 깡총 점프
      const j1 = a < 0.3 ? Math.sin(seg(a, 0, 0.3) * Math.PI) * 0.35 : 0;
      const j2 = a >= 0.3 && a < 0.62 ? Math.sin(seg(a, 0.3, 0.62) * Math.PI) * 0.42 : 0;
      const bounce = a >= 0.62 ? Math.abs(Math.sin((a - 0.62) * 5.2)) * 0.055 * (a < 3.2 ? 1 : 0.3) : 0;
      ctx.body.position.y = 0.12 + j1 + j2 + bounce;
      ctx.body.rotation.z = a >= 0.62 && a < 3.2 ? Math.sin((a - 0.62) * 5.2) * 0.06 : 0;

      // 손 포즈
      if (a < 1.8) {
        ctx.setHandL(V(-0.34, 1.38, -0.06));
        ctx.setHandR(V(0.32, 0.96, -0.22));
      } else {
        ctx.setHandL(V(-0.36, 0.65, 0.02));
        ctx.setHandR(V(0.36, 1.15 + Math.sin(a * 8) * 0.04, -0.22));
      }

      // 전광판 등장 & 점수 롤링 (승리 포즈: 실제 스코어·최대 랠리 연동 / 광장: HI-SCORE 999900)
      const bk = easeOutBack(seg(a, 0.5, 0.95));
      board.scale.set(bk, bk, 1);
      board.visible = bk > 0.02;

      const isMatch = ctx.match && typeof ctx.match.score === 'number';
      const targetScore = isMatch ? (ctx.match.score * 1000 + (ctx.match.rallyMax || 0) * 100) : 999900;
      const rollK = easeOutCubic(seg(a, 0.65, 1.8));
      const curScore = Math.round(targetScore * rollK);
      const scoreText = isMatch
        ? `SCORE ${String(curScore).padStart(6, '0')}`
        : `HI-SCORE ${String(curScore).padStart(6, '0')}`;
      const rallyText = isMatch
        ? `MAX RALLY ${ctx.match.rallyMax || 0}`
        : 'STAGE CLEAR';
      const pulse = Math.floor(a * 4) % 2 === 0;
      if (Math.abs(a - ctx.p.lastDraw) > 0.045 || a < 0.05) {
        ctx.p.lastDraw = a;
        drawArcadeBoard(cv, { scoreText, rallyText, isRecord: a >= 1.8, pulse });
        tex.needsUpdate = true;
      }

      // 황금 코인 폭포 (1.82s~)
      if (a >= 1.82) {
        const t = a - 1.82;
        if (!ctx.p.popped) {
          ctx.p.popped = true;
          ctx.cheer();
          ctx.emit([0, 1.9, 0.25], { tex: 'pix', n: 48, color: RAINBOW, size: 0.065, life: 1.6, speed: 3.0, up: 0.6, g: 1.6, add: true, spread: 0.2 });
        }
        coins.forEach((c, i) => {
          const ct = t - (i % 5) * 0.05;
          if (ct < 0 || ct > 2.2) { c.m.visible = false; return; }
          c.m.visible = true;
          const y = Math.max(0.08, 0.9 + c.vy * ct - 4.2 * ct * ct);
          c.m.position.set(c.vx * ct, y, c.vz * ct);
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
    hasCutscene: true, mp3: '/sounds/last-smash.mp3',
    hands: ['fist', 'fist'],
    camCuts: [
      // Cut 1: 원거리 → 고속 줌인
      { t0: 0.0, t1: 1.0, fromPos: [0.0, 2.2, -5.2], toPos: [0.2, 1.35, -2.85], fromLook: [0, 0.9, 0], toLook: [0, 0.92, 0], fovFrom: 56, fovTo: 48, ease: 'out' },
      // Cut 2: 발밑 로우앵글 사선 회전
      { t0: 1.0, t1: 2.2, fromPos: [-1.6, 0.45, -1.9], toPos: [1.1, 0.72, -1.65], fromLook: [0, 0.85, 0], toLook: [0, 0.98, 0], fovFrom: 52, fovTo: 46, ease: 'smooth', roll: [-0.06, 0.06] },
      // Cut 3: 초근접 정지 프리즈 (2D 실루엣 컷인!)
      { t0: 2.2, t1: 3.1, fromPos: [0.18, 1.12, -1.48], toPos: [0.15, 1.12, -1.36], fromLook: [0, 1.02, 0], toLook: [0, 1.02, 0], fovFrom: 42, fovTo: 38, ease: 'linear' },
      // Cut 4: 임팩트 셰이크 + 초고속 줌아웃
      { t0: 3.1, t1: 4.2, fromPos: [0.0, 0.95, -1.65], toPos: [0.0, 1.35, -4.1], fromLook: [0, 0.95, 0], toLook: [0, 1.15, 0], fovFrom: 58, fovTo: 48, ease: 'out', shake: 0.14 },
      // Cut 5: 하단 로우앵글 120° 아크 피날레
      { t0: 4.2, t1: 7.0, fromPos: [0.0, 0.88, -3.45], toPos: [0.0, 1.28, -3.25], fromLook: [0, 1.02, 0], toLook: [0, 1.08, 0], orbit: [-0.65, 0.12], fovFrom: 50, fovTo: 46, ease: 'smooth' },
    ],
    sfx: [[0.02, 'drumroll'], [1.05, 'charge'], [2.25, 'shing'], [3.1, 'smashBoom'], [4.5, 'firework'], [5.0, 'firework'], [5.5, 'firework']],
    build(ctx) {
      // 경기장 전면 암전 돔
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(24, 24, 16),
        new THREE.MeshBasicMaterial({ color: '#0d0e14', side: THREE.BackSide, transparent: true, opacity: 0 }),
      );
      ctx.add(dome);
      const spot = makePillarMesh(0.2, 1.7, 7.5, '#ffd23a');
      ctx.add(spot);

      // 바닥 균열 원 + 플라즈마 링 4겹
      const floorDisc = new THREE.Mesh(
        new THREE.CircleGeometry(2.6, 48),
        new THREE.MeshBasicMaterial({ map: makeMagicCircleTex('#ff6a1a', '#ffd23a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.y = 0.02;
      floorDisc.userData.ownTex = floorDisc.material.map;
      ctx.add(floorDisc);

      const rings = [0, 1, 2, 3].map((i) => {
        const r = makeRingMesh(0.4 + i * 0.1, 0.56 + i * 0.12, i % 2 ? '#ff6a1a' : '#ffd23a');
        ctx.add(r); return r;
      });

      const paddle = makeFloatingPaddle('#e2012d', '#ffd23a');
      ctx.add(paddle);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 24, 18),
        new THREE.MeshStandardMaterial({ color: '#fff4c2', emissive: '#ff6a1a', emissiveIntensity: 1.5, roughness: 0.15 }),
      );
      ctx.add(ball);

      // 거대 트로피 실루엣 빛기둥
      const trophyGlow = makePillarMesh(0.85, 0.55, 4.5, '#ffd23a');
      trophyGlow.position.set(0, 0, 1.45);
      ctx.add(trophyGlow);

      return { dome, spot, floorDisc, rings, paddle, ball, trophyGlow, boomed: false, cutinImg: null, fwStep: 0 };
    },
    update(ctx, a) {
      const { dome, spot, floorDisc, rings, paddle, ball, trophyGlow } = ctx.p;

      // 암전 돔 (시전자/주변 모두 3D 배경 임팩트 공유)
      const darkK = a < 4.5 ? easeSmooth(seg(a, 0, 0.5)) : 1 - seg(a, 4.5, 6.8) * 0.65;
      dome.material.opacity = darkK * (ctx.viewMode === 'plaza_near' ? 0.35 : 0.9);
      spot.userData.mat.opacity = (a < 3.1 ? 0.28 : 0.18) * darkK;
      floorDisc.material.opacity = seg(a, 0.4, 1.4) * (1 - seg(a, 6.0, 7.0));
      floorDisc.rotation.z = a * 0.9;

      // 몸 모션
      if (a < 2.2) {
        const k = seg(a, 0.2, 2.0);
        ctx.body.position.y = -0.08 * Math.sin(k * Math.PI * 0.5);
        ctx.body.rotation.set(0.16 * k, 0.65 * k, 0);
      } else if (a < 3.1) {
        // 프리즈 예고
        ctx.body.position.y = -0.08;
        ctx.body.rotation.set(0.16, 0.72, 0);
      } else if (a < 4.2) {
        const sw = easeOutCubic(seg(a, 3.1, 3.45));
        ctx.body.position.y = lerp(-0.08, 0.18, Math.sin(sw * Math.PI));
        ctx.body.rotation.set(lerp(0.16, -0.08, sw), lerp(0.72, -0.52, sw), 0);
      } else {
        const bk = easeSmooth(seg(a, 4.2, 4.9));
        ctx.body.position.y = Math.sin(a * 2.4) * 0.02;
        ctx.body.rotation.set(0, lerp(-0.52, 0, bk), 0);
      }

      // 탁구채 & 불타는 황금 공 (공중 부양 · 팔 있는 옷에서도 완벽!)
      if (a < 3.1) {
        paddle.visible = true;
        paddle.position.set(0.54, 0.95 + Math.sin(a * 8) * 0.02, 0.22);
        paddle.rotation.set(0.15, -0.9, -0.8);
        paddle.scale.setScalar(1.45);
        ball.visible = true;
        const bk = seg(a, 0.8, 2.2);
        ball.position.set(lerp(-0.62, -0.42, bk), lerp(0.95, 1.12, bk) + Math.sin(a * 12) * 0.025, -0.38);
        ball.scale.setScalar(0.85 + bk * 0.45);
        if (a > 0.9) ctx.emit([ball.position.x, ball.position.y, ball.position.z], { tex: 'dot', n: 2, color: GOLD, size: 0.08, life: 0.45, speed: 0.6, add: true, spread: 0.1 });
      } else if (a < 4.2) {
        const sw = easeOutCubic(seg(a, 3.1, 3.35));
        paddle.visible = true;
        paddle.position.set(lerp(0.54, -0.45, sw), 1.05, lerp(0.22, -0.65, sw));
        paddle.rotation.set(0.3, lerp(-0.9, 1.1, sw), lerp(-0.8, 1.1, sw));
        paddle.scale.setScalar(1.65);
        const bt = seg(a, 3.1, 4.15);
        ball.visible = true;
        ball.position.set(lerp(-0.1, 2.4, bt), lerp(1.15, 2.65, bt), lerp(-0.55, -7.5, bt));
        ball.scale.setScalar(1.35);
        ctx.emit([ball.position.x, ball.position.y, Math.max(-5, ball.position.z)], { tex: 'star4', n: 3, color: ['#ff6a1a', '#ffd23a'], size: 0.24, life: 0.4, speed: 1.4, add: true, spread: 0.18 });
      } else {
        paddle.visible = true;
        paddle.position.set(0.46, 1.42, -0.1);
        paddle.rotation.set(0, Math.PI, -0.2);
        paddle.scale.setScalar(1.25);
        ball.visible = false;
      }

      ctx.setHandL(a < 4.2 ? V(-0.34, 1.05, -0.28) : V(-0.34, 0.65, 0.04));
      ctx.setHandR(a < 4.2 ? V(0.42, 0.98, -0.1) : V(0.4, 1.56, -0.05));

      // 폭발 & 충격파 링 4겹
      if (a >= 3.1 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, 1.0, -0.5], { tex: 'star4', n: 40, color: ['#ff6a1a', '#ffd23a', '#ffffff'], size: 0.22, life: 1.1, speed: 4.5, add: true, spread: 0.1 });
        ctx.emit([0, 2.8, 0.3], { tex: 'pix', n: 55, color: GOLD, size: 0.06, life: 2.6, speed: 1.8, up: 0.5, g: 1.0, spin: 9, spread: 1.8 });
      }
      if (a < 3.1) ctx.p.boomed = false;

      rings.forEach((r, i) => {
        const rk = seg(a, 3.1 + i * 0.09, 4.35 + i * 0.15);
        r.scale.setScalar(lerp(0.6, 5.8 + i * 1.4, easeOutCubic(rk)));
        r.material.opacity = rk > 0 && rk < 1 ? (1 - rk) * 0.85 : 0;
      });
      trophyGlow.userData.mat.opacity = seg(a, 4.2, 5.0) * 0.26 * (1 - seg(a, 6.4, 7.0));

      // 폭죽 연발
      const fwAt = [4.4, 4.9, 5.45];
      if (a < 4.4) ctx.p.fwStep = 0;
      for (let i = ctx.p.fwStep; i < fwAt.length; i++) {
        if (a >= fwAt[i]) {
          ctx.p.fwStep = i + 1;
          ctx.emit([i === 1 ? 0 : (i === 0 ? -1.4 : 1.4), 2.5 + i * 0.2, 1.2], { tex: 'dot', n: 38, color: GOLD, size: 0.075, life: 1.2, speed: 2.8, g: 1.2, add: true, spread: 0.04 });
        }
      }

      // 2D 오버레이 (plaza_near 제외)
      if (ctx.ov) {
        const lb = a < 6.4 ? easeSmooth(seg(a, 0, 0.38)) : 1 - seg(a, 6.4, 7.0);
        ctx.ov.setLetterbox(lb);
        ctx.ov.setVignette(seg(a, 0, 0.6) * 0.85 * (1 - seg(a, 5.8, 7.0)));

        // 실시간 내 아바타 실루엣 2D 흑백 컷인
        if (a >= 2.2 && a < 3.1) {
          if (!ctx.p.cutinImg) ctx.p.cutinImg = captureAvatarCutin(ctx.renderer, ctx.camera, ctx.char, { accent: '#ffd23a', bg: '#0d0e14' });
          const slide = easeOutCubic(seg(a, 2.2, 2.45));
          ctx.ov.setCutin('last_smash', {
            show: 1, slide,
            bg: 'linear-gradient(100deg, #0d0e14 0%, #3a1f05 55%, #0d0e14 100%)',
            border: '#ffd23a',
            text: 'MATCH POINT',
            subText: 'FINAL SMASH READY',
            textColor: '#fff2b0',
            avatarCanvas: ctx.p.cutinImg,
          });
          ctx.ov.setSpeed(0.85, '#ffd23a', -0.18, 54);
        } else {
          ctx.ov.setCutin('last_smash', { show: 0 });
          ctx.ov.setSpeed(a >= 3.1 && a < 3.9 ? (1 - seg(a, 3.1, 3.9)) * 0.75 : 0, '#ffae34', 0, 62);
        }

        // 초대형 타이포 LAST SMASH!
        if (a >= 3.1 && a < 4.45) {
          const tk = easeOutBack(seg(a, 3.1, 3.35));
          const fade = 1 - seg(a, 4.05, 4.45);
          ctx.ov.setTypo('LAST SMASH!', { opacity: fade, scale: lerp(2.1, 1.0, tk), color: '#fff6c2', stroke: '#7a2500', glow: 'rgba(255,140,26,0.95)', rotate: -4 });
        } else {
          ctx.ov.setTypo('', { opacity: 0 });
        }
        const fl = a >= 3.1 && a < 3.35 ? (1 - seg(a, 3.1, 3.35)) * 0.52 : (a >= 2.2 && a < 2.36 ? (1 - seg(a, 2.2, 2.36)) * 0.35 : 0);
        ctx.ov.setFlash(fl, '#fff5cc');
      }
    },
  },

  // ════════════════════════════════════════════════════════════════
  // [신화 2] 성운 강림 '코스믹 오버로드' (7.5s)
  // ════════════════════════════════════════════════════════════════
  cosmic: {
    id: 'cosmic', name: '코스믹 오버로드', grade: 'myth', len: 7.5, joinAt: 5.1,
    hasCutscene: true, mp3: '/sounds/cosmic-overload.mp3',
    hands: ['open', 'open'],
    camCuts: [
      // Cut 1: 상공 부감 → 급강하
      { t0: 0.0, t1: 1.3, fromPos: [0.0, 4.8, -4.6], toPos: [0.0, 1.65, -2.8], fromLook: [0, 0.85, 0], toLook: [0, 1.0, 0], fovFrom: 60, fovTo: 50, ease: 'out' },
      // Cut 2: 나선형 상승 회전
      { t0: 1.3, t1: 2.8, fromPos: [0.0, 1.2, -2.9], toPos: [0.0, 2.05, -2.5], fromLook: [0, 1.1, 0], toLook: [0, 1.45, 0], orbit: [-0.9, 1.4], fovFrom: 50, fovTo: 48, ease: 'smooth' },
      // Cut 3: 극단적 로우앵글 클로즈업
      { t0: 2.8, t1: 4.0, fromPos: [0.25, 0.55, -1.95], toPos: [0.0, 0.62, -1.62], fromLook: [0, 1.55, 0], toLook: [0, 1.65, 0], fovFrom: 52, fovTo: 44, ease: 'in' },
      // Cut 4: 초신성 폭발 셰이크 + 와이드 풀백
      { t0: 4.0, t1: 5.4, fromPos: [0.0, 1.2, -2.2], toPos: [0.0, 1.75, -4.5], fromLook: [0, 1.25, 0], toLook: [0, 1.2, 0], fovFrom: 62, fovTo: 52, ease: 'out', shake: 0.16 },
      // Cut 5: 내려오며 정면 안정
      { t0: 5.4, t1: 7.5, fromPos: [0.0, 1.6, -4.2], toPos: [0.0, 1.45, -3.45], fromLook: [0, 1.2, 0], toLook: [0, 1.12, 0], orbit: [0.22, 0.0], fovFrom: 52, fovTo: 48, ease: 'smooth' },
    ],
    sfx: [[0.02, 'warp'], [1.15, 'cosmicBuild'], [2.95, 'suction'], [4.0, 'supernova'], [5.4, 'ding']],
    build(ctx) {
      // 딥 네이비/바이올렛 성운 돔
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(24, 28, 18),
        new THREE.MeshBasicMaterial({ color: '#080b24', side: THREE.BackSide, transparent: true, opacity: 0 }),
      );
      ctx.add(dome);

      // 3겹 회전 성운 마법진
      const circles = [1.25, 1.9, 2.6].map((r, i) => {
        const m = new THREE.Mesh(
          new THREE.CircleGeometry(r, 48),
          new THREE.MeshBasicMaterial({ map: makeMagicCircleTex(i % 2 ? '#b8ecff' : '#ffd978', '#6b3fa0'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        m.rotation.x = -Math.PI / 2; m.position.y = 0.03 + i * 0.02;
        m.userData.ownTex = m.material.map;
        ctx.add(m); return m;
      });

      // 거대 고리 행성
      const planetG = new THREE.Group();
      const planet = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 28, 22),
        new THREE.MeshStandardMaterial({ color: '#3b256e', emissive: '#6b3fa0', emissiveIntensity: 0.45, roughness: 0.55 }),
      );
      const pRing = new THREE.Mesh(
        new THREE.RingGeometry(1.9, 2.85, 48),
        new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      );
      pRing.rotation.x = 1.25; pRing.rotation.y = 0.3;
      planetG.add(planet); planetG.add(pRing);
      planetG.position.set(0, 3.0, 4.8);
      planetG.scale.setScalar(0.01);
      ctx.add(planetG);

      // 블랙홀/슈퍼노바 구형 파동 + 황금 림라이트 기둥
      const nova = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 28, 20),
        new THREE.MeshBasicMaterial({ color: '#b8ecff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      ctx.add(nova);
      const rim = makePillarMesh(0.62, 0.68, 4.0, '#ffd978');
      ctx.add(rim);

      // 양옆 궤도 구슬 2개 (팔 있는 옷에서도 시그니처 에너지 연출!)
      const orbs = [-1, 1].map((s) => {
        const o = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 18, 14),
          new THREE.MeshBasicMaterial({ color: s < 0 ? '#b8ecff' : '#ffd978' }),
        );
        ctx.add(o); return o;
      });

      // 우주 번개 선
      const boltPos = new Float32Array(6 * 6 * 2 * 3);
      const boltGeo = new THREE.BufferGeometry(); boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
      const bolts = new THREE.LineSegments(boltGeo, new THREE.LineBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0, blending: THREE.AdditiveBlending }));
      ctx.add(bolts);

      return { dome, circles, planetG, nova, rim, orbs, bolts, boomed: false, nextBolt: 0 };
    },
    update(ctx, a) {
      const { dome, circles, planetG, nova, rim, orbs, bolts } = ctx.p;
      const darkK = easeSmooth(seg(a, 0, 0.9)) * (1 - seg(a, 6.2, 7.5) * 0.45);
      dome.material.opacity = darkK * (ctx.viewMode === 'plaza_near' ? 0.32 : 0.92);

      // 마법진 3겹 회전
      circles.forEach((m, i) => {
        m.material.opacity = seg(a, 0.4 + i * 0.2, 1.3 + i * 0.2) * 0.9 * (1 - seg(a, 6.4, 7.5));
        m.rotation.z = a * (i % 2 ? -0.9 : 0.75);
        m.scale.setScalar(lerp(0.2, 1.0, easeOutBack(seg(a, 0.4 + i * 0.2, 1.2 + i * 0.2))));
      });

      // 거대 행성
      const pk = easeOutBack(seg(a, 1.0, 2.2));
      planetG.scale.setScalar(Math.max(0.01, pk * (ctx.viewMode === 'plaza_near' ? 0.9 : 1.05)));
      planetG.rotation.y = a * 0.35;

      // 캐릭터 공중 부양 + 황금 림라이트 (어두운 우주에서 캐릭터 선명!)
      let liftY = 0;
      if (a < 1.3) liftY = 0;
      else if (a < 2.8) liftY = lerp(0, 0.85, easeSmooth(seg(a, 1.3, 2.6)));
      else if (a < 4.0) liftY = 0.85 + Math.sin(a * 6) * 0.04;
      else if (a < 5.4) liftY = lerp(0.85, 0.35, easeOutCubic(seg(a, 4.0, 5.2)));
      else liftY = 0.25 + Math.sin(a * 2.5) * 0.04;
      ctx.body.position.y = liftY;
      ctx.body.rotation.x = a < 2.6 ? lerp(0.25, -0.18, seg(a, 1.2, 2.6)) : -0.12 * (1 - seg(a, 4.2, 5.6));
      rim.userData.mat.opacity = 0.11 * seg(a, 0.6, 1.5);
      rim.position.y = liftY * 0.5;

      // 궤도 에너지 구슬 (손 숨겨진 팔 있는 옷에서도 완벽!)
      orbs.forEach((o, i) => {
        const s = i ? 1 : -1;
        if (a < 2.8) {
          const ang = a * 4.2 + i * Math.PI;
          o.position.set(Math.cos(ang) * 0.72, liftY + 0.9 + Math.sin(a * 3 + i) * 0.14, Math.sin(ang) * 0.72);
          o.scale.setScalar(lerp(0.2, 1.2, seg(a, 0.9, 2.2)));
        } else if (a < 4.0) {
          const k = easeInCubic(seg(a, 2.8, 3.95));
          o.position.set(lerp(s * 0.65, 0, k), liftY + 1.0, lerp(0, -0.35, k));
          o.scale.setScalar(lerp(1.2, 0.5, k));
        } else {
          o.position.set(s * 0.95, liftY + 0.85 + Math.sin(a * 3 + i) * 0.1, -0.15);
          o.scale.setScalar(0.8 * (1 - seg(a, 6.2, 7.5)));
        }
      });

      ctx.setHandL(a < 4.0 ? V(-0.42, 1.28, -0.12) : V(-0.46, 0.82, -0.05));
      ctx.setHandR(a < 4.0 ? V(0.42, 1.28, -0.12) : V(0.46, 0.82, -0.05));

      // 번개 선
      if (a >= 2.2 && a < 4.2) {
        bolts.material.opacity = 0.9;
        if (a >= ctx.p.nextBolt || a < 2.25) {
          ctx.p.nextBolt = a + 0.06;
          const pos = bolts.geometry.attributes.position.array;
          let idx = 0;
          for (let b = 0; b < 6; b++) {
            const ang = (b / 6) * Math.PI * 2 + a * 2;
            let x = Math.cos(ang) * 1.4, y = 3.2, z = Math.sin(ang) * 1.4;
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
      } else {
        bolts.material.opacity = 0;
      }

      // 초신성 폭발
      if (a >= 4.0 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, liftY + 0.9, 0], { tex: 'star4', n: 54, color: ['#b8ecff', '#ffd978', '#b197fc', '#ffffff'], size: 0.2, life: 1.5, speed: 5.0, add: true, spread: 0.1 });
      }
      if (a < 4.0) ctx.p.boomed = false;
      const nk = seg(a, 4.0, 5.1);
      nova.position.set(0, liftY + 0.9, 0);
      nova.scale.setScalar(lerp(0.25, 9.5, easeOutCubic(nk)));
      nova.material.opacity = nk > 0 && nk < 1 ? (1 - nk) * 0.22 : 0;

      // 은하 별가루 지속
      if (a > 0.8 && Math.random() < 0.35) {
        ctx.emit([(Math.random() - 0.5) * 5, 0.4 + Math.random() * 3.4, (Math.random() - 0.5) * 4], { tex: 'star4', n: 1, color: ['#ffd978', '#b8ecff'], size: 0.11, life: 0.9, speed: 0.2, up: 0.3, add: true, spread: 0.1 });
      }

      if (ctx.ov) {
        ctx.ov.setLetterbox(a < 6.8 ? easeSmooth(seg(a, 0, 0.45)) : 1 - seg(a, 6.8, 7.5));
        ctx.ov.setVignette(seg(a, 0.3, 1.2) * 0.85 * (1 - seg(a, 6.4, 7.5)));
        ctx.ov.setGrade({ gray: 0, contrast: 1.08, tint: 'radial-gradient(circle at 50% 45%, rgba(184,236,255,0.06), rgba(8,11,36,0.38))', opacity: darkK });

        if (a >= 2.9 && a < 4.05) {
          const tk = easeOutBack(seg(a, 2.9, 3.3));
          ctx.ov.setTypo('OVERLORD', { opacity: 1 - seg(a, 3.75, 4.05), scale: lerp(1.5, 1.0, tk), color: '#d8f4ff', stroke: '#3b256e', glow: 'rgba(184,236,255,0.95)', y: 40, subY: 50, rotate: 0, sub: 'COSMIC ASCENSION', subOpacity: seg(a, 3.0, 3.4) * (1 - seg(a, 3.75, 4.05)) });
          ctx.ov.setSpeed(0.5, '#b8ecff', a * 0.4, 42);
        } else {
          ctx.ov.setTypo('', { opacity: 0 });
          ctx.ov.setSpeed(0);
        }
        ctx.ov.setFlash(a >= 4.0 && a < 4.3 ? (1 - seg(a, 4.0, 4.3)) * 0.55 : 0, '#e3f7ff');
      }
    },
  },

  // ════════════════════════════════════════════════════════════════
  // [신화 3] T1 페이커 헌정 '침묵의 대관식 (SHHH...)' (7.5s)
  // '도서관 봉인' 서사 · 블랙/진홍(#E2012D)/샴페인 골드(#F5D28A) · 우승 별 6개
  // ════════════════════════════════════════════════════════════════
  t1_myth: {
    id: 't1_myth', name: '침묵의 대관식 (SHHH...)', grade: 'myth', len: 7.5, joinAt: 4.8,
    hasCutscene: true, mp3: '/sounds/t1-silence.mp3',
    hands: ['ball', 'point'],
    camCuts: [
      // Cut 1: 관중석 시점 → 빠른 정면 접근
      { t0: 0.0, t1: 1.8, fromPos: [0.0, 1.9, -4.9], toPos: [0.25, 1.38, -2.55], fromLook: [0, 0.95, 0], toLook: [0, 1.02, 0], fovFrom: 56, fovTo: 48, ease: 'out' },
      // Cut 2: 측면 45° → 정면 초근접 슬로모 줌
      { t0: 1.8, t1: 2.6, fromPos: [1.45, 1.18, -1.65], toPos: [0.18, 1.16, -1.42], fromLook: [0, 1.02, 0], toLook: [0, 1.06, 0], fovFrom: 46, fovTo: 40, ease: 'smooth' },
      // Cut 3: 정적의 초근접 딥 포커스 ('쉿' 시그니처 고정!)
      { t0: 2.6, t1: 4.0, fromPos: [0.12, 1.14, -1.32], toPos: [0.08, 1.14, -1.24], fromLook: [0, 1.06, 0], toLook: [0, 1.06, 0], fovFrom: 38, fovTo: 36, ease: 'linear' },
      // Cut 4: 폭발적 줌아웃 + 저각도 대관식 앵글
      { t0: 4.0, t1: 5.7, fromPos: [0.0, 0.95, -1.85], toPos: [0.0, 1.12, -4.15], fromLook: [0, 1.05, 0], toLook: [0, 1.42, 0.4], fovFrom: 58, fovTo: 50, ease: 'out', shake: 0.14 },
      // Cut 5: 위엄 있는 풀샷 고정
      { t0: 5.7, t1: 7.5, fromPos: [0.0, 1.12, -4.15], toPos: [0.0, 1.25, -3.95], fromLook: [0, 1.42, 0.4], toLook: [0, 1.38, 0.35], fovFrom: 50, fovTo: 48, ease: 'smooth' },
    ],
    // 하드 컷 무음 → 속삭이는 '쉿...' → 심장박동 → 폭발적 베이스 드롭 & 대관식 함성!
    sfx: [[0.02, 't1Intro'], [2.6, 'hardCut'], [2.72, 'whisperShh'], [3.42, 'heartbeat'], [4.0, 't1Drop'], [4.5, 'firework'], [5.1, 'firework'], [5.6, 'firework']],
    build(ctx) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(24, 24, 16),
        new THREE.MeshBasicMaterial({ color: T1_BLACK, side: THREE.BackSide, transparent: true, opacity: 0 }),
      );
      ctx.add(dome);

      // 진홍 스포트라이트 기둥 6줄기
      const pillars = [-2.4, -1.5, -0.75, 0.75, 1.5, 2.4].map((x, i) => {
        const p = makePillarMesh(0.16, 0.58, 7.2, T1_RED);
        p.position.set(x, 0, 1.65 + (i === 2 || i === 3 ? -0.35 : 0.2));
        p.rotation.z = x * -0.06;
        ctx.add(p); return p;
      });

      // 대형 진홍 T1 깃발 3기 (t1-logo.webp 재활용!)
      const banners = [];
      const bannerSpecs = [
        { x: 1.05, z: 1.25, w: 2.1, h: 1.15, poleH: 3.15 },
        { x: -1.15, z: 1.65, w: 1.65, h: 0.9, poleH: 2.75 },
        { x: 2.35, z: 1.9, w: 1.65, h: 0.9, poleH: 2.65 },
      ];
      for (const spec of bannerSpecs) {
        let b = null;
        b = makeBanner({
          w: spec.w, h: spec.h, poleH: spec.poleH, poleColor: '#26262e', knobColor: T1_GOLD,
          draw(g, W, H) {
            const gr = g.createLinearGradient(0, 0, W, H);
            gr.addColorStop(0, '#6e0014'); gr.addColorStop(0.5, T1_RED); gr.addColorStop(1, '#4a000d');
            g.fillStyle = gr; g.fillRect(0, 0, W, H);
            g.strokeStyle = T1_GOLD; g.lineWidth = 20; g.strokeRect(18, 18, W - 36, H - 36);
            const img = loadImg(t1LogoUrl, () => b?.redraw());
            if (img.complete && img.naturalWidth) {
              const lw = W * 0.68, lh = lw * img.naturalHeight / img.naturalWidth;
              g.save();
              g.filter = 'brightness(1.1) contrast(1.05)';
              g.drawImage(img, (W - lw) / 2, (H - lh) / 2, lw, lh);
              g.restore();
            }
          },
        });
        b.group.position.set(spec.x, -4.0, spec.z);
        ctx.add(b.group);
        banners.push(b);
      }

      // 우승 별 6개 (★ × 6, 2013·2015·2016·2023·2024·2025) 아치 배치
      const stars3D = Array.from({ length: 6 }, (_, i) => {
        const s = makeStar3D(0.18, 0.08, T1_GOLD);
        const t = (i / 5) - 0.5;
        s.position.set(t * 2.5, 2.55 + Math.cos(t * Math.PI) * 0.55, 1.15);
        s.scale.setScalar(0.01);
        ctx.add(s); return s;
      });

      const redRing = makeRingMesh(0.45, 0.68, T1_RED);
      const goldRing = makeRingMesh(0.75, 0.92, T1_GOLD);
      ctx.add(redRing); ctx.add(goldRing);

      return { dome, pillars, banners, stars3D, redRing, goldRing, boomed: false, cutinImg: null, fwStep: 0 };
    },
    update(ctx, a) {
      const { dome, pillars, banners, stars3D, redRing, goldRing } = ctx.p;

      const darkK = easeSmooth(seg(a, 0, 0.5));
      dome.material.opacity = darkK * (ctx.viewMode === 'plaza_near' ? 0.36 : 0.92);

      // 등 뒤 돌아서기 → '쉿' 시그니처 고정 → 대관식 포즈
      if (a < 1.35) {
        ctx.body.rotation.y = lerp(Math.PI, 0, easeSmooth(seg(a, 0, 1.35)));
      } else {
        ctx.body.rotation.y = 0;
      }
      ctx.body.rotation.x = a >= 1.4 && a < 2.6 ? lerp(0.18, -0.05, seg(a, 1.8, 2.5)) : 0;

      // 손 ('쉿' 검지 — 일반 아바타)
      if (a < 1.8) {
        ctx.setHandL(V(-0.32, 0.62, 0.05));
        ctx.setHandR(V(0.32, 0.62, 0.05));
      } else if (a < 4.0) {
        const sk = easeOutCubic(seg(a, 1.8, 2.35));
        ctx.setHandL(V(-0.3, 0.58, 0.04));
        ctx.setHandR(V(lerp(0.32, 0.0, sk), lerp(0.62, 1.12, sk), lerp(0.05, -0.22, sk)));
      } else {
        const dk = easeSmooth(seg(a, 4.0, 4.7));
        ctx.setHandL(V(-0.34, 0.62, 0.04));
        ctx.setHandR(V(lerp(0.0, 0.34, dk), lerp(1.12, 0.72, dk), lerp(-0.22, -0.06, dk)));
      }

      // 진홍 스포트라이트 6줄기
      const isFreeze = a >= 2.6 && a < 4.0;
      pillars.forEach((p, i) => {
        p.userData.mat.opacity = isFreeze
          ? 0.08
          : seg(a, i * 0.08, 0.6 + i * 0.08) * (a >= 4.0 ? 0.34 : 0.24) * (1 - seg(a, 6.8, 7.5) * 0.35);
      });

      // 초대형 진홍 T1 깃발 3기 강림 (4.0s~)
      banners.forEach((b, i) => {
        const bk = easeOutBack(seg(a, 4.0 + i * 0.08, 4.65 + i * 0.08));
        b.group.position.y = lerp(-4.0, 0, bk);
        b.tick(isFreeze ? 2.6 : a, a >= 4.0 ? 1.15 : 0.3);
      });

      // 우승 별 6개 점화
      stars3D.forEach((s, i) => {
        const sk = easeOutBack(seg(a, 4.1 + i * 0.1, 4.55 + i * 0.1));
        s.scale.setScalar(Math.max(0.01, sk * (1 + Math.sin(a * 4 + i) * 0.08)));
        s.rotation.y = a * 1.4 + i;
      });

      // 폭발 & 충격파
      if (a >= 4.0 && !ctx.p.boomed) {
        ctx.p.boomed = true;
        ctx.cheer();
        ctx.emit([0, 1.4, 0.2], { tex: 'star4', n: 50, color: [T1_RED, T1_GOLD, '#ffffff'], size: 0.22, life: 1.4, speed: 4.8, add: true, spread: 0.12 });
        ctx.emit([0, 3.3, 0.5], { tex: 'pix', n: 70, color: [T1_RED, T1_GOLD], size: 0.06, life: 2.9, speed: 1.6, up: 0.4, g: 0.9, wob: 0.5, spin: 8, spread: 2.2 });
      }
      if (a < 4.0) ctx.p.boomed = false;

      const rk = seg(a, 4.0, 5.2);
      redRing.scale.setScalar(lerp(0.5, 6.4, easeOutCubic(rk))); redRing.material.opacity = rk > 0 && rk < 1 ? (1 - rk) * 0.9 : 0;
      goldRing.scale.setScalar(lerp(0.4, 5.4, easeOutCubic(seg(a, 4.12, 5.4)))); goldRing.material.opacity = rk > 0.08 && rk < 1 ? (1 - rk) * 0.8 : 0;

      // 불티 비 (정적 구간엔 정지!)
      if (!isFreeze && a < 4.0 && Math.random() < 0.35) {
        ctx.emit([(Math.random() - 0.5) * 4, 0.15, (Math.random() - 0.5) * 3], { tex: 'dot', n: 1, color: [T1_RED, T1_GOLD], size: 0.08, life: 1.2, speed: 0.3, up: 1.6, add: true, spread: 0.2 });
      }
      const fwAt = [4.45, 5.05, 5.65];
      if (a < 4.45) ctx.p.fwStep = 0;
      for (let i = ctx.p.fwStep; i < fwAt.length; i++) {
        if (a >= fwAt[i]) {
          ctx.p.fwStep = i + 1;
          ctx.emit([i === 1 ? 0 : (i === 0 ? -1.6 : 1.6), 2.8, 1.35], { tex: 'dot', n: 40, color: [T1_RED, T1_GOLD, '#ffffff'], size: 0.08, life: 1.25, speed: 3.0, g: 1.15, add: true, spread: 0.04 });
        }
      }

      // 2D 오버레이 (plaza_near 제외) — 도서관 봉인 정적 & 흑백+진홍 포인트 컬러!
      if (ctx.ov) {
        ctx.ov.setLetterbox(a < 6.9 ? easeSmooth(seg(a, 0, 0.4)) : 1 - seg(a, 6.9, 7.5));
        ctx.ov.setVignette(0.86 * (1 - seg(a, 6.8, 7.5) * 0.4));

        // 2.6~4.0s 완전 흑백 + 진홍 포인트 컬러!
        const grayK = a < 2.6 ? seg(a, 1.9, 2.6) : (a < 4.0 ? 1 : 1 - seg(a, 4.0, 4.35));
        ctx.ov.setGrade({
          gray: grayK,
          contrast: 1 + grayK * 0.55,
          tint: grayK > 0.1 ? `radial-gradient(circle at 50% 45%, rgba(226,1,45,${(0.14 * grayK).toFixed(2)}), rgba(10,10,13,${(0.45 * grayK).toFixed(2)}))` : '',
          opacity: grayK > 0.02 ? 1 : 0,
        });

        // 거대 진홍/황금 잔상 '쉿' 손 + 실시간 아바타 실루엣 2D 컷인!
        if (a >= 2.6 && a < 4.0) {
          if (!ctx.p.cutinImg) ctx.p.cutinImg = captureAvatarCutin(ctx.renderer, ctx.camera, ctx.char, { accent: T1_RED, bg: T1_BLACK });
          const slide = easeOutCubic(seg(a, 2.6, 2.82));
          ctx.ov.setCutin('t1_shhh', {
            show: 1, slide,
            bg: 'linear-gradient(105deg, #0a0a0d 0%, #3a000b 52%, #0a0a0d 100%)',
            border: T1_RED,
            text: a < 3.35 ? 'SHHH...' : 'SILENCE',
            subText: 'DO NOT SPEAK',
            textColor: '#fff5e0',
            avatarCanvas: ctx.p.cutinImg,
            showShhhHand: true,
          });
          ctx.ov.setSpeed(0.28, T1_RED, 0.08, 36);
        } else {
          ctx.ov.setCutin('t1_shhh', { show: 0 });
          ctx.ov.setSpeed(a >= 4.0 && a < 4.65 ? (1 - seg(a, 4.0, 4.65)) * 0.8 : 0, T1_GOLD, 0, 56);
        }

        // THE KING 타이포 + 상단 우승 별 6개
        if (a >= 4.0) {
          const tk = easeOutBack(seg(a, 4.0, 4.35));
          const fade = 1 - seg(a, 6.2, 7.1);
          ctx.ov.setTypo('THE KING', { opacity: fade, scale: lerp(1.85, 0.95, tk), color: T1_GOLD, stroke: '#3a000b', glow: 'rgba(226,1,45,0.95)', y: 24, subY: 34, rotate: -1.5, sub: 'SIX-TIME CHAMPION', subOpacity: seg(a, 4.18, 4.5) * fade });
          ctx.ov.setStars(seg(a, 4.05, 4.9) * (a > 6.8 ? 1 - seg(a, 6.8, 7.5) : 1));
        } else {
          ctx.ov.setTypo('', { opacity: 0 });
          ctx.ov.setStars(0);
        }

        const fl = a >= 4.0 && a < 4.32 ? (1 - seg(a, 4.0, 4.32)) * 0.58 : (a >= 2.6 && a < 2.75 ? (1 - seg(a, 2.6, 2.75)) * 0.45 : 0);
        ctx.ov.setFlash(fl, a >= 4.0 ? '#ffccd5' : '#ffffff');
      }
    },
  },
};

export const EMOTE_NEW_IDS = Object.keys(EMOTES_NEW);

// ── 통합 실행기: 시안 페이지 / victory.js / plazaEmote.js / gachaShop.js 공용
export function playNewEmote(char, id, opts = {}) {
  const def = EMOTES_NEW[id];
  if (!def || !char) return null;
  const {
    viewMode = 'victory', // victory | victory2v2 | plaza_self | plaza_near | gacha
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

  const props = new THREE.Group();
  char.group.add(props);
  const fx = createFx(props, 420);

  // 손(팔 있는 옷이면 자동 숨김)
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
  };
  const handL = !own && def.hands?.[0] ? makeHand(def.hands[0], -1, '#f6f5f1', false) : null;
  const handR = !own && def.hands?.[1] ? makeHand(def.hands[1], 1, '#f6f5f1', false) : null;
  if (handL) { handL.userData.fingers.scale.setScalar(1); body.add(handL); }
  if (handR) { handR.userData.fingers.scale.setScalar(1); body.add(handR); }

  if (char.hands?.off) char.hands.off.visible = false;
  if (char.arm) char.arm.visible = false;

  const ctx = {
    char, body, props, renderer, camera, viewMode, match, ov, audio, own, p: null,
    add(o) { props.add(o); return o; },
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
    // 본체 리셋 후 업데이트
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);

    def.update(ctx, a, dt);
    fx.update(dt);

    // 카메라 제어 (plaza_near 제외)
    if (!isNear && camera && def.camCuts) {
      applyCinemaCam(camera, char, def.camCuts, a, save.fov);
    }

    // 사운드 큐
    audio.tickCues(def.sfx, a, sound);

    // 정산 띠 재노출 콜백 (신화급 마지막 ~2초)
    if (onResultShow && def.hasCutscene && !resultShown && a >= def.len - 2.0) {
      resultShown = true;
      onResultShow();
    }

    if (ov && viewMode === 'plaza_near') ov.setBadge('주변 공유 시점');
    else if (ov && viewMode === 'gacha') ov.setBadge(`${def.grade === 'myth' ? '신화' : '전설'} · ${def.name}`);
  };

  const clear = () => {
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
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
    if (camera && save.camPos && !isNear) {
      camera.fov = save.fov; camera.updateProjectionMatrix();
      camera.position.copy(save.camPos);
      camera.quaternion.copy(save.camQuat);
    }
  };

  return { tick, clear, id, def, audio, resetAudio: () => audio.reset() };
}
