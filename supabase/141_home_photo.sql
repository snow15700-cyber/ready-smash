-- 141 🐋 내 집 6-5 대어잡이 폴라로이드 ③ 가구점 판매 + 걸 사진 저장 (docs/dev/home.md 6-5)
--  · 가구 표에 2줄 — 값은 src/games/home/rules.js FURN_PRICE와 같게 (12/18 사용자)
--      🖼️ 대어 폴라로이드 액자 800 · 📌 대어 사진 보드 1,500 (묶음 없음)
--  · pingpong_home_save: 138과 같음 + 폴라로이드 줄의 p(걸 귀항 사진 = 배 번호, 액자 1칸 · 보드 5칸, 빈 칸 null) 저장
--      내가 들고 돌아온 배만(pingpong_bf_catches.home_at) · 아니면 not_owned(f = 'photo') · 고르지 않으면 p 없음 = 화면이 가장 큰 대어부터
--  · 사진 속 장면은 140 기록(pingpong_bf_photos)으로 화면이 다시 그림 — 새 표 없음
--  pingpong_home_save(p_token, p_layout) → ok(layout, lver) | bad | not_owned(f) | too_many(max) | no_house | no_session
--  여러 번 실행해도 됨. 140 다음에. ⚠️ 나중에 138을 다시 실행하면 141도 다시.

insert into public.pingpong_furniture(id, price, sort) values ('photoFrame', 800, 74), ('photoBoard', 1500, 75)
on conflict (id) do update set price = excluded.price, sort = excluded.sort;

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
  v_cap int; -- 141 폴라로이드 칸 수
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
    -- 🏓 탁구채 벽걸이: p = 걸 탁구채 3칸(빈 칸 null) · 가진 탁구채만(기본 빨강은 누구나) · 벽걸이·폴라로이드 말고 다른 가구의 p는 버림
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
    -- 🐋 141 대어 폴라로이드: p = 걸 귀항 사진(배 번호) — 액자 1칸 · 보드 5칸(빈 칸 null) · 내가 들고 돌아온 배만
    v_cap := 5; if v_f = 'photoFrame' then v_cap := 1; end if;
    if v_f in ('photoFrame', 'photoBoard') and e ? 'p' and jsonb_typeof(e->'p') <> 'null' then
      if jsonb_typeof(e->'p') <> 'array' or jsonb_array_length(e->'p') > v_cap then return json_build_object('status', 'bad'); end if;
      v_p := '[]'::jsonb;
      for v_pi in select value from jsonb_array_elements(e->'p') loop
        if jsonb_typeof(v_pi) = 'null' then v_p := v_p || jsonb_build_array(null); continue; end if;
        if jsonb_typeof(v_pi) <> 'string' then return json_build_object('status', 'bad'); end if;
        v_pid := v_pi #>> '{}';
        if v_pid !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return json_build_object('status', 'bad'); end if;
        if not exists(select 1 from pingpong_bf_catches where voyage_id = v_pid::uuid and player_id = pl.id and home_at is not null) then
          return json_build_object('status', 'not_owned', 'f', 'photo');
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

-- 확인: 아래 줄 → 2 (폴라로이드 가구 2개가 들어감)
select count(*) from public.pingpong_furniture where id in ('photoFrame', 'photoBoard');
