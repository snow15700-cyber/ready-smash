// 🔴 신화급 감정표현 시안 페이지 (myth-emote-mock.html, docs/dev/emotes-myth.md)
// 광장판 10초(+10초 여운) / 승리 포즈판 4.5초 · 낮/밤 · 조연 0~8명 · 소리 · FPS/드로우콜 측정
import * as THREE from 'three';
import { makeCharacter } from './scene.js';
import { applyLook } from './items.js';
import { initAudio } from './audio.js';
import { MYTH_DUR, MYTH_LIST, MYTH_RADIUS, createMythAfterglow, playMythEmote } from './mythEmotes.js';

const canvas = document.getElementById('c');
const dimEl = document.getElementById('dim');
const flashEl = document.getElementById('flash');
const barsEl = document.getElementById('bars');
const statsEl = document.getElementById('stats');
const phaseEl = document.getElementById('phase');
const scrubEl = document.getElementById('scrub');
const timeTxtEl = document.getElementById('time-txt');
const nickEl = document.getElementById('nick');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8ec5f8');
scene.fog = new THREE.Fog('#8ec5f8', 18, 48);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 100);

// 고정 조명 (실제 게임과 같이 2개만 유지 — 동적 변경 0)
const hemi = new THREE.HemisphereLight('#ffffff', '#6d8a68', 0.92);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff8eb', 1.15);
sun.position.set(6, 11, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 30;
sun.shadow.camera.left = -8; sun.shadow.camera.right = 8;
sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
scene.add(sun);

// 광장 바닥 + 반경 4m 안내선
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(24, 48),
  new THREE.MeshLambertMaterial({ color: '#c7b89c' }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const guide = new THREE.Mesh(
  new THREE.RingGeometry(MYTH_RADIUS - 0.04, MYTH_RADIUS + 0.04, 64),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
);
guide.rotation.x = -Math.PI / 2;
guide.position.y = 0.01;
scene.add(guide);

// 주인공 캐릭터 (모자·얼굴 착용)
const hero = makeCharacter('#e84545');
applyLook(hero, { head: 'head_crown', face: 'face_cool', paddle: 'paddle_red' });
scene.add(hero.group);

// 가짜 조연 최대 8명 (모자를 써서 천뢰일섬 모자 떨어짐 연출이 바로 보이게!)
const EXTRA_HATS = ['head_chef', 'head_cap', 'head_wizard', 'head_beret', 'head_beanie', 'head_cowboy', 'head_santa', 'head_ribbon'];
const EXTRA_FACES = ['face_happy', 'face_wink', 'face_sparkle', 'face_cool', 'face_happy', 'face_wink', 'face_sparkle', 'face_cool'];
const allExtras = [];
for (let i = 0; i < 8; i++) {
  const c = makeCharacter('#3b82f6');
  applyLook(c, { head: EXTRA_HATS[i % EXTRA_HATS.length], face: EXTRA_FACES[i % EXTRA_FACES.length] });
  const ang = -Math.PI * 0.78 + (i / 7) * Math.PI * 1.56;
  const dist = i % 2 === 0 ? 2.55 : 3.25;
  c.group.position.set(Math.sin(ang) * dist, 0, Math.cos(ang) * dist);
  c.group.lookAt(0, 0, 0);
  c.group.rotation.y += Math.PI; // makeCharacter 앞 = -z 이므로 주인공 쪽을 바라보게
  scene.add(c.group);
  allExtras.push(c);
}

// 상태
let currentId = 'samurai';
let mode = 'plaza'; // 'plaza' | 'victory'
let extraCount = 8;
let soundOn = true;
let paused = false;
let simT = 0;
let activeMyth = null;
let afterglow = null;

// 카메라 오빗
let yaw = 0.32, pitch = 0.24, camDist = 8.4;
let dragging = false, px = 0, py = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; px = e.clientX; py = e.clientY; initAudio(); });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  yaw -= (e.clientX - px) * 0.006;
  pitch = Math.max(0.06, Math.min(1.15, pitch + (e.clientY - py) * 0.005));
  px = e.clientX; py = e.clientY;
});
canvas.addEventListener('wheel', (e) => {
  camDist = Math.max(2.6, Math.min(14, camDist + e.deltaY * 0.004));
}, { passive: true });

