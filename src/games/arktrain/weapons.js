import * as THREE from 'three';

// === 4종 FPS 병과 총기 (팀 시너지 E 스킬 + 신화 스매시 Q 필살기 + 저스트 리로드) ===
export const WEAPONS = [
  {
    id: 'ar',
    key: '1',
    name: '돌격소총 · 전선 수호',
    shortName: '돌격소총',
    homage: '네온 러시',
    difficulty: 1,
    stars: '★',
    difficultyLabel: '입문형',
    role: '자동 소총 · 화력 지원',
    rmbHint: '우클릭: 정밀 조준 · E: 화력 신호탄 · R: 저스트 리로드',
    eName: '화력 신호탄',
    eCd: 14,
    eType: 'flare',
    eDesc: '아군 전체 연사력·재장전 +30% (7초)',
    ultName: '네온 러시',
    qName: '네온 러시',
    ultQuote: '마천루의 네온을 찢는 불가역의 화력!',
    ultTheme: 'neon',
    ultColor: '#6ef3ff',
    ultColorHex: 0x6ef3ff,
    accentHex: '#6ef3ff',
    cd: 0.11,
    qCd: 2.0,
    range: 42,
    dmg: 18,
    pellets: 1,
    spread: 0.018,
    melee: false,
    autoFire: true,
    adsFov: 50,
    ammo: 30,
    reloadDur: 1.5,
    reloadTime: 1.5,
    justReloadWindow: [0.45, 0.72],
    justReloadGauge: 26,
    justReloadBonusDmg: 1.3,
    gaugePerHit: 5,
    gaugePerCrit: 9,
    critMult: 1.6,
    knockback: 2.0,
    evoLv3: {
      name: '네온 과부하 탄창',
      desc: '저스트 리로드 시 연사력 +25% + 탄환 관통 부여',
    },
  },
  {
    id: 'shotgun',
    key: '2',
    name: '서리 샷건 · 이터널 블리자드',
    shortName: '서리 샷건',
    homage: '이터널 블리자드',
    difficulty: 2,
    stars: '★★',
    difficultyLabel: '중급형',
    role: '근거리 · 산탄 빙결',
    rmbHint: '우클릭: 탄착 집중 조준 · E: 빙결 충격탄 · R: 저스트 리로드',
    eName: '빙결 충격탄',
    eCd: 11,
    eType: 'frost',
    eDesc: '전방 광역 빙결 둔화 + 아군 집중 화력 지원',
    ultName: '이터널 블리자드',
    qName: '이터널 블리자드',
    ultQuote: '시간마저 얼어붙는 영겁의 동토!',
    ultTheme: 'blizzard',
    ultColor: '#7be8ff',
    ultColorHex: 0x7be8ff,
    accentHex: '#7be8ff',
    cd: 0.56,
    qCd: 2.0,
    range: 18,
    dmg: 14, // x7 pellets
    pellets: 7,
    spread: 0.085,
    melee: false,
    autoFire: false,
    adsFov: 50,
    ammo: 6,
    reloadDur: 1.65,
    reloadTime: 1.65,
    justReloadWindow: [0.45, 0.72],
    justReloadGauge: 28,
    justReloadBonusDmg: 1.32,
    gaugePerHit: 12,
    gaugePerCrit: 18,
    critMult: 1.5,
    knockback: 6.5,
    evoLv3: {
      name: '절대영도 탄환',
      desc: '산탄 명중 시 빙결 둔화 부여 + 펠릿 +2발',
    },
  },
  {
    id: 'revolver',
    key: '3',
    name: '황혼의 리볼버 · 하이눈',
    shortName: '황혼 리볼버',
    homage: '하이눈 매그넘',
    difficulty: 3,
    stars: '★★★',
    difficultyLabel: '고수형',
    role: '중거리 · 정밀 약점',
    rmbHint: '우클릭: 정밀 조준 (약점 2.3x) · E: 단죄의 표식탄 · R: 저스트 리로드',
    eName: '단죄의 표식탄',
    eCd: 10,
    eType: 'mark',
    eDesc: '대상 약점 표식 부여 (아군 피해 +35%)',
    ultName: '하이눈 매그넘',
    qName: '하이눈 매그넘',
    ultQuote: '황혼의 지평선을 꿰뚫는 단죄의 탄환!',
    ultTheme: 'highnoon',
    ultColor: '#ffba52',
    ultColorHex: 0xffba52,
    accentHex: '#ffba52',
    cd: 0.34,
    qCd: 2.0,
    range: 44,
    dmg: 44,
    pellets: 1,
    spread: 0.008,
    melee: false,
    autoFire: false,
    adsFov: 50,
    ammo: 6,
    reloadDur: 1.35,
    reloadTime: 1.35,
    justReloadWindow: [0.45, 0.72],
    justReloadGauge: 32,
    justReloadBonusDmg: 1.38,
    gaugePerHit: 14,
    gaugePerCrit: 24,
    critMult: 2.3,
    knockback: 3.4,
    evoLv3: {
      name: '황혼의 심판탄',
      desc: '약점 치명타 시 적 관통 + 탄환 1발 즉시 회수',
    },
  },
  {
    id: 'sniper',
    key: '4',
    name: '별의 저격소총 · 천뢰 관통',
    shortName: '별의 저격소총',
    homage: '천뢰 관통포',
    difficulty: 3,
    stars: '★★★',
    difficultyLabel: '고수형',
    role: '장거리 · 레일건 관통',
    rmbHint: '우클릭: 망원 스코프 (약점 2.7x) · E: 약점 스캔 펄스 · R: 저스트 리로드',
    eName: '약점 스캔 펄스',
    eCd: 13,
    eType: 'scan',
    eDesc: '전장 적 약점 노출 + 아군 치명타 배율 +35% (7초)',
    ultName: '천뢰 관통포',
    qName: '천뢰 관통포',
    ultQuote: '인과를 꿰뚫는 칠흑의 섬광!',
    ultTheme: 'thunder',
    ultColor: '#b388ff',
    ultColorHex: 0xb388ff,
    accentHex: '#b388ff',
    cd: 0.78,
    qCd: 2.0,
    range: 70,
    dmg: 88,
    pellets: 1,
    spread: 0.002,
    melee: false,
    autoFire: false,
    adsFov: 42,
    ammo: 5,
    reloadDur: 1.9,
    reloadTime: 1.9,
    justReloadWindow: [0.45, 0.72],
    justReloadGauge: 34,
    justReloadBonusDmg: 1.4,
    gaugePerHit: 18,
    gaugePerCrit: 30,
    critMult: 2.7,
    knockback: 5.2,
    evoLv3: {
      name: '자전 레일코일',
      desc: '관통 사격 시 적중 대상 주변 연쇄 번개 피해',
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

// === 1인칭 디오라마 스타일 4병과 총기 3D 모델 빌더 ===
export function buildWeaponMeshes(tex = {}) {
  const ironMat = new THREE.MeshStandardMaterial({
    map: tex.rustMetal || null,
    color: 0x5c6674,
    roughness: 0.42,
    metalness: 0.72,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x232a38,
    roughness: 0.26,
    metalness: 0.86,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: 0x2f3644,
    roughness: 0.68,
    metalness: 0.22,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.wood || null,
    color: 0x7b563a,
    roughness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99a4a,
    roughness: 0.32,
    metalness: 0.78,
  });
  const glowCyan = new THREE.MeshBasicMaterial({ color: 0x6ef3ff });
  const glowFrost = new THREE.MeshBasicMaterial({ color: 0x7be8ff });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffba52 });
  const glowViolet = new THREE.MeshBasicMaterial({ color: 0xb388ff });

  // 1) 돌격소총 · 전선 수호 (전술 리시버 + 곡선 탄창 + 홀로그램 도트사이트 + 시안 네온 라인)
  const ar = new THREE.Group();
  const arStock = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.14, 0.34), polymerMat);
  arStock.position.set(0, -0.02, 0.18);
  const arGrip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.18, 0.085), polymerMat);
  arGrip.rotation.x = 0.26;
  arGrip.position.set(0, -0.12, 0.0);
  const arReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.135, 0.44), darkSteelMat);
  arReceiver.position.set(0, 0.02, -0.16);
  const arHandguard = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.105, 0.38), ironMat);
  arHandguard.position.set(0, 0.02, -0.56);
  const arBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.36, 8), darkSteelMat);
  arBarrel.rotation.x = Math.PI / 2;
  arBarrel.position.set(0, 0.03, -0.88);
  const arMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.09, 8), brassMat);
  arMuzzle.rotation.x = Math.PI / 2;
  arMuzzle.position.set(0, 0.03, -1.07);
  const arMag = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.24, 0.105), polymerMat);
  arMag.rotation.x = -0.18;
  arMag.position.set(0, -0.15, -0.26);
  const arSightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.07, 0.12), darkSteelMat);
  arSightFrame.position.set(0, 0.12, -0.16);
  const arReticle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.014), glowCyan);
  arReticle.position.set(0, 0.125, -0.16);
  const arNeonL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.34), glowCyan);
  arNeonL.position.set(-0.052, 0.04, -0.55);
  const arNeonR = arNeonL.clone();
  arNeonR.position.x = 0.052;
  ar.add(arStock, arGrip, arReceiver, arHandguard, arBarrel, arMuzzle, arMag, arSightFrame, arReticle, arNeonL, arNeonR);
  ar.userData.muzzleLocal = new THREE.Vector3(0, 0.03, -1.12);

  // 2) 서리 샷건 · 이터널 블리자드 (중량 리시버 + 이중 펌프 배럴 + 서리 냉각 코일 + 빙결 조준경)
  const shotgun = new THREE.Group();
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.42), woodMat);
  sStock.position.set(0, -0.04, 0.04);
  const sReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.135, 0.28), brassMat);
  sReceiver.position.set(0, 0.02, -0.28);
  for (const bx of [-0.038, 0.038]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.78, 8), darkSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(bx, 0.052, -0.74);
    shotgun.add(barrel);
  }
  const sUnderTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.64, 8), ironMat);
  sUnderTube.rotation.x = Math.PI / 2;
  sUnderTube.position.set(0, -0.005, -0.68);
  const sForend = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.34), woodMat);
  sForend.position.set(0, -0.015, -0.6);
  const sFrostCoil = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.032, 0.24), glowFrost);
  sFrostCoil.position.set(0, 0.095, -0.76);
  const sRearSight = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.04, 0.035), darkSteelMat);
  sRearSight.position.set(0, 0.105, -0.22);
  const sFrostTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), glowFrost);
  sFrostTip.position.set(0, 0.104, -1.08);
  shotgun.add(sStock, sReceiver, sUnderTube, sForend, sFrostCoil, sRearSight, sFrostTip);
  shotgun.userData.muzzleLocal = new THREE.Vector3(0, 0.052, -1.14);

  // 3) 황혼의 리볼버 · 하이눈 (6연발 회전 실린더 + 황동 프레임 + 롱배럴 + 호박빛 조준기)
  const revolver = new THREE.Group();
  const rGrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.11), woodMat);
  rGrip.rotation.x = 0.28;
  rGrip.position.set(0, -0.09, 0.04);
  const rFrame = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.125, 0.28), brassMat);
  rFrame.position.set(0, 0.02, -0.1);
  const rCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.155, 6), ironMat);
  rCylinder.rotation.x = Math.PI / 2;
  rCylinder.position.set(0, 0.04, -0.13);
  const rCylinderGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.071, 0.028, 6), glowAmber);
  rCylinderGlow.rotation.x = Math.PI / 2;
  rCylinderGlow.position.set(0, 0.04, -0.13);
  const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.5, 8), darkSteelMat);
  rBarrel.rotation.x = Math.PI / 2;
  rBarrel.position.set(0, 0.06, -0.47);
  const rUnderlug = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.42), brassMat);
  rUnderlug.position.set(0, 0.024, -0.43);
  const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.038, 0.024), glowAmber);
  rSight.position.set(0, 0.104, -0.69);
  const rHammer = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.058, 0.04), brassMat);
  rHammer.rotation.x = -0.5;
  rHammer.position.set(0, 0.095, 0.03);
  revolver.add(rGrip, rFrame, rCylinder, rCylinderGlow, rBarrel, rUnderlug, rSight, rHammer);
  revolver.userData.muzzleLocal = new THREE.Vector3(0, 0.06, -0.73);

  // 4) 별의 저격소총 · 천뢰 관통 (장거리 레일 바디 + 대구경 망원 스코프 + 칠흑/자전 보라 코일)
  const sniper = new THREE.Group();
  const nStock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.42), polymerMat);
  nStock.position.set(0, -0.025, 0.22);
  const nCheek = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.045, 0.22), woodMat);
  nCheek.position.set(0, 0.065, 0.18);
  const nGrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.18, 0.08), polymerMat);
  nGrip.rotation.x = 0.24;
  nGrip.position.set(0, -0.12, 0.01);
  const nReceiver = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.13, 0.5), darkSteelMat);
  nReceiver.position.set(0, 0.02, -0.2);
  const nMag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.13), ironMat);
  nMag.position.set(0, -0.1, -0.25);
  const nBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.88, 8), darkSteelMat);
  nBarrel.rotation.x = Math.PI / 2;
  nBarrel.position.set(0, 0.035, -0.88);
  const nBrake = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.12), ironMat);
  nBrake.position.set(0, 0.035, -1.34);
  // 망원 스코프 (마운트 + 경통 + 보라빛 대물렌즈 링)
  const nMount1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.04), ironMat);
  nMount1.position.set(0, 0.105, -0.12);
  const nMount2 = nMount1.clone();
  nMount2.position.z = -0.34;
  const nScopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.44, 10), darkSteelMat);
  nScopeTube.rotation.x = Math.PI / 2;
  nScopeTube.position.set(0, 0.145, -0.24);
  const nScopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.12, 10), darkSteelMat);
  nScopeBell.rotation.x = Math.PI / 2;
  nScopeBell.position.set(0, 0.145, -0.49);
  const nScopeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 10), glowViolet);
  nScopeRing.rotation.x = Math.PI / 2;
  nScopeRing.position.set(0, 0.145, -0.54);
  // 측면 레일 에너지 코일
  const nRailL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.62), glowViolet);
  nRailL.position.set(-0.045, 0.04, -0.78);
  const nRailR = nRailL.clone();
  nRailR.position.x = 0.045;
  sniper.add(
    nStock,
    nCheek,
    nGrip,
    nReceiver,
    nMag,
    nBarrel,
    nBrake,
    nMount1,
    nMount2,
    nScopeTube,
    nScopeBell,
    nScopeRing,
    nRailL,
    nRailR
  );
  sniper.userData.muzzleLocal = new THREE.Vector3(0, 0.035, -1.41);

  return { ar, shotgun, revolver, sniper };
}
