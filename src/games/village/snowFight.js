// ❄️ 마을 눈싸움 (docs/dev/village.md 28장) — 광장 눈싸움(xmas/snowball.js)을 그대로 쓰고, 마을의 장면·사람·땅·소식만 이어 줌 (걷기·스케이트·🚂 기차 모두)
//  마을 채널 'sb': 던짐 { from, to, p, h(사람 겨눔), t } 1건 · 맞힘 { y: [맞은 사람 id] } 1건 · 모으기 시작·취소 { c } 1건씩. 날아가는 것은 저마다 같은 계산
//  맞았는지는 던진 사람 화면만 정함(🏒 퍽처럼 — 다들 빨라서, 저마다 정하면 인터넷이 늦을 때 '맞혔는데 안 떨어짐'). 기차가 느려지고 끊기는 것은 trainPlay.js struck
import { snowFight } from '../../xmas/snowball.js';
import { walkY } from './map.js';
import { groundHit } from './walk.js';
import { SKATE, onIce } from './skate.js';
import { rollBody } from './skateLink.js';
import { TIERS, tierOf } from './trainPlay.js';
import { playUI } from '../../audio.js';
import { noIcon } from '../../ui/nearPin.js';
import { RUN, alongPath } from '../home/homeWalk.js';

const NAMES = ['🐌 느리게', '✂️ 줄 끊기', '💥 뒤쪽 모두', '🌪️ 기차 해체'];
const LEAD = 1.8; // 사람이 갈 자리를 이만큼(초) 앞까지 셈
const WALK = 5, PAD = 0.25, SLACK = 0.3, NEAR = 12, FAR = 45; // 걷기 m/초 · 사람 누르기 쉽게 m · 스케이트 타는 사람은 이만큼 넓게 맞음 m · 소리가 그대로인 거리 ~ 안 들리는 거리 m

