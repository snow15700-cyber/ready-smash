-- 준비하시고, 스매시! — 182: 🚗 09시 순위 이름은 닉네임만 (docs/dev/commute/endless.md 3-9, 사용자 확정 12/29)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 177~181 뒤, 새 09시가 main에 올라간 뒤에 실행 (먼저 하면 옛 화면의 이름 등록 단추가 안 됨).
--
--  · 순위·기록·코인·차·업적은 하나도 안 지움 (12/29 사용자: 기존 기록은 초기화하지 않기)
--  · 명예의 전당에 이름을 따로 적던 함수 둘(pingpong_commute_fame_join · _rename)을 없앰 → 순위 이름은 늘 탁구 계정 닉네임
--  · 예전에 따로 적어 둔 이름은 지금 닉네임으로 맞춤. 여러 번 실행해도 괜찮다

drop function if exists public.pingpong_commute_fame_join(text, text, text);
drop function if exists public.pingpong_commute_fame_rename(text, text, text);
update public.pingpong_commute_fame f set fame_name = left(p.nick, 10), rename_until = null
  from public.pingpong_players p where p.id = f.player_id and (f.fame_name <> left(p.nick, 10) or f.rename_until is not null);

select 'ok 182' as done;
