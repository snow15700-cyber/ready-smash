-- 준비하시고, 스매시! — 111: 🎄 크리스마스 12/14(월) 09:00(한국)에 서버도 저절로 열기 (사용자 요청 12/13)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다.
--  · 화면은 이미 src/xmas/flag.js 'auto'로 09:00에 저절로 켜짐 → 이 파일은 서버 쪽 두 스위치를 같은 시각에 켠다
--      ① 크리스마스 판매 on_sale (81 맨 아래 줄과 같음: 뽑기·낚시 한정 물고기·잡동사니·반려동물 루돌프)
--      ② 매일 선물 상자 advent_on (84 맨 아래 줄과 같음)
--  · 켜기 직전, 선물 상자가 아직 꺼져 있었다면 출석 기록(pingpong_xmas_checkin)을 지움 = 시험 기록 정리(xmas.md 5장 '미리' 2번).
--    상자가 꺼져 있는 동안엔 아무도 진짜로 못 열기 때문에 이때 남은 줄은 모두 시험 기록이다. 이미 켜 두었다면 지우지 않음.
--  · 관리자 화면 변경 기록(pingpong_admin_log)에 '자동 오픈'으로 남김
--  · 예약 = pg_cron (Supabase가 UTC로 돌림: 12/14 00:00 UTC = 한국 09:00). 한 번 돌면 스스로 예약을 지움(내년에 또 돌지 않게)
--  · ⚠️ pg_cron이 꺼져 있으면 아래에서 켜 보고, 그래도 안 되면 NOTICE '예약 못 함'이 뜬다 →
--    대시보드 → Database → Extensions → pg_cron 켜고 이 파일을 다시 Run. (그래도 안 되면 9시에 관리자 화면에서 손으로 켜기)
--  · 확인: 맨 아래 select → jobname 'pingpong-xmas-open', schedule '0 0 14 12 *' 한 줄
--  · 예약 취소(손으로 켜고 싶을 때): select cron.unschedule('pingpong-xmas-open');

create or replace function public.pingpong__xmas_open()
returns json
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_was text := coalesce((select value from pingpong_xmas_config where key = 'advent_on'), 'false');
  v_del int := 0;
  v_sale int := 0;
begin
  -- 날짜 지키기: 12/14 09:00(한국) ~ 12/21 사이에만 (잘못 불려도 아무 일 없게)
  if now() < timestamptz '2026-12-14 09:00:00+09' or now() > timestamptz '2026-12-21 00:00:00+09' then
    return json_build_object('status', 'not_now');
  end if;
  if v_was <> 'true' then
    delete from pingpong_xmas_checkin;
    get diagnostics v_del = row_count;
  end if;
  update pingpong_items set on_sale = true where pool = 'xmas' and on_sale is distinct from true;
  get diagnostics v_sale = row_count;
  insert into pingpong_xmas_config(key, value) values ('advent_on', 'true')
    on conflict (key) do update set value = 'true';
  insert into pingpong_admin_log(admin, action, target, before, after, reason)
    values ('자동 예약(111)', 'xmas_auto_open', 'on_sale·advent_on',
            json_build_object('advent_on', v_was)::jsonb,
            json_build_object('advent_on', 'true', 'on_sale_opened', v_sale, 'checkin_cleared', v_del)::jsonb,
            '12/14 09:00 크리스마스 자동 오픈');
  -- 한 번 돌았으면 예약 지우기 (pg_cron이 없으면 그냥 넘어감)
  begin
    execute $q$select cron.unschedule('pingpong-xmas-open')$q$;
  exception when others then null;
  end;
  return json_build_object('status', 'ok', 'on_sale_opened', v_sale, 'checkin_cleared', v_del);
end $$;
revoke all on function public.pingpong__xmas_open() from public, anon, authenticated;

-- 예약 걸기 (pg_cron이 없으면 켜 보고, 그래도 없으면 NOTICE만 — 로컬 점검에서도 실패하지 않게)
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      execute 'create extension if not exists pg_cron';
    exception when others then
      raise notice '예약 못 함: pg_cron을 켤 수 없어요(%). 대시보드 → Database → Extensions → pg_cron 켜고 다시 Run', sqlerrm;
      return;
    end;
  end if;
  begin
    execute $q$select cron.unschedule('pingpong-xmas-open')$q$; -- 다시 실행할 때 겹치지 않게
  exception when others then null;
  end;
  if now() < timestamptz '2026-12-14 09:00:00+09' then
    execute $q$select cron.schedule('pingpong-xmas-open', '0 0 14 12 *', 'select public.pingpong__xmas_open()')$q$;
    raise notice '예약 완료: 12/14 09:00(한국)에 크리스마스 판매·선물 상자가 저절로 켜져요';
  else
    raise notice '이미 12/14 09:00이 지났어요 — 예약 대신 지금 바로 켜려면: select public.pingpong__xmas_open();';
  end if;
end $$;

-- 확인 (pg_cron이 있을 때만 결과가 나옴)
-- select jobname, schedule, active from cron.job where jobname = 'pingpong-xmas-open';
