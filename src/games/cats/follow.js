// 🐾 고양이마다 있는 곳 (docs/dev/cats.md 4단계): 'plaza' 광장(나를 따라옴) · 'home' 우리 집 · 'pier' 선착장 — 늘 한 곳에만 (12/25 사용자: 광장 고양이와 집 고양이를 나눔)
//  · 기본 = ♥3 이상 모두 광장(12/4 사용자: 피리 부는 사나이처럼 줄지어) · 집 = 서버 account.home.cats(SQL 144, ♥6) · 선착장 = 이 PC localStorage(선수마다)
//  · 다른 사람에게는 맨 앞 한 마리만 보임(그래픽 부하, plazaCats.js myCatState)
//  · three·화면 코드 없음 → 탁구 화면(matchCat.js)도 가볍게 씀
import { account } from '../../account.js';
import { HOME_OPEN } from '../home/rules.js';
import { CAT_IDS, HOME_CAT_HEART, heartOf } from './rules.js';

const PIER_KEY = (pid) => 'smash-cat-home-' + pid; // 선착장에 둔 고양이들 (⚠️ 열쇠 이름은 옛날 '집에 두기' 때 것 — 바꾸지 않기)
function pierSet() {
  try { return new Set(JSON.parse(localStorage.getItem(PIER_KEY(account.player?.id)) || '[]')); } catch { return new Set(); }
}
// 우리 집에 둔 고양이들. 접속 직후엔 서버 답(account.home)이 아직 없음 → 지난번에 기억해 둔 것으로 (집 고양이가 광장에 잠깐 나왔다 사라지지 않게)
const HOUSE_KEY = (pid) => 'smash-cat-house-' + pid;
let kept = ''; // 마지막으로 적어 둔 것 (매 프레임 다시 적지 않게)
function inHome(id) {
  if (!HOME_OPEN) return false;
  const k = HOUSE_KEY(account.player?.id), h = account.home;
  if (h) {
    const L = h.house ? h.cats || [] : [], v = k + L.join();
    if (v !== kept) { kept = v; try { localStorage.setItem(k, JSON.stringify(L)); } catch { /* 무시 */ } }
    return L.includes(id);
  }
  try { const L = JSON.parse(localStorage.getItem(k)); if (Array.isArray(L)) return L.includes(id); } catch { /* 무시 */ }
  return heartOf(account.cats?.[id]?.pts) >= HOME_CAT_HEART; // 이 PC에서 처음 = 서버 답이 올 때까지 집에 갈 수 있는 고양이만 기다림
}
// 지금 있는 곳: 'plaza' | 'home' | 'pier' | null(♥3 전 — 아직 내 고양이가 아님)
export function placeOf(id) {
  if (!account.player?.id || heartOf(account.cats?.[id]?.pts) < 3) return null;
  return inHome(id) ? 'home' : pierSet().has(id) ? 'pier' : 'plaza';
}
// 따라오는 고양이 id들: 하트(점수) 높은 순 = 줄 서는 순서
export function followList() {
  if (!account.player?.id || !account.cats) return [];
  return CAT_IDS.filter((id) => placeOf(id) === 'plaza').sort((a, b) => account.cats[b].pts - account.cats[a].pts || CAT_IDS.indexOf(a) - CAT_IDS.indexOf(b));
}
export function setPier(id, on) {
  const s = pierSet();
  if (on) s.add(id); else s.delete(id);
  try { localStorage.setItem(PIER_KEY(account.player?.id), JSON.stringify([...s])); } catch { /* 무시 */ }
}
// 행동 끄고 켜기 (12/25 사용자): 비비기 rub · 낚시 구경 watch · 마중 greet · 탁구 응원 cheer (rules.js DUTIES) — 기본 켜짐, 끈 것만 이 PC에 기억
const OFF_KEY = (pid) => 'smash-cat-off-' + pid;
let offFor = null, off = new Set(); // 매 프레임 물어보므로 한 번만 읽음
function offSet() {
  const pid = account.player?.id;
  if (offFor !== pid) { offFor = pid; try { off = new Set(JSON.parse(localStorage.getItem(OFF_KEY(pid)) || '[]')); } catch { off = new Set(); } }
  return off;
}
export const does = (id, k) => !offSet().has(id + ':' + k);
export function setDoes(id, k, on) {
  const s = offSet();
  if (on) s.delete(id + ':' + k); else s.add(id + ':' + k);
  try { localStorage.setItem(OFF_KEY(account.player?.id), JSON.stringify([...s])); } catch { /* 무시 */ }
}
// 📣 탁구할 때 응원 올 한 마리: 광장 줄에서 맨 앞 ♥5(없으면 선착장에 둔 ♥5 중 하트 가장 높은) · 집에 둔 고양이와 응원을 끈 고양이는 안 옴
export function cheerCat() {
  if (!account.loggedIn || !account.cats) return null;
  const ok = (id) => heartOf(account.cats[id]?.pts) >= 5 && does(id, 'cheer');
  return followList().find(ok) || CAT_IDS.filter((id) => ok(id) && placeOf(id) === 'pier').sort((a, b) => account.cats[b].pts - account.cats[a].pts)[0] || null;
}
