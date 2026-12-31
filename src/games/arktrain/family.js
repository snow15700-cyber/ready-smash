import * as THREE from 'three';

const FAMILY_STORAGE_KEY = 'arktrain-family';
const SANCTUARY_HEAL_COOLDOWN = 18;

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

export const RESCUE_ROSTER = [
  {
    id: 'haru',
    name: '꼬마 생존자 하루',
    icon: '🧒',
    species: 'child',
    defaultRescued: true,
    desc: '빨간 목도리를 두른 씩씩한 꼬마. 난로 옆에서 기차 식구들을 응원해요.',
    pos: [-0.95, 1.0, -5.65],
    rotY: 0.32,
  },
  {
    id: 'mocha',
    name: '기차 고양이 모카',
    icon: '🐱',
    species: 'cat',
    defaultRescued: true,
    desc: '치즈빛 털을 가진 따뜻한 난로 지킴이 고양이.',
    pos: [0.82, 1.0, -5.85],
    rotY: -0.45,
  },
  {
    id: 'bori',
    name: '설원 강아지 보리',
    icon: '🐶',
    species: 'dog',
    defaultRescued: false,
    desc: '눈보라 속에서 구출한 복슬복슬한 강아지. 꼬리를 흔들며 반겨줘요.',
    pos: [1.65, 1.0, -4.35],
    rotY: -0.75,
  },
  {
    id: 'cheolsu',
    name: '정비공 할아버지 철수',
    icon: '👴',
    species: 'elder',
    defaultRescued: false,
    desc: '기관차와 탄약을 능숙하게 손봐주시는 든든한 베테랑 정비공.',
    pos: [2.15, 1.0, -2.05],
    rotY: -1.1,
  },
  {
    id: 'nunsongi',
    name: '아기 고양이 눈송이',
    icon: '🐈',
    species: 'kitten',
    defaultRescued: false,
    desc: '하얀 털에 파란 리본을 맨 아기 고양이. 모카 옆을 졸졸 따라다녀요.',
    pos: [-1.62, 1.0, -4.45],
    rotY: 0.65,
  },
  {
    id: 'jieun',
    name: '간호사 지은',
    icon: '👩‍⚕️',
    species: 'nurse',
    defaultRescued: false,
    desc: '다친 대원들의 상처를 정성껏 돌봐주는 따뜻한 의무 간호사.',
    pos: [-1.85, 1.0, -1.65],
    rotY: 0.95,
  },
];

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
  '하루: "우리 기차 안은 세상에서 제일 따뜻해요! 오늘도 힘내요!"',
  '기차 고양이 모카가 가르릉거리며 손에 머리를 부빕니다.',
  '하루: "난로 불빛이 포근해요! 바깥 조심해서 다녀오세요!"',
  '모카가 꼬리를 살랑살랑 흔들며 앞발을 꾹꾹 누릅니다.',
];

const COZY_CHEERS = [
  '하루: "집이 점점 더 예뻐져요! 덕분에 하나도 안 추워요!"',
  '모카가 따뜻한 방석 위에서 기분 좋게 기지개를 켭니다!',
  '식구들이 난로 주위에 둘러앉아 환하게 응원해 줍니다!',
];

const THREAT_LINES = [
  '하루: "바깥 소리가 무서워요... 우리 기차를 지켜주세요!"',
  '모카와 식구들이 난로 옆에 바짝 모여 서로를 꼭 안고 있어요!',
];

const SANCTUARY_HEAL_LINES = [
  '다치셨잖아요! 난로 옆에서 쉬세요!',
  '식구들이 따뜻한 차와 비상 탄약을 챙겨주었습니다! "조금만 쉬다 나가세요!"',
  '하루: "아프지 마세요! 여기 붕대랑 예비 탄창 챙겨놨어요!"',
];

