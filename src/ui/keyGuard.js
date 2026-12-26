// ⌨️ 글쇠 문지기 — 창이 열린 동안 글쇠가 뒤의 광장(걷기·빠른 채팅·눈싸움·Ctrl+K)으로 새지 않게 한다.
//  창(window)에서 먼저 등록한 것부터 불리므로 main.js 맨 앞에서 불러온다. 글 쓰기·Tab·단추 누르기는 브라우저가 그대로 처리.
//  setKeyGuard(fn) = 모든 keydown을 fn(e)만 받음 · setKeyGuard(null) = 풀기. keyup은 막지 않음(걷던 글쇠를 뗄 수 있게)
let guard = null;
export const setKeyGuard = (fn) => { guard = fn; };
addEventListener('keydown', (e) => {
  if (!guard) return;
  e.stopImmediatePropagation();
  guard(e);
}, true);

// 🖱️ 오른쪽 단추 = 화면 돌리기 전용. 브라우저 메뉴는 게임 어디서나 안 뜨게 (글 쓰는 칸만 붙여넣기용으로 남김)
addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea, [contenteditable="true"]')) e.preventDefault(); });
