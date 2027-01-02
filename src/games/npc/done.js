// 🧭 부탁을 다 했을 때 한 번 알림 (npc.md 5장) — 광장(plazaNpc.js)과 김제빵 랠리 중(ui/ai.js)이 같이 씀
import { HOMES } from './homes.js';
import { account } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { NPC, OPEN, partyReady } from './data.js';
import { neighbors, note, noted } from './neighbor.js';

const told = new Set();
export function npcDoneToast() {
  const ev = partyReady(account.npc, account.npcParty, account.npcOpen || OPEN), pk = `${account.player?.id}:${ev}`;
  if (ev && !told.has(pk)) { told.add(pk); hud.toast(ev === 'party' ? '김제빵이 겨울 잔치 준비를 마쳤대요. 찾아가 보세요' : '김제빵이 꼭 전할 말이 있대요. 찾아가 보세요', 4200); return; } // 🎉 잔치 (164)
  for (const { id, nick } of neighbors()) if (!noted('told', id)) { note('told', id); hud.toast(HOMES[id].where ? `이제 ${HOMES[id].where} 안에 들어갈 수 있어요. 광장의 빵집을 눌러 보세요` : `${nick}${(nick.charCodeAt(nick.length - 1) - 44032) % 28 ? '이' : '가'} 겨울 마을로 이사했대요. 놀러 가 보세요`, 4200); return; } // 🏠 전에 다 끝낸 사람 (11장)
  for (const m of Object.values(account.npc || {})) {
    const key = `${account.player?.id}:${m.id}:${m.step}`;
    if (!m.on || !(m.n >= m.goal) || told.has(key) || !NPC[m.id]) continue;
    told.add(key); hud.toast(`${NPC[m.id].name}의 부탁을 다 했어요. 돌아가 말을 걸어 보세요`, 3600); return;
  }
}
