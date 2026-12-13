// ❄️ 광장 눈싸움 (docs/dev/xmas.md 3단계)
// - 광장 하단 '❄️ 눈싸움' 토글 버튼 → 바닥이나 다른 사람 클릭 시 눈덩이 포물선 투척
// - 광장 채널로 { k: 'snow', from, to, t } 1회만 전송 (경기 중 미전송 · 쿨타임 1.5초)
// - 닿으면 작은 눈가루 파티클 + 맞은 캐릭터 잠깐 움찔(0.35초)
// - 노트북 저사양: 공유 SphereGeometry 1개 · 단일 Points 눈가루 풀 · castShadow = false
// - 12/13 '더 재밌게' 1단계 (test-fps FPS 시안의 차지 샷·차지 줌을 옮김, xmas.md 3단계 ①-2):
//   꾹 눌러 모으기(최대 CHARGE_S초) → 손의 눈덩이가 커지고 '웅—' 모이는 소리, 꽉 차면 '딩' → 떼면 던짐.
//   모을수록 크고·멀리·넓게 맞음. 누른 채 움직이면 바닥 조준 원이 따라감(화면은 안 돎).
//   모으는 동안 화면이 살짝 당겨지고(view.setZoom) 가장자리가 어두워짐. 보내는 메시지는 던질 때 1번 그대로 + 세기 p(0~1)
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
import { photoDebug } from '../ui/photoCam.js'; // 📸 사진 망원 줌 중엔 눈싸움 줌을 건드리지 않음

const COOLDOWN_MS = 1500;
const MAX_RANGE = 16; // 최대 투척 거리(m) — 안 모았을 때
const HIT_RADIUS = 0.88; // 피격 판정 반경(m) — 안 모았을 때
// ⭐ 모아 던지기 숫자 (여기만 바꾸면 됨). p = 모은 정도 0~1
const CHARGE_S = 1.5; // 꽉 차는 데 걸리는 시간(초)
const TAP_S = 0.12; // 이보다 짧게 누르면 안 모은 작은 눈덩이 (p = 0)
const FULL = { size: 3.2, range: 24, hit: 1.7, slow: 1.35 }; // 꽉 찼을 때: 눈덩이 크기 배수 · 거리(m) · 맞는 반경(m) · 날아가는 시간 배수
const ZOOM_MAX = 0.32; // 모으는 동안 당겨지는 정도 (화각 1 → 1.32배 좁게)
const VIGNETTE = 0.6; // 모으는 동안 가장자리 어둡게 (꽉 찼을 때 진하기)
const rangeOf = (p) => MAX_RANGE + (FULL.range - MAX_RANGE) * p;
const hitOf = (p) => HIT_RADIUS + (FULL.hit - HIT_RADIUS) * p;
const sizeOf = (p) => 1 + (FULL.size - 1) * p;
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
// 모으기: { t0: 누른 때(초), cx, cy: 지금 커서, full: '딩' 울렸나 } | null
let charge = null;
let aimPt = null; // 조준 원이 가리키는 { xz, id } (마우스 위치)
let aimRing = null, handBall = null, vigEl = null, zoomNow = 1;
const pElapsed = (now) => Math.max(0, now - Math.max(charge.t0, (lastThrow + COOLDOWN_MS) / 1000)); // 쿨타임 중에 누르면 끝난 뒤부터 모임
const pOf = (now) => { const e = pElapsed(now); return e < TAP_S ? 0 : Math.min(1, (e - TAP_S) / (CHARGE_S - TAP_S)); };

