// 🏆 신규 전설 2종 · 신화 3종 단독 시안 페이지 (emotes-new-mock.html)
// 실제 makeCharacter / makeOutfit / makeFace 재사용 + 타임라인 스크러버 + 2v2 팀원 합류 + 광장 15m 공유 시점 + 가챠샵 섬광 시뮬레이션
import * as THREE from 'three';
import { makeCharacter } from './scene.js';
import { makeOutfit } from './outfits.js';
import { makeFace } from './faces.js';
import { EMOTES_NEW, EMOTE_NEW_IDS, playNewEmote } from './emotesNew.js';

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#131722');
scene.fog = new THREE.Fog('#131722', 18, 52);

const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.08, 120);
camera.position.set(0.45, 1.48, -2.7);
camera.lookAt(0, 0.85, 0);

// 조명 (주광 + 캐릭터 윤곽을 살리는 따뜻한 림라이트)
const hemi = new THREE.HemisphereLight('#fff6e8', '#2a3044', 1.45);
const sun = new THREE.DirectionalLight('#fff2db', 1.65);
sun.position.set(-2.5, 8.5, -4.5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const rimLight = new THREE.DirectionalLight('#ffd9a0', 1.15);
rimLight.position.set(2.4, 3.6, 3.8);
scene.add(hemi, sun, rimLight);

// 바닥 (어두운 아레나 슬레이트)
const floorCv = document.createElement('canvas'); floorCv.width = floorCv.height = 512;
const fg = floorCv.getContext('2d');
fg.fillStyle = '#1b202e'; fg.fillRect(0, 0, 512, 512);
fg.strokeStyle = 'rgba(255,255,255,0.05)'; fg.lineWidth = 3;
for (let i = 0; i <= 512; i += 64) { fg.beginPath(); fg.moveTo(i, 0); fg.lineTo(i, 512); fg.stroke(); fg.beginPath(); fg.moveTo(0, i); fg.lineTo(512, i); fg.stroke(); }
const floorTex = new THREE.CanvasTexture(floorCv);
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(8, 8);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ map: floorTex }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(floor);

// 탁구대(배경 참조용)
const tableG = new THREE.Group();
const tblTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 2.74), new THREE.MeshLambertMaterial({ color: '#1b4e96' }));
tblTop.position.set(0, 0.76, 2.55); tblTop.receiveShadow = true;
const net = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.15, 0.03), new THREE.MeshBasicMaterial({ color: '#eef2ff', transparent: true, opacity: 0.72 }));
net.position.set(0, 0.86, 2.55);
tableG.add(tblTop, net);
scene.add(tableG);

// 캐릭터 & 2v2 팀원
const mainChar = makeCharacter('#e0333c');
mainChar.setHold(true);
mainChar.setFace(makeFace('happy'));
scene.add(mainChar.group);

const mateChar = makeCharacter('#2f6fe0');
mateChar.setHold(true);
mateChar.setFace(makeFace('wink'));
mateChar.group.position.set(1.15, 0, 0.55);
mateChar.group.visible = false;
scene.add(mateChar.group);

// UI 참조
const emoteRow = document.getElementById('emote-row');
const outfitSel = document.getElementById('outfit-sel');
const modeSel = document.getElementById('mode-sel');
const matchBox = document.getElementById('match-box');
const inScore = document.getElementById('in-score');
const inRally = document.getElementById('in-rally');
const btnSnd = document.getElementById('btn-snd');
const btnPlay = document.getElementById('btn-play');
const btnReplay = document.getElementById('btn-replay');
const scrub = document.getElementById('scrub');
const timeLbl = document.getElementById('time-lbl');
const subInfo = document.getElementById('sub-info');
const mockRes = document.getElementById('mock-result');
const mrScore = document.getElementById('mr-score');

let curId = new URLSearchParams(location.search).get('id') || 't1_myth';
if (!EMOTES_NEW[curId]) curId = 't1_myth';
let soundOn = true;
let playing = true;
let age = 0;
let active = null;
let lastNow = performance.now();

function applyOutfit(id) {
  mainChar.setOutfit(id === 'none' ? null : makeOutfit(id, mainChar));
  mainChar.setFace(makeFace('happy'));
  mainChar.setHold(true);
}

// 버튼 생성
EMOTE_NEW_IDS.forEach((id) => {
  const def = EMOTES_NEW[id];
  const b = document.createElement('button');
  b.dataset.id = id;
  b.className = `g-${def.grade}`;
  b.textContent = `${def.grade === 'myth' ? '신화' : '전설'} · ${def.name}`;
  b.addEventListener('click', () => startEmote(id));
  emoteRow.appendChild(b);
});

function syncUi() {
  const def = EMOTES_NEW[curId];
  emoteRow.querySelectorAll('button[data-id]').forEach((b) => b.classList.toggle('active', b.dataset.id === curId));
  scrub.max = String(def.len);
  subInfo.textContent = `${def.grade === 'myth' ? '신화 풀 컷신' : '전설 1컷 카메라'} · ${def.len.toFixed(1)}s`;
  matchBox.classList.toggle('show', curId === 'arcade' && modeSel.value.startsWith('victory'));
  btnSnd.textContent = `소리: ${soundOn ? '켜짐' : '꺼짐'}`;
}

