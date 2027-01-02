-- 준비하시고, 스매시! — 103: 🎄 소원 여러 개 달기 + 관리자 소원 관리 (docs/dev/xmas.md 2단계, 사용자 확정 12/13)
-- ⚠️ 현행 아님(P-06): pingpong_admin_wishes → 109번 / pingpong_xmas_wish_save·pingpong_xmas_wishes_list → 197번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 100 뒤에.
--
--  · 한 사람 소원 1개(고치기) → **여러 개 달기**. 한국 날짜 하루 'wish_daily_max'개(기본 5) · 한 번 달고 30초 뒤에 다음
--      pingpong_xmas_wish_save(같은 모양) → ok | limit(max) | wait(wait 초) | empty | too_long | bad_text | ended | no_session
--      ⚠️ 이제 늘 '새 소원'. 쓴 사람은 고칠 수 없음 (관리자만). 첫 소원 선물(wish_reward_item_id)은 그대로 '처음 한 번'
--  · 소원 목록: 예전 칸(mine = 내 가장 최근 소원) 그대로 + my_today · my_max · my_wait · my_hidden(내 소원 중 숨겨진 것 수) · my_count
--  · 관리자(토큰, 이유 2자 이상, 변경 기록에 남음):
--      pingpong_admin_wishes(p_token, p_q, p_hidden_only, p_limit) — 숨긴 것까지 모두 (닉네임·글 검색)
--      pingpong_admin_wish_edit(p_token, p_id, p_text, p_reason) — 글 고치기 (1~60자)
--      pingpong_admin_wish_hide(p_token, p_id, p_hidden, p_reason) — 숨기기 / 되살리기(신고 기록도 지움)
--      pingpong_admin_wish_delete(p_token, p_id, p_reason) — 지우기 (공감·신고도 같이 지워짐)
--  · ⚠️ test와 main은 같은 DB: 실행 뒤 main 화면(옛 '소원 고치기')에서 저장하면 고쳐지지 않고 새 소원이 하나 더 달림

-- 1) 한 사람 1개 제한(player_id unique) 풀기
do $$
declare c text;
begin
  for c in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.pingpong_xmas_wishes'::regclass and con.contype = 'u'
      and con.conkey = array[(select attnum from pg_attribute where attrelid = 'public.pingpong_xmas_wishes'::regclass and attname = 'player_id')]::smallint[]
  loop
    execute format('alter table public.pingpong_xmas_wishes drop constraint %I', c);
  end loop;
end $$;
create index if not exists pingpong_xmas_wishes_player on public.pingpong_xmas_wishes(player_id, created_at desc);
insert into public.pingpong_xmas_config(key, value) values ('wish_daily_max', '5') on conflict (key) do nothing;

-- 하루 최대 개수 (설정값, 1~50)
create or replace function public.pingpong__wish_daily_max() returns int
language sql stable security definer set search_path = public, extensions as $$
  select least(50, greatest(1, coalesce(nullif(regexp_replace(coalesce((select value from pingpong_xmas_config where key = 'wish_daily_max'), ''), '\D', '', 'g'), '')::int, 5)));
$$;
revoke all on function public.pingpong__wish_daily_max() from public, anon, authenticated;

