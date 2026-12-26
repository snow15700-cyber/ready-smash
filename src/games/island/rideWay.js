// 🚗 섬 드라이브 — 내 차(drive.js)와 남의 차(rideOthers.js)가 똑같이 굴러가게 같이 쓰는 것 (three 없음, 점검: node src/games/island/checkRide.mjs)
import { CAR } from '../village/driveStep.js';
import { WAY, createTour, nearRoad } from './roads.js';
import { BRIDGE_Z, LAYOUT } from './layouts.js';

/* 🌉 겨울 마을 다리: 차단기 자리 [x, z] · 다리 위도 찻길로 봄 (남의 차가 건너가는 모습, 72~86m쯤에서 스르륵 사라짐) */
export const GATE = [LAYOUT.west + 0.4, BRIDGE_Z];
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const nearAll = (x, z) => (x >= LAYOUT.west ? nearRoad(x, z) : x < -160 || Math.abs(z - BRIDGE_Z) > 5 ? null : { d: Math.max(Math.abs(z - BRIDGE_Z) - 0.6, 4 + 2.6 * ss((-72 - x) / 14)), id: 'town', A: [x, BRIDGE_Z], B: [x + 1, BRIDGE_Z], x, z: BRIDGE_Z, s: 0, side: 0 });
/* 다리로 들어가려는가: 서쪽 고리를 가로질러 차단기 쪽으로 곧장 (고리를 도는 차에는 안 열림). x, z = 차 앞 */
export const toGate = (x, z, yaw) => x < -49 && Math.abs(z - BRIDGE_Z) < 2.7 && Math.sin(yaw) > 0.6;
export const onStub = (x, z, yaw) => x < -55.7 && toGate(x, z, yaw); // 고리를 벗어나 다리 앞길에 들어섬 → 여기서부터 저절로 건넘

/* 한 바퀴 도는 차가 누를 키. T = createTour() · s = 차 몸 · room = 앞차 때문에 이 빠르기까지만 (남의 화면 속 차도 같은 계산) */
export function tourKeys(T, s, wb, room) {
  const g = T.steer(s, wb, Math.min(CAR.steer, Math.atan((wb * CAR.side) / Math.max(1, s.v * s.v)))), top = Math.min(g.max, room);
  return { gas: s.v < top - 0.15, brk: s.v > top + 0.8 && s.v > 0.1, side: g.side, off: top < 0.6 };
}
// village/carLink.js에 넘기는 섬 길. auto = '알아서 한 바퀴' 소식을 받은 차는 여기서 키를 정함
export const ISLE_WAY = { ...WAY, nearRoad: (x, z, skip) => (skip ? nearRoad(x, z, skip) : nearAll(x, z)), auto: (b) => { if (b.cap != null) b.k = tourKeys((b.tour ||= createTour()), b, b.wb, b.cap >= 9 ? 99 : b.cap); } };
