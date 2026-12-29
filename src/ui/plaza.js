// 광장 로비 화면 흐름 (docs/dev/plaza.md, 만드는 순서 ① 광장 기본 · ② 탁구대에 서서 경기)
// - 로비 화면(#lobby.plaza-on) 위에 3D 광장이 보이고, 내 정보·미션·쉬는 시간 알림은 그대로 위에 뜬다.
// - 광장 채널(net.js joinPlaza): 명단(presence)에 내 이름·꾸미기·마지막 걷기 {from,to,t}·탁구대 자리 {t,s,at}·준비.
//   걷기·자리·준비는 바뀔 때만 고친다(매 프레임 전송 없음).
// - 탁구대: 자리·방장·준비는 모든 PC가 광장 명단으로 같은 규칙(선 시각 → id 순)으로 계산한다. 모두 준비되면
//   선수마다 경기 채널로(room.js enterTable) → 방장이 'go' → 지금 경기 화면. 경기가 시작되면 광장 채널에서 빠지고(선수 부담 0),
//   끝나면 다시 붙어서 그 탁구대 앞에 그대로 서 있다('🔁 한 판 더'). 1분 동안 아무것도 안 하면 자리에서 내려온다.
// - 경기 중인 탁구대는 방장이 로비 채널에 올린 정보(lobbyList.js)로 안다 → 점수 표지판, 누르면 관전.
// - 정해진 채팅: 문구 번호(+ 숫자 몇 개)만 보낸다({k:'say', id, c, v} — 문구는 ui/plazaChat.js), 한 사람 2초에 한 번, 머리 위 말풍선 약 3초.
// - 최대 40명 (41번째부터는 '광장이 꽉 찼어요' → 혼자 광장, 30초 뒤 다시 시도).
import * as THREE from 'three';
import { ITEM } from '../items.js';
import { account, myEquip, myTitle } from '../account.js';
import { pnow, plap } from '../perfProbe.js'; // 🔎 렉 찾기 판(?fps=1) 시간 재기
import { autoNews } from './login.js';
import { withCarry } from '../carry.js';
import { titleText } from '../achievements.js';
import { initAudio, playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { PARK_SEATS } from '../games/village/map.js';
import { VT_AT, isVt, tName } from '../tableIds.js';
import { AI_NAME, KIM_ID, PRO_DEFAULT } from '../match.js';
import { BREADS, KIM_READY_MS } from '../plazaKim.js';
import { breakAt, breakLines, nowMs as breakNow } from '../breaks.js';
import { boardsFrame } from './plazaBoards.js';
import { gachaFocus, gachaFrame, gachaIntro } from './plazaGacha.js';
import { windowFrame, winFresh } from './plazaWinCam.js';
import { photoFocus } from './photoCam.js'; // 📸 셀카 카메라 (docs/dev/xmas.md 7-2)
import { CALL_GAP, KIM_WAIT, callKim, initCall, kimBye, kimCan, kimCheck, needText, onCall, onInvite, onPerson, renderWho, goPerson, whoList, sendCall, sendInvite, syncKimRuns } from './plazaCall.js';
import { ic } from '../icons.js';
import { joinPlaza, makeCode } from '../net.js';
import { cleanWalk, createPlazaView, planWalk, posAt } from '../plazaView.js';
import { addons, plazaApi } from './plazaAddons.js';
import { initKeys } from './plazaKeys.js'; // ⌨️ WASD 걷기
import { setKeyGuard } from './keyGuard.js';
import { doEmote } from './plazaEmote.js';
import { PHRASES, lastMatchInfo, myPhrase, phraseText, pinOf } from './plazaChat.js';
import { createChatPins, pinFind } from './chatPin.js';
import { initQuickChat } from './quickChat.js';
import { chatMuted, matchChat, matchChatHooks, matchSay, setChatMuted } from './matchChat.js';
import { BF_BOAT, FOUNTAIN, PIER } from '../campusLayout.js';
import { SEASON_XMAS } from '../xmas/flag.js';
import { logDebug, logNews, logSay } from './plazaLog.js';
import { createPlazaSky } from '../plazaSky.js';
import { AI_LOOK, startAI } from './ai.js';
import { dressHooks, openDress } from './dress.js';
import { coinsHTML, hud } from './hud.js';
import { lobbyRooms } from './lobbyList.js';
import { TEAM_NAME, enterTable, h2hOf, leaveRoom, myId, myStreak, room, roomHooks } from './room.js';
import { closeWindow, curScreen } from './screen.js';
import { $, IS_MOBILE, esc, game, myNemesis, myNick, preview, world } from './state.js';
import { isHidden } from './plazaHide.js'; // 🙈 이 사람 숨기기 (HANDOVER E-14)
import { mobileBlocked } from './mobileWhy.js'; // 📱 휴대폰 사람 대결 안내 (HANDOVER E-15)
import { BUBBLE_IN } from '../arena-plaza.js';
import { prepBusy, prepHeavy, prepStart } from '../matchPrep.js';
import { aiWaveStart, bub, bubbleArena, bubbleClip, bubbleFrame, bubbleHooks, bubbleLeave, bubbleSeated, matchWaveDebug, matchWaveOut, rememberPlazaEnv, setSeated, stop as bubbleStop, warmWave, waveArm } from './plazaBubble.js';


export const PLAZA_MAX = 40;
const SAY_GAP = 2; // 한 사람 2초에 한 번
// 📡 내 상태 다시 알리기 (village.md 14장 ①, 12/22): 15초마다 보되, 마지막으로 보낸 것과 같으면 안 보냄 → 가만히 있으면 2분에 한 번.
//  여럿이 같이 하는 일(탁구대·부른 김제빵·대어잡이·빠른 매치)은 놓치면 안 되니 예전처럼 15초마다. 놓친 사람은 'sq'로 그 사람에게만 물어봄
const BEAT = 15000, BEAT_IDLE = 120000, ASK_WAIT = 2500, ASK_GAP = 5000, ASK_MAX = 3;
const TRACK_GAP = 250; // 명단 정보 고치기 최소 간격(ms): 마구 클릭해도 서버에 몰리지 않게 (마지막 클릭은 꼭 보냄)
const AFK_MS = 60000; // 탁구대에 서서 1분 동안 아무것도 안 하면 자리 비움 (plaza.md 2장)
// 🔀 랜덤으로 사람 모으는 탁구대는 2분 (콘센트 longAfk)
// 🔀 랜덤 매칭으로 내 탁구대에 사람을 모으는 방장은 자리 비움 없음 (콘센트 noAfk — 랜덤 매칭 쪽 2분 규칙이 먼저 끝냄, 사용자 12/3)
const afkMs = () => (!pz.seat ? AFK_MS : addons().some((a) => a.noAfk?.(pz.seat.t)) ? Infinity : addons().some((a) => a.longAfk?.(pz.seat.t)) ? AFK_MS * 2 : AFK_MS);
// 탁구대에서 내려와 2.5m 옆(탁구대 긴 쪽 바깥)으로 걸어 나옴 — 자리 동그라미 위에 그대로 서 있으면 자리를 차지한 것처럼 보여서 (사용자 12/2·12/3)
function stepOff() {
  const s = pz.seat;
  if (!s) return;
  if (isVt(s.t)) { unseat(); return; } // 🏓 마을 쉼터 (village.md 31장)
  const tb = PLAZA.tables[s.t], [x, z] = tb.seats[s.s];
  walkTo([x, z + Math.sign(z - tb.z) * 2.5]); // walkTo가 내려오기도 함
}
const AFK_WARN = 15000; // 마지막 15초는 '곧 자리 비움' 알림
const READY_HOLD = 0.4; // 모두 준비를 이만큼(초) 계속 보면 경기 채널로 (명단이 막 바뀌는 순간에 들어가지 않게)
const SHOP_OPEN = {
  shop: () => openDress('gacha'),
  closet: () => openDress('closet'),
  rank: () => $('btn-rank').click(),
};
const NT = PLAZA.tables.length;
const sideOf = (s) => (s < 2 ? 0 : 1); // 자리 0·1 = A팀, 2·3 = B팀
// 자리에서 탁구대 쪽을 보는 방향 (캐릭터 앞 = -z)
const faceOf = (seat) => {
  if (isVt(seat.t)) return 0; // 🏓 마을 쉼터에 선 사람은 광장에 안 보임
  const T = PLAZA.tables[seat.t], [sx, sz] = T.seats[seat.s];
  return Math.atan2(-(T.x - sx), -(T.z - sz));
};

// 처음 서는 곳: 가운데 근처에 조금씩 흩어져서 (여럿이 동시에 들어와도 안 겹치게)
const spawn = () => {
  const a = Math.random() * Math.PI * 2, r = Math.random() * 1.6;
  const p = [PLAZA.spawn[0] + Math.cos(a) * r, PLAZA.spawn[1] + Math.sin(a) * r * 0.6];
  return { from: p, to: p, t: Date.now() };
};
const pz = {
  watch: 0, watchW: null, // 👀 관전 중인 마을 쉼터 탁구대 번호 · 돌아갈 광장 자리
  link: null, at: 0, people: new Map(), kimN: 0, kimPpl: [], myW: spawn(), full: false,
  sayT: -9, lastSay: new Map(), seen: new Map(), gone: new Map(), away: new Map(), resOut: null, myRes: '', // seen·gone·away·resOut·myRes = 📜 기록 창(들어옴·나감·경기 결과)
  pending: null, route: [], face: null, // face: 서 있을 때 바라볼 쪽 (꾸미기 창에서 카메라 쪽으로 돌아섬, 걸으면 null)
  sendT: 0, sendTimer: 0, infoKey: '', infoCheckT: 0, shown: false,
  list: [], states: new Map(), known: new Set(), resendT: 0, beatT: 0, sentAt: 0, sentKey: '', asks: new Map(), // 명단(presence) · 받은 상태 'st'(id → 걷기·자리·준비) · 이미 본 id
  // 탁구대: 내 자리 {t, s, at} · 준비 · 숙련자 규칙 · 경기 채널 코드(내가 방장이면 이걸로) · 방금 끝난 경기(결과·코인) · 경기 채널로 가는 중
  seat: null, rdy: false, pro: PRO_DEFAULT, code: makeCode(), after: null, going: false, readyAt: 0, lastAct: Date.now(), tableT: 0, panelKey: '',
  // ⑤ 내가 부른 김제빵 {t, s, at, bye} (방장일 때) · 탁구대별 마지막 '사람 구해요' 시각 · 초대 보낸/받은 시각 · 김제빵 시각을 처음 본 때
  kim: null, callT: {}, invT: new Map(), invGotT: new Map(), kimSeen: new Map(), popFor: null,
  playing: [], playKey: '', playT: 0, nickMem: new Map(), // 👥 경기 중인 선수 (광장 채널 밖, 로비 채널 선수 명단에서) · 광장에서 본 이름 기억
};
const view = createPlazaView(world, {
  onGround: (pt) => { if (!addons().some((a) => a.ground?.(pt))) walkTo(pt); }, // 🎣 바다를 누르면 낚시가 맡음 (콘센트 ground)
  hot: (pt) => addons().some((a) => a.hot?.(pt)), onShop: goShop, onSpot, onTable, onSeat, onKim, onPerson,
});
const povBtn = $('pz-pov');
if (povBtn) {
  view.onPov((fp) => { povBtn.textContent = fp ? '👁️ 1인칭' : '👁️ 3인칭'; povBtn.classList.toggle('on', fp); });
  povBtn.addEventListener('click', () => { playUI('click'); view.setFirstPerson(!view.isFirstPerson()); });
}
initCall({ pz, view, tableState, renderTables, onTable, walkTo, say, sendInfo, rsvOf, faceOf, kimLocal, rebuild }); // ⑤ 모집 알림·초대·김제빵 부르기 (plazaCall.js)
let sky = null; // 시간·날씨 (src/plazaSky.js), 광장을 처음 켤 때 만든다

const myPid = () => (account.loggedIn ? account.player?.id ?? null : null);
// 명단(presence)에는 잘 안 바뀌는 것만 (Supabase는 track을 자주 하면 채널을 끊는다, net.js TRACK_MIN)
// kim: 김제빵 탁구대에서 혼자 하기 중 (③) — 다른 사람 화면에선 내 캐릭터 대신 '🔥 N명 도전 중'
const inAI = () => game?.mode === 'ai';
const myInfo = () => ({ id: myId, nick: myNick(), title: myTitle(), titleX: myNemesis(), look: withCarry(myEquip()), at: pz.at, mob: IS_MOBILE, kim: inAI(), g: account.loggedIn ? 0 : 1 }); // g = 손님 (이름표에 '손님', N-01)
// 자주 바뀌는 것은 메시지로: 걷기·탁구대 자리·준비·숙련자 규칙·경기 채널 코드·연승·선수 번호
const myState = () => ({ k: 'st', id: myId, w: keys.outW(), seat: pz.seat, rdy: pz.rdy, pro: pz.seat ? (pz.pro ? 1 : 0) : 0, code: pz.code, st: myStreak(), pid: myPid(), kc: pz.kim, ...addonStates() });
// 광장에 붙는 콘텐츠(낚시 등)는 ui/plazaAddons.js의 콘센트로 (cleanup.md 12번). 광장은 이름을 모르고 돌면서 부름
function addonStates() { const o = {}; for (const a of addons()) if (a.key) o[a.key] = a.state?.() ?? null; return o; }
function addonCleans(m) { const o = {}; for (const a of addons()) if (a.key) o[a.key] = a.clean?.(m[a.key]) ?? null; return o; }
const addonBusy = () => addons().some((a) => a.takesOver?.());
const addonHides = () => addons().some((a) => a.takesOver?.() && !a.showMe?.());
function addonCam() { for (const a of addons()) { const f = a.camera?.(); if (f) return f; } return null; } // 콘텐츠가 잠깐 맡은 카메라 (🎬 소원 달기 컷씬)
function addonFace(p) { for (const a of addons()) { const f = a.face?.(p); if (f != null) return f; } return null; }
const tagOf = (nick, rdy) => (rdy ? `${nick} ✅` : nick);
// 꾸미기 창에서 입어 보는 중이면 그 모습 (내 화면에서만, 다른 사람에겐 장착한 것)
const myLook = () => (curScreen === 'dress' && preview ? withCarry(preview.look) : withCarry(myEquip()));
const myFig = () => ({ id: myId, nick: tagOf(myNick(), pz.seat && pz.rdy), title: titleText(myTitle(), myNemesis()), look: myLook(), guest: !account.loggedIn, w: pz.myW, me: true, seat: !!pz.seat, face: pz.seat ? faceOf(pz.seat) : pz.face });
const figOf = (p) => ({ ...p, nick: tagOf(p.nick, p.seat && p.rdy), face: p.seat ? faceOf(p.seat) : addonFace(p) }); // 콘텐츠가 정한 방향 (낚시 중이면 바다 쪽)

// 내 상태 보내기 (걷기·자리·준비가 바뀔 때만). 너무 잦으면 마지막 것만 조금 뒤에
function sendInfo() {
  if (!pz.link) return;
  clearTimeout(pz.sendTimer);
  const wait = TRACK_GAP - (performance.now() - pz.sendT);
  if (wait > 0) { pz.sendTimer = setTimeout(sendInfo, wait); return; }
  pz.sendT = performance.now();
  pz.beatT = pz.sentAt = performance.now();
  const s = myState();
  pz.sentKey = JSON.stringify(s);
  pz.link.send({ ...s, wa: Math.max(0, Date.now() - s.w.t) }); // wa = 걷기 시작한 지 몇 ms (PC 시계가 서로 달라도 되게, onState)
}
// 15초마다: 바뀐 것이 있거나 · 같이 하는 일 중이거나 · 2분이 지났을 때만
function beat() {
  pz.beatT = performance.now();
  const together = pz.seat || pz.kim || addons().some((a) => a.beat && a.state?.() != null);
  if (together || pz.beatT - pz.sentAt > BEAT_IDLE || JSON.stringify(myState()) !== pz.sentKey) sendInfo();
}
// 명단에는 있는데 상태를 못 받은 사람 → 그 사람에게만 '상태 알려 줘요' (한 사람 3번까지)
function askMissing() {
  const now = performance.now(), ids = [], here = new Set();
  for (const m of pz.list) {
    const id = m?.id;
    if (typeof id !== 'string' || id === myId || here.has(id)) continue;
    here.add(id);
    if (pz.states.has(id)) { pz.asks.delete(id); continue; }
    const q = pz.asks.get(id) || { t: now, last: -9e9, n: 0 };
    pz.asks.set(id, q);
    if (q.n < ASK_MAX && now - q.t > ASK_WAIT && now - q.last > ASK_GAP) { q.n++; q.last = now; ids.push(id); }
  }
  for (const id of pz.asks.keys()) if (!here.has(id)) pz.asks.delete(id);
  if (ids.length) pz.link.send({ k: 'sq', id: myId, ids: ids.slice(0, 40) });
}
// 새 사람이 들어오면 내 상태를 한 번 더 (메시지는 들어오기 전 것을 못 받으니까). 여럿이 한꺼번에 와도 한 번으로 묶음
function resendSoon() {
  if (pz.resendT || !pz.link) return;
  pz.resendT = setTimeout(() => { pz.resendT = 0; sendInfo(); }, 300 + Math.random() * 500);
}

function connect() {
  pz.full = false;
  pz.at = Date.now();
  pz.people.clear(); pz.kimPpl = [];
  const link = pz.link = joinPlaza((list) => onList(link, list), (m) => onMsg(link, m), () => { if (pz.link === link) { link.send({ k: 'sq', id: myId, ids: [] }); sendInfo(); } }); // 끊겼다 다시 붙음 → 모두에게 한 번 물어봄(ids 비움 = 모두)
  pz.infoKey = infoKey();
  pz.sendT = 0;
  pz.list = [];
  pz.states.clear(); pz.asks.clear();
  pz.known = new Set([myId]);
  pz.seen = new Map(); // 📜 들어옴·나감은 붙은 뒤부터
  link.track(myInfo());
  setTimeout(() => { if (pz.link === link) sendInfo(); }, 600); // 붙은 뒤 내 상태 알리기
}
function disconnect() {
  if (!pz.link) return;
  clearTimeout(pz.sendTimer);
  clearTimeout(pz.resendT);
  pz.resendT = 0;
  pz.link.leave();
  pz.link = null;
  pz.people.clear(); pz.kimPpl = [];
  view.sync([myFig()]);
  renderCount();
}
const infoKey = () => JSON.stringify([myNick(), myTitle(), myNemesis(), withCarry(myEquip()), myStreak(), inAI()]);

// 받은 명단 다듬기 (다른 PC가 보낸 것은 믿지 않고 모양·길이를 확인)
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function cleanSeat(v) {
  if (!v || !Number.isInteger(v.t) || v.t < 0 || (v.t >= NT && !isVt(v.t)) || !Number.isInteger(v.s) || v.s < 0 || v.s > 3 || !fin(v.at)) return null;
  return { t: v.t, s: v.s, at: v.at };
}
// 불려 온 김제빵 정보 {t, s, at, bye} (방장의 상태). 'kim'(혼자 하기 중 표시, true)과 구별
function cleanKim(v) {
  if (!v || typeof v !== 'object' || !Number.isInteger(v.t) || v.t < 0 || v.t >= NT || !Number.isInteger(v.s) || v.s < 0 || v.s > 3 || !fin(v.at)) return null;
  return { t: v.t, s: v.s, at: v.at, bye: fin(v.bye) ? v.bye : null, b: Number.isInteger(v.b) && v.b >= 0 && v.b < 500 ? v.b : null };
}
function onList(link, list) {
  if (link !== pz.link) return;
  pz.list = list;
  // 처음 보는 사람이 들어왔으면 내 상태를 다시 알려 준다
  const ids = new Set(list.map((m) => m?.id).filter((id) => typeof id === 'string'));
  if ([...ids].some((id) => !pz.known.has(id))) resendSoon();
  pz.known = ids.add(myId);
  trackJoins(list);
  if (pz.resOut) { const m = pz.resOut; pz.resOut = null; setTimeout(() => { if (pz.link === link) link.send(m); }, 1500); } // 📜 방장: 방금 끝난 경기 결과를 광장에
  // 나간 사람 상태는 2분 뒤에 버림 (명단에서 잠깐 빠졌다 돌아오는 사람은 바로 다시 보이게 — 상태는 바뀔 때만 옴)
  const old = Date.now() - 120000;
  for (const [id, st] of pz.states) if (!ids.has(id) && st._t < old) pz.states.delete(id);
  rebuild();
}
// 📜 기록 창의 '들어옴·나감' (plaza/basics.md 2-2): 광장 명단(presence)이 바뀔 때
// - 내가 막 붙은 4초 동안은 이미 있던 사람이라 안 적음 · 잠깐 끊겼다 10초 안에 돌아오면 둘 다 안 적음
// - 탁구대에 서 있다가 빠진 사람 = 경기하러 간 것 → 나감·돌아옴 둘 다 안 적음 (경기 결과는 따로 'res')
const LEAVE_WAIT = 10000, AWAY_KEEP = 30 * 60e3;
function trackJoins(list) {
  const now = Date.now(), quiet = now - pz.at < 4000;
  const cur = new Map();
  for (const m of list) if (m && typeof m.id === 'string' && m.id && m.id.length <= 16 && m.id !== myId) cur.set(m.id, str(m.nick, 10) || '플레이어');
  for (const [id, nick] of cur) {
    if (pz.seen.has(id)) continue;
    if (pz.gone.has(id)) { clearTimeout(pz.gone.get(id)); pz.gone.delete(id); } // 잠깐 끊겼다 돌아옴
    else if (!quiet && !pz.away.has(id) && !isHidden(nick)) logNews(`👋 ${nick}님이 광장에 왔어요`);
    pz.away.delete(id);
  }
  for (const [id, nick] of pz.seen) {
    if (cur.has(id) || pz.gone.has(id)) continue;
    if (pz.states.get(id)?.seat) { pz.away.set(id, now); continue; }
    pz.gone.set(id, setTimeout(() => { pz.gone.delete(id); if (!isHidden(nick)) logNews(`🚪 ${nick}님이 나갔어요`); }, LEAVE_WAIT));
  }
  for (const [id, t] of pz.away) if (now - t > AWAY_KEEP) pz.away.delete(id);
  pz.seen = cur;
  for (const [id, nick] of cur) { if (pz.nickMem.size > 200 && !pz.nickMem.has(id)) pz.nickMem.clear(); pz.nickMem.set(id, nick); }
}
// 📜 경기 결과 한 줄: '🏓 가가님이 나나님을 이겼어요 (11:7)' · 2대2 '🏓 가가·나나 팀이 다다·라라 팀을 이겼어요'
const resLine = (w, l, s) => (w.length > 1 ? `🏓 ${w.join('·')} 팀이 ${l.join('·')} 팀을 이겼어요 (${s[0]}:${s[1]})` : `🏓 ${w[0]}님이 ${l[0]}님을 이겼어요 (${s[0]}:${s[1]})`);
const lastRes = new Map(); // 보낸 사람 id → 받은 때 (너무 자주 오면 무시)
function onRes(m) {
  const p = pz.people.get(m.id);
  if (!p) return;
  const names = (a) => (Array.isArray(a) && a.length >= 1 && a.length <= 2 && a.every((x) => typeof x === 'string' && x.trim() && x.length <= 10) ? a.map((x) => x.trim()) : null);
  const w = names(m.w), l = names(m.l);
  if (!w || !l || w.length !== l.length || !Array.isArray(m.s) || m.s.length !== 2 || !m.s.every((x) => Number.isInteger(x) && x >= 0 && x <= 99)) return;
  const now = performance.now();
  if (now - (lastRes.get(m.id) ?? -1e9) < 20000) return;
  lastRes.set(m.id, now);
  const t = resLine(w, l, m.s);
  if (t !== pz.myRes) logNews(t); // 그 경기를 한 사람은 이미 적었음
}
// 받은 상태 'st' 다듬어 두기 (명단에 아직 없는 사람 것도 잠시 둔다: 메시지가 명단보다 먼저 올 수 있음)
function onState(m) {
  if (typeof m.id !== 'string' || !m.id || m.id.length > 16 || m.id === myId) return;
  if (pz.states.size > 120 && !pz.states.has(m.id)) return;
  // ⏱️ 걷기 시각은 보낸 PC 시계라 그대로 쓰면 튐(느리면 건너뜀·빠르면 되돌아감, 12/22) → '받은 때 − wa'로 내 시계에 맞춤. 같은 걷기가 다시 오면 처음 맞춘 시각 그대로
  const now = Date.now(), old = pz.states.get(m.id), wk = JSON.stringify(m.w ?? null);
  let w = m.w;
  if (w && typeof w === 'object' && fin(w.t)) w = { ...w, t: old?._wk === wk ? old.w.t : fin(m.wa) && m.wa >= 0 ? now - m.wa : old ? now : Math.min(w.t, now) }; // wa 없음 = 예전 버전
  pz.states.set(m.id, { ...m, w, pro: m.pro ? 1 : 0, _wk: wk, _t: now });
  rebuild();
}
// 명단 + 상태 → 광장 사람들
function rebuild() {
  const now = Date.now();
  const byId = new Map();
  for (const m0 of pz.list) {
    const m = m0 && { ...m0, ...(pz.states.get(m0.id) || {}) };
    if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 16) continue;
    const at = fin(m.at) ? m.at : now;
    const old = byId.get(m.id);
    if (old && old.at > at) continue; // 같은 사람이 두 번 있으면 나중에 들어온 것
    const mob = !!m.mob;
    byId.set(m.id, {
      id: m.id, nick: str(m.nick, 10) || '플레이어', title: titleText(str(m.title, 40) || null, str(m.titleX, 10)), look: m.look && typeof m.look === 'object' ? m.look : {}, at, mob, guest: m.g === 1,
      w: m.id === myId ? null : cleanWalk(m.w, now),
      seat: mob ? null : cleanSeat(m.seat), rdy: !!m.rdy, pro: m.pro ? 1 : 0, code: typeof m.code === 'string' && /^[A-Z0-9]{4}$/.test(m.code) ? m.code : null,
      pid: (typeof m.pid === 'string' && m.pid.length <= 64) || Number.isInteger(m.pid) ? m.pid : null,
      kim: m0.kim === true, called: cleanKim(m.kc), ...addonCleans(m),
      hid: isHidden(str(m.nick, 10)), // 🙈 내가 숨긴 사람 (E-14)
    });
  }
  // 40명까지: 먼저 들어온 순서 (들어온 시각 → id 순, 모든 PC가 같은 규칙)
  const order = [...byId.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const mine = order.findIndex((p) => p.id === myId);
  if (mine >= PLAZA_MAX) { plazaFull(); return; }
  const inPlaza = order.slice(0, PLAZA_MAX).filter((p) => p.id !== myId);
  pz.kimPpl = inPlaza.filter((p) => p.kim); // 김제빵에게 도전 중 (광장에는 안 보임)
  pz.kimN = pz.kimPpl.length;
  pz.people = new Map(inPlaza.filter((p) => !p.kim && p.w).map((p) => [p.id, p]));
  noteLooks(now); // 💬 👗 옷 바꾼 사람 (채팅 1번 '오늘 옷 예뻐요')
  view.sync([myFig(), ...[...pz.people.values()].filter((p) => !p.hid && !addons().some((a) => a.away?.(p))).map(figOf)]); // 🙈 숨긴 사람은 캐릭터를 안 그림 (탁구대 자리는 pz.people에 남아 '사람 있음') · 🏠 집에 간 사람도(away)
  renderCount();
  pz.tableT = 0; // 탁구대 다시 계산
}
function plazaFull() {
  unseat();
  disconnect();
  pz.full = true;
  renderCount();
  hud.toast(`광장이 꽉 찼어요 (${PLAZA_MAX}명까지). 혼자 광장에 있다가 30초 뒤 다시 들어가 볼게요`, 3400);
  setTimeout(() => { pz.full = false; renderCount(); }, 30000);
}
function onMsg(link, m) {
  if (link !== pz.link || !m) return;
  if (m.k === 'st') { onState(m); return; }
  if (m.k === 'sq') { if (Array.isArray(m.ids) && (!m.ids.length || m.ids.includes(myId)) && performance.now() - pz.sentAt > 3000) resendSoon(); return; } // 내 상태를 놓친 사람이 물어봄
  if (m.k === 'call') { onCall(m); return; }
  if (m.k === 'inv') { onInvite(m); return; }
  if (m.k === 'res') { if (typeof m.id === 'string') onRes(m); return; }
  const ad = addons().find((a) => a.msgKind && a.msgKind === m.k);
  if ((m.k === 'say' || m.k === 'emo' || m.k === 'snow') && (pz.people.get(m.id)?.wt || 0) !== pz.watch) return; // 👀 마을 쉼터 경기장 안의 말·감정표현은 그 안 사람끼리만
  if (typeof m.id === 'string' && pz.people.get(m.id)?.hid) return; // 🙈 숨긴 사람의 말풍선·감정표현·소식은 안 받음 (E-14)
  if (ad) { if (typeof m.id === 'string' && pz.people.has(m.id)) ad.onMsg?.(m, pz.people.get(m.id)); return; }
  if (m.k !== 'say' || typeof m.id !== 'string') return;
  const text = phraseText(String(m.c), m.v); // 목록에 있는 문구 + 문구마다 정한 범위의 숫자만 (ui/plazaChat.js)
  if (!text || !pz.people.has(m.id)) return; // 광장에 있는 사람만
  const now = performance.now() / 1000;
  if (now - (pz.lastSay.get(m.id) ?? -9) < SAY_GAP * 0.9) return; // 너무 자주 오면 무시
  pz.lastSay.set(m.id, now);
  view.say(m.id, text);
  logSay(pz.people.get(m.id).nick, text, pz.people.get(m.id).guest); // 📜 기록 창
  if (pinOf(String(m.c)) && Array.isArray(m.at) && m.at.length === 2) { // 📍 말한 사람 40m 안 자리만 (엉뚱한 자리 막기)
    const q = pz.people.get(m.id), a = q.w && posAt(q.w, Date.now()), x = m.at[0] / 10, z = m.at[1] / 10;
    if (a && Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x - a[0], z - a[1]) < 40) showPin(m.id, q.nick, x, z, false);
  }
  { const q = pz.people.get(m.id), a = q.w && posAt(q.w, Date.now()), me = posAt(pz.myW, Date.now()); // 💬 15m 안이면 2번 대답 대상
    if (a) qc.heard(q, String(m.c), m.v, Math.hypot(a[0] - me[0], a[1] - me[1])); }
  for (const a of addons()) a.onSay?.(pz.people.get(m.id), text);
}

