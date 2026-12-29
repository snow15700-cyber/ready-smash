-- 준비하시고, 스매시! — 181: 🚗 09시 이상한 기록 보류 + 관리자 확인 (docs/dev/commute/endless.md 3-7)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 안전합니다. 180 뒤에.
--  · 판이 끝나면 길 번호와 자취(언제 차선을 바꾸고 뛰었는지)도 같이 받아 서버가 그 길을 다시 달려 봄 → 말이 안 되면 '보류': 순위·코인에 안 들어감
--  · 관리자 화면 '09시 기록' 칸에서 통과(원래 받을 코인·순위 그대로) 또는 지우기. 이미 올라간 기록도 지울 수 있음
--  · 이미 있는 기록·코인은 안 건드림. 자취를 안 보내는 옛 화면(main)은 180초를 넘긴 판만 보류(네온 출근길은 안 막음)
--  · 새 화면이 main에 올라간 뒤 관리자 화면에서 '엄격하게'를 켜면 자취 없는 판은 60초부터 보류

create table if not exists public.pingpong_commute_held (
  id         bigint generated always as identity primary key,
  run_id     uuid not null unique,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  course     text not null,
  mode       text not null,
  car        text not null,
  pet        text,
  secs       numeric(6,1) not null,
  stat       jsonb not null default '{}'::jsonb,
  why        text not null,
  at         timestamptz not null default now(),
  status     text not null default 'open',   -- open | pass | drop
  done_by    text, done_at timestamptz, note text
);
create index if not exists pingpong_commute_held_open on public.pingpong_commute_held (status, at desc);
create index if not exists pingpong_commute_held_player on public.pingpong_commute_held (player_id);
alter table public.pingpong_commute_held enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_held from anon, authenticated;

alter table public.pingpong_commute_guest_runs add column if not exists seed int, add column if not exists trail text;

