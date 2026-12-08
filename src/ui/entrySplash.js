// 링크 접속 시 겨울·산타 3종 랜덤 시네마틱 대기·인트로 화면 (뒤에서 3D 광장 로딩·안정화)
// - 처음 접속(새 세션, 약 2.85초): 🏓 탁구 / 🎣 낚시(핑퐁 고래) / 🚗 09시(기본 로드스터 vs 대형 버스) 중
//   직전에 본 것과 겹치지 않게 랜덤 재생 → 겨울 눈 내리는 '준비하시고, 스매시!' 로고 등장
//   · 자동 로그인 완료: "아무 곳이나 클릭해서 입장" → 클릭 시 소리 켜짐 + 광장 전경에서 내 캐릭터로 카메라 내려오기
//   · 비로그인: 클릭 없이 자동으로 광장 전경 + 로그인 화면 전환
// - 같은 세션 새로고침: 겨울 로고 짧은 로딩(약 0.85초) 후 클릭 없이 바로 입장
// - URL 시험용: ?intro=pingpong | fish | commute | 1 | short | 0
import { initAudio, playUI } from '../audio.js';

const SEEN_KEY = 'smash-intro-seen';
const LAST_SCENE_KEY = 'smash-intro-last';
const SCENES = ['pingpong', 'fish', 'commute'];
const STATUS_MSG = {
  pingpong: ['광장에 눈 치우는 중…', '산타 모자 챙기는 중…'],
  fish: ['선착장 낚싯대 챙기는 중…', '핑퐁 고래 부르는 중…'],
  commute: ['출근길 눈길 확인 중…', '09시 지각 막는 중…'],
};

const WARM_FRAMES = 4; // 가림막 뒤에서 미리 그려 둘 3D 프레임 수 (첫 프레임 '툭' 방지)
const FULL_WIPE_AT = 2.18; // 이 시각부터 뒤 3D 4프레임 준비를 돌려 2.2초 시네마틱 구간 60fps 보장
const FULL_MIN_DUR = 2.85; // 풀 인트로 최소 길이(초)
const SHORT_MIN_DUR = 0.85; // 새로고침 최소 길이(초)
const LOGIN_HOLD = 0.32; // 비로그인 자동 전환 전 100% 잠깐 보여 주는 시간(초)
const FULL_MAX_WAIT = 6.5; // 네트워크·소품이 아주 느려도 무한 대기 방지 상한(초)
const SHORT_MAX_WAIT = 4.8;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t) => {
  const k = clamp(t, 0, 1);
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
};

function pickNonRepeatingScene() {
  let last = '';
  try { last = localStorage.getItem(LAST_SCENE_KEY) || ''; } catch { /* 무시 */ }
  const pool = SCENES.filter((s) => s !== last);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || SCENES[0];
  try { localStorage.setItem(LAST_SCENE_KEY, chosen); } catch { /* 무시 */ }
  return chosen;
}

function detectConfig() {
  const q = (new URLSearchParams(location.search).get('intro') || '').toLowerCase();
  if (q === '0') return { mode: 'skip', scene: 'pingpong' };
  if (SCENES.includes(q)) return { mode: 'full', scene: q };
  if (q === '1' || q === 'full') return { mode: 'full', scene: pickNonRepeatingScene() };
  if (q === 'short') return { mode: 'short', scene: 'pingpong' };
  let seen = false;
  try { seen = !!sessionStorage.getItem(SEEN_KEY); } catch { /* 무시 */ }
  if (seen) return { mode: 'short', scene: 'pingpong' };
  return { mode: 'full', scene: pickNonRepeatingScene() };
}

const el = () => document.getElementById('entry-splash');
const cvEl = () => document.getElementById('entry-cv');
const uiEl = () => document.getElementById('entry-ui');
const logoEl = () => document.getElementById('entry-logo');
const barWrapEl = () => document.getElementById('entry-bar-wrap');
const barFillEl = () => document.getElementById('entry-bar-fill');
const statusEl = () => document.getElementById('entry-status');
const enterEl = () => document.getElementById('entry-enter');

const CFG = detectConfig();
const S = {
  mode: CFG.mode,
  scene: CFG.scene,
  active: false,
  fading: false,
  started: false,
  t0: 0,
  elapsed: 0,
  authDone: false,
  authResult: '',
  plazaReady: false,
  warmFrames: 0,
  titleShown: false,
  canClick: false,
  autoAt: 0,
  entered: false,
  onEnter: null,
  raf: 0,
  ctx: null,
  w: 1,
  h: 1,
};

// 겨울 눈송이 파티클 & 임팩트 스파크 (한 번만 시드)
const FLAKES = Array.from({ length: 58 }, (_, i) => ({
  x: ((i * 73.1) % 100) / 100,
  y: ((i * 41.7) % 100) / 100,
  r: 1.4 + (i % 5) * 0.95,
  vy: 0.08 + (i % 7) * 0.025,
  vx: -0.02 + ((i * 19) % 11) * 0.004,
  phase: i * 1.7,
  alpha: 0.42 + (i % 4) * 0.14,
  sparkle: i % 6 === 0,
}));

const SPARKS = Array.from({ length: 18 }, (_, i) => ({
  ang: (i / 18) * Math.PI * 2 + ((i * 37) % 10) * 0.03,
  speed: 0.65 + ((i * 29) % 10) * 0.08,
  len: 14 + (i % 4) * 8,
  kind: i % 3,
}));

function resizeCanvas() {
  const cv = cvEl();
  if (!cv) return;
  const r = cv.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  S.w = Math.max(1, r.width || innerWidth);
  S.h = Math.max(1, r.height || innerHeight);
  cv.width = Math.round(S.w * dpr);
  cv.height = Math.round(S.h * dpr);
  S.ctx = cv.getContext('2d');
  if (S.ctx) S.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ───────── 공용 겨울·시네마틱 그리기 도우미 ─────────
function drawSnow(ctx, w, h, snowTime, alphaScale = 1, burst = 0) {
  ctx.save();
  for (const f of FLAKES) {
    let fx = (f.x + f.vx * snowTime + Math.sin(snowTime * 1.4 + f.phase) * 0.015) % 1;
    let fy = (f.y + f.vy * snowTime) % 1;
    if (fx < 0) fx += 1;
    if (fy < 0) fy += 1;
    let x = fx * w, y = fy * h;
    if (burst > 0) {
      x += (x - w * 0.55) * burst * 0.35;
      y += (y - h * 0.48) * burst * 0.35;
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha * alphaScale})`;
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
    ctx.fill();
    if (f.sparkle) {
      const sr = f.r * 2.1;
      ctx.strokeStyle = `rgba(210, 240, 255, ${f.alpha * 0.7 * alphaScale})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - sr, y); ctx.lineTo(x + sr, y);
      ctx.moveTo(x, y - sr); ctx.lineTo(x, y + sr);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpeedLines(ctx, w, h, cx, cy, intensity, time) {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);
  const count = 30;
  const base = Math.min(w, h);
  const maxR = Math.hypot(w, h) * 0.85;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.sin(i * 7.3) * 0.07;
    const pulse = Math.sin(time * 15 + i * 2.1) * 0.5 + 0.5;
    const r0 = lerp(base * 0.44, base * 0.21, intensity) + pulse * base * 0.06;
    ctx.strokeStyle = i % 3 === 0
      ? `rgba(175, 230, 255, ${(0.09 + pulse * 0.16) * intensity})`
      : `rgba(255, 255, 255, ${(0.07 + pulse * 0.16) * intensity})`;
    ctx.lineWidth = (1.4 + (i % 3) * 0.9) * Math.max(0.8, base / 520);
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * maxR, Math.sin(ang) * maxR);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWinterTitleBg(ctx, w, h, t, burstK = 0) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.30, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
  g.addColorStop(0, '#3a84dc');
  g.addColorStop(0.52, '#1f4e9c');
  g.addColorStop(1, '#142f63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, 0, 10, w * 0.5, 0, w * 0.58);
  glow.addColorStop(0, 'rgba(165, 232, 255, 0.22)');
  glow.addColorStop(1, 'rgba(165, 232, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.65);

  const pad = Math.max(16, Math.min(w, h) * 0.045);
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 242, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, pad); ctx.lineTo(w * 0.5, h - pad);
  ctx.stroke();
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(pad, h * 0.5); ctx.lineTo(w - pad, h * 0.5);
  ctx.stroke();
  ctx.restore();

  drawSnow(ctx, w, h, t * 0.85, 0.95, 0);
  if (burstK > 0.01) drawSpeedLines(ctx, w, h, w * 0.5, h * 0.45, burstK * 0.5, t);
}

