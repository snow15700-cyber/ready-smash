// FPS 1단계 손맛 시안 (fps.html, fps.md 7장 1단계): 네온 맵에서 걷기·대시·점프대·쏘기 + 허수아비
// 11/29 '기초로': 머리·몸 같은 데미지, 좌클릭 기본 샷 + 우클릭 차지 샷(둘 다 날아가는 공). 반동·총소리·맞은 연출은 뺌(fps.md 11장)
// 네트워크·광장·서버는 아직 없음. 주소: ?t=12 시각 고정·자동 연출(스크린샷용) · ?yaw=0.3&pitch=-0.1&x=0&z=12 시작 자리
import * as THREE from 'three';
import { TUNE, shotOf } from './tune.js';
import { BG, buildMap } from './map.js';
import { makeDummies } from './dummies.js';
import { makeGun, springStep } from './gun.js';
import { makeEffects } from './effects.js';
import * as S from './sound.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c'), hud = document.getElementById('hud'), hx = hud.getContext('2d');
const overlay = document.getElementById('overlay'), panel = document.getElementById('panel');

// ── 설정 (이 기기에 저장) ──
const SAVE = 'fps-draft-opt';
const opt = Object.assign({ sens: 1, move: true, teams: true, vol: 0.7, zoom: 3, vig: true, recoil: 3, sound: 'heavy' }, (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })());
const saveOpt = () => { try { localStorage.setItem(SAVE, JSON.stringify(opt)); } catch { /* 저장 못 해도 괜찮음 */ } };

