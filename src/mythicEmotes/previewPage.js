// 🎬 신화 감정표현 8종 단독 프리뷰 페이지 (mythic-emote-preview.html 진입점)
// - 8종 전환, 1v1 / 2v2 / plaza / preview 모드 전환, 재생/일시정지/타임라인 스크럽, 사운드/모션 줄이기 토글
// - URL 쿼리 지원: ?id=myth_winter&mode=1v1&t=2.5&paused=1
import * as THREE from 'three';
import { initAudio } from '../audio.js';
import { makeCharacter } from '../scene.js';
import { makeFace } from '../faces.js';
import { dressMatchChar } from '../motion/bend.js';
import { MYTHIC_EMOTE_LIST, playMythicPlaza, playMythicVictory } from './index.js';

const stageWrap = document.getElementById('stage-wrap');
const emoteBtnsEl = document.getElementById('emote-btns');
const hudInfo = document.getElementById('hud-info');
const btnPlay = document.getElementById('btn-play');
const btnRestart = document.getElementById('btn-restart');
const scrub = document.getElementById('scrub');
const timeLabel = document.getElementById('time-label');
const chkSound = document.getElementById('chk-sound');
const chkReduced = document.getElementById('chk-reduced');

const params = new URLSearchParams(location.search);

// Three.js 기본 무대
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
stageWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#131926');

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 200);
camera.position.set(0, 1.8, 4.2);
camera.lookAt(0, 0.9, 0);

const hemi = new THREE.HemisphereLight('#ffffff', '#475569', 1.8);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff8eb', 1.4);
sun.position.set(4, 8, 6);
scene.add(sun);

// 광장 모드 참고용 바닥/그리드 (전용 컷신 모드에서는 stage.js가 자동으로 숨김)
const plazaFloor = new THREE.Group();
const plazaDisc = new THREE.Mesh(
  new THREE.CircleGeometry(7, 40),
  new THREE.MeshLambertMaterial({ color: '#273244' }),
);
plazaDisc.rotation.x = -Math.PI / 2;
plazaFloor.add(plazaDisc);
const grid = new THREE.GridHelper(12, 12, '#475569', '#1e293b');
grid.position.y = 0.005;
plazaFloor.add(grid);
scene.add(plazaFloor);

// 캐릭터 4인 (승자, 2v2 팀원, 패자1, 패자2)
const winnerChar = makeCharacter('#e0333c');
winnerChar.setFace(makeFace('happy'));
winnerChar.setHold(true);

const mateChar = makeCharacter('#f59e0b');
mateChar.setFace(makeFace('wink'));
mateChar.setHold(true);

const loser1Char = makeCharacter('#2f6fe0');
loser1Char.setFace(makeFace('surprised'));
loser1Char.setHold(true);

const loser2Char = makeCharacter('#10b981');
loser2Char.setFace(makeFace('teary'));
loser2Char.setHold(true);

for (const c of [winnerChar, mateChar, loser1Char, loser2Char]) {
  dressMatchChar(c);
  scene.add(c.group);
}

const state = {
  id: params.get('id') && MYTHIC_EMOTE_LIST.some((d) => d.id === params.get('id')) ? params.get('id') : MYTHIC_EMOTE_LIST[0].id,
  mode: ['1v1', '2v2', 'plaza', 'preview'].includes(params.get('mode')) ? params.get('mode') : '1v1',
  playing: params.get('paused') !== '1',
  t: Math.max(0, Number(params.get('t')) || 0),
  play: null,
};

// 이모트 버튼 렌더
emoteBtnsEl.innerHTML = MYTHIC_EMOTE_LIST.map(
  (d) => `<button type="button" data-id="${d.id}">${d.emo} ${d.name}</button>`,
).join('');

function syncButtons() {
  for (const b of emoteBtnsEl.querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.id === state.id);
  }
  for (const b of document.querySelectorAll('button.mode')) {
    b.classList.toggle('on', b.dataset.mode === state.mode);
  }
  btnPlay.textContent = state.playing ? '⏸ 일시정지' : '▶ 재생';
}