// ───── 걷기 ─────
bubbleHooks.walk = (pt) => walkTo(pt, { keepSeat: true });
// ⌨️ WASD 걷기 (ui/plazaKeys.js, plaza/basics.md 1-1): 클릭 걷기가 되는 때만, 걷기 시작은 walkTo와 같은 준비
const canWalk = () => pz.shown && curScreen === 'lobby' && view.canInput() && !addonBusy() && !room && !game && !addons().some((a) => a.noWalk?.()) && !document.getElementById('kim-mode-pop');
const keys = initKeys({
  pz, view, myId, myFig, sendInfo, bubbleClip, bubbleLeave,
  // 12/13 사용자: 매칭 잡힌 때 ~ 경기 끝날 때까지는 클릭 막기처럼 WASD도 막음
  //  (경기 채널로 가는 중에 WASD를 누르면 unseat → leaveRoom 돼서 선수가 탁구대를 떠나 관전자처럼 돌아다니던 문제)
  canMove: canWalk,
  start: () => { if (bubbleSeated()) setSeated(false); unseat(); pz.route = []; pz.pending = null; closePhrases(); },
  speed: () => walkMul(),
});
// 걷는 빠르기 배수 (콘텐츠가 정함 — ❄️ 눈덩이 모으는 동안 느리게, snowball.md 2-1). 0.2 단위로 끊어서 바뀔 때만 보냄(1 → 0.8 → 0.6 → 0.4 → 0.2 → 꽉 차면 0.15)
function walkMul() {
  let m = 1;
  for (const a of addons()) { const v = a.walkMul?.(); if (v != null) m = Math.min(m, v); }
  if (m <= 0.16) return 0.15; // 꽉 찬 큰 눈덩이 = 15% (12/14)
  return Math.max(0.2, Math.min(1, Math.round(m * 5) / 5));
}
// pt로 걸어간다 (막히면 모서리를 돌아서). then: 도착하면 할 일 · keepSeat: 탁구대 자리로 가는 길 (자리에서 안 내려옴)
function walkTo(pt, { then = null, keepSeat = false } = {}) {
  if (bubbleSeated()) setSeated(false); // 관중석에 앉아 있었으면 일어나서 걷기
  if (!keepSeat) unseat();
  pz.face = null;
  const nowMs = Date.now();
  const from = posAt(pz.myW, nowMs);
  // 경기장 거품 안: 벽 밖으로는 못 감 → 벽 앞까지 걸어가서 광장으로 나간 뒤, 원래 가려던 곳으로
  const clip = bubbleClip(from, pt);
  if (clip.exit && !then) {
    const target = pt;
    then = () => { bubbleLeave(); setTimeout(() => walkTo(target), 350); };
    pt = clip.to;
  } else pt = clip.to;
  const path = planWalk(from, pt);
  pz.route = path.slice(1);
  pz.pending = then;
  stepWalk(from, path[0], nowMs);
  view.cam.manual = false; // 걷기 시작하면 카메라는 다시 내 뒤로 따라온다
  const end = path[path.length - 1];
  view.showMarker(end[0], end[1]);
  closePhrases();
}
function stepWalk(from, to, nowMs) {
  const v = walkMul();
  pz.myW = { from: [from[0], from[1]], to: [to[0], to[1]], t: nowMs, ...(v < 1 ? { v } : {}) };
  view.put(myFig());
  sendInfo();
}
// 눌러서 뭔가 되는 곳 (광장 20장 ②)
//  · 빵집: src/games/props/clockBakery.js (걸어가서 김제빵 대사 · 가끔 빵 건네주기)
//  · 시계탑: 쉬는 시간 안내 알림
function onSpot(sp, at) {
  playUI('click');
  for (const a of addons()) { const f = a.spots?.[sp.id]; if (f) { f(sp, at); return; } }
  if (sp.id === 'clock') {
    hud.toast(breakLines().join(' · '), 2600);
  }
}
// pt 가까이(1.6m) 있으면 바로, 아니면 걸어가서 f()
function walkNear(pt, f) {
  const p = posAt(pz.myW, Date.now());
  if (Math.hypot(p[0] - pt[0], p[1] - pt[1]) < 1.6) f();
  else walkTo(pt, { then: f });
}
// 가게: 문 앞으로 걸어가서, 도착하면 그 화면을 연다 (이미 문 앞이면 바로)
function goShop(s) {
  playUI('click');
  const p = posAt(pz.myW, Date.now());
  if (Math.hypot(p[0] - s.door[0], p[1] - s.door[1]) < 1.3) { unseat(); SHOP_OPEN[s.id]?.(); return; }
  walkTo(s.door, { then: () => SHOP_OPEN[s.id]?.() });
}
// 김제빵 탁구대 (③): 기본/숙련자 연습 선택 모달 → 걸어가서 혼자 하기. 누구나 동시에 (각자 자기 PC에서, 네트워크 안 씀). 휴대폰도 됨
function startKimMode(pro) {
  playUI('click');
  const p = posAt(pz.myW, Date.now()), k = PLAZA.kim.spot;
  // 혼자 하기 시작: 내 배경으로 물결 (19장 ⓓ). 끝나면 plazaFrame이 거꾸로 물결
  // 🎒 누른 순간 경기 준비물 가방(matchPrep.js): 나·김제빵 꾸미기 입히기 + 셰이더·물결 준비를 걸어가는 동안 (가방을 껐으면 예전처럼 물결 준비만)
  const players = [{ id: myId, side: 0, slot: 0, me: true }, { id: KIM_ID, side: 1, slot: 0 }];
  if (prepStart({ players, looks: new Map([[myId, myEquip()], [KIM_ID, AI_LOOK]]), hostId: myId, mode: 'ai' })) prepHeavy();
  else warmWave();
  const go = () => { aiWaveStart(); startAI({ pro }); pz.aiT = true; };
  if (Math.hypot(p[0] - k[0], p[1] - k[1]) < 1.0) { unseat(); go(); return; }
  walkTo(k, { then: go });
}
function closeKimChooser() {
  const pop = document.getElementById('kim-mode-pop');
  if (!pop) return;
  pop._cleanup?.();
  pop.remove();
}
function onKim() {
  playUI('click');
  if (document.getElementById('kim-mode-pop')) return;
  const pop = document.createElement('div');
  pop.id = 'kim-mode-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'true');
  pop.setAttribute('aria-labelledby', 'kim-mode-title');
  pop.innerHTML = `<div class="kmp-box">`
    + `<h3 id="kim-mode-title" class="kmp-title">탁구왕 김제빵</h3>`
    + `<div class="kmp-opts">`
    + `<button type="button" class="kmp-opt primary" data-kim="0"><b>기본 연습</b><small>기존 규칙 · 최고 기록·코인 반영</small></button>`
    + `<button type="button" class="kmp-opt${PRO_DEFAULT ? ' def-on' : ''}" data-kim="1"><b>숙련자 연습</b><small>드롭샷 · 라이징 · 스매시 맞불 · 기록 미반영</small></button>`
    + `</div>`
    + `<button type="button" class="kmp-close" data-kim="close">닫기</button>`
    + `</div>`;
  pop._cleanup = () => setKeyGuard(null);
  setKeyGuard((e) => { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); playUI('click'); closeKimChooser(); } });
  pop.addEventListener('pointerdown', (e) => e.stopPropagation());
  pop.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target === pop) { playUI('click'); closeKimChooser(); return; }
    const b = e.target.closest('[data-kim]');
    if (!b) return;
    const v = b.dataset.kim;
    closeKimChooser();
    if (v === '0') startKimMode(false);
    else if (v === '1') startKimMode(true);
    else playUI('click');
  });
  document.body.appendChild(pop);
  pop.querySelector(PRO_DEFAULT ? '[data-kim="1"]' : '[data-kim="0"]')?.focus?.();
}

