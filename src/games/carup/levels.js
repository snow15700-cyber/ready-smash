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
  { lv: 2, tier: 'basic', label: '번쩍이는 새 휠', desc: '멀티스포크 + 반짝이는 림', when: '늘' },
  { lv: 3, tier: 'bronze', label: '차체 낮추기 + 경주 줄무늬', desc: '스탠스 다운 + 2줄 줄무늬 + 동빛 포인트', when: '늘' },
  { lv: 4, tier: 'bronze', label: '색 바퀴 자국', desc: '달릴 때 눈길에 색 타이어 자국', when: '달릴 때' },
  { lv: 5, tier: 'silver', label: '둥근 스포츠 차체 + 에어로·틴팅', desc: '곡선 휠 아치·브레이크 캘리퍼·LED 등·에어로·짙은 유리', when: '늘' },
  { lv: 6, tier: 'silver', label: '바닥 네온', desc: '차 밑 은은한 네온 빛 번짐(밤에 돋보임)', when: '늘' },
  { lv: 7, tier: 'silver', label: '색 연기', desc: '달릴 때 알록달록 뭉게 연기', when: '달릴 때' },
  { lv: 8, tier: 'gold', label: '와이드 스포츠카 차체 + GT 윙', desc: '쐐기형 와이드바디·보닛 덕트·스완넥 윙·버킷 시트', when: '늘' },
  { lv: 9, tier: 'gold', label: '부스터 불꽃', desc: '배기구에서 주황·금빛 부스터 불꽃', when: '부스터' },
  { lv: 10, tier: 'gold', label: '하이드로 점프', desc: '제자리 폴짝 점프 + 착지 링', when: '점프' },
  { lv: 11, tier: 'platinum', label: '하이퍼카 차체 + 시저 도어', desc: '펄 백금 하이퍼카·투명 엔진·코어룸·일자 테일바·시저 도어', when: '늘·문 열기' },
  { lv: 12, tier: 'platinum', label: '빛 꼬리 + 빛나는 휠', desc: '달릴 때 발광 리본 꼬리 + 네온 휠 링', when: '달릴 때' },
  { lv: 13, tier: 'platinum', label: '부스터 변신 + 전용 등장', desc: '옆 날개 펼침·온몸 빛·파란 불꽃·하늘 빛기둥 등장', when: '부스터·등장' },
];

export const MAX_LEVEL = 13;
export const LINEUP_LEVELS = [1, 5, 8, 11, 13];

// 루돌프 눈썰매는 바퀴가 없어 제외 (carup.md 1·3장)
export const CARUP_CARS = HOME_CARS.filter((c) => c.id !== 'sleigh');
export const CARUP_CAR_BY_ID = Object.fromEntries(CARUP_CARS.map((c) => [c.id, c]));
export const tierOfLevel = (lv) => CARUP_TIERS[CARUP_LEVELS[Math.max(1, Math.min(MAX_LEVEL, lv))].tier];

export const tunable = (id) => Object.hasOwn(CARUP_CAR_BY_ID, id); // 강화할 수 있는 차인가 (눈썰매는 아님)
