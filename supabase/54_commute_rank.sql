-- 준비하시고, 스매시! — 54: 🚗 09시 랭킹·명예의 전당을 탁구 서버로 (docs/dev/commute.md 6장 2-4, 사용자 확정 11/29)
-- ⚠️ 현행 아님(P-06): pingpong_commute_fame_join·pingpong_commute_board → 75번 / pingpong_commute_finish → 147번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 53 다음에 실행 (53을 다시 실행했다면 54도 다시).
--
--  · 표 pingpong_commute_top  = 😭 아깝게 놓친 TOP 10 (코스마다 사람당 1줄: 일반 모드에서 60초 전에 끝난 가장 긴 판)
--  · 표 pingpong_commute_fame = 👑 명예의 전당 (코스마다 사람당 1줄: 남긴 이름 · 처음 클리어 · 무한모드 최고 기록)
--      두 표 모두 '옛 09시 기록'(old_dev = 옛 기기 ID를 sha256으로 바꾼 것 · 옛 닉네임#태그)과 '탁구 계정 기록'(player_id)이 섞여 있음
--      옛 줄은 2-5 이사 링크 때 그 사람 탁구 계정 줄로 바뀜 (같은 코스에 둘이면 더 좋은 쪽만)
--  · 기록은 모두 서버가 인정한 판(pingpong_commute_runs)으로만 — 브라우저가 보낸 숫자는 안 믿음
--      판 끝(finish)에서 저절로: TOP 10(일반 모드 · 60초 전) · 코스별 최고 기록(save.best) · 명예의 전당 무한 기록(이미 이름을 남긴 코스)
--      명예의 전당 이름 남기기는 따로(pingpong_commute_fame_join): 서버에 '그 코스 클리어'가 있어야 함, 코스마다 1번
--      이름 바꾸기(pingpong_commute_fame_rename): 이름을 남긴 뒤·무한 신기록 뒤 30분 안에만
--  · pingpong_commute_board(토큰 또는 null, 코스): TOP 10 · 명예의 전당 · 내 순위 (손님도 볼 수 있음)
--  · pingpong_commute_import(json): 옛 09시 서버에서 꺼낸 기록 넣기 — SQL Editor에서만 (anon 못 부름). 여러 번 넣어도 같은 결과
--      꺼내는 글은 supabase/until09-export.sql (09시 Supabase SQL Editor에서 실행)
--  · 이름: 탁구 계정 줄은 지금 탁구 닉네임(태그 없음), 옛 줄은 '닉네임#태그' (사용자 확정 11/29)

-- 저장 칸에 코스별 최고 기록 (일반 모드, 60초까지) — 로비 '최고 기록'·무한모드 열림(= clears)은 서버 값
alter table public.pingpong_commute_save add column if not exists best jsonb not null default '{}'::jsonb;
update public.pingpong_commute_save s set
  best = s.best || coalesce((select jsonb_object_agg(course, b) from (select r.course, max(least(r.secs, 60)) b from pingpong_commute_runs r
           where r.player_id = s.player_id and r.finished_at is not null and r.mode = 'normal' group by r.course) t
           where b > coalesce((s.best->>course)::numeric, 0)), '{}'::jsonb);

create table if not exists public.pingpong_commute_top (
  id        bigserial primary key,
  course    text not null,
  player_id uuid references public.pingpong_players(id) on delete cascade,   -- 탁구 계정 기록
  old_dev   text,                                                            -- 옛 09시 기록: sha256(기기 ID)
  old_nick  text,
  old_tag   text,
  secs      numeric(6,1) not null,
  car       text,
  at        timestamptz not null default now(),
  unique (course, player_id),
  unique (course, old_dev),
  check ((player_id is null) <> (old_dev is null))
);
create index if not exists pingpong_commute_top_rank on public.pingpong_commute_top (course, secs desc, at);
alter table public.pingpong_commute_top enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀

create table if not exists public.pingpong_commute_fame (
  id           bigserial primary key,
  course       text not null,
  player_id    uuid references public.pingpong_players(id) on delete cascade,
  old_dev      text,
  old_nick     text,
  old_tag      text,
  fame_name    text not null,
  car          text,
  cleared_at   timestamptz not null default now(),
  endless_best numeric(7,1),            -- null = 무한모드 기록 없음 (60초로 침)
  endless_at   timestamptz,
  rename_until timestamptz,             -- 이 시각까지 이름 바꾸기 가능
  unique (course, player_id),
  unique (course, old_dev),
  check ((player_id is null) <> (old_dev is null))
);
alter table public.pingpong_commute_fame enable row level security;

-- 명예의 전당 이름 검사 (09시 원래 규칙): 2~10자, 한글·영문·숫자·공백·_.- 만, 기본 금칙어 → 통과하면 다듬은 이름, 아니면 null
create or replace function public.pingpong__cm_fame_name(p text) returns text
language plpgsql immutable as $$
declare n text := regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g'); flat text;
begin
  if char_length(n) < 2 or char_length(n) > 10 then return null; end if;
  if n !~ '^[가-힣A-Za-z0-9 _.\-]+$' then return null; end if;
  flat := regexp_replace(lower(n), '[\s_.\-0-9]', '', 'g');
  if exists (select 1 from unnest(array['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져',
                                        '섹스', '보지', '자지', 'fuck', 'shit', 'bitch', 'sex', 'admin', '운영자', '관리자']) w where position(w in flat) > 0) then
    return null;
  end if;
  return n;
end $$;
revoke all on function public.pingpong__cm_fame_name(text) from public, anon, authenticated;

-- 판 끝 (53의 것 + 54: 코스별 최고 기록 · TOP 10 · 명예의 전당 무한 기록)
create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  s numeric;
  base int; raw int; give int; used int;
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;
  prev numeric;
  rec boolean := false;
  extra text[] := array[]::text[];
  fresh text[];
  top_new boolean := false;      -- 54: TOP 10용 내 기록을 깸
  fame_up boolean := false;      -- 54: 명예의 전당 무한 기록이 바뀜
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  sv := pingpong__cm_save(pl.id);
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'course', r.course, 'mode', r.mode,
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  base := floor(least(s, 60) / 2)::int;
  if r.car = 'roadster' then base := floor(base * 1.2)::int; end if;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  raw := base;
  give := least(raw, greatest(1000 - used, 0));
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
  j  := least(greatest(coalesce((p_stat->>'j')::int, 0), 0), 3);
  sl := case when r.car = 'time' then least(greatest(coalesce((p_stat->>'sl')::int, 0), 0), 2) else 0 end;
  q  := least(greatest(coalesce((p_stat->>'q')::int, 0), 0), 1 + floor(s / 3)::int, 60);
  pt := case when r.mode = 'endless' then s else least(s, 60) end;
  first_clear := s >= 60 and not (r.course = any(sv.clears));
  prev := coalesce((sv.eb->>r.course)::numeric, 0);
  rec := r.mode = 'endless' and s >= 60 and s > prev;
  update pingpong_commute_save set
    jumps = jumps + j, slows = slows + sl, quotes = least(quotes + q, 999),
    ee = ee + case when r.course = 'evening' and r.mode = 'endless' then 1 else 0 end,
    mclear = mclear or (r.course = 'morning' and s >= 60),
    pet_time = case when r.pet is not null and r.pet = any(pets)
      then jsonb_set(pet_time, array[r.pet], to_jsonb(round(coalesce((pet_time->>r.pet)::numeric, 0) + pt, 1))) else pet_time end,
    runs = runs + 1,
    clears = case when first_clear then clears || r.course else clears end,
    eb = case when rec then jsonb_set(eb, array[r.course], to_jsonb(s)) else eb end,
    -- 54: 코스별 최고 기록 (일반 모드, 60초까지)
    best = case when r.mode = 'normal' and least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  -- 54: 😭 아깝게 놓친 TOP 10 (일반 모드 · 0.1초 ~ 59.9초) — 내 줄을 더 좋을 때만
  if r.mode = 'normal' and s >= 0.1 and s < 60 then
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, now())
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  -- 54: 👑 명예의 전당 무한 기록 (이미 이름을 남긴 코스만, 더 좋을 때만) → 30분 동안 이름 바꾸기 가능
  if rec then
    update pingpong_commute_fame set endless_best = s, endless_at = now(), car = r.car, rename_until = now() + interval '30 minutes'
      where course = r.course and player_id = pl.id and coalesce(endless_best, 0) < s
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', 1000, 'capped', give < raw or used + give >= 1000,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- 저장 칸 json (52의 것 + 54: 최고 기록·클리어·무한 최고) — 09시 로비 기록·무한모드 열림을 서버 값으로
create or replace function public.pingpong__cm_json(s public.pingpong_commute_save) returns json
language sql stable as $$
  select json_build_object('cars', s.cars, 'pets', s.pets, 'pet', s.pet, 'names', s.pet_names, 'time', s.pet_time,
    'st', json_build_object('jumps', s.jumps, 'slows', s.slows, 'quotes', s.quotes, 'ee', s.ee, 'mclear', s.mclear),
    'best', s.best, 'eb', s.eb, 'clears', s.clears)
