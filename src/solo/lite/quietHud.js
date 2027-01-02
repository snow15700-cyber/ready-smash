// 🏓 탁구 입구 배포용 (docs/dev/pingpong-solo.md 9장): 광장 메뉴는 없고 '조용한 모양' 표시와 크기 값만 (원래 = ui/quietHud.js)
import { IS_MOBILE, QUIET_M } from '../../ui/state.js';
export const QUIET = !IS_MOBILE && new URLSearchParams(location.search).get('hud') !== 'old';
export { QUIET_M };
const root = document.documentElement;
function fit() { root.style.setProperty('--qh-s', Math.max(0.68, Math.min(1.25, innerWidth / 1600, innerHeight / 900)).toFixed(3)); }
if (QUIET) root.classList.add('quiet-hud');
if (!QUIET_M) { addEventListener('resize', fit); fit(); }
export const quietDebug = null;
