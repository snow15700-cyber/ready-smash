// 🎁 못 본 뽑기 결과 (12/15, 뽑기 중 3D 오류 → 새로고침하면 결과를 못 보던 문제)
// 서버는 뽑는 순간 아이템을 옷장에 넣는다(결과가 먼저). 화면 연출이 끝나 '나가기'를 누르기 전에 페이지가 꺼지면
// 무엇을 뽑았는지 알 길이 없어서, 서버 결과가 오자마자 이 브라우저에 적어 두고 '나가기'(결과 목록을 보여 줌)에서 지운다.
// 다음에 꾸미기를 열면 그 결과를 다시 보여 준다 (ui/dress.js). 로그인 직후엔 알림 (ui/login.js checkDaily).
import { account } from './account.js';

const KEY = 'smash-gacha-unseen';
const KEEP_MS = 3 * 24 * 3600 * 1000; // 사흘 지나면 버림
const pid = () => account.player?.id || '';

export function saveUnseen(pool, results) {
  if (!pid()) return;
  try { localStorage.setItem(KEY, JSON.stringify({ pid: pid(), at: Date.now(), pool, results })); } catch { /* 저장 못 해도 그만 */ }
}
export function clearUnseen() {
  try { localStorage.removeItem(KEY); } catch { /* 그만 */ }
}
// 내 계정 것만 ({ at, pool, results } 또는 null)
export function peekUnseen() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || !Array.isArray(v.results) || !v.results.length) return null;
    if (Date.now() - v.at > KEEP_MS) { clearUnseen(); return null; }
    return v.pid && v.pid === pid() ? v : null;
  } catch { return null; }
}
