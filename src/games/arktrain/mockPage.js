import * as THREE from 'three';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createPlayer, WEAPONS, getMasteryGrade } from './player.js';
import { getUpgradeInfo } from './weapons.js';
import { createCombatWorld } from './enemies.js';
import { createFamilyAndDeco } from './family.js';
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
const family = createFamilyAndDeco(scene, tex, world);

// 첫 낮 정차에서 무기 강화(20) + 가구 배치(12~14)를 바로 체험할 수 있는 초기 고철
player.state.scrap = 35;

// === DOM 요소 (조용한 HUD) ===
const elPhase = document.getElementById('hud-phase');
const elZone = document.getElementById('hud-zone');
const elSub = document.getElementById('hud-sub');
const elEngBar = document.getElementById('eng-bar');
const elEngVal = document.getElementById('eng-val');
const elHpBar = document.getElementById('hp-bar');
const elHpVal = document.getElementById('hp-val');
const elStaBar = document.getElementById('sta-bar');
const elKitVal = document.getElementById('kit-val');
const elScrapVal = document.getElementById('scrap-val');
const elComfortVal = document.getElementById('comfort-val');
const elComfortTier = document.getElementById('comfort-tier');
const elCarVal = document.getElementById('car-val');
const elBossWrap = document.getElementById('boss-wrap');
const elBossBar = document.getElementById('boss-bar');
const elBossState = document.getElementById('boss-state');
const elBanner = document.getElementById('banner');
const elCallout = document.getElementById('callout');
const elInteractHint = document.getElementById('interact-hint');
const elCross = document.getElementById('crosshair');
const elReloadWrap = document.getElementById('reload-wrap');
const elReloadZone = document.getElementById('reload-zone');
const elReloadNeedle = document.getElementById('reload-needle');
const elWeaponBar = document.getElementById('weapon-bar');
const elAmmoInfo = document.getElementById('ammo-info');
const elUltBar = document.getElementById('ult-bar');
const elRmbHint = document.getElementById('rmb-hint');
const elQHint = document.getElementById('q-hint');
const elMasteryHint = document.getElementById('mastery-hint');
const elDayCtaWrap = document.getElementById('day-cta-wrap');
const elStartOverlay = document.getElementById('start-overlay');
const elResultOverlay = document.getElementById('result-overlay');
const elResultTitle = document.getElementById('result-title');
const elResultDesc = document.getElementById('result-desc');
const elHurtVignette = document.getElementById('hurt-vignette');
const elUltOverlay = document.getElementById('ult-overlay');
const elUltFlash = document.getElementById('ult-flash');
const elUltName = document.getElementById('ult-name');
const elUltQuote = document.getElementById('ult-quote');

// 정비·꾸미기 드로어
const elDrawerOverlay = document.getElementById('drawer-overlay');
const elDrawerScrap = document.getElementById('drawer-scrap');
const elDrawerBody = document.getElementById('drawer-body');
const elDrawerTabs = Array.from(document.querySelectorAll('.d-tab'));
const btnDrawer = document.getElementById('btn-drawer');
const btnView = document.getElementById('btn-view');
const btnMute = document.getElementById('btn-mute');
const btnNextDay = document.getElementById('btn-next-day');

// === 게임 상태 ===
const engineState = { hp: 200, maxHp: 200 };
const game = {
  started: false,
  dayCount: 1,
  phase: 'day', // day | wave | boss | victory | defeat
  waveSpawned: 0,
  waveTotal: 10,
  waveKilled: 0,
  spawnTimer: 1.2,
  hitStop: 0,
  shake: 0,
  timeScale: 1.0,
  slowMoTimer: 0,
  ultOverlayTimer: 0,
  bannerTimer: 0,
  calloutTimer: 0,
  hitMarker: 0,
  drawerOpen: false,
  drawerTab: 'weapons',
  prevDoorOpen: false,
  deadeyeQueue: [],
};

const CAR2_COST = 60;

function showBanner(text, dur = 2.6) {
  elBanner.textContent = text;
  elBanner.classList.add('on');
  game.bannerTimer = dur;
}

function showCallout(text, color = '#ffd48a', dur = 1.4) {
  elCallout.textContent = text;
  elCallout.style.color = color;
  elCallout.classList.add('on');
  game.calloutTimer = dur;
}

function triggerUltCinema(weapon) {
  const flashColors = {
    thunder: 'rgba(30, 44, 122, 0.5)',
    highnoon: 'rgba(186, 102, 26, 0.44)',
    solar: 'rgba(216, 114, 22, 0.46)',
    blizzard: 'rgba(42, 166, 214, 0.44)',
  };
  elUltFlash.style.background = flashColors[weapon.ultTheme] || 'rgba(30, 44, 122, 0.45)';
  elUltName.textContent = weapon.qName;
  elUltName.style.color = weapon.accentHex || '#ffd48a';
  elUltQuote.textContent = weapon.ultQuote;
  elUltOverlay.classList.add('on');
  game.ultOverlayTimer = 1.25;
}

function updateWeaponUI() {
  const w = WEAPONS[player.state.weaponIdx];
  elWeaponBar.innerHTML = WEAPONS.map((item, i) => {
    const lv = player.state.weaponLevels[item.id] || 1;
    return `
      <button class="w-slot ${i === player.state.weaponIdx ? 'active' : ''}" data-idx="${i}">
        <span class="w-key">${item.key}</span>
        <span class="w-name">${item.shortName}</span>
        <span class="w-stars">${item.stars} Lv.${lv}</span>
      </button>
    `;
  }).join('');
  elRmbHint.textContent = w.rmbHint;
  elWeaponBar.querySelectorAll('.w-slot').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      player.setWeapon(Number(btn.dataset.idx));
      updateWeaponUI();
      if (game.drawerOpen) renderDrawer();
    });
  });
}
updateWeaponUI();

function updateViewButton() {
  btnView.textContent = player.state.viewMode === 'first' ? '1인칭(V)' : '3인칭(V)';
}
updateViewButton();

// === 정비 · 꾸미기 드로어 ===
function setDrawerOpen(open) {
  game.drawerOpen = !!open;
  elDrawerOverlay.classList.toggle('hidden', !game.drawerOpen);
  if (game.drawerOpen) {
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    renderDrawer();
  }
}

