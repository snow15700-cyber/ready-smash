import * as THREE from 'three';

export const PARTNER_CLASSES = {
  ar: {
    id: 'ar',
    name: '돌격소총 · 화력 지원',
    shortName: '돌격 지원병',
    interval: 0.48,
    dmg: 16,
    range: 34,
    tracerColor: 0xffd26a,
    synergyType: 'fire_rate',
    synergyMsg: '화력 신호탄 투하! 연사력 업!',
    synergyColor: 0xffa83d,
    barrelLen: 0.72,
    barrelRadius: 0.042,
  },
  shotgun: {
    id: 'shotgun',
    name: '산탄총 · 빙결 엄호',
    shortName: '빙결 엄호병',
    interval: 0.76,
    dmg: 26,
    range: 22,
    tracerColor: 0x7ce8ff,
    synergyType: 'frost_burst',
    synergyMsg: '빙결탄 발사! 지금 쏘세요!',
    synergyColor: 0x70e4ff,
    barrelLen: 0.62,
    barrelRadius: 0.056,
  },
  sniper: {
    id: 'sniper',
    name: '저격총 · 약점 정찰',
    shortName: '정밀 저격병',
    interval: 0.88,
    dmg: 36,
    range: 46,
    tracerColor: 0xb69cff,
    synergyType: 'weakpoint_scan',
    synergyMsg: '보스 약점 스캔 완료!',
    synergyColor: 0x9b7aff,
    barrelLen: 1.02,
    barrelRadius: 0.036,
  },
  revolver: {
    id: 'revolver',
    name: '리볼버 · 집중 표식',
    shortName: '표식 사수',
    interval: 0.62,
    dmg: 24,
    range: 36,
    tracerColor: 0xffb357,
    synergyType: 'mark_target',
    synergyMsg: '표식 찍었어요! 집중 사격!',
    synergyColor: 0xffc857,
    barrelLen: 0.48,
    barrelRadius: 0.044,
  },
};

const COMPLEMENTARY_MAP = {
  revolver: 'ar',
  sniper: 'shotgun',
  ar: 'sniper',
  shotgun: 'revolver',
  katana: 'ar',
  hammer: 'sniper',
};

