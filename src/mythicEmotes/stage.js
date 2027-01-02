// 🎬 신화 감정표현(승리 포즈) 공용 컷신 런타임 & 스튜디오 모션·오디오 엔진 (src/mythicEmotes/stage.js)
// - 유연한 허리 굽힘/비틀기/스쿼시(src/motion/bend.js) + 키프레임 동작 보간 + 스튜디오급 리버브/스테레오 Web Audio 합성
// - 종료 시 모든 상태(카메라·FOV·캐릭터·리그·코트/탁구대·오버레이·오디오·GPU 리소스)를 완벽히 원복한다.
import * as THREE from 'three';
import { getAudio, playMeow } from '../audio.js';
import { dressMatchChar } from '../motion/bend.js';
import { isShared } from '../util.js';

/* ───────────── 수학 · 이징 · 스프링 유틸 ───────────── */
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lin = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a), 0, 1));
export const smoothstep = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
export const ease = smoothstep;
export const easeOut = (x) => { const t = 1 - clamp(x); return 1 - t * t * t; };
export const easeIn = (x) => { const t = clamp(x); return t * t * t; };
export const easeInOut = (x) => { const t = clamp(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (x, s = 1.70158) => {
  const t = clamp(x) - 1;
  return 1 + t * t * ((s + 1) * t + s);
};
export const spike = (t, at, up, down, amp = 1) => {
  if (t < at - up) return 0;
  if (t < at) return amp * lin(t, at - up, at);
  return amp * (1 - lin(t, at, at + down));
};
export const rand = (a, b) => a + Math.random() * (b - a);

// 탄성 오버슈트(확 갔다가 출렁이며 안착) — emotePoses.js와 동일 감각
export const spring = (t, at, freq = 18, damp = 6) => {
  const dt = t - at;
  if (dt < 0) return 0;
  return Math.exp(-dt * damp) * Math.cos(dt * freq);
};

// 예비 동작(anticipation) 0 → 1 → 0 부드러운 혹
export const bump = (t, at, dur = 0.25) => {
  if (dur <= 0) return 0;
  const u = lin(t, at, at + dur);
  const s = Math.sin(Math.PI * u);
  return s * s;
};

const KEY_EASE = {
  io: smoothstep,
  in: easeIn,
  out: easeOut,
  inout: easeInOut,
  back: (x) => easeOutBack(x),
  lin: (x) => clamp(x),
};

const FIELD_DEFAULTS = {
  squash: 1,
  gaze: 1,
  scale: 1,
};

/**
 * 다중 키프레임 보간기 (예비동작 → 스냅 → 오버슈트 → 안착)
 * @param {Array<{t:number, how?:'io'|'in'|'out'|'inout'|'back'|'lin', [k:string]:number}>} keys
 * @param {number} t
 * @returns {Record<string, number>}
 */
export function evalKeys(keys, t) {
  if (!Array.isArray(keys) || !keys.length) return {};
  if (keys.length === 1) {
    const out = {};
    for (const k in keys[0]) if (k !== 't' && k !== 'how' && typeof keys[0][k] === 'number') out[k] = keys[0][k];
    return out;
  }
  const fields = new Set();
  for (const kf of keys) {
    for (const k in kf) if (k !== 't' && k !== 'how' && typeof kf[k] === 'number') fields.add(k);
  }
  let idx = 0;
  while (idx < keys.length - 2 && keys[idx + 1].t <= t) idx++;
  const a = keys[idx];
  const b = keys[idx + 1];
  const easeFn = KEY_EASE[b.how || 'io'] || smoothstep;
  const u = easeFn(lin(t, a.t, b.t));

  // 각 필드의 가장 최근 명시값(없으면 기본값)을 찾아 보간
  const lastVal = (endIdx, field) => {
    for (let i = endIdx; i >= 0; i--) {
      if (typeof keys[i][field] === 'number') return keys[i][field];
    }
    return FIELD_DEFAULTS[field] ?? 0;
  };
  const out = {};
  for (const f of fields) {
    const v0 = lastVal(idx, f);
    const v1 = typeof b[f] === 'number' ? b[f] : v0;
    out[f] = lerp(v0, v1, u);
  }
  return out;
}

export function isReducedMotion(override = null) {
  if (typeof override === 'boolean') return override;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ───────────── 시네마틱 카메라 유틸 ───────────── */
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vL = new THREE.Vector3();

function toVec3(v, out) {
  if (Array.isArray(v)) return out.set(v[0] || 0, v[1] || 0, v[2] || 0);
  if (v && typeof v.x === 'number') return out.set(v.x, v.y, v.z);
  return out.set(0, 0, 0);
}

export function setCam(camera, pos, lookAt, fov = 45, roll = 0) {
  if (!camera) return;
  toVec3(pos, _vA);
  toVec3(lookAt, _vL);
  camera.position.copy(_vA);
  camera.up.set(0, 1, 0);
  camera.lookAt(_vL);
  if (roll) camera.rotateZ(roll);
  if (fov != null && Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

export function lerpCam(camera, posA, lookA, posB, lookB, k, fovA = 45, fovB = 45, roll = 0) {
  if (!camera) return;
  const t = clamp(k);
  toVec3(posA, _vA);
  toVec3(posB, _vB);
  _vA.lerp(_vB, t);
  toVec3(lookA, _vL);
  toVec3(lookB, _vB);
  _vL.lerp(_vB, t);
  setCam(camera, _vA, _vL, lerp(fovA, fovB, t), roll);
}

/**
 * 다중 키프레임 시네마틱 카메라 보간
 * @param {Array<{t:number, pos:number[], look:number[], fov?:number, roll?:number, how?:string}>} keys
 * @param {number} t
 */
export function evalCamKeys(keys, t) {
  if (!Array.isArray(keys) || !keys.length) return { pos: [0, 1.6, 3.6], look: [0, 0.9, 0], fov: 45, roll: 0 };
  if (keys.length === 1) {
    const k0 = keys[0];
    return { pos: [...k0.pos], look: [...k0.look], fov: k0.fov ?? 45, roll: k0.roll ?? 0 };
  }
  let idx = 0;
  while (idx < keys.length - 2 && keys[idx + 1].t <= t) idx++;
  const a = keys[idx];
  const b = keys[idx + 1];
  const easeFn = KEY_EASE[b.how || 'io'] || smoothstep;
  const u = easeFn(lin(t, a.t, b.t));
  return {
    pos: [lerp(a.pos[0], b.pos[0], u), lerp(a.pos[1], b.pos[1], u), lerp(a.pos[2], b.pos[2], u)],
    look: [lerp(a.look[0], b.look[0], u), lerp(a.look[1], b.look[1], u), lerp(a.look[2], b.look[2], u)],
    fov: lerp(a.fov ?? 45, b.fov ?? a.fov ?? 45, u),
    roll: lerp(a.roll ?? 0, b.roll ?? 0, u),
  };
}

// 은은한 핸드헬드 호흡 드리프트 (reducedMotion일 때 0)
export function camDrift(t, amp = 0.035, reducedMotion = false) {
  if (!amp || reducedMotion) return [0, 0, 0];
  return [
    Math.sin(t * 1.15) * amp,
    Math.cos(t * 1.65 + 0.7) * amp * 0.65,
    Math.sin(t * 0.85 + 1.4) * amp * 0.4,
  ];
}

// 임팩트 순간 FOV 펀치 (음수 = 줌인, 양수 = 줌아웃 펀치)
export function fovKick(t, at, amount = -6, dur = 0.32, reducedMotion = false) {
  if (reducedMotion || !amount || dur <= 0) return 0;
  const dt = t - at;
  if (dt < 0 || dt > dur) return 0;
  const u = dt / dur;
  return amount * (u < 0.18 ? easeOut(u / 0.18) : (1 - easeOut((u - 0.18) / 0.82)));
}

export function applyCamShake(camera, amp, t, reducedMotion = false) {
  if (!camera || !amp || reducedMotion) return;
  const sx = Math.sin(t * 67.3) * 0.65 + Math.cos(t * 113.1) * 0.35;
  const sy = Math.cos(t * 79.7) * 0.65 + Math.sin(t * 131.9) * 0.35;
  const sz = Math.sin(t * 53.1) * 0.4;
  camera.position.x += sx * amp;
  camera.position.y += sy * amp;
  camera.position.z += sz * amp * 0.5;
}

/* ───────────── 배경 로더 (/smash-bg/<kind>.webp + 절차적 폴백) ───────────── */
const bgCache = new Map();
const texLoader = new THREE.TextureLoader();

export function makeProceduralBg(colors = ['#0b1224', '#1e3a5f', '#6ec1e4']) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, colors[0] || '#0b1224');
  grad.addColorStop(0.55, colors[1] || colors[0] || '#1e3a5f');
  grad.addColorStop(1, colors[2] || colors[1] || '#6ec1e4');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  const rad = g.createRadialGradient(c.width * 0.5, c.height * 0.42, 16, c.width * 0.5, c.height * 0.42, c.width * 0.55);
  rad.addColorStop(0, 'rgba(255,255,255,0.16)');
  rad.addColorStop(1, 'rgba(0,0,0,0.42)');
  g.fillStyle = rad;
  g.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function loadSmashBg(kind, fallbackColors, onReady) {
  const fallback = makeProceduralBg(fallbackColors);
  if (!kind) return { tex: fallback, fallback, dispose: () => fallback.dispose() };

  const cached = bgCache.get(kind);
  if (cached) {
    if (onReady) onReady(cached);
    return { tex: cached, fallback, dispose: () => fallback.dispose() };
  }

  const base = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/');
  const url = `${base}smash-bg/${kind}.webp`;
  let dead = false;
  const handle = {
    tex: fallback,
    fallback,
    dispose() {
      dead = true;
      fallback.dispose();
    },
  };

  texLoader.load(
    url,
    (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      bgCache.set(kind, loaded);
      if (dead) return;
      handle.tex = loaded;
      onReady?.(loaded);
    },
    undefined,
    () => {
      /* 파일 로드 실패 시 절차적 폴백 유지 */
    },
  );
  return handle;
}

/* ───────────── 캐릭터 유연 리깅 · 상태 저장 · 복원 · 포즈 유틸 ───────────── */
const _qHead = new THREE.Quaternion();
const _eHead = new THREE.Euler(0, 0, 0, 'YXZ');

export function ensureBendRig(char) {
  if (!char?.group) return null;
  if (!char.rig) {
    try {
      dressMatchChar(char, false);
    } catch {
      /* 일부 특수 캐릭터는 폴백으로 진행 */
    }
  }
  return char.rig || null;
}

export function snapshotChar(char) {
  if (!char?.group) return null;
  const h = char.hands;
  return {
    pos: char.group.position.clone(),
    rot: char.group.rotation.clone(),
    scale: char.group.scale.clone(),
    visible: char.group.visible,
    bodyPos: char.body ? char.body.position.clone() : null,
    bodyRot: char.body ? char.body.rotation.clone() : null,
    bodyScale: char.body ? char.body.scale.clone() : null,
    armPos: char.arm ? char.arm.position.clone() : null,
    armRot: char.arm ? char.arm.rotation.clone() : null,
    armVis: char.arm ? char.arm.visible : true,
    offPos: h?.off ? h.off.position.clone() : null,
    offRot: h?.off ? h.off.rotation.clone() : null,
    offVis: h?.off ? h.off.visible : true,
    padVis: h?.paddle ? h.paddle.visible : true,
    rigNow: char.rig?.now ? { ...char.rig.now } : null,
    neckQuat: char.rig?.neck ? char.rig.neck.quaternion.clone() : null,
  };
}

export function restoreChar(char, snap) {
  if (!char?.group || !snap) return;
  char.group.position.copy(snap.pos);
  char.group.rotation.copy(snap.rot);
  char.group.scale.copy(snap.scale);
  char.group.visible = snap.visible;
  if (char.body && snap.bodyPos) {
    char.body.position.copy(snap.bodyPos);
    char.body.rotation.copy(snap.bodyRot);
    char.body.scale.copy(snap.bodyScale);
  }
  if (char.arm && snap.armPos) {
    char.arm.position.copy(snap.armPos);
    char.arm.rotation.copy(snap.armRot);
    char.arm.visible = snap.armVis;
  }
  if (char.hands?.off && snap.offPos) {
    char.hands.off.position.copy(snap.offPos);
    char.hands.off.rotation.copy(snap.offRot);
    char.hands.off.visible = snap.offVis;
  }
  if (char.hands?.paddle) char.hands.paddle.visible = snap.padVis;
  if (char.rig && snap.rigNow) {
    char.rig.set(snap.rigNow);
    char.rig.update();
    if (char.rig.neck && snap.neckQuat) char.rig.neck.quaternion.copy(snap.neckQuat);
  }
  char.setOpacity?.(1, 1);
  char.setTag?.(null);
}

/**
 * 표현력 높은 캐릭터 포징 (유연 허리 굽힘 + 고개 회전 + 짝다리 힙롤 + 팔/손 제어)
 * @param {object} char
 * @param {object} opts
 *   - visible, pos: [x,y,z], rotY, rot: [rx,ry,rz], scale: number|[x,y,z]
 *   - bend: { fwd, side, twist, squash, gaze } (char.rig GPU 허리 굽힘; 리그 없으면 자연스러운 폴백 기울기/스쿼시)
 *   - headRot: [rx, ry, rz] (목·머리 독립 회전 — 끄덕임, 갸우뚱, 시선, 떨림)
 *   - hipRoll: number (엉덩이 반대 기울기 body.rotation.z)
 *   - bodyPos: [x,y,z], bodyRot: [rx,ry,rz]
 *   - armRot: [rx,ry,rz], armPos: [x,y,z], leftHand: [x,y,z]
 *   - hidePaddle / paddleHidden, hideHands
 */
export function poseChar(char, opts = {}) {
  if (!char?.group) return;
  if (opts.visible !== undefined) char.group.visible = opts.visible;
  if (opts.pos) char.group.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rotY !== undefined) char.group.rotation.y = opts.rotY;
  if (opts.rot) char.group.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.scale !== undefined) {
    if (Array.isArray(opts.scale)) char.group.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    else char.group.scale.setScalar(opts.scale);
  }
  if (char.body) {
    if (opts.bodyPos) char.body.position.set(opts.bodyPos[0], opts.bodyPos[1], opts.bodyPos[2]);
    if (opts.bodyRot) char.body.rotation.set(opts.bodyRot[0], opts.bodyRot[1], opts.bodyRot[2]);
    if (opts.hipRoll !== undefined) char.body.rotation.z = opts.hipRoll;
  }

  // 🦴 유연 허리 굽힘 / 스쿼시 / 고개 회전
  if (opts.bend || opts.headRot) {
    const b = opts.bend || null;
    if (char.rig) {
      if (b) {
        char.rig.set({
          fwd: b.fwd ?? 0,
          side: b.side ?? 0,
          twist: b.twist ?? 0,
          squash: b.squash ?? 1,
          gaze: b.gaze ?? 1,
        });
      }
      char.rig.update();
      if (opts.headRot && char.rig.neck) {
        _eHead.set(opts.headRot[0] || 0, opts.headRot[1] || 0, opts.headRot[2] || 0, 'YXZ');
        _qHead.setFromEuler(_eHead);
        char.rig.neck.quaternion.multiply(_qHead);
      }
    } else if (char.body && b) {
      // 리그가 없는 광장 아바타용 자연스러운 폴백
      const sq = clamp(b.squash ?? 1, 0.65, 1.25);
      const xz = 1 / Math.sqrt(sq);
      char.body.scale.set(xz, sq, xz);
      if (!opts.bodyRot) {
        char.body.rotation.set(
          -(b.fwd || 0) * 0.45,
          (b.twist || 0) * 0.32,
          (opts.hipRoll ?? 0) - (b.side || 0) * 0.45,
        );
      }
    }
  }

  const hidePad = char.paddleModel?.userData.worn ? false : opts.hidePaddle ?? opts.paddleHidden; // worn = 손에 낀 것(황금 장갑)은 안 숨김
  if (char.arm) {
    if (opts.armRot) char.arm.rotation.set(opts.armRot[0], opts.armRot[1], opts.armRot[2]);
    if (opts.armPos) char.arm.position.set(opts.armPos[0], opts.armPos[1], opts.armPos[2]);
    if (hidePad !== undefined) char.arm.visible = !hidePad;
  }
  if (char.hands?.off) {
    if (opts.leftHand) char.hands.off.position.set(opts.leftHand[0], opts.leftHand[1], opts.leftHand[2]);
    if (opts.hideHands !== undefined) char.hands.off.visible = !opts.hideHands;
  }
  if (char.hands?.paddle && hidePad !== undefined) {
    char.hands.paddle.visible = !hidePad;
  }
}

/* ───────────── GPU 리소스 정리 ───────────── */
export function disposeObject(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.geometry && !isShared(o.geometry)) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (!m) continue;
      for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap']) {
        if (m[k] && !isShared(m[k])) m[k].dispose();
      }
      if (!isShared(m)) m.dispose();
    }
  });
}