// ── 3D ──
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // 교육장 PC: 화면이 커도 너무 무겁지 않게
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
const scene = new THREE.Scene(); scene.background = BG;
const camera = new THREE.PerspectiveCamera(TUNE.fov, 1, 0.05, 400); camera.rotation.order = 'YXZ';
// 캐릭터만 받는 빛 (맵은 셰이더가 스스로 빛나서 영향 없음) — '캐릭터는 밝게'
scene.add(new THREE.HemisphereLight(0xe8ecff, 0x40306a, 2.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(4, 10, 6); scene.add(sun);
const back = new THREE.DirectionalLight(0xb0c8ff, 0.8); back.position.set(-5, 6, -8); scene.add(back);
const map = buildMap(scene);
const dummies = makeDummies(scene, { teams: opt.teams });
const gun = makeGun();
const fx = makeEffects(scene);
await document.fonts.load('40px Jua').catch(() => {});

// ── 나 ──
const me = {
  pos: new THREE.Vector3(Number(params.get('x') ?? 0), 0, Number(params.get('z') ?? 18)),
  vel: new THREE.Vector3(), yaw: Number(params.get('yaw') ?? 0), pitch: Number(params.get('pitch') ?? 0),
  ground: true, dashT: 0, dashCool: 0, dashDir: new THREE.Vector3(), fireCool: 0, charge: -1, stepT: 0, bob: 0, shake: 0, fovK: 0, zoomIn: 0, zoomOut: 0, snap: 0, vig: 0, kick: 0, kickV: 0, full: false, trigger: false,
};
const keys = new Set();
let locked = false;

// ── 부딪히기: 몸 = 세운 상자 (반지름 r, 키 h). 축마다 따로 움직여 벽을 따라 미끄러지게 ──
function collide(axis) {
  const r = TUNE.radius, p = me.pos;
  for (const b of map.solids) {
    if (p.x + r <= b.min.x || p.x - r >= b.max.x || p.z + r <= b.min.z || p.z - r >= b.max.z || p.y + TUNE.height <= b.min.y || p.y >= b.max.y) continue;
    if (axis === 'x') { p.x = me.vel.x > 0 ? b.min.x - r - 1e-4 : b.max.x + r + 1e-4; me.vel.x = 0; }
    else if (axis === 'z') { p.z = me.vel.z > 0 ? b.min.z - r - 1e-4 : b.max.z + r + 1e-4; me.vel.z = 0; }
    else if (me.vel.y <= 0) { p.y = b.max.y; me.vel.y = 0; me.ground = true; }
    else { p.y = b.min.y - TUNE.height - 1e-4; me.vel.y = 0; }
  }
}

const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _w = new THREE.Vector3();
function moveMe(dt) {
  _f.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); _r.set(-_f.z, 0, _f.x);
  _w.set(0, 0, 0);
  if (keys.has('KeyW')) _w.add(_f); if (keys.has('KeyS')) _w.sub(_f);
  if (keys.has('KeyD')) _w.add(_r); if (keys.has('KeyA')) _w.sub(_r);
  const hasInput = _w.lengthSq() > 0; if (hasInput) _w.normalize();
  me.dashCool = Math.max(0, me.dashCool - dt);
  if (me.dashT > 0) {
    // 대시 중: 수평으로 곧게 (중력 없음)
    me.dashT -= dt;
    me.vel.set(me.dashDir.x * TUNE.dashSpeed, 0, me.dashDir.z * TUNE.dashSpeed);
    if (me.dashT <= 0) me.vel.set(me.dashDir.x * TUNE.run, 0, me.dashDir.z * TUNE.run); // 끝나면 달리기 속도로 이어짐
  } else {
    const target = _w.clone().multiplyScalar(me.charge >= 0 ? TUNE.chargeWalk : TUNE.run); // 차지 중엔 아주 느리게
    const a = me.ground ? TUNE.accel : hasInput ? TUNE.airAccel : 0;
    const dx = target.x - me.vel.x, dz = target.z - me.vel.z, dl = Math.hypot(dx, dz), step = a * dt;
    if (dl > 0) { const k = Math.min(1, step / dl); me.vel.x += dx * k; me.vel.z += dz * k; }
    me.vel.y -= TUNE.gravity * dt;
  }
  const wasGround = me.ground, fallV = me.vel.y;
  me.ground = false;
  me.pos.x += me.vel.x * dt; collide('x');
  me.pos.z += me.vel.z * dt; collide('z');
  me.pos.y += me.vel.y * dt;
  if (me.pos.y <= 0) { me.pos.y = 0; me.vel.y = 0; me.ground = true; }
  collide('y');
  if (me.ground && !wasGround && fallV < -4) { S.land(Math.min(1.5, -fallV / 10)); me.shake = Math.max(me.shake, 0.004 * Math.min(2, -fallV / 8)); }
  // 점프대: 발판 위(높이 0.3m 안)에 서면 튀어 오름
  for (const p of map.pads) {
    if (me.pos.y < 0.3 && Math.hypot(me.pos.x - p.x, me.pos.z - p.z) < 1.05 && me.vel.y <= 0.1) {
      me.vel.set(p.dir[0] * TUNE.padFwd, TUNE.padUp, p.dir[1] * TUNE.padFwd); me.ground = false; me.dashT = 0;
      p.kick = 1; S.pad(); me.fovK = 1; // 시야 넓어짐 (TUNE.fovKick)
    }
  }
  // 발소리
  const sp = Math.hypot(me.vel.x, me.vel.z);
  if (me.ground && sp > 2) { me.bob += dt * sp * 1.55; me.stepT -= dt * sp; if (me.stepT <= 0) { me.stepT = 2.3; S.step(); } }
}
function jump() { if (me.ground && me.dashT <= 0 && (me.charge < 0 || TUNE.chargeJump)) { me.vel.y = TUNE.jump; me.ground = false; S.jump(); } }
function dash() {
  if (me.dashCool > 0 || me.dashT > 0 || (me.charge >= 0 && !TUNE.chargeDash)) return; // 차지 중 대시는 TUNE.chargeDash
  _f.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw)); _r.set(-_f.z, 0, _f.x);
  _w.set(0, 0, 0);
  if (keys.has('KeyW')) _w.add(_f); if (keys.has('KeyS')) _w.sub(_f);
  if (keys.has('KeyD')) _w.add(_r); if (keys.has('KeyA')) _w.sub(_r);
  if (_w.lengthSq() === 0) _w.copy(_f); // 키를 안 누르면 앞으로
  me.dashDir.copy(_w.normalize()); me.dashT = TUNE.dashTime; me.dashCool = TUNE.dashCool; me.fovK = 0.7; // 대시 시야는 점프대의 0.7배
  S.dash();
}

// 눈 자리·방향
function placeCamera(shake) {
  camera.position.set(me.pos.x, me.pos.y + TUNE.eye, me.pos.z);
  const s = shake ? me.shake : 0;
  // kick = 반동으로 화면만 위로 (겨누는 곳은 그대로)
  camera.rotation.set(me.pitch + (shake ? me.kick : 0) + (Math.random() - 0.5) * s, me.yaw + (Math.random() - 0.5) * s, 0);
  camera.updateMatrixWorld();
}

