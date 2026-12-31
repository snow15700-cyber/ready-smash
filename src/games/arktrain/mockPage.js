import * as THREE from 'three';
import { animate, stagger, spring } from 'animejs';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createPlayer, WEAPONS, getMasteryGrade } from './player.js';
import { getUpgradeInfo } from './weapons.js';
import { createCombatWorld } from './enemies.js';
import { createFamilyAndDeco, RESCUE_ROSTER } from './family.js';
import { createPartnerBot } from './partner.js';
import { createTimingSystem } from './timing.js';
import { createPostFX } from './postfx.js';
import { createVfx3D } from './vfx3d.js';
import {
  NODE_TYPES,
  generateRouteMap,
  getReachableNodeIds,
  pickRewardCards,
  pickRescueEvent,
} from './roguelike.js';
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
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 180);

const tex = createTextures();
const world = createWorld(scene, tex);
const player = createPlayer(scene, tex);
const combat = createCombatWorld(scene, tex, world);
const family = createFamilyAndDeco(scene, tex, world);
const partner = createPartnerBot(scene, tex, world);
const timing = createTimingSystem();
const postfx = createPostFX(renderer, scene, camera);
const vfx3d = createVfx3D(scene);
if (world.stoveWorldPos) {
  vfx3d.createStoveFire(world.stoveWorldPos);
}

// 초기 고철 (1회 강화 + 가구 배치 체험 가능) & 쾌적도 버프 초기 반영
player.state.scrap = 35;
player.applyComfortBuffs(family.getComfortState().buffs);
partner.setComplementaryClass(WEAPONS[player.state.weaponIdx].id);

// === DOM 요소 ===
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
const elFamilyVal = document.getElementById('family-val');
const elBondVal = document.getElementById('bond-val');
const elComfortVal = document.getElementById('comfort-val');
const elComfortTier = document.getElementById('comfort-tier');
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
const elEHint = document.getElementById('e-hint');
const elUltBar = document.getElementById('ult-bar');
const elRmbHint = document.getElementById('rmb-hint');
const elQHint = document.getElementById('q-hint');
const elMasteryHint = document.getElementById('mastery-hint');
const elPartnerClass = document.getElementById('partner-class');
const elPartnerFeed = document.getElementById('partner-feed');
const elDayCtaWrap = document.getElementById('day-cta-wrap');
const elHurtVignette = document.getElementById('hurt-vignette');
const elSlideVignette = document.getElementById('slide-vignette');

// 필살기 연출 오버레이
const elUltOverlay = document.getElementById('ult-overlay');
const elUltFlash = document.getElementById('ult-flash');
const elUltName = document.getElementById('ult-name');
const elUltQuote = document.getElementById('ult-quote');

// 타이밍 링 오버레이
const elTimingOverlay = document.getElementById('timing-overlay');
const elTimingMode = document.getElementById('timing-mode');
const elTimingShrinkRing = document.getElementById('timing-shrink-ring');
const elTimingPartnerBadge = document.getElementById('timing-partner-badge');
const elTimingSub = document.getElementById('timing-sub');
const elTimingResult = document.getElementById('timing-result');

// 모달 / 드로어
const elStartOverlay = document.getElementById('start-overlay');
const elResultOverlay = document.getElementById('result-overlay');
const elResultTitle = document.getElementById('result-title');
const elResultDesc = document.getElementById('result-desc');
const elResultSummary = document.getElementById('result-summary');

const elDrawerOverlay = document.getElementById('drawer-overlay');
const elDrawerScrap = document.getElementById('drawer-scrap');
const elDrawerBody = document.getElementById('drawer-body');
const elDrawerTabs = Array.from(document.querySelectorAll('.d-tab'));

const elRouteOverlay = document.getElementById('route-overlay');
const elRouteSvg = document.getElementById('route-svg');
const elRouteNodes = document.getElementById('route-nodes');
const elRouteInfo = document.getElementById('route-info');
const elRouteProgress = document.getElementById('route-progress');

const elCardOverlay = document.getElementById('card-overlay');
const elCardModalTitle = document.getElementById('card-modal-title');
const elCardModalDesc = document.getElementById('card-modal-desc');
const elCardGrid = document.getElementById('card-grid');

const elEventOverlay = document.getElementById('event-overlay');
const elEventTitle = document.getElementById('event-title');
const elEventDesc = document.getElementById('event-desc');
const elEventChoices = document.getElementById('event-choices');
const elEventOutcomeWrap = document.getElementById('event-outcome-wrap');
const elEventOutcomeText = document.getElementById('event-outcome-text');

const btnRoute = document.getElementById('btn-route');
const btnDrawer = document.getElementById('btn-drawer');
const btnBloom = document.getElementById('btn-bloom');
const btnMute = document.getElementById('btn-mute');
let postfxEnabled = true;

// === 게임 및 로그라이크 런 상태 ===
const engineState = { hp: 200, maxHp: 200 };
const run = {
  routeMap: generateRouteMap(),
  currentNodeId: null,
  activeNode: null,
  stopsCleared: 0,
  totalKills: 0,
  cards: [],
  seenEvents: [],
  cardMods: {
    chainFrost: false,
    frostRadius: 3.6,
    partnerDmgMult: 1.0,
    partnerSynergyCdMult: 1.0,
    barricadeMaxHpBonus: 0,
    barricadeDmgReduction: 0,
    turretFireRateMult: 1.0,
    cabinHealMult: 1.0,
  },
};

const game = {
  started: false,
  phase: 'day', // day | wave | dawn | boss | victory | defeat
  waveSpawned: 0,
  waveTotal: 10,
  waveKilled: 0,
  waveElapsed: 0,
  isEliteWave: false,
  dawnTimer: 0,
  spawnTimer: 1.2,
  hitStop: 0,
  shake: 0,
  ultTimeScale: 1.0,
  slowMoTimer: 0,
  ultOverlayTimer: 0,
  neonRushTimer: 0,
  slideVisualTimer: 0,
  bannerTimer: 0,
  calloutTimer: 0,
  partnerFeedTimer: 0,
  hitMarker: 0,
  drawerOpen: false,
  drawerTab: 'weapons',
  routeOpen: false,
  cardModalOpen: false,
  eventModalOpen: false,
  prevDoorOpen: false,
  deadeyeQueue: [],
  timingTestToggle: false,
  mouseDownLeft: false,
};

function isAnyModalOpen() {
  return (
    game.drawerOpen ||
    game.routeOpen ||
    game.cardModalOpen ||
    game.eventModalOpen ||
    !elStartOverlay.classList.contains('hidden') ||
    !elResultOverlay.classList.contains('hidden')
  );
}

function animCrosshairRecoil(isHit = false, isCrit = false) {
  if (!elCross) return;
  const peak = isHit ? (isCrit ? 1.62 : 1.44) : 1.22;
  animate(elCross, {
    translateX: '-50%',
    translateY: '-50%',
    scale: [peak, 1],
    duration: isHit ? 165 : 115,
    ease: 'outExpo',
  });
}

function showBanner(text, dur = 2.6) {
  elBanner.textContent = text;
  elBanner.classList.add('on');
  game.bannerTimer = dur;
}

function showCallout(text, color = '#ffd48a', dur = 1.6) {
  elCallout.textContent = text;
  elCallout.style.color = color;
  elCallout.classList.add('on');
  game.calloutTimer = dur;
  animate(elCallout, {
    translateX: '-50%',
    translateY: [-10, 0],
    opacity: [0, 1],
    duration: 220,
    ease: 'outCubic',
  });
}

function showPartnerFeed(text, dur = 3.2) {
  elPartnerFeed.textContent = `[민준] ${text}`;
  elPartnerFeed.classList.add('on');
  game.partnerFeedTimer = dur;
  animate(elPartnerFeed, {
    translateX: [18, 0],
    opacity: [0, 1],
    duration: 240,
    ease: 'outCubic',
  });
}

function triggerUltCinema(weapon) {
  const flashColors = {
    neon: 'rgba(34, 148, 178, 0.42)',
    blizzard: 'rgba(42, 166, 214, 0.44)',
    highnoon: 'rgba(186, 102, 26, 0.44)',
    thunder: 'rgba(72, 46, 152, 0.48)',
  };
  elUltFlash.style.background = flashColors[weapon.ultTheme] || 'rgba(30, 44, 122, 0.45)';
  elUltName.textContent = weapon.qName || weapon.ultName;
  elUltName.style.color = weapon.accentHex || weapon.ultColor || '#ffd48a';
  elUltQuote.textContent = weapon.ultQuote;
  elUltOverlay.classList.add('on');
  game.ultOverlayTimer = 1.25;
  animate(elUltName, {
    scale: [1.55, 1],
    opacity: [0, 1],
    duration: 340,
    ease: 'outExpo',
  });
  animate(elUltQuote, {
    translateY: [14, 0],
    opacity: [0, 1],
    delay: 85,
    duration: 300,
    ease: 'outCubic',
  });
}

function syncPartnerClassUI() {
  const w = WEAPONS[player.state.weaponIdx];
  const cls = partner.setComplementaryClass(w.id);
  elPartnerClass.textContent = cls.shortName;
}

function switchWeapon(idx) {
  player.setWeapon(idx);
  syncPartnerClassUI();
  updateWeaponUI();
  if (game.drawerOpen) renderDrawer();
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
      switchWeapon(Number(btn.dataset.idx));
    });
  });
}
updateWeaponUI();
syncPartnerClassUI();

