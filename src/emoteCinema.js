// 🎬 신작 전설(1컷 카메라) · 신화급(일본 애니 작화 하이브리드 풀 컷신) 공용 엔진 (docs/dev/emotes-new-spec.md)
// - smashCutBlackout.js / smashCutMeteor.js 퀄리티 기준:
//   1) AI 고해상도 배경(/emote-bg/*.webp) 자동 스왑 + 프로시저럴 텍스처 전용 무대 바닥
//   2) 먹물 베타플래시(48가닥 불규칙 쐐기) + 2프레임 흑백/컬러 임팩트 반전 + 흑섬식 번개 균열
//   3) 사선 삼중 테두리 애니 컷인(t1-shhh-cutin.webp / 실시간 흑백 아바타) + 4각 스파클·대각선 섬광 베기
//   4) 질감 있는 3D 소품(크레이터 행성·혜성 공·금화·새틴 깃발·챔피언 별)
//   5) 뷰 모드 분리: victory | victory2v2 | plaza_self | plaza_near(주변 15m: 카메라·2D 제외, 3D·BGM 공유) | gacha
import * as THREE from 'three';

export const MYTH_PLAZA_COOLDOWN = 120; // 광장 신화급 개인 쿨타임 (초)
export const MYTH_PLAZA_RADIUS = 15; // 광장 주변 3D 무대·조명·BGM 공유 반경 (m)

export const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeSmooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOutCubic = (x) => { x = clamp01(x); return 1 - (1 - x) ** 3; };
export const easeInCubic = (x) => { x = clamp01(x); return x * x * x; };
export const easeOutBack = (x) => { x = clamp01(x); const c = 1.65; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const easeSnap = (x) => { x = clamp01(x); return 1 - (1 - x) ** 5; };
export const seg = (a, t0, t1) => clamp01((a - t0) / Math.max(1e-4, t1 - t0));

const EASE_FN = { linear: clamp01, smooth: easeSmooth, out: easeOutCubic, in: easeInCubic, back: easeOutBack, snap: easeSnap };

// ── 고해상도 AI 배경 텍스처 캐시 & 화면비(cover) 맞춤
const bgTexCache = new Map();
export function loadBackdropTex(url) {
  if (!url || typeof Image === 'undefined') return null;
  if (bgTexCache.has(url)) return bgTexCache.get(url);
  const entry = { tex: null, ready: false };
  bgTexCache.set(url, entry);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    entry.tex = tex;
    entry.ready = true;
  };
  img.src = url;
  return entry;
}

export function fitBackdropCover(tex, aspect) {
  if (!tex?.image) return;
  const imgAsp = tex.image.width / Math.max(1, tex.image.height);
  if (aspect > imgAsp) {
    const r = imgAsp / aspect;
    tex.repeat.set(1, r);
    tex.offset.set(0, (1 - r) * 0.5);
  } else {
    const r = aspect / imgAsp;
    tex.repeat.set(r, 1);
    tex.offset.set((1 - r) * 0.5, 0);
  }
}

export function findRootScene(obj) {
  let p = obj;
  while (p?.parent) p = p.parent;
  return p?.isScene ? p : null;
}

// ── 다중 카메라 키프레임 보간 (캐릭터 로컬: 앞 = -z, 오른쪽 = +x, 위 = +y)
const _vPos = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vY = new THREE.Vector3(0, 1, 0);

export function applyCinemaCam(camera, char, cuts, a, baseFov = 50) {
  if (!camera || !cuts?.length) return false;
  let cut = cuts[0];
  for (const c of cuts) { if (a >= c.t0) cut = c; }
  const raw = seg(a, cut.t0, cut.t1);
  const k = EASE_FN[cut.ease || 'smooth'](raw);
  const fp = cut.fromPos || cut.pos, tp = cut.toPos || cut.pos;
  const fl = cut.fromLook || cut.look, tl = cut.toLook || cut.look;

  _vPos.set(lerp(fp[0], tp[0], k), lerp(fp[1], tp[1], k), lerp(fp[2], tp[2], k));
  _vLook.set(lerp(fl[0], tl[0], k), lerp(fl[1], tl[1], k), lerp(fl[2], tl[2], k));

  if (cut.orbit) {
    const ang = lerp(cut.orbit[0], cut.orbit[1], k);
    _vPos.applyAxisAngle(_vY, ang);
  }
  if (cut.shake) {
    const decay = (1 - raw) ** 1.6;
    const sk = cut.shake * decay;
    _vPos.x += Math.sin(a * 82) * sk;
    _vPos.y += Math.cos(a * 97) * sk * 0.72;
    _vLook.x += Math.sin(a * 71 + 1.3) * sk * 0.4;
  }

  const origin = char.group.position;
  const ry = char.group.rotation.y;
  _vPos.applyAxisAngle(_vY, ry).add(origin);
  _vLook.applyAxisAngle(_vY, ry).add(origin);

  camera.position.copy(_vPos);
  const fov = lerp(cut.fovFrom ?? baseFov, cut.fovTo ?? cut.fovFrom ?? baseFov, k);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.lookAt(_vLook);
  if (cut.roll) camera.rotation.z += lerp(cut.roll[0], cut.roll[1], k);
  return true;
}