// 가벼운 눈덩이 '퍽/휙' 합성음 (volume.js 연동)
let sfxCtx = null;
function playSnowSfx(kind, p = 0) {
  const v = volume();
  if (v <= 0) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!sfxCtx) sfxCtx = new AC();
    if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
    if (sfxCtx.state !== 'running' || kind === 'none') return; // 'none' = 소리 준비만
    const t = sfxCtx.currentTime;
    const g = sfxCtx.createGain();
    g.connect(sfxCtx.destination);
    if (kind === 'throw') {
      const o = sfxCtx.createOscillator();
      o.type = 'sine';
      // 모을수록 낮고 길고 크게 '휘익—'
      const len = 0.09 + 0.22 * p;
      o.frequency.setValueAtTime(320 - 170 * p, t);
      o.frequency.exponentialRampToValueAtTime(640 - 280 * p, t + len * 0.85);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime((0.09 + 0.09 * p) * v, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      o.connect(g);
      o.start(t);
      o.stop(t + len + 0.02);
    } else if (kind === 'ding') {
      // 꽉 참 '딩' (맑은 종 두 겹)
      for (const [f, a] of [[1320, 0.11], [1980, 0.05]]) {
        const o = sfxCtx.createOscillator(), gg = sfxCtx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        gg.gain.setValueAtTime(a * v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        o.connect(gg).connect(g); o.start(t); o.stop(t + 0.52);
      }
      g.gain.value = 1;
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
// 모이는 소리 '웅—' (누르는 동안 음이 올라감): start → set(p) → stop
let hum = null;
function humStart() {
  const v = volume();
  if (v <= 0 || !sfxCtx || sfxCtx.state !== 'running' || hum) return;
  try {
    const t = sfxCtx.currentTime;
    const o = sfxCtx.createOscillator(), o2 = sfxCtx.createOscillator(), g = sfxCtx.createGain();
    o.type = 'triangle'; o2.type = 'sine';
    o.frequency.value = 200; o2.frequency.value = 300;
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.035 * v, t + 0.12);
    o.connect(g); o2.connect(g); g.connect(sfxCtx.destination);
    o.start(t); o2.start(t);
    hum = { o, o2, g };
  } catch { hum = null; }
}
function humSet(p, now) {
  if (!hum) return;
  const t = sfxCtx.currentTime, f = 200 + 330 * p + (p >= 1 ? Math.sin(now * 18) * 6 : 0); // 꽉 차면 살짝 떨림
  hum.o.frequency.setTargetAtTime(f, t, 0.05);
  hum.o2.frequency.setTargetAtTime(f * 1.5, t, 0.05);
}
function humStop() {
  if (!hum) return;
  const { o, o2, g } = hum, t = sfxCtx.currentTime;
  hum = null;
  try { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.03); o.stop(t + 0.15); o2.stop(t + 0.15); } catch { /* 무시 */ }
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
  // 조준 원 (바닥에 눕힌 고리) · 손에 든 눈덩이 (모으는 동안 커짐)
  aimRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  aimRing.rotation.x = -Math.PI / 2;
  aimRing.visible = false;
  aimRing.renderOrder = 5;
  aimRing.userData.noCast = true;
  handBall = new THREE.Mesh(ballGeo, ballMat);
  handBall.visible = false;
  handBall.userData.noCast = true;
  grp.add(aimRing, handBall);
  plazaApi.view.root.add(grp);
  vigEl = document.createElement('div');
  vigEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;opacity:0;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 38%, rgba(8,18,40,0.95) 100%);';
  document.body.appendChild(vigEl);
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

function spawnSnowball(fromXZ, toXZ, senderId, targetY = null, p = 0) {
  ensureScene();
  if (!grp) return;
  if (balls.length >= MAX_BALLS) {
    const old = balls.shift();
    grp.remove(old.mesh);
  }
  const fy = (PLAZA.heightAt?.(fromXZ[0], fromXZ[1]) || 0) + 1.05;
  const ty = targetY != null ? targetY : (PLAZA.heightAt?.(toXZ[0], toXZ[1]) || 0) + 0.15;
  const dist = Math.hypot(toXZ[0] - fromXZ[0], toXZ[1] - fromXZ[1]);
  const dur = Math.max(0.26, Math.min(1.25, dist / 13.5)) * (1 + (FULL.slow - 1) * p); // 큰 눈덩이는 조금 느리게
  const arc = (0.55 + dist * 0.12) * (1 + 0.25 * p);
  const mesh = new THREE.Mesh(ballGeo, ballMat);
  mesh.scale.setScalar(sizeOf(p));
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
    p,
  });
}

function throwAt(targetXZ, targetId = null, p = 0) {
  const nowMs = performance.now();
  if (nowMs - lastThrow < COOLDOWN_MS) return;
  p = Math.round(Math.max(0, Math.min(1, p)) * 100) / 100;
  const MAX = rangeOf(p);
  const myPos = plazaApi.pos?.();
  if (!myPos) return;
  lastThrow = nowMs;

  let tx = targetXZ[0], tz = targetXZ[1];
  const dx = tx - myPos[0], dz = tz - myPos[1];
  const dist = Math.hypot(dx, dz);
  if (dist > MAX) {
    tx = myPos[0] + (dx / dist) * MAX;
    tz = myPos[1] + (dz / dist) * MAX;
    targetId = null;
  }
  const ty = targetId
    ? (PLAZA.heightAt?.(tx, tz) || 0) + 0.95
    : (PLAZA.heightAt?.(tx, tz) || 0) + 0.15;

  const from = [+myPos[0].toFixed(2), +myPos[1].toFixed(2)];
  const to = [+tx.toFixed(2), +tz.toFixed(2)];
  spawnSnowball(from, to, plazaApi.myId(), ty, p);
  playSnowSfx('throw', p);
  plazaApi.send?.({ k: 'snow', from, to, t: Date.now(), ...(p ? { p } : {}) });
}

