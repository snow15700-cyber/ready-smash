// 🙈 광장에서 이 사람 숨기기 (HANDOVER E-14 앞부분, 사용자 확정 12/10) — 내 화면에서만, 이 브라우저에 닉네임으로 기억
//  숨긴 사람: 광장 캐릭터·이름표·말풍선·감정표현·기록 창 채팅·들어옴/나감·초대가 안 보임 (ui/plaza.js rebuild·onMsg, ui/plazaCall.js)
//  탁구대에 서 있으면 자리는 '사람 있음'으로 남김(겹쳐 서기 방지) · 경기 화면 안에서는 못 숨김 · 광장 N명 숫자에는 그대로 셈
const KEY = 'smash-hidden-nicks', MAX = 50;
let set = null;
function load() {
  if (set) return set;
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); set = new Set(Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(-MAX) : []); } catch { set = new Set(); }
  return set;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...load()].slice(-MAX))); } catch { /* 저장 못 해도 이번엔 숨김 */ } };
const norm = (nick) => String(nick || '').trim().toLowerCase();
export const isHidden = (nick) => !!nick && load().has(norm(nick));
export function hideNick(nick) { const n = norm(nick); if (!n) return; load().delete(n); load().add(n); save(); }
export function unhideNick(nick) { load().delete(norm(nick)); save(); }
