// 🏠 내 집 숫자 한 곳 (docs/dev/home.md) — 서버 SQL과 같은 값으로 (가격은 서버가 다시 계산, 여기 값은 화면 표시용)
export const HOUSE_PRICE = { 1: 2000, 2: 6000, 3: 15000 }; // ✅ 12/15 사용자: 원룸 2,000 · 투룸 6,000 · 쓰리룸 15,000 (R13)
export const SIZE_NAME = { 1: '원룸', 2: '투룸', 3: '쓰리룸' };
// ✅ 12/15 사용자: 집은 한 채만(새로 사면 이사 — 옛 집은 없어지고 코인은 돌려받지 않음) · 크기 순서 없이 아무거나 바로 (R15)
export const FURN_MAX = 40; // 한 집 가구 상한 (Q7)
// 🛋️ 가구 가격 (✅ 12/15 사용자 'B 보통') — 서버 SQL과 같은 값 (서버가 다시 계산, 여기 값은 화면 표시용)
export const FURN_PRICE = { bed: 500, deskB: 350, chair: 150, rug: 250, lamp: 250, plant: 150, tank: 400, frame: 150, frameB: 150,
  // 3-5단계 새 가구 (✅ 12/18 사용자: 🏓 = 같은 급 생활 가구의 2배 · ❄️ = 2.5배) — 서버 SQL 136과 같게
  sofa: 450, coffeeTable: 200, bookshelf: 350, coatRack: 150, tvStand: 400, drawers: 250, dining: 500, wallClock: 150,
  ppTable: 900, netDivider: 600, ballLamp: 500, paddleChair: 700, scoreClock: 400,
  fireplace: 1250, rockingChair: 875, furRug: 625, firewood: 500, wallShelf: 625 };
// 🎁 스타터팩 = 기본 8개 묶음 (따로 사면 2,200 → 1,500) · 세우는 액자(frameB)는 따로만
export const STARTER = { price: 1500, items: ['bed', 'deskB', 'chair', 'rug', 'lamp', 'plant', 'tank', 'frame'] };
// 🎁 테마 세트 묶음 (✅ 12/18 사용자: 약 30% 할인 · 한 사람 한 번만, 스타터팩처럼) — 서버 SQL 136과 같게
export const SETS = {
  set_pong: { name: '🏓 탁구장 세트', price: 2200, items: ['ppTable', 'netDivider', 'ballLamp', 'paddleChair', 'scoreClock'] }, // 따로 3,100
  set_winter: { name: '❄️ 겨울 오두막 세트', price: 2700, items: ['fireplace', 'rockingChair', 'furRug', 'firewood', 'wallShelf'] }, // 따로 3,875
};
// 🎨 벽지·바닥 (3단계 ④, ✅ 12/15 사용자: 모두 판매 · 일반 등급 값) — 하나 500, 한 번 사면 모든 방에 (서버 SQL 125와 같게)
export const SURF_PRICE = 500;

// 🚧 내 집 열기 스위치 (12/15 사용자: 본 서비스(main)에 넘길 때 막아 둠 → 12/18 사용자: 테스트 버전에서는 풀고 계속 만들기)
// 테스트 버전(Vercel 미리보기)·개발 = 늘 열림 · 본 서비스(production) = HOME_SWITCH가 true일 때만 (섬 다리 차단봉 · 부동산·가구점 '준비 중' · [🏠 내 집] 숨김)
// 본 서비스에서도 열 때는 false → true 한 줄 (사용자가 정할 때)
const HOME_SWITCH = false;
export const HOME_OPEN = HOME_SWITCH || (() => {
  try {
    const env = import.meta.env || {};
    return !!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'));
  } catch { return false; }
})();
export const HOME_CLOSED_MSG = '🚧 내 집·부동산은 준비 중이에요. 조금만 기다려 주세요!';
