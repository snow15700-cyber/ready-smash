/* ❄️ 마지막 퇴근길: 못 본 엔딩 힌트 (12/22 사용자 확정). 엔딩을 하나라도 본 뒤에만, 못 본 것만 나옴.
   쓰는 곳 = 끝 화면(lastride-link.js) · 09시 로비 제목 아래 줄(03-lobby-ui.js storyWho). 글은 여기만 고치면 됨 */
const LASTRIDE_HINTS = { 1: '무섭다고 말해도 괜찮아요.', 2: '끝까지 괜찮은 척한다면.', 3: '모두가 안전하다고 말하는 곳으로.', 4: '부재중 전화 2통.' };
const lastrideHints = seen => seen.length ? [1, 2, 3, 4].filter(n => !seen.includes(n)).map(n => LASTRIDE_HINTS[n]) : [];
