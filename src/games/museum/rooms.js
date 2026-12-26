// 🏛️ 역사관 방 차례 (docs/dev/museum.md 2장). 방 = { title, half, blocks 걷기 막기, spots 전시물 } + 짓기 함수
import { ROOM1, buildRoom1 } from './room1.js';
import { ROOM2, buildRoom2 } from './room2.js';
import { ROOM3, buildRoom3 } from './room3.js';
import { ROOM4, buildRoom4 } from './room4.js';
import { ROOM5, buildRoom5 } from './room5.js';
import { ROOM6, buildRoom6 } from './room6.js';
import { paperBlocks, paperSpots } from './papers.js';

export const ROOMS = [[ROOM1, buildRoom1], [ROOM2, buildRoom2], [ROOM3, buildRoom3], [ROOM4, buildRoom4], [ROOM5, buildRoom5], [ROOM6, buildRoom6]];
ROOMS.forEach(([r], i) => { r.blocks.push(...paperBlocks(i + 1)); r.spots.push(...paperSpots(i + 1)); }); // 📄 방마다 종이 더미와 바구니
export const WAY = { left: [[-6.5, 2.05], [-4.5, 2.05]], right: [[6.5, 2.05], [4.5, 2.05]] }; // 들어오는 길 [문 밖, 방 안]
export const BRIGHT = [1, 1.28, 1.3, 1.3, 1.22, 1.45]; // 방마다 전체 밝기 (1번 방 = 1)