// === 로그라이크 카드 스탯 통합 적용 ===
function rebuildRunCardEffects() {
  const normalizedForPlayer = [];
  const mods = {
    chainFrost: false,
    frostRadius: 3.6,
    partnerDmgMult: 1.0,
    partnerSynergyCdMult: 1.0,
    barricadeMaxHpBonus: 0,
    barricadeDmgReduction: 0,
    turretFireRateMult: 1.0,
    cabinHealMult: 1.0,
  };

  for (const card of run.cards) {
    const s = card.stat || {};
    const mapped = {};
    if (s.chainFrost) {
      mapped.frostChain = true;
      mods.chainFrost = true;
      if (s.frostRadius) mods.frostRadius = Math.max(mods.frostRadius, s.frostRadius);
    }
    if (typeof s.justReloadDmgBonus === 'number') mapped.justReloadBonus = s.justReloadDmgBonus;
    if (typeof s.partnerDmgMult === 'number') {
      mapped.partnerSync = true;
      mods.partnerDmgMult *= s.partnerDmgMult;
    }
    if (typeof s.partnerSynergyCdMult === 'number') mods.partnerSynergyCdMult *= s.partnerSynergyCdMult;
    if (s.slideAutoReload) mapped.slideReload = true;
    if (typeof s.critMultBonus === 'number') mapped.critBonus = s.critMultBonus;
    if (typeof s.barricadeMaxHpBonus === 'number') mods.barricadeMaxHpBonus += s.barricadeMaxHpBonus;
    if (typeof s.barricadeDmgReduction === 'number') {
      mods.barricadeDmgReduction = Math.min(0.65, mods.barricadeDmgReduction + s.barricadeDmgReduction);
    }
    if (typeof s.turretFireRateMult === 'number') mods.turretFireRateMult *= s.turretFireRateMult;
    if (typeof s.atkMultBonus === 'number') mapped.dmgBonus = s.atkMultBonus;
    if (typeof s.scrapMultBonus === 'number') mapped.scrapMult = 1 + s.scrapMultBonus;
    if (typeof s.staminaRegenBonus === 'number') mapped.staminaRegenMult = 1 + s.staminaRegenBonus;
    if (typeof s.magSizeBonus === 'number') mapped.ammoBonus = s.magSizeBonus;
    if (typeof s.reloadSpeedBonus === 'number') mapped.reloadSpeed = s.reloadSpeedBonus;
    if (typeof s.ultGaugeMultBonus === 'number') mapped.ultGainMult = 1 + s.ultGaugeMultBonus;
    if (typeof s.maxHpBonus === 'number') mapped.maxHpBonus = s.maxHpBonus;
    if (typeof s.cabinHealMult === 'number') mods.cabinHealMult *= s.cabinHealMult;
    normalizedForPlayer.push(mapped);
  }

  run.cardMods = mods;
  player.applyRunCards(normalizedForPlayer);
  partner.state.synergyCooldown = Math.max(8, 16.0 * mods.partnerSynergyCdMult);

  for (const b of world.barricades) {
    const newMax = 100 + mods.barricadeMaxHpBonus;
    if (newMax > b.maxHp) {
      b.hp += newMax - b.maxHp;
      b.maxHp = newMax;
    }
  }
}

// === 모달 열고 닫기 ===
function closeAllPanels() {
  game.drawerOpen = false;
  game.routeOpen = false;
  game.cardModalOpen = false;
  game.eventModalOpen = false;
  elDrawerOverlay.classList.add('hidden');
  elRouteOverlay.classList.add('hidden');
  elCardOverlay.classList.add('hidden');
  elEventOverlay.classList.add('hidden');
}

function setDrawerOpen(open) {
  if (open && (game.cardModalOpen || game.eventModalOpen)) return;
  if (open && game.routeOpen) setRouteOpen(false);
  game.drawerOpen = !!open;
  elDrawerOverlay.classList.toggle('hidden', !game.drawerOpen);
  if (game.drawerOpen) {
    game.mouseDownLeft = false;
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

function setRouteOpen(open) {
  if (open && (game.cardModalOpen || game.eventModalOpen)) return;
  if (open && game.drawerOpen) setDrawerOpen(false);
  game.routeOpen = !!open;
  elRouteOverlay.classList.toggle('hidden', !game.routeOpen);
  if (game.routeOpen) {
    game.mouseDownLeft = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    renderRouteMap();
  }
}

// === 노선 지도 렌더링 ===
const NODE_SHORT_TAG = {
  battle: '전투역',
  elite: '엘리트',
  event: '구조·사건',
  forge: '정비역',
  boss: '최종 보스',
};

function renderRouteMap() {
  const rm = run.routeMap;
  const reachable = new Set(getReachableNodeIds(rm, run.currentNodeId));
  const canSelect = game.phase === 'day';

  elRouteProgress.textContent = `${run.stopsCleared} / 6 정거장 돌파`;
  elRouteInfo.textContent = canSelect
    ? '황금 테두리 정거장을 클릭하면 낮의 햇살 속에 기차가 출발합니다.'
    : '현재 전투 구간 진행 중입니다. 구간을 돌파한 뒤 다음 정거장을 고를 수 있습니다.';

  const W = 700;
  const H = 330;
  const padX = 64;
  const padY = 56;
  const posById = {};

  for (let s = 0; s < rm.stops.length; s++) {
    const layer = rm.stops[s];
    const x = padX + (s / (rm.stops.length - 1)) * (W - padX * 2);
    for (let i = 0; i < layer.length; i++) {
      const node = layer[i];
      const y = layer.length === 1 ? H * 0.5 : padY + (i / (layer.length - 1)) * (H - padY * 2);
      posById[node.id] = { x, y, xPct: (x / W) * 100, yPct: (y / H) * 100 };
    }
  }

  // SVG 철도 연결선
  const lines = [];
  for (const node of Object.values(rm.nodesById)) {
    const p1 = posById[node.id];
    for (const nextId of node.nextIds) {
      const p2 = posById[nextId];
      if (!p1 || !p2) continue;
      const isLit = (node.id === run.currentNodeId && reachable.has(nextId)) || (node.cleared && rm.nodesById[nextId]?.visited);
      const stroke = isLit ? '#ffd48a' : 'rgba(239, 224, 194, 0.22)';
      const width = isLit ? '2.4' : '1.4';
      lines.push(`<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${stroke}" stroke-width="${width}" />`);
    }
  }
  elRouteSvg.innerHTML = lines.join('');

  // 정거장 노드 버튼
  elRouteNodes.innerHTML = Object.values(rm.nodesById)
    .map((node) => {
      const p = posById[node.id];
      const isReach = canSelect && reachable.has(node.id);
      const isCurrent = node.id === run.currentNodeId;
      const cls = [
        'r-node',
        isReach ? 'reachable' : '',
        node.cleared ? 'visited' : '',
        isCurrent ? 'current' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `
        <button class="${cls}" data-node="${node.id}" style="left:${p.xPct}%; top:${p.yPct}%;">
          <span class="r-type" style="color:${node.color}">${NODE_SHORT_TAG[node.type] || node.label}</span>
          <span class="r-name">${node.name}</span>
        </button>
      `;
    })
    .join('');

  elRouteNodes.querySelectorAll('.r-node').forEach((btn) => {
    const node = rm.nodesById[btn.dataset.node];
    btn.addEventListener('mouseenter', () => {
      elRouteInfo.textContent = `[${node.label}] ${node.name} — ${node.desc}`;
    });
    btn.addEventListener('click', () => {
      if (!canSelect || !reachable.has(node.id)) return;
      selectRouteNode(node);
    });
  });

  const routeNodeEls = elRouteNodes.querySelectorAll('.r-node');
  if (routeNodeEls.length > 0) {
    animate(routeNodeEls, {
      translateX: '-50%',
      translateY: '-50%',
      scale: [0.78, 1],
      opacity: [0, 1],
      delay: stagger(28),
      duration: 260,
      ease: 'outBack',
    });
  }
}

function selectRouteNode(node) {
  run.currentNodeId = node.id;
  run.activeNode = node;
  node.visited = true;
  setRouteOpen(false);

  if (node.type === 'battle' || node.type === 'elite') {
    startWaveMode(node);
    canvas.requestPointerLock?.();
  } else if (node.type === 'event') {
    openRescueEventModal(node);
  } else if (node.type === 'forge') {
    enterForgeStation(node);
  } else if (node.type === 'boss') {
    startBossMode(node);
    canvas.requestPointerLock?.();
  }
}

// === 정비역 ===
function enterForgeStation(node) {
  node.cleared = true;
  run.stopsCleared++;
  world.resetBarricades();
  for (const b of world.barricades) {
    b.maxHp = 100 + run.cardMods.barricadeMaxHpBonus;
    b.hp = b.maxHp;
  }
  engineState.hp = engineState.maxHp;
  player.state.hp = player.state.maxHp;
  player.state.kits = player.state.maxKits;
  player.refillAmmoAll();
  player.state.scrap += 35;
  sfx.repair();
  showBanner(`정비역 도착 · ${node.name}`, 2.6);
  showCallout('무료 완전체 수리 + 고철 +35 확보! 장비를 강화하세요.', '#7ee6b2', 3.0);
  setDrawerTab('weapons');
  setDrawerOpen(true);
}

// === 구조 · 이벤트 모달 ===
const EVENT_RESCUE_MAP = {
  snowstorm_kitten: 'nunsongi',
  trapped_rescue_dog: 'bori',
  frozen_mechanic: 'cheolsu',
  wandering_apothecary: 'jieun',
};

function openRescueEventModal(node) {
  const ev = pickRescueEvent(run.seenEvents);
  run.seenEvents.push(ev.id);

  game.eventModalOpen = true;
  game.mouseDownLeft = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();

  elEventTitle.textContent = `${node.name} · ${ev.title}`;
  elEventDesc.textContent = ev.desc;
  elEventOutcomeWrap.style.display = 'none';
  elEventChoices.style.display = 'flex';

  elEventChoices.innerHTML = ev.choices
    .map((c, idx) => `<button class="event-choice-btn" data-choice="${idx}">${c.label}</button>`)
    .join('');

  elEventChoices.querySelectorAll('.event-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = ev.choices[Number(btn.dataset.choice)];
      if (choice.scrapDelta) {
        player.state.scrap = Math.max(0, player.state.scrap + choice.scrapDelta);
      }
      if (choice.hpDelta > 0) {
        player.heal(choice.hpDelta);
      } else if (choice.hpDelta < 0) {
        player.state.hp = Math.max(12, player.state.hp + choice.hpDelta);
      }

      let extraMsg = '';
      if (choice.rescue) {
        const targetId = EVENT_RESCUE_MAP[ev.id] || null;
        const rRes = family.rescueMember(targetId);
        sfx.rescueSuccess();
        if (rRes.ok) {
          extraMsg = ` (${rRes.member.name} 합류 · 식구 ${rRes.rescuedCount}/${rRes.totalCount} · 유대 Lv.${rRes.bondLevel})`;
        }
      } else {
        sfx.repair();
      }

      node.cleared = true;
      run.stopsCleared++;
      elEventChoices.style.display = 'none';
      elEventOutcomeText.textContent = choice.outcomeDesc + extraMsg;
      elEventOutcomeWrap.style.display = 'flex';
    });
  });

  elEventOverlay.classList.remove('hidden');
}

document.getElementById('btn-event-continue').addEventListener('click', () => {
  game.eventModalOpen = false;
  elEventOverlay.classList.add('hidden');
  startDayMode(false);
  showCallout('1번 객실에서 새 식구를 만나 보거나 노선 지도(M)로 출발하세요!', '#ffd48a', 2.8);
});

// === 로그라이크 보상 카드 3택1 모달 ===
const RARITY_KO = { common: '일반', uncommon: '고급', rare: '희귀' };

