// 🏠 내 집 숫자 한 곳 (docs/dev/home.md) — 서버 SQL과 같은 값으로 (가격은 서버가 다시 계산, 여기 값은 화면 표시용)
export const HOUSE_PRICE = { 1: 2000, 2: 6000, 3: 15000 }; // ✅ 12/15 사용자: 원룸 2,000 · 투룸 6,000 · 쓰리룸 15,000 (R13)
export const SIZE_NAME = { 1: '원룸', 2: '투룸', 3: '쓰리룸' };
// ✅ 12/15 사용자: 집은 한 채만(새로 사면 이사 — 옛 집은 없어지고 코인은 돌려받지 않음) · 크기 순서 없이 아무거나 바로 (R15)
export const FURN_MAX = 40; // 한 집 가구 상한 (Q7)
// 🛋️ 가구 가격 (✅ 12/15 사용자 'B 보통') — 서버 SQL과 같은 값 (서버가 다시 계산, 여기 값은 화면 표시용)
export const FURN_PRICE = { bed: 500, deskB: 350, chair: 150, rug: 250, lamp: 250, plant: 150, tank: 400, frame: 150, frameB: 150 };
// 🎁 스타터팩 = 기본 8개 묶음 (따로 사면 2,200 → 1,500) · 세우는 액자(frameB)는 따로만
export const STARTER = { price: 1500, items: ['bed', 'deskB', 'chair', 'rug', 'lamp', 'plant', 'tank', 'frame'] };
// 🎨 벽지·바닥 (3단계 ④, ✅ 12/15 사용자: 모두 판매 · 일반 등급 값) — 하나 500, 한 번 사면 모든 방에 (서버 SQL 125와 같게)
export const SURF_PRICE = 500;
