-- 준비하시고, 스매시! — 89: 🔑 PIN을 잊었을 때 '복구 코드'로 스스로 되찾기 (docs/public-launch/HANDOVER.md N-04)
-- ⚠️ 현행 아님(P-06): pingpong_recover → 95번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다.
--  · 복구 코드 = 8글자(예: K7QM-3XPA, 헷갈리는 0·O·1·I·L 뺀 31글자). 서버는 bcrypt 해시만 저장, 코드는 만들 때 딱 한 번만 보여 줌
--  · pingpong_recover_code(token, pin): 로그인한 사람이 PIN을 한 번 더 넣고 새 코드 받기 (예전 코드는 못 씀)
--      → 가입 직후에도 화면이 이걸 불러 코드를 보여 주면 됨 (가입 함수는 그대로)
--      PIN을 요구하는 까닭: 로그인 토큰만 훔친 사람이 코드를 새로 만들어 계정을 가져가지 못하게
--  · pingpong_recover_info(token): 코드를 만들어 둔 적이 있는지·언제 (화면이 '아직 안 만들었어요' 안내용)
--  · pingpong_recover(nick, code, new_pin): 로그인 화면 'PIN을 잊었어요'. 맞으면 PIN 바꾸고, 다른 기기 모두 로그아웃,
--      쓴 코드는 버리고 새 코드를 돌려줌(다시 보여 줘야 함) + 새 로그인 토큰
--      틀린 횟수·잠금은 로그인과 같은 칸(fail_count·locked_until·lock_count)을 함께 씀 → 5번 틀리면 5분 → 30분 → 60분
--      (8글자 31종 ≈ 8×10^11가지라 한 시간 5번으로는 못 맞힘)
--  · 결과 status — recover_code: ok(code) | no_session | wrong_pin | locked(wait)
--                  recover_info: ok(has, made_at) | no_session
--                  recover: ok(token, player, code) | no_user | no_code | wrong_code(left) | locked(wait) | bad_pin
--  · 운영자 PIN 초기화(01번 주석)는 그대로 쓸 수 있으나, 이제는 '복구 코드를 가진 사람'이 주인이라는 확인 수단이 생김
--  · 함수만 추가(+ 칸 2개). 86·88을 다시 실행해도 덮이지 않음

alter table public.pingpong_players add column if not exists recover_hash text;
alter table public.pingpong_players add column if not exists recover_at timestamptz;

-- 새 코드 8글자 (가운데 '-'는 보여 줄 때만, 저장·비교는 붙여서 대문자로)
create or replace function public.pingpong__recover_new() returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   -- 31글자 (0·O·1·I·L 뺌)
  b bytea := gen_random_bytes(8);
  s text := '';
begin
  for i in 0..7 loop
    s := s || substr(abc, 1 + (get_byte(b, i) % 31), 1);
  end loop;
  return s;
end $$;
revoke all on function public.pingpong__recover_new() from public, anon, authenticated;

-- 사람이 넣은 코드 다듬기: 공백·'-' 지우고 대문자 (소문자로 넣어도 맞게)
create or replace function public.pingpong__recover_norm(p text) returns text
language sql immutable as $$
  select upper(regexp_replace(coalesce(p, ''), '[\s\-]', '', 'g'));
$$;
revoke all on function public.pingpong__recover_norm(text) from public, anon, authenticated;