// ── 쏘기: 기본 샷(좌클릭) · 차지 샷(우클릭 누르고 있다가 떼기). 둘 다 날아가는 공 ──
const balls = []; // { mesh, glow, pos, vel, r, dmg, left }
const feed = []; // 오른쪽 위 쓰러뜨림 기록
let now = 0, shots = 0, hitsN = 0, lastDmg = 0;
const ray = new THREE.Raycaster();
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const ballGeo = new THREE.SphereGeometry(1, 20, 14);
// 차지 정도에 따른 색: 하늘(기본) → 주황 → 분홍(꽉 참)
const [C0, C1, C2] = TUNE.ballColors.map((c) => new THREE.Color(c));
const chargeColor = (k, out = new THREE.Color()) => (k < 0.5 ? out.copy(C0).lerp(C1, k * 2) : out.copy(C1).lerp(C2, (k - 0.5) * 2));
const chargeK = () => Math.min(1, Math.max(0, me.charge) / TUNE.charge.time);

function fire(k) {
  const sh = shotOf(k);
  shots++;
  placeCamera(false);
  const o = camera.getWorldPosition(new THREE.Vector3()), dir = camera.getWorldDirection(new THREE.Vector3());
  // 조준점이 가리키는 곳 (벽이나 허수아비) → 총구에서 그곳으로 날림
  ray.set(o, dir); ray.far = TUNE.shotRange;
  const wall = ray.intersectObjects(map.meshes, false)[0];
  const dt = dummies.raycast(o, dir, wall ? wall.distance : TUNE.shotRange);
  const aim = o.clone().addScaledVector(dir, dt ?? (wall ? wall.distance : TUNE.shotRange));
  // 총구 자리(화면 오른쪽 아래)를 세계로 — 큰 공은 눈앞 가운데 쪽에서 나가게 (총구에서 나오면 화면을 가림)
  const m = gun.muzzleNDC(new THREE.Vector2());
  const start = new THREE.Vector3(m.x * (1 - k), m.y * (1 - k), 0.5).unproject(camera).sub(o).normalize().multiplyScalar(TUNE.ballGap + sh.size / 2).add(o); // 공 가장자리가 눈앞 TUNE.ballGap
  const vdir = aim.clone().sub(start); if (vdir.lengthSq() < 1e-6) vdir.copy(dir); vdir.normalize();
  const color = chargeColor(k);
  const r = sh.size / 2;
  const mesh = new THREE.Mesh(ballGeo, new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color('#ffffff'), 0.35) }));
  mesh.scale.setScalar(r); mesh.position.copy(start); scene.add(mesh);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.setScalar(r * TUNE.ballGlow); mesh.add(glow); glow.scale.divideScalar(r); // 공 크기를 따라감
  balls.push({ mesh, pos: start.clone(), vel: vdir.multiplyScalar(sh.speed), r, dmg: sh.dmg, left: TUNE.shotRange, color });
}
function removeBall(i) { const b = balls[i]; scene.remove(b.mesh); b.mesh.material.dispose(); b.mesh.children[0].material.dispose(); balls.splice(i, 1); }
// 공 움직이기: 빠른 공이 얇은 벽을 뚫지 않게 10cm씩 잘게 나눠 확인
const _bx = new THREE.Vector3();
function moveBalls(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i], dist = b.vel.length() * dt, n = Math.max(1, Math.ceil(dist / TUNE.ballStep));
    let gone = false;
    for (let s = 0; s < n && !gone; s++) {
      b.pos.addScaledVector(b.vel, dt / n); b.left -= dist / n;
      const d = dummies.touch(b.pos, b.r);
      if (d) { hitDummy(d, b); gone = true; break; }
      if (b.pos.y - b.r <= 0 || b.left <= 0) { gone = true; break; }
      for (const w of map.solids) { // 상자에 닿음 (공 반지름만큼 넓혀서)
        _bx.copy(b.pos).clamp(w.min, w.max);
        if (_bx.distanceToSquared(b.pos) < b.r * b.r) { gone = true; break; }
      }
    }
    if (gone) removeBall(i); else b.mesh.position.copy(b.pos);
  }
}
function hitDummy(d, b) {
  if (d.shield > 0) return; // 나온 직후 무적 — 공은 사라짐
  hitsN++; lastDmg = b.dmg;
  d.hp -= b.dmg;
  // 맞은 리액션 (fps.md 11장 ③): 세기 = 데미지 ÷ 100
  const s = Math.min(1, b.dmg / TUNE.charge.dmg), dir = b.vel.clone().normalize();
  dummies.react(d, s, dir); fx.burst(b.pos, dir, b.color, s, b.r * 2); S.hit(s, d.hp <= 0);
  if (d.hp <= 0) {
    d.dead = 0; d.hp = 0;
    feed.unshift({ t: now, name: d.name, dmg: b.dmg }); feed.length = Math.min(feed.length, 5);
  }
}
const kickS = { x: 0, v: 0 };
const recoilLv = () => TUNE.recoilLevels[opt.recoil] ?? 1;
// 반동: 화면 위로 튀기(스프링 '툭') + 무기 밀림 + (차지 샷) 흔들림. k = 차지 정도, 기본 샷은 -1
function recoil(k) {
  const R = TUNE.recoil, lv = recoilLv(), c = k < 0 ? 0 : k;
  const view = k < 0 ? R.shotView : R.shotView + (R.chargeView - R.shotView) * c;
  me.kickV += THREE.MathUtils.degToRad(view) * lv * R.spring * Math.E;
  gun.recoil(lv * (k < 0 ? R.shotGun : R.shotGun + (R.chargeGun - R.shotGun) * c), lv * (k < 0 ? R.shotTilt : R.shotTilt + (R.chargeTilt - R.shotTilt) * c));
  if (k >= 0) me.shake = Math.max(me.shake, R.chargeShake * lv * c);
}
function basicShot(gap) { if (me.charge >= 0 || me.fireCool > 0) return; me.fireCool = gap; fire(0); recoil(-1); S.shot(); }
function leftClick() { me.trigger = true; basicShot(TUNE.shotGap); } // 꾹 누르고 있으면 매 프레임에서 TUNE.autoGap마다 연사
function chargeStart() { if (me.charge < 0) { me.charge = 0; me.full = false; S.humStart(); } }
function chargeCancel() { if (me.charge >= 0) { me.charge = -1; S.humStop(false); } }
function chargeRelease() {
  if (me.charge < 0) return;
  const k = chargeK(); me.charge = -1; fire(k);
  S.humStop(true); S.chargeShot(k); recoil(k);
  // 줌아웃: 줌인이 '확' 풀리고(snap) 차지한 만큼 시야가 넓어졌다 돌아옴
  const z = TUNE.zoom, lv = zoomLv();
  me.snap = 1; me.zoomOut = Math.max(me.zoomOut, lv * (z.outMin + (z.out - z.outMin) * k));
}
const zoomLv = () => TUNE.zoomLevels[opt.zoom] ?? 1;
// 차지 줌 (fps.md 11장 ①): 누르는 동안 시야가 좁아짐 → 떼면 확 넓어졌다 돌아옴. 결과 = 기본 시야에 더할 각도(도)
function updateZoom(dt, t) {
  const z = TUNE.zoom, lv = zoomLv(), k = me.charge >= 0 ? chargeK() : 0;
  const target = me.charge >= 0 ? -lv * z.in * Math.pow(k, z.inCurve) : 0;
  const rate = me.snap > 0 ? z.snap : z.inRate; // 막 뗐을 때는 아주 빨리 풀림 (Esc 취소는 천천히)
  me.zoomIn += (target - me.zoomIn) * (1 - Math.exp(-dt * rate));
  if (me.snap > 0 && Math.abs(me.zoomIn) < 0.05) me.snap = 0;
  me.zoomOut *= Math.exp(-dt * z.back);
  const pulse = me.charge >= 0 && k >= 1 ? Math.sin(t * 7) * z.pulse * lv : 0; // 꽉 참: 숨쉬듯
  // 가장자리 어둡게: 차지 정도를 부드럽게 따라감
  me.vig += ((me.charge >= 0 && opt.vig ? k : 0) - me.vig) * (1 - Math.exp(-dt * (me.charge >= 0 ? 6 : 12)));
  return me.zoomIn + me.zoomOut + pulse;
}

