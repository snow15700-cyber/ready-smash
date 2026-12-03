-- 준비하시고, 스매시! — 64: 낚시 '오늘' 날짜 칸 나누기 (docs/dev/fishing.md 7장, 12/3 고침)
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 통째로 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (48 다음)
--
-- 🐞 고친 것: 선수 칸 fish_day 하나를 두 가지가 같이 쓰고 있었음
--   · 34 '오늘 첫 3마리 행운'(fish_day_n)  · 40 '하루 판매 한도 1000'(fish_day_coins)
--   → 어제 팔고 오늘 '던지기'를 먼저 하면 fish_day만 오늘로 바뀌고 fish_day_coins는 어제 숫자 그대로
--     = 오늘 판매량이 0으로 안 돌아감(어제 1000을 채웠으면 오늘 하나도 못 팖)
--   → 반대로 오늘 '팔기'를 먼저 하면 fish_day_n이 어제 숫자 그대로 = 오늘 첫 3마리 행운이 없어짐
-- 고침: 행운 숫자는 새 날짜 칸 fish_luck_day를 씀. 판매 한도는 지금처럼 fish_day(던지기는 더 이상 안 건드림).
--  · 바꾼 함수는 pingpong_fish_cast 하나(48과 같고 날짜 칸만 다름). 팔기·잡기·가방 함수는 그대로.
--  · 오늘 이미 섞인 숫자는 한국 밤 12시가 지나면 저절로 바로잡힘.
-- ⚠️ 바꾸면 src/localServer.js(pingpong_fish_cast의 fishLuckDay)도 같이.

alter table public.pingpong_players add column if not exists fish_luck_day date; -- 오늘 첫 3마리 행운을 센 한국 날짜
update public.pingpong_players set fish_luck_day = fish_day where fish_luck_day is null and fish_day is not null;

create or replace function public.pingpong_fish_cast(p_token text, p_x float8, p_z float8, p_aim float8, p_power float8, p_rain boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  lx float8; lz float8;
  near int; r float8; odds int[];
  v_kind text; v_item text; v_grade text; v_dup boolean := false; v_cm numeric(5, 1) := 0; v_s numeric(5, 1) := 0;
  h int := extract(hour from now() at time zone 'Asia/Seoul');
  today date := (now() at time zone 'Asia/Seoul')::date;
  day_n int; dice int; u float8;
  paddles text[] := array['paddle_pan', 'paddle_guitar', 'paddle_keyboard', 'paddle_mouse', 'paddle_phone', 'paddle_duck', 'paddle_hammer'];
  c jsonb;
  v_genre text := pingpong__fish_genre(p_x, p_z); -- 48: 선 자리 장르
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select l.x, l.z into lx, lz from pingpong__fish_land(p_x, p_z, p_aim, p_power) l; -- 36: ㄷ자 선착장
  near := pingpong__fish_near(now(), lx, lz);
  if random() < 0.01 then
    v_kind := 'paddle'; v_grade := 'rare';
    select pid into v_item from unnest(paddles) pid
      where not exists (select 1 from pingpong_inventory v where v.player_id = pl.id and v.item_id = pid) order by random() limit 1;
    if v_item is null then v_dup := true; v_item := paddles[1 + floor(random() * 7)::int]; end if;
  else
    odds := case near when 2 then array[25, 55, 20] when 1 then array[45, 43, 12] else array[72, 25, 3] end;
    r := random() * 100;
    if r < odds[1] then
      v_grade := 'common';
      v_kind := case when random() < 0.13 then 'junk' else 'fish' end;
      if v_kind = 'junk' then
        select f.id into v_item from pingpong_fish f where f.kind = 'junk' and f.grade = 'common' order by random() limit 1;
      else
        v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.kind = 'fish' and f.grade = 'common'), v_genre);
      end if;
    elsif r < odds[1] + odds[2] then
      v_grade := 'rare'; v_kind := 'fish';
      if random() < 0.4 then
        v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.cond is not null
          and ((f.cond = 'break' and pingpong__is_break(now())) or (f.cond = 'night' and (h >= 19 or h < 6)) or (f.cond = 'rain' and coalesce(p_rain, false)))), v_genre);
      end if;
      if v_item is null then v_item := pingpong__fish_zone_pick(array(select f.id from pingpong_fish f where f.kind = 'fish' and f.grade = 'rare' and f.cond is null), v_genre); end if;
    else
      v_grade := 'legend'; v_kind := 'fish';
      select f.id into v_item from pingpong_fish f where f.grade = 'legend' order by random() limit 1;
    end if;
    if v_kind = 'fish' then -- 34: 행운 주사위 → 점수 → 그 물고기 cm
      day_n := case when pl.fish_luck_day = today then pl.fish_day_n else 0 end; -- 64: 판매 날짜(fish_day)와 따로
      dice := pingpong__fish_dice(pl.id, day_n);
      select max(random()) into u from generate_series(1, dice);
      v_s := round(pingpong__fish_cm(u)::numeric, 1);
      v_cm := round(v_s * (select f.base_cm from pingpong_fish f where f.id = v_item) / 50.0, 1);
      update pingpong_players set fish_luck_day = today, fish_day_n = day_n + 1 where id = pl.id; -- 64: fish_day·fish_day_coins는 안 건드림
    end if;
  end if;
  c := jsonb_build_object('id', md5(random()::text || clock_timestamp()::text), 'kind', v_kind, 'item', v_item, 'grade', v_grade,
                          'cm', v_cm, 's', v_s, 'dup', v_dup, 'near', near, 'at', extract(epoch from clock_timestamp()));
  update pingpong_players set fish_cast = c where id = pl.id;
  return json_build_object('status', 'ok', 'cast', c - 'at');
end $$;
revoke all on function public.pingpong_fish_cast(text, float8, float8, float8, float8, boolean) from public;
grant execute on function public.pingpong_fish_cast(text, float8, float8, float8, float8, boolean) to anon, authenticated;
