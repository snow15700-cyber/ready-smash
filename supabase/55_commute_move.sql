-- 준비하시고, 스매시! — 55: 🚗 09시 '이사 링크' (docs/dev/commute.md 6장 2-5, 사용자 확정 11/29)
-- ⚠️ 현행 아님(P-06): pingpong_commute_move → 57번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 54 다음에 실행.
--
--  · 옛 09시 사이트(until09-5zhx) '📦 이사하기' → 이 브라우저의 09시 저장 데이터를 담은 링크(/?cm_move=…)로 탁구가 열림
--    → 09시 화면 확인 창 → pingpong_commute_move(토큰, 데이터)로 탁구 계정에 합침
--  · 옮기는 것: 가진 차·반려동물·반려동물 이름·함께 달린 시간·입양 조건 기록·판 수·코스별 최고 기록·클리어·무한 최고 (크레딧은 안 옮김)
--      합치기(사용자 확정 11/29): 차·반려동물은 둘 다 가진 것 모두, 기록·입양 조건은 더 큰 쪽, 이름은 탁구 쪽에 없을 때만
--  · 옛 랭킹·명예의 전당 줄(54의 old_dev = sha256(기기 ID))을 이 계정 줄로 바꿈 — 같은 코스에 둘이면 더 좋은 쪽만 남김
--  · 한 번만: 옛 기기 ID 하나 → 계정 하나, 계정 하나 → 이사 한 번 (표 pingpong_commute_moves)
--      링크 숫자는 서버가 확인할 수 없음 → 이상한 값만 잘라 내고, 악용해도 계정당 한 번뿐 (사용자 확정 11/29: 업적 코인도 줌)

create table if not exists public.pingpong_commute_moves (
  old_dev   text primary key,                                                        -- sha256(옛 기기 ID)
  player_id uuid not null unique references public.pingpong_players(id) on delete cascade,
  at        timestamptz not null default now(),
  data      jsonb                                                                     -- 받은 것(다듬은 뒤) — 문제 생기면 보려고
);
alter table public.pingpong_commute_moves enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀

-- 숫자 다듬기: 숫자가 아니면 0, 0 ~ hi
create or replace function public.pingpong__cm_num(v jsonb, hi numeric) returns numeric
language sql immutable as $$
  select least(greatest(case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric else 0 end, 0), hi)
$$;
revoke all on function public.pingpong__cm_num(jsonb, numeric) from public, anon, authenticated;

