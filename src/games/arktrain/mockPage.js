import * as THREE from 'three';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createPlayer, WEAPONS } from './player.js';
import { createCombatWorld } from './enemies.js';
import { sfx } from './sfx.js';

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 160);

const tex = createTextures();
const world = createWorld(scene, tex);
const player = createPlayer(scene, tex);
const combat = createCombatWorld(scene, tex, world);

// === DOM 요소 (조용한 HUD) ===
const elPhase = document.getElementById('hud-phase');
const elSub = document.getElementById('hud-sub');
const elEngBar = document.getElementById('eng-bar');
const elEngVal = document.getElementById('eng-val');
const elHpBar = document.getElementById('hp-bar');
const elHpVal = document.getElementById('hp-val');
const elStaBar = document.getElementById('sta-bar');
const elKitVal = document.getElementById('kit-val');
const elScrapVal = document.getElementById('scrap-val');
const elBossWrap = document.getElementById('boss-wrap');
const elBossBar = document.getElementById('boss-bar');
const elBossState = document.getElementById('boss-state');
const elBanner = document.getElementById('banner');
const elCallout = document.getElementById('callout');
const elCross = document.getElementById('crosshair');
const elWeaponBar = document.getElementById('weapon-bar');
const elRmbHint = document.getElementById('rmb-hint');
const elQHint = document.getElementById('q-hint');
const elStartOverlay = document.getElementById('start-overlay');
const elResultOverlay = document.getElementById('result-overlay');
const elResultTitle = document.getElementById('result-title');
const elResultDesc = document.getElementById('result-desc');
const elHurtVignette = document.getElementById('hurt-vignette');

// === 게임 상태 ===
const engineState = { hp: 200, maxHp: 200 };
const game = {
  started: false,
  phase: 'wave', // wave | boss | victory | defeat
  waveSpawned: 0,
  waveTotal: 10,
  waveKilled: 0,
  spawnTimer: 1.2,
  hitStop: 0,
  shake: 0,
  bannerTimer: 0,
  calloutTimer: 0,
  hitMarker: 0,
};

function showBanner(text, dur = 2.6) {
  elBanner.textContent = text;
  elBanner.classList.add('on');
  game.bannerTimer = dur;
}

function showCallout(text, color = '#ffd48a', dur = 1.2) {
  elCallout.textContent = text;
  elCallout.style.color = color;
  elCallout.classList.add('on');
  game.calloutTimer = dur;
}

function updateWeaponUI() {
  const w = WEAPONS[player.state.weaponIdx];
  elWeaponBar.innerHTML = WEAPONS.map((item, i) => `
    <button class="w-slot ${i === player.state.weaponIdx ? 'active' : ''}" data-idx="${i}">
      <span class="w-key">${item.key}</span>
      <span class="w-name">${item.name}</span>
    </button>
  `).join('');
  elRmbHint.textContent = w.rmbHint;
  elWeaponBar.querySelectorAll('.w-slot').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      player.setWeapon(Number(btn.dataset.idx));
      updateWeaponUI();
    });
  });
}
updateWeaponUI();

function startWaveMode() {
  elResultOverlay.classList.add('hidden');
  combat.clearAll();
  world.setBossMode(false);
  world.resetBarricades();
  player.reset();
  engineState.hp = engineState.maxHp;
  game.phase = 'wave';
  game.waveSpawned = 0;
  game.waveKilled = 0;
  game.spawnTimer = 1.0;
  showBanner('밤 주행 · 방주 기차를 지켜라', 2.4);
  sfx.trainHorn();
}

function startBossMode() {
  elResultOverlay.classList.add('hidden');
  combat.clearAll();
  world.setBossMode(true);
  player.state.hp = player.state.maxHp;
  player.state.dead = false;
  player.state.kits = Math.max(player.state.kits, 3);
  game.phase = 'boss';
  combat.spawnBoss();
  sfx.trainHorn();
  showBanner('급정거 · 보스: 서리 닻지기', 3.0);
  showCallout('오른쪽 경사로로 내려가 싸우세요 · 황금 섬광 시 우클릭 패링', '#ffd48a', 3.2);
}