function setDrawerTab(tab) {
  game.drawerTab = tab;
  for (const btn of elDrawerTabs) {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  }
  renderDrawer();
}

function formatBuffsSummary(buffs) {
  const parts = [];
  if (buffs.maxHpBonus > 0) parts.push(`최대 체력 +${buffs.maxHpBonus}`);
  if (buffs.extraKits > 0) parts.push(`회복 키트 +${buffs.extraKits}`);
  if (buffs.staminaRegenMult > 1) parts.push(`기력 회복 +${Math.round((buffs.staminaRegenMult - 1) * 100)}%`);
  if (buffs.atkMult > 1) parts.push(`팀 공격력 +${Math.round((buffs.atkMult - 1) * 100)}%`);
  if (buffs.scrapMult > 1) parts.push(`고철 획득 +${Math.round((buffs.scrapMult - 1) * 100)}%`);
  return parts.length > 0 ? parts.join(' · ') : '가구를 배치해 쾌적도 30 이상을 달성하면 팀 버프가 열립니다.';
}

function renderDrawer() {
  elDrawerScrap.textContent = String(player.state.scrap);

  if (game.drawerTab === 'weapons') {
    const rows = WEAPONS.map((w, idx) => {
      const lv = player.state.weaponLevels[w.id] || 1;
      const lvInfo = getUpgradeInfo(lv);
      const mEntry = player.state.mastery[w.id] || { xp: 0, kills: 0, ults: 0 };
      const grade = getMasteryGrade(mEntry.xp);
      const isEquipped = player.state.weaponIdx === idx;
      const canAfford = !lvInfo.isMax && player.state.scrap >= lvInfo.nextCost;
      const dmgNow = player.getWeaponDamage(w.id);

      return `
        <div class="d-row">
          <div class="d-info">
            <div class="d-title">
              <span>${w.name}</span>
              <span class="d-stars">${w.stars} ${w.difficultyLabel}</span>
              <span class="d-badge">Lv.${lv}</span>
              <span class="d-badge" style="color:${grade.color}">숙련도 ${grade.title} (${mEntry.xp}${grade.nextXp ? '/' + grade.nextXp : ''})</span>
            </div>
            <div class="d-desc">${w.role} · 현재 위력 ${dmgNow} · 필살기: ${w.qName}</div>
            <div class="d-evo ${lvInfo.evoUnlocked ? 'unlocked' : ''}">
              Lv.3 진화 [${w.evoLv3.name}] ${lvInfo.evoUnlocked ? '해금됨' : '잠김'} — ${w.evoLv3.desc}
            </div>
          </div>
          <div class="d-actions">
            ${isEquipped ? '<span class="d-done">장착 중</span>' : `<button class="q-btn" data-equip="${idx}">장착</button>`}
            ${
              lvInfo.isMax
                ? '<span class="d-done">최대 강화</span>'
                : `<button class="q-btn ${canAfford ? 'accent' : ''}" data-upgrade="${w.id}" ${canAfford ? '' : 'disabled'}>강화 (${lvInfo.nextCost})</button>`
            }
          </div>
        </div>
      `;
    }).join('');
    elDrawerBody.innerHTML = rows;

    elDrawerBody.querySelectorAll('[data-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        player.setWeapon(Number(btn.dataset.equip));
        updateWeaponUI();
        renderDrawer();
      });
    });
    elDrawerBody.querySelectorAll('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = player.upgradeWeapon(btn.dataset.upgrade, player.state);
        if (res.ok) {
          const w = WEAPONS.find((it) => it.id === res.weaponId);
          if (res.evo) {
            showCallout(`${w.shortName} Lv.${res.level} 진화 해금 · ${res.evo.name}!`, '#ffd48a', 2.4);
          } else {
            showCallout(`${w.shortName} Lv.${res.level} 강화 완료!`, '#ffd48a', 1.6);
          }
          updateWeaponUI();
          renderDrawer();
        }
      });
    });
  } else if (game.drawerTab === 'deco') {
    const comfort = family.getComfortState();
    const catalog = family.getCatalog();
    const nextText = comfort.nextTierScore ? `다음 단계까지 ${Math.max(0, comfort.nextTierScore - comfort.score)}점` : '최고 쾌적도 달성';
    const summaryHtml = `
      <div class="d-summary">
        <div>객차 쾌적도 <strong>${comfort.score}</strong> · <strong>${comfort.tier}단계</strong> (${nextText})</div>
        <div class="d-buffs">활성 팀 버프: ${formatBuffsSummary(comfort.buffs)}</div>
      </div>
    `;
    const rows = catalog.map((item) => {
      const canAfford = !item.placed && player.state.scrap >= item.cost;
      return `
        <div class="d-row">
          <div class="d-info">
            <div class="d-title">
              <span>${item.name}</span>
              <span class="d-badge">쾌적도 +${item.comfort}</span>
            </div>
            <div class="d-desc">${item.desc}</div>
          </div>
          <div class="d-actions">
            ${
              item.placed
                ? '<span class="d-done">배치됨</span>'
                : `<button class="q-btn ${canAfford ? 'accent' : ''}" data-place="${item.id}" ${canAfford ? '' : 'disabled'}>배치 (${item.cost})</button>`
            }
          </div>
        </div>
      `;
    }).join('');
    elDrawerBody.innerHTML = summaryHtml + rows;

    elDrawerBody.querySelectorAll('[data-place]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = family.buyAndPlace(btn.dataset.place, player.state);
        if (res.ok) {
          player.applyComfortBuffs(res.comfort.buffs);
          sfx.placeFurniture();
          showCallout(`${res.item.name} 배치 완료! (쾌적도 ${res.comfort.score})`, '#ffd48a', 2.0);
          renderDrawer();
        }
      });
    });
  } else {
    const carCount = world.state.carCount || 1;
    const canExpand = carCount < 2 && player.state.scrap >= CAR2_COST;
    const isDay = game.phase === 'day';
    elDrawerBody.innerHTML = `
      <div class="d-row">
        <div class="d-info">
          <div class="d-title">
            <span>2번 객차 연결</span>
            <span class="d-badge">현재 ${carCount}칸 / 최대 2칸</span>
          </div>
          <div class="d-desc">뒤쪽 연결 통로와 2번 오픈 데크 객차를 연결해 방어·이동 구역을 넓힙니다.</div>
        </div>
        <div class="d-actions">
          ${
            carCount >= 2
              ? '<span class="d-done">연결 완료</span>'
              : `<button class="q-btn ${canExpand ? 'accent' : ''}" id="btn-expand-car" ${canExpand ? '' : 'disabled'}>연결 (${CAR2_COST})</button>`
          }
        </div>
      </div>
      <div class="d-row">
        <div class="d-info">
          <div class="d-title">
            <span>기차 상태 점검</span>
            <span class="d-badge">기관차 ${Math.ceil(engineState.hp)} / ${engineState.maxHp}</span>
          </div>
          <div class="d-desc">낮 정차 중에는 바리케이드와 기관차를 무료로 완전체 정비할 수 있습니다.</div>
        </div>
        <div class="d-actions">
          <button class="q-btn" id="btn-full-repair" ${isDay ? '' : 'disabled'}>전체 수리</button>
        </div>
      </div>
      <div class="d-footer-cta">
        <div class="d-desc">
          ${isDay ? `${game.dayCount}일차 밤 주행을 시작합니다. 준비가 끝났으면 출발하세요.` : '현재 전투가 진행 중입니다.'}
        </div>
        <button class="q-btn primary" id="btn-drawer-depart">${isDay ? '밤 출발하기' : '낮 정비로 복귀'}</button>
      </div>
    `;

    const btnExpand = document.getElementById('btn-expand-car');
    if (btnExpand) {
      btnExpand.addEventListener('click', () => {
        if (world.state.carCount < 2 && player.state.scrap >= CAR2_COST) {
          player.state.scrap -= CAR2_COST;
          world.setCarCount(2);
          sfx.upgrade();
          showCallout('2번 객차 연결 완료! 뒤쪽 데크가 개방되었습니다.', '#ffd48a', 2.4);
          renderDrawer();
        }
      });
    }
    const btnFullRepair = document.getElementById('btn-full-repair');
    if (btnFullRepair) {
      btnFullRepair.addEventListener('click', () => {
        world.resetBarricades();
        engineState.hp = engineState.maxHp;
        player.state.hp = player.state.maxHp;
        player.state.kits = player.state.maxKits;
        sfx.repair();
        showCallout('바리케이드·기관차·장비 정비 완료!', '#8be6ff', 1.8);
        renderDrawer();
      });
    }
    const btnDepart = document.getElementById('btn-drawer-depart');
    if (btnDepart) {
      btnDepart.addEventListener('click', () => {
        setDrawerOpen(false);
        if (game.phase === 'day') {
          startWaveMode();
          canvas.requestPointerLock?.();
        } else {
          startDayMode();
        }
      });
    }
  }
}