/* ───────────── 스튜디오급 Web Audio 엔진 (dryBus + revSend 리버브 + 스테레오 패닝) ───────────── */
export function createEmoteAudio(enabled = true) {
  let ctx = null;
  let dryOut = null;
  let wetOut = null;
  let noiseBuf = null;
  const activeNodes = new Set();
  const fired = new Set();
  let disposed = false;

  if (enabled) {
    try {
      const a = getAudio();
      if (a?.ctx && a?.master) {
        ctx = a.ctx;
        noiseBuf = a.noiseBuf;
        dryOut = ctx.createGain();
        dryOut.gain.value = 1;
        dryOut.connect(a.dryBus || a.master);
        if (a.revSend) {
          wetOut = ctx.createGain();
          wetOut.gain.value = 1;
          wetOut.connect(a.revSend);
        }
      }
    } catch {
      /* 브라우저 오디오 초기화 실패 시 무음 진행 */
    }
  }

  function ready() {
    return !disposed && !!ctx && !!dryOut && ctx.state === 'running';
  }

  function track(node) {
    activeNodes.add(node);
    node.onended = () => activeNodes.delete(node);
    return node;
  }

  // 스테레오 패닝 + 드라이/리버브(wet) 라우팅
  function route(pan = 0, wet = 0.25) {
    let dest = dryOut;
    const clampedPan = clamp(pan || 0, -0.95, 0.95);
    if (Math.abs(clampedPan) > 0.01 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clampedPan;
      p.connect(dryOut);
      if (wet > 0 && wetOut) {
        const wg = ctx.createGain();
        wg.gain.value = wet;
        p.connect(wg).connect(wetOut);
      }
      dest = p;
    } else if (wet > 0 && wetOut) {
      const g = ctx.createGain();
      g.connect(dryOut);
      const wg = ctx.createGain();
      wg.gain.value = wet;
      g.connect(wg).connect(wetOut);
      dest = g;
    }
    return dest;
  }

  // 1) 기본 오실레이터 (하위 호환 + pan/wet 지원)
  function tone({ freq = 440, freqEnd = null, type = 'sine', start = 0, dur = 0.25, gain = 0.18, attack = 0.01, detune = 0, pan = 0, wet = 0.22 } = {}) {
    if (!ready()) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const osc = track(ctx.createOscillator());
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    if (detune) osc.detune.setValueAtTime(detune, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(route(pan, wet));
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
    return osc;
  }

  // 2) 기본 노이즈 (하위 호환 + pan/wet 지원)
  function noise({ start = 0, dur = 0.2, gain = 0.15, filterFreq = 1800, filterType = 'bandpass', q = 1.2, attack = 0.008, pan = 0, wet = 0.25 } = {}) {
    if (!ready() || !noiseBuf) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const src = track(ctx.createBufferSource());
    src.buffer = noiseBuf;
    src.loop = dur > 0.85;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(Math.max(30, filterFreq), t0);
    flt.Q.setValueAtTime(q, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(route(pan, wet));
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.03);
    return src;
  }

  // 3) 화음 (하위 호환 + pan/wet 지원)
  function chord(freqs, opts = {}) {
    const baseGain = (opts.gain ?? 0.16) / Math.max(1, Math.sqrt(freqs.length));
    const spread = opts.spread ?? 0.25;
    return freqs.map((f, i) => {
      const p = freqs.length > 1 ? lerp(-spread, spread, i / (freqs.length - 1)) : (opts.pan || 0);
      return tone({ ...opts, freq: f, gain: baseGain, pan: opts.pan ?? p, start: (opts.start || 0) + (opts.stagger || 0) * i });
    });
  }

  // 4) 모달 공명음 (종소리·차임·묵직한 서브베이스 펀치 — audio.js mode()와 동일 원리)
  function mode({ freq = 440, amp = 0.22, decay = 0.35, glide = 0, start = 0, pan = 0, wet = 0.35 } = {}) {
    if (!ready()) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const o = track(ctx.createOscillator());
    o.type = 'sine';
    o.frequency.setValueAtTime(Math.max(20, freq * (1 + glide)), t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq), t0 + 0.024);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(amp, t0 + 0.0018);
    g.gain.setTargetAtTime(0.0001, t0 + 0.0018, Math.max(0.01, decay));
    o.connect(g).connect(route(pan, wet));
    o.start(t0);
    o.stop(t0 + Math.min(4.0, decay * 7 + 0.04));
    return o;
  }

  // 5) 필터 스윕 노이즈 버스트 (칼바람, 휙!, 물보라, 총성, 스윕 트랜지션)
  function burst({ f0 = 1800, f1 = null, q = 1.1, type = 'bandpass', dur = 0.18, gain = 0.32, attack = 0.004, start = 0, pan = 0, wet = 0.35 } = {}) {
    if (!ready() || !noiseBuf) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const src = track(ctx.createBufferSource());
    src.buffer = noiseBuf;
    src.loop = dur > 0.85;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.setValueAtTime(q, t0);
    flt.frequency.setValueAtTime(Math.max(30, f0), t0);
    if (f1 != null) flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(route(pan, wet));
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.03);
    return src;
  }

  // 6) 초선명 금속/클릭 '틱' (납도 찰칵!, 리볼버 실린더, 달걀 톡!)
  function tick({ freq = 3000, q = 4.0, dur = 0.012, gain = 0.38, type = 'bandpass', start = 0, pan = 0, wet = 0.25 } = {}) {
    if (!ready() || !noiseBuf) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const src = track(ctx.createBufferSource());
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(Math.max(40, freq), t0);
    flt.Q.setValueAtTime(q, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.setTargetAtTime(0.0001, t0, Math.max(0.003, dur));
    src.connect(flt).connect(g).connect(route(pan, wet));
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur * 8 + 0.02);
    return src;
  }

  // 7) 입자성 크래클 (얼음 파쇄, 버터 지글지글, 암석 파편, 박수 소리)
  function crackle({ count = 16, span = 0.28, fMin = 2400, fMax = 9000, gain = 0.22, type = 'highpass', start = 0, pan = 0, wet = 0.3 } = {}) {
    if (!ready() || !noiseBuf) return;
    const n = Math.max(1, Math.min(40, count | 0));
    for (let i = 0; i < n; i++) {
      const frac = i / n;
      const tOff = start + frac * span + Math.random() * (span / n) * 0.7;
      const f = fMin + Math.random() * Math.max(10, fMax - fMin);
      const a = gain * (0.45 + 0.55 * (1 - frac * 0.6)) * (0.65 + Math.random() * 0.5);
      const p = clamp((pan || 0) + (Math.random() - 0.5) * 0.5, -0.9, 0.9);
      tick({ freq: f, q: 1.8, dur: 0.007 + Math.random() * 0.008, gain: a, type, start: tOff, pan: p, wet });
    }
  }

  // 8) 복합 임팩트 (초저음 펀치 + 필터 버스트 + 선택적 크래클)
  function impact({ subFreq = 54, punch = 0.65, crackleCount = 12, filterFreq = 1800, start = 0, pan = 0, wet = 0.45 } = {}) {
    if (!ready()) return;
    mode({ freq: subFreq, amp: punch, decay: 0.28, glide: 0.42, start, pan, wet: wet * 0.6 });
    burst({ f0: filterFreq, f1: Math.max(120, filterFreq * 0.25), q: 0.7, type: 'bandpass', dur: 0.16, gain: punch * 0.72, start, pan, wet });
    if (crackleCount > 0) {
      crackle({ count: crackleCount, span: 0.24, fMin: filterFreq * 0.9, fMax: Math.min(11000, filterFreq * 4), gain: punch * 0.34, start: start + 0.015, pan, wet });
    }
  }

  // 9) 풍성한 듀얼 디튠 신스 + 필터 엔벨로프 + LFO 비브라토 (패드·브라스·리드·플루트·베이스)
  function synth({
    freq = 440,
    freqEnd = null,
    type = 'sawtooth',
    detuneCents = 10,
    filterStart = 2800,
    filterEnd = 650,
    q = 1.6,
    vibratoHz = 0,
    vibratoCents = 0,
    attack = 0.025,
    dur = 0.55,
    gain = 0.16,
    start = 0,
    pan = 0,
    wet = 0.42,
  } = {}) {
    if (!ready()) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.setValueAtTime(q, t0);
    flt.frequency.setValueAtTime(Math.max(40, filterStart), t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, filterEnd), t0 + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.45));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    flt.connect(g).connect(route(pan, wet));

    const detunes = detuneCents ? [-detuneCents, detuneCents] : [0];
    const oscs = detunes.map((d) => {
      const o = track(ctx.createOscillator());
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (freqEnd != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
      if (d) o.detune.setValueAtTime(d, t0);
      o.connect(flt);
      o.start(t0);
      o.stop(t0 + dur + 0.04);
      return o;
    });

    if (vibratoHz > 0 && vibratoCents > 0) {
      const lfo = track(ctx.createOscillator());
      const lg = ctx.createGain();
      lfo.frequency.setValueAtTime(vibratoHz, t0);
      lg.gain.setValueAtTime(vibratoCents, t0);
      lfo.connect(lg);
      for (const o of oscs) lg.connect(o.detune);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.04);
    }
    return oscs[0];
  }

  // 10) FM 벨·금속·수정·성당 종·SF 합창 합성
  function fm({ carrier = 880, modRatio = 2.756, modIndex = 2.4, dur = 0.7, gain = 0.16, attack = 0.003, start = 0, pan = 0, wet = 0.5 } = {}) {
    if (!ready()) return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const car = track(ctx.createOscillator());
    const mod = track(ctx.createOscillator());
    const modG = ctx.createGain();
    const outG = ctx.createGain();

    car.type = 'sine';
    mod.type = 'sine';
    car.frequency.setValueAtTime(Math.max(20, carrier), t0);
    mod.frequency.setValueAtTime(Math.max(20, carrier * modRatio), t0);

    const peakMod = carrier * modIndex;
    modG.gain.setValueAtTime(peakMod, t0);
    modG.gain.exponentialRampToValueAtTime(Math.max(1, peakMod * 0.04), t0 + dur * 0.85);

    outG.gain.setValueAtTime(0.0001, t0);
    outG.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.2));
    outG.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    mod.connect(modG).connect(car.frequency);
    car.connect(outG).connect(route(pan, wet));

    mod.start(t0);
    car.start(t0);
    mod.stop(t0 + dur + 0.04);
    car.stop(t0 + dur + 0.04);
    return car;
  }

  // 11) 리드미컬 멜로디/아르페지오 시퀀서: notes = [[offsetSec, freq, dur?, gain?], ...]
  function melody(notes, opts = {}) {
    if (!ready() || !Array.isArray(notes)) return;
    const voice = opts.voice || 'synth';
    const baseStart = opts.start || 0;
    for (let i = 0; i < notes.length; i++) {
      const [off, freq, d = opts.dur ?? 0.22, g = opts.gain ?? 0.14] = notes[i];
      if (!freq) continue;
      const pan = opts.pan != null ? opts.pan : (notes.length > 1 ? lerp(-0.35, 0.35, i / (notes.length - 1)) : 0);
      if (voice === 'fm') fm({ ...opts, carrier: freq, dur: d, gain: g, start: baseStart + off, pan });
      else if (voice === 'mode') mode({ ...opts, freq, decay: d * 0.5, amp: g, start: baseStart + off, pan });
      else synth({ ...opts, freq, dur: d, gain: g, start: baseStart + off, pan });
    }
  }

  // 12) 실제 녹음된 고양이 울음소리 브리지 (src/audio.js playMeow)
  function meow(kind = 'hi', voice = 1) {
    if (disposed || !enabled) return;
    try { playMeow(kind, voice); } catch { /* ignore */ }
  }

  function once(key, fn) {
    if (disposed || fired.has(key)) return false;
    fired.add(key);
    fn();
    return true;
  }

  function resetOnce() {
    fired.clear();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const n of activeNodes) {
      try { n.stop(); } catch { /* already stopped */ }
    }
    activeNodes.clear();
    for (const bus of [dryOut, wetOut]) {
      if (bus && ctx) {
        try {
          bus.gain.cancelScheduledValues(ctx.currentTime);
          bus.gain.setValueAtTime(0, ctx.currentTime);
          bus.disconnect();
        } catch { /* ignore */ }
      }
    }
    dryOut = null;
    wetOut = null;
  }

  return {
    get ctx() { return ctx; },
    get audioCtx() { return ctx; },
    get masterGain() { return dryOut; },
    get noiseBuf() { return noiseBuf; },
    enabled: !!enabled,
    tone,
    noise,
    chord,
    mode,
    burst,
    tick,
    crackle,
    impact,
    synth,
    fm,
    melody,
    meow,
    once,
    resetOnce,
    dispose,
  };
}

