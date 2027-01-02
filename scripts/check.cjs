// 자동 점검: 고친 뒤 test에 올리기 전에 한 번 돌린다 →  npm run check
// (GitHub에 올리면 .github/workflows/check.yml이 같은 점검을 자동으로 돌린다)
//
//  1. 빌드        — vite build가 되는지
//  2. 서버 SQL    — supabase/*.sql을 빈 DB에 01부터 차례로 두 번 실행(여러 번 실행해도 되는지),
//                   anon(브라우저) 권한으로 가입·로그인·상점·뽑기·장착·업적·랭킹을 불러 보고, 표를 직접 못 읽는지
//  3. 목록 맞추기 — items.js ↔ SQL 아이템(등급·뽑기 통·카테고리), achievements.js ↔ SQL 업적, 목록 그림 파일
//  4. 화면        — 브라우저로 게임을 띄워 손님·로그인(로컬 가짜 서버), 혼자 하기, 꾸미기, 랭킹, 광장(걷기·채팅·가게),
//                   광장 탁구대 1대1(서기→준비→경기→한 판 더, 탭 두 개)·관전, 배경 9종, 시안 페이지를 돌려 보고 오류가 없는지
//
// 옵션: --no-sql (DB 점검 건너뛰기) --no-browser (화면 점검 건너뛰기)
//       --part=sql|screen1|screen2 (나눠 돌리기 — GitHub는 세 묶음을 컴퓨터 세 대에서 동시에. 안 쓰면 전부 차례로)
//       --only=글자 (이름에 그 글자가 있는 화면 점검만 — 첫 화면은 늘 엶. 고치는 동안 그 점검만 빨리 다시 돌릴 때)
// DB: 환경 변수 CHECK_PG(예: postgres://postgres:postgres@localhost:5432)가 있으면 그것, 없으면 이 PC의 PostgreSQL(su postgres).
//     둘 다 없으면 2번은 건너뛰고 3번은 SQL 파일을 직접 읽어서 비교한다.
// 화면 점검은 진짜 Supabase를 절대 쓰지 않는다(VITE_SUPABASE_URL을 비워서 로컬 가짜 서버·탭끼리 연결로만).
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const args = new Set(process.argv.slice(2));
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
// 점검 묶음: 점검마다 step(이름, 묶음, 할 일)로 어느 묶음인지 꼭 적는다. 'screen'은 두 화면 묶음 모두(첫 화면 = 뒤 점검의 준비)
const PARTS = ['sql', 'screen1', 'screen2'];
const PART = process.argv.find((a) => a.startsWith('--part='))?.slice(7);
if (PART != null && !PARTS.includes(PART)) { console.error(`--part는 ${PARTS.join('·')} 중 하나여야 해요: ${PART}`); process.exit(1); }
const PORT = PART === 'screen2' ? 5198 : 5197; // 한 PC에서 두 묶음을 같이 돌려도 안 겹치게
const results = [];
let failed = 0;

const say = (s) => process.stdout.write(s + '\n');
// 🧪 '탭 두 개' 점검 2개(광장·1대1)는 GitHub 점검 PC(그래픽 카드 없음·CPU 4개)에서 너무 느려 거의 매번 시간 초과(게임 고장 아님, 12/10 사용자 결정 A안)
//   → GitHub(CI)에서는 건너뛰고 Claude가 로컬에서 돌려 확인. GitHub에서도 돌리려면 환경 변수 CHECK_TABS=1
const SKIP_TABS = !!process.env.CI && !process.env.CHECK_TABS;
async function step(name, part, fn) {
  if (part !== 'screen' && !PARTS.includes(part)) throw new Error(`점검 '${name}'의 묶음이 이상해요: ${part}`); // 묶음을 잘못 적어 GitHub에서 조용히 빠지는 일 막기
  if (PART && PART !== part && !(part === 'screen' && PART.startsWith('screen'))) return;
  if (ONLY && !name.includes(ONLY) && !/첫 화면/.test(name)) return;
  const t0 = Date.now();
  try {
    const note = await fn();
    if (note === 'skip') { results.push(['–', name, '건너뜀']); say(`–  ${name} (건너뜀)`); return; }
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    results.push(['✓', name, note || '']);
    say(`✓  ${name}${note ? ' — ' + note : ''} (${sec}초)`);
  } catch (e) {
    failed++;
    results.push(['✗', name, e.message]);
    say(`✗  ${name}\n     ${String(e.message).split('\n').join('\n     ')}`);
  }
}
const must = (ok, msg) => { if (!ok) throw new Error(msg); };

/* ───────── 1. 빌드 ───────── */
function build() {
  const r = spawnSync('npx', ['vite', 'build', '--logLevel', 'error'], { cwd: ROOT, encoding: 'utf8' });
  must(r.status === 0, (r.stderr || r.stdout || '').slice(-1500) || '빌드 실패');
  const js = fs.readdirSync(path.join(ROOT, 'dist', 'assets')).filter((f) => f.endsWith('.js'));
  const kb = js.reduce((s, f) => s + fs.statSync(path.join(ROOT, 'dist', 'assets', f)).size, 0) / 1024;
  return `JS ${js.length}개 ${kb.toFixed(0)}KB`;
}

/* ───────── 2. 서버 SQL ───────── */
const SQL_FILES = fs.readdirSync(path.join(ROOT, 'supabase')).filter((f) => /^\d+_.*\.sql$/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)); // 숫자 순(100이 11보다 뒤)
let psql = null; // (db, sql) => 출력 (실패하면 throw)
// 연결을 켜 둔 채 계속 쓰는 psql: 점검 한 번에 5,600번쯤 부르는데 매번 새로 켜면 켜고 끄는 데만 2분 가까이 들었다 (12/28)
//  부를 때마다 앞에서 바꾼 것(역할·설정·임시 표·안 끝난 트랜잭션)을 지워 '새 연결'과 똑같이 시작하고, 오류가 나면 연결을 버리고 다음에 새로 켠다.
//  명령은 파일(\i)로, 답은 이름 붙은 통로(FIFO)로 주고받아 지금처럼 차례대로(동기) 돈다
function keepPsql(cmdOf) { // cmdOf(db) => 셸 명령 (psql …)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smash-check-')); fs.chmodSync(dir, 0o755); // postgres 사용자도 읽게
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  const live = new Map(), buf = Buffer.alloc(1 << 16);
  let seq = 0;
  const open = (db) => {
    const id = ++seq, f = (x) => path.join(dir, `${id}.${x}`);
    const mk = spawnSync('mkfifo', [f('in'), f('out')], { encoding: 'utf8' });
    if (mk.status !== 0) throw new Error('mkfifo 실패: ' + mk.stderr);
    spawn('sh', ['-c', `${cmdOf(db)} <'${f('in')}' >'${f('out')}' 2>'${f('err')}'`], { stdio: 'ignore' }).unref();
    const s = { in: fs.openSync(f('in'), 'w'), out: fs.openSync(f('out'), 'r'), err: f('err'), sql: f('sql') };
    live.set(db, s);
    return s;
  };
  const read = (s, mark) => { // mark가 나올 때까지(없으면 psql이 끝날 때까지) 읽기
    const got = []; let tail = '';
    for (;;) {
      const n = fs.readSync(s.out, buf, 0, buf.length, null);
      if (!n) return { done: false, text: Buffer.concat(got).toString('utf8') };
      got.push(Buffer.from(buf.subarray(0, n)));
      tail = (tail + buf.toString('latin1', 0, n)).slice(-mark.length - 2);
      if (mark && tail.endsWith(mark + '\n')) return { done: true, text: Buffer.concat(got).toString('utf8').slice(0, -mark.length - 1) };
    }
  };
  const close = (db) => { const s = live.get(db); if (!s) return; live.delete(db); fs.closeSync(s.in); try { read(s, ''); } finally { fs.closeSync(s.out); } };
  return (db, sql) => {
    if (db === 'postgres') for (const k of [...live.keys()]) close(k); // DB를 만들고 지우려면 그 DB에 붙은 연결이 없어야 함
    const s = live.get(db) || open(db), mark = `__smash_end_${++seq}__`; // 영문만(글자 수 = 바이트 수)
    const from = fs.existsSync(s.err) ? fs.statSync(s.err).size : 0;
    fs.writeFileSync(s.sql, sql);
    let r;
    try {
      fs.writeSync(s.in, `rollback;\ndiscard all;\n\\i '${s.sql}'\n\\echo ${mark}\n`);
      r = read(s, mark);
    } catch (e) { if (e.code !== 'EPIPE') throw e; r = { done: false }; }
    if (r.done) return r.text.trim();
    close(db); // ON_ERROR_STOP: 오류가 나면 psql이 스스로 끝난다
    const err = fs.readFileSync(s.err).subarray(from).toString('utf8');
    throw new Error(err.split('\n').filter((l) => !/NOTICE|no transaction in progress/.test(l)).join('\n').trim().slice(0, 1500) || 'psql 실패');
  };
}
function findPostgres() {
  const run = (cmd, argv, input) => {
    const r = spawnSync(cmd, argv, { input, encoding: 'utf8' });
    if (r.status !== 0) throw new Error((r.stderr || '').split('\n').filter((l) => !/NOTICE/.test(l)).join('\n').trim().slice(0, 1500) || 'psql 실패');
    return r.stdout.trim();
  };
  const base = process.env.CHECK_PG;
  if (base) return keepPsql((db) => `exec psql '${base.replace(/\/+$/, '')}/${db}' -X -q -At -v ON_ERROR_STOP=1`);
  if (spawnSync('which', ['psql']).status !== 0 || process.getuid?.() !== 0) return null;
  const local = (db, sql) => run('su', ['postgres', '-c', `psql -d ${db} -X -q -At -v ON_ERROR_STOP=1`], sql); // 켜져 있는지 볼 때만
  const keep = () => keepPsql((db) => `exec su postgres -c 'psql -d ${db} -X -q -At -v ON_ERROR_STOP=1'`);
  try { local('postgres', 'select 1'); return keep(); } catch { /* 꺼져 있으면 켜 본다 */ }
  spawnSync('service', ['postgresql', 'start'], { stdio: 'ignore' });
  for (let i = 0; i < 10; i++) { try { local('postgres', 'select 1'); return keep(); } catch { spawnSync('sleep', ['1']); } }
  return null;
}
const DB = PART === 'screen2' ? 'smash_check_lists' : 'smash_check';
function makeDb() {
  psql('postgres', `drop database if exists ${DB};`);
  psql('postgres', `create database ${DB};`);
  // Supabase 흉내: extensions 스키마(pgcrypto), anon·authenticated 역할
  psql(DB, `create schema if not exists extensions; create extension if not exists pgcrypto schema extensions;
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    end $$;
    grant usage on schema public, extensions to anon, authenticated;`);
}
async function sqlCheck() {
  if (args.has('--no-sql')) return 'skip';
  // P-06: 옛 SQL 파일 머리 '현행 아님 → NN번' 표시가 최신인지 (새 SQL 만든 뒤 node scripts/sql-superseded.cjs)
  { const r = spawnSync('node', [path.join(ROOT, 'scripts', 'sql-superseded.cjs'), '--check'], { encoding: 'utf8' }); must(r.status === 0, (r.stderr || r.stdout).trim()); }
  psql = findPostgres();
  if (!psql) { say('   (PostgreSQL이 없어 DB 점검은 건너뛰고, 목록 맞추기는 SQL 파일을 직접 읽어요)'); return 'skip'; }
  makeDb();
  for (const round of [1, 2]) for (const f of SQL_FILES) {
    try { psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8')); }
    catch (e) { throw new Error(`${f} (${round}번째 실행)에서 오류:\n${e.message}`); }
  }
  // E-05: 모든 파일을 순서대로 실행한 지금이 '최종 버전'. 함수 본문·권한을 찍어 둔다.
  //  아래 점검은 옛 규칙을 보려고 옛 파일을 중간에 다시 실행하는데, 그 뒤에는 restoreFinal()로 최종 버전으로 되돌린다
  //  (예전엔 손으로 86·88만 다시 실행해서, 77이 덮은 83 눈썰매 +20% 같은 것이 점검에서 빠졌다). 맨 끝에서 남은 차이가 0인지 확인
  const fnSnap = () => new Map(psql(DB, `select p.oid::regprocedure::text || '|' || md5(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, '') || coalesce(array_to_string(p.proconfig, ','), ''))
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'pingpong%' and p.prokind = 'f';`)
    .split('\n').filter(Boolean).map((l) => l.split('|')));
  const FINAL = fnSnap();
  const fnName = (sig) => sig.replace(/^public\./, '').replace(/\(.*$/, '');
  const lastDefiner = (name) => {
    const re = new RegExp(`(create or replace function|revoke[^;]*on function|grant[^;]*on function)\\s+public\\.${name}\\s*\\(`, 'i');
    for (let i = SQL_FILES.length - 1; i >= 0; i--) if (re.test(fs.readFileSync(path.join(ROOT, 'supabase', SQL_FILES[i]), 'utf8'))) return SQL_FILES[i];
    return null;
  };
  const SEARCH_PATH_FIX = fs.readFileSync(path.join(ROOT, 'supabase', '86_security_patch.sql'), 'utf8').match(/do \$\$\ndeclare r record;[\s\S]*?end \$\$;/)[0];
  const staleFns = () => { const now = fnSnap(); return [...FINAL].filter(([sig, h]) => now.get(sig) !== h).map(([sig]) => sig); };
  const restoreFinal = (where) => {
    for (let pass = 0; pass < 4; pass++) {
      const stale = staleFns();
      if (!stale.length) return;
      const files = [...new Set(stale.map((sig) => lastDefiner(fnName(sig))).filter(Boolean))].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
      if (!files.length) break;
      for (const f of files) psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8'));
      psql(DB, SEARCH_PATH_FIX); // 86의 search_path 통일(dynamic alter)은 파일 검색으로 안 잡히니 매번
    }
    const left = staleFns();
    must(!left.length, `E-05: ${where} 뒤 최종 버전으로 못 되돌린 함수: ${left.join(', ')}`);
  };
  // 브라우저와 같은 anon 권한으로 기능 하나씩
  const q = (sql) => psql(DB, `set role anon; ${sql}`);
  const json = (sql) => JSON.parse(q(`select (${sql})::text;`));
  const su = json(`public.pingpong_signup('점검봇', '1234')`);
  must(su.status === 'ok' && su.token, '가입 실패: ' + JSON.stringify(su));
  const tk = `'${su.token}'`;
  must(json(`public.pingpong_signup('점검봇', '9999')`).status !== 'ok', '같은 닉네임으로 또 가입됨');
  must(json(`public.pingpong_login('점검봇', '0000')`).status === 'wrong_pin', '틀린 PIN이 통과됨');
  must(json(`public.pingpong_login('점검봇', '1234')`).status === 'ok', '로그인 실패');
  must(json(`public.pingpong_me(${tk})`).status === 'ok', 'me 실패');
  json(`public.pingpong_daily(${tk})`);
  must(json(`public.pingpong_shop(${tk})`).status === 'ok', '상점 목록 실패');
  // 128 🎂 한 달 도장판: 16칸 · 도장 없이 보상 X · 모르는 종류 X · 김제빵 칸은 방금 랠리한 사람만 (날짜와 상관없이 맞아야 함)
  {
    const ta = `'${json(`public.pingpong_signup('점검도장', '1234')`).token}'`;
    const r = json(`public.pingpong_anniv(${ta})`);
    must(r.status === 'ok' && r.stamps.length === 16 && +r.count === 0, '128: 도장판이 16칸·0개가 아님 ' + JSON.stringify(r).slice(0, 200));
    must(json(`public.pingpong_anniv_claim(${ta}, 1)`).status !== 'ok', '128: 도장 없이 보상이 받아짐');
    must(['bad_kind', 'not_yet', 'ended'].includes(json(`public.pingpong_anniv_event(${ta}, 'hack', 1)`).status), '128: 모르는 종류가 통과됨');
    must(json(`public.pingpong_anniv_event(${ta}, 'ai20', 30)`).status !== 'ok', '128: 김제빵 랠리 없이 김제빵 칸이 찍힘');
    must(r.stamps.find((x) => x.id === 'cm_ride')?.goal === 45, '129: 퇴근길·소풍길 칸 목표가 45초가 아님');
  }
  // 132 🕵️ 라이어 게임: 서버가 라이어·제시어 · 3명부터 · 너무 빠른 판 X · 코인 30+10n / 이긴 쪽 +20+5n · 하루 30판
  {
    const T = ['점검라1', '점검라2', '점검라3', '점검라4'].map((n) => `'${json(`public.pingpong_signup('${n}', '1234')`).token}'`);
    const L = (fn, t, ...a) => json(`public.pingpong_liar_${fn}(${[t, ...a].join(', ')})`);
    const back = (g, col, s) => psql(DB, `update public.pingpong_liar_games set ${col} = ${col} - interval '${s} seconds' where id = '${g}';`);
    const coinsOf = (t) => json(`public.pingpong_me(${t})`).player.coins;
    must(L('start', 'null', "'any'").status === 'no_session', '132: 손님이 라이어 판을 만들 수 있어요');
    must(L('start', T[0], "'hack'").status === 'bad', '132: 없는 분류로 판이 만들어져요');
    // 2명뿐이면 코인 없이 끝
    const g0 = L('start', T[0], "'food'").game, G0 = `'${g0}'`;
    L('join', T[1], G0);
    must(L('deal', T[0], G0).status === 'wait', '132: 만들자마자 나눠 줘요');
    back(g0, 'created_at', 3);
    const d0 = L('deal', T[0], G0);
    must(d0.phase === 'end' && d0.why === 'few', '132: 2명인데 판이 시작돼요: ' + JSON.stringify(d0));
    // 4명 판
    const g = L('start', T[0], "'animal'").game, G = `'${g}'`;
    for (const t of T.slice(1)) L('join', t, G);
    must(L('deal', T[1], G).status === 'wait', '132: 2초 전에 나눠 줘요');
    back(g, 'created_at', 3);
    const d = L('deal', T[2], G);
    must(d.phase === 'talk' && d.n === 4 && d.order.length === 4 && !('word' in d) && !('liar' in d), '132: 나눠 주기가 이상하거나 비밀이 보여요: ' + JSON.stringify(d));
    must(L('join', `'${json(`public.pingpong_signup('점검라5', '1234')`).token}'`, G).status === 'late', '132: 나눠 준 뒤에도 들어와요');
    const roles = T.map((t) => L('role', t, G));
    const li = roles.findIndex((r) => r.liar === true);
    must(roles.filter((r) => r.liar).length === 1 && roles.every((r, i) => (i === li ? r.word === null : typeof r.word === 'string' && r.word)), '132: 라이어가 한 명이 아니거나 제시어가 이상해요: ' + JSON.stringify(roles));
    const word = roles.find((r) => !r.liar).word;
    must(+psql(DB, `select count(*) from public.pingpong_liar_words where cat = 'animal' and word = '${word}';`) === 1, '132: 다른 분류 제시어가 나왔어요');
    must(L('vote_open', T[0], G).status === 'too_fast', '132: 설명 없이 바로 투표가 열려요');
    must(L('vote', T[0], G, "'점검라2'").status === 'phase', '132: 투표 열기 전에 투표돼요');
    back(g, 'dealt_at', 17);
    must(L('vote_open', T[0], G).phase === 'vote', '132: 투표가 안 열려요');
    const nick = (i) => `'점검라${i + 1}'`;
    must(L('vote', T[0], G, nick(0)).status === 'bad', '132: 나에게 투표돼요');
    // 모두 라이어에게(라이어는 다른 사람에게)
    for (let i = 0; i < 4; i++) { if (i === 1) must(L('tally', T[0], G).status === 'wait', '132: 모두 투표하기 전·18초 전에 결과가 나와요'); L('vote', T[i], G, nick(i === li ? (li + 1) % 4 : li)); }
    const c0 = T.map(coinsOf);
    const tg = L('tally', T[3], G);
    must(tg.phase === 'guess' && tg.top === `점검라${li + 1}` && !('picks' in tg), '132: 라이어가 뽑혔는데 맞히기가 이상해요: ' + JSON.stringify(tg));
    must(L('guess', T[(li + 1) % 4], G, `'${word}'`).status === 'not_liar', '132: 라이어 아닌 사람이 맞히기를 해요');
    must(L('guess', T[li], G, "'  '").status === 'bad', '132: 빈 글로 맞히기가 돼요');
    const wrong = word + '아님';
    const end = L('guess', T[li], G, `'${wrong}'`);
    must(end.phase === 'end' && end.win === 'city' && end.why === 'missed' && end.word === word && end.liar === `점검라${li + 1}`, '132: 틀렸는데 결과가 이상해요: ' + JSON.stringify(end));
    const c1 = T.map(coinsOf);
    must(c1.every((c, i) => c - c0[i] === (i === li ? 70 : 110)), '132: 4명 판 코인이 30+10n·이긴 쪽 +20+5n이 아니에요: ' + JSON.stringify({ c0, c1, li }));
    must(L('tally', T[0], G).me.coins === (li === 0 ? 70 : 110) && L('tally', T[0], G).me.day_games === 1, '132: 결과의 내 코인·오늘 판 수가 이상해요');
    must(L('guess', T[li], G, `'${word}'`).status === 'phase', '132: 끝난 판에서 또 맞혀요');
    must(end.guess === wrong, '132: 라이어가 쓴 답이 결과에 없어요');
    must(T.map(coinsOf).every((c, i) => c === c1[i]), '132: 끝난 판을 다시 불러서 코인을 또 받아요');
    // 표가 갈림 → 라이어 승 (25초 뒤) · 147: 하루 4000코인
    const quick = (preset) => {
      const q2 = L('start', T[0], "'food'").game, Q = `'${q2}'`;
      for (const t of T.slice(1, 3)) L('join', t, Q);
      if (preset) psql(DB, `update public.pingpong_liar_players set paid_day = (now() at time zone 'Asia/Seoul')::date, coins = 0 from public.pingpong_players p where p.id = player_id and p.nick = '점검라1' and game_id <> '${q2}' and paid_day is null;`);
      back(q2, 'created_at', 3); L('deal', T[0], Q); back(q2, 'dealt_at', 13); L('vote_open', T[0], Q);
      L('vote', T[0], Q, nick(1)); L('vote', T[1], Q, nick(2));
      must(L('tally', T[0], Q).status === 'wait', '132: 8초 전에 결과가 나와요');
      back(q2, 'vote_at', 6);
      must(L('tally', T[0], Q).status === 'wait', '142: 투표 열고 6초인데 결과가 나와요(8초부터)');
      back(q2, 'vote_at', 3);
      return L('tally', T[0], Q);
    };
    const tie = quick(false);
    must(tie.phase === 'end' && tie.win === 'liar' && tie.why === 'tie' && tie.me.coins === (tie.liar === '점검라1' ? 95 : 60), '132: 표가 갈렸을 때 결과·코인이 이상해요: ' + JSON.stringify(tie));
    // 172: 오늘 3993코인을 받았어도 다음 판 코인을 다 받음
    psql(DB, `insert into public.pingpong_liar_games(id, cat, phase) values ('7b000000-0000-4000-8000-000000000000', 'food', 'end');
      insert into public.pingpong_liar_players(game_id, player_id, coins, paid_day) select '7b000000-0000-4000-8000-000000000000', p.id, 3993 - (select coalesce(sum(coins), 0) from public.pingpong_liar_players x where x.player_id = p.id and x.paid_day = (now() at time zone 'Asia/Seoul')::date), (now() at time zone 'Asia/Seoul')::date from public.pingpong_players p where p.nick = '점검라1';`);
    const cap = quick(false);
    must([60, 95].includes(cap.me.coins) && +cap.me.day_coins === 3993 + cap.me.coins && cap.me.day_cap === null, '172: 라이어 하루 한도가 남아 있어요: ' + JSON.stringify(cap.me));
    must(quick(false).me.coins >= 60, '172: 라이어 하루 4000코인이 넘으니 코인을 안 줘요');
    // 주관식 맞히기: 띄어쓰기를 넣어도 맞음 → 라이어 승
    {
      const q3 = L('start', T[1], "'sport'").game, Q = `'${q3}'`;
      for (const t of [T[2], T[3]]) L('join', t, Q);
      back(q3, 'created_at', 3); L('deal', T[1], Q); back(q3, 'dealt_at', 13); L('vote_open', T[1], Q);
      const rs = [1, 2, 3].map((i) => L('role', T[i], Q)), lj = [1, 2, 3][rs.findIndex((r) => r.liar)], w = rs.find((r) => !r.liar).word;
      for (const i of [1, 2, 3]) L('vote', T[i], Q, nick(i === lj ? (i === 1 ? 2 : 1) : lj));
      must(L('tally', T[1], Q).phase === 'guess', '132: (주관식) 라이어가 뽑혔는데 맞히기로 안 가요');
      const ok = L('guess', T[lj], Q, `' ${[...w].join(' ')} '`);
      must(ok.win === 'liar' && ok.why === 'guessed', '132: 띄어쓰기를 넣은 정답이 틀렸다고 나와요: ' + JSON.stringify({ w, ok }));
    }
    // 그만두기 = 코인 없음, 투표 시작 뒤엔 못 그만둠
    const ga = L('start', T[1], "'food'").game;
    must(L('abort', T[1], `'${ga}'`).phase === 'end', '132: 그만두기가 안 돼요');
    // 133 🤪 바보 라이어: 라이어도 같은 분류의 다른 낱말(역할 모양은 시민과 같음) · 뽑히면 진짜 제시어 맞히기 · 결과에 fool·fake · 이상한 모드 X
    {
      must(L('start', T[0], "'food'", "'hack'").status === 'bad', '133: 없는 모드로 판이 만들어져요');
      must(L('start', T[0], "'food'").mode === 'normal', '133: 예전 시작(모드 없음)이 일반이 아니에요');
      const q4 = L('start', T[1], "'animal'", "'fool'").game, Q = `'${q4}'`;
      for (const t of [T[2], T[3]]) L('join', t, Q);
      back(q4, 'created_at', 3); const dd = L('deal', T[1], Q);
      must(dd.mode === 'fool' && !('fool' in dd) && !('fake' in dd), '133: 판 도중에 바보 여부가 보여요: ' + JSON.stringify(dd));
      const rs = [1, 2, 3].map((i) => L('role', T[i], Q));
      must(rs.every((r) => r.liar === false && typeof r.word === 'string' && r.word), '133: 바보 라이어 역할이 시민과 모양이 달라요: ' + JSON.stringify(rs));
      const ws = rs.map((r) => r.word), oi = ws.findIndex((w) => ws.filter((x) => x === w).length === 1);
      must(oi >= 0 && new Set(ws).size === 2, '133: 라이어만 다른 낱말이 아니에요: ' + JSON.stringify(ws));
      must(+psql(DB, `select count(*) from public.pingpong_liar_words where cat = 'animal' and word in ('${ws[0]}', '${ws[1]}', '${ws[2]}');`) === 2, '133: 다른 분류 낱말이 나왔어요');
      const lj = [1, 2, 3][oi], real = ws.find((w, i) => i !== oi);
      back(q4, 'dealt_at', 13); L('vote_open', T[1], Q);
      for (const i of [1, 2, 3]) L('vote', T[i], Q, nick(i === lj ? (i === 1 ? 2 : 1) : lj));
      must(L('tally', T[1], Q).phase === 'guess', '133: 바보 라이어가 뽑혔는데 맞히기로 안 가요');
      const fe = L('guess', T[lj], Q, `'${real}'`);
      must(fe.win === 'liar' && fe.why === 'guessed' && fe.fool === true && fe.fake === ws[oi] && fe.word === real, '133: 바보 라이어 결과가 이상해요: ' + JSON.stringify(fe));
      const q5 = L('start', T[1], "'animal'", "'normal'").game;
      for (const t of [T[2], T[3]]) L('join', t, `'${q5}'`);
      back(q5, 'created_at', 3); L('deal', T[1], `'${q5}'`);
      must([1, 2, 3].map((i) => L('role', T[i], `'${q5}'`)).filter((r) => r.liar).length === 1, '133: 일반 모드인데 라이어가 없어요');
    }
  }
  // 75 🌃 네온 출근길(gaiden): 다른 코스 2개 클리어해야 시작 · 무한모드만 · 60초 전 판은 TOP 10 · 랭킹 열림
  {
    const tn = `'${json(`public.pingpong_signup('점검네온', '1234')`).token}'`;
    must(json(`public.pingpong_commute_start(${tn}, 'gaiden', 'endless', 'roadster', null)`).status === 'locked', '75: 클리어 없이 네온 출근길이 시작됨');
    psql(DB, `update public.pingpong_commute_save s set clears = array['evening'] from public.pingpong_players p where p.id = s.player_id and p.nick = '점검네온';`);
    must(json(`public.pingpong_commute_start(${tn}, 'gaiden', 'endless', 'roadster', null)`).status === 'locked', '178: 출근길 없이 네온 출근길이 시작됨');
    psql(DB, `update public.pingpong_commute_save s set clears = array['morning'] from public.pingpong_players p where p.id = s.player_id and p.nick = '점검네온';`);
    must(json(`public.pingpong_commute_start(${tn}, 'gaiden', 'normal', 'roadster', null)`).status === 'bad', '75: 네온 출근길 일반 모드가 시작됨');
    const st = json(`public.pingpong_commute_start(${tn}, 'gaiden', 'endless', 'roadster', null)`);
    must(st.status === 'ok' && st.run, '75: 네온 출근길 시작 실패 ' + JSON.stringify(st));
    psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '40 seconds' where id = '${st.run}';`);
    const fi = json(`public.pingpong_commute_finish(${tn}, '${st.run}', 35.4, '{}'::jsonb)`);
    const BST = +psql(DB, `select public.pingpong__boost_pct(now());`); // 77: 🎉 이번 주 +150% 기간이면 150, 끝나면 0
    must(fi.status === 'ok' && fi.coins === (BST ? 68 : 27) && fi.top_new === true && fi.save.best.gaiden === 35.4, '75: 네온 출근길 판 끝 ' + JSON.stringify(fi).slice(0, 300));
    const bd = json(`public.pingpong_commute_board(${tn}, 'gaiden')`);
    must(bd.status === 'ok' && bd.top.length === 1 && bd.top[0].me, '75: 네온 출근길 랭킹 ' + JSON.stringify(bd).slice(0, 300));
    // 75 업적: 170초 버티면 네온 출근(클리어)·한 바퀴 더, 1.3배(436.8초)는 아직 · 107: 무한모드 170초 = 113코인(1.5초에 1) × 로드스터 1.2 = 135
    const st2 = json(`public.pingpong_commute_start(${tn}, 'gaiden', 'endless', 'roadster', null)`);
    psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '175 seconds' where id = '${st2.run}';`);
    const f2 = json(`public.pingpong_commute_finish(${tn}, '${st2.run}', 170, '{}'::jsonb)`);
    const ids = (f2.new || []).map((n) => n.id);
    must(f2.status === 'ok' && f2.coins === (BST ? 338 : 135) && ids.includes('cm_neon') && ids.includes('cm_neon_lap') && !ids.includes('cm_neon_max'), '75: 네온 출근길 업적 ' + JSON.stringify(f2.new));
  }
  // 뽑기용 코인은 운영자처럼 직접 넣는다
  psql(DB, `update public.pingpong_players set coins = 5000 where nick = '점검봇';`);
  const g = json(`public.pingpong_gacha(${tk}, 'char', 10)`);
  must(g.status === 'ok', '캐릭터 뽑기 10회 실패: ' + JSON.stringify(g).slice(0, 200));
  // 25 무료 뽑기 50회: 무료 횟수부터 쓰고(코인 그대로), 다 쓰면 코인
  must(g.free === 40 && g.player.coins === 5000 && g.used_free === true, '무료 뽑기가 이상해요: ' + JSON.stringify({ free: g.free, coins: g.player.coins }));
  psql(DB, `update public.pingpong_players set free_pulls = 0 where nick = '점검봇';`);
  const g2 = json(`public.pingpong_gacha(${tk}, 'arena', 1)`);
  must(g2.status === 'ok' && g2.free === 0 && g2.player.coins === 4900, '무료를 다 쓴 뒤 코인 뽑기가 이상해요: ' + JSON.stringify({ s: g2.status, free: g2.free, coins: g2.player?.coins }));
  const b = json(`public.pingpong_buy(${tk}, 'paddle_gold', 'coins')`);
  must(['ok', 'owned'].includes(b.status), '직접 구매 실패: ' + JSON.stringify(b).slice(0, 200));
  must(json(`public.pingpong_equip(${tk}, 'paddle', 'paddle_gold')`).status === 'ok', '장착 실패');
  // 119 👕 옷 세트: 저장 = 지금 장착 복사 · 아이콘은 정해진 것만 · 입기 = 가진 것만(없는 것은 skipped, 그 칸 그대로)
  must(json(`public.pingpong_outfit_set_save(${tk}, 1, '아무글')`).status === 'bad', '119: 정해진 아이콘이 아닌데 저장돼요');
  must(json(`public.pingpong_outfit_set_wear(${tk}, 2)`).status === 'empty', '119: 빈 칸 입기가 empty가 아니에요');
  const os1 = json(`public.pingpong_outfit_set_save(${tk}, 1, '😎')`);
  must(os1.status === 'ok' && os1.sets[0]?.look?.paddle === 'paddle_gold' && os1.sets[0].icon === '😎', '119: 옷 세트 저장이 이상해요: ' + JSON.stringify(os1).slice(0, 200));
  must(json(`public.pingpong_outfit_set_icon(${tk}, 1, '🔥')`).sets?.[0]?.icon === '🔥', '119: 아이콘 바꾸기 실패');
  const headBefore = json(`public.pingpong_equip(${tk}, 'paddle', null)`).player.equip.head;
  psql(DB, `update public.pingpong_outfit_sets s set look = look || '{"head":"head_gone_zz"}' from public.pingpong_players p where s.player_id = p.id and p.nick = '점검봇';`);
  const ow = json(`public.pingpong_outfit_set_wear(${tk}, 1)`);
  must(ow.status === 'ok' && ow.player.equip.paddle === 'paddle_gold' && ow.player.equip.head === headBefore && JSON.stringify(ow.skipped) === '["head_gone_zz"]',
    '119: 옷 세트 입기가 이상해요(가진 것만·없는 것은 skipped): ' + JSON.stringify(ow).slice(0, 240));
  // 122 🏢 집 사기: 가격은 서버(원룸 2,980·투룸 6,980·쓰리룸 14,980, 148) · 한 채만(사면 이사, 코인 안 돌려줌) · 같은 집 same · 모르는 집 bad · 모자라면 coins
  {
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 7000 where nick = '점검봇';`);
    must(json(`public.pingpong_home_get(${tk})`).house === null, '122: 처음인데 집이 있어요');
    must(json(`public.pingpong_home_buy(${tk}, '9-Z')`).status === 'bad', '122: 없는 집이 사져요');
    const h1 = json(`public.pingpong_home_buy(${tk}, '1-A')`);
    must(h1.status === 'ok' && h1.coins === 4020 && h1.price === 2980 && h1.moved_from === null, '122: 원룸 사기가 이상해요: ' + JSON.stringify(h1));
    must(json(`public.pingpong_home_buy(${tk}, '1-A')`).status === 'same', '122: 같은 집을 또 사져요');
    const h2 = json(`public.pingpong_home_buy(${tk}, '2-A')`);
    must(h2.status === 'coins' && h2.price === 6980, '122: 코인이 모자란데 투룸이 사져요: ' + JSON.stringify(h2));
    psql(DB, `update public.pingpong_players set coins = 7000 where nick = '점검봇';`);
    const h3 = json(`public.pingpong_home_buy(${tk}, '2-A')`);
    must(h3.status === 'ok' && h3.coins === 20 && h3.moved_from === '1-A', '122: 이사가 이상해요: ' + JSON.stringify(h3));
    const hg = json(`public.pingpong_home_get(${tk})`);
    must(hg.house === '2-A' && hg.moves === 1, '122: 이사 뒤 내 집이 이상해요: ' + JSON.stringify(hg));
    must(psql(DB, `select count(*) from public.pingpong_coin_log l join public.pingpong_players p on p.id = l.player_id where p.nick = '점검봇' and l.src = 'home_buy';`).trim() === '2', '122: 코인 기록(home_buy)이 2줄이 아니에요');
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 123 🛋️ 가구 사기(값은 136에서 2배): 가격은 서버 · 🎁 스타터팩(3,000, 8개) 한 번만 · 같은 가구 여러 개(40까지) · 판매 중지 off · 모르는 것 bad · 모자라면 coins
  {
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 4000 where nick = '점검봇';`);
    const g0 = json(`public.pingpong_furn_get(${tk})`);
    must(g0.status === 'ok' && JSON.stringify(g0.furn) === '{}' && g0.starter === false, '123: 처음인데 가구가 있어요: ' + JSON.stringify(g0));
    must(json(`public.pingpong_furn_buy(${tk}, 'sofa_zz')`).status === 'bad', '123: 없는 가구가 사져요');
    const s1 = json(`public.pingpong_furn_buy(${tk}, 'starter')`);
    must(s1.status === 'ok' && s1.coins === 1000 && s1.price === 3000 && s1.starter === true && s1.furn.bed === 1 && s1.furn.frame === 1 && !s1.furn.frameB && Object.keys(s1.furn).length === 8,
      '123: 스타터팩이 이상해요: ' + JSON.stringify(s1));
    must(json(`public.pingpong_furn_buy(${tk}, 'starter')`).status === 'had', '123: 스타터팩을 또 사져요');
    const b1 = json(`public.pingpong_furn_buy(${tk}, 'chair')`);
    must(b1.status === 'ok' && b1.coins === 700 && b1.furn.chair === 2, '123: 의자 하나 더 사기가 이상해요: ' + JSON.stringify(b1));
    const b2 = json(`public.pingpong_furn_buy(${tk}, 'bed')`);
    must(b2.status === 'coins' && b2.price === 1000 && b2.coins === 700, '123: 코인이 모자란데 침대가 사져요: ' + JSON.stringify(b2));
    psql(DB, `update public.pingpong_furniture set on_sale = false where id = 'plant';`);
    must(json(`public.pingpong_furn_buy(${tk}, 'plant')`).status === 'off', '123: 판매 중지 가구가 사져요');
    must(JSON.stringify(json(`public.pingpong_furn_get(${tk})`).off) === '["plant"]', '123: 판매 중지 목록이 이상해요');
    psql(DB, `update public.pingpong_furniture set on_sale = true where id = 'plant';`);
    psql(DB, `update public.pingpong_home_furn f set n = 40 from public.pingpong_players p where f.player_id = p.id and p.nick = '점검봇' and f.furn_id = 'chair';`);
    must(json(`public.pingpong_furn_buy(${tk}, 'chair')`).status === 'max', '123: 40개 넘게 사져요');
    must(psql(DB, `select count(*) from public.pingpong_coin_log l join public.pingpong_players p on p.id = l.player_id where p.nick = '점검봇' and l.src = 'furn_buy';`).trim() === '2', '123: 코인 기록(furn_buy)이 2줄이 아니에요');
    must(json(`public.pingpong_furn_get('')`).status === 'no_session', '123: 로그인 없이 가구가 보여요');
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 192 🏠 이웃의 가구: 그 단골의 다섯 번째 부탁까지 끝낸 사람만 · 500코인 · 여러 개 살 수 있음
  {
    const who = `(select id from public.pingpong_players where nick = '점검봇')`, c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    const buy = (id) => json(`public.pingpong_furn_buy(${tk}, '${id}')`), coins = (n) => psql(DB, `update public.pingpong_players set coins = ${n} where nick = '점검봇';`);
    coins(1200);
    must(buy('clockBag').status === 'locked', '192: 부탁을 안 끝냈는데 이웃의 가구가 사져요');
    psql(DB, `insert into public.pingpong_npc(player_id, npc_id, step) values (${who}, 'late', 4), (${who}, 'baker', 5);`);
    must(buy('clockBag').status === 'locked', '192: 네 번째까지만 끝냈거나 다른 단골을 끝냈는데 사져요');
    psql(DB, `update public.pingpong_npc set step = 5 where player_id = ${who} and npc_id = 'late';`);
    const a = buy('clockBag'), b = buy('clockBag'), c = buy('clockMask');
    must(a.status === 'ok' && a.price === 500 && a.coins === 700 && a.furn.clockBag === 1 && b.coins === 200 && b.furn.clockBag === 2, '192: 시계 사기가 이상해요: ' + JSON.stringify([a, b]));
    must(c.status === 'coins' && c.price === 500, '192: 코인이 모자란데 시계가 사져요: ' + JSON.stringify(c));
    must(buy('clockWood').status === 'coins', '192: 나무 시계가 없어요');
    // 193 펭귄·눈사람 아이 가구: 저마다 그 단골을 끝내야 · 산 것은 집에 놓을 수 있음(가진 개수까지)
    coins(1100); must(buy('mirrorBall').status === 'locked' && buy('hideBucket').status === 'locked', '193: 다른 단골의 가구가 사져요');
    psql(DB, `insert into public.pingpong_npc(player_id, npc_id, step) values (${who}, 'penguin', 5), (${who}, 'snowkid', 4);`);
    const m = buy('mirrorBall'); must(m.status === 'ok' && m.price === 500 && m.coins === 600 && buy('penguinRack').status === 'ok' && buy('miniSnowman').status === 'locked', '193: 펭귄 가구 사기가 이상해요: ' + JSON.stringify(m));
    // 194 낚시 영감·고양이 집사 가구
    coins(1100); must(buy('fishChair').status === 'locked' && buy('catTower').status === 'locked', '194: 다른 단골의 가구가 사져요');
    psql(DB, `insert into public.pingpong_npc(player_id, npc_id, step) values (${who}, 'angler', 5), (${who}, 'butler', 5);`);
    for (const id of ['fishChair', 'fishBucket', 'catTower', 'silverDish']) { coins(600); const r = buy(id); must(r.status === 'ok' && r.price === 500 && r.coins === 100, `194: ${id} 사기가 이상해요: ` + JSON.stringify(r)); }
    // 195 김제빵·별 보는 사람 가구 (김제빵은 위에서 이미 5단계)
    coins(1100); must(buy('starLamp').status === 'locked' && buy('starScope').status === 'locked', '195: 다른 단골의 가구가 사져요');
    psql(DB, `update public.pingpong_npc set step = 4 where player_id = ${who} and npc_id = 'baker';`); must(buy('breadOven').status === 'locked', '195: 네 번째까지만 끝냈는데 빵 오븐이 사져요');
    psql(DB, `update public.pingpong_npc set step = 5 where player_id = ${who} and npc_id = 'baker'; insert into public.pingpong_npc(player_id, npc_id, step) values (${who}, 'star', 5);`);
    for (const id of ['breadOven', 'breadCushion', 'starLamp', 'starScope']) { coins(600); const r = buy(id); must(r.status === 'ok' && r.price === 500 && r.coins === 100, `195: ${id} 사기가 이상해요: ` + JSON.stringify(r)); }
    const h0 = psql(DB, `select lver from public.pingpong_home where player_id = ${who};`).trim();
    if (h0) { const sv = (l) => json(`public.pingpong_home_save(${tk}, '${JSON.stringify(l)}'::jsonb)`), one = { f: 'mirrorBall', x: 0, z: 0, r: 0, t: 0 }; must(sv([one]).status === 'ok' && sv([one, { ...one, x: 2 }]).status === 'not_owned' && sv([{ ...one, f: 'hideBucket' }]).status === 'not_owned', '193: 이웃의 가구 놓기가 이상해요'); psql(DB, `update public.pingpong_home set layout = '[]', lver = ${+h0} where player_id = ${who};`); }
    psql(DB, `delete from public.pingpong_npc where player_id = ${who}; delete from public.pingpong_home_furn where player_id = ${who} and (furn_id like 'clock%' or furn_id in ('mirrorBall', 'penguinRack', 'fishChair', 'fishBucket', 'catTower', 'silverDish', 'breadOven', 'breadCushion', 'starLamp', 'starScope')); update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 124 ✏️ 꾸미기 저장: 가진 개수 안 · 집 바닥 안 · 정수만 · 40개까지 · 이사하면 비움 (점검봇은 위 122에서 2-A 집, 123에서 스타터팩 + 의자 40)
  {
    const save = (l) => json(`public.pingpong_home_save(${tk}, '${JSON.stringify(l)}'::jsonb)`);
    const s1 = save([{ f: 'bed', x: 4, z: -4, r: 1 }, { f: 'chair', x: 1, z: 1, r: 0, junk: 'zz' }, { f: 'frame', x: -20, z: 2, r: 1 }]);
    must(s1.status === 'ok' && s1.layout.length === 3 && s1.layout[1].junk === undefined && s1.layout[0].t === 0 && s1.lver >= 1, '124: 꾸미기 저장이 이상해요: ' + JSON.stringify(s1));
    const g = json(`public.pingpong_home_get(${tk})`);
    must(g.layout.length === 3 && g.layout[0].f === 'bed' && g.lver === s1.lver, '124: 저장한 배치가 안 불러와져요: ' + JSON.stringify(g));
    must(save([{ f: 'bed', x: 0, z: 0 }, { f: 'bed', x: 8, z: 0 }]).status === 'not_owned', '124: 가진 것보다 많이 놓여요');
    must(save([{ f: 'frameB', x: 0, z: 0 }]).status === 'not_owned', '124: 안 가진 가구가 놓여요');
    must(save([{ f: 'sofa_zz', x: 0, z: 0 }]).status === 'bad', '124: 모르는 가구가 놓여요');
    must(save([{ f: 'starter', x: 0, z: 0 }]).status === 'bad', '124: 스타터팩이 가구로 놓여요');
    must(save([{ f: 'chair', x: 99, z: 0 }]).status === 'bad', '124: 집 밖에 놓여요');
    must(save([{ f: 'chair', x: 1.5, z: 0 }]).status === 'bad', '124: 정수가 아닌 자리가 놓여요');
    must(save([{ f: 'chair', x: 0, z: 0, r: 7 }]).status === 'bad', '124: 이상한 돌리기가 놓여요');
    must(save([{ f: 'chair', x: 1e30, z: 0 }]).status === 'bad', '124: 아주 큰 숫자에서 오류가 나요');
    must(json(`public.pingpong_home_save(${tk}, '{"a":1}'::jsonb)`).status === 'bad', '124: 목록이 아닌 것이 저장돼요');
    must(save(Array.from({ length: 41 }, (_, i) => ({ f: 'chair', x: (i % 9) - 4, z: 0 }))).status === 'too_many', '124: 40개 넘게 놓여요');
    must(save(Array.from({ length: 40 }, (_, i) => ({ f: 'chair', x: (i % 9) - 4, z: 0 }))).status === 'ok', '124: 의자 40개가 안 놓여요');
    must(json(`public.pingpong_home_save('', '[]'::jsonb)`).status === 'no_session', '124: 로그인 없이 저장돼요');
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 3000 where nick = '점검봇';`);
    must(json(`public.pingpong_home_buy(${tk}, '1-B')`).status === 'ok', '124: 이사가 안 돼요');
    const g2 = json(`public.pingpong_home_get(${tk})`);
    must(g2.house === '1-B' && g2.layout.length === 0, '124: 이사했는데 가구가 그대로 놓여 있어요: ' + JSON.stringify(g2));
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
    const n0 = json(`public.pingpong_signup('점검집없음', '1234')`).token;
    must(json(`public.pingpong_home_save('${n0}', '[]'::jsonb)`).status === 'no_house', '124: 집이 없는데 저장돼요');
  }
  // 125 🎨 벽지·바닥 사기: 14개 · 1,000코인(136에서 2배) · 하나만(두 번째 had) · 가구 40개 규칙은 그대로
  {
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    must(psql(DB, `select count(*) from public.pingpong_furniture where id like 'w\\_%' or id like 'f\\_%';`).trim() === '14', '125: 벽지·바닥이 14개가 아니에요');
    psql(DB, `update public.pingpong_players set coins = 1300 where nick = '점검봇';`);
    const w1 = json(`public.pingpong_furn_buy(${tk}, 'w_pong')`);
    must(w1.status === 'ok' && w1.price === 1000 && w1.coins === 300 && w1.furn.w_pong === 1, '125: 벽지 사기가 이상해요: ' + JSON.stringify(w1));
    psql(DB, `update public.pingpong_players set coins = 1300 where nick = '점검봇';`);
    must(json(`public.pingpong_furn_buy(${tk}, 'w_pong')`).status === 'had', '125: 같은 벽지가 두 번 사져요');
    must(json(`public.pingpong_furn_buy(${tk}, 'f_zz')`).status === 'bad', '125: 없는 바닥이 사져요');
    psql(DB, `update public.pingpong_players set coins = 900 where nick = '점검봇';`);
    must(json(`public.pingpong_furn_buy(${tk}, 'f_table')`).status === 'coins', '125: 코인이 모자란데 바닥이 사져요');
    psql(DB, `update public.pingpong_players set coins = 1300 where nick = '점검봇';`);
    const f1 = json(`public.pingpong_furn_buy(${tk}, 'f_table')`);
    must(f1.status === 'ok' && f1.furn.f_table === 1 && f1.furn.w_pong === 1, '125: 바닥 사기가 이상해요: ' + JSON.stringify(f1));
    must(json(`public.pingpong_furn_buy(${tk}, 'chair')`).status === 'max', '125: 가구 40개 규칙이 바뀌었어요');
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 135 🎨 방마다 벽지·바닥: 가진 것만 · 방 수 안 · w는 w_*, f는 f_* · 모르는 칸 버림 · 벽지를 가구로 못 놓음 · 이사하면 비움 (점검봇 = 1-B 원룸, 125에서 w_pong·f_table 가짐)
  {
    const dk = (d) => json(`public.pingpong_home_deco(${tk}, '${JSON.stringify(d)}'::jsonb)`);
    const d1 = dk([{ w: 'w_pong', f: 'f_table', junk: 1 }]);
    must(d1.status === 'ok' && JSON.stringify(d1.deco) === '[{"f":"f_table","w":"w_pong"}]', '135: 벽지·바닥 저장이 이상해요: ' + JSON.stringify(d1));
    must(JSON.stringify(json(`public.pingpong_home_get(${tk})`).deco) === JSON.stringify(d1.deco), '135: 저장한 벽지·바닥이 안 불러와져요');
    must(dk([{ w: 'w_dot' }]).status === 'not_owned', '135: 안 가진 벽지가 붙어요');
    must(dk([{ w: 'f_table' }]).status === 'bad', '135: 바닥이 벽지 칸에 붙어요');
    must(dk([{ f: 'chair' }]).status === 'bad', '135: 가구가 바닥 칸에 붙어요');
    must(dk([{}, {}]).status === 'bad', '135: 원룸에 방 2개가 저장돼요');
    must(JSON.stringify(dk([null]).deco) === '[{}]', '135: 빈 방(처음 모습)이 이상해요');
    must(json(`public.pingpong_home_save(${tk}, '[{"f":"w_pong","x":0,"z":0}]'::jsonb)`).status === 'bad', '135: 벽지가 가구로 놓여요');
    must(json(`public.pingpong_home_deco('', '[]'::jsonb)`).status === 'no_session', '135: 로그인 없이 저장돼요');
    dk([{ w: 'w_pong' }]);
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 3000 where nick = '점검봇';`);
    must(json(`public.pingpong_home_buy(${tk}, '1-A')`).status === 'ok', '135: 이사가 안 돼요');
    must(JSON.stringify(json(`public.pingpong_home_get(${tk})`).deco) === '[]', '135: 이사했는데 벽지가 그대로예요');
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 136 🛋️ 새 가구 18 + 세트 묶음(set_pong 4,400 · set_winter 5,400, 한 번만) · 가구 값 2배 · 묶음은 furn에 안 보이고 sets로 · 묶음 id는 가구로 못 놓음 (점검봇 = 1-A, 135에서 이사)
  {
    must(psql(DB, `select count(*) from public.pingpong_furniture where id in ('sofa','coffeeTable','bookshelf','coatRack','tvStand','drawers','dining','wallClock','set_pong','ppTable','netDivider','ballLamp','paddleChair','scoreClock','set_winter','fireplace','rockingChair','furRug','firewood','wallShelf');`).trim() === '20', '136: 새 가구가 20줄이 아니에요');
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 10000 where nick = '점검봇';`);
    const p1 = json(`public.pingpong_furn_buy(${tk}, 'set_pong')`);
    must(p1.status === 'ok' && p1.price === 4400 && p1.coins === 5600 && JSON.stringify(p1.sets) === '["set_pong"]' && p1.furn.ppTable === 1 && p1.furn.scoreClock === 1 && !('set_pong' in p1.furn) && p1.starter === true,
      '136: 탁구장 세트 사기가 이상해요: ' + JSON.stringify(p1));
    must(json(`public.pingpong_furn_buy(${tk}, 'set_pong')`).status === 'had', '136: 세트를 또 사져요');
    const p2 = json(`public.pingpong_furn_buy(${tk}, 'ppTable')`);
    must(p2.status === 'ok' && p2.price === 1800 && p2.furn.ppTable === 2, '136: 탁구대 탁자 하나 더 사기가 이상해요: ' + JSON.stringify(p2));
    const p3 = json(`public.pingpong_furn_buy(${tk}, 'fireplace')`);
    must(p3.status === 'ok' && p3.price === 2500 && p3.coins === 1300, '136: 벽난로 값이 이상해요: ' + JSON.stringify(p3));
    const g1 = json(`public.pingpong_furn_get(${tk})`);
    must(JSON.stringify(g1.sets) === '["set_pong"]' && g1.furn.fireplace === 1 && !('starter' in g1.furn), '136: 가진 가구 목록이 이상해요: ' + JSON.stringify(g1));
    must(json(`public.pingpong_home_save(${tk}, '[{"f":"set_pong","x":0,"z":0}]'::jsonb)`).status === 'bad', '136: 세트 묶음이 가구로 놓여요');
    const sv = json(`public.pingpong_home_save(${tk}, '[{"f":"ballLamp","x":0,"z":0},{"f":"ppTable","x":0,"z":0}]'::jsonb)`);
    must(sv.status === 'ok', '136: 새 가구 저장이 안 돼요: ' + JSON.stringify(sv));
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 137 🏆 전시 6-1: 가구 3줄(1,200 · 1,600 · 800) · 🏓 벽걸이 p = 가진 탁구채만(빨강은 누구나, 빈 칸 null) · 다른 가구의 p는 버림 · 4칸 이상·숫자 bad
  {
    must(psql(DB, `select string_agg(id || '=' || price, ',' order by sort) from public.pingpong_furniture where id in ('paddleRack','trophyCase','recordFrame');`).trim() === 'paddleRack=1200,trophyCase=1600,recordFrame=800', '137: 전시 가구 값이 이상해요');
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 5000 where nick = '점검봇';`);
    const b1 = json(`public.pingpong_furn_buy(${tk}, 'paddleRack')`);
    must(b1.status === 'ok' && b1.price === 1200 && b1.coins === 3800, '137: 탁구채 벽걸이 사기가 이상해요: ' + JSON.stringify(b1));
    psql(DB, `insert into public.pingpong_inventory(player_id, item_id) select id, 'paddle_gold' from public.pingpong_players where nick = '점검봇' on conflict do nothing;
      delete from public.pingpong_inventory v using public.pingpong_players p where v.player_id = p.id and p.nick = '점검봇' and v.item_id = 'paddle_pan';`);
    const s1 = json(`public.pingpong_home_save(${tk}, '[{"f":"paddleRack","x":0,"z":-8,"r":0,"p":["paddle_gold",null,"paddle_red"]},{"f":"ppTable","x":0,"z":0,"p":["paddle_gold"]}]'::jsonb)`);
    must(s1.status === 'ok' && JSON.stringify(s1.layout[0].p) === '["paddle_gold",null,"paddle_red"]',
      '137: 벽걸이 탁구채 저장이 이상해요: ' + JSON.stringify(s1));
    must(!('p' in (s1.layout?.[1] || {})), '137: 다른 가구에 p가 저장돼요: ' + JSON.stringify(s1));
    const s2 = json(`public.pingpong_home_save(${tk}, '[{"f":"paddleRack","x":0,"z":-8,"p":["paddle_pan"]}]'::jsonb)`);
    must(s2.status === 'not_owned' && s2.f === 'paddle_pan', '137: 안 가진 탁구채가 걸려요: ' + JSON.stringify(s2));
    must(json(`public.pingpong_home_save(${tk}, '[{"f":"paddleRack","x":0,"z":-8,"p":["paddle_red","paddle_red","paddle_red","paddle_red"]}]'::jsonb)`).status === 'bad', '137: 탁구채 4칸이 돼요');
    must(json(`public.pingpong_home_save(${tk}, '[{"f":"paddleRack","x":0,"z":-8,"p":[1]}]'::jsonb)`).status === 'bad', '137: 탁구채 칸에 숫자가 돼요');
    must(json(`public.pingpong_home_save(${tk}, '[{"f":"paddleRack","x":0,"z":-8,"p":["ball_red"]}]'::jsonb)`).status === 'bad', '137: 탁구채가 아닌 것이 걸려요');
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 138 🐟 수조: 큰 수조 2,000 · 수조 번호 n(없으면·겹치면 빈 번호) · 가방에서 넣으면 가방 −1 · 작은 3·큰 8 · 놓인 수조만 · 놓아주기 = 지움(코인 없음)
  {
    must(psql(DB, `select price from public.pingpong_furniture where id = 'tankBig';`).trim() === '2000', '138: 큰 수조 값이 이상해요');
    const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
    psql(DB, `update public.pingpong_players set coins = 5000 where nick = '점검봇';`);
    const b1 = json(`public.pingpong_furn_buy(${tk}, 'tankBig')`);
    must(b1.status === 'ok' && b1.price === 2000 && b1.coins === 3000, '138: 큰 수조 사기가 이상해요: ' + JSON.stringify(b1));
    psql(DB, `insert into public.pingpong_home_furn(player_id, furn_id, n) select id, 'tank', 2 from public.pingpong_players where nick = '점검봇' on conflict (player_id, furn_id) do update set n = greatest(pingpong_home_furn.n, 2);`);
    const s1 = json(`public.pingpong_home_save(${tk}, '[{"f":"tank","x":-4,"z":0},{"f":"tank","x":4,"z":0,"n":1},{"f":"tankBig","x":0,"z":-4,"n":7},{"f":"rug","x":0,"z":4,"n":3}]'::jsonb)`);
    must(s1.status === 'ok' && s1.layout[0].n === 2 && s1.layout[1].n === 1 && s1.layout[2].n === 7 && !('n' in s1.layout[3]), '138: 수조 번호가 이상해요: ' + JSON.stringify(s1));
    psql(DB, `delete from public.pingpong_home_fish h using public.pingpong_players p where h.player_id = p.id and p.nick = '점검봇';
      insert into public.pingpong_fish_bag(player_id, fish_id, q, n) select id, 'mackerel', 2, 4 from public.pingpong_players where nick = '점검봇'
        on conflict (player_id, fish_id, q) do update set n = 4;`);
    const put = (k, n, f = 'mackerel', q = 2) => json(`public.pingpong_home_tank(${tk}, 'put', '${k}', ${n}, '${f}', ${q})`);
    const p1 = put('tank', 1);
    must(p1.status === 'ok' && p1.fish.length === 1 && p1.fish[0].k === 'tank' && p1.fish[0].n === 1 && p1.bag.find((b) => b.id === 'mackerel' && b.q === 2)?.n === 3, '138: 수조에 넣기가 이상해요: ' + JSON.stringify(p1));
    const p4 = put('tank', 1);
    must(p4.status === 'full' && p4.max === 1, '138: 작은 수조에 2마리가 들어가요: ' + JSON.stringify(p4));
    must(put('tank', 3).status === 'no_tank', '138: 안 놓인 수조에 넣어져요');
    must(put('tankBig', 1).status === 'no_tank', '138: 번호가 다른 수조에 넣어져요');
    must(put('tankBig', 7, 'mackerel', 1).status === 'no_fish', '138: 가방에 없는 별로 넣어져요');
    must(put('tankBig', 7).status === 'ok' && put('tankBig', 7).status === 'ok', '138: 큰 수조에 못 넣어요');
    must(json(`public.pingpong_home_tank(${tk}, 'put', 'bed', 1, 'mackerel', 2)`).status === 'bad', '138: 수조가 아닌 가구에 넣어져요');
    const l = json(`public.pingpong_home_tank(${tk}, 'list')`);
    must(l.status === 'ok' && l.fish.length === 3, '138: 수조 목록이 이상해요: ' + JSON.stringify(l));
    const f1 = json(`public.pingpong_home_tank(${tk}, 'free', p_id => ${l.fish[0].id})`);
    must(f1.status === 'ok' && f1.fish.length === 2, '138: 놓아주기가 이상해요: ' + JSON.stringify(f1));
    must(json(`public.pingpong_home_tank(${tk}, 'free', p_id => ${l.fish[0].id})`).status === 'no_fish', '138: 같은 물고기를 두 번 놓아줘요');
    must(psql(DB, `select coalesce(sum(n), 0) from public.pingpong_fish_bag b join public.pingpong_players p on p.id = b.player_id where p.nick = '점검봇' and b.fish_id = 'mackerel' and b.q = 2;`).trim() === '1', '138: 놓아준 물고기가 가방으로 돌아와요');
    must(json(`public.pingpong_home_tank(${tk}, 'free', p_id => ${l.fish[1].id})`).status === 'ok', '138: 큰 수조 놓아주기 실패'); // 큰 수조 1마리 남김
    // 🎒 한 마리씩: 가방 속 그 물고기(p_id)를 넣으면 cm·잡은 때가 수조로 옮겨 감
    const oid = psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, q, n) select id, 'mackerel', 1, 2 from public.pingpong_players where nick = '점검봇'
        on conflict (player_id, fish_id, q) do update set n = 2;
      insert into public.pingpong_fish_one(player_id, fish_id, q, cm) select id, 'mackerel', 1, 77.7 from public.pingpong_players where nick = '점검봇' returning id;`).trim().split('\n')[0];
    const pi = json(`public.pingpong_home_tank(${tk}, 'put', 'tankBig', 7, p_id => ${+oid})`);
    const mk1 = pi.bag?.find((b) => b.id === 'mackerel' && b.q === 1);
    must(pi.status === 'ok' && pi.fish.some((h) => +h.cm === 77.7 && h.c && h.f === 'mackerel' && h.q === 1) && mk1?.n === 1 && mk1.one.length === 0, '138: 한 마리 골라 수조에 넣기가 이상해요: ' + JSON.stringify(pi).slice(0, 400));
    must(json(`public.pingpong_home_tank(${tk}, 'put', 'tankBig', 7, p_id => ${+oid})`).status === 'no_fish', '138: 같은 물고기를 두 번 넣어요');
    must(put('tankBig', 7, 'mackerel', 1).status === 'ok', '138: 크기 모름 물고기를 못 넣어요');
    must(put('tankBig', 7, 'mackerel', 2).status === 'full', '138: 큰 수조에 4마리가 들어가요');
    must(put('tank', 1, 'mackerel', 1).status === 'no_fish', '138: 가방에 없는 크기 모름 물고기가 넣어져요');
    // 수조를 치워도 물고기는 남음 → 같은 번호를 다시 놓으면 그대로
    must(json(`public.pingpong_home_save(${tk}, '[]'::jsonb)`).status === 'ok', '138: 빈 집 저장 실패');
    must(json(`public.pingpong_home_tank(${tk}, 'list')`).fish.length === 3, '138: 수조를 치우니 물고기가 사라져요');
    psql(DB, `delete from public.pingpong_home_fish h using public.pingpong_players p where h.player_id = p.id and p.nick = '점검봇';
      delete from public.pingpong_fish_bag b using public.pingpong_players p where b.player_id = p.id and p.nick = '점검봇';`);
    psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
  }
  // 139·156 🚗 내 차: 09시 차 6대 중 · 가진 차만(로드스터는 누구나) · 집 없어도 · 처음 = 로드스터 · 이사해도 그대로
  {
    const ck = (c) => json(`public.pingpong_home_car(${tk}, '${c}')`);
    const cars0 = psql(DB, `select coalesce(array_to_string(cars, ','), 'roadster') from public.pingpong_commute_save s join public.pingpong_players p on p.id = s.player_id where p.nick = '점검봇';`).trim() || 'roadster';
    psql(DB, `insert into public.pingpong_commute_save(player_id, cars) select id, array['roadster'] from public.pingpong_players where nick = '점검봇' on conflict (player_id) do update set cars = excluded.cars;`);
    must(json(`public.pingpong_home_get(${tk})`).car === 'roadster', '139: 처음 차가 로드스터가 아니에요');
    must(ck('suv').status === 'not_owned', '139: 안 가진 차가 세워져요');
    must(ck('tank').status === 'bad', '139: 없는 차가 세워져요');
    must(ck('roadster').status === 'ok', '139: 로드스터를 못 세워요');
    psql(DB, `insert into public.pingpong_commute_save(player_id, cars) select id, array['roadster','suv'] from public.pingpong_players where nick = '점검봇' on conflict (player_id) do update set cars = excluded.cars;`);
    const k1 = ck('suv');
    must(k1.status === 'ok' && k1.car === 'suv' && json(`public.pingpong_home_get(${tk})`).car === 'suv', '139: SUV 세우기가 이상해요: ' + JSON.stringify(k1));
    must(json(`public.pingpong_home_car('', 'suv')`).status === 'no_session', '139: 로그인 없이 세워져요');
    { // 156: 집이 없어도 고를 수 있고, 예전에 집에서 고른 차(home.car)도 이어짐
      const own = (q) => psql(DB, q).trim(), who = `(select id from public.pingpong_players where nick = '점검봇')`;
      own(`update public.pingpong_commute_save set ride = null where player_id = ${who};`);
      must(json(`public.pingpong_home_get(${tk})`).car === 'suv', '156: 예전에 집에서 고른 차가 사라져요');
      const h0 = json(`public.pingpong_home_get(${tk})`);
      own(`create table public.zz_home_keep as select * from public.pingpong_home where player_id = ${who}; delete from public.pingpong_home where player_id = ${who};`);
      try {
        const n0 = json(`public.pingpong_home_get(${tk})`); must(n0.house === null && n0.car === 'roadster', '156: 집 없는 사람의 처음 차가 이상해요: ' + JSON.stringify(n0));
        must(ck('suv').status === 'ok' && json(`public.pingpong_home_get(${tk})`).car === 'suv', '156: 집이 없으면 차를 못 골라요');
        must(json(`public.pingpong_home_get(${tk})`).house === null, '156: 차를 골랐는데 집이 생겼어요');
        must(ck('time').status === 'not_owned', '156: 안 가진 차가 골라져요');
      } finally { own(`insert into public.pingpong_home select * from public.zz_home_keep; drop table public.zz_home_keep;`); }
      must(json(`public.pingpong_home_get(${tk})`).house === h0.house, '156: 점검 뒤 집이 안 돌아왔어요');
      own(`update public.pingpong_commute_save set ride = null where player_id = ${who};`);
    }
    psql(DB, `insert into public.pingpong_commute_save(player_id, cars) select id, string_to_array('${cars0}', ',') from public.pingpong_players where nick = '점검봇' on conflict (player_id) do update set cars = excluded.cars;`);
  }
  // 152 ❄️ 마지막 퇴근길: 엔딩마다 처음 한 번 200 · 업적 · 너무 빠르면 X · 두 번 보내도 한 번 · 남의 판·이상한 번호·로그인 없이 X
  {
    const me = () => json(`public.pingpong_commute_story_me(${tk})`);
    const begin = (sec = 500) => { const r = json(`public.pingpong_commute_story_start(${tk})`).run; psql(DB, `update public.pingpong_story_runs set started_at = now() - interval '${sec} seconds' where id = '${r}';`); return r; };
    const fin = (r, n, h) => json(`public.pingpong_commute_story_finish(${tk}, '${r}', ${n}, ${h})`);
    const coins = () => +psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`);
    must(JSON.stringify(me().ends) === '[]', '152: 처음인데 본 엔딩이 있어요');
    const q = begin(60); must(fin(q, 3, 0).status === 'short' && me().ends.length === 0, '152: 너무 빨리 끝난 판이 인정돼요');
    const c0 = coins(), a = begin(), old = q, f = fin(a, 3, 2), ids = f.new.map((x) => x.id).sort().join();
    must(f.status === 'ok' && f.first && f.coins === 200 && ids === 'cm_last_3,cm_last_first' && coins() === c0 + 240, '152: 첫 엔딩 보상이 달라요: ' + JSON.stringify(f));
    must(fin(a, 4, 0).status === 'done' && coins() === c0 + 240 && JSON.stringify(me().ends) === '[3]', '152: 같은 판을 두 번 보내면 또 줘요');
    must(fin(old, 1, 0).status === 'none', '152: 버린 판이 인정돼요');
    const f2 = fin(begin(), 3, 0); must(f2.coins === 0 && !f2.first && f2.new.map((x) => x.id).join() === 'cm_last_clean' && coins() === c0 + 390, '152: 같은 엔딩을 다시 보면 또 줘요: ' + JSON.stringify(f2));
    fin(begin(), 1, 1); fin(begin(), 2, 1); const f3 = fin(begin(), 4, 1);
    must(f3.new.map((x) => x.id).sort().join() === 'cm_last_4,cm_last_all' && JSON.stringify(f3.ends) === '[1,2,3,4]' && coins() === c0 + 390 + 600 + 60 + 150, '152: 엔딩 4개 보상이 달라요: ' + JSON.stringify([f3, coins() - c0]));
    const z = begin(); must(fin(z, 5, 0).status === 'bad' && fin(z, 1, -1).status === 'bad' && fin(z, 'null', 0).status === 'bad', '152: 이상한 값이 들어가요');
    must(json(`public.pingpong_commute_story_start('')`).status === 'no_session' && json(`public.pingpong_commute_story_finish('', '${z}', 1, 0)`).status === 'no_session', '152: 로그인 없이 돼요');
    psql(DB, `update public.pingpong_players set coins = ${c0} where nick = '점검봇';`);
  }
  // 151 🪑 중복 접속: 나중에 켠 화면만 · 본 서비스/테스트 따로 · 물어보기만 하면 last_seen 그대로 · 로그인 없이 X
  {
    const st = (s, take, env = 'test') => json(`public.pingpong_seat(${tk}, '${env}', '${s}', ${take})`).status;
    must(st('aaaaaaaa', false) === 'ok', '151: 아무도 없는데 막혀요');
    must(st('aaaaaaaa', true) === 'ok' && st('bbbbbbbb', true) === 'ok', '151: 자리를 못 가져가요');
    must(st('aaaaaaaa', false) === 'taken' && st('bbbbbbbb', false) === 'ok', '151: 먼저 켠 화면이 안 멈추거나 새 화면이 멈춰요');
    must(st('aaaaaaaa', false, 'main') === 'ok', '151: 테스트 버전 접속이 본 서비스를 멈춰요');
    must(st('aaaaaaaa', true) === 'ok' && st('bbbbbbbb', false) === 'taken', '151: 여기서 이어하기가 안 돼요');
    const seen = () => psql(DB, `select last_seen from public.pingpong_players where nick = '점검봇';`);
    const s0 = seen(); st('aaaaaaaa', false); must(seen() === s0, '151: 물어보기만 했는데 접속 기록이 바뀌어요');
    must(st('X', true) === 'bad' && st('aaaaaaaa', true, 'x') === 'bad', '151: 이상한 값이 들어가요');
    must(json(`public.pingpong_seat('', 'test', 'aaaaaaaa', true)`).status === 'no_session', '151: 로그인 없이 돼요');
  }
  // 143·144 🐱 우리 집 고양이들: ♥6(60점)만 · 여러 마리 · 없는 고양이 X · 빼기 · 로그인 없이 X
  {
    const cc = (c, on) => json(`public.pingpong_home_cats(${tk}, '${c}', ${on})`);
    const got = () => json(`public.pingpong_home_get(${tk})`).cats;
    psql(DB, `insert into public.pingpong_cat(player_id, cat_id, pts) select id, c, 59 from public.pingpong_players, unnest(array['cheese','black']) c where nick = '점검봇' on conflict (player_id, cat_id) do update set pts = 59;`);
    must(cc('cheese', true).status === 'locked', '144: ♥6 전에 집 고양이가 돼요');
    must(cc('tiger', true).status === 'bad', '144: 없는 고양이가 집 고양이가 돼요');
    psql(DB, `update public.pingpong_cat c set pts = 60 from public.pingpong_players p where c.player_id = p.id and p.nick = '점검봇' and c.cat_id in ('cheese','black');`);
    const r1 = cc('cheese', true), r2 = cc('black', true), r3 = cc('black', true);
    must(r1.status === 'ok' && r2.status === 'ok' && JSON.stringify(r3.cats) === '["cheese","black"]' && JSON.stringify(got()) === '["cheese","black"]', '144: ♥6 고양이 여러 마리를 집에 못 데려가요: ' + JSON.stringify([r1, r2, r3]));
    must(cc('cheese', false).status === 'ok' && JSON.stringify(got()) === '["black"]', '144: 집 고양이를 못 빼요');
    cc('black', false);
    must(json(`public.pingpong_home_cats('', 'cheese', true)`).status === 'no_session', '144: 로그인 없이 돼요');
    psql(DB, `delete from public.pingpong_cat c using public.pingpong_players p where c.player_id = p.id and p.nick = '점검봇' and c.cat_id in ('cheese','black');`);
  }
  // 150 🏘️ 땅·동: 사람마다 다른 땅 · 차면 2동 · 이사하면 옛 땅이 비고 다시 채워짐 · 같은 크기면 그대로
  {
    const ins = (n, house) => psql(DB, `with p as (insert into public.pingpong_players(nick, nick_key, pin_hash) values ('${n}', '${n}', 'x') returning id) insert into public.pingpong_home(player_id, house) select id, '${house}' from p;`);
    const at = (n) => psql(DB, `select dong || '/' || lot from public.pingpong_home h join public.pingpong_players p on p.id = h.player_id where p.nick = '${n}';`).trim();
    const move = (n, house) => psql(DB, `update public.pingpong_home h set house = '${house}' from public.pingpong_players p where p.id = h.player_id and p.nick = '${n}';`);
    for (let i = 1; i <= 8; i++) ins('땅점검' + i, i % 2 ? '3-A' : '3-B');
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => at('땅점검' + i));
    must(new Set(all).size === 8 && all.slice(0, 6).every((a) => /^1\/3-[1-6]$/.test(a)) && all.slice(6).every((a) => /^2\/3-[1-6]$/.test(a)), '150: 땅 나누기가 이상해요: ' + all);
    move('땅점검1', '3-B'); must(at('땅점검1') === all[0], '150: 같은 크기 집인데 땅이 바뀌어요');
    move('땅점검1', '1-A'); must(/^1\/1-[1-8]$/.test(at('땅점검1')), '150: 이사한 땅이 이상해요: ' + at('땅점검1'));
    ins('땅점검9', '3-A'); must(at('땅점검9') === all[0], '150: 빈 땅을 다시 안 줘요: ' + at('땅점검9'));
    const v = json(`public.pingpong_home_village(2)`);
    must(v.status === 'ok' && v.dongs === 2 && v.homes.length === 2 && v.homes.every((h) => h.nick && h.house && h.lot), '150: 2동 명단이 이상해요: ' + JSON.stringify(v));
    must(json(`public.pingpong_home_village(0)`).status === 'bad', '150: 0동이 열려요');
    const g = json(`public.pingpong_home_get(${tk})`); must(g.dong === 1 && g.lot?.[0] === g.house[0], '150: 내 땅이 안 와요: ' + JSON.stringify([g.house, g.dong, g.lot]));
    psql(DB, `delete from public.pingpong_players where nick like '땅점검%';`);
  }
  // 67 감정표현 4칸: 안 가진 것 X (68부터 위 뽑기에서 감정표현이 나올 수 있어 먼저 비움)
  psql(DB, `delete from public.pingpong_inventory v using public.pingpong_players p where v.player_id = p.id and p.nick = '점검봇' and v.item_id like 'emote_%';`);
  must(psql(DB, `select count(*) from public.pingpong_items where cat = 'emote' and on_sale;`).trim() === '33', '68: 감정표현 33개(25 + 신화 8)가 뽑기 통에 안 들어갔어요');
  // 67 감정표현 4칸: 안 가진 것 X · 가진 것은 칸에 · 같은 것 두 번 X · 다 비우면 equip에서 빠짐
  must(json(`public.pingpong_equip_emotes(${tk}, array['emote_v', null, null, null])`).status === 'not_owned', '안 가진 감정표현이 장착돼요');
  psql(DB, `insert into public.pingpong_inventory(player_id, item_id) select id, x from public.pingpong_players, unnest(array['emote_v', 'emote_siu']) x where nick = '점검봇' on conflict do nothing;`);
  const em = json(`public.pingpong_equip_emotes(${tk}, array[null, 'emote_siu', 'emote_v'])`);
  must(em.status === 'ok' && JSON.stringify(em.player.equip.emote) === '[null,"emote_siu","emote_v",null]', '감정표현 4칸 저장이 이상해요: ' + JSON.stringify(em).slice(0, 200));
  must(json(`public.pingpong_equip_emotes(${tk}, array['emote_v', 'emote_v'])`).status === 'bad', '같은 감정표현을 두 칸에 넣을 수 있어요');
  must(json(`public.pingpong_equip_emotes(${tk}, array['emote_v', null, null, null, null])`).status === 'bad', '감정표현 5칸이 돼요');
  const em0 = json(`public.pingpong_equip_emotes(${tk}, array[null, null, null, null]::text[])`);
  must(em0.status === 'ok' && !('emote' in em0.player.equip) && em0.player.equip.paddle === 'paddle_gold', '감정표현을 다 비웠는데 이상해요: ' + JSON.stringify(em0.player?.equip));
  must(json(`public.pingpong_achievements(${tk})`).status === 'ok', '업적 목록 실패');
  // 73 🐋 대어잡이 막 클리어: 탄 사람 2명 이상(손님도 셈) · 막 순서 · 시간 · 크기 자르기 · 한 번만 · 사장님 옷
  {
    const V = "'7a000000-0000-4000-8000-000000000001'", bf = (act, cm = 500, t = tk) => json(`public.pingpong_bf_clear(${t}, ${V}, ${act}, ${cm})`);
    const ago = (s) => psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '${s} seconds' where id = ${V};`);
    must(json(`public.pingpong_bf_join(${tk}, ${V}, null)`).status === 'ok', '73: 배 타기 실패');
    must(bf(1).status === 'too_fast', '190: 혼자 탄 배도 막 시간은 지켜야 해요');
    must(json(`public.pingpong_bf_join(null, ${V}, 'bad!')`).status === 'bad', '73: 이상한 손님 표로 탈 수 있어요');
    must(json(`public.pingpong_bf_join(null, ${V}, 'guest01')`).status === 'ok', '73: 손님이 못 타요');
    must(bf(1).status === 'too_fast', '73: 배를 만들자마자 1막 클리어가 돼요');
    ago(30);
    must(bf(2).status === 'order', '73: 1막 없이 2막 클리어가 돼요');
    const c0 = json(`public.pingpong_me(${tk})`).player.coins, r1 = bf(1, 99999);
    must(r1.status === 'ok' && r1.cm === 7000 && r1.new.some((n) => n.id === 'bf_act1') && r1.player.coins === c0 + 20, '73·78: 1막 클리어 업적이 이상해요: ' + JSON.stringify({ s: r1.status, cm: r1.cm, new: r1.new, c: r1.player?.coins, c0 }));
    must(psql(DB, `select count(*) from public.pingpong_inventory v join public.pingpong_players p on p.id = v.player_id where p.nick = '점검봇' and v.item_id in ('body_boss_uncle', 'head_boss_bandana');`).trim() === '2', '73: 1막 사장님 옷(몸·머리)을 안 줬어요');
    must(bf(1).status === 'done', '73: 같은 배 1막을 두 번 받을 수 있어요');
    ago(120);
    must(bf(2).status === 'too_fast', '73: 1막 잡자마자 2막 클리어가 돼요');
    psql(DB, `update public.pingpong_bf_catches set caught_at = now() - interval '25 seconds' where voyage_id = ${V};`);
    const r2 = bf(2, 1);
    must(r2.status === 'ok' && r2.cm === 168 && r2.new.some((n) => n.id === 'bf_act2'), '73·78: 2막 클리어가 이상해요: ' + JSON.stringify({ s: r2.status, cm: r2.cm }));
    const other = json(`public.pingpong_signup('점검선원', '1234')`).token;
    must(json(`public.pingpong_bf_join('${other}', ${V}, null)`).status === 'late', '73: 출항 30초 뒤에도 탈 수 있어요');
    must(bf(1, 500, `'${other}'`).status === 'no_voyage', '73: 안 탄 배의 막 클리어가 돼요');
    const W = "'7a000000-0000-4000-8000-000000000002'";
    for (const g of ['guesta1', 'guesta2', 'guesta3']) json(`public.pingpong_bf_join(null, ${W}, '${g}')`);
    must(json(`public.pingpong_bf_join(${tk}, ${W}, null)`).status === 'full', '73: 배에 4명이 탈 수 있어요');
    psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '50 minutes' where id = ${V};`);
    must(bf(3).status === 'too_old', '73: 40분 지난 배인데 받아요');
    // 74 📏 크기 명예의 전당: 들고 돌아온 물고기만 · 배 하나 = 한 칸 · 이름 모두 + 손님 수 · 돌아온 뒤엔 다음 막 못 잡음
    const home = (v, act, t = tk) => json(`public.pingpong_bf_home(${t}, ${v}, ${act})`), fame = (t = 'null') => json(`public.pingpong_bf_fame(${t})`);
    must(home(V, 1).status === 'no_catch', '74: 2막까지 잡았는데 1막으로 돌아올 수 있어요');
    must(home(V, 3).status === 'no_catch', '74: 안 잡은 3막으로 돌아올 수 있어요');
    must(fame().rows.length === 0, '74: 돌아오지 않은 물고기가 명예의 전당에 올라가요');
    must(home(V, 2).status === 'ok' && home(V, 2).status === 'ok', '74: 2막 들고 돌아오기 실패');
    psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '10 minutes' where id = ${V};`);
    must(bf(3).status === 'home', '74: 돌아온 배에서 3막을 또 잡아요');
    // 두 번째 배: 점검봇 + 점검선원 + 손님 → 1막 700cm 들고 돌아옴 (한 칸에 두 이름 + 손님 1명)
    const X = "'7a000000-0000-4000-8000-000000000003'";
    for (const t of [tk, `'${other}'`]) json(`public.pingpong_bf_join(${t}, ${X}, null)`);
    json(`public.pingpong_bf_join(null, ${X}, 'guestx1')`);
    psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '30 seconds' where id = ${X};`);
    for (const t of [tk, `'${other}'`]) json(`public.pingpong_bf_clear(${t}, ${X}, 1, 700)`);
    must(home(X, 1).status === 'ok' && home(X, 1, `'${other}'`).status === 'ok', '74: 둘째 배 돌아오기 실패');
    const f = fame(), fm = fame(tk);
    must(f.rows.length === 2 && f.rows[0].cm === 700 && f.rows[0].act === 1 && f.rows[0].names.length === 2 && f.rows[0].guests === 1 && f.rows[1].cm === 168 && f.rows[1].guests === 1 && !f.rows[0].me && f.me === null,
      '74: 명예의 전당이 이상해요: ' + JSON.stringify(f));
    must(fm.rows[0].me && fm.me?.rank === 1 && fm.me.cm === 700, '74: 명예의 전당 내 기록이 이상해요: ' + JSON.stringify(fm.me));
    // 105 💰 판마다 코인: 귀항 120·180·320(160) + 크기 보너스(월척 20·대물 50·괴물 100) · 실패 80(160, 2분 30초 안 되면 50) · 한 배 한 번 · 하루 1500
    const coinsNow = () => json(`public.pingpong_me(${tk})`).player.coins;
    const hv = home(V, 2), cA = coinsNow(), hv2 = home(V, 2);
    must(hv.pay?.kind === 'home' && hv.pay.base === 180 && hv.pay.bonus === 0 && hv.pay.coins === 180 && hv2.pay.coins === 180 && coinsNow() === cA,
      '105: 2막 귀항 코인이 이상하거나 두 번 받아요: ' + JSON.stringify({ hv: hv.pay, hv2: hv2.pay }));
    const hx = home(X, 1);
    must(hx.pay?.base === 120 && hx.pay.bonus === 20 && hx.pay.coins === 140, '160: 1막 700cm(월척) 귀항 코인이 이상해요: ' + JSON.stringify(hx.pay));
    must(+psql(DB, `select public.pingpong__bf_bonus(1, 770);`) === 50 && +psql(DB, `select public.pingpong__bf_bonus(3, 1560);`) === 100 && +psql(DB, `select public.pingpong__bf_bonus(2, 700);`) === 0,
      '105: 크기 보너스 등급이 이상해요');
    const { bfSizeBonus } = await import(path.join(ROOT, 'src', 'games', 'bigfish', 'coins.js'));
    for (const [a, cm] of [[1, 615], [1, 616], [1, 769], [1, 770], [1, 1049], [1, 1050], [2, 738], [2, 739], [2, 923], [2, 924], [2, 1259], [2, 1260], [3, 914], [3, 915], [3, 1143], [3, 1144], [3, 1559], [3, 1560], [3, 10400]])
      must(+psql(DB, `select public.pingpong__bf_bonus(${a}, ${cm});`) === bfSizeBonus(a - 1, cm), `105: 크기 보너스가 서버와 화면이 달라요: ${a}막 ${cm}cm`);
    const lost = (v, act, t = tk) => json(`public.pingpong_bf_lost(${t}, ${v}, ${act})`);
    const Y = "'7a000000-0000-4000-8000-000000000004'";
    json(`public.pingpong_bf_join(${tk}, ${Y}, null)`);
    json(`public.pingpong_bf_join(null, ${Y}, 'guesty1')`);
    must(lost(Y, 1).status === 'too_fast', '105: 출항하자마자 참여 코인을 받아요');
    psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '30 seconds' where id = ${Y};`);
    must(lost(Y, 2).status === 'order', '105: 1막도 안 잡았는데 2막에서 끊겼다고 할 수 있어요');
    const cB = coinsNow(), ly = lost(Y, 1), ly2 = lost(Y, 1);
    must(ly.status === 'ok' && ly.pay.kind === 'lost' && ly.pay.coins === 50 && ly2.pay.coins === 50 && coinsNow() === cB + 50, '105: 실패 참여 코인이 이상해요: ' + JSON.stringify({ ly, c: coinsNow(), cB }));
    psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '60 seconds' where id = ${Y};`);
    json(`public.pingpong_bf_clear(${tk}, ${Y}, 1, 500)`);
    must(home(Y, 1).status === 'lost', '105: 끊겼다고 한 배에서 들고 돌아올 수 있어요');
    // 172: 오늘 받은 합이 3990이어도 다음 배 참여 50을 다 받음
    psql(DB, `update public.pingpong_bf_pay set coins = 3990 - 50 - 140 where voyage_id = ${V};`);
    const Z = "'7a000000-0000-4000-8000-000000000005'";
    json(`public.pingpong_bf_join(${tk}, ${Z}, null)`); json(`public.pingpong_bf_join(null, ${Z}, 'guestz1')`);
    psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '30 seconds' where id = ${Z};`);
    const lz = lost(Z, 1);
    must(lz.pay?.coins === 50 && lz.pay.cut === false && lz.pay.day_coins === 4040 && lz.pay.day_cap === null, '172: 대어잡이 하루 한도가 남아 있어요: ' + JSON.stringify(lz.pay));
    // 160: 2분 30초 넘게 탄 배는 끊겨도 80 · 149초는 50 (106 셈을 안 건드리게 다른 사람으로)
    {
      const L = json(`public.pingpong_signup('점검끊김', '1234')`), tl = `'${L.token}'`;
      const pays = [149, 151].map((s, i) => { const W = `'7a000000-0000-4000-8000-00000000016${i}'`;
        json(`public.pingpong_bf_join(${tl}, ${W}, null)`); json(`public.pingpong_bf_join(null, ${W}, 'guestw${i}')`);
        psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '${s} seconds' where id = ${W};`);
        const r = lost(W, 1, tl); lost(W, 1, tl); return r.pay?.coins; });
      must(pays.join() === '50,80' && json(`public.pingpong_me(${tl})`).player.coins === 130, '160: 줄 끊김 코인이 이상해요(149초 50 · 151초 80 · 한 번만): ' + pays);
      psql(DB, `delete from public.pingpong_bf_voyages where id::text like '7a000000-0000-4000-8000-00000000016%'; delete from public.pingpong_players where nick = '점검끊김';`);
    }
    // 106 🏅 업적 8개: 출항(끝까지) 수 · 1막 귀항 수 · 같이 탄 사람은 ach_n에, 코인이 한도로 0이어도 셈
    const nOf = () => JSON.parse(psql(DB, `select ach_n::text from public.pingpong_players where nick = '점검봇';`));
    const n0 = nOf();
    must(n0.bf_voy === 4 && n0.bf_safe === 1 && n0.bf_mates?.length === 1, '106: 출항 수·1막 귀항 수·같이 탄 사람 수가 이상해요: ' + JSON.stringify(n0));
    const ids = (r) => (r.new || []).map((x) => x.id).sort().join(',');
    const ship = (id, ts, guest) => { for (const t of ts) json(`public.pingpong_bf_join(${t}, ${id}, null)`); if (guest) json(`public.pingpong_bf_join(null, ${id}, '${guest}')`);
      psql(DB, `update public.pingpong_bf_voyages set started_at = now() - interval '10 minutes' where id = ${id};`); };
    const back = (id) => psql(DB, `update public.pingpong_bf_catches set caught_at = now() - interval '40 seconds' where voyage_id = ${id};`);
    // 사람 3명(손님 포함) 3막 👑 괴물 귀항 → 만선의 귀환 + 괴물 사냥 + 완전체 선단
    const Q = "'7a000000-0000-4000-8000-000000000006'";
    ship(Q, [tk, `'${other}'`], 'guestq1');
    json(`public.pingpong_bf_clear(${tk}, ${Q}, 1, 400)`); back(Q);
    json(`public.pingpong_bf_clear(${tk}, ${Q}, 2, 400)`); back(Q);
    json(`public.pingpong_bf_clear(${tk}, ${Q}, 3, 1560)`);
    const hq = home(Q, 3);
    must(ids(hq) === 'bf_full3,bf_home3,bf_monster' && hq.pay.bonus === 100, '106: 3막 괴물 귀항 업적이 이상해요: ' + JSON.stringify({ new: hq.new, pay: hq.pay }));
    // 140 📸 집 폴라로이드: 귀항 때 탄 사람 모두 그때 모습 · 포즈 · 목록 (140 전 기록은 지금 모습)
    psql(DB, `update public.pingpong_players set equip = '{"head":"head_then"}'::jsonb where nick = '점검봇';`); // 귀항 뒤에 옷을 바꿈 → 사진은 그때 옷이어야 함
    must(json(`public.pingpong_bf_pose(${tk}, ${Q}, 'paddleUp')`).status === 'ok', '140: 포즈를 못 적어요');
    must(json(`public.pingpong_bf_pose(${tk}, ${Q}, 'bad pose!')`).status === 'bad', '140: 이상한 포즈가 적혀요');
    must(json(`public.pingpong_bf_pose(${tk}, '7a000000-0000-4000-8000-0000000000ff', 'v')`).status === 'no_voyage', '140: 귀항 안 한 배에 포즈가 적혀요');
    must(json(`public.pingpong_bf_pose('', ${Q}, 'v')`).status === 'no_session', '140: 로그인 없이 포즈가 적혀요');
    const ph = json(`public.pingpong_bf_photos(${tk})`), pq = ph.rows?.find((x) => x.v === Q.slice(1, -1));
    must(ph.status === 'ok' && pq && pq.act === 3 && pq.cm === 1560 && pq.crew.length === 3, '140: 귀항 사진 목록이 이상해요: ' + JSON.stringify(pq));
    const meQ = pq.crew.find((c) => c.me), gQ = pq.crew.find((c) => c.g);
    must(meQ?.nick === '점검봇' && meQ.pose === 'paddleUp' && meQ.equip?.head !== 'head_then', '140: 사진 속 나(그때 옷·포즈)가 이상해요: ' + JSON.stringify(meQ));
    must(gQ?.nick === '손님' && pq.crew.filter((c) => c.me).length === 1, '140: 사진 속 손님이 이상해요: ' + JSON.stringify(pq.crew));
    psql(DB, `delete from public.pingpong_bf_look where voyage_id = ${Q};`); // 140 전 귀항처럼
    const meOld = json(`public.pingpong_bf_photos(${tk})`).rows.find((x) => x.v === Q.slice(1, -1)).crew.find((c) => c.me);
    must(meOld.equip?.head === 'head_then' && meOld.pose === null, '140: 기록 없는 지난 귀항이 지금 모습이 아니에요: ' + JSON.stringify(meOld));
    must(json(`public.pingpong_bf_photos('')`).status === 'no_session', '140: 로그인 없이 사진 목록이 보여요');
    // 141 🐋 폴라로이드 가구: 값 800 · 1,500 · p = 내가 들고 돌아온 배만 · 액자 1칸 · 보드 5칸 · 배 번호 모양만
    {
      must(psql(DB, `select string_agg(id || '=' || price, ',' order by sort) from public.pingpong_furniture where id in ('photoFrame','photoBoard');`).trim() === 'photoFrame=800,photoBoard=1500', '141: 폴라로이드 가구 값이 이상해요');
      const c0 = psql(DB, `select coins from public.pingpong_players where nick = '점검봇';`).trim();
      psql(DB, `update public.pingpong_players set coins = 5000 where nick = '점검봇';`);
      const fb = json(`public.pingpong_furn_buy(${tk}, 'photoBoard')`);
      must(fb.status === 'ok' && fb.price === 1500 && fb.coins === 3500, '141: 사진 보드 사기가 이상해요: ' + JSON.stringify(fb));
      must(json(`public.pingpong_furn_buy(${tk}, 'photoFrame')`).price === 800, '141: 폴라로이드 액자 값이 이상해요');
      const qv = Q.slice(1, -1), rv = '7a000000-0000-4000-8000-0000000000ff';
      const ps = json(`public.pingpong_home_save(${tk}, '[{"f":"photoBoard","x":0,"z":-8,"p":["${qv}",null]},{"f":"photoFrame","x":4,"z":-8,"p":["${qv}"]},{"f":"ppTable","x":0,"z":0,"p":["${qv}"]}]'::jsonb)`);
      must(ps.status === 'ok' && JSON.stringify(ps.layout[0].p) === JSON.stringify([qv, null]) && ps.layout[1].p?.[0] === qv && !('p' in ps.layout[2]), '141: 걸 사진 저장이 이상해요: ' + JSON.stringify(ps));
      must(json(`public.pingpong_home_save(${tk}, '[{"f":"photoFrame","x":4,"z":-8,"p":["${qv}","${qv}"]}]'::jsonb)`).status === 'bad', '141: 액자에 사진 2장이 걸려요');
      must(json(`public.pingpong_home_save(${tk}, '[{"f":"photoBoard","x":0,"z":-8,"p":[null,null,null,null,null,null]}]'::jsonb)`).status === 'bad', '141: 보드에 6칸이 돼요');
      must(json(`public.pingpong_home_save(${tk}, '[{"f":"photoBoard","x":0,"z":-8,"p":["abc"]}]'::jsonb)`).status === 'bad', '141: 배 번호가 아닌 것이 걸려요');
      const nn = json(`public.pingpong_home_save(${tk}, '[{"f":"photoBoard","x":0,"z":-8,"p":["${rv}"]}]'::jsonb)`);
      must(nn.status === 'not_owned' && nn.f === 'photo', '141: 귀항 안 한 배 사진이 걸려요: ' + JSON.stringify(nn));
      psql(DB, `update public.pingpong_players set coins = ${+c0 || 0} where nick = '점검봇';`);
    }
    // 2막에서 끊김 → 묻고 더블로
    const R = "'7a000000-0000-4000-8000-000000000007'";
    ship(R, [tk], 'guestr1');
    json(`public.pingpong_bf_clear(${tk}, ${R}, 1, 400)`); back(R);
    const cR = coinsNow(), lr = lost(R, 2);
    must(ids(lr) === 'bf_bust', '106: 더 깊이 갔다 끊겼는데 묻고 더블로 업적이 없어요');
    // 188: 2막에서 끊김 = 1막 귀항 코인 그대로(400cm는 보너스 0) · 3막에서 끊김 = 2막 귀항 코인 + 크기 보너스 · 한 번만 · 기록(home_at)은 안 남음
    must(lr.pay.kind === 'lost' && lr.pay.base === 120 && lr.pay.bonus === 0 && coinsNow() === cR + 120 + lr.new.reduce((a, n) => a + n.coins, 0), '188: 2막에서 끊긴 코인이 이상해요: ' + JSON.stringify(lr.pay));
    {
      const L = json(`public.pingpong_signup('점검끊김', '1234')`), tl = `'${L.token}'`, W = "'7a000000-0000-4000-8000-000000000188'";
      ship(W, [tl], 'guestw8');
      json(`public.pingpong_bf_clear(${tl}, ${W}, 1, 1050)`); back(W); json(`public.pingpong_bf_clear(${tl}, ${W}, 2, 924)`); back(W);
      const { bfLostPay } = await import(path.join(ROOT, 'src', 'games', 'bigfish', 'coins.js'));
      const a = lost(W, 3, tl), b = lost(W, 3, tl);
      must(a.pay?.base === 180 && a.pay.bonus === 50 && b.pay?.coins === 230 && bfLostPay(3, 924, 0).join() === '180,50' && bfLostPay(2, 400, 0).join() === '120,0', '188: 3막에서 끊긴 코인이 이상해요: ' + JSON.stringify(a.pay));
      must(psql(DB, `select sum(coins) from public.pingpong_bf_pay where voyage_id = ${W};`) === '230' && psql(DB, `select count(*) from public.pingpong_bf_catches where voyage_id = ${W} and home_at is not null;`) === '0' && json(`public.pingpong_bf_home(${tl}, ${W}, 2)`).status === 'lost', '188: 끊긴 배의 기록이 남거나 코인을 두 번 받아요');
      psql(DB, `delete from public.pingpong_bf_voyages where id = ${W}; delete from public.pingpong_players where nick = '점검끊김';`);
    }
    // 190 🎣 혼자 출항하기 (연습): 80·130·220 + 크기 보너스 · 끊기면 앞 막 값(1막 20) · bf_act 업적·옷 없음 · 명예의 전당·도감에 안 올라감
    {
      const L = json(`public.pingpong_signup('점검혼자', '1234')`), tl = `'${L.token}'`, vid = (n) => `'7a000000-0000-4000-8000-0000000018${n}'`;
      const { bfHomeCoins, bfLostPay } = await import(path.join(ROOT, 'src', 'games', 'bigfish', 'coins.js'));
      const clear = (v, a, cm) => { const r = json(`public.pingpong_bf_clear(${tl}, ${v}, ${a}, ${cm})`); back(v); return r; }, CM = [1050, 924, 9000];
      const f0 = JSON.stringify(fame().rows), fa0 = JSON.stringify(json(`public.pingpong_bf_fame_all(null)`).rows);
      for (const act of [1, 2, 3]) {
        const H = vid('9' + act), X2 = vid('8' + act); ship(H, [tl]); ship(X2, [tl]);
        for (let a = 1; a <= act; a++) { const r = clear(H, a, CM[a - 1]); must(r.status === 'ok' && r.new.length === 0, '190: 혼자 막 클리어가 이상해요(업적은 2명부터): ' + JSON.stringify({ s: r.status, n: r.new })); }
        for (let a = 1; a < act; a++) clear(X2, a, CM[a - 1]);
        const h = home(H, act, tl), l = lost(X2, act, tl), l2 = lost(X2, act, tl), want = bfLostPay(act, CM[act - 2], 6e5, 1);
        must(h.pay?.base === [80, 130, 220][act - 1] && h.pay.base === bfHomeCoins(act, 1) && h.pay.bonus === bfSizeBonus(act - 1, CM[act - 1]), `190: 혼자 ${act}막 귀항 코인이 이상해요: ` + JSON.stringify(h.pay));
        must(l.pay?.base === [20, 80, 130][act - 1] && l.pay.base === want[0] && l.pay.bonus === want[1] && l2.pay.coins === l.pay.coins, `190: 혼자 ${act}막 끊김 코인이 이상해요: ` + JSON.stringify({ p: l.pay, want }));
      }
      must(psql(DB, `select count(*) from public.pingpong_inventory v join public.pingpong_players p on p.id = v.player_id where p.nick = '점검혼자' and v.item_id like '%boss%';`).trim() === '0', '190: 혼자 배인데 사장님 옷을 줬어요');
      must(JSON.stringify(fame().rows) === f0 && JSON.stringify(json(`public.pingpong_bf_fame_all(null)`).rows) === fa0 && fame(tl).me === null, '190: 혼자 배가 명예의 전당에 올라가요');
      must(json(`public.pingpong_fish_dex(${tl})`).bigfish.length === 0 && json(`public.pingpong_fish_dex(${tk})`).bigfish.length > 0, '190: 도감 대어 칸이 이상해요');
      psql(DB, `delete from public.pingpong_bf_voyages where id::text like '7a000000-0000-4000-8000-0000000018%'; delete from public.pingpong_players where nick = '점검혼자';`);
    }
    // 1막 귀항 5번째 · 출항 30번째 · 같이 탄 사람 10번째 → 안전제일 + 단골 선원 + 뱃사람 + 배 위의 인싸 (1막에서 끊김은 묻고 더블로 아님)
    must(nOf().bf_voy === 6, '106: 출항 수가 안 늘어요');
    const fake = Array.from({ length: 9 }, (_, i) => `"00000000-0000-4000-8000-00000000010${i}"`).join(',');
    psql(DB, `update public.pingpong_players set ach_n = ach_n || '{"bf_voy": 29, "bf_safe": 4, "bf_mates": [${fake}]}'::jsonb where nick = '점검봇';`);
    const S = "'7a000000-0000-4000-8000-000000000008'";
    ship(S, [tk, `'${other}'`]);
    json(`public.pingpong_bf_clear(${tk}, ${S}, 1, 400)`);
    const hs = home(S, 1);
    must(ids(hs) === 'bf_mates10,bf_safe5,bf_voy10,bf_voy30', '106: 쌓는 업적 4개가 이상해요: ' + JSON.stringify(hs.new));
    must(nOf().bf_mates.length === 10, '106: 같이 탄 사람 목록이 10명을 넘어요');
  }
  json(`public.pingpong_ranking('wins')`);
  json(`public.pingpong_ranking('rally')`);
  // 19 쉬는 시간 보너스: 서버 규칙(pingpong__is_break) == 화면 규칙(src/breaks.js)
  const { breakAt } = await import(path.join(ROOT, 'src', 'breaks.js'));
  const times = [];
  for (const day of ['2026-11-16', '2026-11-20', '2026-11-21', '2026-11-22']) // 월·금·토·일
    for (let m = 8 * 60; m <= 19 * 60; m += 5) times.push(`${day}T${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:00+09:00`);
  times.push('2026-11-16T09:59:59+09:00', '2026-11-16T10:00:00+09:00', '2026-11-16T12:59:59+09:00', '2026-11-16T13:00:00+09:00', '2026-11-16T18:00:00+09:00');
  const srv = psql(DB, `select string_agg(public.pingpong__is_break(t::timestamptz)::text, ',' order by n) from unnest(array['${times.join("','")}']) with ordinality as x(t, n);`).split(',');
  times.forEach((t, i) => must((srv[i] === 'true') === !!breakAt(Date.parse(t)), `쉬는 시간 규칙이 서버와 화면이 달라요: ${t} 서버 ${srv[i]}`));
  must(srv.filter((x) => x === 'true').length > 0, '쉬는 시간이 하나도 없어요');
  // 113: 쉬는 시간 +50% 폐기(사용자 12/14) — 잠시 '언제나 쉬는 시간'으로 바꿔도 보너스가 안 붙는지 경기 하나 정산 → 19를 다시 실행해 되돌림
  psql(DB, `create or replace function public.pingpong__is_break(t timestamptz) returns boolean language sql as $$ select true $$;`);
  const mid = '00000000-0000-4000-8000-000000000019';
  must(json(`public.pingpong_match_join(${tk}, '${mid}', '1v1', 0)`).status === 'ok', '경기 입장 실패');
  psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${mid}';`);
  const fin = json(`public.pingpong_match_result(${tk}, '${mid}', true, 0, 0)`); // 32 새 함수 (옛 함수는 33이 닫음, 19를 다시 실행하면 다시 열림)
  must(fin.status === 'ok', '경기 정산 실패: ' + JSON.stringify(fin).slice(0, 200));
  // 혼자 하기: 8번 친 랠리 = 4코인(107: 2번에 1), 쉬는 시간 코인 없음(113) (19를 다시 실행하기 전, 아직 '언제나 쉬는 시간')
  json(`public.pingpong_ai_start(${tk})`);
  psql(DB, `update public.pingpong_players set ai_at = now() - interval '1 minute', ai_rem = 0 where nick = '점검봇';`);
  const air = json(`public.pingpong_ai_rally(${tk}, 8)`);
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '19_break_bonus.sql'), 'utf8'));
  const BST0 = +psql(DB, `select public.pingpong__boost_pct(now());`); // 77: 이벤트 동안은 쉬는 시간 +50% 대신 🎉 +150%
  const brk = BST0 ? fin.coins.items.find((i) => /이번 주/.test(i.label)) : null;
  must(!fin.coins.items.some((i) => /쉬는 시간/.test(i.label)) && (BST0 ? brk && brk.coins === 120 && fin.coins.total === 200 : fin.coins.total === 80), '113: 쉬는 시간인데 경기 코인에 +50%가 붙어요(폐기됨): ' + JSON.stringify(fin.coins));
  must(air.status === 'ok' && air.coins === (BST0 ? 10 : 4) && air.bonus === (BST0 ? 6 : 0), '113: 혼자 하기에 쉬는 시간 보너스가 붙어요(폐기됨): ' + JSON.stringify(air).slice(0, 200));
  // 21·115 오늘의 미션 v2: 개인별 배정 서버 == 화면(src/missions.js), B안 보상, 경기·응원·이벤트·DB 동기화
  const { missionsFor } = await import(path.join(ROOT, 'src', 'missions.js'));
  const days = Array.from({ length: 20 }, (_, i) => new Date(Date.UTC(2026, 11, 5 + i)).toISOString().slice(0, 10));
  const testUid = '00000000-0000-4000-8000-000000000115';
  // 날짜마다의 규칙을 비교하는 것이라, 크리스마스가 끝난 뒤에 점검해도 같게 잠시 '끝나는 날'을 비워 둠
  const xEnd = psql(DB, `select coalesce((select value from public.pingpong_xmas_config where key = 'xmas_end'), '');`).trim();
  psql(DB, `update public.pingpong_xmas_config set value = null where key = 'xmas_end';`);
  const srvM = psql(DB, `select string_agg(array_to_string(public.pingpong__missions_for('${testUid}'::uuid, d::date, false, null), ','), ';' order by n) from unnest(array['${days.join("','")}']) with ordinality as x(d, n);`).split(';');
  days.forEach((d, i) => must(srvM[i] === missionsFor(testUid, d, false).join(','), `오늘의 미션 v2 고르기가 서버와 화면이 달라요: ${d} 서버 ${srvM[i]} 화면 ${missionsFor(testUid, d, false)}`));
  if (xEnd) { // 끝난 다음에는 크리스마스 미션 없이 3개인지
    psql(DB, `update public.pingpong_xmas_config set value = to_char((now() at time zone 'Asia/Seoul')::date - 1, 'YYYY-MM-DD') where key = 'xmas_end';`);
    const off = psql(DB, `select array_to_string(public.pingpong__missions_for('${testUid}'::uuid, '2027-01-04'::date, false, null), ',');`).trim();
    must(off === missionsFor(testUid, '2027-01-04', false, false).join(','), `크리스마스가 끝났는데 미션이 달라요: 서버 ${off}`);
    psql(DB, `update public.pingpong_xmas_config set value = null where key = 'xmas_end';`); // 아래 크리스마스 점검(90·104 …)도 언제 돌려도 같게 비워 둠
  }
  const srvNeon = psql(DB, `select array_to_string(public.pingpong__missions_for('${testUid}'::uuid, date '2026-12-15', true, true), ',');`);
  must(srvNeon === missionsFor(testUid, '2026-12-15', true, true).join(','), `네온 해금 미션 고르기가 달라요: 서버 ${srvNeon}`);
  // 잠시 오늘의 미션을 '새 상대·2대2·응원 + 눈덩이2명·사진' 5개로 고정 → B안 정산 확인 → 115 다시 실행해 되돌림
  psql(DB, `create or replace function public.pingpong__missions_for(p_id uuid, d date, p_neon boolean default false, p_xmas boolean default null) returns text[] language sql stable as $$ select array['new_opp', 'duo', 'cheer3', 'xm_snow2', 'xm_photo'] $$;`);
  const su2 = json(`public.pingpong_signup('점검봇2', '1234')`);
  const tk2 = `'${su2.token}'`;
  const playMatch = (id, mode) => {
    must(json(`public.pingpong_match_join(${tk}, '${id}', '${mode}', 0)`).status === 'ok', '미션 경기 입장 실패');
    must(json(`public.pingpong_match_join(${tk2}, '${id}', '${mode}', 1)`).status === 'ok', '미션 경기 입장 실패(상대)');
    psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${id}';`);
    must(json(`public.pingpong_match_finish(${tk}, '${id}', true, 0, 0)`).status === 'ok', '미션 경기 정산 실패');
    return json(`public.pingpong_mission_match(${tk}, '${id}', 0, 0)`);
  };
  must(json(`public.pingpong_missions(${tk})`).missions.list.length === 5, '오늘의 미션 v2가 5개가 아니에요');
  const mm1 = playMatch('00000000-0000-4000-8000-000000000211', '1v1');
  must(mm1.status === 'ok' && mm1.new.join() === 'new_opp' && mm1.coins === 30, '새 상대 미션이 이상해요: ' + JSON.stringify(mm1).slice(0, 300));
  must(json(`public.pingpong_mission_match(${tk}, '00000000-0000-4000-8000-000000000211', 0, 0)`).status === 'done', '같은 경기로 미션을 두 번 확인했어요');
  const mm2 = playMatch('00000000-0000-4000-8000-000000000212', '2v2');
  must(mm2.new.join() === 'duo' && mm2.coins === 30, '2대2 미션이 이상해요(같은 상대는 새 상대 아님): ' + JSON.stringify(mm2).slice(0, 300));
  const cheer = () => json(`public.pingpong_mission_cheer(${tk})`);
  const c1 = cheer(), c2 = cheer(); // 1.5초 안 두 번째는 안 셈
  must(c1.missions.cheer === 1 && c2.missions.cheer === 1, '응원 미션: 1.5초 안 연속 응원을 셌어요');
  psql(DB, `update public.pingpong_players set mission = jsonb_set(mission, '{cheer_at}', '0') where nick = '점검봇';`); cheer();
  psql(DB, `update public.pingpong_players set mission = jsonb_set(mission, '{cheer_at}', '0') where nick = '점검봇';`);
  const c3 = cheer();
  must(c3.new.join() === 'cheer3' && c3.all === true && c3.xmas_all === false && c3.coins === 80, '기본 3개 달성 보너스(+50)가 이상해요: ' + JSON.stringify(c3).slice(0, 300));
  const ev1 = json(`public.pingpong_mission_event(${tk}, 'xm_snow2')`);
  must(ev1.new.join() === 'xm_snow2' && ev1.coins === 30 && ev1.xmas_all === false, '크리스마스 이벤트 미션 1개가 이상해요: ' + JSON.stringify(ev1).slice(0, 300));
  const ev2 = json(`public.pingpong_mission_event(${tk}, 'xm_photo')`);
  must(ev2.new.join() === 'xm_photo' && ev2.xmas_all === true && ev2.all === false && ev2.coins === 80, '크리스마스 2개 올클 보너스(+50)가 이상해요: ' + JSON.stringify(ev2).slice(0, 300));
  // 24 세트 → 115 순서로 복구 (24가 mission_grant를 덮으므로 115를 뒤에)
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '24_sets.sql'), 'utf8'));
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '26_ai_coins_up.sql'), 'utf8')); // 26: 혼자 하기 3번에 1코인
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '27_kim_match.sql'), 'utf8')); // 27: 24를 다시 실행해 덮인 경기 정산을 김제빵 판 규칙으로
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '115_missions_v2.sql'), 'utf8'));
  // 27 김제빵 낀 2대2: 전적(승수)·연승은 그대로, 코인은 보통 2대2와 같게(참여+승리), '김제빵' 줄
  {
    const km = '00000000-0000-4000-8000-000000000027';
    const before = psql(DB, `select wins_2v2 || ',' || win_streak from public.pingpong_players where nick = '점검봇';`);
    const s2 = json(`public.pingpong_signup('점검빵친구', '1234')`);
    const j1 = json(`public.pingpong_match_join(${tk}, '${km}', '2v2', 0)`), j2 = json(`public.pingpong_match_join('${s2.token}', '${km}', '2v2', 1)`);
    must(j1.status === 'ok' && j2.status === 'ok', '김제빵 판 입장 실패: ' + JSON.stringify([s2.status, j1, j2]));
    must(json(`public.pingpong_match_kim(${tk}, '${km}')`).status === 'ok', '김제빵 판 표시 실패');
    psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${km}';`);
    const kf = json(`public.pingpong_match_finish(${tk}, '${km}', true, 0, 0)`);
    const after = psql(DB, `select wins_2v2 || ',' || win_streak from public.pingpong_players where nick = '점검봇';`);
    must(kf.status === 'ok' && after === before && kf.coins.items.some((i) => /김제빵/.test(i.label)) && kf.coins.items.some((i) => i.label === '승리' && i.coins === 10), '김제빵 판 정산이 이상해요: ' + JSON.stringify({ before, after, items: kf.coins?.items }).slice(0, 300));
  }
  psql(DB, `insert into public.pingpong_inventory(player_id, item_id) select id, x from public.pingpong_players, unnest(array['head_nightcap', 'body_starpj', 'face_sleepy']) x where nick = '점검봇' on conflict do nothing;`);
  for (const [c, i] of [['head', 'head_nightcap'], ['body', 'body_starpj'], ['face', 'face_sleepy']]) json(`public.pingpong_equip(${tk}, '${c}', '${i}')`);
  const setAch = json(`public.pingpong_achievements(${tk})`).new.map((n) => n.id);
  must(setAch.includes('set_sleepy') && setAch.includes('setfull_sleepy'), '세트 칭호가 안 나와요: ' + setAch.join());
  json(`public.pingpong_ai_start(${tk})`);
  psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds', ai_rem = 0 where nick = '점검봇';`);
  const setAi = json(`public.pingpong_ai_rally(${tk}, 40)`);
  must(setAi.set_coins === 4 && setAi.coins - setAi.bonus === 17 && /꿀잠/.test(setAi.set), '혼자 하기 40번 = 13코인 + 꿀잠 완전 세트 +30%(4)가 이상해요: ' + JSON.stringify(setAi).slice(0, 200));
  // 32 공정한 결과: 위에서 19·24·26·27을 다시 실행해 덮였으니 32를 다시 → 혼자 하기 하루 250 · 1.2초에 1번 / 1대1 서로 말이 맞아야 정산
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '32_fair_results.sql'), 'utf8'));
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '86_security_patch.sql'), 'utf8')); // 86: 32를 다시 실행해 덮인 경기·혼자 하기 정산을 보안 패치 버전으로 되돌림
  psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '88_match_result_lines.sql'), 'utf8')); // 88: 86이 덮은 경기 결과 줄 고침 되돌림
  restoreFinal('19·21·24·26·27·32 다시 실행'); // E-05: 위에서 다시 실행한 옛 파일이 덮은 것 모두 최종 버전으로
  { // 114: 🏖️ 휴가 중 세트 = 탁구 코인 +25% (완전 +50%) — 혼자 하기 40번 = 20코인 + 완전 세트 10
    psql(DB, `insert into public.pingpong_inventory(player_id, item_id) select id, x from public.pingpong_players, unnest(array['head_straw', 'body_hawaii', 'face_happy']) x where nick = '점검봇' on conflict do nothing;`);
    for (const [c, i] of [['head', 'head_straw'], ['body', 'body_hawaii'], ['face', 'face_happy']]) json(`public.pingpong_equip(${tk}, '${c}', '${i}')`);
    json(`public.pingpong_ai_start(${tk})`);
    psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds', ai_rem = 0, ai_day_coins = 0 where nick = '점검봇';`);
    const va = json(`public.pingpong_ai_rally(${tk}, 40)`);
    const bp = +psql(DB, `select public.pingpong__boost_pct(now());`);
    must(va.status === 'ok' && va.set_coins === 10 && /휴가 중/.test(va.set || '') && va.coins - va.bonus === 30 && (bp > 0 || va.bonus === 0), '114: 휴가 중 완전 세트(혼자 하기 +50%)가 이상해요: ' + JSON.stringify(va).slice(0, 200));
  }
  {
    const one = json(`public.pingpong_signup('점검혼자', '1234')`), t1 = `'${one.token}'`;
    json(`public.pingpong_ai_start(${t1})`);
    psql(DB, `update public.pingpong_players set ai_at = now() - interval '12 seconds' where nick = '점검혼자';`);
    const r1 = json(`public.pingpong_ai_rally(${t1}, 50)`);
    must(r1.status === 'ok' && r1.player.best_rally === 11, '혼자 하기: 12초에 친 횟수는 11번까지만 인정해야 해요: ' + JSON.stringify(r1).slice(0, 200));
    // 172: 하루 한도 없음 — 오늘 3990코인을 받은 상태에서 1000번 → 500코인 이상
    psql(DB, `update public.pingpong_players set ai_at = now() - interval '2000 seconds', ai_day = (now() at time zone 'Asia/Seoul')::date, ai_day_coins = 3990 where nick = '점검혼자';`);
    const before = json(`public.pingpong_me(${t1})`).player.coins;
    const r2 = json(`public.pingpong_ai_rally(${t1}, 1000)`);
    must(r2.coins >= 500 && r2.capped === false && r2.day_max === null && r2.player.coins === before + r2.coins, '172: 혼자 하기 하루 한도가 남아 있어요: ' + JSON.stringify(r2).slice(0, 200));
    psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds' where nick = '점검혼자';`);
    must(json(`public.pingpong_ai_rally(${t1}, 50)`).coins >= 25, '172: 하루 4000코인이 넘으니 혼자 하기 코인을 안 줘요');
    psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds', ai_day = ai_day - 1 where nick = '점검혼자';`);
    must(json(`public.pingpong_ai_rally(${t1}, 30)`).coins > 0, '혼자 하기: 다음 날이 됐는데 코인이 안 들어와요');

    const A = json(`public.pingpong_signup('점검결과갑', '1234')`), B = json(`public.pingpong_signup('점검결과을', '1234')`);
    const ta = `'${A.token}'`, tb = `'${B.token}'`;
    const fin = (t, id, won) => json(`public.pingpong_match_result(${t}, '${id}', ${won}, 0, 0)`);
    const start = (id) => {
      must(json(`public.pingpong_match_join(${ta}, '${id}', '1v1', 0)`).status === 'ok' && json(`public.pingpong_match_join(${tb}, '${id}', '1v1', 1)`).status === 'ok', '31 경기 입장 실패');
      psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${id}';`);
    };
    const wins = (nick) => +psql(DB, `select wins_1v1 from public.pingpong_players where nick = '${nick}';`);
    const won = (r) => r.coins?.items.some((i) => i.label === '승리');
    // 말이 맞음: 갑 이겼다 → 기다림, 을 졌다 → 정산, 갑 다시 → 승리
    const m1 = '00000000-0000-4000-8000-000000000311';
    start(m1);
    must(fin(ta, m1, true).status === 'wait', '상대가 결과를 보내기 전엔 기다려야 해요');
    const b1 = fin(tb, m1, false);
    must(b1.status === 'ok' && !b1.disputed && b1.player.losses_1v1 === 1, '진 쪽 정산이 이상해요: ' + JSON.stringify(b1).slice(0, 200));
    const a1 = fin(ta, m1, true);
    must(a1.status === 'ok' && won(a1) && wins('점검결과갑') === 1, '말이 맞았는데 승리가 안 들어와요: ' + JSON.stringify(a1).slice(0, 300));
    // 둘 다 이겼다고 함 → 둘 다 승패 없이
    const m2 = '00000000-0000-4000-8000-000000000312';
    start(m2);
    must(fin(ta, m2, true).status === 'wait', '32: 기다림이 안 나와요');
    const b2 = fin(tb, m2, true), a2 = fin(ta, m2, true);
    must(b2.disputed && a2.disputed && !won(a2) && !won(b2) && wins('점검결과갑') === 1 && wins('점검결과을') === 0, '서로 이겼다고 했는데 승리가 들어갔어요: ' + JSON.stringify([b2, a2]).slice(0, 300));
    // 처음 말한 것만: 갑 이겼다 → 갑 '졌다'로 바꿔도 이긴 것으로, 을 졌다 → 갑 승리
    const m3 = '00000000-0000-4000-8000-000000000313';
    start(m3);
    fin(ta, m3, true);
    must(fin(ta, m3, false).status === 'wait', '32: 처음 말한 결과를 바꿀 수 있어요');
    fin(tb, m3, false);
    const a3 = fin(ta, m3, false);
    must(won(a3) && wins('점검결과갑') === 2, '32: 처음 말한 결과대로 정산되지 않아요: ' + JSON.stringify(a3).slice(0, 200));
    // 86: 상대가 20초 동안 안 보냄 → 참여 코인만, 승패·승수 없이 정산. 기다리는 동안 새 경기에 들어가도 그대로 정산 (stale 아님)
    const m4 = '00000000-0000-4000-8000-000000000314', m5 = '00000000-0000-4000-8000-000000000315';
    start(m4);
    fin(ta, m4, true);
    json(`public.pingpong_match_join(${ta}, '${m5}', '1v1', 0)`);
    must(fin(ta, m4, true).status === 'wait', '32: 20초 전인데 기다리지 않아요');
    psql(DB, `update public.pingpong_match_players set claimed_at = now() - interval '25 seconds' where match_id = '${m4}';`);
    const a4 = fin(ta, m4, true);
    must(a4.status === 'ok' && !won(a4) && wins('점검결과갑') === 2 && a4.coins.total === 30 && a4.timeout === true, '86: 상대가 안 보내면 20초 뒤 참여 코인만, 승패·승수 없이 정산해야 해요: ' + JSON.stringify(a4).slice(0, 200));
    must(!a4.coins.items.some((i) => /10판까지만|6판째/.test(i.label)) && a4.coins.items.some((i) => /⏰/.test(i.label)), '88: 타임아웃 판에 엉뚱한 판 수 줄이 떠요: ' + JSON.stringify(a4.coins.items));
    // 107: 새 코인 숫자 + 🏃 나가서 끝난 판 (새 상대 쌍으로)
    {
      const Q1 = json(`public.pingpong_signup('점검기권갑', '1234')`), Q2 = json(`public.pingpong_signup('점검기권을', '1234')`);
      const q1 = `'${Q1.token}'`, q2 = `'${Q2.token}'`;
      const qstart = (id) => {
        must(json(`public.pingpong_match_join(${q1}, '${id}', '1v1', 0)`).status === 'ok' && json(`public.pingpong_match_join(${q2}, '${id}', '1v1', 1)`).status === 'ok', '107 경기 입장 실패');
        psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${id}';`);
      };
      const B97 = +psql(DB, `select public.pingpong__boost_pct(now());`) / 100;
      const up = (n) => n + Math.ceil(n * B97);
      // 보통 판: 이긴 쪽 퍼펙트 8번(한 판 100까지)·랠리 3번 = 30+50+100+30 / 진 쪽 30+30 + 랠리 12번(100까지)
      const k1 = '00000000-0000-4000-8000-000000000971';
      qstart(k1);
      json(`public.pingpong_match_result(${q1}, '${k1}', true, 8, 3)`);
      const l1 = json(`public.pingpong_match_result(${q2}, '${k1}', false, 0, 12)`);
      const w1 = json(`public.pingpong_match_result(${q1}, '${k1}', true, 8, 3)`);
      const lab = (r, re) => r.coins.items.find((i) => re.test(i.label))?.coins;
      must(lab(w1, /^경기 참여/) === 30 && lab(w1, /^승리/) === 50 && lab(w1, /퍼펙트/) === 100 && lab(w1, /랠리/) === 30 && w1.coins.total === up(210),
        '107: 이긴 판 코인이 이상해요: ' + JSON.stringify(w1.coins));
      must(lab(l1, /^패배/) === 30 && lab(l1, /랠리/) === 100 && l1.coins.total === up(160), '107: 진 판 코인이 이상해요: ' + JSON.stringify(l1.coins));
      // 나가서 끝났는데 5점 미만 → 기록 없음
      const k2 = '00000000-0000-4000-8000-000000000972';
      qstart(k2);
      must(json(`public.pingpong_match_result(${q1}, '${k2}', true, 0, 0, true, 4)`).status === 'short', '107: 5점 미만에 나간 판인데 기록이 남아요');
      // 1대1 기권: 을이 나감(결과 안 보냄) → 20초 뒤 갑 승리(승수·연승 O, 코인 다), 을은 패배·연승 끊김
      const k3 = '00000000-0000-4000-8000-000000000973';
      qstart(k3);
      psql(DB, `update public.pingpong_players set win_streak = 3 where nick = '점검기권을';`);
      const w0 = +psql(DB, `select wins_1v1 from public.pingpong_players where nick = '점검기권갑';`);
      const lo0 = +psql(DB, `select losses_1v1 from public.pingpong_players where nick = '점검기권을';`);
      must(json(`public.pingpong_match_result(${q1}, '${k3}', true, 1, 1, true, 9)`).status === 'wait', '107: 기권 판도 20초는 기다려야 해요');
      psql(DB, `update public.pingpong_match_players set claimed_at = now() - interval '25 seconds' where match_id = '${k3}';`);
      const f3 = json(`public.pingpong_match_result(${q1}, '${k3}', true, 1, 1, true, 9)`);
      must(f3.status === 'ok' && f3.quit === true && !f3.timeout && lab(f3, /^승리/) === 50 && lab(f3, /퍼펙트/) === 15 && lab(f3, /랠리/) === 10 && f3.coins.items.some((i) => /🏃/.test(i.label)),
        '107: 기권 판 정산이 이상해요: ' + JSON.stringify(f3).slice(0, 400));
      must(+psql(DB, `select wins_1v1 from public.pingpong_players where nick = '점검기권갑';`) === w0 + 1, '107: 기권 승리가 승수에 안 들어가요');
      must(psql(DB, `select losses_1v1 || ',' || win_streak from public.pingpong_players where nick = '점검기권을';`) === `${lo0 + 1},0`, '107: 나간 사람이 패배·연승 끊김으로 안 적혀요');
      must(json(`public.pingpong_match_result(${q2}, '${k3}', true, 0, 0)`).status === 'done', '107: 나간 사람이 나중에 결과를 낼 수 있어요');
    }
    // 33: 옛 함수는 브라우저(anon)에서 못 부름
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '33_close_old_finish.sql'), 'utf8'));
    let closed = false;
    try { json(`public.pingpong_match_finish(${ta}, '${m5}', true, 0, 0)`); } catch { closed = true; }
    must(closed, '33: 옛 경기 결과 함수 pingpong_match_finish가 아직 열려 있어요');
    // 86: 분쟁 판은 참여 코인만 (퍼펙트·랠리 보너스 제외) — 새 상대 쌍으로 (갑/을 판 수에 영향 없게)
    {
      const D1 = json(`public.pingpong_signup('점검분쟁갑', '1234')`), D2 = json(`public.pingpong_signup('점검분쟁을', '1234')`);
      const td1 = `'${D1.token}'`, td2 = `'${D2.token}'`, md = '00000000-0000-4000-8000-000000000861';
      must(json(`public.pingpong_match_join(${td1}, '${md}', '1v1', 0)`).status === 'ok' && json(`public.pingpong_match_join(${td2}, '${md}', '1v1', 1)`).status === 'ok', '86: 분쟁 판 입장 실패');
      psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${md}';`);
      json(`public.pingpong_match_result(${td1}, '${md}', true, 3, 3)`);
      const dd = json(`public.pingpong_match_result(${td2}, '${md}', true, 3, 3)`);
      must(dd.status === 'ok' && dd.disputed && dd.coins.total === 30 && !dd.coins.items.some((i) => i.label === '승리' || /퍼펙트|랠리/.test(i.label)), '86: 분쟁 판에 퍼펙트·랠리 코인이 들어갔어요: ' + JSON.stringify(dd.coins).slice(0, 300));
      must(!dd.coins.items.some((i) => /10판까지만|6판째/.test(i.label)) && dd.coins.items.some((i) => /⚠️/.test(i.label)), '88: 분쟁 판에 엉뚱한 판 수 줄이 떠요: ' + JSON.stringify(dd.coins.items));
      must(+psql(DB, `select wins_1v1 from public.pingpong_players where nick = '점검분쟁갑';`) === 0, '86: 분쟁 판에 승수가 들어갔어요');
    }
    // 86: PIN 잠금 누진제 (5회 실패 → 5분 잠금) + change_pin 기존 PIN 검증
    {
      const L = json(`public.pingpong_signup('점검잠금', '1234')`), tl = `'${L.token}'`;
      for (let i = 0; i < 4; i++) must(json(`public.pingpong_login('점검잠금', '0000')`).status === 'wrong_pin', '86: 틀린 PIN이 wrong_pin이 아니에요');
      const lk = json(`public.pingpong_login('점검잠금', '0000')`);
      must(lk.status === 'locked' && lk.wait === 300, '86: 5회 실패 뒤 5분 잠금이 아니에요: ' + JSON.stringify(lk));
      must(json(`public.pingpong_login('점검잠금', '1234')`).status === 'locked', '86: 잠긴 계정이 로그인됐어요');
      psql(DB, `update public.pingpong_players set locked_until = null where nick = '점검잠금';`);
      must(json(`public.pingpong_login('점검잠금', '1234')`).status === 'ok', '86: 잠금 해제 뒤 로그인이 안 돼요');
      must(json(`public.pingpong_change_pin(${tl}, '0000', '5678')`).status === 'wrong_pin', '86: 틀린 기존 PIN으로 PIN이 바뀌었어요');
      must(json(`public.pingpong_change_pin(${tl}, '1234', '5678')`).status === 'ok', '86: 올바른 기존 PIN으로 PIN 변경이 안 돼요');
      must(json(`public.pingpong_login('점검잠금', '5678')`).status === 'ok' && json(`public.pingpong_login('점검잠금', '1234')`).status === 'wrong_pin', '86: 바꾼 PIN으로 로그인이 안 되거나 옛 PIN이 살아 있어요');
      must(json(`public.pingpong_change_pin(${tl}, '5678')`).status === 'need_old_pin', '86: 구 2인자 change_pin이 PIN을 바꾸거나 다른 답을 줬어요');
    }
    // 87 👤 손님 닉네임 검사 (N-01): 금칙어·길이 → bad_nick, 회원 닉네임(대소문자·앞뒤 공백 무시) → taken
    {
      const gn = (n) => json(`public.pingpong_guest_nick('${n}')`).status;
      must(gn('새손님') === 'ok', '87: 처음 보는 닉네임이 ok가 아니에요');
      must(gn('운영자') === 'bad_nick' && gn('ad min') === 'bad_nick' && gn('') === 'bad_nick' && gn('열한글자인닉네임입니다') === 'bad_nick', '87: 금칙어·길이가 막히지 않아요');
      must(gn('점검잠금') === 'taken' && gn(' 점검잠금 ') === 'taken', '87: 회원 닉네임이 taken이 아니에요');
    }
    // 89 🔑 복구 코드 (N-04): PIN 확인 뒤 코드 받기 → 닉네임+코드+새 PIN으로 되찾기 (모든 기기 로그아웃 · 쓴 코드는 버림 · 틀리면 로그인과 같은 잠금)
    {
      const R = json(`public.pingpong_signup('점검복구', '1234')`), tr = `'${R.token}'`;
      must(json(`public.pingpong_recover_info(${tr})`).has === false, '89: 새 계정인데 복구 코드가 있다고 해요');
      must(json(`public.pingpong_recover('점검복구', 'AAAA-AAAA', '5678')`).status === 'no_code', '89: 코드를 만든 적 없는데 no_code가 아니에요');
      must(json(`public.pingpong_recover_code(${tr}, '0000')`).status === 'wrong_pin', '89: 틀린 PIN으로 복구 코드가 나왔어요');
      const rc = json(`public.pingpong_recover_code(${tr}, '1234')`);
      must(rc.status === 'ok' && /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(rc.code), '89: 복구 코드 모양이 이상해요: ' + JSON.stringify(rc));
      must(json(`public.pingpong_recover_info(${tr})`).has === true, '89: 코드를 만들었는데 has가 false예요');
      must(!JSON.stringify(json(`public.pingpong_me(${tr})`)).includes('recover'), '89: 내 정보에 복구 코드 해시가 보여요');
      must(json(`public.pingpong_recover('점검복구', '${rc.code}', '12')`).status === 'bad_pin', '89: 4자리가 아닌 새 PIN이 통과했어요');
      const bad = json(`public.pingpong_recover('점검복구', 'AAAA-AAAA', '5678')`);
      must(bad.status === 'wrong_code' && bad.left === 4, '89: 틀린 코드가 wrong_code(남은 4번)가 아니에요: ' + JSON.stringify(bad));
      const ok = json(`public.pingpong_recover('점검복구', '${rc.code.toLowerCase().replace('-', ' ')}', '5678')`);
      must(ok.status === 'ok' && ok.token && /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(ok.code) && ok.code !== rc.code, '89: 맞는 코드(소문자·공백)로 되찾기가 안 되거나 새 코드가 없어요: ' + JSON.stringify(ok).slice(0, 200));
      must(json(`public.pingpong_me(${tr})`).status === 'no_session', '89: 되찾은 뒤에도 옛 기기 로그인이 살아 있어요');
      must(json(`public.pingpong_login('점검복구', '5678')`).status === 'ok' && json(`public.pingpong_login('점검복구', '1234')`).status === 'wrong_pin', '89: 새 PIN으로 로그인이 안 되거나 옛 PIN이 살아 있어요');
      must(json(`public.pingpong_recover('점검복구', '${rc.code}', '9999')`).status === 'wrong_code', '89: 한 번 쓴 복구 코드가 또 통했어요');
      for (let i = 0; i < 3; i++) json(`public.pingpong_recover('점검복구', 'AAAA-AAAA', '9999')`);
      const lk = json(`public.pingpong_recover('점검복구', 'AAAA-AAAA', '9999')`);
      must(lk.status === 'locked' && lk.wait === 300 && json(`public.pingpong_recover('점검복구', '${ok.code}', '9999')`).status === 'locked', '89: 코드 5번 틀려도 잠기지 않아요: ' + JSON.stringify(lk));
      must(json(`public.pingpong_login('점검복구', '5678')`).status === 'locked', '89: 코드로 잠근 계정이 로그인돼요 (잠금은 같은 칸)');
    }
    // 104 ❄️ 눈싸움 업적: 처음엔 40번까지 · 바로 또 부르면 1번만 · 쓰러뜨림 ≤ 맞힘 · 하루 100번 · 손님 X
    {
      const S = json(`public.pingpong_signup('점검눈싸움', '1234')`), ts = `'${S.token}'`;
      const snow = (h, g, d, c) => json(`public.pingpong_xmas_snow(${ts}, ${h}, ${g}, ${d}, ${c})`);
      must(json(`public.pingpong_xmas_snow(null, 5, 0, 0, false)`).status === 'no_session', '104: 손님이 눈싸움 업적을 셌어요');
      const r1 = snow(999, 999, 999, true), ids = (r) => (r.new || []).map((x) => x.id);
      must(r1.status === 'ok' && ['xm_snowhit10', 'xm_snowgot20', 'xm_snowdown5', 'xm_snow3'].every((id) => ids(r1).includes(id)) && !ids(r1).includes('xm_snowhit100'), '104: 첫 묶음(최대 40) 업적이 이상해요: ' + JSON.stringify(ids(r1)));
      snow(50, 0, 0, false); // 바로 또 → 1번만
      const n = JSON.parse(q(`reset role; select ach_n::text from public.pingpong_players where nick = '점검눈싸움';`));
      must(n.snow_hit === 41 && n.snow_got === 80 && n.snow_down === 40 && n.snow_dh === 41, '104: 1.5초 상한이 안 맞아요: ' + JSON.stringify(n));
      q(`reset role; update public.pingpong_players set ach_n = ach_n || '{"snow_t": 0}'::jsonb where nick = '점검눈싸움';`);
      snow(999, 0, 0, false);
      const n2 = JSON.parse(q(`reset role; select ach_n::text from public.pingpong_players where nick = '점검눈싸움';`));
      must(n2.snow_dh === 81 && n2.snow_hit === 81, '104: 두 번째 묶음 상한(40)이 안 맞아요: ' + JSON.stringify(n2));
    }
    // 90 🎄 소원 금칙어 + 크리스마스 끝나는 날 (L-12·L-13): 욕설 소원 저장 막음·목록에서 뺌, 보통 문장은 통과 / xmas_end 다음 날부터 소원·공감·선물 상자 ended
    {
      const W = json(`public.pingpong_signup('점검소원', '1234')`), tw = `'${W.token}'`;
      const save = (t) => json(`public.pingpong_xmas_wish_save(${tw}, '${t}', 'star', false)`);
      must(save('시 발 진짜').status === 'bad_text' && save('ㅅㅂ').status === 'bad_text', '90: 욕설 소원이 저장됐어요');
      const okW = save('새끼 고양이 보지 말고 자지 않고 관리자님 감사');
      must(okW.status === 'ok', '90: 보통 문장 소원이 막혔어요: ' + JSON.stringify(okW).slice(0, 200));
      psql(DB, `update public.pingpong_xmas_wishes set text = '병신' where id = '${okW.wish.id}';`);   // 예전에 달린 욕설 소원 흉내
      const ls = json(`public.pingpong_xmas_wishes_list(${tw})`);
      must(!ls.wishes.some((w) => w.id === okW.wish.id) && ls.mine?.text === '병신' && ls.ended === false, '90: 욕설 소원이 목록에 보이거나 내 소원 칸에서 사라졌어요: ' + JSON.stringify(ls).slice(0, 300));
      must(json(`public.pingpong_xmas_gift_open(${tw})`).status === 'closed', '90: advent_on 꺼졌는데 선물 상자가 열렸어요');
      psql(DB, `update public.pingpong_xmas_config set value = 'true' where key = 'advent_on'; update public.pingpong_xmas_config set value = to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM-DD') where key = 'xmas_end';`);
      must(json(`public.pingpong_xmas_gift_open(${tw})`).status === 'ok', '90: 마지막 날(오늘)인데 선물 상자가 안 열려요');
      psql(DB, `update public.pingpong_xmas_config set value = to_char((now() at time zone 'Asia/Seoul')::date - 1, 'YYYY-MM-DD') where key = 'xmas_end';`);
      const gs = json(`public.pingpong_xmas_gift_status(${tw})`);
      must(gs.ended === true && gs.on === false && gs.count === 1, '90: 끝난 뒤 선물 상자 상태가 이상해요: ' + JSON.stringify(gs).slice(0, 200));
      must(json(`public.pingpong_xmas_gift_open(${tw})`).status === 'ended', '90: 끝난 뒤에도 선물 상자가 돼요');
      // 197 🌟 소원 별자리: 크리스마스가 끝나도 소원·공감은 됨 · 번호 no · 숨긴 소원은 공감 못 함
      psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '1 minute' where player_id = '${W.player.id}';`);
      const sw = save('별이 된 소원'), sl = json(`public.pingpong_xmas_wishes_list(${tw})`), me = sl.wishes.find((x) => x.id === sw.wish?.id), lk = () => json(`public.pingpong_xmas_wish_like(${tw}, '${sw.wish.id}')`);
      must(sw.status === 'ok' && sl.ended === false && me?.no === sw.wish.no && me.no === +psql(DB, 'select count(*) from public.pingpong_xmas_wishes;'), '197: 끝난 뒤 소원 쓰기·번호가 이상해요: ' + JSON.stringify(sw).slice(0, 200));
      const k1 = lk(), k2 = lk(); must(k1.liked === true && k1.likes === 1 && k2.liked === false && k2.likes === 0, '197: 끝난 뒤 공감이 안 돼요');
      psql(DB, `update public.pingpong_xmas_wishes set hidden = true where id = '${sw.wish.id}';`); must(lk().status === 'not_found', '197: 숨긴 소원에 공감이 돼요');
      psql(DB, `update public.pingpong_xmas_config set value = 'false' where key = 'advent_on'; update public.pingpong_xmas_config set value = null where key = 'xmas_end'; delete from public.pingpong_xmas_checkin where player_id = '${W.player.id}';`);
      psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '1 minute' where player_id = '${W.player.id}';`); // 103: 30초 간격 건너뛰기
      must(save('메리 크리스마스').status === 'ok', '90: 끝나는 날을 지웠는데 소원이 안 돼요');
    }
    // 91 🚩 소원 신고 (L-12, D-13 ㉯): 서로 다른 3명이 신고하면 숨김 · 내 소원·두 번 신고 막기 · 고쳐도 계속 숨김 · 내 소원 칸엔 hidden
    {
      const A = json(`public.pingpong_signup('점검신고글', '1234')`), ta = `'${A.token}'`;
      const w = json(`public.pingpong_xmas_wish_save(${ta}, '눈이 왔으면 좋겠다', 'ball', false)`).wish;
      const R = [1, 2, 3].map((i) => `'${json(`public.pingpong_signup('점검신고${i}', '1234')`).token}'`);
      const rep = (t) => json(`public.pingpong_xmas_wish_report(${t}, '${w.id}')`);
      must(rep(ta).status === 'own', '91: 내 소원을 신고할 수 있어요');
      must(json(`public.pingpong_xmas_wish_report('', '${w.id}')`).status === 'no_session', '91: 로그인 안 하고 신고돼요');
      const r1 = rep(R[0]);
      must(r1.status === 'ok' && r1.hidden === false && rep(R[0]).status === 'already', '91: 첫 신고·두 번 신고가 이상해요: ' + JSON.stringify(r1));
      const l1 = json(`public.pingpong_xmas_wishes_list(${R[0]})`).wishes.find((x) => x.id === w.id);
      must(l1 && l1.reported === true, '91: 신고 2명까지는 보여야 하고 내가 신고한 표시가 있어야 해요');
      must(rep(R[1]).hidden === false && rep(R[2]).hidden === true, '91: 3명째 신고에 숨겨지지 않아요');
      must(!json(`public.pingpong_xmas_wishes_list(${R[0]})`).wishes.some((x) => x.id === w.id), '91: 숨긴 소원이 목록에 보여요');
      must(json(`public.pingpong_xmas_wishes_list(${ta})`).mine?.hidden === true, '91: 내 소원 칸에 hidden이 없어요');
      psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '1 minute' where player_id = '${A.player.id}';`);
      const w2 = json(`public.pingpong_xmas_wish_save(${ta}, '새 소원', 'ball', false)`);
      must(w2.status === 'ok' && w2.wish.id !== w.id, '103: 숨겨진 뒤 새 소원이 안 달려요: ' + JSON.stringify(w2).slice(0, 200));
      const lm = json(`public.pingpong_xmas_wishes_list(${ta})`);
      must(!lm.wishes.some((x) => x.id === w.id) && lm.wishes.some((x) => x.id === w2.wish.id) && lm.my_hidden === 1 && lm.my_count === 2 && lm.mine?.id === w2.wish.id,
        '103: 숨긴 소원이 보이거나 새 소원이 안 보이거나 내 칸이 이상해요: ' + JSON.stringify({ ...lm, wishes: undefined }));
    }
    // 109 📷 소원 사진: 내 소원·10분 안·한 번만·JPEG 모양·크기 · 목록 has_photo · 숨기면 사진도 안 보임
    {
      const P = json(`public.pingpong_signup('점검사진', '1234')`), O = json(`public.pingpong_signup('점검사진남', '1234')`), tp = `'${P.token}'`;
      const w = json(`public.pingpong_xmas_wish_save(${tp}, '사진 소원', 'gift', false)`).wish;
      const img = 'data:image/jpeg;base64,' + 'QUJD'.repeat(50);
      const add = (t, id, ph) => json(`public.pingpong_xmas_wish_photo_add(${t}, '${id}', '${ph}')`).status;
      must(add(`'${O.token}'`, w.id, img) === 'not_found' && add(`''`, w.id, img) === 'no_session', '109: 남의 소원·로그인 없이 사진이 붙어요');
      must(add(tp, w.id, 'data:image/png;base64,QUJD') === 'bad_photo' && add(tp, w.id, img + '<script>') === 'bad_photo'
        && add(tp, w.id, 'data:image/jpeg;base64,' + 'A'.repeat(160000)) === 'bad_photo', '109: 이상한 사진·큰 사진이 붙어요');
      must(add(tp, w.id, img) === 'ok' && add(tp, w.id, img) === 'already', '109: 사진 붙이기·두 번 막기가 이상해요');
      const lw = json(`public.pingpong_xmas_wishes_list('')`).wishes.find((x) => x.id === w.id);
      must(lw && lw.has_photo === true && json(`public.pingpong_xmas_wish_photo('${w.id}')`).photo === img, '109: 목록 has_photo·사진 보기가 이상해요');
      psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '11 minutes' where player_id = '${P.player.id}';`);
      const w2 = json(`public.pingpong_xmas_wish_save(${tp}, '두 번째', 'ball', false)`).wish;
      must(add(tp, w.id, img) !== 'ok', '109: 오래된 소원에 사진이 또 붙어요');
      psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '11 minutes' where id = '${w2.id}';`);
      must(add(tp, w2.id, img) === 'too_late', '109: 10분 지난 소원에 사진이 붙어요');
      psql(DB, `update public.pingpong_xmas_wishes set hidden = true where id = '${w.id}';`);
      must(json(`public.pingpong_xmas_wish_photo('${w.id}')`).status === 'not_found', '109: 숨긴 소원 사진이 보여요');
    }
    // 100 🎄 크리스마스 선물: 첫 소원 = 눈 오는 밤 · 5번째 = 산타 흰 수염 · 이미 가졌으면 대신 코인(고급 300 · 전설 1,000)
    {
      must(psql(DB, `select string_agg(key || '=' || value, ',' order by key) from public.pingpong_xmas_config where key in ('advent_reward_5', 'advent_reward_10', 'wish_reward_item_id');`)
        === 'advent_reward_10=emote_xmas_santa,advent_reward_5=acc_xmas_beard,wish_reward_item_id=bg_snow', '100: 선물 설정이 안 들어갔어요');
      const A = json(`public.pingpong_signup('점검선물새', '1234')`), B = json(`public.pingpong_signup('점검선물헌', '1234')`);
      psql(DB, `insert into public.pingpong_inventory(player_id, item_id) values ('${B.player.id}', 'bg_snow'), ('${B.player.id}', 'acc_xmas_beard') on conflict do nothing;`);
      const coins = (id) => +psql(DB, `select coins from public.pingpong_players where id = '${id}';`);
      const a0 = coins(A.player.id), b0 = coins(B.player.id);
      const wa = json(`public.pingpong_xmas_wish_save('${A.token}', '눈 오는 밤', 'ball', false)`);
      const wb = json(`public.pingpong_xmas_wish_save('${B.token}', '눈 오는 밤', 'ball', false)`);
      must(wa.status === 'ok' && wa.reward == null && coins(A.player.id) === a0
        && +psql(DB, `select count(*) from public.pingpong_inventory where player_id = '${A.player.id}' and item_id = 'bg_snow';`) === 0, '197: 끝난 첫 소원 선물이 나와요: ' + JSON.stringify(wa).slice(0, 200));
      must(wb.status === 'ok' && wb.reward == null && coins(B.player.id) === b0, '197: 끝난 첫 소원 선물 코인이 나와요: ' + JSON.stringify(wb).slice(0, 200));
      psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '1 minute' where player_id = '${B.player.id}';`);
      const wb2 = json(`public.pingpong_xmas_wish_save('${B.token}', '두 번째 소원', 'ball', false)`);
      must(wb2.status === 'ok' && wb2.reward == null && wb2.reward_coins === 0 && coins(B.player.id) === b0, '103: 두 번째 소원에 선물·코인이 또 나와요: ' + JSON.stringify(wb2).slice(0, 200));
      // 5번째 상자: 4일치 기록을 미리 넣고 열기
      psql(DB, `update public.pingpong_xmas_config set value = 'true' where key = 'advent_on';
        insert into public.pingpong_xmas_checkin(player_id, day_kst, n, coins) select p, (now() at time zone 'Asia/Seoul')::date - (5 - n), n, n * 100
          from unnest(array['${A.player.id}'::uuid, '${B.player.id}'::uuid]) p, generate_series(1, 4) n;`);
      const ga = json(`public.pingpong_xmas_gift_open('${A.token}')`), gb = json(`public.pingpong_xmas_gift_open('${B.token}')`);
      must(ga.n === 5 && ga.special === 'acc_xmas_beard' && ga.already_owned === false && ga.bonus === 0 && ga.player.coins === a0 + 500, '100: 5번째 선물이 이상해요: ' + JSON.stringify(ga).slice(0, 200));
      must(gb.n === 5 && gb.already_owned === true && gb.bonus === 300 && gb.player.coins === b0 + 500 + 300, '100: 이미 가진 수염에 300코인이 안 나와요: ' + JSON.stringify(gb).slice(0, 200));
      psql(DB, `update public.pingpong_xmas_config set value = 'false' where key = 'advent_on'; delete from public.pingpong_xmas_checkin where player_id in ('${A.player.id}', '${B.player.id}');`);
    }
    // 103 🎄 소원 여러 개: 늘 새 소원 · 30초 간격(wait) · 한국 날짜 하루 5개(limit) · 어제 것은 안 셈
    {
      // 아래에서 소원 시각을 31초씩 5번(약 2분 반) 뒤로 미룸 → 한국 자정 무렵이면 날짜가 갈려 개수가 달라짐: 23:59:30~00:03:00에는 지나갈 때까지 기다림
      const kst = +psql(DB, `select extract(epoch from (now() at time zone 'Asia/Seoul')::time);`), hold = kst < 180 ? 180 - kst : kst > 86370 ? 86580 - kst : 0;
      if (hold > 0) psql(DB, `select pg_sleep(${hold});`);
      const P = json(`public.pingpong_signup('점검여러소원', '1234')`), tp = `'${P.token}'`;
      const sv = (t) => json(`public.pingpong_xmas_wish_save(${tp}, '${t}', 'cane', true)`);
      const back = (iv) => psql(DB, `update public.pingpong_xmas_wishes set created_at = created_at - interval '${iv}' where player_id = '${P.player.id}';`);
      const s1 = sv('하나');
      must(s1.status === 'ok' && s1.today === 1 && s1.max === 5 && s1.is_new === true, '103: 첫 소원이 이상해요: ' + JSON.stringify(s1).slice(0, 200));
      const sw = sv('바로 또');
      must(sw.status === 'wait' && sw.wait > 0 && sw.wait <= 30 && json(`public.pingpong_xmas_wishes_list(${tp})`).my_wait > 0, '103: 30초 안에 또 달려요: ' + JSON.stringify(sw));
      for (const t of ['둘', '셋', '넷', '다섯']) { back('31 seconds'); must(sv(t).status === 'ok', '103: 하루 5개 안인데 안 달려요'); }
      back('31 seconds');
      const sl = sv('여섯');
      must(sl.status === 'limit' && sl.max === 5, '103: 하루 6번째가 달려요: ' + JSON.stringify(sl));
      const ll = json(`public.pingpong_xmas_wishes_list(${tp})`);
      must(ll.my_today === 5 && ll.my_max === 5 && ll.my_count === 5 && ll.mine?.text === '다섯' && ll.wishes.filter((x) => x.is_mine).length === 5, '103: 목록의 내 개수가 이상해요: ' + JSON.stringify({ ...ll, wishes: undefined }));
      back('1 day');
      must(sv('내일 첫 소원').status === 'ok' && json(`public.pingpong_xmas_wishes_list(${tp})`).my_today === 1, '103: 날이 바뀌어도 하루 개수가 안 풀려요');
      psql(DB, `delete from public.pingpong_xmas_wishes where player_id = '${P.player.id}';`);
    }
    // 86: 낚시 잡기 중복 방지 — 한 번 잡은 캐스트는 두 번 잡히지 않음 (동시 호출은 행 잠금으로 직렬화)
    {
      const F = json(`public.pingpong_signup('점검낚시86', '1234')`), tf = `'${F.token}'`;
      psql(DB, `update public.pingpong_players set fish_cast_at = now() - interval '10 seconds' where nick = '점검낚시86';`);
      const cc = json(`public.pingpong_fish_cast(${tf}, 13, null, 0, 0.5, false)`);
      must(cc.status === 'ok' && cc.cast?.id, '86: 낚시 던지기 실패: ' + JSON.stringify(cc).slice(0, 200));
      must(json(`public.pingpong_fish_cast(${tf}, 13, null, 0, 0.5, false)`).status === 'too_soon', '86: 5초 안에 또 던져졌어요');
      psql(DB, `update public.pingpong_players set fish_cast = jsonb_set(fish_cast, '{at}', to_jsonb(extract(epoch from clock_timestamp()) - 30)) where nick = '점검낚시86';`);
      must(json(`public.pingpong_fish_finish(${tf}, '${cc.cast.id}', true, true)`).status === 'ok', '86: 낚시 잡기 실패');
      must(json(`public.pingpong_fish_finish(${tf}, '${cc.cast.id}', true, true)`).status === 'no_cast', '86: 같은 물고기를 두 번 잡았어요');
      // 뒤쪽 월척 랭킹 점검(점검봇만 있다고 봄)에 섞이지 않게 이 점검 계정의 낚시 기록은 지움
      psql(DB, `delete from public.pingpong_fish_log where player_id = '${F.player.id}'; delete from public.pingpong_fish_dex where player_id = '${F.player.id}';`);
    }
    // 49 🚚 광장 음식: 위에서 32를 다시 실행해 덮였으니 49를 다시 → 사기(값·효과·하나만) + 경기·혼자 하기 효과가 붙는지 (쉬는 시간과 더하기)
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '49_plaza_food.sql'), 'utf8'));
    const FR = await import(path.join(ROOT, 'src', 'games', 'props', 'rules.js'));
    psql(DB, `update public.pingpong_players set coins = 15 where nick = '점검결과갑';`);
    must(json(`public.pingpong_plaza_buy(${ta}, 'pizza')`).status === 'bad_item', '49: 없는 음식이 팔려요');
    const f1 = json(`public.pingpong_plaza_buy(${ta}, 'coffee')`);
    must(f1.status === 'ok' && f1.player.coins === 15 - FR.FOOD_FX.coffee.price && f1.player.food === 'coffee' && f1.player.food_left > 590, '49: 커피 사기가 이상해요: ' + JSON.stringify(f1).slice(0, 200));
    must(json(`public.pingpong_plaza_buy(${ta}, 'coffee')`).status === 'busy', '49: 두 번 눌러 두 번 샀어요');
    must(json(`public.pingpong_plaza_buy(${ta}, 'hotdog')`).status === 'coins', '49: 코인이 모자란데 샀어요');
    const m6 = '00000000-0000-4000-8000-000000000491';
    start(m6);
    fin(ta, m6, true); fin(tb, m6, false);
    const a6 = fin(ta, m6, true), sum6 = (r) => r.coins.items.reduce((x, i) => x + i.coins, 0);
    const food6 = a6.coins.items.find((i) => /커피/.test(i.label));
    const base6 = a6.coins.items.filter((i) => !/커피|쉬는 시간/.test(i.label)).reduce((x, i) => x + i.coins, 0);
    must(a6.status === 'ok' && food6 && food6.coins === Math.ceil(base6 * 0.3) && sum6(a6) === a6.coins.total, '49: 커피 효과(1대1 +30%)가 경기 코인에 안 붙어요: ' + JSON.stringify(a6.coins).slice(0, 300));
    psql(DB, `update public.pingpong_players set coins = 100, food = 'ade', food_until = now() + interval '5 minutes', ai_at = now() - interval '100 seconds', ai_rem = 0, ai_day_coins = 0 where nick = '점검결과갑';`);
    json(`public.pingpong_ai_start(${ta})`);
    psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds' where nick = '점검결과갑';`);
    const ai6 = json(`public.pingpong_ai_rally(${ta}, 30)`);
    must(ai6.status === 'ok' && ai6.food === 'ade' && ai6.food_coins === 3 && ai6.coins === 10 + 3 + ai6.bonus, '49: 에이드 효과(혼자 하기 +30%)가 이상해요: ' + JSON.stringify(ai6).slice(0, 200));
    psql(DB, `update public.pingpong_players set food_until = now() - interval '1 second', ai_at = now() - interval '100 seconds', ai_rem = 0 where nick = '점검결과갑';`);
    must(json(`public.pingpong_ai_rally(${ta}, 30)`).food_coins === 0, '49: 시간이 끝났는데 효과가 붙어요');
    // 서버 규칙 == 화면 규칙 (rules.js foodPct)
    for (const f of [...Object.keys(FR.FOOD_FX).filter((f) => f !== 'lucky'), null]) for (const k of ['match', 'ai', 'fish']) for (const w of [true, false]) { // 🍀 행운은 50에서
      const srvP = +psql(DB, `select public.pingpong__food_pct(${f ? `'${f}'` : 'null'}, now() + interval '1 minute', '${k}', now(), ${w});`);
      must(srvP === FR.foodPct(f, k, w), `49: 음식 효과 %가 서버와 화면이 달라요: ${f} ${k} ${w} 서버 ${srvP}`);
    }
    // 50 ⛲ 분수 동전 · 🔭 망원경: 1코인 · 1.5초 안 두 번 눌림 · 🍀 행운은 하루 3번까지(효과 = 셋 모두 +30%)
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '50_plaza_fountain.sql'), 'utf8'));
    for (const k of ['match', 'ai', 'fish']) must(+psql(DB, `select public.pingpong__food_pct('lucky', now() + interval '1 minute', '${k}', now(), false);`) === FR.foodPct('lucky', k), '50: 행운 %가 서버와 화면이 달라요');
    psql(DB, `update public.pingpong_players set coins = 500, food = 'coffee', food_until = now() + interval '5 minutes', plaza_at = null, lucky_day = null, lucky_n = 0 where nick = '점검결과갑';`);
    const s1 = json(`public.pingpong_plaza_buy(${ta}, 'scope')`);
    must(s1.status === 'ok' && s1.player.coins === 499 && s1.player.food === 'coffee', '50: 망원경이 이상해요: ' + JSON.stringify(s1).slice(0, 200));
    must(json(`public.pingpong_plaza_buy(${ta}, 'coin')`).status === 'busy', '50: 1.5초 안에 또 던져졌어요');
    let lucks = 0, firstLuck = null;
    for (let i = 0; i < 200; i++) {
      psql(DB, `update public.pingpong_players set plaza_at = null where nick = '점검결과갑';`);
      const c = json(`public.pingpong_plaza_buy(${ta}, 'coin')`);
      must(c.status === 'ok' && c.player.coins === 498 - i, '50: 동전이 이상해요: ' + JSON.stringify(c).slice(0, 200));
      if (c.luck) { lucks++; firstLuck ||= c; }
    }
    must(lucks >= 1 && lucks <= FR.PLAZA_USE.coin.luckMax, '50: 행운 수가 이상해요(1~3이어야): ' + lucks);
    must(firstLuck.player.food === 'lucky' && firstLuck.player.food_left > 590, '50: 행운이 효과로 안 들어가요: ' + JSON.stringify(firstLuck).slice(0, 200));
    // 77 🎉 이번 주 +150%: 위에서 49를 다시 실행해 덮였으니 76·77을 다시 → 기본 코인(참여·승리 10 · 퍼펙트·랠리 5) + 기간이면 '🎉 이번 주 +150%' 줄 / 혼자 하기 3번에 1 · 하루 250(기간이면 +150% · 625)
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '76_more_coins.sql'), 'utf8'));
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '77_week_boost.sql'), 'utf8'));
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '86_security_patch.sql'), 'utf8')); // 86: 77을 다시 실행해 덮인 경기·혼자 하기 정산을 보안 패치 버전으로 되돌림
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '88_match_result_lines.sql'), 'utf8')); // 88: 86이 덮은 경기 결과 줄 고침 되돌림
    restoreFinal('49·50·76·77 다시 실행'); // E-05: 77이 덮은 83 눈썰매 +20% 등 모두 최종 버전으로
    const BST = +psql(DB, `select public.pingpong__boost_pct(now());`);
    must(+psql(DB, `select public.pingpong__boost_pct(timestamptz '2026-12-13 23:59:59+09');`) === 0 && +psql(DB, `select public.pingpong__boost_pct(timestamptz '2026-12-14 00:00:00+09');`) === 0, '108: 이번 주 +150%는 조기 종료(늘 0)여야 해요');
    {
      const C = json(`public.pingpong_signup('점검코인갑', '1234')`), D = json(`public.pingpong_signup('점검코인을', '1234')`);
      const tc = `'${C.token}'`, td = `'${D.token}'`, m7 = '00000000-0000-4000-8000-000000000761';
      must(json(`public.pingpong_match_join(${tc}, '${m7}', '1v1', 0)`).status === 'ok' && json(`public.pingpong_match_join(${td}, '${m7}', '1v1', 1)`).status === 'ok', '76 경기 입장 실패');
      psql(DB, `update public.pingpong_matches set started_at = now() - interval '2 minutes' where id = '${m7}';`);
      json(`public.pingpong_match_result(${tc}, '${m7}', true, 2, 1)`); json(`public.pingpong_match_result(${td}, '${m7}', false, 0, 0)`);
      const r7 = json(`public.pingpong_match_result(${tc}, '${m7}', true, 2, 1)`);
      const c7 = (l) => r7.coins?.items.find((i) => i.label === l)?.coins;
      must(r7.status === 'ok' && c7('경기 참여 (2분 30초가 안 된 판)') === 30 && c7('승리') === 50 && c7('퍼펙트 3연속 ×2') === 30 && c7('랠리 10회 이상 ×1') === 10
        && (BST ? c7('🎉 이번 주 +150%') === 180 && !r7.coins.items.some((i) => /쉬는 시간/.test(i.label)) : !r7.coins.items.some((i) => /이번 주/.test(i.label))),
        '77: 경기 코인(기본 + 이번 주 +150%)이 이상해요: ' + JSON.stringify(r7.coins).slice(0, 300));
      json(`public.pingpong_ai_start(${tc})`);
      psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds', ai_rem = 0, ai_day = (now() at time zone 'Asia/Seoul')::date, ai_day_coins = 3970 where nick = '점검코인갑';`);
      const a7 = json(`public.pingpong_ai_rally(${tc}, 13)`);   // 107: 13번 = 6코인(2번에 1, +이번 주 9 또는 쉬는 시간 3), 남은 1번
      must(a7.status === 'ok' && a7.coins - a7.bonus === 6 && (!BST || a7.bonus === 9) && a7.day_max === null && +psql(DB, `select ai_rem from public.pingpong_players where nick = '점검코인갑';`) === 1,
        '107: 혼자 하기(2번에 1 + 이번 주 +150%)가 이상해요: ' + JSON.stringify(a7).slice(0, 200));
      psql(DB, `update public.pingpong_players set ai_at = now() - interval '100 seconds' where nick = '점검코인갑';`);
      const b7 = json(`public.pingpong_ai_rally(${tc}, 100)`);
      must(b7.capped === false && b7.day_coins > 4000, '172: 혼자 하기 하루 한도가 남아 있어요: ' + JSON.stringify(b7).slice(0, 200));
    }
  }
  // 28 낚시: 기포 자리 서버 == 화면(rules.js), 던지기 → 잡기(최소 시간·코인·도감·업적·탁구채) · 랭킹
  {
    const R = await import(path.join(ROOT, 'src', 'games', 'fishing', 'rules.js'));
    const t0 = Date.parse('2026-11-25T03:00:00Z') / 1000, ts = Array.from({ length: 160 }, (_, i) => t0 + i * 37.3);
    const srvB = psql(DB, `select string_agg(coalesce((select string_agg(round(b.x::numeric, 4) || ':' || round(b.z::numeric, 4), ' ' order by b.x) from public.pingpong__fish_bubbles(to_timestamp(t)) b), '-'), ';' order by n) from unnest(array[${ts.join(',')}]::float8[]) with ordinality as x(t, n);`).split(';');
    let seen = 0;
    ts.forEach((t, i) => {
      const js = R.activeBubbles(t, 'normal').sort((p, q) => p.x - q.x).map((b) => b.x.toFixed(4) + ':' + b.z.toFixed(4)).join(' ') || '-';
      if (js !== '-') seen++;
      must(srvB[i] === js, `기포 자리가 서버와 화면이 달라요: ${t} 서버 ${srvB[i]} 화면 ${js}`);
    });
    must(seen > 10, '기포가 거의 안 나와요: ' + seen);
    // 36 ㄷ자 선착장: 서는 곳·찌 자리(판 위면 판 넘어 물까지) 서버 == rules.js landingPoint, 찌는 나무 판 위에 안 떨어짐
    {
      const ins = [];
      for (let i = 0; i < 150; i++) ins.push([-9 + ((i * 7.31) % 40), 38 + ((i * 3.17) % 22), ((i * 0.37) % 2) - 1, (i * 0.113) % 1]);
      const col = (k) => `array[${ins.map((q) => q[k]).join(',')}]::float8[]`;
      const srvL = psql(DB, `select string_agg(round(l.x::numeric, 4) || ':' || round(l.z::numeric, 4), ' ' order by n) from generate_series(1, ${ins.length}) n, lateral public.pingpong__fish_land((${col(0)})[n], (${col(1)})[n], (${col(2)})[n], (${col(3)})[n]) l;`).split(' ');
      ins.forEach((q, i) => {
        const p = R.landingPoint(q[0], q[2], q[3], q[1]);
        must(srvL[i] === p.x.toFixed(4) + ':' + p.z.toFixed(4), `36: 찌 자리가 서버와 화면이 달라요: ${q} 서버 ${srvL[i]} 화면 ${p.x.toFixed(4)}:${p.z.toFixed(4)}`);
        must(!R.WOOD.some((w) => p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1), `36: 찌가 나무 판 위에 떨어져요: ${q} → ${p.x}, ${p.z}`);
      });
      // 154 ⚓ 항구 세 줄: 찌·장르가 서버 == rules.js, 찌가 부두·테트라포드·서쪽 팔 위에 안 떨어짐, 마당 끝은 7m까지, 항구는 구역 없음(null)
      {
        const hs = [];
        for (let i = 0; i < 180; i++) { const s = R.STANDS[R.HARBOR0 + (i % 3)], j = i * 0.6180339; hs.push([s.x0 - 0.6 + ((j * 3.1) % 1) * (s.x1 - s.x0 + 1.2), s.z0 - 0.4 + ((j * 7.7) % 1) * (s.z1 - s.z0 + 0.8), i % 9 ? ((i * 0.37) % 2) - 1 : i % 2 ? 1 : -1, i % 7 ? (i * 0.113) % 1 : 1]); }
        const c2 = (k) => `array[${hs.map((q) => q[k]).join(',')}]::float8[]`;
        const out = psql(DB, `select string_agg(round(l.x::numeric, 4) || ':' || round(l.z::numeric, 4) || ':' || coalesce(public.pingpong__fish_genre((${c2(0)})[n], (${c2(1)})[n]), 'off'), ' ' order by n) from generate_series(1, ${hs.length}) n, lateral public.pingpong__fish_land((${c2(0)})[n], (${c2(1)})[n], (${c2(2)})[n], (${c2(3)})[n]) l;`).split(' ');
        hs.forEach((q, i) => {
          const p = R.landingPoint(q[0], q[2], q[3], q[1]), g = R.standGenre(q[0], q[1]), [sx, sz] = R.clampStand(q[0], q[1]);
          must(out[i] === `${p.x.toFixed(4)}:${p.z.toFixed(4)}:${g}`, `154: 항구 찌·장르가 서버와 화면이 달라요: ${q} 서버 ${out[i]} 화면 ${p.x.toFixed(4)}:${p.z.toFixed(4)}:${g}`);
          must(g === 'off' && p.z > 47.7 && p.z < 63.2 && p.x > -29.6 && p.x < -6.7 && !(p.x < -22.1 && p.z < 59.3), `154: 항구 찌가 물이 아닌 곳에 떨어져요: ${q} → ${p.x}, ${p.z}`);
          must(i % 3 !== 2 || Math.hypot(p.x - sx, p.z - sz) < 7.01, `154: 마당 끝에서 7m보다 멀리 갔어요: ${q}`);
        });
        const cnt = {}; for (let n = 0; n < 4000; n++) for (const b of R.slotBubbles(1e7 + n, 114)) cnt[b.genre] = (cnt[b.genre] || 0) + 1;
        must(Object.keys(cnt).length === 4 && Object.values(cnt).every((v) => Math.abs(v - 2000) < 200), '154: 기포가 네 곳에 고르게 안 나와요: ' + JSON.stringify(cnt));
      }
      // 46: 팔에서 가장 멀리 던진 부채꼴 끝이 둥근 원 (어느 방향이든 18m, 꺾이지 않음)
      for (const [sx, sz] of [[-4, 45.7], [-4, 51], [26, 46], [26, 56]]) for (let k = -1; k <= 1; k += 0.25) {
        const L = R.landingPoint(sx, k, 1, sz), d = Math.hypot(L.x - sx, L.z - sz);
        must(Math.abs(d - 18) < 0.01 && L.z >= 43, `46: 팔 부채꼴 끝이 18m 원이 아니에요: ${sx},${sz} aim ${k} → ${d.toFixed(2)}m z ${L.z.toFixed(2)}`);
      }
      // 45: 팔에서는 바깥 바다 쪽으로 (서쪽 팔 → 서쪽, 동쪽 팔 → 동쪽), 절벽(z 43 밑)에는 안 떨어짐
      for (const aim of [-1, 0, 1]) for (const pw of [0, 0.5, 1]) {
        const w = R.landingPoint(-4, aim, pw, 52), e = R.landingPoint(26, aim, pw, 52), f = R.landingPoint(11, aim, pw, 44);
        must(w.x < -6.5 && e.x > 28.5 && f.z > 46 && w.z >= 43 && e.z >= 43, `45: 던지는 방향이 이상해요: 서 ${w.x},${w.z} 동 ${e.x},${e.z} 앞 ${f.x},${f.z}`);
      }
    }
    // 30: 서버 시각 (브라우저 기포 시계 맞추기) — anon으로 부를 수 있고 지금 시각
    const srvMs = JSON.parse(psql(DB, `set role anon; select public.pingpong_now()::text;`)).ms;
    must(Math.abs(srvMs - Date.now()) < 120000, '서버 시각(pingpong_now)이 이상해요: ' + srvMs);
    // 86: 던지기 쿨다운 5초 — cast()를 부를 때마다 fish_cast_at을 10초 전으로 되돌린다
    const cast = () => { psql(DB, `update public.pingpong_players set fish_cast_at = now() - interval '10 seconds' where nick = '점검봇';`); return json(`public.pingpong_fish_cast(${tk}, 13, 44.6, 0, 0.5, false)`); };
    const c1 = cast();
    must(c1.status === 'ok' && c1.cast?.id && ['fish', 'junk', 'paddle'].includes(c1.cast.kind), '던지기 실패: ' + JSON.stringify(c1));
    must(json(`public.pingpong_fish_finish(${tk}, '${c1.cast.id}', true, true)`).status === 'too_fast', '던지자마자 잡았다고 해도 인정됐어요');
    // 걸린 것을 정해 두고(운영자처럼) 30초 전에 던진 걸로 → 잡기
    const setCast = (kind, item, grade, cm) => psql(DB, `update public.pingpong_players set fish_cast = jsonb_build_object('id', 'chk', 'kind', '${kind}', 'item', '${item}', 'grade', '${grade}', 'cm', ${cm}, 'dup', false, 'near', 0, 'at', extract(epoch from clock_timestamp()) - 30) where nick = '점검봇';`);
    setCast('fish', 'dragon', 'legend', 95);
    const f1 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true)`);
    const ids = (f1.new || []).map((n) => n.id);
    must(f1.status === 'ok' && f1.caught && f1.first && f1.big && f1.coins === 0 && f1.bagged && ids.includes('fish_big') && ids.includes('fish_legend'),
      '전설 물고기 95cm 잡기가 이상해요(35부터 코인 0 · 가방에 · 월척·전설 업적): ' + JSON.stringify(f1).slice(0, 300));
    must(json(`public.pingpong_fish_finish(${tk}, 'chk', true, true)`).status === 'no_cast', '같은 물고기를 두 번 잡았어요');
    setCast('fish', 'mackerel', 'common', 40);
    const f2 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true)`);
    must(f2.coins === 0 && f2.first && !f2.big && f2.bag.length === 2, '일반 물고기가 가방에 안 들어가요: ' + JSON.stringify(f2).slice(0, 200));
    // 35 🎒 가방 · 🍣 팔기 · 📈 시세 (fishing.md 14-6): 서버 시세 == market.js, 팔기 코인 == sellCoins, 가방 30칸이 차면 바로 팔림
    const MK = await import(path.join(ROOT, 'src', 'games', 'fishing', 'market.js'));
    const mts = Array.from({ length: 120 }, (_, i) => Date.UTC(2026, 10, 20) + i * 4321e3 + (i % 7) * 333e3); // 금~일·밤낮·쉬는 시간 넘나들기
    const srvP = psql(DB, `select string_agg(public.pingpong__fish_prices(to_timestamp(t / 1000.0)), ';' order by n) from unnest(array[${mts.join(',')}]::float8[]) with ordinality as x(t, n);`).split(';');
    const badP = mts.map((t, i) => { const p = MK.period(t), pr = MK.prices(p); return [`${p.day * 10 + p.idx}:${[...MK.MARKET_FISH, ...MK.BIG_FISH].map((id) => pr.list[id]).join(',')}`, srvP[i], new Date(t).toISOString()]; }).filter(([a, b]) => a !== b);
    must(!badP.length, `시세가 서버와 달라요(${badP.length}곳): ` + JSON.stringify(badP.slice(0, 3)));
    // 85 🎄 한정 물고기 고정 가격: 서버 == market.js XMAS_PRICE (시세 섞이지 않음)
    const xmP = psql(DB, `select string_agg(id || ':' || public.pingpong__fish_price(id, now()), ',' order by id) from public.pingpong_fish where cond = 'xmas' and kind = 'fish';`);
    const xmW = MK.prices(MK.period(Date.now())).list, xmJ = ['xm_atka', 'xm_cod', 'xm_dev', 'xm_eel', 'xm_rudolph', 'xm_smelt'].sort().map((id) => `${id}:${xmW[id]}`).join(',');
    must(xmP === xmJ, `85: 한정 물고기 고정 가격이 서버와 달라요: ${xmP} / ${xmJ}`);
    // 43 📰 소식 (13-1 ④): 회차 날씨(맑음·흐림·비·눈·모름)마다 서버 == market.js · 날씨는 회차마다 처음 것만 · anon이 부를 수 있음
    {
      const wxOf = (i) => [null, 'clear', 'cloudy', 'rain', 'snow'][i % 5];
      const per = mts.map((t) => { const q = MK.period(t); return q.day * 10 + q.idx; });
      psql(DB, `insert into public.pingpong_fish_news(period, wx) select x.p, x.w from unnest(array[${per.join(',')}]::bigint[], array[${per.map((_, i) => (wxOf(i) ? `'${wxOf(i)}'` : 'null')).join(',')}]::text[]) as x(p, w) where x.w is not null on conflict do nothing;`);
      const got = psql(DB, `select string_agg(coalesce(n.wx, '-'), ',' order by x.o) from unnest(array[${per.join(',')}]::bigint[]) with ordinality as x(p, o) left join public.pingpong_fish_news n on n.period = x.p;`).split(',');
      const wxP = (i) => (got[i] === '-' ? null : got[i]);
      const srvN = psql(DB, `select string_agg(public.pingpong__fish_prices(to_timestamp(t / 1000.0)), ';' order by n) from unnest(array[${mts.join(',')}]::float8[]) with ordinality as x(t, n);`).split(';');
      const badN = mts.map((t, i) => { const p = MK.period(t), pr = MK.prices(p, wxP(i)); return [`${p.day * 10 + p.idx}:${[...MK.MARKET_FISH, ...MK.BIG_FISH].map((id) => pr.list[id]).join(',')}`, srvN[i], wxP(i), pr.news?.text]; }).filter(([x, y]) => x !== y);
      must(!badN.length, `소식 시세가 서버와 달라요(${badN.length}곳): ` + JSON.stringify(badN.slice(0, 3)));
      must(mts.some((t, i) => MK.prices(MK.period(t), wxP(i)).news?.wx), '날씨 소식이 한 번도 안 나와요');
      psql(DB, `delete from public.pingpong_fish_news;`);
      const n1 = json(`public.pingpong_fish_news('rain')`);
      const n2 = json(`public.pingpong_fish_news('clear')`);
      must(n1.status === 'ok' && n2.news.length === 1 && n2.news[0].wx === 'rain' && +n2.news[0].p === n1.period, '회차 날씨가 처음 것으로 안 남아요: ' + JSON.stringify([n1, n2]));
      MK.setNewsWx(n2.news);
      const nowP = psql(DB, `select public.pingpong__fish_prices(now());`), pr = MK.prices(MK.period(Date.now()));
      must(nowP === `${n1.period}:${[...MK.MARKET_FISH, ...MK.BIG_FISH].map((id) => pr.list[id]).join(',')}`, '지금 소식 시세가 서버와 달라요: ' + nowP);
    }
    // 44 🛒 사람들이 판 만큼 (13-1 ③): 지난 회차 팔린 수(여러 모양)마다 서버 == market.js demandOf
    {
      const keyOf = (q) => q.day * 10 + q.idx, pids = Array.from({ length: 5 }, (_, i) => `0000000${i}-0000-4000-8000-000000000000`);
      const all = [...MK.MARKET_FISH, ...MK.BIG_FISH], prevs = [...new Set(mts.map((t) => keyOf(MK.prevPeriod(MK.period(t)))))];
      const rows = [];
      prevs.forEach((per, i) => { // i % 6: 0 아무도 안 팖 · 1 9마리(10 미만) · 2 한 명이 많이 · 3 같은 수(id 순서) · 4·5 섞임
        const shape = i % 6;
        if (shape === 0) return;
        const add = (f, who, n) => rows.push([per, f, pids[who], n]);
        if (shape === 1) { add('mackerel', 0, 5); add('mackerel', 1, 4); }
        if (shape === 2) { add('squid', 0, 20); add('horse', 1, 3); add('horse', 2, 2); add('dragon', 3, 1); add('dragon', 4, 1); }
        if (shape === 3) { add('puffer', 0, 4); add('puffer', 1, 4); add('flounder', 0, 4); add('flounder', 2, 4); add('seabream', 3, 2); }
        if (shape >= 4) for (let k = 0; k < 9; k++) add(all[(i * 7 + k * 3) % all.length], (i + k) % 5, 1 + ((i * k) % 6));
      });
      const uniq = new Map(); for (const r of rows) { const k = r.slice(0, 3).join('|'); uniq.set(k, [...r.slice(0, 3), (uniq.get(k)?.[3] || 0) + r[3]]); }
      psql(DB, `insert into public.pingpong_fish_sold(period, fish_id, player_id, n) values ${[...uniq.values()].map(([a, b, c, d]) => `(${a}, '${b}', '${c}', ${d})`).join(',')};`);
      MK.clearSold();
      MK.setSold(JSON.parse(psql(DB, `select json_agg(json_build_object('p', period, 'f', fish_id, 'n', n, 'k', k))::text from (select period, fish_id, sum(n)::int n, count(*)::int k from public.pingpong_fish_sold group by 1, 2) t;`)));
      const srvD = psql(DB, `select string_agg(public.pingpong__fish_prices(to_timestamp(t / 1000.0)), ';' order by n) from unnest(array[${mts.join(',')}]::float8[]) with ordinality as x(t, n);`).split(';');
      const badD = mts.map((t, i) => { const p = MK.period(t), pr = MK.prices(p); return [`${keyOf(p)}:${all.map((id) => pr.list[id]).join(',')}`, srvD[i], pr.demand]; }).filter(([x, y]) => x !== y);
      must(!badD.length, `🛒 판매 시세가 서버와 달라요(${badD.length}곳): ` + JSON.stringify(badD.slice(0, 3)));
      const ds = mts.map((t) => MK.prices(MK.period(t)).demand);
      must(ds.some((d) => Object.values(d).includes(8)) && ds.some((d) => Object.values(d).includes(9)) && ds.some((d) => Object.values(d).includes(11)) && ds.some((d) => !Object.keys(d).length),
        '🛒 ×0.8·×0.9·×1.1·그대로가 다 안 나와요');
      psql(DB, `delete from public.pingpong_fish_sold;`);
      MK.clearSold();
    }
    const want = MK.sellCoins([['dragon', 1], ['mackerel', 1]], Date.now()); // 팔 때 쉬는 시간 보너스 없음(사용자 11/26)
    const sold = json(`public.pingpong_fish_sell(${tk}, null)`);
    must(sold.status === 'ok' && sold.coins === want && sold.bag.length === 0, '팔기 코인이 market.js와 달라요: ' + JSON.stringify([sold, want]).slice(0, 300));
    must(json(`public.pingpong_fish_sell(${tk}, null)`).status === 'empty', '빈 가방을 또 팔았어요');
    { // 44 🛒: 판 마리 수가 지금 회차에 기록됨 · 지금 회차 판매는 브라우저에 안 보여 줌
      const n = +psql(DB, `select coalesce(sum(n), 0) from public.pingpong_fish_sold where period = public.pingpong__fish_period(now());`);
      const nw = json(`public.pingpong_fish_news(null)`);
      must(n === 2 && Array.isArray(nw.sold) && !nw.sold.some((r) => +r.p === nw.period), '🛒 팔린 수 기록이 이상해요: ' + JSON.stringify([n, nw.sold]));
    }
    psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, n) select id, 'horse', 30 from public.pingpong_players where nick = '점검봇';`);
    setCast('fish', 'seabream', 'rare', 50);
    const f3 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true)`);
    must(f3.sold && !f3.bagged && f3.coins === Math.floor(MK.priceOf('seabream', Date.now()) / 10), '가방이 꽉 찼을 때 바로 팔리지 않아요: ' + JSON.stringify(f3).slice(0, 200));
    const s1 = json(`public.pingpong_fish_sell(${tk}, 'horse')`);
    must(s1.coins === MK.sellCoins([['horse', 30]], Date.now()), '종류별 팔기 코인이 달라요: ' + JSON.stringify(s1).slice(0, 200));
    // 172 하루 한도 없음: 오늘 3975코인을 팔았어도 가방을 다 팔고, 꽉 찬 가방에서도 바로 팔림
    must(s1.day_coins === sold.coins + f3.coins + s1.coins && s1.day_cap === null, '오늘 판 코인이 이상해요: ' + JSON.stringify(s1).slice(0, 200));
    psql(DB, `update public.pingpong_players set fish_day = (now() at time zone 'Asia/Seoul')::date, fish_day_coins = 3975 where nick = '점검봇';
      insert into public.pingpong_fish_bag(player_id, fish_id, n) select id, f, 2 from public.pingpong_players, unnest(array['dragon', 'seabream', 'mackerel', 'puffer']) f where nick = '점검봇' on conflict do nothing;`);
    const capWant = MK.sellPlan([['dragon', 2], ['seabream', 2], ['mackerel', 2], ['puffer', 2]], Date.now());
    const sc = json(`public.pingpong_fish_sell(${tk}, null)`);
    must(sc.status === 'ok' && sc.coins === capWant.coins && sc.kept === 0 && sc.bag.length === 0 && sc.day_coins === 3975 + capWant.coins && sc.day_coins > 4000,
      '172: 낚시 하루 한도가 남아 있어요: ' + JSON.stringify([sc, capWant]).slice(0, 400));
    psql(DB, `delete from public.pingpong_fish_bag where player_id = (select id from public.pingpong_players where nick = '점검봇');
      insert into public.pingpong_fish_bag(player_id, fish_id, n) select id, 'horse', 30 from public.pingpong_players where nick = '점검봇';`);
    setCast('fish', 'seabream', 'rare', 50);
    const f4 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true)`);
    must(!f4.capped && f4.sold && !f4.bagged && f4.coins > 0 && f4.swap == null, '172: 4000코인을 넘으니 꽉 찬 가방에서 바로 안 팔려요: ' + JSON.stringify(f4).slice(0, 200));
    // 61 🎒 바꿔 넣기: 172부터는 물어보지 않음. 예전에 물어본 것(열려 있던 옛 화면)에 대한 대답만 한 번 처리
    {
      const bagOf = () => JSON.stringify(json(`public.pingpong_fish_bag(${tk})`).bag.map((b) => [b.id, b.n]));
      const ask = () => psql(DB, `update public.pingpong_players set fish_swap = jsonb_build_object('item', 'seabream', 'q', 1, 'cm', 50.0, 'cast', 'x', 'at', extract(epoch from now())) where nick = '점검봇';`);
      ask(); const w1 = json(`public.pingpong_fish_swap(${tk}, true)`);
      must(w1.status === 'ok' && w1.kept && w1.out?.id === 'horse' && bagOf() === '[["horse",29],["seabream",1]]', '바꿔 넣기가 이상해요: ' + JSON.stringify(w1).slice(0, 200) + bagOf());
      must(json(`public.pingpong_fish_swap(${tk}, true)`).status === 'none', '바꿔 넣기가 두 번 됐어요');
      ask(); must(json(`public.pingpong_fish_swap(${tk}, false)`).kept === false && bagOf() === '[["horse",29],["seabream",1]]', '놓아주기를 골랐는데 가방이 바뀌었어요');
    }
    // 41 ⭐ 품질 별 (fishing.md 7장): qualityOf 기준 · 가방은 종류 × 별 칸 · 별 범위 자름 · 값 = 시세 × 배율 · 별마다 팔기 · 꽉 찬 가방 바로 팔기도 별 값
    {
      const qs = [[10, 0, 0], [7, 3, 0], [5, 5, 0], [6, 2, 2], [0, 10, 0], [2, 3, 5], [0, 7, 3], [1, 2, 7], [0, 0, 1], [0, 0, 0]].map(([p, g, m]) => MK.qualityOf(p, g, m));
      must(qs.join('') === '3221100001', '품질 별 기준(90·75·50%)이 이상해요: ' + qs.join(''));
      const sb = MK.priceOf('seabream', Date.now());
      must(MK.priceOf('seabream', Date.now(), 3) === Math.floor((sb * 13 + 5) / 10) && MK.priceOf('seabream', Date.now(), 0) === Math.floor((sb * 8 + 5) / 10), '별 배율 값이 이상해요');
      // 42 모든 물고기에 시세 (13-1 ②): 희귀 16~24 · 전설 20~60, 평균은 그대로, 대박은 일반만
      const big = Array.from({ length: 400 }, (_, i) => MK.prices({ day: 20000 + (i >> 3), idx: (i & 7) + 1 }));
      // 소식(43)이 건드린 회차는 빼고
      const rs = big.filter((p) => p.news?.id !== 'seabream').map((p) => p.list.seabream), ls = big.filter((p) => p.news?.id !== 'goldball').map((p) => p.list.goldball), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      must(Math.min(...rs) >= 160 && Math.max(...rs) <= 240 && Math.min(...ls) >= 200 && Math.max(...ls) <= 600 && Math.abs(avg(rs) - 200) < 8 && Math.abs(avg(ls) - 400) < 25
        && big.every((p) => MK.MARKET_FISH.includes(p.jackpot)) && new Set(ls).size > 50, '희귀·전설 시세 폭이 이상해요: ' + JSON.stringify([Math.min(...rs), Math.max(...rs), avg(rs), Math.min(...ls), Math.max(...ls), avg(ls)]));
    }
    psql(DB, `update public.pingpong_players set fish_day_coins = 0 where nick = '점검봇';
      delete from public.pingpong_fish_bag where player_id = (select id from public.pingpong_players where nick = '점검봇');`);
    for (const q of [3, 0, 9]) { setCast('fish', 'mackerel', 'common', 30); must(json(`public.pingpong_fish_finish(${tk}, 'chk', true, true, ${q})`).q === Math.min(q, 3), '별이 잡기 결과에 안 와요'); }
    setCast('fish', 'seabream', 'rare', 50);
    const fq = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true, 2)`);
    const bq = fq.bag.map((b) => `${b.id}${b.q}x${b.n}`).join(',');
    must(bq === 'mackerel3x2,mackerel0x1,seabream2x1', '가방이 별마다 칸이 안 나뉘어요: ' + bq);
    const qItems = fq.bag.map((b) => [b.id, b.n, b.q]);
    const sq = json(`public.pingpong_fish_sell(${tk}, 'mackerel', 3)`);
    must(sq.status === 'ok' && sq.coins === MK.sellPlan([['mackerel', 2, 3]], Date.now()).coins && sq.bag.length === 2, '별마다 팔기가 이상해요: ' + JSON.stringify(sq).slice(0, 300));
    const sqa = json(`public.pingpong_fish_sell(${tk}, null)`);
    const qWant = MK.sellPlan(qItems.filter(([id, , q]) => !(id === 'mackerel' && q === 3)), Date.now());
    must(sqa.status === 'ok' && sqa.coins === qWant.coins && JSON.stringify(sqa.sold.map((x) => [x.id, x.n, x.price, x.q])) === JSON.stringify(qWant.sold), '별 섞인 모두 팔기가 market.js와 달라요: ' + JSON.stringify([sqa.sold, qWant]).slice(0, 400));
    psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, q, n) select id, 'horse', 1, 30 from public.pingpong_players where nick = '점검봇';`);
    setCast('fish', 'seabream', 'rare', 50);
    const fq2 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true, 3)`);
    must(fq2.sold && fq2.coins === Math.floor(MK.priceOf('seabream', Date.now(), 3) / 10), '꽉 찬 가방 바로 팔기에 별 값이 안 들어가요: ' + JSON.stringify(fq2).slice(0, 200));
    psql(DB, `delete from public.pingpong_fish_bag where player_id = (select id from public.pingpong_players where nick = '점검봇');`);
    // 153 🎒 도매가: 값 == market.js wsPrice · 종류/마리 수/모두 팔기 == wsPlan · 🛒에 안 셈 · 한도는 횟집과 같이 · 꽉 찬 가방은 _ws = 도매가, 옛 이름 = 시세
    {
      const who = `(select id from public.pingpong_players where nick = '점검봇')`;
      const srvW = psql(DB, `select string_agg(id || ':' || public.pingpong__fish_ws(id), ',' order by id collate "C") from public.pingpong_fish where kind = 'fish';`).trim();
      const FR3 = await import(path.join(ROOT, 'src', 'games', 'fishing', 'rules.js'));
      const jsW = FR3.SPECIES.map((s) => `${s.id}:${MK.wsPrice(s.id)}`).sort().join(',');
      must(srvW === jsW && MK.wsPrice('mackerel') === 30 && MK.wsPrice('seabream') === 120 && MK.wsPrice('dragon') === 240, '153: 도매가가 서버와 달라요: ' + srvW + ' / ' + jsW);
      const soldN = () => +psql(DB, `select coalesce(sum(n), 0) from public.pingpong_fish_sold;`);
      const load = [{ id: 'mackerel', q: 0, n: 2 }, { id: 'mackerel', q: 3, n: 2 }, { id: 'seabream', q: 1, n: 3 }, { id: 'xm_smelt', q: 2, n: 2 }], n0 = soldN();
      psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, q, n) values ${load.map((b) => `(${who}, '${b.id}', ${b.q}, ${b.n})`).join(', ')}; update public.pingpong_players set fish_day = (now() at time zone 'Asia/Seoul')::date, fish_day_coins = 0 where nick = '점검봇';`);
      const same = (r, w) => r.status === 'ok' && r.coins === w.coins && r.kept === w.kept && JSON.stringify(r.sold.map((x) => [x.id, x.n, x.price, x.q])) === JSON.stringify(w.sold);
      let bag = load, used = 0;
      for (const [id, n] of [['mackerel', 1], ['mackerel', 2], ['seabream', null]]) {
        const w = MK.wsPlan(bag, { id, n }), r = json(`public.pingpong_fish_wholesale(${tk}, '${id}', ${n ?? 'null'})`);
        used += w.coins; bag = r.bag;
        must(same(r, w) && r.day_coins === used, `153: 도매 팔기(${id} ${n ?? '모두'})가 market.js와 달라요: ` + JSON.stringify([r, w]).slice(0, 400));
      }
      must(bag.map((b) => `${b.id}${b.q}x${b.n}`).sort().join(',') === 'mackerel3x1,xm_smelt2x2', '153: 별 적은 것부터 안 팔려요: ' + JSON.stringify(bag).slice(0, 200));
      psql(DB, `update public.pingpong_players set fish_day_coins = 3996 where nick = '점검봇';`);
      const wa = MK.wsPlan(bag), ra = json(`public.pingpong_fish_wholesale(${tk})`);
      must(same(ra, wa) && ra.kept === 0 && ra.day_coins === 3996 + wa.coins && ra.day_coins > 4000, '172: 도매 하루 한도가 남아 있어요: ' + JSON.stringify([ra, wa]).slice(0, 400));
      must(json(`public.pingpong_fish_wholesale(${tk}, null, 0)`).status === 'bad' && json(`public.pingpong_fish_wholesale('없는토큰')`).status === 'no_session', '153: 이상한 값을 받아 줬어요');
      psql(DB, `update public.pingpong_players set fish_day_coins = 0 where nick = '점검봇'; delete from public.pingpong_fish_bag where player_id = ${who};`);
      must(json(`public.pingpong_fish_wholesale(${tk})`).status === 'empty', '153: 빈 가방을 팔았어요');
      psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, q, n) values (${who}, 'horse', 1, 30);`);
      setCast('fish', 'seabream', 'rare', 50);
      const fw = json(`public.pingpong_fish_finish_ws(${tk}, 'chk', true, true, 3)`);
      must(fw.sold && fw.ws && fw.coins === 12 && fw.day_coins === 12 && soldN() === n0, '153: 꽉 찬 가방이 도매가로 안 팔려요: ' + JSON.stringify(fw).slice(0, 200));
      psql(DB, `update public.pingpong_players set fish_day_coins = 0 where nick = '점검봇'; delete from public.pingpong_fish_bag where player_id = ${who};
        update public.pingpong_fish_dex set n = n - 1 where fish_id = 'seabream' and player_id = ${who};
        delete from public.pingpong_fish_log where id in (select id from public.pingpong_fish_log where player_id = ${who} order by id desc limit 1);`);
    }
    // 138 🎒 한 마리씩 크기: 잡으면 cm 줄 · 크기 모름 = n − 줄 · 저절로 빠지면 크기 모름 → 가운데 크기부터 · 한 마리만 골라 팔기
    {
      const ones = () => psql(DB, `select coalesce(string_agg((cm::float8)::text, ',' order by cm desc), '') from public.pingpong_fish_one o join public.pingpong_players p on p.id = o.player_id where p.nick = '점검봇';`).trim();
      must(ones() === '', '138: 가방을 비웠는데 크기 줄이 남아요: ' + ones());
      let fl;
      for (const cm of [30, 60, 40, 50]) { setCast('fish', 'mackerel', 'common', cm); fl = json(`public.pingpong_fish_finish(${tk}, 'chk', true, true, 2)`); }
      const cell = fl.bag.find((b) => b.id === 'mackerel' && b.q === 2);
      must(cell?.n === 4 && cell.one.map((o) => +o.cm).join(',') === '60,50,40,30' && cell.one.every((o) => o.i && o.at), '138: 가방이 한 마리씩 크기를 기억 못 해요: ' + JSON.stringify(cell));
      psql(DB, `update public.pingpong_fish_bag set n = n + 2 where fish_id = 'mackerel' and q = 2 and player_id = (select id from public.pingpong_players where nick = '점검봇');`); // 크기 모름 2마리
      psql(DB, `update public.pingpong_fish_bag set n = n - 2 where fish_id = 'mackerel' and q = 2 and player_id = (select id from public.pingpong_players where nick = '점검봇');`);
      must(ones() === '60,50,40,30', '138: 크기 모름보다 크기 아는 물고기가 먼저 빠져요: ' + ones());
      psql(DB, `update public.pingpong_fish_bag set n = n - 1 where fish_id = 'mackerel' and q = 2 and player_id = (select id from public.pingpong_players where nick = '점검봇');`);
      must(ones() === '60,40,30', '138: 저절로 빠질 때 가운데 크기부터가 아니에요: ' + ones());
      const big = fl.bag.find((b) => b.id === 'mackerel' && b.q === 2).one.find((o) => +o.cm === 60);
      const s1 = json(`public.pingpong_fish_sell_one(${tk}, ${big.i})`);
      const c2 = s1.bag?.find((b) => b.id === 'mackerel' && b.q === 2);
      must(s1.status === 'ok' && s1.coins === Math.floor(MK.priceOf('mackerel', Date.now(), 2) / 10) && +s1.sold[0].cm === 60 && c2?.n === 2 && c2.one.map((o) => +o.cm).join(',') === '40,30',
        '138: 한 마리 골라 팔기가 이상해요: ' + JSON.stringify(s1).slice(0, 300));
      must(json(`public.pingpong_fish_sell_one(${tk}, ${big.i})`).status === 'no_fish', '138: 같은 물고기를 두 번 팔았어요');
      must(json(`public.pingpong_fish_sell_one(${tk}, null, 'mackerel', 2)`).status === 'no_fish', '138: 크기 모름이 없는데 팔렸어요');
      psql(DB, `update public.pingpong_fish_bag set n = n + 1 where fish_id = 'mackerel' and q = 2 and player_id = (select id from public.pingpong_players where nick = '점검봇');`);
      const s2 = json(`public.pingpong_fish_sell_one(${tk}, null, 'mackerel', 2)`);
      must(s2.status === 'ok' && ones() === '40,30' && s2.bag.find((b) => b.id === 'mackerel' && b.q === 2)?.n === 2, '138: 크기 모름 한 마리 팔기가 이상해요: ' + JSON.stringify(s2).slice(0, 300));
      psql(DB, `update public.pingpong_players set fish_day_coins = 4000 where nick = '점검봇';`);
      must(json(`public.pingpong_fish_sell_one(${tk}, ${c2.one[0].i})`).day_coins > 4000, '172: 한 마리 팔기 하루 한도가 남아 있어요');
      psql(DB, `update public.pingpong_players set fish_day_coins = 0 where nick = '점검봇';
        delete from public.pingpong_fish_bag where player_id = (select id from public.pingpong_players where nick = '점검봇');`);
      must(ones() === '', '138: 칸을 지웠는데 크기 줄이 남아요: ' + ones());
      psql(DB, `delete from public.pingpong_fish_log where id in (select id from public.pingpong_fish_log where player_id = (select id from public.pingpong_players where nick = '점검봇') order by id desc limit 4);
        update public.pingpong_fish_dex set n = n - 4 where fish_id = 'mackerel' and player_id = (select id from public.pingpong_players where nick = '점검봇');`);
    }
    // 🐱 고양이 배회 (cats.md): 모든 쉬는 자리가 이어짐 · 바닥 높이를 따라감 · 계단 위 풀밭·횟집 앞까지 다님 (11/26 활동 범위 넓힘)
    {
      const CR = await import(path.join(ROOT, 'src', 'games', 'cats', 'rules.js')), CL = await import(path.join(ROOT, 'src', 'campusLayout.js'));
      let up = 0, west = 0, badY = 0;
      for (const id of CR.CAT_IDS) for (let t = 0; t < 86400e3; t += 60e3) { const q = CR.catAt(id, 1.79e12 + t); if (q.z < 39) up++; if (q.x < 2 && q.z > 39) west++; if (Math.abs(q.y - CL.heightAt(q.x, q.z)) > 0.1) badY++; }
      must(CR.catPathOk() && up > 0 && west > 0 && badY === 0, `고양이 배회가 이상해요: 이어짐 ${CR.catPathOk()} · 계단 위 ${up} · 횟집 쪽 ${west} · 높이 틀림 ${badY}`);
    }
    // 37 🐱 고양이 밥 (cats.md 3a): 가방 빔 → no_fish · 가장 싼 생선 하나 빠짐 · 1시간 안에 또 → wait · 10점이면 ♥ 오름
    must(json(`public.pingpong_cat_feed(${tk}, 'cheese')`).status === 'no_fish', '빈 가방인데 고양이 밥을 줬어요');
    must(json(`public.pingpong_cat_feed(${tk}, 'dog')`).status === 'bad_cat', '없는 고양이에게 밥을 줬어요');
    const catBag = [{ id: 'horse', q: 1, n: 1 }, { id: 'horse', q: 0, n: 1 }, { id: 'mackerel', q: 3, n: 1 }, { id: 'squid', q: 2, n: 1 }]; // 41: 별 값으로 가장 싼 칸
    psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, q, n) select id, f, q, 1 from public.pingpong_players, (values ${catBag.map((b) => `('${b.id}', ${b.q})`).join(', ')}) v(f, q) where nick = '점검봇' on conflict do nothing;`);
    const cheap = MK.cheapestIn(catBag, Date.now());
    const cf = json(`public.pingpong_cat_feed(${tk}, 'cheese')`);
    must(cf.status === 'ok' && cf.fish === cheap.id && cf.pts === 1 && cf.bag.length === 3 && !cf.bag.some((b) => b.id === cheap.id && b.q === cheap.q), '고양이 밥(가장 싼 생선)이 이상해요: ' + JSON.stringify([cf, cheap]).slice(0, 300));
    const cw = json(`public.pingpong_cat_feed(${tk}, 'cheese')`);
    must(cw.status === 'wait' && cw.wait > 3500, '1시간 안에 또 밥을 줬어요: ' + JSON.stringify(cw).slice(0, 200));
    psql(DB, `update public.pingpong_cat set pts = 9, fed_at = now() - interval '61 minutes' where cat_id = 'cheese';`);
    const cu = json(`public.pingpong_cat_feed(${tk}, 'cheese')`);
    must(cu.status === 'ok' && cu.pts === 10 && cu.up === true && json(`public.pingpong_cat_list(${tk})`).cats[0].wait > 3500, '♥ 오르기·목록이 이상해요: ' + JSON.stringify(cu).slice(0, 200));
    // 58 ✋ 쓰다듬기: ½점(두 번 = 1점) · 고양이마다 1시간에 한 번 · 처음 쓰다듬는 고양이도 줄이 생김
    const pt1 = json(`public.pingpong_cat_pet(${tk}, 'mackerel')`);
    must(pt1.status === 'ok' && pt1.pts === 0 && pt1.half === true && json(`public.pingpong_cat_pet(${tk}, 'mackerel')`).status === 'wait', '쓰다듬기 첫 번·1시간 규칙이 이상해요: ' + JSON.stringify(pt1).slice(0, 200));
    psql(DB, `update public.pingpong_cat set pet_at = now() - interval '61 minutes' where cat_id = 'mackerel';`);
    const pt2 = json(`public.pingpong_cat_pet(${tk}, 'mackerel')`);
    must(pt2.status === 'ok' && pt2.pts === 1 && pt2.half === false && pt2.cats.find((c) => c.id === 'mackerel').pw > 3500 && json(`public.pingpong_cat_pet(${tk}, 'dog')`).status === 'bad_cat', '쓰다듬기 두 번 = 1점이 아니에요: ' + JSON.stringify(pt2).slice(0, 200));
    // 38 옷: ♥1이면 방울 OK · 리본(♥2)은 locked · 벗기
    const w1 = json(`public.pingpong_cat_wear(${tk}, 'cheese', 'bell', true)`), w2 = json(`public.pingpong_cat_wear(${tk}, 'cheese', 'ribbon', true)`);
    must(w1.status === 'ok' && w1.cats[0].outfit.bell === true && w2.status === 'locked', '고양이 옷 입기가 이상해요: ' + JSON.stringify([w1, w2]).slice(0, 300));
    const w3 = json(`public.pingpong_cat_wear(${tk}, 'cheese', 'bell', false)`);
    must(w3.status === 'ok' && !w3.cats[0].outfit.bell && json(`public.pingpong_cat_wear(${tk}, 'cheese', 'cape', true)`).status === 'bad_slot', '고양이 옷 벗기가 이상해요: ' + JSON.stringify(w3).slice(0, 200));
    // 잡동사니(바게트) · 챔질 Perfect 10연속 (위에서 이미 3번)
    for (let i = 0; i < 7; i++) { setCast('junk', i ? 'boot' : 'baguette', 'common', 0); json(`public.pingpong_fish_finish(${tk}, 'chk', true, true)`); }
    const got = json(`public.pingpong_achievements(${tk})`).got.map((g) => g.id);
    must(['fish_bread', 'fish_perf10'].every((x) => got.includes(x)), '바게트·챔질 10연속 업적이 없어요: ' + got.filter((x) => /fish/.test(x)).join());
    // 1% 전설 탁구채: 없으면 옷장, 있으면 조각 30
    psql(DB, `delete from public.pingpong_inventory where item_id = 'paddle_duck' and player_id = (select id from public.pingpong_players where nick = '점검봇');`);
    setCast('paddle', 'paddle_duck', 'rare', 0);
    const p1 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, false)`);
    const pc = +psql(DB, `select pieces from public.pingpong_players where nick = '점검봇';`);
    setCast('paddle', 'paddle_duck', 'rare', 0);
    const p2 = json(`public.pingpong_fish_finish(${tk}, 'chk', true, false)`);
    must(p1.pieces === 0 && p2.pieces === 30 && +psql(DB, `select pieces from public.pingpong_players where nick = '점검봇';`) === pc + 30
      && psql(DB, `select count(*) from public.pingpong_inventory v join public.pingpong_players p on p.id = v.player_id where p.nick = '점검봇' and v.item_id = 'paddle_duck';`) === '1',
      '낚은 전설 탁구채가 옷장·조각으로 안 들어가요: ' + JSON.stringify([p1.pieces, p2.pieces]));
    // 놓침 → 연속 초기화, 도감·랭킹
    const c2 = cast();
    must(json(`public.pingpong_fish_finish(${tk}, '${c2.cast.id}', false, false)`).caught === false, '놓쳤다고 알리기 실패');
    const dex = json(`public.pingpong_fish_dex(${tk})`);
    // 72 📖 예전에 잡아 봤음: 종류만, 진짜 도감·👑 기록은 그대로, 없는 id·이미 잡은 것은 무시
    const unseen = psql(DB, `select id from public.pingpong_fish where id not in (select fish_id from public.pingpong_fish_dex where player_id = (select id from public.pingpong_players where nick = '점검봇')) order by id limit 2;`).split('\n').filter(Boolean);
    const im = json(`public.pingpong_fish_dex_import(${tk}, array['dragon', 'zzz_nope', '${unseen[0]}', '${unseen[1]}'])`);
    const im2 = json(`public.pingpong_fish_dex_import(${tk}, array['${unseen[0]}'])`);
    must(im.status === 'ok' && im.added === 2 && im2.added === 0 && im.seen.length === 2 && !im.seen.includes('dragon') && im.dex.length === 5 && im.records.length === dex.records.length && im.records.some((r) => r.id === 'dragon' && +r.cm === 95),
      '도감 가져오기(72)가 이상해요: ' + JSON.stringify([im, im2.added]).slice(0, 300));
    must(json(`public.pingpong_fish_dex_import('', array['dragon'])`).status === 'no_session', '손님이 도감 가져오기를 했어요');
    // 71 🐞: Supabase는 stable 함수를 읽기만 하는 거래로 돌림 → 로그인 확인(UPDATE)을 하는 함수는 stable이면 안 됨
    const ro = q(`select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and p.provolatile <> 'v' and pg_get_functiondef(p.oid) ~ '__session_player';`);
    must(!ro, `로그인 확인을 하는데 stable/immutable인 함수가 있어요(Supabase에서 늘 오류): ${ro}`);
    must(dex.dex.length === 5 && dex.records.some((r) => r.id === 'dragon' && r.nick === '점검봇' && +r.cm === 95), '도감이 이상해요: ' + JSON.stringify(dex).slice(0, 300));
    // 69 💬 채팅 숫자 문구: 가장 긴 물고기 = 도감 최고 · 오늘 승패 숫자 · 손님이면 no_session
    const cme = json(`public.pingpong_chat_me(${tk})`);
    must(cme.status === 'ok' && cme.fish?.id === 'dragon' && +cme.fish.cm === 95 && cme.fish_n >= 1 && Number.isInteger(cme.w) && typeof cme.eb === 'object', '채팅 숫자(pingpong_chat_me)가 이상해요: ' + JSON.stringify(cme));
    must(json(`public.pingpong_chat_me('nope')`).status === 'no_session', '채팅 숫자: 없는 열쇠인데 결과가 나와요');
    const wk = json(`public.pingpong_fish_rank('week')`), al = json(`public.pingpong_fish_rank('all')`);
    must(wk[0]?.nick === '점검봇' && +wk[0].value === 95 && wk[0].fish === 'dragon' && al.length === 1, '월척 랭킹이 이상해요: ' + JSON.stringify([wk, al]).slice(0, 300));
    // 29 크기 '최대 없음 + 긴 꼬리': 서버 식 == 화면 식(rules.js cmOf)
    const us = Array.from({ length: 400 }, (_, i) => (i + 0.5) / 400).concat([0, 0.878, 0.9, 0.99, 0.999, 0.99999]);
    const srvCm = psql(DB, `select string_agg(round(public.pingpong__fish_cm(u)::numeric, 3)::text, ',' order by n) from unnest(array[${us.join(',')}]::float8[]) with ordinality as x(u, n);`).split(',');
    us.forEach((u, i) => must(Math.abs(+srvCm[i] - R.cmOf(u)) < 0.002, `물고기 크기 식이 서버와 화면이 달라요: u=${u} 서버 ${srvCm[i]} 화면 ${R.cmOf(u)}`));
    must(R.cmOf(0.999) > 150 && R.cmOf(0.5) < 50, '긴 꼬리 크기가 이상해요');
    // 34 보통 크기 × 배율 + 행운 주사위 (fishing.md 13장): 보통 크기 서버 == rules.js, 주사위 개수 서버 == luckDice
    const bases = Object.fromEntries(psql(DB, `select string_agg(id || ':' || base_cm, ',') from public.pingpong_fish where kind = 'fish';`).split(',').map((x) => x.split(':')));
    must(R.SPECIES.every((s) => +bases[s.id] === s.base) && Object.keys(bases).length === R.SPECIES.length, '물고기 보통 크기가 서버와 화면이 달라요: ' + JSON.stringify(bases));
    const pid = `(select id from public.pingpong_players where nick = '점검봇')`;
    const dice = (n) => +psql(DB, `select public.pingpong__fish_dice(${pid}, ${n});`);
    const nLog = +psql(DB, `select count(*) from public.pingpong_fish_log where player_id = ${pid};`);
    must(nLog < 10 && dice(0) === R.luckDice({ caught: nLog, dayN: 0 }) && dice(0) === 3, '초보자 행운(주사위 3번)이 이상해요: ' + dice(0));
    psql(DB, `insert into public.pingpong_fish_log(player_id, fish_id, cm, score) select ${pid}, 'mackerel', 18, 30 from generate_series(1, 10);`);
    must(dice(0) === 2 && dice(2) === 2 && dice(3) === 1, '오늘의 첫 3마리 행운이 이상해요: ' + [dice(0), dice(2), dice(3)]);
    psql(DB, `update public.pingpong_fish_log set at = public.pingpong__fish_week_start() where player_id = ${pid} and fish_id = 'dragon';`);
    const kst = new Date(Date.now() + 9 * 3600e3), wk0 = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - (kst.getUTCDay() + 6) % 7) - 9 * 3600e3;
    const storm = Math.min(4, Math.floor((Date.now() - wk0) / 864e5));
    must(dice(5) === 1 + storm && dice(5) === R.luckDice({ caught: 99, dayN: 5, recordDays: (Date.now() - wk0) / 864e5 }), `바다 술렁임이 이상해요: 서버 ${dice(5)} 기대 ${1 + storm}`);
    // 39 월척 랭킹 = 길이(cm) 순서: 배율(점수)은 가장 낮아도 더 긴 물고기가 1등
    psql(DB, `insert into public.pingpong_players(nick, nick_key, pin_hash) select '길이봇', '길이봇', 'x' where not exists (select 1 from public.pingpong_players where nick = '길이봇');`);
    psql(DB, `insert into public.pingpong_fish_log(player_id, fish_id, cm, score) select id, 'dragon', 100, 1 from public.pingpong_players where nick = '길이봇';`);
    const lr = json(`public.pingpong_fish_rank('week')`);
    must(lr[0]?.nick === '길이봇' && +lr[0].value === 100 && lr[1]?.nick === '점검봇', '월척 랭킹이 길이 순서가 아니에요: ' + JSON.stringify(lr).slice(0, 300));
    // 실제 던지기 200번: 잡히는 것이 목록 안 · 점수 20~999 · cm = 점수 × 보통 크기 ÷ 50 (서버 반올림 == rules.js cmOfScore)
    const dayN0 = +psql(DB, `select fish_day_n from public.pingpong_players where nick = '점검봇';`);
    // 86: 던지기 쿨다운 5초가 생겨 한 쿼리 안에서 연속 호출이 막히므로, JS 루프로 돌리며 매번 fish_cast_at을 10초 전으로 되돌린다
    const many = [];
    for (let i = 0; i < 200; i++) {
      psql(DB, `update public.pingpong_players set fish_cast_at = now() - interval '10 seconds' where nick = '점검봇';`);
      many.push(json(`public.pingpong_fish_cast(${tk}, 13, null, 0, 0.5, true)`).cast);
    }
    const kinds = new Set(many.map((c) => c.kind));
    must(many.every((c) => (c.kind === 'paddle' ? R.LEGEND_PADDLES.some(([id]) => id === c.item) : R.CATCH[c.item]?.kind === c.kind && (c.kind === 'junk' || (c.s >= 20 && c.s <= 999 && +c.cm === R.cmOfScore(c.item, +c.s))))) && kinds.has('fish'),
      '던지기 결과가 목록 밖이에요: ' + JSON.stringify(many.filter((c) => !R.CATCH[c.item] || (c.kind === 'fish' && +c.cm !== R.cmOfScore(c.item, +c.s))).slice(0, 3)));
    const today = +psql(DB, `select fish_day_n from public.pingpong_players where nick = '점검봇';`);
    must(today === dayN0, '66: 던지기만 했는데 오늘 잡은 물고기 수(fish_day_n)가 바뀌었어요: ' + dayN0 + ' → ' + today);
    const lk = JSON.parse(psql(DB, `select fish_luck::text from public.pingpong_players where nick = '점검봇';`));
    must(lk && lk.next >= 12 && lk.next <= 40 + today, '66: 다음 반복 행운 번호가 이상해요: ' + JSON.stringify(lk));
    // 48 🎷🎸🎻 장르별 물고기 (fishing.md 13-3 ⑤): 물고기 장르 서버 == rules.js ZONE · 선 자리 장르 서버 == standGenre · 그 자리 장르 물고기가 약 70%
    {
      const srvG = psql(DB, `select string_agg(id || ':' || coalesce(genre, '-'), ',' order by id) from public.pingpong_fish where kind = 'fish';`);
      const jsG = R.SPECIES.map((sp) => `${sp.id}:${sp.genre || '-'}`).sort().join(',');
      must(srvG === jsG, '물고기 장르가 서버와 달라요: ' + srvG);
      const pts = Array.from({ length: 80 }, (_, i) => [-7 + (i * 37) % 37, 38 + ((i * 13) % 21)]);
      const srvS = psql(DB, `select string_agg(coalesce(public.pingpong__fish_genre(x.a, x.b), 'off'), ',' order by x.n) from unnest(array[${pts.map((q) => q[0]).join(',')}]::float8[], array[${pts.map((q) => q[1]).join(',')}]::float8[]) with ordinality as x(a, b, n);`);
      must(srvS === pts.map(([x, z]) => R.standGenre(x, z)).join(','), '선 자리 장르가 서버와 달라요');
      for (const [x, z, g] of [[-4, 52, 'ballad'], [26, 52, 'rock'], [13, 44.6, 'jazz']]) {
        // 86: 던지기 쿨다운 5초 — JS 루프로 돌리며 매번 fish_cast_at을 10초 전으로 되돌린다
        const csAll = [];
        const common = (c) => c.kind === 'fish' && R.CATCH[c.item]?.grade === 'common';
        for (let i = 0; i < 300 || (i < 900 && csAll.filter(common).length <= 150); i++) { // 그 자리에 마침 기포가 떠 있으면 일반이 72 → 25%로 줄어(게임 규칙) 300번으론 모자람 → 더 던져서 셈 (12/23)
          psql(DB, `update public.pingpong_players set fish_cast_at = now() - interval '10 seconds' where nick = '점검봇';`);
          csAll.push(json(`public.pingpong_fish_cast(${tk}, ${x}, ${z}, 0, 0.5, false)`).cast);
        }
        const cs = csAll.filter(common);
        const share = cs.filter((c) => R.CATCH[c.item].genre === g).length / cs.length;
        must(cs.length > 80 && share > 0.58 && share < 0.82, `${g} 자리 일반 물고기 중 그 장르가 ${Math.round(share * 100)}%예요(약 70%여야) — 일반 물고기 ${cs.length}마리 / 던지기 ${csAll.length}번(잡힌 것 ${csAll.filter(Boolean).length})`);
      }
      // 로컬 규칙(rollCatch)도 같은 비율
      let mine = 0, all = 0;
      for (let i = 0; i < 4000; i++) { const c = R.rollCatch(0, { genre: 'rock', cond: {} }); if (c.kind === 'fish' && c.grade === 'common') { all++; mine += c.genre === 'rock'; } }
      must(Math.abs(mine / all - 0.7) < 0.04, 'rollCatch 장르 비율이 이상해요: ' + mine / all);
    }
  }
  // 표는 브라우저가 직접 못 읽어야 한다 (RLS·권한)
  for (const t of ['pingpong_players', 'pingpong_sessions', 'pingpong_inventory', 'pingpong_matches', 'pingpong_fish_dex', 'pingpong_fish_dex_seen', 'pingpong_fish_log', 'pingpong_fish_bag', 'pingpong_fish_news', 'pingpong_fish_sold']) {
    let leaked = true;
    try { q(`select count(*) from public.${t};`); } catch { leaked = false; }
    must(!leaked, `브라우저(anon)가 표 ${t}를 직접 읽을 수 있어요`);
  }
  // E-05: 모든 pingpong_ 표가 브라우저(anon)에서 직접 안 읽혀야 (위 목록에 없는 새 표까지)
  for (const t of psql(DB, `select tablename from pg_tables where schemaname = 'public' and tablename like 'pingpong%' order by 1;`).split('\n').filter(Boolean)) {
    let leaked = true;
    try { q(`select count(*) from public.${t};`); } catch { leaked = false; }
    must(!leaked, `E-05: 브라우저(anon)가 표 ${t}를 직접 읽을 수 있어요`);
  }
  // E-05 · 81 🎄 크리스마스 뽑기: 판매 전엔 empty · 열면 천장 25회(24번 꽝 뒤 25번째 전설) · 전설 뒤 천장 0
  {
    const X = json(`public.pingpong_signup('점검산타뽑기', '1234')`), tx = `'${X.token}'`;
    psql(DB, `update public.pingpong_players set coins = 5000, free_pulls = 0 where nick = '점검산타뽑기';`);
    const wasOn = psql(DB, `select count(*) from public.pingpong_items where pool = 'xmas' and on_sale;`);
    psql(DB, `update public.pingpong_items set on_sale = false where pool = 'xmas';`);
    must(json(`public.pingpong_gacha(${tx}, 'xmas', 1)`).status === 'empty', '81: 판매 전인데 크리스마스 뽑기가 돼요');
    psql(DB, `update public.pingpong_items set on_sale = true where pool = 'xmas'; update public.pingpong_players set pity_xmas = 24 where nick = '점검산타뽑기';`);
    const xg = json(`public.pingpong_gacha(${tx}, 'xmas', 1)`);
    must(xg.results?.[0]?.grade === 'legend' && xg.pity?.xmas === 0 && xg.player.coins === 4900, '81: 크리스마스 뽑기 천장 25회가 이상해요: ' + JSON.stringify({ r: xg.results, pity: xg.pity, c: xg.player?.coins }));
    psql(DB, `update public.pingpong_players set pity_char = 39 where nick = '점검산타뽑기';`);
    const cg = json(`public.pingpong_gacha(${tx}, 'char', 1)`);
    must(cg.results?.[0]?.grade === 'legend' && cg.pity?.char === 0, '81: 캐릭터 뽑기 천장 40회가 이상해요: ' + JSON.stringify(cg.results));
    // 83 🦌 루돌프: 판매 중이면 입양 500 · 눈썰매 있으면 250 · 판매 끝나면 bad
    psql(DB, `update public.pingpong_players set coins = 1000 where nick = '점검산타뽑기';`);
    psql(DB, `select public.pingpong__cm_grant_sleigh(id) from public.pingpong_players where nick = '점검산타뽑기';`);
    const ad = json(`public.pingpong_commute_adopt(${tx}, 'rudolph')`);
    must(ad.status === 'ok' && ad.price === 250 && ad.player.coins === 750, '83: 눈썰매 있는데 루돌프 입양값이 250이 아니에요: ' + JSON.stringify(ad).slice(0, 200));
    psql(DB, `update public.pingpong_items set on_sale = false where pool = 'xmas';`);
    const Y = json(`public.pingpong_signup('점검루돌프끝', '1234')`);
    must(json(`public.pingpong_commute_adopt('${Y.token}', 'rudolph')`).status === 'bad', '83: 판매가 끝났는데 루돌프가 입양돼요');
    if (+wasOn > 0) psql(DB, `update public.pingpong_items set on_sale = true where pool = 'xmas';`);
    // 162 🚗 차량 뽑기 200코인: 199면 못 뽑고 그대로 · 200이면 새 차 0 / 중복 80 남음 · 다 모았으면 안 빠짐
    {
      const cars = (list) => psql(DB, `update public.pingpong_commute_save set cars = array[${list.map((c) => `'${c}'`).join()}] where player_id = (select id from public.pingpong_players where nick = '점검산타뽑기');`);
      const had = psql(DB, `select array_to_string(s.cars, ',') from public.pingpong_commute_save s join public.pingpong_players p on p.id = s.player_id where p.nick = '점검산타뽑기';`).trim().split(',');
      const coins = (n) => psql(DB, `update public.pingpong_players set coins = ${n} where nick = '점검산타뽑기';`), pull = () => json(`public.pingpong_commute_gacha(${tx})`);
      cars(['roadster']); coins(199); const p0 = pull(); must(p0.status === 'coins' && p0.price === 200 && p0.player.coins === 199, '162: 199코인으로 차량 뽑기가 돼요: ' + JSON.stringify(p0).slice(0, 200));
      const seen = new Set(); for (let i = 0; i < 40 && seen.size < 2; i++) { cars(['roadster', 'suv', 'light']); coins(200); const q = pull(); seen.add(q.new); must(q.status === 'ok' && q.refund === (q.new ? 0 : 80) && q.player.coins === q.refund, '162: 차량 뽑기 코인이 이상해요: ' + JSON.stringify(q).slice(0, 200)); }
      must(seen.size === 2, '162: 새 차·중복 가운데 하나가 안 나와요');
      cars(['roadster', 'suv', 'light', 'drift', 'time']); coins(200); const pa = pull(); must(pa.status === 'all' && pa.player.coins === 200, '162: 다 모았는데 코인이 빠져요');
      cars(had);
    }
    // 83 🛷 눈썰매 판 끝: 로드스터처럼 +20% (무한 100초 = 50 → 60), 다른 차는 그대로 50 (기간 부스트면 그만큼 더)
    const BST = +psql(DB, `select public.pingpong__boost_pct(now());`);
    const run = (car) => {
      const st = json(`public.pingpong_commute_start(${tx}, 'morning', 'endless', '${car}', null)`);
      must(st.status === 'ok', `83: ${car} 판 시작 실패 ` + JSON.stringify(st));
      psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '105 seconds' where id = '${st.run}';`);
      return json(`public.pingpong_commute_finish(${tx}, '${st.run}', 100, '{}'::jsonb)`).coins;
    };
    const boost = (b) => b + Math.floor((b * BST + 99) / 100);
    psql(DB, `update public.pingpong_commute_save set cars = cars || '{suv}'::text[] where player_id = (select id from public.pingpong_players where nick = '점검산타뽑기');`);
    const cs = run('sleigh'), cv = run('suv');   // 107: 100초 = 66코인(1.5초에 1), 눈썰매 +20% = 79
    must(cs === boost(79) && cv === boost(66), `83: 눈썰매 +20%가 이상해요 (눈썰매 ${cs}, suv ${cv}, 기대 ${boost(79)}/${boost(66)})`);
  }
  // E-05 · 59/60 🤝 다 같이 목표: 허락 전 wait · 허락 뒤 무료 뽑기+칭호 · 두 번 X · 안 거든 사람 not_in · 목표 못 채우면 not_done
  {
    const G1 = json(`public.pingpong_signup('점검목표1', '1234')`), G2 = json(`public.pingpong_signup('점검목표2', '1234')`);
    const t1 = `'${G1.token}'`, t2 = `'${G2.token}'`, wk = 'chk-week';
    psql(DB, `delete from public.pingpong_goal_weeks where id = '${wk}';
      insert into public.pingpong_goal_weeks(id, starts_at, ends_at, fish_goal, run_goal, run_secs, pulls, title, approved)
        values ('${wk}', now() - interval '1 hour', now() + interval '1 hour', 100000, 100000, 10, 3, 'dreamteam', false);`); // 위 점검들이 이미 낚은 것도 세니 처음엔 큰 목표로
    must(json(`public.pingpong_goal_claim(${t1}, '${wk}')`).status === 'not_done', '59: 목표를 못 채웠는데 not_done이 아니에요');
    psql(DB, `insert into public.pingpong_fish_log(player_id, fish_id, cm) select '${G1.player.id}', id, 10 from public.pingpong_fish limit 1;
      insert into public.pingpong_commute_runs(player_id, course, mode, car, started_at, finished_at, secs, coins) values ('${G1.player.id}', 'morning', 'normal', 'roadster', now() - interval '1 minute', now(), 30, 0);`);
    psql(DB, `update public.pingpong_goal_weeks set fish_goal = 1, run_goal = 1 where id = '${wk}';`);
    must(json(`public.pingpong_goal_claim(${t1}, '${wk}')`).status === 'wait', '60: 운영자 허락 전인데 보상이 나왔어요');
    psql(DB, `update public.pingpong_goal_weeks set approved = true where id = '${wk}';`);
    const gc = json(`public.pingpong_goal_claim(${t1}, '${wk}')`);
    must(gc.status === 'ok' && gc.pulls === 3 && gc.free === 53 && gc.title === 'dreamteam', '59: 목표 보상이 이상해요: ' + JSON.stringify(gc).slice(0, 200));
    must(json(`public.pingpong_goal_claim(${t1}, '${wk}')`).status === 'already', '59: 보상을 두 번 받았어요');
    must(json(`public.pingpong_goal_claim(${t2}, '${wk}')`).status === 'not_in', '59: 안 거든 사람이 보상을 받았어요');
    psql(DB, `delete from public.pingpong_goal_weeks where id = '${wk}';`);
  }
  // E-05 · 55/56 📦 09시 이사: 차·반려동물 합치기(모르는 건 버림) · 같은 기기는 다른 계정에 used · 계정당 기기 3대 · 옛 크레딧 반값(링크·서버 중 작은 쪽)
  {
    const M1 = json(`public.pingpong_signup('점검이사1', '1234')`), M2 = json(`public.pingpong_signup('점검이사2', '1234')`);
    const m1 = `'${M1.token}'`, m2 = `'${M2.token}'`;
    const dev = (n) => String(n).repeat(32).slice(0, 32);
    psql(DB, `select public.pingpong_commute_import_credits('{"snap":[{"d":"${dev('a')}","cr":400,"at":"2026-11-30"}]}'::jsonb);`);
    const data = (d, extra = '') => `'{"d":"${d}","cars":["suv","ufo"],"pets":["cat","dragon"],"names":{"cat":"나비"},"cr":1000${extra}}'::jsonb`;
    must(json(`public.pingpong_commute_linked(${m1})`).linked === false, '170: 연동 전인데 했다고 나와요');
    const pk = json(`public.pingpong_commute_move(${m1}, 'peek', ${data(dev('a'))})`);
    must(pk.status === 'ok' && pk.credit.give === 200 && JSON.stringify(pk.data.cars) === '["suv"]', '56: 이사 미리 보기가 이상해요: ' + JSON.stringify(pk).slice(0, 300));
    const mv = json(`public.pingpong_commute_move(${m1}, 'go', ${data(dev('a'))})`);
    must(mv.status === 'ok' && mv.save.cars.includes('suv') && !mv.save.cars.includes('ufo') && mv.save.pets.includes('cat') && !mv.save.pets.includes('dragon') && mv.player.coins === M1.player.coins + 200,
      '55: 이사 합치기·크레딧이 이상해요: ' + JSON.stringify({ cars: mv.save?.cars, pets: mv.save?.pets, coins: mv.player?.coins, cr: mv.credit }));
    const again = json(`public.pingpong_commute_move(${m1}, 'go', ${data(dev('a'))})`);
    must(again.status === 'ok' && again.again === true && again.credit.give === 0, '56: 같은 기기 다시 옮기면 크레딧을 또 줬어요: ' + JSON.stringify(again.credit));
    must(json(`public.pingpong_commute_move(${m2}, 'go', ${data(dev('a'))})`).status === 'used', '55: 다른 계정이 같은 기기 데이터를 가져갔어요');
    must(json(`public.pingpong_commute_linked(${m1})`).linked === true && json(`public.pingpong_commute_linked(${m2})`).linked === false && json(`public.pingpong_commute_linked('x')`).status === 'no_session', '170: 연동했는지가 이상해요');
    for (const d of ['b', 'c']) must(json(`public.pingpong_commute_move(${m1}, 'go', ${data(dev(d))})`).status === 'ok', '56: 기기 2·3대째 이사 실패');
    must(json(`public.pingpong_commute_move(${m1}, 'go', ${data(dev('d'))})`).status === 'full', '56: 기기 4대째가 막히지 않아요');
    must(json(`public.pingpong_commute_move(${m1}, 'go', '{"d":"xyz"}'::jsonb)`).status === 'bad', '55: 이상한 기기 ID가 통과했어요');
  }
  // 93 🧹 오래된 기록 정리 (P-07, 90일): 낚시는 전체 위 100칸·사람마다 큰 10마리 남김 · 경기·안 돌아온 배·오래된 회차 지움 · 최근 것·돌아온 배는 그대로 · 브라우저는 못 부름
  {
    const C = json(`public.pingpong_signup('점검정리', '1234')`), O = json(`public.pingpong_signup('점검정리옛', '1234')`);
    const fid = psql(DB, `select id from public.pingpong_fish limit 1;`);
    psql(DB, `insert into public.pingpong_fish_log(player_id, fish_id, cm, score, at) select '${C.player.id}', '${fid}', 0.1, 0.1, now() - interval '100 days' from generate_series(1, 150);
      insert into public.pingpong_fish_log(player_id, fish_id, cm, score, at) values ('${O.player.id}', '${fid}', 0.1, 0.1, now() - interval '100 days');
      insert into public.pingpong_matches(id, mode, started_at) values ('00000000-0000-4000-8000-000000000930', '1v1', now() - interval '100 days'), ('00000000-0000-4000-8000-000000000931', '1v1', now() - interval '10 days');
      insert into public.pingpong_match_players(match_id, player_id, side) values ('00000000-0000-4000-8000-000000000930', '${C.player.id}', 0);
      insert into public.pingpong_bf_voyages(id, started_at) values ('00000000-0000-4000-8000-000000000932', now() - interval '100 days'), ('00000000-0000-4000-8000-000000000933', now() - interval '100 days');
      insert into public.pingpong_bf_crew(voyage_id, who, player_id) values ('00000000-0000-4000-8000-000000000933', '${C.player.id}', '${C.player.id}');
      insert into public.pingpong_bf_catches(voyage_id, player_id, act, cm, home_at) values ('00000000-0000-4000-8000-000000000933', '${C.player.id}', 1, 500, now() - interval '100 days');`);
    const recent = +psql(DB, `select count(*) from public.pingpong_fish_log where at > now() - interval '90 days';`);
    let denied = false;
    try { q(`select public.pingpong__cleanup(90);`); } catch { denied = true; }
    must(denied, '93: 브라우저(anon)가 기록 정리를 부를 수 있어요');
    const cl = JSON.parse(psql(DB, `select public.pingpong__cleanup(90)::text;`));
    const cLeft = +psql(DB, `select count(*) from public.pingpong_fish_log where player_id = '${C.player.id}';`);
    must(cl.fish_log === 150 - cLeft && cLeft >= 10 && cLeft < 150, '93: 낚시 기록 정리가 이상해요: ' + JSON.stringify({ cl, cLeft }));
    must(+psql(DB, `select count(*) from public.pingpong_fish_log where player_id = '${O.player.id}';`) === 1, '93: 한 마리뿐인 사람의 최고 기록까지 지웠어요');
    must(+psql(DB, `select count(*) from public.pingpong_fish_log where at > now() - interval '90 days';`) === recent, '93: 최근 낚시 기록이 지워졌어요');
    must(psql(DB, `select string_agg(right(id::text, 3), ',' order by id) from public.pingpong_matches where id::text like '00000000-0000-4000-8000-00000000093%';`) === '931'
      && +psql(DB, `select count(*) from public.pingpong_match_players where match_id = '00000000-0000-4000-8000-000000000930';`) === 0, '93: 경기 기록 정리가 이상해요');
    must(psql(DB, `select string_agg(right(id::text, 3), ',' order by id) from public.pingpong_bf_voyages where id::text like '00000000-0000-4000-8000-00000000093%';`) === '933', '93: 대어 배 정리가 이상해요(들고 돌아온 배는 남아야)');
    must(JSON.parse(psql(DB, `select public.pingpong__cleanup(90)::text;`)).fish_log === 0, '93: 두 번째 정리에서 또 지웠어요');
  }
  // 94 🛠️ 관리자 1단계 (A-01·A-02·A-07): SQL Editor에서만 관리자 만들기 · 로그인(틀리면 잠금) · 이유 없으면 안 바뀜 · 바꾼 건 기록 · 토큰 없으면 no_admin
  {
    let denied = false;
    try { q(`select public.pingpong__admin_set('나쁜사람', 'abcdefghijklmnop');`); } catch { denied = true; }
    must(denied, '94: 브라우저(anon)가 관리자를 만들 수 있어요');
    must(JSON.parse(psql(DB, `select public.pingpong__admin_set('점검관리', 'short')::text;`)).status === 'short_pass', '94: 짧은 관리자 비밀번호가 통과했어요');
    must(JSON.parse(psql(DB, `select public.pingpong__admin_set('점검관리', 'check-admin-pass-1234')::text;`)).status === 'ok', '94: 관리자 만들기 실패');
    must(json(`public.pingpong_admin_login('점검관리', 'wrong-password-xx')`).status === 'bad' && json(`public.pingpong_admin_login('없는관리', 'x')`).status === 'bad', '94: 틀린 관리자 로그인이 bad가 아니에요');
    const lg = json(`public.pingpong_admin_login('점검관리', 'check-admin-pass-1234')`);
    must(lg.status === 'ok' && /^[0-9a-f]{64}$/.test(lg.token), '94: 관리자 로그인 실패: ' + JSON.stringify(lg));
    const at = `'${lg.token}'`;
    must(json(`public.pingpong_admin_state('nope')`).status === 'no_admin' && json(`public.pingpong_admin_xmas_sale('nope', true, '시험')`).status === 'no_admin', '94: 관리자 토큰 없이 됐어요');
    // 회원 로그인 토큰으로는 안 됨
    must(json(`public.pingpong_admin_state(${tk})`).status === 'no_admin', '94: 회원 토큰으로 관리자 기능이 열려요');
    const st = json(`public.pingpong_admin_state(${at})`);
    must(st.status === 'ok' && st.xmas_sale.all > 0 && 'advent_on' in st.xmas_config && Array.isArray(st.goal_weeks), '94: 관리자 상태 보기가 이상해요: ' + JSON.stringify(st).slice(0, 300));
    const wasOn = st.xmas_sale.on, wasAdv = st.xmas_config.advent_on;
    must(json(`public.pingpong_admin_xmas_sale(${at}, true, '')`).status === 'need_reason', '94: 이유 없이 바뀌었어요');
    const on = json(`public.pingpong_admin_xmas_sale(${at}, true, '점검 오픈')`);
    must(on.status === 'ok' && on.on === st.xmas_sale.all && +psql(DB, `select count(*) from public.pingpong_items where pool = 'xmas' and not on_sale;`) === 0, '94: 크리스마스 판매 켜기 실패');
    must(json(`public.pingpong_admin_xmas_config(${at}, 'xmas_end', '2026-13-45', '점검')`).status === 'bad'
      && json(`public.pingpong_admin_xmas_config(${at}, 'pin_hash', '1', '점검')`).status === 'bad'
      && json(`public.pingpong_admin_xmas_config(${at}, 'advent_reward_5', 'no_such_item', '점검')`).status === 'bad'
      && json(`public.pingpong_admin_xmas_config(${at}, 'wish_reward_item_id', 'sleigh', '점검')`).status === 'bad', '94: 이상한 설정 값이 통과했어요');
    must(json(`public.pingpong_admin_xmas_config(${at}, 'advent_reward_10', 'sleigh', '점검 보상')`).status === 'ok'
      && json(`public.pingpong_admin_xmas_config(${at}, 'xmas_end', '2027-01-05', '점검 종료일')`).status === 'ok'
      && psql(DB, `select value from public.pingpong_xmas_config where key = 'xmas_end';`) === '2027-01-05', '94: 설정 바꾸기 실패');
    psql(DB, `insert into public.pingpong_goal_weeks(id, starts_at, ends_at, fish_goal, run_goal, run_secs, pulls, title, approved)
      values ('chk-admin', now() - interval '1 day', now(), 1, 1, 10, 1, 'dreamteam', false) on conflict (id) do nothing;`);
    must(json(`public.pingpong_admin_goal_approve(${at}, 'chk-admin', true, '점검 허락')`).status === 'ok' && psql(DB, `select approved from public.pingpong_goal_weeks where id = 'chk-admin';`) === 't', '94: 목표 허락 실패');
    const lgs = json(`public.pingpong_admin_log(${at}, 10)`).rows;
    must(lgs[0].action === 'goal_approve' && lgs[0].before.approved === false && lgs[0].reason === '점검 허락' && lgs.some((r) => r.action === 'xmas_sale' && r.admin === '점검관리'), '94: 변경 기록이 이상해요: ' + JSON.stringify(lgs.slice(0, 3)));
    // 103 🎄 관리자 소원: 보기(숨긴 것·진짜 닉네임) · 고치기 · 숨기기/되살리기(신고 지움) · 지우기 · 이유 필수 · 기록
    {
      const U = json(`public.pingpong_signup('점검관소원', '1234')`);
      const ww = json(`public.pingpong_xmas_wish_save('${U.token}', '관리자 시험 소원', 'gift', true)`).wish;
      const aw = json(`public.pingpong_admin_wishes(${at}, '점검관소원', false, 50)`);
      must(json(`public.pingpong_admin_wishes(${tk}, '', false, 50)`).status === 'no_admin', '103: 회원 토큰으로 관리자 소원 목록이 열려요');
      must(aw.status === 'ok' && aw.rows.length === 1 && aw.rows[0].nick === '점검관소원' && aw.rows[0].anonymous === true, '103: 관리자 소원 목록이 이상해요: ' + JSON.stringify(aw).slice(0, 300));
      must(json(`public.pingpong_admin_wish_edit(${at}, '${ww.id}', '고친 글', '')`).status === 'need_reason'
        && json(`public.pingpong_admin_wish_edit(${at}, '${ww.id}', '', '점검')`).status === 'bad', '103: 이유·빈 글 검사가 안 돼요');
      must(json(`public.pingpong_admin_wish_edit(${at}, '${ww.id}', '고친 글', '점검 고침')`).status === 'ok'
        && psql(DB, `select text from public.pingpong_xmas_wishes where id = '${ww.id}';`) === '고친 글', '103: 관리자 고치기 실패');
      psql(DB, `update public.pingpong_xmas_wishes set reports = 2 where id = '${ww.id}';`);
      must(json(`public.pingpong_admin_wish_hide(${at}, '${ww.id}', true, '점검 숨김')`).status === 'ok'
        && json(`public.pingpong_admin_wishes(${at}, '', true, 500)`).rows.some((x) => x.id === ww.id)
        && !json(`public.pingpong_xmas_wishes_list('')`).wishes.some((x) => x.id === ww.id), '103: 관리자 숨기기 실패');
      must(json(`public.pingpong_admin_wish_hide(${at}, '${ww.id}', false, '점검 되살림')`).status === 'ok'
        && psql(DB, `select hidden::text || reports from public.pingpong_xmas_wishes where id = '${ww.id}';`) === 'false0', '103: 되살리기가 신고 수를 안 지워요');
      // 109: 관리자 사진 보기·사진만 지우기 (이유 필수, 글은 그대로)
      json(`public.pingpong_xmas_wish_photo_add('${U.token}', '${ww.id}', 'data:image/jpeg;base64,QUJD')`);
      must(json(`public.pingpong_admin_wishes(${at}, '점검관소원', false, 50)`).rows[0].has_photo === true
        && json(`public.pingpong_admin_wish_photo(${at}, '${ww.id}')`).photo === 'data:image/jpeg;base64,QUJD'
        && json(`public.pingpong_admin_wish_photo(${tk}, '${ww.id}')`).status === 'no_admin', '109: 관리자 사진 보기가 이상해요');
      must(json(`public.pingpong_admin_wish_photo_delete(${at}, '${ww.id}', '')`).status === 'need_reason'
        && json(`public.pingpong_admin_wish_photo_delete(${at}, '${ww.id}', '점검 사진 지움')`).status === 'ok'
        && json(`public.pingpong_xmas_wish_photo('${ww.id}')`).status === 'not_found'
        && +psql(DB, `select count(*) from public.pingpong_xmas_wishes where id = '${ww.id}';`) === 1, '109: 관리자 사진만 지우기 실패');
      must(json(`public.pingpong_admin_wish_delete(${at}, '${ww.id}', '점검 지움')`).status === 'ok'
        && json(`public.pingpong_admin_wish_delete(${at}, '${ww.id}', '점검 지움')`).status === 'not_found'
        && +psql(DB, `select count(*) from public.pingpong_xmas_wishes where id = '${ww.id}';`) === 0, '103: 관리자 지우기 실패');
      const wl = json(`public.pingpong_admin_log(${at}, 5)`).rows;
      must(wl[0].action === 'wish_delete' && wl.some((r) => r.action === 'wish_photo_delete') && wl[0].before.text === '고친 글' && wl.some((r) => r.action === 'wish_edit' && r.before.text === '관리자 시험 소원'), '103: 소원 변경 기록이 이상해요: ' + JSON.stringify(wl.slice(0, 3)).slice(0, 300));
    }
    // 되돌리기 (뒤 점검에 영향 없게)
    json(`public.pingpong_admin_xmas_sale(${at}, ${wasOn > 0}, '점검 되돌림')`);
    json(`public.pingpong_admin_xmas_config(${at}, 'advent_on', '${wasAdv}', '점검 되돌림')`);
    json(`public.pingpong_admin_xmas_config(${at}, 'xmas_end', '', '점검 되돌림')`);
    json(`public.pingpong_admin_xmas_config(${at}, 'advent_reward_10', '', '점검 되돌림')`);
    psql(DB, `delete from public.pingpong_goal_weeks where id = 'chk-admin';`);
    must(json(`public.pingpong_admin_logout(${at})`).status === 'ok' && json(`public.pingpong_admin_state(${at})`).status === 'no_admin', '94: 관리자 로그아웃 뒤에도 토큰이 살아 있어요');
    for (let i = 0; i < 4; i++) json(`public.pingpong_admin_login('점검관리', 'wrong-password-xx')`);
    const lk = json(`public.pingpong_admin_login('점검관리', 'wrong-password-xx')`);
    must(lk.status === 'locked' && lk.wait === 900 && json(`public.pingpong_admin_login('점검관리', 'check-admin-pass-1234')`).status === 'locked', '94: 관리자 비밀번호 5번 틀려도 안 잠겨요');
    let noRead = true;
    try { q(`select count(*) from public.pingpong_admin_log;`); noRead = false; } catch { /* 막힘 */ }
    must(noRead, '94: 브라우저가 관리자 기록 표를 직접 읽어요');
  }
  // 98 🏷️ 관리자 아이템 하나씩 판매 중지: 토큰·이유 필수 · 끄면 상점 off에 + 사기 bad · xmas/업적 보상은 item_locked · 기록 · 되돌림
  {
    psql(DB, `select public.pingpong__admin_set('점검아이템', 'check-admin-pass-9876');`);
    const at = `'${json(`public.pingpong_admin_login('점검아이템', 'check-admin-pass-9876')`).token}'`;
    must(json(`public.pingpong_admin_items('nope')`).status === 'no_admin' && json(`public.pingpong_admin_item_sale('nope', 'paddle_blue', false, '점검')`).status === 'no_admin', '98: 관리자 토큰 없이 됐어요');
    const li = json(`public.pingpong_admin_items(${at})`);
    must(li.status === 'ok' && li.items.some((i) => i.id === 'paddle_blue' && i.on_sale && i.lock == null)
      && li.items.find((i) => i.id === 'body_boss_uncle')?.lock === 'ach' && li.items.filter((i) => i.pool === 'xmas').every((i) => i.lock === 'xmas'), '98: 관리자 아이템 목록 ' + JSON.stringify(li).slice(0, 200));
    must(json(`public.pingpong_admin_item_sale(${at}, 'paddle_blue', false, '')`).status === 'need_reason', '98: 이유 없이 바뀌었어요');
    must(json(`public.pingpong_admin_item_sale(${at}, 'no_such', false, '점검')`).status === 'not_found', '98: 없는 아이템이 not_found가 아니에요');
    must(json(`public.pingpong_admin_item_sale(${at}, 'body_boss_uncle', true, '점검')`).status === 'item_locked', '98: 업적 보상 옷이 판매로 바뀌었어요');
    const xm = psql(DB, `select id from public.pingpong_items where pool = 'xmas' limit 1;`);
    if (xm) must(json(`public.pingpong_admin_item_sale(${at}, '${xm}', true, '점검')`).status === 'item_locked', '98: 크리스마스 아이템이 하나씩 열렸어요');
    const off = json(`public.pingpong_admin_item_sale(${at}, 'paddle_blue', false, '점검 중지')`);
    must(off.status === 'ok' && off.on_sale === false, '98: 판매 중지 실패 ' + JSON.stringify(off));
    const sh = json(`public.pingpong_shop(${tk})`);
    must(sh.off.includes('paddle_blue') && !sh.off.some((id) => /xmas/.test(id)), '98: 상점 off 목록이 이상해요 ' + JSON.stringify(sh.off));
    psql(DB, `update public.pingpong_players set coins = coins + 600 where nick = '점검봇';`);
    must(json(`public.pingpong_buy(${tk}, 'paddle_blue', 'coins')`).status === 'bad', '98: 판매 중지 아이템이 사졌어요');
    psql(DB, `update public.pingpong_players set coins = coins - 600 where nick = '점검봇';`);
    const lg = json(`public.pingpong_admin_log(${at}, 5)`).rows[0];
    must(lg.action === 'item_sale' && lg.target === 'paddle_blue' && lg.before.on_sale === true && lg.after.on_sale === false && lg.reason === '점검 중지', '98: 변경 기록이 이상해요 ' + JSON.stringify(lg));
    must(json(`public.pingpong_admin_item_sale(${at}, 'paddle_blue', true, '점검 되돌림')`).status === 'ok' && !json(`public.pingpong_shop(${tk})`).off.includes('paddle_blue'), '98: 다시 팔기 실패');
    json(`public.pingpong_admin_logout(${at})`);
  }
  // 95 🛠️ 관리자 사람 관리 + 🚩 신고 (A-05·E-08·E-14): 신고 규칙 · 코인 · 정지(로그인 banned, 토큰 막힘) · 임시 PIN · 지우기 · 신고 처리 · 기록
  {
    psql(DB, `select public.pingpong__admin_set('점검관리2', 'check-admin-pass-5678');`);
    const at = `'${json(`public.pingpong_admin_login('점검관리2', 'check-admin-pass-5678')`).token}'`;
    const A = json(`public.pingpong_signup('신고하는이', '1234')`), B = json(`public.pingpong_signup('신고받는이', '1234')`);
    must(A.status === 'ok' && B.status === 'ok', '95: 점검용 가입 실패');
    const ta = `'${A.token}'`, tb = `'${B.token}'`, bid = `'${B.player.id}'`;
    must(json(`public.pingpong_report('nope', '신고받는이', 'swear', '')`).status === 'no_session'
      && json(`public.pingpong_report(${ta}, '신고하는이', 'swear', '')`).status === 'own'
      && json(`public.pingpong_report(${ta}, '신고받는이', 'hack', '')`).status === 'bad'
      && json(`public.pingpong_report(${ta}, '신고받는이', 'etc', '${'가'.repeat(101)}')`).status === 'bad', '95: 이상한 신고가 통과했어요');
    must(json(`public.pingpong_report(${ta}, ' 신고받는이 ', 'swear', '욕해요')`).status === 'ok'
      && json(`public.pingpong_report(${ta}, '신고받는이', 'spam', '')`).status === 'already', '95: 같은 사람 하루 1번 신고가 안 돼요');
    must(json(`public.pingpong_report(${ta}, '손님닉', 'fake', '')`).status === 'ok', '95: 손님 신고가 안 돼요');
    for (let i = 0; i < 8; i++) json(`public.pingpong_report(${ta}, '손님${i}', 'etc', '')`);
    must(json(`public.pingpong_report(${ta}, '손님열하나', 'etc', '')`).status === 'too_many', '95: 하루 10명 넘게 신고돼요');
    let noRead = true;
    try { q(`select count(*) from public.pingpong_reports;`); noRead = false; } catch { /* 막힘 */ }
    must(noRead, '95: 브라우저가 신고 표를 직접 읽어요');
    // 관리자: 토큰 없으면 막힘 · 찾기 · 자세히
    must(json(`public.pingpong_admin_players('nope', '')`).status === 'no_admin' && json(`public.pingpong_admin_coins(${tb}, ${bid}, 10, '점검')`).status === 'no_admin', '95: 관리자 토큰 없이 됐어요');
    const found = json(`public.pingpong_admin_players(${at}, '받는')`);
    must(found.status === 'ok' && found.rows.length === 1 && found.rows[0].nick === '신고받는이' && found.rows[0].open_reports === 1, '95: 사람 찾기가 이상해요 ' + JSON.stringify(found));
    const det = json(`public.pingpong_admin_player(${at}, ${bid})`);
    must(det.status === 'ok' && det.player.reports.length === 1 && det.player.reports[0].from === '신고하는이' && det.player.sessions === 1, '95: 사람 자세히가 이상해요 ' + JSON.stringify(det).slice(0, 300));
    // 코인
    const c0 = det.player.coins;
    must(json(`public.pingpong_admin_coins(${at}, ${bid}, 500, '')`).status === 'need_reason'
      && json(`public.pingpong_admin_coins(${at}, ${bid}, 10001, '점검')`).status === 'bad'
      && json(`public.pingpong_admin_coins(${at}, ${bid}, 0, '점검')`).status === 'bad', '95: 이상한 코인 바꾸기가 통과했어요');
    const cg = json(`public.pingpong_admin_coins(${at}, ${bid}, 500, '점검 지급')`);
    must(cg.status === 'ok' && cg.coins === c0 + 500, '95: 코인 주기 실패');
    const ct = json(`public.pingpong_admin_coins(${at}, ${bid}, -10000, '점검 회수')`);
    must(ct.status === 'ok' && ct.coins === 0 && ct.delta === -(c0 + 500), '95: 코인이 0 아래로 내려가요 ' + JSON.stringify(ct));
    json(`public.pingpong_admin_coins(${at}, ${bid}, ${c0 + 500}, '점검 되돌림')`);
    // 정지: 이미 들어와 있던 토큰 막힘 · 로그인은 PIN이 맞을 때만 banned · 풀면 다시 됨
    must(json(`public.pingpong_admin_ban(${at}, ${bid}, 3, '점검')`).status === 'bad', '95: 3일 정지가 통과했어요');
    const bn = json(`public.pingpong_admin_ban(${at}, ${bid}, 7, '점검 정지')`);
    must(bn.status === 'ok' && !bn.forever && bn.until, '95: 정지 실패');
    must(json(`public.pingpong_me(${tb})`).status !== 'ok', '95: 정지된 사람 토큰이 아직 돼요');
    must(json(`public.pingpong_login('신고받는이', '9999')`).status === 'wrong_pin', '95: PIN이 틀려도 정지라고 알려 줘요');
    const bl = json(`public.pingpong_login('신고받는이', '1234')`);
    must(bl.status === 'banned' && bl.until && !bl.token, '95: 정지된 사람 로그인이 banned가 아니에요 ' + JSON.stringify(bl));
    must(json(`public.pingpong_report(${ta}, '신고받는이', 'etc', '')`).status !== 'no_session', '95: (신고한 사람은 그대로)');
    const bf = json(`public.pingpong_admin_ban(${at}, ${bid}, 0, '점검 무기한')`);
    must(bf.status === 'ok' && bf.forever && json(`public.pingpong_login('신고받는이', '1234')`).forever === true, '95: 무기한 정지 실패');
    must(json(`public.pingpong_admin_unban(${at}, ${bid}, '점검 풀기')`).status === 'ok' && json(`public.pingpong_login('신고받는이', '1234')`).status === 'ok', '95: 정지 풀기 실패');
    // 임시 PIN: 4자리, 옛 PIN 안 됨, 새 PIN 됨, 들어와 있던 기기 로그아웃
    const pr = json(`public.pingpong_admin_pin_reset(${at}, ${bid}, '점검 PIN 분실')`);
    must(pr.status === 'ok' && /^\d{4}$/.test(pr.pin) && json(`public.pingpong_login('신고받는이', '${pr.pin}')`).status === 'ok'
      && (pr.pin === '1234' || json(`public.pingpong_login('신고받는이', '1234')`).status === 'wrong_pin'), '95: 임시 PIN 실패 ' + JSON.stringify(pr));
    // 130 ✏️ 닉네임 바꾸기: 검사(길이·금칙어·겹침·같음) · 새 이름으로 로그인 · 소원·천적 칭호·신고 기록도 새 이름 · 기기 로그아웃 · 되돌리기
    {
      const rn = (nk, why = '점검 이름') => json(`public.pingpong_admin_rename(${at}, ${bid}, '${nk}', '${why}')`);
      must(json(`public.pingpong_admin_rename('', ${bid}, '새이름', '점검')`).status === 'no_admin', '130: 관리자 아닌데 바뀌어요');
      must(rn('새이름', 'x').status === 'need_reason', '130: 이유 없이 바뀌어요');
      must(rn('').status === 'bad_nick' && rn('열한글자넘는아주긴이름').status === 'bad_nick' && rn('운영자다').status === 'bad_nick', '130: 이상한 이름이 통과해요');
      must(rn('신고받는이').status === 'same', '130: 같은 이름이 same이 아니에요');
      must(rn(' 신고하는이 ').status === 'taken', '130: 남의 이름으로 바뀌어요');
      psql(DB, `update public.pingpong_players set ach_n = coalesce(ach_n, '{}'::jsonb) || '{"nemesis":"신고받는이"}' where nick = '신고하는이';
        insert into public.pingpong_xmas_wishes(player_id, nickname, text) values (${bid}, '신고받는이', '점검 소원');`);
      const tb2 = `'${json(`public.pingpong_login('신고받는이', '${pr.pin}')`).token}'`;
      const ok = rn('바뀐이름');
      must(ok.status === 'ok' && ok.old === '신고받는이' && ok.nick === '바뀐이름', '130: 바꾸기 실패 ' + JSON.stringify(ok));
      must(json(`public.pingpong_me(${tb2})`).status !== 'ok', '130: 들어와 있던 기기가 로그아웃되지 않아요');
      must(json(`public.pingpong_login('신고받는이', '${pr.pin}')`).status === 'no_user' && json(`public.pingpong_login('바뀐이름', '${pr.pin}')`).status === 'ok', '130: 새 닉네임으로 로그인이 안 돼요');
      must(psql(DB, `select ach_n->>'nemesis' from public.pingpong_players where nick = '신고하는이';`).trim() === '바뀐이름', '130: 천적 칭호 이름이 그대로예요');
      must(psql(DB, `select string_agg(nickname, ',') from public.pingpong_xmas_wishes where player_id = ${bid};`).trim() === '바뀐이름', '130: 소원 닉네임이 그대로예요');
      must(+psql(DB, `select count(*) from public.pingpong_reports where target_id = ${bid} and (target_nick <> '바뀐이름' or target_key <> public.pingpong__nick_key('바뀐이름'));`) === 0, '130: 신고 기록 이름이 그대로예요');
      must(json(`public.pingpong_admin_player(${at}, ${bid})`).player.reports.length > 0, '130: 바꾼 뒤 신고가 안 보여요');
      must(json(`public.pingpong_admin_log(${at}, 5)`).rows.some((r) => r.action === 'player_rename' && r.before?.nick === '신고받는이' && r.after?.nick === '바뀐이름'), '130: 변경 기록이 없어요');
      must(rn('신고받는이', '점검 되돌리기').status === 'ok' && json(`public.pingpong_login('신고받는이', '${pr.pin}')`).status === 'ok', '130: 되돌리기 실패');
    }
    // 신고 처리
    const rp = json(`public.pingpong_admin_reports(${at}, true, 50)`);
    const mine = rp.rows.find((r) => r.target_nick === '신고받는이');
    must(rp.status === 'ok' && rp.open === 10 && mine && mine.from === '신고하는이' && !mine.target_guest && rp.rows.some((r) => r.target_nick === '손님닉' && r.target_guest), '95: 신고 목록이 이상해요 ' + JSON.stringify(rp).slice(0, 300));
    must(json(`public.pingpong_admin_report_done(${at}, ${mine.id}, '점검 확인')`).status === 'ok' && json(`public.pingpong_admin_report_done(${at}, ${mine.id}, '점검 확인')`).status === 'already'
      && !json(`public.pingpong_admin_reports(${at}, true, 200)`).rows.some((r) => r.id === mine.id), '95: 신고 처리 실패');
    // 지우기: 닉네임이 다르면 안 됨 · 지우면 같은 닉네임 다시 가입 가능 · 신고 기록은 남음
    must(json(`public.pingpong_admin_delete(${at}, ${bid}, '신고받는', '점검')`).status === 'bad', '95: 닉네임 확인 없이 지워졌어요');
    must(json(`public.pingpong_admin_delete(${at}, ${bid}, '신고받는이', '점검 지우기')`).status === 'ok'
      && json(`public.pingpong_admin_player(${at}, ${bid})`).status === 'not_found'
      && +psql(DB, `select count(*) from public.pingpong_reports where target_nick = '신고받는이' and target_id is null;`) === 1, '95: 계정 지우기 실패');
    const again = json(`public.pingpong_signup('신고받는이', '1234')`);
    must(again.status === 'ok', '95: 지운 닉네임으로 다시 가입이 안 돼요');
    // 기록
    const acts = json(`public.pingpong_admin_log(${at}, 30)`).rows.filter((r) => r.admin === '점검관리2').map((r) => r.action);
    for (const k of ['player_coins', 'player_ban', 'player_unban', 'player_pin_reset', 'player_delete', 'report_done']) must(acts.includes(k), '95: 기록에 ' + k + '가 없어요');
    must(!JSON.stringify(json(`public.pingpong_admin_log(${at}, 30)`).rows).includes(`"${pr.pin}"`) || pr.pin.length !== 4, '95: 임시 PIN이 기록에 남아요');
    // 정리
    psql(DB, `delete from public.pingpong_players where nick_key in (public.pingpong__nick_key('신고하는이'), public.pingpong__nick_key('신고받는이'));
      delete from public.pingpong_reports; select public.pingpong__admin_drop('점검관리2');`);
  }
  // 96 📢 공지 + 🚨 상점 닫기 + ⚖️ 다툼 경기 (A-06)
  {
    psql(DB, `select public.pingpong__admin_set('점검관리3', 'check-admin-pass-9012');`);
    const at = `'${json(`public.pingpong_admin_login('점검관리3', 'check-admin-pass-9012')`).token}'`;
    const n0 = json(`public.pingpong_notice()`);
    must(n0.status === 'ok' && n0.notice === null && n0.shop_closed === false, '96: 처음 공지·상점 상태가 이상해요 ' + JSON.stringify(n0));
    must(json(`public.pingpong_admin_notice('nope', '공지', 'info', 1, '점검')`).status === 'no_admin'
      && json(`public.pingpong_admin_notice(${at}, '공지', 'info', 1, '')`).status === 'need_reason'
      && json(`public.pingpong_admin_notice(${at}, '공지', 'red', 1, '점검')`).status === 'bad'
      && json(`public.pingpong_admin_notice(${at}, '${'가'.repeat(121)}', 'info', 1, '점검')`).status === 'bad'
      && json(`public.pingpong_admin_notice(${at}, '공지', 'info', 169, '점검')`).status === 'bad', '96: 이상한 공지가 통과했어요');
    const na = json(`public.pingpong_admin_notice(${at}, '  오늘   5시 점검  ', 'warn', 2, '점검 공지')`);
    const n1 = json(`public.pingpong_notice()`);
    must(na.status === 'ok' && n1.notice.text === '오늘 5시 점검' && n1.notice.level === 'warn' && n1.notice.until, '96: 공지 쓰기 실패 ' + JSON.stringify(n1));
    must(json(`public.pingpong_admin_notice(${at}, '계속', 'info', 0, '점검')`).status === 'ok' && json(`public.pingpong_notice()`).notice.until === null, '96: 0시간(지울 때까지) 공지 실패');
    psql(DB, `update public.pingpong_config set value = (now() - interval '1 minute')::text where key = 'notice_until';`);
    must(json(`public.pingpong_notice()`).notice === null, '96: 시간 지난 공지가 아직 보여요');
    must(json(`public.pingpong_admin_notice(${at}, '', 'info', 0, '점검 지움')`).status === 'ok' && json(`public.pingpong_notice()`).notice === null, '96: 공지 지우기 실패');
    // 상점 닫기: 뽑기·사기 shop_closed, 코인 그대로 / 열면 다시 됨
    const S = json(`public.pingpong_signup('상점점검이', '1234')`), ts = `'${S.token}'`;
    psql(DB, `update public.pingpong_players set coins = 10000 where id = '${S.player.id}';`);
    const item = psql(DB, `select id from public.pingpong_items where pool = 'char' and on_sale and grade = 'common' order by id limit 1;`);
    must(json(`public.pingpong_admin_shop(${at}, true, '')`).status === 'need_reason', '96: 이유 없이 상점이 닫혀요');
    must(json(`public.pingpong_admin_shop(${at}, true, '점검 닫기')`).shop_closed === true && json(`public.pingpong_notice()`).shop_closed === true, '96: 상점 닫기 실패');
    must(json(`public.pingpong_gacha(${ts}, 'char', 1)`).status === 'shop_closed' && json(`public.pingpong_buy(${ts}, '${item}', 'coins')`).status === 'shop_closed'
      && +psql(DB, `select coins from public.pingpong_players where id = '${S.player.id}';`) === 10000, '96: 상점이 닫혔는데 뽑기·사기가 돼요');
    must(json(`public.pingpong_gacha('nope', 'char', 1)`).status === 'no_session', '96: 로그인 안 한 사람은 no_session이 먼저');
    must(json(`public.pingpong_admin_shop(${at}, false, '점검 열기')`).status === 'ok' && json(`public.pingpong_gacha(${ts}, 'char', 1)`).status === 'ok'
      && json(`public.pingpong_buy(${ts}, '${item}', 'coins')`).status !== 'shop_closed', '96: 상점을 열었는데 안 돼요');
    // 다툼 경기
    psql(DB, `insert into public.pingpong_matches(id, mode, started_at, disputed) values ('00000000-0000-4000-8000-0000000000d1', '1v1', now() - interval '1 hour', true);
      insert into public.pingpong_match_players(match_id, player_id, side, claim) values ('00000000-0000-4000-8000-0000000000d1', '${S.player.id}', 0, true);`);
    const dp = json(`public.pingpong_admin_disputes(${at}, 14, 50)`);
    must(dp.status === 'ok' && dp.rows.some((r) => r.id === '00000000-0000-4000-8000-0000000000d1' && r.players[0].nick === '상점점검이' && r.players[0].claim === true), '96: 다툼 경기 목록이 이상해요 ' + JSON.stringify(dp).slice(0, 300));
    must(json(`public.pingpong_admin_disputes('nope', 14, 50)`).status === 'no_admin', '96: 관리자 아닌데 다툼 목록이 보여요');
    const acts = json(`public.pingpong_admin_log(${at}, 20)`).rows.filter((r) => r.admin === '점검관리3');
    must(acts.some((r) => r.action === 'notice' && r.after.level === 'warn') && acts.some((r) => r.action === 'shop_closed' && r.before.closed === true && r.after.closed === false), '96: 기록이 이상해요');
    let noRead = true;
    try { q(`select count(*) from public.pingpong_config;`); noRead = false; } catch { /* 막힘 */ }
    must(noRead, '96: 브라우저가 설정 표를 직접 읽어요');
    psql(DB, `delete from public.pingpong_matches where id = '00000000-0000-4000-8000-0000000000d1';
      delete from public.pingpong_players where id = '${S.player.id}'; select public.pingpong__admin_drop('점검관리3');`);
  }
  // 97 💰 코인 기록 + 📊 하루 통계 (A-04): 트리거가 어느 함수에서 바뀌었는지 남김 · 통계 · 한 사람 기록 · 표 잠금
  {
    psql(DB, `select public.pingpong__admin_set('점검관리4', 'check-admin-pass-3456');`);
    const at = `'${json(`public.pingpong_admin_login('점검관리4', 'check-admin-pass-3456')`).token}'`;
    const P = json(`public.pingpong_signup('코인기록이', '1234')`), pid = P.player.id, tp = `'${P.token}'`;
    json(`public.pingpong_admin_coins(${at}, '${pid}', 300, '점검 지급')`);
    const g = json(`public.pingpong_gacha(${tp}, 'char', 1)`);
    psql(DB, `update public.pingpong_players set coins = coins + 7 where id = '${pid}';`);
    const lg = json(`public.pingpong_admin_coin_log(${at}, '${pid}', 50)`);
    must(lg.status === 'ok' && lg.rows.length === 3, '97: 코인 기록 줄 수가 이상해요 ' + JSON.stringify(lg).slice(0, 400));
    const [r3, r2, r1] = lg.rows;
    must(r1.src === 'admin_coins' && r1.coins === 300 && r1.coins_after === 300, '97: 관리자 지급 기록이 이상해요 ' + JSON.stringify(r1));
    must(g.status === 'ok' && r2.src === 'gacha' && r2.free_pulls === -1 && r2.coins === 0, '97: 뽑기 기록이 이상해요 ' + JSON.stringify(r2));
    must(r3.src === 'sql' && r3.coins === 7 && r3.coins_after === 307, '97: SQL로 바꾼 기록이 이상해요 ' + JSON.stringify(r3));
    const st = json(`public.pingpong_admin_stats(${at}, 7)`);
    const today = st.days && st.days[st.days.length - 1];
    must(st.status === 'ok' && st.days.length === 7 && today.active >= 1 && today.new_players >= 1 && today.coins_in >= 307 && today.pulls_used >= 1
      && st.sources.some((x) => x.src === 'admin_coins' && x.coins_in >= 300) && st.now.players > 0, '97: 통계가 이상해요 ' + JSON.stringify(st).slice(0, 500));
    must(json(`public.pingpong_admin_stats('nope', 7)`).status === 'no_admin' && json(`public.pingpong_admin_coin_log(${tp}, '${pid}', 5)`).status === 'no_admin', '97: 관리자 아닌데 통계가 보여요');
    for (const t of ['pingpong_coin_log', 'pingpong_seen_days']) {
      let noRead = true;
      try { q(`select count(*) from public.${t};`); noRead = false; } catch { /* 막힘 */ }
      must(noRead, '97: 브라우저가 ' + t + ' 표를 직접 읽어요');
    }
    must('coin_log' in JSON.parse(psql(DB, `select public.pingpong__cleanup(90)::text;`)), '97: 정리 함수가 코인 기록을 안 챙겨요');
    psql(DB, `delete from public.pingpong_players where id = '${pid}'; select public.pingpong__admin_drop('점검관리4');`);
    must(+psql(DB, `select count(*) from public.pingpong_coin_log where player_id = '${pid}';`) === 3, '97: 계정을 지우면 코인 기록도 사라져요');
  }
  // 155 🚗 자동차 강화: 표/도우미 잠금 · 손님/권한 · 확률표 일치 · 부품 수급/상한 · 천장/보호권/찌그러짐/복구 · 보호권 구매 · 상위 3대 동률
  {
    // 1. 표·내부 도우미 잠금 확인
    for (const t of ['pingpong_carup_wallet', 'pingpong_carup_cars', 'pingpong_carup_log']) {
      let blocked = true;
      try { q(`select count(*) from public.${t};`); blocked = false; } catch { /* 막힘 */ }
      must(blocked, '155: 브라우저가 ' + t + ' 표를 직접 읽어요');
    }
    for (const fnCall of [
      `select public.pingpong__carup_grant_parts(gen_random_uuid(), 5, 'match');`,
      `select public.pingpong__carup_bonus_pct(gen_random_uuid(), 'roadster');`,
      `select public.pingpong__carup_pick_drop(5, 10.0);`,
    ]) {
      let blocked = true;
      try { q(fnCall); blocked = false; } catch { /* 막힘 */ }
      must(blocked, '155: 브라우저가 내부 함수를 직접 불러요: ' + fnCall);
    }

    // 2. 손님/권한/차량 검사
    must(json(`public.pingpong_carup_top3()`).status === 'ok', '155: 손님이 상위 3대를 못 봐요');
    must(json(`public.pingpong_carup_me('')`).status === 'no_session', '155: 손님이 carup_me를 불러요');
    must(json(`public.pingpong_carup_enhance('', 'roadster', false)`).status === 'no_session', '155: 손님이 강화를 불러요');
    must(json(`public.pingpong_carup_buy_ticket('')`).status === 'no_session', '155: 손님이 보호권을 사요');

    const p1 = json(`public.pingpong_signup('점검카업1', '1234')`), pid1 = p1.player.id, tk1 = `'${p1.token}'`;
    const m0 = json(`public.pingpong_carup_me(${tk1})`);
    must(m0.status === 'ok' && m0.wallet.parts === 0 && m0.wallet.tickets === 0 && m0.cars.length === 5
      && m0.cars.find((c) => c.car_id === 'roadster').owned === true
      && m0.cars.find((c) => c.car_id === 'suv').owned === false, '155: 초기 상태가 이상해요: ' + JSON.stringify(m0).slice(0, 300));
    must(json(`public.pingpong_carup_enhance(${tk1}, 'sleigh', false)`).status === 'bad', '155: 눈썰매가 강화돼요');
    must(json(`public.pingpong_carup_enhance(${tk1}, 'tank', false)`).status === 'bad', '155: 없는 차가 강화돼요');
    must(json(`public.pingpong_carup_enhance(${tk1}, 'suv', false)`).status === 'not_owned', '155: 미보유 차가 강화돼요');

    // 3. 피파온라인 실패 하락 구간표 JS ↔ SQL 100% 일치 (브라우저 전용 location 의존 없이 파일에서 직접 읽음)
    const rulesTxt = fs.readFileSync(path.join(ROOT, 'src', 'games', 'carup', 'rules.js'), 'utf8');
    for (let lv = 2; lv <= 12; lv++) {
      const m = rulesTxt.match(new RegExp(`\\b${lv}:\\s*\\{\\s*rate:[^,]+,\\s*failDrops:\\s*\\[([^\\]]+)\\]`));
      must(m, `155: rules.js에서 lv=${lv} failDrops를 찾지 못했어요`);
      const drops = m[1].split(',').map((s) => +s.trim());
      let acc = 0;
      for (let i = 0; i < drops.length; i++) {
        const startRoll = acc;
        const endRoll = acc + drops[i] - 0.001;
        const sqlStart = +psql(DB, `select public.pingpong__carup_pick_drop(${lv}, ${startRoll});`);
        const sqlEnd = +psql(DB, `select public.pingpong__carup_pick_drop(${lv}, ${endRoll});`);
        must(sqlStart === i + 1 && sqlEnd === i + 1, `155: 하락표 불일치 lv=${lv} i=${i} (${startRoll}/${endRoll} → ${sqlStart}/${sqlEnd})`);
        acc += drops[i];
      }
    }

    // 4. 부품 수급 + 상한 (09시 · 탁구 · 낚시/_ws · 대어잡이)
    const runCm = (car, secs, mode = 'normal') => {
      const rid = psql(DB, `insert into public.pingpong_commute_runs(player_id, course, mode, car, started_at)
        values ('${pid1}', 'morning', '${mode}', '${car}', now() - interval '400 seconds') returning id;`).trim();
      if (secs >= 180) return JSON.parse(psql(DB, `select public.pingpong__cm_award('${pid1}', '${rid}', ${secs}, '{}'::jsonb, now());`)); // 181: 자취 없는 긴 판은 보류라 정산만 바로
      return json(`public.pingpong_commute_finish(${tk1}, '${rid}', ${secs}, '{}'::jsonb)`);
    };
    const cm1 = runCm('roadster', 60);
    must(cm1.status === 'ok' && cm1.base === 48 && cm1.car_bonus_pct === 0 && cm1.car_coins === 0 && cm1.car_parts === 20, // 158: 3초에 1개
      '155: 09시 1강 로드스터 부품/덤이 이상해요: ' + JSON.stringify(cm1).slice(0, 300));

    const mid1 = '15500000-0000-4000-8000-000000000001';
    psql(DB, `insert into public.pingpong_matches(id, mode, started_at) values ('${mid1}', '1v1', now() - interval '60 seconds');
      insert into public.pingpong_match_players(match_id, player_id, side) values ('${mid1}', '${pid1}', 0);`);
    const mr1 = json(`public.pingpong_match_result(${tk1}, '${mid1}', true, 0, 0)`);
    must(mr1.status === 'ok' && mr1.car_parts === 20, '158: 60초 만에 끝난 탁구 부품이 20(3초에 1개)이 아니에요: ' + JSON.stringify(mr1.car_parts));
    const mid2 = '15500000-0000-4000-8000-000000000002';
    psql(DB, `insert into public.pingpong_matches(id, mode, started_at) values ('${mid2}', '1v1', now() - interval '240 seconds');
      insert into public.pingpong_match_players(match_id, player_id, side) values ('${mid2}', '${pid1}', 0);
      update public.pingpong_players set last_match_at = null where id = '${pid1}';`);
    const mr2 = json(`public.pingpong_match_result(${tk1}, '${mid2}', false, 0, 0)`);
    const join160 = [mr1, mr2].map((r) => r.coins.items.find((i) => /^경기 참여/.test(i.label))?.coins);
    must(join160.join() === '30,50' && mr1.coins.total === 80 && mr2.coins.total === 80, '160: 탁구 참여 코인(60초 30 · 240초 50)이 이상해요: ' + JSON.stringify([mr1.coins, mr2.coins]));
    must(mr2.status === 'ok' && mr2.car_parts === 50, '158: 보통 탁구 한 판 부품이 50이 아니에요: ' + JSON.stringify(mr2).slice(0, 300));

    const setCast = (cid) => psql(DB, `update public.pingpong_players set fish_cast = jsonb_build_object(
      'id', '${cid}', 'kind', 'fish', 'item', 'mackerel', 'grade', 'common', 'cm', 30.0, 's', 30.0,
      'at', extract(epoch from clock_timestamp()) - 20) where id = '${pid1}';`);
    setCast('c155a');
    const ff1 = json(`public.pingpong_fish_finish(${tk1}, 'c155a', true, false, 1)`);
    setCast('c155b');
    const ff2 = json(`public.pingpong_fish_finish_ws(${tk1}, 'c155b', true, false, 1)`);
    must(ff1.status === 'ok' && ff1.car_parts === 7 && ff2.status === 'ok' && ff2.car_parts === 7,
      '158: 낚시/_ws 부품이 7이 아니에요: ' + JSON.stringify([ff1.car_parts, ff2.car_parts]));

    const v1 = '15500000-0000-4000-8000-000000000011', v2 = '15500000-0000-4000-8000-000000000012', v3 = '15500000-0000-4000-8000-000000000013';
    psql(DB, `insert into public.pingpong_bf_voyages(id, started_at) values ('${v1}', now() - interval '200 seconds'), ('${v2}', now() - interval '285 seconds'), ('${v3}', now());`);
    const bf1 = JSON.parse(psql(DB, `select public.pingpong__bf_pay('${pid1}', '${v1}', 'home', 2, 180, 0)::text;`));
    const bf1Dup = JSON.parse(psql(DB, `select public.pingpong__bf_pay('${pid1}', '${v1}', 'home', 2, 180, 0)::text;`));
    const bf2 = JSON.parse(psql(DB, `select public.pingpong__bf_pay('${pid1}', '${v2}', 'lost', 1, 50, 0)::text;`));
    const bf3 = JSON.parse(psql(DB, `select public.pingpong__bf_pay('${pid1}', '${v3}', 'lost', 1, 50, 0)::text;`));
    must(bf1.car_parts === 50 && bf1Dup.car_parts === 0 && bf2.car_parts === 47 && bf3.car_parts === 10,
      '158: 대어잡이 부품(2막 귀항 50 · 285초 끊김 47 · 바로 끊김 10)/중복 방지가 이상해요: ' + JSON.stringify([bf1.car_parts, bf1Dup.car_parts, bf2.car_parts, bf3.car_parts]));

    // 158: 탁구·낚시·대어잡이 합쳐 100 상한은 없음 (지금 20 + 50 + 7 + 7 + 50 + 47 + 10 = 191)
    const st158 = json(`public.pingpong_carup_me(${tk1})`).wallet;
    must(st158.day_other_parts === 191 && st158.day_parts === 211 && st158.day_other_max === 300, '158: 기타 하루 100 상한이 남아 있어요: ' + JSON.stringify(st158));
    psql(DB, `update public.pingpong_carup_wallet set day_parts = 0, day_other_parts = 0, parts = 0 where player_id = '${pid1}';`);
    const cmE = runCm('roadster', 95, 'endless'), cmL = runCm('roadster', 390, 'endless'), cmN = runCm('roadster', 95);
    must(cmE.car_parts === 31 && cmL.car_parts === 60 && cmN.car_parts === 20, '158: 09시 무한 95초 31 · 390초 60 · 일반 95초 20이 아니에요: ' + JSON.stringify([cmE.car_parts, cmL.car_parts, cmN.car_parts]));

    // 09시 백금(+20%) 덤 · 찌그러지면 0% · 전체 하루 300 상한
    psql(DB, `insert into public.pingpong_carup_cars(player_id, car_id, lv, dented) values ('${pid1}', 'roadster', 11, false)
      on conflict (player_id, car_id) do update set lv = 11, dented = false;`);
    const cmBonus = runCm('roadster', 60);
    must(cmBonus.car_bonus_pct === 20 && cmBonus.car_coins === 10 && cmBonus.car_parts === 24,
      '155: 백금 09시 +20% 덤 오류: ' + JSON.stringify({ b: cmBonus.car_bonus_pct, c: cmBonus.car_coins, p: cmBonus.car_parts }));
    psql(DB, `update public.pingpong_carup_cars set dented = true where player_id = '${pid1}' and car_id = 'roadster';`);
    const cmDent = runCm('roadster', 60);
    must(cmDent.car_bonus_pct === 0 && cmDent.car_coins === 0 && cmDent.car_parts === 20,
      '155: 찌그러진 차 덤 0% 오류: ' + JSON.stringify({ b: cmDent.car_bonus_pct, c: cmDent.car_coins, p: cmDent.car_parts }));
    // 현재 day_parts = 31 + 60 + 20 + 24 + 20 = 155 → 탁구로 137 더(292) → 다음 60초는 8만
    psql(DB, `select public.pingpong__carup_grant_parts('${pid1}', 137, 'match');`);
    const cmCap = runCm('roadster', 60);
    const wCap = json(`public.pingpong_carup_me(${tk1})`).wallet;
    must(cmCap.car_parts === 8 && wCap.day_parts === 300 && wCap.day_other_parts === 137 && wCap.parts === 300,
      '155: 전체 하루 300 상한 오류: ' + JSON.stringify({ got: cmCap.car_parts, wCap }));

    // 5. 강화 판정 · 코인 보호(171) · 찌그러짐 & 복구
    psql(DB, `update public.pingpong_carup_wallet set parts = 3, tickets = 0, pity = 0 where player_id = '${pid1}';
      insert into public.pingpong_commute_save(player_id, cars) values ('${pid1}', array['roadster','suv'])
      on conflict (player_id) do update set cars = array['roadster','suv'];
      update public.pingpong_carup_cars set lv = 1, dented = false where player_id = '${pid1}' and car_id = 'roadster';`);
    must(json(`public.pingpong_carup_enhance(${tk1}, 'roadster', false)`).status === 'no_parts', '155: 부품 부족이 통과돼요');

    psql(DB, `update public.pingpong_carup_wallet set parts = 50, tickets = 0, pity = 0 where player_id = '${pid1}';`);
    for (let i = 1; i <= 5; i++) {
      const car = i % 2 === 1 ? 'roadster' : 'suv';
      psql(DB, `insert into public.pingpong_carup_cars(player_id, car_id, lv, dented) values ('${pid1}', '${car}', 1, false)
        on conflict (player_id, car_id) do update set lv = 1, dented = false;`);
      const er = json(`public.pingpong_carup_enhance(${tk1}, '${car}', false)`);
      must(er.status === 'ok' && er.ok && er.from_lv === 1 && er.to_lv === 2 && er.wallet.parts === 50 - i * 5
        && !er.pity_ticket && er.wallet.tickets === 0 && er.cost === 0,
        `171: 보호권이 아직 나오거나 강화 부품이 이상해요(${i}회): ` + JSON.stringify(er).slice(0, 300));
    }

    // 171 코인 보호: 5강 미만·옛 화면(값 없음)·틀린 값·상점 닫힘·코인 부족 거절 (아무것도 안 줄어듦)
    const guard = (lv, price, coins = 5000) => {
      psql(DB, `update public.pingpong_carup_cars set lv = ${lv}, dented = false where player_id = '${pid1}' and car_id = 'roadster';
        update public.pingpong_players set coins = ${coins} where id = '${pid1}';
        update public.pingpong_carup_wallet set parts = 10 where player_id = '${pid1}';`);
      return json(`public.pingpong_carup_enhance(${tk1}, 'roadster', true${price == null ? '' : `, ${price}`})`);
    };
    const bad = [guard(4, 500), guard(5, null), guard(5, 1), guard(12, 500), guard(5, 500, 499)].map((r) => r.status).join();
    must(bad === 'bad_protect,no_ticket,price,price,no_coins', '171: 보호 거절이 이상해요: ' + bad);
    psql(DB, `update public.pingpong_config set value = 'true' where key = 'shop_closed';`);
    must(guard(5, 500).status === 'shop_closed', '171: 상점 닫기인데 보호가 돼요');
    psql(DB, `update public.pingpong_config set value = 'false' where key = 'shop_closed';`);
    must(psql(DB, `select p.coins || '|' || w.parts from public.pingpong_players p join public.pingpong_carup_wallet w on w.player_id = p.id where p.id = '${pid1}';`).trim() === '5000|10', '171: 거절됐는데 코인·부품이 줄었어요');
    // 단계마다 값 (업적 코인은 빼고) · 실패하면 단계 그대로
    let sawProtFail = false;
    for (let lv = 5; lv <= 12; lv++) {
      const g = guard(lv, lv * 100), ach = (g.new || []).reduce((n, x) => n + x.coins, 0);
      must(g.status === 'ok' && g.cost === lv * 100 && g.coins === 5000 - lv * 100 + ach && g.wallet.parts === 5
        && (g.ok ? g.to_lv === lv + 1 : g.protected && g.to_lv === lv && g.drop === 0 && !g.dented), `171: ${lv}강 보호가 이상해요: ` + JSON.stringify(g).slice(0, 300));
      if (!g.ok) sawProtFail = true;
    }
    must(sawProtFail, '171: 보호 실패 확인 실패');

    // 10강 보호권 없는 3단계 이상 하락 → 찌그러짐 → 다음 성공 시 복구
    let sawDent = false;
    for (let i = 0; i < 60; i++) {
      psql(DB, `update public.pingpong_carup_cars set lv = 10, dented = false where player_id = '${pid1}' and car_id = 'roadster';
        update public.pingpong_carup_wallet set parts = 10, pity = 0 where player_id = '${pid1}';`);
      const dr = json(`public.pingpong_carup_enhance(${tk1}, 'roadster', false)`);
      if (dr.became_dented) {
        must(!dr.ok && dr.drop >= 3 && dr.dented && dr.notify_fail, '155: 찌그러짐 처리 오류: ' + JSON.stringify(dr).slice(0, 300));
        sawDent = true;
        break;
      }
    }
    must(sawDent, '155: 찌그러짐 발생 확인 실패');
    psql(DB, `update public.pingpong_carup_cars set lv = 1, dented = true where player_id = '${pid1}' and car_id = 'roadster';
      update public.pingpong_carup_wallet set parts = 10 where player_id = '${pid1}';`);
    const recRes = json(`public.pingpong_carup_enhance(${tk1}, 'roadster', false)`);
    must(recRes.ok && recRes.recovered && !recRes.dented && recRes.to_lv === 2, '155: 성공 시 복구 오류: ' + JSON.stringify(recRes).slice(0, 300));

    // 157 🏅 강화 업적 11개: 기록으로 판정 · 한 번만 · 코인 · 돌려주는 칸(new·player) · 도우미 잠금
    {
      let blocked = true;
      try { q(`select public.pingpong__carup_ach('${pid1}', 'roadster');`); blocked = false; } catch { /* 막힘 */ }
      must(blocked, '157: 브라우저가 업적 함수를 직접 불러요');
      const p7 = json(`public.pingpong_signup('점검카업7', '1234')`), id7 = p7.player.id, tk7 = `'${p7.token}'`;
      const got = () => psql(DB, `select coalesce(string_agg(ach_id, ',' order by ach_id), '') from public.pingpong_ach_got where player_id = '${id7}' and ach_id like 'cu\\_%';`).trim();
      psql(DB, `insert into public.pingpong_carup_wallet(player_id, parts) values ('${id7}', 1000);`);
      const log = (rows) => psql(DB, `insert into public.pingpong_carup_log(player_id, car_id, from_lv, to_lv, ok, protected, used_ticket, became_dented, recovered) values ${rows.map((r) => `('${id7}', ${r})`).join(',')};`);
      const go = () => { // 1강 → 2강 (늘 성공)
        psql(DB, `insert into public.pingpong_carup_cars(player_id, car_id, lv) values ('${id7}', 'roadster', 1) on conflict (player_id, car_id) do update set lv = 1;`);
        return json(`public.pingpong_carup_enhance(${tk7}, 'roadster', false)`);
      };
      const ids = (r) => r.new.map((n) => n.id).sort().join();
      const c0 = p7.player.coins, a1 = go();
      must(a1.status === 'ok' && ids(a1) === '' && a1.player.coins === c0, '157: 첫 강화에 업적이 나와요: ' + JSON.stringify(a1.new));
      log([`'roadster', 4, 5, true, false, false, false, false`, `'roadster', 7, 8, true, false, false, false, true`]);
      const a2 = go();
      must(ids(a2) === 'cu_fix,cu_lv5,cu_lv8' && a2.coins === c0 + 90 && a2.player.coins === c0 + 90, '157: 5·8강·수리 업적 오류: ' + JSON.stringify([a2.new, a2.coins - c0]));
      const a3 = go(); must(ids(a3) === 'cu_streak5' && ids(go()) === '', '157: 5연속 성공 오류(또는 두 번 줌): ' + JSON.stringify(a3.new));
      log([`'suv', 6, 1, false, false, false, true, false`, ...Array(9).fill(`'suv', 6, 6, false, true, true, false, false`)]);
      must(ids(go()) === 'cu_dent,cu_zero', '157: 찌그러짐·1강 추락 오류(보호 9번인데 줌?)');
      log([`'suv', 6, 6, false, true, true, false, false`, `'suv', 10, 11, true, false, false, false, false`, `'suv', 12, 13, true, false, false, false, false`]);
      must(ids(go()) === 'cu_guard10,cu_lv11,cu_lv13', '157: 보호 10번·11·13강 오류');
      psql(DB, `insert into public.pingpong_carup_cars(player_id, car_id, lv) select '${id7}', c, 5 from unnest(array['suv','light','drift']) c;`);
      log(Array(100).fill(`'suv', 2, 1, false, false, false, false, false`));
      must(ids(go()) === 'cu_try100', '157: 강화 100번 오류 (차 5대가 아직인데 줌?)');
      psql(DB, `insert into public.pingpong_carup_cars(player_id, car_id, lv) values ('${id7}', 'time', 5);`);
      must(ids(go()) === '', '157: 로드스터가 1~2강인데 차 5대 업적을 줘요');
      psql(DB, `update public.pingpong_carup_cars set lv = 5 where player_id = '${id7}'; select public.pingpong__carup_ach('${id7}', 'roadster');`);
      must(got().split(',').length === 11 && +psql(DB, `select coins from public.pingpong_players where id = '${id7}';`) === c0 + 660, '157: 업적 11개·코인 660 오류: ' + got());
      psql(DB, `delete from public.pingpong_players where id = '${id7}';`);
    }

    // 13강 최대 단계 거절
    psql(DB, `update public.pingpong_carup_cars set lv = 13 where player_id = '${pid1}' and car_id = 'roadster';`);
    must(json(`public.pingpong_carup_enhance(${tk1}, 'roadster', false)`).status === 'max_lv', '155: 13강에서 또 강화돼요');

    // 6. 171: 보호권은 더 안 팔고, 가진 것은 1장 200코인으로 한 번만
    must(json(`public.pingpong_carup_buy_ticket(${tk1})`).status === 'limit', '171: 보호권이 아직 사져요');
    psql(DB, `update public.pingpong_players set coins = 100 where id = '${pid1}'; update public.pingpong_carup_wallet set tickets = 3, pity = 2 where player_id = '${pid1}';`);
    for (let i = 0; i < 2; i++) psql(DB, fs.readFileSync(path.join(__dirname, '..', 'supabase', '171_carup_coin_guard.sql'), 'utf8'));
    must(psql(DB, `select p.coins || '|' || w.tickets || '|' || w.pity from public.pingpong_players p join public.pingpong_carup_wallet w on w.player_id = p.id where p.id = '${pid1}';`).trim() === '700|0|0', '171: 보호권 환불이 이상해요');

    // 6-1. 173: 선물은 한 번만 더해지고, 알림도 계정마다 한 번만
    {
      const file = fs.readFileSync(path.join(__dirname, '..', 'supabase', '173_carup_gift.sql'), 'utf8'), have = () => +psql(DB, `select parts from public.pingpong_carup_wallet where player_id = '${pid1}';`).trim();
      psql(DB, `delete from public.pingpong_carup_gift;`); const before = have(); psql(DB, file); const once = have(); psql(DB, file);
      must(once - before >= 40 && once - before <= 200 && have() === once, `173: 선물이 이상해요 (${before} → ${once} → ${have()})`);
      const a = json(`public.pingpong_carup_gift(${tk1})`), b = json(`public.pingpong_carup_gift(${tk1})`);
      must(a.status === 'ok' && a.parts === once - before && b.parts === 0, '173: 알림이 한 번이 아니에요: ' + JSON.stringify([a, b]));
      must(json(`public.pingpong_carup_gift('')`).status === 'no_session', '173: 손님이 선물 알림을 불러요');
    }

    // 7. 상위 3대 (사람당 최고 1대 · 동률 먼저 달성 우선 · 1강 제외 · 찌그러짐 유지 · 정지 제외)
    const p2 = json(`public.pingpong_signup('점검카업2', '1234')`).player.id;
    const p3 = json(`public.pingpong_signup('점검카업3', '1234')`).player.id;
    const p4 = json(`public.pingpong_signup('점검카업4', '1234')`).player.id;
    const p5 = json(`public.pingpong_signup('점검카업5', '1234')`).player.id;
    psql(DB, `delete from public.pingpong_carup_cars;
      insert into public.pingpong_carup_cars(player_id, car_id, lv, dented, achieved_at) values
        ('${pid1}', 'roadster', 10, true,  '2026-12-01T01:00:00Z'),
        ('${pid1}', 'suv',       9, false, '2026-12-01T00:00:00Z'),
        ('${p2}',   'drift',    10, false, '2026-12-01T00:30:00Z'),
        ('${p3}',   'time',      8, false, '2026-12-01T02:00:00Z'),
        ('${p4}',   'light',     1, false, '2026-12-01T00:00:00Z'),
        ('${p5}',   'drift',    13, false, '2026-12-01T00:00:00Z');
      update public.pingpong_players set banned_until = now() + interval '1 day' where id = '${p5}';`);
    const top = json(`public.pingpong_carup_top3()`);
    must(top.status === 'ok' && top.rows.length === 3
      && top.rows[0].nick === '점검카업2' && top.rows[0].lv === 10 && top.rows[0].dented === false
      && top.rows[1].nick === '점검카업1' && top.rows[1].lv === 10 && top.rows[1].dented === true && top.rows[1].car_id === 'roadster'
      && top.rows[2].nick === '점검카업3' && top.rows[2].lv === 8,
      '155: 상위 3대 정렬/동률/제외 오류: ' + JSON.stringify(top.rows));

    // 정리 (다음 L-06 · check_l01 점검 전 깨끗하게)
    psql(DB, `delete from public.pingpong_matches where id = '${mid1}';
      delete from public.pingpong_matches where id = '${mid2}';
      delete from public.pingpong_bf_voyages where id in ('${v1}', '${v2}', '${v3}');
      delete from public.pingpong_players where id in ('${pid1}', '${p2}', '${p3}', '${p4}', '${p5}');
      update public.pingpong_config set value = 'false' where key = 'shop_closed';`);
  }
  { // 159·161·163·164 🧭 숨은 단골들: 손님·모르는 사람 X · 찾음 100 한 번 · 받은 뒤에 한 것만 · 덜 했으면 보상 X · 보상 숫자·아이템·칭호 · 다섯 번째 뒤엔 끝
    const s8 = json(`public.pingpong_signup('점검단골', '1234')`), t8 = `'${s8.token}'`, id8 = psql(DB, `select id from public.pingpong_players where nick = '점검단골';`).trim();
    const row = (r, id) => r.npc.find((x) => x.id === id), purse = () => psql(DB, `select coins || '|' || free_pulls from public.pingpong_players where id = '${id8}';`).trim().split('|').map(Number);
    const rally = (n) => { psql(DB, `update public.pingpong_players set ai_at = now() - interval '2 hours' where id = '${id8}';`); return json(`public.pingpong_ai_rally(${t8}, ${n})`); };
    const krally = (n, ago = '2 hours') => { psql(DB, `update public.pingpong_players set ai_at = now() - interval '${ago}' where id = '${id8}';`); const [c1] = purse(), b1 = bestR(), r = json(`public.pingpong_kimch_rally(${t8}, ${n})`); must(r.status === 'ok' && purse()[0] === c1 && bestR() === b1, '185: 챌린지 랠리에 코인이나 최고 기록이 붙어요'); return r; };
    const bestR = () => psql(DB, `select best_rally from public.pingpong_players where id = '${id8}';`).trim();
    must(json(`public.pingpong_kimch_rally('', 5)`).status === 'no_session' && !krally(50).npc, '185: 손님이나 부탁 전 랠리를 세요');
    const run = (course, secs, start = 'now()') => psql(DB, `insert into public.pingpong_commute_runs(player_id, course, mode, car, started_at, finished_at, secs, coins) values ('${id8}', '${course}', '${course === 'gaiden' ? 'endless' : 'normal'}', 'roadster', ${start}, now(), ${secs}, 0);`);
    must(json(`public.pingpong_npc_me('')`).status === 'no_session' && json(`public.pingpong_npc_claim('', 'late')`).status === 'no_session', '159: 손님이 단골 함수를 불러요');
    must(json(`public.pingpong_npc_meet(${t8}, 'nobody')`).status === 'bad', '159: 없는 단골을 만나요');
    must(json(`public.pingpong_npc_take(${t8}, 'late')`).status === 'not_found', '159: 못 찾은 단골의 부탁을 받아요');
    const [c0] = purse(); let r = json(`public.pingpong_npc_meet(${t8}, 'late')`);
    must(r.got?.coins === 100 && purse()[0] === c0 + 100, '159: 찾음 100코인이 이상해요 ' + JSON.stringify(r.got));
    must(!json(`public.pingpong_npc_meet(${t8}, 'late')`).got && purse()[0] === c0 + 100, '159: 찾음 코인을 두 번 받아요');
    must(!json(`public.pingpong_npc_meet(${t8}, 'baker')`).got, '159: 김제빵은 찾음 코인이 없어야 해요');
    must(!rally(50).npc, '159: 부탁을 받기 전 랠리를 세요');
    const GOAL = { baker: [100, 500, 60, 1000, 80], late: [60, 10, 60, 20, 306], angler: [10, 8, 3, 3, 1], butler: [3, 10, 30, 80, 2], penguin: [60, 10, 1, 3, 4], snowkid: [3, 2, 3, 8, 5], star: [5, 3, 20, 5, 3] }, COIN = [300, 700, 1000, 1400, 2200], FREE = [0, 3, 5, 7, 10]; // 168
    const DO = {
      baker: [() => { krally(50); must(krally(40, '11 seconds').npc.n === 60 && json(`public.pingpong_kimch_rally(${t8}, 0)`).npc === null, '185: 챌린지 랠리 세기·빠르기 제한이 이상해요'); must(rally(39).npc.n === 99, '159: 랠리 합이 이상해요'); rally(5); }, () => rally(500), () => { rally(59); must(rally(30).npc.n === 59, '159: 한 랠리 부탁이 더해져요'); rally(60); }, () => { must(rally(900).npc.n === 900, '186: 랠리 합이 이상해요'); rally(100); }, () => { must(rally(79).npc.n === 79, '189: 한 랠리 80번이 이상해요'); rally(80); }],
      late: [() => { run('evening', 60); run('morning', 59.9); must(row(json(`public.pingpong_npc_me(${t8})`), 'late').n === 59, '159: 출근길 초가 이상해요'); run('morning', 60); },
        () => { run('night', 590); must(row(json(`public.pingpong_npc_me(${t8})`), 'late').n === 9, '159: 달린 분이 이상해요'); run('morning', 10); }, () => run('night', 61), () => { run('gaiden', 600); run('morning', 600); }, () => { run('gaiden', 163.4); run('gaiden', 305.9); must(row(json(`public.pingpong_npc_me(${t8})`), 'late').n === 305, '186: 노래 두 바퀴 초가 이상해요'); run('gaiden', 306); }],
      angler: [() => { fish('mackerel', 40, 9); must(prog('angler') === 9, '161: 잡은 수가 이상해요'); fish('mackerel', 40); }, () => { fish('mackerel', 40, 9); fish('seabream', 40, 7); must(prog('angler') === 7, '161: 희귀만 세야 해요'); fish('dragon', 40); },
        () => { fish('mackerel', 87.9, 5); fish('mackerel', 88, 2); must(prog('angler') === 2, '161: 월척 기준이 이상해요'); fish('seabream', 120); }, () => { fish('seabream', 200, 4); fish('dragon', 40, 2); must(prog('angler') === 2, '161: 전설만 세야 해요'); fish('goldball', 40); },
        () => { fish('mackerel', 109.9, 11); const x = row(json(`public.pingpong_npc_me(${t8})`), 'angler'); must(x.n === 0 && x.big === 11, '161: 대물 대신 월척 세기가 이상해요 ' + JSON.stringify(x)); fish('mackerel', 88); }],
      butler: [() => { pet('cheese'); must(pet('cheese').status === 'wait' && prog('butler') === 1, '161: 같은 고양이를 두 번 세요'); pet('black'); must(pet('siamese').status === 'wait' && prog('butler') === 3, '161: 1시간이 안 지난 고양이 인사를 안 세요'); },
        () => { must(feed('cheese').status === 'ok' && feed('cheese', false).status === 'wait' && prog('butler') === 1, '161: 밥 세기가 이상해요'); pet('calico'); must(prog('butler') === 1, '161: 쓰다듬기를 밥으로 세요'); for (let k = 0; k < 9; k++) feed('black'); },
        () => { for (let k = 0; k < 30; k++) feed('cheese'); }, () => { for (let k = 0; k < 80; k++) feed('cheese'); },
        () => { must(prog('butler') === 1, '161: 단짝 한 마리(전부터)가 이상해요'); psql(DB, `insert into public.pingpong_cat(player_id, cat_id, pts) values ('${id8}', 'tuxedo', 50) on conflict (player_id, cat_id) do update set pts = 50;`); }],
      // 163 🏔️ 마을 셋: 화면이 알린 일 — 너무 빠르면 거절, 맞는 부탁일 때만, 합치면 지난 시간만큼만
      penguin: [() => { must(did('dance', 10).status === 'fast' && did('goal').status === 'skip', '163: 춤이 너무 빨리 세져요'); must(did('dance', 60, 20).took === 20, '163: 지난 시간보다 더 세요'); must(did('dance', 61, 99).status === 'bad', '163: 한 번에 60초 넘게 세요'); did('dance', 60, 60); },
        () => { must(did('goal', 10, 9).n === 3 && did('goal').status === 'fast', '163: 골이 너무 빨리 세져요'); did('goal', 10, 60); }, () => { const x = did('song', 1, 60); must(x.status === 'fast' && x.wait >= 39 && x.wait <= 41, '163: 노래 한 곡이 너무 빨라요 ' + JSON.stringify(x)); must(did('song', 2, 200).status === 'bad', '163: 노래를 두 곡씩 세요'); did('song', 1, 101); },
        () => { must(did('goal').status === 'skip' && did('train', 4).status === 'bad', '186: 기차 부탁에 다른 것을 세요'); must(did('train', 3, 5).status === 'fast' && did('train', 2, 5).n === 2 && did('train', 2, 5).n === 2, '186: 기차 인원을 더해요'); did('train', 3); }, () => { must(did('rush', 3, 5).status === 'fast' && did('rush', 5, 90).status === 'bad', '163: 1분 골이 너무 빨라요'); did('rush', 3, 5); must(did('rush', 1, 5).n === 3, '163: 1분 골은 가장 잘한 것만'); did('rush', 4, 5); }],
      snowkid: [() => { must(did('sled', 1, 5).status === 'fast', '163: 썰매가 너무 빨라요'); for (let k = 0; k < 3; k++) did('sled', 1, 9); }, () => { for (let k = 0; k < 2; k++) did('snowman', 1, 26); },
        () => { did('push', 1, 9); must(did('push', 0, 9).n === 1, '163: 3단계 빗나감이 0으로 돌아가요'); did('push', 1, 9); did('push', 1, 9); }, () => { for (let k = 0; k < 8; k++) did('snowman', 1, 26); },
        () => { for (let k = 0; k < 4; k++) did('push', 1, 9); must(did('push', 0, 9).n === 0, '163: 연속이 안 끊겨요'); for (let k = 0; k < 5; k++) did('push', 1, 9); must(did('push', 0, 9).n === 5, '163: 다 채운 연속이 끊겨요'); }],
      star: [() => { did('piece', 7, 3); const x = did('piece', 7, 3); must(x.n === 1 && x.got.length === 1 && did('piece', 36, 3).status === 'bad' && did('piece', -1, 3).status === 'bad', '163: 같은 별 조각을 두 번 세요 ' + JSON.stringify(x)); for (let k = 0; k < 4; k++) did('piece', k, 3); },
        () => { must(row(json(`public.pingpong_npc_me(${t8})`), 'star').got.length === 0 && did('riddle', 3, 9).status === 'bad', '163: 지난 부탁의 번호가 남아요'); for (let k = 0; k < 3; k++) did('riddle', k, 4); },
        () => { for (let k = 0; k < 20; k++) did('piece', k, 3); }, () => { for (let k = 0; k < 5; k++) did('riddle', k, 4); }, () => {}],
    };
    // back = 마지막으로 센 때(없으면 받은 때)를 그만큼 앞으로 당김
    const did = (kind, n = 1, back = 0) => { if (back) psql(DB, `update public.pingpong_npc set taken_at = taken_at - interval '${back} seconds', did_at = did_at - interval '${back} seconds' where player_id = '${id8}' and taken_at is not null;`); return json(`public.pingpong_npc_did(${t8}, '${kind}', ${n})`); };
    const prog = (id) => row(json(`public.pingpong_npc_me(${t8})`), id).n;
    const fish = (id, s, n = 1, at = 'now()') => psql(DB, `insert into public.pingpong_fish_log(player_id, fish_id, cm, score, at) select '${id8}', '${id}', 30, ${s}, ${at} from generate_series(1, ${n});`);
    const pet = (c) => json(`public.pingpong_cat_pet(${t8}, '${c}')`);
    const feed = (c, ready = true) => { psql(DB, `insert into public.pingpong_fish_bag(player_id, fish_id, q, n) values ('${id8}', 'mackerel', 1, 1) on conflict (player_id, fish_id, q) do update set n = 1;${ready ? ` update public.pingpong_cat set fed_at = null where player_id = '${id8}';` : ''}`); return json(`public.pingpong_cat_feed(${t8}, '${c}')`); };
    json(`public.pingpong_npc_meet(${t8}, 'angler')`); for (const q of ['butler', 'penguin', 'snowkid', 'star']) json(`public.pingpong_npc_meet(${t8}, '${q}')`); must(json(`public.pingpong_npc_did('', 'goal', 1)`).status === 'no_session' && did('goal').status === 'skip' && did('fly').status === 'bad', '163: 부탁 없이 세져요'); pet('siamese'); // 샴은 부탁을 받기 전에 쓰다듬음
    for (const id of ['late', 'baker', 'angler', 'butler', 'penguin', 'snowkid', 'star']) for (let i = 0; i < 5; i++) {
      if (id === 'late') run(['morning', 'night', 'evening', 'night', 'gaiden'][i], 3000, `now() - interval '1 hour'`); // 받기 전에 시작한 판은 안 셈
      if (id === 'angler') fish('dragon', 200, 20, `now() - interval '1 hour'`); // 받기 전에 잡은 물고기도
      const tk0 = row(json(`public.pingpong_npc_take(${t8}, '${id}')`), id); must(tk0.on && tk0.n === (id === 'butler' && i === 4 ? 1 : id === 'star' && i === 4 ? 3 : 0) && tk0.goal === GOAL[id][i], `159: ${id} ${i + 1}번째 부탁 받기가 이상해요 ` + JSON.stringify(tk0));
      if (id !== 'star' || i < 4) must(json(`public.pingpong_npc_claim(${t8}, '${id}')`).status === 'not_yet', `159: ${id} 안 하고 보상을 받아요`);
      DO[id][i](); const [c1, f1] = purse(); r = json(`public.pingpong_npc_claim(${t8}, '${id}')`); const [c2, f2] = purse();
      must(r.status === 'ok' && c2 - c1 === COIN[i] && f2 - f1 === FREE[i], `159: ${id} ${i + 1}번째 보상이 이상해요 ${c2 - c1}코인·${f2 - f1}회 ` + JSON.stringify(r.got || r));
      must(row(r, id).step === i + 1 && !row(r, id).on, `159: ${id} 단계가 안 올라가요`);
      must(json(`public.pingpong_npc_claim(${t8}, '${id}')`).status === 'not_yet', `159: ${id} 보상을 두 번 받아요`);
      if (id === 'star' && i >= 1) { // 164: 마지막 사람이 ③·⑤를 끝내야 잔치·정복 (그 전엔 거절, 한 번씩만)
        const party = (k) => { const [a0, b0] = purse(), x = json(`public.pingpong_npc_party(${t8}, '${k}')`), [a1, b1] = purse(); return { ...x, dc: a1 - a0, df: b1 - b0 }; };
        if (i === 1) { must(party('party').status === 'not_yet' && party('master').status === 'not_yet' && party('x').status === 'bad' && json(`public.pingpong_npc_party('', 'party')`).status === 'no_session', '164: 덜 했는데 잔치가 열려요'); must(r.party && !r.party.party && !r.party.master, '164: 잔치 받음 표시가 이상해요'); }
        if (i === 2) { const x = party('party'); must(x.status === 'ok' && x.df === 10 && x.dc === 0 && x.got.title === 'npc_party' && x.party.party && !x.party.master, '164: 잔치 보상이 이상해요 ' + JSON.stringify(x.got || x)); const y = party('party'); must(y.status === 'already' && y.df === 0 && party('master').status === 'not_yet', '164: 잔치를 두 번 받아요'); }
        if (i === 4) { const x = party('master'); must(x.status === 'ok' && x.df === 30 && x.dc === 0 && x.party.master, '164: 정복 보상이 이상해요 ' + JSON.stringify(x.got || x)); const y = party('master'); must(y.status === 'already' && y.df === 0, '164: 정복을 두 번 받아요'); }
      }
    }
    must(psql(DB, `select string_agg(item_id, ',' order by item_id) from public.pingpong_inventory where player_id = '${id8}' and item_id like '%npc%';`).trim() === ['body', 'head'].flatMap((c) => ['angler', 'baker', 'butler', 'late', 'penguin', 'snowkid', 'star'].map((n) => `${c}_npc_${n}`)).join(','), '159: 보상 옷이 안 들어왔어요');
    must(psql(DB, `select count(*) from public.pingpong_ach_got where player_id = '${id8}' and ach_id like 'npc\\_%';`).trim() === '9', '159: 칭호가 안 들어왔어요');
    must(json(`public.pingpong_set_title(${t8}, 'npc_late')`).status === 'ok', '159: 받은 칭호를 못 달아요');
    must(!row(json(`public.pingpong_npc_take(${t8}, 'late')`), 'late').on, '159: 다 끝난 단골이 부탁을 또 해요');
    must(psql(DB, `select public.pingpong__item_lock('body_npc_late');`).trim() === 'ach', '159: 단골 옷을 관리자가 팔 수 있어요');
    psql(DB, `delete from public.pingpong_players where id = '${id8}';`);
  }
  { // 184 🚗 09시 이용 기록: 표 잠금 · 이상한 값은 다듬음 · 마구 부르면 busy · 관리자만 봄 · 시험은 따로 · 날마다 숫자
    const V = (n) => `00000000-0000-4000-8000-00000000000${n}`, log = (v, k, i = {}) => json(`public.pingpong_commute_log('${v}', '${k}', '${JSON.stringify(i)}'::jsonb)`);
    let shut = true; try { q(`select count(*) from public.pingpong_commute_use;`); shut = false; } catch { /* 막힘 */ }
    must(shut && json(`public.pingpong_admin_commute_use('', 7, false)`).status === 'no_admin', '184: 이용 기록이 안 잠겼어요');
    must(log(V(1), 'hack').status === 'bad' && json(`public.pingpong_commute_log(null, 'open', null)`).status === 'bad' && json(`public.pingpong_commute_log('${V(9)}', 'open', '[1]'::jsonb)`).status === 'ok', '184: 이상한 부름을 받아요');
    log(V(1), 'open', { pf: 'ios', app: 'kakao', src: 'Tik<b>Tok' }); log(V(1), 'ready', { pf: 'ios', app: 'kakao', secs: '4.2' });
    for (const s of [3, 20, 70]) log(V(1), 'run', { pf: 'ios', app: 'kakao', course: 'morning', secs: s, fps: 25, hit: s === 3 ? 'left' : 'pair' });
    log(V(2), 'open', { pf: 'x<x', src: 'plaza' }); log(V(2), 'go', { course: 'zzz', secs: '1e9', fps: -5 }); log(V(2), 'err', { msg: '가'.repeat(900) }); log(V(3), 'open', { test: true });
    must(psql(DB, `select src || '|' || pf from public.pingpong_commute_use where vid = '${V(1)}' and kind = 'open';`).trim() === 'tikbtok|ios'
      && psql(DB, `select count(*) from public.pingpong_commute_use where vid = '${V(2)}' and kind = 'go' and course is null and secs is null and fps is null and pf = 'etc';`).trim() === '1', '184: 값을 안 다듬어요');
    psql(DB, `insert into public.pingpong_commute_use (day, at, vid, kind) select (now() at time zone 'Asia/Seoul')::date - d, now() - d * interval '1 day', '${V(4)}', 'open' from unnest(array[3, 2]) d;`);
    psql(DB, `insert into public.pingpong_admins (name, pass_hash) values ('점검이용', 'x') on conflict do nothing; insert into public.pingpong_admin_sessions (token_hash, admin_id, expires_at) select encode(extensions.digest('tok184', 'sha256'), 'hex'), id, now() + interval '1 hour' from public.pingpong_admins where name = '점검이용';`);
    const u = json(`public.pingpong_admin_commute_use('tok184', 7, false)`), d = u.days?.[0], c = u.courses?.[0];
    must(u.status === 'ok' && d.people === 3 && d.fresh === 3 && d.went === 2 && d.ran === 1 && d.ran3 === 1 && d.runs === 3 && d.back === null, '184: 날마다 숫자가 이상해요 ' + JSON.stringify(d));
    must(u.days.length === 3 && u.days[2].back === 1 && u.days[2].fresh === 1 && u.days[1].fresh === 0, '184: 또 온 사람이 이상해요 ' + JSON.stringify(u.days));
    must(c.runs === 3 && +c.mid === 20 && c.early === 1 && c.over60 === 1 && c.gone === 1, '184: 길마다 숫자가 이상해요 ' + JSON.stringify(c));
    const k = u.devices.find((x) => x.app === 'kakao'); must(k.fps === 25 && k.slow === 3 && +k.load === 4.2 && u.errors[0].msg.length === 240 && u.sources.some((x) => x.src === 'tikbtok' && x.ran3 === 1), '184: 기기·오류·들어온 길이 이상해요 ' + JSON.stringify(u.sources));
    must(json(`public.pingpong_admin_commute_use('tok184', 7, true)`).days[0].people === 1, '184: 시험 기록이 섞여요');
    let busy = 0; for (let i = 0; i < 45; i++) if (log(V(5), 'send').status === 'busy') busy++;
    must(busy === 5, '184: 마구 불러도 받아요 ' + busy);
    psql(DB, `delete from public.pingpong_admins where name = '점검이용'; delete from public.pingpong_commute_use;`);
  }
  { // 191 📦 쉿, 낚시 금지: 순서·시간·마릿수 확인 · 처음만 코인(모두 3000) · 칭호·모자 · 주문 3장과 값 (숫자는 rules.js와 같게)
    const R = await import(path.join(ROOT, 'src/games/stealth/rules.js')), s = json(`public.pingpong_signup('점검상자', '1234')`), t = `'${s.token}'`, id = psql(DB, `select id from public.pingpong_players where nick = '점검상자';`).trim();
    const k = (act, key = '', n = 0, star = 3) => json(`public.pingpong_stealth(${t}, '${act}', '${key}', ${n}, ${star})`), coins = () => +psql(DB, `select coins from public.pingpong_players where id = '${id}';`).trim(), c0 = coins();
    const back = () => psql(DB, `update public.pingpong_stealth set started_at = started_at - interval '90 seconds' where player_id = '${id}';`), needOf = (e) => (e.job === 'give' ? 0 : e.need || 1);
    must(json(`public.pingpong_stealth('', 'me', '', 0, 1)`).status === 'no_session' && k('fly').status === 'bad' && k('start', 'x').status === 'bad' && k('start', 's2').status === 'locked' && k('start', 'bread').status === 'locked', '191: 이상한 부름을 받아요');
    for (const f of ['select count(*) from public.pingpong_stealth', 'select public.pingpong__stealth_roll()', 'select * from public.pingpong__stealth_orders()']) { let shut = true; try { q(f + ';'); shut = false; } catch { /* 막힘 */ } must(shut, '191: 브라우저가 직접 읽어요: ' + f); }
    must(k('win', 's1', 1).status === 'bad' && k('start', 's1').run.length === 5 && k('win', 's1', 0).status === 'bad' && k('win', 's1', 6).status === 'bad' && k('win', 's1', 1, 4).status === 'bad' && k('win', 's1', 1).status === 'fast', '191: 마릿수·시간 확인이 이상해요');
    for (let n = 1; n <= 10; n++) { const e = R.EPISODES[n - 1]; k('start', 's' + n); back(); const r = k('win', 's' + n, needOf(e), n === 1 ? 2 : 3); must(r.status === 'ok' && r.got.coins === R.STORY_COINS[n - 1] && r.stars.length === n && r.got.title === (n % 5 ? null : 'stealth' + n) && (n === 10) === (r.got.item === 'head_stealth_box'), `191: ${n}편 보상이 이상해요 ` + JSON.stringify(r)); }
    must(coins() - c0 === 3000 && k('me').gold === false && k('me').fish.st_sunja === 1, '191: 이야기 코인 합이나 순자가 이상해요');
    k('start', 's1'); back(); const again = k('win', 's1', 1); must(again.got.coins === 0 && again.gold === true, '191: 다시 깨도 코인을 주거나 별이 안 올라요');
    const L = psql(DB, `select id || ' ' || tier || ' ' || pay || ' ' || need from public.pingpong__stealth_orders();`).trim().split('\n').sort().join(), W = Object.entries(R.ORDERS).map(([i, o]) => [i, o.tier, o.pay, needOf(o)].join(' ')).sort().join(); must(L === W, '191: 주문표가 rules.js와 달라요 ' + L);
    for (let i = 0; i < 12; i++) { const o = k('me').orders; must(o.length === 3 && o.every((x, j) => R.ORDERS[x].tier === j + 1), '191: 주문판이 이상해요 ' + o); const key = o[i % 3], O = R.ORDERS[key], run = k('start', key).run, n = needOf(O) ? Math.min(5, needOf(O) + (i % 4)) : 0, star = 1 + (i % 3); back(); const r = k('win', key, n, star), want = R.payOf(O, run.slice(0, n).map((x) => R.FISH[x].big || 0), star); must(r.got.coins === want && !r.orders.includes(key) && r.jobs === i + 1, `191: 자유 배송 코인이 이상해요 ${key} ${r.got.coins} ${want}`); }
    { // 196 다음 물고기는 낚아야만 바뀜: 다시 시작·작전 바꾸기로는 그대로, 낚은 자리만 새로, 너무 빨리 낚았다는 말은 안 믿음
      const go = (key, n = 0) => k('start', key, n).run.join(), tail = (r, n) => r.split(',').slice(n).join(), pend = () => psql(DB, `select pend from public.pingpong_stealth where player_id = '${id}';`).trim(), a = go('s1'); for (const x of ['s1', 's4', 's6', 's2', 's9', 's1']) { const r = go(x); must(x === 's2' ? r === '' : x === 's9' ? r === 'st_sunja' : r === a, '196: 다시 시작하면 물고기가 바뀌어요 ' + x); }
      must(go('s1', 5) === a, '196: 낚을 틈이 없었는데 새로 뽑아요'); let now = a, moved = 0; for (let i = 0; i < 12; i++) { back(); const r = go('s1', 2); must(tail(r, 2) === tail(now, 2), '196: 안 낚은 자리가 바뀌어요'); if (r !== now) moved++; now = r; } must(moved > 0, '196: 낚아도 안 바뀌어요');
      back(); must(k('win', 's1', 3).status === 'ok' && tail(go('s4'), 3) === tail(now, 3), '196: 가져간 뒤 안 낚은 자리가 바뀌어요'); const b4 = pend(); go('s9'); back(); must(k('win', 's9', 1).status === 'ok' && pend() === b4, '196: 순자를 데려오면 다른 물고기가 바뀌어요');
    }
    must(k('win', 's1', 0).status !== 'ok' && json(`public.pingpong_set_title(${t}, 'stealth10')`).status === 'ok', '191: 시작 안 하고 끝내거나 칭호를 못 달아요');
    psql(DB, `delete from public.pingpong_players where id = '${id}';`);
  }
  { // 183 🍞 김제빵을 이겨라: 손님 X · 순서대로 · 시작 안 하거나 너무 빠르면 X · 첫 통과만 코인 · 끝까지 = 1780코인 + 칭호 (단계 코인은 brain.js와 같게)
    const s = json(`public.pingpong_signup('점검제빵', '1234')`), t = `'${s.token}'`, id = psql(DB, `select id from public.pingpong_players where nick = '점검제빵';`).trim();
    const k = (act, n) => json(`public.pingpong_kimch(${t}, '${act}', ${n})`), coins = () => +psql(DB, `select coins from public.pingpong_players where id = '${id}';`).trim(), c0 = coins();
    const back = () => psql(DB, `update public.pingpong_kimch set started_at = started_at - interval '30 seconds' where player_id = '${id}';`);
    const want = [...fs.readFileSync(path.join(ROOT, 'src/games/kimch/brain.js'), 'utf8').matchAll(/n: (\d+), rank:.*?coins: (\d+)/g)].map((m) => +m[2]);
    must(want.length === 10 && json(`public.pingpong_kimch('', 'me', 0)`).status === 'no_session' && k('fly', 1).status === 'bad' && k('win', 11).status === 'bad' && k('lesson', 5).status === 'bad', '183: 이상한 부름을 받아요');
    let shut = true; try { q(`select count(*) from public.pingpong_kimch;`); shut = false; } catch { /* 막힘 */ }
    must(shut, '183: 브라우저가 표를 직접 읽어요');
    // 198 🌑 김제빵 차림: 9단계 전 = 못 삼 · 깬 단계 것만 · 코인만 · 값은 darkItems.js와 같게 · 뽑기에 안 나오고 신화 확률도 그대로
    const dark = [...fs.readFileSync(path.join(ROOT, 'src/games/kimch/darkItems.js'), 'utf8').matchAll(/id: '(kd_\w+)'.*?\.\.\.S(9|10)/g)].map((m) => [m[1], +m[2]]), cost = { 9: 500, 10: 1000 };
    const buyK = (item, pay = 'coins') => json(`public.pingpong_buy(${t}, '${item}', '${pay}')`), purseK = (n) => psql(DB, `update public.pingpong_players set coins = ${n}, free_pulls = 0 where id = '${id}';`), stageK = (n) => psql(DB, `insert into public.pingpong_kimch(player_id, stage) values ('${id}', ${n}) on conflict (player_id) do update set stage = ${n};`);
    must(dark.length === 8 && psql(DB, `select string_agg(item_id || stage || ':' || price, ',' order by item_id) from public.pingpong_kimch_items;`).trim() === dark.map(([i, n]) => `${i}${n}:${cost[n]}`).sort().join(), '198: 단계·값이 darkItems.js와 달라요');
    let shutK = true; try { q(`select count(*) from public.pingpong_kimch_items;`); shutK = false; } catch { /* 막힘 */ } must(shutK, '198: 브라우저가 표를 직접 읽어요');
    purseK(10000); must(dark.every(([i]) => buyK(i).status === 'locked') && json(`public.pingpong_shop(${t})`).kim === 0, '198: 못 깬 사람이 살 수 있어요');
    stageK(9); must(dark.every(([i, n]) => buyK(i, 'pieces').status === 'bad' && (n === 9 || buyK(i).status === 'locked')), '198: 9단계만 깼는데 10단계 것을 사거나 조각으로 사요');
    purseK(499); must(buyK('kd_dough').status === 'no_coins', '198: 코인이 모자란데 사져요'); purseK(10000);
    const b9 = buyK('kd_dough'); must(b9.status === 'ok' && b9.kim === 9 && b9.player.coins === 9500 && b9.owned.includes('kd_dough') && !b9.off.some((i) => /^kd_|npc_|boss_/.test(i)) && buyK('kd_dough').status === 'owned', '198: 9단계 것 사기가 이상해요 ' + JSON.stringify(b9).slice(0, 200));
    stageK(10); for (const [i] of dark) if (i !== 'kd_dough') must(buyK(i).status === 'ok', '198: 못 사요 ' + i);
    must(json(`public.pingpong_shop(${t})`).player.coins === 4000 && json(`public.pingpong_equip(${t}, 'acc', 'kd_plate')`).status === 'ok', '198: 여덟 개 값이 6,000이 아니거나 장착이 안 돼요');
    purseK(10000000); const pull = psql(DB, `select count(*) filter (where r->>'grade' = 'myth'), count(*) filter (where i.pool = 'earn') from generate_series(1, 40) s, lateral json_array_elements(public.pingpong_gacha(${t}, case when s > 0 then 'char' end, 10)->'results') r join public.pingpong_items i on i.id = r->>'item';`).trim().split('|');
    must(+pull[1] === 0, '198: 뽑기에서 획득 전용이 나와요');
    must(/m\.pool not in \('fish', 'earn'\)/.test(psql(DB, `select pg_get_functiondef('public.pingpong_gacha(text,text,int)'::regprocedure);`)), '198: 획득 전용 신화를 뽑기 신화로 세요');
    // 205·206 🔴 신화 탁구채 4개: 켜기 전엔 뽑기·구매에 없음 · 205를 다시 돌려도 안 꺼짐 · 값 10,000 · 장착
    {
      const P4 = ['katana', 'revolver', 'gauntlet', 'keytar'].map((x) => 'paddle_' + x), set4 = (v) => psql(DB, `update public.pingpong_items set on_sale = ${v} where cat = 'paddle' and grade = 'myth';`);
      const run = (f) => psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8')), on4 = () => +psql(DB, `select count(*) from public.pingpong_items where cat = 'paddle' and grade = 'myth' and pool = 'arena' and on_sale;`).trim();
      const mythP = () => +psql(DB, `select count(*) from generate_series(1, 300) s, lateral json_array_elements(public.pingpong_gacha(${t}, case when s > 0 then 'arena' end, 10)->'results') r where r->>'item' = any(array[${P4.map((x) => `'${x}'`).join()}]);`).trim();
      set4(false); run('205_myth_paddles.sql'); purseK(100000000);
      must(on4() === 0 && mythP() === 0 && buyK(P4[0]).status === 'bad' && P4.every((x) => json(`public.pingpong_shop(${t})`).off.includes(x)), '205: 켜기 전인데 신화 탁구채가 나오거나 사져요');
      run('206_myth_paddles_on.sql'); run('205_myth_paddles.sql');
      must(on4() === 4 && mythP() > 0, '206: 켰는데 신화 탁구채가 안 나와요');
      psql(DB, `delete from public.pingpong_inventory where player_id = '${id}' and item_id = '${P4[1]}';`); purseK(9999);
      must(buyK(P4[1]).status === 'no_coins', '206: 9,999코인으로 사져요'); purseK(10000);
      const b4 = buyK(P4[1]); must(b4.status === 'ok' && b4.player.coins === 0 && json(`public.pingpong_equip(${t}, 'paddle', '${P4[1]}')`).status === 'ok', '206: 10,000코인에 사거나 낄 수 없어요');
      json(`public.pingpong_equip(${t}, 'paddle', null)`);
    }
    // 207 🧩 시리즈 칭호: ★ 머리 + 몸 · ★★ + 악세사리 · ★★★ 아무거나 5개 모으기(4개는 안 됨). 화면 sets.js의 시리즈 표와 서버 표가 같은지도
    {
      const S = (await import(path.join(ROOT, 'src', 'sets.js'))), ach = () => { const r = json(`public.pingpong_achievements(${t})`); return new Set(r.got.map((g) => g.id)); };
      const have = (l) => psql(DB, `delete from public.pingpong_inventory where player_id = '${id}' and item_id = any(array[${S.SERIES.flatMap((x) => x.items).map((i) => `'${i}'`).join()}]); insert into public.pingpong_inventory(player_id, item_id) select '${id}', unnest(array[${l.map((i) => `'${i}'`).join()}]);`);
      psql(DB, `delete from public.pingpong_ach_got where player_id = '${id}' and ach_id ~ 'series|chef';`);
      for (const x of S.SERIES) {
        const st = S.SETS.find((q) => q.id === x.set), wear = (i) => must(json(`public.pingpong_equip(${t}, '${i.split('_')[0]}', '${i}')`).status === 'ok', '207: 못 입어요 ' + i);
        have(x.items.slice(0, 4)); must(!ach().has('done_series_' + x.k), `207: ${x.k} 4개로 시리즈 완성이 됐어요`);
        have(x.items.slice(-5)); let g = ach(); must(g.has('done_series_' + x.k), `207: ${x.k} 5개인데 시리즈 완성이 안 돼요`);
        must(!g.has('set_' + x.set), `207: ${x.k} 안 입었는데 세트 칭호가 나와요`);
        have(x.items); wear(st.head); wear(st.body); g = ach(); must(g.has('set_' + x.set) && !g.has('setfull_' + x.set), `207: ${x.k} ★이 이상해요`);
        wear(st.third); must(ach().has('setfull_' + x.set), `207: ${x.k} ★★이 안 나와요`);
        for (const c of ['head', 'body', st.third.split('_')[0]]) json(`public.pingpong_equip(${t}, '${c}', null)`);
      }
      must(json(`public.pingpong_set_title(${t}, 'done_series_winter')`).status === 'ok', '207: ★★★ 칭호를 못 달아요');
    }
    // 204 🔴 신화는 자기 통에서만: 탁구 = 스매시 · 캐릭터 = 감정표현·몸·머리·악세사리 (둘 다 실제로 나올 만큼 뽑아 봄 — s를 안 쓰면 DB가 한 번만 부름)
    for (const [pool, want] of [['char', 'acc|body|emote|head'], ['arena', 'paddle|smash']]) {
      purseK(100000000); const on = psql(DB, `update public.pingpong_items set on_sale = true where grade = 'myth' and cat in ('smash', 'emote') and not on_sale returning id;`).split('\n').map((x) => x.trim()).filter((x) => /^(smash|emote)_/.test(x));
      const got = psql(DB, `select i.cat || ':' || i.pool, count(*) from generate_series(1, 300) s, lateral json_array_elements(public.pingpong_gacha(${t}, case when s > 0 then '${pool}' end, 10)->'results') r join public.pingpong_items i on i.id = r->>'item' where i.grade = 'myth' group by 1;`).trim();
      if (on.length) psql(DB, `update public.pingpong_items set on_sale = false where id in (${on.map((x) => `'${x}'`).join()});`);
      must(got && got.split('\n').every((x) => new RegExp(`^(${want}):${pool}\\|\\d+$`).test(x.trim())), `204: ${pool} 통의 신화가 ${want}만이 아니에요 → ${got || '하나도 안 나옴'}`);
    }
    must(psql(DB, `select count(*) from public.pingpong_items where pool = 'earn' and (on_sale or public.pingpong__item_lock(id) is null);`).trim() === '0', '198: 관리자가 획득 전용을 판매로 켤 수 있어요');
    must(psql(DB, `select string_agg(id, ',' order by id) from public.pingpong_items where grade = 'legend' and id ~ '^(head|body)_npc_';`).trim() === ['body', 'head'].flatMap((c) => ['baker', 'butler', 'snowkid', 'star'].map((n) => `${c}_npc_${n}`)).join(), '199: 전설 단골 옷이 네 사람 것이 아니에요');
    psql(DB, `update public.pingpong_players set coins = ${c0} where id = '${id}'; delete from public.pingpong_kimch where player_id = '${id}';`);
    must(k('start', 2).status === 'locked' && k('win', 1).status === 'not_started' && k('start', 1).status === 'ok' && k('win', 1).status === 'fast' && k('win', 2).status === 'locked', '183: 순서·시간 확인이 이상해요');
    for (let n = 1; n <= 10; n++) { k('start', n); back(); const r = k('win', n); must(r.status === 'ok' && r.got.coins === want[n - 1] && r.stage === n && (n === 10) === (r.got.title === 'kim_door'), `183: ${n}단계 보상이 이상해요 ` + JSON.stringify(r.got)); }
    k('start', 10); back(); const again = k('win', 10); must(again.status === 'ok' && again.got.coins === 0 && !again.got.title, '183: 다시 깨도 코인을 줘요');
    for (let i = 1; i <= 4; i++) must(k('lesson', i).got.coins === 20 && k('lesson', i).got.coins === 0, '183: 수업 코인이 이상해요');
    must(coins() - c0 === 1780 && k('me', 0).lessons === 15 && json(`public.pingpong_set_title(${t}, 'kim_door')`).status === 'ok', '183: 다 더한 코인이나 칭호가 이상해요');
    psql(DB, `delete from public.pingpong_players where id = '${id}';`);
  }
  // 165 🎣 낚시 아이템 해금 → 구매: 조건 전엔 locked · 마릿수(잡동사니 빼고)·Perfect 연속(등급마다 자름)·업적·3막 귀항 · 뽑기에 안 나옴
  {
    const S = json(`public.pingpong_signup('점검낚시템', '1234')`), t = `'${S.token}'`;
    const id = psql(DB, `select id from public.pingpong_players where nick = '점검낚시템';`).trim();
    const set = (sql) => psql(DB, `update public.pingpong_players set ${sql} where id = '${id}';`);
    const buy = (item, pay = 'coins') => json(`public.pingpong_buy(${t}, '${item}', '${pay}')`), gear = () => json(`public.pingpong_shop(${t})`).gear;
    const cast = (kind, item, grade) => set(`fish_cast = jsonb_build_object('id', 'c165', 'kind', '${kind}', 'item', '${item}', 'grade', '${grade}', 'cm', 30.0, 's', 30.0, 'at', extract(epoch from clock_timestamp()) - 40)`);
    const fin = (combo, ok = true) => json(`public.pingpong_fish_finish_c(${t}, 'c165', ${ok}, true, 1, ${combo})`);
    set(`coins = 100000, pieces = 5000, free_pulls = 0`);
    for (const f of ['pingpong__gear_prog(gen_random_uuid())', `pingpong__gear_open(gen_random_uuid(), 'rod_guitar')`, `pingpong_gear_unlock`]) {
      let blocked = true; try { q(f.includes('(') ? `select public.${f};` : `select count(*) from public.${f};`); blocked = false; } catch { /* 막힘 */ }
      must(blocked, '165: 브라우저가 직접 불러요: ' + f);
    }
    must(psql(DB, `select count(*) from public.pingpong_items i join public.pingpong_gear_unlock u on u.item_id = i.id where i.pool = 'fish' and i.on_sale;`).trim() === '18', '165: 낚시 아이템이 18개가 아니에요');
    must(psql(DB, `select count(*) from public.pingpong_gear_unlock u where kind = 'ach' and not exists (select 1 from public.pingpong_ach a where a.id = u.ach_id);`).trim() === '0', '165: 없는 업적으로 해금돼요');
    const g0 = gear();
    must(g0 && g0.fish === 0 && g0.combo === 0 && g0.home3 === 0 && g0.ach.length === 0, '165: 새 사람의 진행이 0이 아니에요: ' + JSON.stringify(g0));
    const all = psql(DB, `select item_id from public.pingpong_gear_unlock order by 1;`).split('\n').filter(Boolean);
    const early = all.filter((x) => buy(x).status !== 'locked' || buy(x, 'pieces').status !== 'locked');
    must(!early.length && json(`public.pingpong_me(${t})`).player.coins === 100000, '165: 해금 전인데 사져요: ' + early);
    must(json(`public.pingpong_equip(${t}, 'rod', 'rod_guitar')`).status === 'not_owned', '165: 안 산 낚싯대를 장착해요');
    // 마릿수: 29마리 + 잡동사니 → 아직 · 30마리째에 당근 · 연속 기록은 큰 것만 남고 등급에서 자름
    psql(DB, `insert into public.pingpong_fish_dex(player_id, fish_id, n, best) values ('${id}', 'mackerel', 29, 30);`);
    cast('junk', 'boot', 'common'); const j = fin(99);
    must(j.status === 'ok' && j.gear.fish === 29 && j.gear.combo === 0 && buy('bob_carrot').status === 'locked', '165: 잡동사니를 세요: ' + JSON.stringify(j).slice(0, 400));
    cast('fish', 'mackerel', 'common'); const c1 = fin(14);
    must(c1.status === 'ok' && c1.gear.fish === 30 && c1.gear.combo === 14 && buy('rod_guitar').status === 'locked', '165: 마릿수·연속 기록이 이상해요: ' + JSON.stringify(c1).slice(0, 400));
    const b1 = buy('bob_carrot');
    must(b1.status === 'ok' && buy('bob_carrot').status === 'owned' && gear().fish === 30, '165: 해금했는데 못 사요: ' + JSON.stringify(b1).slice(0, 200));
    cast('fish', 'mackerel', 'common'); must(fin(500).gear.combo === 15, '165: 일반 물고기 연속이 15에서 안 잘려요');
    cast('fish', 'mackerel', 'common'); must(fin(3).gear.combo === 15 && buy('rod_guitar').status === 'locked', '165: 낮은 기록이 최고 기록을 덮거나, 15연속인데 일렉기타가 열려요');
    cast('fish', 'seabream', 'rare'); must(fin(24).gear.combo === 24 && buy('rod_guitar').status === 'locked', '165: 24연속인데 일렉기타가 열려요');
    cast('fish', 'seabream', 'rare'); must(fin(25).gear.combo === 25, '165: 희귀 물고기 25연속이 안 적혀요');
    const b2 = buy('rod_guitar', 'pieces');
    must(b2.status === 'ok' && b2.player.pieces === 4500, '165: 일렉기타 조각 값이 500이 아니에요: ' + JSON.stringify(b2).slice(0, 200));
    must(json(`public.pingpong_equip(${t}, 'rod', 'rod_guitar')`).status === 'ok' && json(`public.pingpong_equip(${t}, 'bob', 'bob_carrot')`).status === 'ok', '165: 산 낚시 아이템을 못 장착해요');
    const eq = json(`public.pingpong_me(${t})`).player.equip;
    must(eq.rod === 'rod_guitar' && eq.bob === 'bob_carrot', '165: 장착이 저장 안 돼요: ' + JSON.stringify(eq));
    // 업적 · 3막 귀항 5번 (4번이면 아직, 안 돌아온 배는 안 셈)
    psql(DB, `insert into public.pingpong_ach_got(player_id, ach_id) values ('${id}', 'fish_legend') on conflict do nothing;`);
    must(gear().ach.join() === 'fish_legend' && buy('bob_octo').status === 'ok' && buy('rod_coral').status === 'locked', '165: 업적 해금이 이상해요');
    const boat = (home) => psql(DB, `with v as (insert into public.pingpong_bf_voyages(id) values (gen_random_uuid()) returning id) insert into public.pingpong_bf_catches(voyage_id, player_id, act, cm, home_at) select id, '${id}', 3, 9000, ${home ? 'now()' : 'null'} from v;`);
    for (let i = 0; i < 4; i++) boat(true); boat(false);
    must(gear().home3 === 4 && buy('rod_whale').status === 'locked', '165: 3막 귀항 4번인데 핑퐁 고래가 열려요: ' + JSON.stringify(gear()));
    boat(true); const b3 = buy('rod_whale');
    must(b3.status === 'ok', '165: 3막 귀항 5번인데 핑퐁 고래를 못 사요: ' + JSON.stringify(b3).slice(0, 200));
    // 뽑기: 낚시 통은 없음 · 낚시 신화는 안 나옴 · 낚시 신화를 가져도 신화 확률 2% 그대로(131의 0.5%는 다른 신화만)
    must(json(`public.pingpong_gacha(${t}, 'fish', 1)`).status === 'bad', '165: 낚시 뽑기가 돼요');
    set(`coins = 1000000`);
    const n = +psql(DB, `select count(*) from generate_series(1, 200) s, lateral json_array_elements(public.pingpong_gacha(${t}, 'char', 10)->'results') r where r->>'item' in (select id from public.pingpong_items where pool = 'fish') or r->>'id' in (select id from public.pingpong_items where pool = 'fish');`);
    must(n === 0, '165: 뽑기에서 낚시 아이템이 나와요');
    psql(DB, `delete from public.pingpong_players where id = '${id}';`);
  }
  // 166 📮 건의·버그 제보: 보내기 규칙(종류·길이·같은 글·하루 10개·큰 기기 정보 버림) · 표 잠금 · 관리자 목록·처리·기록 · 계정 지우면 같이 지움
  {
    psql(DB, `select public.pingpong__admin_set('점검관리3', 'check-admin-pass-9012');`);
    const at = `'${json(`public.pingpong_admin_login('점검관리3', 'check-admin-pass-9012')`).token}'`;
    const A = json(`public.pingpong_signup('제보하는이', '1234')`), ta = `'${A.token}'`;
    must(A.status === 'ok', '166: 점검용 가입 실패');
    const send = (kind, text, info = 'null', t = ta) => json(`public.pingpong_feedback(${t}, '${kind}', '${text}', ${info})`).status;
    must(send('bug', '안녕하세요', 'null', `'nope'`) === 'no_session' && send('hack', '안녕하세요') === 'bad' && send('bug', ' 가 ') === 'bad' && send('bug', '가'.repeat(501)) === 'bad', '166: 이상한 제보가 통과했어요');
    must(send('bug', ' 공이 사라져요 ', `'{"ua":"점검","errors":[{"msg":"x"}]}'::jsonb`) === 'ok' && send('idea', '공이 사라져요') === 'already', '166: 보내기·같은 글 막기 실패');
    must(send('idea', '가'.repeat(500), `jsonb_build_object('ua', repeat('x', 9000))`) === 'ok' && send('etc', '배열 정보', `'[1]'::jsonb`) === 'ok', '166: 500자·큰 정보 제보 실패');
    for (let i = 0; i < 7; i++) must(send('etc', `제보 ${i}`) === 'ok', '166: 하루 10개 안인데 막혀요');
    must(send('etc', '열한 번째') === 'too_many', '166: 하루 10개 넘게 보내져요');
    let noRead = true;
    try { q(`select count(*) from public.pingpong_feedbacks;`); noRead = false; } catch { /* 막힘 */ }
    must(noRead, '166: 브라우저가 제보 표를 직접 읽어요');
    const list = (open = true) => json(`public.pingpong_admin_feedbacks(${at}, ${open}, 200)`), L = list();
    const bug = L.rows.find((r) => r.kind === 'bug');
    must(L.status === 'ok' && L.open === 10 && L.rows.length === 10 && +L.rows[0].id > +L.rows[9].id && bug.from === '제보하는이' && bug.text === '공이 사라져요' && bug.info.errors[0].msg === 'x'
      && L.rows.filter((r) => r.info).length === 1, '166: 제보 목록이 이상해요 ' + JSON.stringify(L).slice(0, 300));
    must(json(`public.pingpong_admin_feedbacks(${ta}, true, 50)`).status === 'no_admin' && json(`public.pingpong_admin_feedback_done(${ta}, ${bug.id}, '점검')`).status === 'no_admin', '166: 관리자가 아닌데 됐어요');
    const done = (id, why) => json(`public.pingpong_admin_feedback_done(${at}, ${id}, '${why}')`).status;
    must(done(bug.id, 'x') === 'need_reason' && done(999999999, '점검') === 'not_found' && done(bug.id, '고쳤어요') === 'ok' && done(bug.id, '고쳤어요') === 'already', '166: 처리 실패');
    must(!list().rows.some((r) => r.id === bug.id) && list(false).rows.some((r) => r.id === bug.id && r.status === 'done' && r.note === '고쳤어요'), '166: 처리한 뒤 목록이 이상해요');
    must(json(`public.pingpong_admin_log(${at}, 5)`).rows.some((r) => r.action === 'feedback_done' && r.target === '제보하는이'), '166: 변경 기록이 없어요');
    psql(DB, `delete from public.pingpong_players where id = '${A.player.id}';`);
    must(list(false).rows.length === 0, '166: 계정을 지웠는데 제보가 남아요');
    json(`public.pingpong_admin_logout(${at})`);
  }
  { // 167 🏛️ 역사관 숫자: 결과가 난 경기만 · 잡동사니 빼고 · 손님(토큰 없음)도 읽기
    const c0 = json('public.pingpong_museum_counts()'); must(c0.status === 'ok' && Number.isInteger(c0.games) && Number.isInteger(c0.fish), '167: 숫자가 이상해요 ' + JSON.stringify(c0));
    const A = json(`public.pingpong_signup('역사관점검', '1234')`), id = `'${A.player.id}'`;
    psql(DB, `insert into public.pingpong_matches(id, mode, winner) values ('00000000-0000-4000-8000-000000000167', '1v1', 0), ('00000000-0000-4000-8000-000000000168', '1v1', null);
      insert into public.pingpong_fish_dex(player_id, fish_id, n) values (${id}, 'mackerel', 5), (${id}, 'can', 3);`);
    const c1 = json('public.pingpong_museum_counts()'); must(c1.games === c0.games + 1 && c1.fish === c0.fish + 5, '167: 세는 규칙이 틀려요 ' + JSON.stringify([c0, c1]));
    psql(DB, `delete from public.pingpong_matches where id in ('00000000-0000-4000-8000-000000000167', '00000000-0000-4000-8000-000000000168'); delete from public.pingpong_players where id = ${id};`);
  }
  { // 177 🚗 손님의 방금 한 판: 서버가 잰 초까지만 · 가입하면 한 번만 · 30분 안 · 표 잠금은 E-05가 봄
    const G = (f, args) => json(`public.pingpong_commute_guest_${f}(${args})`), st = (m = 'normal', c = 'morning') => G('start', `'${c}', '${m}'`).run;
    const back = (r, col, sec) => psql(DB, `update public.pingpong_commute_guest_runs set ${col} = now() - interval '${sec} seconds' where id = '${r}';`);
    must(G('start', "'gaiden', 'endless'").status === 'bad' && G('start', "'morning', 'x'").status === 'bad' && G('start', 'null, null').status === 'bad', '177: 이상한 손님 판이 시작돼요');
    const r1 = st(); must(G('finish', `'${r1}', 50`).secs <= 3, '177: 흐른 시간보다 긴 손님 기록이 통과했어요');
    const r2 = st(); back(r2, 'started_at', 45); must(G('finish', `'${r2}', 42.37`).secs === 42.3 && G('finish', `'${r2}', 59`).secs === 42.3, '177: 손님 판 끝이 이상해요');
    const A = json(`public.pingpong_signup('손님점검', '1234')`), t = `'${A.token}'`, r0 = st();
    must(G('claim', `'nope', '${r2}'`).status === 'no_session' && G('claim', `${t}, '${r0}'`).status === 'none', '177: 안 끝난 판·로그인 없이 올라가요');
    back(r1, 'finished_at', 1900); must(G('claim', `${t}, '${r1}'`).status === 'none', '177: 30분 지난 판이 올라가요');
    const c = G('claim', `${t}, '${r2}'`); must(c.status === 'ok' && c.secs === 42.3 && c.coins > 0 && c.top_new === true && c.save.best.morning === 42.3, '177: 손님 판 올리기 실패 ' + JSON.stringify(c).slice(0, 300));
    must(json(`public.pingpong_commute_board(${t}, 'morning')`).me_top.secs === 42.3, '177: 랭킹에 안 보여요');
    const r3 = st('endless'); back(r3, 'started_at', 90); G('finish', `'${r3}', 80`); must(G('claim', `${t}, '${r3}'`).status === 'used', '177: 한 계정에 두 번 올라가요');
    const B = json(`public.pingpong_signup('손님점검둘', '1234')`); must(G('claim', `'${B.token}', '${r2}'`).status === 'none', '177: 남이 올린 판을 또 올려요');
    const e = G('claim', `'${B.token}', '${r3}'`); must(e.first_clear === true && e.rec === true, '177: 60초 넘긴 손님 판 ' + JSON.stringify(e).slice(0, 300));
    psql(DB, `delete from public.pingpong_players where id in ('${A.player.id}', '${B.player.id}'); delete from public.pingpong_commute_guest_runs;`);
  }
  { // 179 🚗 유령 차 1대1: 내가 끝낸 판만 · 초·길·차·이름은 서버 것 · 같은 판은 같은 번호 · 손님 판 · 계정 지우면 같이
    const S = (t, run, trail = '1R2sJ3fD2sX5k', seed = 7, name = '손님친구') => json(`public.pingpong_commute_ghost_save(${t}, '${run}', ${seed}, '${trail}', '${name}')`), get = (c) => json(`public.pingpong_commute_ghost_get('${c}')`);
    const A = json(`public.pingpong_signup('유령점검', '1234')`), B = json(`public.pingpong_signup('유령점검둘', '1234')`), t = `'${A.token}'`;
    const run = json(`public.pingpong_commute_start(${t}, 'evening', 'endless', 'roadster', null)`).run;
    must(S(t, run).status === 'none', '179: 안 끝난 판이 도전장이 돼요');
    psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '40 seconds' where id = '${run}';`); json(`public.pingpong_commute_finish(${t}, '${run}', 33.3, '{}'::jsonb)`);
    must(S(`'${B.token}'`, run).status === 'none' && S('null', run).status === 'none', '179: 남의 판을 보낼 수 있어요');
    must(['', '0X1', '1R2', '1R2sX1;', '1' + 'R1'.repeat(6001) + 'X1'].every((x) => S(t, run, x).status === 'bad') && S(t, run, '1X1', -1).status === 'bad', '179: 이상한 자취가 통과했어요');
    const c = S(t, run), g = get(c.code); must(c.status === 'ok' && /^[0-9A-Za-z]{10}$/.test(c.code) && S(t, run).code === c.code, '179: 저장 실패 ' + JSON.stringify(c));
    must(g.name === '유령점검' && g.course === 'evening' && g.car === 'roadster' && g.secs === 33.3 && g.seed === 7 && g.trail === '1R2sJ3fD2sX5k' && !('player_id' in g), '179: 열기 ' + JSON.stringify(g));
    must(get('없는번호').status === 'none' && json('public.pingpong_commute_ghost_get(null)').status === 'none', '179: 없는 번호');
    const gr = json(`public.pingpong_commute_guest_start('morning', 'endless')`).run; psql(DB, `update public.pingpong_commute_guest_runs set started_at = now() - interval '20 seconds' where id = '${gr}';`); json(`public.pingpong_commute_guest_finish('${gr}', 12.5)`);
    const gc = S('null', gr); must(get(gc.code).name === '손님친구' && get(gc.code).secs === 12.5, '179: 손님 도전장 ' + JSON.stringify(gc));
    psql(DB, `delete from public.pingpong_players where id in ('${A.player.id}', '${B.player.id}'); delete from public.pingpong_commute_guest_runs;`);
    must(get(c.code).status === 'none', '179: 계정을 지워도 도전장이 남아요');
    psql(DB, 'delete from public.pingpong_commute_ghosts;');
  }
  { // 180 🚗 순위 하나로·이번 주·차 정가: 60초 전후가 한 표에 · 닉네임으로 저절로 · 이번 주는 따로 · 정가로만 삼 · 표 잠금
    psql(DB, `delete from public.pingpong_config where key = 'cm_since';`);
    const P = ['순위하나', '순위둘', '순위셋'].map((n) => json(`public.pingpong_signup('${n}', '1234')`)), T = P.map((a) => `'${a.token}'`), I = P.map((a) => `'${a.player.id}'`);
    const run = (i, secs, c = 'night') => { const r = json(`public.pingpong_commute_start(${T[i]}, '${c}', 'endless', 'roadster', null)`).run; psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '${Math.ceil(secs) + 5} seconds' where id = '${r}';`); return json(`public.pingpong_commute_finish(${T[i]}, '${r}', ${secs}, '{}'::jsonb)`); };
    const rank = (t, wk, c = 'night') => json(`public.pingpong_commute_rank(${t}, '${c}', ${wk})`), mine = (r) => r.rows.filter((x) => P.some((p) => p.player.nick === x.name)).map((x) => [x.name, x.secs]);
    must(run(0, 41.2).save.best.night === 41.2 && run(1, 88.8).rec === true && run(2, 63).first_clear === true && run(0, 30).save.best.night === 41.2, '180: 판 끝이 이상해요');
    const all = rank(T[0], false), wk = rank(T[0], true);
    must(JSON.stringify(mine(all)) === JSON.stringify([['순위둘', 88.8], ['순위셋', 63], ['순위하나', 41.2]]) && JSON.stringify(mine(wk)) === JSON.stringify(mine(all)), '180: 순위가 한 표로 안 보여요 ' + JSON.stringify([mine(all), mine(wk)]));
    must(wk.me.secs === 41.2 && wk.me.up.secs > 41.2 && wk.secs.length === wk.total - 1 && wk.rows.find((x) => x.me).name === '순위하나' && !JSON.stringify(wk).includes(P[1].player.id), '180: 내 자리 ' + JSON.stringify(wk).slice(0, 300));
    must(rank('null', true).me === null && rank('null', false).status === 'ok' && rank(T[0], true, 'x').status === 'bad', '180: 손님 보기·이상한 길');
    psql(DB, `update public.pingpong_commute_week set week = week - 7 where player_id in (${I.join(',')});`);
    must(mine(rank(T[0], true)).length === 0 && mine(rank(T[0], false)).length === 3 && json(`public.pingpong_my_ranks(${T[1]})`).cm.rank >= 1, '180: 지난주 기록이 이번 주에 보여요');
    run(0, 20); const mr = json(`public.pingpong_my_ranks(${T[0]})`); must(mine(rank(T[0], true))[0][1] === 20 && mine(rank(T[0], false))[2][1] === 41.2 && mr.cm.week === false && mr.cm.course === 'night' && mr.commute.kind === 'top', '180: 새 주 첫 기록 ' + JSON.stringify(mr));
    const F = SQL_FILES.find((f) => f.includes('180_')); psql(DB, `delete from public.pingpong_commute_fame where player_id = ${I[2]}; delete from public.pingpong_commute_top where player_id = ${I[0]}; delete from public.pingpong_commute_week where player_id in (${I.join(',')});`);
    psql(DB, fs.readFileSync(path.isAbsolute(F) ? F : path.join(ROOT, 'supabase', path.basename(F)), 'utf8'));
    psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', '181_commute_check.sql'), 'utf8')); // 180을 다시 돌리면 판 끝 함수가 180 것으로 돌아가서 181도
    must(JSON.stringify(mine(rank(T[0], false))) === JSON.stringify(mine(all)) && JSON.stringify(mine(rank(T[0], true))) === JSON.stringify(mine(all)), '180: 옛 판으로 채우기가 이상해요');
    const buy = (car, t = T[0]) => json(`public.pingpong_commute_buy_car(${t}, '${car}')`), coins = (n) => psql(DB, `update public.pingpong_players set coins = ${n} where id = ${I[0]};`);
    must(buy('suv', "'nope'").status === 'no_session' && buy('sleigh').status === 'bad' && buy('roadster').status === 'bad' && buy('x').status === 'bad', '180: 안 파는 차가 사져요');
    for (const [car, pr] of [['suv', 300], ['light', 350], ['drift', 400], ['time', 500]]) {
      coins(pr - 1); const no = buy(car); must(no.status === 'coins' && no.price === pr && no.player.coins === pr - 1, `180: ${car} 코인이 모자란데 사져요`);
      coins(pr); const ok = buy(car); must(ok.status === 'ok' && ok.save.cars.includes(car) && (car === 'time' ? ok.ach.some((x) => x.id === 'cm_cars') : ok.player.coins === 0), `180: ${car} 사기 ` + JSON.stringify(ok).slice(0, 300));
      coins(1000); const ow = buy(car); must(ow.status === 'owned' && ow.player.coins === 1000, `180: ${car} 두 번 사져요`);
    }
    for (const x of ['select 1 from public.pingpong_commute_week', "select * from public.pingpong__cm_ranks('night', true)"]) { let ok = false; try { q(x + ';'); ok = true; } catch { /* 막힘 */ } must(!ok, '180: 브라우저가 직접 돼요: ' + x); }
    psql(DB, `delete from public.pingpong_players where id in (${I.join(',')});`); must(mine(rank('null', true)).length === 0, '180: 계정을 지웠는데 순위가 남아요');
  }
  { // 181 🚗 이상한 기록 보류: 진짜 게임 코드로 달린 로봇의 자취는 모두 통과, 꾸민 자취는 이유대로 걸림 · 통과/지우기 · 엄격 스위치 · 잠금
    const play = require('./cm-trail.cjs'), G = [];
    for (const course of ['morning', 'evening', 'night']) for (const car of ['roadster', 'suv', 'light', 'drift', 'time']) for (const [seed, dt] of [[7, 1 / 60], [123456789, 1 / 30], [2147483646, 1 / 12], [99, 1 / 120]]) G.push(play({ course, car, seed, dt }));
    G.push(play({ seed: 4242, car: 'light', max: 400 }));
    const doubt = (list) => JSON.parse(psql(DB, `select json_agg(public.pingpong__cm_doubt(x->>'course', x->>'car', (x->>'secs')::numeric, x) order by n) from jsonb_array_elements('${JSON.stringify(list)}'::jsonb) with ordinality t(x, n);`));
    const bad = doubt(G).map((w, i) => w && [w, G[i].course, G[i].car, G[i].seed, G[i].secs]).filter(Boolean);
    must(!bad.length && G.filter((r) => r.secs >= 60).length >= 8, '181: 제대로 달린 판이 보류돼요 ' + JSON.stringify(bad));
    const L = G.filter((r) => r.secs >= 60), ghost = doubt(L.map((r) => ({ ...r, seed: r.seed - 1 }))).filter((w) => w !== 'hits').length;
    must(ghost === 0, `181: 다른 길 번호로 바꿔도 ${ghost}/${L.length}판이 통과돼요`);
    const r0 = L.find((r) => r.car === 'roadster'), fake = (o) => doubt([{ ...r0, ...o }])[0], wig = (n) => '2' + 'R64L64'.repeat(n) + 'X64';
    const F = [[{ secs: 500 }, 'time'], [{ trail: '2X1jk' }, 'time'], [{ trail: '2Xk00', secs: 100 }, 'still'], [{ trail: wig(23), secs: 99 }, 'hits'], [{ trail: '2LLX5' }, 'bad_trail'], [{ trail: '2L1L1L1X5' }, 'bad_trail'], [{ seed: 'x' }, 'bad_trail'],
      [{ trail: '2J5Dk0X5', secs: 1 }, 'skill'], [{ trail: '2S5X5', secs: 1 }, 'skill'], [{ car: 'time', trail: '2J5D5X5', secs: 1 }, 'skill'], [{ trail: null, secs: 179.9 }, null], [{ trail: null, secs: 180 }, 'no_trail'],
      [{ trail: null, secs: 900, course: 'gaiden' }, null], [{ trail: '3L5Q9X5', secs: 900 }, null], [{ course: 'gaiden', secs: 600, trail: '2' + 'R64L64'.repeat(150) + 'X64' }, null]];
    const miss = F.map(([o, w]) => [o, fake(o), w]).filter((x) => x[1] !== x[2]); must(!miss.length, '181: 꾸민 자취가 안 걸려요 ' + JSON.stringify([r0.secs, miss]).slice(0, 700));
    const A = json(`public.pingpong_signup('보류점검', '1234')`), t = `'${A.token}'`, id = `'${A.player.id}'`;
    psql(DB, `insert into public.pingpong_admins (name, pass_hash) values ('보류관리', extensions.crypt('held-admin-pass-1', extensions.gen_salt('bf', 4))) on conflict do nothing;`);
    const adm = `'${json(`public.pingpong_admin_login('보류관리', 'held-admin-pass-1')`).token}'`, look = (c = 'null', w = 'true') => json(`public.pingpong_admin_commute(${adm}, ${c}, ${w})`);
    const run = (secs, st = {}, c = 'morning') => { const r = json(`public.pingpong_commute_start(${t}, '${c}', 'endless', 'roadster', null)`).run; psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '${Math.ceil(secs) + 5} seconds' where id = '${r}';`); return json(`public.pingpong_commute_finish(${t}, '${r}', ${secs}, '${JSON.stringify(st)}'::jsonb)`); };
    const board = (w = true) => { const m = json(`public.pingpong_commute_rank(${t}, 'morning', ${w})`).me; return m && m.secs; };
    const ok = run(r0.secs, { seed: r0.seed, trail: r0.trail, j: 1 }), had = ok.player.coins; must(ok.status === 'ok' && ok.coins > 0 && ok.rec && board() === r0.secs, '181: 멀쩡한 판이 안 올라가요 ' + JSON.stringify(ok).slice(0, 300));
    const h = run(900); must(h.status === 'held' && h.coins === 0 && h.player.coins === had && h.save.eb.morning === r0.secs && board() === r0.secs && board(false) === r0.secs, '181: 보류한 판이 순위·코인에 들어가요 ' + JSON.stringify(h).slice(0, 300));
    must(json(`public.pingpong_admin_commute('nope', 'morning', true)`).status === 'no_admin' && json(`public.pingpong_admin_commute_held('nope', 1, true, '이유')`).status === 'no_admin' && json(`public.pingpong_admin_commute_drop('nope', ${id}, 'morning', 1, '이유')`).status === 'no_admin' && json(`public.pingpong_admin_commute_strict('nope', true, '이유')`).status === 'no_admin', '181: 관리자가 아닌데 돼요');
    const q1 = look("'morning'"), one = q1.held.find((x) => x.nick === '보류점검'); must(one.why === 'no_trail' && one.secs === 900 && one.status === 'open' && q1.strict === false && q1.rows.some((x) => x.name === '보류점검' && x.secs === r0.secs), '181: 보류 목록 ' + JSON.stringify(q1).slice(0, 400));
    const judge = (n, p, why = '점검') => json(`public.pingpong_admin_commute_held(${adm}, ${n}, ${p}, '${why}')`);
    must(judge(one.id, true, '').status === 'need_reason' && judge(-1, true).status === 'not_found', '181: 이유 없이 돼요');
    const p1 = judge(one.id, true); must(p1.status === 'ok' && p1.coins === 720 && judge(one.id, false).status === 'already' && board() === 900 && json(`public.pingpong_commute_me(${t})`).player.coins >= had + 720, '181: 통과 ' + JSON.stringify([p1, board()]));
    const h2 = run(1000), two = look().held.find((x) => x.secs === 1000); must(h2.status === 'held' && judge(two.id, false).status === 'ok' && board() === 900, '181: 지우기');
    const drop = (secs) => json(`public.pingpong_admin_commute_drop(${adm}, ${id}, 'morning', ${secs}, '점검')`), d = drop(900), me = json(`public.pingpong_commute_me(${t})`).save;
    must(d.status === 'ok' && d.left === r0.secs && board() === r0.secs && board(false) === r0.secs && me.eb.morning === r0.secs && drop(900).status === 'already', '181: 올라간 기록 지우기 ' + JSON.stringify([d, me]));
    run(20.5); drop(r0.secs); const m2 = json(`public.pingpong_commute_me(${t})`).save; must(board() === 20.5 && board(false) === 20.5 && m2.best.morning === 20.5 && !m2.eb.morning, '181: 60초 넘은 기록을 지우면 남은 기록이 ' + JSON.stringify(m2)); drop(1); must(board() === null && board(false) === null, '181: 다 지웠는데 남아요');
    must(json(`public.pingpong_admin_commute_strict(${adm}, true, '점검')`).status === 'ok' && run(61).status === 'held' && fake({ trail: '3L5X5', secs: 60 }) === 'new_ver' && fake({ trail: null, secs: 60, course: 'gaiden' }) === 'no_trail' && run(59).status === 'ok' && json(`public.pingpong_admin_commute_strict(${adm}, false, '점검')`).status === 'ok' && run(61).status === 'ok', '181: 엄격 스위치');
    const gs = (sec, seed, trail) => { const r = json(`public.pingpong_commute_guest_start('morning', 'endless')`).run; psql(DB, `update public.pingpong_commute_guest_runs set started_at = now() - interval '900 seconds' where id = '${r}';`); json(`public.pingpong_commute_guest_finish('${r}', ${sec}, ${seed}, ${trail})`); const u = json(`public.pingpong_signup('손님${Math.floor(sec)}', '1234')`), o = json(`public.pingpong_commute_guest_claim('${u.token}', '${r}')`); psql(DB, `delete from public.pingpong_players where id = '${u.player.id}';`); return o.status; };
    must(gs(r0.secs, r0.seed, `'${r0.trail}'`) === 'ok' && gs(800, 5, "'2X9'") === 'held' && gs(12, 'null', 'null') === 'ok', '181: 손님 판 확인');
    for (const x of ['select 1 from public.pingpong_commute_held', `select public.pingpong__cm_award(${id}, gen_random_uuid(), 9, '{}', now())`, "select public.pingpong__cm_doubt('morning', 'suv', 9, '{}')"]) { let yes = false; try { q(x + ';'); yes = true; } catch { /* 막힘 */ } must(!yes, '181: 브라우저가 직접 돼요: ' + x); }
    psql(DB, `delete from public.pingpong_players where id = ${id}; delete from public.pingpong_admins where name = '보류관리';`); must(psql(DB, 'select count(*) from public.pingpong_commute_held;').trim() === '0', '181: 계정을 지웠는데 보류가 남아요');
  }
  { // 182 🚗 순위 이름은 닉네임만: 옛 기록은 하나도 안 지움(12/29 사용자) · 180·181·182를 다시 실행해도 그대로 · 이름 등록 함수 없음
    const sql = (n) => psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', path.basename(SQL_FILES.find((f) => path.basename(f).startsWith(n + '_')))), 'utf8'));
    const A = json(`public.pingpong_signup('새순위', '1234')`), t = `'${A.token}'`, id = `'${A.player.id}'`, C = ['morning', 'evening', 'night', 'gaiden'];
    psql(DB, C.flatMap((c) => [41.2, 77].map((s) => `insert into public.pingpong_commute_runs (player_id, course, mode, car, started_at, finished_at, secs, coins) values (${id}, '${c}', 'endless', 'roadster', now() - interval '3 minutes', now() - interval '1 minute', ${s}, 0);`)).join('\n')
      + `insert into public.pingpong_commute_top (course, old_dev, old_nick, old_tag, secs) values ('night', 'zz182', '옛이름', '1234', 50) on conflict do nothing;`);
    sql(180); sql(181); psql(DB, `update public.pingpong_commute_fame set fame_name = '딴이름', rename_until = now() + interval '1 hour' where player_id = ${id};`);
    const board = (c, w) => json(`public.pingpong_commute_rank(${t}, '${c}', ${w})`), all = () => JSON.stringify(C.map((c) => [true, false].map((w) => { const b = board(c, w); return [b.total, b.rows]; }))), was = all(), n = () => psql(DB, `select (select count(*) from public.pingpong_commute_fame) || ',' || (select count(*) from public.pingpong_commute_top) || ',' || (select count(*) from public.pingpong_commute_week);`).trim(), n0 = n();
    must(C.every((c) => board(c, true).me.secs === 77 && board(c, false).me.secs === 77) && was.includes('옛이름') && was.includes('새순위') && !was.includes('딴이름'), '182: 준비한 옛 순위가 이상해요 ' + was.slice(0, 300));
    sql(182); must(all() === was && n() === n0, '182: 옛 기록이 바뀌었어요'); sql(180); sql(181); sql(182); must(all() === was && n() === n0, '182: 다시 실행하니 기록이 바뀌었어요');
    must(psql(DB, `select string_agg(distinct fame_name || coalesce(rename_until::text, ''), ',') from public.pingpong_commute_fame where player_id = ${id};`).trim() === '새순위', '182: 따로 적은 이름이 남아요');
    for (const x of [`select public.pingpong_commute_fame_join(${t}, 'night', '딴이름')`, `select public.pingpong_commute_fame_rename(${t}, 'gaiden', '딴이름')`, "select public.pingpong__cm_since('night')"]) { let ok = false; try { q(x + ';'); ok = true; } catch { /* 막힘 */ } must(!ok, '182: 브라우저가 돼요: ' + x); }
    psql(DB, `delete from public.pingpong_players where id = ${id}; delete from public.pingpong_commute_top where old_dev = 'zz182';`);
  }
  restoreFinal('180·182 다시 실행');
  { // 187 👥 친구 + 09시 친구 순위: 서로 받아들여야만 보임 · 거절·끊기 뒤 다시 신청은 안 감 · 초대 번호 · 선수 번호 안 샘 · 표 잠금
    const N = ['친구가', '친구나', '친구다', '친구라'], P = N.map((n) => json(`public.pingpong_signup('${n}', '1234')`)), T = P.map((a) => `'${a.token}'`), I = P.map((a) => `'${a.player.id}'`), S = (r) => r.status;
    psql(DB, [41, 88, 63, 99].map((s, i) => `insert into public.pingpong_commute_top (course, player_id, secs, car) values ('night', ${I[i]}, ${s}, 'roadster');`).join(''));
    const ask = (i, n) => S(json(`public.pingpong_friend_ask(${T[i]}, '${n}')`)), ans = (i, n, y) => S(json(`public.pingpong_friend_answer(${T[i]}, '${n}', ${y})`)), drop = (i, n) => S(json(`public.pingpong_friend_drop(${T[i]}, '${n}')`));
    const L = (i) => json(`public.pingpong_friends(${T[i]})`), code = (t, c, y) => json(`public.pingpong_friend_code(${t}, ${c}, ${y})`), fr = (i, c = 'night') => json(`public.pingpong_commute_friend_rank(${T[i]}, '${c}')`), names = (i) => fr(i).rows.map((x) => x.name).join();
    const is = (a, b, w) => must(a === b, `187: ${w} — ${a} (${b}이어야)`);
    is(names(0), '친구가', '친구가 없는데 남이 보여요'); is(ask(0, '친구가'), 'self', '나에게'); is(ask(0, '없는사람임'), 'no_user', '없는 사람'); is(ask(0, ' 친구나 '), 'sent', '신청'); is(ask(0, '친구나'), 'sent', '두 번 신청');
    is(names(0) + '/' + names(1), '친구가/친구나', '받기 전에 기록이 보여요'); is(ans(0, '친구나', true), 'none', '보낸 사람이 스스로 받아요'); is(ans(2, '친구가', true), 'none', '남의 신청을 받아요');
    is(L(1).asks.join() + L(0).sent.join(), '친구가친구나', '신청 목록'); is(ans(1, '친구가', true), 'ok', '받기'); is(ask(1, '친구가'), 'already', '이미 친구');
    const b = fr(0); is(b.rows.map((x) => x.name + x.rank + x.me).join(), '친구나1false,친구가2true', '친구 순위'); must(b.friends === 1 && b.total === 2 && b.secs.join() === '88' && b.me.rank === 2 && b.me.up.name === '친구나' && fr(0, 'morning').rows.length === 0 && fr(0, 'x').status === 'bad', '187: 내 자리 ' + JSON.stringify(b));
    must(![b, L(0), code('null', `'${L(0).code}'`, false)].some((x) => P.some((p) => JSON.stringify(x).includes(p.player.id))), '187: 선수 번호가 새요');
    is(ask(2, '친구가'), 'sent', '다→가'); is(ans(0, '친구다', false), 'no', '거절'); is(ask(2, '친구가'), 'sent', '거절당한 사람 다시 신청'); is(L(0).asks.length + names(0), '0친구나,친구가', '거절했는데 신청이 또 와요');
    const c0 = `'${L(0).code}'`; must(/^[0-9A-Za-z]{10}$/.test(L(0).code) && L(0).code === L(0).code, '187: 초대 번호'); is(S(code(T[2], c0, true)), 'no', '거절당한 사람이 링크로 들어와요');
    is(ask(0, '친구다'), 'sent', '거절한 사람이 먼저 신청'); is(ans(2, '친구가', true), 'ok', '다시 친구'); is(names(0), '친구나,친구다,친구가', '셋');
    is(S(code('null', c0, false)) + code('null', c0, false).nick + S(code('null', c0, true)), 'peek친구가no_session', '손님 링크'); is(S(code(T[0], c0, true)), 'self', '내 링크'); is(S(code(T[3], "'xxxxxxxxxx'", true)) + S(code(T[3], 'null', true)), 'nonenone', '없는 링크');
    is(S(code(T[3], c0, false)), 'peek', '묻기만'); is(names(3), '친구라', '묻기만 했는데 친구가 됐어요'); is(S(code(T[3], c0, true)), 'ok', '링크로 친구'); is(S(code(T[3], c0, true)), 'already', '두 번'); is(names(3), '친구라,친구가', '링크 친구 순위(친구의 친구는 안 보임)');
    is(drop(0, '친구라'), 'ok', '끊기'); is(drop(0, '친구라'), 'none', '두 번 끊기'); is(names(3) + names(0), '친구라친구나,친구다,친구가', '끊었는데 보여요'); is(ask(3, '친구가') + L(0).asks.length, 'sent0', '끊긴 사람의 신청이 와요'); is(S(code(T[3], c0, true)), 'no', '끊긴 사람이 링크로 와요');
    is(ask(1, '친구다'), 'sent', '나→다'); is(drop(1, '친구다'), 'ok', '거두기'); is(L(2).asks.length, 0, '거둔 신청이 남아요'); ask(1, '친구다'); is(ask(2, '친구나'), 'ok', '서로 신청하면 바로 친구');
    psql(DB, `insert into public.pingpong_players (nick, nick_key, pin_hash) select '많은' || g, '많은' || g, 'x' from generate_series(1, 101) g;`);
    for (let g = 1; g <= 30; g++) is(ask(3, '많은' + g), 'sent', '신청 ' + g); is(ask(3, '많은31'), 'many', '신청 31개');
    psql(DB, `insert into public.pingpong_friends (a, b, by_id, state) select least(id, ${I[3]}), greatest(id, ${I[3]}), id, 'ok' from public.pingpong_players where nick like '많은%' and nick <> '많은101' on conflict (a, b) do update set state = 'ok';`);
    is(fr(3).friends, 100, '100명'); is(ask(1, '친구라') + ans(3, '친구나', true), 'sentfull', '101명째');
    for (const f of ['friends', 'friend_ask', 'friend_answer', 'friend_drop', 'commute_friend_rank']) is(S(json(`public.pingpong_${f}('nope'${{ friends: '', friend_answer: ", 'a', true" }[f] ?? ", 'night'"})`)), 'no_session', f + ' 손님');
    for (const x of ['select 1 from public.pingpong_friends', 'select 1 from public.pingpong_friend_codes', `select public.pingpong__friend_ids(${I[0]})`, `select public.pingpong__friend_make(${I[0]}, ${I[3]})`]) { let ok = false; try { q(x + ';'); ok = true; } catch { /* 막힘 */ } must(!ok, '187: 브라우저가 돼요: ' + x); }
    psql(DB, `delete from public.pingpong_players where id in (${I.join(',')}) or nick like '많은%';`); is(psql(DB, 'select (select count(*) from public.pingpong_friends) + (select count(*) from public.pingpong_friend_codes);').trim(), '0', '계정을 지워도 친구가 남아요');
  }
  { // 🏅 09시 업적 11개: 새 09시(무한 하나)로만 달려도 모두 받는지 · 받을 때 딱 한 번 (이야기 업적 7개 = 152)
    const A = json(`public.pingpong_signup('업적점검', '1234')`), t = `'${A.token}'`, id = `'${A.player.id}'`, got = [], ids = (l) => { const n = (l || []).map((x) => x.id).filter((x) => x.startsWith('cm_')); got.push(...n); return n.sort().join(); };
    const run = (c, s) => { const r = json(`public.pingpong_commute_start(${t}, '${c}', 'endless', 'roadster', null)`); if (r.status !== 'ok') return r.status; psql(DB, `update public.pingpong_commute_runs set started_at = now() - interval '${Math.ceil(s) + 5} seconds' where id = '${r.run}';`); const f = json(`public.pingpong_commute_finish(${t}, '${r.run}', ${s}, '{}'::jsonb)`); return f.status === 'ok' ? ids(f.new) : f.status; };
    const is = (a, b, w) => must(a === b, `09시 업적: ${w} — ${a} (${b}이어야)`);
    is(run('gaiden', 60) === 'ok', false, '네온이 처음부터 열려요'); is(run('morning', 2.5), 'cm_quit3', '3초 안'); is(run('morning', 59.9), '', '59.9초'); is(run('morning', 60), 'cm_morning', '출근길 60초'); is(run('evening', 60), 'cm_evening', '퇴근길 60초'); is(run('night', 60), 'cm_night', '여행길 60초');
    is(run('night', 119.9), '', '119.9초'); is(run('night', 120), 'cm_endless', '120초'); is(run('gaiden', 60), 'cm_neon', '네온 60초'); is(run('gaiden', 163.4), 'cm_neon_lap', '네온 한 바퀴'); is(run('gaiden', 436.8), 'cm_neon_max', '네온 1.3배');
    psql(DB, `update public.pingpong_commute_save set runs = 49 where player_id = ${id}; update public.pingpong_players set coins = 100000 where id = ${id};`); is(run('morning', 10), 'cm_runs50', '50판');
    is(['suv', 'light', 'drift', 'time'].map((c) => ids(json(`public.pingpong_commute_buy_car(${t}, '${c}')`).ach)).join('|'), '|||cm_cars', '차 5대');
    psql(DB, `update public.pingpong_commute_save set runs = 999, jumps = 999, slows = 999, quotes = 999, ee = 999, mclear = true, pet_time = '{"corgi":99999,"cat":99999,"hamster":99999,"rabbit":99999,"parrot":99999,"turtle":99999}' where player_id = ${id};`);
    is(['corgi', 'cat', 'hamster', 'rabbit', 'parrot', 'turtle'].map((c) => ids(json(`public.pingpong_commute_adopt(${t}, '${c}')`).ach)).filter(Boolean).join('|'), 'cm_pets', '반려동물 6마리');
    must(got.length === 11 && new Set(got).size === 11 && psql(DB, `select count(*) from public.pingpong_ach_got where player_id = ${id} and ach_id like 'cm\\_%';`).trim() === '11', '09시 업적: 11개가 한 번씩이 아니에요 ' + got);
    psql(DB, `delete from public.pingpong_players where id = ${id};`);
  }
  { // 175 📖 공부 시간: 앉기 → 확인(55분부터) → 90분 넘으면 그 구간만 버림 → 일어나기 · 자정 나누기 · 일 바꾸기 · 표 잠금 · 계정 지우면 같이 지움
    const A = json(`public.pingpong_signup('공부점검', '1234')`), t = `'${A.token}'`, id = `'${A.player.id}'`, F = (f, more = '', tk = t) => json(`public.pingpong_study_${f}(${tk}${more})`), start = (k, l) => F('start', `, '${k}', '${l}'`);
    const back = (m) => psql(DB, `update public.pingpong_study_now set ok_at = ok_at - interval '${m} minutes', start_at = start_at - interval '${m} minutes' where player_id = ${id};`), near = (a, b) => Math.abs(a - b) <= 3;
    must(['me', 'check', 'stop'].every((f) => F(f, '', `'nope'`).status === 'no_session') && start('hack', '').status === 'bad' && start('task', '가'.repeat(31)).status === 'bad', '175: 이상한 부름이 통과했어요');
    const e = F('me'); must(e.status === 'ok' && e.run === null && e.today === 0 && e.week.length === 7 && e.total === 0 && e.days === 0 && !e.lost, '175: 빈 기록이 이상해요 ' + JSON.stringify(e));
    must(start('task', ' 보고서 ').run.label === '보고서' && F('stop').got === 0 && F('me').total === 0, '175: 1분이 안 됐는데 쌓였어요');
    start('cert', '필기'); back(30); must(near(F('check').run.secs, 0) && start('cert', '필기').run.secs === 0, '175: 55분 전에 확인이 받아져요'); // 다시 앉아도 이어짐
    back(31); const c = F('check'); must(near(c.run.secs, 3660) && near(c.total, 3660) && c.last.kind === 'cert' && c.days >= 1, '175: 확인한 구간이 안 쌓여요 ' + JSON.stringify(c));
    back(91); const l = F('me'); must(l.lost === true && l.run === null && near(l.total, 3660) && F('check').run === null, '175: 놓친 구간 처리가 이상해요 ' + JSON.stringify(l));
    start('task', '가'); back(10); must(near(start('review', '나').run.secs, 600), '175: 일을 바꿀 때 앞 구간이 안 쌓여요'); back(80); const s = F('stop'); must(near(s.got, 5400) && near(s.total, 9060) && s.run === null && F('stop').got === 0, '175: 일어나기가 이상해요 ' + JSON.stringify(s));
    psql(DB, `delete from public.pingpong_study_log where player_id = ${id}; select public.pingpong__study_add(${id}, 'etc', '', '2026-12-01 14:30+00', '2026-12-01 15:20+00');`);
    must(psql(DB, `select string_agg(day_kst || ':' || secs, ',' order by id) from public.pingpong_study_log where player_id = ${id};`).trim() === '2026-12-01:1800,2026-12-02:1200', '175: 자정에 안 나눠져요');
    for (const x of ['select 1 from public.pingpong_study_log', 'select 1 from public.pingpong_study_now', `select public.pingpong__study_add(${id}, 'etc', '', now(), now())`]) { let ok = false; try { q(x + ';'); ok = true; } catch { /* 막힘 */ } must(!ok, '175: 브라우저가 직접 돼요: ' + x); }
    psql(DB, `delete from public.pingpong_players where id = ${id};`); must(psql(DB, `select count(*) from public.pingpong_study_log where player_id = ${id};`).trim() === '0', '175: 계정을 지웠는데 기록이 남아요');
  }
  { // 176 📖 같이 앉기: 한 자리에 한 사람 · 오늘 시간·등수에 재는 중도 셈 · 자세히 적은 글은 안 나감 · 커피 한 잔·쪽지 바꾸기 · 다시 앉으면 비움 · 놓친 자리는 비워짐 · 손님은 보기만
    const P = ['공부하나', '공부둘', '공부셋', '공부넷'].map((n) => json(`public.pingpong_signup('${n}', '1234')`)), T = P.map((a) => `'${a.token}'`), I = P.map((a) => `'${a.player.id}'`), near = (a, b) => Math.abs(a - b) <= 3;
    const sit = (i, seat, label = '') => json(`public.pingpong_study_sit(${T[i]}, 'task', '${label}', ${seat})`), room = (i) => json(`public.pingpong_study_room(${i == null ? 'null' : T[i]})`), gift = (i, to, k, s = 0) => json(`public.pingpong_study_gift(${T[i]}, '${to}', '${k}', ${s})`), of = (r, n) => r.seats.find((x) => x.nick === n);
    const age = (i, m) => psql(DB, `update public.pingpong_study_now set ok_at = ok_at - interval '${m} minutes', start_at = start_at - interval '${m} minutes' where player_id = ${I[i]};`);
    must(json(`public.pingpong_study_sit('nope', 'task', '', 1)`).status === 'no_session' && sit(0, 72).status === 'bad' && sit(0, 'null').status === 'bad', '176: 이상한 앉기가 통과했어요');
    const a = sit(0, 5, '비밀 글'); must(a.status === 'ok' && a.run.seat === 5 && a.run.label === '비밀 글' && sit(1, 5).status === 'taken' && json(`public.pingpong_study_me(${T[1]})`).run === null && sit(1, 6).run.seat === 6, '176: 자리 정하기가 이상해요 ' + JSON.stringify(a));
    must(sit(0, 7, '비밀 글').run.seat === 7 && sit(2, 5).run.seat === 5, '176: 자리를 옮겨도 앞자리가 안 비워져요');
    psql(DB, `insert into public.pingpong_study_log(player_id, day_kst, kind, from_at, to_at, secs) select ${I[1]}, (now() at time zone 'Asia/Seoul')::date, 'task', now(), now(), 5000 from generate_series(1, 200);`); // 다른 점검 기록보다 많게
    const g = room(null); must(g.status === 'ok' && g.mine === null && !JSON.stringify(g).includes('비밀') && !JSON.stringify(g).includes(P[0].player.id) && g.top.length <= 3 && g.top[0].nick === '공부둘' && g.top[0].r === 1 && near(g.top[0].secs, 1e6) && near(of(g, '공부둘').today, 1e6), '176: 방 모습이 이상해요 ' + JSON.stringify(g));
    must(room(1).mine.r === 1 && room(3).mine === null, '176: 내 등수가 이상해요');
    must(gift(0, '공부둘', 'coffee').status === 'ok' && gift(0, '공부둘', 'coffee').status === 'already' && gift(0, '공부둘', 'note', 1).status === 'ok' && gift(3, '공부하나', 'x').status === 'bad' && gift(3, '공부하나', 'note', 9).status === 'bad' && gift(0, '공부하나', 'coffee').status === 'own' && gift(0, '공부넷', 'coffee').status === 'gone', '176: 놓기 규칙이 이상해요');
    const w = of(gift(0, '공부둘', 'note', 2), '공부둘').gifts; must(w.length === 2 && w.some((x) => x.kind === 'note' && x.stamp === 2 && x.from === '공부하나'), '176: 쪽지가 안 바뀌어요 ' + JSON.stringify(w));
    json(`public.pingpong_study_stop(${T[1]})`); must(!of(room(0), '공부둘') && sit(1, 6).status === 'ok' && of(room(0), '공부둘').gifts.length === 0, '176: 다시 앉아도 옛 선물이 남아요');
    age(2, 95); must(!of(room(0), '공부셋') && sit(3, 5).run.seat === 5 && json(`public.pingpong_study_me(${T[2]})`).lost === true, '176: 확인을 놓친 자리가 안 비워져요');
    age(3, 20); must(near(of(room(0), '공부넷').today, 1200) || new Date(Date.now() + 9 * 3600e3).getUTCHours() === 0, '176: 재는 중인 시간이 안 더해져요');
    for (const x of ['select 1 from public.pingpong_study_gifts', `select public.pingpong__study_room(${I[0]})`]) { let ok = false; try { q(x + ';'); ok = true; } catch { /* 막힘 */ } must(!ok, '176: 브라우저가 직접 돼요: ' + x); }
    psql(DB, `delete from public.pingpong_players where id in (${I.join(',')});`); must(psql(DB, `select count(*) from public.pingpong_study_gifts;`).trim() === '0', '176: 계정을 지웠는데 선물이 남아요');
  }
  { // L-06: 조회용 '지금 상태 사진' SQL이 최종 표 모양에서도 돌아가는지 (읽기만 함)
    const snap = JSON.parse(psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', 'snapshot_l06.sql'), 'utf8')));
    must(snap.players.count > 0 && snap.players.coins_sum > 0 && snap.xmas_items.all > 0 && Array.isArray(snap.goal_weeks) && snap.goal_weeks.length > 0 && Number.isInteger(snap.goal_weeks[0].got),
      'L-06: snapshot_l06.sql 결과가 이상해요 ' + JSON.stringify({ p: snap.players, g: snap.goal_weeks }));
  }
  { // S-09: 조회용 '금칙어 이름 찾기' SQL — 걸리는 회원 하나 만들어 보고 나오는지 (읽기만 하는 SQL, 만든 줄은 바로 지움)
    psql(DB, `insert into public.pingpong_players(nick, nick_key, pin_hash) values ('점검관리자', '점검관리자-s09', 'x');`);
    const rows = psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', 'check_nicks.sql'), 'utf8'));
    psql(DB, `delete from public.pingpong_players where nick_key = '점검관리자-s09';`);
    must(/회원 닉네임\|점검관리자\|/.test(rows), 'S-09: check_nicks.sql이 금칙어 닉네임을 못 찾아요:\n' + rows.slice(0, 400));
  }
  { // L-01·L-02: 조회용 '문 잠김 점검' SQL이 로컬 최종 DB에서 0줄인지 (새 브라우저용 함수를 만들면 check_l01.sql 목록에도 넣기)
    const rows = psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', 'check_l01.sql'), 'utf8'));
    must(!rows, 'L-01: supabase/check_l01.sql 결과가 0줄이 아니에요 (새 함수면 목록에 추가):\n' + rows.slice(0, 800));
  }
  { // 200 💬 AI 주민: 서버 비밀 없이는 못 셈 · 동의 · 하루 30마디 · 실패하면 돌려줌 · 하루 몫/한 달 한도 · 끄기 · 신고는 진짜 대답만 · 표 잠금 · 계정 지우면 같이 지움
    const rule = fs.readFileSync(path.join(ROOT, 'src/games/residents/ai/rules.js'), 'utf8'), num = (k) => +new RegExp(`\\b${k} = ([\\d.]+)`).exec(rule)[1];
    must(num('DAY_TURNS') === 30 && num('MONTH_USD') === 10 && +psql(DB, 'select month_usd from public.pingpong_res_config;') === 10, '200: rules.js와 SQL의 한도가 달라요');
    must(psql(DB, 'select is_on from public.pingpong_res_config;').trim() === 'f', '200: 처음부터 켜져 있어요');
    psql(DB, `select public.pingpong__admin_set('점검관리5', 'check-admin-pass-9200');`);
    const at = `'${json(`public.pingpong_admin_login('점검관리5', 'check-admin-pass-9200')`).token}'`;
    const A = json(`public.pingpong_signup('수다점검', '1234')`), B = json(`public.pingpong_signup('수다점검2', '1234')`), ta = `'${A.token}'`, tb = `'${B.token}'`;
    const key = psql(DB, 'select public.pingpong__res_secret_new();').trim();
    const begin = (t = ta, k = key, est = 0.004, res = 'caster') => json(`public.pingpong_res_begin('${k}', ${t}, '${res}', ${est})`), end = (id, usd, h, k = key) => json(`public.pingpong_res_end('${k}', '${id}', ${usd}, ${h ? `'${h}'` : 'null'})`).status, me = (t = ta) => json(`public.pingpong_res_me(${t})`);
    const sw = (on, why = '점검') => json(`public.pingpong_admin_res_switch(${at}, ${on}, '${why}')`).status, day = (c = 'usd') => +psql(DB, `select coalesce(sum(${c}), 0) from public.pingpong_res_days;`);
    for (const t of ['config', 'agrees', 'turns', 'days', 'reports']) { let open = true; try { q(`select * from public.pingpong_res_${t};`); } catch { open = false; } must(!open, `200: 브라우저가 pingpong_res_${t} 표를 직접 읽어요`); }
    { let open = true; try { q('select public.pingpong__res_secret_new();'); } catch { open = false; } must(!open, '200: 브라우저가 서버 비밀을 새로 만들어요'); }
    must(begin(ta, 'nope').status === 'bad_key' && begin(ta, '').status === 'bad_key' && begin(`'x'`).status === 'no_session' && begin().status === 'agree', '200: 비밀·로그인·동의 확인이 이상해요');
    must(me(`'x'`).status === 'no_session' && me().on === false && me().agreed === false && me().left === 30 && json(`public.pingpong_res_agree(${ta})`).status === 'ok' && json(`public.pingpong_res_agree(${ta})`).status === 'ok' && me().agreed === true, '200: 동의가 이상해요');
    must(begin().status === 'off' && sw(true, 'x') === 'need_reason' && json(`public.pingpong_admin_res_switch(${ta}, true, '점검')`).status === 'no_admin' && sw(true) === 'ok' && me().on === true, '200: 켜기가 이상해요');
    const near = (a, b) => Math.abs(a - b) < 1e-9, sha = (x) => require('node:crypto').createHash('sha256').update(x).digest('hex');
    const t1 = begin(); must(t1.status === 'ok' && t1.left === 29 && near(day(), 0.004), '200: 첫 마디가 이상해요 ' + JSON.stringify(t1));
    must(end(t1.ticket, 0.001, sha('안녕\n아~ 반갑습니다!'), 'nope') === 'bad_key' && end(t1.ticket, 0.001, sha('안녕\n아~ 반갑습니다!')) === 'ok' && end(t1.ticket, 0, null) === 'not_found' && near(day(), 0.001), '200: 진짜 금액으로 안 바뀌어요 ' + day());
    const t2 = begin(); must(end(t2.ticket, 'null', null) === 'ok' && me().left === 29 && near(day(), 0.005) && day('fails') === 1, '200: 실패했는데 마디를 안 돌려주거나 금액이 이상해요');
    const rep = (id, a, t = ta) => json(`public.pingpong_res_report(${t}, '${id}', '안녕', '${a}')`).status;
    must(rep(t1.ticket, '지어낸 말') === 'bad' && rep(t1.ticket, '아~ 반갑습니다!', tb) === 'bad' && rep(t1.ticket, '아~ 반갑습니다!') === 'ok' && rep(t1.ticket, '아~ 반갑습니다!') === 'already', '200: 신고가 이상해요');
    { // 201 💛 친해지기: 만난 날은 하루 한 번 · 별명은 10일부터 · 모두 잊기 · 옛 동의는 다시 받음 · 기억은 잠긴 글자만, 서버 비밀이 있어야 꺼냄
      let open = true; try { q('select * from public.pingpong_res_friends;'); } catch { open = false; } must(!open, '201: 브라우저가 pingpong_res_friends 표를 직접 읽어요');
      const f = (act, val = null, t = ta, res = 'caster') => json(`public.pingpong_res_friend(${t}, '${act}', '${res}', ${val == null ? 'null' : `'${val}'`})`), C = (r) => r.friends?.caster, pid = `player_id = '${A.player.id}'`;
      must(f('me', null, `'x'`).status === 'no_session' && f('nope').status === 'bad' && f('meet', null, ta, 'hacker').status === 'bad', '201: 이상한 요청이 통과해요');
      must(f('meet', null, ta, 'baker').friends?.baker?.days === 1 && f('forget', null, ta, 'baker').status === 'ok', '202: 김제빵과 못 친해져요');
      { const npc = (step) => psql(DB, `insert into public.pingpong_npc(player_id, npc_id, step) select id, 'star', ${step} from public.pingpong_players where id = '${A.player.id}' on conflict (player_id, npc_id) do update set step = ${step};`), had = psql(DB, `select coalesce(max(step), -1) from public.pingpong_npc where npc_id = 'star' and player_id = '${A.player.id}';`).trim();
        npc(4); must(f('meet', null, ta, 'star').status === 'bad' && begin(ta, key, 0.004, 'star').status === 'bad', '203: 부탁을 다 안 끝냈는데 단골과 수다를 떨어요'); npc(5); must(f('meet', null, ta, 'star').friends?.star?.days === 1 && f('forget', null, ta, 'star').status === 'ok', '203: 다 끝냈는데 단골과 수다를 못 떨어요');
        if (+had < 0) psql(DB, `delete from public.pingpong_npc where npc_id = 'star' and player_id = '${A.player.id}';`); else npc(+had); }
      must(begin().days === 0 && C(f('meet')).days === 1 && C(f('meet')).days === 1 && C(f('me')).gap === 0 && f('pet', 'yes').status === 'not_yet', '201: 만난 날 수가 이상해요');
      psql(DB, `update public.pingpong_res_friends set days = 9, last_day = last_day - 3 where ${pid};`); must(C(f('me')).gap === 3 && C(f('meet')).days === 10 && C(f('pet', 'yes')).pet === '에이스' && C(f('pet', 'no')).pet === '' && f('pet', 'x').status === 'bad' && begin().days === 10, '201: 별명이 이상해요');
      { const bx = (k, t = ta, ...v) => json(`public.pingpong_res_box(${[k, t, ...v].map((x) => (x == null ? 'null' : x)).join(', ')})`), K = `'${key}'`, c = `'caster'`;
        must(bx(`'x'`).status === 'bad_key' && bx('null').status === 'bad_key' && bx(K, `'x'`).status === 'no_session' && bx(K, ta, `'hacker'`, null, `'a'`).status === 'bad' && bx(K, ta, c, null, `repeat('가', 8001)`).status === 'bad', '201: 기억을 아무나 꺼내요');
        must(bx(K, ta, c, null, `'A1'`).status === 'ok' && bx(K, ta, c, null, `'A2'`).status === 'busy' && bx(K, ta, c, `'A0'`, `'A2'`).status === 'busy' && bx(K, ta, c, `'A1'`, `'A2'`).status === 'ok' && bx(K).boxes.caster === 'A2' && bx(K).pid === A.player.id && !bx(K, tb).boxes.caster, '201: 잠긴 기억 바꾸기가 이상해요');
        const m = f('me'); must(C(m).has === true && !JSON.stringify(m).includes('A2'), '201: 브라우저에 잠긴 글자가 가요');
        psql(DB, `update public.pingpong_res_friends set box_at = now() - interval '61 days' where ${pid};`); must(!bx(K).boxes.caster && C(f('me')).days === 10 && C(f('me')).has === false, '201: 60일 지난 기억이 남아요');
        must(bx(K, ta, c, null, `'A3'`).status === 'ok' && bx(K, ta, c, `'A3'`, null).status === 'ok' && !bx(K).boxes.caster, '201: 기억 비우기가 이상해요'); bx(K, ta, c, null, `'A4'`); }
      f('meet', null, tb); must(C(f('forget')) === undefined && C(f('me', null, tb)).days === 1, '201: 모두 잊기가 이상해요');
      psql(DB, `update public.pingpong_res_agrees set ver = 1 where ${pid};`); must(me().agreed === false && begin().status === 'agree' && json(`public.pingpong_res_agree(${ta})`).status === 'ok' && me().agreed === true, '201: 새 동의를 안 받아요');
      must(psql(DB, `select (select count(*) from information_schema.tables where table_name like 'pingpong_res%memo%') + (select count(*) from pg_proc where proname like 'pingpong%res%memo%') + (select count(*) from information_schema.columns where table_name like 'pingpong_res_%' and column_name ~ 'memo');`).trim() === '0', '201: 주민의 메모가 서버에 저장돼요 — 잠근 글자(box)만 있어야 해요');
      { let o2 = true; try { q('select public.pingpong__res_friends(gen_random_uuid());'); } catch { o2 = false; } must(!o2, '201: 브라우저가 안쪽 함수를 불러요'); }
      psql(DB, `delete from public.pingpong_res_turns where ${pid} and id not in ('${t1.ticket}', '${t2.ticket}'); delete from public.pingpong_res_days; insert into public.pingpong_res_days(day_kst, usd, turns, fails) values ((now() at time zone 'Asia/Seoul')::date, 0.005, 2, 1);`); f('meet');
    }
    psql(DB, `insert into public.pingpong_res_turns(day_kst, player_id, res, est, state) select (now() at time zone 'Asia/Seoul')::date, '${A.player.id}', 'caster', 0, 'ok' from generate_series(1, 28);`);
    must(begin().left === 0 && begin().status === 'daily' && me().left === 0, '200: 하루 30마디를 넘겨요');
    json(`public.pingpong_res_agree(${tb})`);
    psql(DB, `insert into public.pingpong_res_turns(day_kst, player_id, res, est, state) select (now() at time zone 'Asia/Seoul')::date, '${B.player.id}', 'caster', 0, 'fail' from generate_series(1, 40);`);
    must(begin(tb).status === 'daily', '200: 실패만 끝없이 할 수 있어요'); psql(DB, `delete from public.pingpong_res_turns where player_id = '${B.player.id}';`);
    const L = (o = true) => json(`public.pingpong_admin_res(${at}, ${o})`), S = L();
    must(S.on && S.ready && S.open === 1 && S.rows[0].from === '수다점검' && S.rows[0].a === '아~ 반갑습니다!' && near(S.used_today, day()) && S.today_cap > 0.3 && json(`public.pingpong_admin_res(${ta}, true)`).status === 'no_admin', '200: 관리자 화면 값이 이상해요 ' + JSON.stringify(S).slice(0, 400));
    psql(DB, `update public.pingpong_res_days set usd = ${S.today_cap} - 0.001;`); must(begin(tb).status === 'budget' && me(tb).on === true, '200: 하루 몫을 넘겨요');
    psql(DB, `update public.pingpong_res_days set usd = 10;`); must(begin(tb).status === 'budget' && me(tb).on === false, '200: 한 달 한도를 넘겨요');
    { const B2 = (d) => psql(DB, `select round(today_cap, 4) from public.pingpong__res_budget('${d}');`).trim(); // 덜 쓴 날의 몫은 남은 날로 나눠짐 · 달이 바뀌면 새로
      psql(DB, `delete from public.pingpong_res_days; insert into public.pingpong_res_days(day_kst, usd) values ('2030-01-01', 1), ('2030-01-31', 2);`);
      must(B2('2030-01-31') === '9.0000' && B2('2030-01-11') === '0.4286' && B2('2030-02-01') === '0.3571', '200: 하루 몫 계산이 이상해요 ' + [B2('2030-01-31'), B2('2030-01-11'), B2('2030-02-01')]); psql(DB, 'delete from public.pingpong_res_days;'); }
    must(sw(false) === 'ok' && begin(tb).status === 'off' && json(`public.pingpong_admin_log(${at}, 5)`).rows.some((r) => r.action === 'res_switch'), '200: 끄기·기록이 이상해요');
    const done = (id) => json(`public.pingpong_admin_res_done(${at}, ${id}, '봤어요')`).status; must(done(S.rows[0].id) === 'ok' && done(S.rows[0].id) === 'already' && done(99999999) === 'not_found' && L().rows.length === 0 && L(false).rows.length === 1, '200: 신고 처리가 이상해요');
    psql(DB, `delete from public.pingpong_players where id in ('${A.player.id}', '${B.player.id}');`); must(L(false).rows.length === 0 && psql(DB, 'select (select count(*) from public.pingpong_res_turns) + (select count(*) from public.pingpong_res_friends);').trim() === '0', '200: 계정을 지웠는데 대화 기록이 남아요');
    json(`public.pingpong_admin_logout(${at})`);
  }
  { const left = staleFns(); must(!left.length, 'E-05: 점검 끝인데 최종 버전이 아닌 함수가 있어요(옛 파일을 다시 실행한 뒤 restoreFinal을 안 부름): ' + left.join(', ')); }
  return `${SQL_FILES.length}개 파일 × 2번 실행, 가입·로그인·상점·뽑기·구매·장착·업적·랭킹·쉬는 시간 보너스·오늘의 미션·세트·낚시(기포 자리·코인·도감·업적·월척), 크리스마스(뽑기 천장·루돌프·눈썰매·소원·선물 상자)·다 같이 목표·09시 이사, 표 잠금 확인, 최종 버전 함수 확인`;
}

/* ───────── 3. 목록 맞추기 (서버 ↔ 화면) ───────── */
function sqlLists() {
  if (psql) {
    const items = psql(DB, `select id, pool, cat, grade from public.pingpong_items order by id;`).split('\n').filter(Boolean).map((l) => l.split('|'));
    const achs = psql(DB, `select id, grade from public.pingpong_ach order by id;`).split('\n').filter(Boolean).map((l) => l.split('|'));
    return { items: new Map(items.map(([id, pool, cat, grade]) => [id, { pool, cat, grade }])), achs: new Map(achs.map(([id, g]) => [id, +g])), from: 'DB' };
  }
  // DB가 없으면 SQL 파일에서 insert 줄을 직접 읽는다 (뒤 파일이 앞 파일을 덮어씀)
  const items = new Map(), achs = new Map();
  for (const f of SQL_FILES) {
    const s = fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8');
    for (const m of s.matchAll(/insert into public\.pingpong_items[^;]*?values([\s\S]*?)on conflict/g)) {
      for (const t of m[1].matchAll(/\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'/g)) items.set(t[1], { pool: t[2], cat: t[3], grade: t[4] });
    }
    // 통 옮기기 (101: update … set pool = 'arena' where cat in (…) and pool = 'char')
    for (const m of s.matchAll(/update public\.pingpong_items set pool = '([^']+)'\s*where cat in \(([^)]*)\) and pool = '([^']+)'/g)) {
      const cats = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]);
      for (const it of items.values()) if (cats.includes(it.cat) && it.pool === m[3]) it.pool = m[1];
    }
    for (const m of s.matchAll(/insert into public\.pingpong_ach\s*\(id, grade\)\s*values([\s\S]*?)(on conflict|;)/g)) {
      for (const t of m[1].matchAll(/\(\s*'([^']+)'\s*,\s*(\d)\s*\)/g)) achs.set(t[1], +t[2]);
    }
  }
  return { items, achs, from: 'SQL 파일' };
}

/* ───────── 4. 화면 ───────── */
const IGNORE = /GPU stall|GL Driver|PCFSoftShadowMap|WebGL: |\[vite\]|Download the React|favicon|ERR_INTERNET_DISCONNECTED|fonts\.g/;
function watch(page, tag, errs) {
  page.on('pageerror', (e) => errs.push(`[${tag}] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errs.push(`[${tag}] ${m.text().slice(0, 300)}`); });
}
// 손님 입장 버튼: Playwright click은 '버튼이 멈춰 있나'를 화면 두 장으로 확인하는데, 광장 탭이 여럿이면 그래픽 카드 없는
// 점검 PC에선 한 장에 0.6초+라 30초 시간 초과가 난다 (게임 고장 아님) → DOM click으로 (CLAUDE.md 테스트 요령)
// 새 탭이 광장에 붙기까지: 그래픽 카드 없는 점검 PC(CPU 4개)는 광장 탭이 하나 돌고 있으면 두 번째 탭이 붙는 데 16~18초 (12/10 잼) → 넉넉히
const JOIN = 60000;
// 새 탭 열기(페이지 받기·첫 화면): GitHub 점검 PC는 앞 탭들이 돌고 있으면 60초를 넘기기도 함
const LOAD = 120000;
const guestIn = (p) => p.evaluate(() => document.querySelector('#btn-guest').click());
// 시간 초과면 그 탭의 상태(화면 한 장에 걸린 시간·광장 연결·인원)를 같이 적는다 — 느린 PC 탓인지 고장인지 가르려고
const tabInfo = (page) => page.evaluate(() => new Promise((res) => {
  const P = window.__smash?.plaza, t0 = performance.now();
  const me = P && [...P.view.figs.entries()].find(([, f]) => f.me)?.[0];
  const info = (fr) => res(`화면 1장 ${fr} · 나 ${me} · 광장 연결 ${P ? !!P.pz.link : '?'} · 보이는 사람 ${P ? [...P.pz.people.keys()].join('/') : '?'} · 명단 ${P ? (P.pz.list || []).map((q) => q.id).join('/') : '?'} · ${document.querySelector('#pz-count')?.textContent?.trim() || ''} · 화면 ${document.querySelector('.screen:not(.hidden)')?.id || ''} · 경기방 ${(() => { const R = window.__smash?.room; return R ? `있음(경기 중 ${!!R.inGame})` : '없음'; })()} · 마지막 알림 「${document.querySelector('#toast')?.textContent || ''}」`);
  // 광장 채널(탭끼리 BroadcastChannel)에 실제로 오는 '나 여기 있어요' 신호를 2.5초 동안 따로 들어 본다
  const bc = new BroadcastChannel('pingpong-plaza'), heard = new Set();
  bc.onmessage = (e) => { if (e.data?.k === 'hb') heard.add(e.data.info?.id); }; // net.js lobbyLocal의 신호 모양
  let fr = '3초 넘음';
  let n = 0; const f = () => (++n < 3 ? requestAnimationFrame(f) : (fr = `${Math.round((performance.now() - t0) / 3)}ms`)); requestAnimationFrame(f);
  setTimeout(() => { bc.close(); info(fr + ` · 채널에 들린 사람 ${[...heard].join('/')}`); }, 2500);
})).catch(() => '상태 못 읽음');
// 기다리는 시간은 최소 20초 — 되면 바로 넘어가니 빠른 PC는 그대로, 느린 GitHub PC에서 5초를 넘겨 가끔 빨간불이던 것만 없앰 (12/23)
const waitFor = (page, fn, arg, ms = 30000, what = '') => page.waitForFunction(fn, arg, { timeout: Math.max(ms, 20000) }).catch(async () => { throw new Error(`시간 초과: ${what || fn.toString().slice(0, 120)} (${await tabInfo(page)})`); });

async function startVite() {
  const env = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', NO_COLOR: '1', FORCE_COLOR: '0' };
  // detached: npx 밑의 vite까지 한꺼번에 끄려고 (끝나고 남아 있으면 다음 점검 때 자리가 겹친다)
  const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  vite.stop = () => { try { process.kill(-vite.pid, 'SIGTERM'); } catch { vite.kill(); } };
  let out = '';
  // 글자 색 코드(GitHub 점검 서버에서 붙음)는 지우고 본다
  const add = (d) => (out += String(d).replace(/\x1b\[[0-9;]*m/g, ''));
  vite.stdout.on('data', add);
  vite.stderr.on('data', add);
  for (let i = 0; i < 60 && !/Local:/.test(out); i++) await new Promise((r) => setTimeout(r, 500));
  if (!/Local:/.test(out)) { vite.stop(); throw new Error('개발 서버가 안 켜져요:\n' + out.slice(-800)); }
  return vite;
}

async function browserChecks() {
  if (args.has('--no-browser')) { await step('화면 점검', 'screen', () => 'skip'); return; }
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { await step('화면 점검', 'screen', () => { throw new Error('playwright가 없어요 (npm i --no-save playwright 후 npx playwright install chromium)'); }); return; }
  let vite;
  try { vite = await startVite(); } catch (e) { await step('화면 점검', 'screen', () => { throw e; }); return; }
  // GPU 없는 컴퓨터(GitHub 점검 서버)에서도 WebGL이 되게 소프트웨어 그리기
  // 뒤 탭 절전 끄기 3개 (CLAUDE.md 테스트 요령): 탭 여럿이 서로 신호를 주고받는 점검(광장·1대1)에서 GitHub 브라우저가 뒤 탭을 재워
  // 한 탭만 다른 탭 신호를 못 듣는 일이 있었음 (12/10)
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
  const URL = `http://localhost:${PORT}`;
  try {
    // deviceScaleFactor 0.4: 화면 배치(CSS 1280×720)는 그대로, 3D는 점 개수 약 1/6로 그림 — 그래픽 카드 없는 점검 PC(특히 GitHub)는
    // 화면 1장에 2~3초 걸려 여기저기 시간 초과가 났다 (CLAUDE.md 테스트 요령의 devicePixelRatio 0.4)
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.4 });
    // 광장에서 저절로 뜨는 안내 창(🌅 새해 대단장 ui/news3.js · 🎂 도장판 ui/anniv.js)은 모든 탭에서 본 걸로 — 대단장 창이 떠 있으면 게임이 뒤 3D를 쉬게 해서
    // 탁구대·배경 바꾸기가 내내 실패했음 (12/23 고침, 게임 고장 아님). 이런 창을 새로 만들면 여기에 그 '봤다' 이름도 넣기
    await ctx.addInitScript(() => { try { localStorage.setItem('smash-news3-seen', 'isle,roads,arena,drive,carup,carlook,village,rink,snow,home,furnish,door,npc,lastride,museum,fish,gear,legend,gacha,cats,tele,tips,carry,quiet'); localStorage.setItem('smash-anniv-intro', '1'); localStorage.setItem('smash-pingnews-seen', '1'); } catch { /* 무시 */ } });
    // 탁구대·배경이 안 바뀔 때 이유 가르기: 화면을 다 덮는 창이 있으면 main.js 루프가 3D를 쉬게 함
    const covered = () => page.evaluate(() => ['gacha-on', 'cover-on', 'photo-cover', 'news-cover', 'home-on'].filter((c) => document.body.classList.contains(c)).join(', ')).then((c) => (c ? ` — 화면을 덮는 창(${c})이 떠 있어서 3D가 쉬는 중` : ''));
    const errs = [];
    const page = await ctx.newPage();
    watch(page, '게임', errs);
    const flush = () => { const e = [...new Set(errs.splice(0))]; must(!e.length, '브라우저 오류:\n' + e.slice(0, 6).join('\n')); };

    await step('화면: 첫 화면 열기', 'screen', async () => {
      const t0 = Date.now();
      await page.goto(URL + '/?debug=1&intro=0'); // 86: window.__smash는 ?debug일 때만 노출
      await waitFor(page, () => window.__smash?.world, null, 60000, '게임 준비');
      await page.evaluate(() => { try { localStorage.setItem('smash-howto-seen', '1'); } catch {} document.querySelector('#howto')?.classList.add('hidden'); });
      const login = await page.isVisible('#login');
      must(login, '로그인 화면이 안 보여요');
      // 로그인 화면 배경도 광장 (plaza.md 19장 ⓐ'): 광장 그리기 + 카메라는 위에서 내려다봄 + 내 캐릭터 숨김 + 광장 채널엔 안 붙음
      await waitFor(page, () => window.__smash.world.plazaOn && window.__smash.plaza.view.focusP === 1 && window.__smash.world.camera.position.y > 5, null, 15000, '로그인 화면 뒤 광장');
      must(await page.evaluate(() => !window.__smash.plaza.pz.link && [...window.__smash.plaza.view.figs.values()].every((f) => !f.me || !f.c.group.visible)), '로그인 화면에서 광장 채널에 붙었거나 내 캐릭터가 보여요');
      flush();
      return `${((Date.now() - t0) / 1000).toFixed(1)}초`;
    });

    // 1. 화면 목록 ↔ 서버 목록
    await step('목록 맞추기: 아이템·업적 (화면 ↔ 서버)', 'screen2', async () => {
      if (PART === 'screen2' && !args.has('--no-sql') && (psql = findPostgres())) { // 나눠 돌릴 때: 서버 SQL 점검은 다른 컴퓨터에서 도니 여기서 목록용 DB를 만든다
        makeDb();
        for (const f of SQL_FILES) psql(DB, fs.readFileSync(path.join(ROOT, 'supabase', f), 'utf8'));
      }
      must(psql || !process.env.CHECK_PG || args.has('--no-sql'), 'CHECK_PG가 있는데 DB를 못 열었어요');
      const { items, achs, from } = sqlLists();
      const web = await page.evaluate(async () => {
        const I = await import('/src/items.js');
        const A = await import('/src/achievements.js');
        return {
          items: I.ITEMS.filter((it) => it.grade !== 'default').map((it) => ({ id: it.id, cat: it.cat, grade: it.grade, pool: it.pool || I.CATS[it.cat]?.pool, arena: it.arena })),
          defaults: Object.values(I.DEFAULTS),
          achs: A.ACHS.map((a) => ({ id: a.id, grade: a.grade })),
        };
      });
      const probs = [];
      for (const it of web.items) {
        const s = items.get(it.id);
        if (!s) probs.push(`${it.id}: items.js에는 있는데 SQL에 없음`);
        else if (s.grade !== it.grade || s.cat !== it.cat || s.pool !== it.pool) probs.push(`${it.id}: 화면 ${it.pool}/${it.cat}/${it.grade} ≠ 서버 ${s.pool}/${s.cat}/${s.grade}`);
      }
      const webIds = new Set(web.items.map((i) => i.id));
      for (const id of items.keys()) if (!webIds.has(id)) probs.push(`${id}: SQL에는 있는데 items.js에 없음 (뽑으면 화면에서 이름이 안 보임)`);
      for (const id of web.defaults) if (items.has(id)) probs.push(`${id}: 기본 아이템인데 SQL 표에 들어 있음`);
      const webA = new Map(web.achs.map((a) => [a.id, a.grade]));
      for (const [id, g] of webA) { if (!achs.has(id)) probs.push(`업적 ${id}: achievements.js에만 있음`); else if (achs.get(id) !== g) probs.push(`업적 ${id}: 별 ${g} ≠ 서버 ${achs.get(id)}`); }
      for (const id of achs.keys()) if (!webA.has(id)) probs.push(`업적 ${id}: SQL에만 있음`);
      // 목록 그림
      const thumbs = new Set(fs.readdirSync(path.join(ROOT, 'src', 'thumbs')).map((f) => f.replace(/\.webp$/, '')));
      for (const it of [...web.items.map((i) => i.id), ...web.defaults]) {
        if (/^(paddle|body|ball|table|emote)_/.test(it) && !thumbs.has(it)) probs.push(`${it}: 목록 그림 없음 → npm run thumbs`);
      }
      for (const it of web.items.filter((i) => i.cat === 'bg')) if (!fs.existsSync(path.join(ROOT, 'public', 'arenas', `${it.arena}.jpg`))) probs.push(`${it.id}: public/arenas/${it.arena}.jpg 없음`);
      must(!probs.length, probs.join('\n'));
      return `아이템 ${web.items.length}개, 업적 ${web.achs.length}개 일치 (${from} 기준), 목록 그림 있음`;
    });

    // 휴대폰(?mobile=1)과 쉬는 시간 알림(?clock=시각): 113(12/14) 쉬는 시간 +50% 폐기 → 쉬는 시간이어도 띠가 안 뜸
    await step('화면: 휴대폰 로비 · 쉬는 시간 알림', 'screen1', async () => {
      await page.evaluate(() => { window.__smashPause = true; }); // 앞 탭은 쉬게 — 느린 PC에서 두 탭이 같이 광장을 그리느라 로그인 화면이 60초를 넘겼음 (12/23)
      const p = await ctx.newPage();
      watch(p, '휴대폰', errs);
      let boost = '';
      try { // 실패해도 탭을 닫음 — 전에는 남은 탭이 계속 그려서 뒤 점검(뽑기·시안 페이지)까지 줄줄이 시간 초과 (12/23)
      const shown = async (q, sel) => {
        await p.goto(`${URL}/?debug=1&intro=0&acct=9&${q}`, { timeout: LOAD }); // 86: window.__smash는 ?debug일 때만 노출
        await waitFor(p, () => window.__smash?.world && !document.querySelector('#login').classList.contains('hidden'), null, LOAD, '로그인 화면 (' + q + ')');
        await p.fill('#login-nick', '점검폰');
        await guestIn(p);
        await waitFor(p, () => !document.querySelector('#lobby').classList.contains('hidden'), null, JOIN, '로비 (' + q + ')');
        return p.evaluate((s) => { const el = document.querySelector(s); return el.classList.contains('hidden') ? '' : el.textContent; }, sel);
      };
      const t = await shown('clock=09:53', '#break-banner');
      // 🎉 이번 주 +150% 기간(breaks.js BOOST, 12/13까지)에는 쉬는 시간 +50% 띠 대신 '이번 주 코인 +150%' 띠가 늘 보인다 → 그 기간엔 그 띠를 본다
      boost = await p.evaluate(async () => { const m = await import('/src/breaks.js'); const b = m.boostAt(); return b ? `+${b.pct}%` : ''; });
      if (boost) {
        must(t.includes(boost) && /이번 주 코인/.test(t) && /일 남음/.test(t), `이번 주 ${boost} 기간인데 알림이 이상해요: ` + t);
        must((await shown('mobile=1&clock=09:53', '#break-banner')).includes(boost), `휴대폰 로비에 이번 주 ${boost} 알림이 없어요`);
      } else {
        must(!t, '113: 쉬는 시간 +50%는 폐기됐는데 쉬는 시간(09:53)에 알림이 떠요: ' + t);
        must(!(await shown('mobile=1&clock=09:53', '#break-banner')), '113: 휴대폰 로비에 폐기된 쉬는 시간 알림이 떠요');
      }
      // 휴대폰은 사람 대결 탁구대 자리에 못 선다 (김제빵·관전·채팅만)
      await p.evaluate(() => window.__smash.plaza.sit(0, 0));
      must(await p.evaluate(() => document.body.classList.contains('mobile') && !window.__smash.plaza.pz.seat && /PC에서만/.test((document.querySelector('#mobile-why')?.textContent || '') + document.querySelector('#toast').textContent)), '휴대폰인데 탁구대 자리에 서져요'); // E-15: 처음 한 번은 안내 창, 그다음은 알림
      const off = await shown('clock=10:20', '#break-banner');
      must(boost ? off.includes(boost) : !off, boost ? `이번 주 ${boost} 띠가 쉬는 시간 밖(10:20)에 안 보여요` : '쉬는 시간이 아닌데 알림이 떠요');
      } finally {
        await p.close().catch(() => {});
        await page.evaluate(() => { window.__smashPause = false; }).catch(() => {});
      }
      flush();
      return (boost ? `이번 주 ${boost} 띠(09:53·10:20 모두)` : '09:53·10:20 모두 숨김(쉬는 시간 +50% 폐기)') + ' · 휴대폰은 자리에 못 섬';
    });

    // (12/13 사용자 요청) '손님으로 들어가서 혼자 하기 (김제빵 탁구대)' 화면 점검은 뺐다 — 느린 GitHub 점검 컴퓨터에서 걸어가는 시간이 20초를 넘겨 계속 빨간불(로컬에선 4초에 시작됨)

    await step('화면: 로그인(가짜 서버) → 꾸미기·랭킹', 'screen1', async () => {
      await page.evaluate(() => document.querySelector('#btn-me-menu')?.click());
      await page.evaluate(() => document.querySelector('#btn-logout')?.click());
      await waitFor(page, () => !document.querySelector('#login').classList.contains('hidden'), null, 10000, '로그인 화면');
      await page.fill('#login-nick', '점검봇');
      await page.fill('#login-pin', '1234');
      await page.click('#btn-login');
      await waitFor(page, () => !document.querySelector('#signup-form').classList.contains('hidden') || !document.querySelector('#lobby').classList.contains('hidden'), null, 10000, '가입 확인');
      if (await page.isVisible('#signup-form')) { await page.fill('#signup-pin', '1234'); await page.click('#btn-signup'); }
      // N-04(12/12): 새로 가입하면 '내 복구 코드' 화면이 먼저 뜸 → '적어 뒀어요' 체크 → 확인 (그 뒤 새 회원은 튜토리얼이 뜰 수 있음 → 닫기)
      await waitFor(page, () => !document.querySelector('#rec-show').classList.contains('hidden') && !document.querySelector('#pin-change').classList.contains('hidden') || !document.querySelector('#lobby').classList.contains('hidden'), null, 10000, '가입 뒤 복구 코드 화면 또는 로비');
      if (await page.isVisible('#rec-show')) {
        must(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test((await page.textContent('#rec-code')).trim()), '가입 뒤 복구 코드가 이상해요');
        await page.evaluate(() => { const c = document.querySelector('#rec-ok'); c.checked = true; c.dispatchEvent(new Event('change')); document.querySelector('#btn-rec-done').click(); });
      }
      await waitFor(page, () => !document.querySelector('#lobby').classList.contains('hidden'), null, 10000, '로그인 뒤 로비');
      await page.waitForTimeout(800);
      await page.evaluate(() => { try { localStorage.setItem('smash-howto-seen', '1'); } catch {} document.querySelector('#howto')?.classList.add('hidden'); });
      await waitFor(page, () => { const n = document.querySelectorAll('#lb-missions:not(.hidden) .lm-list li').length; return n === 3 || n === 5; }, null, 10000, "로비 '오늘의 미션' 카드 3~5줄");
      await page.evaluate(() => document.querySelector('#btn-closet').click());
      await waitFor(page, () => !document.querySelector('#dress').classList.contains('hidden') && document.querySelectorAll('#item-grid > *').length > 0, null, 15000, '옷장 아이템 목록');
      const n = await page.evaluate(() => document.querySelectorAll('#item-grid > *').length);
      await page.evaluate(() => document.querySelector('#tab-gacha').click());
      await page.waitForTimeout(300);
      await page.evaluate(() => document.querySelector('#btn-dress-back').click());
      await page.evaluate(() => document.querySelector('#btn-rank').click());
      await waitFor(page, () => !document.querySelector('#rank').classList.contains('hidden'), null, 10000, '랭킹 화면');
      await page.waitForTimeout(500);
      await page.evaluate(() => document.querySelector('#btn-rank-back').click());
      await waitFor(page, () => !document.querySelector('#lobby').classList.contains('hidden'), null, 15000, '랭킹 창 닫기 → 광장');
      flush();
      return `옷장 아이템 ${n}칸`;
    });

    // 화면 파일(src/ui/)마다 버튼이 제대로 연결됐는지: 뽑기·장착·칭호, 업데이트·치는 방법 창, PIN 바꾸기, 랭킹 탭
    await step('화면: 뽑기·장착·칭호·알림 창·PIN 화면', 'screen1', async () => {
      const vis = (sel) => page.evaluate((s) => !document.querySelector(s).classList.contains('hidden'), sel);
      const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
      await click('#btn-updates');
      must(await vis('#updates'), '업데이트 창이 안 열려요');
      await click('#btn-updates-close');
      await click('#btn-howto');
      must(await vis('#howto'), '치는 방법 창이 안 열려요');
      await click('#btn-howto-close');
      await click('#btn-me-menu');
      await click('#btn-pin');
      must(await vis('#pin-change'), 'PIN 바꾸기 화면이 안 열려요');
      await click('#btn-pin-cancel');
      must(await vis('#lobby'), 'PIN 화면에서 로비로 못 돌아와요');
      await click('#btn-rank');
      await waitFor(page, () => !document.querySelector('#rank').classList.contains('hidden'), null, 10000, '랭킹 화면');
      await click('#rank-tab-rally');
      await waitFor(page, () => document.querySelector('#rank-tab-rally').classList.contains('on') && !/불러오는/.test(document.querySelector('#rank-list').textContent), null, 10000, '최장 랠리 탭');
      await click('#btn-rank-back');
      // 꾸미기: 시험 코인 → 뽑기 10번 → 뽑은 것 장착 → 칭호 탭
      await click('#btn-closet');
      await waitFor(page, () => !document.querySelector('#dress').classList.contains('hidden') && document.querySelectorAll('#item-grid > *').length > 0, null, 15000, '옷장');
      await click('#tab-gacha');
      await click('#btn-test-coins');
      await waitFor(page, () => !document.querySelector('#btn-gacha-10').disabled, null, 10000, '뽑기 버튼 (시험 코인)');
      await click('#btn-gacha-10');
      // 광장 (plaza.md 7장 ⓒ): 꾸미기 창이 숨고 카메라가 뽑기방 문으로 들어간 뒤 가챠샵 화면으로
      must(await page.evaluate(() => document.body.classList.contains('pz-gacha') || !!window.__gachaTest?.active), '뽑기방 들어가기가 안 시작됐어요');
      // 가챠샵 화면: 손잡이 돌리기 → 캡슐 10개가 쟁반에 모이고 색이 오르면 '모두 열기' → (전설·신화는 직접 열어야 하니) 점검용으로 바로 결과 → 나가기
      await waitFor(page, () => ['turn', 'tap'].includes(window.__gachaTest?.mode), null, 30000, '뽑기 화면: 손잡이');
      await page.evaluate(() => window.__gachaTest.turn());
      await waitFor(page, () => window.__gachaTest?.mode === 'tap', null, 60000, '뽑기 화면: 캡슐 10개');
      await page.evaluate(() => [...document.querySelectorAll('#gacha-show .gs-btns button')].find((b) => b.dataset.act === 'all')?.click());
      await page.waitForTimeout(800);
      await page.evaluate(() => window.__gachaTest.finishNow());
      await waitFor(page, () => !!document.querySelector('#gacha-exit:not(.gs-hide)'), null, 10000, '뽑기 연출: 나가기 버튼');
      await click('#gacha-exit');
      // 12/15부터 나가기는 뒤 3D 그림 준비를 기다렸다 닫음(최대 1.5초, dress.js exitGacha) → 바로 보지 않고 잠깐 기다림
      await waitFor(page, () => !window.__gachaTest.active, null, 5000, '나가기를 눌러도 뽑기 연출 화면이 안 닫혀요');
      must(await page.evaluate(() => !document.body.classList.contains('pz-gacha')), '뽑기를 나가도 꾸미기 창이 숨어 있어요');
      await waitFor(page, () => document.querySelectorAll('#gacha-result > li').length === 10, null, 15000, '뽑기 10장');
      await waitFor(page, () => !document.querySelector('#btn-gacha-1').disabled, null, 15000, '뽑기 끝');
      await click('#tab-closet');
      const before = await page.evaluate(() => JSON.stringify(window.__smash.shop.myEquip()));
      // 가진 것 중 장착 안 한 카드 하나 누르기 (카테고리를 돌며 찾음)
      let equippedOne = false;
      for (const cat of ['paddle', 'head', 'face', 'body', 'ball', 'bg']) {
        await page.evaluate((c) => document.querySelector(`#cat-chips [data-cat="${c}"]`)?.click(), cat);
        await page.waitForTimeout(150);
        const ok = await page.evaluate(() => { const li = document.querySelector('#item-grid li.card:not(.locked):not(.on)'); if (li) li.click(); return !!li; });
        if (ok) { equippedOne = true; break; }
      }
      if (equippedOne) await waitFor(page, (b) => JSON.stringify(window.__smash.shop.myEquip()) !== b, before, 10000, '장착');
      await click('#tab-title');
      await waitFor(page, () => document.querySelectorAll('#pane-title li.ach').length > 0, null, 10000, '칭호 탭 업적 목록');
      const nAch = await page.evaluate(() => document.querySelectorAll('#pane-title li.ach').length);
      await click('#btn-dress-back'); // 창이 쏙 들어간 뒤(0.2초) 광장으로 (plaza.md 19장)
      await waitFor(page, () => !document.querySelector('#lobby').classList.contains('hidden'), null, 5000, '꾸미기에서 로비로 돌아오기');
      flush();
      return `뽑기 10장, ${equippedOne ? '장착 확인' : '장착할 새 아이템 없음'}, 업적 ${nAch}개`;
    });

    // 광장 로비 (docs/dev/plaza.md ①·③): 들어가면 광장, 탭 두 개가 서로 보임, 걷기(클릭 한 번 = 정보 한 번), 정해진 채팅, 가게 → 화면, 김제빵 도전 중, 40명 제한
    await step('화면: 광장 (탭 두 개) 걷기·채팅·가게', 'screen1', async () => {
      if (SKIP_TABS) { say('   (GitHub에서는 건너뜀 — 로컬에서 확인, safety.md 화면 점검 상태)'); return 'skip'; }
      await page.evaluate(() => { window.__smashPause = true; }).catch(() => {}); // 앞 단계 탭은 쉬게 (광장 20장이 무거워져 헤드리스에서 다른 탭이 멈춤)
      const opened = [];
      const mk = async (nick, acct) => {
        const p = await ctx.newPage();
        opened.push(p); // 만드는 도중 실패해도 finally에서 닫게
        watch(p, '광장 ' + nick, errs);
        await p.goto(URL + '/?debug=1&intro=0&teaser=0&acct=' + acct, { timeout: LOAD }); // 86: window.__smash는 ?debug일 때만 노출 · teaser=0: 연말 예고 상자(분수 위)가 명예의 전당 클릭을 가려서 (12/14 9시까지)
        await waitFor(p, () => window.__smash?.world && !document.querySelector('#login').classList.contains('hidden'), null, LOAD, '광장 탭 준비');
        // 치는 방법 창은 본 걸로 (랭킹 건물 클릭을 가림)
        await p.evaluate(async () => { const { LATEST_UPDATE } = await import('/src/updates.js'); try { localStorage.setItem('smash-howto-seen', '1'); localStorage.setItem('smash-updates-seen', LATEST_UPDATE); } catch {} document.querySelector('#howto')?.classList.add('hidden'); });
        await p.fill('#login-nick', nick);
        await guestIn(p);
        await waitFor(p, () => window.__smash.world.plazaOn && document.querySelector('#lobby').classList.contains('plaza-on'), null, JOIN, '로그인 뒤 광장');
        return p;
      };
      // 앞 단계의 로그인 탭도 광장에 서 있을 수 있어서 인원 수가 아니라 서로의 id로 확인
      let sunOk = [];
      try {
      const a = await mk('광장가', 7), b = await mk('광장나', 8);
      const idOf = (p) => p.evaluate(() => [...window.__smash.plaza.view.figs.entries()].find(([, f]) => f.me)[0]);
      const aId = await idOf(a), bId = await idOf(b);
      await waitFor(a, (id) => window.__smash.plaza.pz.people.has(id) && /[2-9]명/.test(document.querySelector('#pz-count').textContent), bId, JOIN, '서로 보임 (광장 인원)')
        .catch(async (e) => { throw new Error(`${e.message}\n  찾는 b = ${bId} · b 탭: ${await tabInfo(b)}\n  방장 탭: ${await tabInfo(page)}`); });
      await waitFor(b, (id) => window.__smash.plaza.pz.people.has(id), aId, JOIN, '서로 보임 (반대쪽)');
      must(await a.evaluate(() => window.__smash.world.arena.root.visible === false && !window.__smash.world.table.visible), '광장인데 옛 배경·탁구대가 보여요');
      // 시간·날씨 (src/plazaSky.js): 표시 글자, 대구 해 뜨는/지는 시각이 그럴듯한지
      await waitFor(a, () => /(아침|한낮|오후|일몰|저녁|밤) · (맑음|흐림|비|눈) · 대구/.test(window.__smash.plaza.sky.label()), null, JOIN, '광장 시간·날씨 표시');
      sunOk = await a.evaluate(async () => {
        const { sunTimes } = await import('/src/plazaSky.js');
        const w = sunTimes(new Date('2026-12-21T03:00:00Z')), s = sunTimes(new Date('2026-06-21T03:00:00Z'));
        return [w.rise, w.set, s.rise, s.set].map((m) => +(m / 60).toFixed(2));
      });
      must(sunOk[0] > 7.2 && sunOk[0] < 7.7 && sunOk[1] > 17 && sunOk[1] < 17.5 && sunOk[2] > 5 && sunOk[2] < 5.4 && sunOk[3] > 19.5 && sunOk[3] < 19.9, '대구 일출·일몰 계산이 이상해요: ' + sunOk.join(', '));
      // 걷기: b가 바닥을 클릭 → a 화면에서 b가 그곳까지 걸어감
      const to = await b.evaluate(() => { window.__smash.plaza.walkTo([4, 6]); return window.__smash.plaza.pz.myW.to; });
      await waitFor(a, ([id, x, z]) => { const f = window.__smash.plaza.view.figs.get(id); return f && Math.hypot(f.c.group.position.x - x, f.c.group.position.z - z) < 0.1; }, [bId, to[0], to[1]], 15000, '상대 화면에서 걸어간 곳에 도착');
      // 건물 안으로는 못 들어감 (가게 앞에서 멈춤)
      // 자리는 campusLayout.js에서 읽음 (12/26 새 광장 섬부터 — 숫자를 여기 직접 적지 않기)
      const clip = await b.evaluate(async () => {
        const { SHOP_SPOTS, toWorld } = await import('/src/campusLayout.js');
        const pz = window.__smash.plaza.pz;
        return SHOP_SPOTS.map((o) => {
          window.__smash.plaza.walkTo([o.x, o.z]);
          const e = pz.route.length ? pz.route[pz.route.length - 1] : pz.myW.to;
          return [o.id, +Math.hypot(e[0] - o.x, e[1] - o.z).toFixed(2)];
        });
      });
      must(clip.every(([, d]) => d > 1.8 && d < 9), '가게 건물 안으로 걸어 들어가거나 가게 앞까지 못 가요 (가게 가운데에서 떨어진 m): ' + JSON.stringify(clip));
      // 낚시터(fishing.md 12장·14장 1b): 광장 ↔ 전망대 밑 판은 돌계단(데크 서쪽·동쪽 2개, 가까운 쪽)으로만, 바닥 높이 · 데크에서 판으로 뛰어내리기·바다·항구로 걷기 막힘 · ㄷ자 양 팔 끝까지 걸어감
      // (판 서쪽 z 39.5~45.5는 🐋 대어잡이 부두 연결로라 걸어감 → 바다 막힘은 그 밖 z 46에서 · 12/1부터 광장 밖 동쪽 풀밭(x ~31)도 걸어감 — props.md 잔디 걷기)
      const pier = await b.evaluate(async () => {
        const m = await import('/src/plazaView.js'), { PLAZA } = await import('/src/arena-plaza.js'), { PIER, STAIRS } = await import('/src/campusLayout.js'), h = (p) => +PLAZA.heightAt(p[0], p[1]).toFixed(2);
        // 길을 0.1m씩 따라가며 어느 계단을 밟는지 + 계단 없이 광장 ↔ 판을 뛰어내리는 곳(높이가 갑자기 바뀜)이 없는지
        const go = (a, b) => {
          const pts = [a, ...m.planWalk(a, b)], st = new Set(); let jump = 0, py = null;
          for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.1)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; if (Math.abs(z - PIER.z0) < 0.02) continue; /* 계단 맨 위 1cm 틈 */ const y = PLAZA.heightAt(x, z), S = STAIRS.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1); if (S) st.add(S.side); if (py != null) jump = Math.max(jump, Math.abs(y - py)); py = y; } }
          const e = pts.at(-1); return { st: [...st].join(), jump: +jump.toFixed(2), miss: +Math.hypot(e[0] - b[0], e[1] - b[1]).toFixed(2) };
        };
        return { down: go([0, 30], [8, 43]), up: go([8, 43], [0, 30]), downE: go([20, 30], [19, 44.5]), upE: go([20, 44.5], [20, 30]), armW: go([8, 44], [-4, 56]), armE: go([12, 30], [26, 56]), dock: go([2, 44.8], [-9, 44.8]),
          y: PIER.y, hDeck: h([11, 36]), hMid: h([20, 41]), hMidW: h([2, 41]), hPier: h([8, 43]), hPierW: h([1.5, 44.5]), jump: m.clipWalk([11, 37], [11, 43])[1], sea: m.planWalk([12, 44], [12, 60]).at(-1)[1], westSea: m.clipWalk([-4, 46], [-9, 46])[0], on: PLAZA.onPier(8, 43) && PLAZA.onPier(2, 44.5) && PLAZA.onPier(-4, 56) && PLAZA.onPier(26, 50) && !PLAZA.onPier(11, 50) && !PLAZA.onPier(11, 36) && !PLAZA.onPier(2, 41) };
      });
      const walkOk = (r, side) => r.miss < 0.4 && r.jump < 0.6 && (side == null || r.st === side);
      must(walkOk(pier.down, 'west') && walkOk(pier.up, 'west') && walkOk(pier.downE, 'east') && walkOk(pier.upE, 'east'), '낚시터 계단 길(서쪽·동쪽)이 이상해요: ' + JSON.stringify(pier));
      must(pier.hDeck === 0.25 && pier.hMid < -0.4 && pier.hMid > pier.y && pier.hMidW === pier.hMid && pier.hPier === +pier.y.toFixed(2) && pier.hPierW === pier.hPier && pier.jump < 39.5 && pier.sea < 46.7 && pier.westSea > -6.3 && walkOk(pier.armW) && walkOk(pier.armE) && walkOk(pier.dock) && pier.on, '낚시터(ㄷ자 선착장 14장 1b) 높이·막힘이 이상해요: ' + JSON.stringify(pier));
      // 광장 낚시 (fishing.md 12장): 판 위 '🎣 낚시하기' → 그 자리에서 낚시 · 다른 사람에게 찌가 보임 · 잡으면 말풍선 · 그만하기
      const bHome = await b.evaluate(() => window.__smash.plaza.pz.myW.to.slice());
      await b.evaluate(() => window.__smash.plaza.walkTo([9, 43.6]));
      // 버튼은 걷다 잠깐 멈춰도 뜰 수 있어서(느린 PC) 끝까지 걸어와 선 뒤에 누른다 — 낚시는 지금 서 있는 자리에서 시작
      await waitFor(b, () => { const f = [...window.__smash.plaza.view.figs.values()].find((g) => g.me); return f?.disp && Math.hypot(f.disp[0] - 9, f.disp[1] - 43.6) < 0.2 && !document.querySelector('#fish-start').classList.contains('hidden'); }, null, 40000, '낚시 판 그 자리에 서서 낚시하기 버튼');
      // 판 위에서 판 바닥을 누르면 그 자리 (높이 0 평면이 아니라 낮은 판 바닥 — 예전엔 그 위 빈 공중이 눌림)
      const pierPick = await b.evaluate(async () => {
        const { PIER } = await import('/src/campusLayout.js');
        const { world, plaza } = window.__smash, cam = world.camera, rc = world.renderer.domElement.getBoundingClientRect();
        // 선착장엔 고양이(누를 수 있는 물체 = extra)가 돌아다녀서 마침 그 앞을 지나면 고양이가 눌린다 → 그때만 옆 자리로 다시
        return [[6, 44.5], [12, 44.8]].map(([x0, z0]) => {
          let last = null;
          for (const [dx, dz] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.5]]) {
            const x = x0 + dx, z = z0 + dz;
            const v = cam.position.clone().set(x, PIER.y, z).project(cam), h = plaza.view.pick(rc.left + (v.x + 1) / 2 * rc.width, rc.top + (1 - v.y) / 2 * rc.height);
            if (h?.ground && Math.hypot(h.ground[0] - x, h.ground[1] - z) < 0.2) return 'ok';
            last = JSON.stringify(h);
            if (!h?.extra) break;
          }
          return last;
        });
      });
      must(pierPick.every((r) => r === 'ok'), '낚시 판 바닥을 눌러도 그 자리가 안 눌려요: ' + pierPick.join(', '));
      await b.evaluate(() => document.querySelector('#fish-start').click());
      await waitFor(b, () => window.__smash.fish.on && document.body.classList.contains('fishing-on'), null, JOIN, '광장 낚시 시작');
      must(await b.evaluate(() => { const S = window.__smash.fish.F.S; return Math.abs(S.standX - 9) < 0.3 && Math.abs(S.standZ - 43.6) < 0.3; }), '누른 자리에서 낚시가 시작되지 않아요');
      await b.evaluate(() => window.__smash.fish.F.dbg.cast(0, 0.5));
      await waitFor(a, (id) => { const o = window.__smash.fish.others.get(id); return o && o.bob.visible; }, bId, 20000, '다른 사람 화면에 낚시 찌');
      // 진단: a 화면 명단에서 b가 잠깐 빠지는지 (GitHub 점검 PC에서 b가 15초 넘게 멈추면 a가 'b 나감'으로 봐서 잡기 신호를 버리는지 확인용)
      await a.evaluate((id) => { const t0 = performance.now(); window.__gone = []; window.__goneT = setInterval(() => { if (!window.__smash.plaza.pz.people.has(id)) window.__gone.push(Math.round((performance.now() - t0) / 100) / 10); }, 200); }, bId);
      await b.bringToFront(); // 잡기 연출은 그려야 흘러감 (헤드리스는 뒤 탭을 거의 안 그림)
      await waitFor(b, () => window.__smash.fish.F.S.mode === 'wait' && window.__smash.fish.F.dbg.landNow(), null, JOIN, '바로 잡기');
      await waitFor(b, () => window.__smash.fish.F.S.mode === 'result', null, JOIN, '잡기 연출 끝');
      // a 화면을 볼 동안은 a를 앞으로 (GitHub 점검 PC의 브라우저는 b를 앞으로 가져오면 a의 화면 갱신이 멈춰 이 확인이 안 끝났음) → 확인 뒤 b를 다시 앞으로
      await a.bringToFront();
      await waitFor(a, (id) => performance.now() / 1000 - (window.__smash.plaza.view.figs.get(id)?.bubT ?? -99) < 120, bId, JOIN, '잡으면 다른 사람 화면에 말풍선') // 최근에 뜬 말풍선 (느린 PC는 잡기 연출이 길어서 넉넉히)
        .catch(async (e) => { throw new Error(`${e.message}\n  a 화면 상태 ${await a.evaluate(() => document.visibilityState)} · b 말풍선 ${await a.evaluate((id) => JSON.stringify({ bubT: window.__smash.plaza.view.figs.get(id)?.bubT, now: performance.now() / 1000, 명단에서빠진때: window.__gone.slice(0, 20) }), bId)}`); });
      await a.evaluate(() => clearInterval(window.__goneT));
      await b.bringToFront();;
      await b.evaluate(() => document.querySelector('#fish-stop').click());
      await waitFor(a, (id) => { const o = window.__smash.fish.others.get(id); return !window.__smash.plaza.pz.people.get(id)?.fi && (!o || !o.bob.visible); }, bId, 15000, '그만하면 다른 사람 화면에서 찌 사라짐');
      // 계단·선착장에서는 탁구채 대신 낚싯대를 들고 다님 (11/26): 그만해도 판 위니까 낚싯대, 광장으로 올라가면 탁구채
      must(await a.evaluate((id) => window.__smash.fish.others.has(id) && !window.__smash.plaza.view.figs.get(id).c.blade.visible, bId), '선착장에 선 사람이 낚싯대를 안 들고 있어요');
      must(await b.evaluate(() => !window.__smash.fish.on && !document.body.classList.contains('fishing-on')), '그만하기가 안 돼요');
      await b.evaluate((pt) => window.__smash.plaza.walkTo(pt), bHome); // 원래 자리로 (뒤 점검의 클릭을 가리지 않게)
      await waitFor(b, (pt) => Math.hypot(window.__smash.plaza.pz.myW.to[0] - pt[0], window.__smash.plaza.pz.myW.to[1] - pt[1]) < 0.3 && !window.__smash.plaza.pz.route.length, bHome, JOIN, '원래 자리로');
      await b.waitForTimeout(4000); // 마지막 구간을 다 걸을 때까지
      await waitFor(a, (id) => !window.__smash.fish.others.has(id), bId, JOIN, '광장으로 올라가면 다시 탁구채');
      // 📖 낚시 길잡이 책 (계단 옆): 광장 누를 곳에 있고, 팁 창이 탭 4개(초·중·고급·고양이)로 열리고 닫힘
      const fb = await b.evaluate(async () => {
        const { PLAZA } = await import('/src/arena-plaza.js'), m = await import('/src/games/tips/tipsWin.js'); m.openTips(document.body, 'fishing', { level: 2 });
        const el = document.querySelector('.tp'), r = [!!PLAZA.spots.find((x) => x.id === 'fishBoard'), el.querySelectorAll('.tp-tabs button').length, el.querySelectorAll('.tp-list li').length, el.querySelector('.tp-go').textContent]; el.querySelector('.tp-go').click(); return [...r, !document.querySelector('.tp')];
      });
      must(fb.join() === 'true,4,3,다 봤어요,true', '낚시 길잡이 책이 이상해요: ' + fb.join());
      await a.bringToFront();
      // 카메라가 건물 바로 앞(클릭 상자 안)에 있어도 바닥을 누르면 바닥, 옆 가게를 누르면 그 가게 (plaza.md 클릭)
      const camPick = await b.evaluate(async () => {
        const { SHOP_SPOTS, toWorld, heightAt: PLAZA_Y } = await import('/src/campusLayout.js');
        const { world, plaza } = window.__smash, v = plaza.view, cam = world.camera, R = SHOP_SPOTS.find((o) => o.id === 'rank'), C = SHOP_SPOTS.find((o) => o.id === 'closet');
        const p0 = cam.position.clone(), q0 = cam.quaternion.clone();
        // 카메라를 명예의 전당 문 앞(클릭 상자 안)에 두고: 앞 바닥을 누르면 바닥, 옷장을 누르면 꾸미기
        const [cx, cz] = toWorld(R, 0, 4), [gx, gz] = toWorld(R, 1.2, 5.6), [sx, sz] = toWorld(C, 0, 2.2);
        cam.position.set(cx, 2.2 + PLAZA_Y(cx, cz), cz); cam.lookAt(gx, PLAZA_Y(gx, gz), gz); cam.updateMatrixWorld();
        const ground = v.pick(...world.toScreen(gx, PLAZA_Y(gx, gz), gz));
        cam.lookAt(sx, 2.2, sz); cam.updateMatrixWorld();
        const shop = v.pick(...world.toScreen(sx, 2.2, sz));
        cam.position.copy(p0); cam.quaternion.copy(q0); cam.updateMatrixWorld();
        return [ground && Object.keys(ground)[0], shop?.shop?.id];
      });
      must(camPick[0] === 'ground' && camPick[1] === 'closet', '카메라가 건물 앞에 있을 때 클릭이 이상해요: ' + camPick.join(', '));
      // 정해진 채팅: 목록 번호만, 2초에 한 번
      const said = await b.evaluate(() => ['301', '302'].map((c) => window.__smash.plaza.say(c))); // 301 = 🏓 한 판 할래요? (ui/plazaChat.js, 12/17부터 세 자리 번호)
      await waitFor(a, (id) => window.__smash.plaza.view.figs.get(id)?.bub.visible, bId, JOIN, '상대 머리 위 말풍선');
      must(said[0] === true && said[1] === false, '말하고 바로 또 말할 수 있어요 (2초에 한 번): ' + said.join(', '));
      // 가게: 랭킹 건물을 클릭 → 걸어가서 랭킹 화면 → 돌아오면 다시 광장
      await a.evaluate(() => { document.querySelector('#lb-free')?.classList.add('hidden'); document.querySelector('#updates')?.classList.add('hidden'); });
      // 명예의 전당 (plaza.md 8장: 본관 앞 가운데, z −7.5). 내가 선 자리에 따라 🎄 트리가 가운데를 가림(12/14부터) → 건물에서 안 가려진 곳을 찾아 누름
      //  → 새 섬에서는 처음 자리에서 등지고 있을 수 있어서, 먼저 가게 앞으로 걸어가 가게 쪽을 봄
      await a.evaluate(async () => { const { SHOP_SPOTS, toWorld } = await import('/src/campusLayout.js'); const R = SHOP_SPOTS.find((o) => o.id === 'rank'); window.__smash.plaza.walkTo(toWorld(R, 1, 9)); });
      await waitFor(a, () => { const f = [...window.__smash.plaza.view.figs.values()].find((g) => g.me), pz = window.__smash.plaza.pz; return !pz.route.length && Math.hypot(f.c.group.position.x - pz.myW.to[0], f.c.group.position.z - pz.myW.to[1]) < 0.2; }, null, 40000, '명예의 전당 앞까지 걷기');
      const pt = await a.evaluate(async () => {
        const { SHOP_SPOTS, toWorld } = await import('/src/campusLayout.js'), R = SHOP_SPOTS.find((o) => o.id === 'rank');
        const { world, plaza } = window.__smash; let first = null;
        for (let i = 0; i < 24; i++) { // 화면에 안 보이면 조금씩 둘러봄
          for (const y of [2.2, 3.2, 1.2, 4.2]) for (const lx of [0, 2, -2, 3, -3]) {
            const s = world.toScreen(...(([x, z]) => [x, y, z])(toWorld(R, lx, 1)));
            first ||= s;
            if (s && document.elementFromPoint(s[0], s[1])?.id === 'c' && plaza.view.pick(s[0], s[1])?.shop?.id === 'rank') return s;
          }
          const c = document.querySelector('#c'), ev = (t, x) => c.dispatchEvent(new PointerEvent(t, { pointerId: 9, bubbles: true, clientX: x, clientY: 360, button: 0, buttons: t === 'pointerup' ? 0 : 1, pointerType: 'mouse' }));
          ev('pointerdown', 600); for (let k = 1; k <= 6; k++) ev('pointermove', 600 + k * 15); ev('pointerup', 690);
          await new Promise((r) => setTimeout(r, 700));
        }
        return first || [640, 360];
      });
      const under = await a.evaluate((pt) => { const el = document.elementFromPoint(pt[0], pt[1]), h = window.__smash.plaza.view.pick(pt[0], pt[1]); return `누른 곳: ${el ? el.id || el.tagName + '.' + el.className : '없음'} · 3D ${h ? h.shop?.id || h.spot?.id || JSON.stringify(h).slice(0, 80) : '없음'}`; }, pt);
      const rankWarn = []; a.on('console', (m) => { if (/\[rank\]/.test(m.text())) rankWarn.push(m.text().slice(0, 200)); });
      await a.mouse.click(pt[0], pt[1]);
      await waitFor(a, () => !document.querySelector('#rank').classList.contains('hidden'), null, JOIN, '랭킹 가게 → 랭킹 화면')
        .catch(async (e) => { throw new Error(`${e.message}\n  ${under} · 걷기 ${await a.evaluate(() => JSON.stringify([window.__smash.plaza.pz.myW, window.__smash.plaza.pz.route, '도착하면 할 일 남음 ' + !!window.__smash.plaza.pz.pending, '랭킹 코드 받기(ms) ' + performance.getEntriesByType('resource').filter((r) => /ui\/rank\.js/.test(r.name)).map((r) => Math.round(r.duration)).join('/')]))} · 경고 ${rankWarn.slice(-3).join(' / ')}`); });
      must(await a.evaluate(() => !!window.__smash.plaza.pz.link), '랭킹 화면을 보는 동안 광장에서 빠졌어요');
      // 화면 전환 (plaza.md 19장): 랭킹 창 뒤에도 광장 그대로 + 카메라가 시상대로 날아감, 걷기 클릭은 꺼짐
      await waitFor(a, () => window.__smash.world.plazaOn && window.__smash.plaza.view.focusP > 0.99, null, JOIN, '랭킹 창 뒤에 광장 + 카메라가 시상대로');
      must(await a.evaluate(async () => { const { WIN_CAM } = await import('/src/ui/plazaWinCam.js'); const [x, y, z] = WIN_CAM.rank.pos; return window.__smash.world.camera.position.distanceTo({ x, y, z }) < 0.6; }), '랭킹 카메라가 명예의 전당 앞이 아니에요');
      await a.evaluate(() => document.querySelector('#btn-rank-back').click());
      await waitFor(a, () => window.__smash.world.plazaOn && !document.querySelector('#lobby').classList.contains('hidden') && window.__smash.plaza.view.focusP === 0, null, JOIN, '랭킹 → 광장 (카메라가 내 뒤로)');
      // 광장 20장 ② 눌러서 되는 곳: 빵집 → 김제빵 말풍선, 시계탑 → 쉬는 시간 알림, 시계 글자, 데크 위 높이
      const spotOk = await a.evaluate(async () => {
        const { PLAZA } = await import('/src/arena-plaza.js');
        const { boardsDebug } = await import('/src/ui/plazaBoards.js');
        const P = window.__smash.plaza, sp = (id) => PLAZA.spots.find((x) => x.id === id);
        P.spot(sp('bakery'), [0, 2, 3]);
        P.spot(sp('clock'), [0, 3, 1]);
        const toast = document.querySelector('#toast').textContent;
        await new Promise((r) => setTimeout(r, 1500));
        const k = boardsDebug.keys, o = boardsDebug.objs;
        return { toast, faces: o.faces.length, plate: !!o.plate, keys: !!(k.clockKey && k.plateKey), deckH: PLAZA.heightAt(13, 34), groundH: PLAZA.heightAt(0, 30) };
      });
      must(/쉬는 시간|주말|다음|끝/.test(spotOk.toast), '시계탑을 눌렀는데 쉬는 시간 안내가 안 나와요: ' + spotOk.toast);
      must(spotOk.faces === 4 && spotOk.plate && spotOk.keys, '시계탑 글자판을 못 찾았거나 안 그려요: ' + JSON.stringify(spotOk));
      must(spotOk.deckH > 0.2 && Math.abs(spotOk.groundH) < 0.2, '전망대 데크 높이가 이상해요');
      // 걷는 길이 탁구대에 막히면 모서리를 돌아서 간다 (1번 탁구대 건너편 자리 → 탁구대 앞에서 멈추지 않음)
      const around = await b.evaluate(async () => {
        const { planWalk } = await import('/src/plazaView.js');
        const [x, z] = (await import('/src/campusLayout.js')).TABLE_SPOTS[0];
        return planWalk([x + 4, z], [x - 4, z]).length; // 1번 탁구대
      });
      must(around >= 2, '탁구대를 돌아가는 길을 못 찾아요');
      // ③ 김제빵 탁구대: b가 혼자 하기를 시작하면 a 화면에선 b 캐릭터가 사라지고 '🔥 1명 도전 중', 끝나면 다시 보임
      await b.evaluate(() => window.__smash.plaza.kim());
      await waitFor(b, () => { const x = [...document.querySelectorAll('#kc-win [data-d="rally"]')][0]; x?.click(); return !!x; }, null, JOIN, '김제빵 탁구대 → 고르는 창 [랠리 연습]');
      await waitFor(b, () => window.__smash.game?.mode === 'ai' && window.__smash.plaza.pz.link, null, JOIN, '김제빵 탁구대 → 혼자 하기 (광장 채널은 그대로)');
      await waitFor(a, (id) => window.__smash.plaza.kimN === 1 && !window.__smash.plaza.view.figs.has(id) && window.__smash.plaza.view.kimN === 1, bId, 15000, "상대 화면: 도전자는 안 보이고 '🔥 1명 도전 중'");
      await b.evaluate(() => document.querySelector('#exit').click());
      await waitFor(a, (id) => window.__smash.plaza.kimN === 0 && window.__smash.plaza.view.figs.has(id), bId, JOIN, '혼자 하기를 끝내면 다시 광장에 보임');
      // ⑤ 모집 알림·콕 집어 초대: a가 1번 탁구대에 서서 '구해요' → b 화면 위 띠 / a가 b를 눌러 초대 → b 수락 → 같은 탁구대
      await a.evaluate(() => window.__smash.plaza.sit(0, 0));
      await waitFor(b, () => window.__smash.plaza.state(0).n === 1, null, JOIN, 'b 화면에 a가 1번 탁구대에 섬');
      await a.evaluate(() => window.__smash.plaza.call());
      await waitFor(b, () => !document.querySelector('#pz-call').classList.contains('hidden') && /1번 탁구대/.test(document.querySelector('#pz-call').textContent), null, 10000, "b 화면에 '1번 탁구대 … 구해요!' 띠");
      must(await a.evaluate(() => document.querySelector('#pz-table [data-pzt="call"]').disabled), "'구해요'를 보낸 뒤 15초 동안 버튼이 잠기지 않아요");
      await a.evaluate((id) => { window.__smash.plaza.person(id); window.__smash.plaza.invite(); }, bId);
      await waitFor(b, () => !document.querySelector('#pz-invite').classList.contains('hidden'), null, JOIN, 'b가 초대를 받음');
      await b.evaluate(() => document.querySelector('#pz-invite [data-ok]').click());
      await waitFor(a, () => window.__smash.plaza.state(0).n === 2, null, JOIN, '초대 수락 → 같은 탁구대에 섬');
      await b.evaluate(() => window.__smash.plaza.unseat());
      await a.evaluate(() => window.__smash.plaza.unseat());
      // 김제빵 부르기 (사람 3명 흉내: 가짜 두 명을 같은 탁구대에) → 김제빵 자리·뛰어오기 → 사람이 줄면 돌아감
      const kimOk = await a.evaluate(async () => {
        const P = window.__smash.plaza, me = [...P.view.figs.entries()].find(([, f]) => f.me)[0], now = Date.now();
        P.sit(2, 0);
        let two = true; // 진짜 광장 명단이 와도 가짜 두 명이 계속 있게 (0.2초마다 다시)
        const fk = () => {
          P.fakeList([{ id: me, nick: 'me', at: P.pz.at }, { id: 'kf1', nick: '가짜1', at: 1 }, ...(two ? [{ id: 'kf2', nick: '가짜2', at: 1 }] : [])]);
          P.fakeState({ k: 'st', id: 'kf1', w: { from: [-10, 4], to: [-10, 4], t: now }, seat: { t: 2, s: 1, at: now + 5 } });
          if (two) P.fakeState({ k: 'st', id: 'kf2', w: { from: [-6, 4], to: [-6, 4], t: now }, seat: { t: 2, s: 2, at: now + 6 } });
          else P.fakeState({ k: 'st', id: 'kf2', w: { from: [-6, 4], to: [-6, 4], t: now }, seat: null });
        };
        fk();
        const iv = setInterval(fk, 200);
        P.pz.callT[2] = now - 11000;
        let btn = false;
        for (let i = 0; i < 40 && !btn; i++) { await new Promise((r) => setTimeout(r, 150)); btn = !!document.querySelector('#pz-table [data-pzt="kim"]'); } // 느린 PC: 자리 판이 다시 그려질 때까지
        fk(); // 진짜 광장 명단이 그사이 가짜를 덮었을 수 있어서 바로 앞에 다시
        P.callKim();
        await new Promise((r) => setTimeout(r, 400));
        fk();
        const s = P.state(2), kimSeat = s.seats.findIndex((x) => x?.kim);
        const runner = P.view.kimRuns;
        // 사람이 2명이 되면 2.5초 뒤 김제빵이 돌아감
        two = false;
        // 게임은 화면을 그릴 때마다 확인(renderTables → kimCheck)해서 2.5초가 지나면 돌려보냄 → 느린 PC는 화면 1장이 몇 초라 넉넉히 15초까지 (되면 바로 넘어감)
        for (let i = 0; i < 100 && !P.pz.kim?.bye; i++) await new Promise((r) => setTimeout(r, 150));
        const bye = !!P.pz.kim?.bye;
        clearInterval(iv);
        P.unseat();
        return { btn, kimSeat, runner, bye };
      });
      must(kimOk.btn && kimOk.kimSeat === 3 && kimOk.runner === 1 && kimOk.bye, '김제빵 부르기가 이상해요: ' + JSON.stringify(kimOk));
      // 김제빵 자리는 방장 PC의 경기 로직이 대신 침 (스스로 토스·서브)
      const botOk = await a.evaluate(async () => {
        const { Match } = await import('/src/match.js');
        const evs = [];
        const m = new Match({ mode: '2v2', emit: (e) => evs.push(e.type + ':' + (e.side ?? '') + ':' + (e.slot ?? '')), bots: [{ side: 1, slot: 1 }] });
        m.turn = 3; m.server = 1; m.readyServe(0);
        for (let t = 0; t < 4; t += 0.02) m.update(t);
        return evs.join(' ');
      });
      must(/toss:1:1/.test(botOk) && /shot:1:1/.test(botOk), '김제빵 자리가 스스로 서브를 안 해요: ' + botOk);
      // 40명 제한: 먼저 온 40명 뒤에 내가 있으면 '꽉 찼어요' → 혼자 광장 (광장 채널에서 빠짐)
      await a.evaluate(() => {
        const me = window.__smash.plaza.pz;
        const list = Array.from({ length: 40 }, (_, i) => ({ id: 'x' + i, nick: 'n' + i, at: 1, w: { from: [0, 0], to: [0, 0], t: 1 } }));
        window.__smash.plaza.fakeList([...list, { id: [...window.__smash.plaza.view.figs.entries()].find(([, f]) => f.me)[0], nick: 'me', at: me.at, w: me.myW }]);
      });
      await waitFor(a, () => window.__smash.plaza.pz.full && !window.__smash.plaza.pz.link && /꽉 찼어요/.test(document.querySelector('#pz-count').textContent), null, JOIN, '41번째는 광장 채널에 못 들어감');
      } finally { for (const p of opened) await p.close().catch(() => {}); } // 실패해도 탭을 닫아 다음 점검이 느려지지 않게
      flush();
      // 날씨 흉내 (?wx=snow&sky=night): 눈이 내리고 밤 하늘
      const n = await ctx.newPage();
      watch(n, '광장 밤 눈', errs);
      try {
        await n.goto(URL + '/?debug=1&intro=0&acct=6&wx=snow&sky=night', { timeout: LOAD }); // 86: window.__smash는 ?debug일 때만 노출
        await waitFor(n, () => window.__smash?.world && !document.querySelector('#login').classList.contains('hidden'), null, LOAD, '밤·눈 탭 준비');
        await n.fill('#login-nick', '눈사람');
        await guestIn(n);
        await waitFor(n, () => window.__smash.plaza.sky && /밤 · 눈/.test(window.__smash.plaza.sky.label()), null, JOIN, '밤·눈 표시');
        must(await n.evaluate(() => window.__smash.world.plaza.snowLayer.visible && window.__smash.world.scene.background.getHSL({}).l < 0.4), '눈 쌓임·밤 하늘이 안 보여요');
      } finally { await n.close(); }
      return '서로 보임 · 걷기 · 돌아가기 · 말풍선 · 랭킹 가게 · 김제빵 도전 중 · 구해요 알림·초대·김제빵 부르기 · 40명 제한 · 시간·날씨 (대구 일출 ' + sunOk[0] + '시)';
    });

    // 광장 탁구대 (docs/dev/plaza.md ②): 자리에 서기 → 준비 → VS 소개 → 경기(광장 채널에서 빠짐) → 관전 → 끝나면 광장 + '한 판 더' → 다시 시작
    // 같은 칸 다툼(먼저 선 사람), 자리 비움(1분)도
    await step('화면: 광장 탁구대 1대1 (탭 두 개) 서기 → 준비 → 경기 → 한 판 더 · 경기장 거품 관전', 'screen1', async () => {
      if (SKIP_TABS) { say('   (GitHub에서는 건너뜀 — 로컬에서 확인, safety.md 화면 점검 상태)'); return 'skip'; }
      await page.evaluate(() => { window.__smashPause = false; }); // 이 단계는 앞 단계 탭이 방장
      const guest = await ctx.newPage();
      watch(guest, '참가자', errs);
      let viewer = null;
      try { // 참가자 탭 준비 중 실패해도 finally에서 닫게
      await guest.goto(URL + '/?debug=1&intro=0&acct=2', { timeout: LOAD }); // 86: window.__smash는 ?debug일 때만 노출
      await waitFor(guest, () => window.__smash?.world, null, LOAD, '참가자 탭 준비');
      await guest.evaluate(() => document.querySelector('#howto')?.classList.add('hidden'));
      await guest.fill('#login-nick', '점검참가');
      await guestIn(guest);
      await waitFor(guest, () => window.__smash.plaza.pz.link, null, JOIN, '참가자 광장');
      await waitFor(page, () => window.__smash.plaza.pz.link, null, JOIN, '방장 광장');
      const idOf = (p) => p.evaluate(() => [...window.__smash.plaza.view.figs.entries()].find(([, f]) => f.me)[0]);
      const hostId = await idOf(page);
      await waitFor(guest, (id) => window.__smash.plaza.pz.people.has(id), hostId, JOIN, '참가자 화면에 방장');
      // 먼저 선 사람 = 방장. 같은 칸은 먼저 선 사람 것 (참가자가 눌러도 안 됨)
      await page.evaluate(() => window.__smash.plaza.sit(1, 0));
      await waitFor(guest, () => window.__smash.plaza.state(1).seats[0], null, JOIN, '참가자 화면에 방장 자리');
      await guest.evaluate(() => window.__smash.plaza.sit(1, 0));
      must(await guest.evaluate(() => !window.__smash.plaza.pz.seat), '이미 사람이 선 칸에 또 서져요');
      await guest.evaluate(() => window.__smash.plaza.sit(1, 2));
      await waitFor(page, () => { const s = window.__smash.plaza.state(1); return s.mode === '1v1' && s.host?.me; }, null, 10000, '방장 화면: 1대1, 내가 방장');
      await waitFor(guest, () => !document.querySelector('#pz-table').classList.contains('hidden') && /준비/.test(document.querySelector('#pz-table').textContent), null, JOIN, '자리 판');
      // 경기장 그림 미리 준비(warmWave)를 '준비' 전에: 게임은 대기실에 들어오면(main.js) 이걸 부르는데, 그래픽 카드는 뒤에서 하지만
      // 그래픽 카드 없는 점검 PC(CPU로 그리기)는 그 자리에서 탭이 10초+ 멈춘다 → 경기 채널 '9초 안에 시작'(room.js GO_WAIT)을 넘겨
      // '상대와 연결하지 못했어요'로 끝남 (12/10 잼: 멈춤 11~13초). 미리 해 두면 준비 뒤 5초 안에 시작
      for (const p of [page, guest]) await p.evaluate(async () => { (await import('/src/ui/plazaBubble.js')).warmWave(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
      // VS 소개(10.2초, 시계 기준)를 두 탭 모두에서 보려고 '잡아 두기': 소개가 시작되면 VS 장면(2초)에 머물게 하고, 본 것·물결을 적어 둔다.
      // GitHub 점검 PC는 방장 탭을 기다리는 사이 참가자 탭의 소개가 끝까지 지나가 버렸음 (12/10, 참가자는 이미 '경기 시작!') → 건너뛰기 확인 직전에 놓음
      for (const p of [page, guest]) await p.evaluate(() => {
        window.__vs = { saw: false, wave: false, hold: true };
        window.__vsT = setInterval(() => {
          const I = window.__smash.intro; if (!I) return;
          if (I.seg && I.seg !== 'dim') { window.__vs.saw = true; if (I.wave === true) window.__vs.wave = true; }
          const n = performance.now() / 1000;
          if (window.__vs.hold && n - I.t0 > 2) I.t0 = n - 2;
        }, 50);
      });
      // 둘 다 준비 → 경기 화면 (VS 소개)
      await page.evaluate(() => window.__smash.plaza.ready());
      await page.waitForTimeout(600);
      must(await page.evaluate(() => !window.__smash.room), '혼자만 준비했는데 시작돼요');
      await guest.evaluate(() => window.__smash.plaza.ready());
      for (const p of [page, guest]) await waitFor(p, () => window.__vs.saw && !!window.__smash.intro, null, JOIN, '연출: VS 소개');
      // 💡 경기 시작 불 꺼짐 (cutscene.md 4-6장): 광장 → 방장 경기장 (VS 소개 첫 장면)
      for (const p of [page, guest]) must(await p.evaluate(() => window.__vs.wave), '경기 시작 때 불이 안 꺼졌어요');
      // 경기가 시작되면 선수는 광장 채널에서 빠진다 (선수 부담 0)
      for (const p of [page, guest]) must(await p.evaluate(() => !window.__smash.plaza.pz.link && window.__smash.room?.inGame && window.__smash.room.pt === 1), '경기 중인데 광장 채널에 붙어 있어요');
      await page.evaluate(() => document.querySelector('#vi-skip-btn').click());
      await waitFor(guest, () => document.querySelectorAll('#vi-skip-dots i.on').length === 1, null, JOIN, '참가자 화면에 건너뛰기 초록 불 1개');
      for (const p of [page, guest]) await p.evaluate(() => { window.__vs.hold = false; clearInterval(window.__vsT); }); // 잡아 두기 끝 → 모두 건너뛰면 바로 정적으로
      await guest.evaluate(() => document.querySelector('#vi-skip-btn').click());
      for (const p of [page, guest]) await waitFor(p, () => !window.__smash.intro || window.__smash.intro.seg.includes('hush'), null, JOIN, '모두 건너뛰기 → 정적');
      for (const p of [page, guest]) await waitFor(p, () => window.__smash.game && !window.__smash.intro, null, JOIN, '경기 시작');
      for (const p of [page, guest]) must(await p.evaluate(() => !window.__smash.plaza.mwave.on && !document.body.classList.contains('mwave') && !window.__smash.world.plaza.root.visible && window.__smash.world.arena.root.visible && window.__smash.plaza.view.frameT === null), '경기 시작 물결이 끝나지 않았거나 광장이 남아 있어요');
      // 선수끼리 WebRTC 직접 연결 (같은 브라우저 탭끼리도 붙음) → 경기 화면에 '⚡ 직접 연결'
      for (const p of [page, guest]) await waitFor(p, () => window.__smash.room?.link.direct() && /직접 연결/.test(document.querySelector('#net-pill').textContent) && !document.querySelector('#net-pill').classList.contains('hidden'), null, JOIN, "WebRTC 직접 연결 '⚡ 직접 연결' 표시");
      // 연결 표시를 누르면 진단 (왜 서버 경유인지 보려고)
      await page.evaluate(() => document.querySelector('#net-pill').click());
      await waitFor(page, () => !document.querySelector('#net-diag').classList.contains('hidden') && /직접 연결됨/.test(document.querySelector('#net-diag').textContent) && /보낸 주소: (?!없음)/.test(document.querySelector('#net-diag').textContent), null, 5000, '연결 진단 창');
      await page.evaluate(() => document.querySelector('#net-pill').click());
      const startedAt = Date.now();
      // 관전: 세 번째 탭이 광장에서 경기 중인 2번 탁구대를 누르면 중계 화면
      viewer = await ctx.newPage();
      watch(viewer, '관중', errs);
      await viewer.goto(URL + '/?debug=1&intro=0&acct=3', { timeout: LOAD }); // 86: window.__smash는 ?debug일 때만 노출
      await waitFor(viewer, () => window.__smash?.world, null, LOAD, '관중 탭 준비');
      await viewer.evaluate(() => document.querySelector('#howto')?.classList.add('hidden'));
      await viewer.fill('#login-nick', '점검관중');
      await guestIn(viewer);
      await waitFor(viewer, () => window.__smash.plaza.state(1).busy, null, JOIN, '광장에서 2번 탁구대가 경기 중으로 보임');
      must(await viewer.evaluate(() => { window.__smash.plaza.sit(1, 1); return !window.__smash.plaza.pz.seat; }), '경기 중인 탁구대 자리에 서져요');
      // 경기장 거품 (plaza.md 16장): 경기 중인 2번 탁구대 둘레 불꽃 고리, 원(6m) 안으로 들어가면 그 경기장으로 바뀌며 관전(듣기만)
      must(await viewer.evaluate(() => window.__smash.plaza.view.frameT === null), '거품 밖인데 좌표가 바뀌어 있어요');
      await viewer.evaluate(() => window.__smash.plaza.table(1)); // 탁구대를 누르면 원 안으로 걸어 들어감
      await waitFor(viewer, () => window.__smash.plaza.bubble.phase !== 'off', null, JOIN, '원 안으로 걸어 들어감 → 관전 시작');
      await waitFor(viewer, () => window.__smash.plaza.bubble.phase === 'inside' && !window.__smash.world.plazaOn && window.__smash.plaza.view.frameT === 1, null, 60000, '원 안 → 경기장으로 바뀜 (방장 배경을 짓느라 느린 PC에선 오래 걸림)');
      await waitFor(viewer, () => /2번 탁구대/.test(document.querySelector('#pz-bub').textContent) && /점검참가/.test(document.querySelector('#pz-bub').textContent), null, JOIN, '거품 막대에 탁구대·선수 이름');
      // 응원: 팀 고르고 박수 → 2초 잠김
      await viewer.evaluate(() => document.querySelector('#pz-bub [data-team="0"]').click());
      await viewer.evaluate(() => document.querySelector('#pz-bub [data-cheer="clap"]').click());
      await waitFor(viewer, () => document.querySelector('#pz-bub [data-cheer="fire"]').disabled, null, 3000, '응원 2초 잠김');
      // 관중석에 앉기 (관중석 내 자리 1인칭) → 일어나기
      await viewer.evaluate(() => document.querySelector('#pz-bub [data-bub="seat"]').click());
      await waitFor(viewer, () => window.__smash.plaza.bubble.seated && window.__smash.plaza.bubble.game.view === 'me', null, 5000, '관중석에 앉기');
      await viewer.evaluate(() => document.querySelector('#pz-bub [data-bub="seat"]').click());
      await waitFor(page, () => document.querySelector('#crowd-pill').textContent.includes('관중 1명'), null, JOIN, "선수 화면에 '관중 1명'");
      await waitFor(page, () => window.__smash.world.crowd.root.children.some((g) => (g.userData.tag || '').startsWith('점검관중/')), null, JOIN, '선수 화면 관중석에 관중 캐릭터(이름표)');
      // 경기 끝 → 선수는 광장 그 자리에 그대로 + 결과·코인 + '🔁 한 판 더', 관중도 광장으로
      await page.waitForTimeout(Math.max(0, 27000 - (Date.now() - startedAt))); // 서버는 25초보다 빨리 끝난 경기엔 코인을 안 줌
      await page.evaluate(() => window.__smash.match.emit({ type: 'gameOver', winner: 0, score: [5, 0] }));
      // 💡 경기 끝 불 꺼짐: 경기장 → 광장
      await waitFor(page, () => window.__smash.plaza.mwave.on && !window.__smash.plaza.mwave.enter, null, JOIN, '경기 끝 → 불이 꺼짐');
      for (const p of [page, guest]) await waitFor(p, () => window.__smash.world.plazaOn && window.__smash.plaza.pz.link && window.__smash.plaza.pz.seat?.t === 1 && /한 판 더/.test(document.querySelector('#pz-table').textContent), null, JOIN, "경기 끝 → 광장 자리에 '한 판 더'");
      await waitFor(page, () => /승리! 5 : 0/.test(document.querySelector('#pz-table').textContent) && /코인/.test(document.querySelector('#pz-table .coins-got').textContent) && !/정산 중/.test(document.querySelector('#pz-table .coins-got').textContent), null, JOIN, '방장(로그인) 자리 판에 승리·코인');
      await waitFor(viewer, () => window.__smash.plaza.bubble.phase === 'off' && window.__smash.world.plazaOn && window.__smash.plaza.view.frameT === null && document.querySelector('#pz-bub').classList.contains('hidden'), null, JOIN, '경기 끝 → 거품이 걷히고 광장으로');
      // 한 판 더: 둘 다 누르면 다시 시작 (VS 소개는 위처럼 잡아 두고 확인 → 본 뒤 놓음)
      for (const p of [page, guest]) await p.evaluate(() => {
        window.__vs = { saw: false, hold: true };
        window.__vsT = setInterval(() => {
          const I = window.__smash.intro; if (!I) return;
          if (window.__smash.room?.inGame) window.__vs.saw = true;
          const n = performance.now() / 1000;
          if (window.__vs.hold && n - I.t0 > 2) I.t0 = n - 2;
        }, 50);
      });
      await page.evaluate(() => window.__smash.plaza.ready());
      await guest.evaluate(() => window.__smash.plaza.ready());
      for (const p of [page, guest]) await waitFor(p, () => window.__vs.saw && !!window.__smash.intro, null, JOIN, '한 판 더 → 다시 VS 소개');
      for (const p of [page, guest]) await p.evaluate(() => { window.__vs.hold = false; clearInterval(window.__vsT); });
      flush();
      // 방장이 경기 중에 나가면: 방장은 자리에서 내려오고, 참가자는 광장 자리로 돌아옴
      await page.evaluate(() => document.querySelector('#exit').click());
      await waitFor(guest, () => !window.__smash.game && window.__smash.world.plazaOn && window.__smash.plaza.pz.seat?.t === 1, null, JOIN, '방장이 나가면 참가자는 광장 자리로');
      await waitFor(page, () => !window.__smash.game && window.__smash.world.plazaOn && !window.__smash.plaza.pz.seat, null, JOIN, '나간 방장은 광장 (자리에서 내려옴)');
      // 자리 비움: 1분 동안 아무것도 안 하면 내려온다
      await guest.evaluate(() => window.__smash.plaza.afk());
      await waitFor(guest, () => !window.__smash.plaza.pz.seat && /자리|내려왔어요/.test(document.querySelector('#toast').textContent), null, 5000, '자리 비움 → 내려옴');
      } finally {
        for (const p of [viewer, guest]) await p?.close().catch(() => {}); // 실패해도 탭을 닫아 다음 점검이 느려지지 않게
      }
      flush();
      return '서기·같은 칸 다툼·준비·WebRTC 직접 연결·경기 중 광장에서 빠짐·경기장 거품 관전·응원·관중석에 앉기·한 판 더·자리 비움';
    });

    await step('화면: 탁구대 19종 짓기·바꾸기 (튀기·득점 연출)', 'screen2', async () => {
      await page.evaluate(() => { window.__smashPause = false; });
      const r = await page.evaluate(async () => {
        const w = window.__smash.world, out = [];
        const I = await import('/src/tables.js');
        const orig = w.setTable; let want = 'blue';
        w.setTable = () => orig(want); // 루프가 내 장착으로 되돌리지 않게
        try {
          for (const t of I.TABLES) {
            want = t.id;
            const t0 = performance.now();
            while (w.table?.userData.look !== 'table:' + t.id && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 50));
            if (w.table?.userData.look !== 'table:' + t.id) return { fail: t.id };
            w.table.userData.bounce?.([0.2, 0.76, -0.5], true, null);
            w.tableScore({ x: 0.1, z: -1.37, smash: true });
            await new Promise((r) => setTimeout(r, 150));
            out.push(t.id);
          }
          want = 'blue';
          await new Promise((r) => setTimeout(r, 200));
        } finally { w.setTable = orig; }
        return { out };
      });
      must(!r.fail, `탁구대 ${r.fail}이(가) 안 바뀌어요` + (r.fail ? await covered() : '') + (errs.length ? '\n' + [...new Set(errs.splice(0))].slice(0, 4).join('\n') : ''));
      flush();
      return `${r.out.length}종`;
    });

    await step('화면: 배경 9종 짓기·바꾸기', 'screen2', async () => {
      const r = await page.evaluate(async () => {
        const w = window.__smash.world, out = [];
        const orig = w.setArena; let want = 'gym';
        w.setArena = () => orig(want); // 루프가 내 장착으로 되돌리지 않게
        try {
          for (const id of ['commute', 'evening', 'picnic', 'beach', 'snow', 'bakery', 'classroom', 'training', 'parking', 'gym']) {
            want = id;
            const t = performance.now();
            while (w.arenaId !== id && performance.now() - t < 40000) await new Promise((r) => setTimeout(r, 50));
            if (w.arenaId !== id) return { fail: id };
            if (id !== 'gym') out.push(`${id} ${w.arena.bake?.removed ?? 0}→${w.arena.bake?.added ?? 0}`);
            await new Promise((r) => setTimeout(r, 200));
          }
        } finally { w.setArena = orig; }
        return { out };
      });
      // 경기장 거품 안 걸을 수 있는 범위 (src/arenaWalls.js): 교실은 벽이 가깝고, 해변은 벽이 없음(8m = 거품 나가기)
      const wl = await page.evaluate(async () => { const m = await import('/src/arenas.js'); const c = m.buildArena('classroom').walls, b = m.buildArena('beach').walls; return [c.x1, c.z1, b.x1]; });
      must(wl[0] > 4 && wl[0] < 7 && wl[1] <= 8 && wl[2] === 8, '배경 벽 재기가 이상해요: ' + wl.join(', '));
      must(!r.fail, `배경 ${r.fail}이(가) 안 바뀌어요` + (r.fail ? await covered() : '') + (errs.length ? '\n' + [...new Set(errs.splice(0))].slice(0, 4).join('\n') : ''));
      flush();
      return '합친 물건 ' + r.out.join(', ');
    });

    await page.evaluate(() => { window.__smashPause = true; }).catch(() => {}); // 시안 페이지를 여는 동안 앞 탭은 쉬게 (헤드리스는 그래픽 카드 없이 그려서 광장 탭이 다른 탭을 느리게 함)
    for (const [file, ready] of [['outfits.html', '몸 꾸미기 시안'], ['fishing.html', '낚시 손맛 시안']]) {
      await step(`화면: ${ready} 페이지 (${file})`, 'screen2', async () => {
        const p = await ctx.newPage();
        watch(p, file, errs);
        await p.goto(`${URL}/${file}`, { timeout: LOAD }); // 시안 페이지는 3D 모형을 많이 지어서 느린 PC(CI)에선 오래 걸린다
        await p.waitForLoadState('load');
        await p.waitForTimeout(2500);
        let note = '';
        if (file === 'fishing.html') { // 낚시: 리듬 없이 바로 잡기(잡동사니·전설 탁구채·물고기) → 도감 (fishing.md 9장)
          const got = [];
          for (const f of ['junk', 'paddle', 'octopus']) {
            await p.evaluate((f) => { const F = window.__fish; F.TUNE.fish = f; F.S.mode = 'ready'; F.catchNow(); }, f);
            await p.waitForFunction(() => window.__fish.S.mode === 'result', null, { timeout: 60000 });
            got.push(await p.evaluate(() => window.__fish.S.result.c.kind));
          }
          must(got.join() === 'junk,paddle,fish', '낚시 잡기 결과가 이상해요: ' + got.join());
          await p.evaluate(() => window.__fish.openDex());
          const cards = await p.evaluate(() => document.querySelectorAll('#dex .card').length);
          // 기대 칸 수 = 기본(👨‍💻 개발자 물고기 포함) + 🎄 크리스마스 한정(연말 스위치가 켜졌을 때만) + 🐋 대어잡이 + 📦 쉿, 낚시 금지(놀이가 켜진 곳에서만) — 물고기가 늘어도 점검을 안 고치게 목록에서 셈
          const want = await p.evaluate(async () => {
            const [{ SPECIES }, { SEASON_XMAS }, { BIG_FISH }, { STEALTH }, { FISH }] = await Promise.all([import('/src/games/fishing/rules.js'), import('/src/xmas/flag.js'), import('/src/games/bigfish/fish.js'), import('/src/games/stealth/flag.js'), import('/src/games/stealth/rules.js')]);
            const xmasOnly = (s) => s.cond === 'xmas' && s.id !== 'xm_dev'; // dex.js와 같은 규칙
            const base = SPECIES.filter((s) => !xmasOnly(s)).length, xmas = SEASON_XMAS ? SPECIES.filter(xmasOnly).length : 0, sneak = STEALTH ? Object.keys(FISH).length : 0;
            return { n: base + xmas + BIG_FISH.length + sneak, base, xmas, big: BIG_FISH.length, sneak };
          });
          must(cards === want.n, `도감 물고기 칸이 ${want.n}개(기본 ${want.base} + 🎄 ${want.xmas} + 🐋 대어잡이 ${want.big} + 📦 쉿, 낚시 금지 ${want.sneak})가 아니에요: ${cards}`);
          // 로그인(가짜 서버) → 던지면 서버가 정하고, 잡으면 코인·도감·월척 랭킹 (28과 같은 규칙)
          await p.evaluate(async () => { const A = await import('/src/account.js'); await A.signup('낚시점검', '1234'); });
          await p.reload({ timeout: LOAD }); await p.waitForFunction(() => window.__fish?.online(), null, { timeout: LOAD });
          await p.evaluate(() => { const F = window.__fish; F.TUNE.fish = 'random'; F.S.mode = 'ready'; F.cast(0, 0.5); });
          await p.waitForFunction(() => window.__fish.S.castId && (window.__fish.hold = true), null, { timeout: 60000 }); // 서버 답이 오면 입질 멈춤
          await p.waitForFunction(() => window.__fish.S.mode === 'wait' && window.__fish.S.fish && window.__fish.S.castId, null, { timeout: 60000 });
          await p.waitForTimeout(17000); // 서버 최소 시간(전설 16초)보다 오래
          await p.evaluate(() => window.__fish.landNow());
          await p.waitForFunction(() => window.__fish.S.mode === 'result' && (window.__fish.S.result.coins != null || window.__fish.S.result.srvNote), null, { timeout: 60000 });
          const res = await p.evaluate(async () => { const r = window.__fish.S.result, A = await import('/src/account.js'); return { kind: r.c.kind, coins: r.coins, note: r.srvNote, rank: (await A.getFishRankAll('week'))?.rows || [], /* 80: getFishRank → getFishRankAll(한 마리 = 한 칸) */ dex: (await A.fishDex()).dex.length }; });
          const bagged = await p.evaluate(() => !!window.__fish.S.result.bagged);
          must(!res.note && res.coins === 0 && (res.kind !== 'fish' || (bagged && res.rank[0]?.nick === '낚시점검')) && (res.kind === 'paddle' || res.dex === 1),
            '로그인 낚시(서버) 결과가 이상해요(35부터 물고기는 가방에 · 코인 0): ' + JSON.stringify(res).slice(0, 300));
          // 🍣 횟집 (fishing.md 14-6): 가방에 고등어 2 · 참돔 1 → 창에 3칸 → 모두 팔기 → 코인 = market.js sellCoins, 가방 비움
          const shop = await p.evaluate(async () => {
            const db = JSON.parse(localStorage.getItem('smash-local-db'));
            const me = Object.values(db.players).find((q) => q.nick === '낚시점검');
            me.fishBag = { mackerel: 2, seabream: 1, horse: 0 }; localStorage.setItem('smash-local-db', JSON.stringify(db));
            const A = await import('/src/account.js'), Sh = await import('/src/games/fishing/shop.js'), MK = await import('/src/games/fishing/market.js'), B = await import('/src/breaks.js');
            await A.fishBagLoad();
            const c0 = A.account.player.coins;
            Sh.openShop();
            const cards = document.querySelectorAll('#fshop .tk.mine').length, rows = document.querySelectorAll('#fshop .tk').length; // 12/21 B 주식 앱: 내 물고기 종류 줄 · 전체 종류 줄(내 것 + 다른 시세)
            const want = MK.sellPlan([['mackerel', 2], ['seabream', 1]], B.nowMs()).coins;
            document.querySelector('#fshop .all').click();
            for (let i = 0; i < 50 && !/🪙/.test(document.querySelector('#fshop .say').textContent); i++) await new Promise((r) => setTimeout(r, 100));
            return { cards, rows, got: A.account.player.coins - c0, want, bag: A.account.fishBag.length, say: document.querySelector('#fshop .say').textContent };
          });
          must(shop.cards === 2 && shop.rows === 17 && shop.got === shop.want && shop.bag === 0, '횟집 창·팔기가 이상해요: ' + JSON.stringify(shop));
          note = `잡동사니·전설 탁구채·물고기 잡기 · 도감 ${cards}칸 · 로그인 낚시(${res.kind}${bagged ? ' → 가방' : ''}) · 횟집 모두 팔기 +${shop.got}`;
        }
        await p.close();
        flush();
        return note;
      });
    }
  } finally {
    await browser.close();
    vite.stop();
  }
}

(async () => {
  say('🏓 자동 점검 시작\n');
  await step('빌드', 'sql', build);
  await step('서버 SQL (빈 DB에 두 번 실행 + anon으로 기능 확인)', 'sql', sqlCheck);
  await step('서버 함수: /api/turn 서울 중계 출입증 (설정 없으면 503 → 게임은 중계 없이)', 'sql', async () => {
    const { default: h } = await import(require('node:url').pathToFileURL(require('node:path').join(__dirname, '..', 'api', 'turn.js')).href);
    const saved = [process.env.CF_TURN_KEY_ID, process.env.CF_TURN_API_TOKEN];
    delete process.env.CF_TURN_KEY_ID; delete process.env.CF_TURN_API_TOKEN;
    const res = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } };
    try { await h({}, res); } finally { if (saved[0]) process.env.CF_TURN_KEY_ID = saved[0]; if (saved[1]) process.env.CF_TURN_API_TOKEN = saved[1]; }
    must(res.code === 503 && res.body?.error === 'not_configured', '설정이 없을 때 503이 아니에요: ' + JSON.stringify(res));
    return '설정 없음 → 503';
  });
  await step('AI 주민 (/api/resident, 키 없이): 금칙어·힘든 말·앞 대화 거르기·대답 읽기·비밀이 지시 글에 없는지', 'sql', async () => {
    const at = (f) => import(require('node:url').pathToFileURL(path.join(ROOT, f)).href);
    const R = await at('src/games/residents/ai/rules.js'), B = await at('src/games/residents/ai/brain.js'), { default: h } = await at('api/resident.js');
    for (const [t, want] of [['', 'bad'], ['가'.repeat(61), 'bad'], ['안녕하세요', ''], ['배고파 죽겠다', ''], ['힘들어 죽겠어', ''], ['혼자 해요', ''], ['혼자 살아요', ''], ['자 해설해 줘요', ''], ['자, 해설 부탁해요', ''], ['투자 살까요', ''], ['쳐다보지 마요', ''], ['기분을 맞혀 보지', ''], ['어디 살펴보지.', ''], ['생각해 보지', ''], ['보지', 'ban'], ['내 보지', 'ban'], ['보지 보여 줘', 'ban'], ['잠을 자지 못했어', ''], ['새끼 고양이 봤어요', ''],
      ['죽고 싶어', 'hard'], ['요즘 자해 생각이 나', 'hard'], ['자살하고 싶다', 'hard'], ['그냥 사라지고 싶어요', 'hard'], ['씨 발', 'ban'], ['이 새끼야', 'ban'], ['010-1234-5678', 'info'], ['a.b@c.com', 'info'], ['점수는 11 대 9', '']]) must(R.check(t) === want, `'${t}' → '${R.check(t)}' ('${want}'이어야 함)`);
    for (const id of Object.keys(B.WHO)) { // 숨은 단골·비밀 단계는 AI에게 아예 안 알려 줌
      const p = B.promptOf(id), { NPC } = await at('src/games/npc/data.js').catch(() => ({ NPC: null })), names = NPC ? Object.values(NPC).map((n) => n?.name).filter((n) => n && n !== NPC[id]?.name) : []; /* 자기 이름만 됨 */
      must(names.length > 5, '단골 이름을 못 읽었어요'); for (const w of [...names, '단골', '비밀', '9단계', '10단계', '흑막', '챌린지', '숨은', '숨어', '덤불', '주차 빌딩', '절벽', '갯바위', '나무 위', '전망대', '바닷가', '얼음 클럽', '수수께끼']) must(!p.includes(w), `${id} 지시 글에 '${w}'이(가) 있어요`);
      if (R.AI_IDS.includes(id)) must(R.TIPS[id].length === 3 && R.TIPS[id].every((t) => [...t].length <= R.MAX_TIP && !R.check(t)) && Object.values(R.LINES[id]).every((t) => [...t].length <= R.MAX_A), `${id} 대사 길이`);
    }
    { const { FRIEND } = await at('src/games/residents/friendLines.js'), { WALL } = await at('src/games/residents/says.js'); // 💛 AI와 이야기하는 주민은 반기는 말·별명까지 모두 있어야 함
      for (const id of R.AI_IDS) { const F = FRIEND[id], all = F && [F.first, ...F.hi, ...('rain' in F ? [F.rain] : []), F.back('사흘'), F.long, ...F.win, ...F.lose, ...F.fish, F.look, ...F.ask, ...F.tier.flat(), F.name, F.pet, F.yes, F.no, ...F.bye, WALL[id]];
        must(all && F.hi.length === 3 && F.win.length === 3 && F.tier.length === 3 && F.ask.length === 3 && F.bye.length === 2 && all.every((t) => typeof t === 'string' && t && [...t].length <= R.MAX_A && !R.isBad(t)) && F.pet.includes(F.name), `${id} 반기는 대사가 빠졌거나 길어요`); } }
    const good = (o, f = 'STOP') => ({ candidates: [{ finishReason: f, content: { parts: [{ text: '생각', thought: true }, { text: JSON.stringify(o) }] } }], usageMetadata: { promptTokenCount: 1e6, candidatesTokenCount: 5e5, thoughtsTokenCount: 5e5 } });
    const a = B.readReply(good({ say: '아~ **멋집니다**! 🎉', move: 'cheer', tips: ['좋아요', '씨발', '가'.repeat(30)], serious: false }));
    must(a.say === '아~ 멋집니다!' && a.move === 'b' && a.mood === '' && B.readReply(good({ say: '아', mood: 'happy' })).mood === 'happy' && B.readReply(good({ say: '아', mood: 'happy', serious: true })).mood === 'sad' && a.tips.join() === '좋아요' && B.readReply(good({ say: '이 새끼' })) === null && B.readReply(good({ say: '아' }, 'SAFETY')) === null && B.readReply({ promptFeedback: { blockReason: 'SAFETY' } }) === null && [...B.readReply(good({ say: '가'.repeat(200) })).say].length === R.MAX_A, '대답 읽기가 이상해요 ' + JSON.stringify(a));
    must(Math.abs(B.costOf('gemini-3.1-flash-lite', good({}).usageMetadata) - 1.75) < 1e-9 && B.cleanHist([{ q: '죽고 싶어', a: '네' }, { q: '안녕', a: '아~ 네!' }, { q: 1 }, null]).length === 1 && B.cleanHist([{ q: '', a: '점심 뭐 먹었어요?' }]).length === 1, '금액·앞 대화 거르기가 이상해요');
    { const N = (m, l = '지난번에 그거 먹었다고 했죠?') => R.cleanMemo(m, l); must(N('점심에 떡볶이를 먹음')?.memo === '점심에 떡볶이를 먹음' && !N('') && !N('가'.repeat(31)) && ['감기로 병원에 다녀옴', '월급날을 기다림', '여자친구와 영화를 봄', '회사에서 발표를 함', '성당에 다님', '분당에 삶', '팀장 김민수와 친함', '요즘 일이 힘들었음'].every((m) => N(m)) && !N('비밀번호는 호랑이') && !N('계좌 110-234-567890') && !N('번호는 010-1234-5678') && !N('좋아요', '') && !N('씨발') && B.readReply(good({ say: '네', serious: true, memo: '일이 많아 힘들었음', line: '지난번에 힘들다고 했죠? 요즘은 좀 어때요?' })).note?.memo === '일이 많아 힘들었음', '메모 거르기가 이상해요');
      const sys = (k, d) => B.bodyOf('caster', '안녕', [], true, { known: k, days: d }).systemInstruction.parts[0].text; must(sys(['축구를 <기억>좋아함'], 10).includes('- 축구를 기억 좋아함') && sys([], 10).includes('단짝') && !sys(undefined, undefined).includes('전에 방문자에게 들은'), '기억을 AI에 주는 글이 이상해요'); }
    const env = ['GEMINI_API_KEY', 'RES_AI_SECRET', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'RES_AI_MODEL', 'RES_MEMO_KEY'], saved = env.map((k) => process.env[k]), realFetch = globalThis.fetch, warn = console.warn;
    const call = async (body, over = {}) => { const res = { code: 0, body: null, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } }; await h({ method: 'POST', headers: { host: 'x.test', origin: 'https://x.test' }, body: { token: 't', id: 'caster', text: '안녕', ...body }, ...over }, res); return res; };
    try {
      env.forEach((k) => delete process.env[k]); console.warn = () => {};
      must((await call({}, { method: 'GET' })).code === 405 && (await call({}, { headers: { host: 'x.test', origin: 'https://y.test' } })).code === 403 && (await call({}, { headers: { host: 'x.test' } })).code === 403 && (await call({ id: 'nobody' })).code === 400, '이상한 요청이 통과해요');
      must((await call({})).body.status === 'off' && (await call({ text: '죽고 싶어' })).body.status === 'hard', '키가 없을 때가 이상해요');
      Object.assign(process.env, { GEMINI_API_KEY: 'K', RES_AI_SECRET: 'S', VITE_SUPABASE_URL: 'https://db.test', VITE_SUPABASE_ANON_KEY: 'A' });
      const log = [], MK = 'k'.repeat(32), box = {}; let st = 'ok', tries = 0, busy = 0; process.env.RES_MEMO_KEY = MK;
      globalThis.fetch = async (u, o) => { const d = JSON.parse(o.body); log.push([String(u), d, o.headers]); const R2 = (c, j) => ({ status: c, ok: c < 300, json: async () => j, text: async () => JSON.stringify(j) });
        if (String(u).includes('res_begin')) return R2(200, { status: st, ticket: 'T', left: 7 }); if (String(u).includes('res_end')) return R2(200, { status: 'ok' });
        if (String(u).includes('res_box')) { if (!d.p_res) return R2(200, { status: 'ok', pid: 'P', boxes: { ...box } }); if (busy-- > 0 || (box[d.p_res] || null) !== d.p_old) return R2(200, { status: 'busy' }); if (d.p_new) box[d.p_res] = d.p_new; else delete box[d.p_res]; return R2(200, { status: 'ok' }); }
        return tries++ ? R2(200, good({ say: '아~ 네!', move: 'talk', tips: ['네'], serious: false, memo: '축구를 좋아함', line: '지난번에 축구 좋아한다고 했죠?' })) : R2(400, { error: { message: 'thinking_level is not supported' } }); };
      const r = await call({ hist: [{ q: '앞', a: '네' }] }), ai = log.filter((x) => x[0].includes('googleapis')), e = log.find((x) => x[0].includes('res_end'))[1];
      must(r.body.status === 'ok' && r.body.say === '아~ 네!' && r.body.left === 7 && r.body.kept === true && r.body.memos[0].memo === '축구를 좋아함' && r.body.memos[0].old === false && !log.some((x) => !x[0].includes('googleapis') && JSON.stringify(x[1]).includes('축구')) /* DB에는 잠긴 글자만 */ && ai.length === 2 && ai[1][1].contents.length === 3 && !ai[1][1].generationConfig.thinkingConfig && ai[0][2]['x-goog-api-key'] === 'K' && e.p_usd > 0 && e.p_hash?.length === 64, '대답이 이상해요 ' + JSON.stringify(r.body));
      { const X = await at('src/games/residents/ai/box.js'), b1 = box.caster, mem = async (act, n) => (await call({ act, n, text: undefined })).body, { lock, unlock } = X;
        must(unlock(MK, 'P:caster', b1)[0].memo === '축구를 좋아함' && unlock(MK, 'Q:caster', b1) === null && unlock('z'.repeat(32), 'P:caster', b1) === null && unlock(MK, 'P:caster', b1.slice(0, -6) + 'AAAA==') === null && lock(MK, 'a', []) !== lock(MK, 'a', []), '기억 잠그기가 이상해요');
        log.length = 0; const r2 = await call({}), sent = log.find((x) => x[0].includes('googleapis'))[1].systemInstruction.parts[0].text; must(r2.body.kept === false && box.caster === b1 && sent.includes('- 축구를 좋아함'), '같은 기억을 또 적거나 AI에 안 보여 줘요');
        await call({ known: ['몰래 넣은 말'] }); must(!JSON.stringify(log).includes('몰래 넣은 말'), '브라우저가 보낸 기억을 믿어요');
        busy = 1; must((await mem('told', 1)).memos[0].told === true && (await mem('me')).memos.length === 1 && (await call({ act: 'zzz' })).code === 400, '기억 보기·꺼냄이 이상해요');
        process.env.RES_MEMO_KEY = 'z'.repeat(32); const b2 = box.caster; must((await mem('me')).status === 'fail' && (await call({})).body.status === 'ok' && box.caster === b2, '열쇠가 다르면 덮어써요'); delete process.env.RES_MEMO_KEY; must((await call({})).body.status === 'ok' && box.caster === b2 && (await mem('me')).status === 'fail', '열쇠가 없으면 이상해요');
        process.env.RES_MEMO_KEY = MK; must((await mem('del', 1)).memos.length === 0 && !box.caster, '기억 지우기가 이상해요'); }
      st = 'daily'; log.length = 0; must((await call({})).body.status === 'daily' && !log.some((x) => x[0].includes('googleapis')), '한도를 넘었는데 AI를 불러요');
    } finally { globalThis.fetch = realFetch; console.warn = warn; env.forEach((k, i) => { if (saved[i] == null) delete process.env[k]; else process.env[k] = saved[i]; }); }
    return '거르기·대답 읽기·한도·지시 글';
  });
  if (PART !== 'sql') await browserChecks();
  if (psql) try { psql('postgres', `drop database if exists ${DB};`); } catch { /* 정리 실패는 무시 */ }
  say(`\n${failed ? `❌ ${failed}개 실패` : '✅ 모두 통과'} (${results.filter((r) => r[0] === '✓').length}개 통과, ${results.filter((r) => r[0] === '–').length}개 건너뜀)`);
  process.exit(failed ? 1 : 0);
})();