// o = { scene, camera, canvas, layer(글자·번쩍 층을 넣을 곳), st, sk, me(캐릭터), others, rules(), train(), fp() 1인칭인가, can() 던질 수 있나, shown(id, f) 맞을 수 있는 친구인가, zoom(k), myId(), send(m), onMode(켬), cool(b), before() 던지기 직전 }
export function createSnowFight(o) {
  const figs = new Map(), people = new Map(); // 사람 id → 캐릭터 · { sc: 모으는 중 }
  const vel = new Map(); // 사람 id → { x, z, t, vx, vz } 화면에서 움직이는 빠르기
  const turn = new Map(); // 스케이트 타는 사람 id → { h(기차 = 달리는 쪽, 아니면 미는 쪽), w(1초에 도는 각, 부드럽게) } (호수가 둥글어 거의 늘 돌고 있음)
  const mine = { c: o.me, me: true, get yaw() { return o.st.yaw; }, set yaw(v) { o.st.yaw = v; } };
  const other = (id) => o.others.get('v:' + id);
  // 모으는 동안 커서 위에 지금 세기로 던지면 기차가 어떻게 되는지 (눈금 = TIERS)
  let bar = null, step = 0;
  function gauge(p, x, y) {
    if (p === null) { bar?.remove(); bar = null; step = 0; return; }
    if (!bar) { bar = document.createElement('div'); bar.className = 'vs-gauge'; bar.innerHTML = `<b></b><i><u></u>${TIERS.map((t) => `<s style="left:${t * 100}%"></s>`).join('')}</i>`; o.layer.appendChild(bar); }
    const t = tierOf(Math.round(p * 100) / 100);
    if (t !== step || !bar.dataset.t) { if (t > step) playUI('click'); step = t; bar.dataset.t = t; bar.firstChild.textContent = noIcon(NAMES[t]); }
    bar.querySelector('u').style.width = `${p * 100}%`;
    bar.style.left = `${Math.max(90, Math.min(innerWidth - 90, x))}px`; bar.style.top = `${Math.max(120, y - 46)}px`;
  }
  const stage = {
    shield: false, owner: true, npcs: o.npcs, // 🏘️ 마을 주민 (residents/villageResidents.js)
    bound: [260, 260], live: true, pad: PAD, lift: 0.03, lead: LEAD, camera: o.camera, canvas: o.canvas,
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
      const w = turn.get(id)?.w || 0, N = 12, d = sec / N; // 지금 도는 만큼 계속 돈다고 보고 굽은 길로
      if (tr) { // 🚂
        let x = f.x, z = f.z, h = tr.head;
        for (let i = 0; i < N; i++) { h += w * d; x -= Math.sin(h) * tr.v * d; z -= Math.cos(h) * tr.v * d; }
        const r = Math.hypot(x, z), k = r > SKATE.edge ? SKATE.edge / r : 1; return [x * k, z * k];
      }
      if (f.sk) { const b = { ...f.sk, v: [...f.sk.v], path: [...f.sk.path] }; for (let i = 0; i < N; i++) { if (b.dir && !b.path.length) { const a = Math.atan2(-b.dir[0], -b.dir[1]) + w * d; b.dir = [-Math.sin(a), -Math.cos(a)]; } if (rollBody(b, d, o.rules().ok)) break; } return [b.x, b.z]; }
      if (f.walk) { const q = alongPath(f.walk.pts, WALK * (f.walk.run ? RUN : 1) * ((performance.now() - f.walk.t) / 1000 + sec)); return [q.x, q.z]; }
      return [f.x, f.z];
    },
    back(id, sec) { const q = vel.get(id); if (!q) return null; const s = Math.max(0, Math.min(0.5, sec)); return { x: q.x - q.vx * s, z: q.z - q.vz * s }; },
    slack(id) { const f = figs.get(id); if (!f) return 0; const s = f.me ? o.st : f; return s.moving && onIce(s.x, s.z) ? SLACK : 0; },
    loud: (x, z) => Math.max(0, Math.min(1, (FAR - Math.hypot(x - o.st.x, z - o.st.z)) / (FAR - NEAR))),
    meHidden: o.fp,
    onHits: (ids, p, by) => o.train()?.struck(ids, p, by), // 💥 기차가 느려짐·끊김
    onCharge: gauge,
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
        else if (dt > 0) {
          const tr = !f.me && o.train()?.of('v:' + id), dir = !f.me && f.sk?.dir, h = tr ? tr.head : dir ? Math.atan2(-dir[0], -dir[1]) : null, u = turn.get(id);
          if (h === null) turn.delete(id); else if (!u) turn.set(id, { h, w: 0 });
          else { const a = Math.atan2(Math.sin(h - u.h), Math.cos(h - u.h)); u.h = h; if (Math.abs(a) < 0.6) u.w = Math.max(-1.5, Math.min(1.5, u.w + (a / dt - u.w) * (1 - Math.exp(-dt / 0.5)))); } // 확 꺾은 것은 '계속 돎'이 아님
          Object.assign(q, { vx: (s.x - q.x) / dt, vz: (s.z - q.z) / dt, x: s.x, z: s.z, t });
        }
      }
      for (const id of vel.keys()) if (!figs.has(id)) { vel.delete(id); turn.delete(id); }
      for (const id of people.keys()) if (!figs.has(id)) people.delete(id);
      snowFight.frame();
    },
    onMsg(id, m, age) {
      if (!figs.has(id)) return;
      if (m.y != null) { snowFight.onHits(m.y, { id }); return; }
      if (m.c != null) { const c = snowFight.cleanCharge(m.c); if (c) people.set(id, { sc: c }); else people.delete(id); return; }
      people.delete(id); snowFight.onMsg(m, { id }, age / 1000);
    },
    knock: (id, yaw, p, fly) => { const f = figs.get(id), s = f?.me ? o.st : f; return !!f && snowFight.knock(id, -Math.sin(yaw), -Math.cos(yaw), p, fly, stage.loud(s.x, s.z)); }, // 🚗 차에 치임 (carBump.js)
    leave() { snowFight.leave(stage); gauge(null); figs.clear(); people.clear(); vel.clear(); turn.clear(); },
    debug: { figs, people, vel, stage, fight: snowFight },
  };
}