/* ───────────── 2D HTML/CSS 오버레이 루트 ───────────── */
export function createOverlayRoot(container = null) {
  const host = container || document.body;
  const el = document.createElement('div');
  el.className = 'mythic-emote-overlay';
  el.style.cssText = container
    ? 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:45;'
    : 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:45;';
  host.appendChild(el);
  return {
    el,
    dispose() {
      el.remove();
    },
  };
}

/* ───────────── 전용 컷신 무대 (Victory / Preview) ───────────── */
export function createCutsceneStage(opts = {}) {
  const world = opts.world || null;
  const scene = opts.scene || world?.scene;
  const camera = opts.camera || world?.camera;
  const renderer = opts.renderer || world?.renderer || null;
  const winner = opts.winner || null;
  const teammate = opts.teammate || null;
  const losers = Array.isArray(opts.losers) ? opts.losers.filter(Boolean) : [];
  const reducedMotion = isReducedMotion(opts.reducedMotion);
  const mode = opts.mode || (opts.meta?.isPreview ? 'preview' : 'victory');
  const len = opts.len ?? 6.0;

  const meta = {
    winnerName: opts.meta?.winnerName || 'WINNER',
    teammateName: opts.meta?.teammateName || '',
    loserNames: Array.isArray(opts.meta?.loserNames) ? opts.meta.loserNames : losers.map((_, i) => `RIVAL ${i + 1}`),
    score: opts.meta?.score || [5, 3],
    rallyMax: opts.meta?.rallyMax || 0,
    is2v2: !!opts.meta?.is2v2 || !!teammate || losers.length > 1,
    isPreview: !!opts.meta?.isPreview || mode === 'preview',
  };

  // 카메라 원복용 스냅샷
  const camSnap = camera ? {
    pos: camera.position.clone(),
    quat: camera.quaternion.clone(),
    up: camera.up.clone(),
    fov: camera.fov,
    near: camera.near,
    far: camera.far,
    zoom: camera.zoom,
  } : null;

  // 모든 컷신 캐릭터에 유연 허리 리그(bend.js) 보장 + 스냅샷
  const charSnaps = [];
  const allChars = [winner, teammate, ...losers].filter(Boolean);
  for (const c of allChars) {
    ensureBendRig(c);
    charSnaps.push([c, snapshotChar(c)]);
    c.setOpacity?.(1, 1);
    c.setTag?.(null);
    c.group.visible = true;
  }

  // 3D 무대 루트
  const stageRoot = new THREE.Group();
  stageRoot.name = `mythic-emote-stage-${opts.bgKind || 'custom'}`;
  if (scene) scene.add(stageRoot);

  // 전용 무대 표시 목록
  const showSet = new Set([stageRoot]);
  for (const c of allChars) showSet.add(c.group);

  // 배경 로드 (/smash-bg/<kind>.webp + 즉시 절차적 폴백)
  let disposed = false;
  let stageActive = false;
  const cutStageObj = {
    show: showSet,
    bg: null,
    light: opts.light || null,
  };
  const bgHandle = loadSmashBg(opts.bgKind, opts.bgFallback, (loadedTex) => {
    cutStageObj.bg = loadedTex;
    if (!world && scene && stageActive && !disposed) scene.background = loadedTex;
    if (renderer?.initTexture) renderer.initTexture(loadedTex);
  });
  cutStageObj.bg = bgHandle.tex;

  // 전용 무대 활성화 (world.cutStage 우선, 없으면 scene 직접 토글)
  let savedBg = null;
  let savedChildVis = null;
  if (world) {
    world.cutStage = cutStageObj;
  } else if (scene) {
    savedBg = scene.background;
    savedChildVis = scene.children.map((o) => [o, o.visible]);
    for (const o of scene.children) {
      o.visible = showSet.has(o) || !!o.isLight || (o.parent === scene && o.name === 'sunTarget');
    }
    scene.background = cutStageObj.bg;
  }
  stageActive = true;

  // 2D 오버레이 & 오디오
  const overlay = createOverlayRoot(opts.overlayContainer || null);
  const audio = createEmoteAudio(opts.sound !== false);
  const disposers = [];

  const ctx = {
    scene,
    camera,
    renderer,
    world,
    stage: stageRoot,
    add(obj) {
      stageRoot.add(obj);
      return obj;
    },
    showObject(obj) {
      if (!obj) return;
      showSet.add(obj);
      if (!world && obj) obj.visible = true;
    },
    setBg(texOrColor) {
      cutStageObj.bg = texOrColor;
      if (!world && scene) scene.background = texOrColor;
    },
    setLight(lightCfg) {
      cutStageObj.light = lightCfg;
    },
    get bgTex() { return cutStageObj.bg; },

    winner,
    teammate,
    losers,

    overlayEl: overlay.el,
    meta,
    winnerName: meta.winnerName,
    teammateName: meta.teammateName,
    loserNames: meta.loserNames,
    score: meta.score,
    rallyMax: meta.rallyMax,
    is2v2: meta.is2v2,
    isPreview: meta.isPreview,

    audio,
    get audioCtx() { return audio.ctx; },
    get masterGain() { return audio.masterGain; },

    reducedMotion,
    mode,
    len,

    setCam(pos, lookAt, fov = 45, roll = 0) { setCam(camera, pos, lookAt, fov, roll); },
    lerpCam(posA, lookA, posB, lookB, k, fovA = 45, fovB = 45, roll = 0) { lerpCam(camera, posA, lookA, posB, lookB, k, fovA, fovB, roll); },
    camKeys(keys, t, { drift = 0, fovOffset = 0, rollOffset = 0 } = {}) {
      const c = evalCamKeys(keys, t);
      const d = camDrift(t, drift, reducedMotion);
      setCam(camera, [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2] + d[2]], c.look, c.fov + fovOffset, c.roll + rollOffset);
    },
    shake(amp, t) { applyCamShake(camera, amp, t, reducedMotion); },
    poseChar,
    onDispose(fn) { if (typeof fn === 'function') disposers.push(fn); },
  };

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const fn of disposers) {
      try { fn(); } catch { /* ignore */ }
    }
    disposers.length = 0;

    if (world && world.cutStage === cutStageObj) {
      world.cutStage = null;
    } else if (scene && savedChildVis) {
      scene.background = savedBg;
      for (const [o, vis] of savedChildVis) o.visible = vis;
    }

    if (stageRoot.parent) stageRoot.parent.remove(stageRoot);
    disposeObject(stageRoot);
    bgHandle.dispose();

    for (const [c, snap] of charSnaps) restoreChar(c, snap);

    if (camera && camSnap) {
      camera.position.copy(camSnap.pos);
      camera.quaternion.copy(camSnap.quat);
      camera.up.copy(camSnap.up);
      camera.fov = camSnap.fov;
      camera.near = camSnap.near;
      camera.far = camSnap.far;
      camera.zoom = camSnap.zoom;
      camera.updateProjectionMatrix();
    }

    overlay.dispose();
    audio.dispose();
  }

  return { ctx, dispose };
}