function endGame(victory, reason) {
  game.phase = victory ? 'victory' : 'defeat';
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  elResultTitle.textContent = victory ? '정거장 돌파!' : '방어 실패';
  elResultTitle.style.color = victory ? '#ffd48a' : '#ff8a7a';
  elResultDesc.textContent = reason;
  elResultOverlay.classList.remove('hidden');
}

function handleCombatEvent(ev) {
  if (ev === 'zombie_killed') {
    game.waveKilled++;
    player.state.scrap += 6;
    if (game.phase === 'wave' && game.waveKilled >= game.waveTotal) {
      setTimeout(() => {
        if (game.phase === 'wave') startBossMode();
      }, 900);
    }
  } else if (ev === 'parry_boss') {
    game.hitStop = 0.14;
    game.shake = 0.36;
    showCallout('패링 성공! 보스 그로기 (4초 폭딜)', '#ffd48a', 2.2);
  } else if (ev === 'parry_zombie') {
    game.hitStop = 0.08;
    game.shake = 0.2;
    showCallout('패링 반격!', '#ffd48a', 1.0);
  } else if (ev === 'dodge_perfect') {
    showCallout('구르기 회피!', '#8be6ff', 1.0);
  } else if (ev === 'boss_warn_parry') {
    showCallout('황금 섬광! 우클릭으로 패링!', '#ffd48a', 1.1);
  } else if (ev === 'boss_warn_red') {
    showCallout('붉은 장판! 스페이스로 구르기 회피!', '#ff8570', 1.2);
  } else if (ev === 'boss_slam') {
    game.shake = 0.28;
  } else if (ev === 'player_hit') {
    game.shake = 0.22;
  } else if (ev === 'engine_hit') {
    game.shake = 0.12;
  } else if (ev === 'boss_killed') {
    game.hitStop = 0.16;
    game.shake = 0.4;
    player.state.scrap += 50;
    setTimeout(() => endGame(true, '서리 닻지기를 쓰러뜨리고 다음 설원 구간으로 출발할 준비를 마쳤어요!'), 1000);
  }
}

// === 공격 · 스킬 · 수리 판정 ===
const raycaster = new THREE.Raycaster();