function openRewardCardModal(isElite = false) {
  const ownedIds = run.cards.map((c) => c.id);
  const picks = pickRewardCards(ownedIds, isElite);

  game.cardModalOpen = true;
  game.mouseDownLeft = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();

  elCardModalTitle.textContent = isElite ? '엘리트 돌파 보상 · 희귀 카드 선택' : '전투 돌파 보상 · 강화 카드 선택';
  elCardModalDesc.textContent = '이번 여정 동안 누적 적용되는 강화 카드 1장을 고르세요.';

  elCardGrid.innerHTML = picks
    .map(
      (c, idx) => `
      <button class="reward-card" data-card-idx="${idx}">
        <div>
          <div class="reward-rarity ${c.rarity}">${RARITY_KO[c.rarity] || c.rarity}</div>
          <div class="reward-title">${c.name}</div>
        </div>
        <div class="reward-desc">${c.desc}</div>
        <div class="reward-pick">선택하기</div>
      </button>
    `
    )
    .join('');

  elCardGrid.querySelectorAll('.reward-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const card = picks[Number(btn.dataset.cardIdx)];
      run.cards.push(card);
      rebuildRunCardEffects();
      sfx.upgrade();
      game.cardModalOpen = false;
      elCardOverlay.classList.add('hidden');
      startDayMode(false);
      showCallout(`강화 카드 획득 · [${card.name}] 적용 완료!`, '#ffd48a', 2.6);
    });
  });

  elCardOverlay.classList.remove('hidden');
  const rewardCardEls = elCardGrid.querySelectorAll('.reward-card');
  if (rewardCardEls.length > 0) {
    animate(rewardCardEls, {
      translateY: [24, 0],
      scale: [0.92, 1],
      opacity: [0, 1],
      delay: stagger(75),
      duration: 360,
      ease: 'outBack',
    });
  }
}

// === 정비 · 꾸미기 드로어 ===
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
            <div class="d-desc">${w.role} · 현재 위력 ${dmgNow} · E: ${w.eName} · Q: ${w.qName}</div>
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
        switchWeapon(Number(btn.dataset.equip));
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
        <div>1번 객차 쾌적도 <strong>${comfort.score}</strong> · <strong>${comfort.tier}단계</strong> (${nextText})</div>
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
    const rescued = family.getRescuedMembers();
    const bondLv = family.getBondLevel();
    const isDay = game.phase === 'day';
    const familyNames = rescued.map((m) => m.name).join(' · ');
    const cardListHtml =
      run.cards.length > 0
        ? run.cards.map((c) => `<div class="d-desc">[${c.name}] ${c.desc}</div>`).join('')
        : '<div class="d-desc">아직 획득한 로그라이크 강화 카드가 없습니다. 전투역을 돌파해 카드를 모으세요.</div>';

    elDrawerBody.innerHTML = `
      <div class="d-row">
        <div class="d-info">
          <div class="d-title">
            <span>1번 객실 식구들</span>
            <span class="d-badge">${rescued.length} / ${RESCUE_ROSTER.length}명 · 유대 Lv.${bondLv}</span>
          </div>
          <div class="d-desc">${familyNames}</div>
          <div class="d-desc">전투 중 체력이 85% 미만일 때 1번 객실에 들어오면 식구들이 체력과 탄약을 회복해 줍니다.</div>
        </div>
      </div>
      <div class="d-row">
        <div class="d-info">
          <div class="d-title">
            <span>획득한 런 강화 카드</span>
            <span class="d-badge">${run.cards.length}장</span>
          </div>
          ${cardListHtml}
        </div>
      </div>
      <div class="d-row">
        <div class="d-info">
          <div class="d-title">
            <span>기차 상태 점검</span>
            <span class="d-badge">기관차 ${Math.ceil(engineState.hp)} / ${engineState.maxHp}</span>
          </div>
          <div class="d-desc">낮 정차 중에는 바리케이드 6개와 기관차를 무료로 완전체 정비할 수 있습니다.</div>
        </div>
        <div class="d-actions">
          <button class="q-btn" id="btn-full-repair" ${isDay ? '' : 'disabled'}>전체 수리</button>
        </div>
      </div>
      <div class="d-footer-cta">
        <div class="d-desc">
          ${isDay ? '정비가 끝났으면 노선 지도에서 다음 정거장을 선택하세요.' : '현재 전투가 진행 중입니다.'}
        </div>
        <button class="q-btn primary" id="btn-drawer-route">노선 지도 열기 (M)</button>
      </div>
    `;

    const btnFullRepair = document.getElementById('btn-full-repair');
    if (btnFullRepair) {
      btnFullRepair.addEventListener('click', () => {
        world.resetBarricades();
        for (const b of world.barricades) {
          b.maxHp = 100 + run.cardMods.barricadeMaxHpBonus;
          b.hp = b.maxHp;
        }
        engineState.hp = engineState.maxHp;
        player.state.hp = player.state.maxHp;
        player.state.kits = player.state.maxKits;
        player.refillAmmoAll();
        sfx.repair();
        showCallout('바리케이드 6개·기관차·탄약 완전체 정비 완료!', '#8be6ff', 1.8);
        renderDrawer();
      });
    }
    const btnDrawerRoute = document.getElementById('btn-drawer-route');
    if (btnDrawerRoute) {
      btnDrawerRoute.addEventListener('click', () => {
        setDrawerOpen(false);
        setRouteOpen(true);
      });
    }
  }
}

// === 페이즈 전환 (낮 정차 ↔ 낮→노을→밤 전투 → 일출 ↔ 보스전) ===
function resetNewRun() {
  run.routeMap = generateRouteMap();
  run.currentNodeId = null;
  run.activeNode = null;
  run.stopsCleared = 0;
  run.totalKills = 0;
  run.cards = [];
  run.seenEvents = [];
  rebuildRunCardEffects();
  player.state.scrap = Math.max(35, player.state.scrap);
  startDayMode(true);
}

function startDayMode(resetPos = true) {
  elResultOverlay.classList.add('hidden');
  closeAllPanels();
  timing.reset();
  game.deadeyeQueue.length = 0;
  game.ultTimeScale = 1.0;
  game.slowMoTimer = 0;
  game.neonRushTimer = 0;
  combat.clearAll();
  world.setBossMode(false);
  world.setDayMode(true);
  world.setTimeOfDay(0.08);
  world.resetBarricades();
  for (const b of world.barricades) {
    b.maxHp = 100 + run.cardMods.barricadeMaxHpBonus;
    b.hp = b.maxHp;
  }
  if (resetPos) {
    player.reset();
    partner.reset();
  } else {
    player.state.dead = false;
    player.refillAmmoAll();
  }
  engineState.hp = engineState.maxHp;
  game.phase = 'day';
  showBanner(`${run.stopsCleared + 1}구간 낮 · 간이역 정차`, 2.4);
  showCallout('노선 지도(M)로 다음 역 선택 · 1번 객실 식구 인사(F) · 정비(Tab)', '#ffd48a', 2.8);
}

function startWaveMode(node = null) {
  elResultOverlay.classList.add('hidden');
  closeAllPanels();
  timing.reset();
  game.deadeyeQueue.length = 0;
  game.ultTimeScale = 1.0;
  game.slowMoTimer = 0;
  game.neonRushTimer = 0;
  combat.clearAll();
  combat.resetThreatTimers();

  // 낮의 햇살 속에 출발 -> 노을 -> 밤으로 자연스럽게 전환!
  world.setBossMode(false);
  world.setDayMode(false);
  world.setTimeOfDay(0.08);
  world.state.timeOfDay = 0.08;
  world.state.targetSpeed = 14;

  world.resetBarricades();
  for (const b of world.barricades) {
    b.maxHp = 100 + run.cardMods.barricadeMaxHpBonus;
    b.hp = b.maxHp;
  }
  player.state.dead = false;
  player.refillAmmoAll();
  partner.reset();
  engineState.hp = engineState.maxHp;

  const isElite = node?.type === 'elite';
  game.isEliteWave = isElite;
  game.phase = 'wave';
  game.waveTotal = (isElite ? 12 : 8) + run.stopsCleared * 2;
  game.waveSpawned = 0;
  game.waveKilled = 0;
  game.waveElapsed = 0;
  game.spawnTimer = 1.2;

  const title = node ? `${node.name} · ${isElite ? '엘리트 돌파' : '설원 돌파'}` : '설원 돌파 · 야간 주행';
  showBanner(title, 2.6);
  showCallout('낮 햇살 속에 출발! 2번 객차 데크·옥상에서 파트너와 함께 방어하세요', '#ffd48a', 2.8);
  showPartnerFeed('출발합니다! 뒤쪽 2번 데크는 제가 엄호할게요.');
  sfx.trainHorn();
}

function startBossMode(node = null) {
  elResultOverlay.classList.add('hidden');
  closeAllPanels();
  timing.reset();
  game.deadeyeQueue.length = 0;
  game.ultTimeScale = 1.0;
  game.slowMoTimer = 0;
  game.neonRushTimer = 0;
  combat.clearAll();
  world.setDayMode(false);
  world.setTimeOfDay(0.65);
  world.setBossMode(true);
  player.state.hp = player.state.maxHp;
  player.state.dead = false;
  player.state.kits = Math.max(player.state.kits, player.state.maxKits);
  player.refillAmmoAll();
  partner.reset();
  game.phase = 'boss';
  combat.spawnBoss();
  sfx.trainHorn();
  showBanner(node ? node.name : '얼음 호수 폐역 · 서리 닻지기', 3.0);
  showCallout('2번 객차 오른쪽 경사로로 내려가 싸우세요 · 대기술 시 합동 타이밍 반격!', '#ffd48a', 3.4);
  showPartnerFeed('보스 출현! 대기술이 오면 합동 타이밍에 맞춰 반격해요!');
}

function endGame(victory, reason) {
  game.phase = victory ? 'victory' : 'defeat';
  game.deadeyeQueue.length = 0;
  game.mouseDownLeft = false;
  timing.reset();
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();

  const rescued = family.getRescuedMembers();
  const comfort = family.getComfortState();
  const hud = player.getHudState();

  elResultTitle.textContent = victory ? '얼음 호수 돌파 · 여정 승리!' : '방어 실패';
  elResultTitle.style.color = victory ? '#ffd48a' : '#ff8a7a';
  elResultDesc.textContent = reason;
  elResultSummary.innerHTML = `
    <div><strong>돌파 정거장</strong> ${run.stopsCleared} / 6</div>
    <div><strong>처치한 서리 좀비</strong> ${run.totalKills}마리</div>
    <div><strong>모은 강화 카드</strong> ${run.cards.length}장</div>
    <div><strong>1번 객실 식구</strong> ${rescued.length} / ${RESCUE_ROSTER.length}명 (유대 Lv.${family.getBondLevel()})</div>
    <div><strong>객차 쾌적도</strong> ${comfort.score}점 (${comfort.tier}단계)</div>
    <div><strong>주무기 숙련도</strong> ${hud.weapon.shortName} · ${hud.mastery.title}</div>
  `;
  elResultOverlay.classList.remove('hidden');
}

