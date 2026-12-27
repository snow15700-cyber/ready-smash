// 🚗 '강화하시고, 출발!' 단계·등급·차종 목록 (docs/dev/carup.md 2·3장)
import { HOME_CARS } from '../home/homeCars.js';

export const CARUP_TIERS = {
  basic: { id: 'basic', name: '기본', color: '#8b95a7', bg: 'rgba(139,149,167,0.22)', hex: 0xc8ccd2 },
  bronze: { id: 'bronze', name: '동', color: '#d08a4e', bg: 'rgba(208,138,78,0.24)', hex: 0xd08a4e },
  silver: { id: 'silver', name: '은', color: '#c8d6e8', bg: 'rgba(200,214,232,0.24)', hex: 0xdbeafe },
  gold: { id: 'gold', name: '금', color: '#f5c542', bg: 'rgba(245,197,66,0.26)', hex: 0xf5c542 },
  platinum: { id: 'platinum', name: '백금', color: '#e6f4ff', bg: 'rgba(147,219,255,0.28)', hex: 0xeaf4ff },
};

// 인덱스 1~13 = 강화 단계 (0은 미사용)
export const CARUP_LEVELS = [
  null,
  { lv: 1, tier: 'basic', label: '순정', desc: '원래 09시 차 모습', when: '늘' },
  { lv: 2, tier: 'basic', label: '번쩍이는 새 휠', desc: '진짜 고무 타이어 + 살 있는 휠', when: '늘' },
  { lv: 3, tier: 'bronze', label: '차체 낮추기 + 경주 줄무늬', desc: '낮아진 차체 + 2줄 줄무늬 + 도장 광택', when: '늘' },
  { lv: 4, tier: 'bronze', label: '빛나는 바퀴 자국', desc: '눈길에 타이어 자국이 남고 차 색 빛이 돌다 사라짐', when: '달릴 때' },
  { lv: 5, tier: 'silver', label: '진짜 차 같은 새 차체', desc: '이어진 철판 차체·유리 램프·차 안 의자와 운전대', when: '늘' },
  { lv: 6, tier: 'silver', label: '바닥 네온', desc: '차 밑에서 차 색 빛이 눈 위로 번짐(밤에 돋보임)', when: '늘' },
  { lv: 7, tier: 'silver', label: '눈보라', desc: '출발하고 급하게 꺾을 때 눈가루가 확 일어남', when: '달릴 때' },
  { lv: 8, tier: 'gold', label: '경주차 차체 + 뒷날개', desc: '넓은 바퀴 집·새 휠·뒷날개, 차마다 다른 경주 장비', when: '늘' },
  { lv: 9, tier: 'gold', label: '부스터 불꽃', desc: '배기구에서 희고 푸른 불꽃이 주황으로 길게 뻗고 불티가 튐', when: '부스터' },
  { lv: 10, tier: 'gold', label: '하이드로 점프', desc: '떠올라 한 바퀴 돌고, 내려앉으면 눈이 둥글게 터짐', when: '점프' },
  { lv: 11, tier: 'platinum', label: '진주 흰 차체 + 위로 열리는 문', desc: '흰 차체에 가는 색 줄·빛나는 살 휠·불이 켜지며 위로 열리는 문', when: '늘·문 열기' },
  { lv: 12, tier: 'platinum', label: '빛 꼬리 + 빛나는 휠', desc: '뒷등 빛이 달린 길을 따라 휘고, 빨리 달리면 휠 빛이 둥글게 이어짐', when: '달릴 때' },
  { lv: 13, tier: 'platinum', label: '부스터 변신 + 전용 등장', desc: '옆구리에서 얇은 날개가 펼쳐짐·파란 불꽃·눈바람이 걷히며 등장', when: '부스터·등장' },
];

export const MAX_LEVEL = 13;
export const LINEUP_LEVELS = [1, 5, 8, 11, 13];

// 루돌프 눈썰매는 바퀴가 없어 제외 (carup.md 1·3장)
export const CARUP_CARS = HOME_CARS.filter((c) => c.id !== 'sleigh');
export const CARUP_CAR_BY_ID = Object.fromEntries(CARUP_CARS.map((c) => [c.id, c]));
export const tierOfLevel = (lv) => CARUP_TIERS[CARUP_LEVELS[Math.max(1, Math.min(MAX_LEVEL, lv))].tier];

export const tunable = (id) => Object.hasOwn(CARUP_CAR_BY_ID, id); // 강화할 수 있는 차인가 (눈썰매는 아님)