$$;
revoke all on function public.pingpong__cm_json(public.pingpong_commute_save) from public, anon, authenticated;

-- 👑 명예의 전당에 이름 남기기 (코스마다 1번) — 서버에 그 코스 클리어가 있어야 함. 무한 기록이 이미 있으면 같이 올라감
create or replace function public.pingpong_commute_fame_join(p_token text, p_course text, p_name text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  sv pingpong_commute_save;
  nm text := pingpong__cm_fame_name(p_name);
  first_at timestamptz; c text; eb numeric; eb_at timestamptz;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_course not in ('morning', 'evening', 'night') then return json_build_object('status', 'bad'); end if;
  if nm is null then return json_build_object('status', 'bad_name'); end if;
  sv := pingpong__cm_save(pl.id);
  if not (p_course = any(sv.clears)) then return json_build_object('status', 'not_cleared'); end if;
  if exists (select 1 from pingpong_commute_fame where course = p_course and player_id = pl.id) then
    return json_build_object('status', 'exists');
  end if;
  select min(finished_at) into first_at from pingpong_commute_runs
    where player_id = pl.id and course = p_course and finished_at is not null and secs >= 60;
  select car into c from pingpong_commute_runs
    where player_id = pl.id and course = p_course and finished_at is not null and secs >= 60 order by finished_at desc limit 1;
  eb := nullif(coalesce((sv.eb->>p_course)::numeric, 0), 0);
  if eb is not null then
    select finished_at, car into eb_at, c from pingpong_commute_runs
      where player_id = pl.id and course = p_course and mode = 'endless' and finished_at is not null and secs = eb order by finished_at limit 1;
  end if;
  insert into pingpong_commute_fame (course, player_id, fame_name, car, cleared_at, endless_best, endless_at, rename_until)
    values (p_course, pl.id, nm, c, coalesce(first_at, now()), eb, case when eb is not null then coalesce(eb_at, now()) end, now() + interval '30 minutes')
    on conflict (course, player_id) do nothing;
  return json_build_object('status', 'ok', 'name', nm);
end $$;
revoke all on function public.pingpong_commute_fame_join(text, text, text) from public;
grant execute on function public.pingpong_commute_fame_join(text, text, text) to anon, authenticated;

-- 명예의 전당 이름 바꾸기 (이름을 남긴 뒤·무한 신기록 뒤 30분 안에만)
create or replace function public.pingpong_commute_fame_rename(p_token text, p_course text, p_name text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  nm text := pingpong__cm_fame_name(p_name);
  ok boolean;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if nm is null then return json_build_object('status', 'bad_name'); end if;
  update pingpong_commute_fame set fame_name = nm
    where course = p_course and player_id = pl.id and rename_until > now() returning true into ok;
  return json_build_object('status', case when ok then 'ok' else 'late' end, 'name', nm);
end $$;
revoke all on function public.pingpong_commute_fame_rename(text, text, text) from public;
grant execute on function public.pingpong_commute_fame_rename(text, text, text) to anon, authenticated;

-- 🏆 코스 하나의 TOP 10 · 명예의 전당(1000명까지) · 내 순위 — 토큰이 없으면(손님) 내 것 없이
--   줄 = { rank, name(탁구 닉네임 또는 옛 닉네임), tag(옛 줄만), old, secs, car, at, me }
--   명예의 전당 줄 = { rank, fame_name, name, tag, old, car, cleared_at, endless_best, endless_at, me }
create or replace function public.pingpong_commute_board(p_token text, p_course text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := (pingpong__session_player(p_token)).id;
  mt pingpong_commute_top;
  mf pingpong_commute_fame;
  sv pingpong_commute_save;
begin
  if p_course not in ('morning', 'evening', 'night') then return json_build_object('status', 'bad'); end if;
  if me is not null then
    select * into mt from pingpong_commute_top where course = p_course and player_id = me;
    select * into mf from pingpong_commute_fame where course = p_course and player_id = me;
    select * into sv from pingpong_commute_save where player_id = me;
  end if;
  return json_build_object('status', 'ok', 'course', p_course,
    'top', coalesce((select json_agg(x order by x.rank, x.at) from (
        select rank() over (order by t.secs desc)::int as rank, coalesce(p.nick, t.old_nick) as name, t.old_tag as tag,
               t.player_id is null as old, t.secs, t.car, t.at, (me is not null and t.player_id = me) as me,
               p.title, case when p.title = 'nemesis' then p.ach_n->>'nemesis' end as title_x
        from pingpong_commute_top t left join pingpong_players p on p.id = t.player_id
        where t.course = p_course order by t.secs desc, t.at limit 10) x), '[]'::json),
    'fame', coalesce((select json_agg(x order by x.rank) from (
        select row_number() over (order by coalesce(f.endless_best, 60) desc, f.endless_at asc nulls last, f.cleared_at, f.id)::int as rank,
               f.fame_name, coalesce(p.nick, f.old_nick) as name, f.old_tag as tag, f.player_id is null as old, f.car,
               f.cleared_at, f.endless_best, f.endless_at, (me is not null and f.player_id = me) as me,
               p.title, case when p.title = 'nemesis' then p.ach_n->>'nemesis' end as title_x
        from pingpong_commute_fame f left join pingpong_players p on p.id = f.player_id
        where f.course = p_course order by rank limit 1000) x), '[]'::json),
    'top_total', (select count(*) from pingpong_commute_top where course = p_course),
    'me_top', case when mt.id is null then null else json_build_object('secs', mt.secs,
        'rank', (select count(*) + 1 from pingpong_commute_top t where t.course = p_course and t.secs > mt.secs)) end,
    'me_fame', case when mf.id is null then null else json_build_object('fame_name', mf.fame_name, 'endless_best', mf.endless_best,
        'rename', mf.rename_until > now()) end,
    'cleared', coalesce(p_course = any(sv.clears), false));
end $$;
revoke all on function public.pingpong_commute_board(text, text) from public;
grant execute on function public.pingpong_commute_board(text, text) to anon, authenticated;

-- 📦 옛 09시 기록 넣기 — SQL Editor에서만 (anon·authenticated는 못 부름). 여러 번 넣어도 같은 결과
--   p = { "top": [time_records 줄 통째로…], "fame": [hall_of_fame 줄 통째로…] } (supabase/until09-export.sql이 만든 글)
--   기기 ID 칸 이름을 몰라도 되게 'device'가 들어간 칸을 찾아 씀 · 기기 ID는 sha256으로 바꿔서만 저장
create or replace function public.pingpong_commute_import(p jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  x jsonb; dev text; c text; n_top int := 0; n_fame int := 0; skip int := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(p->'top', '[]'::jsonb)) loop
    dev := coalesce(x->>'device', x->>'device_id', (select value from jsonb_each_text(x) where key ilike '%device%' limit 1));
    c := x->>'course';
    if dev is null or dev = '' or c not in ('morning', 'evening', 'night') or (x->>'seconds') is null then skip := skip + 1; continue; end if;
    insert into pingpong_commute_top (course, old_dev, old_nick, old_tag, secs, car, at)
      values (c, encode(digest(dev, 'sha256'), 'hex'), left(coalesce(x->>'nickname', '?'), 20), left(x->>'tag', 8),
              least(greatest((x->>'seconds')::numeric, 0), 59.9), x->>'car', coalesce((x->>'updated_at')::timestamptz, (x->>'created_at')::timestamptz, now()))
      on conflict (course, old_dev) do update set old_nick = excluded.old_nick, old_tag = excluded.old_tag,
        secs = excluded.secs, car = excluded.car, at = excluded.at;
    n_top := n_top + 1;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p->'fame', '[]'::jsonb)) loop
    dev := coalesce(x->>'device', x->>'device_id', (select value from jsonb_each_text(x) where key ilike '%device%' limit 1));
    c := x->>'course';
    if dev is null or dev = '' or c not in ('morning', 'evening', 'night') then skip := skip + 1; continue; end if;
    insert into pingpong_commute_fame (course, old_dev, old_nick, old_tag, fame_name, car, cleared_at, endless_best, endless_at)
      values (c, encode(digest(dev, 'sha256'), 'hex'), left(coalesce(x->>'nickname', '?'), 20), left(x->>'tag', 8),
              left(coalesce(nullif(x->>'fame_name', ''), x->>'nickname', '?'), 20), x->>'car',
              coalesce((x->>'cleared_at')::timestamptz, (x->>'created_at')::timestamptz, now()),
              nullif(greatest(coalesce((x->>'endless_best')::numeric, 0), 0), 0), (x->>'endless_at')::timestamptz)
      on conflict (course, old_dev) do update set old_nick = excluded.old_nick, old_tag = excluded.old_tag, fame_name = excluded.fame_name,
        car = excluded.car, cleared_at = excluded.cleared_at, endless_best = excluded.endless_best, endless_at = excluded.endless_at;
    n_fame := n_fame + 1;
  end loop;
  return json_build_object('top', n_top, 'fame', n_fame, 'skipped', skip,
    'top_total', (select count(*) from pingpong_commute_top where old_dev is not null),
    'fame_total', (select count(*) from pingpong_commute_fame where old_dev is not null));
end $$;
revoke all on function public.pingpong_commute_import(jsonb) from public, anon, authenticated;
