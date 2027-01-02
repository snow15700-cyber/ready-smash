// 🏘️ 겨울 마을 주민 넷: 코코 할머니·기타등등·소문난·나른해 (docs/dev/residents.md 7-3). 움직임·말하기 = cast.js, 하루 = routine.js. homeView.js가 부름
import { SHOPS, walkY } from '../village/map.js';
import { dryRoute } from '../npc/stroll.js';
import { ON, createCast } from './cast.js';
import { VILLAGE_IDS } from './routine.js';

let now = null, cast = null; const figs = new Map(); // now = 지금 마을 화면 { scene, ren, camera, rules, count() }. 몸은 마을에 다시 와도 그대로 씀
const plan = (a, b) => { const q = now.rules.nearest(...b) || b; return dryRoute(now.rules, a, q) || [q]; }; // 얼음 위로는 안 감
// v = { scene, ren, camera, rules(걷기), st(내 자리), count() 마을에 나와 있는 사람 수, free() 말을 걸 수 있나, quiet() 혼잣말을 안 보일 때, mute() 노래를 끌 때 }
export function createVillageResidents(v) {
  if (!ON) return null; now = v;
  cast ||= createCast({ ids: VILLAGE_IDS, plan, stand: (x, z) => now.rules.ok(x, z) && Math.hypot(x, z) > 24.5, height: (x, z) => walkY(x, z) + 0.02, doors: () => Object.values(SHOPS).map((s) => s.front), figs, root: () => now?.scene, gl: () => now, full: () => now.count() >= 6, mute: () => now.mute() });
  cast.enter(); cast.prep(); let near = '';
  return {
    cast, figs, rules: v.rules, get near() { return near; }, name: (id) => cast.all.find((r) => r.id === id)?.name || '', walkers: () => cast.walkers(), talk: (id) => cast.talk(id),
    pin(id) { const r = cast.all.find((q) => q.id === id); return r?.m && r.y !== null ? [r.x, r.y + 1, r.z] : null; },
    tick() {
      cast.tick([v.st.x, v.st.z], v.count(), v.quiet()); near = ''; if (!v.free()) return;
      let bd = 1.8; for (const r of cast.people()) { const d = Math.hypot(v.st.x - r.x, v.st.z - r.z); if (d < bd) { bd = d; near = r.id; } }
    },
    leave() { cast.off(); near = ''; }, drop() { cast.leave(); if (now === v) now = null; },
  };
}
