// 관리자 화면의 서버 호출 (SQL 94 pingpong_admin_*). src/account.js처럼 supabase-js rpc()로.
// 관리자 토큰은 sessionStorage에만 → 창(탭)을 닫으면 로그아웃.
// 게임 코드(net.js)는 불러오지 않는다 — 3D·실시간 채널이 따라오지 않게 여기서 클라이언트를 따로 만든다.
import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const ONLINE = !!(URL && KEY);

let client = null;
export const getClient = () => (ONLINE ? (client ||= createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })) : null);

const TOKEN_KEY = 'smash-admin-token';
export const session = {
  get() { try { return JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null'); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem(TOKEN_KEY, JSON.stringify(v)) : sessionStorage.removeItem(TOKEN_KEY); } catch {} },
};

// 결과는 늘 { status, ... }. 연결이 안 되면 { status: 'error' }
export async function call(fn, args) {
  if (!ONLINE) return { status: 'offline' };
  try {
    const { data, error } = await getClient().rpc(fn, args);
    if (error) throw error;
    return data || { status: 'error' };
  } catch (e) {
    console.warn('[admin]', fn, e);
    return { status: 'error' };
  }
}

const tok = () => session.get()?.token || '';

export const api = {
  login: (name, pass) => call('pingpong_admin_login', { p_name: name, p_pass: pass }),
  logout: () => call('pingpong_admin_logout', { p_token: tok() }),
  state: () => call('pingpong_admin_state', { p_token: tok() }),
  // 2단계 스위치 — 이유(2자 이상) 필수, 결과 ok | need_reason | bad | no_admin
  xmasSale: (on, reason) => call('pingpong_admin_xmas_sale', { p_token: tok(), p_on: on, p_reason: reason }),
  xmasConfig: (key, value, reason) => call('pingpong_admin_xmas_config', { p_token: tok(), p_key: key, p_value: value, p_reason: reason }),
  log: (limit) => call('pingpong_admin_log', { p_token: tok(), p_limit: limit }),
  // 👥 사람 · 🚩 신고 (SQL 95) — 공통 결과 no_admin · need_reason · bad · not_found
  players: (q) => call('pingpong_admin_players', { p_token: tok(), p_q: q }),
  player: (id) => call('pingpong_admin_player', { p_token: tok(), p_id: id }),
  coins: (id, delta, reason) => call('pingpong_admin_coins', { p_token: tok(), p_id: id, p_delta: delta, p_reason: reason }),
  ban: (id, days, reason) => call('pingpong_admin_ban', { p_token: tok(), p_id: id, p_days: days, p_reason: reason }),
  unban: (id, reason) => call('pingpong_admin_unban', { p_token: tok(), p_id: id, p_reason: reason }),
  pinReset: (id, reason) => call('pingpong_admin_pin_reset', { p_token: tok(), p_id: id, p_reason: reason }),
  rename: (id, nick, reason) => call('pingpong_admin_rename', { p_token: tok(), p_id: id, p_new_nick: nick, p_reason: reason }), // 130 ✏️ ok | bad_nick | taken | same
  deletePlayer: (id, nick, reason) => call('pingpong_admin_delete', { p_token: tok(), p_id: id, p_confirm_nick: nick, p_reason: reason }),
  reports: (openOnly, limit) => call('pingpong_admin_reports', { p_token: tok(), p_open_only: openOnly, p_limit: limit }),
  reportDone: (id, reason) => call('pingpong_admin_report_done', { p_token: tok(), p_id: id, p_reason: reason }),
  // 📮 건의·버그 제보 (SQL 166)
  residents: (openOnly) => call('pingpong_admin_res', { p_token: tok(), p_open_only: openOnly }), // 💬 200
  residentSwitch: (on, reason) => call('pingpong_admin_res_switch', { p_token: tok(), p_on: on, p_reason: reason }),
  residentMemos: (player = null, find = null) => call('pingpong_admin_res_memos', { p_token: tok(), p_player: player, p_find: find }), // 💛 201
  residentDone: (id, reason) => call('pingpong_admin_res_done', { p_token: tok(), p_id: id, p_reason: reason }),
  feedbacks: (openOnly, limit) => call('pingpong_admin_feedbacks', { p_token: tok(), p_open_only: openOnly, p_limit: limit }),
  commute: (course, week) => call('pingpong_admin_commute', { p_token: tok(), p_course: course, p_week: week }), // 181
  commuteUse: (days, test) => call('pingpong_admin_commute_use', { p_token: tok(), p_days: days, p_test: test }), // 184
  commuteHeld: (id, pass, reason) => call('pingpong_admin_commute_held', { p_token: tok(), p_id: id, p_pass: pass, p_reason: reason }),
  commuteDrop: (player, course, secs, reason) => call('pingpong_admin_commute_drop', { p_token: tok(), p_player: player, p_course: course, p_secs: secs, p_reason: reason }),
  commuteStrict: (on, reason) => call('pingpong_admin_commute_strict', { p_token: tok(), p_on: on, p_reason: reason }),
  feedbackDone: (id, reason) => call('pingpong_admin_feedback_done', { p_token: tok(), p_id: id, p_reason: reason }),
  goalApprove: (week, on, reason) => call('pingpong_admin_goal_approve', { p_token: tok(), p_week: week, p_on: on, p_reason: reason }),
  // 📢 공지 (SQL 96) — notice()는 게임과 같은 함수(토큰 없음). adminNotice: 글 빈 값 = 지우기, 시간 0 = 지울 때까지
  notice: () => call('pingpong_notice', {}),
  // 📊 통계 · 💰 코인 기록 (SQL 97, 보기만) — 기록은 97 실행한 때부터
  stats: (days) => call('pingpong_admin_stats', { p_token: tok(), p_days: days }),
  coinLog: (id, limit) => call('pingpong_admin_coin_log', { p_token: tok(), p_player_id: id, p_limit: limit }),
  // ⚖️ 다툼 경기 (SQL 96, 보기만) — 최근 p_days일(1~90), p_limit개(1~200)
  disputes: (days, limit) => call('pingpong_admin_disputes', { p_token: tok(), p_days: days, p_limit: limit }),
  // 🚨 상점 닫기 (SQL 96) — true = 닫기(뽑기·아이템 사기 멈춤)
  // 🏷️ 아이템 하나씩 판매 중지 (SQL 98) — itemSale 결과 ok | item_locked(크리스마스·업적 보상) | not_found | need_reason
  items: () => call('pingpong_admin_items', { p_token: tok() }),
  itemSale: (id, on, reason) => call('pingpong_admin_item_sale', { p_token: tok(), p_item: id, p_on: on, p_reason: reason }),
  adminShop: (closed, reason) => call('pingpong_admin_shop', { p_token: tok(), p_closed: closed, p_reason: reason }),
  // 🎄 소원 (SQL 103) — 숨긴 것까지 모두 · 고치기 · 숨기기/되살리기 · 지우기
  wishes: (q, hiddenOnly, limit) => call('pingpong_admin_wishes', { p_token: tok(), p_q: q, p_hidden_only: hiddenOnly, p_limit: limit }),
  wishEdit: (id, text, reason) => call('pingpong_admin_wish_edit', { p_token: tok(), p_id: id, p_text: text, p_reason: reason }),
  wishHide: (id, hidden, reason) => call('pingpong_admin_wish_hide', { p_token: tok(), p_id: id, p_hidden: hidden, p_reason: reason }),
  wishPhoto: (id) => call('pingpong_admin_wish_photo', { p_token: tok(), p_id: id }), // 109 📷
  wishPhotoDelete: (id, reason) => call('pingpong_admin_wish_photo_delete', { p_token: tok(), p_id: id, p_reason: reason }),
  wishDelete: (id, reason) => call('pingpong_admin_wish_delete', { p_token: tok(), p_id: id, p_reason: reason }),
  adminNotice: (text, level, hours, reason) => call('pingpong_admin_notice', { p_token: tok(), p_text: text, p_level: level, p_hours: hours, p_reason: reason }),
  // 🎰 뽑기 기록 · 🌍 광장·마을 현황 · 👤 사람 추가 정보 (SQL 174, 보기만)
  playerExtra: (id) => call('pingpong_admin_player_extra', { p_token: tok(), p_id: id }),
  gachaFeed: (grade, limit) => call('pingpong_admin_gacha_feed', { p_token: tok(), p_grade: grade, p_limit: limit }),
  world: (days) => call('pingpong_admin_world', { p_token: tok(), p_days: days }),
};
