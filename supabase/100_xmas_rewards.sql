-- 준비하시고, 스매시! — 100: 🎄 크리스마스 선물 정하기 + 이미 가졌으면 대신 코인 (docs/dev/xmas.md 6단계, 사용자 확정 12/12)
-- ⚠️ 현행 아님(P-06): pingpong_xmas_wish_save → 103번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 90 뒤에 실행 (79·84·90을 다시 실행하면 100도 다시).
--
--  ① 선물 (사용자 확정 12/12) — 관리자 화면 '🎄 크리스마스 설정'에서도 바꿀 수 있음
--     · 출석 5번째  = 산타 흰 수염 (acc_xmas_beard, 고급)
--     · 출석 10번째 = 산타 선물 뿌리기 (emote_xmas_santa, 전설, 감정표현)
--     · 첫 소원     = 눈 오는 밤 (bg_snow, 전설, 배경)
--  ② 이미 가진 아이템이면(크리스마스 뽑기에서 먼저 뽑은 사람) 대신 코인 — 일반 100 · 고급 300 · 전설 1,000 (눈썰매 1,000)
--     · 선물 상자: 그날 코인(N×100)에 더해 줌. 결과에 bonus(더 준 코인)
--     · 첫 소원: 결과에 reward_owned · reward_coins · player(코인 새로 고침)
--  · 나머지는 90 그대로(끝난 날 막기·금칙어·잠금). src/localServer.js도 같은 규칙.

-- 이미 가졌을 때 대신 줄 코인 (등급으로)
create or replace function public.pingpong__xmas_dup_coins(p_item text) returns int
language sql stable set search_path = public, extensions as $$
  select case (select grade from pingpong_items where id = p_item) when 'legend' then 1000 when 'rare' then 300 else 100 end;
$$;
revoke all on function public.pingpong__xmas_dup_coins(text) from public, anon, authenticated;

-- 1) 소원 저장 (90 그대로 + 이미 가졌으면 코인)
create or replace function public.pingpong_xmas_wish_save(
  p_token text,
  p_text text,
  p_ornament text default 'ball',
  p_anonymous boolean default false
) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_text text;
  v_orn text;
  v_anon boolean := coalesce(p_anonymous, false);
  v_ex pingpong_xmas_wishes;
  v_row pingpong_xmas_wishes;
  v_is_new boolean;
  v_reward_cfg text;
  v_reward text := null;
  v_owned boolean := false;   -- 100
  v_bonus int := 0;            -- 100
  v_liked boolean := false;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;   -- 90
  v_text := btrim(regexp_replace(coalesce(p_text, ''), E'[\\r\\n\\t]+', ' ', 'g'));
  if char_length(v_text) < 1 then return json_build_object('status', 'empty'); end if;
  if char_length(v_text) > 60 then return json_build_object('status', 'too_long'); end if;
  if pingpong__bad_text(v_text) then return json_build_object('status', 'bad_text'); end if;   -- 90
  v_orn := case when p_ornament in ('ball', 'star', 'cane', 'gift') then p_ornament else 'ball' end;

  -- 100: 같은 사람이 동시에 두 번 눌러도 보상(코인)은 한 번만 (행 잠금)
  select * into pl from pingpong_players where id = pl.id for update;
  select * into v_ex from pingpong_xmas_wishes where player_id = pl.id;
  v_is_new := (v_ex.id is null);

  insert into pingpong_xmas_wishes(player_id, nickname, anonymous, ornament, text)
  values (pl.id, pl.nick, v_anon, v_orn, v_text)
  on conflict (player_id) do update set
    nickname = excluded.nickname,
    anonymous = excluded.anonymous,
    ornament = excluded.ornament,
    text = excluded.text,
    updated_at = now()
  returning * into v_row;

  -- 첫 소원 보상 훅 (6단계에서 pingpong_xmas_config.wish_reward_item_id 설정 시 자동 지급)
  if not v_row.rewarded then
    select value into v_reward_cfg from pingpong_xmas_config where key = 'wish_reward_item_id';
    if v_reward_cfg is not null and exists (select 1 from pingpong_items where id = v_reward_cfg) then
      -- 100: 이미 가졌으면 대신 코인(고급 300 · 전설 1,000)
      v_owned := exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = v_reward_cfg);
      insert into pingpong_inventory(player_id, item_id) values (pl.id, v_reward_cfg) on conflict do nothing;
      if v_owned then
        v_bonus := pingpong__xmas_dup_coins(v_reward_cfg);
        update pingpong_players set coins = coins + v_bonus where id = pl.id returning * into pl;
      end if;
      update pingpong_xmas_wishes set rewarded = true where id = v_row.id;
      v_reward := v_reward_cfg;
    end if;
  end if;

  select exists (select 1 from pingpong_xmas_wish_likes where wish_id = v_row.id and player_id = pl.id) into v_liked;

  return json_build_object(
    'status', 'ok',
    'is_new', v_is_new,
    'reward', v_reward,
    'reward_owned', v_owned,     -- 100
    'reward_coins', v_bonus,     -- 100
    'player', pingpong__player_json(pl),   -- 100 (코인 표시 새로 고침)
    'wish', json_build_object(
      'id', v_row.id,
      'nick', case when v_row.anonymous then '익명의 산타' else v_row.nickname end,
      'anonymous', v_row.anonymous,
      'ornament', v_row.ornament,
      'text', v_row.text,
      'likes', v_row.likes,
      'liked', v_liked,
      'is_mine', true,
      'updated_at', v_row.updated_at
    )
  );
end $$;

-- 2) 선물 상자 열기 (90 그대로 + 이미 가졌으면 코인)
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
  v_bonus int := 0;   -- 100
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;   -- 90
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
      if v_owned then v_bonus := 1000; end if;   -- 100: 눈썰매를 이미 가졌으면 1,000코인
    elsif v_cfg is not null and exists (select 1 from pingpong_items where id = v_cfg) then
      v_special := v_cfg;
      v_owned := exists (select 1 from pingpong_inventory where player_id = pl.id and item_id = v_cfg);
      insert into pingpong_inventory(player_id, item_id) values (pl.id, v_cfg) on conflict do nothing;
      if v_owned then v_bonus := pingpong__xmas_dup_coins(v_cfg); end if;   -- 100
    end if;
  end if;

  insert into pingpong_xmas_checkin(player_id, day_kst, n, coins, special) values (pl.id, today, v_n, v_coins, v_special);
  update pingpong_players set coins = coins + v_coins + v_bonus where id = pl.id returning * into pl;

  return json_build_object('status', 'ok', 'n', v_n, 'coins', v_coins,
    'special', v_special, 'already_owned', v_owned, 'bonus', v_bonus, 'player', pingpong__player_json(pl));
end $$;

revoke all on function public.pingpong_xmas_wish_save(text, text, text, boolean) from public;
revoke all on function public.pingpong_xmas_gift_open(text) from public;
grant execute on function public.pingpong_xmas_wish_save(text, text, text, boolean) to anon, authenticated;
grant execute on function public.pingpong_xmas_gift_open(text) to anon, authenticated;

-- 3) 선물 넣기 (다시 실행해도 같은 값)
update public.pingpong_xmas_config set value = 'acc_xmas_beard'   where key = 'advent_reward_5';
update public.pingpong_xmas_config set value = 'emote_xmas_santa' where key = 'advent_reward_10';
update public.pingpong_xmas_config set value = 'bg_snow'          where key = 'wish_reward_item_id';
