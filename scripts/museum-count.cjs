// 🏛️ 역사관 종이 더미 숫자 세기 (docs/dev/museum.md 5장)
// · 6번 방: 게임을 만들 때마다 vite.config.js가 countNow()로 저절로 다시 셈 → __MUSEUM_WORK__. 못 세면(기록이 일부만 있거나 git이 없음) 저장해 둔 숫자(src/games/museum/work-now.json)
// · 손으로: node scripts/museum-count.cjs = 모든 방 숫자 보기(번호 0~3 하나만도 됨) · --save = 저장해 둔 숫자도 새로 적기
// 시기마다: 그때 코드 줄·파일 수(src·api·supabase의 js·css·sql) · 고쳐 올린 횟수 · 대화(커밋에 적힌 세션) · 지우거나 다시 쓴 줄
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), SAVED = path.join(ROOT, 'src/games/museum/work-now.json'), REPO = 'https://github.com/snow15700-cyber/ready-smash.git';
const ERA = [['2번 방', '2026-11-16', '2026-11-24'], ['3번 방', '2026-11-25', '2026-12-06'], ['4번 방', '2026-12-07', '2026-12-24'], ['6번 방(전부)', '2026-11-16', '2099-01-01']], PATHS = ['src', 'api', 'supabase'], CODE = /\.(js|css|sql)$/;

// git 명령이 없는 윈도우 PC는 GitHub Desktop 안에 든 git을 씀
function gitBin() {
  const home = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'GitHubDesktop');
  try { execFileSync('git', ['--version'], { stdio: 'ignore' }); return 'git'; } catch { /* 아래에서 찾기 */ }
  for (const d of home && fs.existsSync(home) ? fs.readdirSync(home).filter((f) => f.startsWith('app-')).reverse() : []) { const p = path.join(home, d, 'resources/app/git/cmd/git.exe'); if (fs.existsSync(p)) return p; }
  throw new Error('git 없음');
}
const runner = (bin, cwd) => (...a) => execFileSync(bin, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 30, timeout: 90000, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, TZ: 'KST-9', GIT_TERMINAL_PROMPT: '0' } }); // KST-9 = 한국 시간(윈도우 git도 알아듣는 표기)

function count(git, ref, [, a, b]) {
  const span = [`--since=${a}T00:00:00+09:00`, `--until=${b}T23:59:59+09:00`], end = git('rev-list', '-1', `--before=${b}T23:59:59+09:00`, ref).trim();
  let files = 0, lines = 0; for (const f of git('diff', '--no-renames', '--numstat', '4b825dc642cb6eb9a060e54bf8d69288fbee4904', end, '--', ...PATHS).split('\n')) { const [n, , p] = f.split('\t'); if (p && CODE.test(p)) { files++; lines += +n; } }
  let cut = 0; for (const f of git('log', ref, '--no-merges', '--no-renames', ...span, '--format=', '--numstat', '--', ...PATHS).split('\n')) { const [, d, p] = f.split('\t'); if (p && CODE.test(p)) cut += +d; }
  const log = git('log', ref, '--no-merges', ...span, '--format=%x1e%ad%n%B', '--date=format-local:%m-%d').split('\x1e').slice(1), talk = new Set(log.join('').match(/session_\w+/g)), day = {}; for (const l of log) { const d = l.slice(0, 5); day[d] = (day[d] || 0) + 1; }
  return { lines, files, push: log.length, talk: talk.size, cut, days: Object.keys(day).length, top: Object.entries(day).sort((x, y) => y[1] - x[1])[0] };
}

// 6번 방 숫자. 배포 서버(Vercel)는 최근 기록만 받아 오므로 전체 기록을 잠깐 따로 받아서 셈. 무슨 일이 있어도 게임 만들기는 막지 않음
function countNow() {
  let tmp = '';
  try {
    const bin = gitBin(); let git = runner(bin, ROOT), ref = 'HEAD', part = true;
    try { part = git('rev-parse', '--is-shallow-repository').trim() !== 'false'; } catch { /* 압축으로 받은 폴더 */ }
    if (part) {
      if (!process.env.VERCEL || !process.env.VERCEL_GIT_COMMIT_SHA) throw new Error('기록이 일부만 있음');
      tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'museum-')); git('clone', '-q', '--bare', REPO, tmp);
      git = runner(bin, tmp); ref = process.env.VERCEL_GIT_COMMIT_SHA;
    }
    const c = count(git, ref, ERA[3]); if (!(c.lines > 0 && c.cut > 0 && c.push > 0)) throw new Error('숫자가 이상함');
    console.log(`🏛️ 역사관 6번 방: 새로 셈 (코드 ${c.lines}줄 · 지우고 고친 ${c.cut}줄)`); return c;
  } catch (e) {
    console.log(`🏛️ 역사관 6번 방: 저장해 둔 숫자를 씀 (${String(e.message).split('\n')[0]})`); return JSON.parse(fs.readFileSync(SAVED, 'utf8'));
  } finally { if (tmp) try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* 임시 폴더라 남아도 됨 */ } }
}
module.exports = { countNow };

if (require.main === module) {
  const git = runner(gitBin(), ROOT), only = process.argv.slice(2).find((a) => /^\d$/.test(a));
  if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') { console.error('기록이 일부만 있어요. 먼저: git fetch --unshallow'); process.exit(1); }
  ERA.forEach((era, i) => { if (only && +only !== i) return; const c = count(git, 'HEAD', era); console.log(era[0], JSON.stringify(c)); if (i === 3 && process.argv.includes('--save')) fs.writeFileSync(SAVED, JSON.stringify(c) + '\n'); });
}
