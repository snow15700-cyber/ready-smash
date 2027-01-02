-- 🧭 203 숨은 단골과 수다 (docs/dev/residents.md 7-9) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 201 다음에 (202는 이 안에 들어 있음). 201·202를 다시 실행하면 203도 다시.
--
-- 무엇: 누구와 이야기할 수 있는지 한 곳(pingpong__res_ok)에서 정함 — 주민 8명·김제빵은 누구나, 단골 6명은 다섯 번째 부탁까지 끝낸 사람만
--  · 다시 만드는 함수: pingpong_res_friend · pingpong_res_begin · pingpong_res_box (이름을 확인하는 줄만 바뀜, 나머지는 201과 같음)
-- 표·기존 회원 정보·코인·기억은 안 건드림. AI를 켜고 끄는 것도 그대로.

create or replace function public.pingpong__res_ok(p_pid uuid, p_res text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(p_res in ('caster', 'master', 'sleuth', 'courier', 'granny', 'singer', 'reporter', 'poet', 'baker')
    or (p_res in ('late', 'angler', 'butler', 'penguin', 'snowkid', 'star') and exists (select 1 from pingpong_npc where player_id = p_pid and npc_id = p_res and step >= 5)), false)
$$;
revoke all on function public.pingpong__res_ok(uuid, text) from public, anon, authenticated;

create or replace function public.pingpong_res_friend(p_token text, p_act text, p_res text default null, p_val text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not in ('me', 'meet', 'pet', 'forget') then return json_build_object('status', 'bad'); end if;
  if p_act <> 'me' and not pingpong__res_ok(pl.id, p_res) then return json_build_object('status', 'bad'); end if;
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

create or replace function public.pingpong_res_begin(p_key text, p_token text, p_res text, p_est numeric) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  c pingpong_res_config; pl pingpong_players; b record; used int; tid uuid;
  today date := (now() at time zone 'Asia/Seoul')::date;
  est numeric := least(greatest(coalesce(p_est, 0.004), 0.0001), 0.05);
begin
  select * into c from pingpong_res_config where id = 1;
  if c.secret_hash is null or c.secret_hash is distinct from encode(digest(coalesce(p_key, ''), 'sha256'), 'hex') then return json_build_object('status', 'bad_key'); end if;
  pl := pingpong__session_player(p_token);
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if not pingpong__res_ok(pl.id, p_res) then return json_build_object('status', 'bad'); end if;
  if not exists (select 1 from pingpong_res_agrees where player_id = pl.id and ver >= 4) then return json_build_object('status', 'agree'); end if;
  -- 한 줄로 세움: 여럿이 한꺼번에 말해도 하루 30마디·한도를 안 넘게
  select * into c from pingpong_res_config where id = 1 for update;
  if not c.is_on then return json_build_object('status', 'off'); end if;
  used := pingpong__res_used(pl.id, today);
  if used >= 30 then return json_build_object('status', 'daily'); end if;
  select * into b from pingpong__res_budget(today);
  if b.used_today + est > b.today_cap then return json_build_object('status', 'budget'); end if;
  delete from pingpong_res_turns where at < now() - interval '8 days';
  insert into pingpong_res_turns(day_kst, player_id, res, est) values (today, pl.id, p_res, est) returning id into tid;
  insert into pingpong_res_days(day_kst, usd, turns) values (today, est, 1)
    on conflict (day_kst) do update set usd = pingpong_res_days.usd + excluded.usd, turns = pingpong_res_days.turns + 1;
  update pingpong_res_friends set box_at = now() where player_id = pl.id and res = p_res and box is not null;
  return json_build_object('status', 'ok', 'ticket', tid, 'left', 29 - used,
    'days', coalesce((select days from pingpong_res_friends where player_id = pl.id and res = p_res), 0));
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
  if not pingpong__res_ok(pl.id, p_res) or length(coalesce(p_new, '')) > 8000 then return json_build_object('status', 'bad'); end if;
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
  foreach f in array array['pingpong_res_friend(text, text, text, text)', 'pingpong_res_begin(text, text, text, numeric)', 'pingpong_res_box(text, text, text, text, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 203' as done;
