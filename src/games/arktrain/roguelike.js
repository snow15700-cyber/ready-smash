// Slay-the-Spire Hybrid Roguelike Route Map, Reward Cards, and Rescue Events

export const NODE_TYPES = {
  battle: {
    type: 'battle',
    label: '일반 전투역',
    icon: '⚔️',
    color: '#8cc4ff',
    desc: '서리 좀비 무리를 돌파하고 고철과 강화 카드를 획득합니다.',
  },
  elite: {
    type: 'elite',
    label: '엘리트 전투역',
    icon: '💀',
    color: '#ff8a66',
    desc: '강력한 서리 돌격대와 교전! 더 많은 고철과 희귀 카드를 보장합니다.',
  },
  event: {
    type: 'event',
    label: '구조·이벤트역',
    icon: '❓',
    color: '#ffd978',
    desc: '설원 폐역에서 구조 신호가 잡혔습니다. 식구를 구출하거나 보급품을 확보하세요.',
  },
  forge: {
    type: 'forge',
    label: '정비·강화역',
    icon: '🔧',
    color: '#7ee6b2',
    desc: '무료 열차 바리케이드 수리와 무기 강화 35% 할인을 지원하는 정비역입니다.',
  },
  boss: {
    type: 'boss',
    label: '최종 보스역',
    icon: '❄️',
    color: '#a8b8ff',
    desc: '얼음 호수 폐역의 수호자 — 최종 보스 [서리 닻지기]가 기다립니다.',
  },
};

const STATION_NAMES = {
  battle: [
    '백야 신호소',
    '서리 침목 구간',
    '폐쇄 화물선',
    '얼음 협곡 철교',
    '눈보라 분기점',
    '구 탄광 인입선',
  ],
  elite: [
    '동결 군수 기지',
    '서리 늑대 조차장',
    '폭설 검문소',
    '빙벽 제설 기지',
  ],
  event: [
    '고립 대피소',
    '버려진 보급 플랫폼',
    '설원 등대 앞 정류장',
    '눈에 파묻힌 화물역',
  ],
  forge: [
    '증기 정비창',
    '난방 기관고',
    '철도 공작소',
  ],
  boss: ['얼음 호수 폐역 · 서리 닻지기'],
};

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickName(type, usedNames) {
  const pool = STATION_NAMES[type] || STATION_NAMES.battle;
  const unused = pool.filter((n) => !usedNames.has(n));
  const list = unused.length > 0 ? unused : pool;
  const chosen = list[Math.floor(Math.random() * list.length)];
  usedNames.add(chosen);
  return chosen;
}

function chooseStopTypes(stopIdx, count) {
  if (stopIdx === 0) {
    return Array.from({ length: count }, () => 'battle');
  }
  if (stopIdx === 5) {
    return ['boss'];
  }
  // Stops 1..4: balanced Slay-the-Spire branching mix
  if (stopIdx === 1) {
    const base = ['battle', 'event', 'battle'];
    return shuffle(base).slice(0, count);
  }
  if (stopIdx === 2) {
    const base = count === 2 ? ['elite', 'event'] : ['elite', 'event', 'battle'];
    return shuffle(base);
  }
  if (stopIdx === 3) {
    const base = count === 2 ? ['forge', 'event'] : ['forge', 'elite', 'event'];
    return shuffle(base);
  }
  // Stop 4 (pre-boss): always offer a forge and an elite option
  const base = count === 2 ? ['forge', 'elite'] : ['forge', 'elite', 'event'];
  return shuffle(base);
}

/**
 * Generates a 6-stop branching Slay-the-Spire railway map (stops 0..5).
 * Stop 0: 1~2 starting battle nodes
 * Stops 1..4: 2~3 branching nodes per stop connected cleanly via nextIds
 * Stop 5: single final boss node ('서리 닻지기')
 */