function loadSavedFamily() {
  const defaultIds = RESCUE_ROSTER.filter((m) => m.defaultRescued).map((m) => m.id);
  try {
    if (typeof localStorage === 'undefined') return { rescuedIds: defaultIds, bondLevel: 1 };
    const raw = localStorage.getItem(FAMILY_STORAGE_KEY);
    if (!raw) return { rescuedIds: defaultIds, bondLevel: 1 };
    const parsed = JSON.parse(raw);
    const validSet = new Set(RESCUE_ROSTER.map((m) => m.id));
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.rescuedIds)
        ? parsed.rescuedIds
        : [];
    const merged = new Set(defaultIds);
    for (const id of list) {
      if (validSet.has(id)) merged.add(id);
    }
    const bondLevel = Math.max(1, Math.min(10, Number(parsed?.bondLevel) || 1));
    return { rescuedIds: Array.from(merged), bondLevel };
  } catch {
    return { rescuedIds: defaultIds, bondLevel: 1 };
  }
}

function saveFamily(rescuedIds, bondLevel) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      FAMILY_STORAGE_KEY,
      JSON.stringify({ rescuedIds: Array.from(rescuedIds), bondLevel })
    );
  } catch {
    // 저장 불가 환경 무시
  }
}

export function createFamilyAndDeco(scene, tex, world) {
  const parent = world?.trainGroup || scene;
  const rootGroup = new THREE.Group();
  parent.add(rootGroup);

  const familyPos = new THREE.Vector3(0.0, 1.0, -5.5);

  const saved = loadSavedFamily();
  const rescuedIds = new Set(saved.rescuedIds);
  let bondLevel = saved.bondLevel;
  let healCooldown = 0;
  let healQuoteIdx = 0;

  // 공용 머티리얼
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdfc4, roughness: 0.72 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xf08c82, roughness: 0.8 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.85 });
  const darkEyeMat = new THREE.MeshBasicMaterial({ color: 0x1d1a1a });

  // === 1. 가족 3D 미니어처 빌더 (생존자·고양이·강아지) ===
  function buildChildMesh() {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    group.add(bodyPivot);

    const coatMat = new THREE.MeshStandardMaterial({ map: tex.parka, color: 0xd98a4a, roughness: 0.86 });
    const scarfMat = new THREE.MeshStandardMaterial({ map: tex.knit, color: 0xc9423a, roughness: 0.9 });
    const beanieMat = new THREE.MeshStandardMaterial({ map: tex.knit, color: 0xe3a84f, roughness: 0.9 });

    for (const lx of [-0.1, 0.1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.16), bootMat);
      boot.position.set(lx, 0.08, 0.02);
      bodyPivot.add(boot);
    }

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.44, 10), coatMat);
    torso.position.y = 0.36;
    torso.castShadow = true;
    bodyPivot.add(torso);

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
    bodyPivot.add(leftArmPivot, rightArmPivot);

    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.055, 8, 14), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.position.y = 0.58;
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.05), scarfMat);
    scarfTail.position.set(0.1, 0.46, 0.16);
    scarfTail.rotation.z = -0.15;
    bodyPivot.add(scarfRing, scarfTail);

    const head = new THREE.Group();
    head.position.y = 0.77;
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
    headSphere.castShadow = true;
    head.add(headSphere);
    for (const ex of [-0.068, 0.068]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), darkEyeMat);
      eye.position.set(ex, 0.01, 0.172);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), cheekMat);
      cheek.scale.set(1.2, 0.65, 0.4);
      cheek.position.set(ex * 1.45, -0.035, 0.158);
      head.add(eye, cheek);
    }
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      beanieMat
    );
    beanie.position.y = 0.02;
    const beanieRim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.038, 6, 14), beanieMat);
    beanieRim.rotation.x = Math.PI / 2;
    beanieRim.position.y = 0.05;
    const pompom = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.95 })
    );
    pompom.position.set(0, 0.24, -0.02);
    head.add(beanie, beanieRim, pompom);
    bodyPivot.add(head);

    return { group, bodyPivot, head, leftArmPivot, rightArmPivot, tailPivot: null, kind: 'human' };
  }

  function buildAdultMesh({ coatHex, accentHex, isElder = false, isNurse = false }) {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    group.add(bodyPivot);

    const coatMat = new THREE.MeshStandardMaterial({ map: tex.parka, color: coatHex, roughness: 0.84 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.85 });

    for (const lx of [-0.13, 0.13]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.18), bootMat);
      boot.position.set(lx, 0.14, 0.02);
      bodyPivot.add(boot);
    }

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.62, 10), coatMat);
    torso.position.y = 0.58;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.26, 0.78, 0);
    const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 4, 6), coatMat);
    leftArm.position.y = -0.14;
    leftArmPivot.add(leftArm);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.26, 0.78, 0);
    const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 4, 6), coatMat);
    rightArm.position.y = -0.14;
    rightArmPivot.add(rightArm);
    bodyPivot.add(leftArmPivot, rightArmPivot);

    if (isNurse) {
      const crossMat = new THREE.MeshBasicMaterial({ color: 0xd93838 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.02), crossMat);
      c1.position.set(0, 0.66, 0.23);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.02), crossMat);
      c2.position.set(0, 0.66, 0.23);
      bodyPivot.add(c1, c2);
    } else {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 14), accentMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.88;
      bodyPivot.add(scarf);
    }

    const head = new THREE.Group();
    head.position.y = 1.08;
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skinMat);
    headSphere.castShadow = true;
    head.add(headSphere);
    for (const ex of [-0.072, 0.072]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), darkEyeMat);
      eye.position.set(ex, 0.015, 0.18);
      head.add(eye);
    }
    if (isElder) {
      const beardMat = new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.9 });
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), beardMat);
      beard.scale.set(1.0, 0.85, 0.65);
      beard.position.set(0, -0.1, 0.12);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.21, 0.12, 10),
        accentMat
      );
      cap.position.y = 0.15;
      head.add(beard, cap);
    } else if (isNurse) {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.215, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.88 })
      );
      hair.position.y = 0.02;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.12), accentMat);
      cap.position.set(0, 0.21, 0.04);
      head.add(hair, cap);
    }
    bodyPivot.add(head);

    return { group, bodyPivot, head, leftArmPivot, rightArmPivot, tailPivot: null, kind: 'human' };
  }

  function buildCatMesh({ furHex, creamHex, scale = 1.0, ribbonHex = null }) {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.scale.setScalar(scale);
    group.add(bodyPivot);

    const furMat = new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.88 });
    const creamMat = new THREE.MeshStandardMaterial({ color: creamHex, roughness: 0.9 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0xe88b94, roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), furMat);
    body.scale.set(0.95, 0.82, 1.25);
    body.position.set(0, 0.14, 0);
    body.castShadow = true;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), creamMat);
    chest.position.set(0, 0.15, 0.14);
    bodyPivot.add(body, chest);

    if (ribbonHex) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.024, 6, 12),
        new THREE.MeshStandardMaterial({ color: ribbonHex, roughness: 0.75 })
      );
      rib.rotation.x = Math.PI / 2;
      rib.position.set(0, 0.22, 0.12);
      bodyPivot.add(rib);
    }

    const head = new THREE.Group();
    head.position.set(0, 0.27, 0.16);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), furMat));
    for (const sx of [-0.075, 0.075]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), furMat);
      ear.position.set(sx, 0.11, 0);
      ear.rotation.z = -sx * 2.2;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), darkEyeMat);
      eye.position.set(sx * 0.65, 0.015, 0.112);
      head.add(ear, eye);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), noseMat);
    nose.position.set(0, -0.015, 0.122);
    head.add(nose);
    bodyPivot.add(head);

    for (const px of [-0.065, 0.065]) {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), creamMat);
      paw.scale.set(1, 0.6, 1.3);
      paw.position.set(px, 0.03, 0.19);
      bodyPivot.add(paw);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.14, -0.18);
    const tail1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 4, 6), furMat);
    tail1.position.set(0, 0.08, -0.06);
    tail1.rotation.x = -0.6;
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 6), creamMat);
    tailTip.position.set(0, 0.18, -0.13);
    tailPivot.add(tail1, tailTip);
    bodyPivot.add(tailPivot);

    return { group, bodyPivot, head, leftArmPivot: null, rightArmPivot: null, tailPivot, kind: 'pet' };
  }

  function buildDogMesh() {
    const group = new THREE.Group();
    const bodyPivot = new THREE.Group();
    group.add(bodyPivot);

    const furMat = new THREE.MeshStandardMaterial({ color: 0xe3be88, roughness: 0.9 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf7efe2, roughness: 0.92 });
    const earMat = new THREE.MeshStandardMaterial({ color: 0xb88652, roughness: 0.9 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xd94b3d, roughness: 0.7 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.28, 6, 10), furMat);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.26, 0);
    body.castShadow = true;
    bodyPivot.add(body);

    for (const [lx, lz] of [[-0.09, 0.14], [0.09, 0.14], [-0.09, -0.14], [0.09, -0.14]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.22, 6), whiteMat);
      leg.position.set(lx, 0.11, lz);
      bodyPivot.add(leg);
    }

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 6, 12), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.34, 0.18);
    bodyPivot.add(collar);

    const head = new THREE.Group();
    head.position.set(0, 0.43, 0.24);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), furMat));
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), whiteMat);
    snout.scale.set(1.0, 0.78, 1.15);
    snout.position.set(0, -0.03, 0.13);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), darkEyeMat);
    nose.position.set(0, -0.005, 0.2);
    head.add(snout, nose);
    for (const sx of [-0.11, 0.11]) {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.09, 4, 6), earMat);
      ear.position.set(sx, 0.01, -0.01);
      ear.rotation.z = sx > 0 ? -0.3 : 0.3;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), darkEyeMat);
      eye.position.set(sx * 0.55, 0.04, 0.128);
      head.add(ear, eye);
    }
    bodyPivot.add(head);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.32, -0.22);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 4, 6), whiteMat);
    tail.position.set(0, 0.08, -0.06);
    tail.rotation.x = -0.65;
    tailPivot.add(tail);
    bodyPivot.add(tailPivot);

    return { group, bodyPivot, head, leftArmPivot: null, rightArmPivot: null, tailPivot, kind: 'pet' };
  }

  function buildMemberRig(spec) {
    let rig;
    if (spec.id === 'haru') {
      rig = buildChildMesh();
    } else if (spec.id === 'mocha') {
      rig = buildCatMesh({ furHex: 0xd68945, creamHex: 0xf5e6cf, scale: 1.0 });
    } else if (spec.id === 'bori') {
      rig = buildDogMesh();
    } else if (spec.id === 'cheolsu') {
      rig = buildAdultMesh({ coatHex: 0x3f5e7d, accentHex: 0xd98a3a, isElder: true });
    } else if (spec.id === 'nunsongi') {
      rig = buildCatMesh({ furHex: 0xf4f7fa, creamHex: 0xffffff, scale: 0.76, ribbonHex: 0x5aa6e8 });
    } else if (spec.id === 'jieun') {
      rig = buildAdultMesh({ coatHex: 0xeaf2f5, accentHex: 0xffffff, isNurse: true });
    } else {
      rig = buildChildMesh();
    }
    rig.id = spec.id;
    rig.spec = spec;
    rig.basePos = new THREE.Vector3(spec.pos[0], spec.pos[1], spec.pos[2]);
    rig.group.position.copy(rig.basePos);
    rig.group.rotation.y = spec.rotY || 0;
    return rig;
  }

  const memberRigs = new Map();
  const popAnims = [];

  function spawnMemberRig(id, animatePop = false) {
    if (memberRigs.has(id)) return memberRigs.get(id);
    const spec = RESCUE_ROSTER.find((m) => m.id === id);
    if (!spec) return null;
    const rig = buildMemberRig(spec);
    if (animatePop) {
      rig.group.scale.setScalar(0.01);
      popAnims.push({ mesh: rig.group, t: 0 });
    }
    rootGroup.add(rig.group);
    memberRigs.set(id, rig);
    return rig;
  }

  // 저장된/기본 가족 스폰
  for (const id of rescuedIds) {
    spawnMemberRig(id, false);
  }

  // 쓰다듬기 · 회복 · 구출 시 떠오르는 따뜻한 반짝이 파티클 풀
  const cheerSprites = [];
  for (let i = 0; i < 10; i++) {
    const sp = makeGlowSprite(tex.glow, i % 2 === 0 ? 0xffa8c2 : 0xffe08a, 0.45, 0);
    sp.visible = false;
    rootGroup.add(sp);
    cheerSprites.push({ sp, age: 1, vx: 0, vy: 0, vz: 0 });
  }

  function spawnCheerBurst(origin = familyPos) {
    for (let i = 0; i < cheerSprites.length; i++) {
      const c = cheerSprites[i];
      const ang = (i / cheerSprites.length) * Math.PI * 2;
      c.age = 0;
      c.sp.visible = true;
      c.sp.position.set(
        origin.x + Math.cos(ang) * 0.45,
        1.55 + Math.random() * 0.35,
        origin.z + Math.sin(ang) * 0.45
      );
      c.vx = Math.cos(ang) * 0.45;
      c.vy = 0.8 + Math.random() * 0.45;
      c.vz = Math.sin(ang) * 0.45;
    }
  }

  // === 2. 가족 구출 및 성소 회복 ===
  function rescueMember(id = null) {
    let target = null;
    if (id) {
      target = RESCUE_ROSTER.find((m) => m.id === id && !rescuedIds.has(m.id)) || null;
    }
    if (!target) {
      target = RESCUE_ROSTER.find((m) => !rescuedIds.has(m.id)) || null;
    }
    if (!target) {
      return {
        ok: false,
        reason: 'all_rescued',
        member: null,
        rescuedCount: rescuedIds.size,
        totalCount: RESCUE_ROSTER.length,
        message: '모든 식구들이 이미 방주 기차에 무사히 합류했어요!',
      };
    }

    rescuedIds.add(target.id);
    bondLevel = Math.min(10, bondLevel + 1);
    saveFamily(rescuedIds, bondLevel);

    const rig = spawnMemberRig(target.id, true);
    cheerTimer = Math.max(cheerTimer, 1.8);
    spawnCheerBurst(rig ? rig.basePos : familyPos);

    return {
      ok: true,
      member: { ...target, rescued: true },
      rescuedCount: rescuedIds.size,
      totalCount: RESCUE_ROSTER.length,
      bondLevel,
      message: `${target.icon} ${target.name}이(가) 1번 객실 식구로 합류했습니다!`,
    };
  }

  function getRescuedMembers() {
    return RESCUE_ROSTER.filter((m) => rescuedIds.has(m.id)).map((m) => ({
      ...m,
      rescued: true,
    }));
  }

  function getBondLevel() {
    return bondLevel;
  }

  function trySanctuaryHeal(playerPos, hpRatio, dt = 0) {
    if (dt > 0 && healCooldown > 0) {
      healCooldown = Math.max(0, healCooldown - dt);
    }
    const inside =
      playerPos &&
      (world?.isInsideCabin
        ? world.isInsideCabin(playerPos.x, playerPos.z)
        : playerPos.x >= -4.1 && playerPos.x <= 4.1 && playerPos.z >= -8.0 && playerPos.z <= 5.2);

    if (!inside || hpRatio >= 0.85 || healCooldown > 0) {
      return {
        healed: false,
        hpAmount: 0,
        refillAmmo: false,
        message: null,
        bondLevel,
        cooldownRemaining: healCooldown,
      };
    }

    healCooldown = SANCTUARY_HEAL_COOLDOWN;
    bondLevel = Math.min(10, bondLevel + 1);
    saveFamily(rescuedIds, bondLevel);

    const memberCount = rescuedIds.size;
    const hpAmount = 40 + memberCount * 8;
    const message = SANCTUARY_HEAL_LINES[healQuoteIdx % SANCTUARY_HEAL_LINES.length];
    healQuoteIdx++;

    cheerTimer = Math.max(cheerTimer, 2.0);
    spawnCheerBurst(familyPos);

    return {
      healed: true,
      hpAmount,
      refillAmmo: true,
      message,
      bondLevel,
      cooldownRemaining: healCooldown,
    };
  }

  // === 3. 아늑한 가구 배치 시스템 (확장된 1번 객차 좌표 기준) ===
  const decoGroup = new THREE.Group();
  rootGroup.add(decoGroup);

  const placedIds = new Set();
  let warmLampGlow = null;

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x9c6e44, roughness: 0.8 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x5c3e26, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ map: tex.rustMetal, color: 0x4f5a64, metalness: 0.6, roughness: 0.5 });

  function buildFurnitureMesh(itemId) {
    const g = new THREE.Group();

    if (itemId === 'firewood') {
      // 난로 옆 장작더미
      g.position.set(-1.15, 1.0, -7.25);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.4), ironMat);
      rack.position.y = 0.04;
      g.add(rack);
      const logMat = new THREE.MeshStandardMaterial({ map: tex.wood, color: 0x7a5030, roughness: 0.92 });
      const logGeo = new THREE.CylinderGeometry(0.07, 0.075, 0.46, 7);
      const coords = [
        [-0.15, 0.12], [0, 0.12], [0.15, 0.12],
        [-0.08, 0.25], [0.08, 0.25],
        [0, 0.37],
      ];
      for (const [lx, ly] of coords) {
        const log = new THREE.Mesh(logGeo, logMat);
        log.rotation.x = Math.PI / 2;
        log.position.set(lx, ly, 0);
        g.add(log);
      }
    } else if (itemId === 'cat_cushion') {
      // 모카 전용 폭신한 방석 (모카 바로 아래)
      g.position.set(0.82, 1.0, -5.85);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.38, 0.12, 14),
        new THREE.MeshStandardMaterial({ map: tex.knit, color: 0xb85244, roughness: 0.94 })
      );
      base.position.y = 0.06;
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.3, 0.06, 14),
        new THREE.MeshStandardMaterial({ color: 0xf0dcc0, roughness: 0.95 })
      );
      top.position.y = 0.12;
      g.add(base, top);
    } else if (itemId === 'rug') {
      // 중앙 푹신한 직조 러그
      g.position.set(0, 1.028, -2.55);
      const outer = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.03, 2.6),
        new THREE.MeshStandardMaterial({ map: tex.knit, color: 0x3b625c, roughness: 0.95 })
      );
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, 0.036, 2.15),
        new THREE.MeshStandardMaterial({ color: 0xd49b54, roughness: 0.92 })
      );
      const center = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.04, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x994236, roughness: 0.94 })
      );
      g.add(outer, inner, center);
    } else if (itemId === 'warm_lamp') {
      // 따뜻한 빈티지 플로어 스탠드 (emissive + glow 스프라이트)
      g.position.set(2.9, 1.0, -6.8);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 10), ironMat);
      base.position.y = 0.03;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.56, 8), ironMat);
      pole.position.y = 0.82;
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.3, 0.36, 10, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xffd599,
          emissive: 0xff9e3d,
          emissiveIntensity: 1.1,
          side: THREE.DoubleSide,
          roughness: 0.6,
        })
      );
      shade.position.y = 1.64;
      warmLampGlow = makeGlowSprite(tex.glow, 0xffb152, 2.4, 0.75);
      warmLampGlow.position.set(0, 1.6, 0);
      g.add(base, pole, shade, warmLampGlow);
    } else if (itemId === 'bookshelf') {
      // 왼쪽 뒤 벽 원목 책장
      g.position.set(-3.62, 1.0, 1.7);
      g.rotation.y = Math.PI / 2;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.48, 0.38), darkWoodMat);
      frame.position.y = 0.74;
      frame.castShadow = true;
      g.add(frame);
      const bookColors = [0xc94f42, 0x4b7a6b, 0xd6a145, 0x4f6c94, 0x8f5678];
      for (let row = 0; row < 3; row++) {
        const sy = 0.3 + row * 0.42;
        for (let b = 0; b < 5; b++) {
          const bh = 0.24 + ((row * 3 + b) % 3) * 0.03;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, bh, 0.26),
            new THREE.MeshStandardMaterial({ color: bookColors[(row + b) % bookColors.length], roughness: 0.85 })
          );
          book.position.set(-0.38 + b * 0.19, sy + bh / 2 - 0.1, 0.08);
          g.add(book);
        }
      }
    } else if (itemId === 'planter') {
      // 오른쪽 뒤 창가 온실 화분
      g.position.set(3.45, 1.0, 1.8);
      g.rotation.y = Math.PI / 2;
      const pot = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 0.42, 0.48),
        new THREE.MeshStandardMaterial({ color: 0xa6583a, roughness: 0.86 })
      );
      pot.position.y = 0.21;
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(0.78, 0.06, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 })
      );
      soil.position.y = 0.42;
      g.add(pot, soil);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x478c52, roughness: 0.78 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffd95c, emissive: 0x6b5010, roughness: 0.5 });
      for (let i = 0; i < 4; i++) {
        const lx = -0.26 + i * 0.17;
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), leafMat);
        bush.position.set(lx, 0.56 + (i % 2) * 0.06, i % 2 === 0 ? -0.04 : 0.04);
        const flower = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), flowerMat);
        flower.position.set(lx, 0.7 + (i % 2) * 0.05, 0);
        g.add(bush, flower);
      }
    } else if (itemId === 'medkit_box') {
      // 앞쪽 벽걸이 구급함
      g.position.set(-2.1, 2.25, -7.84);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.42, 0.16),
        new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.45 })
      );
      const crossMat = new THREE.MeshBasicMaterial({ color: 0xd93838 });
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.03), crossMat);
      c1.position.z = 0.085;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.22, 0.03), crossMat);
      c2.position.z = 0.085;
      g.add(box, c1, c2);
    } else if (itemId === 'tool_rack') {
      // 작업대 위 벽걸이 공구 보드 (오른쪽 벽)
      g.position.set(3.94, 2.32, -3.8);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.45), woodMat);
      g.add(board);
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa8b5, metalness: 0.72, roughness: 0.35 });
      for (let i = 0; i < 4; i++) {
        const tool = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.07), i % 2 === 0 ? steelMat : ironMat);
        tool.position.set(-0.05, 0.02, -0.45 + i * 0.28);
        g.add(tool);
      }
      const gear = new THREE.Mesh(
        new THREE.TorusGeometry(0.12, 0.03, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.65, roughness: 0.35 })
      );
      gear.rotation.y = Math.PI / 2;
      gear.position.set(-0.05, -0.14, 0.5);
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

    cheerTimer = Math.max(cheerTimer, 1.2);
    spawnCheerBurst(familyPos);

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

  // === 4. 상호작용 & 애니메이션 루프 ===
  let animTime = 0;
  let cheerTimer = 0;
  let cheerIdx = 0;
  let lastIsDay = true;
  let lastIsThreatened = false;

  function interact(playerPos) {
    if (!playerPos) return { ok: false, reason: 'no_pos', message: null };
    let nearAny = false;
    let closestPos = familyPos;
    let bestDistSq = Infinity;
    for (const rig of memberRigs.values()) {
      const dx = playerPos.x - rig.basePos.x;
      const dz = playerPos.z - rig.basePos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        closestPos = rig.basePos;
      }
      if (d2 <= 3.2 * 3.2) nearAny = true;
    }
    if (!nearAny) {
      return { ok: false, reason: 'too_far', message: null };
    }

    cheerTimer = 1.5;
    spawnCheerBurst(closestPos);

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
    let idx = 0;
    for (const rig of memberRigs.values()) {
      idx++;
      const phase = idx * 0.9;
      const isMocha = rig.id === 'mocha';
      const baseY = isMocha && placedIds.has('cat_cushion') ? 1.14 : rig.basePos.y;

      if (rig.kind === 'human') {
        if (scared) {
          const shiver = Math.sin(animTime * 42 + phase) * 0.02;
          rig.group.position.set(rig.basePos.x + shiver, baseY, rig.basePos.z);
          rig.bodyPivot.position.y = -0.06;
          rig.bodyPivot.scale.set(1.04, 0.88, 1.04);
          if (rig.leftArmPivot) rig.leftArmPivot.rotation.x = -1.05;
          if (rig.rightArmPivot) rig.rightArmPivot.rotation.x = -1.05;
          rig.head.rotation.y = Math.sin(animTime * 13 + phase) * 0.16;
        } else {
          const hop = cheerTimer > 0 ? Math.abs(Math.sin(cheerTimer * 11 + phase)) * 0.22 : 0;
          rig.group.position.set(rig.basePos.x, baseY + hop, rig.basePos.z);
          rig.bodyPivot.position.y = Math.sin(animTime * 2.5 + phase) * 0.015;
          rig.bodyPivot.scale.set(1, 1, 1);

          if (rig.leftArmPivot && rig.rightArmPivot) {
            if (cheerTimer > 0) {
              rig.leftArmPivot.rotation.z = -2.25 + Math.sin(animTime * 20 + phase) * 0.35;
              rig.rightArmPivot.rotation.z = 2.25 - Math.sin(animTime * 20 + phase) * 0.35;
              rig.leftArmPivot.rotation.x = 0;
              rig.rightArmPivot.rotation.x = 0;
            } else {
              rig.leftArmPivot.rotation.z = -0.15;
              rig.rightArmPivot.rotation.z = 0.15;
              rig.leftArmPivot.rotation.x = isDay ? Math.sin(animTime * 2.1 + phase) * 0.12 : -0.3;
              rig.rightArmPivot.rotation.x = isDay ? -Math.sin(animTime * 2.1 + phase) * 0.12 : -0.3;
            }
          }
          rig.head.rotation.y = Math.sin(animTime * 1.3 + phase) * 0.18;
        }
      } else {
        // 반려동물 (고양이/강아지)
        if (scared) {
          const shiver = Math.sin(animTime * 42 + phase) * 0.02;
          rig.group.position.set(rig.basePos.x - shiver, baseY, rig.basePos.z);
          rig.bodyPivot.scale.set(1.05, 0.84, 0.95);
          if (rig.tailPivot) {
            rig.tailPivot.rotation.y = 0;
            rig.tailPivot.rotation.x = 0.55;
          }
        } else {
          const petHop = cheerTimer > 0 ? Math.abs(Math.sin(cheerTimer * 13 + phase)) * 0.18 : 0;
          rig.group.position.set(rig.basePos.x, baseY + petHop, rig.basePos.z);
          const breathe = 1 + Math.sin(animTime * 3.1 + phase) * 0.035;
          const scBase = rig.id === 'nunsongi' ? 0.76 : 1.0;
          rig.bodyPivot.scale.set(scBase * breathe, scBase / breathe, scBase);
          if (rig.tailPivot) {
            rig.tailPivot.rotation.x = 0;
            const wagSpeed = rig.spec.species === 'dog' ? 9.5 : 4.2;
            rig.tailPivot.rotation.y = Math.sin(animTime * (cheerTimer > 0 ? 15 : wagSpeed) + phase) * 0.48;
          }
        }
      }
    }

    // 반짝이 스프라이트 업데이트
    for (const c of cheerSprites) {
      if (c.age < 1) {
        c.age += dt * 1.3;
        c.sp.position.x += c.vx * dt;
        c.sp.position.y += c.vy * dt;
        c.sp.position.z += c.vz * dt;
        c.sp.material.opacity = Math.max(0, (1 - c.age) * 0.9);
        if (c.age >= 1) c.sp.visible = false;
      }
    }

    // 팝업 등장 애니메이션 (가구 & 구출 가족)
    for (let i = popAnims.length - 1; i >= 0; i--) {
      const a = popAnims[i];
      a.t = Math.min(1, a.t + dt * 4.5);
      const s = a.t < 0.7 ? (a.t / 0.7) * 1.08 : 1.08 - ((a.t - 0.7) / 0.3) * 0.08;
      a.mesh.scale.setScalar(s);
      if (a.t >= 1) {
        a.mesh.scale.setScalar(1);
        popAnims.splice(i, 1);
      }
    }

    // 따뜻한 스탠드 불빛 일렁임
    if (warmLampGlow) {
      const s = 2.35 + Math.sin(animTime * 7.5) * 0.14;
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
    rescueMember,
    trySanctuaryHeal,
    getRescuedMembers,
    getBondLevel,
    familyPos,
  };
}
