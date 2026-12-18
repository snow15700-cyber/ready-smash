-- 준비하시고, 스매시! — 137: 🏆 전시 가구 6-1 🏓 탁구 전시 3개 (🏠 내 집 6단계, docs/dev/home.md · 사용자 확정 12/18)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_home_save → 138번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 136 다음에.
--
--  · 가구 표(pingpong_furniture)에 3줄 — 값은 src/games/home/rules.js FURN_PRICE와 같게 (12/18 사용자 '보통')
--      🏓 탁구채 벽걸이 1,200 · 🏆 트로피 장 1,600 · 📋 기록 액자 800 (묶음 없음, 하나씩)
--  · pingpong_home_save: 136과 같음 + 🏓 탁구채 벽걸이 줄에 p(걸 탁구채 id 3칸, 빈 칸 null)를 저장
--      가진 탁구채만(pingpong_inventory, 기본 paddle_red는 누구나) · 아니면 not_owned(f = 탁구채 id) · 다른 가구의 p는 버림
--  · 기록(업적·승패·김제빵 랠리)은 이미 있는 기록을 화면이 읽어 그림 — 새 표 없음 (손님이 보는 것은 5단계 놀러 오기 때)
--
--  pingpong_home_save(p_token, p_layout) → ok(layout, lver) | bad | not_owned(f) | too_many(max) | no_house | no_session

insert into public.pingpong_furniture(id, price, sort) values
  ('paddleRack', 1200, 70), ('trophyCase', 1600, 71), ('recordFrame', 800, 72)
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
    v_out := v_out || jsonb_build_array(jsonb_build_object('f', v_f, 'x', v_x, 'z', v_z, 'r', v_r, 't', v_t) || case when v_p is null then '{}'::jsonb else jsonb_build_object('p', v_p) end);
  end loop;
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

-- 확인: 아래 줄 → 3 (전시 가구 3개가 들어감)
select count(*) from public.pingpong_furniture where id in ('paddleRack', 'trophyCase', 'recordFrame');
