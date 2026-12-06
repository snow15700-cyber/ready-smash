// 🌐 대어잡이 온라인 (bigfish.md 8-5, 사용자 확정 12/5): 방 코드 4자리로 2~3명이 한 배에
//  - 통신 = Supabase Realtime 채널 하나만 (사용자 확정 12/5: WebRTC·TURN 안 씀 — 탁구처럼 0.01초를 다투지 않아서). 한 판 소식 수백 개
//    채널 이름 = 배마다 따로 pingpong-bigfish-XXXX (테스트 배포 pingpong-test-bigfish-XXXX). Supabase 설정이 없으면 같은 브라우저 탭끼리(BroadcastChannel)
//  - 선장(방장) = 가장 먼저 탄 사람. 선장이 나가거나 자리를 비우면 남은 사람 중 가장 먼저 탄 사람이 이어받음 (판 도중엔 선장이 있으면 그대로)
//  - 자리: 배 위 자리 0·1·2 (선장 = 1, 타는 순서대로 0 → 2). 화면은 누구나 내 칸 = 가운데 (game.js toL/toG)
//  - 시계: 서버 시계 (account.js syncServerClock — 3~5번 재서 가장 빠른 답, 사용자 12/5). 서버 설정이 없으면 PC 시계(같은 컴퓨터 탭끼리라 같음)
//  - 판 도중 누가 빠지면(창 닫음 · 탭 숨김 · 소식이 6초 끊김): '박 N부터 그 자리는 사장님' → 모든 PC가 같은 박부터. 돌아오면 다시 '박 N부터 사람'
import { joinRoom, makeCode, normalizeCode, ONLINE, IS_TEST } from '../../net.js';
import { srvNow, syncServerClock, srvClockReady } from '../../account.js';

const nowS = () => performance.now() / 1000;
const SEAT_ORDER = [1, 0, 2];
const START_LEAD = 3; // 출항 신호 뒤 몇 초 뒤에 시작 (모두 소식을 받을 시간, 메모 12/5)
const HB = 2, SILENT = 6; // 살아 있음 소식(초) · 이만큼 아무 소식이 없으면 자리 비움으로
export const GAME_MSGS = new Set(['res', 'skip', 'tutGo', 'cineEnd', 'vote', 'decide', 'pose', 'snap', 'ctr', 'chk']); // game.js recv로 넘기는 소식

