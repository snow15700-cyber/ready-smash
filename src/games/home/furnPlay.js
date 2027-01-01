// 🧸 만지면 반응하는 가구 (docs/dev/furniture-use.md 4단계): 낮은 둥근 탁자 = 머그잔 마시기 · 벽 선반 = 스노볼 흔들기 · 서랍장·옷걸이 = 옷장 열기(집주인만) · 전자시계 = '5분만 더' (npc.md 12장)
//  TV는 켜고 끄는 가구라 homeLight.js가 맡음
import { holdFood } from '../props/models.js';

const ACTS = { coffeeTable: { a: 'mug', r: 0.95, y: 0.75 }, wallShelf: { a: 'snow', r: 1, y: 0.25 }, drawers: { a: 'dress', r: 0.85, y: 1.05 }, coatRack: { a: 'dress', r: 0.8, y: 1.3 },
  clockMask: { a: 'clock', r: 0.9, y: 0.45 }, clockBag: { a: 'clock', r: 0.9, y: 0.5 }, clockWood: { a: 'clock', r: 0.9, y: 0.45 },
  mirrorBall: { a: 'clock', r: 1.1, y: 1.7, text: '미러볼 켜기' }, penguinRack: { a: 'clock', r: 0.95, y: 1.15, text: '건드려 보기' }, miniSnowman: { a: 'clock', r: 0.9, y: 0.65, text: '콕 찌르기' }, hideBucket: { a: 'clock', r: 0.9, y: 0.6, text: '들춰 보기' },
  fishBucket: { a: 'clock', r: 0.9, y: 0.6, text: '들여다보기' }, catTower: { a: 'clock', r: 0.9, y: 0.95, text: '방울 건드리기' }, silverDish: { a: 'clock', r: 0.9, y: 0.5, text: '뚜껑 열기' },
  breadOven: { a: 'clock', r: 0.9, y: 0.65, text: '오븐 열기' }, starLamp: { a: 'clock', r: 0.9, y: 0.65, text: '밤하늘 켜기' }, starScope: { a: 'clock', r: 0.95, y: 1.2, text: '들여다보기' } }; // a: 'clock' = 이웃의 가구 (누르면 userData.tap)