function setMode(on) {
  mode = !!on;
  if (!mode) cancelCharge();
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
    if (mode) hud.toast('❄️ 바닥이나 친구를 눌러 던져요 · 꾹 누르면 크게 모아서 멀리! (ESC 종료)', 2600);
    btn.blur();
  });
  row.appendChild(btn);
  btnEl = btn;
  watchIcons(btn);
}

// 눈싸움 모드: 왼쪽 버튼(손가락) 누르기 = 모으기 시작 · 떼기 = 던지기 (view.setGrab — 그동안 걷기·화면 돌리기 안 함)
const pBox = new THREE.Box3();
const hitP = new THREE.Vector3();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(), invRoot = new THREE.Matrix4();

// 화면 좌표 → 던질 곳 { xz, id } (사람 먼저, 아니면 내 바닥 높이 평면)
function pickTarget(cx, cy) {
  const view = plazaApi.view, cv = world.renderer?.domElement;
  if (!view?.root || !cv) return null;
  const r = cv.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  rc.setFromCamera(ndc, world.camera);
  const ray = rc.ray.clone().applyMatrix4(invRoot.copy(view.root.matrixWorld).invert()); // 경기장 거품에서 광장이 돌아가 있어도
  let bestId = null, bestPos = null, bestD = Infinity;
  for (const [id, f] of view.figs) {
    if (f.me || !f.c.group.visible) continue;
    const gp = f.c.group.position;
    pBox.min.set(gp.x - 0.45, gp.y, gp.z - 0.45);
    pBox.max.set(gp.x + 0.45, gp.y + 1.9, gp.z + 0.45);
    if (ray.intersectBox(pBox, hitP)) {
      const d = hitP.distanceTo(ray.origin);
      if (d < bestD) { bestD = d; bestId = id; bestPos = [gp.x, gp.z]; }
    }
  }
  if (bestPos) return { xz: bestPos, id: bestId };
  const myP = plazaApi.pos?.() || [0, 0];
  groundPlane.constant = -(PLAZA.heightAt?.(myP[0], myP[1]) || 0);
  if (ray.intersectPlane(groundPlane, hitP)) return { xz: [hitP.x, hitP.z], id: null };
  return null;
}
function cancelCharge() {
  if (!charge) return;
  charge = null;
  humStop();
}
function addGrab() {
  if (pickerAdded || !plazaApi.view?.setGrab) return;
  pickerAdded = true;
  plazaApi.view.setGrab({
    down(e) {
      if (!mode) return false;
      ensureScene();
      charge = { t0: performance.now() / 1000, cx: e.clientX, cy: e.clientY, full: false };
      aimPt = pickTarget(e.clientX, e.clientY);
      playSnowSfx('none'); // 소리 준비 (첫 누름에 AudioContext 깨우기)
      humStart();
      return true;
    },
    up(e) {
      if (!charge) return;
      const p = pOf(performance.now() / 1000);
      const tg = pickTarget(e.clientX, e.clientY) || aimPt;
      cancelCharge();
      if (tg) throwAt(tg.xz, tg.id, p);
    },
    cancel: cancelCharge,
  });
  // 커서 따라 조준 원 (누르고 있을 때도 — 그때는 화면이 안 돎)
  world.renderer.domElement.addEventListener('pointermove', (e) => {
    if (!mode) return;
    if (charge) { charge.cx = e.clientX; charge.cy = e.clientY; }
    aimPt = pickTarget(e.clientX, e.clientY);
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
  const p = Math.max(0, Math.min(1, Number(m.p) || 0)); // 모은 정도 (믿지 않고 0~1로)
  if (Math.hypot(to[0] - from[0], to[1] - from[1]) > rangeOf(p) + 2) return;
  remoteCd.set(who.id, now);
  // 목표 근처에 사람이 있으면 가슴 높이로, 아니면 바닥으로
  let ty = null;
  for (const [id, f] of plazaApi.view?.figs || []) {
    if (id === who.id || !f.c.group.visible) continue;
    const gp = f.c.group.position;
    if (Math.hypot(gp.x - to[0], gp.z - to[1]) < 1.0) { ty = gp.y + 0.95; break; }
  }
  spawnSnowball(from, to, who.id, ty, p);
}

// 모으는 동안: 손의 눈덩이·조준 원·줌·가장자리·소리 (매 프레임, view.update 뒤)
const ease = (x) => 1 - (1 - x) * (1 - x);
function chargeFrame() {
  const view = plazaApi.view;
  if (!view || !grp) return;
  const now = performance.now() / 1000;
  if (charge && (!mode || !view.canInput?.())) cancelCharge();
  const p = charge ? pOf(now) : 0;
  if (charge) {
    humSet(p, now);
    if (p >= 1 && !charge.full) { charge.full = true; playSnowSfx('ding'); }
  }
  // 조준 원: 눈싸움 모드면 커서 자리(던질 수 있는 거리까지만), 모을수록 커지고 하늘색 → 금색
  const myP = plazaApi.pos?.();
  if (mode && aimPt && myP) {
    let [tx, tz] = aimPt.xz;
    const dx = tx - myP[0], dz = tz - myP[1], d = Math.hypot(dx, dz), MAX = rangeOf(p);
    if (d > MAX) { tx = myP[0] + (dx / d) * MAX; tz = myP[1] + (dz / d) * MAX; }
    const r = hitOf(p) * (charge ? 1 : 0.7);
    aimRing.visible = true;
    aimRing.position.set(tx, (PLAZA.heightAt?.(tx, tz) || 0) + 0.04, tz);
    aimRing.scale.setScalar(r * (p >= 1 ? 1 + Math.sin(now * 10) * 0.05 : 1));
    aimRing.material.color.setHSL(0.56 - 0.44 * p, charge ? 0.9 : 0.2, charge ? 0.62 : 0.95);
    aimRing.material.opacity = charge ? 0.85 : 0.45;
    // 모으는 동안 내 캐릭터가 조준 쪽을 봄 + 손에 눈덩이
    const me = view.figs.get(plazaApi.myId());
    if (charge && me && d > 0.2) {
      me.yaw = Math.atan2(-dx, -dz);
      me.c.group.rotation.y = me.yaw;
    }
    if (charge && me) {
      const y = me.yaw, gp = me.c.group.position, sc = sizeOf(p), sh = p >= 1 ? Math.sin(now * 40) * 0.01 : 0;
      handBall.visible = me.c.group.visible;
      handBall.scale.setScalar(sc);
      // 오른손 앞쪽 (캐릭터 앞 = -z): 오른쪽 0.32 · 앞 0.18 · 높이 1.0 + 큰 눈덩이는 조금 위로
      handBall.position.set(gp.x + Math.cos(y) * 0.32 - Math.sin(y) * 0.18 + sh, gp.y + 1.0 + 0.11 * (sc - 1), gp.z - Math.sin(y) * 0.32 - Math.cos(y) * 0.18);
    } else handBall.visible = false;
  } else { aimRing.visible = false; handBall.visible = false; }
  // 줌인 + 가장자리 어둡게: 누를 때 빨리 당겨지고, 떼면 확 풀림 (사진 찍기 줌과 겹치지 않게)
  const want = charge ? 1 + ZOOM_MAX * ease(p) + (p >= 1 ? Math.sin(now * 3) * 0.006 : 0) : 1;
  const prev = zoomNow;
  zoomNow += (want - zoomNow) * (charge ? 0.12 : 0.35);
  if (Math.abs(zoomNow - 1) < 0.002 && !charge) zoomNow = 1;
  if (!photoDebug?.on && (zoomNow !== 1 || prev !== 1)) view.setZoom?.(zoomNow);
  if (vigEl) { const o = charge ? VIGNETTE * ease(p) : 0; vigEl.style.opacity = String(+(parseFloat(vigEl.style.opacity || 0) + (o - parseFloat(vigEl.style.opacity || 0)) * 0.25).toFixed(3)); }
}

function frame() {
  if (!btnEl) mountButton();
  if (!pickerAdded) addGrab();
  chargeFrame();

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
          if (d < hitOf(b.p)) {
            hitSomeone = true;
            const dx = b.to.x - b.from.x, dz = b.to.z - b.from.z;
            const L = Math.hypot(dx, dz) || 1;
            flinch.set(id, { t0: now, until: now + FLINCH_DUR * (1 + b.p), dx: dx / L, dz: dz / L, k: 1 + 1.2 * b.p });
            spawnPuff(gp.x, gp.y + 0.95, gp.z, 14 + Math.round(26 * b.p));
          }
        }
      }
      if (!hitSomeone) spawnPuff(b.to.x, b.to.y + 0.08, b.to.z, 10 + Math.round(24 * b.p));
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
      const p = (now - fl.t0) / (fl.until - fl.t0); // 0 → 1
      const env = Math.sin(p * Math.PI); // 0 → 1 → 0
      const shake = Math.sin(p * Math.PI * 5) * 0.24 * env;
      const k = fl.k || 1; // 큰 눈덩이일수록 크게
      f.c.body.rotation.x += 0.28 * env * k;
      f.c.body.rotation.z += shake * k;
      f.c.body.position.y += 0.08 * env * k;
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
  if (vigEl) vigEl.style.opacity = '0';
  if (zoomNow !== 1) { zoomNow = 1; if (!photoDebug?.on) plazaApi.view?.setZoom?.(1); }
}

if (SEASON_XMAS) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && charge) { cancelCharge(); return; } // 모으던 것만 취소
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
  get charge() { return charge && { ...charge, p: pOf(performance.now() / 1000) }; },
  pickTarget,
  get activeBalls() { return balls.length; },
  get flinching() { return [...flinch.keys()]; },
} : null;