// === 타이밍 링 QTE 트리거 & 판정 ===
function triggerSoloTiming(threatZombie = null) {
  const started = timing.trigger({
    mode: 'solo',
    label: '긴급 회피! 도약 서리 좀비!',
    duration: 1.45,
    onResolve: (result) => {
      if (result === 'perfect') {
        sfx.timingPerfect();
        postfx.pulseChroma(0.006);
        postfx.pulseBloom(1.4);
        player.state.iFrames = 0.7;
        player.addUltGauge(20);
        if (threatZombie && combat.zombies.includes(threatZombie)) {
          const zPos = threatZombie.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0));
          const kb = threatZombie.mesh.position.clone().sub(player.root.position).setY(0).normalize();
          combat.damageZombie(threatZombie, 72, kb, 11, () => handleCombatEvent('zombie_killed'));
          combat.spawnRing(threatZombie.mesh.position, 4.2, 0xffd48a, 0.35);
          vfx3d.spawnShockwave(threatZombie.mesh.position.clone().setY(0.2), 5.2, 0xffd48a, 0.38);
          vfx3d.spawnImpactSparks(zPos, 0xffd48a, 14);
          vfx3d.spawnDmgNum(zPos, 72, true, 'PERFECT!');
        } else {
          vfx3d.spawnShockwave(player.root.position.clone().setY(0.2), 4.8, 0xffd48a, 0.36);
        }
        showCallout('PERFECT 회피 반격! 필살 게이지 +20', '#ffd48a', 1.8);
      } else if (result === 'good') {
        sfx.timingGood();
        player.state.iFrames = 0.45;
        if (threatZombie && combat.zombies.includes(threatZombie)) {
          const zPos = threatZombie.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0));
          const kb = threatZombie.mesh.position.clone().sub(player.root.position).setY(0).normalize();
          combat.damageZombie(threatZombie, 32, kb, 7, () => handleCombatEvent('zombie_killed'));
          vfx3d.spawnImpactSparks(zPos, 0x8be6ff, 8);
          vfx3d.spawnDmgNum(zPos, 32, false, '');
        }
        showCallout('GOOD 긴급 회피!', '#8be6ff', 1.4);
      } else {
        sfx.timingMiss();
        const res = player.takeDamage(16);
        if (res === 'hit') handleCombatEvent('player_hit');
        showCallout('회피 실패! 서리 좀비의 기습을 맞았습니다', '#ff8570', 1.4);
      }
    },
  });
  if (started) sfx.timingTrigger();
}

function triggerCoopBossTiming() {
  const started = timing.trigger({
    mode: 'coop',
    label: '파트너 합동 반격!',
    duration: 1.55,
    onResolve: (result) => {
      if (result === 'perfect') {
        sfx.timingPerfect();
        postfx.pulseChroma(0.006);
        postfx.pulseBloom(1.4);
        player.state.iFrames = 0.8;
        player.addUltGauge(28);
        if (combat.boss.active) {
          const corePos = combat.bossCoreWorldPos();
          combat.triggerBossGroggy(handleCombatEvent, 4.5);
          combat.damageBoss(110, true, handleCombatEvent);
          const pPos = partner.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0));
          combat.spawnTracer(pPos, corePos, 0xffd48a, 0.35);
          vfx3d.spawnBeam(pPos, corePos, 0xffd48a, 0.14, 0.34);
          vfx3d.spawnShockwave(combat.bossGroup.position.clone().setY(0.25), 7.8, 0xffd48a, 0.44);
          vfx3d.spawnImpactSparks(corePos, 0xffd48a, 16);
          vfx3d.spawnDmgNum(corePos, 110, true, 'PERFECT!');
        } else {
          vfx3d.spawnShockwave(player.root.position.clone().setY(0.25), 6.0, 0xffd48a, 0.4);
        }
        showPartnerFeed('완벽한 타이밍! 보스가 쓰러졌어요, 지금 폭딜!');
        showCallout('PERFECT 합동 반격! 보스 4.5초 그로기!', '#ffd48a', 2.4);
      } else if (result === 'good') {
        sfx.timingGood();
        player.state.iFrames = 0.55;
        if (combat.boss.active) {
          const corePos = combat.bossCoreWorldPos();
          combat.damageBoss(55, false, handleCombatEvent);
          vfx3d.spawnImpactSparks(corePos, 0x8be6ff, 10);
          vfx3d.spawnDmgNum(corePos, 55, false, '');
          if (combat.boss.state === 'mega_wind') {
            combat.boss.state = 'recover';
            combat.boss.timer = 1.0;
          }
        }
        showPartnerFeed('좋아요! 대기술을 받아냈어요!');
        showCallout('GOOD 합동 저지! 보스 대기술 취소', '#8be6ff', 1.6);
      } else {
        sfx.timingMiss();
        showPartnerFeed('앗, 타이밍이 어긋났어요! 조심하세요!');
        showCallout('합동 반격 실패! 충격에 대비하세요', '#ff8570', 1.5);
      }
    },
  });
  if (started) {
    sfx.timingTrigger();
    showPartnerFeed('보스 대기술이에요! 저랑 같이 타이밍 맞춰요!');
  }
}

function handleTimingInput() {
  const res = timing.handleInput();
  if (res) {
    elTimingResult.textContent = res === 'perfect' ? 'PERFECT!' : res === 'good' ? 'GOOD!' : 'MISS';
    elTimingResult.style.color = res === 'perfect' ? '#ffd48a' : res === 'good' ? '#7be8ff' : '#ff7b6b';
    elTimingResult.classList.add('on');
    animate(elTimingResult, {
      translateX: '-50%',
      translateY: '-50%',
      scale: [res === 'perfect' ? 0.35 : 0.62, 1],
      opacity: [0, 1],
      ease: spring({ bounce: res === 'perfect' ? 0.52 : 0.32, duration: 400 }),
    });
    return true;
  }
  return false;
}

// === 전투 이벤트 처리 ===
function handleCombatEvent(ev) {
  if (ev === 'zombie_killed') {
    game.waveKilled++;
    run.totalKills++;
    const scrapMult = (player.state.comfortBuffs.scrapMult || 1) * (player.state.runCardBuffs.scrapMult || 1);
    const bonus = Math.round(7 * scrapMult);
    player.state.scrap += bonus;
    const w = WEAPONS[player.state.weaponIdx];
    const mRes = player.recordWeaponHit(w.id, { isKill: true, skipGauge: true });
    if (mRes.leveledUp) {
      showCallout(`${w.shortName} 숙련도 승급 · ${mRes.grade.title}!`, mRes.grade.color, 2.2);
    }
    if (game.phase === 'wave' && game.waveKilled >= game.waveTotal) {
      // 일출 전환 -> 보상 카드 3택1 모달!
      game.phase = 'dawn';
      game.dawnTimer = 2.0;
      world.setTimeOfDay(0.96);
      world.state.targetSpeed = 0;
      const clearScrap = Math.round((game.isEliteWave ? 42 : 24) * scrapMult);
      player.state.scrap += clearScrap;
      if (run.activeNode) {
        run.activeNode.cleared = true;
        run.stopsCleared++;
      }
      showBanner('동이 틉니다 · 구간 돌파!', 2.2);
      showCallout(`고철 +${clearScrap} 확보 · 강화 카드 보상을 고르세요`, '#ffd48a', 2.2);
      showPartnerFeed('해가 뜨고 있어요! 수고하셨습니다!');
    }
  } else if (ev === 'parry_boss') {
    game.hitStop = 0.14;
    game.shake = 0.36;
    postfx.pulseChroma(0.006);
    postfx.pulseBloom(1.4);
    if (combat.boss.active) {
      vfx3d.spawnShockwave(combat.bossGroup.position.clone().setY(0.25), 8.0, 0xffd48a, 0.42);
      vfx3d.spawnImpactSparks(combat.bossCoreWorldPos(), 0xffd48a, 16);
    }
  } else if (ev === 'dodge_perfect') {
    postfx.pulseChroma(0.003);
    showCallout('슬라이드 회피!', '#8be6ff', 1.0);
  } else if (ev === 'boss_warn_red') {
    showCallout('붉은 장판! Space 더블탭 슬라이드로 회피!', '#ff8570', 1.3);
  } else if (ev === 'boss_slam') {
    game.shake = 0.28;
    postfx.pulseChroma(0.0035);
    if (combat.boss.active) {
      const slamPos = combat.bossGroup.position.clone();
      vfx3d.spawnShockwave(slamPos.clone().setY(0.18), 9.5, 0xff6b52, 0.46);
      vfx3d.spawnImpactSparks(slamPos.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xff9b6b, 14);
    }
  } else if (ev === 'player_hit') {
    game.shake = 0.22;
    postfx.pulseChroma(0.0045);
  } else if (ev === 'engine_hit') {
    game.shake = 0.12;
  } else if (ev === 'boss_killed') {
    game.hitStop = 0.16;
    game.shake = 0.42;
    postfx.pulseChroma(0.006);
    postfx.pulseBloom(1.4);
    const bossPos = combat.bossGroup.position.clone();
    vfx3d.spawnShockwave(bossPos.clone().setY(0.3), 12.0, 0xffd48a, 0.55);
    vfx3d.spawnImpactSparks(bossPos.clone().add(new THREE.Vector3(0, 2.0, 0)), 0xffd48a, 18);
    const scrapMult = (player.state.comfortBuffs.scrapMult || 1) * (player.state.runCardBuffs.scrapMult || 1);
    const reward = Math.round(80 * scrapMult);
    player.state.scrap += reward;
    if (run.activeNode && !run.activeNode.cleared) {
      run.activeNode.cleared = true;
      run.stopsCleared++;
    }
    world.setTimeOfDay(0.95);
    setTimeout(() => {
      endGame(
        true,
        `서리 닻지기를 파트너와 함께 토벌하고 고철 +${reward}을 확보했습니다! 구출한 식구·객차 쾌적도·무기 숙련도는 영구 저장됩니다.`
      );
    }, 1000);
  }
}

// === 병과 E 팀 시너지 스킬 ===
function performClassSkill() {
  if (player.state.dead || !game.started || isAnyModalOpen()) return;
  const res = player.triggerClassSkill();
  if (!res.ok) {
    if (res.reason === 'cooldown') {
      showCallout(`${res.weapon.eName} 재사용 대기 ${res.remaining.toFixed(1)}초`, '#c9bda9', 1.0);
    }
    return;
  }

  const origin = player.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const flatFwd = new THREE.Vector3(-Math.sin(player.state.yaw), 0, -Math.cos(player.state.yaw)).normalize();

  if (res.type === 'flare') {
    combat.spawnRing(player.root.position, 9.0, 0xffb84d, 0.48);
    combat.spawnSparks(origin.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xffd466, 12);
    vfx3d.spawnShockwave(player.root.position.clone().setY(0.2), 9.0, 0xffb84d, 0.46);
    vfx3d.spawnImpactSparks(origin.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffd466, 12);
    showCallout('화력 신호탄! 아군 연사력·재장전 +30% (7초)', '#ffd48a', 2.0);
    showPartnerFeed('화력 신호탄 확인! 연사 속도 올릴게요!');
  } else if (res.type === 'frost') {
    const dmg = Math.round(player.getWeaponDamage('shotgun') * 2.2);
    combat.freezeInCone(origin, flatFwd, 15, 0.25, 3.8, dmg, () => handleCombatEvent('zombie_killed'), handleCombatEvent);
    vfx3d.spawnFrostBurst(origin, flatFwd, 15, 0x7be8ff, 0.55);
    showCallout('빙결 충격탄! 전방 적 빙결 둔화', '#7be8ff', 1.8);
    showPartnerFeed('적들이 얼어붙었어요! 집중 사격합니다!');
  } else if (res.type === 'mark') {
    const mRes = combat.markEnemiesInFront(origin, camDir, 42, 0.55, 7.5);
    vfx3d.spawnBeam(origin, origin.clone().addScaledVector(camDir, 32), 0xffba52, 0.09, 0.2);
    showCallout(`단죄의 표식탄! ${mRes.markedCount}체 표식 (아군 피해 +35%)`, '#ffba52', 1.9);
    showPartnerFeed('표식 확인! 그 녀석부터 집중 사격할게요!');
  } else if (res.type === 'scan') {
    const sRes = combat.scanAllEnemies(origin, 7.5);
    vfx3d.spawnShockwave(player.root.position.clone().setY(0.25), 14.0, 0xb388ff, 0.52);
    showCallout(`약점 스캔 펄스! 전장 ${sRes.scannedCount}체 약점 노출 (치명타 +35%)`, '#b388ff', 2.0);
    showPartnerFeed('약점 스캔 데이터 수신 완료!');
  }
}

