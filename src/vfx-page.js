// 특수효과 도구 시안 (vfx-kit.html): threejs-game-skills의 효과 도구(src/vfx/)를 탁구대 위에서 시험해 보는 페이지.
// 게임 본체와는 상관없음(저장·네트워크 없음). 효과는 모두 '보기만' — 공 궤적은 이 페이지 안의 가짜 랠리.
// 주소 옵션: ?fx=ribbon,ring (켤 효과), &mode=normal, &cam=game, &bg=dark
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BALLS, BALL_R, makeBall } from './balls.js';
import { fxTex } from './fx.js';
import { TY, TABLE_W, TABLE_L } from './physics.js';
import { createVfxTextureAtlas } from './vfx/ProceduralVfxTextures.js';
import { createPolarRingGeometry, createRibbonTrail, createLightningStrip, createEnergyDomeGeometry } from './vfx/VfxGeometry.js';
import { createGroundVortexMaterial, createEnergyRibbonMaterial, createEnergyDomeMaterial, createSoftSmokeMaterial, createSdfSigilMaterial } from './vfx/VfxShaders.js';
import { createImpactPostPass, resetImpactPostUniforms, setImpactTargetWorldPos } from './vfx/ImpactPostPass.js';
import { easeOutCubic, easeOutExpo, pulseEnvelope, createSeededRng } from './vfx/VfxTimeline.js';

const params = new URLSearchParams(location.search);
const opt = { mode: params.get('mode') || 'smash', cam: params.get('cam') || 'side', bg: params.get('bg') || 'light', sigil: 0, impact: 0, ribbonCol: 'orange' };

// ── 효과 목록 (어디에 쓸지 = 우리 게임 장면) ──
const FX = [
  { id: 'ribbon', name: '🎀 리본 꼬리', use: '스매시 공 뒤에 매끈한 빛 띠. 지금 공 꼬리(점 여러 개)를 바꾸거나, \'궤적 스킨\' 상품으로.', sub: { k: 'ribbonCol', v: [['orange', '주황'], ['blue', '파랑'], ['pink', '분홍'], ['mint', '민트']] } },
  { id: 'lightning', name: '⚡ 번개 꼬리', use: '공 뒤로 지지직 번개. 전설 탁구공·탁구채 효과 후보.' },
  { id: 'ring', name: '🌀 바운드 소용돌이', use: '공이 탁구대에 닿는 자리에 빙글 퍼지는 고리. 스매시·찬스볼 바운드.' },
  { id: 'glow', name: '💡 바닥 빛', use: '닿는 자리 탁구대가 잠깐 환해짐(대원칙 3: 빛이 바닥에 비치게).' },
  { id: 'smoke', name: '💨 몽글 연기', use: '바운드 자리에서 피어오르는 부드러운 연기. 스매시·낚시 물보라에도.' },
  { id: 'glint', name: '✨ 반짝 별', use: '칠 때 튀는 네 갈래 반짝이(새 그림). 지금 파티클과 섞어 쓰기.' },
  { id: 'sigil', name: '🔮 떨어질 자리 표시', use: '공이 떨어질 곳에 미리 빛나는 문양. 찬스볼 표시·승리 포즈 발밑·뽑기 전설.', sub: { k: 'sigil', v: [[0, '육각'], [1, '천체'], [2, '별'], [3, '물결'], [4, '빛무리'], [5, '사이버']] } },
  { id: 'dome', name: '🛡️ 빛 돔', use: '선수 둘레 반투명 돔. 승리 포즈 무대·혼자 하기 보호막·광장 이벤트.' },
  { id: 'shock', name: '🌊 화면 일렁임', use: '스매시 순간 화면이 물결처럼 일렁 + 살짝 번쩍. (화면 전체를 한 번 더 그려서 조금 무거움)' },
  { id: 'impact', name: '🎞️ 만화 한 컷', use: '스매시 순간 0.05초 만화 같은 한 장면. 매치 포인트·승리 결정 때만 쓰기 좋음. (화면 전체 효과)', sub: { k: 'impact', v: [[0, '시계'], [1, '사선 베기'], [2, '일식'], [3, '유리 깨짐'], [4, '지지직']] } },
  { id: 'fov', name: '🎥 카메라 쭉', use: '스매시 순간 화면이 살짝 당겨졌다 돌아옴(시야각 4도).' },
  { id: 'squash', name: '🫓 공 찌그러짐', use: '바운드 순간 공이 납작해졌다 돌아옴(0.12초).' },
  { id: 'stop', name: '⏸️ 잠깐 멈춤', use: '스매시 순간 화면 0.07초 멈춤. 손맛은 좋지만 실제 경기엔 반응 시간이 줄어 넣기 어려움 — 혼자 하기·연출 장면용.' },
];
const on = new Set((params.get('fx') || 'ribbon,ring,glow,smoke,glint,sigil,squash').split(',').filter(Boolean));

