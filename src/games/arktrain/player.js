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

const FP_OFFSETS = {
  katana: { x: 0.34, y: -0.26, z: -0.54, rx: 0.22, ry: -0.18, rz: -0.16 },
  revolver: { x: 0.26, y: -0.22, z: -0.46, rx: 0.02, ry: -0.04, rz: 0 },
  hammer: { x: 0.38, y: -0.32, z: -0.56, rx: 0.18, ry: -0.22, rz: -0.12 },
  shotgun: { x: 0.28, y: -0.24, z: -0.46, rx: 0.03, ry: -0.05, rz: 0 },
};

const FP_AIM_OFFSETS = {
  revolver: { x: 0.06, y: -0.16, z: -0.4, rx: 0, ry: 0, rz: 0 },
  shotgun: { x: 0.12, y: -0.18, z: -0.42, rx: 0.01, ry: -0.01, rz: 0 },
};

export function createPlayer(scene, tex) {
  const root = new THREE.Group();
  root.position.set(0.6, 1.0, 2.5);
  scene.add(root);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // === 1-B 미니어처 생존자 (광장 둥근 아바타 + 방한 파카·털모자·고글·가죽 배낭) ===
  const parkaMat = new THREE.MeshStandardMaterial({ map: tex.parka, roughness: 0.88, metalness: 0.05 });
  const furMat = new THREE.MeshStandardMaterial({ color: 0xcabaa0, roughness: 0.95 });
  const knitMat = new THREE.MeshStandardMaterial({ map: tex.knit, roughness: 0.92 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb88b4a, metalness: 0.65, roughness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2e8da, roughness: 0.7 });
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x6ec5e8, metalness: 0.5, roughness: 0.2 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x423023, roughness: 0.85 });

  // 두꺼운 방한 파카 몸통 (둥근 아바타 실루엣 유지)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.48, 8, 12), parkaMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // 털 목도리 칼라
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.11, 8, 14), furMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.06;
  bodyPivot.add(collar);

  // 둥근 머리 + 뜨개질 털모자 + 방울
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), skinMat);
  head.position.y = 1.38;
  head.castShadow = true;
  bodyPivot.add(head);

  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    knitMat
  );
  beanie.position.y = 1.44;
  beanie.castShadow = true;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), knitMat);
  pom.position.set(0, 1.88, 0.04);
  bodyPivot.add(beanie, pom);

  // 황동 설원 고글 (이마 쪽)
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.045, 6, 16), leatherMat);
  goggleStrap.rotation.x = Math.PI / 2;
  goggleStrap.position.y = 1.46;
  for (const gx of [-0.14, 0.14]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 10), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(gx, 1.46, -0.39);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 10), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 1.46, -0.395);
    bodyPivot.add(rim, lens);
  }
  bodyPivot.add(goggleStrap);

  // 가죽 배낭 + 침낭 롤 (등 뒤에서 볼 때 1-B 디테일 핵심!)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.28), leatherMat);
  pack.position.set(0, 0.8, 0.45);
  pack.castShadow = true;
  const sleepRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 10), furMat);
  sleepRoll.rotation.z = Math.PI / 2;
  sleepRoll.position.set(0, 0.44, 0.48);
  bodyPivot.add(pack, sleepRoll);

  // 떠 있는 손 + 3인칭 무기 피벗 (기존 ready-smash hands 스타일!)
  const handPivot = new THREE.Group();
  handPivot.position.set(0.52, 0.92, -0.25);
  bodyPivot.add(handPivot);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), gloveMat);
  handPivot.add(rightHand);

  const weaponMeshes = buildWeaponMeshes(tex);
  for (const m of Object.values(weaponMeshes)) {
    handPivot.add(m);
  }

  // 3인칭 반투명 시야 확보용 머티리얼 목록 수집 (조준·근접 시 부드럽게 32%로 페이드)
  const fadeMatSet = new Set([
    parkaMat,
    furMat,
    knitMat,
    leatherMat,
    brassMat,
    skinMat,
    lensMat,
    gloveMat,
  ]);
  for (const group of Object.values(weaponMeshes)) {
    group.traverse((child) => {
      if (child.isMesh && child.material) {
        fadeMatSet.add(child.material);
      }
    });
  }
  const fadeMats = Array.from(fadeMatSet);
  let bodyOpacity = 1.0;

  // === 1인칭 뷰모델 (카메라 동기화 루트 — camera가 scene에 없어도 정상 렌더링) ===
  const fpRoot = new THREE.Group();
  fpRoot.visible = false;
  scene.add(fpRoot);

  const fpPivot = new THREE.Group();
  fpPivot.scale.setScalar(0.56);
  fpRoot.add(fpPivot);

  const fpHandMat = new THREE.MeshStandardMaterial({ color: 0x423023, roughness: 0.85 });
  const fpHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), fpHandMat);
  fpHand.position.set(0, -0.04, 0.06);
  fpPivot.add(fpHand);

  const fpWeaponMeshes = buildWeaponMeshes(tex);
  for (const m of Object.values(fpWeaponMeshes)) {
    fpPivot.add(m);
  }

  // 패링/가드 시각 링 (우클릭 시 캐릭터 앞에 황금/청색 원호 표시)
  const guardRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.76, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd470, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  guardRing.position.set(0, 1.05, -0.95);
  bodyPivot.add(guardRing);

  // 근접 휘두르기 호(Slash Arc) 이펙트
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 2.35, 18, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: 0xffd68a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.position.set(0, 1.0, -0.4);
  bodyPivot.add(slashArc);

  // === 무기별 초기 상태 맵 ===
  const ammoByWeapon = {};
  const ultGaugeByWeapon = {};
  const weaponLevels = {};
  for (const w of WEAPONS) {
    ammoByWeapon[w.id] = w.ammo;
    ultGaugeByWeapon[w.id] = 0;
    weaponLevels[w.id] = 1;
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
    viewMode: 'third', // 'third' | 'first'
    yaw: 0, // 카메라 수평 각도 (0 = -Z 앞쪽)
    pitch: 0.24,
    atkCd: 0,
    qCd: 0,
    rmbCd: 0,
    swingAnim: 0,
    swingCombo: 0,
    // 구르기 회피
    rollTimer: 0,
    rollDir: new THREE.Vector3(),
    iFrames: 0,
    // 패링 & 가드 & 조준
    parryTimer: 0,
    parryStacks: 0, // 발도도 번개 스택 (0..3)
    guarding: false,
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
    // 객차 쾌적도 버프
    comfortBuffs: {
      maxHpBonus: 0,
      staminaRegenMult: 1,
      atkMult: 1,
      extraKits: 0,
      scrapMult: 1,
    },
  };

  function currentWeapon() {
    return WEAPONS[state.weaponIdx] || WEAPONS[0];
  }

  function setWeapon(idx) {
    const safeIdx = Math.max(0, Math.min(WEAPONS.length - 1, idx | 0));
    state.weaponIdx = safeIdx;
    const w = WEAPONS[safeIdx];
    for (const [k, m] of Object.entries(weaponMeshes)) m.visible = k === w.id;
    for (const [k, m] of Object.entries(fpWeaponMeshes)) m.visible = k === w.id;
    state.guarding = false;
    state.aiming = false;
    state.parryTimer = 0;
    state.reloading = false;
    state.reloadProgress = 0;
    state.reloadAttemptedJust = false;
    state.justReloadShots = 0;
    state.ultGauge = state.ultGaugeByWeapon[w.id] || 0;
    slashArc.material.color.setHex(w.ultColor || 0xffd68a);
  }
  setWeapon(0);

  function toggleViewMode(explicitMode) {
    if (explicitMode === 'first' || explicitMode === 'third') {
      state.viewMode = explicitMode;
    } else {
      state.viewMode = state.viewMode === 'third' ? 'first' : 'third';
    }
    const isFirst = state.viewMode === 'first';
    bodyPivot.visible = !isFirst;
    fpRoot.visible = isFirst && !state.dead;
    if (isFirst) {
      // 1인칭 진입 시 불투명도 초기화
      bodyOpacity = 1.0;
      for (const m of fadeMats) {
        m.transparent = false;
        m.opacity = 1.0;
        m.depthWrite = true;
      }
    }
    return state.viewMode;
  }

  function reset() {
    state.hp = state.maxHp;
    state.stamina = state.maxStamina;
    state.kits = state.maxKits;
    state.dead = false;
    state.rollTimer = 0;
    state.iFrames = 0;
    state.parryTimer = 0;
    state.guarding = false;
    state.aiming = false;
    state.reloading = false;
    state.reloadProgress = 0;
    state.reloadAttemptedJust = false;
    state.justReloadShots = 0;
    for (const w of WEAPONS) {
      state.ammoByWeapon[w.id] = w.ammo;
    }
    root.position.set(0.6, 1.0, 2.5);
    bodyPivot.rotation.set(0, 0, 0);
    fpRoot.visible = state.viewMode === 'first';
  }

  // === 탄약 & 저스트 리로드 ===
  function canFire() {
    if (state.dead || state.atkCd > 0) return false;
    const w = currentWeapon();
    if (w.melee) return true;
    if (state.reloading) return false;
    return (state.ammoByWeapon[w.id] || 0) > 0;
  }

  function startReload() {
    const w = currentWeapon();
    if (state.dead || w.melee || !w.ammo) return 'not_applicable';
    // 이미 장전 중이면 R 재입력 = 저스트 리로드 시도!
    if (state.reloading) {
      return tryJustReload();
    }
    if ((state.ammoByWeapon[w.id] || 0) >= w.ammo) return 'full';
    state.reloading = true;
    state.reloadProgress = 0;
    state.reloadDuration = w.reloadTime || 1.3;
    state.reloadAttemptedJust = false;
    state.aiming = false;
    sfx.reloadStart?.();
    return 'started';
  }

  function tryJustReload() {
    const w = currentWeapon();
    if (!state.reloading || state.reloadAttemptedJust || w.melee) return 'invalid';
    state.reloadAttemptedJust = true;
    const [winStart, winEnd] = w.justReloadWindow || [0.45, 0.72];
    if (state.reloadProgress >= winStart && state.reloadProgress <= winEnd) {
      state.ammoByWeapon[w.id] = w.ammo;
      state.reloading = false;
      state.reloadProgress = 0;
      state.justReloadShots = w.ammo;
      state.justReloadFlash = 1.4;
      addUltGauge(w.justReloadGauge || 30, w.id);
      const res = addMasteryXp(w.id, 12);
      state.mastery = res.mastery;
      sfx.justReloadSuccess?.();
      return 'just_success';
    }
    // 타이밍 실패 시 약간의 지연
    state.reloadProgress = Math.max(0, state.reloadProgress - 0.14);
    return 'just_miss';
  }

  function consumeAmmo(count = 1) {
    const w = currentWeapon();
    if (w.melee) return true;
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
    return true;
  }

  // === 필살 게이지 & 숙련도 & 강화 ===
  function addUltGauge(amount, weaponId = currentWeapon().id) {
    const prev = state.ultGaugeByWeapon[weaponId] || 0;
    const next = Math.max(0, Math.min(100, prev + amount));
    state.ultGaugeByWeapon[weaponId] = next;
    if (weaponId === currentWeapon().id) {
      state.ultGauge = next;
    }
    return next;
  }

  function isUltReady(weaponId = currentWeapon().id) {
    if (weaponId === 'katana') {
      return state.parryStacks >= 3 || (state.ultGaugeByWeapon.katana || 0) >= 100;
    }
    return (state.ultGaugeByWeapon[weaponId] || 0) >= 100;
  }

  function getWeaponDamage(weaponId = currentWeapon().id, opts = {}) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    const lvInfo = getUpgradeInfo(state.weaponLevels[w.id] || 1);
    const masteryEntry = state.mastery[w.id] || { xp: 0 };
    const grade = getMasteryGrade(masteryEntry.xp);
    const comfortMult = state.comfortBuffs.atkMult || 1;
    const justMult =
      !w.melee && w.id === currentWeapon().id && state.justReloadShots > 0
        ? w.justReloadBonusDmg || 1.3
        : 1.0;
    const ultBonus = opts.isUlt ? 1 + grade.ultBonus : 1.0;
    return Math.round(w.dmg * lvInfo.dmgMult * (1 + grade.dmgBonus) * comfortMult * justMult * ultBonus);
  }

  function consumeUlt() {
    const w = currentWeapon();
    if (!isUltReady(w.id)) return null;
    state.ultGaugeByWeapon[w.id] = 0;
    state.ultGauge = 0;
    if (w.id === 'katana') state.parryStacks = 0;
    state.qCd = w.qCd;
    const mRes = addMasteryXp(w.id, 35, { ults: 1 });
    state.mastery = mRes.mastery;
    const lvInfo = getUpgradeInfo(state.weaponLevels[w.id] || 1);
    return {
      weapon: w,
      quote: w.ultQuote,
      theme: w.ultTheme,
      color: w.ultColor,
      dmg: getWeaponDamage(w.id, { isUlt: true }),
      evoUnlocked: lvInfo.evoUnlocked,
      masteryLeveledUp: mRes.leveledUp,
      masteryGrade: mRes.grade,
    };
  }

  function recordWeaponHit(weaponId = currentWeapon().id, opts = {}) {
    const w = WEAPONS.find((item) => item.id === weaponId) || currentWeapon();
    const gaugeGain = opts.isParry
      ? 34
      : opts.isCrit
      ? w.gaugePerCrit || 20
      : w.gaugePerHit || 14;
    if (!opts.skipGauge) {
      addUltGauge(gaugeGain, w.id);
    }
    const xpGain = opts.isKill ? 14 : opts.isParry ? 15 : opts.isCrit ? 5 : 2;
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
    const prevMaxHp = state.maxHp;
    const prevMaxKits = state.maxKits;
    state.comfortBuffs = {
      maxHpBonus: Number(buffs.maxHpBonus) || 0,
      staminaRegenMult: Number(buffs.staminaRegenMult) || 1,
      atkMult: Number(buffs.atkMult) || 1,
      extraKits: Number(buffs.extraKits) || 0,
      scrapMult: Number(buffs.scrapMult) || 1,
    };
    state.maxHp = 100 + state.comfortBuffs.maxHpBonus;
    if (state.maxHp > prevMaxHp && !state.dead) {
      state.hp = Math.min(state.maxHp, state.hp + (state.maxHp - prevMaxHp));
    } else if (state.hp > state.maxHp) {
      state.hp = state.maxHp;
    }
    state.maxKits = 3 + state.comfortBuffs.extraKits;
    if (state.maxKits > prevMaxKits) {
      state.kits = Math.min(state.maxKits, state.kits + (state.maxKits - prevMaxKits));
    }
  }

  function getHudState() {
    const w = currentWeapon();
    const lv = state.weaponLevels[w.id] || 1;
    const lvInfo = getUpgradeInfo(lv);
    const mEntry = state.mastery[w.id] || { xp: 0, kills: 0, ults: 0 };
    const grade = getMasteryGrade(mEntry.xp);
    return {
      viewMode: state.viewMode,
      weapon: w,
      weaponIdx: state.weaponIdx,
      weaponLevel: lv,
      evoUnlocked: lvInfo.evoUnlocked,
      nextUpgradeCost: lvInfo.nextCost,
      ammo: state.ammoByWeapon[w.id] || 0,
      maxAmmo: w.ammo,
      reloading: state.reloading,
      reloadProgress: state.reloadProgress,
      justReloadWindow: w.justReloadWindow || [0.45, 0.72],
      justReloadShots: state.justReloadShots,
      justReloadFlash: state.justReloadFlash,
      ultGauge: state.ultGauge,
      ultReady: isUltReady(w.id),
      parryStacks: state.parryStacks,
      mastery: {
        ...mEntry,
        ...grade,
      },
      effectiveDmg: getWeaponDamage(w.id),
      comfortBuffs: { ...state.comfortBuffs },
      hp: state.hp,
      maxHp: state.maxHp,
      stamina: state.stamina,
      maxStamina: state.maxStamina,
      kits: state.kits,
      maxKits: state.maxKits,
      scrap: state.scrap,
    };
  }

  // === 회피 · 회복 · 피격 ===
  function tryDodge(moveVec) {
    if (state.dead || state.rollTimer > 0 || state.stamina < 25) return false;
    state.stamina -= 25;
    state.rollTimer = 0.52;
    state.iFrames = 0.36;
    state.guarding = false;
    state.parryTimer = 0;
    if (moveVec && moveVec.lengthSq() > 0.01) {
      state.rollDir.copy(moveVec).normalize();
    } else {
      state.rollDir.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    }
    sfx.dodge();
    return true;
  }

  function tryHeal() {
    if (state.dead || state.kits <= 0 || state.hp >= state.maxHp) return false;
    state.kits--;
    state.hp = Math.min(state.maxHp, state.hp + 45);
    sfx.heal();
    return true;
  }

  function takeDamage(amount, isParryable = false, onParrySuccess = null) {
    if (state.dead) return 'dead';
    if (state.iFrames > 0) return 'dodged';

    // 1) 패링 성공!
    if (state.parryTimer > 0) {
      state.parryTimer = 0;
      state.iFrames = 0.45;
      state.stamina = Math.min(state.maxStamina, state.stamina + 30);
      const w = currentWeapon();
      if (w.id === 'katana') {
        state.parryStacks = Math.min(w.maxStacks || 3, state.parryStacks + 1);
        recordWeaponHit('katana', { isParry: true });
      }
      sfx.parrySuccess();
      if (onParrySuccess) onParrySuccess(isParryable, state.parryStacks);
      return 'parried';
    }

    // 2) 해머 철판 가드 (피해 75% 감소)
    let finalDmg = amount;
    if (state.guarding && state.stamina >= 10) {
      finalDmg = Math.round(amount * 0.25);
      state.stamina = Math.max(0, state.stamina - 14);
      sfx.hit(false);
    } else {
      sfx.hurt();
    }

    state.hp = Math.max(0, state.hp - finalDmg);
    state.hurtFlash = 0.32;
    if (state.hp <= 0) {
      state.dead = true;
      fpRoot.visible = false;
    }
    return state.guarding ? 'guarded' : 'hit';
  }

  function clampPosition(pos, worldState) {
    const bossMode = !!worldState?.bossMode;
    const carCount = Math.max(1, Number(worldState?.carCount) || 1);
    const maxDeckZ = 6.0 + (carCount - 1) * 10.5;
    if (!bossMode) {
      // 주행/정차 중: 기차 객차(아늑한 실내 + 오픈 데크) 이동 허용
      pos.x = THREE.MathUtils.clamp(pos.x, -2.75, 2.75);
      pos.z = THREE.MathUtils.clamp(pos.z, -5.0, maxDeckZ);
    } else {
      // 보스전 정차: 기차 데크 + 경사로 + 넓은 얼음 호수 역 광장 자유 이동!
      pos.x = THREE.MathUtils.clamp(pos.x, -4.0, 27.0);
      pos.z = THREE.MathUtils.clamp(pos.z, -15.5, Math.max(16.5, maxDeckZ));
      // 기관차 본체 충돌
      if (pos.x > -3.1 && pos.x < 3.1 && pos.z < -5.3) pos.z = -5.3;
    }
  }

  const _chestPos = new THREE.Vector3();
  const _camTarget = new THREE.Vector3();
  const _lookAt = new THREE.Vector3();

  function update(dt, keys, world, camera, shakeAmt) {
    state.atkCd = Math.max(0, state.atkCd - dt);
    state.qCd = Math.max(0, state.qCd - dt);
    state.rmbCd = Math.max(0, state.rmbCd - dt);
    state.iFrames = Math.max(0, state.iFrames - dt);
    state.parryTimer = Math.max(0, state.parryTimer - dt);
    state.hurtFlash = Math.max(0, state.hurtFlash - dt);
    state.swingAnim = Math.max(0, state.swingAnim - dt);
    state.justReloadFlash = Math.max(0, state.justReloadFlash - dt);

    // 재장전 진행
    if (state.reloading) {
      const w = currentWeapon();
      state.reloadProgress += dt / Math.max(0.1, state.reloadDuration || w.reloadTime || 1.3);
      if (state.reloadProgress >= 1.0) {
        state.ammoByWeapon[w.id] = w.ammo;
        state.reloading = false;
        state.reloadProgress = 0;
        state.reloadAttemptedJust = false;
      }
    }

    // 스태미나 회복 (쾌적도 버프 반영)
    if (state.rollTimer <= 0 && !state.guarding) {
      const regen = 26 * (state.comfortBuffs.staminaRegenMult || 1);
      state.stamina = Math.min(state.maxStamina, state.stamina + regen * dt);
    }

    // 이동 방향 계산 (카메라 yaw 기준)
    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
    const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
    const move = new THREE.Vector3();
    if (!state.dead) {
      if (keys.KeyW) move.add(fwd);
      if (keys.KeyS) move.sub(fwd);
      if (keys.KeyD) move.add(right);
      if (keys.KeyA) move.sub(right);
    }

    const isMoving = move.lengthSq() > 0.001;
    if (state.rollTimer > 0) {
      state.rollTimer -= dt;
      const rollSpeed = 10.2;
      root.position.addScaledVector(state.rollDir, rollSpeed * dt);
      const t = 1 - Math.max(0, state.rollTimer) / 0.52;
      bodyPivot.rotation.x = -t * Math.PI * 2;
      root.rotation.y = Math.atan2(-state.rollDir.x, -state.rollDir.z);
    } else {
      bodyPivot.rotation.x = 0;
      if (isMoving) {
        move.normalize();
        const spd = state.guarding || state.aiming ? 3.5 : 6.4;
        root.position.addScaledVector(move, spd * dt);
        bodyPivot.position.y = Math.abs(Math.sin(performance.now() * 0.013)) * 0.08;
      } else {
        bodyPivot.position.y = 0;
      }
      const diff = Math.atan2(Math.sin(state.yaw - root.rotation.y), Math.cos(state.yaw - root.rotation.y));
      root.rotation.y += diff * Math.min(1, dt * 16);
    }

    clampPosition(root.position, world.state);
    const targetY = world.getGroundY(root.position.x, root.position.z);
    root.position.y += (targetY - root.position.y) * Math.min(1, dt * 18);

    const w = currentWeapon();

    // 3인칭 무기 휘두르기 / 패링 / 가드 애니메이션
    if (state.swingAnim > 0) {
      const p = state.swingAnim / 0.24;
      const dir = state.swingCombo % 2 === 0 ? 1 : -1;
      handPivot.rotation.y = dir * (1.2 - p * 2.4);
      handPivot.rotation.x = -0.35 * Math.sin(p * Math.PI);
      slashArc.material.opacity = w.melee && state.viewMode === 'third' ? p * 0.72 : 0;
      slashArc.rotation.z = dir * (0.4 - p * 1.1);
    } else {
      handPivot.rotation.y *= Math.max(0, 1 - dt * 14);
      handPivot.rotation.x *= Math.max(0, 1 - dt * 14);
      slashArc.material.opacity = 0;
    }

    // 패링·가드 오라 링
    if (state.parryTimer > 0) {
      guardRing.material.color.setHex(0xc8a2ff);
      guardRing.material.opacity = 0.85;
      guardRing.scale.setScalar(1.0 + (0.28 - state.parryTimer) * 1.1);
    } else if (state.guarding) {
      guardRing.material.color.setHex(0xffb454);
      guardRing.material.opacity = 0.5;
      guardRing.scale.setScalar(1.0);
    } else {
      guardRing.material.opacity = 0;
    }

    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);

    if (state.viewMode === 'first') {
      // === 1인칭 시점 (눈높이 + 우측 전방 무기 뷰모델) ===
      bodyPivot.visible = false;
      fpRoot.visible = !state.dead;

      const bob = isMoving && state.rollTimer <= 0 ? Math.sin(performance.now() * 0.013) * 0.035 : 0;
      _camTarget.set(root.position.x, root.position.y + 1.48 + bob, root.position.z);
      if (shakeAmt > 0.001) {
        _camTarget.x += (Math.random() - 0.5) * shakeAmt * 0.6;
        _camTarget.y += (Math.random() - 0.5) * shakeAmt * 0.6;
      }
      camera.position.lerp(_camTarget, Math.min(1, dt * 28));

      const cosP = Math.cos(state.pitch);
      const sinP = Math.sin(state.pitch);
      _lookAt.set(
        camera.position.x - sinY * cosP * 10,
        camera.position.y - sinP * 10,
        camera.position.z - cosY * cosP * 10
      );
      camera.lookAt(_lookAt);

      // 1인칭 뷰모델을 카메라에 동기화 + 스윙/반동/장전/가드 모션
      fpRoot.position.copy(camera.position);
      fpRoot.quaternion.copy(camera.quaternion);

      const baseOff =
        state.aiming && FP_AIM_OFFSETS[w.id] ? FP_AIM_OFFSETS[w.id] : FP_OFFSETS[w.id] || FP_OFFSETS.revolver;
      const swayX = isMoving ? Math.cos(performance.now() * 0.0065) * 0.016 : 0;
      const swayY = isMoving ? Math.abs(Math.sin(performance.now() * 0.0065)) * 0.014 : 0;

      let tx = baseOff.x + swayX;
      let ty = baseOff.y - swayY;
      let tz = baseOff.z;
      let rx = baseOff.rx;
      let ry = baseOff.ry;
      let rz = baseOff.rz;

      if (state.swingAnim > 0) {
        const p = state.swingAnim / 0.24;
        if (w.melee) {
          const dir = state.swingCombo % 2 === 0 ? 1 : -1;
          tx -= dir * (0.28 * Math.sin(p * Math.PI));
          tz -= 0.14 * Math.sin(p * Math.PI);
          ry += dir * (1.1 - p * 2.1);
          rx -= 0.55 * Math.sin(p * Math.PI);
        } else {
          // 사격 반동 킥백
          tz += 0.11 * p;
          rx += 0.28 * p;
        }
      }
      if (state.reloading) {
        const tilt = Math.sin(state.reloadProgress * Math.PI);
        ty -= 0.16 * tilt;
        rx -= 0.55 * tilt;
        rz += 0.45 * tilt;
      } else if (state.parryTimer > 0 || state.guarding) {
        tx -= 0.18;
        ty += 0.06;
        rz += 0.65;
        ry += 0.35;
      }

      const lerpF = Math.min(1, dt * 18);
      fpPivot.position.x += (tx - fpPivot.position.x) * lerpF;
      fpPivot.position.y += (ty - fpPivot.position.y) * lerpF;
      fpPivot.position.z += (tz - fpPivot.position.z) * lerpF;
      fpPivot.rotation.x += (rx - fpPivot.rotation.x) * lerpF;
      fpPivot.rotation.y += (ry - fpPivot.rotation.y) * lerpF;
      fpPivot.rotation.z += (rz - fpPivot.rotation.z) * lerpF;
    } else {
      // === 3인칭 어깨 너머 카메라 + 시야 확보 반투명 캐릭터 페이드 ===
      bodyPivot.visible = true;
      fpRoot.visible = false;

      const dist = state.aiming ? 3.2 : 5.2;
      const shoulder = state.aiming ? 0.86 : 0.92;
      const height = state.aiming ? 1.82 : 2.32;

      _camTarget.set(
        root.position.x + sinY * dist + cosY * shoulder,
        root.position.y + height + Math.sin(state.pitch) * dist * 0.62,
        root.position.z + cosY * dist - sinY * shoulder
      );
      if (shakeAmt > 0.001) {
        _camTarget.x += (Math.random() - 0.5) * shakeAmt;
        _camTarget.y += (Math.random() - 0.5) * shakeAmt;
      }
      camera.position.lerp(_camTarget, Math.min(1, dt * 15));

      _lookAt.set(
        root.position.x - sinY * 8 + cosY * 0.42,
        root.position.y + 1.45 - Math.sin(state.pitch) * 4.5,
        root.position.z - cosY * 8 - sinY * 0.42
      );
      camera.lookAt(_lookAt);

      // 조준 중이거나 카메라가 가까울 때(dist < 4.4) 캐릭터를 부드럽게 ~32% 반투명 처리
      _chestPos.set(root.position.x, root.position.y + 1.15, root.position.z);
      const actualDist = camera.position.distanceTo(_chestPos);
      const wantFade = state.aiming || actualDist < 4.4;
      const targetOp = wantFade ? 0.32 : 1.0;
      bodyOpacity += (targetOp - bodyOpacity) * Math.min(1, dt * 12);

      const isTrans = bodyOpacity < 0.99;
      for (const m of fadeMats) {
        m.transparent = isTrans;
        m.opacity = isTrans ? bodyOpacity : 1.0;
        m.depthWrite = bodyOpacity > 0.72;
      }
    }

    return { move, forward: fwd };
  }

  return {
    root,
    state,
    setWeapon,
    toggleViewMode,
    reset,
    tryDodge,
    tryHeal,
    takeDamage,
    canFire,
    consumeAmmo,
    startReload,
    tryJustReload,
    addUltGauge,
    isUltReady,
    consumeUlt,
    recordWeaponHit,
    getWeaponDamage,
    upgradeWeapon,
    applyComfortBuffs,
    getHudState,
    update,
  };
}
