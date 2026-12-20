-- 📝 필기 노트 🕵️ 라이어 게임 — 💰 판마다 코인 (docs/dev/memo.md 3·7장, 사용자 확정 12/16)
-- ⚠️ 현행 아님(P-06): pingpong_liar_start·pingpong_liar_deal·pingpong_liar_role → 133번 / pingpong_liar_tally → 142번 / pingpong__liar_json·pingpong__liar_end → 147번 (고칠 땐 그 번호 파일을)
-- 여러 번 실행해도 됨. 01(계정)·95(정지) 다음 아무 때나.
--  ① 서버가 판을 정함: 라이어·제시어는 서버만 앎(각자 자기 것만 받음 — 개발자 도구로 엿보기 X) · 투표·맞히기도 서버가 셈
--  ② 코인: n = 그 판 참가 인원(3명 이상) · 모두 30 + 10n · 이긴 쪽(라이어 / 나머지 시민) + (20 + 5n)
--     · 한 사람 하루(한국 날짜) 30판까지 코인(31판째부터 0) · 손님은 참가 못 함(로그인만)
--  ③ 너무 빠른 판 막기: 투표 열기 = 나눠 주고 n × 4초 뒤부터 · 결과 = 모두 투표했거나 투표 연 뒤 25초 · 맞히기 = 38초 지나면 시민 승
--  ④ 라이어 맞히기 = 주관식(12/16 사용자: 객관식은 너무 쉬움) — 띄어쓰기·대소문자·기호 무시하고 제시어와 같으면 맞음, 20자까지
--  설명 글(자유 글자 30자)은 서버에 저장 안 함(Realtime으로만). 제시어 목록 = src/games/memo/words.js와 같게(바꾸면 둘 다)
--  흐름: start(만든 사람 자동 참가) → join(로그인한 사람 각자) → deal(2초 뒤, 3명 이상) → role(각자) → vote_open → vote → tally(→ guess → guess) → 결과
--  상태 json 공통: { status:'ok', game, phase, cat, n, order:[닉네임], top, (끝나면) win, why, liar, word, guess, votes:[{nick,n}], me:{coins, day_games, day_cap} , coins(내 코인) }

create table if not exists public.pingpong_liar_words (
  cat  text not null,
  word text not null,
  primary key (cat, word)
);
alter table public.pingpong_liar_words enable row level security;
revoke all on public.pingpong_liar_words from anon, authenticated;

create table if not exists public.pingpong_liar_games (
  id         uuid primary key default gen_random_uuid(),
  cat        text not null,
  word       text,
  liar       uuid references public.pingpong_players(id) on delete set null,
  phase      text not null default 'join' check (phase in ('join', 'talk', 'vote', 'guess', 'end')),
  n          int not null default 0,
  top        uuid,
  guess      text,
  win        text check (win in ('liar', 'city', 'none')),
  why        text,
  created_at timestamptz not null default now(),
  dealt_at   timestamptz,
  vote_at    timestamptz,
  guess_at   timestamptz,
  ended_at   timestamptz
);
create index if not exists pingpong_liar_games_at on public.pingpong_liar_games(created_at);
alter table public.pingpong_liar_games enable row level security;
revoke all on public.pingpong_liar_games from anon, authenticated;

create table if not exists public.pingpong_liar_players (
  game_id   uuid not null references public.pingpong_liar_games(id) on delete cascade,
  player_id uuid not null references public.pingpong_players(id) on delete cascade,
  ord       int,
  vote      uuid,
  coins     int,               -- 받은 코인(끝난 뒤, 하루 한도 넘으면 0)
  paid_day  date,              -- 코인 계산한 날(한국) — 하루 30판 세기
  primary key (game_id, player_id)
);
create index if not exists pingpong_liar_players_day on public.pingpong_liar_players(player_id, paid_day);
alter table public.pingpong_liar_players enable row level security;
revoke all on public.pingpong_liar_players from anon, authenticated;

