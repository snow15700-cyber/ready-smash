// 🏠 내 집 숫자 한 곳 (docs/dev/home.md) — 서버 SQL과 같은 값으로 (가격은 서버가 다시 계산, 여기 값은 화면 표시용)
export const HOUSE_PRICE = { 1: 2980, 2: 6980, 3: 14980 }; // ✅ 12/21 사용자: 원룸 2,980 · 투룸 6,980 · 쓰리룸 14,980 (R13, SQL 148)
export const SIZE_NAME = { 1: '원룸', 2: '투룸', 3: '쓰리룸' };
// ✅ 12/15 사용자: 집은 한 채만(새로 사면 이사 — 옛 집은 없어지고 코인은 돌려받지 않음) · 크기 순서 없이 아무거나 바로 (R15)
export const FURN_MAX = 40; // 한 집 가구 상한 (Q7)
// 🛋️ 가구 가격 (✅ 12/15 사용자 'B 보통' → ✅ 12/18 사용자 '가구 모두 2배') — 서버 SQL 136과 같은 값 (서버가 다시 계산, 여기 값은 화면 표시용)
export const FURN_PRICE = { bed: 1000, deskB: 700, chair: 300, rug: 500, lamp: 500, plant: 300, tank: 800, frame: 300, frameB: 300,
  // 3-5단계 새 가구 (✅ 12/18 사용자: 🏓 = 같은 급 생활 가구의 2배 · ❄️ = 2.5배) — 서버 SQL 136과 같게
  sofa: 900, coffeeTable: 400, bookshelf: 700, coatRack: 300, tvStand: 800, drawers: 500, dining: 1000, wallClock: 300,
  ppTable: 1800, netDivider: 1200, ballLamp: 1000, paddleChair: 1400, scoreClock: 800,
  fireplace: 2500, rockingChair: 1750, furRug: 1250, firewood: 1000, wallShelf: 1250,
  paddleRack: 1200, trophyCase: 1600, recordFrame: 800, // 🏆 6-1 탁구 전시 (12/18 사용자 '보통')
  tankBig: 2000, // 🐠 6-3 큰 수조 (12/18 사용자)
  photoFrame: 800, photoBoard: 1500, // 🐋 6-5 대어 폴라로이드 액자·사진 보드 (12/18 사용자) — 서버 SQL 141과 같게
  clockMask: 500, clockBag: 500, clockWood: 500, // 🏠 지각 대리의 전자시계 (1/1 사용자) — 서버 SQL 192와 같게
  mirrorBall: 500, penguinRack: 500, miniSnowman: 500, hideBucket: 500, // 🏠 가짜 펭귄 · 눈사람 아이 (1/1 사용자) — 서버 SQL 194와 같게
  fishChair: 500, fishBucket: 500, catTower: 500, silverDish: 500, // 🏠 낚시 영감 · 고양이 집사 (1/1 사용자) — 서버 SQL 194와 같게
  breadOven: 500, breadCushion: 500, starLamp: 500, starScope: 500 }; // 🏠 김제빵 · 별 보는 사람 (1/1 사용자) — 서버 SQL 195와 같게
// 🏠 이웃의 가구 → 누구의 것 (그 단골의 다섯 번째 부탁까지 끝낸 사람만 삼) — 서버 SQL 195 pingpong__furn_npc와 같게
export const FURN_NPC = { clockMask: 'late', clockBag: 'late', clockWood: 'late', mirrorBall: 'penguin', penguinRack: 'penguin', miniSnowman: 'snowkid', hideBucket: 'snowkid', fishChair: 'angler', fishBucket: 'angler', catTower: 'butler', silverDish: 'butler', breadOven: 'baker', breadCushion: 'baker', starLamp: 'star', starScope: 'star' };
// 🐋 6-5 폴라로이드에 거는 사진 수 (서버 SQL 141과 같게)
export const PHOTO_CAP = { photoFrame: 1, photoBoard: 5 };
// 🐟 6-3 수조 한 개에 넣는 물고기 수 (✅ 12/18 사용자 R8) — 서버 SQL 138과 같게
export const TANK_CAP = { tank: 1, tankBig: 3 }; // 12/18 사용자: 작은 1 · 큰 3 (전: 3 · 8)
// 🎁 스타터팩 = 기본 8개 묶음 (따로 사면 4,400 → 3,000, 12/18 2배) · 세우는 액자(frameB)는 따로만
export const STARTER = { price: 3000, items: ['bed', 'deskB', 'chair', 'rug', 'lamp', 'plant', 'tank', 'frame'] };
// 🎁 테마 세트 묶음 (✅ 12/18 사용자: 약 30% 할인 · 한 사람 한 번만, 스타터팩처럼) — 서버 SQL 136과 같게
export const SETS = {
  set_pong: { name: '🏓 탁구장 세트', price: 4400, items: ['ppTable', 'netDivider', 'ballLamp', 'paddleChair', 'scoreClock'] }, // 따로 6,200
  set_winter: { name: '❄️ 겨울 오두막 세트', price: 5400, items: ['fireplace', 'rockingChair', 'furRug', 'firewood', 'wallShelf'] }, // 따로 7,750
};
// 🎨 벽지·바닥 (3단계 ④, ✅ 12/15 사용자: 모두 판매 · 일반 등급 값 → ✅ 12/18 사용자 2배) — 하나 1,000, 한 번 사면 모든 방에 (서버 SQL 136과 같게)
export const SURF_PRICE = 1000;

// 🚧 내 집 열기 스위치 (12/15 사용자: 본 서비스(main)에 넘길 때 막아 둠 → 12/18 사용자: 테스트 버전에서는 풀고 계속 만들기 → 12/24 사용자: 본 서비스도 열기)
// 테스트 버전(Vercel 미리보기)·개발 = 늘 열림 · 본 서비스(production) = HOME_SWITCH가 true일 때만 (섬 다리 차단봉 · 부동산·가구점 '준비 중' · [🏠 내 집] 숨김)
// 지금 = 열림(12/24) · 다시 닫을 때는 true → false 한 줄 (사용자가 정할 때)
const HOME_SWITCH = true;
export const HOME_OPEN = HOME_SWITCH || (() => {
  try {
    const env = import.meta.env || {};
    return !!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'));
  } catch { return false; }
})();
export const HOME_CLOSED_MSG = '🚧 내 집·부동산은 준비 중이에요. 조금만 기다려 주세요!';
