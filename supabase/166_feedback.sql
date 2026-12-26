-- 📮 166 건의·버그 제보 (docs/dev/feedback.md) — Supabase SQL Editor에서 실행 (여러 번 해도 됨). 95(관리자·신고) 뒤에.
--
-- 무엇:
--  · 새 표 pingpong_feedbacks: 게임 메뉴 '건의·버그 제보'로 보낸 글 (RLS 잠금, 함수로만 드나듦)
--  · 게임(회원 토큰): pingpong_feedback(p_token, p_kind, p_text, p_info)
--      kind 'bug' 버그 · 'idea' 건의 · 'etc' 기타 · 글 2~500자 · 하루 10개 · 같은 글은 하루 한 번
--      p_info = 기기 정보·최근 오류(버그일 때 본인이 켜 둔 경우만). 브라우저가 보낸 것이라 참고용이고, 너무 크면 버림
--  · 관리자(관리자 토큰): pingpong_admin_feedbacks(p_token, p_open_only, p_limit) · pingpong_admin_feedback_done(p_token, p_id, p_reason)
-- 기존 표·함수·코인은 안 건드림. 계정을 지우면 그 사람이 보낸 글도 같이 지워짐.

create table if not exists public.pingpong_feedbacks (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  day_kst    date not null default ((now() at time zone 'Asia/Seoul')::date),
  player_id  uuid not null references public.pingpong_players(id) on delete cascade,
  kind       text not null check (kind in ('bug', 'idea', 'etc')),
  text       text not null,
  info       jsonb,
  status     text not null default 'open' check (status in ('open', 'done')),
  done_by    text,
  done_at    timestamptz,
  note       text
);
create index if not exists pingpong_feedbacks_open on public.pingpong_feedbacks(status, id desc);
create index if not exists pingpong_feedbacks_player on public.pingpong_feedbacks(player_id, day_kst);
alter table public.pingpong_feedbacks enable row level security;
revoke all on public.pingpong_feedbacks from anon, authenticated;
revoke all on sequence public.pingpong_feedbacks_id_seq from anon, authenticated;

-- ───────── 1. 보내기 (게임) ─────────
create or replace function public.pingpong_feedback(p_token text, p_kind text, p_text text, p_info jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  pl pingpong_players := pingpong__session_player(p_token);
  t text := btrim(coalesce(p_text, ''), E' \t\r\n');
  today date := (now() at time zone 'Asia/Seoul')::date;
  inf jsonb := null;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if coalesce(p_kind, '') not in ('bug', 'idea', 'etc') or char_length(t) < 2 or char_length(t) > 500 then
    return json_build_object('status', 'bad');
  end if;
  perform 1 from pingpong_players where id = pl.id for update;   -- 한꺼번에 여러 번 보내도 하루 10개를 넘지 않게
  if exists (select 1 from pingpong_feedbacks where player_id = pl.id and day_kst = today and text = t) then
    return json_build_object('status', 'already');
  end if;
  if (select count(*) from pingpong_feedbacks where player_id = pl.id and day_kst = today) >= 10 then
    return json_build_object('status', 'too_many');
  end if;
  if jsonb_typeof(p_info) = 'object' and char_length(p_info::text) <= 8000 then inf := p_info; end if;
  insert into pingpong_feedbacks(day_kst, player_id, kind, text, info) values (today, pl.id, p_kind, t, inf);
  return json_build_object('status', 'ok');
end $$;
revoke all on function public.pingpong_feedback(text, text, text, jsonb) from public;
grant execute on function public.pingpong_feedback(text, text, text, jsonb) to anon, authenticated;

-- ───────── 2. 목록·처리 (관리자) ─────────
create or replace function public.pingpong_admin_feedbacks(p_token text, p_open_only boolean, p_limit int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token);
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  return json_build_object('status', 'ok',
    'open', (select count(*) from pingpong_feedbacks where status = 'open'),
    'rows', coalesce((select json_agg(x order by (x->>'id')::bigint desc) from (
      select jsonb_build_object('id', f.id, 'at', f.at, 'from', p.nick, 'from_id', f.player_id, 'kind', f.kind, 'text', f.text,
        'info', f.info, 'status', f.status, 'done_by', f.done_by, 'done_at', f.done_at, 'note', f.note) x
      from pingpong_feedbacks f join pingpong_players p on p.id = f.player_id
      where not coalesce(p_open_only, true) or f.status = 'open'
      order by f.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) t), '[]'::json));
end $$;

create or replace function public.pingpong_admin_feedback_done(p_token text, p_id bigint, p_reason text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a pingpong_admins := pingpong__admin_of(p_token); f pingpong_feedbacks; who text;
begin
  if a.id is null then return json_build_object('status', 'no_admin'); end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 2 then return json_build_object('status', 'need_reason'); end if;
  select * into f from pingpong_feedbacks where id = p_id for update;
  if f.id is null then return json_build_object('status', 'not_found'); end if;
  if f.status = 'done' then return json_build_object('status', 'already'); end if;
  update pingpong_feedbacks set status = 'done', done_by = a.name, done_at = now(), note = left(btrim(p_reason), 200) where id = f.id;
  select nick into who from pingpong_players where id = f.player_id;
  perform pingpong__admin_write(a.name, 'feedback_done', who, jsonb_build_object('feedback', f.id, 'status', 'open'),
    jsonb_build_object('feedback', f.id, 'status', 'done'), p_reason);
  return json_build_object('status', 'ok');
end $$;

do $$
declare f text;
begin
  foreach f in array array['pingpong_admin_feedbacks(text, boolean, int)', 'pingpong_admin_feedback_done(text, bigint, text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

select 'ok 166' as done;