// ── 실시간 내 아바타 흑백 만화 실루엣 캡처 (현재 씬 즉시 1회 렌더 → 고대비 잉크 톤)
export function captureAvatarCutin(renderer, camera, char, { accent = '#ffd23a', bg = '#08080c', scene = null } = {}) {
  const out = document.createElement('canvas');
  out.width = 480; out.height = 300;
  const g = out.getContext('2d');
  if (!renderer?.domElement || !camera || !char) return out;
  try {
    const rootScene = scene || findRootScene(char.group);
    if (rootScene) renderer.render(rootScene, camera);
    const src = renderer.domElement;
    const sw = src.width, sh = src.height;
    if (!sw || !sh) return out;
    const headPos = new THREE.Vector3();
    char.body.getWorldPosition(headPos);
    headPos.y += 0.92;
    headPos.project(camera);
    const sx = clamp01((headPos.x + 1) * 0.5) * sw;
    const sy = clamp01((1 - headPos.y) * 0.5) * sh;
    const cropH = Math.min(sh, Math.max(150, sh * 0.56));
    const cropW = Math.min(sw, cropH * 1.6);
    const x0 = Math.max(0, Math.min(sw - cropW, sx - cropW * 0.5));
    const y0 = Math.max(0, Math.min(sh - cropH, sy - cropH * 0.44));

    g.fillStyle = bg;
    g.fillRect(0, 0, out.width, out.height);
    g.save();
    g.filter = 'grayscale(1) contrast(2.35) brightness(1.04)';
    g.drawImage(src, x0, y0, cropW, cropH, 0, 0, out.width, out.height);
    g.restore();

    // 은은한 필름 라인 + 컬러 림 글로우
    g.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < out.height; y += 6) g.fillRect(0, y, out.width, 2);
    const gr = g.createLinearGradient(0, 0, out.width, out.height);
    gr.addColorStop(0, accent + '80');
    gr.addColorStop(0.5, 'rgba(0,0,0,0)');
    gr.addColorStop(1, accent + '55');
    g.globalCompositeOperation = 'screen';
    g.fillStyle = gr;
    g.fillRect(0, 0, out.width, out.height);
    g.globalCompositeOperation = 'source-over';
  } catch { /* ignore */ }
  return out;
}

// ── 만화 먹물 베타플래시(48가닥 불규칙 뾰족 쐐기) SVG — smashCutBlackout.js 방식
function buildBetaFlashSvg(color = '#000000') {
  const parts = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.019;
    const da = 0.018 + (i % 5) * 0.008;
    const r0 = 175 + (i % 4) * 36;
    const r1 = 660;
    const x0 = 500 + Math.cos(a) * r0, y0 = 281 + Math.sin(a) * r0;
    const x1 = 500 + Math.cos(a - da) * r1, y1 = 281 + Math.sin(a - da) * r1;
    const x2 = 500 + Math.cos(a + da) * r1, y2 = 281 + Math.sin(a + da) * r1;
    parts.push(`<polygon points="${x0.toFixed(1)},${y0.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="${color}"/>`);
  }
  return parts.join('');
}

// ── 2D 일본 애니 작화 오버레이 매니저
const STYLE_ID = 'emote-cinema-v2-css';
function ensureCinemaStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = `
#emote-cinema-ov { position: fixed; inset: 0; pointer-events: none; z-index: 66; overflow: hidden; font-family: "Black Han Sans", 'Pretendard', system-ui, sans-serif; }
#emote-cinema-ov .ec-grade { position: absolute; inset: 0; opacity: 0; }
#emote-cinema-ov .ec-vig { position: absolute; inset: 0; opacity: 0; background: radial-gradient(circle at 50% 48%, transparent 34%, rgba(0,0,0,0.88) 100%); }
#emote-cinema-ov .ec-beta { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
#emote-cinema-ov .ec-bar { position: absolute; left: 0; right: 0; height: 9.5vh; max-height: 84px; background: #000; transform: translateY(-104%); will-change: transform; z-index: 8; }
#emote-cinema-ov .ec-bar.bot { top: auto; bottom: 0; transform: translateY(104%); }

/* 사선 삼중 테두리 애니 컷인 (smashCutBlackout 스타일) */
#emote-cinema-ov .ec-cutwrap { position: absolute; inset: 0; opacity: 0; z-index: 5; will-change: transform, opacity; }
#emote-cinema-ov .ec-cutrim { position: absolute; inset: -4%; clip-path: polygon(0 22%, 100% 11%, 100% 78%, 0 89%); }
#emote-cinema-ov .ec-cutink { position: absolute; inset: -4%; background: #000; clip-path: polygon(0 23.6%, 100% 12.6%, 100% 76.4%, 0 87.4%); }
#emote-cinema-ov .ec-cutmask { position: absolute; inset: -4%; overflow: hidden; background: #07070b; clip-path: polygon(0 25%, 100% 14%, 100% 75%, 0 86%); display: flex; align-items: center; justify-content: center; }
#emote-cinema-ov .ec-cutmask img.art { width: 100%; height: 100%; object-fit: cover; object-position: 50% 38%; transform: scale(1.06); filter: contrast(1.14) saturate(1.12); }
#emote-cinema-ov .ec-cutmask .live-row { display: flex; align-items: center; justify-content: center; gap: 36px; width: 100%; height: 100%; padding: 0 8%; }
#emote-cinema-ov .ec-cutmask .live-row canvas { height: 96%; width: auto; border: 3px solid rgba(255,255,255,0.22); box-shadow: 0 0 36px rgba(0,0,0,0.9); }
#emote-cinema-ov .ec-cut-title { position: absolute; right: 7%; bottom: 25%; z-index: 6; text-align: right; font-style: italic; font-weight: 900; letter-spacing: 0.08em; line-height: 0.96; text-transform: uppercase; }
#emote-cinema-ov .ec-cut-title .m { font-size: clamp(44px, 7.6vw, 96px); color: #fff; }
#emote-cinema-ov .ec-cut-title .s { font-family: 'Pretendard', sans-serif; font-size: clamp(13px, 1.8vw, 22px); letter-spacing: 0.28em; margin-top: 8px; opacity: 0.9; }

/* 4각 섬광 스파클 + 대각선 칼날 빛 */
#emote-cinema-ov .ec-gstar { position: absolute; width: min(38vh, 42vw); height: min(38vh, 42vw); transform: translate(-50%, -50%) scale(0); opacity: 0; z-index: 7; }
#emote-cinema-ov .ec-gslash { position: absolute; left: -12%; right: -12%; height: 1vh; opacity: 0; z-index: 7; transform: rotate(-15deg) scaleX(0); }

/* 2프레임 흑백/컬러 임팩트 프레임 + 흑섬식 번개 균열 */
#emote-cinema-ov .ec-imp1, #emote-cinema-ov .ec-imp2 { position: absolute; inset: 0; opacity: 0; z-index: 9; }
#emote-cinema-ov .ec-bolt { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; z-index: 6; transform-origin: 50% 48%; }

/* 사선 필살기/대관식 띠 */
#emote-cinema-ov .ec-band { position: absolute; left: -10%; right: -10%; top: 20%; height: 15.5vh; min-height: 92px; max-height: 148px; transform: rotate(-3.2deg) scale(1.15); display: flex; align-items: center; justify-content: center; gap: 22px; opacity: 0; z-index: 10; will-change: transform, opacity; }
#emote-cinema-ov .ec-seal { width: 64px; height: 64px; display: flex; align-items: center; justify-content: center; font-size: 32px; font-weight: 900; transform: rotate(3.2deg); flex-shrink: 0; }
#emote-cinema-ov .ec-band-txt { display: flex; flex-direction: column; align-items: flex-start; }
#emote-cinema-ov .ec-band-txt .nm { font-size: clamp(36px, 6.4vw, 84px); line-height: 1; letter-spacing: 0.1em; color: #fff; white-space: nowrap; }
#emote-cinema-ov .ec-band-txt .sub { font-family: 'Pretendard', sans-serif; font-size: clamp(12px, 1.5vw, 19px); font-weight: 800; letter-spacing: 0.26em; margin-top: 6px; text-transform: uppercase; white-space: nowrap; }

/* 우승 별 6개 아치 */
#emote-cinema-ov .ec-stars { position: absolute; left: 50%; top: 11.5%; transform: translateX(-50%); display: flex; gap: 14px; opacity: 0; z-index: 11; }
#emote-cinema-ov .ec-stars svg { width: clamp(24px, 3.2vw, 40px); height: clamp(24px, 3.2vw, 40px); filter: drop-shadow(0 0 12px rgba(245,210,138,0.95)); }

#emote-cinema-ov .ec-flash { position: absolute; inset: 0; opacity: 0; z-index: 9; mix-blend-mode: screen; }
#emote-cinema-ov .ec-badge { position: absolute; top: 16px; left: 16px; padding: 6px 12px; border: 1px solid rgba(255,255,255,0.28); background: rgba(10,10,14,0.7); color: #f6f4ef; font-family: 'Pretendard', sans-serif; font-size: 12px; font-weight: 700; opacity: 0; z-index: 12; }
`;
  document.head.appendChild(st);
}