// ── 입력 ──
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space') { jump(); e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') dash();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); chargeCancel(); me.trigger = false; });
document.getElementById('start').addEventListener('click', () => lock());
canvas.addEventListener('mousedown', (e) => {
  if (!locked) return lock();
  if (e.button === 0) leftClick();
  if (e.button === 2) chargeStart();
});
addEventListener('mouseup', (e) => { if (e.button === 0) me.trigger = false; if (e.button === 2 && locked) chargeRelease(); });
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  // 줌인 중엔 확대한 만큼 감도를 낮춤 (TUNE.zoom.sens)
  const zs = TUNE.zoom.sens ? Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(TUNE.fov / 2)) : 1;
  const k = TUNE.mouse * opt.sens * Math.min(1, zs);
  me.yaw -= e.movementX * k; me.pitch = THREE.MathUtils.clamp(me.pitch - e.movementY * k, -1.5, 1.5);
  gun.look(e.movementX, e.movementY);
});
function lock() {
  S.initSound(); S.setVolume(opt.vol);
  const p = canvas.requestPointerLock?.({ unadjustedMovement: true });
  // 일부 브라우저는 unadjustedMovement를 못 씀 → 그냥 잠금
  p?.catch?.(() => canvas.requestPointerLock?.());
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  overlay.classList.toggle('hide', locked);
  if (!locked) { chargeCancel(); keys.clear(); me.trigger = false; } // 멈추면 차지는 취소
  else panel.classList.remove('open');
});

