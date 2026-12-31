// 「귀가」 1단계 1인칭 3D 공포 로그라이크 엔진 (10층 복도 시안)
import * as THREE from 'three';
import { buildFloor10 } from './level.js';
import { createMonsters } from './monsters.js';
import { createVhsOverlay } from './vhs.js';
import { createHorrorAudio } from './audio.js';
import {
  MONSTER_ENTRIES,
  MEMORY_NOTES,
  loadProgress,
  recordMonsterSeen,
  recordNoteFound,
  recordRunResult,
} from './adapter.js';

const ROGUELIKE_REWARDS = [
  {
    id: 'dark_stride',
    type: '패시브 특성',
    name: '어둠 적응',
    desc: '손전등을 끄고 이동할 때 이동 속도가 25% 빨라집니다.',
  },
  {
    id: 'noise_sense',
    type: '패시브 특성',
    name: '노이즈 조기 감지',
    desc: '방향성 VHS 위험 글리치가 평소보다 40% 더 멀리서 반응합니다.',
  },
  {
    id: 'extra_talisman',
    type: '생존 도구',
    name: '덧붙인 부적',
    desc: '다음 층에서 즉사를 1회 더 막아주는 부적을 추가로 챙깁니다.',
  },
];

export function mountHorrorGame(dom) {
  const {
    glCanvas,
    vhsCanvas,
    hudRec,
    hudObjKey,
    hudObjBreaker,
    hudPrompt,
    hudBanner,
    hudStatus,
    hudStaminaFill,
    hudSoundBtn,
    hudNoteBtn,
    slotEls,
    reticle,
    overlayTitle,
    overlayNote,
    overlayNotebook,
    overlayDeath,
    overlayClear,
    startBtn,
    retryBtn,
    clearReplayBtn,
    noteCloseBtn,
    notebookCloseBtn,
    noteTitleEl,
    noteBodyEl,
    notebookBodyEl,
    deathTitleEl,
    deathHintEl,
    rewardListEl,
    rewardPickedEl,
  } = dom;

  // 1. Three.js 렌더러 (PS1 저해상도 룩 + 높은 프레임)
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x050608, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);
  scene.fog = new THREE.FogExp2(0x050608, 0.088);

  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 42);
  scene.add(camera);

  // 최소한의 차가운 환경광 (무음·어둠 속에서도 복도 실루엣과 비상구가 읽히도록)
  const ambient = new THREE.AmbientLight(0x283430, 0.55);
  scene.add(ambient);

  // 1인칭 손전등 (SpotLight + 타겟을 카메라에 부착)
  const flashlight = new THREE.SpotLight(0xfff1d6, 3.8, 19, Math.PI * 0.25, 0.55, 1.45);
  flashlight.position.set(0.14, -0.1, 0);
  const flashTarget = new THREE.Object3D();
  flashTarget.position.set(0, -0.05, -6);
  camera.add(flashlight);
  camera.add(flashTarget);
  flashlight.target = flashTarget;

  // 손전등 꺼져 있을 때 아주 약한 근거리 암순응 빛
  const darkVision = new THREE.PointLight(0x557068, 0.32, 3.4, 2);
  camera.add(darkVision);

  // 레벨 & 괴물 & VHS & 오디오
  let level = buildFloor10(scene);
  const monsters = createMonsters(scene);
  const vhs = createVhsOverlay(vhsCanvas);
  const audio = createHorrorAudio();

  // 게임 상태
  const state = {
    mode: 'title', // 'title' | 'playing' | 'note' | 'notebook' | 'death' | 'clear'
    yaw: 0,
    pitch: 0,
    pos: level.spawnPos.clone(),
    stamina: 1,
    crouching: false,
    flashlightOn: true,
    hasKey: false,
    breakerOn: false,
    breakerPulse: 0,
    flashWhite: 0,
    scareTimer: 0,
    mirrorTimer: 0,
    bannerTimer: 0,
    stepDist: 0,
    elapsed: 0,
    tools: {
      talisman: 1, // [1] 자동 1회 방어
      mirror: 2,   // [2] 손거울 (4초간 뒤쪽 고정)
      flash: 2,    // [3] 강력 플래시 (전방 3초 경직)
    },
    nearbyInteract: null,
    pickedReward: null,
  };

  const keys = Object.create(null);

  function resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // PS1 레트로 크런치를 위해 렌더 버퍼를 0.5배로 설정하고 CSS pixelated 확대
    const ps1Scale = Math.max(0.4, Math.min(0.6, window.devicePixelRatio * 0.45));
    renderer.setPixelRatio(ps1Scale);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / Math.max(1, vh);
    camera.updateProjectionMatrix();
    vhs.resize(vw, vh);
  }
  window.addEventListener('resize', resize);
  resize();

  function showBanner(text, dur = 3.2) {
    hudBanner.textContent = text;
    hudBanner.hidden = false;
    state.bannerTimer = dur;
  }

  function updateToolUI() {
    const counts = [state.tools.talisman, state.tools.mirror, state.tools.flash];
    slotEls.forEach((el, idx) => {
      const cntEl = el.querySelector('.cnt');
      if (cntEl) cntEl.textContent = String(counts[idx]);
      el.classList.toggle('empty', counts[idx] <= 0);
      el.classList.toggle('active', idx === 1 && state.mirrorTimer > 0);
    });
  }

  function updateObjectiveUI() {
    hudObjKey.classList.toggle('done', state.hasKey);
    hudObjKey.textContent = state.hasKey ? '✓ 비상계단 열쇠 확보' : '□ 비상계단 열쇠 찾기';
    hudObjBreaker.classList.toggle('done', state.breakerOn);
    hudObjBreaker.textContent = state.breakerOn ? '✓ 두꺼비집 차단기 복구' : '□ 두꺼비집 차단기 올리기';
  }

  function updateSoundUI() {
    hudSoundBtn.textContent = audio.isEnabled() ? '소리 켬 [M]' : '무음 [M]';
    hudSoundBtn.classList.toggle('on', audio.isEnabled());
  }

  function renderNotebook() {
    const prog = loadProgress();
    let html = `<div class="nb-meta">시도 ${prog.runs}회 · 탈출 ${prog.clears}회 · 영구 저장됨</div>`;
    html += `<h3>관측된 존재 (규칙 수첩)</h3>`;
    const mKeys = Object.keys(MONSTER_ENTRIES);
    for (const id of mKeys) {
      const entry = MONSTER_ENTRIES[id];
      if (prog.monsters[id]) {
        html += `<div class="nb-card"><b>${entry.name}</b><p class="cue">징후: ${entry.cue}</p><p class="rule">대응: ${entry.rule}</p></div>`;
      } else {
        html += `<div class="nb-card locked"><b>??? (미관측)</b><p class="cue">복도에서 마주치면 자동으로 기록됩니다.</p></div>`;
      }
    }
    html += `<h3>기억 쪽지</h3>`;
    for (const id of Object.keys(MEMORY_NOTES)) {
      const n = MEMORY_NOTES[id];
      if (prog.notes[id]) {
        html += `<div class="nb-card"><b>[${n.floor}] ${n.title}</b><p class="rule">${n.body}</p></div>`;
      } else {
        html += `<div class="nb-card locked"><b>[${n.floor}] 아직 찾지 못한 쪽지</b></div>`;
      }
    }
    notebookBodyEl.innerHTML = html;
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    overlayTitle.hidden = nextMode !== 'title';
    overlayNote.hidden = nextMode !== 'note';
    overlayNotebook.hidden = nextMode !== 'notebook';
    overlayDeath.hidden = nextMode !== 'death';
    overlayClear.hidden = nextMode !== 'clear';

    if (nextMode !== 'playing' && document.pointerLockElement === glCanvas) {
      document.exitPointerLock?.();
    }
    if (nextMode === 'notebook') renderNotebook();
  }

  function resetRun() {
    // 기존 레벨 교체 (열쇠 위치 랜덤 리롤)
    scene.remove(level.group);
    level = buildFloor10(scene);
    monsters.reset();

    state.pos.copy(level.spawnPos);
    state.yaw = 0; // 북쪽(-Z)을 바라봄
    state.pitch = 0;
    state.stamina = 1;
    state.crouching = false;
    state.flashlightOn = true;
    flashlight.visible = true;
    state.hasKey = false;
    state.breakerOn = false;
    state.breakerPulse = 0;
    state.flashWhite = 0;
    state.scareTimer = 0;
    state.mirrorTimer = 0;
    state.elapsed = 0;
    state.pickedReward = null;
    state.tools = { talisman: 1, mirror: 2, flash: 2 };

    updateToolUI();
    updateObjectiveUI();
    setMode('playing');
    showBanner('10층 복도 — 열쇠와 두꺼비집을 찾아 비상계단으로 내려가세요.', 4.5);
    requestLock();
  }

  function requestLock() {
    try {
      glCanvas.requestPointerLock?.();
    } catch {}
  }

  // 입력 이벤트
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    keys[code] = true;

    if (code === 'KeyM') {
      audio.toggle();
      updateSoundUI();
      showBanner(audio.isEnabled() ? '선택형 효과음 켜짐' : '무음 모드 (100% 시각 단서)', 2.0);
      return;
    }

    if (code === 'Tab') {
      e.preventDefault();
      if (state.mode === 'playing') setMode('notebook');
      else if (state.mode === 'notebook') { setMode('playing'); requestLock(); }
      return;
    }

    if (state.mode === 'note' && (code === 'KeyE' || code === 'Escape' || code === 'Space')) {
      setMode('playing');
      requestLock();
      return;
    }

    if (state.mode === 'notebook' && code === 'Escape') {
      setMode('playing');
      requestLock();
      return;
    }

    if (state.mode !== 'playing') return;

    if (code === 'KeyF') {
      state.flashlightOn = !state.flashlightOn;
      flashlight.visible = state.flashlightOn;
      audio.click();
    } else if (code === 'KeyC' || code === 'ControlLeft') {
      state.crouching = !state.crouching;
    } else if (code === 'KeyE') {
      tryInteract();
    } else if (code === 'Digit1') {
      showBanner(state.tools.talisman > 0 ? '부적은 잡히는 순간 자동으로 발동합니다.' : '남은 부적이 없습니다.', 2.2);
    } else if (code === 'Digit2') {
      useMirror();
    } else if (code === 'Digit3') {
      useStrongFlash();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  let lockJustAcquiredAt = 0;
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === glCanvas) lockJustAcquiredAt = performance.now();
  });

  document.addEventListener('mousemove', (e) => {
    if (state.mode !== 'playing') return;
    if (document.pointerLockElement === glCanvas) {
      if (performance.now() - lockJustAcquiredAt < 120) return;
      if (Math.abs(e.movementX) > 160 || Math.abs(e.movementY) > 160) return;
      state.yaw -= e.movementX * 0.0022;
      state.pitch = Math.max(-1.05, Math.min(1.05, state.pitch - e.movementY * 0.0022));
    }
  });

  glCanvas.addEventListener('click', () => {
    if (state.mode === 'playing' && document.pointerLockElement !== glCanvas) {
      requestLock();
    }
  });

  startBtn.addEventListener('click', () => resetRun());
  retryBtn.addEventListener('click', () => resetRun());
  clearReplayBtn.addEventListener('click', () => resetRun());
  noteCloseBtn.addEventListener('click', () => { setMode('playing'); requestLock(); });
  notebookCloseBtn.addEventListener('click', () => { setMode('playing'); requestLock(); });
  hudSoundBtn.addEventListener('click', () => { audio.toggle(); updateSoundUI(); });
  hudNoteBtn.addEventListener('click', () => {
    if (state.mode === 'playing') setMode('notebook');
    else if (state.mode === 'notebook') { setMode('playing'); requestLock(); }
  });

  function useMirror() {
    if (state.tools.mirror <= 0) {
      showBanner('남은 손거울이 없습니다.', 1.8);
      return;
    }
    state.tools.mirror -= 1;
    state.mirrorTimer = 4.2;
    audio.click();
    updateToolUI();
    showBanner('손거울 활성 — 4초간 등 뒤의 감시자도 멈춥니다.', 2.6);
  }

  function useStrongFlash() {
    if (state.tools.flash <= 0) {
      showBanner('남은 강력 플래시가 없습니다.', 1.8);
      return;
    }
    state.tools.flash -= 1;
    state.flashWhite = 0.85;
    audio.flash();
    const hits = monsters.stunFront(camera, 3.4);
    updateToolUI();
    showBanner(hits > 0 ? `강력 플래시! 전방의 존재가 3초간 경직되었습니다.` : '강력 플래시 발동 (전방에 존재 없음)', 2.4);
  }

  function tryInteract() {
    const target = state.nearbyInteract;
    if (!target) return;

    if (target.kind === 'key') {
      target.active = false;
      target.mesh.visible = false;
      state.hasKey = true;
      audio.pickup();
      updateObjectiveUI();
      showBanner('비상계단 열쇠를 챙겼습니다.', 2.8);
    } else if (target.kind === 'breaker') {
      target.active = false;
      state.breakerOn = true;
      state.breakerPulse = 1.25;
      target.ledMat.color.setHex(0x36ff88);
      target.glow.color.setHex(0x36ff88);
      audio.breaker();
      updateObjectiveUI();
      showBanner('두꺼비집 전원 복구! 비상계단 전자잠금이 해제되었습니다.', 3.2);
    } else if (target.kind === 'note') {
      const n = MEMORY_NOTES[target.id];
      const isNew = recordNoteFound(target.id);
      noteTitleEl.textContent = `[${n.floor}] ${n.title}`;
      noteBodyEl.textContent = n.body;
      audio.pickup();
      setMode('note');
      if (isNew) showBanner('기억 쪽지가 수첩에 영구 저장되었습니다.', 2.8);
    } else if (target.kind === 'exit') {
      if (state.hasKey && state.breakerOn) {
        triggerClear();
      } else {
        audio.click();
        showBanner(target.prompt(state), 2.4);
      }
    }
  }

  function triggerClear() {
    recordRunResult({ cleared: true, floorReached: 9 });
    audio.pickup();
    rewardPickedEl.textContent = '';
    rewardListEl.innerHTML = '';
    for (const r of ROGUELIKE_REWARDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reward-card';
      btn.innerHTML = `<span class="rtype">${r.type}</span><b>${r.name}</b><small>${r.desc}</small>`;
      btn.addEventListener('click', () => {
        state.pickedReward = r.id;
        rewardListEl.querySelectorAll('.reward-card').forEach((el) => el.classList.remove('picked'));
        btn.classList.add('picked');
        rewardPickedEl.textContent = `「${r.name}」 선택됨 — 2단계에서 9층~1층 연속 하강으로 이어집니다.`;
      });
      rewardListEl.appendChild(btn);
    }
    setMode('clear');
  }

  function triggerCaught(monsterId) {
    // 부적이 있으면 원히트 즉사 1회 자동 방어!
    if (state.tools.talisman > 0) {
      state.tools.talisman -= 1;
      state.flashWhite = 0.92;
      state.scareTimer = 0.35;
      monsters.repelAll(state.pos);
      audio.talisman();
      updateToolUI();
      showBanner('부적이 타오르며 죽음을 1회 막아냈습니다!', 3.4);
      return;
    }

    // 즉사 연출
    recordMonsterSeen(monsterId);
    recordRunResult({ cleared: false, floorReached: 10 });
    state.scareTimer = 1.0;
    audio.scare();

    const info = MONSTER_ENTRIES[monsterId];
    deathTitleEl.textContent = info ? `${info.name}에게 붙잡혔습니다` : '어둠에 삼켜졌습니다';
    deathHintEl.textContent = info ? `수첩에 기록됨 — ${info.rule}` : '';
    setMode('death');
  }

  // AABB 충돌 보정 이동
  function moveWithCollision(dx, dz) {
    const r = 0.34;
    const tryX = state.pos.x + dx;
    if (!collides(tryX, state.pos.z, r)) state.pos.x = tryX;
    const tryZ = state.pos.z + dz;
    if (!collides(state.pos.x, tryZ, r)) state.pos.z = tryZ;
  }

  function collides(x, z, r) {
    for (const b of level.colliders) {
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
        return true;
      }
    }
    return false;
  }

  // 메인 루프
  let lastTs = performance.now();
  let rafId = 0;

  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const timeSec = now * 0.001;

    if (state.bannerTimer > 0) {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) hudBanner.hidden = true;
    }
    if (state.flashWhite > 0) state.flashWhite = Math.max(0, state.flashWhite - dt * 1.9);
    if (state.scareTimer > 0) state.scareTimer = Math.max(0, state.scareTimer - dt * 1.4);
    if (state.breakerPulse > 0) state.breakerPulse = Math.max(0, state.breakerPulse - dt);
    if (state.mirrorTimer > 0) {
      state.mirrorTimer = Math.max(0, state.mirrorTimer - dt);
      if (state.mirrorTimer === 0) updateToolUI();
    }

    let danger = 0;
    let dir = { left: 0, right: 0, back: 0, front: 0 };
    let redAlert = false;
    let isHidden = false;

    if (state.mode === 'playing') {
      state.elapsed += dt;

      // 키보드 좌/우 화살표 보조 회전 (노트북/트랙패드 배려)
      if (keys.ArrowLeft) state.yaw += 1.9 * dt;
      if (keys.ArrowRight) state.yaw -= 1.9 * dt;

      // 이동 계산
      let f = 0;
      let s = 0;
      if (keys.KeyW || keys.ArrowUp) f += 1;
      if (keys.KeyS || keys.ArrowDown) f -= 1;
      if (keys.KeyD) s += 1;
      if (keys.KeyA) s -= 1;

      const moving = f !== 0 || s !== 0;
      const wantSprint = (keys.ShiftLeft || keys.ShiftRight) && moving && !state.crouching && state.stamina > 0.05;
      if (wantSprint) state.stamina = Math.max(0, state.stamina - dt * 0.34);
      else state.stamina = Math.min(1, state.stamina + dt * (moving ? 0.14 : 0.28));

      const speed = state.crouching ? 1.55 : (wantSprint ? 4.25 : 2.65);
      if (moving) {
        const len = Math.hypot(f, s);
        f /= len; s /= len;
        const sinY = Math.sin(state.yaw);
        const cosY = Math.cos(state.yaw);
        const mx = (-sinY * f + cosY * s) * speed * dt;
        const mz = (-cosY * f - sinY * s) * speed * dt;
        moveWithCollision(mx, mz);

        state.stepDist += speed * dt;
        if (state.stepDist > (wantSprint ? 1.35 : 1.75)) {
          state.stepDist = 0;
          audio.step(wantSprint);
        }
      }

      // 카메라 높이 (웅크리기 + 걷기 흔들림)
      const targetEye = state.crouching ? 1.05 : 1.62;
      const bob = moving ? Math.sin(timeSec * (wantSprint ? 12 : 7.5)) * (state.crouching ? 0.02 : 0.045) : 0;
      state.pos.y += (targetEye - state.pos.y) * Math.min(1, dt * 10);

      camera.position.set(state.pos.x, state.pos.y + bob, state.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;

      // 은신 판정: 손전등 OFF + (웅크리기 또는 틈/alcove 안)
      const inAlcove = level.isInAlcove(state.pos.x, state.pos.z);
      isHidden = !state.flashlightOn && (state.crouching || inAlcove);

      // 괴물 업데이트
      const mRes = monsters.update(dt, timeSec, {
        playerPos: state.pos,
        camera,
        flashlightOn: state.flashlightOn,
        isHidden,
        mirrorActive: state.mirrorTimer > 0,
        onFirstSight: (id) => {
          if (recordMonsterSeen(id)) {
            showBanner(`수첩에 새 존재 기록됨: ${MONSTER_ENTRIES[id].name} [Tab]`, 3.4);
          }
        },
      });
      danger = mRes.danger;
      dir = mRes.dir;

      // 센서등 업데이트
      const lightRes = level.updateLights(timeSec, mRes.redlightPos, state.breakerPulse);
      redAlert = lightRes.nearRedAlert || mRes.redlightChasing;

      // 상호작용 탐색
      let best = null;
      let bestD = Infinity;
      for (const it of level.interactables) {
        if (!it.active) continue;
        const d = Math.hypot(it.pos.x - state.pos.x, it.pos.z - state.pos.z);
        if (d < it.radius && d < bestD) {
          best = it;
          bestD = d;
        }
      }
      state.nearbyInteract = best;
      if (best) {
        hudPrompt.textContent = best.prompt(state);
        hudPrompt.hidden = false;
        reticle.classList.add('hot');
      } else {
        hudPrompt.hidden = true;
        reticle.classList.remove('hot');
      }

      // 시각 상태 배지 (무음 플레이어 보조)
      const statusParts = [];
      if (mRes.redlightChasing) statusParts.push('적등의 이웃 추격 중 — 불 끄고 [F] 틈에 숨으세요!');
      else if (redAlert) statusParts.push('붉은 센서등 점멸 — 불 끄고 [F] 웅크려 [C] 대기');
      if (isHidden) statusParts.push('어둠 속 은신 중');
      if (state.mirrorTimer > 0) statusParts.push(`손거울 ${state.mirrorTimer.toFixed(1)}s`);
      hudStatus.textContent = statusParts.join(' · ');
      hudStatus.classList.toggle('warn', mRes.redlightChasing || redAlert);

      hudStaminaFill.style.width = `${Math.round(state.stamina * 100)}%`;

      // REC 시계 갱신
      const sec = Math.floor(state.elapsed);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      hudRec.textContent = `REC ● 02:${mm}:${ss} · 10F`;

      if (mRes.caughtBy) {
        triggerCaught(mRes.caughtBy);
      }
    } else {
      // 타이틀·메뉴 배경에서도 아파트 복도가 살아 숨 쉬듯 미세하게 움직임
      camera.position.set(0, 1.55, -2.0);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = Math.sin(timeSec * 0.28) * 0.14;
      camera.rotation.x = -0.04;
      level.updateLights(timeSec, monsters.redlight.pos, 0);
    }

    renderer.render(scene, camera);
    vhs.render({
      danger,
      dir,
      flashWhite: state.flashWhite,
      scare: state.scareTimer,
      redAlert,
      hidden: isHidden,
      mirrorActive: state.mirrorTimer > 0,
    });
  }

  updateToolUI();
  updateObjectiveUI();
  updateSoundUI();
  setMode('title');
  rafId = requestAnimationFrame(tick);

  // 디버그 훅
  window.__horror = {
    state,
    monsters,
    level,
    start: () => resetRun(),
    triggerClear: () => triggerClear(),
  };

  return {
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      audio.destroy();
      renderer.dispose();
    },
  };
}