function performAttack(isSkill = false) {
  if (player.state.dead || !game.started) return;
  const w = WEAPONS[player.state.weaponIdx];
  if (isSkill) {
    if (player.state.qCd > 0) return;
    player.state.qCd = w.qCd;
  } else {
    if (player.state.atkCd > 0) return;
    player.state.atkCd = w.cd;
  }

  player.state.swingAnim = 0.24;
  player.state.swingCombo++;
  const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.25, 0));
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const flatFwd = new THREE.Vector3(-Math.sin(player.state.yaw), 0, -Math.cos(player.state.yaw)).normalize();

  if (w.melee) {
    // 근접 무기 (파쇄 방망이 / 열선 해머)
    const isHammer = w.id === 'hammer';
    sfx.swing(isHammer || isSkill);
    const range = w.range + (isSkill ? 1.8 : 0);
    const dmg = w.dmg * (isSkill ? 1.75 : 1.0);
    const knock = (isHammer ? 8.5 : 4.5) * (isSkill ? 1.5 : 1.0);

    if (isSkill && w.id === 'bat') {
      // 돌진 베기: 앞으로 빠르게 전진
      player.root.position.addScaledVector(flatFwd, 2.8);
      combat.spawnRing(player.root.position, 3.8, 0xffd470, 0.3);
    } else if (isHammer) {
      combat.spawnRing(
        player.root.position.clone().addScaledVector(flatFwd, 1.6),
        isSkill ? 5.6 : 3.2,
        0xff8c38,
        0.34
      );
      game.shake = Math.max(game.shake, isSkill ? 0.26 : 0.12);
    }

    let hitAny = false;
    for (let i = combat.zombies.length - 1; i >= 0; i--) {
      const z = combat.zombies[i];
      const toZ = z.mesh.position.clone().sub(player.root.position);
      toZ.y = 0;
      const d = toZ.length();
      if (d <= range && (isSkill || flatFwd.dot(toZ.clone().normalize()) > 0.15 || d < 1.6)) {
        combat.damageZombie(z, dmg, toZ.normalize(), knock, () => handleCombatEvent('zombie_killed'));
        hitAny = true;
      }
    }
    if (combat.boss.active) {
      const toB = combat.bossGroup.position.clone().sub(player.root.position);
      toB.y = 0;
      if (toB.length() <= range + 1.5) {
        combat.damageBoss(dmg, false, handleCombatEvent);
        hitAny = true;
      }
    }
    if (hitAny) {
      sfx.hit(isHammer || isSkill);
      game.hitMarker = 0.14;
      if (isHammer || isSkill) game.hitStop = 0.05;
    }
  } else {
    // 원거리 무기 (더블배럴 산탄총 / 설원 저격소총)
    const isShotgun = w.id === 'shotgun';
    if (isShotgun) sfx.shotgun();
    else sfx.rifle();
    game.shake = Math.max(game.shake, isShotgun ? 0.16 : 0.08);

    const pellets = isShotgun ? (isSkill ? 10 : 6) : 1;
    const spread = isShotgun ? 0.085 : player.state.aiming ? 0.004 : 0.014;
    const pierce = !isShotgun && isSkill;
    const dmg = w.dmg * (isSkill ? 1.85 : 1.0) * (player.state.aiming && !isShotgun ? 1.35 : 1.0);

    for (let p = 0; p < pellets; p++) {
      const dir = camDir.clone();
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();
      raycaster.set(camera.position, dir);
      raycaster.far = w.range;

      let endPoint = camera.position.clone().addScaledVector(dir, w.range);
      let hit = false;

      // 보스 히트 체크 (약점 코어 우선 판정!)
      if (combat.boss.active) {
        const corePos = combat.bossCoreWorldPos();
        const bCenter = combat.bossGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0));
        const distToCore = raycaster.ray.distanceToPoint(corePos);
        const distToBody = raycaster.ray.distanceToPoint(bCenter);
        if (distToCore < 0.72) {
          combat.damageBoss(dmg, true, handleCombatEvent);
          endPoint = corePos;
          hit = true;
          game.hitMarker = 0.18;
          showCallout('약점 치명타!', '#72ebff', 0.65);
        } else if (distToBody < 1.55) {
          combat.damageBoss(dmg, false, handleCombatEvent);
          endPoint = bCenter;
          hit = true;
          game.hitMarker = 0.14;
        }
      }

      // 좀비 히트 체크
      if (!hit || pierce) {
        for (let i = combat.zombies.length - 1; i >= 0; i--) {
          const z = combat.zombies[i];
          const zPos = z.mesh.position.clone().add(new THREE.Vector3(0, 1.05, 0));
          const distRay = raycaster.ray.distanceToPoint(zPos);
          const distCam = camera.position.distanceTo(zPos);
          if (distRay < 0.68 && distCam <= w.range) {
            combat.damageZombie(z, dmg, dir.clone().setY(0).normalize(), isShotgun ? 6.5 : 3.0, () => handleCombatEvent('zombie_killed'));
            endPoint = zPos;
            hit = true;
            game.hitMarker = 0.14;
            if (!pierce) break;
          }
        }
      }

      combat.spawnTracer(origin, endPoint, pierce ? 0x72ebff : isSkill ? 0xff7733 : 0xffd680, pierce ? 0.22 : 0.08);
    }
  }
}