const STAR_SVG = `<svg viewBox="0 0 64 64"><defs><linearGradient id="ecSG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff9df"/><stop offset="55%" stop-color="#f5d28a"/><stop offset="100%" stop-color="#b87a1e"/></linearGradient></defs><path d="M32 3 L40.2 22.8 L61 24.2 L44.8 37.8 L50 58.2 L32 46.8 L14 58.2 L19.2 37.8 L3 24.2 L23.8 22.8 Z" fill="url(#ecSG)" stroke="#fff7dc" stroke-width="2.5"/></svg>`;

export function createCinemaOverlay() {
  ensureCinemaStyles();
  const prev = document.getElementById('emote-cinema-ov');
  if (prev) prev.remove();
  const root = document.createElement('div');
  root.id = 'emote-cinema-ov';

  const betaDark = buildBetaFlashSvg('#000000');
  const betaWhite = buildBetaFlashSvg('#ffffff');

  root.innerHTML = `
    <div class="ec-grade"></div>
    <svg class="ec-beta" viewBox="0 0 1000 562" preserveAspectRatio="none">${betaWhite}</svg>
    <div class="ec-vig"></div>

    <!-- 사선 삼중 테두리 컷인 -->
    <div class="ec-cutwrap">
      <div class="ec-cutrim"></div>
      <div class="ec-cutink"></div>
      <div class="ec-cutmask"></div>
      <div class="ec-cut-title"><div class="m"></div><div class="s"></div></div>
    </div>

    <!-- 4각 스파클 + 대각선 섬광 베기 -->
    <svg class="ec-gstar" viewBox="0 0 200 200">
      <path d="M100 0 L108 88 L200 100 L108 112 L100 200 L92 112 L0 100 L92 88 Z" fill="#ffffff"/>
      <path class="inner" d="M100 30 L106 92 L170 100 L106 108 L100 170 L94 108 L30 100 L94 92 Z" fill="#e2012d" opacity="0.6"/>
      <circle cx="100" cy="100" r="10" fill="#ffffff"/>
    </svg>
    <div class="ec-gslash"></div>

    <!-- 흑섬식 3중 번개 균열 (외곽 컬러 + 칠흑 먹물 코어 + 순백 스파크) -->
    <svg class="ec-bolt" viewBox="0 0 1000 562" preserveAspectRatio="none">
      <g class="b-outer" fill="none" stroke="#e2012d" stroke-linejoin="miter">
        <polyline points="-20,318 140,272 240,304 370,244 454,284 500,236 566,290 678,242 790,298 906,252 1020,270" stroke-width="32"/>
        <polyline points="500,274 422,180 468,136 382,42" stroke-width="22"/>
        <polyline points="500,274 584,168 544,122 642,30" stroke-width="22"/>
        <polyline points="500,274 412,374 454,414 360,524" stroke-width="20"/>
        <polyline points="500,274 596,386 552,426 664,530" stroke-width="20"/>
      </g>
      <g fill="none" stroke="#000000" stroke-linejoin="miter">
        <polyline points="-20,318 140,272 240,304 370,244 454,284 500,236 566,290 678,242 790,298 906,252 1020,270" stroke-width="15"/>
        <polyline points="500,274 422,180 468,136 382,42" stroke-width="10"/>
        <polyline points="500,274 584,168 544,122 642,30" stroke-width="10"/>
        <polyline points="500,274 412,374 454,414 360,524" stroke-width="9"/>
        <polyline points="500,274 596,386 552,426 664,530" stroke-width="9"/>
      </g>
      <g fill="none" stroke="#ffffff" stroke-width="3.8" stroke-linejoin="miter">
        <polyline points="-10,312 144,266 242,298 372,238 456,278 500,230 568,284 680,236 792,292 910,246 1015,264"/>
        <polyline points="500,274 426,176 470,132 386,38"/>
        <polyline points="500,274 588,164 548,118 646,26"/>
      </g>
    </svg>

    <!-- 2프레임 일본 애니 흑백 먹물 임팩트 프레임 -->
    <div class="ec-imp1" style="background:#ffffff">
      <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="width:100%;height:100%">
        ${betaDark}
        <polygon points="0,285 280,248 470,192 500,82 535,192 725,244 1000,275 730,324 530,378 500,480 465,378 270,324" fill="#000000"/>
        <polygon points="0,281 440,264 500,218 560,264 1000,281 560,298 500,344 440,298" fill="#ffffff"/>
      </svg>
    </div>
    <div class="ec-imp2" style="background:#000000">
      <svg viewBox="0 0 1000 562" preserveAspectRatio="none" style="width:100%;height:100%">
        ${betaWhite}
        <polygon class="imp2-poly" points="0,281 315,254 500,134 685,254 1000,281 685,310 500,428 315,310" fill="#e2012d"/>
        <polygon points="0,281 420,272 500,234 580,272 1000,281 580,290 500,328 420,290" fill="#ffffff"/>
      </svg>
    </div>

    <div class="ec-bar top"></div>
    <div class="ec-bar bot"></div>
    <div class="ec-stars">${STAR_SVG.repeat(6)}</div>
    <div class="ec-band">
      <div class="ec-seal"></div>
      <div class="ec-band-txt"><div class="nm"></div><div class="sub"></div></div>
    </div>
    <div class="ec-flash"></div>
    <div class="ec-badge"></div>
  `;
  document.body.appendChild(root);

  const q = (s) => root.querySelector(s);
  const gradeEl = q('.ec-grade');
  const betaEl = q('.ec-beta');
  const vigEl = q('.ec-vig');
  const barTop = q('.ec-bar.top'), barBot = q('.ec-bar.bot');
  const cutWrap = q('.ec-cutwrap'), cutRim = q('.ec-cutrim'), cutMask = q('.ec-cutmask');
  const cutTitleM = q('.ec-cut-title .m'), cutTitleS = q('.ec-cut-title .s');
  const gstar = q('.ec-gstar'), gstarIn = q('.ec-gstar .inner'), gslash = q('.ec-gslash');
  const boltEl = q('.ec-bolt'), boltOuter = q('.ec-bolt .b-outer');
  const imp1 = q('.ec-imp1'), imp2 = q('.ec-imp2'), imp2Poly = q('.imp2-poly');
  const starsEl = q('.ec-stars'), starItems = [...starsEl.querySelectorAll('svg')];
  const bandEl = q('.ec-band'), sealEl = q('.ec-seal'), bandNm = q('.ec-band-txt .nm'), bandSub = q('.ec-band-txt .sub');
  const flashEl = q('.ec-flash'), badgeEl = q('.ec-badge');

  let cutinKey = '';

  return {
    root,
    setLetterbox(k) {
      const p = clamp01(k);
      barTop.style.transform = `translateY(${lerp(-104, 0, p)}%)`;
      barBot.style.transform = `translateY(${lerp(104, 0, p)}%)`;
    },
    setVignette(o) { vigEl.style.opacity = String(clamp01(o)); },
    setGrade({ gray = 0, contrast = 1, tint = '', opacity = 0 } = {}) {
      gradeEl.style.opacity = String(clamp01(opacity));
      gradeEl.style.backdropFilter = (gray > 0.01 || Math.abs(contrast - 1) > 0.01)
        ? `grayscale(${clamp01(gray).toFixed(2)}) contrast(${contrast.toFixed(2)})`
        : 'none';
      gradeEl.style.background = tint || 'transparent';
    },
    setBeta(o, glowColor = '#ffffff') {
      betaEl.style.opacity = String(clamp01(o));
      if (o > 0.01) betaEl.style.filter = `drop-shadow(0 0 8px ${glowColor})`;
    },
    setImpactFrame(mode, accent = '#e2012d') {
      imp1.style.opacity = mode === 1 ? '1' : '0';
      imp2.style.opacity = mode === 2 ? '1' : '0';
      if (mode === 2) imp2Poly.setAttribute('fill', accent);
    },
    setBolt(o, color = '#e2012d', scale = 1, jitter = 0) {
      boltEl.style.opacity = String(clamp01(o));
      if (o > 0.01) {
        boltOuter.setAttribute('stroke', color);
        boltOuter.style.filter = `drop-shadow(0 0 14px ${color})`;
        boltEl.style.transform = `scale(${scale.toFixed(3)}) translate(${jitter}px, ${-jitter * 0.6}px)`;
      }
    },
    setGlint(k, { x = 42, y = 36, color = '#e2012d' } = {}) {
      if (k <= 0.01) { gstar.style.opacity = '0'; gslash.style.opacity = '0'; return; }
      const s = Math.sin(k * Math.PI);
      gstar.style.left = `${x}%`; gstar.style.top = `${y}%`;
      gstar.style.opacity = String(clamp01(s * 1.25));
      gstar.style.transform = `translate(-50%, -50%) scale(${(0.25 + s * 1.1).toFixed(3)}) rotate(${(k * 28).toFixed(1)}deg)`;
      gstar.style.filter = `drop-shadow(0 0 14px ${color})`;
      gstarIn.setAttribute('fill', color);

      gslash.style.top = `${y}%`;
      gslash.style.opacity = String(clamp01(s * 1.1));
      gslash.style.background = `linear-gradient(90deg, transparent 6%, ${color} 28%, #ffffff 50%, ${color} 72%, transparent 94%)`;
      gslash.style.boxShadow = `0 0 18px #ffffff, 0 0 38px ${color}`;
      gslash.style.transform = `rotate(-14deg) scaleX(${(0.15 + s * 1.15).toFixed(3)})`;
    },
    // 사선 삼중 테두리 애니 컷인 (artUrl 우선, 없으면 liveCanvas)
    setCutin(key, { show = 0, slide = 1, rim = '#e2012d', artUrl = null, liveCanvas = null, title = '', sub = '', titleColor = '#ffffff', shadowColor = '#e2012d', punchX = 0, punchY = 0 } = {}) {
      if (show <= 0.01) { cutWrap.style.opacity = '0'; return; }
      if (cutinKey !== key) {
        cutinKey = key;
        cutMask.innerHTML = '';
        if (artUrl) {
          const img = document.createElement('img');
          img.className = 'art';
          img.src = artUrl;
          cutMask.appendChild(img);
        } else if (liveCanvas) {
          const row = document.createElement('div');
          row.className = 'live-row';
          row.style.background = `linear-gradient(105deg, #07070c 0%, ${rim}38 48%, #07070c 100%)`;
          row.appendChild(liveCanvas);
          cutMask.appendChild(row);
        }
      }
      cutRim.style.background = rim;
      cutWrap.style.opacity = String(clamp01(show));
      cutWrap.style.transform = `translate(${lerp(-95, 0, slide) + punchX}%, ${punchY}px)`;
      cutTitleM.textContent = title;
      cutTitleM.style.color = titleColor;
      cutTitleM.style.textShadow = `4px 4px 0 ${shadowColor}, -2px -2px 0 #000, 0 0 26px ${shadowColor}`;
      cutTitleS.textContent = sub;
      cutTitleS.style.color = titleColor;
    },
    // 사선 필살기/대관식 띠 (smashCutBlackout band 스타일)
    setBand({ show = 0, scale = 1, y = 20, rotate = -2.8, seal = '', sealBg = '#b80022', sealBorder = '#e2012d', title = '', sub = '', accent = '#e2012d', accent2 = '#f5d28a', titleColor = '#ffffff' } = {}) {
      bandEl.style.opacity = String(clamp01(show));
      if (show <= 0.01) return;
      bandEl.style.top = `${y}%`;
      bandEl.style.transform = `rotate(${rotate}deg) scale(${scale.toFixed(3)})`;
      bandEl.style.background = `linear-gradient(90deg, transparent 4%, #050508 15%, #12060a 50%, #050508 85%, transparent 96%)`;
      bandEl.style.borderTop = `4px solid ${accent}`;
      bandEl.style.borderBottom = `2.5px solid ${accent2}`;
      bandEl.style.boxShadow = `0 12px 44px rgba(0,0,0,0.92), 0 0 28px ${accent}55`;
      sealEl.style.display = seal ? 'flex' : 'none';
      if (seal) {
        sealEl.textContent = seal;
        sealEl.style.background = sealBg;
        sealEl.style.border = `3px solid ${sealBorder}`;
        sealEl.style.color = '#fff';
        sealEl.style.boxShadow = `0 0 0 3px #000, 0 0 20px ${accent}`;
      }
      bandNm.textContent = title;
      bandNm.style.color = titleColor;
      bandNm.style.textShadow = `4px 4px 0 ${accent}, -2px -2px 0 #000, 0 0 24px ${accent}`;
      bandSub.textContent = sub;
      bandSub.style.color = accent2;
    },
    setStars(k) {
      starsEl.style.opacity = String(k > 0.01 ? 1 : 0);
      starItems.forEach((s, i) => {
        const sk = easeOutBack(clamp01(k * 1.45 - i * 0.1));
        s.style.opacity = String(clamp01(sk));
        s.style.transform = `scale(${lerp(0.15, 1, sk)}) rotate(${lerp(-25, 0, sk)}deg)`;
      });
    },
    setFlash(o, color = '#ffffff') {
      flashEl.style.opacity = String(clamp01(o));
      flashEl.style.background = color;
    },
    setBadge(text) {
      badgeEl.textContent = text || '';
      badgeEl.style.opacity = text ? '1' : '0';
    },
    clear() { root.remove(); },
  };
}