// ── 설정 창 ──
document.getElementById('gear').addEventListener('click', () => panel.classList.toggle('open'));
document.getElementById('gear2').addEventListener('click', () => panel.classList.add('open'));
const sens = document.getElementById('sens'), sensV = document.getElementById('sensV');
sens.value = opt.sens; sensV.textContent = Number(opt.sens).toFixed(2);
sens.addEventListener('input', () => { opt.sens = Number(sens.value); sensV.textContent = opt.sens.toFixed(2); saveOpt(); });
const syncPanel = () => { for (const b of panel.querySelectorAll('button[data-k]')) b.classList.toggle('on', String(opt[b.dataset.k]) === b.dataset.v); };
panel.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const k = b.dataset.k, v = b.dataset.v;
  opt[k] = v === 'true' ? true : v === 'false' ? false : isNaN(Number(v)) ? v : Number(v);
  if (k === 'teams') dummies.setTeams(opt.teams);
  if (k === 'vol') S.setVolume(opt.vol);
  if (k === 'sound') S.setStyle(opt.sound);
  saveOpt(); syncPanel();
});
S.setStyle(opt.sound);
// ▶ 들어 보기 (쏘지 않고 소리만)
panel.addEventListener('click', (e) => { const b = e.target.closest('button[data-play]'); if (!b) return; S.initSound(); S.setVolume(opt.vol); S.preview(b.dataset.play); });
syncPanel();
dummies.setTeams(opt.teams);

// ── 화면 그림 (HUD) ──
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  gun.cam.aspect = w / h; gun.cam.updateProjectionMatrix();
  const dpr = Math.min(devicePixelRatio, 2); hud.width = w * dpr; hud.height = h * dpr; hx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize); resize();

