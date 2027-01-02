// PIN 계정: 진짜 정보는 서버(Supabase DB, supabase/01_accounts.sql)에 있고,
// 브라우저에는 '로그인 열쇠(토큰)'만 기억한다. 열쇠가 지워져도 닉네임+PIN으로 다시 로그인하면 된다.
// 서버 설정이 없으면(로컬 테스트) 브라우저 안의 가짜 서버(src/localServer.js)로 똑같이 동작한다.
import { IS_TEST, ONLINE, getClient } from './net.js';
import { ANNIV_EVENT_SID, annivOn } from './anniv/rules.js'; // 128 🎂
import { isBadNick } from './nickRules.js';
import { koreaDay } from './missions.js';
import { nowMs } from './breaks.js';
import { period, periodKey, setNewsWx, setSold } from './games/fishing/market.js';
import { setSaleOff } from './items.js';
import { GEAR, gearState } from './games/fishing/gear.js'; // 🎣 낚시 아이템 해금 (165)

let localSrvLoad = null;
const getLocalServer = () => (localSrvLoad ||= import('./localServer.js').then((m) => m.localServer).catch((e) => { localSrvLoad = null; throw e; }));

// ?acct=2 처럼 주소에 붙이면 열쇠를 따로 보관한다 (한 브라우저에서 탭마다 다른 계정으로 테스트할 때)
const ACCT = new URLSearchParams(location.search).get('acct');
const TOKEN_KEY = 'smash-token' + (ACCT ? `-${ACCT}` : '');
let myTok = '';
const NICK_KEY = 'smash-nick'; // 마지막에 쓴 닉네임 (입력칸 미리 채우기용)

export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

// 현재 사용자. guest면 기록이 저장되지 않는다.
// player(로그인했을 때만) = { id(선수 번호), nick, wins_1v1, losses_1v1, wins_2v2, losses_2v2, best_rally, coins, win_streak }
export const account = { nick: store.get(NICK_KEY) || '', guest: true, loggedIn: false, player: null };

export const lastNick = () => store.get(NICK_KEY) || '';
export const cleanNick = (s) => String(s || '').trim().slice(0, 10);
export const validPin = (s) => /^[0-9]{4}$/.test(s);

// 🔀 랜덤 매칭 3단계: 줄 선 사람들 실력 (SQL 62, 0~1 · 판이 없으면 0.5). 실패하면 null → 모두 '중간'으로
export async function rmSkill(ids) {
  const r = await call('pingpong_rm_skill', { p_ids: ids });
  return r?.status === 'ok' && r.skill && typeof r.skill === 'object' ? r.skill : null;
}
async function call(fn, args) {
  try {
    if (!ONLINE) return (await getLocalServer())(fn, args);
    const { data, error } = await getClient().rpc(fn, args);
    if (error) throw error;
    return data || { status: 'error' };
  } catch (e) {
    console.warn('[account]', fn, e);
    return { status: 'error' };
  }
}

const EMPTY_STATS = { wins_1v1: 0, losses_1v1: 0, wins_2v2: 0, losses_2v2: 0, best_rally: 0, coins: 0, win_streak: 0, pieces: 0, equip: {}, title: null };
function setUser(player, token) {
  account.player = { ...EMPTY_STATS, ...player };
  account.shop = null; account.gearProg = null;
  account.outfitSets = null;
  account.home = null;
  account.npc = null;
  account.furn = null;
  account.ach = null;
  account.nick = player.nick;
  account.guest = false;
  account.loggedIn = true;
  if (token) { store.set(TOKEN_KEY, token); myTok = token; }
  store.set(NICK_KEY, player.nick);
  account.chat = null;
  chatMe(); // 💬 채팅 숫자 문구 — 로그인할 때 한 번
}

// 자동 로그인. 'ok' | 'none'(열쇠 없음·만료) | 'error'(서버 연결 실패 — 열쇠는 그대로 둔다)
export async function autoLogin() {
  const token = store.get(TOKEN_KEY);
  if (!token) return 'none';
  const r = await call('pingpong_me', { p_token: token });
  if (r.status === 'ok') { myTok = token; setUser(r.player); return 'ok'; }
  if (r.status === 'no_session') { store.set(TOKEN_KEY, null); sessionLost = true; return 'none'; } // E-09: 열쇠가 있었는데 서버가 모른다 = 로그인이 풀림
  return 'error';
}
// 🪑 중복 접속 (151, ui/seat.js): take = 이 화면이 자리를 가져감 / 아니면 아직 내 자리인지 물어보기. ok | taken | no_session | error
export const seatCall = (seat, take) => call('pingpong_seat', { p_token: token(), p_env: IS_TEST ? 'test' : 'main', p_seat: seat, p_take: take });
// 내 숫자(코인·전적)만 다시 불러오기 — 상점·업적 목록은 그대로 (🐋 대어잡이 덮개에서 돌아올 때, supabase/105)
export async function refreshMe() {
  if (!account.loggedIn) return false;
  const r = await call('pingpong_me', { p_token: token() });
  if (r.status !== 'ok') return false;
  account.player = { ...account.player, ...r.player };
  return true;
}
// E-09: 자동 로그인 때 '로그인이 풀림'이었는지 한 번만 알려 준다 (로그인 화면이 안내 문구를 띄우고 지움)
let sessionLost = false;
export function takeSessionLost() { const v = sessionLost; sessionLost = false; return v; }

// 95 ⛔ 정지 안내 문구 (로그인·PIN 복구 결과 banned(until, forever) — 서버는 PIN·코드가 맞을 때만 알려 줌)
export function bannedText(r) {
  if (r?.forever || !r?.until) return '이용이 정지됐어요 (무기한)';
  const d = new Date(r.until);
  if (isNaN(d)) return '이용이 정지됐어요';
  const hm = `${d.getHours()}시${d.getMinutes() ? ` ${d.getMinutes()}분` : ''}`;
  return `이용이 정지됐어요 (${d.getMonth() + 1}월 ${d.getDate()}일 ${hm}까지)`;
}

// 로그인. 결과 status: ok | no_user | wrong_pin(left) | locked(wait) | banned(until, forever) | error
export async function login(nick, pin) {
  const r = await call('pingpong_login', { p_nick: cleanNick(nick), p_pin: pin });
  if (r.status === 'ok') setUser(r.player, r.token);
  return r;
}

// 가입. 결과 status: ok | taken | bad_nick | bad_pin | error
export async function signup(nick, pin) {
  const r = await call('pingpong_signup', { p_nick: cleanNick(nick), p_pin: pin });
  if (r.status === 'ok') setUser(r.player, r.token);
  return r;
}

// 👤 손님 닉네임 검사 (87, N-01): ok | bad_nick(길이·금칙어) | taken(회원 닉네임). 서버에 못 물어보면 이 PC의 금칙어만 보고 ok
export async function checkGuestNick(nick) {
  const n = cleanNick(nick);
  if (!n || isBadNick(n)) return 'bad_nick';
  const r = await call('pingpong_guest_nick', { p_nick: n });
  return r.status === 'bad_nick' || r.status === 'taken' ? r.status : 'ok';
}

export function playAsGuest(nick) {
  account.player = null;
  account.myRanks = null;
  account.nick = cleanNick(nick) || '플레이어';
  account.guest = true;
  account.loggedIn = false; account.chat = null;
  store.set(NICK_KEY, account.nick);
}

function clearLogin() {
  store.set(TOKEN_KEY, null); myTok = '';
  account.guest = true;
  account.loggedIn = false; account.chat = null;
  account.player = null;
  account.myRanks = null;
  account.shop = null; account.gearProg = null;
  account.npc = null;
  account.ach = null;
  account.missions = null;
}

export async function logout() {
  const token = myTok;
  clearLogin();
  if (token) await call('pingpong_logout', { p_token: token });
}

// 📵 모든 기기에서 로그아웃 (S-07, 서버 86 pingpong_logout_all). 결과 status: ok | no_session | error
//  ok·no_session이면 이 기기도 로그아웃. error(서버 연결 실패)면 다른 기기가 안 풀렸을 수 있으니 이 기기도 그대로 둔다
export async function logoutAll() {
  const r = await call('pingpong_logout_all', { p_token: token() });
  if (r.status === 'ok' || r.status === 'no_session') clearLogin();
  return r;
}

// PIN 바꾸기. 결과 status: ok | bad_pin | wrong_pin | need_old_pin | no_session | error
// 86: 서버가 기존 PIN 검증을 필수로 하므로 3인자 RPC를 부른다.
export async function changePin(newPin, oldPin) {
  const r = await call('pingpong_change_pin', { p_token: myTok, p_old_pin: oldPin || '', p_new_pin: newPin });
  if (r.status === 'no_session') { store.set(TOKEN_KEY, null); myTok = ''; account.guest = true; account.loggedIn = false; }
  return r;
}