// ── 공용 Web Audio 신시사이저 (하드 컷 무음·속삭임·심장박동·베이스 드롭·칩튠·함성)
export function createCinemaAudio() {
  let ctx = null, master = null, noiseBuf = null, alive = true, lastT = -1;
  const activeNodes = new Set();

  const ensure = () => {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.65;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  };

  const track = (node) => { activeNodes.add(node); node.onended = () => activeNodes.delete(node); return node; };
  const stopAll = () => {
    for (const n of activeNodes) { try { n.stop?.(); n.disconnect?.(); } catch { /* ignore */ } }
    activeNodes.clear();
  };

  const tone = (f, dur, { type = 'triangle', amp = 0.14, f2 = null, lp = 4000, delay = 0, attack = 0.01 } = {}) => {
    if (!alive || !ensure()) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2 != null) o.frequency.exponentialRampToValueAtTime(Math.max(18, f2), t + dur);
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(lp, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, dur));
    o.connect(fl).connect(g).connect(master);
    track(o); o.start(t); o.stop(t + dur + 0.03);
  };

  const noise = (dur, { type = 'bandpass', f = 1400, f2 = null, q = 1.2, amp = 0.2, delay = 0, attack = 0.01 } = {}) => {
    if (!alive || !ensure() || !noiseBuf) return;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (f2 != null) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, dur));
    s.connect(fl).connect(g).connect(master);
    track(s); s.start(t); s.stop(t + dur + 0.03);
  };

  const playPreset = (kind) => {
    if (!ensure()) return;
    if (kind === 'windup') { noise(0.55, { f: 450, f2: 1400, amp: 0.12, attack: 0.35 }); tone(160, 0.45, { f2: 280, amp: 0.07 }); }
    else if (kind === 'crack') {
      tone(190, 0.28, { type: 'sawtooth', f2: 52, amp: 0.35, lp: 1200, attack: 0.002 });
      noise(0.18, { type: 'highpass', f: 1600, amp: 0.38, attack: 0.002 });
      tone(780, 0.22, { type: 'triangle', f2: 240, amp: 0.16, attack: 0.002 });
    } else if (kind === 'whoosh') { noise(0.7, { f: 1200, f2: 320, q: 1.5, amp: 0.16, attack: 0.05 }); }
    else if (kind === 'ding') { [1047, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.42, { amp: 0.07, delay: i * 0.05 })); }
    else if (kind === 'jump8') { tone(392, 0.12, { type: 'square', f2: 784, amp: 0.09, lp: 2800 }); }
    else if (kind === 'coin8') { tone(988, 0.08, { type: 'square', amp: 0.06, lp: 3500 }); tone(1319, 0.14, { type: 'square', amp: 0.07, delay: 0.05, lp: 3500 }); }
    else if (kind === 'clear8') {
      [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32], [784, 0.46], [1047, 0.56]].forEach(([f, d]) => tone(f, d === 0.56 ? 0.65 : 0.14, { type: 'square', amp: 0.08, delay: d, lp: 3000 }));
      [[262, 0.32], [330, 0.56], [392, 0.56]].forEach(([f, d]) => tone(f, 0.6, { type: 'triangle', amp: 0.1, delay: d }));
    } else if (kind === 'roar') {
      noise(2.4, { type: 'bandpass', f: 680, f2: 920, q: 0.7, amp: 0.24, attack: 0.25 });
      noise(2.1, { type: 'bandpass', f: 1450, f2: 1100, q: 0.9, amp: 0.14, attack: 0.35 });
    } else if (kind === 'fanfare') {
      [[392, 0], [392, 0.12], [523, 0.26], [659, 0.46], [784, 0.66]].forEach(([f, d]) => {
        tone(f, d === 0.66 ? 1.1 : 0.16, { type: 'sawtooth', amp: 0.07, delay: d, lp: 2400 });
        tone(f / 2, d === 0.66 ? 1.1 : 0.16, { type: 'triangle', amp: 0.08, delay: d });
      });
    } else if (kind === 'drumroll') {
      for (let i = 0; i < 10; i++) tone(92 + i * 2, 0.11, { type: 'triangle', f2: 52, amp: 0.12 + i * 0.014, delay: i * 0.1 });
      noise(1.0, { type: 'highpass', f: 1800, f2: 4200, amp: 0.08, attack: 0.85 });
    } else if (kind === 'charge') {
      tone(68, 1.15, { type: 'sawtooth', f2: 260, amp: 0.16, lp: 2200, attack: 0.65 });
      noise(1.15, { type: 'bandpass', f: 700, f2: 5200, q: 2.0, amp: 0.1, attack: 0.8 });
    } else if (kind === 'shing') {
      tone(2400, 0.5, { type: 'sine', f2: 3600, amp: 0.09, attack: 0.01 });
      noise(0.32, { type: 'highpass', f: 4200, amp: 0.18, attack: 0.01 });
    } else if (kind === 'smashBoom') {
      tone(140, 0.85, { type: 'sawtooth', f2: 34, amp: 0.44, lp: 900, attack: 0.002 });
      noise(0.75, { type: 'lowpass', f: 2200, f2: 260, amp: 0.36, attack: 0.002 });
      tone(440, 0.9, { type: 'triangle', f2: 220, amp: 0.11, delay: 0.04 });
      playPreset('roar');
    } else if (kind === 'warp') {
      tone(220, 1.25, { type: 'sawtooth', f2: 64, amp: 0.18, lp: 1100, attack: 0.12 });
      noise(1.2, { type: 'bandpass', f: 320, f2: 2200, q: 1.8, amp: 0.13, attack: 0.45 });
    } else if (kind === 'cosmicBuild') {
      [220, 277, 330, 440, 554, 659, 880].forEach((f, i) => tone(f, 0.65, { type: 'triangle', amp: 0.065, delay: i * 0.16 }));
      tone(55, 1.6, { type: 'sawtooth', f2: 110, amp: 0.11, lp: 650, attack: 0.5 });
    } else if (kind === 'suction') {
      noise(0.9, { type: 'bandpass', f: 3600, f2: 180, q: 2.2, amp: 0.22, attack: 0.65 });
      tone(580, 0.85, { type: 'sine', f2: 48, amp: 0.16, attack: 0.35 });
    } else if (kind === 'supernova') {
      tone(120, 1.35, { type: 'sawtooth', f2: 28, amp: 0.42, lp: 700, attack: 0.003 });
      noise(1.2, { type: 'lowpass', f: 3800, f2: 320, amp: 0.34, attack: 0.005 });
      [523, 659, 784, 1047, 1568].forEach((f, i) => tone(f, 1.6, { type: 'sine', amp: 0.06, delay: 0.08 + i * 0.06 }));
    } else if (kind === 't1Intro') {
      [110, 165, 220].forEach((f) => tone(f, 1.85, { type: 'sawtooth', amp: 0.075, lp: 1500, attack: 0.12 }));
      [220, 261.6, 329.6, 440].forEach((f, i) => tone(f, 0.48, { type: 'sawtooth', amp: 0.065, delay: i * 0.38, lp: 2200 }));
      noise(1.9, { type: 'bandpass', f: 780, f2: 1120, q: 0.7, amp: 0.24, attack: 0.25 });
      noise(0.8, { type: 'highpass', f: 1600, f2: 5200, amp: 0.12, delay: 1.65, attack: 0.7 });
    } else if (kind === 'hardCut') {
      stopAll();
    } else if (kind === 'whisperShh') {
      noise(1.05, { type: 'bandpass', f: 3800, f2: 2900, q: 2.2, amp: 0.22, attack: 0.12 });
      noise(0.95, { type: 'highpass', f: 6200, amp: 0.09, attack: 0.14 });
    } else if (kind === 'heartbeat') {
      tone(64, 0.26, { type: 'sine', f2: 38, amp: 0.44, attack: 0.01 });
      tone(54, 0.22, { type: 'sine', f2: 34, amp: 0.26, delay: 0.22, attack: 0.01 });
    } else if (kind === 't1Drop') {
      tone(110, 1.4, { type: 'sawtooth', f2: 34, amp: 0.45, lp: 850, attack: 0.002 });
      [146.8, 220, 293.6, 369.9, 440].forEach((f) => tone(f, 2.2, { type: 'sawtooth', amp: 0.055, delay: 0.05, lp: 2100 }));
      [880, 1174.6, 1760].forEach((f, i) => tone(f, 1.4, { type: 'sine', amp: 0.06, delay: 0.12 + i * 0.09 }));
      noise(2.6, { type: 'bandpass', f: 720, f2: 960, q: 0.65, amp: 0.3, attack: 0.08 });
      noise(0.45, { type: 'lowpass', f: 2400, f2: 400, amp: 0.28, attack: 0.002 });
    } else if (kind === 'firework') {
      noise(0.35, { type: 'bandpass', f: 1800, f2: 600, amp: 0.2, attack: 0.005 });
      tone(520, 0.18, { f2: 180, amp: 0.08, attack: 0.002 });
    }
  };

  return {
    unlock: ensure,
    reset() { lastT = -1; stopAll(); },
    play: playPreset,
    tickCues(cues, a, enabled = true) {
      if (!enabled) return;
      if (a < lastT - 0.05) { lastT = -1; stopAll(); }
      if (!cues) return;
      for (const [s, kind] of cues) { if (s > lastT && s <= a) playPreset(kind); }
      lastT = a;
    },
    dispose() { alive = false; stopAll(); if (ctx) { ctx.close().catch(() => {}); ctx = null; } },
  };
}

