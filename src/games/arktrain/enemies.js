import * as THREE from 'three';
import { sfx } from './sfx.js';

export function createCombatWorld(scene, tex, world) {
  const zombies = [];
  const vfxList = [];

  // 공용 재질 (드로우콜·메모리 절약)
  const zSkinMat = new THREE.MeshStandardMaterial({ color: 0x6f8494, roughness: 0.9 });
  const zCoatMat = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.92 });
  const zEyeMat = new THREE.MeshBasicMaterial({ color: 0xbaf6ff });
  const zBruteMat = new THREE.MeshStandardMaterial({ color: 0x4b5c6e, roughness: 0.78, metalness: 0.25 });
  const zFrozenMat = new THREE.MeshStandardMaterial({
    color: 0x7be6ff,
    emissive: 0x267ea8,
    emissiveIntensity: 0.48,
    roughness: 0.22,
    metalness: 0.18,
  });
  const zMarkedMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xb87414,
    emissiveIntensity: 0.46,
    roughness: 0.55,
    metalness: 0.18,
  });
  const zScannedMat = new THREE.MeshStandardMaterial({
    color: 0x8be4ff,
    emissive: 0x6c42d9,
    emissiveIntensity: 0.52,
    roughness: 0.42,
    metalness: 0.22,
  });

  let soloThreatCd = 9.5;

  // === 경량 VFX 도우미 ===
  function spawnTracer(from, to, color = 0xffcf70, dur = 0.09) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    vfxList.push({ mesh: line, age: 0, dur, type: 'line' });
  }

  function spawnRing(pos, maxR, color = 0xffb84d, dur = 0.32) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.55, 24),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.14, pos.z);
    scene.add(mesh);
    vfxList.push({ mesh, age: 0, dur, maxR, type: 'ring' });
  }

  function spawnSparks(pos, color = 0xffb347, count = 6) {
    const geo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
      m.position.copy(pos);
      scene.add(m);
      vfxList.push({
        mesh: m,
        age: 0,
        dur: 0.26 + Math.random() * 0.16,
        vel: new THREE.Vector3((Math.random() - 0.5) * 7, 2.5 + Math.random() * 4, (Math.random() - 0.5) * 7),
        type: 'spark',
      });
    }
  }

  function refreshZombieVisual(z) {
    const mode =
      z.freezeTimer > 0
        ? 'frozen'
        : z.markedTimer > 0
        ? 'marked'
        : z.scannedTimer > 0
        ? 'scanned'
        : 'normal';
    if (z.visualMode === mode) return;
    z.visualMode = mode;
    z.isFrozenVisual = mode === 'frozen';

    if (mode === 'frozen') {
      z.parts.torso.material = zFrozenMat;
      z.parts.head.material = zFrozenMat;
      z.parts.armL.material = zFrozenMat;
      z.parts.armR.material = zFrozenMat;
    } else if (mode === 'marked') {
      z.parts.torso.material = zMarkedMat;
      z.parts.head.material = zMarkedMat;
      z.parts.armL.material = zMarkedMat;
      z.parts.armR.material = zMarkedMat;
    } else if (mode === 'scanned') {
      z.parts.torso.material = zScannedMat;
      z.parts.head.material = zScannedMat;
      z.parts.armL.material = zScannedMat;
      z.parts.armR.material = zScannedMat;
    } else {
      z.parts.torso.material = z.kind === 'brute' ? zBruteMat : zCoatMat;
      z.parts.head.material = zSkinMat;
      z.parts.armL.material = zSkinMat;
      z.parts.armR.material = zSkinMat;
    }
  }

  function pickClosestBarricadeIndex(side, zPos) {
    const bars = world?.barricades || [];
    if (bars.length === 0) return -1;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      if (!b) continue;
      const sidePenalty = b.side === side ? 0 : 100;
      const d = sidePenalty + Math.abs(b.z - zPos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  // === 서리 좀비 생성 (2량 전체 구간 z: -5..19, 바리케이드 6개 대응) ===
  function spawnZombie(kind = 'normal') {
    const g = new THREE.Group();
    const isBrute = kind === 'brute';
    const isRunner = kind === 'runner';
    const sc = isBrute ? 1.38 : isRunner ? 0.92 : 1.04;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.52, 6, 8), isBrute ? zBruteMat : zCoatMat);
    torso.position.y = 0.82;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), zSkinMat);
    head.position.y = 1.46;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 6), zEyeMat);
    const eyeR = eyeL.clone();
    eyeL.position.set(-0.09, 1.49, 0.24);
    eyeR.position.set(0.09, 1.49, 0.24);
    // 앞으로 뻗은 팔 2개
    const armGeo = new THREE.CapsuleGeometry(0.085, 0.44, 4, 6);
    const armL = new THREE.Mesh(armGeo, zSkinMat);
    const armR = new THREE.Mesh(armGeo, zSkinMat);
    armL.position.set(-0.36, 1.05, 0.28);
    armR.position.set(0.36, 1.05, 0.28);
    armL.rotation.x = Math.PI * 0.42;
    armR.rotation.x = Math.PI * 0.42;

    g.add(torso, head, eyeL, eyeR, armL, armR);
    g.scale.setScalar(sc);

    const side = Math.random() < 0.5 ? -1 : 1;
    const zPos = -5.0 + Math.random() * 24.0; // -5..19 (1호차 + 2호차 전장)
    g.position.set(side * (11.5 + Math.random() * 5.5), 0.1, zPos);
    scene.add(g);

    const barIdx = pickClosestBarricadeIndex(side, zPos);
    zombies.push({
      mesh: g,
      parts: { torso, head, armL, armR },
      visualMode: 'normal',
      isFrozenVisual: false,
      freezeTimer: 0,
      markedTimer: 0,
      scannedTimer: 0,
      kind,
      hp: isBrute ? 130 : isRunner ? 46 : 66,
      maxHp: isBrute ? 130 : isRunner ? 46 : 66,
      speed: isBrute ? 2.45 : isRunner ? 5.3 : 3.55,
      dmg: isBrute ? 18 : 10,
      atkCd: 0,
      hitFlash: 0,
      side,
      barIdx,
      onDeck: false,
      knockVel: new THREE.Vector3(),
      wobble: Math.random() * 6,
    });
  }

  // === 보스: '서리 닻지기' (Frost Anchor Warden) ===
  const bossGroup = new THREE.Group();
  bossGroup.visible = false;
  scene.add(bossGroup);

  const bossArmorMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, color: 0x5d7085, roughness: 0.55, metalness: 0.62 });
  const bossIceMat = new THREE.MeshStandardMaterial({ color: 0x8cd3f5, roughness: 0.25, metalness: 0.2 });
  const bossCoreMat = new THREE.MeshBasicMaterial({ color: 0x70f3ff });

  const bTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 1.3, 8, 12), bossArmorMat);
  bTorso.position.y = 2.0;
  bTorso.castShadow = true;
  const bHead = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), bossIceMat);
  bHead.position.set(0, 3.35, 0.1);
  // 빛나는 가슴 약점 코어 (원거리 약점 사격 포인트!)
  const bCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), bossCoreMat);
  bCore.position.set(0, 2.25, 0.92);
  // 거대 닻 해머 팔
  const bArmPivot = new THREE.Group();
  bArmPivot.position.set(1.25, 2.55, 0.1);
  const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.4, 8), bossArmorMat);
  bShaft.position.set(0, -1.1, 0.8);
  bShaft.rotation.x = Math.PI * 0.35;
  const bAnchor = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.52, 0.65), bossArmorMat);
  bAnchor.position.set(0, -2.05, 1.85);
  const bAnchorIce = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 5), bossIceMat);
  bAnchorIce.position.set(0, -2.05, 2.35);
  bAnchorIce.rotation.x = Math.PI / 2;
  // 합동 반격 대기술 황금 섬광 스피어
  const parryFlash = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.glow,
      color: 0xffe066,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  parryFlash.position.set(0, -1.8, 1.9);
  parryFlash.scale.set(4.8, 4.8, 1);
  bArmPivot.add(bShaft, bAnchor, bAnchorIce, parryFlash);

  bossGroup.add(bTorso, bHead, bCore, bArmPivot);

  // 보스 바닥 경고 장판
  const warnDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  warnDisc.rotation.x = -Math.PI / 2;
  warnDisc.position.y = 0.2;
  scene.add(warnDisc);

  const warnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.0, 32),
    new THREE.MeshBasicMaterial({ color: 0xff6b52, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.22;
  scene.add(warnRing);

  const boss = {
    active: false,
    name: '서리 닻지기',
    hp: 960,
    maxHp: 960,
    groggy: 0,
    chillTimer: 0,
    markedTimer: 0,
    scannedTimer: 0,
    state: 'chase', // chase | slam_wind | mega_wind | cone_wind | recover | groggy
    timer: 0,
    atkCd: 1.8,
    hitFlash: 0,
    warnPos: new THREE.Vector3(),
    warnR: 5.5,
    lungeDir: new THREE.Vector3(),
    patternIdx: 0,
  };

  function refreshBossVisual() {
    if (boss.chillTimer > 0) {
      bossArmorMat.emissive.setHex(0x1b5c7a);
    } else if (boss.markedTimer > 0) {
      bossArmorMat.emissive.setHex(0x8a540e);
    } else if (boss.scannedTimer > 0) {
      bossArmorMat.emissive.setHex(0x4b2a9e);
    } else {
      bossArmorMat.emissive.setHex(0x000000);
    }
    bossCoreMat.color.setHex(boss.scannedTimer > 0 ? 0xd2a8ff : boss.markedTimer > 0 ? 0xffd466 : 0x70f3ff);
  }

  function spawnBoss() {
    boss.active = true;
    boss.hp = boss.maxHp;
    boss.groggy = 0;
    boss.chillTimer = 0;
    boss.markedTimer = 0;
    boss.scannedTimer = 0;
    boss.state = 'chase';
    boss.timer = 0;
    boss.atkCd = 1.8;
    boss.patternIdx = 0;
    refreshBossVisual();
    bossGroup.position.set(17.5, 0.15, 11.5);
    bossGroup.visible = true;
    warnDisc.material.opacity = 0;
    warnRing.material.opacity = 0;
    parryFlash.material.opacity = 0;
  }

  function clearAll() {
    for (const z of zombies) scene.remove(z.mesh);
    zombies.length = 0;
    boss.active = false;
    boss.chillTimer = 0;
    boss.markedTimer = 0;
    boss.scannedTimer = 0;
    refreshBossVisual();
    bossGroup.visible = false;
    warnDisc.material.opacity = 0;
    warnRing.material.opacity = 0;
    parryFlash.material.opacity = 0;
    soloThreatCd = 9.5;
  }

  function resetThreatTimers() {
    soloThreatCd = 9.5;
  }

  function triggerBossGroggy(onEvent, duration = 4.5) {
    if (!boss.active) return;
    boss.state = 'groggy';
    boss.groggy = duration;
    boss.timer = duration;
    warnDisc.material.opacity = 0;
    warnRing.material.opacity = 0;
    parryFlash.material.opacity = 0;
    spawnRing(bossGroup.position, 6.8, 0xffdf66, 0.5);
    spawnSparks(bossGroup.position.clone().add(new THREE.Vector3(0, 2, 0)), 0xffdf66, 16);
    if (onEvent) onEvent('parry_boss');
  }

  function damageBoss(amount, isWeakpoint = false, onEvent = null) {
    if (!boss.active || boss.hp <= 0) return 0;
    let mult = 1.0;
    if (boss.state === 'groggy') mult *= 1.8;
    if (isWeakpoint) mult *= 1.6;
    if (boss.markedTimer > 0) mult *= 1.35;
    if (isWeakpoint && boss.scannedTimer > 0) mult *= 1.3;
    const dealt = Math.round(amount * mult);
    boss.hp = Math.max(0, boss.hp - dealt);
    boss.hitFlash = 0.14;
    sfx.hit(isWeakpoint || boss.state === 'groggy');
    spawnSparks(
      bossGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0)),
      isWeakpoint ? 0x70f3ff : boss.markedTimer > 0 ? 0xffd466 : 0xffb854,
      5
    );
    if (boss.hp <= 0) {
      boss.active = false;
      boss.chillTimer = 0;
      boss.markedTimer = 0;
      boss.scannedTimer = 0;
      refreshBossVisual();
      bossGroup.visible = false;
      warnDisc.material.opacity = 0;
      warnRing.material.opacity = 0;
      parryFlash.material.opacity = 0;
      spawnRing(bossGroup.position, 9.5, 0x70f3ff, 0.65);
      sfx.bossSlam();
      if (onEvent) onEvent('boss_killed');
    }
    return dealt;
  }

  function damageZombie(z, amount, knockDir = null, knockForce = 4.5, onKill = null, opts = {}) {
    if (!z || z.hp <= 0) return false;
    let mult = 1.0;
    if (z.markedTimer > 0) mult *= 1.35;
    if (opts.isCrit && z.scannedTimer > 0) mult *= 1.3;
    z.hp -= Math.round(amount * mult);
    z.hitFlash = 0.14;
    if (knockDir) z.knockVel.addScaledVector(knockDir, knockForce);
    spawnSparks(
      z.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
      z.freezeTimer > 0 ? 0x7be8ff : z.markedTimer > 0 ? 0xffd466 : z.scannedTimer > 0 ? 0xb48cff : 0xa8e8ff,
      4
    );
    if (z.hp <= 0) {
      scene.remove(z.mesh);
      const idx = zombies.indexOf(z);
      if (idx >= 0) zombies.splice(idx, 1);
      if (onKill) onKill(z);
      return true;
    }
    return false;
  }

  function freezeZombie(z, dur = 1.2) {
    if (!z) return;
    z.freezeTimer = Math.max(z.freezeTimer || 0, dur);
    refreshZombieVisual(z);
  }

  // 황혼의 리볼버 E: 전방 적/보스에게 단죄의 표식 부여 (+35% 피해)
  function markEnemiesInFront(origin, dir, range = 38, angleCos = 0.5, dur = 7.5) {
    const flatDir = dir.clone();
    flatDir.y = 0;
    if (flatDir.lengthSq() < 0.0001) flatDir.set(0, 0, -1);
    else flatDir.normalize();

    let markedCount = 0;
    let hitBoss = false;

    for (const z of zombies) {
      const toZ = z.mesh.position.clone().sub(origin);
      toZ.y = 0;
      const d = toZ.length();
      if (d <= range && (d < 2.2 || flatDir.dot(toZ.clone().normalize()) >= angleCos)) {
        z.markedTimer = Math.max(z.markedTimer || 0, dur);
        refreshZombieVisual(z);
        spawnSparks(z.mesh.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffcf54, 7);
        markedCount++;
      }
    }

    if (boss.active) {
      const toB = bossGroup.position.clone().sub(origin);
      toB.y = 0;
      const d = toB.length();
      if (d <= range + 6 && (d < 4.0 || flatDir.dot(toB.clone().normalize()) >= angleCos - 0.15)) {
        boss.markedTimer = Math.max(boss.markedTimer || 0, dur);
        refreshBossVisual();
        spawnSparks(bossGroup.position.clone().add(new THREE.Vector3(0, 2.3, 0)), 0xffcf54, 12);
        hitBoss = true;
        markedCount++;
      }
    }

    // 전방 원뿔에 적이 없어도 가장 가까운 적 1체 표식 보정
    if (markedCount === 0 && zombies.length > 0) {
      let nearest = null;
      let minD = range;
      for (const z of zombies) {
        const d = z.mesh.position.distanceTo(origin);
        if (d < minD) { minD = d; nearest = z; }
      }
      if (nearest) {
        nearest.markedTimer = Math.max(nearest.markedTimer || 0, dur);
        refreshZombieVisual(nearest);
        spawnSparks(nearest.mesh.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xffcf54, 7);
        markedCount = 1;
      }
    }

    spawnRing(origin.clone().addScaledVector(flatDir, 4.0), 6.5, 0xffcf54, 0.38);
    return { markedCount, hitBoss };
  }

  // 별의 저격소총 E: 전장 모든 적/보스 약점 스캔 (+30% 치명타 피해)
  function scanAllEnemies(origin = null, dur = 7.5) {
    let scannedCount = 0;
    let hitBoss = false;

    for (const z of zombies) {
      z.scannedTimer = Math.max(z.scannedTimer || 0, dur);
      refreshZombieVisual(z);
      spawnSparks(z.mesh.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x9b7aff, 5);
      scannedCount++;
    }

    if (boss.active) {
      boss.scannedTimer = Math.max(boss.scannedTimer || 0, dur);
      refreshBossVisual();
      spawnSparks(bossGroup.position.clone().add(new THREE.Vector3(0, 2.3, 0)), 0x9b7aff, 12);
      hitBoss = true;
      scannedCount++;
    }

    if (origin) {
      spawnRing(origin, 14.0, 0x9b7aff, 0.52);
    }
    return { scannedCount, hitBoss };
  }

  // 이터널 블리자드(서리 샷건 E/Q): 전방 부채꼴 빙결 + 보스 한기 둔화
  function freezeInCone(origin, dir, range = 16, angleCos = 0.25, dur = 4.5, dmg = 0, onKill = null, onEvent = null) {
    const flatDir = dir.clone();
    flatDir.y = 0;
    if (flatDir.lengthSq() < 0.0001) flatDir.set(0, 0, -1);
    else flatDir.normalize();

    let hits = 0;
    let kills = 0;
    let hitBoss = false;

    spawnRing(origin.clone().addScaledVector(flatDir, Math.min(range * 0.45, 5.5)), Math.min(range * 0.65, 9.5), 0x78ecff, 0.55);

    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i];
      const toZ = z.mesh.position.clone().sub(origin);
      toZ.y = 0;
      const d = toZ.length();
      if (d <= range && (d < 1.8 || flatDir.dot(toZ.clone().normalize()) >= angleCos)) {
        freezeZombie(z, dur);
        spawnSparks(z.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x8ef2ff, 8);
        hits++;
        if (dmg > 0) {
          const killed = damageZombie(z, dmg, toZ.clone().normalize(), 3.4, onKill);
          if (killed) kills++;
        }
      }
    }

    if (boss.active) {
      const toB = bossGroup.position.clone().sub(origin);
      toB.y = 0;
      const d = toB.length();
      if (d <= range + 2.0 && (d < 2.6 || flatDir.dot(toB.clone().normalize()) >= angleCos - 0.1)) {
        boss.chillTimer = Math.max(boss.chillTimer, dur * 0.7);
        refreshBossVisual();
        spawnSparks(bossGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0)), 0x8ef2ff, 12);
        hitBoss = true;
        hits++;
        if (dmg > 0) {
          damageBoss(dmg, false, onEvent);
        }
      }
    }

    return { hits, kills, hitBoss };
  }

  // 하이눈 매그넘(황혼의 리볼버 필살기): 최대 maxCount개 약점/좀비 자동 조준 목록
  function getTargetsForDeadeye(origin, maxCount = 6) {
    const out = [];
    if (boss.active && boss.hp > 0) {
      const corePos = bCore.getWorldPosition(new THREE.Vector3());
      if (corePos.distanceTo(origin) <= 58) {
        out.push({
          type: 'boss',
          isWeakpoint: true,
          pos: corePos,
          target: boss,
        });
      }
    }
    const sorted = zombies
      .map((z) => ({
        z,
        dist: z.mesh.position.distanceTo(origin),
      }))
      .filter((entry) => entry.dist <= 54)
      .sort((a, b) => a.dist - b.dist);

    for (const entry of sorted) {
      if (out.length >= maxCount) break;
      out.push({
        type: 'zombie',
        isWeakpoint: true,
        pos: entry.z.mesh.position.clone().add(new THREE.Vector3(0, 1.38, 0)),
        target: entry.z,
      });
    }
    return out;
  }

  // 가족(식구들)이 겁먹고 웅크릴 위협 상태인지 판별
  function isDeckThreatened(worldRef = world) {
    const bars = worldRef?.barricades || [];
    for (const b of bars) {
      if (b.hp < 40) return true;
    }
    for (const z of zombies) {
      if (z.onDeck) return true;
    }
    return false;
  }

  function update(dt, player, engineState, onEvent, hooks = {}) {
    // 1) VFX 업데이트
    for (let i = vfxList.length - 1; i >= 0; i--) {
      const v = vfxList[i];
      v.age += dt;
      const t = v.age / v.dur;
      if (t >= 1) {
        scene.remove(v.mesh);
        v.mesh.geometry.dispose();
        v.mesh.material.dispose();
        vfxList.splice(i, 1);
        continue;
      }
      if (v.type === 'line') {
        v.mesh.material.opacity = 1 - t;
      } else if (v.type === 'ring') {
        const s = 1 + t * v.maxR;
        v.mesh.scale.setScalar(s);
        v.mesh.material.opacity = (1 - t) * 0.85;
      } else if (v.type === 'spark') {
        v.vel.y -= 14 * dt;
        v.mesh.position.addScaledVector(v.vel, dt);
        v.mesh.material.opacity = 1 - t;
      }
    }

    // 2) 자동 포탑 2대 사격 (world.turrets 전체 지원)
    const turretRateMult = hooks.turretRateMult || 1.0;
    const turrets = Array.isArray(world.turrets) && world.turrets.length > 0
      ? world.turrets
      : [{ head: world.turretHead, worldPos: world.turretWorldPos, cooldown: world.state.turretCooldown || 0 }];
    const trainBobY = world?.trainGroup ? world.trainGroup.position.y : 0;

    for (const turret of turrets) {
      turret.cooldown = Math.max(0, (turret.cooldown || 0) - dt * turretRateMult);
      if (turret.cooldown <= 0 && (zombies.length > 0 || boss.active)) {
        const tPos = turret.worldPos.clone();
        tPos.y += trainBobY;

        let bestTarget = null;
        let bestDist = 24;
        for (const z of zombies) {
          const d = z.mesh.position.distanceTo(tPos);
          if (d < bestDist) { bestDist = d; bestTarget = z; }
        }
        if (bestTarget) {
          turret.cooldown = 0.62;
          const aimPos = bestTarget.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0));
          turret.head.lookAt(aimPos);
          spawnTracer(tPos, aimPos, 0x70f3ff, 0.08);
          sfx.turret();
          damageZombie(bestTarget, 14, null, 0, () => onEvent && onEvent('zombie_killed'));
        } else if (boss.active && bossGroup.position.distanceTo(tPos) < 28) {
          turret.cooldown = 0.78;
          const aimPos = bossGroup.position.clone().add(new THREE.Vector3(0, 2.2, 0));
          turret.head.lookAt(aimPos);
          spawnTracer(tPos, aimPos, 0x70f3ff, 0.08);
          sfx.turret();
          damageBoss(10, false, onEvent);
        }
      }
    }

    // 2-b) 웨이브 중 돌발 서리 좀비 도약 솔로 타이밍 위협 콜백
    if (!boss.active && zombies.length > 0 && !player.state.dead && typeof hooks.onSoloThreat === 'function') {
      soloThreatCd -= dt;
      if (soloThreatCd <= 0) {
        const candidate = zombies.find((z) => z.freezeTimer <= 0 && z.mesh.position.distanceTo(player.root.position) < 18);
        if (candidate) {
          soloThreatCd = 16.0 + Math.random() * 6.0;
          hooks.onSoloThreat(candidate);
        } else {
          soloThreatCd = 3.0;
        }
      }
    }

    // 3) 서리 좀비 AI (바리케이드 6개 대응)
    const barDmgReduction = hooks.barricadeDmgReduction || 0;
    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i];
      z.atkCd = Math.max(0, z.atkCd - dt);
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      if (z.markedTimer > 0) z.markedTimer = Math.max(0, z.markedTimer - dt);
      if (z.scannedTimer > 0) z.scannedTimer = Math.max(0, z.scannedTimer - dt);

      // 넉백 감쇠
      if (z.knockVel.lengthSq() > 0.02) {
        z.mesh.position.addScaledVector(z.knockVel, dt);
        z.knockVel.multiplyScalar(Math.max(0, 1 - dt * 10));
      }

      const gy = z.onDeck ? 1.0 : 0.1;
      z.mesh.position.y += (gy - z.mesh.position.y) * Math.min(1, dt * 8);

      // 빙결 상태: 푸른 얼음 재질 유지 + 이동/공격 정지
      if (z.freezeTimer > 0) {
        z.freezeTimer = Math.max(0, z.freezeTimer - dt);
        refreshZombieVisual(z);
        z.mesh.rotation.z = 0;
        continue;
      }
      refreshZombieVisual(z);

      z.wobble += dt * 9;

      const bar = z.barIdx >= 0 ? world.barricades[z.barIdx] : null;
      let targetPos;
      let targetType = 'barricade';

      if (bar && bar.hp > 0 && !z.onDeck) {
        targetPos = new THREE.Vector3(bar.x + z.side * 0.75, 0.1, bar.z);
      } else {
        z.onDeck = true;
        // 데크 위로 올라오면 플레이어 또는 기관차 공격
        const dPlayer = z.mesh.position.distanceTo(player.root.position);
        if (dPlayer < 8.5 && !player.state.dead) {
          targetPos = player.root.position.clone();
          targetType = 'player';
        } else {
          targetPos = new THREE.Vector3(0, 1.0, -7.2);
          targetType = 'engine';
        }
      }

      const dir = targetPos.clone().sub(z.mesh.position);
      dir.y = 0;
      const dist = dir.length();
      if (dist > 1.05) {
        dir.normalize();
        z.mesh.position.addScaledVector(dir, z.speed * dt);
        z.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        z.mesh.rotation.z = Math.sin(z.wobble) * 0.08;
      } else if (z.atkCd <= 0) {
        z.atkCd = 1.15;
        if (targetType === 'barricade' && bar) {
          const barDmg = Math.max(1, Math.round(z.dmg * (1 - barDmgReduction)));
          bar.hp = Math.max(0, bar.hp - barDmg);
          spawnSparks(new THREE.Vector3(bar.x, 1.4, bar.z), 0xff8c42, 3);
        } else if (targetType === 'engine') {
          engineState.hp = Math.max(0, engineState.hp - z.dmg);
          spawnSparks(new THREE.Vector3(0, 1.6, -7.5), 0xff6238, 4);
          if (onEvent) onEvent('engine_hit');
        } else if (targetType === 'player') {
          const res = player.takeDamage(z.dmg);
          if (res === 'hit' && onEvent) onEvent('player_hit');
          if (res === 'dodged' && onEvent) onEvent('dodge_perfect');
        }
      }
    }

    // 4) 보스 AI ('서리 닻지기' — 붉은 장판 + 파트너 합동 타이밍 대기술 + 서리 부채꼴)
    if (boss.active) {
      boss.hitFlash = Math.max(0, boss.hitFlash - dt);
      if (boss.chillTimer > 0) boss.chillTimer = Math.max(0, boss.chillTimer - dt);
      if (boss.markedTimer > 0) boss.markedTimer = Math.max(0, boss.markedTimer - dt);
      if (boss.scannedTimer > 0) boss.scannedTimer = Math.max(0, boss.scannedTimer - dt);
      refreshBossVisual();

      const bDt = boss.chillTimer > 0 ? dt * 0.65 : dt;
      bCore.rotation.y += bDt * 2.4;

      const toPlayer = player.root.position.clone().sub(bossGroup.position);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(-1, 0, 0);

      if (boss.state === 'groggy') {
        boss.timer -= dt;
        boss.groggy = Math.max(0, boss.timer);
        bossGroup.position.y = -0.35; // 무릎 꿇기
        bArmPivot.rotation.x = 0.85;
        if (boss.timer <= 0) {
          bossGroup.position.y = 0.15;
          boss.state = 'chase';
          boss.atkCd = 1.3;
        }
      } else if (boss.state === 'chase') {
        bossGroup.position.y = 0.15;
        boss.atkCd -= bDt;
        bossGroup.rotation.y = Math.atan2(dir.x, dir.z);
        bArmPivot.rotation.x *= Math.max(0, 1 - bDt * 8);
        if (dist > 4.0) {
          bossGroup.position.addScaledVector(dir, 3.8 * bDt);
        }
        if (boss.atkCd <= 0 && !player.state.dead) {
          // 패턴 순환: 붉은 장판 → 파트너 합동 타이밍 대기술 → 서리 부채꼴
          const pat = boss.patternIdx % 3;
          boss.patternIdx++;
          if (pat === 0) {
            boss.state = 'slam_wind';
            boss.timer = 1.3;
            boss.warnPos.copy(player.root.position);
            boss.warnPos.y = 0.18;
            boss.warnR = 5.4;
            warnDisc.position.set(boss.warnPos.x, 0.22, boss.warnPos.z);
            warnRing.position.set(boss.warnPos.x, 0.24, boss.warnPos.z);
            warnDisc.material.color.setHex(0xff3838);
            warnRing.material.color.setHex(0xff6b52);
            sfx.bossWarn(false);
            if (onEvent) onEvent('boss_warn_red');
          } else if (pat === 1) {
            boss.state = 'mega_wind';
            boss.timer = 1.55;
            boss.lungeDir.copy(dir);
            warnDisc.position.set(bossGroup.position.x + dir.x * 3.5, 0.22, bossGroup.position.z + dir.z * 3.5);
            warnRing.position.copy(warnDisc.position);
            warnDisc.material.color.setHex(0xffcf40);
            warnRing.material.color.setHex(0xffe885);
            boss.warnR = 5.6;
            sfx.bossWarn(true);
            if (onEvent) onEvent('boss_mega_attack');
            if (typeof hooks.onBossMegaAttack === 'function') {
              hooks.onBossMegaAttack(boss, bossGroup);
            }
          } else {
            boss.state = 'cone_wind';
            boss.timer = 1.15;
            boss.warnPos.copy(bossGroup.position).addScaledVector(dir, 4.8);
            boss.warnR = 5.8;
            warnDisc.position.set(boss.warnPos.x, 0.22, boss.warnPos.z);
            warnRing.position.copy(warnDisc.position);
            warnDisc.material.color.setHex(0x52c8ff);
            warnRing.material.color.setHex(0xa8ebff);
            sfx.bossWarn(false);
          }
        }
      } else if (boss.state === 'slam_wind') {
        boss.timer -= bDt;
        const p = 1 - Math.max(0, boss.timer) / 1.3;
        bArmPivot.rotation.x = -1.65 * p;
        warnRing.scale.setScalar(boss.warnR);
        warnRing.material.opacity = 0.88;
        warnDisc.scale.setScalar(boss.warnR * p);
        warnDisc.material.opacity = 0.34;
        if (boss.timer <= 0) {
          warnDisc.material.opacity = 0;
          warnRing.material.opacity = 0;
          bArmPivot.rotation.x = 0.9;
          sfx.bossSlam();
          spawnRing(boss.warnPos, boss.warnR, 0xff4c38, 0.42);
          const pd = Math.hypot(player.root.position.x - boss.warnPos.x, player.root.position.z - boss.warnPos.z);
          if (pd <= boss.warnR) {
            const res = player.takeDamage(26);
            if (res === 'hit' && onEvent) onEvent('player_hit');
            if (res === 'dodged' && onEvent) onEvent('dodge_perfect');
          }
          if (onEvent) onEvent('boss_slam');
          boss.state = 'recover';
          boss.timer = 0.95;
        }
      } else if (boss.state === 'mega_wind') {
        boss.timer -= bDt;
        const p = 1 - Math.max(0, boss.timer) / 1.55;
        bArmPivot.rotation.x = -1.85 * p;
        parryFlash.material.opacity = 0.6 + Math.sin(p * Math.PI) * 0.4;
        warnRing.scale.setScalar(boss.warnR);
        warnRing.material.opacity = 0.85;
        warnDisc.scale.setScalar(boss.warnR * p);
        warnDisc.material.opacity = 0.32;
        if (boss.timer <= 0) {
          parryFlash.material.opacity = 0;
          warnDisc.material.opacity = 0;
          warnRing.material.opacity = 0;
          bossGroup.position.addScaledVector(boss.lungeDir, 4.4);
          bossGroup.position.x = THREE.MathUtils.clamp(bossGroup.position.x, 6.2, 25);
          bossGroup.position.z = THREE.MathUtils.clamp(bossGroup.position.z, -12, 18);
          bArmPivot.rotation.x = 1.0;
          sfx.bossSlam();
          spawnRing(bossGroup.position, 5.4, 0xffd452, 0.42);
          const pd = bossGroup.position.distanceTo(player.root.position);
          if (pd <= 6.2) {
            const res = player.takeDamage(32);
            if (res === 'hit' && onEvent) onEvent('player_hit');
            if (res === 'dodged' && onEvent) onEvent('dodge_perfect');
          }
          if (boss.state !== 'groggy') {
            boss.state = 'recover';
            boss.timer = 1.0;
          }
        }
      } else if (boss.state === 'cone_wind') {
        boss.timer -= bDt;
        const p = 1 - Math.max(0, boss.timer) / 1.15;
        bArmPivot.rotation.x = -1.1 * p;
        warnRing.scale.setScalar(boss.warnR);
        warnRing.material.opacity = 0.85;
        warnDisc.scale.setScalar(boss.warnR * p);
        warnDisc.material.opacity = 0.3;
        if (boss.timer <= 0) {
          warnDisc.material.opacity = 0;
          warnRing.material.opacity = 0;
          bArmPivot.rotation.x = 0.7;
          sfx.bossSlam();
          spawnRing(boss.warnPos, boss.warnR, 0x6ce2ff, 0.4);
          const pd = Math.hypot(player.root.position.x - boss.warnPos.x, player.root.position.z - boss.warnPos.z);
          if (pd <= boss.warnR) {
            const res = player.takeDamage(22);
            if (res === 'hit' && onEvent) onEvent('player_hit');
            if (res === 'dodged' && onEvent) onEvent('dodge_perfect');
          }
          boss.state = 'recover';
          boss.timer = 0.85;
        }
      } else if (boss.state === 'recover') {
        boss.timer -= bDt;
        if (boss.timer <= 0) {
          boss.state = 'chase';
          boss.atkCd = 1.5;
        }
      }
    }
  }

  return {
    zombies,
    boss,
    bossGroup,
    bossCoreWorldPos: () => bCore.getWorldPosition(new THREE.Vector3()),
    spawnZombie,
    spawnBoss,
    clearAll,
    resetThreatTimers,
    triggerBossGroggy,
    damageZombie,
    damageBoss,
    freezeZombie,
    freezeInCone,
    markEnemiesInFront,
    scanAllEnemies,
    getTargetsForDeadeye,
    isDeckThreatened,
    spawnTracer,
    spawnRing,
    spawnSparks,
    update,
  };
}
