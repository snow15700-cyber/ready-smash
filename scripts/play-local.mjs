// 🖥️ 내 PC에서 게임 켜기 — '게임 켜기.bat'이 부름 (docs/dev/local.md)
// 필요한 것 받기(처음·바뀌었을 때만) → 실제 배포와 같은 방식으로 만들기 → http://localhost:5300 열기. 늘 연습용 데이터(진짜 서버 안 씀)
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const PORT = 5300, URL_ = `http://localhost:${PORT}/`, WIN = process.platform === 'win32';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const say = (t) => console.log(`\n  ${t}`);
const stop = (t) => { say(t); process.exit(1); };
const open = () => { if (!process.env.NO_OPEN) spawn(WIN ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open', WIN ? ['/c', 'start', '', URL_] : [URL_], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); };

const [a, b] = process.versions.node.split('.').map(Number);
if (!((a === 20 && b >= 19) || (a === 22 && b >= 12) || a > 22)) stop(`Node.js가 오래된 버전이에요(${process.version}). nodejs.org에서 새로 설치한 뒤 다시 켜 주세요.`);

const free = (host) => new Promise((ok) => { const s = createServer().once('error', (e) => ok(e.code !== 'EADDRINUSE')).once('listening', () => s.close(() => ok(true))); s.listen(PORT, host); });
if (!(await free('127.0.0.1')) || !(await free('::1'))) stop('게임이 이미 켜져 있어요. 먼저 켠 검은 창을 닫고 다시 켜 주세요.');

const lock = createHash('sha1').update(readFileSync('package-lock.json')).digest('hex'), mark = 'node_modules/.play-local';
if (!existsSync(mark) || readFileSync(mark, 'utf8') !== lock) {
  say('필요한 것을 받는 중이에요. 처음 한 번은 1~3분쯤 걸려요…');
  if (spawnSync('npm ci --no-audit --no-fund', { shell: true, stdio: 'inherit' }).status !== 0) stop('받지 못했어요. 인터넷을 확인하고 다시 켜 주세요. 또 안 되면 이 창을 찍어 Claude에게 보여 주세요.');
  writeFileSync(mark, lock);
}

let ver = '';
try { const h = readFileSync('.git/HEAD', 'utf8').trim(); ver = h.startsWith('ref: ') ? h.slice(16) : `예전 버전 ${h.slice(0, 7)}`; } catch {}
say(`게임을 만드는 중이에요… ${ver && `(${ver})`}`);
const env = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' }; // .env.local이 있어도 진짜 서버에 안 붙게
const vite = (...args) => [process.execPath, ['node_modules/vite/bin/vite.js', ...args]];
const made = spawnSync(...vite('build', '--logLevel', 'error'), { env, stdio: 'inherit' });
if (made.status !== 0) stop('게임을 만들지 못했어요. 이 창을 찍어 Claude에게 보여 주세요.');

const srv = spawn(...vite('preview', '--port', String(PORT), '--strictPort', '--logLevel', 'error'), { env, stdio: 'inherit' });
srv.on('exit', (c) => process.exit(c || 0));
for (let i = 0; i < 60; i++) { try { await fetch(URL_); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
say(`켜졌어요!  ${URL_}`);
say(`렉 재기:    ${URL_}?fps=1`);
say('이 창을 닫으면 게임도 꺼져요. 새 버전을 받았으면 창을 닫고 다시 켜 주세요.\n');
open();