// ── 고밀도 프로시저럴 텍스처 & 3D 소품 (장난감 느낌 완전 탈피!)
const makeCanvasTex = (w, h, fn) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  fn(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// 1) 스타디움 균열 바닥 (Last Smash)
export function makeStadiumFloorTex() {
  return makeCanvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 10, m, m, m);
    gr.addColorStop(0, 'rgba(72,42,16,0.96)');
    gr.addColorStop(0.55, 'rgba(34,20,12,0.92)');
    gr.addColorStop(0.88, 'rgba(14,10,12,0.55)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 마루 결선
    g.strokeStyle = 'rgba(255,196,110,0.08)'; g.lineWidth = 2;
    for (let y = 24; y < w; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // 중앙 방사형 용암/황금 균열
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.1;
      let x = m + Math.cos(ang) * 16, y = m + Math.sin(ang) * 16;
      g.strokeStyle = 'rgba(255,140,26,0.75)'; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += Math.cos(ang + (k % 2 ? 0.25 : -0.25)) * 34;
        y += Math.sin(ang + (k % 2 ? 0.25 : -0.25)) * 34;
        g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = 'rgba(255,244,195,0.9)'; g.lineWidth = 1.6; g.stroke();
    }
  });
}

// 2) 코스믹 흑요석 바닥 + 성운 균열 (Cosmic Overlord)
export function makeCosmicFloorTex() {
  return makeCanvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 8, m, m, m);
    gr.addColorStop(0, 'rgba(36,24,78,0.96)');
    gr.addColorStop(0.55, 'rgba(14,12,38,0.92)');
    gr.addColorStop(0.86, 'rgba(8,10,28,0.5)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 이중 룬 링
    g.strokeStyle = 'rgba(255,217,120,0.88)'; g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, 212, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(184,236,255,0.75)'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(m, m, 186, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(m, m, 112, 0, Math.PI * 2); g.stroke();
    // 8각 성좌 기하학
    for (const off of [0, Math.PI / 4]) {
      g.strokeStyle = 'rgba(255,217,120,0.75)'; g.lineWidth = 2.5;
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = off + (i / 4) * Math.PI * 2;
        g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * 184, m + Math.sin(a) * 184);
      }
      g.stroke();
    }
  });
}

