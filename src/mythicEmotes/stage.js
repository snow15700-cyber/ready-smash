// 🎬 신화 감정표현(승리 포즈) 공용 컷신 런타임 & 유틸리티 (src/mythicEmotes/stage.js)
// - 각 이모트가 카메라·배경·3D 무대·캐릭터(승자/팀원/패자)·2D 오버레이·Web Audio를 100% 자유롭게 연출하도록 돕고,
//   종료 시 모든 상태(카메라·FOV·캐릭터·코트/탁구대·오버레이·오디오·GPU 리소스)를 완벽히 원복한다.
import * as THREE from 'three';
import { getAudio } from '../audio.js';
import { isShared } from '../util.js';

/* ───────────── 수학 · 이징 유틸 ───────────── */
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

export function isReducedMotion(override = null) {
  if (typeof override === 'boolean') return override;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* ───────────── 카메라 유틸 ───────────── */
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
  // 은은한 방사형 비네팅 & 빛무리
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

/* ───────────── 캐릭터 상태 저장 · 복원 · 포즈 유틸 ───────────── */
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
    rigChest: char.rig?.chest ? char.rig.chest.rotation.clone() : null,
    rigWaist: char.rig?.waist ? char.rig.waist.rotation.clone() : null,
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
  if (char.rig?.chest && snap.rigChest) char.rig.chest.rotation.copy(snap.rigChest);
  if (char.rig?.waist && snap.rigWaist) char.rig.waist.rotation.copy(snap.rigWaist);
  char.setOpacity?.(1, 1);
  char.setTag?.(null);
}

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
  }
  if (char.arm) {
    if (opts.armRot) char.arm.rotation.set(opts.armRot[0], opts.armRot[1], opts.armRot[2]);
    if (opts.armPos) char.arm.position.set(opts.armPos[0], opts.armPos[1], opts.armPos[2]);
    if (opts.hidePaddle !== undefined) char.arm.visible = !opts.hidePaddle;
  }
  if (char.hands?.off) {
    if (opts.leftHand) char.hands.off.position.set(opts.leftHand[0], opts.leftHand[1], opts.leftHand[2]);
    if (opts.hideHands !== undefined) char.hands.off.visible = !opts.hideHands;
  }
  if (char.hands?.paddle && opts.hidePaddle !== undefined) {
    char.hands.paddle.visible = !opts.hidePaddle;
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

/* ───────────── Web Audio 헬퍼 (src/audio.js 음량·음소거 동기화) ───────────── */
export function createEmoteAudio(enabled = true) {
  let ctx = null;
  let masterGain = null;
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
        masterGain = ctx.createGain();
        masterGain.gain.value = 1;
        masterGain.connect(a.master);
      }
    } catch {
      /* 브라우저 오디오 초기화 실패 시 무음 진행 */
    }
  }

  function track(node) {
    activeNodes.add(node);
    node.onended = () => activeNodes.delete(node);
    return node;
  }

  function tone({ freq = 440, freqEnd = null, type = 'sine', start = 0, dur = 0.25, gain = 0.18, attack = 0.01, detune = 0 } = {}) {
    if (disposed || !ctx || !masterGain || ctx.state !== 'running') return null;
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
    osc.connect(g).connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
    return osc;
  }

  function noise({ start = 0, dur = 0.2, gain = 0.15, filterFreq = 1800, filterType = 'bandpass', q = 1.2, attack = 0.008 } = {}) {
    if (disposed || !ctx || !masterGain || !noiseBuf || ctx.state !== 'running') return null;
    const t0 = ctx.currentTime + Math.max(0, start);
    const src = track(ctx.createBufferSource());
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t0);
    flt.Q.setValueAtTime(q, t0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt).connect(g).connect(masterGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    return src;
  }

  function chord(freqs, opts = {}) {
    const baseGain = (opts.gain ?? 0.16) / Math.max(1, Math.sqrt(freqs.length));
    return freqs.map((f, i) => tone({ ...opts, freq: f, gain: baseGain, start: (opts.start || 0) + (opts.stagger || 0) * i }));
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
    if (masterGain && ctx) {
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setValueAtTime(0, ctx.currentTime);
        masterGain.disconnect();
      } catch { /* ignore */ }
    }
    masterGain = null;
  }

  return {
    get ctx() { return ctx; },
    get audioCtx() { return ctx; },
    get masterGain() { return masterGain; },
    get noiseBuf() { return noiseBuf; },
    enabled: !!enabled,
    tone,
    noise,
    chord,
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

  // 캐릭터 스냅샷
  const charSnaps = [];
  const allChars = [winner, teammate, ...losers].filter(Boolean);
  for (const c of allChars) {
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
    // 광장에서는 group.position/rotation.y는 광장 이동 시스템이 관리하므로 몸/팔/손/스케일만 안전 복원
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
      if (char.rig?.chest && snap.rigChest) char.rig.chest.rotation.copy(snap.rigChest);
      if (char.rig?.waist && snap.rigWaist) char.rig.waist.rotation.copy(snap.rigWaist);
    }
    audio.dispose();
  }

  return { ctx, dispose };
}