// on = { lobby(state) 대기실 다시 그리기, start(m) 출항, msg(m) 게임 소식, humans(seats, from) 사람 바뀜, busy() 이미 출항한 배, error(text), beatNow(), toLobby() }
export function createOnline(on) {
  let seatT = null, hbT = null, link = null, code = '', members = [], seats = {}, hostId = null, playing = false, synced = !ONLINE, lastSent = 0;
  let away = new Set(); // 판 도중 자리를 비운 사람(id) — 그 자리는 사장님이
  const seen = new Map(); // id → 마지막으로 소식이 온 때
  const me = { id: Math.random().toString(36).slice(2, 10), nick: '', at: 0, look: null, title: '' }; // look = 옷장 꾸미기(몸·머리·얼굴 id), title = 칭호 글자 — 대기실·배 위 이름표에
  const isHost = () => hostId === me.id;
  const send = (m) => { if (!link) return; lastSent = nowS(); link.send({ ...m, src: me.id }); }; // src = 보낸 사람 (from은 '몇 막부터'·'몇 박부터'에 씀)
  const off = () => srvNow() / 1000 - nowS(); // 내 시계 → 함께 쓰는 시계(서버 시각, 초)
  const shared = (t) => t + off();
  const local = (t) => t - off();
  const humanSeats = () => members.filter((m) => !away.has(m.id)).map((m) => seats[m.id]).filter((s) => s != null).sort();
  const state = () => ({ code, members, seats, hostId, me: me.id, mySeat: seats[me.id], isHost: isHost(), playing, online: ONLINE, synced });

  function pickHost() {
    const live = members.filter((m) => !away.has(m.id));
    if (playing && live.some((m) => m.id === hostId)) return false; // 판 도중엔 선장이 있으면 그대로 (왔다 갔다 하지 않게)
    const sorted = [...(live.length ? live : members)].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    const h = sorted[0]?.id ?? null, changed = h !== hostId;
    hostId = h;
    return changed;
  }
  // 사람 칸이 바뀐 걸 모두에게 (선장만): from = 순서표에 넣을 박
  function announce(from = on.beatNow?.() ?? 0) {
    const m = { k: 'humans', seats: humanSeats(), away: [...away], from };
    send(m); on.humans(m.seats, from);
  }
  // 선장: 자리 나눠 주기 (나간 사람 자리는 비움, 새로 온 사람은 1 → 0 → 2 중 빈자리)
  function assignSeats() {
    const ids = new Set(members.map((m) => m.id)), next = {};
    for (const [id, s] of Object.entries(seats)) if (ids.has(id)) next[id] = s;
    for (const m of [...members].sort((a, b) => a.at - b.at)) {
      if (next[m.id] != null) continue;
      const free = SEAT_ORDER.find((s) => !Object.values(next).includes(s));
      if (free == null) { if (!playing) send({ k: 'full', to: m.id }); continue; }
      if (playing) { send({ k: 'busy', to: m.id }); continue; } // 판 도중엔 못 탐
      next[m.id] = free;
    }
    const gone = Object.keys(seats).filter((id) => !ids.has(id));
    seats = next;
    for (const id of gone) away.delete(id);
    send({ k: 'seats', seats, host: hostId, playing });
    if (playing && gone.length) announce();
  }
  function onMembers(list) {
    members = list.filter((m) => m.id);
    const wasHost = isHost();
    pickHost();
    if (isHost()) assignSeats();
    if (isHost() && !wasHost && playing) announce(); // 선장이 나가서 내가 이어받음 → 사람 칸을 다시 알림
    on.lobby(state());
  }
  function onMsg(m) {
    if (m.src) seen.set(m.src, nowS());
    if (m.to && m.to !== me.id) return;
    switch (m.k) {
      case 'hb': return;
      case 'seats': if (m.host === hostId || !isHost()) { seats = m.seats; on.lobby(state()); } return;
      case 'busy': on.busy('이미 출항한 배예요. 다음 판에 타요!'); leave(); return;
      case 'full': on.busy('배가 꽉 찼어요 (3명).'); leave(); return;
      case 'start': playing = true; away = new Set(); for (const x of members) seen.set(x.id, nowS()); if (m.seatMap) seats = m.seatMap; if (m.host) hostId = m.host; on.start(m); return; // 자리표도 같이 (대기실 자리 소식을 놓쳤어도)
      case 'lobby': playing = false; away = new Set(); on.toLobby(); return;
      case 'humans': away = new Set(m.away || []); pickHost(); on.humans(m.seats, m.from); return;
      // 자리 비움(탭 숨김): 보낸 사람이 정한 박부터 사장님 — 모두 같은 박
      case 'away': if (playing && seats[m.src] != null && !away.has(m.src)) { away.add(m.src); pickHost(); on.humans(humanSeats(), m.at); } return;
      // 돌아옴: 선장이 '박 N부터 다시 사람'을 알림
      case 'back': if (playing && isHost() && away.has(m.src)) { away.delete(m.src); announce(); } return;
      default: if (GAME_MSGS.has(m.k)) on.msg(m);
    }
  }
  // 판 도중 2초마다: 살아 있음 소식(다른 소식을 안 보냈을 때만) · 선장 = 소식이 끊긴 사람 찾기 · 다음 선장 = 선장 소식이 끊겼는지
  function tick() {
    if (!playing || !link) return;
    const now = nowS();
    if (!document.hidden && now - lastSent >= HB - 0.1) send({ k: 'hb' });
    if (document.hidden) return;
    const silent = (id) => id !== me.id && now - (seen.get(id) ?? now) > SILENT;
    if (isHost()) {
      const quiet = members.filter((m) => seats[m.id] != null && !away.has(m.id) && silent(m.id));
      if (quiet.length) { for (const m of quiet) away.add(m.id); announce(); }
    } else if (hostId && silent(hostId) && !away.has(hostId)) {
      const next = members.filter((m) => m.id !== hostId && !away.has(m.id)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))[0];
      if (next?.id === me.id) { away.add(hostId); pickHost(); announce(); } // 선장 소식이 끊김 → 내가 이어받음
    }
  }
  // 탭을 숨기면 '자리 비움'(박 N부터 사장님) · 돌아오면 '돌아옴' (선장이 박을 정함)
  function onVisible() {
    if (!playing || !link || seats[me.id] == null) return;
    if (document.hidden) {
      if (away.has(me.id)) return;
      const from = on.beatNow?.() ?? 0;
      away.add(me.id); send({ k: 'away', at: from });
      pickHost(); on.humans(humanSeats(), from);
    } else if (away.has(me.id)) {
      for (const id of members.map((m) => m.id)) seen.set(id, nowS()); // 숨어 있던 동안은 셈 안 함
      if (isHost()) { away.delete(me.id); announce(); } else send({ k: 'back' });
    }
  }
  document.addEventListener('visibilitychange', onVisible);
  function join(c, nick, extra = {}) {
    leave();
    code = normalizeCode(c); me.nick = nick || '선원'; me.at = Date.now(); me.look = extra.look || null; me.title = extra.title || '';
    seats = {}; members = []; hostId = null; playing = false; away = new Set(); seen.clear();
    synced = !ONLINE || srvClockReady();
    if (!synced) syncServerClock().finally(() => { synced = true; on.lobby(state()); }); // 서버 시계를 못 재면 PC 시계로라도
    link = joinRoom(code, { ...me }, { onMsg, onMembers, onStatus: (st, text) => { if (st === 'error') on.error(text || '연결이 안 돼요'); } }, { channel: (IS_TEST ? 'pingpong-test-bigfish-' : 'pingpong-bigfish-') + code });
    clearInterval(seatT); seatT = setInterval(() => { if (isHost() && !playing && link) send({ k: 'seats', seats, host: hostId, playing }); }, 2000); // 대기실: 자리 소식을 2초마다 (놓친 사람 위해)
    clearInterval(hbT); hbT = setInterval(tick, HB * 1000);
    on.lobby(state());
  }
  function leave() { clearInterval(seatT); clearInterval(hbT); link?.leave(); link = null; code = ''; members = []; seats = {}; hostId = null; playing = false; away = new Set(); }
  // 선장: 출항 (사람 2명 이상, 사용자 확정 — 혼자는 못 탐). 3초 뒤 시작 (모두 받을 시간)
  function start(extra) {
    if (!isHost() || humanSeats().length < 2) return false;
    const names = {}, crew = {}; for (const m of members) if (seats[m.id] != null) { names[seats[m.id]] = m.nick; crew[seats[m.id]] = { look: m.look || null, title: String(m.title || '').slice(0, 40) }; }
    const msg = { k: 'start', seats: humanSeats(), seatMap: seats, host: hostId, names, crew, at: shared(nowS() + START_LEAD), ...extra };
    playing = true; away = new Set(); for (const m of members) seen.set(m.id, nowS());
    send(msg); on.start(msg); return true;
  }
  // 선장: 판이 끝나 대기실로 (같은 배로 다시)
  function toLobby() { if (isHost()) send({ k: 'lobby' }); playing = false; away = new Set(); pickHost(); on.toLobby(); }
  return { join, leave, start, toLobby, send, shared, local, isHost, state, create: (nick, extra) => join(makeCode(), nick, extra), get code() { return code; }, get mySeat() { return seats[me.id]; }, get playing() { return playing; }, get away() { return away.has(me.id); } };
}