function drawDiagonalWipe(ctx, w, h, t, pWipe, c1, c2, c3) {
  const k = easeInOut(pWipe);
  const slant = h * 0.42;
  const diagX = lerp(-w * 0.35, w + slant + 80, k);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(diagX, 0); ctx.lineTo(diagX - slant, h); ctx.lineTo(0, h);
  ctx.closePath();
  ctx.clip();
  drawWinterTitleBg(ctx, w, h, t, 0.25);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = c1; ctx.lineWidth = Math.max(11, w * 0.016);
  ctx.beginPath(); ctx.moveTo(diagX + 16, 0); ctx.lineTo(diagX - slant + 16, h); ctx.stroke();
  ctx.strokeStyle = c2; ctx.lineWidth = Math.max(12, w * 0.018);
  ctx.beginPath(); ctx.moveTo(diagX + 3, 0); ctx.lineTo(diagX - slant + 3, h); ctx.stroke();
  ctx.strokeStyle = c3; ctx.lineWidth = Math.max(7, w * 0.01);
  ctx.beginPath(); ctx.moveTo(diagX - 9, 0); ctx.lineTo(diagX - slant - 9, h); ctx.stroke();
  ctx.restore();
}

function drawLetterbox(ctx, w, h, t, pFly, pSlow, pWipe) {
  const maxBar = Math.min(48, h * 0.08);
  const barH = t < 0.85 ? lerp(0, maxBar * 0.45, pFly)
    : t < 1.78 ? lerp(maxBar * 0.45, maxBar, easeOut(pSlow))
      : lerp(maxBar, 0, pWipe);
  if (barH > 0.5) {
    ctx.fillStyle = '#0e1a3a';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }
}

