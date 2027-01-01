// 🚗 남의 차 그리기 (docs/dev/village.md 26-12): 받은 몸(carLink.js)을 굴려 차를 놓고 그 사람 캐릭터를 운전석에 앉힘 · 길가에 세워 둔 차 · 빵빵 크기
//  가까운 NEAR대만 자세히(바퀴·유리·불빛), 나머지는 한 덩어리(그리기 1번) · FAR m 밖은 안 그림 · 부딪힘 = carBump.js
//  스르륵 나타나고 사라짐 = 소식 없이 자리로 정함: 차고·주차장(길에서 벗어난 만큼) · 다리 초입(z 82~102) (12/23 사용자 확정)
import { nearRoad } from './map.js';
import { rideCar, PARK_K } from './carMesh.js';
import { HOME_CAR } from '../home/homeCars.js';
import { createSeat } from './carSeat.js';
import { createPose } from './carPose.js';
import { createCarFx } from './carFx.js';
import { adiff } from './roadNet.js';
import { CAR, TOP } from './driveStep.js';
import { carCenter, lostCar, rollCar, standBody, startCar } from './carLink.js';

const NEAR = 4, FAR = 90, SNAP = 9, FADE = 0.45, HOP = 0.32, SAME = 3, UNPUSH = 700; // 자세히 그리는 수 · 보이는 거리 m · 이보다 어긋나면 바로 옮김 m · 나타나고 사라지는 초 · 타고 내리는 초 · 세워 둔 그 차를 탄 것으로 보는 거리 m · 💥 민 뒤 이만큼(ms) 소식이 없으면 되돌림
const YARD = [5, 7], DECK = [82, 102], EAR = 55; // 길 가운데에서 이만큼 벗어나면 사라짐(차고·주차장) · 다리에서 사라지는 z · 빵빵이 들리는 거리 m
const NIGHT = { night: 1, dusk: 0.55 }, ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, to = (a, b, m) => a + Math.min(m, Math.max(-m, b - a));

const carId = (id) => (Object.hasOwn(HOME_CAR, id) ? id : 'roadster');
const fadeMe = (c, op) => c.setOpacity(Math.round(op * 8) / 8, Math.round(op * 8) / 8); // 8단계로 (바꿀 때마다 재질을 새로 고쳐서)
export const hornVol = (d) => 0.9 * (1 - d / EAR) ** 1.5 || 0; // 가까울수록 크게 (멀면 0)