-- 2) 소원 달기 (100 그대로의 검사·선물 + 늘 새 줄 + 하루 개수·30초)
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
  v_row pingpong_xmas_wishes;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_max int := pingpong__wish_daily_max();
  v_n int;
  v_last timestamptz;
  v_reward_cfg text;
  v_reward text := null;
  v_owned boolean := false;
  v_bonus int := 0;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if pingpong__xmas_ended() then return json_build_object('status', 'ended'); end if;
  v_text := btrim(regexp_replace(coalesce(p_text, ''), E'[\\r\\n\\t]+', ' ', 'g'));
  if char_length(v_text) < 1 then return json_build_object('status', 'empty'); end if;
  if char_length(v_text) > 60 then return json_build_object('status', 'too_long'); end if;
  if pingpong__bad_text(v_text) then return json_build_object('status', 'bad_text'); end if;
  v_orn := case when p_ornament in ('ball', 'star', 'cane', 'gift') then p_ornament else 'ball' end;

  -- 같은 사람이 동시에 여러 번 눌러도 개수·선물은 한 번씩 (행 잠금)
  select * into pl from pingpong_players where id = pl.id for update;
  select count(*)::int, max(created_at) into v_n, v_last from pingpong_xmas_wishes
    where player_id = pl.id and (created_at at time zone 'Asia/Seoul')::date = v_today;
  if v_n >= v_max then return json_build_object('status', 'limit', 'max', v_max, 'today', v_n); end if;
  select max(created_at) into v_last from pingpong_xmas_wishes where player_id = pl.id;
  if v_last is not null and v_last > now() - interval '30 seconds' then
    return json_build_object('status', 'wait', 'wait', ceil(extract(epoch from v_last + interval '30 seconds' - now()))::int);
  end if;

  insert into pingpong_xmas_wishes(player_id, nickname, anonymous, ornament, text)
  values (pl.id, pl.nick, v_anon, v_orn, v_text)
  returning * into v_row;

  -- 첫 소원 선물: 내 소원 중 선물 받은 것이 하나도 없을 때만
  if not exists (select 1 from pingpong_xmas_wishes where player_id = pl.id and rewarded) then
    select value into v_reward_cfg from pingpong_xmas_config where key = 'wish_reward_item_id';
    if v_reward_cfg is not null and exists (select 1 from pingpong_items where id = v_reward_cfg) then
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

  return json_build_object(
    'status', 'ok',
    'is_new', true,
    'reward', v_reward,
    'reward_owned', v_owned,
    'reward_coins', v_bonus,
    'today', v_n + 1,
    'max', v_max,
    'player', pingpong__player_json(pl),
    'wish', json_build_object(
      'id', v_row.id,
      'nick', case when v_row.anonymous then '익명의 산타' else v_row.nickname end,
      'anonymous', v_row.anonymous,
      'ornament', v_row.ornament,
      'text', v_row.text,
      'likes', 0,
      'liked', false,
      'is_mine', true,
      'updated_at', v_row.updated_at
    )
  );
end $$;
revoke all on function public.pingpong_xmas_wish_save(text, text, text, boolean) from public;
grant execute on function public.pingpong_xmas_wish_save(text, text, text, boolean) to anon, authenticated;

-- 3) 소원 목록 (91 그대로 + 내 하루 개수·기다릴 초·숨겨진 내 소원 수)
create or replace function public.pingpong_xmas_wishes_list(p_token text default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := case when coalesce(p_token, '') <> '' then pingpong__session_player(p_token) else null end;
  v_list json;
  v_mine json;
  v_today int := 0;
  v_count int := 0;
  v_hidden int := 0;
  v_wait int := 0;
  v_last timestamptz;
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
      (pl.id is not null and exists (
        select 1 from pingpong_xmas_wish_reports r where r.wish_id = w.id and r.player_id = pl.id
      )) as reported,
      w.updated_at
    from pingpong_xmas_wishes w
    where not w.hidden
      and not pingpong__bad_text(w.text)
      and (w.anonymous or not pingpong__bad_nick(w.nickname))
    order by w.created_at desc
    limit 300
  ) t;

  if pl.id is not null then
    select row_to_json(m) into v_mine
    from (
      select id, ornament, text, anonymous, likes, hidden, updated_at
      from pingpong_xmas_wishes where player_id = pl.id order by created_at desc limit 1
    ) m;
    select count(*)::int, count(*) filter (where hidden)::int, max(created_at)
      into v_count, v_hidden, v_last from pingpong_xmas_wishes where player_id = pl.id;
    select count(*)::int into v_today from pingpong_xmas_wishes
      where player_id = pl.id and (created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date;
    if v_last is not null and v_last > now() - interval '30 seconds' then
      v_wait := ceil(extract(epoch from v_last + interval '30 seconds' - now()))::int;
    end if;
  end if;

  return json_build_object('status', 'ok', 'wishes', v_list, 'mine', v_mine, 'ended', pingpong__xmas_ended(),
    'my_today', v_today, 'my_max', pingpong__wish_daily_max(), 'my_wait', v_wait, 'my_hidden', v_hidden, 'my_count', v_count);
end $$;
revoke all on function public.pingpong_xmas_wishes_list(text) from public;
grant execute on function public.pingpong_xmas_wishes_list(text) to anon, authenticated;

-- 4) 관리자: 소원 목록 (숨긴 것까지, 진짜 닉네임)
create or replace function public.pingpong_admin_wishes(p_token text, p_q text, p_hidden_only boolean, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); q text := btrim(coalesce(p_q, '')); v json;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  select coalesce(json_agg(row_to_json(t)), '[]'::json) into v from (
    select w.id, w.player_id, w.nickname as nick, w.anonymous, w.ornament, w.text, w.likes, w.reports, w.hidden, w.created_at, w.updated_at
    from pingpong_xmas_wishes w
    where (not coalesce(p_hidden_only, false) or w.hidden)
      and (q = '' or w.nickname ilike '%' || q || '%' or w.text ilike '%' || q || '%')
    order by w.created_at desc
    limit least(500, greatest(1, coalesce(p_limit, 200)))
  ) t;
  return json_build_object('status', 'ok', 'rows', v,
    'total', (select count(*) from pingpong_xmas_wishes), 'hidden', (select count(*) from pingpong_xmas_wishes where hidden));
