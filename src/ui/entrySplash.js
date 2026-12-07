// 링크 접속 시 대기·인트로 화면 (2D 시네마틱 스매시 연출 + 뒤에서 3D 광장 로딩·안정화)
// - 처음 접속(새 세션): 공 날아옴 → 치기 전 슬로우모션 → 스매시 '슉' 전환 → 로고 등장 (약 2.85초)
//   · 자동 로그인 완료: "아무 곳이나 클릭해서 입장" → 클릭 시 소리 켜짐 + 광장 전경에서 내 캐릭터로 카메라 내려오기
//   · 비로그인: 클릭 없이 자동으로 광장 전경 + 로그인 화면 전환
// - 같은 세션 새로고침: 짧은 로고 로딩(약 0.85초) 후 클릭 없이 바로 입장
// - URL 시험용: ?intro=1 (풀 인트로 강제) · ?intro=short (짧은 새로고침 강제) · ?intro=0 (건너뛰기)
import { initAudio, playUI } from '../audio.js';

const SEEN_KEY = 'smash-intro-seen';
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

function detectMode() {
  const q = new URLSearchParams(location.search).get('intro');
  if (q === '0') return 'skip';
  if (q === '1' || q === 'full') return 'full';
  if (q === 'short') return 'short';
  let seen = false;
  try { seen = !!sessionStorage.getItem(SEEN_KEY); } catch { /* 무시 */ }
  return seen ? 'short' : 'full';
}

const el = () => document.getElementById('entry-splash');
const cvEl = () => document.getElementById('entry-cv');
const uiEl = () => document.getElementById('entry-ui');
const logoEl = () => document.getElementById('entry-logo');
const barWrapEl = () => document.getElementById('entry-bar-wrap');
const barFillEl = () => document.getElementById('entry-bar-fill');
const statusEl = () => document.getElementById('entry-status');
const enterEl = () => document.getElementById('entry-enter');

const S = {
  mode: detectMode(),
  active: false, // 지금 화면을 덮고 있는지 (페이드아웃 끝나기 전까지 true)
  fading: false, // 걷히는 중인지
  started: false, // 시네마틱 시계가 시작됐는지 (초기 3D 1프레임 시동 뒤 시작)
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
  sparks: [],
};

// 임팩트 순간 흩어지는 작은 빛 조각 (한 번만 시드)
for (let i = 0; i < 16; i++) {
  const ang = (i / 16) * Math.PI * 2 + ((i * 37) % 10) * 0.03;
  S.sparks.push({ ang, speed: 0.65 + ((i * 29) % 10) * 0.08, len: 14 + (i % 4) * 8, warm: i % 2 === 0 });
}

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

