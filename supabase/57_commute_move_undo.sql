-- 준비하시고, 스매시! — 57: 📦 이사 링크·옛 기록 옮기기 되돌리기 (docs/dev/commute.md 6장 2-6)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 56 다음에 실행.
--
--  · 이제 '옮기기'(pingpong_commute_move 'go')를 할 때마다 옮기기 전 모습을 표 pingpong_commute_move_log에 사진으로 남김
--      (저장 칸 · 그 계정·그 기기의 TOP 10·명예의 전당 줄 · 기기 연결 줄 · 칭호 · 준 코인(크레딧 환전 + 업적) · 새로 깬 업적)
--      화면·결과는 56과 똑같음 (로컬 가짜 서버도 그대로)
--  · 아래 함수는 모두 SQL Editor에서만 (anon은 못 부름). 처음엔 false(미리 보기)로, 맞으면 true로 다시
--    ① select * from pingpong_commute_move_list(null);  (또는 '닉네임')  — 누가 언제 옮겼는지 · 되돌리는 방법
--    ② select pingpong_commute_unmove('닉네임', false);  → true      — 그 계정의 '가장 최근 옮기기' 하나를 옮기기 전으로
--         저장 칸·TOP 10·명예의 전당 줄을 사진대로, 준 코인 빼기(0 아래로는 안 감), 새로 깬 업적·칭호 되돌리기,
--         기기 연결은 풀기(처음 옮긴 기기) 또는 그 전 연결로(같은 기기를 다시 옮긴 것) — 풀린 기기는 다시 옮길 수 있음
--         ⚠️ 옮긴 뒤에 그 계정이 09시에서 한 것(뽑은 차·새 기록 등)도 같이 사라짐. 여러 번 옮겼으면 한 번 부를 때마다 하나씩 거꾸로
--    ③ select pingpong_commute_unlink('닉네임', false);  → true      — 57 전에 옮겨서 사진이 없을 때: 기기 연결만 풀고 준 크레딧 코인만 뺌
--         (합쳐진 차·반려동물·기록은 그대로 · 이어진 옛 랭킹 줄도 그대로)
--    ④ select pingpong_commute_import_reset(false);      → true      — '옛 기록 옮기기'(until09-export) 되돌리기:
--         아직 아무 계정에도 안 이어진 옛 랭킹·명예의 전당 줄과 옛 크레딧 표를 모두 지움 (계정에 이어진 줄은 그대로) → 다시 옮기면 처음처럼

create table if not exists public.pingpong_commute_move_log (
  id           bigserial primary key,
  old_dev      text not null,                  -- sha256(옛 기기 ID)
  player_id    uuid not null references public.pingpong_players(id) on delete cascade,
  at           timestamptz not null default now(),
  prev_move    jsonb,                          -- 그 전 기기 연결 줄 (null = 이 기기를 처음 옮김)
  save_before  jsonb,                          -- 그 전 저장 칸 (null = 저장 칸이 없었음)
  top_before   jsonb not null default '[]',    -- 그 전 이 계정·이 기기의 TOP 10 줄
  fame_before  jsonb not null default '[]',    -- 그 전 명예의 전당 줄
  title_before text,
  coins        int not null default 0,         -- 이 옮기기로 준 코인 (크레딧 환전 + 업적)
  ach_new      text[] not null default array[]::text[],
  undone_at    timestamptz                     -- 되돌린 시각
);
create index if not exists pingpong_commute_move_log_player on public.pingpong_commute_move_log (player_id, id desc);
alter table public.pingpong_commute_move_log enable row level security;   -- 정책 없음 = anon은 직접 못 읽고 못 씀
revoke all on public.pingpong_commute_move_log from anon, authenticated;

