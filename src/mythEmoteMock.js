// 🔴 전설·신화급 감정표현 시안 페이지 (myth-emote-mock.html, docs/dev/emotes-myth.md)
// 4.5초 통일 · 🎤 월드 투어 / 💥 히어로 랜딩 / 🎩 신사의 매너 / 🔦 어둠 속의 검
import * as THREE from 'three';
import { makeCharacter } from './scene.js';
import { applyLook } from './items.js';
import { initAudio } from './audio.js';
import { MYTH_DUR, MYTH_LIST, MYTH_RADIUS, playMythEmote } from './mythEmotes.js';

const canvas = document.getElementById('c');
const dimEl = document.getElementById('dim');
const flashEl = document.getElementById('flash');
const barsEl = document.getElementById('bars');
const statsEl = document.getElementById('stats');
const phaseEl = document.getElementById('phase');
const scrubEl = document.getElementById('scrub');
const timeTxtEl = document.getElementById('time-txt');
const nickEl = document.getElementById('nick');
const saberRow = document.getElementById('saber-row');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const skyColor = new THREE.Color('#8ec5f8');
const scene = new THREE.Scene();
scene.background = skyColor;
scene.fog = new THREE.Fog('#8ec5f8', 18, 48);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 100);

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

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(24, 48),
  new THREE.MeshLambertMaterial({ color: '#c7b89c' }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const guide = new THREE.Mesh(
  new THREE.RingGeometry(MYTH_RADIUS - 0.04, MYTH_RADIUS + 0.04, 64),
  new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
);
guide.rotation.x = -Math.PI / 2;
guide.position.y = 0.01;
scene.add(guide);

// 주인공 캐릭터
const hero = makeCharacter('#e84545');
applyLook(hero, { head: 'head_crown', face: 'face_cool', paddle: 'paddle_red' });
scene.add(hero.group);

// 가짜 조연 최대 8명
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
  c.group.rotation.y += Math.PI;
  scene.add(c.group);
  allExtras.push(c);
}

// 상태
let currentId = 'world_tour';
let mode = 'plaza';
let extraCount = 8;
let saberColor = 'red';
let soundOn = true;
let paused = false;
let simT = 0;
let activeMyth = null;

// 카메라 오빗
let yaw = 0.28, pitch = 0.22, camDist = 7.6;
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
  camDist = Math.max(2.2, Math.min(14, camDist + e.deltaY * 0.004));
}, { passive: true });