await document.fonts.load('20px Jua');

// ── 무대 (balls.html과 같은 탁구대) ──
const canvas = document.getElementById('c');
const R3 = new THREE.WebGLRenderer({ canvas, antialias: true });
R3.setPixelRatio(Math.min(window.devicePixelRatio, 2));
R3.shadowMap.enabled = true;
R3.shadowMap.type = THREE.PCFSoftShadowMap;
R3.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight('#fff7ea', '#8a6a4a', 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1dc', 1.5);
sun.position.set(-2, 5, 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 12 });
sun.shadow.bias = -0.0004;
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: '#c99a62' }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const top = new THREE.Mesh(new THREE.BoxGeometry(TABLE_W, 0.035, TABLE_L), new THREE.MeshLambertMaterial({ color: '#2a62b0' }));
top.position.y = TY - 0.0175;
top.receiveShadow = true;
scene.add(top);
for (const [w, l, x, z] of [[0.02, TABLE_L, -TABLE_W / 2 + 0.01, 0], [0.02, TABLE_L, TABLE_W / 2 - 0.01, 0], [TABLE_W, 0.02, 0, -TABLE_L / 2 + 0.01], [TABLE_W, 0.02, 0, TABLE_L / 2 - 0.01], [0.005, TABLE_L, 0, 0]]) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, TY + 0.0006, z);
  scene.add(m);
}
const net = new THREE.Mesh(new THREE.PlaneGeometry(TABLE_W + 0.3, 0.1525), new THREE.MeshLambertMaterial({ color: '#f4f4f4', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
net.position.set(0, TY + 0.076, 0);
scene.add(net);
for (const [x, z] of [[-0.6, -1], [0.6, -1], [-0.6, 1], [0.6, 1]]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, TY, 0.05), new THREE.MeshLambertMaterial({ color: '#333' }));
  m.position.set(x, TY / 2, z); scene.add(m);
}
function setBg(v) {
  opt.bg = v;
  const dark = v === 'dark';
  scene.background = new THREE.Color(dark ? '#1c2140' : '#efe3cc'); // 대원칙 2: 너무 어둡게 하지 않기
  scene.fog = new THREE.Fog(scene.background, 5, 16);
  hemi.intensity = dark ? 0.55 : 1.5;
  sun.intensity = dark ? 0.6 : 1.5;
  floor.material.color.set(dark ? '#3a3a4a' : '#c99a62');
}

// ── 카메라 + 화면 효과(composer) ──
const cam = new THREE.PerspectiveCamera(45, 1, 0.01, 60);
const CAMS = { side: { pos: [2.3, 1.75, 2.1], look: [0, TY, 0.1], fov: 45 }, game: { pos: [0.25, 1.45, 2.35], look: [0, 0.86, -0.4], fov: 60 } };
const composer = new EffectComposer(R3);
composer.addPass(new RenderPass(scene, cam));
composer.addPass(new OutputPass());
const post = createImpactPostPass();
composer.addPass(post);
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  R3.setSize(w, h, false);
  composer.setSize(w, h);
  cam.aspect = w / h;
  post.uniforms.uAspect.value = w / h;
  cam.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ── 효과 재료 ──
const atlas = createVfxTextureAtlas(matchMedia('(pointer: coarse)').matches);
const PAL = { orange: ['#b8431a', '#ff8a3d', '#fff2c8'], blue: ['#1a3fa0', '#4f8be8', '#eaf4ff'], pink: ['#a0216a', '#ff6fb5', '#fff0f8'], mint: ['#0a6e6a', '#3fe0c0', '#effff8'] };

// 🎀 리본 꼬리
const ribbonMat = createEnergyRibbonMaterial(atlas.noise, { scrollSpeed: 3 });
const ribbon = createRibbonTrail(22, ribbonMat);
scene.add(ribbon.mesh);
function setRibbonCol(k) {
  const [a, b, c] = PAL[k];
  ribbonMat.uniforms.uColorOuter.value.set(a); ribbonMat.uniforms.uColorMid.value.set(b); ribbonMat.uniforms.uColorHot.value.set(c);
}

// ⚡ 번개 꼬리 (두 줄)
const boltMat = createEnergyRibbonMaterial(atlas.noise, { colorOuter: '#6a4cff', colorMid: '#9fd4ff', colorHot: '#ffffff', scrollSpeed: 6, hdrBoost: 1.2 });
const bolts = [createLightningStrip(14, boltMat), createLightningStrip(14, boltMat)];
for (const b of bolts) scene.add(b.mesh);

// 🌀 바운드 소용돌이
const ringGeo = createPolarRingGeometry(0.0, 1, 72, 8);
const rings = Array.from({ length: 3 }, () => {
  const m = new THREE.Mesh(ringGeo, createGroundVortexMaterial(atlas.noise, { flowTex: atlas.flowmap, colorOuter: '#ff6a2a', colorMid: '#ffb03d', colorInner: '#ffe27a', colorHot: '#fffbe8', innerFade: 0.35, additive: false }));
  m.visible = false; m.renderOrder = 5; scene.add(m);
  return { m, t: 9 };
});

// 💡 바닥 빛
const glows = Array.from({ length: 3 }, () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: fxTex('glow'), color: '#ffcf7a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; scene.add(m);
  return { m, t: 9 };
});

