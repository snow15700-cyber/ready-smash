// 🎬 소원 달기 컷씬 (4초, 누르면 건너뛰기) — docs/dev/xmas.md 2-1
// 소원을 저장하면: ① 내 캐릭터가 두 손으로 오너먼트를 들어 올림 → ② 오너먼트가 반짝이 꼬리를 그리며 트리를 빙글 돌아 올라감
// → ③ 트리의 내 자리에 '톡' 붙고 꼭대기 별이 번쩍 + 머리 위 말풍선(내 소원) → 원래 광장으로.
// 내 화면에서만 (다른 사람은 원래대로 xwish 메시지 → 오너먼트 통통 강조). 판정·네트워크 그대로.
import * as THREE from 'three';
import { playEmoteSfx, playUI } from '../audio.js';
import { plazaApi } from '../ui/plazaAddons.js';
import { world } from '../ui/state.js';

const LEN = 4.0; // 전체 길이(초)
const LIFT = 1.15; // 들어 올린 채 이 시각에 출발
const LAND = 3.05; // 이 시각에 트리에 닿음
const N_TRAIL = 120; // 반짝이 꼬리 알갱이 수
const TRAIL_LIFE = 0.85;

let cut = null;
let bars = null;

const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function ensureBars() {
  if (bars) return bars;
  bars = document.createElement('div');
  bars.id = 'xw-cut';
  bars.className = 'hidden';
  bars.innerHTML = `<div class="xw-cut-bar top"></div><div class="xw-cut-bar bot"></div><div class="xw-cut-skip">${document.documentElement.classList.contains('quiet-m') ? '화면을 누르면 건너뛰기' : '클릭하면 건너뛰기 ▶▶'}</div>`;
  document.body.appendChild(bars);
  return bars;
}

function makeTrail(tex) {
  const pos = new Float32Array(N_TRAIL * 3).fill(-999);
  const col = new Float32Array(N_TRAIL * 3);
  const born = new Float32Array(N_TRAIL).fill(-99);
  const vel = new Float32Array(N_TRAIL * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.5, sizeAttenuation: true, map: tex, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  Object.assign(pts.userData, { noFocus: true, noCast: true, noBake: true });
  return { pts, geo, mat, pos, col, born, vel, next: 0, acc: 0 };
}

const GOLD = [new THREE.Color(0xfff1c4), new THREE.Color(0xffd36b), new THREE.Color(0xffffff), new THREE.Color(0xffb84d)];
function emit(tr, p, t, n, spread = 0.12, burst = 0) {
  for (let j = 0; j < n; j++) {
    const i = tr.next;
    tr.next = (tr.next + 1) % N_TRAIL;
    tr.pos[i * 3] = p.x + (Math.random() - 0.5) * spread;
    tr.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * spread;
    tr.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * spread;
    const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.3) * 1.4, sp = burst ? burst * (0.5 + Math.random()) : 0.25;
    tr.vel[i * 3] = Math.cos(a) * Math.cos(e) * sp;
    tr.vel[i * 3 + 1] = Math.sin(e) * sp - (burst ? 0 : 0.15);
    tr.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * sp;
    tr.born[i] = t;
  }
}
// 1초에 rate개 (화면이 느려도 꼬리 길이가 같게)
function emitRate(c, p, t, dt, rate, spread) {
  c.trail.acc += rate * dt;
  const n = Math.floor(c.trail.acc);
  if (n > 0) { c.trail.acc -= n; emit(c.trail, p, t, Math.min(n, 30), spread); }
}
function tickTrail(tr, t, dt) {
  for (let i = 0; i < N_TRAIL; i++) {
    const age = t - tr.born[i];
    const c = GOLD[i % GOLD.length];
    if (age < 0 || age > TRAIL_LIFE) {
      tr.pos[i * 3 + 1] = -999;
      continue;
    }
    tr.pos[i * 3] += tr.vel[i * 3] * dt;
    tr.pos[i * 3 + 1] += tr.vel[i * 3 + 1] * dt;
    tr.pos[i * 3 + 2] += tr.vel[i * 3 + 2] * dt;
    const k = (1 - age / TRAIL_LIFE) * (0.6 + 0.4 * Math.abs(Math.sin(age * 25 + i))); // 반짝반짝
    tr.col[i * 3] = c.r * k;
    tr.col[i * 3 + 1] = c.g * k;
    tr.col[i * 3 + 2] = c.b * k;
  }
  tr.geo.attributes.position.needsUpdate = true;
  tr.geo.attributes.color.needsUpdate = true;
}

