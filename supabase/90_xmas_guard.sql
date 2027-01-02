-- 준비하시고, 스매시! — 90: 🎄 소원 금칙어 + 크리스마스 끝나는 날 (docs/public-launch/HANDOVER.md L-12 일부 · L-13)
-- ⚠️ 현행 아님(P-06): pingpong_xmas_gift_open → 100번 / pingpong_xmas_wishes_list·pingpong_xmas_wish_save·pingpong_xmas_wish_like → 197번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 79·84 뒤에 실행 (79·84를 다시 실행하면 90도 다시).
--
-- ① 소원 금칙어 (L-12 중 '금칙어'만. 신고·숨기기는 D-13 결정 뒤)
--   · 소원 저장 때 욕설이 있으면 status 'bad_text' (저장 안 함)
--   · 이미 달린 소원도 목록에서 빠짐: 글에 욕설이 있거나, 실명 소원인데 닉네임이 금칙어(86 이전 가입)인 것 (내 소원 칸 'mine'에는 그대로 보여서 고칠 수 있음)
--   · 문장용 목록은 닉네임 목록보다 좁다: '보지 마'·'자지 않고'·'새끼 고양이'·'관리자님 감사' 같은 보통 문장이 막히지 않게
--     (띄어쓰기·숫자·기호를 지우고 찾으므로 '시 발' 같은 우회도 잡힘)
-- ② 크리스마스 끝나는 날 (L-13)
--   · pingpong_xmas_config 'xmas_end' = 마지막 날(한국 날짜, 예: '2026-12-31'). 그날 밤 12시가 지나면 끝.
--     비어 있으면(null, 기본) 끝나는 날 없음 = 지금과 똑같음 → 날짜는 사용자가 정한 뒤 맨 아래 줄로 넣기 (D-02)
--   · 끝난 뒤: 소원 달기·고치기·공감 → 'ended' · 선물 상자 열기 → 'ended' (상태 보기에는 ended=true, on=false)
--     소원 목록 보기는 그대로 됨(추억 보기). 브라우저 ?xmas=1로 열어도 서버가 막음
--   · 뽑기·한정 물고기·루돌프는 원래대로 81 on_sale 줄로 닫는다 (sql-to-run.md '연말 오픈·종료' 참고)

insert into public.pingpong_xmas_config(key, value) values ('xmas_end', null) on conflict (key) do nothing;

-- 문장 금칙어 (소원 등 긴 글용). 바꾸면 src/localServer.js BAD_TEXT도 같이
create or replace function public.pingpong__bad_text(p text) returns boolean
language plpgsql immutable as $$
declare flat text;
begin
  flat := regexp_replace(lower(coalesce(p, '')), '[\s_.,!?~\-0-9]', '', 'g');
  return exists (select 1 from unnest(array['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새끼', '미친놈', '미친년', '지랄',
                                        '섹스', 'fuck', 'shit', 'bitch']) w where position(w in flat) > 0);
end $$;
revoke all on function public.pingpong__bad_text(text) from public, anon, authenticated;

-- 크리스마스가 끝났는지 (xmas_end가 비었거나 이상한 값이면 false = 안 끝남)
create or replace function public.pingpong__xmas_ended() returns boolean
language plpgsql stable security definer set search_path = public, extensions as $$
declare v text := (select value from pingpong_xmas_config where key = 'xmas_end');
begin
  if v is null or v !~ '^\d{4}-\d{2}-\d{2}$' then return false; end if;
  return (now() at time zone 'Asia/Seoul')::date > v::date;
end $$;
revoke all on function public.pingpong__xmas_ended() from public, anon, authenticated;