export function generateRouteMap() {
  const usedNames = new Set();
  const stops = [];
  const nodesById = {};

  const stopCounts = [
    Math.random() < 0.35 ? 1 : 2, // Stop 0: 1~2 battle nodes
    Math.random() < 0.5 ? 2 : 3,  // Stop 1: 2~3 nodes
    Math.random() < 0.4 ? 2 : 3,  // Stop 2: 2~3 nodes
    Math.random() < 0.4 ? 2 : 3,  // Stop 3: 2~3 nodes
    Math.random() < 0.5 ? 2 : 3,  // Stop 4: 2~3 nodes
    1,                            // Stop 5: boss
  ];

  for (let s = 0; s < 6; s++) {
    const count = stopCounts[s];
    const types = chooseStopTypes(s, count);
    const layer = [];

    for (let i = 0; i < count; i++) {
      const type = types[i];
      const meta = NODE_TYPES[type] || NODE_TYPES.battle;
      const id = `s${s}_${i}`;
      const xNorm = count === 1 ? 0.5 : i / (count - 1);
      const node = {
        id,
        stop: s,
        lane: i,
        xNorm,
        type,
        name: pickName(type, usedNames),
        label: meta.label,
        icon: meta.icon,
        color: meta.color,
        desc: meta.desc,
        nextIds: [],
        prevIds: [],
        visited: false,
        cleared: false,
      };
      layer.push(node);
      nodesById[id] = node;
    }
    stops.push(layer);
  }

  // Connect adjacent layers cleanly without orphan nodes or harsh crossings
  for (let s = 0; s < 5; s++) {
    const curr = stops[s];
    const next = stops[s + 1];

    const link = (a, b) => {
      if (!a.nextIds.includes(b.id)) a.nextIds.push(b.id);
      if (!b.prevIds.includes(a.id)) b.prevIds.push(a.id);
    };

    if (next.length === 1) {
      for (const a of curr) link(a, next[0]);
      continue;
    }
    if (curr.length === 1) {
      for (const b of next) link(curr[0], b);
      continue;
    }

    // 1) Each node in curr connects to its closest lane in next
    for (let i = 0; i < curr.length; i++) {
      const mapped = Math.round((i / (curr.length - 1)) * (next.length - 1));
      link(curr[i], next[mapped]);

      // Optional clean adjacent branch for Slay-the-Spire path choice
      const alt = mapped + (Math.random() < 0.5 ? 1 : -1);
      if (alt >= 0 && alt < next.length && Math.random() < 0.65) {
        link(curr[i], next[alt]);
      }
    }

    // 2) Guarantee every node in next has at least one incoming rail
    for (let j = 0; j < next.length; j++) {
      if (next[j].prevIds.length === 0) {
        const mappedPrev = Math.round((j / (next.length - 1)) * (curr.length - 1));
        link(curr[mappedPrev], next[j]);
      }
    }
  }

  return {
    stops,
    nodesById,
    startIds: stops[0].map((n) => n.id),
    bossId: stops[5][0].id,
  };
}

/**
 * Helper to get selectable next node IDs from the current node (or start nodes if null).
 */
export function getReachableNodeIds(routeMap, currentNodeId = null) {
  if (!routeMap) return [];
  if (!currentNodeId) return routeMap.startIds.slice();
  const node = routeMap.nodesById?.[currentNodeId];
  return node ? node.nextIds.slice() : [];
}

