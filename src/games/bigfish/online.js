// 🌐 대어잡이 온라인 (bigfish.md 8-5, 사용자 확정 12/5): 방 코드 4자리로 2~3명이 한 배에
//  - 통신 = Supabase Realtime 채널 하나만 (사용자 확정 12/5: WebRTC·TURN 안 씀 — 탁구처럼 0.01초를 다투지 않아서). 한 판 소식 수백 개
//    채널 이름 = 배마다 따로 pingpong-bigfish-XXXX (테스트 배포 pingpong-test-bigfish-XXXX). Supabase 설정이 없으면 같은 브라우저 탭끼리(BroadcastChannel)
//  - 선장(방장) = 가장 먼저 탄 사람. 판 도중엔 '지금 같이 하는 사람(h)' 중에서만 — 선장이 빠지면 남은 사람 중 가장 먼저 탄 사람이 이어받음
//  - 자리: 배 위 자리 0·1·2 (선장 = 1, 타는 순서대로 0 → 2). 화면은 누구나 내 칸 = 가운데 (game.js toL/toG). 판 도중엔 나가도 자리를 지켜 둠
//  - 시계: 서버 시계 (account.js syncServerClock — 3~5번 재서 가장 빠른 답, 사용자 12/5). 서버 설정이 없으면 PC 시계(같은 컴퓨터 탭끼리라 같음)
//  - 판 도중 빠짐·다시 타기 (사용자 확정 12/7, bigfish.md 8-5 '빠짐·다시 타기') — 자리 상태 h 사람 · e 빈칸(놓침) · b 사장님 · w 다시 타려고 기다림:
//    · 창 닫음·튕김(명단에서 사라짐 · 6초 동안 소식 없음) → 선장이 '박 N부터 그 자리는 사장님(b)'
//    · 탭 숨김 → 접속은 그대로(살아 있음 소식도 계속), 본인이 '박 N부터 그 자리는 빈칸(e)' → 돌아오면 저절로 다시 타기
//    · 다시 타기(탭으로 돌아옴 · 새로고침 뒤 '다시 타시겠어요?') → 선장이 '다음 막부터 사람(h)' → 그 막이 시작될 때 선장이 판 상태를 보내 줌(resume)
//    · 바뀜은 모두 '자리 g · 상태 · 몇 막 몇 박부터'(seat) 하나로 → 모든 PC가 같은 박부터
import { joinRoom, makeCode, normalizeCode, ONLINE, IS_TEST } from '../../net.js';
import { srvNow, syncServerClock, srvClockReady } from '../../account.js';

const nowS = () => performance.now() / 1000;
const SEAT_ORDER = [1, 0, 2];
const START_LEAD = 3; // 출항 신호 뒤 몇 초 뒤에 시작 (모두 소식을 받을 시간, 메모 12/5)
const HB = 2, SILENT = 6; // 살아 있음 소식(초) · 이만큼 아무 소식이 없으면 사장님으로 (사용자 12/7: 6초 그대로)
const HIDE_GRACE = 2; // 숨김이 이만큼(초) 이어져야 '탭을 떠남' (창 크기 바꿀 때 잠깐 숨김 → 내 칸 빠지던 버그, 12/13)
const ASK_EVERY = 2, ASK_MAX = 8; // 다시 타기: 2초마다 선장에게 물음 · 8번(16초) 답이 없으면 포기
export const GAME_MSGS = new Set(['res', 'skip', 'tutGo', 'cineEnd', 'vote', 'decide', 'pose', 'snap', 'ctr', 'grp', 'cheer', 'chk', 'mash', 'mashEnd']); // game.js recv로 넘기는 소식 (mash·mashEnd = 💪 끌어올려 연타, 12/8)