-- 이사 미리 보기·하기 — p_do 'peek'(옮겨질 것만 알려 줌) | 'go'(옮김)
--   p_data = { d: 옛 기기 ID(32자리 16진수), cars: [...], pets: [...], pet, names: {pet: 이름}, time: {pet: 초},
--              best: {코스: 초}, eb: {코스: 초}, clears: [코스...], st: { runs, jumps, quotes, slows, ee } }
create or replace function public.pingpong_commute_move(p_token text, p_do text, p_data jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  sv pingpong_commute_save;
  dev text := lower(coalesce(p_data->>'d', ''));
  h text;
  used pingpong_commute_moves;
  m_cars text[]; m_pets text[]; nm jsonb := '{}'::jsonb; tm jsonb := '{}'::jsonb;
  m_best jsonb := '{}'::jsonb; m_eb jsonb := '{}'::jsonb; m_clears text[] := array[]::text[];
  k text; v numeric; n text;
  m_runs int; m_jumps int; m_quotes int; m_slows int; m_ee int;
  n_top int := 0; n_fame int := 0;
  o pingpong_commute_top; mt pingpong_commute_top;
  f pingpong_commute_fame; mf pingpong_commute_fame;
  fresh text[];
  clean jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_do not in ('peek', 'go') or dev !~ '^[0-9a-f]{16,64}$' then return json_build_object('status', 'bad'); end if;
  h := encode(digest(dev, 'sha256'), 'hex');
  select * into used from pingpong_commute_moves where old_dev = h;
  if used.old_dev is not null then
    return json_build_object('status', case when used.player_id = pl.id then 'done' else 'used' end, 'at', used.at);
  end if;
  select * into used from pingpong_commute_moves where player_id = pl.id;
  if used.old_dev is not null then return json_build_object('status', 'already', 'at', used.at); end if;

  -- 다듬기 (모르는 차·반려동물·코스는 버림)
  m_cars := array(select distinct x from jsonb_array_elements_text(case when jsonb_typeof(p_data->'cars') = 'array' then p_data->'cars' else '[]' end) x
                where x in ('roadster', 'suv', 'light', 'drift', 'time'));
  m_pets := array(select distinct x from jsonb_array_elements_text(case when jsonb_typeof(p_data->'pets') = 'array' then p_data->'pets' else '[]' end) x
                where x in ('corgi', 'cat', 'hamster', 'rabbit', 'parrot', 'turtle'));
  if jsonb_typeof(p_data->'names') = 'object' then
    for k, n in select * from jsonb_each_text(p_data->'names') loop
      n := left(regexp_replace(coalesce(n, ''), '[^0-9A-Za-z가-힣]', '', 'g'), 10);
      if k = any(m_pets) and char_length(n) >= 2 then nm := nm || jsonb_build_object(k, n); end if;
    end loop;
  end if;
  if jsonb_typeof(p_data->'time') = 'object' then
    for k in select jsonb_object_keys(p_data->'time') loop
      v := round(pingpong__cm_num(p_data->'time'->k, 1000000), 1);
      if k = any(m_pets) and v > 0 then tm := tm || jsonb_build_object(k, v); end if;
    end loop;
  end if;
  foreach k in array array['morning', 'evening', 'night'] loop
    v := round(floor(pingpong__cm_num(p_data->'best'->k, 60) * 10) / 10, 1);
    if v > 0 then m_best := m_best || jsonb_build_object(k, v); end if;
    v := round(floor(pingpong__cm_num(p_data->'eb'->k, 3600) * 10) / 10, 1);
    if v >= 60 then m_eb := m_eb || jsonb_build_object(k, v); end if;
    if v >= 60 or coalesce((m_best->>k)::numeric, 0) >= 60
       or (jsonb_typeof(p_data->'clears') = 'array' and p_data->'clears' ? k) then
      m_clears := m_clears || k;
      m_best := m_best || jsonb_build_object(k, 60);
    end if;
  end loop;
  m_runs   := pingpong__cm_num(p_data->'st'->'runs', 100000)::int;
  m_jumps  := pingpong__cm_num(p_data->'st'->'jumps', 100000)::int;
  m_quotes := pingpong__cm_num(p_data->'st'->'quotes', 999)::int;
  m_slows  := pingpong__cm_num(p_data->'st'->'slows', 100000)::int;
  m_ee     := pingpong__cm_num(p_data->'st'->'ee', 100000)::int;
  clean := jsonb_build_object('cars', m_cars, 'pets', m_pets, 'names', nm, 'time', tm, 'best', m_best, 'eb', m_eb, 'clears', m_clears,
    'st', jsonb_build_object('runs', m_runs, 'jumps', m_jumps, 'quotes', m_quotes, 'slows', m_slows, 'ee', m_ee));

  if p_do = 'peek' then
    return json_build_object('status', 'ok', 'data', clean,
      'top', (select count(*) from pingpong_commute_top where old_dev = h),
      'fame', (select count(*) from pingpong_commute_fame where old_dev = h));
  end if;

  -- 합치기
  sv := pingpong__cm_save(pl.id);
  select * into sv from pingpong_commute_save where player_id = pl.id for update;
  update pingpong_commute_save s set
    cars = s.cars || array(select x from unnest(m_cars) x where not (x = any(s.cars))),
    pets = s.pets || array(select x from unnest(m_pets) x where not (x = any(s.pets))),
    pet_names = nm || s.pet_names,                                   -- 탁구 쪽 이름이 있으면 그대로
    pet_time = s.pet_time || coalesce((select jsonb_object_agg(t.key, greatest(t.value::numeric, coalesce((s.pet_time->>t.key)::numeric, 0)))
                                       from jsonb_each_text(tm) t), '{}'::jsonb),
    best = s.best || coalesce((select jsonb_object_agg(t.key, greatest(t.value::numeric, coalesce((s.best->>t.key)::numeric, 0)))
                               from jsonb_each_text(m_best) t), '{}'::jsonb),
    eb = s.eb || coalesce((select jsonb_object_agg(t.key, greatest(t.value::numeric, coalesce((s.eb->>t.key)::numeric, 0)))
                           from jsonb_each_text(m_eb) t), '{}'::jsonb),
    clears = s.clears || array(select x from unnest(m_clears) x where not (x = any(s.clears))),
    runs = greatest(s.runs, m_runs), jumps = greatest(s.jumps, m_jumps), quotes = greatest(s.quotes, m_quotes),
    slows = greatest(s.slows, m_slows), ee = greatest(s.ee, m_ee),
    mclear = s.mclear or 'morning' = any(m_clears),
    updated_at = now()
    where s.player_id = pl.id returning * into sv;

  -- 옛 랭킹 줄 → 이 계정 줄 (같은 코스에 둘이면 더 좋은 쪽만)
  for o in select * from pingpong_commute_top where old_dev = h for update loop
    select * into mt from pingpong_commute_top where course = o.course and player_id = pl.id for update;
    if mt.id is null then
      update pingpong_commute_top set player_id = pl.id, old_dev = null, old_nick = null, old_tag = null where id = o.id;
    else
      if o.secs > mt.secs then update pingpong_commute_top set secs = o.secs, car = o.car, at = o.at where id = mt.id; end if;
      delete from pingpong_commute_top where id = o.id;
    end if;
    n_top := n_top + 1;
    mt := null;
  end loop;
  for f in select * from pingpong_commute_fame where old_dev = h for update loop
    select * into mf from pingpong_commute_fame where course = f.course and player_id = pl.id for update;
    if mf.id is null then
      update pingpong_commute_fame set player_id = pl.id, old_dev = null, old_nick = null, old_tag = null where id = f.id;
    else
      -- 이름은 먼저 남긴 쪽(옛 이름) · 무한 기록은 더 좋은 쪽 · 처음 클리어는 더 이른 날
      update pingpong_commute_fame set fame_name = f.fame_name, cleared_at = least(mf.cleared_at, f.cleared_at),
        endless_best = case when coalesce(f.endless_best, 0) > coalesce(mf.endless_best, 0) then f.endless_best else mf.endless_best end,
        endless_at   = case when coalesce(f.endless_best, 0) > coalesce(mf.endless_best, 0) then f.endless_at else mf.endless_at end,
        car          = case when coalesce(f.endless_best, 0) > coalesce(mf.endless_best, 0) then f.car else mf.car end
        where id = mf.id;
      delete from pingpong_commute_fame where id = f.id;
    end if;
    -- 명예의 전당에 이름이 있으면 그 코스는 클리어
    if not (f.course = any(sv.clears)) then
      update pingpong_commute_save set clears = clears || f.course, best = best || jsonb_build_object(f.course, 60),
        mclear = mclear or f.course = 'morning'
        where player_id = pl.id returning * into sv;
    end if;
    n_fame := n_fame + 1;
    mf := null;
  end loop;

  insert into pingpong_commute_moves (old_dev, player_id, data) values (h, pl.id, clean);
  fresh := pingpong__cm_ach(pl.id, array[]::text[]);
  select * into pl from pingpong_players where id = pl.id;
  select * into sv from pingpong_commute_save where player_id = pl.id;
  return json_build_object('status', 'ok', 'top', n_top, 'fame', n_fame, 'ach', pingpong__cm_new(fresh),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_move(text, text, jsonb) from public;
grant execute on function public.pingpong_commute_move(text, text, jsonb) to anon, authenticated;
