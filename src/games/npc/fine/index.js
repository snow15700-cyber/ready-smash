// 👗 단골 새 옷 (docs/dev/npc-fine.md): 만든 사람만 적음. 값 = 옷·머리 이름(makeOutfit·makeHat). 지금은 시안(/npc-mock.html '새 옷')에서만 씀
import { lightPan } from './baker.js';
import { fineBeard } from './plaza.js';
import './village.js';
export const FINE = { baker: 'npcf_baker', angler: 'npcf_angler', late: 'npcf_late', butler: 'npcf_butler', penguin: 'npcf_penguin', snowkid: 'npcf_snowkid', star: 'npcf_star' };
// 가볍게 다시 만든 든 물건 (없으면 people.js의 HOLD를 한 덩어리로 합침) · 수염
export const FINE_HOLD = { baker: (c) => c.setPaddleModel(lightPan()) };
export { fineBeard };