/* 차 한 대. 탄 사람(c)은 board/unboard */
function createOtherCar(scene, id, lk, ren, fx, way) {
  const car = rideCar(id, lk, ren), P = createPose(way?.floor), s = { x: 0, z: 0, yaw: 0, v: 0, turn: 0 }, wb = car.axle * 2 * PARK_K, half = car.half * PARK_K; scene.add(car.g); car.g.visible = false;
  let far = false, b = null, ox = 0, oz = 0, oy = 0, v0 = 0, alpha = 0, S = null, who = null, hop = null, op = 1, cx = 0, cz = 0, real = null, pushT = 0, hopD = 0; // real = 💥 내 화면에서 밀기 전 그대로 굴러가는 몸
  const take = (q) => { const first = !b; ox = s.x - q.x; oz = s.z - q.z; oy = adiff(s.yaw, q.yaw); if (first || Math.hypot(ox, oz) > SNAP) { ox = oz = oy = 0; v0 = q.v; P.snap(); } b = q; [cx, cz] = carCenter(b); };
  const want = () => { // 보여야 하는 정도 0~1
    if (R.dying) return 0;
    if (!R.mine && !way && cz > DECK[0] && (cz > DECK[1] - 3 || b.run?.opt.vEnd > 0)) return Math.min(1, Math.max(0, (DECK[1] - cz) / (DECK[1] - DECK[0] - 2)));
    if (R.mine && way) return 1;
    return 1 - ss((((way?.nearRoad || nearRoad)(cx, cz)?.d ?? 99) - YARD[0]) / (YARD[1] - YARD[0]));
  };
  let dark = 0; const R = {
    id, lk, car, dying: false, mine: false, /* 👥 내가 타고 있음 = 다리에서도 안 사라짐 */ full() { if (!this.mine) { this.mine = true; if (!way && cz > DECK[0]) alpha = 1; } }, d: 0, get b() { return b; }, get yaw() { return s.yaw; }, get y() { return car.g.position.y; }, get alpha() { return alpha; }, get driver() { return who; },
    set(q, age, now) { startCar(q, wb, half, b); rollCar(q, age / 1000); q.at = q.heard = now; real = null; take(q); }, // 새 소식: 늦은 만큼(age ms) 앞으로 감고, 화면과의 차이는 살살 없앰
    stand(p, now) { const q = standBody(p, way); q.wb = wb; q.half = half; q.at = q.heard = now; real = null; take(q); },
    board(c, seen) { // seen = 걷던 모습이 보이고 있었음 → 그 자리에서 운전석으로 올라탐
      who = c; op = c.group.userData.op != null ? parseFloat(c.group.userData.op) : 1; hop = seen ? { t: 0, p: c.group.position.clone(), k: c.group.scale.x } : null; if (!seen) op = 0; S = createSeat(c); S.on(car);
    },
    unboard() { // → 내리는 모습의 시작 { t, p, k, op }
      if (!who) return null; const G = who.group, h = { t: 0, p: G.position.clone(), k: G.scale.x, op }; who.body.visible = true; S.off(s.yaw); S.dispose(); S = who = hop = null; return h;
    },
    reseat() { S?.on(car); }, // 옷·탁구채를 바꿔 입음
    tick(dt, now, t) { // → 차 가운데 [x, z]
      lostCar(b, t); rollCar(b, (t - b.at) / 1000); b.at = t;
      car.boost(!!who && !!b.boost); if (hopD && !car.air) { if (who) car.jump(hopD); hopD = 0; } // 🔥 🛹
      if (real) { lostCar(real, t); rollCar(real, (t - real.at) / 1000); real.at = t; if (t - pushT > UNPUSH) { const q = real; real = null; take(q); } } // 💥 그 사람 화면에선 안 부딪혔음 → 살살 제자리로
      const e = Math.exp(-dt * 4); ox *= e; oz *= e; oy *= e;
      s.x = b.x + ox; s.z = b.z + oz; s.yaw = b.yaw + oy; s.v = b.v; s.turn = b.turn; [cx, cz] = carCenter({ ...s, wb });
      P.sway(s, wb, v0, dt); v0 = b.v; P.put(car, s, wb, dt, now); if (!who) car.tilt.position.y = 0; /* 세워 둔 차 = 시동 꺼짐 */ if (far || !car.g.visible) car.live(dt, 0); else fx.car(car, dt, s.v, s.turn, !!who);
      const w = want(); alpha = to(alpha, w, dt / FADE); car.fade(alpha);
      car.brake(!!who && (b.brakeOn || Math.abs(b.v) < 0.1)); S?.steer(b.turn);
      if (who) { const was = op; op = to(op, alpha, dt / FADE); if (was !== op) fadeMe(who, op); }
      return [cx, cz];
    },
    sit(dt) { // 캐릭터 몸 움직임을 정한 뒤 → 보이나
      S.place(P.pitch, s.yaw, P.lean, false);
      if (hop) { hop.t += dt / HOP; const k = ss(hop.t), G = who.group; if (hop.t >= 1) hop = null; else { G.position.lerpVectors(hop.p, G.position, k); G.position.y += 0.3 * Math.sin(k * Math.PI); G.scale.setScalar(hop.k + (G.scale.x - hop.k) * k); } }
      return op > 0.05;
    },
    host: () => ({ car, x: cx, z: cz, y: car.g.position.y, yaw: s.yaw, pitch: P.pitch, lean: P.lean, v: b.v, gas: b.k?.gas || !!b.run, alpha: R.dying ? 0 : alpha, half, busy: !!b.run, night: dark, show: !far || car.open }), // 👥 탄 친구가 앉을 때 (carRiders.js)
    jump(d) { return !!who && !R.dying && alpha > 0.5 && (car.jump(d) || (car.air && !!(hopD = d))); }, // 🛹 10강 점프 (내 화면에서 아직 떠 있으면 닿은 뒤에)
    // 💥 부딪힐 수 있나 = 직접 운전 중이고 또렷이 보임 → 차 크기까지 | null · 내 차에 밀림(다음 소식이 올 때까지, 안 오면 되돌림)
    solid: () => (who && !b.run && !b.go && !R.dying && alpha > 0.9 ? { x: cx, z: cz, yaw: s.yaw, v: b.v, half, front: car.front * PARK_K, back: car.back * PARK_K } : null),
    push(dx, dz, v) { real ||= { ...b }; pushT = performance.now(); b.x += dx; b.z += dz; b.v = Math.max(-CAR.back, Math.min(TOP, v)); },
    detail(on, sky) { far = !on; dark = sky; car.low(!on); car.night(who ? sky : 0, !who); if (who) who.body.visible = on || car.open; }, // 멀리 있는 차는 유리가 까매서 운전자를 안 그림
    dispose() { this.unboard(); car.dispose(); },
  };
  return R;
}

