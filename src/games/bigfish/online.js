// 🌐 대어잡이 온라인 (bigfish.md 8-5, 사용자 확정 12/5): 방 코드 4자리로 2~3명이 한 배에
//  - 통신 = 탁구와 같은 net.js joinRoom (Supabase Realtime + 선수끼리 WebRTC·서울 TURN). Supabase 설정이 없으면 같은 브라우저 탭끼리(BroadcastChannel)
//  - 채널 이름 = 탁구 방과 섞이지 않게 'bf' + 코드 (pingpong-room-bfXXXX, 테스트 배포는 pingpong-test-room-bfXXXX)
//  - 선장(방장) = 가장 먼저 탄 사람. 선장이 나가면 남은 사람 중 가장 먼저 탄 사람이 이어받음
//  - 자리: 배 위 자리 0·1·2 (선장 = 1, 타는 순서대로 0 → 2). 화면은 누구나 내 칸 = 가운데 (game.js toL/toG)
//  - 시계: 선장 시계를 '함께 쓰는 시계'로 — 대기실에서 핑 몇 번으로 차이를 잼 (게임 중 선장이 바뀌어도 그 시계 그대로)
//  - 판 도중 누가 나가면: 선장이 '그 자리는 사장님이' + 순서표에 넣을 박을 알림 → 모든 PC가 같은 박부터
import { joinRoom, makeCode, normalizeCode, ONLINE } from '../../net.js';

const nowS = () => performance.now() / 1000;
const SEAT_ORDER = [1, 0, 2];
export const GAME_MSGS = new Set(['res', 'skip', 'tutGo', 'cineEnd', 'vote', 'decide', 'pose', 'snap']); // game.js recv로 넘기는 소식

// on = { lobby(state) 대기실 다시 그리기, start(m) 출항, msg(m) 게임 소식, humans(seats, from) 사람 바뀜, busy() 이미 출항한 배, error(text) }
export function createOnline(on) {
  let seatT = null, link = null, code = '', members = [], seats = {}, hostId = null, off = 0, best = Infinity, playing = false, pingT = null, joinedAt = 0;
  const me = { id: Math.random().toString(36).slice(2, 10), nick: '', at: 0 };
  const isHost = () => hostId === me.id;
  const send = (m) => link?.send(m);
  const shared = (t) => t + off; // 내 시계 → 함께 쓰는 시계
  const local = (t) => t - off;
  const humanSeats = () => members.map((m) => seats[m.id]).filter((s) => s != null);
  const state = () => ({ code, members, seats, hostId, me: me.id, mySeat: seats[me.id], isHost: isHost(), playing, online: ONLINE, synced: isHost() || best < Infinity });

  function pickHost() {
    const sorted = [...members].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    const h = sorted[0]?.id ?? null;
    const changed = h !== hostId; hostId = h;
    if (changed && !isHost() && !playing) { best = Infinity; startPing(); } // 대기실에서 선장이 바뀌면 시계 다시 맞춤
    if (changed && isHost() && !playing) { off = 0; best = 0; }
    return changed;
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
    send({ k: 'seats', seats, host: hostId, playing });
    if (playing && gone.length) { const from = on.beatNow?.() ?? 0; send({ k: 'humans', seats: humanSeats(), from }); on.humans(humanSeats(), from); }
  }
  function onMembers(list) {
    members = list.filter((m) => m.id);
    pickHost();
    if (isHost()) assignSeats();
    else if (playing) { // 선장이 아닌데 사람이 줄었음 → 선장 소식을 기다림 (선장이 나갔으면 pickHost로 내가 선장이 될 수도)
    }
    on.lobby(state());
  }
  function onMsg(m) {
    if (m.to && m.to !== me.id) return;
    switch (m.k) {
      case 'seats': if (m.host === hostId || !isHost()) { seats = m.seats; on.lobby(state()); } return;
      case 'ping': if (isHost()) send({ k: 'pong', to: m.id, t: m.t, th: nowS() }); return;
      case 'pong': { const now = nowS(), rtt = now - m.t; if (rtt < best) { best = rtt; off = m.th + rtt / 2 - now; on.lobby(state()); } return; }
      case 'busy': on.busy('이미 출항한 배예요. 다음 판에 타요!'); leave(); return;
      case 'full': on.busy('배가 꽉 찼어요 (3명).'); leave(); return;
      case 'start': playing = true; if (m.seatMap) seats = m.seatMap; on.start(m); return; // 자리표도 같이 (대기실 자리 소식을 놓쳤어도)
      case 'lobby': playing = false; on.toLobby(); return;
      case 'humans': on.humans(m.seats, m.from); return;
      default: if (GAME_MSGS.has(m.k)) on.msg(m);
    }
  }
  function startPing() {
    clearInterval(pingT); let n = 0;
    pingT = setInterval(() => { if (isHost() || ++n > 8) return clearInterval(pingT); send({ k: 'ping', id: me.id, t: nowS() }); }, 250);
  }
  function join(c, nick) {
    leave();
    code = normalizeCode(c); me.nick = nick || '선원'; joinedAt = Date.now(); me.at = joinedAt;
    seats = {}; members = []; hostId = null; off = 0; best = Infinity; playing = false;
    link = joinRoom('bf' + code, { ...me }, { onMsg, onMembers, onStatus: (st, text) => { if (st === 'error') on.error(text || '연결이 안 돼요'); } }, { rtc: true });
    startPing();
    clearInterval(seatT); seatT = setInterval(() => { if (isHost() && !playing && link) send({ k: 'seats', seats, host: hostId, playing }); }, 2000); // 대기실: 자리 소식을 2초마다 (놓친 사람 위해)
    on.lobby(state());
  }
  function leave() { clearInterval(pingT); clearInterval(seatT); link?.leave(); link = null; code = ''; members = []; seats = {}; hostId = null; playing = false; }
  // 선장: 출항 (사람 2명 이상, 사용자 확정 — 혼자는 못 탐)
  function start(extra) {
    if (!isHost() || humanSeats().length < 2) return false;
    const names = {}; for (const m of members) if (seats[m.id] != null) names[seats[m.id]] = m.nick;
    const msg = { k: 'start', seats: humanSeats(), seatMap: seats, names, at: shared(nowS() + 0.4), ...extra };
    playing = true; send(msg); on.start(msg); return true;
  }
  // 선장: 판이 끝나 대기실로 (같은 배로 다시)
  function toLobby() { if (isHost()) { playing = false; send({ k: 'lobby' }); } else playing = false; on.toLobby(); }
  return { join, leave, start, toLobby, send, shared, local, isHost, state, create: (nick) => join(makeCode(), nick), get code() { return code; }, get mySeat() { return seats[me.id]; }, get playing() { return playing; } };
}
