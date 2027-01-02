// 👗 단골 새 옷 (docs/dev/npc-fine.md): 만든 사람만 적음. 값 = 옷·머리 이름(makeOutfit·makeHat). 지금은 시안(/npc-mock.html '새 옷')에서만 씀
import { lightPan } from './baker.js';
export const FINE = { baker: 'npcf_baker' };
// 가볍게 다시 만든 든 물건 (없으면 people.js의 HOLD)
export const FINE_HOLD = { baker: (c) => c.setPaddleModel(lightPan()) };