/* 내린 사람의 몸: 운전석 → 선 자리로 (homeView가 몸 자리를 정한 뒤). h = unboard()가 준 것 → 끝났나 */
export function hopOut(h, c, dt) {
  h.t += dt / HOP; const k = ss(h.t), G = c.group;
  if (h.t < 1) { G.position.lerpVectors(h.p, G.position, k); G.position.y += 0.3 * Math.sin(k * Math.PI); G.scale.setScalar(h.k + (1 - h.k) * k); } else G.scale.setScalar(1);
  if (h.op < 1) { h.op = Math.min(1, h.op + dt / FADE); fadeMe(c, h.op); }
  return h.t >= 1 && h.op >= 1;
}

/* 마을의 남의 차 모두: 모는 차(on) · 길가에 세운 차(still) · 사라지는 중(ghosts) */
export function createFleet(scene, ren, way) { // ren = 그림판 (강화한 차의 도장) · way = 새 광장 섬의 길 { nearRoad … floor(x, z) } (없으면 마을)
  const on = new Map(), still = new Map(), ghosts = new Set(), T = () => performance.now();
  const away = (R) => { if (R) { R.dying = true; ghosts.add(R); } };
  const fx = createCarFx(scene), make = (id, lk) => createOtherCar(scene, id, lk, ren, fx, way), near = (R, p, id) => R && R.id === id && R.lk === (p.lk || 0) && Math.hypot(R.b.x - p.x, R.b.z - p.z) < SAME;
  return {
    of: (id) => on.get(id) || null, ids: () => on.keys(),
    drive(id, c, b, age, seen) {
      let R = on.get(id); const cid = carId(b.id);
      if (R && (R.id !== cid || R.lk !== (b.lk || 0))) { R.unboard(); away(R); R = null; seen = false; }
      if (!R) { const P = still.get(id); still.delete(id); if (near(P, b, cid)) R = P; else away(P); R ||= make(cid, b.lk || 0); R.board(c, seen); on.set(id, R); }
      const come = !R.b && (way ? !!b.go : b.z > DECK[0]); R.set(b, age, T()); if (come && b.v > 0) R.car.arrive(); // ✨ 13강 전용 등장
    },
    // 내림 → 내리는 모습의 시작 | null. 세워 둔다는 소식(stand)이 없었으면 차는 사라짐 (차고에 넣음)
    off(id) { const R = on.get(id); if (!R) return null; on.delete(id); away(R); return R.unboard(); },
    stand(id, p) { // p = { x, z, yaw, id } | null(치움)
      let R = on.get(id), h = null; const P = still.get(id), cid = p && carId(p.id);
      if (R) { h = R.unboard(); on.delete(id); } else R = P;
      if (P && P !== R) away(P);
      if (!p || (R && !near(R, p, cid))) { away(R); R = null; still.delete(id); }
      if (p) { R ||= make(cid, p.lk || 0); R.stand(p, T()); still.set(id, R); }
      return h;
    },
    still: () => still.entries(),
    standing: (id) => { const R = still.get(id); return R ? { ...R.b, id: R.id, lk: R.lk } : null; },
    drop(id, keep = false) { const R = on.get(id); if (R) { const c = R.driver; R.unboard(); c.setOpacity(1, 1); /* 여럿이 같이 쓰는 재질이 흐린 채로 안 남게 */ on.delete(id); away(R); } if (!keep) { away(still.get(id)); still.delete(id); } }, // 마을에서 나감 (keep = 🛋️ 가구점에 들어감: 세워 둔 차는 남김)
    // others를 다 돈 뒤 한 번: 세운 차·사라지는 차 + 가까운 차부터 자세히
    tick(dt, now, st, sky) {
      fx.tick(dt); if (!on.size && !still.size && !ghosts.size) return;
      const list = [], t = T(), see = (R) => { const g = R.car.g; R.d = Math.hypot(g.position.x - st.x, g.position.z - st.z); g.visible = R.d < FAR && R.alpha > 0.02; if (g.visible) list.push(R); };
      for (const R of still.values()) { R.tick(dt, now, t); see(R); }
      for (const R of ghosts) { R.tick(dt, now, t); if (R.alpha <= 0) { ghosts.delete(R); R.dispose(); } else see(R); }
      for (const R of on.values()) see(R);
      list.sort((p, q) => p.d - q.d).forEach((R, i) => R.detail(i < NEAR, NIGHT[sky] || 0));
    },
    dispose() { for (const R of [...on.values(), ...still.values(), ...ghosts]) R.dispose(); on.clear(); still.clear(); ghosts.clear(); fx.dispose(); },
    get size() { return [on.size, still.size, ghosts.size]; },
  };
}
