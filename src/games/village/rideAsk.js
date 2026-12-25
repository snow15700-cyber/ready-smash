// 🚗 광장에서 같이 출발하기 (docs/dev/village.md 26-13의 4-2): 섬 전시대에서 [겨울 마을 출발]을 누르면 6m 안의 사람에게 '○○의 차를 탈까요?'를 묻고, 운전자가 [출발]을 누를 때까지 기다렸다가 탄 사람과 함께 떠남
//  광장 채널 메시지 'ride': 운전자 { a:'ask', to:[id…], c: 차, l:[[탄 사람, 자리]…] }(처음 · 탄 사람이 바뀔 때 · 늦게 온 사람 · BEAT마다) → 받은 사람 { a:'y' 탐 | 'n' 거절 | 'o' 내림, to: 운전자 }
//   → 운전자 { a:'go', to, l, n: 마을 번호, c } · { a:'x', to } 그만둠. 누가 탔는지는 운전자의 l이 기준(남은 자리 = 차 자리 − l)
import { HOME_CAR } from '../home/homeCars.js';
import { cleanAsk } from './carLink.js';
import { playUI } from '../../audio.js';
import { QUIET_PC as QUIET } from '../../quietTag.js';
import { noIcon } from '../../ui/nearPin.js';

export const ASK_R = 6, KEEP_R = 7; // 묻는 거리 m · 이만큼 멀어지면 상자가 닫히고 저절로 내림
const DROP_R = 7.5, BEAT = 5000, LOST = 14000, AGAIN = 6000; // 운전자가 명단에서 빼는 거리 m · 다시 알리는 틈 · 소식이 끊긴 것으로 치는 때 · 거절한 뒤 같은 사람이 다시 물을 수 있는 때 ms