// ───── 탁구대 (plaza.md 2장) ─────
// 탁구대 t의 지금 모습: 모든 PC가 같은 명단으로 같은 결과를 낸다 (같은 칸 → 먼저 선 사람, 시각이 같으면 id 순)
// 🔀 랜덤 매칭으로 예약된 자리 (ui/randomMatch.js — 매칭 성공 ~ 순간이동 6초 동안. 아직 거기 서 있진 않지만 남이 못 섬). p = null이면 나
function rsvOf(p) { for (const a of addons()) { const r = a.reserve?.(p); if (r) return r; } return null; }
function tableState(t) {
  const all = [];
  const myR = pz.seat ? null : rsvOf(null);
  if (pz.seat?.t === t) all.push({ id: myId, nick: myNick(), seat: pz.seat, rdy: pz.rdy, code: pz.code, pid: myPid(), me: true, pro: pz.pro ? 1 : 0 });
  else if (myR?.t === t) all.push({ id: myId, nick: myNick(), seat: myR, rdy: false, code: pz.code, pid: myPid(), me: true, rsv: true, pro: myR.pro ? 1 : 0 });
  for (const p of pz.people.values()) {
    if (p.seat?.t === t) all.push(p);
    else if (!p.seat) { const r = rsvOf(p); if (r?.t === t) all.push({ ...p, seat: r, rdy: false, rsv: true, pro: r.pro ? 1 : 0 }); }
  }
  all.sort((a, b) => a.seat.at - b.seat.at || (a.id < b.id ? -1 : 1));
  const seats = [null, null, null, null], losers = [];
  for (const p of all) { if (seats[p.seat.s]) losers.push(p); else seats[p.seat.s] = p; }
  const owners = all.filter((p) => !losers.includes(p));
  const host = owners[0] || null, humans = owners.length;
  const pro = !!(host && (host.rsv ? host.pro : host.me ? pz.pro : host.pro));
  // ⑤ 방장이 부른 김제빵 (빈칸에, 돌아가는 중이 아닐 때). 뛰어오는 동안은 준비 전
  const kc = host && (host.me ? pz.kim : host.called);
  if (kc && kc.t === t && !kc.bye && !seats[kc.s]) {
    const k = { id: KIM_ID, nick: AI_NAME, kim: true, rdy: Date.now() - kimLocal(host.id, kc.at) > KIM_READY_MS, seat: { t, s: kc.s, at: kc.at } };
    seats[kc.s] = k;
    owners.push(k);
  }
  const n0 = (seats[0] ? 1 : 0) + (seats[1] ? 1 : 0), n1 = (seats[2] ? 1 : 0) + (seats[3] ? 1 : 0);
  const mode = n0 === 1 && n1 === 1 ? '1v1' : n0 === 2 && n1 === 2 ? '2v2' : null;
  const live = lobbyRooms.filter((r) => r.pt === t);
  return {
    t, seats, owners, losers, n: owners.length, n0, n1, mode, humans,
    host, // 처음 선 사람 = 방장
    pro,
    rsv: owners.some((p) => p.rsv), // 🔀 랜덤 매칭 예약됨
    kim: seats.some((p) => p?.kim),
    ready: owners.length > 0 && owners.every((p) => p.rdy),
    nReady: owners.filter((p) => p.rdy).length,
    busy: live.find((r) => r.play) || null, // 경기 중 (방장이 로비 채널에 올림)
    soon: live.some((r) => !r.play),
  };
}
// 김제빵 시각(방장 PC 시계)을 이 PC 시계로: 처음 본 때보다 늦을 수는 없게 (시계가 앞선 PC가 보내도 바로 뛰어오게)
function kimLocal(id, at) {
  const key = id + ':' + at;
  if (!pz.kimSeen.has(key)) { if (pz.kimSeen.size > 50) pz.kimSeen.clear(); pz.kimSeen.set(key, Date.now()); }
  return Math.min(at, pz.kimSeen.get(key));
}
function onSeat(t, s) {
  if (room) return; // 경기 채널로 가는 중
  initAudio();
  playUI('click');
  if (IS_MOBILE) { mobileBlocked(); return; }
  for (const a of addons()) { const why = a.beforeSit?.(t, s); if (why) { hud.toast(why, 2000); return; } } // 🔀 랜덤 매칭: 곧 이동하는 중이면 못 섬 · 기다리는 중이면 매칭 끄기
  const st = tableState(t);
  if (st.busy) { hud.toast(isVt(t) ? '지금 경기 중이에요 · 끝나면 칠 수 있어요' : `${t + 1}번 탁구대는 경기 중이에요 · 탁구대를 누르면 관전`, 2400); return; }
  const owner = st.seats[s];
  if (owner && !owner.me) { hud.toast(owner.kim ? '김제빵이 선 자리예요' : owner.rsv ? '⚡ 빠른 매치로 예약된 자리예요' : '그 자리에는 이미 누가 서 있어요', 1800); return; }
  if (!(pz.seat?.t === t && pz.seat.s === s)) {
    pz.seat = { t, s, at: Date.now() };
    pz.rdy = false;
    pz.after = null;
  }
  pz.lastAct = Date.now();
  if (!isVt(t)) walkTo(PLAZA.tables[t].seats[s], { keepSeat: true }); // 🏓 마을 쉼터는 마을에서 걸어감 (shelterPlay.js)
  sendInfo();
  view.put(myFig());
  renderTables(true);
}
// 탁구대를 누르면: 경기 중이면 관전, 아니면 빈자리로 (사람이 적은 쪽 → 가까운 칸)
function onTable(t) {
  if (isVt(t)) { addons().find((a) => a.id === 'home')?.toShelter?.(t); return; } // 🏓 광장에서 마을 쉼터로
  const st = tableState(t);
  if (st.busy) {
    // 경기장 거품: 그 탁구대 원 안으로 걸어 들어가면 저절로 관전 (탁구대 쪽으로 4.5m 앞까지)
    const p = posAt(pz.myW, Date.now()), T = PLAZA.tables[t];
    const dx = p[0] - T.x, dz = p[1] - T.z, d = Math.hypot(dx, dz) || 1;
    if (d > BUBBLE_IN - 1) walkTo([T.x + (dx / d) * 4.5, T.z + (dz / d) * 4.5]);
    return;
  }
  if (pz.seat?.t === t) return;
  if (st.rsv && !pz.seat) { playUI('click'); hud.toast(`${t + 1}번 탁구대는 ⚡ 빠른 매치로 예약됐어요`, 1800); return; }
  sitNear(t, posAt(pz.myW, Date.now()), PLAZA.tables[t].seats);
}
// 빈자리로: 사람이 적은 쪽 → 가까운 칸 (p = 내 자리, seatXZ = 네 칸 자리)
function sitNear(t, p, seatXZ) {
  const st = tableState(t);
  const free = [0, 1, 2, 3].filter((s) => !st.seats[s]);
  if (!free.length) { playUI('click'); hud.toast(`${tName(t)} 자리가 다 찼어요`, 1800); return; }
  const cnt = [st.n0, st.n1];
  free.sort((a, b) => cnt[sideOf(a)] - cnt[sideOf(b)] || Math.hypot(seatXZ[a][0] - p[0], seatXZ[a][1] - p[1]) - Math.hypot(seatXZ[b][0] - p[0], seatXZ[b][1] - p[1]));
  onSeat(t, free[0]);
}
// 자리에서 내려오기 (경기 채널로 가는 중이었으면 그것도 그만)
function unseat() {
  if (!rsvOf(null)) kimBye(0); // 🔀 랜덤 매칭 예약 중(곧 순간이동)엔 걸어도 불러 둔 김제빵은 그대로
  if (!pz.seat) return;
  pz.seat = null;
  pz.rdy = false;
  pz.after = null;
  pz.readyAt = 0;
  if (room && !room.inGame) leaveRoom();
  pz.going = false;
  view.put(myFig());
  sendInfo();
  renderTables(true);
}
function toggleReady() {
  if (!pz.seat || room) return;
  initAudio();
  playUI('click');
  pz.rdy = !pz.rdy;
  pz.lastAct = Date.now();
  view.put(myFig());
  sendInfo();
  renderTables(true);
}
// 모두 준비 → 경기 채널로 (방장 코드). 선수 명단도 모든 PC가 같은 규칙으로 계산
function goPlay(st) {
  const players = st.seats.map((p, s) => p && { id: p.id, side: sideOf(s), slot: st.mode === '2v2' ? s % 2 : 0 }).filter(Boolean);
  const h2h = {};
  const opp = st.mode === '1v1' ? st.owners.find((p) => !p.me) : null;
  const v = opp ? h2hOf(opp.pid) : undefined;
  if (v) h2h[opp.pid] = v;
  if (!enterTable(st.host.code, !!st.host.me, st.mode, st.t, players, h2h, !!st.pro)) return;
  pz.going = true;
  renderPanel(st);
}
// 경기 채널이 끝나면 (room.js endRoom): 자리 그대로 서서 '🔁 한 판 더' (경기 중 나가기면 내려옴)
roomHooks.onEnd = (r, why) => {
  pz.going = false;
  pz.readyAt = 0;
  pz.rdy = false;
  pz.code = makeCode(); // 다음 판은 새 채널 이름으로 (같은 이름에 곧바로 다시 들어가면 서버 명단에서 빠질 때가 있음)
  pz.lastAct = Date.now();
  if (why === 'quit' || why === 'error') unseat();
  if (why === 'end' || why === 'gone') pz.after = r.inGame || r.result ? r : null;
  if (why === 'end' && r.final) { // 📜 경기 결과 한 줄 (내 기록 창 + 방장이 광장에 'res' 한 번)
    const f = r.final, ws = f.win ? f.me : 1 - f.me;
    const w = f.names[ws].filter(Boolean).map((x) => String(x).slice(0, 10)), l = f.names[1 - ws].filter(Boolean).map((x) => String(x).slice(0, 10)), sc = [f.score[ws], f.score[1 - ws]];
    if (w.length && w.length === l.length) {
      pz.myRes = resLine(w, l, sc);
      logNews(pz.myRes);
      if (r.host) pz.resOut = { k: 'res', id: myId, w, l, s: sc };
    }
  }
  if (r.inGame && r.pt != null) matchWaveOut(r.pt, r.hostM?.look || null); // 경기장이 걷히고 광장으로 (plaza.md 19장 ⓑ)
  kimBye(2000); // 경기가 끝나면 김제빵은 '앗, 빵 타겠다!' 하고 돌아감 (다시 하려면 다시 부름)
  view.put(myFig());
  sendInfo();
  renderTables(true);
  for (const ad of addons()) ad.roomEnd?.(r, why); // 🔀 랜덤 매칭: 연결 못 하면 다시 줄 섬
};
roomHooks.onResult = (r) => { if (pz.after === r) renderTables(true); };

