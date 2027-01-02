// 🏓 마을 탁구 쉼터에서 사람끼리 한 판 (docs/dev/village.md 31장)
//  자리·준비·방장·한 판 더 = 광장 탁구대 코드 그대로(ui/plaza.js, 탁구대 번호만 100 + 마을 번호) · 여기는 마을 쪽 일만:
//  걸어가서 서기 · 자리에서 벗어나면 내려오기 · 경기 시작/끝·관전 드나들기는 💡 불 꺼짐으로 마을 ↔ 경기장 (마을 화면은 치우지 않고 쉬게만 함 → 끝나면 바로 그 자리)
import { isVt, tName, vtOf } from '../../tableIds.js';
import { LIGHT_T } from '../../ui/lightsOut.js';
import { BUBBLE_IN, BUBBLE_OUT } from '../../arena-plaza.js';
import { PARK_SEATS, PARK_TABLE, SPOTS, parkAt, parkIn } from './map.js';

// h = { api(plazaApi), view(), out() → 마을에 나와 걸을 수 있나, inside() → 마을 화면이 살아 있나, n() 마을 번호, cover(), near(k) 단추 다시, isNear(), go() 마을 쉬기 시작, back() 마을 다시 켜기, done() 불이 다 켜짐 }
export function createShelterPlay(h) {
  const { api } = h;
  let playing = false, there = false, lostAt = 0, tickN = 0, panelHome = null;
  const mine = () => { const s = api.seat?.(); return s && isVt(s.t) ? s : null; };
  const table = () => (h.n() ? api.table(vtOf(h.n())) : null);

  // 탁구대 위 판·자리 칸 (광장과 같은 말)
  function look(st) {
    const kind = st.mode === '2v2' ? '2대2' : st.mode ? '1대1' : '모이는 중';
    if (st.busy) { const sc = st.busy.score || [0, 0]; return { seats: Array(4).fill('off'), lines: [`🏓 ${st.busy.mode === '2v2' ? '2대2' : '1대1'} 경기 중 ${sc[0]} : ${sc[1]}`, '👀 가까이 가면 관전'], color: '#ff5a5f' }; }
    const seats = st.seats.map((p) => (!p ? 'empty' : p.rdy ? 'ready' : 'taken'));
    if (st.soon || (st.mode && st.ready)) return { seats, lines: ['탁구 쉼터', '🏓 곧 시작해요!'], color: '#ffd23f' };
    if (!st.n) return { seats, lines: ['탁구 쉼터', '빈 탁구대 · 자리를 눌러 서요'], color: '#7ad35a' };
    return { seats, lines: [`탁구 쉼터 · ${kind}`, `${st.n}명 · 준비 ${st.nReady}/${st.n}`], color: '#ffd23f' };
  }
  // 다가가면 뜨는 단추 → { text, go } (go 없음 = 안내만) | null
  function info() {
    const st = table();
    if (!st || mine()) return null;
    if (st.busy) { const sc = st.busy.score || [0, 0]; return w ? { text: '👀 경기장으로 들어가는 중…' } : { text: `👀 경기 보기 ${sc[0]} : ${sc[1]}`, go: () => watch() }; }
    if (st.n >= 4) return { text: '🏓 자리가 다 찼어요' };
    return { text: st.n ? `🏓 같이 치기 (${st.n}명 기다리는 중)` : '🏓 탁구대에 서기', go: () => sit() };
  }
  // 자리에 서기: s = 누른 칸 (없으면 사람이 적은 쪽 가까운 칸)
  function sit(s = null) {
    const v = h.view(), n = h.n(), p = v?.myPos();
    if (!n || !p || !h.out() || api.busy?.()) return;
    h.plaza(); // 광장·경기장 준비가 안 됐으면 지금 (경기 시작 때 멈칫하지 않게)
    const had = mine()?.at;
    if (s == null) api.sitNear(vtOf(n), [p.x, p.z]); else api.sitAt(vtOf(n), s);
    const m = mine(); if (!m || m.at === had) return;
    there = false; lostAt = 0; v.toSeat(m.s); h.near();
  }
  function leave() { cut(); if (mine()) api.unseat(); there = false; } // 마을을 떠남 · 집으로 들어감
  // 자리 판(#pz-table)은 광장 것을 마을 화면으로 잠깐 옮겨 씀
  function panel(on) {
    const el = document.getElementById('pz-table'), box = h.cover()?.querySelector('.hm-tt');
    if (!el || !box) return;
    if (on && el.parentNode !== box) { panelHome ||= el.parentNode; box.appendChild(el); }
    else if (!on && panelHome && el.parentNode !== panelHome) panelHome.appendChild(el);
  }

  function tick() {
    if (playing) return;
    if (w) { watchTick(); return; }
    const m = mine(), v = h.view();
    if (m && (!h.inside() || m.t !== vtOf(h.n()))) { leave(); panel(false); return; }
    if (!h.inside()) { if (panelHome) panel(false); return; }
    if (api.room()?.inGame && m) { start(); return; }
    if (++tickN % 3) return; // 아래는 0.2초쯤마다
    const st = table(); if (!st) return;
    v.setShelter(look(st), st.seats.map((p) => p && !p.me && p.id)); // 선 사람은 탁구대를 봄
    panel(!!m);
    if (h.isNear()) h.near();
    if (!m) { nearBusy(st); return; }
    api.tableTick(); // 광장이 쉬는 동안에도 자리 판·준비·자리 비움·'나 아직 있어요'
    const p = v.myPos(), q = PARK_SEATS[m.s], d = Math.hypot(p.x - q[0], p.z - q[1]);
    if (d < 0.45) { there = true; lostAt = 0; } else if (there ? d > 0.7 : !p.moving) { lostAt ||= performance.now(); if (there || performance.now() - lostAt > 900) { api.unseat(); there = false; h.near(); } } else lostAt = 0; // 다른 데로 걸어감 = 내려오기
  }

  /* ── 💡 불 꺼짐 (cutscene.md 4-6장, ui/plazaBubble.js runDark): 마을 화면은 멈춘 채 어두워지고, 탁구대만 남았을 때 마을 덮개를 걷거나(경기장이 보임) 다시 덮음 */
  const body = document.body.classList, village = () => ({ cv: h.cover().querySelector('.hm-cv'), pts: h.view()?.tablePts() });
  let turn = 0, lastSide = -1;
  function start() { // 방장이 '시작'을 보냄 → 마을은 쉬고 경기장이 열림
    playing = true; const no = ++turn; lastSide = mine()?.s > 1 ? 1 : -1;
    h.go();
    api.dark({ enter: true, t: mine()?.t ?? 100, side: lastSide, crowd: true, other: village, swap: () => { if (no === turn) h.cover().classList.remove('on'); } });
  }
  // 경기 채널이 끝남 (ui/plaza.js가 자리·결과를 정리한 뒤): 어두워졌다가 마을로
  function end(r) {
    if (!isVt(r.pt) || !playing) return;
    const no = ++turn; blocked = r.code; // 방금 내가 하던 경기는 관전으로 안 붙음
    body.add('home-on', 'tt-back'); // 어두워지는 동안 광장이 나서지 않게
    api.dark({ enter: false, t: r.pt, side: lastSide, still: true, other: village,
      swap: () => { if (no !== turn) return; h.back(); panel(!!mine()); if (mine()) h.view().toSeat(mine().s, true); }, // 걸어가던 중에 시작했어도 끝나면 자리에
      done: () => { if (no !== turn) return; playing = false; there = !!mine(); h.done(); } });
  }

  /* ── 👀 관전 (2단계): 경기 중인 쉼터 탁구대에 6m 안으로 걸어오면 저절로 경기장으로, 8m 밖·벽·경기 끝이면 마을로 = 광장 거품 관전(ui/plazaBubble.js) 그대로
     붙는 동안(join)은 마을을 계속 보여 주며 뒤에서 경기장을 짓고, 다 되면 마을을 멈추고 불이 꺼지며 들어감 */
  let w = null, blocked = ''; // w = { t, code, phase: 'join' | 'in' | 'on' | 'out', at } · blocked = 나온 경기 (8m 밖으로 나갈 때까지 저절로 안 들어감)
  const from = () => { const p = h.view().myPos(); return Math.hypot(p.x - PARK_TABLE[0], p.z - PARK_TABLE[1]); };
  const here = () => { const p = h.view().myPos(); return parkIn(p.x, p.z); };
  const ROT = SPOTS.park.rot;
  function nearBusy(st) {
    const d = from();
    if (blocked && (d > BUBBLE_OUT || (st.busy && st.busy.code !== blocked))) blocked = '';
    if (st.busy && st.busy.code !== blocked && d < BUBBLE_IN - 0.2 && h.out() && h.onFoot()) join(st.busy);
  }
  function watch() { // [👀 경기 보기] · 사람 목록 [관전하기]
    const st = table(); if (!st?.busy || w || playing || mine() || !h.out() || !h.onFoot()) return;
    blocked = '';
    if (from() < BUBBLE_IN - 0.2) join(st.busy); else h.view().walkTo(...parkAt(0, 2.6));
  }
  function join(r) {
    if (h.plaza()) return; // 집에서 시작한 날 처음: 짓고 나면 다시 불림 (tick)
    w = { t: r.pt, code: r.code, phase: 'join', at: performance.now() };
    api.watchOn(r.pt, here(), h.view().camYaw() - ROT);
    body.add('tt-join'); h.near();
  }
  function watchTick() {
    const b = api.bub;
    if (w.phase === 'join') {
      const old = performance.now() - w.at;
      if (!h.out() || !h.onFoot() || from() > BUBBLE_OUT) { cut(); return; }
      if ((b.phase === 'off' && old > 1500) || b.phase === 'out' || old > 12000) { blocked = w.code; cut(); return; } // 못 붙음 · 그사이 끝남
      if (b.phase === 'inside') open();
      return;
    }
    if (w.phase === 'on' && (b.phase === 'out' || b.phase === 'off')) shut();
  }
  function open() {
    const me = w; me.phase = 'in';
    api.watchOn(w.t, here(), h.view().camYaw() - ROT); // 붙는 동안 걸은 만큼
    h.look();
    api.dark({ enter: true, t: w.t, T: LIGHT_T.watch, other: village, swap: () => { if (w === me) h.cover().classList.remove('on'); }, done: () => { if (w === me) me.phase = 'on'; } });
  }
  function shut() {
    const me = w, { p, yaw } = api.watchAt(); me.phase = 'out'; blocked = me.code;
    body.add('tt-back');
    api.dark({ enter: false, t: me.t, still: true, other: village, T: LIGHT_T.watch,
      swap: () => { if (w !== me) return; h.cover().classList.add('on'); h.view().start(); h.view().putAt(parkAt(...p), yaw + ROT); api.watchOff(); }, // 걸어 나온 그 자리로
      done: () => { if (w !== me) return; w = null; h.seen(); } });
  }
  function cut() { // 문 없이 바로 (빠른 매치가 잡힘 · 붙다가 멀어짐)
    if (!w) return;
    const opened = w.phase !== 'join'; w = null; api.watchOff(); body.remove('tt-join');
    if (opened) h.seen();
  }
  setInterval(tick, 70);
  return { info, sit, watch, cut, leave, end, get playing() { return playing || !!w; }, get joining() { return !!w && w.phase !== 'on'; }, get watch_() { return w; }, name: tName };
}