// 💨 몽글 연기
const smokes = Array.from({ length: 10 }, () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), createSoftSmokeMaterial(atlas.smokePuff, { colorShadow: '#cdbba2', colorLit: '#fffaf0' }));
  m.visible = false; m.renderOrder = 6; scene.add(m);
  return { m, t: 9, v: new THREE.Vector3(), p: new THREE.Vector3(), s: 0.1 };
});

// ✨ 반짝 별
const glints = Array.from({ length: 10 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: atlas.starGlint, color: '#fff4c8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.visible = false; s.renderOrder = 7; scene.add(s);
  return { s, t: 9, v: new THREE.Vector3(), life: 0.4 };
});

// 🔮 떨어질 자리 표시
const sigilMat = createSdfSigilMaterial({ style: 0, coreColor: '#fffbe8', primaryColor: '#ff8a3d', secondaryColor: '#ff6fb5' });
const sigil = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), sigilMat);
sigil.rotation.x = -Math.PI / 2; sigil.visible = false; sigil.renderOrder = 4; scene.add(sigil);

// 🛡️ 빛 돔 (건너편 선수 자리)
const domeMat = createEnergyDomeMaterial(atlas.noise, { colorBase: '#ff9a3d', colorRim: '#ffd27a', colorHot: '#fffbe8', hdrBoost: 1.1 });
const dome = new THREE.Mesh(createEnergyDomeGeometry(0.55, 48, 20), domeMat);
dome.position.set(-0.15, 0.001, -TABLE_L / 2 - 0.7); dome.visible = false; dome.renderOrder = 8; scene.add(dome);
// 돔 안에 서 있는 사람 대신 작은 기둥
const stand = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.7, 6, 12), new THREE.MeshLambertMaterial({ color: '#ffd9b0' }));
stand.position.set(-0.15, 0.55, -TABLE_L / 2 - 0.7); stand.castShadow = true; scene.add(stand);