// 경기 채널 붙기·시작 확인 + 탁구대 모습·내 자리 판 (0.2초마다, 명단이 바뀌면 바로)
function renderTables(force = false) {
  const now = performance.now() / 1000;
  if (!force && now - pz.tableT < 0.2) return;
  pz.tableT = now;
  view.setKim(AI_LOOK, AI_NAME, pz.link ? pz.kimN : 0);
  renderWho(); // 목록이 열려 있으면 자리·경기 중·15초 잠금이 바뀐 것 반영 (글자가 같으면 안 건드림)
  kimCheck();
  syncKimRuns();
  for (let t = 0; t < NT; t++) {
    const st = tableState(t);
    const off = !!st.busy;
    const seats = st.seats.map((p) => (off ? 'off' : !p ? 'empty' : p.rdy ? 'ready' : 'taken'));
    let lines, color;
    const proTag = st.n && st.pro ? ' · 숙련자' : '';
    if (st.busy) {
      const sc = bub.t === t && bub.phase !== 'off' ? bub.score : st.busy.score || [0, 0]; // 거품 안이면 실시간 점수
      lines = [`${t + 1}번 · ${st.busy.mode === '2v2' ? '2대2' : '1대1'} 경기 중 ${sc[0]} : ${sc[1]}`, '👀 불꽃 원 안으로 들어가면 관전'];
      color = '#ff5a5f';
    } else if (st.rsv) { lines = [`${t + 1}번 탁구대${proTag}`, '⚡ 빠른 매치 예약됨 · 곧 시작해요']; color = '#ffd23f'; }
    else if (st.soon || (st.mode && st.ready)) { lines = [`${t + 1}번 탁구대${proTag}`, '🏓 곧 시작해요!']; color = '#ffd23f'; }
    else if (!st.n) { lines = [`${t + 1}번 탁구대`, '빈 탁구대 · 자리를 눌러 서요']; color = '#7ad35a'; }
    else { lines = [`${t + 1}번 탁구대 · ${st.mode === '2v2' ? '2대2' : st.mode ? '1대1' : '모이는 중'}${proTag}`, `${st.n}명 · 준비 ${st.nReady}/${st.n}`]; color = '#ffd23f'; }
    view.setTable(t, { seats, lines, color, busy: !!st.busy });
  }
  const st = pz.seat ? tableState(pz.seat.t) : null;
  if (st && !room && pz.link) {
    // 같은 칸을 늦게 누른 사람(나)은 스스로 내려온다
    if (st.losers.some((p) => p.me)) { unseat(); hud.toast('그 자리는 방금 다른 사람이 섰어요', 2000); return; }
    if (st.mode && !st.busy && st.host) tablePrep(st);
    if (st.mode && st.ready && !st.busy && st.host?.code) {
      if (!pz.readyAt) pz.readyAt = now;
      else if (now - pz.readyAt >= READY_HOLD) { pz.readyAt = 0; goPlay(st); return; }
    } else pz.readyAt = 0;
  }
  renderPanel(st);
}

