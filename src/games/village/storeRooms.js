// 🛋️ 마을 가구점 안에 무엇을 어디 놓나 (docs/dev/village.md 30장) — 새 테마는 THEMES에 한 묶음 더하고 FLOORS 빈 칸(null)에 이름만 넣으면 방이 생김
// 방 한 칸 = 폭 5 × 깊이 4.4m. 자리는 '왼쪽 방' 기준 [가구 id, u(옆벽에서), v(뒷벽에서), 돌림, 높이] — 오른쪽 칸에 넣으면 저절로 좌우가 뒤집힘
//  돌림 0 = 앞(+z)을 봄 · π/2 = 가운데 통로를 봄 · 벽 가구는 v = 0(뒷벽) 또는 u = 0 + π/2(옆벽) · 걸어 다닐 곳: u 3.6~5
const H = Math.PI / 2, DESK = 0.72, WALL = 1.55; // 책상 위 · 벽 가구 가운데 높이
export const THEMES = {
  life: { name: '생활', wall: 'w_mint', floor: 'f_oak', items: [['sofa', 0.56, 1.95, H], ['coffeeTable', 1.9, 1.95], ['tvStand', 2.35, 0.32], ['drawers', 0.35, 0.4], ['wallClock', 1.25, 0, 0, 1.65], ['coatRack', 3.55, 0.42], ['dining', 1.3, 3.6, H]] },
  base: { name: '기본', wall: 'w_blush', floor: 'f_pale', items: [['bed', 0.62, 1.08], ['lamp', 1.5, 0.4], ['deskB', 2.5, 0.35], ['frameB', 2.2, 0.34, 0.15, DESK], ['chair', 2.5, 0.98, Math.PI], ['frame', 2.5, 0, 0, WALL], ['plant', 3.55, 0.42], ['rug', 2.35, 2.55], ['tank', 0.32, 3.2, H]] },
  show: { name: '전시', wall: 'w_cream', floor: 'f_carpet', items: [['paddleRack', 0.75, 0, 0, WALL], ['recordFrame', 1.85, 0, 0, WALL], ['photoBoard', 2.95, 0, 0, WALL], ['photoFrame', 0, 0.75, H, WALL], ['trophyCase', 0.32, 1.95, H], ['bookshelf', 0.32, 3.3, H], ['tankBig', 2.35, 2.45]] },
  pong: { name: '탁구장', icon: '🏓', wall: 'w_pong', floor: 'f_pale', pack: 'set_pong', items: [['ppTable', 2.3, 2.3], ['ballLamp', 2.3, 2.3], ['paddleChair', 0.95, 0.95, 0.5], ['netDivider', 3.4, 0.6], ['scoreClock', 2.2, 0, 0, WALL]] },
  winter: { name: '겨울 오두막', icon: '❄️', wall: 'w_plank', floor: 'f_walnut', pack: 'set_winter', lim: true, items: [['fireplace', 2.2, 0.32], ['furRug', 2.2, 1.65], ['rockingChair', 3.45, 1.5, -H - 0.4], ['firewood', 0.95, 0.35], ['wallShelf', 3.45, 0, 0, WALL]] },
};
// 층: 칸 차례 = [뒤 왼쪽, 뒤 오른쪽, 앞 왼쪽, 앞 오른쪽] · 'desk' = 계산대 + 벽지·바닥 견본 · null = '다음 테마 준비 중'
export const FLOORS = [
  { name: '1층', rooms: ['life', 'base', 'show', 'desk'] },
  { name: '2층 테마관', rooms: ['pong', 'winter', null, null] },
];
export const DESK_ROOM = { name: '계산대', wall: 'w_stripe', floor: 'f_check' };
