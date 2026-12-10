// 관리자 화면의 서버 호출 (SQL 94 pingpong_admin_*). src/account.js처럼 supabase-js rpc()로.
// 관리자 토큰은 sessionStorage에만 → 창(탭)을 닫으면 로그아웃.
// 게임 코드(net.js)는 불러오지 않는다 — 3D·실시간 채널이 따라오지 않게 여기서 클라이언트를 따로 만든다.
import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const ONLINE = !!(URL && KEY);

let client = null;
const getClient = () => (client ||= createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } }));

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
  goalApprove: (week, on, reason) => call('pingpong_admin_goal_approve', { p_token: tok(), p_week: week, p_on: on, p_reason: reason }),
};