function makeGlowSprite(tex, color, scale, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: tex || null,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function shortestAngleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createPartnerBot(scene, tex, world) {
  const mesh = new THREE.Group();
  const initialZ = world?.state?.carCount >= 2 ? 11.2 : 3.6;
  mesh.position.set(-1.35, 1.0, initialZ);
  scene.add(mesh);

  const bodyPivot = new THREE.Group();
  mesh.add(bodyPivot);

  // === 1-B 미니어처 디오라마 생존자 파트너 (따뜻한 네이비/앰버 방한 파카, 고글, 배낭, 소총) ===
  const navyParkaMat = new THREE.MeshStandardMaterial({
    map: tex?.parka || null,
    color: 0x2a4569,
    roughness: 0.86,
    metalness: 0.06,
  });
  const amberTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe69b38,
    roughness: 0.78,
    metalness: 0.08,
  });
  const furMat = new THREE.MeshStandardMaterial({ color: 0xd8cab2, roughness: 0.94 });
  const knitMat = new THREE.MeshStandardMaterial({
    map: tex?.knit || null,
    color: 0xd4842f,
    roughness: 0.9,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x523520, roughness: 0.8 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc2934b, metalness: 0.65, roughness: 0.34 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7e3cf, roughness: 0.72 });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0xffe07d,
    emissive: 0xd98a1e,
    emissiveIntensity: 0.32,
    metalness: 0.45,
    roughness: 0.22,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x33261d, roughness: 0.88 });
  const gunBodyMat = new THREE.MeshStandardMaterial({ color: 0x343d47, metalness: 0.62, roughness: 0.36 });
  const gunWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.78 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1a1c });
  const antennaTipMat = new THREE.MeshBasicMaterial({ color: 0x7be8ff });

  // 부츠 2개 (걷기 애니메이션용 피벗)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.15, 0.28, 0);
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.24), bootMat);
  leftBoot.position.set(0, -0.14, 0.02);
  leftBoot.castShadow = true;
  leftLegPivot.add(leftBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.15, 0.28, 0);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.24), bootMat);
  rightBoot.position.set(0, -0.14, 0.02);
  rightBoot.castShadow = true;
  rightLegPivot.add(rightBoot);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // 두툼한 네이비 방한 파카 몸통 + 앰버 가슴 밴드
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.37, 0.44, 8, 12), navyParkaMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const chestStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.382, 0.382, 0.14, 12), amberTrimMat);
  chestStripe.position.y = 0.74;
  bodyPivot.add(chestStripe);

  // 어깨 패드 (앰버 포인트)
  for (const sx of [-0.36, 0.36]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), amberTrimMat);
    pad.position.set(sx, 0.94, 0);
    bodyPivot.add(pad);
  }

  // 따뜻한 털 목도리 칼라
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.1, 8, 14), furMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.03;
  bodyPivot.add(collar);

  // 둥근 머리 + 눈 + 주황 털모자 + 황동 고글
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), skinMat);
  head.position.y = 1.33;
  head.castShadow = true;
  bodyPivot.add(head);

  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
    eye.position.set(ex, 1.32, 0.32);
    bodyPivot.add(eye);
  }

  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
    knitMat
  );
  beanie.position.y = 1.39;
  beanie.castShadow = true;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), furMat);
  pom.position.set(0, 1.8, -0.04);
  bodyPivot.add(beanie, pom);

  // 황동 고글 (앞면 +z가 캐릭터 정면!)
  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.04, 6, 16), leatherMat);
  goggleStrap.rotation.x = Math.PI / 2;
  goggleStrap.position.y = 1.43;
  bodyPivot.add(goggleStrap);
  for (const gx of [-0.13, 0.13]) {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 10), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(gx, 1.43, 0.34);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 10), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 1.43, 0.345);
    bodyPivot.add(rim, lens);
  }

  // 등 뒤 가죽 배낭 + 침낭 롤 + 무전기 안테나 (등은 -z)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.25), leatherMat);
  pack.position.set(0, 0.78, -0.4);
  pack.castShadow = true;
  const sleepRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.54, 10), amberTrimMat);
  sleepRoll.rotation.z = Math.PI / 2;
  sleepRoll.position.set(0, 0.46, -0.42);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.62, 6), brassMat);
  antenna.position.set(0.18, 1.32, -0.42);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), antennaTipMat);
  antennaTip.position.set(0.18, 1.64, -0.42);
  bodyPivot.add(pack, sleepRoll, antenna, antennaTip);

  // 시너지 스킬 발동 시 빛나는 후광 스프라이트
  const synergyHalo = makeGlowSprite(tex?.glow, 0xffb84d, 2.2, 0.0);
  synergyHalo.position.set(0, 1.55, 0);
  bodyPivot.add(synergyHalo);

  // 오른팔 + 소지 총기 그룹 (+z 방향 조준)
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.38, 0.86, 0.16);
  bodyPivot.add(gunPivot);

  const rightGlove = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), leatherMat);
  rightGlove.position.set(0, -0.02, 0.1);
  gunPivot.add(rightGlove);

  const gunStock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.3), gunWoodMat);
  gunStock.position.set(0, 0.0, 0.06);
  const gunReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.38), gunBodyMat);
  gunReceiver.position.set(0, 0.03, 0.32);
  gunReceiver.castShadow = true;
  const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.72, 8), gunBodyMat);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(0, 0.04, 0.68);
  const muzzleFlash = makeGlowSprite(tex?.glow, 0xffe08a, 0.9, 0.0);
  muzzleFlash.position.set(0, 0.04, 1.06);
  gunPivot.add(gunStock, gunReceiver, gunBarrel, muzzleFlash);

  // 왼팔 (총신 지지)
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.28, 4, 6), navyParkaMat);
  leftArm.position.set(-0.28, 0.82, 0.24);
  leftArm.rotation.x = Math.PI * 0.35;
  leftArm.rotation.z = -0.35;
  bodyPivot.add(leftArm);

  // === 상태 ===
  const state = {
    name: '파트너 · 민준',
    weaponId: 'ar',
    className: PARTNER_CLASSES.ar.name,
    shortName: PARTNER_CLASSES.ar.shortName,
    synergyType: PARTNER_CLASSES.ar.synergyType,
    synergyCooldown: 16.0,
    synergyTimer: 6.5,
    shootTimer: 0.55,
    calloutTimer: 2.0,
    patrolTimer: 0,
    muzzleFlash: 0,
    recoil: 0,
    synergyFlash: 0,
    moving: false,
    animTime: 0,
    shotsFired: 0,
    targetPos: new THREE.Vector3(-1.35, 1.0, initialZ),
  };

  let activeClass = PARTNER_CLASSES.ar;

  function applyClassVisuals(cls) {
    const scaleZ = cls.barrelLen / 0.72;
    const scaleR = cls.barrelRadius / 0.042;
    gunBarrel.scale.set(scaleR, scaleZ, scaleR);
    gunBarrel.position.z = 0.48 + cls.barrelLen * 0.34;
    muzzleFlash.position.z = 0.56 + cls.barrelLen * 0.68;
    muzzleFlash.material.color.setHex(cls.tracerColor);
    synergyHalo.material.color.setHex(cls.synergyColor);
    antennaTipMat.color.setHex(cls.synergyColor);
  }

  /**
   * Auto-picks a complementary class based on the player's current weapon ID.
   */
  function setComplementaryClass(playerWeaponId) {
    const pickedId = COMPLEMENTARY_MAP[playerWeaponId] || 'ar';
    activeClass = PARTNER_CLASSES[pickedId] || PARTNER_CLASSES.ar;
    state.weaponId = activeClass.id;
    state.className = activeClass.name;
    state.shortName = activeClass.shortName;
    state.synergyType = activeClass.synergyType;
    applyClassVisuals(activeClass);
    return activeClass;
  }

  function reset() {
    const hasCar2 = (world?.state?.carCount || 1) >= 2;
    const startZ = hasCar2 ? 11.2 : 3.6;
    const startY = world?.getGroundY ? world.getGroundY(-1.35, startZ) : 1.0;
    mesh.position.set(-1.35, startY, startZ);
    mesh.rotation.y = 0;
    state.targetPos.set(-1.35, startY, startZ);
    state.synergyTimer = 6.5;
    state.shootTimer = 0.55;
    state.calloutTimer = 2.0;
    state.patrolTimer = 0;
    state.muzzleFlash = 0;
    state.recoil = 0;
    state.synergyFlash = 0;
    state.moving = false;
    state.shotsFired = 0;
    muzzleFlash.material.opacity = 0;
    synergyHalo.material.opacity = 0;
  }

  const _muzzleWorld = new THREE.Vector3();
  const _targetAimPos = new THREE.Vector3();
  const _desiredPos = new THREE.Vector3();

  function pickCombatTarget(zombies, boss, bossGroup) {
    let bestZombie = null;
    let bestDistSq = activeClass.range * activeClass.range;

    if (Array.isArray(zombies)) {
      for (const z of zombies) {
        if (!z || z.hp <= 0 || !z.mesh) continue;
        const dx = z.mesh.position.x - mesh.position.x;
        const dz = z.mesh.position.z - mesh.position.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestZombie = z;
        }
      }
    }

    if (bestZombie) {
      _targetAimPos.set(
        bestZombie.mesh.position.x,
        bestZombie.mesh.position.y + 1.25,
        bestZombie.mesh.position.z
      );
      return { kind: 'zombie', target: bestZombie, aimPos: _targetAimPos };
    }

    if (boss && boss.active && boss.hp > 0 && bossGroup) {
      const dx = bossGroup.position.x - mesh.position.x;
      const dz = bossGroup.position.z - mesh.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= (activeClass.range + 10) * (activeClass.range + 10)) {
        _targetAimPos.set(
          bossGroup.position.x,
          bossGroup.position.y + 2.25,
          bossGroup.position.z
        );
        return { kind: 'boss', target: boss, aimPos: _targetAimPos };
      }
    }

    return null;
  }

  function update(dt, ctx = {}) {
    if (!dt || dt <= 0) return;
    const clampedDt = Math.min(dt, 0.1);
    state.animTime += clampedDt;

    const w = ctx.world || world;
    const isBossMode = Boolean(ctx.bossMode || w?.state?.bossMode);
    const isDay = Boolean(ctx.isDay ?? w?.state?.isDay);
    const hasCar2 = (w?.state?.carCount || 1) >= 2;
    const playerPos = ctx.player?.root?.position || null;

    // 1. 이동 목표 지점 계산 (Car 2 전투 데크 순찰 또는 보스 광장 동행)
    state.patrolTimer -= clampedDt;
    if (isBossMode) {
      // 보스 광장에서 플레이어 측면 3.4m 거리를 유지하며 엄호 기동
      const anchorX = playerPos ? clamp(playerPos.x, 7.2, 21.5) : 11.5;
      const anchorZ = playerPos ? clamp(playerPos.z, -9.5, 10.5) : 1.0;
      const orbitAngle = state.animTime * 0.42;
      let tx = anchorX + Math.cos(orbitAngle) * 3.4;
      let tz = anchorZ + Math.sin(orbitAngle) * 3.4;

      // 보스와 너무 가까우면 안전 거리 확보
      if (ctx.boss?.active && ctx.bossGroup) {
        const bdx = tx - ctx.bossGroup.position.x;
        const bdz = tz - ctx.bossGroup.position.z;
        const bd = Math.hypot(bdx, bdz);
        if (bd < 6.0 && bd > 0.01) {
          tx = ctx.bossGroup.position.x + (bdx / bd) * 6.4;
          tz = ctx.bossGroup.position.z + (bdz / bd) * 6.4;
        }
      }
      _desiredPos.set(clamp(tx, 6.8, 22.0), 0.15, clamp(tz, -10.5, 11.0));
    } else {
      // 열차 주행/방어 모드: 2번 객차 전투 데크(또는 1번 후방 데크)를 순찰
      const minZ = hasCar2 ? 8.4 : 1.6;
      const maxZ = hasCar2 ? 16.0 : 5.5;
      if (state.patrolTimer <= 0) {
        state.patrolTimer = isDay ? 3.2 + Math.random() * 2.0 : 1.8 + Math.random() * 1.4;
        const px = (Math.random() - 0.5) * 4.0;
        const pz = minZ + Math.random() * (maxZ - minZ);
        state.targetPos.set(clamp(px, -2.15, 2.15), 1.0, pz);
      }
      _desiredPos.set(
        clamp(state.targetPos.x, -2.15, 2.15),
        1.0,
        clamp(state.targetPos.z, minZ, maxZ)
      );
    }

    const moveDx = _desiredPos.x - mesh.position.x;
    const moveDz = _desiredPos.z - mesh.position.z;
    const moveDist = Math.hypot(moveDx, moveDz);
    const moveSpeed = isBossMode ? 5.2 : 3.2;

    if (moveDist > 0.18) {
      const step = Math.min(moveDist, moveSpeed * clampedDt);
      mesh.position.x += (moveDx / moveDist) * step;
      mesh.position.z += (moveDz / moveDist) * step;
      state.moving = true;
    } else {
      state.moving = false;
    }

    const groundY = w?.getGroundY ? w.getGroundY(mesh.position.x, mesh.position.z) : isBossMode ? 0.15 : 1.0;
    const trainBob = !isBossMode && w?.trainGroup ? w.trainGroup.position.y : 0;
    mesh.position.y = groundY + trainBob;

    // 2. 타겟 탐색 · 조준 · 사격
    const combatTarget = pickCombatTarget(ctx.zombies, ctx.boss, ctx.bossGroup);
    const inCombat = !isDay && Boolean(combatTarget);

    if (combatTarget) {
      const aimDx = combatTarget.aimPos.x - mesh.position.x;
      const aimDz = combatTarget.aimPos.z - mesh.position.z;
      const targetYaw = Math.atan2(aimDx, aimDz);
      mesh.rotation.y += shortestAngleDiff(mesh.rotation.y, targetYaw) * Math.min(1, clampedDt * 12);
    } else if (state.moving) {
      const walkYaw = Math.atan2(moveDx, moveDz);
      mesh.rotation.y += shortestAngleDiff(mesh.rotation.y, walkYaw) * Math.min(1, clampedDt * 8);
    }

    state.shootTimer -= clampedDt;
    if (inCombat && state.shootTimer <= 0) {
      // 0.45..0.90s 범위 내 클래스별 사격 간격 (미세 리듬 변화)
      const jitter = 0.94 + Math.random() * 0.12;
      state.shootTimer = clamp(activeClass.interval * jitter, 0.45, 0.9);
      state.muzzleFlash = 0.085;
      state.recoil = 1.0;
      state.shotsFired += 1;

      muzzleFlash.getWorldPosition(_muzzleWorld);
      if (typeof ctx.onShoot === 'function') {
        ctx.onShoot(
          _muzzleWorld.clone(),
          combatTarget.aimPos.clone(),
          combatTarget.target,
          activeClass.dmg,
          activeClass.tracerColor
        );
      }
    }

    // 3. 클래스 팀 시너지 스킬 (~16초 주기)
    state.synergyTimer -= clampedDt;
    if (inCombat && state.synergyTimer <= 0) {
      state.synergyTimer = state.synergyCooldown;
      state.synergyFlash = 1.35;
      if (typeof ctx.onSynergy === 'function') {
        ctx.onSynergy(activeClass.synergyType, activeClass.synergyMsg);
      }
    }

    // 4. 협동 콜아웃 (7초 쿨다운 스로틀)
    state.calloutTimer -= clampedDt;
    if (state.calloutTimer <= 0 && typeof ctx.onCallout === 'function') {
      let callout = null;

      if (ctx.boss?.active && (ctx.boss.state === 'groggy' || ctx.boss.groggy > 0)) {
        callout = '지금이에요! 약점 집중 사격!';
      } else if (
        ctx.player?.state &&
        ctx.player.state.hp > 0 &&
        ctx.player.state.hp / (ctx.player.state.maxHp || 100) <= 0.35
      ) {
        callout = '체력 위험해요! 1번 객실 식구들한테 가서 치료하세요!';
      } else if (Array.isArray(w?.barricades)) {
        const breached = w.barricades.some((b) => b && b.hp <= b.maxHp * 0.35);
        if (breached) {
          callout = '바리케이드가 뚫리고 있어요!';
        }
      }

      if (callout) {
        ctx.onCallout(callout);
        state.calloutTimer = 7.0;
      }
    }

    // 5. 걷기 · 반동 · 섬광 애니메이션
    if (state.moving) {
      const swing = Math.sin(state.animTime * 11) * 0.42;
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      bodyPivot.position.y = Math.abs(Math.sin(state.animTime * 11)) * 0.055;
    } else {
      leftLegPivot.rotation.x *= 0.85;
      rightLegPivot.rotation.x *= 0.85;
      bodyPivot.position.y = Math.sin(state.animTime * 2.8) * 0.02;
    }

    if (state.recoil > 0) {
      state.recoil = Math.max(0, state.recoil - clampedDt * 8.5);
    }
    gunPivot.position.z = 0.16 - state.recoil * 0.08;
    gunPivot.rotation.x = -state.recoil * 0.14;

    if (state.muzzleFlash > 0) {
      state.muzzleFlash = Math.max(0, state.muzzleFlash - clampedDt);
      muzzleFlash.material.opacity = clamp(state.muzzleFlash / 0.085, 0, 1);
      const s = 0.75 + muzzleFlash.material.opacity * 0.55;
      muzzleFlash.scale.set(s, s, 1);
    } else {
      muzzleFlash.material.opacity = 0;
    }

    if (state.synergyFlash > 0) {
      state.synergyFlash = Math.max(0, state.synergyFlash - clampedDt);
      const t = clamp(state.synergyFlash / 1.35, 0, 1);
      synergyHalo.material.opacity = t * 0.85;
      const hs = 1.6 + (1 - t) * 2.2;
      synergyHalo.scale.set(hs, hs, 1);
    } else {
      synergyHalo.material.opacity = 0;
    }
  }

  // 기본 클래스 비주얼 초기화
  applyClassVisuals(activeClass);

  return {
    mesh,
    state,
    setComplementaryClass,
    reset,
    update,
  };
}