const skyColor = new THREE.Color('#8ec5f8');
function setDayNight(night) {
  skyColor.set(night ? '#12182b' : '#8ec5f8');
  if (scene.background?.isColor) scene.background.copy(skyColor);
  scene.fog.color.copy(skyColor);
  hemi.intensity = night ? 0.45 : 0.92;
  sun.intensity = night ? 0.55 : 1.15;
  ground.material.color.set(night ? '#3d4458' : '#c7b89c');
  document.getElementById('bg-day').classList.toggle('on', !night);
  document.getElementById('bg-night').classList.toggle('on', night);
}

function syncExtras() {
  const show = mode === 'plaza' ? extraCount : 0;
  allExtras.forEach((c, i) => { c.group.visible = i < show; });
  return allExtras.slice(0, show);
}

function totalDur() {
  return mode === 'plaza' ? MYTH_DUR.plaza + MYTH_DUR.afterglow : MYTH_DUR.victory;
}

function restart() {
  if (activeMyth) { activeMyth.clear(); activeMyth = null; }
  if (afterglow) { afterglow.clear(); afterglow = null; }
  scene.background = skyColor;
  hero.group.position.set(0, 0, 0);
  hero.group.rotation.set(0, 0, 0);
  const extras = syncExtras();
  simT = 0;
  paused = false;
  scrubEl.max = String(totalDur());
  scrubEl.value = '0';
  barsEl.classList.toggle('on', mode === 'victory');
  activeMyth = playMythEmote(currentId, {
    char: hero,
    scene,
    camera,
    mode,
    nick: nickEl.value.trim() || '스매시왕',
    extras,
    sound: soundOn,
  });
  if (mode === 'plaza') afterglow = createMythAfterglow(scene, currentId);
}

// UI 바인딩
const tabsEl = document.getElementById('myth-tabs');
for (const m of MYTH_LIST) {
  const b = document.createElement('button');
  b.textContent = `${m.emo} ${m.name}${m.ready ? '' : ' (예정)'}`;
  b.disabled = !m.ready;
  if (m.id === currentId) b.classList.add('on');
  b.onclick = () => {
    initAudio();
    currentId = m.id;
    tabsEl.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    restart();
  };
  tabsEl.appendChild(b);
}

document.getElementById('m-plaza').onclick = () => {
  initAudio(); mode = 'plaza';
  document.getElementById('m-plaza').classList.add('on');
  document.getElementById('m-victory').classList.remove('on');
  camDist = 8.4; yaw = 0.32; pitch = 0.24;
  restart();
};
document.getElementById('m-victory').onclick = () => {
  initAudio(); mode = 'victory';
  document.getElementById('m-victory').classList.add('on');
  document.getElementById('m-plaza').classList.remove('on');
  restart();
};
document.getElementById('bg-day').onclick = () => setDayNight(false);
document.getElementById('bg-night').onclick = () => setDayNight(true);
document.getElementById('btn-sound').onclick = (e) => {
  initAudio();
  soundOn = !soundOn;
  e.target.textContent = soundOn ? '🔊 소리 ON' : '🔇 소리 OFF';
  e.target.classList.toggle('on', soundOn);
};
document.querySelectorAll('[data-ex]').forEach((b) => {
  b.onclick = () => {
    initAudio();
    extraCount = Number(b.dataset.ex);
    document.querySelectorAll('[data-ex]').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    restart();
  };
});
document.getElementById('btn-play').onclick = () => { initAudio(); restart(); };
document.getElementById('btn-pause').onclick = (e) => {
  paused = !paused;
  e.target.textContent = paused ? '▶' : '⏸';
};
scrubEl.oninput = () => {
  paused = true;
  document.getElementById('btn-pause').textContent = '▶';
  simT = Number(scrubEl.value);
};

