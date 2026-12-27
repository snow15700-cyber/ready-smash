// 📖 마을 길잡이 책 네 권 (docs/dev/tips.md) — 얼음 호수·눈썰매·눈사람 마당·탁구 쉼터 옆. 모형은 광장과 같은 책(tips/stand.js)
// 앞에 서면 homeView.js lookNear가 'tp:<id>'를 알리고, 누르거나 E → 팁 창 (tips/plazaTips.js openBook)
import * as THREE from 'three';
import { bakeArena } from '../../arena-bake.js';
import { book } from '../tips/stand.js';
import { walkY } from './map.js';

const SPOT = { ice: ['skate', 10.2, 21.3, 15, 31.5], sled: ['sled', -54.2, 28.6, -50, 24.6], snowman: ['man', 15.6, 44.2, 21, 41], shelter: ['paddle', 36.4, 14.4, 33.5, 9] }; // 상징, x, z, 바라보는 점 x, z
export const BOOKS = Object.fromEntries(Object.entries(SPOT).map(([id, [look, x, z, tx, tz]]) => { const rot = Math.atan2(tx - x, tz - z); return [id, { look, x, z, rot, front: [x + Math.sin(rot) * 1.55, z + Math.cos(rot) * 1.55] }]; }));
export const bookNear = (x, z) => Object.keys(BOOKS).find((k) => Math.hypot(BOOKS[k].front[0] - x, BOOKS[k].front[1] - z) < 1.5) || null;
export const bookPin = (id) => { const b = BOOKS[id]; return b && [b.x, walkY(b.x, b.z) + 1.7, b.z]; };

export function buildTipBooks(boxes) { // → { root, night(0~1) }
  const root = new THREE.Group(); root.name = 'tip-books';
  for (const [tip, b] of Object.entries(BOOKS)) {
    const g = book(b.look); g.position.set(b.x, walkY(b.x, b.z), b.z); g.rotation.y = b.rot; root.add(g);
    boxes.push({ x: b.x, z: b.z, rot: b.rot, x0: -1.05, x1: 1.05, z0: -0.7, z1: 0.75, h: 3.3, tip });
  }
  bakeArena({ root, tick: () => {} }, null, { keep: true }); // 책 한 권 = 그리기 서너 번 · keep = 재질을 광장 책과 같이 씀
  const lit = new Set(), fx = []; root.traverse((o) => { if (o.userData.nightFx) fx.push(o.userData.nightFx); if (o.isMesh) for (const m of [].concat(o.material)) if (m.userData.glow) lit.add(m); });
  let was = -1;
  return { root, night(k) { if (Math.abs(k - was) < 0.01) return; was = k; for (const m of lit) { const [a, b] = m.userData.glow; m.emissiveIntensity = a + (b - a) * k; } for (const f of fx) f(k); } };
}
