-- 준비하시고, 스매시! — 104: ❄️ 광장 눈싸움 업적 5개 (docs/dev/snowball.md 2-2, 사용자 확정 12/13 — 칭호도 사용자가 정함)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. (10·11·70·90 뒤)
--
--  · 업적 = achievements.js와 같게 (★ 20 · ★★ 50코인 + 칭호), 분류 '이벤트'
--      xm_snowhit10 ★ 10번 맞히기 · xm_snowhit100 ★★ 100번 맞히기 · xm_snowgot20 ★ 20번 맞기
--      xm_snowdown5 ★ 꽉 모아 쓰러뜨리기 5번 · xm_snow3 ★ 빗나감 없이 10초 안에 연달아 3번
--  · 맞힘·맞음은 각자 화면에서 판정 → 브라우저는 몇 초 모은 수를 묶어 보냄. 서버는 믿지 않고 자름:
--      지난번 받은 뒤 1.5초(눈싸움 쿨타임)마다 1번(+1, 최대 40) · 맞음은 그 2배(여러 사람이 동시에 던질 수 있음)
--      · 한국 날짜 하루 맞힘·맞음 각 100번 · 쓰러뜨림 ≤ 이번 맞힘 · 3연속은 이번에 1번 넘게 맞히고 누적 3번 넘어야
--  · 누적 숫자는 선수 ach_n에 (snow_hit·snow_got·snow_down·snow_c3, 하루 칸 snow_day·snow_dh·snow_dg, 마지막 시각 snow_t)
--  · 크리스마스가 끝나면(90의 xmas_end) 'ended' — 더 안 셈. 손님은 업적 없음(토큰 없음 → no_session)

insert into public.pingpong_ach(id, grade) values
  ('xm_snowhit10', 1), ('xm_snowhit100', 2), ('xm_snowgot20', 1), ('xm_snowdown5', 1), ('xm_snow3', 1)
on conflict (id) do update set grade = excluded.grade;

create or replace function public.pingpong_xmas_snow(p_token text, p_hit int, p_got int, p_down int, p_combo3 boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  n jsonb;
  v_day text := to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD');
  v_t numeric := extract(epoch from clock_timestamp());
  v_cap int;
  v_dh int; v_dg int;
  h int; g int; d int;
  ok text[] := array[]::text[];
  fresh text[] := array[]::text[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;
  select * into pl from pingpong_players where id = pl.id for update;
  n := coalesce(pl.ach_n, '{}'::jsonb);
  if n->>'snow_day' is distinct from v_day then v_dh := 0; v_dg := 0;
  else v_dh := coalesce((n->>'snow_dh')::int, 0); v_dg := coalesce((n->>'snow_dg')::int, 0); end if;
  v_cap := least(40, greatest(0, floor((v_t - coalesce((n->>'snow_t')::numeric, 0)) / 1.5)::int + 1));
  h := least(greatest(coalesce(p_hit, 0), 0), v_cap, greatest(100 - v_dh, 0));
  g := least(greatest(coalesce(p_got, 0), 0), v_cap * 2, greatest(100 - v_dg, 0));
  d := least(greatest(coalesce(p_down, 0), 0), h);
  if h > 0 or g > 0 then
    n := n || jsonb_build_object(
      'snow_t', v_t, 'snow_day', v_day, 'snow_dh', v_dh + h, 'snow_dg', v_dg + g,
      'snow_hit', coalesce((n->>'snow_hit')::int, 0) + h,
      'snow_got', coalesce((n->>'snow_got')::int, 0) + g,
      'snow_down', coalesce((n->>'snow_down')::int, 0) + d);
    if coalesce(p_combo3, false) and h >= 1 and (n->>'snow_hit')::int >= 3 then n := n || jsonb_build_object('snow_c3', 1); end if;
    update pingpong_players set ach_n = n, ach_at = now() where id = pl.id;
    if (n->>'snow_hit')::int >= 10  then ok := ok || 'xm_snowhit10'::text; end if;
    if (n->>'snow_hit')::int >= 100 then ok := ok || 'xm_snowhit100'::text; end if;
    if (n->>'snow_got')::int >= 20  then ok := ok || 'xm_snowgot20'::text; end if;
    if (n->>'snow_down')::int >= 5  then ok := ok || 'xm_snowdown5'::text; end if;
    if coalesce((n->>'snow_c3')::int, 0) >= 1 then ok := ok || 'xm_snow3'::text; end if;
    fresh := pingpong__ach_grant(pl.id, ok);
  end if;
  return pingpong__ach_json(pl.id, fresh);
end $$;
revoke all on function public.pingpong_xmas_snow(text, int, int, int, boolean) from public;
grant execute on function public.pingpong_xmas_snow(text, int, int, int, boolean) to anon, authenticated;

-- 확인 (1줄: 5)
select count(*) as snow_ach from public.pingpong_ach where id like 'xm_snow%';
