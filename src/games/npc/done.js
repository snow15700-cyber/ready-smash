// 🧭 부탁을 다 했을 때 한 번 알림 (npc.md 5장) — 광장(plazaNpc.js)과 김제빵 랠리 중(ui/ai.js)이 같이 씀
import { account } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { NPC } from './data.js';

const told = new Set();
export function npcDoneToast() {
  for (const m of Object.values(account.npc || {})) {
    const key = `${account.player?.id}:${m.id}:${m.step}`;
    if (!m.on || !(m.n >= m.goal) || told.has(key) || !NPC[m.id]) continue;
    told.add(key); hud.toast(`${NPC[m.id].name}의 부탁을 다 했어요. 돌아가 말을 걸어 보세요`, 3600); return;
  }
}
