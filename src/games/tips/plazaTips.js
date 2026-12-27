// 📖 길잡이 책을 광장에 꽂기 (docs/dev/tips.md): 책을 누르거나 앞에서 E → 팁 창. 경기가 잡히면 저절로 닫힘
import { setKeyGuard } from '../../ui/keyGuard.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';

const BOOK = { fishBoard: 'fishing' }; // 광장 물건 id → 팁 묶음 (tipsWin.js TIPS)
let win = null, busy = false;
async function open(id) {
  if (win || busy) return; busy = true; const m = await import('./tipsWin.js').catch(() => null); busy = false; if (!m || !plazaApi.canWalk()) return;
  win = m.openTips(document.body, id, { onClose: () => { win = null; setKeyGuard(null); } });
  setKeyGuard((e) => { if (e.key === 'Escape') { e.preventDefault(); win?.close(); } }); // 창이 열린 동안 뒤에서 걷지 않게
}
registerAddon({ id: 'tips', spots: Object.fromEntries(Object.entries(BOOK).map(([k, id]) => [k, (sp) => plazaApi.walkNear(sp.door, () => open(id))])), yieldTo: () => win?.close() });
