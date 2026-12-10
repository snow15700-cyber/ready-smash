// 닉네임 금칙어 (서버 86 pingpong__bad_nick = 54번 09시 명예의 전당 목록과 같게). 바꾸면 SQL도 같이
// 쓰는 곳: 로컬 가짜 서버(가입·손님 검사), 손님 입장(ui/login.js — 서버에 못 물어볼 때)
const BAD_NICKS = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져',
  '섹스', '보지', '자지', 'fuck', 'shit', 'bitch', 'sex', 'admin', '운영자', '관리자'];
export const isBadNick = (n) => { const flat = String(n || '').toLowerCase().replace(/[\s_.\-0-9]/g, ''); return BAD_NICKS.some((w) => flat.includes(w)); };