// 손 사이(머리 위) 월드 좌표
const _hand = new THREE.Vector3();
function handPoint(ch, out) {
  if (!ch) return null;
  ch.group.updateMatrixWorld(true);
  return ch.group.localToWorld(out.set(0, 1.66, -0.1));
}

export const wishCutPlaying = () => !!cut;
// 컷씬 카메라 (광장 콘센트 camera() → plazaWinCam.js가 매 프레임 setFocus, 그동안 걷기 입력 멈춤). 끝나면 null → 3인칭으로 돌아감
export const wishCutCam = () => cut?.cam || null;

// 시작: tree = world.plaza.xmasTree, wish = 저장된 소원, center = [트리 x, z], dir = 트리 → 나 방향 단위 벡터 [x, z], onEnd = 끝나면
export function playWishCut({ tree, wish, center, dir, onEnd }) {
  if (cut) finish();
  const view = plazaApi.view;
  const myId = plazaApi.myId?.();
  const target = tree?.slotWorld?.(wish.id);
  if (!view || !tree || !target) { onEnd?.(); return false; }

  const holder = world.scene || tree.group.parent;
  const orn = tree.makeOrnament(wish.ornament);
  orn.scale.setScalar(0.001);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tree.softTex(), color: 0xffe6a8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glow.scale.setScalar(1.3);
  Object.assign(glow.userData, { noFocus: true, noBake: true });
  orn.add(glow);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tree.softTex(), color: 0xfff4d0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  Object.assign(flash.userData, { noFocus: true, noBake: true });
  flash.position.copy(target);
  const trail = makeTrail(tree.softTex());
  holder.add(orn, flash, trail.pts);

  // 출발점(손 위)과 트리 기준 원통 좌표
  const ch = view.charOf?.(myId);
  const start = handPoint(ch, new THREE.Vector3()) || new THREE.Vector3(center[0] + dir[0] * 4.45, 1.7, center[1] + dir[1] * 4.45);
  const polar = (p) => ({ a: Math.atan2(p.z - center[1], p.x - center[0]), r: Math.hypot(p.x - center[0], p.z - center[1]), y: p.y });
  const P0 = polar(start), PT = polar(target);
  let sweep = (PT.a - P0.a) % (Math.PI * 2);
  if (sweep < 0) sweep += Math.PI * 2;
  sweep += Math.PI * 2; // 한 바퀴 더 빙글

  // 카메라: 내 뒤 낮은 곳에서 트리를 올려다봄 → 날아가는 동안 조금 물러나며 위로
  const ux = dir[0], uz = dir[1];
  const rx = -uz, rz = ux;
  const camA = {
    pos: [center[0] + ux * 8.1 + rx * 1.0, 1.45, center[1] + uz * 8.1 + rz * 1.0],
    look: [center[0], 3.5, center[1]],
    rate: 3.2,
  };
  const camB = {
    pos: [center[0] + ux * 15.5 - rx * 2.2, 3.6, center[1] + uz * 15.5 - rz * 2.2],
    look: [center[0], 6.2, center[1]],
    rate: 1.1,
  };
  if (myId) view.emote(myId, 'xmas_wish');

  ensureBars().classList.remove('hidden');
  document.body.classList.add('xw-cutting');
  requestAnimationFrame(() => bars.classList.add('on'));

  const skip = (e) => {
    if (e.type === 'keydown' && (e.repeat || e.key === 'Tab')) return;
    e.preventDefault?.();
    e.stopPropagation?.();
    finish();
  };
  window.addEventListener('pointerdown', skip, true);
  window.addEventListener('keydown', skip, true);

  cut = {
    t0: performance.now() / 1000, last: 0, phase: 0, tree, wish, view, myId, onEnd,
    cam: camA, orn, glow, flash, trail, holder, center, start, P0, PT, sweep, target, camB, skip, landed: false,
  };
  return true;
}

