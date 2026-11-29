-- 준비하시고, 스매시! — 50: ⛲ 분수 동전 · 🔭 망원경 (docs/dev/plaza.md 10장 ④, 사용자 확정 11/28 '싸게 · 쓴 만큼 이득')
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 49 다음에 실행.
--
--  · pingpong_plaza_buy(토큰, 물건)에 두 가지를 더함 (49의 함수를 그대로 옮기고 '50' 표시한 곳만 더함)
--      'coin'  ⛲ 분수에 동전 던지기 = 1코인. 5%로 🍀 행운(10분 동안 경기·혼자 하기·낚시 판매 코인 +30%), 행운은 하루(한국 날짜) 3번까지
--              행운도 '효과는 한 번에 하나' — 먹던 음식 효과는 행운으로 바뀜. 행운이 안 나오면 효과는 그대로
--      'scope' 🔭 망원경 = 1코인 (다음 쉬는 시간 🔥 대박 물고기는 씨앗으로 정해져 있어 화면이 계산해서 보여 줌)
--  · 분수·망원경은 1.5초 안에 또 누르면 'busy' (두 번 눌림)
--  · 🍀 행운 %는 pingpong__food_pct에 'lucky'를 더해서 → 49의 혼자 하기·경기·횟집 정산이 저절로 씀
--  · 규칙은 src/games/props/rules.js와 같게 (로컬 가짜 서버도 그걸 씀)

alter table public.pingpong_players
  add column if not exists lucky_day date,          -- 🍀 행운이 나온 한국 날짜
  add column if not exists lucky_n   int default 0, -- 그날 나온 수
  add column if not exists plaza_at  timestamptz;   -- 마지막으로 분수·망원경을 쓴 때 (두 번 눌림 막기)

create or replace function public.pingpong__food_pct(p_food text, p_until timestamptz, p_kind text, p_at timestamptz, p_won boolean)
returns int language sql immutable as $$
  select case
    when p_food is null or p_until is null or p_at is null or p_until <= p_at then 0
    when p_food = 'lucky' then 30 -- 50 🍀 행운: 셋 모두
    when p_kind = 'match' then case p_food when 'coffee' then 30 when 'can' then 15 when 'hotdog' then case when p_won then 60 else 0 end else 0 end
    when p_kind = 'ai'    then case p_food when 'ade' then 30 when 'can' then 15 else 0 end
    when p_kind = 'fish'  then case p_food when 'bungeo' then 30 when 'can' then 15 else 0 end
    else 0 end
$$;
create or replace function public.pingpong__food_label(p_food text) returns text language sql immutable as $$
  select case p_food when 'coffee' then '☕ 커피' when 'ade' then '🥤 에이드' when 'bungeo' then '🐟 붕어빵' when 'hotdog' then '🌭 핫도그' when 'can' then '🥫 캔 음료' when 'lucky' then '🍀 행운' else '🍽️ 간식' end
$$;
revoke all on function public.pingpong__food_pct(text, timestamptz, text, timestamptz, boolean) from public, anon, authenticated;
revoke all on function public.pingpong__food_label(text) from public, anon, authenticated;

create or replace function public.pingpong_plaza_buy(p_token text, p_item text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  price int; mins int; lucky boolean := false;
  today date := (now() at time zone 'Asia/Seoul')::date; luck boolean := false; -- 50
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  -- 50 ⛲ 분수 · 🔭 망원경
  if p_item in ('coin', 'scope') then
    select * into pl from pingpong_players where id = pl.id for update;
    if pl.plaza_at > now() - interval '1.5 seconds' then return json_build_object('status', 'busy', 'player', pingpong__player_json(pl)); end if;
    if pl.coins < 1 then return json_build_object('status', 'coins', 'price', 1, 'player', pingpong__player_json(pl)); end if;
    if p_item = 'coin' and random() < 0.05 and (pl.lucky_day is distinct from today or coalesce(pl.lucky_n, 0) < 3) then luck := true; end if;
    update pingpong_players set coins = coins - 1, plaza_at = now(),
        food       = case when luck then 'lucky' else food end,
        food_until = case when luck then now() + interval '10 minutes' else food_until end,
        lucky_n    = case when luck then case when lucky_day = today then coalesce(lucky_n, 0) + 1 else 1 end else lucky_n end,
        lucky_day  = case when luck then today else lucky_day end
      where id = pl.id returning * into pl;
    return json_build_object('status', 'ok', 'item', p_item, 'price', 1, 'luck', luck, 'left', case when luck then 600 else 0 end, 'player', pingpong__player_json(pl));
  end if;
  if p_item in ('coffee', 'ade', 'bungeo', 'hotdog') then price := 10; mins := 10;
  elsif p_item = 'can' then price := 3; mins := 5;
  else return json_build_object('status', 'bad_item'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  -- 두 번 눌림: 같은 것을 2초 안에 또 사면 한 번만
  if pl.food = p_item and pl.food_until > now() + make_interval(mins => mins) - interval '2 seconds' then
    return json_build_object('status', 'busy', 'player', pingpong__player_json(pl));
  end if;
  if p_item = 'can' and random() < 0.01 then lucky := true; price := 0; end if;
  if pl.coins < price then return json_build_object('status', 'coins', 'price', price, 'player', pingpong__player_json(pl)); end if;
  update pingpong_players set coins = coins - price, food = p_item, food_until = now() + make_interval(mins => mins)
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'item', p_item, 'price', price, 'lucky', lucky, 'left', mins * 60, 'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_plaza_buy(text, text) from public;
grant execute on function public.pingpong_plaza_buy(text, text) to anon, authenticated;