-- 제시어 (words.js와 같게 — 다시 실행하면 통째로 바꿈)
delete from public.pingpong_liar_words;
insert into public.pingpong_liar_words(cat, word) values
  ('food', '김치찌개'), ('food', '떡볶이'), ('food', '짜장면'), ('food', '삼겹살'), ('food', '라면'), ('food', '김밥'),
  ('food', '피자'), ('food', '치킨'), ('food', '햄버거'), ('food', '초밥'), ('food', '비빔밥'), ('food', '불고기'),
  ('food', '냉면'), ('food', '순대'), ('food', '만두'), ('food', '돈가스'), ('food', '카레'), ('food', '파스타'),
  ('food', '샌드위치'), ('food', '팥빙수'), ('food', '붕어빵'), ('food', '호떡'), ('food', '마라탕'), ('food', '족발'),
  ('food', '감자탕'), ('food', '갈비탕'), ('food', '계란말이'), ('food', '샐러드'), ('food', '탕수육'), ('food', '김치볶음밥'),
  ('fruit', '사과'), ('fruit', '바나나'), ('fruit', '딸기'), ('fruit', '수박'), ('fruit', '포도'), ('fruit', '귤'),
  ('fruit', '복숭아'), ('fruit', '참외'), ('fruit', '키위'), ('fruit', '망고'), ('fruit', '파인애플'), ('fruit', '체리'),
  ('fruit', '레몬'), ('fruit', '감'), ('fruit', '배'), ('fruit', '블루베리'), ('fruit', '토마토'), ('fruit', '오이'),
  ('fruit', '당근'), ('fruit', '감자'), ('fruit', '고구마'), ('fruit', '양파'), ('fruit', '마늘'), ('fruit', '배추'),
  ('fruit', '브로콜리'), ('fruit', '옥수수'), ('fruit', '버섯'), ('fruit', '호박'), ('fruit', '파프리카'), ('fruit', '아보카도'),
  ('animal', '강아지'), ('animal', '고양이'), ('animal', '호랑이'), ('animal', '사자'), ('animal', '코끼리'), ('animal', '기린'),
  ('animal', '판다'), ('animal', '원숭이'), ('animal', '토끼'), ('animal', '거북이'), ('animal', '펭귄'), ('animal', '여우'),
  ('animal', '곰'), ('animal', '늑대'), ('animal', '말'), ('animal', '돼지'), ('animal', '소'), ('animal', '닭'),
  ('animal', '오리'), ('animal', '부엉이'), ('animal', '앵무새'), ('animal', '독수리'), ('animal', '하마'), ('animal', '캥거루'),
  ('animal', '다람쥐'), ('animal', '햄스터'), ('animal', '고슴도치'), ('animal', '낙타'), ('animal', '얼룩말'), ('animal', '코알라'),
  ('sea', '고래'), ('sea', '상어'), ('sea', '돌고래'), ('sea', '문어'), ('sea', '오징어'), ('sea', '해파리'),
  ('sea', '불가사리'), ('sea', '꽃게'), ('sea', '새우'), ('sea', '랍스터'), ('sea', '조개'), ('sea', '굴'),
  ('sea', '전복'), ('sea', '해마'), ('sea', '거북'), ('sea', '물개'), ('sea', '바다표범'), ('sea', '가오리'),
  ('sea', '복어'), ('sea', '고등어'), ('sea', '참치'), ('sea', '연어'), ('sea', '멸치'), ('sea', '장어'),
  ('sea', '성게'), ('sea', '해삼'), ('sea', '산호'), ('sea', '니모'), ('sea', '꽁치'), ('sea', '갈치'),
  ('place', '학교'), ('place', '병원'), ('place', '도서관'), ('place', '영화관'), ('place', '놀이공원'), ('place', '편의점'),
  ('place', '공항'), ('place', '지하철역'), ('place', '수영장'), ('place', '찜질방'), ('place', 'PC방'), ('place', '노래방'),
  ('place', '카페'), ('place', '빵집'), ('place', '경찰서'), ('place', '소방서'), ('place', '우체국'), ('place', '은행'),
  ('place', '박물관'), ('place', '동물원'), ('place', '캠핑장'), ('place', '헬스장'), ('place', '미용실'), ('place', '약국'),
  ('place', '마트'), ('place', '교회'), ('place', '절'), ('place', '바닷가'), ('place', '스키장'), ('place', '목욕탕'),
  ('country', '한국'), ('country', '일본'), ('country', '중국'), ('country', '미국'), ('country', '영국'), ('country', '프랑스'),
  ('country', '독일'), ('country', '이탈리아'), ('country', '스페인'), ('country', '브라질'), ('country', '호주'), ('country', '캐나다'),
  ('country', '인도'), ('country', '이집트'), ('country', '러시아'), ('country', '태국'), ('country', '베트남'), ('country', '멕시코'),
  ('country', '스위스'), ('country', '그리스'), ('country', '서울'), ('country', '부산'), ('country', '제주도'), ('country', '파리'),
  ('country', '뉴욕'), ('country', '런던'), ('country', '도쿄'), ('country', '하와이'), ('country', '라스베이거스'), ('country', '두바이'),
  ('job', '선생님'), ('job', '의사'), ('job', '간호사'), ('job', '경찰관'), ('job', '소방관'), ('job', '요리사'),
  ('job', '가수'), ('job', '배우'), ('job', '운동선수'), ('job', '프로그래머'), ('job', '디자이너'), ('job', '변호사'),
  ('job', '판사'), ('job', '기자'), ('job', '아나운서'), ('job', '파일럿'), ('job', '승무원'), ('job', '택배 기사'),
  ('job', '버스 기사'), ('job', '농부'), ('job', '어부'), ('job', '미용사'), ('job', '사진작가'), ('job', '화가'),
  ('job', '작가'), ('job', '유튜버'), ('job', '약사'), ('job', '수의사'), ('job', '바리스타'), ('job', '우주비행사'),
  ('thing', '우산'), ('thing', '가위'), ('thing', '안경'), ('thing', '시계'), ('thing', '지갑'), ('thing', '열쇠'),
  ('thing', '거울'), ('thing', '베개'), ('thing', '칫솔'), ('thing', '수건'), ('thing', '연필'), ('thing', '지우개'),
  ('thing', '공책'), ('thing', '가방'), ('thing', '의자'), ('thing', '책상'), ('thing', '컵'), ('thing', '숟가락'),
  ('thing', '젓가락'), ('thing', '냄비'), ('thing', '휴지'), ('thing', '양초'), ('thing', '빗자루'), ('thing', '풍선'),
  ('thing', '손전등'), ('thing', '달력'), ('thing', '액자'), ('thing', '머리끈'), ('thing', '자물쇠'), ('thing', '돋보기'),
  ('tech', '냉장고'), ('tech', '세탁기'), ('tech', '전자레인지'), ('tech', '에어컨'), ('tech', '선풍기'), ('tech', '청소기'),
  ('tech', '텔레비전'), ('tech', '노트북'), ('tech', '스마트폰'), ('tech', '태블릿'), ('tech', '이어폰'), ('tech', '헤드폰'),
  ('tech', '키보드'), ('tech', '마우스'), ('tech', '모니터'), ('tech', '프린터'), ('tech', '카메라'), ('tech', '드라이기'),
  ('tech', '전기밥솥'), ('tech', '토스터'), ('tech', '정수기'), ('tech', '가습기'), ('tech', '공기청정기'), ('tech', '로봇청소기'),
  ('tech', '게임기'), ('tech', '스마트워치'), ('tech', '보조배터리'), ('tech', '전기장판'), ('tech', '스피커'), ('tech', '충전기'),
  ('ride', '자전거'), ('ride', '자동차'), ('ride', '버스'), ('ride', '택시'), ('ride', '지하철'), ('ride', '기차'),
  ('ride', 'KTX'), ('ride', '비행기'), ('ride', '헬리콥터'), ('ride', '배'), ('ride', '요트'), ('ride', '잠수함'),
  ('ride', '오토바이'), ('ride', '킥보드'), ('ride', '트럭'), ('ride', '구급차'), ('ride', '소방차'), ('ride', '경찰차'),
  ('ride', '열기구'), ('ride', '로켓'), ('ride', '케이블카'), ('ride', '롤러코스터'), ('ride', '스케이트보드'), ('ride', '유모차'),
  ('ride', '휠체어'), ('ride', '썰매'), ('ride', '카누'), ('ride', '트랙터'), ('ride', '포크레인'), ('ride', '마차'),
  ('sport', '축구'), ('sport', '야구'), ('sport', '농구'), ('sport', '배구'), ('sport', '탁구'), ('sport', '배드민턴'),
  ('sport', '테니스'), ('sport', '골프'), ('sport', '수영'), ('sport', '볼링'), ('sport', '스키'), ('sport', '스노보드'),
  ('sport', '태권도'), ('sport', '유도'), ('sport', '복싱'), ('sport', '씨름'), ('sport', '양궁'), ('sport', '펜싱'),
  ('sport', '마라톤'), ('sport', '줄넘기'), ('sport', '피겨스케이팅'), ('sport', '쇼트트랙'), ('sport', '컬링'), ('sport', '당구'),
  ('sport', '클라이밍'), ('sport', '요가'), ('sport', '서핑'), ('sport', '역도'), ('sport', '핸드볼'), ('sport', 'e스포츠'),
  ('music', '피아노'), ('music', '기타'), ('music', '바이올린'), ('music', '첼로'), ('music', '드럼'), ('music', '플루트'),
  ('music', '트럼펫'), ('music', '색소폰'), ('music', '하모니카'), ('music', '리코더'), ('music', '실로폰'), ('music', '탬버린'),
  ('music', '캐스터네츠'), ('music', '우쿨렐레'), ('music', '가야금'), ('music', '장구'), ('music', '꽹과리'), ('music', '단소'),
  ('music', '하프'), ('music', '오카리나'), ('music', '트라이앵글'), ('music', '마이크'), ('music', '오케스트라'), ('music', '합창단'),
  ('music', '자장가'), ('music', '애국가'), ('music', '랩'), ('music', '발라드'), ('music', '트로트'), ('music', '뮤지컬'),
  ('wear', '청바지'), ('wear', '티셔츠'), ('wear', '셔츠'), ('wear', '치마'), ('wear', '원피스'), ('wear', '정장'),
  ('wear', '넥타이'), ('wear', '패딩'), ('wear', '코트'), ('wear', '후드티'), ('wear', '반바지'), ('wear', '잠옷'),
  ('wear', '수영복'), ('wear', '한복'), ('wear', '운동화'), ('wear', '구두'), ('wear', '슬리퍼'), ('wear', '장화'),
  ('wear', '양말'), ('wear', '모자'), ('wear', '목도리'), ('wear', '장갑'), ('wear', '벨트'), ('wear', '귀걸이'),
  ('wear', '목걸이'), ('wear', '반지'), ('wear', '선글라스'), ('wear', '마스크'), ('wear', '앞치마'), ('wear', '교복'),
  ('nature', '비'), ('nature', '눈'), ('nature', '바람'), ('nature', '태풍'), ('nature', '번개'), ('nature', '무지개'),
  ('nature', '안개'), ('nature', '구름'), ('nature', '해'), ('nature', '달'), ('nature', '별'), ('nature', '산'),
  ('nature', '바다'), ('nature', '강'), ('nature', '호수'), ('nature', '폭포'), ('nature', '사막'), ('nature', '화산'),
  ('nature', '동굴'), ('nature', '섬'), ('nature', '숲'), ('nature', '벚꽃'), ('nature', '단풍'), ('nature', '얼음'),
  ('nature', '노을'), ('nature', '지진'), ('nature', '오로라'), ('nature', '빙하'), ('nature', '모래'), ('nature', '해바라기'),
  ('play', '숨바꼭질'), ('play', '술래잡기'), ('play', '가위바위보'), ('play', '윷놀이'), ('play', '공기놀이'), ('play', '딱지치기'),
  ('play', '보드게임'), ('play', '퍼즐'), ('play', '레고'), ('play', '종이접기'), ('play', '낚시'), ('play', '등산'),
  ('play', '캠핑'), ('play', '독서'), ('play', '영화 보기'), ('play', '요리'), ('play', '그림 그리기'), ('play', '사진 찍기'),
  ('play', '보물찾기'), ('play', '방탈출'), ('play', '롤러스케이트'), ('play', '눈싸움'), ('play', '연날리기'), ('play', '제기차기'),
  ('play', '뜨개질'), ('play', '게임'), ('play', '산책'), ('play', '여행'), ('play', '마술'), ('play', '팽이치기');

