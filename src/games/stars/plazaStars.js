// 🌟 소원 별자리를 광장에 꽂기 (docs/dev/stars.md): 별 고리를 누르거나 앞에서 E → 밤하늘(starWin.js, 처음 열 때 불러옴). 열린 동안 광장 3D는 쉼(main.js star-cover)
import { hud } from '../../ui/hud.js';
import { setKeyGuard } from '../../ui/keyGuard.js';
import { logNews } from '../../ui/plazaLog.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';

let win = null, busy = false;
export async function openStars(ok = plazaApi.canWalk, lens = false) { // ok = 창을 띄워도 되는 때인가 · lens = 🔭 마을 망원경 테두리
  if (win || busy) return; busy = true; const m = await import('./starWin.js').catch((e) => { console.warn('[소원 별자리]', e); return null; }); busy = false;
  if (!m) { hud.toast('밤하늘을 불러오지 못했어요. 다시 눌러 주세요', 2400); return; } if (!ok()) return;
  document.body.classList.add('star-cover');
  win = m.openStarWin({ lens, onClose: () => { win = null; setKeyGuard(null); document.body.classList.remove('star-cover'); }, onWish: (w) => { logNews(said(w.anonymous ? null : w.nick)); plazaApi.send?.({ k: 'wstar', a: w.anonymous ? 1 : 0 }); } });
  setKeyGuard((e) => win?.key(e)); // 글을 쓰는 동안 뒤에서 걷지 않게
}
const said = (nick) => (nick ? `${nick}님의 소원이 별이 되었어요` : '누군가의 소원이 별이 되었어요');
registerAddon({
  id: 'stars', msgKind: 'wstar',
  spots: { starRing: (sp) => plazaApi.walkNear(sp.door, () => openStars()) },
  onMsg(m, who) { logNews(said(m.a ? null : String(who?.nick || '').slice(0, 12))); win?.fresh(); },
  yieldTo: () => win?.close(),
});
export const starsDebug = { open: () => openStars(() => true), get win() { return win; } };
