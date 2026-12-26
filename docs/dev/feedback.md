# 📮 건의·버그 제보

게임 안에서 개발자에게 글을 보내고, 관리자 화면에서 읽는다. (12/26 사용자 요청)

## 1. 보내기 (`src/ui/feedback.js`, 모양 `src/styles/feedback.css`)
- **여는 곳**: 광장·마을·집 안 메뉴 맨 아래 '건의·버그 제보'(`quietHud.js`, PC·휴대폰) · Ctrl+K '건의 · 버그 제보'. 누를 때 파일을 불러온다.
- **로그인한 사람만**. 손님에게는 '로그인하기' 단추만 보임.
- 종류 = 버그·건의·기타, 글 2~500자. 쓰다가 닫거나 보내기에 실패해도 글은 남음(페이지를 닫을 때까지). 바깥을 누르면 닫히지만 쓰던 글이 있으면 안 닫힘.
- **기기 정보와 최근 오류**: 버그일 때만, 체크를 켜 둔 경우(기본 켬)에만 같이 보냄 — 브라우저 이름표, 화면 크기, 있던 곳, test/main, 사흘 안의 오류 5개까지(`crash.js`가 이 기기에 모아 둔 `smash-errs`). 창에 무엇을 보내는지 적어 두고 `privacy.html` 1·2·4번에도 적음 — 보내는 것을 늘리면 두 곳 다 고치기.
- 열린 동안 글쇠는 이 창만 받음: `src/ui/keyGuard.js setKeyGuard`(main.js 맨 앞에서 등록). 다른 창에도 쓸 수 있음.

## 2. 서버 (`supabase/166_feedback.sql`)
- 표 `pingpong_feedbacks`(RLS 잠금). 계정을 지우면 보낸 글도 같이 지워짐.
- `pingpong_feedback(토큰, 종류, 글, 정보)` → `ok`·`already`(오늘 같은 글)·`too_many`(하루 10개)·`bad`·`no_session`. 정보가 8,000자를 넘거나 모양이 이상하면 글만 저장.
- `pingpong_admin_feedbacks`·`pingpong_admin_feedback_done`(메모 2자 이상, 변경 기록에 남음).
- 가짜 서버(`localServer.js`)도 같은 규칙(보내기만, `db.feedbacks`).

## 3. 읽기 (`/admin.html` → 📮 건의·버그, `src/admin/feedbacks.js`)
- 안 본 것 숫자 딱지, 안 본 것만/모두, 보낸 사람을 누르면 그 사람 화면, 기기·오류 펼쳐 보기, '처리함'(되돌릴 수 없음). 보낸 사람에게 알림은 안 감.

## 남은 일
- `contact.html`의 구글 폼 주소는 아직 비어 있음 → PIN을 잊은 사람·손님은 보낼 길이 없음(HANDOVER L-11, 폼 주소는 사용자가).
- 답장·처리 결과를 보낸 사람에게 보여 주기(만들지 아직 안 정함).
