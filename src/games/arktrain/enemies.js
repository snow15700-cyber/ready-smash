import * as THREE from 'three';
import { sfx } from './sfx.js';

export function createCombatWorld(scene, tex, world) {
  const zombies = [];
  const vfxList = [];

  // 공용 재질 (드로우콜·메모리 절약 + Bloom 대응 발광 재질)
  const zSkinMat = new THREE.MeshStandardMaterial({ color: 0x6b8394, roughness: 0.88 });
  const zCoatMat = new THREE.MeshStandardMaterial({ color: 0x2d3844, roughness: 0.94 });
  const zCoatTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e262f, roughness: 0.96 });
  const zEyeMat = new THREE.MeshStandardMaterial({
    color: 0xe6fdff,
    emissive: 0x66f2ff,
    emissiveIntensity: 2.3,
    roughness: 0.1,
    toneMapped: false,
  });
  const zCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xaaf4ff,
    emissive: 0x3ce4ff,
    emissiveIntensity: 1.75,
    roughness: 0.16,
    metalness: 0.12,
    toneMapped: false,
  });
  const zClawMat = new THREE.MeshStandardMaterial({
    color: 0xc2f5ff,
    emissive: 0x2ca8cc,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.2,
  });
  const zBruteMat = new THREE.MeshStandardMaterial({ color: 0x3e4e5e, roughness: 0.76, metalness: 0.32 });
  const zHitFlashMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xa8f8ff,
    emissiveIntensity: 2.4,
    roughness: 0.18,
    metalness: 0.08,
    toneMapped: false,
  });
  const zFrozenMat = new THREE.MeshStandardMaterial({
    color: 0x7be6ff,
    emissive: 0x267ea8,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.18,
  });
  const zMarkedMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xb87414,
    emissiveIntensity: 0.52,
    roughness: 0.55,
    metalness: 0.18,
  });
  const zScannedMat = new THREE.MeshStandardMaterial({
    color: 0x8be4ff,
    emissive: 0x6c42d9,
    emissiveIntensity: 0.58,
    roughness: 0.42,
    metalness: 0.22,
  });

  // 좀비 공용 지오메트리 (메모리·생성 비용 절감)
  const zLegGeo = new THREE.CapsuleGeometry(0.095, 0.34, 4, 6);
  const zTorsoGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.62, 7);
  const zHumpGeo = new THREE.DodecahedronGeometry(0.27, 0);
  const zFlapGeo = new THREE.BoxGeometry(0.22, 0.34, 0.06);
  const zHeadGeo = new THREE.DodecahedronGeometry(0.23, 1);
  const zJawGeo = new THREE.BoxGeometry(0.18, 0.11, 0.16);
  const zEyeGeo = new THREE.SphereGeometry(0.044, 6, 6);
  const zArmGeo = new THREE.CapsuleGeometry(0.072, 0.44, 4, 6);
  const zClawGeo = new THREE.ConeGeometry(0.024, 0.18, 4);
  const zSpineBigGeo = new THREE.ConeGeometry(0.075, 0.46, 4);
  const zSpineSmGeo = new THREE.ConeGeometry(0.052, 0.31, 4);

  let soloThreatCd = 9.5;
  let bossTelegraphSparkCd = 0;
  let bossAnimTime = 0;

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

  function spawnTelegraphSparks(center, radius, color = 0xff7050, count = 4) {
    const geo = new THREE.OctahedronGeometry(0.09, 0);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = radius * (0.72 + Math.random() * 0.32);
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.position.set(center.x + Math.cos(ang) * r, center.y + 0.12 + Math.random() * 0.2, center.z + Math.sin(ang) * r);
      scene.add(m);
      vfxList.push({
        mesh: m,
        age: 0,
        dur: 0.42 + Math.random() * 0.25,
        vel: new THREE.Vector3(Math.cos(ang) * 0.55, 2.8 + Math.random() * 2.4, Math.sin(ang) * 0.55),
        type: 'rise_spark',
      });
    }
  }

  function refreshZombieVisual(z) {
    const mode =
      z.hitFlash > 0
        ? 'hit'
        : z.freezeTimer > 0
        ? 'frozen'
        : z.markedTimer > 0
        ? 'marked'
        : z.scannedTimer > 0
        ? 'scanned'
        : 'normal';
    if (z.visualMode === mode) return;
    z.visualMode = mode;
    z.isFrozenVisual = mode === 'frozen';

    const coatMeshes = z.parts.coatMeshes || [z.parts.torso];
    const skinMeshes = z.parts.skinMeshes || [z.parts.head, z.parts.armL, z.parts.armR];

    if (mode === 'hit') {
      for (const m of coatMeshes) m.material = zHitFlashMat;
      for (const m of skinMeshes) m.material = zHitFlashMat;
    } else if (mode === 'frozen') {
      for (const m of coatMeshes) m.material = zFrozenMat;
      for (const m of skinMeshes) m.material = zFrozenMat;
    } else if (mode === 'marked') {
      for (const m of coatMeshes) m.material = zMarkedMat;
      for (const m of skinMeshes) m.material = zMarkedMat;
    } else if (mode === 'scanned') {
      for (const m of coatMeshes) m.material = zScannedMat;
      for (const m of skinMeshes) m.material = zScannedMat;
    } else {
      const baseCoat = z.kind === 'brute' ? zBruteMat : zCoatMat;
      for (const m of coatMeshes) m.material = m.userData?.isTrim ? zCoatTrimMat : baseCoat;
      for (const m of skinMeshes) m.material = zSkinMat;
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
    const sc = isBrute ? 1.42 : isRunner ? 0.94 : 1.06;
    const baseCoat = isBrute ? zBruteMat : zCoatMat;

    // 하체 (절뚝거리며 다가오는 다리)
    const legL = new THREE.Mesh(zLegGeo, zCoatTrimMat);
    const legR = new THREE.Mesh(zLegGeo, zCoatTrimMat);
    legL.position.set(-0.15, 0.34, 0.02);
    legR.position.set(0.15, 0.34, -0.02);
    legL.userData.isTrim = true;
    legR.userData.isTrim = true;
    g.add(legL, legR);

    // 상체 피벗 (구부정한 자세 + 피격 스태거 틸트용)
    const bodyPivot = new THREE.Group();
    bodyPivot.position.set(0, 0.62, 0);
    bodyPivot.rotation.x = isRunner ? 0.36 : isBrute ? 0.2 : 0.28;
    g.add(bodyPivot);

    // 찢어진 겨울 코트 몸통 + 구부정한 어깨 혹
    const torso = new THREE.Mesh(zTorsoGeo, baseCoat);
    torso.position.set(0, 0.34, 0);
    torso.scale.set(isBrute ? 1.25 : 1.0, 1.0, isBrute ? 1.15 : 0.88);
    torso.castShadow = true;

    const hump = new THREE.Mesh(zHumpGeo, baseCoat);
    hump.position.set(0, 0.62, -0.08);
    hump.scale.set(isBrute ? 1.45 : 1.15, 0.85, 0.95);

    // 누더기 코트 자락 3장 (실루엣 강조)
    const flapBack = new THREE.Mesh(zFlapGeo, zCoatTrimMat);
    flapBack.position.set(0, 0.02, -0.2);
    flapBack.rotation.x = 0.28;
    flapBack.scale.set(1.4, 1.15, 1);
    flapBack.userData.isTrim = true;

    const flapL = new THREE.Mesh(zFlapGeo, zCoatTrimMat);
    flapL.position.set(-0.24, 0.05, -0.04);
    flapL.rotation.z = -0.26;
    flapL.rotation.y = 0.4;
    flapL.userData.isTrim = true;

    const flapR = new THREE.Mesh(zFlapGeo, zCoatTrimMat);
    flapR.position.set(0.24, 0.05, -0.04);
    flapR.rotation.z = 0.26;
    flapR.rotation.y = -0.4;
    flapR.userData.isTrim = true;

    // 삐죽한 발광 서리 결정 가시 (어깨/등 — Bloom 대응!)
    const spine1 = new THREE.Mesh(zSpineBigGeo, zCrystalMat);
    spine1.position.set(-0.24, 0.82, -0.14);
    spine1.rotation.set(-0.55, 0.1, 0.42);

    const spine2 = new THREE.Mesh(zSpineBigGeo, zCrystalMat);
    spine2.position.set(0.22, 0.84, -0.12);
    spine2.rotation.set(-0.48, -0.1, -0.38);

    const spine3 = new THREE.Mesh(zSpineSmGeo, zCrystalMat);
    spine3.position.set(0.0, 0.86, -0.24);
    spine3.rotation.set(-0.85, 0, 0.05);

    bodyPivot.add(torso, hump, flapBack, flapL, flapR, spine1, spine2, spine3);

    if (isBrute) {
      const bruteShardL = new THREE.Mesh(zSpineBigGeo, zCrystalMat);
      bruteShardL.position.set(-0.38, 0.78, -0.02);
      bruteShardL.rotation.set(-0.25, 0, 0.72);
      bruteShardL.scale.setScalar(1.25);
      const bruteShardR = new THREE.Mesh(zSpineBigGeo, zCrystalMat);
      bruteShardR.position.set(0.38, 0.78, -0.02);
      bruteShardR.rotation.set(-0.25, 0, -0.72);
      bruteShardR.scale.setScalar(1.25);
      bodyPivot.add(bruteShardL, bruteShardR);
    }

    // 구부정하게 앞으로 쏠린 머리 + 턱 + 강렬한 발광 얼음 눈
    const head = new THREE.Mesh(zHeadGeo, zSkinMat);
    head.position.set(0, 0.84, 0.14);
    head.scale.set(0.95, 1.08, 1.02);

    const jaw = new THREE.Mesh(zJawGeo, zSkinMat);
    jaw.position.set(0, 0.71, 0.23);
    jaw.rotation.x = 0.18;

    const eyeL = new THREE.Mesh(zEyeGeo, zEyeMat);
    const eyeR = new THREE.Mesh(zEyeGeo, zEyeMat);
    eyeL.position.set(-0.085, 0.87, 0.33);
    eyeR.position.set(0.085, 0.87, 0.33);
    bodyPivot.add(head, jaw, eyeL, eyeR);

    // 앞으로 뻗은 갈퀴손 팔 2개 (피벗 + 발톱 3개씩)
    const armLPivot = new THREE.Group();
    armLPivot.position.set(-0.34, 0.6, 0.08);
    const armL = new THREE.Mesh(zArmGeo, zSkinMat);
    armL.position.set(0, -0.04, 0.26);
    armL.rotation.x = Math.PI * 0.48;
    armLPivot.add(armL);

    const armRPivot = new THREE.Group();
    armRPivot.position.set(0.34, 0.6, 0.08);
    const armR = new THREE.Mesh(zArmGeo, zSkinMat);
    armR.position.set(0, -0.04, 0.26);
    armR.rotation.x = Math.PI * 0.48;
    armRPivot.add(armR);

    for (let c = -1; c <= 1; c++) {
      const clawL = new THREE.Mesh(zClawGeo, zClawMat);
      clawL.position.set(c * 0.048, -0.06, 0.56);
      clawL.rotation.x = Math.PI * 0.55;
      clawL.rotation.z = c * 0.18;
      armLPivot.add(clawL);

      const clawR = new THREE.Mesh(zClawGeo, zClawMat);
      clawR.position.set(c * 0.048, -0.06, 0.56);
      clawR.rotation.x = Math.PI * 0.55;
      clawR.rotation.z = c * 0.18;
      armRPivot.add(clawR);
    }

    bodyPivot.add(armLPivot, armRPivot);
    g.scale.setScalar(sc);

    const side = Math.random() < 0.5 ? -1 : 1;
    const zPos = -5.0 + Math.random() * 24.0; // -5..19 (1호차 + 2호차 전장)
    g.position.set(side * (11.5 + Math.random() * 5.5), 0.1, zPos);
    scene.add(g);

    const barIdx = pickClosestBarricadeIndex(side, zPos);
    zombies.push({
      mesh: g,
      parts: {
        torso,
        head,
        armL,
        armR,
        bodyPivot,
        armLPivot,
        armRPivot,
        legL,
        legR,
        coatMeshes: [torso, hump, flapBack, flapL, flapR, legL, legR],
        skinMeshes: [head, jaw, armL, armR],
      },
      baseHunch: isRunner ? 0.36 : isBrute ? 0.2 : 0.28,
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
      atkAnim: 0,
      hitFlash: 0,
      stagger: 0,
      staggerDir: 1,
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

  const bossArmorMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal,
    color: 0x5c6e80,
    roughness: 0.56,
    metalness: 0.68,
  });
  const bossDarkIronMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal,
    color: 0x35404c,
    roughness: 0.62,
    metalness: 0.72,
  });
  const bossIceMat = new THREE.MeshStandardMaterial({
    color: 0x9ce2ff,
    emissive: 0x2aa8d8,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.18,
  });
  const bossCrownMat = new THREE.MeshStandardMaterial({
    color: 0xc2f6ff,
    emissive: 0x4ae8ff,
    emissiveIntensity: 1.95,
    roughness: 0.15,
    metalness: 0.12,
    toneMapped: false,
  });
  const bossCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe6fdff,
    emissive: 0x52f0ff,
    emissiveIntensity: 2.6,
    roughness: 0.1,
    metalness: 0.05,
    toneMapped: false,
  });

  // 하체 장갑 다리 (무릎 꿇기 / 육중한 보행 표현)
  const bLegGeo = new THREE.CylinderGeometry(0.36, 0.44, 1.35, 8);
  const bLegL = new THREE.Mesh(bLegGeo, bossDarkIronMat);
  const bLegR = new THREE.Mesh(bLegGeo, bossDarkIronMat);
  bLegL.position.set(-0.56, 0.68, 0);
  bLegR.position.set(0.56, 0.68, 0);
  bLegL.castShadow = true;
  bLegR.castShadow = true;
  bossGroup.add(bLegL, bLegR);

  // 상체 피벗 (스윙 와인드업 비틀기 / 내려찍기 / 그로기 무릎 꿇기 자세)
  const bBodyPivot = new THREE.Group();
  bBodyPivot.position.set(0, 1.25, 0);
  bossGroup.add(bBodyPivot);

  // 육중한 철갑 흉부 + 허리 장갑 스커트
  const bTorso = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.86, 1.75, 10), bossArmorMat);
  bTorso.position.y = 0.95;
  bTorso.castShadow = true;
  const bWaistBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.08, 0.42, 10), bossDarkIronMat);
  bWaistBelt.position.y = 0.14;
  const bChestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.05, 0.72), bossDarkIronMat);
  bChestPlate.position.set(0, 1.15, 0.48);
  bBodyPivot.add(bTorso, bWaistBelt, bChestPlate);

  // 우뚝 솟은 녹슨 철제 견갑 (Towering rusted-iron pauldrons + 서리 가시)
  function buildPauldron(sideSign) {
    const pGroup = new THREE.Group();
    pGroup.position.set(sideSign * 1.32, 1.72, 0.02);
    pGroup.rotation.z = -sideSign * 0.22;

    const mainPlate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.92, 1.22), bossArmorMat);
    mainPlate.castShadow = true;
    const upperRim = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.3, 1.34), bossDarkIronMat);
    upperRim.position.set(sideSign * 0.08, 0.48, 0);
    const towerCrest = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 5), bossDarkIronMat);
    towerCrest.position.set(sideSign * 0.18, 0.92, -0.05);
    towerCrest.rotation.z = -sideSign * 0.28;

    // 견갑에서 솟구친 발광 서리 결정
    const iceSpire1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 4), bossCrownMat);
    iceSpire1.position.set(sideSign * 0.34, 0.78, -0.22);
    iceSpire1.rotation.set(-0.32, 0, -sideSign * 0.45);
    const iceSpire2 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.56, 4), bossCrownMat);
    iceSpire2.position.set(sideSign * 0.05, 0.72, 0.24);
    iceSpire2.rotation.set(0.25, 0, -sideSign * 0.18);

    pGroup.add(mainPlate, upperRim, towerCrest, iceSpire1, iceSpire2);
    return pGroup;
  }
  const bPauldronL = buildPauldron(-1);
  const bPauldronR = buildPauldron(1);
  bBodyPivot.add(bPauldronL, bPauldronR);

  // 투구 머리 + 삐죽한 발광 얼음 왕관 (Jagged ice crown)
  const bHeadGroup = new THREE.Group();
  bHeadGroup.position.set(0, 2.22, 0.14);
  const bHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), bossDarkIronMat);
  const bVisor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.32), bossCoreMat);
  bVisor.position.set(0, 0.04, 0.42);
  bHeadGroup.add(bHead, bVisor);

  // 5개 얼음 왕관 뿔
  const crownAngles = [-0.65, -0.32, 0, 0.32, 0.65];
  for (let i = 0; i < crownAngles.length; i++) {
    const a = crownAngles[i];
    const isCenter = i === 2;
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(isCenter ? 0.14 : 0.1, isCenter ? 0.88 : 0.64, 4),
      bossCrownMat
    );
    spike.position.set(Math.sin(a) * 0.44, 0.56 + (isCenter ? 0.1 : 0), Math.cos(a) * 0.28 - 0.06);
    spike.rotation.z = -a * 0.65;
    spike.rotation.x = -0.18;
    bHeadGroup.add(spike);
  }
  bBodyPivot.add(bHeadGroup);

  // 빛나는 가슴 약점 코어 (원거리 약점 사격 포인트 — Bloom 대응 맥동!)
  const bCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), bossCoreMat);
  bCore.position.set(0, 1.16, 0.96);
  const bCoreCage = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.065, 6, 12),
    bossDarkIronMat
  );
  bCoreCage.position.copy(bCore.position);
  const bCoreHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.glow,
      color: 0x62f2ff,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  bCoreHalo.position.set(0, 1.16, 1.04);
  bCoreHalo.scale.set(2.3, 2.3, 1);
  bBodyPivot.add(bCore, bCoreCage, bCoreHalo);

  // 왼팔 철갑 건틀릿 (스윙 균형 + 그로기 시 바닥 짚기)
  const bLeftArmPivot = new THREE.Group();
  bLeftArmPivot.position.set(-1.32, 1.38, 0.12);
  const bLeftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.15, 6, 8), bossArmorMat);
  bLeftArm.position.set(0, -0.68, 0.16);
  bLeftArm.rotation.x = 0.24;
  const bLeftFist = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.62), bossDarkIronMat);
  bLeftFist.position.set(0, -1.35, 0.34);
  bLeftArmPivot.add(bLeftArm, bLeftFist);
  bBodyPivot.add(bLeftArmPivot);

  // 거대 닻 해머 팔 (오른팔)
  const bArmPivot = new THREE.Group();
  bArmPivot.position.set(1.36, 1.42, 0.12);
  const bRightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.95, 6, 8), bossArmorMat);
  bRightArm.position.set(0, -0.42, 0.22);
  bRightArm.rotation.x = 0.45;
  const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 8), bossDarkIronMat);
  bShaft.position.set(0, -1.15, 0.88);
  bShaft.rotation.x = Math.PI * 0.35;
  const bAnchor = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.54, 0.68), bossArmorMat);
  bAnchor.position.set(0, -2.12, 1.92);
  const bAnchorFlukeL = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 4), bossDarkIronMat);
  bAnchorFlukeL.position.set(-0.78, -2.12, 1.72);
  bAnchorFlukeL.rotation.z = Math.PI * 0.42;
  const bAnchorFlukeR = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 4), bossDarkIronMat);
  bAnchorFlukeR.position.set(0.78, -2.12, 1.72);
  bAnchorFlukeR.rotation.z = -Math.PI * 0.42;
  const bAnchorIce = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.05, 5), bossIceMat);
  bAnchorIce.position.set(0, -2.12, 2.48);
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
  parryFlash.position.set(0, -1.85, 2.0);
  parryFlash.scale.set(5.2, 5.2, 1);
  bArmPivot.add(bRightArm, bShaft, bAnchor, bAnchorFlukeL, bAnchorFlukeR, bAnchorIce, parryFlash);

  bBodyPivot.add(bArmPivot);

  // 보스 다층 바닥 경고 장판 (맥동 내부 채움 + 선명한 외곽 링 + 외곽 발광 헤일로 + 확장 진행 링)
  const warnDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff3b3b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  warnDisc.rotation.x = -Math.PI / 2;
  warnDisc.position.y = 0.2;
  scene.add(warnDisc);

  const warnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.91, 1.0, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff6b52,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.23;
  scene.add(warnRing);

  const warnOuterGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.98, 1.14, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff8a66,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  warnOuterGlow.rotation.x = -Math.PI / 2;
  warnOuterGlow.position.y = 0.21;
  scene.add(warnOuterGlow);

  const warnInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.0, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  warnInnerRing.rotation.x = -Math.PI / 2;
  warnInnerRing.position.y = 0.24;
  scene.add(warnInnerRing);

  function hideBossTelegraph() {
    warnDisc.material.opacity = 0;
    warnRing.material.opacity = 0;
    warnOuterGlow.material.opacity = 0;
    warnInnerRing.material.opacity = 0;
    parryFlash.material.opacity = 0;
  }

  function setBossTelegraphStyle(pos, discHex, ringHex, glowHex) {
    warnDisc.position.set(pos.x, 0.2, pos.z);
    warnRing.position.set(pos.x, 0.23, pos.z);
    warnOuterGlow.position.set(pos.x, 0.21, pos.z);
    warnInnerRing.position.set(pos.x, 0.24, pos.z);
    warnDisc.material.color.setHex(discHex);
    warnRing.material.color.setHex(ringHex);
    warnOuterGlow.material.color.setHex(glowHex);
    warnInnerRing.material.color.setHex(ringHex);
  }

  function updateBossTelegraphVisual(p, radius, sparkColor, dt) {
    const pulse = 0.5 + 0.5 * Math.sin(bossAnimTime * 16.0);
    warnRing.scale.setScalar(radius);
    warnRing.material.opacity = 0.78 + pulse * 0.22;

    warnOuterGlow.scale.setScalar(radius * (1.02 + pulse * 0.06));
    warnOuterGlow.material.opacity = 0.24 + pulse * 0.22;

    const fillR = Math.max(0.15, radius * p);
    warnDisc.scale.setScalar(fillR);
    warnDisc.material.opacity = 0.22 + p * 0.22 + pulse * 0.08;

    warnInnerRing.scale.setScalar(fillR);
    warnInnerRing.material.opacity = 0.65 + p * 0.35;

    bossTelegraphSparkCd -= dt;
    if (bossTelegraphSparkCd <= 0) {
      bossTelegraphSparkCd = 0.09;
      spawnTelegraphSparks(warnRing.position, radius, sparkColor, 3);
    }
  }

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
    if (boss.hitFlash > 0) {
      bossArmorMat.emissive.setHex(0x88f4ff);
      bossArmorMat.emissiveIntensity = 1.45;
      bossDarkIronMat.emissive.setHex(0x6be8ff);
      bossDarkIronMat.emissiveIntensity = 1.15;
    } else if (boss.chillTimer > 0) {
      bossArmorMat.emissive.setHex(0x1b5c7a);
      bossArmorMat.emissiveIntensity = 0.9;
      bossDarkIronMat.emissive.setHex(0x14455c);
      bossDarkIronMat.emissiveIntensity = 0.7;
    } else if (boss.markedTimer > 0) {
      bossArmorMat.emissive.setHex(0x8a540e);
      bossArmorMat.emissiveIntensity = 0.9;
      bossDarkIronMat.emissive.setHex(0x633b08);
      bossDarkIronMat.emissiveIntensity = 0.7;
    } else if (boss.scannedTimer > 0) {
      bossArmorMat.emissive.setHex(0x4b2a9e);
      bossArmorMat.emissiveIntensity = 0.95;
      bossDarkIronMat.emissive.setHex(0x361e73);
      bossDarkIronMat.emissiveIntensity = 0.75;
    } else {
      bossArmorMat.emissive.setHex(0x000000);
      bossArmorMat.emissiveIntensity = 1.0;
      bossDarkIronMat.emissive.setHex(0x000000);
      bossDarkIronMat.emissiveIntensity = 1.0;
    }
    const coreHex = boss.scannedTimer > 0 ? 0xd2a8ff : boss.markedTimer > 0 ? 0xffd466 : 0x52f0ff;
    bossCoreMat.emissive.setHex(coreHex);
    bCoreHalo.material.color.setHex(coreHex);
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
    boss.hitFlash = 0;
    boss.patternIdx = 0;
    refreshBossVisual();
    bossGroup.position.set(17.5, 0.15, 11.5);
    bBodyPivot.position.set(0, 1.25, 0);
    bBodyPivot.rotation.set(0, 0, 0);
    bArmPivot.rotation.set(0, 0, 0);
    bLeftArmPivot.rotation.set(0, 0, 0);
    bHeadGroup.rotation.set(0, 0, 0);
    bossGroup.visible = true;
    hideBossTelegraph();
  }

  function clearAll() {
    for (const z of zombies) scene.remove(z.mesh);
    zombies.length = 0;
    boss.active = false;
    boss.chillTimer = 0;
    boss.markedTimer = 0;
    boss.scannedTimer = 0;
    boss.hitFlash = 0;
    refreshBossVisual();
    bossGroup.visible = false;
    hideBossTelegraph();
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
    hideBossTelegraph();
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
    boss.hitFlash = isWeakpoint ? 0.14 : 0.1;
    refreshBossVisual();
    sfx.hit(isWeakpoint || boss.state === 'groggy');
    spawnSparks(
      bossGroup.position.clone().add(new THREE.Vector3(0, 2.2, 0)),
      isWeakpoint ? 0x70f3ff : boss.markedTimer > 0 ? 0xffd466 : 0xffb854,
      isWeakpoint ? 8 : 5
    );
    if (boss.hp <= 0) {
      boss.active = false;
      boss.chillTimer = 0;
      boss.markedTimer = 0;
      boss.scannedTimer = 0;
      boss.hitFlash = 0;
      refreshBossVisual();
      bossGroup.visible = false;
      hideBossTelegraph();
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
    z.hitFlash = 0.11;
    z.stagger = Math.min(1.0, (z.stagger || 0) + (opts.isCrit ? 0.95 : 0.65));
    z.staggerDir = Math.random() < 0.5 ? -1 : 1;
    refreshZombieVisual(z);
    if (knockDir) z.knockVel.addScaledVector(knockDir, knockForce);
    spawnSparks(
      z.mesh.position.clone().add(new THREE.Vector3(0, 1.15, 0)),
      z.freezeTimer > 0 ? 0x7be8ff : z.markedTimer > 0 ? 0xffd466 : z.scannedTimer > 0 ? 0xb48cff : 0xa8f4ff,
      opts.isCrit ? 7 : 4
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
    bossAnimTime += dt;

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
      } else if (v.type === 'rise_spark') {
        v.mesh.position.addScaledVector(v.vel, dt);
        v.mesh.rotation.y += dt * 7;
        v.mesh.rotation.x += dt * 5;
        v.mesh.scale.setScalar(1 - t * 0.55);
        v.mesh.material.opacity = (1 - t) * 0.92;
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

    // 3) 서리 좀비 AI (바리케이드 6개 대응 + 스태거 틸트 + 갈퀴손/보행 애니메이션)
    const barDmgReduction = hooks.barricadeDmgReduction || 0;
    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i];
      z.atkCd = Math.max(0, z.atkCd - dt);
      z.atkAnim = Math.max(0, (z.atkAnim || 0) - dt);
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.stagger = Math.max(0, (z.stagger || 0) - dt * 5.2);
      if (z.markedTimer > 0) z.markedTimer = Math.max(0, z.markedTimer - dt);
      if (z.scannedTimer > 0) z.scannedTimer = Math.max(0, z.scannedTimer - dt);

      // 넉백 감쇠
      if (z.knockVel.lengthSq() > 0.02) {
        z.mesh.position.addScaledVector(z.knockVel, dt);
        z.knockVel.multiplyScalar(Math.max(0, 1 - dt * 10));
      }

      const gy = z.onDeck ? 1.0 : 0.1;
      z.mesh.position.y += (gy - z.mesh.position.y) * Math.min(1, dt * 8);

      const bp = z.parts.bodyPivot;
      const baseHunch = z.baseHunch ?? 0.28;
      const stagBack = (z.stagger || 0) * 0.48;
      const stagRoll = (z.stagger || 0) * (z.staggerDir || 1) * 0.36;

      // 빙결 상태: 푸른 얼음 재질 유지 + 이동/공격 정지 (피격 플래시/스태거는 유지)
      if (z.freezeTimer > 0) {
        z.freezeTimer = Math.max(0, z.freezeTimer - dt);
        refreshZombieVisual(z);
        z.mesh.rotation.z = 0;
        if (bp) {
          bp.rotation.x = baseHunch - stagBack;
          bp.rotation.z = stagRoll;
        }
        continue;
      }
      refreshZombieVisual(z);

      z.wobble += dt * (z.kind === 'runner' ? 12.5 : z.kind === 'brute' ? 6.8 : 9.2);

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
      const stride = Math.sin(z.wobble);
      const atkSwing = z.atkAnim > 0 ? Math.sin((z.atkAnim / 0.28) * Math.PI) : 0;

      if (dist > 1.05) {
        dir.normalize();
        z.mesh.position.addScaledVector(dir, z.speed * dt);
        z.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        z.mesh.rotation.z = stride * 0.065;
        if (z.parts.legL && z.parts.legR) {
          z.parts.legL.rotation.x = stride * 0.42;
          z.parts.legR.rotation.x = -stride * 0.42;
        }
      } else if (z.atkCd <= 0) {
        z.atkCd = 1.15;
        z.atkAnim = 0.28;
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

      if (bp) {
        bp.rotation.x = baseHunch + Math.abs(stride) * 0.06 + atkSwing * 0.28 - stagBack;
        bp.rotation.z = stride * 0.08 + stagRoll;
      }
      if (z.parts.armLPivot && z.parts.armRPivot) {
        z.parts.armLPivot.rotation.x = -0.15 + stride * 0.22 - atkSwing * 0.85 - stagBack * 0.5;
        z.parts.armRPivot.rotation.x = -0.15 - stride * 0.22 - atkSwing * 0.85 - stagBack * 0.5;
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

      // 빛나는 가슴 약점 코어 맥동 애니메이션 (Bloom 대응)
      bCore.rotation.y += bDt * (boss.state === 'groggy' ? 4.4 : 2.5);
      bCore.rotation.x = Math.sin(bossAnimTime * 2.2) * 0.2;
      bCoreCage.rotation.z -= bDt * 1.4;
      const corePulse = 1.0 + 0.14 * Math.sin(bossAnimTime * (boss.state === 'groggy' ? 9.5 : 5.5));
      const groggyCoreBoost = boss.state === 'groggy' ? 1.2 : 1.0;
      bCore.scale.setScalar(corePulse * groggyCoreBoost);
      bossCoreMat.emissiveIntensity = (boss.state === 'groggy' ? 3.2 : 2.4) * corePulse;
      bCoreHalo.scale.setScalar((boss.state === 'groggy' ? 2.9 : 2.2) * corePulse);
      bCoreHalo.material.opacity = 0.58 + 0.24 * Math.sin(bossAnimTime * 5.5);

      const toPlayer = player.root.position.clone().sub(bossGroup.position);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      const dir = dist > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(-1, 0, 0);
      const hitJolt = boss.hitFlash > 0 ? -boss.hitFlash * 0.9 : 0;

      if (boss.state === 'groggy') {
        boss.timer -= dt;
        boss.groggy = Math.max(0, boss.timer);
        // 극적인 그로기 무릎 꿇기 자세 (가슴 약점 코어 노출)
        bossGroup.position.y += (-0.42 - bossGroup.position.y) * Math.min(1, dt * 8);
        bBodyPivot.position.y += (0.98 - bBodyPivot.position.y) * Math.min(1, dt * 8);
        const tremble = Math.sin(bossAnimTime * 26) * 0.025;
        bBodyPivot.rotation.x += (0.52 + hitJolt - bBodyPivot.rotation.x) * Math.min(1, dt * 10);
        bBodyPivot.rotation.y *= Math.max(0, 1 - dt * 8);
        bBodyPivot.rotation.z = tremble;
        bHeadGroup.rotation.x += (0.45 - bHeadGroup.rotation.x) * Math.min(1, dt * 8);
        bArmPivot.rotation.x += (0.95 - bArmPivot.rotation.x) * Math.min(1, dt * 8);
        bArmPivot.rotation.z += (0.28 - bArmPivot.rotation.z) * Math.min(1, dt * 8);
        bLeftArmPivot.rotation.x += (0.72 - bLeftArmPivot.rotation.x) * Math.min(1, dt * 8);
        bLegL.rotation.x = -0.35;
        bLegR.rotation.x = 0.45;
        if (boss.timer <= 0) {
          bossGroup.position.y = 0.15;
          bBodyPivot.position.y = 1.25;
          boss.state = 'chase';
          boss.atkCd = 1.3;
        }
      } else if (boss.state === 'chase') {
        bossGroup.position.y += (0.15 - bossGroup.position.y) * Math.min(1, dt * 8);
        bBodyPivot.position.y += (1.25 - bBodyPivot.position.y) * Math.min(1, dt * 8);
        boss.atkCd -= bDt;
        bossGroup.rotation.y = Math.atan2(dir.x, dir.z);

        const walking = dist > 4.0;
        const stomp = walking ? Math.sin(bossAnimTime * 5.2) : 0;
        if (walking) {
          bossGroup.position.addScaledVector(dir, 3.8 * bDt);
          bBodyPivot.position.y = 1.25 + Math.abs(stomp) * 0.08;
        }
        bLegL.rotation.x = stomp * 0.32;
        bLegR.rotation.x = -stomp * 0.32;
        bBodyPivot.rotation.x += (0.08 + hitJolt - bBodyPivot.rotation.x) * Math.min(1, dt * 8);
        bBodyPivot.rotation.y += (stomp * 0.08 - bBodyPivot.rotation.y) * Math.min(1, dt * 8);
        bBodyPivot.rotation.z += (stomp * 0.05 - bBodyPivot.rotation.z) * Math.min(1, dt * 8);
        bHeadGroup.rotation.x *= Math.max(0, 1 - dt * 8);
        bArmPivot.rotation.x *= Math.max(0, 1 - bDt * 8);
        bArmPivot.rotation.z *= Math.max(0, 1 - bDt * 8);
        bLeftArmPivot.rotation.x += (-stomp * 0.25 - bLeftArmPivot.rotation.x) * Math.min(1, dt * 8);

        if (boss.atkCd <= 0 && !player.state.dead) {
          // 패턴 순환: 붉은 장판 → 파트너 합동 타이밍 대기술 → 서리 부채꼴
          const pat = boss.patternIdx % 3;
          boss.patternIdx++;
          bossTelegraphSparkCd = 0;
          if (pat === 0) {
            boss.state = 'slam_wind';
            boss.timer = 1.3;
            boss.warnPos.copy(player.root.position);
            boss.warnPos.y = 0.18;
            boss.warnR = 5.4;
            setBossTelegraphStyle(boss.warnPos, 0xff3838, 0xff6b52, 0xff9470);
            sfx.bossWarn(false);
            if (onEvent) onEvent('boss_warn_red');
          } else if (pat === 1) {
            boss.state = 'mega_wind';
            boss.timer = 1.55;
            boss.lungeDir.copy(dir);
            const megaPos = new THREE.Vector3(
              bossGroup.position.x + dir.x * 3.5,
              0.2,
              bossGroup.position.z + dir.z * 3.5
            );
            boss.warnR = 5.6;
            setBossTelegraphStyle(megaPos, 0xffcf40, 0xffe885, 0xfff3b0);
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
            setBossTelegraphStyle(boss.warnPos, 0x52c8ff, 0xa8ebff, 0x70f3ff);
            sfx.bossWarn(false);
          }
        }
      } else if (boss.state === 'slam_wind') {
        boss.timer -= bDt;
        const p = 1 - Math.max(0, boss.timer) / 1.3;
        // 묵직하게 상체를 뒤로 젖히며 닻을 머리 위로 치켜드는 와인드업
        bBodyPivot.rotation.x = -0.3 * p + hitJolt;
        bBodyPivot.rotation.y = -0.36 * p;
        bBodyPivot.rotation.z = -0.1 * p;
        bArmPivot.rotation.x = -2.05 * p;
        bArmPivot.rotation.z = -0.24 * p;
        bLeftArmPivot.rotation.x = -0.55 * p;
        updateBossTelegraphVisual(p, boss.warnR, 0xff6b52, bDt);
        if (boss.timer <= 0) {
          hideBossTelegraph();
          bBodyPivot.rotation.x = 0.42;
          bBodyPivot.rotation.y = 0.25;
          bArmPivot.rotation.x = 1.05;
          bArmPivot.rotation.z = 0.08;
          sfx.bossSlam();
          spawnRing(boss.warnPos, boss.warnR, 0xff4c38, 0.42);
          spawnSparks(boss.warnPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xff7048, 12);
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
        // 대기술 돌진 웅크림 + 거대 닻 후방 풀스윙 와인드업
        bBodyPivot.position.y = 1.25 - 0.16 * p;
        bBodyPivot.rotation.x = -0.22 * p + hitJolt;
        bBodyPivot.rotation.y = -0.55 * p;
        bArmPivot.rotation.x = -2.15 * p;
        bArmPivot.rotation.z = -0.45 * p;
        bLeftArmPivot.rotation.x = -0.75 * p;
        parryFlash.material.opacity = 0.6 + Math.sin(p * Math.PI) * 0.4;
        parryFlash.scale.setScalar(4.8 + Math.sin(bossAnimTime * 18) * 0.8);
        updateBossTelegraphVisual(p, boss.warnR, 0xffe066, bDt);
        if (boss.timer <= 0) {
          hideBossTelegraph();
          bBodyPivot.position.y = 1.25;
          bBodyPivot.rotation.x = 0.46;
          bBodyPivot.rotation.y = 0.42;
          bossGroup.position.addScaledVector(boss.lungeDir, 4.4);
          bossGroup.position.x = THREE.MathUtils.clamp(bossGroup.position.x, 6.2, 25);
          bossGroup.position.z = THREE.MathUtils.clamp(bossGroup.position.z, -12, 18);
          bArmPivot.rotation.x = 1.1;
          bArmPivot.rotation.z = 0.2;
          sfx.bossSlam();
          spawnRing(bossGroup.position, 5.4, 0xffd452, 0.42);
          spawnSparks(bossGroup.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xffe066, 14);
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
        // 횡방향 서리 충격파 와인드업
        bBodyPivot.rotation.x = -0.14 * p + hitJolt;
        bBodyPivot.rotation.y = -0.68 * p;
        bArmPivot.rotation.x = -1.25 * p;
        bArmPivot.rotation.z = -0.62 * p;
        bLeftArmPivot.rotation.x = 0.35 * p;
        updateBossTelegraphVisual(p, boss.warnR, 0x70f3ff, bDt);
        if (boss.timer <= 0) {
          hideBossTelegraph();
          bBodyPivot.rotation.x = 0.32;
          bBodyPivot.rotation.y = 0.55;
          bArmPivot.rotation.x = 0.78;
          bArmPivot.rotation.z = 0.45;
          sfx.bossSlam();
          spawnRing(boss.warnPos, boss.warnR, 0x6ce2ff, 0.4);
          spawnSparks(boss.warnPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x8ef2ff, 12);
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
        // 내려찍기 후 자세 복구
        bBodyPivot.rotation.x += (0.08 + hitJolt - bBodyPivot.rotation.x) * Math.min(1, bDt * 4.5);
        bBodyPivot.rotation.y *= Math.max(0, 1 - bDt * 4.5);
        bBodyPivot.rotation.z *= Math.max(0, 1 - bDt * 5);
        bArmPivot.rotation.x += (0.15 - bArmPivot.rotation.x) * Math.min(1, bDt * 3.8);
        bArmPivot.rotation.z *= Math.max(0, 1 - bDt * 4.5);
        bLeftArmPivot.rotation.x *= Math.max(0, 1 - bDt * 5);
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