const TEXT = { mug: '마시기', down: '내려놓기', snow: '스노볼 흔들기', dress: '옷 갈아입기', clock: '시계 누르기' };
const keyOf = (it) => `${it.f}:${Math.round(it.x * 4)}:${Math.round(it.z * 4)}`;
const LIFE = 30; // 한 잔(초, models.js EAT.life)
// 받은 것 확인: 'mug' { f, n 든 지 ms } (f '' = 내려놓음) · 'snow'·'clock' { f } → 다듬은 것 | null
export function cleanPlay(m) {
  if (m?.k === 'mug' && m.f === '') return { a: 'mug', f: '' };
  const f = (m?.k === 'mug' ? /^coffeeTable:-?\d{1,2}:-?\d{1,2}$/ : m?.k === 'clock' ? /^(?:clock(?:Mask|Bag|Wood)|mirrorBall|penguinRack|miniSnowman|hideBucket|fishBucket|catTower|silverDish|breadOven|starLamp|starScope):-?\d{1,2}:-?\d{1,2}$/ : /^wallShelf:-?\d{1,2}:-?\d{1,2}$/).exec(typeof m?.f === 'string' ? m.f : '')?.[0];
  return f ? { a: m.k, f, n: Number.isFinite(m.n) ? Math.min(LIFE * 1000, Math.max(0, m.n)) : 0 } : null;
}
/* o: { deco, st, me(캐릭터), seen(a, b), seated(), standUp(), walkTo(x, z), dress(누름) | null, onMsg(글), onAct(), send(k, m) } */
export function createPlay(o) {
  const { deco, st } = o, held = new Map(); // held: 'me' | id → { c, key, h, t0 }
  let at = null, go = null;
  const find = (key) => deco.items.find((it) => it.obj && keyOf(it) === key);
  const act = (it) => { const P = ACTS[it?.f]; return P && (P.a !== 'dress' || o.dress) ? P : null; };
  // 가구 앞 자리 (벽 선반은 벽에 붙어 있으니 조금 앞)
  const spot = (it) => { const p = it.obj.position, k = it.f === 'wallShelf' ? 0.35 : 0, a = it.obj.rotation.y; return [p.x + Math.sin(a) * k, p.z + Math.cos(a) * k]; };
  const far = (it) => { const [x, z] = spot(it); return Math.hypot(st.x - x, st.z - z); };
  const taker = (key) => { for (const [id, q] of held) if (q.key === key) return id; return null; };
  function hold(id, c, key, age = 0) { put(id); const now = performance.now() / 1000; held.set(id, { c, key, t0: now - age, h: holdFood(c, 'mug', 'A', now - age) }); }
  function put(id) { const q = held.get(id); if (!q) return false; held.delete(id); q.h.drop(); return true; }
  function down() { go = null; if (put('me')) o.send?.('mug', { f: '' }); }
  function shake(key) { const it = find(key); return !!it?.obj.userData.shake?.(); }
  function press(key) { const it = find(key), f = it?.obj.userData.tap; if (!f) return false; if (it.f === 'mirrorBall') { it.obj.rotation.y = 0; it.obj.userData.box = o.boxAt?.(it.obj.position) || null; } f(); return true; } // 🪩 빛 점이 그 방 벽까지
  function take(key) { const who = taker(key); if (who) { if (who !== 'me') o.onMsg('친구가 마시고 있어요'); return; } hold('me', o.me, key); o.onAct(); o.send?.('mug', { f: key, n: 0 }); }
  function use(it) {
    const a = act(it).a, key = keyOf(it);
    if (a === 'dress') { o.dress(); return; }
    if (a === 'snow') { if (shake(key)) { o.onAct(); o.send?.('snow', { f: key }); } return; }
    if (a === 'clock') { if (press(key)) { o.onAct(); o.send?.('clock', { f: key }); } return; }
    if (held.get('me')?.key === key) { down(); o.onAct(); return; }
    if (taker(key) || far(it) < (o.seated() ? 1.9 : 1.15)) { take(key); return; } // 앉은 채로도 손이 닿으면
    if (o.seated()) o.standUp();
    o.walkTo(...spot(it)); go = key;
  }
  return {
    tap(it) { if (!act(it)) return false; go = null; use(it); return true; },
    // 가까운 것 → { key: 'pl:…', d } | null
    near() {
      at = null; let d = 9;
      for (const it of deco.items) { const P = act(it); if (!P || !it.obj) continue; const q = far(it); if (q < P.r && q < d && !(P.a === 'mug' && ![null, 'me'].includes(taker(keyOf(it)))) && o.seen([st.x, st.z], spot(it))) { d = q; at = it; } }
      return at && { key: `pl:${this.kind()}:${keyOf(at)}`, d };
    },
    kind() { const a = at && act(at)?.a; return a === 'mug' && held.get('me')?.key === keyOf(at) ? 'down' : a; },
    text() { return (at && ACTS[at.f].text) || TEXT[this.kind()] || ''; },
    act() { if (at && deco.items.includes(at)) use(at); },
    pin() { const [x, z] = at?.obj ? spot(at) : []; return at?.obj ? [x, at.obj.position.y + ACTS[at.f].y, z] : null; },
    down,
    // 친구
    other(id, c, m) { if (m.a === 'snow') shake(m.f); else if (m.a === 'clock') press(m.f); else if (!m.f) put(id); else if (held.get(id)?.key !== m.f) hold(id, c, m.f, m.n / 1000); },
    forget: put,
    wire() { const q = held.get('me'); return q ? { f: q.key, n: Math.round((performance.now() / 1000 - q.t0) * 1000) } : null; },
    // 매 프레임, 캐릭터 자세를 다 정한 뒤. here = 집 안에서 자유롭게 다니는 중
    tick(now, here) {
      if (!here) down();
      if (go && !st.path.length) { const it = find(go); go = null; if (it && far(it) < 1.4) take(keyOf(it)); }
      for (const [id, q] of held) {
        const other = q.c.hands?.holding !== q.h.root && now - q.t0 < LIFE; // 손이 다른 일(폰·쓰다듬기)을 시작함
        if (other || q.c.hands?.busy || now - q.t0 > LIFE + 0.5 || !find(q.key)) { if (id === 'me') down(); else put(id); continue; } // 다 마시면 잔은 탁자로
        q.h.tick(now);
      }
      for (const it of deco.items) if (it.obj?.userData.mug) it.obj.userData.mug.visible = !taker(keyOf(it));
    },
    dispose() { o.send = null; for (const id of [...held.keys()]) put(id); },
    debug: () => ({ held: [...held].map(([id, q]) => [id, q.key]), go }),
  };
}
