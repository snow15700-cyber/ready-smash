// 🕵️ 쉿, 낚시 금지 — 광장 쪽 예고 (docs/dev/stealth-fishing.md 2장 '예고'): 바닥 물건 3개. 말하는 경비원은 games/guards/
//  내 화면에만 있음(소식 0건). 작전 중에는 숨김. E 안내는 광장 공용 안내(ui/plazaNearE.js)에 things()로 끼움
import { PLAZA } from '../../arena-plaza.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { createClues, read, reading, shut } from './clues.js';
import { inGame, OPEN } from './plazaStealth.js';

const { hypot } = Math;
let clues = null;
function frame(now, p) {
  const V = plazaApi.view; if (!V?.root || !p) return;
  clues ||= createClues(V.root, PLAZA.heightAt, 'plaza'); if (clues.root.parent !== V.root) V.root.add(clues.root);
  clues.show(!inGame()); clues.tick(performance.now() / 1000);
}
if (OPEN) registerAddon({
  id: 'lure', order: 82, frame, hidden: shut, nearE: reading, noWalk: reading, noKeys: reading, yieldTo: shut,
  things: () => (inGame() || !clues ? [] : [
    ...clues.list.map(({ id, c }) => ({ id: `clue-${id}`, r: 1.4, txt: c.act, d: (p) => hypot(p[0] - c.at[0], p[1] - c.at[1]), go: () => read(id) })),
  ]),
});
export const lureDebug = { get clues() { return clues; } };
