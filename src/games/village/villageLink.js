// 🏘️ 마을에서 서로 보이기 (docs/dev/village.md 17장) — 마을 바깥에 나와 있는 동안만 마을 채널에 붙음
//  걷기는 집 안과 같은 '갈 길'만(homeWalk.js) · 혼자면 0건 · 자리 비움(3분 가만히 · 창 가림 1분)이면 채널에서 빠졌다가 움직이면 다시 붙음
//  새 사람이 오면 모두가 자리를 다시 보내지 않고, 제일 먼저 온 한 사람만 모두의 자리를 한 번에 보냄('vs') → 못 받은 사람만 되물음('pq')
import { joinVillage } from '../../net.js';
import { openHomeLink, cleanPos } from '../home/homeVisit.js';
import { createWalkSender, cleanWalkMsg } from '../home/homeWalk.js';
import { cleanCar, cleanStand, createCarSender, packStand } from './carLink.js';
import { cleanSkate, createClock, createSkateSender } from './skateLink.js';
import { emoteSlots } from '../../items.js';

export const VILLAGE_SPEED = 5, VILLAGE_SHOW = 24; // 걷기 m/s · 그리는 사람 수
const FAR = 26000, IDLE = 180000, DANCE = 600000, HIDDEN = 60000, ASK = 2500; // 자리 끝(cm) · 자리 비움(ms) · 되묻기(ms)

