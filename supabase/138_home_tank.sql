-- 준비하시고, 스매시! — 138: 🐟 수조에 잡은 물고기 넣기 (🏠 내 집 6-3, docs/dev/home.md · 사용자 확정 12/18)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 137 다음에.
--
--  · 가구 표에 🐠 큰 수조(tankBig) 2,000 (src/games/home/rules.js FURN_PRICE와 같게)
--  · 수조 한 개에 작은 수조 3마리 · 큰 수조 8마리 (rules.js TANK_CAP, 사용자 R8)
--  · 가방에서 넣으면 가방에서 빠짐(= 팔 수 없음) · 다시 가방으로는 못 뺌 · 빼면 '놓아주기'만(코인 없음, 사용자 R7)
--  · 수조마다 번호 n(같은 종류끼리 1부터)을 layout에 저장 — 물고기는 (종류, 번호)에 삶
--      → 이사(가구 비움)·수조를 잠깐 넣어 두어도 물고기는 그대로, 같은 번호 수조를 다시 놓으면 돌아옴
--  · pingpong_home_save: 137과 같음 + 수조 줄의 n (없거나 겹치면 빈 번호를 줌)
--
--  pingpong_home_tank(p_token, p_op, p_kind, p_n, p_fish, p_q, p_id)
--    p_op = 'list'                         → ok(fish: [{id, k, n, f, q}])
--    p_op = 'put'  (p_kind, p_n, p_fish, p_q) → ok(fish, bag) | no_tank | full(max) | no_fish | bad | no_session
--    p_op = 'free' (p_id)                  → ok(fish) | no_fish | no_session
insert into public.pingpong_furniture(id, price, sort) values ('tankBig', 2000, 73)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

create table if not exists public.pingpong_home_fish (
  id         bigserial primary key,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  kind       text not null check (kind in ('tank', 'tankBig')),
  n          int not null check (n between 1 and 40),
  fish_id    text not null references public.pingpong_fish(id),
  q          int not null default 1 check (q between 0 and 3),
  at         timestamptz not null default now()
);
create index if not exists pingpong_home_fish_player on public.pingpong_home_fish(player_id, kind, n);
alter table public.pingpong_home_fish enable row level security;
revoke all on public.pingpong_home_fish from anon, authenticated;