function drawSantaHat(ctx, u, tailSwing) {
  ctx.save();
  const hatGrad = ctx.createLinearGradient(-26 * u, -34 * u, 38 * u, 6 * u);
  hatGrad.addColorStop(0, '#f43f47');
  hatGrad.addColorStop(1, '#c41922');
  ctx.fillStyle = hatGrad;
  ctx.beginPath();
  ctx.moveTo(-33 * u, 6 * u);
  ctx.quadraticCurveTo(-18 * u, -44 * u, 18 * u, -34 * u);
  ctx.quadraticCurveTo(42 * u + tailSwing * 0.4, -26 * u, 44 * u + tailSwing, -2 * u);
  ctx.quadraticCurveTo(32 * u, 6 * u, 33 * u, 6 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(46 * u + tailSwing, 1 * u, 10.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-36 * u, -3 * u, 72 * u, 16 * u, 8 * u);
  ctx.fill();
  for (let i = -28; i <= 28; i += 14) {
    ctx.beginPath();
    ctx.arc(i * u, 4 * u, 9.2 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSantaBodyHead(ctx, u, eyeOffsetX, tailSwing) {
  // 🎅 산타 코트
  const bodyGrad = ctx.createLinearGradient(-34 * u, -14 * u, 34 * u, 68 * u);
  bodyGrad.addColorStop(0, '#ec333c');
  bodyGrad.addColorStop(1, '#ba1620');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-35 * u, -14 * u, 70 * u, 82 * u, 30 * u);
  ctx.fill();
  // 가운데 흰 털 줄
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-7 * u, -10 * u, 14 * u, 72 * u, 7 * u);
  ctx.fill();
  // 검은 벨트 + 황금 버클
  ctx.fillStyle = '#1b2234';
  ctx.beginPath();
  ctx.roundRect(-35 * u, 28 * u, 70 * u, 13 * u, 4 * u);
  ctx.fill();
  ctx.strokeStyle = '#ffd152'; ctx.fillStyle = '#2b3248'; ctx.lineWidth = 3.6 * u;
  ctx.beginPath();
  ctx.roundRect(-11 * u, 25.5 * u, 22 * u, 18 * u, 4 * u);
  ctx.fill(); ctx.stroke();
  // 밑단·목둘레 흰 털
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-36 * u, 57 * u, 72 * u, 14 * u, 7 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -14 * u, 26 * u, 9.5 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // 둥근 머리
  const headGrad = ctx.createRadialGradient(-8 * u, -58 * u, 4 * u, 0, -48 * u, 36 * u);
  headGrad.addColorStop(0, '#fff0de');
  headGrad.addColorStop(0.65, '#ffe0c0');
  headGrad.addColorStop(1, '#f0c49b');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -48 * u, 33 * u, 0, Math.PI * 2);
  ctx.fill();

  // 겨울 볼 발그레
  ctx.fillStyle = 'rgba(255, 110, 120, 0.34)';
  ctx.beginPath();
  ctx.ellipse((eyeOffsetX - 11) * u, -39 * u, 6.2 * u, 3.6 * u, 0, 0, Math.PI * 2);
  ctx.ellipse((eyeOffsetX + 14) * u, -39 * u, 5.5 * u, 3.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // 눈 & 결연한 눈썹
  ctx.fillStyle = '#1b2234';
  ctx.beginPath();
  ctx.ellipse((eyeOffsetX - 7) * u, -46 * u, 4.2 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.ellipse((eyeOffsetX + 7) * u, -46 * u, 4.2 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc((eyeOffsetX - 8.5) * u, -48 * u, 1.7 * u, 0, Math.PI * 2);
  ctx.arc((eyeOffsetX + 5.5) * u, -48 * u, 1.7 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b2234'; ctx.lineWidth = 3 * u; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo((eyeOffsetX - 13) * u, -54.5 * u); ctx.lineTo((eyeOffsetX - 2) * u, -52 * u);
  ctx.moveTo((eyeOffsetX + 2) * u, -52 * u); ctx.lineTo((eyeOffsetX + 13) * u, -54.5 * u);
  ctx.stroke();

  ctx.save();
  ctx.translate(0, -68 * u);
  drawSantaHat(ctx, u, tailSwing);
  ctx.restore();
}

function drawPine(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 3; i++) {
    const pw = (36 - i * 8) * s, top = (-56 - i * 16) * s, bot = (-14 - i * 16) * s;
    ctx.fillStyle = '#2d6488';
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(pw, bot); ctx.lineTo(-pw, bot); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(240, 249, 255, 0.9)';
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(pw * 0.46, lerp(top, bot, 0.45)); ctx.lineTo(0, lerp(top, bot, 0.34)); ctx.lineTo(-pw * 0.46, lerp(top, bot, 0.45)); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ═══════════════════════════════════════════
// 1) 🏓 탁구 시네마틱 (설원 코트 + 산타 스매시 + 연속 포물선 공)
// ═══════════════════════════════════════════
// 단일 연속 시간 왜곡 s(t) ∈ [0, 1] — 0.85초 슬로우모션 진입 시 위치·각도 끊김 0
function ballProgress(t) { return 1 - Math.pow(1 - clamp(t / 1.78, 0, 1), 2.55); }
function ballAt(s, cx0, cy0, u, portrait, bx0, by0, hx, hy) {
  const sx = cx0 - (portrait ? 185 : 315) * u, sy = cy0 - 34 * u, sp = 0.44;
  if (s <= sp) {
    const m = s / sp;
    return { x: lerp(sx, bx0, m), y: lerp(sy, by0, m) - Math.sin(m * Math.PI) * 66 * u, r: lerp(7.5, 13.5, m) * u };
  }
  const m = (s - sp) / (1 - sp);
  return { x: lerp(bx0, hx, m), y: lerp(by0, hy, m) - Math.sin(m * Math.PI) * 74 * u, r: lerp(13.5, 22.5, m) * u };
}

function drawPingPong(ctx, w, h, t) {
  const pFly = clamp(t / 0.85, 0, 1), pSlow = clamp((t - 0.85) / 0.93, 0, 1);
  const isHitStop = t >= 1.78 && t < 1.90, pWipe = clamp((t - 1.90) / 0.34, 0, 1);
  if (t >= 2.24) { drawWinterTitleBg(ctx, w, h, t, clamp(1 - (t - 2.24) / 0.55, 0, 1)); return; }

  const portrait = h > w * 1.1, u = portrait ? w / 420 : Math.min(w / 960, h / 540);
  const cx0 = w * 0.5, cy0 = h * 0.52;
  let camZoom = 1, camX = 0, camY = 0, camRot = 0;
  if (t < 0.85) { const k = easeInOut(pFly); camZoom = lerp(0.94, 1.14, k); camX = lerp(56 * u, -20 * u, k); camY = lerp(10 * u, -8 * u, k); camRot = lerp(-0.048, 0.025, k); }
  else if (t < 1.78) { const k = easeOut(pSlow); camZoom = lerp(1.14, portrait ? 1.46 : 1.56, k); camX = lerp(-20 * u, (portrait ? -46 : -96) * u, k); camY = lerp(-8 * u, -16 * u, k); camRot = lerp(0.025, -0.082, k); }
  else { const sh = (isHitStop ? 7 : lerp(9, 0, pWipe)) * u; camZoom = lerp(portrait ? 1.5 : 1.6, portrait ? 1.66 : 1.78, pWipe); camX = (portrait ? -48 : -100) * u + Math.sin(t * 210) * sh; camY = -16 * u + Math.cos(t * 185) * sh; camRot = -0.085 + Math.sin(t * 160) * 0.015; }

  ctx.save();
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3b8ee8'); bg.addColorStop(0.5, '#8ed0fc'); bg.addColorStop(1, '#c7e7fb');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

  ctx.translate(cx0 + camX, cy0 + camY); ctx.rotate(camRot); ctx.scale(camZoom, camZoom); ctx.translate(-cx0, -cy0);

  const horizonY = cy0 - 30 * u;
  const sf = ctx.createLinearGradient(0, horizonY, 0, h + 260 * u);
  sf.addColorStop(0, '#e8f6ff'); sf.addColorStop(1, '#9fc7e8');
  ctx.fillStyle = sf; ctx.fillRect(-w, horizonY, w * 3, h * 2);
  drawPine(ctx, cx0 - 350 * u, horizonY + 12 * u, 1.05 * u); drawPine(ctx, cx0 - 270 * u, horizonY + 10 * u, 0.8 * u);
  drawPine(ctx, cx0 + 235 * u, horizonY + 12 * u, 0.9 * u); drawPine(ctx, cx0 + 330 * u, horizonY + 14 * u, 1.1 * u);

  // 겨울 햇살 기둥
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath(); ctx.moveTo(cx0 - 300 * u, -h); ctx.lineTo(cx0 - 140 * u, -h); ctx.lineTo(cx0 - 220 * u, horizonY); ctx.lineTo(cx0 - 400 * u, horizonY); ctx.fill();

  // 탁구대
  const tL1 = [cx0 - 330 * u, cy0 - 6 * u], tR1 = [cx0 + 125 * u, cy0 - 34 * u], tR2 = [cx0 + 305 * u, cy0 + 190 * u], tL2 = [cx0 - 440 * u, cy0 + 228 * u];
  ctx.fillStyle = 'rgba(25, 62, 118, 0.22)';
  ctx.beginPath(); ctx.moveTo(tL1[0] - 10 * u, tL1[1] + 54 * u); ctx.lineTo(tR1[0] + 10 * u, tR1[1] + 54 * u); ctx.lineTo(tR2[0] + 16 * u, tR2[1] + 54 * u); ctx.lineTo(tL2[0] - 16 * u, tL2[1] + 54 * u); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#153775';
  ctx.beginPath(); ctx.moveTo(tL2[0], tL2[1]); ctx.lineTo(tR2[0], tR2[1]); ctx.lineTo(tR2[0], tR2[1] + 18 * u); ctx.lineTo(tL2[0], tL2[1] + 18 * u); ctx.closePath(); ctx.fill();
  const tblG = ctx.createLinearGradient(tL1[0], tL1[1], tR2[0], tR2[1]);
  tblG.addColorStop(0, '#2e6bcc'); tblG.addColorStop(1, '#183f82');
  ctx.fillStyle = tblG; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.8 * u;
  ctx.beginPath(); ctx.moveTo(...tL1); ctx.lineTo(...tR1); ctx.lineTo(...tR2); ctx.lineTo(...tL2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.78)'; ctx.lineWidth = 2.8 * u;
  ctx.beginPath(); ctx.moveTo((tL1[0] + tR1[0]) * 0.5, (tL1[1] + tR1[1]) * 0.5); ctx.lineTo((tL2[0] + tR2[0]) * 0.5, (tL2[1] + tR2[1]) * 0.5); ctx.stroke();
  const nL = [lerp(tL1[0], tL2[0], 0.44), lerp(tL1[1], tL2[1], 0.44)], nR = [lerp(tR1[0], tR2[0], 0.44), lerp(tR1[1], tR2[1], 0.44)], netH = 26 * u;
  ctx.fillStyle = 'rgba(225,245,255,0.28)';
  ctx.beginPath(); ctx.moveTo(nL[0], nL[1] - netH); ctx.lineTo(nR[0], nR[1] - netH); ctx.lineTo(nR[0], nR[1]); ctx.lineTo(nL[0], nL[1]); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * u;
  ctx.beginPath(); ctx.moveTo(nL[0], nL[1] - netH); ctx.lineTo(nR[0], nR[1] - netH); ctx.stroke();

  const px = cx0 + (portrait ? 94 : 152) * u, py = cy0 + 36 * u;
  const hitX = px - 34 * u, hitY = py - 34 * u, bounceX = cx0 - 74 * u, bounceY = cy0 + 62 * u;

  if (t >= 0.36 && t < 1.35) {
    const bp = clamp((t - 0.36) / 0.55, 0, 1);
    ctx.save(); ctx.translate(bounceX, bounceY); ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(255,255,255,${(1 - bp) * 0.95})`; ctx.lineWidth = 4.2 * u;
    ctx.beginPath(); ctx.arc(0, 0, lerp(10, 72, easeOut(bp)) * u, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }

  // 산타 플레이어
  const windup = t < 0.85 ? lerp(0.15, 0.78, easeOut(pFly)) : t < 1.78 ? lerp(0.78, 1.04, easeOut(pSlow)) : isHitStop ? -0.05 : lerp(-0.18, -0.62, easeOut(pWipe));
  ctx.fillStyle = 'rgba(18,45,86,0.28)'; ctx.beginPath(); ctx.ellipse(px, py + 76 * u, 42 * u, 14 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(px, py); ctx.rotate(t < 1.78 ? lerp(0.02, 0.14, windup) : -0.16);
  drawSantaBodyHead(ctx, u, -9, (t < 1.78 ? windup * 10 : -14) * u);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-40 * u, 10 * u + windup * 6 * u, 11.5 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e5343b'; ctx.beginPath(); ctx.arc(-45 * u, 10 * u + windup * 6 * u, 10 * u, 0, Math.PI * 2); ctx.fill();

  const armAng = lerp(-1.25, 0.98, windup), handX = Math.cos(armAng) * 76 * u + 16 * u, handY = Math.sin(armAng) * 48 * u - 10 * u;
  if (t >= 1.76) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,138,31,0.85)'; ctx.lineWidth = 22 * u; ctx.beginPath(); ctx.arc(14 * u, -10 * u, 82 * u, -0.95, 0.88); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,246,255,0.96)'; ctx.lineWidth = 8 * u; ctx.beginPath(); ctx.arc(14 * u, -10 * u, 82 * u, -0.82, 0.72); ctx.stroke();
    ctx.restore();
  }
  ctx.save(); ctx.translate(handX, handY); ctx.rotate(armAng + 0.65);
  if (t >= 0.85 && t < 1.78) {
    ctx.fillStyle = `rgba(255, 75, 82, ${0.26 * easeOut(pSlow)})`;
    ctx.beginPath(); ctx.ellipse(0, -10 * u, 31 * u, 34 * u, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e5b783'; ctx.beginPath(); ctx.roundRect(-5.5 * u, 14 * u, 11 * u, 25 * u, 5 * u); ctx.fill();
  ctx.fillStyle = '#d7262e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * u;
  ctx.beginPath(); ctx.ellipse(0, -10 * u, 24 * u, 27 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.24)'; ctx.beginPath(); ctx.ellipse(-7 * u, -16 * u, 7 * u, 11 * u, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 24 * u, 10.5 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e5343b'; ctx.beginPath(); ctx.arc(0, 17 * u, 9.8 * u, 0, Math.PI * 2); ctx.fill();
  ctx.restore(); ctx.restore();

  // 공 + 실제 곡선 궤적 꼬리
  const s = ballProgress(t);
  let bx, by, br;
  if (t < 1.78) {
    const pos = ballAt(s, cx0, cy0, u, portrait, bounceX, bounceY, hitX, hitY);
    bx = pos.x; by = pos.y; br = pos.r;
    const span = lerp(0.22, 0.055, easeOut(pSlow));
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const s0 = clamp(s - (span * (i + 1)) / 16, 0, 1), s1 = clamp(s - (span * i) / 16, 0, 1);
      if (s1 <= s0) continue;
      const p0 = ballAt(s0, cx0, cy0, u, portrait, bounceX, bounceY, hitX, hitY);
      const p1 = ballAt(s1, cx0, cy0, u, portrait, bounceX, bounceY, hitX, hitY);
      ctx.strokeStyle = `rgba(255,168,60,${Math.pow(1 - i / 16, 1.6) * 0.78})`;
      ctx.lineWidth = Math.max(2, p1.r * 1.45 * (1 - i / 16));
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    ctx.restore();
  } else if (isHitStop) { bx = hitX; by = hitY; br = 26 * u; }
  else { const k = easeInOut(pWipe); bx = lerp(hitX, cx0 - 30 * u, k); by = lerp(hitY, cy0, k); br = lerp(26 * u, Math.max(w, h) * 0.75, Math.pow(k, 1.55)); }

  if (t < 1.90) {
    ctx.fillStyle = 'rgba(255,138,31,0.22)';
    ctx.beginPath(); ctx.ellipse(bx, Math.max(bounceY + 18 * u, by + 90 * u), br * 1.4, br * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (t >= 0.85 && t < 1.78) {
    ctx.strokeStyle = `rgba(255,255,255,${0.85 * Math.sin(pSlow * Math.PI)})`; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.arc(bx, by, lerp(56, 29, pSlow) * u, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.save();
  const bg2 = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
  bg2.addColorStop(0, '#ffe4b0'); bg2.addColorStop(0.55, '#ff8a1f'); bg2.addColorStop(1, '#d9531e');
  ctx.fillStyle = bg2; ctx.shadowColor = 'rgba(255,138,31,0.8)'; ctx.shadowBlur = 22 * u;
  ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  if (isHitStop || (pWipe > 0 && pWipe < 0.35)) {
    const k = isHitStop ? (t - 1.78) / 0.12 : 1 + pWipe * 2;
    ctx.save(); ctx.translate(hitX, hitY); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.arc(0, 0, (36 + k * 28) * u, 0, Math.PI * 2); ctx.stroke();
    for (const sp of SPARKS) {
      const r0 = (20 + k * 14 * sp.speed) * u, r1 = r0 + sp.len * u * (1.2 + k * 0.5);
      ctx.strokeStyle = sp.kind === 0 ? '#ffffff' : sp.kind === 1 ? '#9be2ff' : '#ffd166';
      ctx.lineWidth = 3.5 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(Math.cos(sp.ang) * r0, Math.sin(sp.ang) * r0); ctx.lineTo(Math.cos(sp.ang) * r1, Math.sin(sp.ang) * r1); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  const snowT = t < 0.85 ? t * 1.4 : t < 1.78 ? 1.19 + (t - 0.85) * 0.16 : 1.34 + (t - 1.78) * 2.2;
  drawSnow(ctx, w, h, snowT, 0.92, pWipe);
  if (t >= 0.85 && t < 1.96) drawSpeedLines(ctx, w, h, w * (portrait ? 0.58 : 0.62), h * 0.48, t < 1.78 ? easeOut(pSlow) * 0.92 : 1, t);
  drawLetterbox(ctx, w, h, t, pFly, pSlow, pWipe);
  if (isHitStop) { ctx.fillStyle = `rgba(240,250,255,${0.46 * (1 - (t - 1.78) / 0.12)})`; ctx.fillRect(0, 0, w, h); }
  if (pWipe > 0) drawDiagonalWipe(ctx, w, h, t, pWipe, 'rgba(255,255,255,0.96)', '#9be2ff', '#ff3b42');
}

// ═══════════════════════════════════════════
// 2) 🎣 낚시 시네마틱 (겨울 선착장 + 산타 + 거대 핑퐁 고래!)
// ═══════════════════════════════════════════
function drawPingPongWhale(ctx, x, y, s, rot, u) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);

  // 꼬리 (두 갈래)
  ctx.fillStyle = '#e2f2ff'; ctx.strokeStyle = '#1f4e9c'; ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(-78 * u, 8 * u);
  ctx.quadraticCurveTo(-116 * u, -24 * u, -130 * u, -46 * u);
  ctx.quadraticCurveTo(-102 * u, -34 * u, -92 * u, -12 * u);
  ctx.quadraticCurveTo(-124 * u, 6 * u, -136 * u, 24 * u);
  ctx.quadraticCurveTo(-104 * u, 28 * u, -78 * u, 16 * u);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // 흰 고래 몸통 (bigfish/models.js pingwhale 기반)
  const wg = ctx.createRadialGradient(20 * u, -26 * u, 12 * u, 0, 0, 108 * u);
  wg.addColorStop(0, '#ffffff'); wg.addColorStop(0.72, '#ebf7ff'); wg.addColorStop(1, '#c5e2fb');
  ctx.fillStyle = wg;
  ctx.beginPath(); ctx.ellipse(0, 0, 96 * u, 62 * u, -0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // 배 주름
  ctx.strokeStyle = 'rgba(31,78,156,0.28)'; ctx.lineWidth = 3 * u;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(24 * u, (30 + i * 8) * u, 42 * u, 0.15, 0.95); ctx.stroke(); }

  // 등에 주황 탁구공 점무늬
  for (const [dx, dy, dr] of [[-36, -34, 15], [-6, -42, 18], [26, -34, 12], [-54, -14, 10]]) {
    ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.arc(dx * u, dy * u, dr * u, 0, Math.PI * 2); ctx.fill();
  }

  // 눈 & 웃는 입
  ctx.fillStyle = '#14264a'; ctx.beginPath(); ctx.arc(52 * u, -6 * u, 7 * u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(54.5 * u, -8.5 * u, 2.6 * u, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1f4e9c'; ctx.lineWidth = 3.5 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(54 * u, 14 * u, 18 * u, 0.25, 1.15); ctx.stroke();

  // 가슴지느러미 = 빨간 탁구채
  ctx.save(); ctx.translate(16 * u, 26 * u); ctx.rotate(0.55);
  ctx.fillStyle = '#e5b783'; ctx.beginPath(); ctx.roundRect(-5 * u, -18 * u, 10 * u, 20 * u, 4 * u); ctx.fill();
  ctx.fillStyle = '#e5343b'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5 * u;
  ctx.beginPath(); ctx.ellipse(0, 14 * u, 21 * u, 24 * u, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // 숨구멍 물기둥 + 위에서 통통 튀는 주황 탁구공
  ctx.strokeStyle = '#9be2ff'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(26 * u, -56 * u); ctx.quadraticCurveTo(22 * u, -96 * u, 4 * u, -104 * u);
  ctx.moveTo(26 * u, -56 * u); ctx.quadraticCurveTo(32 * u, -96 * u, 50 * u, -102 * u);
  ctx.stroke();
  ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.arc(28 * u, -112 * u, 12 * u, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

function drawFishing(ctx, w, h, t) {
  const pFly = clamp(t / 0.85, 0, 1), pSlow = clamp((t - 0.85) / 0.93, 0, 1);
  const isHitStop = t >= 1.78 && t < 1.90, pWipe = clamp((t - 1.90) / 0.34, 0, 1);
  if (t >= 2.24) { drawWinterTitleBg(ctx, w, h, t, clamp(1 - (t - 2.24) / 0.55, 0, 1)); return; }

  const portrait = h > w * 1.1, u = portrait ? w / 420 : Math.min(w / 960, h / 540);
  const cx0 = w * 0.5, cy0 = h * 0.52;
  let camZoom = 1, camX = 0, camY = 0, camRot = 0;
  if (t < 0.85) { const k = easeInOut(pFly); camZoom = lerp(0.95, 1.12, k); camX = lerp(-24 * u, 16 * u, k); camY = lerp(8 * u, -8 * u, k); camRot = lerp(0.03, -0.02, k); }
  else if (t < 1.78) { const k = easeOut(pSlow); camZoom = lerp(1.12, portrait ? 1.42 : 1.50, k); camX = lerp(16 * u, 48 * u, k); camY = lerp(-8 * u, -18 * u, k); camRot = lerp(-0.02, 0.068, k); }
  else { const sh = (isHitStop ? 8 : lerp(10, 0, pWipe)) * u; camZoom = lerp(1.48, 1.28, pWipe); camX = 48 * u + Math.sin(t * 200) * sh; camY = lerp(-18 * u, 42 * u, pWipe) + Math.cos(t * 175) * sh; camRot = lerp(0.068, -0.04, pWipe); }

  ctx.save();
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2e7ce0'); sky.addColorStop(0.48, '#7dc7fa'); sky.addColorStop(1, '#bfe6ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

  ctx.translate(cx0 + camX, cy0 + camY); ctx.rotate(camRot); ctx.scale(camZoom, camZoom); ctx.translate(-cx0, -cy0);

  const seaY = cy0 + 26 * u;
  const seaG = ctx.createLinearGradient(0, seaY, 0, h + 260 * u);
  seaG.addColorStop(0, '#2a73c8'); seaG.addColorStop(0.5, '#194d94'); seaG.addColorStop(1, '#103166');
  ctx.fillStyle = seaG; ctx.fillRect(-w, seaY, w * 3, h * 2);

  // 눈 덮인 방파제 & 빨간 등대
  ctx.fillStyle = '#dcefff'; ctx.fillRect(cx0 - 440 * u, seaY - 12 * u, 210 * u, 18 * u);
  ctx.fillStyle = '#e5343b'; ctx.beginPath(); ctx.roundRect(cx0 - 392 * u, seaY - 82 * u, 24 * u, 72 * u, 4 * u); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(cx0 - 392 * u, seaY - 58 * u, 24 * u, 16 * u);
  ctx.fillStyle = '#ffd152'; ctx.beginPath(); ctx.arc(cx0 - 380 * u, seaY - 76 * u, 7 * u, 0, Math.PI * 2); ctx.fill();

  // 잔잔한 물결 반짝임
  ctx.strokeStyle = 'rgba(210,242,255,0.35)'; ctx.lineWidth = 3 * u; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const wy = seaY + (22 + i * 26) * u;
    const wx = cx0 + ((i * 137) % 520 - 300) * u + Math.sin(t * 2 + i) * 14 * u;
    ctx.beginPath(); ctx.moveTo(wx - 34 * u, wy); ctx.lineTo(wx + 34 * u, wy); ctx.stroke();
  }

  const spotX = cx0 - (portrait ? 75 : 135) * u, spotY = seaY + 72 * u;

  // 수면 아래 거대한 흰 고래 그림자
  if (t >= 0.45 && t < 1.88) {
    const shP = clamp((t - 0.45) / 1.33, 0, 1);
    ctx.save(); ctx.translate(spotX, spotY + lerp(36, 4, easeOut(shP)) * u);
    ctx.fillStyle = `rgba(180,232,255,${0.22 + shP * 0.35})`;
    ctx.beginPath(); ctx.ellipse(0, 0, lerp(45, 118, easeOut(shP)) * u, lerp(16, 42, easeOut(shP)) * u, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 물결 파문
  if (t >= 0.38) {
    for (let i = 0; i < 2; i++) {
      const rp = ((t - 0.38 + i * 0.42) % 0.85) / 0.85;
      ctx.save(); ctx.translate(spotX, spotY); ctx.scale(1, 0.36);
      ctx.strokeStyle = `rgba(255,255,255,${(1 - rp) * 0.85})`; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.arc(0, 0, lerp(14, 110, easeOut(rp)) * u, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }

  // 찌 (0~0.40 톡톡 → 0.40 푹!)
  const bobDip = t < 0.40 ? Math.sin(t * 28) * 5 * u : lerp(0, 26 * u, clamp((t - 0.40) / 0.25, 0, 1));
  if (t < 1.78) {
    ctx.save(); ctx.translate(spotX, spotY - 8 * u + bobDip);
    ctx.fillStyle = '#ff3b42'; ctx.beginPath(); ctx.arc(0, 0, 11 * u, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 11 * u, 0, Math.PI); ctx.fill();
    ctx.restore();
  }

  // 황금 '!' 입질 표시
  if (t >= 0.40 && t < 1.80) {
    const pop = easeOut(clamp((t - 0.40) / 0.22, 0, 1)), pulse = 1 + Math.sin(t * 16) * 0.06;
    ctx.save(); ctx.translate(spotX, spotY - 92 * u - (1 - pop) * 20 * u); ctx.scale(pop * pulse, pop * pulse);
    ctx.fillStyle = '#ffd152'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5 * u;
    ctx.beginPath(); ctx.roundRect(-10 * u, -42 * u, 20 * u, 48 * u, 10 * u); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 22 * u, 11 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // 🐋 거대 핑퐁 고래 대점프!
  if (t >= 1.66) {
    const wp = clamp((t - 1.66) / 0.56, 0, 1);
    drawPingPongWhale(ctx, lerp(spotX - 15 * u, spotX + 55 * u, easeOut(wp)), lerp(spotY + 95 * u, spotY - 125 * u, easeOut(wp)), lerp(0.55, 1.38, easeOut(wp)), lerp(-0.55, -0.18, easeOut(wp)), u);
    ctx.save(); ctx.translate(spotX, spotY);
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI * (0.1 + (i / 11) * 0.8), dist = lerp(24, 165, easeOut(wp)) * u * (0.7 + (i % 3) * 0.22), dr = lerp(16, 6, wp) * u;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(155,226,255,0.88)';
      ctx.beginPath(); ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, dr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 눈 덮인 선착장 나무 데크
  const deckX = cx0 + (portrait ? 38 : 95) * u, deckY = seaY + 46 * u;
  ctx.fillStyle = '#6d472b'; ctx.fillRect(deckX, deckY, w, 190 * u);
  ctx.fillStyle = '#8b5e3c'; ctx.fillRect(deckX - 12 * u, deckY - 10 * u, w, 24 * u);
  ctx.fillStyle = '#eff8ff'; ctx.beginPath(); ctx.roundRect(deckX - 12 * u, deckY - 15 * u, w, 12 * u, 6 * u); ctx.fill();

  // 산타 낚시꾼
  const sx = deckX + 74 * u, sy = deckY - 62 * u;
  const pull = t < 0.85 ? lerp(0.0, 0.35, easeOut(pFly)) : t < 1.78 ? lerp(0.35, 0.85, easeOut(pSlow)) : lerp(0.85, 1.35, easeOut(pWipe));
  const rodBaseX = -26 * u, rodBaseY = 4 * u;
  const rodTipX = lerp(-128, -96, clamp(pull, 0, 1)) * u, rodTipY = lerp(-96, -152, clamp(pull, 0, 1)) * u;
  const bendCtrlX = lerp(-86, -118, clamp(pull, 0, 1)) * u, bendCtrlY = lerp(-56, -134, clamp(pull, 0, 1)) * u;

  ctx.save(); ctx.translate(sx, sy); ctx.rotate(lerp(-0.04, 0.24, pull));
  drawSantaBodyHead(ctx, u, -10, pull * 14 * u);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6 * u; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rodBaseX, rodBaseY); ctx.quadraticCurveTo(bendCtrlX, bendCtrlY, rodTipX, rodTipY); ctx.stroke();
  ctx.fillStyle = '#e5343b'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * u;
  ctx.beginPath(); ctx.arc(rodBaseX, rodBaseY, 10 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(rodBaseX - 12 * u, rodBaseY - 10 * u, 9.5 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  if (t < 1.95) {
    ctx.strokeStyle = t >= 0.85 ? 'rgba(255,255,255,0.95)' : 'rgba(220,245,255,0.72)';
    ctx.lineWidth = t >= 0.85 ? 3.2 * u : 2 * u;
    ctx.beginPath(); ctx.moveTo(sx + rodTipX * 0.95, sy + rodTipY * 0.92); ctx.lineTo(spotX, spotY + (t >= 1.78 ? -65 * u : 0)); ctx.stroke();
  }
  ctx.restore();

  const snowT = t < 0.85 ? t * 1.4 : t < 1.78 ? 1.19 + (t - 0.85) * 0.16 : 1.34 + (t - 1.78) * 2.2;
  drawSnow(ctx, w, h, snowT, 0.92, pWipe);
  if (t >= 0.85 && t < 1.96) drawSpeedLines(ctx, w, h, w * 0.42, h * 0.56, t < 1.78 ? easeOut(pSlow) * 0.9 : 1, t);
  drawLetterbox(ctx, w, h, t, pFly, pSlow, pWipe);
  if (isHitStop) { ctx.fillStyle = `rgba(220,248,255,${0.46 * (1 - (t - 1.78) / 0.12)})`; ctx.fillRect(0, 0, w, h); }
  if (pWipe > 0) drawDiagonalWipe(ctx, w, h, t, pWipe, 'rgba(255,255,255,0.97)', '#66d0ff', '#1f6fe0');
}

// ═══════════════════════════════════════════
// 3) 🚗 09시 출근길 시네마틱 (기본 로드스터 산타 vs 대형 '09 출근 급행' 버스 칼회피!)
// ═══════════════════════════════════════════
function drawBus(ctx, x, y, s, u, blinkOn) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(10,20,44,0.38)'; ctx.beginPath(); ctx.ellipse(0, 88 * u, 108 * u, 22 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#151924';
  ctx.beginPath(); ctx.roundRect(-92 * u, 54 * u, 30 * u, 36 * u, 8 * u); ctx.fill();
  ctx.beginPath(); ctx.roundRect(62 * u, 54 * u, 30 * u, 36 * u, 8 * u); ctx.fill();
  const bg = ctx.createLinearGradient(0, -110 * u, 0, 74 * u);
  bg.addColorStop(0, '#2a63c4'); bg.addColorStop(0.6, '#1c448c'); bg.addColorStop(1, '#142f63');
  ctx.fillStyle = bg; ctx.strokeStyle = '#cfe8ff'; ctx.lineWidth = 3.5 * u;
  ctx.beginPath(); ctx.roundRect(-98 * u, -108 * u, 196 * u, 178 * u, 18 * u); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2f9ff'; ctx.beginPath(); ctx.roundRect(-90 * u, -113 * u, 180 * u, 12 * u, 6 * u); ctx.fill();
  ctx.fillStyle = '#10182b'; ctx.beginPath(); ctx.roundRect(-64 * u, -94 * u, 128 * u, 24 * u, 6 * u); ctx.fill();
  ctx.fillStyle = '#ffb830'; ctx.font = `900 ${Math.round(15 * u)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('09 출근 급행', 0, -81 * u);
  const wg = ctx.createLinearGradient(0, -64 * u, 0, 4 * u);
  wg.addColorStop(0, '#8ed0fc'); wg.addColorStop(1, '#264f8a');
  ctx.fillStyle = wg; ctx.beginPath(); ctx.roundRect(-84 * u, -62 * u, 168 * u, 68 * u, 10 * u); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-96 * u, 16 * u, 192 * u, 10 * u);
  for (const lx of [-66 * u, 66 * u]) {
    const lg = ctx.createRadialGradient(lx, 42 * u, 4 * u, lx, 42 * u, 56 * u);
    lg.addColorStop(0, 'rgba(255,244,190,0.92)'); lg.addColorStop(0.4, 'rgba(255,224,130,0.35)'); lg.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, 42 * u, 56 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.roundRect(lx - 18 * u, 33 * u, 36 * u, 18 * u, 6 * u); ctx.fill();
  }
  if (blinkOn) { ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.arc(-84 * u, 42 * u, 8 * u, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// ★ 게임 내 기본 로드스터(07-car-models.js roadster) 그대로 구현!
// - 차체: 앰버 오렌지(#d97706) + 금색 사이드 트림(#f5c542)
// - 앞유리: 기울어진 진한 유리(#1c2a38) + 크롬 프레임(#e6e6e6) + 양옆 차체색 사이드미러
// - 실내: 검정 바닥 + 갈색 가죽 시트(#5a2e1a, 좌 운전석 산타 · 우 조수석) + 크롬 롤바
// - 후면: 검정 범퍼(#18181b) + 크롬 쌍 머플러 + 빨간 네모 테일라이트(#ff2a2a) + 하얀 번호판(#f0f0f0)
function drawDefaultRoadster(ctx, x, y, tilt, steer, u, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // 바닥 그림자
  ctx.fillStyle = 'rgba(10, 22, 48, 0.38)';
  ctx.beginPath(); ctx.ellipse(0, 50 * u, 92 * u, 17 * u, 0, 0, Math.PI * 2); ctx.fill();

  // 좌우 타이어 (#151515) + 은색 림(#c8ccd2) 살짝 보임
  ctx.fillStyle = '#151515';
  ctx.beginPath(); ctx.roundRect(-84 * u, 22 * u, 25 * u, 28 * u, 6 * u); ctx.fill();
  ctx.beginPath(); ctx.roundRect(59 * u, 22 * u, 25 * u, 28 * u, 6 * u); ctx.fill();
  ctx.fillStyle = '#c8ccd2';
  ctx.fillRect(-84 * u, 31 * u, 4 * u, 10 * u);
  ctx.fillRect(80 * u, 31 * u, 4 * u, 10 * u);

  // 양옆 차체색 사이드미러
  ctx.fillStyle = '#d97706';
  ctx.beginPath(); ctx.roundRect(-92 * u, -24 * u, 18 * u, 10 * u, 3 * u); ctx.fill();
  ctx.beginPath(); ctx.roundRect(74 * u, -24 * u, 18 * u, 10 * u, 3 * u); ctx.fill();

  // 기울어진 진한 앞유리 (#1c2a38) + 상단 크롬 프레임 (#e6e6e6)
  ctx.fillStyle = 'rgba(28, 42, 56, 0.78)';
  ctx.beginPath();
  ctx.moveTo(-64 * u, -20 * u); ctx.lineTo(-56 * u, -50 * u);
  ctx.lineTo(56 * u, -50 * u); ctx.lineTo(64 * u, -20 * u);
  ctx.closePath(); ctx.fill();
  // 유리 반사 하이라이트
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(-42 * u, -22 * u); ctx.lineTo(-32 * u, -48 * u);
  ctx.lineTo(-14 * u, -48 * u); ctx.lineTo(-24 * u, -22 * u);
  ctx.closePath(); ctx.fill();
  // 크롬 앞유리 상단 프레임
  ctx.fillStyle = '#e6e6e6';
  ctx.beginPath(); ctx.roundRect(-60 * u, -53 * u, 120 * u, 6 * u, 3 * u); ctx.fill();

  // 검정 오픈카 실내 바닥 (#18181b)
  ctx.fillStyle = '#18181b';
  ctx.beginPath(); ctx.roundRect(-64 * u, -24 * u, 128 * u, 30 * u, 8 * u); ctx.fill();

  // 갈색 가죽 시트 2개 (#5a2e1a): 오른쪽 조수석 등받이 + 왼쪽 운전석 등받이
  ctx.fillStyle = '#5a2e1a';
  ctx.strokeStyle = '#3f1e10'; ctx.lineWidth = 2 * u;
  ctx.beginPath(); ctx.roundRect(12 * u, -34 * u, 38 * u, 36 * u, 8 * u); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-50 * u, -34 * u, 38 * u, 36 * u, 8 * u); ctx.fill(); ctx.stroke();

  // 🎅 운전석(왼쪽)에 탄 산타 드라이버! (핸들 꺾으며 모자 휘날림)
  ctx.save();
  ctx.translate(-30 * u + steer * 6 * u, -14 * u);
  ctx.scale(0.64, 0.64);
  ctx.fillStyle = '#e5343b';
  ctx.beginPath(); ctx.roundRect(-34 * u, -14 * u, 68 * u, 42 * u, 20 * u); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(0, -14 * u, 25 * u, 8.5 * u, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe0c0';
  ctx.beginPath(); ctx.arc(0, -44 * u, 29 * u, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(0, -64 * u);
  drawSantaHat(ctx, u, 18 * u + Math.sin(t * 24) * 5 * u);
  ctx.restore();
  ctx.restore();

  // 크롬 롤바 (시트 바로 뒤 기둥 2개 + 가로 막대 #e6e6e6 — 기본 로드스터 시그니처!)
  ctx.fillStyle = '#e6e6e6';
  ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 1.5 * u;
  ctx.beginPath(); ctx.roundRect(-38 * u, -38 * u, 8 * u, 36 * u, 3 * u); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(30 * u, -38 * u, 8 * u, 36 * u, 3 * u); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-42 * u, -42 * u, 84 * u, 8 * u, 4 * u); ctx.fill(); ctx.stroke();

  // 넓고 낮은 로드스터 차체 (앰버 오렌지 #d97706)
  const bodyG = ctx.createLinearGradient(0, -12 * u, 0, 42 * u);
  bodyG.addColorStop(0, '#f08e16');
  bodyG.addColorStop(0.5, '#d97706');
  bodyG.addColorStop(1, '#a85704');
  ctx.fillStyle = bodyG;
  ctx.beginPath(); ctx.roundRect(-84 * u, -8 * u, 168 * u, 44 * u, 10 * u); ctx.fill();

  // 금색 사이드·트렁크 포인트 라인 (#f5c542 — ACCENT_COLOR.roadster!)
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(-84 * u, 0, 168 * u, 4.5 * u);

  // 빨간 네모 테일라이트 (#ff2a2a + 빛 번짐)
  for (const tx of [-58 * u, 58 * u]) {
    ctx.save();
    ctx.fillStyle = '#ff2a2a';
    ctx.shadowColor = '#ff2a2a'; ctx.shadowBlur = 16 * u;
    ctx.beginPath(); ctx.roundRect(tx - 16 * u, 6 * u, 32 * u, 12 * u, 3 * u); ctx.fill();
    ctx.restore();
  }

  // 검정 뒤 범퍼 (#18181b)
  ctx.fillStyle = '#18181b';
  ctx.beginPath(); ctx.roundRect(-82 * u, 28 * u, 164 * u, 13 * u, 4 * u); ctx.fill();

  // 크롬 쌍 머플러 (#e6e6e6)
  for (const ex of [-36 * u, 36 * u]) {
    ctx.fillStyle = '#e6e6e6';
    ctx.beginPath(); ctx.arc(ex, 36 * u, 6.5 * u, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2d31';
    ctx.beginPath(); ctx.arc(ex, 36 * u, 3.6 * u, 0, Math.PI * 2); ctx.fill();
  }

  // 하얀 번호판 (#f0f0f0)
  ctx.fillStyle = '#f0f0f0';
  ctx.beginPath(); ctx.roundRect(-24 * u, 15 * u, 48 * u, 14 * u, 3 * u); ctx.fill();
  ctx.fillStyle = '#18181b';
  ctx.font = `800 ${Math.round(9.5 * u)}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('09:00', 0, 22.5 * u);

  ctx.restore();
}

function drawCommute(ctx, w, h, t) {
  const pFly = clamp(t / 0.85, 0, 1), pSlow = clamp((t - 0.85) / 0.93, 0, 1);
  const isHitStop = t >= 1.78 && t < 1.90, pWipe = clamp((t - 1.90) / 0.34, 0, 1);
  if (t >= 2.24) { drawWinterTitleBg(ctx, w, h, t, clamp(1 - (t - 2.24) / 0.55, 0, 1)); return; }

  const portrait = h > w * 1.1, u = portrait ? w / 420 : Math.min(w / 960, h / 540);
  const cx0 = w * 0.5, cy0 = h * 0.52;
  let camZoom = 1, camX = 0, camY = 0, camRot = 0;
  if (t < 0.85) { const k = easeInOut(pFly); camZoom = lerp(0.96, 1.14, k); camX = lerp(0, 12 * u, k); camY = lerp(8 * u, -6 * u, k); camRot = lerp(0, -0.025, k); }
  else if (t < 1.78) { const k = easeOut(pSlow); camZoom = lerp(1.14, portrait ? 1.44 : 1.54, k); camX = lerp(12 * u, 44 * u, k); camY = lerp(-6 * u, -24 * u, k); camRot = lerp(-0.025, -0.085, k); }
  else { const sh = (isHitStop ? 8 : lerp(10, 0, pWipe)) * u; camZoom = lerp(1.52, 1.68, pWipe); camX = 44 * u + Math.sin(t * 220) * sh; camY = -24 * u + Math.cos(t * 190) * sh; camRot = -0.095; }

  ctx.save();
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2e74d4'); sky.addColorStop(0.45, '#7bc2fa'); sky.addColorStop(0.65, '#ffe3c4'); sky.addColorStop(1, '#dcefff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

  ctx.translate(cx0 + camX, cy0 + camY); ctx.rotate(camRot); ctx.scale(camZoom, camZoom); ctx.translate(-cx0, -cy0);

  const horY = cy0 - 52 * u;
  for (const [bx, bh, bw] of [[-380, 90, 62], [-300, 130, 56], [-220, 74, 58], [180, 110, 64], [260, 145, 70], [345, 86, 60]]) {
    ctx.fillStyle = '#5c8bc4'; ctx.fillRect(cx0 + bx * u, horY - bh * u, bw * u, bh * u + 12 * u);
    ctx.fillStyle = '#eef8ff'; ctx.fillRect(cx0 + bx * u, horY - bh * u - 5 * u, bw * u, 6 * u);
  }
  ctx.fillStyle = '#dcefff'; ctx.fillRect(-w, horY, w * 3, h * 2);

  // 3차선 겨울 도로
  const rTopL = cx0 - 110 * u, rTopR = cx0 + 110 * u, rBotL = cx0 - 470 * u, rBotR = cx0 + 470 * u, rBotY = cy0 + 270 * u;
  ctx.fillStyle = '#2d3b58';
  ctx.beginPath(); ctx.moveTo(rTopL, horY); ctx.lineTo(rTopR, horY); ctx.lineTo(rBotR, rBotY); ctx.lineTo(rBotL, rBotY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8 * u;
  ctx.beginPath(); ctx.moveTo(rTopL, horY); ctx.lineTo(rBotL, rBotY); ctx.moveTo(rTopR, horY); ctx.lineTo(rBotR, rBotY); ctx.stroke();

  const roadT = t < 0.85 ? t * 4.5 : t < 1.78 ? 3.825 + (t - 0.85) * 0.45 : 4.24 + (t - 1.78) * 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  for (const lane of [-0.33, 0.33]) {
    for (let i = 0; i < 8; i++) {
      const p0 = (i / 8 + roadT * 0.25) % 1, p1 = Math.min(1, p0 + 0.065);
      const e0 = Math.pow(p0, 1.7), e1 = Math.pow(p1, 1.7);
      ctx.lineWidth = lerp(2, 7.5, e0) * u;
      ctx.beginPath();
      ctx.moveTo(cx0 + lane * lerp(220, 940, e0) * u, lerp(horY, rBotY, e0));
      ctx.lineTo(cx0 + lane * lerp(220, 940, e1) * u, lerp(horY, rBotY, e1));
      ctx.stroke();
    }
  }

  // 거대한 '09 출근 급행' 버스
  const busP = t < 0.85 ? lerp(0.18, 0.78, easeOut(pFly)) : t < 1.78 ? lerp(0.78, 0.96, easeOut(pSlow)) : lerp(0.96, 1.48, easeInOut(pWipe));
  const busX = cx0 + lerp(16, 128, clamp((busP - 0.5) / 0.9, 0, 1)) * u;
  const busY = lerp(horY + 12 * u, cy0 + 48 * u, Math.pow(clamp(busP, 0, 1.45), 1.35));
  drawBus(ctx, busX, busY, lerp(0.28, 1.25, clamp(busP, 0, 1.45)), u, Math.floor(t * 6) % 2 === 0);

  // 기본 로드스터 (산타 탑승!) — 왼쪽 차선 칼타이밍 회피!
  const dodge = t < 0.85 ? 0 : t < 1.78 ? easeOut(pSlow) * 0.65 : lerp(0.65, 1.15, easeOut(pWipe));
  const carX = cx0 + lerp(0, -(portrait ? 96 : 155) * u, dodge);
  const carY = cy0 + 132 * u - (t >= 1.78 ? pWipe * 22 * u : 0);
  const carTilt = t < 0.85 ? 0 : t < 1.78 ? -0.18 * easeOut(pSlow) : lerp(-0.18, -0.04, pWipe);

  if (t >= 0.85) {
    ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx0 - 40 * u, carY + 55 * u); ctx.quadraticCurveTo(carX + 45 * u, carY + 52 * u, carX - 45 * u, carY + 42 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx0 + 40 * u, carY + 55 * u); ctx.quadraticCurveTo(carX + 105 * u, carY + 52 * u, carX + 45 * u, carY + 42 * u); ctx.stroke();
  }
  drawDefaultRoadster(ctx, carX, carY, carTilt, -dodge, u, t);

  // 칼타이밍 스침 스파크
  const sparkX = (carX + busX) * 0.5 + 14 * u, sparkY = carY - 22 * u;
  if (isHitStop || (pWipe > 0 && pWipe < 0.45)) {
    const k = isHitStop ? (t - 1.78) / 0.12 : 1 + pWipe * 2;
    ctx.save(); ctx.translate(sparkX, sparkY);
    ctx.strokeStyle = '#ffd152'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.arc(0, 0, (28 + k * 30) * u, 0, Math.PI * 2); ctx.stroke();
    for (const sp of SPARKS) {
      const r0 = (16 + k * 14 * sp.speed) * u, r1 = r0 + sp.len * u * 1.4;
      ctx.strokeStyle = sp.kind === 2 ? '#ffd152' : sp.kind === 1 ? '#ff8a1f' : '#ffffff';
      ctx.lineWidth = 3.5 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(Math.cos(sp.ang) * r0, Math.sin(sp.ang) * r0); ctx.lineTo(Math.cos(sp.ang) * r1, Math.sin(sp.ang) * r1); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();

  if (t < 2.05) {
    ctx.save();
    ctx.fillStyle = 'rgba(14,26,58,0.56)'; ctx.beginPath(); ctx.roundRect(w - 94, 14, 78, 28, 14); ctx.fill();
    ctx.fillStyle = '#ffd152'; ctx.font = '800 13px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('08:59', w - 55, 28);
    ctx.restore();
  }

  const snowT = t < 0.85 ? t * 1.5 : t < 1.78 ? 1.27 + (t - 0.85) * 0.14 : 1.40 + (t - 1.78) * 2.4;
  drawSnow(ctx, w, h, snowT, 0.9, pWipe);
  if (t >= 0.85 && t < 1.96) drawSpeedLines(ctx, w, h, w * 0.5, h * 0.58, t < 1.78 ? easeOut(pSlow) * 0.92 : 1, t);
  drawLetterbox(ctx, w, h, t, pFly, pSlow, pWipe);
  if (isHitStop) { ctx.fillStyle = `rgba(255,244,210,${0.44 * (1 - (t - 1.78) / 0.12)})`; ctx.fillRect(0, 0, w, h); }
  if (pWipe > 0) drawDiagonalWipe(ctx, w, h, t, pWipe, 'rgba(255,255,255,0.95)', '#ffd152', '#ff3b42');
}

// ───────── 상태 전환 & 입장 처리 ─────────
function isBackendReady() {
  const maxWait = S.mode === 'short' ? SHORT_MAX_WAIT : FULL_MAX_WAIT;
  if (S.elapsed >= maxWait) return S.authDone;
  return S.authDone && S.plazaReady && S.warmFrames >= WARM_FRAMES;
}

function showTitleUI() {
  if (S.titleShown) return;
  S.titleShown = true;
  uiEl()?.classList.remove('hidden');
  const lg = logoEl();
  if (lg) {
    lg.classList.remove('entry-slam');
    void lg.offsetWidth;
    lg.classList.add('entry-slam');
  }
}

function markSeen() {
  try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* 무시 */ }
}

function dismiss(withSound) {
  if (S.entered) return;
  S.entered = true;
  S.fading = true;
  S.canClick = false;
  markSeen();
  if (withSound) {
    initAudio();
    playUI('enter');
  }
  const cb = S.onEnter;
  S.onEnter = null;
  cb?.(S.authResult);

  const root = el();
  if (root) {
    root.classList.remove('can-enter');
    root.classList.add('out');
    setTimeout(() => {
      S.active = false;
      S.fading = false;
      cancelAnimationFrame(S.raf);
      root.classList.add('hidden');
      root.classList.remove('out');
      const cv = cvEl();
      if (cv) { cv.width = 1; cv.height = 1; }
    }, 480);
  } else {
    S.active = false;
    S.fading = false;
    cancelAnimationFrame(S.raf);
  }
}

function tick(now) {
  if (!S.active) return;
  if (!S.t0) S.t0 = now;
  const elapsed = (now - S.t0) / 1000;
  S.elapsed = elapsed;

  if (S.ctx) {
    if (S.mode === 'short') drawWinterTitleBg(S.ctx, S.w, S.h, elapsed, 0);
    else if (S.scene === 'fish') drawFishing(S.ctx, S.w, S.h, elapsed);
    else if (S.scene === 'commute') drawCommute(S.ctx, S.w, S.h, elapsed);
    else drawPingPong(S.ctx, S.w, S.h, elapsed);
  }

  if (S.mode === 'short') {
    showTitleUI();
    const minP = clamp(elapsed / SHORT_MIN_DUR, 0, 1);
    const ready = isBackendReady();
    const pct = ready ? Math.round(easeOut(minP) * 100) : Math.min(92, Math.round(easeOut(minP) * 90));
    if (barFillEl()) barFillEl().style.width = `${pct}%`;
    if (statusEl()) statusEl().textContent = ready ? '준비 끝!' : '광장으로 돌아가는 중…';
    if (minP >= 1 && ready) { dismiss(false); return; }
  } else {
    if (elapsed >= 2.16) showTitleUI();
    if (S.titleShown && !S.canClick) {
      const minP = clamp((elapsed - 2.16) / (FULL_MIN_DUR - 2.16), 0, 1);
      const ready = isBackendReady();
      const pct = ready ? Math.round(easeOut(minP) * 100) : Math.min(92, Math.round(easeOut(minP) * 88));
      if (barFillEl()) barFillEl().style.width = `${pct}%`;
      if (statusEl()) {
        const msgs = STATUS_MSG[S.scene] || STATUS_MSG.pingpong;
        statusEl().textContent = pct >= 100 ? '준비 끝!' : pct >= 55 ? msgs[1] : msgs[0];
      }
      if (minP >= 1 && ready) {
        if (S.authResult === 'ok') {
          S.canClick = true;
          barWrapEl()?.classList.add('hidden');
          enterEl()?.classList.remove('hidden');
          el()?.classList.add('can-enter');
        } else {
          if (!S.autoAt) S.autoAt = elapsed;
          if (elapsed - S.autoAt >= LOGIN_HOLD) { dismiss(false); return; }
        }
      }
    }
  }

  S.raf = requestAnimationFrame(tick);
}

function handleEnterClick(e) {
  if (!S.canClick || S.entered) return;
  e?.preventDefault?.();
  dismiss(true);
}

function handleEnterKey(e) {
  if (!S.canClick || S.entered) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    dismiss(true);
  }
}

window.addEventListener('resize', () => { if (S.active) resizeCanvas(); });

// ───────── 공개 API (main.js에서 연결) ─────────
export const entrySplash = {
  get active() { return S.active; },
  get mode() { return S.mode; },

  init(onEnter) {
    S.onEnter = onEnter;
    const root = el();
    if (S.mode === 'skip' || !root) {
      root?.classList.add('hidden');
      S.active = false;
      return;
    }
    S.active = true;
    root.classList.remove('hidden', 'out', 'can-enter');
    resizeCanvas();
    if (S.ctx) drawWinterTitleBg(S.ctx, S.w, S.h, 0, 0);
    root.addEventListener('click', handleEnterClick);
    window.addEventListener('keydown', handleEnterKey);
  },

  start() {
    if (!S.active || S.started) return;
    S.started = true;
    S.t0 = 0;
    S.raf = requestAnimationFrame(tick);
  },

  setAuthDone(r) {
    S.authDone = true;
    S.authResult = r;
    if (S.mode === 'skip' && !S.entered) {
      S.entered = true;
      const cb = S.onEnter;
      S.onEnter = null;
      cb?.(r);
    }
  },

  setPlazaReady() {
    S.plazaReady = true;
  },

  markWarmFrame() {
    if (S.active && !S.fading && S.authDone) S.warmFrames++;
  },

  pause3D() {
    if (!S.active || S.fading) return false;
    if (!S.started) return false;
    if (S.mode === 'full' && S.elapsed < FULL_WIPE_AT) return true;
    if (S.warmFrames >= WARM_FRAMES && S.authDone && S.plazaReady) return true;
    return false;
  },
};

export const entryDebug = {
  get state() {
    return {
      mode: S.mode, scene: S.scene, active: S.active, elapsed: +S.elapsed.toFixed(2),
      authDone: S.authDone, authResult: S.authResult, plazaReady: S.plazaReady, warmFrames: S.warmFrames, canClick: S.canClick,
    };
  },
  dismiss: () => dismiss(false),
};