// === 페이즈 전환 (낮 정차 ↔ 밤 주행 ↔ 보스전) ===
function startDayMode() {
  elResultOverlay.classList.add('hidden');
  setDrawerOpen(false);
  game.deadeyeQueue.length = 0;
  game.timeScale = 1.0;
  game.slowMoTimer = 0;
  combat.clearAll();
  world.setBossMode(false);
  world.setDayMode(true);
  world.resetBarricades();
  player.reset();
  engineState.hp = engineState.maxHp;
  game.phase = 'day';
  showBanner(`${game.dayCount}일차 낮 · 간이역 정차`, 2.6);
  showCallout('객차 안 가족에게 인사(F) · 정비·꾸미기(Tab) 후 밤 출발!', '#ffd48a', 3.0);
}

function startWaveMode() {
  elResultOverlay.classList.add('hidden');
  setDrawerOpen(false);
  game.deadeyeQueue.length = 0;
  game.timeScale = 1.0;
  game.slowMoTimer = 0;
  combat.clearAll();
  world.setBossMode(false);
  world.setDayMode(false);
  world.resetBarricades();
  player.reset();
  engineState.hp = engineState.maxHp;
  game.phase = 'wave';
  game.waveTotal = 8 + game.dayCount * 2;
  game.waveSpawned = 0;
  game.waveKilled = 0;
  game.spawnTimer = 1.0;
  showBanner(`${game.dayCount}일차 밤 · 방주 기차를 지켜라`, 2.5);
  sfx.trainHorn();
}

function startBossMode() {
  elResultOverlay.classList.add('hidden');
  setDrawerOpen(false);
  game.deadeyeQueue.length = 0;
  game.timeScale = 1.0;
  game.slowMoTimer = 0;
  combat.clearAll();
  world.setDayMode(false);
  world.setBossMode(true);
  player.state.hp = player.state.maxHp;
  player.state.dead = false;
  player.state.kits = Math.max(player.state.kits, player.state.maxKits);
  game.phase = 'boss';
  combat.spawnBoss();
  sfx.trainHorn();
  showBanner('급정거 · 보스: 서리 닻지기', 3.0);
  showCallout('오른쪽 경사로로 내려가 싸우세요 · 황금 섬광 시 우클릭 패링', '#ffd48a', 3.2);
}

function endGame(victory, reason) {
  game.phase = victory ? 'victory' : 'defeat';
  game.deadeyeQueue.length = 0;
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  elResultTitle.textContent = victory ? '정거장 돌파!' : '방어 실패';
  elResultTitle.style.color = victory ? '#ffd48a' : '#ff8a7a';
  elResultDesc.textContent = reason;
  btnNextDay.style.display = victory ? '' : 'none';
  elResultOverlay.classList.remove('hidden');
}

function triggerKatanaParryChain() {
  const w = WEAPONS[player.state.weaponIdx];
  if (w.id !== 'katana') return;
  const lvInfo = getUpgradeInfo(player.state.weaponLevels.katana || 1);
  if (!lvInfo.evoUnlocked) return;
  const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));
  for (let i = combat.zombies.length - 1; i >= 0; i--) {
    const z = combat.zombies[i];
    if (z.mesh.position.distanceTo(player.root.position) <= 5.5) {
      const zPos = z.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0));
      combat.spawnTracer(origin, zPos, 0xb18aff, 0.2);
      combat.damageZombie(z, 35, null, 2.5, () => handleCombatEvent('zombie_killed'));
    }
  }
}

