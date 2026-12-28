-- 162 🚗 09시 차량 뽑기 값 25 → 200코인 · 중복이면 10 → 80코인 돌려받기 (docs/dev/commute/account.md, 사용자 확정 12/26)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_commute_gacha → 174번 (고칠 땐 그 번호 파일을)
--  · 83의 pingpong_commute_gacha를 두 숫자만 바꿔 다시 만듦. 확률(5대 같은 확률)·이미 가진 차·코인은 그대로.
--  · ⚠️ main과 같은 DB: 실행하면 실서비스도 바로 200코인. main 화면이 아직 '25'면 표시와 다르게 빠지므로, 화면이 main에 올라간 바로 뒤에 실행.
--  · 여러 번 실행해도 됨 · 83 뒤에 (83을 다시 실행하면 162도 다시). 확인: 마지막 줄 done = 'ok 162'

create or replace function public.pingpong_commute_gacha(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  s pingpong_commute_save;
  car text;
  is_new boolean;
  fresh text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  s := pingpong__cm_save(pl.id);
  if (select count(distinct c) from unnest(s.cars) c where c in ('roadster', 'suv', 'light', 'drift', 'time')) >= 5 then
    return json_build_object('status', 'all', 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
  end if;
  if pl.coins < 200 then return json_build_object('status', 'coins', 'price', 200, 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s)); end if;
  car := (array['roadster', 'suv', 'light', 'drift', 'time'])[1 + floor(random() * 5)::int];
  is_new := not (car = any(s.cars));
  update pingpong_players set coins = coins - 200 + case when is_new then 0 else 80 end where id = pl.id;
  update pingpong_commute_save set cars = case when is_new then cars || car else cars end, pulls = pulls + 1, updated_at = now()
    where player_id = pl.id returning * into s;
  fresh := pingpong__cm_ach(pl.id, null);
  select * into pl from pingpong_players where id = pl.id;
  return json_build_object('status', 'ok', 'car', car, 'new', is_new, 'refund', case when is_new then 0 else 80 end,
    'ach', pingpong__cm_new(fresh), 'player', pingpong__player_json(pl), 'save', pingpong__cm_json(s));
end $$;
revoke all on function public.pingpong_commute_gacha(text) from public;
grant execute on function public.pingpong_commute_gacha(text) to anon, authenticated;

select 'ok 162' as done;
