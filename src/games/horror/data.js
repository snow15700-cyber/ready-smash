// 「귀가」 2단계 게임 데이터 정의 (10F → 1F 연속 하강 로그라이크)
// 코어 엔진·레벨·괴물·어댑터가 공유하는 정적 데이터 상수 모음

/**
 * 8종 패시브 특성 풀 (층 돌파 보상 및 5층 관리실 쉼터 선택지)
 * effect 키는 engine.js / monsters.js의 ctx.mods에서 직접 참조한다.
 */
export const PASSIVES = [
  {
    id: 'dark_stride',
    type: '패시브 특성',
    name: '어둠 적응',
    desc: '손전등을 끄고 이동할 때 이동 속도가 25% 빨라집니다.',
    effect: { darkSpeedMult: 1.25 },
  },
  {
    id: 'noise_sense',
    type: '패시브 특성',
    name: '노이즈 조기 감지',
    desc: '방향성 VHS 위험 글리치가 평소보다 40% 더 멀리서 반응합니다.',
    effect: { noiseRangeMult: 1.4 },
  },
  {
    id: 'long_breath',
    type: '패시브 특성',
    name: '긴 호흡',
    desc: '스태미나 회복 속도가 45% 빨라지고 달리기 소모량이 15% 줄어듭니다.',
    effect: { staminaRegenMult: 1.45, staminaDrainMult: 0.85 },
  },
  {
    id: 'light_step',
    type: '패시브 특성',
    name: '가벼운 발걸음',
    desc: '웅크려 이동 속도가 25% 빨라지고, 이동 시 관리인 경계 유인 거리가 40% 줄어듭니다.',
    effect: { stepNoiseMult: 0.6, crouchSpeedMult: 1.25 },
  },
  {
    id: 'mirror_echo',
    type: '패시브 특성',
    name: '거울 잔상',
    desc: '[2] 손거울의 등 뒤 응시 고정 지속 시간이 2.5초 늘어납니다.',
    effect: { mirrorDurationBonus: 2.5 },
  },
  {
    id: 'wide_flash',
    type: '패시브 특성',
    name: '확장 플래시',
    desc: '[3] 강력 플래시의 괴물 경직 시간이 1.5초 늘어나고 유효 사거리가 25% 확장됩니다.',
    effect: { flashStunBonus: 1.5, flashRangeMult: 1.25 },
  },
  {
    id: 'quick_hands',
    type: '패시브 특성',
    name: '재빠른 손놀림',
    desc: '차단기·열쇠·쪽지 상호작용이 빨라지고, 번호키 오입력 경보를 1회 무효화합니다.',
    effect: { interactSpeedMult: 1.5, keypadGrace: 1 },
  },
  {
    id: 'memory_echo',
    type: '패시브 특성',
    name: '기억의 메아리',
    desc: '근처 기억 쪽지와 번호키 단서 표지판이 희미한 백색 윤곽으로 더 잘 보입니다.',
    effect: { noteGlowRange: 10, noteHintBonus: true },
  },
];

/**
 * 3종 생존 도구 충전·강화 보상 풀 ([1] 부적, [2] 손거울, [3] 강력 플래시)
 */
export const TOOL_REWARDS = [
  {
    id: 'talisman_refill',
    tool: 'talisman',
    type: '생존 도구',
    name: '덧붙인 부적',
    desc: '[1] 부적 보유 수를 +1 충전하고, 즉사 방어 직후 회피 여유 시간을 +0.8초 늘립니다.',
    refill: 1,
    upgrade: { talismanGraceBonus: 0.8 },
  },
  {
    id: 'mirror_refill',
    tool: 'mirror',
    type: '생존 도구',
    name: '손거울 보수',
    desc: '[2] 손거울 사용 횟수를 +1 충전하고, 등 뒤 고정 시간을 +1.5초 연장합니다.',
    refill: 1,
    upgrade: { mirrorDurationBonus: 1.5 },
  },
  {
    id: 'flash_refill',
    tool: 'flash',
    type: '생존 도구',
    name: '고출력 플래시 전지',
    desc: '[3] 강력 플래시 사용 횟수를 +1 충전하고, 전방 괴물 경직 시간을 +1.0초 연장합니다.',
    refill: 1,
    upgrade: { flashStunBonus: 1.0 },
  },
];

/**
 * 10층 → 1층 연속 하강 구성표
 * - upper (10~8F): 차가운 녹회색 콘크리트 복도
 * - mid   (7~4F): 빛바랜 노란 형광등 세탁실·관리실 (5F = 안전 쉼터)
 * - lower (3~1F): 붉은 비상등 보일러실·지하주차장 → 1F 새벽 현관 로비
 */