// ── 공과 가짜 랠리 ──
const ballWrap = new THREE.Group();
ballWrap.add(makeBall(BALLS[0].id));
scene.add(ballWrap);
const G = 8;
const rng = createSeededRng(7);
function trip(dir, smash) {
  const y0 = 0.98, yb = TY + BALL_R, y2 = smash ? 0.86 : 0.98;
  const z0 = -dir * 1.55, zb = dir * (smash ? 0.75 : 0.62), z2 = dir * 1.55;
  const t1 = smash ? 0.3 : 0.62, t2 = smash ? 0.2 : 0.34;
  const x0 = (rng() - 0.5) * 0.5, xb = (rng() - 0.5) * 0.9, x2 = (rng() - 0.5) * 0.4;
  const v1 = (yb - y0 + G * t1 * t1 / 2) / t1, v2 = (y2 - yb + G * t2 * t2 / 2) / t2;
  return {
    T: t1 + t2, t1, smash, bounce: new THREE.Vector3(xb, TY, zb), start: new THREE.Vector3(x0, y0, z0), bounced: false,
    at(t, out) {
      if (t < t1) { const k = t / t1; return out.set(x0 + (xb - x0) * k, y0 + v1 * t - G * t * t / 2, z0 + (zb - z0) * k); }
      const u = t - t1, k = u / t2;
      return out.set(xb + (x2 - xb) * k, yb + v2 * u - G * u * u / 2, zb + (z2 - zb) * k);
    },
  };
}
let dir = 1, cur = null, tt = 0;
const bp = new THREE.Vector3(), prevBp = new THREE.Vector3(), vel = new THREE.Vector3();
let fovKick = 0, squashT = 9, stopT = 0, shockT = 9, impactT = 9, now = 0;

function newTrip() {
  cur = trip(dir, opt.mode === 'smash');
  dir = -dir; tt = 0;
  onHit(cur.start, cur.smash);
}
function onHit(p, smash) {
  if (on.has('glint')) for (let i = 0; i < (smash ? 8 : 4); i++) {
    const g = glints.find((x) => x.t >= x.life) || glints[0];
    g.t = 0; g.life = 0.3 + rng() * 0.25;
    g.s.position.copy(p);
    const a = rng() * Math.PI * 2;
    g.v.set(Math.cos(a) * 1.2, Math.sin(a) * 0.9 + 0.4, (rng() - 0.5) * 0.8);
  }
  if (!smash) return;
  if (on.has('fov')) fovKick = 1;
  if (on.has('stop')) stopT = 0.07;
  if (on.has('shock') && setImpactTargetWorldPos(post, p, cam)) shockT = 0;
  if (on.has('impact')) impactT = 0;
}
function onBounce(p, smash) {
  const k = smash ? 1 : 0.65;
  if (on.has('ring')) { const r = rings.find((x) => x.t > 0.6) || rings[0]; r.t = 0; r.k = k; r.m.position.set(p.x, TY + 0.003, p.z); }
  if (on.has('glow')) { const g = glows.find((x) => x.t > 0.5) || glows[0]; g.t = 0; g.k = k; g.m.position.set(p.x, TY + 0.002, p.z); }
  if (on.has('smoke')) for (let i = 0; i < (smash ? 5 : 3); i++) {
    const s = smokes.find((x) => x.t > 0.9) || smokes[0];
    const a = rng() * Math.PI * 2;
    s.t = 0; s.s = 0.07 + rng() * 0.05;
    s.p.set(p.x + Math.cos(a) * 0.04, TY + 0.03, p.z + Math.sin(a) * 0.04);
    s.v.set(Math.cos(a) * 0.35 * k, 0.12 + rng() * 0.15, Math.sin(a) * 0.35 * k);
  }
  if (on.has('squash')) squashT = 0;
}