// 🎒 자리가 다 찬 순간(1대1·2대2) 경기 준비물 가방(matchPrep.js) — 선수 명단은 goPlay와 같은 규칙, 방장 = 처음 선 사람
// 무거운 준비(방장 배경 짓기·꾸미기 입히기)는 내가 자리에 도착해 멈춰 선 뒤 (걷는 중 멈칫하지 않게). 명단이 바뀌면 새로 쌈
function tablePrep(st) {
  const players = st.seats.map((p, s) => p && { id: p.id, side: sideOf(s), slot: st.mode === '2v2' ? s % 2 : 0, me: !!p.me }).filter(Boolean);
  const looks = new Map(st.seats.filter(Boolean).map((p) => [p.id, p.me ? myEquip() : p.kim ? AI_LOOK : pz.people.get(p.id)?.look || {}]));
  const t = st.t;
  if (!prepStart({ players, looks, hostId: st.host.id, mode: st.mode, keep: () => pz.seat?.t === t || !!room })) return;
  const w = pz.myW, p = posAt(w, Date.now());
  if (Math.hypot(p[0] - w.to[0], p[1] - w.to[1]) < 0.05) prepHeavy(); // 도착함 (이미 했으면 아무것도 안 함)
}

// 내 자리 판 (탁구대에 서 있을 때만): 누가 어디 섰는지 · 준비 · 한 판 더 · 내려오기
function renderPanel(st) {
  const el = $('pz-table');
  if (!st || !pz.seat) {
    if (pz.panelKey) { pz.panelKey = ''; el.classList.add('hidden'); el.innerHTML = ''; document.body.classList.remove('pz-seated'); }
    return;
  }
  const afkLeft = Math.ceil((afkMs() - (Date.now() - pz.lastAct)) / 1000);
  const r = pz.after;
  let tip;
  if (pz.going || room) tip = '🏓 곧 시작해요! 경기장으로 가는 중…';
  else if (st.busy) tip = '이 탁구대에서 다른 경기가 끝나기를 기다리는 중…';
  else if (!st.mode) tip = st.n === 1 ? '맞은편에 1명이 서면 1대1, 4명이 서면 2대2' : st.n === 3 ? '1명 더 오면 2대2!' : st.n0 !== st.n1 ? '양쪽에 똑같이 나눠 서야 해요' : '사람을 기다리는 중…';
  else if (!st.ready) tip = `모두 준비를 누르면 바로 시작해요 (준비 ${st.nReady}/${st.n})`;
  else tip = '모두 준비 완료!';
  if (!room && afkLeft * 1000 <= AFK_WARN) tip = `⏰ ${Math.max(0, afkLeft)}초 뒤 자리 비움으로 내려가요 · 아무 곳이나 눌러 주세요`;
  const name = (p, s) => {
    if (!p) return `<span class="pzt-seat empty t${sideOf(s)}">빈자리</span>`;
    const crown = p === st.host ? ic('crown') : '';
    return `<span class="pzt-seat t${sideOf(s)}${p.me ? ' me' : ''}${p.rdy ? ' rdy' : ''}">${crown}${esc(p.nick)}${p.me ? '<small>나</small>' : ''}${p.rdy ? ' ✅' : ''}</span>`;
  };
  const side = (k) => `<div class="pzt-side"><em class="t${k}">${TEAM_NAME[k]}</em>${[k * 2, k * 2 + 1].map((s) => name(st.seats[s], s)).join('')}</div>`;
  const label = st.mode === '2v2' ? '2대2' : st.mode ? '1대1' : `${st.n}명`;
  const res = r ? `<div class="pzt-res"><p class="pzt-result">${esc(r.result || '경기가 끝났어요')}</p><p class="coins-got">${r.result ? coinsHTML(r) : ''}</p></div>` : '';
  const busyNow = pz.going || !!room;
  const btn = busyNow ? '<button class="big" data-pzt="ready" disabled>🏓 곧 시작해요…</button>'
    : pz.rdy ? '<button class="big on" data-pzt="ready">✅ 준비 완료 <small>누르면 취소</small></button>'
    : `<button class="big" data-pzt="ready">${r ? '🔁 한 판 더' : '✋ 준비'}</button>`;
  const sideBtn = busyNow ? '' : addons().map((a) => a.afterBtn?.(st, !!r) || '').join(''); // 큰 버튼 옆 (⚡ 다시 빠른 매치, ui/quickMatch.js)
  // ⑤ 사람 구하기 · 김제빵 부르기
  let extra = '';
  if (!busyNow && !st.busy && st.n < 4) {
    const left = Math.ceil((CALL_GAP - (Date.now() - (pz.callT[st.t] || 0))) / 1000);
    extra += left > 0 ? `<button class="small" data-pzt="call" disabled>📣 ${left}초 뒤 다시 알릴 수 있어요</button>` : `<button class="small" data-pzt="call">📣 ${needText(st)} 구해요 알리기</button>`;
    const ks = kimCan(st);
    if (ks != null) {
      const wait = Math.ceil((KIM_WAIT - (Date.now() - (pz.callT[st.t] || 0))) / 1000);
      extra += !pz.callT[st.t] ? '<small class="pzt-kimtip">📣 알리고 10초 동안 아무도 안 오면 김제빵을 부를 수 있어요</small>'
        : wait > 0 ? `<small class="pzt-kimtip">🤖 ${wait}초 뒤 김제빵을 부를 수 있어요</small>` : '<button class="small kim" data-pzt="kim">🤖 김제빵 불러서 2대2</button>';
    } else if (!isVt(st.t) && !st.host?.me && st.humans === 3 && !st.kim && !st.mode) extra += '<small class="pzt-kimtip">🤖 방장이 김제빵을 부를 수 있어요</small>';
  }
  if (st.kim && st.host?.me && !busyNow) extra += '<button class="small kim" data-pzt="kimout">🥖 김제빵 내보내기</button>'; // 방장만
  if (st.kim) extra += '<small class="pzt-kimtip">🤖 김제빵이 한 자리를 채웠어요 · 전적엔 안 남고 코인은 보통 2대2와 같아요</small>';
  if (!busyNow) for (const a of addons()) extra += a.panelExtra?.(st) || ''; // 콘텐츠가 붙이는 줄 — 버튼은 data-pzt="ad:<id>:<키>"
  const ruleRow = st.host?.me && !busyNow
    ? `<div class="pzt-rule"><span class="pzt-rule-lbl">규칙</span><div class="pzt-rule-seg"><button type="button" class="small${!st.pro ? ' on' : ''}" data-pzt="rule:0">기본</button><button type="button" class="small${st.pro ? ' on' : ''}" data-pzt="rule:1">숙련자</button></div>${st.pro ? '<small class="pzt-rule-note">드롭샷 · 반박자 라이징 · 스매시 맞불</small>' : ''}</div>`
    : `<div class="pzt-rule"><span class="pzt-rule-badge${st.pro ? ' pro' : ''}">${st.pro ? '숙련자 규칙 · 드롭샷 · 라이징 · 맞불' : '기본 규칙'}</span></div>`;
  const html = `<div class="pzt-head"><b>${ic('table')} ${tName(st.t)}</b><span class="pzt-mode">${label}${st.host?.me ? ` · ${ic('crown')} 내가 방장 (내 배경으로 경기)` : ''}</span><button class="small" data-pzt="leave">내려오기</button></div>`
    + `<div class="pzt-seats">${side(0)}<i class="pzt-vs">VS</i>${side(1)}</div>${ruleRow}${res}${sideBtn ? `<div class="pzt-btns">${btn}${sideBtn}</div>` : btn}${extra ? `<div class="pzt-extra">${extra}</div>` : ''}<p class="pzt-tip">${tip}</p>`;
  if (html === pz.panelKey) return;
  pz.panelKey = html;
  el.innerHTML = html;
  el.classList.remove('hidden');
  document.body.classList.add('pz-seated'); // 무료 뽑기 선물 띠는 잠시 숨김 (자리 판과 겹침)
  // 1대1 상대 전적 미리 불러오기 (경기 전 연출 '이 판에 걸린 것')
  if (st.mode === '1v1') { const o = st.owners.find((p) => !p.me); if (o?.pid) h2hOf(o.pid); }
}
$('pz-table').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pzt]');
  if (!b || b.disabled) return;
  if (b.dataset.pzt === 'ready') toggleReady();
  else if (b.dataset.pzt === 'leave') { playUI('click'); unseat(); }
  else if (b.dataset.pzt === 'rule:0' || b.dataset.pzt === 'rule:1') {
    const st = pz.seat ? tableState(pz.seat.t) : null;
    if (!st?.host?.me || room || pz.going) return;
    const next = b.dataset.pzt === 'rule:1';
    if (pz.pro !== next) {
      pz.pro = next;
      pz.rdy = false;
      pz.readyAt = 0;
      pz.lastAct = Date.now();
      playUI('click');
      view.put(myFig());
      sendInfo();
      renderTables(true);
    }
  }
  else if (b.dataset.pzt === 'call') sendCall();
  else if (b.dataset.pzt === 'kim') callKim();
  else if (b.dataset.pzt === 'kimout') { playUI('click'); kimBye(0, (Math.random() * BREADS.length) | 0); renderTables(true); }
  else if (b.dataset.pzt.startsWith('ad:')) { const [, id, k] = b.dataset.pzt.split(':'); pz.lastAct = Date.now(); addons().find((a) => a.id === id)?.panelClick?.(k, pz.seat ? tableState(pz.seat.t) : null); renderTables(true); }
});
// 자리 비움: 탁구대에 서 있는 동안 누르기·키 입력이 있으면 '아직 있어요'
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { if (pz.seat) pz.lastAct = Date.now(); }, { passive: true });

