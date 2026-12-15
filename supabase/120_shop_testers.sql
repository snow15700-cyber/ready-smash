-- 준비하시고, 스매시! — 120: 🧪 상점 닫아도 '테스트 계정'은 뽑기·구매 가능 (12/15 사용자 요청)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 95·96 뒤에.
--
-- 왜: test와 main은 같은 DB라 '테스트 사이트에서만 열기'는 안전하게 못 함(화면이 보낸 값은 못 믿음).
--     대신 서버가 '계정'으로 판단: 관리자 화면에서 🚨 상점 닫기를 켜도, 명단에 있는 계정은 뽑기·구매가 된다.
--     ⚠️ 같은 DB라 테스트로 뽑아도 진짜 코인이 빠지고 진짜 아이템이 들어옴. 명단 계정은 main 주소에서도 뽑힘(계정 기준).
--
-- 어떻게 (뽑기·구매 함수는 안 바꿈):
--  · 명단 = pingpong_config 'shop_testers' (선수 id를 쉼표로 이음, 기본 빈칸)
--  · pingpong__session_player(로그인 확인)가 '지금 부르는 선수 id'를 이번 요청 동안만 기억(set_config … true)
--    → 95 것 그대로 + 한 줄. ⚠️ 95를 다시 실행하면 이 한 줄이 빠지므로 120도 다시.
--  · pingpong__shop_closed()는 '닫힘'이어도 지금 선수가 명단에 있으면 false(열림)
--    → 뽑기(pingpong_gacha)·구매(pingpong_buy)는 이미 로그인 확인 뒤에 이걸 부르므로 그대로 적용
--  · 공지(pingpong_notice)는 로그인 없이 불러서 모두에게 '닫힘'으로 보임 → 명단 계정도 첫 뽑기만 기계 연출 없이 바로 공이 나옴(그 뒤엔 평소대로)

insert into public.pingpong_config(key, value) values ('shop_testers', '') on conflict (key) do nothing;

-- 95 그대로 + 맨 아래 set_config 한 줄
create or replace function public.pingpong__session_player(p_token text) returns public.pingpong_players
language plpgsql security definer set search_path = public, extensions as $$
declare s pingpong_sessions; pl pingpong_players;
begin
  select * into s from pingpong_sessions
    where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and expires_at > now()
    and created_at > now() - interval '90 days';   -- 86: 절대 만료 90일 (슬라이딩 30일 연장과 별개)
  if not found then return null; end if;
  if exists (select 1 from pingpong_players where id = s.player_id and banned_until > now()) then return null; end if;   -- 95: 정지
  update pingpong_sessions set expires_at = now() + interval '30 days' where token_hash = s.token_hash;
  update pingpong_players set last_seen = now() where id = s.player_id returning * into pl;
  perform set_config('pingpong.pid', pl.id::text, true);   -- 120: 이번 요청 동안만 '지금 선수' 기억 (상점 테스트 계정 판단용)
  return pl;
end $$;
revoke all on function public.pingpong__session_player(text) from public, anon, authenticated;

-- 96 + 테스트 계정 예외
create or replace function public.pingpong__shop_closed() returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(pingpong__cfg('shop_closed') = 'true', false)
     and not (coalesce(current_setting('pingpong.pid', true), '') <> ''
              and current_setting('pingpong.pid', true) = any(string_to_array(coalesce(pingpong__cfg('shop_testers'), ''), ',')));
$$;
revoke all on function public.pingpong__shop_closed() from public, anon, authenticated;

-- ───────── 명단 손보기 (필요한 줄만 '--'를 지우고 닉네임을 넣어 실행) ─────────
-- ➕ 명단에 넣기:
-- update public.pingpong_config set value = trim(both ',' from concat_ws(',', nullif(value, ''), (select id::text from public.pingpong_players where nick_key = public.pingpong__nick_key('여기에_닉네임'))))
--   where key = 'shop_testers' and (select id from public.pingpong_players where nick_key = public.pingpong__nick_key('여기에_닉네임')) is not null;
-- ➖ 명단 비우기:
-- update public.pingpong_config set value = '' where key = 'shop_testers';
-- 🔎 지금 명단 보기 (닉네임으로):
select p.nick as "상점 테스트 계정", (select value from public.pingpong_config where key = 'shop_closed') as "상점 닫힘"
from public.pingpong_players p
where p.id::text = any(string_to_array(coalesce((select value from public.pingpong_config where key = 'shop_testers'), ''), ','));