function setDayNight(night) {
  skyColor.set(night ? '#12182b' : '#8ec5f8');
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

function restart() {
  if (activeMyth) { activeMyth.clear(); activeMyth = null; }
  hero.group.position.set(0, 0, 0);
  hero.group.rotation.set(0, 0, 0);
  saberRow.style.display = currentId === 'lightsaber' ? 'flex' : 'none';
  const extras = syncExtras();
  simT = 0;
  paused = false;
  scrubEl.max = String(MYTH_DUR);
  scrubEl.value = '0';
  barsEl.classList.toggle('on', mode === 'victory');
  activeMyth = playMythEmote(currentId, {
    char: hero,
    scene,
    camera,
    mode,
    nick: nickEl.value.trim() || '스매시왕',
    extras,
    color: saberColor,
    sound: soundOn,
  });
}

// UI 바인딩
const tabsEl = document.getElementById('myth-tabs');
for (const m of MYTH_LIST) {
  const b = document.createElement('button');
  b.textContent = `${m.emo} ${m.name}`;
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
document.getElementById('sb-red').onclick = () => {
  initAudio(); saberColor = 'red';
  document.getElementById('sb-red').classList.add('on');
  document.getElementById('sb-blue').classList.remove('on');
  restart();
};
document.getElementById('sb-blue').onclick = () => {
  initAudio(); saberColor = 'blue';
  document.getElementById('sb-blue').classList.add('on');
  document.getElementById('sb-red').classList.remove('on');
  restart();
};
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
  if (currentId === 'world_tour') {
    if (t < 0.6) return '① LED 무대 전개 + 4면 전광판 하강 "철컹"';
    if (t < 0.9) return '② 0.3초 정적 (조명 소등)';
    if (t < 2.6) return '③ 💥 절정! 전광판 점등 + 빛기둥 6개 + 조연 응원봉';
    if (t < 3.3) return '④ 한 바퀴 점프 피날레';
    return '⑤ 착지 + 색종이 대포 + 마이크 하늘로 정지';
  }
  if (currentId === 'hero_landing') {
    if (t < 0.5) return '① 유성 수직 낙하!';
    if (t < 1.5) return '② 💥 주먹 바닥 쾅! 방사형 크랙 + 먼지 폭발 (1초 숙임)';
    if (t < 2.5) return '③ 천천히 고개 들어 정면 응시 + 안광 "칭!"';
    return '④ 히어로 랜딩 마무리 포즈';
  }
  if (currentId === 'kingsman') {
    if (t < 1.3) return '① 절도 있게 걸어가 자물쇠 "철컥·딸깍" 잠금';
    if (t < 2.3) return '② 단추 채우기 · 옷매무새 정리';
    if (t < 3.3) return '③ 검은 장우산 빙글 돌려 정조준';
    return '④ 🍺 마지막 1.2초! 어두운 펍 스포트라이트 전환';
  }
  if (t < 1.2) return '① 칠흑 암전 + 거친 호흡 "스읍… 하아…"';
  if (t < 1.65) return '② ⚡ "부우웅—츠지지직!" 광선검 기동';
  return '③ 얼굴 반쪽 단색 림 라이트 + 눈빛 포스터 컷';
}

// URL 파라미터 (?id=world_tour|hero_landing|kingsman|lightsaber&mode=victory&night=1&color=blue)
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
if (sp.get('color') === 'blue') {
  saberColor = 'blue';
  document.getElementById('sb-blue').classList.add('on');
  document.getElementById('sb-red').classList.remove('on');
}
restart();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastNow = performance.now(), frames = 0, fpsAt = lastNow, fpsVal = 60;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  frames++;
  if (now - fpsAt >= 500) {
    fpsVal = Math.round((frames * 1000) / (now - fpsAt));
    frames = 0; fpsAt = now;
  }

  if (!paused) {
    simT += dt;
    if (simT >= MYTH_DUR + 0.6) restart();
  }

  const clampedT = Math.min(simT, MYTH_DUR);
  scrubEl.value = String(clampedT.toFixed(2));
  timeTxtEl.textContent = `${clampedT.toFixed(1)}s`;
  phaseEl.textContent = phaseLabel(clampedT);

  const fx = activeMyth ? activeMyth.tick(clampedT) : { flash: 0, invert: false, shake: 0, dim: 0, camHint: {} };
  guide.visible = mode === 'plaza';

  // 카메라 업데이트
  const sx = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
  const sy = fx.shake ? (Math.random() - 0.5) * fx.shake : 0;
  if (mode === 'victory') {
    const zOff = fx.camHint?.zoom || 0;
    const baseZ = currentId === 'world_tour' ? 4.6 : 3.2;
    camera.position.set(0.35 + sx, (currentId === 'world_tour' ? 1.55 : 1.18) + sy, -(baseZ - zOff));
    camera.lookAt(0, currentId === 'world_tour' ? 1.35 : 0.95, 0);
  } else {
    const r = camDist;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * r + sx,
      Math.sin(pitch) * r + 1.0 + sy,
      -Math.cos(yaw) * Math.cos(pitch) * r,
    );
    camera.lookAt(0, 1.15, 0);
  }

  dimEl.style.opacity = String((fx.dim || 0).toFixed(3));
  flashEl.style.opacity = String(((fx.flash || 0) * 0.65).toFixed(3));
  canvas.style.filter = fx.invert ? 'invert(1) contrast(1.6)' : '';

  renderer.render(scene, camera);
  statsEl.textContent = `${fpsVal}fps · dc ${renderer.info.render.calls}`;
}
requestAnimationFrame(loop);
