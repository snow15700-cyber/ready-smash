-- 🍞 202 김제빵과 수다 (docs/dev/residents.md 7-8) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 201 다음에. 201을 다시 실행하면 202도 다시.
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_res_friend·pingpong_res_box → 203번 (고칠 땐 그 번호 파일을)
--
-- 무엇: 함수 2개만 다시 만듦 — 친해지기(pingpong_res_friend)와 잠긴 기억(pingpong_res_box)이 받는 사람 목록에 김제빵(baker)을 더함. 나머지는 201과 같음
-- 표·기존 회원 정보·코인·기억은 안 건드림.

create or replace function public.pingpong_res_friend(p_token text, p_act text, p_res text default null, p_val text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not in ('me', 'meet', 'pet', 'forget') then return json_build_object('status', 'bad'); end if;
  if p_act <> 'me' and (p_res is null or p_res not in ('caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet', 'baker')) then return json_build_object('status', 'bad'); end if;
  if p_act = 'meet' then
    insert into pingpong_res_friends(player_id, res, days, last_day) values (pl.id, p_res, 1, today)
      on conflict (player_id, res) do update set days = pingpong_res_friends.days + 1, last_day = today where pingpong_res_friends.last_day is distinct from today;
  elsif p_act = 'pet' then
    if p_val is null or p_val not in ('yes', 'no') then return json_build_object('status', 'bad'); end if;
    update pingpong_res_friends set pet = case p_val when 'yes' then '에이스' else '' end where player_id = pl.id and res = p_res and days >= 10;
    if not found then return json_build_object('status', 'not_yet'); end if;
  elsif p_act = 'forget' then
    delete from pingpong_res_friends where player_id = pl.id and res = p_res;
  end if;
  return json_build_object('status', 'ok', 'friends', pingpong__res_friends(pl.id));
end $$;

create or replace function public.pingpong_res_box(p_key text, p_token text, p_res text default null, p_old text default null, p_new text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players;
begin
  if not exists (select 1 from pingpong_res_config where id = 1 and secret_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex')) then return json_build_object('status', 'bad_key'); end if;
  pl := pingpong__session_player(p_token);
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_res is null then
    update pingpong_res_friends set box = null, box_at = null where box_at < now() - interval '60 days';
    return json_build_object('status', 'ok', 'pid', pl.id, 'boxes', coalesce((select json_object_agg(res, box) from pingpong_res_friends where player_id = pl.id and box is not null), '{}'::json));
  end if;
  if p_res not in ('caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet', 'baker') or length(coalesce(p_new, '')) > 8000 then return json_build_object('status', 'bad'); end if;
  if p_old is null then
    insert into pingpong_res_friends(player_id, res, box, box_at) values (pl.id, p_res, p_new, now())
      on conflict (player_id, res) do update set box = excluded.box, box_at = now() where pingpong_res_friends.box is null;
  else
    update pingpong_res_friends set box = p_new, box_at = now() where player_id = pl.id and res = p_res and box = p_old;
  end if;
  if not found then return json_build_object('status', 'busy'); end if;
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_res_friend(text, text, text, text)', 'pingpong_res_box(text, text, text, text, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 202' as done;
