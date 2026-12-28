// 🎬 신작 전설(1컷 카메라) · 신화급(다중 컷 풀 컷신) 감정표현 공용 엔진 (docs/dev/emotes-new-spec.md)
// - 다중 카메라 키프레임(캐릭터 로컬 좌표 → 월드 변환 + FOV 킥 + 셰이크)
// - 2D 오버레이(레터박스 · 플래시 · 채도/흑백 포인트 컬러 · 집중선 · 실시간 아바타 실루엣 컷인 · 거대 '쉿' 잔상 손 · 타이포)
// - 짧은 mp3 자동 로드(있을 때) + 풍부한 Web Audio 합성 폴백 (하드 컷 무음·속삭임·드롭·칩튠·함성 지원)
// - 뷰 모드 분리: victory | victory2v2 | plaza_self | plaza_near(주변 12~15m: 카메라·2D 컷인 제외, 3D·조명·BGM 공유) | gacha
import * as THREE from 'three';

export const MYTH_PLAZA_COOLDOWN = 120; // 광장 신화급 개인 쿨타임 (초)
export const MYTH_PLAZA_RADIUS = 15; // 광장 주변 3D 무대·조명·BGM 공유 반경 (m)

export const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeSmooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOutCubic = (x) => { x = clamp01(x); return 1 - (1 - x) ** 3; };
export const easeInCubic = (x) => { x = clamp01(x); return x * x * x; };
export const easeOutBack = (x) => { x = clamp01(x); const c = 1.65; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const seg = (a, t0, t1) => clamp01((a - t0) / Math.max(1e-4, t1 - t0));

const EASE_FN = { linear: clamp01, smooth: easeSmooth, out: easeOutCubic, in: easeInCubic, back: easeOutBack };

// ── 다중 카메라 키프레임 보간 (캐릭터 로컬: 앞 = -z, 오른쪽 = +x, 위 = +y)
const _vPos = new THREE.Vector3();
const _vLook = new THREE.Vector3();
const _vY = new THREE.Vector3(0, 1, 0);

export function applyCinemaCam(camera, char, cuts, a, baseFov = 50) {
  if (!camera || !cuts?.length) return false;
  let cut = cuts[0];
  for (const c of cuts) { if (a >= c.t0) cut = c; }
  const k = EASE_FN[cut.ease || 'smooth'](seg(a, cut.t0, cut.t1));
  const fp = cut.fromPos || cut.pos, tp = cut.toPos || cut.pos;
  const fl = cut.fromLook || cut.look, tl = cut.toLook || cut.look;

  _vPos.set(lerp(fp[0], tp[0], k), lerp(fp[1], tp[1], k), lerp(fp[2], tp[2], k));
  _vLook.set(lerp(fl[0], tl[0], k), lerp(fl[1], tl[1], k), lerp(fl[2], tl[2], k));

  if (cut.orbit) {
    const ang = lerp(cut.orbit[0], cut.orbit[1], k);
    _vPos.applyAxisAngle(_vY, ang);
  }
  if (cut.shake) {
    const sk = cut.shake * (1 - seg(a, cut.t0, cut.t1) * 0.85);
    _vPos.x += Math.sin(a * 63) * sk;
    _vPos.y += Math.cos(a * 79) * sk * 0.7;
    _vLook.x += Math.sin(a * 57 + 1.1) * sk * 0.35;
  }

  // 캐릭터 월드 위치·방향 기준 변환 (승리 포즈: 앞이 카메라 쪽으로 돌아서 있어도 자동 정렬)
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

// ── 실시간 아바타 실루엣 2D 캡처 (별도 WebGL 컨텍스트 생성 없이 현재 캔버스에서 크롭 + 고대비 실루엣 처리)
export function captureAvatarCutin(renderer, camera, char, { accent = '#ffd23a', bg = '#0a0a0d', flip = false, scene = null } = {}) {
  const out = document.createElement('canvas');
  out.width = 360; out.height = 240;
  const g = out.getContext('2d');
  if (!renderer?.domElement || !camera || !char) return out;
  try {
    // 반드시 현재 캐릭터/의상/조명 상태로 한 번 그린 직후 캡처 (이전 프레임 잔상 방지)
    const rootScene = scene || (() => { let p = char.group; while (p.parent) p = p.parent; return p?.isScene ? p : null; })();
    if (rootScene) renderer.render(rootScene, camera);
    const src = renderer.domElement;
    const sw = src.width, sh = src.height;
    if (!sw || !sh) return out;
    // 캐릭터 머리~가슴 중심을 화면 좌표로 투영
    const headPos = new THREE.Vector3();
    char.body.getWorldPosition(headPos);
    headPos.y += 0.95;
    headPos.project(camera);
    const sx = clamp01((headPos.x + 1) * 0.5) * sw;
    const sy = clamp01((1 - headPos.y) * 0.5) * sh;
    const cropH = Math.min(sh, Math.max(120, sh * 0.58));
    const cropW = Math.min(sw, cropH * 1.5);
    const x0 = Math.max(0, Math.min(sw - cropW, sx - cropW * 0.5));
    const y0 = Math.max(0, Math.min(sh - cropH, sy - cropH * 0.45));

    g.fillStyle = bg;
    g.fillRect(0, 0, out.width, out.height);
    g.save();
    if (flip) { g.translate(out.width, 0); g.scale(-1, 1); }
    g.filter = 'grayscale(1) contrast(2.05) brightness(1.06)';
    g.drawImage(src, x0, y0, cropW, cropH, 0, 0, out.width, out.height);
    g.restore();

    // 포인트 컬러 글로우 림
    const gr = g.createLinearGradient(0, 0, out.width, out.height);
    gr.addColorStop(0, accent + '66');
    gr.addColorStop(0.5, 'rgba(0,0,0,0)');
    gr.addColorStop(1, accent + '44');
    g.globalCompositeOperation = 'screen';
    g.fillStyle = gr;
    g.fillRect(0, 0, out.width, out.height);
    g.globalCompositeOperation = 'source-over';
  } catch { /* 캔버스 보안/준비 전 예외 무시 */ }
  return out;
}

// ── 2D 오버레이 DOM/Canvas 매니저
const STYLE_ID = 'emote-cinema-css';
function ensureCinemaStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = `
#emote-cinema-ov { position: fixed; inset: 0; pointer-events: none; z-index: 68; overflow: hidden; font-family: 'Pretendard', system-ui, sans-serif; }
#emote-cinema-ov .ec-grade { position: absolute; inset: 0; opacity: 0; transition: opacity 0.12s linear; }
#emote-cinema-ov .ec-speed { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
#emote-cinema-ov .ec-vig { position: absolute; inset: 0; opacity: 0; background: radial-gradient(circle at 50% 48%, transparent 34%, rgba(0,0,0,0.82) 100%); }
#emote-cinema-ov .ec-bar { position: absolute; left: 0; right: 0; height: 11vh; max-height: 92px; background: #07070b; transform: translateY(-102%); will-change: transform; }
#emote-cinema-ov .ec-bar.bot { top: auto; bottom: 0; transform: translateY(102%); }
#emote-cinema-ov .ec-cutin { position: absolute; left: -6%; right: -6%; top: 34%; height: 32%; min-height: 150px; max-height: 240px; transform: translateX(-110%) skewY(-3.5deg); display: flex; align-items: center; justify-content: center; gap: 28px; overflow: hidden; border-top: 3px solid rgba(255,255,255,0.85); border-bottom: 3px solid rgba(255,255,255,0.85); box-shadow: 0 18px 60px rgba(0,0,0,0.65); will-change: transform, opacity; }
#emote-cinema-ov .ec-cutin canvas { height: 112%; width: auto; filter: drop-shadow(0 0 18px rgba(255,255,255,0.35)); }
#emote-cinema-ov .ec-cutin .ec-cutin-tag { font-weight: 900; font-style: italic; font-size: clamp(28px, 5vw, 56px); letter-spacing: 0.08em; text-transform: uppercase; color: #fff; text-shadow: 0 4px 20px rgba(0,0,0,0.8); }
#emote-cinema-ov .ec-hand { height: 96%; width: auto; flex-shrink: 0; filter: drop-shadow(0 0 22px rgba(226,1,45,0.75)); }
#emote-cinema-ov .ec-typo { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%) scale(1.6); opacity: 0; text-align: center; white-space: nowrap; font-weight: 900; font-style: italic; letter-spacing: 0.09em; font-size: clamp(42px, 8.6vw, 108px); line-height: 1; text-transform: uppercase; will-change: transform, opacity; }
#emote-cinema-ov .ec-sub { position: absolute; left: 50%; top: 58%; transform: translate(-50%, 0); opacity: 0; font-weight: 800; letter-spacing: 0.24em; font-size: clamp(13px, 2vw, 22px); color: #fff6db; text-shadow: 0 2px 12px rgba(0,0,0,0.95); text-transform: uppercase; }
#emote-cinema-ov .ec-flash { position: absolute; inset: 0; opacity: 0; mix-blend-mode: screen; }
#emote-cinema-ov .ec-badge { position: absolute; top: 18px; left: 18px; padding: 6px 12px; border: 1px solid rgba(255,255,255,0.28); background: rgba(10,10,14,0.62); color: #f6f4ef; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; opacity: 0; }
#emote-cinema-ov .ec-stars { position: absolute; left: 50%; top: 13%; transform: translateX(-50%); display: flex; gap: 14px; opacity: 0; }
#emote-cinema-ov .ec-stars svg { width: clamp(22px, 3vw, 38px); height: clamp(22px, 3vw, 38px); filter: drop-shadow(0 0 12px rgba(245,210,138,0.95)); }
@media (max-width: 640px) {
  #emote-cinema-ov .ec-cutin { height: 26%; min-height: 118px; gap: 14px; }
}
`;
  document.head.appendChild(st);
}

// 거대 '쉿' 잔상 손 SVG — 측면/3/4 각도에서 검지를 왼쪽 끝에 곧게 세운 명확한 '쉿' 실루엣 (중지 오인 방지!)
const SHHH_HAND_SVG = `
<svg class="ec-hand" viewBox="0 0 180 220" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ecShhhFill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff4e0"/>
      <stop offset="38%" stop-color="#ff2e52"/>
      <stop offset="100%" stop-color="#7d0017"/>
    </linearGradient>
    <linearGradient id="ecShhhGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff3c4"/>
      <stop offset="100%" stop-color="#f5d28a"/>
    </linearGradient>
  </defs>
  <!-- 입술 실루엣 (왼쪽에 배치해 검지가 입을 가로지름) -->
  <path d="M14 88 Q44 68 68 82 Q92 68 122 88 Q94 114 68 106 Q42 114 14 88Z" fill="#0d0d12" stroke="#e2012d" stroke-width="3" opacity="0.94"/>
  <path d="M22 88 Q68 96 114 88" stroke="#ff6b84" stroke-width="2" opacity="0.72"/>
  <!-- 소리 파동 금지 링 -->
  <circle cx="68" cy="88" r="46" stroke="#f5d28a" stroke-width="1.8" stroke-dasharray="5 7" opacity="0.5"/>
  <!-- 손바닥·손목 (오른쪽 아래로 뻗어 검지가 가장 왼쪽 끝!) -->
  <rect x="58" y="122" width="76" height="66" rx="26" transform="rotate(-8 58 122)" fill="url(#ecShhhFill)" stroke="url(#ecShhhGold)" stroke-width="3.5"/>
  <!-- 검지 (가장 왼쪽 끝, 수직으로 길게!) -->
  <rect x="54" y="18" width="28" height="128" rx="14" fill="url(#ecShhhFill)" stroke="url(#ecShhhGold)" stroke-width="4"/>
  <ellipse cx="68" cy="36" rx="7" ry="11" fill="#fff8e8" opacity="0.65"/>
  <!-- 나머지 3손가락은 모두 오른쪽으로 계단식 접힘 -->
  <rect x="84" y="108" width="22" height="36" rx="11" fill="#b30022" stroke="#f5d28a" stroke-width="2.5"/>
  <rect x="106" y="114" width="20" height="34" rx="10" fill="#99001d" stroke="#f5d28a" stroke-width="2.5"/>
  <rect x="125" y="123" width="17" height="30" rx="8.5" fill="#7c0018" stroke="#f5d28a" stroke-width="2"/>
  <!-- 엄지 (앞으로 감싸 쥔 곡선) -->
  <rect x="50" y="138" width="44" height="22" rx="11" transform="rotate(14 50 138)" fill="#d61a3c" stroke="#f5d28a" stroke-width="2.5"/>
</svg>`;

const STAR_SVG = `<svg viewBox="0 0 64 64"><path d="M32 4 L39.8 23.2 L60.5 24.4 L44.4 37.6 L49.6 57.6 L32 46.6 L14.4 57.6 L19.6 37.6 L3.5 24.4 L24.2 23.2 Z" fill="#f5d28a" stroke="#fff6db" stroke-width="3"/></svg>`;

export function createCinemaOverlay() {
  ensureCinemaStyles();
  let root = document.getElementById('emote-cinema-ov');
  if (root) root.remove();
  root = document.createElement('div');
  root.id = 'emote-cinema-ov';
  root.innerHTML = `
    <div class="ec-grade"></div>
    <canvas class="ec-speed"></canvas>
    <div class="ec-vig"></div>
    <div class="ec-bar top"></div>
    <div class="ec-bar bot"></div>
    <div class="ec-cutin"></div>
    <div class="ec-stars">${STAR_SVG.repeat(6)}</div>
    <div class="ec-typo"></div>
    <div class="ec-sub"></div>
    <div class="ec-flash"></div>
    <div class="ec-badge"></div>
  `;
  document.body.appendChild(root);

  const gradeEl = root.querySelector('.ec-grade');
  const speedCv = root.querySelector('.ec-speed');
  const speedG = speedCv.getContext('2d');
  const vigEl = root.querySelector('.ec-vig');
  const barTop = root.querySelector('.ec-bar.top');
  const barBot = root.querySelector('.ec-bar.bot');
  const cutinEl = root.querySelector('.ec-cutin');
  const starsEl = root.querySelector('.ec-stars');
  const starItems = [...starsEl.querySelectorAll('svg')];
  const typoEl = root.querySelector('.ec-typo');
  const subEl = root.querySelector('.ec-sub');
  const flashEl = root.querySelector('.ec-flash');
  const badgeEl = root.querySelector('.ec-badge');

  let cutinKey = '';
  let lastSpeedW = 0, lastSpeedH = 0;

  const drawSpeed = (opacity, color = '#ffffff', angle = 0, count = 48) => {
    speedCv.style.opacity = String(opacity);
    if (opacity < 0.02) return;
    const w = window.innerWidth, h = window.innerHeight;
    if (w !== lastSpeedW || h !== lastSpeedH) { speedCv.width = w; speedCv.height = h; lastSpeedW = w; lastSpeedH = h; }
    speedG.clearRect(0, 0, w, h);
    speedG.save();
    speedG.translate(w / 2, h / 2);
    speedG.rotate(angle);
    speedG.strokeStyle = color;
    const R = Math.hypot(w, h) * 0.65;
    for (let i = 0; i < count; i++) {
      const th = (i / count) * Math.PI * 2 + Math.sin(i * 12.7) * 0.06;
      const r0 = R * (0.28 + ((i * 37) % 100) / 360);
      speedG.lineWidth = (i % 4 === 0 ? 5 : 2);
      speedG.globalAlpha = 0.25 + ((i * 53) % 100) / 170;
      speedG.beginPath();
      speedG.moveTo(Math.cos(th) * r0, Math.sin(th) * r0);
      speedG.lineTo(Math.cos(th) * R, Math.sin(th) * R);
      speedG.stroke();
    }
    speedG.restore();
  };

  return {
    root,
    setLetterbox(k) {
      const p = clamp01(k);
      barTop.style.transform = `translateY(${lerp(-102, 0, p)}%)`;
      barBot.style.transform = `translateY(${lerp(102, 0, p)}%)`;
    },
    setVignette(o) { vigEl.style.opacity = String(clamp01(o)); },
    setGrade({ gray = 0, contrast = 1, tint = '', opacity = 0 } = {}) {
      gradeEl.style.opacity = String(clamp01(opacity));
      gradeEl.style.backdropFilter = (gray > 0.01 || Math.abs(contrast - 1) > 0.01)
        ? `grayscale(${clamp01(gray).toFixed(2)}) contrast(${contrast.toFixed(2)})`
        : 'none';
      gradeEl.style.background = tint || 'transparent';
    },
    setSpeed: drawSpeed,
    setFlash(o, color = '#ffffff') {
      flashEl.style.opacity = String(clamp01(o));
      flashEl.style.background = color;
    },
    setCutin(key, { show = 0, slide = 0, bg = 'linear-gradient(100deg, #0b0b10 0%, #2b0812 55%, #0b0b10 100%)', border = '#f5d28a', text = '', subText = '', textColor = '#fff', avatarCanvas = null, showShhhHand = false } = {}) {
      if (show <= 0.01) { cutinEl.style.opacity = '0'; cutinEl.style.transform = 'translateX(-110%) skewY(-3.5deg)'; return; }
      if (cutinKey !== key) {
        cutinKey = key;
        cutinEl.innerHTML = '';
        if (avatarCanvas) cutinEl.appendChild(avatarCanvas);
        if (showShhhHand) { const d = document.createElement('div'); d.style.cssText = 'height:96%;display:flex;align-items:center;'; d.innerHTML = SHHH_HAND_SVG; cutinEl.appendChild(d); }
        if (text) {
          const t = document.createElement('div');
          t.className = 'ec-cutin-tag';
          t.style.color = textColor;
          t.innerHTML = subText ? `${text}<div style="font-size:0.36em;letter-spacing:0.26em;opacity:0.86;margin-top:6px;">${subText}</div>` : text;
          cutinEl.appendChild(t);
        }
      }
      cutinEl.style.background = bg;
      cutinEl.style.borderTopColor = border;
      cutinEl.style.borderBottomColor = border;
      cutinEl.style.opacity = String(clamp01(show));
      cutinEl.style.transform = `translateX(${lerp(-105, 0, slide)}%) skewY(-3.5deg)`;
    },
    setTypo(text, { opacity = 0, scale = 1, color = '#fff', stroke = '#000', glow = 'rgba(255,210,58,0.85)', y = 44, subY = null, rotate = -3, sub = '', subOpacity = 0 } = {}) {
      typoEl.style.opacity = String(clamp01(opacity));
      if (opacity > 0.01) {
        typoEl.textContent = text;
        typoEl.style.top = `${y}%`;
        typoEl.style.color = color;
        typoEl.style.webkitTextStroke = `2px ${stroke}`;
        typoEl.style.textShadow = `0 0 28px ${glow}, 0 8px 24px rgba(0,0,0,0.85)`;
        typoEl.style.transform = `translate(-50%, -50%) rotate(${rotate}deg) scale(${scale})`;
      }
      subEl.style.opacity = String(clamp01(subOpacity));
      if (subOpacity > 0.01) {
        subEl.style.top = `${subY ?? (y + 11)}%`;
        subEl.textContent = sub;
      }
    },
    setStars(k) {
      starsEl.style.opacity = String(k > 0.01 ? 1 : 0);
      starItems.forEach((s, i) => {
        const sk = easeOutBack(clamp01((k * 1.45) - i * 0.1));
        s.style.opacity = String(clamp01(sk));
        s.style.transform = `scale(${lerp(0.2, 1, sk)}) rotate(${lerp(-25, 0, sk)}deg)`;
      });
    },
    setBadge(text) {
      badgeEl.textContent = text || '';
      badgeEl.style.opacity = text ? '1' : '0';
    },
    clear() { root.remove(); },
  };
}

// ── 공용 Web Audio 신시사이저 + 선택적 mp3 로더 (단독 시안 페이지·실제 게임 모두 작동)
const mp3Cache = new Map();
function tryLoadMp3(url) {
  if (!url) return null;
  if (mp3Cache.has(url)) return mp3Cache.get(url);
  mp3Cache.set(url, null);
  return null;
}

export function createCinemaAudio() {
  let ctx = null, master = null, noiseBuf = null, alive = true;
  let lastT = -1;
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
      tone(140, 0.85, { type: 'sawtooth', f2: 34, amp: 0.42, lp: 900, attack: 0.002 });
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
      // 웅장한 결승 록/오케스트라 인트로 + 함성
      [110, 165, 220].forEach((f) => tone(f, 1.85, { type: 'sawtooth', amp: 0.075, lp: 1500, attack: 0.12 }));
      [220, 261.6, 329.6, 440].forEach((f, i) => tone(f, 0.48, { type: 'sawtooth', amp: 0.065, delay: i * 0.38, lp: 2200 }));
      noise(1.9, { type: 'bandpass', f: 780, f2: 1120, q: 0.7, amp: 0.24, attack: 0.25 });
      noise(0.8, { type: 'highpass', f: 1600, f2: 5200, amp: 0.12, delay: 1.65, attack: 0.7 }); // 리버스 심벌
    } else if (kind === 'hardCut') {
      // 하드 컷 완전 정적!
      stopAll();
    } else if (kind === 'whisperShh') {
      noise(1.05, { type: 'bandpass', f: 3800, f2: 2900, q: 2.2, amp: 0.22, attack: 0.12 });
      noise(0.95, { type: 'highpass', f: 6200, amp: 0.09, attack: 0.14 });
    } else if (kind === 'heartbeat') {
      tone(64, 0.26, { type: 'sine', f2: 38, amp: 0.42, attack: 0.01 });
      tone(54, 0.22, { type: 'sine', f2: 34, amp: 0.24, delay: 0.22, attack: 0.01 });
    } else if (kind === 't1Drop') {
      // 묵직한 베이스 드롭 + 대관식 브라스 + 대함성 + 샴페인 종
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
      for (const [s, kind] of cues) {
        if (s > lastT && s <= a) playPreset(kind);
      }
      lastT = a;
    },
    tryMp3: tryLoadMp3,
    dispose() { alive = false; stopAll(); if (ctx) { ctx.close().catch(() => {}); ctx = null; } },
  };
}