// ───────── 2D 시네마틱 그리기 ─────────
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
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.07 + pulse * 0.16) * intensity})`;
    ctx.lineWidth = (1.4 + (i % 3) * 0.9) * Math.max(0.8, base / 520);
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * maxR, Math.sin(ang) * maxR);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTitleBg(ctx, w, h, t, burstK = 0) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.34, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  g.addColorStop(0, '#2f69c8');
  g.addColorStop(0.54, '#1f4e9c');
  g.addColorStop(1, '#15346b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 은은한 탁구 코트 라인
  const pad = Math.max(16, Math.min(w, h) * 0.045);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, pad);
  ctx.lineTo(w * 0.5, h - pad);
  ctx.stroke();
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(pad, h * 0.5);
  ctx.lineTo(w - pad, h * 0.5);
  ctx.stroke();
  ctx.restore();

  if (burstK > 0.01) {
    drawSpeedLines(ctx, w, h, w * 0.5, h * 0.45, burstK * 0.55, t);
  }
}

function drawCinematic(ctx, w, h, t) {
  // 타임라인 (초):
  // 0.00 ~ 0.85 : 공이 날아옴 (탁구대 한 번 튕기며 빠르게 다가옴)
  // 0.85 ~ 1.78 : 치기 전 슬로우모션 (카메라 강하게 줌인 + 틸트 + 집중선 + 레터박스)
  // 1.78 ~ 1.90 : 임팩트 히트스탑 (치는 순간 잠깐 멈춤 + 번쩍 + 충격파)
  // 1.90 ~ 2.24 : 공이 렌즈로 돌진 + 대각선 '슉!' 전환 와이프
  // 2.24 ~      : 탁구대 블루 타이틀 화면
  const pFly = clamp(t / 0.85, 0, 1);
  const pSlow = clamp((t - 0.85) / 0.93, 0, 1);
  const isHitStop = t >= 1.78 && t < 1.90;
  const pWipe = clamp((t - 1.90) / 0.34, 0, 1);
  const afterWipe = t >= 2.24;

  if (afterWipe) {
    const burst = clamp(1 - (t - 2.24) / 0.55, 0, 1);
    drawTitleBg(ctx, w, h, t, burst);
    return;
  }

  // 세로 화면(휴대폰)에서도 플레이어·탁구대·공이 다 잘 들어오게 기준 크기 계산
  const portrait = h > w * 1.1;
  const u = portrait ? w / 420 : Math.min(w / 960, h / 540);
  const cx0 = w * 0.5;
  const cy0 = h * 0.52;

  // 시네마틱 카메라 변환
  let camZoom = 1;
  let camX = 0;
  let camY = 0;
  let camRot = 0;

  if (t < 0.85) {
    const k = easeInOut(pFly);
    camZoom = lerp(0.94, 1.14, k);
    camX = lerp(56 * u, -20 * u, k);
    camY = lerp(10 * u, -8 * u, k);
    camRot = lerp(-0.048, 0.025, k);
  } else if (t < 1.78) {
    const k = easeOut(pSlow);
    camZoom = lerp(1.14, portrait ? 1.46 : 1.56, k);
    camX = lerp(-20 * u, (portrait ? -46 : -96) * u, k);
    camY = lerp(-8 * u, -16 * u, k);
    camRot = lerp(0.025, -0.082, k);
  } else {
    const shakeAmp = (isHitStop ? 7 : lerp(9, 0, pWipe)) * u;
    camZoom = lerp(portrait ? 1.5 : 1.6, portrait ? 1.66 : 1.78, pWipe);
    camX = (portrait ? -48 : -100) * u + Math.sin(t * 210) * shakeAmp;
    camY = -16 * u + Math.cos(t * 185) * shakeAmp;
    camRot = -0.085 + Math.sin(t * 160) * 0.015;
  }

  ctx.save();
  // 밝은 경기장 하늘/배경 (어둡지 않게)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3684e8');
  bg.addColorStop(0.54, '#6ab6fa');
  bg.addColorStop(1, '#1c4791');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 카메라 적용
  ctx.translate(cx0 + camX, cy0 + camY);
  ctx.rotate(camRot);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-cx0, -cy0);

  // 경기장 바닥
  const horizonY = cy0 - 32 * u;
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h + 260 * u);
  floorGrad.addColorStop(0, '#274f94');
  floorGrad.addColorStop(1, '#18366e');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-w, horizonY, w * 3, h * 2);

  // 밝은 체육관 빛 기둥
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.beginPath();
  ctx.moveTo(cx0 - 340 * u, -h); ctx.lineTo(cx0 - 150 * u, -h);
  ctx.lineTo(cx0 - 240 * u, horizonY); ctx.lineTo(cx0 - 440 * u, horizonY);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx0 + 130 * u, -h); ctx.lineTo(cx0 + 320 * u, -h);
  ctx.lineTo(cx0 + 250 * u, horizonY); ctx.lineTo(cx0 + 60 * u, horizonY);
  ctx.fill();

  // 탁구대 (대각선 원근 구도)
  const tL1 = [cx0 - 330 * u, cy0 - 6 * u];
  const tR1 = [cx0 + 125 * u, cy0 - 34 * u];
  const tR2 = [cx0 + 305 * u, cy0 + 190 * u];
  const tL2 = [cx0 - 440 * u, cy0 + 228 * u];

  // 탁구대 아래 그림자
  ctx.fillStyle = 'rgba(10, 22, 50, 0.34)';
  ctx.beginPath();
  ctx.moveTo(tL1[0] - 10 * u, tL1[1] + 54 * u);
  ctx.lineTo(tR1[0] + 10 * u, tR1[1] + 54 * u);
  ctx.lineTo(tR2[0] + 16 * u, tR2[1] + 54 * u);
  ctx.lineTo(tL2[0] - 16 * u, tL2[1] + 54 * u);
  ctx.closePath();
  ctx.fill();

  // 탁구대 옆면 두께
  ctx.fillStyle = '#153775';
  ctx.beginPath();
  ctx.moveTo(tL2[0], tL2[1]);
  ctx.lineTo(tR2[0], tR2[1]);
  ctx.lineTo(tR2[0], tR2[1] + 18 * u);
  ctx.lineTo(tL2[0], tL2[1] + 18 * u);
  ctx.closePath();
  ctx.fill();

  // 탁구대 윗면
  const tblGrad = ctx.createLinearGradient(tL1[0], tL1[1], tR2[0], tR2[1]);
  tblGrad.addColorStop(0, '#2a62be');
  tblGrad.addColorStop(0.6, '#1f4e9c');
  tblGrad.addColorStop(1, '#1a4286');
  ctx.fillStyle = tblGrad;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4.5 * u;
  ctx.beginPath();
  ctx.moveTo(tL1[0], tL1[1]);
  ctx.lineTo(tR1[0], tR1[1]);
  ctx.lineTo(tR2[0], tR2[1]);
  ctx.lineTo(tL2[0], tL2[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 중앙선
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.8 * u;
  ctx.beginPath();
  ctx.moveTo((tL1[0] + tR1[0]) * 0.5, (tL1[1] + tR1[1]) * 0.5);
  ctx.lineTo((tL2[0] + tR2[0]) * 0.5, (tL2[1] + tR2[1]) * 0.5);
  ctx.stroke();

  // 네트
  const nL = [lerp(tL1[0], tL2[0], 0.44), lerp(tL1[1], tL2[1], 0.44)];
  const nR = [lerp(tR1[0], tR2[0], 0.44), lerp(tR1[1], tR2[1], 0.44)];
  const netH = 26 * u;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(nL[0], nL[1] - netH);
  ctx.lineTo(nR[0], nR[1] - netH);
  ctx.lineTo(nR[0], nR[1]);
  ctx.lineTo(nL[0], nL[1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(nL[0], nL[1] - netH);
  ctx.lineTo(nR[0], nR[1] - netH);
  ctx.stroke();

  // 공이 탁구대에 튕긴 자리 파문 (principles.md #3: 바닥에 비치는 빛!)
  const bounceX = cx0 - 74 * u;
  const bounceY = cy0 + 62 * u;
  if (t >= 0.40 && t < 1.35) {
    const bp = clamp((t - 0.40) / 0.55, 0, 1);
    ctx.save();
    ctx.translate(bounceX, bounceY);
    ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(255, 224, 150, ${(1 - bp) * 0.9})`;
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.arc(0, 0, lerp(10, 68, easeOut(bp)) * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 플레이어 캐릭터 (오른쪽 전경 — 우리 게임의 둥근 캐릭터 + 떠 있는 손 + 빨간 라켓)
  const px = cx0 + (portrait ? 94 : 152) * u;
  const py = cy0 + 36 * u;
  const windup = t < 0.85 ? lerp(0.15, 0.78, easeOut(pFly))
    : t < 1.78 ? lerp(0.78, 1.04, easeOut(pSlow))
      : isHitStop ? -0.05
        : lerp(-0.18, -0.62, easeOut(pWipe));

  // 캐릭터 바닥 그림자
  ctx.fillStyle = 'rgba(10, 22, 50, 0.32)';
  ctx.beginPath();
  ctx.ellipse(px, py + 76 * u, 42 * u, 14 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, py);
  // 치기 직전 몸 살짝 뒤로 젖혔다가 앞으로 쏠림
  const bodyLean = t < 1.78 ? lerp(0.02, 0.14, windup) : -0.16;
  ctx.rotate(bodyLean);

  // 몸통 (탁구 빨강 유니폼)
  const bodyGrad = ctx.createLinearGradient(-32 * u, -16 * u, 32 * u, 68 * u);
  bodyGrad.addColorStop(0, '#f0434a');
  bodyGrad.addColorStop(1, '#c81f27');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-34 * u, -14 * u, 68 * u, 82 * u, 30 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();

  // 유니폼 흰 포인트 줄
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.moveTo(-24 * u, 16 * u);
  ctx.lineTo(24 * u, 16 * u);
  ctx.stroke();

  // 왼손 (균형 잡는 떠 있는 둥근 손)
  ctx.fillStyle = '#ffe2c6';
  ctx.beginPath();
  ctx.arc(-44 * u, 10 * u + windup * 6 * u, 10.5 * u, 0, Math.PI * 2);
  ctx.fill();

  // 둥근 머리
  const headGrad = ctx.createRadialGradient(-8 * u, -58 * u, 4 * u, 0, -48 * u, 36 * u);
  headGrad.addColorStop(0, '#fff0de');
  headGrad.addColorStop(0.65, '#ffe0c0');
  headGrad.addColorStop(1, '#f0c49b');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -48 * u, 34 * u, 0, Math.PI * 2);
  ctx.fill();

  // 스포츠 머리띠
  ctx.strokeStyle = '#ff3b42';
  ctx.lineWidth = 8.5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -52 * u, 31 * u, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // 집중한 눈빛 (왼쪽 공 쪽을 노려봄)
  ctx.fillStyle = '#1b2234';
  ctx.beginPath();
  ctx.ellipse(-16 * u, -46 * u, 4.4 * u, 5.2 * u, 0, 0, Math.PI * 2);
  ctx.ellipse(-2 * u, -46 * u, 4.4 * u, 5.2 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // 눈 하이라이트
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-17.5 * u, -48 * u, 1.8 * u, 0, Math.PI * 2);
  ctx.arc(-3.5 * u, -48 * u, 1.8 * u, 0, Math.PI * 2);
  ctx.fill();
  // 결연한 눈썹
  ctx.strokeStyle = '#1b2234';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(-22 * u, -55 * u); ctx.lineTo(-11 * u, -52.5 * u);
  ctx.moveTo(-7 * u, -52.5 * u); ctx.lineTo(4 * u, -55 * u);
  ctx.stroke();

  // 오른손 + 탁구채 (크게 젖혔다가 스매시!)
  const armAng = lerp(-1.25, 0.98, windup);
  const handX = Math.cos(armAng) * 76 * u + 16 * u;
  const handY = Math.sin(armAng) * 48 * u - 10 * u;

  // 스매시 스윙 호(잔상)
  if (t >= 1.76) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 138, 31, 0.85)';
    ctx.lineWidth = 22 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(14 * u, -10 * u, 82 * u, -0.95, 0.88);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 7.5 * u;
    ctx.beginPath();
    ctx.arc(14 * u, -10 * u, 82 * u, -0.82, 0.72);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(armAng + 0.65);

  // 슬로우모션 중 라켓 기 모으는 은은한 붉은 오라
  if (t >= 0.85 && t < 1.78) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 59, 66, ${0.26 * easeOut(pSlow)})`;
    ctx.beginPath();
    ctx.ellipse(0, -10 * u, 31 * u, 34 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 손잡이
  ctx.fillStyle = '#e5b783';
  ctx.beginPath();
  ctx.roundRect(-5.5 * u, 14 * u, 11 * u, 25 * u, 5 * u);
  ctx.fill();
  // 라켓 면
  ctx.fillStyle = '#d7262e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.ellipse(0, -10 * u, 24 * u, 27 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 라켓 빛 반사
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-7 * u, -16 * u, 7 * u, 11 * u, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // 둥근 손
  ctx.fillStyle = '#ffe2c6';
  ctx.beginPath();
  ctx.arc(0, 19 * u, 10 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore(); // 플레이어 끝

  // 탁구공 위치 계산
  const hitX = px - 34 * u;
  const hitY = py - 34 * u;
  let bx, by, br;

  if (t < 0.85) {
    const k = pFly;
    const startX = cx0 - (portrait ? 185 : 315) * u;
    const startY = cy0 - 30 * u;
    if (k < 0.48) {
      const m = k / 0.48;
      bx = lerp(startX, bounceX, m);
      by = lerp(startY, bounceY, m) - Math.sin(m * Math.PI) * 62 * u;
      br = lerp(7.5, 13.5, m) * u;
    } else {
      const m = (k - 0.48) / 0.52;
      bx = lerp(bounceX, hitX - 78 * u, m);
      by = lerp(bounceY, hitY - 14 * u, m) - Math.sin(m * Math.PI * 0.78) * 52 * u;
      br = lerp(13.5, 19, m) * u;
    }
  } else if (t < 1.78) {
    // 슬로우모션! 공이 아주 느리게 타점으로 미끄러짐
    const k = easeOut(pSlow);
    bx = lerp(hitX - 78 * u, hitX, k);
    by = lerp(hitY - 14 * u, hitY, k);
    br = lerp(19, 23, k) * u;
  } else if (isHitStop) {
    bx = hitX;
    by = hitY;
    br = 26 * u;
  } else {
    // 스매시! 공이 카메라 렌즈로 폭발하듯 돌진
    const k = easeInOut(pWipe);
    bx = lerp(hitX, cx0 - 30 * u, k);
    by = lerp(hitY, cy0, k);
    br = lerp(26 * u, Math.max(w, h) * 0.75, Math.pow(k, 1.55));
  }

  // 탁구대 위 공의 주황빛 반사 (바닥에 빛이 비치게)
  if (t < 1.90) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 138, 31, 0.22)';
    ctx.beginPath();
    ctx.ellipse(bx, Math.max(bounceY + 18 * u, by + 94 * u), br * 1.4, br * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 공 궤적 꼬리
  if (t < 1.90) {
    ctx.save();
    const trailLen = (t < 0.85 ? 125 : 48) * u;
    const tg = ctx.createLinearGradient(bx - trailLen, by + 22 * u, bx, by);
    tg.addColorStop(0, 'rgba(255, 138, 31, 0)');
    tg.addColorStop(1, 'rgba(255, 174, 66, 0.86)');
    ctx.strokeStyle = tg;
    ctx.lineWidth = br * 1.18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - trailLen, by + (t < 0.85 ? 20 * u : 8 * u));
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.restore();
  }

  // 슬로우모션 타점 집중 링
  if (t >= 0.85 && t < 1.78) {
    ctx.save();
    const ringR = lerp(56, 29, pSlow) * u;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.78 * Math.sin(pSlow * Math.PI)})`;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(bx, by, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 주황 탁구공
  ctx.save();
  const ballGrad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
  ballGrad.addColorStop(0, '#ffe4b0');
  ballGrad.addColorStop(0.55, '#ff8a1f');
  ballGrad.addColorStop(1, '#d9531e');
  ctx.fillStyle = ballGrad;
  ctx.shadowColor = 'rgba(255, 138, 31, 0.8)';
  ctx.shadowBlur = 22 * u;
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 임팩트 히트스탑 스타버스트 + 파편
  if (isHitStop || (pWipe > 0 && pWipe < 0.35)) {
    const k = isHitStop ? (t - 1.78) / 0.12 : 1 + pWipe * 2;
    ctx.save();
    ctx.translate(hitX, hitY);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5 * u;
    ctx.beginPath();
    ctx.arc(0, 0, (36 + k * 28) * u, 0, Math.PI * 2);
    ctx.stroke();
    for (const sp of S.sparks) {
      const r0 = (20 + k * 14 * sp.speed) * u;
      const r1 = r0 + sp.len * u * (1.2 + k * 0.5);
      ctx.strokeStyle = sp.warm ? '#ffd166' : '#ffffff';
      ctx.lineWidth = (sp.warm ? 4 : 3) * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(sp.ang) * r0, Math.sin(sp.ang) * r0);
      ctx.lineTo(Math.cos(sp.ang) * r1, Math.sin(sp.ang) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore(); // 카메라 끝

  // 화면 공간 집중선 (슬로우모션 & 스매시 순간)
  if (t >= 0.85 && t < 1.96) {
    const sInt = t < 1.78 ? easeOut(pSlow) * 0.96 : 1.0;
    drawSpeedLines(ctx, w, h, w * (portrait ? 0.58 : 0.62), h * 0.48, sInt, t);
  }

  // 시네마틱 레터박스 (슬로우모션 때 조여들었다가 전환 때 열림)
  const maxBar = Math.min(48, h * 0.08);
  const barH = t < 0.85 ? lerp(0, maxBar * 0.45, pFly)
    : t < 1.78 ? lerp(maxBar * 0.45, maxBar, easeOut(pSlow))
      : lerp(maxBar, 0, pWipe);
  if (barH > 0.5) {
    ctx.fillStyle = '#0e1a3a';
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  // 임팩트 순간 밝은 플래시
  if (isHitStop) {
    const f = 1 - (t - 1.78) / 0.12;
    ctx.fillStyle = `rgba(255, 250, 235, ${0.46 * f})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 대각선 '슉!' 전환 와이프 (1.90 ~ 2.24)
  if (pWipe > 0) {
    const k = easeInOut(pWipe);
    const slant = h * 0.42;
    const diagX = lerp(-w * 0.35, w + slant + 80, k);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(diagX, 0);
    ctx.lineTo(diagX - slant, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.clip();
    drawTitleBg(ctx, w, h, t, 0.25);
    ctx.restore();

    // 와이프 경계 속도 띠 (흰빛 + 주황 + 빨강)
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(8, w * 0.012);
    ctx.beginPath();
    ctx.moveTo(diagX + 16, 0); ctx.lineTo(diagX - slant + 16, h);
    ctx.stroke();

    ctx.strokeStyle = '#ff8a1f';
    ctx.lineWidth = Math.max(12, w * 0.018);
    ctx.beginPath();
    ctx.moveTo(diagX + 4, 0); ctx.lineTo(diagX - slant + 4, h);
    ctx.stroke();

    ctx.strokeStyle = '#ff3b42';
    ctx.lineWidth = Math.max(6, w * 0.009);
    ctx.beginPath();
    ctx.moveTo(diagX - 8, 0); ctx.lineTo(diagX - slant - 8, h);
    ctx.stroke();
    ctx.restore();
  }
}

// ───────── 상태 전환 & 입장 처리 ─────────
function isBackendReady() {
  const maxWait = S.mode === 'short' ? SHORT_MAX_WAIT : FULL_MAX_WAIT;
  if (S.elapsed >= maxWait) return S.authDone; // 너무 느린 PC/네트워크에서도 로그인 응답만 오면 입장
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
  // 화면을 걷기 시작하면서 바로 로비(카메라 내려앉기) 또는 로그인 화면을 켠다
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
      // 캔버스 메모리 비우기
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
    if (S.mode === 'short') drawTitleBg(S.ctx, S.w, S.h, elapsed, 0);
    else drawCinematic(S.ctx, S.w, S.h, elapsed);
  }

  // UI 표시 & 진행률 갱신
  if (S.mode === 'short') {
    showTitleUI();
    const minP = clamp(elapsed / SHORT_MIN_DUR, 0, 1);
    const ready = isBackendReady();
    const pct = ready ? Math.round(easeOut(minP) * 100) : Math.min(92, Math.round(easeOut(minP) * 90));
    if (barFillEl()) barFillEl().style.width = `${pct}%`;
    if (statusEl()) statusEl().textContent = ready ? '준비 끝!' : '광장으로 돌아가는 중…';
    if (minP >= 1 && ready) {
      dismiss(false);
      return;
    }
  } else {
    if (elapsed >= 2.16) showTitleUI();
    if (S.titleShown && !S.canClick) {
      const minP = clamp((elapsed - 2.16) / (FULL_MIN_DUR - 2.16), 0, 1);
      const ready = isBackendReady();
      const pct = ready ? Math.round(easeOut(minP) * 100) : Math.min(92, Math.round(easeOut(minP) * 88));
      if (barFillEl()) barFillEl().style.width = `${pct}%`;
      if (statusEl()) {
        statusEl().textContent = pct >= 100 ? '준비 끝!' : pct >= 60 ? '탁구대 닦는 중…' : '광장 문을 여는 중…';
      }
      if (minP >= 1 && ready) {
        if (S.authResult === 'ok') {
          // 자동 로그인 완료(처음 접속): 클릭해서 입장 버튼 표시
          S.canClick = true;
          barWrapEl()?.classList.add('hidden');
          enterEl()?.classList.remove('hidden');
          el()?.classList.add('can-enter');
        } else {
          // 비로그인: 클릭 없이 짧은 호흡 후 자동 전환
          if (!S.autoAt) S.autoAt = elapsed;
          if (elapsed - S.autoAt >= LOGIN_HOLD) {
            dismiss(false);
            return;
          }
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
    if (S.ctx) drawTitleBg(S.ctx, S.w, S.h, 0, 0);
    root.addEventListener('click', handleEnterClick);
    window.addEventListener('keydown', handleEnterKey);
  },

  // 초기 3D 1프레임(광장 조립 + compileAsync 걸기)이 끝난 직후 시네마틱 시계 시작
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

  // 뒤 3D 그리기를 쉬어야 하는 순간인가?
  // - 풀 인트로 0~2.18초(시네마틱 스매시 중): 2D 60fps 보장을 위해 3D 쉬기
  // - 준비 4프레임이 이미 끝났고 아직 걷히기 전(클릭 대기 중 등): 불필요한 3D 그리기 쉬기
  pause3D() {
    if (!S.active || S.fading) return false;
    if (!S.started) return false; // 첫 1프레임은 반드시 돌려 buildPlaza + compileAsync 시작
    if (S.mode === 'full' && S.elapsed < FULL_WIPE_AT) return true;
    if (S.warmFrames >= WARM_FRAMES && S.authDone && S.plazaReady) return true;
    return false;
  },
};

export const entryDebug = {
  get state() { return { mode: S.mode, active: S.active, elapsed: +S.elapsed.toFixed(2), authDone: S.authDone, authResult: S.authResult, plazaReady: S.plazaReady, warmFrames: S.warmFrames, canClick: S.canClick }; },
  dismiss: () => dismiss(false),
};
