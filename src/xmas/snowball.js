// ❄️ 광장 눈싸움 (docs/dev/xmas.md 3단계)
// - 광장 하단 '❄️ 눈싸움' 토글 버튼 → 바닥이나 다른 사람 클릭 시 눈덩이 포물선 투척
// - 광장 채널로 { k: 'snow', from, to, t } 1회만 전송 (경기 중 미전송 · 쿨타임 1.5초)
// - 닿으면 작은 눈가루 파티클 + 맞은 캐릭터 잠깐 움찔(0.35초)
// - 노트북 저사양: 공유 SphereGeometry 1개 · 단일 Points 눈가루 풀 · castShadow = false
import * as THREE from 'three';
import { SEASON_XMAS } from './flag.js';
import { PLAZA } from '../arena-plaza.js';
import { playUI } from '../audio.js';
import { dotTex } from '../arena-kit.js';
import { watchIcons } from '../emojiIcons.js';
import { hud } from '../ui/hud.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { world } from '../ui/state.js';
import { volume } from '../volume.js';

const COOLDOWN_MS = 1500;
const MAX_RANGE = 16; // 최대 투척 거리(m)
const HIT_RADIUS = 0.88; // 피격 판정 반경(m)
const FLINCH_DUR = 0.35; // 움찔 시간(초)
const MAX_BALLS = 24;
const MAX_PUFFS = 120;

let mode = false;
let lastThrow = 0;
let btnEl = null;
let pickerAdded = false;
let grp = null;
let ballGeo = null;
let ballMat = null;
let puffPts = null;
let puffPos = null;
const balls = []; // { mesh, from: Vec3, to: Vec3, arc, t0, dur, sender }
const puffs = []; // { x, y, z, vx, vy, vz, t0, dur }
const flinch = new Map(); // id → { until, dirX, dirZ }
const remoteCd = new Map(); // senderId → lastMs

// 가벼운 눈덩이 '퍽/휙' 합성음 (volume.js 연동)
let sfxCtx = null;
function playSnowSfx(kind) {
  const v = volume();
  if (v <= 0) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!sfxCtx) sfxCtx = new AC();
    if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
    if (sfxCtx.state !== 'running') return;
    const t = sfxCtx.currentTime;
    const g = sfxCtx.createGain();
    g.connect(sfxCtx.destination);
    if (kind === 'throw') {
      const o = sfxCtx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(320, t);
      o.frequency.exponentialRampToValueAtTime(640, t + 0.08);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09 * v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g);
      o.start(t);
      o.stop(t + 0.1);
    } else {
      // 눈덩이 닿는 폭신한 '퍽' (짧은 노이즈 버스트 + 부드러운 저음)
      const len = Math.floor(sfxCtx.sampleRate * 0.12);
      const buf = sfxCtx.createBuffer(1, len, sfxCtx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = sfxCtx.createBufferSource();
      src.buffer = buf;
      const flt = sfxCtx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = kind === 'hit' ? 1100 : 850;
      flt.Q.value = 0.9;
      g.gain.setValueAtTime((kind === 'hit' ? 0.24 : 0.14) * v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      src.connect(flt).connect(g);
      src.start(t);
    }
  } catch { /* 무시 */ }
}

