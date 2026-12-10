-- 준비하시고, 스매시! — 87: 👤 손님 닉네임 검사 (docs/public-launch/HANDOVER.md N-01)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다.
--  · 손님은 서버에 계정이 없어서 가입 금칙어(86)를 거치지 않았다 → 손님으로 들어가기 전에 이 함수로 물어본다
--  · 결과: ok | bad_nick(길이·금칙어, 86 pingpong__bad_nick) | taken(이미 회원이 쓰는 닉네임)
--  · 회원 닉네임이 있는지 알려 주지만, 로그인(no_user/wrong_pin)도 이미 알려 주므로 새로 드러나는 것은 없다
--  · 이 SQL 전에 코드가 먼저 배포돼도 괜찮다 (함수가 없으면 화면이 이 PC의 금칙어 검사만 하고 들여보냄)

create or replace function public.pingpong_guest_nick(p_nick text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare n text := btrim(coalesce(p_nick, ''));
begin
  if char_length(n) < 1 or char_length(n) > 10 then return json_build_object('status', 'bad_nick'); end if;
  if pingpong__bad_nick(n) then return json_build_object('status', 'bad_nick'); end if;
  if exists (select 1 from pingpong_players where nick_key = pingpong__nick_key(n)) then return json_build_object('status', 'taken'); end if;
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong_guest_nick(text) from public;
grant execute on function public.pingpong_guest_nick(text) to anon, authenticated;
