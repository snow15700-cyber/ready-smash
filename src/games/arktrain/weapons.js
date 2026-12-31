import * as THREE from 'three';

// === 4종 신화 스매시 오마주 무기 정의 ===
export const WEAPONS = [
  {
    id: 'katana',
    key: '1',
    name: '발도도 · 천뢰일섬',
    shortName: '발도도',
    homage: '천뢰일섬',
    difficulty: 3,
    stars: '★★★',
    difficultyLabel: '고수형',
    role: '근접 · 발도 패링',
    rmbHint: '우클릭: 타이밍 패링 (0.28초 · 번개 스택 +1)',
    qName: '천뢰일섬',
    ultQuote: '인과를 베어 가르는 칠흑의 발도!',
    ultTheme: 'thunder',
    ultColor: 0x9b6dff,
    accentHex: '#a58bff',
    cd: 0.28,
    qCd: 2.0,
    range: 3.4,
    dmg: 32,
    melee: true,
    ammo: 0,
    reloadTime: 0,
    parryWindow: 0.28,
    maxStacks: 3,
    ultUsesStacks: true,
    gaugePerHit: 12,
    gaugePerCrit: 18,
    critMult: 1.5,
    knockback: 4.8,
    evoLv3: {
      name: '자전일섬',
      desc: '패링 성공 시 주변 연쇄 번개 피해 + 발도 사거리 +20%',
    },
  },
  {
    id: 'revolver',
    key: '2',
    name: '황혼의 리볼버 · 하이눈',
    shortName: '황혼 리볼버',
    homage: '하이눈 매그넘',
    difficulty: 3,
    stars: '★★★',
    difficultyLabel: '고수형',
    role: '원거리 · 정밀 약점',
    rmbHint: '우클릭: 정밀 조준 (약점 2.2x) · R: 저스트 리로드',
    qName: '하이눈 데드아이',
    ultQuote: '황혼의 지평선을 꿰뚫는 단죄의 탄환!',
    ultTheme: 'highnoon',
    ultColor: 0xffa63d,
    accentHex: '#ffad4d',
    cd: 0.34,
    qCd: 2.0,
    range: 48,
    dmg: 44,
    melee: false,
    ammo: 6,
    reloadTime: 1.55,
    justReloadWindow: [0.45, 0.72],
    justReloadGauge: 30,
    justReloadBonusDmg: 1.35,
    gaugePerHit: 14,
    gaugePerCrit: 24,
    critMult: 2.2,
    knockback: 3.2,
    evoLv3: {
      name: '황혼의 심판탄',
      desc: '약점 치명타 시 적 관통 + 탄환 1발 즉시 회수',
    },
  },
  {
    id: 'hammer',
    key: '3',
    name: '작열 철판 해머 · 반숙 후라이',
    shortName: '작열 해머',
    homage: '반숙 후라이',
    difficulty: 1,
    stars: '★',
    difficultyLabel: '입문형',
    role: '근접 · 범위 넉백 · 가드',
    rmbHint: '우클릭: 철판 가드 (피해 75% 감소)',
    qName: '태양핵 내려찍기',
    ultQuote: '황금빛 태양핵을 터뜨리는 작열의 철판!',
    ultTheme: 'solar',
    ultColor: 0xff8c2b,
    accentHex: '#ff9638',
    cd: 0.64,
    qCd: 2.0,
    range: 4.2,
    dmg: 56,
    melee: true,
    ammo: 0,
    reloadTime: 0,
    guardReduction: 0.75,
    gaugePerHit: 18,
    gaugePerCrit: 22,
    critMult: 1.4,
    knockback: 9.5,
    evoLv3: {
      name: '용암 철판',
      desc: '내려찍기 범위 +25% + 가드 중 근접 반사 열기',
    },
  },
  {
    id: 'shotgun',
    key: '4',
    name: '서리 더블배럴 · 이터널 블리자드',
    shortName: '서리 산탄총',
    homage: '이터널 블리자드',
    difficulty: 2,
    stars: '★★',
    difficultyLabel: '중급형',
    role: '근거리 · 산탄 빙결',
    rmbHint: '우클릭: 백스텝 폭발 샷 · R: 저스트 리로드',
    qName: '영겁의 동토',
    ultQuote: '시간마저 얼어붙는 영겁의 동토!',
    ultTheme: 'blizzard',
    ultColor: 0x70e4ff,
    accentHex: '#7be8ff',
    cd: 0.44,
    qCd: 2.0,
    range: 16,
    dmg: 14, // x6 pellets
    pellets: 6,
    spread: 0.085,
    melee: false,
    ammo: 2,
    reloadTime: 1.25,
    justReloadWindow: [0.45, 0.72],
    justReloadGauge: 30,
    justReloadBonusDmg: 1.3,
    gaugePerHit: 16,
    gaugePerCrit: 22,
    critMult: 1.6,
    knockback: 6.8,
    evoLv3: {
      name: '절대영도 탄환',
      desc: '산탄 명중 시 빙결 둔화 부여 + 펠릿 +2발',
    },
  },
];