-- 1) 소원 목록 (79 그대로 + 금칙어 소원 빼기 + ended 알림)
create or replace function public.pingpong_xmas_wishes_list(p_token text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := case when coalesce(p_token, '') <> '' then pingpong__session_player(p_token) else null end;
  v_list json;
  v_mine json;
begin
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into v_list
  from (
    select
      w.id,
      case when w.anonymous then '익명의 산타' else w.nickname end as nick,
      w.anonymous,
      w.ornament,
      w.text,
      w.likes,
      (pl.id is not null and exists (
        select 1 from pingpong_xmas_wish_likes l where l.wish_id = w.id and l.player_id = pl.id
      )) as liked,
      (pl.id is not null and w.player_id = pl.id) as is_mine,
      w.updated_at
    from pingpong_xmas_wishes w
    where not pingpong__bad_text(w.text)   -- 90: 욕설 소원은 목록에서 뺌
      and (w.anonymous or not pingpong__bad_nick(w.nickname))   -- 90: 금칙어 닉네임 실명 소원도 뺌
    order by w.updated_at desc
    limit 200
  ) t;

  if pl.id is not null then
    select row_to_json(m) into v_mine
    from (
      select id, ornament, text, anonymous, likes, updated_at
      from pingpong_xmas_wishes
      where player_id = pl.id
    ) m;
  end if;

  return json_build_object('status', 'ok', 'wishes', v_list, 'mine', v_mine, 'ended', pingpong__xmas_ended());
end $$;

-- 2) 내 소원 달기 / 수정 (79 그대로 + 끝난 뒤 막기 + 금칙어)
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
  v_liked boolean := false;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;   -- 90
  v_text := btrim(regexp_replace(coalesce(p_text, ''), E'[\\r\\n\\t]+', ' ', 'g'));
  if char_length(v_text) < 1 then return json_build_object('status', 'empty'); end if;
  if char_length(v_text) > 60 then return json_build_object('status', 'too_long'); end if;
  if pingpong__bad_text(v_text) then return json_build_object('status', 'bad_text'); end if;   -- 90
  v_orn := case when p_ornament in ('ball', 'star', 'cane', 'gift') then p_ornament else 'ball' end;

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
      insert into pingpong_inventory(player_id, item_id) values (pl.id, v_reward_cfg) on conflict do nothing;
      update pingpong_xmas_wishes set rewarded = true where id = v_row.id;
      v_reward := v_reward_cfg;
    end if;
  end if;

  select exists (select 1 from pingpong_xmas_wish_likes where wish_id = v_row.id and player_id = pl.id) into v_liked;

  return json_build_object(
    'status', 'ok',
    'is_new', v_is_new,
    'reward', v_reward,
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

-- 3) 소원 공감 (79 그대로 + 끝난 뒤 막기)
create or replace function public.pingpong_xmas_wish_like(p_token text, p_wish_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  v_liked boolean;
  v_likes int;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;   -- 90
  if p_wish_id is null or not exists (select 1 from pingpong_xmas_wishes where id = p_wish_id) then
    return json_build_object('status', 'not_found');
  end if;

  if exists (select 1 from pingpong_xmas_wish_likes where wish_id = p_wish_id and player_id = pl.id) then
    delete from pingpong_xmas_wish_likes where wish_id = p_wish_id and player_id = pl.id;
    v_liked := false;
  else
    insert into pingpong_xmas_wish_likes(wish_id, player_id) values (p_wish_id, pl.id) on conflict do nothing;
    v_liked := true;
  end if;

  select count(*)::int into v_likes from pingpong_xmas_wish_likes where wish_id = p_wish_id;
  update pingpong_xmas_wishes set likes = v_likes where id = p_wish_id;

  return json_build_object('status', 'ok', 'wish_id', p_wish_id, 'liked', v_liked, 'likes', v_likes);
end $$;

-- 4) 선물 상자 상태 (84 그대로 + 끝나면 on=false, ended=true)
create or replace function public.pingpong_xmas_gift_status(p_token text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := case when coalesce(p_token, '') <> '' then pingpong__session_player(p_token) else null end;
  today date := (now() at time zone 'Asia/Seoul')::date;
  v_ended boolean := pingpong__xmas_ended();   -- 90
  v_on boolean := coalesce((select value from pingpong_xmas_config where key = 'advent_on'), 'false') = 'true' and not pingpong__xmas_ended();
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
  return json_build_object('status', 'ok', 'on', v_on, 'ended', v_ended, 'count', v_count, 'opened_today', v_today,
    'days', v_days, 'max', 10, 'today', today);
end $$;

-- 5) 선물 상자 열기 (84 그대로 + 끝난 뒤 막기)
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

revoke all on function public.pingpong_xmas_wishes_list(text) from public;
revoke all on function public.pingpong_xmas_wish_save(text, text, text, boolean) from public;
revoke all on function public.pingpong_xmas_wish_like(text, uuid) from public;
revoke all on function public.pingpong_xmas_gift_status(text) from public;
revoke all on function public.pingpong_xmas_gift_open(text) from public;
grant execute on function public.pingpong_xmas_wishes_list(text) to anon, authenticated;
grant execute on function public.pingpong_xmas_wish_save(text, text, text, boolean) to anon, authenticated;
grant execute on function public.pingpong_xmas_wish_like(text, uuid) to anon, authenticated;
grant execute on function public.pingpong_xmas_gift_status(text) to anon, authenticated;
grant execute on function public.pingpong_xmas_gift_open(text) to anon, authenticated;

-- ───────── 끝나는 날 넣기 (사용자가 날짜를 정한 뒤, 이 줄의 '--'를 지우고 날짜를 바꿔 실행) ─────────
-- update public.pingpong_xmas_config set value = '2026-12-31' where key = 'xmas_end';   -- 마지막 날(한국). 그다음 날 0시부터 끝
-- 끝나는 날을 없애려면:  update public.pingpong_xmas_config set value = null where key = 'xmas_end';
