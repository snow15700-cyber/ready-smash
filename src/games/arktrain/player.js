import * as THREE from 'three';
import { sfx } from './sfx.js';
import {
  WEAPONS,
  buildWeaponMeshes,
  loadMastery,
  addMasteryXp,
  getMasteryGrade,
  UPGRADE_COSTS,
  getUpgradeInfo,
} from './weapons.js';

export { WEAPONS, UPGRADE_COSTS, getMasteryGrade };

const BASE_FOV = 62;
const SLIDE_FOV_BOOST = 10.0;
const EYE_HEIGHT = 1.56;
const SLIDE_EYE_DROP = -0.55;
const SLIDE_ROLL_RAD = 0.14;
const SLIDE_DURATION = 0.48;
const SLIDE_IFRAMES = 0.38;
const SLIDE_SPEED = 12.5;
const SLIDE_STAMINA = 24;
const DOUBLE_TAP_WINDOW = 0.28;
const JUMP_VELOCITY = 6.8;
const GRAVITY = -18.0;
// Quake/q1k3-style arcade FPS movement tuning
const WALK_SPEED = 6.8;
const AIM_SPEED = 3.8;
const GROUND_ACCEL = 44.0;
const GROUND_FRICTION = 11.5;
const AIR_ACCEL = 18.0;
const AIR_CONTROL = 6.5;
const AIR_FRICTION = 0.85;
const MAX_AIR_SPEED = 8.4;

// 1인칭 기본 / 조준(ADS) 뷰모델 오프셋
const FP_OFFSETS = {
  ar: { x: 0.28, y: -0.24, z: -0.46, rx: 0.02, ry: -0.04, rz: 0 },
  shotgun: { x: 0.3, y: -0.26, z: -0.46, rx: 0.03, ry: -0.05, rz: 0 },
  revolver: { x: 0.25, y: -0.22, z: -0.44, rx: 0.02, ry: -0.03, rz: 0 },
  sniper: { x: 0.3, y: -0.25, z: -0.48, rx: 0.015, ry: -0.04, rz: 0 },
};

const FP_AIM_OFFSETS = {
  ar: { x: 0.0, y: -0.155, z: -0.36, rx: 0, ry: 0, rz: 0 },
  shotgun: { x: 0.04, y: -0.17, z: -0.38, rx: 0.005, ry: -0.005, rz: 0 },
  revolver: { x: 0.0, y: -0.15, z: -0.38, rx: 0, ry: 0, rz: 0 },
  sniper: { x: 0.0, y: -0.165, z: -0.34, rx: 0, ry: 0, rz: 0 },
};

function defaultRunCardBuffs() {
  return {
    dmgMult: 1.0,
    reloadMult: 1.0,
    maxHpBonus: 0,
    slideReload: false,
    critBonus: 0,
    ammoBonus: 0,
    ultGainMult: 1.0,
    staminaRegenMult: 1.0,
    scrapMult: 1.0,
    justReloadBonus: 0,
    frostChain: false,
    partnerSync: false,
  };
}