// === 신화 스매시 Q 필살기 (4병과 총기) ===
function performUltimate() {
  if (player.state.dead || !game.started || isAnyModalOpen()) return;
  const w = WEAPONS[player.state.weaponIdx];
  if (!player.isUltReady(w.id)) {
    showCallout(`${w.qName} 게이지 ${Math.floor(player.state.ultGauge)}% / 100%`, '#c9bda9', 1.2);
    return;
  }

  const ult = player.consumeUlt();
  if (!ult) return;

  player.state.swingAnim = 0.28;
  player.triggerFireRecoil?.(w.id);
  game.slowMoTimer = 0.72;
  game.ultTimeScale = 0.24;
  game.shake = 0.42;
  postfx.pulseChroma(0.006);
  postfx.pulseBloom(1.4);
  triggerUltCinema(w);

  const origin = player.getMuzzleWorldPos(new THREE.Vector3());
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);
  const flatFwd = new THREE.Vector3(-Math.sin(player.state.yaw), 0, -Math.cos(player.state.yaw)).normalize();

  if (w.id === 'ar') {
    // 네온 러시: 탄창 즉시 완충 + 5초간 초고속 연사 오버드라이브 + 전방 화력 소탕
    sfx.synergyFlare();
    sfx.arShot();
    player.state.ammoByWeapon.ar = player.getMaxAmmo('ar');
    player.applySynergyBuff('flare', 6.5);
    game.neonRushTimer = 5.0;
    combat.spawnRing(player.root.position, 10.5, 0x6ef3ff, 0.52);
    vfx3d.spawnMuzzleFlash(origin, camDir, 0x6ef3ff, 1.75);
    vfx3d.spawnShockwave(player.root.position.clone().setY(0.2), 10.5, 0x6ef3ff, 0.48);
    const burstDmg = Math.round(ult.dmg * 3.8);
    for (let i = combat.zombies.length - 1; i >= 0; i--) {
      const z = combat.zombies[i];
      const toZ = z.mesh.position.clone().sub(player.root.position);
      toZ.y = 0;
      if (toZ.length() <= 24 && flatFwd.dot(toZ.clone().normalize()) > 0.35) {
        const zPos = z.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0));
        combat.spawnTracer(origin, zPos, 0x6ef3ff, 0.28);
        vfx3d.spawnBeam(origin, zPos, 0x6ef3ff, 0.13, 0.26);
        vfx3d.spawnImpactSparks(zPos, 0x6ef3ff, 12);
        vfx3d.spawnDmgNum(zPos, burstDmg, true, 'NEON!');
        combat.damageZombie(z, burstDmg, flatFwd, 6.5, () => handleCombatEvent('zombie_killed'));
      }
    }
    if (combat.boss.active && combat.bossGroup.position.distanceTo(player.root.position) <= 32) {
      const corePos = combat.bossCoreWorldPos();
      combat.spawnTracer(origin, corePos, 0x6ef3ff, 0.35);
      vfx3d.spawnBeam(origin, corePos, 0x6ef3ff, 0.15, 0.32);
      vfx3d.spawnImpactSparks(corePos, 0xffd470, 14);
      vfx3d.spawnDmgNum(corePos, burstDmg, true, 'NEON!');
      combat.damageBoss(burstDmg, true, handleCombatEvent);
    }
    game.hitMarker = 0.25;
    animCrosshairRecoil(true, true);
  } else if (w.id === 'shotgun') {
    // 이터널 블리자드: 전방 부채꼴 광역 빙결 + 대피해
    sfx.ultBlizzard();
    vfx3d.spawnMuzzleFlash(origin, camDir, 0x7be8ff, 1.7);
    vfx3d.spawnFrostBurst(origin, camDir, 18, 0x7be8ff, 0.7);
    vfx3d.spawnShockwave(player.root.position.clone().setY(0.2), 11.0, 0x7be8ff, 0.5);
    const ultDmg = Math.round(ult.dmg * 5.2);
    const res = combat.freezeInCone(
      player.root.position,
      flatFwd,
      18.0,
      0.2,
      4.8,
      ultDmg,
      () => handleCombatEvent('zombie_killed'),
      handleCombatEvent
    );
    if (res.hits > 0) {
      game.hitMarker = 0.25;
      animCrosshairRecoil(true, true);
    }
  } else if (w.id === 'revolver') {
    // 하이눈 매그넘: 황혼 속 6발 자동 조준 약점 연사!
    sfx.ultHighNoon();
    vfx3d.spawnMuzzleFlash(origin, camDir, 0xffc857, 1.5);
    vfx3d.spawnShockwave(player.root.position.clone().setY(0.2), 8.0, 0xffc857, 0.42);
    const targets = combat.getTargetsForDeadeye(origin, 6);
    const shotDmg = Math.round(ult.dmg * 1.55);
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
  } else if (w.id === 'sniper') {
    // 천뢰 관통포: 전방 직선 모든 적·보스 약점 관통 레일건 + 연쇄 번개
    sfx.ultThunder();
    const beamEnd = camera.position.clone().addScaledVector(camDir, 72);
    combat.spawnTracer(origin, beamEnd, 0xb388ff, 0.45);
    combat.spawnRing(player.root.position.clone().addScaledVector(flatFwd, 3.0), 8.5, 0xb388ff, 0.5);
    vfx3d.spawnMuzzleFlash(origin, camDir, 0xb388ff, 1.85);
    vfx3d.spawnLightningBolt(origin, beamEnd, 0xb388ff, 0.36);
    vfx3d.spawnShockwave(player.root.position.clone().addScaledVector(flatFwd, 3.0).setY(0.22), 8.5, 0xb388ff, 0.48);
    const railRay = new THREE.Ray(camera.position.clone(), camDir.clone());
    const railDmg = Math.round(ult.dmg * 3.1);

    for (let i = combat.zombies.length - 1; i >= 0; i--) {
      const z = combat.zombies[i];
      const zPos = z.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0));
      if (railRay.distanceToPoint(zPos) < 2.2) {
        combat.spawnSparks(zPos, 0xc7a8ff, 10);
        vfx3d.spawnImpactSparks(zPos, 0xc7a8ff, 14);
        vfx3d.spawnDmgNum(zPos, railDmg, true, 'CRIT!');
        combat.damageZombie(z, railDmg, flatFwd, 8.0, () => handleCombatEvent('zombie_killed'), { isCrit: true });
      }
    }
    if (combat.boss.active) {
      const corePos = combat.bossCoreWorldPos();
      if (railRay.distanceToPoint(corePos) < 3.2 || combat.bossGroup.position.distanceTo(player.root.position) < 42) {
        combat.spawnTracer(origin, corePos, 0xd9c2ff, 0.45);
        vfx3d.spawnLightningBolt(origin, corePos, 0xd9c2ff, 0.38);
        vfx3d.spawnShockwave(corePos, 4.5, 0xd9c2ff, 0.38);
        vfx3d.spawnImpactSparks(corePos, 0xd9c2ff, 16);
        vfx3d.spawnDmgNum(corePos, railDmg, true, 'CRIT!');
        combat.damageBoss(railDmg, true, handleCombatEvent);
      }
    }
    game.hitMarker = 0.3;
    animCrosshairRecoil(true, true);
  }

  if (ult.masteryLeveledUp) {
    showCallout(`${w.shortName} 숙련도 승급 · ${ult.masteryGrade.title}!`, ult.masteryGrade.color, 2.4);
  }
}

// === 사격 판정 (4병과 총기 + 연쇄 빙결탄 + Lv.3 진화 특성) ===
const raycaster = new THREE.Raycaster();

function recordHitFeedback(weaponId, opts = {}) {
  const res = player.recordWeaponHit(weaponId, opts);
  if (res.leveledUp) {
    const w = WEAPONS.find((it) => it.id === weaponId);
    showCallout(`${w?.shortName || '무기'} 숙련도 승급 · ${res.grade.title}!`, res.grade.color, 2.2);
  }
}

function applyChainFrost(hitPos, skipZombie = null) {
  if (!run.cardMods.chainFrost) return;
  const radius = run.cardMods.frostRadius || 3.6;
  for (const z of combat.zombies) {
    if (z === skipZombie) continue;
    if (z.mesh.position.distanceTo(hitPos) <= radius) {
      combat.freezeZombie(z, 1.35);
    }
  }
}

