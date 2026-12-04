// 🐾 데리고 다니는 고양이 고르기 (docs/dev/cats.md 4단계 · 12/4 사용자: 피리 부는 사나이처럼 ♥3 이상은 모두)
//  · 기본 = ♥3 이상 모두 따라옴. 고양이 창에서 '🏠 집에 두기'를 누른 고양이만 빠짐 (이 PC localStorage, 선수마다)
//  · 다른 사람에게는 맨 앞 한 마리만 보임(그래픽 부하, plazaCats.js myCatState)
//  · three·화면 코드 없음 → 탁구 화면(matchCat.js)도 가볍게 씀
import { account } from '../../account.js';
import { CAT_IDS, heartOf } from './rules.js';

const HOME_KEY = (pid) => 'smash-cat-home-' + pid;
function homeSet() {
  try { return new Set(JSON.parse(localStorage.getItem(HOME_KEY(account.player?.id)) || '[]')); } catch { return new Set(); }
}
// 따라오는 고양이 id들: 하트(점수) 높은 순 = 줄 서는 순서
export function followList() {
  if (!account.player?.id || !account.cats) return [];
  const home = homeSet();
  return CAT_IDS.filter((id) => heartOf(account.cats[id]?.pts) >= 3 && !home.has(id)).sort((a, b) => account.cats[b].pts - account.cats[a].pts || CAT_IDS.indexOf(a) - CAT_IDS.indexOf(b));
}
export const isFollowing = (id) => followList().includes(id);
export function setHome(id, home) {
  const s = homeSet();
  if (home) s.add(id); else s.delete(id);
  try { localStorage.setItem(HOME_KEY(account.player?.id), JSON.stringify([...s])); } catch { /* 무시 */ }
}