function handleCombatEvent(ev) {
  if (ev === 'zombie_killed') {
    game.waveKilled++;
    const bonus = Math.round(7 * (player.state.comfortBuffs.scrapMult || 1));
    player.state.scrap += bonus;
    const w = WEAPONS[player.state.weaponIdx];
    const mRes = player.recordWeaponHit(w.id, { isKill: true, skipGauge: true });
    if (mRes.leveledUp) {
      showCallout(`${w.shortName} 숙련도 승급 · ${mRes.grade.title}!`, mRes.grade.color, 2.2);
    }
    if (game.phase === 'wave' && game.waveKilled >= game.waveTotal) {
      setTimeout(() => {
        if (game.phase === 'wave') startBossMode();
      }, 900);
    }
  } else if (ev === 'parry_boss') {
    game.hitStop = 0.14;
    game.shake = 0.36;
    triggerKatanaParryChain();
    showCallout(`패링 성공! 보스 그로기 · 번개 스택 ${player.state.parryStacks}/3`, '#ffd48a', 2.2);
  } else if (ev === 'parry_zombie') {
    game.hitStop = 0.08;
    game.shake = 0.2;
    triggerKatanaParryChain();
    showCallout(`패링 반격! 번개 스택 ${player.state.parryStacks}/3`, '#ffd48a', 1.2);
  } else if (ev === 'dodge_perfect') {
    showCallout('구르기 회피!', '#8be6ff', 1.0);
  } else if (ev === 'boss_warn_parry') {
    showCallout('황금 섬광! 우클릭으로 패링!', '#ffd48a', 1.2);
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
    game.shake = 0.42;
    const reward = Math.round(60 * (player.state.comfortBuffs.scrapMult || 1));
    player.state.scrap += reward;
    game.dayCount++;
    setTimeout(() => {
      endGame(
        true,
        `서리 닻지기를 토벌하고 고철 +${reward}을 확보했습니다! 다음 낮 정차에서 무기를 강화하고 객차를 꾸며 보세요.`
      );
    }, 1000);
  }
}

// === 공격 · 신화 필살기 · 상호작용 판정 ===
const raycaster = new THREE.Raycaster();

function recordHitFeedback(weaponId, opts = {}) {
  const res = player.recordWeaponHit(weaponId, opts);
  if (res.leveledUp) {
    const w = WEAPONS.find((it) => it.id === weaponId);
    showCallout(`${w?.shortName || '무기'} 숙련도 승급 · ${res.grade.title}!`, res.grade.color, 2.2);
  }
}

function performUltimate() {
  if (player.state.dead || !game.started || game.drawerOpen) return;
  const w = WEAPONS[player.state.weaponIdx];
  if (!player.isUltReady(w.id)) {
    if (w.id === 'katana') {
      showCallout(`천뢰일섬 준비 중 (패링 ${player.state.parryStacks}/3 또는 게이지 ${Math.floor(player.state.ultGauge)}%)`, '#c9bda9', 1.2);
    } else {
      showCallout(`${w.qName} 게이지 ${Math.floor(player.state.ultGauge)}% / 100%`, '#c9bda9', 1.2);
    }
    return;
  }

  const ult = player.consumeUlt();
  if (!ult) return;

  player.state.swingAnim = 0.28;
  game.slowMoTimer = 0.78;
  game.timeScale = 0.22;
  game.shake = 0.42;
  triggerUltCinema(w);

  const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.25, 0));
  const flatFwd = new THREE.Vector3(-Math.sin(player.state.yaw), 0, -Math.cos(player.state.yaw)).normalize();

  if (w.id === 'katana') {
    // 천뢰일섬: 번개 일섬 돌진 + 주변 모든 적/보스 뇌전 참격
    sfx.ultThunder();
    const startPos = origin.clone();
    player.root.position.addScaledVector(flatFwd, 4.5);
    const endPos = player.root.position.clone().add(new THREE.Vector3(0, 1.25, 0));
    combat.spawnTracer(startPos, endPos, 0xb18aff, 0.42);
    combat.spawnRing(player.root.position, 8.5, 0x9b6dff, 0.5);
    combat.spawnSparks(endPos, 0xc7a8ff, 16);

    const ultDmg = Math.round(ult.dmg * 3.2);
    for (let i = combat.zombies.length - 1; i >= 0; i--) {
      const z = combat.zombies[i];
      if (z.mesh.position.distanceTo(player.root.position) <= 10.5 || z.mesh.position.distanceTo(startPos) <= 7.5) {
        const zPos = z.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0));
        combat.spawnTracer(endPos, zPos, 0xc8adff, 0.35);
        combat.damageZombie(z, ultDmg, flatFwd, 8.5, () => handleCombatEvent('zombie_killed'));
      }
    }
    if (combat.boss.active && combat.bossGroup.position.distanceTo(player.root.position) <= 12.5) {
      combat.spawnTracer(endPos, combat.bossCoreWorldPos(), 0xc8adff, 0.42);
      combat.damageBoss(ultDmg, true, handleCombatEvent);
    }
    game.hitMarker = 0.25;
  } else if (w.id === 'revolver') {
    // 하이눈 데드아이: 황혼 속 6발 자동 조준 약점 연사!
    sfx.ultHighNoon();
    const targets = combat.getTargetsForDeadeye(origin, 6);
    const shotDmg = Math.round(ult.dmg * 1.45);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    game.deadeyeQueue.length = 0;
    for (let i = 0; i < 6; i++) {
      const t = targets.length > 0 ? targets[i % targets.length] : null;
      game.deadeyeQueue.push({
        delay: 0.14 + i * 0.095,
        target: t,
        dmg: shotDmg,
        fallbackDir: camDir.clone(),
      });
    }
  } else if (w.id === 'hammer') {
    // 태양핵 내려찍기: 용암 충격파 대폭발
    sfx.ultSolarSlam();
    const slamPos = player.root.position.clone().addScaledVector(flatFwd, 2.4);
    const radius = ult.evoUnlocked ? 10.5 : 8.5;
    combat.spawnRing(slamPos, radius, 0xff9638, 0.56);
    combat.spawnRing(slamPos, radius * 0.65, 0xffe066, 0.42);
    combat.spawnSparks(slamPos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffaa38, 22);

    const ultDmg = Math.round(ult.dmg * 2.8);
    for (let i = combat.zombies.length - 1; i >= 0; i--) {
      const z = combat.zombies[i];
      const toZ = z.mesh.position.clone().sub(slamPos);
      toZ.y = 0;
      if (toZ.length() <= radius) {
        combat.damageZombie(z, ultDmg, toZ.normalize(), 14, () => handleCombatEvent('zombie_killed'));
      }
    }
    if (combat.boss.active && combat.bossGroup.position.distanceTo(slamPos) <= radius + 2.0) {
      combat.damageBoss(ultDmg, false, handleCombatEvent);
    }
    game.hitMarker = 0.25;
  } else if (w.id === 'shotgun') {
    // 이터널 블리자드(영겁의 동토): 전방 부채꼴 빙결 + 피해
    sfx.ultBlizzard();
    const ultDmg = Math.round(ult.dmg * 4.5);
    const res = combat.freezeInCone(
      origin,
      flatFwd,
      16.5,
      0.22,
      4.5,
      ultDmg,
      () => handleCombatEvent('zombie_killed'),
      handleCombatEvent
    );
    if (res.hits > 0) game.hitMarker = 0.25;
  }

  if (ult.masteryLeveledUp) {
    showCallout(`${w.shortName} 숙련도 승급 · ${ult.masteryGrade.title}!`, ult.masteryGrade.color, 2.4);
  }
}