function handleRightClick(down) {
  if (player.state.dead || !game.started) return;
  const w = WEAPONS[player.state.weaponIdx];
  if (w.id === 'bat') {
    if (down && player.state.rmbCd <= 0) {
      player.state.parryTimer = 0.3;
      player.state.rmbCd = 0.62;
      sfx.parryStance();
    }
  } else if (w.id === 'hammer') {
    player.state.guarding = down;
  } else if (w.id === 'rifle') {
    player.state.aiming = down;
  } else if (w.id === 'shotgun') {
    if (down && player.state.rmbCd <= 0 && player.state.stamina >= 18) {
      // 백스텝 폭발 샷!
      player.state.rmbCd = 1.6;
      player.state.stamina -= 18;
      player.state.iFrames = 0.22;
      performAttack(false);
      const back = new THREE.Vector3(Math.sin(player.state.yaw), 0, Math.cos(player.state.yaw));
      player.root.position.addScaledVector(back, 2.5);
    }
  }
}

function tryRepair() {
  if (player.state.dead || !game.started) return;
  // 가까운 손상된 바리케이드 또는 기관차 수리
  let repaired = false;
  for (const b of world.barricades) {
    if (b.hp < b.maxHp && Math.hypot(player.root.position.x - b.x, player.root.position.z - b.z) < 3.4) {
      b.hp = Math.min(b.maxHp, b.hp + 40);
      combat.spawnSparks(new THREE.Vector3(b.x, 1.5, b.z), 0x72ebff, 6);
      repaired = true;
      showCallout('바리케이드 수리 +40', '#8be6ff', 1.0);
      break;
    }
  }
  if (!repaired && engineState.hp < engineState.maxHp && player.root.position.z < -3.0) {
    engineState.hp = Math.min(engineState.maxHp, engineState.hp + 35);
    combat.spawnSparks(new THREE.Vector3(0, 1.7, -5.2), 0x72ebff, 6);
    repaired = true;
    showCallout('기관차 엔진 수리 +35', '#8be6ff', 1.0);
  }
  if (repaired) sfx.repair();
}

// === 입력 처리 ===
const keys = {};
let lastMoveVec = new THREE.Vector3();

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!game.started) return;
  if (e.code === 'Digit1') { player.setWeapon(0); updateWeaponUI(); }
  if (e.code === 'Digit2') { player.setWeapon(1); updateWeaponUI(); }
  if (e.code === 'Digit3') { player.setWeapon(2); updateWeaponUI(); }
  if (e.code === 'Digit4') { player.setWeapon(3); updateWeaponUI(); }
  if (e.code === 'Space') { e.preventDefault(); player.tryDodge(lastMoveVec); }
  if (e.code === 'KeyQ') performAttack(true);
  if (e.code === 'KeyF') tryRepair();
  if (e.code === 'KeyH' || e.code === 'KeyE') {
    if (player.tryHeal()) showCallout('회복 키트 사용 +45', '#9af0b5', 1.0);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('mousedown', (e) => {
  if (!game.started) return;
  sfx.unlock();
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
  if (e.button === 0) performAttack(false);
  if (e.button === 2) handleRightClick(true);
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 2) handleRightClick(false);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas) return;
  player.state.yaw -= e.movementX * 0.0024;
  player.state.pitch = THREE.MathUtils.clamp(player.state.pitch + e.movementY * 0.002, -0.22, 0.72);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// === UI 버튼 연결 ===
document.getElementById('btn-start').addEventListener('click', () => {
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startWaveMode();
  canvas.requestPointerLock?.();
});

document.getElementById('btn-boss').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startBossMode();
});

document.getElementById('btn-restart').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startWaveMode();
});

const btnMute = document.getElementById('btn-mute');
btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.setMuted(!sfx.muted);
  btnMute.textContent = sfx.muted ? '소리 켜기' : '소리 끄기';
});

document.getElementById('btn-retry-wave').addEventListener('click', () => {
  startWaveMode();
  canvas.requestPointerLock?.();
});
document.getElementById('btn-retry-boss').addEventListener('click', () => {
  startBossMode();
  canvas.requestPointerLock?.();
});