-- 이사 미리 보기·하기 (56과 같음 + 옮기기 전 사진)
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
  log_id bigint; ach_coins int;   -- 57: 되돌리기용 기록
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

  -- 57: 되돌리기용 '옮기기 전' 사진 (저장 칸 · 이 계정·이 기기의 TOP 10·명예의 전당 줄 · 기기 연결 줄 · 칭호)
  select * into pl from pingpong_players where id = pl.id for update;
  insert into pingpong_commute_move_log (old_dev, player_id, prev_move, save_before, top_before, fame_before, title_before)
    values (h, pl.id,
      case when again then to_jsonb(used) end,
      (select to_jsonb(s) from pingpong_commute_save s where s.player_id = pl.id),
      coalesce((select jsonb_agg(to_jsonb(t)) from pingpong_commute_top t where t.player_id = pl.id or t.old_dev = h), '[]'::jsonb),
      coalesce((select jsonb_agg(to_jsonb(t)) from pingpong_commute_fame t where t.player_id = pl.id or t.old_dev = h), '[]'::jsonb),
      pl.title)
    returning id into log_id;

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
  select coalesce(sum(case a.grade when 1 then 20 when 2 then 50 else 150 end), 0)::int into ach_coins from pingpong_ach a where a.id = any(fresh);
  update pingpong_commute_move_log set coins = give + ach_coins, ach_new = fresh where id = log_id;
  select * into pl from pingpong_players where id = pl.id;
  select * into sv from pingpong_commute_save where player_id = pl.id;
  return json_build_object('status', 'ok', 'again', again, 'devices', n_dev + case when again then 0 else 1 end, 'top', n_top, 'fame', n_fame, 'ach', pingpong__cm_new(fresh),
    'credit', json_build_object('give', give, 'link', cr_link, 'srv', cr_srv, 'paid', acct_paid + give, 'max', 1000),
    'player', pingpong__player_json(pl), 'save', pingpong__cm_json(sv));
end $$;
revoke all on function public.pingpong_commute_move(text, text, jsonb) from public;
grant execute on function public.pingpong_commute_move(text, text, jsonb) to anon, authenticated;

-- 닉네임 → 선수 (SQL Editor 도우미)
create or replace function public.pingpong__cm_nick(p_nick text) returns public.pingpong_players
language sql stable security definer set search_path = public as $$
  select * from pingpong_players where nick_key = lower(btrim(coalesce(p_nick, ''))) limit 1
$$;
revoke all on function public.pingpong__cm_nick(text) from public, anon, authenticated;

-- ① 옮기기 목록 (null = 모두)
create or replace function public.pingpong_commute_move_list(p_nick text) returns table (
  "닉네임" text, "기기" text, "옮긴 시각" timestamptz, "크레딧 코인" int, "되돌리기" text)
language sql stable security definer set search_path = public as $$
  select p.nick, left(m.old_dev, 8), m.at, m.coins,
         case when exists (select 1 from pingpong_commute_move_log l where l.old_dev = m.old_dev and l.player_id = m.player_id and l.undone_at is null)
              then '사진 있음 → unmove' else '사진 없음(57 전) → unlink' end
  from pingpong_commute_moves m join pingpong_players p on p.id = m.player_id
  where p_nick is null or p.nick_key = lower(btrim(p_nick))
  order by m.at desc
$$;
revoke all on function public.pingpong_commute_move_list(text) from public, anon, authenticated;