function performAttack() {
  if (player.state.dead || !game.started || game.drawerOpen) return;
  const w = WEAPONS[player.state.weaponIdx];

  if (!player.canFire()) {
    // 원거리 탄약이 0이면 자동 재장전 유도
    if (!w.melee && !player.state.reloading && (player.state.ammoByWeapon[w.id] || 0) <= 0) {
      player.startReload();
    }
    return;
  }
  if (!w.melee && !player.consumeAmmo(1)) return;

  player.state.atkCd = w.cd;
  player.state.swingAnim = 0.24;
  player.state.swingCombo++;

  const lvInfo = getUpgradeInfo(player.state.weaponLevels[w.id] || 1);
  const dmg = player.getWeaponDamage(w.id);
  const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.25, 0));
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const flatFwd = new THREE.Vector3(-Math.sin(player.state.yaw), 0, -Math.cos(player.state.yaw)).normalize();

  if (w.melee) {
    const isHammer = w.id === 'hammer';
    if (w.id === 'katana') sfx.katanaSlash();
    else sfx.swing(isHammer);

    let range = w.range;
    if (w.id === 'katana' && lvInfo.evoUnlocked) range *= 1.2;
    if (isHammer && lvInfo.evoUnlocked) range *= 1.25;
    const knock = w.knockback || (isHammer ? 9.5 : 4.8);

    if (isHammer) {
      combat.spawnRing(
        player.root.position.clone().addScaledVector(flatFwd, 1.6),
        lvInfo.evoUnlocked ? 4.2 : 3.2,
        0xff8c38,
        0.32
      );
      game.shake = Math.max(game.shake, 0.12);
    }

    let hitAny = false;
    for (let i = combat.zombies.length - 1; i >= 0; i--) {
      const z = combat.zombies[i];
      const toZ = z.mesh.position.clone().sub(player.root.position);
      toZ.y = 0;
      const d = toZ.length();
      if (d <= range && (flatFwd.dot(toZ.clone().normalize()) > 0.12 || d < 1.6)) {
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
      sfx.hit(isHammer);
      recordHitFeedback(w.id, { isCrit: false });
      game.hitMarker = 0.14;
      if (isHammer) game.hitStop = 0.045;
    }
  } else {
    const isShotgun = w.id === 'shotgun';
    if (isShotgun) sfx.shotgun();
    else sfx.revolver();
    game.shake = Math.max(game.shake, isShotgun ? 0.16 : 0.09);

    const pellets = isShotgun ? (w.pellets || 6) + (lvInfo.evoUnlocked ? 2 : 0) : 1;
    const spread = isShotgun ? w.spread || 0.085 : player.state.aiming ? 0.003 : 0.012;
    const aimBonus = !isShotgun && player.state.aiming ? 1.35 : 1.0;
    const finalDmg = Math.round(dmg * aimBonus);

    let hitAny = false;
    let critAny = false;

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
      let pierce = false;

      // 보스 히트 체크 (약점 코어 우선 판정!)
      if (combat.boss.active) {
        const corePos = combat.bossCoreWorldPos();
        const bCenter = combat.bossGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0));
        const distToCore = raycaster.ray.distanceToPoint(corePos);
        const distToBody = raycaster.ray.distanceToPoint(bCenter);
        if (distToCore < 0.78) {
          const weakDmg = Math.round(finalDmg * (w.id === 'revolver' && player.state.aiming ? 1.38 : 1.0));
          combat.damageBoss(weakDmg, true, handleCombatEvent);
          endPoint = corePos;
          hit = true;
          hitAny = true;
          critAny = true;
          game.hitMarker = 0.18;
          showCallout('약점 치명타!', '#72ebff', 0.65);
          if (w.id === 'revolver' && lvInfo.evoUnlocked) {
            pierce = true;
            player.state.ammoByWeapon.revolver = Math.min(w.ammo, (player.state.ammoByWeapon.revolver || 0) + 1);
          }
        } else if (distToBody < 1.55) {
          combat.damageBoss(finalDmg, false, handleCombatEvent);
          endPoint = bCenter;
          hit = true;
          hitAny = true;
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
          if (distRay < 0.7 && distCam <= w.range) {
            if (isShotgun && lvInfo.evoUnlocked) {
              combat.freezeZombie(z, 0.9);
            }
            combat.damageZombie(z, finalDmg, dir.clone().setY(0).normalize(), w.knockback || 4.0, () =>
              handleCombatEvent('zombie_killed')
            );
            endPoint = zPos;
            hit = true;
            hitAny = true;
            game.hitMarker = 0.14;
            if (!pierce) break;
          }
        }
      }

      combat.spawnTracer(
        origin,
        endPoint,
        isShotgun ? 0x8beeff : critAny ? 0xffb84d : 0xffd680,
        isShotgun ? 0.07 : 0.1
      );
    }

    if (hitAny) {
      recordHitFeedback(w.id, { isCrit: critAny });
    }
  }
}