export function getWeaponById(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

// === 확정 무기 강화 테이블 (Lv 1..5, 레벨당 +15% 공격력, Lv3 진화 특성 해금) ===
export const UPGRADE_COSTS = [
  { level: 1, cost: 0, dmgMult: 1.0, label: 'Lv.1 기본', evoUnlocked: false },
  { level: 2, cost: 20, dmgMult: 1.15, label: 'Lv.2 강화 (+15%)', evoUnlocked: false },
  { level: 3, cost: 45, dmgMult: 1.3, label: 'Lv.3 진화 해금 (+30%)', evoUnlocked: true },
  { level: 4, cost: 80, dmgMult: 1.45, label: 'Lv.4 정밀 강화 (+45%)', evoUnlocked: true },
  { level: 5, cost: 130, dmgMult: 1.6, label: 'Lv.5 극한 강화 (+60%)', evoUnlocked: true },
];

export function getUpgradeInfo(level = 1) {
  const clamped = Math.max(1, Math.min(UPGRADE_COSTS.length, level | 0));
  const cur = UPGRADE_COSTS[clamped - 1];
  const next = UPGRADE_COSTS[clamped] || null;
  return {
    level: cur.level,
    dmgMult: cur.dmgMult,
    evoUnlocked: cur.evoUnlocked,
    label: cur.label,
    nextCost: next ? next.cost : null,
    isMax: !next,
  };
}

// === 영구 무기 숙련도 (견습 Lv1 → 숙련 Lv2 → 달인 Lv3 → 전설 Lv4) ===
export const MASTERY_STORAGE_KEY = 'arktrain-mastery';

export const MASTERY_GRADES = [
  { level: 1, title: '견습', minXp: 0, dmgBonus: 0.0, ultBonus: 0.0, color: '#c8bfb0' },
  { level: 2, title: '숙련', minXp: 100, dmgBonus: 0.08, ultBonus: 0.12, color: '#7ee0a8' },
  { level: 3, title: '달인', minXp: 280, dmgBonus: 0.18, ultBonus: 0.25, color: '#72d8ff' },
  { level: 4, title: '전설', minXp: 600, dmgBonus: 0.3, ultBonus: 0.4, color: '#ffd466' },
];

export function getMasteryGrade(xp = 0) {
  let grade = MASTERY_GRADES[0];
  let next = MASTERY_GRADES[1];
  for (let i = 0; i < MASTERY_GRADES.length; i++) {
    if (xp >= MASTERY_GRADES[i].minXp) {
      grade = MASTERY_GRADES[i];
      next = MASTERY_GRADES[i + 1] || null;
    }
  }
  const progress = next
    ? Math.max(0, Math.min(1, (xp - grade.minXp) / (next.minXp - grade.minXp)))
    : 1;
  return {
    ...grade,
    nextXp: next ? next.minXp : null,
    nextTitle: next ? next.title : null,
    progress,
  };
}

function defaultMasteryMap() {
  const m = {};
  for (const w of WEAPONS) {
    m[w.id] = { xp: 0, kills: 0, ults: 0 };
  }
  return m;
}

export function loadMastery() {
  const base = defaultMasteryMap();
  try {
    if (typeof localStorage === 'undefined') return base;
    const raw = localStorage.getItem(MASTERY_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    for (const w of WEAPONS) {
      const entry = parsed[w.id];
      if (entry && typeof entry === 'object') {
        base[w.id] = {
          xp: Math.max(0, Number(entry.xp) || 0),
          kills: Math.max(0, Number(entry.kills) || 0),
          ults: Math.max(0, Number(entry.ults) || 0),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return base;
}

export function saveMastery(m) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(MASTERY_STORAGE_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}

export function addMasteryXp(weaponId, xp, meta = {}) {
  const m = loadMastery();
  if (!m[weaponId]) m[weaponId] = { xp: 0, kills: 0, ults: 0 };
  const prevGrade = getMasteryGrade(m[weaponId].xp);
  m[weaponId].xp += Math.max(0, Number(xp) || 0);
  if (meta.kills) m[weaponId].kills += meta.kills;
  if (meta.ults) m[weaponId].ults += meta.ults;
  saveMastery(m);
  const grade = getMasteryGrade(m[weaponId].xp);
  return {
    weaponId,
    xp: m[weaponId].xp,
    prevGrade,
    grade,
    leveledUp: grade.level > prevGrade.level,
    mastery: m,
  };
}

// === 1-B 디오라마 스타일 무기 4종 3D 모델 빌더 ===
export function buildWeaponMeshes(tex = {}) {
  const ironMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal || null,
    roughness: 0.42,
    metalness: 0.72,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262d3d,
    roughness: 0.24,
    metalness: 0.86,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.wood || null,
    color: 0x7b563a,
    roughness: 0.78,
  });
  const wrapMat = new THREE.MeshStandardMaterial({
    color: 0x221b2b,
    roughness: 0.92,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99a4a,
    roughness: 0.32,
    metalness: 0.78,
  });
  const glowViolet = new THREE.MeshBasicMaterial({ color: 0xb18aff });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffa63d });
  const glowSolar = new THREE.MeshBasicMaterial({ color: 0xffbb44 });
  const glowFrost = new THREE.MeshBasicMaterial({ color: 0x7ceeff });

  // 1) 발도도 · 천뢰일섬 (칠흑 검신 + 황동 코등이 + 보라 번개 날선)
  const katana = new THREE.Group();
  const kGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.38, 8), wrapMat);
  kGrip.rotation.x = Math.PI / 2;
  kGrip.position.set(0, 0, 0.08);
  const kPommel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 8), brassMat);
  kPommel.rotation.x = Math.PI / 2;
  kPommel.position.set(0, 0, 0.28);
  const kTsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.025, 10), brassMat);
  kTsuba.rotation.x = Math.PI / 2;
  kTsuba.position.set(0, 0, -0.12);
  const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.075, 1.18), darkSteelMat);
  kBlade.position.set(0, 0.015, -0.72);
  const kTip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.2, 4), darkSteelMat);
  kTip.rotation.x = -Math.PI / 2;
  kTip.rotation.z = Math.PI / 4;
  kTip.position.set(0, 0.02, -1.4);
  const kEdge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 1.16), glowViolet);
  kEdge.position.set(0, 0.052, -0.72);
  katana.add(kGrip, kPommel, kTsuba, kBlade, kTip, kEdge);

  // 2) 황혼의 리볼버 · 하이눈 (6연발 회전 탄창 + 황동 프레임 + 호박 조준기)
  const revolver = new THREE.Group();
  const rGrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.11), woodMat);
  rGrip.rotation.x = 0.28;
  rGrip.position.set(0, -0.09, 0.04);
  const rFrame = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.12, 0.26), brassMat);
  rFrame.position.set(0, 0.02, -0.1);
  const rCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.15, 6), ironMat);
  rCylinder.rotation.x = Math.PI / 2;
  rCylinder.position.set(0, 0.04, -0.13);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.44, 8), darkSteelMat);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.06, -0.44);
  const rUnderlug = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.36), brassMat);
  rUnderlug.position.set(0, 0.025, -0.4);
  const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.035, 0.022), glowAmber);
  rSight.position.set(0, 0.102, -0.63);
  const rHammer = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.055, 0.04), brassMat);
  rHammer.rotation.x = -0.5;
  rHammer.position.set(0, 0.095, 0.03);
  revolver.add(rGrip, rFrame, rCylinder, rBarrel, rUnderlug, rSight, rHammer);

  // 3) 작열 철판 해머 · 반숙 후라이 (두꺼운 철판 헤드 + 태양핵 황금 코일)
  const hammer = new THREE.Group();
  const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 1.48, 8), ironMat);
  hShaft.rotation.x = Math.PI / 2;
  hShaft.position.set(0, 0, -0.64);
  const hGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.38, 8), wrapMat);
  hGrip.rotation.x = Math.PI / 2;
  hGrip.position.set(0, 0, 0.02);
  const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.34), ironMat);
  hHead.position.set(0, 0, -1.32);
  const hRim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.39, 0.08), brassMat);
  hRim.position.set(0, 0, -1.32);
  const hCore = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), glowSolar);
  hCore.scale.set(1.35, 0.85, 1.15);
  hCore.position.set(0, 0, -1.32);
  const hPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), glowAmber);
  hPlate.rotation.z = Math.PI / 2;
  hPlate.position.set(0.27, 0, -1.32);
  const hPlateL = hPlate.clone();
  hPlateL.position.x = -0.27;
  hammer.add(hShaft, hGrip, hHead, hRim, hCore, hPlate, hPlateL);

  // 4) 서리 더블배럴 · 이터널 블리자드 (이중 총열 + 서리 결정 코일)
  const shotgun = new THREE.Group();
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.17, 0.46), woodMat);
  sStock.position.set(0, -0.05, -0.06);
  const sReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.2), brassMat);
  sReceiver.position.set(0, 0.02, -0.32);
  for (const bx of [-0.044, 0.044]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.78, 8), darkSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(bx, 0.05, -0.74);
    shotgun.add(barrel);
  }
  const sForend = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.34), woodMat);
  sForend.position.set(0, -0.01, -0.58);
  const sFrostCoil = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.22), glowFrost);
  sFrostCoil.position.set(0, 0.095, -0.78);
  const sFrostTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), glowFrost);
  sFrostTip.position.set(0, 0.1, -1.06);
  shotgun.add(sStock, sReceiver, sForend, sFrostCoil, sFrostTip);

  return { katana, revolver, hammer, shotgun };
}
