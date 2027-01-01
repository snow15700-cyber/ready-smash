// 🐟 쉿, 낚시 금지 — 물고기 모형 돌려 쓰기 (docs/dev/stealth-fishing.md 9장 '가볍게')
//  한 마리를 낚으면 양동이·상자 꼬리·튀어 오르는 것까지 셋이 필요함. 그때 만들면 한 마리에 0.06초씩 멈칫 → 다음에 물 물고기를 걸어가는 동안 하나씩 만들어 두고(stock), 쓴 것은 지우지 않고 도로 넣음(give)
import { dropGeo } from '../fishing/world.js';
import { makeModel } from '../fishing/models.js';
import { warmUp } from './warm.js';

const NEED = 3, GAP = 0.25; // NEED = 한 마리에 쓰는 수 · GAP = 미리 만드는 사이(초)
const free = new Map(); let wait = 0, age = 0;
const of = (k) => { let L = free.get(k); if (!L) free.set(k, (L = [])); return L; };
function make(k) { const m = makeModel(k); m.userData.pool = { k, p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }; return m; }
export const take = (k) => of(k).pop() || make(k);
export function give(m) { const o = m.userData.pool; m.removeFromParent(); m.position.copy(o.p); m.quaternion.copy(o.q); m.scale.copy(o.s); of(o.k).push(m); }
/* 매 장면: k = 다음에 물 물고기 (없으면 '') */
export function stock(k, dt) {
  wait -= dt; if (!k || wait > 0 || of(k).length >= NEED) return; wait = GAP; const m = make(k), a = age; of(k).push(m); warmUp([m], null, () => a === age).catch(() => {});
}
export function clear() { age++; for (const L of free.values()) for (const m of L) { dropGeo(m); m.traverse((o) => { for (const q of [].concat(o.material || [])) if (!q.isShaderMaterial) { q.map?.dispose(); q.dispose(); } }); } free.clear(); } // 테두리(ShaderMaterial)는 다른 물고기와 같이 씀