create or replace function public.pingpong_home_save(p_token text, p_layout jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  h pingpong_home;
  v_max int := 40;   -- 한 집 가구 상한 (rules.js FURN_MAX와 같게)
  b int[];
  e jsonb;
  v_f text; v_x int; v_z int; v_r int; v_t int;
  v_out jsonb := '[]'::jsonb;
  v_need jsonb := '{}'::jsonb;
  k text;
  v_p jsonb; v_pi jsonb; v_pid text;
  v_n int; v_used jsonb := '{}'::jsonb; v_fix jsonb := '[]'::jsonb; v_i int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_layout is null or jsonb_typeof(p_layout) <> 'array' or octet_length(p_layout::text) > 8000 then return json_build_object('status', 'bad'); end if;
  select * into h from pingpong_home where player_id = pl.id for update;
  if h.house is null then return json_build_object('status', 'no_house'); end if;
  if jsonb_array_length(p_layout) > v_max then return json_build_object('status', 'too_many', 'max', v_max); end if;
  b := pingpong__house_box(h.house);
  if b is null then return json_build_object('status', 'bad'); end if;
  for e in select value from jsonb_array_elements(p_layout) loop
    if jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e->'f') <> 'string' or jsonb_typeof(e->'x') <> 'number' or jsonb_typeof(e->'z') <> 'number'
       or coalesce(jsonb_typeof(e->'r'), 'number') <> 'number' or coalesce(jsonb_typeof(e->'t'), 'number') <> 'number' then
      return json_build_object('status', 'bad');
    end if;
    v_f := e->>'f';
    if pingpong__furn_pack(v_f) is not null or pingpong__is_surface(v_f) or not exists(select 1 from pingpong_furniture where id = v_f) then return json_build_object('status', 'bad'); end if;
    -- 정수만 (1.5 같은 값은 bad)
    if (e->>'x')::numeric <> trunc((e->>'x')::numeric) or (e->>'z')::numeric <> trunc((e->>'z')::numeric)
       or coalesce((e->>'r')::numeric, 0) <> trunc(coalesce((e->>'r')::numeric, 0))
       or abs((e->>'x')::numeric) > 1000 or abs((e->>'z')::numeric) > 1000 or abs(coalesce((e->>'r')::numeric, 0)) > 10 or abs(coalesce((e->>'t')::numeric, 0)) > 10 then
      return json_build_object('status', 'bad');
    end if;
    v_x := (e->>'x')::numeric; v_z := (e->>'z')::numeric;
    v_r := coalesce((e->>'r')::numeric, 0); v_t := case when coalesce((e->>'t')::numeric, 0) = 1 then 1 else 0 end;
    if v_r < 0 or v_r > 3 or v_x < b[1] or v_x > b[3] or v_z < b[2] or v_z > b[4] then return json_build_object('status', 'bad'); end if;
    v_need := jsonb_set(v_need, array[v_f], to_jsonb(coalesce((v_need->>v_f)::int, 0) + 1));
    -- 🏓 탁구채 벽걸이: p = 걸 탁구채 3칸(빈 칸 null) · 가진 탁구채만(기본 빨강은 누구나) · 다른 가구의 p는 버림
    v_p := null;
    if v_f = 'paddleRack' and e ? 'p' and jsonb_typeof(e->'p') <> 'null' then
      if jsonb_typeof(e->'p') <> 'array' or jsonb_array_length(e->'p') > 3 then return json_build_object('status', 'bad'); end if;
      v_p := '[]'::jsonb;
      for v_pi in select value from jsonb_array_elements(e->'p') loop
        if jsonb_typeof(v_pi) = 'null' then v_p := v_p || jsonb_build_array(null); continue; end if;
        if jsonb_typeof(v_pi) <> 'string' then return json_build_object('status', 'bad'); end if;
        v_pid := v_pi #>> '{}';
        if v_pid not like 'paddle\_%' or length(v_pid) > 40 then return json_build_object('status', 'bad'); end if;
        if v_pid <> 'paddle_red' and not exists(select 1 from pingpong_inventory where player_id = pl.id and item_id = v_pid) then
          return json_build_object('status', 'not_owned', 'f', v_pid);
        end if;
        v_p := v_p || jsonb_build_array(v_pid);
      end loop;
    end if;
    -- 🐟 138 수조 번호 n (같은 종류끼리 1부터, 겹치거나 없으면 아래에서 빈 번호를 줌)
    v_n := null;
    if v_f in ('tank', 'tankBig') and jsonb_typeof(e->'n') = 'number' and (e->>'n')::numeric = trunc((e->>'n')::numeric)
       and (e->>'n')::numeric between 1 and 40 and not coalesce(v_used->v_f, '[]'::jsonb) @> to_jsonb((e->>'n')::int) then
      v_n := (e->>'n')::int;
      v_used := jsonb_set(v_used, array[v_f], coalesce(v_used->v_f, '[]'::jsonb) || to_jsonb(v_n));
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('f', v_f, 'x', v_x, 'z', v_z, 'r', v_r, 't', v_t)
      || case when v_p is null then '{}'::jsonb else jsonb_build_object('p', v_p) end
      || case when v_n is null then '{}'::jsonb else jsonb_build_object('n', v_n) end);
  end loop;
  -- 번호 없는 수조에 빈 번호 (작은 것부터)
  for e in select value from jsonb_array_elements(v_out) loop
    if e->>'f' in ('tank', 'tankBig') and not e ? 'n' then
      v_i := 1;
      while coalesce(v_used->(e->>'f'), '[]'::jsonb) @> to_jsonb(v_i) loop v_i := v_i + 1; end loop;
      v_used := jsonb_set(v_used, array[e->>'f'], coalesce(v_used->(e->>'f'), '[]'::jsonb) || to_jsonb(v_i));
      e := e || jsonb_build_object('n', v_i);
    end if;
    v_fix := v_fix || jsonb_build_array(e);
  end loop;
  v_out := v_fix;
  -- 가구마다 가진 개수 안인지
  for k in select jsonb_object_keys(v_need) loop
    if (v_need->>k)::int > coalesce((select n from pingpong_home_furn where player_id = pl.id and furn_id = k), 0) then
      return json_build_object('status', 'not_owned', 'f', k);
    end if;
  end loop;
  update pingpong_home set layout = v_out, lver = lver + 1, updated_at = now() where player_id = pl.id returning * into h;
  return json_build_object('status', 'ok', 'layout', h.layout, 'lver', h.lver);