// 3) T1 흑요석 & 샴페인 골드 아레나 바닥 (T1 Silence)
export function makeT1FloorTex() {
  return makeCanvasTex(512, 512, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 10, m, m, m);
    gr.addColorStop(0, 'rgba(32,14,18,0.98)');
    gr.addColorStop(0.58, 'rgba(14,12,16,0.95)');
    gr.addColorStop(0.88, 'rgba(8,8,12,0.6)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 팔각 샴페인 골드 트림 + 진홍 이너 링
    g.strokeStyle = '#f5d28a'; g.lineWidth = 5;
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * 204, m + Math.sin(a) * 204);
    }
    g.stroke();
    g.strokeStyle = 'rgba(226,1,45,0.85)'; g.lineWidth = 3;
    g.beginPath(); g.arc(m, m, 152, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(245,210,138,0.45)'; g.lineWidth = 2;
    g.beginPath(); g.arc(m, m, 138, 0, Math.PI * 2); g.stroke();
  });
}

// 4) 크레이터·균열·용암 코어·강착 원반이 있는 고밀도 행성 (smashCutMeteor 방식!)
export function makeCosmicPlanet() {
  const grp = new THREE.Group();
  const rockTex = makeCanvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#2d1c4a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const x = ((i * 73) % w), y = ((i * 41) % h), r = 18 + (i % 5) * 11;
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      gr.addColorStop(0, i % 2 ? 'rgba(118,74,175,0.48)' : 'rgba(14,8,30,0.62)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 16; i++) {
      const x = 24 + ((i * 97) % (w - 48)), y = 24 + ((i * 53) % (h - 48)), r = 10 + (i % 4) * 7;
      g.fillStyle = 'rgba(14,8,28,0.65)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(184,236,255,0.45)'; g.lineWidth = 2;
      g.beginPath(); g.arc(x - 1, y - 1, r, -2.5, 0.7); g.stroke();
    }
  });
  const crackTex = makeCanvasTex(512, 256, (g, w, h) => {
    for (let i = 0; i < 14; i++) {
      let x = (i * 83) % w, y = (i * 47) % h;
      g.strokeStyle = i % 2 ? 'rgba(255,217,120,0.85)' : 'rgba(184,236,255,0.85)';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (k % 2 ? 28 : -22); y += (i % 2 ? 18 : -16); g.lineTo(x, y); }
      g.stroke();
    }
  });
  const geo = new THREE.IcosahedronGeometry(1.55, 2);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 3.2 + v.y * 2.7) * Math.cos(v.z * 3.0));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const crust = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: rockTex, color: '#8f72c2', emissive: '#28124a', emissiveIntensity: 0.45, roughness: 0.62, metalness: 0.25, flatShading: true }));
  crust.userData.ownTex = rockTex;
  grp.add(crust);

  const crack = new THREE.Mesh(new THREE.SphereGeometry(1.66, 24, 18), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  crack.userData.ownTex = crackTex;
  grp.add(crack);

  // 텍스처 강착 원반(Accretion Ring)
  const ringTex = makeCanvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 64, m, m, 126);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.18, 'rgba(255,217,120,0.92)');
    gr.addColorStop(0.42, 'rgba(184,236,255,0.68)');
    gr.addColorStop(0.68, 'rgba(138,76,220,0.48)');
    gr.addColorStop(0.92, 'rgba(255,217,120,0.3)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.set(1.22, 0.28, 0);
  ring.userData.ownTex = ringTex;
  grp.add(ring);

  return { group: grp, crust, crack, ring };
}

