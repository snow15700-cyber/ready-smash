// ✨ 특수효과 '지금 vs 바꾼 것' 나란히 비교 (vfx.html, docs/dev/vfx.md 3장).
// 1단계 = A(공 꼬리: 하얀 공 7개 → 하얀 리본) + C(서 있는 동그라미 'ring' → 탁구대에 누워 퍼지는 고리 + 바닥 빛).
// 왼쪽은 지금 게임 코드 그대로(fx.js·balls.js + scene.js 꼬리를 옮겨 적은 것), 오른쪽은 바꾼 것. 같은 가짜 랠리를 같은 순간에 보여 준다.
// 게임 본체와는 상관없음(저장·네트워크 없음). 주소 옵션: ?scene=guitar&mode=smash&cam=near&bg=dark&air=air|floor&speed=0.25&draw=old|new
import * as THREE from 'three';
import { makeBall, ballFx, BALL_R } from './balls.js';
import { createFx } from './fx.js';
import { TY, TABLE_W, TABLE_L, HALF_W, HALF_L } from './physics.js';
import { createBallRibbon } from './vfx/ballRibbon.js';
import { createGroundRings } from './vfx/groundRing.js';
import { createSeededRng } from './vfx/VfxTimeline.js';

const DEF = { scene: 'guitar', mode: 'normal', cam: 'game', bg: 'light', air: 'stand', draw: 'both', speed: '1' };
const params = new URLSearchParams(location.search);
const opt = Object.fromEntries(Object.keys(DEF).map((k) => [k, params.get(k) || DEF[k]]));
const BALL_OF = { asteroid: 'asteroid', sun: 'sun', egg: 'egg' };
const PADDLE = { guitar: 1, mouse: 1, hammer: 1 };

await document.fonts.load('20px Jua');

// ── 무대 하나 만들기 (balls.html·vfx-kit.html과 같은 탁구대) ──
function makeStage(canvas, isNew) {
  const R3 = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  R3.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  R3.shadowMap.enabled = true;
  R3.shadowMap.type = THREE.PCFSoftShadowMap;
  R3.outputColorSpace = THREE.SRGBColorSpace;
  R3.info.autoReset = true;
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight('#fff7ea', '#8a6a4a', 1.5);
  const sun = new THREE.DirectionalLight('#fff1dc', 1.5);
  sun.position.set(-2, 5, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 12 });
  sun.shadow.bias = -0.0004;
  scene.add(hemi, sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: '#c99a62' }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const top = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W, 0.035, TABLE_L), new THREE.MeshLambertMaterial({ color: '#2a62b0' }));
  top.position.y = TY - 0.0175; top.receiveShadow = true; scene.add(top);
  for (const [w, l, x, z] of [[0.02, TABLE_L, -TABLE_W / 2 + 0.01, 0], [0.02, TABLE_L, TABLE_W / 2 - 0.01, 0], [TABLE_W, 0.02, 0, -TABLE_L / 2 + 0.01], [TABLE_W, 0.02, 0, TABLE_L / 2 - 0.01], [0.005, TABLE_L, 0, 0]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, TY + 0.0006, z); scene.add(m);
  }
  const net = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_W + 0.3, 0.1525), new THREE.MeshLambertMaterial({ color: '#f4f4f4', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  net.position.set(0, TY + 0.076, 0); scene.add(net);
  for (const [x, z] of [[-0.6, -1], [0.6, -1], [-0.6, 1], [0.6, 1]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, TY, 0.05), new THREE.MeshLambertMaterial({ color: '#333' }));
    m.position.set(x, TY / 2, z); scene.add(m);
  }
  const cam = new THREE.PerspectiveCamera(45, 1, 0.01, 60);
  // 효과: 바꾼 쪽만 'ring'을 바닥 고리로
  const ground = isNew ? {
    rings: createGroundRings(scene),
    at(p) { // 탁구대 위면 탁구대 윗면, 밖이면 (고르기) 친 높이 또는 땅바닥
      if (Math.abs(p[0]) <= HALF_W && Math.abs(p[2]) <= HALF_L && p[1] >= TY - 0.01) return { p: [p[0], TY, p[2]] };
      if (opt.air === 'stand') return { p, stand: true };
      return { p: opt.air === 'air' ? [p[0], p[1] - 0.03, p[2]] : [p[0], 0.001, p[2]] };
    },
  } : null;
  const fx = createFx(scene, 120, { ground });
  const bfx = ballFx(scene, fx);
  const ball = new THREE.Group();
  scene.add(ball);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  const st = { R3, scene, hemi, sun, floor, cam, fx, bfx, ball, shadow, model: null, modelId: null, ms: 0 };
  st.trail = isNew ? newTrail(scene) : oldTrail(scene);
  return st;
}