function drawHud() {
  const w = innerWidth, h = innerHeight, cx = w / 2, cy = h / 2;
  hx.clearRect(0, 0, w, h);
  // 차지 중 화면 가장자리 어둡게 (TUNE.zoom.vignette) — 가운데로 눈이 모이게
  if (me.vig > 0.01 && TUNE.zoom.vignette > 0) {
    const R = Math.hypot(cx, cy), a = me.vig * TUNE.zoom.vignette;
    const g = hx.createRadialGradient(cx, cy, R * (0.62 - me.vig * 0.18), cx, cy, R);
    g.addColorStop(0, 'rgba(8,6,28,0)'); g.addColorStop(1, `rgba(8,6,28,${a})`);
    hx.fillStyle = g; hx.fillRect(0, 0, w, h);
  }
  // 조준점: 가운데 점 + 네 줄 (움직이면 살짝 벌어짐 — 보기만, 쏘는 방향은 늘 정가운데)
  const sp = Math.hypot(me.vel.x, me.vel.z) / TUNE.run, open = 6 + sp * 3 + (me.ground ? 0 : 4);
  hx.fillStyle = '#ffffff'; hx.strokeStyle = 'rgba(0,0,0,0.6)'; hx.lineWidth = 1;
  hx.beginPath(); hx.arc(cx, cy, 2, 0, Math.PI * 2); hx.fill(); hx.stroke();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { hx.fillStyle = 'rgba(0,0,0,0.5)'; hx.fillRect(cx + dx * (open + 4) - (dx ? 4 : 1.5) - 0.5, cy + dy * (open + 4) - (dy ? 4 : 1.5) - 0.5, (dx ? 8 : 3) + 1, (dy ? 8 : 3) + 1); hx.fillStyle = '#fff'; hx.fillRect(cx + dx * (open + 4) - (dx ? 4 : 1.5), cy + dy * (open + 4) - (dy ? 4 : 1.5), dx ? 8 : 3, dy ? 8 : 3); }
  // 차지: 조준점 둘레 원이 10초에 걸쳐 참 + 아래에 데미지·초
  if (me.charge >= 0) {
    const k = chargeK(), sh = shotOf(k), col = '#' + chargeColor(k).getHexString();
    hx.lineWidth = 5; hx.lineCap = 'round';
    hx.strokeStyle = 'rgba(0,0,0,0.45)'; hx.beginPath(); hx.arc(cx, cy, TUNE.chargeRing, 0, Math.PI * 2); hx.stroke();
    hx.strokeStyle = col; hx.beginPath(); hx.arc(cx, cy, TUNE.chargeRing, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); hx.stroke();
    hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.font = '22px Jua, sans-serif'; hx.lineWidth = 4; hx.strokeStyle = 'rgba(20,10,40,0.7)';
    const txt = k >= 1 ? `⚡ ${sh.dmg} 꽉 참!` : `⚡ ${sh.dmg}`;
    hx.strokeText(txt, cx, cy + TUNE.chargeRing + 26); hx.fillStyle = col; hx.fillText(txt, cx, cy + TUNE.chargeRing + 26);
    hx.font = '600 12px "Pretendard Variable", system-ui, sans-serif'; hx.fillStyle = 'rgba(255,255,255,0.8)';
    hx.fillText(`${Math.min(me.charge, TUNE.charge.time).toFixed(1)}초 / ${TUNE.charge.time}초 · 공 ${sh.size.toFixed(2)}m · 초속 ${sh.speed.toFixed(0)}m`, cx, cy + TUNE.chargeRing + 48);
  }
  // 대시 쿨타임: 조준점 아래 작은 원호 (다 차면 사라짐)
  if (me.dashCool > 0 && me.charge < 0) {
    const k = 1 - me.dashCool / TUNE.dashCool;
    hx.lineCap = 'butt'; hx.strokeStyle = 'rgba(255,255,255,0.25)'; hx.lineWidth = 3; hx.beginPath(); hx.arc(cx, cy + 34, 7, 0, Math.PI * 2); hx.stroke();
    hx.strokeStyle = '#3ff2ff'; hx.beginPath(); hx.arc(cx, cy + 34, 7, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); hx.stroke();
  }
  // 오른쪽 위: 쓰러뜨림 기록
  hx.textAlign = 'right'; hx.textBaseline = 'middle'; hx.font = '600 14px "Pretendard Variable", system-ui, sans-serif';
  feed.forEach((f, i) => {
    const a = now - f.t; if (a > 6) return;
    const k = a > 5 ? 6 - a : 1, y = 78 + i * 30, text = `나  ▸  ${f.name}  (⚡${f.dmg})`;
    const tw = hx.measureText(text).width + 24;
    hx.fillStyle = `rgba(15,18,45,${0.6 * k})`; hx.beginPath(); hx.roundRect(w - 16 - tw, y - 13, tw, 26, 13); hx.fill();
    hx.fillStyle = `rgba(255,255,255,${k})`; hx.fillText(text, w - 28, y + 1);
  });
  // 왼쪽 아래: 시험용 숫자 (속도·대시·명중)
  hx.textAlign = 'left'; hx.font = '600 13px "Pretendard Variable", system-ui, sans-serif';
  const spd = Math.hypot(me.vel.x, me.vel.z);
  const lines = [`속도 ${spd.toFixed(1)} m/s${me.dashT > 0 ? '  💨대시' : ''}${me.ground ? '' : '  ⤴공중'}${me.charge >= 0 ? '  ⚡차지 중' : ''}`, `대시 ${me.dashCool > 0 ? me.dashCool.toFixed(1) + '초' : '준비 ✓'}  ·  명중 ${hitsN}/${shots}  ·  마지막 맞힘 ${lastDmg ? '-' + lastDmg : '-'}`];
  hx.fillStyle = 'rgba(15,18,45,0.55)'; hx.beginPath(); hx.roundRect(16, h - 66, 330, 50, 12); hx.fill();
  hx.fillStyle = '#fff'; lines.forEach((l, i) => hx.fillText(l, 28, h - 48 + i * 20));
}

