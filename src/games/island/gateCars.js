// 🌉 보기용 차가 섬 외곽 고리 ↔ 겨울 마을 다리를 오가는 규칙 (docs/dev/plaza/redesign.md '보기용 차') — three 없음, 점검: node src/games/island/checkRide.mjs
//  고리를 돌다가 다리 앞에서 가끔 빠져나가 안개 속으로 사라지고, 조금 뒤 다른 차가 다리로 들어와 고리에 낌. 다리에는 한 번에 한 대만
import { HALF, NOSE, onPath, pushCar, makePath, stepCar } from '../village/autoPath.js';
import { bend } from '../village/roadNet.js';
import { LANE, nearRoad, pointAt } from './roads.js';
import { BRIDGE_Z, LAYOUT } from './layouts.js';

export const LEAVE = 0.4, BACK = [5, 16], FOG = [-88, -72]; // 다리 앞을 지날 때 나갈 확률 · 빈자리를 채우러 들어올 때까지 초 · 다리에서 스르륵 사라지는 x
const SIDE = 0.7, STUB = LAYOUT.west + 1.4, NEAR = 7, ASIDE = [-1.75, 0.35]; // 다리 위 오른쪽 차선 m · 다리 앞길 x · 고리에서 꺾기 시작하는 곳 m · 사람을 비켜 갈 때 벗어나도 되는 m
export const fogAt = (x) => Math.min(1, Math.max(0, (x - FOG[0]) / (FOG[1] - FOG[0])));
/* T = createTraffic() · lineZ(x) = 다리 가운데 z · n = 섬에 있을 차 수 */
export function createGateCars(T, lineZ = () => BRIDGE_Z, n = T.list.length, rnd = Math.random) {
  const at = nearRoad(STUB + 6, BRIDGE_Z, 'town').s; let c = null, rest = 9; // c = 지금 다리를 오가는 차 { …, out(나가는 중), dir, hold(고리에 끼기 전 기다리는 자리) }
  const ahead = (q) => T.ahead(q.s, at, q.dir), deck = (dir) => { const o = []; for (let x = STUB - 1; x >= FOG[0] - 1; x -= 2) o.push([x, lineZ(x) - dir * SIDE]); return o; }; // dir 1 = 서쪽으로(북쪽 차선) · −1 = 동쪽으로
  const clear = (me, back, front) => T.list.every((q) => { if (q === me) return true; const a = ahead(q); return a < -front || a > back; });
  const api = {
    get car() { return c; },
    /* obs = 피할 것 · hold = 새로 오가지 않음(다리를 누가 씀) · → 사라져야 하나는 부르는 쪽이 정함 */
    tick(dt, obs, hold = false) {
      if (!c && !hold) {
        for (const q of T.list) { // 나가기: 다리 앞 NEAR m에서 한 번 정함
          const a = ahead(q); if (a > 25 || a < 0) { q.ask = false; continue; } if (q.ask || a > NEAR) continue; q.ask = true;
          if (T.list.length < n || q.v < 3 || Math.abs(q.side - LANE * q.dir) > 0.3 || rnd() > LEAVE || !clear(q, 24, 9)) continue;
          T.drop(q); c = onPath(makePath([...bend([q.x, q.z], [q.dx, q.dz], [STUB, BRIDGE_Z - SIDE], [-1, 0], 4, 3), ...deck(1)], { side: 3.2 }), 0, q.v, { out: true, dir: q.dir }); return q;
        }
        if (T.list.length < n && (rest -= dt) < 0) { // 들어오기
          const dir = rnd() < 0.5 ? 1 : -1, e = pointAt('ring', at + dir * NEAR, LANE * dir), D = deck(-1).reverse(), P = makePath([...D, ...bend([STUB, BRIDGE_Z + SIDE], [1, 0], [e.x, e.z], [e.dx * dir, e.dz * dir], 3, 4)], { side: 3.2 });
          c = onPath(P, 0, 6, { out: false, dir, hold: P.find(STUB, BRIDGE_Z + SIDE, 0, P.L).s }); rest = BACK[0] + rnd() * (BACK[1] - BACK[0]);
        }
      }
      if (!c) return null; const go = c.out || c.s > c.hold || clear(null, 22, 12);
      stepCar(c, dt, [...obs, ...T.list.map((q) => ({ x: q.x, z: q.z, half: HALF, nose: NOSE, v: q.v, dx: q.dx, dz: q.dz, weak: true }))], { edge: ASIDE, stop: go ? null : c.hold });
      return null;
    },
    /* 다리를 다 지났나: 나감 → 'gone' · 고리에 닿음 → 고리 차 */
    done() { if (!c || c.s < c.P.L - 0.1) return null; const q = c; c = null; if (q.out) return 'gone'; const r = nearRoad(q.x, q.z, 'town'); return T.add(r.s, q.dir, q.v); },
    clear() { c = null; }, push(dx, dz, v) { if (c) pushCar(c, dx, dz, v, ASIDE); },
    block: () => (c ? [{ x: c.x, z: c.z, half: HALF, nose: NOSE, v: c.v, dx: c.dx, dz: c.dz }] : []),
    gate: () => !!c && c.x < STUB + 5 && c.x > FOG[1] - 4, // 🚧 차단기를 올릴 때
  };
  return api;
}