// === 메인 루프 ===
let prev = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  // 히트스톱 (패링·강타 순간 잠깐 멈춤 — 타격감 핵심!)
  if (game.hitStop > 0) {
    game.hitStop -= dt;
    renderer.render(scene, camera);
    return;
  }

  game.shake = Math.max(0, game.shake - dt * 1.4);
  game.hitMarker = Math.max(0, game.hitMarker - dt);

  if (game.bannerTimer > 0) {
    game.bannerTimer -= dt;
    if (game.bannerTimer <= 0) elBanner.classList.remove('on');
  }
  if (game.calloutTimer > 0) {
    game.calloutTimer -= dt;
    if (game.calloutTimer <= 0) elCallout.classList.remove('on');
  }

  world.update(dt);
  sfx.tickTrain(dt, world.state.speed / 14);

  if (game.started && (game.phase === 'wave' || game.phase === 'boss')) {
    const res = player.update(dt, keys, world, camera, game.shake);
    lastMoveVec.copy(res.move);

    // 웨이브 좀비 스폰
    if (game.phase === 'wave' && game.waveSpawned < game.waveTotal) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        game.spawnTimer = 2.3;
        const kind = game.waveSpawned === game.waveTotal - 1 ? 'brute' : game.waveSpawned % 3 === 2 ? 'runner' : 'normal';
        combat.spawnZombie(kind);
        game.waveSpawned++;
      }
    }

    combat.update(dt, player, engineState, handleCombatEvent);

    // 패배 체크
    if (player.state.dead) {
      endGame(false, '생존자가 쓰러졌습니다. 정비 후 다시 도전해 보세요!');
    } else if (engineState.hp <= 0) {
      endGame(false, '기관차 엔진이 파괴되었습니다. 바리케이드와 엔진을 F키로 수리하며 지켜 주세요!');
    }
  } else {
    // 시작 전 타이틀 카메라: 1-B 참고 그림처럼 기차 뒤쪽에서 설원 열차 감상!
    const t = now * 0.00025;
    camera.position.set(1.4 + Math.sin(t) * 0.9, 3.6, 8.2);
    camera.lookAt(-0.4, 1.8, -4.5);
  }

  // === 조용한 HUD 갱신 ===
  elPhase.textContent = game.phase === 'boss' ? '얼음 호수 폐역 · 보스전' : '설원 야간 주행 · 웨이브 1';
  elSub.textContent = game.phase === 'boss'
    ? '보스의 황금 섬광 공격은 우클릭 패링 · 붉은 장판은 스페이스 회피'
    : `남은 좀비 ${Math.max(0, game.waveTotal - game.waveKilled)}마리 · F키로 바리케이드·엔진 수리`;

  elEngBar.style.width = `${(engineState.hp / engineState.maxHp) * 100}%`;
  elEngVal.textContent = `${Math.ceil(engineState.hp)} / ${engineState.maxHp}`;
  elHpBar.style.width = `${(player.state.hp / player.state.maxHp) * 100}%`;
  elHpVal.textContent = `${Math.ceil(player.state.hp)}`;
  elStaBar.style.width = `${(player.state.stamina / player.state.maxStamina) * 100}%`;
  elKitVal.textContent = `${player.state.kits}`;
  elScrapVal.textContent = `${player.state.scrap}`;

  const w = WEAPONS[player.state.weaponIdx];
  elQHint.textContent = player.state.qCd > 0 ? `Q ${w.qName} (${player.state.qCd.toFixed(1)}초)` : `Q ${w.qName} 준비됨`;
  elQHint.style.color = player.state.qCd > 0 ? '#c9bda9' : '#ffd48a';

  elBossWrap.style.display = combat.boss.active ? 'flex' : 'none';
  if (combat.boss.active) {
    elBossBar.style.width = `${(combat.boss.hp / combat.boss.maxHp) * 100}%`;
    elBossState.textContent = combat.boss.state === 'groggy'
      ? `그로기! 폭딜 타임 (${combat.boss.groggy.toFixed(1)}초)`
      : `체력 ${Math.ceil(combat.boss.hp)} / ${combat.boss.maxHp}`;
  }

  elCross.classList.toggle('hit', game.hitMarker > 0);
  elCross.classList.toggle('parry', player.state.parryTimer > 0);
  elHurtVignette.style.opacity = String(player.state.hurtFlash * 2.2);

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