-- ───────── 1. 자취 확인 ─────────
-- 길 번호의 n번째 무작위 (n = 1부터). public/until09/js/10a-ghost.js Road.rnd와 똑같은 값이 나와야 함
create or replace function public.pingpong__cm_rnd(p_seed bigint, n int) returns double precision
language plpgsql immutable set search_path = public as $$
declare m constant bigint := 4294967295; a bigint; t bigint; x bigint; y bigint;
begin
  a := (p_seed + n * 1831565813::bigint) & m;
  x := a # (a >> 15); y := a | 1;
  t := ((((x * (y >> 16)) & 65535) << 16) + x * (y & 65535)) & m;
  x := t # (t >> 7); y := t | 61;
  t := t # ((t + ((((x * (y >> 16)) & 65535) << 16) + x * (y & 65535))) & m);
  return ((t # (t >> 14)) & m) / 4294967296::double precision;
end $$;
revoke all on function public.pingpong__cm_rnd(bigint, int) from public, anon, authenticated;

-- 이상하면 이유, 괜찮으면 null.  no_trail 자취 없이 오래 · new_ver 서버가 모르는 길 규칙 · bad_trail 자취가 엉터리 · time 자취보다 긴 초 · skill 능력을 더 씀 · still 거의 안 움직임 · hits 차를 뚫고 지나감
-- ⚠️ 차가 나오는 규칙(10b-traffic.js, 10a-ghost.js Road)·차 능력(09-game-state.js)과 같게. 바꾸면 여기도 (점검: scripts/cm-trail.cjs)
create or replace function public.pingpong__cm_doubt(p_course text, p_car text, p_secs numeric, p_stat jsonb) returns text
language plpgsql stable set search_path = public as $$
declare
  tr text := p_stat->>'trail'; sd bigint; tight boolean := coalesce(pingpong__cfg('cm_strict') = 'true', false);
  dig constant text := '0123456789abcdefghijklmnopqrstuvwxyz';
  m text[]; ch text; v bigint; acc bigint := 0; t double precision; xt double precision := 0; extra double precision := 0;
  ln int := 1; lt double precision[] := array[-9.0]; lv int[] := array[1];
  js double precision[] := '{}'; je double precision[] := '{}'; ss double precision[] := '{}'; ts double precision[] := '{}';
  up boolean := false; moves int := 0;
  mult double precision; rate double precision; n int := 0; at double precision := 0; stop double precision; gap double precision;
  ov double precision; k int; q int; h int; ls int[]; cs int[]; z double precision[]; sp double precision[]; gt double precision; gl int; tc double precision; dd double precision; ds double precision; vv double precision;
  hits int := 0; li int := 1; ok boolean;
  fr int := 1; nf int; bus int; shut int; van int := -1; vend double precision := -1; vnext double precision := 10;
begin
  if tr is null then
    -- 네온은 180초를 넘기는 판이 흔해서, 자취를 안 보내는 옛 화면이 남아 있는 동안(엄격하게 = 꺼짐)은 안 막음
    return case when tight and p_secs >= 60 or p_course <> 'gaiden' and p_secs >= 180 then 'no_trail' end;
  end if;
  -- 길 규칙 판(10a-ghost.js TRAIL_VER)이 서버가 아는 2가 아니면 다시 달려 볼 수 없음 → 멀쩡한 사람을 막지 않게 통과, 엄격하게일 때만 보류
  if tr ~ '^[013-9a-z][A-Z]' then return case when tight and p_secs >= 60 then 'new_ver' end; end if;
  if length(tr) > 12000 or tr !~ '^2([LRJDST][0-9a-z]{1,5})*X[0-9a-z]{1,6}$' or coalesce(p_stat->>'seed', '') !~ '^[0-9]{1,10}$' then return 'bad_trail'; end if;
  sd := (p_stat->>'seed')::bigint;
  -- 자취 읽기
  for m in select regexp_matches(tr, '([LRJDSTX])([0-9a-z]+)', 'g') loop
    v := 0; foreach ch in array string_to_array(m[2], null) loop v := v * 36 + strpos(dig, ch) - 1; end loop;
    acc := acc + v; t := acc / 100.0;
    if m[1] in ('L', 'R') then
      ln := ln + case when m[1] = 'L' then -1 else 1 end; moves := moves + 1;
      if ln < 0 or ln > 3 then return 'bad_trail'; end if;
      lt := lt || t; lv := lv || ln;
    elsif m[1] = 'J' then if up then return 'bad_trail'; end if; up := true; js := js || t; moves := moves + 1;
    elsif m[1] = 'D' then if not up then return 'bad_trail'; end if; up := false; je := je || t;
      if t - js[cardinality(js)] > (case when p_car = 'sleigh' then 2.5 else 1.35 end) then return 'skill'; end if;
    elsif m[1] = 'S' then ss := ss || t;
    elsif m[1] = 'T' then ts := ts || t;
    else xt := t; end if;
  end loop;
  if up then je := je || xt; if xt - js[cardinality(js)] > (case when p_car = 'sleigh' then 2.5 else 1.35 end) then return 'skill'; end if; end if;
  if cardinality(js) > (case p_car when 'light' then 3 when 'time' then 0 else 2 end)
     or cardinality(ss) > (case when p_car = 'suv' then 1 else 0 end) or cardinality(ts) > (case when p_car = 'time' then 2 else 0 end) then return 'skill'; end if;
  -- 버틴 초: 감속하는 3초 동안 길 시계는 1.5초만 감. 네온은 음악 시계라 넉넉히
  foreach t in array ts loop extra := extra + least(1.6, xt - t); end loop;
  if p_secs > xt + extra + (case when p_course = 'gaiden' then 5 + p_secs * 0.05 else 0.8 end)::double precision then return 'time'; end if;
  if p_secs >= 60 and moves + cardinality(ss) < p_secs / 10 then return 'still'; end if;
  if p_course = 'gaiden' then return null; end if;   -- 네온은 음악 박자로 나와서 다시 달려 보지 않음
  -- 다시 달려 보기: 같은 차선에 가만히 있는데 차가 지나간 것만 셈 (차선을 막 바꿨거나 뛰는 중·보험 뒤는 봐줌. 버스는 뛰어도 못 넘음)
  -- 차 나오는 순서와 숫자 = public/until09/js/10b-traffic.js (자취 판 2)
  mult := case p_course when 'evening' then 1.2 when 'night' then 1.7 else 0.8 end;
  rate := case p_course when 'evening' then 1.35 else 1.85 end;
  stop := least(xt - 0.4, 300);
  while at <= stop loop
    ov := at - 60; cs := '{}'; z := '{}'; sp := '{}'; bus := -1; vv := (120 + least(at, 60) * 2) * mult;
    if p_course = 'morning' then
      -- 막히는 길: 빈 칸 nf가 옆으로 옮겨 다님
      nf := fr; n := n + 1;
      if pingpong__cm_rnd(sd, n) < 0.8::double precision then
        n := n + 1; q := case when pingpong__cm_rnd(sd, n) < 0.5 then -1 else 1 end;
        nf := case when fr + q < 0 or fr + q > 3 then fr - q else fr + q end;
      end if;
      ls := array_remove(array_remove(array[0, 1, 2, 3], nf), fr);
      for k in reverse cardinality(ls) - 1..1 loop n := n + 1; q := floor(pingpong__cm_rnd(sd, n) * (k + 1)); h := ls[k + 1]; ls[k + 1] := ls[q + 1]; ls[q + 1] := h; end loop;
      n := n + 1; h := case when pingpong__cm_rnd(sd, n) < 0.3::double precision + least(at, 60) * 0.01::double precision then 2 else 1 end;
      if nf = fr then cs := ls[1:h + 1]; else cs := ls[1:h] || fr; end if;
      n := n + 1; if pingpong__cm_rnd(sd, n) < 0.2::double precision and at >= 8 then n := n + 1; bus := floor(pingpong__cm_rnd(sd, n) * cardinality(cs)) + 1; end if;
      for k in 1..cardinality(cs) loop z := z || (-200 - pingpong__cm_rnd(sd, n + 1) * 6); sp := sp || 0::double precision; n := n + 3; end loop;
      fr := nf;
      gap := case when at < 60 then 0.8::double precision - (0.8::double precision - 0.36::double precision) * at / 60 else greatest(0.24::double precision, 0.36::double precision - (at - 60) * 0.003::double precision) end;
    else
      shut := -1;
      if p_course = 'night' then   -- 캠핑카 줄
        if at >= vnext then
          van := floor(pingpong__cm_rnd(sd, n + 1) * 4); h := 5 + floor(pingpong__cm_rnd(sd, n + 2) * 3); n := n + 2 + h * 2;
          for k in 0..h - 1 loop cs := cs || van; z := z || (-200 - k * 0.24::double precision * vv); sp := sp || 0::double precision; end loop;
          vend := at + h * 0.24::double precision; n := n + 1; vnext := vend + 7 + pingpong__cm_rnd(sd, n) * 6;
        end if;
        if at < vend then shut := van; end if;
      end if;
      ok := false;
      if ov >= 0 and shut < 0 then n := n + 1; ok := pingpong__cm_rnd(sd, n) < least(0.3::double precision, 0.12::double precision + ov * 0.004::double precision); end if;
      if ok then   -- 3대가 시간차로
        n := n + 1; gl := floor(pingpong__cm_rnd(sd, n) * 4); ls := array_remove(array[0, 1, 2, 3], gl);
        for k in reverse 2..1 loop n := n + 1; q := floor(pingpong__cm_rnd(sd, n) * (k + 1)); h := ls[k + 1]; ls[k + 1] := ls[q + 1]; ls[q + 1] := h; end loop;
        n := n + 1; gt := 0.2::double precision + pingpong__cm_rnd(sd, n) * (0.28::double precision - 0.2::double precision);
        cs := cs || ls; z := z || array[-200, -200 - gt * vv, -200 - 2 * gt * vv]; sp := sp || array[0.0, 0.0, 0.0]::double precision[]; n := n + 6;
        gap := 2 * gt + 0.4::double precision;
      else
        h := 1;
        if shut < 0 then n := n + 1; if pingpong__cm_rnd(sd, n) < (case when ov >= 0 then least(0.6::double precision, 0.45::double precision + ov * 0.003::double precision) else 0.3::double precision end) then h := 2; end if; end if;
        ls := array_remove(array[0, 1, 2, 3], shut);
        for k in reverse cardinality(ls) - 1..1 loop n := n + 1; q := floor(pingpong__cm_rnd(sd, n) * (k + 1)); gl := ls[k + 1]; ls[k + 1] := ls[q + 1]; ls[q + 1] := gl; end loop;
        for k in 1..h loop
          z := z || (-200 - pingpong__cm_rnd(sd, n + 1) * 50); sp := sp || (pingpong__cm_rnd(sd, n + 2) * 30 - 15); n := n + 2; q := ls[k];
          if p_course = 'evening' and at >= 8 then   -- 끼어드는 차: 내 앞에 올 때는 옮겨 간 차선에
            n := n + 1;
            if pingpong__cm_rnd(sd, n) < 0.22::double precision then n := n + 1; gl := q + case when pingpong__cm_rnd(sd, n) < 0.5 then -1 else 1 end; if gl between 0 and 3 and gl <> ls[3 - k] then q := gl; end if; end if;
          end if;
          cs := cs || q; n := n + 2;
        end loop;
        gap := greatest(0.3::double precision, 1.2::double precision - at / 60) / rate;
      end if;
    end if;
    for k in 1..cardinality(cs) loop
      ds := case when at < 60 then 120 * at + at * at else 10800 + 240 * (at - 60) end; tc := at - z[k] / (vv - sp[k]);
      for q in 1..4 loop
        dd := case when tc < 60 then 120 * tc + tc * tc else 10800 + 240 * (tc - 60) end;
        tc := tc - (z[k] + mult * (dd - ds) - sp[k] * (tc - at)) / ((120 + least(tc, 60) * 2) * mult - sp[k]);
      end loop;
      if tc > stop then continue; end if;
      while li < cardinality(lt) and lt[li + 1] <= tc loop li := li + 1; end loop;
      while li > 1 and lt[li] > tc loop li := li - 1; end loop;
      if lv[li] <> cs[k] or tc - lt[li] < 0.22 or (li < cardinality(lt) and lt[li + 1] - tc < 0.12) then continue; end if;
      ok := false;
      for q in 1..cardinality(js) loop if k <> bus and tc > js[q] - 0.15 and tc < je[q] + 0.15 then ok := true; end if; end loop;
      foreach t in array ss loop if tc > t - 0.3 and tc < t + 1.25 then ok := true; end if; end loop;
      if not ok then hits := hits + 1; if hits >= 2 then return 'hits'; end if; end if;
    end loop;
    at := at + gap;
  end loop;
  return null;
end $$;
revoke all on function public.pingpong__cm_doubt(text, text, numeric, jsonb) from public, anon, authenticated;

-- ───────── 2. 판 끝 ─────────
-- 상 주기(코인·부품·순위·업적) = 180의 정산 그대로. 바로 끝난 판과 관리자가 통과시킨 판이 같이 씀 (p_at = 판이 끝난 때)
create or replace function public.pingpong__cm_award(p_player uuid, p_run uuid, s numeric, p_stat jsonb, p_at timestamptz) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players;
  r pingpong_commute_runs;
  sv pingpong_commute_save;
  base int; raw int; give int; used int;
  bp int;
  cb int := 0; car_coin int := 0; p_base int := 0; p_raw int := 0; cp int := 0; -- 155
  j int; sl int; q int; pt numeric;
  first_clear boolean := false;
  prev numeric;
  rec boolean := false;
  extra text[] := array[]::text[];
  fresh text[];
  top_new boolean := false;
  fame_up boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date;
  live boolean;   -- 182: 순위를 새로 시작하기 전 판(보류했다 나중에 통과)은 순위에 안 올림
begin
  select * into pl from pingpong_players where id = p_player for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  sv := pingpong__cm_save(pl.id);
  live := p_at >= pingpong__cm_since(r.course);
  base := floor((case when r.mode = 'endless' then s else least(s, 60) end) / 1.5)::int;   -- 107: 1.5초에 1코인 (일반 60초 = 40)
  if r.car in ('roadster', 'sleigh') then base := floor(base * 1.2)::int; end if;   -- 83: 루돌프 눈썰매도 +20%
  cb := pingpong__carup_bonus_pct(pl.id, r.car);   -- 155: 강화 덤(동 +5 · 은 +10 · 금 +15 · 백금 +20, 찌그러지면 0)
  car_coin := case when cb > 0 and base > 0 then (base * cb + 99) / 100 else 0 end;
  used := case when pl.cm_day = today then pl.cm_day_coins else 0 end;
  bp := pingpong__boost_pct(now());
  raw := base + (base * bp + 99) / 100 + car_coin;
  give := raw;   -- 172: 하루 한도 없음
  update pingpong_commute_runs set finished_at = p_at, secs = s, coins = give where id = r.id;
  update pingpong_players set coins = coins + give, cm_day = today, cm_day_coins = used + give
    where id = pl.id returning * into pl;
  p_base := least(floor((case when r.mode = 'endless' then s else least(s, 60) end) / 3)::int, 60);   -- 158: 3초에 1부품 (일반 60초 = 20 · 무한 3분 = 60까지) + 강화 덤
  p_raw := p_base + case when cb > 0 and p_base > 0 then (p_base * cb + 99) / 100 else 0 end;
  cp := pingpong__carup_grant_parts(pl.id, p_raw, 'commute');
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
    best = case when least(s, 60) > coalesce((best->>r.course)::numeric, 0)
      then jsonb_set(best, array[r.course], to_jsonb(least(s, 60))) else best end,
    updated_at = now()
    where player_id = pl.id returning * into sv;
  if live and s >= 0.1 and s < 60 then   -- 180: 끝없이 달리는 판도
    insert into pingpong_commute_top (course, player_id, secs, car, at) values (r.course, pl.id, s, r.car, p_at)
    on conflict (course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_top.secs < excluded.secs
    returning true into top_new;
    top_new := coalesce(top_new, false);
  end if;
  -- 180: 60초를 넘기면 이름을 따로 안 적어도 닉네임으로 저절로 · 이미 있으면 더 멀리 간 판일 때만
  if live and s >= 60 then
    insert into pingpong_commute_fame (course, player_id, fame_name, car, endless_best, endless_at, rename_until)
      values (r.course, pl.id, coalesce(pingpong__cm_fame_name(pl.nick), left(pl.nick, 10)), r.car,
              case when r.mode = 'endless' then s end, case when r.mode = 'endless' then p_at end, null)   -- 이름 바꾸기 없음 (순위 이름 = 닉네임)
    on conflict (course, player_id) do update set endless_best = excluded.endless_best, endless_at = excluded.endless_at, car = excluded.car, rename_until = excluded.rename_until
      where excluded.endless_best is not null and coalesce(pingpong_commute_fame.endless_best, 0) < excluded.endless_best
      returning true into fame_up;
    fame_up := coalesce(fame_up, false);
  end if;
  -- 180: 이번 주 최고
  if live and s >= 0.1 then
    insert into pingpong_commute_week (week, course, player_id, secs, car, at) values (date_trunc('week', p_at at time zone 'Asia/Seoul')::date, r.course, pl.id, s, r.car, p_at)
    on conflict (week, course, player_id) do update set secs = excluded.secs, car = excluded.car, at = excluded.at
      where pingpong_commute_week.secs < excluded.secs;
  end if;
  if r.mode = 'endless' and s >= 120 then extra := extra || 'cm_endless'::text; end if;
  if s < 3 then extra := extra || 'cm_quit3'::text; end if;
  if r.course = 'gaiden' and s >= 163.4 then extra := extra || 'cm_neon_lap'::text; end if;
  if r.course = 'gaiden' and s >= 436.8 then extra := extra || 'cm_neon_max'::text; end if;
  fresh := pingpong__cm_ach(pl.id, extra);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'secs', s, 'coins', give, 'raw', raw,
    'day_coins', used + give, 'day_max', null, 'capped', false, 'boost', bp, 'base', base,
    'car_bonus_pct', cb, 'car_coins', car_coin, 'car_parts', cp,
    'course', r.course, 'mode', r.mode, 'first_clear', first_clear, 'rec', rec, 'prev', prev,
    'top_new', top_new, 'fame_up', fame_up,
    'new', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong__cm_award(uuid, uuid, numeric, jsonb, timestamptz) from public, anon, authenticated;

create or replace function public.pingpong_commute_finish(p_token text, p_run uuid, p_secs numeric, p_stat jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_runs;
  s numeric; why text;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  select * into r from pingpong_commute_runs where id = p_run and player_id = pl.id for update;
  if r.id is null or r.dropped then return json_build_object('status', 'none'); end if;
  if r.finished_at is not null then
    return json_build_object('status', 'done', 'secs', r.secs, 'coins', r.coins, 'course', r.course, 'mode', r.mode,
      'car_bonus_pct', 0, 'car_coins', 0, 'car_parts', 0,
      'player', pingpong__player_json(pl), 'save', pingpong__cm_json(pingpong__cm_save(pl.id)), 'new', '[]'::json);
  end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  why := pingpong__cm_doubt(r.course, r.car, s, coalesce(p_stat, '{}'::jsonb));
  if why is null then return pingpong__cm_award(pl.id, r.id, s, p_stat, now()); end if;
  -- 보류: 버린 판으로 두면 순위·미션·오늘의 출근왕이 모두 안 셈
  update pingpong_commute_runs set finished_at = now(), secs = s, coins = 0, dropped = true where id = r.id;
  insert into pingpong_commute_held (run_id, player_id, course, mode, car, pet, secs, stat, why)
    values (r.id, pl.id, r.course, r.mode, r.car, r.pet, s,
      jsonb_build_object('j', left(p_stat->>'j', 9), 'sl', left(p_stat->>'sl', 9), 'q', left(p_stat->>'q', 9), 'seed', left(p_stat->>'seed', 12), 'trail', left(p_stat->>'trail', 12000)), why)
    on conflict (run_id) do nothing;
  delete from pingpong_commute_held where id in (select id from pingpong_commute_held where player_id = pl.id order by at desc offset 30);   -- 한 사람이 목록을 채우지 못하게
  delete from pingpong_commute_held where status <> 'open' and done_at < now() - interval '90 days';
  return json_build_object('status', 'held', 'secs', s, 'coins', 0, 'course', r.course, 'mode', r.mode,
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(pingpong__cm_save(pl.id)), 'new', '[]'::json);
end $$;
revoke all on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) from public;
grant execute on function public.pingpong_commute_finish(text, uuid, numeric, jsonb) to anon, authenticated;

-- 손님 판도 자취를 같이 맡겨 두고, 가입해서 올릴 때 똑같이 확인 (177 기반)
drop function if exists public.pingpong_commute_guest_finish(uuid, numeric);
create or replace function public.pingpong_commute_guest_finish(p_run uuid, p_secs numeric, p_seed int default null, p_trail text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare r pingpong_commute_guest_runs; s numeric;
begin
  select * into r from pingpong_commute_guest_runs where id = p_run and claimed_by is null for update;
  if r.id is null then return json_build_object('status', 'none'); end if;
  if r.finished_at is not null then return json_build_object('status', 'done', 'secs', r.secs); end if;
  s := least(greatest(coalesce(p_secs, 0), 0), extract(epoch from now() - r.started_at) + 2, 3600);
  s := round(floor(s * 10) / 10, 1);
  update pingpong_commute_guest_runs set finished_at = now(), secs = s, seed = p_seed, trail = left(p_trail, 12001) where id = r.id;
  return json_build_object('status', 'ok', 'secs', s);
end $$;
revoke all on function public.pingpong_commute_guest_finish(uuid, numeric, int, text) from public;
grant execute on function public.pingpong_commute_guest_finish(uuid, numeric, int, text) to anon, authenticated;

create or replace function public.pingpong_commute_guest_claim(p_token text, p_run uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  r pingpong_commute_guest_runs;
  rid uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  perform 1 from pingpong_players where id = pl.id for update;   -- 같은 계정이 동시에 두 번 부르는 것 막기
  if exists (select 1 from pingpong_commute_guest_runs where claimed_by = pl.id) then return json_build_object('status', 'used'); end if;
  select * into r from pingpong_commute_guest_runs where id = p_run for update;
  if r.id is null or r.claimed_by is not null or r.finished_at is null or r.finished_at < now() - interval '30 minutes' then
    return json_build_object('status', 'none');
  end if;
  update pingpong_commute_guest_runs set claimed_by = pl.id where id = r.id;
  insert into pingpong_commute_runs (player_id, course, mode, car, started_at)
    values (pl.id, r.course, r.mode, 'roadster', now() - r.secs * interval '1 second') returning id into rid;
  return pingpong_commute_finish(p_token, rid, r.secs, jsonb_strip_nulls(jsonb_build_object('seed', r.seed, 'trail', r.trail)));
end $$;
revoke all on function public.pingpong_commute_guest_claim(text, uuid) from public;
grant execute on function public.pingpong_commute_guest_claim(text, uuid) to anon, authenticated;

-- ───────── 3. 관리자 ─────────
-- 보류한 판 + 길마다 순위 위쪽 + 엄격 스위치
create or replace function public.pingpong_admin_commute(p_token text, p_course text, p_week boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok', 'strict', coalesce(pingpong__cfg('cm_strict') = 'true', false),
    'open', (select count(*) from pingpong_commute_held where status = 'open'),
    'held', coalesce((select json_agg(x) from (
      select h.id, h.at, h.player_id, p.nick, h.course, h.car, h.secs, h.why, h.status, h.done_by, h.done_at, h.note,
        (select count(*) from pingpong_commute_held o where o.player_id = h.player_id) as times
      from pingpong_commute_held h join pingpong_players p on p.id = h.player_id
      order by h.status <> 'open', h.at desc limit 100) x), '[]'::json),
    'rows', case when p_course in ('morning', 'evening', 'night', 'gaiden') then coalesce((select json_agg(x) from (
      select r.rank, r.player_id, r.name, r.secs, r.car, r.at from pingpong__cm_ranks(p_course, coalesce(p_week, true)) r order by r.secs desc, r.at limit 30) x), '[]'::json) else '[]'::json end);
end $$;

create or replace function public.pingpong_admin_commute_held(p_token text, p_id bigint, p_pass boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); h pingpong_commute_held; o json; who text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_pass is null then return json_build_object('status', 'bad'); end if;
  select * into h from pingpong_commute_held where id = p_id for update;
  if h.id is null then return json_build_object('status', 'not_found'); end if;
  if h.status <> 'open' then return json_build_object('status', 'already'); end if;
  if p_pass then
    insert into pingpong_commute_runs (id, player_id, course, mode, car, pet, started_at) values (h.run_id, h.player_id, h.course, h.mode, h.car, h.pet, h.at - h.secs * interval '1 second')
      on conflict (id) do update set dropped = false;
    o := pingpong__cm_award(h.player_id, h.run_id, h.secs, h.stat, h.at);
  end if;
  update pingpong_commute_held set status = case when p_pass then 'pass' else 'drop' end, done_by = a.name, done_at = now(), note = left(btrim(p_reason), 200) where id = h.id;
  select nick into who from pingpong_players where id = h.player_id;
  perform pingpong__admin_write(a.name, 'commute_held', who, jsonb_build_object('course', h.course, 'secs', h.secs, 'status', 'open'),
    jsonb_build_object('course', h.course, 'secs', h.secs, 'status', case when p_pass then 'pass' else 'drop' end), p_reason);
  return json_build_object('status', 'ok', 'coins', coalesce((o->>'coins')::int, 0));
end $$;

-- 이미 올라간 기록 지우기: 그 길에서 p_secs 이상인 판을 모두 버리고, 남은 판 중 가장 좋은 것으로 다시 채움. 코인은 그대로(사람 칸에서 따로)
create or replace function public.pingpong_admin_commute_drop(p_token text, p_player uuid, p_course text, p_secs numeric, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); who text; hi numeric; lo numeric; was numeric;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_course is null or p_course not in ('morning', 'evening', 'night', 'gaiden') or p_secs is null or p_secs <= 0 then return json_build_object('status', 'bad'); end if;
  select nick into who from pingpong_players where id = p_player for update;
  if who is null then return json_build_object('status', 'not_found'); end if;
  select max(x) into was from (select coalesce(endless_best, 60) x from pingpong_commute_fame where player_id = p_player and course = p_course
    union all select secs from pingpong_commute_top where player_id = p_player and course = p_course
    union all select secs from pingpong_commute_week where player_id = p_player and course = p_course) t;
  if was is null or was < p_secs then return json_build_object('status', 'already'); end if;
  update pingpong_commute_runs set dropped = true where player_id = p_player and course = p_course and secs >= p_secs and finished_at is not null;
  delete from pingpong_commute_fame where player_id = p_player and course = p_course and coalesce(endless_best, 60) >= p_secs;
  delete from pingpong_commute_top where player_id = p_player and course = p_course and secs >= p_secs;
  delete from pingpong_commute_week where player_id = p_player and course = p_course and secs >= p_secs;
  insert into pingpong_commute_week (week, course, player_id, secs, car, at)
    select distinct on (w) w, p_course, p_player, secs, car, finished_at from (
      select date_trunc('week', finished_at at time zone 'Asia/Seoul')::date w, * from pingpong_commute_runs
       where player_id = p_player and course = p_course and finished_at is not null and not dropped and secs >= 0.1 and finished_at >= pingpong__cm_since(p_course)) t order by w, secs desc, finished_at
    on conflict (week, course, player_id) do nothing;
  insert into pingpong_commute_top (course, player_id, secs, car, at)
    select course, player_id, secs, car, finished_at from pingpong_commute_runs
     where player_id = p_player and course = p_course and finished_at is not null and not dropped and secs >= 0.1 and secs < 60 and finished_at >= pingpong__cm_since(p_course) order by secs desc, finished_at limit 1
    on conflict (course, player_id) do nothing;
  insert into pingpong_commute_fame (course, player_id, fame_name, car, cleared_at, endless_best, endless_at)
    select course, player_id, coalesce(pingpong__cm_fame_name(who), left(who, 10)), car, finished_at, case when mode = 'endless' then secs end, case when mode = 'endless' then finished_at end
      from pingpong_commute_runs where player_id = p_player and course = p_course and finished_at is not null and not dropped and secs >= 60 and finished_at >= pingpong__cm_since(p_course)
     order by (case when mode = 'endless' then secs else 60 end) desc, finished_at limit 1
    on conflict (course, player_id) do nothing;
  select endless_best into hi from pingpong_commute_fame where player_id = p_player and course = p_course;
  select greatest((select 60 from pingpong_commute_fame where player_id = p_player and course = p_course), (select secs from pingpong_commute_top where player_id = p_player and course = p_course)) into lo;
  update pingpong_commute_save set updated_at = now(),
    eb = case when hi is null then eb - p_course else jsonb_set(eb, array[p_course], to_jsonb(hi)) end,
    best = case when lo is null then best - p_course else jsonb_set(best, array[p_course], to_jsonb(least(lo, 60))) end
    where player_id = p_player;
  perform pingpong__admin_write(a.name, 'commute_drop', who, jsonb_build_object('course', p_course, 'secs', was), jsonb_build_object('course', p_course, 'secs', coalesce(hi, lo)), p_reason);
  return json_build_object('status', 'ok', 'left', coalesce(hi, lo));
end $$;

create or replace function public.pingpong_admin_commute_strict(p_token text, p_on boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); was text := coalesce(pingpong__cfg('cm_strict'), 'false');
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  if p_on is null then return json_build_object('status', 'bad'); end if;
  insert into pingpong_config (key, value) values ('cm_strict', p_on::text) on conflict (key) do update set value = excluded.value;
  perform pingpong__admin_write(a.name, 'commute_strict', null, jsonb_build_object('on', was = 'true'), jsonb_build_object('on', p_on), p_reason);
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_admin_commute(text, text, boolean)', 'pingpong_admin_commute_held(text, bigint, boolean, text)',
    'pingpong_admin_commute_drop(text, uuid, text, numeric, text)', 'pingpong_admin_commute_strict(text, boolean, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 181' as done;