end $$;

-- 5) 관리자: 글 고치기
create or replace function public.pingpong_admin_wish_edit(p_token text, p_id uuid, p_text text, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); w pingpong_xmas_wishes; t text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  t := btrim(regexp_replace(coalesce(p_text, ''), E'[\\r\\n\\t]+', ' ', 'g'));
  if char_length(t) < 1 or char_length(t) > 60 then return json_build_object('status', 'bad'); end if;
  select * into w from pingpong_xmas_wishes where id = p_id for update;
  if w.id is null then return json_build_object('status', 'not_found'); end if;
  update pingpong_xmas_wishes set text = t where id = w.id;
  perform pingpong__admin_write(a.name, 'wish_edit', w.nickname, jsonb_build_object('wish', w.id, 'text', w.text), jsonb_build_object('wish', w.id, 'text', t), p_reason);
  return json_build_object('status', 'ok');
end $$;

-- 6) 관리자: 숨기기 / 되살리기 (되살리면 신고 기록도 지워서 처음부터 다시 셈)
create or replace function public.pingpong_admin_wish_hide(p_token text, p_id uuid, p_hidden boolean, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); w pingpong_xmas_wishes; h boolean := coalesce(p_hidden, true);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into w from pingpong_xmas_wishes where id = p_id for update;
  if w.id is null then return json_build_object('status', 'not_found'); end if;
  if h then
    update pingpong_xmas_wishes set hidden = true where id = w.id;
  else
    delete from pingpong_xmas_wish_reports where wish_id = w.id;
    update pingpong_xmas_wishes set hidden = false, reports = 0 where id = w.id;
  end if;
  perform pingpong__admin_write(a.name, 'wish_hide', w.nickname, jsonb_build_object('wish', w.id, 'hidden', w.hidden, 'text', w.text), jsonb_build_object('wish', w.id, 'hidden', h), p_reason);
  return json_build_object('status', 'ok');
end $$;

-- 7) 관리자: 지우기 (되돌릴 수 없음 — 글은 변경 기록에 남음)
create or replace function public.pingpong_admin_wish_delete(p_token text, p_id uuid, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); w pingpong_xmas_wishes;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into w from pingpong_xmas_wishes where id = p_id for update;
  if w.id is null then return json_build_object('status', 'not_found'); end if;
  delete from pingpong_xmas_wishes where id = w.id;
  perform pingpong__admin_write(a.name, 'wish_delete', w.nickname, jsonb_build_object('wish', w.id, 'text', w.text, 'anonymous', w.anonymous, 'likes', w.likes), null, p_reason);
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'pingpong_admin_wishes(text, text, boolean, int)', 'pingpong_admin_wish_edit(text, uuid, text, text)',
    'pingpong_admin_wish_hide(text, uuid, boolean, text)', 'pingpong_admin_wish_delete(text, uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

-- 확인 (결과: 0 · 5 · t 이면 정상 — 한 사람 1개 제한이 풀렸고, 하루 5개, 관리자 함수가 있음)
select
  (select count(*) from pg_constraint con where con.conrelid = 'public.pingpong_xmas_wishes'::regclass and con.contype = 'u') as unique_left,
  public.pingpong__wish_daily_max() as daily_max,
  exists (select 1 from pg_proc where proname = 'pingpong_admin_wish_edit') as admin_ok;
