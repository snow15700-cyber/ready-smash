// 🚗 09시를 광장 없이 `/until09/` 주소로 바로 열었을 때 탁구 서버와 직접 잇기 (docs/dev/commute/launch.md 1단계)
// 광장 덮개 안이면 plazaCommute.js의 window.smashCommute를 쓰고, 이 파일은 안 불러온다.
// 다 되면 window.smashDirect에 걸어 둔다(빌드가 시작 파일의 export를 지워서).
// public/until09/js/smash-link.js가 import('/until09-direct.js')로 부른다 (주소 이름은 vite.config.js).
// ⚠️ 휴대폰에서 가볍게: account.js를 가져오지 않는다(탁구 옷·탁구대 3D까지 딸려 옴). 서버 함수를 바꾸면 account.js의 09시 부분과 같이 고치기.
import { ACH } from '../../achievements.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const ACCT = new URLSearchParams(location.search).get('acct');
const TOKEN_KEY = 'smash-token' + (ACCT ? `-${ACCT}` : ''); // account.js와 같은 열쇠 칸 = 탁구에서 로그인해 두면 여기서도 로그인

async function call(fn, args) {
  if (!URL_ || !KEY) return (await import('../../localServer.js')).localServer(fn, args); // 서버 설정이 없는 로컬 = 가짜 서버
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  return (await r.json()) || { status: 'error' };
}
const saved = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
let tok = null; // 이 창이 쓰는 열쇠 — me()가 확인한 것만 (판 도중 다른 탭이 로그인을 바꿔도 그 판은 처음 계정으로)
const withAch = (list) => (list || []).filter((n) => ACH[n.id]).map((n) => ({ ...n, name: ACH[n.id].name, title: ACH[n.id].title, grade: ACH[n.id].grade }));
const mine = (fn, args = {}) => (tok ? call(fn, { p_token: tok, ...args }) : Promise.resolve({ status: 'guest' }));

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
async function gacha() { const r = await mine('pingpong_commute_gacha'); return { ...r, ach: withAch(r.ach) }; }
async function adopt(pet) { const r = await mine('pingpong_commute_adopt', { p_pet: pet }); return { ...r, ach: withAch(r.ach) }; }
const pet = (what, id, name) => mine('pingpong_commute_pet', { p_do: what, p_pet: id ?? null, p_name: name ?? null });
// 🏆 손님도 보기는 됨
async function board(course) { const r = await call('pingpong_commute_board', { p_token: tok, p_course: course }); return r.status === 'ok' ? r : null; }
const fameJoin = (course, name) => mine('pingpong_commute_fame_join', { p_course: course, p_name: name });
const fameRename = (course, name) => mine('pingpong_commute_fame_rename', { p_course: course, p_name: name });

window.smashDirect = { me, start, finish, gacha, adopt, pet, board, fameJoin, fameRename };