// 5) 혜성 에너지 공 + 원뿔 꼬리 + 다각 소닉붐 링 (smashCutBlackout 방식!)
export function makeCometBall(coreColor = '#ffffff', glowColor = '#ff7b1a', streakC1 = '#ffd23a', streakC2 = '#ff4a00') {
  const grp = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), new THREE.MeshBasicMaterial({ color: coreColor }));
  grp.add(core);
  const streakGeo = new THREE.ConeGeometry(0.28, 2.8, 14, 1, true);
  streakGeo.rotateX(-Math.PI / 2);
  streakGeo.translate(0, 0, 1.4);
  const streakTex = makeCanvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.25, streakC1);
    gr.addColorStop(0.68, streakC2);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const streak = new THREE.Mesh(streakGeo, new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  streak.userData.ownTex = streakTex;
  grp.add(streak);
  const sonic = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 16), new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  grp.add(sonic);
  return { group: grp, core, streak, sonic };
}

export function makeRingMesh(inner, outer, color = '#ffd23a', segs = 32) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, segs),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03;
  return m;
}

export function makeBanner({ w = 2.0, h = 1.05, poleH = 2.9, poleColor = '#282a34', knobColor = '#ffd34d', draw }) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, poleH, 10), new THREE.MeshStandardMaterial({ color: poleColor, metalness: 0.7, roughness: 0.3 }));
  pole.position.y = poleH * 0.5; g.add(pole);
  const knob = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 1), new THREE.MeshStandardMaterial({ color: knobColor, emissive: knobColor, emissiveIntensity: 0.4, metalness: 0.85, roughness: 0.2 }));
  knob.position.y = poleH + 0.04; g.add(knob);

  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { draw(cv.getContext('2d'), cv.width, cv.height); tex.needsUpdate = true; };
  redraw();

  const geo = new THREE.PlaneGeometry(w, h, 24, 8);
  geo.rotateY(Math.PI);
  geo.translate(-w * 0.5, poleH - 0.08 - h * 0.5, 0);
  const base = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.15 }));
  g.add(cloth);
  g.userData.ownTex = tex;

  return {
    group: g, redraw,
    tick(t, amp = 1) {
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const u = -base[i] / w;
        p[i + 2] = Math.sin(u * 6.5 - t * 7.5) * 0.08 * u * amp + Math.sin(u * 3.1 - t * 4.6) * 0.035 * u * amp;
        p[i + 1] = base[i + 1] - u * u * 0.045 * amp;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

export function makeStar3D(rOuter = 0.2, rInner = 0.085, color = '#f5d28a') {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 ? rInner : rOuter;
    s[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, -Math.sin(a) * r);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.016, bevelSegments: 2 });
  geo.center();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.65, metalness: 0.82, roughness: 0.18 }));
}

