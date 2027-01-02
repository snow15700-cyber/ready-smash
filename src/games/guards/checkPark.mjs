// 🅿️ 주차 판정·차 돌아가기 점검: node src/games/guards/checkPark.mjs
import { WAY, nearRoad, pointAt } from '../island/roads.js';
import { MOUTHS, around, blocks, judge, spotBy } from './park.js';
import { PARKED } from './people.js';
let bad = 0; const ok = (t, v) => { if (!v) bad++; console.log(v ? '✅' : '❌', t); }, yaw = (p) => Math.atan2(-p.dx, -p.dz), far = (p) => MOUTHS.every(([, x, z, r]) => Math.hypot(p.x - x, p.z - z) > r + 3);
const all = []; for (const id of ['ring', 'town']) for (let s = 0; s < (id === 'ring' ? 300 : 75); s += 3) { const m = pointAt(id, s), other = nearRoad(m.x, m.z, id); if (far(m) && (!other || other.d > 6)) all.push([id, s, m]); }
const each = (side, turn) => all.map(([id, s]) => { const p = pointAt(id, s, side(id)); return judge(p.x, p.z, yaw(p) + turn); }), only = (L, v) => L.every((x) => x === v);
ok(`차선 안 나란히 = 괜찮음 (${all.length}곳)`, only([...each(() => 1.2, 0), ...each(() => -1.2, Math.PI)], null));
ok('한가운데', only(each(() => 0.3, 0), 'middle')); ok('가로로 막음', only(each(() => 0.3, Math.PI / 2), 'across') && only(each(() => 1.2, 1), 'across'));
ok('길 밖 반듯 = 칭찬', only(each((id) => WAY.half(id) + 0.5, 0), 'neat')); ok('들머리', MOUTHS.every(([id, x, z]) => judge(x + 0.5, z, 1) === id)); ok('자리마다 말이 있음', [...MOUTHS.map((m) => m[0]), 'across', 'middle', 'neat'].every((k) => PARKED[k]?.length));
const B = { x: 3, z: -2, yaw: 0.7, half: 0.72, nose: 1.5 }; let n = 0, hit = 0; for (let a = 0; a < 6.28; a += 0.3) for (let c = 0; c < 6.28; c += 0.3) { const P = [B.x + 4 * Math.sin(a), B.z + 4 * Math.cos(a)], Q = [B.x + 3 * Math.sin(c), B.z + 3 * Math.cos(c)], L = [P, ...around(B, P, [Q])]; n++; for (let i = 1; i < L.length; i++) if (blocks(B, L[i - 1], L[i])) hit++; }
ok(`차를 뚫고 걷지 않음 (${n}번)`, !hit); ok('운전석 옆은 차 밖', !blocks(B, spotBy(B, -1.5, 0), spotBy(B, -1.4, 0)));
console.log(bad ? '❌ 실패' : '✅ 통과'); process.exit(bad ? 1 : 0);
