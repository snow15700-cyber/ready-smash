// 겨울 마을 지도 점검 (node src/games/village/checkMap.mjs): 찻길 기울기 · 땅 칸과 길·땅 칸끼리 겹침
import { ROADS, LOTS, nearRoad, groundY } from './map.js';
let bad = 0; const fail = (m) => { bad++; console.log('✗', m); };
for (const [id, p] of Object.entries(ROADS)) {
  let g = 0, L = 0; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); L += d; if (d > 0.01) g = Math.max(g, Math.abs(p[i][2] - p[i - 1][2]) / d); }
  console.log(id.padEnd(6), `길이 ${L.toFixed(0)}m`, `가장 가파른 곳 ${(g * 100).toFixed(1)}%`); if (g > 0.081) fail(`${id} 기울기 8% 넘음`);
}
const pts = (l) => { const o = []; for (let u = -1; u <= 1.001; u += 0.25) for (let v = 0; v <= 1.001; v += 0.125) { const lx = (u * l.w) / 2, lz = -v * l.depth, c = Math.cos(l.rot), s = Math.sin(l.rot); o.push([l.x + lx * c + lz * s, l.z - lx * s + lz * c, lx, lz]); } return o; };
for (const l of LOTS) {
  let d = 99, dy = 0; for (const [x, z] of pts(l)) { d = Math.min(d, nearRoad(x, z)?.d ?? 99); dy = Math.max(dy, Math.abs(groundY(x, z) - l.y)); }
  if (d < 4.8) fail(`${l.id} 땅이 보도와 겹침 (${d.toFixed(1)}m)`); if (dy > 0.35) fail(`${l.id} 땅이 평평하지 않음 (${dy.toFixed(2)}m)`);
  for (const m of LOTS) if (m !== l) for (const [x, z] of pts(l)) { const dx = x - m.x, dz = z - m.z, c = Math.cos(m.rot), s = Math.sin(m.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < m.w / 2 - 0.1 && lz < -0.1 && lz > -m.depth + 0.1) { fail(`${l.id}·${m.id} 겹침`); break; } }
}
console.log(bad ? `문제 ${bad}개` : `땅 ${LOTS.length}칸 모두 통과`); process.exit(bad ? 1 : 0);
