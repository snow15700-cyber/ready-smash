// 🚗 09시를 광장 없이 `/until09/` 주소로 바로 열었을 때 탁구 서버와 직접 잇기 (docs/dev/commute/launch.md 1단계)
// 광장 덮개 안이면 plazaCommute.js의 window.smashCommute를 쓰고, 이 파일은 안 불러온다.
// 다 되면 window.smashDirect에 걸어 둔다(빌드가 시작 파일의 export를 지워서).
// public/until09/js/smash-link.js가 import('/until09-direct.js')로 부른다 (주소 이름은 vite.config.js).
// ⚠️ 휴대폰에서 가볍게: account.js를 가져오지 않는다(탁구 옷·탁구대 3D까지 딸려 옴). 서버 함수를 바꾸면 account.js의 09시 부분과 같이 고치기.
import { ACH } from '../../achievements.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const ACCT = new URLSearchParams(location.search).get('acct');
const TOKEN_KEY = 'smash-token' + (ACCT ? `-${ACCT}` : ''); // account.js와 같은 열쇠 칸 = 탁구에서 로그인해 두면 여기서도 로그인

async function call(fn, args, keepalive = false) {
  if (!URL_ || !KEY) return (await import('../../localServer.js')).localServer(fn, args); // 서버 설정이 없는 로컬 = 가짜 서버
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  return (await r.json()) || { status: 'error' };
}
const saved = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
let tok = null; // 이 창이 쓰는 열쇠 — me()가 확인한 것만 (판 도중 다른 탭이 로그인을 바꿔도 그 판은 처음 계정으로)
const withAch = (list) => (list || []).filter((n) => ACH[n.id]).map((n) => ({ ...n, name: ACH[n.id].name, title: ACH[n.id].title, grade: ACH[n.id].grade }));
const key = () => (tok ||= saved()); // 연 직후 me()가 끝나기 전에 출발·랭킹을 눌러도 내 계정으로
const mine = (fn, args = {}) => (key() ? call(fn, { p_token: tok, ...args }) : Promise.resolve({ status: 'guest' }));

// 지금 로그인한 사람 (없으면 null). 서버에 못 물어보면 오류를 던짐 = 부르는 쪽이 알던 사람 그대로 둠
async function me() {
  const t = saved();
  if (!t) { tok = null; return null; }
  const r = await call('pingpong_commute_me', { p_token: t });
  if (r.status === 'no_session') { tok = null; return null; } // 열쇠는 안 지움 (광장이 '로그인이 풀렸어요'를 알려 주게)
  if (r.status !== 'ok' || !r.player) throw new Error('me');
  tok = t;
  return { id: r.player.id, nick: r.player.nick, coins: r.player.coins || 0, day: { coins: r.day_coins }, save: r.save };
}
const start = (course, mode, car, pet) => mine('pingpong_commute_start', { p_course: course, p_mode: mode, p_car: car, p_pet: pet || null });
async function finish(run, secs, stat) {
  const r = await mine('pingpong_commute_finish', { p_run: run, p_secs: Math.floor(secs * 10) / 10, p_stat: stat || {} });
  let parts = null;
  if (r.status === 'ok') {
    mine('pingpong_mission_sync').catch(() => {}); // 광장 오늘의 미션에도
    if (Number.isFinite(r.car_parts)) {
      const w = await Promise.race([mine('pingpong_carup_me'), new Promise((f) => { setTimeout(f, 1500); })]).catch(() => null);
      parts = { n: r.car_parts, pct: r.car_bonus_pct || 0, ...(w?.status === 'ok' && w.wallet ? { day: w.wallet.day_parts, max: w.wallet.day_parts_max } : null) };
    }
  }
  return { ...r, parts, new: withAch(r.new) };
}
async function buyCar(car) { const r = await mine('pingpong_commute_buy_car', { p_car: car }); return { ...r, ach: withAch(r.ach) }; }
async function adopt(pet) { const r = await mine('pingpong_commute_adopt', { p_pet: pet }); return { ...r, ach: withAch(r.ach) }; }
const pet = (what, id, name) => mine('pingpong_commute_pet', { p_do: what, p_pet: id ?? null, p_name: name ?? null });
// 🏆 손님도 보기는 됨
async function rank(course, week) { const r = await call('pingpong_commute_rank', { p_token: key(), p_course: course, p_week: !!week }); return r.status === 'ok' ? r : null; }

