// 🏠 접속하면 어디서 시작하나 (✅ 12/25 사용자, docs/dev/entry.md 2장): 집이 있는 사람만 집 —
//  ① 그날(한국 시간) 첫 접속  ② 겨울 마을(내 집·마을 길·친구 집)에서 껐을 때 · 그 밖엔 모두 광장
// 이 브라우저에 적어 둠 { nick, day, home 집이 있나, vil 마을에 있나 } — 로그인 전에 어느 접속 화면을 띄울지도 이걸로 고름. 처음 쓰는 기기는 광장 화면
import { account, lastNick, store } from '../account.js';
import { HOME_OPEN } from '../games/home/rules.js';

const Q = new URLSearchParams(location.search);
const KEY = 'smash-start' + (Q.get('acct') ? `-${Q.get('acct')}` : ''), TOKEN = 'smash-token' + (Q.get('acct') ? `-${Q.get('acct')}` : '');
const FORCE = Q.get('start'); // 시험용: ?start=home | plaza
// 📦 09시 연동 링크로 막 돌아온 탭: 확인 창이 광장에서 뜨므로 광장에서 시작 (games/commute/plazaCommute.js)
const linking = () => { try { return Q.has('cm_move') || !!sessionStorage.getItem('smash-cm-move'); } catch { return false; } };
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const read = (nick) => { try { const r = JSON.parse(store.get(KEY)); return r && r.nick === nick ? r : null; } catch { return null; } };
function write(p) { if (account.loggedIn) store.set(KEY, JSON.stringify({ ...(read(account.nick) || { day: '', home: false, vil: false }), ...p, nick: account.nick })); }

// 로그인 전: 지난번 기록으로 짐작
export function guessStart() {
  if (!HOME_OPEN || FORCE === 'plaza' || linking() || !store.get(TOKEN)) return 'plaza';
  const r = read(lastNick());
  return r?.home && (FORCE === 'home' || r.vil || r.day !== today()) ? 'home' : 'plaza';
}
// 로그인 뒤: 집이 있다면 집에서 시작할 차례인가 (집이 있는지는 서버에 물어봄)
export function homeDue() {
  if (!HOME_OPEN || !account.loggedIn || FORCE === 'plaza' || linking()) return false;
  const r = read(account.nick);
  return FORCE === 'home' || !r || r.vil || r.day !== today();
}
export const noteStart = () => write({ day: today() }); // 들어옴 = 오늘 첫 접속은 끝
export const noteHouse = (on) => { if (!!read(account.nick)?.home !== !!on) write({ home: !!on }); };
export const noteVillage = (on) => { if (!!read(account.nick)?.vil !== !!on) write({ vil: !!on }); };