export function makeFloatingPaddle(faceColor = '#e2012d', rimColor = '#ffd23a') {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.022, 24), new THREE.MeshStandardMaterial({ color: faceColor, emissive: faceColor, emissiveIntensity: 0.32, metalness: 0.25, roughness: 0.3 }));
  blade.rotation.x = Math.PI / 2; blade.scale.set(0.92, 1, 1.05); blade.position.y = 0.13; g.add(blade);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.011, 8, 28), new THREE.MeshStandardMaterial({ color: rimColor, emissive: rimColor, emissiveIntensity: 0.5, metalness: 0.8, roughness: 0.2 }));
  rim.scale.set(0.92, 1.05, 1); rim.position.y = 0.13; g.add(rim);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.125, 10), new THREE.MeshStandardMaterial({ color: '#b57b46', roughness: 0.5 }));
  handle.position.y = -0.02; g.add(handle);
  return g;
}

export function makeEmbossedCoinMat() {
  const tex = makeCanvasTex(128, 128, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m - 14, m - 14, 6, m, m, m);
    gr.addColorStop(0, '#fff7c4'); gr.addColorStop(0.55, '#ffd23a'); gr.addColorStop(1, '#a86500');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#7a4400'; g.lineWidth = 8; g.beginPath(); g.arc(m, m, 52, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#fff5be'; g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 14 : 32;
      g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r);
    }
    g.closePath(); g.fill();
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: '#ffd84d', emissive: '#8f5200', emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.22 });
  mat.userData.ownTex = tex;
  return mat;
}

export function disposeTree(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry && !o.userData?.sharedGeo) o.geometry.dispose();
    if (o.material) {
      for (const m of [].concat(o.material)) {
        m.userData?.ownTex?.dispose();
        if (!m.userData?.sharedMat) m.dispose();
      }
    }
    o.userData?.ownTex?.dispose();
  });
}