// ── 지금 꼬리 (scene.js 하얀 공 7개를 그대로 옮겨 적음) ──
function oldTrail(scene) {
  const trail = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.024 - i * 0.002, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28 - i * 0.035, depthWrite: false }));
    scene.add(m); trail.push(m);
  }
  const hist = [], GAP = 2 / 60;
  const tv1 = new THREE.Vector3(), tv2 = new THREE.Vector3();
  return {
    update(p, visible, camPos, now, ballPos) {
      hist.unshift([p[0], p[1], p[2], now]);
      while (hist.length > 2 && now - hist[hist.length - 1][3] > GAP * (trail.length + 2)) hist.pop();
      if (hist.length > 120) hist.length = 120;
      let j = 0;
      trail.forEach((m, i) => {
        const age = GAP * (i + 1);
        while (j < hist.length - 1 && now - hist[j][3] < age) j++;
        const h = hist[j];
        const ok = !!h && now - h[3] >= age * 0.8;
        m.visible = visible && ok;
        if (ok) m.position.set(h[0], h[1], h[2]);
      });
      // hideTrailOverBall
      if (!visible) return;
      tv1.copy(ballPos).sub(camPos);
      const dB = tv1.length(); tv1.divideScalar(dB);
      for (const m of trail) {
        if (!m.visible) continue;
        tv2.copy(m.position).sub(camPos);
        const dT = tv2.length();
        if (dT >= dB) continue;
        const ang = Math.acos(Math.min(1, tv1.dot(tv2) / dT));
        if (ang < (0.028 / dB + m.geometry.parameters.radius / dT) * 1.15) m.visible = false;
      }
    },
    clear() { hist.length = 0; for (const m of trail) m.visible = false; },
  };
}
function newTrail(scene) {
  const r = createBallRibbon(scene);
  return { update(p, visible, camPos, now) { r.update(p, visible, camPos, now); }, clear: () => r.clear() };
}

const L = makeStage(document.getElementById('cOld'), false);
const Rn = makeStage(document.getElementById('cNew'), true);
const SIDES = [L, Rn];

function setBg() {
  const dark = opt.bg === 'dark';
  for (const s of SIDES) {
    s.scene.background = new THREE.Color(dark ? '#1c2140' : '#efe3cc'); // 대원칙 2: 너무 어둡게 하지 않기
    s.scene.fog = new THREE.Fog(s.scene.background, 5, 16);
    s.hemi.intensity = dark ? 0.55 : 1.5;
    s.sun.intensity = dark ? 0.6 : 1.5;
    s.floor.material.color.set(dark ? '#3a3a4a' : '#c99a62');
  }
}
function setBallModel() {
  const id = BALL_OF[opt.scene] || 'white';
  for (const s of SIDES) {
    if (s.modelId === id) continue;
    if (s.model) s.ball.remove(s.model);
    s.model = makeBall(id); s.modelId = id;
    s.ball.add(s.model);
    s.bfx.clearKid();
  }
}

