-- 📝 🕵️ 라이어 게임 — 🤪 바보 라이어 (docs/dev/memo.md 10장 ③, 12/17 사용자 '진행')
-- ⚠️ 현행 아님(P-06): pingpong__liar_json → 147번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 됨. 132(라이어 게임) 다음에.
--  · 모드: normal(일반) | fool(🤪 바보 — 라이어도 같은 분류의 '다른 낱말'을 받고 자기가 라이어인 줄 모름) | mix(🎲 섞기 — 판마다 반반, 아무도 모름)
--  · 바보 라이어의 역할 응답은 시민과 똑같은 모양({liar:false, word:가짜}) → 개발자 도구로 봐도 모름
--  · 뽑히면 맞히기는 일반과 같음(진짜 제시어를 맞히면 라이어 승) · 코인 규칙 그대로
--  · 결과(끝난 뒤)에 fool(바보 판이었나)·fake(라이어가 받은 낱말)
--  · 예전 pingpong_liar_start(text, text)는 그대로 둠(= 일반) — 화면은 일반일 땐 예전 함수를 부름

alter table public.pingpong_liar_games add column if not exists mode text not null default 'normal';
alter table public.pingpong_liar_games add column if not exists fool boolean not null default false;
alter table public.pingpong_liar_games add column if not exists fake_word text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'pingpong_liar_games_mode_chk') then
    alter table public.pingpong_liar_games add constraint pingpong_liar_games_mode_chk check (mode in ('normal', 'fool', 'mix'));
  end if;
end $$;

-- 상태 json: 132 그대로 + mode(늘) + 끝나면 fool·fake
create or replace function public.pingpong__liar_json(p_game uuid, p_me uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_liar_games;
  r jsonb;
  mine pingpong_liar_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
begin
  select * into g from pingpong_liar_games where id = p_game;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  r := jsonb_build_object('status', 'ok', 'game', g.id, 'phase', g.phase, 'cat', g.cat, 'n', g.n, 'mode', g.mode,
    'order', coalesce((select jsonb_agg(p.nick order by lp.ord, p.nick) from pingpong_liar_players lp join pingpong_players p on p.id = lp.player_id where lp.game_id = g.id), '[]'::jsonb),
    'top', (select nick from pingpong_players where id = g.top),
    'voted', (select count(*) from pingpong_liar_players where game_id = g.id and vote is not null));
  if g.phase = 'end' then
    r := r || jsonb_build_object('win', g.win, 'why', g.why, 'word', g.word, 'guess', g.guess, 'fool', g.fool, 'fake', case when g.fool then g.fake_word end,
      'liar', (select nick from pingpong_players where id = g.liar),
      'votes', coalesce((select jsonb_agg(jsonb_build_object('nick', p.nick, 'n', c.n) order by c.n desc, p.nick)
        from (select vote, count(*) n from pingpong_liar_players where game_id = g.id and vote is not null group by vote) c
        join pingpong_players p on p.id = c.vote), '[]'::jsonb));
  end if;
  select * into mine from pingpong_liar_players where game_id = g.id and player_id = p_me;
  if mine.game_id is not null then
    r := r || jsonb_build_object('joined', true,
      'me', jsonb_build_object('coins', mine.coins,
        'day_games', (select count(*) from pingpong_liar_players where player_id = p_me and paid_day = today),
        'day_cap', 30),
      'coins', (select coins from pingpong_players where id = p_me));
  end if;
  return r::json;
end $$;
revoke all on function public.pingpong__liar_json(uuid, uuid) from public, anon, authenticated;

-- 새 판 + 모드. status: ok | no_session | bad
create or replace function public.pingpong_liar_start(p_token text, p_cat text, p_mode text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); gid uuid; c text := p_cat; m text := coalesce(p_mode, 'normal');
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if m not in ('normal', 'fool', 'mix') then return json_build_object('status', 'bad'); end if;
  if c = 'any' then select cat into c from (select distinct cat from pingpong_liar_words) x order by random() limit 1; end if;
  if c is null or not exists (select 1 from pingpong_liar_words where cat = c) then return json_build_object('status', 'bad'); end if;
  insert into pingpong_liar_games(cat, mode) values (c, m) returning id into gid;
  insert into pingpong_liar_players(game_id, player_id) values (gid, pl.id);
  return pingpong__liar_json(gid, pl.id);
end $$;

-- 나눠 주기: 132 그대로 + 바보 판이면 같은 분류의 다른 낱말
create or replace function public.pingpong_liar_deal(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games; cnt int; w text; f boolean;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'join' then
    if now() < g.created_at + interval '2 seconds' then return json_build_object('status', 'wait'); end if;
    select count(*) into cnt from pingpong_liar_players where game_id = g.id;
    if cnt < 3 then
      perform pingpong__liar_end(g.id, 'none', 'few');
    else
      update pingpong_liar_players lp set ord = x.o
        from (select player_id, row_number() over (order by random()) o from pingpong_liar_players where game_id = g.id) x
        where lp.game_id = g.id and lp.player_id = x.player_id;
      select word into w from pingpong_liar_words where cat = g.cat order by random() limit 1;
      f := g.mode = 'fool' or (g.mode = 'mix' and random() < 0.5);
      update pingpong_liar_games set phase = 'talk', n = cnt, dealt_at = now(), word = w, fool = f,
        liar = (select player_id from pingpong_liar_players where game_id = g.id order by random() limit 1),
        fake_word = case when f then (select word from pingpong_liar_words where cat = g.cat and word <> w order by random() limit 1) end
        where id = g.id;
    end if;
  end if;
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 내 역할: 바보 라이어는 시민과 같은 모양 {liar:false, word:가짜}
create or replace function public.pingpong_liar_role(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game;
  if g.id is null or not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'join' or g.liar is null then return json_build_object('status', 'wait'); end if;
  if g.liar = pl.id and g.fool then return json_build_object('status', 'ok', 'liar', false, 'word', g.fake_word); end if;
  return json_build_object('status', 'ok', 'liar', g.liar = pl.id, 'word', case when g.liar = pl.id then null else g.word end);
end $$;

revoke all on function public.pingpong_liar_start(text, text, text) from public;
grant execute on function public.pingpong_liar_start(text, text, text) to anon, authenticated;

-- 확인용(실행 결과 맨 아래): {"status" : "no_session"}
select public.pingpong_liar_start(null, 'any', 'fool');
