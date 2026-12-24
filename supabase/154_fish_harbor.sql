-- 154. ⚓ 항구 낚시터 (fishing/plan.md 20장 3단계, 사용자 확정 12/23)
--   · 서는 곳 3줄 더하기: 해안 연결로 남쪽 줄 · 항구 마당 동쪽 줄 · 항구 마당 남쪽 끝(배가 드나드는 길이라 7m까지만)
--   · 항구는 장르(구역)가 없음 → 모든 물고기가 똑같이 랜덤
--   · 기포: 원래 세 곳의 시간표는 그대로, 항구 기포만 따로 더함(칸마다 절반 확률로 1개 → 네 곳이 같은 만큼)
--   src/games/fishing/rules.js의 STANDS·landingPoint·standGenre·HARBOR_BUBBLE과 똑같아야 함(자동 점검이 비교).
--   옛 화면(항구 없음)은 원래 자리만 보내므로 그대로 됨. 여러 번 실행해도 됨. 먼저 실행: 117 (48 · 46 · 47 포함)

-- 서는 곳 + 자리 번호 (1 앞 판 · 2 서쪽 팔 · 3 동쪽 팔 · 4 연결로 · 5 마당 동쪽 · 6 마당 끝) — rules.js standAtOf
create or replace function public.pingpong__fish_spot(p_x float8, p_z float8, out i int, out x float8, out z float8)
language plpgsql immutable set search_path = public as $$
declare
  R float8[] := array[[-5.3, 27.3, 39.6, 45.6], [-5.3, -2.7, 45.6, 56.8], [24.7, 27.3, 45.6, 56.8],
                      [-21.6, -7, 43.2, 44.9], [-26.6, -25.2, 50.2, 52.6], [-29.3, -27.7, 55.2, 56.1]];
  px float8 := coalesce(p_x, 13); pz float8 := coalesce(p_z, 45.6);
  k int; cx float8; cz float8; dd float8; bd float8 := 'infinity';
begin
  i := 1;
  for k in 1 .. 6 loop
    cx := least(R[k][2], greatest(R[k][1], px)); cz := least(R[k][4], greatest(R[k][3], pz));
    dd := (cx - px) ^ 2 + (cz - pz) ^ 2;
    if dd < bd then bd := dd; i := k; x := cx; z := cz; end if;
  end loop;
  if i in (2, 3) and z <= 45.6 + 1e-6 then i := 1; end if; -- 팔과 만나는 모서리 줄은 앞 판
end $$;
revoke all on function public.pingpong__fish_spot(float8, float8) from public, anon, authenticated;

create or replace function public.pingpong__fish_stand(p_x float8, p_z float8, out x float8, out z float8)
language plpgsql immutable set search_path = public as $$
begin
  select s.x, s.z into x, z from public.pingpong__fish_spot(p_x, p_z) s;
end $$;
revoke all on function public.pingpong__fish_stand(float8, float8) from public, anon, authenticated;

-- 선 자리 장르 (rules.js standGenre). 항구 = null → pingpong__fish_zone_pick(48)이 똑같이 랜덤으로 고름
create or replace function public.pingpong__fish_genre(p_x float8, p_z float8) returns text
language plpgsql immutable set search_path = public as $$
declare v_i int;
begin
  select s.i into v_i from public.pingpong__fish_spot(p_x, p_z) s;
  return case v_i when 1 then 'jazz' when 2 then 'ballad' when 3 then 'rock' end;
end $$;
revoke all on function public.pingpong__fish_genre(float8, float8) from public, anon, authenticated;

-- 찌가 떨어지는 곳 (46과 같음 + 항구 세 줄: 부채꼴을 옆 선(lo~hi)까지로 좁혀 늘 물 위)
create or replace function public.pingpong__fish_land(p_x float8, p_z float8, p_aim float8, p_power float8, out x float8, out z float8)
language plpgsql immutable set search_path = public as $$
declare
  W float8[] := array[[-6, 28, 39, 46.5], [-6, -2, 46.5, 57.5], [24, 28, 46.5, 57.5], [-5.45, -2.55, 57.5, 59.9], [24.55, 27.45, 57.5, 59.9]];
  H float8[] := array[[0, 18, -22, -6.8], [1, 18, 48, 63], [0, 7, -29.5, -25.5]]; -- 항구: 동쪽을 보나 · 가장 멀리 · lo · hi
  pad constant float8 := 0.6;
  si int; sx float8; sz float8; hd float8; north float8; p float8;
  aim float8 := least(1, greatest(-1, coalesce(p_aim, 0)));
  pw float8 := least(1, greatest(0, coalesce(p_power, 0.5)));
  d float8; a float8; ux float8; uz float8;
  k int; n int; hit int; t float8;