function resetChars() {
  winnerChar.group.visible = true;
  winnerChar.group.position.set(0, 0, 0);
  winnerChar.group.rotation.set(0, Math.PI, 0);
  mateChar.group.visible = state.mode === '2v2';
  mateChar.group.position.set(1.1, 0, 0.25);
  mateChar.group.rotation.set(0, Math.PI, 0);
  loser1Char.group.visible = state.mode !== 'plaza';
  loser1Char.group.position.set(state.mode === '2v2' ? -0.9 : 0, 0, -2.4);
  loser1Char.group.rotation.set(0, 0, 0);
  loser2Char.group.visible = state.mode === '2v2';
  loser2Char.group.position.set(0.9, 0, -2.4);
  loser2Char.group.rotation.set(0, 0, 0);
}

function startCurrent(initialT = 0) {
  state.play?.clear();
  state.play = null;
  resetChars();

  const sound = chkSound.checked;
  const reducedMotion = chkReduced.checked;

  if (state.mode === 'plaza') {
    plazaFloor.visible = true;
    scene.background = new THREE.Color('#131926');
    camera.fov = 45;
    camera.updateProjectionMatrix();
    camera.position.set(0, 1.8, 3.8);
    camera.lookAt(0, 0.9, 0);
    state.play = playMythicPlaza(winnerChar, state.id, { sound, reducedMotion });
  } else {
    const is2v2 = state.mode === '2v2';
    const isPreview = state.mode === 'preview';
    state.play = playMythicVictory(state.id, {
      scene,
      camera,
      renderer,
      winner: winnerChar,
      teammate: is2v2 ? mateChar : null,
      losers: is2v2 ? [loser1Char, loser2Char] : [loser1Char],
      sound,
      reducedMotion,
      overlayContainer: stageWrap,
      mode: isPreview ? 'preview' : 'victory',
      meta: {
        winnerName: '스매시왕',
        teammateName: is2v2 ? '든든한파트너' : '',
        loserNames: is2v2 ? ['도전자A', '도전자B'] : [isPreview ? '연습 상대' : '도전자A'],
        score: [5, 3],
        rallyMax: 34,
        is2v2,
        isPreview,
      },
    });
  }

  const len = state.play?.len ?? 6.0;
  scrub.max = String(len);
  state.t = Math.min(len, Math.max(0, initialT));
  scrub.value = String(state.t);
  const def = state.play?.def;
  hudInfo.textContent = def ? `${def.emo} ${def.name} (${def.id}) · ${state.mode.toUpperCase()}` : 'Mythic Emote Preview';
  syncButtons();
  state.play?.tick(state.t, 0.016);
}

emoteBtnsEl.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  initAudio();
  state.id = b.dataset.id;
  state.playing = true;
  startCurrent(0);
});

for (const b of document.querySelectorAll('button.mode')) {
  b.addEventListener('click', () => {
    initAudio();
    state.mode = b.dataset.mode;
    state.playing = true;
    startCurrent(0);
  });
}

btnPlay.addEventListener('click', () => {
  initAudio();
  state.playing = !state.playing;
  if (state.playing && state.play && state.t >= state.play.len - 0.01) {
    startCurrent(0);
  } else {
    syncButtons();
  }
});

btnRestart.addEventListener('click', () => {
  initAudio();
  state.playing = true;
  startCurrent(0);
});

scrub.addEventListener('input', () => {
  state.playing = false;
  state.t = Number(scrub.value) || 0;
  syncButtons();
  state.play?.tick(state.t, 0.016);
});

chkSound.addEventListener('change', () => startCurrent(state.t));
chkReduced.addEventListener('change', () => startCurrent(state.t));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

startCurrent(state.t);

let lastNow = performance.now() / 1000;
function loop() {
  requestAnimationFrame(loop);
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, Math.max(0, now - lastNow));
  lastNow = now;

  if (state.play) {
    const len = state.play.len;
    if (state.playing) {
      state.t += dt;
      if (state.t >= len) {
        state.t = len;
        state.playing = false;
        syncButtons();
      }
      scrub.value = String(state.t);
    }
    state.play.tick(state.t, dt);
    timeLabel.textContent = `${state.t.toFixed(2)} / ${len.toFixed(2)}s`;
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