export function createPlayer(scene, tex) {
  const root = new THREE.Group();
  root.position.set(0.0, 1.0, 2.2);
  scene.add(root);

  // === 1인칭 고정 뷰모델 (카메라 동기화 루트 — camera가 scene에 없어도 정상 렌더링) ===
  const fpRoot = new THREE.Group();
  fpRoot.visible = true;
  scene.add(fpRoot);

  const fpPivot = new THREE.Group();
  fpPivot.scale.setScalar(0.56);
  fpRoot.add(fpPivot);

  const fpHandMat = new THREE.MeshStandardMaterial({ color: 0x423023, roughness: 0.85 });
  const fpHand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), fpHandMat);
  fpHand.position.set(0, -0.045, 0.06);
  fpPivot.add(fpHand);

  const fpWeaponMeshes = buildWeaponMeshes(tex);
  for (const m of Object.values(fpWeaponMeshes)) {
    fpPivot.add(m);
  }

  // === 무기별 초기 상태 맵 ===
  const ammoByWeapon = {};
  const ultGaugeByWeapon = {};
  const weaponLevels = {};
  const eCdByWeapon = {};
  for (const w of WEAPONS) {
    ammoByWeapon[w.id] = w.ammo;
    ultGaugeByWeapon[w.id] = 0;
    weaponLevels[w.id] = 1;
    eCdByWeapon[w.id] = 0;
  }

  // === 플레이어 상태 ===
  const state = {
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    kits: 3,
    maxKits: 3,
    scrap: 20,
    weaponIdx: 0,
    viewMode: 'first', // 1인칭 고정 FPS
    yaw: 0, // 카메라 수평 각도 (0 = -Z 앞쪽)
    pitch: 0,
    atkCd: 0,
    qCd: 0,
    eCd: 0,
    eCdByWeapon,
    rmbCd: 0,
    swingAnim: 0,
    recoilKick: 0,
    skillAnim: 0,
    // 점프 & 수직 물리
    vy: 0,
    grounded: true,
    // 슬라이드/구르기 긴급 회피 (Space 더블탭)
    slideTimer: 0,
    rollTimer: 0, // 호환 별칭
    slideDir: new THREE.Vector3(0, 0, -1),
    rollDir: new THREE.Vector3(0, 0, -1),
    slideTiltDir: 1,
    iFrames: 0,
    // 조준 & 피격
    aiming: false,
    hurtFlash: 0,
    dead: false,
    // 탄약 & 저스트 리로드
    ammoByWeapon,
    reloading: false,
    reloadProgress: 0,
    reloadDuration: 0,
    reloadAttemptedJust: false,
    justReloadShots: 0,
    justReloadFlash: 0,
    // 필살 게이지 & 강화 & 영구 숙련도
    ultGaugeByWeapon,
    ultGauge: 0,
    weaponLevels,
    mastery: loadMastery(),
    // 팀 시너지 버프 (E 스킬 / 파트너 AI 연동)
    synergyBuffs: {
      flareTimer: 0, // 연사력/재장전 속도 +30%
      scanTimer: 0, // 약점 치명타 배율 +35%
      frostTimer: 0, // 빙결 충격탄 활성 표시
      markTimer: 0, // 단죄의 표식탄 활성 표시
    },
    // 객차 쾌적도 버프
    comfortBuffs: {
      maxHpBonus: 0,
      staminaRegenMult: 1,
      atkMult: 1,
      extraKits: 0,
      scrapMult: 1,
    },
    // 로그라이크 런 카드 버프
    runCards: [],
    runCardBuffs: defaultRunCardBuffs(),
  };

  let lastSpaceTime = -10;
  let eyeOffsetY = 0;
  let slideRoll = 0;
  let slideBlend = 0;
  let strafeRoll = 0;
  let walkPhase = 0;
  let landDip = 0;
  let landDipVel = 0;
  // Quake/q1k3-style horizontal velocity
  let velX = 0;
  let velZ = 0;
  // Dynamic FOV kick state (slide boost + shot recoil punch)
  let slideFovBoost = 0;
  let fovKick = 0;
  // 1st-person gun viewmodel look-sway state
  let prevYaw = 0;
  let prevPitch = 0;
  let pendingLookDx = 0;
  let pendingLookDy = 0;
  let hasManualLookDelta = false;
  let swayLagX = 0;
  let swayLagY = 0;
  let swayLagRoll = 0;
  // Damped spring recoil state (Z kickback + upward muzzle climb + roll)
  let recoilZ = 0;
  let recoilZVel = 0;
  let recoilPitch = 0;
  let recoilPitchVel = 0;
  let recoilRoll = 0;
  let recoilRollVel = 0;

  function addLookDelta(dx, dy) {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    pendingLookDx += dx;
    pendingLookDy += dy;
    hasManualLookDelta = true;
  }

  function currentWeapon() {
    return WEAPONS[state.weaponIdx] || WEAPONS[0];
  }

  function getMaxAmmo(weaponId = currentWeapon().id) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    const bonus = state.runCardBuffs.ammoBonus || 0;
    return Math.max(1, Math.round(w.ammo * (1 + bonus)));
  }

  function recomputeMaxHp() {
    const prevMaxHp = state.maxHp;
    const bonus = (state.comfortBuffs.maxHpBonus || 0) + (state.runCardBuffs.maxHpBonus || 0);
    state.maxHp = 100 + bonus;
    if (state.maxHp > prevMaxHp && !state.dead) {
      state.hp = Math.min(state.maxHp, state.hp + (state.maxHp - prevMaxHp));
    } else if (state.hp > state.maxHp) {
      state.hp = state.maxHp;
    }
  }

  function setWeapon(idx) {
    const safeIdx = Math.max(0, Math.min(WEAPONS.length - 1, idx | 0));
    state.weaponIdx = safeIdx;
    const w = WEAPONS[safeIdx];
    for (const [k, m] of Object.entries(fpWeaponMeshes)) m.visible = k === w.id;
    state.aiming = false;
    state.reloading = false;
    state.reloadProgress = 0;
    state.reloadAttemptedJust = false;
    state.justReloadShots = 0;
    state.ultGauge = state.ultGaugeByWeapon[w.id] || 0;
    state.eCd = state.eCdByWeapon[w.id] || 0;
  }
  setWeapon(0);

  // 1인칭 고정 FPS: 호환성 유지용 no-op
  function toggleViewMode() {
    state.viewMode = 'first';
    fpRoot.visible = !state.dead;
    return 'first';
  }

  function refillAmmoAll() {
    for (const w of WEAPONS) {
      state.ammoByWeapon[w.id] = getMaxAmmo(w.id);
    }
    state.reloading = false;
    state.reloadProgress = 0;
    state.reloadAttemptedJust = false;
  }

  function heal(amount) {
    if (state.dead || !amount || amount <= 0) return 0;
    const before = state.hp;
    state.hp = Math.min(state.maxHp, state.hp + amount);
    return Math.round(state.hp - before);
  }

  function reset() {
    recomputeMaxHp();
    state.hp = state.maxHp;
    state.stamina = state.maxStamina;
    state.kits = state.maxKits;
    state.dead = false;
    state.vy = 0;
    state.grounded = true;
    state.slideTimer = 0;
    state.rollTimer = 0;
    state.iFrames = 0;
    state.aiming = false;
    state.reloading = false;
    state.reloadProgress = 0;
    state.reloadAttemptedJust = false;
    state.justReloadShots = 0;
    state.recoilKick = 0;
    state.skillAnim = 0;
    state.eCd = 0;
    for (const w of WEAPONS) {
      state.ammoByWeapon[w.id] = getMaxAmmo(w.id);
      state.eCdByWeapon[w.id] = 0;
    }
    state.synergyBuffs.flareTimer = 0;
    state.synergyBuffs.scanTimer = 0;
    state.synergyBuffs.frostTimer = 0;
    state.synergyBuffs.markTimer = 0;
    eyeOffsetY = 0;
    slideRoll = 0;
    slideBlend = 0;
    strafeRoll = 0;
    landDip = 0;
    landDipVel = 0;
    velX = 0;
    velZ = 0;
    slideFovBoost = 0;
    fovKick = 0;
    prevYaw = state.yaw;
    prevPitch = 0;
    pendingLookDx = 0;
    pendingLookDy = 0;
    hasManualLookDelta = false;
    swayLagX = 0;
    swayLagY = 0;
    swayLagRoll = 0;
    recoilZ = 0;
    recoilZVel = 0;
    recoilPitch = 0;
    recoilPitchVel = 0;
    recoilRoll = 0;
    recoilRollVel = 0;
    lastSpaceTime = -10;
    state.pitch = 0;
    root.position.set(0.0, 1.0, 2.2);
    fpRoot.visible = true;
  }

  // === 탄약 & 저스트 리로드 ===
  function canFire() {
    if (state.dead || state.atkCd > 0 || state.reloading) return false;
    const w = currentWeapon();
    return (state.ammoByWeapon[w.id] || 0) > 0;
  }

  function getReloadSpeedMult() {
    const flareMult = state.synergyBuffs.flareTimer > 0 ? 1.3 : 1.0;
    const cardMult = state.runCardBuffs.reloadMult || 1.0;
    return flareMult * cardMult;
  }

  function getFireCooldown(weaponId = currentWeapon().id) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    let speedMult = state.synergyBuffs.flareTimer > 0 ? 1.3 : 1.0;
    const lvInfo = getUpgradeInfo(state.weaponLevels[w.id] || 1);
    if (w.id === 'ar' && lvInfo.evoUnlocked && state.justReloadShots > 0) {
      speedMult *= 1.25;
    }
    return w.cd / speedMult;
  }

  function getCritMultiplier(weaponId = currentWeapon().id) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    const scanBonus = state.synergyBuffs.scanTimer > 0 ? 0.35 : 0;
    const cardBonus = state.runCardBuffs.critBonus || 0;
    return (w.critMult || 1.6) + scanBonus + cardBonus;
  }

  function startReload() {
    const w = currentWeapon();
    if (state.dead) return 'not_applicable';
    // 이미 장전 중이면 R 재입력 = 저스트 리로드 시도!
    if (state.reloading) {
      return tryJustReload();
    }
    const maxA = getMaxAmmo(w.id);
    if ((state.ammoByWeapon[w.id] || 0) >= maxA) return 'full';
    state.reloading = true;
    state.reloadProgress = 0;
    state.reloadDuration = (w.reloadDur || w.reloadTime || 1.5) / getReloadSpeedMult();
    state.reloadAttemptedJust = false;
    state.aiming = false;
    sfx.reloadStart?.();
    return 'started';
  }

  function tryJustReload() {
    const w = currentWeapon();
    if (!state.reloading || state.reloadAttemptedJust) return 'invalid';
    state.reloadAttemptedJust = true;
    const [winStart, winEnd] = w.justReloadWindow || [0.45, 0.72];
    if (state.reloadProgress >= winStart && state.reloadProgress <= winEnd) {
      const maxA = getMaxAmmo(w.id);
      state.ammoByWeapon[w.id] = maxA;
      state.reloading = false;
      state.reloadProgress = 0;
      state.justReloadShots = maxA;
      state.justReloadFlash = 1.4;
      addUltGauge(w.justReloadGauge || 28, w.id);
      const res = addMasteryXp(w.id, 12);
      state.mastery = res.mastery;
      sfx.justReloadSuccess?.();
      return 'just_success';
    }
    state.reloadProgress = Math.max(0, state.reloadProgress - 0.14);
    return 'just_miss';
  }

  function consumeAmmo(count = 1) {
    const w = currentWeapon();
    if (state.reloading) return false;
    const cur = state.ammoByWeapon[w.id] || 0;
    if (cur < count) {
      startReload();
      return false;
    }
    state.ammoByWeapon[w.id] = Math.max(0, cur - count);
    if (state.justReloadShots > 0) {
      state.justReloadShots = Math.max(0, state.justReloadShots - 1);
    }
    triggerFireRecoil(w.id);
    return true;
  }

  function triggerFireRecoil(weaponId = currentWeapon().id) {
    const kickByGun = { ar: 0.48, shotgun: 1.05, revolver: 0.88, sniper: 1.2 };
    const fovPunchByGun = { ar: 1.6, revolver: 3.2, shotgun: 4.5, sniper: 5.0 };
    const zKickByGun = { ar: 0.055, revolver: 0.095, shotgun: 0.145, sniper: 0.155 };
    const pitchKickByGun = { ar: 0.13, revolver: 0.30, shotgun: 0.36, sniper: 0.42 };
    const rollKickByGun = { ar: 0.06, revolver: 0.14, shotgun: 0.18, sniper: 0.15 };

    const k = kickByGun[weaponId] || 0.65;
    const adsScale = state.aiming ? 0.58 : 1.0;

    state.recoilKick = Math.min(1.45, (state.recoilKick || 0) + k);
    state.swingAnim = Math.max(state.swingAnim, 0.16);

    // Snappy Z-kickback + upward muzzle climb + spring velocity impulse
    const zImp = (zKickByGun[weaponId] || 0.08) * adsScale;
    const pImp = (pitchKickByGun[weaponId] || 0.22) * adsScale;
    const rImp = (rollKickByGun[weaponId] || 0.1) * adsScale;

    recoilZ = Math.min(0.22, recoilZ + zImp * 0.65);
    recoilZVel += zImp * 9.5;
    recoilPitch = Math.min(0.55, recoilPitch + pImp * 0.6);
    recoilPitchVel += pImp * 10.5;
    recoilRollVel += (Math.random() < 0.5 ? -1 : 1) * rImp * 9.0;

    // Crisp recoil FOV punch (+2.5°..+5° on heavy shots)
    const fovPunch = (fovPunchByGun[weaponId] || 2.5) * (state.aiming ? 0.55 : 1.0);
    fovKick = Math.min(6.5, fovKick + fovPunch);
  }

  // === 병과 팀 시너지 스킬 (E) ===
  function applySynergyBuff(type, duration = 7.0) {
    if (type === 'flare') {
      state.synergyBuffs.flareTimer = Math.max(state.synergyBuffs.flareTimer, duration);
    } else if (type === 'scan') {
      state.synergyBuffs.scanTimer = Math.max(state.synergyBuffs.scanTimer, duration);
    } else if (type === 'frost') {
      state.synergyBuffs.frostTimer = Math.max(state.synergyBuffs.frostTimer, duration);
    } else if (type === 'mark') {
      state.synergyBuffs.markTimer = Math.max(state.synergyBuffs.markTimer, duration);
    }
  }

  function triggerClassSkill() {
    if (state.dead) return { ok: false, reason: 'dead' };
    const w = currentWeapon();
    const curCd = state.eCdByWeapon[w.id] || 0;
    if (curCd > 0) {
      return { ok: false, reason: 'cooldown', remaining: curCd, weapon: w };
    }
    const cd = w.eCd || 12;
    state.eCdByWeapon[w.id] = cd;
    state.eCd = cd;
    state.skillAnim = 0.35;

    if (w.eType === 'flare') {
      applySynergyBuff('flare', 7.0);
      sfx.synergyFlare?.();
    } else if (w.eType === 'scan') {
      applySynergyBuff('scan', 7.0);
      sfx.synergyScan?.();
    } else if (w.eType === 'frost') {
      applySynergyBuff('frost', 6.0);
      sfx.shotgun?.();
    } else if (w.eType === 'mark') {
      applySynergyBuff('mark', 6.5);
      sfx.revolver?.();
    }

    return {
      ok: true,
      weapon: w,
      type: w.eType,
      name: w.eName,
      cd,
    };
  }

  // === 필살 게이지 & 숙련도 & 강화 ===
  function addUltGauge(amount, weaponId = currentWeapon().id) {
    const mult = state.runCardBuffs.ultGainMult || 1.0;
    const prev = state.ultGaugeByWeapon[weaponId] || 0;
    const next = Math.max(0, Math.min(100, prev + amount * mult));
    state.ultGaugeByWeapon[weaponId] = next;
    if (weaponId === currentWeapon().id) {
      state.ultGauge = next;
    }
    return next;
  }

  function isUltReady(weaponId = currentWeapon().id) {
    return (state.ultGaugeByWeapon[weaponId] || 0) >= 100;
  }

  function getWeaponDamage(weaponId = currentWeapon().id, opts = {}) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    const lvInfo = getUpgradeInfo(state.weaponLevels[w.id] || 1);
    const masteryEntry = state.mastery[w.id] || { xp: 0 };
    const grade = getMasteryGrade(masteryEntry.xp);
    const comfortMult = state.comfortBuffs.atkMult || 1;
    const cardMult = state.runCardBuffs.dmgMult || 1;
    const justBase = (w.justReloadBonusDmg || 1.3) + (state.runCardBuffs.justReloadBonus || 0);
    const justMult = w.id === currentWeapon().id && state.justReloadShots > 0 ? justBase : 1.0;
    const ultBonus = opts.isUlt ? 1 + grade.ultBonus : 1.0;
    return Math.round(
      w.dmg * lvInfo.dmgMult * (1 + grade.dmgBonus) * comfortMult * cardMult * justMult * ultBonus
    );
  }

  function consumeUlt() {
    const w = currentWeapon();
    if (!isUltReady(w.id)) return null;
    state.ultGaugeByWeapon[w.id] = 0;
    state.ultGauge = 0;
    state.qCd = w.qCd;
    const mRes = addMasteryXp(w.id, 35, { ults: 1 });
    state.mastery = mRes.mastery;
    const lvInfo = getUpgradeInfo(state.weaponLevels[w.id] || 1);
    return {
      weapon: w,
      name: w.ultName,
      quote: w.ultQuote,
      theme: w.ultTheme,
      color: w.ultColorHex ?? 0x6ef3ff,
      colorCss: w.ultColor,
      dmg: getWeaponDamage(w.id, { isUlt: true }),
      evoUnlocked: lvInfo.evoUnlocked,
      masteryLeveledUp: mRes.leveledUp,
      masteryGrade: mRes.grade,
    };
  }

  function recordWeaponHit(weaponId = currentWeapon().id, opts = {}) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    const gaugeGain = opts.isCrit ? w.gaugePerCrit || 18 : w.gaugePerHit || 10;
    if (!opts.skipGauge) {
      addUltGauge(gaugeGain, w.id);
    }
    const xpGain = opts.isKill ? 14 : opts.isCrit ? 5 : 2;
    const res = addMasteryXp(w.id, xpGain, { kills: opts.isKill ? 1 : 0 });
    state.mastery = res.mastery;
    return res;
  }

  function upgradeWeapon(weaponId, scrapObj = state) {
    const w = WEAPONS.find((item) => item.id === weaponId);
    if (!w) return { ok: false, reason: 'unknown_weapon' };
    const curLv = state.weaponLevels[weaponId] || 1;
    const info = getUpgradeInfo(curLv);
    if (info.isMax) {
      return { ok: false, reason: 'max_level', weaponId, level: curLv };
    }
    const cost = info.nextCost;
    const holder = scrapObj && typeof scrapObj.scrap === 'number' ? scrapObj : state;
    if (holder.scrap < cost) {
      return { ok: false, reason: 'no_scrap', weaponId, level: curLv, cost, have: holder.scrap };
    }
    holder.scrap -= cost;
    const newLv = curLv + 1;
    state.weaponLevels[weaponId] = newLv;
    sfx.upgrade?.();
    return {
      ok: true,
      weaponId,
      level: newLv,
      cost,
      evoUnlocked: newLv >= 3,
      evo: newLv === 3 ? w.evoLv3 : null,
      info: getUpgradeInfo(newLv),
    };
  }

  function applyComfortBuffs(buffs = {}) {
    const prevMaxKits = state.maxKits;
    state.comfortBuffs = {
      maxHpBonus: Number(buffs.maxHpBonus) || 0,
      staminaRegenMult: Number(buffs.staminaRegenMult) || 1,
      atkMult: Number(buffs.atkMult) || 1,
      extraKits: Number(buffs.extraKits) || 0,
      scrapMult: Number(buffs.scrapMult) || 1,
    };
    recomputeMaxHp();
    state.maxKits = 3 + state.comfortBuffs.extraKits;
    if (state.maxKits > prevMaxKits) {
      state.kits = Math.min(state.maxKits, state.kits + (state.maxKits - prevMaxKits));
    }
  }

  function applyRunCards(cards = []) {
    const list = Array.isArray(cards) ? cards : [];
    state.runCards = list.slice();
    const buffs = defaultRunCardBuffs();

    for (const card of list) {
      const stat = card && typeof card === 'object' ? card.stat || card : null;
      if (!stat || typeof stat !== 'object') continue;

      if (typeof stat.dmgMult === 'number') {
        buffs.dmgMult *= stat.dmgMult > 0.5 ? stat.dmgMult : 1 + stat.dmgMult;
      }
      if (typeof stat.atkMult === 'number') {
        buffs.dmgMult *= stat.atkMult > 0.5 ? stat.atkMult : 1 + stat.atkMult;
      }
      if (typeof stat.dmgBonus === 'number') {
        buffs.dmgMult *= 1 + stat.dmgBonus;
      }
      if (typeof stat.reloadMult === 'number') {
        buffs.reloadMult *= stat.reloadMult > 0.5 ? stat.reloadMult : 1 + stat.reloadMult;
      }
      if (typeof stat.reloadSpeed === 'number') {
        buffs.reloadMult *= 1 + stat.reloadSpeed;
      }
      if (typeof stat.maxHpBonus === 'number') {
        buffs.maxHpBonus += stat.maxHpBonus;
      }
      if (stat.slideReload) {
        buffs.slideReload = true;
      }
      if (typeof stat.critBonus === 'number') {
        buffs.critBonus += stat.critBonus;
      }
      if (typeof stat.critMult === 'number') {
        buffs.critBonus += stat.critMult > 1 ? stat.critMult - 1 : stat.critMult;
      }
      if (typeof stat.ammoBonus === 'number') {
        buffs.ammoBonus += stat.ammoBonus;
      }
      if (typeof stat.magBonus === 'number') {
        buffs.ammoBonus += stat.magBonus;
      }
      if (typeof stat.ultGainMult === 'number') {
        buffs.ultGainMult *= stat.ultGainMult > 0.5 ? stat.ultGainMult : 1 + stat.ultGainMult;
      }
      if (typeof stat.gaugeMult === 'number') {
        buffs.ultGainMult *= stat.gaugeMult > 0.5 ? stat.gaugeMult : 1 + stat.gaugeMult;
      }
      if (typeof stat.staminaRegenMult === 'number') {
        buffs.staminaRegenMult *= stat.staminaRegenMult > 0.5 ? stat.staminaRegenMult : 1 + stat.staminaRegenMult;
      }
      if (typeof stat.scrapMult === 'number') {
        buffs.scrapMult *= stat.scrapMult > 0.5 ? stat.scrapMult : 1 + stat.scrapMult;
      }
      if (typeof stat.justReloadBonus === 'number') {
        buffs.justReloadBonus += stat.justReloadBonus;
      }
      if (stat.frostChain) {
        buffs.frostChain = true;
      }
      if (stat.partnerSync) {
        buffs.partnerSync = true;
      }
    }

    state.runCardBuffs = buffs;
    recomputeMaxHp();
    return { ...buffs };
  }

  // === 점프 (Space 1회) & 슬라이드/구르기 긴급 회피 (Space 0.28초 내 2회) ===
  function triggerSlideDodge(moveVec) {
    if (state.dead || state.slideTimer > 0 || state.stamina < SLIDE_STAMINA) return false;
    state.stamina -= SLIDE_STAMINA;
    state.slideTimer = SLIDE_DURATION;
    state.rollTimer = SLIDE_DURATION;
    state.iFrames = SLIDE_IFRAMES;
    state.aiming = false;

    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    if (moveVec && moveVec.lengthSq() > 0.01) {
      state.slideDir.set(moveVec.x, 0, moveVec.z).normalize();
    } else {
      state.slideDir.copy(fwd);
    }
    state.rollDir.copy(state.slideDir);

    // 슬라이드 방향에 따른 카메라 롤 기울기(±0.14 rad) 결정
    const sideDot = state.slideDir.dot(right);
    state.slideTiltDir = sideDot < -0.15 ? -1 : 1;

    // '슬라이드 즉시 장전' 런 카드 효과
    if (state.runCardBuffs.slideReload) {
      const w = currentWeapon();
      state.ammoByWeapon[w.id] = getMaxAmmo(w.id);
      state.reloading = false;
      state.reloadProgress = 0;
      state.reloadAttemptedJust = false;
    }

    if (typeof sfx.slide === 'function') {
      sfx.slide();
    } else {
      sfx.dodge?.();
    }
    return true;
  }

  function handleSpacePress(moveVec) {
    if (state.dead) return 'none';
    const now = performance.now() * 0.001;
    const delta = now - lastSpaceTime;

    if (delta <= DOUBLE_TAP_WINDOW && state.slideTimer <= 0 && state.stamina >= SLIDE_STAMINA) {
      lastSpaceTime = -10;
      if (triggerSlideDodge(moveVec)) {
        return 'slide';
      }
    }

    lastSpaceTime = now;
    if (state.grounded && state.slideTimer <= 0) {
      state.vy = JUMP_VELOCITY;
      state.grounded = false;
      sfx.jump?.();
      return 'jump';
    }
    return 'none';
  }

  // 호환성 유지: Shift 또는 타이밍 회피에서 직접 슬라이드 회피 호출 가능
  function tryDodge(moveVec) {
    return triggerSlideDodge(moveVec);
  }

  function tryHeal() {
    if (state.dead || state.kits <= 0 || state.hp >= state.maxHp) return false;
    state.kits--;
    state.hp = Math.min(state.maxHp, state.hp + 45);
    sfx.heal?.();
    return true;
  }

  function takeDamage(amount) {
    if (state.dead) return 'dead';
    if (state.iFrames > 0) return 'dodged';

    const finalDmg = Math.max(0, Math.round(amount));
    sfx.hurt?.();
    state.hp = Math.max(0, state.hp - finalDmg);
    state.hurtFlash = 0.32;
    if (state.hp <= 0) {
      state.dead = true;
      fpRoot.visible = false;
    }
    return 'hit';
  }

  function getMuzzleWorldPos(out = new THREE.Vector3()) {
    const w = currentWeapon();
    const mesh = fpWeaponMeshes[w.id];
    if (mesh && mesh.userData?.muzzleLocal) {
      out.copy(mesh.userData.muzzleLocal);
      mesh.localToWorld(out);
      return out;
    }
    return out.set(root.position.x, root.position.y + EYE_HEIGHT - 0.1, root.position.z);
  }

  function getHudState() {
    const w = currentWeapon();
    const lv = state.weaponLevels[w.id] || 1;
    const lvInfo = getUpgradeInfo(lv);
    const mEntry = state.mastery[w.id] || { xp: 0, kills: 0, ults: 0 };
    const grade = getMasteryGrade(mEntry.xp);
    const eCd = state.eCdByWeapon[w.id] || 0;
    return {
      viewMode: 'first',
      weapon: w,
      weaponIdx: state.weaponIdx,
      weaponLevel: lv,
      evoUnlocked: lvInfo.evoUnlocked,
      nextUpgradeCost: lvInfo.nextCost,
      ammo: state.ammoByWeapon[w.id] || 0,
      maxAmmo: getMaxAmmo(w.id),
      reloading: state.reloading,
      reloadProgress: state.reloadProgress,
      justReloadWindow: w.justReloadWindow || [0.45, 0.72],
      justReloadShots: state.justReloadShots,
      justReloadFlash: state.justReloadFlash,
      ultGauge: state.ultGauge,
      ultReady: isUltReady(w.id),
      ultName: w.ultName,
      eCd,
      eMaxCd: w.eCd || 12,
      eReady: eCd <= 0.001,
      eName: w.eName,
      synergyBuffs: { ...state.synergyBuffs },
      slideTimer: state.slideTimer,
      sliding: state.slideTimer > 0,
      grounded: state.grounded,
      aiming: state.aiming,
      mastery: {
        ...mEntry,
        ...grade,
      },
      effectiveDmg: getWeaponDamage(w.id),
      critMult: getCritMultiplier(w.id),
      comfortBuffs: { ...state.comfortBuffs },
      runCardBuffs: { ...state.runCardBuffs },
      runCards: state.runCards,
      hp: state.hp,
      maxHp: state.maxHp,
      stamina: state.stamina,
      maxStamina: state.maxStamina,
      kits: state.kits,
      maxKits: state.maxKits,
      scrap: state.scrap,
    };
  }

  function clampPosition(pos, worldState) {
    const bossMode = !!worldState?.bossMode;
    if (!bossMode) {
      // 확장된 2량 방주 기차 (1호차 안식처 객실 + 연결 브릿지 + 2호차 전투 데크 & 옥상)
      pos.x = THREE.MathUtils.clamp(pos.x, -3.8, 3.8);
      pos.z = THREE.MathUtils.clamp(pos.z, -7.6, 19.2);
    } else {
      // 보스전 정차: 2량 기차 + 경사로 + 얼음 호수 역 광장
      pos.x = THREE.MathUtils.clamp(pos.x, -4.2, 28.0);
      pos.z = THREE.MathUtils.clamp(pos.z, -16.0, 20.0);
      // 기관차 본체 충돌
      if (pos.x > -4.1 && pos.x < 4.1 && pos.z < -8.0) {
        pos.z = -8.0;
      }
    }
  }

  const _camTarget = new THREE.Vector3();
  const _lookAt = new THREE.Vector3();

  function update(dt, keys, world, camera, shakeAmt = 0) {
    state.atkCd = Math.max(0, state.atkCd - dt);
    state.qCd = Math.max(0, state.qCd - dt);
    state.rmbCd = Math.max(0, state.rmbCd - dt);
    state.iFrames = Math.max(0, state.iFrames - dt);
    state.hurtFlash = Math.max(0, state.hurtFlash - dt);
    state.swingAnim = Math.max(0, state.swingAnim - dt);
    state.recoilKick = Math.max(0, state.recoilKick - dt * 6.5);
    state.skillAnim = Math.max(0, state.skillAnim - dt);
    state.justReloadFlash = Math.max(0, state.justReloadFlash - dt);

    // 무기별 E 스킬 쿨다운 감소
    for (const w of WEAPONS) {
      if (state.eCdByWeapon[w.id] > 0) {
        state.eCdByWeapon[w.id] = Math.max(0, state.eCdByWeapon[w.id] - dt);
      }
    }
    const w = currentWeapon();
    state.eCd = state.eCdByWeapon[w.id] || 0;

    // 팀 시너지 버프 타이머 감소
    state.synergyBuffs.flareTimer = Math.max(0, state.synergyBuffs.flareTimer - dt);
    state.synergyBuffs.scanTimer = Math.max(0, state.synergyBuffs.scanTimer - dt);
    state.synergyBuffs.frostTimer = Math.max(0, state.synergyBuffs.frostTimer - dt);
    state.synergyBuffs.markTimer = Math.max(0, state.synergyBuffs.markTimer - dt);

    // 재장전 진행
    if (state.reloading) {
      const dur = Math.max(0.15, state.reloadDuration || w.reloadDur || w.reloadTime || 1.5);
      state.reloadProgress += dt / dur;
      if (state.reloadProgress >= 1.0) {
        state.ammoByWeapon[w.id] = getMaxAmmo(w.id);
        state.reloading = false;
        state.reloadProgress = 0;
        state.reloadAttemptedJust = false;
      }
    }

    // 스태미나 회복 (쾌적도 + 런 카드 버프 반영)
    if (state.slideTimer <= 0) {
      const regen =
        26 * (state.comfortBuffs.staminaRegenMult || 1) * (state.runCardBuffs.staminaRegenMult || 1);
      state.stamina = Math.min(state.maxStamina, state.stamina + regen * dt);
    }

    // 이동 방향 계산 (카메라 yaw 기준)
    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const move = new THREE.Vector3();
    if (!state.dead && keys) {
      if (keys.KeyW) move.add(fwd);
      if (keys.KeyS) move.sub(fwd);
      if (keys.KeyD) move.add(right);
      if (keys.KeyA) move.sub(right);
    }

    const isMoving = move.lengthSq() > 0.001;
    if (isMoving) move.normalize();

    // === Quake/q1k3-style ground acceleration + snappy friction + air control ===
    if (state.dead) {
      velX = 0;
      velZ = 0;
    } else if (state.slideTimer > 0) {
      state.slideTimer = Math.max(0, state.slideTimer - dt);
      state.rollTimer = state.slideTimer;
      const slideT = state.slideTimer / SLIDE_DURATION;
      const burstSpd = SLIDE_SPEED * (0.86 + 0.24 * slideT);
      velX = state.slideDir.x * burstSpd;
      velZ = state.slideDir.z * burstSpd;
    } else {
      const wishSpeed = state.aiming ? AIM_SPEED : WALK_SPEED;
      if (state.grounded) {
        // Snappy ground friction
        const curSpd = Math.hypot(velX, velZ);
        if (curSpd > 0.001) {
          const drop = Math.max(curSpd, 1.8) * GROUND_FRICTION * dt;
          const nextSpd = Math.max(0, curSpd - drop);
          const scale = nextSpd / curSpd;
          velX *= scale;
          velZ *= scale;
        }
        // Crisp ground acceleration
        if (isMoving) {
          const proj = velX * move.x + velZ * move.z;
          const addSpd = wishSpeed - proj;
          if (addSpd > 0) {
            const acc = Math.min(GROUND_ACCEL * dt * wishSpeed, addSpd);
            velX += acc * move.x;
            velZ += acc * move.z;
          }
        }
      } else {
        // Quake-style air control + minimal air drag
        const airDrag = Math.max(0, 1 - AIR_FRICTION * dt);
        velX *= airDrag;
        velZ *= airDrag;
        if (isMoving) {
          const airWish = Math.min(wishSpeed, 5.4);
          const proj = velX * move.x + velZ * move.z;
          const addSpd = airWish - proj;
          if (addSpd > 0) {
            const acc = Math.min(AIR_ACCEL * dt * airWish, addSpd);
            velX += acc * move.x;
            velZ += acc * move.z;
          }
          // Responsive mid-air steering toward wish direction (CPMA/Ultrakill feel)
          const curSpd = Math.hypot(velX, velZ);
          if (curSpd > 0.25) {
            const dot = (velX * move.x + velZ * move.z) / curSpd;
            if (dot > -0.25) {
              const steer = AIR_CONTROL * dt;
              velX += move.x * curSpd * steer;
              velZ += move.z * curSpd * steer;
              const newSpd = Math.hypot(velX, velZ);
              if (newSpd > 0.001) {
                const capSpd = Math.min(Math.max(curSpd, wishSpeed), MAX_AIR_SPEED);
                const s = Math.min(newSpd, capSpd) / newSpd;
                velX *= s;
                velZ *= s;
              }
            }
          }
        }
        const totalAir = Math.hypot(velX, velZ);
        if (totalAir > MAX_AIR_SPEED) {
          const s = MAX_AIR_SPEED / totalAir;
          velX *= s;
          velZ *= s;
        }
      }
    }

    const preX = root.position.x + velX * dt;
    const preZ = root.position.z + velZ * dt;
    root.position.x = preX;
    root.position.z = preZ;

    clampPosition(root.position, world?.state);
    if (Math.abs(root.position.x - preX) > 0.0001) velX = 0;
    if (Math.abs(root.position.z - preZ) > 0.0001) velZ = 0;

    const horizSpeed = Math.hypot(velX, velZ);

    // === 수직 중력 (-18 m/s²) + 계단·상자·2호차 옥상 부드러운 착지 ===
    const prevY = root.position.y;
    const wasGrounded = state.grounded;
    state.vy += GRAVITY * dt;
    root.position.y += state.vy * dt;

    const groundY =
      world && typeof world.getGroundY === 'function'
        ? world.getGroundY(root.position.x, root.position.z, prevY)
        : 1.0;

    if (root.position.y <= groundY + 0.02 && state.vy <= 0) {
      if (!wasGrounded && state.vy < -3.0) {
        const impact = Math.min(0.14, Math.abs(state.vy) * 0.015);
        landDip = Math.max(landDip, impact);
        landDipVel = Math.max(landDipVel, impact * 4.5);
      }
      root.position.y = groundY;
      state.vy = 0;
      state.grounded = true;
    } else if (wasGrounded && state.vy <= 0 && root.position.y > groundY && root.position.y - groundY <= 0.45) {
      // 계단/경사로 내려올 때 튕김 없이 부드럽게 밀착
      root.position.y += (groundY - root.position.y) * Math.min(1, dt * 22);
      state.vy = 0;
      state.grounded = true;
    } else if (root.position.y > groundY + 0.06) {
      state.grounded = false;
    }

    root.rotation.y = state.yaw;

    // === 1인칭 고정 FPS 카메라 (눈높이 1.56 / 슬라이드 시 -0.55 & ±0.14 rad 롤 틸트 + 미세 스트레이프 틸트) ===
    const sdt = Math.min(dt, 0.05);
    // Landing dip spring recovery
    landDipVel += (-140 * landDip - 18 * landDipVel) * sdt;
    landDip = Math.max(0, landDip + landDipVel * sdt);

    const targetEyeOff = state.slideTimer > 0 ? SLIDE_EYE_DROP : 0;
    eyeOffsetY += (targetEyeOff - eyeOffsetY) * Math.min(1, dt * 16);

    const targetSlideRoll = state.slideTimer > 0 ? SLIDE_ROLL_RAD * state.slideTiltDir : 0;
    slideRoll += (targetSlideRoll - slideRoll) * Math.min(1, dt * 14);

    const targetSlideBlend = state.slideTimer > 0 ? 1 : 0;
    slideBlend += (targetSlideBlend - slideBlend) * Math.min(1, dt * 16);

    const strafeVel = velX * right.x + velZ * right.z;
    const targetStrafeRoll =
      state.slideTimer <= 0 && !state.aiming
        ? THREE.MathUtils.clamp(-strafeVel / WALK_SPEED, -1, 1) * 0.016
        : 0;
    strafeRoll += (targetStrafeRoll - strafeRoll) * Math.min(1, dt * 12);

    const moveFactor =
      state.grounded && state.slideTimer <= 0 ? Math.min(1.25, horizSpeed / WALK_SPEED) : 0;
    if (moveFactor > 0.06) {
      walkPhase += dt * (state.aiming ? 7.2 : 11.2) * Math.max(0.55, moveFactor);
    }
    const bobY = moveFactor > 0.06 ? Math.sin(walkPhase * 2.0) * (state.aiming ? 0.01 : 0.028) * moveFactor : 0;

    _camTarget.set(
      root.position.x,
      root.position.y + EYE_HEIGHT + eyeOffsetY + bobY - landDip,
      root.position.z
    );
    if (shakeAmt > 0.001) {
      _camTarget.x += (Math.random() - 0.5) * shakeAmt * 0.55;
      _camTarget.y += (Math.random() - 0.5) * shakeAmt * 0.55;
    }
    camera.position.lerp(_camTarget, Math.min(1, dt * 32));

    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const cosP = Math.cos(state.pitch);
    const sinP = Math.sin(state.pitch);
    _lookAt.set(
      camera.position.x - sinY * cosP * 10,
      camera.position.y - sinP * 10,
      camera.position.z - cosY * cosP * 10
    );
    camera.lookAt(_lookAt);
    const totalCamRoll = slideRoll + strafeRoll;
    if (Math.abs(totalCamRoll) > 0.0004) {
      camera.rotateZ(totalCamRoll);
    }

    // === Dynamic FOV kick: ADS zoom + Slide-Dodge (+10°) + Heavy Shot Recoil Punch (+2.5°..+5°) ===
    const targetSlideFov = state.slideTimer > 0 ? SLIDE_FOV_BOOST : 0;
    slideFovBoost += (targetSlideFov - slideFovBoost) * Math.min(1, dt * (state.slideTimer > 0 ? 18 : 9));
    fovKick *= Math.exp(-dt * 12.5);
    if (fovKick < 0.01) fovKick = 0;

    const speedFov =
      !state.aiming && state.slideTimer <= 0 ? THREE.MathUtils.clamp((horizSpeed - 5.4) * 0.65, 0, 2.2) : 0;
    const baseFov = state.aiming ? (w.adsFov || (w.id === 'sniper' ? 42 : 50)) : BASE_FOV;
    const targetFov = baseFov + slideFovBoost + fovKick + speedFov;
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      const fovLerp = targetFov > camera.fov ? Math.min(1, dt * 22) : Math.min(1, dt * 14);
      camera.fov += (targetFov - camera.fov) * fovLerp;
      camera.updateProjectionMatrix();
    }

    // === 1인칭 총기 뷰모델: 마우스 룩 스웨이 + 8자 보행 흔들림 + 스프링 반동 + 슬라이드 틸트 ===
    fpRoot.visible = !state.dead;
    fpRoot.position.copy(camera.position);
    fpRoot.quaternion.copy(camera.quaternion);

    // Track mouse-look velocity (from explicit addLookDelta or automatically from yaw/pitch deltas)
    let lookDx;
    let lookDy;
    if (hasManualLookDelta) {
      lookDx = pendingLookDx;
      lookDy = pendingLookDy;
      pendingLookDx = 0;
      pendingLookDy = 0;
      hasManualLookDelta = false;
    } else {
      let dYaw = state.yaw - prevYaw;
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      lookDx = dYaw;
      lookDy = state.pitch - prevPitch;
    }
    prevYaw = state.yaw;
    prevPitch = state.pitch;

    const swayMult = state.aiming ? 0.22 : 1.0;
    const targetSwayX = THREE.MathUtils.clamp(lookDx * 0.55, -0.055, 0.055) * swayMult;
    const targetSwayY = THREE.MathUtils.clamp(-lookDy * 0.55, -0.045, 0.045) * swayMult;
    const targetSwayRoll = THREE.MathUtils.clamp(lookDx * 1.15, -0.14, 0.14) * swayMult;
    const swaySmooth = Math.min(1, dt * 14);
    swayLagX += (targetSwayX - swayLagX) * swaySmooth;
    swayLagY += (targetSwayY - swayLagY) * swaySmooth;
    swayLagRoll += (targetSwayRoll - swayLagRoll) * swaySmooth;

    // Damped spring recoil recovery (Z kickback + upward muzzle climb + subtle roll)
    const springK = 215;
    const springD = 22;
    recoilZVel += (-springK * recoilZ - springD * recoilZVel) * sdt;
    recoilZ = THREE.MathUtils.clamp(recoilZ + recoilZVel * sdt, -0.04, 0.24);

    recoilPitchVel += (-springK * recoilPitch - springD * recoilPitchVel) * sdt;
    recoilPitch = THREE.MathUtils.clamp(recoilPitch + recoilPitchVel * sdt, -0.08, 0.62);

    recoilRollVel += (-springK * recoilRoll - springD * recoilRollVel) * sdt;
    recoilRoll = THREE.MathUtils.clamp(recoilRoll + recoilRollVel * sdt, -0.25, 0.25);

    const baseOff =
      state.aiming && FP_AIM_OFFSETS[w.id] ? FP_AIM_OFFSETS[w.id] : FP_OFFSETS[w.id] || FP_OFFSETS.ar;

    // Crisp figure-8 walk bob (horizontal 1x, vertical 2x)
    const fig8X = moveFactor > 0.06 ? Math.sin(walkPhase) * 0.018 * moveFactor * swayMult : 0;
    const fig8Y = moveFactor > 0.06 ? Math.sin(walkPhase * 2.0) * 0.012 * moveFactor * swayMult : 0;
    const fig8Roll = moveFactor > 0.06 ? -Math.cos(walkPhase) * 0.022 * moveFactor * swayMult : 0;

    // Subtle airborne vertical float + strafe cant
    const airFloatY = !state.grounded ? THREE.MathUtils.clamp(-state.vy * 0.0045, -0.032, 0.032) * swayMult : 0;
    const strafeGunRoll = THREE.MathUtils.clamp(-strafeVel / WALK_SPEED, -1, 1) * 0.042 * swayMult;

    let tx = baseOff.x + fig8X + swayLagX;
    let ty = baseOff.y - fig8Y + swayLagY + airFloatY - landDip * 0.48;
    let tz = baseOff.z + recoilZ;
    let rx = baseOff.rx + recoilPitch - landDip * 0.35;
    let ry = baseOff.ry + swayLagX * 1.4;
    let rz = baseOff.rz + fig8Roll + swayLagRoll + strafeGunRoll + recoilRoll;

    // Fallback recoil kick if swingAnim was triggered externally
    if (state.swingAnim > 0 && recoilZ < 0.015) {
      const adsRecoil = state.aiming ? 0.6 : 1.0;
      const fallbackKick = (state.swingAnim / 0.16) * 0.65;
      tz += 0.06 * fallbackKick * adsRecoil;
      rx += 0.14 * fallbackKick * adsRecoil;
    }

    // Subtle tactical slide tilt
    if (slideBlend > 0.002) {
      tx -= 0.048 * slideBlend;
      ty -= 0.055 * slideBlend;
      tz += 0.028 * slideBlend;
      ry -= 0.08 * state.slideTiltDir * slideBlend;
      rz += 0.30 * state.slideTiltDir * slideBlend;
    }

    // E 스킬 시전 모션
    if (state.skillAnim > 0) {
      const sp = Math.sin((state.skillAnim / 0.35) * Math.PI);
      ty += 0.05 * sp;
      rx += 0.18 * sp;
    }

    // 재장전 틸트 모션
    if (state.reloading) {
      const tilt = Math.sin(state.reloadProgress * Math.PI);
      ty -= 0.18 * tilt;
      rx -= 0.55 * tilt;
      rz += 0.45 * tilt;
    }

    const lerpF = Math.min(1, dt * 24);
    fpPivot.position.x += (tx - fpPivot.position.x) * lerpF;
    fpPivot.position.y += (ty - fpPivot.position.y) * lerpF;
    fpPivot.position.z += (tz - fpPivot.position.z) * lerpF;
    fpPivot.rotation.x += (rx - fpPivot.rotation.x) * lerpF;
    fpPivot.rotation.y += (ry - fpPivot.rotation.y) * lerpF;
    fpPivot.rotation.z += (rz - fpPivot.rotation.z) * lerpF;

    return { move, forward: fwd };
  }

  return {
    root,
    state,
    fpRoot,
    fpPivot,
    setWeapon,
    toggleViewMode,
    reset,
    handleSpacePress,
    tryDodge,
    tryHeal,
    heal,
    takeDamage,
    canFire,
    consumeAmmo,
    refillAmmoAll,
    getMaxAmmo,
    getFireCooldown,
    getCritMultiplier,
    getMuzzleWorldPos,
    triggerFireRecoil,
    addLookDelta,
    startReload,
    tryJustReload,
    triggerClassSkill,
    applySynergyBuff,
    addUltGauge,
    isUltReady,
    consumeUlt,
    recordWeaponHit,
    getWeaponDamage,
    upgradeWeapon,
    applyComfortBuffs,
    applyRunCards,
    getHudState,
    update,
  };
}
