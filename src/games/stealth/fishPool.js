// 🐟 쉿, 낚시 금지 — 물고기 모형 돌려 쓰기 (docs/dev/stealth-fishing.md 9장 '가볍게')
//  한 마리를 낚으면 양동이·상자 꼬리·튀어 오르는 것까지 셋이 필요함. 그때 만들면 한 마리에 0.06초씩 멈칫 → 다음에 물 물고기를 걸어가는 동안 하나씩 만들어 두고(stock), 쓴 것은 지우지 않고 도로 넣음(give)
import { dropGeo } from '../fishing/world.js';
import { makeModel } from '../fishing/models.js';
import { warmUp } from './warm.js';

const NEED = 3, GAP = 0.4, REST = 1.4, STEP = 4, FAR = 1 << 31; // NEED = 한 마리에 쓰는 수 · GAP = 미리 만드는 사이(초) · REST = 낚은 뒤 쉬는 시간 · STEP = 한 장면에 그려 볼 모양 수
const free = new Map(); let wait = 0, age = 0;
const of = (k) => { let L = free.get(k); if (!L) free.set(k, (L = [])); return L; };
function make(k) { const m = makeModel(k); m.userData.pool = { k, p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }; return m; }
export function take(k) { const m = of(k).pop() || make(k); m.userData.pool.end?.(); wait = Math.max(wait, REST); return m; }
export function give(m) { const o = m.userData.pool; m.removeFromParent(); m.position.copy(o.p); m.quaternion.copy(o.q); m.scale.copy(o.s); of(o.k).push(m); }
/* 모든 물고기가 쓰는 셰이더를 다 가진 한 마리. 컷신 뒤에서 한 번 그려 두고, 셰이더가 지워지지 않게 버리지 않음 */
let one = null;
export const sample = () => (one ||= makeModel('st_sunja'));
/* 진짜 재질로 미리 그려 보기: 그래픽카드는 처음 그릴 때 준비하므로, 발밑에 안 보이게 작게 두고 한 장면에 몇 개씩만 그림 */
async function rehearse(m, root, at, live) {
  const L = [], o = m.userData.pool; m.traverse((q) => { if (q.isMesh || q.isSprite) L.push([q, q.layers.mask, q.frustumCulled]); }); for (const [q] of L) { q.layers.mask = FAR; q.frustumCulled = false; }
  const end = o.end = () => { o.end = null; for (const [q, mask, cull] of L) { q.layers.mask = mask; q.frustumCulled = cull; } m.removeFromParent(); m.scale.copy(o.s); m.position.copy(o.p); };
  m.position.set(...at); m.scale.setScalar(1e-4); root.add(m);
  for (let i = 0; i < L.length; i += STEP) { for (const [q, mask] of L.slice(i, i + STEP)) q.layers.mask = mask; await new Promise(requestAnimationFrame); if (o.end !== end) return; if (!live()) break; for (const [q] of L.slice(i, i + STEP)) q.layers.mask = FAR; }
  end();
}
/* 매 장면: k = 다음에 물 물고기 (없으면 '') · root·at = 그려 볼 곳(내 발밑) */
export function stock(k, dt, root, at) {
  wait -= dt; if (!k || wait > 0 || of(k).length >= NEED) return; wait = GAP; const m = make(k), a = age; of(k).push(m); const live = () => a === age; warmUp([m], null, live).then(() => live() && of(k).includes(m) && rehearse(m, root, at, live)).catch(() => {});
}
export function clear() { age++; for (const L of free.values()) for (const m of L) { m.userData.pool.end?.(); dropGeo(m); m.traverse((o) => { for (const q of [].concat(o.material || [])) if (!q.isShaderMaterial) { q.map?.dispose(); q.dispose(); } }); } free.clear(); } // 테두리(ShaderMaterial)는 다른 물고기와 같이 씀
export const ready = (k) => of(k).length >= NEED && of(k).every((m) => !m.userData.pool.end); // 시험용
