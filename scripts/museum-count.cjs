// 🏛️ 역사관 종이 더미 숫자 다시 세기 (docs/dev/museum.md 5장) — node scripts/museum-count.cjs
// 시기마다: 그때 코드 줄·파일 수(src·api·supabase의 js·css·sql) · 고쳐 올린 횟수 · 대화(커밋에 적힌 세션) · 지우거나 다시 쓴 줄. 결과는 src/games/museum/papers.js의 WORK에 옮겨 적기
const { execFileSync } = require('child_process');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 30, env: { ...process.env, TZ: 'Asia/Seoul' } });
const ERA = [['2번 방', '2026-11-16', '2026-11-24'], ['3번 방', '2026-11-25', '2026-12-06'], ['4번 방', '2026-12-07', '2026-12-24'], ['6번 방(전부)', '2026-11-16', '2099-01-01']], PATHS = ['src', 'api', 'supabase'], CODE = /\.(js|css|sql)$/;
const only = process.argv[2]; // 번호 하나만 세기
for (const [i, [name, a, b]] of ERA.entries()) {
  if (only && +only !== i) continue; const span = [`--since=${a}T00:00:00+09:00`, `--until=${b}T23:59:59+09:00`], end = git('rev-list', '-1', `--before=${b}T23:59:59+09:00`, 'HEAD').trim();
  let files = 0, lines = 0; for (const f of git('diff', '--no-renames', '--numstat', '4b825dc642cb6eb9a060e54bf8d69288fbee4904', end, '--', ...PATHS).split('\n')) { const [n, , p] = f.split('\t'); if (p && CODE.test(p)) { files++; lines += +n; } }
  let cut = 0; for (const f of git('log', 'HEAD', '--no-merges', '--no-renames', ...span, '--format=', '--numstat', '--', ...PATHS).split('\n')) { const [, d, p] = f.split('\t'); if (p && CODE.test(p)) cut += +d; }
  const log = git('log', 'HEAD', '--no-merges', ...span, '--format=%x1e%ad%n%B', '--date=format-local:%m-%d').split('\x1e').slice(1), talk = new Set(log.join('').match(/session_\w+/g)), day = {}; for (const l of log) { const d = l.slice(0, 5); day[d] = (day[d] || 0) + 1; }
  console.log(name, JSON.stringify({ lines, files, push: log.length, talk: talk.size, cut, days: Object.keys(day).length, top: Object.entries(day).sort((x, y) => y[1] - x[1])[0] }));
}