// ───── 💬 빠른 채팅 (로켓 리그식, docs/dev/chat.md 0장 — 화면은 ui/quickChat.js, 문구는 ui/plazaChat.js) ─────
// 💬 채팅 단추 = 키캡 줄 1~0 · 숫자 두 번 = 바로 보냄 · PC는 숫자 키로 바로
function say(c) {
  const p = myPhrase(String(c));
  if (!p) return false;
  const now = performance.now() / 1000;
  if (now - pz.sayT < SAY_GAP) { hud.toast('잠깐만요, 조금 뒤에 말할 수 있어요', 1200); return false; }
  pz.sayT = now;
  const at = pinAt(String(c)); // 📍 가리키는 문구면 그 자리 (10cm 단위 정수)
  const m = { k: 'say', id: myId, c: +c };
  if (p.v) m.v = p.v;
  if (at) m.at = [Math.round(at[0] * 10), Math.round(at[1] * 10)];
  pz.link?.send(m);
  view.say(myId, p.text);
  if (at) showPin(myId, myNick(), at[0], at[1], true);
  logSay(myNick(), p.text, !account.loggedIn);
  return true;
}
// 📍 가리키기 (4단계): '🫧 여기 기포!' = 가장 가까운 기포 · '🐱 여기 고양이 있어요!' = 가장 가까운 고양이 · '📸 여기서 사진' = 내 자리
function pinAt(c) {
  const k = pinOf(c);
  if (!k) return null;
  const [x, z] = posAt(pz.myW, Date.now());
  return k === 'me' ? [x, z] : pinFind[k]?.(x, z) || null;
}
const pins = createChatPins(view.root, world.camera, world.renderer.domElement);
function showPin(id, nick, x, z, mine) { pins.add(id, nick, x, z, mine, PLAZA.heightAt?.(x, z) ?? 0); }
// 1번 상황 추천의 장면: 방금 일(경기 끝·뽑기) → 있는 곳(탁구대·선착장·부두 배·트리) → 시간(쉬는 시간 끝 5분 전·점심) → 기본
function chatCtx() {
  const now = Date.now(), lm = lastMatchInfo(), lg = account.lastGacha;
  const [x, z] = posAt(pz.myW, now);
  const dress = dressNear(x, z, now);
  if (lm && now - lm.t < 90e3) return { scene: 'end', won: lm.win };
  if (lg && now - lg.t < 90e3) return { scene: 'gacha', legend: lg.top > 0 };
  const near = (a, b, r) => Math.hypot(x - a, z - b) < r;
  if (pz.seat || PLAZA.tables.some((T) => near(T.x, T.z, 4.5))) return { scene: 'table', dress };
  if (x > PIER.x0 - 1 && x < PIER.x1 + 1 && z > PIER.z0 - 2 && z < PIER.z1 + 1) return { scene: 'pier', dress };
  if (near(BF_BOAT.x, BF_BOAT.z, 10)) return { scene: 'boat', dress };
  if (SEASON_XMAS && near(FOUNTAIN[0], FOUNTAIN[1], 9)) return { scene: 'xmas', dress };
  if (pinFind.cat?.(x, z)) return { scene: 'cat', dress }; // 🐱 8m 안에 고양이
  const b = breakAt();
  if (b) { const left = b.end - breakNow(); return { scene: left <= 5 * 60e3 ? 'break' : left > 12 * 60e3 ? 'lunch' : null, dress }; }
  return { scene: null, dress };
}
// 👗 옷 바꾼 사람 기억 (명단이 바뀔 때만 — 매 프레임 아님): id → { k: 모습 글자, at: 바꾼 시각 }
const looks = new Map();
function noteLooks(now) {
  for (const p of pz.people.values()) {
    const k = JSON.stringify(p.look || {}), o = looks.get(p.id);
    if (!o) looks.set(p.id, { k, at: 0 }); // 처음 본 모습은 '바꿈'이 아님
    else if (o.k !== k) looks.set(p.id, { k, at: now });
  }
  for (const id of looks.keys()) if (!pz.people.has(id)) looks.delete(id);
}
// 15m 안에서 5분 안에 옷을 바꾼 사람 → { legend: 전설 이상을 꼈나 } | null
function dressNear(x, z, now) {
  let best = null;
  for (const [id, o] of looks) {
    if (!o.at || now - o.at > 5 * 60e3) continue;
    const q = pz.people.get(id), a = q?.w && posAt(q.w, now);
    if (!a || Math.hypot(a[0] - x, a[1] - z) > 15) continue;
    const legend = Object.values(q.look || {}).some((v) => typeof v === 'string' && ['legend', 'myth'].includes(ITEM[v]?.grade));
    if (!best || legend) best = { legend };
  }
  return best;
}
// 🙋 콜 단추 자리: 그 사람 발밑의 화면 좌표 (안 보이면 null)
const _v = new THREE.Vector3();
function screenOf(id) {
  const g = view.charOf(id)?.group;
  if (!g || !g.visible) return null;
  _v.copy(g.position);
  view.root.localToWorld(_v);
  _v.project(world.camera);
  if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) return null;
  const r = world.renderer.domElement.getBoundingClientRect();
  return [r.left + ((_v.x + 1) / 2) * r.width, r.top + ((1 - _v.y) / 2) * r.height];
}
// 초대에 '콜!' → 그 사람이 탁구대에 서 있으면 그 탁구대 빈자리로, 아니면 그 사람 옆으로 걸어감
function acceptInvite(id) {
  const q = pz.people.get(id);
  if (!q || !pz.shown || room || game || addonBusy()) return;
  if (q.seat && !tableState(q.seat.t).busy) { if (pz.seat?.t !== q.seat.t) onTable(q.seat.t); return; }
  const a = q.w && posAt(q.w, Date.now()), me = posAt(pz.myW, Date.now());
  if (!a) return;
  const dx = me[0] - a[0], dz = me[1] - a[1], d = Math.hypot(dx, dz) || 1;
  if (d < 2) return;
  walkTo([a[0] + (dx / d) * 1.3, a[1] + (dz / d) * 1.3]);
}
const qc = initQuickChat({
  say,
  ctx: chatCtx,
  canKey: () => pz.shown && curScreen === 'lobby' && view.canInput() && !addonBusy() && !room && !game,
  emote: (k) => { initAudio(); playUI('click'); return doEmote(k); },
  openCloset: () => openDress('closet', 'emote'),
  click: () => playUI('click'),
  screenOf,
  accept: (id) => acceptInvite(id),
  match: matchChat, matchSay, muted: chatMuted, setMuted: setChatMuted, // 🏓 경기 중 (ui/matchChat.js)
});
matchChatHooks.heard = (p, c, v) => qc.heard(p, c, v, 0);
const closePhrases = () => qc.close();