// on = { lobby(state) 대기실 다시 그리기, start(m) 출항, msg(m) 게임 소식, seat(g, st, from) 자리 상태 바뀜, busy() 이미 출항한 배, error(text), toLobby(),
//        beatFor(g) 그 자리를 바꿀 박, rejoinKey() 다시 타는 사람이 들어올 막(없으면 null = 곧 끝), selfOut() 내가 탭을 숨김,
//        waiting() 다시 타기 받아 줌(다음 막부터), resume(m) 판 상태 받음 → 이어서, over(text, lobby) 다시 탈 판이 없음 }
export function createOnline(on) {
  let seatT = null, hbT = null, askT = null, link = null, code = '', members = [], seats = {}, hostId = null, playing = false, synced = !ONLINE, lastSent = 0;
  let st = {}; // 판 도중 사람(id)마다 상태 h · e · b · w
  let solo = false; // 🎣 혼자 출항하기 (연습): 선장 = 늘 나, 탭을 숨겨도 자리 그대로(받아 줄 선장이 없어서), 다시 타기 없음
  let lastStart = null; // 출항 소식 (다시 타는 사람에게 그대로 넘겨 줌)
  const seen = new Map(); // id → 마지막으로 소식이 온 때
  const me = { id: Math.random().toString(36).slice(2, 10), nick: '', at: 0, look: null, title: '' }; // look = 옷장 꾸미기(몸·머리·얼굴·악세사리 id), title = 칭호 글자 — 대기실·배 위 이름표에
  const isHost = () => hostId === me.id;
  const send = (m) => { if (!link) return; lastSent = nowS(); link.send({ ...m, src: me.id }); }; // src = 보낸 사람 (from은 '몇 막 몇 박부터'에 씀)
  const off = () => srvNow() / 1000 - nowS(); // 내 시계 → 함께 쓰는 시계(서버 시각, 초)
  const shared = (t) => t + off();
  const local = (t) => t - off();
  const idOf = (g) => Object.keys(seats).find((id) => seats[id] === g);
  const seatedHumans = () => members.filter((m) => seats[m.id] != null).map((m) => seats[m.id]).sort();
  const state = () => ({ code, members, seats, hostId, me: me.id, mySeat: seats[me.id], isHost: isHost(), playing, online: ONLINE, synced });
  const byAt = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);

  function pickHost() {
    const live = members.filter((m) => !playing || (seats[m.id] != null && (st[m.id] ?? 'h') === 'h'));
    if (playing && live.some((m) => m.id === hostId)) return; // 판 도중엔 선장이 있으면 그대로 (왔다 갔다 하지 않게)
    hostId = [...live].sort(byAt)[0]?.id ?? null; // 판 도중 같이 하는 사람이 없으면 선장 없음
  }
  // 자리 g의 상태를 바꿈 (모두에게 알리고 나도 바로) — from = { k: 막 번호, b: 박 } (없으면 game.js가 정함)
  function setSeat(g, s, from = on.beatFor(g)) {
    const id = idOf(g); if (id == null) return;
    send({ k: 'seat', g, st: s, from });
    applySeat(g, s, from);
  }
  function applySeat(g, s, from) {
    const id = idOf(g); if (id == null) return;
    st[id] = s === 'h' ? 'w' : s; // 'h'는 그 막이 시작돼 본인이 '들어왔어요'(in)를 보낼 때까지 기다림
    pickHost();
    on.seat(g, s, from);
  }
  // 선장: 자리 나눠 주기 — 대기실 = 나간 사람 자리는 비움, 새로 온 사람은 1 → 0 → 2 중 빈자리 · 판 도중 = 자리는 지켜 둠(다시 탈 수 있게), 처음 보는 사람은 못 탐
  function assignSeats() {
    const ids = new Set(members.map((m) => m.id));
    if (playing) {
      for (const m of members) if (seats[m.id] == null) send({ k: 'busy', to: m.id });
      for (const [id, g] of Object.entries(seats)) if (!ids.has(id) && st[id] !== 'b') setSeat(g, 'b'); // 창 닫음·튕김 → 사장님
      return;
    }
    const next = {};
    for (const [id, s] of Object.entries(seats)) if (ids.has(id)) next[id] = s;
    for (const m of [...members].sort(byAt)) {
      if (next[m.id] != null) continue;
      const free = SEAT_ORDER.find((s) => !Object.values(next).includes(s));
      if (free == null) { send({ k: 'full', to: m.id }); continue; }
      next[m.id] = free;
    }
    seats = next;
    send({ k: 'seats', seats, host: hostId, playing });
  }
  function onMembers(list) {
    if (solo && playing) return;
    members = list.filter((m) => m.id);
    pickHost();
    if (isHost()) assignSeats();
    on.lobby(state());
  }
  function onMsg(m) {
    if (m.src) seen.set(m.src, nowS());
    if (m.to && m.to !== me.id) return;
    switch (m.k) {
      case 'hb': return;
      case 'seats': if (!playing && (m.host === hostId || !isHost())) { seats = m.seats; on.lobby(state()); } return;
      case 'busy': on.busy('이미 출항한 배예요. 다음 판에 타요!'); leave(); return;
      case 'full': on.busy('배가 꽉 찼어요 (3명).'); leave(); return;
      case 'start': // 자리표도 같이 (대기실 자리 소식을 놓쳤어도)
        lastStart = m; playing = true; solo = !!m.solo; if (m.seatMap) seats = m.seatMap; if (m.host) hostId = m.host;
        st = {}; for (const id of Object.keys(seats)) st[id] = 'h';
        lastTick = nowS();
        for (const x of members) seen.set(x.id, lastTick);
        on.start(m); return;
      case 'lobby': stopAsk(); playing = false; st = {}; pickHost(); on.toLobby(); return;
      case 'seat': if (playing) applySeat(m.g, m.st, m.from); return;
      case 'in': if (playing && seats[m.src] != null) { st[m.src] = 'h'; pickHost(); } return; // 다시 탄 사람이 그 막부터 같이 함
      // 다시 타기 (선장만 답함): 판 도중이고 자리가 있으면 '다음 막부터 사람' · 곧 끝나면 over · 대기실이면 그냥 대기실로
      case 'rejoin': {
        if (!isHost()) return;
        if (!playing) { send({ k: 'over', to: m.src, lobby: 1 }); return; }
        const g = seats[m.src]; if (g == null) { send({ k: 'busy', to: m.src }); return; }
        if (st[m.src] === 'w') { send({ k: 'wait', to: m.src }); return; } // 이미 받아 줌 (답을 놓쳐서 또 물음)
        const k = on.rejoinKey();
        if (k == null) { send({ k: 'over', to: m.src }); return; }
        if (st[m.src] === 'h') setSeat(g, 'b'); // 아주 빨리 다시 들어와 아직 사장님으로 바뀌기 전이면 지금 막은 사장님으로
        setSeat(g, 'h', { k, b: -1e9 }); send({ k: 'wait', to: m.src });
        return;
      }
      case 'wait': stopAsk(); playing = true; st[me.id] = 'w'; on.waiting(); return;
      case 'resume': // 판 상태를 받음 → 그 막부터 같이
        stopAsk(); lastStart = m.start; playing = true; seats = m.start.seatMap || seats; st = { ...m.st, [me.id]: 'h' }; hostId = m.host;
        lastTick = nowS();
        for (const x of members) seen.set(x.id, lastTick);
        send({ k: 'in' }); on.resume(m); return;
      case 'over': stopAsk(); if (m.lobby) { on.over('', true); on.lobby(state()); } else { on.over('이 판은 곧 끝나서 다시 탈 수 없어요. 다음 판에 같이 해요!'); leave(); } return;
      default: if (GAME_MSGS.has(m.k)) on.msg(m);
    }
  }
  // 2초마다: 살아 있음 소식(다른 소식을 안 보냈을 때만, 탭을 숨겨도 계속) · 선장 = 소식이 끊긴 사람 찾기 · 다음 선장 = 선장 소식이 끊겼는지
  let lastTick = 0;
  function tick() {
    if (!playing || !link) return;
    const now = nowS();
    // 내 탭이 멈췄다 깨어난 거면(3D 준비·저사양 PC 등) 그동안 못 받은 소식으로 멀쩡한 남을 사장님으로 바꾸지 않는다 (net.js joinLocal과 같음)
    if (lastTick && now - lastTick > HB * 2) for (const id of seen.keys()) seen.set(id, now);
    lastTick = now;
    if (now - lastSent >= HB - 0.1) send({ k: 'hb' });
    if (document.hidden || (st[me.id] ?? 'h') !== 'h') return;
    const silent = (id) => id !== me.id && now - (seen.get(id) ?? now) > SILENT;
    if (isHost()) {
      for (const [id, g] of Object.entries(seats)) if (st[id] !== 'b' && silent(id)) setSeat(g, 'b');
    } else if (hostId && silent(hostId)) {
      const next = members.filter((m) => m.id !== hostId && st[m.id] === 'h').sort(byAt)[0];
      if (next?.id === me.id) { const g = seats[hostId]; hostId = me.id; if (g != null) setSeat(g, 'b'); } // 선장 소식이 끊김 → 내가 이어받음
    }
  }
  // 탭을 숨기면 '빈칸(놓침)' — 접속은 그대로 · 돌아오면 저절로 다시 타기 (다음 막부터)
  //  12/13 버그: 크롬·엣지는 창 크기를 바꾸거나(최대화·스냅) 다른 창이 잠깐 덮일 때 '숨김'을 아주 잠깐 알려 줌 → 그때마다 내 칸이 빠져
  //  다음 막까지 클릭·스페이스가 안 먹었음. 그래서 HIDE_GRACE초 넘게 계속 숨어 있을 때만 빈칸으로
  let hideT = 0;
  function onVisible() {
    if (solo) return;
    if (document.hidden) {
      clearTimeout(hideT);
      hideT = setTimeout(() => {
        hideT = 0;
        if (!document.hidden || !playing || !link || seats[me.id] == null) return;
        if ((st[me.id] ?? 'h') !== 'h') return;
        setSeat(seats[me.id], 'e');
        on.selfOut();
      }, HIDE_GRACE * 1000);
      return;
    }
    clearTimeout(hideT); hideT = 0;
    if (!playing || !link || seats[me.id] == null) return;
    if (st[me.id] === 'e' || st[me.id] === 'b') ask();
  }
  document.addEventListener('visibilitychange', onVisible);
  // 다시 타기를 선장에게 물음 (답 = wait · resume · over · busy) — 2초마다, 16초 넘으면 포기
  function ask() {
    stopAsk(); let n = 0;
    const go = () => { if (++n > ASK_MAX) { stopAsk(); on.over('배를 찾지 못했어요. 이미 돌아온 배일 수 있어요.'); leave(); return; } send({ k: 'rejoin' }); };
    askT = setInterval(go, ASK_EVERY * 1000); go();
  }
  function stopAsk() { clearInterval(askT); askT = null; }
  // join: id = 다시 타기(새로고침 전의 나) — 그 id로 들어가 선장에게 다시 타기를 물음
  function join(c, nick, extra = {}, rejoinId = null) {
    leave();
    code = normalizeCode(c); me.nick = nick || '선원'; me.at = Date.now(); me.look = extra.look || null; me.title = extra.title || '';
    if (rejoinId) me.id = rejoinId;
    seats = {}; members = []; hostId = null; playing = false; solo = false; st = {}; seen.clear();
    synced = !ONLINE || srvClockReady();
    if (!synced) syncServerClock().finally(() => { synced = true; on.lobby(state()); }); // 서버 시계를 못 재면 PC 시계로라도
    link = joinRoom(code, { ...me }, { onMsg, onMembers, onStatus: (s, text) => { if (s === 'error') on.error(text || '연결이 안 돼요'); } }, { channel: (IS_TEST ? 'pingpong-test-bigfish-' : 'pingpong-bigfish-') + code });
    clearInterval(seatT); seatT = setInterval(() => { if (isHost() && !playing && link) send({ k: 'seats', seats, host: hostId, playing }); }, 2000); // 대기실: 자리 소식을 2초마다 (놓친 사람 위해)
    clearInterval(hbT); hbT = setInterval(tick, HB * 1000);
    if (rejoinId) ask();
    on.lobby(state());
  }
  function leave() { stopAsk(); clearInterval(seatT); clearInterval(hbT); link?.leave(); link = null; code = ''; members = []; seats = {}; hostId = null; playing = false; solo = false; st = {}; }
  // 선장: 출항 (사람 2명 이상 · 혼자는 extra.solo = 🎣 혼자 출항하기 (연습)일 때만). 3초 뒤 시작 (모두 받을 시간)
  function start(extra) {
    const hs = seatedHumans();
    if (!isHost() || hs.length < (extra?.solo ? 1 : 2)) return false;
    const names = {}, crew = {}; for (const m of members) if (seats[m.id] != null) { names[seats[m.id]] = m.nick; crew[seats[m.id]] = { look: m.look || null, title: String(m.title || '').slice(0, 40) }; }
    const msg = { k: 'start', seats: hs, seatMap: seats, host: hostId, names, crew, at: shared(nowS() + START_LEAD), ...extra };
    send(msg); onMsg({ ...msg, src: me.id }); return true;
  }
  // 선장: 판이 끝나 대기실로 (같은 배로 다시)
  function toLobby() { if (isHost()) send({ k: 'lobby' }); onMsg({ k: 'lobby' }); }
  // 선장: 다시 타는 사람(자리 g)의 막이 시작됨 → 판 상태(game)를 보내 줌 · 그 전에 판이 끝나면 over
  function resumeTo(g, game) { const id = idOf(g); if (id) send({ k: 'resume', to: id, start: lastStart, st, host: hostId, game }); }
  function overTo(g) { const id = idOf(g); if (id && st[id] === 'w') send({ k: 'over', to: id }); }
  return {
    join, leave, start, toLobby, send, shared, local, isHost, state, resumeTo, overTo,
    create: (nick, extra) => join(makeCode(), nick, extra),
    get code() { return code; }, get id() { return me.id; }, get mySeat() { return seats[me.id]; }, get playing() { return playing; },
    get out() { return playing && (st[me.id] ?? 'h') !== 'h'; }, // 나는 지금 판에 없음 (탭 숨김 · 다시 타기 기다림)
  };
}
