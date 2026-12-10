-- 85 🎄 연말 한정 물고기(82) 고정 가격 (docs/dev/xmas.md 4단계 낚시, 12/9 사용자 '고정 가격')
-- 여러 번 실행해도 안전. 82 다음에 실행.
--  · cond = 'xmas' 물고기는 시세·소식·많이 팔림과 상관없이 고정: 일반 6 · 희귀 25 · 전설 50코인 (값은 0.1코인 단위 60·250·500)
--    → src/games/fishing/market.js XMAS_PRICE와 같게. 별(품질) 배율은 다른 물고기처럼 붙음(41 pingpong__fish_qprice).
--  · 그 밖의 물고기는 48과 완전히 같음 (아래는 48 함수 그대로 + 맨 앞 4줄)
--  · 고치기 전에는 한정 일반 물고기가 0코인, 희귀·전설은 20·40코인 근처로 팔리게 되어 있었음

create or replace function public.pingpong__fish_price(p_fish text, p_now timestamptz) returns int
language plpgsql stable set search_path = public as $$
declare
  M constant bigint := 4294967296;
  ids constant text[] := array['mackerel', 'horse', 'rockfish', 'greenling', 'flounder', 'squid', 'puffer']; -- rules.js 일반 물고기 순서
  big constant text[] := array['seabream', 'blackporgy', 'rockcod', 'yellowtail', 'octopus', 'lattegoby', 'moonhair', 'raindrop', 'goldball', 'dragon']; -- rules.js 희귀 8 · 전설 2 순서
  g text; gn text; lo float8; sp float8; s bigint; j int; i int; mx float8; v_out int := 0; per bigint; w text; cd text;
begin
  select grade, genre, cond into g, gn, cd from pingpong_fish where id = p_fish and kind = 'fish';
  if g is null then return 0; end if;
  if cd = 'xmas' then -- 85: 🎄 한정 물고기 고정 가격
    return case g when 'common' then 60 when 'rare' then 250 else 500 end;
  end if;
  per := pingpong__fish_period(p_now);
  s := mod(77003 + per * 7919, M);
  s := mod(s * 1664525 + 1013904223, M); j := floor(s::float8 / M * 7);
  if g <> 'common' then
    s := pingpong__fish_xs32(pingpong__fish_xs32(mod(88001 + per * 7919, M)));
    v_out := case when g = 'rare' then 200 else 400 end; -- 목록에 없는 새 물고기(없어야 함)
    for i in 1 .. array_length(big, 1) loop
      s := mod(s * 1664525 + 1013904223, M);
      if big[i] = p_fish then
        if i <= 8 then
          lo := case gn when 'rock' then 0.7 when 'ballad' then 0.9 else 0.8 end; sp := case gn when 'rock' then 0.6 when 'ballad' then 0.2 else 0.4 end;
          v_out := floor(200 * (lo + (s::float8 / M) * sp) + 0.5);
        else v_out := floor(400 * (0.5 + (s::float8 / M) * 1.0) + 0.5); end if;
      end if;
    end loop;
  else
    lo := case gn when 'rock' then 0.4 when 'ballad' then 0.675 else 0.6 end; sp := case gn when 'rock' then 0.65 when 'ballad' then 0.1 else 0.25 end;
    for i in 0 .. 6 loop
      s := mod(s * 1664525 + 1013904223, M); mx := lo + (s::float8 / M) * sp;
      if ids[i + 1] = p_fish then v_out := floor(50 * (case when i = j then 2 else mx end) + 0.5); end if;
    end loop;
  end if;
  select n.wx into w from pingpong_fish_news n where n.period = per;
  v_out := (v_out * pingpong__fish_news_x(p_fish, per, w, ids[j + 1]) + 5) / 10;
  return (v_out * pingpong__fish_demand_x(p_fish, per) + 5) / 10; -- 44 🛒
end $$;
revoke all on function public.pingpong__fish_price(text, timestamptz) from public, anon, authenticated;