// === 12 Distinct Roguelike Run Reward Cards ===
export const RUN_CARDS = [
  {
    id: 'chain_frost',
    name: '연쇄 빙결탄',
    rarity: 'rare',
    icon: '❄️',
    desc: '사격 명중 시 주변 적에게 빙결 냉기가 연쇄 전이되어 이동 속도를 35% 늦춥니다.',
    stat: { chainFrost: true, frostSlow: 0.35, frostRadius: 3.6 },
  },
  {
    id: 'just_reload_frenzy',
    name: '저스트 리로드 폭주',
    rarity: 'rare',
    icon: '⚡',
    desc: '저스트 리로드 성공 시 5초간 연사력 +35%, 탄환 피해 +25%가 적용됩니다.',
    stat: { justReloadFireRateMult: 1.35, justReloadDmgBonus: 0.25, justReloadBuffDur: 5.0 },
  },
  {
    id: 'partner_sync',
    name: '파트너 화력 동조',
    rarity: 'rare',
    icon: '🤝',
    desc: '파트너 봇의 사격 피해가 +45% 증가하고, 팀 시너지 스킬 쿨타임이 22% 줄어듭니다.',
    stat: { partnerDmgMult: 1.45, partnerSynergyCdMult: 0.78 },
  },
  {
    id: 'slide_reload',
    name: '슬라이드 즉시 장전',
    rarity: 'uncommon',
    icon: '💨',
    desc: '슬라이드 회피 시 탄창이 즉시 자동 장전되며 슬라이드 속도가 +15% 빨라집니다.',
    stat: { slideAutoReload: true, slideSpeedBonus: 0.15 },
  },
  {
    id: 'weakpoint_crit',
    name: '약점 치명타 +35%',
    rarity: 'uncommon',
    icon: '🎯',
    desc: '헤드샷 및 보스 코어 약점 사격의 치명타 배율이 +35% 추가로 상승합니다.',
    stat: { critMultBonus: 0.35 },
  },
  {
    id: 'steel_barricade',
    name: '강철 바리케이드',
    rarity: 'common',
    icon: '🛡️',
    desc: '모든 열차 바리케이드 최대 내구도가 +60 증가하고 받는 피해가 25% 감소합니다.',
    stat: { barricadeMaxHpBonus: 60, barricadeDmgReduction: 0.25 },
  },
  {
    id: 'engine_overcharge',
    name: '기관차 과충전',
    rarity: 'rare',
    icon: '🚂',
    desc: '자동 포탑 연사력이 +45% 빨라지고 플레이어 기본 공격력이 +15% 상승합니다.',
    stat: { turretFireRateMult: 1.45, atkMultBonus: 0.15 },
  },
  {
    id: 'scrap_looter',
    name: '고철 약탈자',
    rarity: 'common',
    icon: '⚙️',
    desc: '좀비 처치 및 역 정차 보상으로 얻는 고철 획득량이 +35% 증가합니다.',
    stat: { scrapMultBonus: 0.35 },
  },
  {
    id: 'rapid_stamina',
    name: '급속 기력 회복',
    rarity: 'common',
    icon: '🔥',
    desc: '기력 재생 속도가 +45% 빨라지고 회피·슬라이드 기력 소모가 20% 줄어듭니다.',
    stat: { staminaRegenBonus: 0.45, dodgeCostMult: 0.8 },
  },
  {
    id: 'extended_mag',
    name: '탄창 확장 +35%',
    rarity: 'common',
    icon: '🔫',
    desc: '모든 총기의 최대 탄창 용량이 +35% 증가하고 재장전 속도가 12% 빨라집니다.',
    stat: { magSizeBonus: 0.35, reloadSpeedBonus: 0.12 },
  },
  {
    id: 'mythic_accel',
    name: '신화 게이지 가속',
    rarity: 'uncommon',
    icon: '✨',
    desc: '공격 및 타이밍 반격 시 신화 궁극기 게이지 충전 속도가 +35% 증가합니다.',
    stat: { ultGaugeMultBonus: 0.35 },
  },
  {
    id: 'hearth_blessing',
    name: '난로 온기 축복',
    rarity: 'uncommon',
    icon: '🧣',
    desc: '최대 체력이 +25 증가하고 1번 객실 식구들 옆에서 회복 효율이 1.5배가 됩니다.',
    stat: { maxHpBonus: 25, cabinHealMult: 1.5 },
  },
];

/**
 * Picks 3 distinct reward cards, excluding ownedIds when possible.
 * If isElite is true, guarantees rare cards are prioritized in the selection.
 */