$('pz-help').textContent = IS_MOBILE ? '탭: 걷기 · 끌기: 돌려 보기 · 두 손가락: 가까이/멀리' : '바닥 클릭·WASD: 걷기 · 가까이에서 E: 들어가기·탁구대에 서기 · 끌기: 돌려 보기 · 휠: 가까이/멀리';

// 👥 경기 중인 탁구 선수 (plaza/basics.md 5장): 'go'부터 광장 채널 밖이라, 방장이 로비 채널에 올린 선수 명단으로 센다.
// 김제빵·나·광장 명단에 이미 있는 사람은 빼고, 한 사람은 한 번만. { id, nick, t(탁구대 번호|null), vs(상대 이름들) }
function playingPpl() {
  if (!pz.link) return [];
  const out = [], have = new Set([myId, ...pz.people.keys(), ...pz.kimPpl.map((p) => p.id)]);
  const name = (q) => (q.id === KIM_ID ? '김제빵' : q.nick || pz.nickMem.get(q.id) || '플레이어');
  for (const r of lobbyRooms) {
    if (!r.play || !r.pl) continue;
    for (const p of r.pl) {
      if (p.id === KIM_ID || have.has(p.id)) continue;
      have.add(p.id);
      out.push({ id: p.id, nick: name(p), t: r.pt, vs: r.pl.filter((q) => q.side !== p.side).map(name) });
    }
  }
  return out.sort((a, b) => (a.t ?? 99) - (b.t ?? 99) || a.nick.localeCompare(b.nick, 'ko'));
}
function renderCount() {
  pz.playing = playingPpl();
  pz.playKey = JSON.stringify(pz.playing);
  $('pz-count').textContent = pz.full ? `👥 광장이 꽉 찼어요 (${PLAZA_MAX}명)` : `👥 광장 ${pz.link ? pz.people.size + pz.kimN + pz.playing.length + 1 : 1}명`;
  renderWho();
}

// 지금 광장이 화면에 보이나 (로비 화면)
// 랭킹·꾸미기 창도 광장 위에 뜬다 (plaza.md 19장: 광장은 사라지지 않는다).
// 꾸미기에서 배경·탁구대·탁구공을 입어 보는 동안만 예전처럼 그 경기장을 보여 준다
const ARENA_CATS = ['bg', 'table', 'ball'];
const arenaPreview = () => curScreen === 'dress' && !!preview && (!!preview.arena || ARENA_CATS.some((c) => (preview.look?.[c] || null) !== (myEquip()[c] || null)));
// curScreen '' = 막 열려서 자동 로그인을 기다리는 중 (서버 응답 전): 이때도 광장을 로그인 화면처럼 보여 준다
// (예전엔 이 사이에 옛 체육관 랠리가 잠깐 보였다가 광장으로 바뀌었음 — 11/25 사용자 제보)
export const plazaShown = () => !game && ['', 'lobby', 'dress', 'rank', 'login', 'pin-change'].includes(curScreen) && !arenaPreview(); // 로그인 화면 배경도 광장 (19장 ⓐ')

// 매 프레임 (main.js): 광장 채널 붙기/빠지기 + 광장이 보이면 그리기. 광장을 그렸으면 true
export function plazaFrame(now) {
  let pt = pnow();
  // 광장 채널: 광장·상점·꾸미기·랭킹 화면에 있을 때만 (탁구대에서 경기 채널로 가는 중에도 — 시작할 때까지).
  // 경기(혼자 하기 포함)·관전·로그인 화면에서는 빠진다 → 경기 중 선수는 광장 메시지를 하나도 안 주고받는다
  // 김제빵 탁구대 혼자 하기(네트워크 안 씀)는 광장에 남아 '도전 중'만 알린다 (그동안 광장은 그리지 않음)
  const want = !pz.full && !room?.inGame && (inAI() ? curScreen === 'hud' : !game && ['lobby', 'dress', 'rank'].includes(curScreen));
  if (want && !pz.link) connect();
  else if (!want && pz.link) disconnect();
  if (curScreen === 'login' && pz.seat) unseat(); // 로그아웃
  // 꾸미기·칭호·닉네임이 바뀌었으면 명단 정보 고치기 (1초마다 확인)
  if (pz.link && now - pz.infoCheckT > 1) {
    pz.infoCheckT = now;
    askMissing();
    const k = infoKey();
    if (k !== pz.infoKey) { pz.infoKey = k; view.put(myFig()); pz.link.track(myInfo()); sendInfo(); } // 이름·꾸미기는 명단(4초에 한 번까지), 연승은 상태
  }
  // 👥 경기 중인 선수가 바뀌었으면 '광장 N명' 다시 (로비 채널은 따로 와서 1초마다 확인)
  if (now - pz.playT > 1) { pz.playT = now; if (JSON.stringify(playingPpl()) !== pz.playKey) renderCount(); }
  if (pz.link && performance.now() - pz.beatT > BEAT) beat(); // 가끔 내 상태를 다시
  // 자리 비움 (1분)
  if (pz.seat && !room && Date.now() - pz.lastAct > afkMs()) { const m = afkMs() / 60000; stepOff(); hud.toast(`${m}분 동안 아무것도 안 해서 탁구대에서 내려왔어요`, 2800); }
  // 꾸미기에서 배경·탁구대·탁구공을 입어 보러 들어가고 나올 때: 툭 바뀌지 않게 살짝 밝아지며
  const apv = arenaPreview();
  if (apv !== pz.apv) { pz.apv = apv; world.renderer.domElement.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }); }
  const shown = plazaShown();
  // 혼자 하기가 끝나 광장으로: 경기장이 걷히며 광장 (19장 ⓓ)
  if (pz.aiT && !inAI()) { pz.aiT = false; if (shown) matchWaveOut('kim', myEquip()); }
  world.setPlaza(shown && !bubbleArena()); // 경기장 거품 안(또는 물결 중)이면 경기장 배경 (plazaBubble.js가 둘을 섞음)
  // 김제빵 탁구대 가까이(6m) 오면 경기 배경·물결 그림 준비를 미리 (누르자마자 시작해도 첫 판 멈춤 없게, 배경마다 한 번)
  plap('광장 준비(접속·명단·화면 전환)', pt); pt = pnow();
  if (shown && !game) { const p = pz.myW && posAt(pz.myW, Date.now()), k = PLAZA.kim.spot, near = !!p && Math.hypot(p[0] - k[0], p[1] - k[1]) < 6; if (near && !room) warmWave(); waveArm(near || !!room || prepBusy()); }
  plap('경기 배경 미리 준비(김제빵 6m)', pt); pt = pnow();
  if (shown !== pz.shown) {
    pz.shown = shown;
    view.setVisible(shown);
    winFresh(shown); // 광장이 막 보이기 시작함 → 카메라를 날리지 않고 바로 그 자리에
    if (shown) {
      view.put(myFig());
      world.setBall([0, -9, 0], false);
      world.ring.visible = false;
      world.aim.visible = false;
      renderCount();
      renderTables(true);
    } else {
      qc.hide(); // 로비 캐릭터는 로비·경기 화면이 다시 켠다 (💬 콜 단추도 닫음)
    }
  }
  if (!shown) { for (const a of addons()) a.hidden?.(); bubbleStop(); if (!arenaPreview()) view.setInput(true); plap('광장 준비(접속·명단·화면 전환)', pt); return false; }
  // 대기화면(curScreen '') 중 자동 로그인이 끝나면 내 꾸미기 모습을 미리 입혀 굽기(bakeChar)까지 끝내 둔다
  if (curScreen === '' && account.loggedIn && !pz.authedPut) { pz.authedPut = true; view.put(myFig()); }
  if (!bubbleArena()) for (const side of world.team) for (const c of side) c.group.visible = false; // 랠리하는 로비 캐릭터는 숨김
  // 걷는 중: 한 구간이 끝나면 다음 구간, 다 왔으면 도착해서 할 일 (가게 열기·혼자 하기)
  const nowMs = Date.now();
  keys.frame(nowMs);
  let p = posAt(pz.myW, nowMs);
  // 클릭으로 걷던 중에 빠르기가 바뀌면(❄️ 눈덩이 모으기) 지금 자리에서 같은 곳으로 새 구간 (WASD는 keys.frame이 알아서)
  if (!keys.moving && Math.hypot(p[0] - pz.myW.to[0], p[1] - pz.myW.to[1]) > 0.05) {
    const v = walkMul();
    if ((pz.myW.v || 1) !== v) { stepWalk(p, pz.myW.to, nowMs); p = posAt(pz.myW, nowMs); }
  }
  if (Math.hypot(p[0] - pz.myW.to[0], p[1] - pz.myW.to[1]) < 0.02) {
    if (pz.route.length) stepWalk(p, pz.route.shift(), nowMs);
    else if (pz.pending) { const f = pz.pending; pz.pending = null; f(); }
  }
  plap('광장 준비(접속·명단·화면 전환)', pt); pt = pnow();
  renderTables();
  plap('탁구대 표시', pt); pt = pnow();
  windowFrame(p, { view, pz, myFig, myLook, busy: addonBusy(), hideMe: addonHides(), gacha: gachaFocus(performance.now() / 1000), photo: photoFocus(), cut: addonCam() });
  plap('카메라·창', pt);
  // 😀 옷장에서 고른 감정표현을 내 캐릭터가 해 봄 (내 화면에서만, 고를 때마다 처음부터)
  const emo = (curScreen === 'dress' && preview?.emote) || null, ek = emo ? `${emo.id}@${emo.at}` : '';
  if (ek !== pz.emoKey) { pz.emoKey = ek; view.emote(myId, emo?.id || null, { sound: true }); }
  pt = pnow();
  view.update(now, myId);
  plap('사람들 움직임', pt);
  const walking = pz.route.length > 0 || Math.hypot(p[0] - pz.myW.to[0], p[1] - pz.myW.to[1]) > 0.05;
  for (const a of addons()) { if (!a.frame) continue; pt = pnow(); a.frame(now, p, walking); plap('콘텐츠 ' + a.id, pt); }
  qc.frame(); // 💬 🙋 콜 단추 자리 (있을 때만)
  pins.frame(pz.shown && curScreen === 'lobby'); // 💬 📍 가리키기 (있을 때만)
  pt = pnow();
  autoNews();
  plap('새 소식 창', pt);
  sky ||= createPlazaSky(world);
  pt = pnow();
  sky.update(now);
  plap('하늘·날씨·바다', pt); pt = pnow();
  gachaFrame(now);
  boardsFrame(now); // 시계탑·쉬는 시간 판·전광판 글자 (광장 20장 ②)
  plap('뽑기·전광판', pt);
  // 경기장 거품 (plaza.md 16장): 경기 중인 탁구대 원(6m) 안으로 들어가면 그 경기장으로, 8m 밖이면 광장으로
  const busyOf = (t) => lobbyRooms.find((r) => r.pt === t && r.play && r.pl) || null;
  const busy = pz.watch ? [] : PLAZA.tables.map((_, t) => busyOf(t));
  if (pz.watch) busy[pz.watch] = busyOf(pz.watch); // 👀 마을 쉼터 관전 (watchOn)
  const dt = Math.min(0.1, now - (pz.lastNow || now));
  pz.lastNow = now;
  pt = pnow();
  bubbleFrame(view, now, dt, p, busy, !!pz.link && !room && !pz.seat, rememberPlazaEnv());
  plap('경기장 거품', pt);
  return true;
}

