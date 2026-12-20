-- 준비하시고, 스매시! — 118: 🏓 김제빵(혼자 하기) 최고 랠리 기록 규칙 넓히기 (사용자 확정 12/14)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_ai_rally → 147번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 114 다음에(114를 다시 실행하면 이것도 다시).
--
--  · 랠리 한 번 인정 최대치 1000 → 9999 (1028회 랠리가 1000으로 잘리던 것)
--  · 한 번 저장할 때 최고 기록이 오르는 폭 +100 → +500 (사용자가 실행하며 정함, 86 S-15 완화: 700 → 1000처럼 한 판에 크게 늘어도 반영)
--  · '시작 뒤 지난 시간 1.2초에 1번'(32) 시간 검사와 하루 코인 상한(107)은 그대로 → 코인은 더 나가지 않음
--  · 114의 pingpong_ai_rally를 그대로 옮기고 표시한 두 줄(-- 118)만 바꿈

create or replace function public.pingpong_ai_rally(p_token text, p_hits int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  allowed int;
  hits int;
  total int;
  got int;
  brk int := 0;
  st record;
  sb int := 0;
  brk_pct int := 50;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;        -- 32: 오늘 이미 받은 혼자 하기 코인
  raw int;         -- 32: 상한 전 이번 코인
  give int;        -- 32: 실제로 주는 코인
  fp int;          -- 49: 음식 효과 %
  fb int := 0;     -- 49: 음식 효과 코인
  bp int := pingpong__boost_pct(now());   -- 77: 🎉 이번 주 +150% (쉬는 시간 대신)
  cap int := case when bp > 0 then 2500 else 1000 end;   -- 107: 하루 1000 (이벤트 동안 2500) · 77·86: 250/625
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into pl from pingpong_players where id = pl.id for update;   -- 32: 동시에 여러 번 불러도 상한이 새지 않게
  allowed := case when pl.ai_at is null then 0
                  else floor(extract(epoch from now() - pl.ai_at) / 1.2)::int + 1 end;   -- 32: 1초 → 1.2초에 1번
  hits := least(greatest(coalesce(p_hits, 0), 0), allowed, 9999);   -- 118: 랠리 한 번 최대 9999 (86~114: 1000)
  total := pl.ai_rem + hits;
  got := total / 2;  -- 107: 2번 칠 때마다 1코인 (26: 3번)
  -- 19: 쉬는 시간 보너스 (랠리가 끝난 시각이 평일 쉬는 시간이면 이번 코인 +50%, 올림)
  -- 24: 세트 보너스 ('꿀잠' 세트 = 혼자 하기 코인 +15%, 완전 +30% / '휴가 중' = 쉬는 시간 +75%, 완전 +100%)
  select * into st from pingpong__set_of(pl.equip);
  if st.kind in ('ai', 'coin') and got > 0 then sb := (got * st.amount + 99) / 100; end if;   -- 114: 휴가 중도
  if st.kind = 'break' then brk_pct := 50 + st.amount; end if;
  if bp > 0 then brk_pct := bp; end if;   -- 77: 이벤트 동안은 쉬는 시간 +50% 대신 +150% (언제나)
  if got > 0 and (bp > 0 or pingpong__break_bonus_on(now())) then brk := (got * brk_pct + 99) / 100; end if;   -- 107: 더하기 (세트 보너스에 또 붙지 않음)
  -- 49: 🥤 에이드 +30% · 🥫 캔 +15% (쉬는 시간·세트와 더하기 · 107: 모두 got에 붙음)
  fp := pingpong__food_pct(pl.food, pl.food_until, 'ai', now(), false);
  if got > 0 and fp > 0 then fb := (got * fp + 99) / 100; end if;   -- 107: 더하기
  -- 107: 하루 1000코인까지 · 이벤트 동안 2500
  used := case when pl.ai_day = today then pl.ai_day_coins else 0 end;
  raw := got + sb + brk + fb;
  give := least(raw, greatest(cap - used, 0));
  update pingpong_players set coins = coins + give, ai_rem = total % 2, ai_at = now(),
    best_rally = least(greatest(coalesce(pl.best_rally, 0), hits), coalesce(pl.best_rally, 0) + 500), ai_day = today, ai_day_coins = used + give   -- 118: 1회 호출당 best_rally 증가 +500까지 (86: +100 · 사용자가 실행하며 300 → 500으로 정함)
    where id = pl.id returning * into pl;
  return json_build_object('status', 'ok', 'coins', give, 'bonus', case when give < raw then 0 else brk end, 'bonus_pct', brk_pct,
    'set', case when sb > 0 and give = raw then st.label else null end, 'set_coins', case when give = raw then sb else 0 end,
    'food', case when fb > 0 and give = raw then pl.food else null end, 'food_coins', case when give = raw then fb else 0 end, 'food_pct', fp,
    'day_coins', used + give, 'day_max', cap, 'capped', give < raw or used + give >= cap, 'boost', bp,
    'player', pingpong__player_json(pl));
end $$;
revoke all on function public.pingpong_ai_rally(text, int) from public;
grant execute on function public.pingpong_ai_rally(text, int) to anon, authenticated;

-- ───────── (한 번만, 사용자) 12/14 1028회 랠리 기록 고쳐 주기 ─────────
-- 위를 실행한 뒤, 닉네임을 넣고 -- 를 지워 실행. 1028보다 높으면 그대로 둠.
-- update public.pingpong_players set best_rally = 1028 where nick = '닉네임' and coalesce(best_rally, 0) < 1028;
