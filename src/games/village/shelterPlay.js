// 🏓 마을 탁구 쉼터에서 사람끼리 한 판 (docs/dev/village.md 31장)
//  자리·준비·방장·한 판 더 = 광장 탁구대 코드 그대로(ui/plaza.js, 탁구대 번호만 100 + 마을 번호) · 여기는 마을 쪽 일만:
//  걸어가서 서기 · 자리에서 벗어나면 내려오기 · 경기 시작/끝에 불꽃 고리로 마을 ↔ 경기장 (마을 화면은 치우지 않고 쉬게만 함 → 끝나면 바로 그 자리)
import { isVt, tName, vtOf } from '../../tableIds.js';
import { BUBBLE_IN, BUBBLE_OUT } from '../../arena-plaza.js';
import { PARK_SEATS, PARK_TABLE, SPOTS, parkAt, parkIn } from './map.js';

const RING_IN = 1500, RING_OUT = 1300; // ms
// h = { api(plazaApi), view(), out() → 마을에 나와 걸을 수 있나, inside() → 마을 화면이 살아 있나, n() 마을 번호, cover(), near(k) 단추 다시, isNear(), sound(), go() 마을 쉬기 시작, back() 마을 다시 켜기, done() 고리가 다 걷힘 }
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

  /* ── 불꽃 고리: 탁구대에서 퍼지며 한쪽 화면이 열리거나(way 1) 덮임(way -1) */
  function ring(way, ms) {
    const el = h.cover(); let cx = 0, cy = 0, R = 0;
    const aim = () => { [cx, cy] = h.view()?.tableXY() || [innerWidth / 2, innerHeight / 2]; R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 60; band.style.left = `${cx}px`; band.style.top = `${cy}px`; };
    let band = document.querySelector('.tt-ring'); band?.remove();
    band = document.createElement('div'); band.className = 'tt-ring'; document.body.appendChild(band); aim();
    const put = (r) => {
      const at = `circle at ${cx}px ${cy}px`, m = way > 0 ? `radial-gradient(${at}, transparent ${r}px, #000 ${r + 3}px)` : `radial-gradient(${at}, #000 ${r}px, transparent ${r + 3}px)`;
      el.style.webkitMaskImage = m; el.style.maskImage = m; band.style.width = band.style.height = `${r * 2}px`;
    };
    put(0); h.sound?.();
    return new Promise((done) => {
      let k = 0, last = 0, wait = way < 0 ? 3 : 0, t0 = performance.now(); // 마을이 다시 덮일 땐 몇 장 그린 뒤 (탁구대 자리를 새 카메라로)
      const step = (t) => {
        if (wait) { if (!--wait) { aim(); put(0); t0 = performance.now(); } requestAnimationFrame(step); return; }
 // 멈칫해도 건너뛰지 않게 조금씩, 늦어도 두 배 시간 안에 끝 (광장 물결과 같은 규칙)
        k = Math.min(1, Math.max(k + Math.min(50, last ? t - last : 16) / ms, (performance.now() - t0) / (ms * 2))); last = t;
        put(R * k * k * (3 - 2 * k));
        if (k < 1) { requestAnimationFrame(step); return; }
        band.remove(); done();
      };
      requestAnimationFrame(step);
    }).then(() => { if (way < 0) el.style.webkitMaskImage = el.style.maskImage = ''; });
  }
  let turn = 0;
  function start() { // 방장이 '시작'을 보냄 → 마을은 쉬고 경기장이 열림
    playing = true; const no = ++turn;
    h.go();
    ring(1, RING_IN).then(() => { if (no !== turn) return; h.cover().classList.remove('on'); h.cover().style.webkitMaskImage = h.cover().style.maskImage = ''; });
  }
  // 경기 채널이 끝남 (ui/plaza.js가 자리·결과를 정리한 뒤): 마을이 고리로 다시 덮임
  function end(r) {
    if (!isVt(r.pt) || !playing) return;
    const no = ++turn; blocked = r.code; // 방금 내가 하던 경기는 관전으로 안 붙음
    h.back(); panel(!!mine()); if (mine()) h.view().toSeat(mine().s, true); // 걸어가던 중에 시작했어도 끝나면 자리에
    ring(-1, RING_OUT).then(() => { if (no !== turn) return; playing = false; there = !!mine(); h.done(); });
  }

  /* ── 👀 관전 (2단계): 경기 중인 쉼터 탁구대에 6m 안으로 걸어오면 저절로 경기장으로, 8m 밖·벽·경기 끝이면 마을로 = 광장 거품 관전(ui/plazaBubble.js) 그대로
     붙는 동안(join)은 마을을 계속 보여 주며 뒤에서 경기장을 짓고, 다 되면 마을을 멈추고 고리로 엶 */
  let w = null, blocked = ''; // w = { t, code, phase: 'join' | 'in' | 'on' | 'out', at } · blocked = 나온 경기 (8m 밖으로 나갈 때까지 저절로 안 들어감)
  const from = () => { const p = h.view().myPos(); return Math.hypot(p.x - PARK_TABLE[0], p.z - PARK_TABLE[1]); };
  const here = () => { const p = h.view().myPos(); return parkIn(p.x, p.z); };
  const body = document.body.classList, ROT = SPOTS.park.rot;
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
    let n = 4; const go = () => { if (w !== me) return; if (--n) { requestAnimationFrame(go); return; } // 막 뒤에서 몇 장 먼저 그림
      ring(1, RING_IN).then(() => { if (w !== me) return; me.phase = 'on'; const c = h.cover(); c.classList.remove('on'); c.style.webkitMaskImage = c.style.maskImage = ''; }); };
    requestAnimationFrame(go);
  }
  function shut() {
    const me = w, { p, yaw } = api.watchAt(); me.phase = 'out'; blocked = me.code;
    const c = h.cover(); c.style.webkitMaskImage = c.style.maskImage = 'linear-gradient(transparent, transparent)';
    body.add('tt-back'); c.classList.add('on'); h.view().start(); h.view().putAt(parkAt(...p), yaw + ROT); // 걸어 나온 그 자리로
    ring(-1, RING_OUT).then(() => { if (w !== me) return; api.watchOff(); w = null; h.seen(); });
  }
  function cut() { // 고리 없이 바로 (빠른 매치가 잡힘 · 붙다가 멀어짐)
    if (!w) return;
    const opened = w.phase !== 'join'; w = null; api.watchOff(); body.remove('tt-join');
    if (opened) { document.querySelector('.tt-ring')?.remove(); const c = h.cover(); c.style.webkitMaskImage = c.style.maskImage = ''; h.seen(); }
  }
  setInterval(tick, 70);
  return { info, sit, watch, cut, leave, end, get playing() { return playing || !!w; }, get joining() { return !!w && w.phase !== 'on'; }, get watch_() { return w; }, name: tName };
}