/* o = { myId(), person(id) → {nick}|null, near(r) → r m 안의 사람들 [{id, nick}], close(r)(내가 차고 r m 안인가), seats(차) → 친구 자리 수, send(m), can()(지금 탈 수 있나), stay()(운전자가 아직 차고 앞인가), say(글), esc(글), onGo({ driver, c, n, seat, l }) } */
export function createRideAsk(o) {
  let el = null, html = '', mine = null, got = null, T = 0; const last = new Map(), refused = new Map(); // mine = 내가 기다리는 중 { c, seats, ok, beat, ans: Map(id → ''|'y'|'n'), nick, at } · got = 받은 물음 { from, c, l, want(타겠다고 함), beat }
  const now = () => performance.now();
  function show(h, click) {
    if (!el) { el = document.createElement('div'); el.className = 'pz-pop pz-invite pz-ride hidden'; const a = document.getElementById('pz-invite'); if (a) a.after(el); else document.body.append(el); el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { playUI('click'); el.on?.(b.dataset.r); } }); }
    el.on = click; if (html !== h) el.innerHTML = html = h; el.classList.remove('hidden');
  }
  const hide = () => { html = ''; if (el) { el.classList.add('hidden'); el.innerHTML = ''; } };
  const run = () => { clearInterval(T); T = setInterval(tick, 200); tick(); }, idle = () => { if (!mine && !got) { clearInterval(T); hide(); } };
  const carLine = (c, free) => `<p class="pzr-car">차량 : <b>${o.esc((HOME_CAR[c] || HOME_CAR.roadster).name)}</b> · ${o.seats(c) + 1}인용 <span class="${free ? '' : 'full'}">(남은자리 ${free}/${o.seats(c)})</span></p>`;

  /* 운전자 */
  const riders = () => [...mine.ans].filter(([, v]) => v === 'y').sort((a, b) => mine.at.get(a[0]) - mine.at.get(b[0])).map(([i], k) => [i, k + 1]); // 먼저 탄 차례
  const asked = () => [...mine.ans].filter(([, v]) => v !== 'n').map(([i]) => i);
  function tell(to = asked()) { if (to.length) o.send({ k: 'ride', a: 'ask', to, c: mine.c, l: riders() }); }
  function tellAll() { mine.beat = now(); tell(); }
  function watch() { // 늦게 온 사람에게 묻고, 멀리 간 사람은 뺌 (탄 사람이 가면 자리가 빔 · 거절한 사람도 멀리 갔다 다시 오면 다시 물음)
    const keep = new Set(o.near(DROP_R).map((p) => p.id)), fresh = []; let left = false;
    for (const [i, v] of mine.ans) if (!keep.has(i)) { mine.ans.delete(i); left ||= v === 'y'; }
    for (const p of o.near(ASK_R)) if (!mine.ans.has(p.id) && mine.ans.size < 24) { mine.ans.set(p.id, ''); mine.nick.set(p.id, p.nick); fresh.push(p.id); }
    if (left || now() - mine.beat > BEAT) tellAll(); else tell(fresh);
  }
  function finish(go) {
    const q = mine; if (!q) return; const l = riders(), to = asked(); mine = null; idle();
    if (!go && to.length) o.send({ k: 'ride', a: 'x', to });
    q.ok(go ? { l, asked: to } : null);
  }

  /* 받은 사람 */
  const answer = (a) => o.send({ k: 'ride', a, to: got.from });
  function shut(why) { const g = got; if (!g) return; if (g.want) { answer('o'); if (why) o.say(why); } got = null; idle(); } // 상자를 닫음 (타고 있었으면 내림)
  function press(r) {
    if (!got) return;
    if (r === 'n') { answer('n'); refused.set(got.from, now()); got = null; idle(); return; }
    got.want = r === 'y'; answer(r); if (r === 'o') got.l = got.l.filter((e) => e[0] !== o.myId()); tick();
  }

  function tick() {
    if (mine) {
      if (!o.stay()) { finish(false); return; }
      watch();
      const chips = [...mine.ans].map(([i, v]) => `<span class="${v}">${QUIET() ? `${o.esc(mine.nick.get(i))} ${v === 'y' ? '탔어요' : v === 'n' ? '다음에' : '고민 중'}` : `${v === 'y' ? '✅' : v === 'n' ? '🙏' : '💭'} ${o.esc(mine.nick.get(i))}`}</span>`).join('') || '<span>근처에 사람이 없어요</span>';
      show(`<p>${noIcon('🚗 ')}같이 탈 사람을 기다려요</p>${carLine(mine.c, mine.seats - riders().length)}<p class="pzr-who">${chips}</p><div><button type="button" class="big" data-r="go">${noIcon('🚗 출발')}</button><button type="button" class="small" data-r="x">그만두기</button></div>`, (r) => finish(r === 'go'));
    } else if (got) {
      const p = o.person(got.from), me = o.myId();
      if (!p || now() - got.beat > LOST) { shut('🚗 차가 떠나지 않았어요'); return; }
      if (!o.can()) { shut(); return; }
      if (!o.close(KEEP_R)) { shut('🚗 전시대에서 멀어져서 차에서 내렸어요'); return; }
      const free = Math.max(0, o.seats(got.c) - got.l.filter((e) => e[0] !== me).length - (got.want ? 1 : 0)), n = `<b>${o.esc(p.nick || '친구')}</b>`;
      if (got.want) show(`<p>${noIcon('✅ ')}${n}의 차에 탔어요! 출발을 기다려요</p>${carLine(got.c, free)}<div><button type="button" class="small" data-r="o">${noIcon('🚪 내리기')}</button></div>`, press);
      else show(`<p>${noIcon('🚗 ')}${n}의 차를 탈까요?</p>${carLine(got.c, free)}<div><button type="button" class="big" data-r="y"${free ? '' : ' disabled'}>${free ? noIcon('🚗 탈래요') : '자리가 꽉 찼어요'}</button><button type="button" class="small" data-r="n">${noIcon('🙏 다음에')}</button></div>`, press);
    } else idle();
  }
  function onAsk(m, id) {
    if (mine || (got && got.from !== id)) return;
    if (!got) {
      if (!o.can() || !o.close(KEEP_R) || now() - (refused.get(id) ?? -9e9) < AGAIN) return;
      got = { from: id, want: false }; if (now() - (last.get(id) ?? -9e9) > AGAIN) playUI('turn');
    }
    last.set(id, now()); Object.assign(got, { c: m.c, l: m.l, beat: now() });
    const inCar = m.l.some((e) => e[0] === o.myId());
    if (got.want && !inCar) { if (m.l.length >= o.seats(m.c)) { got.want = false; o.say('🚗 자리가 꽉 차서 못 탔어요'); } else answer('y'); } // 'y'가 아직 안 닿음 → 한 번 더
    else if (!got.want && inCar) answer('o');
    run();
  }
  function onAnswer(a, id) {
    if (!mine?.ans.has(id)) return; const was = mine.ans.get(id);
    if (a === 'y') {
      if (was === 'y') return;
      if (riders().length >= mine.seats) { tell([id]); return; } // 꽉 참 → 그 사람에게 알려 줌
      mine.ans.set(id, 'y'); mine.at.set(id, now()); playUI('turn');
    } else mine.ans.set(id, a === 'n' ? 'n' : '');
    if ((was === 'y') !== (a === 'y')) tellAll(); // 탄 사람이 바뀜 → 모두의 남은 자리
    tick();
  }
  return {
    // 운전자: 기다림 → [출발] { l: [[id, 자리]…], asked: 소식을 기다리는 사람들 } | null(그만둠) · 근처에 아무도 없으면 바로
    gather(c) {
      if (mine) { finish(true); return Promise.resolve(null); } // 또 고름 = [출발]
      shut(); if (!o.near(ASK_R).length) return Promise.resolve({ l: [], asked: [] });
      return new Promise((ok) => { mine = { c, seats: o.seats(c), ok, beat: now(), ans: new Map(), nick: new Map(), at: new Map() }; run(); }); // 처음 묻기 = 첫 watch()
    },
    // 탄 사람들에게 출발 (나머지 화면은 상자가 닫힘)
    go(l, to, c, n, lk = 0) { if (to.length) o.send({ k: 'ride', a: 'go', to, l, c, n, ...(lk ? { lk } : null) }); }, // lk = 강화한 모습
    onMsg(raw, from) {
      const m = from && cleanAsk(raw, (c) => Object.hasOwn(HOME_CAR, c)), me = o.myId(); if (!m || !m.to.includes(me)) return;
      if (m.a === 'ask') { onAsk(m, from.id); return; }
      if (m.a === 'y' || m.a === 'n' || m.a === 'o') { onAnswer(m.a, from.id); return; }
      if (got?.from !== from.id) return;
      const want = got.want; got = null; idle(); if (!want) return;
      const e = m.a === 'go' && m.l.find((q) => q[0] === me);
      if (e) o.onGo({ driver: from.id, c: m.c, lk: m.lk, n: m.n, seat: e[1], l: m.l }); else o.say(m.a !== 'go' ? '🚗 운전자가 출발을 그만뒀어요' : m.l.length >= o.seats(m.c) ? '🚗 자리가 꽉 차서 못 탔어요' : '🚗 차가 먼저 출발했어요');
    },
    cancel() { if (mine) finish(false); shut(); }, get asking() { return !!mine; }, get waiting() { return !!got?.want; },
  };
}
