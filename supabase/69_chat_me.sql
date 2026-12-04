-- 69 💬 채팅 숫자 문구(plaza/basics.md 2-2, 사용자 12/4): '오늘 O승 O패예요' · '오늘 O마리 잡았어요' · "최고 기록 '참돔' Ocm예요" · '출근길 무한모드 O초 깨 보세요'
-- 광장에 들어올 때·내 경기가 끝났을 때만 한 번 부름(실시간 메시지는 늘지 않음). 읽기만 하는 함수 하나.
-- 결과 { status, w, l (오늘 한국 날짜, 결과를 낸 판), fish_n (오늘 잡은 수), fish: { id, cm } | null (가장 긴 물고기), eb: { morning, evening, night } (무한모드 최고 초) }
-- 여러 번 실행해도 됨. 언제든(28·51·53·64 뒤).
create or replace function public.pingpong_chat_me(p_token text) returns json
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
  since timestamptz := ((now() at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul';
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  return json_build_object('status', 'ok',
    'w', (select count(*) from pingpong_match_players x where x.player_id = pl.id and x.reported_at >= since and x.won),
    'l', (select count(*) from pingpong_match_players x where x.player_id = pl.id and x.reported_at >= since and not x.won),
    'fish_n', case when pl.fish_day = today then coalesce(pl.fish_day_n, 0) else 0 end,
    'fish', (select json_build_object('id', d.fish_id, 'cm', d.best) from pingpong_fish_dex d join pingpong_fish f on f.id = d.fish_id
              where d.player_id = pl.id and f.kind = 'fish' and d.best > 0 order by d.best desc, d.best_at limit 1),
    'eb', coalesce((select s.eb from pingpong_commute_save s where s.player_id = pl.id), '{}'::jsonb));
end $$;
revoke all on function public.pingpong_chat_me(text) from public;
grant execute on function public.pingpong_chat_me(text) to anon, authenticated;
