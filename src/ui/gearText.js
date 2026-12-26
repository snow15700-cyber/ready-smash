// 🎣 낚시 아이템 해금 조건·진행 글 (옷장 ui/dress.js · 업적 ui/titles.js가 같이 씀, docs/dev/fishing/items.md 4·5장)
import { ACH } from '../achievements.js';
import { gearState } from '../games/fishing/gear.js';
import { account } from '../account.js';

// 지금 아는 내 진행 (서버가 준 것 + 방금 깬 업적). 165 전 서버·로그인 전이면 null
export const myGear = () => { const g = account.shop?.gear || account.gearProg; return g && { ...g, ach: [...g.ach, ...(account.ach?.got?.keys?.() || [])] }; };

// 조건 글: '물고기 100마리 낚기' · '업적 「…」(…)' · …
export function gearHow(g) {
  const u = g.unlock, a = ACH[u.ach];
  if (u.need) return u.need;
  if (u.fish) return `물고기 ${u.fish}마리 낚기`;
  if (u.combo) return `줄다리기 리듬에서 Perfect ${u.combo}번 연속`;
  return `업적 「${a?.name || ''}」 (${a?.cond || ''})`;
}
// 지금 진행 글 (long = 설명 칸, 짧은 것 = 카드 귀퉁이)
export function gearNow(g, prog, long = false) {
  const { kind, have, need } = gearState(g, prog), left = need - have;
  if (!prog) return '준비 중';
  if (kind === 'fish') return long ? `지금 ${have}마리, 앞으로 ${left}마리` : `${have}/${need}마리`;
  if (kind === 'combo') return long ? `최고 기록 ${have}번 연속` : `연속 ${have}/${need}`;
  if (kind === 'home3') return long ? `지금 ${have}번, 앞으로 ${left}번` : `${have}/${need}번`;
  return long ? '아직 업적을 깨지 못했어요' : '업적';
}