export function pickRewardCards(ownedIds = [], isElite = false) {
  const ownedSet = ownedIds instanceof Set ? ownedIds : new Set(ownedIds || []);
  let pool = RUN_CARDS.filter((c) => !ownedSet.has(c.id));

  if (pool.length < 3) {
    const fallback = shuffle(RUN_CARDS.filter((c) => ownedSet.has(c.id)));
    pool = pool.concat(fallback);
  }

  const picked = [];
  const used = new Set();

  const takeFrom = (candidates) => {
    const avail = shuffle(candidates.filter((c) => !used.has(c.id)));
    if (avail.length > 0) {
      picked.push(avail[0]);
      used.add(avail[0].id);
      return true;
    }
    return false;
  };

  if (isElite) {
    // Elite clear: guarantee at least 1~2 rare cards and prefer uncommon+
    takeFrom(pool.filter((c) => c.rarity === 'rare'));
    if (Math.random() < 0.65) {
      takeFrom(pool.filter((c) => c.rarity === 'rare'));
    } else {
      takeFrom(pool.filter((c) => c.rarity === 'uncommon'));
    }
  } else {
    // Normal clear: chance for 1 rare or uncommon, plus standard mix
    if (Math.random() < 0.35) {
      takeFrom(pool.filter((c) => c.rarity === 'rare'));
    } else {
      takeFrom(pool.filter((c) => c.rarity === 'uncommon'));
    }
  }

  while (picked.length < 3) {
    if (!takeFrom(pool)) break;
  }

  return shuffle(picked);
}

