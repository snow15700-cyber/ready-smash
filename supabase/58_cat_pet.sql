-- 준비하시고, 스매시! — 58: 🐱 고양이 쓰다듬기로도 친해지기 (docs/dev/cats.md 14-3, hands.md 5단계)
-- ⚠️ 현행 아님(P-06): pingpong_cat_pet → 161번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 38 다음에(38의 목록 함수를 덮어씀 — 38을 다시 실행했다면 58도 다시).
--
--  · 사용자 12/1: 쓰다듬기 = 생선 주기의 반(½점), 고양이마다 1시간에 한 번 (밥 1시간과 따로)
--  · 점수(pts)는 정수 그대로: 쓰다듬기 두 번 = 1점. 반 점은 pet_half(true = 반 점 모아 둠)
--  · 1시간 안에 또 쓰다듬으면 연출만(점수 없음) → status 'wait'

alter table public.pingpong_cat add column if not exists pet_at timestamptz;
alter table public.pingpong_cat add column if not exists pet_half boolean not null default false;

-- 내 고양이 목록: [{ id, pts, outfit, wait(다음 밥까지 초), pw(다음 쓰다듬기 점수까지 초), half(반 점 있음) }]
create or replace function public.pingpong__cat_json(p_player uuid) returns json
language sql stable set search_path = public as $$
  select coalesce(json_agg(json_build_object('id', cat_id, 'pts', pts, 'outfit', outfit,
           'wait', greatest(0, ceil(extract(epoch from (fed_at + interval '1 hour' - now()))))::int,
           'pw', greatest(0, ceil(extract(epoch from (pet_at + interval '1 hour' - now()))))::int,
           'half', pet_half) order by cat_id), '[]'::json)
    from pingpong_cat where player_id = p_player
$$;
revoke all on function public.pingpong__cat_json(uuid) from public, anon, authenticated;

-- ✋ 쓰다듬기: status = ok(점수 받음: pts, half, up) | wait(1시간 안, wait 초) | bad_cat | no_session
create or replace function public.pingpong_cat_pet(p_token text, p_cat text) returns json
language plpgsql security definer set search_path = public as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  c pingpong_cat; v_before int; r pingpong_cat;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if p_cat is null or p_cat not in ('cheese', 'mackerel', 'calico', 'tuxedo', 'black', 'siamese') then return json_build_object('status', 'bad_cat'); end if;
  perform 1 from pingpong_players where id = pl.id for update; -- 두 번 눌러도 한 번만
  select * into c from pingpong_cat where player_id = pl.id and cat_id = p_cat;
  if c.pet_at is not null and c.pet_at > now() - interval '1 hour' then
    return json_build_object('status', 'wait', 'wait', ceil(extract(epoch from (c.pet_at + interval '1 hour' - now())))::int, 'cats', pingpong__cat_json(pl.id));
  end if;
  v_before := coalesce(c.pts, 0);
  insert into pingpong_cat(player_id, cat_id, pts, pet_at, pet_half) values (pl.id, p_cat, 0, now(), true)
    on conflict (player_id, cat_id) do update
      set pts = pingpong_cat.pts + case when pingpong_cat.pet_half then 1 else 0 end,
          pet_half = not pingpong_cat.pet_half, pet_at = now()
    returning * into r;
  return json_build_object('status', 'ok', 'pts', r.pts, 'half', r.pet_half,
    'up', least(5, r.pts / 10) > least(5, v_before / 10), 'cats', pingpong__cat_json(pl.id));
end $$;
revoke all on function public.pingpong_cat_pet(text, text) from public;
grant execute on function public.pingpong_cat_pet(text, text) to anon, authenticated;