export const FLOOR_CONFIGS = [
  {
    floor: 10,
    zone: 'upper',
    isSafeFloor: false,
    layout: 'I',
    label: '10층 · 낡은 상층 복도',
    objectives: { needKey: true, needBreaker: true, needKeypad: false },
    monsters: ['watcher', 'redlight'],
    noteId: 'note_10f',
  },
  {
    floor: 9,
    zone: 'upper',
    isSafeFloor: false,
    layout: 'L',
    label: '9층 · 꺾인 복도',
    objectives: { needKey: true, needBreaker: false, needKeypad: true },
    monsters: ['watcher', 'redlight'],
    noteId: null,
  },
  {
    floor: 8,
    zone: 'upper',
    isSafeFloor: false,
    layout: 'U',
    label: '8층 · 닫힌 현관들',
    objectives: { needKey: true, needBreaker: true, needKeypad: false },
    monsters: ['watcher', 'redlight'],
    noteId: 'note_8f',
  },
  {
    floor: 7,
    zone: 'mid',
    isSafeFloor: false,
    layout: 'L',
    label: '7층 · 세탁실 복도',
    objectives: { needKey: false, needBreaker: true, needKeypad: true },
    monsters: ['redlight', 'static'],
    noteId: null,
  },
  {
    floor: 6,
    zone: 'mid',
    isSafeFloor: false,
    layout: 'O',
    label: '6층 · 순환 복도',
    objectives: { needKey: true, needBreaker: true, needKeypad: true },
    monsters: ['watcher', 'static'],
    noteId: 'note_6f',
  },
  {
    floor: 5,
    zone: 'mid',
    isSafeFloor: true,
    layout: 'I',
    label: '5층 · 관리실 안전 쉼터',
    objectives: { needKey: false, needBreaker: false, needKeypad: false },
    monsters: [],
    noteId: 'note_5f',
  },
  {
    floor: 4,
    zone: 'mid',
    isSafeFloor: false,
    layout: 'U',
    label: '4층 · 폐쇄된 창고',
    objectives: { needKey: true, needBreaker: false, needKeypad: true },
    monsters: ['watcher', 'redlight', 'static'],
    noteId: null,
  },
  {
    floor: 3,
    zone: 'lower',
    isSafeFloor: false,
    layout: 'L',
    label: '3층 · 보일러 배관실',
    objectives: { needKey: false, needBreaker: true, needKeypad: true },
    monsters: ['static', 'janitor'],
    noteId: null,
  },
  {
    floor: 2,
    zone: 'lower',
    isSafeFloor: false,
    layout: 'O',
    label: '2층 · 지하주차장 연결층',
    objectives: { needKey: true, needBreaker: true, needKeypad: true },
    monsters: ['redlight', 'static', 'janitor'],
    noteId: 'note_2f',
  },
  {
    floor: 1,
    zone: 'lower',
    isSafeFloor: false,
    layout: 'U',
    label: '1층 · 새벽 현관 로비',
    objectives: { needKey: true, needBreaker: true, needKeypad: true },
    monsters: ['watcher', 'redlight', 'janitor'],
    noteId: null,
  },
];

export const FLOOR_CONFIG_BY_FLOOR = Object.fromEntries(
  FLOOR_CONFIGS.map((cfg) => [cfg.floor, cfg])
);

export function getFloorConfig(floorNum) {
  return FLOOR_CONFIG_BY_FLOOR[floorNum] || FLOOR_CONFIGS[0];
}

/**
 * 4종 괴물 도감 (100% 무음 시각 단서 & 파훼 규칙)
 */
export const MONSTER_ENTRIES = {
  watcher: {
    id: 'watcher',
    name: '복도 끝 그림자 (감시자)',
    zone: '전 층 (10~1F)',
    cue: '등 뒤 가장자리에 붉은 VHS 노이즈가 번지며, 뒤돌아볼 때마다 가까워져 있다.',
    rule: '시야 안에 넣고 쳐다보면 움직임을 멈춘다. [2] 손거울을 켜면 등 뒤도 응시 판정으로 고정할 수 있다.',
  },
  redlight: {
    id: 'redlight',
    name: '적등의 이웃 (센서귀)',
    zone: '전 층 (10~1F)',
    cue: '접근하는 구간의 복도 센서등이 붉게 점멸한다.',
    rule: '손전등(F)을 끄고 웅크려(C) 어둠이나 현관 틈에 숨으면 지나간다. 빛을 비추면 즉시 돌진한다.',
  },
  static: {
    id: 'static',
    name: '노이즈 덩어리 (잡음)',
    zone: '중층·하층 (7~2F)',
    cue: 'TV 정전기처럼 일렁이는 회백색 실루엣. 정면으로 쳐다보면 화면 중앙에 굵은 백색 정전기 띠가 치솟는다.',
    rule: '감시자와 정반대다. 오래 쳐다볼수록 빠르게 달려드므로 고개를 돌려 시선을 피한 채 지나가야 한다.',
  },
  janitor: {
    id: 'janitor',
    name: '관리인 (소등자)',
    zone: '하층 전용 (3~1F)',
    cue: '지나가는 복도의 센서등을 차례대로 꺼뜨리며 암전을 만들고, 허리춤의 낡은 열쇠 꾸러미가 희미한 호박빛으로 흔들린다.',
    rule: '차단기 작동이나 번호키 오입력 경보 위치로 곧장 추적해 온다. 경보 직후 자리를 이탈하거나 [3] 강력 플래시로 저지하라.',
  },
};

