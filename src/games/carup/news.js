// 🔧 자동차 강화 광장 소식 (docs/dev/carup.md 5-5): 11강 이상 도전 예고 · 8강 이상 성공 · 6강 이상에서 보호권 없이 3단계 이상 떨어짐
//  · 강화 메시지('cu')만으로 각자 화면이 만들어 띄움 (서버·새 메시지 없음). 결과 소식은 연출에서 결과가 나온 뒤에
import { hud } from '../../ui/hud.js';
import { logNews } from '../../ui/plazaLog.js';
import { SHORT_NAME } from './carupPanel.js';
import { ANNOUNCE_START_LV, DENT_DROP, MAX_LV, NOTIFY_FAIL_MIN_LV, NOTIFY_SUCCESS_LV } from './rules.js';

const until = new Map(); // 사람 → 지금 강화가 끝나는 때 (한 번에 하나만 받음)
export function newsLines(nick, car, plan) { // [{ at(초), text }]
  const r = plan.res, who = `🔧 ${nick}님`, name = SHORT_NAME[car], out = [];
  if (r.fromLv + 1 >= ANNOUNCE_START_LV) out.push({ at: 0, text: `${who}이 ${name} ${r.fromLv + 1}강에 도전해요! 서쪽 섬 전시대` });
  if (r.ok && r.toLv >= NOTIFY_SUCCESS_LV) out.push({ at: plan.revealStart + 0.6, text: r.toLv >= MAX_LV ? `${who}이 ${name} ${r.toLv}강을 달성했어요!` : `${who} ${name} ${r.toLv}강 성공!` });
  if (!r.ok && !r.protected && r.fromLv >= NOTIFY_FAIL_MIN_LV && r.drop >= DENT_DROP) out.push({ at: plan.dropLandAt + 0.6, text: `${who} ${name}, ${r.fromLv}강에서 ${r.toLv}강으로… 찌그러졌어요` });
  return out;
}
export function tellNews(id, nick, car, plan, mine) { // 내 것은 창에 다 보이므로 광장 기록 창에만
  const now = performance.now(); if (!mine && now < (until.get(id) || 0)) return;
  until.set(id, now + plan.totalDur * 1000 - 500);
  for (const n of newsLines(nick, car, plan)) setTimeout(() => { if (!mine) hud.toast(n.text, 3600); logNews(n.text); }, n.at * 1000);
}