// ⓒ 뽑기방 문으로 들어가기 (ui/plazaGacha.js): 광장이 보일 때만
dressHooks.gachaIntro = () => (plazaShown() ? gachaIntro() : null);

// 점검·디버그용
// 광장에 붙는 콘텐츠가 쓰는 광장 정보 (ui/plazaAddons.js)
Object.assign(plazaApi, {
  view, people: () => pz.people, online: () => new Set([...pz.people.values(), ...pz.kimPpl, ...pz.playing].filter((p) => p.nick && !p.guest).map((p) => p.nick)), // 접속한 회원 닉네임 (경기·김제빵 중도)
  goPerson, who: whoList, // 👥 나 말고 접속한 모든 사람과 지금 있는 곳 (🏘️ 마을의 사람 목록)
  seat: () => pz.seat, myId: () => myId, chat: qc, // 💬 빠른 채팅 (🏠 내 집·🎣 낚시가 setHost로 빌려 씀)
  send: (m) => pz.link?.send({ ...m, id: myId }), sendInfo, say,
  skyBox: () => (sky ||= createPlazaSky(world)), // 📖 독서실 창밖 사진 (games/study/plazaShot.js)
  sky: () => sky?.label?.() || '', // '☀️ 한낮 · 맑음 · …' (🌙 조용한 HUD의 '한낮, 12명')
  raining: () => !!sky && /비|소나기/.test(sky.label?.() || ''),
  walkTo, pos: () => posAt(pz.myW, Date.now()), walkNear,
  // 지금 걸어가서 할 일(walkTo의 then) · 남은 길(m) — 🎣 걸어가서 던지기가 끝까지 가는지, 언제 카메라를 이어갈지
  pending: () => pz.pending,
  left: () => { let a = posAt(pz.myW, Date.now()), d = 0; for (const b of [pz.myW.to, ...pz.route]) { d += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; } return d; },
  // 🧭 처음 할 일 카드 '가기 ›' (ui/firstSteps.js): 김제빵 탁구대 · 가게(shop 뽑기방 · closet 옷장)로 걸어가서 열기
  kim: onKim,
  onSpot, onTable, canWalk, // ⌨️ E 상호작용 (ui/plazaNearE.js)
  // 🏓 겨울 마을 쉼터 탁구대 (games/village/shelterPlay.js): 자리에 서기 · 광장 3D가 쉬는 동안의 자리 판·준비·자리 비움 · 경기 뒤 광장 채널 다시 붙기
  sitNear: (t, p) => sitNear(t, p, PARK_SEATS), sitAt: onSeat, room: () => room,
  tableTick: () => {
    if (pz.link && performance.now() - pz.beatT > BEAT) { beat(); askMissing(); }
    if (pz.seat && !room && Date.now() - pz.lastAct > afkMs()) { unseat(); hud.toast('1분 동안 아무것도 안 해서 탁구대에서 내려왔어요', 2800); }
    renderTables();
  },
  // 👀 쉼터 경기 관전 (village.md 31장): 거품 관전을 그대로 씀. 광장에선 쉼터를 탁구대 VT_AT 자리로 치고 걸음 (p = 탁구대 기준 [x, z], yaw = 보는 쪽)
  bub, inBubble: () => bub.phase !== 'off', watching: () => pz.watch,
  watchOn: (t, p, yaw) => {
    if (!pz.watch) { pz.watchW = pz.myW; bub.block = ''; } // 돌아갈 광장 자리
    pz.watch = t; const T = PLAZA.tables[VT_AT], q = [T.x + p[0], T.z + p[1]];
    pz.route = []; pz.pending = null; pz.face = null; pz.myW = { from: q, to: q, t: Date.now() };
    view.put(myFig()); const f = view.figs.get(myId); if (f) { f.yaw = yaw; f.disp = [...q]; }
    view.resetCam(true); rebuild(); sendInfo();
  },
  watchAt: () => { const T = PLAZA.tables[VT_AT], q = posAt(pz.myW, Date.now()); return { p: [q[0] - T.x, q[1] - T.z], yaw: view.cam.yaw }; },
  watchOff: () => {
    if (!pz.watch) return;
    bubbleStop(); pz.watch = 0; pz.route = []; pz.pending = null; pz.myW = pz.watchW; pz.watchW = null;
    view.put(myFig()); view.resetCam(true); rebuild(); sendInfo();
  },
  join: () => { if (!pz.link && !pz.full) connect(); },
  goShop: (id) => { const s = PLAZA.shops.find((x) => x.id === id); if (s) goShop(s); },
  // 🎂 도장판 '바로 가기' (ui/anniv.js): 그 자리를 누른 것과 같음 (트럭·횟집·주차장·트리·배) · 경기 중인 탁구대로 가서 관전 (없으면 false)
  spot: (id) => { const sp = PLAZA.spots.find((x) => x.id === id); if (sp) onSpot(sp, [0, 0, 0]); return !!sp; },
  watchAny: () => { for (let t = 0; t < NT; t++) if (tableState(t).busy) { onTable(t); return true; } return false; },
  // 🔀 랜덤 매칭 (ui/randomMatch.js)
  tables: () => Array.from({ length: NT }, (_, t) => tableState(t)), connected: () => !!pz.link, busy: () => !!room || !!game, unseat,
  stepOff, // 🔀 다시 랜덤 등: 탁구대에서 내려와 2.5m 옆으로
  place: rmPlace, jump: rmJump, pulled: () => (pulled && performance.now() - pulled.t < 1500 ? pulled.msg : null), inGame: () => !!room?.inGame, after: () => !!pz.after, resetCam: () => view.resetCam(true), table: tableState, renderTables: () => renderTables(true),
  // 🔀 탁구대에서 모으기가 끝나면 서 있던 사람은 바로 준비 완료 (다 모이면 바로 시작)
  isReady: () => !!pz.rdy, refresh: () => rebuild(), // 🚗 숨기는 사람이 바뀌었을 때 (같이 차 타는 장면)
  setReady: () => { if (!pz.seat || room || pz.rdy) return; pz.rdy = true; pz.lastAct = Date.now(); view.put(myFig()); sendInfo(); renderTables(true); },
});
// 🔀 랜덤 매칭 GO: 예약된 자리로 순간이동 + 준비 완료 (하던 낚시·09시·창은 닫힘 — 낚시는 자리가 생기면 저절로 멈춤, ui/fishing.js)
function rmPrep() {
  if (room || game || curScreen === 'login') return false;
  if (document.body.classList.contains('cover-on')) postMessage({ smash: 'until09-back', why: 'rm' }, location.origin); // 09시 덮개 닫기 (games/commute/plazaCommute.js)
  for (const a of addons()) a.yieldTo?.(); // 🏠 내 집 등 화면을 맡은 콘텐츠가 스스로 나옴
  if (curScreen === 'dress' || curScreen === 'rank') closeWindow();
  if (bubbleSeated()) setSeated(false);
  $('pz-pop').classList.add('hidden'); $('pz-invite').classList.add('hidden'); qc.hide(); closeKimChooser();
  return true;
}
function rmPlace(seat) {
  if (!rmPrep()) return false;
  const [x, z] = PLAZA.tables[seat.t].seats[seat.s];
  pz.seat = { t: seat.t, s: seat.s, at: seat.at };
  if (seat?.pro != null) pz.pro = !!seat.pro;
  pz.rdy = true; pz.after = null; pz.readyAt = 0; pz.lastAct = Date.now(); pz.face = null;
  pz.route = []; pz.pending = null;
  pz.myW = { from: [x, z], to: [x, z], t: Date.now() };
  view.resetCam();
  view.put(myFig());
  sendInfo();
  renderTables(true);
  return true;
}
// 🔀 랜덤 매칭 GO로 탁구대가 아닌 곳(🐋 대어잡이 배 옆 부두)으로 순간이동 — 낚시는 pulled()를 보고 멈춤 (ui/fishing.js)
let pulled = null;
function rmJump([x, z], msg = '') {
  if (!rmPrep()) return false;
  if (pz.seat) unseat();
  pz.lastAct = Date.now(); pz.face = null; pz.route = []; pz.pending = null;
  pz.myW = { from: [x, z], to: [x, z], t: Date.now() };
  pulled = { msg, t: performance.now() };
  view.resetCam();
  view.put(myFig());
  sendInfo();
  return true;
}

export const plazaDebug = {
  pz, myId, keys, spot: onSpot, view, get sky() { return sky; }, walkTo, say, get pins() { return pins; }, chatCtx, PHRASES, phraseText, log: logDebug, fakeList: (list) => onList(pz.link, list), fakeState: (m) => onState(m), fakeMsg: (m) => onMsg(pz.link, m), get kimN() { return pz.kimN; },
  bubble: bub, get mwave() { return matchWaveDebug(); }, seat: setSeated, call: sendCall, callKim, person: onPerson, invite: sendInvite, sit: onSeat, table: onTable, kim: onKim, ready: toggleReady, unseat, state: tableState, afk: () => { pz.lastAct -= AFK_MS + 1000; },
};
