-- 준비하시고, 스매시! — 169: 🎄 크리스마스를 1/1 0시(한국)에 서버도 저절로 닫기 (사용자 요청 12/27)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 12/31 밤 12시 전에 한 번. 여러 번 실행해도 안전합니다.
--  · 화면은 src/xmas/flag.js가 1/1 0시에 저절로 꺼짐. 하지만 그 전에 켜 둔 화면에선 계속 살 수 있으므로 서버도 같은 시각에 닫음:
--      ① 크리스마스 판매 on_sale 끄기 (뽑기·코인 구매·한정 물고기·잡동사니·루돌프) — 이미 가진 것은 그대로
--      ② 매일 선물 상자 advent_on 끄기 (출석 기록 pingpong_xmas_checkin은 지우지 않음)
--      ③ 마지막 날 xmas_end = 2026-12-31 (비어 있을 때만, 지금 바로 넣음 → 다음 날 0시부터 소원 달기·연말 미션도 저절로 끝)
--  · 예약 = pg_cron (UTC 12/31 15:00 = 한국 1/1 0:00). 한 번 돌면 스스로 예약을 지움. 그 시각 전에 불려도 아무 일 없음
--  · 맨 아래 결과: 'ok 169 예약됨'이면 끝. '예약 못 함'이면 1/1에 관리자 화면에서 손으로 끄거나 → select public.pingpong__xmas_close();
--  · 예약 취소: select cron.unschedule('pingpong-xmas-close');

insert into public.pingpong_xmas_config(key, value) values ('xmas_end', '2026-12-31')
  on conflict (key) do update set value = '2026-12-31' where coalesce(pingpong_xmas_config.value, '') = '';

create or replace function public.pingpong__xmas_close(p_now timestamptz default now()) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_was text := coalesce((select value from pingpong_xmas_config where key = 'advent_on'), 'false');
  v_sale int := 0;
begin
  if p_now < timestamptz '2027-01-01 00:00:00+09' then return json_build_object('status', 'not_now'); end if;
  update pingpong_items set on_sale = false where pool = 'xmas' and on_sale;
  get diagnostics v_sale = row_count;
  insert into pingpong_xmas_config(key, value) values ('advent_on', 'false') on conflict (key) do update set value = 'false';
  insert into pingpong_admin_log(admin, action, target, before, after, reason)
    values ('자동 예약(169)', 'xmas_auto_close', 'on_sale·advent_on',
            json_build_object('advent_on', v_was)::jsonb,
            json_build_object('advent_on', 'false', 'on_sale_closed', v_sale)::jsonb, '1/1 0시 크리스마스 자동 닫기');
  begin
    execute $q$select cron.unschedule('pingpong-xmas-close')$q$;
  exception when others then null;
  end;
  return json_build_object('status', 'ok', 'on_sale_closed', v_sale);
end $$;
revoke all on function public.pingpong__xmas_close(timestamptz) from public, anon, authenticated;

do $$
declare v text := '예약 못 함 (Database → Extensions → pg_cron 켜고 다시 Run)';
begin
  begin
    execute 'create extension if not exists pg_cron';
  exception when others then null;
  end;
  begin
    execute $q$select cron.unschedule('pingpong-xmas-close')$q$; -- 다시 실행할 때 겹치지 않게
  exception when others then null;
  end;
  begin
    if now() < timestamptz '2027-01-01 00:00:00+09' then
      execute $q$select cron.schedule('pingpong-xmas-close', '0 15 31 12 *', 'select public.pingpong__xmas_close()')$q$;
      v := '예약됨 (1/1 0시에 저절로 닫힘)';
    else
      v := '이미 1/1이 지남 → select public.pingpong__xmas_close(); 를 실행';
    end if;
  exception when others then null;
  end;
  perform set_config('pingpong.r169', v, false);
end $$;

select 'ok 169 ' || current_setting('pingpong.r169', true) as done;