/* ───────── 🔑 복구 코드 (서버 89·95, HANDOVER N-04·L-19, docs/dev/accounts.md 1-1) ───────── */
// 화면에 보일 모양: 'K7QF2M9X'·'k7qf-2m9x' → 'K7QF-2M9X'
export const fmtRecCode = (c) => { const v = String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); return v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4, 8)}` : v; };
// 만들어 둔 적 있나? { status: ok(has, made_at) | no_session | error }
export const recoverInfo = () => call('pingpong_recover_info', { p_token: token() });
// 만들기·새로 만들기 (현재 PIN 필요, 예전 코드는 못 씀). { status: ok(code) | wrong_pin(left) | locked(wait) | no_session | error }
export async function recoverCode(pin) {
  const r = await call('pingpong_recover_code', { p_token: token(), p_pin: pin });
  if (r.status === 'no_session') clearLogin();
  return r;
}
// PIN을 잊었어요: 맞으면 새 PIN + 다른 기기 모두 로그아웃 + 로그인 + 새 코드.
// { status: ok(token, player, code) | no_user | no_code | wrong_code(left) | locked(wait) | bad_pin | banned(until, forever) | error }
export async function recover(nick, code, newPin) {
  const r = await call('pingpong_recover', { p_nick: cleanNick(nick), p_code: code, p_new_pin: newPin });
  if (r.status === 'ok') setUser(r.player, r.token);
  return r;
}

/* ───────── 전적 ───────── */
// 이 탭이 로그인한 열쇠 — 열쇠 칸(localStorage)은 같은 브라우저 탭끼리 함께 쓰므로, 다른 탭이 다른 계정으로 로그인해도
// 이 탭은 처음 로그인한 계정 그대로 (12/19: 한 브라우저 두 탭으로 놀러 오기 시험 → 주인 탭이 친구 계정으로 서버를 불러 '집이 없어요'·수조 no_tank)
const token = () => myTok;
// 같은 브라우저 다른 탭에서 로그인·로그아웃이 바뀌면 알려 줌 (이 탭은 그대로지만, 다른 탭의 로그아웃은 이 탭 로그인도 서버에서 끊음)
try {
  addEventListener('storage', (e) => {
    if (e.key !== TOKEN_KEY || !account.loggedIn || (e.newValue || '') === myTok) return;
    import('./ui/hud.js').then(({ hud }) => hud.toast(e.newValue
      ? `👥 다른 탭에서 다른 계정으로 로그인했어요 · 이 탭은 그대로 ${account.nick}님이에요`
      : '👥 다른 탭에서 로그아웃했어요 · 이 탭도 로그인이 풀렸을 수 있어요 (새로고침)', 4200)).catch(() => {});
  });
} catch {}

// 경기 번호 만들기 (방장이 'go'에 실어 보낸다)
export function newMatchId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// 경기 입장 (supabase/13_match_check.sql). 경기가 시작될 때 각자 자기 열쇠로. side = 내 팀(0|1)
export async function matchJoin(matchId, mode, side) {
  if (!account.loggedIn || !matchId) return { status: 'guest' };
  return call('pingpong_match_join', { p_token: token(), p_match: matchId, p_mode: mode, p_side: side });
}

// 김제빵 낀 2대2 표시 (supabase/27): 전적·랭킹·연승에 안 들어가고 코인은 보통 2대2와 같게
export async function matchKim(matchId) {
  if (!account.loggedIn || !matchId) return { status: 'guest' };
  return call('pingpong_match_kim', { p_token: token(), p_match: matchId });
}

// 경기 결과 기록 + 코인 정산 (내 결과만, 입장한 경기만). bonus = { perfect3, rally10 } 이번 경기에서 한 횟수
// 상대 전적·같은 상대 판 수는 서버가 경기 입장 기록으로 정한다
// 결과 { status, player, h2h, coins: { total, items: [{ label, coins }] } }
// 32: 상대 쪽에 로그인한 사람이 있으면 서버가 상대 결과를 기다리며 'wait'를 준다 → 1.5초마다 다시 (서버가 20초 뒤엔 내 말대로 정산)
// onWait(r): 기다리는 동안 한 번씩 (화면에 '상대 결과 확인 중…')
// quit = { pts } : 107 경기 중 누가 나가서 끝난 판 (pts = 그때까지 둘이 합친 점수, 5점 미만이면 서버가 'short')
export async function matchFinish(matchId, won, bonus, onWait = null, quit = null) {
  if (!account.loggedIn) return { status: 'guest' };
  let r;
  for (let i = 0; i < 30; i++) {
    r = await call('pingpong_match_result', { // 32: 새 함수 (옛 pingpong_match_finish는 main 배포본용, 33로 닫음)
      p_token: token(), p_match: matchId, p_won: won,
      p_perfect3: bonus.perfect3 | 0, p_rally10: bonus.rally10 | 0,
      ...(quit ? { p_quit: true, p_pts: quit.pts | 0 } : {}), // 107: 나가서 끝난 판만 (보통 판은 옛 5칸 그대로)
    });
    if (r.status !== 'wait') break;
    onWait?.(r);
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  if (r.status === 'ok') { account.player = { ...EMPTY_STATS, ...r.player }; chatMe(); } // 💬 '오늘 O승 O패' 새로
  return r;
}

// 💬 광장 채팅 숫자 문구 (69_chat_me.sql, plaza/basics.md 2-2): 로그인할 때·내 경기가 끝났을 때만 한 번씩 (채팅 창을 열 때는 안 부름)
// account.chat = { w, l (오늘 승패), fishN (오늘 잡은 수), fish: { id, cm } | null (가장 긴 물고기), eb: { 코스: 무한모드 최고 초 } } · null = 모름(손님·69 전 서버)
account.chat = null;
export async function chatMe() {
  if (!account.loggedIn) return null;
  const r = await call('pingpong_chat_me', { p_token: token() });
  if (r.status !== 'ok' || !account.loggedIn) return null;
  const n = (x) => Math.max(0, Math.floor(+x || 0));
  account.chat = { w: n(r.w), l: n(r.l), fishN: n(r.fish_n), fish: r.fish?.id ? { id: r.fish.id, cm: +r.fish.cm || 0 } : null, eb: r.eb && typeof r.eb === 'object' ? r.eb : {} };
  return account.chat;
}

// 하루 첫 접속 코인. 결과 받은 코인 수 (오늘 이미 받았거나 실패하면 0)
export async function claimDaily() {
  if (!account.loggedIn) return 0;
  const r = await call('pingpong_daily', { p_token: token() });
  if (r.status !== 'ok') return 0;
  account.player = { ...EMPTY_STATS, ...r.player };
  return r.coins || 0;
}

/* ───────── 오늘의 미션 (supabase/21_missions.sql, src/missions.js) ───────── */
// account.missions = { day, list: [{ id, done }], cheer } (로비에서 불러온다. 서버에 21이 없으면 null)
account.missions = null;
function takeMissions(r) {
  if (r.status !== 'ok') return r;
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (r.missions) account.missions = r.missions;
  return r;
}
export async function loadMissions() {
  if (!account.loggedIn) { account.missions = null; return null; }
  const r = takeMissions(await call('pingpong_missions', { p_token: token() }));
  return r.status === 'ok' ? account.missions : null;
}
// 경기 미션 확인 (matchFinish 다음에, 같은 경기 한 번만). 결과 { status, new: [id], all, coins }
export async function missionMatch(matchId, bonus) {
  if (!account.loggedIn || !matchId) return { status: 'guest' };
  return takeMissions(await call('pingpong_mission_match', {
    p_token: token(), p_match: matchId, p_perfect3: bonus.perfect3 | 0, p_rally10: bonus.rally10 | 0,
  }));
}
// 관전 응원 한 번 (오늘 응원 미션이 있고 아직 안 깼을 때만 부른다)
export function missionOpen(id) {
  const m = account.loggedIn && account.missions;
  return !!m && m.day === koreaDay() && Array.isArray(m.list) && m.list.some((x) => x.id === id && !x.done);
}
export const cheerMissionOpen = () => missionOpen('cheer3');
export async function missionCheer() {
  if (!cheerMissionOpen()) return { status: 'skip' };
  return takeMissions(await call('pingpong_mission_cheer', { p_token: token() }));
}
// 115: DB 기록 기반 미션 즉시 확인 (09시·낚시·판매·대어잡이·소원/공감·선물상자)
export async function missionSync() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeMissions(await call('pingpong_mission_sync', { p_token: token() }));
}
// 115: 광장 크리스마스 미션 이벤트 (오늘 내 목록에 있고 안 깬 것만 서버로)
export async function missionEvent(kind) {
  if (!missionOpen(kind)) return { status: 'skip' };
  return takeMissions(await call('pingpong_mission_event', { p_token: token(), p_kind: kind }));
}

// 128 🎂 한 달 기념 도장판 (docs/dev/anniversary.md). 결과를 account.anniv에 두고, new = 이번에 새로 찍힌 칸 → 'anniv' 이벤트로 알림
// (도장판 창·광장 한 줄·'쾅!' 알림은 2단계에서 이 이벤트를 듣는다)
function takeAnniv(r) {
  if (r?.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (r?.status === 'ok') {
    account.anniv = r;
    if (r.new?.length || r.claimed) globalThis.dispatchEvent?.(new CustomEvent('anniv', { detail: r }));
  }
  return r || { status: 'error' };
}
// 159 🧭 숨은 단골들 (docs/dev/npc.md): account.npc = { id: { step(끝낸 수), on(받았나), n, goal } } · null = 아직 안 읽음 · false = 서버에 없음(SQL 전)
function takeNpc(r) {
  if (r?.status === 'ok') {
    account.player = { ...EMPTY_STATS, ...r.player };
    account.npc = Object.fromEntries(r.npc.map((x) => [x.id, x])); account.npcOpen = r.open || null; account.npcParty = r.party || null; // 서버에 나와 있는 사람만 (새 사람의 SQL을 아직 안 돌렸으면 안 보임)
    if (r.got?.item) account.shop?.owned?.add(r.got.item);
    if (r.got?.free && account.shop) account.shop.free = (account.shop.free || 0) + r.got.free;
    if (r.got?.title && account.ach) account.ach.got.set(r.got.title, new Date().toISOString());
  } else if (account.npc == null && r?.status === 'error') account.npc = false;
  return r || { status: 'error' };
}
const npcCall = async (act, id) => (account.loggedIn ? takeNpc(await call('pingpong_npc_' + act, { p_token: token(), ...(id ? { p_npc: id } : {}) })) : { status: 'guest' });
// 163 🏔️ 마을 단골의 부탁: 방금 한 일 알리기 (games/npc/did.js) → { status, id, step, n, goal, took, got } · 'fast' = 너무 빠름(wait초 뒤 다시)
export async function npcDidCall(kind, v) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = (await call('pingpong_npc_did', { p_token: token(), p_kind: kind, p_n: v })) || { status: 'error' }, m = account.npc?.[r.id];
  if (r.status === 'ok' && m && m.step === r.step) Object.assign(m, { n: r.n, goal: r.goal, got: r.got });
  return r;
}
// 부탁을 받았고 아직 덜 했으면 진행을 다시 셈 (잡기·밥 주기·쓰다듬기 뒤)
const npcSync = (id) => { const m = account.npc?.[id]; if (m?.on && m.n < m.goal) npcMe(); };
export const npcMe = () => npcCall('me'), npcMeet = (id) => npcCall('meet', id), npcTake = (id) => npcCall('take', id), npcClaim = (id) => npcCall('claim', id);
// 164 🎉 겨울 잔치('party')·완전 정복('master') 보상 받기 — 'already' = 다른 창에서 이미 받음
export const npcParty = async (kind) => (account.loggedIn ? takeNpc(await call('pingpong_npc_party', { p_token: token(), p_kind: kind })) : { status: 'guest' });

export async function annivGet() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeAnniv(await call('pingpong_anniv', { p_token: token() }));
}
// Ⓒ 칸: 'ai20'(김제빵 한 랠리 수) · 'cheer'(응원 1번) · 'netcut'(네컷 만듦) · 'rally30'(방금 경기 가장 긴 랠리)
export async function annivEvent(kind, val = 0) {
  if (!account.loggedIn) return { status: 'guest' };
  if (!annivOn(Date.now())) return { status: 'skip' }; // 도장 찍는 기간(12/16~12/25) 밖
  const sid = ANNIV_EVENT_SID[kind];
  const s = account.anniv?.stamps?.find((x) => x.id === sid);
  if (s?.done) return { status: 'skip' }; // 이미 찍힌 칸은 서버에 안 보냄
  if ((kind === 'ai20' || kind === 'rally30') && s && +val <= s.cur) return { status: 'skip' }; // 지난 기록보다 짧은 랠리
  return takeAnniv(await call('pingpong_anniv_event', { p_token: token(), p_kind: kind, p_val: Math.max(0, Math.floor(+val || 0)) }));
}
export async function annivClaim(tier) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeAnniv(await call('pingpong_anniv_claim', { p_token: token(), p_tier: tier }));
}

// 혼자 하기 코인 (supabase/05_ai_coins.sql): 시작할 때 aiStart, 랠리가 끝날 때마다 aiRally(내가 친 횟수)
// 2번 칠 때마다 1코인(107). 결과 이번에 받은 코인 수
export const AI_HITS_PER_COIN = 2; // 107: 2번 칠 때마다 1코인 (26: 3번)
export async function aiStart() {
  if (account.loggedIn) await call('pingpong_ai_start', { p_token: token() });
}
const takeNpcRally = (r) => { if (r.npc && account.npc?.[r.npc.id]) Object.assign(account.npc[r.npc.id], { n: r.npc.n, goal: r.npc.goal }); }; // 🧭 김제빵 부탁 진행 (159)
export async function aiRally(hits) {
  if (!account.loggedIn || hits < 1) return 0;
  const r = await call('pingpong_ai_rally', { p_token: token(), p_hits: hits });
  if (r.status !== 'ok') return 0;
  account.player = { ...EMPTY_STATS, ...r.player };
  takeNpcRally(r);
  return r.coins || 0;
}

// 🍞 김제빵을 이겨라 (supabase/183, docs/dev/kimch.md 5장): act = me·start·win·lesson. 결과 { status, stage, lessons, got: { coins, title } }
export async function kimchCall(act, n) {
  const r = await call('pingpong_kimch', { p_token: token(), p_act: act, p_n: n });
  if (r.status === 'ok' && r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (r.status === 'ok' && account.shop?.kim != null) account.shop.kim = r.stage; // 🌑 옷장의 ??? 가 바로 열리게
  return r;
}

// 📦 쉿, 낚시 금지 (supabase/191, docs/dev/stealth-fishing.md 5장): act = me·start·win · key = 's1'~'s10' 또는 주문 이름 · n 마리 · star 신선도 별. 결과 { status, stars, orders, fish, jobs, best, gold, run, got: { coins, title, item } }
export async function stealthCall(act, key = '', n = 0, star = 1) {
  const r = await call('pingpong_stealth', { p_token: token(), p_act: act, p_key: key, p_n: n, p_star: star });
  if (r.status === 'ok' && r.player) { account.player = { ...EMPTY_STATS, ...r.player }; if (r.got.item) account.shop = null; } // 모자를 받음 → 옷장 다시 받기
  return r;
}

// 챌린지 랠리도 김제빵의 부탁에 셈 (185): 내가 친 횟수. 코인·최고 기록은 없음
export async function kimchRally(hits) {
  if (!account.loggedIn || hits < 1) return;
  const r = await call('pingpong_kimch_rally', { p_token: token(), p_hits: hits });
  if (r.status === 'ok') takeNpcRally(r);
}

/* ───────── 📢 공지 + 🚨 상점 닫힘 (supabase/96_notice_shop_switch.sql) ───────── */
// 누구나(손님도). { status: 'ok', notice: { text, level: 'info'|'warn', until } | null, shop_closed }
export async function getNotice() {
  return call('pingpong_notice', {});
}
account.shopClosed = false;

/* ───────── 상점·옷장 (supabase/06_shop.sql) ───────── */
// account.shop = { owned: Set(아이템 id), pity: { char, arena }, free: 남은 무료 뽑기 횟수(25) }  (상점을 열 때 불러온다)
account.shop = null;
function takeShop(r) {
  if (r.status !== 'ok') return r;
  account.player = { ...EMPTY_STATS, ...r.player };
  account.shop = { owned: new Set(r.owned || []), pity: r.pity || { char: 0, arena: 0 }, free: r.free ?? 0, gear: r.gear || null, kim: r.kim ?? null }; // gear = 🎣 낚시 아이템 해금 진행 (165, 그 전 서버면 null)
  if (r.gear) account.gearProg = r.gear;
  setSaleOff(r.off); // 🏷️ 관리자 판매 중지 목록 (98)
  return r;
}
// 상점 정보 불러오기
export async function loadShop() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeShop(await call('pingpong_shop', { p_token: token() }));
}
// 뽑기. 결과 { status: ok | no_coins | empty | error, results: [{ item, grade, dup, pieces }] }
export async function gacha(pool, count) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = takeShop(await call('pingpong_gacha', { p_token: token(), p_pool: pool, p_count: count }));
  if (r.status === 'ok') { // 💬 채팅 '🛒 뽑기 뒤' 장면 (ui/plazaChat.js) — 가장 좋은 등급만 기억
    const rank = { legend: 1, myth: 2 };
    account.lastGacha = { t: Date.now(), top: Math.max(0, ...(r.results || []).map((x) => rank[x.grade] || 0)) };
  }
  return r;
}
// 직접 구매(pay 'coins') 또는 조각 교환(pay 'pieces'). status ok | owned | no_coins | no_pieces
export async function buyItem(item, pay) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeShop(await call('pingpong_buy', { p_token: token(), p_item: item, p_pay: pay }));
}
// 장착 (item null = 기본으로)
export async function equipItem(cat, item) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeShop(await call('pingpong_equip', { p_token: token(), p_cat: cat, p_item: item }));
}
// 😀 감정표현 4칸 한꺼번에 (supabase/67_emotes.sql). items = [아이템 id | null] ×4
export async function equipEmotes(items) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeShop(await call('pingpong_equip_emotes', { p_token: token(), p_items: items }));
}
// 👕 옷 세트 3칸 (supabase/119_outfit_sets.sql, 🏠 내 집 1단계). account.outfitSets = [{ slot, look, icon }] | null(아직 안 불러옴)
account.outfitSets = null;
const takeSets = (r) => { if (r.status === 'ok' && Array.isArray(r.sets)) account.outfitSets = r.sets; return r; };
export async function loadOutfitSets() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeSets(await call('pingpong_outfit_sets_get', { p_token: token() }));
}
// 지금 옷(서버의 장착)을 칸에 저장 — 덮어쓰기
export async function saveOutfitSet(slot, icon) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeSets(await call('pingpong_outfit_set_save', { p_token: token(), p_slot: slot, p_icon: icon }));
}
export async function setOutfitIcon(slot, icon) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeSets(await call('pingpong_outfit_set_icon', { p_token: token(), p_slot: slot, p_icon: icon }));
}
// 세트 입기. 결과 = 상점 정보 + skipped(지금 없어서 못 입은 아이템 id)
export async function wearOutfitSet(slot) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeShop(await call('pingpong_outfit_set_wear', { p_token: token(), p_slot: slot }));
}
// 🏢 집 사기 (supabase/122_home_buy.sql, 🏠 내 집 7단계). account.home = { house: '1-A' | null, moves } | null(아직 안 불러옴)
account.home = null;
export async function loadHome() {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_get', { p_token: token() });
  if (r.status === 'ok') account.home = { house: r.house || null, moves: r.moves || 0, layout: Array.isArray(r.layout) ? r.layout : [], lver: r.lver || 0, deco: Array.isArray(r.deco) ? r.deco : [], car: r.car || 'roadster', cats: Array.isArray(r.cats) ? r.cats : [], win: r.win || null, wyaw: r.wyaw || 0, dong: r.dong || null, lot: r.lot || null }; // 150: dong·lot = 🏘️ 내 땅 (SQL 실행 전엔 null) · 149: 창밖 · 144: cats = 🐱 우리 집 고양이들 · 139: car = 🚗 집 앞 차고에 세운 09시 차
  return r;
}
// 🏘️ 집 가진 사람 모두 (supabase/150_home_lot.sql, 서버는 '동'마다 나눠 줌) → [{ dong, lot, house, nick }] · 연결이 안 되면 null
export async function loadHomes() {
  const get = (d) => call('pingpong_home_village', { p_dong: d }), a = await get(1);
  if (a.status !== 'ok') return null;
  const more = await Promise.all(Array.from({ length: Math.min(7, (a.dongs || 1) - 1) }, (_, i) => get(i + 2)));
  return [a, ...more].flatMap((r) => (Array.isArray(r.homes) ? r.homes.map((h) => ({ ...h, dong: r.dong })) : []));
}
// ✏️ 꾸미기 저장 (supabase/124_home_layout.sql, 🏠 내 집 3단계 ③): layout = [{f, x, z, r, t}] (x·z = 0.25m 단위 정수). 서버가 가진 개수·집 안인지 확인
export async function saveHomeLayout(layout) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_save', { p_token: token(), p_layout: layout });
  if (r.status === 'ok' && account.home) { account.home.layout = r.layout || []; account.home.lver = r.lver || 0; }
  return r;
}
// 🐟 수조 (supabase/138_home_tank.sql, 🏠 내 집 6-3). account.tankFish = [{ id, k(tank|tankBig), n(수조 번호), f(물고기), q(별) }] | null(아직 안 불러옴)
account.tankFish = null;
const takeTank = (r) => { if (Array.isArray(r.fish)) account.tankFish = r.fish; if (Array.isArray(r.bag)) account.fishBag = r.bag; return r; };
export async function loadTankFish() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeTank(await call('pingpong_home_tank', { p_token: token(), p_op: 'list' }));
}
// 가방에서 넣기 (가방 −1, 다시 못 뺌) · 결과 ok | no_tank(저장된 집에 그 수조 없음) | full(max) | no_fish
// 138: one = 가방 속 그 물고기 번호(bag[].one[].i, cm 함께 옮김) · null이면 그 칸(fish·q)의 '크기 모름' 1마리
export async function tankPut(kind, n, fish, q, one = null) {
  if (!account.loggedIn) return { status: 'guest' };
  const a = one != null ? { p_id: one } : { p_fish: fish, p_q: q };
  return takeTank(await call('pingpong_home_tank', { p_token: token(), p_op: 'put', p_kind: kind, p_n: n, ...a }));
}
// 놓아주기 (코인 없음, 돌아오지 않음)
export async function tankFree(id) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeTank(await call('pingpong_home_tank', { p_token: token(), p_op: 'free', p_id: id }));
}
// 🎨 방마다 벽지·바닥 저장 (supabase/135_home_deco.sql, 🏠 내 집 3단계 ④-3): deco = [{w, f}, …] (방 차례 = kit.zones). 서버가 가진 것만·방 수 안인지 확인
export async function saveHomeDeco(deco) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_deco', { p_token: token(), p_deco: deco });
  if (r.status === 'ok' && account.home) { account.home.deco = r.deco || []; account.home.lver = r.lver || 0; }
  return r;
}
// 🚗 집 앞 차고 차 고르기 (supabase/139_home_car.sql, 🏠 내 집 6-4 ②): 09시에서 가진 차만(로드스터는 누구나), 서버가 확인
export async function saveHomeCar(car) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_car', { p_token: token(), p_car: car });
  if (r.status === 'ok' && account.home) account.home.car = r.car;
  return r;
}
// 🌅 창밖 고르기 (supabase/149_home_window.sql, 🏠 내 집 8단계 마법 창): 가진 바깥 경기장만 · win = 'beach' 등 | null(마을) · yaw = 0~345(15°씩), 서버가 확인
export async function saveHomeWin(win, yaw) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_win', { p_token: token(), p_win: win || null, p_yaw: yaw });
  if (r.status === 'ok' && account.home) { account.home.win = r.win; account.home.wyaw = r.wyaw; }
  return r;
}
// 🐱 우리 집 고양이들 (supabase/144, 🏠 내 집 6-6): ♥6 고양이 여러 마리 · on = 들이기/빼기 → ok | locked | no_house
export async function saveHomeCat(cat, on) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_cats', { p_token: token(), p_cat: cat, p_on: !!on });
  if (r.status === 'ok' && account.home) account.home.cats = Array.isArray(r.cats) ? r.cats : [];
  return r;
}
// 사기·이사: 가격은 서버가 계산. 결과 ok면 코인·내 집을 바로 고쳐 둠
export async function buyHome(house) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_home_buy', { p_token: token(), p_house: house });
  if (r.status === 'ok') {
    account.home = { house: r.house, moves: (account.home?.moves || 0) + (r.moved_from ? 1 : 0), layout: [], deco: [], car: account.home?.car || 'roadster', cats: account.home?.cats || [], lver: (account.home?.lver || 0) + (r.moved_from ? 1 : 0), win: account.home?.win || null, wyaw: account.home?.wyaw || 0, dong: null, lot: null }; // 124: 이사하면 놓은 가구는 가진 가구로 · 135: 벽지·바닥도 처음 모습
    if (account.player && Number.isFinite(r.coins)) account.player.coins = r.coins;
    await loadHome().catch(() => {}); // 150: 새로 받은 땅
  }
  return r;
}
// 🛋️ 가구 사기 (supabase/123_home_furn.sql, 🏠 내 집 3단계 ②). account.furn = { furn: {id: 개수}, starter, sets: [산 세트 묶음 — 136], off: [판매 중지] } | null(아직 안 불러옴)
account.furn = null;
export async function loadFurn() {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_furn_get', { p_token: token() });
  if (r.status === 'ok') account.furn = { furn: r.furn || {}, starter: !!r.starter, sets: r.sets || [], off: r.off || [] };
  return r;
}
// 사기: 가격은 서버가 계산. 결과 ok면 코인·가진 가구를 바로 고쳐 둠
export async function buyFurn(id) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_furn_buy', { p_token: token(), p_id: id });
  if (r.status === 'ok') {
    account.furn = { furn: r.furn || {}, starter: !!r.starter, sets: r.sets || [], off: account.furn?.off || [] };
    if (account.player && Number.isFinite(r.coins)) account.player.coins = r.coins;
  } else if (r.status === 'off' && account.furn && !account.furn.off.includes(id)) account.furn.off.push(id);
  return r;
}
// 🧪 시리즈 칭호 모두 받기 (로컬 가짜 서버에서만, 색 확인용 — 코인 없음)
export async function testTitles() {
  if (ONLINE || !account.loggedIn) return { status: 'bad' };
  return takeAch(await call('local_test_titles', { p_token: token() }));
}
// 테스트용 감정표현 모두 받기 (가짜 서버에서만, 5단계에서 뽑기 통에 넣기 전까지 시험용)
export async function testEmotes() {
  if (ONLINE || !account.loggedIn) return { status: 'bad' };
  return takeShop(await call('local_test_emotes', { p_token: token() }));
}
// 테스트용 코인 (서버 없이 이 브라우저 안 가짜 서버로 돌 때만. 진짜 서버에는 이런 함수가 없다)
export async function testCoins(n) {
  if (ONLINE || !account.loggedIn) return { status: 'bad' };
  return takeShop(await call('local_test_coins', { p_token: token(), p_n: n }));
}
// 테스트용 ⛔ 정지 (가짜 서버에서만): days 1·7·0(무기한)·-1(풀기)
export const testBan = (nick, days) => (ONLINE ? null : call('local_test_ban', { p_nick: cleanNick(nick), p_days: days }));
export const myEquip = () => (account.loggedIn && account.player?.equip) || {};

// 혼자 하기 최장 랠리 기록
// 1v1 상대 전적 (나 vs oppId). 결과 { wins, losses } 또는 null
export async function getH2H(oppId) {
  if (!account.loggedIn || !oppId) return null;
  const r = await call('pingpong_h2h', { p_token: token(), p_opp: oppId });
  return r.status === 'ok' ? r.h2h : null;
}

/* ───────── 업적·칭호 (supabase/10_achievements.sql) ───────── */
// account.ach = { got: Map(id → 깬 시각), loaded }
function takeAch(r) {
  if (r.status === 'ok') {
    account.player = { ...EMPTY_STATS, ...r.player };
    account.ach = { got: new Map((r.got || []).map((g) => [g.id, g.at])) };
  }
  return r;
}
// 업적 목록 불러오기 + 새로 깬 업적 지급. 결과 { status, new: [{ id, coins }] }
export async function checkAch() {
  if (!account.loggedIn) return { status: 'guest', new: [] };
  return takeAch(await call('pingpong_achievements', { p_token: token() }));
}
// 칭호 달기 (id null = 떼기)
export async function setTitle(id) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeAch(await call('pingpong_set_title', { p_token: token(), p_ach: id }));
}
// 경기 업적 기록 보내기 (supabase/13의 pingpong_match_ach → 11의 규칙). s = game.achSummary(). matchFinish 다음에
export async function matchAch(matchId, s) {
  if (!account.loggedIn) return { status: 'guest', new: [] };
  return takeAch(await call('pingpong_match_ach', { p_token: token(), p_match: matchId, p_s: s }));
}
// 사람 관계 업적 (13의 pingpong_match_people → 12의 규칙). 상대·팀원은 서버가 찾는다. matchAch 다음에
export async function matchPeople(matchId) {
  if (!account.loggedIn) return { status: 'guest', new: [] };
  return takeAch(await call('pingpong_match_people', { p_token: token(), p_match: matchId }));
}
// 혼자 하기 업적 (s = { aizero: 1 })
export async function aiAch(s) {
  if (!account.loggedIn) return { status: 'guest', new: [] };
  return takeAch(await call('pingpong_ai_ach', { p_token: token(), p_s: s }));
}
// ❄️ 눈싸움 업적 (supabase/104, snowball.md 2-2): 몇 초 모은 수 { hit, got, down, c3 }. 서버가 1.5초에 1번·하루 100번으로 자르고 지급
export async function xmasSnowAch(s) {
  if (!account.loggedIn) return { status: 'guest', new: [] };
  return takeAch(await call('pingpong_xmas_snow', { p_token: token(), p_hit: s.hit | 0, p_got: s.got | 0, p_down: s.down | 0, p_combo3: !!s.c3 }));
}
// 🐋 대어잡이 (supabase/73): 배 타기 — 출항할 때 탄 사람마다. 손님은 손님 표(guestKey)로 (사람 수에만 들어감)
export async function bfJoin(voyage, guestKey) {
  return call('pingpong_bf_join', { p_token: account.loggedIn ? token() : null, p_voyage: voyage, p_guest: account.loggedIn ? null : guestKey });
}
// 막을 잡음(act 1~3, cm) → 업적 + 사장님 옷. 서버가 사람 2명·막 순서·시간·크기를 확인. 결과 { status, new: [{ id, coins }], cm }
export async function bfClear(voyage, act, cm) {
  if (!account.loggedIn) return { status: 'guest', new: [] };
  return takeAch(await call('pingpong_bf_clear', { p_token: token(), p_voyage: voyage, p_act: act, p_cm: cm }));
}
// 🏠 들고 돌아왔어요(act = 마지막으로 잡은 막 1~3) → 📏 크기 명예의 전당 (74) + 💰 귀항 코인 (105). 손님은 기록 없음
//  결과 { status, player, pay: { kind, act, base, bonus, coins, cut, day_coins, day_cap } }
export async function bfHome(voyage, act) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeAch(await call('pingpong_bf_home', { p_token: token(), p_voyage: voyage, p_act: act }));
}
// 📸 기념사진에서 고른 포즈(감정표현 id) 적기 (140, 귀항한 배만) — 집 폴라로이드가 이 포즈로 다시 그림. 실패해도 조용히
export async function bfPose(voyage, pose) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_bf_pose', { p_token: token(), p_voyage: voyage, p_pose: pose });
}
// 🖼️ 내 귀항 기념사진 목록 (140, 최근 60): { status, rows: [{ v, act, cm, at, crew: [{ nick, equip, pose, me, g }] }] }
//  crew = 탄 사람(그때 옷·이름, 140 전 귀항은 지금 모습) · 손님 g = true · 빈자리는 횟집 사장님(화면이 채움)
export async function bfPhotos() {
  if (!account.loggedIn) return { status: 'guest', rows: [] };
  const r = await call('pingpong_bf_photos', { p_token: token() });
  return r.status === 'ok' ? r : { ...r, rows: [] };
}
// 💥 줄이 끊겼어요(act = 끊긴 막 1~3) → 출항 참여 코인 (105). 결과는 bfHome과 같은 모양
export async function bfLost(voyage, act) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeAch(await call('pingpong_bf_lost', { p_token: token(), p_voyage: voyage, p_act: act }));
}
// 📏 크기 명예의 전당 (손님도 봄): { rows: [{ rank, cm, act, names, guests, at, me }], me: { rank, cm, act } | null } 또는 null(실패)
export async function bfFame() {
  const r = await call('pingpong_bf_fame', { p_token: account.loggedIn ? token() : null });
  return r?.status === 'ok' ? r : null;
}
// 🏆 명예의 전당 🐋 대어 탭: 위 100칸 (80)
export async function bfFameAll() {
  const r = await call('pingpong_bf_fame_all', { p_token: account.loggedIn ? token() : null });
  return r?.status === 'ok' ? r : null;
}
export const myTitle = () => (account.loggedIn && account.player?.title) || null;

/* ───────── 랭킹 (손님도 볼 수 있음) ───────── */
// kind 'wins'(승수 합계) | 'rally'(혼자 하기 최장 랠리). 결과 [{ nick, value, rank, w1?, w2? }] 또는 null(실패)
export async function getRanking(kind) {
  const r = await call('pingpong_ranking', { p_kind: kind });
  return Array.isArray(r) ? r : null;
}
// 🏆 광장 오른쪽 위 내 순위 3칸 (116_my_ranks.sql): { pingpong, fish, commute } 또는 null
account.myRanks = null;
export async function getMyRanks() {
  if (!account.loggedIn) { account.myRanks = null; return null; }
  const r = await call('pingpong_my_ranks', { p_token: token() });
  if (r?.status === 'ok') {
    account.myRanks = { pingpong: r.pingpong || null, fish: r.fish || null, commute: r.cm || null };
    return account.myRanks;
  }
  return null;
}

/* ───────── 낚시 (supabase/28_fishing.sql, docs/dev/fishing.md 9장) ───────── */
// 던지기: 서버가 무엇이 걸릴지 정함. 결과 cast = { id, kind, item, grade, cm, dup, near } 또는 null(손님·실패)
// 서버 시각 맞추기 (기포는 시각으로 정해서 모든 PC가 같게 — PC 시계가 틀려도): srvNow() = 서버 기준 지금(ms)
let srvOff = 0, srvSynced = false;
export const srvNow = () => Date.now() + srvOff;
// 3~5번 재서 가장 빨리 온 답(왕복이 짧을수록 정확)을 씀 (12/5 대어잡이 온라인: 여러 PC가 같은 박에 맞추려고 — 낚시 기포·고양이도 같이 좋아짐)
let srvSyncing = null;
export const srvClockReady = () => srvSynced;
export function syncServerClock() {
  if (srvSynced || !ONLINE) return Promise.resolve(srvSynced);
  return (srvSyncing ||= (async () => {
    let best = Infinity;
    for (let i = 0; i < 5 && !(i >= 3 && best < 0.15e3); i++) { // 3번은 꼭, 왕복이 150ms보다 길면 5번까지
      const t0 = Date.now(), r = await call('pingpong_now', {}), t1 = Date.now();
      const ms = +(r?.ms ?? r);
      if (!Number.isFinite(ms) || t1 - t0 > 3000 || t1 - t0 >= best) continue; // 너무 늦은 답은 믿지 않음
      best = t1 - t0; srvOff = Math.round(ms - (t0 + t1) / 2); srvSynced = true;
    }
    srvSyncing = null; return srvSynced;
  })());
}
// alive() = 아직 그 던지기를 기다리는 중인가 (그만뒀으면 다시 안 물어봄)
export async function fishCast(x, aim, power, rain, z, alive = () => true) {
  if (!account.loggedIn) return null;
  const args = { p_token: token(), p_x: x, p_z: z ?? null, p_aim: aim, p_power: power, p_rain: !!rain };
  let r = await call('pingpong_fish_cast', args);
  // 연결이 잠깐 끊겨 답을 못 받으면 두 번 더 물어봄 (12/3: 답이 없으면 이 브라우저가 대신 뽑아서 서버 도감·가방에 안 남던 것)
  for (let i = 0; i < 2 && r.status === 'error'; i++) { await new Promise((ok) => setTimeout(ok, 700)); r = await call('pingpong_fish_cast', args); }
  // 바로 앞에 던지고 5초가 안 지났으면(86 쿨다운) 남은 만큼 기다렸다 다시 — 톡 눌러 바로 다시 던질 수 있게 된 뒤로 자주 걸림. 그동안 화면은 입질을 기다리는 모습
  for (let i = 0; i < 2 && r.status === 'too_soon'; i++) {
    await new Promise((ok) => setTimeout(ok, Math.min(5, Math.max(0.2, +r.wait || 1)) * 1000 + 60));
    if (!alive()) return null;
    r = await call('pingpong_fish_cast', args);
  }
  return r.status === 'ok' ? r.cast : null;
}
// 잡았다/놓쳤다. 결과 { status, caught, coins, bonus, capped, first, rec, best, big, pieces, new: [{id, coins}], player }
// q = 품질 별 0~3 (41_fish_quality.sql). 41을 아직 안 돌린 서버면 별 없이 한 번 더 (가방엔 ★로)
// combo = 그 한 마리의 줄다리기에서 Perfect 최고 연속 (165_fish_gear.sql — 일렉기타 해금). 결과의 opened = 이번에 새로 살 수 있게 된 낚싯대·찌
export async function fishFinish(castId, ok, perfect, q = null, combo = 0) {
  if (!account.loggedIn || !castId) return { status: 'guest' };
  // _ws = 가방이 꽉 차 저절로 팔리면 도매가로 (153). 153 전 서버엔 없어서 오류 → 옛 것으로(시세로 팔림)
  const args = { p_token: token(), p_cast: castId, p_ok: !!ok, p_perfect: !!perfect, ...(q == null ? {} : { p_q: q }) };
  let r = await call('pingpong_fish_finish_c', { ...args, p_combo: Math.max(0, combo | 0) });
  if (r.status === 'error' && ONLINE) r = await call('pingpong_fish_finish_ws', args); // 165 전 서버
  if (r.status === 'error' && ONLINE) r = await call('pingpong_fish_finish', args);
  // 그래도 연결 오류면 잠깐 뒤 한 번 더. 'no_cast'면 앞의 것이 사실 서버에 닿았던 것 → 가방만 다시 받고 'unsure'
  if (r.status === 'error' && ONLINE) {
    await new Promise((ok) => setTimeout(ok, 1500));
    r = await call('pingpong_fish_finish', args);
    if (r.status === 'no_cast') { await fishBagLoad(); return { status: 'unsure' }; }
  }
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (Array.isArray(r.bag)) account.fishBag = r.bag;
  // 낚은 전설 탁구채: 서버는 옷장(pingpong_inventory)에 넣었지만 이 브라우저가 들고 있던 옷장 목록(account.shop)엔 없음 → 바로 더함
  if (r.status === 'ok' && r.caught && r.cast?.kind === 'paddle' && !r.pieces) account.shop?.owned.add(r.cast.item);
  if (r.gear) { // 🎣 전 진행을 모르면(이번에 처음 낚음) 알림 없이 기억만
    const was = account.gearProg;
    r.opened = was ? GEAR.filter((g) => gearState(g, r.gear).open && !gearState(g, was).open) : [];
    account.gearProg = r.gear;
    if (account.shop) account.shop.gear = r.gear;
  }
  setFishDay(r);
  if (r.status === 'ok' && r.new?.length && account.ach) for (const n of r.new) account.ach.got.set(n.id, new Date().toISOString());
  if (r.status === 'ok' && r.caught) npcSync('angler'); // 🧭 (161)
  return r;
}
// 🎒 꽉 찬 가방 + 오늘 한도 끝일 때 물어본 것에 대답 (61_fish_swap.sql): yes = 가방에서 가장 싼 1마리를 놓아주고 넣기
// 결과 { status: ok | none(늦음) | not_cheaper(그사이 시세가 바뀜), kept, out: { id, q } | null, bag }
export async function fishSwap(yes) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_fish_swap', { p_token: token(), p_yes: !!yes });
  if (Array.isArray(r.bag)) account.fishBag = r.bag;
  return r;
}
// 🎒 가방 · 🍣 팔기 (35_fish_bag.sql, fishing.md 7장). account.fishBag = [{ id, q(별 0~3, 41 전 서버면 없음), n }] · null = 모름(손님 또는 35 전 서버 → 횟집 숨김)
// 시세 시각: 서버면 서버 시각, 로컬 가짜 서버면 ?clock= 시험 시각
export const marketNow = () => (ONLINE ? srvNow() : nowMs());
// 📰 시세 소식(43, fishing.md 13-1 ④): 지금 대구 날씨(wx, 모르면 null)를 알리고 최근 회차 날씨를 받아 market.js에 넣음
// 지금 회차 날씨를 이미 알면 다시 안 부름(force면 부름). 로그인 안 해도 됨. 43 전 서버면 조용히 실패 → 소식은 보통 소식으로
let newsAsk = 0;
export const newsKnown = () => account.newsP === periodKey(period(marketNow()));
export async function fishNews(wx = null, force = false) {
  if (!force && newsKnown()) return true;
  if (Date.now() - newsAsk < 15000 && !force) return false;
  newsAsk = Date.now();
  const r = await call('pingpong_fish_news', { p_wx: wx });
  if (r?.status !== 'ok' || !Array.isArray(r.news)) return false;
  setNewsWx(r.news);
  setSold(r.sold); // 44 🛒 지난 회차 팔린 수 (44 전 서버면 없음 → 시세 그대로)
  if (r.news.some((n) => +n.p === +r.period)) account.newsP = +r.period;
  return true;
}
export async function fishBagLoad() {
  if (!account.loggedIn) { account.fishBag = null; return null; }
  const r = await call('pingpong_fish_bag', { p_token: token() });
  account.fishBag = r.status === 'ok' && Array.isArray(r.bag) ? r.bag : null;
  setFishDay(r);
  return account.fishBag;
}
// 팔기 답을 못 받았을 때 가방만 다시 확인 — 실패하면 null, 보이던 가방은 그대로 둔다 (games/fishing/selling.js)
export async function fishBagPeek() {
  const r = await call('pingpong_fish_bag', { p_token: token() });
  if (r.status !== 'ok' || !Array.isArray(r.bag)) return null;
  account.fishBag = r.bag; setFishDay(r);
  return r.bag;
}
// 오늘 물고기를 팔아 받은 코인 { coins } (172부터 하루 한도 없음)
function setFishDay(r) { if (Number.isFinite(r?.day_coins)) account.fishDay = { coins: r.day_coins }; }
// id = 물고기 종류 또는 null(전부) · q = 그 별만(41) 또는 null(별 상관없이). 결과 { status: ok | capped | empty, coins, sold: [{ id, q, n, price }], kept(못 판 수), bag }
export async function fishSell(id = null, q = null) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_fish_sell', q == null ? { p_token: token(), p_fish: id } : { p_token: token(), p_fish: id, p_q: q });
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (Array.isArray(r.bag)) account.fishBag = r.bag;
  setFishDay(r);
  return r;
}
// 🍣 한 마리만 골라 팔기 (138_home_tank.sql): one = 가방 속 그 물고기 번호 · null이면 그 칸(id·q)의 '크기 모름' 1마리
// 결과 { status: ok | capped | no_fish, coins, sold: [{ id, q, n: 1, price, cm }], bag }
export async function fishSellOne(one, id = null, q = null) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_fish_sell_one', one != null ? { p_token: token(), p_id: one } : { p_token: token(), p_fish: id, p_q: q });
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (Array.isArray(r.bag)) account.fishBag = r.bag;
  setFishDay(r);
  return r;
}
// 🎒 가방에서 도매가로 팔기 (153_fish_wholesale.sql): id = 종류 또는 null(모두) · n = 몇 마리(별 적은 것부터) 또는 null(다)
// 결과 { status: ok | capped | empty, coins, sold: [{ id, q, n, price }], kept, bag }
export async function fishWholesale(id = null, n = null) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_fish_wholesale', { p_token: token(), p_fish: id, p_n: n });
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (Array.isArray(r.bag)) account.fishBag = r.bag;
  setFishDay(r);
  return r;
}
// 🚚🥤 광장 음식 (49_plaza_food.sql, plaza.md 10장): 서버가 값을 빼고 효과·끝나는 시각을 적음. 결과 { status: ok | coins | busy | bad_item | guest, lucky, left(초) }
export async function plazaBuy(item) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_plaza_buy', { p_token: token(), p_item: item });
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  return r;
}
// 🐱 고양이 (37_cats.sql, docs/dev/cats.md). account.cats = { id: { pts, readyAt(이 PC 시각 ms) } } · null = 모름
function setCats(list) {
  if (!Array.isArray(list)) return;
  const now = Date.now();
  account.cats = Object.fromEntries(list.map((c) => [c.id, { pts: c.pts, readyAt: now + (c.wait || 0) * 1000, petAt: now + (c.pw || 0) * 1000, half: !!c.half, outfit: c.outfit || {} }]));
}
export async function catList() {
  if (!account.loggedIn) { account.cats = null; return null; }
  const r = await call('pingpong_cat_list', { p_token: token() });
  if (r.status === 'ok') setCats(r.cats);
  return account.cats;
}
// 결과 { status: ok | wait | no_fish | bad_cat | no_session | error, fish, pts, up, wait }
export async function catFeed(cat) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_cat_feed', { p_token: token(), p_cat: cat });
  setCats(r.cats);
  if (Array.isArray(r.bag)) account.fishBag = r.bag;
  if (r.status === 'ok') npcSync('butler'); // 🧭 (161)
  return r;
}
// ✋ 쓰다듬기 (58_cat_pet.sql): ½점, 고양이마다 1시간에 한 번. 결과 { status: ok | wait | guest | ..., pts, half, up, wait }
export async function catPet(cat) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_cat_pet', { p_token: token(), p_cat: cat });
  setCats(r.cats);
  if (r.status === 'ok' || r.status === 'wait') npcSync('butler'); // 🧭 1시간이 안 지나도 인사로는 셈 (161)
  return r;
}
// 옷 입기/벗기 (38_cat_wear.sql). 결과 { status: ok | locked | ... }
export async function catWear(cat, slot, on) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_cat_wear', { p_token: token(), p_cat: cat, p_slot: slot, p_on: !!on });
  setCats(r.cats);
  return r;
}
// 도감 (내 기록 + 어종별 기록). 손님은 dex 빈 목록
export async function fishDex() {
  const r = await call('pingpong_fish_dex', { p_token: account.loggedIn ? token() : '' });
  return r.status === 'ok' ? r : null;
}
// 📖 그 기기에만 남은 도감 종류를 '예전에 잡아 봤음'으로 (72_fish_dex_seen.sql). 결과 = fishDex 결과 + added, 실패면 null
export async function fishDexImport(ids) {
  if (!account.loggedIn) return null;
  const r = await call('pingpong_fish_dex_import', { p_token: token(), p_ids: ids.slice(0, 100) });
  return r.status === 'ok' ? r : null;
}
// 월척 랭킹 'week' | 'all'. 결과 [{ rank, nick, title, title_x, value(cm), fish }] 또는 null
// 🏆 명예의 전당 🐟 월척 탭 (80): 잡은 물고기 한 마리 = 한 칸, 위 100칸. { rows, me: { rank, value } | null } 또는 null
export async function getFishRankAll(kind) {
  const r = await call('pingpong_fish_rank_all', { p_kind: kind, p_token: account.loggedIn ? token() : null });
  return r?.status === 'ok' ? r : null;
}

/* ───────── 🚗 09시까지 출근하세요 → 탁구 코인 (supabase/51_commute_coins.sql, commute.md 6장) ───────── */
// account.cmDay = { coins: 오늘 받은 09시 코인 }
account.cmDay = null;
// account.cmSave = { cars, pets, pet, names, time, st } — 09시 차·반려동물 (52)
account.cmSave = null;
const takeCm = (r) => {
  if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (r.day_coins != null) account.cmDay = { coins: r.day_coins };
  if (r.save) account.cmSave = r.save;
  return r;
};
export async function commuteMe() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeCm(await call('pingpong_commute_me', { p_token: token() }));
}
// 판 시작: { status: ok, run } — 코스 morning|evening|night, 모드 normal|endless, 차 id
export async function commuteStart(course, mode, car, pet) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_commute_start', { p_token: token(), p_course: course, p_mode: mode, p_car: car, p_pet: pet || null });
}
// 판 끝: { status: ok | done | none, secs(서버가 인정한 초), coins, day_coins, day_max, capped }
// stat = { j: 이번 판 점프, sl: 감속, q: 새로 본 대사 수 } (52, 서버가 판마다 상한)
export async function commuteFinish(run, secs, stat = {}) {
  if (!account.loggedIn || !run) return { status: 'guest' };
  const r = takeCm(await call('pingpong_commute_finish', { p_token: token(), p_run: run, p_secs: Math.floor(secs * 10) / 10, p_stat: stat }));
  if (account.npc?.late?.on) npcMe(); // 🧭 지각 대리 부탁 진행 (159)
  return r;
}
// 152 ❄️ 마지막 퇴근길: 본 엔딩 { ends: [1..4] } · 시작 { run } · 끝 { first, coins, ends, new }
export async function storyMe() {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_commute_story_me', { p_token: token() });
}
export async function storyStart() {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_commute_story_start', { p_token: token() });
}
export async function storyFinish(run, ending, hits) {
  if (!account.loggedIn || !run) return { status: 'guest' };
  return takeCm(await call('pingpong_commute_story_finish', { p_token: token(), p_run: run, p_ending: ending, p_hits: hits }));
}
// 180: 차 정가로 사기 { status: ok | coins | owned, price } · 52: 입양 { status: ok | coins | owned, price } · 태우기·이름
export async function commuteBuyCar(car) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeCm(await call('pingpong_commute_buy_car', { p_token: token(), p_car: car }));
}
export async function commuteAdopt(pet) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeCm(await call('pingpong_commute_adopt', { p_token: token(), p_pet: pet }));
}
export async function commutePet(what, pet, name = null) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeCm(await call('pingpong_commute_pet', { p_token: token(), p_do: what, p_pet: pet ?? null, p_name: name }));
}
// 180 09시 순위: 길 하나의 이번 주(week) 또는 전체 → { rows, total, secs, me } (손님도 볼 수 있음)
export async function commuteRank(course, week) {
  const r = await call('pingpong_commute_rank', { p_token: account.loggedIn ? token() : null, p_course: course, p_week: !!week });
  return r && r.status === 'ok' ? r : null;
}
// 187 👥 친구 (서로 받아들여야 됨) + 09시 친구 순위 → { rows, total, secs, me, friends }
const friendCall = (fn, args) => (account.loggedIn ? call(fn, { p_token: token(), ...args }) : Promise.resolve({ status: 'no_session' }));
export async function commuteFriendRank(course) { const r = await friendCall('pingpong_commute_friend_rank', { p_course: course }); return r?.status === 'ok' ? r : null; }
export const friendList = () => friendCall('pingpong_friends');
export const friendAsk = (nick) => friendCall('pingpong_friend_ask', { p_nick: nick });
export const friendAnswer = (nick, yes) => friendCall('pingpong_friend_answer', { p_nick: nick, p_yes: !!yes });
export const friendDrop = (nick) => friendCall('pingpong_friend_drop', { p_nick: nick });
export const friendCode = (code, add) => call('pingpong_friend_code', { p_token: account.loggedIn ? token() : null, p_code: code, p_add: !!add }); // 손님도 누구 링크인지는 봄
// 179 🚗 유령 차 1대1 (commute/endless.md 3-5): 끝난 판의 자취 → 도전장 번호 · 번호 → 친구의 자취
export async function commuteGhostSave(run, seed, trail, name) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_commute_ghost_save', { p_token: token(), p_run: run, p_seed: seed, p_trail: trail, p_name: name || '' });
}
export const commuteGhostGet = (code) => call('pingpong_commute_ghost_get', { p_code: code });
// 55 📦 이사 링크 (commute.md 6장 2-5) — what 'peek'(옮겨질 것 보기) | 'go'(옮기기)
//   { status: ok | used(이 기기는 다른 계정에 옮김) | full(이 계정에 이미 기기 3대, 56) | bad, again(같은 기기 다시), devices, data, top, fame, ach, save }
export async function commuteMove(what, data) {
  if (!account.loggedIn) return { status: 'guest' };
  return takeCm(await call('pingpong_commute_move', { p_token: token(), p_do: what, p_data: data }));
}
// 170: 옛 09시를 한 번이라도 연동했나 { status, linked }
export async function commuteLinked() {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_commute_linked', { p_token: token() });
}

/* ───────── 🤝 다 같이 목표 (supabase/59_team_goal.sql, accounts.md 8-2) ───────── */
// 지금 주 숫자 + 내 상태 + 아직 안 받은 보상(todo). 손님도 숫자는 봄. 실패하면 null
export async function goalStatus() {
  const r = await call('pingpong_goal_status', { p_token: account.loggedIn ? token() : null });
  return r && r.status === 'ok' ? r : null;
}
// 보상 받기 → { status: ok | already | not_done | not_in | …, pulls, free, title }
export async function goalClaim(week) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_goal_claim', { p_token: token(), p_week: week });
  if (r.status === 'ok') {
    account.player = { ...EMPTY_STATS, ...r.player };
    if (account.shop) account.shop.free = r.free;
    if (account.ach?.got && r.title && !account.ach.got.has(r.title)) account.ach.got.set(r.title, new Date().toISOString());
  }
  return r;
}

/* ───────── 🎄 연말 트리 소원 (supabase/79_xmas_wishes.sql, docs/dev/xmas.md 2단계) ───────── */
// 소원 목록 조회 (손님도 볼 수 있음). 실패하면 null
export async function xmasWishesList() {
  const r = await call('pingpong_xmas_wishes_list', { p_token: account.loggedIn ? token() : null });
  return r && r.status === 'ok' ? r : null;
}
// 내 소원 달기/수정 (로그인 필요) → { status: ok | empty | too_long | bad_text | ended | no_session | error, is_new, reward, wish }
export async function xmasWishSave(text, ornament = 'ball', anonymous = false) {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_xmas_wish_save', {
    p_token: token(),
    p_text: String(text || ''),
    p_ornament: ornament,
    p_anonymous: !!anonymous,
  });
  if (r.status === 'ok' && r.reward) account.shop?.owned?.add(r.reward); // owned = Set
  if (r.status === 'ok' && r.player) account.player = { ...EMPTY_STATS, ...r.player }; // 100: 이미 가진 선물 대신 코인
  return r;
}
/* ───────── 🎁 연말 트리 아래 매일 선물 상자 (supabase/84_xmas_advent.sql, docs/dev/xmas.md 6단계) ───────── */
// 상태 → { on, count, opened_today, days: [{ n, day, coins, special }], max } · 실패하면 null
export async function xmasGiftStatus() {
  const r = await call('pingpong_xmas_gift_status', { p_token: account.loggedIn ? token() : null });
  return r && r.status === 'ok' ? r : null;
}
// 열기 → { status: ok | already | done | closed | no_session | guest | error, n, coins, special, already_owned, bonus(100: 이미 가졌을 때 대신 준 코인) }
export async function xmasGiftOpen() {
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_xmas_gift_open', { p_token: token() });
  if (r.status === 'ok') {
    if (r.player) account.player = { ...EMPTY_STATS, ...r.player };
    if (r.special && r.special !== 'sleigh') account.shop?.owned?.add(r.special); // owned = Set
  }
  return r;
}
// 🚩 광장 신고 (95, 회원만): kind 'swear' 욕설 · 'spam' 도배 · 'fake' 사칭 · 'etc' 기타, text 0~100자
// → { status: ok | already(오늘 이미) | too_many(오늘 10명) | own | bad | no_session | guest | error }
export async function reportPlayer(nick, kind, text) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_report', { p_token: token(), p_target_nick: String(nick || '').trim(), p_kind: kind, p_text: String(text || '').trim().slice(0, 100) });
}
// 📮 건의·버그 제보 (166, 회원만, docs/dev/feedback.md): kind 'bug' · 'idea' · 'etc', text 2~500자, info = 기기 정보·최근 오류(없으면 null)
// → { status: ok | already(오늘 같은 글) | too_many(하루 10개) | bad | no_session | guest | error }
export async function sendFeedback(kind, text, info = null) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_feedback', { p_token: token(), p_kind: kind, p_text: String(text || '').trim().slice(0, 500), p_info: info });
}
// 💬 AI 주민 (200, 회원만, docs/dev/residents.md 7-5)
// 보기 { status, on(지금 AI가 대답하나), agreed, left(오늘 남은 마디) } · 동의 · 대답 신고(방금 그 대답만)
export const resMe = async () => (account.loggedIn ? call('pingpong_res_me', { p_token: token() }) : { status: 'guest' });
export const resAgree = () => call('pingpong_res_agree', { p_token: token() });
export const resReport = (ticket, q, a) => call('pingpong_res_report', { p_token: token(), p_ticket: ticket, p_q: q, p_a: a });
// 💛 친해지기 (SQL 201): act = me 보기 · meet 오늘 만남 · pet 별명 yes|no · forget 모두 잊기 → { status, friends: { 주민: { days, gap, pet, has(기억이 있나) } } }
export const resFriend = (act, res = null, val = null) => call('pingpong_res_friend', { p_token: token(), p_act: act, p_res: res, p_val: val == null ? null : String(val) });
// 연습용 데이터에서만: 하루 지난 것처럼(n = 지금까지 만난 날 수를 이만큼으로)
export const resSkipDay = ONLINE ? null : (res, n = 0) => call('local_res_skip', { p_token: token(), p_res: res, p_n: n });
// 한 마디 → { status: ok(say, mood, move, tips, serious, ticket, left) | hard | ban | info | bad | daily | budget | off | agree | no_session | fail }
//  진짜 서버 = api/resident.js가 횟수·한도까지 · 내 PC(연습용 데이터) = 횟수는 가짜 서버가 세고 대답만 scripts/ai-local.mjs에서
async function resPost(body) {
  try {
    const r = await fetch('/api/resident', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    return (r.headers.get('content-type') || '').includes('json') ? await r.json() : { status: 'off' }; // 서버 함수가 없는 곳
  } catch { return { status: 'fail' }; }
}
export async function resTalk(id, text, hist) { // + kept(새로 기억했나) · memos(그때의 기억 목록)
  if (!account.loggedIn) return { status: 'no_session' };
  if (ONLINE) return resPost({ token: token(), id, text, hist });
  const t = await call('pingpong_res_begin', { p_token: token(), p_res: id });
  if (t.status !== 'ok') return t;
  const r = await resPost({ id, text, hist, known: t.known, days: t.days });
  await call('pingpong_res_end', { p_ticket: t.ticket, p_usd: r.usd ?? null, p_hash: r.status === 'ok' ? `${text}\n${r.say}` : null });
  if (r.status !== 'ok') return r; const m = r.note ? await call('local_res_memos', { p_token: token(), p_res: id, p_act: 'add', p_val: r.note }) : null;
  return { ...r, kept: !!m?.done, memos: m?.memos, ticket: t.ticket, left: t.left };
}
// 💛 주민이 기억하는 것: act = me 보기 · told 꺼냈음 · del 지우기(n = 번호) → { status, memos: [{ id, memo, line, told, old }] }. 진짜 서버에서는 api/resident.js만 잠그고 풂
export const resMemos = (id, act = 'me', n = null) => (ONLINE ? resPost({ token: token(), id, act, n }) : call('local_res_memos', { p_token: token(), p_res: id, p_act: act, p_val: n }));
// 로컬 가짜 서버에서만: 하루 넘기기 (시험용)
export const xmasGiftSkipDay = () => (ONLINE ? null : call('local_xmas_skip_day', {}));
// 📷 소원에 사진 붙이기 (109, 로그인 필요, 내 소원·단 지 10분 안·한 번만) — photo = 'data:image/jpeg;base64,…' (16만 자 아래)
// → { status: ok | already | too_late | bad_photo | not_found | ended | no_session | guest | error }
export async function xmasWishPhotoAdd(wishId, photo) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_xmas_wish_photo_add', { p_token: token(), p_wish_id: wishId, p_photo: photo });
}
// 📷 소원 사진 보기 (손님도) → data URL | null
export async function xmasWishPhoto(wishId) {
  const r = await call('pingpong_xmas_wish_photo', { p_wish_id: wishId });
  return r && r.status === 'ok' ? r.photo : null;
}
// 🚩 소원 신고 (91, 로그인 필요, 1인 1번, 서로 다른 3명이면 저절로 숨김)
// → { status: ok | already | own | not_found | no_session | guest | error, hidden }
export async function xmasWishReport(wishId) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_xmas_wish_report', { p_token: token(), p_wish_id: wishId });
}
// 소원 공감(❤️) 토글 (로그인 필요) → { status: ok | not_found | ended | no_session | error, wish_id, liked, likes }
export async function xmasWishLike(wishId) {
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_xmas_wish_like', { p_token: token(), p_wish_id: wishId });
}

/* ───────── 🚗 자동차 강화 (supabase/155_carup.sql, docs/dev/carup.md 3단계) ───────── */
// account.carup = { wallet, cars, top3, recent, of(누구 것) }
account.carup = null;
const takeCarup = (r) => {
  if (r?.player) account.player = { ...EMPTY_STATS, ...r.player };
  if (r?.status === 'ok' && r.wallet && r.cars) {
    account.carup = { wallet: r.wallet, cars: r.cars, top3: r.top3 || [], recent: r.recent || [], of: account.player?.id };
  }
  return r;
};
export async function carupMe() {
  if (!account.loggedIn) return { status: 'guest' };
  return takeCarup(await call('pingpong_carup_me', { p_token: token() }));
}
export async function carupGift() { // 173: 🎁 부품 선물 알림 — 서버가 계정마다 딱 한 번만 개수를 줌 (그 뒤엔 0)
  if (!account.loggedIn) return { status: 'guest' };
  return call('pingpong_carup_gift', { p_token: token() });
}
export async function carupEnhance(car, price = 0) { // price = 화면에 보인 보호 값(0 = 보호 안 함, 171)
  if (!account.loggedIn) return { status: 'guest' };
  const r = await call('pingpong_carup_enhance', { p_token: token(), p_car: car, p_use_ticket: price > 0, ...(price > 0 ? { p_price: price } : {}) });
  const { player, ...rest } = r || {}; takeCarup(rest);
  if (rest.cost && account.player) account.player = { ...account.player, coins: rest.coins - (rest.new || []).reduce((n, x) => n + (x.coins || 0), 0) }; // 보호 값은 바로
  // 157: 업적 코인은 연출이 끝난 뒤(carupAchDone)에 — 결과가 먼저 새지 않게
  return r;
}
// 157: 강화 업적을 내 기록·코인에 넣기 (연출이 끝난 뒤 부름)
export function carupAchDone(r) {
  if (!r?.new?.length || !account.loggedIn || (r.player && r.player.id !== account.player?.id)) return false;
  if (r.player) account.player = { ...account.player, coins: r.player.coins };
  if (account.ach) for (const n of r.new) account.ach.got.set(n.id, new Date().toISOString());
  return true;
}
// 뒤 상위 3대 (손님도 조회 가능) → rows | null
export async function carupTop3() {
  const r = await call('pingpong_carup_top3', {});
  return r && r.status === 'ok' ? r.rows : null;
}

// 🏛️ 역사관 6번 방 숫자 (167, 손님도 됨): { status, games, fish }
export const museumCounts = () => call('pingpong_museum_counts', {});

// 📖 공부 시간 (175·176, 회원만, docs/dev/study.md): what 'me' · 'sit'(kind, label, seat) · 'start'(kind, label = 할 일 바꾸기) · 'check' · 'stop' → { status, now, run, today, week, … }. 시간은 서버 시계로만 셈
export const studyCall = (what, kind, label, seat) => (token() ? call(`pingpong_study_${what}`, { p_token: token(), ...(what === 'start' || what === 'sit' ? { p_kind: kind, p_label: label } : {}), ...(what === 'sit' ? { p_seat: seat } : {}) }) : Promise.resolve({ status: 'guest' }));
export const studyRoom = () => call('pingpong_study_room', { p_token: token() || null }); // 손님도 됨 → { seats, top, mine }
export const studyGift = (nick, kind, stamp = 0) => (token() ? call('pingpong_study_gift', { p_token: token(), p_nick: nick, p_kind: kind, p_stamp: stamp }) : Promise.resolve({ status: 'guest' })); // 커피·쪽지 도장 놓기 → 놓은 뒤의 방 모습