/**
 * 5종 영구 기억 쪽지 — 「철거된 우리 아파트의 마지막 밤」
 * 배치 층: 10F, 8F, 6F, 5F, 2F (5개 전부 수집 시 1층 탈출에서 진엔딩 해금)
 */
export const MEMORY_NOTES = {
  note_10f: {
    id: 'note_10f',
    floor: '10F',
    title: '1004호 현관 틈의 메모',
    body: '내일 아침이면 이 아파트가 철거된다. 엘리베이터는 이미 10층에서 전원이 끊겼다. 밤에 복도 센서등이 붉게 바뀌면 절대 불을 켜지 말 것. 비상계단 열쇠는 경비 아저씨가 두꺼비집 근처나 우편함에 두고 간다고 했다.',
  },
  note_8f: {
    id: 'note_8f',
    floor: '8F',
    title: '802호 우편함의 철거 안내문',
    body: '재개발 이주 마감: 밤 11시 59분. 8층 세대는 전부 이사를 마쳤는데, 복도 끝에서 누군가 오래된 캠코더(REC · 10F)를 든 채 문패를 하나씩 찍고 있었다. 분명 낯익은 손이었다.',
  },
  note_6f: {
    id: 'note_6f',
    floor: '6F',
    title: '6층 세탁실 벽면의 찢긴 일기',
    body: '기억이 오래된 비디오테이프처럼 지직거린다. 잊으려 할수록 눈앞의 정전기가 더 짙어진다. 정면으로 마주 보지 말고, 그냥 지나쳐야 한다. 우리가 마지막 밤에 두고 나온 건 열쇠가 아니라 인사였다.',
  },
  note_5f: {
    id: 'note_5f',
    floor: '5F',
    title: '5층 관리실 책상 위 근무일지',
    body: '백열등만 겨우 켜 둔 관리실. "전 세대 퇴거 확인 완료. 1층 차단기 내리기 전 마지막 순찰 중. 1004호 아이가 두고 간 VHS 테이프를 찾으러 다시 10층으로 올라갔다. 새벽이 오기 전에 꼭 데려와야 한다."',
  },
  note_2f: {
    id: 'note_2f',
    floor: '2F',
    title: '2층 지하 연결로의 구겨진 테이프 라벨',
    body: '라벨에 번진 매직 글씨: 「REC · 10F — 우리 집 마지막 밤」. 철거 전날 밤, 작별 인사를 남기려다 잠든 테이프는 끝나지 않고 계속 10층으로 되감기고 있었다. 이제 1층 새벽 문을 열고 깨어나도 괜찮다.',
  },
};

/**
 * 멀티 엔딩 데이터 (일반 엔딩 = 10층 루프 / 진엔딩 = 기억 쪽지 5종 수집 후 새벽 각성)
 */
export const ENDINGS = {
  normal: {
    id: 'normal',
    badge: 'ENDING A · REWIND 10F',
    title: '되감기는 마지막 밤',
    subtitle: '1층 현관문을 열었지만, VHS 테이프는 아직 끝나지 않았다.',
    paragraphs: [
      '무거운 1층 자동문을 밀고 나서는 순간, 눈앞의 새벽빛이 거칠게 찢어지며 화면이 뒤로 감기기 시작한다.',
      '스피커 없는 낡은 브라운관 속에서 테이프가 찰칵 멈추는 감각. 정신을 차려 보니 손에는 여전히 차가운 손전등이 들려 있고, 등 뒤에는 1004호 철문이 닫혀 있다.',
      '이 아파트의 마지막 밤에 남겨진 5개의 기억 쪽지를 모두 찾지 못한다면, 테이프는 몇 번이고 10층에서 다시 재생될 것이다.',
    ],
  },
  true: {
    id: 'true',
    badge: 'TRUE ENDING · DAWN 01F',
    title: '새벽 귀가',
    subtitle: '철거된 우리 아파트의 마지막 밤을 마주하고, 마침내 아침으로 깨어났다.',
    paragraphs: [
      '1층 유리문 너머로 차가운 녹색 형광등 대신 맑고 푸른 새벽빛이 스며든다. 복도를 채우던 정전기와 붉은 센서등은 빛 속에서 조용히 흩어진다.',
      '모아 둔 5장의 기억이 하나의 테이프로 이어진다. 철거 전날 밤, 1004호를 떠나기 싫어 끝내 누르지 못했던 정지 버튼이 지금 비로소 눌린다.',
      '광장 구석의 낡은 브라운관 TV에서 붉은 REC 불빛이 꺼진다. 오래 머물렀던 밤을 뒤로하고, 당신은 마침내 진짜 집으로 돌아간다.',
    ],
  },
};
