-- 🐋 다 같이 대어잡이 — 📏 혼자 낚시 크기 매커니즘(cmOf 파레토 꼬리 · 행운 주사위) 반영 (docs/dev/bigfish.md, 사용자 확정 12/7)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_bf_clear → 190번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 됨. 74(크기 명예의 전당) 다음에.
--  · 기존 고정 상한(400~750 · 500~850 · 600~1000) → 보통 크기(350 · 420 · 520cm, s=50) × 혼자 낚시 파레토 범위(s=20~999)
--  · 막별 허용 범위: 1막 140~7000 · 2막 168~8400 · 3막 208~10400cm (src/games/bigfish/fish.js BF_SIZE_BOUNDS와 같게)

create or replace function public.pingpong_bf_clear(p_token text, p_voyage uuid, p_act int, p_cm int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v pingpong_bf_voyages;
  prev timestamptz;
  lo int; hi int; c int;
  fresh text[];
  out jsonb;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_act is null or p_act not between 1 and 3 then return json_build_object('status', 'bad'); end if;
  select * into v from pingpong_bf_voyages where id = p_voyage;
  if v.id is null or not exists (select 1 from pingpong_bf_crew where voyage_id = v.id and who = pl.id::text) then
    return json_build_object('status', 'no_voyage');
  end if;
  if (select count(*) from pingpong_bf_crew where voyage_id = v.id) < 2 then return json_build_object('status', 'alone'); end if;
  if now() > v.started_at + interval '40 minutes' then return json_build_object('status', 'too_old'); end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act) then
    return json_build_object('status', 'done');
  end if;
  if exists (select 1 from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and home_at is not null) then
    return json_build_object('status', 'home');
  end if;
  if p_act > 1 then
    select caught_at into prev from pingpong_bf_catches where voyage_id = v.id and player_id = pl.id and act = p_act - 1;
    if prev is null then return json_build_object('status', 'order'); end if;
    if now() < prev + make_interval(secs => case p_act when 2 then 20 else 35 end) then return json_build_object('status', 'too_fast'); end if;
  end if;
  if now() < v.started_at + make_interval(secs => case p_act when 1 then 25 when 2 then 55 else 95 end) then
    return json_build_object('status', 'too_fast');
  end if;
  lo := case p_act when 1 then 140 when 2 then 168 else 208 end;
  hi := case p_act when 1 then 7000 when 2 then 8400 else 10400 end;
  c := least(greatest(coalesce(p_cm, lo), lo), hi);
  insert into pingpong_bf_catches(voyage_id, player_id, act, cm) values (v.id, pl.id, p_act, c);
  fresh := pingpong__ach_grant(pl.id, array['bf_act' || p_act]);
  out := pingpong__ach_json(pl.id, fresh)::jsonb || jsonb_build_object('cm', c);
  return out::json;
end $$;

revoke all on function public.pingpong_bf_clear(text, uuid, int, int) from public;
grant execute on function public.pingpong_bf_clear(text, uuid, int, int) to anon, authenticated;
