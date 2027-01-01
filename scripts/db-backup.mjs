// 💾 DB 백업 — 'DB 백업.bat'이 부름 (docs/public-launch/safety.md '백업'). 읽기만 함, 서버의 것은 아무것도 안 바꿈
// 접속 주소(비밀번호 빼고)를 한 번 기억 → pg_dump로 내 PC에 받기 → 받은 파일을 끝까지 읽어 온전한지 확인
// ⚠️ 백업에는 닉네임·PIN 해시가 있음 → 저장소(공개) 밖인 사용자 폴더에만 둔다. DB 비밀번호는 pg_dump가 직접 묻고 어디에도 안 적음
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const WIN = process.platform === 'win32', TEST = process.env.SMASH_BACKUP_TEST; // TEST = 내 컴퓨터 DB로 이 파일을 시험할 때만
const DIR = TEST || join(homedir(), 'ready-smash-backup'), ADDR = join(DIR, 'address.txt');
const say = (t = '') => console.log(t && `\n  ${t}`);
const stop = (t) => { say(`❌ ${t}`); process.exit(1); };
const show = (...a) => { if (WIN) spawn(a[0], a.slice(1), { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); };

// 1. 백업 도구 찾기: 설치된 것 중 가장 새 버전
function findBin() {
  const root = join(process.env.ProgramFiles || 'C:\\Program Files', 'PostgreSQL');
  if (WIN && existsSync(root)) for (const v of readdirSync(root).sort((a, b) => parseFloat(b) - parseFloat(a))) if (existsSync(join(root, v, 'bin', 'pg_dump.exe'))) return join(root, v, 'bin') + '\\';
  return spawnSync('pg_dump', ['--version']).status === 0 ? '' : null;
}
const BIN = findBin();
if (BIN === null) { show('notepad', 'docs\\local\\postgres-install.txt'); show('explorer', 'https://www.postgresql.org/download/windows/'); stop('백업 도구(PostgreSQL)가 없어요. 메모장에 뜬 안내대로 설치한 뒤 다시 눌러 주세요.'); }

// 2. 접속 주소: 처음 한 번만 묻고, 비밀번호는 떼고 적어 둠
mkdirSync(DIR, { recursive: true });
const parse = (s) => { const m = /postgres(?:ql)?:\/\/([^:@/\s]+)(?::.*)?@([^@:/\s]+):(\d+)\/(\w+)/.exec(s || ''); return m && (TEST || /\.supabase\.(com|co)$/.test(m[2])) ? { user: m[1], host: m[2], port: m[3] === '6543' ? '5432' : m[3], db: m[4] } : null; };
let to = existsSync(ADDR) ? parse(readFileSync(ADDR, 'utf8')) : null;
if (!to) {
  say('처음 한 번만 접속 주소가 필요해요.');
  say('Supabase에서 프로젝트를 열고 → 위쪽 [Connect] → "Session pooler" 주소를 복사하세요.');
  say('비밀번호 자리([YOUR-PASSWORD])는 고치지 말고 그대로 두세요.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const line = await new Promise((ok) => { rl.question('\n  여기에 붙여 넣고(마우스 오른쪽 클릭) Enter: ', ok); rl.on('close', () => ok('')); });
  rl.close();
  to = parse(line);
  if (!to) stop('주소 모양이 달라요. postgresql:// 로 시작하는 줄을 통째로 복사해 주세요.');
  writeFileSync(ADDR, `postgresql://${to.user}@${to.host}:${to.port}/${to.db}\n`);
}

// 3. 받기 (public = 탁구와 이 DB를 같이 쓰는 다른 게임 표까지 · pingpong_bak = SQL 전에 떠 둔 사본)
const d = new Date(), z = (n) => String(n).padStart(2, '0');
const name = `smash-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.dump`, file = join(DIR, name), part = file + '.part';
const env = { ...process.env, LC_ALL: 'C', LC_MESSAGES: 'C', LANGUAGE: 'en', PGSSLMODE: TEST ? 'prefer' : 'require', PGCONNECT_TIMEOUT: '20' };
const run = (cmd, args, stdio) => { const p = spawn(BIN + cmd, args, { env, stdio }); let err = ''; p.stderr.on('data', (x) => { err += x; }); return { p, done: new Promise((ok) => { p.on('error', (e) => ok([1, String(e)])); p.on('close', (c) => ok([c, err])); }) }; };
say('DB 비밀번호를 치고 Enter를 누르세요. 화면에 글자가 안 보이는 게 정상이에요.');
say('(Supabase 로그인 비밀번호가 아니라 DB 비밀번호예요. 넣은 뒤에는 몇 분 걸릴 수 있으니 창을 닫지 마세요)');
say();
const [code, err] = await run('pg_dump', ['-h', to.host, '-p', to.port, '-U', to.user, '-d', to.db, '-W', '-Fc', '-n', 'public', '-n', 'pingpong_bak', '-f', part], ['inherit', 'inherit', 'pipe']).done;
if (code !== 0) {
  rmSync(part, { force: true });
  const why = /password authentication failed|no password supplied/i.test(err) ? 'DB 비밀번호가 맞지 않아요. 다시 눌러서 천천히 쳐 보세요. 여러 번 틀리면 몇 분 막힐 수 있어요.'
    : /version mismatch/i.test(err) ? '설치한 PostgreSQL이 서버보다 옛날 버전이에요. 가장 새 버전을 설치한 뒤 다시 눌러 주세요.'
    : /tenant.*not found|user not found/i.test(err) ? `접속 주소가 맞지 않아요. ${ADDR} 파일을 지우고 다시 눌러 주소를 새로 넣어 주세요.`
    : /translate host|could not connect|timeout|timed out|unreachable|refused/i.test(err) ? '서버에 닿지 못했어요. 인터넷을 확인하고, Session pooler 주소가 맞는지 봐 주세요. 학교·회사 인터넷은 막혀 있을 수 있어요.'
    : '백업을 받지 못했어요. 이 창을 찍어 Claude에게 보여 주세요.';
  console.log('\n' + err.trim()); stop(why);
}

// 4. 확인: 파일을 처음부터 끝까지 풀어 보며 표와 줄 수를 셈
say('받았어요. 파일이 온전한지 확인하는 중이에요…');
const r = run('pg_restore', ['-f', '-', part], ['ignore', 'pipe', 'pipe']), rows = {};
let table = null;
for await (const l of createInterface({ input: r.p.stdout, crlfDelay: Infinity })) {
  if (table) { if (l === '\\.') table = null; else rows[table]++; }
  else { const m = /^COPY ([^ ]+) \(.*FROM stdin;$/.exec(l); if (m) rows[table = m[1]] = 0; }
}
const [rc, rerr] = await r.done, N = (t) => rows[`public.${t}`];
if (rc !== 0 || table || !(N('pingpong_players') > 0)) { console.log('\n' + rerr.trim()); renameSync(part, file + '.bad'); stop('받은 파일이 온전하지 않아요. 이 백업은 믿지 말고 다시 받아 주세요. 또 이러면 이 창을 찍어 Claude에게 보여 주세요.'); }
renameSync(part, file);
say(`✅ 백업 끝! 표 ${Object.keys(rows).length}개, 계정 ${N('pingpong_players').toLocaleString()}개, ${(statSync(file).size / 1048576).toFixed(1)}MB`);
say(file);
say('닉네임과 암호화된 PIN이 들어 있으니 남에게 보내거나 GitHub에 올리지 마세요.');
say();
show('explorer', DIR);