// 187 👥 친구 (account.js와 같은 함수들)
async function friendRank(course) { const r = await mine('pingpong_commute_friend_rank', { p_course: course }); return r.status === 'ok' ? r : null; }
const friends = () => mine('pingpong_friends');
const friendAsk = (nick) => mine('pingpong_friend_ask', { p_nick: nick });
const friendAnswer = (nick, yes) => mine('pingpong_friend_answer', { p_nick: nick, p_yes: !!yes });
const friendDrop = (nick) => mine('pingpong_friend_drop', { p_nick: nick });
const friendCode = (code, add) => call('pingpong_friend_code', { p_token: key(), p_code: code, p_add: !!add });

// 166 📮 건의·버그 제보 (account.js sendFeedback과 같음, 화면 = public/until09/js/35-feedback.js)
const feedback = (kind, text, info) => mine('pingpong_feedback', { p_kind: kind, p_text: String(text || '').trim().slice(0, 500), p_info: info ? { ...info, ver: TEST ? 'test' : 'main' } : null });

// 🔑 2단계: 09시 안에서 가입·로그인·PIN 찾기 (규칙·결과 이름은 account.js와 같음, 화면 = public/until09/js/33-account.js)
const cleanNick = (s) => String(s || '').trim().slice(0, 10);
function enter(r) {
  tok = r.token;
  try { localStorage.setItem(TOKEN_KEY, r.token); localStorage.setItem('smash-nick', r.player.nick); } catch { return { ...r, status: 'no_store' }; } // 저장이 막힌 브라우저 = 다시 열면 로그인이 풀림
  return r;
}
const login = async (nick, pin) => { const r = await call('pingpong_login', { p_nick: cleanNick(nick), p_pin: pin }); return r.status === 'ok' ? enter(r) : r; };
// 가입하면 복구 코드도 같이 (한 번만 보여 줌). 코드를 못 만들어도 가입은 된 것
async function signup(nick, pin) {
  const r = await call('pingpong_signup', { p_nick: cleanNick(nick), p_pin: pin });
  if (r.status !== 'ok') return r;
  const e = enter(r), c = await mine('pingpong_recover_code', { p_pin: pin }).catch(() => null);
  return { ...e, code: c?.status === 'ok' ? c.code : null };
}
const recover = async (nick, code, pin) => { const r = await call('pingpong_recover', { p_nick: cleanNick(nick), p_code: code, p_new_pin: pin }); return r.status === 'ok' ? enter(r) : r; };
async function logout() {
  const t = tok || saved(); tok = null;
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* 무시 */ }
  if (t) await call('pingpong_logout', { p_token: t }).catch(() => {});
}
// 177 손님의 방금 한 판: 시작·끝은 이름 없이 서버에 재 두고, 가입·로그인하면 그 계정에 올림 (계정마다 한 번)
const guestStart = (course, mode) => call('pingpong_commute_guest_start', { p_course: course, p_mode: mode });
const guestFinish = (run, secs, seed, trail) => call('pingpong_commute_guest_finish', { p_run: run, p_secs: Math.floor(secs * 10) / 10, p_seed: seed ?? null, p_trail: trail || null });
const claim = (run) => mine('pingpong_commute_guest_claim', { p_run: run });

// 179 유령 차 1대1: 끝난 판(손님 판도)의 자취 → 도전장 번호 · 번호 → 친구의 자취
const ghostSave = (run, seed, trail, name) => call('pingpong_commute_ghost_save', { p_token: key(), p_run: run, p_seed: seed, p_trail: trail, p_name: name || '' });
const ghostGet = (code) => call('pingpong_commute_ghost_get', { p_code: code });

// 152 ❄️ 마지막 퇴근길: 본 엔딩 · 시작 · 끝 (lastride-link.js)
const storyMe = () => mine('pingpong_commute_story_me');
const storyStart = () => mine('pingpong_commute_story_start');
async function storyFinish(run, ending, hits) { const r = await mine('pingpong_commute_story_finish', { p_run: run, p_ending: ending, p_hits: hits }); return { ...r, new: withAch(r.new) }; }

// 184 이용 기록 (stats-collect.js). keepalive = 창을 나가는 순간에도 보내짐. test = 내 PC·미리보기에서 켠 것은 관리자 화면에서 따로
const ENV = import.meta.env.VITE_VERCEL_ENV, TEST = ENV ? ENV !== 'production' : /^(localhost|127\.|10\.|192\.168\.)/.test(location.hostname);
const log = (vid, kind, info) => call('pingpong_commute_log', { p_vid: vid, p_kind: kind, p_info: { ...info, test: TEST } }, true);

window.smashDirect = { log, storyMe, storyStart, storyFinish, me, start, finish, buyCar, adopt, pet, rank, friendRank, friends, friendAsk, friendAnswer, friendDrop, friendCode, feedback, login, signup, recover, logout, guestStart, guestFinish, claim, ghostSave, ghostGet };