// o = { n(마을 번호 · 가구점 안이면 '번호-shop'), speed(걷기 m/s, 없으면 마을), me(), view(), hidden(id) → 숨긴 사람, onCount(명), onSay(사람, m), sayOk } → { send, close, count }
export function openVillage(o) {
  let link = null, people = [], known = new Set(), act = performance.now(), hideT = 0, askT = 0, asked = 0, openT = 0, dead = false;
  const got = new Map(); // 사람 id → 마지막 말·감정표현 때
  const clocks = new Map(), LAG = Math.min(2000, +new URLSearchParams(location.search).get('lag') || 0); // 사람마다 소식 늦음 재기 · ?lag=200 = 느린 인터넷 흉내(+ 들쭉날쭉 절반)
  const clockOf = (id) => { let c = clocks.get(id); if (!c) clocks.set(id, c = createClock()); return c; };
  let lagAt = 0;
  const put = (m) => { if (!LAG) { link?.send(m); return; } const L = link, now = performance.now(); lagAt = Math.max(lagAt + 1, now + LAG * (1 + Math.random() * 0.5)); setTimeout(() => { if (link === L) L?.send(m); }, lagAt - now); };
  const me = o.me(), walker = createWalkSender(put, o.speed || VILLAGE_SPEED), skater = createSkateSender(put), driver = createCarSender(put);
  let still = ''; // 마지막으로 알린 '세워 둔 내 차'
  const again = () => { walker.reset(); skater.reset(); driver.reset(); still = ''; };
  const setPeople = (list) => { people = list; o.view()?.setPeople(list.filter((p) => !o.hidden(p.id)).slice(0, VILLAGE_SHOW), true); o.onCount?.(list.length); };
  function onPeople(list) {
    const was = known, fresh = list.filter((p) => !was.has(p.id));
    setPeople(list);
    if (!link) return; // 붙는 중 (다음 명단에서)
    known = new Set(list.map((p) => p.id));
    if (!fresh.length) return;
    askT = performance.now() + ASK; asked = 0;
    if (o.view()?.snow()?.rolling) setTimeout(() => o.view()?.snow()?.again(), 700); // ⛄ 굴리던 눈덩이
    if (o.view()?.sled()?.on) setTimeout(() => o.view()?.sled()?.again(), 600);
    // 내가 막 왔으면 내 자리를 보냄 · 원래 있던 사람들 중에선 한 명(id가 가장 작은 사람)만 모두의 자리를 알려 줌 (PC 시계는 서로 달라서 온 시각으로 안 고름)
    if (!was.size && performance.now() - openT < 3000) { again(); o.view()?.pals()?.again(); o.view()?.party()?.again(); return; }
    if (fresh.some((p) => p.id === o.view()?.pals()?.driver)) o.view().pals().again(); // 👥 먼저 와서 기다리던 운전자가 옴
    if (![...was].some((id) => id < me.id && known.has(id))) setTimeout(() => { const l = link && o.view()?.whereAll(me.id); if (l) link.send({ k: 'vs', l }); if (link) { o.view()?.snow()?.welcome(); o.view()?.puck()?.welcome(); o.view()?.train()?.welcome(); o.view()?.pals()?.welcome(); o.view()?.party()?.welcome(); } }, 400);
  }
  function onMsg(m) {
    const v = o.view(), p = people.find((q) => q.id === m.id);
    if (!v || !p) return;
    if (m.k === 'pk') { const age = clockOf(p.id)(m.t, performance.now(), 'pk'); if (age != null) v.puck()?.onMsg(p.id, m, age); return; } // 🏒 숨긴 사람이 친 퍽도 모두 같게
    if (o.hidden(p.id)) return;
    if (m.k === 'tr') { v.train()?.onMsg(p.id, m); return; } // 🚂 기차놀이
    if (m.k === 'sb') { const age = m.c != null || m.y != null ? 0 : clockOf(p.id)(m.t, performance.now(), 'sb'); if (age != null) v.fight()?.onMsg(p.id, m, age); return; } // ❄️ 눈싸움
    if (m.k === 'dc') { v.party()?.onMsg(p.id, m); return; } // 🕺 같이 춤추기
    if (m.k === 'w' || m.k === 'cr') v.party()?.moved(p.id);
    if (m.k === 'rd') { v.pals()?.onMsg(p.id, m); return; } // 👥 친구 차에 타고 내림
    if (m.k === 'w' || m.k === 'sk' || m.k === 'cr' || m.k === 'p') { v.train()?.moved(p.id); v.pals()?.moved(p.id); }
    if (m.k === 'w') { const a = cleanWalkMsg(m, FAR); if (a) v.walkOther('v:' + p.id, a.s, a.p, a.run); return; }
    if (m.k === 'sk') { const c = clockOf(p.id), b = cleanSkate(m), age = b && c(m.t, performance.now()); if (b && age != null) v.skateOther('v:' + p.id, b, age); return; } // ⛸️
    if (m.k === 'cr') { const b = cleanCar(m), age = b && clockOf(p.id)(m.t, performance.now()); if (b && age != null) v.carOther('v:' + p.id, b, age); return; } // 🚗
    if (m.k === 'cs') { v.standOther('v:' + p.id, cleanStand(m)); return; } // 🚗 길가에 세움
    if (m.k === 'p') { const a = cleanPos(m, FAR); if (a) v.moveOther('v:' + p.id, ...a); return; }
    if (m.k === 'vs' && Array.isArray(m.l)) {
      for (const e of m.l.slice(0, 40)) {
        if (!e || typeof e.i !== 'string' || !v.isFresh('v:' + e.i)) continue; // 아직 자리를 모르는 사람만
        const g = e.g && cleanSkate(e.g); if (g) { v.skateOther('v:' + e.i, g, 60); continue; }
        const q = e.q && cleanStand(e.q); if (q) v.standOther('v:' + e.i, q);
        const c = e.r && cleanCar(e.r); if (c) { v.carOther('v:' + e.i, c, 60); continue; }
        const w = Array.isArray(e.p) ? cleanWalkMsg(e, FAR) : null, a = w ? null : cleanPos(e, FAR);
        if (w) v.walkOther('v:' + e.i, w.s, w.p, w.run); else if (a) v.moveOther('v:' + e.i, ...a);
      }
      return;
    }
    if (m.k === 'sl') { v.sled()?.onMsg('v:' + p.id, m); return; }
    if (m.k === 'sm') { v.snow()?.onMsg('v:' + p.id, m); return; }
    if (m.k === 'pq') { if (Array.isArray(m.ids) && m.ids.includes(me.id)) { again(); v.train()?.again(); v.pals()?.again(); v.party()?.again(); } return; }
    const now = performance.now(), key = m.k + p.id;
    if (now - (got.get(key) ?? -9e9) < 1300) return;
    if (m.k === 'say') { got.set(key, now); o.onSay?.(p, m); return; }
    if (m.k === 'ch') { v.carHit(p.id, m); return; } // 💥 그 사람 차에 치임
    if (m.k === 'cj') { got.set(key, now - 300); v.jumpOther('v:' + p.id, m.d === 1 ? 1 : -1); return; } // 🛹 10강 점프 { d: 도는 쪽 } (한 사람이 1초에 한 번)
    if (m.k === 'hn') { got.set(key, now); v.hornOther('v:' + p.id); return; } // 📣 빵빵 (한 사람이 1.3초에 한 번)
    if (m.k === 'emo' && typeof m.e === 'string' && m.e.length <= 20 && emoteSlots(p.look).includes('emote_' + m.e)) { got.set(key, now); v.emote('v:' + p.id, m.e, true); }
  }
  const open = () => { if (link || dead) return; known = new Set(); openT = performance.now(); clocks.clear(); again(); o.view()?.snow()?.joined(); o.view()?.puck()?.joined(); o.view()?.train()?.joined(); o.view()?.pals()?.joined(); o.view()?.party()?.joined(); link = openHomeLink(null, o.me(), { onPeople, onMsg }, (a, b) => joinVillage(o.n, a, b)); };
  const shut = () => { if (!link) return; const L = link; link = null; L.leave(); setPeople([]); known = new Set(); };
  const onAct = () => { act = performance.now(); if (!link) open(); };
  const EV = ['pointerdown', 'keydown', 'wheel'];
  for (const e of EV) addEventListener(e, onAct, { passive: true, capture: true });
  const timer = setInterval(() => {
    const now = performance.now(), v = o.view();
    if (document.hidden) { if (!hideT) { const w = link && people.length && v?.walkInfo(); if (w?.skate) skater.halt(w.skate); if (w?.wire) driver.halt(w.wire); } hideT ||= now; if (now - hideT > HIDDEN) shut(); return; }
    if (hideT) { if (now - hideT > HIDDEN) act = now; hideT = 0; if (!link) open(); }
    if (v?.walkInfo().carried) act = now; // 👥 친구 차가 달리는 동안은 자리 비움 아님
    if (now - act > (v?.walkInfo().dance ? DANCE : IDLE) && !v?.walkInfo().moving && (!v?.walkInfo().ride || v.walkInfo().car)) { shut(); return; } // 🚗 차에 앉아만 있는 것은 자리 비움
    if (!v || !link || !people.length) { again(); return; } // 혼자면 안 보냄
    const w = v.walkInfo(); if (!w.skate) skater.reset(); if (!w.wire) driver.reset();
    if (w.wire) still = ''; else { const m = packStand(w.stand), key = w.stand ? JSON.stringify(m) : ''; if (key !== still) { still = key; put({ k: 'cs', ...m }); } } // 🚗 내린 차 (걷기 소식보다 먼저)
    if (w.wire) { walker.reset(); driver.tick(w.wire, people.length); } else if (w.skate) { walker.reset(); skater.tick(w.skate, people.length, v.iceOk); } else if (w.ride || w.train) walker.reset(); else walker.tick(w, v.walkAhead, now); // 🛷 썰매 타는 동안은 안 보냄 (sledRide.js가 똑같이 계산) · 🚂 기차 뒷사람도
    if (askT && now > askT) { // 아직 자리를 모르는 사람에게만 (두 번까지)
      const ids = people.filter((p) => v.isFresh('v:' + p.id)).map((p) => p.id).slice(0, 40);
      if (ids.length) link.send({ k: 'pq', ids });
      askT = ids.length && ++asked < 2 ? now + ASK * 2 : 0;
    }
  }, 80);
  open();
  return {
    send: (m) => { if (people.length) put(m); },
    get count() { return people.length; }, get people() { return people; }, lead: () => !people.some((p) => p.id < me.id), // 여럿 중 한 명만 답할 때
    get on() { return !!link; },
    close() { dead = true; clearInterval(timer); for (const e of EV) removeEventListener(e, onAct, { capture: true }); shut(); },
    idleNow() { act = -9e9; }, // 점검용
  };
}