function performAttack() {
  if (player.state.dead || !game.started || isAnyModalOpen()) return;
  const w = WEAPONS[player.state.weaponIdx];

  if (!player.canFire()) {
    if (!player.state.reloading && (player.state.ammoByWeapon[w.id] || 0) <= 0) {
      player.startReload();
    }
    return;
  }
  if (!player.consumeAmmo(1)) return;

  const baseCd = player.getFireCooldown(w.id);
  player.state.atkCd = w.id === 'ar' && game.neonRushTimer > 0 ? baseCd * 0.58 : baseCd;

  const lvInfo = getUpgradeInfo(player.state.weaponLevels[w.id] || 1);
  const dmg = player.getWeaponDamage(w.id);
  const critMult = player.getCritMultiplier(w.id);
  const muzzleOrigin = player.getMuzzleWorldPos(new THREE.Vector3());
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);

  if (w.id === 'ar') sfx.arShot();
  else if (w.id === 'shotgun') sfx.shotgun();
  else if (w.id === 'revolver') sfx.revolver();
  else if (w.id === 'sniper') sfx.sniperShot();

  player.triggerFireRecoil?.(w.id);

  const shakeByGun = { ar: 0.045, shotgun: 0.16, revolver: 0.095, sniper: 0.15 };
  game.shake = Math.max(game.shake, shakeByGun[w.id] || 0.08);

  const isShotgun = w.id === 'shotgun';
  const isNeonRushAr = w.id === 'ar' && game.neonRushTimer > 0;
  const muzzleColor =
    w.id === 'sniper'
      ? 0xb388ff
      : isShotgun
      ? 0x8beeff
      : isNeonRushAr
      ? 0x6ef3ff
      : 0xffc864;
  const muzzleScale = w.id === 'sniper' ? 1.45 : isShotgun ? 1.55 : isNeonRushAr ? 1.35 : w.id === 'revolver' ? 1.25 : 0.95;
  vfx3d.spawnMuzzleFlash(muzzleOrigin, camDir, muzzleColor, muzzleScale);

  const pellets = isShotgun ? (w.pellets || 7) + (lvInfo.evoUnlocked ? 2 : 0) : 1;
  const baseSpread = w.spread || 0.012;
  const spread = player.state.aiming ? baseSpread * (isShotgun ? 0.58 : 0.25) : baseSpread;
  const isPiercing =
    w.id === 'sniper' ||
    (w.id === 'ar' && lvInfo.evoUnlocked && player.state.justReloadShots > 0);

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
    let pierce = isPiercing;

    // 1) 보스 히트 체크 (약점 코어 우선 판정!)
    if (combat.boss.active) {
      const corePos = combat.bossCoreWorldPos();
      const bCenter = combat.bossGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0));
      const distToCore = raycaster.ray.distanceToPoint(corePos);
      const distToBody = raycaster.ray.distanceToPoint(bCenter);
      if (distToCore < 0.85) {
        const weakDmg = Math.round(dmg * (critMult / 1.6));
        combat.damageBoss(weakDmg, true, handleCombatEvent);
        vfx3d.spawnDmgNum(corePos, weakDmg, true, 'CRIT!');
        vfx3d.spawnImpactSparks(corePos, 0x72ebff, 12);
        endPoint = corePos;
        hit = true;
        hitAny = true;
        critAny = true;
        game.hitMarker = 0.18;
        showCallout('약점 치명타!', '#72ebff', 0.65);
        if (w.id === 'revolver' && lvInfo.evoUnlocked) {
          pierce = true;
          player.state.ammoByWeapon.revolver = Math.min(
            player.getMaxAmmo('revolver'),
            (player.state.ammoByWeapon.revolver || 0) + 1
          );
        }
      } else if (distToBody < 1.6) {
        combat.damageBoss(dmg, false, handleCombatEvent);
        vfx3d.spawnDmgNum(bCenter, dmg, false, '');
        vfx3d.spawnImpactSparks(bCenter, muzzleColor, 6);
        endPoint = bCenter;
        hit = true;
        hitAny = true;
        game.hitMarker = 0.14;
      }
    }

    // 2) 좀비 히트 체크 (헤드샷 약점 판정 포함)
    if (!hit || pierce) {
      for (let i = combat.zombies.length - 1; i >= 0; i--) {
        const z = combat.zombies[i];
        const zHead = z.mesh.position.clone().add(new THREE.Vector3(0, 1.48, 0));
        const zBody = z.mesh.position.clone().add(new THREE.Vector3(0, 0.98, 0));
        const distHead = raycaster.ray.distanceToPoint(zHead);
        const distBody = raycaster.ray.distanceToPoint(zBody);
        const distCam = camera.position.distanceTo(zBody);

        if ((distHead < 0.42 || distBody < 0.72) && distCam <= w.range) {
          const isHead = distHead < 0.42;
          const dealtDmg = isHead ? Math.round(dmg * critMult) : dmg;
          if (isShotgun && lvInfo.evoUnlocked) {
            combat.freezeZombie(z, 1.1);
          }
          if (run.cardMods.chainFrost) {
            applyChainFrost(z.mesh.position, z);
          }
          // 저격소총 Lv.3 진화: 관통 시 주변 연쇄 번개 피해
          if (w.id === 'sniper' && lvInfo.evoUnlocked) {
            for (const other of combat.zombies) {
              if (other !== z && other.mesh.position.distanceTo(z.mesh.position) <= 4.2) {
                const otherPos = other.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0));
                const chainDmg = Math.round(dmg * 0.55);
                combat.spawnTracer(zBody, otherPos, 0xb388ff, 0.18);
                vfx3d.spawnLightningBolt(zBody, otherPos, 0xb388ff, 0.22);
                vfx3d.spawnImpactSparks(otherPos, 0xb388ff, 6);
                vfx3d.spawnDmgNum(otherPos, chainDmg, false, '');
                combat.damageZombie(other, chainDmg, null, 2.0, () => handleCombatEvent('zombie_killed'));
              }
            }
          }
          if (isHead && w.id === 'revolver' && lvInfo.evoUnlocked) {
            pierce = true;
            player.state.ammoByWeapon.revolver = Math.min(
              player.getMaxAmmo('revolver'),
              (player.state.ammoByWeapon.revolver || 0) + 1
            );
          }
          combat.damageZombie(
            z,
            dealtDmg,
            dir.clone().setY(0).normalize(),
            w.knockback || 3.5,
            () => handleCombatEvent('zombie_killed'),
            { isCrit: isHead }
          );
          endPoint = isHead ? zHead : zBody;
          vfx3d.spawnDmgNum(endPoint, dealtDmg, isHead, isHead ? 'CRIT!' : '');
          vfx3d.spawnImpactSparks(endPoint, isHead ? 0xffd470 : muzzleColor, isHead ? 12 : 6);
          hit = true;
          hitAny = true;
          if (isHead) critAny = true;
          game.hitMarker = isHead ? 0.18 : 0.13;
          if (!pierce) break;
        }
      }
    }

    const tracerColor =
      w.id === 'sniper'
        ? 0xb388ff
        : isShotgun
        ? 0x8beeff
        : isNeonRushAr
        ? 0x6ef3ff
        : critAny
        ? 0xffb84d
        : 0xffd680;

    const beamWidth =
      w.id === 'sniper'
        ? 0.11
        : isNeonRushAr
        ? 0.1
        : isShotgun
        ? 0.045
        : w.id === 'revolver'
        ? 0.085
        : 0.06;
    const beamDur = w.id === 'sniper' ? 0.2 : isShotgun ? 0.09 : isNeonRushAr ? 0.14 : 0.11;

    combat.spawnTracer(muzzleOrigin, endPoint, tracerColor, w.id === 'sniper' ? 0.16 : isShotgun ? 0.07 : 0.09);
    vfx3d.spawnBeam(muzzleOrigin, endPoint, tracerColor, beamWidth, beamDur);
  }

  animCrosshairRecoil(hitAny, critAny);

  if (hitAny) {
    recordHitFeedback(w.id, { isCrit: critAny });
  }
}

function handleRightClick(down) {
  if (player.state.dead || !game.started || isAnyModalOpen()) return;
  if (down && timing.getState().active) {
    handleTimingInput();
    return;
  }
  player.state.aiming = down;
}

// === 상호작용 (F): 1번 객실 식구 인사 / 바리케이드 6개 & 기관차 수리 ===
function tryInteract() {
  if (player.state.dead || !game.started || isAnyModalOpen()) return;

  const famRes = family.interact(player.root.position);
  if (famRes.ok) {
    sfx.petCat();
    showCallout(famRes.message, '#ffd48a', 2.6);
    return;
  }

  let repaired = false;
  for (const b of world.barricades) {
    if (b.hp < b.maxHp && Math.hypot(player.root.position.x - b.x, player.root.position.z - b.z) < 3.6) {
      b.hp = Math.min(b.maxHp, b.hp + 45);
      combat.spawnSparks(new THREE.Vector3(b.x, 1.5, b.z), 0x72ebff, 6);
      repaired = true;
      showCallout(`바리케이드(${b.id}) 수리 +45`, '#8be6ff', 1.1);
      break;
    }
  }
  if (!repaired && engineState.hp < engineState.maxHp && player.root.position.z < -4.2) {
    engineState.hp = Math.min(engineState.maxHp, engineState.hp + 38);
    combat.spawnSparks(new THREE.Vector3(0, 1.7, -7.8), 0x72ebff, 6);
    repaired = true;
    showCallout('기관차 엔진 수리 +38', '#8be6ff', 1.1);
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
  if (e.code === 'KeyM') {
    if (game.started && (game.phase === 'day' || game.phase === 'wave' || game.phase === 'boss')) {
      setRouteOpen(!game.routeOpen);
    }
    return;
  }
  if (e.code === 'Escape') {
    if (game.drawerOpen) setDrawerOpen(false);
    else if (game.routeOpen) setRouteOpen(false);
    return;
  }

  keys[e.code] = true;
  if (!game.started || isAnyModalOpen()) return;

  if (e.code === 'Digit1') switchWeapon(0);
  if (e.code === 'Digit2') switchWeapon(1);
  if (e.code === 'Digit3') switchWeapon(2);
  if (e.code === 'Digit4') switchWeapon(3);

  if (e.code === 'KeyR') {
    const res = player.startReload();
    if (res === 'just_success') {
      showCallout('저스트 리로드! 즉시 장전 · 필살 게이지 충전 · 강화탄', '#ffd48a', 1.6);
    } else if (res === 'just_miss') {
      showCallout('저스트 리로드 타이밍 빗나감', '#c9bda9', 0.9);
    }
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (timing.getState().active) {
      handleTimingInput();
    } else {
      const act = player.handleSpacePress(lastMoveVec);
      if (act === 'slide') {
        game.slideVisualTimer = 0.44;
        postfx.pulseChroma(0.003);
      }
    }
  }
  if (e.code === 'KeyE') performClassSkill();
  if (e.code === 'KeyQ') performUltimate();
  if (e.code === 'KeyF') tryInteract();
  if (e.code === 'KeyH') {
    if (player.tryHeal()) showCallout('회복 키트 사용 +45', '#9af0b5', 1.0);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

canvas.addEventListener('mousedown', (e) => {
  if (!game.started || isAnyModalOpen()) return;
  sfx.unlock();
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
  if (e.button === 0) {
    game.mouseDownLeft = true;
    performAttack();
  }
  if (e.button === 2) handleRightClick(true);
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) game.mouseDownLeft = false;
  if (e.button === 2) handleRightClick(false);
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || isAnyModalOpen()) return;
  const sens = player.state.aiming ? 0.0014 : 0.0023;
  const dx = e.movementX * sens;
  const dy = e.movementY * sens;
  player.state.yaw -= dx;
  player.state.pitch = THREE.MathUtils.clamp(player.state.pitch + dy, -0.68, 0.78);
  player.addLookDelta?.(dx, dy);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postfx.setSize(window.innerWidth, window.innerHeight);
});

// === UI 버튼 연결 ===
document.getElementById('btn-start').addEventListener('click', () => {
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startDayMode(true);
  canvas.requestPointerLock?.();
});

document.getElementById('btn-start-route').addEventListener('click', () => {
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startDayMode(true);
  setRouteOpen(true);
});

btnRoute.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  if (!game.started) {
    game.started = true;
    elStartOverlay.classList.add('hidden');
    startDayMode(true);
  }
  setRouteOpen(!game.routeOpen);
});
document.getElementById('btn-route-close').addEventListener('click', () => setRouteOpen(false));
document.getElementById('btn-day-route').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  setRouteOpen(true);
});