-- 상태 json (p_me = 묻는 사람, 참가자면 me 칸)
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
  r := jsonb_build_object('status', 'ok', 'game', g.id, 'phase', g.phase, 'cat', g.cat, 'n', g.n,
    'order', coalesce((select jsonb_agg(p.nick order by lp.ord, p.nick) from pingpong_liar_players lp join pingpong_players p on p.id = lp.player_id where lp.game_id = g.id), '[]'::jsonb),
    'top', (select nick from pingpong_players where id = g.top),
    'voted', (select count(*) from pingpong_liar_players where game_id = g.id and vote is not null));
  if g.phase = 'end' then
    r := r || jsonb_build_object('win', g.win, 'why', g.why, 'word', g.word, 'guess', g.guess,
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

-- 판 끝내기 + 코인 (p_win = 'liar' | 'city' | 'none'(코인 없음))
create or replace function public.pingpong__liar_end(p_game uuid, p_win text, p_why text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  g pingpong_liar_games;
  lp pingpong_liar_players;
  today date := (now() at time zone 'Asia/Seoul')::date;
  used int;
  pay int;
begin
  update pingpong_liar_games set phase = 'end', win = p_win, why = p_why, ended_at = now()
    where id = p_game and phase <> 'end' returning * into g;
  if g.id is null or p_win = 'none' then return; end if;
  for lp in select * from pingpong_liar_players where game_id = g.id order by player_id loop
    perform pg_advisory_xact_lock(hashtext('pingpong_liar_pay:' || lp.player_id::text));
    select count(*) into used from pingpong_liar_players where player_id = lp.player_id and paid_day = today;
    pay := case when used >= 30 then 0
      else 30 + 10 * g.n + case when (lp.player_id = g.liar) = (p_win = 'liar') then 20 + 5 * g.n else 0 end end;
    update pingpong_liar_players set coins = pay, paid_day = today where game_id = g.id and player_id = lp.player_id;
    if pay > 0 then update pingpong_players set coins = coins + pay where id = lp.player_id; end if;
  end loop;
end $$;
revoke all on function public.pingpong__liar_end(uuid, text, text) from public, anon, authenticated;

-- 새 판 (만든 사람 자동 참가). p_cat = 분류 id 또는 'any'. status: ok | no_session | bad
create or replace function public.pingpong_liar_start(p_token text, p_cat text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); gid uuid; c text := p_cat;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  if c = 'any' then select cat into c from (select distinct cat from pingpong_liar_words) x order by random() limit 1; end if;
  if c is null or not exists (select 1 from pingpong_liar_words where cat = c) then return json_build_object('status', 'bad'); end if;
  insert into pingpong_liar_games(cat) values (c) returning id into gid;
  insert into pingpong_liar_players(game_id, player_id) values (gid, pl.id);
  return pingpong__liar_json(gid, pl.id);
end $$;

-- 참가 (나눠 주기 전만). status: ok | no_session | no_game | late
create or replace function public.pingpong_liar_join(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return pingpong__liar_json(g.id, pl.id); end if;
  if g.phase <> 'join' or now() > g.created_at + interval '60 seconds' then return json_build_object('status', 'late'); end if;
  insert into pingpong_liar_players(game_id, player_id) values (g.id, pl.id);
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 나눠 주기 (참가자 누구나, 만들고 2초 뒤): 3명 이상이면 라이어·제시어·순서, 아니면 끝(코인 없음 why 'few')
-- status: ok | no_session | no_game | not_player | wait
create or replace function public.pingpong_liar_deal(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games; cnt int;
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
      update pingpong_liar_games set phase = 'talk', n = cnt, dealt_at = now(),
        liar = (select player_id from pingpong_liar_players where game_id = g.id order by random() limit 1),
        word = (select word from pingpong_liar_words where cat = g.cat order by random() limit 1)
        where id = g.id;
    end if;
  end if;
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 내 역할 (나만): { status, liar: true/false, word(시민만) }. status: ok | no_session | not_player | wait
create or replace function public.pingpong_liar_role(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game;
  if g.id is null or not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'join' or g.liar is null then return json_build_object('status', 'wait'); end if;
  return json_build_object('status', 'ok', 'liar', g.liar = pl.id, 'word', case when g.liar = pl.id then null else g.word end);
end $$;

-- 투표 열기 (참가자 누구나, 나눠 주고 n × 4초 뒤). status: ok | no_session | no_game | not_player | too_fast
create or replace function public.pingpong_liar_vote_open(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'talk' then
    if now() < g.dealt_at + make_interval(secs => 4 * g.n) then return json_build_object('status', 'too_fast'); end if;
    update pingpong_liar_games set phase = 'vote', vote_at = now() where id = g.id;
  end if;
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 투표 (나 말고 참가자 한 명 · 바꿀 수 있음). status: ok | no_session | no_game | not_player | phase | bad
create or replace function public.pingpong_liar_vote(p_token text, p_game uuid, p_nick text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games; t uuid;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase <> 'vote' then return json_build_object('status', 'phase'); end if;
  select lp.player_id into t from pingpong_liar_players lp join pingpong_players p on p.id = lp.player_id
    where lp.game_id = g.id and lower(p.nick) = lower(trim(coalesce(p_nick, '')));
  if t is null or t = pl.id then return json_build_object('status', 'bad'); end if;
  update pingpong_liar_players set vote = t where game_id = g.id and player_id = pl.id;
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 결과 셈 (참가자 누구나 · 여러 번 불러도 됨): 투표 → (모두 했거나 25초) 한 명만 가장 많고 그게 라이어면 맞히기, 아니면 라이어 승
--   맞히기 → 28초 지나면 시민 승 · 끝났으면 결과 그대로. status: ok | no_session | no_game | not_player | wait
create or replace function public.pingpong_liar_tally(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games; mx int; tops uuid[];
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  if g.phase = 'vote' then
    if now() < g.vote_at + interval '25 seconds' and exists (select 1 from pingpong_liar_players where game_id = g.id and vote is null) then
      return json_build_object('status', 'wait');
    end if;
    select max(c) into mx from (select vote, count(*) c from pingpong_liar_players where game_id = g.id and vote is not null group by vote) x;
    select array_agg(vote) into tops from (select vote, count(*) c from pingpong_liar_players where game_id = g.id and vote is not null group by vote) x where c = mx;
    if mx is null or array_length(tops, 1) > 1 then perform pingpong__liar_end(g.id, 'liar', 'tie');
    elsif tops[1] <> g.liar then
      update pingpong_liar_games set top = tops[1] where id = g.id;
      perform pingpong__liar_end(g.id, 'liar', 'wrong');
    else
      update pingpong_liar_games set phase = 'guess', top = tops[1], guess_at = now() where id = g.id;
    end if;
  elsif g.phase = 'guess' then
    if now() < g.guess_at + interval '38 seconds' then return json_build_object('status', 'wait'); end if;
    perform pingpong__liar_end(g.id, 'city', 'timeout');
  elsif g.phase <> 'end' then return json_build_object('status', 'wait');
  end if;
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 라이어 제시어 맞히기 (주관식 20자, 띄어쓰기·대소문자·기호 무시). status: ok | no_session | no_game | not_liar | phase | bad
create or replace function public.pingpong_liar_guess(p_token text, p_game uuid, p_word text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games;
  w text := left(trim(coalesce(p_word, '')), 20);
  ok boolean;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if g.liar is distinct from pl.id then return json_build_object('status', 'not_liar'); end if;
  if g.phase <> 'guess' or now() > g.guess_at + interval '50 seconds' then return json_build_object('status', 'phase'); end if;
  if w = '' then return json_build_object('status', 'bad'); end if;
  ok := regexp_replace(lower(w), '[\s_.,!?~\-]', '', 'g') = regexp_replace(lower(g.word), '[\s_.,!?~\-]', '', 'g');
  update pingpong_liar_games set guess = w where id = g.id;
  perform pingpong__liar_end(g.id, case when ok then 'liar' else 'city' end, case when ok then 'guessed' else 'missed' end);
  return pingpong__liar_json(g.id, pl.id);
end $$;

-- 판 그만 (라이어가 나감 등 — 코인 없음, 참가자 누구나, 끝나기 전만). status: ok | no_session | no_game | not_player
create or replace function public.pingpong_liar_abort(p_token text, p_game uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare pl pingpong_players := pingpong__session_player(p_token); g pingpong_liar_games;
begin
  if pl.id is null then return json_build_object('status', 'no_session'); end if;
  select * into g from pingpong_liar_games where id = p_game for update;
  if g.id is null then return json_build_object('status', 'no_game'); end if;
  if not exists (select 1 from pingpong_liar_players where game_id = g.id and player_id = pl.id) then return json_build_object('status', 'not_player'); end if;
  -- 라이어가 실제로 안 보일 때만 의미 있음 — 남용해도 코인을 '못 받게'만 할 수 있음. 투표가 시작되면 못 그만둠
  if g.phase in ('join', 'talk') then perform pingpong__liar_end(g.id, 'none', 'left'); end if;
  return pingpong__liar_json(g.id, pl.id);
end $$;

do $$ declare f text; begin
  foreach f in array array['pingpong_liar_start(text, text)', 'pingpong_liar_join(text, uuid)', 'pingpong_liar_deal(text, uuid)', 'pingpong_liar_role(text, uuid)',
    'pingpong_liar_vote_open(text, uuid)', 'pingpong_liar_vote(text, uuid, text)', 'pingpong_liar_tally(text, uuid)', 'pingpong_liar_guess(text, uuid, text)', 'pingpong_liar_abort(text, uuid)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

-- 확인용(실행 결과 맨 아래): {"status" : "no_session"}
select public.pingpong_liar_start(null, 'any');