function handleRightClick(down) {
  if (player.state.dead || !game.started || game.drawerOpen) return;
  const w = WEAPONS[player.state.weaponIdx];
  if (w.id === 'katana') {
    if (down && player.state.rmbCd <= 0) {
      player.state.parryTimer = w.parryWindow || 0.28;
      player.state.rmbCd = 0.58;
      sfx.parryStance();
    }
  } else if (w.id === 'hammer') {
    player.state.guarding = down;
  } else if (w.id === 'revolver') {
    player.state.aiming = down;
  } else if (w.id === 'shotgun') {
    if (down && player.state.rmbCd <= 0 && player.state.stamina >= 18) {
      player.state.rmbCd = 1.5;
      player.state.stamina -= 18;
      player.state.iFrames = 0.24;
      performAttack();
      const back = new THREE.Vector3(Math.sin(player.state.yaw), 0, Math.cos(player.state.yaw));
      player.root.position.addScaledVector(back, 2.4);
    }
  }
}

function tryInteract() {
  if (player.state.dead || !game.started || game.drawerOpen) return;

  // 1) 난로 앞 가족(꼬마 + 모카) 쓰다듬기 / 인사
  const famRes = family.interact(player.root.position);
  if (famRes.ok) {
    sfx.petCat();
    showCallout(famRes.message, '#ffd48a', 2.6);
    return;
  }

  // 2) 손상된 바리케이드 또는 기관차 수리
  let repaired = false;
  for (const b of world.barricades) {
    if (b.hp < b.maxHp && Math.hypot(player.root.position.x - b.x, player.root.position.z - b.z) < 3.4) {
      b.hp = Math.min(b.maxHp, b.hp + 40);
      combat.spawnSparks(new THREE.Vector3(b.x, 1.5, b.z), 0x72ebff, 6);
      repaired = true;
      showCallout('바리케이드 수리 +40', '#8be6ff', 1.1);
      break;
    }
  }
  if (!repaired && engineState.hp < engineState.maxHp && player.root.position.z < -3.0) {
    engineState.hp = Math.min(engineState.maxHp, engineState.hp + 35);
    combat.spawnSparks(new THREE.Vector3(0, 1.7, -5.2), 0x72ebff, 6);
    repaired = true;
    showCallout('기관차 엔진 수리 +35', '#8be6ff', 1.1);
  }
  if (repaired) sfx.repair();
}

// === 입력 처리 ===
const keys = {};
let lastMoveVec = new THREE.Vector3();

window.addEventListener('keydown', (e) => {
  if (e.code === 'Tab') {
    e.preventDefault();
    if (game.started && (game.phase === 'day' || game.phase === 'wave' || game.phase === 'boss')) {
      setDrawerOpen(!game.drawerOpen);
    }
    return;
  }
  if (e.code === 'Escape' && game.drawerOpen) {
    setDrawerOpen(false);
    return;
  }

  keys[e.code] = true;
  if (!game.started || game.drawerOpen) return;

  if (e.code === 'Digit1') { player.setWeapon(0); updateWeaponUI(); }
  if (e.code === 'Digit2') { player.setWeapon(1); updateWeaponUI(); }
  if (e.code === 'Digit3') { player.setWeapon(2); updateWeaponUI(); }
  if (e.code === 'Digit4') { player.setWeapon(3); updateWeaponUI(); }
  if (e.code === 'KeyV') {
    const mode = player.toggleViewMode();
    updateViewButton();
    showCallout(mode === 'first' ? '1인칭 시점' : '3인칭 시점', '#efe0c2', 1.0);
  }
  if (e.code === 'KeyR') {
    const res = player.startReload();
    if (res === 'just_success') {
      showCallout('저스트 리로드! 즉시 장전 · 필살 +30 · 강화탄', '#ffd48a', 1.6);
    } else if (res === 'just_miss') {
      showCallout('저스트 리로드 타이밍 빗나감', '#c9bda9', 0.9);
    }
  }
  if (e.code === 'Space') { e.preventDefault(); player.tryDodge(lastMoveVec); }
  if (e.code === 'KeyQ') performUltimate();
  if (e.code === 'KeyF') tryInteract();
  if (e.code === 'KeyH' || e.code === 'KeyE') {
    if (player.tryHeal()) showCallout('회복 키트 사용 +45', '#9af0b5', 1.0);
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('mousedown', (e) => {
  if (!game.started || game.drawerOpen) return;
  sfx.unlock();
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
  if (e.button === 0) performAttack();
  if (e.button === 2) handleRightClick(true);
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 2) handleRightClick(false);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || game.drawerOpen) return;
  player.state.yaw -= e.movementX * 0.0024;
  player.state.pitch = THREE.MathUtils.clamp(player.state.pitch + e.movementY * 0.002, -0.35, 0.72);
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
  startDayMode();
  canvas.requestPointerLock?.();
});

document.getElementById('btn-start-wave').addEventListener('click', () => {
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startWaveMode();
  canvas.requestPointerLock?.();
});

btnDrawer.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  if (!game.started) {
    game.started = true;
    elStartOverlay.classList.add('hidden');
    startDayMode();
  }
  setDrawerOpen(!game.drawerOpen);
});

document.getElementById('btn-drawer-close').addEventListener('click', () => setDrawerOpen(false));
for (const tabBtn of elDrawerTabs) {
  tabBtn.addEventListener('click', () => setDrawerTab(tabBtn.dataset.tab));
}

document.getElementById('btn-day').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startDayMode();
});

document.getElementById('btn-day-depart').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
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

btnView.addEventListener('click', (e) => {
  e.stopPropagation();
  const mode = player.toggleViewMode();
  updateViewButton();
  showCallout(mode === 'first' ? '1인칭 시점' : '3인칭 시점', '#efe0c2', 1.0);
});

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.setMuted(!sfx.muted);
  btnMute.textContent = sfx.muted ? '소리 켜기' : '소리';
});

