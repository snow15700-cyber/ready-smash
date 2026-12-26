// 🚗 섬 드라이브 — 내 차(drive.js)와 남의 차(rideOthers.js)가 똑같이 굴러가게 같이 쓰는 것 (three 없음, 점검: node src/games/island/checkRide.mjs)
import { CAR } from '../village/driveStep.js';
import { WAY, createTour } from './roads.js';

/* 한 바퀴 도는 차가 누를 키. T = createTour() · s = 차 몸 · room = 앞차 때문에 이 빠르기까지만 (남의 화면 속 차도 같은 계산) */
export function tourKeys(T, s, wb, room) {
  const g = T.steer(s, wb, Math.min(CAR.steer, Math.atan((wb * CAR.side) / Math.max(1, s.v * s.v)))), top = Math.min(g.max, room);
  return { gas: s.v < top - 0.15, brk: s.v > top + 0.8 && s.v > 0.1, side: g.side, off: top < 0.6 };
}
// village/carLink.js에 넘기는 섬 길. auto = '알아서 한 바퀴' 소식을 받은 차는 여기서 키를 정함
export const ISLE_WAY = { ...WAY, auto: (b) => { if (b.cap != null) b.k = tourKeys((b.tour ||= createTour()), b, b.wb, b.cap >= 9 ? 99 : b.cap); } };