btnDrawer.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  if (!game.started) {
    game.started = true;
    elStartOverlay.classList.add('hidden');
    startDayMode(true);
  }
  setDrawerOpen(!game.drawerOpen);
});
document.getElementById('btn-drawer-close').addEventListener('click', () => setDrawerOpen(false));
for (const tabBtn of elDrawerTabs) {
  tabBtn.addEventListener('click', () => setDrawerTab(tabBtn.dataset.tab));
}

document.getElementById('btn-boss').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  game.started = true;
  elStartOverlay.classList.add('hidden');
  startBossMode(null);
  canvas.requestPointerLock?.();
});

document.getElementById('btn-timing-test').addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  if (!game.started) {
    game.started = true;
    elStartOverlay.classList.add('hidden');
    startDayMode(true);
  }
  game.timingTestToggle = !game.timingTestToggle;
  if (game.timingTestToggle) triggerCoopBossTiming();
  else triggerSoloTiming(null);
});

if (btnBloom) {
  btnBloom.addEventListener('click', (e) => {
    e.stopPropagation();
    postfxEnabled = !postfxEnabled;
    postfx.setEnabled(postfxEnabled);
    btnBloom.textContent = postfxEnabled ? '후처리 켜짐' : '후처리 꺼짐';
    btnBloom.classList.toggle('accent', postfxEnabled);
  });
}

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.setMuted(!sfx.muted);
  btnMute.textContent = sfx.muted ? '소리 켜기' : '소리';
});

document.getElementById('btn-retry-boss').addEventListener('click', () => {
  startBossMode(run.activeNode);
  canvas.requestPointerLock?.();
});
document.getElementById('btn-new-run').addEventListener('click', () => {
  resetNewRun();
  setRouteOpen(true);
});

// === 하이눈 매그넘 6연발 큐 처리 (실시간 dt 기준) ===
function tickDeadeyeQueue(rawDt) {
  if (game.deadeyeQueue.length === 0) return;
  const origin = player.getMuzzleWorldPos(new THREE.Vector3());
  for (let i = game.deadeyeQueue.length - 1; i >= 0; i--) {
    const shot = game.deadeyeQueue[i];
    shot.delay -= rawDt;
    if (shot.delay > 0) continue;
    game.deadeyeQueue.splice(i, 1);

    let endPoint = origin.clone().addScaledVector(shot.fallbackDir, 44);
    let hitTarget = false;
    if (shot.target) {
      if (shot.target.type === 'boss' && combat.boss.active && combat.boss.hp > 0) {
        endPoint = combat.bossCoreWorldPos();
        combat.damageBoss(shot.dmg, true, handleCombatEvent);
        game.hitMarker = 0.2;
        hitTarget = true;
      } else if (shot.target.type === 'zombie' && combat.zombies.includes(shot.target.target)) {
        const z = shot.target.target;
        endPoint = z.mesh.position.clone().add(new THREE.Vector3(0, 1.35, 0));
        const dir = endPoint.clone().sub(origin).setY(0).normalize();
        combat.damageZombie(z, shot.dmg, dir, 5.5, () => handleCombatEvent('zombie_killed'), { isCrit: true });
        game.hitMarker = 0.2;
        hitTarget = true;
      } else {
        const nextList = combat.getTargetsForDeadeye(origin, 1);
        if (nextList.length > 0) {
          const nt = nextList[0];
          endPoint = nt.pos;
          if (nt.type === 'boss') combat.damageBoss(shot.dmg, true, handleCombatEvent);
          else combat.damageZombie(nt.target, shot.dmg, null, 4.5, () => handleCombatEvent('zombie_killed'), { isCrit: true });
          game.hitMarker = 0.2;
          hitTarget = true;
        }
      }
    }
    const shotDir = endPoint.clone().sub(origin).normalize();
    combat.spawnTracer(origin, endPoint, 0xffad4d, 0.24);
    combat.spawnSparks(endPoint, 0xffcf70, 6);
    vfx3d.spawnMuzzleFlash(origin, shotDir, 0xffd470, 1.35);
    vfx3d.spawnBeam(origin, endPoint, 0xffc857, 0.14, 0.24);
    vfx3d.spawnShockwave(endPoint, 3.6, 0xffc857, 0.32);
    vfx3d.spawnImpactSparks(endPoint, 0xffcf70, 12);
    if (hitTarget) {
      vfx3d.spawnDmgNum(endPoint, shot.dmg, true, 'CRIT!');
      animCrosshairRecoil(true, true);
    }
    player.triggerFireRecoil?.('revolver');
    game.shake = Math.max(game.shake, 0.14);
  }
}

// === 타이밍 링 UI 렌더링 ===
function renderTimingOverlay(ts) {
  elTimingOverlay.classList.toggle('on', ts.active);
  if (ts.active) {
    elTimingMode.textContent = ts.mode === 'coop' ? '파트너 합동 반격!' : '긴급 회피!';
    elTimingSub.textContent = ts.label || '수축 링이 기준 원에 겹칠 때 Space / 우클릭!';

    // progress 0 -> r=104, progress 0.855 (Perfect center) -> r=52, progress 1.0 -> r=43.2
    const r = Math.max(40, 104 - (ts.progress / 0.855) * 52);
    elTimingShrinkRing.setAttribute('r', r.toFixed(1));
    const inPerfect = ts.progress >= ts.perfectMin && ts.progress <= ts.perfectMax;
    const inGood = ts.progress >= ts.targetMin && ts.progress <= ts.targetMax;
    elTimingShrinkRing.setAttribute('stroke', inPerfect ? '#ffd48a' : inGood ? '#efe0c2' : '#7be8ff');

    if (ts.mode === 'coop') {
      elTimingPartnerBadge.classList.add('show');
      elTimingPartnerBadge.classList.toggle('ready', ts.botReady);
      elTimingPartnerBadge.textContent = ts.botReady ? '파트너 민준 준비 완료! 지금 입력!' : '파트너 민준 조준 동기화 중...';
    } else {
      elTimingPartnerBadge.classList.remove('show', 'ready');
    }
  }

  if (ts.resultTimer <= 0) {
    elTimingResult.classList.remove('on');
  }
}