function ensureScene() {
  if (grp || !plazaApi.view?.root) return;
  grp = new THREE.Group();
  grp.name = 'xmas-snowballs';
  grp.userData.noCast = true;
  ballGeo = new THREE.SphereGeometry(0.115, 8, 6);
  ballMat = new THREE.MeshLambertMaterial({ color: 0xf7fbff, emissive: 0xcbe0f5, emissiveIntensity: 0.12 });

  // 눈가루 파티클 풀 (단일 Points, 드로우콜 1회)
  puffPos = new Float32Array(MAX_PUFFS * 3);
  puffPos.fill(-999);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  puffPts = new THREE.Points(pg, new THREE.PointsMaterial({
    size: 0.18,
    sizeAttenuation: true,
    map: dotTex(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  }));
  puffPts.frustumCulled = false;
  puffPts.visible = false;
  puffPts.userData.noCast = true;
  puffPts.userData.noFocus = true;
  grp.add(puffPts);
  plazaApi.view.root.add(grp);
}

function spawnPuff(x, y, z, count = 12) {
  const now = performance.now() / 1000;
  for (let i = 0; i < count; i++) {
    if (puffs.length >= MAX_PUFFS) puffs.shift();
    const a = Math.random() * Math.PI * 2;
    const sp = 0.8 + Math.random() * 2.1;
    puffs.push({
      x, y, z,
      vx: Math.cos(a) * sp,
      vy: 1.0 + Math.random() * 2.2,
      vz: Math.sin(a) * sp,
      t0: now,
      dur: 0.36 + Math.random() * 0.22,
    });
  }
}

function spawnSnowball(fromXZ, toXZ, senderId, targetY = null) {
  ensureScene();
  if (!grp) return;
  if (balls.length >= MAX_BALLS) {
    const old = balls.shift();
    grp.remove(old.mesh);
  }
  const fy = (PLAZA.heightAt?.(fromXZ[0], fromXZ[1]) || 0) + 1.05;
  const ty = targetY != null ? targetY : (PLAZA.heightAt?.(toXZ[0], toXZ[1]) || 0) + 0.15;
  const dist = Math.hypot(toXZ[0] - fromXZ[0], toXZ[1] - fromXZ[1]);
  const dur = Math.max(0.26, Math.min(0.95, dist / 13.5));
  const arc = 0.55 + dist * 0.12;
  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData.noCast = true;
  mesh.position.set(fromXZ[0], fy, fromXZ[1]);
  grp.add(mesh);

  // 던지는 사람 방향 잠깐 돌리기
  const f = plazaApi.view?.figs?.get(senderId);
  if (f && dist > 0.2) {
    f.yaw = Math.atan2(-(toXZ[0] - fromXZ[0]), -(toXZ[1] - fromXZ[1]));
  }
  balls.push({
    mesh,
    from: new THREE.Vector3(fromXZ[0], fy, fromXZ[1]),
    to: new THREE.Vector3(toXZ[0], ty, toXZ[1]),
    arc,
    t0: performance.now() / 1000,
    dur,
    sender: senderId,
  });
}

function throwAt(targetXZ, targetId = null) {
  const nowMs = performance.now();
  if (nowMs - lastThrow < COOLDOWN_MS) return;
  const myPos = plazaApi.pos?.();
  if (!myPos) return;
  lastThrow = nowMs;

  let tx = targetXZ[0], tz = targetXZ[1];
  const dx = tx - myPos[0], dz = tz - myPos[1];
  const dist = Math.hypot(dx, dz);
  if (dist > MAX_RANGE) {
    tx = myPos[0] + (dx / dist) * MAX_RANGE;
    tz = myPos[1] + (dz / dist) * MAX_RANGE;
    targetId = null;
  }
  const ty = targetId
    ? (PLAZA.heightAt?.(tx, tz) || 0) + 0.95
    : (PLAZA.heightAt?.(tx, tz) || 0) + 0.15;

  const from = [+myPos[0].toFixed(2), +myPos[1].toFixed(2)];
  const to = [+tx.toFixed(2), +tz.toFixed(2)];
  spawnSnowball(from, to, plazaApi.myId(), ty);
  playSnowSfx('throw');
  plazaApi.send?.({ k: 'snow', from, to, t: Date.now() });
}

function setMode(on) {
  mode = !!on;
  if (btnEl) {
    btnEl.classList.toggle('on', mode);
    btnEl.innerHTML = mode
      ? `<span data-emoji>❄️</span> 던질 곳 클릭!`
      : `<span data-emoji>❄️</span> 눈싸움`;
  }
  document.documentElement.classList.toggle('xmas-snow-aim', mode);
}

function mountButton() {
  if (btnEl) return;
  const say = document.getElementById('btn-say');
  const chat = say?.parentElement;
  if (!say || !chat) return;
  // 💬 채팅 옆에 나란히 배치
  let row = chat.querySelector('.pz-chat-row');
  if (!row) {
    row = document.createElement('div');
    row.className = 'pz-chat-row';
    chat.insertBefore(row, say);
    row.appendChild(say);
  }
  const btn = document.createElement('button');
  btn.id = 'btn-xmas-snow';
  btn.type = 'button';
  btn.className = 'pz-xmas-snow';
  btn.innerHTML = `<span data-emoji>❄️</span> 눈싸움`;
  btn.title = '눈싸움 모드 켜기/끄기 (켜고 바닥이나 친구를 클릭!)';
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    playUI('click');
    setMode(!mode);
    if (mode) hud.toast('❄️ 바닥이나 친구를 눌러 눈덩이를 던져 보세요! (ESC 종료)', 2200);
    btn.blur();
  });
  row.appendChild(btn);
  btnEl = btn;
  watchIcons(btn);
}