// ── 공용 3D 소품 제작 도우미
export function makeRingMesh(inner, outer, color = '#ffd23a', opacity = 0) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.025;
  return m;
}

export function makePillarMesh(rTop = 0.16, rBot = 0.9, h = 5.5, color = '#fff0b8') {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 32, 1, true), mat);
  cone.position.y = h * 0.5;
  cone.userData.mat = mat;
  return cone;
}

export function makeBanner({ w = 2.0, h = 1.05, poleH = 2.9, poleColor = '#d8d8de', knobColor = '#ffd34d', draw }) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, poleH, 10), new THREE.MeshLambertMaterial({ color: poleColor }));
  pole.position.y = poleH * 0.5; g.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshLambertMaterial({ color: knobColor, emissive: knobColor, emissiveIntensity: 0.35 }));
  knob.position.y = poleH + 0.03; g.add(knob);

  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = Math.round(1024 * h / w);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { draw(cv.getContext('2d'), cv.width, cv.height); tex.needsUpdate = true; };
  redraw();

  const geo = new THREE.PlaneGeometry(w, h, 24, 8);
  geo.rotateY(Math.PI);
  geo.translate(-w * 0.5, poleH - 0.08 - h * 0.5, 0);
  const base = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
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

export function makeStar3D(rOuter = 0.22, rInner = 0.095, color = '#f5d28a') {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 ? rInner : rOuter;
    const x = Math.cos(a) * r, y = -Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  geo.center();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.75, metalness: 0.65, roughness: 0.25 }));
}

