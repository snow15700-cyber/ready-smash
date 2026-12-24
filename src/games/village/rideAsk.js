// 🚗 광장에서 같이 출발하기 (docs/dev/village.md 26-13의 4-2): 섬 차고를 누르면 6m 안의 사람에게 '같이 탈래요?'를 10초 묻고, 탄다고 한 사람과 함께 떠남
//  광장 채널 메시지 'ride': 운전자 { a:'ask', to:[id…], c: 차 } → 받은 사람 { a:'y'|'n', to: 운전자 } → 운전자 { a:'go', to:[탄다고 한 사람], l:[[id, 자리]…], n: 마을 번호, c: 차 } · { a:'x', to:[…] } 그만둠
import { HOME_CAR } from '../home/homeCars.js';
import { cleanAsk } from './carLink.js';
import { playUI } from '../../audio.js';

export const ASK_R = 6, ASK_T = 10; // 묻는 거리 m · 기다리는 초
const GRACE = 5, AGAIN = 6000; // 답한 뒤 출발 소식을 더 기다리는 초 · 같은 사람이 다시 물을 수 있는 때 ms

/* o = { myId(), person(id) → {nick}|null, near() → 묻을 사람들 [{id, nick}], send(m), can()(지금 탈 수 있나), stay()(운전자가 아직 차고 앞인가), say(글), esc(글), onGo({ driver, c, n, seat, l }) } */
export function createRideAsk(o) {
  let el = null, mine = null, got = null, T = 0; const last = new Map(); // mine = 내가 묻는 중 · got = 받은 물음 { from, c, yes, end }
  const now = () => performance.now();
  function show(html, click) {
    if (!el) { el = document.createElement('div'); el.className = 'pz-pop pz-invite pz-ride hidden'; const a = document.getElementById('pz-invite'); if (a) a.after(el); else document.body.append(el); el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { playUI('click'); el.on?.(b.dataset.r); } }); }
    el.on = click; if (el.innerHTML !== html) el.innerHTML = html; el.classList.remove('hidden');
  }
  const hide = () => { el?.classList.add('hidden'); if (el) el.innerHTML = ''; };
  const run = () => { clearInterval(T); T = setInterval(tick, 200); tick(); }, idle = () => { if (!mine && !got) { clearInterval(T); hide(); } };
  function tick() {
    if (mine) {
      const left = Math.ceil((mine.end - now()) / 1000), done = [...mine.ans.values()].every(Boolean);
      if (!o.stay()) { finish(null); return; }
      if (left <= 0 || done || [...mine.ans.values()].filter((v) => v === 'y').length >= mine.seats) { finish('go'); return; }
      show(`<p>🚗 같이 갈 사람을 기다려요 <b class="pzr-n">${left}</b></p><p class="pzr-who">${[...mine.ans].map(([i, v]) => `<span class="${v || ''}">${v === 'y' ? '✅' : v === 'n' ? '🙏' : '💭'} ${o.esc(mine.nick.get(i))}</span>`).join('')}</p><div><button type="button" class="big" data-r="go">🚗 바로 출발</button><button type="button" class="small" data-r="x">그만두기</button></div>`, (r) => finish(r === 'go' ? 'go' : null));
    } else if (got) {
      const left = Math.ceil((got.end - now()) / 1000), n = o.esc(o.person(got.from)?.nick || '친구');
      if (left <= 0 || !o.person(got.from) || !o.can()) { if (got.yes && left <= 0) o.say('🚗 차가 떠나지 않았어요'); else if (got.yes) o.send({ k: 'ride', a: 'n', to: got.from }); got = null; idle(); return; }
      if (got.yes) show(`<p>🚗 <b>${n}</b>님 차에 탈 준비 완료! 곧 출발해요</p><div><button type="button" class="small" data-r="n">안 탈래요</button></div>`, no);
      else show(`<p>🚗 <b>${n}</b>님 차 같이 탈래요? <b class="pzr-n">${left}</b></p><div><button type="button" class="big" data-r="y">🚗 탈래요</button><button type="button" class="small" data-r="n">🙏 다음에</button></div>`, (r) => (r === 'y' ? yes() : no()));
    } else idle();
  }
  function yes() { if (!got) return; got.yes = true; got.end += GRACE * 1000; o.send({ k: 'ride', a: 'y', to: got.from }); tick(); }
  function no() { if (!got) return; o.send({ k: 'ride', a: 'n', to: got.from }); got = null; idle(); }
  function finish(why) {
    const q = mine; if (!q) return; mine = null; idle();
    const l = why ? [...q.ans].filter(([, v]) => v === 'y').sort((a, b) => q.at.get(a[0]) - q.at.get(b[0])).slice(0, q.seats).map(([i], k) => [i, k + 1]) : null;
    if (!l) o.send({ k: 'ride', a: 'x', to: [...q.ans.keys()] });
    q.ok(l && { l, asked: [...q.ans].filter(([, v]) => v !== 'n').map(([i]) => i) });
  }
  return {
    // 운전자: 물어봄 → { l: [[id, 자리]…](먼저 답한 차례), asked: 소식을 기다리는 사람들 } | null(그만둠) · 근처에 아무도 없으면 바로
    gather(c, seats) {
      if (mine) { finish('go'); return Promise.resolve(null); } // 차고를 또 누름 = 바로 출발
      const L = o.near().slice(0, 12); if (!L.length) return Promise.resolve({ l: [], asked: [] });
      if (got) { if (got.yes) o.send({ k: 'ride', a: 'n', to: got.from }); got = null; }
      return new Promise((ok) => { mine = { seats, ok, end: now() + ASK_T * 1000, ans: new Map(L.map((p) => [p.id, ''])), nick: new Map(L.map((p) => [p.id, p.nick])), at: new Map() }; o.send({ k: 'ride', a: 'ask', to: L.map((p) => p.id), c }); run(); });
    },
    // 탄다고 한 사람들에게 출발 (못 탄 사람은 l에 없음 → 그 화면이 알려 줌)
    go(l, asked, c, n) { if (asked.length) o.send({ k: 'ride', a: 'go', to: asked, l, c, n }); },
    onMsg(raw, from) {
      const m = from && cleanAsk(raw, (c) => Object.hasOwn(HOME_CAR, c)), me = o.myId(); if (!m || !m.to.includes(me)) return;
      if (m.a === 'ask') { if (mine || got || !o.can() || now() - (last.get(from.id) ?? -9e9) < AGAIN) return; last.set(from.id, now()); got = { from: from.id, c: m.c, yes: false, end: now() + ASK_T * 1000 }; playUI('turn'); run(); return; }
      if (m.a === 'y' || m.a === 'n') { if (mine?.ans.has(from.id)) { mine.ans.set(from.id, m.a); if (m.a === 'y') { mine.at.set(from.id, now()); playUI('turn'); } tick(); } return; }
      if (got?.from !== from.id) return;
      const yes = got.yes; got = null; idle(); if (!yes) return;
      const e = m.a === 'go' && m.l.find((q) => q[0] === me);
      if (e) o.onGo({ driver: from.id, c: m.c, n: m.n, seat: e[1], l: m.l }); else o.say(m.a === 'go' ? '🚗 자리가 꽉 차서 못 탔어요' : '🚗 운전자가 출발을 그만뒀어요');
    },
    cancel() { if (mine) finish(null); if (got) no(); }, get asking() { return !!mine; }, get waiting() { return !!got?.yes; },
  };
}
