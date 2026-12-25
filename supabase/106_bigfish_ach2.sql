-- 🐋 다 같이 대어잡이 — 🏅 업적 8개 더 + 칭호 (docs/dev/bigfish.md 4장, 사용자 확정 12/13 — 칭호도 사용자가 정함)
-- ⚠️ 현행 아님(P-06): pingpong__bf_pay → 158번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 105(판마다 코인) 다음에.
--
--  · 업적 = achievements.js와 같게 (★ 20 · ★★ 50 · ★★★ 150코인 + 칭호), 분류 '대어잡이'
--      bf_home3   ★★★ 만선의 귀환   — 3막 물고기를 들고 귀항
--      bf_monster ★★★ 괴물 사냥     — 👑 괴물 등급을 들고 귀항
--      bf_bust    ★   묻고 더블로   — 더 깊이 갔다가 줄이 끊겨 다 잃기 (2·3막에서 끊김)
--      bf_safe5   ★   안전제일      — 1막 잡고 바로 귀항 5번
--      bf_voy10   ★   단골 선원     — 출항 10번
--      bf_voy30   ★★  뱃사람        — 출항 30번
--      bf_mates10 ★★  배 위의 인싸  — 서로 다른 사람(로그인한 사람) 10명과 출항
--      bf_full3   ★★  완전체 선단   — 사람 3명이 탄 배로 3막 귀항 (손님도 사람으로 셈)
--  · '출항 1번' = 한 배를 끝까지 감(귀항이든 줄 끊김이든, 105의 pingpong_bf_pay 한 줄이 생길 때). 하루 코인 한도로 코인이 0이어도 셈
--  · 누적 숫자는 선수 ach_n에 (bf_voy · bf_safe · bf_mates = 같이 탄 사람 id 목록, 10명까지) → 93 기록 정리(90일)에 안 지워짐
--  · 손님은 업적 없음 (105와 같이 토큰 없음)

insert into public.pingpong_ach(id, grade) values
  ('bf_home3', 3), ('bf_monster', 3), ('bf_bust', 1), ('bf_safe5', 1), ('bf_voy10', 1), ('bf_voy30', 2), ('bf_mates10', 2), ('bf_full3', 2)
on conflict (id) do update set grade = excluded.grade;

-- 한 배를 끝까지 간 사람의 업적 (105 pingpong__bf_pay가 처음 한 번 부름). 새로 받은 업적 id 목록
create or replace function public.pingpong__bf_ach(p_player uuid, p_voyage uuid, p_kind text, p_act int, p_bonus int) returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare
  n jsonb;
  mates jsonb;
  m text;
  ok text[] := array[]::text[];
begin
  select coalesce(ach_n, '{}'::jsonb) into n from pingpong_players where id = p_player for update;
  mates := coalesce(n->'bf_mates', '[]'::jsonb);
  for m in select k.player_id::text from pingpong_bf_crew k
           where k.voyage_id = p_voyage and k.player_id is not null and k.player_id <> p_player order by k.joined_at loop
    if jsonb_array_length(mates) < 10 and not mates ? m then mates := mates || to_jsonb(m); end if;
  end loop;
  n := n || jsonb_build_object(
    'bf_voy', coalesce((n->>'bf_voy')::int, 0) + 1,
    'bf_safe', coalesce((n->>'bf_safe')::int, 0) + case when p_kind = 'home' and p_act = 1 then 1 else 0 end,
    'bf_mates', mates);
  update pingpong_players set ach_n = n, ach_at = now() where id = p_player;
  if p_kind = 'home' and p_act = 3 then ok := ok || 'bf_home3'::text; end if;
  if p_kind = 'home' and p_bonus >= 100 then ok := ok || 'bf_monster'::text; end if;
  if p_kind = 'lost' and p_act >= 2 then ok := ok || 'bf_bust'::text; end if;
  if (n->>'bf_safe')::int >= 5 then ok := ok || 'bf_safe5'::text; end if;
  if (n->>'bf_voy')::int >= 10 then ok := ok || 'bf_voy10'::text; end if;
  if (n->>'bf_voy')::int >= 30 then ok := ok || 'bf_voy30'::text; end if;
  if jsonb_array_length(mates) >= 10 then ok := ok || 'bf_mates10'::text; end if;
  if p_kind = 'home' and p_act = 3 and (select count(*) from pingpong_bf_crew where voyage_id = p_voyage) >= 3 then ok := ok || 'bf_full3'::text; end if;
  return pingpong__ach_grant(p_player, ok);
end $$;
revoke all on function public.pingpong__bf_ach(uuid, uuid, text, int, int) from public, anon, authenticated;

-- 지급(105와 같고 + 처음 한 번 업적): 결과 json { status:'ok', player, got, new: [{ id, coins }], pay: {…} }
create or replace function public.pingpong__bf_pay(p_player uuid, p_voyage uuid, p_kind text, p_act int, p_base int, p_bonus int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  cap constant int := 1500;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;
  pay pingpong_bf_pay;
  fresh text[] := array[]::text[];
begin
  perform pg_advisory_xact_lock(hashtext('pingpong_bf_pay:' || p_player::text));
  select * into pay from pingpong_bf_pay where voyage_id = p_voyage and player_id = p_player;
  if pay.voyage_id is null then
    select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
    insert into pingpong_bf_pay(voyage_id, player_id, kind, act, base, bonus, coins, day_kst)
      values (p_voyage, p_player, p_kind, p_act, p_base, p_bonus, least(p_base + p_bonus, greatest(0, cap - used)), today)
      returning * into pay;
    if pay.coins > 0 then update pingpong_players set coins = coins + pay.coins where id = p_player; end if;
    fresh := pingpong__bf_ach(p_player, p_voyage, pay.kind, pay.act, pay.bonus);
  end if;
  select coalesce(sum(coins), 0) into used from pingpong_bf_pay where player_id = p_player and day_kst = today;
  return (pingpong__ach_json(p_player, fresh)::jsonb || jsonb_build_object(
    'pay', jsonb_build_object('kind', pay.kind, 'act', pay.act, 'base', pay.base, 'bonus', pay.bonus, 'coins', pay.coins,
                              'cut', pay.coins < pay.base + pay.bonus, 'day_coins', used, 'day_cap', cap)))::json;
end $$;
revoke all on function public.pingpong__bf_pay(uuid, uuid, text, int, int, int) from public, anon, authenticated;

-- 확인 (1줄: 11)
select count(*) as bf_ach from public.pingpong_ach where id like 'bf\_%';