const CAMS = {
  game: { pos: [0.25, 1.45, 2.35], look: [0, 0.86, -0.4], fov: 60 },
  side: { pos: [2.3, 1.75, 2.1], look: [0, TY, 0.1], fov: 45 },
  far: { pos: [-0.25, 1.45, -2.35], look: [0, 0.86, 0.4], fov: 60 },
  near: { pos: [0.95, 1.3, 0.2], look: [0, 0.82, -1.25], fov: 45 }, // 건너편 끝(상대가 치는 자리)을 가까이
};
function resize() {
  for (const s of SIDES) {
    const c = s.R3.domElement, w = c.clientWidth, h = c.clientHeight;
    s.R3.setSize(w, h, false);
    s.cam.aspect = w / h; s.cam.updateProjectionMatrix();
  }
}
addEventListener('resize', resize);

// ── 가짜 랠리 (두 화면 같은 길) ──
const G = 8;
const rng = createSeededRng(7);
function trip(dir, smash) {
  const y0 = 0.98, yb = TY + BALL_R, y2 = smash ? 0.86 : 0.98;
  const z0 = -dir * 1.55, zb = dir * (smash ? 0.75 : 0.62), z2 = dir * 1.55;
  const t1 = smash ? 0.3 : 0.62, t2 = smash ? 0.2 : 0.34;
  const x0 = (rng() - 0.5) * 0.5, xb = (rng() - 0.5) * 0.9, x2 = (rng() - 0.5) * 0.4;
  const v1 = (yb - y0 + G * t1 * t1 / 2) / t1, v2 = (y2 - yb + G * t2 * t2 / 2) / t2;
  return {
    T: t1 + t2, t1, smash, dir, bounce: [xb, yb, zb], start: [x0, y0, z0], bounced: false,
    at(t, out) {
      if (t < t1) { const k = t / t1; return out.set(x0 + (xb - x0) * k, y0 + v1 * t - G * t * t / 2, z0 + (zb - z0) * k); }
      const u = t - t1, k = u / t2;
      return out.set(xb + (x2 - xb) * k, yb + v2 * u - G * u * u / 2, zb + (z2 - zb) * k);
    },
  };
}
let dir = 1, cur = null, tt = 0, now = 0, wait = 0, nTrip = 0;
const bp = new THREE.Vector3(), prev = new THREE.Vector3(), vel = new THREE.Vector3(), camPos = new THREE.Vector3();

function newTrip() {
  nTrip++;
  const smash = opt.mode === 'smash' || opt.scene === 'egg';
  cur = trip(dir, smash);
  dir = -dir; tt = 0;
  for (const s of SIDES) {
    s.model?.userData.hit?.();
    if (PADDLE[opt.scene]) s.fx.hit(opt.scene, cur.start, 'perfect', cur.dir > 0 ? 1 : -1);
  }
}
function onBounce() {
  for (const s of SIDES) s.bfx.bounce(s.model, cur.bounce, cur.smash, TY);
}

