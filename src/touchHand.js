// 📱 휴대폰 치는 방법 = '대면 치기' (1/2 사용자 확정, docs/dev/pingpong-solo.md 2장): 손가락을 대는 순간 치고,
// 그 뒤 HOLD(0.1초) 동안 민 방향으로 공 종류를 정한다 (PC와 같은 길: game.js click → decideHit). 여기는 그 움직임 읽기만
import { readFive } from './stroke.js';

const DOWN = 24; // 아래로는 이만큼(px) 그어야 블록
const MIN = 12;  // 이보다 짧으면 안 민 것 = 톡

// 친 순간 t부터의 점들 → readFive와 같은 모양. 안 밀었으면 블록이 아니라 가운데 톡, 아래로 그었으면 블록
export function readTouch(pts, t, height) {
  const r = readFive(pts, t, height, true, MIN);
  if (r.up) return r;
  const end = pts[pts.length - 1];
  if (end && end.y - Math.min(...pts.map((p) => p.y)) >= DOWN) return r;
  return { dir: 0, up: true, spin: 0, power: 0, touch: true };
}
