-- 준비하시고, 스매시! — 56: 📦 이사 링크 기기 여러 대 + 옛 크레딧 반값 환전 (docs/dev/commute.md 6장 2-5, 사용자 확정 11/29)
-- ⚠️ 현행 아님(P-06): pingpong_commute_move → 57번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 55 다음에 실행 (55를 다시 실행했다면 56도 다시).
--
--  · 55: 계정 하나 → 이사 한 번, 기기 하나 → 한 번  ⇒  56: 계정 하나에 기기 3대까지, 같은 기기는 같은 계정으로 몇 번이든 다시
--      (옮기기는 합치기라 여러 번 해도 잃는 것 없음 — 차·반려동물은 합집합, 기록은 더 큰 쪽)
--  · 그대로: 기기 하나의 데이터는 탁구 계정 하나에만 (다른 계정이면 'used')
--  · 새 결과: 'full'(이 계정에 이미 기기 3대) · ok에 again(같은 기기 다시)·devices(이 계정에 옮긴 기기 수). 'done'·'already'는 이제 안 나옴
--  · 💰 옛 크레딧 → 탁구 코인 50% (옛 09시 1초 = 1크레딧, 탁구 2초 = 1코인이라 같은 값)
--      링크의 크레딧과 '옛 서버 요약 사진'(snap_player)의 크레딧 중 작은 쪽 × 50% — 가짜 링크로는 못 받음
--      기기마다 그 값까지(다시 옮기면 모자란 만큼만) · 탁구 계정 하나에 모두 합쳐 1000코인까지
--      옛 서버 크레딧은 pingpong_commute_import_credits(SQL Editor에서만)로 넣음 — supabase/until09-export.sql 결과에 같이 들어 있음
--      옛 서버 기록이 없는 기기(아직 안 넣었거나 한 번도 안 보냄)는 0 → 나중에 넣은 뒤 다시 옮기면 받음

alter table public.pingpong_commute_moves drop constraint if exists pingpong_commute_moves_player_id_key;
create index if not exists pingpong_commute_moves_player on public.pingpong_commute_moves (player_id);
alter table public.pingpong_commute_moves add column if not exists coins int not null default 0;   -- 이 기기로 바꿔 준 코인

-- 옛 09시 서버의 기기별 크레딧 (요약 사진 중 가장 최근)
create table if not exists public.pingpong_commute_oldcredit (
  old_dev text primary key,          -- sha256(옛 기기 ID)
  cr      int not null,
  at      text                       -- 옛 서버의 요약 시각 (글자 그대로, 더 최근 것만 덮음)
);
alter table public.pingpong_commute_oldcredit enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀

-- 💰 옛 크레딧 넣기 — SQL Editor에서만 (anon 못 부름). 여러 번 넣어도 같은 결과(더 최근 요약이면 덮음)
--   p = { "snap": [ { d: 기기 ID, cr: 크레딧, at: 시각 }, … ] } (supabase/until09-export.sql이 만든 글)
create or replace function public.pingpong_commute_import_credits(p jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare x jsonb; dev text; n int := 0; skip int := 0;
begin
  for x in select * from jsonb_array_elements(coalesce(p->'snap', '[]'::jsonb)) loop
    dev := lower(coalesce(x->>'d', ''));
    if dev !~ '^[0-9a-f]{16,64}$' or coalesce(x->>'cr', '') !~ '^\d{1,9}(\.\d+)?$' then skip := skip + 1; continue; end if;
    insert into pingpong_commute_oldcredit (old_dev, cr, at) values (encode(digest(dev, 'sha256'), 'hex'), floor((x->>'cr')::numeric)::int, x->>'at')
      on conflict (old_dev) do update set cr = excluded.cr, at = excluded.at
      where pingpong_commute_oldcredit.at is null or excluded.at >= pingpong_commute_oldcredit.at;
    n := n + 1;
  end loop;
  return json_build_object('snap', n, 'skipped', skip, 'total', (select count(*) from pingpong_commute_oldcredit));
end $$;
revoke all on function public.pingpong_commute_import_credits(jsonb) from public, anon, authenticated;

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
  again boolean;
  n_dev int;
  cr_link int; cr_srv int; dev_paid int; acct_paid int; give int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_do not in ('peek', 'go') or dev !~ '^[0-9a-f]{16,64}$' then return json_build_object('status', 'bad'); end if;
  h := encode(digest(dev, 'sha256'), 'hex');
  select * into used from pingpong_commute_moves where old_dev = h;
  if used.old_dev is not null and used.player_id <> pl.id then
    return json_build_object('status', 'used', 'at', used.at);              -- 이 기기 데이터는 다른 계정에 들어감
  end if;
  again := used.old_dev is not null;                                       -- 같은 기기를 같은 계정으로 다시 = 더 놀았으면 그만큼 합침
  select count(*) into n_dev from pingpong_commute_moves where player_id = pl.id;
  if not again and n_dev >= 3 then return json_build_object('status', 'full', 'devices', n_dev); end if;
  -- 💰 옛 크레딧 반값: min(링크, 옛 서버) × 50% 중 이 기기로 아직 안 받은 만큼 · 계정 합쳐 1000까지
  cr_link := floor(pingpong__cm_num(p_data->'cr', 100000000))::int;
  select cr into cr_srv from pingpong_commute_oldcredit where old_dev = h;
  dev_paid := case when again then used.coins else 0 end;
  select coalesce(sum(coins), 0) into acct_paid from pingpong_commute_moves where player_id = pl.id;
  give := greatest(least(floor(least(cr_link, coalesce(cr_srv, 0)) * 0.5)::int - dev_paid, 1000 - acct_paid), 0);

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
    'st', jsonb_build_object('runs', m_runs, 'jumps', m_jumps, 'quotes', m_quotes, 'slows', m_slows, 'ee', m_ee), 'cr', cr_link);

  if p_do = 'peek' then
    return json_build_object('status', 'ok', 'data', clean, 'again', again, 'devices', n_dev,
      'credit', json_build_object('give', give, 'link', cr_link, 'srv', cr_srv, 'paid', acct_paid, 'max', 1000),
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

  insert into pingpong_commute_moves (old_dev, player_id, data, coins) values (h, pl.id, clean, give)
    on conflict (old_dev) do update set at = now(), data = excluded.data, coins = pingpong_commute_moves.coins + excluded.coins;
  if give > 0 then update pingpong_players set coins = coins + give where id = pl.id; end if;
  fresh := pingpong__cm_ach(pl.id, array[]::text[]);
  select * into pl from pingpong_players where id = pl.id;
  select * into sv from pingpong_commute_save where player_id = pl.id;
  return json_build_object('status', 'ok', 'again', again, 'devices', n_dev + case when again then 0 else 1 end, 'top', n_top, 'fame', n_fame, 'ach', pingpong__cm_new(fresh),
    'credit', json_build_object('give', give, 'link', cr_link, 'srv', cr_srv, 'paid', acct_paid + give, 'max', 1000),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_move(text, text, jsonb) from public;
grant execute on function public.pingpong_commute_move(text, text, jsonb) to anon, authenticated;
