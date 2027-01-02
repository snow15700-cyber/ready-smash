// 🔑 이 PC에 AI 키 넣기 — 'AI 키 넣기.bat'이 부름 (docs/dev/residents.md 7-6). .env.local의 GEMINI_API_KEY 한 줄만 바꿈 (이 파일은 GitHub에 안 올라감)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../.env.local', import.meta.url)), old = existsSync(file) ? readFileSync(file, 'utf8') : '', had = /^GEMINI_API_KEY=.+/m.test(old);
console.log(`\n  ${had ? '이미 키가 들어 있어요. 새 키를 넣으면 바뀌어요.' : 'Google AI Studio에서 만든 키를 넣어 주세요.'}`);
console.log('  복사한 키를 이 창에 오른쪽 클릭(또는 Ctrl+V)으로 붙여 넣고 Enter를 누르세요. 그만두려면 그냥 Enter.\n');
const rl = createInterface({ input: process.stdin, output: process.stdout }), key = (await rl.question('  키: ')).trim(); rl.close();
if (!key) console.log('\n  아무것도 바꾸지 않았어요.\n');
else if (!/^[\w.-]{20,200}$/.test(key)) console.log('\n  키 모양이 아니에요. 키만 다시 복사해서 넣어 주세요. 아무것도 바꾸지 않았어요.\n');
else {
  const rest = old.split(/\r?\n/).filter((l) => !/^\s*GEMINI_API_KEY\s*=/.test(l)).join('\n').trimEnd();
  writeFileSync(file, `${rest ? `${rest}\n` : ''}GEMINI_API_KEY=${key}\n`);
  console.log("\n  넣었어요. 이제 '게임 켜기'를 더블클릭하면 마이크 박이 진짜 AI로 대답해요.\n  이 창은 키가 보이니 닫아 주세요.\n");
}