function showResultMock(state) {
  mockRes.classList.remove('hidden', 'up');
  if (state === 'hidden') mockRes.classList.add('hidden');
  else if (state === 'up') mockRes.classList.add('up');
}

function startEmote(id = curId) {
  curId = id;
  active?.clear();
  active = null;
  age = 0;
  playing = true;
  const def = EMOTES_NEW[id];
  const mode = modeSel.value;

  // 신화급 전용 무대(배경 그림 포함)에서는 기본 바닥·탁구대를 숨겨 시네마틱 몰입 극대화
  const dedicatedStage = !!(def.backdrop && mode !== 'plaza_near');
  floor.visible = !dedicatedStage;
  tableG.visible = !dedicatedStage;

  // 주변 15m 공유 시점은 자유 와이드 고정 카메라
  if (mode === 'plaza_near') {
    camera.fov = 52; camera.updateProjectionMatrix();
    camera.position.set(5.4, 2.55, -6.2);
    camera.lookAt(0, 1.35, 0.2);
  }
  const score = Math.max(0, Number(inScore.value) || 0);
  const rallyMax = Math.max(0, Number(inRally.value) || 0);
  mrScore.textContent = `${score} : ${Math.max(0, score - 2)}`;

  active = playNewEmote(mainChar, id, {
    viewMode: mode,
    camera,
    renderer,
    sound: soundOn,
    match: mode.startsWith('victory') ? { score, rallyMax } : null,
    onResultShow: () => { if (mode.startsWith('victory')) showResultMock('show'); },
  });

  // 가챠샵 진홍 섬광 시연
  if (mode === 'gacha' && def.grade === 'myth') {
    active.audio.unlock();
    active.audio.play('shing');
  }
  showResultMock(mode.startsWith('victory') ? (def.hasCutscene ? 'hidden' : 'up') : 'hidden');
  mateChar.group.visible = false;
  syncUi();
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// 이벤트
outfitSel.addEventListener('change', () => { applyOutfit(outfitSel.value); startEmote(); });
modeSel.addEventListener('change', () => startEmote());
inScore.addEventListener('change', () => startEmote());
inRally.addEventListener('change', () => startEmote());
btnSnd.addEventListener('click', () => {
  soundOn = !soundOn;
  if (soundOn) active?.audio.unlock();
  syncUi();
});
btnPlay.addEventListener('click', () => {
  playing = !playing;
  if (playing) active?.audio.unlock();
});
btnReplay.addEventListener('click', () => {
  age = 0;
  active?.resetAudio();
  active?.audio.unlock();
  playing = true;
  if (modeSel.value.startsWith('victory') && EMOTES_NEW[curId].hasCutscene) showResultMock('hidden');
});
scrub.addEventListener('input', () => {
  playing = false;
  age = Number(scrub.value);
  active?.tick(age, 1 / 60);
  const def = EMOTES_NEW[curId];
  if (modeSel.value.startsWith('victory') && def.hasCutscene) {
    showResultMock(age >= def.len - 2.0 ? 'show' : 'hidden');
  }
  timeLbl.textContent = `${age.toFixed(2)} / ${def.len.toFixed(2)}s`;
});

// 클릭 시 AudioContext 자동 해제
window.addEventListener('pointerdown', () => active?.audio.unlock(), { passive: true });

// 디버그 훅 (자동 검증용)
window.__emoteMock = {
  select: (id) => startEmote(id),
  outfit: (id) => { outfitSel.value = id; applyOutfit(id); startEmote(); },
  mode: (m) => { modeSel.value = m; startEmote(); },
  seek: (t) => { playing = false; age = t; active?.tick(age, 1 / 60); scrub.value = String(age); timeLbl.textContent = `${age.toFixed(2)} / ${EMOTES_NEW[curId].len.toFixed(2)}s`; renderer.render(scene, camera); },
  list: EMOTE_NEW_IDS,
};

// 루프
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  const def = EMOTES_NEW[curId];
  if (playing && active) {
    age += dt;
    if (age > def.len) {
      age = 0;
      active.resetAudio();
      if (modeSel.value.startsWith('victory') && def.hasCutscene) showResultMock('hidden');
    }
    active.tick(age, dt);
    scrub.value = String(age);
    timeLbl.textContent = `${age.toFixed(2)} / ${def.len.toFixed(2)}s`;
  }
  // 2v2 팀원 합류 연출
  if (modeSel.value === 'victory2v2' && age >= (def.joinAt ?? 4.5)) {
    mateChar.group.visible = true;
    const k = Math.min(1, (age - (def.joinAt ?? 4.5)) / 0.45);
    mateChar.group.position.set(1.35 - k * 0.45, Math.sin(k * Math.PI) * 0.16, 0.35);
    mateChar.group.rotation.y = Math.PI;
    mateChar.body.position.y = Math.sin(now * 0.006) * 0.02;
  } else {
    mateChar.group.visible = false;
  }
  mainChar.tickOutfit(now / 1000, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

applyOutfit(outfitSel.value);
startEmote(curId);
requestAnimationFrame(loop);
