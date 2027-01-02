// 🖱️ 화면 돌리기 방향 설정 (docs/dev/plaza/basics.md 1장). 기본 = 좌우·상하 반전 둘 다 켬 (1/2 사용자 확정)
// 둘 다 끄면 '화면을 손으로 잡아끄는' 방식: 풍경이 손을 따라옴(오른쪽으로 끌면 왼쪽을 봄, 아래로 끌면 위를 봄 — 스트리트뷰·지도 앱처럼).
// ⚙️ 설정의 좌우 반전·상하 반전을 켜면 그 축만 반대(둘 다 켜면 보통 3D 게임처럼 '끄는 쪽을 봄'). 이 기기에 기억.
// 저장 이름을 새로 바꿔서(끝에 2) 예전에 저장한 사람도 모두 한 번 새 기본으로 시작
const KEY = 'smash-cam-invert2';
let prefs = { x: true, y: true };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); prefs = { x: o?.x !== false, y: o?.y !== false }; } catch { /* 기본값 */ }
export const camInvert = () => prefs;
export function setCamInvert(axis, on) {
  prefs = { ...prefs, [axis]: !!on };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* 저장 못 해도 이번엔 적용 */ }
}