// ── 매 프레임 ──
const fixedT = params.has('t') ? Number(params.get('t')) : null;
let last = performance.now(), dashReadyPlayed = true;
function frame(ms) {
  let dt = Math.min(0.05, (ms - last) / 1000); last = ms;
  if (fixedT != null || window.__fps?.paused) dt = 0; // 스크린샷용 멈춤
  now += dt;
  const t = fixedT ?? now;
  me.fireCool = Math.max(0, me.fireCool - dt);
  if (me.charge >= 0) { // 10초 넘게 누르고 있어도 꽉 찬 채로
    me.charge += dt; S.humSet(chargeK());
    if (!me.full && chargeK() >= 1) { me.full = true; S.full(); }
  }
  kickS.x = me.kick; kickS.v = me.kickV; springStep(kickS, TUNE.recoil.spring, dt); me.kick = kickS.x; me.kickV = kickS.v; // 반동 스프링
  moveMe(dt);
  if (me.trigger && locked) basicShot(TUNE.autoGap); // 꾹 누르면 연사
  moveBalls(dt);
  fx.tick(dt);
  if (me.dashCool === 0 && !dashReadyPlayed) { S.dashReady(); dashReadyPlayed = true; } if (me.dashCool > 0) dashReadyPlayed = false;
  me.shake *= Math.exp(-dt * 18);
  me.fovK *= Math.exp(-dt * 5);
  placeCamera(true);
  camera.fov = TUNE.fov + me.fovK * TUNE.fovKick + updateZoom(dt, t); camera.updateProjectionMatrix();
  map.tick(t, dt);
  dummies.tick(t, dt, camera.position, opt.move);
  const spd = Math.hypot(me.vel.x, me.vel.z) / TUNE.run;
  gun.tick(t, dt, { bob: me.bob, speed: me.ground ? Math.min(1, spd) : 0, air: me.ground ? 0 : 1, dashK: me.dashT > 0 ? 1 : 0, charge: me.charge >= 0 ? chargeK() : -1, color: me.charge >= 0 ? chargeColor(chargeK()) : null });
  renderer.clear(); renderer.render(scene, camera);
  renderer.clearDepth(); renderer.render(gun.scene, gun.cam);
  drawHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// 시험·스크린샷용 (Claude가 쓰는 디버그 손잡이)
window.__fps = {
  me, dummies, opt, keys, balls, jump, dash, leftClick, chargeStart, chargeRelease, fire, moveBalls,
  setLock: (v) => { locked = v; overlay.classList.toggle('hide', v); },
  aimAt(d, y = 1.0) { // 허수아비 (발에서 y m 높이)를 정확히 겨눔
    const p = d.root.position, ty = p.y + y; // (디버그 전용)
    const e = new THREE.Vector3(me.pos.x, me.pos.y + TUNE.eye, me.pos.z);
    me.yaw = Math.atan2(-(p.x - e.x), -(p.z - e.z)); me.pitch = Math.atan2(ty - e.y, Math.hypot(p.x - e.x, p.z - e.z));
  },
  step(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { me.fireCool = Math.max(0, me.fireCool - 1 / 60); if (me.charge >= 0) me.charge += 1 / 60; moveMe(1 / 60); moveBalls(1 / 60); now += 1 / 60; } },
  revive() { for (const d of dummies.list) { d.dead = 1e9; } dummies.tick(now, 0.001, camera.position, false); for (const d of dummies.list) d.shield = 0; },
  get stats() { return { shots, hitsN, lastDmg }; },
};
