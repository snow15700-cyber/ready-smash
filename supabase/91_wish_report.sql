-- 준비하시고, 스매시! — 91: 🚩 소원 신고 → 3명이 신고하면 저절로 숨김 (docs/public-launch/HANDOVER.md L-12 · D-13 ㉯ 사용자 결정 12/10)
-- ⚠️ 현행 아님(P-06): pingpong_xmas_wishes_list → 109번 (고칠 땐 그 번호 파일을)
-- Supabase 대시보드 → SQL Editor에 붙여 넣고 Run. 여러 번 실행해도 괜찮다. 90 뒤에 실행 (90을 다시 실행하면 91도 다시 — 소원 목록 함수를 90이 덮음).
--  · pingpong_xmas_wish_report(p_token, p_wish_id): 로그인한 사람만, 내 소원은 신고 못 함, 한 사람이 한 소원에 1번
--      → ok(hidden: 이번 신고로 숨겨졌는지 포함 현재 상태) | already | own | not_found | no_session
--  · 서로 다른 사람 신고 수가 'wish_hide_reports'(pingpong_xmas_config, 기본 3) 이상이면 hidden = true → 목록에서 빠짐
--  · 숨겨진 소원은 고쳐도 계속 숨김(신고를 피해 고쳐 쓰기 막기). 쓴 사람의 '내 소원' 칸에는 hidden: true로 보임 (화면이 '신고가 많아 숨겨졌어요' 안내)
--  · 운영자가 되살리기·지우기: 맨 아래 참고 SQL
--  · 끝나는 날(90 xmas_end) 뒤에도 신고는 됨 (소원 보기는 계속 되므로)

alter table public.pingpong_xmas_wishes add column if not exists hidden boolean not null default false;
alter table public.pingpong_xmas_wishes add column if not exists reports int not null default 0;

create table if not exists public.pingpong_xmas_wish_reports (
  wish_id    uuid not null references public.pingpong_xmas_wishes(id) on delete cascade,
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wish_id, player_id)
);
alter table public.pingpong_xmas_wish_reports enable row level security;
revoke all on public.pingpong_xmas_wish_reports from anon, authenticated;

insert into public.pingpong_xmas_config(key, value) values ('wish_hide_reports', '3') on conflict (key) do nothing;

-- 신고하기
create or replace function public.pingpong_xmas_wish_report(p_token text, p_wish_id uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  w pingpong_xmas_wishes;
  v_n int;
  v_max int := coalesce(nullif(regexp_replace(coalesce((select value from pingpong_xmas_config where key = 'wish_hide_reports'), ''), '\D', '', 'g'), '')::int, 3);
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into w from pingpong_xmas_wishes where id = p_wish_id for update;
  if w.id is null then return json_build_object('status', 'not_found'); end if;
  if w.player_id = pl.id then return json_build_object('status', 'own'); end if;
  insert into pingpong_xmas_wish_reports(wish_id, player_id) values (w.id, pl.id) on conflict do nothing;
  if not found then return json_build_object('status', 'already', 'hidden', w.hidden); end if;
  select count(*)::int into v_n from pingpong_xmas_wish_reports where wish_id = w.id;
  update pingpong_xmas_wishes set reports = v_n, hidden = hidden or v_n >= greatest(v_max, 1)
    where id = w.id returning * into w;
  return json_build_object('status', 'ok', 'wish_id', w.id, 'hidden', w.hidden);
end $$;
revoke all on function public.pingpong_xmas_wish_report(text, uuid) from public;
grant execute on function public.pingpong_xmas_wish_report(text, uuid) to anon, authenticated;

-- 소원 목록 (90 그대로 + 숨긴 소원 빼기 + 내가 신고했는지 reported + 내 소원 hidden)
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
      (pl.id is not null and exists (
        select 1 from pingpong_xmas_wish_reports r where r.wish_id = w.id and r.player_id = pl.id
      )) as reported,   -- 91
      w.updated_at
    from pingpong_xmas_wishes w
    where not w.hidden   -- 91: 신고로 숨긴 소원은 뺌
      and not pingpong__bad_text(w.text)   -- 90: 욕설 소원은 목록에서 뺌
      and (w.anonymous or not pingpong__bad_nick(w.nickname))   -- 90: 금칙어 닉네임 실명 소원도 뺌
    order by w.updated_at desc
    limit 200
  ) t;

  if pl.id is not null then
    select row_to_json(m) into v_mine
    from (
      select id, ornament, text, anonymous, likes, hidden, updated_at   -- 91: hidden
      from pingpong_xmas_wishes
      where player_id = pl.id
    ) m;
  end if;

  return json_build_object('status', 'ok', 'wishes', v_list, 'mine', v_mine, 'ended', pingpong__xmas_ended());
end $$;
revoke all on function public.pingpong_xmas_wishes_list(text) from public;
grant execute on function public.pingpong_xmas_wishes_list(text) to anon, authenticated;

-- ───────── 운영자 참고 SQL (필요할 때 '--'를 지우고 실행) ─────────
-- 숨겨진 소원 보기:
-- select id, nickname, anonymous, text, reports, updated_at from public.pingpong_xmas_wishes where hidden order by updated_at desc;
-- 잘못 숨겨진 소원 되살리기 (신고 기록도 지워서 처음부터 다시 셈):
-- delete from public.pingpong_xmas_wish_reports where wish_id = '여기에-소원-id'; update public.pingpong_xmas_wishes set hidden = false, reports = 0 where id = '여기에-소원-id';
-- 소원 아예 지우기:
-- delete from public.pingpong_xmas_wishes where id = '여기에-소원-id';
-- 숨기는 기준 바꾸기 (예: 5명):
-- update public.pingpong_xmas_config set value = '5' where key = 'wish_hide_reports';