end $$;

revoke all on function public.pingpong_home_save(text, jsonb) from public;
grant execute on function public.pingpong_home_save(text, jsonb) to anon, authenticated;


create or replace function public.pingpong__home_fish_json(p_player uuid) returns json
language sql stable set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', id, 'k', kind, 'n', n, 'f', fish_id, 'q', q) order by id), '[]'::json)
    from pingpong_home_fish where player_id = p_player
$$;
revoke all on function public.pingpong__home_fish_json(uuid) from public, anon, authenticated;

create or replace function public.pingpong_home_tank(p_token text, p_op text, p_kind text default null, p_n int default null,
  p_fish text default null, p_q int default null, p_id bigint default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  h pingpong_home;
  v_max int; v_cnt int; v_left int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_op = 'list' then
    return json_build_object('status', 'ok', 'fish', pingpong__home_fish_json(pl.id));
  elsif p_op = 'put' then
    v_max := case p_kind when 'tank' then 3 when 'tankBig' then 8 end;
    if v_max is null or p_n is null or p_fish is null or p_q is null or p_q < 0 or p_q > 3 then return json_build_object('status', 'bad'); end if;
    select * into h from pingpong_home where player_id = pl.id for update;
    -- 저장된 집에 그 수조(종류·번호)가 놓여 있어야
    if h.house is null or not exists(select 1 from jsonb_array_elements(h.layout) e where e->>'f' = p_kind and (e->>'n')::int = p_n) then
      return json_build_object('status', 'no_tank');
    end if;
    select count(*) into v_cnt from pingpong_home_fish where player_id = pl.id and kind = p_kind and n = p_n;
    if v_cnt >= v_max then return json_build_object('status', 'full', 'max', v_max); end if;
    update pingpong_fish_bag set n = n - 1 where player_id = pl.id and fish_id = p_fish and q = p_q and n > 0 returning n into v_left;
    if v_left is null then return json_build_object('status', 'no_fish', 'bag', pingpong__fish_bag_json(pl.id)); end if;
    insert into pingpong_home_fish(player_id, kind, n, fish_id, q) values (pl.id, p_kind, p_n, p_fish, p_q);
    return json_build_object('status', 'ok', 'fish', pingpong__home_fish_json(pl.id), 'bag', pingpong__fish_bag_json(pl.id));
  elsif p_op = 'free' then
    delete from pingpong_home_fish where id = p_id and player_id = pl.id;
    if not found then return json_build_object('status', 'no_fish', 'fish', pingpong__home_fish_json(pl.id)); end if;
    return json_build_object('status', 'ok', 'fish', pingpong__home_fish_json(pl.id));
  end if;
  return json_build_object('status', 'bad');
end $$;
revoke all on function public.pingpong_home_tank(text, text, text, int, text, int, bigint) from public;
grant execute on function public.pingpong_home_tank(text, text, text, int, text, int, bigint) to anon, authenticated;
-- 확인: 아래 줄 → 1 (큰 수조가 들어감)
select count(*) from public.pingpong_furniture where id = 'tankBig';
