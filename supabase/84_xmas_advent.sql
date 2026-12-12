-- 84 🎄 연말 6단계: 트리 아래 매일 선물 상자(출석) (docs/dev/xmas.md 6단계)
-- ⚠️ 현행 아님(P-06, 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서): pingpong_xmas_gift_status → 90번 / pingpong_xmas_gift_open → 100번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 안전. 79_xmas_wishes.sql(pingpong_xmas_config 표) · 83_xmas_commute.sql 뒤에 실행.
--
-- 규칙 (12/9 사용자 확정):
--   · 한국 날짜 기준 하루 1번만 열 수 있음 (손님 불가)
--   · N번째로 열면 코인 N × 100 (1번째 100 → 10번째 1000), 모두 10번까지 (총 5,500코인)
--   · 5번째 · 10번째 특별 보상은 '나중에 정함' → pingpong_xmas_config 의 advent_reward_5 / advent_reward_10 칸
--     (null = 아직 없음. 아이템 id를 넣으면 그 아이템, 'sleigh'를 넣으면 09시 루돌프 눈썰매)
--   · 이미 가진 아이템일 때 대신 줄 보상도 '나중에 정함' → 지금은 아무것도 안 줌(already_owned 표시만)
--   · 오픈 스위치 advent_on: 기본 'false'(열기 막힘, 상태 보기만). 시험·오픈 때 맨 아래 줄로 켜기.
--
-- 표: pingpong_xmas_checkin (player_id, day_kst) — RLS 잠금
-- 함수: pingpong_xmas_gift_status(p_token) · pingpong_xmas_gift_open(p_token)

create table if not exists public.pingpong_xmas_checkin (
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  day_kst    date not null,
  n          int not null check (n between 1 and 10),
  coins      int not null default 0,
  special    text,
  opened_at  timestamptz not null default now(),
  primary key (player_id, day_kst),
  unique (player_id, n)
);
alter table public.pingpong_xmas_checkin enable row level security;
revoke all on public.pingpong_xmas_checkin from anon, authenticated;

insert into public.pingpong_xmas_config(key, value) values
  ('advent_on', 'false'),
  ('advent_reward_5', null),
  ('advent_reward_10', null)
  on conflict (key) do nothing;

-- 상태: 손님/로그인 안 해도 부를 수 있음(그땐 count 0)
create or replace function public.pingpong_xmas_gift_status(p_token text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := case when coalesce(p_token, '') <> '' then pingpong__session_player(p_token) else null end;
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_on boolean := coalesce((select value from pingpong_xmas_config where key = 'advent_on'), 'false') = 'true';
  v_days json := '[]'::json;
  v_count int := 0;
  v_today boolean := false;
begin
  if pl.id is not null then
    select count(*)::int, coalesce(bool_or(day_kst = today), false) into v_count, v_today
      from pingpong_xmas_checkin where player_id = pl.id;
    select coalesce(json_agg(json_build_object('n', n, 'day', day_kst, 'coins', coins, 'special', special) order by n), '[]'::json)
      into v_days from pingpong_xmas_checkin where player_id = pl.id;
  end if;
  return json_build_object('status', 'ok', 'on', v_on, 'count', v_count, 'opened_today', v_today,
    'days', v_days, 'max', 10, 'today', today);
end $$;

-- 열기
create or replace function public.pingpong_xmas_gift_open(p_token text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_on boolean := coalesce((select value from pingpong_xmas_config where key = 'advent_on'), 'false') = 'true';
  v_n int;
  v_coins int;
  v_cfg text;
  v_special text := null;
  v_owned boolean := false;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if not v_on then return json_build_object('status', 'closed'); end if;
  -- 같은 사람이 동시에 두 번 눌러도 한 번만 (행 잠금)
  select * into pl from pingpong_players where id = pl.id for update;
  if exists (select 1 from pingpong_xmas_checkin where player_id = pl.id and day_kst = today) then
    return json_build_object('status', 'already');
  end if;
  select count(*)::int + 1 into v_n from pingpong_xmas_checkin where player_id = pl.id;
  if v_n > 10 then return json_build_object('status', 'done'); end if;
  v_coins := v_n * 100;

  -- 5번째·10번째 특별 보상 (설정돼 있을 때만)
  if v_n in (5, 10) then
    select value into v_cfg from pingpong_xmas_config where key = 'advent_reward_' || v_n;
    if v_cfg = 'sleigh' then
      v_special := 'sleigh';
      v_owned := not pingpong__cm_grant_sleigh(pl.id);
    elsif v_cfg is not null and exists (select 1 from pingpong_items where id = v_cfg) then
      v_special := v_cfg;
      v_owned := exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = v_cfg);
      insert into pingpong_inventory(player_id, item_id) values (pl.id, v_cfg) on conflict do nothing;
    end if;
  end if;

  insert into pingpong_xmas_checkin(player_id, day_kst, n, coins, special) values (pl.id, today, v_n, v_coins, v_special);
  update pingpong_players set coins = coins + v_coins where id = pl.id returning * into pl;

  return json_build_object('status', 'ok', 'n', v_n, 'coins', v_coins,
    'special', v_special, 'already_owned', v_owned, 'player', pingpong__player_json(pl));
end $$;

revoke all on function public.pingpong_xmas_gift_status(text) from public;
revoke all on function public.pingpong_xmas_gift_open(text) from public;
grant execute on function public.pingpong_xmas_gift_status(text) to anon, authenticated;
grant execute on function public.pingpong_xmas_gift_open(text) to anon, authenticated;

-- ▼ 시험·오픈 때 켜기 (끄려면 'false')
-- update public.pingpong_xmas_config set value = 'true' where key = 'advent_on';
-- ▼ 시험이 끝나고 오픈 전에 출석 기록 지우기 (모두 처음부터)
-- delete from public.pingpong_xmas_checkin;