// ── 매 프레임 ──
let last = performance.now();
let frames = 0, fpsT = 0;
const camPos = new THREE.Vector3(), tmp = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const t0 = performance.now(); let dt = Math.min((t0 - last) / 1000, 0.05); last = t0;
  frames++; fpsT += dt;
  if (fpsT > 0.5) { document.getElementById('perf').textContent = `${Math.round(frames / fpsT)} fps · 그리기 ${R3.info.render.calls}번`; frames = 0; fpsT = 0; }
  if (stopT > 0) { stopT -= dt; dt = 0; } // ⏸️ 잠깐 멈춤: 시간이 안 흐름
  now += dt;

  // 공
  if (!cur) newTrip();
  tt += dt;
  if (tt >= cur.T) newTrip();
  prevBp.copy(bp);
  cur.at(tt, bp);
  if (!cur.bounced && tt >= cur.t1) { cur.bounced = true; onBounce(cur.bounce, cur.smash); }
  if (dt > 0) vel.subVectors(bp, prevBp).divideScalar(dt);
  ballWrap.position.copy(bp);
  // 🫓 공 찌그러짐
  squashT += dt;
  const sq = squashT < 0.12 ? Math.sin((1 - squashT / 0.12) * Math.PI / 2) : 0;
  ballWrap.scale.set(1 + 0.35 * sq, 1 - 0.4 * sq, 1 + 0.35 * sq);

  // 카메라
  const C = CAMS[opt.cam];
  fovKick = Math.max(0, fovKick - dt * 5);
  cam.fov = C.fov - 4 * Math.sin(fovKick * Math.PI);
  cam.position.set(...C.pos);
  cam.lookAt(...C.look);
  cam.updateProjectionMatrix();
  cam.getWorldPosition(camPos);

  // 🎀 리본
  ribbon.mesh.visible = on.has('ribbon');
  if (ribbon.mesh.visible) { ribbon.push(bp, camPos, cur.smash ? 0.07 : 0.05); ribbonMat.uniforms.uTime.value = now; ribbonMat.uniforms.uOpacity.value = cur.smash ? 1 : 0.7; }
  // ⚡ 번개
  const bOn = on.has('lightning') && vel.lengthSq() > 0.01;
  for (let i = 0; i < 2; i++) {
    bolts[i].mesh.visible = bOn;
    if (!bOn) continue;
    tmp.copy(vel).normalize().multiplyScalar(-0.45).add(bp);
    bolts[i].update(bp, tmp, { cameraPos: camPos, seed: Math.floor(now * 24) * 7 + i * 101, jitter: 0.035, widthStart: 0.022, widthEnd: 0.004 });
  }
  boltMat.uniforms.uTime.value = now;
  // 🌀 소용돌이
  for (const r of rings) {
    r.t += dt;
    r.m.visible = r.t < 0.6;
    if (!r.m.visible) continue;
    const k = r.t / 0.6;
    r.m.scale.setScalar((0.05 + 0.25 * easeOutExpo(k)) * r.k);
    const u = r.m.material.uniforms;
    u.uTime.value = now; u.uDissolve.value = k * k; u.uOpacity.value = 1 - k * k;
  }
  // 💡 바닥 빛
  for (const g of glows) {
    g.t += dt;
    g.m.visible = g.t < 0.5;
    if (!g.m.visible) continue;
    const k = g.t / 0.5;
    g.m.scale.setScalar(0.55 * g.k * (0.7 + 0.3 * easeOutCubic(k)));
    g.m.material.opacity = pulseEnvelope(g.t, 0, 0.03, 0.08, 0.5) * 0.9;
  }
  // 💨 연기
  for (const s of smokes) {
    s.t += dt;
    s.m.visible = s.t < 0.9;
    if (!s.m.visible) continue;
    const k = s.t / 0.9;
    s.v.multiplyScalar(Math.exp(-dt * 3));
    s.p.addScaledVector(s.v, dt);
    s.m.position.copy(s.p);
    s.m.quaternion.copy(cam.quaternion);
    s.m.scale.setScalar(s.s * (1 + 1.6 * easeOutCubic(k)));
    const u = s.m.material.uniforms;
    u.uDissolve.value = k * 0.9; u.uOpacity.value = Math.min(1, s.t / 0.06) * 0.85;
  }
  // ✨ 반짝
  for (const g of glints) {
    g.t += dt;
    g.s.visible = g.t < g.life;
    if (!g.s.visible) continue;
    g.v.multiplyScalar(Math.exp(-dt * 4));
    g.s.position.addScaledVector(g.v, dt);
    const k = g.t / g.life;
    g.s.scale.setScalar(0.09 * Math.sin(k * Math.PI));
    g.s.material.rotation = k * 1.2;
  }
  // 🔮 떨어질 자리 (공이 출발할 때부터 보이고, 닿은 뒤 0.25초 사라짐)
  sigil.visible = on.has('sigil') && tt < cur.t1 + 0.25;
  if (sigil.visible) {
    sigil.position.set(cur.bounce.x, TY + 0.004, cur.bounce.z);
    sigilMat.uniforms.uTime.value = now;
    sigilMat.uniforms.uIntensity.value = tt < cur.t1 ? Math.min(1, tt / 0.12) : 1 - (tt - cur.t1) / 0.25;
    sigil.scale.setScalar(tt < cur.t1 ? 1 : 1 + (tt - cur.t1) * 2);
  }
  // 🛡️ 돔
  dome.visible = on.has('dome');
  if (dome.visible) { domeMat.uniforms.uTime.value = now; domeMat.uniforms.uOpacity.value = 0.75 + 0.15 * Math.sin(now * 3); }

  // 🌊 화면 일렁임 · 🎞️ 만화 한 컷
  shockT += dt; impactT += dt;
  const u = post.uniforms;
  resetImpactPostUniforms(post);
  u.uTime.value = now;
  if (shockT < 0.5) {
    const k = shockT / 0.5;
    u.uShockwaveProgress.value = easeOutCubic(k);
    u.uShockwaveStrength.value = 0.55;
    u.uChroma.value = 0.006 * (1 - k);
    u.uFlash.value = 0.22 * Math.max(0, 1 - shockT / 0.12);
  }
  if (impactT < 0.06) { u.uImpactFrame.value = 1; u.uImpactMode.value = opt.impact; setImpactTargetWorldPos(post, bp, cam); }
  const postOn = shockT < 0.5 || impactT < 0.06;
  if (postOn) composer.render(); else R3.render(scene, cam); // 쓸 때만 화면 전체 효과 (평소엔 가볍게)
}

