// ⚡ 쉿, 낚시 금지 — 이야기를 읽는 동안 놀이에 쓸 것을 그래픽카드에 미리 올림 (docs/dev/stealth-fishing.md 9장 '가볍게')
//  ① 셰이더 = compileAsync(뒤에서 만듦) ② 밤 가로등의 바닥 불빛 지도(island/ops.js) ③ 모양 = 안 보이는 4칸짜리 그림판에 한 장면에 몇 개씩 그려서 올림 ④ 그림 = initTexture
//  ⑤ 마지막으로, 컷신 그림이 화면을 덮은 사이(body.st-cut) 진짜 장면에 세워 한 번 그려 봄: 셰이더는 처음 쓸 때 한 번 더 기다리게 됨
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { world } from '../../ui/state.js';

const STEP = 5; // 한 장면에 올릴 모양 수
let rt = null, flat = null;
/* list = 물건 묶음들 · root = 세울 곳 (없으면 ②⑤를 뺌) · live() = 아직 필요한가 */
export async function warmUp(list, root, live) {
  let made = null; const r = world.renderer, geo = new Set(), tex = new Set();
  for (const g of list) g.traverse((o) => { if (!o.material) return; if (o.isMesh) geo.add(o.geometry); for (const m of [].concat(o.material)) for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k]?.isTexture) tex.add(m[k]); });
  try { const all = new THREE.Group(); all.children = list; made = r.compileAsync?.(all, world.camera, world.scene).catch(() => {}); } catch (e) { console.warn('[쉿, 낚시 금지] 미리 준비', e); } // 훑기만 하고 옮기지 않음
  if (root) PLAZA.isle?.ops?.warm?.();
  rt ||= new THREE.WebGLRenderTarget(4, 4); flat ||= new THREE.MeshBasicMaterial(); const cam = new THREE.Camera(), G = [...geo], T = [...tex];
  while (G.length || T.length) {
    await new Promise(requestAnimationFrame); if (!live()) return; if (T.length) { r.initTexture(T.pop()); continue; }
    const sc = new THREE.Scene(); for (const g of G.splice(0, STEP)) { const m = new THREE.Mesh(g, flat); m.frustumCulled = false; sc.add(m); }
    const was = r.getRenderTarget(); r.setRenderTarget(rt); r.render(sc, cam); r.setRenderTarget(was);
  }
  if (!root) return; await made; while (live() && !document.body.classList.contains('st-cut')) await new Promise((f) => setTimeout(f, 200)); if (!live()) return;
  const own = list.filter((g) => !g.parent), vis = list.map((g) => g.visible), cull = []; root.add(...own);
  for (const g of list) { g.visible = true; g.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } }); }
  const sm = r.shadowMap, need = sm.needsUpdate; sm.needsUpdate = false; // 그림자에 잠깐 찍히지 않게
  try { world.render(); } finally { sm.needsUpdate = need; list.forEach((g, i) => { g.visible = vis[i]; }); for (const o of cull) o.frustumCulled = true; for (const g of own) g.removeFromParent(); }
}
