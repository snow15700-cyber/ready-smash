// 👗 단골 새 옷 (docs/dev/npc-fine.md). 불러오면 makeOutfit·makeHat('npcf_…')로 씀 — 어느 옷인지는 ../data.js look
import { PARTS0, lightPan } from './baker.js';
import { PARTS, fineBeard } from './plaza.js';
import { PARTS2 } from './village.js';
import { warmParts } from './parts.js';
// 가볍게 다시 만든 든 물건 (없으면 people.js의 HOLD를 한 덩어리로 합침) · 수염
export const FINE_HOLD = { baker: (c) => c.setPaddleModel(lightPan()) };
export { fineBeard };
// 곧 보일 사람들의 옷을 미리 만들기 (장면에 들어올 때 한 번)
export function warmFine(ids) { const A = { ...PARTS0, ...PARTS, ...PARTS2 }; warmParts(ids.flatMap((id) => A[id] || [])); }