// 눈싸움 모드일 때만 바닥/사람 클릭을 가로채 눈덩이 투척
const pBox = new THREE.Box3();
const hitP = new THREE.Vector3();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function addSnowPicker() {
  if (pickerAdded || !plazaApi.view?.addPicker) return;
  pickerAdded = true;
  plazaApi.view.addPicker((ray) => {
    if (!mode) return null;
    // 1) 다른 사람 캐릭터 먼저 체크
    let bestId = null, bestPos = null, bestD = Infinity;
    for (const [id, f] of plazaApi.view.figs) {
      if (f.me || !f.c.group.visible) continue;
      const gp = f.c.group.position;
      pBox.min.set(gp.x - 0.45, gp.y, gp.z - 0.45);
      pBox.max.set(gp.x + 0.45, gp.y + 1.9, gp.z + 0.45);
      if (ray.intersectBox(pBox, hitP)) {
        const d = hitP.distanceTo(ray.origin);
        if (d < bestD) { bestD = d; bestId = id; bestPos = [gp.x, gp.z]; }
      }
    }
    if (bestPos) {
      return { d: 0.001, click: () => throwAt(bestPos, bestId) };
    }
    // 2) 바닥 평면 체크 (y = 현재 내 바닥 높이 기준)
    const myP = plazaApi.pos?.() || [0, 0];
    groundPlane.constant = -(PLAZA.heightAt?.(myP[0], myP[1]) || 0);
    if (ray.intersectPlane(groundPlane, hitP)) {
      const target = [hitP.x, hitP.z];
      return { d: 0.002, click: () => throwAt(target, null) };
    }
    return null;
  });
}

function cleanPt(v) {
  if (!Array.isArray(v) || v.length < 2) return null;
  const x = Number(v[0]), z = Number(v[1]);
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (Math.abs(x) > 55 || Math.abs(z) > 75) return null;
  return [x, z];
}

function onMsg(m, who) {
  if (!who?.id) return;
  const now = performance.now();
  if (now - (remoteCd.get(who.id) || 0) < 900) return; // 과도한 연속 전송 방지
  const from = cleanPt(m.from), to = cleanPt(m.to);
  if (!from || !to) return;
  if (Math.hypot(to[0] - from[0], to[1] - from[1]) > MAX_RANGE + 2) return;
  remoteCd.set(who.id, now);
  // 목표 근처에 사람이 있으면 가슴 높이로, 아니면 바닥으로
  let ty = null;
  for (const [id, f] of plazaApi.view?.figs || []) {
    if (id === who.id || !f.c.group.visible) continue;
    const gp = f.c.group.position;
    if (Math.hypot(gp.x - to[0], gp.z - to[1]) < 1.0) { ty = gp.y + 0.95; break; }
  }
  spawnSnowball(from, to, who.id, ty);
}