// ── 매 프레임 ──
let last = performance.now(), frames = 0, fpsT = 0;
function frame() {
  requestAnimationFrame(frame);
  const t0 = performance.now();
  const realDt = Math.min((t0 - last) / 1000, 0.05); last = t0;
  frames++; fpsT += realDt;
  const dt = realDt * Number(opt.speed);
  now += dt;

  // 공
  let visible = true;
  if (wait > 0) { wait -= dt; visible = false; if (wait <= 0) { cur = null; for (const s of SIDES) s.trail.clear(); } }
  if (wait <= 0) {
    if (!cur) newTrip();
    tt += dt;
    if (tt >= cur.T) {
      // 알 깨짐: 세 번에 한 번 받는 사람이 놓침 → 알이 깨짐
      if (opt.scene === 'egg' && nTrip % 3 === 0) {
        const at = cur.at(cur.T, new THREE.Vector3()).toArray();
        for (const s of SIDES) s.bfx.hatch(s.model, at, cur.dir, TY, cur.dir * HALF_L, {});
        wait = 2.8; visible = false;
      } else newTrip();
    }
    if (wait <= 0) {
      prev.copy(bp);
      cur.at(tt, bp);
      if (!cur.bounced && tt >= cur.t1) { cur.bounced = true; onBounce(); }
      if (dt > 0) vel.subVectors(bp, prev).divideScalar(dt);
      if (vel.lengthSq() > 900) vel.set(0, 0, 0);
    }
  }
  const p = bp.toArray();
  const C = CAMS[opt.cam];
  for (const s of SIDES) {
    s.cam.fov = C.fov; s.cam.position.set(...C.pos); s.cam.lookAt(...C.look); s.cam.updateProjectionMatrix();
    s.cam.getWorldPosition(camPos);
    s.ball.visible = visible;
    s.ball.position.copy(bp);
    if (s.model) { s.model.visible = visible; s.model.userData.tick?.(now, dt, { vel, smash: cur?.smash }); }
    s.trail.update(p, visible, camPos, now, bp);
    const onTable = Math.abs(p[0]) <= HALF_W && Math.abs(p[2]) <= HALF_L && p[1] >= TY - 0.01;
    const gy = onTable ? TY + 0.003 : 0.003;
    s.shadow.visible = visible;
    s.shadow.position.set(p[0], gy, p[2]);
    const hgt = Math.max(0, p[1] - gy);
    s.shadow.scale.setScalar(1 + hgt * 0.8);
    s.shadow.material.opacity = Math.max(0.08, 0.4 - hgt * 0.35);
    s.bfx.frame(s.model, visible ? p : null, !!cur?.smash && visible, dt);
    s.fx.update(dt);
  }
  // 그리기 (고른 쪽만) + 무게 재기
  const draw = { old: opt.draw !== 'new', new: opt.draw !== 'old' };
  [[L, 'old', 'pOld'], [Rn, 'new', 'pNew']].forEach(([s, k, el]) => {
    document.getElementById(k === 'old' ? 'sideOld' : 'sideNew').classList.toggle('off', !draw[k]);
    if (!draw[k]) return;
    const a = performance.now();
    s.R3.render(s.scene, s.cam);
    s.ms = s.ms * 0.95 + (performance.now() - a) * 0.05;
    s.calls = Math.max(s.calls0 || 0, s.R3.info.render.calls); // 0.5초 동안 가장 많을 때
    s.calls0 = s.calls;
    s.tris = Math.max(s.tris0 || 0, s.R3.info.render.triangles); s.tris0 = s.tris;
  });
  if (fpsT > 0.5) {
    document.getElementById('fps').textContent = `${Math.round(frames / fpsT)} fps`;
    for (const [s, el, k] of [[L, 'pOld', 'old'], [Rn, 'pNew', 'new']]) {
      document.getElementById(el).textContent = draw[k] ? `그리기 최대 ${s.calls}번 · 삼각형 ${(s.tris / 1000).toFixed(1)}천 · ${s.ms.toFixed(1)}ms` : '안 그리는 중';
      s.calls0 = 0; s.tris0 = 0;
    }
    frames = 0; fpsT = 0;
  }
}

// ── 단추 ──
function refresh() {
  document.querySelectorAll('button[data-k]').forEach((b) => b.classList.toggle('on', opt[b.dataset.k] === b.dataset.v));
  const q = new URLSearchParams();
  for (const k in DEF) if (opt[k] !== DEF[k]) q.set(k, opt[k]);
  history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);
}
document.querySelectorAll('button[data-k]').forEach((b) => {
  b.onclick = () => {
    opt[b.dataset.k] = b.dataset.v;
    if (b.dataset.k === 'bg') setBg();
    if (b.dataset.k === 'scene') { setBallModel(); wait = 0; cur = null; for (const s of SIDES) s.trail.clear(); }
    refresh();
  };
});

setBg();
setBallModel();
refresh();
resize();
window.__vfx = { opt, L, R: Rn, setTime: (t) => { now = t; } };
frame();
