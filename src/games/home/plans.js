// 🏠 내 집 — 집 모양 안(시안 0단계, docs/dev/home.md). 사용자가 고른 안만 2·7단계에서 게임에 씀.
// 좌표: 위가 뒤(−z), 카메라는 앞오른쪽 위. 뒤·왼쪽 벽 = 높이 그대로, 앞·오른쪽 바깥벽 = 낮게(인형집처럼 잘라 냄).
// 통창(투룸부터, home.md 8단계) = 바닥 가까이부터 천장 가까이까지 큰 유리 벽.
import { COL } from './homeBuild.js';

const GLASS = { k: 'win', y0: 0.22, y1: 2.4, rows: 2, fw: 0.11 }; // 통창 공통 (바닥 22cm ~ 2.4m)
const slate = 0x6f7f96; // 통창 틀 (참고 그림 0-2의 짙은 틀)

// 🛣️ 길 쪽(12/20 사용자: 문은 늘 길을 보고, 큰 창은 문 반대편(옹벽)을 보면 안 됨 → A '집을 돌리기')
//  road = 큰 창이 있는 벽 = 문 = 마을에서 길·바다를 보는 쪽 ('back' = −z 벽 · 'left' = −x 벽 · 'front' = +z 벽)
//  ROAD_YAW = 길 쪽 틀(길 = +z) → 집 틀로 돌리는 각 (three rotation.y)
export const ROAD_YAW = { front: 0, back: Math.PI, left: -Math.PI / 2 };
export const roadYaw = (id) => ROAD_YAW[HOUSE_PLANS.find((p) => p.id === id)?.road || 'front'] || 0;
export const HOUSE_PLANS = [
  /* ── 원룸 ─────────────────────────── */
  {
    id: '1-A', road: 'back', size: 1, ref: '0-1', name: '바닷가 오두막', note: '세로 판자 벽 · 동그란 창 · 박공지붕 뼈대',
    build(k) {
      k.room('원룸', -2.5, -2.25, 2.5, 2.25, { color: COL.pale, seed: 3 });
      k.wall([-2.5, -2.25], [2.5, -2.25], { paint: COL.mint, planks: true, peak: 3.7, holes: [{ k: 'door', u: 1.3, w: 1.0, h: 2.1, panel: 0x7fb5a8 }, { k: 'round', u: 3.3, y: 1.65, r: 0.55 }], frame: 0x9cc1b8 });
      k.wall([-2.5, 2.25], [-2.5, -2.25], { paint: COL.sage, planks: true });
      k.low([-2.5, 2.25], [2.5, 2.25], { paint: COL.sage }).low([2.5, -2.25], [2.5, 2.25], { paint: COL.sage });
      // 지붕 뼈대: 용마루 + 서까래 (지붕판은 왼쪽 처마만 — 위에서 방이 보이게)
      k.beam([0, 3.62, -2.35], [0, 3.62, 2.5], 0.14, 0.18, { roof: true });
      for (const z of [-2.1, 0.1, 2.3]) k.beam([-2.9, 2.4, z], [0, 3.66, z], 0.1, 0.13, { roof: true });
      k.beam([2.9, 2.4, -2.1], [0, 3.66, -2.1], 0.1, 0.13, { roof: true });
      k.beam([-2.58, 2.66, -2.33], [-2.58, 2.66, 2.45], 0.2, 0.14, { roof: true }).eave(-2.5, -2.4, 2.5, 3.62);
      k.outside(-4, -8, 6, -2.6, 'sea');
      return { spawn: [0.6, 0.8] };
    },
  },
  {
    id: '1-B', road: 'left', size: 1, ref: '0-1', name: '네모 원룸', note: '크림 벽 · 창 2칸 · 나가는 문 · 평평한 천장',
    build(k) {
      k.room('원룸', -2.5, -2.5, 2.5, 2.5, { color: COL.oak, seed: 5 });
      k.wall([-2.5, -2.5], [2.5, -2.5], { paint: COL.cream });
      k.wall([-2.5, 2.5], [-2.5, -2.5], { paint: COL.butter, holes: [{ k: 'door', u: 0.95, w: 1.0, h: 2.1, panel: COL.blue }, { k: 'win', u: 2.9, w: 1.7, y0: 0.9, y1: 2.1, cols: 2, rows: 2 }] });
      k.low([-2.5, 2.5], [2.5, 2.5]).low([2.5, -2.5], [2.5, 2.5]);
      k.outside(-7, -2.5, -2.9, 2.5, 'grass', 4);
      return { spawn: [0.5, 0.8] };
    },
  },
  {
    id: '1-C', road: 'back', size: 1, ref: '0-1', name: 'ㄱ자 원룸 + 창가 자리', note: '안쪽에 쏙 들어간 창가 칸(앉는 자리) · 분홍 벽',
    build(k) {
      k.room('원룸', -2.5, -2.25, 1.5, 2.25, { color: COL.oak, seed: 6 }).room('창가', 1.5, -2.25, 3.5, 0, { color: COL.oak, seed: 7 });
      k.wall([-2.5, -2.25], [1.5, -2.25], { paint: COL.blush, holes: [{ k: 'door', u: 1.6, w: 1.0, h: 2.1, panel: 0xd98c7a }] });
      k.wall([1.5, -2.25], [3.5, -2.25], { paint: COL.cream, holes: [{ k: 'win', u: 1.0, w: 1.5, y0: 0.75, y1: 2.2, cols: 2, rows: 2 }] });
      k.wall([-2.5, 2.25], [-2.5, -2.25], { paint: COL.blush, holes: [{ k: 'win', u: 2.2, w: 0.8, y0: 1.0, y1: 2.0, cols: 1, rows: 2 }] });
      k.low([-2.5, 2.25], [1.5, 2.25], { paint: COL.blush }).low([1.5, 0], [1.5, 2.25], { paint: COL.blush }).low([1.5, 0], [3.5, 0]).low([3.5, -2.25], [3.5, 0]);
      k.windowSeat(2.5, -1.93, 1.9); // 밀어낸 뒷벽(안쪽 면 = −2.25)에 붙게
      k.outside(-0.5, -6.5, 5, -2.65, 'grass', 6);
      k.outside(-7, -2.25, -2.9, 2.25, 'grass', 7);
      return { spawn: [-0.6, 0.6] };
    },
  },
  /* ── 투룸 (통창) ─────────────────────── */
  {
    id: '2-A', road: 'left', size: 2, ref: '0-2', name: '나란히 투룸', note: '거실 왼쪽 벽 = 통창 · 침실은 오른쪽 · 나무 보',
    build(k) {
      k.room('거실', -5, -2.5, 1, 2.5, { color: COL.oak, seed: 8 }).room('침실', 1, -2.5, 5, 2.5, { color: COL.oak, seed: 9 });
      k.wall([-5, -2.5], [1, -2.5], { paint: COL.cream });
      k.wall([1, -2.5], [5, -2.5], { paint: COL.sage, holes: [{ k: 'win', u: 2.4, w: 1.3, y0: 1.0, y1: 2.15, cols: 2, rows: 2 }] });
      k.wall([-5, 2.5], [-5, -2.5], { paint: COL.cream, holes: [{ k: 'door', u: 0.85, w: 1.05, h: 2.1, panel: COL.blue }, { ...GLASS, u: 3.15, w: 3.1, cols: 2 }], frame: slate });
      k.wall([1, 2.5], [1, -2.5], { paint: COL.cream, both: true, holes: [{ k: 'door', u: 3.1, w: 1.1, h: 2.1 }] });
      k.low([-5, 2.5], [5, 2.5]).low([5, -2.5], [5, 2.5], { paint: COL.sage });
      k.beam([1, 2.72, 2.6], [1, 2.72, -2.5], 0.2, 0.2).beam([1, 1.95, 2.45], [1, 2.62, 1.75]).beam([-4.9, 1.9, -2.44], [-4.2, 2.62, -2.44]);
      k.outside(-10, -3.2, -5.4, 3.2, 'grass', 9);
      k.outside(1, -6.5, 5, -2.9, 'grass', 10);
      return { spawn: [-1.8, 0.6] };
    },
  },
  {
    id: '2-B', road: 'back', size: 2, ref: '0-2', name: '앞뒤 투룸', note: '침실이 뒤에 · 거실 뒷벽 오른쪽이 통창',
    build(k) {
      k.room('거실', -4, -0.5, 3, 3.5, { color: COL.pale, seed: 12 }).room('침실', -4, -4, 0, -0.5, { color: COL.oak, seed: 13 });
      k.wall([-4, -4], [0, -4], { paint: COL.sky, holes: [{ k: 'win', u: 2, w: 1.4, y0: 1.0, y1: 2.15, cols: 2, rows: 2 }] });
      k.wall([0, -0.5], [3, -0.5], { paint: COL.cream, holes: [{ k: 'door', u: 0.65, w: 0.95, h: 2.1, panel: COL.blue }, { ...GLASS, u: 2.0, w: 1.6, cols: 1 }], frame: slate });
      k.wall([-4, -0.5], [0, -0.5], { paint: COL.cream, both: true, holes: [{ k: 'door', u: 2.8, w: 1.1, h: 2.1 }] });
      k.wall([-4, 3.5], [-4, -0.5], { paint: COL.cream }).wall([-4, -0.5], [-4, -4], { paint: COL.sky });
      k.low([-4, 3.5], [3, 3.5]).low([3, -0.5], [3, 3.5]).low([0, -4], [0, -0.5], { paint: COL.sky });
      k.outside(0.2, -5, 4.5, -0.9, 'grass', 14);
      k.outside(-4, -8.5, 0, -4.4, 'grass', 15);
      return { spawn: [-0.8, 1.6] };
    },
  },
  {
    id: '2-C', road: 'back', size: 2, ref: '0-2', name: '모서리 통창 투룸', note: '거실 뒤·왼쪽 두 벽이 모두 통창(모서리 유리)',
    build(k) {
      k.room('거실', -5, -2.5, 1, 2.5, { color: COL.oak, seed: 16 }).room('침실', 1, -2.5, 5, 2.5, { color: COL.pale, seed: 17 });
      k.wall([-5, -2.5], [1, -2.5], { paint: COL.cream, holes: [{ k: 'door', u: 0.8, w: 1.05, h: 2.1, panel: COL.blue }, { ...GLASS, u: 3.55, w: 4.1, cols: 3 }], frame: slate });
      k.wall([-5, 2.5], [-5, -2.5], { paint: COL.cream, holes: [{ ...GLASS, u: 2.35, w: 4.2, cols: 3 }], frame: slate });
      k.wall([1, -2.5], [5, -2.5], { paint: COL.mint, holes: [{ k: 'round', u: 2.0, y: 1.6, r: 0.5 }] });
      k.wall([1, 2.5], [1, -2.5], { paint: COL.cream, both: true, holes: [{ k: 'door', u: 1.4, w: 1.1, h: 2.1 }] });
      k.low([-5, 2.5], [5, 2.5]).low([5, -2.5], [5, 2.5], { paint: COL.mint });
      k.outside(-10, -7.5, 1, -2.9, 'grass', 18);
      k.outside(-10, -2.9, -5.4, 3.2, 'grass', 19);
      return { spawn: [-1.6, 0.8] };
    },
  },
  /* ── 쓰리룸 (통창) ─────────────────────── */
  {
    id: '3-A', road: 'left', size: 3, ref: '0-3', name: 'ㄱ자 거실 쓰리룸', note: '왼쪽 통창 큰 거실 · 뒤 침실 · 오른쪽 취미방 · 반벽 + 하얀 문틀',
    build(k) {
      k.room('거실', -5, -3.5, -1.5, 3.5, { color: COL.pale, seed: 20 }).room('', -1.5, 0, 2, 3.5, { color: COL.pale, seed: 21 });
      k.room('침실', -1.5, -3.5, 2, 0, { color: COL.oak, seed: 22 }).room('취미방', 2, -3.5, 5, 3.5, { color: COL.pale, seed: 23 });
      k.wall([-5, -3.5], [-1.5, -3.5], { paint: COL.cream });
      k.wall([-1.5, -3.5], [2, -3.5], { paint: COL.butter, holes: [{ k: 'win', u: 1.75, w: 1.2, y0: 1.05, y1: 2.15, cols: 2, rows: 2 }] });
      k.wall([2, -3.5], [5, -3.5], { paint: COL.cream });
      k.wall([-5, 3.5], [-5, -3.5], { paint: 0xeef3ec, holes: [{ k: 'door', u: 0.65, w: 1.0, h: 2.1, panel: COL.blue }, { ...GLASS, u: 3.6, w: 4.4, cols: 3 }], frame: 0xa8c9c2 });
      k.wall([-1.5, 0], [-1.5, -3.5], { paint: COL.cream, both: true, holes: [{ k: 'door', u: 2.3, w: 1.0, h: 2.1 }] });
      k.wall([2, 0], [2, -3.5], { paint: COL.cream, both: true });
      // 반벽 + 하얀 문틀 (거실↔침실, 거실↔취미방)
      k.wall([-1.5, 0], [-0.4, 0], { h: 1.15, both: true }).wall([0.9, 0], [2, 0], { h: 1.15, both: true }).portal(0.25, 0, true, 1.3);
      k.wall([2, 3.5], [2, 2.4], { h: 1.15, both: true }).wall([2, 1.1], [2, 0], { h: 1.15, both: true }).portal(2, 1.75, false, 1.3);
      k.low([-5, 3.5], [5, 3.5]).low([5, -3.5], [5, 3.5]);
      k.outside(-10, -4, -5.4, 4, 'grass', 24);
      k.outside(-1.5, -8, 2, -3.9, 'grass', 25);
      return { spawn: [-3, 1.4] };
    },
  },
  {
    id: '3-B', road: 'back', size: 3, ref: '0-3', name: '가운데 거실 쓰리룸', note: '거실이 가운데 · 뒷벽 통창 · 침실 왼쪽 · 취미방 오른쪽',
    build(k) {
      k.room('침실', -6.5, -3.5, -2.5, 3.5, { color: COL.oak, seed: 30 }).room('거실', -2.5, -3.5, 2.5, 3.5, { color: COL.pale, seed: 31 }).room('취미방', 2.5, -3.5, 6.5, 3.5, { color: COL.oak, seed: 32 });
      k.wall([-6.5, -3.5], [-2.5, -3.5], { paint: COL.sky });
      k.wall([-2.5, -3.5], [2.5, -3.5], { paint: COL.cream, holes: [{ k: 'door', u: 0.75, w: 1.05, h: 2.1, panel: COL.blue }, { ...GLASS, u: 3.0, w: 3.2, cols: 2 }], frame: slate });
      k.wall([2.5, -3.5], [6.5, -3.5], { paint: COL.mint, holes: [{ k: 'win', u: 2.0, w: 1.4, y0: 1.0, y1: 2.15, cols: 2, rows: 2 }] });
      k.wall([-6.5, 3.5], [-6.5, -3.5], { paint: COL.sky, holes: [{ k: 'win', u: 3.5, w: 1.5, y0: 1.0, y1: 2.15, cols: 2, rows: 2 }] });
      k.wall([-2.5, 3.5], [-2.5, -3.5], { paint: COL.cream, both: true, holes: [{ k: 'door', u: 2.0, w: 1.1, h: 2.1 }] });
      k.wall([2.5, 3.5], [2.5, -3.5], { paint: COL.cream, both: true, holes: [{ k: 'door', u: 2.0, w: 1.1, h: 2.1 }] });
      k.low([-6.5, 3.5], [6.5, 3.5]).low([6.5, -3.5], [6.5, 3.5], { paint: COL.mint });
      k.outside(-7, -8.5, 7, -3.9, 'grass', 33);
      k.outside(-11, -3.5, -6.9, 3.5, 'grass', 34);
      return { spawn: [0, 1.2] };
    },
  },
];
// plan.build(kit) 하면 kit.roadYaw도 같이 (차고·차 길·마을이 길 쪽을 앎)
for (const p of HOUSE_PLANS) { const b = p.build; p.build = (k) => { k.roadYaw = ROAD_YAW[p.road] || 0; return b(k); }; }