// ── 단추 · 목록 ──
const list = document.getElementById('fxlist');
for (const f of FX) {
  const el = document.createElement('div');
  el.className = 'fx'; el.dataset.id = f.id;
  el.innerHTML = `<div class="t">${f.name}<span class="k"></span></div><div class="d">${f.use}</div>`;
  if (f.sub) {
    const sub = document.createElement('div');
    sub.className = 'sub';
    for (const [v, label] of f.sub.v) {
      const b = document.createElement('button');
      b.textContent = label; b.dataset.sk = f.sub.k; b.dataset.sv = v;
      b.onclick = (e) => { e.stopPropagation(); opt[f.sub.k] = v; on.add(f.id); applySub(); refresh(); };
      sub.appendChild(b);
    }
    el.appendChild(sub);
  }
  el.onclick = () => { on.has(f.id) ? on.delete(f.id) : on.add(f.id); refresh(); };
  list.appendChild(el);
}
function applySub() {
  setRibbonCol(opt.ribbonCol);
  sigilMat.uniforms.uStyle.value = opt.sigil;
}
function refresh() {
  for (const el of list.children) {
    const o = on.has(el.dataset.id);
    el.classList.toggle('on', o);
    el.querySelector('.k').textContent = o ? '켬' : '끔';
    el.querySelectorAll('.sub button').forEach((b) => b.classList.toggle('on', String(opt[b.dataset.sk]) === b.dataset.sv));
  }
  document.querySelectorAll('.btns button[data-k]').forEach((b) => b.classList.toggle('on', opt[b.dataset.k] === b.dataset.v));
  const q = new URLSearchParams({ fx: [...on].join(',') });
  for (const k of ['mode', 'cam', 'bg']) if (opt[k] !== { mode: 'smash', cam: 'side', bg: 'light' }[k]) q.set(k, opt[k]);
  history.replaceState(null, '', '?' + q);
}
document.querySelectorAll('.btns button[data-k]').forEach((b) => {
  b.onclick = () => { opt[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'bg') setBg(b.dataset.v); refresh(); };
});
document.getElementById('all').onclick = () => { FX.forEach((f) => on.add(f.id)); refresh(); };
document.getElementById('none').onclick = () => { on.clear(); refresh(); };

setBg(opt.bg);
applySub();
refresh();
resize();
ribbon.reset(new THREE.Vector3(0, 1, 0));
window.__vfx = { on, opt, fire: () => newTrip() };
frame();