/* ───────────── 광장 제자리 3D 연출 컨텍스트 (카메라·배경·2D 점유 없음) ───────────── */
export function createPlazaCtx(char, opts = {}) {
  const reducedMotion = isReducedMotion(opts.reducedMotion);
  const len = opts.len ?? 4.0;
  const snap = snapshotChar(char);
  const props = new THREE.Group();
  props.name = 'mythic-emote-plaza-props';
  if (char?.group) char.group.add(props);

  const audio = createEmoteAudio(opts.sound !== false);
  const disposers = [];
  let disposed = false;

  const ctx = {
    char,
    winner: char,
    props,
    stage: props,
    add(obj) {
      props.add(obj);
      return obj;
    },
    audio,
    get audioCtx() { return audio.ctx; },
    get masterGain() { return audio.masterGain; },
    reducedMotion,
    mode: 'plaza',
    len,
    poseChar,
    onDispose(fn) { if (typeof fn === 'function') disposers.push(fn); },
  };

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const fn of disposers) {
      try { fn(); } catch { /* ignore */ }
    }
    disposers.length = 0;
    if (props.parent) props.parent.remove(props);
    disposeObject(props);
    // 광장에서는 group.position/rotation.y는 광장 이동 시스템이 관리하므로 몸/팔/손/스케일/리그만 안전 복원
    if (char && snap) {
      char.group.scale.copy(snap.scale);
      if (char.body && snap.bodyPos) {
        char.body.position.copy(snap.bodyPos);
        char.body.rotation.copy(snap.bodyRot);
        char.body.scale.copy(snap.bodyScale);
      }
      if (char.arm && snap.armPos) {
        char.arm.position.copy(snap.armPos);
        char.arm.rotation.copy(snap.armRot);
        char.arm.visible = snap.armVis;
      }
      if (char.hands?.off && snap.offPos) {
        char.hands.off.position.copy(snap.offPos);
        char.hands.off.rotation.copy(snap.offRot);
        char.hands.off.visible = snap.offVis;
      }
      if (char.hands?.paddle) char.hands.paddle.visible = snap.padVis;
      if (char.rig && snap.rigNow) {
        char.rig.set(snap.rigNow);
        char.rig.update();
        if (char.rig.neck && snap.neckQuat) char.rig.neck.quaternion.copy(snap.neckQuat);
      }
    }
    audio.dispose();
  }

  return { ctx, dispose };
}