// === 메인 루프 ===
let prev = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const rawDt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (game.hitStop > 0) {
    game.hitStop -= rawDt;
    postfx.render(rawDt);
    return;
  }

  // 타이밍 시스템 (실시간 rawDt)
  const ts = timing.update(rawDt);
  renderTimingOverlay(ts);

  // 필살기 슬로모션 & 시네마틱 오버레이
  if (game.slowMoTimer > 0) {
    game.slowMoTimer -= rawDt;
    if (game.slowMoTimer <= 0) game.ultTimeScale = 1.0;
  }
  if (game.ultOverlayTimer > 0) {
    game.ultOverlayTimer -= rawDt;
    if (game.ultOverlayTimer <= 0) elUltOverlay.classList.remove('on');
  }
  if (game.neonRushTimer > 0) {
    game.neonRushTimer = Math.max(0, game.neonRushTimer - rawDt);
  }
  if (game.slideVisualTimer > 0) {
    game.slideVisualTimer = Math.max(0, game.slideVisualTimer - rawDt);
  }
  elSlideVignette.classList.toggle('on', game.slideVisualTimer > 0);

  const effectiveScale = Math.min(game.ultTimeScale, ts.timeScale);
  const dt = rawDt * effectiveScale;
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
  if (game.partnerFeedTimer > 0) {
    game.partnerFeedTimer -= rawDt;
    if (game.partnerFeedTimer <= 0) elPartnerFeed.classList.remove('on');
  }

  const activePlay =
    game.started && (game.phase === 'day' || game.phase === 'wave' || game.phase === 'dawn' || game.phase === 'boss');
  const isDay = game.phase === 'day' || game.phase === 'dawn';

  // 자연스러운 낮(0.08) -> 노을(0.35) -> 밤(0.65) 시간대 진행
  if (game.phase === 'wave') {
    game.waveElapsed += dt;
    const killRatio = game.waveTotal > 0 ? game.waveKilled / game.waveTotal : 0;
    const timeRatio = Math.min(1, game.waveElapsed / 28);
    const waveProg = Math.min(1, Math.max(killRatio, timeRatio * 0.85));
    const targetTod = 0.08 + waveProg * 0.57; // 0.08(낮) -> 0.35(노을) -> 0.65(밤)
    world.setTimeOfDay(targetTod);
  } else if (game.phase === 'dawn') {
    game.dawnTimer -= rawDt;
    if (game.dawnTimer <= 0) {
      game.phase = 'day';
      world.setTimeOfDay(0.08);
      openRewardCardModal(game.isEliteWave);
    }
  }

  world.update(dt, activePlay ? player.root.position : null);

  if (world.state.doorOpen !== game.prevDoorOpen) {
    game.prevDoorOpen = world.state.doorOpen;
    if (activePlay) sfx.doorToggle();
  }

  const insideCabin = activePlay && world.isInsideCabin(player.root.position.x, player.root.position.z);
  postfx.setIndoorWarmth(insideCabin ? 1.0 : 0.0);
  sfx.tickTrain(rawDt, world.state.speed / 14);
  if (game.started) {
    sfx.tickAmbience(rawDt, insideCabin, isDay);
  }

  const threatened = !isDay && combat.isDeckThreatened(world);
  family.update(dt, isDay, threatened);

  if (activePlay) {
    const moveKeys = isAnyModalOpen() ? {} : keys;
    const res = player.update(dt, moveKeys, world, camera, game.shake);
    lastMoveVec.copy(res.move);

    // 1번 객실 성소 회복 (식구들 곁에서 체력 + 탄약 자동 보충)
    if (insideCabin && !player.state.dead) {
      const healRes = family.trySanctuaryHeal(
        player.root.position,
        player.state.hp / Math.max(1, player.state.maxHp),
        dt
      );
      if (healRes.healed) {
        const finalHeal = Math.round(healRes.hpAmount * (run.cardMods.cabinHealMult || 1));
        player.heal(finalHeal);
        player.refillAmmoAll();
        sfx.sanctuaryHeal();
        showCallout(`${healRes.message} (체력 +${finalHeal} · 탄약 완충)`, '#ffd48a', 2.8);
      }
    }

    // 돌격소총(AR) 좌클릭 홀드 자동 연사
    if (game.mouseDownLeft && !isAnyModalOpen()) {
      const curW = WEAPONS[player.state.weaponIdx];
      if (curW.autoFire && player.canFire()) {
        performAttack();
      }
    }

    // 웨이브 좀비 스폰
    if (game.phase === 'wave' && game.waveSpawned < game.waveTotal) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        game.spawnTimer = Math.max(1.25, 2.15 - run.stopsCleared * 0.14);
        const kind =
          game.waveSpawned === game.waveTotal - 1 || (game.isEliteWave && game.waveSpawned % 4 === 3)
            ? 'brute'
            : game.waveSpawned % 3 === 2
            ? 'runner'
            : 'normal';
        combat.spawnZombie(kind);
        game.waveSpawned++;
      }
    }

    // 파트너 봇 업데이트 (순찰 · 사격 · 팀 시너지 · 협동 콜아웃)
    partner.update(dt, {
      player,
      zombies: combat.zombies,
      boss: combat.boss,
      bossGroup: combat.bossGroup,
      isDay,
      bossMode: game.phase === 'boss',
      world,
      onShoot: (from, to, target, dmg, color) => {
        combat.spawnTracer(from, to, color, 0.1);
        vfx3d.spawnBeam(from, to, color, 0.06, 0.11);
        vfx3d.spawnImpactSparks(to, color, 5);
        const flareBoost = player.state.synergyBuffs.flareTimer > 0 ? 1.25 : 1.0;
        const finalPartnerDmg = Math.round(dmg * (run.cardMods.partnerDmgMult || 1) * flareBoost);
        if (target === combat.boss && combat.boss.active) {
          combat.damageBoss(finalPartnerDmg, false, handleCombatEvent);
        } else if (combat.zombies.includes(target)) {
          combat.damageZombie(target, finalPartnerDmg, null, 2.2, () => handleCombatEvent('zombie_killed'));
        }
      },
      onSynergy: (type, msg) => {
        showPartnerFeed(msg);
        if (type === 'fire_rate') {
          player.applySynergyBuff('flare', 7.0);
          sfx.synergyFlare();
        } else if (type === 'frost_burst') {
          const pFwd = new THREE.Vector3(Math.sin(partner.mesh.rotation.y), 0, Math.cos(partner.mesh.rotation.y));
          combat.freezeInCone(partner.mesh.position, pFwd, 15, 0.1, 3.2, 24, () => handleCombatEvent('zombie_killed'), handleCombatEvent);
          sfx.shotgun();
        } else if (type === 'weakpoint_scan') {
          player.applySynergyBuff('scan', 7.0);
          combat.scanAllEnemies(partner.mesh.position, 7.0);
          sfx.synergyScan();
        } else if (type === 'mark_target') {
          const pFwd = new THREE.Vector3(Math.sin(partner.mesh.rotation.y), 0, Math.cos(partner.mesh.rotation.y));
          combat.markEnemiesInFront(partner.mesh.position, pFwd, 36, 0.2, 7.0);
          sfx.revolver();
        }
      },
      onCallout: (text) => showPartnerFeed(text),
    });

    // 전투 월드 업데이트 (바리케이드 6개 + 포탑 2대 + 보스 대기술 합동 타이밍 + 돌발 솔로 타이밍)
    if (game.phase === 'wave' || game.phase === 'boss') {
      combat.update(dt, player, engineState, handleCombatEvent, {
        turretRateMult: run.cardMods.turretFireRateMult || 1.0,
        barricadeDmgReduction: run.cardMods.barricadeDmgReduction || 0,
        onBossMegaAttack: () => triggerCoopBossTiming(),
        onSoloThreat: (z) => triggerSoloTiming(z),
      });

      if (player.state.dead) {
        endGame(false, '생존자가 쓰러졌습니다. 1번 객실 식구들 곁에서 체력을 회복하며 다시 도전해 보세요!');
      } else if (engineState.hp <= 0) {
        endGame(false, '기관차 엔진이 파괴되었습니다. 바리케이드와 엔진을 F키로 수리하며 지켜 주세요!');
      }
    }
  } else {
    // 시작 전 타이틀 카메라: 2량 기차와 설원 디오라마 감상
    const t = now * 0.00024;
    camera.position.set(2.2 + Math.sin(t) * 1.1, 4.2, 13.5);
    camera.lookAt(0.0, 2.0, 1.0);
  }

  // === 조용한 HUD 갱신 ===
  if (game.phase === 'day') {
    elPhase.textContent = `${run.stopsCleared + 1}구간 낮 · 설원 간이역`;
    elSub.textContent = '노선 지도(M)로 다음 정거장 선택 · 정비·꾸미기(Tab) · 식구 인사(F)';
  } else if (game.phase === 'dawn') {
    elPhase.textContent = '여명 · 정거장 진입 중';
    elSub.textContent = '전투를 마치고 따뜻한 아침 햇살 속으로 들어갑니다';
  } else if (game.phase === 'boss') {
    elPhase.textContent = '얼음 호수 폐역 · 최종 보스전';
    elSub.textContent = '대기술 합동 타이밍(Space/우클릭) · 붉은 장판 슬라이드 회피 · 가슴 코어 약점 사격';
  } else {
    const todLabel = world.state.timeOfDay < 0.25 ? '낮 출발' : world.state.timeOfDay < 0.5 ? '황혼 주행' : '설원 야간 주행';
    elPhase.textContent = `${run.activeNode?.name || '설원 구간'} · ${todLabel}`;
    elSub.textContent = `남은 좀비 ${Math.max(0, game.waveTotal - game.waveKilled)}마리 · E 팀 시너지 · F 수리`;
  }

  // 구역 표시 (1번 객차 성소 / 2번 객차 옥상 / 2번 데크 / 보스 광장)
  if (insideCabin) {
    elZone.textContent = threatened ? '1번 객차 성소 · 식구들이 겁먹고 있어요!' : '1번 객차 성소 · 난로 옆 (체력·탄약 회복)';
    elZone.style.color = threatened ? '#ff9f6b' : '#ffd48a';
  } else if (game.phase === 'boss' && player.root.position.x > 4.4) {
    elZone.textContent = '얼음 호수 역 광장 · 영하 34°C';
    elZone.style.color = '#9bd4f2';
  } else if (player.root.position.y >= 2.8) {
    elZone.textContent = '2번 객차 옥상 저격 플랫폼 · 고지대 시야';
    elZone.style.color = '#ffd48a';
  } else if (isDay) {
    elZone.textContent = '2번 객차 전투 데크 · 영하 14°C';
    elZone.style.color = '#d8e6f2';
  } else {
    elZone.textContent = '2번 객차 전투 데크 · 영하 28°C';
    elZone.style.color = '#9bd4f2';
  }

  // 근접 상호작용 안내 ([F] 식구 인사 / 바리케이드 6개 / 기관차 수리)
  let interactText = '';
  if (activePlay && !isAnyModalOpen()) {
    const dFam = Math.hypot(
      player.root.position.x - family.familyPos.x,
      player.root.position.z - family.familyPos.z
    );
    if (dFam < 3.0 && insideCabin) {
      interactText = threatened ? '[F] 1번 객실 식구들 안심시키기' : '[F] 1번 객실 식구들에게 인사하기';
    } else {
      for (const b of world.barricades) {
        if (b.hp < b.maxHp && Math.hypot(player.root.position.x - b.x, player.root.position.z - b.z) < 3.6) {
          interactText = `[F] 바리케이드(${b.id}) 수리 (+45)`;
          break;
        }
      }
      if (!interactText && engineState.hp < engineState.maxHp && player.root.position.z < -4.2) {
        interactText = '[F] 기관차 엔진 수리 (+38)';
      }
    }
  }
  elInteractHint.textContent = interactText;
  elInteractHint.classList.toggle('on', !!interactText);

  const hud = player.getHudState();
  const comfort = family.getComfortState();
  const rescued = family.getRescuedMembers();

  elEngBar.style.width = `${(engineState.hp / engineState.maxHp) * 100}%`;
  elEngVal.textContent = `${Math.ceil(engineState.hp)} / ${engineState.maxHp}`;
  elHpBar.style.width = `${(hud.hp / hud.maxHp) * 100}%`;
  elHpVal.textContent = `${Math.ceil(hud.hp)} / ${hud.maxHp}`;
  elStaBar.style.width = `${(hud.stamina / hud.maxStamina) * 100}%`;
  elKitVal.textContent = `${hud.kits}`;
  elScrapVal.textContent = `${hud.scrap}`;
  elFamilyVal.textContent = `${rescued.length} / ${RESCUE_ROSTER.length}`;
  elBondVal.textContent = `${family.getBondLevel()}`;
  elComfortVal.textContent = `${comfort.score}`;
  elComfortTier.textContent = `${comfort.tier}단계`;

  const justTag = hud.justReloadShots > 0 ? ' (강화탄)' : '';
  elAmmoInfo.textContent = hud.reloading
    ? '재장전 중...'
    : `탄약 ${hud.ammo} / ${hud.maxAmmo}${justTag}`;

  elEHint.textContent = hud.eReady ? `E ${hud.eName} 준비` : `E ${hud.eName} ${hud.eCd.toFixed(1)}초`;
  elEHint.style.color = hud.eReady ? '#ffd48a' : '#c9bda9';

  const ultPct = hud.ultReady ? 100 : Math.floor(hud.ultGauge);
  elUltBar.style.width = `${ultPct}%`;
  elUltBar.style.background = hud.ultReady ? '#ffd48a' : '#9c8db5';
  elQHint.textContent = hud.ultReady ? `Q ${hud.weapon.qName} 발동 가능!` : `Q ${hud.weapon.qName} ${ultPct}%`;
  elQHint.style.color = hud.ultReady ? '#ffd48a' : '#c9bda9';
  elMasteryHint.textContent = `숙련도 ${hud.mastery.title} · Lv.${hud.weaponLevel}`;
  elMasteryHint.style.color = hud.mastery.color;

  // 저스트 리로드 골든 바
  elReloadWrap.classList.toggle('on', hud.reloading);
  if (hud.reloading) {
    const [wStart, wEnd] = hud.justReloadWindow;
    elReloadZone.style.left = `${wStart * 100}%`;
    elReloadZone.style.width = `${(wEnd - wStart) * 100}%`;
    elReloadNeedle.style.left = `${Math.min(100, hud.reloadProgress * 100)}%`;
  }

  // 낮 정차 노선 지도 CTA 표시
  elDayCtaWrap.classList.toggle('on', game.started && game.phase === 'day' && !isAnyModalOpen());

  // 보스 체력바
  elBossWrap.style.display = combat.boss.active ? 'flex' : 'none';
  if (combat.boss.active) {
    elBossBar.style.width = `${(combat.boss.hp / combat.boss.maxHp) * 100}%`;
    const debuffTags = [];
    if (combat.boss.markedTimer > 0) debuffTags.push('표식 +35%');
    if (combat.boss.scannedTimer > 0) debuffTags.push('약점 스캔');
    if (combat.boss.chillTimer > 0) debuffTags.push('한기 둔화');
    const tagStr = debuffTags.length > 0 ? ` [${debuffTags.join(' · ')}]` : '';
    elBossState.textContent =
      combat.boss.state === 'groggy'
        ? `그로기! 폭딜 타임 (${combat.boss.groggy.toFixed(1)}초)${tagStr}`
        : `체력 ${Math.ceil(combat.boss.hp)} / ${combat.boss.maxHp}${tagStr}`;
  }

  elCross.classList.toggle('hit', game.hitMarker > 0);
  elCross.classList.toggle('ads', hud.aiming);
  elHurtVignette.style.opacity = String(player.state.hurtFlash * 2.2);

  vfx3d.update(dt);
  postfx.render(rawDt);
}

requestAnimationFrame(loop);