// === 4 Heartfelt '?' Station Rescue Events ===
export const RESCUE_EVENTS = [
  {
    id: 'snowstorm_kitten',
    title: '눈보라 속 대피소와 아기 고양이',
    icon: '🐱',
    rescueTarget: '생존자 소녀 & 아기 고양이',
    desc: '무너진 대합실 난로 옆에서 어린 생존자가 떨고 있는 아기 고양이를 품에 안고 구조 신호를 보내고 있습니다.',
    choices: [
      {
        label: '연막탄을 던지고 둘 다 열차로 구출한다 (고철 -10)',
        outcomeDesc: '무사히 1번 객실로 데려왔습니다! 모카가 새 친구를 반갑게 맞이합니다. 식구가 늘었습니다!',
        rescue: true,
        scrapDelta: -10,
        hpDelta: 8,
      },
      {
        label: '눈보라를 직접 뚫고 뛰어 들어가 구출한다 (체력 -10)',
        outcomeDesc: '살짝 동상에 걸렸지만 둘 다 안전하게 태웠습니다! 소녀가 아끼던 예비 부품을 건넵니다.',
        rescue: true,
        scrapDelta: 12,
        hpDelta: -10,
      },
      {
        label: '아쉽지만 앞쪽 보급 상자만 챙겨 떠난다 (고철 +30)',
        outcomeDesc: '고철을 넉넉히 챙겼지만, 멀어지는 대피소 불빛이 마음에 오래 남습니다.',
        rescue: false,
        scrapDelta: 30,
        hpDelta: 0,
      },
    ],
  },
  {
    id: 'trapped_rescue_dog',
    title: '얼어붙은 화물칸의 구조견 "보리"',
    icon: '🐶',
    rescueTarget: '설원 구조견 보리',
    desc: '닫힌 화물칸 틈새로 따뜻한 목도리를 두른 강아지가 낑낑거리며 앞발을 내밀고 있습니다.',
    choices: [
      {
        label: '따뜻한 통조림으로 달래며 문을 열어 구출한다 (고철 -6)',
        outcomeDesc: '보리가 꼬리를 세차게 흔들며 객실로 뛰어듭니다! 식구들의 사기가 한껏 올랐습니다.',
        rescue: true,
        scrapDelta: -6,
        hpDelta: 12,
      },
      {
        label: '쇠지렛대로 얼어붙은 철문을 힘껏 뜯어낸다 (체력 -8)',
        outcomeDesc: '팔이 뻐근하지만 보리를 무사히 구출했습니다! 화물칸 구석에서 고철도 함께 챙겼습니다.',
        rescue: true,
        scrapDelta: 14,
        hpDelta: -8,
      },
      {
        label: '바깥 적재함의 비상식량과 고철만 수거한다 (고철 +26, 체력 +10)',
        outcomeDesc: '든든한 물자를 확보하고 서둘러 열차로 복귀했습니다.',
        rescue: false,
        scrapDelta: 26,
        hpDelta: 10,
      },
    ],
  },
  {
    id: 'frozen_mechanic',
    title: '폐역 기관고의 노장 정비공',
    icon: '🧑‍🔧',
    rescueTarget: '철도 정비공 할아버지',
    desc: '눈더미에 발목이 묶인 늙은 철도 정비공이 낡은 랜턴을 흔들며 열차를 향해 외칩니다.',
    choices: [
      {
        label: '열차 윈치로 눈더미를 치우고 정중히 모셔온다 (고철 -8)',
        outcomeDesc: '할아버지가 1번 객실 난로 앞에서 웃으며 "이 열차, 내가 튼튼히 봐주지!"라고 약속합니다.',
        rescue: true,
        scrapDelta: -8,
        hpDelta: 5,
      },
      {
        label: '서리 좀비가 오기 전에 직접 부축해 데려온다 (체력 -12, 고철 +18)',
        outcomeDesc: '아슬아슬하게 탑승에 성공! 정비공이 챙겨 온 고급 공구와 고철을 기꺼이 나눕니다.',
        rescue: true,
        scrapDelta: 18,
        hpDelta: -12,
      },
      {
        label: '기관고 선반의 여분 강철판만 급히 챙긴다 (고철 +36)',
        outcomeDesc: '많은 고철을 얻었지만 차가운 기관고에 정적만이 남았습니다.',
        rescue: false,
        scrapDelta: 36,
        hpDelta: 0,
      },
    ],
  },
  {
    id: 'wandering_apothecary',
    title: '설원 등대 앞 떠돌이 약사',
    icon: '🩺',
    rescueTarget: '설원 약사',
    desc: '얼어붙은 등대 아래에서 약품 가방을 끌어안은 생존자가 따뜻한 차를 끓이며 지나가는 열차를 기다립니다.',
    choices: [
      {
        label: '고철로 썰매 수리를 돕고 열차에 동행한다 (고철 -12, 체력 +28)',
        outcomeDesc: '약사가 1번 객실에 합류해 모두에게 따뜻한 허브차를 대접합니다. 체력이 크게 회복됩니다!',
        rescue: true,
        scrapDelta: -12,
        hpDelta: 28,
      },
      {
        label: '서둘러 손을 잡아 열차 위로 끌어올린다 (체력 +15)',
        outcomeDesc: '약사가 고마워하며 응급 붕대를 감아 주었습니다. 새로운 식구가 합류했습니다!',
        rescue: true,
        scrapDelta: 4,
        hpDelta: 15,
      },
      {
        label: '주변에 흩어진 약품 상자와 고철만 챙긴다 (고철 +32, 체력 -5)',
        outcomeDesc: '찬바람을 맞으며 물자를 회수해 열차로 돌아왔습니다.',
        rescue: false,
        scrapDelta: 32,
        hpDelta: -5,
      },
    ],
  },
];

/**
 * Picks a rescue event, preferring ones not yet seen in this run.
 */
export function pickRescueEvent(seenIds = []) {
  const seenSet = seenIds instanceof Set ? seenIds : new Set(seenIds || []);
  const unseen = RESCUE_EVENTS.filter((e) => !seenSet.has(e.id));
  const pool = unseen.length > 0 ? unseen : RESCUE_EVENTS;
  return pool[Math.floor(Math.random() * pool.length)];
}
