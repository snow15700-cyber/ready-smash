// 「귀가」 2단계 1인칭 3D 공포 로그라이크 엔진 (10F → 1F 연속 하강)
import * as THREE from 'three';
import { buildFloor } from './level.js';
import { createFloorMonsters } from './monsters.js';
import { createVhsOverlay } from './vhs.js';
import { createHorrorAudio } from './audio.js';
import {
  PASSIVES,
  TOOL_REWARDS,
  getFloorConfig,
  MONSTER_ENTRIES,
  MEMORY_NOTES,
  ENDINGS,
} from './data.js';
import {
  loadProgress,
  recordMonsterSeen,
  recordNoteFound,
  hasAllMemoryNotes,
  recordRunResult,
} from './adapter.js';

const ZONE_ATMOSPHERE = {
  upper: {
    bg: 0x050708,
    fog: 0x060a09,
    density: 0.088,
    ambient: 0x263530,
    ambientInt: 0.56,
  },
  mid: {
    bg: 0x080806,
    fog: 0x0b0b07,
    density: 0.082,
    ambient: 0x3b3826,
    ambientInt: 0.62,
  },
  safe: {
    bg: 0x100c08,
    fog: 0x16100a,
    density: 0.052,
    ambient: 0x6e4e2e,
    ambientInt: 0.94,
  },
  lower: {
    bg: 0x090405,
    fog: 0x0e0506,
    density: 0.092,
    ambient: 0x3a1e20,
    ambientInt: 0.55,
  },
  dawn: {
    bg: 0x080b10,
    fog: 0x0e1520,
    density: 0.072,
    ambient: 0x3e4c62,
    ambientInt: 0.72,
  },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function mountHorrorGame(dom) {
  const {
    glCanvas,
    vhsCanvas,
    hudRec,
    hudZone,
    hudObjs,
    hudPassives,
    hudPrompt,
    hudBanner,
    hudStatus,
    hudStaminaFill,
    hudSoundBtn,
    hudNoteBtn,
    slotEls,
    reticle,
    overlayTitle,
    overlayTransition,
    overlayNote,
    overlayNotebook,
    overlayKeypad,
    overlaySafe,
    overlayReward,
    overlayDeath,
    overlayClear,
    transPlayEl,
    transFloorEl,
    transSubEl,
    startBtn,
    retryBtn,
    clearReplayBtn,
    noteCloseBtn,
    notebookCloseBtn,
    keypadCloseBtn,
    safeCloseBtn,
    noteTitleEl,
    noteBodyEl,
    notebookBodyEl,
    keypadHintEl,
    keypadDisplayEl,
    keypadMsgEl,
    keypadGridEl,
    safeChoiceListEl,
    rewardTitleEl,
    rewardSubEl,
    rewardListEl,
    rewardPickedEl,
    deathTitleEl,
    deathHintEl,
    deathMetaEl,
    clearBadgeEl,
    clearTitleEl,
    clearSubtitleEl,
    clearBodyEl,
    clearMetaEl,
  } = dom;

  // 1. Three.js 렌더러 (PS1 저해상도 룩 + 높은 프레임)
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x050608, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050608);
  scene.fog = new THREE.FogExp2(0x050608, 0.088);

  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 42);
  scene.add(camera);

  const ambient = new THREE.AmbientLight(0x283430, 0.56);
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
  const darkVision = new THREE.PointLight(0x557068, 0.34, 3.6, 2);
  camera.add(darkVision);

  const vhs = createVhsOverlay(vhsCanvas);
  const audio = createHorrorAudio();

  let level = null;
  let monsters = null;
  let transitionTimer = null;
  let keypadErrorTimer = null;
  let activeExitTarget = null;

  // 게임 상태
  const state = {
    mode: 'title', // 'title' | 'transition' | 'playing' | 'note' | 'notebook' | 'keypad' | 'safe' | 'reward' | 'death' | 'clear'
    floor: 10,
    zone: 'upper',
    isSafeFloor: false,
    yaw: 0,
    pitch: 0,
    pos: new THREE.Vector3(0, 1.62, 0),
    stamina: 1,
    crouching: false,
    flashlightOn: true,
    hasKey: false,
    breakerOn: false,
    keypadUnlocked: false,
    cluesFound: { 1: null, 2: null },
    keypadInput: '',
    keypadGraceLeft: 0,
    safeChoiceUsed: false,
    breakerPulse: 0,
    flashWhite: 0,
    scareTimer: 0,
    mirrorTimer: 0,
    talismanGrace: 0,
    staticGlare: 0,
    dawnFade: 0,
    bannerTimer: 0,
    stepDist: 0,
    elapsed: 0,
    tools: {
      talisman: 1, // [1] 자동 1회 방어
      mirror: 2,   // [2] 손거울 (등 뒤 고정)
      flash: 2,    // [3] 강력 플래시 (전방 경직)
    },
    passives: [], // 획득한 PASSIVES 객체 배열
    toolUpgrades: {
      talismanGraceBonus: 0,
      mirrorDurationBonus: 0,
      flashStunBonus: 0,
    },
    mods: {
      darkSpeedMult: 1,
      noiseRangeMult: 1,
      staminaRegenMult: 1,
      staminaDrainMult: 1,
      stepNoiseMult: 1,
      crouchSpeedMult: 1,
      mirrorDurationBonus: 0,
      flashStunBonus: 0,
      flashRangeMult: 1,
      interactSpeedMult: 1,
      keypadGrace: 0,
      noteGlowRange: 0,
      noteHintBonus: false,
      talismanGraceBonus: 0,
    },
    nearbyInteract: null,
    pickedReward: null,
  };

  const keys = Object.create(null);

  function recomputeMods() {
    const m = {
      darkSpeedMult: 1,
      noiseRangeMult: 1,
      staminaRegenMult: 1,
      staminaDrainMult: 1,
      stepNoiseMult: 1,
      crouchSpeedMult: 1,
      mirrorDurationBonus: state.toolUpgrades.mirrorDurationBonus,
      flashStunBonus: state.toolUpgrades.flashStunBonus,
      flashRangeMult: 1,
      interactSpeedMult: 1,
      keypadGrace: 0,
      noteGlowRange: 0,
      noteHintBonus: false,
      talismanGraceBonus: state.toolUpgrades.talismanGraceBonus,
    };
    for (const p of state.passives) {
      const e = p.effect || {};
      if (e.darkSpeedMult) m.darkSpeedMult *= e.darkSpeedMult;
      if (e.noiseRangeMult) m.noiseRangeMult *= e.noiseRangeMult;
      if (e.staminaRegenMult) m.staminaRegenMult *= e.staminaRegenMult;
      if (e.staminaDrainMult) m.staminaDrainMult *= e.staminaDrainMult;
      if (e.stepNoiseMult) m.stepNoiseMult *= e.stepNoiseMult;
      if (e.crouchSpeedMult) m.crouchSpeedMult *= e.crouchSpeedMult;
      if (e.mirrorDurationBonus) m.mirrorDurationBonus += e.mirrorDurationBonus;
      if (e.flashStunBonus) m.flashStunBonus += e.flashStunBonus;
      if (e.flashRangeMult) m.flashRangeMult *= e.flashRangeMult;
      if (e.interactSpeedMult) m.interactSpeedMult *= e.interactSpeedMult;
      if (e.keypadGrace) m.keypadGrace += e.keypadGrace;
      if (e.noteGlowRange) m.noteGlowRange = Math.max(m.noteGlowRange, e.noteGlowRange);
      if (e.noteHintBonus) m.noteHintBonus = true;
    }
    state.mods = m;
  }

  function resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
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

  function updatePassiveUI() {
    if (!hudPassives) return;
    hudPassives.innerHTML = state.passives
      .map((p) => `<span class="passive-chip" title="${p.desc}">${p.name}</span>`)
      .join('');
  }

  function updateObjectiveUI() {
    if (!hudObjs || !level) return;
    const lines = [];
    if (state.isSafeFloor) {
      if (state.safeChoiceUsed) {
        lines.push(`<span class="done">✓ 관리실 휴식 완료 — 비상계단으로 4층 하강</span>`);
      } else {
        lines.push(`<span class="safe-hint">□ 5층 관리실 책상에서 휴식 선택 [E]</span>`);
        lines.push(`<span>□ 준비되면 비상계단으로 4층 하강</span>`);
      }
    } else {
      const obj = level.objectives;
      if (obj.needKey) {
        lines.push(
          `<span class="${state.hasKey ? 'done' : ''}">${state.hasKey ? '✓ 비상계단 열쇠 확보' : '□ 비상계단 열쇠 찾기'}</span>`
        );
      }
      if (obj.needBreaker) {
        lines.push(
          `<span class="${state.breakerOn ? 'done' : ''}">${state.breakerOn ? '✓ 두꺼비집 차단기 복구' : '□ 두꺼비집 차단기 올리기'}</span>`
        );
      }
      if (obj.needKeypad) {
        lines.push(
          `<span class="${state.keypadUnlocked ? 'done' : ''}">${state.keypadUnlocked ? '✓ 4자리 키패드 잠금 해제' : '□ 4자리 번호키 단서 찾아 해제'}</span>`
        );
        if (!state.keypadUnlocked) {
          const p1 = state.cluesFound[1] || '__';
          const p2 = state.cluesFound[2] || '__';
          lines.push(`<span class="clue-hint">  단서 코드: [ ${p1} - ${p2} ]</span>`);
        }
      }
      if (state.floor === 1 && state.hasKey && state.breakerOn && state.keypadUnlocked) {
        lines.push(`<span class="done">→ 1층 현관 자동문으로 나가세요</span>`);
      }
    }
    hudObjs.innerHTML = lines.join('');
  }

  function updateSoundUI() {
    hudSoundBtn.textContent = audio.isEnabled() ? '소리 켬 [M]' : '무음 [M]';
    hudSoundBtn.classList.toggle('on', audio.isEnabled());
  }

  function applyZoneAtmosphere(floorNum, zone, isSafeFloor) {
    let key = zone;
    if (isSafeFloor) key = 'safe';
    else if (floorNum === 1) key = 'dawn';
    const a = ZONE_ATMOSPHERE[key] || ZONE_ATMOSPHERE.upper;
    renderer.setClearColor(a.bg, 1);
    scene.background.setHex(a.bg);
    scene.fog.color.setHex(a.fog);
    scene.fog.density = a.density;
    ambient.color.setHex(a.ambient);
    ambient.intensity = a.ambientInt;
  }

  function disposeCurrentFloor() {
    if (monsters) {
      monsters.dispose?.();
      monsters = null;
    }
    if (level) {
      scene.remove(level.group);
      level = null;
    }
  }

  function loadFloor(floorNum, { showTransition = true } = {}) {
    if (transitionTimer) {
      clearTimeout(transitionTimer);
      transitionTimer = null;
    }
    disposeCurrentFloor();

    const cfg = getFloorConfig(floorNum);
    level = buildFloor(scene, floorNum, cfg);
    monsters = createFloorMonsters(scene, {
      floorNum: level.floorNum,
      isSafeFloor: level.isSafeFloor,
      monsterIds: cfg.monsters,
      patrolWaypoints: level.patrolWaypoints,
      spawnPos: level.spawnPos,
      colliders: level.colliders,
    });

    state.floor = level.floorNum;
    state.zone = level.zone;
    state.isSafeFloor = level.isSafeFloor;
    state.pos.copy(level.spawnPos);
    state.yaw = level.spawnYaw ?? 0;
    state.pitch = 0;
    state.hasKey = !level.objectives.needKey;
    state.breakerOn = !level.objectives.needBreaker;
    state.keypadUnlocked = !level.objectives.needKeypad;
    state.cluesFound = { 1: null, 2: null };
    state.keypadInput = '';
    state.keypadGraceLeft = state.mods.keypadGrace;
    state.safeChoiceUsed = false;
    state.breakerPulse = 0;
    state.staticGlare = 0;
    state.dawnFade = level.floorNum === 1 ? 0.14 : 0;
    state.nearbyInteract = null;
    activeExitTarget = null;

    applyZoneAtmosphere(level.floorNum, level.zone, level.isSafeFloor);

    if (hudZone) hudZone.textContent = cfg.label || `${floorNum}층`;
    updateObjectiveUI();
    updateToolUI();
    updatePassiveUI();

    const announceFloor = () => {
      if (state.isSafeFloor) {
        audio.safeRoom();
        showBanner('5층 관리실 — 안전한 쉼터입니다. 책상에서 1가지를 선택하세요.', 4.4);
      } else if (state.mods.noteHintBonus && level.keyHintLocation) {
        showBanner(`${cfg.label} — [기억의 메아리] 열쇠 위치 기운: ${level.keyHintLocation}`, 4.6);
      } else if (level.floorNum === 1) {
        showBanner('1층 현관 로비 — 유리문 너머 새벽빛이 보입니다. 잠금을 모두 해제하세요.', 4.6);
      } else {
        showBanner(`${cfg.label} — 목표를 완료해 아래층 비상계단으로 내려가세요.`, 3.8);
      }
    };

    if (showTransition) {
      audio.transition();
      if (transPlayEl) transPlayEl.textContent = `PLAY ▶ ${String(floorNum).padStart(2, '0')}F`;
      if (transFloorEl) transFloorEl.textContent = `${floorNum}층`;
      if (transSubEl) transSubEl.textContent = cfg.label || '';
      setMode('transition');
      transitionTimer = setTimeout(() => {
        transitionTimer = null;
        if (state.mode === 'transition') {
          setMode('playing');
          announceFloor();
          requestLock();
        }
      }, 650);
    } else {
      announceFloor();
    }
  }

  function renderNotebook() {
    const prog = loadProgress();
    const noteCount = Object.keys(MEMORY_NOTES).filter((id) => prog.notes[id]).length;
    const totalNotes = Object.keys(MEMORY_NOTES).length;
    let html = `<div class="nb-meta">시도 ${prog.runs}회 · 탈출 ${prog.clears}회 (진엔딩 ${prog.trueClears || 0}회) · 최고 ${prog.bestFloor || 10}F · 쪽지 ${noteCount}/${totalNotes}</div>`;

    if (state.passives.length > 0) {
      html += `<h3>이번 탐험 패시브 (${state.passives.length})</h3>`;
      for (const p of state.passives) {
        html += `<div class="nb-card"><b>${p.name}</b><p class="rule">${p.desc}</p></div>`;
      }
    }

    html += `<h3>관측된 존재 (4종 규칙 수첩)</h3>`;
    for (const id of Object.keys(MONSTER_ENTRIES)) {
      const entry = MONSTER_ENTRIES[id];
      if (prog.monsters[id]) {
        html += `<div class="nb-card"><b>${entry.name} · ${entry.zone || ''}</b><p class="cue">징후: ${entry.cue}</p><p class="rule">대응: ${entry.rule}</p></div>`;
      } else {
        html += `<div class="nb-card locked"><b>??? (미관측)</b><p class="cue">출현 구역: ${entry.zone || '복도'} · 마주치면 자동 기록됩니다.</p></div>`;
      }
    }

    html += `<h3>기억 쪽지 (${noteCount}/${totalNotes} · 전부 수집 시 진엔딩)</h3>`;
    for (const id of Object.keys(MEMORY_NOTES)) {
      const n = MEMORY_NOTES[id];
      if (prog.notes[id]) {
        html += `<div class="nb-card"><b>[${n.floor}] ${n.title}</b><p class="rule">${n.body}</p></div>`;
      } else {
        html += `<div class="nb-card locked"><b>[${n.floor}] 아직 찾지 못한 기억 쪽지</b></div>`;
      }
    }
    notebookBodyEl.innerHTML = html;
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    overlayTitle.hidden = nextMode !== 'title';
    if (overlayTransition) overlayTransition.hidden = nextMode !== 'transition';
    overlayNote.hidden = nextMode !== 'note';
    overlayNotebook.hidden = nextMode !== 'notebook';
    if (overlayKeypad) overlayKeypad.hidden = nextMode !== 'keypad';
    if (overlaySafe) overlaySafe.hidden = nextMode !== 'safe';
    if (overlayReward) overlayReward.hidden = nextMode !== 'reward';
    overlayDeath.hidden = nextMode !== 'death';
    overlayClear.hidden = nextMode !== 'clear';

    if (nextMode !== 'playing' && document.pointerLockElement === glCanvas) {
      document.exitPointerLock?.();
    }
    if (nextMode === 'notebook') renderNotebook();
  }

  function resetRun() {
    state.stamina = 1;
    state.crouching = false;
    state.flashlightOn = true;
    flashlight.visible = true;
    state.flashWhite = 0;
    state.scareTimer = 0;
    state.mirrorTimer = 0;
    state.talismanGrace = 0;
    state.elapsed = 0;
    state.pickedReward = null;
    state.tools = { talisman: 1, mirror: 2, flash: 2 };
    state.passives = [];
    state.toolUpgrades = { talismanGraceBonus: 0, mirrorDurationBonus: 0, flashStunBonus: 0 };
    recomputeMods();

    loadFloor(10, { showTransition: false });
    setMode('playing');
    requestLock();
  }

  function requestLock() {
    try {
      glCanvas.requestPointerLock?.();
    } catch {}
  }

  // 4자리 키패드 UI 로직
  function renderKeypadDisplay() {
    if (!keypadDisplayEl) return;
    const slots = keypadDisplayEl.querySelectorAll('.keypad-slot');
    for (let i = 0; i < 4; i++) {
      if (slots[i]) slots[i].textContent = state.keypadInput[i] ?? '_';
    }
  }

  function openKeypadModal(exitTarget) {
    activeExitTarget = exitTarget;
    state.keypadInput = '';
    if (keypadDisplayEl) keypadDisplayEl.classList.remove('error');
    if (keypadMsgEl) {
      keypadMsgEl.textContent = '';
      keypadMsgEl.classList.remove('err');
    }
    const p1 = state.cluesFound[1] || '??';
    const p2 = state.cluesFound[2] || '??';
    if (keypadHintEl) {
      keypadHintEl.textContent = `발견한 단서: 앞 두 자리 [ ${p1} ] · 뒤 두 자리 [ ${p2} ]`;
    }
    renderKeypadDisplay();
    setMode('keypad');
  }

  function handleKeypadKey(k) {
    if (state.mode !== 'keypad') return;
    if (k === 'back') {
      state.keypadInput = state.keypadInput.slice(0, -1);
      audio.click();
      renderKeypadDisplay();
      return;
    }
    if (k === 'enter') {
      submitKeypad();
      return;
    }
    if (/^[0-9]$/.test(k) && state.keypadInput.length < 4) {
      state.keypadInput += k;
      audio.keypadBeep(k);
      renderKeypadDisplay();
    }
  }

  function submitKeypad() {
    if (!level || state.keypadInput.length < 4) {
      if (keypadMsgEl) {
        keypadMsgEl.textContent = '4자리 숫자를 모두 입력하세요.';
        keypadMsgEl.classList.add('err');
      }
      audio.click();
      return;
    }

    if (state.keypadInput === level.keypadCode) {
      state.keypadUnlocked = true;
      if (activeExitTarget?.keypadLedMat) {
        activeExitTarget.keypadLedMat.color.setHex(0x36ff88);
      }
      audio.keypadOk();
      updateObjectiveUI();
      setMode('playing');
      if (state.hasKey && state.breakerOn) {
        showBanner('키패드 해제 완료! 아래층으로 이동합니다.', 2.6);
        completeCurrentFloor();
      } else {
        showBanner('키패드 잠금이 해제되었습니다. 남은 목표를 완료하세요.', 3.2);
        requestLock();
      }
    } else {
      audio.keypadError();
      state.keypadInput = '';
      renderKeypadDisplay();
      if (keypadDisplayEl) {
        keypadDisplayEl.classList.add('error');
        if (keypadErrorTimer) clearTimeout(keypadErrorTimer);
        keypadErrorTimer = setTimeout(() => keypadDisplayEl.classList.remove('error'), 520);
      }
      if (state.keypadGraceLeft > 0) {
        state.keypadGraceLeft -= 1;
        if (keypadMsgEl) {
          keypadMsgEl.textContent = '오입력 — [재빠른 손놀림]으로 경보를 1회 무효화했습니다.';
          keypadMsgEl.classList.add('err');
        }
      } else {
        monsters?.alertJanitor?.(state.pos);
        if (keypadMsgEl) {
          keypadMsgEl.textContent = '비밀번호 불일치! 경보가 울렸습니다!';
          keypadMsgEl.classList.add('err');
        }
      }
    }
  }

  if (keypadGridEl) {
    keypadGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-key]');
      if (!btn) return;
      handleKeypadKey(btn.dataset.key);
    });
  }

  // 5층 안전 쉼터 모달
  function openSafeRoomModal(safeTarget) {
    if (!safeChoiceListEl) return;
    safeChoiceListEl.innerHTML = '';

    const ownedIds = new Set(state.passives.map((p) => p.id));
    const unownedPassives = PASSIVES.filter((p) => !ownedIds.has(p.id));
    const prog = loadProgress();
    const missingNotes = Object.values(MEMORY_NOTES).filter((n) => !prog.notes[n.id]);

    const choices = [
      {
        type: '보급',
        name: '도구 전체 보충',
        desc: '[1] 부적 +1, [2] 손거울 +1, [3] 강력 플래시 +1을 즉시 보충합니다.',
        apply: () => {
          state.tools.talisman += 1;
          state.tools.mirror += 1;
          state.tools.flash += 1;
          updateToolUI();
          audio.pickup();
          setMode('playing');
          showBanner('생존 도구 3종을 모두 +1 보충했습니다.', 3.4);
          requestLock();
        },
      },
      {
        type: '특성',
        name: unownedPassives.length > 0 ? '랜덤 패시브 획득' : '특성 숙련 보급',
        desc:
          unownedPassives.length > 0
            ? '보유하지 않은 패시브 특성 1종을 즉시 획득합니다.'
            : '모든 패시브를 보유 중입니다. 대신 부적 +1, 손거울 +1을 얻습니다.',
        apply: () => {
          if (unownedPassives.length > 0) {
            const pick = unownedPassives[Math.floor(Math.random() * unownedPassives.length)];
            state.passives.push(pick);
            recomputeMods();
            updatePassiveUI();
            audio.pickup();
            setMode('playing');
            showBanner(`새 패시브 획득: 「${pick.name}」 — ${pick.desc}`, 4.2);
          } else {
            state.tools.talisman += 1;
            state.tools.mirror += 1;
            updateToolUI();
            audio.pickup();
            setMode('playing');
            showBanner('부적 +1, 손거울 +1을 추가로 챙겼습니다.', 3.4);
          }
          requestLock();
        },
      },
      {
        type: '기록',
        name: '관리실 비밀 일지 열람',
        desc: '진엔딩 조건과 아직 찾지 못한 기억 쪽지의 층 위치를 확인합니다.',
        apply: () => {
          audio.clue();
          noteTitleEl.textContent = '[5F] 관리실 비밀 일지';
          if (missingNotes.length === 0) {
            noteBodyEl.textContent =
              '기록된 5장의 기억 쪽지를 모두 모았습니다.\n\n1층 현관 자동문의 잠금을 모두 풀고 밖으로 나가면, 되감기는 밤을 끝내고 진짜 새벽으로 깨어날 수 있습니다.';
          } else {
            const list = missingNotes.map((n) => `· ${n.floor} — ${n.title}`).join('\n');
            noteBodyEl.textContent =
              `이 테이프를 끝내려면 5장의 기억 쪽지를 모두 수첩에 모은 채 1층 현관을 열어야 합니다.\n\n아직 회수하지 못한 쪽지 (${missingNotes.length}장):\n${list}`;
          }
          setMode('note');
        },
      },
    ];

    for (const c of choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reward-card';
      btn.innerHTML = `<span class="rtype">${c.type}</span><b>${c.name}</b><small>${c.desc}</small>`;
      btn.addEventListener('click', () => {
        state.safeChoiceUsed = true;
        if (safeTarget) safeTarget.active = false;
        updateObjectiveUI();
        c.apply();
      });
      safeChoiceListEl.appendChild(btn);
    }

    setMode('safe');
  }

  // 층 클리어 로그라이크 3택 1 보상 모달
  function openRewardModal(nextFloor) {
    if (!rewardListEl) {
      loadFloor(nextFloor, { showTransition: true });
      return;
    }

    const ownedIds = new Set(state.passives.map((p) => p.id));
    const availablePassives = shuffle(PASSIVES.filter((p) => !ownedIds.has(p.id)));
    const availableTools = shuffle(TOOL_REWARDS);

    const cards = [];
    for (let i = 0; i < Math.min(2, availablePassives.length); i++) {
      cards.push({ kind: 'passive', item: availablePassives[i] });
    }
    for (const t of availableTools) {
      if (cards.length >= 3) break;
      cards.push({ kind: 'tool', item: t });
    }

    if (rewardTitleEl) rewardTitleEl.textContent = `${state.floor}층 비상계단 돌파`;
    if (rewardSubEl) rewardSubEl.textContent = `${nextFloor}층으로 내려가기 전, 생존 보상 1개를 고르세요.`;
    if (rewardPickedEl) rewardPickedEl.textContent = '';
    rewardListEl.innerHTML = '';

    for (const entry of cards) {
      const r = entry.item;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'reward-card';
      btn.innerHTML = `<span class="rtype">${r.type}</span><b>${r.name}</b><small>${r.desc}</small>`;
      btn.addEventListener('click', () => {
        state.pickedReward = r.id;
        if (entry.kind === 'passive') {
          state.passives.push(r);
          recomputeMods();
          updatePassiveUI();
        } else {
          state.tools[r.tool] = (state.tools[r.tool] || 0) + (r.refill || 1);
          if (r.upgrade) {
            for (const [k, v] of Object.entries(r.upgrade)) {
              state.toolUpgrades[k] = (state.toolUpgrades[k] || 0) + v;
            }
            recomputeMods();
          }
          updateToolUI();
        }
        audio.pickup();
        loadFloor(nextFloor, { showTransition: true });
      });
      rewardListEl.appendChild(btn);
    }

    setMode('reward');
  }

  function completeCurrentFloor() {
    if (state.floor <= 1) {
      triggerClear();
      return;
    }
    const nextFloor = state.floor - 1;
    recordRunResult({ cleared: false, floorReached: nextFloor });
    // 5층 안전 쉼터에서는 이미 쉼터 보상을 선택했으므로 바로 4층으로 하강
    if (state.isSafeFloor) {
      loadFloor(nextFloor, { showTransition: true });
    } else {
      audio.pickup();
      openRewardModal(nextFloor);
    }
  }

  // 입력 이벤트
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    keys[code] = true;

    if (state.mode === 'keypad') {
      if (code === 'Escape') {
        setMode('playing');
        requestLock();
        return;
      }
      if (code === 'Backspace') {
        e.preventDefault();
        handleKeypadKey('back');
        return;
      }
      if (code === 'Enter' || code === 'NumpadEnter') {
        e.preventDefault();
        handleKeypadKey('enter');
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        handleKeypadKey(e.key);
        return;
      }
      return;
    }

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

    if (state.mode === 'safe' && code === 'Escape') {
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

  // PointerLock mousemove spike guard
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
  keypadCloseBtn?.addEventListener('click', () => { setMode('playing'); requestLock(); });
  safeCloseBtn?.addEventListener('click', () => { setMode('playing'); requestLock(); });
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
    const dur = 4.2 + state.mods.mirrorDurationBonus;
    state.mirrorTimer = dur;
    audio.click();
    updateToolUI();
    showBanner(`손거울 활성 — ${dur.toFixed(1)}초간 등 뒤의 감시자도 멈춥니다.`, 2.6);
  }

  function useStrongFlash() {
    if (state.tools.flash <= 0) {
      showBanner('남은 강력 플래시가 없습니다.', 1.8);
      return;
    }
    state.tools.flash -= 1;
    state.flashWhite = 0.85;
    audio.flash();
    const dur = 3.4 + state.mods.flashStunBonus;
    const hits = monsters ? monsters.stunFront(camera, dur, state.mods) : 0;
    updateToolUI();
    showBanner(
      hits > 0 ? `강력 플래시! 전방의 존재가 ${dur.toFixed(1)}초간 경직되었습니다.` : '강력 플래시 발동 (전방에 존재 없음)',
      2.4
    );
  }

  function tryInteract() {
    const target = state.nearbyInteract;
    if (!target) return;

    if (target.kind === 'key') {
      target.active = false;
      if (target.mesh) target.mesh.visible = false;
      state.hasKey = true;
      audio.pickup();
      updateObjectiveUI();
      showBanner('비상계단 열쇠를 챙겼습니다.', 2.8);
    } else if (target.kind === 'breaker') {
      target.active = false;
      state.breakerOn = true;
      state.breakerPulse = 1.25;
      if (target.ledMat) target.ledMat.color.setHex(0x36ff88);
      if (target.glow) target.glow.color.setHex(0x36ff88);
      audio.breaker();
      monsters?.alertJanitor?.(state.pos);
      updateObjectiveUI();
      showBanner('두꺼비집 전원 복구! 비상계단 전자잠금이 해제되었습니다.', 3.2);
    } else if (target.kind === 'clue') {
      const part = target.part === 2 ? 2 : 1;
      state.cluesFound[part] = target.digits;
      audio.clue();
      updateObjectiveUI();
      noteTitleEl.textContent = target.title || `[${state.floor}F] 비밀번호 단서`;
      noteBodyEl.textContent = `${target.text || ''}\n\n기록된 숫자 (${part === 1 ? '앞 두 자리' : '뒤 두 자리'}): ${target.digits}`;
      setMode('note');
      showBanner(`단서 기록됨 — ${part === 1 ? '앞 두 자리' : '뒤 두 자리'}: ${target.digits}`, 3.4);
    } else if (target.kind === 'note') {
      const n = MEMORY_NOTES[target.id];
      if (!n) return;
      const isNew = recordNoteFound(target.id);
      noteTitleEl.textContent = `[${n.floor}] ${n.title}`;
      noteBodyEl.textContent = n.body;
      audio.pickup();
      setMode('note');
      if (isNew) showBanner('기억 쪽지가 수첩에 영구 저장되었습니다.', 2.8);
    } else if (target.kind === 'safe_choice') {
      openSafeRoomModal(target);
    } else if (target.kind === 'exit') {
      if (level.objectives.needKeypad && !state.keypadUnlocked) {
        openKeypadModal(target);
      } else if (state.hasKey && state.breakerOn && state.keypadUnlocked) {
        completeCurrentFloor();
      } else {
        audio.click();
        showBanner(target.prompt(state), 2.4);
      }
    }
  }

  function triggerClear() {
    const isTrue = hasAllMemoryNotes();
    recordRunResult({ cleared: true, trueEnding: isTrue, floorReached: 1 });
    state.dawnFade = 1;
    audio.ending(isTrue);

    const endData = isTrue ? ENDINGS.true : ENDINGS.normal;
    const prog = loadProgress();
    const noteCount = Object.keys(MEMORY_NOTES).filter((id) => prog.notes[id]).length;
    const totalNotes = Object.keys(MEMORY_NOTES).length;

    if (clearBadgeEl) {
      clearBadgeEl.textContent = endData.badge;
      clearBadgeEl.classList.toggle('true-end', isTrue);
    }
    if (clearTitleEl) clearTitleEl.textContent = endData.title;
    if (clearSubtitleEl) clearSubtitleEl.textContent = endData.subtitle;
    if (clearBodyEl) {
      clearBodyEl.innerHTML = endData.paragraphs.map((p) => `<p>${p}</p>`).join('');
    }
    if (clearMetaEl) {
      clearMetaEl.textContent = isTrue
        ? `수집한 기억 쪽지 ${noteCount}/${totalNotes} · 진엔딩 달성! (총 탈출 ${prog.clears}회)`
        : `수집한 기억 쪽지 ${noteCount}/${totalNotes} · 5장을 모두 모으면 진엔딩이 열립니다.`;
    }
    if (clearReplayBtn) {
      clearReplayBtn.textContent = isTrue ? '10층에서 다시 탐험하기' : '10층으로 되감아 남은 쪽지 찾기';
    }

    setMode('clear');
  }

  function triggerCaught(monsterId) {
    if (state.talismanGrace > 0) return;

    // 부적이 있으면 원히트 즉사 1회 자동 방어!
    if (state.tools.talisman > 0) {
      state.tools.talisman -= 1;
      state.flashWhite = 0.92;
      state.scareTimer = 0.35;
      state.talismanGrace = 1.4 + state.mods.talismanGraceBonus;
      monsters?.repelAll?.(state.pos);
      audio.talisman();
      updateToolUI();
      showBanner('부적이 타오르며 죽음을 1회 막아냈습니다!', 3.4);
      return;
    }

    // 즉사 연출
    recordMonsterSeen(monsterId);
    recordRunResult({ cleared: false, floorReached: state.floor });
    state.scareTimer = 1.0;
    audio.scare();

    const info = MONSTER_ENTRIES[monsterId];
    deathTitleEl.textContent = info ? `${info.name}에게 붙잡혔습니다` : '어둠에 삼켜졌습니다';
    deathHintEl.textContent = info ? `수첩에 기록됨 — ${info.rule}` : '';
    if (deathMetaEl) {
      deathMetaEl.textContent = `${state.floor}층에서 종료됨 · 겪은 존재의 규칙과 주운 기억 쪽지는 수첩에 남습니다.`;
    }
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
    if (!level) return false;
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
    if (state.talismanGrace > 0) state.talismanGrace = Math.max(0, state.talismanGrace - dt);
    if (state.mirrorTimer > 0) {
      state.mirrorTimer = Math.max(0, state.mirrorTimer - dt);
      if (state.mirrorTimer === 0) updateToolUI();
    }

    let danger = 0;
    let dir = { left: 0, right: 0, back: 0, front: 0 };
    let redAlert = false;
    let isHidden = false;
    let staticGlare = 0;

    if (state.mode === 'playing' && level && monsters) {
      state.elapsed += dt;

      // 키보드 좌/우 화살표 보조 회전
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
      if (wantSprint) {
        state.stamina = Math.max(0, state.stamina - dt * 0.34 * state.mods.staminaDrainMult);
      } else {
        state.stamina = Math.min(1, state.stamina + dt * (moving ? 0.14 : 0.28) * state.mods.staminaRegenMult);
      }

      let speed = state.crouching
        ? 1.55 * state.mods.crouchSpeedMult
        : (wantSprint ? 4.25 : 2.65);
      if (!state.flashlightOn) {
        speed *= state.mods.darkSpeedMult;
      }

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
        mods: state.mods,
        onFirstSight: (id) => {
          if (recordMonsterSeen(id)) {
            const entry = MONSTER_ENTRIES[id];
            if (entry) showBanner(`수첩에 새 존재 기록됨: ${entry.name} [Tab]`, 3.4);
          }
        },
      });
      danger = mRes.danger;
      dir = mRes.dir;
      staticGlare = mRes.staticGlare || 0;
      state.staticGlare = staticGlare;

      // 센서등 업데이트 (적등의 이웃 + 관리인 암전)
      const lightRes = level.updateLights(timeSec, {
        redlightPos: mRes.redlightPos,
        janitorPos: mRes.janitorPos,
        breakerPulse: state.breakerPulse,
      });
      redAlert = lightRes.nearRedAlert || mRes.redlightChasing;

      // 상호작용 탐색 (quick_hands 패시브 시 반경 확장)
      const interactMult = state.mods.interactSpeedMult > 1 ? 1.35 : 1;
      let best = null;
      let bestD = Infinity;
      let memoryEchoNear = false;
      for (const it of level.interactables) {
        if (!it.active) continue;
        const d = Math.hypot(it.pos.x - state.pos.x, it.pos.z - state.pos.z);
        if (d < it.radius * interactMult && d < bestD) {
          best = it;
          bestD = d;
        }
        if (
          state.mods.noteGlowRange > 0 &&
          (it.kind === 'note' || it.kind === 'clue') &&
          d < state.mods.noteGlowRange
        ) {
          memoryEchoNear = true;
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
      if (state.isSafeFloor) {
        statusParts.push('5층 관리실 — 안전 구역');
      } else {
        if (staticGlare > 0.25) statusParts.push('정전기 급증! 시선을 돌리세요!');
        if (mRes.redlightChasing) statusParts.push('적등의 이웃 추격 중 — 불 끄고 [F] 틈에 숨으세요!');
        else if (redAlert) statusParts.push('붉은 센서등 점멸 — 불 끄고 [F] 웅크려 [C] 대기');
        if (mRes.janitorAlerted) statusParts.push('관리인이 경보 지점으로 접근 중 — 자리 이탈!');
        if (isHidden) statusParts.push('어둠 속 은신 중');
        if (state.mirrorTimer > 0) statusParts.push(`손거울 ${state.mirrorTimer.toFixed(1)}s`);
        if (memoryEchoNear) statusParts.push('기억의 메아리: 근처에 쪽지/단서 있음');
      }
      hudStatus.textContent = statusParts.join(' · ');
      hudStatus.classList.toggle('warn', mRes.redlightChasing || redAlert || staticGlare > 0.25 || mRes.janitorAlerted);

      hudStaminaFill.style.width = `${Math.round(state.stamina * 100)}%`;

      // REC 시계 & 층 표시 갱신
      const sec = Math.floor(state.elapsed);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      hudRec.textContent = `REC ● 02:${mm}:${ss} · ${String(state.floor).padStart(2, '0')}F`;

      if (mRes.caughtBy) {
        triggerCaught(mRes.caughtBy);
      }
    } else if (level) {
      // 타이틀·메뉴 배경에서도 아파트 복도가 살아 숨 쉬듯 미세하게 움직임
      camera.position.set(level.spawnPos.x, 1.55, level.spawnPos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = (level.spawnYaw ?? 0) + Math.sin(timeSec * 0.28) * 0.14;
      camera.rotation.x = -0.04;
      level.updateLights(timeSec, { redlightPos: monsters?.redlight?.pos || null, janitorPos: null, breakerPulse: 0 });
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
      staticGlare,
      safeWarmth: state.isSafeFloor,
      dawnFade: state.dawnFade,
    });
  }

  // 초기 배경용 10층 로드
  loadFloor(10, { showTransition: false });
  updateToolUI();
  updateObjectiveUI();
  updateSoundUI();
  setMode('title');
  rafId = requestAnimationFrame(tick);

  // 디버그 & 검증 훅 (verifier 용)
  window.__horror = {
    state,
    get level() { return level; },
    get monsters() { return monsters; },
    start: () => resetRun(),
    gotoFloor: (n) => {
      const f = Math.max(1, Math.min(10, Number(n) || 10));
      loadFloor(f, { showTransition: false });
      setMode('playing');
      return { floor: state.floor, zone: state.zone, isSafeFloor: state.isSafeFloor, keypadCode: level.keypadCode };
    },
    openKeypad: () => {
      const exitTarget = level?.interactables?.find((it) => it.kind === 'exit') || null;
      openKeypadModal(exitTarget);
    },
    grantAllNotes: () => {
      for (const id of Object.keys(MEMORY_NOTES)) recordNoteFound(id);
      return loadProgress();
    },
    triggerClear: () => triggerClear(),
  };

  return {
    destroy() {
      if (transitionTimer) clearTimeout(transitionTimer);
      if (keypadErrorTimer) clearTimeout(keypadErrorTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      disposeCurrentFloor();
      audio.destroy();
      renderer.dispose();
    },
  };
}
