import * as THREE from 'three';

function makeGlowSprite(tex, color, scale, opacity = 0.8) {
  const mat = new THREE.SpriteMaterial({
    map: tex,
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

export const FURNITURE_CATALOG = [
  {
    id: 'firewood',
    name: '벽난로 장작더미',
    icon: '🪵',
    cost: 12,
    comfort: 15,
    desc: '난로 옆 마른 참나무 장작. 실내 온기가 한층 깊어져요.',
  },
  {
    id: 'cat_cushion',
    name: '고양이 방석',
    icon: '🐾',
    cost: 14,
    comfort: 16,
    desc: '기차 고양이 모카가 제일 좋아하는 폭신한 털 방석.',
  },
  {
    id: 'rug',
    name: '푹신한 러그',
    icon: '🧶',
    cost: 16,
    comfort: 18,
    desc: '찬 기운을 막아주는 두툼한 손뜨개 중앙 러그.',
  },
  {
    id: 'warm_lamp',
    name: '따뜻한 스탠드',
    icon: '🪔',
    cost: 20,
    comfort: 20,
    desc: '호박빛이 은은하게 번지는 빈티지 플로어 스탠드.',
  },
  {
    id: 'bookshelf',
    name: '책장',
    icon: '📚',
    cost: 22,
    comfort: 22,
    desc: '동화책과 생존 일지가 나란히 꽂힌 원목 책장.',
  },
  {
    id: 'planter',
    name: '온실 화분',
    icon: '🪴',
    cost: 24,
    comfort: 25,
    desc: '설원 속에서 작은 초록빛을 피우는 유리 온실 화분.',
  },
  {
    id: 'medkit_box',
    name: '구급함',
    icon: '🧰',
    cost: 26,
    comfort: 24,
    desc: '붕대와 비상약이 정돈된 벽걸이 구급함.',
  },
  {
    id: 'tool_rack',
    name: '공구 벽걸이',
    icon: '🔧',
    cost: 28,
    comfort: 26,
    desc: '무기와 방어 시설 정비를 돕는 벽걸이 공구 보드.',
  },
];

const COMFORT_TIERS = [
  {
    tier: 0,
    minScore: 0,
    buffs: { maxHpBonus: 0, staminaRegenMult: 1.0, atkMult: 1.0, extraKits: 0, scrapMult: 1.0 },
  },
  {
    tier: 1,
    minScore: 30,
    buffs: { maxHpBonus: 15, staminaRegenMult: 1.0, atkMult: 1.0, extraKits: 1, scrapMult: 1.0 },
  },
  {
    tier: 2,
    minScore: 65,
    buffs: { maxHpBonus: 15, staminaRegenMult: 1.2, atkMult: 1.0, extraKits: 1, scrapMult: 1.0 },
  },
  {
    tier: 3,
    minScore: 105,
    buffs: { maxHpBonus: 20, staminaRegenMult: 1.2, atkMult: 1.12, extraKits: 1, scrapMult: 1.0 },
  },
  {
    tier: 4,
    minScore: 145,
    buffs: { maxHpBonus: 30, staminaRegenMult: 1.25, atkMult: 1.15, extraKits: 2, scrapMult: 1.2 },
  },
];

const DAY_CHEERS = [
  '꼬마: "우리 기차 안은 세상에서 제일 따뜻해요! 오늘도 힘내요!"',
  '기차 고양이 모카가 가르릉거리며 손에 머리를 부빕니다.',
  '꼬마: "난로 불빛이 포근해요! 바깥 조심해서 다녀오세요!"',
  '모카가 꼬리를 살랑살랑 흔들며 앞발을 꾹꾹 누릅니다.',
];

const COZY_CHEERS = [
  '꼬마: "집이 점점 더 예뻐져요! 덕분에 하나도 안 추워요!"',
  '모카가 따뜻한 방석 위에서 기분 좋게 기지개를 켭니다!',
  '꼬마: "여기가 진짜 우리 집 같아요! 최고예요!"',
];

const THREAT_LINES = [
  '꼬마: "바깥 소리가 무서워요... 우리 기차를 지켜주세요!"',
  '모카가 난로 옆에 바짝 웅크린 채 부들부들 떨고 있어요!',
];

export function createFamilyAndDeco(scene, tex, world) {
  const parent = world?.trainGroup || scene;
  const rootGroup = new THREE.Group();
  parent.add(rootGroup);

  const familyPos = new THREE.Vector3(-0.62, 1.0, -3.38);

  // === 1. 보호해야 할 가족: 꼬마 생존자 + 기차 고양이 '모카' ===
  const childGroup = new THREE.Group();
  childGroup.position.set(-0.85, 1.0, -3.22);
  childGroup.rotation.y = 0.55;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdfc4, roughness: 0.72 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xf08c82, roughness: 0.8 });
  const coatMat = new THREE.MeshStandardMaterial({
    map: tex.parka,
    color: 0xd98a4a,
    roughness: 0.86,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    map: tex.knit,
    color: 0xc9423a,
    roughness: 0.9,
  });
  const beanieMat = new THREE.MeshStandardMaterial({
    map: tex.knit,
    color: 0xe3a84f,
    roughness: 0.9,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.85 });
  const darkEyeMat = new THREE.MeshBasicMaterial({ color: 0x1d1a1a });

  const childBodyPivot = new THREE.Group();
  childGroup.add(childBodyPivot);

  // 작은 부츠 + 다리
  for (const lx of [-0.1, 0.1]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.16), bootMat);
    boot.position.set(lx, 0.08, 0.02);
    childBodyPivot.add(boot);
  }

  // 두툼한 방한 코트 몸통
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.44, 10), coatMat);
  torso.position.y = 0.36;
  torso.castShadow = true;
  childBodyPivot.add(torso);

  // 팔 (좌/우 피벗)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.2, 0.5, 0);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 6), coatMat);
  leftArm.position.y = -0.1;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.2, 0.5, 0);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 6), coatMat);
  rightArm.position.y = -0.1;
  rightArmPivot.add(rightArm);
  childBodyPivot.add(leftArmPivot, rightArmPivot);

  // 따뜻한 빨간 목도리
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.055, 8, 14), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.58;
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.05), scarfMat);
  scarfTail.position.set(0.1, 0.46, 0.16);
  scarfTail.rotation.z = -0.15;
  childBodyPivot.add(scarfRing, scarfTail);

  // 동그란 귀여운 머리 + 볼터치 + 눈 + 털모자
  const childHead = new THREE.Group();
  childHead.position.y = 0.77;
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
  headSphere.castShadow = true;
  childHead.add(headSphere);

  for (const ex of [-0.068, 0.068]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), darkEyeMat);
    eye.position.set(ex, 0.01, 0.172);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), cheekMat);
    cheek.scale.set(1.2, 0.65, 0.4);
    cheek.position.set(ex * 1.45, -0.035, 0.158);
    childHead.add(eye, cheek);
  }

  // 비니 모자 + 방울
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    beanieMat
  );
  beanie.position.y = 0.02;
  const beanieRim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.038, 6, 14), beanieMat);
  beanieRim.rotation.x = Math.PI / 2;
  beanieRim.position.y = 0.05;
  const pompom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.95 }));
  pompom.position.set(0, 0.24, -0.02);
  childHead.add(beanie, beanieRim, pompom);
  childBodyPivot.add(childHead);
  rootGroup.add(childGroup);

  // === 기차 고양이 '모카' (난로 옆에 웅크리고 앉아 꼬리 살랑살랑) ===
  const catGroup = new THREE.Group();
  catGroup.position.set(-0.32, 1.0, -3.58);
  catGroup.rotation.y = -0.5;

  const catFurMat = new THREE.MeshStandardMaterial({ color: 0xd68945, roughness: 0.88 });
  const catCreamMat = new THREE.MeshStandardMaterial({ color: 0xf5e6cf, roughness: 0.9 });
  const catNoseMat = new THREE.MeshStandardMaterial({ color: 0xe88b94, roughness: 0.7 });

  const catBodyPivot = new THREE.Group();
  catGroup.add(catBodyPivot);

  const catBody = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), catFurMat);
  catBody.scale.set(0.95, 0.82, 1.25);
  catBody.position.set(0, 0.14, 0);
  catBody.castShadow = true;
  const catChest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), catCreamMat);
  catChest.position.set(0, 0.15, 0.14);
  catBodyPivot.add(catBody, catChest);

  // 고양이 머리 + 쫑긋 귀
  const catHead = new THREE.Group();
  catHead.position.set(0, 0.27, 0.16);
  const catHeadMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), catFurMat);
  catHead.add(catHeadMesh);
  for (const sx of [-0.075, 0.075]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), catFurMat);
    ear.position.set(sx, 0.11, 0);
    ear.rotation.z = -sx * 2.2;
    catHead.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), darkEyeMat);
    eye.position.set(sx * 0.65, 0.015, 0.112);
    catHead.add(eye);
  }
  const catNose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), catNoseMat);
  catNose.position.set(0, -0.015, 0.122);
  catHead.add(catNose);
  catBodyPivot.add(catHead);

  // 앞발 2개
  for (const px of [-0.065, 0.065]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), catCreamMat);
    paw.scale.set(1, 0.6, 1.3);
    paw.position.set(px, 0.03, 0.19);
    catBodyPivot.add(paw);
  }

  // 살랑이는 고양이 꼬리
  const catTailPivot = new THREE.Group();
  catTailPivot.position.set(0, 0.14, -0.18);
  const tail1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 4, 6), catFurMat);
  tail1.position.set(0, 0.08, -0.06);
  tail1.rotation.x = -0.6;
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), catCreamMat);
  tailTip.position.set(0, 0.18, -0.13);
  catTailPivot.add(tail1, tailTip);
  catBodyPivot.add(catTailPivot);
  rootGroup.add(catGroup);

  // 쓰다듬기/인사 시 떠오르는 따뜻한 반짝이 파티클 풀
  const cheerSprites = [];
  for (let i = 0; i < 6; i++) {
    const sp = makeGlowSprite(tex.glow, i % 2 === 0 ? 0xffa8c2 : 0xffe08a, 0.42, 0);
    sp.visible = false;
    rootGroup.add(sp);
    cheerSprites.push({ sp, age: 1, vx: 0, vy: 0, vz: 0 });
  }

  function spawnCheerBurst() {
    for (let i = 0; i < cheerSprites.length; i++) {
      const c = cheerSprites[i];
      const ang = (i / cheerSprites.length) * Math.PI * 2;
      c.age = 0;
      c.sp.visible = true;
      c.sp.position.set(
        familyPos.x + Math.cos(ang) * 0.25,
        1.55 + Math.random() * 0.25,
        familyPos.z + Math.sin(ang) * 0.25
      );
      c.vx = Math.cos(ang) * 0.35;
      c.vy = 0.75 + Math.random() * 0.4;
      c.vz = Math.sin(ang) * 0.35;
    }
  }

  // === 2. 아늑한 가구 배치 시스템 ===
  const decoGroup = new THREE.Group();
  rootGroup.add(decoGroup);

  const placedIds = new Set();
  const popAnims = [];
  let warmLampGlow = null;

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x9c6e44, roughness: 0.8 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x5c3e26, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, color: 0x4f5a64, metalness: 0.6, roughness: 0.5 });

  function buildFurnitureMesh(itemId) {
    const g = new THREE.Group();

    if (itemId === 'firewood') {
      // 난로 옆 장작더미 + 철제 거치대
      g.position.set(-1.62, 1.0, -4.35);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.36), ironMat);
      rack.position.y = 0.04;
      g.add(rack);
      const logMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x7a5030, roughness: 0.92 });
      const logGeo = new THREE.CylinderGeometry(0.065, 0.07, 0.44, 7);
      const coords = [
        [-0.14, 0.12], [0, 0.12], [0.14, 0.12],
        [-0.08, 0.24], [0.08, 0.24],
        [0, 0.35],
      ];
      for (const [lx, ly] of coords) {
        const log = new THREE.Mesh(logGeo, logMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(lx, ly, 0);
        g.add(log);
      }
    } else if (itemId === 'cat_cushion') {
      // 모카 전용 폭신한 방석 (고양이 바로 아래!)
      g.position.set(-0.32, 1.0, -3.58);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.12, 14),
        new THREE.MeshStandardMaterial({ map: tex.knit, color: 0xb85244, roughness: 0.94 })
      );
      base.position.y = 0.06;
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.06, 14),
        new THREE.MeshStandardMaterial({ color: 0xf0dcc0, roughness: 0.95 })
      );
      top.position.y = 0.12;
      g.add(base, top);
    } else if (itemId === 'rug') {
      // 중앙 푹신한 직조 러그
      g.position.set(-0.75, 1.025, -1.65);
      const outer = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.03, 1.95),
        new THREE.MeshStandardMaterial({ map: tex.knit, color: 0x3b625c, roughness: 0.95 })
      );
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 0.036, 1.62),
        new THREE.MeshStandardMaterial({ color: 0xd49b54, roughness: 0.92 })
      );
      const center = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.04, 1.12),
        new THREE.MeshStandardMaterial({ color: 0x994236, roughness: 0.94 })
      );
      g.add(outer, inner, center);
    } else if (itemId === 'warm_lamp') {
      // 따뜻한 빈티지 플로어 스탠드 (실시간 라이트 추가 없이 emissive + glow 스프라이트)
      g.position.set(0.02, 1.0, -4.32);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 10), ironMat);
      base.position.y = 0.03;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.48, 8), ironMat);
      pole.position.y = 0.78;
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.28, 0.34, 10, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xffd599,
          emissive: 0xff9e3d,
          emissiveIntensity: 1.1,
          side: THREE.DoubleSide,
          roughness: 0.6,
        })
      );
      shade.position.y = 1.56;
      warmLampGlow = makeGlowSprite(tex.glow, 0xffb152, 2.3, 0.75);
      warmLampGlow.position.set(0, 1.52, 0);
      g.add(base, pole, shade, warmLampGlow);
    } else if (itemId === 'bookshelf') {
      // 뒤쪽 벽 원목 책장 + 알록달록 책들
      g.position.set(-1.55, 1.0, 0.24);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.38, 0.34), darkWoodMat);
      frame.position.y = 0.69;
      frame.castShadow = true;
      g.add(frame);
      const bookColors = [0xc94f42, 0x4b7a6b, 0xd6a145, 0x4f6c94, 0x8f5678];
      for (let row = 0; row < 3; row++) {
        const sy = 0.28 + row * 0.4;
        for (let b = 0; b < 5; b++) {
          const bh = 0.22 + ((row * 3 + b) % 3) * 0.03;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, bh, 0.24),
            new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length], roughness: 0.85 })
          );
          book.position.set(-0.34 + b * 0.17, sy + bh / 2 - 0.1, -0.06);
          g.add(book);
        }
      }
    } else if (itemId === 'planter') {
      // 유리 온실 화분 + 초록 잎사귀 + 작은 노란 꽃
      g.position.set(-0.38, 1.0, 0.18);
      const pot = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.38, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xa6583a, roughness: 0.86 })
      );
      pot.position.y = 0.19;
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.06, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 })
      );
      soil.position.y = 0.38;
      g.add(pot, soil);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x478c52, roughness: 0.78 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffd95c, emissive: 0x6b5010, roughness: 0.5 });
      for (let i = 0; i < 4; i++) {
        const lx = -0.2 + i * 0.13;
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), leafMat);
        bush.position.set(lx, 0.52 + (i % 2) * 0.06, (i % 2 === 0 ? -0.04 : 0.04));
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), flowerMat);
        flower.position.set(lx, 0.65 + (i % 2) * 0.05, 0);
        g.add(bush, flower);
      }
    } else if (itemId === 'medkit_box') {
      // 앞쪽 벽걸이 구급함 (흰색 + 선명한 빨간 십자)
      g.position.set(-0.08, 2.08, -4.7);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.38, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.45 })
      );
      const crossMat = new THREE.MeshBasicMaterial({ color: 0xd93838 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.03), crossMat);
      c1.position.z = 0.085;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.03), crossMat);
      c2.position.z = 0.085;
      g.add(box, c1, c2);
    } else if (itemId === 'tool_rack') {
      // 작업대 위 벽걸이 공구 보드
      g.position.set(-2.92, 2.22, -1.1);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 1.25), woodMat);
      g.add(board);
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa8b5, metalness: 0.72, roughness: 0.35 });
      for (let i = 0; i < 4; i++) {
        const tool = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.07), i % 2 === 0 ? steelMat : ironMat);
        tool.position.set(0.05, 0.02, -0.38 + i * 0.25);
        g.add(tool);
      }
      const gear = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 10), new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.65, roughness: 0.35 }));
      gear.rotation.y = Math.PI / 2;
      gear.position.set(0.05, -0.14, 0.42);
      g.add(gear);
    }

    return g;
  }

  function getComfortState() {
    let score = 0;
    for (const item of FURNITURE_CATALOG) {
      if (placedIds.has(item.id)) score += item.comfort;
    }
    let current = COMFORT_TIERS[0];
    let nextTierScore = null;
    for (let i = 0; i < COMFORT_TIERS.length; i++) {
      if (score >= COMFORT_TIERS[i].minScore) {
        current = COMFORT_TIERS[i];
        nextTierScore = COMFORT_TIERS[i + 1] ? COMFORT_TIERS[i + 1].minScore : null;
      }
    }
    return {
      score,
      tier: current.tier,
      buffs: { ...current.buffs },
      nextTierScore,
    };
  }

  function buyAndPlace(itemId, scrapObj) {
    const item = FURNITURE_CATALOG.find((it) => it.id === itemId);
    if (!item) return { ok: false, reason: 'unknown_item' };
    if (placedIds.has(itemId)) return { ok: false, reason: 'already_placed' };

    const key = scrapObj && typeof scrapObj.scrap === 'number' ? 'scrap' : 'value';
    const currentScrap = scrapObj && typeof scrapObj[key] === 'number' ? scrapObj[key] : 0;
    if (currentScrap < item.cost) {
      return { ok: false, reason: 'not_enough_scrap', need: item.cost };
    }
    if (scrapObj) scrapObj[key] = currentScrap - item.cost;

    placedIds.add(itemId);
    const mesh = buildFurnitureMesh(itemId);
    mesh.scale.setScalar(0.01);
    decoGroup.add(mesh);
    popAnims.push({ mesh, t: 0 });

    // 새 가구를 놓으면 가족도 신나서 점프!
    cheerTimer = Math.max(cheerTimer, 1.1);
    spawnCheerBurst();

    return {
      ok: true,
      item,
      comfort: getComfortState(),
    };
  }

  function getCatalog() {
    return FURNITURE_CATALOG.map((item) => ({
      ...item,
      placed: placedIds.has(item.id),
    }));
  }

  function getPlacedIds() {
    return Array.from(placedIds);
  }

  // === 3. 상호작용 & 애니메이션 루프 ===
  let animTime = 0;
  let cheerTimer = 0;
  let cheerIdx = 0;
  let lastIsDay = true;
  let lastIsThreatened = false;

  function interact(playerPos) {
    if (!playerPos) return { ok: false, reason: 'no_pos', message: null };
    const dx = playerPos.x - familyPos.x;
    const dz = playerPos.z - familyPos.z;
    if (dx * dx + dz * dz > 2.85 * 2.85) {
      return { ok: false, reason: 'too_far', message: null };
    }

    cheerTimer = 1.45;
    spawnCheerBurst();

    let pool = DAY_CHEERS;
    if (!lastIsDay && lastIsThreatened) {
      pool = THREAT_LINES;
    } else if (getComfortState().tier >= 2 && cheerIdx % 2 === 1) {
      pool = COZY_CHEERS;
    }
    const message = pool[cheerIdx % pool.length];
    cheerIdx++;
    return {
      ok: true,
      kind: !lastIsDay && lastIsThreatened ? 'comfort' : 'pet',
      message,
    };
  }

  function update(dt, isDay = false, isThreatened = false) {
    animTime += dt;
    lastIsDay = !!isDay;
    lastIsThreatened = !!isThreatened;
    if (cheerTimer > 0) cheerTimer = Math.max(0, cheerTimer - dt);

    const scared = !isDay && isThreatened;
    const catBaseY = placedIds.has('cat_cushion') ? 1.14 : 1.0;

    if (scared) {
      // 위험 상황: 난로 옆에 웅크리고 부들부들 떨림
      const shiver = Math.sin(animTime * 42) * 0.022;
      childGroup.position.set(-0.85 + shiver, 1.0, -3.22);
      childBodyPivot.position.y = -0.06;
      childBodyPivot.scale.set(1.04, 0.86, 1.04);
      leftArmPivot.rotation.x = -1.1;
      rightArmPivot.rotation.x = -1.1;
      childHead.rotation.y = Math.sin(animTime * 14) * 0.16;

      catGroup.position.set(-0.32 - shiver, catBaseY, -3.58);
      catBodyPivot.scale.set(1.06, 0.82, 0.94);
      catTailPivot.rotation.y = 0;
      catTailPivot.rotation.x = 0.55;
    } else {
      // 평화로운 실내: 포근한 호흡 + 쓰다듬기 시 신나는 점프!
      const hop = cheerTimer > 0 ? Math.abs(Math.sin(cheerTimer * 11)) * 0.24 : 0;
      childGroup.position.set(-0.85, 1.0 + hop, -3.22);
      childBodyPivot.position.y = Math.sin(animTime * 2.6) * 0.015;
      childBodyPivot.scale.set(1, 1, 1);

      if (cheerTimer > 0) {
        leftArmPivot.rotation.z = -2.3 + Math.sin(animTime * 22) * 0.35;
        rightArmPivot.rotation.z = 2.3 - Math.sin(animTime * 22) * 0.35;
        leftArmPivot.rotation.x = 0;
        rightArmPivot.rotation.x = 0;
      } else {
        leftArmPivot.rotation.z = -0.15;
        rightArmPivot.rotation.z = 0.15;
        leftArmPivot.rotation.x = isDay ? Math.sin(animTime * 2.2) * 0.12 : -0.35;
        rightArmPivot.rotation.x = isDay ? -Math.sin(animTime * 2.2) * 0.12 : -0.35;
      }
      childHead.rotation.y = Math.sin(animTime * 1.4) * 0.18;

      const catHop = cheerTimer > 0 ? Math.abs(Math.sin(cheerTimer * 13)) * 0.16 : 0;
      catGroup.position.set(-0.32, catBaseY + catHop, -3.58);
      const breathe = 1 + Math.sin(animTime * 3.2) * 0.035;
      catBodyPivot.scale.set(breathe, 1 / breathe, 1);
      catTailPivot.rotation.x = 0;
      catTailPivot.rotation.y = Math.sin(animTime * (cheerTimer > 0 ? 14 : 4.2)) * 0.45;
    }

    // 쓰다듬기 반짝이 스프라이트 업데이트
    for (const c of cheerSprites) {
      if (c.age < 1) {
        c.age += dt * 1.35;
        c.sp.position.x += c.vx * dt;
        c.sp.position.y += c.vy * dt;
        c.sp.position.z += c.vz * dt;
        c.sp.material.opacity = Math.max(0, (1 - c.age) * 0.9);
        if (c.age >= 1) c.sp.visible = false;
      }
    }

    // 가구 배치 팝업 애니메이션
    for (let i = popAnims.length - 1; i >= 0; i--) {
      const a = popAnims[i];
      a.t = Math.min(1, a.t + dt * 4.5);
      // 부드러운 오버슈트 이징
      const s = a.t < 0.7 ? (a.t / 0.7) * 1.08 : 1.08 - ((a.t - 0.7) / 0.3) * 0.08;
      a.mesh.scale.setScalar(s);
      if (a.t >= 1) {
        a.mesh.scale.setScalar(1);
        popAnims.splice(i, 1);
      }
    }

    // 따뜻한 스탠드 불빛 일렁임
    if (warmLampGlow) {
      const s = 2.25 + Math.sin(animTime * 7.5) * 0.14;
      warmLampGlow.scale.set(s, s, 1);
    }
  }

  return {
    update,
    interact,
    buyAndPlace,
    getCatalog,
    getPlacedIds,
    getComfortState,
    familyPos,
  };
}