-- 로그인한 사람이 새 복구 코드 받기 (PIN 확인)
create or replace function public.pingpong_recover_code(p_token text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); c text; lock_min int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  if pl.locked_until is not null and pl.locked_until > now() then
    return json_build_object('status', 'locked', 'wait', ceil(extract(epoch from pl.locked_until - now())));
  end if;
  if pl.pin_hash <> crypt(coalesce(p_pin, ''), pl.pin_hash) then
    -- 로그인과 같은 잠금 (토큰을 훔친 사람이 여기서 PIN을 맞혀 보지 못하게)
    if pl.fail_count + 1 >= 5 then
      lock_min := case when coalesce(pl.lock_count, 0) = 0 then 5 when coalesce(pl.lock_count, 0) = 1 then 30 else 60 end;
      update pingpong_players set fail_count = 0, locked_until = now() + (lock_min || ' minutes')::interval, lock_count = coalesce(pl.lock_count, 0) + 1 where id = pl.id;
      return json_build_object('status', 'locked', 'wait', lock_min * 60);
    end if;
    update pingpong_players set fail_count = fail_count + 1 where id = pl.id;
    return json_build_object('status', 'wrong_pin', 'left', 5 - (pl.fail_count + 1));
  end if;
  c := pingpong__recover_new();
  update pingpong_players set recover_hash = crypt(c, gen_salt('bf', 10)), recover_at = now(), fail_count = 0 where id = pl.id;
  return json_build_object('status', 'ok', 'code', substr(c, 1, 4) || '-' || substr(c, 5, 4));
end $$;
revoke all on function public.pingpong_recover_code(text, text) from public;
grant execute on function public.pingpong_recover_code(text, text) to anon, authenticated;

-- 복구 코드를 만든 적 있는지
create or replace function public.pingpong_recover_info(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok', 'has', pl.recover_hash is not null, 'made_at', pl.recover_at);
end $$;
revoke all on function public.pingpong_recover_info(text) from public;
grant execute on function public.pingpong_recover_info(text) to anon, authenticated;

-- PIN을 잊었을 때: 닉네임 + 복구 코드 + 새 PIN
create or replace function public.pingpong_recover(p_nick text, p_code text, p_new_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players; lock_min int; c text;
begin
  select * into pl from pingpong_players where nick_key = pingpong__nick_key(p_nick) for update;
  if not found then return json_build_object('status', 'no_user'); end if;
  if pl.locked_until is not null and pl.locked_until > now() then
    return json_build_object('status', 'locked', 'wait', ceil(extract(epoch from pl.locked_until - now())));
  end if;
  if pl.recover_hash is null then return json_build_object('status', 'no_code'); end if;
  if coalesce(p_new_pin, '') !~ '^[0-9]{4}$' then return json_build_object('status', 'bad_pin'); end if;
  if pl.recover_hash <> crypt(pingpong__recover_norm(p_code), pl.recover_hash) then
    if pl.fail_count + 1 >= 5 then
      lock_min := case when coalesce(pl.lock_count, 0) = 0 then 5 when coalesce(pl.lock_count, 0) = 1 then 30 else 60 end;
      update pingpong_players set fail_count = 0, locked_until = now() + (lock_min || ' minutes')::interval, lock_count = coalesce(pl.lock_count, 0) + 1 where id = pl.id;
      return json_build_object('status', 'locked', 'wait', lock_min * 60);
    end if;
    update pingpong_players set fail_count = fail_count + 1 where id = pl.id;
    return json_build_object('status', 'wrong_code', 'left', 5 - (pl.fail_count + 1));
  end if;
  -- 맞음: 새 PIN, 잠금 풀기, 모든 기기 로그아웃, 쓴 코드 버리고 새 코드
  c := pingpong__recover_new();
  update pingpong_players set pin_hash = crypt(p_new_pin, gen_salt('bf', 12)), fail_count = 0, lock_count = 0, locked_until = null,
      recover_hash = crypt(c, gen_salt('bf', 10)), recover_at = now(), last_seen = now()
    where id = pl.id returning * into pl;
  delete from pingpong_sessions where player_id = pl.id;
  return json_build_object('status', 'ok', 'token', pingpong__new_session(pl.id), 'player', pingpong__player_json(pl),
    'code', substr(c, 1, 4) || '-' || substr(c, 5, 4));
end $$;
revoke all on function public.pingpong_recover(text, text, text) from public;
grant execute on function public.pingpong_recover(text, text, text) to anon, authenticated;