begin
  select s.i, s.x, s.z into si, sx, sz from public.pingpong__fish_spot(p_x, p_z) s;
  if si >= 4 then -- ⚓ 항구
    n := si - 3; d := 6 + (H[n][2] - 6) * pw;
    if H[n][1] = 1 then hd := pi() / 2; p := sz; else hd := 0; p := sx; end if;
    if (H[n][1] = 1 and aim > 0) or (H[n][1] = 0 and aim < 0) then t := H[n][4] - p; else t := p - H[n][3]; end if;
    a := hd - aim * least(0.7, asin(least(1, greatest(0, t / H[n][2]))));
    x := sx + sin(a) * d; z := sz + cos(a) * d;
    return;
  end if;
  d := 6 + 12 * pw;
  hd := case si when 1 then 0 when 2 then -pi() / 2 else pi() / 2 end; -- 앞 판 · 서쪽 팔 · 동쪽 팔
  if hd = 0 then a := -aim * 0.7;
  else
    north := least(0.7, asin(least(1, greatest(0, (sz - 43) / 18)))); -- 팔: 북쪽(절벽 쪽) 반만 좁힘 (18m로 던져도 z 43까지)
    if (hd < 0 and aim > 0) or (hd > 0 and aim < 0) then a := hd - aim * north; else a := hd - aim * 0.7; end if;
  end if;
  ux := sin(a); uz := cos(a);
  x := sx + ux * d; z := sz + uz * d;
  for k in 1 .. 4 loop
    hit := 0;
    for n in 1 .. 5 loop
      if x > W[n][1] - pad and x < W[n][2] + pad and z > W[n][3] - pad and z < W[n][4] + pad then hit := n; exit; end if;
    end loop;
    exit when hit = 0;
    t := 'infinity';
    if uz > 1e-9 then t := (W[hit][4] + pad - z) / uz;
    elsif uz < -1e-9 then t := (W[hit][3] - pad - z) / uz; end if;
    if ux > 1e-9 then t := least(t, (W[hit][2] + pad - x) / ux);
    elsif ux < -1e-9 then t := least(t, (W[hit][1] - pad - x) / ux); end if;
    x := x + ux * (t + 0.001); z := z + uz * (t + 0.001);
  end loop;
  z := greatest(z, 43);
end $$;
revoke all on function public.pingpong__fish_land(float8, float8, float8, float8) from public, anon, authenticated;

-- 지금 기포들 (47의 세 곳 그대로 + 항구 기포)
create or replace function public.pingpong__fish_bubbles(p_now timestamptz) returns table(x float8, z float8)
language plpgsql immutable set search_path = public as $$
declare
  M constant bigint := 4294967296;
  nowsec float8 := extract(epoch from p_now);
  n bigint := floor(nowsec / 114);
  k bigint; s bigint; cnt int; i int; w int;
  u float8; sx float8; sz float8; aim float8; pw float8; st float8;
begin
  for k in n - 1 .. n loop
    s := mod(91731 + k::bigint * 7919, M);
    s := mod(s * 1664525 + 1013904223, M); cnt := case when s::float8 / M < 0.5 then 1 else 2 end;
    for i in 1 .. cnt loop
      s := mod(s * 1664525 + 1013904223, M); w := least(2, floor((s::float8 / M) * 3)::int); -- 0 앞 판 · 1 서쪽 팔 · 2 동쪽 팔
      s := mod(s * 1664525 + 1013904223, M); u := s::float8 / M;
      if w = 0 then sx := -5.3 + u * (27.3 - -5.3); sz := 45.6;
      elsif w = 1 then sx := -5.3; sz := 46.5 + u * (56.8 - 46.5);
      else sx := 27.3; sz := 46.5 + u * (56.8 - 46.5); end if;
      s := mod(s * 1664525 + 1013904223, M); aim := (s::float8 / M) * 2 - 1;
      s := mod(s * 1664525 + 1013904223, M); pw := 0.05 + (s::float8 / M) * 0.9;
      s := mod(s * 1664525 + 1013904223, M); st := k::bigint * 114 + (s::float8 / M) * 6;
      if nowsec < st or nowsec > st + 30 then continue; end if;
      select l.x, l.z into x, z from public.pingpong__fish_land(sx, sz, aim, pw) l;
      return next;
    end loop;
    -- ⚓ 항구 기포 (rules.js harborBubble): 따로 뽑음 — 절반 확률로 1개
    s := mod(55147 + k::bigint * 7919, M);
    s := mod(s * 1664525 + 1013904223, M);
    if s::float8 / M < 0.5 then
      s := mod(s * 1664525 + 1013904223, M); sx := -21.6 + (s::float8 / M) * (-7 - -21.6);
      s := mod(s * 1664525 + 1013904223, M); aim := (s::float8 / M) * 2 - 1;
      s := mod(s * 1664525 + 1013904223, M); pw := 0.05 + (s::float8 / M) * 0.9;
      s := mod(s * 1664525 + 1013904223, M); st := k::bigint * 114 + (s::float8 / M) * 6;
      if nowsec >= st and nowsec <= st + 30 then
        select l.x, l.z into x, z from public.pingpong__fish_land(sx, 44.9, aim, pw) l;
        return next;
      end if;
    end if;
  end loop;
end $$;
revoke all on function public.pingpong__fish_bubbles(timestamptz) from public, anon, authenticated;