function frame() {
  if (!btnEl) mountButton();
  if (!pickerAdded) addSnowPicker();

  const now = performance.now() / 1000;
  // 1) 날아가는 눈덩이 갱신
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    const k = (now - b.t0) / b.dur;
    if (k >= 1) {
      grp?.remove(b.mesh);
      balls.splice(i, 1);
      // 착탄 눈가루 + 맞은 캐릭터 움찔 판정
      let hitSomeone = false;
      const figs = plazaApi.view?.figs;
      if (figs) {
        for (const [id, f] of figs) {
          if (id === b.sender || !f.c.group.visible) continue;
          const gp = f.c.group.position;
          const d = Math.hypot(gp.x - b.to.x, gp.z - b.to.z);
          if (d < HIT_RADIUS) {
            hitSomeone = true;
            const dx = b.to.x - b.from.x, dz = b.to.z - b.from.z;
            const L = Math.hypot(dx, dz) || 1;
            flinch.set(id, { t0: now, until: now + FLINCH_DUR, dx: dx / L, dz: dz / L });
            spawnPuff(gp.x, gp.y + 0.95, gp.z, 14);
          }
        }
      }
      if (!hitSomeone) spawnPuff(b.to.x, b.to.y + 0.08, b.to.z, 10);
      playSnowSfx(hitSomeone ? 'hit' : 'land');
      continue;
    }
    b.mesh.position.lerpVectors(b.from, b.to, k);
    b.mesh.position.y += 4 * b.arc * k * (1 - k);
  }

  // 2) 눈가루 파티클 갱신
  if (puffPts) {
    let alive = 0;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      const e = now - p.t0;
      if (e >= p.dur) { puffs.splice(i, 1); continue; }
      const x = p.x + p.vx * e;
      const y = p.y + p.vy * e - 3.6 * e * e;
      const z = p.z + p.vz * e;
      puffPos[alive * 3] = x;
      puffPos[alive * 3 + 1] = y;
      puffPos[alive * 3 + 2] = z;
      alive++;
    }
    puffPts.visible = alive > 0;
    if (alive > 0) {
      for (let i = alive; i < MAX_PUFFS; i++) puffPos[i * 3 + 1] = -999;
      puffPts.geometry.attributes.position.needsUpdate = true;
    }
  }

  // 3) 맞은 캐릭터 잠깐 움찔 (0.35초 — view.update 직후에 적용되어 끝나면 자동 원복)
  const figs = plazaApi.view?.figs;
  if (figs && flinch.size) {
    for (const [id, fl] of flinch) {
      if (now >= fl.until) { flinch.delete(id); continue; }
      const f = figs.get(id);
      if (!f) { flinch.delete(id); continue; }
      const p = (now - fl.t0) / FLINCH_DUR; // 0 → 1
      const env = Math.sin(p * Math.PI); // 0 → 1 → 0
      const shake = Math.sin(p * Math.PI * 5) * 0.24 * env;
      f.c.body.rotation.x += 0.28 * env;
      f.c.body.rotation.z += shake;
      f.c.body.position.y += 0.08 * env;
    }
  }

  // 4) 쿨타임 시각 표시
  if (btnEl && mode) {
    const rem = Math.max(0, COOLDOWN_MS - (performance.now() - lastThrow));
    btnEl.classList.toggle('cooling', rem > 50);
  }
}

function hidden() {
  if (mode) setMode(false);
}

if (SEASON_XMAS) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mode) setMode(false);
  });

  registerAddon({
    id: 'xmas_snowball',
    msgKind: 'snow',
    onMsg,
    frame,
    hidden,
  });
}

export const xmasSnowDebug = SEASON_XMAS ? {
  get mode() { return mode; },
  setMode,
  throwAt,
  get activeBalls() { return balls.length; },
  get flinching() { return [...flinch.keys()]; },
} : null;