-- ② 가장 최근 옮기기 하나를 옮기기 전으로
create or replace function public.pingpong_commute_unmove(p_nick text, p_go boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__cm_nick(p_nick); l pingpong_commute_move_log; c_before int;
begin
  if pl.id is null then return json_build_object('status', 'no_player', 'hint', '닉네임을 확인해 주세요'); end if;
  select * into l from pingpong_commute_move_log where player_id = pl.id and undone_at is null order by id desc limit 1 for update;
  if l.id is null then
    return json_build_object('status', 'no_log', 'hint', '되돌릴 사진이 없어요. 57 전에 옮겼다면 pingpong_commute_unlink를 쓰세요');
  end if;
  if not coalesce(p_go, false) then
    return json_build_object('status', 'preview', 'nick', pl.nick, 'device', left(l.old_dev, 8), 'moved_at', l.at,
      'coins_back', least(l.coins, pl.coins), 'ach_back', l.ach_new,
      'runs_after', (select count(*) from pingpong_commute_runs r where r.player_id = pl.id and r.started_at > l.at),
      'warn', '옮긴 뒤 09시에서 한 판(runs_after)·뽑기도 저장 칸에서 사라져요. 맞으면 true로 다시 실행');
  end if;
  select * into pl from pingpong_players where id = pl.id for update;
  c_before := pl.coins;
  -- 저장 칸
  delete from pingpong_commute_save where player_id = pl.id;
  if l.save_before is not null then
    insert into pingpong_commute_save select * from jsonb_populate_record(null::pingpong_commute_save, l.save_before);
  end if;
  -- TOP 10·명예의 전당 (이 계정 줄 + 이 기기 옛 줄 → 사진대로)
  delete from pingpong_commute_top where player_id = pl.id or old_dev = l.old_dev;
  insert into pingpong_commute_top select * from jsonb_populate_recordset(null::pingpong_commute_top, l.top_before);
  delete from pingpong_commute_fame where player_id = pl.id or old_dev = l.old_dev;
  insert into pingpong_commute_fame select * from jsonb_populate_recordset(null::pingpong_commute_fame, l.fame_before);
  -- 업적·칭호·코인
  delete from pingpong_ach_got where player_id = pl.id and ach_id = any(l.ach_new);
  update pingpong_players set coins = greatest(coins - l.coins, 0),
    title = case when title = any(l.ach_new) then l.title_before else title end
    where id = pl.id returning * into pl;
  -- 기기 연결
  delete from pingpong_commute_moves where old_dev = l.old_dev;
  if l.prev_move is not null then
    insert into pingpong_commute_moves select * from jsonb_populate_record(null::pingpong_commute_moves, l.prev_move);
  end if;
  update pingpong_commute_move_log set undone_at = now() where id = l.id;
  return json_build_object('status', 'ok', 'nick', pl.nick, 'device', left(l.old_dev, 8),
    'coins', json_build_object('before', c_before, 'after', pl.coins), 'ach_back', l.ach_new,
    'link', case when l.prev_move is null then '풀림(다시 옮길 수 있음)' else '그 전 옮기기로' end,
    'more', (select count(*) from pingpong_commute_move_log where player_id = pl.id and undone_at is null));
end $$;
revoke all on function public.pingpong_commute_unmove(text, boolean) from public, anon, authenticated;

-- ③ 사진이 없는(57 전) 옮기기: 기기 연결만 풀고 크레딧 코인만 뺌
create or replace function public.pingpong_commute_unlink(p_nick text, p_go boolean) returns json
language plpgsql security definer set search_path = public as $$
declare pl pingpong_players := pingpong__cm_nick(p_nick); n int; c int;
begin
  if pl.id is null then return json_build_object('status', 'no_player', 'hint', '닉네임을 확인해 주세요'); end if;
  select count(*), coalesce(sum(coins), 0) into n, c from pingpong_commute_moves where player_id = pl.id;
  if n = 0 then return json_build_object('status', 'none', 'hint', '이 계정에 옮긴 기기가 없어요'); end if;
  if not coalesce(p_go, false) then
    return json_build_object('status', 'preview', 'nick', pl.nick, 'devices', n, 'coins_back', least(c, pl.coins),
      'warn', '합쳐진 차·반려동물·기록은 그대로예요. 맞으면 true로 다시 실행');
  end if;
  update pingpong_players set coins = greatest(coins - c, 0) where id = pl.id returning * into pl;
  delete from pingpong_commute_moves where player_id = pl.id;
  update pingpong_commute_move_log set undone_at = now() where player_id = pl.id and undone_at is null;
  return json_build_object('status', 'ok', 'nick', pl.nick, 'devices', n, 'coins_after', pl.coins);
end $$;
revoke all on function public.pingpong_commute_unlink(text, boolean) from public, anon, authenticated;

-- ④ '옛 기록 옮기기' 되돌리기: 계정에 안 이어진 옛 줄 + 옛 크레딧 표
create or replace function public.pingpong_commute_import_reset(p_go boolean) returns json
language plpgsql security definer set search_path = public as $$
declare a int; b int; c int;
begin
  select count(*) into a from pingpong_commute_top where old_dev is not null;
  select count(*) into b from pingpong_commute_fame where old_dev is not null;
  select count(*) into c from pingpong_commute_oldcredit;
  if coalesce(p_go, false) then
    delete from pingpong_commute_top where old_dev is not null;
    delete from pingpong_commute_fame where old_dev is not null;
    delete from pingpong_commute_oldcredit;
  end if;
  return json_build_object('status', case when p_go then 'ok' else 'preview' end, 'top', a, 'fame', b, 'credit', c,
    'linked_kept', (select count(*) from pingpong_commute_moves),
    'hint', case when p_go then '다시 옮기려면 until09-export.sql부터 처음처럼' else '맞으면 true로 다시 실행' end);
end $$;
revoke all on function public.pingpong_commute_import_reset(boolean) from public, anon, authenticated;