function phaseLabel(t) {
  if (currentId === 'winter') {
    if (mode === 'victory') {
      if (t < 0.7) return '① 얼음 마법진·빙산 솟구침';
      if (t < 1.0) return '② 0.3초 정적 (눈보라 정지)';
      if (t < 2.2) return '③ 💥 "쨍!!" 흑백 임팩트 + 수정 기단 상승';
      return '④ 수정 기단 위 도도한 마무리 자세';
    }
    if (t < 2.0) return '① 예고·빙결 (4m 6각 마법진 + 빙산 12개)';
    if (t < 3.7) return '② 눈보라 응축 (이중 결정 고리 + 조연 오들오들)';
    if (t < 4.0) return '③ 0.3초 정적 (얼어붙듯 정지)';
    if (t < 7.2) return '④ 💥 "쨍!!" 수정 기단 + 조연 8명 얼음 감옥!';
    if (t < 8.5) return '⑤ "와장창!" 조연 얼음 파열 + 환호';
    if (t < 10.0) return '⑥ 수정 기단 마무리 자세';
    if (t < 10.6) return '⑦ 무대 접힘';
    return '⑧ 10초 여운 (발밑 서리 결정 + 눈송이)';
  }
  if (currentId === 'meteor') {
    if (mode === 'victory') {
      if (t < 0.7) return '① 붉은 암반 + 거대 3D 위성 강림';
      if (t < 1.0) return '② 0.3초 정적 (암석 파편 18개 부유)';
      if (t < 2.0) return '③ 💥 팔 끌어내리기 + 화염 운석우 "콰과광!!"';
      return '④ 공중 부양 + 암석 공전 군림 자세';
    }
    if (t < 2.0) return '① 예고·강림 (4m 균열 암반 + 거대 3D 위성)';
    if (t < 3.7) return '② 행성 분쇄 (보라 광선 + 파편·조연 무중력 부유!)';
    if (t < 4.0) return '③ 0.3초 정적 (파편·조연 공중 정지)';
    if (t < 6.5) return '④ 💥 운석우 "콰과광!!" + 조연 중력 해제 착지';
    if (t < 8.5) return '⑤ 보라 중력장 공중 부양 군림';
    if (t < 10.0) return '⑥ 암석 4개 공전 마무리 자세';
    if (t < 10.6) return '⑦ 무대 접힘';
    return '⑧ 10초 여운 (보라·용암 균열 + 발목 돌 공전)';
  }
  if (mode === 'victory') {
    if (t < 0.7) return '① 보름달 하늘·먹물 전개 + 웅크림';
    if (t < 1.0) return '② 0.3초 정적 (단풍잎 정지)';
    if (t < 1.8) return '③ 💥 절정! 3연 발도 + 흑백 임팩트';
    if (t < 2.55) return '④ 등 돌린 납도 "찰칵!" + 낙관';
    return '⑤ 어깨 너머 무사 마무리 자세';
  }
  if (t < 2.0) return '① 예고·전개 (4m 먹물 바닥 + 핏빛 보름달 하늘)';
  if (t < 3.7) return '② 달아오름 (단풍잎 회오리 + 조연 대치)';
  if (t < 4.0) return '③ 0.3초 정적 (모든 움직임 정지)';
  if (t < 6.0) return '④ 💥 절정! 초대형 3연 검기 + 낙관 "一閃"';
  if (t < 8.5) return '⑤ 납도 "찰칵!" → 조연 모자 스르륵 + 단체 털썩!';
  if (t < 10.0) return '⑥ 마무리 자세 (어깨 너머 정지)';
  if (t < 10.6) return '⑦ 무대 접힘';
  return '⑧ 10초 여운 (걸을 때마다 발밑 먹물 파문 + 단풍잎)';
}