function land(c) {
  if (c.landed) return;
  c.landed = true;
  c.orn.visible = false;
  c.tree.releasePulse?.(); // 진짜 오너먼트가 그 자리에 통통
  c.tree.burstFirework?.(1.6); // 꼭대기 별 번쩍 + 별가루
  playUI('legend');
  playEmoteSfx('tada');
  if (c.myId && c.wish.text) c.view.say(c.myId, `🎄 ${c.wish.text}`);
}

function finish() {
  const c = cut;
  if (!c) return;
  cut = null;
  land(c);
  window.removeEventListener('pointerdown', c.skip, true);
  window.removeEventListener('keydown', c.skip, true);
  c.holder.remove(c.orn, c.flash, c.trail.pts);
  c.trail.geo.dispose();
  c.trail.mat.dispose();
  c.glow.material.dispose();
  c.flash.material.dispose();
  document.body.classList.remove('xw-cutting');
  bars?.classList.remove('on');
  setTimeout(() => { if (!cut) bars?.classList.add('hidden'); }, 260);
  c.onEnd?.();
}

// 광장 매 프레임 (xmas/wishes.js 콘센트 frame) — 광장이 안 보이면 stopWishCut()
export function tickWishCut() {
  const c = cut;
  if (!c) return;
  const t = performance.now() / 1000 - c.t0;
  const dt = Math.min(0.1, Math.max(0, t - c.last));
  c.last = t;
  if (t >= LEN) { finish(); return; }

  const p = new THREE.Vector3();
  if (t < LIFT) {
    // ① 손 사이에서 쏙 커지며 들림
    const k = clamp01((t - 0.35) / 0.4);
    handPoint(c.view.charOf?.(c.myId), _hand) && c.start.copy(_hand);
    p.copy(c.start);
    c.orn.scale.setScalar(Math.max(0.001, 1.15 * (k < 1 ? 1 - (1 - k) ** 3 : 1)));
    c.glow.material.opacity = 0.4 + 0.25 * Math.sin(t * 8);
    if (k > 0.5) emitRate(c, p, t, dt, 14, 0.35);
  } else if (t < LAND) {
    // ② 트리를 빙글 돌며 위로 → 내 자리로 내려앉음
    if (c.phase === 0) { c.phase = 1; c.cam = c.camB; playEmoteSfx('launch'); playEmoteSfx('whirl'); }
    const u = ease((t - LIFT) / (LAND - LIFT));
    const a = c.P0.a + c.sweep * u;
    const r = c.P0.r + (c.PT.r - c.P0.r) * u + Math.sin(Math.PI * u) * 1.2;
    const yLine = c.P0.y + (c.PT.y - c.P0.y) * u;
    const y = yLine + Math.sin(Math.PI * Math.min(1, u * 1.15)) * Math.max(1.5, 11.6 - yLine) * 0.75;
    p.set(c.center[0] + Math.cos(a) * r, y, c.center[1] + Math.sin(a) * r);
    c.orn.scale.setScalar(1.15 + 0.35 * Math.sin(Math.PI * u) - 0.15 * u); // 날아가는 동안 잘 보이게 조금 커졌다가 제자리 크기로
    c.orn.rotation.y += dt * 6;
    c.glow.material.opacity = 0.65;
    emitRate(c, p, t, dt, 110, 0.18);
  } else {
    // ③ 붙음: 번쩍 + 별가루
    if (!c.landed) {
      land(c);
      emit(c.trail, c.target, t, 40, 0.1, 2.2);
    }
    p.copy(c.target);
    const f = (t - LAND) / 0.6;
    c.flash.material.opacity = f < 1 ? (1 - f) * 0.95 : 0;
    c.flash.scale.setScalar(0.6 + f * 3.2);
  }
  c.orn.position.copy(p);
  tickTrail(c.trail, t, dt);
}

export function stopWishCut() {
  if (cut) finish();
}
