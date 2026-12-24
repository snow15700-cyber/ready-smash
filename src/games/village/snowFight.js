// ❄️ 마을 눈싸움 (docs/dev/village.md 28장) — 광장 눈싸움(xmas/snowball.js)을 그대로 쓰고, 마을의 장면·사람·땅·소식만 이어 줌 (걷기·스케이트·🚂 기차 모두)
//  마을 채널 'sb': 던짐 { from, to, p, h(사람 겨눔), t } 1건 · 맞힘 { y: [맞은 사람 id] } 1건 · 모으기 시작·취소 { c } 1건씩. 날아가는 것은 저마다 같은 계산
//  맞았는지는 던진 사람 화면만 정함(🏒 퍽처럼 — 다들 빨라서, 저마다 정하면 인터넷이 늦을 때 '맞혔는데 안 떨어짐'). 기차에서 빠지는 것은 맞은 사람이 알림 → trainPlay.js knock
import { snowFight } from '../../xmas/snowball.js';
import { walkY } from './map.js';
import { groundHit } from './walk.js';
import { onIce } from './skate.js';
import { rollBody } from './skateLink.js';
import { alongPath } from '../home/homeWalk.js';

const WALK = 5, PAD = 0.25, SLACK = 0.3, NEAR = 12, FAR = 45; // 걷기 m/초 · 사람 누르기 쉽게 m · 스케이트 타는 사람은 이만큼 넓게 맞음 m · 소리가 그대로인 거리 ~ 안 들리는 거리 m

// o = { scene, camera, canvas, layer(글자·번쩍 층을 넣을 곳), st, sk, me(캐릭터), others, rules(), train(), fp() 1인칭인가, can() 던질 수 있나, shown(id, f) 맞을 수 있는 친구인가, zoom(k), myId(), send(m), onMode(켬), cool(b), before() 던지기 직전 }
export function createSnowFight(o) {
  const figs = new Map(), people = new Map(); // 사람 id → 캐릭터 · { sc: 모으는 중 }
  const vel = new Map(); // 사람 id → { x, z, t, vx, vz } 화면에서 움직이는 빠르기
  const mine = { c: o.me, me: true, get yaw() { return o.st.yaw; }, set yaw(v) { o.st.yaw = v; } };
  const other = (id) => o.others.get('v:' + id);
  const stage = {
    shield: false, owner: true, bound: [260, 260], live: true, pad: PAD, lift: 0.03, camera: o.camera, canvas: o.canvas,
    view: { root: o.scene, figs, canInput: o.can, setZoom: o.zoom },
    drawH: () => o.canvas.height, layer: () => o.layer, y: walkY,
    pos: () => [o.st.x, o.st.z], myId: o.myId, people: () => people,
    send(m) { const { k, t, ...rest } = m; o.send({ k: 'sb', ...rest, t: Math.round(performance.now()) }); }, // t = 스케이트 소식과 같은 시계 (늦음 재기)
    sendHits(ids) { o.send({ k: 'sb', y: ids.slice(0, 8) }); },
    sendInfo() { o.send({ k: 'sb', c: snowFight.chargeState() || 0 }); },
    // 누른 땅 (언덕·건물까지) · 하늘이면 그쪽으로 가장 멀리
    ground(ray, far) { const h = groundHit(ray.origin, ray.direction, o.rules()); if (h) return [h[0], h[1]]; const d = ray.direction, L = Math.hypot(d.x, d.z) || 1; return [o.st.x + (d.x / L) * far, o.st.z + (d.z / L) * far]; },
    // sec초 뒤에 있을 자리 (화면에서 그 사람을 굴리는 것과 같은 규칙)
    ahead(id, sec) {
      const f = other(id); if (!f) return null;
      const tr = o.train()?.of('v:' + id);
      if (tr) return [f.x - Math.sin(tr.head) * tr.v * sec, f.z - Math.cos(tr.head) * tr.v * sec];
      if (f.sk) { const b = { ...f.sk, v: [...f.sk.v], path: [...f.sk.path] }; rollBody(b, sec, o.rules().ok); return [b.x, b.z]; }
      if (f.walk) { const q = alongPath(f.walk.pts, WALK * ((performance.now() - f.walk.t) / 1000 + sec)); return [q.x, q.z]; }
      return [f.x, f.z];
    },
    back(id, sec) { const q = vel.get(id); if (!q) return null; const s = Math.max(0, Math.min(0.5, sec)); return { x: q.x - q.vx * s, z: q.z - q.vz * s }; },
    slack(id) { const f = figs.get(id); if (!f) return 0; const s = f.me ? o.st : f; return s.moving && onIce(s.x, s.z) ? SLACK : 0; },
    loud: (x, z) => Math.max(0, Math.min(1, (FAR - Math.hypot(x - o.st.x, z - o.st.z)) / (FAR - NEAR))),
    meHidden: o.fp,
    onHitMe: (dx, dz, p, by) => o.train()?.knock(dx, dz, p, by), // 💥 기차에서 떨어짐
    onMode: o.onMode, cool: o.cool,
  };
  snowFight.enter(stage);
  return {
    get on() { return snowFight.mode; },
    toggle() { if (!snowFight.mode && !o.can()) return false; snowFight.setMode(!snowFight.mode); return snowFight.mode; },
    // 누르기: 눈싸움이 맡으면 true (떼기까지)
    down(e) { if (!snowFight.mode || !o.can()) return false; o.before?.(); return snowFight.grab.down(e); },
    up: (e) => snowFight.grab.up(e), cancel: () => snowFight.grab.cancel(), aim: (e) => snowFight.aim(e),
    // 매 프레임 (사람들 자리를 다 잡은 뒤, 그리기 전)
    tick() {
      if (snowFight.mode && !o.can()) snowFight.setMode(false); // 차·썰매에 탐
      figs.clear(); figs.set(o.myId(), mine);
      for (const [k, f] of o.others) if (f.out && !f.fresh && o.shown(k, f)) figs.set(k.slice(2), f);
      const t = performance.now() / 1000;
      for (const [id, f] of figs) {
        const s = f.me ? o.st : f, q = vel.get(id), dt = q && t - q.t;
        if (!q || dt > 1 || Math.hypot(s.x - q.x, s.z - q.z) > 4) vel.set(id, { x: s.x, z: s.z, t, vx: 0, vz: 0 }); // 처음·순간이동
        else if (dt > 0) Object.assign(q, { vx: (s.x - q.x) / dt, vz: (s.z - q.z) / dt, x: s.x, z: s.z, t });
      }
      for (const id of vel.keys()) if (!figs.has(id)) vel.delete(id);
      for (const id of people.keys()) if (!figs.has(id)) people.delete(id);
      snowFight.frame();
    },
    onMsg(id, m, age) {
      if (!figs.has(id)) return;
      if (m.y != null) { snowFight.onHits(m.y, { id }); return; }
      if (m.c != null) { const c = snowFight.cleanCharge(m.c); if (c) people.set(id, { sc: c }); else people.delete(id); return; }
      people.delete(id); snowFight.onMsg(m, { id }, age / 1000);
    },
    leave() { snowFight.leave(stage); figs.clear(); people.clear(); vel.clear(); },
    debug: { figs, people, vel, stage, fight: snowFight },
  };
}