// URL 파라미터로 초기 상태 제어 (?id=winter&mode=victory&night=1&t=4.2&ex=8)
const sp = new URLSearchParams(location.search);
if (sp.get('id') && MYTH_LIST.some((m) => m.id === sp.get('id'))) {
  currentId = sp.get('id');
  tabsEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', MYTH_LIST[i].id === currentId));
}
if (sp.get('mode') === 'victory') {
  mode = 'victory';
  document.getElementById('m-victory').classList.add('on');
  document.getElementById('m-plaza').classList.remove('on');
}
if (sp.get('night') === '1') setDayNight(true);
if (sp.has('ex')) {
  extraCount = Math.max(0, Math.min(8, Number(sp.get('ex')) || 0));
  document.querySelectorAll('[data-ex]').forEach((x) => x.classList.toggle('on', Number(x.dataset.ex) === extraCount));
}
restart();
if (sp.has('t')) {
  simT = Number(sp.get('t')) || 0;
  paused = true;
  document.getElementById('btn-pause').textContent = '▶';
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastNow = performance.now();
let frames = 0, fpsAt = lastNow, fpsVal = 60;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  frames++;
  if (now - fpsAt >= 500) {
    fpsVal = Math.round((frames * 1000) / (now - fpsAt));
    frames = 0; fpsAt = now;
  }

  const maxT = totalDur();
  if (!paused) {
    simT += dt;
    if (simT >= maxT) restart();
  }

  scrubEl.value = String(simT.toFixed(2));
  timeTxtEl.textContent = `${simT.toFixed(1)}s`;
  phaseEl.textContent = phaseLabel(simT);

  let fx = { flash: 0, invert: false, shake: 0, dim: 0, bgActive: false };
  if (activeMyth) {
    if (simT <= activeMyth.dur) {
      fx = activeMyth.tick(simT);
    } else {
      activeMyth.clear();
      activeMyth = null;
    }
  }
  // 사용자 확정(12/27): 하늘(scene.background)만 교체, 광장 바닥은 그대로 유지!
  ground.visible = true;
  guide.visible = mode === 'plaza';

  // 광장 10초 여운 데모: 10.6초 이후 원형으로 천천히 걸으며 발자국 흔적 시연
  if (mode === 'plaza' && simT > MYTH_DUR.plaza && afterglow) {
    const wt = simT - MYTH_DUR.plaza;
    const ang = wt * 0.9;
    hero.group.position.set(Math.sin(ang) * 2.1, Math.abs(Math.sin(wt * 7)) * 0.08, Math.cos(ang) * 2.1 - 2.1);
    hero.group.rotation.y = ang + Math.PI * 0.5;
    afterglow.tick(paused ? 0 : dt, hero.group.position, wt);
  }

  // 카메라 업데이트
  if (mode === 'victory') {
    const zoomIn = simT > 0.95 && simT < 2.2 ? 0.5 : 0;
    const sx = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
    const sy = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
    camera.position.set(0.65 + sx, 1.25 + sy, -(3.7 - zoomIn));
    camera.lookAt(0, 1.05, 0.25);
  } else {
    const r = camDist;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * r,
      Math.sin(pitch) * r + 1.0,
      -Math.cos(yaw) * Math.cos(pitch) * r,
    );
    camera.lookAt(0, 1.15, 0);
  }

  // 화면 오버레이 (동적 조명 0개, CSS 겹으로 가볍게)
  dimEl.style.opacity = String(fx.dim.toFixed(3));
  flashEl.style.opacity = String((fx.flash * 0.65).toFixed(3));
  canvas.style.filter = fx.invert ? 'invert(1) contrast(1.6)' : '';

  renderer.render(scene, camera);
  statsEl.textContent = `${fpsVal}fps · dc ${renderer.info.render.calls}`;
}
requestAnimationFrame(loop);