document.getElementById('btn-retry-wave').addEventListener('click', () => {
  startWaveMode();
  canvas.requestPointerLock?.();
});
document.getElementById('btn-retry-boss').addEventListener('click', () => {
  startBossMode();
  canvas.requestPointerLock?.();
});
btnNextDay.addEventListener('click', () => {
  startDayMode();
  canvas.requestPointerLock?.();
});

// === 하이눈 데드아이 6연발 큐 처리 (실시간 dt 기준) ===
function tickDeadeyeQueue(rawDt) {
  if (game.deadeyeQueue.length === 0) return;
  const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.32, 0));
  for (let i = game.deadeyeQueue.length - 1; i >= 0; i--) {
    const shot = game.deadeyeQueue[i];
    shot.delay -= rawDt;
    if (shot.delay > 0) continue;
    game.deadeyeQueue.splice(i, 1);

    let endPoint = origin.clone().addScaledVector(shot.fallbackDir, 42);
    if (shot.target) {
      if (shot.target.type === 'boss' && combat.boss.active && combat.boss.hp > 0) {
        endPoint = combat.bossCoreWorldPos();
        combat.damageBoss(shot.dmg, true, handleCombatEvent);
        game.hitMarker = 0.2;
      } else if (shot.target.type === 'zombie' && combat.zombies.includes(shot.target.target)) {
        const z = shot.target.target;
        endPoint = z.mesh.position.clone().add(new THREE.Vector3(0, 1.35, 0));
        const dir = endPoint.clone().sub(origin).setY(0).normalize();
        combat.damageZombie(z, shot.dmg, dir, 5.5, () => handleCombatEvent('zombie_killed'));
        game.hitMarker = 0.2;
      } else {
        // 기존 타깃이 이미 처치됐으면 살아있는 다음 타깃으로 재조준
        const nextList = combat.getTargetsForDeadeye(origin, 1);
        if (nextList.length > 0) {
          const nt = nextList[0];
          endPoint = nt.pos;
          if (nt.type === 'boss') combat.damageBoss(shot.dmg, true, handleCombatEvent);
          else combat.damageZombie(nt.target, shot.dmg, null, 4.5, () => handleCombatEvent('zombie_killed'));
          game.hitMarker = 0.2;
        }
      }
    }
    combat.spawnTracer(origin, endPoint, 0xffad4d, 0.24);
    combat.spawnSparks(endPoint, 0xffcf70, 6);
    game.shake = Math.max(game.shake, 0.14);
  }
}