export function makeFloatingPaddle(faceColor = '#e2012d', rimColor = '#ffd23a') {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.022, 24), new THREE.MeshStandardMaterial({ color: faceColor, emissive: faceColor, emissiveIntensity: 0.35, roughness: 0.35 }));
  blade.rotation.x = Math.PI / 2; blade.scale.set(0.92, 1, 1.05); blade.position.y = 0.13; g.add(blade);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.01, 8, 28), new THREE.MeshBasicMaterial({ color: rimColor }));
  rim.scale.set(0.92, 1.05, 1); rim.position.y = 0.13; g.add(rim);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.12, 10), new THREE.MeshLambertMaterial({ color: '#c48f5a' }));
  handle.position.y = -0.02; g.add(handle);
  return g;
}

export function makeMagicCircleTex(c1 = '#ffd978', c2 = '#b8ecff') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d'), m = 256;
  const bg = g.createRadialGradient(m, m, 0, m, m, m);
  bg.addColorStop(0, c1 + '55'); bg.addColorStop(0.55, c2 + '22'); bg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = c1; g.lineWidth = 5;
  g.beginPath(); g.arc(m, m, 224, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = c2; g.lineWidth = 2.5;
  g.beginPath(); g.arc(m, m, 198, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(m, m, 118, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = c1; g.lineWidth = 3;
  for (const off of [0, Math.PI / 4]) {
    g.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = off + (i / 4) * Math.PI * 2;
      const x = m + Math.cos(a) * 194, y = m + Math.sin(a) * 194;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillStyle = i % 2 ? c1 : c2;
    g.beginPath(); g.arc(m + Math.cos(a) * 211, m + Math.sin(a) * 211, 5.5, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function disposeTree(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry && !o.userData?.sharedGeo) o.geometry.dispose();
    if (o.material) for (const m of [].concat(o.material)) { if (!m.userData?.sharedMat) m.dispose(); }
    o.userData?.ownTex?.dispose();
  });
}
