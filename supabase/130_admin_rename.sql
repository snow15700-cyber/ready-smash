-- 준비하시고, 스매시! — 130: ✏️ 관리자가 회원 닉네임 바꾸기 (12/15 사용자 요청 '관리자만 바꿀 수 있도록')
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 94·95 뒤에.
--
-- 함수 (관리자 화면에서 부름, 공통 결과 no_admin · need_reason · not_found):
--   pingpong_admin_rename(p_token, p_id, p_new_nick, p_reason)
--     → ok(old, nick) | bad_nick(1~10자 아님·금칙어) | taken(다른 사람이 쓰는 이름) | same(지금 이름과 똑같음)
--
-- 바꾸면:
--  · 회원 닉네임(pingpong_players.nick·nick_key) — 로그인은 새 닉네임 + 원래 PIN
--  · 랭킹·전적·낚시·09시 기록·관리자 목록은 선수 번호로 이어져 있어 저절로 새 이름
--  · 이름을 글자로 복사해 둔 곳도 같이 고침: 🎄 소원 닉네임 · 다른 사람의 천적 칭호 '(이름) 공포증' · 이 사람에 대한 신고 기록
--  · 그대로 두는 것: 09시 명예의 전당 이름(본인이 따로 지은 이름) · 관리자 변경 기록(그때 이름 그대로)
--  · 이 사람의 모든 기기는 로그아웃 → 새 닉네임으로 다시 로그인 (화면·광장 이름표가 바로 새 이름)
--  · 대문자·소문자만 바꾸기(예: abc → ABC)도 됨. 금칙어 검사는 가입과 같음(86 pingpong__bad_nick)
-- 변경 기록(94 pingpong_admin_log) action: player_rename — before/after에 {id, nick}. 화면에서 되돌리기 = 예전 이름으로 다시 바꾸기.

create or replace function public.pingpong_admin_rename(p_token text, p_id uuid, p_new_nick text, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  a pingpong_admins := pingpong__admin_of(p_token);
  p pingpong_players;
  n text := btrim(coalesce(p_new_nick, ''));
  k text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if char_length(n) < 1 or char_length(n) > 10 or pingpong__bad_nick(n) then return json_build_object('status', 'bad_nick'); end if;
  select * into p from pingpong_players where id = p_id for update;
  if p.id is null then return json_build_object('status', 'not_found'); end if;
  if n = p.nick then return json_build_object('status', 'same'); end if;
  k := pingpong__nick_key(n);
  if exists (select 1 from pingpong_players where nick_key = k and id <> p.id) then return json_build_object('status', 'taken'); end if;

  update pingpong_players set nick = n, nick_key = k where id = p.id;
  -- 글자로 복사해 둔 곳
  update pingpong_xmas_wishes set nickname = n where player_id = p.id;
  update pingpong_players set ach_n = ach_n || jsonb_build_object('nemesis', n)
    where id <> p.id and ach_n->>'nemesis' = p.nick;
  update pingpong_reports set target_key = k, target_nick = n where target_id = p.id;
  -- 들어와 있던 기기 로그아웃 (새 닉네임으로 다시 로그인)
  delete from pingpong_sessions where player_id = p.id;

  perform pingpong__admin_write(a.name, 'player_rename', n,
    jsonb_build_object('id', p.id, 'nick', p.nick), jsonb_build_object('id', p.id, 'nick', n), p_reason);
  return json_build_object('status', 'ok', 'old', p.nick, 'nick', n);
end $$;
revoke all on function public.pingpong_admin_rename(text, uuid, text, text) from public;
grant execute on function public.pingpong_admin_rename(text, uuid, text, text) to anon, authenticated;

-- 확인: 아래 줄 결과가 {"status" : "no_admin"} 이면 정상 (관리자 토큰 없이 부름)
select public.pingpong_admin_rename('', '00000000-0000-0000-0000-000000000000', '시험', '확인용');