// === 메인 루프 ===
let prev = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const rawDt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  // 히트스톱 (패링·강타 순간 잠깐 멈춤)
  if (game.hitStop > 0) {
    game.hitStop -= rawDt;
    renderer.render(scene, camera);
    return;
  }

  // 필살기 슬로모션 & 시네마틱 오버레이
  if (game.slowMoTimer > 0) {
    game.slowMoTimer -= rawDt;
    if (game.slowMoTimer <= 0) game.timeScale = 1.0;
  }
  if (game.ultOverlayTimer > 0) {
    game.ultOverlayTimer -= rawDt;
    if (game.ultOverlayTimer <= 0) elUltOverlay.classList.remove('on');
  }

  const dt = rawDt * game.timeScale;
  tickDeadeyeQueue(rawDt);

  game.shake = Math.max(0, game.shake - rawDt * 1.4);
  game.hitMarker = Math.max(0, game.hitMarker - rawDt);

  if (game.bannerTimer > 0) {
    game.bannerTimer -= rawDt;
    if (game.bannerTimer <= 0) elBanner.classList.remove('on');
  }
  if (game.calloutTimer > 0) {
    game.calloutTimer -= rawDt;
    if (game.calloutTimer <= 0) elCallout.classList.remove('on');
  }

  const activePlay = game.started && (game.phase === 'day' || game.phase === 'wave' || game.phase === 'boss');
  const isDay = game.phase === 'day';

  world.update(dt, activePlay ? player.root.position : null);

  // 객차 문 열림/닫힘 효과음
  if (world.state.doorOpen !== game.prevDoorOpen) {
    game.prevDoorOpen = world.state.doorOpen;
    if (activePlay) sfx.doorToggle();
  }

  const insideCabin = activePlay && world.isInsideCabin(player.root.position.x, player.root.position.z);
  sfx.tickTrain(rawDt, world.state.speed / 14);
  if (game.started) {
    sfx.tickAmbience(rawDt, insideCabin, isDay);
  }

  const threatened = !isDay && combat.isDeckThreatened(world);
  family.update(dt, isDay, threatened);

  if (activePlay) {
    const moveKeys = game.drawerOpen ? {} : keys;
    const res = player.update(dt, moveKeys, world, camera, game.shake);
    lastMoveVec.copy(res.move);

    // 웨이브 좀비 스폰
    if (game.phase === 'wave' && game.waveSpawned < game.waveTotal) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        game.spawnTimer = Math.max(1.5, 2.3 - (game.dayCount - 1) * 0.15);
        const kind =
          game.waveSpawned === game.waveTotal - 1
            ? 'brute'
            : game.waveSpawned % 3 === 2
            ? 'runner'
            : 'normal';
        combat.spawnZombie(kind);
        game.waveSpawned++;
      }
    }

    if (game.phase === 'wave' || game.phase === 'boss') {
      combat.update(dt, player, engineState, handleCombatEvent);

      if (player.state.dead) {
        endGame(false, '생존자가 쓰러졌습니다. 정비 후 다시 도전해 보세요!');
      } else if (engineState.hp <= 0) {
        endGame(false, '기관차 엔진이 파괴되었습니다. 바리케이드와 엔진을 F키로 수리하며 지켜 주세요!');
      }
    }
  } else {
    // 시작 전 타이틀 카메라: 따뜻한 객차와 설원 열차 디오라마 감상
    const t = now * 0.00025;
    camera.position.set(1.6 + Math.sin(t) * 0.9, 3.6, 8.4);
    camera.lookAt(-0.4, 1.8, -4.2);
  }

  // === 조용한 HUD 갱신 ===
  if (game.phase === 'day') {
    elPhase.textContent = `${game.dayCount}일차 낮 · 간이역 정차`;
    elSub.textContent = 'Tab 정비·꾸미기 · F 가족 인사/수리 · 준비되면 밤 출발';
  } else if (game.phase === 'boss') {
    elPhase.textContent = '얼음 호수 폐역 · 보스전';
    elSub.textContent = '황금 섬광 우클릭 패링 · 붉은 장판 Space 회피 · 약점 코어 집중 사격';
  } else {
    elPhase.textContent = `${game.dayCount}일차 밤 · 설원 야간 주행`;
    elSub.textContent = `남은 좀비 ${Math.max(0, game.waveTotal - game.waveKilled)}마리 · F 바리케이드·엔진 수리`;
  }

  // 아늑한 실내 vs 설원 갑판 대비 구역 표시
  if (insideCabin) {
    elZone.textContent = threatened ? '아늑한 객차 안 · 가족이 겁먹고 있어요!' : '아늑한 객차 안 · 난로 옆';
    elZone.style.color = threatened ? '#ff9f6b' : '#ffd48a';
  } else if (game.phase === 'boss' && player.root.position.x > 4.2) {
    elZone.textContent = '얼음 호수 역 광장 · 영하 34°C';
    elZone.style.color = '#9bd4f2';
  } else if (isDay) {
    elZone.textContent = '설원 간이역 갑판 · 영하 14°C';
    elZone.style.color = '#d8e6f2';
  } else {
    elZone.textContent = '설원 갑판 · 영하 28°C';
    elZone.style.color = '#9bd4f2';
  }

  // 근접 상호작용 안내 ([F] 가족 인사 / 수리)
  let interactText = '';
  if (activePlay && !game.drawerOpen) {
    const dFam = Math.hypot(
      player.root.position.x - family.familyPos.x,
      player.root.position.z - family.familyPos.z
    );
    if (dFam < 2.8) {
      interactText = threatened ? '[F] 꼬마와 모카 안심시키기' : '[F] 꼬마와 고양이 모카에게 인사하기';
    } else {
      for (const b of world.barricades) {
        if (b.hp < b.maxHp && Math.hypot(player.root.position.x - b.x, player.root.position.z - b.z) < 3.4) {
          interactText = '[F] 바리케이드 수리 (+40)';
          break;
        }
      }
      if (!interactText && engineState.hp < engineState.maxHp && player.root.position.z < -3.0) {
        interactText = '[F] 기관차 엔진 수리 (+35)';
      }
    }
  }
  elInteractHint.textContent = interactText;
  elInteractHint.classList.toggle('on', !!interactText);

  const hud = player.getHudState();
  const comfort = family.getComfortState();

  elEngBar.style.width = `${(engineState.hp / engineState.maxHp) * 100}%`;
  elEngVal.textContent = `${Math.ceil(engineState.hp)} / ${engineState.maxHp}`;
  elHpBar.style.width = `${(hud.hp / hud.maxHp) * 100}%`;
  elHpVal.textContent = `${Math.ceil(hud.hp)} / ${hud.maxHp}`;
  elStaBar.style.width = `${(hud.stamina / hud.maxStamina) * 100}%`;
  elKitVal.textContent = `${hud.kits}`;
  elScrapVal.textContent = `${hud.scrap}`;
  elComfortVal.textContent = `${comfort.score}`;
  elComfortTier.textContent = `${comfort.tier}단계`;
  elCarVal.textContent = `${world.state.carCount || 1}`;

  // 탄약 / 번개 스택 & 필살 게이지
  if (hud.weapon.melee) {
    if (hud.weapon.id === 'katana') {
      elAmmoInfo.textContent = `번개 스택 ${hud.parryStacks} / 3`;
    } else {
      elAmmoInfo.textContent = `근접 위력 ${hud.effectiveDmg}`;
    }
  } else {
    const justTag = hud.justReloadShots > 0 ? ' (강화탄)' : '';
    elAmmoInfo.textContent = hud.reloading
      ? '재장전 중...'
      : `탄약 ${hud.ammo} / ${hud.maxAmmo}${justTag}`;
  }

  const ultPct = hud.ultReady ? 100 : Math.floor(hud.ultGauge);
  elUltBar.style.width = `${ultPct}%`;
  elUltBar.style.background = hud.ultReady ? '#ffd48a' : '#9c8db5';
  elQHint.textContent = hud.ultReady ? `Q ${hud.weapon.qName} 발동 가능!` : `Q ${hud.weapon.qName} ${ultPct}%`;
  elQHint.style.color = hud.ultReady ? '#ffd48a' : '#c9bda9';
  elMasteryHint.textContent = `숙련도 ${hud.mastery.title} · Lv.${hud.weaponLevel}`;
  elMasteryHint.style.color = hud.mastery.color;

  // 저스트 리로드 골든 바 (조준점 바로 아래)
  elReloadWrap.classList.toggle('on', hud.reloading);
  if (hud.reloading) {
    const [wStart, wEnd] = hud.justReloadWindow;
    elReloadZone.style.left = `${wStart * 100}%`;
    elReloadZone.style.width = `${(wEnd - wStart) * 100}%`;
    elReloadNeedle.style.left = `${Math.min(100, hud.reloadProgress * 100)}%`;
  }

  // 낮 정차 출발 CTA 표시
  elDayCtaWrap.classList.toggle('on', game.started && game.phase === 'day' && !game.drawerOpen);

  // 보스 체력바
  elBossWrap.style.display = combat.boss.active ? 'flex' : 'none';
  if (combat.boss.active) {
    elBossBar.style.width = `${(combat.boss.hp / combat.boss.maxHp) * 100}%`;
    elBossState.textContent =
      combat.boss.state === 'groggy'
        ? `그로기! 폭딜 타임 (${combat.boss.groggy.toFixed(1)}초)`
        : combat.boss.chillTimer > 0
        ? `한기 둔화 중 · 체력 ${Math.ceil(combat.boss.hp)} / ${combat.boss.maxHp}`
        : `체력 ${Math.ceil(combat.boss.hp)} / ${combat.boss.maxHp}`;
  }

  elCross.classList.toggle('hit', game.hitMarker > 0);
  elCross.classList.toggle('parry', player.state.parryTimer > 0);
  elHurtVignette.style.opacity = String(player.state.hurtFlash * 2.2);

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
